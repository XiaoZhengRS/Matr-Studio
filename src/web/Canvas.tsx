import { useEffect, useRef, useState, type MouseEvent } from './vendor'
import {
  ReactFlow, Background, BackgroundVariant, MiniMap, useReactFlow, useViewport,
  SelectionMode, type OnNodesChange, type OnEdgesChange, type Connection, type XYPosition
} from './vendor'
import {
  ChevronDown, ChevronRight, FilePlus2, GripVertical, Hand, LayoutGrid, Map,
  Minus, MousePointer2, PanelLeftClose, PanelLeftOpen, Plus, Scan, Search, StickyNote,
  X, FolderInput, LockKeyhole, UnlockKeyhole, Copy, Trash2
} from './vendor'
import { downloadLabel } from './download'
import { Download } from './vendor'
import { useStudio, type MenuItem } from './ui'
import { StudioNode, Wire } from './Nodes'
import { canConnect, groups, layout, spec, type Flow, type FlowNode, type Kind, type Mode } from './workflows'

const nodeTypes={studio:StudioNode}, edgeTypes={wire:Wire}
const miniColors:Record<string,string>={violet:'#d7c8fb',mint:'#ace9d6',pink:'#ffc6d1',orange:'#ffdbb5',blue:'#afc9fc',sky:'#bee1fc',indigo:'#cbc9fa',yellow:'#fee6a7'}
export const fitOptions={padding:{x:'3.5%',top:'9%',bottom:'14%'},maxZoom:1.18,minZoom:0.17} as const
export function Side({toggle,find,compact}:{toggle:()=>void;find:number;compact:boolean}){
  const {add,pick,mode,downloads}=useStudio()
  const [query,search]=useState('')
  const [cursor,highlight]=useState(-1)
  const [folded,setFold]=useState<string[]>(['工具'])
  const ref=useRef<HTMLInputElement>(null)
  useEffect(()=>{if(find){ref.current?.focus();ref.current?.select();highlight(0)}},[find])
  const filter=query.trim().toLowerCase()
  const sorted=(mode==='video'?[groups[0],groups[1],groups[4],groups[2],groups[3],groups[5]]:groups)
  const sections=sorted.map(([name,all])=>({
    name,all,open:!!filter||!folded.includes(name),
    items:all.filter(k=>[k,spec(k).name,spec(k).keywords].join(' ').toLowerCase().includes(filter))
  }))
  const visible=sections.flatMap(({open,items})=>open?items:[])
  const active=visible[cursor]
  useEffect(()=>{
    if(active)document.getElementById('add-'+active)?.scrollIntoView({block:'nearest'})
  },[active,filter])
  return <aside className={'sidebar '+(compact?'compact':'')}>
    <header><strong>节点库</strong><button title="收起节点库" className="icon push" onClick={toggle}><PanelLeftClose size={17}/></button></header>
    <label className="search">
      <Search size={16}/><input ref={ref} value={query} placeholder="搜索节点" aria-label="搜索节点" aria-activedescendant={active?'add-'+active:undefined}
        onBlur={()=>highlight(-1)} onKeyDown={e=>{
          if(e.nativeEvent.isComposing||e.keyCode===229)return
          if(e.key==='Escape'){search('');ref.current?.blur()}
          if((e.key==='ArrowDown'||e.key==='ArrowUp')&&visible.length){
            e.preventDefault()
            highlight((cursor+(e.key==='ArrowDown'?1:cursor<0?0:-1)+visible.length)%visible.length)
          }
          if(e.key==='Enter'&&active&&!e.repeat){
            e.preventDefault();add(active);search('');ref.current?.blur()
          }
        }} onChange={e=>{search(e.target.value);highlight(0)}}/>
      {query?<button title="清空搜索" onClick={()=>{search('');ref.current?.focus();highlight(0)}}><X size={14}/></button>:<kbd>/</kbd>}
    </label>
    <div className="group-scroll">
      {sections.map(({name,all,items,open})=>{
        if(!items.length)return null
        const Arrow=open?ChevronDown:ChevronRight
        return <section className={'node-group '+spec(all[0]).tone} key={name}>
          <button className="group-name" aria-expanded={open} onClick={()=>{search('');setFold(open?[...folded,name]:folded.filter(s=>s!==name))}}>
            <Arrow size={15}/><b>{name}</b><span className="push">{items.length}</span>
          </button>
          {open&&items.map(k=>{
            const {icon:Icon,name}=spec(k)
            const draft=['vae','decode','upload','text','merge','upscale','frame','videoUpload','capture'].includes(k)
            return <button draggable key={k} id={'add-'+k} className={'node-item'+(active===k?' highlighted':'')} title={draft?name+' · 仅用于编排预览，未参与推理':'点击或拖拽添加'+name} onClick={()=>add(k)}
              onDragStart={e=>{e.dataTransfer.effectAllowed='copy';e.dataTransfer.setData('application/matr',k)}}>
              <Icon size={16}/>{name}{draft?<small className="push">仅预览</small>:<GripVertical className="push" size={14}/>}
            </button>
          })}
        </section>
      })}
      <div className="no-nodes">未找到匹配节点</div>
    </div>
    <footer>
      <button className="btn online-btn" onClick={()=>pick({kind:'all',online:true})} title="从魔搭或 Hugging Face 下载模型"><Download size={15}/>{downloadLabel(downloads.transfer)}</button>
      <button className="btn" onClick={()=>pick({kind:'all'})}><FolderInput size={16}/>导入本地模型</button>
    </footer>
  </aside>
}
export function arranged(flow:Flow,mode:Mode) {
  const slots=layout(mode)
  let count=0
  return flow.nodes.map(n=>{
    const i=slots.findIndex(([k])=>n.data.kind===k)
    let position:XYPosition
    if(i>-1) {
      const [,x,y]=slots.splice(i,1)[0]
      position={x,y}
    }else{
      position={x:count%4*400,y:720+Math.floor(count/4)*590}
      count++
    }
    return {...n,position}
  })
}
type CanvasProps={
  flow:Flow
  showSide:boolean
  toggle:()=>void
  find:()=>void
  locked:boolean
  toggleLock:()=>void
  pasteAt?:(position:XYPosition)=>void
  selection:{count:number;duplicate:()=>void;focus:()=>void;remove:()=>void;clear:()=>void}
  remember:()=>void
  onNodesChange:OnNodesChange<FlowNode>
  onEdgesChange:OnEdgesChange
  onConnect:(c:Connection)=>void
  removeEdge:(id:string)=>void
  addAt:(k:Kind,p:XYPosition)=>void
  arrange:()=>void
  dots:boolean
  map:boolean
  toggleMap:()=>void
  cloud?:string
  openCloud:()=>void
}
export function Canvas({flow,showSide,toggle,find,locked,toggleLock,pasteAt,selection,remember,onNodesChange,onEdgesChange,onConnect,removeEdge,addAt,arrange,dots,map,toggleMap,cloud,openCloud}:CanvasProps){
  const {mode,add,nodeMenu,openMenu}=useStudio()
  const [hand,setHand]=useState(false)
  const api=useReactFlow<FlowNode>()
  const {zoom}=useViewport()
  const area=useRef<HTMLDivElement>(null)
  const fit=(duration=260)=>void api.fitView({...fitOptions,duration})
  useEffect(()=>{
    const obs=new ResizeObserver(()=>{requestAnimationFrame(()=>fit(0))})
    obs.observe(area.current!)
    return ()=>obs.disconnect()
  },[mode])
  function context(e:Pick<MouseEvent,'clientX'|'clientY'|'preventDefault'>){
    e.preventDefault()
    const p=api.screenToFlowPosition({x:e.clientX,y:e.clientY})
    const items:MenuItem[]=[{label:'搜索节点',icon:Search,key:'/',run:find}]
    if(pasteAt)items.push({label:'在此粘贴',icon:Copy,key:'Ctrl V',run:()=>pasteAt(p)})
    const kinds:Kind[]=['model','lora','positive',mode==='image'?'size':'videoSize',mode==='image'?'sampler':'videoSampler',mode==='image'?'preview':'videoPreview','note']
    kinds.forEach(k=>items.push({label:spec(k).name,icon:spec(k).icon,run:()=>addAt(k,p)}))
    openMenu({x:e.clientX,y:e.clientY,items})
  }
  return <div ref={area} className={'canvas '+(hand?'hand':'')}>
    <ReactFlow<FlowNode> key={mode} nodeTypes={nodeTypes} edgeTypes={edgeTypes} nodes={flow.nodes} edges={flow.edges}
      fitView fitViewOptions={fitOptions} minZoom={0.12} maxZoom={2.25} nodesDraggable={!locked&&!hand} nodesConnectable={!locked&&!hand}
      onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} onConnect={onConnect}
      onNodeDragStart={()=>remember()} onSelectionDragStart={()=>remember()}
      isValidConnection={c=>canConnect(c,flow.nodes,flow.edges)}
      onSelectionContextMenu={(e,nodes)=>{e.preventDefault();if(nodes.length)nodeMenu(nodes[0].id,e)}}
      onNodeContextMenu={(e,n)=>{e.preventDefault();nodeMenu(n.id,e)}}
      onEdgeContextMenu={(e,edge)=>{e.preventDefault();openMenu({x:e.clientX,y:e.clientY,items:[{label:'断开连接',danger:true,disabled:locked,run:()=>removeEdge(edge.id)}]})}}
      onPaneContextMenu={context} onDoubleClick={e=>{if((e.target as HTMLElement).classList.contains('react-flow__pane'))context(e)}}
      onDragOver={e=>{e.preventDefault();e.dataTransfer.dropEffect='copy'}}
      onDrop={e=>{
        e.preventDefault()
        const k=e.dataTransfer.getData('application/matr') as Kind
        if(groups.some(([,keys])=>keys.includes(k)))addAt(k,api.screenToFlowPosition({x:e.clientX-zoom*spec(k).width/2,y:e.clientY-zoom*20}))
      }}
      nodesFocusable={!locked} selectionMode={SelectionMode.Partial} deleteKeyCode={null}
      panOnDrag={hand?true:[1]} panActivationKeyCode="Space" selectionOnDrag={!hand}
      zoomOnDoubleClick={false} elevateNodesOnSelect proOptions={{hideAttribution:true}}
      defaultEdgeOptions={{type:'wire'}} connectionLineStyle={{stroke:'#6090ff',strokeWidth:2}}>
      {dots&&<Background color="#c3cfde" gap={24} size={1.44} variant={BackgroundVariant.Dots}/>}
      {map&&<MiniMap pannable zoomable nodeColor={(n:FlowNode)=>miniColors[spec(n.data.kind).tone]} nodeBorderRadius={12}
        position="bottom-right" maskColor="#e6edf983" maskStrokeWidth={1.5} maskStrokeColor="#a4bdf5" offsetScale={7} ariaLabel="小地图"/>}
    </ReactFlow>
    {!showSide&&<button title="展开节点库" className="icon show-side float" onClick={toggle}><PanelLeftOpen size={18}/></button>}
    {selection.count>1&&<div className="selection-tools float" role="toolbar" aria-label="批量编辑">
      <strong>已选 {selection.count} 个</strong>
      <button title="聚焦选中节点 (Shift+F)" onClick={selection.focus}><Scan size={16}/></button>
      <button title="创建副本 (Ctrl+D)" onClick={selection.duplicate}><Copy size={16}/></button>
      <button disabled={locked} title="删除选中项 (Delete)" onClick={selection.remove}><Trash2 size={16}/></button>
      <i/><button title="取消选择 (Esc)" onClick={selection.clear}><X size={16}/></button>
    </div>}
    {cloud&&<button className="cloud-strip float" onClick={openCloud}>Matr Verse · {cloud}　仅使用云模板参数 <ChevronRight size={15}/></button>}
    {!flow.nodes.length&&<div className="blank"><FilePlus2 size={34}/><strong>空白工作流</strong><button className="btn" onClick={find}>从节点库添加</button></div>}
    <div className="zoom-tools float">
      <button title="缩小" onClick={()=>void api.zoomOut({duration:180})}><Minus size={17}/></button>
      <button className="percent" title="还原到 100%" onClick={()=>void api.zoomTo(1,{duration:180})}>{Math.round(zoom*100)}%</button>
      <button title="放大" onClick={()=>void api.zoomIn({duration:180})}><Plus size={17}/></button>
      <i/><button title="适应画布 (F)" onClick={()=>fit()}><Scan size={17}/></button>
    </div>
    <div className="toolbox float">
      <button title="选择" className={!hand?'current':''} onClick={()=>setHand(false)}><MousePointer2 size={18} fill={!hand?'currentColor':'none'}/></button>
      <button title="平移 (空格拖动)" className={hand?'current':''} onClick={()=>setHand(true)}><Hand size={18}/></button>
      <i/>
      <button title="添加节点" onClick={e=>{
        const r=e.currentTarget.getBoundingClientRect()
        context({...e,preventDefault:()=>{},clientX:r.x,clientY:r.y-298})
      }}><Plus size={19}/></button>
      <button title="添加便签" onClick={()=>add('note')}><StickyNote size={17}/></button>
      <button title="自动排列" disabled={locked} onClick={arrange}><LayoutGrid size={17}/></button>
      <i/>
      <button title={locked?'解锁位置':'锁定位置'} className={locked?'current':''} onClick={toggleLock}>{locked?<LockKeyhole size={17}/>:<UnlockKeyhole size={17}/>}</button>
      <button title="小地图" className={map?'toggled':''} onClick={toggleMap}><Map size={18}/></button>
    </div>
  </div>
}
