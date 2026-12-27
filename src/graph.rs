//! Compile the connected canvas to a closed set of ComfyUI operators.
//! User node IDs, class names and paths never enter the API graph.
use serde_json::{Value, json};
use std::collections::{HashMap, HashSet};

type Result<T> = std::result::Result<T, String>;
type Resolver<'a> = dyn FnMut(&str, &str) -> Result<String> + 'a;

/// A loader produces both a model and a CLIP. Their input branches may differ.
#[derive(Debug)]
pub(crate) enum Loader<'a> {
    Base(&'a str),
    Layer {
        model: usize,
        clip: usize,
        id: &'a str,
        weight: f64,
    },
}

#[derive(Debug)]
pub(crate) struct Plan<'a> {
    pub loaders: Vec<Loader<'a>>,
    pub model: usize,
    pub positive_clip: usize,
    pub negative_clip: usize,
    pub positive: &'a str,
    pub negative: &'a str,
    pub sampler: Value,
    pub size: &'a Value,
}

struct Graph<'a> {
    nodes: HashMap<&'a str, &'a Value>,
    inputs: HashMap<(&'a str, &'a str), &'a str>,
}

fn ports(kind: &str) -> Result<(&'static [&'static str], &'static [&'static str])> {
    Ok(match kind {
        "model" => (&[], &["model", "clip"]),
        "lora" => (&["model", "clip"], &["model", "clip"]),
        "positive" => (&["clip"], &["positive"]),
        "negative" => (&["clip"], &["negative"]),
        "size" | "videoSize" => (&[], &["latent"]),
        "sampler" => (&["model", "positive", "negative", "latent"], &["image"]),
        "videoSampler" => (&["model", "positive", "negative", "latent"], &["video"]),
        "preview" => (&["image"], &[]),
        "videoPreview" => (&["video"], &[]),
        "text" => (&[], &["text"]),
        "merge" => (&["text"], &["text"]),
        "vae" => (&[], &["vae"]),
        "decode" => (&["latent", "vae"], &["image"]),
        "upload" => (&[], &["image"]),
        "upscale" => (&["image"], &["image"]),
        "videoUpload" => (&[], &["video"]),
        "frame" => (&["image"], &["latent"]),
        "capture" => (&["video"], &["image"]),
        "note" => (&[], &[]),
        _ => return Err("工作流包含未知节点，请检查节点类型".into()),
    })
}

fn required<'a>(value: &'a Value, label: &str) -> Result<&'a str> {
    value
        .as_str()
        .filter(|s| !s.trim().is_empty())
        .ok_or_else(|| format!("请填写或选择{label}"))
}

fn integer(v: &Value, label: &str, min: u64, max: u64) -> Result<u64> {
    v.as_u64()
        .filter(|x| (min..=max).contains(x))
        .ok_or_else(|| format!("{label}应为 {min} 至 {max} 的整数"))
}

fn number(v: &Value, label: &str, min: f64, max: f64) -> Result<f64> {
    v.as_f64()
        .filter(|x| (min..=max).contains(x))
        .ok_or_else(|| format!("{label}应在 {min} 至 {max} 之间"))
}

