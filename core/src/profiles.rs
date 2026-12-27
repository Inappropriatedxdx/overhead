use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};

#[derive(Clone, Copy)]
enum Format {
    Ini,
    Xml,
    Vdf,
}

#[derive(Clone, Copy)]
enum Rule {
    Max(f64),
    Off,
}
use Rule::{Max, Off};

type Rules = &'static [(&'static str, Rule, &'static str)];

const GTA: Rules = &[
    ("MSAA", Max(0.0), "Anti-aliasing (MSAA)"),
    ("ReflectionMSAA", Max(0.0), "Reflection anti-aliasing"),
    ("TXAA_Enabled", Off, "TXAA"),
    ("GrassQuality", Max(0.0), "Grass"),
    ("ShadowQuality", Max(1.0), "Shadows"),
    ("UltraShadows_Enabled", Off, "High resolution shadows"),
    ("Shadow_LongShadows", Off, "Long shadows"),
    ("Shadow_Distance", Max(1.0), "Shadow distance"),
    ("ReflectionQuality", Max(1.0), "Reflections"),
    ("WaterQuality", Max(1.0), "Water"),
    ("ParticleQuality", Max(1.0), "Particles"),
    ("PostFX", Max(1.0), "Post effects"),
    ("DoF", Off, "Depth of field"),
    ("MotionBlurStrength", Max(0.0), "Motion blur"),
    ("Tessellation", Max(0.0), "Tessellation"),
    ("SSAO", Max(0.0), "Ambient occlusion"),
    ("MaxLodScale", Max(0.0), "Extended distance"),
    ("CityDensity", Max(0.5), "City population"),
    ("VSync", Max(0.0), "VSync"),
];
const FORTNITE: Rules = &[
    ("sg.ShadowQuality", Max(0.0), "Shadows"),
    ("sg.GlobalIlluminationQuality", Max(0.0), "Global illumination"),
    ("sg.ReflectionQuality", Max(0.0), "Reflections"),
    ("sg.PostProcessQuality", Max(0.0), "Post processing"),
    ("sg.EffectsQuality", Max(0.0), "Effects"),
    ("sg.FoliageQuality", Max(0.0), "Foliage"),
    ("bUseVSync", Off, "VSync"),
    ("bMotionBlur", Off, "Motion blur"),
    ("bShowGrass", Off, "Grass"),
    ("bUseNanite", Off, "Nanite"),
    ("bRayTracing", Off, "Ray tracing"),
];
const CS2: Rules = &[
    ("setting.mat_vsync", Max(0.0), "VSync"),
    ("setting.videocfg_shadow_quality", Max(1.0), "Shadows"),
    ("setting.videocfg_particle_detail", Max(0.0), "Particles"),
    ("setting.videocfg_ao_detail", Max(0.0), "Ambient occlusion"),
    ("setting.shaderquality", Max(0.0), "Shader detail"),
    ("setting.msaa_samples", Max(2.0), "Anti-aliasing"),
];
const OVERWATCH: Rules = &[
    ("ShadowDetail", Max(1.0), "Shadows"),
    ("EffectsQuality", Max(1.0), "Effects"),
    ("LightingQuality", Max(1.0), "Lighting"),
    ("SSAOQuality", Max(1.0), "Ambient occlusion"),
    ("LocalReflections", Max(0.0), "Local reflections"),
    ("RefractionQuality", Max(1.0), "Refraction"),
    ("LocalFogDetail", Max(1.0), "Fog"),
    ("VerticalSyncEnabled", Max(0.0), "VSync"),
];

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
pub struct Change {
    key: String,
    pub name: String,
    pub from: String,
    pub to: String,
}

#[derive(Serialize, Clone, Debug)]
pub struct Profile {
    pub changes: Vec<Change>,
    pub applied: bool,
}

#[derive(Serialize, Deserialize)]
struct Saved {
    file: PathBuf,
    changes: Vec<Change>,
}

fn documents() -> Option<PathBuf> {
    let key = r"Software\Microsoft\Windows\CurrentVersion\Explorer\User Shell Folders";
    let home = std::env::var("USERPROFILE").ok()?;
    let p = crate::reg::text(crate::reg::Hive::User, key, "Personal").unwrap_or_else(|| r"%USERPROFILE%\Documents".into());
    Some(PathBuf::from(p.replace("%USERPROFILE%", &home)))
}

fn env(k: &str) -> Option<PathBuf> {
    std::env::var_os(k).map(PathBuf::from)
}

fn target(game: &str) -> Option<(PathBuf, Format, Rules)> {
    let (path, format, rules) = match game {
        "fivem" => (env("APPDATA")?.join("CitizenFX/gta5_settings.xml"), Format::Xml, GTA),
        "gta5" => (documents()?.join("Rockstar Games/GTA V/settings.xml"), Format::Xml, GTA),
        "fortnite" => (env("LOCALAPPDATA")?.join("FortniteGame/Saved/Config/WindowsClient/GameUserSettings.ini"), Format::Ini, FORTNITE),
        "overwatch" => (documents()?.join("Overwatch/Settings/Settings_v0.ini"), Format::Ini, OVERWATCH),
        "cs2" => (cs2_file()?, Format::Vdf, CS2),
        _ => return None,
    };
    path.is_file().then_some((path, format, rules))
}

