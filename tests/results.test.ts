import { before, test } from 'node:test'
import assert from 'node:assert/strict'
import type { Job } from '../src/web/resultData'
import type { Product } from '../src/web/ui'
import type { Mode } from '../src/web/workflows'

let data:typeof import('../src/web/resultData')
let flow:typeof import('../src/web/workflows')
before(async()=>{
  Object.assign(globalThis,{window:{MatrUI:{}}})
  data=await import('../src/web/resultData')
  flow=await import('../src/web/workflows')
})
const product=(file:string,time=0,mode:Mode='image'):Product=>({file,time,mode,url:file,bytes:1024})
const job=(id:string,files:string[],mode:Mode='image'):Job=>({id,files,mode,flow:flow.template(mode),status:'done',time:0})

test('gallery combines filename, model and connected prompt terms and keeps batch titles',()=>{
  const j=job('batch',['one.png','two.png'])
  j.flow.nodes[0].data.model='local:model'
  j.flow.nodes[2].data.prompt='夜空 AZURITE'
  const unused=flow.newNode('positive',{x:0,y:0},'image')
  unused.data.prompt='孤立'
  j.flow.nodes.unshift(unused)
  const index=data.indexResults([product('one.png'),product('two.png',2)],[j],[
    {id:'local:model',name:'Nebula',kind:'checkpoint',filename:'nebula.safetensors',size:1024,family:'SDXL'}
  ])
  const search=(q:string)=>data.filterResults(index,'gallery',q,'all',{}).items
  assert.deepEqual(search('夜空').map(data.keyOf),['two.png','one.png'])
  assert.equal(search('  Two   nebula azurite ')[0].title,j.flow.name+' · 2')
  assert.equal(search('孤立').length,0)
  assert.equal(index.byFile.get('two.png')?.entry?.job,j)
})

test('history exposes missing outputs in the record and skips them in preview order',()=>{
  const failed:Job={...job('failed',[]),status:'failed',error:'CUDA 显存不足'}
  const newer={...job('newer',['missing.png','latest.png']),time:3}
  const older=job('older',['old.png'])
  const index=data.indexResults([product('old.png'),product('latest.png')],[older,failed,newer],[])
  const done=data.filterResults(index,'history','','done',{})
  assert.deepEqual(done.items.map(data.keyOf),['latest.png','old.png'])
  assert.deepEqual(done.history[0].job.files,['missing.png','latest.png'])
  assert.equal(data.filterResults(index,'history','cuda 显存','failed',{}).history[0].job,failed)
  assert.equal(data.filterResults(index,'history','cuda','done',{}).history.length,0)
})

test('cloud jobs show submitted parameters and MiniMax omits unsupported settings',async()=>{
  const cloud=job('remote',['cloud.mp4'],'video')
  cloud.cloud={mode:'video',template:'promo.video',brief:'水墨',style:'留白',size:'1280x720',duration:10,n:1,animate:false,review:'step'}
  cloud.flow.nodes[2].data.prompt='本地草稿'
  const h3=job('local',['local.mp4'],'video')
  h3.inference={...(await import('../src/web/local')).defaults,videoFamily:'minimax'}
  const [remote,local]=data.indexResults([],[cloud,h3],[]).entries
  assert.match(remote.search,/水墨.*留白/)
  assert.doesNotMatch(remote.search,/本地草稿/)
  assert.equal(remote.sampler,undefined)
  assert.equal(local.sampler?.algorithm,'res_multistep')
  assert.equal(local.sampler?.cfg,undefined)
  assert.equal(local.negative,undefined)
})

test('samples stay separate and previewing unindexed files never supplies a fake job',()=>{
  const empty=data.indexResults([],[],[])
  assert.equal(data.filterResults(empty,'gallery','  ','starred',{}).noFavorites,true)
  assert.equal(data.filterResults(empty,'gallery','not found','starred',{}).noFavorites,false)
  const picture=product('old.png')
  const video=product('film.webm',2,'video')
  const gallery=(items:Product[],filter:string)=>data.filterResults(data.indexResults(items,[],[]),
    'gallery','',filter,{video:true}).items.map(data.keyOf)
  assert.deepEqual(gallery([],'all'),['image','video'])
  assert.deepEqual(gallery([picture],'all'),['old.png'])
  assert.deepEqual(gallery([picture],'starred'),['video'])
  const selection=data.sameModeResults('image',picture,[video,product('new.png',2)],[],[])
  assert.deepEqual(selection.items.map(data.keyOf),['new.png','old.png'])
  assert.equal(selection.start,1)
  assert.equal(selection.items[selection.start].entry,undefined)
})
