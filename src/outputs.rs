//! Only expose generated media names. Neither the renderer nor an imported
//! workflow can supply a filesystem path to the preview or export commands.
use rfd::FileDialog;
use serde_json::{Value, json};
use std::{
    env,
    fs::{self, File, Metadata, OpenOptions},
    io::{self, Read, Seek, SeekFrom},
    path::{Path, PathBuf},
    process::Command,
    time::UNIX_EPOCH,
};

fn linked(meta: &Metadata) -> bool {
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        // Also reject NTFS junctions and other reparse points.
        if meta.file_attributes() & 0x400 != 0 {
            return true;
        }
    }
    meta.file_type().is_symlink()
}

fn make_dir(path: &Path) -> io::Result<()> {
    if let Err(e) = fs::create_dir(path)
        && e.kind() != io::ErrorKind::AlreadyExists
    {
        return Err(e);
    }
    let meta = path.symlink_metadata()?;
    if !meta.is_dir() || linked(&meta) {
        return Err(io::Error::other("请选择普通本地目录。"));
    }
    Ok(())
}

pub fn directory() -> Result<PathBuf, String> {
    let base = env::var_os("LOCALAPPDATA")
        .map(PathBuf::from)
        .filter(|p| p.is_absolute())
        .ok_or("找不到本地应用数据目录。")?;
    let app = base.join("Matr Studio");
    let path = app.join("outputs");
    make_dir(&app)
        .and_then(|_| make_dir(&path))
        .map_err(|e| format!("无法打开作品文件夹。{e}"))?;
    Ok(path)
}

fn extension(name: &str) -> Option<&str> {
    let (stem, extension) = name.strip_prefix("matr_")?.split_once('.')?;
    if stem.is_empty()
        || name.len() > 255
        || !stem
            .bytes()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, b'_' | b'-'))
    {
        return None;
    }
    match extension {
        "png" | "jpg" | "jpeg" | "webp" | "webm" | "mp4" => Some(extension),
        _ => None,
    }
}

// std::os::windows::fs::MetadataExt::number_of_links is still unstable.
#[cfg(windows)]
pub(crate) fn single_link(file: &File) -> bool {
    use std::{ffi::c_void, os::windows::io::AsRawHandle};
    #[repr(C)]
    #[derive(Default)]
    struct FileInformation {
        attributes: u32,
        times: [[u32; 2]; 3],
        volume: u32,
        length: [u32; 2],
        links: u32,
        index: [u32; 2],
    }
    #[link(name = "kernel32")]
    unsafe extern "system" {
        fn GetFileInformationByHandle(handle: *mut c_void, result: *mut FileInformation) -> i32;
    }
    let mut result = FileInformation::default();
    // SAFETY: the borrowed File stays open for the call and result is the
    // Windows BY_HANDLE_FILE_INFORMATION layout (DWORD fields and FILETIMEs).
    let ok = unsafe { GetFileInformationByHandle(file.as_raw_handle(), &mut result) };
    ok != 0 && result.links == 1
}

#[cfg(unix)]
pub(crate) fn single_link(file: &File) -> bool {
    use std::os::unix::fs::MetadataExt;
    file.metadata().is_ok_and(|meta| meta.nlink() == 1)
}

pub(crate) struct Media {
    pub file: File,
    pub mime: &'static str,
    pub len: u64,
    time: u64,
    size: Option<(u32, u32)>,
}

impl Media {
    fn describe(&self, name: &str) -> Value {
        let mut value = json!({
            "file": name,
            "mode": if self.mime.starts_with("image/") {"image"} else {"video"},
            "url": format!("/outputs/{name}"),
            "bytes": self.len,
            "time": self.time,
        });
        if let Some((w, h)) = self.size {
            value["width"] = w.into();
            value["height"] = h.into();
        }
        value
    }
}

fn open_in(dir: &Path, name: &str) -> io::Result<Media> {
    let invalid = || io::Error::new(io::ErrorKind::InvalidData, "作品文件无效或未写入完成。");
    let ext = extension(name).ok_or_else(invalid)?;
    let path = dir.join(name);
    let meta = path.symlink_metadata()?;
    if !meta.is_file() || linked(&meta) {
        return Err(invalid());
    }
    let mut opts = OpenOptions::new();
    opts.read(true);
    #[cfg(windows)]
    {
        use std::os::windows::fs::OpenOptionsExt;
        opts.custom_flags(0x0020_0000); // FILE_FLAG_OPEN_REPARSE_POINT
    }
    inspect(opts.open(path)?, ext)
}

