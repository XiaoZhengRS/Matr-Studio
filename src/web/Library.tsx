import { native } from './native'
import { useState } from './vendor'
import { Box, Check, FolderPlus, HardDrive, Layers, Plus, Search, Trash2, Upload, X } from './vendor'
import { formatSize, type LocalModel, type ModelKind } from './catalog'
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
  const {models,toast}=useStudio()
  const [kind,choose]=useState(request.kind)
  const [query,search]=useState('')
  const [onlyLocal,filter]=useState(false)
  const [report,result]=useState('')
  const [remove,confirm]=useState<string>()
  const [busy,setBusy]=useState(false)
  const filtered=models.filter(m=>(!onlyLocal||!m.example)&&(kind==='all'||kind===m.kind)&&[m.name,m.family,m.filename].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  const local=models.filter(m=>!m.example)
  const importing=kind!=='all'?kind:undefined
  async function ingest(fromFolder=false){
    setBusy(true)
    type Scan={added:LocalModel[];duplicates:number;skipped:number}
    const batch=await native<Scan|null>('pickModels',{folder:fromFolder,kind:fromFolder?undefined:importing})
      .catch((err:Error)=>{toast(err.message);return null}).finally(()=>setBusy(false))
    if(!batch)return
    const known=new Set(local.map(m=>m.id))
    const added=batch.added.filter(m=>!known.has(m.id))
    const skipped=batch.skipped,duplicates=batch.duplicates+batch.added.length-added.length
    if(added.length){
      setModels([...added,...models])
      filter(true);search('')
      if(!request.node&&fromFolder)choose('all')
    }
    result(`已索引 ${added.length} 个模型${duplicates?'，重复 '+duplicates+' 个':''}${skipped?'，跳过 '+skipped+' 个无效文件':''}${request.node&&added.length&&!added.some(m=>m.kind===kind)?'。当前分类没有匹配项，请在模型库中检查分类。':''}`)
  }
  const title=request.node?'选择'+(request.kind==='lora'?' LoRA':request.kind==='vae'?' VAE':'底模'):request.kind==='lora'?'LoRA 库':'模型库'
  return <Modal title={title} width={814} icon={kind==='lora'?Layers:Box} close={close}>
    <div className="model-library">
      <div className="lib-bar">
        <label className="search"><Search size={16}/><input placeholder="搜索名称、系列或文件名" value={query} onChange={e=>search(e.target.value)}/></label>
        <button className="btn push" disabled={busy} onClick={()=>ingest(true)}><FolderPlus size={16}/>扫描文件夹</button>
        <button className="btn primary" disabled={busy} onClick={()=>ingest()}><Upload size={16}/>导入{importing?kinds[importing]:'模型'}</button>
      </div>
      <div className="lib-tabs">
        {request.node&&<span className="hint">共 {filtered.length} 个可选模型</span>}
        {!request.node&&(['all',...Object.keys(kinds)] as (ModelKind|'all')[]).map(k=><button className={kind===k?'chosen':''} key={k} onClick={()=>choose(k)}>
          {k==='all'?'全部':kinds[k]}</button>)}
        <label className="push"><input type="checkbox" checked={onlyLocal} onChange={e=>filter(e.target.checked)}/>仅本地文件</label>
      </div>
      {report&&<div className="info-line">{report}<button className="icon push" title="关闭提示" onClick={()=>result('')}><X size={15}/></button></div>}
      <div className="library-list">
        {!filtered.length&&<div className="empty"><HardDrive size={30}/><strong>没有匹配的模型</strong>支持导入 .safetensors、.gguf、.ckpt、.pt、.pth 或 .bin 文件</div>}
        {filtered.map(m=><div className={'model-row '+(m.id===current?'current':'')} key={m.id}>
          <Cover model={m}/><div className="model-id">
            <strong title={m.name}>{m.name}</strong>
            <small title={m.relativePath||m.filename}>{m.relativePath||m.filename}</small>
          </div>
          <span className="tag">{m.example?'示例': '本地'}</span>
          <span className="meta">{m.family}<br/>{formatSize(m.size)}</span>
          {!m.example&&!request.node?<select title="模型分类" value={m.kind} onChange={e=>{
            if(used.includes(m.id)){toast('请先在画布中更换该模型');return}
            setModels(models.map(old=>old.id===m.id?{...m,kind:e.target.value as ModelKind}:old))
          }}>{Object.entries(kinds).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>:<span className="type-name">{kinds[m.kind]}</span>}
          {!m.example&&<button className="icon" title="移除索引" onClick={()=>{
            if(used.includes(m.id))return toast('该模型正在工作流中使用，请先更换')
            if(remove!==m.id){confirm(m.id);return}
            setModels(models.filter(old=>old.id!==m.id));confirm(undefined);result('索引已移除，本地源文件已保留')
          }}>{remove===m.id?<Check size={16} color="#d32c45"/>:<Trash2 size={15}/>}</button>}
          {m.kind!=='controlnet'&&<button className="btn apply" onClick={()=>apply(m)}>{m.id===current?<><Check size={14}/>当前</>:request.node?'选择':m.kind==='lora'?<><Plus size={14}/>叠加</>:'使用'}</button>}
        </div>)}
      </div>
      <div className="local-hint"><HardDrive size={16}/><span>已索引 {local.length} 个本地模型 · 设计预览只记录文件信息，不读取权重或上传文件。</span></div>
    </div>
  </Modal>
}
