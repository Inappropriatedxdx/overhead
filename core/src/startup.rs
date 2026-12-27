use crate::reg::{self, Hive, Raw};
use serde::Serialize;
use std::io;

const RUN: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
const APPROVED: &str = r"Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run";

#[derive(Serialize, Clone, Debug)]
pub struct Item {
    pub id: String,
    pub name: String,
    pub on: bool,
}

pub fn list() -> Vec<Item> {
    let mut v: Vec<Item> = reg::values(Hive::User, RUN)
        .into_iter()
        .filter(|n| !n.is_empty() && n != "Overhead")
        .map(|id| Item { name: pretty(&id), on: is_on(&id), id })
        .collect();
    v.sort_by_key(|i| (!i.on, i.name.to_lowercase()));
    v
}

fn is_on(id: &str) -> bool {
    reg::read(Hive::User, APPROVED, id).ok().flatten().and_then(|r| r.bytes.first().copied()).is_none_or(|b| b % 2 == 0)
}

pub fn set(id: &str, on: bool) -> io::Result<()> {
    if reg::read(Hive::User, RUN, id)?.is_none() {
        return Err(io::Error::new(io::ErrorKind::NotFound, "This app no longer starts with Windows"));
    }
    let mut bytes = vec![0u8; 12];
    bytes[0] = if on { 2 } else { 3 };
    reg::write(Hive::User, APPROVED, id, &Raw { kind: 3, bytes })
}

fn pretty(id: &str) -> String {
    if id.starts_with("MicrosoftEdgeAutoLaunch") {
        return "Microsoft Edge".into();
    }
    if id.starts_with("GoogleChromeAutoLaunch") {
        return "Google Chrome".into();
    }
    let s = id.strip_prefix("electron.app.").or_else(|| id.strip_prefix("com.squirrel.")).unwrap_or(id);
    let s = s.split('.').next_back().filter(|x| x.len() > 2 && !x.eq_ignore_ascii_case("exe")).unwrap_or(s);
    let mut c = s.chars();
    c.next().map_or(id.into(), |f| f.to_uppercase().collect::<String>() + c.as_str())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn switches_and_keeps_the_entry() {
        reg::write(Hive::User, RUN, "electron.app.OhTest", &Raw::text("x.exe")).unwrap();
        let find = || list().into_iter().find(|i| i.id == "electron.app.OhTest").unwrap();
        assert!(find().on);
        assert_eq!(find().name, "OhTest");
        set("electron.app.OhTest", false).unwrap();
        assert!(!find().on);
        set("electron.app.OhTest", true).unwrap();
        assert!(find().on);
        assert!(set("not there", false).is_err());
        reg::delete(Hive::User, RUN, "electron.app.OhTest").unwrap();
        reg::delete(Hive::User, APPROVED, "electron.app.OhTest").unwrap();
    }
}
