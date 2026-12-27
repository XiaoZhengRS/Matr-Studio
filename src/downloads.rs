//! Native, resumable model downloads. The renderer never supplies a local path
//! or a download URL. Only files returned by the selected provider are eligible.
use crate::{
    catalog,
    hubs::{RemoteFile, Source},
    outputs, storage, weights,
};
use ring::digest::{self, SHA256};
use serde_json::{Value, json};
use std::{
    collections::VecDeque,
    env,
    fs::{self, File, OpenOptions},
    io::{self, Read, Seek, Write},
    os::windows::{
        ffi::OsStrExt,
        fs::{MetadataExt, OpenOptionsExt},
    },
    path::{Path, PathBuf},
    sync::{LazyLock, Mutex, MutexGuard},
    time::{Duration, Instant},
};
use url::Url;
use windows_sys::Win32::Storage::FileSystem::{
    FILE_FLAG_OPEN_REPARSE_POINT, GetDiskFreeSpaceExW, MoveFileW,
};

type Result<T> = std::result::Result<T, String>;
const MAX_WEIGHT: u64 = 256 * 1024 * 1024 * 1024;
struct Listing {
    provider: String,
    files: Vec<RemoteFile>,
}
#[derive(Default)]
struct Manager {
    status: Value,
    running: bool,
    pause: bool,
    listings: VecDeque<Listing>,
}
static MANAGER: LazyLock<Mutex<Manager>> = LazyLock::new(Default::default);
fn manager() -> MutexGuard<'static, Manager> {
    MANAGER.lock().unwrap_or_else(|p| p.into_inner())
}
pub fn busy() -> bool {
    manager().running
}
fn check_pause() -> Result<()> {
    if manager().pause {
        Err("已暂停下载".into())
    } else {
        Ok(())
    }
}
pub(crate) fn data() -> Result<PathBuf> {
    env::var_os("LOCALAPPDATA")
        .map(PathBuf::from)
        .filter(|p| p.is_absolute())
        .map(|p| p.join("Matr Studio"))
        .ok_or_else(|| "未找到本地数据目录".into())
}
pub(crate) fn disk_error(error: io::Error) -> String {
    format!("访问模型目录失败：{error}")
}
pub(crate) fn read_local(name: &str) -> Result<Value> {
    match fs::read(data()?.join(name)) {
        Ok(bytes) => serde_json::from_slice(&bytes).map_err(|_| "无法读取下载配置".into()),
        Err(e) if e.kind() == io::ErrorKind::NotFound => Ok(Value::Null),
        Err(e) => Err(disk_error(e)),
    }
}
pub(crate) fn store(name: &str, value: &Value) -> Result<()> {
    let dir = data()?;
    fs::create_dir_all(&dir).map_err(disk_error)?;
    storage::atomic_write(&dir.join(name), value.to_string().as_bytes()).map_err(disk_error)
}
const CONFIG: &str = "models-directory.json";
const LAST: &str = "model-transfer.json";
fn wide(path: &Path) -> Vec<u16> {
    path.as_os_str().encode_wide().chain(Some(0)).collect()
}
pub(crate) fn free_space(dir: &Path) -> Option<u64> {
    let mut bytes = 0;
    // SAFETY: the wide path is terminated and the output is a writable u64.
    let ok = unsafe {
        GetDiskFreeSpaceExW(
            wide(dir).as_ptr(),
            &mut bytes,
            std::ptr::null_mut(),
            std::ptr::null_mut(),
        )
    };
    (ok != 0).then_some(bytes)
}
pub(crate) fn ensure_dir(path: &Path) -> Result<()> {
    if !path.is_absolute() || path.as_os_str().encode_wide().any(|c| c == 0) {
        return Err("请选择本机模型目录".into());
    }
    for dir in path.ancestors() {
        match fs::symlink_metadata(dir) {
            Ok(meta) if meta.is_dir() && meta.file_attributes() & 0x400 == 0 => (),
            Err(e) if e.kind() == io::ErrorKind::NotFound => (),
            _ => return Err("请选择普通文件夹，不支持链接目录".into()),
        }
    }
    fs::create_dir_all(path).map_err(disk_error)
}
fn root() -> Result<PathBuf> {
    let saved = read_local(CONFIG)?;
    let path = match saved["path"].as_str() {
        Some(p) => PathBuf::from(p),
        None => data()?.join("models"),
    };
    ensure_dir(&path)?;
    Ok(path)
}
fn directory(choose: bool) -> Result<Value> {
    let path = if choose {
        if busy() {
            return Err("请先暂停当前下载".into());
        }
        let Some(dir) = rfd::FileDialog::new()
            .set_title("选择模型安装目录")
            .pick_folder()
        else {
            return Ok(Value::Null);
        };
        ensure_dir(&dir)?;
        let state = manager();
        if state.running {
            return Err("请先暂停当前下载".into());
        }
        store(CONFIG, &json!({"path":dir}))?;
        dir
    } else {
        root()?
    };
    Ok(json!({"path":path,"free":free_space(&path)}))
}
fn group(kind: &str) -> Result<&'static str> {
    match kind {
        "checkpoint" => Ok("checkpoints"),
        "lora" => Ok("loras"),
        "vae" => Ok("vae"),
        "controlnet" => Ok("controlnet"),
        "text_encoder" => Ok("text_encoders"),
        _ => Err("请选择模型分类".into()),
    }
}
pub(crate) fn hex(bytes: &[u8]) -> String {
    bytes.iter().map(|b| format!("{b:02x}")).collect()
}
fn file_name(provider: &str, file: &RemoteFile) -> Result<String> {
    if !(1..=MAX_WEIGHT).contains(&file.size) {
        return Err("文件大小未知或超过 256 GiB".into());
    }
    let leaf = file.path.rsplit('/').next().unwrap_or("");
    if !leaf.to_ascii_lowercase().ends_with(".safetensors")
        || file.path.contains(['\\', ':'])
        || file.path.split('/').any(|s| matches!(s, "" | "." | ".."))
    {
        return Err("只支持模型仓库中的 safetensors 文件".into());
    }
    let stem = &leaf[..leaf.len() - ".safetensors".len()];
    let name = if matches!(
        stem,
        "model" | "pytorch_model" | "diffusion_pytorch_model" | "pytorch_lora_weights"
    ) {
        format!("{}-{stem}", file.repo.rsplit('/').next().unwrap_or(""))
    } else {
        stem.to_owned()
    };
    let label: String = name
        .chars()
        .filter(|c| c.is_alphanumeric() || "_.-".contains(*c))
        .take(86)
        .collect();
    let label = label.trim_matches('.');
    if label.is_empty() {
        return Err("模型文件名称无效".into());
    }
    if let Some(sha) = &file.sha256
        && (sha.len() != 64 || !sha.bytes().all(|b| b.is_ascii_hexdigit()))
    {
        return Err("远端校验值无效".into());
    }
    let version = file.sha256.as_deref().unwrap_or(&file.revision);
    let identity = json!([provider, file.repo, file.path, version, file.size]);
    let key = digest::digest(&SHA256, identity.to_string().as_bytes());
    // A single safe Windows filename. No component from the remote path is joined directly.
    Ok(format!(
        "{}-{}.safetensors",
        label.replace('.', "_"),
        hex(&key.as_ref()[..8])
    ))
}
pub(crate) fn handle_file(path: &Path, partial: bool) -> Result<File> {
    let f = OpenOptions::new()
        .read(true)
        .write(partial)
        .create(partial)
        .truncate(false)
        .share_mode(if partial { 0 } else { 1 })
        .custom_flags(FILE_FLAG_OPEN_REPARSE_POINT)
        .open(path)
        .map_err(disk_error)?;
    let meta = f.metadata().map_err(disk_error)?;
    if !meta.is_file() || meta.file_attributes() & 0x400 != 0 || !outputs::single_link(&f) {
        return Err("模型路径包含链接，已停止写入".into());
    }
    Ok(f)
}
fn publish(part: &Path, target: &Path) -> Result<()> {
    // SAFETY: both filenames are NUL terminated. MoveFileW refuses existing targets.
    if unsafe { MoveFileW(wide(part).as_ptr(), wide(target).as_ptr()) } == 0 {
        return Err(disk_error(io::Error::last_os_error()));
    }
    Ok(())
}

