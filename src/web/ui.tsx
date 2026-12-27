import { createContext, useContext, useEffect, useRef, useState, type ReactNode, type MouseEvent, type CSSProperties } from './vendor'
import { createPortal } from './vendor'
import { Check, ChevronDown, X, Box, Layers, HardDrive, type LucideIcon } from './vendor'
import { art, type Mode, type Inputs, type Kind } from './workflows'
import type { LocalModel, ModelKind } from './catalog'
import { native, notify, report } from './native'
const covers='covers.png'
export const media = {image:'coast.png', video:'sea.webm'}
export type MenuItem = { label:string; run:()=>void; icon?:LucideIcon; danger?:boolean; checked?:boolean; disabled?:boolean; key?:string }
export type Menu = { x:number; y:number; items:MenuItem[]; width?:number }
export type LibraryRequest = {kind: ModelKind | 'all'; node?:string; index?:number; add?:boolean; online?:boolean }
export type Product = {file:string;mode:Mode;url:string;time:number;bytes:number;width?:number;height?:number}
export type StudioContext = {
  downloads:import("./download").Downloads
  products:Product[]; latest:Partial<Record<Mode,Product>>; phase:string; h3:boolean; settings:()=>void
  models:LocalModel[]; mode:Mode; progress:number; starred:Record<string,boolean>
  update:(id:string,data:Partial<Inputs>,group?:string)=>void
  menu:(e:MouseEvent,items:MenuItem[])=>void
  openMenu:(menu:Menu)=>void
  nodeMenu:(id:string,e:MouseEvent)=>void
  pick:(request:LibraryRequest)=>void
  enlarge:(mode:Mode,product?:Product)=>void; star:(file:string)=>void; editPrompt:(id:string)=>void
  toast:(s:string)=>void; add:(kind:Kind)=>void
}
export const Studio=createContext<StudioContext>(null!)
export function useStudio(){return useContext(Studio)}

