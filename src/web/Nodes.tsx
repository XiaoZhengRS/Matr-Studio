import { useEffect, useState, useRef, type ReactNode } from './vendor'
import { Handle, Position, useUpdateNodeInternals, BaseEdge, getBezierPath, type EdgeProps, type NodeProps } from './vendor'
import {
  ArrowLeftRight, Check, ChevronDown, ChevronLeft, ChevronRight, Dices, Download, Expand, Heart, Layers, Maximize2, Minus, MoreHorizontal,
  Plus, Sparkles, Upload, X, Image as ImageIcon, Film, Play, Pause, Copy
} from './vendor'
import { Cover, downloadMedia, Dropdown, media, Numeric, Range, Switch, useStudio } from './ui'
import { colors, signalNames, spec, type Signal, type Mode, type FlowNode, type Inputs, type Layer } from './workflows'
import { formatSize } from './catalog'
import './nodes.css'

export function Wire(props:EdgeProps) {
  const {sourceX:x,sourceY:y,targetX:u,targetY:v,id,sourceHandleId,selected}=props
  const signal=sourceHandleId?.slice(4) as Signal
  let [path]=getBezierPath({...props,curvature:0.4})
  // Keep long runs between the prompt cards, leaving their controls unobstructed.
  if(signal==='model' && u-x>360 && y>v+60) {
    const r=Math.min(46,(y-v)/3)
    path=`M${x},${y} H${u-55-r} Q${u-55},${y} ${u-55},${y-r} V${v+r} Q${u-55},${v} ${u},${v}`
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
  const {models,pick,update}=useStudio()
  const model=models.find(m=>m.id===data.model)
  const layers=data.layers??[]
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
      {data.kind!=='vae'&&<div className="lora-stack">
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
                {layers.length>1&&<button className="icon remove-layer" title="移除 LoRA" onClick={()=>update(id,{layers:layers.filter((_,i)=>i!==index)})}><X size={14}/></button>}
              </div>
              <Range label="强度" value={layer.weight} max={1.5} set={weight=>change(index,{weight})}/>
            </div>
          })}
        </div>
        {!layers.length&&<button className="empty-add" onClick={()=>pick({kind:'lora',node:id,add:true})}><Plus size={15}/>添加 LoRA</button>}
      </div>}
    </div>
    {data.kind!=='lora'&&<div className="model-ports"><Sockets outputs={data.kind==='vae'?['vae']:['clip','model']}/></div>}
  </>
}
function Prompts({id,data}:{id:string;data:Inputs}){
  const {editPrompt,update,toast}=useStudio()
  const def=spec(data.kind)
  const isPrompt=data.kind==='positive'||data.kind==='negative'
  const prompt=data.prompt??''
  return <>
    {data.kind!=='note'&&<Sockets inputs={def.inputs} outputs={def.outputs} simple={isPrompt}/>}
    <div className="prompt nodrag">
      <textarea aria-label={def.name} value={prompt} spellCheck={false} placeholder={data.kind==='note'?'记录创作想法…':'输入文本…'}
        className="nowheel" onChange={e=>update(id,{prompt:e.target.value},'text')}/>
      <div className="prompt-tools">
        {isPrompt?<button onClick={()=>editPrompt(id)}><Sparkles size={14}/>提示词助手</button>:
          <button onClick={async()=>{try {await navigator.clipboard.writeText(prompt);toast('文本已复制')}catch{toast('请选中文本后按 Ctrl+C')}}}><Copy size={13}/>复制文本</button>}
        <span className="push">{prompt.length} 字符</span>
        <button title="展开编辑" className="icon" onClick={()=>editPrompt(id)}><Maximize2 size={14}/></button>
      </div>
    </div>
  </>
}
function Size({id,data}:{id:string;data:Inputs}){
  const {update}=useStudio()
  const video=data.kind==='videoSize'
  return <div className="size-body">
    <div className="dimensions nodrag">
      <label>宽度<div className="field"><Numeric value={data.w!} min={64} max={8192} step={8} label="宽度" set={w=>update(id,{w})}/></div></label>
      <button title="交换宽高" className="icon" onClick={()=>update(id,{w:data.h,h:data.w})}><ArrowLeftRight size={16}/></button>
      <label>高度<div className="field"><Numeric value={data.h!} min={64} max={8192} step={8} label="高度" set={h=>update(id,{h})}/></div></label>
    </div>
    {!video?<div className="batch nodrag">批次大小<div className="field">
      <button title="减少数量" onClick={()=>update(id,{batch:Math.max(1,data.batch!-1)})}><Minus size={13}/></button>
      <Numeric value={data.batch!} min={1} max={64} label="批次大小" set={batch=>update(id,{batch})}/>
      <button title="增加数量" onClick={()=>update(id,{batch:Math.min(64,data.batch!+1)})}><Plus size={13}/></button>
    </div></div>:<div className="dimensions nodrag">
      <label>时长 (s)<div className="field"><Numeric min={1} value={data.seconds!} max={120} label="时长" set={seconds=>update(id,{seconds})}/></div></label>
      <span/>
      <label>帧率 (fps)<Dropdown value={String(data.fps)} options={['12','16','24','25','30','48','60']} label="帧率" set={fps=>update(id,{fps:+fps})}/></label>
    </div>}
    <Port signal="latent" out/>
  </div>
}
function Sampler({id,data}:{id:string;data:Inputs}){
  const {update}=useStudio()
  const def=spec(data.kind)
  return <>
    <Sockets inputs={def.inputs} outputs={def.outputs}/>
    <div className="params nodrag">
      <div className="seed"><label>随机种子</label>
        <div className="field"><Numeric label="随机种子" value={data.seed!} set={seed=>update(id,{seed})} max={4294967295}/>
          <button title="随机种子" className="icon" onClick={()=>update(id,{seed:Math.floor(Math.random()*4294967296)})}><Dices size={16}/></button>
        </div>
      </div>
      <Range label="步数" value={data.steps!} min={1} max={60} step={1} digits={0} set={steps=>update(id,{steps},'steps')}/>
      <Range label="CFG" value={data.cfg!} max={20} step={0.1} digits={1} set={cfg=>update(id,{cfg},'cfg')}/>
      <div className="seed"><label>采样器</label>
        <Dropdown label="采样器" value={data.algorithm!} options={['DPM++ 2M','DPM++ SDE','Euler','Euler a','UniPC','DDIM']} set={algorithm=>update(id,{algorithm})}/></div>
      <div className="seed"><label>调度器</label>
        <Dropdown label="调度器" value={data.scheduler!} options={['Karras','Simple','Normal','Exponential','SGM Uniform']} set={scheduler=>update(id,{scheduler})}/></div>
      <Range label="降噪" value={data.denoise!} set={denoise=>update(id,{denoise},'denoise')}/>
    </div>
  </>
}
function Clip(){
  const ref=useRef<HTMLVideoElement>(null)
  const [playing,setPlaying]=useState(false)
  const [time,seek]=useState(0)
  return <><button className={'clip '+(playing?'playing':'')} title={playing?'暂停':'播放视频'} onClick={()=>{const v=ref.current!; if(v.paused)void v.play();else v.pause()}}>
    <video ref={ref} onTimeUpdate={e=>seek(e.currentTarget.currentTime)} src={media.video} muted loop playsInline preload="auto" onPlay={()=>setPlaying(true)} onPause={()=>setPlaying(false)}/>
    <i>{playing?<Pause size={21}/>:<Play fill="currentColor" size={21}/>}</i><time>0:04</time>
  </button>
    <div className="timeline">
      <button title={playing?'暂停播放':'开始播放'} onClick={()=>{if(ref.current?.paused)void ref.current.play();else ref.current?.pause()}}>
        {playing?<Pause size={16}/>:<Play fill="currentColor" size={15}/>}</button>
      <span>0:0{Math.min(4,Math.floor(time))}</span>
      <input type="range" min={0} max={4} step={0.01} value={time} style={{'--pct':time*25+'%'} as any} aria-label="播放进度"
        onChange={e=>{if(ref.current)ref.current.currentTime=+e.currentTarget.value;seek(+e.currentTarget.value)}}/>
      <span>0:04</span>
    </div></>
}
function Preview({mode}:{mode:Mode}){
  const {starred,star,enlarge,progress}=useStudio()
  const video=mode==='video'
  return <>
    <div className="preview-in"><Port signal={mode}/><span>示例</span></div>
    <div className="preview-body nodrag">
      <div className="preview-media">
        {video?<Clip/>:<button title="查看大图" onClick={()=>enlarge(mode)}><img src={media.image} draggable={false} alt="夏日海风示例图"/></button>}
        {progress>0&&<div className="progress"><div><strong>模拟生成中 · {progress}%</strong><div><i style={{width:progress+'%'}}/></div></div></div>}
      </div>
      <div className="preview-actions">
        <span>{video?'960 × 540  ·  24 fps':'1122 × 1402'}</span>
        <button className={'icon push '+(starred[mode]?'liked':'')} title={starred[mode]?'取消收藏':'收藏到作品库'} onClick={()=>star(mode)}>
          <Heart size={17} fill={starred[mode]?'currentColor':'none'}/></button>
        <button className="icon" title="下载示例" onClick={()=>downloadMedia(mode)}><Download size={17}/></button>
        <button className="icon" title="放大预览" onClick={()=>enlarge(mode)}><Expand size={16}/></button>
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
