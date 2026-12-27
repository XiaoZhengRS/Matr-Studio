// Generate the same folded M mark at each Windows icon resolution.
use std::{env, fs, path::PathBuf};

fn pixels(n: usize) -> Vec<u8> {
    let mut image = vec![0; n * n * 4];
    for y in 0..n {
        for x in 0..n {
            let mut sum = [0u32; 4];
            for j in 0..4 {
                for i in 0..4 {
                    let u = (x * 4 + i) as f32 * 16.0 / n as f32;
                    let v = (y * 4 + j) as f32 * 16.0 / n as f32;
                    let d = u.min(64.0 - u);
                    if d < 2.0 || v > 58.0 || v < d + 1.0 || (d > 15.0 && v > d + 20.0) {
                        continue;
                    }
                    if d < 12.0 && v < 10.0 && (d - 7.0).powi(2) + (v - 10.0).powi(2) > 25.0 {
                        continue;
                    }
                    let rgb = if v > d + 18.0 {
                        [35, 74, 207]
                    } else if u > 32.0 && v < u - 1.0 {
                        [115, 157, 255]
                    } else {
                        [55, 116, 255]
                    };
                    for c in 0..3 {
                        sum[c] += rgb[c]
                    }
                    sum[3] += 1;
                }
            }
            if let Some(coverage) = std::num::NonZeroU32::new(sum[3]) {
                let at = (y * n + x) * 4;
                for c in 0..3 {
                    image[at + c] = (sum[c] / coverage) as u8
                }
                image[at + 3] = (sum[3] * 255 / 16) as u8;
            }
        }
    }
    image
}

fn main() {
    println!("cargo:rerun-if-changed=build.rs");
    let out = PathBuf::from(env::var_os("OUT_DIR").unwrap());
    let sizes = [16usize, 32, 48, 64, 128, 256];
    let mut ico = vec![0, 0, 1, 0, sizes.len() as u8, 0];
    let mut frames = vec![];
    for n in sizes {
        let raw = pixels(n);
        if n == 64 {
            fs::write(out.join("logo.rgba"), &raw).unwrap()
        }
        let offset = 6 + 16 * sizes.len() + frames.len();
        let start = frames.len();
        for field in [40u32, n as u32, 2 * n as u32, 0x00200001, 0, 0, 0, 0, 0, 0] {
            frames.extend(field.to_le_bytes())
        }
        for row in raw.chunks_exact(n * 4).rev() {
            for pixel in row.chunks_exact(4) {
                frames.extend([pixel[2], pixel[1], pixel[0], pixel[3]])
            }
        }
        frames.resize(frames.len() + n * n.div_ceil(32) * 4, 0);
        ico.extend([n as u8, n as u8, 0, 0, 1, 0, 32, 0]);
        ico.extend(((frames.len() - start) as u32).to_le_bytes());
        ico.extend((offset as u32).to_le_bytes());
    }
    ico.extend(frames);
    let filepath = out.join("matr.ico");
    fs::write(&filepath, ico).unwrap();
    if env::var("CARGO_CFG_TARGET_OS").unwrap() == "windows" {
        tauri_winres::WindowsResource::new()
            .set("ProductName", "Matr Studio")
            .set("FileDescription", "Matr Studio")
            .set("OriginalFilename", "Matr Studio.exe")
            .set_icon(filepath.to_str().unwrap())
            .compile()
            .expect("Windows icon and manifest");
    }
}