fn allowed(provider: &str, url: &Url) -> bool {
    let domains: &[&str] = match provider {
        "hf" => &["huggingface.co", "hf.co"],
        "modelscope" => &["modelscope.cn"],
        _ => return false,
    };
    url.scheme() == "https"
        && url.port().is_none()
        && url.username().is_empty()
        && url.password().is_none()
        && url.host_str().is_some_and(|h| {
            domains
                .iter()
                .any(|d| h == *d || h.ends_with(&format!(".{d}")))
        })
}
fn fetch(
    source: &Source,
    provider: &str,
    remote: &RemoteFile,
    offset: u64,
) -> Result<ureq::Response> {
    let agent = ureq::AgentBuilder::new()
        .redirects(0)
        .timeout_connect(Duration::from_secs(15))
        .timeout_read(Duration::from_secs(45))
        .timeout_write(Duration::from_secs(20))
        .build();
    let mut url = source.url(remote)?;
    for hop in 0..=6 {
        check_pause()?;
        if !allowed(provider, &url) {
            return Err("下载重定向离开了所选平台的 HTTPS 域名，已中止".into());
        }
        let mut req = agent
            .get(url.as_str())
            .set("Accept-Encoding", "identity")
            .set(
                "User-Agent",
                concat!("MatrStudio/", env!("CARGO_PKG_VERSION")),
            );
        if hop == 0 {
            req = source.authorize(req)
        }
        if offset != 0 {
            req = req.set("Range", &format!("bytes={offset}-"))
        }
        let resp = req.call().map_err(|e| match e {
            ureq::Error::Status(401 | 403, _) => "下载未授权，请检查平台令牌和模型许可".into(),
            ureq::Error::Status(429, _) => "下载请求过于频繁，请稍后继续".into(),
            ureq::Error::Status(status, _) => {
                format!("下载请求失败（HTTP {status}），请重新获取文件列表后重试")
            }
            ureq::Error::Transport(_) => "无法连接模型下载服务，请检查网络后继续下载".into(),
        })?;
        if !matches!(resp.status(), 301 | 302 | 303 | 307 | 308) {
            return Ok(resp);
        }
        url = url
            .join(
                resp.header("Location")
                    .ok_or("模型服务返回无效的跳转地址")?,
            )
            .map_err(|_| "无法解析下载地址")?;
    }
    Err("模型服务重定向次数过多".into())
}
pub(crate) fn response_offset(response: &ureq::Response, offset: u64, total: u64) -> Result<u64> {
    if response
        .header("Content-Encoding")
        .is_some_and(|s| !s.eq_ignore_ascii_case("identity"))
        || response
            .header("Content-Type")
            .is_some_and(|s| s.to_ascii_lowercase().starts_with("text/"))
    {
        return Err("平台未返回二进制模型文件，请确认访问权限".into());
    }
    let start = match response.status() {
        200 => 0,
        206 if response.header("Content-Range")
            == Some(format!("bytes {offset}-{}/{total}", total - 1).as_str()) =>
        {
            offset
        }
        _ => return Err("平台返回的分段范围有误，已保留下载进度".into()),
    };
    if response
        .header("Content-Length")
        .is_some_and(|s| s.parse::<u64>().ok() != total.checked_sub(start))
    {
        return Err("模型大小已变化，请刷新文件列表".into());
    }
    Ok(start)
}

