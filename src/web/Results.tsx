import { useState, Cloud, Download, Film, FolderOpen, Heart, History, Image, Images, Monitor, Play, RotateCcw } from './vendor'
import type { CloudDraft } from './Cloud'
import { formatSize } from './catalog'
import { native, notify, report } from './native'
import { Modal, downloadMedia, media, useStudio, type Product } from './ui'
import type { Flow, Mode } from './workflows'
import './results.css'

export type Job = {
  id: string
  mode: Mode
  flow: Flow
  cloud?: CloudDraft
  time: number
  status: 'done' | 'canceled' | 'failed'
  files?: string[]
  error?: string
  runId?: string
  inference?: import("./local").Config
  demo?: boolean
}

type Props = {
  view: 'gallery' | 'history'
  jobs: Job[]
  close: () => void
  restore: (job: Job) => void
}

const time = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'short', timeStyle: 'medium', hour12: false })
const statusText = { done: '已完成', canceled: '已取消', failed: '失败' }
const filters = { all: '全部', image: '图像', video: '视频', starred: '收藏' }
type Filter = keyof typeof filters

function HistoryList({ jobs, restore }: Pick<Props, 'jobs' | 'restore'>) {
  const { models, products = [], enlarge } = useStudio()
  const byFile = new Map(products.map(item => [item.file, item] as const))
  if (!jobs.length) return <div className="result-empty">
    <History size={30}/><strong>暂无任务记录</strong>运行后，可在这里查看作品或恢复工作流。
  </div>
  return <>
    <div className="result-bar">共 {jobs.length} 条记录<span className="push">按运行时间倒序</span></div>
    {[...jobs].sort((a,b) => b.time - a.time).map(job => {
      const { cloud, flow, status, mode, files = [] } = job
      const demo = job.demo ?? (!files.length && !job.runId && !job.error)
      const video = mode === 'video'
      const Source = cloud ? Cloud : Monitor
      const model = flow.nodes.find(node => node.data.kind === 'model')?.data.model
      const size = flow.nodes.find(node => node.data.kind === (video ? 'videoSize' : 'size'))?.data
      const description = [
        demo ? '旧版演示' : cloud ? 'Matr Verse' : '本地',
        video ? '视频' : '图像',
        cloud?.size.replace('x', ' × ') ?? (size?.w && size.h ? size.w+' × '+size.h : ''),
        video && (cloud?.duration ?? size?.seconds) ? (cloud?.duration ?? size?.seconds) + ' 秒' : '',
        cloud?.template ?? models.find(item => item.id === model)?.name,
      ].filter(Boolean).join(' · ')
      return <div key={job.id} className="result-row">
        <div className="result-job">
          <span className={'result-source' + (cloud ? ' result-cloud' : '')}><Source size={18}/></span>
          <div className="result-info">
            <strong title={flow.name}>{flow.name}</strong>
            <span title={description}>{description}</span>
          </div>
          <div className="result-time">
            <span className={'result-'+status}>{statusText[status]}</span>
            <time>{time.format(job.time)}</time>
          </div>
          <button className="btn" onClick={() => restore(job)}><RotateCcw size={14}/>恢复工作流</button>
        </div>
        {job.runId && <div className="result-run">云端任务 ID　{job.runId}</div>}
        {job.error && <div className="result-error">{job.error}</div>}
        {files.length>0 && <div className="result-links">{files.map((file,i) => {
          const item=byFile.get(file)
          return <button key={file} title={file} disabled={!item}
            onClick={() => item && enlarge(item.mode, item)}>
            {item ? (item.mode==='image' ? <Image size={14}/> : <Film size={14}/>) : null}
            {item ? '查看作品' : '文件已移走'}{files.length>1 ? ' '+(i+1) : ''}
          </button>
        })}</div>}
      </div>
    })}
  </>
}

type Tile = { mode: Mode; title: string; product?: Product }
const samples: Tile[] = [
  { mode:'image', title:'夏日海风' },
  { mode:'video', title:'晴空海岸' },
]

