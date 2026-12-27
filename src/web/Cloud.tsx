import { native, notify, read, report, write } from './native'
import {
  useState, useEffect, useRef, Braces, ChevronDown, Clapperboard, Cloud, Download, FolderOpen,
  Image, Info, Monitor, Play, RotateCcw, LockKeyhole, Save, Check,
} from './vendor'
import { Modal, Switch } from './ui'
import type { Mode } from './workflows'
import './cloud.css'

export type CloudDraft = {
  mode: Mode
  template: 'poster.ad' | 'promo.video'
  brief: string
  style: string
  size: string
  n: number
  duration: number
  animate: boolean
  review: 'step' | 'auto'
}
type Result = { runId: string; status: 'done' | 'failed' | 'canceled'; files: string[]; error?: string }
type CloudProps = {
  mode: Mode
  prompt: string
  value?: CloudDraft
  onSave: (draft: CloudDraft) => void
  onResult: (draft: CloudDraft, result: Result) => void
  onLocal: () => void
  onClose: () => void
}
type Template = {
  name: string
  locked?: boolean
  min_plan?: string
  budget?: number
  meta?: { cost_hint?: string }
  steps?: { id: string; title: string }[]
}
type Session = {
  connected: boolean
  base: string
  me?: { user?: { id?: string; nickname?: string; default_workspace_id?: string }; workspaces?: { id: string; name: string }[] }
  account?: { available?: number; daily_cap?: { remaining?: number } }
  workflows?: { items: Template[]; async?: boolean }
}
type Run = {
  id: string
  status: string
  workspace_id?: string
  workflow?: string
  cost_credits?: number
  error?: string
  order?: string[]
  nodes?: Record<string, { status: string; output?: unknown; deadline?: string }>
  waitingNode?: string
  downloads?: number
  downloadable?: boolean
}
type Active = {
  draft: CloudDraft
  base: string
  user: string
  workspace?: string
  requestId: string
  runId?: string
  files: Record<number, string>
  reported?: boolean
}
type Sessions = Partial<Record<Mode, Active>>
type Confirm = 'submit' | 'cancel' | 'approve' | 'reject' | 'forget'
const templates = {
  image: { name: 'poster.ad', title: 'AI 广告海报', icon: Image, sizes: ['1080x1920', '1080x1080', '1200x628'] },
  video: { name: 'promo.video', title: 'AI 宣传视频', icon: Clapperboard, sizes: ['1920x1080', '1080x1920'] },
} as const
const labels: Record<string, string> = {
  queued: '排队中', running: '生成中', waiting_review: '等待平台审核', succeeded: '已完成',
  failed: '生成失败', rejected: '已打回', canceled: '已取消',
}
const confirmLabels: Record<Confirm, string> = {
  submit: '确认提交并计费', cancel: '确认取消任务', approve: '确认继续并计费',
  reject: '确认打回', forget: '停止跟踪',
}
function resultStatus(status?: string): Result['status'] | undefined {
  if (status === 'succeeded') return 'done'
  if (status === 'failed' || status === 'rejected') return 'failed'
  if (status === 'canceled') return 'canceled'
}
function cloud<T>(op: string, fields: Record<string, unknown> = {}) {
  return native<T>('cloud', { op, ...fields })
}
function number(n?: number) {
  return typeof n === 'number' ? n.toLocaleString('zh-CN') : '—'
}
function requestId() {
  return 'studio-' + Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('')
}
function loadActive(mode: Mode) {
  const active = read<Sessions>('verseActive', {})[mode]
  return active?.draft?.mode === mode && active?.requestId ? active : undefined
}

