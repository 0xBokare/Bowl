import {useRef,useState} from "react";
import {z} from "zod";
import type {ExpectedContext} from "../../shared/contracts";
import {blank,type Plan} from "./studio";

type Row=Record<string,string>;
type Target={action:"fill"|"select"|"check"|"radio";name:string};
const response=z.object({fields:z.array(z.object({name:z.string(),action:z.string()}))});
export function ColumnMapping({context,origin,rows,create}:{context:ExpectedContext;origin:string;rows:Row[];create:(plan:Plan)=>void}){
 const mounted=useRef<HTMLDetailsElement>(null);
 const [targets,list]=useState<Target[]>([]),[links,map]=useState<string[]>([]);
 const [message,say]=useState(""),[busy,wait]=useState(false),[preview,show]=useState(false);
 const [submit,button]=useState(""),[receipt,confirm]=useState(""),[pace,delay]=useState(0);
 const columns=Object.keys(rows[0]??{});
 const [rejectionText,rejection]=useState("");
 const [confirmationPath,setPath]=useState('');
 const [attachmentId,attachment]=useState("");
 const [postStatus,setPostStatus]=useState('');
 const [mapDocuments,setMapping]=useState(false),[receiptElement,setReceiptElement]=useState(''),[dependentOptions,setDependent]=useState(false);
 const [partial,allowPartial]=useState(false);
 const [receiptKey,chooseKey]=useState("");
 const bulk=!!receiptKey&&!!submit.trim();
 const fits=rows.length>0&&rows.length<=(bulk?100:20)&&JSON.stringify(rows).length<=(bulk?32768:512);
 const writes=links.filter(Boolean).length;
 const perRow=writes+1+(bulk&&attachmentId?1:0);
 const writeLimit=Math.min(100,Math.floor(600/perRow));
 const radios=targets.filter(t=>t.action==="radio").map(t=>t.name);
 const fieldsOK=targets.every((t,i)=>{
  if(!links[i]||t.action==="fill")return true;
  if(t.action==="select")return !submit.trim()||bulk;
  if(!bulk)return false;
  if(t.action==="check")return rows.every(r=>["true","false"].includes(r[links[i]]));
  return rows.every(r=>radios.includes(r[links[i]]))&&rows.some(r=>r[links[i]]===t.name);
 });
 const sending=!!submit.trim();
 const batchOK=sending?!!receipt.trim()&&fieldsOK&&
    (bulk?writes<=20&&(writes+1)*rows.length<=600&&(!attachmentId||/^[A-Za-z][A-Za-z0-9_:-]{0,119}$/.test(attachmentId)&&(writes+2)*rows.length<=600)&&links.some((link,i)=>link===receiptKey&&targets[i].action==="fill")&&new Set(rows.map(row=>row[receiptKey])).size===rows.length&&rows.every(row=>/^[A-Za-z0-9_-]{1,48}$/.test(row[receiptKey]||"")):rows.length*(writes+1)<=12&&rows.length*pace<50000)&&new Set(rows.map(row=>JSON.stringify(links.map(k=>row[k]?.trim())))).size===rows.length:rows.length===1&&fieldsOK;
 const valid=targets.some((_,i)=>links[i])&&targets.every((_,i)=>!links[i]||
  columns.includes(links[i])&&rows.every(row=>row[links[i]]?.trim()));
 async function scan(){
  wait(true);list([]);map([]);say("");show(false);
  try{
   const result=response.parse(await window.zero.scriptLibrary({action:"batchFields",origin},context));
   const inputs=result.fields.filter((f):f is Target=>["fill","select","check","radio"].includes(f.action));
   const unique=inputs.filter(t=>t.name&&inputs.filter(f=>f.name===t.name).length===1);
   list(unique);
   say(unique.length?"Only unique supported field names are listed. Check required controls before review.":"No unique fields. Check labels in Inspector.");
  }catch{say("Focus Workflows and check the active document before refreshing.");}
  finally{wait(false);}
 }
 function assign(index:number,key:string){
  if(busy||(key&&!columns.includes(key)))return;
  const next=links.slice();next[index]=key;map(next);
 }
 async function stage(){
  if(!batchOK||!fits||!valid)return;
  const steps=targets.flatMap((target,i)=>links[i]?[{action:target.action==="radio"?"check":target.action,
   ...(target.action==="radio"?{choices:Array.from(new Set(rows.map(r=>r[links[i]])))}:{}),target:{name:target.name},value:{from:"row",field:links[i]}}]:[]);
  const draft={...blank(),name:"Mapped record",origin,inputs:["records"],inputTypes:{records:"array"},
   ...(bulk?{limits:{steps:1001,iterations:100,ms:1800000}}:{}),
   steps:[{action:"forEach",...(bulk?{receiptKey,...(rejectionText?{rejectionText}:{}),...(postStatus?{postStatus:Number(postStatus)}:{}),...(receiptElement?{receiptElement}:{}),...(dependentOptions?{dependentOptions}:{}),...(attachmentId&&mapDocuments?{mapDocuments}:{}),...(confirmationPath?{confirmationPath}:{}),...(attachmentId?{attachmentId}:{}),...(partial?{allowPartial:true}:{})}:{}),value:{from:"records"},as:"row",count:rows.length,
   ...(sending?{checkpoint:true,reviewBatch:true}:{}),
   steps:sending?[...steps,{action:"click",target:{name:submit.trim()}},
     {action:"wait",when:{is:"text",value:receipt.trim()},timeoutMs:3000},
     ...(pace?[{action:"delay",ms:pace},{action:"wait",when:{is:"text",value:receipt.trim()},timeoutMs:1000}]:[])]:steps}]};
  wait(true);
  try{
   const checked=z.object({ok:z.boolean()}).parse(await window.zero.workflowLibrary({action:"validate",workflow:draft},context));
   if(!checked.ok)throw Error();
   if(mounted.current)create(draft);
  }catch{say("Check the field names, operation budget and document. Draft unchanged.");}
  finally{wait(false);}
 }
 return <details className="column-mapping" ref={mounted}><summary>Map records to form fields</summary>
  <p>Creates a new unsaved workflow. Save the current draft first. Rebind the reviewed records after creating the mapping. Leave the button blank for a single fill-only draft. Map a unique text ID for batches. Select options by label. For checkboxes use true or false. For a radio group map one listed option to a column of exact option names.</p>
  <button type="button" disabled={busy} onClick={()=>void scan()}>Refresh form fields</button>
  {columns.map(k=><span key={k} draggable onDragStart={e=>e.dataTransfer.setData("text/plain",k)}> {k} </span>)}
  {targets.map(({name,action},i)=><label key={name} onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();assign(i,e.dataTransfer.getData("text/plain"));}}>
   {action} · {name}
   <select disabled={busy} value={links[i]??""} onChange={e=>assign(i,e.target.value)}>
    <option value="">Skip</option>{columns.map(k=><option key={k}>{k}</option>)}
   </select>
   {preview&&links[i]&&<code>{rows[0]?.[links[i]]||"Missing value"}</code>}
  </label>)}
  <button type="button" onClick={()=>show(!preview)}>{preview?"Hide record":"Preview first record"}</button>
  <label>Submit button name<input aria-label="Submit button name" disabled={busy} maxLength={120} value={submit} onChange={e=>button(e.target.value)}/></label>
  {sending&&<>
    <label>Receipt ID column<select aria-label="Receipt ID column" value={receiptKey} onChange={e=>chooseKey(e.target.value)}>
     <option value="">None · up to 12 writes</option>{columns.filter(k=>links.some((link,i)=>link===k&&targets[i].action==="fill")).map(k=><option key={k}>{k}</option>)}
    </select></label>
    {bulk&&<label><input type="checkbox" checked={partial} onChange={e=>allowPartial(e.target.checked)}/>Allow smaller batches with separate review</label>}
    {bulk&&<p>Map a unique ID. Use a prefix or include {"{id}"} once in an exact line. Add {"{receipt}"} for a distinct generated code. First receipt: {receipt.includes("{id}")?receipt.trim().replace("{id}",rows[0]?.[receiptKey]||""):receipt.trim()+" ["+rows[0]?.[receiptKey]+"]"}</p>}
    <label>New confirmation text<input aria-label="New confirmation text" disabled={busy} maxLength={120} value={receipt} onChange={e=>confirm(e.target.value)}/></label>
    <label><input type="checkbox" disabled={busy} checked={!!pace} onChange={e=>delay(e.target.checked?10000:0)}/>Wait 10 seconds and recheck confirmation</label>
    {bulk&&<label>Optional POST status (requires Network capture)<input type="number" min={200} max={299} placeholder="201" value={postStatus} onChange={e=>setPostStatus(e.target.value)}/></label>}
    {bulk&&<label>Optional exact rejection line<input placeholder="Rejected {id}" maxLength={120} value={rejectionText} onChange={e=>rejection(e.target.value)}/></label>}
    {bulk&&<label>Optional confirmation element ID<input maxLength={120} value={receiptElement} onChange={e=>setReceiptElement(e.target.value)}/></label>}
    {bulk&&<label><input type="checkbox" checked={dependentOptions} onChange={e=>setDependent(e.target.checked)}/>Wait for dependent dropdown options</label>}
    {bulk&&attachmentId&&<label><input type="checkbox" checked={mapDocuments} onChange={e=>setMapping(e.target.checked)}/>Choose files upfront by record ID (ID.ext)</label>}
    {bulk&&<label>Optional confirmation URL path (same page)<input maxLength={160} placeholder="/success" value={confirmationPath} onChange={e=>setPath(e.target.value)}/></label>}
    {bulk&&<label>Optional file input ID<input maxLength={120} value={attachmentId} onChange={e=>attachment(e.target.value)}/></label>}
    {bulk&&<label>Recheck after (ms, 0 disables)<input type="number" min={0} max={30000} step={100} value={pace} onChange={e=>delay(Number(e.target.value))}/></label>}
    <p>{rows.length} records · {rows.length*perRow} of {bulk?600:12} writes. {bulk&&<span>{perRow} writes per row · up to {writeLimit} records by write budget. {rows.length>writeLimit?"Reduce Batch size before creating the draft.":""}</span>} Each submission needs a new visible confirmation. Review receipts before resuming.</p>
  </>}
  <button type="button" disabled={!valid||busy||!fits||!batchOK} onClick={()=>void stage()}>Create mapped draft</button>
  <p role="status">{message} {!fits?"For more than 512 characters or 20 rows, map a unique receipt ID and button. Maximum 100 rows or 32768 characters.":!valid?"Choose at least one populated column.":!batchOK?"Map up to 20 controls within 600 writes. Check the button, confirmation, unique mapped values, control values and batch limits.":""}</p>
 </details>;
}
