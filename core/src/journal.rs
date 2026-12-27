use crate::reg::Backup;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::io::{self, Write};
use std::path::PathBuf;

#[derive(Default, Debug, Clone, Serialize, Deserialize)]
pub struct Entry {
    #[serde(default)]
    pub registry: Vec<Backup>,
    #[serde(default)]
    pub power_plan: Option<String>,
}

#[derive(Default, Debug, Clone, Serialize, Deserialize)]
pub struct Journal {
    #[serde(default)]
    pub entries: BTreeMap<String, Entry>,
    #[serde(default)]
    pub gpu_driver: Option<String>,
}

fn path() -> PathBuf {
    crate::data_dir().join("journal.json")
}

impl Journal {
    pub fn load() -> io::Result<Self> {
        match std::fs::read(path()) {
            Ok(b) => serde_json::from_slice(&b).map_err(|e| io::Error::new(io::ErrorKind::InvalidData, e)),
            Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(Self::default()),
            Err(e) => Err(e),
        }
    }

    pub fn save(&self) -> io::Result<()> {
        let tmp = path().with_extension("tmp");
        let mut f = std::fs::File::create(&tmp)?;
        f.write_all(&serde_json::to_vec_pretty(self)?)?;
        f.sync_all()?;
        drop(f);
        std::fs::rename(&tmp, path())
    }

    pub fn has(&self, id: &str) -> bool {
        self.entries.contains_key(id)
    }
}
