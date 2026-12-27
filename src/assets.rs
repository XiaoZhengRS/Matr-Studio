//! Serve the embedded UI on a private WebView origin. No HTTP listener or filesystem paths.
use std::borrow::Cow;
use wry::http::{Request, Response, header};

type Asset = (&'static str, &'static [u8]);

fn asset(path: &str) -> Option<Asset> {
    Some(match path {
        "/" | "/index.html" => (
            "text/html; charset=utf-8",
            include_bytes!("../ui/index.html"),
        ),
        "/vendor.js" => ("text/javascript", include_bytes!("../ui/vendor.js")),
        "/app.js" => ("text/javascript", include_bytes!("../ui/app.js")),
        "/flow.css" => ("text/css", include_bytes!("../ui/flow.css")),
        "/app.css" => ("text/css", include_bytes!("../ui/app.css")),
        "/manrope.woff2" => ("font/woff2", include_bytes!("../ui/manrope.woff2")),
        "/favicon.ico" => (
            "image/x-icon",
            include_bytes!(concat!(env!("OUT_DIR"), "/matr.ico")),
        ),
        "/covers.png" => ("image/png", include_bytes!("assets/covers.png")),
        "/coast.png" => ("image/png", include_bytes!("assets/coast.png")),
        "/sea.webm" => ("video/webm", include_bytes!("assets/sea.webm")),
        _ => return None,
    })
}

pub fn serve(req: Request<Vec<u8>>) -> Response<Cow<'static, [u8]>> {
    let mut response = Response::builder().header(header::CACHE_CONTROL, "no-store");
    let Some((mime, bytes)) = asset(req.uri().path()) else {
        return response.status(404).body(Cow::Borrowed(&[][..])).unwrap();
    };
    response = response.header(header::CONTENT_TYPE, mime);
    let mut chunk = bytes;
    if mime == "video/webm" {
        response = response.header(header::ACCEPT_RANGES, "bytes");
        if let Some((a, b)) = req
            .headers()
            .get(header::RANGE)
            .and_then(|s| s.to_str().ok())
            .and_then(|s| s.strip_prefix("bytes="))
            .and_then(|s| s.split_once('-'))
        {
            let len = bytes.len();
            let start = a.parse::<usize>().unwrap_or(0);
            let end = b.parse::<usize>().unwrap_or(len - 1).min(len - 1);
            if start > end {
                return response
                    .status(416)
                    .header(header::CONTENT_RANGE, format!("bytes */{len}"))
                    .body(Cow::Borrowed(&[][..]))
                    .unwrap();
            }
            chunk = &bytes[start..=end];
            response = response
                .status(206)
                .header(header::CONTENT_RANGE, format!("bytes {start}-{end}/{len}"));
        }
    }
    response
        .header(header::CONTENT_LENGTH, chunk.len())
        .body(Cow::Borrowed(chunk))
        .unwrap()
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn video_supports_seeking() {
        let request = Request::builder()
            .uri("/sea.webm")
            .header(header::RANGE, "bytes=40-60")
            .body(vec![])
            .unwrap();
        let response = serve(request);
        assert_eq!(response.status(), 206);
        assert_eq!(response.body().len(), 21);
    }
    #[test]
    fn only_serve_named_assets() {
        assert!(asset("/coast.png").is_some());
        assert!(asset("/../Cargo.toml").is_none());
    }
}
