import { native } from './native'
import { useState, useEffect } from './vendor'
import { Braces, ChevronDown, Clapperboard, Cloud, Image, Info, Monitor, Play, RotateCcw } from './vendor'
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

type CloudProps = {
  mode: Mode
  prompt: string
  value?: CloudDraft
  onSave: (draft: CloudDraft) => void
  onRun: (draft: CloudDraft) => void
  onLocal: () => void
  onClose: () => void
}

const templates = {
  image: {
    name: 'poster.ad', title: 'AI 广告海报', icon: Image,
    sizes: ['1080x1920', '1080x1080', '1200x628'],
  },
  video: {
    name: 'promo.video', title: 'AI 宣传视频', icon: Clapperboard,
    sizes: ['1920x1080', '1080x1920'],
  },
} as const

export function CloudDialog({ mode, prompt, value, onSave, onRun, onLocal, onClose }: CloudProps) {
  const { name, title, sizes, icon: Icon } = templates[mode]
  const video = mode === 'video'
  const [draft, setDraft] = useState<CloudDraft>(() => value?.mode === mode ? value : {
    mode, template: name, brief: prompt, style: '', size: sizes[0],
    n: 1, duration: 30, animate: false, review: 'step',
  })
  const [expanded, expand] = useState(false)
  const patch = (change: Partial<CloudDraft>) => setDraft(prev => ({ ...prev, ...change }))
  const durationOK = !video || (Number.isInteger(draft.duration) && draft.duration >= 10 && draft.duration <= 120)
  const [preview, showPreview]=useState('')
  useEffect(()=>{
    let current=true
    native<{method:string;path:string;body:unknown}>('previewVerse',draft)
      .then(response=>{if(current)showPreview(response.method+' '+response.path+'\n'+JSON.stringify(response.body,null,2))})
      .catch(err=>{if(current)showPreview(err.message)})
    return ()=>{current=false}
  },[draft])
  return <Modal title="Matr Verse 云端算力" icon={Cloud} width={604} close={onClose}>
    <div className="modal-body verse-body">
      <div className="verse-template">
        <Icon size={20} />
        <strong>{title}</strong><code>{name}</code>
        <span className="push">演示模式 · 未连接</span>
      </div>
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
      <div className="verse-note">
        <Info size={15}/>
        <div>云模板不使用本地底模、LoRA 和采样参数。切回本地可继续编辑。<br/>
          演示仅预览示例，不上传内容，不消耗漫点。</div>
      </div>
      <div>
        <button className="verse-toggle" aria-expanded={expanded} onClick={() => expand(!expanded)}>
          <Braces size={15}/> 查看请求 JSON 与接入说明 <ChevronDown size={14}/>
        </button>
        {expanded && <div className="verse-details">
          <p>正式接入需配置创作者 API 地址与工作区密钥，按服务端模板校验字段，确认预计冻结的漫点后再提交。相同任务重试时复用 Idempotency-Key。</p>
          <pre>{preview}</pre>
        </div>}
      </div>
    </div>
    <div className="modal-foot verse-actions">
      <button className="btn" onClick={onLocal}><Monitor size={15}/>切回本地</button>
      <button className="btn push" disabled={!durationOK} onClick={() => onSave(draft)}>应用到画布</button>
      <button className="btn primary" disabled={!durationOK || !draft.brief.trim()} onClick={() => onRun(draft)}>
        <Play size={14} fill="currentColor"/>模拟运行
      </button>
    </div>
  </Modal>
}
