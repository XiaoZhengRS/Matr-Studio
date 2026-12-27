//! Matr Verse v1. The renderer can choose a template and run, never an
//! authenticated request URL. Session credentials live only in this process.
use crate::{outputs, verse};
use ring::rand::{SecureRandom, SystemRandom};
use serde_json::{Value, json};
use std::{
    env, fs,
    io::{self, Read},
    sync::{Arc, Mutex},
    time::Duration,
};
use url::{Host, Url};

const MAX_JSON: u64 = 8 * 1024 * 1024;
const MAX_FILE: u64 = 2 * 1024 * 1024 * 1024;

struct Client {
    base: String,
    token: String,
    agent: ureq::Agent,
}

struct Session {
    client: Client,
    status: Value,
}

struct State {
    current: Option<Arc<Session>>,
    revision: u64,
}

static STATE: Mutex<State> = Mutex::new(State {
    current: None,
    revision: 0,
});

fn checked_url(raw: &str) -> Result<Url, String> {
    let invalid = "请输入完整的 HTTPS 服务地址。仅本机调试允许 HTTP。";
    if raw.len() > 16384
        || raw.contains(['\\', '#'])
        || raw.chars().any(|c| c.is_control() || c.is_whitespace())
    {
        return Err(invalid.into());
    }
    let url = Url::parse(raw).map_err(|_| invalid)?;
    let local = match url.host() {
        Some(Host::Ipv4(ip)) => ip.is_loopback(),
        Some(Host::Ipv6(ip)) => ip.is_loopback(),
        Some(Host::Domain(name)) => name == "localhost",
        None => return Err(invalid.into()),
    };
    if !url.username().is_empty()
        || url.password().is_some()
        || !(url.scheme() == "https" || (local && url.scheme() == "http"))
    {
        return Err(invalid.into());
    }
    Ok(url)
}

fn base_url(raw: &str) -> Result<String, String> {
    let url = checked_url(raw.trim())?;
    if url.query().is_some() || url.path().contains('%') {
        return Err("服务地址不能带查询参数或编码路径。".into());
    }
    Ok(url.as_str().trim_end_matches('/').to_string())
}

fn identifier(value: &Value) -> Result<&str, String> {
    value
        .as_str()
        .filter(|s| {
            !s.is_empty()
                && s.len() <= 128
                && s.bytes()
                    .all(|c| c.is_ascii_alphanumeric() || matches!(c, b'_' | b'-'))
        })
        .ok_or_else(|| "任务或请求标识无效。".into())
}

fn read_json(response: ureq::Response, limit: u64) -> Result<Value, String> {
    let mut bytes = Vec::new();
    response
        .into_reader()
        .take(limit + 1)
        .read_to_end(&mut bytes)
        .map_err(|_| "云端响应中断，请重试。")?;
    if bytes.len() as u64 > limit {
        return Err("云端响应过大。".into());
    }
    serde_json::from_slice(&bytes).map_err(|_| "云端响应格式无效，请核对 API 根地址。".into())
}

fn optional(value: &Value, check: impl FnOnce(&Value) -> bool) -> bool {
    value.is_null() || check(value)
}

fn items(value: &Value, check: impl Fn(&Value) -> bool) -> bool {
    value.as_array().is_some_and(|a| a.iter().all(check))
}

fn valid_template(t: &Value) -> bool {
    t["name"].is_string()
        && optional(&t["min_plan"], Value::is_string)
        && optional(&t["meta"]["cost_hint"], Value::is_string)
        && optional(&t["steps"], |steps| {
            items(steps, |s| s["id"].is_string() && s["title"].is_string())
        })
}

