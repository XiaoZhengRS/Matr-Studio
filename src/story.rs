//! Project files and user-selected footage for the storyboard workspace.
//! IPC accepts project data, never a filesystem path for reading or writing.
use crate::{outputs, storage};
use rfd::FileDialog;
use ring::rand::{SecureRandom, SystemRandom};
use serde_json::Value;
use std::{
    fs::{self, File, OpenOptions},
    io::{self, Read},
    os::windows::{ffi::OsStrExt, fs::OpenOptionsExt},
    path::Path,
};
use windows_sys::Win32::Storage::FileSystem::{FILE_FLAG_OPEN_REPARSE_POINT, MoveFileW};

const PROJECT: &str = "漫剧工程";
const MEDIA: &[&str] = &["png", "jpg", "jpeg", "webp", "webm", "mp4"];

fn project_name(doc: &Value) -> Result<&str, String> {
    if doc["version"] != 1 {
        return Err("请选择版本 1 的 Matr Studio 漫剧工程。".into());
    }
    doc["story"]["name"]
        .as_str()
        .ok_or_else(|| "缺少漫剧工程名称。".into())
}

fn read_project(reader: impl Read) -> Result<Value, String> {
    let doc = storage::read_document(reader, PROJECT)?;
    project_name(&doc)?;
    Ok(doc)
}

pub fn open() -> Result<Value, String> {
    let Some(path) = FileDialog::new()
        .set_title("打开漫剧工程")
        .add_filter("Matr Studio 漫剧工程", &["json"])
        .pick_file()
    else {
        return Ok(Value::Null);
    };
    let file = File::open(path).map_err(|e| format!("无法打开漫剧工程。{e}"))?;
    read_project(file)
}

fn save_as(kind: &str, name: &str, suffix: &str, bytes: &[u8]) -> Result<bool, String> {
    let Some(path) = FileDialog::new()
        .set_title(format!("导出{kind}"))
        .add_filter(kind, &[suffix.trim_start_matches('.')])
        .set_file_name(storage::suggested_filename(name, suffix, "未命名漫剧"))
        .save_file()
    else {
        return Ok(false);
    };
    if !path
        .to_string_lossy()
        .to_ascii_lowercase()
        .ends_with(suffix)
    {
        return Err(format!("请将{kind}保存为 {suffix} 文件。"));
    }
    storage::atomic_write(&path, bytes).map_err(|e| format!("无法导出{kind}。{e}"))?;
    Ok(true)
}

pub fn export(doc: &Value) -> Result<bool, String> {
    let name = project_name(doc)?;
    let data = storage::encode_document(doc, PROJECT)?;
    save_as(PROJECT, name, ".matr-story.json", &data)
}

fn subtitle_bytes(payload: &Value) -> Result<&[u8], String> {
    let text = payload["text"].as_str().ok_or("缺少字幕文本。")?;
    if text.len() > storage::MAX_DOCUMENT_BYTES {
        return Err("字幕文件不能超过 5 MB。".into());
    }
    if text.trim().is_empty() || text.contains('\0') {
        return Err("请先填写有效的分镜字幕。".into());
    }
    Ok(text.as_bytes())
}

pub fn export_subtitles(payload: &Value) -> Result<bool, String> {
    let name = payload["name"].as_str().unwrap_or("未命名漫剧");
    save_as("SRT 字幕", name, ".srt", subtitle_bytes(payload)?)
}

fn publish(part: &Path, destination: &Path) -> io::Result<()> {
    let wide = |path: &Path| {
        path.as_os_str()
            .encode_wide()
            .chain(Some(0))
            .collect::<Vec<_>>()
    };
    // SAFETY: both paths are NUL-terminated; MoveFileW never overwrites an existing file.
    if unsafe { MoveFileW(wide(part).as_ptr(), wide(destination).as_ptr()) } == 0 {
        return Err(io::Error::last_os_error());
    }
    Ok(())
}

