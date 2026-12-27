use crate::reg::{self, Hive};
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};
use std::sync::{LazyLock, RwLock};

struct Game {
    id: &'static str,
    name: &'static str,
    exes: &'static [&'static str],
    uninstall: &'static str,
    steam: u32,
}

const fn game(id: &'static str, name: &'static str, exes: &'static [&'static str], uninstall: &'static str, steam: u32) -> Game {
    Game { id, name, exes, uninstall, steam }
}

const GAMES: &[Game] = &[
    game("valorant", "VALORANT", &["VALORANT-Win64-Shipping.exe"], "Riot Game valorant.live", 0),
    game("overwatch", "Overwatch", &["Overwatch.exe"], "Overwatch", 2357570),
    game("fivem", "FiveM", &["FiveM_GTAProcess.exe"], "", 0),
    game("cs2", "Counter-Strike 2", &["cs2.exe"], "", 730),
    game("fortnite", "Fortnite", &["FortniteClient-Win64-Shipping.exe"], "", 0),
    game("apex", "Apex Legends", &["r5apex.exe", "r5apex_dx12.exe"], "", 1172470),
    game("lol", "League of Legends", &["League of Legends.exe"], "Riot Game league_of_legends.live", 0),
    game("rocketleague", "Rocket League", &["RocketLeague.exe"], "", 252950),
    game("rivals", "Marvel Rivals", &["Marvel-Win64-Shipping.exe"], "", 2767030),
    game("r6", "Rainbow Six Siege", &["RainbowSix.exe", "RainbowSix_DX11.exe"], "", 359550),
    game("dota2", "Dota 2", &["dota2.exe"], "", 570),
    game("gta5", "Grand Theft Auto V", &["GTA5.exe", "GTA5_Enhanced.exe"], "", 271590),
];

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Custom {
    pub id: String,
    pub name: String,
    pub path: PathBuf,
}

fn custom_path() -> PathBuf {
    crate::data_dir().join("games.json")
}

fn saved() -> Vec<Custom> {
    std::fs::read(custom_path()).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or_default()
}

static CUSTOM: LazyLock<RwLock<Vec<Custom>>> = LazyLock::new(|| RwLock::new(saved()));

pub fn reload() {
    *CUSTOM.write().unwrap() = saved();
}

fn file_name(p: &Path) -> Option<&str> {
    p.file_name()?.to_str()
}

const NEVER: &[&str] = &[
    "explorer.exe",
    "svchost.exe",
    "csrss.exe",
    "wininit.exe",
    "winlogon.exe",
    "services.exe",
    "lsass.exe",
    "smss.exe",
    "dwm.exe",
    "audiodg.exe",
    "conhost.exe",
    "cmd.exe",
    "powershell.exe",
    "pwsh.exe",
    "rundll32.exe",
    "taskmgr.exe",
    "regedit.exe",
    "msiexec.exe",
    "dllhost.exe",
    "sihost.exe",
    "ctfmon.exe",
    "consent.exe",
    "msmpeng.exe",
    "vgc.exe",
    "vgtray.exe",
    "overhead.exe",
    "steam.exe",
    "riotclientservices.exe",
    "battle.net.exe",
    "epicgameslauncher.exe",
];

pub fn allowed_name(exe: &str) -> bool {
    let l = exe.to_ascii_lowercase();
    l.len() > 4 && l.len() < 100 && l.ends_with(".exe") && !NEVER.contains(&l.as_str()) && !l.chars().any(|c| c.is_control() || r#"\/:*?"<>|,"#.contains(c))
}

pub fn add(path: &Path) -> Result<Custom, String> {
    let exe = file_name(path).filter(|n| allowed_name(n)).ok_or("Pick the game's own .exe file")?;
    let windows = std::env::var("SystemRoot").unwrap_or_else(|_| r"C:\Windows".into()).to_lowercase();
    if path.to_string_lossy().to_lowercase().starts_with(&windows) {
        return Err("This file belongs to Windows".into());
    }
    if let Some(id) = game_of(exe) {
        return Err(format!("{} is already in your list", name(&id)));
    }
    let stem = exe[..exe.len() - 4].split("-Win64").next().unwrap_or(exe).replace(['_', '-'], " ");
    let c = Custom { id: format!("own-{}", exe.to_ascii_lowercase()), name: stem.trim().to_string(), path: path.into() };
    let mut g = CUSTOM.write().unwrap();
    g.push(c.clone());
    save(&g)?;
    Ok(c)
}

pub fn remove(id: &str) -> Result<(), String> {
    let mut g = CUSTOM.write().unwrap();
    g.retain(|c| c.id != id);
    save(&g)
}

fn save(g: &[Custom]) -> Result<(), String> {
    std::fs::write(custom_path(), serde_json::to_vec_pretty(g).unwrap()).map_err(|e| e.to_string())
}

fn custom(id: &str) -> Option<Custom> {
    CUSTOM.read().unwrap().iter().find(|c| c.id == id).cloned()
}

fn known(id: &str) -> Option<&'static Game> {
    GAMES.iter().find(|g| g.id == id)
}