// Shared by the output library and a file explicitly selected in the native importer.
pub(crate) fn inspect(mut file: File, ext: &str) -> io::Result<Media> {
    let invalid = || io::Error::new(io::ErrorKind::InvalidData, "作品文件无效或未写入完成。");
    let meta = file.metadata()?;
    let len = meta.len();
    if !meta.is_file() || linked(&meta) || !single_link(&file) || len < 24 {
        return Err(invalid());
    }
    // Check the container signature without decoding the whole image/video.
    let mut head = [0_u8; 128];
    file.read_exact(&mut head[..len.min(128) as usize])?;
    let mut size = None;
    let mime = match ext {
        "png" if head.starts_with(b"\x89PNG\r\n\x1a\n\0\0\0\rIHDR") => {
            let width = u32::from_be_bytes(head[16..20].try_into().unwrap());
            let height = u32::from_be_bytes(head[20..24].try_into().unwrap());
            let mut end = [0; 12];
            file.seek(SeekFrom::End(-12))?;
            file.read_exact(&mut end)?;
            if width == 0 || height == 0 || &end != b"\0\0\0\0IEND\xaeB\x60\x82" {
                return Err(invalid());
            }
            size = Some((width, height));
            "image/png"
        }
        "jpg" | "jpeg" if head.starts_with(&[0xff, 0xd8, 0xff]) => {
            file.seek(SeekFrom::End(-2))?;
            let mut end = [0; 2];
            file.read_exact(&mut end)?;
            if end != [0xff, 0xd9] {
                return Err(invalid());
            }
            "image/jpeg"
        }
        "webp"
            if head.starts_with(b"RIFF")
                && &head[8..15] == b"WEBPVP8"
                && u64::from(u32::from_le_bytes(head[4..8].try_into().unwrap())) + 8 == len =>
        {
            "image/webp"
        }
        "webm"
            if head.starts_with(&[0x1a, 0x45, 0xdf, 0xa3])
                && head.windows(4).any(|s| s == b"webm") =>
        {
            "video/webm"
        }
        "mp4"
            if &head[4..8] == b"ftyp"
                && matches!(
                    &head[8..12],
                    b"isom"
                        | b"mp41"
                        | b"mp42"
                        | b"avc1"
                        | b"M4V "
                        | b"iso2"
                        | b"iso5"
                        | b"iso6"
                        | b"iso8"
                ) =>
        {
            "video/mp4"
        }
        _ => return Err(invalid()),
    };
    file.rewind()?;
    let time = meta
        .modified()
        .unwrap_or(UNIX_EPOCH)
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_millis() as u64;
    Ok(Media {
        file,
        mime,
        len,
        time,
        size,
    })
}

pub(crate) fn open(name: &str) -> Result<Media, String> {
    open_in(&directory()?, name).map_err(|_| "找不到作品，或文件格式不受支持。".into())
}

pub fn info(file: &str) -> Result<Value, String> {
    Ok(open(file)?.describe(file))
}

pub fn list() -> Result<Value, String> {
    let dir = directory()?;
    let entries = fs::read_dir(&dir).map_err(|e| format!("无法列出作品。{e}"))?;
    let mut items = Vec::new();
    for entry in entries.flatten() {
        if let Some(name) = entry.file_name().to_str()
            && let Ok(item) = open_in(&dir, name)
        {
            items.push(item.describe(name));
        }
    }
    items.sort_by_key(|item| std::cmp::Reverse(item["time"].as_u64()));
    Ok(Value::Array(items))
}

pub fn export(file: &str) -> Result<bool, String> {
    let mut source = open(file)?;
    let ext = extension(file).ok_or("作品文件名无效。")?;
    let Some(destination) = FileDialog::new()
        .set_title("另存作品")
        .add_filter(ext, &[ext])
        .set_file_name(file)
        .save_file()
    else {
        return Ok(false);
    };
    let folder = destination.parent().ok_or("请选择有效的保存目录。")?;
    // Stream to a sibling file and only replace the chosen path after a successful copy.
    let temporary = folder.join(format!(".matr-export-{}-{file}.tmp", std::process::id()));
    let mut output = File::create_new(&temporary).map_err(|e| format!("无法创建临时文件。{e}"))?;
    let copied = io::copy(&mut source.file, &mut output).and_then(|n| {
        if n != source.len {
            return Err(io::Error::other("源文件已改变，请重试。"));
        }
        output.sync_all()
    });
    drop(output);
    let saved = copied.and_then(|_| fs::rename(&temporary, &destination));
    if let Err(e) = saved {
        let _ = fs::remove_file(temporary);
        return Err(format!("无法保存作品。{e}"));
    }
    Ok(true)
}

pub fn reveal() -> Result<(), String> {
    let windows = env::var_os("SystemRoot")
        .map(PathBuf::from)
        .filter(|p| p.is_absolute())
        .ok_or("无法定位 Windows 资源管理器。")?;
    Command::new(windows.join("explorer.exe"))
        .arg(directory()?)
        .spawn()
        .map_err(|e| format!("无法打开作品文件夹。{e}"))?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn flat_output_names_only() {
        for name in [
            "../matr_1.png",
            "matr_../1.png",
            "matr_a\\b.png",
            "matr_a:foo.png",
            "matr_a%2fb.png",
            "CON",
            "matr_.png",
            "matr_a.svg",
            "matr_a.exe.png",
            "matr_a.png.",
            "x.png",
        ] {
            assert!(extension(name).is_none(), "{name}");
        }
        assert_eq!(extension("matr_8b-a_00001_.png"), Some("png"));
    }

    #[test]
    fn inspect_media_and_deny_links() {
        let dir = env::temp_dir().join(format!(
            "matr-outputs-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        fs::create_dir(&dir).unwrap();
        let name = "matr_test.png";
        let path = dir.join(name);
        fs::write(&path, b"<html>not a PNG file, despite the name</html>").unwrap();
        assert!(open_in(&dir, name).is_err());
        fs::write(&path, include_bytes!("assets/coast.png")).unwrap();
        let details = open_in(&dir, name).unwrap().describe(name);
        assert_eq!(details["url"], "/outputs/matr_test.png");
        assert_eq!(details["width"], 1122);
        assert_eq!(details["height"], 1402);
        let hard = dir.join("matr_link.png");
        fs::hard_link(&path, &hard).unwrap();
        assert!(open_in(&dir, "matr_link.png").is_err());
        fs::remove_file(hard).unwrap();
        fs::remove_file(path).unwrap();
        let video = dir.join("matr_clip.webm");
        fs::write(&video, include_bytes!("assets/sea.webm")).unwrap();
        assert_eq!(open_in(&dir, "matr_clip.webm").unwrap().mime, "video/webm");
        fs::remove_file(video).unwrap();
        fs::remove_dir(dir).unwrap();
    }
}
