use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::BTreeMap;
use std::io;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

const SETTINGS: &str = "settings.json";
const SHARE: &str = "share.json";
const FILES: [&str; 5] = [SETTINGS, "games.json", "history.json", "benchmarks.json", SHARE];
const KEEP: usize = 5;
const DAY: u64 = 86_400;
const LARGEST: u64 = 20_000_000;

#[derive(Serialize, Deserialize, Clone, PartialEq, Debug)]
pub struct Copy {
    app: String,
    version: String,
    at: u64,
    files: BTreeMap<String, Value>,
}

#[derive(Serialize, Clone, PartialEq, Debug)]
pub struct Summary {
    pub id: String,
    pub at: u64,
    pub version: String,
    pub games: usize,
    pub benchmarks: usize,
}

impl Copy {
    fn summary(&self, id: String) -> Summary {
        let count = |f: &str| self.files.get(f).and_then(Value::as_array).map_or(0, Vec::len);
        Summary { id, at: self.at, version: self.version.clone(), games: count("history.json"), benchmarks: count("benchmarks.json") }
    }
}

fn now() -> u64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0, |d| d.as_secs())
}

fn folder(data: &Path) -> PathBuf {
    data.join("backups")
}

fn write(path: &Path, v: &impl Serialize) -> io::Result<()> {
    let new = path.with_extension("new");
    std::fs::write(&new, serde_json::to_vec(v)?)?;
    std::fs::rename(new, path)
}

fn take(data: &Path, version: &str) -> Option<Copy> {
    let files: BTreeMap<String, Value> =
        FILES.iter().filter_map(|f| Some((f.to_string(), serde_json::from_slice(&std::fs::read(data.join(f)).ok()?).ok()?))).collect();
    (!files.is_empty()).then(|| Copy { app: "overhead".into(), version: version.into(), at: now(), files })
}

fn read(path: &Path) -> Result<Copy, String> {
    let bad = || "This file is not a copy made by Overhead".to_string();
    if std::fs::metadata(path).map_err(|e| e.to_string())?.len() > LARGEST {
        return Err(bad());
    }
    let mut c: Copy = serde_json::from_slice(&std::fs::read(path).map_err(|e| e.to_string())?).map_err(|_| bad())?;
    c.files.retain(|name, _| FILES.contains(&name.as_str()));
    let shaped = |name: &str, right: fn(&Value) -> bool| c.files.get(name).is_none_or(right);
    let whole = shaped(SETTINGS, Value::is_object) && shaped(SHARE, Value::is_object) && FILES[1..4].iter().all(|f| shaped(f, Value::is_array));
    if c.app == "overhead" && whole && !c.files.is_empty() {
        Ok(c)
    } else {
        Err(bad())
    }
}

fn copies(data: &Path) -> Vec<(PathBuf, Copy)> {
    let mut all: Vec<_> = std::fs::read_dir(folder(data)).into_iter().flatten().flatten().filter_map(|f| Some((f.path(), read(&f.path()).ok()?))).collect();
    all.sort_by_key(|(_, c)| std::cmp::Reverse(c.at));
    all
}

fn keep(data: &Path, version: &str) -> io::Result<()> {
    let Some(copy) = take(data, version) else { return Ok(()) };
    let old = copies(data);
    if old.first().is_some_and(|(_, c)| c.files == copy.files) {
        return Ok(());
    }
    std::fs::create_dir_all(folder(data))?;
    let name = copy.at.max(old.first().map_or(0, |(_, c)| c.at + 1));
    write(&folder(data).join(format!("{name}.json")), &Copy { at: name, ..copy })?;
    for (path, _) in old.iter().skip(KEEP - 1) {
        let _ = std::fs::remove_file(path);
    }
    Ok(())
}

fn restore(data: &Path, copy: &Copy, version: &str) -> io::Result<()> {
    keep(data, version)?;
    std::fs::create_dir_all(data)?;
    let present = |f: &str| -> Option<Value> { serde_json::from_slice(&std::fs::read(data.join(f)).ok()?).ok() };
    for f in FILES {
        if f == SHARE && data.join(f).exists() {
            continue;
        }
        match copy.files.get(f) {
            Some(v) => {
                let mut v = v.clone();
                if f == SETTINGS {
                    let lent = present(SETTINGS).and_then(|s| s.get("power_borrowed").cloned()).unwrap_or(Value::Bool(false));
                    v["power_borrowed"] = lent;
                }
                write(&data.join(f), &v)?;
            }
            None => remove(&data.join(f))?,
        }
    }
    Ok(())
}

fn remove(path: &Path) -> io::Result<()> {
    match std::fs::remove_file(path) {
        Err(e) if e.kind() != io::ErrorKind::NotFound => Err(e),
        _ => Ok(()),
    }
}

pub fn daily(version: &str) {
    let data = crate::data_dir();
    if copies(&data).first().is_none_or(|(_, c)| now().saturating_sub(c.at) > DAY) {
        let _ = keep(&data, version);
    }
}

