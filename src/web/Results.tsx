import { useEffect, useRef, useState, ChevronLeft, ChevronRight, Cloud, Download, Film, FolderOpen,
  Heart, History, Image, Images, Info, Monitor, Play, RotateCcw, Search, X } from './vendor'
import { filters, statusText, keyOf, indexResults, filterResults, sameModeResults,
  type Entry, type Job, type Tile } from './resultData'
import { formatSize } from './catalog'
import { native, notify, report } from './native'
import { Modal, downloadMedia, media, useStudio, type Product } from './ui'
import type { Mode } from './workflows'
import './results.css'

export type { Job } from './resultData'

type Props = {
  view: 'gallery' | 'history'
  jobs: Job[]
  close: () => void
  restore: (job: Job) => void
  running?: Job
  progress?: number
  phase?: string
}

const time = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'short', timeStyle: 'medium', hour12: false })
const shortTime = new Intl.DateTimeFormat('zh-CN', { month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hour12:false })
function metadata({mode,product}: Tile) {
  if (!product) return mode==='image' ? 'PNG · 1122 × 1402' : 'WebM · 960 × 540 · 24 fps · 4 秒'
  const dimensions = product.width && product.height ? product.width+' × '+product.height : ''
  return [time.format(product.time),dimensions,formatSize(product.bytes)].filter(Boolean).join(' · ')
}

function save({mode,product}: Tile) {
  if (!product) return downloadMedia(mode)
  native('exportProduct', product.file).then(ok => { if (ok) notify('作品已另存') }).catch(report)
}

function ResultTile({ tile, preview }: {tile: Tile; preview: () => void}) {
  const { star, starred } = useStudio()
  const [broken, unavailable] = useState(false)
  const { product, title, mode } = tile
  const key = keyOf(tile)
  const src = product?.url ?? media[mode]
  const Icon = mode==='image' ? Image : Film
  const meta = product ? metadata(tile) : '内置示例'
  return <div className={'result-card result-'+mode}>
    <button className="result-thumb" title={'查看'+title} data-result-file={key} onClick={preview}>
      {broken ? <small>预览不可用，可尝试另存文件</small> : mode==='image'
        ? <img src={src} alt={title} loading="lazy" onError={() => unavailable(true)}/>
        : <>
          <video src={src} muted preload="metadata" playsInline tabIndex={-1} onError={() => unavailable(true)}/>
          <span><Play size={16} fill="currentColor"/></span>
        </>}
      <em>{product ? product.file.split('.').pop()?.toUpperCase() : '示例'}</em>
    </button>
    <div className="result-tools">
      <Icon size={16}/>
      <div className="result-info">
        <strong title={product?.file ?? title}>{title}</strong>
        <span title={meta}>{product ? shortTime.format(product.time)+' · '+formatSize(product.bytes) : meta}</span>
      </div>
      <button className="icon push" title={starred[key] ? '取消收藏' : '收藏'} aria-pressed={!!starred[key]} onClick={() => star(key)}>
        <Heart size={16} fill={starred[key] ? 'currentColor' : 'none'}/>
      </button>
      <button className="icon" title={product ? '另存作品' : '下载示例'} onClick={() => save(tile)}><Download size={16}/></button>
    </div>
  </div>
}

function HistoryRow({ entry, restore, byFile, preview }: {
  entry: Entry; restore: Props['restore']; byFile: Map<string,Tile>; preview: (tile: Tile) => void
}) {
  const { job, description } = entry
  const { cloud, flow, status, files = [] } = job
  const Source = cloud ? Cloud : Monitor
  return <div className="result-row">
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
    {job.error && <div className={status==='canceled'?'result-run':'result-error'}>{job.error}</div>}
    {files.length>0 && <div className="result-links">{files.map((file,i) => {
      const item=byFile.get(file)
      return <button key={file} title={file} disabled={!item} data-result-file={file}
        onClick={() => item && preview(item)}>
        {item ? (item.mode==='image' ? <Image size={14}/> : <Film size={14}/>) : null}
        {item ? '查看作品' : '文件已移走'}{files.length>1 ? ' '+(i+1) : ''}
      </button>
    })}</div>}
  </div>
}

type Selection = { items: Tile[]; start: number }
type ViewerProps = Pick<Props, 'close'> & { restore?: Props['restore'] }