fn cs2_file() -> Option<PathBuf> {
    let steam = crate::reg::text(crate::reg::Hive::User, r"Software\Valve\Steam", "SteamPath")?;
    std::fs::read_dir(Path::new(&steam).join("userdata"))
        .ok()?
        .flatten()
        .map(|e| e.path().join("730/local/cfg/cs2_video.txt"))
        .filter_map(|p| Some((p.metadata().ok()?.modified().ok()?, p)))
        .max()
        .map(|x| x.1)
}

fn locate(line: &str, key: &str, format: Format) -> Option<std::ops::Range<usize>> {
    let start = line.len() - line.trim_start().len();
    let rest = &line[start..];
    let quoted = |from: usize| {
        let open = from + line[from..].find('"')? + 1;
        Some(open..open + line[open..].find('"')?)
    };
    match format {
        Format::Ini => {
            let after = rest.strip_prefix(key)?.trim_start().strip_prefix('=')?;
            let from = line.len() - after.len();
            if after.trim_start().starts_with('"') {
                return quoted(from);
            }
            let value = after.trim();
            let from = from + after.len() - after.trim_start().len();
            Some(from..from + value.len())
        }
        Format::Xml => {
            let after = rest.strip_prefix('<')?.strip_prefix(key)?;
            let after = after.strip_prefix(' ')?.trim_start().strip_prefix("value=")?;
            quoted(line.len() - after.len())
        }
        Format::Vdf => {
            let after = rest.strip_prefix('"')?.strip_prefix(key)?.strip_prefix('"')?;
            quoted(line.len() - after.len())
        }
    }
}

fn lowered(value: &str, rule: Rule) -> Option<String> {
    match rule {
        Max(top) => {
            let now: f64 = value.parse().ok()?;
            (now > top).then(|| match value.split_once('.') {
                Some((_, decimals)) => format!("{top:.*}", decimals.len()),
                None => format!("{}", top.floor()),
            })
        }
        Off => match value {
            "true" => Some("false".into()),
            "True" => Some("False".into()),
            "1" => Some("0".into()),
            _ => None,
        },
    }
}

fn rewrite<'a>(text: &str, format: Format, keys: impl Iterator<Item = &'a str> + Clone, mut decide: impl FnMut(&str, &str) -> Option<String>) -> String {
    let mut out = String::with_capacity(text.len());
    for line in text.split_inclusive('\n') {
        let hit = keys.clone().find_map(|k| Some((k, locate(line, k, format)?)));
        match hit.and_then(|(k, at)| Some((decide(k, &line[at.clone()])?, at))) {
            Some((new, at)) => {
                out.push_str(&line[..at.start]);
                out.push_str(&new);
                out.push_str(&line[at.end..]);
            }
            None => out.push_str(line),
        }
    }
    out
}

fn plan(text: &str, format: Format, rules: Rules) -> (String, Vec<Change>) {
    let mut changes: Vec<Change> = vec![];
    let new = rewrite(text, format, rules.iter().map(|r| r.0), |key, value| {
        let (_, rule, name) = rules.iter().find(|r| r.0 == key)?;
        let to = lowered(value, *rule)?;
        changes.push(Change { key: key.into(), name: name.to_string(), from: value.into(), to: to.clone() });
        Some(to)
    });
    (new, changes)
}

fn record(game: &str) -> PathBuf {
    crate::data_dir().join(format!("graphics-{game}.json"))
}

fn write(file: &Path, text: &str) -> std::io::Result<()> {
    let tmp = file.with_extension("overhead-tmp");
    std::fs::write(&tmp, text)?;
    std::fs::rename(&tmp, file)
}

pub fn preview(game: &str) -> Option<Profile> {
    if let Some(s) = std::fs::read(record(game)).ok().and_then(|b| serde_json::from_slice::<Saved>(&b).ok()) {
        return Some(Profile { changes: s.changes, applied: true });
    }
    let (file, format, rules) = target(game)?;
    let text = std::fs::read_to_string(file).ok()?;
    Some(Profile { changes: plan(&text, format, rules).1, applied: false })
}

pub fn apply(game: &str) -> Result<(), String> {
    if record(game).exists() {
        return Ok(());
    }
    let (file, format, rules) = target(game).ok_or("Start this game once, so it writes its settings file")?;
    apply_to(&file, format, rules, &record(game))
}

