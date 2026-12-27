//! Remote weight metadata. Only construct requests for the two fixed hub origins.
//! See https://huggingface.co/docs/hub/api and https://github.com/modelscope/modelscope_hub.
use serde::Serialize;
use serde_json::{Value, json};
use std::{io::Read, time::Duration};
use url::Url;

type Result<T> = std::result::Result<T, String>;
const LIMIT: u64 = 12 * 1024 * 1024;
const BAD_RESPONSE: &str = "模型站点返回的元数据格式异常";
const BAD_ID: &str = "请输入 owner/repo 或当前来源的模型主页地址";

#[derive(Clone, Serialize)]
pub struct RemoteFile {
    pub repo: String,
    pub path: String,
    pub size: u64,
    pub sha256: Option<String>,
    pub revision: String,
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum Hub {
    Hf,
    ModelScope,
}
#[derive(Clone)]
pub struct Source {
    hub: Hub,
    token: String,
}

fn valid_id(repo: &str) -> bool {
    let Some((owner, name)) = repo.split_once('/') else {
        return false;
    };
    [owner, name].into_iter().all(|s| {
        !s.is_empty()
            && s.len() <= 128
            && !s.starts_with('.')
            && !s.ends_with('.')
            && !s.contains("..")
            && s.bytes()
                .all(|c| c.is_ascii_alphanumeric() || b"-_.".contains(&c))
    })
}

fn weight_path(path: &str) -> bool {
    path.len() <= 1024
        && !path.contains(['\\', ':', '?', '*', '"', '<', '>', '|'])
        && !path.chars().any(char::is_control)
        && path
            .split('/')
            .all(|s| !s.is_empty() && !s.ends_with([' ', '.']))
        && path
            .rsplit_once('.')
            .is_some_and(|(_, ext)| ext.eq_ignore_ascii_case("safetensors"))
}

fn commit_sha(s: &str) -> bool {
    matches!(s.len(), 40 | 64) && s.bytes().all(|c| c.is_ascii_hexdigit())
}

impl Source {
    pub fn new(provider: &str, token: &str) -> Result<Self> {
        let hub = match provider {
            "hf" => Hub::Hf,
            "modelscope" => Hub::ModelScope,
            _ => return Err("未知的模型来源".into()),
        };
        let token = token.trim();
        if token.len() > 4096 || !token.bytes().all(|b| b.is_ascii_graphic()) {
            return Err("模型站点访问令牌格式有误".into());
        }
        Ok(Self {
            hub,
            token: token.into(),
        })
    }

    fn host(&self) -> &'static str {
        match self.hub {
            Hub::Hf => "huggingface.co",
            Hub::ModelScope => "modelscope.cn",
        }
    }
    fn endpoint(&self, path: &str) -> Url {
        Url::parse(&format!("https://{}{}", self.host(), path)).expect("fixed model hub origin")
    }
    fn official(&self, url: &Url) -> bool {
        url.scheme() == "https"
            && url.host_str() == Some(self.host())
            && url.port().is_none()
            && url.username().is_empty()
            && url.password().is_none()
    }
    pub fn authorize(&self, request: ureq::Request) -> ureq::Request {
        if !self.token.is_empty() && Url::parse(request.url()).is_ok_and(|u| self.official(&u)) {
            request.set("Authorization", &format!("Bearer {}", self.token))
        } else {
            request
        }
    }

    // User-supplied URLs are parsed for an ID only and never requested.
    fn repository(&self, raw: &str) -> Result<String> {
        let input = raw.trim();
        let id = if input.contains("://") {
            let page = input.split(['?', '#']).next().unwrap_or_default();
            if page.contains(['\\', '%']) || page.split('/').any(|part| matches!(part, "." | ".."))
            {
                return Err(BAD_ID.into());
            }
            let mut page = Url::parse(page).map_err(|_| BAD_ID)?;
            if matches!(
                (self.hub, page.host_str()),
                (Hub::Hf, Some("www.huggingface.co" | "hf.co"))
                    | (Hub::ModelScope, Some("www.modelscope.cn"))
            ) {
                page.set_host(Some(self.host())).map_err(|_| BAD_ID)?;
            }
            if !self.official(&page) {
                return Err(BAD_ID.into());
            }
            let path = page.path().trim_end_matches('/');
            match self.hub {
                Hub::Hf => path
                    .strip_prefix('/')
                    .map(|s| s.strip_suffix("/tree/main").unwrap_or(s)),
                Hub::ModelScope => path.strip_prefix("/models/").map(|s| {
                    s.strip_suffix("/files")
                        .filter(|base| valid_id(base))
                        .unwrap_or(s)
                }),
            }
            .ok_or(BAD_ID)?
            .to_owned()
        } else {
            input.trim_end_matches('/').to_owned()
        };
        valid_id(&id).then_some(id).ok_or_else(|| BAD_ID.into())
    }

