use crate::state::Shared;
use overhead_core::shape::{landing, spring};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Manager, WebviewUrl, WebviewWindow, WebviewWindowBuilder};

const COMPACT: (f64, f64) = (420.0, 760.0);
const WIDE: (f64, f64) = (1200.0, 675.0);

const MORPH: Duration = Duration::from_millis(700);

pub fn resize(app: &AppHandle, wide: bool) {
    use windows_sys::Win32::UI::WindowsAndMessaging::{SetWindowPos, SWP_NOACTIVATE, SWP_NOZORDER};
    let Some(w) = app.get_webview_window("main") else { return };
    let (Ok(at), Ok(size), Ok(scale), Ok(hwnd)) = (w.outer_position(), w.outer_size(), w.scale_factor(), w.hwnd()) else { return };
    let from = [f64::from(at.x), f64::from(at.y), f64::from(size.width), f64::from(size.height)];
    let area = w.current_monitor().ok().flatten().map_or(from, |m| {
        let a = m.work_area();
        [f64::from(a.position.x), f64::from(a.position.y), f64::from(a.size.width), f64::from(a.size.height)]
    });
    let (width, height) = if wide { WIDE } else { COMPACT };
    let to = landing(from, (width * scale, height * scale), area);
    let hwnd = hwnd.0 as isize;
    std::thread::spawn(move || {
        let start = Instant::now();
        loop {
            let t = if animations() { start.elapsed().as_secs_f64() / MORPH.as_secs_f64() } else { 1.0 };
            let k = spring(t);
            let [x, y, w, h] = std::array::from_fn(|i| (from[i] + (to[i] - from[i]) * k).round() as i32);
            if unsafe { SetWindowPos(hwnd as _, std::ptr::null_mut(), x, y, w, h, SWP_NOZORDER | SWP_NOACTIVATE) } == 0 || t >= 1.0 {
                return;
            }
            next_frame();
        }
    });
}

fn animations() -> bool {
    use windows_sys::Win32::UI::WindowsAndMessaging::{SystemParametersInfoW, SPI_GETCLIENTAREAANIMATION};
    let mut on = 1i32;
    unsafe { SystemParametersInfoW(SPI_GETCLIENTAREAANIMATION, 0, (&raw mut on).cast(), 0) };
    on != 0
}

fn next_frame() {
    if unsafe { windows_sys::Win32::Graphics::Dwm::DwmFlush() } != 0 {
        std::thread::sleep(Duration::from_millis(8));
    }
}

pub fn show(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
        return;
    }
    let (width, height) = if app.state::<Shared>().settings().wide { WIDE } else { COMPACT };
    let built = WebviewWindowBuilder::new(app, "main", WebviewUrl::default())
        .title("Overhead")
        .inner_size(width, height)
        .resizable(false)
        .maximizable(false)
        .decorations(false)
        .shadow(false)
        .center()
        .background_color(tauri::window::Color(255, 255, 255, 255))
        .build();
    match built {
        Ok(w) => round_corners(&w),
        Err(e) => {
            no_webview(&e.to_string());
            app.exit(1);
        }
    }
}

pub fn round_corners(w: &WebviewWindow) {
    use windows_sys::Win32::Graphics::Dwm::{DwmSetWindowAttribute, DWMWA_WINDOW_CORNER_PREFERENCE, DWMWCP_ROUND};
    if let Ok(h) = w.hwnd() {
        let round = DWMWCP_ROUND;
        unsafe { DwmSetWindowAttribute(h.0.cast(), DWMWA_WINDOW_CORNER_PREFERENCE as u32, (&raw const round).cast(), std::mem::size_of_val(&round) as u32) };
    }
}

pub fn no_webview(detail: &str) {
    use windows_sys::Win32::UI::WindowsAndMessaging::{MessageBoxW, MB_ICONERROR};
    let w = |s: &str| s.encode_utf16().chain([0]).collect::<Vec<u16>>();
    let body = w(&format!("Overhead could not open its window. Install the Microsoft Edge WebView2 Runtime and try again.\n\n{detail}"));
    unsafe { MessageBoxW(std::ptr::null_mut(), body.as_ptr(), w("Overhead").as_ptr(), MB_ICONERROR) };
}
