use serde::Serialize;
use std::sync::OnceLock;

#[derive(Serialize, Clone, Debug, Default, PartialEq)]
pub struct Gpu {
    pub name: String,
    pub load: Option<u32>,
    pub core_mhz: Option<u32>,
    pub core_max_mhz: Option<u32>,
    pub memory_mhz: Option<u32>,
    pub temperature: Option<u32>,
    pub hotspot: Option<u32>,
    pub power_w: Option<u32>,
    pub power_limit_w: Option<u32>,
    pub fan: Option<u32>,
    pub vram_used_mb: Option<u32>,
    pub vram_total_mb: Option<u32>,
    pub limit: Option<String>,
    pub tune: Option<Range>,
    pub rebar: Option<bool>,
}

#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct Range {
    pub core: i32,
    pub core_max: i32,
    pub memory: i32,
    pub memory_max: i32,
    pub power: u32,
    pub power_min: u32,
    pub power_default: u32,
    pub power_max: u32,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Tune {
    pub core: i32,
    pub memory: i32,
    pub power: u32,
}

const CORE_CAP: i32 = 200;
const MEMORY_CAP: i32 = 1200;

impl Tune {
    pub fn encode(self) -> String {
        format!("{}:{}:{}", self.core, self.memory, self.power)
    }
    pub fn decode(s: &str) -> Option<Self> {
        let mut f = s.split(':');
        let t = Tune { core: f.next()?.parse().ok()?, memory: f.next()?.parse().ok()?, power: f.next()?.parse().ok()? };
        (f.next().is_none() && (0..=CORE_CAP).contains(&t.core) && (0..=MEMORY_CAP).contains(&t.memory) && t.power <= 1000).then_some(t)
    }
}

pub fn read() -> Option<Gpu> {
    nvidia::api().and_then(|n| n.read()).or_else(|| amd::api().and_then(|a| a.read()))
}

fn why(reasons: u64) -> Option<&'static str> {
    [(0x20 | 0x40, "Temperature"), (0x80 | 0x08, "Power supply"), (0x04, "Power limit"), (0x01, "Nothing to do")]
        .iter()
        .find(|(bits, _)| reasons & bits != 0)
        .map(|x| x.1)
}

pub fn helper_main(tune: &str, id: &str) -> i32 {
    use std::io::Write;
    let (Some(t), true) = (Tune::decode(tune), crate::link::valid(id)) else { return 3 };
    let Ok(mut out) = crate::link::connect(id) else { return 4 };
    let Some(n) = nvidia::api() else {
        let _ = writeln!(out, "err The NVIDIA driver did not answer");
        return 5;
    };
    let before = n.current();
    if let Err(e) = n.apply(t) {
        if let Some(b) = before {
            let _ = n.apply(b);
        }
        let _ = writeln!(out, "err {e}");
        return 6;
    }
    let _ = writeln!(out, "ok");
    if crate::link::wait_for_keep(id, TRIAL_SECONDS) {
        return 0;
    }
    before.map_or(0, |b| if n.apply(b).is_ok() { 0 } else { 7 })
}

pub const TRIAL_SECONDS: u32 = 20;

mod lib {
    use windows_sys::Win32::Foundation::HMODULE;
    use windows_sys::Win32::System::LibraryLoader::{GetProcAddress, LoadLibraryExW, LOAD_LIBRARY_SEARCH_SYSTEM32};

    pub struct Lib(HMODULE);
    unsafe impl Send for Lib {}
    unsafe impl Sync for Lib {}

    impl Lib {
        pub fn open(name: &str) -> Option<Lib> {
            let h = unsafe { LoadLibraryExW(crate::wide(name).as_ptr(), std::ptr::null_mut(), LOAD_LIBRARY_SEARCH_SYSTEM32) };
            (!h.is_null()).then_some(Lib(h))
        }
        pub unsafe fn get<T: Copy>(&self, name: &std::ffi::CStr) -> Option<T> {
            const { assert!(std::mem::size_of::<T>() == std::mem::size_of::<usize>()) };
            GetProcAddress(self.0, name.as_ptr().cast()).map(|f| std::mem::transmute_copy(&f))
        }
    }
}

mod nvidia {
    use super::*;
    use std::ffi::{c_char, c_void, CStr};

