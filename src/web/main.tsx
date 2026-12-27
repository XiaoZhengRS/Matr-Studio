import { createRoot } from './vendor'
import { useState, useEffect, useRef, type MouseEvent } from './vendor'
import { ReactFlowProvider, useReactFlow, applyNodeChanges, applyEdgeChanges, type XYPosition } from './vendor'
import {
  Box, ChevronDown, CircleHelp, Cloud, Copy, Download, FileDown, FilePlus2, Film,
  FolderOpen, Heart, History, Image, Images, Layers, Monitor, Pencil, Play, Redo2, RotateCcw,
  Save, Settings2, Sparkles, Square, Trash2, Undo2, Workflow, ChevronUp, FileJson, ListVideo
} from './vendor'
import './styles.css'
import './dialogs.css'
import {
  connect, initialProject, newNode, readFlow, slim, spec, template, uid, type Flow, type FlowNode, type Inputs, type Kind, type Mode, type Output, type Project, type Signal
} from './workflows'
import { Canvas, Side, arranged, fitOptions } from './Canvas'
import { Studio, Modal, PopMenu, Switch, media, downloadMedia, type Menu, type MenuItem, type LibraryRequest, type Product } from './ui'
import { useDownloads, downloading } from './download'
import { Library } from './Library'
import { CloudDialog, type CloudDraft } from './Cloud'
import { Results, type Job } from './Results'
import {formatSize, type LocalModel} from './catalog'
import {useEnvironment} from './setup'
import {Settings} from './Settings'
import {defaults, hydrate, mergeInventory, miniMax, parameters, populate, type Config, type Runtime, type GPU} from './local'

