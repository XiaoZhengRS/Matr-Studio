//! Optional, separately loaded SD components and the required video weights.
//! Check the selected hub's metadata against known file contents before offering
//! the plan. The downloader uses that same revision and verifies the bytes.
use crate::hubs::{RemoteFile, Source};
use serde_json::{Value, json};
use std::collections::{HashMap, hash_map::Entry};

struct Component {
    role: &'static str,
    repo: &'static str,
    path: &'static str,
    size: u64,
    sha256: &'static str,
}

const SD15_BASE: &str = "stable-diffusion-v1-5/stable-diffusion-v1-5";
const SD15: &[Component] = &[
    Component {
        role: "vae",
        repo: "stabilityai/sd-vae-ft-mse-original",
        path: "vae-ft-mse-840000-ema-pruned.safetensors",
        size: 334_641_190,
        sha256: "735e4c3a447a3255760d7f86845f09f937809baa529c17370d83e4c3758f3c75",
    },
    Component {
        role: "clip_l",
        repo: SD15_BASE,
        path: "text_encoder/model.safetensors",
        size: 492_265_874,
        sha256: "d008943c017f0092921106440254dbbe00b6a285f7883ec8ba160c3faad88334",
    },
];

// These named files are byte-identical to the FP16 text_encoder and
// text_encoder_2 weights in stabilityai/stable-diffusion-xl-base-1.0.
const SDXL_CLIP: &str = "Comfy-Org/stable-diffusion-3.5-fp8";
const SDXL: &[Component] = &[
    Component {
        role: "vae",
        repo: "stabilityai/sdxl-vae",
        path: "sdxl_vae.safetensors",
        size: 334_641_164,
        sha256: "63aeecb90ff7bc1c115395962d3e803571385b61938377bc7089b36e81e92e2e",
    },
    Component {
        role: "clip_l",
        repo: SDXL_CLIP,
        path: "text_encoders/clip_l.safetensors",
        size: 246_144_152,
        sha256: "660c6f5b1abae9dc498ac2d21e1347d2abdb0cf6c0c0c8576cd796491d9a6cdd",
    },
    Component {
        role: "clip_g",
        repo: SDXL_CLIP,
        path: "text_encoders/clip_g.safetensors",
        size: 1_389_382_176,
        sha256: "ec310df2af79c318e24d20511b601a591ca8cd4f1fce1d8dff822a356bcdb1f4",
    },
];

const WAN_REPO: &str = "Comfy-Org/Wan_2.1_ComfyUI_repackaged";
const WAN: &[Component] = &[
    Component {
        role: "vae",
        repo: WAN_REPO,
        path: "split_files/vae/wan_2.1_vae.safetensors",
        size: 253_815_318,
        sha256: "2fc39d31359a4b0a64f55876d8ff7fa8d780956ae2cb13463b0223e15148976b",
    },
    Component {
        role: "text_encoder",
        repo: WAN_REPO,
        path: "split_files/text_encoders/umt5_xxl_fp8_e4m3fn_scaled.safetensors",
        size: 6_735_906_897,
        sha256: "c3355d30191f1f066b26d93fba017ae9809dce6c627dda5f6a66eaa651204f68",
    },
];

const MINIMAX_REPO: &str = "Comfy-Org/MiniMax-H3";
const MINIMAX: &[Component] = &[
    Component {
        role: "vae",
        repo: MINIMAX_REPO,
        path: "vae/minimax_h3_video_vae_fp16.safetensors",
        size: 5_207_808_496,
        sha256: "7c1f131492e7eddacaac9069a61b81bdd39de5cc96561e677c5eab1cdce5e522",
    },
    Component {
        role: "text_encoder",
        repo: MINIMAX_REPO,
        path: "text_encoders/qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors",
        size: 15_687_142_551,
        sha256: "35a88d51044231fe332301d7a62aa81e3f2cba62febeb446e2c1e3e0ef76f2c6",
    },
];

/// A shared repository may be named for a different model family.
/// Only label an installed companion by the hash of its verified bytes.
pub fn identify(sha: &str, kind: &str) -> Option<(&'static str, &'static str)> {
    for (family, items) in [
        ("SD 1.5", SD15),
        ("SDXL", SDXL),
        ("MiniMax H3", MINIMAX),
        ("Wan 2.1", WAN),
    ] {
        for item in items {
            let (expected, label) = match item.role {
                "vae" => ("vae", "VAE"),
                "clip_l" => ("text_encoder", "CLIP-L"),
                "clip_g" => ("text_encoder", "CLIP-G"),
                _ => ("text_encoder", "文本编码器"),
            };
            if item.sha256 == sha && expected == kind {
                return Some((family, label));
            }
        }
    }
    None
}

