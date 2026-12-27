use crate::state::*;
use crate::window;
use overhead_core::*;
use serde::Serialize;
use std::sync::atomic::Ordering;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, State};

type S<'a> = State<'a, Shared>;

fn done(j: &journal::Journal, s: &Shared, failed: Vec<(String, String)>) -> Res<Outcome> {
    Ok(Outcome { state: FullState::read(j, s), failed })
}

#[tauri::command(async)]
pub fn get_state(s: S) -> Res<FullState> {
    Ok(FullState::read(&journal()?, &s))
}

#[tauri::command(async)]
pub fn set_tweak(s: S, id: String, on: bool) -> Res<Outcome> {
    let _one = lock(&s.changing);
    let mut j = journal()?;
    if on && id == "power" {
        s.change_settings(|x| x.power_borrowed = false)?;
    }
    let ids = [id];
    let failed = if on { tweaks::apply(&mut j, &ids) } else { tweaks::revert(&mut j, &ids) }.map_err(text)?;
    done(&j, &s, failed)
}

#[tauri::command(async)]
pub fn prioritize(s: S) -> Res<Outcome> {
    let _one = lock(&s.changing);
    let mut j = journal()?;
    let ids: Vec<String> = games::listed().into_iter().filter(|g| g.2).map(|g| format!("prio:{}", g.0)).collect();
    let failed = tweaks::apply(&mut j, &ids).map_err(text)?;
    done(&j, &s, failed)
}

#[tauri::command(async)]
pub fn undo_all(s: S) -> Res<Outcome> {
    let _one = lock(&s.changing);
    let mut j = journal()?;
    let ids: Vec<String> = j.entries.keys().cloned().collect();
    let mut failed = tweaks::revert(&mut j, &ids).map_err(text)?;
    for g in profiles::active() {
        if let Err(e) = profiles::undo(&g) {
            failed.push((g, e));
        }
    }
    s.change_settings(|x| x.quiet = false)?;
    lock(&s.session).restore();
    done(&j, &s, failed)
}

#[tauri::command(async)]
pub fn set_option(app: AppHandle, s: S, name: String, on: bool) -> Res<FullState> {
    match name.as_str() {
        "quiet" => {
            s.change_settings(|x| x.quiet = on)?;
            if !on {
                lock(&s.session).restore();
            }
        }
        "close_in_game" => s.change_settings(|x| x.close_in_game = on)?,
        "power_in_game" => s.change_settings(|x| x.power_in_game = on)?,
        "counter" | "counter_large" => {
            s.change_settings(|x| *(if name == "counter" { &mut x.counter } else { &mut x.counter_large }) = on)?;
            s.show_counter();
        }
        "welcomed" => s.change_settings(|x| x.welcomed = on)?,
        "wide" => {
            s.change_settings(|x| x.wide = on)?;
            window::resize(&app, on);
        }
        "autostart" => tweaks::set_autostart(on).map_err(text)?,
        _ => return Err("Unknown option".into()),
    }
    Ok(FullState::read(&journal()?, &s))
}

#[tauri::command(async)]
pub fn set_language(app: AppHandle, s: S, language: String) -> Res<FullState> {
    if !["", "en", "it"].contains(&language.as_str()) {
        return Err("Unknown option".into());
    }
    s.change_settings(|x| x.language = language)?;
    let _ = crate::set_tray_menu(&app, s.italian());
    Ok(FullState::read(&journal()?, &s))
}

#[derive(Serialize)]
pub struct GameDetail {
    fullscreen: Option<bool>,
    fastgpu: Option<bool>,
    profile: Option<profiles::Profile>,
}

#[tauri::command(async)]
pub fn game_detail(id: String) -> GameDetail {
    let found = games::exe_path(&id).is_some();
    let state = |what: &str| tweaks::is_on(&format!("{what}:{id}"));
    GameDetail {
        fullscreen: found.then(|| state("fullscreen")),
        fastgpu: (found && cleanup::graphics_count() > 1).then(|| state("fastgpu")),
        profile: profiles::preview(&id),
    }
}

