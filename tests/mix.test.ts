import { before, test } from 'node:test'
import assert from 'node:assert/strict'
import {
  audible, fps, frameLength, mixShot, roleFor, sampleRate, scored, transitionAt, updateRole, voiced,
  type Stereo
} from '../src/web/mix'
import type { Shot, Story, Transition } from '../src/web/story'

let data:typeof import('../src/web/story')
before(async()=>{
  Object.assign(globalThis,{window:{MatrUI:{}}})
  data=await import('../src/web/story')
})

const line:Shot={id:'s1',title:'回声',scene:'山谷',speaker:'青禾',dialogue:'听。',seconds:2}
const draft:Story={name:'山谷',ratio:'16:9',cast:'',style:'',shots:[line]}
const file={file:'matr_audio_0123456789abcdef0123456789abcdef.wav',name:'回声'}
const read=(patch:object={},shot:object={})=>
  data.readStory({version:1,story:{...draft,...patch,shots:[{...line,...shot}]}})

// Constant, asymmetric channel values expose gain changes and swapped channels.
function stereo(seconds:number,left:number,right:number):Stereo{
  const length=seconds*sampleRate
  return [new Float32Array(length).fill(left),new Float32Array(length).fill(right)]
}
function at(fill:ReturnType<typeof mixShot>,seconds:number){
  const l=new Float32Array(1),r=new Float32Array(1)
  fill(Math.round(seconds*sampleRate),l,r)
  return [l[0],r[0]]
}
function closeTo(actual:number[],expected:number[]){
  assert.equal(actual.length,expected.length)
  actual.forEach((v,i)=>assert.ok(Math.abs(v-expected[i])<1e-6,v+' differs from '+expected[i]))
}

test('legacy version 1 projects default to dialogue, system voice, no score and a hard cut',()=>{
  const story=read(),shot=story.shots[0]
  assert.deepEqual(story,draft)
  assert.deepEqual(roleFor(story,shot),{speaker:'青禾',voice:'',rate:1})
  assert.ok(voiced(shot)&&audible(story)&&!scored(story))
  assert.deepEqual(transitionAt(shot,0),{active:false,opacity:1,prevOpacity:1,x:0,clip:0})
  assert.equal(audible(data.blankStory()),false)
})

test('roles match trimmed speaker names, allow narration and are replaced without mutating the story',()=>{
  const actor={speaker:'青禾',voice:'local-a',rate:.6},narrator={speaker:'',voice:'local-b',rate:1.6}
  const story=read({roles:[{...actor,speaker:' 青禾 ',path:'ignored'},narrator,{...actor,speaker:'旧角色'}]})
  story.shots.push({...line,id:'s2',speaker:''})
  assert.deepEqual(roleFor(story,{...line,speaker:' 青禾 '}),actor)
  assert.deepEqual(roleFor(story,story.shots[1]),narrator)
  const updated={...actor,voice:'local-c',rate:1.1}
  const roles=updateRole(story,updated)
  assert.deepEqual(roles,[narrator,updated])
  assert.deepEqual(roleFor({...story,roles},line),updated)
  assert.deepEqual(roleFor(story,line),actor)
  for(const invalid of [
    null,{},[null],[actor,{...actor,speaker:' 青禾 '}],[{...actor,voice:'x'.repeat(513)}],
    [{...actor,speaker:'甲'.repeat(41)}],...[.59,1.61,NaN,Infinity,'1'].map(rate=>[{...actor,rate}]),
    Array.from({length:121},(_,i)=>({...actor,speaker:String(i)}))
  ])assert.throws(()=>read({roles:invalid}))
})

test('only generated local audio names round-trip and the bundled theme is music only',()=>{
  for(const ext of ['wav','mp3','m4a','ogg','flac']){
    const asset={...file,file:file.file.replace('.wav','.'+ext)}
    const incoming={...asset,url:'file:///untrusted',path:'ignored'}
    const restored=read({music:incoming},{recording:incoming})
    assert.deepEqual(restored.music,asset)
    assert.deepEqual(restored.shots[0].recording,asset)
  }
  assert.deepEqual(read({music:{file:'@tide',name:'ignored'}}).music,data.soundtrack)
  assert.throws(()=>read({},{recording:data.soundtrack}))
  for(const bad of [
    null,file.file,{file:file.file},{...file,name:'x'.repeat(256)},{...file,name:'bad\0name'},
    ...['@sea','../'+file.file,'https://example.test/'+file.file,file.file+'.exe','matr_audio_00.wav',
      file.file.replace('abcdef','ABCDEF'),file.file.replace('.wav','.mp4')].map(value=>({...file,file:value}))
  ]){
    assert.throws(()=>read({music:bad}))
    assert.throws(()=>read({},{recording:bad}))
  }
})

test('import preserves explicit zero and false and rejects invalid gains, flags and transitions',()=>{
  const story={music:file,musicLevel:0,loopMusic:false,ducking:false}
  const shot={recording:file,volume:0,muted:false,transition:'slide',transitionMs:100}
  assert.deepEqual(read(story,shot),{...draft,...story,shots:[{...line,...shot}]})
  assert.doesNotThrow(()=>read({musicLevel:100},{volume:100,transitionMs:1000}))
  for(const value of [-1,100.1,NaN,Infinity,'0',null]){
    assert.throws(()=>read({musicLevel:value}))
    assert.throws(()=>read({},{volume:value}))
  }
  for(const bad of [0,1,'false',null]){
    assert.throws(()=>read({loopMusic:bad}))
    assert.throws(()=>read({ducking:bad}))
    assert.throws(()=>read({},{muted:bad}))
  }
  for(const transition of ['blur','constructor','__proto__',2,null])assert.throws(()=>read({},{transition}))
  for(const transitionMs of [99,1001,'500',NaN])assert.throws(()=>read({},{transitionMs}))
})

