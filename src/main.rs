#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod assets;
mod audio;
mod catalog;
mod cloud;
mod components;
mod downloads;
mod engine;
mod gpu;
mod graph;
mod hubs;
mod outputs;
mod provision;
#[cfg(test)]
mod real_tests;
mod render;
mod runtime;
mod speech;
mod storage;
mod story;
mod unpack;
mod upgrade;
mod verse;
mod video;
mod weights;

use serde::Deserialize;
use serde_json::{Value, json};
use std::time::{Duration, Instant};
use std::{env, error::Error, path::PathBuf, thread};
use tao::{
    dpi::LogicalSize,
    event::{Event, WindowEvent},
    event_loop::{ControlFlow, EventLoopBuilder},
    window::{Icon, WindowBuilder},
};
use wry::{NewWindowResponse, WebContext, WebViewBuilder, WebViewBuilderExtWindows};

#[derive(Deserialize)]
struct Command {
    id: u32,
    action: String,
    #[serde(default)]
    payload: Value,
}
enum Reply {
    Command(u32, Result<Value, String>, bool),
    Flushed,
}

fn dispatch(action: &str, payload: Value) -> Result<Value, String> {
    if matches!(
        action,
        "probe" | "localRun" | "chooseRuntime" | "installUpdate"
    ) && provision::busy()
    {
        return Err("推理环境正在安装，请稍后再试".into());
    }
    match action {
        "environment" => provision::handle(&payload),
        "modelAvailable" => Ok(json!(
            catalog::resolve(payload["id"].as_str().unwrap_or_default()).is_ok()
        )),
        "componentPlan" => components::plan(&payload),
        "hub" => downloads::handle(&payload),
        "cloud" => cloud::handle(&payload),
        "version" => Ok(json!(env!("CARGO_PKG_VERSION"))),
        "checkUpdate" => upgrade::check(),
        "installUpdate" => {
            if downloads::busy() {
                return Err("请先完成或暂停模型下载".into());
            }
            if engine::status()["busy"] == true {
                return Err("请先完成或停止本地任务".into());
            }
            upgrade::install(payload.as_str().ok_or("版本无效")?)?;
            Ok(Value::Bool(true))
        }
        "gpu" => Ok(gpu::status()),
        "runtime" => Ok(runtime::find()
            .map(|r| r.report())
            .unwrap_or_else(|e| json!({"found":false,"message":e}))),
        "chooseRuntime" => {
            runtime::choose().map(|rt| rt.map(|r| r.report()).unwrap_or(Value::Null))
        }
        "discover" => catalog::discover(&runtime::find()?.model_dirs()),
        "localRun" => engine::run(&payload, false),
        "probe" => engine::run(&payload, true),
        "localStatus" => Ok(engine::status()),
        "release" => Ok(engine::release()),
        "products" => outputs::list(),
        "exportProduct" => outputs::export(payload.as_str().unwrap_or_default()).map(Value::Bool),
        "openOutputs" => outputs::reveal().map(|()| json!(true)),
        "pickModels" => catalog::pick_models(
            payload["folder"].as_bool().unwrap_or(false),
            payload["kind"].as_str().map(String::from),
        )
        .map(|v| v.unwrap_or(Value::Null)),
        "forgetModel" => {
            catalog::forget(payload.as_str().unwrap_or_default()).map(|()| json!(true))
        }
        "saveState" => storage::save_state(&payload).map(|()| json!(true)),
        "openFlow" => storage::open_flow().map(|flow| flow.unwrap_or(Value::Null)),
        "exportFlow" => {
            let name = payload["flow"]["name"].as_str().unwrap_or("工作流");
            storage::export_flow(&payload, name).map(Value::Bool)
        }
        "exportSample" => storage::export_sample(payload == "video").map(Value::Bool),
        "openStory" => story::open(),
        "voices" => speech::voices(),
        "importAudio" => audio::import(&payload),
        "synthesize" => speech::synthesize(&payload),
        "render" => render::handle(&payload),
        "exportStory" => story::export(&payload).map(Value::Bool),
        "exportSubtitles" => story::export_subtitles(&payload).map(Value::Bool),
        "importFootage" => story::import_footage(),
        "previewVerse" => verse::preview(&payload),
        _ => Err("未识别的工作台操作".into()),
    }
}

fn icon() -> Icon {
    Icon::from_rgba(
        include_bytes!(concat!(env!("OUT_DIR"), "/logo.rgba")).to_vec(),
        64,
        64,
    )
    .unwrap()
}

