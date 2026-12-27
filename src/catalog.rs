//! Native model catalog. Only opaque IDs and relative names cross the IPC boundary.
use std::{
    collections::BTreeMap,
    env, fs, io,
    path::{Component, Path, PathBuf},
    sync::Mutex,
};

use rfd::FileDialog;
use serde::Serialize;
use serde_json::{Value, json};

const EXTENSIONS: &[&str] = &["safetensors", "gguf", "ckpt", "pt", "pth", "bin"];
const MAX_MODELS: usize = 2_048;
const MAX_ENTRIES: usize = 50_000;
const MAX_DEPTH: usize = 32;

type Registry = BTreeMap<String, PathBuf>;
static WRITER: Mutex<()> = Mutex::new(());

fn registry_path() -> Result<PathBuf, String> {
    env::var_os("LOCALAPPDATA")
        .map(PathBuf::from)
        .filter(|path| path.is_absolute())
        .map(|path| path.join("Matr Studio").join("model-paths.json"))
        .ok_or_else(|| "无法定位本地模型索引目录。".into())
}

fn read_registry(file: &Path) -> Result<Registry, String> {
    match fs::read(file) {
        Ok(data) => {
            serde_json::from_slice(&data).map_err(|_| "本地模型路径索引损坏，已保留原文件。".into())
        }
        Err(err) if err.kind() == io::ErrorKind::NotFound => Ok(Registry::new()),
        Err(_) => Err("无法读取本地模型路径索引。".into()),
    }
}

// A startup scan and a manual import can finish on different IPC threads.
// Lock the read/modify/write only, leaving the expensive directory walk concurrent.
fn update_registry(file: &Path, edit: impl FnOnce(&mut Registry)) -> Result<(), String> {
    let _lock = WRITER.lock().map_err(|_| "本地模型索引不可用。")?;
    let mut registry = read_registry(file)?;
    edit(&mut registry);
    let data = serde_json::to_vec(&registry).map_err(|_| "无法编码本地模型路径。")?;
    fs::create_dir_all(file.parent().ok_or("模型目录无效。")?)
        .map_err(|_| "无法创建本地模型索引目录。")?;
    crate::storage::atomic_write(file, &data)
        .map_err(|_| "无法保存模型索引，请检查本地应用数据目录权限或磁盘空间。".into())
}

pub fn forget(id: &str) -> Result<(), String> {
    update_registry(&registry_path()?, |registry| {
        registry.remove(id);
    })
}

pub fn resolve(id: &str) -> Result<PathBuf, String> {
    lookup(&registry_path()?, id)
}

fn lookup(file: &Path, id: &str) -> Result<PathBuf, String> {
    let path = read_registry(file)?
        .remove(id)
        .ok_or("尚未关联本机模型文件，请重新导入模型或扫描原目录。")?;
    if !path.is_absolute()
        || path
            .components()
            .any(|part| matches!(part, Component::ParentDir))
        || !supported(&path)
        || model_id(&path) != id
    {
        return Err("模型路径与索引不符，请重新导入。".into());
    }
    // Do not follow a symlink or junction substituted after scanning.
    for part in path.ancestors() {
        let meta =
            fs::symlink_metadata(part).map_err(|_| "模型文件已移动或不可访问，请重新导入。")?;
        if is_link(&meta) || (part == path && (!meta.is_file() || meta.len() == 0)) {
            return Err("模型文件为空或位于重解析路径，请直接导入源文件。".into());
        }
    }
    Ok(path)
}

pub fn discover(roots: &[PathBuf]) -> Result<Value, String> {
    let mut scan = Scan::default();
    for root in roots {
        if root.is_absolute() && root.is_dir() {
            scan.folder(root, None);
        }
    }
    scan.register(&registry_path()?)
}

/// Publish a single verified download into the same registry as manual imports.
pub fn install(path: &Path, root: &Path, kind: &str) -> Result<Value, String> {
    let mut scan = Scan::default();
    scan.visit(path, Some(root), Some(kind), 0);
    let mut result = scan.register(&registry_path()?)?;
    if !result["added"][0].is_object() {
        return Err("模型文件已保存，索引失败，请重新扫描".into());
    }
    Ok(result["added"][0].take())
}

