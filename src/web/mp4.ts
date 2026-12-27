// Both tracks use the same clock. At 24 fps each video frame spans exactly 2000
// PCM samples. Only WebCodecs timestamps need to be rounded to microseconds.
const fps=24,rate=48_000,step=rate/fps,aacSamples=1024,audioBitrate=192_000
const blockSize=256*1024
type Write=(bytes:Uint8Array)=>Promise<void>
type Sample=EncodedVideoChunk|EncodedAudioChunk

function join(...parts:Uint8Array[]){
  const bytes=new Uint8Array(parts.reduce((n,p)=>n+p.length,0))
  let at=0
  for(const part of parts){bytes.set(part,at);at+=part.length}
  return bytes
}
function table(values:number[]){
  const bytes=new Uint8Array(values.length*4)
  const view=new DataView(bytes.buffer)
  values.forEach((value,i)=>view.setUint32(i*4,value))
  return bytes
}
const words=(...values:number[])=>table(values)
const text=(value:string)=>new TextEncoder().encode(value)
const box=(name:string,...parts:Uint8Array[])=>join(words(parts.reduce((n,p)=>n+p.length,8)),text(name),...parts)
const full=(name:string,...parts:Uint8Array[])=>box(name,words(0),...parts)
const matrix=words(0x10000,0,0,0,0x10000,0,0,0,0x40000000)
const ftyp=box('ftyp',text('isom'),words(0x200),text('isomiso2avc1mp41'))

function avc1(width:number,height:number,config:Uint8Array){
  return box('avc1',words(0,1),new Uint8Array(16),words(width<<16|height,0x480000,0x480000,0),
    Uint8Array.of(0,1),new Uint8Array(32),words(0x18ffff),box('avcC',config))
}

function mp4a(config:Uint8Array){
  // AAC LC uses a short AudioSpecificConfig, so every ES descriptor length
  // fits the single byte form of the ISO expandable field.
  function descriptor(tag:number,...parts:Uint8Array[]){
    const data=join(...parts)
    if(data.length>=128)throw Error('不支持此 AAC 编码配置')
    return join(Uint8Array.of(tag,data.length),data)
  }
  const decoder=descriptor(4,Uint8Array.of(0x40,0x15,0,0x10,0),words(audioBitrate,audioBitrate),descriptor(5,config))
  const es=descriptor(3,Uint8Array.of(0,2,0),decoder,descriptor(6,Uint8Array.of(2)))
  return box('mp4a',words(0,1,0,0,0x20010,0,rate<<16),full('esds',es))
}

class Track {
  config?:Uint8Array
  sizes:number[]=[]
  offsets:number[]=[]
  keys:number[]=[]
  describe(config?:AllowSharedBufferSource){
    if(!config)return
    const bytes=ArrayBuffer.isView(config)?new Uint8Array(config.buffer,config.byteOffset,config.byteLength):new Uint8Array(config)
    if(!this.config)this.config=bytes.slice()
    else if(this.config.length!==bytes.length||bytes.some((n,i)=>n!==this.config![i]))throw Error('导出过程中编码格式发生变化')
  }
}

function track(t:Track,duration:number,width=0,height=0){
  const video=width>0,id=video?1:2,delta=video?step:aacSamples
  const count=t.sizes.length
  if(!t.config?.length||count!==Math.ceil(duration/delta)||video&&t.keys[0]!==1)
    throw Error((video?'视频':'音频')+'帧不完整，请检查 WebView2 编码支持')
  const tkhd=box('tkhd',words(7,0,0,id,0,duration,0,0,0,video?0:0x1000000),matrix,words(width<<16,height<<16))
  const mdhd=full('mdhd',words(0,0,rate,duration,0x55c40000)) // language und
  const hdlr=full('hdlr',words(0),text(video?'vide':'soun'),words(0,0,0),text(video?'Video\0':'Sound\0'))
  const header=video?box('vmhd',words(1,0,0)):full('smhd',words(0))
  const dinf=box('dinf',full('dref',words(1),box('url ',words(1))))
  const stsd=full('stsd',words(1),video?avc1(width,height,t.config):mp4a(t.config))
  // Do not extend the movie to the padded boundary of the last AAC packet.
  const tail=duration%delta
  const stts=full('stts',tail?words(2,count-1,delta,1,tail):words(1,count,delta))
  const sync=video?full('stss',words(t.keys.length),table(t.keys)):new Uint8Array()
  const stbl=box('stbl',stsd,stts,sync,full('stsc',words(1,1,1,1)),
    full('stsz',words(0,count),table(t.sizes)),full('stco',words(count),table(t.offsets)))
  return box('trak',tkhd,box('mdia',mdhd,hdlr,box('minf',header,dinf,stbl)))
}

function movie(video:Track,audio:Track,width:number,height:number,duration:number){
  const mvhd=full('mvhd',words(0,0,rate,duration,0x10000,0x1000000,0,0),matrix,new Uint8Array(24),words(3))
  return box('moov',mvhd,track(video,duration,width,height),track(audio,duration))
}