pub fn name(id: &str) -> String {
    known(id).map(|g| g.name.to_string()).or_else(|| custom(id).map(|c| c.name)).unwrap_or_default()
}

#[derive(Serialize, Clone, Debug)]
pub struct GameInfo {
    pub id: String,
    pub name: String,
    pub installed: bool,
    pub running: bool,
    pub priority: bool,
    pub external: bool,
    pub own: bool,
}

pub fn listed() -> Vec<(String, String, bool, bool)> {
    let mut v: Vec<_> = GAMES
        .iter()
        .enumerate()
        .map(|(i, g)| (i, g, installed(g.id)))
        .filter(|(i, _, here)| *i < 3 || *here)
        .map(|(_, g, here)| (g.id.to_string(), g.name.to_string(), here, false))
        .collect();
    v.extend(CUSTOM.read().unwrap().iter().map(|c| (c.id.clone(), c.name.clone(), c.path.is_file(), true)));
    v
}

pub fn game_of(exe: &str) -> Option<String> {
    if let Some(g) = GAMES.iter().find(|g| g.exes.iter().any(|e| e.eq_ignore_ascii_case(exe))) {
        return Some(g.id.into());
    }
    if exe.get(..7).is_some_and(|p| p.eq_ignore_ascii_case("fivem_b")) && is_versioned_fivem(&exe.to_ascii_lowercase()) {
        return Some("fivem".into());
    }
    CUSTOM.read().unwrap().iter().find(|c| file_name(&c.path).is_some_and(|n| n.eq_ignore_ascii_case(exe))).map(|c| c.id.clone())
}

fn is_versioned_fivem(lower: &str) -> bool {
    lower
        .strip_prefix("fivem_b")
        .and_then(|r| r.strip_suffix("_gtaprocess.exe"))
        .is_some_and(|n| !n.is_empty() && n.len() <= 6 && n.bytes().all(|b| b.is_ascii_digit()))
}

fn fivem_dir() -> Option<PathBuf> {
    let p = PathBuf::from(std::env::var_os("LOCALAPPDATA")?).join("FiveM").join("FiveM.app");
    p.is_dir().then_some(p)
}

pub fn executables(id: &str) -> Vec<String> {
    let mut v: Vec<String> = known(id).map(|g| g.exes.iter().map(|e| e.to_string()).collect()).unwrap_or_default();
    if id == "fivem" {
        if let Some(rd) = fivem_dir().and_then(|d| std::fs::read_dir(d.join("data/cache/subprocess")).ok()) {
            v.extend(rd.flatten().filter_map(|e| e.file_name().into_string().ok()).filter(|n| is_versioned_fivem(&n.to_ascii_lowercase())));
        }
    }
    v.extend(custom(id).and_then(|c| file_name(&c.path).map(Into::into)));
    v
}

pub fn installed(id: &str) -> bool {
    if let Some(c) = custom(id) {
        return c.path.is_file();
    }
    let program_data = std::env::var_os("ProgramData").map(PathBuf::from).unwrap_or_default();
    match id {
        "fivem" => return fivem_dir().is_some(),
        "valorant" if program_data.join("Riot Games/Metadata/valorant.live").is_dir() => return true,
        "fortnite" => return epic_app(&program_data, "Fortnite").is_some(),
        "rocketleague" if epic_app(&program_data, "Sugar").is_some() => return true,
        _ => {}
    }
    known(id).is_some_and(|g| (!g.uninstall.is_empty() && uninstall_has(g.uninstall)) || steam_has(g.steam))
}

