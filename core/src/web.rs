use std::ffi::c_void;
use std::ptr::{null, null_mut};
use windows_sys::Win32::Networking::WinHttp::*;

const LONGEST_ANSWER: usize = 64 << 10;

struct Handle(*mut c_void);
impl Handle {
    fn new(h: *mut c_void) -> Result<Self, String> {
        if h.is_null() {
            Err(offline())
        } else {
            Ok(Handle(h))
        }
    }
}
impl Drop for Handle {
    fn drop(&mut self) {
        unsafe { WinHttpCloseHandle(self.0) };
    }
}

pub fn offline() -> String {
    "The Overhead server cannot be reached".into()
}

fn ok(result: i32) -> Result<(), String> {
    if result == 0 {
        Err(offline())
    } else {
        Ok(())
    }
}

pub fn parse(base: &str) -> Option<(bool, &str, u16)> {
    let (secure, rest) = match base.strip_prefix("https://") {
        Some(r) => (true, r),
        None => (false, base.strip_prefix("http://")?),
    };
    let rest = rest.trim_end_matches('/');
    let (host, port) = match rest.split_once(':') {
        Some((h, p)) => (h, p.parse().ok()?),
        None => (rest, if secure { 443 } else { 80 }),
    };
    let fine = !host.is_empty() && host.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'.' || b == b'-');
    (fine && (secure || host == "127.0.0.1")).then_some((secure, host, port))
}

pub fn post(base: &str, path: &str, body: &str) -> Result<(u32, String), String> {
    let (secure, host, port) = parse(base).ok_or_else(offline)?;
    let wide = crate::wide;
    unsafe {
        let agent = wide(concat!("Overhead/", env!("CARGO_PKG_VERSION")));
        let session = Handle::new(WinHttpOpen(agent.as_ptr(), WINHTTP_ACCESS_TYPE_AUTOMATIC_PROXY, null(), null(), 0))?;
        ok(WinHttpSetTimeouts(session.0, 5000, 5000, 8000, 8000))?;
        let connection = Handle::new(WinHttpConnect(session.0, wide(host).as_ptr(), port, 0))?;
        let flags = if secure { WINHTTP_FLAG_SECURE } else { 0 };
        let request = Handle::new(WinHttpOpenRequest(connection.0, wide("POST").as_ptr(), wide(path).as_ptr(), null(), null(), null(), flags))?;
        let never = WINHTTP_OPTION_REDIRECT_POLICY_NEVER;
        ok(WinHttpSetOption(request.0, WINHTTP_OPTION_REDIRECT_POLICY, (&never as *const u32).cast(), 4))?;
        let headers = wide("content-type: application/json");
        let n = body.len() as u32;
        ok(WinHttpSendRequest(request.0, headers.as_ptr(), u32::MAX, body.as_ptr().cast(), n, n, 0))?;
        ok(WinHttpReceiveResponse(request.0, null_mut()))?;
        let (mut status, mut size) = (0u32, 4u32);
        let what = WINHTTP_QUERY_STATUS_CODE | WINHTTP_QUERY_FLAG_NUMBER;
        ok(WinHttpQueryHeaders(request.0, what, null(), (&mut status as *mut u32).cast(), &mut size, null_mut()))?;
        let mut answer = vec![];
        let mut part = [0u8; 4096];
        loop {
            let mut read = 0;
            ok(WinHttpReadData(request.0, part.as_mut_ptr().cast(), part.len() as u32, &mut read))?;
            if read == 0 {
                break;
            }
            answer.extend_from_slice(&part[..read as usize]);
            if answer.len() > LONGEST_ANSWER {
                return Err(offline());
            }
        }
        Ok((status, String::from_utf8_lossy(&answer).into_owned()))
    }
}

#[cfg(test)]
mod tests {
    use super::parse;
    #[test]
    fn only_encrypted_addresses_or_this_pc() {
        assert_eq!(parse("https://overhead.example.workers.dev"), Some((true, "overhead.example.workers.dev", 443)));
        assert_eq!(parse("https://a.b:8443/"), Some((true, "a.b", 8443)));
        assert_eq!(parse("http://127.0.0.1:8787"), Some((false, "127.0.0.1", 8787)));
        for bad in ["http://a.b", "ftp://a.b", "https://", "https://a b", "https://a.b/path", "https://user@a.b", ""] {
            assert_eq!(parse(bad), None, "{bad}");
        }
    }
}
