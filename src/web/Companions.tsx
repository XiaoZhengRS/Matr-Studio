import { useEffect, useState, Check, Download, Layers, LockKeyhole, Pause, Play } from './vendor'
import { formatSize, type LocalModel } from './catalog'
import { autoComponent, imageFamily, imageSplit, type Config } from './local'
import { downloading, type Downloads } from './download'
import { native, read, write } from './native'
import type { Mode } from './workflows'
import './companions.css'

type Props = {
  mode:Mode; base?:LocalModel; models:LocalModel[]; options:Config; change:(patch:Partial<Config>)=>void
  downloads:Downloads; busy:boolean; onBusy:(busy:boolean)=>void
}
type Provider = 'modelscope'|'hf'
type Family = 'sd15'|'sdxl'|'minimax'|'wan'
type Role = 'vae'|'text_encoder'|'clip_l'|'clip_g'
type Key = 'imageVae'|'clipL'|'clipG'|'wanVae'|'wanEncoder'|'h3Vae'|'h3Encoder'
type File = {
  provider:Provider; repo:string; path:string; size:number; sha256:string; revision?:string
  role:Role; kind:'vae'|'text_encoder'
}
type Plan = {items:File[]; total:number}
type Row = File & {key:Key; bound?:LocalModel; local?:LocalModel; required:boolean; stale:boolean}
const families = {sd15:'SD 1.5',sdxl:'SDXL',minimax:'MiniMax H3',wan:'Wan 2.1'}
const labels = {vae:'VAE',clip_l:'CLIP-L',clip_g:'CLIP-G',text_encoder:'文本编码器'}
const keys:Record<Family,Partial<Record<Role,Key>>> = {
  sd15:{vae:'imageVae',clip_l:'clipL'}, sdxl:{vae:'imageVae',clip_l:'clipL',clip_g:'clipG'},
  minimax:{vae:'h3Vae',text_encoder:'h3Encoder'}, wan:{vae:'wanVae',text_encoder:'wanEncoder'}
}
const available = (model?:LocalModel)=>model&&native<boolean>('modelAvailable',{id:model.id})

export function Companions(props:Props){
  const {base,mode,options,change,busy,downloads}=props
  const [installing,lock]=useState(false)
  const image=mode==='image'
  const auto=image?options.imageFamily==='auto':options.videoFamily==='auto'
  const family=image?imageFamily(base,options):
    options.videoFamily!=='auto'?options.videoFamily:base?.family==='MiniMax H3'?'minimax':'wan'
  const known=!auto||base?.family===families[family]
  return <>
    {image&&<div className="comp-selectors"><label className="cfg-field"><span>图像架构</span>
      <select disabled={busy||installing||downloading(downloads.transfer)} value={options.imageFamily}
        onChange={e=>change({imageFamily:e.target.value as Config['imageFamily']})}>
        <option value="auto">自动匹配{auto&&known?' · '+families[family]:''}</option>
        <option value="sd15">SD 1.5</option><option value="sdxl">SDXL</option>
      </select>
    </label>
    <label className="cfg-field"><span>底模类型</span>
      <select disabled={busy||downloading(downloads.transfer)} value={options.imageLayout}
        onChange={e=>change({imageLayout:e.target.value as Config['imageLayout']})}>
        <option value="auto">自动匹配{base?(base.component==='diffusion_model'?' · 分体':' · 整合'):''}</option>
        <option value="checkpoint">整合底模</option><option value="split">分体 · UNet</option>
      </select>
    </label></div>}
    {!base?<p className="cfg-trust">在画布选择本地底模后，即可安装配套组件。</p>:
      !known?<p className="cfg-warning">无法自动匹配 {base.family} 的组件，请确认底模支持的{image?'图像架构':'视频系列'}后手动选择。</p>:
      <Pack key={base.id+family+options.imageLayout} {...props} family={family} running={installing}
        onBusy={active=>{lock(active);props.onBusy(active)}}/>}
  </>
}

