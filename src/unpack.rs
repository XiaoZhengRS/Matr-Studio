//! Streaming extraction of the verified ComfyUI Windows portable archive.
use sevenz_rust2::{ArchiveEntry, ArchiveReader, Password};
use std::{
    collections::{BTreeSet, HashSet},
    fs::{self, File},
    io::{Seek, Write},
    path::{Path, PathBuf},
};

const ROOT: &str = "ComfyUI_windows_portable";
const MAX_BYTES: u64 = 15 * 1024 * 1024 * 1024;
const REPARSE_POINT: u32 = 0x400;

fn safe_component(name: &str) -> bool {
    if name.is_empty()
        || name.ends_with(['.', ' '])
        || name
            .chars()
            .any(|ch| ch.is_control() || r#":*?"<>|"#.contains(ch))
    {
        return false;
    }
    let base = name
        .split('.')
        .next()
        .unwrap_or_default()
        .trim_end()
        .to_ascii_uppercase();
    !matches!(
        base.as_str(),
        "CON" | "PRN" | "AUX" | "NUL" | "CONIN$" | "CONOUT$"
    ) && !matches!(
        base.strip_prefix("COM")
            .or_else(|| base.strip_prefix("LPT")),
        Some("1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "¹" | "²" | "³")
    )
}

fn entry_path(entry: &ArchiveEntry) -> Result<PathBuf, String> {
    let attrs = entry.windows_attributes;
    // 7-Zip stores Unix mode bits in the high word when present.
    let kind = attrs >> 28;
    if entry.is_anti_item
        || attrs & REPARSE_POINT != 0
        || (kind != 0 && kind != if entry.is_directory { 4 } else { 8 })
        || (entry.is_directory && (entry.has_stream || entry.size != 0))
    {
        return Err(format!("不支持的安装包条目：{}", entry.name));
    }
    let mut parts = entry.name.split(['/', '\\']);
    if parts.next() != Some(ROOT) || (!entry.is_directory && entry.name == ROOT) {
        return Err(format!("安装包根目录错误：{}", entry.name));
    }
    let mut path = PathBuf::from(ROOT);
    for part in parts {
        if !safe_component(part) {
            return Err(format!("安装包路径无效：{}", entry.name));
        }
        path.push(part);
    }
    Ok(path)
}

fn validate(entries: &[ArchiveEntry]) -> Result<(u64, BTreeSet<PathBuf>), String> {
    let mut total = 0u64;
    let mut seen = HashSet::new();
    let mut dirs = BTreeSet::new();
    for entry in entries {
        let path = entry_path(entry)?;
        if !seen.insert(path.to_string_lossy().to_lowercase()) {
            return Err(format!("安装包路径重复：{}", entry.name));
        }
        total = total
            .checked_add(entry.size)
            .filter(|size| *size <= MAX_BYTES)
            .ok_or("安装包解压大小超过 15 GiB")?;
        // Solid archives can deliver directory entries after their children.
        for dir in path.ancestors().skip(usize::from(!entry.is_directory)) {
            if dir.as_os_str().is_empty() || !dirs.insert(dir.to_owned()) {
                break;
            }
        }
    }
    if total == 0 {
        return Err("安装包内容为空".into());
    }
    Ok((total, dirs))
}

/// The caller owns a fresh staging directory and has verified the open file's SHA-256.
pub fn extract(
    file: &mut File,
    stage: &Path,
    mut progress: impl FnMut(u64, u64),
) -> Result<(), String> {
    let meta = fs::symlink_metadata(stage).map_err(|e| e.to_string())?;
    if !meta.is_dir()
        || fs::read_dir(stage)
            .map_err(|e| e.to_string())?
            .next()
            .is_some()
    {
        return Err("解压目录必须是新建的空目录".into());
    }
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        if meta.file_attributes() & REPARSE_POINT != 0 {
            return Err("解压目录不能是链接或联接点".into());
        }
    }
    // canonicalize returns an extended-length path on Windows for deep Python trees.
    let stage = fs::canonicalize(stage).map_err(|e| e.to_string())?;
    file.rewind().map_err(|e| e.to_string())?;
    // The official solid block needs a 768 MiB LZMA2 dictionary.
    let mut archive = ArchiveReader::new_with_memory_limit(file, Password::empty(), 1024 * 1024)
        .map_err(|e| format!("无法读取 ComfyUI 安装包：{e}"))?;
    let (total, dirs) = validate(&archive.archive().files)?;
    progress(0, total);
    // Parents sort before children. Never reuse a pre-existing directory or file.
    for dir in dirs {
        fs::create_dir(stage.join(&dir)).map_err(|e| format!("无法创建 {}：{e}", dir.display()))?;
    }
    let mut done = 0;
    let mut last = 0;
    let mut buffer = vec![0; 128 * 1024];
    archive
        .for_each_entries(|entry, input| {
            if !entry.is_directory {
                let path: PathBuf = entry.name.split(['/', '\\']).collect();
                let mut out = File::create_new(stage.join(path))
                    .map_err(|e| sevenz_rust2::Error::FileOpen(e, entry.name.clone()))?;
                let mut left = entry.size;
                while left > 0 {
                    let len = left.min(buffer.len() as u64) as usize;
                    input.read_exact(&mut buffer[..len])?;
                    out.write_all(&buffer[..len])?;
                    left -= len as u64;
                    done += len as u64;
                    if done - last >= 8 * 1024 * 1024 && done < total {
                        progress(done, total);
                        last = done;
                    }
                }
            }
            Ok(true)
        })
        .map_err(|e| format!("解压 ComfyUI 安装包失败：{e}"))?;
    if done != total {
        return Err("安装包解压内容不完整".into());
    }
    progress(done, total);
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn file(name: &str, size: u64) -> ArchiveEntry {
        let mut entry = ArchiveEntry::new_file(&format!("{ROOT}/{name}"));
        entry.size = size;
        entry
    }

    #[test]
    fn portable_layout_with_implicit_directories_and_long_paths() {
        let deep = format!(r"python_embeded\Lib/{}file.py", "nested/".repeat(45));
        let (size, dirs) = validate(&[
            ArchiveEntry::new_directory(ROOT),
            file(&deep, 123),
            file("empty", 0),
        ])
        .unwrap();
        assert_eq!(size, 123);
        assert!(dirs.contains(&Path::new(ROOT).join("python_embeded").join("Lib")));
        assert!(dirs.iter().any(|d| d.as_os_str().len() > 260));
    }

    #[test]
    fn rejects_unsafe_windows_names() {
        for name in [
            "../outside",
            r"dir\..\outside",
            "/server",
            r"\server\p",
            "C:/p",
            "x:stream",
            "a//b",
            "a/./b",
            "con.txt",
            "aux .exe",
            "LPT2",
            "COM¹.py",
            "bad.",
            "bad ",
            "a\0b",
        ] {
            assert!(entry_path(&file(name, 1)).is_err(), "{name:?}");
        }
        assert!(entry_path(&ArchiveEntry::new_file("wrong/f")).is_err());
        assert!(entry_path(&ArchiveEntry::new_file(ROOT)).is_err());
    }

    #[test]
    fn rejects_links_deletions_duplicates_and_size_overflow() {
        let mut bad = file("link", 10);
        for attrs in [REPARSE_POINT, 0xa1ff_8000] {
            bad.windows_attributes = attrs;
            assert!(entry_path(&bad).is_err());
        }
        bad.windows_attributes = 0;
        bad.is_anti_item = true;
        assert!(entry_path(&bad).is_err());
        assert!(validate(&[file("a/B", 1), file(r"A\b", 1)]).is_err());
        assert!(validate(&[file("a", MAX_BYTES), file("b", 1)]).is_err());
        assert!(validate(&[file("a", 1), file("b", u64::MAX)]).is_err());
    }
}
