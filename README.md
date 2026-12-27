# Matr Studio

Windows 桌面创作工作台的交互设计版。使用 Rust、Tao 和 Wry 运行，通过系统 WebView2 显示中文节点画布。Cargo 编译和客户端运行均不需要 Node.js、npm、本地 HTTP 服务或在线 CDN。

![Matr Studio 生图工作台](design/image-workspace.png)

[视频工作台](design/video-workspace.png) · [模型库](design/models.png) · [云端视频参数](design/verse-video.png) · [Matr Verse 接入设计](design/matr-verse.md)

## 体验流程

1. 在工具栏切换 **生图** 与 **生视频**。两套工作流分别保存节点坐标、提示词、模型和生成参数。
2. 在 **模型库** 导入单个文件或扫描目录。选择 **使用** 把底模带入画布。支持 `.safetensors`、`.gguf`、`.ckpt`、`.pt`、`.pth` 和 `.bin`。类型与系列按文件名及目录推测，可在模型库调整分类。
3. 在模型节点的 **LoRA** 行点击加号，依次选取多个 LoRA。使用左右箭头逐项调整强度、开关或移除。也可以从节点库添加独立的 LoRA 节点。
4. 拖动节点标题，连接同色端口。用滚轮缩放、空格加拖动平移、`F` 适应画布、`/` 搜索节点。`Ctrl+S` 保存，`Ctrl+O` 打开先前导出的 `.matr.json`。
5. 点击 **运行演示** 查看进度、停止演示或在任务记录中恢复参数。预览支持放大、收藏和保存内置图片与静音视频。
6. 切到 **云端算力**，检查将正向提示词带入 Matr Verse 场景模板后的字段。展开请求预览可查看 Rust 生成的请求体。切回本地保留原有设置。

## 设计版边界

| 功能 | 当前实现 |
| --- | --- |
| 原生客户端 | Rust 控制窗口、文件选择、目录索引、工作流导入导出、状态保存、资源读取和云模板参数校验。 |
| 本地模型与 LoRA | 只索引文件元数据，不复制或反序列化权重。LoRA 的叠加、权重和启用状态保存为配置。 |
| 图像和视频 | 可编辑工作流及模拟任务。输出是内置样片，显存和进度为演示数据。尚未执行 GPU 推理。 |
| 云端 | 对照 Matr Verse 的 `poster.ad` 和 `promo.video` 模板做本地请求预览。没有密钥采集、上传、远程执行或扣费。已核对的创作者 API 未提供直接运行本地节点图和自定义 LoRA 的接口。 |

工作台状态保存在 `%LOCALAPPDATA%\Matr Studio\studio.json`。项目、提示词、任务记录、模型相对路径和模板草稿以明文保存在本机。导出的工作流引用模型标识，不包含模型二进制。通过临时加载节点选取的参考素材只用于本次预览。

## 构建

在 Windows x64 安装稳定版 Rust MSVC 工具链、Visual Studio C++ 构建工具和 Windows SDK，运行时需要 Microsoft Edge WebView2 Runtime。开发机已用 Rust 1.95 验证。

```powershell
cargo test --release --locked
cargo build --release --locked
.\target\release\matr-studio.exe
```

首次构建需能取得 Cargo 依赖，已有本机缓存可加 `--offline`。也可以运行 `.\scripts\package.ps1`，脚本会测试、构建并生成 `dist\Matr Studio.exe`。

## 项目结构

- `src/main.rs`、`src/assets.rs` 负责 Windows 窗口、内嵌资源和消息分发。限定页面来源，支持 WebM 分段读取。
- `src/catalog.rs` 与 `src/storage.rs` 负责模型索引和原子保存。单次目录扫描上限为 2048 个模型、50000 个文件系统条目和 32 层目录。
- `src/verse.rs` 构造模板请求，采用字段白名单隔离本地配置。
- `src/web/` 为 WebView2 的 TSX、样式和交互源码。`ui/` 是 Cargo 直接嵌入的静态资源，含预打包的 React、React Flow、Lucide 和 Manrope，许可见 [ui/licenses](ui/licenses/)。
- 修改视图源码时用独立原生 `esbuild.exe` 运行 `.\scripts\compile-view.ps1 -Compiler 'C:\Tools\esbuild.exe'`，将刷新后的 `ui/app.js`、`ui/app.css` 与源码一起提交，再运行 Cargo。常规构建不需要此工具。
- [预览插画](src/assets/coast.png)和[模型封面](src/assets/covers.png)由内置图像生成工具制作，分别附[预览提示词](design/preview-prompt.md)和[封面提示词](design/covers-prompt.md)。[视频样片](src/assets/sea.webm)为程序绘制的海湾动画。仅重制视频素材时才需要 `scripts/render-sea.py`、C++ 编译器及 FFmpeg。

[交互验证清单](design/verification.md)
