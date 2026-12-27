use crate::fps::{self, Fps};
use crate::monitor::Snapshot;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::path::PathBuf;

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Report {
    pub game: String,
    pub minutes: u32,
    pub average: f32,
    pub peak: f32,
    pub memory_peak_gb: f32,
    pub memory_total_gb: f32,
    pub apps: Vec<(String, String, f32)>,
    #[serde(default)]
    pub fps: Option<Fps>,
    #[serde(default)]
    pub cut: bool,
    #[serde(default)]
    pub line: Vec<f32>,
}

#[derive(Serialize, Clone, Debug, Default)]
pub struct Live {
    pub game: String,
    pub seconds: f32,
    pub now: Option<f32>,
    pub fps: Option<Fps>,
    pub line: Vec<f32>,
}

const POINTS: usize = 120;
const SHORTEST: f32 = 60.0;

fn shrink(v: &[f32]) -> Vec<f32> {
    let n = v.len().min(POINTS);
    (0..n).map(|i| &v[i * v.len() / n..(i + 1) * v.len() / n]).map(|p| p.iter().sum::<f32>() / p.len() as f32).collect()
}

#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct Proof {
    pub game: String,
    pub with: Option<Side>,
    pub without: Option<Side>,
}

#[derive(Serialize, Clone, Debug, PartialEq)]
pub struct Side {
    pub games: u32,
    pub average: f32,
    pub low1: f32,
}

#[derive(Default)]
pub struct Recorder {
    game: String,
    seconds: f32,
    load: f32,
    peak: f32,
    memory: f32,
    total: f32,
    apps: HashMap<String, (String, f32)>,
    frames: Vec<f32>,
    rates: Vec<f32>,
}

fn path() -> PathBuf {
    crate::data_dir().join("history.json")
}

pub fn history() -> Vec<Report> {
    std::fs::read(path()).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or_default()
}

pub fn last() -> Option<Report> {
    history().pop()
}

pub fn proof(all: &[Report]) -> Vec<Proof> {
    let mut games: Vec<&str> = vec![];
    for r in all.iter().rev().filter(|r| r.fps.is_some()) {
        if !games.contains(&r.game.as_str()) {
            games.push(&r.game);
        }
    }
    let side = |g: &str, cut: bool| {
        let v: Vec<(&Fps, f32)> = all.iter().filter(|r| r.game == g && r.cut == cut).filter_map(|r| Some((r.fps.as_ref()?, r.minutes.max(1) as f32))).collect();
        let time: f32 = v.iter().map(|x| x.1).sum();
        (!v.is_empty()).then(|| Side {
            games: v.len() as u32,
            average: v.iter().map(|(f, m)| f.average * m).sum::<f32>() / time,
            low1: v.iter().map(|(f, m)| f.low1 * m).sum::<f32>() / time,
        })
    };
    games.into_iter().map(|g| Proof { game: g.into(), with: side(g, true), without: side(g, false) }).collect()
}

impl Recorder {
    pub fn add(&mut self, s: &Snapshot, seconds: f32) {
        let Some(g) = s.running.first() else { return };
        self.game = g.clone();
        self.seconds += seconds;
        self.load += s.overhead * seconds;
        self.peak = self.peak.max(s.overhead);
        self.memory = self.memory.max(s.memory_used_gb);
        self.total = s.memory_total_gb;
        for a in &s.apps {
            let e = self.apps.entry(a.exe.clone()).or_insert_with(|| (a.name.clone(), 0.0));
            e.1 += a.cpu * seconds;
        }
    }

    pub fn add_frames(&mut self, game: &str, ms: &[f32]) {
        if game == self.game {
            self.frames.extend_from_slice(ms);
            let sum: f32 = ms.iter().sum();
            if sum > 0.0 {
                self.rates.push(ms.len() as f32 / sum * 1000.0);
            }
        }
    }

    pub fn live(&self) -> Live {
        Live { game: self.game.clone(), seconds: self.seconds, now: self.rates.last().copied(), fps: fps::stats(&self.frames), line: shrink(&self.rates) }
    }

    pub fn finish(&mut self, cut: bool) -> Option<Report> {
        let r = std::mem::take(self);
        if r.seconds < SHORTEST {
            return None;
        }
        let mut apps: Vec<_> = r.apps.into_iter().map(|(exe, (name, sum))| (name, exe, sum / r.seconds)).filter(|a| a.2 >= 0.1).collect();
        apps.sort_by(|a, b| b.2.total_cmp(&a.2));
        apps.truncate(3);
        let report = Report {
            game: r.game,
            minutes: (r.seconds / 60.0).round() as u32,
            average: r.load / r.seconds,
            peak: r.peak,
            memory_peak_gb: r.memory,
            memory_total_gb: r.total,
            apps,
            fps: fps::stats(&r.frames),
            cut,
            line: shrink(&r.rates),
        };
        let mut all = history();
        all.push(report.clone());
        let old = all.len().saturating_sub(100);
        let _ = serde_json::to_vec(&all[old..]).map(|b| std::fs::write(path(), b));
        Some(report)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::monitor::App;
    #[test]
    fn averages_over_time() {
        let app = |n: &str, cpu| App { exe: format!("{n}.exe"), name: n.into(), cpu, memory_mb: 1, closable: true };
        let snap = |o, apps| Snapshot { overhead: o, memory_used_gb: o, memory_total_gb: 32.0, running: vec!["valorant".into()], apps, ..Default::default() };
        let mut r = Recorder::default();
        r.add(&snap(10.0, vec![app("a", 8.0)]), 150.0);
        r.add(&snap(20.0, vec![app("b", 12.0)]), 150.0);
        let x = {
            r.add_frames("valorant", &[5.0; 700]);
            r.add_frames("cs2", &[50.0; 700]);
            r.finish(true).unwrap()
        };
        assert_eq!((x.minutes, x.average, x.peak), (5, 15.0, 20.0));
        assert_eq!(x.apps[0], ("b".into(), "b.exe".into(), 6.0));
        assert_eq!(x.fps.as_ref().unwrap().average.round(), 200.0, "frames of another game are ignored");
        let slow = Report { cut: false, fps: Some(Fps { average: 150.0, low1: 90.0, stutters: 0.0 }), ..x.clone() };
        let p = proof(&[slow, x.clone(), Report { fps: None, ..x.clone() }]);
        assert_eq!(p.len(), 1);
        assert_eq!(p[0].without.as_ref().unwrap().average, 150.0);
        assert_eq!(p[0].with.as_ref().unwrap().games, 1);
        assert_eq!(x.line, [200.0]);
        assert!(r.finish(false).is_none(), "a new recording starts empty");
    }

    #[test]
    fn a_long_line_keeps_its_shape() {
        let mut v = vec![200.0; 600];
        v.extend(vec![100.0; 600]);
        let s = shrink(&v);
        assert_eq!((s.len(), s[0], s[119]), (POINTS, 200.0, 100.0));
        assert_eq!(s.iter().sum::<f32>() / 120.0, 150.0);
        assert_eq!(shrink(&[7.0, 9.0]), [7.0, 9.0]);
        assert!(shrink(&[]).is_empty());
    }
}