fn studio() -> Result<(), Box<dyn Error>> {
    let loop_ = EventLoopBuilder::<Reply>::with_user_event().build();
    let proxy = loop_.create_proxy();
    let closing_proxy = loop_.create_proxy();
    let mut deadline = None;
    let testing = env::args().any(|arg| arg == "--test-view");
    let window = WindowBuilder::new()
        .with_visible(!testing)
        .with_title("Matr Studio")
        .with_window_icon(Some(icon()))
        .with_inner_size(LogicalSize::new(1480, 920))
        .with_min_inner_size(LogicalSize::new(940, 610))
        .with_maximized(!testing)
        .build(&loop_)?;
    let dir = PathBuf::from(env::var_os("LOCALAPPDATA").ok_or("无法定位用户数据目录")?)
        .join("Matr Studio")
        .join("WebView");
    let mut context = WebContext::new(Some(dir));
    let (state, warning) = match storage::load_state() {
        Ok(s) => (s, String::new()),
        Err(e) => (json!({}), e),
    };
    let init = format!(
        "window.matrState=JSON.parse({});window.matrWarning={};",
        json!(state.to_string()),
        json!(warning)
    );
    let view = WebViewBuilder::new_with_web_context(&mut context)
        .with_initialization_script(init)
        .with_custom_protocol("matr".into(), |_, req| assets::serve(req))
        .with_url("matr://localhost/")
        .with_navigation_handler(|url| {
            matches!(
                url.as_str(),
                "matr://localhost/" | "http://matr.localhost/" | "https://matr.localhost/"
            )
        })
        .with_new_window_req_handler(|_, _| NewWindowResponse::Deny)
        .with_browser_accelerator_keys(false)
        .with_hotkeys_zoom(false)
        .with_ipc_handler(move |req| {
            let Ok(cmd) = serde_json::from_str::<Command>(req.body()) else {
                return;
            };
            let proxy = proxy.clone();
            let quick = matches!(cmd.action.as_str(), "saveState" | "previewVerse");
            let process = move || {
                let result = dispatch(&cmd.action, cmd.payload);
                let _ = proxy.send_event(Reply::Command(
                    cmd.id,
                    result,
                    cmd.action == "installUpdate",
                ));
            };
            // State writes are small and strictly ordered. File dialogs and scanning
            // run off the event thread, so large model folders never freeze the canvas.
            if quick {
                process()
            } else {
                thread::spawn(process);
            }
        })
        .build(&window)?;
    loop_.run(move |event, _, control| {
        let finish = |control: &mut ControlFlow| {
            render::cleanup();
            engine::release();
            *control = ControlFlow::Exit;
        };
        if deadline.is_some_and(|end| Instant::now() >= end) {
            finish(control);
            return;
        }
        *control = deadline.map_or(ControlFlow::Wait, ControlFlow::WaitUntil);
        match event {
            Event::WindowEvent {
                event: WindowEvent::CloseRequested,
                ..
            } if deadline.is_none() => {
                // WebView2 can be destroyed before beforeunload or the autosave
                // debounce fires. Give the UI one turn to flush its local drafts.
                let proxy = closing_proxy.clone();
                let end = Instant::now() + Duration::from_millis(1500);
                deadline = Some(end);
                *control = ControlFlow::WaitUntil(end);
                if view
                    .evaluate_script_with_callback(
                        "document.querySelector('input[type=number]:focus')?.blur();
                         queueMicrotask(()=>window.dispatchEvent(new Event('matr-flush')))",
                        move |_| {
                            let _ = proxy.send_event(Reply::Flushed);
                        },
                    )
                    .is_err()
                {
                    finish(control);
                }
            }
            Event::UserEvent(Reply::Flushed) => finish(control),
            Event::UserEvent(Reply::Command(id, result, upgrade)) => {
                if upgrade && result.is_ok() {
                    finish(control);
                    return;
                }
                let answer = match result {
                    Ok(value) => json!({"id":id,"value":value}),
                    Err(message) => json!({"id":id,"error":message}),
                };
                let _ = view.evaluate_script(&format!(
                    "window.matrReply?.(JSON.parse({}))",
                    json!(answer.to_string())
                ));
            }
            _ => {}
        }
    })
}

fn main() {
    if let Err(err) = studio() {
        rfd::MessageDialog::new()
            .set_level(rfd::MessageLevel::Error)
            .set_title("Matr Studio")
            .set_description(format!(
                "工作台启动失败，请确认 Windows 已安装 WebView2。\n{err}"
            ))
            .show();
    }
}
