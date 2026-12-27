#![cfg(windows)]

pub mod backup;
pub mod bench;
pub mod check;
pub mod cleanup;
pub mod counter;
pub mod cpu;
pub mod estimate;
pub mod fps;
pub mod games;
pub mod gpu;
pub mod helper;
pub mod icons;
pub mod journal;
pub mod link;
pub mod monitor;
pub mod net;
pub mod profiles;
pub mod reg;
pub mod report;
pub mod session;
pub mod shape;
pub mod share;
pub mod startup;
pub mod tweaks;
pub mod web;

use std::path::PathBuf;

pub fn data_dir() -> PathBuf {
    let dir = std::env::var_os("OVERHEAD_DATA_DIR")
        .map(PathBuf::from)
        .or_else(|| std::env::var_os("LOCALAPPDATA").map(|p| PathBuf::from(p).join("Overhead")))
        .unwrap_or_else(|| PathBuf::from("Overhead"));
    let _ = std::fs::create_dir_all(&dir);
    dir
}

pub fn system_language() -> &'static str {
    const ITALIAN: u16 = 0x10;
    if unsafe { windows_sys::Win32::Globalization::GetUserDefaultUILanguage() } & 0x3ff == ITALIAN {
        "it"
    } else {
        "en"
    }
}

pub(crate) fn wide(s: &str) -> Vec<u16> {
    s.encode_utf16().chain(std::iter::once(0)).collect()
}
