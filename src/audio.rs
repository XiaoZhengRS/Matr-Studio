//! Import only user-selected audio and serve it by a generated local identifier.
use crate::outputs;
use rfd::FileDialog;
use ring::rand::{SecureRandom, SystemRandom};
use serde_json::{Value, json};
use std::{
    env,
    fs::{self, File, OpenOptions},
    io::{self, Read, Seek, SeekFrom},
    os::windows::fs::{MetadataExt, OpenOptionsExt},
    path::{Path, PathBuf},
};
use windows_sys::Win32::Storage::FileSystem::{
    FILE_ATTRIBUTE_REPARSE_POINT, FILE_FLAG_OPEN_REPARSE_POINT, FILE_SHARE_READ,
};

const FORMATS: &[&str] = &["wav", "mp3", "m4a", "ogg", "flac"];
const LIMIT: u64 = 64 * 1024 * 1024;

fn directory() -> io::Result<PathBuf> {
    let mut path = env::var_os("LOCALAPPDATA")
        .map(PathBuf::from)
        .filter(|p| p.is_absolute())
        .ok_or_else(|| io::Error::other("找不到本地应用数据目录。"))?;
    for child in ["Matr Studio", "audio"] {
        path.push(child);
        if let Err(err) = fs::create_dir(&path)
            && err.kind() != io::ErrorKind::AlreadyExists
        {
            return Err(err);
        }
        let meta = path.symlink_metadata()?;
        if !meta.is_dir() || meta.file_attributes() & FILE_ATTRIBUTE_REPARSE_POINT != 0 {
            return Err(io::Error::other("音频目录不能是链接。"));
        }
    }
    Ok(path)
}

fn extension(name: &str) -> Option<&str> {
    let (id, ext) = name.strip_prefix("matr_audio_")?.split_once('.')?;
    (id.len() == 32
        && id
            .bytes()
            .all(|b| b.is_ascii_digit() || matches!(b, b'a'..=b'f'))
        && FORMATS.contains(&ext))
    .then_some(ext)
}

fn invalid() -> io::Error {
    io::Error::new(io::ErrorKind::InvalidData, "音频格式无效或文件不完整。")
}

fn wav(file: &mut File, head: &[u8], len: u64) -> io::Result<bool> {
    let size = |b: &[u8]| u64::from(u32::from_le_bytes(b.try_into().unwrap()));
    let end = size(&head[4..8]) + 8;
    if !head.starts_with(b"RIFF") || &head[8..12] != b"WAVE" || end > len {
        return Ok(false);
    }
    // Metadata can precede either required chunk. Bound work on malformed files.
    let mut pos = 12;
    let mut format = false;
    let mut chunk = [0; 8];
    for _ in 0..256 {
        if pos + 8 > end {
            break;
        }
        file.seek(SeekFrom::Start(pos))?;
        file.read_exact(&mut chunk)?;
        let n = size(&chunk[4..]);
        if pos + 8 + n > end {
            return Ok(false);
        }
        match &chunk[..4] {
            b"fmt " => format = n >= 16,
            b"data" => return Ok(format && n > 0),
            _ => {}
        }
        pos += 8 + n + (n % 2);
    }
    Ok(false)
}

// Skip an optional ID3v2 tag, then check for an MPEG Layer III frame.
fn mp3(file: &mut File, head: &[u8], len: u64) -> io::Result<bool> {
    let mut frame = [0; 3];
    if head.starts_with(b"ID3") {
        if !(2..=4).contains(&head[3]) || head[6..10].iter().any(|b| *b >= 128) {
            return Ok(false);
        }
        let tag = head[6..10]
            .iter()
            .fold(0u64, |n, b| (n << 7) + u64::from(*b));
        let offset = tag
            + if head[3] == 4 && head[5] & 16 != 0 {
                20
            } else {
                10
            };
        if offset + 24 > len {
            return Ok(false);
        }
        file.seek(SeekFrom::Start(offset))?;
        file.read_exact(&mut frame)?;
    } else {
        frame.copy_from_slice(&head[..3]);
    }
    Ok(frame[0] == 0xff
        && frame[1] & 0xe6 == 0xe2
        && frame[1] & 0x18 != 0x08
        && frame[2] & 0xf0 != 0xf0
        && frame[2] & 0x0c != 0x0c)
}