impl Client {
    fn send(
        &self,
        request: ureq::Request,
        body: Option<&Value>,
        auth: bool,
    ) -> Result<ureq::Response, String> {
        let request = if auth {
            request.set("Authorization", &format!("Bearer {}", self.token))
        } else {
            request
        };
        let result = match body {
            Some(value) => request.send_json(value),
            None => request.call(),
        };
        match result {
            Ok(r) if (200..300).contains(&r.status()) => Ok(r),
            Ok(_) => Err("云端请求发生重定向，已停止。请核对服务地址。".into()),
            Err(ureq::Error::Transport(_)) => {
                Err("云端连接失败或超时，请检查网络和服务地址。".into())
            }
            Err(ureq::Error::Status(status, r)) => {
                // Do not echo arbitrary server text, signed URLs or auth headers into the UI.
                let error = read_json(r, 64 * 1024).unwrap_or_default();
                let code = error["error"]["code"]
                    .as_str()
                    .filter(|s| {
                        s.len() <= 80
                            && !s.contains(&self.token)
                            && s.bytes()
                                .all(|b| b.is_ascii_lowercase() || matches!(b, b'_' | b'.'))
                    })
                    .unwrap_or("");
                let message = match (status, code) {
                    (_, "request.in_progress") => "请求正在处理，请使用同一请求编号重试。",
                    (_, "realname.required") => "请先在 Matr Verse 完成实名验证。",
                    (_, "plan.required") => "当前套餐不支持此模板。",
                    (_, "billing.daily_cap_reached") => "今日漫点用量已达上限。",
                    (401, _) => "密钥无效或已过期，请重新连接。",
                    (402, _) => "可用漫点不足。",
                    (403, _) => "当前工作区没有操作权限。",
                    (404, _) => "服务、任务或文件不存在，请核对地址和工作区。",
                    (429, _) => "请求过于频繁，请稍后重试。",
                    _ => "云端请求失败。",
                };
                Err(format!("{message} HTTP {status} {code}")
                    .trim_end()
                    .to_string())
            }
        }
    }

    fn api(&self, path: &str, body: Option<&Value>, key: Option<&str>) -> Result<Value, String> {
        let method = if body.is_some() { "POST" } else { "GET" };
        let mut request = self
            .agent
            .request(method, &format!("{}{path}", self.base))
            .set("Accept", "application/json");
        if let Some(key) = key {
            request = request.set("Idempotency-Key", key);
        }
        let value = read_json(self.send(request, body, true)?, MAX_JSON)?;
        if !value.is_object() || (self.token.len() >= 8 && value.to_string().contains(&self.token))
        {
            return Err("云端响应不符合 Matr Verse 接口约定。".into());
        }
        Ok(value)
    }

    fn connect(self) -> Result<Session, String> {
        let me = self.api("/v1/me", None, None)?;
        let account = self.api("/v1/billing/account", None, None)?;
        let workflows = self.api("/v1/workflows", None, None)?;
        if !me["user"]["id"].is_string()
            || !optional(&me["user"]["nickname"], Value::is_string)
            || !items(&me["workspaces"], |ws| {
                ws["id"].is_string() && optional(&ws["name"], Value::is_string)
            })
            || !account["available"].is_number()
            || !items(&workflows["items"], valid_template)
        {
            return Err("账户或模板响应无效，请检查 Matr Verse 服务版本。".into());
        }
        let status = json!({"connected":true,"base":self.base,"me":me,"account":account,"workflows":workflows});
        Ok(Session {
            client: self,
            status,
        })
    }

    fn run(&self, id: &str) -> Result<Value, String> {
        let run = self.api(&format!("/v1/runs/{id}"), None, None)?;
        if run["id"] != id {
            return Err("响应中的任务编号不匹配。".into());
        }
        Ok(run)
    }

    fn download(&self, id: &str, index: usize) -> Result<Value, String> {
        // Re-read the authoritative output list. Never trust a URL from an
        // imported workspace, generated copy, or the renderer.
        let run = self.run(id)?;
        let urls = products(&run);
        let url = urls.get(index).ok_or("任务没有对应的成品文件。")?;
        let ticket = self.api(
            &format!("/v1/runs/{id}/download"),
            Some(&json!({"url":url})),
            None,
        )?;
        let link = ticket["url"].as_str().ok_or("云端未返回下载地址。")?;
        let (url, own) = download_target(&self.base, link)?;
        let request = self
            .agent
            .request_url("GET", &url)
            .timeout(Duration::from_secs(900));
        save_file(self.send(request, None, own)?)
    }
}

