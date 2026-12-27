import { Check, Copy, Plus, RotateCcw, Undo2, X, useEffect, useRef, useState } from './vendor'
import { notify, read, write } from './native'
import { Modal } from './ui'
import { spec, type FlowNode } from './workflows'
import './prompt-editor.css'

const suggestions = {
  positive: ['anime style','cinematic lighting','film grain','soft sunlight','wide angle','4K','depth of field'],
  negative: ['low quality','blurry','noise','watermark','bad anatomy','overexposed'],
}
type Snippets = Partial<Record<keyof typeof suggestions, string[]>>
type Props = {node:FlowNode; close:()=>void; apply:(value:string)=>void}
const selection=(el:HTMLTextAreaElement)=>el.value.slice(el.selectionStart,el.selectionEnd)

// Keep punctuation and line breaks outside the word intact when toggling a suggestion.
function words(value:string,options:string[]) {
  const matches = new Map<string, [number, number]>()
  for (const match of value.matchAll(/[^,，\n]+/g)) {
    const text=match[0].trim()
    if (!options.includes(text) || matches.has(text)) continue
    let start=match.index!, end=start+match[0].length
    if (start>0 && value[start-1]!=='\n') start--
    else if (/[,，]/.test(value[end]??'')) {
      start+=match[0].indexOf(text)
      end++
      while (/[ \t]/.test(value[end]??'')) end++
    }
    matches.set(text,[start,end])
    if (matches.size===options.length) break
  }
  return matches
}

function separator(before:string,after:string) {
  if (!before.trim() || !after.trim() || /^[ \t]*[,，\n]/.test(after)) return ''
  if (before.endsWith(',')&&!after.startsWith(' ')) return ' '
  if (/[,，\n][ \t]*$/.test(before)) return ''
  return /^[ \t]/.test(after)?',':', '
}

