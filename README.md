<div align="center">

<img src="design/matr-studio.png" width="100%" alt="Matr Studio · 海岸边的铅笔分镜逐格变成彩色画面">

# Matr Studio

**在 Windows 上用 AI 写分镜、做配音、剪视频，批量制作多画幅成片。**

<a href="https://raw.githubusercontent.com/XiaoZhengRS/Matr-Studio/updates/Matr-Studio-0.30.0-x64-setup.exe"><img alt="下载 v0.30.0 · Windows x64" src="https://img.shields.io/badge/Windows_x64-v0.30.0-2864ed?style=for-the-badge"></a>
<a href="design/development.md"><img alt="Rust 与 WebView2" src="https://img.shields.io/badge/Rust-WebView2-203456?style=for-the-badge"></a>
<a href="design/guide.md#配置本地推理"><img alt="本地 NVIDIA CUDA" src="https://img.shields.io/badge/NVIDIA-CUDA-527f1d?style=for-the-badge"></a>

[快速开始](#快速开始)　·　[AI 内容生产](#ai-内容生产)　·　[漫剧工作台](#漫剧工作台)　·　[图像与视频](#图像与视频)　·　[使用指南](design/guide.md)　·　[开发与发布](design/development.md)

</div>

Matr Studio 把节点画布、模型库和分镜时间线放在同一个桌面客户端里。用本机显卡生成图片和视频，或直接导入已有素材。为角色选好声音，配上音乐和转场，就能导出带字幕和双声道音轨的 MP4。

> [!IMPORTANT]
> **v0.30.0 正式版 · AI 动作捕捉与角色动画**
>
> 按 **Ctrl+7** 导入视频，或用摄像头驱动角色。可以分别为人物设置 GLB 或 VRM 模型，修正交叉后的换人和滑步，导出同台视频或逐人保存 BVH 和动作 JSON。
>
> 安装目录的「示例角色」提供已绑定及静态 T 字模型。三至四人跟踪为实验功能，严重遮挡后请逐人复核。[动捕与角色使用指南](design/guide.md#ai-动作捕捉与角色动画)
>
> 按 **Ctrl+6** 进入实时演播室，完成本地排练、切换场景和录制。支持 RTMP / RTMPS 推流、断线重连和弱网码率调整。
>
> 从 **云端算力** 登录 Matr Verse 后，可在内容生产中逐镜询价，确认费用后生成画面、视频和配音。请先阅读[工作区与计费说明](design/matr-verse.md#内容生产与费用确认)。
>
> 安装包内置微软 VC++ x64 运行库，首次安装和覆盖升级都会检查并按需安装或修复。若 Windows 请求授权，请确认发布者为 Microsoft Corporation。若提示重启，请重启后再验证 CUDA。
>
> [下载 Windows x64 正式安装包](https://raw.githubusercontent.com/XiaoZhengRS/Matr-Studio/updates/Matr-Studio-0.30.0-x64-setup.exe)　已有用户可在 **设置 → 在线升级** 中点击 **检查更新**。

[![漫剧工作台实机画面。左侧排列三个分镜，中间预览纸船飞向灯塔，右侧调整角色配音、配乐与转场](design/story-workspace.png)](design/story-workspace.png)

<p align="center">
  <strong>《海风来信》</strong>　3 个镜头 · 13 秒 · 1280 × 720 · 24 fps<br>
  <a href="examples/sea-letter.mp4"><strong>▶ 有声 MP4</strong></a>　·　<a href="examples/sea-letter.webm">静音 WebM</a>　·　<a href="examples/sea-letter.matr-story.json">分镜工程</a>　·　<a href="examples/sea-letter.srt">SRT 字幕</a>
</p>

## 快速开始

| 想先做什么 | 从这里开始 |
| --- | --- |
| 试剪一段漫剧 | 按 <kbd>Ctrl</kbd> + <kbd>3</kbd>，在 **工程 → 载入示例 · 海风来信** 打开示例。按空格播放，无需下载模型。 |
| 在本机生成第一张图 | 打开 **推理设置 → 本地推理**，安装独立环境或验证已有 ComfyUI。到 **模型库** 选择 SD 1.5 整合底模，回到 **生图** 修改提示词，按 <kbd>Ctrl</kbd> + <kbd>Enter</kbd>。 |
| 生成一段视频 | 切换到 **生视频**，选择 MiniMax H3 或 Wan 2.1。点击模型节点的 **配套下载**，配齐编码器和 VAE，从短时长、小尺寸开始。 |
| 使用 Matr Verse | 在 **云端算力** 通过浏览器授权工作区，按需使用单次生成、模板、对话与转写。已有创作者 API 可用 **密钥模式**。[接入说明](design/matr-verse.md) |

桌面客户端需要 **Windows x64 和 WebView2 Runtime**。本地生成还需要支持 CUDA 的 NVIDIA 显卡和驱动。独立推理环境首次安装建议预留至少 8 GiB，模型空间另计。[安装与环境配置 →](design/guide.md#配置本地推理)

### AI 内容生产

按 **Ctrl+5**，选择 **三分钟导演示例 → 开始生产**，用内置剧本、分镜插画和 Windows 中文语音制作《月背来信》。全片 30 镜，完成后可接管剪辑，调整画面、配音和字幕。示例无需在线模型或显卡推理。

制作自己的短片时，选择 **AI 编导**，设置全片时长、单镜节奏和角色。展开 **角色与场景** 可保存外观、风格、音色和参考图编号。系统按名称匹配资产，并提示分镜文字中的部分外观冲突。**本机模板** 也可按内置结构拆镜。

进入剪辑工作台，按 **Ctrl+Shift+J** 打开 **对话精修**。每次输入一条中文指令，例如“第 3 个镜头缩短 2 秒”，再输入“再亮一点”。可对比原片、逐步撤回或重做，应用后可按 **Ctrl+Z** 整组撤销。

打开顶部的 **内容生产**，可以选择主题、现成文案、当前分镜、访谈原片或当前剪辑。缺少画面时可以直接选择动态图文，也能从作品库选取素材，或使用已配置的本机生图环境。支持在分镜后和导出前暂停。接管修改后回到同一任务，取回当前工程继续生产。

支持横版、竖版、方形和 4:3 组合导出。成片保存在作品库，可以另存 MP4、SRT、首帧封面或便携工程。自动生产按 24 fps 导出，短边可以选 720、1080 或 2160 像素。交付前请核对内容、字幕和裁切效果。

### 可选离线语音包

**文稿转写、说话人区分和原片精剪** 需要另装 `speech-pack`。使用现成文案、动态图文、Windows 系统配音或现有字幕时无需安装。已有可用语音包可以继续使用。

退出客户端，打开 [语音包安装脚本](scripts/prepare-speech.ps1)，用 **Download raw file** 保存为 `prepare-speech.ps1`。在保存脚本的目录打开 PowerShell，确认脚本来源和内容后运行以下命令。如果客户端安装在其他目录，请将第一行改成实际安装目录。

```powershell
$client = Join-Path $env:LOCALAPPDATA 'Programs\Matr Studio'
.\prepare-speech.ps1 -ClientDirectory $client -CacheDirectory "$env:LOCALAPPDATA\Matr Studio\speech-downloads"
```

脚本从 Python、PyPI 和 sherpa-onnx 发布页获取指定版本的组件并校验 SHA-256，在客户端旁建立独立目录，不修改系统 Python。安装完成后重开客户端，按 `Ctrl+4`，进入 **工具 → 文稿剪辑 → 离线转写**。语音识别在本机完成。使用 AI 原片精剪时，剪辑要求、素材信息和转写文字会发给配置的语言模型。

## 漫剧工作台

### 从三行剧本开始

选择 **工程 → 新建漫剧**，点击 **剧本拆镜**，把下面三行粘进去。每行一个镜头，依次填写画面、说话人、台词和秒数。只写画面也可以，默认每镜 4 秒。

```text
远景，潮水把一封旧信推上沙滩 | 阿澄 | 海风送来了十年前的信。 | 4
近景，穿红色防风衣的阿澄回头 | 小时候的阿澄 | 长大以后，你还会回来看海吗？ | 5
背影，一只白纸船飞向远处的灯塔 | 阿澄 | 我把“会呀”折成了一只纸船。 | 4
```

1. **定画风。** 在「全剧设定」写下角色特征和统一画风，选横屏、竖屏或方形。每个镜头会沿用这两段提示词。
2. **配画面。** 从作品库选一张图片或一段视频，也可导入 PNG、JPEG、WebP、WebM 和 MP4。导入会在作品库中保留副本。
3. **重做一镜。** 点击「送到生图」或「送到生视频」。画布会更新正向提示词、尺寸和视频时长，保留原有模型与采样设置。核对后手动运行，完成时可将首件作品送回当前分镜。
4. **对节奏。** 拖动左侧分镜调整顺序，用方向键切换镜头，空格播放或暂停。每镜可设 1 至 120 秒，一部工程最多 120 镜。

试试在《海风来信》里按 `Ctrl+F`，输入 `阿澄 还会`，按回车就能跳到第二镜。按 `Ctrl+K` 可直接复制分镜、换素材或导出。[漫剧操作与工程迁移 →](design/guide.md#漫剧工作台)

### 让角色开口说话

打开右侧 **声音与转场**，选中第二镜，点击 **试听台词**。示例中的成年阿澄和小时候的阿澄分别使用两种 Windows 中文音色，钢琴与弦乐在对白时自动降低音量。

- **角色配音**　同名角色共享音色与语速。可以改用自己的录音，试听后按配音长度一键延长镜头。离线合成使用本机已安装的 Windows 语音包。
- **背景音乐**　选用内置原创配乐，或导入 WAV、MP3、M4A、OGG、FLAC。配乐支持循环和对白避让。按 `M` 只切换预览静音。
- **镜头衔接**　直切、叠化、淡黑、擦除和推入可逐镜设置，也可统一应用。图片比例不合时，可在「镜头编辑」勾选虚化填边。

按 `Ctrl+Shift+E` 导出有声 MP4。视频素材本身的声音不参与混音。编码使用 WebView2 的 WebCodecs，无需另装 FFmpeg。两种视频格式均支持横屏 1280 × 720、竖屏 720 × 1280 和方形 960 × 960，单文件上限 2 GiB。

| 导出 | 用途 |
| --- | --- |
| **有声 MP4** | 逐帧合成 H.264 画面、转场和字幕，混入配音与背景音乐，输出 48 kHz AAC 双声道。需有可用的音轨。 |
| **静音 WebM** | 按实际时长录制画面、转场和字幕。请保持窗口可见。 |
| **SRT 字幕** | 按镜头起止时间生成 UTF-8 字幕。无台词的镜头保留时长，方便后期配音。 |
| **漫剧工程** | 保存为 `.matr-story.json`，包含分镜、音色、混音、转场设置及素材引用。迁移到另一台电脑时，请一并带上图片、视频与音频文件。 |

## 图像与视频

| 生图画布 | 生视频画布 |
| :---: | :---: |
| [![生图画布与尺寸预设](design/image-workspace.png)](design/image-workspace.png) | [![生视频画布与实际输出帧数](design/video-workspace.png)](design/video-workspace.png) |
| SD 1.x · SDXL · PNG | MiniMax H3 · Wan 2.1 · 静音 MP4 |

- **画布编辑**　拖入节点，连接同色端口。框选后复制会保留内部连线，生图和生视频各自保留撤销记录。标为「仅预览」的节点可以编排草稿。
- **提示词助手**　保存常用选区或全文，在另一段提示词里按光标位置插入。正向、负向片段分开管理。
- **模型库**　从本地索引、魔搭 ModelScope 或 Hugging Face 选择权重，按系列、格式、收藏与大小筛选排序。仅加载 `.safetensors` 进行推理。
- **作品库**　用提示词、模型名或文件名找回成品。按 <kbd>1</kbd> 查看原图细节，从仍有关联记录的作品恢复生成参数。

<details>
<summary><strong>查看模型库和本地推理限制</strong></summary>

![模型库实机画面，含收藏、系列和格式筛选](design/models.png)

| 系列 | 配套与限制 |
| --- | --- |
| SD 1.x / SDXL | 支持整合底模与分体 UNet、批次和多组 LoRA。分体模型需要 VAE 和 CLIP-L，SDXL 还需要 CLIP-G。 |
| MiniMax H3 | Qwen3-VL 文本编码器与 H3 视频 VAE，固定 24 fps，仅正向提示词，不支持 LoRA。 |
| Wan 2.1 | UMT5 与 Wan VAE，支持正负向提示词和多组 LoRA。 |

视频节点显示按模型要求对齐后的尺寸、帧数和时长。实际推理能力取决于模型、驱动与可用内存。详见[推理支持范围](design/guide.md#本地推理支持范围)和[验证清单](design/verification.md)。

</details>

## 常用快捷键

| 操作 | 快捷键 | 操作 | 快捷键 |
| --- | --- | --- | --- |
| 生图 / 生视频 / 漫剧 | `Ctrl+1 / 2 / 3` | 当前工作台的快捷操作 | `Ctrl+K` |
| 搜索节点库 / 定位节点或分镜 | `/` / `Ctrl+F` | 适应画布 / 聚焦选中 | `F` / `Shift+F` |
| 复制 / 粘贴节点 | `Ctrl+C / V` | 创建节点或分镜副本 | `Ctrl+D` |
| 保存 / 打开工程 | `Ctrl+S / O` | 撤销 / 重做 | `Ctrl+Z / Y` |
| 运行画布 / 应用提示词编辑 | `Ctrl+Enter` | 切换分镜 / 播放 | `← →` / `空格` |

输入框保留文本编辑快捷键。运行中再次按 `Ctrl+Enter` 不会停止本地任务。[查看完整操作指南 →](design/guide.md#画布与快捷键)

## 从源码运行

公开源码早于 v0.30.0。体验本版的 Matr Verse、内容生产、文稿剪辑和多机位导播，请使用页首的正式安装包。

准备 Windows x64、稳定版 Rust MSVC 工具链、Visual Studio C++ 构建工具、Windows SDK 和 WebView2 Runtime。在仓库根目录执行以下命令。

```powershell
cargo run --release --locked --bin matr-studio
```

Cargo 直接嵌入仓库中的 `ui/` 资源。构建客户端无需 Node.js 或 npm。修改 `src/web/` 后需要用独立的 esbuild 刷新界面资源。[前端测试、打包与签名 →](design/development.md)

> [!NOTE]
> 默认数据目录为 `%LOCALAPPDATA%\Matr Studio`。工作流、漫剧草稿与提示词以明文存储，分享工程前请检查内容。[数据与迁移](design/guide.md#保存迁移与隐私) · [第三方许可](ui/licenses/) · [插画生成说明](design/readme-prompt.md)
