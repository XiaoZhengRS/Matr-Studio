import { native } from './native'
import type { Shot, Story } from './story'
import { footage, type Footage } from './StoryDialogs'
import type { Product } from './ui'

type Frame = HTMLImageElement | HTMLVideoElement
const sizes={'16:9':[1280,720],'9:16':[720,1280],'1:1':[960,960]}
const chunkSize=192*1024

function sources(story:Story,products:Product[]){
  const files=footage(products)
  return story.shots.map(({file},i)=>{
    const p=file&&files.get(file)
    if(!p)throw Error('分镜 '+(i+1)+' 缺少素材，请先选择图片或视频')
    return p
  })
}

function prepare({mode,url}:Footage,index:number,control:AbortController){
  const el=mode==='image'?new Image():document.createElement('video')
  const label='分镜 '+(index+1)
  const signal=control.signal
  const ready=new Promise<void>(resolve=>{
    const loaded=()=>{clearTimeout(timer);signal.removeEventListener('abort',loaded);resolve()}
    const timer=setTimeout(()=>control.abort(Error(label+' 素材加载超时，请检查文件')),15000)
    signal.addEventListener('abort',loaded,{once:true})
    el.onerror=()=>control.abort(Error(label+' 素材无法读取，请检查文件与编码格式'))
    if(el instanceof HTMLVideoElement){
      el.preload='auto'
      el.playsInline=el.muted=el.loop=true
      el.onloadeddata=loaded
    }else el.onload=loaded
    el.src=url
  })
  return {el,ready,async play(){
    if(!(el instanceof HTMLVideoElement))return
    const interrupt=()=>el.pause()
    signal.addEventListener('abort',interrupt,{once:true})
    const timer=setTimeout(()=>control.abort(Error(label+' 无法播放，请检查视频编码')),10000)
    try{await el.play()}
    catch{throw Error(label+' 无法播放，请检查视频编码')}
    finally{clearTimeout(timer);signal.removeEventListener('abort',interrupt)}
  },dispose(){
    el.onerror=null
    if(el instanceof HTMLVideoElement)el.pause()
    el.removeAttribute('src')
    if(el instanceof HTMLVideoElement)el.load()
  }}
}

function painter(ctx:CanvasRenderingContext2D,el:Frame,shot:Shot){
  const {width:w,height:h}=ctx.canvas
  const [sw,sh]=el instanceof HTMLVideoElement?[el.videoWidth,el.videoHeight]:[el.naturalWidth,el.naturalHeight]
  const scale=Math.min(w/sw,h/sh),dw=sw*scale,dh=sh*scale
  const speaker=shot.speaker.trim()
  const text=shot.dialogue.trim()&&((speaker?speaker+'：':'')+shot.dialogue.trim())
  let font=w>h?36:32,lines:string[]=[]
  // Wrap and measure once per shot, including scripts without spaces.
  while(text){
    ctx.font='600 '+font+'px "Microsoft YaHei UI",sans-serif'
    lines=[]
    for(const paragraph of text.split(/\r?\n/)){
      let line=''
      for(const char of paragraph){
        if(ctx.measureText(line+char).width>w*.86){lines.push(line);line=''}
        line+=char
      }
      lines.push(line)
    }
    if(lines.length*font*1.45<h*.55)break
    if(font<=20)throw Error('台词过长，请拆分为多个分镜再导出')
    font-=2
  }
  const boxW=Math.max(0,...lines.map(line=>ctx.measureText(line).width))+font
  const lineH=font*1.45,boxH=lineH*lines.length+font*.45,top=h*.93-boxH
  return ()=>{
    ctx.fillStyle='#101522'
    ctx.fillRect(0,0,w,h)
    ctx.drawImage(el,(w-dw)/2,(h-dh)/2,dw,dh)
    if(!text)return
    ctx.fillStyle='rgba(8,12,22,.68)'
    ctx.beginPath()
    ctx.roundRect((w-boxW)/2,top,boxW,boxH,10)
    ctx.fill()
    ctx.fillStyle='white'
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    lines.forEach((line,i)=>ctx.fillText(line,w/2,top+font*.225+lineH*(i+.5)))
  }
}

async function encode(blob:Blob){
  const bytes=new Uint8Array(await blob.arrayBuffer())
  let binary=''
  for(let i=0;i<bytes.length;i+=16384)binary+=String.fromCharCode(...bytes.subarray(i,i+16384))
  return btoa(binary)
}

// WebView2 produces a streaming WebM without a duration. Insert Duration in
// the first Segment Info so players can seek before reading the entire file.
// Touch only the recognized live layout (unknown Segment length, millisecond
// ticks, two app strings, no CRC/index). Pass other encoder layouts through.
async function withDuration(first:Blob,ms:number){
  const bytes=new Uint8Array(await first.slice(0,192).arrayBuffer())
  const match=(i:number,...seq:number[])=>seq.every((b,k)=>bytes[i+k]===b)
  if(!match(0,0x1a,0x45,0xdf,0xa3)||!(bytes[4]&0x80))return first
  const segment=5+(bytes[4]&0x7f)
  if(!match(segment,0x18,0x53,0x80,0x67,1,255,255,255,255,255,255,255,0x15,0x49,0xa9,0x66))return first
  const size=segment+16
  if(!match(size,0x99,0x2a,0xd7,0xb1,0x83,0x0f,0x42,0x40,0x4d,0x80,0x86)||
     !match(size+17,0x57,0x41,0x86)||!match(size+26,0x16,0x54,0xae,0x6b))return first
  const duration=new Uint8Array(11)
  duration.set([0x44,0x89,0x88])
  new DataView(duration.buffer).setFloat64(3,ms)
  bytes[size]+=duration.length
  return new Blob([bytes.subarray(0,size+26),duration,first.slice(size+26)])
}

