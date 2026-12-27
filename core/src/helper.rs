use crate::reg::{self, Hive, Raw};
use crate::wide;
use std::io;

const IFEO: &str = r"SOFTWARE\Microsoft\Windows NT\CurrentVersion\Image File Execution Options";
pub const GPU_KEY: &str = r"SYSTEM\CurrentControlSet\Control\GraphicsDrivers";

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum Op {
    Priority { exe: String, class: Option<u32> },
    Hags(Option<u32>),
}

pub fn perf_path(exe: &str) -> String {
    format!(r"{IFEO}\{exe}\PerfOptions")
}

fn num(v: Option<u32>) -> String {
    v.map_or("none".into(), |n| n.to_string())
}

pub fn encode(ops: &[Op]) -> String {
    ops.iter()
        .map(|o| match o {
            Op::Priority { exe, class } => format!("prio:{exe}:{}", num(*class)),
            Op::Hags(v) => format!("hags:{}", num(*v)),
        })
        .collect::<Vec<_>>()
        .join(",")
}

pub fn decode(s: &str) -> Option<Vec<Op>> {
    let val = |t: &str, ok: std::ops::RangeInclusive<u32>| -> Option<Option<u32>> {
        if t == "none" {
            return Some(None);
        }
        t.parse().ok().filter(|n| ok.contains(n)).map(Some)
    };
    s.split(',')
        .map(|p| {
            let f: Vec<&str> = p.split(':').collect();
            match f.as_slice() {
                ["prio", exe, v] if crate::games::allowed_name(exe) => {
                    let class = val(v, 1..=6)?;
                    (class != Some(4)).then(|| Op::Priority { exe: exe.to_string(), class })
                }
                ["hags", v] => Some(Op::Hags(val(v, 1..=2)?)),
                _ => None,
            }
        })
        .collect()
}

pub fn perform(ops: &[Op]) -> io::Result<()> {
    for op in ops {
        match op {
            Op::Priority { exe, class } => {
                let path = perf_path(exe);
                match class {
                    Some(c) => reg::write(Hive::Machine, &path, "CpuPriorityClass", &Raw::dword(*c))?,
                    None => {
                        reg::delete(Hive::Machine, &path, "CpuPriorityClass")?;
                        reg::delete_key_if_empty(Hive::Machine, &path);
                        reg::delete_key_if_empty(Hive::Machine, &format!(r"{IFEO}\{exe}"));
                    }
                }
            }
            Op::Hags(Some(v)) => reg::write(Hive::Machine, GPU_KEY, "HwSchMode", &Raw::dword(*v))?,
            Op::Hags(None) => reg::delete(Hive::Machine, GPU_KEY, "HwSchMode")?,
        }
    }
    Ok(())
}

pub fn run_elevated(ops: &[Op]) -> io::Result<()> {
    if ops.is_empty() {
        return Ok(());
    }
    if cfg!(test) {
        return perform(ops);
    }
    elevate(&format!("--elevated \"{}\"", encode(ops)), true)
}

pub fn elevate(arguments: &str, wait: bool) -> io::Result<()> {
    use windows_sys::Win32::Foundation::{CloseHandle, GetLastError, ERROR_CANCELLED};
    use windows_sys::Win32::System::Threading::{GetExitCodeProcess, WaitForSingleObject};
    use windows_sys::Win32::UI::Shell::{ShellExecuteExW, SEE_MASK_NOCLOSEPROCESS, SHELLEXECUTEINFOW};

    let exe = wide(&std::env::current_exe()?.to_string_lossy());
    let verb = wide("runas");
    let args = wide(arguments);
    unsafe {
        let mut i: SHELLEXECUTEINFOW = std::mem::zeroed();
        i.cbSize = std::mem::size_of::<SHELLEXECUTEINFOW>() as u32;
        i.fMask = SEE_MASK_NOCLOSEPROCESS;
        i.lpVerb = verb.as_ptr();
        i.lpFile = exe.as_ptr();
        i.lpParameters = args.as_ptr();
        if ShellExecuteExW(&mut i) == 0 {
            let e = GetLastError();
            return Err(if e == ERROR_CANCELLED {
                io::Error::new(io::ErrorKind::PermissionDenied, "Windows permission was declined")
            } else {
                io::Error::from_raw_os_error(e as i32)
            });
        }
        if !wait {
            CloseHandle(i.hProcess);
            return Ok(());
        }
        let waited = WaitForSingleObject(i.hProcess, 30_000);
        let mut code = 1u32;
        GetExitCodeProcess(i.hProcess, &mut code);
        CloseHandle(i.hProcess);
        if waited != 0 || code != 0 {
            return Err(io::Error::other("The change could not be written"));
        }
    }
    Ok(())
}

pub fn elevated_main(arg: &str) -> i32 {
    match decode(arg).map(|ops| perform(&ops)) {
        Some(Ok(())) => 0,
        Some(Err(_)) => 2,
        None => 3,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn round_trip_and_rejects_anything_else() {
        let ops = vec![Op::Priority { exe: "Overwatch.exe".into(), class: Some(3) }, Op::Hags(None)];
        assert_eq!(decode(&encode(&ops)), Some(ops));
        for bad in ["prio:explorer.exe:3", "prio:Overwatch.exe:4", "prio:Overwatch.exe:9", "hags:7", "run:cmd", ""] {
            assert_eq!(decode(bad), None, "{bad}");
        }
    }
}
