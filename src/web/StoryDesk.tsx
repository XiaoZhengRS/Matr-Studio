import {
  useState, useEffect, useRef, ChevronDown, ChevronLeft, ChevronRight, ChevronUp,
  Clapperboard, Copy, Download, FileJson, FilePlus2, FileVideo, Film, FolderOpen, Check,
  Image, Images, Layers, Play, Pause, Plus, RotateCcw, Redo2, Save, Search, Trash2, TextQuote,
  Undo2, Upload, X
} from './vendor'
import { Modal, Numeric, useStudio, type Product } from './ui'
import { native, read, write, report } from './native'
import { uid, type Mode } from './workflows'
import {
  blankShot, blankStory, readStory, sampleStory, shotPrompt, storyLimits, storySrt,
  type Story, type Shot, type AudioFile
} from './story'
import { ChooseFootage, footage, RenderDialog, ScriptDialog, type Footage } from './StoryDialogs'
import { renderStory, renderMp4 } from './renderStory'
import { SoundPanel, SoundIcon } from './SoundPanel'
import { audible, transitionAt, voiced } from './mix'
import { previewClip } from './sound'
import { CommandPalette, type Command } from './Commands'
import './story.css'

type Props={
  active:boolean; blocked:boolean; refresh:()=>Promise<unknown>
  palette?:'commands'|'locate'; searchShots:()=>void; closePalette:()=>void
  send:(story:Story,shot:Shot,mode:Mode,attach:(file:string)=>void)=>void
}
type Entry={story:Story;index:number}
const clock=(seconds:number)=>[Math.floor(seconds/60),Math.floor(seconds%60)].map(n=>String(n).padStart(2,'0')).join(':')
const number=(i:number)=>String(i+1).padStart(2,'0')
const label=(s:Shot,i:number)=>s.title||s.scene.trim()||'分镜 '+number(i)
const ratios=['16:9','9:16','1:1'] as const

function StoryFrame({shot,source,playing,offset,choose,previous}:{
  shot:Shot;source?:Footage;playing:boolean;offset:number;choose:()=>void;previous?:{source:Footage;seconds:number;blurEdges?:boolean}
}){
  const video=useRef<HTMLVideoElement>(null)
  const [failed,fail]=useState(false)
  useEffect(()=>{
    const el=video.current
    if(!el)return
    function sync(){
      if(Number.isFinite(el!.duration)&&el!.duration>0)el!.currentTime=offset%el!.duration
    }
    if(el.readyState)sync()
    else el.addEventListener('loadedmetadata',sync)
    if(playing)void el.play().catch(e=>{if(e.name!=='AbortError')fail(true)})
    else el.pause()
    return ()=>el.removeEventListener('loadedmetadata',sync)
  },[playing,playing?0:offset,source?.url])
  const speaker=shot.speaker.trim()
  const fx=transitionAt(shot,offset)
  const blend=source&&!failed&&previous&&fx.active&&(playing||offset>0)
  return <>
    {blend&&<div className="shot-layer" style={{opacity:fx.prevOpacity}}>
      {previous!.source.mode==='image'?<>
        {previous!.blurEdges&&<img className="edge-fill" src={previous!.source.url} alt=""/>}
        <img src={previous!.source.url} alt=""/>
      </>:
        <video muted src={previous!.source.url} preload="auto" onLoadedMetadata={e=>{
          const v=e.currentTarget
          if(Number.isFinite(v.duration)&&v.duration>0)v.currentTime=Math.max(0,previous!.seconds-1/24)%v.duration
        }}/>}
    </div>}
    <div className="shot-layer" style={blend?{opacity:fx.opacity,transform:'translateX('+fx.x*100+'%)',clipPath:'inset(0 '+fx.clip*100+'% 0 0)'}:undefined}>
    {!source||failed?<button className="missing-frame" onClick={choose}>
      <Images size={30}/><strong>{shot.file?'找不到此素材，点击更换':'为此镜头选择素材'}</strong>
      <span>{shot.scene||'从作品库选择，也可以导入本地图片或视频'}</span>
    </button>:source.mode==='image'?<>
      {shot.blurEdges&&<img className="edge-fill" src={source.url} alt=""/>}
      <img src={source.url} alt={source.name} onError={()=>fail(true)}/>
    </>:
      <video ref={video} loop muted playsInline preload="auto" src={source.url} onError={()=>fail(true)}/>}
    </div>
    {shot.dialogue.trim()&&<div className="shot-caption">{speaker&&speaker+'：'}{shot.dialogue.trim()}</div>}
  </>
}

