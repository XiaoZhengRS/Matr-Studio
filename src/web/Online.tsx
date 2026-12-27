import {
  useEffect, useRef, useState, Box, Check, ChevronLeft, ChevronRight, Cloud, Download,
  FolderOpen, HardDrive, Heart, Info, Layers, LockKeyhole, Pause, Search, X
} from './vendor'
import { formatSize, type LocalModel, type ModelKind } from './catalog'
import { native, read, write } from './native'
import { kinds } from './workflows'
import './online.css'

const providers = {modelscope:'魔搭 ModelScope', hf:'Hugging Face'} as const
const directories:Record<ModelKind,string> = {
  checkpoint:'checkpoints', lora:'loras', vae:'vae', text_encoder:'text_encoders', controlnet:'controlnet'
}
type Provider = keyof typeof providers
export type Transfer = {
  state:'idle'|'preparing'|'downloading'|'verifying'|'done'|'failed'|'paused'
  provider?:string; repo?:string; path?:string; kind?:ModelKind; received?:number; total?:number
  speed?:number; error?:string; model?:LocalModel; verified?:boolean
}
export type Start = {provider:Provider;repo:string;path:string;kind:ModelKind;token:string}
type Props = {
  preferred:ModelKind|'all'; back:()=>void; transfer:Transfer
  start:(request:Start)=>void; cancel:()=>void
}
type Folder = {path:string;free?:number}
type Repo = {id:string;downloads?:number;likes?:number;task?:string}
type Weight = {repo:string;path:string;size:number;sha256?:string;revision:string}
type Listing = {repo:string;files:Weight[]}
const labels = {
  idle:'',preparing:'正在准备',downloading:'正在下载',verifying:'正在校验',
  done:'已加入本地模型库',paused:'已暂停',failed:'下载失败'
}
const counts = new Intl.NumberFormat('zh-CN',{notation:'compact',maximumFractionDigits:1})
const direct = (q:string)=>/^https?:\/\//i.test(q)||/^[^/\s]+\/[^/\s]+\/?$/.test(q)
const filename = (path:string)=>path.split('/').pop()!
const sharded = (path:string)=>/-\d+-of-\d+\.safetensors$/i.test(path)

