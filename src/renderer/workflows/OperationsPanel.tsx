import {useState} from 'react';
import type {WorkflowStatus,DatasetState} from '../../shared/contracts';
export function OperationsPanel({status,dataset,stop,command,compact=false}:{status?:WorkflowStatus|null;dataset?:DatasetState;stop:()=>void;command:(line:string)=>void;compact?:boolean}){
 const [filter,setFilter]=useState('');
 async function diagnostics(){
  if(!status)return;
  await window.zero.workflowLibrary({action:'diagnostics',id:status.operationId}).catch(()=>setProblem('Export unavailable. Stop the active job and retry.'));
 }
 const [problem,setProblem]=useState('');
 const [cleared,setCleared]=useState({id:'',length:0});
 const events=(status?.events||[]).slice(cleared.id===status?.operationId?cleared.length:0).filter(e=>(e.action+' '+e.status+' '+(e.nodePath||'')).toLowerCase().includes(filter.toLowerCase()));
 return <section className={compact?'operation-compact':'settings-workspace'} aria-label="Operations monitor"><h1 className="workspace-heading">{compact?'Operation':'Operations'}</h1>{dataset&&<p className="muted">Dataset: {dataset.collecting?'operation in progress':dataset.producer?dataset.producer+' · revision '+dataset.revision:'none'}</p>}{!status?<p className="muted">No workflow or extension execution on this tab.</p>:<>
 {status.batch&&<div className="settings-group">
  <strong role="status">Record {status.batch.current} of {status.batch.total} · {status.action||status.status}</strong>
  <progress aria-label="Verified records" max={status.batch.total} value={status.batch.confirmed}/>
  <span>{status.batch.confirmed} confirmed · {status.batch.remaining} remaining</span>
  {status.batch.current>status.batch.confirmed&&['failed','cancelled','revoked','timed out'].includes(status.status)&&<strong>Check record {status.batch.current} at the destination before resuming.</strong>}
 </div>}
 <div className="settings-group"><strong>{status.workflowName}</strong><span>Type: {status.executionType||'workflow'}</span><span>Capabilities: {status.capabilities?.join(', ')||'See approval'}</span><span className="muted">{status.origin} · tab {status.tabId}</span>{status.workflowId&&<code>Workflow {status.workflowId}</code>}<code>Run {status.operationId}</code><div className={status.status==='completed'?'accent':status.status==='running'?'busy':''}>{status.status.toUpperCase()}</div><progress max={Math.max(1,status.totalSteps)} value={status.completedSteps}/><p>{status.completedSteps} / {status.totalSteps} steps · current {status.currentStep} · {status.operations} operations · {(status.elapsedMs/1000).toFixed(1)}s</p>{status.errorCode&&<p role="alert">Error: {status.errorCode}
  {status.errorCode==="FORM_INVALID"&&" · A mapped control was marked invalid. Check the form and verify any submission before retrying."}
  {status.errorCode==="POST_REJECTED"&&" · The monitored request returned HTTP 4xx. Check the pending row on the website."}
  {status.errorCode==="SITE_REJECTED"&&" · Website displayed the configured rejection. Check the row before retrying."}
  {status.errorCode==="PRIOR_REJECTION"&&" · Rejection already visible before submission. Reconcile this row."}
  {status.errorCode==="FIELD_CHANGED"&&" · A field changed or failed validation. Check the current row and its receipt before retrying."}
  {status.errorCode==="BATCH_OVERLAP"&&" · A record belongs to an earlier batch. Restore its saved workflow, group size and row order."}</p>}{status.deadlineMs&&<><p>{status.action} {status.locator} · {status.iterations} iterations · {Math.max(0,status.deadlineMs-status.elapsedMs)} ms left at checkpoint</p><strong>Variables · values masked</strong>{status.variables?.map(v=><code key={v.name}>{v.name} ({v.type})</code>)}{status.returnType&&<span>Returned {status.returnType}</span>}</>}
 {['running','waiting','paused','pausing','resuming'].includes(status.status)&&<div className="workflow-actions">
 {status.deadlineMs&&(status.status==='paused'?<><button onClick={()=>command('workflow resume')}>Resume</button><button onClick={()=>command('workflow step')}>Step</button></>:<button onClick={()=>command('workflow pause')}>Pause</button>)}
 <button onClick={stop}>Stop operation</button><button onClick={()=>command('automation stop')}>Stop all</button></div>}</div>
 <div className="settings-group"><h2>Redacted step log</h2><input aria-label="Filter step log" placeholder="Filter by action, path or status" value={filter} onChange={e=>setFilter(e.target.value)}/><button onClick={()=>setCleared({id:status.operationId,length:status.events.length})}>Clear view</button><button onClick={()=>void window.zero.copy(JSON.stringify(events.map(({step,nodePath,action,status,durationMs})=>({step,nodePath,action,status,durationMs}))))}>Copy redacted log</button><button onClick={()=>void diagnostics()}>Export diagnostics</button>{problem&&<p role="alert">{problem}</p>}{events.map((e,i)=><div className="operation-event" key={i}><span>{e.step}. {e.action} {e.nodePath} {e.time?new Date(e.time).toLocaleTimeString():''} {e.durationMs!==undefined?e.durationMs+' ms':''}</span><span>{e.status}</span></div>)}</div><p className="muted">Completed means the registered operation returned successfully. A dispatch is not proof of a business outcome; use explicit assertions. Earlier effects are not reversible.</p></>}</section>;
}