function loadDraft(){
  const saved=read<unknown>('story',null)
  if(!saved)return {story:sampleStory(),status:'内置示例'}
  try{return {story:readStory(saved),status:'已保存'}}
  catch{return {story:sampleStory(),status:'原草稿无法读取，编辑前请备份'}}
}

export function StoryDesk({active,blocked,refresh,send,palette,searchShots,closePalette}:Props){
  const {products,menu,toast}=useStudio()
  const [initial]=useState(loadDraft)
  const [story,setStory]=useState(initial.story)
  const [status,saved]=useState(initial.status)
  const [index,select]=useState(0)
  const [offset,seek]=useState(0)
  const [playing,play]=useState(false)
  const [panel,setPanel]=useState<'edit'|'sound'|'general'>('edit')
  const general=panel==='general'
  const settings=(value:boolean)=>setPanel(value?'general':'edit')
  const [muted,mute]=useState(false)
  const [ready,running]=useState(false)
  const [dialog,open]=useState<'assets'|'script'|'render'|'audio'>()
  const [mp4,withAudio]=useState(false)
  const [busy,wait]=useState(false)
  const [percent,progress]=useState(0)
  const render=useRef<AbortController>()
  const audioPicker=useRef(0)
  const history=useRef({undo:[] as Entry[],redo:[] as Entry[],key:'',time:0})
  const dirty=useRef(false)
  const board=useRef<HTMLDivElement>(null)
  const track=useRef<HTMLDivElement>(null)
  const drag=useRef<number>()
  const {shots}=story,shot=shots[index]
  const library=useRef<{products:Product[];sources:Map<string,Footage>}>()
  if(library.current?.products!==products)library.current={products,sources:footage(products)}
  const {sources}=library.current,source=shot.file?sources.get(shot.file):undefined
  const prior=shots[index-1],previous=prior?.file?sources.get(prior.file):undefined
  const total=shots.reduce((sum,s)=>sum+s.seconds,0)
  const start=shots.slice(0,index).reduce((sum,s)=>sum+s.seconds,0)
  const filled=shots.filter(s=>s.file&&sources.has(s.file)).length
  const current=start+offset
  const room=storyLimits.shots-shots.length
  const empty=shots.length===1&&!shot.scene&&!shot.title&&!shot.speaker&&!shot.dialogue&&!shot.file&&!shot.recording
  const {undo,redo}=history.current
  const latest=useRef(story)
  latest.current=story

  async function save(manual=false){
    const ok=await write('story',{version:1,story})
    if(latest.current!==story)return
    dirty.current=!ok
    saved(ok?'已保存':'保存失败，请导出工程')
    if(manual&&ok)toast('漫剧草稿已保存到本机')
  }
  useEffect(()=>{
    if(!dirty.current)return
    if(!active){void save();return}
    const timer=setTimeout(()=>save(),220)
    const flush=()=>{if(dirty.current)void save()}
    window.addEventListener('beforeunload',flush)
    window.addEventListener('matr-flush',flush)
    return ()=>{
      clearTimeout(timer)
      window.removeEventListener('beforeunload',flush)
      window.removeEventListener('matr-flush',flush)
    }
  },[story,active])
  function go(i:number,time=0){
    play(false);select(i);seek(time)
  }
  function replace(next:Story,i=0){
    dirty.current=true
    saved('保存中…')
    setStory(next)
    go(i)
  }
  function change(next:Story,i=index,key=''){
    const now=Date.now(),h=history.current
    if(!key||key!==h.key||now-h.time>800){
      if(undo.length>=50)undo.shift()
      undo.push({story,index})
    }
    h.key=key;h.time=now;redo.length=0
    replace(next,i)
  }
  function revert(forward=false){
    const entry=(forward?redo:undo).pop()
    if(!entry)return
    const other=forward?undo:redo
    other.push({story,index})
    history.current.key=''
    replace(entry.story,entry.index)
  }
  function edit(patch:Partial<Shot>,key=''){
    change({...story,shots:shots.map((s,i)=>i===index?{...s,...patch}:s)},index,key&&shot.id+key)
  }
  function insert(items:Shot[]){
    if(items.length>room)return toast('每部漫剧最多 120 个镜头')
    const next=shots.slice()
    next.splice(index+1,0,...items)
    change({...story,shots:next},index+1)
    settings(false)
  }
  function move(from:number,to:number){
    if(from===to||to<0||to>=shots.length)return
    const next=shots.slice()
    next.splice(to,0,next.splice(from,1)[0])
    change({...story,shots:next},to)
  }
  function remove(){
    if(shots.length===1)return
    change({...story,shots:shots.filter((_,i)=>i!==index)},Math.min(index,shots.length-2))
    toast('已删除分镜，可按 Ctrl+Z 撤销')
  }
  function choose(file:string){
    open(undefined);edit({file})
  }
  async function importFile(){
    if(busy)return
    wait(true);play(false)
    try{
      const product=await native<Product|null>('importFootage')
      if(product){await refresh();choose(product.file)}
    }catch(e){report(e as Error)}finally{wait(false)}
  }
  async function loadAudio(music:boolean){
    if(busy)return
    const ticket=++audioPicker.current
    play(false);wait(true);open('audio')
    try{
      const item=await native<AudioFile|null>('importAudio')
      if(!item||ticket!==audioPicker.current)return
      if(music)change({...story,music:item,musicLevel:story.musicLevel||30})
      else edit({recording:item,muted:false,volume:shot.volume||100})
      toast(music?'已添加全剧背景音乐':'已为当前镜头添加配音')
    }catch(e){if(ticket===audioPicker.current)report(e as Error)}
    finally{if(ticket===audioPicker.current){wait(false);open(undefined)}}
  }
  async function openStory(){
    try{
      const raw=await native('openStory')
      if(raw)change(readStory(raw),0)
    }catch(e){report(e as Error)}
  }
  async function exportFile(subtitles=false){
    try{
      const text=storySrt(story)
      if(subtitles&&!text)return toast('请先为分镜填写台词')
      const ok=subtitles?await native('exportSubtitles',{name:story.name,text}):await native('exportStory',{version:1,story})
      if(ok)toast(subtitles?'已导出 SRT 字幕':'已导出漫剧工程，素材保留在本机作品库')
    }catch(e){report(e as Error)}
  }
  async function movie(sound=false){
    if(render.current)return
    const controller=new AbortController()
    render.current=controller
    progress(0);withAudio(sound);open('render')
    try{
      const renderMovie=sound?renderMp4:renderStory
      if(await renderMovie(story,products,controller.signal,progress))toast(sound?'已导出有声 MP4 · H.264 + AAC':'已导出带字幕的静音 WebM')
    }catch(e){report(e as Error)}finally{render.current=undefined;open(undefined)}
  }
  function chooseTime(value:number){
    let left=value
    for(let i=0;i<shots.length;i++){
      if(left<shots[i].seconds||i===shots.length-1){go(i,Math.min(left,shots[i].seconds));return}
      left-=shots[i].seconds
    }
  }
  function togglePlay(){
    if(!playing&&current>=total){select(0);seek(0)}
    play(!playing)
  }
  function shortcuts(){
    const actions:Command[]=[
      {label:'从当前镜头播放',icon:Play,key:'空格',run:togglePlay},
      {label:'声音与转场',icon:Layers,keywords:'角色配音 音色 试听 背景音乐 BGM 混音 叠化',run:()=>setPanel('sound')},
      {label:'导出有声 MP4',icon:FileVideo,keywords:'配乐 配音 视频',key:'Ctrl Shift E',run:()=>movie(true)},
      {label:'选择分镜素材',icon:Images,keywords:'作品库 图片 视频',run:()=>open('assets')},
      {label:'导入本地素材',icon:Upload,run:importFile},
      {label:general?'镜头编辑':'全剧设定',icon:Layers,keywords:'角色 画风',run:()=>settings(!general)}
    ]
    if(room)actions.push(
      {label:'剧本拆镜',icon:TextQuote,keywords:'批量 插入',run:()=>open('script')},
      {label:'添加分镜',icon:Plus,run:()=>insert([blankShot()])},
      {label:'复制分镜',icon:Copy,key:'Ctrl D',run:()=>insert([{...shot,id:uid()}])})
    if(shot.scene.trim())actions.push(
      {label:'送到生图',icon:Image,run:()=>send(story,shot,'image',choose)},
      {label:'送到生视频',icon:Film,run:()=>send(story,shot,'video',choose)})
    actions.push(
      {label:'保存漫剧草稿',icon:Save,key:'Ctrl S',run:()=>save(true)},
      {label:'打开漫剧工程',icon:FolderOpen,key:'Ctrl O',run:openStory},
      {label:'导出静音 WebM',icon:FileVideo,keywords:'视频',run:()=>movie()},
      {label:'导出 SRT 字幕',icon:TextQuote,keywords:'台词',run:()=>exportFile(true)},
      {label:'导出漫剧工程',icon:FileJson,keywords:'json',run:()=>exportFile()})
    const targets=shots.map((s,i)=>({
      label:number(i)+' · '+label(s,i),icon:Clapperboard,
      detail:[s.speaker,s.dialogue].filter(Boolean).join('：')||s.scene||s.seconds+' 秒',
      keywords:[s.scene,s.file,'分镜',s.seconds+' 秒'].join(' '),
      run:()=>go(i)
    }))
    return <CommandPalette actions={actions} targets={targets} findOnly={palette==='locate'} close={closePalette}/>
  }
  useEffect(()=>{
    if(!active||dialog||blocked||busy)play(false)
  },[active,dialog,blocked,busy])
  useEffect(()=>{
    if(!active)return
    board.current?.children[index]?.scrollIntoView({block:'nearest'})
    track.current?.children[index]?.scrollIntoView({block:'nearest',inline:'nearest'})
  },[active,index])
  useEffect(()=>{
    running(false)
    if(!playing||blocked||dialog||!active)return
    const control=new AbortController()
    let frame=0
    async function begin(){
      if(!muted&&audible(story)){
        try{await previewClip(story,index,offset,control.signal)}
        catch(e){
          if(control.signal.aborted)return
          report(e as Error);play(false);setPanel('sound');return
        }
      }
      if(control.signal.aborted)return
      running(true)
      const origin=performance.now()-offset*1000
      let last=-1
      function tick(){
        const time=(performance.now()-origin)/1000
        if(time<shot.seconds){
          if(time-last>=1/30){seek(time);last=time}
          frame=requestAnimationFrame(tick)
        }else if(index+1<shots.length){running(false);select(index+1);seek(0)}
        else {seek(shot.seconds);play(false)}
      }
      frame=requestAnimationFrame(tick)
    }
    void begin()
    return ()=>{control.abort();cancelAnimationFrame(frame)}
  },[playing,index,story,muted,active,blocked,dialog])
  useEffect(()=>{
    if(!active||blocked||dialog||busy)return
    function keys(e:KeyboardEvent){
      if(e.defaultPrevented||e.altKey||e.isComposing||e.keyCode===229)return
      const ctrl=e.ctrlKey||e.metaKey,key=e.key.toLowerCase()
      if(ctrl&&key==='s'){e.preventDefault();if(!e.repeat)void save(true);return}
      if(ctrl&&e.shiftKey&&key==='e'){e.preventDefault();if(!e.repeat)void movie(true);return}
      if(e.target instanceof HTMLElement&&e.target.closest('input,textarea,select,[contenteditable=true]'))return
      if(ctrl&&key==='z')revert(e.shiftKey)
      else if(ctrl&&key==='y')revert(true)
      else if(ctrl&&key==='o'&&!e.repeat)void openStory()
      else if(ctrl&&key==='d'){if(!e.repeat)insert([{...shot,id:uid()}])}
      else if(!ctrl&&key==='arrowleft')go(Math.max(0,index-1))
      else if(!ctrl&&key==='arrowright')go(Math.min(shots.length-1,index+1))
      else if(!ctrl&&key===' '&&!e.repeat)togglePlay()
      else if(!ctrl&&key==='m'&&!e.repeat)mute(!muted)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown',keys)
    return ()=>window.removeEventListener('keydown',keys)
  })
  if(!active)return null
  return <div className="story-desk">
    <header className="story-bar">
      <Clapperboard size={19}/>
      <input aria-label="漫剧名称" placeholder="未命名漫剧" maxLength={storyLimits.name} value={story.name}
        onChange={e=>change({...story,name:e.target.value},index,'name')}/>
      <span className="draft-state" title={status}>{status==='已保存'&&<Check size={13}/>}{status}</span>
      <i className="sep"/>
      <button className="icon" title="撤销 (Ctrl+Z)" disabled={!undo.length} onClick={()=>revert()}><Undo2 size={17}/></button>
      <button className="icon" title="重做 (Ctrl+Y)" disabled={!redo.length} onClick={()=>revert(true)}><Redo2 size={17}/></button>
      <button className="icon" title="保存漫剧草稿 (Ctrl+S)" onClick={()=>save(true)}><Save size={17}/></button>
      <div className="story-ratios" aria-label="画幅">{ratios.map(ratio=><button key={ratio} aria-pressed={ratio===story.ratio}
        onClick={()=>{if(ratio!==story.ratio)change({...story,ratio})}}>{ratio}</button>)}</div>
      <button className="btn" onClick={e=>{
        play(false)
        menu(e,[
          {label:'新建漫剧',icon:FilePlus2,run:()=>change(blankStory(),0)},
          {label:'打开漫剧工程',icon:FolderOpen,key:'Ctrl O',run:openStory},
          {label:'载入示例 · 海风来信',icon:RotateCcw,run:()=>change(sampleStory(),0)}
        ])
      }}><FolderOpen size={16}/>工程<ChevronDown size={14}/></button>
      <button className="btn" onClick={()=>open('script')} disabled={!room}><TextQuote size={16}/>剧本拆镜</button>
      <button className="btn primary" onClick={e=>{
        play(false)
        menu(e,[
          {label:'导出有声 MP4',icon:FileVideo,run:()=>movie(true)},
          {label:'导出静音 WebM',icon:FileVideo,run:()=>movie()},
          {label:'导出 SRT 字幕',icon:TextQuote,run:()=>exportFile(true)},
          {label:'导出漫剧工程',icon:FileJson,run:()=>exportFile()}
        ])
      }}><Download size={16}/>导出<ChevronDown size={14}/></button>
    </header>
    <aside className="shot-list">
      <header><strong>分镜</strong><span>{shots.length}</span>
        <button className="icon push" title="定位分镜 (Ctrl+F)" onClick={searchShots}><Search size={16}/></button>
        <button className="icon" title="添加分镜" disabled={!room} onClick={()=>insert([blankShot()])}><Plus size={18}/></button>
      </header>
      <div ref={board} className="shot-scroll">
        {shots.map((s,i)=>{
          const art=s.file?sources.get(s.file):undefined
          return <button key={s.id} title={label(s,i)+' · 拖动排序'} className="shot-tile" aria-pressed={i===index} draggable
            onDragStart={e=>{drag.current=i;e.dataTransfer.setData('application/matr-shot',s.id);e.dataTransfer.effectAllowed='move'}}
            onDragOver={e=>{if(drag.current!=null){e.preventDefault();e.dataTransfer.dropEffect='move'}}}
            onDrop={e=>{e.preventDefault();if(drag.current!=null)move(drag.current,i);drag.current=undefined}}
            onDragEnd={()=>{drag.current=undefined}} onClick={()=>go(i)}>
            <div className="shot-thumb">{!art?<Image size={19}/>:art.mode==='video'?<video src={art.url} muted preload="metadata"/>:<img src={art.url} alt="" draggable={false} loading="lazy"/>}
              <b>{number(i)}</b></div>
            <div className="shot-text"><strong>{label(s,i)}</strong>
              <span>{!art?'待配画面':art.mode==='video'?'视频':'图像'} · {s.seconds} 秒</span></div>
          </button>
        })}
      </div>
      <footer>
        <button className="icon" title="分镜前移" disabled={!index} onClick={()=>move(index,index-1)}><ChevronUp size={17}/></button>
        <button className="icon" title="分镜后移" disabled={index===shots.length-1} onClick={()=>move(index,index+1)}><ChevronDown size={17}/></button>
        <button className="icon push" title="复制分镜 (Ctrl+D)" disabled={!room} onClick={()=>insert([{...shot,id:uid()}])}><Copy size={16}/></button>
        <button className="icon" title="删除分镜" disabled={shots.length===1} onClick={remove}><Trash2 size={16}/></button>
      </footer>
    </aside>
    <section className="story-preview">
      <header><span>镜头 {number(index)}</span><strong>{label(shot,index)}</strong>
        <small className="push">{source?.file.startsWith('@')?'内置示例':filled+' / '+shots.length+' 镜已配画面'}</small>
      </header>
      <div className="story-stage">
        <div className="story-frame" style={{'--aspect':story.ratio.split(':').map(Number).reduce((a,b)=>a/b)} as any}>
          <StoryFrame key={shot.id+shot.file} shot={shot} source={source} playing={playing&&ready} offset={offset} choose={()=>open('assets')}
            previous={previous?{source:previous,seconds:prior.seconds,blurEdges:prior.blurEdges}:undefined}/>
        </div>
      </div>
      <div className="story-transport">
        <button className="icon" disabled={!index} title="上一镜 (←)" onClick={()=>go(index-1)}><ChevronLeft size={19}/></button>
        <button className="story-play" title={playing?'暂停 (空格)':'播放全剧 (空格)'} onClick={togglePlay}>
          {playing?<Pause size={16} fill="currentColor"/>:<Play size={15} fill="currentColor"/>}
        </button>
        <button className="icon" disabled={index===shots.length-1} title="下一镜 (→)" onClick={()=>go(index+1)}><ChevronRight size={19}/></button>
        <span>{clock(current)}</span>
        <input type="range" aria-label="漫剧进度" min={0} max={total} value={current} step={0.01}
          style={{'--pct':current/total*100+'%'} as any} onChange={e=>chooseTime(+e.target.value)}/>
        <span>{clock(total)}</span>
      </div>
      <div className="story-sequence">
        <header><Layers size={15}/>时间线 <small>{playing&&!ready?'准备声音…':'共 '+total+' 秒'}</small>
          <button className="mix-count push" onClick={()=>setPanel('sound')}><SoundIcon size={14}/>配音 {shots.filter(voiced).length} 镜</button>
          <button className="mix-toggle" aria-pressed={muted} title="仅切换预览声音，不影响 MP4 导出 (M)" onClick={()=>mute(!muted)}>
            <SoundIcon kind={muted?'muted':'speaker'} size={15}/>{muted?'已静音':'有声预览'}</button>
        </header>
        <div className="story-track" ref={track}>{shots.map((s,i)=>
          <button key={s.id} aria-pressed={i===index} title={label(s,i)+' · '+s.seconds+' 秒'} onClick={()=>go(i)}
            style={{flexGrow:s.seconds}}><b>{number(i)}</b><span>{label(s,i)}</span>
            {voiced(s)&&<SoundIcon size={13}/>}<i style={{width:i===index?offset/s.seconds*100+'%':i<index?'100%':'0'}}/></button>
        )}</div>
        {story.music&&<button className="music-track" onClick={()=>setPanel('sound')} title="编辑背景音乐">
          <i style={{width:current/total*100+'%'}}/><SoundIcon kind="music" size={13}/><span>{story.music.name}</span>
          <b className="push">{story.musicLevel??30}%</b></button>}
      </div>
    </section>
    <aside className="shot-editor">
      <header><button aria-pressed={panel==='edit'} onClick={()=>settings(false)}>镜头编辑</button>
        <button aria-pressed={panel==='sound'} onClick={()=>setPanel('sound')}>声音与转场</button>
        <button aria-pressed={general} onClick={()=>settings(true)}>全剧设定</button></header>
      {panel==='sound'?<SoundPanel key={shot.id} story={story} index={index} edit={edit} silent={!!(dialog||blocked||playing)}
        patch={(options,key)=>change({...story,...options},index,key)} load={loadAudio} pause={()=>play(false)}/>:
      <div className="shot-fields" key={(general?'general':shot.id)} onFocus={()=>play(false)}>
        {general?<><label>角色设定<textarea maxLength={storyLimits.cast} rows={5} value={story.cast} placeholder="角色、外貌、服饰等共用信息"
          onChange={e=>change({...story,cast:e.target.value},index,'cast')}/></label>
          <label>统一画风<textarea maxLength={storyLimits.style} rows={4} value={story.style} placeholder="画风、色调、灯光…"
            onChange={e=>change({...story,style:e.target.value},index,'style')}/></label>
          <p className="hint">发送到画布时，这两段文字会加在各镜头的画面描述前。角色名与台词用于配音和字幕。</p>
          <label>当前镜头提示词预览<textarea readOnly rows={6} value={shotPrompt(story,shot)}/></label>
        </>:<>
          <div className="shot-pair"><label>镜头名<input value={shot.title} placeholder={'分镜 '+number(index)} maxLength={storyLimits.title} onChange={e=>edit({title:e.target.value},'title')}/></label>
            <label>时长（秒）<Numeric min={1} max={storyLimits.seconds} value={shot.seconds} label="分镜时长" set={seconds=>edit({seconds})}/></label></div>
          <label>画面描述<textarea rows={4} value={shot.scene} placeholder="景别、人物动作、镜头运动…" maxLength={storyLimits.scene} onChange={e=>edit({scene:e.target.value},'scene')}/></label>
          <label>说话人<input value={shot.speaker} placeholder="可选，如角色名或旁白" maxLength={storyLimits.speaker} onChange={e=>edit({speaker:e.target.value},'speaker')}/></label>
          <label>台词 / 字幕<textarea rows={3} value={shot.dialogue} placeholder="输入台词，留空表示无字幕" maxLength={storyLimits.dialogue} onChange={e=>edit({dialogue:e.target.value},'dialogue')}/></label>
          <div className="shot-material"><div className="flex"><strong>镜头素材</strong><span title={shot.file} className="push">{source?.name||(shot.file?'素材缺失':'未选择')}</span>
            {shot.file&&<button title="移除镜头素材" className="icon" onClick={()=>edit({file:undefined})}><X size={14}/></button>}</div>
            <div className="shot-buttons"><button className="btn" disabled={busy} onClick={()=>open('assets')}><Images size={15}/>选择作品</button>
              <button className="btn" disabled={busy} onClick={importFile}><Upload size={15}/>{busy?'导入中…':'本地导入'}</button></div>
            {source?.mode==='image'&&<label className="fill-option"><input type="checkbox" checked={!!shot.blurEdges}
              onChange={e=>edit({blurEdges:e.target.checked})}/>用虚化背景填满图片留边</label>}
          </div>
        </>}
      </div>}
      {panel!=='sound'&&<footer><div className="shot-buttons">{(['image','video'] as const).map(mode=>{
        const Icon=mode==='image'?Image:Film
        return <button className="btn" key={mode} disabled={!shot.scene.trim()} onClick={()=>{
          play(false);send(story,shot,mode,choose)
        }}><Icon size={15}/>{mode==='image'?'送到生图':'送到生视频'}</button>
      })}</div><p>将提示词和画幅写入对应画布，确认后手动运行。</p></footer>}
    </aside>
    {palette&&shortcuts()}
    {dialog==='script'&&<ScriptDialog append={items=>{
      if(empty){change({...story,shots:items},0);settings(false)}else insert(items)
    }} room={empty?storyLimits.shots:room} close={()=>open(undefined)}/>}
    {dialog==='assets'&&<ChooseFootage current={shot.file} busy={busy} apply={choose} importFile={importFile} close={()=>open(undefined)}/>}
    {dialog==='audio'&&<Modal title="导入配音或音乐" close={()=>{++audioPicker.current;wait(false);open(undefined)}} width={420}>
      <div className="modal-body">请在 Windows 文件选择器中选择音频或取消。</div>
    </Modal>}
    {dialog==='render'&&<RenderDialog mp4={mp4} progress={percent} cancel={()=>render.current?.abort()}/>}
  </div>
}
