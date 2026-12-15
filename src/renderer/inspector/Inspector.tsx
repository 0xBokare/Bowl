import {useState} from 'react';
import {filterElements} from '../../shared/element-filter.mjs';
import type {ElementReference} from '../../shared/contracts';
type Props={rows:ElementReference[];scanning:boolean;stale:boolean;run:(line:string)=>Promise<void>;prefill:(line:string)=>void;notify:(text:string,error?:boolean)=>void;close:()=>void};
export function Inspector({rows,scanning,stale,run,prefill,notify,close}:Props){
 const [query,setQuery]=useState(''),[type,setType]=useState('all'),[visible,setVisible]=useState(false),[enabled,setEnabled]=useState(false);
 const types=[...new Set(rows.map(r=>r.type))].sort();
 const filtered=filterElements(rows,{query,role:type==='all'?undefined:type,visible:visible?true:undefined,enabled:enabled?true:undefined});
 async function copy(id:string){try{await window.zero.copy(id);notify('Reference copied');}catch{notify('Copy failed',true);}}
 return <aside id="inspector" className="inspector" aria-label="Element inspector">
 <div className="panel-header"><strong>ELEMENT INSPECTOR</strong><button title="Hide inspector" onClick={close}>×</button></div>
 <div className="inspector-tools"><div className="flex justify-between items-center"><span className={scanning?'busy':stale?'muted':'accent'}>{scanning?'Scanning…':stale?'Snapshot expired':'Scan snapshot'}</span><button data-command="page scan" onClick={()=>void run('page scan')} disabled={scanning}>↻ Scan</button></div>
 <input id="element-search" placeholder="Search elements or reference" aria-label="Filter scanned elements" value={query} onChange={e=>setQuery(e.target.value)}/>
 <select aria-label="Filter element type" value={type} onChange={e=>setType(e.target.value)}><option value="all">All types</option>{types.map(t=><option key={t}>{t}</option>)}</select>
 <div className="flex gap-3"><label><input type="checkbox" checked={visible} onChange={e=>setVisible(e.target.checked)}/> Visible</label><label><input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/> Enabled</label></div><div id="element-count" className="muted">{filtered.length} of {rows.length} elements</div></div>
 <div id="elements" className="element-list">{filtered.map(row=><article key={row.id} className="element-card">
 <div className="flex justify-between text-xs"><span className="chip">{row.type}</span><span className={row.enabled?'accent':'muted'}>{row.enabled?'Enabled':'Disabled'}</span></div>
 <strong>{row.name||'(unnamed)'}</strong><code title={row.id}>{row.id}</code>
 <div className="element-actions"><button onClick={()=>void copy(row.id)}>Copy</button><button onClick={()=>void run('element highlight '+row.id)} disabled={!row.visible||row.sensitive||!row.enabled}>Highlight</button><button onClick={()=>void run('click '+row.id)} disabled={!row.enabled||!row.visible||row.sensitive}>Click</button><button onClick={()=>void run('focus '+row.id)} disabled={!row.enabled||!row.visible||row.sensitive}>Focus</button></div>
 {!row.sensitive&&row.enabled&&row.visible&&<div className="element-actions">{['textbox','searchbox'].includes(row.type)&&!row.readOnly&&<><button onClick={()=>prefill('fill '+row.id+' ')}>Fill…</button><button onClick={()=>void run('clear '+row.id)}>Clear</button></>}{row.inputType==='checkbox'&&<><button onClick={()=>void run('check '+row.id)}>Check</button><button onClick={()=>void run('uncheck '+row.id)}>Uncheck</button></>}</div>}
 <details><summary>Details</summary><p>{row.tag} {row.shadow?'· Open shadow DOM':''} · {row.visible?'Visible':'Hidden'} · {row.sensitive?'Restricted':row.readOnly?'Read only':'Standard'}</p><p>{row.frameOrigin||'Main document'} · {row.supportedActions?.join(', ')||'No supported actions'}</p><p>{Math.round(row.rect.width)} × {Math.round(row.rect.height)} CSS px</p><p>{row.hit?'Center hit test passed':'Center unavailable'}</p></details></article>)}
 {filtered.length===0&&<div className="empty">{scanning?'Discovering page elements…':rows.length?'No matching elements.':'Scan the active page to inspect its elements.'}</div>}</div></aside>;
}