export function CloudDialog({ mode, prompt, value, onSave, onResult, onLocal, onClose }: CloudProps) {
  const { name, title, sizes, icon: Icon } = templates[mode]
  const video = mode === 'video'
  const [active, setActive] = useState<Active | undefined>(() => loadActive(mode))
  const [draft, setDraft] = useState<CloudDraft>(() => active?.draft ?? (value?.mode === mode ? value : {
    mode, template: name, brief: prompt, style: '', size: sizes[0],
    n: 1, duration: 30, animate: false, review: 'step',
  }))
  const [session, setSession] = useState<Session>()
  const [base, setBase] = useState(active?.base ?? '')
  const [run, setRun] = useState<Run>()
  const [busy, setBusy] = useState('')
  const [question, ask] = useState<Confirm>()
  const [expanded, expand] = useState(false)
  const [preview, showPreview] = useState('')
  const [error, setError] = useState('')
  const [pollError, setPollError] = useState('')
  const [picked, setPicked] = useState('')
  const secret = useRef<HTMLInputElement>(null)
  const pane = useRef<HTMLDivElement>(null)
  const lock = useRef(false)
  const connected = !!session?.connected
  const user = session?.me?.user
  const spaces = session?.me?.workspaces ?? []
  const space = spaces.length === 1 ? spaces[0] : spaces.find(s => s.id === user?.default_workspace_id)
  const template = session?.workflows?.items?.find((t: Template) => t.name === name)
  const available = session?.account?.available
  const remaining = session?.account?.daily_cap?.remaining
  const matches = connected && (!active || (
    active.base === session?.base && active.user === user?.id &&
    (!active.workspace || active.workspace === space?.id)
  ))
  const durationOK = !video || (Number.isInteger(draft.duration) && draft.duration >= 10 && draft.duration <= 120)
  const terminal = resultStatus(run?.status)
  const waiting = run?.waitingNode
  const steps = run?.order ?? []
  const blocked = !connected ? '' : !user?.id ? '无法确认当前云端账户，请重新连接。'
    : !matches ? '该任务属于其他服务或工作区，请断开并连接原账户。'
    : active?.runId ? ''
    : !space ? '无法确认工作区，请使用绑定单个工作区的 API 密钥。'
    : !template ? '当前工作区未开放此模板。'
    : template.locked ? '此模板需要升级套餐' + (template.min_plan ? '至 ' + template.min_plan : '') + '。'
    : session?.workflows?.async === false ? '云端任务引擎暂不可用。'
    : ''
  const valid = matches && !blocked && durationOK && draft.brief.trim() && preview && !busy
  const outline = (id: string) => template?.steps?.find(s => s.id === id)?.title || id
  const files = Object.values(active?.files ?? {})
  const downloads = run?.downloads ?? (run?.downloadable ? 1 : 0)

  useEffect(() => {
    let live = true
    cloud<Session>('status').then(s => {
      if (!live) return
      setSession(s)
      if (s.connected || !active?.base) setBase(s.base || '')
    }).catch(e => { if (live) { setSession({ connected: false, base: '' }); setError(e.message) } })
    return () => { live = false }
  }, [])

  useEffect(() => {
    let live = true
    showPreview('')
    native<{ method: string; path: string; body: unknown }>('previewVerse', draft)
      .then(r => { if (live) showPreview(r.method + ' ' + r.path + '\n' + JSON.stringify(r.body, null, 2)) })
      .catch(e => { if (live && draft.brief.trim() && durationOK) setError(e.message) })
    return () => { live = false }
  }, [draft])

  function patch(change: Partial<CloudDraft>) {
    setError('')
    setDraft(prev => ({ ...prev, ...change }))
  }
  function confirm(action?: Confirm) {
    setError('')
    ask(action)
    pane.current?.scrollTo(0, 0)
  }
  function close(local = false) {
    if (lock.current) { notify('请等待当前操作完成'); return }
    if (local) onLocal()
    else onClose()
  }
  async function execute(label: string, action: () => Promise<void>) {
    if (lock.current) return
    lock.current = true
    setBusy(label)
    setError('')
    try { await action() }
    catch (e) {
      setError((e as Error).message)
      pane.current?.scrollTo(0, 0)
    } finally {
      lock.current = false
      setBusy('')
    }
  }
  function sessionAction(action: 'connect' | 'refresh' | 'disconnect') {
    execute(action === 'disconnect' ? '正在断开' : '正在连接', async () => {
      const token = secret.current?.value.trim() || ''
      if (secret.current) secret.current.value = ''
      const next = action === 'disconnect'
        ? await cloud<Session>('disconnect')
        : await cloud<Session>('connect', { base: base.trim(), token })
      setSession(next)
      if (next.base && next.connected) setBase(next.base)
      if (!next.connected) setRun(undefined)
      setPollError('')
      ask(undefined)
    })
  }
  async function remember(item?: Active) {
    setActive(item)
    return write('verseActive', { ...read<Sessions>('verseActive', {}), [mode]: item })
  }
  function accept(previous: Active, current: Run) {
    if (!current.id || (previous.runId && current.id !== previous.runId)
      || (current.workflow && current.workflow !== name)
      || (previous.workspace && current.workspace_id && previous.workspace !== current.workspace_id)) {
      throw new Error('任务编号、模板或工作区不匹配，请核对连接。')
    }
    const status = resultStatus(current.status)
    setRun(current)
    setPollError('')
    if (!previous.runId || (status && !previous.reported)) {
      const item = { ...previous, runId: current.id, workspace: current.workspace_id || previous.workspace, reported: !!status }
      void remember(item).then(saved => {
        if (!saved) notify('任务状态未能保存到本机，请记下任务编号 ' + current.id)
      })
      if (status) onResult(item.draft, {
        runId: current.id, status, files: Object.values(item.files),
        error: current.error || (current.status === 'rejected' ? '任务已打回' : undefined),
      })
    }
  }
  // Only read the status of an existing run. Closing the dialog stops polling
  // without touching the remote job. Never replay a chargeable POST on mount.
  useEffect(() => {
    if (!matches || !active?.runId || terminal || busy || question) return
    let live = true
    let timer: number
    const tick = async () => {
      try {
        const next = await cloud<Run>('poll', { runId: active.runId })
        if (!live || lock.current) return
        accept(active, next)
        if (!resultStatus(next.status)) timer = window.setTimeout(tick, next.waitingNode ? 8000 : 3500)
      } catch (e) {
        if (!live) return
        setPollError((e as Error).message)
        timer = window.setTimeout(tick, 15000)
      }
    }
    void tick()
    return () => { live = false; clearTimeout(timer) }
  }, [matches, active?.runId, terminal, busy, question])

  function perform(action: Confirm) {
    if (action === 'forget') {
      void remember(undefined)
      setRun(undefined)
      setPollError('')
      confirm()
      return
    }
    if (!matches) return
    execute(action === 'submit' ? '正在提交' : '正在处理', async () => {
      if (action === 'submit') {
        if (!valid || active?.runId || !user?.id || !session) return
        const task = active ?? {
          draft, base: session.base, user: user.id, workspace: space?.id, requestId: requestId(), files: {},
        }
        onSave(draft)
        // Keep the idempotency key before the first request, including in the
        // ambiguous case where a timeout happens after the server accepted it.
        if (!await remember(task)) {
          setActive(active)
          throw new Error('无法在本机保存任务编号，尚未提交。')
        }
        ask(undefined)
        const current = await cloud<Run>('submit', {
          draft: task.draft, requestId: task.requestId, confirmed: true,
        })
        accept(task, current)
      } else if (active?.runId && run && !terminal) {
        const runId = active.runId
        ask(undefined)
        setRun(undefined)
        if (action === 'cancel') await cloud('cancel', { runId })
        else if (waiting) await cloud('gate', { runId, node: waiting, approved: action === 'approve' })
        // Clearing busy restarts polling immediately, even on a lost response.
      }
    })
  }
  function download(index: number) {
    if (!active?.runId || !matches || terminal !== 'done') return
    const runId = active.runId
    execute('正在下载', async () => {
      const media = await cloud<{ file?: string; saved?: boolean }>('download', { runId, index })
      if (!media.file) {
        if (media.saved) notify('作品已另存')
        return
      }
      const next = { ...active, files: { ...active.files, [index]: media.file } }
      await remember(next)
      setPicked(media.file)
      onResult(draft, { runId, status: 'done', files: Object.values(next.files) })
    })
  }

  const waitData = waiting && run?.nodes?.[waiting]
  const account = !session ? <div className="verse-muted">正在读取连接状态…</div> : connected ?
    <div className="verse-account">
      <div className="verse-row">
        <span className="verse-online">已连接</span>
        <strong>{user?.nickname || user?.id || 'Matr Verse'}{space?.name && ' · ' + space.name}</strong>
        {!question && <><button className="verse-link push" disabled={!!busy} onClick={() => sessionAction('refresh')}>刷新余额</button>
          <button className="verse-link" disabled={!!busy} onClick={() => sessionAction('disconnect')}>断开</button></>}
      </div>
      <div className="verse-row">
        <span className="verse-origin" title={session.base}>{session.base}</span>
        <span className="push">可用 <b>{number(available)}</b> 漫点</span>
        {remaining != null && remaining >= 0 && <span>今日剩余 {number(remaining)}</span>}
      </div>
    </div> :
    <div className="verse-account">
      <div className="verse-row"><LockKeyhole size={15}/><b>连接创作者 API</b><span className="push">未连接</span></div>
      <div className="verse-signin">
        <input aria-label="Matr Verse API 根地址" type="url" placeholder="https://你的服务地址" spellCheck={false}
          autoComplete="off" value={base} disabled={!!busy} onChange={e => {
            setBase(e.target.value)
            if (secret.current) secret.current.value = ''
          }}/>
        <input ref={secret} type="password" aria-label="工作区 API 密钥" disabled={!!busy}
          placeholder="工作区 API 密钥" spellCheck={false} autoComplete="new-password"/>
        <button className="btn" disabled={!base.trim() || !!busy} onClick={() => sessionAction('connect')}>连接</button>
      </div>
      <span>仅填写可信服务的 API 根地址。密钥仅用于当前会话，已配置环境变量时可留空。</span>
    </div>

  return <Modal title="Matr Verse 云端算力" icon={Cloud} width={624} close={() => close()}>
    <div ref={pane} className="modal-body verse-body">
      {account}
      {(error || blocked || pollError) && <div role="alert" className="verse-alert">
        {error || blocked || (pollError + ' 将在 15 秒后重试。')}
      </div>}
      <div className="verse-template">
        <Icon size={20}/><strong>{title}</strong><code>{name}</code>
        {active && <span className="push" role="status">{!active.runId ? busy || '待核实' :
          !matches ? '等待连接' : waiting ? '待你确认' : run ? labels[run.status] || run.status : '正在查询'}</span>}
        {!active && <span className="push">云端模板</span>}
      </div>

      {!active && !question && <>
        <div className="verse-brief">
          <div>
            <label htmlFor="verse-brief">创作需求</label>
            <button onClick={() => patch({ brief: prompt })} disabled={!prompt || draft.brief === prompt}>
              <RotateCcw size={13}/> 同步正向提示词
            </button>
          </div>
          <textarea id="verse-brief" required value={draft.brief} placeholder="描述画面、主体与想要传达的内容"
            onChange={e => patch({ brief: e.target.value })} />
        </div>
        <div className="verse-grid">
          <label>视觉风格
            <input value={draft.style} placeholder="使用模板默认风格" onChange={e => patch({ style: e.target.value })}/>
          </label>
          <label>输出尺寸
            <select value={draft.size} onChange={e => patch({ size: e.target.value })}>
              {sizes.map(size => <option key={size} value={size}>{size.replace('x', ' × ')}</option>)}
            </select>
          </label>
          {video ? <label>时长（10–120 秒）
            <input type="number" min="10" max="120" step="1" required aria-invalid={!durationOK}
              value={draft.duration || ''} onChange={e => patch({ duration: Number(e.target.value) })}/>
          </label> : <label>候选底图
            <select value={draft.n} onChange={e => patch({ n: Number(e.target.value) })}>
              {[1, 2, 3, 4].map(n => <option key={n} value={n}>{n} 张</option>)}
            </select>
          </label>}
          <label>确认方式
            <select value={draft.review} onChange={e => patch({ review: e.target.value === 'auto' ? 'auto' : 'step' })}>
              <option value="step">分步确认</option>
              <option value="auto">自动执行</option>
            </select>
          </label>
        </div>
        {video && <div className="verse-motion">
          <Switch label="逐镜动态化" value={draft.animate} set={animate => patch({ animate })}/>
          逐镜动态化
          <span>{draft.animate ? '生成动态镜头会增加云端预算' : '默认使用静帧运镜'}</span>
        </div>}
      </>}

      {(active || question) && <div className="verse-summary">
        {active?.runId && <div className="verse-row">
          任务编号 <code>{active.runId}</code>
          {typeof run?.cost_credits === 'number' && <span className="push">已用 {number(run.cost_credits)} 漫点</span>}
        </div>}
        <div className="verse-row">
          <b>{draft.size.replace('x', ' × ')}</b>
          <span>{video ? draft.duration + ' 秒 · ' + (draft.animate ? '逐镜动态化' : '静帧运镜') : draft.n + ' 张候选底图'}</span>
          <span>{draft.review === 'step' ? '分步确认' : '自动执行'}</span>
        </div>
        {question === 'submit' && <div className="verse-text">{draft.brief}{draft.style && <p>视觉风格　{draft.style}</p>}</div>}
      </div>}

      {active && !active.runId && !question && !busy && <div className="verse-notice">
        尚未收到任务编号。请先在平台核实记录，重试会沿用同一请求编号，避免重复计费。
        <code>{active.requestId}</code>
      </div>}
      {question && <div className="verse-notice" role="alert">
        {question === 'submit' && <>将把下方请求发送到 <b>{session?.base}</b>。平台会冻结漫点，生成中可能追加冻结，实际消耗按平台结算。</>}
        {question === 'approve' && '确认后将继续云端生成，后续步骤可能产生额外费用。'}
        {question === 'cancel' && '取消请求将发送到云端，已产生的费用可能仍需支付。'}
        {question === 'reject' && '打回后该任务可能终止，已产生的费用可能仍需支付。'}
        {question === 'forget' && '仅移除本机跟踪记录，云端任务仍可能运行并产生费用。请先保存任务编号或请求编号，重新提交可能重复计费。'}
      </div>}
      {run && <>
        {run.error && <div className="verse-alert">{run.error}</div>}
        {steps.length > 0 && <div className="verse-steps">
          {steps.map(id => <span key={id} className={run.nodes?.[id]?.status}>
            {run.nodes?.[id]?.status === 'succeeded' && <Check size={12}/>}{outline(id)}
          </span>)}
        </div>}
        {waiting && !terminal && <div className="verse-details">
          <strong>请确认 · {outline(waiting)}</strong>
          {waitData?.deadline && <p>截止时间　{new Date(waitData.deadline).toLocaleString('zh-CN')}</p>}
          <pre>{JSON.stringify(Object.fromEntries(steps.filter(k => run.nodes?.[k]?.output != null)
            .map(k => [outline(k), run.nodes?.[k]?.output])), null, 2)}</pre>
          {!question && <div className="verse-row verse-review">
            <button className="btn" disabled={!!busy} onClick={() => confirm('reject')}>打回</button>
            <button className="btn primary" disabled={!!busy} onClick={() => confirm('approve')}>通过并继续</button>
          </div>}
        </div>}
        {terminal === 'done' && <div className="verse-files">
          {!downloads && <span className="verse-muted">目前没有可下载的文件，请在平台查看审核与导出权限。</span>}
          {Array.from({ length: downloads }, (_, i) => {
            const file = active?.files[i]
            return <div className="verse-row" key={i}>
              <span>{file || '云端作品 ' + (i + 1)}</span>
              {file && <button className="verse-link push" onClick={() => setPicked(file)}>预览</button>}
              <button className={file ? 'verse-link' : 'btn push'} disabled={!!busy} onClick={() => download(i)}>
                <Download size={14}/> {file ? '重新下载' : '下载作品'}
              </button>
            </div>
          })}
          {picked && (/\.(webm|mp4|mov)$/i.test(picked)
            ? <video controls src={'/outputs/' + encodeURIComponent(picked)}/>
            : <img alt="已下载的云端作品" src={'/outputs/' + encodeURIComponent(picked)}/>)}
          {files.length > 0 && <button className="verse-link" onClick={() => native('openOutputs').catch(report)}>
            <FolderOpen size={15}/> 打开输出目录
          </button>}
        </div>}
      </>}

      {!active?.runId && template && <div className="verse-cost">
        {typeof template.budget === 'number' && <div>模板基础预算　{number(template.budget)} 漫点（实际冻结额随参数调整）</div>}
        {template.meta?.cost_hint && <div>平台费用参考　{template.meta.cost_hint}</div>}
      </div>}
      {!question && <div className="verse-note">
        <Info size={15}/><div>
          {active ? '关闭窗口不会取消云端任务。重新打开此面板可查看最新状态。' : '云模板不使用本地底模、LoRA 和采样参数。保存草稿不会提交任务。'}
        </div>
      </div>}
      <div className="verse-details">
        {question !== 'submit' && <button className="verse-toggle" aria-expanded={expanded} onClick={() => expand(!expanded)}>
          <Braces size={15}/> 查看请求 JSON <ChevronDown size={14}/>
        </button>}
        {(expanded || question === 'submit') && <pre>{preview || '请先填写创作需求及有效参数。'}</pre>}
      </div>
      {active && !terminal && !question && (!active.runId || !matches || pollError) &&
        <button className="verse-link" disabled={!!busy} onClick={() => confirm('forget')}>停止跟踪此任务</button>}
    </div>
    <div className="modal-foot verse-actions">
      {question ? <>
        <button className="btn primary" disabled={!!busy || (question === 'submit' && !valid)} onClick={() => perform(question)}>
          {busy || confirmLabels[question]}
        </button>
        <button className="btn push" disabled={!!busy} onClick={() => confirm()}>返回</button>
      </> : <>
        <button className="btn" disabled={!!busy} onClick={() => close(true)}><Monitor size={15}/>切回本地</button>
        {busy ? <span className="verse-muted push">{busy}…</span> : active?.runId ? <>
          {terminal ? <button className="btn push" onClick={() => {
            void remember(undefined)
            setRun(undefined)
            setPicked('')
            setError('')
          }}>新建任务</button> :
            <button className="btn push" disabled={!matches || !run} onClick={() => confirm('cancel')}>取消云端任务</button>}
          <button className="btn primary" onClick={() => close()}>关闭</button>
        </> : <>
          {!active && <button className="btn push" disabled={!durationOK} onClick={() => {
            onSave(draft)
            notify('已选择云端算力，草稿已保留在本机')
          }}><Save size={15}/>保存草稿</button>}
          <button className={'btn primary' + (active ? ' push' : '')} disabled={!valid} onClick={() => confirm('submit')}>
            <Play size={14} fill="currentColor"/>{active ? '核对并重试' : '核对云端任务'}
          </button>
        </>}
      </>}
    </div>
  </Modal>
}
