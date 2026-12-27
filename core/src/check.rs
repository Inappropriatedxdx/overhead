use serde::Serialize;

#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct Finding {
    pub id: String,
    pub title: String,
    pub note: String,
    pub good: bool,
    pub display: Option<(String, u32)>,
    pub open: Option<String>,
}

fn finding(id: &str, good: bool, title: String, note: &str) -> Finding {
    Finding { id: id.into(), title, note: note.into(), good, display: None, open: None }
}

pub fn run() -> Vec<Finding> {
    let mut v = display::check();
    v.extend(memory(&installed_memory()));
    v.extend(disk());
    v.extend(core_isolation());
    v.extend(crate::gpu::read().and_then(|g| g.rebar).map(rebar));
    v.sort_by_key(|f| f.good);
    v
}

#[derive(Serialize, Debug, Clone)]
pub struct Board {
    pub maker: String,
    pub model: String,
    pub uefi: bool,
}

pub fn board() -> Board {
    use crate::reg::{text, Hive};
    use windows_sys::Win32::System::SystemInformation::{FirmwareTypeUefi, GetFirmwareType};
    const KEY: &str = r"HARDWARE\DESCRIPTION\System\BIOS";
    let read = |name| text(Hive::Machine, KEY, name).unwrap_or_default().trim().to_string();
    let mut kind = 0;
    let uefi = unsafe { GetFirmwareType(&mut kind) } != 0 && kind == FirmwareTypeUefi;
    Board { maker: read("BaseBoardManufacturer"), model: read("BaseBoardProduct"), uefi }
}

#[derive(Serialize, Debug, Clone, PartialEq)]
pub struct Stick {
    pub mb: u32,
    pub ddr: u8,
    pub rated: u32,
    pub running: u32,
}

pub fn installed_memory() -> Vec<Stick> {
    sticks(&smbios())
}

pub fn sticks(raw: &[u8]) -> Vec<Stick> {
    let mut out = vec![];
    let mut d = raw.get(8..).unwrap_or(&[]);
    while d.len() >= 4 {
        let (kind, len) = (d[0], d[1] as usize);
        if len < 4 || d.len() < len {
            break;
        }
        let s = &d[..len];
        let u16_at = |o: usize| s.get(o..o + 2).map_or(0, |b| u16::from_le_bytes([b[0], b[1]]) as u32);
        let u32_at = |o: usize| s.get(o..o + 4).map_or(0, |b| u32::from_le_bytes([b[0], b[1], b[2], b[3]]));
        if kind == 17 {
            let mb = match u16_at(0x0C) {
                0 | 0xFFFF => 0,
                0x7FFF => u32_at(0x1C),
                n if n & 0x8000 != 0 => (n & 0x7FFF) / 1024,
                n => n,
            };
            let ddr = match s.get(0x12) {
                Some(0x18) => 3,
                Some(0x1A) => 4,
                Some(0x22) => 5,
                _ => 0,
            };
            if mb > 0 && ddr > 0 {
                out.push(Stick { mb, ddr, rated: u16_at(0x15), running: u16_at(0x20) });
            }
        }
        let Some(end) = d[len..].windows(2).position(|w| w == [0, 0]) else { break };
        d = &d[len + end + 2..];
        if kind == 127 {
            break;
        }
    }
    out
}

pub fn memory(s: &[Stick]) -> Vec<Finding> {
    let Some(first) = s.first() else { return vec![] };
    let mut v = vec![];
    let running = s.iter().map(|x| x.running).filter(|x| *x > 0).min().unwrap_or(0);
    let rated = s.iter().map(|x| x.rated).filter(|x| *x > 0).min().unwrap_or(0);
    let base = match first.ddr {
        4 => 2666,
        5 => 4800,
        _ => 0,
    };
    if running > 0 {
        let name = format!("DDR{} memory at {running} MT/s", first.ddr);
        if rated > running + 50 {
            v.push(finding(
                "ram_speed",
                false,
                name,
                &format!("It is rated for {rated}. Turn on XMP or EXPO in the BIOS: in CPU-bound games like VALORANT it can matter more than any tweak."),
            ));
        } else if running <= base {
            v.push(finding("ram_speed", false, name, "This is a standard base speed. If your kit is sold as faster, turn on XMP or EXPO in the BIOS."));
        } else {
            v.push(finding("ram_speed", true, name, "Faster than the base speed, so its profile is on."));
        }
    }
    if s.len() == 1 {
        v.push(finding("ram_channels", false, "One memory stick".into(), "Two matching sticks double the memory bandwidth and raise the lowest frame rates."));
    }
    let gb = s.iter().map(|x| x.mb).sum::<u32>() / 1024;
    if gb > 0 && gb < 16 {
        v.push(finding("ram_size", false, format!("{gb} GB of memory"), "Close your browser before you play. Games and Windows fill this easily."));
    }
    v
}

