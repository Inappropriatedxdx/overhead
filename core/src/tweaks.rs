use crate::games;
use crate::helper::{self, Op, GPU_KEY};
use crate::journal::{Entry, Journal};
use crate::reg::{self, Backup, Hive, Raw};
use serde::Serialize;
use std::io;

pub const GAMEBAR: &str = r"Software\Microsoft\GameBar";
pub const GAMECONFIG: &str = r"System\GameConfigStore";
pub const GAMEDVR: &str = r"Software\Microsoft\Windows\CurrentVersion\GameDVR";
pub const DIRECTX: &str = r"Software\Microsoft\DirectX\UserGpuPreferences";
pub const MOUSE: &str = r"Control Panel\Mouse";
const LAYERS: &str = r"Software\Microsoft\Windows NT\CurrentVersion\AppCompatFlags\Layers";
const STICKY: &str = r"Control Panel\Accessibility\StickyKeys";
const LOOKS: &str = r"Software\Microsoft\Windows\CurrentVersion\Themes\Personalize";
const CLASSIC_FULLSCREEN: &str = "DISABLEDXMAXIMIZEDWINDOWEDMODE";
const RUN: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
const HIGH_PERFORMANCE: &str = "8c5e7fdae8bf4a969a85a6e23a8c635c";

pub struct Tweak {
    pub id: &'static str,
    pub name: &'static str,
    pub why: &'static str,
    pub recommended: bool,
    pub admin: bool,
    pub restart: bool,
}

pub const TWEAKS: &[Tweak] = &[
    Tweak {
        id: "power",
        name: "High performance power plan",
        why: "Stops the CPU from parking cores and dropping its clock between frames. Uses more power, so it is skipped on battery.",
        recommended: true, admin: false, restart: false,
    },
    Tweak {
        id: "recording",
        name: "Background recording off",
        why: "Windows can keep recording the last minutes of play. This frees the CPU and video encoder it uses. Your own clips in other apps still work.",
        recommended: true, admin: false, restart: false,
    },
    Tweak {
        id: "game_mode",
        name: "Game Mode on",
        why: "Windows favours the game and holds back driver installs and restart prompts while you play.",
        recommended: true, admin: false, restart: false,
    },
    Tweak {
        id: "windowed",
        name: "Faster windowed games",
        why: "Lets older DirectX games in a window or borderless use the low-latency path that fullscreen has. Restart the game to see it.",
        recommended: true, admin: false, restart: false,
    },
    Tweak {
        id: "sticky",
        name: "Sticky Keys pop-up off",
        why: "Pressing Shift five times opens a Windows question in the middle of a fight. This turns that shortcut off. Sticky Keys itself still works from Settings.",
        recommended: true, admin: false, restart: true,
    },
    Tweak {
        id: "transparency",
        name: "Window transparency off",
        why: "The blur behind the taskbar and menus is drawn by the graphics card all the time. You notice it on small or old cards.",
        recommended: false, admin: false, restart: false,
    },
    Tweak {
        id: "hags",
        name: "Hardware GPU scheduling",
        why: "The graphics card manages its own queue. Needed for DLSS Frame Generation. It helps some PCs and hurts others, so test it.",
        recommended: false, admin: true, restart: true,
    },
    Tweak {
        id: "mouse",
        name: "Mouse acceleration off",
        why: "The pointer moves the same distance at any speed. Shooters with raw input already ignore it; the desktop and other games do not.",
        recommended: false, admin: false, restart: false,
    },
];

#[derive(Serialize, Clone, Debug)]
pub struct TweakState {
    pub id: String,
    pub name: String,
    pub why: String,
    pub recommended: bool,
    pub admin: bool,
    pub restart: bool,
    pub on: bool,
    pub ours: bool,
    pub unavailable: Option<String>,
}

