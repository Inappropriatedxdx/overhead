use crate::state::{journal, text, Res, Settings};
use overhead_core::{backup, profiles, reg, share, tweaks};
use serde::Serialize;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::Duration;
use tauri::{AppHandle, State, WebviewUrl, WebviewWindowBuilder};

const VERSION: &str = env!("CARGO_PKG_VERSION");
const ENTRY: &str = r"Software\Microsoft\Windows\CurrentVersion\Uninstall\Overhead";
const NO_WINDOW: i32 = 10;

#[derive(Clone)]
pub enum Job {
    Install(PathBuf),
    Remove,
}

#[derive(Serialize)]
pub struct Info {
    remove: bool,
    version: &'static str,
    installed: Option<String>,
    language: String,
    data: Option<backup::Summary>,
    copies: Vec<backup::Summary>,
    autostart: bool,
    desktop: bool,
    changes: usize,
    shared: u32,
}

fn installed() -> Option<(String, PathBuf)> {
    let read = |name| reg::text(reg::Hive::User, ENTRY, name);
    let exe = PathBuf::from(read("DisplayIcon")?);
    exe.exists().then_some((read("DisplayVersion")?, exe))
}

fn on_desktop() -> bool {
    let folder = reg::text(reg::Hive::User, r"Software\Microsoft\Windows\CurrentVersion\Explorer\Shell Folders", "Desktop");
    folder.is_some_and(|d| Path::new(&d).join("Overhead.lnk").exists())
}

fn settings() -> Settings {
    std::fs::read(overhead_core::data_dir().join("settings.json")).ok().and_then(|b| serde_json::from_slice(&b).ok()).unwrap_or_default()
}

fn run(program: &Path, arguments: &[&str]) -> Res<()> {
    let end = Command::new(program).args(arguments).status().map_err(text)?;
    if end.success() {
        Ok(())
    } else {
        Err(format!("Windows stopped the installation ({})", end.code().unwrap_or(-1)))
    }
}

#[tauri::command(async)]
pub fn setup_info(job: State<Job>) -> Info {
    let language = settings().language;
    Info {
        remove: matches!(*job, Job::Remove),
        version: VERSION,
        installed: installed().map(|i| i.0),
        language: if language.is_empty() { overhead_core::system_language().into() } else { language },
        data: backup::current(VERSION),
        copies: backup::list(),
        autostart: tweaks::autostart(),
        desktop: on_desktop(),
        changes: journal().map_or(0, |j| j.entries.len()) + profiles::active().len(),
        shared: share::count(),
    }
}

#[tauri::command(async)]
pub fn setup_step(job: State<Job>, step: String, data: String, desktop: bool, autostart: bool) -> Res<()> {
    let Job::Install(installer) = &*job else { return Err("Unknown step".into()) };
    match step.as_str() {
        "keep" => backup::keep_now(VERSION).map_err(text),
        "files" => run(installer, if desktop { &["/S", "/DESKTOP=1"] } else { &["/S", "/DESKTOP=0"] }),
        "data" => match data.as_str() {
            "" => Ok(()),
            "fresh" => backup::start_fresh(VERSION).map_err(text),
            copy => backup::bring_back(copy, VERSION),
        },
        "start" => match installed() {
            Some((_, exe)) => tweaks::set_autostart_of(&exe, autostart).map_err(text),
            None => Err("Overhead is not where it should be".into()),
        },
        _ => Err("Unknown step".into()),
    }
}

#[tauri::command(async)]
pub fn remove_step(job: State<Job>, step: String) -> Res<()> {
    if !matches!(*job, Job::Remove) {
        return Err("Unknown step".into());
    }
    match step.as_str() {
        "undo" => {
            run(&std::env::current_exe().map_err(text)?, &["--quit"])?;
            std::thread::sleep(Duration::from_millis(1500));
            if crate::put_all_back() {
                Ok(())
            } else {
                Err("Some settings could not be put back. Overhead stays installed so you can try again.".into())
            }
        }
        "shared" => {
            if share::count() > 0 {
                share::forget()?;
            }
            Ok(())
        }
        "data" => {
            if let Some(d) = std::env::var_os("LOCALAPPDATA") {
                let _ = std::fs::remove_dir_all(PathBuf::from(d).join("io.github.inappropriatedxdx.overhead"));
            }
            backup::erase().map_err(text)
        }
        _ => Err("Unknown step".into()),
    }
}

#[tauri::command(async)]
pub fn setup_end(app: AppHandle, job: State<Job>, finish: bool) {
    if finish {
        if let Some((_, exe)) = installed() {
            let _ = match *job {
                Job::Install(_) => Command::new(exe).spawn(),
                Job::Remove => Command::new(exe.with_file_name("Uninstall.exe")).arg("/S").spawn(),
            };
        }
    }
    app.exit(0);
}

pub fn main(job: Job) -> i32 {
    if tauri::webview_version().is_err() {
        return NO_WINDOW;
    }
    let storage = std::env::temp_dir().join("overhead-setup");
    let app = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(job)
        .invoke_handler(tauri::generate_handler![setup_info, setup_step, remove_step, setup_end, crate::commands::save_copy, crate::commands::pick_copy])
        .setup(move |app| {
            let window = WebviewWindowBuilder::new(app, "main", WebviewUrl::default())
                .title("Overhead")
                .inner_size(420.0, 680.0)
                .resizable(false)
                .maximizable(false)
                .decorations(false)
                .shadow(false)
                .center()
                .background_color(tauri::window::Color(255, 255, 255, 255))
                .data_directory(storage)
                .initialization_script("window.OVERHEAD_SETUP = true")
                .build()?;
            crate::window::round_corners(&window);
            Ok(())
        })
        .build(tauri::generate_context!());
    match app {
        Ok(app) => {
            app.run(|_, _| {});
            0
        }
        Err(_) => NO_WINDOW,
    }
}
