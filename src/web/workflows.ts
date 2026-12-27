import type { Node, Edge, XYPosition, Connection } from '@xyflow/react'
import type { LocalModel, ModelKind } from './catalog'
import {
  Box, Layers, Image, Film, Scan, Clapperboard, FileImage, WandSparkles,
  SlidersHorizontal, PictureInPicture2, FileVideo, TextCursorInput, StickyNote, ScanLine,
  Text, TextQuote, Binary, ImageUpscale, Camera, type LucideIcon
} from './vendor'

export type Mode = 'image' | 'video'
export type Output = 'local' | 'cloud'
export type Layer = { model: string; enabled: boolean; weight: number }
export const colors = {
  model: '#9265ed', clip: '#ecaa3e', positive: '#28b38b', negative: '#f36d7e',
  latent: '#59a4f6', image: '#4d85f2', video:'#7163ef', text: '#21b195', vae:'#ec78aa'
}
export type Signal = keyof typeof colors
export const signalNames: Record<Signal, string> = {
  model: '模型', clip: 'CLIP', positive: '正向条件', negative: '负向条件',
  latent: '潜空间', image: '图像', video: '视频', text: '文本', vae:'VAE'
}

type Definition = { name:string; icon:LucideIcon; tone:string; width:number; inputs:Signal[]; outputs:Signal[]; keywords?:string }
export const definitions = {
  model: { name:'模型加载', icon:Box, tone:'violet', width:254, inputs:[], outputs:['model','clip'], keywords:'底模 checkpoint' },
  lora: { name:'LoRA 叠加', icon:Layers, tone:'violet', width:254, inputs:['model','clip'], outputs:['model','clip'] },
  vae: { name:'VAE 加载', icon:Binary, tone:'violet', width:248, inputs:[], outputs:['vae'] },
  positive: { name:'正向提示词', icon:Text, tone:'mint', width:282, inputs:['clip'], outputs:['positive'], keywords:'prompt text' },
  negative: { name:'负向提示词', icon:Text, tone:'pink', width:282, inputs:['clip'], outputs:['negative'], keywords:'negative prompt' },
  merge: { name:'文本拼接', icon:TextQuote, tone:'mint', width:252, inputs:['text'], outputs:['text'] },
  text: { name:'文本输入', icon:TextCursorInput, tone:'mint', width:252, inputs:[], outputs:['text'] },
  sampler: { name:'K 采样器', icon:SlidersHorizontal, tone:'orange', width:248, inputs:['positive','model','negative','latent'], outputs:['image'], keywords:'ksampler Euler 采样' },
  size: { name:'图像尺寸', icon:Scan, tone:'sky', width:254, inputs:[], outputs:['latent'], keywords:'宽度 高度 画幅 初始潜变量' },
  decode: { name:'VAE 解码', icon:ScanLine, tone:'sky', width:230, inputs:['latent','vae'], outputs:['image'] },
  upload: { name:'加载图像', icon:FileImage, tone:'sky', width:262, inputs:[], outputs:['image'] },
  upscale: { name:'图像放大', icon:ImageUpscale, tone:'sky', width:235, inputs:['image'], outputs:['image'] },
  preview: { name:'图像预览', icon:Image, tone:'blue', width:332, inputs:['image'], outputs:[], keywords:'保存图片' },
  videoSize: { name:'视频参数', icon:Clapperboard, tone:'sky', width:254, inputs:[], outputs:['latent'], keywords:'时长 帧率 fps 宽度 视频尺寸' },
  videoSampler: { name:'视频采样器', icon:WandSparkles, tone:'orange', width:248, inputs:['positive','model','negative','latent'], outputs:['video'] },
  frame: { name:'首帧引导', icon:PictureInPicture2, tone:'indigo', width:254, inputs:['image'], outputs:['latent'] },
  videoUpload: { name:'加载视频', icon:FileVideo, tone:'indigo', width:278, inputs:[], outputs:['video'] },
  videoPreview: { name:'视频预览', icon:Film, tone:'indigo', width:390, inputs:['video'], outputs:[], keywords:'保存视频' },
  capture: { name:'视频抽帧', icon:Camera, tone:'indigo', width:237, inputs:['video'], outputs:['image'] },
  note: { name:'便签', icon:StickyNote, tone:'yellow', width:231, inputs:[], outputs:[] },
} satisfies Record<string, Definition>