fn changes(id: &str) -> io::Result<Vec<Backup>> {
    let user = |p: &str, n: &str, v: Raw| reg::backup(Hive::User, p, n, v);
    Ok(match id {
        "game_mode" => vec![user(GAMEBAR, "AutoGameModeEnabled", Raw::dword(1))?],
        "recording" => vec![user(GAMECONFIG, "GameDVR_Enabled", Raw::dword(0))?, user(GAMEDVR, "AppCaptureEnabled", Raw::dword(0))?],
        "windowed" => {
            let now = reg::text(Hive::User, DIRECTX, "DirectXUserGlobalSettings").unwrap_or_default();
            vec![user(DIRECTX, "DirectXUserGlobalSettings", Raw::text(&merge(&now, "SwapEffectUpgradeEnable", "1")))?]
        }
        "mouse" => {
            vec![user(MOUSE, "MouseSpeed", Raw::text("0"))?, user(MOUSE, "MouseThreshold1", Raw::text("0"))?, user(MOUSE, "MouseThreshold2", Raw::text("0"))?]
        }
        "sticky" => {
            let now: u32 = reg::text(Hive::User, STICKY, "Flags").and_then(|t| t.parse().ok()).unwrap_or(510);
            vec![user(STICKY, "Flags", Raw::text(&(now & !4).to_string()))?]
        }
        "transparency" => vec![user(LOOKS, "EnableTransparency", Raw::dword(0))?],
        "hags" => vec![reg::backup(Hive::Machine, GPU_KEY, "HwSchMode", Raw::dword(2))?],
        _ => match id.split_once(':') {
            Some(("fullscreen", g)) => {
                let path = exe_of(g)?;
                let now = reg::text(Hive::User, LAYERS, &path).unwrap_or_default();
                let new = if now.is_empty() {
                    format!("~ {CLASSIC_FULLSCREEN}")
                } else if now.contains(CLASSIC_FULLSCREEN) {
                    now
                } else {
                    format!("{now} {CLASSIC_FULLSCREEN}")
                };
                vec![user(LAYERS, &path, Raw::text(&new))?]
            }
            Some(("fastgpu", g)) => {
                let path = exe_of(g)?;
                let now = reg::text(Hive::User, DIRECTX, &path).unwrap_or_default();
                vec![user(DIRECTX, &path, Raw::text(&merge(&now, "GpuPreference", "2")))?]
            }
            Some(("prio", g)) => games::executables(g)
                .iter()
                .map(|e| reg::backup(Hive::Machine, &helper::perf_path(e), "CpuPriorityClass", Raw::dword(3)))
                .collect::<io::Result<_>>()?,
            _ => return Err(io::Error::new(io::ErrorKind::InvalidInput, "unknown setting")),
        },
    })
}

fn exe_of(game: &str) -> io::Result<String> {
    games::exe_path(game)
        .map(|p| p.to_string_lossy().replace('/', "\\"))
        .ok_or_else(|| io::Error::new(io::ErrorKind::NotFound, "The game's file was not found"))
}

fn merge(current: &str, key: &str, value: &str) -> String {
    let mut out: Vec<String> = current.split(';').filter(|p| !p.is_empty() && p.split('=').next() != Some(key)).map(Into::into).collect();
    out.push(format!("{key}={value}"));
    out.join(";") + ";"
}

pub fn is_on(id: &str) -> bool {
    if id == "power" {
        return power::active().as_deref() == Some(HIGH_PERFORMANCE);
    }
    if id == "game_mode" {
        let v = reg::read(Hive::User, GAMEBAR, "AutoGameModeEnabled").ok().flatten();
        return v.and_then(|r| r.as_dword()).unwrap_or(1) == 1;
    }
    if id == "windowed" {
        let t = reg::text(Hive::User, DIRECTX, "DirectXUserGlobalSettings").unwrap_or_default();
        return t.split(';').any(|p| p == "SwapEffectUpgradeEnable=1");
    }
    changes(id).is_ok_and(|c| !c.is_empty() && c.iter().all(|b| b.is_applied()))
}

