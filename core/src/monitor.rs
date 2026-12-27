use crate::games::game_of;
use serde::Serialize;
use std::collections::{HashMap, HashSet};

#[link(name = "ntdll")]
extern "system" {
    fn NtQuerySystemInformation(class: u32, buf: *mut u8, len: u32, ret: *mut u32) -> i32;
}
const PROCESS_TABLE: u32 = 5;
const TOO_SMALL: i32 = 0xC000_0004u32 as i32;

#[derive(Clone, Debug)]
pub struct Proc {
    pub pid: u32,
    pub name: String,
    pub created: i64,
    pub cpu: i64,
    pub memory: u64,
}

struct Row<'a> {
    pid: u32,
    name: &'a [u16],
    created: i64,
    cpu: i64,
    memory: u64,
}

fn read_table(buf: &mut Vec<u64>) -> bool {
    if buf.is_empty() {
        buf.resize(64 * 1024, 0);
    }
    loop {
        let mut need = 0u32;
        let bytes = (buf.len() * 8) as u32;
        let st = unsafe { NtQuerySystemInformation(PROCESS_TABLE, buf.as_mut_ptr().cast(), bytes, &mut need) };
        if st == TOO_SMALL && bytes < 64 << 20 {
            buf.resize((need.max(bytes) as usize / 8) * 3 / 2 + 1024, 0);
            continue;
        }
        return st >= 0;
    }
}

fn each_process(buf: &[u64], mut f: impl FnMut(Row)) {
    let base = buf.as_ptr() as *const u8;
    let mut at = 0usize;
    unsafe {
        loop {
            let p = base.add(at);
            let i64_at = |o: usize| (p.add(o) as *const i64).read_unaligned();
            let len = (p.add(56) as *const u16).read_unaligned() as usize / 2;
            let ptr = (p.add(64) as *const *const u16).read_unaligned();
            let name = if ptr.is_null() || len == 0 { &[] } else { std::slice::from_raw_parts(ptr, len) };
            f(Row { pid: i64_at(80) as u32, name, created: i64_at(32), cpu: i64_at(40) + i64_at(48), memory: i64_at(144) as u64 });
            let next = (p as *const u32).read_unaligned() as usize;
            if next == 0 {
                break;
            }
            at += next;
        }
    }
}

pub fn processes() -> Vec<Proc> {
    list(&mut vec![])
}

fn list(buf: &mut Vec<u64>) -> Vec<Proc> {
    let mut out = Vec::with_capacity(300);
    if read_table(buf) {
        each_process(buf, |r| out.push(Proc { pid: r.pid, name: String::from_utf16_lossy(r.name), created: r.created, cpu: r.cpu, memory: r.memory }));
    }
    out
}

#[derive(Serialize, Clone, Debug)]
pub struct App {
    pub exe: String,
    pub name: String,
    pub cpu: f32,
    pub memory_mb: u32,
    pub closable: bool,
}

#[derive(Serialize, Clone, Debug, Default)]
pub struct Snapshot {
    pub overhead: f32,
    pub game_cpu: f32,
    pub processes: u32,
    pub memory_used_gb: f32,
    pub memory_total_gb: f32,
    pub apps: Vec<App>,
    pub running: Vec<String>,
}

#[derive(Default)]
pub struct Monitor {
    last: HashMap<(u32, i64), i64>,
    at: Option<std::time::Instant>,
    table: Vec<u64>,
    name: String,
}

const KEEP: &[&str] = &[
    "explorer.exe",
    "applicationframehost.exe",
    "textinputhost.exe",
    "systemsettings.exe",
    "shellexperiencehost.exe",
    "searchhost.exe",
    "startmenuexperiencehost.exe",
    "taskmgr.exe",
    "overhead.exe",
    "msedgewebview2.exe",
    "claude.exe",
    "vgtray.exe",
    "vgc.exe",
    "riotclientservices.exe",
    "riotclientux.exe",
    "riot client.exe",
    "battle.net.exe",
    "agent.exe",
    "nvidia app.exe",
    "nvcontainer.exe",
    "nvidia overlay.exe",
    "radeonsoftware.exe",
];

