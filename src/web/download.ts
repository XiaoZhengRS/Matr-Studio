import {useEffect,useRef,useState} from './vendor'
import {native,read,report,write,notify} from './native'
import type {LocalModel} from './catalog'
import type {Start,Transfer} from './Online'

export type Downloads={
  transfer:Transfer
  start:(d:Start)=>Promise<Transfer|undefined>
  cancel:()=>void
}
export const downloading=(t:Transfer)=>['preparing','downloading','verifying'].includes(t.state)
export const downloadLabel=(t:Transfer)=>t.state==='downloading'&&t.total?
  '下载中 '+Math.floor(100*(t.received??0)/t.total)+'%':
  t.state==='preparing'?'正在准备':t.state==='paused'?'下载已暂停':t.state==='verifying'?'正在校验':'在线模型'

// Owned by the workspace, so closing or switching the modal never drops a completed file.
export function useDownloads(setModels:(ms:LocalModel[])=>void):Downloads{
  const [transfer,show]=useState<Transfer>({state:'idle'})
  const ticket=useRef(0)
  const running=useRef(false)
  function accept(t:Transfer){
    show(t)
    const model=t.model
    if(t.state==='done'&&model){
      const all=[model,...read<LocalModel[]>('models',[]).filter(m=>m.id!==model.id&&!m.example)]
      setModels(all)
      void write('models',all).then(ok=>{
        if(ok)return native('hub',{op:'ack',id:model.id})
      }).catch(report)
      if(!document.querySelector('.hub'))notify('已加入本地模型库 · '+model.name)
    }
  }
  useEffect(()=>{
    native<Transfer>('hub',{op:'status'}).then(t=>{if(ticket.current===0)accept(t)}).catch(report)
  },[])
  async function start(d:Start){
    if(running.current)return
    const {provider,repo,path,kind}=d
    const attempt=++ticket.current
    running.current=true
    show({state:'preparing',provider,repo,path,kind})
    let reading=false
    const timer=setInterval(async()=>{
      if(reading)return
      reading=true
      try{
        const t=await native<Transfer>('hub',{op:'status'})
        if(running.current&&ticket.current===attempt&&downloading(t))show(t)
      }catch(e){report(e as Error)}
      finally{reading=false}
    },380)
    try{
      const result=await native<Transfer>('hub',{op:'start',...d})
      accept(result)
      if(result.state==='failed'&&!document.querySelector('.hub'))notify(result.error??'模型下载失败')
      return result
    }catch(e){
      const failure:Transfer={state:'failed',provider,repo,path,kind,error:(e as Error).message}
      show(failure)
      return failure
    }finally{
      clearInterval(timer)
      running.current=false
    }
  }
  function cancel(){
    native<boolean>('hub',{op:'pause'}).then(ok=>{if(ok)notify('正在暂停，将保留已下载的部分')}).catch(report)
  }
  return {transfer,start,cancel}
}
