use overhead_core::{bench, counter, cpu, games, journal::Journal, link, monitor, report, session::Session, share, tweaks};
use serde::{Deserialize, Serialize};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex, MutexGuard};
use std::time::Instant;

pub type Res<T> = Result<T, String>;

pub fn text(e: std::io::Error) -> String {
    e.to_string()
}

pub fn lock<T>(m: &Mutex<T>) -> MutexGuard<'_, T> {
    m.lock().unwrap_or_else(|e| e.into_inner())
}

#[derive(Clone, Serialize, Deserialize)]
#[serde(default)]
pub struct Settings {
    pub quiet: bool,
    pub close_in_game: bool,
    pub power_in_game: bool,
    pub auto_close: Vec<String>,
    pub power_borrowed: bool,
    pub welcomed: bool,
    pub share: bool,
    pub share_asked: bool,
    pub wide: bool,
    pub counter: bool,
    pub counter_large: bool,
    pub counter_at: Option<(i32, i32)>,
    pub language: String,
}

impl Default for Settings {
    fn default() -> Self {
        Settings {
            quiet: false,
            close_in_game: true,
            power_in_game: false,
            auto_close: vec![],
            power_borrowed: false,
            welcomed: false,
            share: false,
            share_asked: false,
            wide: false,
            counter: false,
            counter_large: false,
            counter_at: None,
            language: String::new(),
        }
    }
}

fn settings_path() -> std::path::PathBuf {
    overhead_core::data_dir().join("settings.json")
}

pub struct RateTrial {
    pub display: String,
    pub new: u32,
    pub old: u32,
}

#[derive(Clone, Copy, Default)]
pub struct Pulse {
    pub events: Option<Instant>,
    pub frames: Option<Instant>,
}

#[derive(Clone, Default)]
pub struct Shared {
    settings: Arc<Mutex<Settings>>,
    pub session: Arc<Mutex<Session>>,
    pub last: Arc<Mutex<monitor::Snapshot>>,
    pub changing: Arc<Mutex<()>>,
    pub rate: Arc<Mutex<Option<RateTrial>>>,
    pub overclock: Arc<Mutex<Option<link::Decision>>>,
    pub recorder: Arc<Mutex<report::Recorder>>,
    pub measuring: Arc<AtomicBool>,
    pub pulse: Arc<Mutex<Pulse>>,
    pub live: Arc<Mutex<Option<f32>>>,
    pub cpu: Arc<Mutex<Option<cpu::Reader>>>,
    pub stop_stress: Arc<AtomicBool>,
}

impl Shared {
    pub fn load() -> Self {
        let s = Shared::default();
        s.reload();
        s
    }

    pub fn reload(&self) {
        *lock(&self.settings) = std::fs::read(settings_path()).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or_default();
    }

    pub fn settings(&self) -> Settings {
        lock(&self.settings).clone()
    }

    pub fn change_settings(&self, change: impl FnOnce(&mut Settings)) -> Res<()> {
        let mut s = lock(&self.settings);
        change(&mut s);
        let json = serde_json::to_vec_pretty(&*s).map_err(|e| e.to_string())?;
        std::fs::write(settings_path(), json).map_err(text)
    }

    pub fn italian(&self) -> bool {
        match self.settings().language.as_str() {
            "" => overhead_core::system_language() == "it",
            chosen => chosen == "it",
        }
    }

    pub fn sharing(&self) -> bool {
        self.settings().share && share::place().is_some()
    }

    pub fn counting(&self) -> bool {
        lock(&self.settings).counter && self.measuring.load(Ordering::Relaxed)
    }

    pub fn show_counter(&self) {
        let (look, place) = (self.clone(), self.clone());
        let wanted = move || {
            let s = lock(&look.settings);
            (s.counter && look.measuring.load(Ordering::Relaxed)).then_some(counter::Look { large: s.counter_large, at: s.counter_at })
        };
        counter::open(wanted, move |at| {
            let _ = place.change_settings(|x| x.counter_at = Some(at));
        });
    }

    pub fn playing(&self) -> bool {
        !lock(&self.last).running.is_empty()
    }
}

pub fn journal() -> Res<Journal> {
    Journal::load().map_err(|e| format!("The undo file cannot be read, so nothing was changed. {e}"))
}

#[derive(Serialize)]
pub struct FullState {
    tweaks: Vec<tweaks::TweakState>,
    games: Vec<games::GameInfo>,
    settings: Settings,
    autostart: bool,
    system_language: &'static str,
    measuring: bool,
    auto_close: Vec<(String, String)>,
    active: usize,
    share: Option<Share>,
}

#[derive(Serialize)]
pub struct Share {
    contact: &'static str,
    count: u32,
}

#[derive(Serialize)]
pub struct Outcome {
    pub state: FullState,
    pub failed: Vec<(String, String)>,
}

impl FullState {
    pub fn read(j: &Journal, s: &Shared) -> Self {
        let settings = s.settings();
        let running = lock(&s.last).running.clone();
        let games = games::listed()
            .into_iter()
            .map(|(id, name, installed, own)| {
                let priority = format!("prio:{id}");
                let (on, ours) = (tweaks::is_on(&priority), j.has(&priority));
                games::GameInfo { running: running.contains(&id), id, name, installed, own, priority: on || ours, external: on && !ours }
            })
            .collect();
        FullState {
            tweaks: tweaks::list(j),
            games,
            active: j.entries.len() + settings.quiet as usize + overhead_core::profiles::active().len(),
            auto_close: settings.auto_close.iter().map(|e| (e.clone(), monitor::readable(e))).collect(),
            measuring: s.measuring.load(Ordering::Relaxed),
            settings,
            share: share::place().map(|p| Share { contact: p.contact, count: share::count() }),
            autostart: tweaks::autostart(),
            system_language: overhead_core::system_language(),
        }
    }
}

#[derive(Serialize)]
pub struct Stats {
    pub history: Vec<report::Report>,
    pub proof: Vec<report::Proof>,
    pub names: std::collections::HashMap<String, String>,
}

#[derive(Serialize)]
pub struct LiveGame {
    pub state: &'static str,
    pub name: String,
    #[serde(flatten)]
    pub live: report::Live,
}

#[derive(Serialize)]
pub struct Hardware {
    pub gpu: Option<overhead_core::gpu::Gpu>,
    pub cpu: cpu::Cpu,
    pub memory: Vec<overhead_core::check::Stick>,
}

#[derive(Serialize, Clone)]
pub struct BenchStep<'a> {
    pub step: &'a str,
    pub score: Option<bench::Score>,
}