pub(crate) fn may_close(exe: &str) -> bool {
    let e = exe.to_ascii_lowercase();
    game_of(&e).is_none() && !KEEP.contains(&e.as_str()) && e.ends_with(".exe")
}

impl Monitor {
    pub fn game_running(&mut self) -> bool {
        let (name, mut found) = (&mut self.name, false);
        if read_table(&mut self.table) {
            each_process(&self.table, |r| {
                if !found {
                    name.clear();
                    name.extend(char::decode_utf16(r.name.iter().copied()).map(|c| c.unwrap_or('?')));
                    found = game_of(name).is_some();
                }
            });
        }
        found
    }

    pub fn snapshot(&mut self) -> Snapshot {
        let procs = list(&mut self.table);
        let now = std::time::Instant::now();
        let cores = std::thread::available_parallelism().map_or(1, |n| n.get()) as f64;
        let span = self.at.map_or(0.0, |t| (now - t).as_secs_f64()) * 1e7 * cores;
        let windows = with_windows();
        let mut s = Snapshot { processes: procs.len() as u32, ..Default::default() };
        let mut groups: HashMap<String, App> = HashMap::new();
        let mut next = HashMap::with_capacity(procs.len());
        for p in &procs {
            next.insert((p.pid, p.created), p.cpu);
            if p.pid == 0 {
                continue;
            }
            let used = self.last.get(&(p.pid, p.created)).map_or(0, |b| (p.cpu - b).max(0));
            let pct = if span > 0.0 { (used as f64 / span * 100.0) as f32 } else { 0.0 };
            if let Some(g) = game_of(&p.name) {
                s.game_cpu += pct;
                if !s.running.contains(&g) {
                    s.running.push(g);
                }
                continue;
            }
            s.overhead += pct;
            let a = groups.entry(p.name.to_ascii_lowercase()).or_insert_with(|| App {
                exe: p.name.clone(),
                name: friendly(&p.name),
                cpu: 0.0,
                memory_mb: 0,
                closable: false,
            });
            a.cpu += pct;
            a.memory_mb += (p.memory >> 20) as u32;
            a.closable |= windows.contains(&p.pid) && may_close(&p.name);
        }
        s.overhead = s.overhead.min(100.0);
        s.game_cpu = s.game_cpu.min(100.0);
        let mut apps: Vec<App> = groups.into_values().collect();
        apps.sort_by(|a, b| {
            let w = |x: &App| x.cpu * 100.0 + x.memory_mb as f32 / 50.0;
            w(b).total_cmp(&w(a))
        });
        apps.truncate(6);
        s.apps = apps;
        (s.memory_used_gb, s.memory_total_gb) = memory();
        self.last = next;
        self.at = Some(now);
        s
    }
}

fn friendly(exe: &str) -> String {
    let known = [
        ("chrome.exe", "Chrome"),
        ("msedge.exe", "Edge"),
        ("firefox.exe", "Firefox"),
        ("brave.exe", "Brave"),
        ("steamwebhelper.exe", "Steam"),
        ("onedrive.exe", "OneDrive"),
        ("dwm.exe", "Windows desktop"),
        ("explorer.exe", "File Explorer"),
        ("msmpeng.exe", "Windows Defender"),
        ("searchindexer.exe", "Windows Search"),
        ("svchost.exe", "Windows services"),
        ("code.exe", "VS Code"),
        ("msedgewebview2.exe", "App web views"),
        ("audiodg.exe", "Windows audio"),
        ("epicgameslauncher.exe", "Epic Games"),
    ];
    let l = exe.to_ascii_lowercase();
    if let Some((_, n)) = known.iter().find(|(k, _)| *k == l) {
        return n.to_string();
    }
    let s = if l.ends_with(".exe") { &exe[..exe.len() - 4] } else { exe };
    let mut c = s.chars();
    c.next().map_or(String::new(), |f| f.to_uppercase().collect::<String>() + c.as_str())
}

fn memory() -> (f32, f32) {
    use windows_sys::Win32::System::SystemInformation::{GlobalMemoryStatusEx, MEMORYSTATUSEX};
    unsafe {
        let mut m: MEMORYSTATUSEX = std::mem::zeroed();
        m.dwLength = std::mem::size_of::<MEMORYSTATUSEX>() as u32;
        GlobalMemoryStatusEx(&mut m);
        let gb = |b: u64| b as f32 / (1u64 << 30) as f32;
        (gb(m.ullTotalPhys - m.ullAvailPhys), gb(m.ullTotalPhys))
    }
}

