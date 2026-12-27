import {
  useEffect, useRef, useState, Box, Check, ChevronDown, Cloud, Download, FolderOpen,
  HardDrive, Info, LockKeyhole, Monitor, RotateCcw, Scan, Settings2, Workflow
} from './vendor'
import { formatSize, type LocalModel } from './catalog'
import { Companions } from './Companions'
import { Environment, type EnvironmentProps } from './Environment'
import { downloading, type Downloads } from './download'
import type { Mode } from './workflows'
import { autoComponent, imageFamily, imageSplit, type Runtime, type GPU, type Config } from './local'
import { native } from './native'
import { Modal, Switch } from './ui'
import './settings.css'

type Preferences = {dots:boolean;map:boolean;save:boolean}
type SettingsProps = {
  initialTab?:Tab; rt?:Runtime; gpu?:GPU; options:Config; setOptions:(next:(current:Config)=>Config)=>void
  mode:Mode; base?:LocalModel; downloads:Downloads; environment:EnvironmentProps&{info:()=>Promise<void>}
  prefs:Preferences; toggle:(key:keyof Preferences)=>void
  close:()=>void; cloud:()=>void; busy:boolean; loaded:boolean
  detect:(choose?:boolean)=>Promise<string>; scan:()=>Promise<string>
  probe:()=>Promise<string>; release:()=>Promise<string>
  models:LocalModel[]; h3:boolean
}
type Release = {available:boolean;current:string;version:string;notes:string;bytes:number}
const tabs = [
  ['local','本地推理',Monitor],['models','模型组件',Box],
  ['canvas','工作台',Workflow],['updates','在线升级',Download]
] as const
type Tab = typeof tabs[number][0]
const gib = (n:number)=>(n/1024).toFixed(1)

