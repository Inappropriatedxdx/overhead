#![windows_subsystem = "windows"]

mod commands;
mod setup;
mod state;
mod watch;
mod window;

use overhead_core::{fps, gpu, helper, journal::Journal, profiles, tweaks};
use state::{lock, Shared};
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager, RunEvent, Wry};

fn special_run(args: &[&str]) -> Option<i32> {
    Some(match args {
        ["--elevated", ops] => helper::elevated_main(ops),
        ["--frames", pipe] => fps::helper_main(pipe),
        ["--tune", tune, id] => gpu::helper_main(tune, id),
        ["--elevated" | "--frames" | "--tune", ..] => 3,
        ["--undo-all"] => i32::from(!put_all_back()),
        ["--setup", installer] => setup::main(setup::Job::Install(installer.into())),
        ["--remove"] => setup::main(setup::Job::Remove),
        _ => return None,
    })
}

fn put_all_back() -> bool {
    let settings = Journal::load().and_then(|mut j| {
        let ids: Vec<String> = j.entries.keys().cloned().collect();
        tweaks::revert(&mut j, &ids)
    });
    let graphics = profiles::active().iter().all(|g| profiles::undo(g).is_ok());
    let _ = tweaks::set_autostart(false);
    graphics && settings.is_ok_and(|failed| failed.is_empty())
}

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let args: Vec<&str> = args.iter().map(String::as_str).collect();
    if let Some(code) = special_run(&args) {
        std::process::exit(code);
    }
    let (in_tray, quitting) = (args.contains(&"--tray"), args.contains(&"--quit"));
    let shared = Shared::load();
    let (for_watch, for_exit) = (shared.clone(), shared.clone());

    let app = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, args, _| {
            if args.iter().any(|a| a == "--quit") {
                app.exit(0);
            } else {
                window::show(app);
            }
        }))
        .plugin(tauri_plugin_dialog::init())
        .manage(shared)
        .invoke_handler(tauri::generate_handler![
            commands::get_state,
            commands::set_tweak,
            commands::prioritize,
            commands::board,
            commands::undo_all,
            commands::set_option,
            commands::set_language,
            commands::game_detail,
            commands::set_profile,
            commands::play,
            commands::add_game,
            commands::remove_game,
            commands::icon,
            commands::close_app,
            commands::close_all,
            commands::open_apps,
            commands::set_auto_close,
            commands::startup_apps,
            commands::set_startup,
            commands::check_pc,
            commands::open_page,
            commands::try_rate,
            commands::end_rate,
            commands::test_net,
            commands::hardware,
            commands::try_overclock,
            commands::end_overclock,
            commands::benchmarks,
            commands::run_benchmark,
            commands::stress,
            commands::stop_stress,
            commands::estimate,
            commands::share_preview,
            commands::set_share,
            commands::forget_shared,
            commands::compare,
            commands::last_game,
            commands::stats,
            commands::live_game,
            commands::measure,
            commands::scan,
            commands::clean,
            commands::forget_history,
            commands::copies,
            commands::save_copy,
            commands::pick_copy,
            commands::restore_copy,
        ])
        .setup(move |app| {
            if quitting {
                app.handle().exit(0);
                return Ok(());
            }
            tray(app)?;
            if !in_tray {
                window::show(app.handle());
            }
            watch::start(app.handle().clone(), for_watch);
            Ok(())
        })
        .build(tauri::generate_context!());

    match app {
        Ok(app) => app.run(move |_, e| match e {
            RunEvent::ExitRequested { code: None, api, .. } => api.prevent_exit(),
            RunEvent::Exit => lock(&for_exit.session).restore(),
            _ => {}
        }),
        Err(e) => window::no_webview(&e.to_string()),
    }
}

fn tray_menu(app: &AppHandle, italian: bool) -> tauri::Result<Menu<Wry>> {
    let (open, quit) = if italian { ("Apri Overhead", "Esci") } else { ("Open Overhead", "Quit") };
    let item = |id: &str, text: &str| MenuItem::with_id(app, id, text, true, None::<&str>);
    Menu::with_items(app, &[&item("open", open)?, &item("quit", quit)?])
}

pub fn set_tray_menu(app: &AppHandle, italian: bool) -> tauri::Result<()> {
    match app.tray_by_id("tray") {
        Some(t) => t.set_menu(Some(tray_menu(app, italian)?)),
        None => Ok(()),
    }
}

fn tray(app: &tauri::App) -> tauri::Result<()> {
    let menu = tray_menu(app.handle(), app.state::<Shared>().italian())?;
    let mut tray = TrayIconBuilder::with_id("tray")
        .tooltip("Overhead")
        .menu(&menu)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, e| match e.id.as_ref() {
            "open" => window::show(app),
            "quit" => app.exit(0),
            _ => {}
        })
        .on_tray_icon_event(|t, e| {
            if let TrayIconEvent::Click { button: MouseButton::Left, button_state: MouseButtonState::Up, .. } = e {
                window::show(t.app_handle());
            }
        });
    if let Some(i) = app.default_window_icon() {
        tray = tray.icon(i.clone());
    }
    tray.build(app)?;
    Ok(())
}
