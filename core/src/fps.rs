use crate::link;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::io::Write;
use std::sync::Mutex;
use std::time::{Duration, Instant};

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Fps {
    pub average: f32,
    pub low1: f32,
    pub stutters: f32,
}

pub fn stats(ms: &[f32]) -> Option<Fps> {
    if ms.len() < 600 {
        return None;
    }
    let sum: f64 = ms.iter().map(|x| *x as f64).sum();
    let mut s = ms.to_vec();
    s.sort_by(|a, b| b.total_cmp(a));
    let worst = &s[..(s.len() / 100).max(1)];
    let median = s[s.len() / 2];
    let stutters = s.iter().take_while(|x| **x > (median * 2.5).max(12.0)).count();
    Some(Fps {
        average: (ms.len() as f64 / sum * 1000.0) as f32,
        low1: (worst.len() as f64 / worst.iter().map(|x| *x as f64).sum::<f64>() * 1000.0) as f32,
        stutters: (stutters as f64 / (sum / 60_000.0)) as f32,
    })
}

#[derive(Clone, Copy)]
pub enum Step {
    Start { surface: u64 },
    End { result: u32 },
}

#[derive(Clone, Copy)]
pub struct Event {
    pub time_100ns: i64,
    pub pid: u32,
    pub thread: u32,
    pub step: Step,
}

const UNSEEN: [u32; 3] = [0x087A_0001, 0x087A_0008, 0x087A_0005];

fn shown(result: u32) -> bool {
    result < 0x8000_0000 && !UNSEEN.contains(&result)
}

#[derive(Default)]
pub struct Frames {
    events: Vec<Event>,
    started: HashMap<(u32, u32), (u64, i64)>,
    ends: bool,
    heard: usize,
    seen: HashMap<(u32, u64), Vec<i64>>,
}

impl Frames {
    pub fn add(&mut self, e: Event) {
        self.events.push(e);
    }

    fn sort_out(&mut self) {
        self.events.sort_by_key(|e| e.time_100ns);
        self.heard = self.events.len();
        self.ends |= self.events.iter().any(|e| matches!(e.step, Step::End { .. }));
        for e in self.events.drain(..) {
            match e.step {
                Step::Start { surface } => {
                    if self.ends {
                        self.started.insert((e.pid, e.thread), (surface, e.time_100ns));
                    } else {
                        self.seen.entry((e.pid, surface)).or_default().push(e.time_100ns);
                    }
                }
                Step::End { result } => {
                    if let Some((surface, at)) = self.started.remove(&(e.pid, e.thread)).filter(|_| shown(result)) {
                        let t = self.seen.entry((e.pid, surface)).or_default();
                        if t.last().is_none_or(|last| at > *last) {
                            t.push(at);
                        }
                    }
                }
            }
        }
    }

    pub fn take(&mut self) -> HashMap<u32, Vec<f32>> {
        self.sort_out();
        let mut best: HashMap<u32, (usize, u64)> = HashMap::new();
        for ((pid, surface), t) in &self.seen {
            let b = best.entry(*pid).or_default();
            if t.len() > b.0 {
                *b = (t.len(), *surface);
            }
        }
        let mut out = HashMap::new();
        for (key, t) in self.seen.iter_mut() {
            if best[&key.0].1 == key.1 {
                let v = t.windows(2).map(|w| (w[1] - w[0]) as f32 / 10_000.0).filter(|m| *m < 1000.0).collect();
                out.insert(key.0, v);
            }
            t.drain(..t.len().saturating_sub(1));
        }
        out
    }
}

static FRAMES: Mutex<Option<Frames>> = Mutex::new(None);
static ARRIVED: Mutex<Option<Instant>> = Mutex::new(None);

fn wait_for_quiet() {
    for _ in 0..20 {
        if ARRIVED.lock().unwrap().is_none_or(|t| t.elapsed() > Duration::from_millis(40)) {
            return;
        }
        std::thread::sleep(Duration::from_millis(20));
    }
}