export function PromptEditor({node,close,apply}:Props) {
  const {kind,prompt=''}=node.data
  const initial=prompt.replace(/\r\n?/g,'\n')
  const {name,icon}=spec(kind)
  const group=kind==='positive'||kind==='negative'?kind:null
  const field=useRef<HTMLTextAreaElement>(null)
  const [value,edit]=useState(initial)
  const [selected,select]=useState('')
  const [snippets,setSnippets]=useState<string[]>(()=>{
    const stored=group && read<Snippets>('promptSnippets',{})[group]
    return Array.isArray(stored)?[...new Set(stored.filter(s=>typeof s==='string' && s.trim()))]:[]
  })
  const [removed,setRemoved]=useState<{text:string,index:number}>()
  const [saving,setSaving]=useState(false)
  const candidate=(selected||value).trim()
  const saved=snippets.includes(candidate)
  const active=group&&!selected?words(value,suggestions[group]):undefined
  const tooLong=group&&value.length*3>32_768&&new TextEncoder().encode(value).length>32_768
  useEffect(()=>{
    const el=field.current!
    el.setSelectionRange(el.value.length,el.value.length)
    const track=()=>select(selection(el))
    el.addEventListener('selectionchange',track)
    return ()=>el.removeEventListener('selectionchange',track)
  },[])

  function applyText() {
    if (value===initial) close()
    else apply(value)
  }
  // Saving a snippet disables its button and WebView2 returns focus to the body.
  // The shortcut still belongs to this dialog, including when a footer button has focus.
  useEffect(()=>{
    function keys(e:KeyboardEvent){
      if(e.defaultPrevented||e.isComposing||e.keyCode===229)return
      if((e.ctrlKey||e.metaKey)&&e.key==='Enter'){
        e.preventDefault()
        if(!e.repeat)applyText()
      }
    }
    window.addEventListener('keydown',keys)
    return ()=>window.removeEventListener('keydown',keys)
  })
  function replace(start:number,end:number,text:string) {
    const el=field.current!
    el.focus()
    el.setSelectionRange(start,end)
    // WebView2 adds these edits to the textarea's native Ctrl+Z / Ctrl+Y history.
    if (!document.execCommand(text?'insertText':'delete',false,text)) el.setRangeText(text,start,end,'end')
    edit(el.value)
    select('')
  }
  function insert(text:string) {
    const {selectionStart:start,selectionEnd:end}=field.current!
    if (start!==end) return replace(start,end,text)
    const before=value.slice(0,start), after=value.slice(end)
    const left=separator(before,text)
    const from=left===', '?before.trimEnd().length:start
    replace(from,end,left+text+separator(text,after))
  }
  async function save(next:string[],deleted?:{text:string,index:number}) {
    if (!group || saving) return
    setSaving(true)
    const ok=await write('promptSnippets',{...read<Snippets>('promptSnippets',{}),[group]:next})
    setSaving(false)
    if (!ok) return
    setSnippets(next)
    setRemoved(deleted)
  }
  function saveText() {
    const el=field.current!
    const text=(selection(el)||el.value).trim()
    if (text&&!snippets.includes(text)) void save([text,...snippets])
  }
  async function copy() {
    try {
      const text=selection(field.current!)
      await navigator.clipboard.writeText(text||value)
      notify(text?'已复制选中文本':'已复制全文')
    } catch { notify('请选中文本后按 Ctrl+C 复制') }
  }
  return <Modal title={name} icon={icon} width={680} close={close}>
    <div className="modal-body prompt-editor">
      <textarea className="big-prompt" aria-label={name} value={value} ref={field} autoFocus spellCheck={false}
        placeholder={kind==='note'?'记录创作想法…':group?'输入'+name+'…':'输入文本…'}
        onChange={e=>edit(e.target.value)}
        onSelect={e=>select(selection(e.currentTarget))}/>
      <div className="prompt-actions">
        <span className="hint">{value.length} 字符{selected && ' · 已选 '+selected.length}</span>
        <button className="push" disabled={value===initial} onClick={()=>replace(0,value.length,initial)}>
          <RotateCcw size={14}/>还原
        </button>
        <button disabled={!value} onClick={copy}><Copy size={14}/>{selected?'复制选区':'复制全文'}</button>
      </div>
      {tooLong && <p className="prompt-warning" role="status">超出本地推理的 32 KB 限制，请在运行前精简提示词。</p>}
      {group && <>
        <div className={'prompt-words '+group}>
          {suggestions[group].map(text=>{
            const range=active?.get(text)
            return <button key={text} aria-pressed={!!range}
              title={(range?'移除':selected?'替换选区为':'在光标处插入')+text}
              onClick={()=>range?replace(...range,''):insert(text)}>
              {range?<Check size={13}/>:<Plus size={13}/>}{text}
            </button>
          })}
        </div>
        <div className="snippet-heading">
          <strong>常用片段</strong>
          {removed && <button disabled={saving} title={'恢复片段 '+removed.text} onClick={()=>save([
            ...snippets.slice(0,removed.index),removed.text,...snippets.slice(removed.index)
          ])}><Undo2 size={14}/>撤销删除</button>}
          <button className="push" disabled={!candidate||saving||saved}
            title="片段仅保存在本机" onClick={saveText}>
            {saved?<Check size={15}/>:<Plus size={15}/>}{saved?'已保存':selected?'保存选区':'保存全文'}
          </button>
        </div>
        {!snippets.length?<p className="hint">选中常用的{group==='positive'?'正向':'负向'}提示词，保存后可在本机复用。</p>:
          <div className="prompt-snippets">
            {snippets.map((text,index)=><div key={text}>
              <button title={text} onClick={()=>insert(text)}>{text}</button>
              <button title="删除片段" aria-label={'删除片段 '+text} disabled={saving}
                onClick={()=>save(snippets.filter(s=>s!==text),{text,index})}><X size={14}/></button>
            </div>)}
          </div>}
      </>}
    </div>
    <div className="modal-foot prompt-footer">
      <button className="btn" onClick={close}>取消</button>
      <button className="btn primary" aria-keyshortcuts="Control+Enter" onClick={applyText}>应用<kbd aria-hidden>Ctrl + Enter</kbd></button>
    </div>
  </Modal>
}