fn copy_footage(source: &Path, dir: &Path) -> Result<String, String> {
    let ext = source
        .extension()
        .and_then(|s| s.to_str())
        .unwrap_or_default()
        .to_ascii_lowercase();
    if !MEDIA.contains(&ext.as_str()) {
        return Err("请选择 PNG、JPEG、WebP、WebM 或 MP4 素材。".into());
    }
    // Allow concurrent readers, but prevent writes and replacement while copying.
    let file = OpenOptions::new()
        .read(true)
        .share_mode(1)
        .custom_flags(FILE_FLAG_OPEN_REPARSE_POINT)
        .open(source)
        .map_err(|e| format!("无法打开素材，请确认文件已写入完成。{e}"))?;
    let media = outputs::inspect(file, &ext).map_err(|e| format!("无法导入素材。{e}"))?;
    let mut id = [0; 16];
    SystemRandom::new()
        .fill(&mut id)
        .map_err(|_| "无法创建素材名称。")?;
    let stem = format!("matr_import_{:032x}", u128::from_be_bytes(id));
    let name = format!("{stem}.{ext}");
    let temp = dir.join(format!(".{stem}.part"));
    let mut output = File::create_new(&temp).map_err(|e| format!("无法创建素材临时文件。{e}"))?;
    let copied = io::copy(&mut media.file.take(media.len), &mut output).and_then(|n| {
        if n != media.len {
            return Err(io::Error::other("素材已改变，请重试。"));
        }
        output.sync_all()
    });
    drop(output);
    if let Err(e) = copied.and_then(|_| publish(&temp, &dir.join(&name))) {
        let _ = fs::remove_file(temp);
        return Err(format!("无法复制素材到作品库。{e}"));
    }
    Ok(name)
}

pub fn import_footage() -> Result<Value, String> {
    let Some(source) = FileDialog::new()
        .set_title("导入图片或视频素材")
        .add_filter("分镜素材", MEDIA)
        .pick_file()
    else {
        return Ok(Value::Null);
    };
    let dir = outputs::directory()?;
    let name = copy_footage(&source, &dir)?;
    outputs::info(&name).inspect_err(|_| {
        let _ = fs::remove_file(dir.join(&name));
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn project_roundtrip_and_limits() {
        let project = json!({"version":1,"story":{"name":"潮汐","shots":[{"file":"@coast"}]}});
        let mut bytes = b"\xef\xbb\xbf".to_vec();
        bytes.extend(storage::encode_document(&project, PROJECT).unwrap());
        assert_eq!(read_project(bytes.as_slice()).unwrap(), project);
        bytes.resize(storage::MAX_DOCUMENT_BYTES, b' ');
        assert!(read_project(bytes.as_slice()).is_ok());
        bytes.push(b' ');
        assert!(read_project(bytes.as_slice()).is_err());
        for invalid in [
            "null",
            "{}",
            r#"{"version":1,"story":{"name":42}}"#,
            r#"{"version":2,"story":{"name":"x"}}"#,
        ] {
            assert!(read_project(invalid.as_bytes()).is_err());
        }
    }

    #[test]
    fn subtitles_keep_utf8_and_line_endings_and_reject_invalid_text() {
        let srt = "1\r\n00:00:00,000 --> 00:00:02,300\r\n海风吹来了。\r\n";
        assert_eq!(
            subtitle_bytes(&json!({"text":srt})).unwrap(),
            srt.as_bytes()
        );
        for invalid in [
            Value::Null,
            json!(" \r\n"),
            json!("a\0b"),
            json!("界".repeat(storage::MAX_DOCUMENT_BYTES / 3 + 1)),
        ] {
            assert!(subtitle_bytes(&json!({"text":invalid})).is_err());
        }
        assert_eq!(
            storage::suggested_filename(
                " 海/岸.matr-story.json ",
                ".matr-story.json",
                "未命名漫剧"
            ),
            "海_岸.matr-story.json"
        );
        assert_eq!(
            storage::suggested_filename("CON.srt", ".srt", "未命名漫剧"),
            "未命名漫剧.srt"
        );
    }

    #[test]
    fn footage_is_validated_copied_and_never_overwritten() {
        let dir = std::env::temp_dir().join(format!("matr-story-test-{}", std::process::id()));
        fs::create_dir(&dir).unwrap();
        let input = dir.join("原画.PNG");
        let png = include_bytes!("assets/coast.png");
        fs::write(&input, &png[..png.len() - 1]).unwrap();
        assert!(copy_footage(&input, &dir).is_err());
        assert_eq!(fs::read_dir(&dir).unwrap().count(), 1);
        fs::write(&input, png).unwrap();
        let a = copy_footage(&input, &dir).unwrap();
        let b = copy_footage(&input, &dir).unwrap();
        assert_ne!(a, b);
        assert!(a.starts_with("matr_import_") && a.ends_with(".png"));
        assert_eq!(fs::read(dir.join(&a)).unwrap(), png);
        assert!(publish(&input, &dir.join(&b)).is_err());
        assert!(input.exists());
        let clip = dir.join("片段.webm");
        fs::write(&clip, png).unwrap();
        assert!(copy_footage(&clip, &dir).is_err());
        fs::write(&clip, include_bytes!("assets/sea.webm")).unwrap();
        let video = copy_footage(&clip, &dir).unwrap();
        assert!(video.ends_with(".webm"));
        for path in [input, clip, dir.join(a), dir.join(b), dir.join(video)] {
            fs::remove_file(path).unwrap();
        }
        fs::remove_dir(dir).unwrap();
    }
}
