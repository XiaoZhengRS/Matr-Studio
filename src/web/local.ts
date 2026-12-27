import { refreshedModel,type LocalModel } from './catalog'
import { activeBranch, type Project, type Mode, type Flow } from './workflows'

export type Runtime = {found:boolean;root?:string;python?:string;torch?:string;comfy?:string;message?:string}
export type GPU = {
  available:boolean;driver?:string;cuda?:string;toolkit?:string;warning?:string
  devices:{index:number;name:string;totalMiB:number;usedMiB:number;util:number}[]
}
export type Config = {
  device:number;lowMemory:boolean;autoRelease:boolean;videoFamily:'auto'|'minimax'|'wan'
  imageFamily:'auto'|'sd15'|'sdxl';imageLayout:'auto'|'split'|'checkpoint';clipL:string;clipG:string
  imageVae:string;wanVae:string;wanEncoder:string;h3Vae:string;h3Encoder:string
}
export const defaults:Config={
  device:0,lowMemory:false,autoRelease:true,videoFamily:'auto',
  imageFamily:'auto',imageLayout:'auto',clipL:'',clipG:'',
  imageVae:'',wanVae:'',wanEncoder:'',h3Vae:'',h3Encoder:''
}
const safe=(m:LocalModel)=>/\.safetensors$/i.test(m.filename)&&m.id.startsWith('local:')
export function autoComponent(models:LocalModel[],h3:boolean,kind:'vae'|'text_encoder'){
  const pattern=h3?(kind==='vae'?/minimax.*h3.*video/i:/minimax.*h3/i):(kind==='vae'?/wan.*2[._-]?1/i:/umt5.*xxl/i)
  return models.find(m=>safe(m)&&m.kind===kind&&pattern.test(m.filename))
}
export function mergeInventory(existing:LocalModel[],found:LocalModel[]){
  const signature=(m:LocalModel)=>m.filename.toLowerCase()+'#'+m.size
  const known=new Set(existing.map(signature))
  const merged=new Map(existing.map(m=>[m.id,m]))
  for(const m of found){
    const old=merged.get(m.id)
    if(!old&&known.has(signature(m)))continue
    known.add(signature(m))
    merged.set(m.id,{...refreshedModel(m,old),kind:old?.kind??m.kind})
  }
  return [...merged.values()]
}
// Resolve only empty template slots and legacy preview IDs. A missing local ID
// must remain visible to the user and must never silently select other weights.
export function hydrate(flow:Flow,mode:Mode,models:LocalModel[]):Flow {
  const bases=models.filter(m=>safe(m)&&m.kind==='checkpoint')
  const pref=mode==='video'?['MiniMax H3','Wan 2.1']:['SD 1.5','SDXL']
  const choice=pref.map(f=>bases.find(m=>m.family===f)).find(Boolean)
  const old=flow.nodes.some(n=>n.data.kind==='model'&&['anime','wan','dream','flux'].includes(n.data.model??''))
  const nodes=flow.nodes.map(n=>{
    const d={...n.data}
    if(d.kind==='model'&&(!d.model||['anime','wan','dream','flux'].includes(d.model)))d.model=choice?.id??''
    if(d.layers)d.layers=d.layers.filter(l=>!['cinema','film','sky'].includes(l.model))
    if(old&&d.kind==='size'&&d.w===1024&&d.h===1280&&choice?.family==='SD 1.5')Object.assign(d,{w:512,h:640})
    if(old&&d.kind==='videoSize'&&d.w===960&&d.h===540&&d.seconds===4)Object.assign(d,{w:256,h:160,seconds:1})
    return {...n,data:d}
  })
  return {...flow,nodes}
}
export function populate(p:Project,models:LocalModel[]):Project{
  return {mode:p.mode,image:hydrate(p.image,'image',models),video:hydrate(p.video,'video',models)}
}
export function miniMax(flow:Flow,models:LocalModel[],options:Config){
  if(options.videoFamily!=='auto')return options.videoFamily==='minimax'
  const {model}=activeBranch(flow,'video')
  return models.find(m=>m.id===model?.data.model)?.family==='MiniMax H3'
}
export function imageFamily(base:LocalModel|undefined,options:Config):'sd15'|'sdxl'{
  if(options.imageFamily!=='auto')return options.imageFamily
  return base?.family==='SDXL'?'sdxl':'sd15'
}
export function imageSplit(base:LocalModel|undefined,options:Config){
  return options.imageLayout==='auto'?base?.component==='diffusion_model':options.imageLayout==='split'
}
export function parameters(mode:Mode,models:LocalModel[],options:Config,h3:boolean,base?:LocalModel){
  const {device,lowMemory,autoRelease}=options
  const common={device,lowMemory,autoRelease}
  if(mode==='image'){
    const family=imageFamily(base,options)
    return {...common,vae:options.imageVae,imageFamily:family,imageSplit:imageSplit(base,options),
      clipL:options.clipL,clipG:family==='sdxl'?options.clipG:''}
  }
  return {...common,videoFamily:h3?'minimax':'wan',
    vae:(h3?options.h3Vae:options.wanVae)||autoComponent(models,h3,'vae')?.id,
    textEncoder:(h3?options.h3Encoder:options.wanEncoder)||autoComponent(models,h3,'text_encoder')?.id
  }
}
