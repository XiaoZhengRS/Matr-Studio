import { before, test } from 'node:test'
import assert from 'node:assert/strict'
import type { LocalModel } from '../src/web/catalog'

let library:typeof import('../src/web/modelList')
before(async()=>{
  Object.assign(globalThis,{window:{MatrUI:{}}})
  library=await import('../src/web/modelList')
})
const model:LocalModel={id:'a',name:'Model 10',kind:'lora',family:'SDXL',filename:'a.SAFETENSORS',relativePath:'styles/a.SAFETENSORS',size:77}
const catalog:LocalModel[]=[
  model,
  {...model,id:'b',name:'Model 2',size:123,kind:'checkpoint',origin:{provider:'hf',repo:'team/aurora',path:'m.safetensors',revision:'main'}},
  {...model,id:'c',name:'Model 3',size:16,filename:'c.GGUF',family:'SD 1.5'},
  {...model,id:'sample',example:true},
]
const filters={kind:'all',family:'',format:'',query:'',onlyStars:false,favorites:new Set(['b','c']),order:'index'} as const

test('search combines model metadata, category, file type and favorites',()=>{
  const result=library.modelList(catalog,{...filters,query:'  AURORA  底模 sdxl ',onlyStars:true,format:'safetensors'})
  assert.deepEqual(result.filtered.map(m=>m.id),['b'])
  assert.equal(result.selected,0)
  assert.equal(result.local.length,3)
  assert.deepEqual(result.formats,['gguf','safetensors'])
  const empty=library.modelList(catalog,{...filters,kind:'lora',family:'SDXL',onlyStars:true})
  assert.deepEqual(empty.rows,[])
  assert.equal(empty.selected,-1)
  assert.equal(library.unavailable(model),undefined)
  assert.match(library.unavailable(catalog[2])!,/safetensors/)
})

test('sorting preserves user index order and handles numeric names',()=>{
  const ids=(order:import('../src/web/modelList').Order)=>library.modelList(catalog,{...filters,order}).rows.map(m=>m.id)
  assert.deepEqual(ids('star'),['b','c','a'])
  assert.deepEqual(ids('name'),['b','c','a'])
  assert.deepEqual(ids('large'),['b','a','c'])
  assert.deepEqual(ids('small'),['c','a','b'])
  assert.deepEqual(ids('index'),['a','b','c'])
})

test('current model stays selected when a download pushes it onto another page',()=>{
  const models=Array.from({length:library.pageSize},(_,i)=>({...model,id:String(i)}))
  const cursor=models.at(-1)!.id
  const result=library.modelList([model,...models],{...filters,cursor})
  assert.equal(result.pages,2)
  assert.equal(result.page,1)
  assert.deepEqual(result.rows.map(m=>m.id),[cursor])
  const removed=library.modelList(models.slice(0,-1),{...filters,cursor})
  assert.equal(removed.selected,-1)
  assert.equal(removed.page,0)
})
