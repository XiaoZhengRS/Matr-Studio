import type { MenuItem } from './ui'
import type { Inputs } from './workflows'

type Preset = [string, number, number]
const images: Preset[] = [
  ['SD 1.5',512,512], ['SD 1.5',512,640], ['SD 1.5',640,512],
  ['SD 1.5',512,768], ['SD 1.5',768,512], ['SD 1.5',768,432], ['SD 1.5',432,768],
  ['SDXL',1024,1024], ['SDXL',896,1120], ['SDXL',1120,896],
  ['SDXL',1280,720], ['SDXL',720,1280]
]
// Multiples of 32 keep both Wan and H3 presets exact after video alignment.
const videos: Preset[] = [
  ['小样',256,160], ['小样',160,256], ['方形',384,384],
  ['横屏',512,288], ['竖屏',288,512], ['横屏',512,384], ['竖屏',384,512],
  ['横屏',1024,576], ['竖屏',576,1024]
]

export function aspect(w:number,h:number) {
  if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1)return '自定义'
  let x=w,y=h
  while(y)[x,y]=[y,x%y]
  return Math.max(w,h)/x>32?'自定义':w/x+':'+h/x
}

export function sizeChoices(data:Inputs,step:number,apply:(w:number,h:number)=>void):MenuItem[] {
  const video=data.kind==='videoSize'
  const round=(n:number)=>Math.ceil(n/step)*step
  const width=round(data.w!),height=round(data.h!)
  const presets=video?videos:images
  const items:MenuItem[]=presets.map(([label,w,h])=>{
    const factor=w*h/(width*height)
    const checked=w===data.w&&h===data.h
    return {
      label:label+'　'+w+' × '+h+'　'+aspect(w,h),
      key:factor>=1.5?'像素 ×'+factor.toFixed(1):undefined,
      checked,run:()=>{if(!checked)apply(w,h)}
    }
  })
  if(!video&&(width!==data.w||height!==data.h)&&width<=4096&&height<=4096&&width>=64&&height>=64){
    items.unshift({label:'向上对齐至 '+width+' × '+height,run:()=>apply(width,height)})
  }
  return items
}
