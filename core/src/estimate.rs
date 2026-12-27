use serde::{Deserialize, Serialize};
use std::path::PathBuf;

const CPU_LIST: &str = "https://browser.geekbench.com/processor-benchmarks.json";
const GPU_LIST: &str = "https://browser.geekbench.com/vulkan-benchmarks.json";
const MONTH: u64 = 30 * 86_400;

#[derive(Deserialize)]
struct List {
    devices: Vec<Device>,
}

#[derive(Deserialize, Clone, Debug)]
pub struct Device {
    pub name: String,
    pub score: u32,
}

#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct Part {
    pub name: String,
    pub score: u32,
    pub beats: u32,
}

#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct Guess {
    pub game: String,
    pub low: u32,
    pub typical: u32,
    pub high: u32,
    pub limit: &'static str,
    pub pcs: Option<u32>,
}

#[derive(Serialize, Clone, Debug)]
pub struct Estimate {
    pub cpu: Option<Part>,
    pub gpu: Option<Part>,
    pub width: u32,
    pub height: u32,
    pub games: Vec<Guess>,
}

struct Factor {
    game: &'static str,
    cpu: f64,
    gpu: f64,
}

const FACTORS: &[Factor] = &[
    Factor { game: "valorant", cpu: 0.155, gpu: 0.0060 },
    Factor { game: "overwatch", cpu: 0.110, gpu: 0.0018 },
    Factor { game: "cs2", cpu: 0.120, gpu: 0.0032 },
];

fn plain(s: &str) -> String {
    let s = s.replace("(R)", " ").replace("(TM)", " ").replace("(tm)", " ").to_lowercase();
    s.split('@').next().unwrap_or("").split_whitespace().collect::<Vec<_>>().join(" ")
}

pub fn find<'a>(list: &'a [Device], name: &str) -> Option<&'a Device> {
    let mine = format!(" {} ", plain(name));
    let laptop = mine.contains(" laptop ") || mine.contains(" mobile ");
    list.iter()
        .filter(|d| d.score > 0)
        .filter(|d| {
            let theirs = plain(&d.name);
            theirs.len() > 5 && mine.contains(&format!(" {theirs} ")) && theirs.contains("laptop") == laptop
        })
        .max_by_key(|d| d.name.len())
}

fn part(list: &[Device], name: &str) -> Option<Part> {
    let d = find(list, name)?;
    let below = list.iter().filter(|x| x.score < d.score).count();
    Some(Part { name: d.name.clone(), score: d.score, beats: (below * 100 / list.len().max(1)) as u32 })
}

pub fn guess(cpu: u32, gpu: u32, width: u32, height: u32) -> Vec<Guess> {
    let size = ((width * height) as f64 / (1920.0 * 1080.0)).powf(0.75).max(0.4);
    let round = |x: f64| ((x / 5.0).round() * 5.0) as u32;
    FACTORS
        .iter()
        .map(|f| {
            let (c, g) = (cpu as f64 * f.cpu, gpu as f64 * f.gpu / size);
            let typical = c.min(g);
            Guess {
                game: f.game.into(),
                low: round(typical * 0.7),
                typical: round(typical),
                high: round(typical * 1.35),
                limit: if c <= g { "cpu" } else { "gpu" },
                pcs: None,
            }
        })
        .collect()
}

fn list(url: &str, name: &str) -> Result<Vec<Device>, String> {
    let file: PathBuf = crate::data_dir().join(name);
    let fresh = file.metadata().and_then(|m| m.modified()).ok().and_then(|t| t.elapsed().ok()).is_some_and(|a| a.as_secs() < MONTH);
    if !fresh {
        let tmp = file.with_extension("part");
        if let Err(e) = download(url, &tmp) {
            if !file.exists() {
                return Err(e);
            }
        } else if serde_json::from_slice::<List>(&std::fs::read(&tmp).unwrap_or_default()).is_ok() {
            std::fs::rename(&tmp, &file).map_err(|e| e.to_string())?;
        }
    }
    let raw = std::fs::read(&file).map_err(|_| "The online list could not be read".to_string())?;
    serde_json::from_slice::<List>(&raw).map(|l| l.devices).map_err(|_| "The online list has changed its format".into())
}

