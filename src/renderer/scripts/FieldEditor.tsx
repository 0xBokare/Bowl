import {useState} from 'react';
import {z} from 'zod';
import type {ExpectedContext} from '../../shared/contracts';

const response=z.object({
 fields:z.array(z.object({name:z.string(),action:z.string()})).optional(),
 completed:z.number().optional(),error:z.string().optional()
});

export function FieldEditor({url,context}:{url:string;context:ExpectedContext}){
 const [source,edit]=useState(''),[busy,setBusy]=useState(false),[slow,pace]=useState(true);
 const [fields,list]=useState<{action:string;name:string}[]>([]),[message,status]=useState('');
 const [offset,show]=useState(0),pageSize=100;
 let origin='';
 try{origin=new URL(url).origin;}catch{/* Internal tab */}
 async function request(run:boolean){
  if(!run){list([]);show(0);}
  setBusy(true);status(run?'Running field script…':'Finding controls…');
  try{
   const result=response.parse(await window.zero.scriptLibrary(run?{action:'runFields',origin,source,slow}:{action:'findFields',origin},context));
   if(result.error)list([]);
   if(result.fields)list(result.fields);
   status(result.error??(run?'Completed '+result.completed+' actions.':result.fields?.length?'Select a field operation to insert it.':'No unique supported fields found.'));
  }catch{list([]);status('Focus this workspace and check the active page.');}
  finally{setBusy(false);}
 }
 function add(action:string,name:string){
  const value=action==='fill'||action==='select'?', ""':'';
  const next=source+(!source||source.endsWith('\n')?'':'\n')+action+'('+JSON.stringify(name)+value+')\n';
  if(next.length>4096||next.split('\n').filter(line=>line.trim()).length>12){
   status('Step not added. Limit each script to 12 calls and 4,096 characters.');return;
  }
  edit(next);
  status(value?'Enter a value between the empty quotes.':'Step added.');
 }
 return <section aria-label="Field script" style={{display:'grid',gap:10,minWidth:0}}>
  <strong>Field script</strong>
  <small>For loops and files, open Project → a Python or JavaScript file → Insert page fields.</small>
  <code style={{overflowWrap:'anywhere'}}>{origin}</code>
  <div className="workflow-actions"><button disabled={busy} onClick={()=>void request(false)}>Find fields</button>
   <label><input type="checkbox" style={{width:'auto'}} checked={slow} disabled={busy} onChange={e=>pace(e.target.checked)}/> Show each step</label></div>
  {fields.length>pageSize&&<div className="workflow-actions">
   <button disabled={busy||!offset} onClick={()=>show(offset-pageSize)}>Previous fields</button>
   <span>{offset+1}–{Math.min(offset+pageSize,fields.length)} of {fields.length} actions</span>
   <button disabled={busy||offset+pageSize>=fields.length} onClick={()=>show(offset+pageSize)}>Next fields</button>
  </div>}
  {!!fields.length&&<div key={offset} className="workflow-actions" style={{maxHeight:158,overflow:'auto'}}>{fields.slice(offset,offset+pageSize).map(({name,action})=>
    <button key={action+':'+name} disabled={busy} onClick={()=>add(action,name)}>{action} · {name}</button>)}</div>}
  <textarea className="workflow-editor" style={{height:195,minHeight:155,fontSize:14,lineHeight:1.55}} aria-label="Field script source" spellCheck={false} disabled={busy} maxLength={4096} value={source} onChange={e=>{edit(e.target.value);status('');}} placeholder={'fill("Text input", "Hello")'}/>
  <div>Run applies up to 12 calls to this page without prompts. Site events can send data. Use non-sensitive values only.</div>
  <div className="workflow-actions">
   <button className="primary" disabled={busy||!source.trim()} onClick={()=>void request(true)}>Run</button>
   <button disabled={!busy} onClick={()=>void window.zero.command('stop',context).catch(()=>status('Stop failed. Check the active tab.'))}>Stop</button>
   <button disabled={busy} onClick={()=>{edit('');status('');}}>Clear script</button>
  </div>
  <strong role="status">{message}</strong>
 </section>;
}
