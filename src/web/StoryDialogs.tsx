import { Check, FileVideo, Film, Heart, Image, Images, TextQuote, Search, Upload, useState } from './vendor'
import { media, Modal, useStudio, type Product } from './ui'
import { parseScript, storyLimits, type Shot } from './story'

export type Footage = {file:string;url:string;mode:'image'|'video';name:string}
const samples:Footage[]=[
  {file:'@sea',url:media.video,mode:'video',name:'晴空海岸'},
  {file:'@coast',url:media.image,mode:'image',name:'夏日海风'},
  {file:'@letter',url:'letter.png',mode:'image',name:'飞向灯塔'}
]
export function footage(products:Product[]){
  return new Map([...products.map(product=>({...product,name:product.file})),...samples].map(item=>[item.file,item] as const))
}

export function ChooseFootage({close,apply,current,importFile,busy}:{
  close:()=>void;apply:(file:string)=>void;current?:string;importFile:()=>void;busy:boolean
}){
  const {products,starred}=useStudio()
  const [query,search]=useState('')
  const [limit,more]=useState(24)
  const [filter,select]=useState(products.length?'全部':'示例')
  const pool:Footage[]=filter==='示例'?samples:products.map(item=>({...item,name:item.file}))
  const items=pool.filter(item=>item.name.toLowerCase().includes(query.toLowerCase().trim())&&(
    filter==='全部'||filter==='示例'||filter==='收藏'&&starred[item.file]||
    filter==='图像'&&item.mode==='image'||filter==='视频'&&item.mode==='video'))
  return <Modal title="选择分镜素材" width={800} close={close} icon={Images}>
    <div className="result-bar">
      <div className="result-filter">
        {['全部','图像','视频','收藏','示例'].map(label=><button key={label} aria-pressed={filter===label} onClick={()=>{select(label);more(24)}}>{label}</button>)}
      </div>
      <label className="search"><Search size={15}/><input placeholder="搜索文件名" aria-label="搜索素材" value={query}
        onChange={e=>{search(e.target.value);more(24)}}/></label>
      <button className="btn push" disabled={busy} onClick={importFile}><Upload size={15}/>{busy?'导入中…':'导入本地素材'}</button>
    </div>
    <div className="modal-body">
      {!items.length&&<div className="empty"><Images size={28}/><strong>暂无匹配素材</strong>可导入本地图片或视频，也可先用示例编排。</div>}
      <div className="footage-grid">
        {items.slice(0,limit).map(item=>{
          const Icon=item.mode==='image'?Image:Film
          return <button key={item.file} title={item.name} disabled={busy} aria-pressed={item.file===current} onClick={()=>apply(item.file)}>
            {item.mode==='image'?<img loading="lazy" alt="" src={item.url}/>:<video muted preload="metadata" src={item.url}/>}
            <span><Icon size={15}/><b>{item.name}</b>{starred[item.file]&&<Heart size={13} fill="#ef6076" color="#ef6076"/>}
              {item.file===current&&<Check size={15}/>}</span>
          </button>
        })}
      </div>
      {items.length>limit&&<button className="btn result-more" onClick={()=>more(limit+24)}>查看更多 · 还有 {items.length-limit} 件</button>}
    </div>
    <div className="modal-foot"><span className="hint">本地素材将复制到作品库。支持 PNG、JPEG、WebP、WebM 和 MP4。</span>
      <button className="btn push" onClick={close}>取消</button></div>
  </Modal>
}

export function ScriptDialog({close,append,room}:{close:()=>void;append:(items:Shot[])=>void;room:number}){
  const [text,edit]=useState('')
  const [error,warn]=useState('')
  function submit(){
    try{
      const items=parseScript(text)
      if(items.length>room)throw Error('本剧最多 '+storyLimits.shots+' 镜，还能加入 '+room+' 镜')
      append(items);close()
    }catch(e){warn((e as Error).message)}
  }
  return <Modal title="从剧本拆分分镜" icon={TextQuote} close={close} width={680}>
    <div className="modal-body script-dialog">
      <p>每行一个镜头，可只写画面，或用竖线分隔画面、角色、台词和秒数。</p>
      <textarea spellCheck={false} className="big-prompt" autoFocus value={text} aria-label="剧本"
        placeholder={'远景，潮水缓缓退去 | 旁白 | 那年夏天，海寄来一封信。 | 4\n特写，女孩捡起沙滩上的纸船'}
        onChange={e=>{edit(e.target.value);warn('')}}
        onKeyDown={e=>{if(e.ctrlKey&&e.key==='Enter'&&!e.nativeEvent.isComposing&&!e.repeat)submit()}}/>
      {error&&<p role="alert">{error}</p>}
    </div>
    <div className="modal-foot"><span className="hint">{room===storyLimits.shots?'从第一镜开始':'插入当前镜头之后'} · 未填时长默认 4 秒</span>
      <button className="btn push" onClick={close}>取消</button><button className="btn primary" disabled={!text.trim()} onClick={submit}>插入分镜</button></div>
  </Modal>
}

export function RenderDialog({mp4,progress,cancel}:{mp4:boolean;progress:number;cancel:()=>void}){
  return <Modal title={mp4?'导出有声 MP4':'导出静音 WebM'} icon={FileVideo} width={450} close={cancel}>
    <div className="modal-body export-story">
      <p>{mp4?'正在逐帧合成画面、转场与字幕，并混合配音和背景音乐。输出 H.264 视频与 AAC 双声道音频。':'正在按分镜时长实时合成并嵌入字幕。请保持窗口可见。'}关闭此对话框将取消导出。</p>
      <div className="flex"><progress value={progress} max={100}/><strong>{progress}%</strong></div>
    </div>
    <div className="modal-foot"><button className="btn" onClick={cancel}>取消导出</button></div>
  </Modal>
}