fn download(url: &str, to: &std::path::Path) -> Result<(), String> {
    use windows_sys::Win32::System::Com::Urlmon::URLDownloadToFileW;
    let r =
        unsafe { URLDownloadToFileW(std::ptr::null_mut(), crate::wide(url).as_ptr(), crate::wide(&to.to_string_lossy()).as_ptr(), 0, std::ptr::null_mut()) };
    if r == 0 {
        Ok(())
    } else {
        Err("No connection to browser.geekbench.com".into())
    }
}

pub fn run() -> Result<Estimate, String> {
    let (cpus, gpus) = (list(CPU_LIST, "cpu-scores.json")?, list(GPU_LIST, "gpu-scores.json")?);
    let cpu = part(&cpus, &crate::cpu::name());
    let gpu = crate::cleanup::graphics().and_then(|g| part(&gpus, &g.0));
    let (width, height, _) = crate::check::display::main_mode();
    let games = match (&cpu, &gpu) {
        (Some(c), Some(g)) => guess(c.score, g.score, width, height),
        _ => vec![],
    };
    Ok(Estimate { cpu, gpu, width, height, games })
}

pub fn with_measured(e: &mut Estimate, found: Vec<crate::share::Measured>) {
    for m in found.into_iter().filter(|m| m.game != "fivem") {
        let g = Guess { game: m.game, low: m.low, typical: m.typical, high: m.high, limit: "", pcs: Some(m.pcs) };
        match e.games.iter_mut().find(|x| x.game == g.game) {
            Some(old) => *old = g,
            None => e.games.push(g),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn d(name: &str, score: u32) -> Device {
        Device { name: name.into(), score }
    }

    #[test]
    fn matches_names_the_way_windows_writes_them() {
        let l = [d("AMD Ryzen 5 5600", 1950), d("AMD Ryzen 5 5600X", 2000), d("Intel Core i5-12400F", 1952), d("Intel Core i5-12400", 1940)];
        assert_eq!(find(&l, "AMD Ryzen 5 5600X 6-Core Processor").unwrap().score, 2000);
        assert_eq!(find(&l, "AMD Ryzen 5 5600 6-Core Processor").unwrap().score, 1950);
        assert_eq!(find(&l, "12th Gen Intel(R) Core(TM) i5-12400F").unwrap().score, 1952);
        assert_eq!(find(&l, "Intel(R) Core(TM) i5-12400 CPU @ 2.50GHz").map(|x| x.score), Some(1940));
        assert!(find(&l, "Some CPU").is_none());
        let g = [d("NVIDIA GeForce RTX 3070", 121_926), d("NVIDIA GeForce RTX 3070 Ti", 130_000), d("NVIDIA GeForce RTX 3070 Laptop GPU", 100_000)];
        assert_eq!(find(&g, "NVIDIA GeForce RTX 3070").unwrap().score, 121_926);
        assert_eq!(find(&g, "NVIDIA GeForce RTX 3070 Ti").unwrap().score, 130_000);
        assert_eq!(find(&g, "NVIDIA GeForce RTX 3070 Laptop GPU").unwrap().score, 100_000);
    }

    #[test]
    fn measured_games_replace_the_calculation() {
        let mut e = Estimate { cpu: None, gpu: None, width: 1920, height: 1080, games: guess(2000, 121_926, 1920, 1080) };
        let m = |game: &str| crate::share::Measured { game: game.into(), pcs: 12, low: 280, typical: 300, high: 330 };
        with_measured(&mut e, vec![m("valorant"), m("apex"), m("fivem")]);
        assert_eq!(
            e.games.iter().map(|g| (g.game.as_str(), g.pcs)).collect::<Vec<_>>(),
            [("valorant", Some(12)), ("overwatch", None), ("cs2", None), ("apex", Some(12))]
        );
    }

    #[test]
    fn real_pcs_fall_inside_the_range() {
        let inside = |cpu, gpu, game: &str, fps: u32| {
            let g = guess(cpu, gpu, 1920, 1080).into_iter().find(|g| g.game == game).unwrap();
            assert!((g.low..=g.high).contains(&fps), "{game} {fps} not in {}..{}", g.low, g.high);
        };
        inside(2000, 121_926, "overwatch", 218);
        inside(1952, 86_444, "overwatch", 159);
        inside(1952, 121_926, "cs2", 208);
        inside(1540, 60_000, "valorant", 227);
        let far = guess(2000, 121_926, 3840, 2160);
        assert!(far[1].typical < guess(2000, 121_926, 1920, 1080)[1].typical && far[1].limit == "gpu");
    }
}
