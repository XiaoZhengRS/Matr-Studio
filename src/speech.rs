//! Offline, in-memory dialogue synthesis on the native IPC worker thread.
use base64::{Engine, engine::general_purpose::STANDARD};
use serde_json::{Value, json};
use std::{
    sync::mpsc,
    time::{Duration, Instant},
};
use windows::{
    Media::SpeechSynthesis::{
        SpeechAppendedSilence, SpeechSynthesisStream, SpeechSynthesizer, VoiceInformation,
    },
    Storage::Streams::DataReader,
    core::{Error, HSTRING, RuntimeType},
};
use windows_future::{AsyncOperationCompletedHandler, IAsyncOperation};

const MAX_WAV: u64 = 12 * 1024 * 1024;

fn failure(e: Error) -> String {
    format!("Windows 配音失败，请检查本机语音包。{e}")
}

// The callback owns only a sender, so it can safely run after cancellation.
fn wait<T: RuntimeType + 'static>(
    operation: IAsyncOperation<T>,
    deadline: Instant,
) -> Result<T, String> {
    let (tx, rx) = mpsc::channel();
    operation
        .SetCompleted(&AsyncOperationCompletedHandler::new(move |_, _| {
            let _ = tx.send(());
            Ok(())
        }))
        .map_err(failure)?;
    if rx
        .recv_timeout(deadline.saturating_duration_since(Instant::now()))
        .is_err()
    {
        let _ = operation.Cancel();
        return Err("合成配音超时，请缩短台词或更换音色。".into());
    }
    let result = operation.GetResults().map_err(failure);
    let _ = operation.Close();
    result
}

struct Voice {
    info: VoiceInformation,
    id: String,
    name: String,
    language: String,
}

// windows-core handles MTA activation. Its WinRT factory cache outlives each IPC
// worker, so do not tear down the process MTA after enumerating the voices.
fn installed() -> windows::core::Result<Vec<Voice>> {
    let list = SpeechSynthesizer::AllVoices()?;
    (0..list.Size()?)
        .map(|index| {
            let info = list.GetAt(index)?;
            let id = info.Id()?.to_string();
            Ok(Voice {
                // Keep system registry paths out of exported projects.
                id: id.rsplit('\\').next().unwrap_or(&id).into(),
                name: info.DisplayName()?.to_string(),
                language: info.Language()?.to_string(),
                info,
            })
        })
        .collect()
}

pub fn voices() -> Result<Value, String> {
    Ok(installed()
        .map_err(failure)?
        .into_iter()
        .map(|v| json!({"id":v.id,"name":v.name,"language":v.language}))
        .collect())
}

fn parameters(payload: &Value) -> Result<(&str, &str, f64), String> {
    let text = payload["text"].as_str().ok_or("缺少配音台词。")?;
    let id = payload["voice"].as_str().ok_or("缺少配音音色。")?;
    let rate = payload["rate"].as_f64().ok_or("缺少配音语速。")?;
    if text.trim().is_empty() || text.contains('\0') || text.encode_utf16().count() > 1000 {
        return Err("请输入 1 至 1000 个字符的有效台词。".into());
    }
    if id.contains('\0') || id.encode_utf16().count() > 512 {
        return Err("配音音色无效。".into());
    }
    if !(0.6..=1.6).contains(&rate) {
        return Err("配音语速应在 0.6 至 1.6 倍之间。".into());
    }
    Ok((text.trim(), id, rate))
}

fn choose<'a>(voices: &'a [Voice], text: &str, id: &str) -> Result<&'a VoiceInformation, String> {
    if voices.is_empty() {
        return Err("未找到离线音色，请在 Windows 语音设置中添加语音包。".into());
    }
    if !id.is_empty() {
        return voices
            .iter()
            .find(|v| v.id == id)
            .map(|v| &v.info)
            .ok_or_else(|| "这台电脑未安装所选音色，请重新选择。".into());
    }
    let han = text.chars().any(|c| matches!(c, '㐀'..='䶿' | '一'..='鿿'));
    let find = |prefix: &str| voices.iter().find(|v| v.language.starts_with(prefix));
    let chinese = find("zh-CN").or_else(|| find("zh-"));
    let voice = if han {
        chinese.ok_or("请在 Windows 语音设置中添加中文语音包，或手动选择音色。")?
    } else {
        find("en-").or(chinese).unwrap_or(&voices[0])
    };
    Ok(&voice.info)
}

