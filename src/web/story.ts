import { activeBranch, uid, type Flow, type Mode } from './workflows'

export type AudioFile={file:string;name:string}
export type Role={speaker:string;voice:string;rate:number}
export const soundtrack:AudioFile={file:'@tide',name:'海风来信 · 钢琴与弦乐'}
export const transitions={cut:'直接切换',dissolve:'叠化',fade:'淡黑',wipe:'擦除',slide:'推入'} as const
export type Transition=keyof typeof transitions
export type Shot={
  id:string; title:string; scene:string; dialogue:string; speaker:string; seconds:number; file?:string
  recording?:AudioFile; muted?:boolean; volume?:number
  blurEdges?:boolean
  transition?:Transition; transitionMs?:number
}
export type Story={
  name:string; ratio:'16:9'|'9:16'|'1:1'; cast:string; style:string; shots:Shot[]
  roles?:Role[]; music?:AudioFile; musicLevel?:number; ducking?:boolean; loopMusic?:boolean
}
export const storyLimits={
  name:60,title:60,cast:2000,style:1000,scene:4000,speaker:40,dialogue:1000,shots:120,seconds:120
} as const

export function blankShot():Shot{
  return {id:uid(),title:'',scene:'',speaker:'',dialogue:'',seconds:4}
}
export function blankStory():Story{
  return {name:'未命名漫剧',ratio:'16:9',cast:'',style:'',shots:[blankShot()]}
}
export function sampleStory():Story{
  return {
    name:'海风来信',ratio:'16:9',
    music:soundtrack,musicLevel:35,
    roles:[{speaker:'阿澄',voice:'',rate:0.92},{speaker:'小时候的阿澄',voice:'',rate:1.08}],
    cast:'阿澄，24 岁，齐下巴的黑短发，红色防风衣，白色有线耳机',
    style:'手绘动画，盛夏的蓝绿色海岸，明亮的云影，细腻的逆光',
    shots:[
      {id:uid(),title:'晴空下的来信',file:'@sea',seconds:4,speaker:'阿澄',
        scene:'海岸全景，晴空下白云舒展，细浪把阳光推向岸边，空镜',
        dialogue:'海风送来了十年前的信。'},
      {id:uid(),title:'风中回眸',file:'@coast',seconds:5,speaker:'小时候的阿澄',transition:'dissolve',transitionMs:600,blurEdges:true,
        scene:'半身近景，红衣的阿澄在海边回眸，风吹起黑短发，耳机线轻晃',
        dialogue:'长大以后，你还会回来看海吗？'},
      {id:uid(),title:'纸船捎去回信',file:'@letter',seconds:4,speaker:'阿澄',transition:'wipe',transitionMs:500,
        scene:'背影中景，阿澄的红色衣角迎风扬起，一只白纸船从她手中飞向远处的灯塔',
        dialogue:'我把“会呀”折成了一只纸船。'}
    ]
  }
}

export function shotPrompt(story:Story,shot:Shot):string{
  return [story.cast,story.style,shot.scene].map(text=>text.trim()).filter(Boolean).join('\n')
}

