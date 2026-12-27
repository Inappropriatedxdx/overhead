use crate::journal::Journal;
use crate::reg::{self, Hive};
use serde::Serialize;
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime};

#[derive(Serialize, Clone, Debug)]
pub struct Item {
    pub id: String,
    pub name: String,
    pub note: String,
    pub bytes: u64,
    pub files: u32,
    pub recommended: bool,
}

#[derive(Serialize, Clone, Debug)]
pub struct Scan {
    pub items: Vec<Item>,
    pub gpu: Option<String>,
    pub driver_changed: bool,
}

#[derive(Serialize, Clone, Debug, Default)]
pub struct Cleaned {
    pub bytes: u64,
    pub files: u32,
    pub skipped: u32,
}

struct Target {
    dir: PathBuf,
    older_than: Option<Duration>,
}

fn env(k: &str) -> Option<PathBuf> {
    std::env::var_os(k).map(PathBuf::from).filter(|p| p.is_absolute() && p.components().count() > 2)
}

const IDS: &[&str] = &["temp", "crashes", "logs", "shaders"];

fn targets(id: &str) -> Vec<Target> {
    let local = env("LOCALAPPDATA");
    let low = env("USERPROFILE").map(|p| p.join("AppData").join("LocalLow"));
    let mut v = vec![];
    let mut add = |base: &Option<PathBuf>, subs: &[&str], older_than: Option<Duration>| {
        if let Some(b) = base {
            v.extend(subs.iter().map(|s| Target { dir: b.join(s), older_than }));
        }
    };
    let day = Duration::from_secs(86_400);
    match id {
        "temp" => add(&local, &["Temp"], Some(day * 2)),
        "crashes" => add(&local, &["CrashDumps", "VALORANT/Saved/Crashes", "FiveM/FiveM.app/crashes"], None),
        "logs" => add(&local, &["VALORANT/Saved/Logs", "Riot Games/Riot Client/Logs", "FiveM/FiveM.app/logs", "Battle.net/Logs"], Some(day * 2)),
        "shaders" => {
            add(&local, &["D3DSCache", "NVIDIA/DXCache", "NVIDIA/GLCache", "AMD/DxCache", "AMD/DxcCache", "AMD/VkCache", "Intel/ShaderCache"], None);
            add(&low, &["NVIDIA/PerDriverVersion/DXCache", "NVIDIA/PerDriverVersion/GLCache", "Intel/ShaderCache"], None);
        }
        _ => {}
    }
    v
}

fn walk(dir: &Path, older: Option<Duration>, f: &mut dyn FnMut(&Path, u64), dirs: &mut dyn FnMut(&Path)) {
    let Ok(rd) = std::fs::read_dir(dir) else { return };
    for e in rd.flatten() {
        let (Ok(t), Ok(m)) = (e.file_type(), e.metadata()) else { continue };
        if t.is_symlink() {
            continue;
        }
        if t.is_dir() {
            walk(&e.path(), older, f, dirs);
            dirs(&e.path());
        } else if older.is_none_or(|o| m.modified().ok().and_then(|x| SystemTime::now().duration_since(x).ok()).is_some_and(|a| a > o)) {
            f(&e.path(), m.len());
        }
    }
}

fn is_link(p: &Path) -> bool {
    std::fs::symlink_metadata(p).map_or(true, |m| m.file_type().is_symlink())
}

fn all_graphics() -> Vec<(String, String)> {
    const C: &str = r"SYSTEM\CurrentControlSet\Control\Class\{4d36e968-e325-11ce-bfc1-08002be10318}";
    let mut all: Vec<_> = reg::subkeys(Hive::Machine, C)
        .into_iter()
        .filter(|k| k.len() == 4 && k.bytes().all(|b| b.is_ascii_digit()))
        .filter_map(|k| {
            let p = format!(r"{C}\{k}");
            Some((reg::text(Hive::Machine, &p, "DriverDesc")?, reg::text(Hive::Machine, &p, "DriverVersion")?))
        })
        .collect();
    let rank = |n: &str| ["NVIDIA", "Radeon", "Arc", "AMD"].iter().position(|k| n.contains(k)).unwrap_or(9);
    all.sort_by_key(|g| rank(&g.0));
    all.dedup();
    all
}

pub fn graphics() -> Option<(String, String)> {
    all_graphics().into_iter().next()
}

pub fn graphics_count() -> usize {
    all_graphics().len()
}

pub fn scan(j: &mut Journal) -> Scan {
    let gpu = graphics();
    let key = gpu.as_ref().map(|g| format!("{} {}", g.0, g.1));
    let driver_changed = match (&j.gpu_driver, &key) {
        (Some(old), Some(new)) => old != new,
        _ => false,
    };
    if j.gpu_driver.is_none() && key.is_some() {
        j.gpu_driver = key;
        let _ = j.save();
    }
    let items = IDS
        .iter()
        .map(|id| {
            let (mut bytes, mut files) = (0, 0);
            for t in targets(id).iter().filter(|t| !is_link(&t.dir)) {
                walk(
                    &t.dir,
                    t.older_than,
                    &mut |_, n| {
                        bytes += n;
                        files += 1
                    },
                    &mut |_| {},
                );
            }
            let (name, note) = match *id {
                "temp" => ("Temporary files", "Left behind by apps, older than two days"),
                "crashes" => ("Crash reports", "Saved after games and apps crashed"),
                "logs" => ("Game logs", "Old Riot, Battle.net and FiveM logs"),
                _ if driver_changed => ("Shader cache", "Your graphics driver changed, so a fresh start helps. The first match may stutter"),
                _ => ("Shader cache", "Keeps games smooth. Clear it only if you see new stutter or glitches"),
            };
            Item { id: id.to_string(), name: name.into(), note: note.into(), bytes, files, recommended: bytes > 0 && (*id != "shaders" || driver_changed) }
        })
        .collect();
    Scan { items, gpu: gpu.map(|g| g.0), driver_changed }
}

pub fn clean(j: &mut Journal, ids: &[String]) -> Cleaned {
    let mut r = Cleaned::default();
    for id in ids.iter().filter(|i| IDS.contains(&i.as_str())) {
        for t in targets(id).iter().filter(|t| !is_link(&t.dir)) {
            walk(
                &t.dir,
                t.older_than,
                &mut |p, n| match std::fs::remove_file(p) {
                    Ok(()) => {
                        r.bytes += n;
                        r.files += 1
                    }
                    Err(_) => r.skipped += 1,
                },
                &mut |d| {
                    let _ = std::fs::remove_dir(d);
                },
            );
        }
        if id == "shaders" {
            j.gpu_driver = graphics().map(|g| format!("{} {}", g.0, g.1));
            let _ = j.save();
        }
    }
    r
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn cleans_only_what_it_should() {
        let root = std::env::temp_dir().join(format!("oh-clean-{}", std::process::id()));
        let d = root.join("a/b");
        std::fs::create_dir_all(&d).unwrap();
        std::fs::write(d.join("old.tmp"), [0u8; 100]).unwrap();
        let mut n = 0;
        walk(&root, Some(Duration::from_secs(3600)), &mut |_, _| n += 1, &mut |_| {});
        assert_eq!(n, 0, "fresh files are kept");
        walk(&root, None, &mut |_, b| n += b, &mut |_| {});
        assert_eq!(n, 100);
        assert!(targets("nonsense").is_empty());
        std::fs::remove_dir_all(root).unwrap();
    }
}
