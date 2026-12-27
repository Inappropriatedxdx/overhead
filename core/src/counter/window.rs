use super::{draw, Data, Look, Reading, DATA};
use crate::{games, monitor, wide};
use std::cell::{Cell, RefCell};
use std::ptr::{null, null_mut};
use std::sync::atomic::{AtomicIsize, Ordering};
use std::sync::Mutex;
use std::time::Instant;
use windows_sys::Win32::Foundation::*;
use windows_sys::Win32::Graphics::Gdi::*;
use windows_sys::Win32::System::LibraryLoader::GetModuleHandleW;
use windows_sys::Win32::System::Threading::GetCurrentProcessId;
use windows_sys::Win32::UI::HiDpi::GetDpiForWindow;
use windows_sys::Win32::UI::Input::KeyboardAndMouse::{ReleaseCapture, SetCapture};
use windows_sys::Win32::UI::WindowsAndMessaging::*;

const WAKE: u32 = WM_APP;
const TIMER: usize = 1;
const SHOWN: u32 = 500;
const HIDDEN: u32 = 2000;
const START: (i32, i32) = (16, 16);

static WINDOW: AtomicIsize = AtomicIsize::new(0);
static ALIVE: Mutex<bool> = Mutex::new(false);

type Wanted = Box<dyn Fn() -> Option<Look> + Send>;
type Moved = Box<dyn Fn((i32, i32)) + Send>;

struct View {
    wanted: Wanted,
    moved: Moved,
    front: Cell<u32>,
    game: RefCell<Option<String>>,
    held: Cell<Option<(i32, i32)>>,
}

thread_local! {
    static VIEW: RefCell<Option<View>> = const { RefCell::new(None) };
}

pub fn open(wanted: impl Fn() -> Option<Look> + Send + 'static, moved: impl Fn((i32, i32)) + Send + 'static) {
    let mut alive = ALIVE.lock().unwrap();
    if *alive {
        wake();
    } else if wanted().is_some() {
        *alive = true;
        std::thread::spawn(move || {
            run(View { wanted: Box::new(wanted), moved: Box::new(moved), front: Cell::new(0), game: RefCell::new(None), held: Cell::new(None) })
        });
    }
}

pub fn wake() {
    let w = WINDOW.load(Ordering::Relaxed);
    if w != 0 {
        unsafe { PostMessageW(w as HWND, WAKE, 0, 0) };
    }
}

fn run(view: View) {
    VIEW.set(Some(view));
    loop {
        unsafe {
            VIEW.with_borrow(|v| v.iter().for_each(|v| v.front.set(0)));
            let window = create();
            WINDOW.store(window as isize, Ordering::Relaxed);
            if !window.is_null() {
                look(window);
                let mut m: MSG = std::mem::zeroed();
                while GetMessageW(&mut m, null_mut(), 0, 0) > 0 {
                    DispatchMessageW(&m);
                }
            }
            WINDOW.store(0, Ordering::Relaxed);
            let mut alive = ALIVE.lock().unwrap();
            if window.is_null() || VIEW.with_borrow(|v| v.as_ref().is_none_or(|v| (v.wanted)().is_none())) {
                *alive = false;
                return;
            }
        }
    }
}

unsafe fn create() -> HWND {
    let class = wide("OverheadCounter");
    let module = GetModuleHandleW(null());
    let mut c: WNDCLASSW = std::mem::zeroed();
    c.lpfnWndProc = Some(answer);
    c.hInstance = module;
    c.hCursor = LoadCursorW(null_mut(), IDC_SIZEALL);
    c.lpszClassName = class.as_ptr();
    RegisterClassW(&c);
    let at = VIEW.with_borrow(|v| v.as_ref().and_then(|v| (v.wanted)()).and_then(|l| l.at)).filter(|p| on_a_screen(*p)).unwrap_or(START);
    let style = WS_EX_LAYERED | WS_EX_TOPMOST | WS_EX_TOOLWINDOW | WS_EX_NOACTIVATE | WS_EX_TRANSPARENT;
    CreateWindowExW(style, class.as_ptr(), wide("Overhead FPS").as_ptr(), WS_POPUP, at.0, at.1, 1, 1, null_mut(), null_mut(), module, null())
}

unsafe fn on_a_screen((x, y): (i32, i32)) -> bool {
    !MonitorFromPoint(POINT { x: x + 8, y: y + 8 }, MONITOR_DEFAULTTONULL).is_null()
}

unsafe extern "system" fn answer(w: HWND, message: u32, a: WPARAM, b: LPARAM) -> LRESULT {
    match message {
        WAKE | WM_TIMER | WM_DPICHANGED => look(w),
        WM_MOUSEACTIVATE => return MA_NOACTIVATE as LRESULT,
        WM_LBUTTONDOWN => {
            SetCapture(w);
            hold(w, Some(((b & 0xffff) as i16 as i32, (b >> 16 & 0xffff) as i16 as i32)));
        }
        WM_MOUSEMOVE => drag(w),
        WM_LBUTTONUP => {
            ReleaseCapture();
        }
        WM_CAPTURECHANGED => hold(w, None),
        WM_DESTROY => PostQuitMessage(0),
        _ => return DefWindowProcW(w, message, a, b),
    }
    0
}