function record(value:unknown):value is Record<string,unknown>{
  return typeof value==='object'&&value!==null&&!Array.isArray(value)
}
function text(value:unknown,limit:number,label:string):string{
  if(typeof value!=='string'||value.includes('\0'))throw Error(label+'应为有效文本')
  if(value.length>limit)throw Error(label+'不能超过 '+limit+' 个字符')
  return value
}
function duration(value:unknown,label:string):number{
  if(typeof value!=='number'||!Number.isInteger(value)||value<1||value>storyLimits.seconds)
    throw Error(label+'时长应为 1 至 '+storyLimits.seconds+' 的整数秒')
  return value
}
function bounded(value:unknown,min:number,max:number,label:string):number{
  if(typeof value!=='number'||!Number.isFinite(value)||value<min||value>max)
    throw Error(label+'应在 '+min+' 至 '+max+' 之间')
  return value
}
function flag(value:unknown,label:string){
  if(typeof value!=='boolean')throw Error(label+'格式错误')
  return value
}
function audioFile(value:unknown,label:string,theme=false):AudioFile{
  if(!record(value)||typeof value.file!=='string')throw Error(label+'无效')
  if(theme&&value.file===soundtrack.file)return soundtrack
  if(!/^matr_audio_[a-f0-9]{32}\.(wav|mp3|m4a|ogg|flac)$/.test(value.file))throw Error(label+'文件名无效')
  return {file:value.file,name:text(value.name,255,label+'名称')}
}
function soundSettings(raw:Record<string,unknown>){
  const extra:Partial<Story>={}
  if(raw.music!==undefined)extra.music=audioFile(raw.music,'背景音乐',true)
  if(raw.musicLevel!==undefined)extra.musicLevel=bounded(raw.musicLevel,0,100,'音乐音量')
  if(raw.ducking!==undefined)extra.ducking=flag(raw.ducking,'自动压低')
  if(raw.loopMusic!==undefined)extra.loopMusic=flag(raw.loopMusic,'循环播放')
  if(raw.roles!==undefined){
    if(!Array.isArray(raw.roles)||raw.roles.length>storyLimits.shots)throw Error('角色音色列表无效')
    const names=new Set<string>()
    extra.roles=raw.roles.map(r=>{
      if(!record(r))throw Error('角色音色无效')
      const speaker=text(r.speaker,storyLimits.speaker,'角色名').trim()
      if(names.has(speaker))throw Error('角色音色重复')
      names.add(speaker)
      return {speaker,voice:text(r.voice,512,'音色'),rate:bounded(r.rate,0.6,1.6,'语速')}
    })
  }
  return extra
}
function content(value:Record<string,unknown>,label:string){
  return {
    scene:text(value.scene,storyLimits.scene,label+'画面描述'),
    speaker:text(value.speaker,storyLimits.speaker,label+'角色名'),
    dialogue:text(value.dialogue,storyLimits.dialogue,label+'台词'),
    seconds:duration(value.seconds,label)
  }
}

// Accept only output names recognised by src/outputs.rs and the bundled samples.
function mediaFile(file:unknown):file is string{
  return file==='@coast'||file==='@sea'||file==='@letter'||(typeof file==='string'&&file.length<=255&&
    /^matr_[A-Za-z0-9_-]+\.(png|jpg|jpeg|webp|webm|mp4)$/.test(file))
}
export function readStory(raw:unknown):Story{
  if(!record(raw)||raw.version!==1||!record(raw.story))throw Error('请选择版本 1 的漫剧工程文件')
  const {name,ratio,cast,style,shots}=raw.story
  if(ratio!=='16:9'&&ratio!=='9:16'&&ratio!=='1:1')throw Error('漫剧画幅应为 16:9、9:16 或 1:1')
  if(!Array.isArray(shots)||!shots.length||shots.length>storyLimits.shots)
    throw Error('每部漫剧应包含 1 至 '+storyLimits.shots+' 个镜头')
  const ids=new Set<string>()
  return {
    name:text(name,storyLimits.name,'漫剧名'),ratio,
    cast:text(cast,storyLimits.cast,'角色设定'),
    style:text(style,storyLimits.style,'画风'),
    ...soundSettings(raw.story),
    shots:Array.from(shots,(shot:unknown,i):Shot=>{
      const label='第 '+(i+1)+' 镜的'
      if(!record(shot)||typeof shot.id!=='string'||!/^[A-Za-z0-9_-]{1,64}$/.test(shot.id)||ids.has(shot.id))
        throw Error(label+'编号无效或重复')
      ids.add(shot.id)
      const result:Shot={id:shot.id,title:text(shot.title,storyLimits.title,label+'标题'),...content(shot,label)}
      if(shot.recording!==undefined)result.recording=audioFile(shot.recording,label+'配音')
      if(shot.volume!==undefined)result.volume=bounded(shot.volume,0,100,label+'音量')
      if(shot.muted!==undefined)result.muted=flag(shot.muted,label+'静音')
      if(shot.blurEdges!==undefined)result.blurEdges=flag(shot.blurEdges,label+'图片填边')
      if(shot.transition!==undefined){
        if(typeof shot.transition!=='string'||!Object.hasOwn(transitions,shot.transition))throw Error(label+'转场无效')
        result.transition=shot.transition as Transition
      }
      if(shot.transitionMs!==undefined)result.transitionMs=bounded(shot.transitionMs,100,1000,label+'转场时长')
      if(shot.file!==undefined){
        if(!mediaFile(shot.file))throw Error(label+'素材名称无效，请使用作品库中的文件名')
        result.file=shot.file
      }
      return result
    })
  }
}

