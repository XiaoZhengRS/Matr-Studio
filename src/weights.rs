//! Structural checks on a completed safetensors download, without loading tensor data.
use serde::{
    Deserialize, Deserializer,
    de::{Error, MapAccess, Visitor},
};
use std::{
    collections::{HashMap, HashSet},
    fmt,
    fs::File,
    io::{Read, Seek, SeekFrom},
};

const MAX_HEADER: u64 = 100_000_000;

#[derive(Deserialize)]
struct Tensor {
    dtype: String,
    shape: Vec<u64>,
    data_offsets: [u64; 2],
}

impl Tensor {
    fn bytes(&self) -> Option<u64> {
        let bits = match self.dtype.as_str() {
            "F4" => 4,
            "F6_E2M3" | "F6_E3M2" => 6,
            "BOOL" | "I8" | "U8" | "F8_E4M3" | "F8_E5M2" | "F8_E8M0" | "F8_E4M3FNUZ"
            | "F8_E5M2FNUZ" => 8,
            "I16" | "U16" | "F16" | "BF16" => 16,
            "I32" | "U32" | "F32" => 32,
            "I64" | "U64" | "F64" | "C64" => 64,
            _ => return None,
        };
        let n = self
            .shape
            .iter()
            .copied()
            .try_fold(bits, u64::checked_mul)?;
        n.is_multiple_of(8).then_some(n / 8)
    }
}

// Visit entries directly so duplicate tensor names cannot be silently overwritten.
struct Header;
impl<'de> Visitor<'de> for Header {
    type Value = Vec<[u64; 2]>;

    fn expecting(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str("safetensors header")
    }

    fn visit_map<M: MapAccess<'de>>(self, mut map: M) -> Result<Self::Value, M::Error> {
        let mut names = HashSet::new();
        let mut ranges = Vec::new();
        while let Some(name) = map.next_key::<String>()? {
            let metadata = name == "__metadata__";
            if !names.insert(name) {
                return Err(M::Error::custom("duplicate entry"));
            }
            if metadata {
                map.next_value::<HashMap<String, String>>()?;
                continue;
            }
            let tensor = map.next_value::<Tensor>()?;
            let [start, end] = tensor.data_offsets;
            if start > end || tensor.bytes() != Some(end - start) {
                return Err(M::Error::custom("invalid tensor size"));
            }
            ranges.push([start, end]);
        }
        Ok(ranges)
    }
}

fn inspect(file: &mut (impl Read + Seek)) -> Result<(), String> {
    let io_error = |e| format!("读取下载文件失败：{e}");
    let size = file.seek(SeekFrom::End(0)).map_err(io_error)?;
    file.rewind().map_err(io_error)?;
    let mut prefix = [0; 8];
    file.read_exact(&mut prefix).map_err(io_error)?;
    let len = u64::from_le_bytes(prefix);
    if !(2..=MAX_HEADER).contains(&len) || len + 8 >= size {
        return Err("下载内容不是有效的 safetensors 权重或文件不完整".into());
    }
    let mut header = vec![0; len as usize];
    file.read_exact(&mut header).map_err(io_error)?;
    if header[0] != b'{' {
        return Err("safetensors 文件头无效".into());
    }
    let mut json = serde_json::Deserializer::from_slice(&header);
    let mut ranges = (&mut json)
        .deserialize_map(Header)
        .map_err(|_| "safetensors 张量信息无效或数据类型不受支持")?;
    json.end().map_err(|_| "safetensors 文件头含有多余数据")?;
    // Tensor keys may appear in any order. Empty tensors can share a boundary.
    ranges.sort_unstable();
    let mut offset = 0;
    for [start, end] in ranges {
        if start != offset {
            return Err("safetensors 张量数据重叠或存在空隙".into());
        }
        offset = end;
    }
    if offset != size - len - 8 {
        return Err("safetensors 权重长度与文件头不符".into());
    }
    file.rewind().map_err(io_error)
}

pub fn validate(file: &mut File) -> Result<(), String> {
    inspect(file)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Cursor;

    fn valid(header: &str, bytes: usize) -> bool {
        let mut buffer = (header.len() as u64).to_le_bytes().to_vec();
        buffer.extend_from_slice(header.as_bytes());
        buffer.resize(buffer.len() + bytes, 0);
        let mut input = Cursor::new(buffer);
        input.set_position(5);
        inspect(&mut input).is_ok() && input.position() == 0
    }

    #[test]
    fn accepts_quantized_padded_and_unordered_weights() {
        let header = r#"{
            "lora.up":{"dtype":"BF16","shape":[2,1],"data_offsets":[4,8]},
            "__metadata__":{"format":"pt"},
            "empty":{"dtype":"F16","shape":[0],"data_offsets":[4,4]},
            "lora.down":{"dtype":"F4","shape":[1,6],"data_offsets":[0,3]},
            "scale":{"dtype":"F8_E4M3","shape":[],"data_offsets":[3,4]}
        }    "#;
        assert!(valid(header, 8));
        assert!(!valid(header, 7));
        assert!(!valid(header, 9));
    }

    #[test]
    fn rejects_invalid_layouts_and_sizes() {
        let a = r#""a":{"dtype":"U8","shape":[2],"data_offsets":[0,2]}"#;
        for span in ["[1,3]", "[3,5]", "[3,1]"] {
            let b = a.replace("\"a\"", "\"b\"").replace("[0,2]", span);
            assert!(!valid(&format!("{{{a},{b}}}"), 4));
        }
        assert!(!valid(&format!("{{{a},{a}}}"), 2));
        for shape in ["[1]", "[-2]", "[1.5]", "[18446744073709551615,2]"] {
            assert!(!valid(&format!("{{{a}}}").replace("[2]", shape), 2));
        }
        for dtype in ["F4", "F6_E2M3", "F16", "unknown"] {
            assert!(!valid(&format!("{{{a}}}").replace("U8", dtype), 2));
        }
    }

    #[test]
    fn rejects_error_responses_and_empty_weights() {
        assert!(inspect(&mut Cursor::new(b"<html>login</html>")).is_err());
        assert!(inspect(&mut Cursor::new(u64::MAX.to_le_bytes())).is_err());
        for header in ["{}", r#"{"error":"denied"}"#, r#"{"__metadata__":{}}"#] {
            assert!(!valid(header, 0));
            assert!(!valid(header, 1));
        }
    }
}
