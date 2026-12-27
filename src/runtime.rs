//! Discover the engine from installation markers only. Discovery never starts Python.
use serde_json::{Value, json};
use std::{
    env, fs,
    io::{self, Read},
    path::{Path, PathBuf},
};

#[derive(Clone, Debug)]
pub struct Runtime {
    pub root: PathBuf,
    pub python: PathBuf,
}

fn setting(name: &str) -> Option<PathBuf> {
    env::var_os(name)
        .filter(|v| !v.is_empty())
        .map(PathBuf::from)
}

fn config_path() -> Result<PathBuf, String> {
    setting("LOCALAPPDATA")
        .filter(|dir| dir.is_absolute())
        .map(|dir| dir.join("Matr Studio").join("runtime.json"))
        .ok_or_else(|| "无法定位 ComfyUI 安装配置目录".into())
}

fn torch_dir(python: &Path) -> Option<PathBuf> {
    let bin = python.parent()?;
    let env = if bin.file_name()?.eq_ignore_ascii_case("Scripts") {
        bin.parent()?
    } else {
        bin
    };
    Some(env.join("Lib").join("site-packages").join("torch"))
}

fn valid_python(python: &Path) -> bool {
    python.is_absolute()
        && python.file_name().is_some_and(|name| {
            ["python.exe", "python3.exe", "pythonw.exe"]
                .iter()
                .any(|n| name.eq_ignore_ascii_case(n))
        })
        && python.is_file()
        && torch_dir(python).is_some_and(|dir| dir.join("lib").join("torch_cuda.dll").is_file())
}

fn version(path: &Path, key: &str) -> Option<String> {
    let mut content = String::new();
    fs::File::open(path)
        .ok()?
        .take(65536)
        .read_to_string(&mut content)
        .ok()?;
    content.lines().find_map(|line| {
        let (name, value) = line.split_once('=')?;
        if name.trim() != key {
            return None;
        }
        let value = value.trim();
        let quote = value.chars().next().filter(|q| *q == '"' || *q == '\'')?;
        let v = value[1..].split_once(quote)?.0;
        (!v.is_empty() && v.len() < 100).then(|| v.to_owned())
    })
}

impl Runtime {
    pub fn report(&self) -> Value {
        let torch =
            torch_dir(&self.python).and_then(|dir| version(&dir.join("version.py"), "__version__"));
        let comfy = version(&self.root.join("comfyui_version.py"), "__version__")
            .or_else(|| version(&self.root.join("pyproject.toml"), "version"));
        json!({
            "found": true,
            "root": self.root,
            "python": self.python,
            "torch": torch.unwrap_or_default(),
            "comfy": comfy.unwrap_or_default()
        })
    }

    pub fn model_dirs(&self) -> Vec<PathBuf> {
        // Some portable archives keep a shared models folder outside the versioned install.
        self.root
            .ancestors()
            .take(4)
            .enumerate()
            .take_while(|(i, p)| *i == 0 || wrapper(p))
            .map(|(_, dir)| dir.join("models"))
            .filter(|dir| dir.is_dir())
            .collect()
    }
}

fn wrapper(dir: &Path) -> bool {
    dir.file_name().is_some_and(|s| {
        let lower = s.to_string_lossy().to_ascii_lowercase();
        lower == "comfyui" || lower.starts_with("comfyui-") || lower.starts_with("comfyui_")
    })
}

pub(crate) fn installed(root: &Path, selected: Option<&Path>) -> Option<Runtime> {
    if !root.is_absolute()
        || !root.join("main.py").is_file()
        || !root.join("folder_paths.py").is_file()
        || !root.join("comfy").is_dir()
    {
        return None;
    }
    let python = match selected {
        Some(exe) => valid_python(exe).then(|| exe.to_owned())?,
        None => {
            let mut bases: Vec<_> = root.ancestors().take(2).map(Path::to_path_buf).collect();
            if root
                .parent()?
                .file_name()
                .is_some_and(|s| s.eq_ignore_ascii_case("resources"))
                && let Some(home) = setting("USERPROFILE")
            {
                bases.push(home.join("Documents").join("ComfyUI"));
            }
            bases
                .into_iter()
                .flat_map(|base| {
                    [
                        ".venv/Scripts",
                        "venv/Scripts",
                        "python_embeded",
                        "python_embedded",
                        "python",
                    ]
                    .into_iter()
                    .map(move |dir| base.join(dir).join("python.exe"))
                })
                .find(|path| valid_python(path))?
        }
    };
    Some(Runtime {
        root: root.to_owned(),
        python,
    })
}

