//! NVIDIA telemetry without creating a CUDA context in the desktop process.
use serde_json::{Value, json};
use std::{
    env,
    io::Read,
    path::{Path, PathBuf},
    process::{Command, Stdio},
    sync::{OnceLock, mpsc},
    thread,
    time::{Duration, Instant},
};

const QUERY_FAILED: &str = "NVIDIA 查询失败，请检查驱动状态";

fn absolute_env(name: &str) -> Option<PathBuf> {
    env::var_os(name)
        .map(PathBuf::from)
        .filter(|p| p.is_absolute())
}

fn smi() -> Option<PathBuf> {
    // Do not search the working directory or an arbitrary PATH entry.
    [
        absolute_env("SystemRoot").map(|p| p.join(r"System32\nvidia-smi.exe")),
        absolute_env("ProgramFiles").map(|p| p.join(r"NVIDIA Corporation\NVSMI\nvidia-smi.exe")),
    ]
    .into_iter()
    .flatten()
    .find(|p| p.is_file())
}

fn toolkit_dir() -> Option<PathBuf> {
    let installed = |p: &PathBuf| p.join(r"bin\nvcc.exe").is_file();
    if let Some(dir) = absolute_env("CUDA_PATH").filter(installed) {
        return Some(dir);
    }
    let root = absolute_env("ProgramFiles")?.join(r"NVIDIA GPU Computing Toolkit\CUDA");
    std::fs::read_dir(root)
        .ok()?
        .flatten()
        .map(|e| e.path())
        .filter(installed)
        .max_by_key(|p| {
            p.file_name()
                .unwrap_or_default()
                .to_string_lossy()
                .trim_start_matches('v')
                .split('.')
                .filter_map(|v| v.parse::<u32>().ok())
                .collect::<Vec<_>>()
        })
}

// Drain stdout while waiting: a multi-GPU XML report exceeds the Windows pipe buffer.
fn output(exe: &Path, args: &[&str]) -> Result<String, &'static str> {
    let mut cmd = Command::new(exe);
    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    }
    let mut child = cmd
        .args(args)
        .stdin(Stdio::null())
        .stderr(Stdio::null())
        .stdout(Stdio::piped())
        .spawn()
        .map_err(|_| "无法启动 NVIDIA 检测工具")?;
    let mut pipe = child.stdout.take().unwrap().take(4 * 1024 * 1024);
    let (tx, rx) = mpsc::channel();
    let limit = Instant::now() + Duration::from_millis(1800);
    thread::spawn(move || {
        let mut data = Vec::new();
        let _ = tx.send(pipe.read_to_end(&mut data).map(|_| data));
    });
    loop {
        match child.try_wait() {
            Ok(Some(exit)) if exit.success() => break,
            Ok(Some(_)) => return Err(QUERY_FAILED),
            Ok(None) if Instant::now() < limit => thread::sleep(Duration::from_millis(10)),
            _ => {
                let _ = child.kill();
                let _ = child.wait();
                return Err("NVIDIA 查询超时");
            }
        }
    }
    let data = rx
        .recv_timeout(limit.saturating_duration_since(Instant::now()))
        .ok()
        .and_then(Result::ok)
        .ok_or("读取 NVIDIA 检测结果失败")?;
    Ok(String::from_utf8_lossy(&data).into_owned())
}

fn parse_cuda(xml: &str) -> Option<&str> {
    // Older drivers used <cuda_version>. Neither value is the installed toolkit.
    ["<cuda_umd_version>", "<cuda_version>"]
        .into_iter()
        .find_map(|tag| {
            let v = xml.split_once(tag)?.1.split_once('<')?.0.trim();
            v.starts_with(|c: char| c.is_ascii_digit()).then_some(v)
        })
}

fn parse_nvcc(text: &str) -> Option<&str> {
    text.split_once("release ")?
        .1
        .split([',', '\r', '\n'])
        .next()
        .map(str::trim)
}