#[tauri::command(async)]
pub fn set_profile(s: S, id: String, on: bool) -> Res<GameDetail> {
    let _one = lock(&s.changing);
    if lock(&s.last).running.contains(&id) {
        return Err("Close the game first. It writes its settings when it closes.".into());
    }
    if on { profiles::apply(&id) } else { profiles::undo(&id) }?;
    Ok(game_detail(id))
}

#[tauri::command(async)]
pub fn play(id: String) -> Res<()> {
    games::launch(&id).map_err(text)
}

#[tauri::command(async)]
pub fn add_game(app: AppHandle, s: S) -> Res<FullState> {
    use tauri_plugin_dialog::DialogExt;
    let file = app
        .dialog()
        .file()
        .set_title(if s.italian() { "Scegli il file .exe del gioco" } else { "Pick the game's .exe" })
        .add_filter(if s.italian() { "Gioco" } else { "Game" }, &["exe"])
        .blocking_pick_file();
    if let Some(p) = file.and_then(|f| f.into_path().ok()) {
        games::add(&p)?;
    }
    Ok(FullState::read(&journal()?, &s))
}

#[tauri::command(async)]
pub fn remove_game(s: S, id: String) -> Res<Outcome> {
    let _one = lock(&s.changing);
    let mut j = journal()?;
    let ids = ["prio", "fullscreen", "fastgpu"].map(|k| format!("{k}:{id}"));
    let failed = tweaks::revert(&mut j, &ids).map_err(text)?;
    if failed.is_empty() {
        games::remove(&id)?;
    }
    done(&j, &s, failed)
}

#[tauri::command(async)]
pub fn icon(game: Option<String>, exe: Option<String>) -> Option<String> {
    use base64::Engine;
    let png = match (game, exe) {
        (Some(g), _) => icons::of_game(&g),
        (_, Some(e)) => icons::of_app(&e),
        _ => None,
    }?;
    Some(format!("data:image/png;base64,{}", base64::engine::general_purpose::STANDARD.encode(png)))
}

#[tauri::command(async)]
pub fn close_app(exe: String) -> usize {
    monitor::close_app(&exe)
}

#[tauri::command(async)]
pub fn close_all() -> usize {
    monitor::close_all()
}

#[tauri::command(async)]
pub fn open_apps() -> Vec<(String, String)> {
    monitor::open_apps()
}

#[tauri::command(async)]
pub fn set_auto_close(s: S, exe: String, on: bool) -> Res<FullState> {
    s.change_settings(|x| {
        x.auto_close.retain(|e| !e.eq_ignore_ascii_case(&exe));
        if on {
            x.auto_close.push(exe);
        }
    })?;
    Ok(FullState::read(&journal()?, &s))
}

#[tauri::command(async)]
pub fn startup_apps() -> Vec<startup::Item> {
    startup::list()
}

#[tauri::command(async)]
pub fn set_startup(id: String, on: bool) -> Res<Vec<startup::Item>> {
    startup::set(&id, on).map_err(text)?;
    Ok(startup::list())
}

#[tauri::command(async)]
pub fn check_pc() -> Vec<check::Finding> {
    check::run()
}

#[tauri::command(async)]
pub fn board() -> check::Board {
    check::board()
}

