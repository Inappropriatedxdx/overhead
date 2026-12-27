use serde::{Deserialize, Serialize};
use std::io;
use winreg::enums::*;
use winreg::{RegKey, RegValue};

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub enum Hive {
    User,
    Machine,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Backup {
    pub hive: Hive,
    pub path: String,
    pub name: String,
    pub previous: Option<Raw>,
    pub written: Raw,
}

#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Raw {
    pub kind: u32,
    pub bytes: Vec<u8>,
}

impl Raw {
    pub fn dword(v: u32) -> Self {
        Raw { kind: 4, bytes: v.to_le_bytes().to_vec() }
    }
    pub fn text(s: &str) -> Self {
        let bytes = crate::wide(s).iter().flat_map(|c| c.to_le_bytes()).collect();
        Raw { kind: 1, bytes }
    }
    pub fn as_dword(&self) -> Option<u32> {
        (self.kind == 4 && self.bytes.len() == 4).then(|| u32::from_le_bytes([self.bytes[0], self.bytes[1], self.bytes[2], self.bytes[3]]))
    }
    pub fn as_text(&self) -> Option<String> {
        if self.kind != 1 && self.kind != 2 {
            return None;
        }
        let w: Vec<u16> = self.bytes.as_chunks::<2>().0.iter().map(|c| u16::from_le_bytes(*c)).collect();
        Some(String::from_utf16_lossy(&w).trim_end_matches('\0').to_string())
    }
}

fn kind_of(n: u32) -> io::Result<RegType> {
    Ok(match n {
        0 => REG_NONE,
        1 => REG_SZ,
        2 => REG_EXPAND_SZ,
        3 => REG_BINARY,
        4 => REG_DWORD,
        5 => REG_DWORD_BIG_ENDIAN,
        7 => REG_MULTI_SZ,
        11 => REG_QWORD,
        _ => return Err(io::Error::new(io::ErrorKind::InvalidData, "unsupported registry type")),
    })
}

fn root(h: Hive) -> RegKey {
    RegKey::predef(match h {
        Hive::User => HKEY_CURRENT_USER,
        Hive::Machine => HKEY_LOCAL_MACHINE,
    })
}

pub fn read(h: Hive, path: &str, name: &str) -> io::Result<Option<Raw>> {
    let key = match root(h).open_subkey_with_flags(path, KEY_READ | KEY_WOW64_64KEY) {
        Ok(k) => k,
        Err(e) if e.kind() == io::ErrorKind::NotFound => return Ok(None),
        Err(e) => return Err(e),
    };
    match key.get_raw_value(name) {
        Ok(v) => Ok(Some(Raw { kind: v.vtype.clone() as u32, bytes: v.bytes.to_vec() })),
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e),
    }
}

pub fn write(h: Hive, path: &str, name: &str, value: &Raw) -> io::Result<()> {
    let (key, _) = root(h).create_subkey_with_flags(path, KEY_READ | KEY_WRITE | KEY_WOW64_64KEY)?;
    key.set_raw_value(name, &RegValue { vtype: kind_of(value.kind)?, bytes: value.bytes.clone() })
}

pub fn delete(h: Hive, path: &str, name: &str) -> io::Result<()> {
    let key = match root(h).open_subkey_with_flags(path, KEY_READ | KEY_WRITE | KEY_WOW64_64KEY) {
        Ok(k) => k,
        Err(e) if e.kind() == io::ErrorKind::NotFound => return Ok(()),
        Err(e) => return Err(e),
    };
    match key.delete_value(name) {
        Err(e) if e.kind() != io::ErrorKind::NotFound => Err(e),
        _ => Ok(()),
    }
}

pub fn delete_key_if_empty(h: Hive, path: &str) {
    if let Ok(k) = root(h).open_subkey_with_flags(path, KEY_READ | KEY_WOW64_64KEY) {
        if k.enum_keys().next().is_none() && k.enum_values().next().is_none() {
            drop(k);
            let _ = root(h).delete_subkey_with_flags(path, KEY_WOW64_64KEY);
        }
    }
}

pub fn subkeys(h: Hive, path: &str) -> Vec<String> {
    root(h).open_subkey_with_flags(path, KEY_READ | KEY_WOW64_64KEY).map(|k| k.enum_keys().flatten().collect()).unwrap_or_default()
}

pub fn values(h: Hive, path: &str) -> Vec<String> {
    root(h).open_subkey_with_flags(path, KEY_READ | KEY_WOW64_64KEY).map(|k| k.enum_values().flatten().map(|v| v.0).collect()).unwrap_or_default()
}

pub fn text(h: Hive, path: &str, name: &str) -> Option<String> {
    read(h, path, name).ok().flatten().and_then(|r| r.as_text())
}

pub fn backup(h: Hive, path: &str, name: &str, written: Raw) -> io::Result<Backup> {
    Ok(Backup { hive: h, path: path.into(), name: name.into(), previous: read(h, path, name)?, written })
}

impl Backup {
    pub fn is_applied(&self) -> bool {
        matches!(read(self.hive, &self.path, &self.name), Ok(Some(v)) if v == self.written)
    }
    pub fn apply(&self) -> io::Result<()> {
        write(self.hive, &self.path, &self.name, &self.written)
    }
    pub fn restore(&self) -> io::Result<()> {
        if !self.is_applied() {
            return Ok(());
        }
        match &self.previous {
            Some(v) => write(self.hive, &self.path, &self.name, v),
            None => delete(self.hive, &self.path, &self.name),
        }
    }
}
