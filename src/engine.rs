//! One isolated, loopback-only ComfyUI CUDA worker per Studio process.
//! The worker never receives executable graph nodes directly from a project file.
use crate::{catalog, gpu, graph, outputs, runtime, storage};
use serde_json::{Value, json};
use std::{
    collections::BTreeMap,
    env,
    fs::{self, File},
    io::{Read, Seek, SeekFrom},
    net::TcpListener,
    os::windows::{io::AsRawHandle, process::CommandExt},
    path::{Path, PathBuf},
    process::{Child, Command, Stdio},
    sync::{Mutex, MutexGuard},
    thread,
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};
use windows_sys::Win32::{
    Foundation::{CloseHandle, HANDLE},
    System::JobObjects::*,
};
type Result<T> = std::result::Result<T, String>;

struct Worker {
    process: Child,
    // Windows owns the process tree until the last handle is closed.
    job: usize,
    origin: String,
    identity: Value,
    log: PathBuf,
    stats: Value,
}
impl Drop for Worker {
    fn drop(&mut self) {
        // SAFETY: the job handle belongs exclusively to this Worker.
        unsafe {
            CloseHandle(self.job as HANDLE);
        }
        let _ = self.process.kill();
        let _ = self.process.wait();
    }
}
fn attach(child: &Child) -> Result<usize> {
    // SAFETY: a fresh unnamed job, a valid child handle and a sized, initialized
    // JOBOBJECT_EXTENDED_LIMIT_INFORMATION. No handles are inherited by the worker.
    unsafe {
        let job = CreateJobObjectW(std::ptr::null(), std::ptr::null());
        if job.is_null() {
            return Err("无法创建推理进程组".into());
        }
        let mut limits: JOBOBJECT_EXTENDED_LIMIT_INFORMATION = std::mem::zeroed();
        limits.BasicLimitInformation.LimitFlags = JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE;
        if SetInformationJobObject(
            job,
            JobObjectExtendedLimitInformation,
            (&limits as *const JOBOBJECT_EXTENDED_LIMIT_INFORMATION).cast(),
            std::mem::size_of_val(&limits) as u32,
        ) == 0
            || AssignProcessToJobObject(job, child.as_raw_handle()) == 0
        {
            let e = std::io::Error::last_os_error();
            CloseHandle(job);
            return Err(format!("无法隔离推理子进程：{e}"));
        }
        Ok(job as usize)
    }
}
#[derive(Default)]
struct Owner {
    worker: Option<Worker>,
    busy: bool,
    canceled: bool,
    phase: String,
    progress: u32,
}
static STATE: std::sync::LazyLock<Mutex<Owner>> = std::sync::LazyLock::new(Default::default);
fn state() -> MutexGuard<'static, Owner> {
    STATE.lock().unwrap_or_else(|e| e.into_inner())
}

pub fn status() -> Value {
    let mut s = state();
    if !s.busy
        && let Some(w) = s.worker.as_mut()
        && !matches!(w.process.try_wait(), Ok(None))
    {
        s.worker = None
    }
    json!({"busy":s.busy,"loaded":s.worker.is_some(),"phase":s.phase,"progress":s.progress,"stats":s.worker.as_ref().map(|w|&w.stats)})
}
pub fn release() -> Value {
    let mut s = state();
    s.canceled = s.busy;
    s.worker = None;
    json!({"released":true,"canceled":s.canceled})
}
fn phase(message: &str, n: u32) {
    let mut s = state();
    s.phase = message.to_owned();
    s.progress = n;
}