import { native, read, write, report } from './native'
type Dialog='components'|'trust'|'library'|'settings'|'cloud'|'history'|'gallery'|'prompt'|'rename'|'media'|'help'|null
function Logo(){
  return <div className="logo">
    <svg viewBox="0 0 36 32" width="34" height="31" fill="none" aria-hidden>
      <path fill="#234acf" d="M2 27V6a3 3 0 0 1 5-2.2l11 10.3L29 3.8A3 3 0 0 1 34 6v21a2 2 0 0 1-2 2h-5V15.5L19.6 23a2.2 2.2 0 0 1-3.2 0L9 15.5V29H4a2 2 0 0 1-2-2"/>
      <path fill="#3774ff" d="M2 6a3 3 0 0 1 5-2.2l11 10.3L29 3.8a3 3 0 0 1 5 2.2v5.5L19.6 25.2a2.3 2.3 0 0 1-3.2 0L2 11.5z"/>
      <path fill="#739dff" d="M18 14.1 29 3.8a3 3 0 0 1 5 2.2v5.5l-9.7 9.2z"/>
    </svg>
    <span>Matr Studio</span>
  </div>
}
function StudioApp(){
  const api=useReactFlow<FlowNode>()
  const [project,setProject]=useState<Project>(()=>read('project',initialProject()))
  const mode=project.mode, flow=project[mode]
  const [models,replaceModels]=useState<LocalModel[]>(()=>read<LocalModel[]>('models',[]).filter(m=>!m.example))
  const downloads=useDownloads(replaceModels)
  const [options,setOptions]=useState<Config>(()=>({...defaults,...read('inference',{})}))
  const [rt,runtime]=useState<Runtime>()
  const [gpu,hardware]=useState<GPU>()
  const [loaded,retained]=useState(false)
  const [phase,stage]=useState('')
  const [products,collection]=useState<Product[]>([])
  const [viewing,view]=useState<Product>()
  const [testing,testingNow]=useState(false)
  const latest={image:products.find(p=>p.mode==='image'),video:products.find(p=>p.mode==='video')}
  const h3=miniMax(project.video,models,options)
  const card=gpu?.devices.find(d=>d.index===options.device)
  const [prefs,setPrefs]=useState(()=>read('prefs',{dots:true,map:true,save:true}))
  const [showSide,sidebar]=useState(innerWidth>=1170)
  const [find,search]=useState(0)
  const [dialog,open]=useState<Dialog>(null)
  const baseId=flow.nodes.find(n=>n.data.kind==='model')?.data.model
  const selectedBase=models.find(m=>m.id===baseId)
  const environment=useEnvironment(options.device,dialog==='settings'||dialog==='components',rt?.root,async()=>{
    await detect()
    await refreshStatus()
  })
  const [menu,popup]=useState<Menu>()
  const [toastMsg,say]=useState('')
  const [request,catalog]=useState<LibraryRequest>({kind:'all'})
  const [input,edit]=useState('')
  const [target,select]=useState('')
  const [display,show]=useState<Mode>('image')
  const [starred,stars]=useState<Record<string,boolean>>(()=>read('starred',{}))
  const [engine,compute]=useState<Output>('local')
  const [drafts,draft]=useState<Partial<Record<Mode,CloudDraft>>>(()=>read('drafts',{}))
  const [jobs,history]=useState<Job[]>(()=>read('jobs',[]))
  const [task,job]=useState<Job>()
  const [progress,step]=useState(0)
  const last=useRef({group:'',time:0})
  const toastTimer=useRef<number>(0)
  const undo=useRef<Flow[]>([]),redo=useRef<Flow[]>([])
  const close=()=>open(null)
  const toast=(s:string)=>{
    window.clearTimeout(toastTimer.current)
    say(s)
    toastTimer.current=window.setTimeout(()=>say(''),2850)
  }
  useEffect(()=>{if(dialog)say('')},[dialog])
  useEffect(()=>say(''),[mode])
  useEffect(()=>{
    const status=(e:Event)=>toast((e as CustomEvent).detail)
    window.addEventListener('matr-status',status)
    return ()=>window.removeEventListener('matr-status',status)
  },[])
  const save=async(silent=false)=>{
    const ok=await write('project',{mode,image:slim(project.image),video:slim(project.video)})
    if(!silent&&ok)toast('工作流已保存至本机')
  }
  useEffect(()=>{
    if(!prefs.save)return
    const timer=setTimeout(()=>save(true),170)
    function before(){save(true)}
    window.addEventListener('beforeunload',before)
    return ()=>{clearTimeout(timer);window.removeEventListener('beforeunload',before)}
  },[project,prefs.save])
  useEffect(()=>{write('prefs',prefs)},[prefs])
  useEffect(()=>{write('starred',starred)},[starred])
  useEffect(()=>{write('drafts',drafts)},[drafts])

  useEffect(()=>{write('inference',options)},[options])
  useEffect(()=>{write('jobs',jobs)},[jobs])
  function rememberModels(ms:LocalModel[]){
    replaceModels(ms)
    void write('models',ms)
  }
  async function scan(engineRoot=rt?.root){
    if(!engineRoot)throw Error('请先选择 ComfyUI 目录')
    const batch=await native<{added:LocalModel[];skipped:number}>('discover')
    const merged=mergeInventory(read<LocalModel[]>('models',[]).filter(m=>!m.example),batch.added)
    rememberModels(merged)
    setProject(p=>populate(p,merged))
    await write('scannedRoot',engineRoot)
    return `已索引 ${merged.length} 个本地模型${batch.skipped?'，跳过 '+batch.skipped+' 项':''}`
  }
  async function detect(choose=false){
    if(!choose)void native<GPU>('gpu').then(hardware).catch(report)
    const found=await native<Runtime|null>(choose?'chooseRuntime':'runtime')
    if(!found)return '已取消选择'
    runtime(found)
    if(!found.found)return found.message||'请指定带 CUDA 的 ComfyUI 环境'
    if(read('scannedRoot','')!==found.root||choose)return scan(found.root)
    return '已检测到本机 ComfyUI 环境'
  }
  async function probe(){
    if(!rt?.found)throw Error('请先指定 ComfyUI 目录')
    testingNow(true)
    try{
      const data=await native<{name:string;torch:string;comfy:string}>('probe',{trustedRoot:rt.root,trustedPython:rt.python,options:{device:options.device}})
      await write('trustedRuntime',[rt.root,rt.python])
      return `CUDA 可用 · ${data.name} · PyTorch ${data.torch} · ComfyUI ${data.comfy}`
    }finally{testingNow(false);void refreshStatus()}
  }
  async function release(){
    const r=await native<{canceled:boolean}>('release')
    retained(false)
    return r.canceled?'正在停止推理并释放显存':'已释放本地推理进程和显存'
  }
  const refreshProducts=()=>native<Product[]>('products').then(collection).catch(report)
  async function refreshStatus(){
    const s=await native<{loaded:boolean;phase:string;progress:number}>('localStatus')
    retained(s.loaded);stage(s.phase);step(s.progress)
  }
  useEffect(()=>{detect().catch(report)},[])
  useEffect(()=>{if(!dialog||dialog==='gallery'||dialog==='history')void refreshProducts()},[dialog])
  useEffect(()=>{
    let active=true
    let timer=0
    async function poll(){
      try {
        const value=await native<GPU>('gpu')
        if(active)hardware(value)
      }catch(e){if(active)report(e as Error)}
      if(active)timer=window.setTimeout(poll,task||dialog==='settings'?2500:8000)
    }
    void poll()
    return ()=>{active=false;clearTimeout(timer)}
  },[task,dialog,loaded])
  useEffect(()=>{
    if(!task&&!loaded)return
    const timer=setInterval(()=>refreshStatus().catch(report),task?500:5000)
    return ()=>clearInterval(timer)
  },[task,loaded])

  function change(fn:(current:Flow)=>Flow) {
    setProject(p=>({...p,[mode]:fn(p[mode])}))
  }
  function remember(group=''){
    const time=Date.now()
    if(!group||last.current.group!==group||time-last.current.time>650){
      undo.current=[...undo.current.slice(-49),flow]
      redo.current=[]
    }
    last.current={group,time}
  }
  function revert(forward=false){
    const item=(forward?redo:undo).current.pop()
    if(!item)return
    last.current.group=''
    ;(forward?undo:redo).current.push(flow)
    change(()=>item)
  }
  function update(id:string,patch:Partial<Inputs>,group?:string){
    remember(group?group+id:'')
    change(f=>({...f,nodes:f.nodes.map(n=>n.id===id?{...n,data:{...n.data,...patch}}:n)}))
  }
  function switchMode(next:Mode){
    if(next===mode)return
    undo.current=[];redo.current=[]
    setProject(p=>({...p,mode:next}))
  }
  function fit(){requestAnimationFrame(()=>requestAnimationFrame(()=>void api.fitView({...fitOptions,duration:220})))}
  function load(next:Mode,incoming:Flow){
    if(next!==mode)switchMode(next)
    else remember()
    setProject(p=>({...p,mode:next,[next]:incoming}))
    fit()
  }
  function add(kind:Kind,position?:XYPosition,preset?:Partial<Inputs>){
    const r=document.querySelector('.canvas')!.getBoundingClientRect()
    const center=api.screenToFlowPosition({x:r.x+r.width/2,y:r.y+r.height/2})
    let p=position??{x:center.x-spec(kind).width/2,y:center.y-132}
    if(!position)while(flow.nodes.some(n=>Math.abs(n.position.x-p.x)<10&&Math.abs(n.position.y-p.y)<10))p={x:p.x+26,y:p.y+26}
    const node=newNode(kind,p,mode)
    if(kind==='model')node.data.model=hydrate(template(mode),mode,models).nodes[0].data.model
    node.data={...node.data,...preset}
    remember()
    change(f=>({...f,nodes:[...f.nodes.map(n=>({...n,selected:false})),{...node,selected:true}]}))
    if(innerWidth<900)sidebar(false)
  }
  const clearTarget=(id:string)=>{
    remember();change(f=>({...f,nodes:f.nodes.filter(n=>n.id!==id),edges:f.edges.filter(e=>e.source!==id&&e.target!==id)}))
  }
  function nodeMenu(id:string,e:MouseEvent){
    const n=flow.nodes.find(n=>n.id===id)!
    const items:MenuItem[]=[
      {label:n.data.collapsed?'展开节点':'收起节点',icon:n.data.collapsed?ChevronDown:ChevronUp,run:()=>update(id,{collapsed:!n.data.collapsed})},
      {label:'重命名',icon:Pencil,run:()=>rename(id)},
      {label:'复制节点',icon:Copy,run:()=>add(n.data.kind,{x:n.position.x+32,y:n.position.y+36},n.data)},
      {label:'删除节点',icon:Trash2,danger:true,run:()=>clearTarget(id),key:'Del'},
    ]
    popup({x:e.clientX,y:e.clientY+5,items})
  }
  function pop(e:MouseEvent,items:MenuItem[]){
    const r=e.currentTarget.getBoundingClientRect()
    popup({x:r.left,y:r.bottom+6,items})
  }
  function rename(id=''){
    const n=flow.nodes.find(n=>n.id===id)
    select(id);edit(n?n.data.title||spec(n.data.kind).name:flow.name);open('rename')
  }
  async function importFile(){
    try {
      const raw=await native('openFlow')
      if(!raw)return
      const incoming=readFlow(JSON.stringify(raw))
      load(incoming.mode,incoming.flow)
      toast('工作流已打开')
    } catch {toast('请选择有效的 Matr Studio 工作流 JSON（5 MB 以内）')}
  }
  async function exportFile(){
    try {
      if(await native('exportFlow',{version:1,mode,flow:slim(flow)}))toast('工作流已导出')
    } catch(e){report(e as Error)}
  }
  const pick=(r:LibraryRequest)=>{catalog(r);open('library')}
  const chosen=flow.nodes.find(n=>n.id===request.node)
  const used=[...project.image.nodes,...project.video.nodes].flatMap(n=>[n.data.model||'',...(n.data.layers||[]).map(l=>l.model)])
  used.push(options.clipL,options.clipG,options.imageVae,options.h3Encoder,options.h3Vae,options.wanVae,options.wanEncoder)
  function apply(m:LocalModel){
    if(!m.filename.toLowerCase().endsWith('.safetensors'))return toast('当前仅支持使用 safetensors 权重推理')
    if(mode==='video'&&h3&&m.kind==='lora')return toast('MiniMax H3 暂不支持 LoRA，请选择 Wan 2.1')
    if(m.kind==='vae'&&!chosen){
      setOptions({...options,[mode==='image'?'imageVae':h3?'h3Vae':'wanVae']:m.id})
      close();toast('已在推理设置中选用 '+m.name);return
    }
    if(m.kind==='checkpoint'&&mode==='image'&&/^(MiniMax|Wan )/.test(m.family))
      return toast('视频模型请切换到生视频工作流')
    if(m.kind==='checkpoint'&&mode==='video'&&['SD 1.5','SDXL','Wan 2.2'].includes(m.family))
      return toast('请选择 MiniMax H3 或 Wan 2.1 文生视频底模')
    const item=chosen||flow.nodes.find(n=>n.data.kind===(m.kind==='vae'?'vae':'model'))
    const base=models.find(model=>model.id===item?.data.model)
    const mismatch=m.kind==='lora'&&base&&base.family!=='未识别'&&m.family!=='未识别'&&m.family!==base.family
    if(m.kind==='lora'){
      const layer={model:m.id,weight:.8,enabled:true}
      if(item){
        const layers=[...item.data.layers??[]]
        if(request.index!==undefined) layers[request.index]={...layers[request.index],model:m.id}
        else layers.unshift(layer)
        update(item.id,{layers})
      }else add('lora',undefined,{layers:[layer]})
    }else if (item){
      update(item.id,{model:m.id})
      if(m.kind==='checkpoint'&&mode==='video'&&['MiniMax H3','Wan 2.1'].includes(m.family))
        setOptions(p=>({...p,videoFamily:'auto'}))
    }
    else add(m.kind==='vae'?'vae':'model',undefined,{model:m.id})
    if(m.kind==='checkpoint'&&base?.id!==m.id){
      if(mode==='image')setOptions(p=>({...p,imageFamily:'auto',imageLayout:'auto',imageVae:'',clipL:'',clipG:''}))
      if(mode==='video'||m.component==='diffusion_model'){open('components');return}
    }
    close();if(mismatch){toast(`LoRA 系列为 ${m.family}，当前底模为 ${base.family}，请核对兼容性`);return}
    toast(`已选择 ${m.name}${engine==='cloud'?'，仅在本地工作流生效':''}`)
  }
  function star(m:string){
    stars(s=>({...s,[m]:!s[m]}))
    toast(starred[m]?'已取消收藏':'已收藏，可在作品库中查看')
  }
  function enlarge(m:Mode,product?:Product){view(product);show(m);open('media')}
  const assist=flow.nodes.find(n=>n.id===target)
  function findNodes(){sidebar(true);search(n=>n+1)}
  function arrange(){remember();change(f=>({...f,nodes:arranged(f,mode)}));fit()}
  function record(result:Job){
    history(prev=>[result,...prev.filter(j=>!result.runId||j.runId!==result.runId)].slice(0,50))
  }
  async function launch(confirmed=false){
    if(!flow.nodes.length)return toast('请先添加节点')
    if(environment.busy||!rt?.found||!card||!gpu?.available){open('settings');return}
    const start:Job={mode,id:uid(),flow:slim(flow),time:Date.now(),status:'done',demo:false}
    const args=parameters(mode,models,options,h3,selectedBase)
    if('imageFamily' in args&&((args.imageSplit&&(!args.vae||!args.clipL))||
      (args.imageFamily==='sdxl'&&!!args.clipL!==!!args.clipG))){
      open('components')
      setTimeout(()=>toast('请先配齐底模所需的 VAE 和文本编码器'),100)
      return
    }
    start.inference={...options}
    if(mode==='video'&&'textEncoder' in args){
      start.inference.videoFamily=args.videoFamily as Config['videoFamily']
      start.inference[h3?'h3Vae':'wanVae']=args.vae??''
      start.inference[h3?'h3Encoder':'wanEncoder']=args.textEncoder??''
    }
    if(mode==='video'&&(!('textEncoder' in args)||!args.vae||!args.textEncoder)){
      open('components')
      setTimeout(()=>toast('请在推理设置中选择文本编码器和视频 VAE'),100)
      return
    }
    const trusted=read<string[]>('trustedRuntime',[])
    if(!confirmed&&(trusted[0]!==rt.root||trusted[1]!==rt.python)){open('trust');return}
    job(start);step(1);stage('检查模型和显卡')
    try{
      const response=await native<{products:Product[];seconds:number}>('localRun',{
        trustedRoot:rt.root,trustedPython:rt.python,mode,options:args,flow:start.flow
      })
      record({...start,files:response.products.map(p=>p.file)})
      await refreshProducts()
      toast(`生成完成 · ${response.products.length} 个作品 · 推理 ${response.seconds.toFixed(1)} 秒`)
    }catch(e){
      const error=(e as Error).message
      const canceled=/^已停止|^已取消/.test(error)
      record({...start,status:canceled?'canceled':'failed',error})
      toast(error)
    }finally{
      job(undefined);step(0);stage('');void refreshStatus().catch(report)
    }
  }
  function run(){
    if(testing)return toast('正在检测 CUDA')
    if(task){release().then(toast).catch(report);return}
    if(engine==='cloud')open('cloud')
    else void launch()
  }
  function applyCloud(d:CloudDraft){
    draft(prev=>({...prev,[d.mode]:d}))
    compute('cloud')
  }
  function cloudResult(d:CloudDraft,r:{runId:string;status:'done'|'failed'|'canceled';files:string[];error?:string}){
    const previous=jobs.find(j=>j.runId===r.runId)
    record({id:previous?.id??uid(),mode:d.mode,flow:previous?.flow??slim(project[d.mode]),time:previous?.time??Date.now(),cloud:d,demo:false,...r})
    void refreshProducts()
  }
  function local(){compute('local');close();toast('已切换到本地算力')}
  function toggle(key:keyof typeof prefs){setPrefs(p=>({...p,[key]:!p[key]}))}
  useEffect(()=>{
    function keyboard(e:KeyboardEvent){
      if(dialog||menu||e.target instanceof HTMLElement&&e.target.closest('input,textarea,select,[contenteditable=true]'))return
      const ctrl=e.ctrlKey||e.metaKey, key=e.key.toLowerCase()
      if(ctrl&&key==='s')save()
      else if(ctrl&&key==='o')importFile()
      else if(ctrl&&key==='z')revert(e.shiftKey)
      else if(ctrl&&key==='y')revert(true)
      else if(ctrl&&key==='enter')run()
      else if(key==='/')findNodes()
      else if(!ctrl&&key==='f')fit()
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown',keyboard)
    return ()=>window.removeEventListener('keydown',keyboard)
  })
  return <Studio.Provider value={{downloads,models,mode,products,latest,phase,h3:mode==='video'&&h3,settings:()=>open('components'),progress:task?.mode===mode?progress:0,starred,update,menu:pop,openMenu:popup,nodeMenu,pick,enlarge,star,editPrompt:id=>{
    select(id);edit(flow.nodes.find(n=>n.id===id)?.data.prompt??'');open('prompt')
  },toast,add}}>
    <main>
      <header className="app-bar">
        <Logo/>
        <nav>
          <button className="active" onClick={fit}><Workflow/>创作工作台</button>
          <button onClick={()=>pick({kind:'all'})}><Box/>模型库{downloading(downloads.transfer)&&<i className="library-activity" title="正在下载模型"/>}</button>
          <button onClick={()=>pick({kind:'lora'})}><Layers/>LoRA 库</button>
          <button onClick={()=>open('history')}><History/>任务记录</button>
          <button onClick={()=>open('gallery')}><Images/>作品库</button>
        </nav>
        <div className="system">
          <div className="compute" aria-label="算力选择">
            <button className={'engine '+(engine==='local'?'selected'+(card&&rt?.found?'':' pending'):'')} onClick={local}><i/>本地算力</button>
            <button className={'engine '+(engine==='cloud'?'selected cloud':'')} onClick={()=>open('cloud')} title="Matr Verse 云端算力"><Cloud size={16}/>云端算力</button>
          </div>
          {engine==='local'?<button className="memory" title={card?card.name+' · 点击配置 CUDA':'配置本地环境'} onClick={()=>open('settings')}>
            {card?<><span><i style={{width:(card.usedMiB/card.totalMiB*100)+'%'}}/></span><b>显存 {(card.usedMiB/1024).toFixed(1)} / {(card.totalMiB/1024).toFixed(1)} GiB</b></>:gpu?'检查 CUDA':'检测显卡…'}</button>:
            <button className="memory" onClick={()=>open('cloud')}>Matr Verse</button>}
          <i className="sep"/>
          <button className="icon" title="帮助与快捷键" onClick={()=>open('help')}><CircleHelp size={19}/></button>
          <button className="icon" title="设置" onClick={()=>open('settings')}><Settings2 size={19}/></button>
        </div>
      </header>
      <div className="workspace">
        {showSide&&<Side toggle={()=>sidebar(false)} find={find} compact={innerHeight<850}/>}
        <div className="work-area">
          <header className="toolbar">
            <div className="work-tools">
              <button className="project" title="工作流菜单" onClick={e=>pop(e,[
                {label:'重命名',icon:Pencil,run:()=>rename()},
                {label:'打开工作流',icon:FolderOpen,key:'Ctrl O',run:()=>importFile()},
                {label:'导出 JSON',icon:FileJson,run:exportFile},
                {label:'恢复示例',icon:RotateCcw,run:()=>{load(mode,hydrate(template(mode),mode,models));toast('已恢复示例，可撤销')}},
                {label:'新建空白工作流',icon:FilePlus2,run:()=>load(mode,{name:'未命名工作流',nodes:[],edges:[]})}
              ])}><Workflow size={17}/><strong>{flow.name}</strong><ChevronDown size={14}/></button>
              <i className="sep"/>
              <button className="tool" title="打开工作流 (Ctrl+O)" onClick={()=>importFile()}><FolderOpen size={16}/><span>打开</span></button>
              <button className="tool" title="保存至本机 (Ctrl+S)" onClick={()=>save()}><Save size={16}/><span>保存</span></button>
              <button className="tool" title="导出 JSON" onClick={exportFile}><FileDown size={16}/><span>导出</span></button>
              <i className="sep"/>
              <button className="icon" title="撤销 (Ctrl+Z)" disabled={!undo.current.length} onClick={()=>revert()}><Undo2 size={17}/></button>
              <button className="icon" title="重做 (Ctrl+Y)" disabled={!redo.current.length} onClick={()=>revert(true)}><Redo2 size={17}/></button>
            </div>
            <div className="tabs">
              <button className={mode==='image'?'chosen':''} onClick={()=>switchMode('image')}><Image size={16}/>生图</button>
              <button className={mode==='video'?'chosen':''} onClick={()=>switchMode('video')}><Film size={16}/>生视频</button>
            </div>
            <div className="run-zone">
              {loaded&&!task&&!testing?<button className="queue" title="释放本地模型和显存" onClick={()=>release().then(toast).catch(report)}><Monitor size={16}/>释放显存</button>:
                <button className="queue" title="推理设置" onClick={()=>open('settings')}><Settings2 size={16}/><span>{environment.busy?'配置中…':rt&&!rt.found?'安装推理环境':'推理设置'}</span></button>}
              <button className="queue queue-counter" title="任务记录" onClick={()=>open('history')}><ListVideo size={17}/><span>任务队列</span><b>{task?1:0}</b></button>
              <div className={'run '+(task?'stop':'')}>
                <button disabled={testing} title={task?'停止推理并释放显存':'运行工作流 (Ctrl+Enter)'} onClick={run}>{task?<><Square size={13} fill="currentColor"/>停止 {progress}%</>:<><Play size={14} fill="currentColor"/>{testing?'检测中':engine==='local'?'运行':'云端任务'}</>}</button>
                <button title="运行方式" onClick={e=>pop(e,[
                  {label:'本地算力',icon:Monitor,checked:engine==='local',run:local},
                  {label:'Matr Verse 云端算力',icon:Cloud,checked:engine==='cloud',run:()=>open('cloud')}
                ])}><ChevronDown size={15}/></button>
              </div>
            </div>
          </header>
          <Canvas flow={flow} showSide={showSide} toggle={()=>sidebar(!showSide)} find={findNodes}
            remember={remember} onNodesChange={changes=>change(f=>({...f,nodes:applyNodeChanges(changes,f.nodes)}))}
            onEdgesChange={changes=>change(f=>({...f,edges:applyEdgeChanges(changes,f.edges)}))}
            onConnect={c=>{
              remember()
              change(f=>({...f,edges:[...f.edges.filter(e=>e.target!==c.target||e.targetHandle!==c.targetHandle),connect(c.source,c.target,c.sourceHandle!.slice(4) as Signal)]}))
            }}
            removeEdge={id=>{remember();change(f=>({...f,edges:f.edges.filter(e=>e.id!==id)}))}}
            addAt={add} arrange={arrange} dots={prefs.dots} map={prefs.map} toggleMap={()=>toggle('map')}
            cloud={engine==='cloud'?drafts[mode]?.template??'选择模板':undefined} openCloud={()=>open('cloud')}/>
        </div>
      </div>
    </main>
    {menu&&<PopMenu data={menu} close={()=>popup(undefined)}/>}
    {toastMsg&&<div role="status" className="toast" onClick={()=>say('')}>{toastMsg}</div>}
    {dialog==='library'&&<Library request={request} current={chosen?(request.index==null?chosen.data.model:chosen.data.layers?.[request.index].model):undefined}
      setModels={rememberModels} close={close} apply={apply} used={used}/>}
    {dialog==='cloud'&&<CloudDialog mode={mode} value={drafts[mode]} prompt={flow.nodes.find(n=>n.data.kind==='positive')?.data.prompt??''}
      onSave={applyCloud} onResult={cloudResult} onLocal={local} onClose={close}/>}
    {(dialog==='gallery'||dialog==='history')&&<Results view={dialog} jobs={jobs} close={close} restore={j=>{
      load(j.mode,j.flow)
      if(j.cloud){applyCloud(j.cloud);open('cloud')}
      else {
        if(j.inference){
          const cfg=j.inference
          setOptions(p=>j.mode==='image'?{...p,imageVae:cfg.imageVae,imageFamily:cfg.imageFamily||'auto',imageLayout:cfg.imageLayout||'auto',clipL:cfg.clipL||'',clipG:cfg.clipG||''}:
            {...p,videoFamily:cfg.videoFamily,h3Vae:cfg.h3Vae,h3Encoder:cfg.h3Encoder,wanVae:cfg.wanVae,wanEncoder:cfg.wanEncoder})
        }
        local()
      }
      toast('已恢复任务中的工作流')
    }}/>}
    {dialog==='rename'&&<Modal title={target?'重命名节点':'重命名工作流'} width={420} close={close}>
      <form onSubmit={e=>{
        e.preventDefault();if(!input.trim())return
        if(target)update(target,{title:input.trim()})
        else{remember();change(f=>({...f,name:input.trim()}))}
        close()
      }}>
        <div className="modal-body"><input autoFocus className="full-input" maxLength={40} aria-label="名称" value={input} onFocus={e=>e.target.select()} onChange={e=>edit(e.target.value)}/></div>
        <div className="modal-foot"><button type="button" className="btn" onClick={close}>取消</button><button className="btn primary" disabled={!input.trim()}>确定</button></div>
      </form>
    </Modal>}
    {dialog==='prompt'&&assist&&<Modal title={spec(assist.data.kind).name} icon={Sparkles} close={close}>
      <div className="modal-body">
        <textarea className="big-prompt" value={input} onChange={e=>edit(e.target.value)} placeholder="输入文本" spellCheck={false} autoFocus/>
        {['positive','negative'].includes(assist.data.kind)&&<div className="chips">
          {(assist.data.kind==='negative'?['low quality','blurry','noise','watermark','bad anatomy','overexposed']:['anime style','cinematic lighting','film grain','soft sunlight','wide angle','4K','depth of field']).map(v=>
            <button key={v} className={input.includes(v)?'chosen':''} onClick={()=>edit(input.split(',').map(s=>s.trim()).includes(v)?input.split(',').map(s=>s.trim()).filter(s=>s!==v).join(', '):input+(input?', ':'')+v)}>{v}</button>)}
        </div>}
      </div>
      <div className="modal-foot"><span className="hint">{input.length} 字符</span><button className="btn push" onClick={close}>取消</button><button className="btn primary" onClick={()=>{update(target,{prompt:input});close()}}>应用</button></div>
    </Modal>}
    {dialog==='media'&&<Modal title={viewing?.file??(display==='image'?'夏日海风 · 示例图':'晴空海岸 · 示例视频')} width={display==='image'?680:1008} close={close}>
      <div className="viewer">{display==='image'?<img src={viewing?.url??media.image} alt={viewing?.file??'夏日海风'}/>:<video controls muted loop autoPlay src={viewing?.url??media.video}/>}</div>
      <div className="modal-foot"><span className="hint">{viewing?formatSize(viewing.bytes):display==='image'?'PNG · 1122 × 1402':'WebM · 960 × 540 · 24 fps · 4 秒'}</span>
        <button className="btn push" onClick={()=>star(viewing?.file??display)}><Heart size={16} fill={starred[viewing?.file??display]?'#ef6076':'none'}/>{starred[viewing?.file??display]?'已收藏':'收藏'}</button>
        <button className="btn primary" onClick={()=>viewing?native('exportProduct',viewing.file).then(ok=>{if(ok)toast('作品已另存')}).catch(report):downloadMedia(display)}><Download size={16}/>另存为</button></div>
    </Modal>}
    {dialog==='trust'&&<Modal title="确认本地推理环境" icon={Monitor} width={590} close={close}>
      <div className="modal-body">
        <div className="note">将启动以下目录中的 Python 与 ComfyUI 代码。请只运行你信任的安装。更换路径后将再次确认。</div>
        <div className="runtime-path"><b>ComfyUI</b>{rt?.root}<b>Python</b>{rt?.python}</div>
      </div>
      <div className="modal-foot">
        <button className="btn" onClick={()=>open('settings')}>更换环境</button><button className="btn push" onClick={close}>取消</button>
        <button className="btn primary" onClick={()=>{void write('trustedRuntime',[rt?.root,rt?.python]);close();void launch(true)}}>确认并运行</button>
      </div>
    </Modal>}
    {(dialog==='settings'||dialog==='components')&&<Settings mode={mode} base={selectedBase} downloads={downloads} environment={environment} initialTab={dialog==='components'?'models':'local'} rt={rt} gpu={gpu} options={options} setOptions={setOptions} prefs={prefs} toggle={toggle}
      close={close} cloud={()=>open('cloud')} busy={!!task||testing} loaded={loaded} detect={detect} scan={()=>scan()} probe={probe}
      release={release} models={models} h3={h3}/>}
    {dialog==='help'&&<Modal title="帮助与快捷键" icon={CircleHelp} width={468} close={close}>
      <div className="modal-body shortcuts">
        <div className="note">在节点库中点击或拖入节点，连接相同颜色的端口。双击标题可收起节点，右键打开节点菜单。</div>
        {[['搜索节点','/'],['移动画布','空格 + 拖动'],['缩放画布','滚轮'],['适应画布','F'],['打开 / 保存','Ctrl + O / S'],['撤销 / 重做','Ctrl + Z / Y'],['删除选中项','Delete'],['运行工作流','Ctrl + Enter']].map(([a,b])=>
        <p key={a}>{a}<kbd className="push">{b}</kbd></p>)}
      </div>
    </Modal>}
  </Studio.Provider>
}
createRoot(document.getElementById('root')!).render(<ReactFlowProvider><StudioApp/></ReactFlowProvider>)