function Picture({src,title,original,fail}:{src:string; title:string; original:boolean; fail:()=>void}) {
  const ref = useRef<HTMLDivElement>(null)
  const drag = useRef<{x:number; y:number}>()
  function center() {
    const el = ref.current
    if (!el || !original) return
    el.scrollLeft = (el.scrollWidth-el.clientWidth)/2
    el.scrollTop = (el.scrollHeight-el.clientHeight)/2
  }
  useEffect(center,[original])
  return <div className={'viewer'+(original?' result-original':'')} ref={ref}
    onPointerDown={e=>{
      if (!original || e.button!==0) return
      const el=e.currentTarget
      drag.current={ x:e.clientX+el.scrollLeft, y:e.clientY+el.scrollTop }
      el.setPointerCapture(e.pointerId)
    }}
    onPointerMove={e=>{
      if (!original || !drag.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return
      e.currentTarget.scrollLeft=drag.current.x-e.clientX
      e.currentTarget.scrollTop=drag.current.y-e.clientY
    }}
    onLostPointerCapture={()=>{drag.current=undefined}}>
    <img src={src} alt={title} draggable={false} onLoad={center} onError={fail}/>
  </div>
}

function Viewer({ items, start, close, restore, back }: Selection & ViewerProps & { back?: string }) {
  const { star, starred } = useStudio()
  const [index, setIndex] = useState(start)
  const [details, toggle] = useState(!!items[start].entry)
  const [original, zoom] = useState(false)
  const [broken, unavailable] = useState(false)
  const tile = items[index]
  const { mode, title, product, entry } = tile
  const file = keyOf(tile)
  const src = product?.url ?? media[mode]
  const sampler = entry?.sampler
  const favorite = !!starred[file]
  function step(by: number) {
    if (index+by<0 || index+by>=items.length) return
    unavailable(false)
    zoom(false)
    setIndex(index+by)
  }
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (e.defaultPrevented || e.isComposing || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey ||
          e.target instanceof HTMLVideoElement || document.fullscreenElement) return
      if (mode==='image' && !broken && (e.key==='1' || e.key==='f')) {
        e.preventDefault()
        if (!e.repeat) zoom(v=>e.key==='1' && !v)
        return
      }
      if (e.key!=='ArrowLeft' && e.key!=='ArrowRight') return
      e.preventDefault()
      step(e.key==='ArrowLeft' ? -1 : 1)
    }
    window.addEventListener('keydown',keys)
    return () => window.removeEventListener('keydown',keys)
  }, [index,items,broken])
  return <Modal title="作品预览" width={1070} icon={mode==='image'?Image:Film} close={close} extra={<>
    <span className="result-name" title={product?.file} aria-live="polite">{title}{!product && ' · 示例'}</span>
    {items.length>1 && <div className="result-step">
      <button className="icon" title="上一件 (←)" disabled={!index} onClick={() => step(-1)}><ChevronLeft size={18}/></button>
      <span>{index+1} / {items.length}</span>
      <button className="icon" title="下一件 (→)" disabled={index===items.length-1} onClick={() => step(1)}><ChevronRight size={18}/></button>
    </div>}
    {mode==='image' && !broken && <button className="icon result-zoom" title={original?'适应窗口 (F)':'原始尺寸 (1) · 按住拖动查看'}
      aria-pressed={original} onClick={()=>zoom(!original)}>1:1</button>}
    <button className="icon result-toggle" title="作品信息" aria-pressed={details} onClick={()=>toggle(!details)}><Info size={18}/></button>
  </>}>
    <div className="result-stage">
      {broken ? <div className="viewer"><span className="hint">无法预览此作品，可尝试另存文件后打开。</span></div>
        : mode==='image' ? <Picture key={file} src={src} title={title} original={original} fail={()=>unavailable(true)}/>
          : <div className="viewer"><video key={file} controls muted loop autoPlay src={src} onError={() => unavailable(true)}/></div>}
      {details && <section className="result-detail" key={file}>
        <h3>{product ? '作品信息' : '内置示例'}</h3>
        <p>{product?.file ?? title}</p>
        <p>{product ? time.format(product.time) : metadata(tile)}</p>
        {product && <p>{product.width && product.height ? product.width+' × '+product.height+' · ' : ''}{formatSize(product.bytes)}</p>}
        {entry && <>
          <h3>生成参数</h3>
          <p>{entry.description}</p>
          {sampler && <p>{[sampler.algorithm,sampler.scheduler,sampler.steps && sampler.steps+' 步',
            sampler.cfg!=null && 'CFG '+sampler.cfg].filter(Boolean).join(' · ')}</p>}
          {sampler?.seed!=null && <p>种子 {sampler.seed}</p>}
          {entry.prompt && <><h3>{entry.job.cloud ? '创作需求' : '正向提示词'}</h3><p>{entry.prompt}</p></>}
          {entry.negative && <><h3>负向提示词</h3><p>{entry.negative}</p></>}
          {entry.job.cloud?.style && <><h3>风格</h3><p>{entry.job.cloud.style}</p></>}
        </>}
        {!entry && product && <p>近期记录中未找到关联任务，无法恢复工作流。</p>}
      </section>}
    </div>
    <div className="modal-foot result-foot">
      {back ? <button className="btn" title={back+' (Esc)'} onClick={close}><ChevronLeft size={16}/>{back}</button>
        : <span className="hint">{metadata(tile)}</span>}
      <div className="push"/>
      {restore && entry && <button className="btn" onClick={()=>restore(entry.job)}><RotateCcw size={15}/>恢复工作流</button>}
      <button className="btn" aria-pressed={favorite} onClick={()=>star(file)}><Heart size={16} fill={favorite?'#ef6076':'none'}/>{favorite?'已收藏':'收藏'}</button>
      <button className="btn primary" onClick={()=>save(tile)}><Download size={16}/>另存为</button>
    </div>
  </Modal>
}