pub fn keep_now(version: &str) -> io::Result<()> {
    keep(&crate::data_dir(), version)
}

pub fn list() -> Vec<Summary> {
    copies(&crate::data_dir()).iter().map(|(p, c)| c.summary(p.file_stem().map(|s| s.to_string_lossy().into_owned()).unwrap_or_default())).collect()
}

pub fn current(version: &str) -> Option<Summary> {
    take(&crate::data_dir(), version).map(|c| c.summary(String::new()))
}

pub fn look(path: &Path) -> Result<Summary, String> {
    read(path).map(|c| c.summary(path.to_string_lossy().into_owned()))
}

pub fn save_to(path: &Path, version: &str) -> Result<(), String> {
    let copy = take(&crate::data_dir(), version).ok_or("There is nothing to save yet")?;
    write(path, &copy).map_err(|e| e.to_string())
}

pub fn bring_back(id: &str, version: &str) -> Result<(), String> {
    let data = crate::data_dir();
    let path = if !id.is_empty() && id.bytes().all(|b| b.is_ascii_digit()) { folder(&data).join(format!("{id}.json")) } else { PathBuf::from(id) };
    restore(&data, &read(&path)?, version).map_err(|e| e.to_string())
}

pub fn start_fresh(version: &str) -> io::Result<()> {
    let data = crate::data_dir();
    keep(&data, version)?;
    FILES.iter().filter(|f| **f != SHARE).try_for_each(|f| remove(&data.join(f)))
}

pub fn erase() -> io::Result<()> {
    std::fs::remove_dir_all(crate::data_dir())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn place(name: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("overhead-copy-{name}-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&d);
        std::fs::create_dir_all(&d).unwrap();
        d
    }
    fn put(d: &Path, f: &str, v: Value) {
        std::fs::write(d.join(f), v.to_string()).unwrap();
    }
    fn get(d: &Path, f: &str) -> Value {
        serde_json::from_slice(&std::fs::read(d.join(f)).unwrap()).unwrap()
    }

    #[test]
    fn a_copy_brings_everything_back_but_never_the_undo_file() {
        let d = place("back");
        put(&d, SETTINGS, json!({"wide": true, "power_borrowed": false}));
        put(&d, "history.json", json!([1, 2, 3]));
        put(&d, "journal.json", json!({"entries": "then"}));
        keep(&d, "1").unwrap();
        assert_eq!(copies(&d)[0].1.summary(String::new()).games, 3);

        put(&d, SETTINGS, json!({"wide": false, "power_borrowed": true}));
        put(&d, "history.json", json!([]));
        put(&d, "games.json", json!(["new"]));
        put(&d, "journal.json", json!({"entries": "now"}));
        let old = copies(&d).pop().unwrap().1;
        restore(&d, &old, "2").unwrap();
        assert_eq!(get(&d, SETTINGS), json!({"wide": true, "power_borrowed": true}), "the loan is about now");
        assert_eq!(get(&d, "history.json"), json!([1, 2, 3]));
        assert!(!d.join("games.json").exists(), "it did not exist then");
        assert_eq!(get(&d, "journal.json"), json!({"entries": "now"}));
        assert_eq!(copies(&d).len(), 2, "what was there before can come back too");
        std::fs::remove_dir_all(d).unwrap();
    }

    #[test]
    fn the_code_for_shared_results_is_never_lost() {
        let d = place("share");
        put(&d, SETTINGS, json!({}));
        keep(&d, "1").unwrap();
        put(&d, SHARE, json!({"key": "now"}));
        let old = copies(&d).pop().unwrap().1;
        restore(&d, &old, "1").unwrap();
        assert_eq!(get(&d, SHARE)["key"], "now");
        std::fs::remove_dir_all(d).unwrap();
    }

    #[test]
    fn five_copies_and_only_when_something_changed() {
        let d = place("five");
        for i in 0..9 {
            put(&d, "history.json", json!([i]));
            keep(&d, "1").unwrap();
            keep(&d, "1").unwrap();
        }
        let all = copies(&d);
        assert_eq!(all.len(), KEEP);
        assert_eq!(all[0].1.files["history.json"], json!([8]), "the newest stays");
        std::fs::remove_dir_all(d).unwrap();
    }

    #[test]
    fn other_files_are_refused() {
        let d = place("bad");
        let f = d.join("x.json");
        for bad in [
            json!({"app": "other", "version": "1", "at": 1, "files": {SETTINGS: {}}}),
            json!({"app": "overhead", "version": "1", "at": 1, "files": {}}),
            json!({"app": "overhead", "version": "1", "at": 1, "files": {"..\\..\\evil.json": {}}}),
            json!({"app": "overhead", "version": "1", "at": 1, "files": {SETTINGS: [1]}}),
            json!([1]),
        ] {
            std::fs::write(&f, bad.to_string()).unwrap();
            assert!(read(&f).is_err(), "{bad}");
        }
        std::fs::remove_dir_all(d).unwrap();
    }
}
