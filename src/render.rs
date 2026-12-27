//! A recording can only write to the WebM or MP4 path selected in the native dialog.
//! Keep the previous file intact until the encoder has flushed its last chunk.
use crate::storage;
use base64::{Engine, engine::general_purpose::STANDARD};
use rfd::FileDialog;
use ring::rand::{SecureRandom, SystemRandom};
use serde_json::Value;
use std::{
    fs::{self, File, OpenOptions},
    io::Write,
    path::PathBuf,
    sync::Mutex,
};

const MAX_CHUNK: usize = 256 * 1024;
const MAX_BYTES: u64 = 2 * 1024 * 1024 * 1024;

// The local muxer emits ftyp(isom), one or more mdat boxes, then moov.
// Parse the top-level boundaries as we write. A box header may span IPC chunks,
// and arbitrary encoded media can itself contain the byte sequence "moov".
#[derive(Default, PartialEq)]
enum Mp4Stage {
    #[default]
    Start,
    FileType,
    Media,
    Movie,
}

#[derive(Default)]
struct Mp4 {
    stage: Mp4Stage,
    header: [u8; 12],
    filled: usize,
    remaining: usize,
}

impl Mp4 {
    fn append(&mut self, mut bytes: &[u8]) -> Result<(), String> {
        while !bytes.is_empty() {
            if self.remaining > 0 {
                let n = self.remaining.min(bytes.len());
                self.remaining -= n;
                bytes = &bytes[n..];
                continue;
            }
            let required = if self.stage == Mp4Stage::Start { 12 } else { 8 };
            let n = (required - self.filled).min(bytes.len());
            self.header[self.filled..self.filled + n].copy_from_slice(&bytes[..n]);
            self.filled += n;
            bytes = &bytes[n..];
            if self.filled != required {
                break;
            }
            let size = u32::from_be_bytes(self.header[..4].try_into().unwrap()) as usize;
            if size <= required || size as u64 > MAX_BYTES {
                return Err("MP4 数据块长度无效。".into());
            }
            self.stage = match (&self.stage, &self.header[4..8]) {
                (Mp4Stage::Start, b"ftyp")
                    if &self.header[8..] == b"isom" && size.is_multiple_of(4) =>
                {
                    Mp4Stage::FileType
                }
                (Mp4Stage::FileType | Mp4Stage::Media, b"mdat") => Mp4Stage::Media,
                (Mp4Stage::Media, b"moov") => Mp4Stage::Movie,
                _ => return Err("MP4 文件头或媒体数据顺序无效。".into()),
            };
            self.filled = 0;
            self.remaining = size - required;
        }
        Ok(())
    }

    fn complete(&self) -> bool {
        self.stage == Mp4Stage::Movie && self.filled == 0 && self.remaining == 0
    }
}

struct Recording {
    id: String,
    destination: PathBuf,
    temporary: PathBuf,
    file: Option<File>,
    mp4: Option<Mp4>,
    bytes: u64,
    saved: bool,
}

impl Drop for Recording {
    fn drop(&mut self) {
        if !self.saved {
            drop(self.file.take());
            let _ = fs::remove_file(&self.temporary);
        }
    }
}

impl Recording {
    fn create(destination: PathBuf, extension: &str) -> Result<Self, String> {
        if !destination.is_absolute()
            || !destination
                .extension()
                .is_some_and(|s| s.eq_ignore_ascii_case(extension))
            || destination
                .file_name()
                .is_none_or(|s| s.to_string_lossy().contains(':'))
            || destination.symlink_metadata().is_ok_and(|m| !m.is_file())
        {
            return Err(format!("请选择有效的 .{extension} 文件名。"));
        }
        let mut nonce = [0; 16];
        SystemRandom::new()
            .fill(&mut nonce)
            .map_err(|_| "无法创建导出会话。")?;
        let id = format!("{:032x}", u128::from_le_bytes(nonce));
        let temporary = destination.with_file_name(format!(".matr-render-{id}.tmp"));
        let mut opts = OpenOptions::new();
        opts.create_new(true).write(true);
        #[cfg(windows)]
        {
            use std::os::windows::fs::OpenOptionsExt;
            opts.share_mode(0);
        }
        let file = opts
            .open(&temporary)
            .map_err(|e| format!("无法创建视频临时文件。{e}"))?;
        Ok(Self {
            id,
            destination,
            temporary,
            file: Some(file),
            mp4: (extension == "mp4").then(Mp4::default),
            bytes: 0,
            saved: false,
        })
    }