fn download_target(base: &str, link: &str) -> Result<(Url, bool), String> {
    let target = if link.starts_with('/') && !link.starts_with("//") {
        checked_url(&format!("{base}{link}"))?
    } else {
        checked_url(link)?
    };
    let own = target.origin() == checked_url(base)?.origin();
    if !own && target.scheme() != "https" {
        return Err("外部下载地址必须使用 HTTPS。".into());
    }
    Ok((target, own))
}

fn products(run: &Value) -> Vec<&str> {
    let mut urls = vec![];
    if run["status"] != "succeeded" {
        return urls;
    }
    let outputs = &run["outputs"];
    // poster.ad provides posters[]; promo.video provides artifacts[].url.
    for field in ["posters", "artifacts", "video", "images"] {
        let value = &outputs[field];
        let items = value
            .as_array()
            .map(Vec::as_slice)
            .unwrap_or_else(|| std::slice::from_ref(value));
        for item in items {
            if let Some(url) = item.as_str().or_else(|| item["url"].as_str())
                && !url.trim().is_empty()
                && !urls.contains(&url)
            {
                urls.push(url);
            }
        }
        if !urls.is_empty() {
            break;
        }
    }
    urls
}

fn describe_run(mut run: Value) -> Result<Value, String> {
    identifier(&run["id"])?;
    if !run["status"].is_string()
        || !optional(&run["error"], Value::is_string)
        || !optional(&run["order"], |order| items(order, Value::is_string))
        || !optional(&run["nodes"], |nodes| {
            nodes.as_object().is_some_and(|map| {
                map.values().all(|node| {
                    node["status"].is_string() && optional(&node["deadline"], Value::is_string)
                })
            })
        })
    {
        return Err("云端返回的任务状态格式无效。".into());
    }
    let waiting = run["order"]
        .as_array()
        .into_iter()
        .flatten()
        .filter_map(Value::as_str)
        .find(|id| run["nodes"][*id]["status"] == "waiting");
    let count = products(&run).len();
    run["waitingNode"] = json!(waiting);
    run["downloadable"] = json!(count > 0);
    run["downloads"] = json!(count);
    Ok(run)
}

fn unique_stem() -> Result<String, String> {
    let mut id = [0u8; 16];
    SystemRandom::new()
        .fill(&mut id)
        .map_err(|_| "无法生成成品编号。")?;
    id[6] = (id[6] & 0x0f) | 0x40;
    id[8] = (id[8] & 0x3f) | 0x80;
    Ok(format!("matr_{:032x}", u128::from_be_bytes(id)))
}

// Output names and file types do not come from Content-Disposition, signed
// URL extensions, generated names, or renderer payloads.
fn media_type(head: &[u8]) -> Option<&'static str> {
    match head {
        h if h.starts_with(b"\x89PNG\r\n\x1a\n") => Some("png"),
        [0xff, 0xd8, 0xff, ..] => Some("jpg"),
        h if h.starts_with(b"RIFF") && h.get(8..12) == Some(b"WEBP") => Some("webp"),
        h if h.starts_with(&[0x1a, 0x45, 0xdf, 0xa3]) && h.windows(4).any(|s| s == b"webm") => {
            Some("webm")
        }
        h if h.get(4..8) == Some(b"ftyp")
            && matches!(
                h.get(8..12),
                Some(
                    b"isom"
                        | b"mp41"
                        | b"mp42"
                        | b"avc1"
                        | b"M4V "
                        | b"iso2"
                        | b"iso5"
                        | b"iso6"
                        | b"iso8"
                )
            ) =>
        {
            Some("mp4")
        }
        _ => None,
    }
}

