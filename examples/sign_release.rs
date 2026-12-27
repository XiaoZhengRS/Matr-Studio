//! Operator-only signing utility. No private signing logic is linked into the app.
//! Initialize once on the publishing account, before building the first release.
use base64::{Engine, engine::general_purpose::STANDARD as B64};
use ring::{
    digest,
    rand::SystemRandom,
    signature::{ED25519, Ed25519KeyPair, KeyPair, UnparsedPublicKey},
};
use serde_json::json;
use std::{
    env,
    fs::{self, File},
    io::{Read, Write},
    path::{Path, PathBuf},
    ptr,
};
use windows_sys::Win32::{
    Foundation::LocalFree,
    Security::Cryptography::{
        CRYPT_INTEGER_BLOB, CRYPTPROTECT_UI_FORBIDDEN, CryptProtectData, CryptUnprotectData,
    },
};

type Result<T> = std::result::Result<T, Box<dyn std::error::Error>>;
const PUBLIC: &str = "ui/update-public.key";

fn dpapi(bytes: &[u8], encrypt: bool) -> Result<Vec<u8>> {
    let input = CRYPT_INTEGER_BLOB {
        cbData: bytes.len().try_into()?,
        pbData: bytes.as_ptr().cast_mut(),
    };
    let mut output = CRYPT_INTEGER_BLOB::default();
    // SAFETY: input references a live immutable slice. With no machine scope flag,
    // DPAPI binds this blob to the current user. Windows owns the returned buffer.
    let ok = unsafe {
        if encrypt {
            CryptProtectData(
                &input,
                ptr::null(),
                ptr::null(),
                ptr::null(),
                ptr::null(),
                CRYPTPROTECT_UI_FORBIDDEN,
                &mut output,
            )
        } else {
            CryptUnprotectData(
                &input,
                ptr::null_mut(),
                ptr::null(),
                ptr::null(),
                ptr::null(),
                CRYPTPROTECT_UI_FORBIDDEN,
                &mut output,
            )
        }
    };
    if ok == 0 {
        return Err(std::io::Error::last_os_error().into());
    }
    // SAFETY: successful DPAPI calls provide exactly cbData bytes from LocalAlloc.
    unsafe {
        let raw = std::slice::from_raw_parts_mut(output.pbData, output.cbData as usize);
        let copy = raw.to_vec();
        raw.fill(0);
        LocalFree(output.pbData.cast());
        Ok(copy)
    }
}

fn signing_path() -> Result<PathBuf> {
    let base = PathBuf::from(env::var_os("LOCALAPPDATA").ok_or("找不到当前用户的本机数据目录")?);
    let folder = base.join("Matr Studio Signing");
    let root = Path::new(env!("CARGO_MANIFEST_DIR")).canonicalize()?;
    if !base.is_absolute() || base.canonicalize()?.starts_with(&root) {
        return Err("签名目录不能位于项目内".into());
    }
    fs::create_dir_all(&folder)?;
    if folder.canonicalize()?.starts_with(&root) {
        return Err("拒绝在项目目录保存发布密钥".into());
    }
    Ok(folder.join("ed25519.pkcs8.dpapi"))
}

fn exclusive_write(path: &Path, bytes: &[u8]) -> Result<()> {
    let mut file = File::create_new(path)?;
    file.write_all(bytes)?;
    file.sync_all()?;
    Ok(())
}

fn key_pair(init: bool) -> Result<Ed25519KeyPair> {
    let path = signing_path()?;
    let public = Path::new(PUBLIC);
    if init && !path.try_exists()? && !public.try_exists()? {
        let pkcs =
            Ed25519KeyPair::generate_pkcs8(&SystemRandom::new()).map_err(|_| "生成签名密钥失败")?;
        let ciphertext = dpapi(pkcs.as_ref(), true)?;
        exclusive_write(&path, &ciphertext)?;
    }
    if !path.try_exists()? {
        return Err("找不到此发布账号的签名密钥，不能替换已有公钥".into());
    }
    let mut private = dpapi(&fs::read(&path)?, false)?;
    let key = Ed25519KeyPair::from_pkcs8(&private);
    private.fill(0);
    let key = key.map_err(|_| "本机签名资料已损坏")?;
    if init && !public.try_exists()? {
        exclusive_write(
            public,
            format!("{}\n", B64.encode(key.public_key())).as_bytes(),
        )?;
    }
    if B64.decode(fs::read_to_string(public)?.trim())? != key.public_key().as_ref() {
        return Err("签名密钥与客户端公钥不匹配，已停止发布".into());
    }
    Ok(key)
}

fn sign_release(notes: &str) -> Result<()> {
    let key = key_pair(false)?;
    let version = env!("CARGO_PKG_VERSION");
    let semver = semver::Version::parse(version)?;
    if !semver.pre.is_empty() || !semver.build.is_empty() || notes.len() > 8192 {
        return Err("请使用稳定版本号，更新说明不能超过 8192 字节".into());
    }
    let file = format!("Matr-Studio-{version}-x64-setup.exe");
    let dist = Path::new("dist");
    let mut package = File::open(dist.join(&file))?;
    let bytes = package.metadata()?.len();
    if !(1024..=536_870_912).contains(&bytes) {
        return Err("安装包大小超出允许范围".into());
    }
    let mut hash = digest::Context::new(&digest::SHA256);
    let mut buf = [0; 64 * 1024];
    let mut total = 0;
    loop {
        let n = package.read(&mut buf)?;
        if n == 0 {
            break;
        }
        if total == 0 && !buf[..n].starts_with(b"MZ") {
            return Err("不是 Windows 安装包".into());
        }
        total += n as u64;
        hash.update(&buf[..n]);
    }
    if total != bytes {
        return Err("签名期间安装包被修改".into());
    }
    let sha256 = hash
        .finish()
        .as_ref()
        .iter()
        .map(|b| format!("{b:02x}"))
        .collect::<String>();
    let message = serde_json::to_vec(&json!({
        "product":"matr-studio","channel":"stable","target":"windows-x64",
        "version":version,"file":file,"bytes":bytes,"sha256":sha256,"notes":notes
    }))?;
    let signature = key.sign(&message);
    UnparsedPublicKey::new(&ED25519, key.public_key())
        .verify(&message, signature.as_ref())
        .map_err(|_| "签名自检失败")?;
    let envelope = json!({"payload":B64.encode(&message),"signature":B64.encode(signature)});
    let temp = dist.join(format!(".latest.{}.tmp", std::process::id()));
    exclusive_write(&temp, &serde_json::to_vec_pretty(&envelope)?)?;
    fs::rename(&temp, dist.join("latest.json"))?;
    println!("签名已校验  {file}  {bytes} bytes  SHA-256 {sha256}");
    Ok(())
}

fn main() -> Result<()> {
    env::set_current_dir(env!("CARGO_MANIFEST_DIR"))?;
    match env::args().nth(1).as_deref() {
        Some("init") => {
            key_pair(true)?;
            println!("已确认客户端更新公钥 {PUBLIC}");
            Ok(())
        }
        Some("sign") => sign_release(&env::args().nth(2).unwrap_or_default()),
        _ => Err("请使用 init 或 sign <更新说明>".into()),
    }
}