unsafe fn hold(w: HWND, at: Option<(i32, i32)>) {
    let mut r: RECT = std::mem::zeroed();
    GetWindowRect(w, &mut r);
    VIEW.with(|v| {
        if let Some(v) = v.try_borrow().ok().as_ref().and_then(|v| v.as_ref()) {
            if v.held.replace(at).is_some() && at.is_none() {
                (v.moved)((r.left, r.top));
            }
        }
    });
}

unsafe fn drag(w: HWND) {
    let Some((dx, dy)) = VIEW.with(|v| v.try_borrow().ok().and_then(|v| v.as_ref().and_then(|v| v.held.get()))) else { return };
    let (mut p, mut r) = (POINT { x: 0, y: 0 }, std::mem::zeroed::<RECT>());
    GetCursorPos(&mut p);
    GetWindowRect(w, &mut r);
    let mut m: MONITORINFO = std::mem::zeroed();
    m.cbSize = std::mem::size_of::<MONITORINFO>() as u32;
    GetMonitorInfoW(MonitorFromPoint(p, MONITOR_DEFAULTTONEAREST), &mut m);
    let s = m.rcMonitor;
    let x = (p.x - dx).min(s.right - (r.right - r.left)).max(s.left);
    let y = (p.y - dy).min(s.bottom - (r.bottom - r.top)).max(s.top);
    SetWindowPos(w, null_mut(), x, y, 0, 0, SWP_NOSIZE | SWP_NOZORDER | SWP_NOACTIVATE);
}

unsafe fn look(w: HWND) {
    VIEW.with(|v| {
        let Ok(v) = v.try_borrow_mut() else { return };
        let Some(view) = v.as_ref() else { return };
        let Some(look) = (view.wanted)() else {
            DestroyWindow(w);
            return;
        };
        let mut front = 0;
        GetWindowThreadProcessId(GetForegroundWindow(), &mut front);
        let ours = front == GetCurrentProcessId();
        let changed = view.front.replace(front) != front;
        if changed && !ours {
            *view.game.borrow_mut() = monitor::processes().iter().find(|p| p.pid == front).and_then(|p| games::game_of(&p.name));
        }
        let shown = ours || view.game.borrow().is_some();
        SetTimer(w, TIMER, if shown { SHOWN } else { HIDDEN }, None);
        if !shown {
            ShowWindow(w, SW_HIDE);
            return;
        }
        let style = GetWindowLongPtrW(w, GWL_EXSTYLE);
        let through = WS_EX_TRANSPARENT as isize;
        let wish = if ours { style & !through } else { style | through };
        if wish != style {
            SetWindowLongPtrW(w, GWL_EXSTYLE, wish);
        }
        let reading = DATA
            .lock()
            .unwrap()
            .as_ref()
            .filter(|d| ours || view.game.borrow().as_deref() == Some(d.game.as_str()))
            .map_or_else(Reading::default, |d: &Data| d.reading(Instant::now()));
        paint(w, &draw(&reading, look.large, ours, GetDpiForWindow(w).max(96) as f32 / 96.0));
        if changed {
            SetWindowPos(w, HWND_TOPMOST, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_SHOWWINDOW);
        }
    });
}

unsafe fn paint(w: HWND, p: &draw::Picture) {
    let screen = GetDC(null_mut());
    let memory = CreateCompatibleDC(screen);
    let mut info: BITMAPINFO = std::mem::zeroed();
    info.bmiHeader.biSize = std::mem::size_of::<BITMAPINFOHEADER>() as u32;
    info.bmiHeader.biWidth = p.width;
    info.bmiHeader.biHeight = -p.height;
    info.bmiHeader.biPlanes = 1;
    info.bmiHeader.biBitCount = 32;
    info.bmiHeader.biCompression = BI_RGB;
    let mut bits = null_mut();
    let bitmap = CreateDIBSection(memory, &info, DIB_RGB_COLORS, &mut bits, null_mut(), 0);
    if !bitmap.is_null() && !bits.is_null() {
        std::ptr::copy_nonoverlapping(p.pixels.as_ptr(), bits.cast(), p.pixels.len());
        let old = SelectObject(memory, bitmap);
        let (size, zero) = (SIZE { cx: p.width, cy: p.height }, POINT { x: 0, y: 0 });
        let blend = BLENDFUNCTION { BlendOp: AC_SRC_OVER as u8, BlendFlags: 0, SourceConstantAlpha: 255, AlphaFormat: AC_SRC_ALPHA as u8 };
        UpdateLayeredWindow(w, screen, null(), &size, memory, &zero, 0, &blend, ULW_ALPHA);
        SelectObject(memory, old);
        DeleteObject(bitmap);
    }
    DeleteDC(memory);
    ReleaseDC(null_mut(), screen);
}