export function downloadMedia(mode:Mode){
  native('exportSample', mode).then(ok=>{if(ok)notify('示例作品已保存')}).catch(report)
}
export function Cover({model}:{model?:LocalModel}){
  const position=model && art[model.id]
  if (position===undefined) {
    const Icon=model?.kind==='lora'?Layers:model?HardDrive:Box
    return <span className="cover no-cover"><Icon size={22}/></span>
  }
  return <span className="cover" style={{
    backgroundImage:`url("${covers}")`,
    backgroundPosition:`${position%2*100}% ${position>1?100:0}%`}}/>
}
export function PopMenu({data,close}:{data:Menu;close:()=>void}){
  const ref=useRef<HTMLDivElement>(null)
  const width=Math.min(data.width??205,innerWidth-12)
  useEffect(()=>{
    const before=document.activeElement as HTMLElement
    const el=ref.current!
    const items=Array.from(el.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'))
    const current=items.find(item=>item.classList.contains('active'))??items[0]
    current?.focus({preventScroll:true})
    current?.scrollIntoView({block:'nearest'})
    function click(e:PointerEvent){ if(!el.contains(e.target as HTMLElement)) close() }
    function key(e:KeyboardEvent){
      if(e.isComposing||e.keyCode===229)return
      const index=items.indexOf(document.activeElement as HTMLButtonElement)
      if(e.key==='Escape'||e.key==='Tab'){
        before?.focus({preventScroll:true})
        close()
      }else if(e.key==='Home')items[0]?.focus()
      else if(e.key==='End')items.at(-1)?.focus()
      else if(e.key==='ArrowUp'||e.key==='ArrowDown')
        items[(index+(e.key==='ArrowUp'?-1:1)+items.length)%items.length]?.focus()
      else return
      e.preventDefault();e.stopPropagation()
    }
    window.addEventListener('pointerdown',click,true)
    window.addEventListener('keydown',key,true)
    window.addEventListener('resize',close)
    return ()=>{
      window.removeEventListener('pointerdown',click,true)
      window.removeEventListener('keydown',key,true)
      window.removeEventListener('resize',close)
    }
  },[data])
  return createPortal(<div className="pop-menu" ref={ref} role="menu"
    style={{width,left:Math.max(6,Math.min(data.x,innerWidth-width-10)),top:Math.max(6,Math.min(data.y,innerHeight-22-data.items.length*36))}}>
    {data.items.map(({label,run,icon:Icon,danger,checked,key,disabled},i)=><button key={i}
       disabled={disabled} role="menuitem" className={danger?'danger':checked?'active':''} onClick={()=>{close();run()}}>
      {Icon&&<Icon size={16}/>}<span>{label}</span>{key&&<kbd>{key}</kbd>}{checked&&<Check className="push" size={15}/>}
    </button>)}
  </div>,document.body)
}
export function Modal({title,icon:Icon,children,close,width=620,extra}:{title:string;icon?:LucideIcon;children:ReactNode;close:()=>void;width?:number;extra?:ReactNode}) {
  const ref=useRef<HTMLDivElement>(null)
  const initial=useRef(document.activeElement as HTMLElement)
  const dismiss=useRef(close)
  dismiss.current=close
  useEffect(()=>{
    const el=ref.current!
    if (!el.contains(document.activeElement)) el.focus()
    function keys(e:KeyboardEvent){
      if(e.isComposing||e.keyCode===229||e.defaultPrevented)return
      if(e.key==='Escape'){e.preventDefault();dismiss.current();return}
      if(e.key!=='Tab') return
      const items=Array.from(el.querySelectorAll<HTMLElement>('input,textarea,button,select,a,video,[tabindex]')).filter(x=>x.tabIndex>=0&&!x.hasAttribute('disabled')&&x.offsetWidth)
      if(e.shiftKey&&(document.activeElement===el||document.activeElement===items[0])){e.preventDefault();items.at(-1)?.focus()}
      if(!e.shiftKey&&document.activeElement===items.at(-1)){e.preventDefault();items[0]?.focus()}
    }
    window.addEventListener('keydown',keys)
    return ()=>{
      window.removeEventListener('keydown',keys)
      if(document.activeElement===document.body)initial.current?.focus?.({preventScroll:true})
    }
  },[])
  return createPortal(<div className="backdrop" onPointerDown={e=>{if(e.target===e.currentTarget)close()}}>
    <div role="dialog" aria-label={title} aria-modal="true" tabIndex={-1} className="modal" ref={ref} style={{width}}>
      <header>{Icon&&<Icon size={20}/>}<h2>{title}</h2>{extra}<button className="icon push" onClick={close} title="关闭"><X size={19}/></button></header>
      {children}
    </div>
  </div>,document.body)
}
export function Switch({value,set,label}:{value:boolean;set:(value:boolean)=>void;label:string}){
  return <button type="button" role="switch" title={label} aria-label={label} aria-checked={value} className={'switch '+(value?'on':'')} onClick={()=>set(!value)}><i/></button>
}
export function Dropdown({value,options,set,label}:{value:string;options:string[];set:(s:string)=>void;label:string}){
  const {openMenu}=useStudio()
  return <button aria-label={label} className="field dropdown" onClick={e=>{
    const r=e.currentTarget.getBoundingClientRect()
    openMenu({x:r.left,y:r.bottom+4,width:Math.max(r.width,164),items:options.map(s=>({label:s,checked:s===value,run:()=>set(s)}))})
  }}><span>{value}</span><ChevronDown size={15}/></button>
}
export function Numeric({value,set,min=0,max=99999,step=1,label,digits=0}:{value:number;set:(n:number)=>void;min?:number;max?:number;step?:number;label:string;digits?:number}){
  const [text,draft]=useState<string>()
  const commit=(n:number)=>{
    draft(undefined)
    const next=+Math.max(min,Math.min(max,n)).toFixed(digits)
    if(Number.isFinite(n)&&value!==next)set(next)
  }
  return <input type="number" aria-label={label} min={min} max={max} step={step} value={text??value.toFixed(digits)}
    onChange={e=>draft(e.target.value)} onBlur={e=>commit(e.target.value===''?value:Number(e.target.value))}
    onKeyDown={e=>{
      if(e.nativeEvent.isComposing)return
      if(e.key==='Escape'){e.preventDefault();e.currentTarget.value=String(value);e.currentTarget.blur()}
      if(e.key==='Enter'||(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s')e.currentTarget.blur()
    }}/>
}
export function Range({value,set,min=0,max=1,step=0.05,label,digits=2}:{value:number;set:(n:number)=>void;min?:number;max?:number;step?:number;label:string;digits?:number}){
  return <div className="range">
    <span>{label}</span>
    <input aria-label={label+'滑杆'} type="range" min={min} max={max} step={step} value={value} onChange={e=>set(Number(e.target.value))}
      style={{'--pct':(value-min)/(max-min)*100+'%'} as CSSProperties}/>
    <Numeric {...{value,set,min,max,step,digits,label}}/>
  </div>
}
