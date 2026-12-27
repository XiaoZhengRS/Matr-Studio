# Matr Studio

Windows x64 桌面创作客户端。Rust 负责原生窗口、CUDA 配置、工作流编译、推理进程、作品存储、云端请求与在线升级。界面由系统 WebView2 显示。构建和使用均无需 Node.js 或 npm。

[下载 v0.3.0 安装包](https://code.matrcloud.com/matrix-cloud-create/matr-studio/-/raw/updates/Matr-Studio-0.3.0-x64-setup.exe) · [视频工作台](design/video-workspace.png) · [模型库](design/models.png) · [云端参数](design/verse-video.png)

![Matr Studio 生图工作台与本地生成结果](design/image-workspace.png)

## 安装与首次运行

1. 安装 `Matr-Studio-0.3.0-x64-setup.exe`，默认位置为 `%LOCALAPPDATA%\Programs\Matr Studio`。安装程序检查 Microsoft Edge WebView2 Runtime。当前用户安装无需管理员权限。
2. 使用本地算力需已有 NVIDIA 显卡和驱动、可信的 ComfyUI 安装及其 CUDA 版 PyTorch 环境，另备适配的模型权重。安装包不包含驱动、推理运行库或模型。只用云端时可跳过本地配置。
3. 进入 **推理设置 → 本地推理**，核对显卡和运行路径，点击 **验证 CUDA**。客户端自动识别常见便携版、整合包和虚拟环境。没有找到时点击 **选择目录**，也可在启动前设置 `MATR_COMFY_ROOT` 和 `MATR_COMFY_PYTHON`，分别指向包含 `main.py` 的目录和 Python 可执行文件。
4. 在 **模型库** 导入文件、扫描文件夹，或选择 **在线模型** 下载。首次发现引擎时自动索引其模型目录。文件名和目录用于推测系列及类别，请核对权重兼容性。选择 **使用**，再从 **LoRA 库** 点击 **叠加**，可逐层设置强度、启用或移除。移动权重后需重新导入和选择。
5. 切换 **生图** 或 **生视频**，调整参数，点击 **运行** 或按 `Ctrl+Enter`。首次执行会要求确认运行路径。生成前的内置预览标为“示例”。完成后可在 **作品库** 放大、播放、收藏、另存或打开目录。在 **任务记录** 可检查错误和恢复配置。

### 在线模型

1. 从左侧 **在线模型** 或 **模型库 → 在线模型** 进入。选择 **魔搭 ModelScope** 或 **Hugging Face**。输入关键词查看前 20 个结果，也可直接粘贴 `作者/仓库` 或模型主页的 HTTPS 地址。
2. 打开仓库，选取一个 `.safetensors` 文件，核对分类、文件大小和剩余空间。默认根目录为 `%LOCALAPPDATA%\Matr Studio\models`，点击 **更改目录** 可以选择其他磁盘。客户端按分类写入 `checkpoints`、`loras`、`vae`、`text_encoders` 或 `controlnet` 子目录。
3. 点击 **下载并安装**。关闭面板后下载继续。每次处理一个文件，暂停或重启后可在 **在线模型 → 定位文件** 找回上次任务。重新选择相同来源、文件版本、分类和目录即可继续下载。若服务端未接受分段请求，会从头下载。
4. 下载成功后回到本地库，选用底模或添加 LoRA。文本编码器和 VAE 在 **推理设置 → 模型组件** 中选择。生图请使用兼容的完整 SD 底模。视频模型需分别下载对应的扩散模型、编码器和视频 VAE。分片文件不能单独推理，ControlNet 目前只支持索引。

公开仓库可匿名访问。受限仓库需先在相应平台取得权限，然后在 **访问令牌** 中填写该平台的令牌。两个来源各自使用独立的临时令牌，退出面板后清除。中断后的受限下载可能需要重新填写。请自行核对所选模型的许可和使用条件。

客户端按仓库返回的版本下载，校验文件大小、safetensors 结构及平台提供的 SHA-256，再将 `.part` 文件移入模型库。文件名附带来源与版本相关的短标识，同名文件不会覆盖。已安装文件可重新校验。`models-directory.json` 保存目录偏好，`model-transfer.json` 用于恢复最近一次任务，模型索引保留来源、仓库、路径和版本，不保存令牌。

### 本地推理范围

| 工作流 | 所需权重与行为 |
| --- | --- |
| SD 1.x、SDXL 生图 | 包含模型、CLIP 和 VAE 的整合底模。支持外部 VAE、多组 LoRA、正负向提示词、采样参数和批次。输出 PNG。 |
| MiniMax H3 文生视频 | 扩散模型、匹配的 Qwen3-VL 文本编码器、H3 视频 VAE。固定正向引导和 24 fps，按 32 像素及 `17k + 5` 帧向上对齐。当前不支持 LoRA 或负向引导。输出静音 MP4。 |
| Wan 2.1 文生视频 | 文生视频扩散模型、UMT5、Wan VAE。支持正负向条件、多组 LoRA，按 16 像素及 `4k + 1` 帧向上对齐。输出静音 MP4。 |

**推理设置 → 模型组件** 可覆盖自动匹配的组件。推理只加载 `.safetensors`。其他可索引格式包括 `.gguf`、`.ckpt`、`.pt`、`.pth` 和 `.bin`。只有接入采样器和预览的支持节点参与计算，每个模式使用一个输出预览。标注“仅预览”的素材、解码、文本工具和后处理节点可用于编排草稿。

Rust 以回环地址和临时端口启动独立的 ComfyUI Python 进程，禁用自定义节点和 API 节点。选择 GPU、CUDA 库搜索路径和低显存模式只影响该进程，不更改系统环境变量。驱动支持的 CUDA 版本、Toolkit 和 PyTorch 自带的运行库可能不同。无需单独安装 nvcc 才能使用已配好的 PyTorch。

默认完成后释放进程及其显存。关闭 **完成后自动释放显存** 可复用环境与加载路径一致的进程。可手动 **释放显存**，运行中点击 **停止** 也会释放。生视频自动开启低显存模式，大模型仍需足够的系统内存。显示的显存为整张显卡的总占用。

### 工作流和数据

拖动标题移动节点，连接同色端口，滚轮缩放，空格加拖动平移。`F` 适应画布，`/` 搜索，`Ctrl+S` 保存，`Ctrl+O` 打开导出的 `.matr.json`。跨机器导入工作流后需重新关联本机权重。

- `%LOCALAPPDATA%\Matr Studio\studio.json` 明文保存工作流、提示词、模型元数据、设置、最近 50 条记录和云端草稿。`model-paths.json` 保留本机绝对路径，未复制原始模型。
- `outputs` 保存本地产物和已下载的云端作品。`engine\<进程号>\worker.log` 记录引擎诊断信息。安装升级及卸载均保留数据目录。
- 导出的工作流引用模型标识，不包含权重。分享前检查提示词和便签。

## Matr Verse 云端算力

打开 **云端算力**，填写已部署的创作者 API 根地址和工作区 API 密钥，或配对设置 `MATR_VERSE_BASE_URL` 和 `MATR_VERSE_API_KEY`。地址不含 `/v1`，Git 仓库地址仅供获取源码。密钥只用于当前会话。提交前请核对模板参数和计费提示。

支持 `poster.ad` 和 `promo.video` 的提交、重试、轮询、分步审核、取消和下载。云端按模板参数执行，不上传本机权重、LoRA 或节点图。关闭面板后远端任务继续，重新打开可恢复跟踪。详见 [Matr Verse 对接说明](design/matr-verse.md)。

## 在线升级

打开 **设置 → 在线升级 → 检查更新**。默认通过 Git for Windows 读取本仓库的 `updates` 分支，需要已配置的仓库读取权限。面向未安装 Git 的环境，可把同一份签名清单与安装包部署到 HTTPS 站点，并将 `MATR_UPDATE_FEED` 设置为完整的 `https://…/latest.json` 地址。

客户端使用内置 Ed25519 公钥验证清单，比较版本、平台与文件名。用户确认后再下载，核对长度与 SHA-256，随后退出并启动安装程序覆盖升级。此签名用于应用内验证。当前安装程序没有 Windows Authenticode 证书签名。

## 构建与发布

准备 Windows x64、Rust MSVC 稳定工具链、Visual Studio C++ 构建工具和 Windows SDK。安装程序需要 NSIS 3。Cargo 直接嵌入 `ui/` 资源，其中已包含浏览器使用的 React、React Flow、Lucide 和 Manrope，许可见 [ui/licenses](ui/licenses/)。

```powershell
# 只在更改 src/web/ 后用独立原生 esbuild 刷新界面，并提交 ui/app.js 和 ui/app.css
.\scripts\compile-view.ps1 -Compiler 'C:\Tools\esbuild.exe'
cargo fmt --check
cargo clippy --release --locked --all-targets --no-deps -- -D warnings
.\scripts\package.ps1
.\scripts\installer.ps1
```

构建产物位于 `dist\`。发布前递增 `Cargo.toml` 版本号并重新构建。仅发布账户可使用匹配 `ui/update-public.key` 的 DPAPI 保护私钥。私钥保存在该账户的 `%LOCALAPPDATA%\Matr Studio Signing\`，请妥善保管签名账户与密钥，不要提交私钥或重新初始化已有产品。

```powershell
.\scripts\sign-update.ps1 -Notes '本版更新说明'
```

将 `dist\latest.json` 和对应的 `Matr-Studio-<版本>-x64-setup.exe` 一起提交到独立的 `updates` 分支，推送后执行 [发布包回读测试](design/verification.md)。主分支只提交代码、构建资源与文档。

本版已在 RTX 4080 上通过 SD 1.5 生成、两组可控合成 LoRA 叠加、MiniMax H3 生成与显存释放验证。SDXL 和 Wan 2.1 尚未使用实际权重验证。云端测试使用本机模拟服务，正式部署仍需真实地址和工作区授权。
