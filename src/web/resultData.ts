import type { CloudDraft } from './Cloud'
import type { LocalModel } from './catalog'
import type { Product } from './ui'
import { activeBranch, type Flow, type Mode } from './workflows'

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

export const statusText = { done: '已完成', failed: '失败', canceled: '已取消' }
export const filters = {
  gallery: { all: '全部', image: '图像', video: '视频', starred: '收藏' },
  history: { all: '全部', ...statusText }
}

function describe(job: Job, models: LocalModel[]) {
  const { cloud, flow, mode } = job
  const branch = cloud ? undefined : activeBranch(flow, mode)
  const size = branch?.size?.data
  const h3 = mode==='video' && job.inference?.videoFamily==='minimax'
  const params = branch?.sampler?.data
  const sampler = h3 && params ? { ...params,algorithm:'res_multistep',scheduler:'Simple',cfg:undefined } : params
  const model = models.find(item => item.id === branch?.model?.data.model)
  const demo = job.demo ?? (!job.files?.length && !job.runId && !job.error)
  const duration = cloud?.duration ?? size?.seconds
  const description = [
    demo ? '旧版演示' : cloud ? 'Matr Verse' : '本地',
    mode === 'video' ? '视频' : '图像',
    cloud?.size?.replace('x', ' × ') ?? (size?.w && size.h ? size.w+' × '+size.h : ''),
    mode === 'video' && duration ? duration + ' 秒' : '',
    cloud?.template ?? model?.name,
  ].filter(Boolean).join(' · ')
  const prompt = cloud?.brief ?? branch?.positive?.data.prompt
  const negative = h3 ? undefined : branch?.negative?.data.prompt
  const search = [flow.name, description, prompt, negative, cloud?.style, model?.filename, sampler?.seed, job.runId].join(' ')
  return { job, description, prompt, negative, sampler, search }
}

export type Entry = ReturnType<typeof describe>
export type Tile = { mode: Mode; title: string; product?: Product; entry?: Entry }
const samples: Tile[] = [
  { mode:'image', title:'夏日海风' },
  { mode:'video', title:'晴空海岸' },
]
export const keyOf = (tile: Tile) => tile.product?.file ?? tile.mode

export function indexResults(products: Product[], jobs: Job[], models: LocalModel[]) {
  const entries = [...jobs].sort((a,b)=>b.time-a.time).map(job=>describe(job,models))
  const byFile = new Map<string, { entry: Entry; title: string }>()
  for (const entry of entries) entry.job.files?.forEach((file,i) => {
    const suffix = (entry.job.files?.length ?? 0)>1 ? ' · '+(i+1) : ''
    if (!byFile.has(file)) byFile.set(file, { entry, title:entry.job.flow.name+suffix })
  })
  const tiles: Tile[] = [...products].sort((a,b)=>b.time-a.time).map(product=>({
    product,mode:product.mode,title:product.file,...byFile.get(product.file)
  }))
  return { entries,tiles,byFile:new Map(tiles.map(tile=>[keyOf(tile),tile] as const)) }
}

export type ResultIndex = ReturnType<typeof indexResults>

export function filterResults({entries,tiles,byFile}: ResultIndex, view: keyof typeof filters, query: string,
                              filter: string, starred: Record<string,boolean>) {
  const gallery = view === 'gallery'
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean)
  function matches(...fields: unknown[]) {
    if (!words.length) return true
    const text = fields.join(' ').toLowerCase()
    return words.every(word=>text.includes(word))
  }
  const history = gallery ? [] : entries.filter(({job,search})=>
    (filter==='all'||filter===job.status) && matches(search, job.files?.join(' '), job.error, statusText[job.status]))
  const historyItems = history.flatMap(({job})=>job.files?.flatMap(file=>byFile.get(file)??[])??[])
  const fallback = samples.filter(s=>!tiles.length || filter==='starred' && starred[s.mode])
  const visible = gallery ? tiles.concat(fallback).filter(tile=>
    (filter==='starred' ? starred[keyOf(tile)] : filter==='all' || filter===tile.mode) &&
    matches(tile.title,tile.product?.file,tile.entry?.search)) : []
  const noFavorites = gallery && filter==='starred' && !words.length && !visible.length
  return { history,items:gallery ? visible : historyItems,narrowed:!!words.length || filter!=='all',noFavorites }
}

export function sameModeResults(mode: Mode, product: Product|undefined, products: Product[], jobs: Job[], models: LocalModel[]) {
  if (!product) return { items:samples.filter(item=>item.mode===mode), start:0 }
  const matching = products.filter(item=>item.mode===mode)
  if (!matching.some(item=>item.file===product.file)) matching.push(product)
  const {tiles:items} = indexResults(matching,jobs,models)
  return { items,start:items.findIndex(item=>item.product?.file===product.file) }
}