fn read_wave(stream: &SpeechSynthesisStream, deadline: Instant) -> Result<Vec<u8>, String> {
    let size = stream.Size().map_err(failure)?;
    if !(45..=MAX_WAV).contains(&size) {
        return Err("配音为空或超过 12 MiB，请检查台词或拆分镜头。".into());
    }
    let reader = DataReader::CreateDataReader(&stream.GetInputStreamAt(0).map_err(failure)?)
        .map_err(failure)?;
    let result = (|| {
        let n = wait(reader.LoadAsync(size as u32).map_err(failure)?, deadline)?;
        if u64::from(n) != size {
            return Err("配音数据不完整，请重新合成。".into());
        }
        let mut bytes = vec![0; n as usize];
        reader.ReadBytes(&mut bytes).map_err(failure)?;
        if &bytes[..4] != b"RIFF" || &bytes[8..12] != b"WAVE" {
            return Err("Windows 未返回可播放的 WAV 配音。".into());
        }
        Ok(bytes)
    })();
    let _ = reader.Close();
    result
}

pub fn synthesize(payload: &Value) -> Result<Value, String> {
    let (text, id, rate) = parameters(payload)?;

    let voices = installed().map_err(failure)?;
    let voice = choose(&voices, text, id)?;
    let engine = SpeechSynthesizer::new().map_err(failure)?;
    let deadline = Instant::now() + Duration::from_secs(30);
    let result = (|| {
        engine.SetVoice(voice).map_err(failure)?;
        let options = engine.Options().map_err(failure)?;
        options.SetSpeakingRate(rate).map_err(failure)?;
        // Older speech engines may not offer the shorter trailing pause.
        let _ = options.SetAppendedSilence(SpeechAppendedSilence::Min);
        // Treat imported dialogue literally, never as SSML.
        let operation = engine
            .SynthesizeTextToStreamAsync(&HSTRING::from(text))
            .map_err(failure)?;
        let stream = wait(operation, deadline)?;
        let bytes = read_wave(&stream, deadline);
        let _ = stream.Close();
        bytes
    })();
    let _ = engine.Close();
    Ok(json!({"data":STANDARD.encode(result?)}))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn wait_accepts_completed_audio_and_times_out_a_pending_operation() {
        let deadline = Instant::now() + Duration::from_secs(1);
        let ready = IAsyncOperation::ready(Ok(128u32));
        assert_eq!(wait(ready, deadline).unwrap(), 128);
        let (release, hold) = mpsc::channel::<()>();
        let pending = IAsyncOperation::spawn(move || {
            let _ = hold.recv_timeout(Duration::from_secs(5));
            Ok(128u32)
        });
        assert!(wait(pending, Instant::now()).unwrap_err().contains("超时"));
        drop(release);
    }

    #[test]
    fn voice_request_limits_follow_the_story_editor() {
        let mut payload = json!({"voice":"","text":"  潮声  ","rate":0.6});
        assert_eq!(parameters(&payload).unwrap(), ("潮声", "", 0.6));
        payload["rate"] = json!(1.6);
        payload["text"] = json!("🌊".repeat(500));
        assert!(parameters(&payload).is_ok());
        for invalid in [json!("🌊".repeat(501)), json!(" "), json!("\0"), json!(42)] {
            payload["text"] = invalid;
            assert!(parameters(&payload).is_err());
        }
        payload["text"] = json!("海风");
        for invalid in [json!(0.59), json!(1.61), json!("1"), Value::Null] {
            payload["rate"] = invalid;
            assert!(parameters(&payload).is_err());
        }
        payload["rate"] = json!(1);
        for invalid in [json!("x".repeat(513)), json!("a\0b"), json!(false)] {
            payload["voice"] = invalid;
            assert!(parameters(&payload).is_err());
        }
    }

    #[test]
    #[ignore = "requires a Windows Chinese offline speech pack"]
    fn windows_offline_dialogue() {
        let list = std::thread::spawn(voices).join().unwrap().unwrap();
        println!("{list}");
        let line = |id: &str, rate: f64| {
            let payload = json!({"text":"海风送来了十年前的信。","voice":id,"rate":rate});
            let response = std::thread::spawn(move || synthesize(&payload))
                .join()
                .unwrap()
                .unwrap();
            let wav = STANDARD.decode(response["data"].as_str().unwrap()).unwrap();
            assert!(wav.starts_with(b"RIFF") && wav.len() > 4096);
            assert!(wav[256..].iter().any(|&v| v != 0));
            println!("voice={id}, rate={rate}, bytes={}", wav.len());
            wav.len()
        };
        assert!(line("", 1.4) < line("", 0.8));
        for v in list.as_array().unwrap() {
            if v["language"].as_str().unwrap().starts_with("zh-") {
                line(v["id"].as_str().unwrap(), 1.0);
            }
        }
        assert!(synthesize(&json!({"text":"海风","voice":"not-installed","rate":1})).is_err());
    }
}
