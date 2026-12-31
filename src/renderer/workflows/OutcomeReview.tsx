import {useState} from "react";
import {encodeRows} from "./dataset";

type Row=Record<string,string>;
const states=["unresolved","confirmed","failed"] as const;
type State=typeof states[number];

// This is a human reconciliation aid. Never infer a receipt from a completed
// workflow or use an exported decision to authorize another submission.
export function OutcomeReview({rows,save}:{rows:Row[];save:(data:string,kind:string)=>Promise<void>}){
 const [note,say]=useState(""),[saving,working]=useState(false);
 const [review,change]=useState<{source:Row[];field:string;marks:State[]}>();
 const active=review?.source===rows?review:undefined;
 const field=active?.field??"";
 const keys=Object.keys(rows[0]??{}).filter(k=>rows.every(r=>r[k]?.trim())&&new Set(rows.map(r=>r[k].trim())).size===rows.length);
 const [offset,move]=useState(0);
 const start=offset<rows.length?offset:0;
 if(!rows.length||rows.length>100)return null;
 const groups=states.map(state=>({state,items:rows.filter((_,i)=>(active?.marks[i]??"unresolved")===state)}));
 return <details className="outcome-review">
  <summary>Reconcile website receipts</summary>
  <p>Compare this exact batch with the destination. Mark failures only for explicit rejections. Leave uncertain rows unresolved and never retry them automatically. Your manual decisions clear when you change data, identifiers or leave this tool.</p>
  <label>Unique receipt identifier<select aria-label="Unique receipt identifier" value={field} onChange={e=>change({source:rows,field:e.target.value,marks:[]})}>
   <option value="">Choose column</option>{keys.map(k=><option key={k}>{k}</option>)}
  </select></label>
  {field&&active&&<>
   {rows.length>20&&<div>
    <button type="button" disabled={!start} onClick={()=>move(start-20)}>Previous receipts</button>
    <span> {start+1}–{Math.min(rows.length,start+20)} of {rows.length} </span>
    <button type="button" disabled={start+20>=rows.length} onClick={()=>move(start+20)}>Next receipts</button>
   </div>}
   {rows.slice(start,start+20).map((row,index)=>{const i=index+start;return <label key={i}><bdi>{row[field]}</bdi>
    <select aria-label={"Outcome for row "+(i+1)} value={active.marks[i]??"unresolved"} onChange={e=>{
     const marks=active.marks.slice();marks[i]=e.target.value as State;change({...active,marks});
    }}>{states.map(s=><option key={s}>{s}</option>)}</select>
   </label>;})}
   <p>Each JSON file contains the original prepared rows for one outcome. An empty group saves as []. Save before leaving.</p>
   <button type="button" disabled={saving} onClick={async()=>{
    working(true);say("");
    try{
     const folder=await window.zero.project({action:"split-decisions",unresolved:groups[0].items,confirmed:groups[1].items,failed:groups[2].items});
     say(folder?"Saved all three JSON files in "+String(folder):"Export cancelled");
    }catch{say("Choose a writable destination and keep this document active.");}
    finally{working(false);}
   }}>Export all three reports</button>
   <small role="status">{note}</small>
   {groups.map(({state,items})=><button key={state} type="button" onClick={()=>void save(encodeRows(items,"json"),"json")}>Export {state} ({items.length})</button>)}
  </>}
 </details>;
}
