//! Install a pinned upstream runtime, without running a bootstrap script or changing PATH.
use crate::{downloads as disk, engine, gpu, runtime, unpack};
use ring::digest::{Context, SHA256};
use serde_json::{Value, json};
use std::{
    fs::{self, File},
    io::{Read, Seek, SeekFrom, Write},
    path::{Path, PathBuf},
    sync::{
        Mutex,
        atomic::{AtomicBool, Ordering},
    },
    time::{Duration, SystemTime, UNIX_EPOCH},
};
use url::Url;
type Result<T> = std::result::Result<T, String>;

const VERSION: &str = "0.50.0";
const FOLDER: &str = "runtime-directory.json";
const RECEIPT: &str = "runtime-installed.json";

struct Package {
    id: &'static str,
    bytes: u64,
    sha: &'static str,
    description: &'static str,
}
const CUDA13: Package = Package {
    id: "nvidia",
    bytes: 1_970_315_900,
    sha: "ee186ed7678eba4ce4afde6c1d4c0ff8eff708043fa7bf926c2bdb28e7b59f1d",
    description: "Python 3.13 · PyTorch · CUDA 13.0",
};
const CUDA12: Package = Package {
    id: "nvidia_cu126",
    bytes: 1_861_634_192,
    sha: "13708eed38230bd4da56f689d46dea0e9308dcf487381baff997553f46b5d309",
    description: "Python 3.12 · PyTorch · CUDA 12.6",
};
static ACTIVE: AtomicBool = AtomicBool::new(false);
static PAUSE: AtomicBool = AtomicBool::new(false);
static STATUS: Mutex<Value> = Mutex::new(Value::Null);