fn epic_app(program_data: &Path, app: &str) -> Option<()> {
    let rd = std::fs::read_dir(program_data.join("Epic/EpicGamesLauncher/Data/Manifests")).ok()?;
    rd.flatten()
        .filter_map(|e| serde_json::from_slice::<serde_json::Value>(&std::fs::read(e.path()).ok()?).ok())
        .any(|j| j["AppName"].as_str() == Some(app))
        .then_some(())
}

pub fn launch(id: &str) -> std::io::Result<()> {
    let missing = |m: &str| std::io::Error::new(std::io::ErrorKind::NotFound, m.to_string());
    if let Some(c) = custom(id) {
        let mut cmd = std::process::Command::new(&c.path);
        if let Some(d) = c.path.parent() {
            cmd.current_dir(d);
        }
        return cmd.spawn().map(|_| ());
    }
    let program_data = std::env::var_os("ProgramData").map(PathBuf::from).unwrap_or_default();
    let g = known(id).ok_or_else(|| missing("This game is not in your list"))?;
    match id {
        "valorant" | "lol" => {
            let raw = std::fs::read(program_data.join("Riot Games/RiotClientInstalls.json")).map_err(|_| missing("The Riot Client was not found"))?;
            let j: serde_json::Value = serde_json::from_slice(&raw)?;
            let exe = ["rc_live", "rc_default"]
                .iter()
                .find_map(|k| j[*k].as_str())
                .map(PathBuf::from)
                .filter(|e| e.is_file() && file_name(e).is_some_and(|n| n.eq_ignore_ascii_case("RiotClientServices.exe")))
                .ok_or_else(|| missing("The Riot Client was not found"))?;
            let product = if id == "lol" { "--launch-product=league_of_legends" } else { "--launch-product=valorant" };
            std::process::Command::new(exe).args([product, "--launch-patchline=live"]).spawn().map(|_| ())
        }
        "fivem" => {
            let exe = fivem_dir().and_then(|d| Some(d.parent()?.join("FiveM.exe"))).filter(|e| e.is_file());
            std::process::Command::new(exe.ok_or_else(|| missing("FiveM was not found"))?).spawn().map(|_| ())
        }
        "overwatch" if uninstall_has("Overwatch") => open_link("battlenet://Pro"),
        "fortnite" => open_link("com.epicgames.launcher://apps/Fortnite?action=launch&silent=true"),
        "rocketleague" if !steam_has(g.steam) => open_link("com.epicgames.launcher://apps/Sugar?action=launch&silent=true"),
        _ if steam_has(g.steam) => open_link(&format!("steam://rungameid/{}", g.steam)),
        _ => Err(missing("This game was not found on your PC")),
    }
}

pub fn icon_file(id: &str) -> Option<PathBuf> {
    if let Some(c) = custom(id) {
        return Some(c.path);
    }
    if id == "fivem" {
        return fivem_dir()?.parent().map(|p| p.join("FiveM.exe"));
    }
    let g = known(id)?;
    [g.uninstall.to_string(), format!("Steam App {}", g.steam)].iter().filter(|k| !k.is_empty()).find_map(|key| {
        let t = uninstall_value(key, "DisplayIcon")?;
        let t = t.rsplit_once(',').filter(|(_, n)| n.trim().parse::<i32>().is_ok()).map_or(t.as_str(), |x| x.0);
        Some(PathBuf::from(t.trim_matches('"'))).filter(|p| p.is_file())
    })
}

pub fn exe_path(id: &str) -> Option<PathBuf> {
    static KNOWN: LazyLock<RwLock<std::collections::HashMap<String, Option<PathBuf>>>> = LazyLock::new(Default::default);
    if let Some(p) = KNOWN.read().unwrap().get(id) {
        return p.clone();
    }
    let path = find_exe(id);
    KNOWN.write().unwrap().insert(id.into(), path.clone());
    path
}