// Validate the container on import and on every subsequent read. Decoding and
// codec support are checked by Web Audio before playback or export.
fn inspect(path: &Path, ext: &str) -> io::Result<(File, &'static str, u64)> {
    let mut file = OpenOptions::new()
        .read(true)
        .share_mode(FILE_SHARE_READ)
        .custom_flags(FILE_FLAG_OPEN_REPARSE_POINT)
        .open(path)?;
    let meta = file.metadata()?;
    if !meta.is_file()
        || meta.file_attributes() & FILE_ATTRIBUTE_REPARSE_POINT != 0
        || !outputs::single_link(&file)
        || meta.len() < 24
    {
        return Err(invalid());
    }
    let len = meta.len();
    if len > LIMIT {
        return Err(io::Error::other("单个音频文件不能超过 64 MiB。"));
    }
    let mut buf = [0; 320];
    let head = &mut buf[..len.min(320) as usize];
    file.read_exact(head)?;
    let mime = match ext {
        "wav" if wav(&mut file, head, len)? => "audio/wav",
        "mp3" if mp3(&mut file, head, len)? => "audio/mpeg",
        "m4a"
            if &head[4..8] == b"ftyp"
                && (16..len).contains(&u64::from(u32::from_be_bytes(
                    head[0..4].try_into().unwrap(),
                )))
                && matches!(
                    &head[8..12],
                    b"M4A " | b"M4B " | b"isom" | b"iso2" | b"mp41" | b"mp42"
                ) =>
        {
            "audio/mp4"
        }
        "ogg"
            if head.starts_with(b"OggS\0") && head.len() >= 28 && head[26] != 0 && {
                let packet = head.get(27 + usize::from(head[26])..).unwrap_or_default();
                packet.starts_with(b"OpusHead")
                    || packet.starts_with(b"\x01vorbis")
                    || packet.starts_with(b"\x7fFLAC")
            } =>
        {
            "audio/ogg"
        }
        "flac"
            if len > 42
                && head.starts_with(b"fLaC")
                && head[4] & 0x7f == 0
                && head[5..8] == [0, 0, 34] =>
        {
            "audio/flac"
        }
        _ => return Err(invalid()),
    };
    file.rewind()?;
    Ok((file, mime, len))
}

pub(crate) fn open(name: &str) -> io::Result<(File, &'static str, u64)> {
    let ext = extension(name).ok_or_else(invalid)?;
    inspect(&directory()?.join(name), ext)
}

fn copy_audio(source: &Path, dir: &Path) -> io::Result<Value> {
    let name = source.file_name().ok_or_else(invalid)?.to_string_lossy();
    let ext = source
        .extension()
        .and_then(|s| s.to_str())
        .unwrap_or_default()
        .to_ascii_lowercase();
    if name.contains(':') || !FORMATS.contains(&ext.as_str()) {
        return Err(io::Error::other("请选择 WAV、MP3、M4A、OGG 或 FLAC 文件。"));
    }
    let (file, _, len) = inspect(source, &ext)?;
    let mut id = [0; 16];
    SystemRandom::new()
        .fill(&mut id)
        .map_err(|_| io::Error::other("无法创建音频名称。"))?;
    let key = format!("matr_audio_{:032x}.{ext}", u128::from_be_bytes(id));
    let path = dir.join(&key);
    // Never overwrite existing files. Exclusive access prevents reading a
    // partial copy, and the new identifier is returned only once synced.
    let mut dest = OpenOptions::new()
        .create_new(true)
        .write(true)
        .share_mode(0)
        .open(&path)?;
    let copied = io::copy(&mut file.take(len), &mut dest).and_then(|written| {
        if written != len {
            return Err(invalid());
        }
        dest.sync_all()
    });
    drop(dest);
    if let Err(err) = copied {
        let _ = fs::remove_file(path);
        return Err(err);
    }
    Ok(json!({"name": name, "file": key}))
}