// Serialize IPC acknowledgements so native worker threads never reorder chunks.
function record(stream:MediaStream,type:string,session:string,control:AbortController,ms:number){
  const recorder=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:4_000_000})
  let writes=Promise.resolve(),offset=0,queued=0,closing=false
  const stopped=new Promise<void>(resolve=>{
    recorder.onstop=()=>{
      if(!closing)control.abort(Error('视频录制意外停止'))
      resolve()
    }
  })
  recorder.onerror=()=>control.abort(Error('视频编码失败，请检查本机 WebView2 运行环境'))
  recorder.ondataavailable=({data})=>{
    if(!data.size||control.signal.aborted)return
    queued+=data.size
    if(queued>16*1024*1024)return control.abort(Error('视频写入速度不足，请选择更快的本地磁盘'))
    writes=writes.then(async()=>{
      const blob=offset===0?await withDuration(data,ms):data
      for(let pos=0;pos<blob.size;pos+=chunkSize){
        if(control.signal.aborted)return
        const part=blob.slice(pos,pos+chunkSize)
        await native('render',{op:'write',session,offset,data:await encode(part)})
        offset+=part.size
      }
      queued-=data.size
    }).catch(err=>control.abort(err))
  }
  recorder.start(500)
  return async()=>{
    closing=true
    if(recorder.state!=='inactive')recorder.stop()
    await stopped
    await writes
    return offset
  }
}

export async function renderStory(story:Story,products:Product[],signal:AbortSignal,onProgress:(n:number)=>void):Promise<boolean>{
  if(signal.aborted)return false
  if(!story.shots.length)throw Error('请先添加分镜')
  const clips=sources(story,products)
  const canvas=document.createElement('canvas')
  const type=typeof MediaRecorder!=='undefined'&&['video/webm;codecs=vp8','video/webm;codecs=vp9'].find(t=>MediaRecorder.isTypeSupported(t))
  const ctx=canvas.getContext('2d',{alpha:false})
  if(!ctx||!canvas.captureStream||!type)throw Error('当前 WebView2 不支持 WebM 录制，请更新运行环境')
  ;[canvas.width,canvas.height]=sizes[story.ratio]
  const session=await native<string|null>('render',{op:'begin',name:story.name})
  if(!session)return false
  const control=new AbortController()
  const abort=()=>control.abort(signal.reason)
  const hidden=()=>{if(document.hidden)control.abort(Error('录制中断，请保持窗口可见后重新导出'))}
  signal.addEventListener('abort',abort)
  document.addEventListener('visibilitychange',hidden)
  let saved=false,stream:MediaStream|undefined
  let current:ReturnType<typeof prepare>|undefined,next:typeof current
  let stop:ReturnType<typeof record>|undefined
  try{
    if(signal.aborted)return false
    const total=story.shots.reduce((sum,s)=>sum+s.seconds*1000,0)
    let start=0,until=0,progress=-1
    current=prepare(clips[0],0,control)
    for(const [i,shot] of story.shots.entries()){
      await current!.ready
      control.signal.throwIfAborted()
      const el=current!.el
      const paint=painter(ctx,el,shot)
      await current!.play()
      control.signal.throwIfAborted()
      if(!stream){
        paint()
        stream=canvas.captureStream(24)
        stop=record(stream,type,session,control,total)
        start=performance.now()
      }
      if(performance.now()-start-until>500)throw Error('分镜 '+(i+1)+' 素材加载过慢，请降低分辨率后重试')
      if(i+1<clips.length)next=prepare(clips[i+1],i+1,control)
      until+=shot.seconds*1000
      let now=performance.now()
      do{
        control.signal.throwIfAborted()
        paint()
        const pct=Math.min(99,Math.floor((now-start)/total*100))
        if(pct!==progress){onProgress(pct);progress=pct}
        await new Promise(resolve=>setTimeout(resolve,1000/24))
        now=performance.now()
      }while(now-start<until)
      current!.dispose()
      current=next
      next=undefined
    }
    const bytes=await stop!()
    stop=undefined
    control.signal.throwIfAborted()
    await native('render',{op:'finish',session,bytes})
    saved=true
    onProgress(100)
    return true
  }catch(error){
    if(signal.aborted)return false
    throw control.signal.reason??error
  }finally{
    signal.removeEventListener('abort',abort)
    document.removeEventListener('visibilitychange',hidden)
    control.abort()
    current?.dispose()
    next?.dispose()
    await stop?.()
    stream?.getTracks().forEach(track=>track.stop())
    if(!saved)await native('render',{op:'cancel',session})
  }
}