function ResultTile({ mode, title, product }: Tile) {
  const { star, starred, enlarge } = useStudio()
  const [broken, unavailable] = useState(false)
  const key = product?.file ?? mode
  const src = product?.url ?? media[mode]
  const Icon = mode==='image' ? Image : Film
  const format = product ? product.file.split('.').pop()?.toUpperCase() : mode==='image' ? 'PNG' : 'WebM'
  const dimensions = product?.width && product?.height ? product.width+' × '+product.height : ''
  const metadata = product ? [time.format(product.time), dimensions, formatSize(product.bytes)].filter(Boolean).join(' · ') : '内置示例'
  function save() {
    if (!product) return downloadMedia(mode)
    native('exportProduct', product.file).then(ok => { if (ok) notify('作品已另存') }).catch(report)
  }
  return <div className={'result-card result-'+mode}>
    <button className="result-thumb" title={'查看'+title} onClick={() => enlarge(mode,product)}>
      {broken ? <small>预览不可用，可尝试另存文件</small> : mode==='image'
        ? <img src={src} alt={title} loading="lazy" onError={() => unavailable(true)}/>
        : <>
          <video src={src} muted preload="metadata" playsInline tabIndex={-1} onError={() => unavailable(true)}/>
          <span><Play size={16} fill="currentColor"/></span>
        </>}
      <em>{product ? format : '示例'}</em>
    </button>
    <div className="result-tools">
      <Icon size={16}/>
      <div className="result-info">
        <strong title={product?.file ?? title}>{title}</strong>
        <span title={metadata}>{metadata}</span>
      </div>
      <button className="icon push" title={starred[key] ? '取消收藏' : '收藏'} aria-pressed={!!starred[key]} onClick={() => star(key)}>
        <Heart size={16} fill={starred[key] ? 'currentColor' : 'none'}/>
      </button>
      <button className="icon" title={product ? '另存作品' : '下载示例'} onClick={save}><Download size={16}/></button>
    </div>
  </div>
}

function Gallery({ jobs }: Pick<Props, 'jobs'>) {
  const { products = [], starred } = useStudio()
  const [filter, setFilter] = useState<Filter>('all')
  const [limit, setLimit] = useState(18)
  const names = new Map<string,string>()
  for (const job of jobs) job.files?.forEach((file,i) => {
    const suffix = (job.files?.length ?? 0)>1 ? ' · '+(i+1) : ''
    names.set(file,job.flow.name+suffix)
  })
  const items: Tile[] = [...products].sort((a,b)=>b.time-a.time).map(product=>({
    product,mode:product.mode,title:names.get(product.file) ?? product.file
  }))
  // Keep previously starred samples reachable without mixing them with generated outputs.
  const fallback = samples.filter(s=>!products.length || filter==='starred' && starred[s.mode])
  const visible = items.concat(fallback).filter(item =>
    filter==='starred' ? starred[item.product?.file ?? item.mode] : filter==='all' || filter===item.mode)
  return <>
    <div className="result-bar">
      <div className="result-filter">
        {(Object.keys(filters) as Filter[]).map(key => <button key={key} aria-pressed={filter===key}
          onClick={()=>{setLimit(18);setFilter(key)}}>{filters[key]}</button>)}
      </div>
      <span className="push">{products.length ? '本地作品 '+products.length+' 件' : '暂未生成作品，以下为内置示例'}</span>
      <button className="btn" onClick={()=>native('openOutputs').catch(report)}><FolderOpen size={15}/>打开输出目录</button>
    </div>
    {!visible.length && <div className="result-empty">
      {filter==='starred' ? <><Heart size={30}/><strong>暂无收藏</strong>点击作品下方的爱心即可收藏。</>
        : <><Images size={30}/><strong>暂无{filters[filter]}作品</strong></>}
    </div>}
    <div className={'result-grid'+(!products.length && filter==='all' ? ' result-samples' : '')}>
      {visible.slice(0,limit).map(item => <ResultTile key={item.product?.file ?? item.mode} {...item}/>)}
    </div>
    {visible.length>limit && <button className="btn result-more" onClick={()=>setLimit(limit+18)}>查看更多 · 还有 {visible.length-limit} 件</button>}
  </>
}

export function Results({ view, jobs, close, restore }: Props) {
  const gallery = view === 'gallery'
  return <Modal title={gallery ? '作品库' : '任务记录'} icon={gallery ? Images : History} width={908} close={close}>
    <div className="modal-body">
      {gallery ? <Gallery jobs={jobs}/> : <HistoryList jobs={jobs} restore={restore}/>}
    </div>
  </Modal>
}