    fn metadata(&self, mut url: Url) -> Result<Value> {
        let agent = ureq::AgentBuilder::new()
            .redirects(0)
            .timeout_connect(Duration::from_secs(8))
            .timeout(Duration::from_secs(25))
            .build();
        for hop in 0..=2 {
            let request = agent
                .get(url.as_str())
                .set("Accept", "application/json")
                .set(
                    "User-Agent",
                    concat!("Matr-Studio/", env!("CARGO_PKG_VERSION")),
                );
            let request = if hop == 0 {
                self.authorize(request)
            } else {
                request
            };
            let response = match request.call() {
                Ok(r) => r,
                Err(ureq::Error::Status(401 | 403, _)) => {
                    return Err(
                        "仓库不存在或无访问权限，请检查模型名称、许可和该站点的访问令牌".into(),
                    );
                }
                Err(ureq::Error::Status(404, _)) => {
                    return Err("未找到模型仓库，请核对来源与仓库名".into());
                }
                Err(ureq::Error::Status(429, _)) => {
                    return Err("站点请求过于频繁，请稍后重试".into());
                }
                Err(ureq::Error::Status(status, _)) => {
                    return Err(format!("模型站点请求失败（HTTP {status}）"));
                }
                Err(_) => return Err(format!("无法连接 {}，请检查网络后重试", self.host())),
            };
            if matches!(response.status(), 301 | 302 | 303 | 307 | 308) {
                let next = url
                    .join(response.header("Location").ok_or(BAD_RESPONSE)?)
                    .map_err(|_| BAD_RESPONSE)?;
                if !self.official(&next) || !next.path().starts_with("/api/models/") {
                    return Err("模型站点重定向异常".into());
                }
                url = next;
                continue;
            }
            if response.status() != 200 {
                return Err(BAD_RESPONSE.into());
            }
            let mut bytes = Vec::new();
            response
                .into_reader()
                .take(LIMIT + 1)
                .read_to_end(&mut bytes)
                .map_err(|_| "读取模型列表失败，请重试")?;
            if bytes.len() as u64 > LIMIT {
                return Err("模型站点返回的列表过大，请选择更小的仓库".into());
            }
            return serde_json::from_slice(&bytes).map_err(|_| BAD_RESPONSE.into());
        }
        Err("模型仓库跳转过多".into())
    }

    pub fn search(&self, q: &str) -> Result<Value> {
        let q = q.trim();
        if q.len() > 384 || q.chars().any(char::is_control) {
            return Err("请精简模型关键词".into());
        }
        if q.contains("://") || q.contains('/') {
            let repo = self.repository(q)?;
            return Ok(json!({"items":[{"id":repo}]}));
        }
        let mut url = match self.hub {
            Hub::Hf => self.endpoint("/api/models?limit=20&sort=downloads&direction=-1"),
            Hub::ModelScope => {
                self.endpoint("/openapi/v1/models?page_number=1&page_size=20&sort=downloads")
            }
        };
        if !q.is_empty() {
            url.query_pairs_mut().append_pair("search", q);
        }
        let response = self.metadata(url)?;
        let rows = match self.hub {
            Hub::Hf => &response,
            Hub::ModelScope => &response["data"]["models"],
        }
        .as_array()
        .ok_or(BAD_RESPONSE)?;
        let items: Vec<_> = rows
            .iter()
            .filter_map(|row| {
                let id = row["id"].as_str().filter(|s| valid_id(s))?;
                let mut item = json!({"id":id});
                for k in ["downloads", "likes"] {
                    if let Some(n) = row[k].as_u64() {
                        item[k] = json!(n);
                    }
                }
                if let Some(tag) = row["pipeline_tag"]
                    .as_str()
                    .or_else(|| row["tasks"][0].as_str())
                    .filter(|s| s.len() <= 128)
                {
                    item["task"] = json!(tag);
                }
                Some(item)
            })
            .take(20)
            .collect();
        Ok(json!({"items":items}))
    }