fn ordinary_dir(path: &Path) -> bool {
    let Ok(meta) = fs::symlink_metadata(path) else {
        return false;
    };
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        // Skip junctions and other reparse points when walking archive folders.
        if meta.file_attributes() & 0x400 != 0 {
            return false;
        }
    }
    meta.is_dir()
}

fn locate(base: &Path, python: Option<&Path>) -> Option<Runtime> {
    if !base.is_absolute() || !ordinary_dir(base) {
        return None;
    }
    let mut candidates = vec![base.to_owned()];
    // Four levels cover repeated archive names, including ComfyUI-aki packs.
    for depth in 0..4 {
        let mut next = Vec::new();
        for root in candidates {
            if let Some(rt) = installed(&root, python) {
                return Some(rt);
            }
            if depth < 3
                && let Ok(entries) = fs::read_dir(&root)
            {
                for entry in entries.take(256).flatten() {
                    if next.len() >= 24 {
                        break;
                    }
                    let dir = entry.path();
                    if wrapper(&dir) && ordinary_dir(&dir) {
                        next.push(dir);
                    }
                }
            }
        }
        if next.is_empty() {
            break;
        }
        next.sort();
        candidates = next;
    }
    None
}

#[cfg(windows)]
fn fixed_drives() -> Vec<PathBuf> {
    #[link(name = "kernel32")]
    unsafe extern "system" {
        fn GetLogicalDrives() -> u32;
        fn GetDriveTypeW(path: *const u16) -> u32;
    }
    // SAFETY: GetLogicalDrives takes no arguments. GetDriveTypeW gets a complete
    // NUL-terminated UTF-16 drive root which lives until the synchronous call returns.
    let mask = unsafe { GetLogicalDrives() };
    ('A'..='Z')
        .enumerate()
        .filter_map(|(bit, letter)| {
            if mask & (1 << bit) == 0 {
                return None;
            }
            let path = format!("{letter}:\\");
            let wide: Vec<u16> = path.encode_utf16().chain([0]).collect();
            (unsafe { GetDriveTypeW(wide.as_ptr()) } == 3).then(|| PathBuf::from(path))
        })
        .collect()
}

#[cfg(not(windows))]
fn fixed_drives() -> Vec<PathBuf> {
    Vec::new()
}

fn discover(python: Option<&Path>) -> Option<Runtime> {
    let mut bases = fixed_drives();
    if let Some(home) = setting("USERPROFILE") {
        for folder in ["", "Documents", "Downloads", "Desktop"] {
            bases.push(home.join(folder));
        }
    }
    if let Some(local) = setting("LOCALAPPDATA") {
        bases.push(local.join("Programs"));
        bases.push(local.join("Programs/ComfyUI/resources"));
    }
    if let Some(programs) = setting("ProgramFiles") {
        bases.push(programs);
    }
    bases
        .into_iter()
        .flat_map(|base| {
            [
                "ComfyUI",
                "ComfyUI_windows_portable",
                "ComfyUI_windows_portable_nvidia",
            ]
            .into_iter()
            .map(move |name| base.join(name))
        })
        .find_map(|p| locate(&p, python))
}

pub fn find() -> Result<Runtime, String> {
    let python = setting("MATR_COMFY_PYTHON");
    if python.as_deref().is_some_and(|p| !valid_python(p)) {
        return Err("MATR_COMFY_PYTHON 未指向安装了 CUDA 版 PyTorch 的 Python 环境".into());
    }
    if let Some(root) = setting("MATR_COMFY_ROOT") {
        return locate(&root, python.as_deref())
            .ok_or_else(|| "请检查 MATR_COMFY_ROOT 路径和 CUDA 版 PyTorch 环境".into());
    }
    match fs::read(config_path()?) {
        Ok(data) => {
            let saved: Value =
                serde_json::from_slice(&data).map_err(|_| "引擎配置已损坏，请重新选择安装目录")?;
            let root = saved["root"].as_str().ok_or("请重新选择 ComfyUI 目录")?;
            let exe = python
                .as_deref()
                .or_else(|| saved["python"].as_str().map(Path::new))
                .ok_or("请重新选择 ComfyUI 环境")?;
            // Never silently replace a previously selected installation.
            return installed(Path::new(root), Some(exe))
                .ok_or_else(|| "已选的 ComfyUI 或 CUDA 版 PyTorch 不可用，请重新选择".into());
        }
        Err(e) if e.kind() == io::ErrorKind::NotFound => {}
        Err(e) => return Err(format!("无法读取引擎配置。{e}")),
    }
    discover(python.as_deref())
        .ok_or_else(|| "未找到带 CUDA 版 PyTorch 的 ComfyUI，请选择可信安装目录".into())
}