export type Kind = keyof typeof definitions
export const spec = (kind:Kind):Definition => definitions[kind]
export const groups: [string, Kind[]][] = [
  ['模型', ['model','lora','vae']],
  ['文本', ['positive','negative','text','merge']],
  ['采样', ['sampler','size','decode']],
  ['图像', ['upload','upscale','preview']],
  ['视频', ['videoSize','videoSampler','frame','videoUpload','capture','videoPreview']],
  ['工具', ['note']]
]
export const kinds:Record<ModelKind,string> = { checkpoint:'底模', lora:'LoRA', vae:'VAE', controlnet:'ControlNet' }
export const demoModels: LocalModel[] = ([
  ['anime','Animagine XL 3.1','checkpoint','SDXL',6.46],
  ['dream','RealVisXL V5.0','checkpoint','SDXL',6.46],
  ['wan','Wan 2.1 T2V 1.3B','checkpoint','Wan 2.1',2.65],
  ['flux','FLUX.1 Dev','checkpoint','FLUX.1',22.17],
  ['film','Anime Film Style','lora','SDXL',0.214],
  ['sky','Summer Light','lora','SDXL',0.148],
  ['cinema','Cinematic Motion','lora','Wan 2.1',0.288],
  ['xl','SDXL VAE','vae','SDXL',0.31],
] as const).map(([id,name,kind,family,size])=>({
  id,name,kind,family,size:Math.round(size*1024**3),filename:name.replaceAll(' ','_')+'.safetensors',relativePath:'',example:true
}))
export const art: Record<string,number> = { anime:0, dream:1, wan:2, flux:3, film:2, sky:0, cinema:3, xl:1 }
export type Inputs = {
  kind: Kind; title?:string; model?:string; layers?:Layer[]; prompt?:string; w?:number; h?:number;
  batch?:number; seconds?:number; fps?:number; steps?:number; cfg?:number; algorithm?:string; scheduler?:string;
  seed?:number; denoise?:number; amount?:number; collapsed?:boolean
}
export type FlowNode = Node<Inputs, 'studio'>
export type Flow = { name:string; nodes: FlowNode[]; edges: Edge[] }
export type Project = { mode:Mode; image:Flow; video:Flow }
export const uid = () => Math.random().toString(36).slice(2,11)
export const isVideo = (kind:Kind) => kind.startsWith('video') || kind==='frame' || kind==='capture'
export function newNode(kind:Kind,position:XYPosition,mode:Mode,id=uid()):FlowNode {
  const video=mode==='video'
  const layer = {model:video?'cinema':'film',enabled:true,weight:video?0.65:0.8}
  const defaults:Partial<Record<Kind,Partial<Inputs>>> = {
    model:{model:video?'wan':'anime', layers:[layer]},
    vae:{model:'xl'}, lora:{layers:[layer]},
    size:{w:1024,h:1280,batch:1}, videoSize:{w:960,h:540,seconds:4,fps:24},
    sampler:{steps:28,cfg:7,algorithm:'DPM++ 2M',scheduler:'Karras',seed:428619375,denoise:1},
    videoSampler:{steps:30,cfg:5,algorithm:'Euler',scheduler:'Simple',seed:93625184,denoise:1},
    positive:{prompt:video?'A quiet summer bay, sunlight sparkling on turquoise waves, a distant sailboat, seagulls flying over the coast, cinematic anime, gentle breeze, wide shot':'masterpiece, best quality, 1girl, short black hair, red jacket, looking back, seaside, blue sky, white clouds, summer breeze, anime style, cinematic lighting, highly detailed'},
    negative:{prompt:video?'flicker, jitter, motion blur, distorted shapes, low quality, watermark':'low quality, blurry, bad anatomy, extra fingers, deformed, worst quality, text, watermark'},
    upscale:{amount:2},frame:{amount:0.75},capture:{amount:1}
  }
  return {id,type:'studio',position,dragHandle:'.node-title',data:{kind,...defaults[kind]}}
}
export function connect(source:string,target:string,signal:Signal):Edge {
  return {id:uid(),type:'wire',source,target,sourceHandle:'out-'+signal,targetHandle:'in-'+signal}
}
export function layout(mode:Mode) {
  const video=mode==='video'
  return [
    ['model',0,22], [video?'videoSize':'size',0,390], ['positive',329,0], ['negative',329,348],
    [video?'videoSampler':'sampler',686,67],[video?'videoPreview':'preview',1006,video?87:20]
  ] as [Kind,number,number][]
}
export function template(mode:Mode):Flow {
  const nodes=layout(mode).map(([kind,x,y],i)=>newNode(kind,{x,y},mode,String(i+1)))
  return {name: mode==='image'?'夏日海风':'晴空海岸',nodes,
    edges:[connect('1','5','model'),connect('1','3','clip'),connect('1','4','clip'),
      connect('3','5','positive'),connect('4','5','negative'),connect('2','5','latent'),
      connect('5','6',mode)]
  }
}
export function initialProject():Project {
  return {mode:'image',image:template('image'),video:template('video')}
}
export function canConnect(c:Connection|Edge,nodes:FlowNode[]) {
  const s=nodes.find(n=>n.id===c.source), t=nodes.find(n=>n.id===c.target)
  const signal=c.sourceHandle?.slice(4) as Signal
  return !!s && !!t && s!==t && c.sourceHandle==='out-'+signal && c.targetHandle==='in-'+signal &&
    spec(s.data.kind).outputs.includes(signal) && spec(t.data.kind).inputs.includes(signal)
}
export function slim(flow:Flow): Flow {
  return {
    name:flow.name,
    nodes:flow.nodes.map(({id,type,data,position,dragHandle})=>({id,type,position,data,dragHandle})),
    edges:flow.edges.map(({id,source,target,type,sourceHandle,targetHandle})=>({id,type,source,target,sourceHandle,targetHandle}))
  }
}
export function readFlow(raw:string):{mode:Mode;flow:Flow} {
  const {mode,flow}=JSON.parse(raw) as {mode:Mode;flow:Flow}
  if(!['image','video'].includes(mode)||!Array.isArray(flow?.nodes)||flow.nodes.length>300||
    !Array.isArray(flow.edges)||flow.edges.length>1500||typeof flow.name!=='string') throw Error('工作流格式错误')
  const ids=new Set<string>()
  const nodes=flow.nodes.map(({id,position,data})=>{
    if(!Object.hasOwn(definitions,data.kind)||typeof id!=='string'||!id||ids.has(id)||
      !Number.isFinite(position.x)||!Number.isFinite(position.y)) throw Error('无效节点')
    ids.add(id)
    const node=newNode(data.kind,{x:position.x,y:position.y},mode,id)
    const allowed = {...node.data,prompt:'',title:'',collapsed:false}
    for (const [key,val] of Object.entries(data)) {
      if (!Object.hasOwn(allowed,key) || Array.isArray(val) || val===null || typeof val==='object') continue
      if(typeof val===typeof allowed[key as keyof Inputs]) Object.assign(node.data,{[key]:val})
    }
    if(Array.isArray(data.layers)&&node.data.layers) node.data.layers = data.layers.filter(l=>typeof l?.model==='string'&&typeof l.weight==='number'&&typeof l.enabled==='boolean').map(({model,weight,enabled})=>({model,weight,enabled}))
    return node
  })
  const edges=flow.edges.filter(e=>canConnect(e,nodes)).map(e=>connect(e.source,e.target,e.sourceHandle!.slice(4) as Signal))
  return {mode,flow:{name:flow.name.slice(0,60),nodes,edges}}
}
