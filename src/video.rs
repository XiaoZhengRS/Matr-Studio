//! Native ComfyUI video graphs. The client supplies weight IDs, never node classes.
use crate::graph::{Loader, Plan};
use serde_json::{Value, json};

type Result<T> = std::result::Result<T, String>;
type Resolver<'a> = dyn FnMut(&str, &str) -> Result<String> + 'a;

fn number(v: &Value, label: &str, min: u64, max: u64) -> Result<u64> {
    v.as_u64()
        .filter(|n| (min..=max).contains(n))
        .ok_or_else(|| format!("{label}应为 {min} 至 {max} 的整数"))
}

fn weight<'a>(v: &'a Value, label: &str) -> Result<&'a str> {
    v.as_str()
        .filter(|id| !id.trim().is_empty())
        .ok_or_else(|| format!("请选择视频模型配套的{label}"))
}

pub fn compile(
    plan: &Plan<'_>,
    options: &Value,
    prefix: &str,
    model: &mut Resolver<'_>,
) -> Result<Value> {
    let h3 = match options["videoFamily"].as_str() {
        Some("minimax") => true,
        Some("wan") => false,
        _ => return Err("请选择 MiniMax H3 或 Wan 2.1 文生视频模型".into()),
    };
    let (align, stride, offset) = if h3 { (32, 17, 5) } else { (16, 4, 1) };
    let width = number(&plan.size["w"], "视频宽度", 64, 4096)?.div_ceil(align) * align;
    let height = number(&plan.size["h"], "视频高度", 64, 4096)?.div_ceil(align) * align;
    let fps = if h3 {
        24
    } else {
        number(&plan.size["fps"], "帧率", 1, 120)?
    };
    let requested = if options["frames"].is_null() {
        number(&plan.size["seconds"], "视频时长", 1, 120)? * fps
    } else {
        number(&options["frames"], "视频帧数", 1, 3600)?
    };
    let length = requested.saturating_sub(offset).div_ceil(stride) * stride + offset;
    if length > 3600 {
        return Err("对齐后的视频长度不能超过 3600 帧，请缩短时长".into());
    }
    if plan.positive.trim().is_empty() {
        return Err("请填写视频正向提示词".into());
    }
    if h3
        && plan
            .loaders
            .iter()
            .any(|op| matches!(op, Loader::Layer { .. }))
    {
        return Err("当前 MiniMax H3 工作流不支持 LoRA，请关闭叠加后再运行".into());
    }
    let encoder = weight(&options["textEncoder"], "文本编码器")?;
    let decoder = weight(&options["vae"], "视频 VAE")?;
    let [Loader::Base(base), layers @ ..] = plan.loaders.as_slice() else {
        return Err("请连接一个视频底模".into());
    };
    if layers.iter().any(|op| matches!(op, Loader::Base(_))) {
        return Err("文生视频只支持一个底模，请将模型和 CLIP 分支接至同一底模".into());
    }
    let mut graph = json!({
        "1":{"class_type":"UNETLoader","inputs":{"unet_name":model(base, "diffusion_models")?,"weight_dtype":"default"}},
        "2":{"class_type":"CLIPLoader","inputs":{"clip_name":model(encoder,"text_encoders")?,"type":if h3 {"minimax"} else {"wan"},"device":"default"}},
        "3":{"class_type":"VAELoader","inputs":{"vae_name":model(decoder,"vae")?}},
        "10":{"class_type":"VAEDecode","inputs":{"samples":["9",0],"vae":["3",0]}},
        "11":{"class_type":"CreateVideo","inputs":{"images":["10",0],"fps":fps}},
        "12":{"class_type":"SaveVideo","inputs":{"video":["11",0],"filename_prefix":prefix,"format":"mp4","codec":"auto"}}
    });
    if h3 {
        // H3 packs video and audio in one latent. VAEDecode selects only video.
        // The H3 template uses a single condition, without a negative branch or CFG.
        graph["4"] = json!({"class_type":"MiniMaxH3ImageToVideo","inputs":{
            "clip":["2",0],"vae":["3",0],"prompt":plan.positive,"width":width,"height":height,"length":length
        }});
        graph["5"] =
            json!({"class_type":"BasicGuider","inputs":{"model":["1",0],"conditioning":["4",0]}});
        graph["6"] =
            json!({"class_type":"RandomNoise","inputs":{"noise_seed":plan.sampler["seed"]}});
        graph["7"] =
            json!({"class_type":"KSamplerSelect","inputs":{"sampler_name":"res_multistep"}});
        graph["8"] = json!({"class_type":"BasicScheduler","inputs":{"model":["1",0],"scheduler":"simple","steps":plan.sampler["steps"],"denoise":1.0}});
        graph["9"] = json!({"class_type":"SamplerCustomAdvanced","inputs":{
            "noise":["6",0],"guider":["5",0],"sampler":["7",0],"sigmas":["8",0],"latent_image":["4",1]
        }});
    } else {
        // Loader index 0 maps to two separate operators, subsequent layers to 101+.
        let unet = |i: usize| {
            if i == 0 {
                json!(["1", 0])
            } else {
                json!([(100 + i).to_string(), 0])
            }
        };
        let clip = |i: usize| {
            if i == 0 {
                json!(["2", 0])
            } else {
                json!([(100 + i).to_string(), 1])
            }
        };
        for (i, layer) in layers.iter().enumerate() {
            let Loader::Layer {
                model: source,
                clip: text,
                id,
                weight,
            } = *layer
            else {
                unreachable!()
            };
            graph[(101 + i).to_string()] = json!({"class_type":"LoraLoader","inputs":{
                "model":unet(source),"clip":clip(text),"lora_name":model(id,"loras")?,
                "strength_model":weight,"strength_clip":weight
            }});
        }
        graph["4"] = json!({"class_type":"ModelSamplingSD3","inputs":{"model":unet(plan.model),"shift":8.0}});
        graph["5"] = json!({"class_type":"CLIPTextEncode","inputs":{"clip":clip(plan.positive_clip),"text":plan.positive}});
        graph["6"] = json!({"class_type":"CLIPTextEncode","inputs":{"clip":clip(plan.negative_clip),"text":plan.negative}});
        graph["7"] = json!({"class_type":"EmptyHunyuanLatentVideo","inputs":{
            "width":width,"height":height,"length":length,"batch_size":1
        }});
        let mut sampler = plan.sampler.clone();
        sampler["model"] = json!(["4", 0]);
        sampler["positive"] = json!(["5", 0]);
        sampler["negative"] = json!(["6", 0]);
        sampler["latent_image"] = json!(["7", 0]);
        graph["9"] = json!({"class_type":"KSampler","inputs":sampler});
    }
    Ok(graph)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn plan(size: &Value) -> Plan<'_> {
        Plan {
            loaders: vec![Loader::Base("base")],
            model: 0,
            positive_clip: 0,
            negative_clip: 0,
            positive: "山间晨雾",
            negative: "模糊",
            sampler: json!({"seed":42,"steps":5,"cfg":6.0,"denoise":1.0,
                "sampler_name":"uni_pc","scheduler":"simple"}),
            size,
        }
    }

    fn resolve(id: &str, group: &str) -> Result<String> {
        Ok(format!("{group}/{id}.safetensors"))
    }

    #[test]
    fn h3_uses_packed_latent_and_fixed_video_rate() {
        let size = json!({"w":960,"h":540,"seconds":4,"fps":16});
        let mut opts = json!({"videoFamily":"minimax","textEncoder":"encoder","vae":"vae"});
        let p = plan(&size);
        let g = compile(&p, &opts, "matr_test", &mut resolve).unwrap();
        assert_eq!(
            g["1"]["inputs"]["unet_name"],
            "diffusion_models/base.safetensors"
        );
        assert_eq!(g["2"]["inputs"]["type"], "minimax");
        assert_eq!(g["4"]["inputs"]["height"], 544);
        assert_eq!(g["4"]["inputs"]["length"], 107);
        assert_eq!(g["8"]["inputs"]["steps"], 5);
        assert_eq!(g["9"]["inputs"]["latent_image"], json!(["4", 1]));
        assert_eq!(g["11"]["inputs"]["fps"], 24);
        assert!(g["11"]["inputs"].get("audio").is_none());
        assert_eq!(g["12"]["inputs"]["format"], "mp4");
        assert_eq!(g["12"]["inputs"]["filename_prefix"], "matr_test");
        opts["frames"] = json!(5);
        let tiny = compile(&p, &opts, "matr_test", &mut resolve).unwrap();
        assert_eq!(tiny["4"]["inputs"]["length"], 5);
    }

    #[test]
    fn wan_preserves_layer_order_and_separate_prompt_branches() {
        let size = json!({"w":832,"h":480,"seconds":2,"fps":16});
        let opts = json!({"videoFamily":"wan","textEncoder":"umt5","vae":"wan_vae"});
        let mut p = plan(&size);
        p.loaders.extend([
            Loader::Layer {
                model: 0,
                clip: 0,
                id: "a",
                weight: 0.5,
            },
            Loader::Layer {
                model: 1,
                clip: 1,
                id: "b",
                weight: 0.8,
            },
        ]);
        p.model = 2;
        p.positive_clip = 1;
        let g = compile(&p, &opts, "matr_test", &mut resolve).unwrap();
        assert_eq!(g["101"]["inputs"]["model"], json!(["1", 0]));
        assert_eq!(g["101"]["inputs"]["clip"], json!(["2", 0]));
        assert_eq!(g["102"]["inputs"]["model"], json!(["101", 0]));
        assert_eq!(g["102"]["inputs"]["strength_clip"], 0.8);
        assert_eq!(g["4"]["inputs"]["model"], json!(["102", 0]));
        assert_eq!(g["5"]["inputs"]["clip"], json!(["101", 1]));
        assert_eq!(g["6"]["inputs"]["clip"], json!(["2", 0]));
        assert_eq!(g["7"]["inputs"]["length"], 33);
        assert_eq!(g["9"]["inputs"]["sampler_name"], "uni_pc");
        assert_eq!(g["11"]["inputs"]["fps"], 16);
    }

    #[test]
    fn reject_bad_video_settings_before_resolving_files() {
        let size = json!({"w":640,"h":384,"seconds":4,"fps":24});
        let mut p = plan(&size);
        let invalid = |p: &Plan<'_>, opts: Value| {
            compile(p, &opts, "matr_test", &mut |_, _| {
                panic!("不应访问本地文件")
            })
            .unwrap_err()
        };
        for opts in [
            json!({"videoFamily":"other"}),
            json!({"videoFamily":"wan","frames":-1}),
            json!({"videoFamily":"wan","frames":3600}),
            json!({"videoFamily":"minimax","textEncoder":"clip"}),
            json!({"videoFamily":"minimax","vae":"decoder"}),
        ] {
            assert!(!invalid(&p, opts).is_empty());
        }
        p.loaders.push(Loader::Layer {
            model: 0,
            clip: 0,
            id: "a",
            weight: 0.5,
        });
        assert!(invalid(&p, json!({"videoFamily":"minimax"})).contains("LoRA"));
    }
}
