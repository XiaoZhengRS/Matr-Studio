import { createRoot } from './vendor'
import { useState, useEffect, useRef, type MouseEvent } from './vendor'
import { ReactFlowProvider, useReactFlow, applyNodeChanges, applyEdgeChanges, type XYPosition } from './vendor'
import {
  Box, ChevronDown, CircleHelp, Cloud, Copy, Download, FileDown, FilePlus2, Film,
  FolderOpen, History, Image, Images, Layers, Monitor, Pencil, Play, Redo2, RotateCcw,
  Save, Settings2, Sparkles, Square, Trash2, Undo2, Workflow, ChevronUp, FileJson, ListVideo,
  Search, Scan, LayoutGrid, PanelLeftOpen, Plus, Maximize2, Map, Dices, Clapperboard, ChevronLeft
} from './vendor'
import './styles.css'
import './dialogs.css'
import {
  activeBranch, connect, initialProject, newNode, readFlow, slim, spec, template, uid, type Flow, type FlowNode, type Inputs, type Kind, type Mode, type Output, type Project, type Signal
} from './workflows'
import { Canvas, Side, arranged, fitOptions } from './Canvas'
import { Studio, Modal, PopMenu, type Menu, type MenuItem, type LibraryRequest, type Product } from './ui'
import { components, editHistory, fragment, insertFragment, selectNodes, withoutItems } from './editing'
import { Commands, type Command } from './Commands'
import { PromptEditor } from './PromptEditor'
import { StoryDesk } from './StoryDesk'
import { storyboardFlow, type Story, type Shot } from './story'
import { useDownloads, downloading } from './download'
import { Library } from './Library'
import { CloudDialog, type CloudDraft } from './Cloud'
import { Results, MediaViewer, type Job } from './Results'
import type {LocalModel} from './catalog'
import {useEnvironment} from './setup'
import {Settings} from './Settings'
import {defaults, hydrate, mergeInventory, miniMax, parameters, populate, type Config, type Runtime, type GPU} from './local'