pub fn helper_main(pipe: &str) -> i32 {
    if !link::valid(pipe) {
        return 3;
    }
    let Ok(mut out) = link::connect(pipe) else { return 4 };
    *FRAMES.lock().unwrap() = Some(Frames::default());
    let trace = match trace::start() {
        Ok(t) => t,
        Err(code) => {
            let _ = writeln!(out, "err Windows did not start the measurement ({code})");
            return 5;
        }
    };
    let mut ok = writeln!(out, "ok").is_ok();
    while ok {
        std::thread::sleep(Duration::from_secs(1));
        wait_for_quiet();
        let (frames, heard) = FRAMES.lock().unwrap().as_mut().map(|f| (f.take(), f.heard)).unwrap_or_default();
        let mut lines = format!(". {heard}\n");
        if frames.values().any(|v| !v.is_empty()) {
            let mut best: HashMap<String, &Vec<f32>> = HashMap::new();
            for p in crate::monitor::processes() {
                if let (Some(ms), Some(g)) = (frames.get(&p.pid).filter(|v| !v.is_empty()), crate::games::game_of(&p.name)) {
                    let b = best.entry(g).or_insert(ms);
                    if ms.len() > b.len() {
                        *b = ms;
                    }
                }
            }
            for (g, ms) in best {
                let list: Vec<String> = ms.iter().map(|m| format!("{m:.3}")).collect();
                lines += &format!("{g}\t{}\n", list.join(" "));
            }
        }
        ok = out.write_all(lines.as_bytes()).is_ok();
    }
    trace.stop();
    0
}

pub fn start(
    launch: impl FnOnce(&str) -> std::io::Result<()>,
    keep: impl Fn() -> bool + Send + 'static,
    on_beat: impl Fn(u32) + Send + 'static,
    on_frames: impl Fn(&str, &[f32]) + Send + 'static,
    on_end: impl FnOnce() + Send + 'static,
) -> Result<(), String> {
    let (_, lines) = link::open(launch)?;
    std::thread::spawn(move || {
        for l in lines.map_while(Result::ok) {
            if !keep() {
                break;
            }
            if let Some(n) = l.strip_prefix(". ").and_then(|n| n.parse().ok()) {
                on_beat(n);
            } else if let Some((game, list)) = l.split_once('\t') {
                let ms: Vec<f32> = list.split(' ').filter_map(|x| x.parse().ok()).collect();
                on_frames(game, &ms);
            }
        }
        on_end();
    });
    Ok(())
}

mod trace {
    use super::{Event, Step};
    use std::time::Instant;
    use windows_sys::core::GUID;
    use windows_sys::Win32::System::Diagnostics::Etw::*;

    const NAME: &str = "OverheadFrames";
    const DXGI: GUID = GUID::from_u128(0xCA11C036_0102_4A2D_A6AD_F03CFED5D3C9);
    const START: [u16; 2] = [42, 55];
    const END: [u16; 2] = [43, 56];
    const PRESENT_TEST: u32 = 1;

    #[repr(C)]
    struct Props {
        p: EVENT_TRACE_PROPERTIES,
        name: [u16; 64],
    }

    fn props() -> Box<Props> {
        let mut b: Box<Props> = Box::new(unsafe { std::mem::zeroed() });
        b.p.Wnode.BufferSize = std::mem::size_of::<Props>() as u32;
        b.p.Wnode.Flags = WNODE_FLAG_TRACED_GUID;
        b.p.Wnode.ClientContext = 1;
        b.p.LogFileMode = EVENT_TRACE_REAL_TIME_MODE;
        b.p.FlushTimer = 1;
        b.p.BufferSize = 64;
        b.p.MinimumBuffers = 32;
        b.p.MaximumBuffers = 128;
        b.p.LoggerNameOffset = std::mem::offset_of!(Props, name) as u32;
        b
    }