fn save_file(response: ureq::Response) -> Result<Value, String> {
    if response.status() != 200 {
        return Err("云端未返回完整文件。".into());
    }
    let len = response
        .header("Content-Length")
        .and_then(|s| s.parse::<u64>().ok());
    if len.is_some_and(|n| n == 0 || n > MAX_FILE) {
        return Err("云端文件为空或超过 2 GiB。".into());
    }
    let mime = response.content_type().to_ascii_lowercase();
    let mut reader = response.into_reader();
    let mut head = Vec::new();
    reader
        .by_ref()
        .take(128)
        .read_to_end(&mut head)
        .map_err(|_| "读取云端文件失败。")?;
    if head.is_empty() {
        return Err("云端返回空文件。".into());
    }
    let stem = unique_stem()?;
    let media = media_type(&head);
    let destination = if let Some(ext) = media {
        outputs::directory()?.join(format!("{stem}.{ext}"))
    } else {
        let ext = match mime.as_str() {
            "image/png" | "image/jpeg" | "image/webp" | "video/webm" | "video/mp4"
            | "text/html" => {
                return Err("云端文件内容与声明的媒体格式不符。".into());
            }
            "image/gif" => "gif",
            "audio/mpeg" => "mp3",
            "audio/wav" | "audio/x-wav" => "wav",
            "application/pdf" => "pdf",
            "application/zip" => "zip",
            "application/json" => "json",
            _ => "bin",
        };
        let Some(path) = rfd::FileDialog::new()
            .set_title("另存云端文件")
            .add_filter(ext, &[ext])
            .set_file_name(format!("{stem}.{ext}"))
            .save_file()
        else {
            return Ok(json!({"saved": false}));
        };
        if !path
            .extension()
            .and_then(|e| e.to_str())
            .is_some_and(|e| e.eq_ignore_ascii_case(ext))
        {
            return Err(format!("请使用 .{ext} 格式保存。"));
        }
        path
    };
    let temp = destination.with_file_name(format!(".{stem}.part"));
    let mut file = fs::File::create_new(&temp).map_err(|e| format!("无法创建临时文件。{e}"))?;
    let mut content = head.as_slice().chain(reader).take(MAX_FILE + 1);
    let copied = io::copy(&mut content, &mut file).and_then(|n| {
        if n > MAX_FILE || len.is_some_and(|expected| expected != n) {
            return Err(io::Error::other("文件不完整或过大。"));
        }
        file.sync_all()
    });
    drop(file);
    if copied
        .and_then(|_| fs::rename(&temp, &destination))
        .is_err()
    {
        let _ = fs::remove_file(&temp);
        return Err("下载中断、文件过大或无法保存，请重试。".into());
    }
    if let Some(ext) = media {
        let details = outputs::info(&format!("{stem}.{ext}"));
        if details.is_err() {
            let _ = fs::remove_file(&destination);
        }
        details
    } else {
        Ok(json!({"saved":true}))
    }
}

fn connect(payload: &Value) -> Result<Value, String> {
    let configured = env::var("MATR_VERSE_BASE_URL")
        .ok()
        .and_then(|s| base_url(&s).ok());
    let base = base_url(
        payload["base"]
            .as_str()
            .filter(|s| !s.trim().is_empty())
            .or(configured.as_deref())
            .ok_or("请填写可信的 Matr Verse API 根地址。")?,
    )?;
    let (token, revision) = {
        let mut state = STATE.lock().map_err(|_| "云端会话不可用。")?;
        let token = payload["token"]
            .as_str()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(String::from)
            .or_else(|| {
                state
                    .current
                    .as_ref()
                    .filter(|s| s.client.base == base)
                    .map(|s| s.client.token.clone())
            })
            .or_else(|| {
                if configured.as_ref() == Some(&base) {
                    env::var("MATR_VERSE_API_KEY").ok()
                } else {
                    None
                }
            })
            .ok_or("请填写 API 密钥。环境密钥仅用于 MATR_VERSE_BASE_URL 指定的地址。")?;
        if token.is_empty() || token.len() > 4096 || !token.bytes().all(|b| b.is_ascii_graphic()) {
            return Err("API 密钥格式无效。".into());
        }
        state.revision += 1;
        (token, state.revision)
    };
    let agent = ureq::AgentBuilder::new()
        .redirects(0)
        .timeout_connect(Duration::from_secs(10))
        .timeout(Duration::from_secs(60))
        .build();
    let session = Arc::new(Client { base, token, agent }.connect()?);
    let mut state = STATE.lock().map_err(|_| "云端会话不可用。")?;
    if state.revision != revision {
        return Err("本次连接已被取消。".into());
    }
    state.current = Some(session.clone());
    Ok(session.status.clone())
}

