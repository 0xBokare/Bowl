import {useState} from 'react'
import schema from '../../../protocol/extension-schema.json'
import type {ExpectedContext} from '../../shared/contracts'
import './studio.css'
const rules=schema['x-bowl']
const starter={manifestVersion:2,id:'local.controls',name:'Control count',description:'Count buttons on the local form.',author:'Local developer',license:'MIT',category:'developer',appVersion:rules.appVersion,version:'1.0.0',permissions:['page.read'],entry:{type:'declarative',steps:[{action:'roleCount',role:'button'}]}}
const pretty=(o:unknown)=>JSON.stringify(o,null,2)
type Props={context:ExpectedContext,source?:{id:string},installed:{manifest:unknown,enabled:boolean}[],run:(id:string)=>void}
export function Studio({context,source,installed,run}:Props){
 const [text,edit]=useState(pretty(starter)),[message,say]=useState('No permissions granted.'),[pending,set]=useState(false),[last,remember]=useState(''),[action,select]=useState('pageInfo'),[checked,verify]=useState<any>(null)
 function change(next:string){remember(text);edit(next);verify(null);say('Unsaved · validate before use')}
 let plan:any
 try{plan=JSON.parse(text)}catch{}
 const steps=Array.isArray(plan?.entry?.steps)?plan.entry.steps:[]
 const row=checked&&installed.find((x:any)=>x.manifest.id===checked.id)
 const canonical=(x:unknown)=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v)
 const same=!!row&&canonical(row.manifest)===canonical(checked)
 async function request(op:'extension-open'|'extension-save'|'extension-check'){
  set(true);verify(null)
  try{
   const r:any=await window.zero.workflowLibrary(op==='extension-open'?{action:op}:{action:op,text},context)
   if(!r)return say('Cancelled')
   if(r.error)return say(r.error)
   if(op==='extension-open'){change(r.text);say('Loaded as untrusted text. Validate before saving.');return}
   if(r.manifest)verify(r.manifest)
   say((r.manifest?'Valid for this version':'Saved')+' · SHA-256 '+r.hash)
  }catch{say('Check document, file type, size and active operations.')}
  finally{set(false)}
 }
 function append(){
  if(!plan?.entry||!Array.isArray(plan.entry.steps)||steps.length>=12)return say('Check entry.steps and the 12-operation limit')
  const defaults:Record<string,object>={sample:{rows:5},roleCount:{role:'button'},filter:{column:'column1',value:'demo'},sort:{column:'column1',direction:'asc'}}
  plan.entry.steps.push({action,...defaults[action]})
  plan.permissions=[...new Set(plan.entry.steps.map((x:any)=>rules.scopes[x?.action as keyof typeof rules.scopes]).filter(Boolean))]
  change(pretty(plan))
 }
 return <fieldset disabled={pending} className="extension-author">
 <legend>Extension Studio</legend>
 <div className="workflow-actions">
 <button onClick={()=>change(pretty(starter))}>New project</button>
 <button onClick={()=>request('extension-open')}>Open / reload JSON</button>
 {source&&<button onClick={()=>change(pretty({...source,id:'local.copy',author:'Local developer'}))}>Copy selected</button>}
 <button disabled={!last} onClick={()=>change(last)}>Restore previous text</button>
 <button disabled={!plan} onClick={()=>change(pretty(plan))}>Format</button>
 <button className="primary" onClick={()=>request('extension-check')}>Validate extension</button>
 <button disabled={!checked} onClick={()=>request('extension-save')}>Save JSON…</button>
 </div>
 <div className="extension-grid"><div>
 <strong>Manifest · JSON</strong>
 <textarea aria-label="Extension manifest" value={text} onChange={e=>change(e.target.value)} maxLength={65536} spellCheck={false}/>
 </div><div>
 <label>Operation <select value={action} onChange={e=>select(e.target.value)}>{Object.keys(rules.scopes).map(x=><option key={x}>{x}</option>)}</select></label>
 <button onClick={append}>Append and recalculate permissions</button>
 <p>Adding a step removes optional export. Review permissions before saving.</p>
 <ol>{steps.slice(0,12).map((v:any,i:number)=><li key={i}>{typeof v?.action==='string'?v.action:'Invalid action'} <button aria-label={'Remove operation '+(i+1)} onClick={()=>{plan.entry.steps.splice(i,1);change(pretty(plan))}}>×</button></li>)}</ol>
 {checked&&<><p>{checked.id} · {checked.version}</p><p>{checked.permissions.join(', ')}</p>
 <p>{same?'Installed definition matches':row?'Installed definition differs. Review an update.':'Save, review local installation and enable first.'}</p>
 <button disabled={!same||!row?.enabled} onClick={()=>run(checked.id)}>Review installed test</button></>}
 </div></div>
 <output aria-live="polite">{message}</output>
 </fieldset>
}