fn parse_devices(csv: &str, compute: bool) -> (String, Vec<Value>) {
    let mut driver = String::new();
    let mut devices = Vec::new();
    for row in csv.lines() {
        let Some((idx, tail)) = row.trim_start_matches('\u{feff}').split_once(',') else {
            continue;
        };
        let Ok(index) = idx.trim().parse::<u32>() else {
            continue;
        };
        // Read numeric fields from the right so a comma in the GPU name is harmless.
        let fields: Vec<_> = tail
            .rsplitn(if compute { 7 } else { 6 }, ',')
            .map(|v| v.trim().trim_matches('"'))
            .collect();
        let (cap, values) = if compute && !fields.is_empty() {
            (fields[0], &fields[1..])
        } else {
            ("", &fields[..])
        };
        let [version, util, free, used, total, name] = values else {
            continue;
        };
        let Ok(total) = total.parse::<u64>() else {
            continue;
        };
        if total == 0 || name.is_empty() {
            continue;
        }
        driver = version.to_string();
        devices.push(json!({
            "index": index,
            "name": name,
            "totalMiB": total,
            "usedMiB": used.parse::<u64>().ok(),
            "freeMiB": free.parse::<u64>().ok(),
            "util": util.parse::<u32>().ok(),
            "compute": cap
        }));
    }
    (driver, devices)
}

fn query(smi: &Path) -> Result<(String, Vec<Value>), &'static str> {
    let fields = "--query-gpu=index,name,memory.total,memory.used,memory.free,utilization.gpu";
    let format = "--format=csv,noheader,nounits";
    let fetch = |suffix: &str| output(smi, &[&format!("{fields},{suffix}"), format]);
    // NVIDIA is renaming driver_version to kmd_version. Drivers that
    // predate compute_cap support need the short query.
    for suffix in ["driver_version,compute_cap", "kmd_version,compute_cap"] {
        match fetch(suffix) {
            Err(QUERY_FAILED) => continue,
            result => return result.map(|csv| parse_devices(&csv, true)),
        }
    }
    fetch("driver_version").map(|csv| parse_devices(&csv, false))
}

// Cache successful version queries only, so a retry after installing a missing
// component or recovering the driver does not require restarting the app.
fn version(
    cache: &'static OnceLock<String>,
    detect: impl FnOnce() -> Option<String>,
) -> &'static str {
    if cache.get().is_none()
        && let Some(value) = detect()
    {
        let _ = cache.set(value);
    }
    cache.get().map(String::as_str).unwrap_or_default()
}

pub fn status() -> Value {
    static CUDA: OnceLock<String> = OnceLock::new();
    static TOOLKIT: OnceLock<String> = OnceLock::new();
    let exe = smi();
    let mut warning = String::new();
    let (driver, devices) = exe
        .as_deref()
        .ok_or("未找到 nvidia-smi，请检查 NVIDIA 驱动")
        .and_then(query)
        .unwrap_or_else(|err| {
            warning = err.into();
            Default::default()
        });
    let cuda = if devices.is_empty() {
        ""
    } else {
        version(&CUDA, || {
            parse_cuda(&output(exe.as_deref()?, &["-q", "-x"]).ok()?).map(str::to_owned)
        })
    };
    let toolkit = version(&TOOLKIT, || {
        parse_nvcc(&output(&toolkit_dir()?.join(r"bin\nvcc.exe"), &["--version"]).ok()?)
            .map(str::to_owned)
    });
    let driver_dll =
        absolute_env("SystemRoot").is_some_and(|p| p.join(r"System32\nvcuda.dll").is_file());
    if warning.is_empty() {
        if devices.is_empty() {
            warning = "未检测到可用 NVIDIA 显卡".into();
        } else if !driver_dll {
            warning = "未找到 CUDA 驱动 nvcuda.dll，请检查 NVIDIA 驱动".into();
        } else if toolkit.is_empty() {
            warning = "未检测到 nvcc，可使用推理引擎自带的 CUDA 运行库".into();
        }
    }
    json!({
        "available": driver_dll && !devices.is_empty(),
        "driver": driver,
        "cuda": cuda,
        "toolkit": toolkit,
        "devices": devices,
        "warning": warning
    })
}