fn core_isolation() -> Option<Finding> {
    use crate::reg::{read, Hive};
    let key = r"SYSTEM\CurrentControlSet\Control\DeviceGuard\Scenarios\HypervisorEnforcedCodeIntegrity";
    let on = read(Hive::Machine, key, "Enabled").ok()??.as_dword()? == 1;
    Some(if on {
        let mut f = finding(
            "isolation",
            true,
            "Memory integrity is on".into(),
            "It protects Windows and can cost a few FPS. Riot's anti-cheat may require it, so Overhead leaves the choice to you.",
        );
        f.open = Some("windowsdefender://coreisolation".into());
        f
    } else {
        finding(
            "isolation",
            true,
            "Memory integrity is off".into(),
            "A little faster, a little less protected. If VALORANT shows a VAN:RESTRICTION error, turn it on.",
        )
    })
}

fn rebar(on: bool) -> Finding {
    if on {
        finding("rebar", true, "Resizable BAR is on".into(), "The CPU reaches all video memory at once.")
    } else {
        finding("rebar", false, "Resizable BAR is off".into(), "Turn on Above 4G Decoding and Resizable BAR in the BIOS. Many newer games gain from it.")
    }
}

fn smbios() -> Vec<u8> {
    use windows_sys::Win32::System::SystemInformation::GetSystemFirmwareTable;
    const RSMB: u32 = u32::from_be_bytes(*b"RSMB");
    unsafe {
        let n = GetSystemFirmwareTable(RSMB, 0, std::ptr::null_mut(), 0);
        let mut b = vec![0u8; n as usize];
        let got = GetSystemFirmwareTable(RSMB, 0, b.as_mut_ptr(), n);
        b.truncate(got.min(n) as usize);
        b
    }
}

fn disk() -> Option<Finding> {
    use windows_sys::Win32::Storage::FileSystem::GetDiskFreeSpaceExW;
    let drive = std::env::var("SystemDrive").unwrap_or_else(|_| "C:".into());
    let (mut free, mut total, mut all) = (0u64, 0u64, 0u64);
    let ok = unsafe { GetDiskFreeSpaceExW(crate::wide(&format!("{drive}\\")).as_ptr(), &mut free, &mut total, &mut all) };
    if ok == 0 || total == 0 {
        return None;
    }
    let gb = free >> 30;
    let low = gb < 20 || free * 100 / total < 8;
    Some(finding(
        "disk",
        !low,
        format!("{gb} GB free on {drive}"),
        if low { "An almost full SSD slows down, and shaders need room. The Clean tab can free some." } else { "Enough room for shaders and updates." },
    ))
}

pub mod display {
    use super::{finding, Finding};
    use windows_sys::Win32::Graphics::Gdi::*;

    fn mode(name: &[u16], n: u32) -> Option<DEVMODEW> {
        unsafe {
            let mut m: DEVMODEW = std::mem::zeroed();
            m.dmSize = std::mem::size_of::<DEVMODEW>() as u16;
            (EnumDisplaySettingsW(name.as_ptr(), n, &mut m) != 0).then_some(m)
        }
    }

    fn text(w: &[u16]) -> String {
        String::from_utf16_lossy(&w[..w.iter().position(|c| *c == 0).unwrap_or(w.len())])
    }

    fn same_size(a: &DEVMODEW, b: &DEVMODEW) -> bool {
        a.dmPelsWidth == b.dmPelsWidth && a.dmPelsHeight == b.dmPelsHeight && a.dmBitsPerPel == b.dmBitsPerPel
    }

    pub fn main_mode() -> (u32, u32, u32) {
        unsafe {
            let mut m: DEVMODEW = std::mem::zeroed();
            m.dmSize = std::mem::size_of::<DEVMODEW>() as u16;
            if EnumDisplaySettingsW(std::ptr::null(), ENUM_CURRENT_SETTINGS, &mut m) != 0 {
                (m.dmPelsWidth, m.dmPelsHeight, m.dmDisplayFrequency)
            } else {
                (1920, 1080, 0)
            }
        }
    }