fn apply_to(file: &Path, format: Format, rules: Rules, record: &Path) -> Result<(), String> {
    let text = std::fs::read_to_string(file).map_err(|e| e.to_string())?;
    let (new, changes) = plan(&text, format, rules);
    if changes.is_empty() {
        return Ok(());
    }
    let saved = serde_json::to_vec_pretty(&Saved { file: file.into(), changes }).map_err(|e| e.to_string())?;
    std::fs::write(record, saved).map_err(|e| e.to_string())?;
    write(file, &new).map_err(|e| {
        let _ = std::fs::remove_file(record);
        e.to_string()
    })
}

pub fn undo(game: &str) -> Result<(), String> {
    let format = match game {
        "fivem" | "gta5" => Format::Xml,
        "cs2" => Format::Vdf,
        _ => Format::Ini,
    };
    undo_from(format, &record(game))
}

pub fn active() -> Vec<String> {
    std::fs::read_dir(crate::data_dir())
        .map(|d| d.flatten().filter_map(|e| Some(e.file_name().to_str()?.strip_prefix("graphics-")?.strip_suffix(".json")?.to_string())).collect())
        .unwrap_or_default()
}

fn undo_from(format: Format, record: &Path) -> Result<(), String> {
    let Ok(raw) = std::fs::read(record) else { return Ok(()) };
    let saved: Saved = serde_json::from_slice(&raw).map_err(|e| e.to_string())?;
    if saved.file.is_file() {
        let text = std::fs::read_to_string(&saved.file).map_err(|e| e.to_string())?;
        let old = rewrite(&text, format, saved.changes.iter().map(|c| c.key.as_str()), |key, value| {
            saved.changes.iter().find(|c| c.key == key && c.to == value).map(|c| c.from.clone())
        });
        write(&saved.file, &old).map_err(|e| e.to_string())?;
    }
    std::fs::remove_file(record).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    const XML: &str = "<Settings>\r\n  <graphics>\r\n    <GrassQuality value=\"3\" />\r\n    <Shadow_Distance value=\"1.500000\" />\r\n    <DoF value=\"true\" />\r\n    <TextureQuality value=\"2\" />\r\n    <MSAA value=\"0\" />\r\n    <MSAAFragments value=\"4\" />\r\n  </graphics>\r\n</Settings>\r\n";

    #[test]
    fn lowers_only_what_the_rules_name() {
        let (new, c) = plan(XML, Format::Xml, GTA);
        assert_eq!(c.len(), 3, "{c:?}");
        assert!(new.contains("<GrassQuality value=\"0\" />\r\n"));
        assert!(new.contains("<Shadow_Distance value=\"1.000000\" />"));
        assert!(new.contains("<DoF value=\"false\" />"));
        assert!(new.contains("<TextureQuality value=\"2\" />") && new.contains("<MSAAFragments value=\"4\" />"));
        assert!(plan(&new, Format::Xml, GTA).1.is_empty(), "a second run changes nothing");
    }

    #[test]
    fn reads_the_other_formats() {
        let ini = "[ScalabilityGroups]\nsg.ShadowQuality=3\nsg.ViewDistanceQuality=3\nbUseVSync=True\n";
        assert_eq!(plan(ini, Format::Ini, FORTNITE).0, "[ScalabilityGroups]\nsg.ShadowQuality=0\nsg.ViewDistanceQuality=3\nbUseVSync=False\n");
        let ow = "[Render.13]\nShadowDetail = \"4\"\nTextureDetail = \"4\"\n";
        assert_eq!(plan(ow, Format::Ini, OVERWATCH).0, "[Render.13]\nShadowDetail = \"1\"\nTextureDetail = \"4\"\n");
        let vdf = "\"video.cfg\"\n{\n\t\"setting.mat_vsync\"\t\t\"1\"\n}\n";
        assert_eq!(plan(vdf, Format::Vdf, CS2).0, "\"video.cfg\"\n{\n\t\"setting.mat_vsync\"\t\t\"0\"\n}\n");
    }

    #[test]
    fn undo_brings_the_file_back_but_respects_later_edits() {
        let dir = std::env::temp_dir().join(format!("oh-prof-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let (file, rec) = (dir.join("s.xml"), dir.join("r.json"));
        std::fs::write(&file, XML).unwrap();
        apply_to(&file, Format::Xml, GTA, &rec).unwrap();
        undo_from(Format::Xml, &rec).unwrap();
        assert_eq!(std::fs::read_to_string(&file).unwrap(), XML);
        assert!(!rec.exists());

        apply_to(&file, Format::Xml, GTA, &rec).unwrap();
        let edited = std::fs::read_to_string(&file).unwrap().replace("<GrassQuality value=\"0\"", "<GrassQuality value=\"1\"");
        std::fs::write(&file, edited).unwrap();
        undo_from(Format::Xml, &rec).unwrap();
        let back = std::fs::read_to_string(&file).unwrap();
        assert!(back.contains("<GrassQuality value=\"1\"") && back.contains("<DoF value=\"true\""));
        std::fs::remove_dir_all(dir).unwrap();
    }
}