fn find_exe(id: &str) -> Option<PathBuf> {
    if let Some(c) = custom(id) {
        return c.path.is_file().then_some(c.path);
    }
    let names = executables(id);
    if id == "fivem" {
        return newest(&fivem_dir()?.join("data/cache/subprocess"), &names);
    }
    let g = known(id)?;
    let riot = || {
        let file = PathBuf::from(std::env::var_os("ProgramData")?)
            .join(format!("Riot Games/Metadata/{0}.live/{0}.live.product_settings.yaml", if id == "lol" { "league_of_legends" } else { id }));
        let text = std::fs::read_to_string(file).ok()?;
        let line = text.lines().find_map(|l| l.trim().strip_prefix("product_install_full_path:"))?;
        Some(PathBuf::from(line.trim().trim_matches('"')))
    };
    let own = || (!g.uninstall.is_empty()).then(|| uninstall_value(g.uninstall, "InstallLocation")).flatten().map(PathBuf::from);
    let steam = || (g.steam != 0).then(|| uninstall_value(&format!("Steam App {}", g.steam), "InstallLocation")).flatten().map(PathBuf::from);
    [riot(), own(), steam()].into_iter().flatten().find_map(|root| search(&root, &names, 5))
}

fn newest(dir: &Path, names: &[String]) -> Option<PathBuf> {
    names.iter().map(|n| dir.join(n)).filter_map(|p| Some((p.metadata().ok()?.modified().ok()?, p))).max().map(|x| x.1)
}

fn search(dir: &Path, names: &[String], depth: u32) -> Option<PathBuf> {
    if let Some(p) = names.iter().map(|n| dir.join(n)).find(|p| p.is_file()) {
        return Some(p);
    }
    if depth == 0 {
        return None;
    }
    std::fs::read_dir(dir).ok()?.flatten().filter(|e| e.file_type().is_ok_and(|t| t.is_dir())).find_map(|e| search(&e.path(), names, depth - 1))
}

pub fn open_link(url: &str) -> std::io::Result<()> {
    use windows_sys::Win32::UI::{Shell::ShellExecuteW, WindowsAndMessaging::SW_SHOWNORMAL};
    let (u, v) = (crate::wide(url), crate::wide("open"));
    let r = unsafe { ShellExecuteW(std::ptr::null_mut(), v.as_ptr(), u.as_ptr(), std::ptr::null(), std::ptr::null(), SW_SHOWNORMAL) };
    if r as usize > 32 {
        Ok(())
    } else {
        Err(std::io::Error::new(std::io::ErrorKind::NotFound, "The game launcher did not open"))
    }
}

fn uninstall_value(key: &str, value: &str) -> Option<String> {
    const U: &str = r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall";
    const W: &str = r"SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall";
    [(Hive::User, U), (Hive::Machine, U), (Hive::Machine, W)].iter().find_map(|(h, p)| reg::text(*h, &format!(r"{p}\{key}"), value))
}

fn uninstall_has(key: &str) -> bool {
    uninstall_value(key, "DisplayName").is_some()
}

fn steam_has(app: u32) -> bool {
    let k = format!(r"Software\Valve\Steam\Apps\{app}");
    app != 0 && reg::read(Hive::User, &k, "Installed").ok().flatten().and_then(|r| r.as_dword()) == Some(1)
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn recognises_only_exact_names() {
        for (exe, id) in
            [("VALORANT-Win64-Shipping.exe", "valorant"), ("overwatch.exe", "overwatch"), ("FiveM_b3258_GTAProcess.exe", "fivem"), ("cs2.exe", "cs2")]
        {
            assert_eq!(game_of(exe).as_deref(), Some(id));
        }
        for no in ["FiveM_b_GTAProcess.exe", "FiveM_b32x_GTAProcess.exe", "vgc.exe", "explorer.exe", "Overwatch Launcher.exe"] {
            assert_eq!(game_of(no), None, "{no}");
        }
    }
    #[test]
    fn only_plain_program_names_are_allowed() {
        assert!(allowed_name("My Game-Win64-Shipping.exe"));
        for no in ["explorer.exe", "LSASS.exe", r"..\x.exe", "a:b.exe", "a,b.exe", "game.bat", ".exe"] {
            assert!(!allowed_name(no), "{no}");
        }
        assert!(add(Path::new(r"C:\Windows\notepad.exe")).is_err());
        assert!(add(Path::new(r"D:\x\cs2.exe")).unwrap_err().contains("Counter-Strike"));
    }
}
