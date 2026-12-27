# Matr Studio 0.4.0 验证清单

以下是复现步骤与预期结果。记录受测版本、显卡、驱动、模型系列和实际输出规格，分别标记通过、失败或缺少条件的项目。请使用独立测试账户或测试环境，避免覆盖日常工作流。

## 首次安装与配套下载

1. 在独立测试用户环境中隐藏系统 Python，确保找不到已配置引擎。打开 **本地推理**，检查安装目录、剩余磁盘、驱动和所选安装包。暂停下载，关闭设置，重新打开并继续。确认安装完成后显示独立 Python、ComfyUI 和 CUDA 版 PyTorch。
2. 在测试目录放入同长度但内容损坏的缓存包，校验失败后应丢弃损坏缓存，不能执行包内程序。模拟无兼容显卡、空间不足、已有路径覆盖、CUDA 启动失败等情况，旧引擎配置应保留。
3. 分别选择 SD 1.5、SDXL、Wan 2.1、MiniMax H3。核对整合与分体模式、组件规格、大小和已安装状态。分别测试两种来源、取消和恢复、无效令牌、复用已下载文件和重启后绑定。SDXL 的两套 CLIP 需配对。受限模型必须有访问权限。
4. 联网检查可运行 `cargo test --release --locked components::tests::public_component_metadata -- --ignored` 和 `cargo test --release --locked provision::tests::resume_from_github -- --ignored`。完整安装测试仅限仓库 `tmp` 内的隔离 `LOCALAPPDATA` 且 `MATR_TEST_INSTALL=1`，会下载约 1.8 GiB 并启动引擎。

## 默认自动化检查

在 Windows x64 仓库根目录运行。修改过界面源码时，先按 [构建说明](../README.md) 刷新内嵌界面资源。

```powershell
cargo fmt --check
cargo clippy --release --locked --all-targets --no-deps -- -D warnings
cargo test --release --locked
```

默认检查覆盖模型索引、工作流端口和参数、图像与视频图构造、媒体访问、状态存储、更新签名和云端请求。云端测试使用本机回环服务，不需要真实账户。真实 GPU 推理和线上发布验证需单独运行。

## 工作台与模型库

| 操作 | 预期结果 |
| --- | --- |
| 分别在 1366×768 和 1680×978 打开默认工作流，按 `F` 适应画布 | 六个节点和七条连线可见，工具栏不遮挡主要控件 |
| 拖动标题并撤销，切换生图和生视频，修改参数后按 `Ctrl+S` 并重启 | 连线跟随节点，两个模式各自保留工作流和参数 |
| 导出 JSON 后用 `Ctrl+O` 打开，尝试连接不匹配的端口 | 节点、模型标识和有效连线可恢复。类型不匹配的连线被拒绝 |
| 导入相同模型两次，扫描其所在目录，在未使用的条目上移除索引 | 同一文件不重复显示，源文件仍保留。模型系列由文件名等信息推断，需核对实际兼容性 |
| 打开作品库，切换分类并收藏作品 | 没有输出时明确显示内置示例。已有本地输出时可按媒体类型和收藏筛选 |

## 在线模型验证

- 通过模型库和左侧入口分别进入，确认可以切换魔搭与 Hugging Face。输入普通关键词搜索，也可输入 `作者/仓库名` 或粘贴对应来源的主页。
- 在独立测试环境，以 `Narsil/tiny-stable-diffusion-torch` 的 `text_encoder/pytorch_model.safetensors` 和 `katuni4ka/tiny-random-ltx-video` 的 `text_encoder/model.safetensors` 测试两边的小文件。检查文件大小、校验结果、类别以及重启后的来源标识。这些小文件仅用于下载测试。
- 选定其他文件后暂停、退出并重启，通过 **定位文件** 继续，关闭面板后检查模型库。重复安装同一版本应复用已校验文件，清除索引应保留磁盘文件。
- 对同一个文件重复下载，确认只保留一条记录。用无效令牌或错误来源的主页测试异常提示，不在日志和工作台状态中保存令牌。

以下可选联网测试会查询两个公开平台，并将两份不足 1 MiB 的测试权重下载到临时目录，分两次读取后核对摘要和文件结构。

```powershell
cargo test --release --locked hubs::tests::public_metadata -- --ignored --exact --nocapture
cargo test --release --locked downloads::tests::public_weights -- --ignored --exact --nocapture
```

## 本地 CUDA 验证