pub fn import(_payload: &Value) -> Result<Value, String> {
    let Some(source) = FileDialog::new()
        .set_title("导入配音或音乐")
        .add_filter("音频文件", FORMATS)
        .pick_file()
    else {
        return Ok(Value::Null);
    };
    directory()
        .and_then(|dir| copy_audio(&source, &dir))
        .map_err(|e| format!("无法导入音频。{e}"))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{SystemTime, UNIX_EPOCH};

    const WAV: &[u8] = b"RIFF\x28\0\0\0WAVEfmt \x10\0\0\0\x01\0\x01\0\x40\x1f\0\0\
        \x80\x3e\0\0\x02\0\x10\0data\x04\0\0\0\0\0\0\0";

    fn folder() -> PathBuf {
        let stamp = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let dir = env::temp_dir().join(format!("matr-audio-{}-{stamp}", std::process::id()));
        fs::create_dir(&dir).unwrap();
        dir
    }

    #[test]
    fn only_generated_audio_identifiers_are_allowed() {
        let stem = "matr_audio_0123456789abcdef0123456789abcdef";
        for &ext in FORMATS {
            assert_eq!(extension(&format!("{stem}.{ext}")), Some(ext));
        }
        for name in [
            format!("../{stem}.wav"),
            format!("{stem}a.wav"),
            format!("{stem}.MP3"),
            format!("{stem}.mp3.wav"),
            format!("{stem}.webm"),
            format!("{stem}:.ogg"),
            format!("{stem}%2f.wav"),
            format!("{stem}.wav\n"),
            format!("{}.wav", &stem[1..]),
            format!("{}.ogg", &stem[..stem.len() - 1]),
            format!("{}.wav", stem.replace('a', "A")),
            format!("{}.wav", stem.replace('f', "g")),
        ] {
            assert!(extension(&name).is_none(), "{name}");
        }
    }

    #[test]
    fn copy_retains_source_and_rechecks_format_size_and_links() {
        let dir = folder();
        let input = dir.join("海边.WAV");
        fs::write(&input, WAV).unwrap();
        let first = copy_audio(&input, &dir).unwrap();
        let second = copy_audio(&input, &dir).unwrap();
        assert_eq!(first["name"], "海边.WAV");
        assert_ne!(first["file"], second["file"]);
        let key = first["file"].as_str().unwrap();
        assert_eq!(extension(key), Some("wav"));
        let dest = dir.join(key);
        assert_eq!(fs::read(&dest).unwrap(), WAV);
        let link = dir.join("link.wav");
        fs::hard_link(&dest, &link).unwrap();
        assert!(inspect(&dest, "wav").is_err());
        assert!(copy_audio(&link, &dir).is_err());
        fs::remove_file(link).unwrap();
        assert_eq!(inspect(&dest, "wav").unwrap().1, "audio/wav");
        fs::write(&dest, &WAV[..WAV.len() - 1]).unwrap();
        assert!(inspect(&dest, "wav").is_err());
        fs::write(&dest, b"<html>not a waveform audio file</html>").unwrap();
        assert!(copy_audio(&dest, &dir).is_err());
        fs::write(&dest, WAV).unwrap();
        let resize = |len| {
            OpenOptions::new()
                .write(true)
                .open(&dest)
                .unwrap()
                .set_len(len)
                .unwrap()
        };
        resize(LIMIT);
        assert_eq!(inspect(&dest, "wav").unwrap().2, LIMIT);
        resize(LIMIT + 1);
        assert!(copy_audio(&dest, &dir).is_err());
        assert_eq!(fs::read(&input).unwrap(), WAV);
        assert_eq!(fs::read_dir(&dir).unwrap().count(), 3);
        for path in [input, dest, dir.join(second["file"].as_str().unwrap())] {
            fs::remove_file(path).unwrap();
        }
        fs::remove_dir(dir).unwrap();
    }

    #[test]
    fn compressed_signatures_do_not_interchange() {
        let dir = folder();
        let input = dir.join("header");
        for (ext, start) in [
            ("mp3", &b"\xff\xfb\x90"[..]),
            ("mp3", b"ID3\x04\0\0\0\0\0\x02\0\0\xff\xfb\x90"),
            ("m4a", b"\0\0\0\x18ftypM4A "),
            (
                "ogg",
                b"OggS\0\x02\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\0\x01\x13OpusHead",
            ),
            ("flac", b"fLaC\x80\0\0\x22"),
        ] {
            fs::write(&input, [start, &[0; 64]].concat()).unwrap();
            for &candidate in FORMATS {
                assert_eq!(
                    inspect(&input, candidate).is_ok(),
                    ext == candidate,
                    "{ext} as {candidate}"
                );
            }
        }
        fs::remove_file(input).unwrap();
        fs::remove_dir(dir).unwrap();
    }
}