impl<'a> Graph<'a> {
    fn read(flow: &'a Value) -> Result<Self> {
        let nodes = flow["nodes"]
            .as_array()
            .filter(|n| (1..=300).contains(&n.len()))
            .ok_or("工作流节点数应在 1 至 300 之间")?;
        let edges = flow["edges"]
            .as_array()
            .filter(|e| e.len() <= 1500)
            .ok_or("工作流连线列表有误")?;
        let mut graph = Graph {
            nodes: HashMap::new(),
            inputs: HashMap::new(),
        };
        for node in nodes {
            let id = required(&node["id"], "节点编号")?;
            let data = &node["data"];
            ports(required(&data["kind"], "节点类型")?)?;
            if id.len() > 128 || graph.nodes.insert(id, data).is_some() {
                return Err("节点编号重复或过长".into());
            }
        }
        for edge in edges {
            let src = required(&edge["source"], "输出节点")?;
            let dst = required(&edge["target"], "输入节点")?;
            let out = required(&edge["sourceHandle"], "输出端口")?
                .strip_prefix("out-")
                .ok_or("输出端口无效")?;
            let input = required(&edge["targetHandle"], "输入端口")?
                .strip_prefix("in-")
                .ok_or("输入端口无效")?;
            if out != input
                || !ports(graph.kind(src)?)?.1.contains(&out)
                || !ports(graph.kind(dst)?)?.0.contains(&input)
            {
                return Err("工作流存在错误连线，请连接类型相同的端口".into());
            }
            if graph.inputs.insert((dst, input), src).is_some() {
                return Err("同一输入端口不能连接多个来源".into());
            }
        }
        // Topological validation includes disabled or disconnected branches too.
        let mut done = HashSet::new();
        while done.len() < nodes.len() {
            let before = done.len();
            for &id in graph.nodes.keys() {
                if ports(graph.kind(id)?)?.0.iter().all(|port| {
                    graph
                        .inputs
                        .get(&(id, *port))
                        .is_none_or(|src| done.contains(src))
                }) {
                    done.insert(id);
                }
            }
            if done.len() == before {
                return Err("工作流存在循环连线".into());
            }
        }
        Ok(graph)
    }

    fn kind(&self, id: &str) -> Result<&'a str> {
        self.nodes
            .get(id)
            .and_then(|d| d["kind"].as_str())
            .ok_or_else(|| "连线引用了不存在的节点".into())
    }

    fn input(&self, id: &str, port: &str) -> Result<&'a str> {
        self.inputs
            .get(&(id, port))
            .copied()
            .ok_or_else(|| format!("节点 {id} 缺少 {port} 输入连线"))
    }

    fn prompt(&self, id: &str) -> Result<&'a str> {
        let text = self.nodes[id]["prompt"].as_str().ok_or("提示词内容无效")?;
        if text.len() > 32_768 {
            return Err("提示词过长，请精简内容".into());
        }
        Ok(text)
    }
}

/// Resolve only the loaders upstream of the output. A single canvas node can
/// feed the sampler and both text encoders without loading the weights thrice.
#[derive(Default)]
struct Loaders<'a> {
    ops: Vec<Loader<'a>>,
    memo: HashMap<&'a str, (usize, usize)>,
}

impl<'a> Loaders<'a> {
    fn visit(&mut self, g: &Graph<'a>, node: &'a str, depth: usize) -> Result<(usize, usize)> {
        if let Some(&index) = self.memo.get(node) {
            return Ok(index);
        }
        if depth > 32 {
            return Err("LoRA 串联过深，请合并叠加节点".into());
        }
        let data = g.nodes[node];
        let (mut model, mut clip) = match g.kind(node)? {
            "model" => {
                let i = self.ops.len();
                if i >= 32 {
                    return Err("模型与 LoRA 加载总数不能超过 32".into());
                }
                self.ops
                    .push(Loader::Base(required(&data["model"], "本地底模")?));
                (i, i)
            }
            "lora" => (
                self.visit(g, g.input(node, "model")?, depth + 1)?.0,
                self.visit(g, g.input(node, "clip")?, depth + 1)?.1,
            ),
            _ => return Err("模型和 CLIP 必须来自底模或 LoRA 节点".into()),
        };
        if let Some(layers) = data.get("layers") {
            for layer in layers.as_array().ok_or("LoRA 列表有误")? {
                if !layer["enabled"].as_bool().ok_or("LoRA 启用状态有误")? {
                    continue;
                }
                let weight = number(&layer["weight"], "LoRA 强度", -2.0, 2.0)?;
                if weight == 0.0 {
                    continue;
                }
                if self.ops.len() >= 32 {
                    return Err("模型与 LoRA 加载总数不能超过 32".into());
                }
                self.ops.push(Loader::Layer {
                    model,
                    clip,
                    id: required(&layer["model"], "本地 LoRA")?,
                    weight,
                });
                model = self.ops.len() - 1;
                clip = model;
            }
        }
        self.memo.insert(node, (model, clip));
        Ok((model, clip))
    }
}

