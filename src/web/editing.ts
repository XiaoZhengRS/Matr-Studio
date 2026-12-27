import { slim, spec, uid, type Flow, type FlowNode, type Mode } from './workflows'
import type { Config } from './local'
import type { XYPosition } from '@xyflow/react'

type Snapshot = {flow:Flow; components?:Partial<Config>}
export function editHistory() {
  return {undo:[] as Snapshot[],redo:[] as Snapshot[],group:'',time:0}
}

// Component choices follow an undoable model change, never the other canvas or GPU settings.
export function components(mode:Mode,cfg:Config):Partial<Config>{
  const {imageFamily,imageLayout,imageVae,clipL,clipG,videoFamily,h3Vae,h3Encoder,wanVae,wanEncoder}=cfg
  return mode==='image'?{imageFamily,imageLayout,imageVae,clipL,clipG}:{videoFamily,h3Vae,h3Encoder,wanVae,wanEncoder}
}

export function selectNodes(flow:Flow,ids:Set<string>):Flow{
  return {...flow,
    nodes:flow.nodes.map(n=>!!n.selected===ids.has(n.id)?n:{...n,selected:ids.has(n.id)}),
    edges:flow.edges.map(e=>e.selected?{...e,selected:false}:e)}
}

export function withoutItems(flow:Flow,nodes:FlowNode[],edges:Flow['edges']=[]):Flow{
  const remove=new Set(nodes.map(n=>n.id)),unplug=new Set(edges.map(e=>e.id))
  return {...flow,nodes:flow.nodes.filter(n=>!remove.has(n.id)),
    edges:flow.edges.filter(e=>!unplug.has(e.id)&&!remove.has(e.source)&&!remove.has(e.target))}
}

export function fragment(flow:Flow,nodes:FlowNode[]):Flow{
  const ids=new Set(nodes.map(n=>n.id))
  return slim({...flow,nodes,edges:flow.edges.filter(e=>ids.has(e.source)&&ids.has(e.target))})
}

// A paste owns its IDs, layer settings and internal connections. Never rewire the originals.
export function insertFragment(flow:Flow,source:Flow,center?:XYPosition):Flow{
  const {nodes,edges}=structuredClone(source)
  if(!nodes.length)return flow
  if(flow.nodes.length+nodes.length>300||flow.edges.length+edges.length>1500)
    throw Error('画布最多容纳 300 个节点和 1500 条连线')
  let x=36,y=36
  if(center){
    const left=Math.min(...nodes.map(n=>n.position.x))
    const right=Math.max(...nodes.map(n=>n.position.x+spec(n.data.kind).width))
    const top=Math.min(...nodes.map(n=>n.position.y))
    const bottom=Math.max(...nodes.map(n=>n.position.y+(n.data.collapsed?80:240)))
    x=center.x-(left+right)/2
    y=center.y-(top+bottom)/2
  }
  const occupied=(n:FlowNode)=>flow.nodes.some(other=>
    Math.abs(other.position.x-n.position.x-x)<18&&Math.abs(other.position.y-n.position.y-y)<18)
  for(let i=0;i<32&&nodes.some(occupied);i++){x+=36;y+=36}
  const ids=new Map(nodes.map(n=>[n.id,uid()]))
  const base=selectNodes(flow,new Set())
  return {...base,
    nodes:base.nodes.concat(nodes.map(n=>({...n,id:ids.get(n.id)!,selected:true,
      position:{x:n.position.x+x,y:n.position.y+y}}))),
    edges:base.edges.concat(edges.map(e=>({...e,id:uid(),source:ids.get(e.source)!,target:ids.get(e.target)!})))}
}