    pub struct Trace {
        session: CONTROLTRACE_HANDLE,
    }

    unsafe extern "system" fn on_event(e: *mut EVENT_RECORD) {
        let r = &*e;
        let h = &r.EventHeader;
        let (id, d) = (h.EventDescriptor.Id, r.UserData as *const u8);
        if d.is_null() {
            return;
        }
        let step = if START.contains(&id) && r.UserDataLength >= 12 {
            let flags = (d.add(8) as *const u32).read_unaligned();
            if flags & PRESENT_TEST != 0 {
                return;
            }
            Step::Start { surface: (d as *const u64).read_unaligned() }
        } else if END.contains(&id) && r.UserDataLength >= 4 {
            Step::End { result: (d as *const u32).read_unaligned() }
        } else {
            return;
        };
        if let Ok(mut f) = super::FRAMES.lock() {
            if let Some(f) = f.as_mut() {
                f.add(Event { time_100ns: h.TimeStamp, pid: h.ProcessId, thread: h.ThreadId, step });
            }
        }
        if let Ok(mut t) = super::ARRIVED.lock() {
            *t = Some(Instant::now());
        }
    }

    pub fn start() -> Result<Trace, u32> {
        unsafe {
            let name = crate::wide(NAME);
            ControlTraceW(CONTROLTRACE_HANDLE { Value: 0 }, name.as_ptr(), &mut props().p, EVENT_TRACE_CONTROL_STOP);
            let mut session: CONTROLTRACE_HANDLE = std::mem::zeroed();
            let r = StartTraceW(&mut session, name.as_ptr(), &mut props().p);
            if r != 0 {
                return Err(r);
            }
            #[repr(C)]
            struct Ids {
                on: u8,
                reserved: u8,
                count: u16,
                ids: [u16; 4],
            }
            let ids = Ids { on: 1, reserved: 0, count: 4, ids: [START[0], START[1], END[0], END[1]] };
            let mut filter: EVENT_FILTER_DESCRIPTOR = std::mem::zeroed();
            filter.Ptr = &ids as *const _ as u64;
            filter.Size = std::mem::size_of::<Ids>() as u32;
            filter.Type = EVENT_FILTER_TYPE_EVENT_ID;
            let mut p: ENABLE_TRACE_PARAMETERS = std::mem::zeroed();
            p.Version = ENABLE_TRACE_PARAMETERS_VERSION_2;
            p.EnableFilterDesc = &mut filter;
            p.FilterDescCount = 1;
            let r = EnableTraceEx2(session, &DXGI, EVENT_CONTROL_CODE_ENABLE_PROVIDER, TRACE_LEVEL_VERBOSE as u8, 0, 0, 0, &p);
            if r != 0 {
                Trace { session }.stop();
                return Err(r);
            }
            let ready = std::sync::mpsc::channel();
            std::thread::spawn(move || {
                let name = crate::wide(NAME);
                let mut l: EVENT_TRACE_LOGFILEW = std::mem::zeroed();
                l.LoggerName = name.as_ptr() as *mut _;
                l.Anonymous1.ProcessTraceMode = PROCESS_TRACE_MODE_REAL_TIME | PROCESS_TRACE_MODE_EVENT_RECORD;
                l.Anonymous2.EventRecordCallback = Some(on_event);
                let h = OpenTraceW(&mut l);
                let bad = h.Value == u64::MAX;
                let _ = ready.0.send(!bad);
                if !bad {
                    ProcessTrace(&h, 1, std::ptr::null(), std::ptr::null());
                    CloseTrace(h);
                }
            });
            if ready.1.recv() != Ok(true) {
                Trace { session }.stop();
                return Err(1);
            }
            Ok(Trace { session })
        }
    }

