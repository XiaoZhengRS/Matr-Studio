# Matr Studio 开发与发布指南

[返回首页](../README.md) · [使用指南](guide.md) · [验证清单](verification.md)

## 准备开发环境

在 Windows x64 上安装 Rust 稳定版 MSVC 工具链、Visual Studio C++ 构建工具和 Windows SDK。运行客户端需要 Microsoft Edge WebView2 Runtime。以下 PowerShell 命令均从仓库根目录执行。

| 操作 | 额外工具 |
| --- | --- |
| 编译、运行 Rust 客户端和默认测试 | 无需 Node.js 或 npm |
| 修改 [界面源码](../src/web/) 后刷新内嵌资源 | 独立原生 `esbuild.exe` |
| 运行可选的前端逻辑测试 | `esbuild.exe` 和支持 `node --test` 的 Node.js |
| 制作 Windows 安装包 | NSIS 3 |
| 比对发布分支 | Git for Windows 及源仓库读取权限 |

Rust 负责原生窗口、CUDA 环境管理、工作流编译、推理进程、作品存储、云端请求与在线升级。系统 WebView2 渲染界面。Cargo 直接嵌入 [ui/](../ui/) 中的资源，包括 React、React Flow、Lucide 和 Manrope。第三方许可见 [ui/licenses/](../ui/licenses/)。

## 本地运行与界面构建

使用仓库内已编译的界面可直接启动。

```powershell
cargo run --release --locked --bin matr-studio
```

修改 `src/web/` 后，先运行 [compile-view.ps1](../scripts/compile-view.ps1)，再重新编译客户端。示例中的 `C:\Tools\esbuild.exe` 请替换为本机路径。若 `esbuild.exe` 已加入 `PATH`，可省略 `-Compiler`。

```powershell
.\scripts\compile-view.ps1 -Compiler 'C:\Tools\esbuild.exe'
```

界面改动需同时提交源文件与生成的 `ui/app.js`、`ui/app.css`。只编辑源文件时，Cargo 仍会嵌入上一次生成的资源。

## 测试与验证

### Rust 检查

```powershell
cargo fmt --check
cargo clippy --release --locked --all-targets --no-deps -- -D warnings
cargo test --release --locked
```

默认测试覆盖模型索引、工作流连线与参数、图像和视频图构造、媒体访问、状态存储、升级签名和云端请求。云端测试使用本机模拟服务，无需真实账户。

### 可选的前端单元测试

[scripts/test-view.ps1](../scripts/test-view.ps1) 会将 [tests/](../tests/) 下的 `*.test.ts` 打包至 `target\view-tests\`，然后调用 `node --test` 检查画布编辑、工作流、模型筛选、作品检索和漫剧分镜等逻辑。该命令不刷新桌面客户端的内嵌资源。

```powershell
.\scripts\test-view.ps1 -Compiler 'C:\Tools\esbuild.exe'
```

### 设备与服务验证

发布前按[验证清单](verification.md)检查界面、首次安装、模型下载、推理、显存释放、升级及卸载。建议使用独立测试账户，避免覆盖日常工作流和模型路径索引。联网下载、实际 GPU 推理和线上发布回读需分别执行。连接真实云端服务时，请核对工作区权限与预算，操作步骤见 [Matr Verse 对接说明](matr-verse.md)。

0.4.0 的 RTX 4080 实机验证覆盖 SD 1.5 生图、两组可控合成 LoRA 叠加、MiniMax H3 生视频及显存释放。该版本的 SDXL 与 Wan 2.1 尚未使用实际权重验证。云端只验证了本机模拟服务，正式部署仍需真实服务地址与工作区授权。

## 构建安装包

准备新版本时，先递增 [Cargo.toml](../Cargo.toml) 中的 `major.minor.patch` 版本号，同步 [Cargo.lock](../Cargo.lock) 并复查改动。确认界面资源已刷新，重新执行检查后再打包。

```powershell
.\scripts\package.ps1
.\scripts\installer.ps1
```

1. [package.ps1](../scripts/package.ps1) 先运行 `cargo test --release --locked`，再构建发布版并将客户端复制为 `dist\Matr Studio.exe`。
2. [installer.ps1](../scripts/installer.ps1) 检查可执行文件与 Cargo 版本一致，收集图标及第三方许可，然后使用 [Studio.nsi](../installer/Studio.nsi) 生成 `dist\Matr-Studio-<版本>-x64-setup.exe`。若未自动找到 NSIS，可用 `-Compiler` 指定 `makensis.exe` 的完整路径，或设置 `MAKENSIS` 环境变量。

## 签署更新清单

仅在持有该产品签名私钥的 Windows 发布账户下执行。私钥受 DPAPI 保护，保存在该账户的 `%LOCALAPPDATA%\Matr Studio Signing\`，必须与 [ui/update-public.key](../ui/update-public.key) 中的公钥匹配。请妥善保管签名账户与密钥，不要提交私钥，也不要为已有产品重新初始化密钥。

```powershell
.\scripts\sign-update.ps1 -Notes '本版更新说明'
```

[sign-update.ps1](../scripts/sign-update.ps1) 调用 [sign_release.rs](../examples/sign_release.rs)，读取对应版本的安装包，生成并验证 `dist\latest.json`。签名失败时停止发布。签名后如需修改安装包，须重新生成清单。

客户端通过 Ed25519 验证清单，并用其中的文件长度和 SHA-256 核对安装包。当前安装程序未使用 Windows Authenticode 证书签名。

## 发布与回读

1. `main` 只提交代码、构建资源和文档。将 `dist\latest.json` 与匹配的 `Matr-Studio-<版本>-x64-setup.exe` 一起提交到独立的 [updates 分支](https://github.com/XiaoZhengRS/Matr-Studio/tree/updates) 根目录。
2. 发布者只需推送到源私仓。GitLab 服务端推送镜像会同步到 [XiaoZhengRS/Matr-Studio](https://github.com/XiaoZhengRS/Matr-Studio)，仅镜像受保护分支，当前为 `main` 和 `updates`，并保留分叉引用。新增受保护分支或标签前请检查公开范围，避免公开私钥、令牌、内部配置和模型文件。
3. 镜像同步可能稍有延迟。用 [verify-sync.ps1](../scripts/verify-sync.ps1) 对比两端的分支提交，示例最多等待 360 秒。

```powershell
.\scripts\verify-sync.ps1 -WaitSeconds 360
```

发布通道与当前源码版本一致后，执行[发布包回读测试](verification.md#云端与升级)。以下命令会联网下载发布包，验证清单签名、版本、文件长度与 SHA-256，不会启动安装程序。

```powershell
cargo test --release --locked --bin matr-studio upgrade::tests::verify_published_release -- --ignored --exact --nocapture
```

另在独立 Windows 测试账户上，从旧版实际执行一次覆盖升级，检查新版本和用户数据。默认公开通道、旧版私仓通道及自定义更新源的设置见[使用指南](guide.md#在线升级)。