export function parseScript(script:string):Shot[]{
  const shots:Shot[]=[]
  for(const [i,raw] of script.split(/\r\n?|\n/).entries()){
    if(!raw.trim())continue
    const label='第 '+(i+1)+' 行的'
    if(shots.length>=storyLimits.shots)throw Error(label+'镜头超出 '+storyLimits.shots+' 镜上限')
    const columns=raw.split(/[|｜]/).map(s=>s.trim())
    if(columns.length!==1&&columns.length!==3&&columns.length!==4)
      throw Error(label+'格式有误，请填写画面，或使用“画面 | 角色 | 台词 | 秒数”')
    const [scene,speaker='',dialogue='',time]=columns
    if(!scene)throw Error(label+'画面描述不能为空')
    const shot=blankShot()
    const seconds=time?(/^\d+$/.test(time)?Number(time):NaN):shot.seconds
    shots.push({...shot,...content({scene,speaker,dialogue,seconds},label)})
  }
  if(!shots.length)throw Error('请至少填写一行画面描述')
  return shots
}

function timestamp(seconds:number){
  const parts=[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60]
  return parts.map(n=>String(n).padStart(2,'0')).join(':')+',000'
}
export function storySrt(story:Story):string{
  let time=0
  const cues:string[]=[]
  for(const shot of story.shots){
    const start=time
    time+=shot.seconds
    const lines=shot.dialogue.split(/\r\n?|\n/).map(line=>line.trim()).filter(Boolean)
    if(!lines.length)continue
    const speaker=shot.speaker.trim().replace(/[\r\n]+/g,' ')
    if(speaker)lines[0]=speaker+'：'+lines[0]
    cues.push([cues.length+1,timestamp(start)+' --> '+timestamp(time),...lines,''].join('\r\n'))
  }
  return cues.join('\r\n')
}

// Pick the closest exact aspect ratio to the current pixel count. A scale
// divisible by 32 works for both video backends and avoids implicit cropping.
function dimensions(ratio:Story['ratio'],mode:Mode,w:number,h:number,batch:number){
  const [x,y]=ratio.split(':').map(Number)
  const step=mode==='video'?32:8
  const lower=Math.ceil(64/(Math.min(x,y)*step))
  const pixelLimit=16_777_216/(mode==='image'?batch:1)
  const upper=Math.floor(Math.min(4096/Math.max(x,y),Math.sqrt(pixelLimit/(x*y)))/step)
  const closest=Math.round(Math.sqrt(w*h/(x*y))/step)
  const scale=Math.max(lower,Math.min(closest,upper))*step
  return {w:x*scale,h:y*scale}
}

export function storyboardFlow(story:Story,shot:Shot,mode:Mode,flow:Flow):Flow{
  if(!shot.scene.trim())throw Error('请先填写该镜头的画面描述')
  const {preview,sampler,positive,size}=activeBranch(flow,mode)
  const video=mode==='video'
  const sizeName=video?'视频参数':'图像尺寸'
  const linked=(src:string,target:string,port:string)=>flow.edges.some(e=>
    e.source===src&&e.target===target&&e.targetHandle==='in-'+port)
  if(!preview||flow.nodes.filter(n=>n.data.kind===preview.data.kind).length!==1)
    throw Error('请在'+(video?'生视频':'生图')+'画布中保留一个预览节点')
  if(!sampler||!linked(sampler.id,preview.id,mode))throw Error('请先将采样器连接到预览节点')
  if(!positive||!linked(positive.id,sampler.id,'positive'))throw Error('请先将正向提示词连接到采样器')
  if(!size||!linked(size.id,sampler.id,'latent'))throw Error('请先将'+sizeName+'连接到采样器')
  const output=dimensions(story.ratio,mode,size.data.w!,size.data.h!,size.data.batch??1)
  const timing=video?{seconds:duration(shot.seconds,'镜头')}:{}
  return {...flow,nodes:flow.nodes.map(node=>{
    if(node===positive)return {...node,data:{...node.data,prompt:shotPrompt(story,shot)}}
    if(node===size)return {...node,data:{...node.data,...output,...timing}}
    return node
  })}
}