// Capture the browsing order when opening a preview. Toggling a favorite or
// completing a task should not jump the user to a different work mid-view.
export function MediaViewer({ mode, product, jobs, ...props }: ViewerProps & Pick<Props,'jobs'> & {
  mode: Mode; product?: Product
}) {
  const { products, models } = useStudio()
  const [selection] = useState(()=>sameModeResults(mode,product,products,jobs,models))
  return <Viewer {...selection} {...props}/>
}

export function Results({ view, jobs, close, restore, running, phase, progress = 0 }: Props) {
  const { products = [], models, starred } = useStudio()
  const [query, search] = useState('')
  const [filter, select] = useState('all')
  const [limit, setLimit] = useState(18)
  const [selection, preview] = useState<Selection>()
  const list = useRef<HTMLDivElement>(null)
  const previous = useRef<{offset:number; file:string}>()
  const gallery = view === 'gallery'
  const title = gallery ? '作品库' : '任务记录'
  function reset() {
    setLimit(18)
    if (list.current) list.current.scrollTop=0
  }
  function browse(items: Tile[], tile: Tile) {
    previous.current={ offset:list.current?.scrollTop??0,file:keyOf(tile) }
    preview({ items, start:items.indexOf(tile) })
  }
  useEffect(() => {
    if (!selection && list.current && previous.current) {
      const { offset,file } = previous.current
      list.current.scrollTop=offset
      const target=Array.from(list.current.querySelectorAll<HTMLButtonElement>('[data-result-file]')).find(b=>b.dataset.resultFile===file)
      target?.focus({preventScroll:true})
      previous.current=undefined
    }
  },[selection])
  if (selection) return <Viewer {...selection} back={'返回'+title} close={()=>preview(undefined)} restore={restore}/>

  const index = indexResults(products,jobs,models)
  const {history,items,narrowed,noFavorites} = filterResults(index,view,query,filter,starred)
  const total = gallery ? items.length : history.length
  return <Modal title={title} icon={gallery ? Images : History} width={908} close={close}>
    {!gallery && running && <div className="result-live">
      <Monitor size={18}/><strong>{running.flow.name}</strong><span>{phase || '正在运行'}</span>
      <progress value={progress} max={100}/><b>{progress}%</b>
    </div>}
    <div className="result-bar">
      <div className="result-filter">
        {Object.entries(filters[view]).map(([key,label])=><button key={key} aria-pressed={filter===key}
          onClick={()=>{reset();select(key)}}>{label}</button>)}
      </div>
      <label className="search">
        <Search size={15}/>
        <input aria-label={'搜索'+title} placeholder={gallery?'名称、文件名或提示词':'工作流、提示词或错误信息'} value={query}
          onChange={e=>{reset();search(e.target.value)}}/>
        {query && <button title="清空搜索" onClick={()=>{reset();search('')}}><X size={14}/></button>}
      </label>
      <span aria-live="polite">{gallery && !products.length ? '内置示例' : '共 '+total+(gallery?' 件':' 条')}</span>
      {gallery && <button className="btn" onClick={()=>native('openOutputs').catch(report)}><FolderOpen size={15}/>打开输出目录</button>}
    </div>
    <div className="modal-body result-list" ref={list}>
      {!total && <div className="result-empty">
        {narrowed ? <>
          <Search size={28}/><strong>{noFavorites?'暂无收藏':'没有匹配的'+(gallery?'作品':'任务')}</strong>
          {noFavorites && <span>点击作品下方的爱心即可收藏。</span>}
          <button className="btn" onClick={()=>{reset();search('');select('all')}}>清除筛选</button>
        </> : <><History size={30}/><strong>{running?'任务正在运行':'暂无任务记录'}</strong>任务结束后，可在这里查看作品或恢复工作流。</>}
      </div>}
      {gallery ? <>
        <div className={'result-grid'+(!products.length && items.length===2 ? ' result-samples' : '')}>
          {items.slice(0,limit).map(tile=><ResultTile key={keyOf(tile)} tile={tile} preview={()=>browse(items,tile)}/>)}
        </div>
        {total>limit && <button className="btn result-more" onClick={()=>setLimit(limit+18)}>查看更多 · 还有 {total-limit} 件</button>}
      </> : history.map(entry=><HistoryRow key={entry.job.id} entry={entry} restore={restore}
        byFile={index.byFile} preview={tile=>browse(items,tile)}/>)}
    </div>
  </Modal>
}