    pub fn files(&self, repo: &str) -> Result<Vec<RemoteFile>> {
        let repo = self.repository(repo)?;
        let url = match self.hub {
            Hub::Hf => self.endpoint(&format!("/api/models/{repo}?blobs=true")),
            Hub::ModelScope => {
                self.endpoint(&format!("/api/v1/models/{repo}/repo/files?Recursive=true"))
            }
        };
        self.parse_files(&repo, &self.metadata(url)?)
    }

    fn parse_files(&self, repo: &str, response: &Value) -> Result<Vec<RemoteFile>> {
        let rows = match self.hub {
            Hub::Hf => &response["siblings"],
            Hub::ModelScope => &response["Data"]["Files"],
        }
        .as_array()
        .ok_or(BAD_RESPONSE)?;
        let mut files = Vec::new();
        for row in rows {
            let (path, size, sha, rev) = match self.hub {
                Hub::Hf => (
                    &row["rfilename"],
                    &row["size"],
                    &row["lfs"]["sha256"],
                    &response["sha"],
                ),
                Hub::ModelScope => {
                    if row["Type"] != "blob" {
                        continue;
                    }
                    (&row["Path"], &row["Size"], &row["Sha256"], &row["Revision"])
                }
            };
            let Some(path) = path.as_str().filter(|s| weight_path(s)) else {
                continue;
            };
            let Some(size) = size.as_u64().filter(|n| *n > 0) else {
                continue;
            };
            let revision = rev.as_str().filter(|s| commit_sha(s)).ok_or(BAD_RESPONSE)?;
            let sha256 = match sha.as_str() {
                None if sha.is_null() => None,
                Some("") => None,
                Some(hash) if hash.len() == 64 && commit_sha(hash) => {
                    Some(hash.to_ascii_lowercase())
                }
                _ => return Err(BAD_RESPONSE.into()),
            };
            files.push(RemoteFile {
                repo: repo.into(),
                path: path.into(),
                size,
                sha256,
                revision: revision.into(),
            });
        }
        Ok(files)
    }

