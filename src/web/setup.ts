import {useState,useRef,useEffect} from './vendor'
import {native,notify,report,write} from './native'
import type {Setup} from './Environment'
import type {Runtime} from './local'

type Status=Setup&{runtime?:Runtime}

// The install survives closing Settings. Only a successful native CUDA probe can
// mark the newly installed Python and ComfyUI pair as trusted.
export function useEnvironment(device:number,visible:boolean,root:string|undefined,refresh:()=>Promise<void>){
  const [setup,show]=useState<Status>({state:'idle'})
  const [pending,setPending]=useState(false)
  const active=useRef(false)
  const sequence=useRef(0)
  async function action(op:'info'|'start'|'choose'){
    if(active.current)return
    active.current=true
    const ticket=++sequence.current
    setPending(true)
    let reading=false
    const timer=op==='start'?setInterval(async()=>{
      if(reading)return
      reading=true
      try{
        const r=await native<Status>('environment',{op:'status'})
        if(r&&active.current&&sequence.current===ticket&&['downloading','verifying','extracting','testing'].includes(r.state))show(r)
      }catch(e){report(e as Error)}
      finally{reading=false}
    },400):undefined
    try{
      const r=await native<Status>('environment',{op,device})
      clearInterval(timer)
      ++sequence.current
      show(r)
      if(op==='start'&&r.state==='done'&&r.runtime?.found){
        await write('trustedRuntime',[r.runtime.root,r.runtime.python])
        await refresh().catch(report)
        notify('推理环境已安装，CUDA 验证通过')
      }else if(op==='start'&&r.error)notify(r.error)
    }catch(e){
      show(previous=>({...previous,state:'failed',error:(e as Error).message}))
    }finally{
      clearInterval(timer)
      active.current=false
      setPending(false)
    }
  }
  useEffect(()=>{if(visible)void action('info')},[device,visible,root])
  function pause(){native('environment',{op:'pause'}).catch(report)}
  return {setup,busy:pending,start:()=>void action('start'),pause,choose:()=>void action('choose'),info:()=>action('info')}
}