// The host only accepts append operations. Emit complete mdat blocks and keep
// only sample indexes in memory until we can append a seekable moov.
class Packets {
  block=new Uint8Array(blockSize)
  base=0
  header=ftyp.length
  end=this.header+8
  constructor(private emit:(data:Uint8Array)=>void){this.block.set(ftyp)}
  drain(){
    if(this.end===this.header+8)return
    new DataView(this.block.buffer).setUint32(this.header,this.end-this.header)
    this.block.set(text('mdat'),this.header+4)
    this.emit(this.block.subarray(0,this.end))
    this.base+=this.end
    this.header=0
    this.end=8
  }
  append(t:Track,sample:Sample,description?:AllowSharedBufferSource){
    if(!sample.byteLength)throw Error('MP4 编码器输出了空数据')
    t.describe(description)
    if(this.end+sample.byteLength>this.block.length){
      this.drain()
      this.block=new Uint8Array(Math.max(blockSize,this.end+sample.byteLength))
      if(this.header)this.block.set(ftyp)
    }
    if(this.base+this.end+sample.byteLength>2**31)throw Error('MP4 超过 2 GiB，请分段导出')
    t.sizes.push(sample.byteLength)
    t.offsets.push(this.base+this.end)
    sample.copyTo(this.block.subarray(this.end,this.end+sample.byteLength))
    this.end+=sample.byteLength
  }
}

export async function createMp4(width:number,height:number,seconds:number,write:Write,signal:AbortSignal){
  signal.throwIfAborted()
  if(!Number.isInteger(seconds)||seconds<1||seconds>14400)throw Error('无效的漫剧时长')
  const vc:VideoEncoderConfig={codec:'avc1.42001f',width,height,framerate:fps,bitrate:4_000_000,
    latencyMode:'quality',avc:{format:'avc'}}
  const ac:AudioEncoderConfig={codec:'mp4a.40.2',sampleRate:rate,numberOfChannels:2,bitrate:audioBitrate}
  if(typeof VideoEncoder==='undefined'||typeof AudioEncoder==='undefined'||
     !(await VideoEncoder.isConfigSupported(vc)).supported||!(await AudioEncoder.isConfigSupported(ac)).supported)
    throw Error('当前 WebView2 不支持 H.264 或 AAC 编码，请更新运行环境或导出 WebM')
  signal.throwIfAborted()
  const video=new Track(),audio=new Track()
  let ve:VideoEncoder,ae:AudioEncoder
  let closed=false,failure:unknown
  let writes=Promise.resolve(),queued=0,frames=0
  function close(){
    if(closed)return
    closed=true
    signal.removeEventListener('abort',close)
    if(ve&&ve.state!=='closed')ve.close()
    if(ae&&ae.state!=='closed')ae.close()
  }
  function fail(e:unknown){failure??=e;close()}
  function check(){
    signal.throwIfAborted()
    if(failure)throw failure
    if(closed)throw Error('MP4 导出已结束')
  }
  const packets=new Packets(bytes=>{
    queued+=bytes.length
    writes=writes.then(async()=>{
      if(!closed)await write(bytes)
      queued-=bytes.length
    }).catch(fail)
  })
  function push(t:Track,sample:Sample,config?:AllowSharedBufferSource){
    if(closed)return
    if(t===video&&sample.type==='key')t.keys.push(t.sizes.length+1)
    try{packets.append(t,sample,config)}catch(e){fail(e)}
  }
  try{
    ve=new VideoEncoder({error:fail,output:(c,m)=>push(video,c,m?.decoderConfig?.description)})
    ae=new AudioEncoder({error:fail,output:(c,m)=>push(audio,c,m?.decoderConfig?.description)})
    ve.configure(vc)
    ae.configure(ac)
  }catch(e){close();throw e}
  signal.addEventListener('abort',close,{once:true})
  const pcm=new Float32Array(2*step)
  async function frame(canvas:HTMLCanvasElement,left:Float32Array,right:Float32Array){
    try{
      check()
      if(canvas.width!==width||canvas.height!==height||left.length!==step||right.length!==step||frames>=seconds*fps)
        throw Error('MP4 画面尺寸或音频采样数不匹配')
      const deadline=performance.now()+30000
      while(ve.encodeQueueSize>8||ae.encodeQueueSize>8||queued>2*blockSize){
        if(performance.now()>deadline)throw Error('MP4 编码或写入超时，请检查本地磁盘')
        await new Promise(resolve=>setTimeout(resolve,4))
        check()
      }
      const timestamp=Math.round(frames*1e6/fps),duration=Math.round((frames+1)*1e6/fps)-timestamp
      const image=new VideoFrame(canvas,{timestamp,duration})
      try{ve.encode(image,{keyFrame:frames%fps===0})}finally{image.close()}
      pcm.set(left)
      pcm.set(right,step)
      const sound=new AudioData({...ac,format:'f32-planar',numberOfFrames:step,data:pcm,timestamp})
      try{ae.encode(sound)}finally{sound.close()}
      frames++
    }catch(e){close();throw failure??e}
  }
  async function finish(){
    try{
      check()
      if(frames!==seconds*fps)throw Error('缺少分镜画面，无法完成 MP4 导出')
      await Promise.all([ve.flush(),ae.flush()])
      check()
      packets.drain()
      await writes
      check()
      const index=movie(video,audio,width,height,seconds*rate)
      if(packets.base+index.length>2**31)throw Error('MP4 超过 2 GiB，请分段导出')
      for(let pos=0;pos<index.length;pos+=blockSize){
        await write(index.subarray(pos,pos+blockSize))
        check()
      }
    }catch(e){throw failure??signal.reason??e}
    finally{close()}
  }
  return {frame,finish,close}
}