pub fn choose() -> Result<Option<Runtime>, String> {
    let Some(folder) = rfd::FileDialog::new()
        .set_title("选择可信的 ComfyUI 安装目录")
        .pick_folder()
    else {
        return Ok(None);
    };
    let runtime = locate(&folder, setting("MATR_COMFY_PYTHON").as_deref())
        .ok_or("找不到 ComfyUI 主程序或带 CUDA 版 PyTorch 的 Python，请检查安装目录")?;
    save(&runtime)?;
    Ok(Some(runtime))
}

pub(crate) fn save(runtime: &Runtime) -> Result<(), String> {
    let config = config_path()?;
    fs::create_dir_all(config.parent().unwrap()).map_err(|e| format!("无法创建配置目录。{e}"))?;
    let data = json!({"root":runtime.root,"python":runtime.python});
    crate::storage::atomic_write(&config, data.to_string().as_bytes())
        .map_err(|e| format!("无法保存引擎配置。{e}"))?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn fixture() -> PathBuf {
        let id = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let dir = env::temp_dir().join(format!("matr-runtime-{}-{id}", std::process::id()));
        fs::create_dir(&dir).unwrap();
        dir
    }

    fn markers(root: &Path, python: &Path) {
        fs::create_dir_all(root.join("comfy")).unwrap();
        fs::write(root.join("main.py"), "raise RuntimeError('do not run')").unwrap();
        fs::write(root.join("folder_paths.py"), "").unwrap();
        fs::write(root.join("comfyui_version.py"), "__version__ = \"0.30.2\"").unwrap();
        fs::create_dir_all(python.parent().unwrap()).unwrap();
        fs::write(python, b"test").unwrap();
        let torch = torch_dir(python).unwrap();
        fs::create_dir_all(torch.join("lib")).unwrap();
        fs::write(torch.join("version.py"), "__version__ = '2.13.0+cu130'\n").unwrap();
    }

    #[test]
    fn discovers_nested_archive_and_shared_models_without_running_code() {
        let fixture = fixture();
        let install = fixture.join("ComfyUI");
        let archive = install.join("ComfyUI-aki-vX/ComfyUI-aki-vX");
        let root = archive.join("ComfyUI");
        let python = archive.join("python/python.exe");
        markers(&root, &python);
        assert!(locate(&install, None).is_none());
        fs::write(
            torch_dir(&python).unwrap().join("lib/torch_cuda.dll"),
            b"test",
        )
        .unwrap();
        fs::create_dir(root.join("models")).unwrap();
        fs::create_dir(install.join("models")).unwrap();
        let runtime = locate(&install, None).unwrap();
        assert_eq!(runtime.root, root);
        assert_eq!(runtime.python, python);
        assert_eq!(runtime.report()["comfy"], "0.30.2");
        assert_eq!(runtime.report()["torch"], "2.13.0+cu130");
        assert_eq!(
            runtime.model_dirs(),
            vec![root.join("models"), install.join("models")]
        );
        fs::remove_dir_all(fixture).unwrap();
    }

    #[test]
    fn recognizes_venv_and_portable_and_rejects_unrelated_wrappers() {
        let fixture = fixture();
        let archive = fixture.join("other");
        let root = archive.join("ComfyUI");
        for dir in ["python_embeded", "venv/Scripts", ".venv/Scripts"] {
            let python = archive.join(dir).join("python.exe");
            markers(&root, &python);
            fs::write(
                torch_dir(&python).unwrap().join("lib/torch_cuda.dll"),
                b"test",
            )
            .unwrap();
            assert_eq!(locate(&archive, None).unwrap().python, python);
            assert!(locate(&fixture, None).is_none());
            assert!(locate(&archive, Some(&archive.join("unknown.exe"))).is_none());
        }
        fs::remove_dir_all(fixture).unwrap();
    }
}