pub fn busy() -> bool {
    ACTIVE.load(Ordering::Acquire)
}
struct Guard;
impl Drop for Guard {
    fn drop(&mut self) {
        ACTIVE.store(false, Ordering::Release)
    }
}
fn status() -> std::sync::MutexGuard<'static, Value> {
    STATUS.lock().unwrap_or_else(|e| e.into_inner())
}
fn progress(phase: &str, percent: u64, received: u64) {
    let mut s = status();
    s["state"] = json!(phase);
    s["progress"] = json!(percent);
    s["received"] = json!(received);
}
fn version(v: &Value) -> Option<(u32, u32)> {
    let (major, minor) = v.as_str()?.split_once('.')?;
    Some((major.parse().ok()?, minor.parse().ok()?))
}
fn package(g: &Value, device: u32) -> Result<&'static Package> {
    if g["available"] != true {
        return Err("需要可用的 NVIDIA 显卡及驱动，请先安装或更新显卡驱动".into());
    }
    let d = g["devices"]
        .as_array()
        .and_then(|ds| ds.iter().find(|d| d["index"] == device))
        .ok_or("请先选择可用的 NVIDIA 显卡")?;
    let cap = version(&d["compute"]).ok_or("无法识别显卡计算能力，请更新 NVIDIA 驱动")?;
    let cuda = version(&g["cuda"]).ok_or("无法识别驱动 CUDA 版本，请更新 NVIDIA 驱动")?;
    if cap < (5, 0) {
        return Err("当前显卡不支持此版推理环境".into());
    }
    if cuda >= (13, 0) && cap >= (7, 5) {
        return Ok(&CUDA13);
    }
    if cuda >= (12, 6) && cap < (10, 0) {
        return Ok(&CUDA12);
    }
    Err("显卡驱动版本过低，请更新 NVIDIA 驱动后重试".into())
}
fn location() -> Result<PathBuf> {
    let dir = disk::read_local(FOLDER)?;
    Ok(match dir.as_str() {
        Some(s) if Path::new(s).is_absolute() => PathBuf::from(s),
        None if dir.is_null() => disk::data()?.join("runtime"),
        _ => return Err("请重新选择推理环境安装目录".into()),
    })
}
fn archive(root: &Path, p: &Package) -> PathBuf {
    root.join("packages")
        .join(format!("ComfyUI-{VERSION}-{}.7z.part", p.id))
}
fn registered(root: &Path, p: &Package) -> Option<runtime::Runtime> {
    let receipt = disk::read_local(RECEIPT).ok()?;
    let dir = Path::new(receipt["path"].as_str()?);
    if receipt["sha256"] != p.sha || dir.parent() != Some(root) {
        return None;
    }
    let exe = dir.join("python_embeded/python.exe");
    runtime::installed(&dir.join("ComfyUI"), Some(&exe))
}
fn plan(root: &Path, p: &Package) -> Result<Value> {
    disk::ensure_dir(root)?;
    let installed = registered(root, p);
    let managed = installed.as_ref().is_some_and(|rt| {
        runtime::find().is_ok_and(|r| r.root == rt.root && r.python == rt.python)
    });
    let free = disk::free_space(root);
    let received = archive(root, p)
        .metadata()
        .map(|m| m.len())
        .unwrap_or(0)
        .min(p.bytes);
    let required = if installed.is_some() {
        0
    } else {
        p.bytes - received + 6 * 1024 * 1024 * 1024
    };
    let issue = if ["MATR_COMFY_ROOT", "MATR_COMFY_PYTHON"]
        .iter()
        .any(|key| std::env::var_os(key).is_some_and(|v| !v.is_empty()))
    {
        Some("环境变量指定了推理环境，请先取消 MATR_COMFY_ROOT 与 MATR_COMFY_PYTHON 覆盖")
    } else if free.is_some_and(|n| n < required) {
        Some("可用空间不足，请更改安装目录")
    } else {
        None
    };
    Ok(
        json!({"state":if received>0&&installed.is_none(){"paused"}else{"idle"},"version":VERSION,"package":p.description,
        "path":root,"bytes":p.bytes,"received":received,"free":free,"required":required,"ready":issue.is_none(),
        "message":issue.unwrap_or(p.description),"installed":installed.is_some(),"managed":managed}),
    )
}
fn allowed(url: &Url) -> bool {
    url.scheme() == "https"
        && url.username().is_empty()
        && url.password().is_none()
        && url.port().is_none()
        && matches!(
            url.host_str(),
            Some(
                "github.com"
                    | "release-assets.githubusercontent.com"
                    | "objects.githubusercontent.com"
            )
        )
}
fn fetch(p: &Package, offset: u64) -> Result<ureq::Response> {
    let agent = ureq::AgentBuilder::new()
        .redirects(0)
        .timeout_connect(Duration::from_secs(20))
        .timeout_read(Duration::from_secs(60))
        .build();
    let mut url=Url::parse(&format!("https://github.com/Comfy-Org/ComfyUI/releases/download/v{VERSION}/ComfyUI_windows_portable_{}.7z",p.id)).unwrap();
    for _ in 0..6 {
        if !allowed(&url) {
            return Err("安装包跳转到未授权的域名".into());
        }
        let mut req = agent.get(url.as_str()).set("Accept-Encoding", "identity");
        if offset > 0 {
            req = req.set("Range", &format!("bytes={offset}-"))
        }
        let response = req.call().map_err(|err| match err {
            ureq::Error::Status(code, _) => format!("GitHub 安装包请求失败（HTTP {code}）"),
            _ => "无法连接 GitHub，请检查网络后继续安装".to_owned(),
        })?;
        if !matches!(response.status(), 301 | 302 | 303 | 307 | 308) {
            return Ok(response);
        }
        url = url
            .join(response.header("Location").ok_or("缺少安装包地址")?)
            .map_err(|_| "安装包地址错误")?;
    }
    Err("安装包重定向过多".into())
}
fn io(err: std::io::Error) -> String {
    format!("读写推理环境失败，{err}")
}
fn download(file: &mut File, p: &Package) -> Result<bool> {
    let mut n = file.metadata().map_err(io)?.len();
    if n > p.bytes {
        file.set_len(0).map_err(io)?;
        n = 0;
    }
    let mut buf = vec![0u8; 512 * 1024];
    if n < p.bytes {
        progress("downloading", n * 62 / p.bytes, n);
        let res = fetch(p, n)?;
        n = disk::response_offset(&res, n, p.bytes)?;
        file.set_len(n).map_err(io)?;
        file.seek(SeekFrom::Start(n)).map_err(io)?;
        let mut reader = std::io::BufReader::with_capacity(256 * 1024, res.into_reader());
        while n < p.bytes {
            if PAUSE.load(Ordering::Relaxed) {
                file.sync_data().map_err(io)?;
                progress("paused", n * 62 / p.bytes, n);
                return Ok(false);
            }
            let k = reader.read(&mut buf).map_err(|_| "网络中断，可继续安装")?;
            if k == 0 || n + k as u64 > p.bytes {
                return Err("安装包长度不符，请继续安装".into());
            }
            file.write_all(&buf[..k]).map_err(io)?;
            n += k as u64;
            progress("downloading", n * 62 / p.bytes, n);
        }
        file.sync_all().map_err(io)?;
    }
    file.rewind().map_err(io)?;
    let mut hash = Context::new(&SHA256);
    let mut verified = 0;
    loop {
        let k = file.read(&mut buf).map_err(io)?;
        if k == 0 {
            break;
        }
        hash.update(&buf[..k]);
        verified += k as u64;
        progress("verifying", 62 + verified * 6 / p.bytes, n);
    }
    if verified != p.bytes || disk::hex(hash.finish().as_ref()) != p.sha {
        file.set_len(0).map_err(io)?;
        return Err("安装包 SHA-256 校验失败，已丢弃损坏的下载，请重试".into());
    }
    Ok(true)
}

