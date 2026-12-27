import { Box, Check, Download, FolderOpen, Info, Pause, Play, RotateCcw } from './vendor'
import { formatSize } from './catalog'
import './environment.css'

export type Setup = {
  state:'idle'|'downloading'|'verifying'|'extracting'|'testing'|'paused'|'failed'|'done'
  path?:string; bytes?:number; received?:number; progress?:number; free?:number
  package?:string; version?:string; required?:number; message?:string
  managed?:boolean; installed?:boolean; ready?:boolean; error?:string
}
export type EnvironmentProps = {
  setup:Setup; busy:boolean; start:()=>void; pause:()=>void; choose:()=>void
}
const stages = {
  idle:'', downloading:'正在下载', verifying:'正在校验安装包', extracting:'正在解压',
  testing:'正在验证 CUDA', paused:'已暂停', failed:'安装失败', done:'已安装'
}

export function Environment({setup,busy,start,pause,choose}:EnvironmentProps){
  const {state,bytes,received,required,free,path,version}=setup
  const active=['downloading','verifying','extracting','testing'].includes(state)
  const failed=state==='failed'
  const paused=state==='paused'
  const current=!active&&!failed&&!paused&&setup.managed
  const installed=!active&&!failed&&!paused&&(current||setup.installed||state==='done')
  const progress=Number.isFinite(setup.progress)?Math.min(100,Math.max(0,setup.progress!)):undefined
  const blocking=setup.ready===false&&!active&&!current
  const detail=setup.error||setup.message||(blocking?'请检查显卡、驱动和安装目录后重试。':'')
  const action=installed?'切换到此环境':paused?'继续安装':failed?'重新安装':'一键安装推理环境'
  const ActionIcon=installed||paused?Play:failed?RotateCcw:Download
  const disk=[
    bytes!=null&&!installed&&(!active||state==='downloading')?
      (active||paused?formatSize(received??0)+' / ':'安装包 ')+formatSize(bytes):'',
    required!=null&&!installed&&!active?'需要 '+formatSize(required):'',
    free!=null&&!installed&&!active?'可用 '+formatSize(free):''
  ].filter(Boolean).join('  ·  ')

  return <section className="env-setup" data-state={state} aria-label="独立推理环境">
    <div className="env-row">
      <h3 title={setup.package}><Box size={16}/>ComfyUI 官方便携版{version?' '+version:''} · NVIDIA</h3>
      {current?<span className="env-installed push"><Check size={14}/>已安装 · 使用中</span>:
        active?state==='downloading'&&<button type="button" className="btn push" onClick={pause}><Pause size={14}/>暂停</button>:
        <button type="button" className="btn primary push env-start" disabled={busy||blocking} onClick={start}>
          <ActionIcon size={14}/>{action}
        </button>}
    </div>
    {active||paused?<div className="env-activity">
      <div className="env-row">
        <strong role="status">{stages[state]}</strong>
        {disk&&<span>{disk}</span>}
        {progress!=null&&<b className="push">{Math.floor(progress)}%</b>}
      </div>
      <progress aria-label="推理环境安装进度" max={100} value={progress}/>
      <p>{paused?'保留了下载进度，继续安装时请使用原目录。':'关闭设置窗口后会继续安装，请保持客户端运行。'}</p>
    </div>:<>
      <p>自带独立的 Python 和 CUDA 版 PyTorch，无需预装，不修改系统环境。</p>
      {disk&&<p className="env-space">{disk}</p>}
    </>}
    <div className="env-row env-location">
      <span>安装目录</span>
      <code title={path}>{path||'正在读取…'}</code>
      {!active&&<button type="button" disabled={busy} className="env-choose" onClick={choose}>
        <FolderOpen size={14}/>更改目录
      </button>}
    </div>
    {detail&&<div className={'env-detail'+(failed||blocking?' warn':'')} role={failed?'alert':'status'}>
      <Info size={14}/><span>{detail}</span>
    </div>}
  </section>
}