function infer(file:Weight,preferred:Props['preferred']):ModelKind {
  const match = (value:string) => {
    if (/control[-_ ]?net/i.test(value))return 'controlnet'
    if (/lora|lycoris/i.test(value))return 'lora'
    if (/text[-_ ]?encoder|umt5|clip_[gl]|qwen3vl/i.test(value))return 'text_encoder'
    if (/vae|^ae\.safetensors$/i.test(value))return 'vae'
    if (/checkpoints?\/|diffusion_models?\/|unet\//i.test(value))return 'checkpoint'
  }
  return match(file.path)??match(file.repo)??(preferred==='all'?'checkpoint':preferred)
}

function Status({transfer:t,back,cancel,locate}:{transfer:Transfer;back:()=>void;cancel:()=>void;locate?:()=>void}){
  if(t.state==='idle')return null
  const progress=t.total?Math.min(100,100*(t.received??0)/t.total):0
  const busy=['preparing','downloading','verifying'].includes(t.state)
  const text=t.state==='failed'?t.error||'请重新选择文件后重试':
    t.state==='done'?(t.verified?'SHA-256 校验通过':'已完成文件检查')+(t.model?' · '+kinds[t.model.kind]:''):
    t.state==='paused'?'重新选择同一文件和目录可续传':
    t.state==='verifying'?'检查文件完整性，请稍候':
    [formatSize(t.received??0)+(t.total?' / '+formatSize(t.total):''),t.speed?formatSize(t.speed)+'/s':'','关闭面板后继续下载'].filter(Boolean).join('  ·  ')
  return <div className={'hub-status '+t.state}>
    <div className="hub-row">
      <strong role="status">{t.state==='done'?<Check size={16}/>:t.state==='failed'?<Info size={16}/>:null}{labels[t.state]}</strong>
      <span className="hub-name" title={[t.repo,t.path].filter(Boolean).join('/')}>{t.path&&filename(t.path)}</span>
      {t.state==='downloading'&&!!t.total&&<b>{progress.toFixed(1)}%</b>}
      {(t.state==='preparing'||t.state==='downloading')&&<button className="btn" onClick={cancel}><Pause size={13}/>暂停</button>}
      {t.state==='done'&&<button className="btn" onClick={back}>返回本地库</button>}
      {locate&&(t.state==='paused'||t.state==='failed')&&<button className="btn" onClick={locate}>定位文件</button>}
    </div>
    {busy&&<progress max={100} value={t.total&&t.state==='downloading'?progress:undefined} aria-label="模型下载进度"/>}
    <p title={text}>{text}</p>
  </div>
}

export function Online({preferred,back,transfer,start,cancel}:Props){
  const [provider,source]=useState<Provider>(()=>(transfer.provider??read('hubProvider','modelscope'))==='hf'?'hf':'modelscope')
  const [q,query]=useState('')
  const [credentials,showCredentials]=useState(false)
  // Each source uses its own short-lived value. Never write either secret to the app state.
  const [tokens,setTokens]=useState({modelscope:'',hf:''})
  const [directory,folder]=useState<Folder>()
  const [folderError,setFolderError]=useState('')
  const [choosing,choose]=useState(false)
  const [result,results]=useState<{term:string;items:Repo[]}>()
  const [listing,open]=useState<Listing>()
  const [selected,select]=useState<Weight>()
  const [kind,category]=useState<ModelKind>(preferred==='all'?'checkpoint':preferred)
  const [error,warn]=useState('')
  const [pending,loading]=useState('')
  const [filter,refine]=useState('')
  const request=useRef(0)
  const scroll=useRef<HTMLDivElement>(null)
  const token=tokens[provider].trim()
  const busy=['preparing','downloading','verifying'].includes(transfer.state)
  const match=selected&&transfer.repo===selected.repo&&transfer.path===selected.path&&transfer.provider===provider
  const same=match&&(!transfer.kind||transfer.kind===kind)
  const resume=same&&transfer.state==='paused'
  const installed=same&&transfer.state==='done'&&transfer.model?.origin?.revision===selected?.revision
  const missingSpace=selected&&directory?.free!=null&&selected.size-(same?(transfer.received??0):0)>directory.free
  const visible=listing?.files.filter(file=>file.path.toLowerCase().includes(filter.trim().toLowerCase()))??[]
  const installKind=busy?transfer.kind:selected?kind:undefined
  const installPath=directory?.path&&installKind?directory.path.replace(/[\\/]+$/,'')+'\\'+directories[installKind]:directory?.path
  const canLocate=transfer.repo&&transfer.path&&!match&&!pending&&
    (transfer.provider==='hf'||transfer.provider==='modelscope')
  const term=q.trim()
  const suggestions=preferred==='lora'?['SDXL LoRA','Wan LoRA','SD 1.5 LoRA']:
    ['SDXL','Stable Diffusion 1.5','Wan 2.1','MiniMax H3','LoRA']

  async function getFolder(op:'directory'|'choose'){
    choose(true)
    try{
      const selected=await native<Folder|null>('hub',{op})
      if(selected){folder(selected);setFolderError('')}
    }catch(e){setFolderError((e as Error).message)}
    finally{choose(false)}
  }
  useEffect(()=>()=>{request.current++},[])
  useEffect(()=>{void getFolder('directory')},[transfer.model?.id])

  function reset(next:Provider){
    request.current++
    source(next);void write('hubProvider',next);results(undefined);open(undefined);select(undefined)
    showCredentials(false);warn('');loading('')
  }
  function pick(file:Weight,from:Provider){
    select(file)
    const existing=transfer.provider===from&&transfer.repo===file.repo&&transfer.path===file.path
    category(existing&&transfer.kind?transfer.kind:infer(file,preferred))
  }
  async function fetchList(op:'search'|'files',value:string,from=provider,target?:string){
    const id=++request.current
    warn('');loading(op==='search'?'正在搜索模型…':'正在读取仓库文件…')
    select(undefined);open(undefined);refine('')
    if(op==='search')results(undefined)
    try{
      const auth={op,provider:from,token:tokens[from].trim()}
      if(op==='search'){
        const {items}=await native<{items:Repo[]}>('hub',{...auth,q:value})
        if(id===request.current)results({term:value,items})
      }else{
        const {files}=await native<{files:Weight[]}>('hub',{...auth,repo:value})
        if(id!==request.current)return
        open({repo:files[0]?.repo||value,files})
        const file=files.find(f=>f.path===target)??files.find(f=>!sharded(f.path)&&infer(f,'all')===preferred)??files.find(f=>!sharded(f.path))??files[0]
        if(target&&!files.some(f=>f.path===target))warn('文件已从仓库移除，请重新选择。')
        else if(file)pick(file,from)
      }
    }catch(e){if(id===request.current)warn((e as Error).message)}
    finally{
      if(id===request.current){loading('');if(scroll.current)scroll.current.scrollTop=0}
    }
  }
  function submit(value:string){
    if(!value||pending)return
    if(/^https?:\/\//i.test(value)){
      try{
        const url=new URL(value)
        if(url.username||url.password||url.protocol!=='https:')throw Error()
        const host=url.hostname.replace(/^www\./,'')
        const owner=host==='huggingface.co'||host==='hf.co'?'hf':host==='modelscope.cn'?'modelscope':null
        if(owner&&owner!==provider){warn('请先切换来源至 '+providers[owner]+'，再打开此仓库。');return}
        value=value.split(/[?#]/,1)[0]
      }catch{warn('请粘贴不含凭据的 HTTPS 模型主页地址。');return}
    }
    if(direct(value)){
      results(undefined)
      void fetchList('files',value)
    }else void fetchList('search',value)
  }
  function locate(){
    if(!canLocate)return
    const from=transfer.provider as Provider
    reset(from);query(transfer.repo!)
    void fetchList('files',transfer.repo!,from,transfer.path)
  }
  function install(file:Weight){
    start({provider,repo:file.repo,path:file.path,kind,token})
  }

  return <section className="hub">
    <div className="hub-tools">
      <div className="hub-row">
        <button className="hub-link" onClick={back}><ChevronLeft size={16}/>本地模型库</button>
        <i className="sep"/>
        <div className="hub-sources" role="group" aria-label="下载来源">
          {(Object.keys(providers) as Provider[]).map(p=><button key={p} aria-pressed={provider===p}
            onClick={()=>{if(p!==provider)reset(p)}}>
            {p==='hf'?<Heart size={15}/>:<Cloud size={16}/>}{providers[p]}
          </button>)}
        </div>
        <button className="hub-link push" aria-expanded={credentials} onClick={()=>showCredentials(!credentials)}>
          <LockKeyhole size={15}/>{token?'已填写令牌':'访问令牌'}
        </button>
      </div>
      <form className="hub-search" onSubmit={e=>{e.preventDefault();submit(term)}}>
        {credentials&&<div className="hub-row hub-token">
          <label className="search"><LockKeyhole size={14}/>
            <input type="password" aria-label={providers[provider]+' 访问令牌'} autoComplete="new-password"
              value={tokens[provider]} onChange={e=>setTokens({...tokens,[provider]:e.target.value})}
              placeholder={providers[provider]+' 访问令牌（可选）'} spellCheck={false} maxLength={4096}/>
            {token&&<button type="button" className="icon" title="清除令牌" onClick={()=>setTokens({...tokens,[provider]:''})}><X size={15}/></button>}
          </label>
          <small>仅用于所选来源，离开此面板后清除</small>
        </div>}
        <div className="hub-row">
          <label className="search"><Search size={17}/>
            <input aria-label="搜索在线模型" autoFocus spellCheck={false} value={q} maxLength={512}
              onChange={e=>query(e.target.value)} placeholder="输入关键词、作者/仓库名，或粘贴模型主页地址"/>
            {q&&<button type="button" title="清空搜索" className="icon" onClick={()=>{query('');reset(provider)}}><X size={15}/></button>}
          </label>
          <button className="btn primary" disabled={!term||!!pending}>{direct(term)?'打开仓库':'搜索'}</button>
        </div>
      </form>
      {error&&<div className="hub-row hub-warning" role="alert"><Info size={15}/><span>{error}</span>
        <button className="icon push" title="关闭提示" onClick={()=>warn('')}><X size={15}/></button></div>}
    </div>
    <div className="hub-browser" ref={scroll}>
      {pending?<div className="empty" role="status"><i className="hub-loader"/>{pending}</div>:
        listing?<div className="hub-contents">
          <div className="hub-row hub-caption">
            <button className="hub-link" onClick={()=>{select(undefined);open(undefined);warn('')}}><ChevronLeft size={15}/>{result?'搜索结果':'返回'}</button>
            <strong className="hub-name" title={listing.repo}>{listing.repo}</strong>
            <span>{listing.files.length} 个文件</span>
            {listing.files.length>4&&<label className="search"><Search size={14}/><input aria-label="筛选文件" placeholder="筛选文件" value={filter} onChange={e=>{
              const next=e.target.value
              refine(next)
              if(selected&&!selected.path.toLowerCase().includes(next.trim().toLowerCase()))select(undefined)
            }}/></label>}
          </div>
          {listing.files.length?<div className="hub-files">
            <div className="hub-list" role="group" aria-label="仓库文件">
              {visible.map(file=><button key={file.path} className="hub-row hub-file" aria-pressed={file===selected}
                onClick={()=>pick(file,provider)} title={file.path}>
                <i>{file===selected&&<Check size={11}/>}</i>
                <span className="hub-name">{filename(file.path)}
                  {file.path.includes('/')&&<small>{file.path.slice(0,file.path.lastIndexOf('/'))}</small>}
                </span>
                <small>{file.size?formatSize(file.size):'大小未知'}</small>
              </button>)}
              {!visible.length&&<div className="empty">没有匹配的文件</div>}
            </div>
            <div className="hub-install">
              {selected?<><strong title={selected.path}>{filename(selected.path)}</strong>
                <label>模型分类<select value={kind} onChange={e=>category(e.target.value as ModelKind)}>
                  {Object.entries(kinds).map(([k,v])=><option key={k} value={k}>{v}</option>)}
                </select></label>
                <small title={selected.sha256||''}><Info size={14}/>{selected.sha256?'完成后核对 SHA-256':'来源未提供 SHA-256'}</small>
                {sharded(selected.path)?<small className="hub-caution">这是分片权重，单个文件无法直接推理。</small>:
                  kind==='controlnet'?<small className="hub-caution">当前工作流仅支持索引 ControlNet。</small>:
                  kind==='checkpoint'&&/(^|\/)(unet|transformer|diffusion_models)\//i.test(selected.path)?<small className="hub-caution">这是独立扩散模型，不能作为 SD 整合底模使用。</small>:null}
                {missingSpace&&<small className="hub-caution">剩余空间可能不足，续传时会重新检查。</small>}
                <button className="btn primary" onClick={()=>install(selected)} disabled={busy||choosing||!directory}>
                  <Download size={15}/>{installed?'重新校验':resume?'继续下载':same&&transfer.state==='failed'?'重新尝试':'下载并安装'}{selected.size?' · '+formatSize(selected.size):''}
                </button>
              </>:<p>请从左侧选择一个文件</p>}
            </div>
          </div>:<div className="empty"><Box size={28}/><strong>未找到可下载的 .safetensors 文件</strong>请选择其他仓库</div>}
        </div>:result?<div className="hub-results">
          <div className="hub-row hub-caption"><strong className="hub-name">{result.term}</strong><span>{result.items.length} 个结果</span></div>
          {result.items.map(r=><button key={r.id} className="hub-row hub-repo" onClick={()=>fetchList('files',r.id)}>
            <i>{/lora/i.test(r.id)?<Layers size={18}/>:<Box size={18}/>}</i>
            <span className="hub-name" title={r.id}>{r.id}{r.task&&<small>{r.task}</small>}</span>
            {r.downloads!=null&&<small title="下载次数"><Download size={14}/>{counts.format(r.downloads)}</small>}
            {r.likes!=null&&<small title="喜欢"><Heart size={14}/>{counts.format(r.likes)}</small>}
            <ChevronRight size={16}/>
          </button>)}
          {!result.items.length&&<div className="empty"><Search size={26}/><strong>没有找到匹配的模型</strong>试试其他关键词，或切换来源后重新搜索</div>}
        </div>:<div className="hub-intro">
          <div><Cloud size={32}/><Download size={17}/></div>
          <h3>从 {providers[provider]} 找模型</h3>
          <p>选择仓库中的 .safetensors 文件，下载完成后即可在本地模型库中查看。</p>
          <div className="hub-row">{suggestions.map(s=><button key={s} onClick={()=>{query(s);submit(s)}}>{s}</button>)}</div>
        </div>}
    </div>
    {(transfer.state!=='done'||match)&&<Status transfer={transfer} back={back} cancel={cancel} locate={canLocate?locate:undefined}/>}
    <div className="hub-row hub-destination">
      <HardDrive size={16}/>安装目录
      <span className="hub-name" title={folderError||installPath}>{folderError||installPath||'正在读取…'}</span>
      {directory?.free!=null&&<small>可用 {formatSize(directory.free)}</small>}
      <button className="hub-link" disabled={busy||choosing} onClick={()=>getFolder('choose')}><FolderOpen size={15}/>更改目录</button>
    </div>
  </section>
}
