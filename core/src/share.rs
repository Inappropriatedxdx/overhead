use crate::{bench, report, web};
use serde::{Deserialize, Serialize};
use std::path::PathBuf;
use std::sync::{Mutex, MutexGuard};

const LONGEST_QUEUE: usize = 50;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Place {
    pub server: &'static str,
    pub contact: &'static str,
}

pub fn place() -> Option<Place> {
    let (server, contact) = (option_env!("OVERHEAD_SERVER").unwrap_or("").trim(), option_env!("OVERHEAD_CONTACT").unwrap_or("").trim());
    (web::parse(server).is_some() && contact.len() > 3).then_some(Place { server, contact })
}

#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct Pc {
    pub cpu: String,
    pub gpu: String,
    pub threads: u32,
    pub ram_gb: u32,
    pub ram_ddr: u32,
    pub ram_mhz: u32,
    pub ram_sticks: u32,
}

pub fn pc() -> Pc {
    let sticks = crate::check::installed_memory();
    let known = |name: String| if name.trim().is_empty() { "Unknown".into() } else { name };
    Pc {
        cpu: known(crate::cpu::name()),
        gpu: known(crate::cleanup::graphics().map(|g| g.0).unwrap_or_default()),
        threads: std::thread::available_parallelism().map_or(1, |n| n.get() as u32),
        ram_gb: (sticks.iter().map(|s| s.mb).sum::<u32>() / 1024).max(1),
        ram_ddr: sticks.first().map_or(0, |s| s.ddr as u32),
        ram_mhz: sticks.iter().map(|s| s.running).min().unwrap_or(0),
        ram_sticks: sticks.len() as u32,
    }
}

#[derive(Serialize)]
struct Score {
    single: u32,
    multi: u32,
    latency_ns: f32,
    bandwidth_gb: f32,
    gpu: Option<u32>,
}

#[derive(Serialize)]
struct Game<'a> {
    game: &'a str,
    width: u32,
    height: u32,
    hz: u32,
    minutes: u32,
    average: f32,
    low1: f32,
    stutters: f32,
}

#[derive(Serialize, Deserialize, Default)]
#[serde(default)]
struct Book {
    key: String,
    sent: u32,
    waiting: Vec<(String, serde_json::Value)>,
}

static ONE: Mutex<()> = Mutex::new(());
fn one() -> MutexGuard<'static, ()> {
    ONE.lock().unwrap_or_else(|e| e.into_inner())
}

fn path() -> PathBuf {
    crate::data_dir().join("share.json")
}
fn load() -> Book {
    std::fs::read(path()).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or_default()
}
fn save(b: &Book) -> Result<(), String> {
    let json = serde_json::to_vec(b).map_err(|e| e.to_string())?;
    std::fs::write(path(), json).map_err(|e| e.to_string())
}

fn new_key() -> Result<String, String> {
    use windows_sys::Win32::Security::Cryptography::{BCryptGenRandom, BCRYPT_USE_SYSTEM_PREFERRED_RNG};
    let mut raw = [0u8; 16];
    let r = unsafe { BCryptGenRandom(std::ptr::null_mut(), raw.as_mut_ptr(), 16, BCRYPT_USE_SYSTEM_PREFERRED_RNG) };
    if r != 0 {
        return Err("Windows gave no random number".into());
    }
    Ok(raw.iter().map(|b| format!("{b:02x}")).collect())
}

pub fn count() -> u32 {
    let b = load();
    b.sent + b.waiting.len() as u32
}

pub fn start() -> Result<(), String> {
    let _one = one();
    let mut b = load();
    if b.key.is_empty() {
        b.key = new_key()?;
        save(&b)?;
    }
    Ok(())
}

pub fn stop() -> Result<(), String> {
    let _one = one();
    let mut b = load();
    if b.waiting.is_empty() {
        return Ok(());
    }
    b.waiting.clear();
    save(&b)
}

pub fn benchmark(s: &bench::Score) {
    let score = Score { single: s.single, multi: s.multi, latency_ns: s.latency_ns, bandwidth_gb: s.bandwidth_gb, gpu: s.gpu };
    send(place(), "/v1/benchmark", "benchmark", serde_json::to_value(score));
}

pub fn game(r: &report::Report) {
    let Some(f) = r.fps.as_ref().filter(|_| r.minutes >= 2 && !r.game.starts_with("own-")) else { return };
    let (width, height, hz) = crate::check::display::main_mode();
    let game = Game { game: &r.game, width, height, hz, minutes: r.minutes, average: f.average, low1: f.low1, stutters: f.stutters };
    send(place(), "/v1/game", "game", serde_json::to_value(game));
}

fn send(to: Option<Place>, route: &str, name: &str, what: serde_json::Result<serde_json::Value>) {
    let (Some(to), Ok(what)) = (to, what) else { return };
    let _one = one();
    let mut b = load();
    if b.key.is_empty() {
        return;
    }
    let body = serde_json::json!({ "app": env!("CARGO_PKG_VERSION"), "pc": pc(), name: what });
    b.waiting.push((route.into(), body));
    let old = b.waiting.len().saturating_sub(LONGEST_QUEUE);
    b.waiting.drain(..old);
    flush(to, &mut b);
}