#[tauri::command(async)]
pub fn open_page(link: String) -> Res<()> {
    const ALLOWED: &[&str] = &[
        "windowsdefender://coreisolation",
        "ms-settings:display-advanced",
        "ms-settings:storagesense",
        "ms-settings:network-status",
        "https://aka.ms/myrecoverykey",
        "https://browser.geekbench.com",
        "SystemPropertiesPerformance.exe",
        "https://docs.fivem.net/docs/support/client-issues/",
        "https://eu.support.blizzard.com/en/article/320957",
        "https://forum.cfx.re/t/unknown-texture-loss/5391446",
        "https://help.corsair.com/hc/en-us/articles/4405984374157-Higher-polling-rates-for-keyboards-and-mice",
        "https://obsproject.com/kb/encoding-performance-troubleshooting",
        "https://openwrt.org/docs/guide-user/network/traffic-shaping/sqm",
        "https://shockbyte.com/help/knowledgebase/articles/how-to-clear-the-cache-on-your-fivem-client",
        "https://support.microsoft.com/article/79aa86cb-ca52-166a-92a3-966e85d4094e",
        "https://support.microsoft.com/en-us/topic/3f006843-2c7e-4ed0-9a5e-f9389e535952",
        "https://support.riotgames.com/en-us/riot/client/secure-boot-guide",
        "https://www.amd.com/cleanuninstall",
        "https://www.blurbusters.com/gsync/gsync101-input-lag-tests-and-settings/14/",
        "https://www.notebookcheck.net/Intel-has-yet-another-microcode-for-13th-14th-gen-CPU-stability-issues.1013814.0.html",
        "https://www.resplendence.com/latencymon",
        "https://www.techpowerup.com/gpuz/",
        "https://www.testufo.com/ghosting",
        "https://www.waveform.com/tools/bufferbloat",
        "mdsched.exe",
        "ms-settings:appsfeatures",
        "ms-settings:display",
        "ms-settings:display-advancedgraphics",
        "ms-settings:mousetouchpad",
        "ms-settings:notifications",
        "ms-settings:recovery",
        "ms-settings:sound",
        "ms-settings:windowsupdate",
        "ms-settings:windowsupdate-history",
        "msconfig.exe",
        "msinfo32.exe",
        "tpm.msc",
    ];
    if link == "folder:fivem" {
        const MISSING: &str = "FiveM is not in its usual folder on this PC";
        let local = std::env::var("LOCALAPPDATA").map_err(|_| MISSING)?;
        return games::open_link(&format!(r"{local}\FiveM\FiveM.app\data")).map_err(|_| MISSING.into());
    }
    if !ALLOWED.contains(&link.as_str()) {
        return Err("Unknown page".into());
    }
    games::open_link(&link).map_err(text)
}

#[tauri::command(async)]
pub fn try_rate(app: AppHandle, s: S, display: String, hz: u32) -> Res<()> {
    let old = check::display::set_rate(&display, hz, false)?;
    *lock(&s.rate) = Some(RateTrial { display, new: hz, old });
    let rate = s.rate.clone();
    std::thread::spawn(move || {
        std::thread::sleep(Duration::from_secs(15));
        if let Some(t) = lock(&rate).take() {
            let _ = check::display::set_rate(&t.display, t.old, false);
            let _ = app.emit("rate", ());
        }
    });
    Ok(())
}

#[tauri::command(async)]
pub fn end_rate(s: S, keep: bool) -> Res<()> {
    let t = lock(&s.rate).take().ok_or("The old rate is already back")?;
    check::display::set_rate(&t.display, if keep { t.new } else { t.old }, keep).map(|_| ())
}

#[tauri::command(async)]
pub fn test_net() -> Res<net::Net> {
    net::test()
}

#[tauri::command(async)]
pub fn hardware(s: S) -> Hardware {
    let cpu = lock(&s.cpu).get_or_insert_with(Default::default).read();
    Hardware { gpu: gpu::read(), cpu, memory: check::installed_memory() }
}

#[tauri::command(async)]
pub fn try_overclock(s: S, core: i32, memory: i32, power: u32) -> Res<u32> {
    let tune = gpu::Tune { core, memory, power };
    let mut decision = None;
    link::open(|id| {
        decision = link::Decision::new(id);
        helper::elevate(&format!("--tune {} {id}", tune.encode()), false)
    })?;
    *lock(&s.overclock) = decision;
    Ok(gpu::TRIAL_SECONDS)
}