fn unavailable(id: &str) -> Option<String> {
    match id {
        "power" if power::on_battery() => Some("Plug in the charger to use this".into()),
        "windowed" if windows_build() < 22000 => Some("Needs Windows 11".into()),
        "hags" if reg::read(Hive::Machine, GPU_KEY, "HwSchMode").ok().flatten().is_none() => Some("Your graphics driver does not offer it".into()),
        _ => None,
    }
}

fn windows_build() -> u32 {
    reg::text(Hive::Machine, r"SOFTWARE\Microsoft\Windows NT\CurrentVersion", "CurrentBuildNumber").and_then(|s| s.parse().ok()).unwrap_or(0)
}

pub fn list(j: &Journal) -> Vec<TweakState> {
    TWEAKS
        .iter()
        .map(|t| TweakState {
            id: t.id.into(),
            name: t.name.into(),
            why: t.why.into(),
            recommended: t.recommended,
            admin: t.admin,
            restart: t.restart,
            on: is_on(t.id),
            ours: j.has(t.id),
            unavailable: unavailable(t.id),
        })
        .collect()
}

pub fn apply(j: &mut Journal, ids: &[String]) -> io::Result<Vec<(String, String)>> {
    let mut failed = vec![];
    let mut elevated: Vec<(String, Vec<Backup>)> = vec![];
    for id in ids {
        if j.has(id) && is_on(id) {
            continue;
        }
        if let Some(why) = unavailable(id) {
            failed.push((id.clone(), why));
            continue;
        }
        if id == "power" {
            if is_on(id) {
                continue;
            }
            let Some(before) = power::active() else {
                failed.push((id.clone(), "The current power plan could not be read".into()));
                continue;
            };
            j.entries.insert(id.clone(), Entry { power_plan: Some(before), ..Default::default() });
            j.save()?;
            if !power::activate(HIGH_PERFORMANCE) {
                j.entries.remove(id);
                j.save()?;
                failed.push((id.clone(), "This PC has no High performance plan".into()));
            }
            continue;
        }
        let todo: Vec<Backup> = match changes(id) {
            Ok(c) => c.into_iter().filter(|b| !b.is_applied()).collect(),
            Err(e) => {
                failed.push((id.clone(), e.to_string()));
                continue;
            }
        };
        if todo.is_empty() || (is_on(id) && !j.has(id)) {
            continue;
        }
        let entry = j.entries.entry(id.clone()).or_default();
        for b in &todo {
            match entry.registry.iter_mut().find(|o| o.hive == b.hive && o.path == b.path && o.name == b.name) {
                Some(old) => old.written = b.written.clone(),
                None => entry.registry.push(b.clone()),
            }
        }
        j.save()?;
        if todo.iter().any(|b| b.hive == Hive::Machine) {
            elevated.push((id.clone(), todo));
        } else if let Err(e) = todo.iter().try_for_each(|b| b.apply()) {
            roll_back(j, id)?;
            failed.push((id.clone(), e.to_string()));
        } else if id == "mouse" {
            mouse::refresh();
        }
    }
    if !elevated.is_empty() {
        let ops: Vec<Op> = elevated.iter().flat_map(|(_, b)| b.iter().filter_map(|b| to_op(b, Some(&b.written)))).collect();
        if let Err(e) = helper::run_elevated(&ops) {
            for (id, backups) in &elevated {
                if !backups.iter().all(|b| b.is_applied()) {
                    if !backups.iter().any(|b| b.is_applied()) {
                        j.entries.remove(id);
                    }
                    failed.push((id.clone(), e.to_string()));
                }
            }
            j.save()?;
        }
    }
    Ok(failed)
}

fn to_op(b: &Backup, value: Option<&Raw>) -> Option<Op> {
    let v = value.and_then(|r| r.as_dword());
    if b.name == "HwSchMode" {
        return Some(Op::Hags(v));
    }
    let mut parts = b.path.rsplit('\\');
    (parts.next() == Some("PerfOptions")).then_some(())?;
    Some(Op::Priority { exe: parts.next()?.to_string(), class: v })
}