pub fn handle(payload: &Value) -> Result<Value, String> {
    let op = payload["op"].as_str().ok_or("未指定云端操作。")?;
    if op == "connect" {
        return connect(payload);
    }
    let session = {
        let mut state = STATE.lock().map_err(|_| "云端会话不可用。")?;
        if op == "disconnect" {
            state.current = None;
            state.revision += 1;
        }
        state.current.clone()
    };
    if matches!(op, "status" | "disconnect") {
        return Ok(session.map(|s| s.status.clone()).unwrap_or_else(|| {
            let base = env::var("MATR_VERSE_BASE_URL")
                .ok()
                .and_then(|s| base_url(&s).ok())
                .unwrap_or_default();
            json!({"base":base,"connected":false,"me":null,"account":null,"workflows":null})
        }));
    }
    let session = session.ok_or("请先连接 Matr Verse。")?;
    let client = &session.client;
    if op == "submit" {
        if payload["confirmed"] != true {
            return Err("请先确认云端任务及漫点消耗。".into());
        }
        let key = identifier(&payload["requestId"])?;
        let preview = verse::preview(&payload["draft"])?;
        let path = preview["path"].as_str().ok_or("云端模板无效。")?;
        return describe_run(client.api(path, Some(&preview["body"]), Some(key))?);
    }
    let id = identifier(&payload["runId"])?;
    match op {
        "poll" => describe_run(client.run(id)?),
        "download" => {
            let index = match payload.get("index") {
                Some(n) => usize::try_from(n.as_u64().ok_or("请选择有效的成品编号。")?)
                    .map_err(|_| "成品编号无效。")?,
                None => 0,
            };
            client.download(id, index)
        }
        "cancel" | "gate" => {
            let mut body = json!({});
            if op == "gate" {
                body["node"] = json!(identifier(&payload["node"])?);
                body["approved"] = json!(
                    payload["approved"]
                        .as_bool()
                        .ok_or("请确认或打回此节点。")?
                );
                if let Some(reason) = payload["reason"].as_str() {
                    body["reason"] = json!(reason);
                }
            }
            let reply = client.api(&format!("/v1/runs/{id}/{op}"), Some(&body), None)?;
            if reply["ok"] != true {
                return Err("云端未确认操作，请刷新任务状态。".into());
            }
            Ok(json!({"ok":true}))
        }
        _ => Err("未识别的云端操作。".into()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::{
        io::{BufRead, BufReader, Write},
        net::TcpListener,
        thread,
    };

    #[test]
    fn credentials_stay_at_the_exact_origin() {
        let base = "https://example.test/verse";
        assert!(base_url("http://127.0.0.1:8080").is_ok());
        assert!(base_url("http://[::1]:8080/").is_ok());
        for unsafe_url in [
            "http://example.test",
            "https://name@host.net",
            "file:///tmp/x",
            "https://host.net?secret=x",
            "http://localhost.example.net",
            "https://host.net#test",
        ] {
            assert!(base_url(unsafe_url).is_err());
        }
        let (url, own) = download_target(base, "/v1/downloads?url=x").unwrap();
        assert!(own);
        assert_eq!(
            url.as_str(),
            "https://example.test/verse/v1/downloads?url=x"
        );
        assert!(
            download_target(base, "https://example.test/file")
                .unwrap()
                .1
        );
        assert!(
            !download_target(base, "https://example.test:8443/file")
                .unwrap()
                .1
        );
        assert!(
            !download_target(base, "https://example.test.cdn.net/file")
                .unwrap()
                .1
        );
        for url in [
            "//bad.test/x",
            "/\\bad.test/x",
            "http://127.0.0.1/x",
            "https://example.test@evil.net/",
        ] {
            assert!(download_target(base, url).is_err());
        }
        assert!(identifier(&json!("../me")).is_err());
        assert!(identifier(&json!("ok\r\nTest: x")).is_err());
    }

    #[test]
    fn downloads_are_final_artifacts_only() {
        let mut run = json!({"status":"succeeded","outputs":{"posters":["p1","p2","p1",""],"images":["i1"],"copy":{"title":"https://untrusted.test"}}});
        assert_eq!(products(&run), ["p1", "p2"]);
        run["outputs"] = json!({"artifacts":[{"url":"movie.mp4"}],"video":{"url":"movie.mp4"}});
        assert_eq!(products(&run), ["movie.mp4"]);
        run["status"] = json!("waiting_review");
        assert!(products(&run).is_empty());
        run["status"] = json!("succeeded");
        run["outputs"] = json!({"posters":[""],"copy":{"title":"https://untrusted.test"}});
        assert!(products(&run).is_empty());
        assert!(
            save_file(
                "HTTP/1.1 200 OK\r\nContent-Type: image/png\r\n\r\nnot an image"
                    .parse()
                    .unwrap()
            )
            .is_err()
        );
    }

    #[test]
    fn malformed_responses_do_not_cross_the_native_bridge() {
        let mut run = json!({"id":"r1","status":"running","order":[null]});
        assert!(describe_run(run.clone()).is_err());
        run["order"] = json!([]);
        run["error"] = json!({"failed":false});
        assert!(describe_run(run).is_err());
        assert!(!valid_template(&json!({"name":"poster.ad","steps":[null]})));
        let html: ureq::Response = "HTTP/1.1 200 OK\r\n\r\n<html>".parse().unwrap();
        assert!(read_json(html, 100).is_err());
        let huge: ureq::Response = "HTTP/1.1 200 OK\r\n\r\n{\"value\":1}".parse().unwrap();
        assert!(read_json(huge, 3).is_err());
        let truncated: ureq::Response =
            "HTTP/1.1 200 OK\r\nContent-Type: image/png\r\nContent-Length: 300\r\n\r\nbroken"
                .parse()
                .unwrap();
        assert!(save_file(truncated).is_err());
        let huge: ureq::Response = "HTTP/1.1 200 OK\r\nContent-Length: 3000000000\r\n\r\n"
            .parse()
            .unwrap();
        assert!(save_file(huge).is_err());
    }

    const KEY: &str = "mk_local_only";

    // One HTTP request per connection. Verify the wire contract as well as
    // the data returned across the native bridge.
    fn exchange(listener: &TcpListener, route: &str, status: u16, response: &[u8]) -> Value {
        let (mut socket, _) = listener.accept().unwrap();
        socket
            .set_read_timeout(Some(Duration::from_secs(3)))
            .unwrap();
        let mut reader = BufReader::new(&mut socket);
        let mut first = String::new();
        reader.read_line(&mut first).unwrap();
        assert_eq!(first.trim(), format!("{route} HTTP/1.1"));
        let mut headers = String::new();
        loop {
            let mut line = String::new();
            assert!(reader.read_line(&mut line).unwrap() > 0);
            if line.trim().is_empty() {
                break;
            }
            headers.push_str(&line.to_ascii_lowercase());
        }
        assert!(headers.contains(&format!("authorization: bearer {KEY}\r\n")));
        if route.ends_with("/runs") {
            assert!(headers.contains("idempotency-key: request_1\r\n"));
        }
        let len = headers
            .lines()
            .find_map(|s| s.strip_prefix("content-length: "))
            .and_then(|n| n.parse::<usize>().ok())
            .unwrap_or(0);
        let mut body = vec![0; len];
        reader.read_exact(&mut body).unwrap();
        let mime = if response.starts_with(b"\x89PNG") {
            "image/png"
        } else {
            "application/json"
        };
        let redirect = if status == 302 {
            "Location: /should-not-follow\r\n"
        } else {
            ""
        };
        write!(socket, "HTTP/1.1 {status} Test\r\nConnection: close\r\nContent-Type: {mime}\r\nContent-Length: {}\r\n{redirect}\r\n", response.len()).unwrap();
        socket.write_all(response).unwrap();
        if len > 0 {
            serde_json::from_slice(&body).unwrap()
        } else {
            Value::Null
        }
    }

    #[test]
    fn loopback_connect_confirm_retry_gate_poll_download_cancel_disconnect() {
        let listener = TcpListener::bind(("127.0.0.1", 0)).unwrap();
        let base = format!("http://{}", listener.local_addr().unwrap());
        let server = thread::spawn(move || {
            let send = |route, status, body: &Value| {
                exchange(&listener, route, status, &serde_json::to_vec(body).unwrap())
            };
            send(
                "GET /v1/me",
                200,
                &json!({"user":{"id":"u1"},"workspaces":[{"id":"ws1"}]}),
            );
            send("GET /v1/billing/account", 200, &json!({"available":88}));
            send(
                "GET /v1/workflows",
                200,
                &json!({"items":[{"name":"poster.ad"}],"async":true}),
            );
            let start = "POST /v1/workflows/poster.ad/runs";
            let body = send(
                start,
                409,
                &json!({"error":{"code":"request.in_progress","message":KEY}}),
            );
            assert_eq!(
                body,
                json!({"mode":"step","inputs":{"n":2,"brief":"海报","size":"1080x1080"}})
            );
            let retry = send(
                start,
                202,
                &json!({"id":"r1","status":"running","order":["copy","approve"],"nodes":{"approve":{"status":"waiting"}}}),
            );
            assert_eq!(body, retry);
            assert_eq!(
                send("POST /v1/runs/r1/gate", 200, &json!({"ok":true})),
                json!({"node":"approve","approved":true})
            );
            let result = json!({"id":"r1","status":"succeeded","outputs":{"posters":["p1","p2"]}});
            send("GET /v1/runs/r1", 200, &result);
            send("GET /v1/runs/r1", 200, &result);
            assert_eq!(
                send(
                    "POST /v1/runs/r1/download",
                    200,
                    &json!({"url":"/v1/downloads?url=p2"})
                ),
                json!({"url":"p2"})
            );
            exchange(
                &listener,
                "GET /v1/downloads?url=p2",
                200,
                include_bytes!("assets/coast.png"),
            );
            assert_eq!(
                send("POST /v1/runs/r2/cancel", 200, &json!({"ok":true})),
                json!({})
            );
            send("GET /v1/runs/r2", 302, &json!({}));
        });
        let status = handle(&json!({"op":"connect","token":KEY,"base":base})).unwrap();
        assert!(!status.to_string().contains(KEY));
        assert_eq!(status["account"]["available"], 88);
        assert_eq!(handle(&json!({"op":"status"})).unwrap(), status);
        let mut submit = json!({"op":"submit","requestId":"request_1","draft":{"template":"poster.ad","review":"step","size":"1080x1080","n":2,"brief":"海报","local":"private"}});
        assert!(handle(&submit).is_err());
        submit["confirmed"] = json!(true);
        let conflict = handle(&submit).unwrap_err();
        assert!(conflict.contains("HTTP 409 request.in_progress") && !conflict.contains(KEY));
        assert_eq!(handle(&submit).unwrap()["waitingNode"], "approve");
        handle(&json!({"op":"gate","runId":"r1","node":"approve","approved":true})).unwrap();
        assert_eq!(
            handle(&json!({"op":"poll","runId":"r1"})).unwrap()["downloads"],
            2
        );
        let artifact =
            handle(&json!({"op":"download","runId":"r1","index":1,"url":"attacker"})).unwrap();
        let path = outputs::directory()
            .unwrap()
            .join(artifact["file"].as_str().unwrap());
        fs::remove_file(path).unwrap();
        assert_eq!(artifact["mode"], "image");
        assert_eq!(artifact["bytes"], include_bytes!("assets/coast.png").len());
        handle(&json!({"op":"cancel","runId":"r2"})).unwrap();
        assert!(
            handle(&json!({"op":"poll","runId":"r2"}))
                .unwrap_err()
                .contains("重定向")
        );
        assert_eq!(
            handle(&json!({"op":"disconnect"})).unwrap()["connected"],
            false
        );
        assert!(handle(&submit).is_err());
        server.join().unwrap();
    }
}
