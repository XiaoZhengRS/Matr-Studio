//! A dry-run serializer for the two reviewed Matr Verse templates.
//! No URL, key, payment or network client is present in the design build.
use serde_json::{Value, json};

pub fn preview(draft: &Value) -> Result<Value, String> {
    let brief = draft["brief"].as_str().unwrap_or_default().trim();
    if brief.is_empty() {
        return Err("请填写创作需求".into());
    }
    let review = draft["review"].as_str().unwrap_or_default();
    if !matches!(review, "step" | "auto") {
        return Err("确认方式无效".into());
    }
    let size = draft["size"].as_str().unwrap_or_default();
    let mut inputs = json!({"brief":brief,"size":size});
    let style = draft["style"].as_str().unwrap_or_default().trim();
    if !style.is_empty() {
        inputs["style"] = json!(style)
    }
    let template = match draft["template"].as_str() {
        Some("poster.ad") if matches!(size, "1080x1920" | "1080x1080" | "1200x628") => {
            let count = draft["n"]
                .as_u64()
                .filter(|n| (1..=4).contains(n))
                .ok_or("请选择 1 至 4 张候选底图")?;
            inputs["n"] = json!(count);
            "poster.ad"
        }
        Some("promo.video") if matches!(size, "1080x1920" | "1920x1080") => {
            let duration = draft["duration"]
                .as_u64()
                .filter(|n| (10..=120).contains(n))
                .ok_or("视频时长须为 10 至 120 秒")?;
            inputs["duration"] = json!(duration);
            inputs["animate"] = json!(draft["animate"].as_bool().unwrap_or_default());
            "promo.video"
        }
        _ => return Err("请选择匹配的模板和尺寸".into()),
    };
    Ok(
        json!({"method":"POST","path":format!("/v1/workflows/{template}/runs"),"body":{"mode":review,"inputs":inputs}}),
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn no_local_data_in_poster_request() {
        let body=preview(&json!({"template":"poster.ad","review":"step","brief":"海报","size":"1080x1080","n":2,"local":"D:/private","layers":["film"]})).unwrap();
        assert_eq!(
            body["body"]["inputs"],
            json!({"brief":"海报","size":"1080x1080","n":2})
        );
    }
    #[test]
    fn video_limits_and_path() {
        let mut draft = json!({"template":"promo.video","review":"auto","brief":"阳光","size":"1920x1080","duration":4});
        assert!(preview(&draft).is_err());
        draft["duration"] = json!(30);
        assert_eq!(
            preview(&draft).unwrap()["path"],
            "/v1/workflows/promo.video/runs"
        );
    }
}