    type Dev = *mut c_void;
    type GetU32 = unsafe extern "C" fn(Dev, *mut u32) -> i32;
    type GetU32By = unsafe extern "C" fn(Dev, u32, *mut u32) -> i32;
    type GetI32 = unsafe extern "C" fn(Dev, *mut i32) -> i32;
    type GetPair = unsafe extern "C" fn(Dev, *mut u32, *mut u32) -> i32;
    type GetRange = unsafe extern "C" fn(Dev, *mut i32, *mut i32) -> i32;
    type SetI32 = unsafe extern "C" fn(Dev, i32) -> i32;
    type SetU32 = unsafe extern "C" fn(Dev, u32) -> i32;
    type GetU64 = unsafe extern "C" fn(Dev, *mut u64) -> i32;
    type GetMemory = unsafe extern "C" fn(Dev, *mut [u64; 3]) -> i32;
    type Offsets = unsafe extern "C" fn(Dev, *mut Offset) -> i32;

    #[repr(C)]
    struct Offset {
        version: u32,
        clock: u32,
        pstate: u32,
        mhz: i32,
        min: i32,
        max: i32,
    }

    const GRAPHICS: u32 = 0;
    const MEMORY: u32 = 2;

    pub struct Nvml {
        lib: lib::Lib,
        device: Dev,
        name: String,
    }
    unsafe impl Send for Nvml {}
    unsafe impl Sync for Nvml {}