#[derive(Default)]
struct Locations(BTreeMap<String, BTreeMap<String, PathBuf>>);
impl Locations {
    fn register(&mut self, id: &str, group: &str) -> Result<String> {
        if !id.starts_with("local:") {
            return Err(format!(
                "请选择本机{}文件，示例不可参与推理",
                match group {
                    "loras" => "LoRA",
                    "vae" => "VAE",
                    "text_encoders" => "文本编码器",
                    _ => "底模",
                }
            ));
        }
        let path = catalog::resolve(id)?;
        if !path
            .extension()
            .is_some_and(|s| s.eq_ignore_ascii_case("safetensors"))
        {
            return Err("当前推理支持 safetensors 权重，其他格式仅供索引".into());
        }
        let name = path
            .file_name()
            .and_then(|s| s.to_str())
            .ok_or("无效的模型名称")?
            .to_owned();
        let dir = path.parent().ok_or("模型路径无效")?.to_path_buf();
        let group = self.0.entry(group.into()).or_default();
        if let Some(old) = group.insert(name.to_lowercase(), dir.clone())
            && old != dir
        {
            return Err(format!("有多个同名权重 {name}，请先重命名"));
        }
        Ok(name)
    }
    fn yaml(self) -> Result<Value> {
        let mut dirs = BTreeMap::new();
        for (category, files) in self.0 {
            let mut paths = Vec::new();
            for (name, dir) in &files {
                for other in files.values() {
                    if other != dir && other.join(name).is_file() {
                        return Err(format!("检测到同名的模型文件 {name}，请移除重名项"));
                    }
                }
                let dir = dir.to_str().ok_or("无法读取模型目录名")?;
                if !paths.contains(&dir) {
                    paths.push(dir)
                }
            }
            dirs.insert(category, paths.join("\n"));
        }
        let mut config = json!(dirs);
        config["is_default"] = json!(true);
        Ok(json!({"matr":config}))
    }
}
fn log_tail(path: &Path) -> String {
    let Ok(mut file) = File::open(path) else {
        return String::new();
    };
    let size = file.metadata().map(|m| m.len()).unwrap_or_default();
    let _ = file.seek(SeekFrom::Start(size.saturating_sub(8192)));
    let mut bytes = vec![];
    let _ = file.take(8192).read_to_end(&mut bytes);
    String::from_utf8_lossy(&bytes).into_owned()
}
fn summary(s: &str) -> String {
    s.lines()
        .rev()
        .find(|l| !l.trim().is_empty())
        .unwrap_or("")
        .chars()
        .take(360)
        .collect()
}
fn check() -> Result<()> {
    let mut s = state();
    if s.canceled {
        return Err("已停止推理并释放显存".into());
    }
    let worker = s.worker.as_mut().ok_or("推理服务未启动")?;
    if let Ok(Some(_)) = worker.process.try_wait() {
        return Err(format!(
            "推理进程已退出，请检查工作台设置及引擎日志。{}",
            summary(&log_tail(&worker.log))
        ));
    }
    Ok(())
}
fn launch(
    rt: &runtime::Runtime,
    device: u32,
    light: bool,
    config: &Value,
) -> Result<(String, PathBuf)> {
    let key = json!([rt.root, rt.python, device, light, config]);
    let mut s = state();
    if s.canceled {
        return Err("已取消启动".into());
    }
    if let Some(w) = s.worker.as_mut()
        && w.identity == key
        && matches!(w.process.try_wait(), Ok(None))
    {
        return Ok((w.origin.clone(), w.log.clone()));
    }
    s.worker = None;
    let addr = TcpListener::bind("127.0.0.1:0")
        .and_then(|s| s.local_addr())
        .map_err(|e| format!("本地端口不可用：{e}"))?;
    let origin = format!("http://{addr}");
    let home = PathBuf::from(env::var_os("LOCALAPPDATA").ok_or("找不到数据目录")?)
        .join("Matr Studio")
        .join("engine")
        .join(std::process::id().to_string());
    for sub in ["input", "user", "models", "cache"] {
        fs::create_dir_all(home.join(sub)).map_err(|e| e.to_string())?
    }
    let yaml = home.join("search.yaml");
    storage::atomic_write(&yaml, config.to_string().as_bytes()).map_err(|e| e.to_string())?;
    let log = home.join("worker.log");
    let file = File::create(&log).map_err(|e| e.to_string())?;
    let mut cmd = Command::new(&rt.python);
    cmd.current_dir(&rt.root)
        .arg("-s")
        .arg("-u")
        .arg(rt.root.join("main.py"))
        .args([
            "--listen",
            "127.0.0.1",
            "--port",
            &addr.port().to_string(),
            "--disable-auto-launch",
            "--disable-all-custom-nodes",
            "--disable-api-nodes",
            "--disable-metadata",
            "--database-url",
            "sqlite:///:memory:",
            "--log-stdout",
        ])
        .arg("--base-directory")
        .arg(&home)
        .arg("--user-directory")
        .arg(home.join("user"))
        .arg("--temp-directory")
        .arg(home.join("cache"))
        .arg("--output-directory")
        .arg(outputs::directory()?)
        .arg("--extra-model-paths-config")
        .arg(&yaml)
        .env_remove("MATR_VERSE_API_KEY")
        .env_remove("PYTHONPATH")
        .env_remove("PYTHONHOME")
        .env("PYTHONUTF8", "1")
        .env("PYTHONNOUSERSITE", "1")
        .env("PYTHONDONTWRITEBYTECODE", "1")
        .env("HF_HUB_OFFLINE", "1")
        .env("TRANSFORMERS_OFFLINE", "1")
        .creation_flags(0x08000000)
        .stdin(Stdio::null())
        .stderr(file.try_clone().map_err(|e| e.to_string())?)
        .stdout(file);
    if light {
        cmd.args(["--lowvram", "--cache-none", "--reserve-vram", "2.0"]);
    }
    gpu::configure(&mut cmd, device);
    let mut process = cmd.spawn().map_err(|e| format!("启动本地推理失败：{e}"))?;
    let job = attach(&process).inspect_err(|_| {
        let _ = process.kill();
        let _ = process.wait();
    })?;
    s.worker = Some(Worker {
        process,
        job,
        origin: origin.clone(),
        identity: key,
        log: log.clone(),
        stats: Value::Null,
    });
    Ok((origin, log))
}
fn failure(e: ureq::Error) -> String {
    match e {
        ureq::Error::Status(code, response) => {
            let body = response.into_json::<Value>().unwrap_or_default();
            let message = body["node_errors"]
                .as_object()
                .and_then(|m| m.values().next())
                .and_then(|e| e["errors"][0]["details"].as_str())
                .or_else(|| body["error"]["message"].as_str())
                .unwrap_or("本地引擎拒绝请求");
            format!(
                "本地推理错误 {code}：{}",
                message.chars().take(300).collect::<String>()
            )
        }
        ureq::Error::Transport(_) => "本地推理进程连接已中断".into(),
    }
}
fn ready(agent: &ureq::Agent, origin: &str) -> Result<Value> {
    let start = Instant::now();
    loop {
        check()?;
        if let Ok(response) = agent
            .get(&format!("{origin}/system_stats"))
            .timeout(Duration::from_secs(3))
            .call()
        {
            let details = response
                .into_json::<Value>()
                .map_err(|_| "无法读取推理环境信息")?;
            let dev = &details["devices"][0];
            if dev["type"] != "cuda" {
                return Err("推理运行库未启用 CUDA，请选择带 CUDA 的 PyTorch 环境".into());
            }
            let result = json!({"name":dev["name"],"comfy":details["system"]["comfyui_version"],"torch":details["system"]["pytorch_version"]});
            if let Some(w) = state().worker.as_mut() {
                w.stats = result.clone();
            }
            return Ok(result);
        }
        // On first launch Windows may scan thousands of extracted Python files.
        if start.elapsed() > Duration::from_secs(300) {
            return Err("CUDA 启动超时，请检查本地引擎日志".into());
        }
        thread::sleep(Duration::from_millis(240))
    }
}
fn sample_progress(fragment: &str) -> Option<u32> {
    let (left, _) = fragment.rsplit_once("%|")?;
    left.split_whitespace()
        .next_back()?
        .parse::<u32>()
        .ok()
        .filter(|x| *x <= 100)
}
fn wait_result(
    agent: &ureq::Agent,
    origin: &str,
    id: &str,
    log: &Path,
    offset: u64,
    prefix: &str,
) -> Result<Value> {
    let start = Instant::now();
    let mut last_ok = Instant::now();
    loop {
        check()?;
        if start.elapsed() > Duration::from_secs(7200) {
            return Err("本次推理超过两小时，已自动停止".into());
        }
        if let Ok(response) = agent
            .get(&format!("{origin}/history/{id}"))
            .timeout(Duration::from_secs(4))
            .call()
        {
            let history = response
                .into_json::<Value>()
                .map_err(|_| "读取推理任务状态失败")?;
            last_ok = Instant::now();
            if let Some(item) = history.get(id) {
                if item["status"]["status_str"] != "success" {
                    let message = item["status"]["messages"]
                        .as_array()
                        .into_iter()
                        .flatten()
                        .find(|v| v[0] == "execution_error")
                        .and_then(|v| v[1]["exception_message"].as_str())
                        .unwrap_or("推理中断，请检查所选模型、LoRA 及显存");
                    return Err(format!(
                        "推理失败：{}",
                        message.chars().take(340).collect::<String>()
                    ));
                }
                let mut files = vec![];
                for output in item["outputs"]
                    .as_object()
                    .into_iter()
                    .flat_map(|o| o.values())
                {
                    for key in ["images", "videos", "gifs"] {
                        for f in output[key].as_array().into_iter().flatten() {
                            if let Some(name) =
                                f["filename"].as_str().filter(|s| s.starts_with(prefix))
                            {
                                files.push(outputs::info(name)?);
                            }
                        }
                    }
                }
                if files.is_empty() {
                    return Err("推理结束，但没有找到有效输出文件".into());
                }
                return Ok(json!({"products":files,"seconds":start.elapsed().as_secs_f32()}));
            }
        } else if last_ok.elapsed() > Duration::from_secs(150) {
            return Err("推理服务长时间无响应，请降低分辨率后重试".into());
        }
        let length = fs::metadata(log)
            .map(|f| f.len())
            .unwrap_or_default()
            .saturating_sub(offset);
        let txt = log_tail(log);
        let fresh = txt
            .get(txt.len().saturating_sub(length as usize)..)
            .unwrap_or("");
        if let Some(percent) = sample_progress(fresh) {
            if percent >= 100 {
                phase("解码与保存", 96)
            } else {
                phase("CUDA 采样", 15 + percent * 80 / 100)
            }
        }
        thread::sleep(Duration::from_millis(360));
    }
}
fn execute(rt: &runtime::Runtime, payload: &Value, probe: bool) -> Result<Value> {
    if payload["trustedRoot"].as_str() != rt.root.to_str()
        || payload["trustedPython"].as_str() != rt.python.to_str()
    {
        return Err("请先在设置中确认本地推理环境".into());
    }
    let options = &payload["options"];
    let device = options["device"].as_u64().unwrap_or_default() as u32;
    let info = gpu::status();
    if !info["devices"]
        .as_array()
        .is_some_and(|ds| ds.iter().any(|d| d["index"] == device))
    {
        return Err("未找到所选 NVIDIA 显卡，请检查驱动与 GPU 选择".into());
    }
    let video = payload["mode"] == "video";
    let mut locations = Locations::default();
    let prefix = format!(
        "matr_{}_{}",
        std::process::id(),
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap_or_default()
            .as_nanos()
    );
    let prompt = if probe {
        Value::Null
    } else {
        graph::compile(
            &payload["flow"],
            if video { "video" } else { "image" },
            options,
            &prefix,
            &mut |id, group| locations.register(id, group),
        )?
    };
    phase("正在启动 CUDA", 5);
    let (origin, log) = launch(
        rt,
        device,
        video || options["lowMemory"] == true,
        &locations.yaml()?,
    )?;
    let agent = ureq::AgentBuilder::new()
        .timeout(Duration::from_secs(25))
        .redirects(0)
        .build();
    let stats = ready(&agent, &origin)?;
    if probe {
        return Ok(stats);
    }
    check()?;
    phase("加载权重和编码提示词", 12);
    let offset = fs::metadata(&log).map(|f| f.len()).unwrap_or_default();
    let reply: Value = agent
        .post(&format!("{origin}/prompt"))
        .send_json(json!({"prompt":prompt,"client_id":prefix}))
        .map_err(failure)?
        .into_json()
        .map_err(|_| "本地引擎返回的任务格式异常")?;
    let id = reply["prompt_id"]
        .as_str()
        .filter(|s| !s.is_empty() && s.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-'))
        .ok_or("引擎未返回任务 ID")?;
    wait_result(&agent, &origin, id, &log, offset, &prefix)
}
struct RequestGuard {
    keep: bool,
}
impl Drop for RequestGuard {
    fn drop(&mut self) {
        let mut s = state();
        if !self.keep || s.canceled {
            s.worker = None;
        }
        s.busy = false;
        s.progress = 0;
        s.phase.clear();
    }
}
pub fn run(payload: &Value, probe: bool) -> Result<Value> {
    run_with(&runtime::find()?, payload, probe)
}
/// Test the staged installation before changing the user's active runtime.
pub fn test_candidate(rt: &runtime::Runtime, device: u32) -> Result<Value> {
    run_with(
        rt,
        &json!({"trustedRoot":rt.root,"trustedPython":rt.python,"options":{"device":device}}),
        true,
    )
}
fn run_with(rt: &runtime::Runtime, payload: &Value, probe: bool) -> Result<Value> {
    {
        let mut s = state();
        if s.busy {
            return Err("已有本地推理任务正在运行".into());
        }
        s.canceled = false;
        s.busy = true;
        s.phase = "检查模型和显卡".into();
        s.progress = 1;
    }
    let mut guard = RequestGuard { keep: false };
    let result = execute(rt, payload, probe);
    if state().canceled {
        return Err("已停止推理并释放显存".into());
    }
    guard.keep = !probe && result.is_ok() && payload["options"]["autoRelease"] == false;
    result
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn progress_requires_real_sampler_output() {
        assert_eq!(sample_progress("\r 23%|###  | 7/30"), Some(23));
        assert_eq!(sample_progress("Loading model"), None);
    }
    #[test]
    fn never_run_examples() {
        assert!(
            Locations::default()
                .register("anime", "checkpoints")
                .is_err()
        );
    }
}
