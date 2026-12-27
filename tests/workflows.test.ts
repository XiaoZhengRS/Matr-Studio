import { before, test } from 'node:test'
import assert from 'node:assert/strict'
import type { Flow, Mode } from '../src/web/workflows'
import type { LocalModel } from '../src/web/catalog'

let graph:typeof import('../src/web/workflows')
let local:typeof import('../src/web/local')
before(async()=>{
  // The workflow definitions only reference icons at module initialization.
  Object.assign(globalThis,{window:{MatrUI:{}}})
  graph=await import('../src/web/workflows')
  local=await import('../src/web/local')
})

function restore(flow:Flow,mode:Mode='image'){
  return graph.readFlow(JSON.stringify({version:1,mode,flow})).flow
}

test('connected branches take precedence over unrelated nodes and the LoRA CLIP source',()=>{
  const flow=graph.template('video')
  flow.nodes[0].data.model='h3'
  const mix=graph.newNode('lora',{x:0,y:0},'video','mix')
  const other=graph.newNode('model',{x:0,y:0},'video','other')
  other.data.model='wan'
  flow.nodes.push(mix)
  flow.nodes.unshift(other)
  for(const kind of ['videoSize','videoSampler','positive','negative'] as const){
    flow.nodes.unshift(graph.newNode(kind,{x:0,y:0},'video'))
  }
  flow.edges[0]=graph.connect('mix','5','model')
  flow.edges.push(graph.connect('1','mix','model'),graph.connect('other','mix','clip'))
  const branch=graph.activeBranch(restore(flow,'video'),'video')
  assert.deepEqual([branch.model,branch.size,branch.positive,branch.negative,branch.sampler,branch.preview].map(n=>n?.id),
    ['1','2','3','4','5','6'])
  const models=[{id:'wan',family:'Wan 2.1'},{id:'h3',family:'MiniMax H3'}] as LocalModel[]
  assert.equal(local.miniMax(flow,models,local.defaults),true)
  assert.equal(local.miniMax(flow,models,{...local.defaults,videoFamily:'wan'}),false)
})

test('unconnected drafts fall back to editable nodes and empty flows round-trip',()=>{
  const flow=graph.template('image')
  flow.edges=[]
  const branch=graph.activeBranch(restore(flow),'image')
  assert.equal(branch.model?.id,'1')
  assert.equal(branch.sampler?.id,'5')
  assert.equal(branch.positive?.id,'3')
  const blank={name:'空白',nodes:[],edges:[]}
  assert.deepEqual(restore(blank),blank)
  assert.equal(graph.activeBranch(blank,'image').model,undefined)
})

test('multi-stage LoRA follows each model input and stops on a cycle in an older saved canvas',()=>{
  const flow=graph.template('image')
  flow.nodes.unshift(graph.newNode('model',{x:0,y:0},'image','other'))
  for(const id of ['a','b'])flow.nodes.push(graph.newNode('lora',{x:0,y:0},'image',id))
  flow.edges[0]=graph.connect('b','5','model')
  flow.edges.push(graph.connect('a','b','model'),graph.connect('1','a','model'))
  assert.equal(graph.activeBranch(flow,'image').model?.id,'1')
  flow.edges.pop()
  flow.edges.push(graph.connect('b','a','model'))
  assert.equal(graph.activeBranch(flow,'image').model,undefined)
})

test('valid ports allow replacing an input but reject indirect cycles through other ports',()=>{
  const nodes=['a','b','c','d'].map(id=>graph.newNode('lora',{x:0,y:0},'image',id))
  const edges=[graph.connect('a','b','model'),graph.connect('b','c','clip')]
  assert.equal(graph.canConnect(graph.connect('d','b','model'),nodes,edges),true)
  assert.equal(graph.canConnect(graph.connect('c','a','clip'),nodes,edges),false)
  assert.equal(graph.canConnect(graph.connect('a','a','clip'),nodes,edges),false)
  assert.equal(graph.canConnect(graph.connect('a','d','latent'),nodes,edges),false)
  const flow=graph.template('image')
  flow.nodes.push(...nodes)
  flow.edges.push(...edges,graph.connect('c','a','clip'))
  assert.throws(()=>restore(flow),/循环/)
})

test('import rejects broken edges and duplicate inputs instead of partially restoring them',()=>{
  const flow=graph.template('image')
  const withExtra=(edge:Flow['edges'][number])=>restore({...flow,edges:[...flow.edges,edge]})
  assert.throws(()=>withExtra(graph.connect('missing','5','positive')),/连线/)
  assert.throws(()=>withExtra(graph.connect('1','6','model')),/连线/)
  assert.throws(()=>withExtra({...flow.edges[0],targetHandle:'in-clip'}),/连线/)
  assert.throws(()=>withExtra({...flow.edges[0]}),/多个来源|重复/)
})

test('import checks UTF-8 node identifiers and invalid parameters without changing valid LoRA data',()=>{
  const flow=graph.template('image')
  const model=flow.nodes[0]
  model.data.layers=[{enabled:true,model:'local:layer',weight:0.65}]
  assert.deepEqual(restore(flow).nodes[0].data,model.data)
  const extra=(id:string)=>restore({...flow,nodes:[...flow.nodes,{...model,id}]})
  assert.throws(()=>extra('1'),/节点/)
  assert.throws(()=>extra('  '),/节点/)
  assert.throws(()=>extra('测'.repeat(43)),/节点/)
  assert.throws(()=>graph.readFlow('{'),/格式/)
  const valid=JSON.stringify({mode:'image',flow})
  assert.throws(()=>graph.readFlow(valid.replace('"weight":0.65','"weight":null')),/LoRA/)
  assert.throws(()=>graph.readFlow(valid.replace('"w":512','"w":"512"')),/参数/)
})