fn transfer(response: ureq::Response, file: &mut File, total: u64, offset: u64) -> Result<()> {
    let from = response_offset(&response, offset, total)?;
    if from != offset {
        file.set_len(0).map_err(disk_error)?;
    }
    file.seek(io::SeekFrom::Start(from)).map_err(disk_error)?;
    let mut body = response.into_reader().take(total - from + 1);
    let mut received = from;
    let mut buf = vec![0; 256 * 1024];
    let mut sample = (Instant::now(), received);
    {
        let mut m = manager();
        m.status["state"] = json!("downloading");
        m.status["received"] = json!(received);
    }
    loop {
        check_pause()?;
        let n = body
            .read(&mut buf)
            .map_err(|_| "网络中断，已保留下载进度，请重试")?;
        if n == 0 {
            break;
        }
        received += n as u64;
        if received > total {
            file.set_len(0).map_err(disk_error)?;
            return Err("实际文件超过声明的大小，已停止下载".into());
        }
        file.write_all(&buf[..n]).map_err(disk_error)?;
        let elapsed = sample.0.elapsed();
        if elapsed >= Duration::from_millis(250) || received == total {
            let mut m = manager();
            m.status["received"] = json!(received);
            if elapsed >= Duration::from_millis(250) {
                m.status["speed"] =
                    json!(((received - sample.1) as f64 / elapsed.as_secs_f64()) as u64);
                sample = (Instant::now(), received);
            }
        }
    }
    file.sync_all().map_err(disk_error)?;
    if received != total {
        return Err("下载文件不完整，已保留下载进度，请继续下载".into());
    }
    Ok(())
}

