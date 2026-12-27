//! Native file selection and metadata-only indexing. No weights are opened.
use std::{
    collections::HashSet,
    fs,
    path::{Path, PathBuf},
};

use rfd::FileDialog;
use serde::Serialize;
use serde_json::{Value, json};

const EXTENSIONS: &[&str] = &["safetensors", "gguf", "ckpt", "pt", "pth", "bin"];
const MAX_MODELS: usize = 2_048;
const MAX_ENTRIES: usize = 50_000;
const MAX_DEPTH: usize = 32;

pub fn pick_models(folder: bool, preferred_kind: Option<String>) -> Option<Value> {
    let mut scan = Scan::default();
    let preferred = preferred_kind
        .as_deref()
        .filter(|kind| matches!(*kind, "checkpoint" | "lora" | "vae" | "controlnet"));
    if folder {
        let root = FileDialog::new()
            .set_title("扫描本地模型文件夹")
            .pick_folder()?;
        scan.folder(&root, preferred);
    } else {
        let files = FileDialog::new()
            .set_title("导入本地模型")
            .add_filter("模型文件", EXTENSIONS)
            .pick_files()?;
        scan.files(files, preferred);
    }
    Some(json!({
        "added": scan.added,
        "skipped": scan.skipped,
        "duplicates": scan.duplicates,
    }))
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct LocalModel {
    id: String,
    name: String,
    filename: String,
    kind: String,
    size: u64,
    family: &'static str,
    relative_path: String,
}

#[derive(Default)]
struct Scan {
    added: Vec<LocalModel>,
    seen: HashSet<String>,
    skipped: usize,
    duplicates: usize,
    visited: usize,
}

impl Scan {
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
        } else if meta.is_file() && meta.len() > 0 && supported(path) {
            let id = model_id(path);
            if !self.seen.insert(id.clone()) {
                self.duplicates += 1;
                return true;
            }
            let relative = base
                .and_then(|dir| path.strip_prefix(dir).ok())
                .unwrap_or_else(|| Path::new(path.file_name().unwrap()));
            let name = path.file_stem().unwrap().to_string_lossy().into_owned();
            let mut parents = relative
                .parent()
                .into_iter()
                .flat_map(|dir| dir.iter().rev())
                .map(|part| part.to_string_lossy());
            let kind = preferred
                .or_else(|| parents.clone().find_map(|part| infer_kind(&part)))
                .or_else(|| infer_kind(&name))
                .unwrap_or("checkpoint");
            let family = infer_family(&name)
                .or_else(|| parents.find_map(|part| infer_family(&part)))
                .unwrap_or("未识别");
            self.added.push(LocalModel {
                id,
                name,
                kind: kind.to_string(),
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
    } else if s.starts_with("vae")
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

fn infer_family(value: &str) -> Option<&'static str> {
    let name = compact(value);
    let families = [
        ("flux2", "FLUX.2"),
        ("flux1", "FLUX.1"),
        ("flux", "FLUX"),
        ("sdxl", "SDXL"),
        ("stablediffusionxl", "SDXL"),
        ("ponyxl", "SDXL"),
        ("illustrious", "SDXL"),
        ("sd35", "SD 3.5"),
        ("sd3", "SD 3"),
        ("sd21", "SD 2.1"),
        ("sd15", "SD 1.5"),
        ("qwenimage", "Qwen Image"),
        ("wan22", "Wan 2.2"),
        ("wan21", "Wan 2.1"),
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
        assert_eq!(infer_family("flux1-dev-Q4"), Some("FLUX.1"));
        assert_eq!(infer_family("Wan_2.2"), Some("Wan 2.2"));
        assert_eq!(infer_family("sd-v3.5"), Some("SD 3.5"));
        assert_eq!(infer_family("SD_1-5"), Some("SD 1.5"));
        assert_eq!(infer_kind("control_net"), Some("controlnet"));
        assert_eq!(infer_kind("vae-ft-mse"), Some("vae"));
        assert_eq!(infer_kind("LoRA"), Some("lora"));
        assert!(supported(Path::new("模型.SAFETENSORS")));
        assert!(!supported(Path::new("模型.ckpt.part")));
        assert!(!supported(Path::new(".gguf")));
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
