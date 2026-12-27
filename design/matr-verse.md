# Matr Studio 与 Matr Verse 的云端创作设计

根据 [matr-verse](https://code.matrcloud.com/matrix-cloud-create/matr-verse.git) 的 `main` 分支提交 `ff9dcc5f` 核对。以下是正式接入方案。原型未连接业务服务，部署地址、可用模板和实际计费均以目标环境为准。

## 在工作台切换算力

**本地**保留节点位置、底模、LoRA 叠加和采样设置。选择 **Matr Verse 云端** 后单独编辑云模板。可以把正向提示词带入需求草稿，由用户确认。切回本地时恢复原值。切换时不发送文件、提示词或凭据。

创作者 API 以平台已发布的场景模板为单位。当前公开接口未见整张自定义节点图执行、GPU 实例租赁或本地模型与 LoRA 权重上传。云端面板应明确这些本地参数不会生效。若要公用同一张图和 LoRA，需要服务端另行提供兼容的执行接口、模型目录及权重使用权限。网页画布的 `/v1/boards/{id}/ops` 拒绝 API 密钥。

| 云模板示例 | 需求与可调字段 | 注意事项 |
| --- | --- | --- |
| AI 广告海报 `poster.ad` | 必填 `brief`，可选 `style`、`size`、`n` | 1080×1920、1080×1080 或 1200×628，可生成 1–4 张候选底图 |
| AI 宣传视频 `promo.video` | 必填 `brief`，可选 `style`、`size`、`duration`、`animate` | 竖版或横版 1080p，10–120 秒，默认 30 秒。默认使用静帧运镜，开启逐镜动态化会增加预算 |

这些是多步骤场景，和本地直接文生图、文生视频的输出不同。用 `GET /v1/workflows` 返回的 `name`、`inputs`、`locked`、`steps` 和预算字段生成表单。仅提交该模板接受的字段。若需原始图像或视频直出，先与服务端确认已发布对应模板。

## 从连接到下载

1. **连接**　填写实际创作者 API 根地址，代码仓库地址仅用于取源码。正式客户端从系统凭据库读取开发者 API 密钥，使用 `Authorization: Bearer <token>`。不写进工作流、日志或浏览器存储。用 `GET /v1/me` 和 `GET /v1/workspaces` 验证身份。密钥绑定单一工作区，只有用户访问令牌可用 `X-Workspace-Id` 切换工作区。
2. **检查资源**　`GET /v1/plan` 查询套餐和并发权益，`GET /v1/models` 查看模型能力、单价和可用状态。目录并不保证某个模板允许选模。用 `GET /v1/billing/account` 显示可用漫点、已冻结漫点和当日剩余限额。上传参考素材前须取得用户确认，使用 `POST /v1/assets` 并等待审核放行。
3. **确认运行**　展示将发送的字段、素材和预计冻结漫点，提示执行中可能追加冻结，最终按实际消耗结算。用户确认后请求 `POST /v1/workflows/{name}/runs`，发送 `inputs` 和 `mode`（`step` 分步确认或 `auto` 自动），按需指定 `tier`。每次新任务生成唯一 `Idempotency-Key`，超时重试复用原键。保存响应里的运行 ID。
4. **跟踪**　`GET /v1/events` 的 `run.updated` 可触发详情刷新，也可轮询 `GET /v1/runs/{id}`。展示排队、运行、待确认、成功、失败、打回或取消。遇到 `waiting_review`，展示等待节点和截止时间，经用户决定后向 `POST /v1/runs/{id}/gate` 发送 `node` 与 `approved`。主动取消用 `POST /v1/runs/{id}/cancel`。
5. **交付**　依据 `outputs` 展示结果、`cost_credits` 显示实际消耗。下载时通过 `POST /v1/runs/{id}/download` 换取地址，使用 SDK 的 `fetchFile`。保留平台的实名、审核及导出标识流程。

错误提示区分未登录、权限或套餐不足、余额不足（402）、启动冲突（409）、每日限额与频率限制（均为 429，按错误码区分）。状态不明时先恢复已有任务，避免重复付费。

## 仓库核对位置

- `api/openapi/openapi.yaml`、`sdk/ts/src/index.ts`、`sdk/ts/src/types.ts` 定义公开契约及客户端类型。
- `internal/creatorapi/{server,runs,models,eventhub,boards}.go` 包含权限、任务入口、模型目录和事件实现。
- `internal/workflow/templates/ad.poster.json` 和 `promo.video.json` 定义示例模板。海报文件名与接口名的单词顺序不同。