fn verify(file: &mut File, remote: &RemoteFile) -> Result<()> {
    check_pause()?;
    if file.metadata().map_err(disk_error)?.len() != remote.size {
        return Err("权重文件大小不匹配".into());
    }
    weights::validate(file)?;
    if let Some(sha) = &remote.sha256 {
        file.rewind().map_err(disk_error)?;
        let mut digest = digest::Context::new(&SHA256);
        let mut buf = vec![0; 1024 * 1024];
        loop {
            check_pause()?;
            let count = file.read(&mut buf).map_err(disk_error)?;
            if count == 0 {
                break;
            }
            digest.update(&buf[..count]);
        }
        if !hex(digest.finish().as_ref()).eq_ignore_ascii_case(sha) {
            return Err("SHA-256 不匹配，文件未安装，请重新下载".into());
        }
    }
    Ok(())
}

fn snapshot() -> Value {
    let mut m = manager();
    if m.status.is_null() {
        m.status = read_local(LAST).unwrap_or_default();
        if m.status.is_null() {
            m.status = json!({"state":"idle"});
        }
    }
    m.status.clone()
}
fn partial_length(dir: &Path, kind: &str, name: &str) -> Option<u64> {
    if name.is_empty()
        || !name
            .chars()
            .all(|c| c.is_alphanumeric() || "_.-".contains(c))
    {
        return None;
    }
    let path = dir.join(group(kind).ok()?).join(format!("{name}.part"));
    fs::symlink_metadata(path)
        .ok()
        .filter(|m| m.is_file() && m.file_attributes() & 0x400 == 0)
        .map(|m| m.len())
}