import { native, read, write, report } from './native'
type Dialog='commands'|'locate'|'components'|'trust'|'library'|'settings'|'cloud'|'history'|'gallery'|'prompt'|'rename'|'media'|'help'|null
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
  const generated=(m:Mode)=>products.find(p=>p.mode===m&&!p.file.startsWith('matr_import_'))
  const latest={image:generated('image'),video:generated('video')}
  const h3=miniMax(project.video,models,options)
  const card=gpu?.devices.find(d=>d.index===options.device)
  const [prefs,setPrefs]=useState(()=>read('prefs',{dots:true,map:true,save:true}))
  const [showSide,sidebar]=useState(innerWidth>=1170)
  const [compact,compactView]=useState(innerHeight<850)
  useEffect(()=>{
    const width=matchMedia('(max-width:1029px)')
    const height=matchMedia('(max-height:849px)')
    const resize=()=>{if(width.matches)sidebar(false)}
    const adapt=()=>compactView(height.matches)
    width.addEventListener('change',resize)
    height.addEventListener('change',adapt)
    return ()=>{width.removeEventListener('change',resize);height.removeEventListener('change',adapt)}
  },[])
  const [find,search]=useState(0)
  const [dialog,open]=useState<Dialog>(null)
  const [storyActive,showStory]=useState(false)
  const [link,linkShot]=useState<{id:string;title:string;mode:Mode;attach:(file:string)=>void;result?:string}>()
  const branch=activeBranch(flow,mode)
  const baseId=branch.model?.data.model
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
  const toastTimer=useRef<number>(0)
  const stacks=useRef({image:editHistory(),video:editHistory()})
  const stack=stacks.current[mode]
  const [clipboard,copyToClipboard]=useState<Flow>()
  const [locked,lock]=useState(false)
  const selected=flow.nodes.filter(n=>n.selected)
  const selectedEdges=flow.edges.filter(e=>e.selected)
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
    window.addEventListener('matr-flush',before)
    return ()=>{
      clearTimeout(timer)
      window.removeEventListener('beforeunload',before)
      window.removeEventListener('matr-flush',before)
    }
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
  function remember(group='',targetMode=mode,withComponents=false){
    const time=Date.now(),target=stacks.current[targetMode]
    if(!group||target.group!==group||time-target.time>650){
      if(target.undo.length>=50)target.undo.shift()
      target.undo.push({flow:project[targetMode],components:withComponents?components(targetMode,options):undefined})
      target.redo=[]
    }
    target.group=group
    target.time=time
  }
  function revert(forward=false){
    const item=(forward?stack.redo:stack.undo).pop()
    if(!item)return
    stack.group=''
    const other=forward?stack.undo:stack.redo
    other.push({flow,components:item.components?components(mode,options):undefined})
    if(item.components)setOptions(p=>({...p,...item.components}))
    change(()=>item.flow)
    if(!flow.nodes.length||!item.flow.nodes.some(n=>flow.nodes.some(o=>o.id===n.id)))fit()
  }
  function update(id:string,patch:Partial<Inputs>,group?:string){
    const node=flow.nodes.find(n=>n.id===id)
    if(!node||Object.entries(patch).every(([k,v])=>node.data[k as keyof Inputs]===v))return
    remember(group?group+id:'',mode,patch.model!==undefined&&id===branch.model?.id)
    change(f=>({...f,nodes:f.nodes.map(n=>n.id===id?{...n,data:{...n.data,...patch}}:n)}))
  }
  function switchMode(next:Mode){
    showStory(false)
    if(next===mode)return
    stack.group=''
    setProject(p=>({...p,mode:next}))
  }
  function fit(){requestAnimationFrame(()=>requestAnimationFrame(()=>void api.fitView({...fitOptions,duration:220})))}
  function load(next:Mode,incoming:Flow,withComponents=false){
    showStory(false)
    linkShot(undefined)
    stack.group=''
    remember('',next,withComponents)
    setProject(p=>({...p,mode:next,[next]:incoming}))
    fit()
  }
  function goStory(){
    showStory(true)
    linkShot(undefined)
    say('')
    void refreshProducts()
  }
  function sendShot(story:Story,shot:Shot,next:Mode,attach:(file:string)=>void){
    try{
      const incoming=storyboardFlow(story,shot,next,project[next])
      load(next,incoming)
      compute('local')
      linkShot({id:uid(),mode:next,attach,title:story.name+' · '+(shot.title||shot.scene.slice(0,30))})
    }catch(e){report(e as Error)}
  }
  function viewportCenter(){
    const r=document.querySelector('.canvas')!.getBoundingClientRect()
    return api.screenToFlowPosition({x:r.x+r.width/2,y:r.y+r.height/2})
  }
  function add(kind:Kind,position?:XYPosition,preset?:Partial<Inputs>){
    if(flow.nodes.length>=300)return toast('画布最多容纳 300 个节点')
    const center=viewportCenter()
    let p=position??{x:center.x-spec(kind).width/2,y:center.y-132}
    if(!position)while(flow.nodes.some(n=>Math.abs(n.position.x-p.x)<10&&Math.abs(n.position.y-p.y)<10))p={x:p.x+26,y:p.y+26}
    const node=newNode(kind,p,mode)
    if(kind==='model')node.data.model=hydrate(template(mode),mode,models).nodes[0].data.model
    node.data={...node.data,...preset}
    remember('',mode,kind==='model'&&!branch.model)
    change(f=>selectNodes({...f,nodes:[...f.nodes,node]},new Set([node.id])))
    if(innerWidth<1030)sidebar(false)
  }
  function locate(nodes:FlowNode[]){
    if(!nodes.length)return
    change(f=>selectNodes(f,new Set(nodes.map(n=>n.id))))
    if(innerWidth<1030)sidebar(false)
    requestAnimationFrame(()=>void api.fitView({...fitOptions,nodes,duration:240}))
  }
  function remove(nodes:FlowNode[],edges:Flow['edges']=[]){
    if(!nodes.length&&!edges.length)return
    if(locked)return toast('请先解锁画布位置')
    remember()
    change(f=>withoutItems(f,nodes,edges))
  }
  function copy(nodes:FlowNode[]){
    if(!nodes.length)return
    copyToClipboard(fragment(flow,nodes))
    toast('已复制 '+nodes.length+' 个节点，可在两种画布中粘贴')
  }
  function paste(source=clipboard,center:XYPosition|undefined=viewportCenter(),duplicate=false){
    if(!source)return toast('请先复制画布节点')
    try{
      const next=insertFragment(flow,source,duplicate?undefined:center)
      remember()
      change(()=>next)
      if(innerWidth<1030)sidebar(false)
    }catch(e){report(e as Error)}
  }
  function duplicate(nodes:FlowNode[]){
    if(nodes.length)paste(fragment(flow,nodes),undefined,true)
  }
  function collapse(nodes:FlowNode[]){
    const ids=new Set(nodes.map(n=>n.id))
    const collapsed=nodes.some(n=>!n.data.collapsed)
    remember()
    change(f=>({...f,nodes:f.nodes.map(n=>ids.has(n.id)?{...n,data:{...n.data,collapsed}}:n)}))
  }
  function nodeMenu(id:string,e:MouseEvent){
    const n=flow.nodes.find(n=>n.id===id)!
    const nodes=n.selected?selected:[n]
    const label=nodes.length>1?nodes.length+' 个节点':'节点'
    const expand=nodes.every(node=>node.data.collapsed)
    const items:MenuItem[]=[{label:(expand?'展开':'收起')+label,icon:expand?ChevronDown:ChevronUp,run:()=>collapse(nodes)}]
    if(nodes.length===1)items.push({label:'重命名',icon:Pencil,run:()=>rename(id),key:'F2'})
    items.push(
      {label:'聚焦'+label,icon:Scan,run:()=>locate(nodes),key:'Shift F'},
      {label:'复制'+label,icon:Copy,run:()=>copy(nodes),key:'Ctrl C'},
      {label:'创建副本',icon:Plus,run:()=>duplicate(nodes),key:'Ctrl D'},
      {label:'删除'+label,icon:Trash2,danger:true,run:()=>remove(nodes),disabled:locked,key:'Del'},
    )
    popup({x:e.clientX,y:e.clientY+5,items,width:220})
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
    } catch(e){report(e as Error)}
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
    const item=chosen||branch.model
    const active=!item||item.id===branch.model?.id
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
    }
    else add(m.kind==='vae'?'vae':'model',undefined,{model:m.id})
    if(active&&m.kind==='checkpoint'&&base?.id!==m.id){
      if(mode==='video'&&['MiniMax H3','Wan 2.1'].includes(m.family))setOptions(p=>({...p,videoFamily:'auto'}))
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
  function arrange(){
    if(locked)return toast('请先解锁画布位置')
    const nodes=arranged(flow,mode)
    if(nodes.some((n,i)=>n.position.x!==flow.nodes[i].position.x||n.position.y!==flow.nodes[i].position.y)){
      remember()
      change(f=>({...f,nodes}))
    }
    fit()
  }
  function record(result:Job){
    history(prev=>[result,...prev.filter(j=>!result.runId||j.runId!==result.runId)].slice(0,50))
  }
  async function launch(confirmed=false){
    if(!flow.nodes.length)return toast('请先添加节点')
    if(environment.busy||!rt?.found||!card||!gpu?.available){open('settings');return}
    if(branch.model&&!selectedBase){
      pick({node:branch.model.id,kind:'checkpoint'})
      return
    }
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
      const result=response.products[0]?.file
      if(link?.mode===mode&&result)linkShot(current=>current?.id===link.id?{...current,result}:current)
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
    if(task)return toast('本地任务正在运行，可在任务记录中查看进度')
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
  function restore(j:Job){
    load(j.mode,j.flow,!!j.inference)
    if(j.cloud){applyCloud(j.cloud);open('cloud')}
    else {
      if(j.inference){
        const cfg={...defaults,...j.inference}
        setOptions(p=>({...p,...components(j.mode,cfg)}))
      }
      compute('local')
      close()
    }
    toast('已恢复任务中的工作流，可撤销')
  }
  function toggle(key:keyof typeof prefs){setPrefs(p=>({...p,[key]:!p[key]}))}
  function editPrompt(id:string){select(id);open('prompt')}
  function selectAll(){change(f=>selectNodes(f,new Set(f.nodes.map(n=>n.id))))}
  function commands(){
    const items:Command[]=[]
    if(branch.positive)items.push({label:'编辑正向提示词',keywords:'prompt 正面',icon:Sparkles,run:()=>editPrompt(branch.positive!.id)})
    if(branch.negative&&!(mode==='video'&&h3))items.push({label:'编辑负向提示词',keywords:'negative prompt 负面',icon:Sparkles,run:()=>editPrompt(branch.negative!.id)})
    if(branch.sampler)items.push({label:'更换随机种子',keywords:'seed 随机数',icon:Dices,run:()=>{
      const seed=Math.floor(Math.random()*4294967296)
      update(branch.sampler!.id,{seed})
      toast('采样种子已更新为 '+seed)
    }})
    if(selected.length)items.push(
      {label:'聚焦选中节点',icon:Scan,key:'Shift F',run:()=>locate(selected)},
      {label:'创建选中节点的副本',icon:Copy,key:'Ctrl D',run:()=>duplicate(selected)},
      {label:'复制选中节点',icon:Copy,key:'Ctrl C',run:()=>copy(selected)})
    if(clipboard)items.push({label:'粘贴画布节点',icon:Plus,key:'Ctrl V',run:()=>paste()})
    items.push(
      {label:'放大预览',icon:Maximize2,keywords:'查看最新作品',run:()=>enlarge(mode,latest[mode])},
      {label:'模型库',icon:Box,keywords:'导入本地底模',run:()=>pick({kind:'all'})},
      {label:'LoRA 库',icon:Layers,keywords:'叠加',run:()=>pick({kind:'lora'})},
      {label:'在线模型',icon:Download,keywords:'下载 魔搭 Hugging Face ModelScope',run:()=>pick({kind:'all',online:true})},
      {label:'配套下载与模型组件',icon:Box,keywords:'VAE CLIP 编码器',run:()=>open('components')},
      {label:'作品库',icon:Images,keywords:'收藏',run:()=>open('gallery')},
      {label:'任务记录',icon:History,keywords:'历史 恢复 进度',run:()=>open('history')},
      {label:'打开输出目录',icon:FolderOpen,keywords:'作品 文件夹',run:()=>native('openOutputs').catch(report)},
      {label:'切换到生图',icon:Image,key:'Ctrl 1',run:()=>switchMode('image')},
      {label:'切换到生视频',icon:Film,key:'Ctrl 2',run:()=>switchMode('video')},
      {label:'漫剧工作台',icon:Clapperboard,key:'Ctrl 3',keywords:'分镜 字幕 剧本',run:goStory},
      {label:'推理设置',icon:Settings2,keywords:'安装 CUDA GPU 升级',run:()=>open('settings')},
      {label:'Matr Verse 云端算力',icon:Cloud,run:()=>open('cloud')},
      {label:'打开工作流',icon:FolderOpen,key:'Ctrl O',run:importFile},
      {label:'保存工作流',icon:Save,key:'Ctrl S',run:()=>save()},
      {label:'导出工作流 JSON',icon:FileJson,run:exportFile},
      {label:'重命名工作流',icon:Pencil,run:()=>rename()},
      {label:'适应画布',icon:Scan,key:'F',run:fit},
      {label:'自动排列',icon:LayoutGrid,run:arrange},
      {label:showSide?'收起节点库':'展开节点库',icon:PanelLeftOpen,key:'Ctrl B',run:()=>sidebar(!showSide)},
      {label:(prefs.map?'隐藏':'显示')+'小地图',icon:Map,run:()=>toggle('map')},
      {label:'帮助与快捷键',icon:CircleHelp,key:'?',run:()=>open('help')})
    return items
  }
  useEffect(()=>{
    function keyboard(e:KeyboardEvent){
      if(dialog||menu||e.defaultPrevented||e.isComposing||e.keyCode===229||e.altKey||document.querySelector('.backdrop'))return
      const ctrl=e.ctrlKey||e.metaKey, key=e.key.toLowerCase()
      const field=e.target instanceof HTMLElement&&e.target.closest('input,textarea,select,[contenteditable=true]')
      const inline=field&&field.closest('.prompt')
      if(field&&!(ctrl&&key==='s'||inline&&ctrl&&key==='enter'))return
      if(storyActive&&!(ctrl&&['1','2','k','f'].includes(key)||key==='?'))return
      if(e.repeat&&!['z','y'].includes(key)){
        if(ctrl&&['s','o','d','enter'].includes(key))e.preventDefault()
        return
      }
      if(ctrl){
        if(key==='k')open('commands')
        else if(key==='3')goStory()
        else if(key==='f')open('locate')
        else if(key==='b')sidebar(!showSide)
        else if(key==='1'||key==='2')switchMode(key==='1'?'image':'video')
        else if(key==='a')selectAll()
        else if(key==='c'&&selected.length)copy(selected)
        else if(key==='d')duplicate(selected)
        else if(key==='v')paste()
        else if(key==='s')save()
        else if(key==='o')importFile()
        else if(key==='z')revert(e.shiftKey)
        else if(key==='y')revert(true)
        else if(key==='enter')run()
        else return
      }else if(key==='/')findNodes()
      else if(key==='?')open('help')
      else if(key==='f')e.shiftKey?locate(selected):fit()
      else if(key==='f2')rename(selected.length===1?selected[0].id:'')
      else if(key==='delete'||key==='backspace')remove(selected,selectedEdges)
      else if(key==='escape'&&showSide&&innerWidth<1030)sidebar(false)
      else if(key==='escape'&&(selected.length||selectedEdges.length))change(f=>selectNodes(f,new Set()))
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown',keyboard)
    return ()=>window.removeEventListener('keydown',keyboard)
  })
  return <Studio.Provider value={{downloads,models,mode,products,latest,phase,h3:mode==='video'&&h3,settings:()=>open('components'),progress:task?.mode===mode?progress:0,starred,update,menu:pop,openMenu:popup,nodeMenu,pick,enlarge,star,editPrompt,toast,add}}>
    <main>
      <header className="app-bar">
        <Logo/>
        <nav>
          <button className={storyActive?'':'active'} onClick={()=>{if(storyActive)showStory(false);else fit()}}><Workflow/>创作工作台</button>
          <button className={storyActive?'active':''} title="漫剧工作台 (Ctrl+3)" onClick={goStory}><Clapperboard/>漫剧工作台</button>
          <button onClick={()=>pick({kind:'all'})}><Box/>模型库{downloading(downloads.transfer)&&<i className="library-activity" title="正在下载模型"/>}</button>
          <button onClick={()=>pick({kind:'lora'})}><Layers/>LoRA 库</button>
          <button onClick={()=>open('history')}><History/>任务记录</button>
          <button onClick={()=>open('gallery')}><Images/>作品库</button>
        </nav>
        <div className="system">
          <button className="quick-open" title={(storyActive?'漫剧':'画布')+'快捷操作 (Ctrl+K)'} aria-label="快捷操作" onClick={()=>open('commands')}><Search size={16}/><span>快捷操作</span><kbd>Ctrl K</kbd></button>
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
      <StoryDesk active={storyActive} blocked={!!(dialog||menu)} refresh={refreshProducts} send={sendShot}
        palette={dialog==='commands'||dialog==='locate'?dialog:undefined} searchShots={()=>open('locate')} closePalette={close}/>
      <div className={'workspace'+(storyActive?' workspace-behind':'')} inert={storyActive} aria-hidden={storyActive}>
        {showSide&&<Side toggle={()=>sidebar(false)} find={find} compact={compact}/>}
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
              <button className="icon" title="撤销 (Ctrl+Z)" disabled={!stack.undo.length} onClick={()=>revert()}><Undo2 size={17}/></button>
              <button className="icon" title="重做 (Ctrl+Y)" disabled={!stack.redo.length} onClick={()=>revert(true)}><Redo2 size={17}/></button>
            </div>
            <div className="tabs">
              <button className={mode==='image'?'chosen':''} title="生图 (Ctrl+1)" onClick={()=>switchMode('image')}><Image size={16}/>生图</button>
              <button className={mode==='video'?'chosen':''} title="生视频 (Ctrl+2)" onClick={()=>switchMode('video')}><Film size={16}/>生视频</button>
            </div>
            <div className="run-zone">
              {loaded&&!task&&!testing?<button className="queue" title="释放本地模型和显存" onClick={()=>release().then(toast).catch(report)}><Monitor size={16}/>释放显存</button>:
                <button className="queue" title="推理设置" onClick={()=>open('settings')}><Settings2 size={16}/><span>{environment.busy?'配置中…':rt&&!rt.found?'安装推理环境':'推理设置'}</span></button>}
              <button className="queue queue-counter" title="任务记录" onClick={()=>open('history')}><ListVideo size={17}/><span>任务队列</span><b>{task?1:0}</b></button>
              <div className={'run '+(task?'stop':'')}>
                <button disabled={testing} title={task?'停止'+(task.mode==='image'?'生图':'生视频')+'并释放显存':'运行工作流 (Ctrl+Enter)'} onClick={()=>task?release().then(toast).catch(report):run()}>{task?<><Square size={13} fill="currentColor"/>停止 {progress}%</>:<><Play size={14} fill="currentColor"/>{testing?'检测中':engine==='local'?'运行':'云端任务'}</>}</button>
                <button title="运行方式" onClick={e=>pop(e,[
                  {label:'本地算力',icon:Monitor,checked:engine==='local',run:local},
                  {label:'Matr Verse 云端算力',icon:Cloud,checked:engine==='cloud',run:()=>open('cloud')}
                ])}><ChevronDown size={15}/></button>
              </div>
            </div>
          </header>
          {link&&link.mode===mode&&<div className="story-link">
            <button onClick={goStory}><ChevronLeft size={15}/>返回分镜</button>
            <span>{link.title}</span>
            {link.result?<button className="btn push" onClick={()=>{link.attach(link.result!);goStory()}}>将本次首件作品用于此镜</button>:
              <span className="push">已应用镜头参数，运行后可将作品送回分镜</span>}
          </div>}
          <Canvas flow={flow} showSide={showSide} toggle={()=>sidebar(!showSide)} find={findNodes}
            locked={locked} toggleLock={()=>lock(!locked)} pasteAt={clipboard?p=>paste(clipboard,p):undefined}
            selection={{count:selected.length,duplicate:()=>duplicate(selected),focus:()=>locate(selected),
              remove:()=>remove(selected,selectedEdges),clear:()=>change(f=>selectNodes(f,new Set()))}}
            remember={remember} onNodesChange={changes=>{
              if(changes.some(c=>c.type==='position'&&c.dragging===undefined&&c.position))remember('nudge')
              change(f=>({...f,nodes:applyNodeChanges(changes,f.nodes)}))
            }}
            onEdgesChange={changes=>change(f=>({...f,edges:applyEdgeChanges(changes,f.edges)}))}
            onConnect={c=>{
              if(flow.edges.some(e=>e.target===c.target&&e.targetHandle===c.targetHandle&&e.source===c.source))return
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
    {!storyActive&&(dialog==='commands'||dialog==='locate')&&<Commands flow={flow} actions={commands()} locate={locate} findOnly={dialog==='locate'} close={close}/>}
    {dialog==='cloud'&&<CloudDialog mode={mode} value={drafts[mode]} prompt={branch.positive?.data.prompt??''}
      onSave={applyCloud} onResult={cloudResult} onLocal={local} onClose={close}/>}
    {(dialog==='gallery'||dialog==='history')&&<Results view={dialog} jobs={jobs} close={close} restore={restore} running={task} progress={progress} phase={phase}/>}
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
    {dialog==='prompt'&&assist&&<PromptEditor node={assist} close={close} apply={value=>{update(target,{prompt:value});close()}}/>}
    {dialog==='media'&&<MediaViewer mode={display} product={viewing} jobs={jobs} close={close} restore={restore}/>}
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
    {dialog==='help'&&<Modal title="帮助与快捷键" icon={CircleHelp} width={700} close={close}>
      <div className="modal-body shortcuts">
        <div className="note">{storyActive?'每行写一个镜头，用竖线分隔画面、角色、台词和秒数。按 Ctrl+F 搜索分镜，拖动分镜调整顺序。按 Ctrl+S 保存本机草稿，导出工程可保留独立副本。':'拖入节点，连接同色端口。框选多个节点后可一起复制，所选节点之间的连线会保留。双击标题收起节点，右键查看更多操作。'}</div>
        <div className="shortcut-grid">
          {[['快捷操作','Ctrl + K'],['定位节点或分镜','Ctrl + F'],['搜索节点库','/'],['展开或收起节点库','Ctrl + B'],
            ['切换生图 / 生视频','Ctrl + 1 / 2'],['打开 / 保存','Ctrl + O / S'],['适应画布 / 聚焦选中','F / Shift + F'],['移动画布','空格 + 拖动'],
            ['全选 / 取消选择','Ctrl + A / Esc'],['复制 / 粘贴节点','Ctrl + C / V'],['创建副本','Ctrl + D'],['重命名节点或工作流','F2'],
            ['删除选中项','Delete'],['撤销 / 重做','Ctrl + Z / Y'],['运行工作流','Ctrl + Enter'],['在提示词助手内应用','Ctrl + Enter'],
            ['切换预览作品','← / →'],['打开漫剧工作台','Ctrl + 3'],['切换分镜 / 播放','← → / 空格'],['帮助与快捷键','?'],
            ['切换漫剧预览静音','M'],['导出有声 MP4','Ctrl + Shift + E']].map(([a,b])=>
            <p key={a}>{a}<kbd className="push">{b}</kbd></p>)}
        </div>
      </div>
    </Modal>}
  </Studio.Provider>
}
createRoot(document.getElementById('root')!).render(<ReactFlowProvider><StudioApp/></ReactFlowProvider>)
