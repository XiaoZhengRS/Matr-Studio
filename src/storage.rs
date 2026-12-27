use rfd::FileDialog;
use serde_json::Value;
use std::env;
use std::fs::{self, File};
use std::io::{self, Read, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};

pub(crate) const MAX_DOCUMENT_BYTES: usize = 5 * 1024 * 1024;

fn state_path() -> Result<PathBuf, String> {
    let root = env::var_os("LOCALAPPDATA")
        .map(PathBuf::from)
        .filter(|p| p.is_absolute())
        .ok_or("无法定位当前用户的本地应用数据目录。")?;
    Ok(root.join("Matr Studio").join("studio.json"))
}

fn parse_object(bytes: &[u8], kind: &str) -> Result<Value, String> {
    let bytes = bytes.strip_prefix(b"\xef\xbb\xbf").unwrap_or(bytes);
    let value: Value = serde_json::from_slice(bytes).map_err(|err| {
        format!(
            "{kind}文件无法解析，请检查 UTF-8 编码和 JSON 格式（第 {} 行，第 {} 列）。",
            err.line(),
            err.column()
        )
    })?;
    if !value.is_object() {
        return Err(format!("{kind}文件的最外层必须是 JSON 对象。"));
    }
    Ok(value)
}

fn read_state(path: &Path) -> Result<Value, String> {
    match fs::read(path) {
        Ok(bytes) => parse_object(&bytes, "工作台状态"),
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(serde_json::json!({})),
        Err(e) => Err(format!("无法读取工作台状态。{e}")),
    }
}

pub fn load_state() -> Result<Value, String> {
    read_state(&state_path()?)
}

// Create the temporary file alongside its target. A failed write or rename
// keeps the previous file intact, including on Windows when the target is open.
pub(crate) fn atomic_write(path: &Path, bytes: &[u8]) -> io::Result<()> {
    static NEXT: AtomicU64 = AtomicU64::new(0);
    let (temp, mut file) = loop {
        let id = NEXT.fetch_add(1, Ordering::Relaxed);
        let temp = path.with_file_name(format!(".matr-{}-{id}.tmp", std::process::id()));
        match File::create_new(&temp) {
            Ok(file) => break (temp, file),
            Err(e) if e.kind() == io::ErrorKind::AlreadyExists => continue,
            Err(e) => return Err(e),
        }
    };
    let result = file.write_all(bytes).and_then(|_| file.sync_all());
    drop(file);
    let result = result.and_then(|_| fs::rename(&temp, path));
    if result.is_err() {
        let _ = fs::remove_file(temp);
    }
    result
}

pub fn save_state(state: &Value) -> Result<(), String> {
    if !state.is_object() {
        return Err("工作台状态格式有误，已保留原文件。".into());
    }
    let path = state_path()?;
    let data = serde_json::to_vec(state).map_err(|e| format!("无法编码工作台状态。{e}"))?;
    if let Some(dir) = path.parent() {
        fs::create_dir_all(dir).map_err(|e| format!("无法创建工作台数据目录。{e}"))?;
    }
    atomic_write(&path, &data).map_err(|e| format!("无法保存工作台状态。{e}"))
}

pub(crate) fn read_document(reader: impl Read, kind: &str) -> Result<Value, String> {
    let mut data = Vec::new();
    reader
        .take(MAX_DOCUMENT_BYTES as u64 + 1)
        .read_to_end(&mut data)
        .map_err(|e| format!("无法读取{kind}文件。{e}"))?;
    if data.len() > MAX_DOCUMENT_BYTES {
        return Err(format!("{kind}文件不能超过 5 MB。"));
    }
    parse_object(&data, kind)
}

fn read_flow(reader: impl Read) -> Result<Value, String> {
    read_document(reader, "工作流")
}

pub fn open_flow() -> Result<Option<Value>, String> {
    let Some(path) = FileDialog::new()
        .set_title("打开工作流")
        .add_filter("JSON 工作流", &["json"])
        .pick_file()
    else {
        return Ok(None);
    };
    let file = File::open(path).map_err(|e| format!("无法打开工作流文件。{e}"))?;
    read_flow(file).map(Some)
}