fn install(provider: &str, source: &Source, kind: &str, remote: &RemoteFile) -> Result<Value> {
    let base = root()?;
    let folder = base.join(group(kind)?);
    let name = file_name(provider, remote)?;
    ensure_dir(&folder)?;
    let target = folder.join(&name);
    let part = folder.join(format!("{name}.part"));
    let total = remote.size;
    let existing = target.try_exists().map_err(disk_error)?;
    let mut f = handle_file(if existing { &target } else { &part }, !existing)?;
    let mut offset = f.metadata().map_err(disk_error)?.len();
    // Only resume against a stable revision or a provider checksum.
    if !existing
        && (offset > total
            || remote.sha256.is_none()
                && !(remote.revision.len() >= 32
                    && remote.revision.bytes().all(|b| b.is_ascii_hexdigit())))
    {
        f.set_len(0).map_err(disk_error)?;
        offset = 0;
    }
    {
        let mut m = manager();
        m.status["received"] = json!(offset);
        m.status["total"] = json!(total);
        let mut resume = m.status.clone();
        resume["state"] = json!("paused");
        resume["partial"] = json!(name);
        store(LAST, &resume)?;
    }
    if !existing && offset < total {
        if free_space(&folder).is_some_and(|n| n < total - offset) {
            return Err("磁盘可用空间不足，请更改安装目录".into());
        }
        let data = fetch(source, provider, remote, offset)?;
        check_pause()?;
        transfer(data, &mut f, total, offset)?;
    }
    {
        let mut m = manager();
        m.status["state"] = json!("verifying");
        m.status["received"] = json!(total);
    }
    if let Err(error) = verify(&mut f, remote) {
        if existing {
            return Err(format!("同名文件未通过验证，已保留原文件。{error}"));
        }
        if !manager().pause {
            f.set_len(0).map_err(disk_error)?
        }
        return Err(error);
    }
    drop(f);
    if !existing {
        publish(&part, &target)?;
    }
    let mut model = catalog::install(&target, &base, kind)?;
    // Keep a readable title and the upstream identity separate from the unique disk filename.
    let label = model["name"]
        .as_str()
        .and_then(|n| n.rsplit_once('-'))
        .map(|(base, _)| base.to_owned());
    if let Some(label) = label {
        model["name"] = json!(label)
    }
    if model["family"] == "未识别"
        && let Some(family) = catalog::infer_family(&remote.repo)
    {
        model["family"] = json!(family);
    }
    if kind == "checkpoint"
        && (remote
            .path
            .to_ascii_lowercase()
            .split('/')
            .any(|part| matches!(part, "transformer" | "unet" | "diffusion_models"))
            || matches!(
                model["family"].as_str(),
                Some("MiniMax H3" | "Wan 2.1" | "Wan 2.2")
            ))
    {
        model["component"] = json!("diffusion_model");
    }
    if let Some((family, role)) = remote
        .sha256
        .as_deref()
        .and_then(|sha| crate::components::identify(sha, kind))
    {
        model["family"] = json!(family);
        model["name"] = json!(format!("{family} · {role}"));
    }
    model["origin"] = json!({"provider":provider,"repo":remote.repo,"path":remote.path,"revision":remote.revision,"sha256":remote.sha256});
    Ok(model)
}