fn install(root: &Path, p: &Package, device: u32) -> Result<()> {
    let file = archive(root, p);
    let rt = if let Some(existing) = registered(root, p) {
        existing
    } else {
        disk::ensure_dir(file.parent().unwrap())?;
        let mut input = disk::handle_file(&file, true)?;
        if !download(&mut input, p)? {
            return Ok(());
        }
        let nonce = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_nanos();
        let stage = root.join(format!(".install-{nonce:x}"));
        fs::create_dir(&stage).map_err(io)?;
        progress("extracting", 68, p.bytes);
        let dir = root.join(format!("{VERSION}-{}-{nonce:x}", p.id));
        let result = unpack::extract(&mut input, &stage, |done, total| {
            progress("extracting", 68 + done * 27 / total, p.bytes)
        })
        .and_then(|_| fs::rename(stage.join("ComfyUI_windows_portable"), &dir).map_err(io));
        // Only this invocation's freshly-created staging area can be discarded.
        let _ = fs::remove_dir_all(stage);
        result?;
        let exe = dir.join("python_embeded/python.exe");
        let runtime = runtime::installed(&dir.join("ComfyUI"), Some(&exe))
            .ok_or("安装包中的 Python 或 PyTorch 不完整")?;
        disk::store(RECEIPT, &json!({"path":dir,"sha256":p.sha}))?;
        runtime
    };
    progress("testing", 96, p.bytes);
    engine::test_candidate(&rt, device)?;
    runtime::save(&rt)?;
    let _ = fs::remove_file(file);
    let mut s = status();
    s["state"] = json!("done");
    s["progress"] = json!(100);
    s["runtime"] = rt.report();
    s["installed"] = json!(true);
    s["managed"] = json!(true);
    Ok(())
}
pub fn handle(input: &Value) -> Result<Value> {
    let op = input["op"].as_str().ok_or("请选择操作")?;
    match op {
        "status" => return Ok(status().clone()),
        "pause" => {
            let can = busy() && status()["state"] == "downloading";
            if can {
                PAUSE.store(true, Ordering::Relaxed);
            }
            return Ok(json!(can));
        }
        "start" | "choose" | "info" => (),
        _ => return Err("无效的环境操作".into()),
    }
    if ACTIVE.swap(true, Ordering::AcqRel) {
        return if op == "info" {
            Ok(status().clone())
        } else {
            Err("推理环境正在安装".into())
        };
    }
    let _guard = Guard;
    PAUSE.store(false, Ordering::Relaxed);
    if op == "choose"
        && let Some(dir) = rfd::FileDialog::new()
            .set_title("选择独立推理环境的存放目录")
            .pick_folder()
    {
        let path = dir.join("Matr Studio Runtime");
        disk::ensure_dir(&path)?;
        disk::store(FOLDER, &json!(path))?;
    }
    let root = location()?;
    let device = input["device"].as_u64().unwrap_or_default() as u32;
    let p = match package(&gpu::status(), device) {
        Ok(p) => p,
        Err(message) => {
            return Ok(
                json!({"state":"idle","path":root,"version":VERSION,"ready":false,"message":message}),
            );
        }
    };
    let info = plan(&root, p)?;
    if op != "start" || info["ready"] != true {
        return Ok(info);
    }
    if engine::status()["busy"] == true {
        return Err("请先完成或停止本地任务".into());
    }
    *status() = info;
    if let Err(error) = install(&root, p, device) {
        let mut s = status();
        s["state"] = json!("failed");
        s["error"] = json!(error);
    }
    Ok(status().clone())
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn choose_package() {
        let select = |cuda: &str, compute: &str| {
            package(
                &json!({"available":true,"cuda":cuda,"devices":[{"index":2,"compute":compute}]}),
                2,
            )
            .map(|p| p.id)
        };
        assert_eq!(select("13.2", "12.0").unwrap(), CUDA13.id);
        assert_eq!(select("13.0", "7.0").unwrap(), CUDA12.id);
        assert_eq!(select("12.6", "8.9").unwrap(), CUDA12.id);
        assert!(select("12.8", "12.0").is_err());
        assert!(select("12.4", "7.5").is_err());
        assert!(select("", "").is_err());
    }
    #[test]
    fn verify_cached_bytes_before_extraction() {
        let file = std::env::temp_dir().join(format!(
            "matr-verify-{}-{}.part",
            std::process::id(),
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        let mut cache = File::options()
            .read(true)
            .write(true)
            .create_new(true)
            .open(&file)
            .unwrap();
        let p = Package {
            id: "fixture",
            bytes: 3,
            sha: "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
            description: "fixture",
        };
        cache.write_all(b"bad").unwrap();
        assert!(download(&mut cache, &p).unwrap_err().contains("SHA-256"));
        assert_eq!(cache.metadata().unwrap().len(), 0);
        cache.rewind().unwrap();
        cache.write_all(b"abc").unwrap();
        assert!(download(&mut cache, &p).unwrap());
        drop(cache);
        fs::remove_file(file).unwrap();
    }
    #[test]
    fn reject_other_hosts() {
        for uri in [
            "http://github.com/a",
            "https://github.com:1234/x",
            "https://github.com.example.org",
            "https://user@github.com",
        ] {
            assert!(!allowed(&Url::parse(uri).unwrap()));
        }
        assert!(allowed(
            &Url::parse("https://release-assets.githubusercontent.com/x").unwrap()
        ));
    }
    #[test]
    #[ignore = "Requires a disposable profile and NVIDIA GPU. Downloads and runs official portable ComfyUI."]
    fn install_portable() {
        assert_eq!(std::env::var("MATR_TEST_INSTALL").as_deref(), Ok("1"));
        let root = disk::data().unwrap();
        assert!(root.starts_with(std::env::current_dir().unwrap().join("tmp")));
        let r = handle(&json!({"op":"start","device":0})).unwrap();
        eprintln!("{r}");
        assert_eq!(r["state"], "done");
        assert!(runtime::find().unwrap().python.starts_with(root));
    }
    #[test]
    #[ignore = "Live GitHub release range"]
    fn resume_from_github() {
        let n = CUDA13.bytes - 128;
        let response = fetch(&CUDA13, n).unwrap();
        assert_eq!(
            disk::response_offset(&response, n, CUDA13.bytes).unwrap(),
            n
        );
        let mut rest = Vec::new();
        response
            .into_reader()
            .take(129)
            .read_to_end(&mut rest)
            .unwrap();
        assert_eq!(rest.len(), 128);
    }
}
