import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createMp4 } from '../src/web/mp4'

// Keep container tests independent of hardware codecs. An oversized opening
// keyframe and variable packet lengths exercise block boundaries and stco.
const canvas={width:1280,height:720} as HTMLCanvasElement
const pcm=new Float32Array(2000)
function codecs(){
  let closed=0
  class Frame {
    constructor(public init:any){}
    close(){}
  }
  class Encoder {
    static async isConfigSupported(){return {supported:true}}
    constructor(public options:any){}
    state='configured'
    encodeQueueSize=0
    configure(){}
    async flush(){}
    close(){this.state='closed';closed++}
    emit(bytes:number,tag:number,key:boolean){
      this.options.output({type:key?'key':'delta',byteLength:bytes,copyTo:(dst:Uint8Array)=>dst.fill(tag)},
        {decoderConfig:{description:Uint8Array.of(1,2,3)}})
    }
  }
  class Video extends Encoder {
    frames=0
    encode(_image:Frame,{keyFrame}:{keyFrame:boolean}){
      this.emit(this.frames++===0?300000:25000,0xcc,keyFrame)
    }
  }
  class Audio extends Encoder {
    samples=0
    encode(sound:Frame){
      this.samples+=sound.init.numberOfFrames
      while(this.samples>=1024){this.samples-=1024;this.emit(512,0xaa,true)}
    }
    async flush(){if(this.samples)this.emit(512,0xaa,true)}
  }
  Object.assign(globalThis,{VideoEncoder:Video,AudioEncoder:Audio,VideoFrame:Frame,AudioData:Frame})
  return ()=>closed
}

function boxes(bytes:Buffer){
  const parts:{name:string;body:Buffer}[]=[]
  for(let pos=0;pos<bytes.length;){
    const size=bytes.readUInt32BE(pos)
    assert.ok(size>=8&&pos+size<=bytes.length)
    parts.push({name:bytes.toString('ascii',pos+4,pos+8),body:bytes.subarray(pos+8,pos+size)})
    pos+=size
  }
  return parts
}
function child(bytes:Buffer,...path:string[]):Buffer{
  return path.reduce((box,name)=>boxes(box).find(item=>item.name===name)!.body,bytes)
}
function words(bytes:Buffer){
  return Array.from({length:bytes.length/4},(_,i)=>bytes.readUInt32BE(i*4))
}

test('muxes complete mdat blocks and indexes both tracks on the same 48 kHz clock',async()=>{
  const closed=codecs()
  const writes:Uint8Array[]=[]
  let writing=false
  const mp4=await createMp4(1280,720,2,async bytes=>{
    assert.equal(writing,false)
    writing=true
    await new Promise(resolve=>setTimeout(resolve,1))
    writes.push(bytes)
    writing=false
  },new AbortController().signal)
  for(let n=0;n<48;n++)await mp4.frame(canvas,pcm,pcm)
  await mp4.finish()
  mp4.close()
  assert.equal(closed(),2)
  const data=Buffer.concat(writes),top=boxes(data)
  assert.equal(top[0].name,'ftyp')
  assert.equal(top.at(-1)?.name,'moov')
  assert.ok(top.length>4&&top.slice(1,-1).every(item=>item.name==='mdat'))
  const movie=child(data,'moov')
  assert.deepEqual(words(child(movie,'mvhd')).slice(3,5),[48000,96000])
  const tracks=boxes(movie).filter(item=>item.name==='trak')
  assert.equal(tracks.length,2)
  for(const [i,t] of tracks.entries()){
    const stbl=child(t.body,'mdia','minf','stbl')
    assert.equal(child(stbl,'stsd').toString('ascii',12,16),i?'mp4a':'avc1')
    assert.deepEqual(words(child(stbl,'stts')),i?[0,2,93,1024,1,768]:[0,1,48,2000])
    if(!i)assert.deepEqual(words(child(stbl,'stss')),[0,2,1,25])
    const [,,total,...sizes]=words(child(stbl,'stsz'))
    const [,count,...offsets]=words(child(stbl,'stco'))
    assert.equal(total,i?94:48)
    assert.equal(count,total)
    assert.equal(offsets.length,total)
    offsets.forEach((offset,j)=>{
      assert.equal(data[offset],i?0xaa:0xcc)
      assert.equal(data[offset+sizes[j]-1],i?0xaa:0xcc)
    })
  }
})

test('partial timelines, aborted encoders and failing disks never write a movie index',async()=>{
  const closed=codecs(),signal=new AbortController()
  let writes=0
  const write=async()=>{writes++}
  const partial=await createMp4(1280,720,1,write,signal.signal)
  await assert.rejects(partial.finish(),/缺少/)
  const canceled=await createMp4(1280,720,1,write,signal.signal)
  signal.abort()
  await assert.rejects(canceled.frame(canvas,pcm,pcm),{name:'AbortError'})
  assert.equal(closed(),4)
  assert.equal(writes,0)
  const disk=await createMp4(1280,720,1,async()=>{writes++;throw Error('disk full')},new AbortController().signal)
  await assert.rejects(async()=>{
    for(let i=0;i<24;i++)await disk.frame(canvas,pcm,pcm)
    await disk.finish()
  },/disk full/)
  assert.equal(writes,1)
  assert.equal(closed(),6)
})

test('exact AAC boundaries need no tail entry, canceling the last write still rejects',async()=>{
  const closed=codecs(),signal=new AbortController()
  let sawIndex=false
  const encoder=await createMp4(1280,720,8,async bytes=>{
    const buffer=Buffer.from(bytes)
    if(buffer.toString('ascii',4,8)!=='moov')return
    const audio=boxes(child(buffer,'moov')).filter(b=>b.name==='trak')[1]
    assert.deepEqual(words(child(audio.body,'mdia','minf','stbl','stts')),[0,1,375,1024])
    sawIndex=true
    signal.abort()
  },signal.signal)
  for(let n=0;n<192;n++)await encoder.frame(canvas,pcm,pcm)
  await assert.rejects(encoder.finish(),{name:'AbortError'})
  assert.equal(sawIndex,true)
  assert.equal(closed(),2)
})
