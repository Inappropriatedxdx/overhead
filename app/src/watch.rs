use crate::state::{journal, lock, Settings, Shared};
use overhead_core::{backup, monitor, session, share, tweaks};
use serde::Serialize;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager};

const WAITING: Duration = Duration::from_secs(4);

#[derive(Serialize, Clone)]
struct Live<'a> {
    #[serde(flatten)]
    snap: &'a monitor::Snapshot,
    fps: Option<f32>,
}

pub fn start(app: AppHandle, s: Shared) {
    std::thread::spawn(move || {
        give_power_back(&s);
        backup::daily(env!("CARGO_PKG_VERSION"));
        if s.sharing() {
            std::thread::spawn(share::catch_up);
        }
        let mut m = monitor::Monitor::default();
        let mut playing = false;
        let mut manners = (false, false);
        let mut before = Instant::now();
        loop {
            let window = app.get_webview_window("main");
            let visible = window.as_ref().is_some_and(|w| !w.is_minimized().unwrap_or(false));
            let now = (!visible, s.counting());
            if now != manners {
                manners = now;
                session::step_aside(now.0, now.1);
            }
            if !visible && !playing && !m.game_running() {
                std::thread::sleep(WAITING);
                continue;
            }
            let snap = m.snapshot();
            let settings = s.settings();
            *lock(&s.last) = snap.clone();
            lock(&s.recorder).add(&snap, before.elapsed().as_secs_f32().min(10.0));
            before = Instant::now();

            let now = !snap.running.is_empty();
            if now && settings.quiet {
                lock(&s.session).quiet_background(&monitor::processes());
            }
            if now != playing {
                playing = now;
                if now {
                    game_started(&s, &settings);
                    if let (true, Some(w)) = (settings.close_in_game, &window) {
                        let _ = w.destroy();
                    }
                } else {
                    game_ended(&s, &settings);
                }
                let _ = app.emit("game", now);
            }
            if visible {
                let _ = app.emit("snapshot", Live { snap: &snap, fps: *lock(&s.live) });
            }
            std::thread::sleep(if visible { Duration::from_secs(1) } else { WAITING });
        }
    });
}

fn game_started(s: &Shared, settings: &Settings) {
    for exe in &settings.auto_close {
        monitor::close_app(exe);
    }
    if settings.power_in_game && !tweaks::is_on("power") {
        let _one = lock(&s.changing);
        if s.change_settings(|x| x.power_borrowed = true).is_ok() {
            if let Ok(mut j) = journal() {
                let _ = tweaks::apply(&mut j, &["power".into()]);
            }
        }
    }
}

fn game_ended(s: &Shared, settings: &Settings) {
    lock(&s.session).restore();
    let report = lock(&s.recorder).finish(settings.quiet);
    if let (true, Some(r)) = (s.sharing(), report) {
        std::thread::spawn(move || share::game(&r));
    }
    *lock(&s.live) = None;
    give_power_back(s);
}

fn give_power_back(s: &Shared) {
    if !s.settings().power_borrowed {
        return;
    }
    let _one = lock(&s.changing);
    if let Ok(mut j) = journal() {
        if tweaks::revert(&mut j, &["power".into()]).is_ok() {
            let _ = s.change_settings(|x| x.power_borrowed = false);
        }
    }
}
