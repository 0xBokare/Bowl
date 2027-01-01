import {useState} from 'react';

type Run={id:string;started:number;ms:number;kind:string;state:string;batch?:{confirmed:number;total:number;pending:boolean}};

export function RunHistory(){
 const [rows,setRows]=useState<Run[]>([]),[query,filter]=useState(''),[busy,wait]=useState(false),[status,tell]=useState('');
 const matches=rows.filter(r=>(r.kind+' '+r.state).includes(query.trim().toLowerCase()));
 async function refresh(){
  wait(true);tell('');
  try{setRows(await window.zero.project({action:'runs'}) as Run[]);}
  catch(e){setRows([]);tell(String(e));}
  finally{wait(false);}
 }
 async function copy(){
  const data=matches.map(r=>[new Date(r.started).toISOString(),r.kind,r.state,r.ms,r.batch?.confirmed,r.batch?.total,r.batch?.pending].join(','));
  try{await navigator.clipboard.writeText(['utc,kind,state,ms,confirmed,total,pending',...data].join('\r\n'));tell('Copied '+matches.length+' runs');}
  catch{tell('Clipboard unavailable');}
 }
 return <details onToggle={e=>{if(e.currentTarget.open)void refresh();}}>
  <summary>Run history</summary>
  <small>Last 200 runs across this profile</small>
  <input type="search" placeholder="Type or outcome" aria-label="Filter runs" value={query} onChange={e=>{filter(e.target.value);tell('');}}/>
  <button disabled={busy} onClick={()=>void refresh()}>Refresh</button>
  <button disabled={busy||!matches.length} onClick={()=>void copy()}>Copy CSV ({matches.length})</button>
  <span role="status">{busy?'Loading…':status||(!matches.length?'No matching runs':'')}</span>
  <div style={{maxHeight:220,overflow:'auto'}}>{matches.map(r=><div key={r.id}>
   {new Date(r.started).toLocaleString()} · {r.kind} · {r.state} · {r.ms} ms
   {r.batch&&<small> {r.batch.confirmed}/{r.batch.total} confirmed{r.batch.pending?' · review pending':''}</small>}
  </div>)}</div>
 </details>;
}
