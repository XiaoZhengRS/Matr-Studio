import type { Shot, Story, Role } from './story'

export const sampleRate=48000
export const fps=24
export const frameLength=sampleRate/fps
export const roleFor=(story:Story,shot:Shot):Role=>{
  const speaker=shot.speaker.trim()
  return story.roles?.find(r=>r.speaker===speaker)??{speaker,voice:'',rate:1}
}
export function updateRole(story:Story,role:Role):Role[]{
  const speakers=new Set(story.shots.map(s=>s.speaker.trim()))
  return [...(story.roles??[]).filter(r=>r.speaker!==role.speaker&&speakers.has(r.speaker)),role]
}
export const voiced=(s:Shot)=>!s.muted&&s.volume!==0&&!!(s.recording||s.dialogue.trim())
export const scored=(s:Story)=>!!s.music&&s.musicLevel!==0
export const audible=(story:Story)=>scored(story)||story.shots.some(voiced)

export function transitionAt(shot:Shot,time:number){
  const mode=shot.transition??'cut'
  const f=Math.max(0,Math.min(1,time*1000/(shot.transitionMs??500)))
  const t=f*f*(3-2*f)
  return {
    opacity:mode==='dissolve'?t:mode==='fade'?Math.max(0,t*2-1):1,
    prevOpacity:mode==='fade'?Math.max(0,1-t*2):1,
    x:mode==='slide'?1-t:0,
    clip:mode==='wipe'?1-t:0,
    active:mode!=='cut'&&f<1
  }
}

export type Stereo=[Float32Array,Float32Array]
export type Tracks={voice?:Stereo;music?:Stereo}
const clamp=(v:number)=>Math.max(0,Math.min(1,v))
function limit(v:number){
  return Math.abs(v)<.85?v:Math.sign(v)*(.85+.15*Math.tanh((Math.abs(v)-.85)/.15))
}

// The same sample clock drives Web Audio preview and AAC encoding. The score
// uses absolute offsets, including when playback starts in the middle of a shot.
export function mixShot(story:Story,index:number,{voice,music}:Tracks){
  const shot=story.shots[index]
  const start=story.shots.slice(0,index).reduce((n,s)=>n+s.seconds,0)*sampleRate
  const length=shot.seconds*sampleRate,total=story.shots.reduce((n,s)=>n+s.seconds,0)*sampleRate
  const vl=voiced(shot)&&voice?voice[0].length:0
  const ml=scored(story)&&music?music[0].length:0
  const scoreEnd=story.loopMusic===false?Math.min(ml,total):total
  const voiceGain=(shot.volume??100)/100,musicGain=(story.musicLevel??30)/100
  // A short lead-in leaves time for the visual cut and a smooth ducking ramp.
  const delay=Math.min(0.12*sampleRate,Math.max(0,Math.floor((length-vl)/2)))
  const end=Math.min(delay+vl,length)
  return function fill(offset:number,l:Float32Array,r:Float32Array){
    for(let j=0;j<l.length;j++){
      const i=offset+j,absolute=start+i,vi=i-delay
      let left=0,right=0
      if(voice&&vi>=0&&i<end){
        const gain=voiceGain*clamp(Math.min(vi,end-i)/(sampleRate*.008))
        left=voice[0][vi]*gain;right=voice[1][vi]*gain
      }
      if(music&&ml&&absolute<scoreEnd){
        const mi=absolute%ml
        const duck=vl&&story.ducking!==false?
          1-.62*clamp(Math.min(1+vi/(.1*sampleRate),1+(end-i)/(.26*sampleRate),i/(.04*sampleRate),(length-i)/(.06*sampleRate))):1
        const edge=clamp(Math.min(mi,ml-mi)/(.012*sampleRate))
        const gain=musicGain*duck*edge*clamp(Math.min(absolute/(.12*sampleRate),(scoreEnd-absolute)/(.5*sampleRate)))
        left+=music[0][mi]*gain;right+=music[1][mi]*gain
      }
      l[j]=limit(left);r[j]=limit(right)
    }
  }
}