    pub fn api() -> Option<&'static Nvml> {
        static N: OnceLock<Option<Nvml>> = OnceLock::new();
        N.get_or_init(|| unsafe {
            let lib = lib::Lib::open("nvml.dll")?;
            let init: unsafe extern "C" fn() -> i32 = lib.get(c"nvmlInit_v2")?;
            if init() != 0 {
                return None;
            }
            let handle: unsafe extern "C" fn(u32, *mut Dev) -> i32 = lib.get(c"nvmlDeviceGetHandleByIndex_v2")?;
            let mut device: Dev = std::ptr::null_mut();
            if handle(0, &mut device) != 0 {
                return None;
            }
            let get_name: unsafe extern "C" fn(Dev, *mut c_char, u32) -> i32 = lib.get(c"nvmlDeviceGetName")?;
            let mut b = [0 as c_char; 96];
            let name = if get_name(device, b.as_mut_ptr(), 95) == 0 {
                CStr::from_ptr(b.as_ptr()).to_string_lossy().into_owned()
            } else {
                "NVIDIA graphics card".into()
            };
            Some(Nvml { lib, device, name })
        })
        .as_ref()
    }

    impl Nvml {
        fn num(&self, f: &CStr) -> Option<u32> {
            let mut v = 0;
            unsafe { (self.lib.get::<GetU32>(f)?(self.device, &mut v) == 0).then_some(v) }
        }
        fn num_by(&self, f: &CStr, kind: u32) -> Option<u32> {
            let mut v = 0;
            unsafe { (self.lib.get::<GetU32By>(f)?(self.device, kind, &mut v) == 0).then_some(v) }
        }
        fn pair(&self, f: &CStr) -> Option<(u32, u32)> {
            let (mut a, mut b) = (0, 0);
            unsafe { (self.lib.get::<GetPair>(f)?(self.device, &mut a, &mut b) == 0).then_some((a, b)) }
        }
        fn memory(&self, f: &CStr) -> Option<[u64; 3]> {
            let mut m = [0; 3];
            unsafe { (self.lib.get::<GetMemory>(f)?(self.device, &mut m) == 0).then_some(m) }
        }

        fn offset(&self, clock: u32) -> Option<(i32, i32)> {
            unsafe {
                if let Some(f) = self.lib.get::<Offsets>(c"nvmlDeviceGetClockOffsets") {
                    let mut o = Offset { version: std::mem::size_of::<Offset>() as u32 | 1 << 24, clock, pstate: 0, mhz: 0, min: 0, max: 0 };
                    if f(self.device, &mut o) == 0 {
                        return Some((o.mhz, o.max));
                    }
                }
                let (get, range) = if clock == GRAPHICS {
                    (c"nvmlDeviceGetGpcClkVfOffset", c"nvmlDeviceGetGpcClkMinMaxVfOffset")
                } else {
                    (c"nvmlDeviceGetMemClkVfOffset", c"nvmlDeviceGetMemClkMinMaxVfOffset")
                };
                let (mut now, mut min, mut max) = (0, 0, 0);
                (self.lib.get::<GetI32>(get)?(self.device, &mut now) == 0 && self.lib.get::<GetRange>(range)?(self.device, &mut min, &mut max) == 0)
                    .then_some((now, max))
            }
        }

        fn set_offset(&self, clock: u32, mhz: i32) -> bool {
            unsafe {
                if let Some(f) = self.lib.get::<Offsets>(c"nvmlDeviceSetClockOffsets") {
                    let mut o = Offset { version: std::mem::size_of::<Offset>() as u32 | 1 << 24, clock, pstate: 0, mhz, min: 0, max: 0 };
                    if f(self.device, &mut o) == 0 {
                        return true;
                    }
                }
                let old = if clock == GRAPHICS { c"nvmlDeviceSetGpcClkVfOffset" } else { c"nvmlDeviceSetMemClkVfOffset" };
                self.lib.get::<SetI32>(old).is_some_and(|f| f(self.device, mhz) == 0)
            }
        }

        fn range(&self) -> Option<Range> {
            let (core, core_max) = self.offset(GRAPHICS)?;
            let (memory, memory_max) = self.offset(MEMORY)?;
            let (min, max) = self.pair(c"nvmlDeviceGetPowerManagementLimitConstraints").unwrap_or((0, 0));
            let default = self.num(c"nvmlDeviceGetPowerManagementDefaultLimit").unwrap_or(0);
            Some(Range {
                core,
                core_max: core_max.clamp(0, CORE_CAP),
                memory,
                memory_max: memory_max.clamp(0, MEMORY_CAP),
                power: self.num(c"nvmlDeviceGetEnforcedPowerLimit").unwrap_or(default) / 1000,
                power_min: min / 1000,
                power_default: default / 1000,
                power_max: max / 1000,
            })
        }

        pub fn current(&self) -> Option<Tune> {
            self.range().map(|r| Tune { core: r.core, memory: r.memory, power: r.power })
        }

        pub fn apply(&self, t: Tune) -> Result<(), String> {
            let r = self.range().ok_or("This card or driver does not allow it")?;
            if t.core > r.core_max || t.memory > r.memory_max {
                return Err("Higher than this card allows".into());
            }
            if t.power > 0 && r.power_max > 0 && t.power != r.power {
                if !(r.power_min..=r.power_max).contains(&t.power) {
                    return Err("Power limit out of range".into());
                }
                let ok = unsafe { self.lib.get::<SetU32>(c"nvmlDeviceSetPowerManagementLimit").is_some_and(|f| f(self.device, t.power * 1000) == 0) };
                if !ok {
                    return Err("The driver refused the power limit".into());
                }
            }
            if !self.set_offset(GRAPHICS, t.core) {
                return Err("The driver refused the core clock".into());
            }
            if !self.set_offset(MEMORY, t.memory) {
                return Err("The driver refused the memory clock".into());
            }
            Ok(())
        }

        pub fn read(&self) -> Option<Gpu> {
            const MB: u64 = 1 << 20;
            let vram = self.memory(c"nvmlDeviceGetMemoryInfo");
            let mut reasons = 0u64;
            let known = unsafe {
                self.lib
                    .get::<GetU64>(c"nvmlDeviceGetCurrentClocksEventReasons")
                    .or_else(|| self.lib.get::<GetU64>(c"nvmlDeviceGetCurrentClocksThrottleReasons"))
                    .is_some_and(|f| f(self.device, &mut reasons) == 0)
            };
            Some(Gpu {
                name: self.name.clone(),
                load: self.pair_struct(c"nvmlDeviceGetUtilizationRates"),
                core_mhz: self.num_by(c"nvmlDeviceGetClockInfo", GRAPHICS),
                core_max_mhz: self.num_by(c"nvmlDeviceGetMaxClockInfo", GRAPHICS),
                memory_mhz: self.num_by(c"nvmlDeviceGetClockInfo", MEMORY),
                temperature: self.num_by(c"nvmlDeviceGetTemperature", 0),
                hotspot: None,
                power_w: self.num(c"nvmlDeviceGetPowerUsage").map(|w| w / 1000),
                power_limit_w: self.num(c"nvmlDeviceGetEnforcedPowerLimit").map(|w| w / 1000),
                fan: self.num(c"nvmlDeviceGetFanSpeed"),
                vram_used_mb: vram.map(|v| (v[2] / MB) as u32),
                vram_total_mb: vram.map(|v| (v[0] / MB) as u32),
                limit: known.then(|| why(reasons).unwrap_or("Nothing").to_string()),
                tune: self.range(),
                rebar: self.memory(c"nvmlDeviceGetBAR1MemoryInfo").map(|b| b[0] / MB > 1024),
            })
        }

        fn pair_struct(&self, f: &CStr) -> Option<u32> {
            let mut v = [0u32; 2];
            unsafe { (self.lib.get::<unsafe extern "C" fn(Dev, *mut [u32; 2]) -> i32>(f)?(self.device, &mut v) == 0).then_some(v[0]) }
        }
    }
}

mod amd {
    use super::*;
    use std::alloc::{alloc_zeroed, Layout};
    use std::ffi::{c_char, c_void, CStr};

    const PATH: usize = 256;

    #[repr(C)]
    struct Adapter {
        size: i32,
        index: i32,
        udid: [c_char; PATH],
        bus: i32,
        device: i32,
        function: i32,
        vendor: i32,
        name: [c_char; PATH],
        display: [c_char; PATH],
        present: i32,
        exists: i32,
        driver: [c_char; PATH],
        driver_ext: [c_char; PATH],
        pnp: [c_char; PATH],
        os_index: i32,
    }

