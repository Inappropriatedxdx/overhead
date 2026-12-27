use std::io::{self, BufRead, BufReader};
use std::os::windows::io::{AsRawHandle, FromRawHandle, OwnedHandle};
use std::time::Duration;
use windows_sys::Win32::Foundation::{GetLastError, ERROR_NO_DATA, ERROR_PIPE_CONNECTED, INVALID_HANDLE_VALUE, WAIT_OBJECT_0};
use windows_sys::Win32::Storage::FileSystem::{FILE_FLAG_FIRST_PIPE_INSTANCE, PIPE_ACCESS_INBOUND};
use windows_sys::Win32::System::Pipes::*;
use windows_sys::Win32::System::Threading::{CreateEventW, SetEvent, WaitForMultipleObjects};

pub type Lines = std::io::Lines<BufReader<std::fs::File>>;

pub fn valid(id: &str) -> bool {
    id.len() == 16 && id.bytes().all(|b| b.is_ascii_hexdigit())
}

fn new_id() -> String {
    use std::hash::{BuildHasher, Hasher};
    format!("{:016x}", std::collections::hash_map::RandomState::new().build_hasher().finish())
}

pub fn connect(id: &str) -> io::Result<std::fs::File> {
    std::fs::OpenOptions::new().write(true).open(format!(r"\\.\pipe\overhead-{id}"))
}

pub fn open(launch: impl FnOnce(&str) -> io::Result<()>) -> Result<(String, Lines), String> {
    let id = new_id();
    let server = unsafe {
        let h = CreateNamedPipeW(
            crate::wide(&format!(r"\\.\pipe\overhead-{id}")).as_ptr(),
            PIPE_ACCESS_INBOUND | FILE_FLAG_FIRST_PIPE_INSTANCE,
            PIPE_TYPE_BYTE | PIPE_WAIT | PIPE_REJECT_REMOTE_CLIENTS,
            1,
            0,
            1 << 16,
            0,
            std::ptr::null(),
        );
        if h == INVALID_HANDLE_VALUE {
            return Err(io::Error::last_os_error().to_string());
        }
        OwnedHandle::from_raw_handle(h)
    };
    launch(&id).map_err(|e| e.to_string())?;
    let (tx, rx) = std::sync::mpsc::channel();
    std::thread::spawn(move || {
        let up =
            unsafe { ConnectNamedPipe(server.as_raw_handle(), std::ptr::null_mut()) != 0 || matches!(GetLastError(), ERROR_PIPE_CONNECTED | ERROR_NO_DATA) };
        if up {
            let mut lines = BufReader::new(std::fs::File::from(server)).lines();
            let first = lines.next().and_then(Result::ok).unwrap_or_default();
            let _ = tx.send((first, lines));
        }
    });
    match rx.recv_timeout(Duration::from_secs(15)) {
        Ok((first, lines)) if first == "ok" => Ok((id, lines)),
        Ok((first, _)) => Err(first.strip_prefix("err ").filter(|r| !r.is_empty()).unwrap_or("The helper stopped").to_string()),
        Err(_) => Err("The helper did not start".into()),
    }
}

fn event(id: &str, what: &str) -> Option<OwnedHandle> {
    let h = unsafe { CreateEventW(std::ptr::null(), 1, 0, crate::wide(&format!(r"Local\overhead-{what}-{id}")).as_ptr()) };
    (!h.is_null()).then(|| unsafe { OwnedHandle::from_raw_handle(h) })
}

pub struct Decision {
    keep: OwnedHandle,
    back: OwnedHandle,
}

impl Decision {
    pub fn new(id: &str) -> Option<Self> {
        Some(Decision { keep: event(id, "keep")?, back: event(id, "back")? })
    }
    pub fn send(&self, keep: bool) {
        unsafe { SetEvent(if keep { self.keep.as_raw_handle() } else { self.back.as_raw_handle() }) };
    }
}

pub fn wait_for_keep(id: &str, seconds: u32) -> bool {
    let Some(d) = Decision::new(id) else { return false };
    let h = [d.keep.as_raw_handle(), d.back.as_raw_handle()];
    unsafe { WaitForMultipleObjects(2, h.as_ptr(), 0, seconds * 1000) == WAIT_OBJECT_0 }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    #[test]
    fn an_early_failure_is_reported_at_once() {
        let began = std::time::Instant::now();
        let r = open(|id| connect(id)?.write_all(b"err no driver\n"));
        assert_eq!(r.err().as_deref(), Some("no driver"));
        assert!(began.elapsed().as_secs() < 5);
        assert!(!valid(r"..\..\x"));
    }

    #[test]
    fn only_a_clear_yes_keeps_the_change() {
        for (answer, kept) in [(Some(true), true), (Some(false), false), (None, false)] {
            let id = new_id();
            let d = Decision::new(&id).unwrap();
            let waiting = std::thread::spawn(move || wait_for_keep(&id, 1));
            if let Some(a) = answer {
                d.send(a);
            }
            assert_eq!(waiting.join().unwrap(), kept);
        }
    }
}