pub fn catch_up() {
    let Some(to) = place() else { return };
    let _one = one();
    let mut b = load();
    if !b.key.is_empty() && !b.waiting.is_empty() {
        flush(to, &mut b);
    }
}

fn flush(to: Place, b: &mut Book) {
    while let Some((route, body)) = b.waiting.first() {
        let mut body = body.clone();
        body["key"] = b.key.clone().into();
        match web::post(to.server, route, &body.to_string()) {
            Ok((200, _)) => b.sent += 1,
            Ok((400, _)) => {}
            _ => break,
        }
        b.waiting.remove(0);
    }
    let _ = save(b);
}

pub fn forget() -> Result<(), String> {
    let _one = one();
    let b = load();
    if !b.key.is_empty() && b.sent > 0 {
        let to = place().ok_or_else(web::offline)?;
        match web::post(to.server, "/v1/forget", &serde_json::json!({ "key": b.key }).to_string())? {
            (200, _) => {}
            _ => return Err(web::offline()),
        }
    }
    match std::fs::remove_file(path()) {
        Err(e) if e.kind() != std::io::ErrorKind::NotFound => Err(e.to_string()),
        _ => Ok(()),
    }
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
pub struct Spread {
    pub low: f32,
    pub middle: f32,
    pub high: f32,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct SameCpu {
    pub pcs: u32,
    pub single: Spread,
    pub multi: Spread,
    pub latency_ns: Spread,
    pub bandwidth_gb: Spread,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct SameGpu {
    pub pcs: u32,
    pub gpu: Spread,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
pub struct Compare {
    pub cpu: Option<SameCpu>,
    pub gpu: Option<SameGpu>,
}

#[derive(Deserialize, Clone, Debug, PartialEq)]
pub struct Measured {
    pub game: String,
    pub pcs: u32,
    pub low: u32,
    pub typical: u32,
    pub high: u32,
}

fn ask<T: serde::de::DeserializeOwned>(route: &str, body: serde_json::Value) -> Result<T, String> {
    let to = place().ok_or_else(web::offline)?;
    match web::post(to.server, route, &body.to_string())? {
        (200, answer) => serde_json::from_str(&answer).map_err(|_| web::offline()),
        _ => Err(web::offline()),
    }
}

fn parts() -> serde_json::Value {
    let p = pc();
    serde_json::json!({ "cpu": p.cpu, "gpu": p.gpu })
}

pub fn compare() -> Result<Compare, String> {
    ask("/v1/compare", serde_json::json!({ "pc": parts() }))
}

pub fn expect() -> Result<Vec<Measured>, String> {
    #[derive(Deserialize)]
    struct Answer {
        games: Vec<Measured>,
    }
    let (width, height, _) = crate::check::display::main_mode();
    ask::<Answer>("/v1/expect", serde_json::json!({ "pc": parts(), "width": width, "height": height })).map(|a| a.games)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn nothing_leaves_without_a_yes_and_everything_can_be_deleted() {
        let score = bench::Score { at: 0, single: 1000, multi: 7000, latency_ns: 80.0, bandwidth_gb: 40.0, gpu: Some(5000) };
        let _ = std::fs::remove_file(path());
        benchmark(&score);
        assert_eq!((count(), path().exists()), (0, false), "nobody said yes");
        start().unwrap();
        let key = load().key;
        assert!(key.len() == 32 && key.bytes().all(|b| b.is_ascii_hexdigit()));
        start().unwrap();
        assert_eq!(load().key, key, "saying yes twice keeps the code");

        let nowhere = Place { server: "http://127.0.0.1:9", contact: "test" };
        for _ in 0..3 {
            send(Some(nowhere), "/v1/benchmark", "benchmark", serde_json::to_value(1));
        }
        assert_eq!((load().waiting.len(), load().sent), (3, 0));
        assert!(!serde_json::to_string(&load().waiting).unwrap().contains(&key), "the code is added only when it is sent");
        stop().unwrap();
        assert_eq!(count(), 0, "a no also counts for what waited");

        if place().is_some() {
            benchmark(&score);
            let fps = crate::fps::Fps { average: 300.0, low1: 180.0, stutters: 1.0 };
            let r = |game: &str| report::Report {
                game: game.into(),
                minutes: 10,
                average: 1.0,
                peak: 1.0,
                memory_peak_gb: 1.0,
                memory_total_gb: 1.0,
                apps: vec![],
                fps: Some(fps.clone()),
                cut: true,
                line: vec![],
            };
            game(&r("valorant"));
            game(&r("own-secret.exe"));
            assert_eq!((load().sent, load().waiting.len()), (2, 0));
            assert_eq!(compare().unwrap(), Compare::default(), "one PC is too few to compare");
            assert_eq!(expect().unwrap(), vec![]);
        } else {
            benchmark(&score);
            assert_eq!(count(), 0, "a public build sends nothing");
            assert!(compare().is_err());
        }
        forget().unwrap();
        assert!(!path().exists());
    }
}