mod win {
    use windows_sys::Win32::Foundation::{BOOL, HWND, LPARAM};
    use windows_sys::Win32::UI::WindowsAndMessaging::*;

    unsafe extern "system" fn each(h: HWND, l: LPARAM) -> BOOL {
        if IsWindowVisible(h) != 0 && GetWindowTextLengthW(h) > 0 {
            let mut pid = 0;
            GetWindowThreadProcessId(h, &mut pid);
            (*(l as *mut Vec<(usize, u32)>)).push((h as usize, pid));
        }
        1
    }
    pub fn all() -> Vec<(usize, u32)> {
        let mut v: Vec<(usize, u32)> = vec![];
        unsafe { EnumWindows(Some(each), &mut v as *mut _ as LPARAM) };
        v
    }
    pub fn ask_to_close(h: usize) {
        unsafe { PostMessageW(h as HWND, WM_CLOSE, 0, 0) };
    }
}

fn with_windows() -> HashSet<u32> {
    win::all().into_iter().map(|w| w.1).collect()
}

pub fn open_apps() -> Vec<(String, String)> {
    let windows = with_windows();
    let mut v: Vec<_> =
        processes().into_iter().filter(|p| windows.contains(&p.pid) && may_close(&p.name)).map(|p| (p.name.clone(), friendly(&p.name))).collect();
    v.sort_by_key(|x| x.1.to_lowercase());
    v.dedup_by(|a, b| a.0.eq_ignore_ascii_case(&b.0));
    v
}

pub fn readable(exe: &str) -> String {
    friendly(exe)
}

pub fn close_all() -> usize {
    open_apps().iter().filter(|a| close_app(&a.0) > 0).count()
}

pub fn close_app(exe: &str) -> usize {
    if !may_close(exe) {
        return 0;
    }
    let pids: HashSet<u32> = processes().into_iter().filter(|p| p.name.eq_ignore_ascii_case(exe)).map(|p| p.pid).collect();
    let mine: Vec<_> = win::all().into_iter().filter(|w| pids.contains(&w.1)).collect();
    mine.iter().for_each(|w| win::ask_to_close(w.0));
    mine.len()
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn process_table_is_read_correctly() {
        let me = std::process::id();
        let p = processes().into_iter().find(|p| p.pid == me).expect("own process listed");
        assert!(p.name.to_ascii_lowercase().starts_with("overhead_core"), "{}", p.name);
        assert!(p.memory > 100_000 && p.memory < 2 << 30, "{}", p.memory);
        assert!(p.created > 0);
    }
    #[test]
    fn load_adds_up() {
        let mut m = Monitor::default();
        m.snapshot();
        let t = std::time::Instant::now();
        while t.elapsed().as_millis() < 600 {
            std::hint::black_box(0);
        }
        let s = m.snapshot();
        let one = 100.0 / std::thread::available_parallelism().unwrap().get() as f32;
        assert!(s.overhead > one * 0.5 && s.overhead <= 100.0, "{}", s.overhead);
        assert!(s.memory_used_gb > 0.0 && s.memory_used_gb < s.memory_total_gb);
    }
    #[test]
    fn waiting_is_cheaper_than_measuring() {
        let mut m = Monitor::default();
        assert!(!m.game_running());
        m.snapshot();
        let time = |f: &mut dyn FnMut()| {
            let t = std::time::Instant::now();
            (0..50).for_each(|_| f());
            t.elapsed().as_micros() / 50
        };
        let full = time(&mut || {
            m.snapshot();
        });
        let light = time(&mut || {
            m.game_running();
        });
        println!("full {full} us, light {light} us");
        assert!(light <= full);
    }
    #[test]
    fn protected_apps_stay_open() {
        for e in ["explorer.exe", "vgc.exe", "Overwatch.exe", "System"] {
            assert!(!may_close(e), "{e}");
        }
        assert!(may_close("chrome.exe"));
    }
}
