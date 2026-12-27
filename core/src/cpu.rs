use crate::reg::{self, Hive};
use serde::Serialize;

#[link(name = "ntdll")]
extern "system" {
    fn NtQuerySystemInformation(class: u32, buf: *mut u8, len: u32, ret: *mut u32) -> i32;
}
const CORE_TIMES: u32 = 8;

#[repr(C)]
#[derive(Clone, Copy, Default)]
struct CoreTimes {
    idle: i64,
    kernel: i64,
    user: i64,
    dpc: i64,
    interrupt: i64,
    count: u32,
}

#[derive(Serialize, Clone, Debug, Default)]
pub struct Cpu {
    pub name: String,
    pub threads: u32,
    pub base_mhz: u32,
    pub mhz: Option<u32>,
    pub cores: Vec<u8>,
}

const KEY: &str = r"HARDWARE\DESCRIPTION\System\CentralProcessor\0";

pub fn name() -> String {
    reg::text(Hive::Machine, KEY, "ProcessorNameString").map(|s| s.split_whitespace().collect::<Vec<_>>().join(" ")).unwrap_or_default()
}

pub struct Reader {
    last: Vec<CoreTimes>,
    speed: Option<speed::Counter>,
    name: String,
    base: u32,
}

impl Default for Reader {
    fn default() -> Self {
        let base = reg::read(Hive::Machine, KEY, "~MHz").ok().flatten().and_then(|r| r.as_dword()).unwrap_or(0);
        Reader { last: times(), speed: speed::Counter::new(), name: name(), base }
    }
}

fn times() -> Vec<CoreTimes> {
    let n = std::thread::available_parallelism().map_or(1, |n| n.get());
    let mut v = vec![CoreTimes::default(); n];
    let st = unsafe { NtQuerySystemInformation(CORE_TIMES, v.as_mut_ptr().cast(), (n * std::mem::size_of::<CoreTimes>()) as u32, std::ptr::null_mut()) };
    if st < 0 {
        vec![]
    } else {
        v
    }
}

impl Reader {
    pub fn read(&mut self) -> Cpu {
        let now = times();
        let cores = now
            .iter()
            .zip(&self.last)
            .map(|(a, b)| {
                let total = (a.kernel + a.user) - (b.kernel + b.user);
                let idle = a.idle - b.idle;
                if total <= 0 {
                    0
                } else {
                    (100 - idle * 100 / total).clamp(0, 100) as u8
                }
            })
            .collect();
        self.last = now;
        let percent = self.speed.as_ref().and_then(|s| s.read());
        Cpu {
            name: self.name.clone(),
            threads: self.last.len() as u32,
            base_mhz: self.base,
            mhz: percent.filter(|p| *p > 1.0).map(|p| (self.base as f64 * p / 100.0) as u32),
            cores,
        }
    }
}

mod speed {
    use windows_sys::Win32::System::Performance::*;

    const NO_CAP: u32 = 0x8000;

    pub struct Counter {
        query: isize,
        counter: isize,
    }

    impl Counter {
        pub fn new() -> Option<Self> {
            unsafe {
                let (mut query, mut counter) = (0, 0);
                if PdhOpenQueryW(std::ptr::null(), 0, &mut query) != 0 {
                    return None;
                }
                let path = crate::wide(r"\Processor Information(_Total)\% Processor Performance");
                if PdhAddEnglishCounterW(query, path.as_ptr(), 0, &mut counter) != 0 {
                    PdhCloseQuery(query);
                    return None;
                }
                PdhCollectQueryData(query);
                Some(Counter { query, counter })
            }
        }

        pub fn read(&self) -> Option<f64> {
            unsafe {
                let mut v: PDH_FMT_COUNTERVALUE = std::mem::zeroed();
                (PdhCollectQueryData(self.query) == 0 && PdhGetFormattedCounterValue(self.counter, PDH_FMT_DOUBLE | NO_CAP, std::ptr::null_mut(), &mut v) == 0)
                    .then_some(v.Anonymous.doubleValue)
            }
        }
    }

    impl Drop for Counter {
        fn drop(&mut self) {
            unsafe { PdhCloseQuery(self.query) };
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn every_core_is_listed() {
        let mut r = Reader::default();
        let t = std::time::Instant::now();
        while t.elapsed().as_millis() < 300 {
            std::hint::black_box(0);
        }
        let c = r.read();
        assert_eq!(c.cores.len(), c.threads as usize);
        assert!(c.cores.iter().any(|x| *x > 20), "{:?}", c.cores);
    }
}
