import {useRef,useState} from "react";
import {z} from "zod";
import type {ExpectedContext} from "../../shared/contracts";
import {blank,type Plan} from "./studio";

type Row=Record<string,string>;
type Target={action:"fill"|"select";name:string};
const response=z.object({fields:z.array(z.object({name:z.string(),action:z.string()}))});
export function ColumnMapping({context,origin,rows,create}:{context:ExpectedContext;origin:string;rows:Row[];create:(plan:Plan)=>void}){
 const mounted=useRef<HTMLDetailsElement>(null);
 const [targets,list]=useState<Target[]>([]),[links,map]=useState<string[]>([]);
 const [message,say]=useState(""),[busy,wait]=useState(false),[preview,show]=useState(false);
 const columns=Object.keys(rows[0]??{});
 const fits=rows.length>0&&rows.length<=20&&JSON.stringify(rows).length<=512;
 const valid=targets.some((_,i)=>links[i])&&targets.every((_,i)=>!links[i]||
  columns.includes(links[i])&&rows.every(row=>row[links[i]]?.trim()));
 async function scan(){
  wait(true);list([]);map([]);say("");show(false);
  try{
   const result=response.parse(await window.zero.scriptLibrary({action:"findFields",origin},context));
   const inputs=result.fields.filter((f):f is Target=>f.action==="fill"||f.action==="select");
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
  const draft={...blank(),name:"Mapped record",origin,inputs:["records"],inputTypes:{records:"array"},
   steps:[{action:"forEach",value:{from:"records"},as:"row",count:rows.length,
   steps:targets.flatMap((target,i)=>links[i]?[{action:target.action,target:{name:target.name},value:{from:"row",field:links[i]}}]:[])}]};
  wait(true);
  try{
   const checked=z.object({ok:z.boolean()}).parse(await window.zero.workflowLibrary({action:"validate",workflow:draft},context));
   if(!checked.ok)throw Error();
   if(mounted.current)create(draft);
  }catch{say("Check the field names, operation budget and document. Draft unchanged.");}
  finally{wait(false);}
 }
 return <details className="column-mapping" ref={mounted}><summary>Map records to form fields</summary>
  <p>Creates a new unsaved workflow. Save the current draft first. Rebind the reviewed records after creating the mapping. No submit step is added.</p>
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
  <button type="button" disabled={!valid||busy||!fits} onClick={()=>void stage()}>Create mapped draft</button>
  <p role="status">{message} {!fits?"Select 1–20 records within 512 characters.":!valid?"Choose at least one populated column.":""}</p>
 </details>;
}