fn selection(payload: &Value) -> Result<Vec<&'static Component>, String> {
    let catalog = match payload["family"].as_str() {
        Some("sd15") => SD15,
        Some("sdxl") => SDXL,
        Some("wan") => WAN,
        Some("minimax") => MINIMAX,
        _ => return Err("当前模型系列暂无配套组件清单".into()),
    };
    let roles = payload["kinds"]
        .as_array()
        .filter(|roles| !roles.is_empty())
        .ok_or("请选择需要安装的配套组件")?;
    let mut selected = Vec::new();
    for (i, role) in roles.iter().enumerate() {
        if roles[..i].contains(role) {
            return Err("配套组件选择重复".into());
        }
        selected.push(
            catalog
                .iter()
                .find(|c| role == c.role)
                .ok_or("所选组件与模型系列不匹配")?,
        );
    }
    Ok(selected)
}

impl Component {
    fn repository(&self, provider: &str) -> &'static str {
        match (provider, self.repo) {
            ("modelscope", SD15_BASE) => "AI-ModelScope/stable-diffusion-v1-5",
            _ => self.repo,
        }
    }
}

fn preview(provider: &str, selected: &[&Component]) -> Value {
    let items: Vec<_> = selected
        .iter()
        .map(|component| {
            let kind = match component.role {
                "clip_l" | "clip_g" => "text_encoder",
                role => role,
            };
            json!({
                "provider":provider, "repo":component.repository(provider), "path":component.path,
                "role":component.role, "kind":kind, "size":component.size, "sha256":component.sha256
            })
        })
        .collect();
    let total: u64 = selected.iter().map(|component| component.size).sum();
    json!({"items":items, "total":total})
}

fn resolve(
    provider: &str,
    selected: &[&Component],
    mut list: impl FnMut(&str) -> Result<Vec<RemoteFile>, String>,
) -> Result<(Value, Vec<RemoteFile>), String> {
    let mut repos = HashMap::new();
    let mut files = Vec::new();
    let mut result = preview(provider, selected);
    for (index, component) in selected.iter().enumerate() {
        let repo = component.repository(provider);
        let listing = match repos.entry(repo) {
            Entry::Occupied(entry) => entry.into_mut(),
            Entry::Vacant(entry) => {
                entry.insert(list(repo).map_err(|e| format!("{provider} · {repo}：{e}"))?)
            }
        };
        let file = listing
            .iter()
            .find(|f| f.repo == repo && f.path == component.path)
            .ok_or_else(|| {
                format!(
                    "{provider} 暂未提供配套文件 {repo}/{}，请尝试其他来源",
                    component.path
                )
            })?;
        if file.size != component.size || file.sha256.as_deref() != Some(component.sha256) {
            return Err(format!(
                "{} 的大小或 SHA-256 与配套清单不符，已取消安装，请检查客户端更新",
                file.path
            ));
        }
        result["items"][index]["revision"] = json!(file.revision);
        files.push(file.clone());
    }
    Ok((result, files))
}