function Pack({family,mode,base,models,options,change,downloads,busy,onBusy,running}:Props & {family:Family;running:boolean}){
  const [provider,source]=useState<Provider>(()=>read<string>('hubProvider','modelscope')==='hf'?'hf':'modelscope')
  const [token,auth]=useState('')
  const [rows,list]=useState<Row[]>([])
  const [checking,check]=useState(true)
  const [choices,select]=useState<Partial<Record<Role,boolean>>>({})
  const [error,warn]=useState('')
  const [paused,pause]=useState(false)
  const [current,step]=useState<{item:File;index:number;count:number}>()
  const embedded=mode==='image'&&!imageSplit(base,options)
  const t=downloads.transfer
  const locked=busy||running||downloading(t)

  // A preview only consults the built-in manifest. No token or hub requests before Install.
  useEffect(()=>{
    if(running)return
    let live=true
    check(true)
    async function inspect(){
      const plan=await native<Plan>('componentPlan',{family,provider,kinds:Object.keys(keys[family]),preview:true})
      return Promise.all(plan.items.map(async item=>{
        const key=keys[family][item.role]!
        const id=options[key]
        const candidate=id?models.find(m=>m.id===id&&m.kind===item.kind):
          mode==='video'?autoComponent(models,family==='minimax',item.kind):undefined
        const bound=await available(candidate)?candidate:undefined
        const match=!bound?models.find(m=>m.kind===item.kind&&m.origin?.sha256===item.sha256&&m.size===item.size):undefined
        const local=await available(match)?match:undefined
        const stale=!!(id||candidate)&&!bound
        const pair=family==='sdxl'&&item.role!=='vae'&&(options.clipL||options.clipG)
        return {...item,key,bound,local,stale,required:!embedded||stale||!!pair}
      }))
    }
    inspect().then(items=>{if(live)list(items)}).catch(e=>{
      if(live){list([]);warn((e as Error).message)}
    }).finally(()=>{if(live)check(false)})
    return ()=>{live=false}
  },[options,models,provider,running])

  const selected=rows.filter(row=>!row.bound&&(choices[row.role]??row.required))
  const remote=selected.filter(row=>!row.local)
  const total=remote.reduce((n,row)=>n+row.size,0)
  const complete=rows.length>0&&rows.every(row=>!!row.bound||!row.required)
  function toggle(role:Role,checked:boolean){
    const pair=family==='sdxl'&&role!=='vae'
    select({...choices,...(pair?{clip_l:checked,clip_g:checked}:{[role]:checked})})
    warn('');pause(false)
  }
  async function install(){
    if(locked||checking||!selected.length)return
    onBusy(true);pause(false);warn('')
    const patch:Partial<Config>={}
    const bind=(role:Role,model:LocalModel)=>{
      patch[keys[family][role]!]=model.id
      change({...patch})
    }
    try{
      for(const row of selected)if(row.local){
        if(!await available(row.local))throw new Error('本地文件已被移除，请重新检查配套组件。')
        bind(row.role,row.local)
      }
      if(!remote.length)return
      const kinds=remote.map(row=>row.role)
      const plan=await native<Plan>('componentPlan',{family,provider,kinds,token:token.trim()})
      for(const [index,item] of plan.items.entries()){
        step({item,index:index+1,count:plan.items.length})
        const {repo,path,kind}=item
        const result=await downloads.start({provider,repo,path,kind,token:token.trim()})
        if(result?.state==='paused'){pause(true);return}
        if(result?.state!=='done'||!result.model)throw new Error(result?.error||'组件下载未完成，请重试。')
        if(!result.verified||result.model.origin?.sha256!==item.sha256||result.model.kind!==kind)
          throw new Error(labels[item.role]+' 文件与清单不符，未绑定。')
        bind(item.role,result.model)
      }
    }catch(e){warn((e as Error).message)}
    finally{step(undefined);onBusy(false)}
  }
  const active=current&&t.path===current.item.path&&t.repo===current.item.repo
  const percent=active&&t.total?Math.min(100,100*(t.received??0)/t.total):undefined
  const Action=paused?Play:total?Download:Check
  return <section className="companions" aria-label="配套组件">
    <div className="comp-row">
      <h3><Layers size={15}/>{families[family]} 配套组件</h3>
      <span className="comp-base" title={base?.filename}>{base?.filename}</span>
      {complete&&!checking&&!running&&<span className="comp-ready"><Check size={14}/>{embedded&&rows.some(row=>!row.bound)?'可用内置组件':'已配齐'}</span>}
    </div>
    {embedded&&<p>默认使用底模内置组件。勾选可改用外部文件{family==='sdxl'?'，两个 CLIP 需配套使用':''}。</p>}
    {checking&&!rows.length&&<p role="status">正在检查本地组件…</p>}
    {rows.map(row=>{
      const filename=row.bound?.filename||row.local?.filename||row.path.split('/').pop()
      const title=row.bound?.relativePath||row.local?.relativePath||row.repo+'/'+row.path
      return <label key={row.role} className="comp-file" title={title}>
        <input type="checkbox" disabled={locked||checking||!!row.bound} checked={!!row.bound||selected.includes(row)}
          onChange={e=>toggle(row.role,e.target.checked)}/>
        <b>{labels[row.role]}</b>
        <span>{filename}</span>
        <span>{formatSize(row.bound?.size??row.size)}</span>
        <em className={row.bound?'comp-ready':row.stale?'comp-warn':''}>
          {row.bound?'已配置':row.local?'可复用':row.stale?'已失效':row.required?'待安装':'可选'}
        </em>
      </label>
    })}
    {running?<div className="comp-live">
      <div className="comp-row" role="status">
        {current?<><b>{current.index}/{current.count} · {labels[current.item.role]}</b>
          {active&&t.state==='verifying'?'正在校验 SHA-256':active&&t.state==='downloading'?
            <span>{formatSize(t.received??0)} / {formatSize(t.total||current.item.size)}{t.speed?' · '+formatSize(t.speed)+'/s':''}</span>:'正在准备…'}
          {percent!=null&&<b className="push">{percent.toFixed(1)}%</b>}
          {active&&t.state==='downloading'&&<button className="btn" onClick={downloads.cancel}><Pause size={14}/>暂停</button>}
        </>:total?'正在核对远程文件和版本…':'正在绑定本地组件…'}
      </div>
      <progress aria-label="当前组件下载进度" max={100} value={percent}/>
    </div>:rows.some(row=>!row.bound)&&<div className="comp-row comp-actions">
      <select aria-label="配套组件下载来源" disabled={locked} value={provider} onChange={e=>{
        const next=e.target.value as Provider
        source(next);auth('');warn('');pause(false);void write('hubProvider',next)
      }}>
        <option value="modelscope">魔搭 ModelScope</option><option value="hf">Hugging Face</option>
      </select>
      <label className="comp-token"><LockKeyhole size={14}/>
        <input type="password" autoComplete="new-password" maxLength={4096} spellCheck={false} disabled={locked}
          placeholder="临时令牌（可选）" aria-label="临时访问令牌，不保存" value={token} onChange={e=>auth(e.target.value)}/>
      </label>
      {total>0&&<b>{formatSize(total)}</b>}
      <button className="btn primary" disabled={locked||checking||!selected.length} onClick={install}>
        <Action size={14}/>{paused?'继续安装':!total&&selected.length?'绑定本地组件':'一键安装所选'}
      </button>
    </div>}
    {paused&&<p role="status">下载已暂停。已安装的组件会保留，继续下载请使用原来源。</p>}
    {error&&<p role="alert" className="comp-warn">{error}</p>}
  </section>
}