    fn append(&mut self, payload: &Value) -> Result<(), String> {
        if payload["offset"].as_u64() != Some(self.bytes) {
            return Err("视频片段顺序错误，请重新导出。".into());
        }
        let data = payload["data"]
            .as_str()
            .filter(|s| !s.is_empty() && s.len() <= MAX_CHUNK.div_ceil(3) * 4)
            .ok_or("视频片段大小无效。")?;
        let chunk = STANDARD.decode(data).map_err(|_| "视频片段编码无效。")?;
        if chunk.len() > MAX_CHUNK || self.bytes + chunk.len() as u64 > MAX_BYTES {
            return Err("视频片段过大或导出文件超过 2 GiB，请分段导出。".into());
        }
        if let Some(mp4) = &mut self.mp4 {
            mp4.append(&chunk)?;
        } else if self.bytes == 0
            && (!chunk.starts_with(&[0x1a, 0x45, 0xdf, 0xa3])
                || !chunk[..chunk.len().min(128)]
                    .windows(4)
                    .any(|w| w == b"webm"))
        {
            return Err("未检测到 WebM 视频文件头。".into());
        }
        self.file
            .as_mut()
            .unwrap()
            .write_all(&chunk)
            .map_err(|e| format!("无法写入视频。{e}"))?;
        self.bytes += chunk.len() as u64;
        Ok(())
    }

    fn finish(&mut self, payload: &Value) -> Result<(), String> {
        if self.bytes < 128
            || payload["bytes"].as_u64() != Some(self.bytes)
            || self.mp4.as_ref().is_some_and(|mp4| !mp4.complete())
        {
            return Err("视频编码不完整，请重新导出。".into());
        }
        let file = self.file.take().unwrap();
        file.sync_all().map_err(|e| format!("无法保存视频。{e}"))?;
        drop(file);
        fs::rename(&self.temporary, &self.destination).map_err(|e| format!("无法保存视频。{e}"))?;
        self.saved = true;
        Ok(())
    }
}

enum State {
    Idle,
    Choosing,
    Writing(Recording),
    Closed,
}
static STATE: Mutex<State> = Mutex::new(State::Idle);