// Imported project titles may contain path separators or Windows device names.
pub(crate) fn suggested_filename(name: &str, suffix: &str, fallback: &str) -> String {
    let name = name.trim();
    let stem = name.strip_suffix(suffix).unwrap_or(name);
    let cleaned: String = stem
        .chars()
        .take(96)
        .map(|c| match c {
            '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*' => '_',
            c if c.is_control() => '_',
            c => c,
        })
        .collect();
    let stem = cleaned.trim_matches(['.', ' ']);
    let base = stem
        .split('.')
        .next()
        .unwrap_or_default()
        .trim_end()
        .to_ascii_uppercase();
    let reserved = matches!(base.as_str(), "CON" | "PRN" | "AUX" | "NUL")
        || ["COM", "LPT"].iter().any(|prefix| {
            base.strip_prefix(*prefix)
                .is_some_and(|n| n.len() == 1 && n.as_bytes()[0].is_ascii_digit())
        });
    let stem = if stem.is_empty() || reserved {
        fallback
    } else {
        stem
    };
    format!("{stem}{suffix}")
}

fn flow_filename(name: &str) -> String {
    suggested_filename(name, ".matr.json", "未命名工作流")
}

pub(crate) fn encode_document(doc: &Value, kind: &str) -> Result<Vec<u8>, String> {
    if !doc.is_object() {
        return Err(format!("{kind}格式有误，无法导出。"));
    }
    let mut data = serde_json::to_vec_pretty(doc).map_err(|e| format!("无法编码{kind}。{e}"))?;
    if data.len() > MAX_DOCUMENT_BYTES {
        data = serde_json::to_vec(doc).map_err(|e| format!("无法编码{kind}。{e}"))?;
        if data.len() > MAX_DOCUMENT_BYTES {
            return Err(format!("{kind}文件不能超过 5 MB。"));
        }
    }
    Ok(data)
}

pub fn export_flow(flow: &Value, name: &str) -> Result<bool, String> {
    let data = encode_document(flow, "工作流")?;
    let Some(path) = FileDialog::new()
        .set_title("导出工作流")
        .add_filter("Matr Studio 工作流", &["matr.json"])
        .set_file_name(flow_filename(name))
        .save_file()
    else {
        return Ok(false);
    };
    atomic_write(&path, &data).map_err(|e| format!("无法导出工作流。{e}"))?;
    Ok(true)
}

pub fn export_sample(video: bool) -> Result<bool, String> {
    let (name, kind, extension, data): (_, _, _, &[u8]) = if video {
        (
            "Matr-晴空海岸-示例.webm",
            "WebM 视频",
            "webm",
            include_bytes!("assets/sea.webm"),
        )
    } else {
        (
            "Matr-夏日海风-示例.png",
            "PNG 图像",
            "png",
            include_bytes!("assets/coast.png"),
        )
    };
    let Some(path) = FileDialog::new()
        .set_title("保存示例作品")
        .add_filter(kind, &[extension])
        .set_file_name(name)
        .save_file()
    else {
        return Ok(false);
    };
    atomic_write(&path, data).map_err(|e| format!("无法保存示例作品。{e}"))?;
    Ok(true)
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn state_missing_replacement_and_corruption() {
        let dir = env::temp_dir().join(format!("matr-storage-test-{}", std::process::id()));
        fs::create_dir(&dir).unwrap();
        let path = dir.join("studio.json");
        assert_eq!(read_state(&path).unwrap(), json!({}));
        atomic_write(&path, b"{}").unwrap();
        let expected = json!({"project":{"name":"晴空海岸"}, "jobs":[]});
        atomic_write(&path, &serde_json::to_vec(&expected).unwrap()).unwrap();
        assert_eq!(read_state(&path).unwrap(), expected);
        atomic_write(&path, b"{").unwrap();
        assert!(read_state(&path).is_err());
        fs::remove_file(path).unwrap();
        fs::remove_dir(dir).unwrap();
    }

    #[test]
    fn flow_encoding_and_structure() {
        let source = "\u{feff}{\"name\":\"海风\"}";
        assert_eq!(
            read_flow(source.as_bytes()).unwrap(),
            json!({"name":"海风"})
        );
        for invalid in ["", "[1]", "null", "{"] {
            assert!(read_flow(invalid.as_bytes()).is_err());
        }
    }

    #[test]
    fn flow_byte_limit_is_inclusive() {
        let mut bytes = b"{}".to_vec();
        bytes.resize(MAX_DOCUMENT_BYTES, b' ');
        assert!(read_flow(bytes.as_slice()).is_ok());
        bytes.push(b' ');
        assert_eq!(
            read_flow(bytes.as_slice()).unwrap_err(),
            "工作流文件不能超过 5 MB。"
        );
    }

    #[test]
    fn suggested_filename_uses_a_single_safe_stem() {
        assert_eq!(flow_filename("风景.matr.json"), "风景.matr.json");
        assert_eq!(flow_filename("海/岸:夕阳"), "海_岸_夕阳.matr.json");
        assert_eq!(flow_filename("com5"), "未命名工作流.matr.json");
        assert_eq!(flow_filename("..."), "未命名工作流.matr.json");
    }
}
