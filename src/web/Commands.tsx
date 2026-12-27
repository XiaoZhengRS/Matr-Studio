import { useEffect, useRef, useState, Search, Scan, Plus, ArrowRight, X, type LucideIcon } from './vendor'
import { Modal, useStudio } from './ui'
import { groups, spec, type Flow, type FlowNode } from './workflows'
import './commands.css'

export type Command = {
  label:string; icon:LucideIcon; run:()=>void; key?:string; keywords?:string
  detail?:string; tone?:string
}
type Props={flow:Flow; actions:Command[]; locate:(nodes:FlowNode[])=>void; findOnly:boolean; close:()=>void}

export function Commands({flow,actions,locate,findOnly,close}:Props){
  const {models,add}=useStudio()
  const nodes:Command[]=flow.nodes.map((node,i)=>{
    const {data}=node
    const {name,icon,keywords,tone}=spec(data.kind)
    const model=data.model&&models.find(m=>m.id===data.model)
    const detail=model?.name||data.prompt?.trim()||(data.w&&data.h?data.w+' × '+data.h:'')||(data.title?name:'画布节点 '+(i+1))
    return {label:data.title||name,detail,icon,tone,keywords:[name,data.kind,keywords,node.id,'定位'].join(' '),run:()=>locate([node])}
  })
  const kinds:Command[]=groups.flatMap(([,keys])=>keys.map(kind=>{
    const {name,icon,tone,keywords}=spec(kind)
    return {label:'添加'+name,icon,tone,keywords:kind+' '+(keywords??''),run:()=>add(kind)}
  }))
  return <CommandPalette actions={actions} targets={nodes} kinds={kinds} findOnly={findOnly} close={close}/>
}

type PaletteProps={
  actions:Command[]; targets:Command[]; kinds?:Command[]; findOnly:boolean; close:()=>void
}
export function CommandPalette({actions,targets,kinds,findOnly,close}:PaletteProps){
  const tabs=kinds?['全部','常用操作','定位节点','添加节点']:['全部','常用操作','定位分镜']
  const [tab,setTab]=useState(findOnly?2:0)
  const [query,search]=useState('')
  const [index,highlight]=useState(0)
  const input=useRef<HTMLInputElement>(null)
  const list=useRef<HTMLDivElement>(null)
  const hint=kinds?(tab===2?'输入节点名称、模型或提示词…':'搜索操作、画布节点或要添加的节点…'):
    (tab===2?'输入镜头名、画面、角色或台词…':'搜索操作、镜头、角色或台词…')
  const terms=query.trim().toLowerCase().split(/\s+/)
  const results=[actions,targets,kinds??[]].flatMap((items,i)=>tab&&tab!==i+1?[]:items
    .filter(item=>{
      const match=[item.label,item.key,item.keywords,item.detail].join(' ').toLowerCase()
      return terms.every(term=>match.includes(term))
    }).map(item=>({...item,group:i+1})))
  const active=Math.min(index,results.length-1)
  useEffect(()=>{
    list.current?.children[active]?.scrollIntoView({block:'nearest'})
  },[active,tab,query])
  function execute(item:Command){
    close()
    item.run()
  }
  function changeTab(i:number){
    setTab(i);highlight(0);input.current?.focus()
  }
  return <Modal title={kinds?'快捷操作':'漫剧快捷操作'} icon={Search} width={604} close={close} extra={<kbd>{findOnly?'Ctrl F':'Ctrl K'}</kbd>}>
    <div className="command-search">
      <label className="search">
        <Search size={17}/>
        <input ref={input} autoFocus aria-label={kinds?'搜索操作与节点':'搜索操作与分镜'} role="combobox" aria-expanded={!!results.length}
          aria-controls="command-list" aria-activedescendant={active>=0?'cmd-'+active:undefined}
          placeholder={hint}
          value={query} onChange={e=>{search(e.target.value);highlight(0)}}
          onKeyDown={e=>{
            if(e.nativeEvent.isComposing||e.keyCode===229)return
            if(e.key==='ArrowUp'||e.key==='ArrowDown'){
              e.preventDefault()
              if(results.length)highlight((active+(e.key==='ArrowDown'?1:-1)+results.length)%results.length)
            }else if(e.key==='Enter'&&active>=0&&!e.repeat){
              e.preventDefault();execute(results[active])
            }
          }}/>
        {query&&<button className="icon" title="清空搜索" onClick={()=>{search('');changeTab(tab)}}><X size={15}/></button>}
      </label>
      <div className="command-tabs">
        {tabs.map((title,i)=><button key={title} aria-pressed={i===tab} onClick={()=>changeTab(i)}>{title}</button>)}
        <span className="push">{results.length} 项</span>
      </div>
    </div>
    <div className="command-list" id="command-list" ref={list} role="listbox" aria-label="可用操作">
      {results.map(({label,icon:Icon,tone,key,detail,group},i)=>
        <button role="option" id={'cmd-'+i} key={i} tabIndex={-1} aria-selected={active===i}
          className={tone} onClick={()=>execute(results[i])} title={detail||label}>
          <i><Icon size={17}/></i><b>{label}</b>{detail&&<small>{detail}</small>}
          {group===2?<span><Scan size={13}/>定位</span>:group===3?<span><Plus size={13}/>添加</span>:
            key?<kbd>{key}</kbd>:<ArrowRight size={15}/>}
        </button>)}
      {active<0&&<div className="empty"><Search size={26}/><strong>未找到匹配项</strong>尝试其他关键词或切换分类</div>}
    </div>
    <div className="command-hints"><kbd>↑ ↓</kbd>选择<kbd>Enter</kbd>执行<kbd className="push">Esc</kbd>关闭</div>
  </Modal>
}
