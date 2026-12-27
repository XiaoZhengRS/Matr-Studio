import { useState } from './vendor'
import { Cloud, Download, Film, Heart, History, Image, Images, Monitor, Play, RotateCcw } from './vendor'
import type { CloudDraft } from './Cloud'
import { Modal, downloadMedia, media, useStudio } from './ui'
import type { Flow, Mode } from './workflows'
import './results.css'

export type Job = {
  id: string
  mode: Mode
  flow: Flow
  cloud?: CloudDraft
  time: number
  status: 'done' | 'canceled'
}

type Props = {
  view: 'gallery' | 'history'
  jobs: Job[]
  close: () => void
  restore: (job: Job) => void
}

const time = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'short', timeStyle: 'medium', hour12: false })

function HistoryList({ jobs, restore }: Pick<Props, 'jobs' | 'restore'>) {
  const { models } = useStudio()
  if (!jobs.length) return <div className="result-empty">
    <History size={30}/><strong>暂无任务记录</strong>模拟运行后，可在这里恢复工作流和参数。
  </div>
  return <>
    <div className="result-bar">共 {jobs.length} 条演示记录<span className="push">按运行时间倒序</span></div>
    {[...jobs].sort((a,b) => b.time - a.time).map(job => {
      const { cloud, flow, status, mode } = job
      const video = mode === 'video'
      const Source = cloud ? Cloud : Monitor
      const model = flow.nodes.find(node => node.data.kind === 'model')?.data.model
      const size = flow.nodes.find(node => node.data.kind === (video ? 'videoSize' : 'size'))?.data
      const description = [
        cloud ? '云模板演示' : '本地演示',
        video ? '视频' : '图像',
        cloud?.size.replace('x', ' × ') ?? (size?.w && size.h ? `${size.w} × ${size.h}` : ''),
        video && (cloud?.duration ?? size?.seconds) ? (cloud?.duration ?? size?.seconds) + ' 秒' : '',
        cloud?.template ?? models.find(item => item.id === model)?.name,
      ].filter(Boolean).join(' · ')
      return <div key={job.id} className="result-job">
        <span className={'result-source' + (cloud ? ' result-cloud' : '')}><Source size={18}/></span>
        <div className="result-info">
          <strong title={flow.name}>{flow.name}</strong>
          <span title={description}>{description}</span>
        </div>
        <div className="result-time">
          <span className={status === 'done' ? 'result-done' : ''}>{status === 'done' ? '已完成' : '已取消'}</span>
          <time>{time.format(job.time)}</time>
        </div>
        <button className="btn" onClick={() => restore(job)}><RotateCcw size={14}/>恢复工作流</button>
      </div>
    })}
  </>
}

const samples = [
  { mode:'image', title:'夏日海风', format:'PNG', icon:Image },
  { mode:'video', title:'晴空海岸', format:'WebM', icon:Film },
] as const

function Gallery() {
  const { starred, star, enlarge } = useStudio()
  const [favorites, filter] = useState(false)
  const items = samples.filter(({ mode }) => !favorites || starred[mode])
  return <>
    <div className="result-bar">
      <div className="result-filter">
        <button aria-pressed={!favorites} onClick={() => filter(false)}>全部</button>
        <button aria-pressed={favorites} onClick={() => filter(true)}>收藏</button>
      </div>
      <span className="push">仅展示内置示例</span>
    </div>
    {!items.length && <div className="result-empty">
      <Heart size={30}/><strong>暂无收藏</strong>在作品下方点击爱心即可收藏。
    </div>}
    <div className="result-grid">
      {items.map(({ mode, title, format, icon:Icon }) => <div key={mode} className={'result-card result-'+mode}>
        <button className="result-thumb" title={'查看'+title} onClick={() => enlarge(mode)}>
          {mode === 'image' ? <img src={media.image} alt={title}/> : <>
            <video src={media.video} muted preload="auto" playsInline tabIndex={-1}/>
            <span><Play size={16} fill="currentColor"/></span>
          </>}
        </button>
        <div className="result-tools">
          <Icon size={16}/><strong>{title}</strong><small>{format}</small>
          <button className="icon push" title={starred[mode] ? '取消收藏' : '收藏'} aria-pressed={starred[mode]} onClick={() => star(mode)}>
            <Heart size={16} fill={starred[mode] ? 'currentColor' : 'none'}/>
          </button>
          <button className="icon" title="下载示例" onClick={() => downloadMedia(mode)}><Download size={16}/></button>
        </div>
      </div>)}
    </div>
  </>
}

export function Results({ view, jobs, close, restore }: Props) {
  const gallery = view === 'gallery'
  return <Modal title={gallery ? '作品库' : '任务记录'} icon={gallery ? Images : History} width={814} close={close}>
    <div className="modal-body">
      {gallery ? <Gallery/> : <HistoryList jobs={jobs} restore={restore}/>}
    </div>
  </Modal>
}