fn dispatch(
    state: &Mutex<State>,
    payload: &Value,
    select: impl FnOnce(&'static str) -> Option<PathBuf>,
) -> Result<Value, String> {
    let lock = || state.lock().unwrap_or_else(|e| e.into_inner());
    let mut current = lock();
    let op = payload["op"].as_str().ok_or("缺少视频导出操作。")?;
    if op == "begin" {
        if !matches!(*current, State::Idle) {
            return Err("已有视频正在导出。".into());
        }
        let extension = match payload.get("format") {
            None => "webm",
            Some(Value::String(s)) if s == "webm" => "webm",
            Some(Value::String(s)) if s == "mp4" => "mp4",
            _ => return Err("请选择 WebM 或 MP4 视频格式。".into()),
        };
        *current = State::Choosing;
        // A window close must not block on a pending file dialog.
        drop(current);
        let destination = select(extension);
        current = lock();
        if !matches!(*current, State::Choosing) {
            return Ok(Value::Null);
        }
        *current = State::Idle;
        let Some(path) = destination else {
            return Ok(Value::Null);
        };
        let recording = Recording::create(path, extension)?;
        let id = recording.id.clone();
        *current = State::Writing(recording);
        return Ok(Value::String(id));
    }
    // The renderer also cancels in its error handler after an append failed.
    if op == "cancel" && matches!(*current, State::Idle) {
        return Ok(Value::Bool(true));
    }
    let State::Writing(recording) = &mut *current else {
        return Err("视频导出会话已结束。".into());
    };
    if payload["session"].as_str() != Some(recording.id.as_str()) {
        return Err("无效的视频导出会话。".into());
    }
    let result = match op {
        "write" => recording.append(payload),
        "finish" => recording.finish(payload),
        "cancel" => Ok(()),
        _ => Err("未知的视频导出操作。".into()),
    };
    if op != "write" || result.is_err() {
        *current = State::Idle;
    }
    result.map(|()| Value::Bool(true))
}

pub(crate) fn handle(payload: &Value) -> Result<Value, String> {
    dispatch(&STATE, payload, |extension| {
        let name = payload["name"].as_str().unwrap_or_default();
        let (title, label) = if extension == "mp4" {
            ("导出有声 MP4", "MP4 视频")
        } else {
            ("导出漫剧视频", "WebM 视频")
        };
        FileDialog::new()
            .set_title(title)
            .add_filter(label, &[extension])
            .set_file_name(storage::suggested_filename(
                name,
                &format!(".{extension}"),
                "未命名漫剧",
            ))
            .save_file()
    })
}

pub(crate) fn cleanup() {
    *STATE.lock().unwrap_or_else(|e| e.into_inner()) = State::Closed;
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    use std::time::{SystemTime, UNIX_EPOCH};

    const VIDEO: &[u8] = include_bytes!("assets/sea.webm");

    fn folder() -> PathBuf {
        let stamp = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let dir = std::env::temp_dir().join(format!("matr-render-{}-{stamp}", std::process::id()));
        fs::create_dir(&dir).unwrap();
        dir
    }

    fn mp4_box(kind: &[u8; 4], data: &[u8]) -> Vec<u8> {
        let len = ((data.len() + 8) as u32).to_be_bytes();
        [len.as_slice(), kind, data].concat()
    }

    #[test]
    fn mp4_boxes_cross_chunk_boundaries_and_preserve_the_output_bytes() {
        let header = mp4_box(b"ftyp", b"isom\0\0\0\0isomiso2avc1mp41");
        let video = [
            header.clone(),
            mp4_box(b"mdat", &vec![1; 200 * 1024]),
            mp4_box(b"mdat", b"second media packet"),
            mp4_box(b"moov", &mp4_box(b"mvhd", &[0; 100])),
        ]
        .concat();
        let mut parser = Mp4::default();
        for byte in &video {
            parser.append(std::slice::from_ref(byte)).unwrap();
        }
        assert!(parser.complete());
        let dir = folder();
        let path = dir.join("故事.MP4");
        let state = Mutex::new(State::Idle);
        let begin = json!({"op":"begin","format":"mp4"});
        let send = |payload: &Value| {
            dispatch(&state, payload, |ext| {
                assert_eq!(ext, "mp4");
                Some(path.clone())
            })
        };
        for first in [header.len(), 192 * 1024] {
            fs::write(&path, b"previous").unwrap();
            let session = send(&begin).unwrap();
            for (offset, data) in [(0, &video[..first]), (first, &video[first..])] {
                send(&json!({"op":"write","session":session,"offset":offset,"data":STANDARD.encode(data)})).unwrap();
            }
            assert_eq!(fs::read(&path).unwrap(), b"previous");
            send(&json!({"op":"finish","session":session,"bytes":video.len()})).unwrap();
            assert_eq!(fs::read(&path).unwrap(), video);
        }
        fs::remove_file(path).unwrap();
        fs::remove_dir(dir).unwrap();
    }

    #[test]
    fn mp4_rejects_incomplete_or_spoofed_boxes_before_replacing_anything() {
        let dir = folder();
        let path = dir.join("movie.mp4");
        fs::write(&path, b"previous").unwrap();
        let state = Mutex::new(State::Idle);
        let send = |payload: Value| dispatch(&state, &payload, |_| Some(path.clone()));
        let begin = json!({"op":"begin","format":"mp4"});
        for format in [
            json!("avi"),
            json!(null),
            json!(1),
            json!("../../movie.mp4"),
        ] {
            assert!(
                dispatch(&state, &json!({"op":"begin","format":format}), |_| panic!(
                    "invalid format opened dialog"
                ))
                .is_err()
            );
        }
        assert!(send(json!({"op":"begin","format":"webm"})).is_err());
        assert!(dispatch(&state, &begin, |_| Some(dir.join("movie.webm"))).is_err());
        let header = mp4_box(b"ftyp", b"isom\0\0\0\0isom");
        let movie = mp4_box(b"moov", &mp4_box(b"mvhd", &[0; 128]));
        let media = mp4_box(b"mdat", &movie);
        for bytes in [
            header.clone(),
            [header.as_slice(), &media].concat(),
            [header.as_slice(), &movie].concat(),
            [header.as_slice(), &media, &movie[..movie.len() - 1]].concat(),
            [header.as_slice(), &media, &movie, b"trailer"].concat(),
            [header.as_slice(), &media, &movie, &movie].concat(),
            [header.as_slice(), &media, b"\0\0\0\x08moov"].concat(),
            [header.as_slice(), b"\0\0\0\0mdat", &movie].concat(),
            [header.as_slice(), b"\xff\xff\xff\xffmdat", &movie].concat(),
            VIDEO[..256].to_vec(),
        ] {
            let session = send(begin.clone()).unwrap();
            let write = send(
                json!({"op":"write","session":session,"offset":0,"data":STANDARD.encode(&bytes)}),
            );
            if write.is_ok() {
                assert!(
                    send(json!({"op":"finish","session":session,"bytes":bytes.len()})).is_err()
                );
            }
            assert_eq!(fs::read(&path).unwrap(), b"previous");
            assert_eq!(fs::read_dir(&dir).unwrap().count(), 1);
        }
        fs::remove_file(path).unwrap();
        fs::remove_dir(dir).unwrap();
    }

    #[test]
    fn saves_only_to_dialog_target_after_all_chunks_arrive() {
        let dir = folder();
        let path = dir.join("海风.webm");
        fs::write(&path, b"old").unwrap();
        let state = Mutex::new(State::Idle);
        let select = |_| Some(path.clone());
        let begin = json!({"op":"begin","path":dir.join("ignored.webm")});
        assert_eq!(dispatch(&state, &begin, |_| None).unwrap(), Value::Null);
        assert!(dispatch(&state, &begin, |_| Some(dir.join("other.txt"))).is_err());
        let id = dispatch(&state, &begin, select).unwrap();
        assert!(dispatch(&state, &begin, |_| panic!("second dialog")).is_err());
        assert!(dispatch(&state, &json!({"op":"cancel","session":"other"}), select).is_err());
        let mut offset = 0;
        for chunk in VIDEO.chunks(MAX_CHUNK) {
            let write =
                json!({"op":"write","session":id,"offset":offset,"data":STANDARD.encode(chunk)});
            dispatch(&state, &write, select).unwrap();
            offset += chunk.len();
        }
        assert_eq!(fs::read(&path).unwrap(), b"old");
        dispatch(
            &state,
            &json!({"op":"finish","session":id,"bytes":offset}),
            select,
        )
        .unwrap();
        assert_eq!(fs::read(&path).unwrap(), VIDEO);
        fs::remove_file(path).unwrap();
        fs::remove_dir(dir).unwrap();
    }

    #[test]
    fn errors_or_cancellation_discard_only_the_temporary_file() {
        let dir = folder();
        let path = dir.join("movie.webm");
        fs::write(&path, b"old").unwrap();
        let state = Mutex::new(State::Idle);
        let send = |payload: Value| dispatch(&state, &payload, |_| Some(path.clone()));
        let first = STANDARD.encode(&VIDEO[..128]);
        for mut payload in [
            json!({"op":"write","offset":0,"data":"!"}),
            json!({"op":"write","offset":0,"data":STANDARD.encode([0;128])}),
            json!({"op":"write","offset":1,"data":first}),
            json!({"op":"write","offset":0,"data":STANDARD.encode(vec![0;MAX_CHUNK+1])}),
            json!({"op":"finish","bytes":0}),
            json!({"op":"finish","bytes":129}),
            json!({"op":"cancel"}),
        ] {
            let id = send(json!({"op":"begin"})).unwrap();
            if payload["bytes"] == 129 || payload["op"] == "cancel" {
                send(json!({"op":"write","session":id,"offset":0,"data":first})).unwrap();
            }
            let cancel = payload["op"] == "cancel";
            payload["session"] = id.clone();
            assert_eq!(send(payload).is_ok(), cancel);
            assert_eq!(send(json!({"op":"cancel","session":id})).unwrap(), true);
            assert_eq!(fs::read_dir(&dir).unwrap().count(), 1);
            assert_eq!(fs::read(&path).unwrap(), b"old");
        }
        let mut recording = Recording::create(path.clone(), "webm").unwrap();
        recording.bytes = MAX_BYTES;
        assert!(
            recording
                .append(&json!({"offset":MAX_BYTES,"data":first}))
                .is_err()
        );
        drop(recording);
        fs::remove_file(path).unwrap();
        fs::remove_dir(dir).unwrap();
    }

    #[test]
    fn closing_while_choosing_does_not_create_a_file() {
        let dir = folder();
        let state = Mutex::new(State::Idle);
        let result = dispatch(&state, &json!({"op":"begin"}), |_| {
            *state.try_lock().unwrap() = State::Closed;
            Some(dir.join("late.webm"))
        });
        assert_eq!(result.unwrap(), Value::Null);
        fs::remove_dir(dir).unwrap();
    }
}