    #[repr(C)]
    struct Log {
        size: i32,
        sensors: [[i32; 2]; 256],
    }

    const VENDOR_AMD: i32 = 1002;
    const CORE: usize = 1;
    const MEMORY: usize = 2;
    const EDGE: usize = 8;
    const FAN: usize = 15;
    const LOAD: usize = 19;
    const POWER: usize = 23;
    const HOTSPOT: usize = 27;

    unsafe extern "system" fn give_memory(n: i32) -> *mut c_void {
        match Layout::from_size_align(n.max(1) as usize, 16) {
            Ok(l) => alloc_zeroed(l).cast(),
            Err(_) => std::ptr::null_mut(),
        }
    }

    pub struct Adl {
        context: *mut c_void,
        index: i32,
        name: String,
        log: unsafe extern "C" fn(*mut c_void, i32, *mut Log) -> i32,
        _lib: lib::Lib,
    }
    unsafe impl Send for Adl {}
    unsafe impl Sync for Adl {}

    pub fn api() -> Option<&'static Adl> {
        static A: OnceLock<Option<Adl>> = OnceLock::new();
        A.get_or_init(|| unsafe {
            let lib = lib::Lib::open("atiadlxx.dll")?;
            type Alloc = unsafe extern "system" fn(i32) -> *mut c_void;
            let create: unsafe extern "C" fn(Alloc, i32, *mut *mut c_void) -> i32 = lib.get(c"ADL2_Main_Control_Create")?;
            let count: unsafe extern "C" fn(*mut c_void, *mut i32) -> i32 = lib.get(c"ADL2_Adapter_NumberOfAdapters_Get")?;
            let list: unsafe extern "C" fn(*mut c_void, *mut Adapter, i32) -> i32 = lib.get(c"ADL2_Adapter_AdapterInfo_Get")?;
            let log = lib.get(c"ADL2_New_QueryPMLogData_Get")?;
            let mut context = std::ptr::null_mut();
            let mut n = 0;
            if create(give_memory, 1, &mut context) != 0 || count(context, &mut n) != 0 || !(1..=64).contains(&n) {
                return None;
            }
            let mut v: Vec<Adapter> = (0..n).map(|_| std::mem::zeroed()).collect();
            if list(context, v.as_mut_ptr(), (std::mem::size_of::<Adapter>() * v.len()) as i32) != 0 {
                return None;
            }
            let a = v.iter().find(|a| a.vendor == VENDOR_AMD && a.present != 0).or_else(|| v.iter().find(|a| a.vendor == VENDOR_AMD))?;
            let name = CStr::from_ptr(a.name.as_ptr()).to_string_lossy().trim().to_string();
            Some(Adl { context, index: a.index, name, log, _lib: lib })
        })
        .as_ref()
    }

    impl Adl {
        pub fn read(&self) -> Option<Gpu> {
            let mut l: Box<Log> = Box::new(unsafe { std::mem::zeroed() });
            l.size = std::mem::size_of::<Log>() as i32;
            if unsafe { (self.log)(self.context, self.index, &mut *l) } != 0 {
                return Some(Gpu { name: self.name.clone(), ..Default::default() });
            }
            let get = |i: usize| (l.sensors[i][0] != 0).then_some(l.sensors[i][1].max(0) as u32);
            Some(Gpu {
                name: self.name.clone(),
                load: get(LOAD),
                core_mhz: get(CORE),
                memory_mhz: get(MEMORY),
                temperature: get(EDGE),
                hotspot: get(HOTSPOT),
                power_w: get(POWER),
                fan: get(FAN),
                ..Default::default()
            })
        }
    }

    #[cfg(test)]
    #[test]
    fn layouts_match_the_headers() {
        assert_eq!(std::mem::size_of::<Adapter>(), 9 * 4 + 6 * PATH);
        assert_eq!(std::mem::size_of::<Log>(), 4 + 256 * 8);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn requests_are_checked() {
        let t = Tune { core: 120, memory: 600, power: 240 };
        assert_eq!(Tune::decode(&t.encode()), Some(t));
        for bad in ["", "1:2", "1:2:3:4", "-50:0:0", "900:0:0", "0:99999:0", "0:0:5000", "a:b:c"] {
            assert_eq!(Tune::decode(bad), None, "{bad}");
        }
        assert_eq!(why(0x04 | 0x40), Some("Temperature"));
        assert_eq!(why(0), None);
    }
    #[test]
    fn a_pc_without_these_drivers_is_fine() {
        assert_eq!(read(), None);
        assert_eq!(helper_main("0:0:0", "bad id"), 3);
    }
}
