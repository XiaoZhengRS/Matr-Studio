import { Online } from './Online'
import { downloadLabel } from './download'
import { native } from './native'
import { useState } from './vendor'
import { Box, Check, Download, FolderPlus, HardDrive, Layers, Plus, Search, Trash2, Upload, X } from './vendor'
import { formatSize, refreshedModel, type LocalModel, type ModelKind } from './catalog'
import { Cover, Modal, useStudio, type LibraryRequest } from './ui'
import { kinds } from './workflows'

type Props={
  request: LibraryRequest
  close:()=>void
  apply:(m:LocalModel)=>void
  setModels:(m:LocalModel[])=>void
  current?:string
  used:string[]
}
export function Library({request,close,apply,setModels,current,used}:Props){
  const {models,toast,downloads}=useStudio()
  const [online,browse]=useState(!!request.online)
  const {transfer}=downloads
  const [kind,choose]=useState(request.kind)
  const [query,search]=useState('')
  const [report,result]=useState('')
  const [remove,confirm]=useState<string>()
  const [busy,setBusy]=useState(false)
  const filtered=models.filter(m=>(kind==='all'||kind===m.kind)&&[m.name,m.family,m.filename,m.relativePath,m.origin?.repo,m.origin?.path].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  const local=models.filter(m=>!m.example)
  const importing=kind!=='all'?kind:undefined
  async function ingest(fromFolder=false){
    setBusy(true)
    type Scan={added:LocalModel[];duplicates:number;skipped:number}
    const batch=await native<Scan|null>('pickModels',{folder:fromFolder,kind:fromFolder?undefined:importing})
      .catch((err:Error)=>{toast(err.message);return null}).finally(()=>setBusy(false))
    if(!batch)return
    const known=new Map(local.map(m=>[m.id,m]))
    const fresh=batch.added.map(m=>{
      const old=known.get(m.id)
      if(!old)return m
      // Preserve a manually chosen category unless a specific type was requested.
      const originalKind=old.component==='diffusion_model'?'checkpoint':old.component
      const customized=originalKind&&old.kind!==originalKind
      const keepKind=used.includes(m.id)||((fromFolder||!importing)&&customized)
      return {...refreshedModel(m,old),kind:keepKind?old.kind:m.kind,relativePath:fromFolder?m.relativePath:old.relativePath||m.relativePath}
    })
    const refreshed=fresh.filter(m=>known.has(m.id)).length
    const ids=new Set(fresh.map(m=>m.id))
    if(fresh.length){
      setModels([...fresh,...models.filter(m=>!ids.has(m.id))])
      search('')
      if(!request.node&&fromFolder)choose('all')
    }
    result(`新增 ${fresh.length-refreshed} 个模型${refreshed?'，刷新 '+refreshed+' 个':''}${batch.duplicates?'，重复 '+batch.duplicates+' 个':''}${batch.skipped?'，跳过 '+batch.skipped+' 项':''}${request.node&&fresh.length&&!fresh.some(m=>m.kind===kind)?'。当前分类没有匹配项，请在模型库中检查分类。':''}`)
  }
  if(online)return <Modal title="在线模型" width={900} icon={Download} close={close}>
    <Online preferred={kind} {...downloads} back={()=>{
      if(transfer.state==='done'&&transfer.model){
        if(!request.node)choose(transfer.model.kind)
        if(request.node&&transfer.model.kind!==request.kind)result('已安装到'+kinds[transfer.model.kind]+'分类，可在模型库查看')
      }
      search('');browse(false)
    }}/>
  </Modal>
  const title=request.node?'选择'+(request.kind==='lora'?' LoRA':request.kind==='vae'?' VAE':'底模'):request.kind==='lora'?'LoRA 库':'模型库'
  return <Modal title={title} width={814} icon={kind==='lora'?Layers:Box} close={close}>
    <div className="model-library">
      <div className="lib-bar">
        <label className="search"><Search size={16}/><input placeholder="搜索名称、系列或文件名" value={query} onChange={e=>search(e.target.value)}/></label>
        <button className="btn push" disabled={busy} onClick={()=>ingest(true)}><FolderPlus size={16}/>扫描文件夹</button>
        <button className="btn" disabled={busy} onClick={()=>ingest()}><Upload size={16}/>导入{importing?kinds[importing]:'模型'}</button>
        <button className="btn primary online-btn" disabled={busy} onClick={()=>browse(true)}><Download size={16}/>{downloadLabel(transfer)}</button>
      </div>
      <div className="lib-tabs">
        {request.node&&<span className="hint">共 {filtered.length} 个可选模型</span>}
        {!request.node&&(['all',...Object.keys(kinds)] as (ModelKind|'all')[]).map(k=><button className={kind===k?'chosen':''} key={k} onClick={()=>choose(k)}>
          {k==='all'?'全部':kinds[k]}</button>)}

      </div>
      {report&&<div className="info-line">{report}<button className="icon push" title="关闭提示" onClick={()=>result('')}><X size={15}/></button></div>}
      <div className="library-list">
        {!filtered.length&&<div className="empty"><HardDrive size={30}/><strong>没有匹配的模型</strong>支持导入 .safetensors、.gguf、.ckpt、.pt、.pth 或 .bin 文件</div>}
        {filtered.map(m=><div className={'model-row '+(m.id===current?'current':'')} key={m.id}>
          <Cover model={m}/><div className="model-id">
            <strong title={m.name}>{m.name}</strong>
            <small title={m.relativePath||m.filename}>{m.relativePath||m.filename}</small>
          </div>
          <span className="tag" title={m.origin?m.origin.repo+'/'+m.origin.path+' · '+m.origin.revision:undefined}>{m.origin?m.origin.provider==='hf'?'HF':'魔搭':'本地'}</span>
          <span className="meta">{m.family}<br/>{formatSize(m.size)}</span>
          {!m.example&&!request.node?<select title="模型分类" value={m.kind} onChange={e=>{
            if(used.includes(m.id)){toast('请先在画布中更换该模型');return}
            setModels(models.map(old=>old.id===m.id?{...m,kind:e.target.value as ModelKind}:old))
          }}>{Object.entries(kinds).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>:<span className="type-name">{kinds[m.kind]}</span>}
          {!m.example&&<button disabled={busy} className="icon" title={remove===m.id?'确认移除索引，保留文件':'移除索引'} onClick={async()=>{
            if(used.includes(m.id))return toast('该模型正在工作流中使用，请先更换')
            if(remove!==m.id){confirm(m.id);result('再次点击勾号即可移除索引，本地文件会保留');return}
            setBusy(true)
            const ok=await native<boolean>('forgetModel',m.id)
              .catch((err:Error)=>{toast(err.message);return false}).finally(()=>setBusy(false))
            if(!ok)return
            setModels(models.filter(old=>old.id!==m.id));confirm(undefined);result('索引已移除，本地源文件已保留')
          }}>{remove===m.id?<Check size={16} color="#d32c45"/>:<Trash2 size={15}/>}</button>}
          {m.kind!=='controlnet'&&m.kind!=='text_encoder'&&<button className="btn apply" disabled={busy} onClick={()=>apply(m)}>{m.id===current?<><Check size={14}/>当前</>:request.node?'选择':m.kind==='lora'?<><Plus size={14}/>叠加</>:'使用'}</button>}
        </div>)}
      </div>
      <div className="local-hint"><HardDrive size={16}/><span>{busy?'正在读取模型目录…':`已索引 ${local.length} 个本地模型`} · 推理仅支持 safetensors。移动文件后请重新扫描并选择。</span></div>
    </div>
  </Modal>
}