1. 准备 NVIDIA 显卡、驱动、受信任的 ComfyUI 及 CUDA 版 PyTorch。打开 **设置 → 本地推理**，核对显卡、显存、驱动、CUDA 支持上限、Toolkit、PyTorch 和引擎路径。必要时用 **选择目录** 指定安装，点击 **验证 CUDA**。缺少驱动或引擎时应显示原因，不能记录为成功生成。
2. 在 **模型组件** 重新扫描，或从模型库导入兼容的 `.safetensors` 权重。选择 SD 1.5 完整底模，固定正向和负向提示词、种子、采样器、步数及 512×512 分辨率，批次设为 1。先关闭全部 LoRA，点击 **运行**。确认预览由示例变成实际作品，打开输出目录核对 PNG 尺寸。
3. 依次启用兼容的 LoRA A、A+B，强度均为 1。保持其他参数不变，比较三份解码后的图像像素。用开关或移除按钮验证每组独立控制。合成测试权重仅用于确认叠加效果，不能据此评价训练风格。
4. 关闭 **完成后自动释放显存**，运行后检查引擎驻留，点击 **释放显存**。重新打开自动释放，分别验证完成、采样中停止和退出客户端时推理进程结束。可用 `nvidia-smi` 对比整卡占用和进程列表，注意其他应用也会占用显存。
5. 在 **任务记录** 核对成功、取消与失败状态，恢复工作流后检查参数。再到 **作品库** 放大、收藏、另存并重新打开文件。

### 本地视频

在生视频画布选择单个匹配的底模，进入 **设置 → 模型组件** 核对视频模型系列、文本编码器和视频 VAE。确认安装的 ComfyUI 支持相应节点。用短时长、小分辨率验证，再逐步提高规格。

| 系列 | 验证重点 |
| --- | --- |
| MiniMax H3 | 关闭全部 LoRA，保留模板连线。只使用正向提示词，固定 24 fps，输出静音 MP4。宽高向上对齐至 32 的倍数，帧数向上对齐至 `17k + 5`。请求 2 秒时应为 56 帧，约 2.33 秒 |
| Wan 2.1 文生视频 | 用配套权重测试正负向、帧率和多组 LoRA。宽高向上对齐至 16 的倍数，帧数向上对齐至 `4k + 1`。缺少权重时只记录图构造检查结果 |

验证实际视频的解码、播放、暂停、拖动进度条、放大预览与另存。将媒体文件中的帧数和尺寸与画布显示的对齐值比较。单次对齐后最多 3600 帧。

### 可选的设备集成测试

测试会在 GPU 0 上运行受信任的本地环境、更新测试账户的模型路径索引并写出成品。先确保内存与显存足够。详见 [real_tests.rs](../src/real_tests.rs)。

```powershell
# 首次创建两份 SD 1.x 合成权重。目录中已存在同名文件时跳过此命令。
cargo run --release --locked --example lora_fixture -- tmp/lora-samples
cargo test --release --locked --bin matr-studio real_tests::generate_image -- --ignored --exact --nocapture
cargo test --release --locked --bin matr-studio real_tests::generate_video -- --ignored --exact --nocapture
```

图像测试默认查找 `anything-v5-PrtRE.safetensors`，可通过 `MATR_TEST_SD` 指定已索引的 SD 1.x 文件名。视频测试要求源码中列出的 MiniMax H3 三份权重，默认只验证 5 帧、1 步的执行链路。可用 `MATR_TEST_FRAMES` 和 `MATR_TEST_STEPS` 增加帧数和步数。

## 云端与升级

- **免计费检查**　在两种模式打开 **云端算力**，查看请求 JSON，核对 `poster.ad` 和 `promo.video` 的字段，确保没有本地路径、采样参数或 LoRA。保存草稿、关闭和切回本地均不应触发新任务。
- **可选服务联调**　仅在获授权的部署环境和预算内按 [Matr Verse 操作说明](matr-verse.md) 验证提交、断线恢复、分步审核、取消和下载。用服务端记录核对重试复用同一请求编号。不要将密钥、带签名的下载地址或个人提示词写入测试报告。
- **安装与卸载**　在独立 Windows 测试账户安装，验证启动、快捷方式、卸载入口。保存测试工作流和作品后覆盖升级，确认数据保留。卸载后检查主程序与快捷方式移除，模型和创作数据仍在。
- **在线升级**　默认通道通过公开 HTTPS 获取清单，在未安装 Git 且无私仓权限的环境检查。另以 `MATR_UPDATE_FEED=private` 回归有权限的 Git 通道。点击 **设置 → 在线升级 → 检查更新**。同版本不应要求安装，旧版本应显示版本、大小和说明。仅在测试账户确认安装后检查重新启动、版本变化及旧数据。

先用 `.\scripts\verify-sync.ps1 -WaitSeconds 360` 检查私仓和 GitHub 的 `main`、`updates` 是否一致。当发布通道与当前源码版本一致时，可单独下载并校验发布包。以下命令会联网，验证 Ed25519 清单签名、版本、文件长度及 SHA-256，不启动安装程序。

```powershell
cargo test --release --locked --bin matr-studio upgrade::tests::verify_published_release -- --ignored --exact --nocapture
```
