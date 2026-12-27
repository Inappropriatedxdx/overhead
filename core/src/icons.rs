use std::path::Path;

pub fn of_app(exe: &str) -> Option<Vec<u8>> {
    use windows_sys::Win32::Foundation::CloseHandle;
    use windows_sys::Win32::System::Threading::*;
    if !crate::monitor::may_close(exe) {
        return None;
    }
    crate::monitor::processes().into_iter().filter(|p| p.name.eq_ignore_ascii_case(exe)).take(4).find_map(|p| unsafe {
        let h = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, 0, p.pid);
        if h.is_null() {
            return None;
        }
        let mut b = [0u16; 1024];
        let mut n = b.len() as u32;
        let ok = QueryFullProcessImageNameW(h, 0, b.as_mut_ptr(), &mut n);
        CloseHandle(h);
        (ok != 0).then(|| from_file(Path::new(&String::from_utf16_lossy(&b[..n as usize]))))?
    })
}

pub fn of_game(id: &str) -> Option<Vec<u8>> {
    from_file(&crate::games::icon_file(id)?)
}

fn from_file(path: &Path) -> Option<Vec<u8>> {
    use windows_sys::Win32::Graphics::Gdi::*;
    use windows_sys::Win32::UI::WindowsAndMessaging::*;
    const S: i32 = 64;
    let w = crate::wide(&path.to_string_lossy().replace('/', "\\"));
    if w.len() > 260 {
        return None;
    }
    let mut name = [0u16; 260];
    name[..w.len()].copy_from_slice(&w);
    unsafe {
        let mut icon: HICON = std::ptr::null_mut();
        let mut id = 0;
        let n = PrivateExtractIconsW(&name as *const _ as *const _, 0, S, S, &mut icon, &mut id, 1, 0);
        if n == 0 || n == u32::MAX || icon.is_null() {
            return None;
        }
        let mut info: ICONINFO = std::mem::zeroed();
        let mut px = vec![0u8; (S * S * 4) as usize];
        let mut ok = false;
        if GetIconInfo(icon, &mut info) != 0 {
            let mut b: BITMAPINFO = std::mem::zeroed();
            b.bmiHeader = BITMAPINFOHEADER {
                biSize: std::mem::size_of::<BITMAPINFOHEADER>() as u32,
                biWidth: S,
                biHeight: -S,
                biPlanes: 1,
                biBitCount: 32,
                ..std::mem::zeroed()
            };
            let dc = GetDC(std::ptr::null_mut());
            ok = GetDIBits(dc, info.hbmColor, 0, S as u32, px.as_mut_ptr().cast(), &mut b, DIB_RGB_COLORS) == S;
            ReleaseDC(std::ptr::null_mut(), dc);
            DeleteObject(info.hbmColor);
            DeleteObject(info.hbmMask);
        }
        DestroyIcon(icon);
        if !ok || px.as_chunks::<4>().0.iter().all(|p| p[3] == 0) {
            return None;
        }
        px.as_chunks_mut::<4>().0.iter_mut().for_each(|p| p.swap(0, 2));
        let mut out = vec![];
        let mut e = png::Encoder::new(&mut out, S as u32, S as u32);
        e.set_color(png::ColorType::Rgba);
        e.set_depth(png::BitDepth::Eight);
        e.write_header().ok()?.write_image_data(&px).ok()?;
        Some(out)
    }
}

#[cfg(test)]
mod tests {
    #[test]
    fn reads_a_real_icon() {
        let png = ["regedit.exe", "notepad.exe", "system32/notepad.exe", "system32/winecfg.exe"]
            .iter()
            .find_map(|f| super::from_file(&std::path::Path::new("C:/windows").join(f)))
            .expect("one of these has an icon");
        assert_eq!(&png[1..4], b"PNG");
        assert!(super::from_file(std::path::Path::new("C:/nothing.exe")).is_none());
        assert!(super::of_app("Overwatch.exe").is_none(), "games are never opened");
    }
}