test('dialogue and recordings use per-shot volume and fade to silence at their boundaries',()=>{
  const voice=stereo(.5,.5,-.25)
  const defaults=mixShot(draft,0,{voice})
  closeTo(at(defaults,.25),[.5,-.25])
  const recording=read({},{recording:file,dialogue:'',volume:40})
  assert.ok(voiced(recording.shots[0]))
  const fill=mixShot(recording,0,{voice})
  closeTo(at(fill,.1),[0,0])
  closeTo(at(fill,.124),[.1,-.05])
  closeTo(at(fill,.25),[.2,-.1])
  closeTo(at(fill,.616),[.1,-.05])
  closeTo(at(fill,.62),[0,0])
  for(const patch of [{dialogue:'  '},{muted:true},{volume:0},{recording:file,muted:true}]){
    const silent=read({},patch)
    assert.equal(audible(silent),false)
    closeTo(at(mixShot(silent,0,{voice}),.25),[0,0])
  }
})

test('score follows the project clock across cuts, loops by default and can stop or mute',()=>{
  const story:Story={...draft,music:file,shots:[{...line,seconds:1},{...line,id:'s2'}]}
  const music=stereo(1.5,.25,.5)
  music[0].fill(.75,sampleRate)
  const fill=mixShot(story,1,{music})
  closeTo(at(fill,.25),[.225,.15])
  closeTo(at(fill,.75),[.075,.15])
  closeTo(at(mixShot({...story,loopMusic:false},1,{music}),.75),[0,0])
  closeTo(at(mixShot({...story,musicLevel:0},1,{music}),.25),[0,0])
  closeTo(at(mixShot(draft,0,{music}),.25),[0,0])
  const onlyMusic=read({music:file},{muted:true})
  assert.ok(audible(onlyMusic)&&scored(onlyMusic))
  assert.equal(audible({...onlyMusic,musicLevel:0}),false)
})

test('automatic ducking reduces only the music and releases after speech',()=>{
  const story={...draft,music:file,musicLevel:100}
  const tracks={music:stereo(2,.5,.25),voice:stereo(.5,.1,-.1)}
  const fill=mixShot(story,0,tracks)
  closeTo(at(fill,.25),[.29,-.005])
  const recovering=at(fill,.75)[0]
  assert.ok(recovering>.19&&recovering<.5)
  closeTo(at(fill,.95),[.5,.25])
  closeTo(at(mixShot({...story,ducking:false},0,tracks),.25),[.6,.15])
  closeTo(at(mixShot({...story,shots:[{...line,muted:true}]},0,tracks),.25),[.5,.25])
})

test('stereo peaks stay bounded and frame-by-frame export matches preview at arbitrary offsets',()=>{
  assert.equal(sampleRate,48000)
  assert.equal(fps*frameLength,sampleRate)
  const story={...draft,music:file,musicLevel:100,ducking:false}
  const fill=mixShot(story,0,{voice:stereo(.5,.9,-.9),music:stereo(.75,.6,-.6)})
  const [left,right]=at(fill,.25)
  assert.ok(left>.85&&left<=1&&right===-left)
  const preview=stereo(2,0,0),encoded=stereo(2,0,0)
  fill(0,...preview)
  for(let offset=0;offset<encoded[0].length;offset+=frameLength){
    fill(offset,encoded[0].subarray(offset,offset+frameLength),encoded[1].subarray(offset,offset+frameLength))
  }
  assert.deepEqual(encoded,preview)
  const offset=Math.round(.513*sampleRate)
  closeTo(at(fill,.513),[preview[0][offset],preview[1][offset]])
})

test('transitions start with the previous frame, ease into the next and finish at the chosen time',()=>{
  const cut=transitionAt(line,0)
  for(const transition of ['cut','fade','dissolve','slide','wipe'] as Transition[]){
    const shot=read({},{transition,transitionMs:800}).shots[0]
    const start=transitionAt(shot,0),middle=transitionAt(shot,.4)
    assert.deepEqual(transitionAt(shot,-.1),start)
    const finished=transition==='fade'?{...cut,prevOpacity:0}:cut
    assert.deepEqual(transitionAt(shot,.8),finished)
    assert.deepEqual(transitionAt(shot,1),finished)
    assert.equal(middle.active,transition!=='cut')
    if(transition==='fade')assert.deepEqual([start.prevOpacity,start.opacity,middle.prevOpacity,middle.opacity],[1,0,0,0])
    if(transition==='dissolve')assert.deepEqual([start.opacity,middle.opacity],[0,.5])
    if(transition==='slide')assert.deepEqual([start.x,middle.x],[1,.5])
    if(transition==='wipe')assert.deepEqual([start.clip,middle.clip],[1,.5])
  }
  const dissolve={...line,transition:'dissolve' as const}
  assert.ok(transitionAt(dissolve,.125).opacity<.25)
  assert.deepEqual(transitionAt(dissolve,.5),cut)
})