    impl Trace {
        pub fn stop(self) {
            unsafe { ControlTraceW(self.session, std::ptr::null(), &mut props().p, EVENT_TRACE_CONTROL_STOP) };
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn numbers_are_right() {
        let mut ms = vec![5.0; 990];
        ms.extend([50.0; 10]);
        let f = stats(&ms).unwrap();
        assert!((f.average - 1000.0 / 5.45).abs() < 0.1, "{f:?}");
        assert!((f.low1 - 20.0).abs() < 0.01, "{f:?}");
        assert!((f.stutters - 10.0 / (5.45 / 60.0)).abs() < 0.5, "{f:?}");
        assert!(stats(&ms[..100]).is_none());
    }

    fn present(f: &mut Frames, thread: u32, surface: u64, at: i64, result: u32) {
        f.add(Event { time_100ns: at, pid: 7, thread, step: Step::Start { surface } });
        f.add(Event { time_100ns: at + 1000, pid: 7, thread, step: Step::End { result } });
    }

    #[test]
    fn frames_follow_the_busiest_surface_across_batches() {
        let mut f = Frames::default();
        for i in 0..5 {
            present(&mut f, 1, 1, i * 50_000, 0);
        }
        present(&mut f, 2, 2, 10, 0);
        present(&mut f, 2, 2, 90_000_000, 0);
        assert_eq!(f.take()[&7], vec![5.0; 4]);
        present(&mut f, 1, 1, 250_000, 0);
        present(&mut f, 1, 1, 300_000, 0);
        assert_eq!(f.take()[&7], vec![5.0; 2], "the batch border is not lost");
    }

    #[test]
    fn refused_and_unseen_frames_do_not_count() {
        let mut f = Frames::default();
        for i in 0..5 {
            for k in 0..3 {
                present(&mut f, 1, 1, i * 50_000 - 9000 + k * 2000, 0x887A_000A);
            }
            present(&mut f, 1, 1, i * 50_000, 0);
            present(&mut f, 1, 1, i * 50_000 + 20_000, 0x087A_0001);
        }
        assert_eq!(f.take()[&7], vec![5.0; 4]);
    }

    #[test]
    fn starts_are_enough_when_windows_reports_no_ends() {
        let mut f = Frames::default();
        for i in 0..5 {
            f.add(Event { time_100ns: i * 40_000, pid: 7, thread: 1, step: Step::Start { surface: 1 } });
        }
        assert_eq!(f.take()[&7], vec![4.0; 4]);
        assert_eq!(f.heard, 5);
    }

    #[test]
    fn events_out_of_order_give_the_same_times() {
        let mut f = Frames::default();
        let mut all = Frames::default();
        for i in 0..100 {
            present(&mut all, 1, 1, i * 40_000, 0);
        }
        for core in 0..4 {
            all.events.iter().enumerate().filter(|(i, _)| i / 7 % 4 == core).for_each(|(_, e)| f.add(*e));
        }
        assert_eq!(f.take()[&7], vec![4.0; 99]);
    }

    #[test]
    fn times_reach_the_app_through_the_pipe() {
        let (tx, rx) = std::sync::mpsc::channel();
        let (end, beat) = (tx.clone(), tx.clone());
        start(
            |id| {
                let id = id.to_string();
                std::thread::spawn(move || {
                    let mut p = link::connect(&id).unwrap();
                    p.write_all(b"ok\n. 12\nvalorant\t4.10 4.20\n").unwrap();
                });
                Ok(())
            },
            || true,
            move |n| beat.send(format!("beat {n}")).unwrap(),
            move |g, ms| tx.send(format!("{g} {ms:?}")).unwrap(),
            move || end.send("end".into()).unwrap(),
        )
        .unwrap();
        assert_eq!(rx.recv().unwrap(), "beat 12");
        assert_eq!(rx.recv().unwrap(), "valorant [4.1, 4.2]");
        assert_eq!(rx.recv().unwrap(), "end");
    }
}