/// Configure only this inference process; never mutate the system or editor environment.
pub fn configure(cmd: &mut Command, index: u32) {
    cmd.env("CUDA_DEVICE_ORDER", "PCI_BUS_ID")
        .env("CUDA_VISIBLE_DEVICES", index.to_string())
        .env("CUDA_MODULE_LOADING", "LAZY");
    let mut paths = Vec::new();
    if let Some(dir) = Path::new(cmd.get_program())
        .parent()
        .filter(|p| p.is_absolute())
    {
        // Bundled Python and virtual environments use different executable locations.
        for base in [dir, dir.parent().unwrap_or(dir)] {
            let torch = base.join(r"Lib\site-packages\torch\lib");
            if torch.join("torch_cuda.dll").is_file() {
                paths.push(torch);
                break;
            }
        }
    }
    if let Some(root) = toolkit_dir() {
        cmd.env("CUDA_PATH", &root).env("CUDA_HOME", &root);
        paths.extend(
            [root.join(r"bin\x64"), root.join("bin")]
                .into_iter()
                .filter(|p| p.is_dir()),
        );
    }
    if paths.is_empty() {
        return;
    }
    let inherited = cmd
        .get_envs()
        .find(|(k, _)| k.eq_ignore_ascii_case("PATH"))
        .map(|(_, v)| v.unwrap_or_default().to_owned())
        .unwrap_or_else(|| env::var_os("PATH").unwrap_or_default());
    for dir in env::split_paths(&inherited) {
        if !dir.as_os_str().is_empty() && !paths.contains(&dir) {
            paths.push(dir);
        }
    }
    if let Ok(path) = env::join_paths(paths) {
        cmd.env("PATH", path);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn parses_csv_and_missing_metrics() {
        let csv = "\u{feff}0, NVIDIA GeForce RTX 4080, 16376, 2989, 13062, 17, 621.01, 8.9\r\n\r\n1, \"GPU, test\", 1024, 100, 916, [N/A], 621.01, 5.1\r\nmalformed";
        let (driver, gpus) = parse_devices(csv, true);
        assert_eq!(driver, "621.01");
        assert_eq!(gpus.len(), 2);
        assert_eq!(gpus[0]["totalMiB"], 16376);
        assert_eq!(gpus[0]["usedMiB"], 2989);
        assert_eq!(gpus[0]["freeMiB"], 13062);
        assert_eq!(gpus[0]["util"], 17);
        assert_eq!(gpus[1]["name"], "GPU, test");
        assert!(gpus[1]["util"].is_null());
        assert_eq!(
            parse_devices("0, GPU, 123, 12, 99, 3, 526.1", false).1[0]["compute"],
            ""
        );
    }
    #[test]
    fn distinguishes_driver_and_nvcc() {
        assert_eq!(
            parse_cuda(
                "<cuda_version>12.4</cuda_version>\n<cuda_umd_version>13.5</cuda_umd_version>"
            ),
            Some("13.5")
        );
        assert_eq!(
            parse_cuda("<cuda_version>12.4</cuda_version>"),
            Some("12.4")
        );
        assert_eq!(
            parse_nvcc("Cuda compilation tools, release 12.8, V12.8.61\r\n"),
            Some("12.8")
        );
    }
    #[test]
    fn scopes_gpu_visibility_to_command() {
        let mut cmd = Command::new("worker");
        let before = env::var_os("CUDA_VISIBLE_DEVICES");
        configure(&mut cmd, 3);
        assert_eq!(env::var_os("CUDA_VISIBLE_DEVICES"), before);
        assert!(
            cmd.get_envs()
                .any(|(k, v)| k == "CUDA_VISIBLE_DEVICES" && v == Some("3".as_ref()))
        );
    }
}
