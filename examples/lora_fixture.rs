//! Generate two small synthetic LoRA weights for SD 1.x integration tests.
//! These are deterministic test inputs, not trained styles. No checkpoint is read.
//! Run `cargo run --release --example lora_fixture -- tmp/lora-samples`.
//! Compare decoded output pixels with a fixed seed for base, A, B, and A+B.
//! Start at strength 1.0 and keep the sampler, prompts, and image size fixed.
use serde_json::json;
use std::{env, fs, io, path::PathBuf};

fn adapter(parity: usize, up: [f32; 4]) -> Vec<u8> {
    // SD 1.x's final U-Net 3x3 convolution maps 320 features to 4 latents.
    // Project half the channels into a mean, then nudge two latent channels.
    // Each file covers a different half so the two rank-one deltas are independent.
    let mut down = [0_f32; 320 * 9];
    for channel in (parity..320).step_by(2) {
        down[channel * 9 + 4] = 1.0 / 160.0;
    }
    let split = size_of_val(&down);
    let end = split + size_of_val(&up);
    let mut header = json!({
        "__metadata__": {
            "format": "pt",
            "description": "Synthetic SD 1.x integration test fixture. No training data."
        },
        "lora_unet_out_2.lora_down.weight": {
            "dtype": "F32", "shape": [1, 320, 3, 3], "data_offsets": [0, split]
        },
        "lora_unet_out_2.lora_up.weight": {
            "dtype": "F32", "shape": [4, 1, 1, 1], "data_offsets": [split, end]
        },
        "lora_unet_out_2.alpha": {
            "dtype": "F32", "shape": [], "data_offsets": [end, end + 4]
        }
    })
    .to_string()
    .into_bytes();
    header.resize(header.len().next_multiple_of(8), b' ');
    let mut bytes = (header.len() as u64).to_le_bytes().to_vec();
    bytes.extend(header);
    for v in down.into_iter().chain(up).chain([1.0_f32]) {
        bytes.extend(v.to_le_bytes());
    }
    bytes
}

fn main() -> io::Result<()> {
    let dir = env::args_os()
        .nth(1)
        .map_or_else(|| PathBuf::from("tmp/lora-samples"), PathBuf::from);
    fs::create_dir_all(&dir)?;
    let cases = [
        ("a", adapter(0, [0.16, 0.0, -0.08, 0.0])),
        ("b", adapter(1, [0.0, -0.16, 0.0, 0.08])),
    ];
    for (suffix, data) in cases {
        let path = dir.join(format!("matr_sd15_lora_{suffix}.safetensors"));
        let mut file = fs::File::create_new(&path)?;
        io::Write::write_all(&mut file, &data)?;
        println!("{} ({} bytes)", path.display(), data.len());
    }
    Ok(())
}