    pub fn url(&self, file: &RemoteFile) -> Result<Url> {
        if !valid_id(&file.repo) || !weight_path(&file.path) || !commit_sha(&file.revision) {
            return Err("模型文件信息无效，请刷新仓库".into());
        }
        Ok(match self.hub {
            Hub::Hf => {
                let mut url = self.endpoint(&format!("/{}/resolve/{}", file.repo, file.revision));
                url.path_segments_mut()
                    .unwrap()
                    .extend(file.path.split('/'));
                url
            }
            Hub::ModelScope => {
                let mut url = self.endpoint(&format!("/api/v1/models/{}/repo", file.repo));
                url.query_pairs_mut()
                    .append_pair("Revision", &file.revision)
                    .append_pair("FilePath", &file.path);
                url
            }
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    const REV: &str = "3388758821b22c12e8c0ea50eaf617389d3e6b58";

    #[test]
    fn official_pages_become_ids_only() {
        let hf = Source::new("hf", "").unwrap();
        let ms = Source::new("modelscope", "").unwrap();
        assert_eq!(
            hf.repository("https://huggingface.co/owner/SD-XL_1.0/?src=test")
                .unwrap(),
            "owner/SD-XL_1.0"
        );
        assert_eq!(
            ms.repository("https://www.modelscope.cn/models/org/model/files")
                .unwrap(),
            "org/model"
        );
        assert_eq!(ms.repository("name/a_b/").unwrap(), "name/a_b");
        assert_eq!(
            ms.repository("https://modelscope.cn/models/org/files")
                .unwrap(),
            "org/files"
        );
        assert_eq!(
            hf.repository("https://hf.co/org/name/tree/main?source=one%20two")
                .unwrap(),
            "org/name"
        );
        for id in [
            "owner/..",
            "org/a/b",
            "org/../a",
            "http://huggingface.co/name/repo",
            "https://user@huggingface.co/name/repo",
            "https://huggingface.co.test/name/repo",
            "https://modelscope.cn/models/name/repo",
            "https://huggingface.co/x/../org/a",
            "org/test?x=1",
        ] {
            assert!(hf.repository(id).is_err(), "{id}")
        }
    }

    #[test]
    fn scoped_auth() {
        assert!(Source::new("hf", "bad\nheader").is_err());
        let hf = Source::new("hf", "sample").unwrap();
        let ms = Source::new("modelscope", "").unwrap();
        assert_eq!(
            hf.authorize(ureq::get("https://huggingface.co/"))
                .header("Authorization"),
            Some("Bearer sample")
        );
        assert!(
            ms.authorize(ureq::get("https://modelscope.cn/"))
                .header("Authorization")
                .is_none()
        );
        for host in [
            "https://modelscope.cn",
            "https://example.huggingface.co/",
            "https://huggingface.co:9999",
            "http://huggingface.co/",
        ] {
            assert!(
                hf.authorize(ureq::get(host))
                    .header("Authorization")
                    .is_none()
            );
        }
    }

    #[test]
    fn metadata_yields_pinned_encoded_downloads() {
        let hf = Source::new("hf", "").unwrap();
        let ms = Source::new("modelscope", "").unwrap();
        let hash = "a".repeat(64);
        let files = hf
            .parse_files(
                "demo/test",
                &json!({"sha":REV,"siblings":[
                    {"size":8,"rfilename":"text_encoder/测试 #1.safetensors","lfs":{"sha256":hash}},
                    {"size":7,"rfilename":"file.safetensors"},
                    {"size":8,"rfilename":"../bad.safetensors"},
                    {"size":8,"rfilename":"bad.safetensors.exe"}
                ]}),
            )
            .unwrap();
        assert_eq!(files.len(), 2);
        assert_eq!(files[0].sha256.as_ref(), Some(&hash));
        assert!(files[1].sha256.is_none());
        assert_eq!(
            hf.url(&files[0]).unwrap().as_str(),
            format!(
                "https://huggingface.co/demo/test/resolve/{REV}/text_encoder/%E6%B5%8B%E8%AF%95%20%231.safetensors"
            )
        );
        let files=ms.parse_files("demo/test",&json!({"Data":{"Files":[
            {"Type":"tree","Path":"a.safetensors"},
            {"Type":"blob","Path":"vae/model.safetensors","Size":8,"Revision":REV,"Sha256":hash}
        ]}})).unwrap();
        assert_eq!(files.len(), 1);
        assert_eq!(
            ms.url(&files[0]).unwrap().as_str(),
            format!(
                "https://modelscope.cn/api/v1/models/demo/test/repo?Revision={REV}&FilePath=vae%2Fmodel.safetensors"
            )
        );
        assert!(ms.parse_files("demo/test", &json!({"Data":null})).is_err());
        assert!(hf.parse_files("demo/test",&json!({"sha":REV,"siblings":[{"size":7,"rfilename":"file.safetensors","lfs":{"sha256":"invalid"}}]})).is_err());
    }

    #[test]
    #[ignore = "queries the public model hubs without downloading weights"]
    fn public_metadata() {
        for (provider, keyword, repo) in [
            (
                "hf",
                "tiny-stable-diffusion",
                "Narsil/tiny-stable-diffusion-torch",
            ),
            (
                "modelscope",
                "tiny-random",
                "katuni4ka/tiny-random-ltx-video",
            ),
        ] {
            let source = Source::new(provider, "").unwrap();
            let items = source.search(keyword).unwrap();
            assert!(items["items"][0]["id"].is_string());
            let files = source.files(repo).unwrap();
            assert!(files.iter().any(|f| f.sha256.is_some()));
            println!(
                "{provider}: {} search results, {} weight files",
                items["items"].as_array().unwrap().len(),
                files.len()
            );
        }
    }
}
