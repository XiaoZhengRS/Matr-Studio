#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod assets;
mod catalog;
mod storage;
mod verse;

use serde::Deserialize;
use serde_json::{Value, json};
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
struct Reply(u32, Result<Value, String>);

fn dispatch(action: &str, payload: Value) -> Result<Value, String> {
    match action {
        "pickModels" => Ok(catalog::pick_models(
            payload["folder"].as_bool().unwrap_or(false),
            payload["kind"].as_str().map(String::from),
        )
        .unwrap_or(Value::Null)),
        "saveState" => storage::save_state(&payload).map(|()| json!(true)),
        "openFlow" => storage::open_flow().map(|flow| flow.unwrap_or(Value::Null)),
        "exportFlow" => {
            let name = payload["flow"]["name"].as_str().unwrap_or("工作流");
            storage::export_flow(&payload, name).map(Value::Bool)
        }
        "exportSample" => storage::export_sample(payload == "video").map(Value::Bool),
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
                let _ = proxy.send_event(Reply(cmd.id, result));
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
        *control = ControlFlow::Wait;
        match event {
            Event::WindowEvent {
                event: WindowEvent::CloseRequested,
                ..
            } => *control = ControlFlow::Exit,
            Event::UserEvent(Reply(id, result)) => {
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
