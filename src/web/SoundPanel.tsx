import { useEffect, useRef, useState, Play, Pause, Upload, ChevronDown, X, Layers } from './vendor'
import { Switch, useStudio } from './ui'
import { report } from './native'
import { soundtrack,transitions,type Transition,type Story,type Shot } from './story'
import { roleFor,updateRole } from './mix'
import { autoVoice,imported,playClip,speakers,voiceLine,voices,type Voice } from './sound'
import './sound.css'

export function SoundIcon({kind='voice',size=16}:{kind?:'voice'|'music'|'muted'|'speaker';size?:number}){
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {kind==='voice'?<><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M9 22h6"/></>:
      kind==='music'?<><path d="M9 18V5l12-3v13"/><ellipse cx="6" cy="18" rx="3" ry="2.5"/><ellipse cx="18" cy="15" rx="3" ry="2.5"/></>:
      <><path d="M3 9h4l5-5v16l-5-5H3z"/><path d={kind==='muted'?'M16 9l6 6m0-6-6 6':'M16 8q4 4 0 8m3-11q7 7 0 14'}/></>}
  </svg>
}
function Slider({label,value,set,min=0,max=100,step=1,format}:{label:string;value:number;set:(v:number)=>void;min?:number;max?:number;step?:number;format?:string}){
  return <label className="mix-slider"><span>{label}</span><input type="range" min={min} max={max} step={step}
    aria-label={label} value={value} onChange={e=>set(Number(e.target.value))}
    style={{'--pct':(value-min)/(max-min)*100+'%'} as any}/><b>{format??value+'%'}</b></label>
}
type Props={
  story:Story;index:number;silent:boolean
  patch:(changes:Partial<Story>,key?:string)=>void
  edit:(changes:Partial<Shot>,key?:string)=>void
  load:(music:boolean)=>void
  pause:()=>void
}
export function SoundPanel({story,index,patch,edit,load,silent,pause}:Props){
  const {toast}=useStudio()
  const shot=story.shots[index],role=roleFor(story,shot)
  const [installed,list]=useState<Voice[]>([])
  const [duration,measure]=useState<number>()
  const [audition,mark]=useState<'music'|'voice'>()
  const current=useRef<AudioBufferSourceNode>()
  const nonce=useRef(0)
  const transition=shot.transition??'cut',ms=shot.transitionMs??500
  const match=autoVoice(story,shot,installed)
  const other=story.shots.filter(s=>s.speaker.trim()===role.speaker).length
  function stop(){
    ++nonce.current
    current.current?.stop()
    current.current=undefined
    mark(undefined)
  }
  useEffect(()=>{void voices().then(list).catch(report)},[])
  useEffect(()=>{stop();return stop},[story,silent])
  useEffect(()=>measure(undefined),[role.voice,role.rate,shot.dialogue,shot.recording,role.speaker])
  async function listen(kind:'music'|'voice'){
    stop()
    if(audition===kind)return
    const id=nonce.current
    mark(kind)
    try{
      const ctx=speakers()
      const clip=kind==='music'?await imported(story.music!):await voiceLine(story,shot)
      if(nonce.current!==id)return
      if(kind==='voice')measure(clip.duration)
      const volume=kind==='music'?story.musicLevel??30:shot.volume??100
      const node=playClip(ctx,clip,0,volume/100)
      current.current=node
      node.onended=()=>{if(nonce.current===id){mark(undefined);current.current=undefined}}
    }catch(e){
      if(nonce.current===id){report(e as Error);mark(undefined)}
    }
  }
  function setRole(changes:Partial<typeof role>,key=''){
    patch({roles:updateRole(story,{...role,...changes})},key)
  }
  const VoicePlay=audition==='voice'?Pause:Play,MusicPlay=audition==='music'?Pause:Play
  return <div className="sound-panel" onPointerDownCapture={pause} onFocusCapture={pause}>
    <section>
      <h3><SoundIcon/>角色配音<span className="push" title={role.speaker}>{role.speaker||'旁白'}</span>
        <Switch label="启用本镜配音" value={!shot.muted} set={enabled=>edit({muted:!enabled})}/></h3>
      {!shot.muted&&<>
        {shot.recording?<div className="audio-file"><span title={shot.recording.name}>{shot.recording.name}</span>
          <button className="icon push" title="移除录音，恢复角色配音" onClick={()=>edit({recording:undefined})}><X size={14}/></button>
        </div>:<>
          <label className="sound-picker"><select aria-label="角色音色" value={role.voice} onChange={e=>setRole({voice:e.target.value})}>
            <option value="">自动匹配{match?' · '+match.name.replace(/^Microsoft /,''):''}</option>
            {role.voice&&!installed.some(v=>v.id===role.voice)&&<option value={role.voice}>音色缺失，请重新选择</option>}
            {installed.map(v=><option key={v.id} value={v.id}>{v.name.replace(/^Microsoft /,'')} · {v.language}</option>)}
          </select><ChevronDown size={15}/></label>
          <div className="sound-note">{shot.dialogue.trim()?'同名角色共 '+other+' 镜，共用音色与语速。':'在「镜头编辑」输入台词，或直接导入录音。'}</div>
          <Slider label="语速" min={.6} max={1.6} step={.01} value={role.rate} format={role.rate.toFixed(2)+'×'} set={rate=>setRole({rate},'rate'+role.speaker)}/>
        </>}
        <Slider label="人声" value={shot.volume??100} set={volume=>edit({volume},'volume')}/>
      </>}
      <div className="shot-buttons">
        <button className="btn" disabled={shot.muted||shot.volume===0||(!shot.recording&&!shot.dialogue.trim())} onClick={()=>listen('voice')}><VoicePlay size={14}/>{audition==='voice'?'停止':'试听台词'}</button>
        <button className="btn" onClick={()=>load(false)}><Upload size={14}/>导入配音</button>
      </div>
      {duration!=null&&!shot.muted&&<div className={'duration-fit'+(duration>shot.seconds+.001?' over':'')}>
        <span>配音 {duration.toFixed(2)} 秒 · 镜头 {shot.seconds} 秒</span>
        {duration>shot.seconds+.001&&(duration<=120?<button className="push" onClick={()=>edit({seconds:Math.ceil(duration)})}>延长至 {Math.ceil(duration)} 秒</button>:<span>请缩短台词</span>)}
      </div>}
    </section>
    <section>
      <h3><SoundIcon kind="music"/>背景音乐<small>全剧</small>
        <button className="mix-link push" onClick={()=>load(true)}><Upload size={14}/>导入音乐</button></h3>
      {story.music?<>
        <div className="audio-file music"><button className="icon" disabled={story.musicLevel===0} title="试听音乐" onClick={()=>listen('music')}><MusicPlay size={13} fill="currentColor"/></button>
          <span title={story.music.name}>{story.music.name}</span>
          <button className="icon push" title="移除背景音乐" onClick={()=>patch({music:undefined})}><X size={14}/></button>
        </div>
        <Slider label="配乐" value={story.musicLevel??30} set={musicLevel=>patch({musicLevel},'musicLevel')}/>
        <div className="sound-flags"><label><input type="checkbox" checked={story.loopMusic!==false} onChange={e=>patch({loopMusic:e.target.checked})}/>循环</label>
          <label><input type="checkbox" checked={story.ducking!==false} onChange={e=>patch({ducking:e.target.checked})}/>对白时压低音乐</label></div>
      </>:<button className="btn add-score" onClick={()=>patch({music:soundtrack,musicLevel:35})}><SoundIcon kind="music" size={14}/>使用内置配乐《海风来信》</button>}
    </section>
    <section>
      <h3><Layers size={16}/>转场<small>{index?'进入本镜':'从第二镜生效'}</small></h3>
      <div className="fx-choices">{(Object.keys(transitions) as Transition[]).map(mode=>
        <button key={mode} aria-pressed={transition===mode} onClick={()=>edit({transition:mode})}>
          <i className={'fx-'+mode}/>{mode==='cut'?'直切':transitions[mode]}
        </button>)}</div>
      {transition!=='cut'&&<Slider label="时长" min={100} max={1000} step={50} value={ms} format={ms/1000+' 秒'} set={transitionMs=>edit({transitionMs},'transitionMs')}/>}
      <button className="mix-link all-fx" disabled={story.shots.length<2} onClick={()=>{
        patch({shots:story.shots.map((s,i)=>i?{...s,transition,transitionMs:ms}:s)})
        toast('已从第二镜起统一转场，可按 Ctrl+Z 撤销')
      }}>将转场应用到全剧</button>
    </section>
  </div>
}