#[tauri::command(async)]
pub fn end_overclock(s: S, keep: bool) {
    if let Some(d) = lock(&s.overclock).take() {
        d.send(keep);
    }
}

#[tauri::command(async)]
pub fn benchmarks() -> Vec<bench::Score> {
    bench::history()
}

#[tauri::command(async)]
pub fn run_benchmark(app: AppHandle, s: S, gpu: Option<u32>) -> Res<bench::Score> {
    if s.playing() {
        return Err("Close your game first. Both would slow each other down.".into());
    }
    let score = bench::run(gpu, |step| {
        let _ = app.emit("bench", BenchStep { step, score: None });
    });
    if s.sharing() {
        let (app, score) = (app.clone(), score.clone());
        std::thread::spawn(move || {
            share::benchmark(&score);
            let _ = app.emit("game", ());
        });
    }
    Ok(score)
}

#[tauri::command(async)]
pub fn stress(app: AppHandle, s: S, seconds: u32) -> bench::Stress {
    s.stop_stress.store(false, Ordering::Relaxed);
    bench::stress(seconds.clamp(10, 3600), &s.stop_stress, |p| {
        let _ = app.emit("stress", p);
    })
}

#[tauri::command(async)]
pub fn stop_stress(s: S) {
    s.stop_stress.store(true, Ordering::Relaxed);
}

#[tauri::command(async)]
pub fn estimate(s: S) -> Res<estimate::Estimate> {
    let mut e = estimate::run()?;
    if s.sharing() {
        if let Ok(found) = share::expect() {
            estimate::with_measured(&mut e, found);
        }
    }
    Ok(e)
}

#[tauri::command(async)]
pub fn share_preview() -> share::Pc {
    share::pc()
}

#[tauri::command(async)]
pub fn set_share(s: S, on: bool) -> Res<FullState> {
    if on && share::place().is_none() {
        return Err("This build has no server".into());
    }
    if on { share::start() } else { share::stop() }?;
    s.change_settings(|x| (x.share, x.share_asked) = (on, true))?;
    Ok(FullState::read(&journal()?, &s))
}

#[tauri::command(async)]
pub fn forget_shared(s: S) -> Res<FullState> {
    share::forget()?;
    s.change_settings(|x| x.share = false)?;
    Ok(FullState::read(&journal()?, &s))
}

#[tauri::command(async)]
pub fn compare(s: S) -> Res<share::Compare> {
    if s.sharing() {
        share::compare()
    } else {
        Ok(Default::default())
    }
}

#[tauri::command(async)]
pub fn last_game() -> Option<report::Report> {
    report::last()
}

#[tauri::command(async)]
pub fn stats() -> Stats {
    let history = report::history();
    let names = history.iter().map(|r| (r.game.clone(), games::name(&r.game))).collect();
    Stats { proof: report::proof(&history), names, history }
}

#[tauri::command(async)]
pub fn live_game(s: S) -> LiveGame {
    const PATIENCE: Duration = Duration::from_secs(12);
    let live = lock(&s.recorder).live();
    let pulse = *lock(&s.pulse);
    let fresh = |t: Option<Instant>| t.is_some_and(|t| t.elapsed() < PATIENCE);
    let playing = s.playing() && !live.game.is_empty();
    let state = match (s.measuring.load(Ordering::Relaxed), playing) {
        (false, _) => "off",
        (true, false) => "waiting",
        _ if fresh(pulse.frames) => "running",
        _ if live.seconds < PATIENCE.as_secs_f32() => "starting",
        _ if fresh(pulse.events) => "silent",
        _ => "deaf",
    };
    LiveGame { state, name: if playing { games::name(&live.game) } else { String::new() }, live }
}

