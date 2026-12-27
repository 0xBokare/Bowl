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
 let origin='';
 try{origin=new URL(url).origin;}catch{/* Internal tab */}
 async function request(run:boolean){
  setBusy(true);status(run?'Running field script…':'Finding controls…');
  try{
   const result=response.parse(await window.zero.scriptLibrary(run?{action:'runFields',origin,source,slow}:{action:'findFields',origin},context));
   if(result.fields)list(result.fields);
   status(result.error??(run?'Completed '+result.completed+' actions.':result.fields?.length?'Select a field operation to insert it.':'No unique supported fields found.'));
  }catch{status('Focus this workspace and check the active page.');}
  finally{setBusy(false);}
 }
 function add(action:string,name:string){
  const value=action==='fill'||action==='select'?', ""':'';
  edit(old=>old+(!old||old.endsWith('\n')?'':'\n')+action+'('+JSON.stringify(name)+value+')\n');
  status(value?'Enter a value between the empty quotes.':'Step added.');
 }
 return <section aria-label="Field script" style={{display:'grid',gap:10,minWidth:0}}>
  <strong>Field script</strong>
  <code style={{overflowWrap:'anywhere'}}>{origin}</code>
  <div className="workflow-actions"><button disabled={busy} onClick={()=>void request(false)}>Find fields</button>
   <label><input type="checkbox" style={{width:'auto'}} checked={slow} disabled={busy} onChange={e=>pace(e.target.checked)}/> Show each step</label></div>
  {!!fields.length&&<div className="workflow-actions" style={{maxHeight:158,overflow:'auto'}}>{fields.map(({name,action})=>
    <button key={action+':'+name} disabled={busy} onClick={()=>add(action,name)}>{action} · {name}</button>)}</div>}
  <textarea className="workflow-editor" style={{height:195,minHeight:155,fontSize:14,lineHeight:1.55}} aria-label="Field script source" spellCheck={false} disabled={busy} maxLength={4096} value={source} onChange={e=>{edit(e.target.value);status('');}} placeholder={'fill("Text input", "Hello")'}/>
  <div>Run applies up to 12 calls to this page without prompts. Site events can send data. Use non-sensitive values only.</div>
  <div className="workflow-actions">
   <button className="primary" disabled={busy||!source.trim()} onClick={()=>void request(true)}>Run</button>
   <button disabled={!busy} onClick={()=>void window.zero.command('stop',context)}>Stop</button>
   <button disabled={busy} onClick={()=>{edit('');status('');}}>Clear script</button>
  </div>
  <strong role="status">{message}</strong>
 </section>;
}