fn sampling(data: &Value) -> Result<Value> {
    let algorithm = match data["algorithm"].as_str() {
        Some("DPM++ 2M") => "dpmpp_2m",
        Some("DPM++ SDE") => "dpmpp_sde",
        Some("Euler") => "euler",
        Some("Euler a") => "euler_ancestral",
        Some("UniPC") => "uni_pc",
        Some("DDIM") => "ddim",
        _ => return Err("采样器不支持，请重新选择".into()),
    };
    let scheduler = match data["scheduler"].as_str() {
        Some("Karras") => "karras",
        Some("Simple") => "simple",
        Some("Normal") => "normal",
        Some("Exponential") => "exponential",
        Some("SGM Uniform") => "sgm_uniform",
        _ => return Err("调度器不支持，请重新选择".into()),
    };
    Ok(json!({
        "seed":integer(&data["seed"],"种子",0,u32::MAX as u64)?,
        "steps":integer(&data["steps"],"采样步数",1,100)?,
        "cfg":number(&data["cfg"],"CFG",0.,30.)?,
        "denoise":number(&data["denoise"],"降噪强度",0.,1.)?,
        "sampler_name":algorithm,"scheduler":scheduler
    }))
}

impl<'a> Plan<'a> {
    pub(crate) fn parse(flow: &'a Value, mode: &str) -> Result<Self> {
        let (preview, sampler, size) = match mode {
            "image" => ("preview", "sampler", "size"),
            "video" => ("videoPreview", "videoSampler", "videoSize"),
            _ => return Err("未知生成模式".into()),
        };
        let g = Graph::read(flow)?;
        let mut previews = g.nodes.iter().filter(|(_, d)| d["kind"] == preview);
        let (&root, _) = previews.next().ok_or("请添加一个预览节点并连接采样器")?;
        if previews.next().is_some() {
            return Err("请只保留一个输出预览节点".into());
        }
        let s = g.input(root, mode)?;
        if g.kind(s)? != sampler {
            return Err("当前仅支持将对应采样器直接连接至预览节点".into());
        }
        let z = g.input(s, "latent")?;
        if g.kind(z)? != size {
            return Err("请将图像尺寸或视频参数连接到对应的采样器".into());
        }
        let pos = g.input(s, "positive")?;
        let neg = g.input(s, "negative")?;
        let mut loaders = Loaders::default();
        Ok(Plan {
            model: loaders.visit(&g, g.input(s, "model")?, 0)?.0,
            positive_clip: loaders.visit(&g, g.input(pos, "clip")?, 0)?.1,
            negative_clip: loaders.visit(&g, g.input(neg, "clip")?, 0)?.1,
            loaders: loaders.ops,
            positive: g.prompt(pos)?,
            negative: g.prompt(neg)?,
            sampler: sampling(g.nodes[s])?,
            size: g.nodes[z],
        })
    }
}

/// Build one encoder for the sampler's base model. Both LoRA layers and raw
/// prompt branches must see this output in place of the checkpoint's CLIP.
fn image_encoder(options: &Value, split: bool, model: &mut Resolver<'_>) -> Result<Option<Value>> {
    let optional = |key: &str| match &options[key] {
        Value::Null => Ok(None),
        Value::String(id) => Ok((!id.trim().is_empty()).then_some(id.as_str())),
        _ => Err("图像文本编码器选项无效"),
    };
    let l = optional("clipL")?;
    let g = optional("clipG")?;
    if !split && l.is_none() && g.is_none() {
        return Ok(None);
    }
    let l = l.ok_or("请选择配套的 CLIP-L 文本编码器")?;
    let node = match options["imageFamily"].as_str() {
        Some("sd15") => {
            if g.is_some() {
                return Err("SD 1.x 仅支持 CLIP-L，请取消 CLIP-G".into());
            }
            json!({"class_type":"CLIPLoader","inputs":{
                "clip_name":model(l,"text_encoders")?,"type":"stable_diffusion","device":"default"
            }})
        }
        Some("sdxl") => {
            let g = g.ok_or("SDXL 需要同时选择 CLIP-L 和 CLIP-G 文本编码器")?;
            if l == g {
                return Err("SDXL 的 CLIP-L 和 CLIP-G 不能使用同一个文件".into());
            }
            json!({"class_type":"DualCLIPLoader","inputs":{
                "clip_name1":model(l,"text_encoders")?,"clip_name2":model(g,"text_encoders")?,
                "type":"sdxl","device":"default"
            }})
        }
        _ => return Err("使用外置文本编码器时请选择 SD 1.x 或 SDXL".into()),
    };
    Ok(Some(node))
}

