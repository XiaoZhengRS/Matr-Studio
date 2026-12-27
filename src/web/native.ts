// Browser view of the Rust command interface. The shell only accepts named operations.
type Payload = { id:number; value?:unknown; error?:string }
type Awaiter = {resolve:(value:any)=>void; reject:(e:Error)=>void}
const host=window as any
let id=0
const pending=new Map<number,Awaiter>()
host.matrReply=({id,value,error}:Payload)=>{
  const handler=pending.get(id)
  if(!handler)return
  pending.delete(id)
  if(error)handler.reject(new Error(error))
  else handler.resolve(value)
}
export function native<T=unknown>(action:string,payload?:unknown):Promise<T>{
  return new Promise((resolve,reject)=>{
    if(!host.ipc)return reject(new Error('请从 Matr Studio 客户端打开'))
    pending.set(++id,{resolve,reject})
    host.ipc.postMessage(JSON.stringify({id,action,payload}))
  })
}
export const read=<T,>(key:string,fallback:T):T=>host.matrState?.[key]??fallback
export async function write(key:string,value:unknown){
  if(host.matrWarning){
    notify(host.matrWarning+' 已暂停保存，请先导出工作流。')
    return false
  }
  host.matrState[key]=value
  try{
    return await native<boolean>('saveState',host.matrState)
  }catch(e){
    report(e as Error)
    return false
  }
}
export function notify(message:string){
  window.dispatchEvent(new CustomEvent('matr-status',{detail:message}))
}
export const report=(e:Error)=>notify(e.message)