fn roll_back(j: &mut Journal, id: &str) -> io::Result<()> {
    if let Some(e) = j.entries.get(id) {
        e.registry.iter().try_for_each(|b| b.restore())?;
    }
    j.entries.remove(id);
    j.save()
}

pub fn revert(j: &mut Journal, ids: &[String]) -> io::Result<Vec<(String, String)>> {
    let mut failed = vec![];
    let mut elevated: Vec<String> = vec![];
    let mut ops = vec![];
    for id in ids {
        let Some(e) = j.entries.get(id).cloned() else { continue };
        if let Some(plan) = &e.power_plan {
            if is_on("power") && !power::activate(plan) {
                failed.push((id.clone(), "The old power plan no longer exists".into()));
                continue;
            }
            j.entries.remove(id);
            j.save()?;
            continue;
        }
        let machine: Vec<&Backup> = e.registry.iter().filter(|b| b.hive == Hive::Machine && b.is_applied()).collect();
        if !machine.is_empty() {
            ops.extend(machine.iter().filter_map(|b| to_op(b, b.previous.as_ref())));
            elevated.push(id.clone());
            continue;
        }
        match roll_back(j, id) {
            Ok(()) if id == "mouse" => mouse::refresh(),
            Ok(()) => {}
            Err(e) => failed.push((id.clone(), e.to_string())),
        }
    }
    if !elevated.is_empty() {
        let result = helper::run_elevated(&ops);
        for id in elevated {
            let still = j.entries.get(&id).is_some_and(|e| e.registry.iter().any(|b| b.is_applied() && b.previous.as_ref() != Some(&b.written)));
            if still {
                let why = result.as_ref().err().map_or("Not restored".into(), |e| e.to_string());
                failed.push((id, why));
            } else {
                j.entries.remove(&id);
            }
        }
        j.save()?;
    }
    Ok(failed)
}

pub fn autostart() -> bool {
    reg::text(Hive::User, RUN, "Overhead").is_some()
}

pub fn set_autostart(on: bool) -> io::Result<()> {
    set_autostart_of(&std::env::current_exe()?, on)
}

pub fn set_autostart_of(exe: &std::path::Path, on: bool) -> io::Result<()> {
    if on {
        reg::write(Hive::User, RUN, "Overhead", &Raw::text(&format!("\"{}\" --tray", exe.display())))
    } else {
        reg::delete(Hive::User, RUN, "Overhead")
    }
}

mod power {
    use windows_sys::core::GUID;
    use windows_sys::Win32::Foundation::LocalFree;
    use windows_sys::Win32::System::Power::*;

    pub fn active() -> Option<String> {
        unsafe {
            let mut p: *mut GUID = std::ptr::null_mut();
            if PowerGetActiveScheme(std::ptr::null_mut(), &mut p) != 0 || p.is_null() {
                return None;
            }
            let g = *p;
            LocalFree(p.cast());
            let tail: String = g.data4.iter().map(|b| format!("{b:02x}")).collect();
            Some(format!("{:08x}{:04x}{:04x}{tail}", g.data1, g.data2, g.data3))
        }
    }

    pub fn activate(hex: &str) -> bool {
        let Ok(n) = u128::from_str_radix(hex, 16) else { return false };
        unsafe { PowerSetActiveScheme(std::ptr::null_mut(), &GUID::from_u128(n)) == 0 }
    }

    pub fn on_battery() -> bool {
        unsafe {
            let mut s: SYSTEM_POWER_STATUS = std::mem::zeroed();
            GetSystemPowerStatus(&mut s) != 0 && s.ACLineStatus == 0
        }
    }
}

mod mouse {
    use crate::reg::{self, Hive};
    use windows_sys::Win32::UI::WindowsAndMessaging::{SystemParametersInfoW, SPI_SETMOUSE};

