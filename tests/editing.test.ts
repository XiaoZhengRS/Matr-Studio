import { before, test } from 'node:test'
import assert from 'node:assert/strict'
import { sizeChoices } from '../src/web/sizes'

let graph:typeof import('../src/web/workflows')
let editor:typeof import('../src/web/editing')
before(async()=>{
  Object.assign(globalThis,{window:{MatrUI:{}}})
  graph=await import('../src/web/workflows')
  editor=await import('../src/web/editing')
})

test('copy a branch without connecting to the original nodes or sharing LoRA data',()=>{
  const flow=graph.template('image')
  flow.nodes[0].data.layers=[{model:'local:layer',weight:0.6,enabled:true}]
  flow.edges[0].selected=true
  const source=editor.fragment(flow,[flow.nodes[0],flow.nodes[2]])
  const result=editor.insertFragment(flow,source)
  const [a,b]=result.nodes.filter(n=>n.selected)
  assert.equal(result.nodes.length,8)
  assert.equal(result.edges.length,8)
  assert.equal(result.edges.at(-1)?.source,a.id)
  assert.equal(result.edges.at(-1)?.target,b.id)
  assert.equal(result.edges.at(-1)?.targetHandle,'in-clip')
  assert.equal(result.edges.some(e=>e.selected),false)
  assert.equal(a.position.x-flow.nodes[0].position.x,36)
  a.data.layers![0].weight=1
  assert.equal(flow.nodes[0].data.layers![0].weight,0.6)
  assert.equal(new Set(result.nodes.map(n=>n.id)).size,8)
  const again=editor.insertFragment(result,source)
  assert.equal(again.nodes.find(n=>n.selected)?.position.x,72)
  assert.equal(again.nodes.find(n=>n.selected)?.data.layers![0].weight,0.6)
})

test('paste between canvases, remove selected items and keep the rest of the graph',()=>{
  const image=graph.template('image'),video=graph.template('video')
  const section=editor.fragment(image,[image.nodes[0],image.nodes[2],image.nodes[3]])
  const pasted=editor.insertFragment(video,section,{x:360,y:420})
  assert.equal(pasted.edges.length,video.edges.length+2)
  const rest=editor.withoutItems(pasted,pasted.nodes.filter(n=>n.selected))
  assert.deepEqual(rest,video)
  const disconnected=editor.withoutItems(rest,[],[rest.edges[0]])
  assert.equal(disconnected.nodes.length,6)
  assert.equal(disconnected.edges.length,6)
  assert.throws(()=>editor.insertFragment({...image,nodes:Array(299).fill(image.nodes[0])},section),/300/)
})

test('presets align with each backend, preserve other parameters, and offer image correction',()=>{
  const sizes:number[][]=[]
  const choose=(w:number,h:number)=>sizes.push([w,h])
  const image=sizeChoices({kind:'size',w:513,h:639,batch:3},8,choose)
  image.forEach(item=>item.run())
  assert.deepEqual(sizes[0],[520,640])
  assert.ok(sizes.every(pair=>pair.every(px=>px%8===0)))
  sizes.length=0
  sizeChoices({kind:'videoSize',w:513,h:272},32,choose).forEach(item=>item.run())
  assert.ok(sizes.length>0&&sizes.every(pair=>pair.every(px=>px%32===0)))
})