    pub fn check() -> Vec<Finding> {
        let mut out = vec![];
        for i in 0..16 {
            let mut d: DISPLAY_DEVICEW = unsafe { std::mem::zeroed() };
            d.cb = std::mem::size_of::<DISPLAY_DEVICEW>() as u32;
            if unsafe { EnumDisplayDevicesW(std::ptr::null(), i, &mut d, 0) } == 0 {
                break;
            }
            if d.StateFlags & DISPLAY_DEVICE_ATTACHED_TO_DESKTOP == 0 {
                continue;
            }
            let Some(now) = mode(&d.DeviceName, ENUM_CURRENT_SETTINGS) else { continue };
            let best = (0..).map_while(|n| mode(&d.DeviceName, n)).filter(|m| same_size(m, &now)).map(|m| m.dmDisplayFrequency).max().unwrap_or(0);
            let hz = now.dmDisplayFrequency;
            if hz < 24 {
                continue;
            }
            let title = format!("{}×{} monitor at {hz} Hz", now.dmPelsWidth, now.dmPelsHeight);
            if best > hz + 2 {
                let mut f =
                    finding(&format!("display{i}"), false, title, &format!("It can do {best} Hz. You are not seeing the frames your PC already makes."));
                f.display = Some((text(&d.DeviceName), best));
                out.push(f);
            } else {
                out.push(finding(&format!("display{i}"), true, title, "This is its highest rate at this resolution."));
            }
        }
        out
    }

    pub fn set_rate(display: &str, hz: u32, save: bool) -> Result<u32, String> {
        let name = crate::wide(display);
        let now = mode(&name, ENUM_CURRENT_SETTINGS).ok_or("The monitor was not found")?;
        let new =
            (0..).map_while(|n| mode(&name, n)).find(|m| same_size(m, &now) && m.dmDisplayFrequency == hz).ok_or("The monitor does not offer this rate")?;
        let r = unsafe { ChangeDisplaySettingsExW(name.as_ptr(), &new, std::ptr::null_mut(), if save { CDS_UPDATEREGISTRY } else { 0 }, std::ptr::null()) };
        if r == DISP_CHANGE_SUCCESSFUL {
            Ok(now.dmDisplayFrequency)
        } else {
            Err("Windows did not accept this rate".into())
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn stick(size: u16, kind: u8, rated: u16, running: u16) -> Vec<u8> {
        let mut s = vec![0u8; 0x22];
        s[0] = 17;
        s[1] = 0x22;
        s[0x0C..0x0E].copy_from_slice(&size.to_le_bytes());
        s[0x12] = kind;
        s[0x15..0x17].copy_from_slice(&rated.to_le_bytes());
        s[0x20..0x22].copy_from_slice(&running.to_le_bytes());
        s.extend(b"DIMM A\0Maker\0\0");
        s
    }

    #[test]
    fn reads_memory_sticks() {
        let mut raw = vec![0u8; 8];
        raw.extend([1, 4, 0, 0, 0, 0]);
        raw.extend(stick(8192, 0x1A, 3200, 2133));
        raw.extend(stick(0, 0x1A, 0, 0));
        raw.extend(stick(8192, 0x1A, 3200, 2133));
        raw.extend([127, 4, 0, 0, 0, 0]);
        let s = sticks(&raw);
        assert_eq!(s.len(), 2);
        assert_eq!(s[0], Stick { mb: 8192, ddr: 4, rated: 3200, running: 2133 });
        assert!(sticks(&raw[..30]).len() <= 1, "a cut table does not panic");
        assert!(sticks(&[]).is_empty());
        let f = memory(&s);
        assert_eq!(f.len(), 1);
        assert!(!f[0].good && f[0].note.contains("3200"));
    }

    #[test]
    fn fast_dual_memory_is_fine_and_one_stick_is_not() {
        let fast = Stick { mb: 16384, ddr: 5, rated: 6000, running: 6000 };
        assert!(memory(&[fast.clone(), fast.clone()]).iter().all(|f| f.good));
        assert!(memory(&[fast]).iter().any(|f| f.id == "ram_channels"));
    }

    #[test]
    fn runs_on_this_machine() {
        assert!(run().iter().any(|f| f.id == "disk"));
        assert!(display::set_rate(r"\\.\NOPE", 144, false).is_err());
    }
}