pub fn pick_models(folder: bool, preferred_kind: Option<String>) -> Result<Option<Value>, String> {
    let mut scan = Scan::default();
    let preferred = preferred_kind.as_deref().filter(|kind| {
        matches!(
            *kind,
            "checkpoint" | "lora" | "vae" | "controlnet" | "text_encoder"
        )
    });
    if folder {
        let Some(root) = FileDialog::new()
            .set_title("扫描本地模型文件夹")
            .pick_folder()
        else {
            return Ok(None);
        };
        scan.folder(&root, preferred);
    } else {
        let Some(files) = FileDialog::new()
            .set_title("导入本地模型")
            .add_filter("模型文件", EXTENSIONS)
            .pick_files()
        else {
            return Ok(None);
        };
        scan.files(files, preferred);
    }
    scan.register(&registry_path()?).map(Some)
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct LocalModel {
    id: String,
    name: String,
    filename: String,
    kind: String,
    component: String,
    size: u64,
    family: &'static str,
    relative_path: String,
}

#[derive(Default)]
struct Scan {
    added: Vec<LocalModel>,
    paths: Registry,
    skipped: usize,
    duplicates: usize,
    visited: usize,
}

impl Scan {
    fn register(self, file: &Path) -> Result<Value, String> {
        if !self.paths.is_empty() {
            update_registry(file, |registry| registry.extend(self.paths))?;
        }
        Ok(json!({
            "added": self.added,
            "skipped": self.skipped,
            "duplicates": self.duplicates,
        }))
    }

    fn files(&mut self, files: Vec<PathBuf>, preferred: Option<&str>) {
        for file in files {
            if !self.visit(&file, None, preferred, 0) {
                break;
            }
        }
    }

    fn folder(&mut self, root: &Path, preferred: Option<&str>) {
        // Include the chosen folder's name, but never its parent path.
        let base = root.parent().unwrap_or(root);
        self.visit(root, Some(base), preferred, 0);
    }

    // A false return terminates the entire traversal, including ancestor loops.
    fn visit(
        &mut self,
        path: &Path,
        base: Option<&Path>,
        preferred: Option<&str>,
        depth: usize,
    ) -> bool {
        if self.visited >= MAX_ENTRIES || self.added.len() >= MAX_MODELS {
            // Count a truncated remainder once, without walking it just to count files.
            self.skipped += 1;
            return false;
        }
        self.visited += 1;
        let Ok(meta) = fs::symlink_metadata(path) else {
            self.skipped += 1;
            return true;
        };
        if is_link(&meta) || depth > MAX_DEPTH {
            self.skipped += 1;
        } else if meta.is_dir() && base.is_some() {
            let dir = path.file_name().unwrap_or_default().to_string_lossy();
            if dir.eq_ignore_ascii_case(".git") || dir.eq_ignore_ascii_case("node_modules") {
                return true;
            }
            let Ok(entries) = fs::read_dir(path) else {
                self.skipped += 1;
                return true;
            };
            for entry in entries {
                let Ok(entry) = entry else {
                    self.skipped += 1;
                    continue;
                };
                if !self.visit(&entry.path(), base, preferred, depth + 1) {
                    return false;
                }
            }
        } else if meta.is_file() && meta.len() > 0 && path.is_absolute() && supported(path) {
            let id = model_id(path);
            let std::collections::btree_map::Entry::Vacant(entry) = self.paths.entry(id.clone())
            else {
                self.duplicates += 1;
                return true;
            };
            entry.insert(path.to_owned());
            let relative = base
                .and_then(|dir| path.strip_prefix(dir).ok())
                .unwrap_or_else(|| Path::new(path.file_name().unwrap()));
            let name = path.file_stem().unwrap().to_string_lossy().into_owned();
            // A file picked directly can still be identified by its immediate folder.
            let mut parents = path
                .parent()
                .into_iter()
                .flat_map(|dir| dir.iter().rev())
                .take(relative.components().count().saturating_sub(1).max(1))
                .map(|part| part.to_string_lossy());
            let kind = preferred
                .or_else(|| parents.clone().find_map(|part| infer_kind(&part)))
                .or_else(|| infer_kind(&name))
                .unwrap_or("checkpoint");
            let family = infer_family(&name)
                .or_else(|| parents.clone().find_map(|part| infer_family(&part)))
                .unwrap_or("未识别");
            let component = if kind == "checkpoint"
                && (parents
                    .any(|part| matches!(compact(&part).as_str(), "unet" | "diffusionmodels"))
                    || matches!(family, "MiniMax H3" | "Wan 2.1" | "Wan 2.2"))
            {
                "diffusion_model"
            } else {
                kind
            };
            self.added.push(LocalModel {
                id,
                name,
                kind: kind.to_string(),
                component: component.to_string(),
                size: meta.len(),
                family,
                filename: path.file_name().unwrap().to_string_lossy().into_owned(),
                relative_path: relative.to_string_lossy().replace('\\', "/"),
            });
        } else {
            self.skipped += 1;
        }
        true
    }
}

fn is_link(meta: &fs::Metadata) -> bool {
    #[cfg(windows)]
    {
        use std::os::windows::fs::MetadataExt;
        // Includes junctions, symlinks and other reparse points.
        const FILE_ATTRIBUTE_REPARSE_POINT: u32 = 0x400;
        if meta.file_attributes() & FILE_ATTRIBUTE_REPARSE_POINT != 0 {
            return true;
        }
    }
    meta.file_type().is_symlink()
}

fn supported(path: &Path) -> bool {
    path.file_stem()
        .is_some_and(|s| !s.to_string_lossy().trim().is_empty())
        && path
            .extension()
            .and_then(|s| s.to_str())
            .is_some_and(|ext| {
                EXTENSIONS
                    .iter()
                    .any(|known| ext.eq_ignore_ascii_case(known))
            })
}

fn model_id(absolute: &Path) -> String {
    // FileDialog returns absolute paths. FNV-1a is a stable local identifier only.
    #[cfg(windows)]
    let normalized = absolute.to_string_lossy().replace('\\', "/").to_lowercase();
    #[cfg(windows)]
    let bytes = normalized.as_bytes();
    #[cfg(not(windows))]
    let bytes = absolute.as_os_str().as_encoded_bytes();
    let hash = bytes.iter().fold(0xcbf29ce484222325_u64, |hash, &byte| {
        (hash ^ u64::from(byte)).wrapping_mul(0x100000001b3)
    });
    format!("local:{hash:016x}")
}

fn compact(value: &str) -> String {
    value.to_ascii_lowercase().replace([' ', '.', '-', '_'], "")
}

fn infer_kind(value: &str) -> Option<&'static str> {
    let s = compact(value);
    if s.contains("lora") || s.contains("lycoris") || s.contains("locon") {
        Some("lora")
    } else if s.contains("controlnet") {
        Some("controlnet")
    } else if matches!(
        s.as_str(),
        "textencoder" | "textencoders" | "clip" | "clips"
    ) || ["umt5", "t5xxl", "clipg", "clipl", "qwen3vl"]
        .iter()
        .any(|prefix| s.starts_with(prefix))
    {
        Some("text_encoder")
    } else if s.starts_with("vae")
        || s == "fluxae"
        || value
            .split(|c: char| !c.is_ascii_alphanumeric())
            .any(|part| part.eq_ignore_ascii_case("vae"))
    {
        Some("vae")
    } else if matches!(
        s.as_str(),
        "checkpoint" | "checkpoints" | "unet" | "diffusionmodels"
    ) {
        Some("checkpoint")
    } else {
        None
    }
}

