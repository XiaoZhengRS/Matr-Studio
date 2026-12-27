import { before, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import type { Story } from '../src/web/story'

let data:typeof import('../src/web/story')
let graph:typeof import('../src/web/workflows')
before(async()=>{
  Object.assign(globalThis,{window:{MatrUI:{}}})
  data=await import('../src/web/story')
  graph=await import('../src/web/workflows')
})

test('blank drafts are independent and the built-in sample roundtrips',()=>{
  const a=data.blankStory(),b=data.blankStory()
  assert.equal(a.shots.length,1)
  assert.equal(a.shots[0].scene,'')
  assert.equal(a.shots[0].file,undefined)
  assert.notEqual(a.shots[0].id,b.shots[0].id)
  const sample=data.sampleStory()
  assert.equal(sample.name,'海风来信')
  assert.equal(sample.ratio,'16:9')
  assert.deepEqual(sample.shots.map(shot=>shot.file),['@sea','@coast','@letter'])
  assert.match(sample.shots[2].scene,/纸船.*灯塔/)
  for(const story of [a,sample]){
    const restored=data.readStory({version:1,story})
    assert.deepEqual(restored,story)
    assert.notEqual(restored.shots[0],story.shots[0])
  }
})

test('the README project and subtitles stay in sync with the built-in cut',()=>{
  const example=data.readStory(JSON.parse(readFileSync('examples/sea-letter.matr-story.json','utf8')))
  const sample=data.sampleStory()
  const content=(s:Story)=>({...s,shots:s.shots.map(({id,...shot})=>shot)})
  assert.deepEqual(content(example),content(sample))
  assert.equal(example.shots.reduce((seconds,s)=>seconds+s.seconds,0),13)
  const normalize=(s:string)=>s.replaceAll('\r\n','\n').trim()
  assert.equal(normalize(readFileSync('examples/sea-letter.srt','utf8')),normalize(data.storySrt(example)))
})

test('script handles blank lines, mixed separators and shots with or without dialogue',()=>{
  const shots=data.parseScript(' 远景\r\n\r\n近景 ｜ 青禾 | 风起了。 ｜ 5 \n空镜|||120\n\n')
  assert.deepEqual(shots.map(s=>[s.scene,s.speaker,s.dialogue,s.seconds]),
    [['远景','','',4],['近景','青禾','风起了。',5],['空镜','','',120]])
  assert.equal(new Set(shots.map(s=>s.id)).size,shots.length)
  assert.deepEqual(data.parseScript('窗台|角色|台词\n海浪|||').map(shot=>shot.seconds),[4,4])
  for(const invalid of ['|||4','窗台|角色','窗台|角色|台词|4|多余',
    ...['0','121','1.2','1e2','一'].map(v=>'窗台|||'+v)]){
    assert.throws(()=>data.parseScript('正常镜头\r\n\r\n'+invalid),/第 3 行/)
  }
  assert.throws(()=>data.parseScript('\n  \r\n'),/画面/)
  assert.equal(data.parseScript('海面\n'.repeat(120)).length,120)
  assert.throws(()=>data.parseScript('海面\n'.repeat(121)),/第 121 行/)
  assert.throws(()=>data.parseScript('海'.repeat(data.storyLimits.scene+1)),/第 1 行/)
})

test('story import keeps only known fields and flat output names',()=>{
  const story=data.blankStory(),shot=story.shots[0]
  const parse=(value:unknown)=>data.readStory({version:1,story:value})
  assert.deepEqual(parse({...story,token:'hidden',shots:[{...shot,url:'file:///private'}]}),story)
  const withFile=(file:unknown)=>parse({...story,shots:[{...shot,file}]})
  for(const file of ['matr_001.png','matr_verse-a_01.mp4','matr_new.webp','@sea','@coast']){
    assert.equal(withFile(file).shots[0].file,file)
  }
  for(const bad of ['',null,3,'@coast.png','../matr_a.png','matr_x.exe','matr_%.png','matr_a.png\n','https://example.test/a.png']){
    assert.throws(()=>withFile(bad),/素材/)
  }
  assert.throws(()=>data.readStory({version:2,story}))
  for(const bad of [null,{},'x',{...story,ratio:'wide'},{...story,shots:[]},
    {...story,shots:[shot,shot]},{...story,shots:[{...shot,id:''}]},{...story,cast:42},
    {...story,style:'风'.repeat(data.storyLimits.style+1)},{...story,shots:[{...shot,dialogue:'\0'}]},
    ...[0,1.5,121,'5'].map(seconds=>({...story,shots:[{...shot,seconds}]}))]){
    assert.throws(()=>parse(bad))
  }
})

test('SRT includes silent duration, handles long timelines and omits empty cues',()=>{
  const story=data.blankStory()
  story.shots=[{...data.blankShot(),seconds:59},{...data.blankShot(),speaker:'青禾',dialogue:'海风\r\n\r\n来了。',seconds:3}]
  const subtitle=()=>data.storySrt(story).replaceAll('\r\n','\n').trim()
  assert.equal(subtitle(),'1\n00:00:59,000 --> 00:01:02,000\n青禾：海风\n来了。')
  story.shots=Array.from({length:30},()=>({...data.blankShot(),seconds:120}))
  assert.equal(subtitle(),'')
  story.shots.push({...data.blankShot(),dialogue:'落日'})
  assert.equal(subtitle(),'1\n01:00:00,000 --> 01:00:04,000\n落日')
})

test('apply one shot updates only the connected prompt and dimensions without touching the original',()=>{
  const story=data.sampleStory(),shot=story.shots[1]
  const flow=graph.template('image')
  flow.nodes[0].data.model='local:sdxl'
  flow.nodes[1].data.batch=2
  flow.nodes.unshift(graph.newNode('positive',{x:0,y:0},'image'),graph.newNode('size',{x:0,y:0},'image'))
  const original=structuredClone(flow)
  const changed=data.storyboardFlow(story,shot,'image',flow)
  assert.deepEqual(flow,original)
  assert.deepEqual(changed.edges,flow.edges)
  const {positive,size}=graph.activeBranch(changed,'image')
  const prompt=positive!.data.prompt!
  for(const text of [story.cast,story.style,shot.scene])assert.ok(prompt.includes(text))
  assert.ok(!prompt.includes(shot.dialogue))
  assert.deepEqual([size!.data.w,size!.data.h,size!.data.batch],[768,432,2])
  for(const [i,node] of changed.nodes.entries()){
    if(node!==positive&&node!==size)assert.equal(node,flow.nodes[i])
  }
})

test('apply respects alignment and batch budget and preserves video frame rate',()=>{
  for(const mode of ['image','video'] as const){
    for(const ratio of ['16:9','9:16','1:1'] as Story['ratio'][]){
      const story={...data.sampleStory(),ratio},flow=graph.template(mode)
      const node=graph.activeBranch(flow,mode).size!
      if(mode==='image')Object.assign(node.data,{w:4096,h:4096,batch:8})
      else node.data.fps=16
      const changed=data.storyboardFlow(story,{...story.shots[0],seconds:7},mode,flow)
      const {w,h,seconds,fps}=graph.activeBranch(changed,mode).size!.data
      const [rw,rh]=ratio.split(':').map(Number)
      assert.equal(w!*rh,h!*rw)
      for(const n of [w!,h!]){
        assert.ok(n>=64&&n<=4096)
        assert.equal(n%(mode==='image'?8:32),0)
      }
      if(mode==='image')assert.ok(w!*h!*8<=16_777_216)
      else assert.deepEqual([seconds,fps,w!*h!],[7,16,512*288])
    }
  }
})

test('story transfer rejects missing scene, incomplete or ambiguous output paths',()=>{
  const story=data.sampleStory(),flow=graph.template('image')
  assert.throws(()=>data.storyboardFlow(story,data.blankShot(),'image',flow),/画面/)
  const apply=()=>data.storyboardFlow(story,story.shots[0],'image',flow)
  flow.nodes.push(graph.newNode('preview',{x:0,y:0},'image'))
  assert.throws(apply,/预览/)
  flow.nodes.pop()
  flow.edges=flow.edges.filter(e=>e.targetHandle!=='in-positive')
  assert.throws(apply,/正向/)
  flow.nodes=[]
  assert.throws(apply,/预览/)
})