pub fn compile(
    flow: &Value,
    mode: &str,
    options: &Value,
    prefix: &str,
    model: &mut Resolver<'_>,
) -> Result<Value> {
    if prefix.is_empty()
        || prefix.len() > 100
        || !prefix
            .bytes()
            .all(|b| b.is_ascii_alphanumeric() || b == b'_')
    {
        return Err("输出文件名前缀无效".into());
    }
    let plan = Plan::parse(flow, mode)?;
    if mode == "video" {
        return crate::video::compile(&plan, options, prefix, model);
    }
    let width = integer(&plan.size["w"], "宽度", 64, 4096)?;
    let height = integer(&plan.size["h"], "高度", 64, 4096)?;
    let batch = integer(&plan.size["batch"], "批次大小", 1, 8)?;
    if width % 8 != 0 || height % 8 != 0 || width * height * batch > 16_777_216 {
        return Err("图像宽高应为 8 的倍数，批次总像素不能超过 16777216".into());
    }
    let split = match &options["imageSplit"] {
        Value::Null => false,
        Value::Bool(enabled) => *enabled,
        _ => return Err("图像模型加载模式无效".into()),
    };
    if split {
        if plan
            .loaders
            .iter()
            .filter(|op| matches!(op, Loader::Base(_)))
            .count()
            != 1
        {
            return Err("分体式图像模型只支持一个底模，请将模型和 CLIP 分支接至同一底模".into());
        }
        required(&options["vae"], "分体式图像模型配套的 VAE")?;
    }
    let mut base = plan.model;
    while let Loader::Layer { model, .. } = plan.loaders[base] {
        base = model;
    }
    let mut graph = json!({});
    let encoder = image_encoder(options, split, model)?;
    let external_clip = encoder.is_some();
    if let Some(node) = encoder {
        graph["99"] = node;
    }
    let link = |index: usize, port: usize| json!([(index + 1).to_string(), port]);
    let clip_link = |index: usize| {
        if external_clip && index == base {
            json!(["99", 0])
        } else {
            link(index, 1)
        }
    };
    for (i, op) in plan.loaders.iter().enumerate() {
        let loader = match *op {
            Loader::Base(id) if split => {
                json!({"class_type":"UNETLoader","inputs":{
                    "unet_name":model(id,"diffusion_models")?,"weight_dtype":"default"
                }})
            }
            Loader::Base(id) => {
                let name = model(id, "checkpoints")?;
                json!({"class_type":"CheckpointLoaderSimple","inputs":{"ckpt_name":name}})
            }
            Loader::Layer {
                model: source,
                clip,
                id,
                weight,
            } => {
                let name = model(id, "loras")?;
                json!({"class_type":"LoraLoader","inputs":{
                    "model":link(source,0),"clip":clip_link(clip),"lora_name":name,
                    "strength_model":weight,"strength_clip":weight
                }})
            }
        };
        graph[(i + 1).to_string()] = loader;
    }
    let vae = if let Some(id) = options["vae"].as_str().filter(|s| !s.is_empty()) {
        graph["100"] = json!({"class_type":"VAELoader","inputs":{"vae_name":model(id,"vae")?}});
        json!(["100", 0])
    } else {
        link(base, 2)
    };
    for (id, text, clip) in [
        ("101", plan.positive, plan.positive_clip),
        ("102", plan.negative, plan.negative_clip),
    ] {
        graph[id] =
            json!({"class_type":"CLIPTextEncode","inputs":{"text":text,"clip":clip_link(clip)}});
    }
    graph["103"] = json!({"class_type":"EmptyLatentImage","inputs":{"width":width,"height":height,"batch_size":batch}});
    let mut sampler = plan.sampler;
    sampler["model"] = link(plan.model, 0);
    sampler["positive"] = json!(["101", 0]);
    sampler["negative"] = json!(["102", 0]);
    sampler["latent_image"] = json!(["103", 0]);
    graph["104"] = json!({"class_type":"KSampler","inputs":sampler});
    graph["105"] = json!({"class_type":"VAEDecode","inputs":{"samples":["104",0],"vae":vae}});
    graph["106"] =
        json!({"class_type":"SaveImage","inputs":{"images":["105",0],"filename_prefix":prefix}});
    Ok(graph)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn wire(source: &str, target: &str, port: &str) -> Value {
        json!({"source":source,"target":target,"sourceHandle":format!("out-{port}"),"targetHandle":format!("in-{port}")})
    }

    fn example() -> Value {
        json!({
            "nodes":[
                {"id":"m","data":{"kind":"model","model":"base","layers":[
                    {"model":"disabled","weight":1,"enabled":false},
                    {"model":"a","weight":0.5,"enabled":true},
                    {"model":"b","weight":0.8,"enabled":true},
                    {"model":"zero","weight":0,"enabled":true}
                ]}},
                {"id":"z","data":{"kind":"size","w":512,"h":768,"batch":2}},
                {"id":"p","data":{"kind":"positive","prompt":"海岸"}},
                {"id":"n","data":{"kind":"negative","prompt":"过曝"}},
                {"id":"s","data":{"kind":"sampler","algorithm":"DPM++ 2M","scheduler":"Karras","steps":12,"cfg":7,"denoise":1,"seed":123}},
                {"id":"o","data":{"kind":"preview"}},
                {"id":"unused","data":{"kind":"model","model":"orphan"}}
            ],
            "edges":[wire("m","s","model"),wire("z","s","latent"),wire("p","s","positive"),
                wire("n","s","negative"),wire("m","p","clip"),wire("m","n","clip"),wire("s","o","image")]
        })
    }

    fn render(flow: &Value) -> Result<Value> {
        compile(flow, "image", &Value::Null, "matr_123", &mut |id, _| {
            Ok(id.to_owned())
        })
    }

    fn image_with(flow: &Value, options: &Value) -> Result<Value> {
        compile(flow, "image", options, "matr_123", &mut |id, group| {
            Ok(format!("{group}/{id}"))
        })
    }

    #[test]
    fn split_sdxl_uses_dual_clip_before_stacked_loras() {
        let opts =
            json!({"imageFamily":"sdxl","imageSplit":true,"clipL":"l","clipG":"g","vae":"v"});
        let graph = image_with(&example(), &opts).unwrap();
        assert_eq!(
            graph["1"],
            json!({"class_type":"UNETLoader","inputs":{
                "unet_name":"diffusion_models/base","weight_dtype":"default"
            }})
        );
        assert_eq!(
            graph["99"],
            json!({"class_type":"DualCLIPLoader","inputs":{
                "clip_name1":"text_encoders/l","clip_name2":"text_encoders/g","type":"sdxl","device":"default"
            }})
        );
        assert_eq!(graph["2"]["inputs"]["clip"], json!(["99", 0]));
        assert_eq!(graph["2"]["inputs"]["model"], json!(["1", 0]));
        assert_eq!(graph["3"]["inputs"]["clip"], json!(["2", 1]));
        assert_eq!(graph["101"]["inputs"]["clip"], json!(["3", 1]));
        assert_eq!(graph["102"]["inputs"]["clip"], json!(["3", 1]));
        assert_eq!(graph["104"]["inputs"]["model"], json!(["3", 0]));
        assert_eq!(graph["100"]["inputs"]["vae_name"], "vae/v");
        assert_eq!(graph["105"]["inputs"]["vae"], json!(["100", 0]));
    }

    #[test]
    fn split_sd15_preserves_distinct_raw_and_adapted_clip_connections() {
        let mut flow = example();
        let layers = flow["nodes"][0]["data"]["layers"].take();
        flow["nodes"][0]["data"]["layers"] = json!([]);
        flow["nodes"]
            .as_array_mut()
            .unwrap()
            .push(json!({"id":"mix","data":{"kind":"lora","layers":layers}}));
        flow["edges"][0] = wire("mix", "s", "model");
        flow["edges"][4] = wire("mix", "p", "clip");
        flow["edges"]
            .as_array_mut()
            .unwrap()
            .extend([wire("m", "mix", "model"), wire("m", "mix", "clip")]);
        let opts = json!({"imageFamily":"sd15","imageSplit":true,"clipL":"l","vae":"v"});
        let graph = image_with(&flow, &opts).unwrap();
        assert_eq!(graph["99"]["class_type"], "CLIPLoader");
        assert_eq!(graph["99"]["inputs"]["type"], "stable_diffusion");
        assert_eq!(graph["99"]["inputs"]["clip_name"], "text_encoders/l");
        assert_eq!(graph["2"]["inputs"]["clip"], json!(["99", 0]));
        assert_eq!(graph["101"]["inputs"]["clip"], json!(["3", 1]));
        assert_eq!(graph["102"]["inputs"]["clip"], json!(["99", 0]));
    }

    #[test]
    fn checkpoint_clip_override_preserves_other_checkpoint_and_embedded_vae() {
        let mut flow = example();
        flow["edges"][5] = wire("unused", "n", "clip");
        let opts = json!({"imageFamily":"sd15","imageSplit":false,"clipL":"l"});
        let graph = image_with(&flow, &opts).unwrap();
        assert_eq!(graph["1"]["class_type"], "CheckpointLoaderSimple");
        assert_eq!(graph["1"]["inputs"]["ckpt_name"], "checkpoints/base");
        assert_eq!(graph["2"]["inputs"]["clip"], json!(["99", 0]));
        assert_eq!(graph["101"]["inputs"]["clip"], json!(["3", 1]));
        assert_eq!(graph["102"]["inputs"]["clip"], json!(["4", 1]));
        assert_eq!(graph["105"]["inputs"]["vae"], json!(["1", 2]));
        assert_eq!(
            image_with(&flow, &json!({"imageSplit":false,"clipL":"","clipG":""})).unwrap(),
            image_with(&flow, &Value::Null).unwrap()
        );
    }

    #[test]
    fn rejects_incomplete_or_ambiguous_image_components_before_resolution() {
        let mut flow = example();
        let reject = |flow: &Value, opts: &Value| {
            assert!(compile(flow, "image", opts, "matr_test", &mut |_, _| unreachable!()).is_err());
        };
        for opts in [
            json!({"imageSplit":true,"imageFamily":"sd15","clipL":"l"}),
            json!({"imageSplit":true,"imageFamily":"sd15","vae":"v"}),
            json!({"imageSplit":true,"imageFamily":"sdxl","clipL":"l","vae":"v"}),
            json!({"imageFamily":"sdxl","clipG":"g"}),
            json!({"imageFamily":"sdxl","clipL":"l","clipG":"l"}),
            json!({"imageFamily":"sd15","clipL":"l","clipG":"g"}),
            json!({"imageFamily":"unknown","clipL":"l"}),
            json!({"imageSplit":"false"}),
            json!({"clipL":123}),
        ] {
            reject(&flow, &opts);
        }
        flow["edges"][5] = wire("unused", "n", "clip");
        reject(
            &flow,
            &json!({"imageSplit":true,"imageFamily":"sd15","clipL":"l","vae":"v"}),
        );
    }

    #[test]
    fn uses_only_connected_weights_in_order() {
        let mut flow = example();
        flow["nodes"][4]["data"]["class_type"] = json!("CustomOperator");
        flow["nodes"][4]["data"]["unexpected"] = json!(["unknown", 0]);
        let mut resolved = Vec::new();
        let graph = compile(
            &flow,
            "image",
            &json!({"vae":"decoder"}),
            "matr_1",
            &mut |id, category| {
                resolved.push(format!("{category}/{id}"));
                Ok(format!("{id}.safetensors"))
            },
        )
        .unwrap();
        assert_eq!(
            resolved,
            ["checkpoints/base", "loras/a", "loras/b", "vae/decoder"]
        );
        assert_eq!(graph["2"]["inputs"]["strength_model"], 0.5);
        assert_eq!(graph["3"]["inputs"]["clip"], json!(["2", 1]));
        assert_eq!(graph["3"]["inputs"]["strength_clip"], 0.8);
        assert_eq!(graph["101"]["inputs"]["clip"], json!(["3", 1]));
        assert_eq!(graph["102"]["inputs"]["clip"], json!(["3", 1]));
        assert_eq!(graph["103"]["inputs"]["batch_size"], 2);
        assert_eq!(graph["104"]["class_type"], "KSampler");
        assert!(graph["104"]["inputs"].get("unexpected").is_none());
        assert_eq!(graph["104"]["inputs"]["model"], json!(["3", 0]));
        assert_eq!(graph["104"]["inputs"]["sampler_name"], "dpmpp_2m");
        assert_eq!(graph["105"]["inputs"]["vae"], json!(["100", 0]));
    }

    #[test]
    fn standalone_layer_respects_each_clip_connection() {
        let mut flow = example();
        flow["nodes"].as_array_mut().unwrap().push(
            json!({"id":"mix","data":{"kind":"lora","layers":[
                {"model":"extra","enabled":true,"weight":0.9}
            ]}}),
        );
        flow["edges"][0] = wire("mix", "s", "model");
        flow["edges"][4] = wire("mix", "p", "clip");
        flow["edges"]
            .as_array_mut()
            .unwrap()
            .extend([wire("m", "mix", "model"), wire("m", "mix", "clip")]);
        let graph = render(&flow).unwrap();
        assert_eq!(graph["104"]["inputs"]["model"], json!(["4", 0]));
        assert_eq!(graph["101"]["inputs"]["clip"], json!(["4", 1]));
        assert_eq!(graph["102"]["inputs"]["clip"], json!(["3", 1]));
        assert_eq!(graph["105"]["inputs"]["vae"], json!(["1", 2]));

        // A disabled layer must preserve each of its two separate input branches.
        flow["nodes"][7]["data"]["layers"][0]["enabled"] = json!(false);
        flow["edges"][8] = wire("unused", "mix", "clip");
        let graph = render(&flow).unwrap();
        assert_eq!(graph["104"]["inputs"]["model"], json!(["3", 0]));
        assert_eq!(graph["101"]["inputs"]["clip"], json!(["4", 1]));
    }

    #[test]
    fn rejects_ambiguous_broken_or_cyclic_graphs() {
        let mut flow = example();
        flow["edges"]
            .as_array_mut()
            .unwrap()
            .push(wire("unused", "s", "model"));
        assert!(render(&flow).is_err());
        let mut flow = example();
        flow["nodes"]
            .as_array_mut()
            .unwrap()
            .push(json!({"id":"p2","data":{"kind":"preview"}}));
        assert!(render(&flow).is_err());
        let mut flow = example();
        flow["nodes"][6]["data"]["kind"] = json!("lora");
        flow["edges"]
            .as_array_mut()
            .unwrap()
            .push(wire("unused", "unused", "model"));
        assert!(render(&flow).unwrap_err().contains("循环"));
        let mut flow = example();
        flow["edges"][0] = wire("p", "s", "model");
        assert!(render(&flow).is_err());
        flow["edges"][0] = wire("ghost", "s", "model");
        assert!(render(&flow).is_err());
        flow["edges"].as_array_mut().unwrap().remove(0);
        assert!(render(&flow).is_err());
    }

    #[test]
    fn rejects_invalid_parameters_before_model_access() {
        for (index, key, value) in [
            (1, "w", json!(513)),
            (1, "h", json!(64000)),
            (1, "batch", json!(0)),
            (4, "steps", json!(1000)),
            (4, "cfg", json!(-1)),
            (4, "scheduler", json!("other")),
            (4, "seed", json!({"path":"never"})),
            (4, "denoise", json!(1.1)),
        ] {
            let mut flow = example();
            flow["nodes"][index]["data"][key] = value;
            assert!(
                compile(
                    &flow,
                    "image",
                    &Value::Null,
                    "matr_123",
                    &mut |_, _| panic!("未完成参数检查")
                )
                .is_err()
            );
        }
        assert!(
            compile(
                &example(),
                "image",
                &Value::Null,
                "../../other",
                &mut |_, _| unreachable!()
            )
            .is_err()
        );
    }
}
