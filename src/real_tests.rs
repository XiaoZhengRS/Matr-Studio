//! Opt-in, on-device integration tests. No weights or machine paths in the repository.
use super::*;
fn prompt(
    mode: &str,
    base: &Value,
    layers: Value,
    size: Value,
    steps: u32,
    options: Value,
) -> Value {
    let video = mode == "video";
    let rt = runtime::find().unwrap();
    let nodes = vec![
        json!({"id":"1","data":{"kind":"model","model":base,"layers":layers}}),
        json!({"id":"2","data":size}),
        json!({"id":"3","data":{"kind":"positive","prompt":"a white lighthouse overlooking a turquoise bay, golden sunset clouds, windswept coastal pines, detailed watercolor landscape, peaceful, no people"}}),
        json!({"id":"4","data":{"kind":"negative","prompt":"text, watermark, blurry, low quality"}}),
        json!({"id":"5","data":{"kind":if video{"videoSampler"}else{"sampler"},"algorithm":"Euler","scheduler":"Simple","steps":steps,"cfg":6.0,"seed":5101956,"denoise":1}}),
        json!({"id":"6","data":{"kind":if video{"videoPreview"}else{"preview"}}}),
    ];
    let edges:Vec<_>=[("1","5","model"),("1","3","clip"),("1","4","clip"),("2","5","latent"),("3","5","positive"),("4","5","negative"),("5","6",mode)]
    .iter().map(|(s,t,h)|json!({"source":s,"target":t,"sourceHandle":format!("out-{h}"),"targetHandle":format!("in-{h}")})).collect();
    json!({"trustedRoot":rt.root,"trustedPython":rt.python,"mode":mode,"options":options,"flow":{"nodes":nodes,"edges":edges}})
}

fn usage() -> Value {
    gpu::status()["devices"][0]["usedMiB"].clone()
}
fn locate<'a>(items: &'a Value, name: &str) -> &'a Value {
    &items["added"]
        .as_array()
        .unwrap()
        .iter()
        .find(|model| model["filename"] == name)
        .unwrap_or_else(|| panic!("missing test weight {name}"))["id"]
}
#[test]
#[ignore = "requires local CUDA, ComfyUI and SD1.5 weights"]
fn generate_image() {
    let rt = runtime::find().unwrap();
    let mut roots = rt.model_dirs();
    roots.push(env::current_dir().unwrap().join("tmp/lora-samples"));
    let items = catalog::discover(&roots).unwrap();
    let base = locate(
        &items,
        &env::var("MATR_TEST_SD").unwrap_or_else(|_| "anything-v5-PrtRE.safetensors".into()),
    );
    let a = locate(&items, "matr_sd15_lora_a.safetensors");
    let b = locate(&items, "matr_sd15_lora_b.safetensors");
    let mut images = vec![];
    println!("Before {} MiB", usage());
    for count in 0..3 {
        let layers = json!([{"model":a,"enabled":count>0,"weight":1.0},{"model":b,"enabled":count>1,"weight":1.0}]);
        let payload = prompt(
            "image",
            base,
            layers,
            json!({"kind":"size","w":512,"h":512,"batch":1}),
            16,
            json!({"device":0,"autoRelease":false}),
        );
        let response = engine::run(&payload, false).unwrap();
        println!(
            "LoRA {count}: {response}, worker {}, VRAM {} MiB",
            engine::status(),
            usage()
        );
        let path = outputs::directory()
            .unwrap()
            .join(response["products"][0]["file"].as_str().unwrap());
        let image = std::fs::read(path).unwrap();
        assert!(image.len() > 1024 && !images.contains(&image));
        images.push(image);
    }
    engine::release();
    std::thread::sleep(std::time::Duration::from_secs(1));
    println!("After {} MiB", usage());
    assert_eq!(engine::status()["loaded"], false);
}

#[test]
#[ignore = "requires local CUDA, ComfyUI and MiniMax H3 T2V weights"]
fn generate_video() {
    let items = catalog::discover(&runtime::find().unwrap().model_dirs()).unwrap();
    let base = locate(&items, "minimax_h3_fl2va_pruned_int8_convrot.safetensors");
    let encoder = locate(&items, "qwen3vl_32b_minimax_h3_nvfp4_awq.safetensors");
    let vae = locate(&items, "minimax_h3_video_vae_fp16.safetensors");
    let frames = env::var("MATR_TEST_FRAMES")
        .ok()
        .and_then(|s| s.parse::<u32>().ok())
        .unwrap_or(5);
    let steps = env::var("MATR_TEST_STEPS")
        .ok()
        .and_then(|s| s.parse::<u32>().ok())
        .unwrap_or(1);
    println!("Before {} MiB", usage());
    let payload = prompt(
        "video",
        base,
        json!([]),
        json!({"kind":"videoSize","w":256,"h":160,"seconds":1,"fps":24}),
        steps,
        json!({
            "device":0,"autoRelease":true,"videoFamily":"minimax","textEncoder":encoder,"vae":vae,"frames":frames
        }),
    );
    let response = engine::run(&payload, false).unwrap();
    println!("Video: {response}");
    assert_eq!(response["products"][0]["mode"], "video");
    assert_eq!(engine::status()["loaded"], false);
    std::thread::sleep(std::time::Duration::from_secs(1));
    println!("After {} MiB", usage());
}