#[tauri::command(async)]
pub fn measure(app: AppHandle, s: S, on: bool) -> Res<FullState> {
    let _one = lock(&s.changing);
    if on && !s.measuring.swap(true, Ordering::Relaxed) {
        *lock(&s.pulse) = Pulse::default();
        let (keep, beat, frames, end) = (s.inner().clone(), s.inner().clone(), s.inner().clone(), s.inner().clone());
        let started = fps::start(
            |id| helper::elevate(&format!("--frames {id}"), false),
            move || keep.measuring.load(Ordering::Relaxed),
            move |events| {
                if events > 0 {
                    lock(&beat.pulse).events = Some(Instant::now());
                }
            },
            move |game, ms| {
                lock(&frames.pulse).frames = Some(Instant::now());
                lock(&frames.recorder).add_frames(game, ms);
                counter::feed(game, ms);
                let sum: f32 = ms.iter().sum();
                *lock(&frames.live) = (sum > 0.0).then(|| ms.len() as f32 / sum * 1000.0);
            },
            move || {
                end.measuring.store(false, Ordering::Relaxed);
                *lock(&end.live) = None;
                counter::wake();
                let _ = app.emit("game", ());
            },
        );
        if let Err(e) = started {
            s.measuring.store(false, Ordering::Relaxed);
            return Err(e);
        }
    }
    if !on {
        s.measuring.store(false, Ordering::Relaxed);
    }
    s.show_counter();
    Ok(FullState::read(&journal()?, &s))
}

#[tauri::command(async)]
pub fn scan() -> Res<cleanup::Scan> {
    Ok(cleanup::scan(&mut journal()?))
}

#[tauri::command(async)]
pub fn clean(s: S, ids: Vec<String>) -> Res<cleanup::Cleaned> {
    let _one = lock(&s.changing);
    if s.playing() {
        return Err("Close your game first. It is using these files.".into());
    }
    Ok(cleanup::clean(&mut journal()?, &ids))
}

#[tauri::command(async)]
pub fn forget_history() -> Res<()> {
    for f in ["history.json", "last-game.json", "benchmarks.json", "cpu-scores.json", "gpu-scores.json"] {
        match std::fs::remove_file(data_dir().join(f)) {
            Err(e) if e.kind() != std::io::ErrorKind::NotFound => return Err(text(e)),
            _ => {}
        }
    }
    Ok(())
}

#[tauri::command(async)]
pub fn copies() -> Vec<backup::Summary> {
    backup::list()
}

fn file_dialog(app: &AppHandle) -> tauri_plugin_dialog::FileDialogBuilder<tauri::Wry> {
    use tauri_plugin_dialog::DialogExt;
    app.dialog().file().add_filter("Overhead", &["json"])
}

#[tauri::command(async)]
pub fn save_copy(app: AppHandle, name: String) -> Res<bool> {
    match file_dialog(&app).set_file_name(name).blocking_save_file().and_then(|f| f.into_path().ok()) {
        Some(p) => backup::save_to(&p, env!("CARGO_PKG_VERSION")).map(|()| true),
        None => Ok(false),
    }
}

#[tauri::command(async)]
pub fn pick_copy(app: AppHandle) -> Res<Option<backup::Summary>> {
    file_dialog(&app).blocking_pick_file().and_then(|f| f.into_path().ok()).map(|p| backup::look(&p)).transpose()
}

#[tauri::command(async)]
pub fn restore_copy(app: AppHandle, s: S, id: String) -> Res<FullState> {
    let _one = lock(&s.changing);
    if s.playing() {
        return Err("Close your game first.".into());
    }
    let before = s.settings().wide;
    backup::bring_back(&id, env!("CARGO_PKG_VERSION"))?;
    s.reload();
    games::reload();
    let wide = s.settings().wide;
    if wide != before {
        window::resize(&app, wide);
    }
    s.show_counter();
    Ok(FullState::read(&journal()?, &s))
}
