//! A stable, user-confirmed updater. The client contains only a verification key.
//! The default source is the public GitHub updates branch, accessible without Git.
//! MATR_UPDATE_FEED selects an HTTPS mirror or explicitly opts into private Git.
use base64::{Engine, engine::general_purpose::STANDARD as B64};
use ring::{
    digest::{self, SHA256},
    rand::{SecureRandom, SystemRandom},
    signature::{ED25519, UnparsedPublicKey},
};
use semver::Version;
use serde::Deserialize;
use serde_json::{Value, json};
use std::{
    env,
    fs::{self, File, OpenOptions},
    io::{self, Read, Seek, Write},
    os::windows::{
        fs::{MetadataExt, OpenOptionsExt},
        process::CommandExt,
    },
    path::PathBuf,
    process::{Command, Stdio},
    sync::Mutex,
    thread,
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};
use windows_sys::Win32::System::Registry::{
    HKEY_CURRENT_USER, HKEY_LOCAL_MACHINE, RRF_RT_REG_SZ, RegGetValueW,
};

pub const DEFAULT_FEED: &str =
    "https://raw.githubusercontent.com/XiaoZhengRS/Matr-Studio/updates/latest.json";
const PRIVATE_REPO: &str = "https://code.matrcloud.com/matrix-cloud-create/matr-studio.git";
const BRANCH: &str = "refs/heads/updates";
const PUBLIC: &str = include_str!("../ui/update-public.key");
const MAX_MANIFEST: u64 = 64 * 1024;
const MAX_PACKAGE: u64 = 512 * 1024 * 1024;
const CURRENT: &str = env!("CARGO_PKG_VERSION");
static CHECKED: Mutex<Option<Vec<u8>>> = Mutex::new(None);
type Result<T> = std::result::Result<T, String>;

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Envelope {
    payload: String,
    signature: String,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Release {
    product: String,
    channel: String,
    target: String,
    version: String,
    file: String,
    bytes: u64,
    sha256: String,
    notes: String,
}

struct Verified {
    release: Release,
    available: bool,
    fingerprint: Vec<u8>,
}

fn verify_manifest(bytes: &[u8], key: &[u8], current: &str) -> Result<Verified> {
    if bytes.len() as u64 > MAX_MANIFEST {
        return Err("更新清单过大".into());
    }
    let envelope: Envelope =
        serde_json::from_slice(bytes).map_err(|_| "更新清单不是有效的签名封包")?;
    let payload = B64
        .decode(envelope.payload)
        .map_err(|_| "更新清单格式无效")?;
    let signature = B64
        .decode(envelope.signature)
        .map_err(|_| "更新签名格式无效")?;
    UnparsedPublicKey::new(&ED25519, key)
        .verify(&payload, &signature)
        .map_err(|_| "更新清单签名不匹配，已中止更新")?;
    let r: Release = serde_json::from_slice(&payload).map_err(|_| "签名清单不完整")?;
    if r.product != "matr-studio" || r.channel != "stable" || r.target != "windows-x64" {
        return Err("更新包与当前客户端或发行通道不匹配".into());
    }
    let version = Version::parse(&r.version).map_err(|_| "无效的更新版本号")?;
    if !version.build.is_empty()
        || !version.pre.is_empty()
        || r.file != format!("Matr-Studio-{version}-x64-setup.exe")
    {
        return Err("稳定通道的安装包名称或版本号无效".into());
    }
    if !(1024..=MAX_PACKAGE).contains(&r.bytes)
        || r.notes.len() > 8192
        || r.sha256.len() != 64
        || !r
            .sha256
            .bytes()
            .all(|b| b.is_ascii_hexdigit() && !b.is_ascii_uppercase())
    {
        return Err("安装包大小、说明或校验值无效".into());
    }
    let local = Version::parse(current).map_err(|_| "无法识别当前版本号")?;
    Ok(Verified {
        available: version.cmp_precedence(&local).is_gt(),
        release: r,
        fingerprint: digest::digest(&SHA256, &payload).as_ref().to_vec(),
    })
}

fn io_err(error: io::Error) -> String {
    format!("处理更新文件失败：{error}")
}

fn local_app_data() -> Result<PathBuf> {
    env::var_os("LOCALAPPDATA")
        .map(PathBuf::from)
        .filter(|p| p.is_absolute())
        .ok_or_else(|| "无法定位本机应用数据目录".into())
}

fn staging() -> Result<PathBuf> {
    let root = local_app_data()?.join("Matr Studio").join("updates");
    fs::create_dir_all(&root).map_err(io_err)?;
    for parent in [&root, root.parent().unwrap()] {
        if fs::symlink_metadata(parent)
            .map_err(io_err)?
            .file_attributes()
            & 0x400
            != 0
        {
            return Err("拒绝使用重解析点作为更新目录".into());
        }
    }
    let mut nonce = [0u8; 16];
    SystemRandom::new()
        .fill(&mut nonce)
        .map_err(|_| "无法创建独立的更新目录")?;
    let dir = root.join(format!("{:032x}", u128::from_le_bytes(nonce)));
    fs::create_dir(&dir).map_err(io_err)?;
    Ok(dir)
}

fn git_path() -> Result<PathBuf> {
    let mut roots = vec![];
    for hive in [HKEY_LOCAL_MACHINE, HKEY_CURRENT_USER] {
        let mut buf = [0u16; 1024];
        let mut len = std::mem::size_of_val(&buf) as u32;
        // SAFETY: both strings are NUL terminated and len is the byte capacity of buf.
        let status = unsafe {
            RegGetValueW(
                hive,
                windows_sys::w!("SOFTWARE\\GitForWindows"),
                windows_sys::w!("InstallPath"),
                RRF_RT_REG_SZ,
                std::ptr::null_mut(),
                buf.as_mut_ptr().cast(),
                &mut len,
            )
        };
        if status == 0 {
            roots.push(PathBuf::from(
                String::from_utf16_lossy(&buf[..len as usize / 2]).trim_end_matches('\0'),
            ));
        }
    }
    if let Some(base) = env::var_os("ProgramFiles") {
        roots.push(PathBuf::from(base).join("Git"))
    }
    roots.push(local_app_data()?.join("Programs/Git"));
    roots
        .into_iter()
        .filter(|d| d.is_absolute())
        .map(|d| d.join("cmd/git.exe"))
        .find(|p| p.is_file())
        .ok_or_else(|| "私有更新通道需要 Git for Windows，或由管理员配置 HTTPS 更新地址".into())
}

// Never check out a tree or execute hooks from a downloaded repository.
// Only authenticated, non-interactive access to the fixed HTTPS origin is allowed.
struct GitSource {
    dir: PathBuf,
    binary: PathBuf,
}
impl Drop for GitSource {
    fn drop(&mut self) {
        // This random private directory was created exclusively by staging().
        let _ = fs::remove_dir_all(&self.dir);
    }
}
impl GitSource {
    fn open() -> Result<Self> {
        let source = Self {
            binary: git_path()?,
            dir: staging()?,
        };
        source.run(&["init", "--quiet", "--bare", "--template=", "."], None)?;
        source.run(&["remote", "add", "origin", PRIVATE_REPO], None)?;
        if source.text(&["ls-remote", "--get-url", "origin"])? != PRIVATE_REPO {
            return Err("更新仓库地址被重写，已停止检查".into());
        }
        source.run(&["config", "remote.origin.promisor", "true"], None)?;
        source.run(
            &["config", "remote.origin.partialclonefilter", "blob:none"],
            None,
        )?;
        source.run(
            &[
                "fetch",
                "--no-auto-gc",
                "--no-tags",
                "--quiet",
                "--no-recurse-submodules",
                "--depth=1",
                "--filter=blob:none",
                "origin",
                &format!("{BRANCH}:{BRANCH}"),
            ],
            None,
        )?;
        Ok(source)
    }
    fn run(&self, args: &[&str], out: Option<File>) -> Result<()> {
        let mut cmd = Command::new(&self.binary);
        for (name, _) in env::vars_os() {
            if name.to_string_lossy().to_uppercase().starts_with("GIT_") {
                cmd.env_remove(name);
            }
        }
        cmd.current_dir(&self.dir)
            .env_remove("MATR_VERSE_API_KEY")
            .env("GIT_ALLOW_PROTOCOL", "https")
            .env("GIT_TERMINAL_PROMPT", "0")
            .env("GIT_ASKPASS", "")
            .env("GCM_INTERACTIVE", "Never")
            .args([
                "-c",
                "core.hooksPath=disabled-hooks",
                "-c",
                "credential.interactive=false",
                "-c",
                "http.followRedirects=false",
                "-c",
                "http.sslVerify=true",
                "-c",
                "gc.auto=0",
                "-c",
                "fetch.fsckObjects=true",
            ])
            .args(args)
            .stdin(Stdio::null())
            .stderr(Stdio::null())
            .stdout(out.map(Stdio::from).unwrap_or_else(Stdio::null))
            .creation_flags(0x0800_0000);
        let mut child = cmd.spawn().map_err(|_| "无法启动本机 Git")?;
        let start = Instant::now();
        loop {
            match child.try_wait().map_err(io_err)? {
                Some(status) if status.success() => return Ok(()),
                Some(_) => {
                    return Err(
                        "无法读取私有更新通道，请检查 Git 登录权限、网络和 updates 分支".into(),
                    );
                }
                None if start.elapsed() > Duration::from_secs(120) => {
                    let _ = child.kill();
                    let _ = child.wait();
                    return Err("读取更新超时，请稍后重试".into());
                }
                None => thread::sleep(Duration::from_millis(35)),
            }
        }
    }
    fn text(&self, args: &[&str]) -> Result<String> {
        let mut capture = File::create_new(self.dir.join("response.tmp")).map_err(io_err)?;
        self.run(args, Some(capture.try_clone().map_err(io_err)?))?;
        capture.rewind().map_err(io_err)?;
        let mut value = String::new();
        capture
            .take(2048)
            .read_to_string(&mut value)
            .map_err(io_err)?;
        fs::remove_file(self.dir.join("response.tmp")).map_err(io_err)?;
        Ok(value.trim().to_string())
    }
    fn blob(&self, name: &str, limit: u64, target: &File) -> Result<()> {
        let object = format!("{BRANCH}:{name}");
        let bytes = self
            .text(&["cat-file", "-s", &object])?
            .parse::<u64>()
            .map_err(|_| "无法查询更新文件大小")?;
        if bytes == 0 || bytes > limit {
            return Err("仓库中的更新文件大小异常".into());
        }
        self.run(
            &["cat-file", "blob", &object],
            Some(target.try_clone().map_err(io_err)?),
        )
    }
}

enum Source {
    Git(GitSource),
    Https(String),
}

fn configured_source(setting: &str) -> Result<Source> {
    // Git can invoke local credential helpers. Never enter it on a public feed error.
    match setting.trim() {
        "private" => GitSource::open().map(Source::Git),
        "" => https_root(DEFAULT_FEED).map(Source::Https),
        feed => https_root(feed).map(Source::Https),
    }
}

fn https_root(feed: &str) -> Result<String> {
    let root = feed
        .strip_suffix("latest.json")
        .filter(|s| s.ends_with('/'))
        .ok_or("更新地址必须以 /latest.json 结尾")?;
    let authority = root
        .strip_prefix("https://")
        .and_then(|s| s.split('/').next())
        .unwrap_or("");
    if authority.is_empty()
        || root.contains(['?', '#', '\\', '@'])
        || root.chars().any(|c| c.is_control() || c.is_whitespace())
    {
        return Err("请使用不含凭据的 HTTPS 更新地址".into());
    }
    Ok(root.to_string())
}

fn http_fetch(base: &str, name: &str, limit: u64, mut dest: impl Write) -> Result<()> {
    let url = format!("{base}{name}");
    let public = DEFAULT_FEED.strip_suffix("latest.json") == Some(base);
    let agent = ureq::AgentBuilder::new()
        .redirects(0)
        .https_only(true)
        .timeout_connect(Duration::from_secs(10))
        .timeout(Duration::from_secs(if name == "latest.json" {
            20
        } else {
            300
        }))
        .build();
    let mut attempts = 0;
    let response = loop {
        // Refresh the mutable manifest, and tolerate transient GitHub CDN failures
        // before writing any bytes. Never send custom feed URLs to another host.
        let target = if public && (name == "latest.json" || attempts > 0) {
            let now = SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap_or_default();
            format!("{url}?check={}", now.as_millis())
        } else {
            url.clone()
        };
        match agent.get(&target).set("Cache-Control", "no-cache").call() {
            Ok(response) => break response,
            Err(ureq::Error::Status(500..=599, _) | ureq::Error::Transport(_))
                if public && attempts < 2 =>
            {
                attempts += 1;
                thread::sleep(Duration::from_millis(500 * attempts));
            }
            Err(ureq::Error::Status(code, _)) => {
                return Err(format!("更新站请求失败（HTTP {code}），请稍后重试"));
            }
            Err(_) => return Err("HTTPS 更新请求失败，请检查地址、证书和网络".into()),
        }
    };
    if response.status() != 200
        || response
            .header("Content-Length")
            .and_then(|v| v.parse::<u64>().ok())
            .is_some_and(|n| n > limit)
    {
        return Err("更新站返回了异常状态或文件大小".into());
    }
    if io::copy(&mut response.into_reader().take(limit + 1), &mut dest).map_err(io_err)? > limit {
        return Err("更新文件超过允许大小".into());
    }
    Ok(())
}

fn retrieve() -> Result<(Source, Verified)> {
    let mut data = vec![];
    let source = configured_source(&env::var("MATR_UPDATE_FEED").unwrap_or_default())?;
    match &source {
        Source::Https(root) => http_fetch(root, "latest.json", MAX_MANIFEST, &mut data)?,
        Source::Git(git) => {
            let mut file = File::create_new(git.dir.join("manifest.tmp")).map_err(io_err)?;
            git.blob("latest.json", MAX_MANIFEST, &file)?;
            file.rewind().map_err(io_err)?;
            file.take(MAX_MANIFEST + 1)
                .read_to_end(&mut data)
                .map_err(io_err)?;
        }
    }
    let key = B64.decode(PUBLIC.trim()).map_err(|_| "内置更新公钥无效")?;
    Ok((source, verify_manifest(&data, &key, CURRENT)?))
}

pub fn check() -> Result<Value> {
    let mut checked = CHECKED.try_lock().map_err(|_| "正在处理更新，请稍候")?;
    *checked = None;
    let (_, verified) = retrieve()?;
    if verified.available {
        *checked = Some(verified.fingerprint)
    }
    let r = verified.release;
    Ok(
        json!({"available":verified.available,"current":CURRENT,"version":r.version,"notes":r.notes,"bytes":r.bytes}),
    )
}

fn verify_installer(file: &mut (impl Read + Seek), release: &Release) -> Result<()> {
    file.rewind().map_err(io_err)?;
    let mut hash = digest::Context::new(&SHA256);
    let mut buf = [0; 64 * 1024];
    let mut total = 0u64;
    loop {
        let n = file.read(&mut buf).map_err(io_err)?;
        if n == 0 {
            break;
        }
        total += n as u64;
        if total > release.bytes {
            return Err("安装包超出了已签名的长度".into());
        }
        hash.update(&buf[..n]);
    }
    let hex = hash
        .finish()
        .as_ref()
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect::<String>();
    if total != release.bytes || hex != release.sha256 {
        return Err("安装包不完整或校验不匹配，已取消安装".into());
    }
    Ok(())
}

fn download(source: Source, r: &Release, path: &std::path::Path) -> Result<()> {
    let mut file = File::create_new(path).map_err(io_err)?;
    match source {
        Source::Https(base) => http_fetch(&base, &r.file, r.bytes, &mut file)?,
        Source::Git(repo) => repo.blob(&r.file, r.bytes, &file)?,
    }
    file.sync_all().map_err(io_err)?;
    verify_installer(&mut file, r)
}

pub fn install(expected: &str) -> Result<()> {
    let mut checked = CHECKED.try_lock().map_err(|_| "正在处理更新，请稍候")?;
    let fingerprint = checked.as_ref().ok_or("请先检查更新并确认版本")?;
    let (source, verified) = retrieve()?;
    let r = verified.release;
    if !verified.available || r.version != expected || fingerprint != &verified.fingerprint {
        return Err("更新版本或内容已变更，请重新检查并确认".into());
    }
    let dir = staging()?;
    let destination = dir.join(&r.file);
    let temp = dir.join("setup.part");
    let result = (|| {
        download(source, &r, &temp)?;
        fs::rename(&temp, &destination).map_err(io_err)?;
        // Verify the final bytes under a read-only sharing lock until CreateProcess.
        let mut locked = OpenOptions::new()
            .read(true)
            .share_mode(1)
            .open(&destination)
            .map_err(io_err)?;
        verify_installer(&mut locked, &r)?;
        Command::new(&destination)
            .env_remove("MATR_VERSE_API_KEY")
            .current_dir(&dir)
            .arg("/UPDATE")
            .spawn()
            .map_err(|_| "无法启动已验证的安装包")?;
        Ok(())
    })();
    if result.is_err() {
        let _ = fs::remove_file(&temp);
        let _ = fs::remove_file(&destination);
        let _ = fs::remove_dir(&dir);
    } else {
        *checked = None
    }
    result
}

#[cfg(test)]
mod tests {
    use super::*;
    use ring::signature::{Ed25519KeyPair, KeyPair};
    use std::io::Cursor;

    /// Operator check after publishing. Uses the actual channel and public key,
    /// downloads only to a scratch file and never starts the installer.
    #[test]
    #[ignore = "explicit online check of the published release"]
    fn verify_published_release() -> Result<()> {
        let (source, verified) = retrieve()?;
        let r = verified.release;
        if r.version != CURRENT {
            return Err(format!("通道当前为 {}，期望版本 {CURRENT}", r.version));
        }
        let dir = staging()?;
        let path = dir.join("published.part");
        let status = download(source, &r, &path);
        let _ = fs::remove_file(path);
        let _ = fs::remove_dir(dir);
        status?;
        println!(
            "已验证发布签名及文件 {}  {} bytes  SHA-256 {}",
            r.file, r.bytes, r.sha256
        );
        Ok(())
    }

    fn fixture() -> (Ed25519KeyPair, Value) {
        let pair = Ed25519KeyPair::from_seed_unchecked(&[5u8; 32]).unwrap();
        let sha = digest::digest(&SHA256, &[3; 1024])
            .as_ref()
            .iter()
            .map(|b| format!("{b:02x}"))
            .collect::<String>();
        (
            pair,
            json!({"product":"matr-studio","channel":"stable","target":"windows-x64","version":"1.0.0","file":"Matr-Studio-1.0.0-x64-setup.exe","bytes":1024,"sha256":sha,"notes":"测试"}),
        )
    }
    fn envelope(pair: &Ed25519KeyPair, release: &Value) -> Vec<u8> {
        let raw = serde_json::to_vec(release).unwrap();
        serde_json::to_vec(
            &json!({"payload":B64.encode(&raw),"signature":B64.encode(pair.sign(&raw))}),
        )
        .unwrap()
    }
    #[test]
    fn signature_and_version_are_enforced() {
        let (key, r) = fixture();
        let msg = envelope(&key, &r);
        let public = key.public_key().as_ref();
        assert!(verify_manifest(&msg, public, "0.5.1").unwrap().available);
        assert!(!verify_manifest(&msg, public, "1.0.0").unwrap().available);
        assert!(!verify_manifest(&msg, public, "2.0.0").unwrap().available);
        let mut broken: Value = serde_json::from_slice(&msg).unwrap();
        broken["payload"] = json!(B64.encode(b"{}"));
        assert!(verify_manifest(&serde_json::to_vec(&broken).unwrap(), public, "0.5.1").is_err());
        assert!(verify_manifest(&msg, &[0; 32], "0.5.1").is_err());
        assert_eq!(B64.decode(PUBLIC.trim()).unwrap().len(), 32);
    }
    #[test]
    fn only_expected_platform_and_bounded_package_name() {
        let (key, r) = fixture();
        for (field, value) in [
            ("target", json!("linux-arm64")),
            ("product", json!("foreign")),
            ("channel", json!("dev")),
            ("file", json!("../unsafe.exe")),
            ("version", json!("2.0.0")),
            ("bytes", json!(MAX_PACKAGE + 1)),
            ("sha256", json!("unverified")),
        ] {
            let mut changed = r.clone();
            changed[field] = value;
            assert!(
                verify_manifest(
                    &envelope(&key, &changed),
                    key.public_key().as_ref(),
                    "0.5.1"
                )
                .is_err()
            );
        }
    }
    #[test]
    fn installer_integrity_and_length() {
        let (_, r) = fixture();
        let release: Release = serde_json::from_value(r).unwrap();
        assert!(verify_installer(&mut Cursor::new([3; 1024]), &release).is_ok());
        assert!(verify_installer(&mut Cursor::new([3; 1023]), &release).is_err());
        assert!(verify_installer(&mut Cursor::new([3; 1025]), &release).is_err());
        assert!(verify_installer(&mut Cursor::new([4; 1024]), &release).is_err());
    }
    #[test]
    fn public_github_by_default_without_git_or_credentials() {
        for setting in ["", "   "] {
            let Source::Https(root) = configured_source(setting).unwrap() else {
                panic!("default updater must not require Git");
            };
            assert_eq!(
                root,
                "https://raw.githubusercontent.com/XiaoZhengRS/Matr-Studio/updates/"
            );
            assert_eq!(format!("{root}latest.json"), DEFAULT_FEED);
        }
        assert!(matches!(
            configured_source("https://cdn.example/app/latest.json"),
            Ok(Source::Https(root)) if root == "https://cdn.example/app/"
        ));
        assert!(configured_source("private-invalid").is_err());
        assert!(configured_source(PRIVATE_REPO).is_err());
    }
    #[test]
    fn accepts_only_secure_cdn_locations() {
        assert_eq!(
            https_root("https://cdn.example/app/latest.json").unwrap(),
            "https://cdn.example/app/"
        );
        for url in [
            "http://cdn.example/latest.json",
            "https://user@cdn.example/latest.json",
            "file:///latest.json",
            "https://cdn.example/?x=/latest.json",
            "https:///latest.json",
            "https://cdn.example/file.exe",
        ] {
            assert!(https_root(url).is_err());
        }
    }
    #[test]
    fn optional_local_git_reader_needs_no_checkout() {
        let Ok(binary) = git_path() else { return };
        let Ok(dir) = staging() else { return };
        let git = GitSource { binary, dir };
        git.run(&["init", "--bare", "--quiet", "--template=", "."], None)
            .unwrap();
        git.run(&["remote", "add", "origin", PRIVATE_REPO], None)
            .unwrap();
        assert_eq!(
            git.text(&["ls-remote", "--get-url", "origin"]).unwrap(),
            PRIVATE_REPO
        );
        assert_eq!(
            git.text(&["rev-parse", "--is-bare-repository"]).unwrap(),
            "true"
        );
    }
}