export function Settings({mode,base,downloads,environment,initialTab,rt,gpu,options,setOptions,prefs,toggle,close,cloud,busy,loaded,detect,scan,probe,release,models,h3}:SettingsProps){
  const [tab,select]=useState<Tab>(initialTab??'local')
  const [version,setVersion]=useState('')
  const [update,setUpdate]=useState<Release>()
  const [pending,wait]=useState(false)
  const [status,report]=useState({text:'',error:false})
  const installing=useRef(false)
  const device=gpu?.devices.find(d=>d.index===options.device)
  const [packing,pack]=useState(false)
  const locked=busy||pending||packing||environment.busy
  const split=imageSplit(base,options)
  function onBusy(active:boolean){installing.current=active;pack(active)}
  const family=h3?'MiniMax H3':'Wan 2.1'
  const change=(patch:Partial<Config>)=>setOptions(prev=>{
    const next={...prev,...patch}
    if(patch.imageFamily&&imageFamily(base,prev)!==imageFamily(base,next))
      return {...next,imageVae:'',clipL:'',clipG:''}
    return next
  })
  useEffect(()=>{
    native<string>('version').then(setVersion).catch((err:Error)=>report({text:err.message,error:true}))
  },[])

  async function perform(message:string,action:()=>Promise<string>){
    wait(true)
    report({text:message,error:false})
    try {
      report({text:await action(),error:false})
    } catch (err) {
      report({text:(err as Error).message,error:true})
    } finally {
      wait(false)
    }
  }
  function check(){
    setUpdate(undefined)
    return perform('正在读取并验证更新清单…',async()=>{
      const info=await native<Release>('checkUpdate')
      setUpdate(info)
      return info.available?'新版本清单签名已验证':'已是最新版本'
    })
  }
  function install(info:Release){
    installing.current=true
    return perform('正在下载并校验安装包，请稍候…',async()=>{
      try {
        await native('installUpdate',info.version)
        return '正在启动安装程序…'
      } finally {
        installing.current=false
      }
    })
  }
  function component(label:string,key:'clipL'|'clipG'|'imageVae'|'wanVae'|'h3Vae'|'wanEncoder'|'h3Encoder'){
    const kind=key.endsWith('Encoder')||key.startsWith('clip')?'text_encoder':'vae'
    const list=models.filter(m=>m.id.startsWith('local:')&&m.kind===kind&&/\.safetensors$/i.test(m.filename))
    const auto=mode==='image'?(split?'请选择配套文件':'使用底模内置组件'):'自动匹配 · '+(autoComponent(models,h3,kind)?.filename||'未找到配套文件')
    const value=options[key]
    const current=list.find(m=>m.id===value)
    return <label className="cfg-field">
      <span>{label}</span>
      <select disabled={locked} value={value} title={value?current?.filename||'索引失效，请重新选择':auto} onChange={e=>change({[key]:e.target.value})}>
        <option value="">{auto}</option>
        {value&&!current&&<option disabled value={value}>文件已移除，请重新选择</option>}
        {list.map(m=><option key={m.id} value={m.id}>{m.relativePath||m.filename}</option>)}
      </select>
    </label>
  }
  return <Modal title="工作台设置" icon={Settings2} width={698} close={()=>{if(!installing.current)close()}}>
    <div className="cfg-tabs" role="group" aria-label="设置分类">
      {tabs.map(([id,label,Icon])=><button key={id} aria-pressed={tab===id} disabled={pending||packing}
        onClick={()=>{select(id);report({text:'',error:false})}}><Icon size={16}/>{label}</button>)}
    </div>
    <div key={tab} className="modal-body cfg-body">
      {tab==='local'&&<>
        <div className="cfg-line">
          <h3>CUDA 设备</h3>
          <span className={'cfg-state '+(gpu?.available&&device?'ready':'')}>{!gpu?'检测中':gpu.available&&device?'已检测到':'设备不可用'}</span>
          <button className="btn push" disabled={locked} onClick={()=>perform('正在重新检测…',async()=>{const message=await detect();await environment.info();return message})}><RotateCcw size={14}/>重新检测</button>
        </div>
        <div className="cfg-device">
          <div className="cfg-line">
            <label className="cfg-gpu">
              <select aria-label="推理显卡" disabled={locked||!gpu?.devices.length} value={options.device} onChange={e=>change({device:+e.target.value})}>
                {!device&&<option disabled value={options.device}>{gpu?.devices.length?'请选择显卡':'未选择显卡'}</option>}
                {gpu?.devices.map(d=><option key={d.index} value={d.index}>GPU {d.index} · {d.name}</option>)}
              </select>
              <ChevronDown size={15}/>
            </label>
            {device&&<span className="push">显存 <strong>{device.usedMiB==null?'—':gib(device.usedMiB)} / {gib(device.totalMiB)} GiB</strong></span>}
          </div>
          {device?.usedMiB!=null&&<div className="cfg-meter"><i style={{width:Math.min(100,device.usedMiB/device.totalMiB*100)+'%'}}/></div>}
          <div className="cfg-versions">
            <span>驱动 <b>{gpu?.driver||'—'}</b></span>
            <span title="显卡驱动支持的 CUDA 版本上限">支持 CUDA <b>{gpu?.cuda||'—'}</b></span>
            <span>Toolkit <b>{gpu?.toolkit||'—'}</b></span>
            <span>PyTorch <b>{rt?.torch||'—'}</b></span>
          </div>
          {gpu?.warning&&<p className="cfg-warning">{gpu.warning}</p>}
        </div>
        <div className="cfg-line">
          <h3>ComfyUI {rt?.comfy}</h3>
          <button className="btn push" disabled={locked} onClick={()=>perform('请选择安装目录…',()=>detect(true))}><FolderOpen size={15}/>选择目录</button>
          <button className="btn primary" disabled={locked||!device||!gpu?.available||!rt?.found}
            onClick={()=>perform('正在启动推理引擎并验证 CUDA…',probe)}><Scan size={15}/>验证 CUDA</button>
        </div>
        {rt?.found?<div className="cfg-paths">
          <span>引擎目录</span><code>{rt.root}</code>
          <span>Python</span><code>{rt.python}</code>
        </div>:<p className="cfg-warning">{rt?.message||'正在查找 ComfyUI 和 CUDA 版 PyTorch…'}</p>}
        <p className="cfg-trust"><Info size={14}/>验证和生成会执行上述 Python 环境中的 ComfyUI，请只使用可信安装目录。</p>
        <Environment {...environment} busy={locked}/>
        <div className="cfg-row">
          <div>低显存模式<small>减小生图时的显存占用，生视频时自动启用</small></div>
          <Switch label="低显存模式" value={options.lowMemory} set={lowMemory=>change({lowMemory})}/>
        </div>
        <div className="cfg-row">
          <div>完成后自动释放显存<small>{loaded?'本地引擎已加载':'当前未驻留模型'} · 关闭后可复用推理进程</small></div>
          <button className="btn push" disabled={!loaded||locked} onClick={()=>perform('正在释放显存…',release)}>释放显存</button>
          <Switch label="完成后自动释放显存" value={options.autoRelease} set={autoRelease=>change({autoRelease})}/>
        </div>
      </>}
      {tab==='models'&&<>
        <div className="cfg-line"><HardDrive size={17}/><h3>已索引 {models.filter(m=>!m.example).length} 个本地模型</h3>
          <button className="btn push" disabled={locked||!rt?.found} onClick={()=>perform('正在扫描引擎模型目录…',scan)}><Scan size={15}/>重新扫描</button></div>
        {mode==='video'&&<label className="cfg-field"><span>视频系列</span>
          <select disabled={locked} value={options.videoFamily} onChange={e=>change({videoFamily:e.target.value as Config['videoFamily']})}>
            <option value="auto">自动匹配{options.videoFamily==='auto'&&base?' · '+family:''}</option>
            <option value="minimax">MiniMax H3</option><option value="wan">Wan 2.1</option>
          </select>
        </label>}
        <Companions {...{mode,base,models,options,change,downloads,onBusy}} busy={busy||pending||environment.busy||packing}/>
        <h3>手动选择本地组件</h3>
        {mode==='image'?<>
          {component('图像 VAE','imageVae')}
          {component('CLIP-L','clipL')}
          {imageFamily(base,options)==='sdxl'&&component('CLIP-G','clipG')}
        </>:<>
          {component('视频 VAE',h3?'h3Vae':'wanVae')}
          {component('文本编码器',h3?'h3Encoder':'wanEncoder')}
          <div className="note">{h3?'MiniMax H3 生成 24 fps 静音视频，仅使用正向提示词。请关闭所有 LoRA，宽高自动对齐到 32 的倍数。':'Wan 2.1 支持正向、负向提示词和多组 LoRA，宽高自动对齐到 16 的倍数。'}</div>
        </>}
      </>}
      {tab==='canvas'&&<>
        <h3>画布与保存</h3>
        {([['dots','显示画布点阵'],['map','显示小地图'],['save','在本机自动保存工作流']] as const).map(([key,label])=>
          <div key={key} className="cfg-row">{label}<Switch value={prefs[key]} set={()=>toggle(key)} label={label}/></div>)}
        <h3>云端算力</h3>
        <div className="cfg-row"><div>Matr Verse<small>连接工作区，选择云端模板并管理任务</small></div>
          <button className="btn" onClick={cloud}><Cloud size={16}/>配置云端算力</button></div>
      </>}
      {tab==='updates'&&<>
        <div className="cfg-row">
          <div><h3>Matr Studio {version&&'v'+version}</h3><small>Windows x64 · 稳定版</small></div>
          <button className={'btn '+(!update?.available?'primary':'')} disabled={pending} onClick={check}><RotateCcw size={15}/>检查更新</button>
        </div>
        {update?.available&&<section className="cfg-release">
          <div className="cfg-line"><h3>可升级至 v{update.version}</h3><span className="hint">{formatSize(update.bytes)}</span></div>
          <p>{update.notes}</p>
          <small>请先保存工作流。确认后将下载并校验安装包，退出客户端并启动安装程序。</small>
          <button className="btn primary" disabled={locked||downloading(downloads.transfer)} onClick={()=>install(update)}><Download size={15}/>确认下载并安装 v{update.version}</button>
        </section>}
        <p className="cfg-trust"><LockKeyhole size={15}/>更新清单使用 Ed25519 签名，安装前会核对文件大小和 SHA-256。</p>
        <p className="note">默认从 GitHub 公开仓库 XiaoZhengRS/Matr-Studio 获取稳定版，无需登录或安装 Git。可通过 MATR_UPDATE_FEED 指定其他更新源。</p>
      </>}
    </div>
    <div className="modal-foot cfg-foot">
      <div role="status" className={status.error?'cfg-warning':status.text?'cfg-result':'hint'}>
        {pending?<i/>:status.error?<Info size={15}/>:status.text?<Check size={15}/>:null}
        <span>{status.text||'设置自动保存到本机'}</span>
      </div>
      <button className="btn push" disabled={installing.current} onClick={close}>完成</button>
    </div>
  </Modal>
}
