//! Serve the embedded UI and validated outputs on the private WebView origin.
use crate::{audio, outputs};
use std::{
    borrow::Cow,
    io::{Read, Seek, SeekFrom},
};
use wry::http::{Method, Request, Response, header};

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
        "/letter.png" => ("image/png", include_bytes!("assets/letter.png")),
        "/sea.webm" => ("video/webm", include_bytes!("assets/sea.webm")),
        "/tide.wav" => ("audio/wav", include_bytes!("assets/tide.wav")),
        _ => return None,
    })
}

type Reply = Response<Cow<'static, [u8]>>;
const MEDIA_CHUNK: u64 = 4 * 1024 * 1024;
const MAX_BODY: u64 = 64 * 1024 * 1024;

fn error(status: u16) -> Reply {
    Response::builder()
        .status(status)
        .body(Cow::Borrowed(&[][..]))
        .unwrap()
}

/// Convert a WebView byte range to inclusive bounds without trusting its length.
fn bounds(range: &str, len: u64) -> Option<(u64, u64)> {
    let (a, b) = range.strip_prefix("bytes=")?.split_once('-')?;
    let last = len.checked_sub(1)?;
    let number = |s: &str| {
        s.bytes()
            .all(|x| x.is_ascii_digit())
            .then(|| s.parse::<u64>().ok())
            .flatten()
    };
    if a.is_empty() {
        let count = number(b)?;
        return (count > 0).then_some((len.saturating_sub(count), last));
    }
    let first = number(a)?;
    let end = if b.is_empty() {
        last
    } else {
        number(b)?.min(last)
    };
    (first <= end).then_some((first, end))
}

fn media(
    req: &Request<Vec<u8>>,
    mime: &'static str,
    len: u64,
    read: impl FnOnce(u64, u64) -> Option<Cow<'static, [u8]>>,
) -> Reply {
    if len == 0 {
        return error(404);
    }
    let video = mime.starts_with("video/");
    let seekable = video || mime.starts_with("audio/");
    let mut response = Response::builder()
        .header(header::CACHE_CONTROL, "no-store")
        .header(header::CONTENT_TYPE, mime)
        .header(header::X_CONTENT_TYPE_OPTIONS, "nosniff");
    if seekable {
        response = response.header(header::ACCEPT_RANGES, "bytes");
    }
    if req.method() == Method::HEAD {
        return response
            .header(header::CONTENT_LENGTH, len)
            .body(Cow::Borrowed(&[][..]))
            .unwrap();
    }
    if !video && len > MAX_BODY {
        return error(413);
    }
    let range = req.headers().get(header::RANGE).filter(|_| seekable);
    let (first, mut last) = match range {
        Some(value) => match value.to_str().ok().and_then(|s| bounds(s, len)) {
            Some(bounds) => bounds,
            None => {
                return response
                    .status(416)
                    .header(header::CONTENT_RANGE, format!("bytes */{len}"))
                    .body(Cow::Borrowed(&[][..]))
                    .unwrap();
            }
        },
        None => (0, len - 1),
    };
    // Web Audio needs the full file for decodeAudioData on a normal fetch.
    if range.is_some() || (video && len > MEDIA_CHUNK) {
        last = last.min(first.saturating_add(MEDIA_CHUNK - 1));
        response = response
            .status(206)
            .header(header::CONTENT_RANGE, format!("bytes {first}-{last}/{len}"));
    }
    let count = last - first + 1;
    let Some(chunk) = read(first, count) else {
        return error(500);
    };
    response
        .header(header::CONTENT_LENGTH, count)
        .body(chunk)
        .unwrap()
}