fn field<'a>(input: &'a Value, key: &str) -> Result<&'a str> {
    input[key]
        .as_str()
        .filter(|s| !s.is_empty() && s.len() <= 2048)
        .ok_or_else(|| "请检查平台、仓库和文件名".into())
}
fn begin(input: &Value, source: &Source, provider: &str) -> Result<Value> {
    let kind = field(input, "kind")?;
    group(kind)?;
    let repo = field(input, "repo")?;
    let path = field(input, "path")?;
    let remote = {
        let mut m = manager();
        if m.running {
            return Err("请先完成或暂停当前下载".into());
        }
        let remote = m
            .listings
            .iter()
            .rev()
            .filter(|l| l.provider == provider)
            .flat_map(|l| l.files.iter())
            .find(|f| f.repo == repo && f.path == path)
            .cloned()
            .ok_or("请重新打开模型仓库并选择文件")?;
        m.running = true;
        m.pause = false;
        m.status = json!({"state":"preparing","repo":repo,"path":path,"provider":provider,"kind":kind,"total":remote.size,"received":0});
        remote
    };
    // Runs on a native IPC worker, not the WebView's UI thread. No credentials
    // are stored in the manager, the retry descriptor, or the model registry.
    let result = install(provider, source, kind, &remote);
    let mut m = manager();
    m.running = false;
    m.status["speed"] = json!(0);
    match result {
        Ok(model) => {
            m.status["state"] = json!("done");
            m.status["verified"] = json!(remote.sha256.is_some());
            m.status["model"] = model;
        }
        Err(error) => {
            if let Ok(dir) = root()
                && let Ok(name) = file_name(provider, &remote)
            {
                m.status["received"] = json!(partial_length(&dir, kind, &name).unwrap_or(0));
            }
            if m.pause {
                m.status["state"] = json!("paused");
            } else {
                m.status["state"] = json!("failed");
                m.status["error"] = json!(error);
            }
        }
    }
    // A completed download remains recoverable until the view has persisted the index.
    let _ = store(LAST, &m.status);
    Ok(m.status.clone())
}
pub(crate) fn cache_listing(provider: &str, files: Vec<RemoteFile>) {
    let mut m = manager();
    if m.listings.len() >= 8 {
        m.listings.pop_front();
    }
    m.listings.push_back(Listing {
        provider: provider.into(),
        files,
    });
}
pub fn handle(input: &Value) -> Result<Value> {
    let op = field(input, "op")?;
    match op {
        "directory" | "choose" => return directory(op == "choose"),
        "status" => {
            let mut status = snapshot();
            if let (Some(name), Some(kind)) = (status["partial"].as_str(), status["kind"].as_str())
                && let Ok(dir) = root()
            {
                status["received"] = json!(partial_length(&dir, kind, name).unwrap_or(0));
            }
            return Ok(status);
        }
        "pause" => {
            let mut m = manager();
            if m.running && m.status["state"] != "verifying" {
                m.pause = true;
            }
            return Ok(Value::Bool(m.pause));
        }
        "ack" => {
            let m = manager();
            if !m.running && m.status["state"] == "done" && m.status["model"]["id"] == input["id"] {
                store(LAST, &Value::Null)?;
            }
            return Ok(Value::Null);
        }
        _ => (),
    }
    let provider = field(input, "provider")?;
    let source = Source::new(provider, input["token"].as_str().unwrap_or_default())?;
    match op {
        "search" => source.search(field(input, "q")?),
        "files" => {
            let files = source.files(field(input, "repo")?)?;
            let response = json!({"files":files});
            cache_listing(provider, files);
            Ok(response)
        }
        "start" => begin(input, &source, provider),
        _ => Err("无效的模型下载操作".into()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn remote() -> RemoteFile {
        RemoteFile {
            repo: "demo/SDXL".into(),
            path: "vae/model.safetensors".into(),
            size: 512,
            sha256: Some("a".repeat(64)),
            revision: "b".repeat(40),
        }
    }
    #[test]
    fn provider_and_path_boundaries() {
        let valid = |provider, url: &str| allowed(provider, &Url::parse(url).unwrap());
        assert!(valid("hf", "https://us.aws.cdn.hf.co/file"));
        assert!(valid(
            "modelscope",
            "https://cdn-lfs-cn-1.modelscope.cn/file"
        ));
        for url in [
            "https://not-hf.co/",
            "https://hf.co.example.org/",
            "http://hf.co/",
            "https://x@hf.co/",
            "https://modelscope.cn/",
            "https://localhost/",
        ] {
            assert!(!valid("hf", url))
        }
        let mut f = remote();
        let name = file_name("hf", &f).unwrap();
        assert!(name.starts_with("SDXL-model-") && name.ends_with(".safetensors"));
        assert_ne!(name, file_name("modelscope", &f).unwrap());
        f.sha256 = Some("b".repeat(64));
        assert_ne!(name, file_name("hf", &f).unwrap());
        for bad in [
            "../../test.safetensors",
            "data.py",
            "a\\bad.safetensors",
            "bad:stream.safetensors",
        ] {
            f.path = bad.into();
            assert!(file_name("hf", &f).is_err());
        }
        assert!(group("../").is_err());
    }
    #[test]
    fn require_consistent_http_ranges() {
        for (status, extra, expected) in [
            (
                206,
                "Content-Range: bytes 50-99/100\r\nContent-Length: 50",
                Some(50),
            ),
            (206, "Content-Range: bytes 49-99/100", None),
            (206, "Content-Range: bytes 50-99/110", None),
            (
                206,
                "Content-Range: bytes 50-99/100\r\nContent-Length: 49",
                None,
            ),
            (200, "Content-Length: 100", Some(0)),
            (200, "Content-Length: 50", None),
            (200, "Content-Type: text/html", None),
            (200, "Content-Encoding: gzip", None),
            (302, "Content-Length: 100", None),
        ] {
            let resp = format!("HTTP/1.1 {status} OK\r\n{extra}\r\n\r\n")
                .parse::<ureq::Response>()
                .unwrap();
            assert_eq!(response_offset(&resp, 50, 100).ok(), expected);
        }
    }
    fn scratch() -> PathBuf {
        env::temp_dir().join(format!(
            "matr-weight-{}-{}.tmp",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ))
    }
    #[test]
    fn checksum_and_existing_file_enforced() {
        let path = scratch();
        let existing = scratch().with_extension("existing");
        let mut out = File::create_new(&path).unwrap();
        let header = br#"{"x":{"dtype":"U8","shape":[1],"data_offsets":[0,1]}}"#;
        let mut data = (header.len() as u64).to_le_bytes().to_vec();
        data.extend_from_slice(header);
        data.push(8);
        out.write_all(&data).unwrap();
        let mut f = remote();
        f.size = data.len() as u64;
        assert!(verify(&mut out, &f).unwrap_err().contains("SHA-256"));
        f.sha256 = Some(hex(digest::digest(&SHA256, &data).as_ref()));
        verify(&mut out, &f).unwrap();
        drop(out);
        File::create_new(&existing).unwrap();
        assert!(publish(&path, &existing).is_err());
        assert_eq!(fs::metadata(&existing).unwrap().len(), 0);
        fs::remove_file(&path).unwrap();
        fs::remove_file(&existing).unwrap();
    }
    #[test]
    #[ignore = "downloads two small public weights to temporary files and tests range recovery"]
    fn public_weights() -> Result<()> {
        for (provider, repo, path) in [
            (
                "hf",
                "Narsil/tiny-stable-diffusion-torch",
                "text_encoder/pytorch_model.safetensors",
            ),
            (
                "modelscope",
                "katuni4ka/tiny-random-ltx-video",
                "text_encoder/model.safetensors",
            ),
        ] {
            let source = Source::new(provider, "")?;
            let weight = source
                .files(repo)?
                .into_iter()
                .find(|w| w.path == path)
                .ok_or("missing test fixture")?;
            assert!(weight.size < 1024 * 1024 && weight.sha256.is_some());
            let part = scratch();
            let mut file = File::create_new(&part).map_err(disk_error)?;
            manager().status = json!({});
            let half = weight.size / 2;
            let first = fetch(&source, provider, &weight, 0)?;
            assert_eq!(response_offset(&first, 0, weight.size)?, 0);
            io::copy(&mut first.into_reader().take(half), &mut file).map_err(disk_error)?;
            let second = fetch(&source, provider, &weight, half)?;
            let code = second.status();
            transfer(second, &mut file, weight.size, half)?;
            verify(&mut file, &weight)?;
            drop(file);
            fs::remove_file(part).map_err(disk_error)?;
            println!(
                "{provider}: {} bytes, resumed with HTTP {code}, SHA-256 and safetensors verified",
                weight.size
            );
        }
        Ok(())
    }
}
