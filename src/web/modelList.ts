import type { LocalModel, ModelKind } from './catalog'
import { kinds } from './workflows'

export const pageSize=30
export const orderings={index:'默认顺序',star:'收藏优先',name:'名称 A–Z',large:'从大到小',small:'从小到大'}
export type Order=keyof typeof orderings
type Filters={
  kind:ModelKind|'all'; family:string; format:string; query:string
  favorites:Set<string>; onlyStars:boolean; order:Order; cursor?:string
}
const names=new Intl.Collator('zh-CN',{numeric:true,sensitivity:'base'})
export const extension=(m:LocalModel)=>m.filename.split('.').pop()!.toLowerCase()
export const source=(m:LocalModel)=>m.origin?m.origin.provider==='hf'?'HF':'魔搭':'本地'

export function unavailable(m:LocalModel){
  if(extension(m)!=='safetensors')return '当前仅支持使用 safetensors 权重推理'
  if(m.kind==='controlnet')return 'ControlNet 目前仅支持索引'
  if(m.kind==='text_encoder')return '请在推理设置的模型组件中选择文本编码器'
}

export function modelList(models:LocalModel[],{kind,family,format,query,favorites,onlyStars,order,cursor}:Filters){
  const local=models.filter(m=>!m.example)
  const families=[...new Set(local.map(m=>m.family))].sort(names.compare)
  const formats=[...new Set(local.map(extension))].sort()
  const terms=query.toLowerCase().trim().split(/\s+/).filter(Boolean)
  const refining=!!(terms.length||family||format||onlyStars)
  const filtered=local.filter(m=>{
    if(kind!=='all'&&kind!==m.kind||onlyStars&&!favorites.has(m.id))return false
    if(family&&m.family!==family||format&&extension(m)!==format)return false
    if(!terms.length)return true
    const text=[m.name,m.family,m.filename,m.relativePath,m.origin?.repo,m.origin?.path,kinds[m.kind],source(m)].join(' ').toLowerCase()
    return terms.every(word=>text.includes(word))
  })
  if(order==='star')filtered.sort((a,b)=>Number(favorites.has(b.id))-Number(favorites.has(a.id)))
  if(order==='name')filtered.sort((a,b)=>names.compare(a.name,b.name))
  if(order==='large'||order==='small')filtered.sort((a,b)=>order==='large'?b.size-a.size:a.size-b.size)

  // Keep the selected model stable across downloads, sorting and page boundaries.
  const index=cursor?filtered.findIndex(m=>m.id===cursor):-1
  const selected=index<0&&terms.length&&filtered.length?0:index
  const page=Math.max(0,Math.floor(selected/pageSize))
  const pages=Math.ceil(filtered.length/pageSize)
  const rows=filtered.slice(page*pageSize,(page+1)*pageSize)
  return {local,families,formats,refining,filtered,selected,page,pages,rows}
}