pub fn serve(req: Request<Vec<u8>>) -> Reply {
    if !matches!(*req.method(), Method::GET | Method::HEAD) {
        return error(405);
    }
    let path = req.uri().path();
    let local = if let Some(name) = path.strip_prefix("/outputs/") {
        outputs::open(name).ok().map(|m| (m.file, m.mime, m.len))
    } else if let Some(name) = path.strip_prefix("/audio/") {
        audio::open(name).ok()
    } else {
        None
    };
    if let Some((mut file, mime, len)) = local {
        return media(&req, mime, len, |first, count| {
            file.seek(SeekFrom::Start(first)).ok()?;
            let mut buf = vec![0; count as usize];
            file.read_exact(&mut buf).ok()?;
            Some(Cow::Owned(buf))
        });
    }
    let Some((mime, bytes)) = asset(path) else {
        return error(404);
    };
    media(&req, mime, bytes.len() as u64, |first, count| {
        Some(Cow::Borrowed(
            &bytes[first as usize..(first + count) as usize],
        ))
    })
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
    #[test]
    fn ranges_are_bounded() {
        assert_eq!(bounds("bytes=-12", 100), Some((88, 99)));
        assert_eq!(bounds("bytes=40-", 100), Some((40, 99)));
        assert_eq!(bounds("bytes=60-135", 100), Some((60, 99)));
        for text in [
            "bytes=25-10",
            "bytes=100-",
            "bytes=0-1,5-6",
            "bytes=-0",
            "bytes=xxx-20",
            "bytes=+5-6",
            "bytes=-",
        ] {
            assert!(bounds(text, 100).is_none());
        }
        let req = Request::builder()
            .header(header::RANGE, "bytes=123-")
            .body(vec![])
            .unwrap();
        let reply = media(&req, "video/mp4", u64::from(u32::MAX), |first, count| {
            assert_eq!(first, 123);
            assert_eq!(count, MEDIA_CHUNK);
            Some(Cow::Owned(vec![0; count as usize]))
        });
        assert_eq!(reply.status(), 206);
        assert_eq!(
            reply.headers()[header::CONTENT_RANGE],
            "bytes 123-4194426/4294967295"
        );
    }
    #[test]
    fn audio_supports_full_fetch_and_seeking() {
        let len = MEDIA_CHUNK + 109;
        let req = Request::builder().body(vec![]).unwrap();
        let reply = media(&req, "audio/mpeg", len, |first, count| {
            assert_eq!((first, count), (0, len));
            Some(Cow::Owned(vec![0; count as usize]))
        });
        assert_eq!(reply.status(), 200);
        assert_eq!(reply.headers()[header::ACCEPT_RANGES], "bytes");
        assert_eq!(reply.body().len(), len as usize);
        let req = Request::builder()
            .header(header::RANGE, "bytes=-12")
            .body(vec![])
            .unwrap();
        let reply = media(&req, "audio/wav", len, |first, count| {
            assert_eq!((first, count), (len - 12, 12));
            Some(Cow::Owned(vec![0; count as usize]))
        });
        assert_eq!(reply.status(), 206);
        assert_eq!(
            reply.headers()[header::CONTENT_RANGE],
            format!("bytes {}-{}/{len}", len - 12, len - 1)
        );
        let req = Request::builder()
            .header(header::RANGE, "bytes=30-")
            .body(vec![])
            .unwrap();
        assert_eq!(media(&req, "audio/ogg", 30, |_, _| panic!()).status(), 416);
        let req = Request::builder()
            .method(Method::HEAD)
            .body(vec![])
            .unwrap();
        let reply = media(&req, "audio/mp4", len, |_, _| panic!());
        assert_eq!(reply.headers()[header::CONTENT_LENGTH], len.to_string());
        assert!(reply.body().is_empty());
    }
    #[test]
    fn invalid_ranges_and_head_do_not_read_files() {
        let req = Request::builder()
            .header(header::RANGE, "bytes=30-")
            .body(vec![])
            .unwrap();
        let reply = media(&req, "video/mp4", 30, |_, _| panic!());
        assert_eq!(reply.status(), 416);
        assert_eq!(reply.headers()[header::CONTENT_RANGE], "bytes */30");
        let req = Request::builder()
            .method(Method::HEAD)
            .body(vec![])
            .unwrap();
        let reply = media(&req, "video/mp4", 999_999_999, |_, _| panic!());
        assert_eq!(reply.headers()[header::CONTENT_LENGTH], "999999999");
        assert!(reply.body().is_empty());
    }
}
