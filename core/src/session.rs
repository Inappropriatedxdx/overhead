use crate::monitor::Proc;
use windows_sys::Win32::Foundation::{CloseHandle, FILETIME, HANDLE};
use windows_sys::Win32::System::Threading::*;

const QUIET: &[&str] = &[
    "chrome.exe",
    "msedge.exe",
    "firefox.exe",
    "brave.exe",
    "opera.exe",
    "vivaldi.exe",
    "arc.exe",
    "onedrive.exe",
    "dropbox.exe",
    "googledrivefs.exe",
    "steamwebhelper.exe",
    "epicgameslauncher.exe",
    "epicwebhelper.exe",
    "eadesktop.exe",
    "creative cloud.exe",
    "adobe desktop service.exe",
    "ccxprocess.exe",
    "adobeipcbroker.exe",
    "coresync.exe",
    "phoneexperiencehost.exe",
    "ms-teams.exe",
    "slack.exe",
    "notion.exe",
    "whatsapp.exe",
    "whatsapp.root.exe",
    "code.exe",
    "cursor.exe",
    "searchindexer.exe",
];

struct Quieted {
    pid: u32,
    created: i64,
    class: u32,
}

#[derive(Default)]
pub struct Session {
    quiet: Vec<Quieted>,
}

fn open(pid: u32, created: i64) -> Option<HANDLE> {
    unsafe {
        let h = OpenProcess(PROCESS_SET_INFORMATION | PROCESS_QUERY_LIMITED_INFORMATION, 0, pid);
        if h.is_null() {
            return None;
        }
        let mut t: [FILETIME; 4] = std::mem::zeroed();
        let ok = GetProcessTimes(h, &mut t[0], &mut t[1], &mut t[2], &mut t[3]) != 0;
        let c = ((t[0].dwHighDateTime as i64) << 32) | t[0].dwLowDateTime as i64;
        if ok && c == created {
            return Some(h);
        }
        CloseHandle(h);
        None
    }
}

unsafe fn efficiency(h: HANDLE, on: bool) {
    let mask = if on { PROCESS_POWER_THROTTLING_EXECUTION_SPEED } else { 0 };
    let s = PROCESS_POWER_THROTTLING_STATE { Version: PROCESS_POWER_THROTTLING_CURRENT_VERSION, ControlMask: mask, StateMask: mask };
    SetProcessInformation(h, ProcessPowerThrottling, &s as *const _ as *const _, std::mem::size_of_val(&s) as u32);
}

pub fn step_aside(on: bool, counting: bool) {
    unsafe {
        let me = GetCurrentProcess();
        efficiency(me, on && !counting);
        SetPriorityClass(me, if on && !counting { IDLE_PRIORITY_CLASS } else { NORMAL_PRIORITY_CLASS });
        if on {
            SetProcessWorkingSetSize(me, usize::MAX, usize::MAX);
        }
    }
}

impl Session {
    pub fn count(&self) -> usize {
        self.quiet.len()
    }

    pub fn quiet_background(&mut self, procs: &[Proc]) {
        for p in procs {
            let known = QUIET.iter().any(|q| p.name.eq_ignore_ascii_case(q));
            if !known || self.quiet.iter().any(|q| q.pid == p.pid && q.created == p.created) {
                continue;
            }
            let Some(h) = open(p.pid, p.created) else { continue };
            unsafe {
                let class = GetPriorityClass(h);
                if class == NORMAL_PRIORITY_CLASS && SetPriorityClass(h, BELOW_NORMAL_PRIORITY_CLASS) != 0 {
                    efficiency(h, true);
                    self.quiet.push(Quieted { pid: p.pid, created: p.created, class });
                }
                CloseHandle(h);
            }
        }
    }

    pub fn restore(&mut self) {
        for q in self.quiet.drain(..) {
            if let Some(h) = open(q.pid, q.created) {
                unsafe {
                    if GetPriorityClass(h) == BELOW_NORMAL_PRIORITY_CLASS {
                        SetPriorityClass(h, q.class);
                    }
                    efficiency(h, false);
                    CloseHandle(h);
                }
            }
        }
    }
}

impl Drop for Session {
    fn drop(&mut self) {
        self.restore();
    }
}