pub fn plan(payload: &Value) -> Result<Value, String> {
    let provider = payload["provider"].as_str().ok_or("请选择模型来源")?;
    let selected = selection(payload)?;
    if payload["preview"] == true {
        // Offline previews need a valid hub ID but never use its credentials.
        Source::new(provider, "")?;
        return Ok(preview(provider, &selected));
    }
    let source = Source::new(provider, payload["token"].as_str().unwrap_or_default())?;
    let (result, files) = resolve(provider, &selected, |repo| source.files(repo))?;
    crate::downloads::cache_listing(provider, files);
    Ok(result)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn canonical_labels_require_matching_kind() {
        assert_eq!(
            identify(SD15[1].sha256, "text_encoder"),
            Some(("SD 1.5", "CLIP-L"))
        );
        assert_eq!(identify(SD15[1].sha256, "vae"), None);
        assert_eq!(
            identify(SDXL[2].sha256, "text_encoder"),
            Some(("SDXL", "CLIP-G"))
        );
    }
    fn remote(repo: &str, component: &Component) -> RemoteFile {
        RemoteFile {
            repo: repo.into(),
            path: component.path.into(),
            size: component.size,
            sha256: Some(component.sha256.into()),
            revision: "b".repeat(40),
        }
    }

    #[test]
    fn offline_preview_uses_hub_paths_without_credentials_or_revisions() {
        for (provider, repo) in [
            ("hf", SD15_BASE),
            ("modelscope", "AI-ModelScope/stable-diffusion-v1-5"),
        ] {
            let result = plan(&json!({
                "preview":true, "provider":provider, "family":"sd15",
                "kinds":["vae","clip_l"], "token":"invalid\ncredential"
            }))
            .unwrap();
            assert_eq!(result["total"], 826_907_064);
            let clip = &result["items"][1];
            assert_eq!(clip["provider"], provider);
            assert_eq!(clip["repo"], repo);
            assert_eq!(clip["path"], SD15[1].path);
            assert_eq!(clip["sha256"], SD15[1].sha256);
            assert_eq!(clip["size"], SD15[1].size);
            assert_eq!(clip["role"], "clip_l");
            assert_eq!(clip["kind"], "text_encoder");
            assert!(clip.get("revision").is_none());
        }
    }

    #[test]
    fn reject_incompatible_or_duplicate_roles_before_network() {
        for (family, kinds) in [
            ("unknown", json!(["vae"])),
            ("sd15", json!(["vae", "clip_g"])),
            ("sdxl", json!(["text_encoder"])),
            ("wan", json!(["vae", "vae"])),
            ("minimax", json!(["clip_l"])),
            ("wan", json!([])),
        ] {
            assert!(plan(&json!({"provider":"hf","family":family,"kinds":kinds})).is_err());
        }
    }

    #[test]
    fn distinguish_clip_roles_and_only_cache_selected_weights() {
        let selected = selection(&json!({"family":"sdxl","kinds":["clip_g","clip_l"]})).unwrap();
        let mut calls = 0;
        let (result, files) = resolve("hf", &selected, |repo| {
            calls += 1;
            assert_eq!(repo, SDXL_CLIP);
            Ok(SDXL.iter().map(|c| remote(repo, c)).collect())
        })
        .unwrap();
        assert_eq!(calls, 1);
        assert_eq!(files.len(), 2);
        assert_eq!(result["total"], 1_635_526_328_u64);
        for (i, role) in ["clip_g", "clip_l"].iter().enumerate() {
            let item = &result["items"][i];
            assert_eq!(item["role"], *role);
            assert_eq!(item["kind"], "text_encoder");
            assert_eq!(item["provider"], "hf");
            assert_eq!(item["path"], files[i].path);
            assert_eq!(item["revision"], files[i].revision);
        }
    }

    #[test]
    fn only_accept_the_exact_provider_file() {
        let selected = selection(&json!({"family":"sd15","kinds":["clip_l"]})).unwrap();
        let repo = "AI-ModelScope/stable-diffusion-v1-5";
        let valid = remote(repo, selected[0]);
        assert!(resolve("modelscope", &selected, |_| Ok(vec![valid.clone()])).is_ok());
        for invalid in [
            RemoteFile {
                repo: SD15_BASE.into(),
                ..valid.clone()
            },
            RemoteFile {
                path: "other/model.safetensors".into(),
                ..valid.clone()
            },
            RemoteFile {
                size: 1,
                ..valid.clone()
            },
            RemoteFile {
                sha256: None,
                ..valid.clone()
            },
            RemoteFile {
                sha256: Some("0".repeat(64)),
                ..valid
            },
        ] {
            assert!(resolve("modelscope", &selected, |_| Ok(vec![invalid.clone()])).is_err());
        }
    }

    #[test]
    #[ignore = "queries the public hubs for component metadata without downloading weights"]
    fn public_component_metadata() {
        for provider in ["hf", "modelscope"] {
            for (family, catalog) in [
                ("sd15", SD15),
                ("sdxl", SDXL),
                ("minimax", MINIMAX),
                ("wan", WAN),
            ] {
                let kinds: Vec<_> = catalog.iter().map(|c| c.role).collect();
                let result =
                    plan(&json!({"family":family,"provider":provider,"kinds":kinds})).unwrap();
                assert_eq!(result["items"].as_array().unwrap().len(), kinds.len());
                assert_eq!(result["total"], catalog.iter().map(|c| c.size).sum::<u64>());
                println!("{provider} {family}: {} bytes", result["total"]);
            }
        }
    }
}
