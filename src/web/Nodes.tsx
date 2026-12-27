import { useEffect, useState, useRef, type ReactNode } from './vendor'
import { Handle, Position, useUpdateNodeInternals, BaseEdge, getBezierPath, type EdgeProps, type NodeProps } from './vendor'
import {
  ArrowLeftRight, Check, ChevronDown, ChevronLeft, ChevronRight, Dices, Download, Expand, Heart, Layers, Maximize2, Minus, MoreHorizontal,
  Plus, Sparkles, Upload, X, Image as ImageIcon, Film, Play, Pause, Copy, Info, Settings2
} from './vendor'
import { Cover, downloadMedia, Dropdown, media, Numeric, Range, Switch, useStudio } from './ui'
import { colors, signalNames, spec, type Signal, type Mode, type FlowNode, type Inputs, type Layer } from './workflows'
import { formatSize } from './catalog'
import { aspect, sizeChoices } from './sizes'
import { native, notify, report } from './native'
import './nodes.css'

export function Wire(props:EdgeProps) {
  const {sourceX:x,sourceY:y,targetX:u,targetY:v,id,sourceHandleId,selected}=props
  const signal=sourceHandleId?.slice(4) as Signal
  let [path]=getBezierPath({...props,curvature:0.4})
  // Keep long runs between the prompt cards, leaving their controls unobstructed.
  if(signal==='model' && u-x>360 && y>v+60) {
    // The model socket moves vertically when layers are added or removed.
    const lane=Math.max(y-54,Math.min(y+54,v+151))
    const r=Math.min(46,(lane-v)/3)
    path=`M${x},${y} C${x+31},${y} ${x+34},${lane} ${x+70},${lane} H${u-55-r} Q${u-55},${lane} ${u-55},${lane-r} V${v+r} Q${u-55},${v} ${u},${v}`
  }
  if(signal==='latent' && u-x>360 && y>v+90) {
    const bottom=y+36
    path=`M${x},${y} C${x+46},${y} ${x+27},${bottom} ${x+92},${bottom} H${u-96} C${u+24},${bottom} ${u-59},${v} ${u},${v}`
  }
  if(signal==='negative'&&u-x>55&&y>v+100){
    path=`M${x},${y} C${x+51},${y} ${u-61},${v} ${u},${v}`
  }
  return <BaseEdge id={id} path={path} style={{stroke:colors[signal],strokeWidth:selected?3.4:2.1,opacity:selected?1:0.84}}/>
}
function Port({signal,out=false,label}:{signal:Signal;out?:boolean;label?:string}){
  const color=colors[signal]
  return <div className={'socket '+(out?'output':'input')}>
    <Handle id={(out?'out-':'in-')+signal} type={out?'source':'target'} position={out?Position.Right:Position.Left}
      style={{backgroundColor:color}} title={signalNames[signal]}/>
    {label??signalNames[signal]}
  </div>
}
function Sockets({inputs=[],outputs=[],simple=false}:{inputs?:Signal[];outputs?:Signal[];simple?:boolean}){
  return <div className="sockets">
    <div>{inputs.map(s=><Port key={s} signal={s}/>)}</div>
    <div>{outputs.map(s=><Port key={s} signal={s} out label={simple?'条件':undefined}/>)}</div>
  </div>
}
function Models({id,data}:{id:string;data:Inputs}){
  const {models,pick,update,h3,settings}=useStudio()
  const model=models.find(m=>m.id===data.model)
  const layers=data.layers??[]
  const activeLayers=layers.filter(l=>l.enabled&&l.weight!==0).length
  const [page,choose]=useState(0)
  const currentPage=Math.min(page,Math.max(0,layers.length-1))
  useEffect(()=>choose(0),[layers.length])
  function change(index:number,change:Partial<Layer>){
    update(id,{layers:layers.map((l,i)=>i===index?{...l,...change}:l)},'layers')
  }
  return <>
    {data.kind==='lora'&&<Sockets inputs={['model','clip']} outputs={['model','clip']}/>}
    <div className="model-body nodrag">
      {data.kind!=='lora'&&<button className="choose-model" onClick={()=>pick({node:id,kind:data.kind==='vae'?'vae':'checkpoint'})}>
        <Cover model={model}/>
        <div><strong title={model?.filename}>{model?.name??'选择本地模型'}</strong>
        <small>{model?<><span>{model.family}</span>{formatSize(model.size)}</>:'打开模型库'}</small></div>
        <ChevronDown size={16}/>
      </button>}
      {data.kind==='model'&&<button className="video-weights" onClick={settings} title="选择模型系列，一键下载文本编码器和 VAE">
        <Settings2 size={15}/>配套下载 · 编码器与 VAE<ChevronRight className="push" size={15}/>
      </button>}
      {data.kind!=='vae'&&(h3?<div className="h3-layers">
        <Layers size={15}/>H3 工作流不支持 LoRA
        {activeLayers>0&&<button className="push" onClick={()=>update(id,{layers:layers.map(l=>({...l,enabled:false}))})}>全部关闭</button>}
      </div>:<div className="lora-stack">
        <div className="stack-top"><Layers size={15}/> LoRA
          {layers.length>1&&<div className="pages">
            <button className="icon" title="上一个 LoRA" onClick={()=>choose((currentPage+layers.length-1)%layers.length)}><ChevronLeft size={14}/></button>
            <span>{currentPage+1} / {layers.length}</span>
            <button className="icon" title="下一个 LoRA" onClick={()=>choose((currentPage+1)%layers.length)}><ChevronRight size={14}/></button>
          </div>}
          <button title="添加 LoRA" className="icon push" onClick={()=>pick({kind:'lora',node:id,add:true})}><Plus size={16}/></button>
        </div>
        <div className="layer-list nowheel">
          {layers.map((layer,index)=>{
            if(index!==currentPage)return null
            const current=models.find(m=>m.id===layer.model)
            return <div className={'layer '+(layer.enabled?'':'inactive')} key={index}>
              <div className="flex">
                <button className="field layer-name" title={current?.filename??'选择 LoRA'} onClick={()=>pick({kind:'lora',node:id,index})}>
                  <span>{current?.name??'选择 LoRA'}</span><ChevronDown size={14}/>
                </button>
                <Switch value={layer.enabled} label={'启用 LoRA '+(index+1)} set={enabled=>change(index,{enabled})}/>
                <button className="icon remove-layer" title="移除 LoRA" onClick={()=>update(id,{layers:layers.filter((_,i)=>i!==index)})}><X size={14}/></button>
              </div>
              <Range label="强度" value={layer.weight} min={-2} max={2} set={weight=>change(index,{weight})}/>
            </div>
          })}
        </div>
        {!layers.length&&<button className="empty-add" onClick={()=>pick({kind:'lora',node:id,add:true})}><Plus size={15}/>添加 LoRA</button>}
      </div>)}
    </div>
    {data.kind!=='lora'&&<div className="model-ports"><Sockets outputs={data.kind==='vae'?['vae']:['clip','model']}/></div>}
  </>
}
function Prompts({id,data}:{id:string;data:Inputs}){
  const {editPrompt,update,toast,h3}=useStudio()
  const def=spec(data.kind)
  const isPrompt=data.kind==='positive'||data.kind==='negative'
  const inactive=h3&&data.kind==='negative'
  const prompt=data.prompt??''
  return <>
    {data.kind!=='note'&&<Sockets inputs={def.inputs} outputs={def.outputs} simple={isPrompt}/>}
    <div className="prompt nodrag">
      <textarea aria-label={def.name} value={prompt} disabled={inactive} spellCheck={false} placeholder={data.kind==='note'?'记录创作想法…':'输入文本…'}
        className="nowheel" onChange={e=>update(id,{prompt:e.target.value},'text')}/>
      {inactive?<div className="prompt-tools h3-note"><Info size={14}/>H3 仅使用正向提示词</div>:<div className="prompt-tools">
        {isPrompt?<button onClick={()=>editPrompt(id)}><Sparkles size={14}/>提示词助手</button>:
          <button onClick={async()=>{try {await navigator.clipboard.writeText(prompt);toast('文本已复制')}catch{toast('请选中文本后按 Ctrl+C')}}}><Copy size={13}/>复制文本</button>}
        <span className="push">{prompt.length} 字符</span>
        <button title="展开编辑" className="icon" onClick={()=>editPrompt(id)}><Maximize2 size={14}/></button>
      </div>}
    </div>
  </>
}
function VideoOutput({data,h3}:{data:Inputs;h3:boolean}){
  // Mirrors src/video.rs. Both families round the requested length and size up.
  const [align,stride,offset]=h3?[32,17,5]:[16,4,1]
  const fps=h3?24:data.fps!
  const frames=offset+Math.ceil(Math.max(0,data.seconds!*fps-offset)/stride)*stride
  const round=(n:number)=>Math.ceil(n/align)*align
  return <div className={'video-output'+(frames>3600?' invalid':'')} title={`宽高向上对齐至 ${align} 的倍数，帧数向上对齐至 ${stride}n + ${offset}`}>
    {frames>3600?'超过 3600 帧，请缩短时长':`${round(data.w!)} × ${round(data.h!)} · ${frames} 帧 · ${(frames/fps).toFixed(2)} 秒`}
  </div>
}
function Size({id,data}:{id:string;data:Inputs}){
  const {update,h3,openMenu}=useStudio()
  const video=data.kind==='videoSize'
  const step=video?(h3?32:16):8
  const w=data.w!,h=data.h!
  const ratio=aspect(w,h)
  const warning=video?'':(w%8||h%8)?'宽高需为 8 的倍数':
    w*h*data.batch!>16_777_216?'批次总像素超限':''
  return <div className="size-body">
    <div className="dimensions nodrag">
      <label>宽度<div className="field"><Numeric value={w} min={64} max={4096} step={step} label="宽度" set={w=>update(id,{w})}/></div></label>
      <button title="交换宽高" className="icon" disabled={w===h} onClick={()=>update(id,{w:h,h:w})}><ArrowLeftRight size={16}/></button>
      <label>高度<div className="field"><Numeric value={h} min={64} max={4096} step={step} label="高度" set={h=>update(id,{h})}/></div></label>
    </div>
    {!video?<div className="batch nodrag">批次大小<div className="field">
      <button title="减少数量" onClick={()=>update(id,{batch:Math.max(1,data.batch!-1)})}><Minus size={13}/></button>
      <Numeric value={data.batch!} min={1} max={8} label="批次大小" set={batch=>update(id,{batch})}/>
      <button title="增加数量" onClick={()=>update(id,{batch:Math.min(8,data.batch!+1)})}><Plus size={13}/></button>
    </div></div>:<div className="dimensions nodrag">
      <label>时长 (s)<div className="field"><Numeric min={1} value={data.seconds!} max={120} label="时长" set={seconds=>update(id,{seconds})}/></div></label>
      <span/>
      <label>帧率 (fps){h3?<span className="field" title="H3 固定使用 24 fps">24 · 固定</span>:
        <Dropdown value={String(data.fps)} options={['12','16','24','25','30','48','60']} label="帧率" set={fps=>update(id,{fps:+fps})}/>}</label>
    </div>}
    {video&&<VideoOutput data={data} h3={h3}/>}
    <div className="size-footer">
      <button className={'size-preset nodrag'+(warning?' invalid':'')} aria-haspopup="menu" aria-label={'尺寸预设 '+(warning||ratio)}
        title={warning?warning+'，点击选择尺寸预设':'选择尺寸预设，像素倍数以当前尺寸为基准'}
        onClick={e=>{
          const r=e.currentTarget.getBoundingClientRect()
          const items=sizeChoices(data,step,(w,h)=>update(id,{w,h}))
          const above=r.top-items.length*36-18
          openMenu({x:r.left,y:above>6?above:r.bottom+4,width:292,items})
        }}>
        {warning||<>尺寸预设 <b>{ratio}</b></>}<ChevronDown size={14}/>
      </button>
      <Port signal="latent" out/>
    </div>
  </div>
}
function Sampler({id,data}:{id:string;data:Inputs}){
  const {update,h3}=useStudio()
  const def=spec(data.kind)
  return <>
    <Sockets inputs={def.inputs} outputs={def.outputs}/>
    <div className="params nodrag">
      <div className="seed"><label>随机种子</label>
        <div className="field"><Numeric label="随机种子" value={data.seed!} set={seed=>update(id,{seed})} max={4294967295}/>
          <button title="随机种子" className="icon" onClick={()=>update(id,{seed:Math.floor(Math.random()*4294967296)})}><Dices size={16}/></button>
        </div>
      </div>
      <Range label="步数" value={data.steps!} min={1} max={100} step={1} digits={0} set={steps=>update(id,{steps},'steps')}/>
      {h3&&data.kind==='videoSampler'?<>
        <div className="h3-note"><Info size={14}/>H3 固定参数 · 不使用 CFG</div>
        <div className="fixed-sampler">
          <span>采样器</span><b>res_multistep</b>
          <span>调度器</span><b>Simple</b>
          <span>降噪</span><b>1.00</b>
        </div>
      </>:<>
        <Range label="CFG" value={data.cfg!} max={30} step={0.1} digits={1} set={cfg=>update(id,{cfg},'cfg')}/>
        <div className="seed"><label>采样器</label>
          <Dropdown label="采样器" value={data.algorithm!} options={['DPM++ 2M','DPM++ SDE','Euler','Euler a','UniPC','DDIM']} set={algorithm=>update(id,{algorithm})}/></div>
        <div className="seed"><label>调度器</label>
          <Dropdown label="调度器" value={data.scheduler!} options={['Karras','Simple','Normal','Exponential','SGM Uniform']} set={scheduler=>update(id,{scheduler})}/></div>
        <Range label="降噪" value={data.denoise!} set={denoise=>update(id,{denoise},'denoise')}/>
      </>}
    </div>
  </>
}
function Clip({src,onSize}:{src:string;onSize:(width:number,height:number)=>void}){
  const ref=useRef<HTMLVideoElement>(null)
  const [playing,setPlaying]=useState(false)
  const [time,seek]=useState(0)
  const [duration,setDuration]=useState(0)
  const [broken,unavailable]=useState(false)
  function clock(seconds:number){
    const tenths=Math.round(seconds*10)
    const fraction=duration<3 && tenths%10 ? '.'+tenths%10 : ''
    return Math.floor(tenths/600)+':'+String(Math.floor(tenths/10)%60).padStart(2,'0')+fraction
  }
  function metadata(video:HTMLVideoElement){
    if(video.videoWidth&&video.videoHeight)onSize(video.videoWidth,video.videoHeight)
    const seconds=Number.isFinite(video.duration)?video.duration:video.seekable.length?video.seekable.end(video.seekable.length-1):0
    setDuration(seconds)
  }
  function toggle(){
    const video=ref.current
    if(!video)return
    if(video.paused)void video.play().catch(()=>notify('视频暂时无法播放，可另存到本机查看'))
    else video.pause()
  }
  if(broken)return <div className="media-error">此视频无法预览，可另存到本机查看</div>
  return <><button className={'clip '+(playing?'playing':'')} title={playing?'暂停':'播放视频'} onClick={toggle}>
    <video ref={ref} onTimeUpdate={e=>seek(e.currentTarget.currentTime)} src={src}
      onLoadedMetadata={e=>metadata(e.currentTarget)} onDurationChange={e=>metadata(e.currentTarget)}
      onError={()=>unavailable(true)} muted loop playsInline preload="auto" onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)}/>
    <i>{playing?<Pause size={21}/>:<Play fill="currentColor" size={21}/>}</i>
    {duration>0&&<time>{clock(duration)}</time>}
  </button>
    <div className="timeline">
      <button title={playing?'暂停播放':'开始播放'} onClick={toggle}>
        {playing?<Pause size={16}/>:<Play fill="currentColor" size={15}/>}</button>
      <span>{clock(time)}</span>
      <input type="range" min={0} max={duration||1} disabled={!duration} step={0.01} value={Math.min(time,duration)}
        style={{'--pct':(duration?Math.min(time/duration,1)*100:0)+'%'} as any} aria-label="播放进度"
        onChange={e=>{if(ref.current)ref.current.currentTime=+e.currentTarget.value;seek(+e.currentTarget.value)}}/>
      <span>{duration?clock(duration):'–:––'}</span>
    </div></>
}
function Preview({mode}:{mode:Mode}){
  const {starred,star,enlarge,progress,phase,latest}=useStudio()
  const product=latest?.[mode]
  const key=product?.file??mode
  const src=product?.url??media[mode]
  const video=mode==='video'
  const [measured,measure]=useState({src:'',label:''})
  const [failed,fail]=useState('')
  const onSize=(w:number,h:number)=>measure({src,label:w+' × '+h})
  const dimensions=product?.width&&product.height ? product.width+' × '+product.height :
    measured.src===src ? measured.label : ''
  const caption=product ? dimensions||formatSize(product.bytes) : video?'960 × 540  ·  24 fps':'1122 × 1402'
  function save(){
    if(!product)return downloadMedia(mode)
    native('exportProduct',product.file).then(ok=>{if(ok)notify('作品已另存')}).catch(report)
  }
  return <>
    <div className="preview-in"><Port signal={mode}/><span className={product?'has-output':''} title={product?.file}>{product?'最新作品':'示例'}</span></div>
    <div className="preview-body nodrag">
      <div className={'preview-media'+(product?' has-output':'')}>
        {video?<Clip key={src} src={src} onSize={onSize}/>:
          failed===src?<div className="media-error">图片不可用，请检查输出目录</div>:
          <button title="查看大图" onClick={()=>enlarge(mode,product)}>
            <img src={src} draggable={false} alt={product?.file??'夏日海风示例图'} onError={()=>fail(src)}
              onLoad={e=>onSize(e.currentTarget.naturalWidth,e.currentTarget.naturalHeight)}/>
          </button>}
        {progress>0&&<div className="progress"><div><strong>{phase||'生成中'} · {Math.round(progress)}%</strong><div><i style={{width:progress+'%'}}/></div></div></div>}
      </div>
      <div className="preview-actions">
        <span title={product?.file}>{caption}</span>
        <button className={'icon push '+(starred[key]?'liked':'')} aria-pressed={!!starred[key]}
          title={starred[key]?'取消收藏':'收藏到作品库'} onClick={()=>star(key)}>
          <Heart size={17} fill={starred[key]?'currentColor':'none'}/></button>
        <button className="icon" title={product?'另存作品':'下载示例'} onClick={save}><Download size={17}/></button>
        <button className="icon" title="放大预览" onClick={()=>enlarge(mode,product)}><Expand size={16}/></button>
      </div>
    </div>
  </>
}
function Extra({id,data}:{id:string;data:Inputs}){
  const {update}=useStudio()
  const def=spec(data.kind)
  const [url,setUrl]=useState('')
  useEffect(()=>()=>{if(url)URL.revokeObjectURL(url)},[url])
  const isMovie=data.kind==='videoUpload'
  const Icon=isMovie?Film:ImageIcon
  return <>
    <Sockets inputs={def.inputs} outputs={def.outputs}/>
    <div className="extras nodrag">
      {(isMovie||data.kind==='upload')&&<label className="upload">
        <input type="file" hidden accept={isMovie?'video/*':'image/*'} onChange={e=>{const f=e.target.files?.[0]; if(f)setUrl(URL.createObjectURL(f))}}/>
        {url?isMovie?<video muted src={url}/>:<img src={url}/>:<><Icon size={28}/><span><Upload size={14}/>选择本地{isMovie?'视频':'图片'}</span></>}
      </label>}
      {data.amount!=null&&<Range label={data.kind==='frame'?'强度':data.kind==='capture'?'帧号':'倍率'} value={data.amount} min={data.kind==='frame'?0:1} max={data.kind==='frame'?1:data.kind==='capture'?200:8}
        step={data.kind==='frame'?0.05:1} digits={data.kind==='frame'?2:0} set={amount=>update(id,{amount},'amount')}/>}
      {data.kind==='decode'&&<div className="auto-label"><Check size={15}/>自动匹配输出尺寸</div>}
    </div>
  </>
}
export function StudioNode({data,id}:NodeProps<FlowNode>){
  const {nodeMenu,update}=useStudio()
  const {name,icon:Icon,tone,width,inputs,outputs}=spec(data.kind)
  const refresh=useUpdateNodeInternals()
  useEffect(()=>{refresh(id)},[data.collapsed,id,refresh])
  let body:ReactNode
  if(data.collapsed)body=<Sockets inputs={inputs} outputs={outputs}/>
  else switch(data.kind) {
    case 'model':case 'vae':case 'lora':body=<Models {...{id,data}}/>;break
    case 'positive':case 'negative':case 'merge':case 'text':case 'note':body=<Prompts {...{id,data}}/>;break
    case 'size':case 'videoSize':body=<Size {...{id,data}}/>;break
    case 'sampler':case 'videoSampler':body=<Sampler {...{id,data}}/>;break
    case 'preview':case 'videoPreview':body=<Preview mode={data.kind==='preview'?'image':'video'}/>;break
    default:body=<Extra {...{id,data}}/>
  }
  return <section className={`flow-node ${tone} kind-${data.kind}${data.collapsed?' small':''}`} style={{width}}>
    <header className="node-title" onDoubleClick={()=>update(id,{collapsed:!data.collapsed})}>
      {data.collapsed?<button className="icon nodrag" title="展开节点" onClick={()=>update(id,{collapsed:false})}><ChevronRight size={16}/></button>:<Icon size={18} strokeWidth={2.1}/>}
      <strong>{data.title||name}</strong>
      <button className="icon nodrag push" title="节点操作" onClick={e=>nodeMenu(id,e)}><MoreHorizontal size={19}/></button>
    </header>
    {body}
  </section>
}
