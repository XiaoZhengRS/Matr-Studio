import { Online } from './Online'
import { downloadLabel } from './download'
import { native, read, write } from './native'
import { useEffect, useRef, useState, type KeyboardEvent } from './vendor'
import { Box, Check, ChevronLeft, ChevronRight, Download, FolderPlus, HardDrive, Heart, Layers, Plus, Search, Trash2, Upload, X } from './vendor'
import { formatSize, refreshedModel, type LocalModel, type ModelKind } from './catalog'
import { Cover, Modal, useStudio, type LibraryRequest } from './ui'
import { kinds } from './workflows'
import { extension, modelList, orderings, pageSize, source, unavailable, type Order } from './modelList'
import './library.css'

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
  const beforeOnline=useRef<LocalModel>()
  const returnScroll=useRef<number>()
  const [kind,choose]=useState(request.kind)
  const [query,search]=useState('')
  const [family,setFamily]=useState('')
  const [format,setFormat]=useState('')
  const [order,sort]=useState<Order>('index')
  const [favorites,setFavorites]=useState(()=>{
    const ids=read<string[]>('modelFavorites',[])
    return new Set(Array.isArray(ids)?ids:[])
  })
  const [onlyStars,filterStars]=useState(false)
  const [report,result]=useState('')
  const [remove,confirm]=useState<string>()
  const [busy,setBusy]=useState(false)
  const [cursor,point]=useState<string|undefined>(request.add?undefined:current)
  const input=useRef<HTMLInputElement>(null)
  const list=useRef<HTMLDivElement>(null)

  const importing=kind!=='all'?kind:undefined
  const {local,families,formats,refining,filtered,selected,page,pages,rows}=modelList(models,{
    kind,family,format,query,favorites,onlyStars,order,cursor
  })
  const removing=rows.find(m=>m.id===remove)
  const active=filtered[selected]
  const hasCurrent=!request.add&&local.some(m=>m.id===current&&m.kind===request.kind)
  useEffect(()=>{if(!online)input.current?.focus()},[online])
  useEffect(()=>{if(remove&&!removing)confirm(undefined)},[remove,removing])
  useEffect(()=>{
    if(!list.current)return
    if(returnScroll.current!==undefined){
      list.current.scrollTop=returnScroll.current
      returnScroll.current=undefined
      return
    }
    const row=list.current.querySelector('.highlight')
    if(row)row.scrollIntoView({block:active?.id===current?'center':'nearest'})
    else list.current.scrollTop=0
  },[active?.id,selected,kind,query,family,format,order,onlyStars,online])

  function resetCursor(id?:string){
    point(id);confirm(undefined);result('')
  }
  function resetFilters(id?:string){
    search('');setFamily('');setFormat('');filterStars(false);resetCursor(id)
    input.current?.focus()
    if(id&&id===current)list.current?.querySelector('.current')?.scrollIntoView({block:'center'})
  }
  function toggleStar(id:string){
    const next=new Set(favorites)
    if(next.has(id))next.delete(id)
    else next.add(id)
    setFavorites(next)
    void write('modelFavorites',[...next])
    confirm(undefined)
    if(onlyStars&&id===cursor)point(filtered[selected+1]?.id??filtered[selected-1]?.id)
  }
  function chooseModel(m:LocalModel){
    const reason=unavailable(m)
    if(reason)toast(reason)
    else if(m.id===current&&!request.add)close()
    else apply(m)
  }
  function keyboard(e:KeyboardEvent){
    if(e.nativeEvent.isComposing||e.keyCode===229){e.stopPropagation();return}
    if(e.altKey)return
    const typing=e.target===input.current
    if(e.key==='Escape'&&removing){
      confirm(undefined);input.current?.focus()
    }else if(e.key==='Escape'&&typing&&query){
      search('');resetCursor()
    }else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='f'||!typing&&e.key==='/'){
      input.current?.focus();input.current?.select()
    }else if(typing&&filtered.length&&(e.key==='ArrowDown'||e.key==='ArrowUp')){
      const next=selected<0?(e.key==='ArrowDown'?0:filtered.length-1):selected+(e.key==='ArrowDown'?1:-1)
      resetCursor(filtered[Math.max(0,Math.min(next,filtered.length-1))].id)
    }else if(typing&&e.key==='Enter'&&active&&!busy&&!e.repeat&&!removing){
      chooseModel(active)
    }else return
    e.preventDefault();e.stopPropagation()
  }
  async function forget(m:LocalModel){
    if(used.includes(m.id))return toast('该模型正在工作流中使用，请先更换')
    setBusy(true)
    const ok=await native<boolean>('forgetModel',m.id)
      .catch((err:Error)=>{toast(err.message);return false}).finally(()=>setBusy(false))
    if(!ok)return
    setModels(read('models',models).filter(old=>old.id!==m.id))
    if(favorites.has(m.id))toggleStar(m.id)
    if(family&&!local.some(item=>item.id!==m.id&&item.family===family))setFamily('')
    if(format&&!local.some(item=>item.id!==m.id&&extension(item)===format))setFormat('')
    const position=filtered.indexOf(m)
    resetCursor(filtered[position+1]?.id??filtered[position-1]?.id)
    result('索引已移除，本地源文件已保留')
    input.current?.focus()
  }
  async function ingest(fromFolder=false){
    setBusy(true);confirm(undefined);result('')
    type Scan={added:LocalModel[];duplicates:number;skipped:number}
    const batch=await native<Scan|null>('pickModels',{folder:fromFolder,kind:fromFolder?undefined:importing})
      .catch((err:Error)=>{toast(err.message);return null}).finally(()=>setBusy(false))
    if(!batch)return
    // A background download may have completed while the native file picker was open.
    const latest=read('models',models).filter(m=>!m.example)
    const known=new Map(latest.map(m=>[m.id,m]))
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
      setModels([...fresh,...latest.filter(m=>!ids.has(m.id))])
      if(!request.node&&fromFolder)choose('all')
      resetFilters(fresh.find(m=>!request.node||m.kind===kind)?.id)
    }
    result(`新增 ${fresh.length-refreshed} 个模型${refreshed?'，刷新 '+refreshed+' 个':''}${batch.duplicates?'，重复 '+batch.duplicates+' 个':''}${batch.skipped?'，跳过 '+batch.skipped+' 项':''}${request.node&&fresh.length&&!fresh.some(m=>m.kind===kind)?'。当前分类没有匹配项，请在模型库中检查分类。':''}`)
  }
  if(online)return <Modal title="在线模型" width={900} icon={Download} close={close}>
    <Online preferred={kind} {...downloads} back={()=>{
      if(transfer.state==='done'&&transfer.model&&beforeOnline.current!==transfer.model){
        if(request.node&&transfer.model.kind!==request.kind)result('已安装到'+kinds[transfer.model.kind]+'分类，可在模型库查看')
        else{
          if(!request.node)choose(transfer.model.kind)
          returnScroll.current=undefined
          resetFilters(transfer.model.id)
        }
      }
      browse(false)
    }}/>
  </Modal>
  const title=request.node?'选择'+(request.kind==='lora'?' LoRA':request.kind==='vae'?' VAE':'底模'):kind==='lora'?'LoRA 库':'模型库'
  return <Modal title={title} width={850} icon={kind==='lora'?Layers:Box} close={close}>
    <div className="model-library" onKeyDown={keyboard}>
      <div className="lib-bar">
        <label className="search"><Search size={16}/>
          <input ref={input} placeholder="搜索名称、系列或文件名" aria-label="搜索本地模型" role="searchbox" aria-controls="local-model-list" value={query}
            aria-describedby="model-keys" onChange={e=>{search(e.target.value);resetCursor()}}/>
          {query?<button className="icon" title="清空搜索" onClick={()=>{search('');resetCursor();input.current?.focus()}}><X size={14}/></button>:<kbd>Ctrl F</kbd>}
        </label>
        <button className="btn push" disabled={busy} onClick={()=>ingest(true)}><FolderPlus size={16}/>扫描文件夹</button>
        <button className="btn" disabled={busy} onClick={()=>ingest()}><Upload size={16}/>导入{importing?kinds[importing]:'模型'}</button>
        <button className="btn primary online-btn" disabled={busy} onClick={()=>{
          confirm(undefined);beforeOnline.current=transfer.model;returnScroll.current=list.current?.scrollTop;browse(true)
        }}><Download size={16}/>{downloadLabel(transfer)}</button>
      </div>
      {!request.node&&<div className="lib-tabs">
        {(['all',...Object.keys(kinds)] as (ModelKind|'all')[]).map(k=><button className={kind===k?'chosen':''} key={k} aria-pressed={kind===k} onClick={()=>{choose(k);resetCursor()}}>
          {k==='all'?'全部':kinds[k]}<small>{k==='all'?local.length:local.filter(m=>m.kind===k).length}</small></button>)}
      </div>}
      <div className="lib-filters">
        <select value={family} aria-label="筛选系列" className={family?'chosen':''} onChange={e=>{setFamily(e.target.value);resetCursor()}}>
          <option value="">全部系列</option>{families.map(f=><option key={f}>{f}</option>)}
        </select>
        <select value={format} aria-label="筛选格式" className={format?'chosen':''} onChange={e=>{setFormat(e.target.value);resetCursor()}}>
          <option value="">全部格式</option>{formats.map(f=><option key={f}>{f}</option>)}
        </select>
        <button aria-pressed={onlyStars} onClick={()=>{filterStars(!onlyStars);resetCursor()}}><Heart size={14} fill={onlyStars?'currentColor':'none'}/>仅收藏</button>
        {refining&&<button className="lib-reset" onClick={()=>resetFilters()}>清除筛选</button>}
        {hasCurrent&&<button className="lib-reset" onClick={()=>resetFilters(current)}>定位当前</button>}
        <span role="status" className="push">共 {filtered.length} 项</span>
        <select value={order} aria-label="模型排序" onChange={e=>{sort(e.target.value as Order);resetCursor()}}>
          {Object.entries(orderings).map(([key,label])=><option value={key} key={key}>{label}</option>)}
        </select>
      </div>
      {removing?<div className="info-line lib-confirm" role="alert">
        <Trash2 size={15}/><strong title={removing.relativePath||removing.filename}>{removing.name}</strong>
        <span>仅移除索引，保留本地文件</span>
        <button className="btn push" disabled={busy} autoFocus onClick={()=>{confirm(undefined);input.current?.focus()}}>取消</button>
        <button className="btn" disabled={busy} onClick={()=>forget(removing)}>确认移除</button>
      </div>:report&&<div className="info-line" role="status">{report}<button className="icon push" title="关闭提示" onClick={()=>result('')}><X size={15}/></button></div>}
      <div className="library-list" id="local-model-list" ref={list}>
        {!filtered.length&&<div className="empty">
          {onlyStars?<Heart size={28}/>:<HardDrive size={28}/>}
          <strong>{refining?'没有匹配的模型':importing?'暂无'+kinds[importing]+'模型':'尚未导入模型'}</strong>
          {refining?<><span>{onlyStars?'点击模型旁的爱心即可收藏。':'试试其他关键词或筛选条件。'}</span>
            <button className="btn" onClick={()=>resetFilters()}>清除筛选</button></>:
            <span>扫描本地文件夹、导入模型文件，或从在线模型下载。</span>}
        </div>}
        {rows.map(m=>{
          const starred=favorites.has(m.id)
          const reason=unavailable(m)
          return <div className={'model-row'+(m.id===current?' current':'')+(m.id===active?.id?' highlight':'')} key={m.id}>
            <Cover model={m}/><div className="model-id">
              <strong title={m.name}>{m.name}</strong>
              <small title={m.relativePath||m.filename}>{m.relativePath||m.filename}</small>
            </div>
            <span className="tag" title={m.origin?m.origin.repo+'/'+m.origin.path+' · '+m.origin.revision:undefined}>{source(m)}</span>
            <span className="meta">{m.family}<br/>{formatSize(m.size)}</span>
            {!request.node?<select title="模型分类" value={m.kind} disabled={busy} onChange={e=>{
              confirm(undefined)
              if(used.includes(m.id)){toast('请先在画布中更换该模型');return}
              setModels(models.map(old=>old.id===m.id?{...m,kind:e.target.value as ModelKind}:old))
            }}>{Object.entries(kinds).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>:<span className="type-name">{kinds[m.kind]}</span>}
            <div className="lib-actions">
              <button className="icon" disabled={busy} aria-pressed={starred} title={starred?'取消收藏':'收藏模型'} onClick={()=>toggleStar(m.id)}><Heart size={16} fill={starred?'currentColor':'none'}/></button>
              <button disabled={busy} className="icon" title="移除索引" onClick={()=>{
                if(used.includes(m.id))return toast('该模型正在工作流中使用，请先更换')
                confirm(m.id);result('')
              }}><Trash2 size={15}/></button>
            </div>
            <button className="btn apply" title={reason} disabled={busy||!!reason} onClick={()=>chooseModel(m)}>
              {reason?m.kind==='text_encoder'&&extension(m)==='safetensors'?'组件':'仅索引':
                m.id===current?<><Check size={14}/>当前</>:request.node?'选择':m.kind==='lora'?<><Plus size={14}/>叠加</>:'使用'}
            </button>
          </div>
        })}
      </div>
      <div className="local-hint">
        <HardDrive size={16}/><span>{busy?'正在更新模型索引…':`已索引 ${local.length} 个本地模型`} · 推理仅支持 safetensors</span>
        <span id="model-keys">搜索框内 ↑ ↓ 选择 · Enter 使用</span>
        {pages>1&&<div className="lib-pages push">
          <button className="icon" title="上一页" disabled={!page} onClick={()=>resetCursor(filtered[(page-1)*pageSize].id)}><ChevronLeft size={16}/></button>
          {page+1} / {pages}
          <button className="icon" title="下一页" disabled={page+1===pages} onClick={()=>resetCursor(filtered[(page+1)*pageSize].id)}><ChevronRight size={16}/></button>
        </div>}
      </div>
    </div>
  </Modal>
}