    pub fn refresh() {
        let n = |k: &str| reg::text(Hive::User, super::MOUSE, k).and_then(|s| s.parse().ok()).unwrap_or(0);
        let mut v: [i32; 3] = [n("MouseThreshold1"), n("MouseThreshold2"), n("MouseSpeed")];
        unsafe { SystemParametersInfoW(SPI_SETMOUSE, 0, v.as_mut_ptr().cast(), 0) };
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn merge_keeps_other_settings() {
        assert_eq!(merge("", "A", "1"), "A=1;");
        assert_eq!(merge("VRROptimizeEnable=0;A=0;", "A", "1"), "VRROptimizeEnable=0;A=1;");
    }

    #[test]
    fn apply_then_undo_restores_everything() {
        let dir = std::env::temp_dir().join(format!("oh-test-{}", std::process::id()));
        std::env::set_var("OVERHEAD_DATA_DIR", &dir);
        let ids = |v: &[&str]| v.iter().map(|s| s.to_string()).collect::<Vec<_>>();

        reg::delete(Hive::User, GAMECONFIG, "GameDVR_Enabled").unwrap();
        reg::write(Hive::User, GAMEDVR, "AppCaptureEnabled", &Raw::dword(7)).unwrap();
        reg::write(Hive::User, MOUSE, "MouseSpeed", &Raw::text("1")).unwrap();
        reg::write(Hive::User, MOUSE, "MouseThreshold1", &Raw::text("6")).unwrap();
        reg::write(Hive::User, MOUSE, "MouseThreshold2", &Raw::text("10")).unwrap();
        reg::write(Hive::User, STICKY, "Flags", &Raw::text("510")).unwrap();
        reg::write(Hive::Machine, GPU_KEY, "HwSchMode", &Raw::dword(1)).unwrap();
        let ow = helper::perf_path("Overwatch.exe");
        let val = helper::perf_path("VALORANT-Win64-Shipping.exe");
        reg::delete(Hive::Machine, &val, "CpuPriorityClass").unwrap();
        reg::write(Hive::Machine, &ow, "CpuPriorityClass", &Raw::dword(2)).unwrap();

        let all = ids(&["recording", "sticky", "mouse", "hags", "prio:valorant", "prio:overwatch"]);
        let mut j = Journal::load().unwrap();
        assert_eq!(apply(&mut j, &all).unwrap(), vec![]);
        for id in &all {
            assert!(is_on(id), "{id} on");
            assert!(j.has(id), "{id} in journal");
        }
        let mut j = Journal::load().unwrap();
        assert_eq!(apply(&mut j, &all).unwrap(), vec![]);
        reg::write(Hive::User, MOUSE, "MouseThreshold2", &Raw::text("42")).unwrap();

        assert_eq!(revert(&mut j, &all).unwrap(), vec![]);
        assert!(j.entries.is_empty());
        assert_eq!(reg::read(Hive::User, GAMECONFIG, "GameDVR_Enabled").unwrap(), None);
        assert_eq!(reg::read(Hive::User, GAMEDVR, "AppCaptureEnabled").unwrap(), Some(Raw::dword(7)));
        assert_eq!(reg::text(Hive::User, STICKY, "Flags").as_deref(), Some("510"));
        assert_eq!(reg::text(Hive::User, MOUSE, "MouseSpeed").as_deref(), Some("1"));
        assert_eq!(reg::text(Hive::User, MOUSE, "MouseThreshold2").as_deref(), Some("42"));
        assert_eq!(reg::read(Hive::Machine, GPU_KEY, "HwSchMode").unwrap(), Some(Raw::dword(1)));
        assert_eq!(reg::read(Hive::Machine, &ow, "CpuPriorityClass").unwrap(), Some(Raw::dword(2)));
        assert_eq!(reg::read(Hive::Machine, &val, "CpuPriorityClass").unwrap(), None);
        let _ = std::fs::remove_dir_all(dir);
    }
}