pub(crate) fn infer_family(value: &str) -> Option<&'static str> {
    let name = compact(value);
    let families = [
        ("minimaxh3", "MiniMax H3"),
        ("wan22", "Wan 2.2"),
        ("wan21", "Wan 2.1"),
        ("flux2", "FLUX.2"),
        ("flux1", "FLUX.1"),
        ("flux", "FLUX"),
        ("sdxl", "SDXL"),
        ("stablediffusionxl", "SDXL"),
        ("ponyxl", "SDXL"),
        ("illustrious", "SDXL"),
        ("animaginexl", "SDXL"),
        ("realvisxl", "SDXL"),
        ("juggernautxl", "SDXL"),
        ("dreamshaperxl", "SDXL"),
        ("anythingv5", "SD 1.5"),
        ("stablediffusion15", "SD 1.5"),
        ("stablediffusionv15", "SD 1.5"),
        ("sd35", "SD 3.5"),
        ("sd3", "SD 3"),
        ("sd21", "SD 2.1"),
        ("sd15", "SD 1.5"),
        ("qwenimage", "Qwen Image"),
    ];
    let name = name.replace("sdv", "sd");
    families
        .into_iter()
        .find_map(|(marker, family)| name.contains(marker).then_some(family))
        .or_else(|| name.starts_with("v15").then_some("SD 1.5"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn classifiers_and_extensions() {
        assert_eq!(infer_family("anything-v5-PrtRE"), Some("SD 1.5"));
        assert_eq!(
            infer_family("minimax_h3_fl2va_pruned_int8_convrot"),
            Some("MiniMax H3")
        );
        assert_eq!(infer_family("animagine-xl-3.1"), Some("SDXL"));
        assert_eq!(infer_family("wan2.1_t2v_1.3B"), Some("Wan 2.1"));
        assert_eq!(infer_kind("text_encoders"), Some("text_encoder"));
        assert_eq!(
            infer_kind("qwen3vl_32b_minimax_h3_nvfp4_awq"),
            Some("text_encoder")
        );
        assert_eq!(infer_kind("minimax_h3_video_vae_fp16"), Some("vae"));
        assert_eq!(infer_kind("diffusion_models"), Some("checkpoint"));
        assert_eq!(infer_kind("umt5_xxl_fp8"), Some("text_encoder"));
        assert_eq!(infer_family("flux1-dev-Q4"), Some("FLUX.1"));
        assert_eq!(infer_family("Wan_2.2"), Some("Wan 2.2"));
        assert_eq!(infer_family("sd-v3.5"), Some("SD 3.5"));
        assert_eq!(infer_family("SD_1-5"), Some("SD 1.5"));
        assert_eq!(infer_family("stable-diffusion-v1-5/model"), Some("SD 1.5"));
        assert_eq!(infer_kind("control_net"), Some("controlnet"));
        assert_eq!(infer_kind("vae-ft-mse"), Some("vae"));
        assert_eq!(infer_kind("LoRA"), Some("lora"));
        assert!(supported(Path::new("模型.SAFETENSORS")));
        assert!(!supported(Path::new("模型.ckpt.part")));
        assert!(!supported(Path::new(".gguf")));
    }

    #[test]
    fn registered_paths_survive_refresh_and_fail_closed_when_changed() {
        let root = env::temp_dir().join(format!(
            "matr-registry-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        let registry = root.join("model-paths.json");
        let folder = root.join("diffusion_models");
        fs::create_dir_all(&folder).unwrap();
        let model = folder.join("wan2.1_t2v.safetensors");
        let layer = root.join("局部调整_lora.safetensors");
        fs::write(&model, b"model").unwrap();
        fs::write(&layer, b"layer").unwrap();
        let model_key = model_id(&model);
        let layer_key = model_id(&layer);

        assert!(lookup(&registry, &model_key).is_err());
        let mut scan = Scan::default();
        scan.folder(&folder, None);
        let response = scan.register(&registry).unwrap();
        assert!(!response.to_string().contains("matr-registry-"));
        assert_eq!(response["added"][0]["component"], "diffusion_model");
        assert_eq!(lookup(&registry, &model_key).unwrap(), model);
        let mut scan = Scan::default();
        scan.files(vec![layer.clone(), layer.clone()], None);
        assert_eq!(scan.register(&registry).unwrap()["duplicates"], 1);
        assert_eq!(lookup(&registry, &layer_key).unwrap(), layer);
        assert_eq!(lookup(&registry, &model_key).unwrap(), model);

        // A stale or modified registry must not silently pick another file.
        update_registry(&registry, |map| {
            map.insert(model_key.clone(), layer.clone());
        })
        .unwrap();
        assert!(lookup(&registry, &model_key).is_err());
        fs::write(&layer, b"").unwrap();
        assert!(lookup(&registry, &layer_key).is_err());
        fs::remove_file(&layer).unwrap();
        assert!(lookup(&registry, &layer_key).is_err());
        fs::write(&registry, b"{").unwrap();
        assert!(update_registry(&registry, |_| {}).is_err());
        assert_eq!(fs::read(&registry).unwrap(), b"{");
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn metadata_index_is_private_and_stable_between_picker_modes() {
        let root = std::env::temp_dir().join(format!(
            "matr-catalog-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        fs::create_dir(&root).unwrap();
        let folder = root.join("models");
        let dir = folder.join("checkpoints/SDXL");
        fs::create_dir_all(&dir).unwrap();
        let file = dir.join("插画_vae.SAFETENSORS");
        fs::write(&file, b"stub").unwrap();
        fs::write(dir.join("empty.pt"), b"").unwrap();
        fs::write(dir.join("ignore.txt"), b"stub").unwrap();
        for ignored in [".git", "node_modules"] {
            fs::create_dir(folder.join(ignored)).unwrap();
            fs::write(folder.join(ignored).join("skip.bin"), b"stub").unwrap();
        }
        #[cfg(unix)]
        std::os::unix::fs::symlink(&folder, folder.join("loop")).unwrap();

        let mut tree = Scan::default();
        tree.folder(&folder, None);
        let mut selected = Scan::default();
        selected.files(vec![file.clone(), file], Some("lora"));
        fs::remove_dir_all(&root).unwrap();

        assert_eq!(tree.added.len(), 1);
        assert_eq!(tree.skipped, if cfg!(unix) { 3 } else { 2 });
        let item = &tree.added[0];
        assert_eq!(item.kind, "checkpoint");
        assert_eq!(item.family, "SDXL");
        assert_eq!(item.size, 4);
        assert_eq!(item.id, selected.added[0].id);
        assert_eq!(selected.duplicates, 1);
        assert_eq!(selected.added[0].kind, "lora");
        assert_eq!(selected.added[0].relative_path, item.filename);
        assert_eq!(
            json!(item)["relativePath"],
            "models/checkpoints/SDXL/插画_vae.SAFETENSORS"
        );
        assert!(!json!(item).to_string().contains("matr-catalog-"));
    }

    #[test]
    fn traversal_bound_is_enforced() {
        let mut scan = Scan {
            visited: MAX_ENTRIES,
            ..Scan::default()
        };
        assert!(!scan.visit(Path::new("unused"), None, None, 0));
        assert_eq!(scan.skipped, 1);
    }
}
