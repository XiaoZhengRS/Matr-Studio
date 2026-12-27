import { native } from './native'
import { mixShot, roleFor, sampleRate, scored, voiced, type Stereo, type Tracks } from './mix'
import type { Story, Shot, AudioFile } from './story'

export type Voice={id:string;name:string;language:string}
let installed:Promise<Voice[]>|undefined
export function voices(){
  return installed??=native<Voice[]>('voices').catch(e=>{installed=undefined;throw e})
}
export function autoVoice(story:Story,shot:Shot,list:Voice[]){
  const lang=/[\u3400-\u9fff]/.test(shot.dialogue)?'zh-':'en-'
  const available=list.filter(v=>v.language.startsWith(lang))
  const actors=Array.from(new Set(story.shots.map(s=>s.speaker.trim()))).sort((a,b)=>a.localeCompare(b,'zh-CN'))
  const index=actors.indexOf(shot.speaker.trim())
  return available.length?available[index%available.length]:undefined
}
const decoded=new Map<string,AudioBuffer>()
const loading=new Map<string,Promise<AudioBuffer>>()
let decoder:OfflineAudioContext|undefined
async function decode(key:string,read:()=>Promise<ArrayBuffer>){
  const cached=decoded.get(key)
  if(cached){
    decoded.delete(key);decoded.set(key,cached)
    return cached
  }
  const flight=loading.get(key)
  if(flight)return flight
  const pending=(async()=>{
    const bytes=await read()
    decoder??=new OfflineAudioContext(2,128,sampleRate)
    const buffer=await decoder.decodeAudioData(bytes).catch(()=>{throw Error('无法解码音频，请检查文件或改用 WAV 格式')})
    if(!buffer.length||buffer.numberOfChannels>2)throw Error('请使用有效的单声道或双声道音频')
    const size=(b:AudioBuffer)=>b.length*b.numberOfChannels*4
    const limit=128*1024*1024
    let total=size(buffer)
    if(total<=limit){
      for(const b of decoded.values())total+=size(b)
      for(const [k,b] of decoded){
        if(total<=limit)break
        decoded.delete(k);total-=size(b)
      }
      decoded.set(key,buffer)
    }
    return buffer
  })()
  loading.set(key,pending)
  try{return await pending}finally{loading.delete(key)}
}

export function imported({file,name}:AudioFile){
  return decode(file,async()=>{
    const url=file==='@tide'?'/tide.wav':'/audio/'+encodeURIComponent(file)
    const response=await fetch(url)
    if(!response.ok)throw Error('音频「'+name+'」缺失或无效，请重新导入')
    return response.arrayBuffer()
  })
}
export async function voiceLine(story:Story,shot:Shot){
  if(shot.recording)return imported(shot.recording)
  const role=roleFor(story,shot),text=shot.dialogue.trim()
  if(!text)throw Error('请先输入台词或导入配音')
  const voice=role.voice||autoVoice(story,shot,await voices())?.id||''
  const request={voice,text,rate:role.rate}
  return decode(JSON.stringify(request),async()=>{
    const {data}=await native<{data:string}>('synthesize',request)
    return Uint8Array.from(atob(data),c=>c.charCodeAt(0)).buffer
  })
}
function channels(b:AudioBuffer):Stereo{
  return [b.getChannelData(0),b.getChannelData(b.numberOfChannels-1)]
}
export async function getScore(story:Story){
  return scored(story)?channels(await imported(story.music!)):undefined
}
export async function lineTracks(story:Story,index:number,music?:Stereo):Promise<Tracks>{
  const shot=story.shots[index]
  if(!voiced(shot))return {music}
  try{
    const clip=await voiceLine(story,shot)
    if(clip.duration>shot.seconds+.001){
      const tip=clip.duration<=120?'请把时长调到 '+Math.ceil(clip.duration)+' 秒或更长':'请拆分台词或缩短录音'
      throw Error('配音长 '+clip.duration.toFixed(2)+' 秒，'+tip)
    }
    return {music,voice:channels(clip)}
  }catch(e){throw Error('第 '+(index+1)+' 镜'+(e as Error).message)}
}

let output:AudioContext|undefined
export function speakers(){
  output??=new AudioContext({sampleRate})
  if(output.state==='suspended')void output.resume()
  return output
}
export function playClip(ctx:AudioContext,buffer:AudioBuffer,offset:number,volume=1){
  const node=ctx.createBufferSource(),gain=ctx.createGain()
  node.buffer=buffer
  gain.gain.value=volume
  node.connect(gain).connect(ctx.destination)
  node.start(0,offset)
  return node
}
export async function previewClip(story:Story,index:number,offset:number,signal:AbortSignal){
  const ctx=speakers()
  const music=await getScore(story)
  if(signal.aborted)return
  const tracks=await lineTracks(story,index,music)
  if(signal.aborted)return
  const next=story.shots[index+1]
  if(next&&voiced(next))void voiceLine(story,next).catch(()=>{})
  if(!tracks.voice&&!tracks.music)return
  const buffer=ctx.createBuffer(2,story.shots[index].seconds*sampleRate,sampleRate)
  mixShot(story,index,tracks)(0,...channels(buffer))
  const node=playClip(ctx,buffer,offset)
  signal.addEventListener('abort',()=>node.stop(),{once:true})
}
