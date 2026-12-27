use serde::Serialize;

#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct Line {
    pub sent: u32,
    pub lost: u32,
    pub average: f32,
    pub jitter: f32,
}

#[derive(Serialize, Clone, Debug)]
pub struct Net {
    pub router: Option<Line>,
    pub internet: Line,
    pub good: bool,
    pub verdict: String,
}

pub fn summary(pings: &[Option<u32>]) -> Line {
    let ok: Vec<f32> = pings.iter().flatten().map(|x| *x as f32).collect();
    let jitter = ok.windows(2).map(|w| (w[1] - w[0]).abs()).sum::<f32>() / (ok.len().max(2) - 1) as f32;
    Line { sent: pings.len() as u32, lost: (pings.len() - ok.len()) as u32, average: ok.iter().sum::<f32>() / ok.len().max(1) as f32, jitter }
}

pub fn judge(router: Option<&Line>, net: &Line) -> (bool, String) {
    let bad = |l: &Line| l.jitter > 5.0 || l.lost * 50 > l.sent;
    if net.lost == net.sent {
        return (false, "No answer. The connection is down or blocks this test.".into());
    }
    match router.filter(|r| r.lost < r.sent) {
        Some(r) if bad(r) || r.average > 8.0 => (false, "The problem is between your PC and the router. Use a cable, or move to 5 GHz Wi-Fi.".into()),
        _ if bad(net) => (false, "Your home network is fine. The line outside is unstable: stop downloads, then ask your provider.".into()),
        _ => (true, "Stable. Lag in a game comes from its server or its distance.".into()),
    }
}

pub fn test() -> Result<Net, String> {
    let router = win::gateway().map(|g| summary(&win::ping(g, 25)));
    let internet = summary(&win::ping(u32::from_ne_bytes([1, 1, 1, 1]), 25));
    let (good, verdict) = judge(router.as_ref(), &internet);
    Ok(Net { router, internet, good, verdict })
}

mod win {
    use windows_sys::Win32::Foundation::INVALID_HANDLE_VALUE;
    use windows_sys::Win32::NetworkManagement::IpHelper::*;

    pub fn gateway() -> Option<u32> {
        unsafe {
            let mut r: MIB_IPFORWARDROW = std::mem::zeroed();
            (GetBestRoute(u32::from_ne_bytes([1, 1, 1, 1]), 0, &mut r) == 0 && r.dwForwardNextHop != 0).then_some(r.dwForwardNextHop)
        }
    }

    pub fn ping(to: u32, times: u32) -> Vec<Option<u32>> {
        unsafe {
            let h = IcmpCreateFile();
            if h == INVALID_HANDLE_VALUE {
                return vec![None; times as usize];
            }
            let data = [0u8; 32];
            let v = (0..times)
                .map(|_| {
                    let mut b = [0u64; 32];
                    let n = IcmpSendEcho(h, to, data.as_ptr().cast(), 32, std::ptr::null(), b.as_mut_ptr().cast(), 256, 800);
                    std::thread::sleep(std::time::Duration::from_millis(60));
                    let r = &*(b.as_ptr() as *const ICMP_ECHO_REPLY);
                    (n > 0 && r.Status == 0).then_some(r.RoundTripTime)
                })
                .collect();
            IcmpCloseHandle(h);
            v
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn finds_where_the_problem_is() {
        let steady = summary(&[Some(10), Some(11), Some(10), Some(11)]);
        assert_eq!((steady.average, steady.jitter, steady.lost), (10.5, 1.0, 0));
        let shaky = summary(&[Some(10), Some(60), None, Some(12)]);
        assert_eq!(shaky.lost, 1);
        let home = summary(&[Some(1), Some(1), Some(1)]);
        let dead = summary(&[None, None]);
        assert!(judge(Some(&home), &steady).0);
        assert!(judge(Some(&shaky), &steady).1.contains("router"));
        assert!(judge(Some(&home), &shaky).1.contains("outside"));
        assert!(judge(Some(&dead), &steady).0, "a silent router is not a fault");
        assert!(judge(None, &dead).1.contains("No answer"));
        assert_eq!(summary(&[]).jitter, 0.0);
    }
}
