import {OutcomeReview} from "./OutcomeReview";
import {useEffect,useMemo,useRef,useState} from "react";
import {parseDataJSON,calculations,comparisons,encodeRows,readTextRows,records,transform,type Recipe} from "./dataset";

type Row=Record<string,string>;
type Source={name:string;rows:Row[]};
const empty:Recipe={version:1};
export function DataTable({apply,scope}:{scope?:{tabId:number;documentId:string};apply?:(rows:Row[])=>void}){
 const [append,adding]=useState(false);
 const [sources,load]=useState<Source[]>([]),[plan,set]=useState<Recipe>(empty);
 const [past,back]=useState<Recipe[]>([]),[future,forward]=useState<Recipe[]>([]);
 const [error,say]=useState(""),[view,tab]=useState("output"),[offset,page]=useState(0);
 const [show,reveal]=useState(false),[format,choose]=useState("csv"),[busy,working]=useState(false);
 const [op,operation]=useState("sum"),[as,name]=useState(""),[fields,pick]=useState<string[]>([]);
 const [constant,arg]=useState(""),[digits,round]=useState(2),[yes,y]=useState("Pass"),[no,n]=useState("Fail");
 const [field,column]=useState(""),[predicate,test]=useState("ge"),[value,enter]=useState(""),[high,upper]=useState("");
 const mounted=useRef<HTMLDetailsElement>(null);
 // Exactly one in-memory draft. Never persist data on disk or restore it to a
 // different tab/document, private tab or background workspace.
 const [ready,restored]=useState(!scope);
 useEffect(()=>{
   if(!scope)return;
   let live=true;
   void window.zero.project({action:"data-draft",...scope}).then(raw=>{
     if(!live||!raw)return;
     const saved=parseDataJSON(String(raw));
     if(!Array.isArray(saved.sources)||!saved.sources.length||saved.sources.length>4)throw Error();
     const next=saved.sources.map((s:Source)=>({name:String(s.name),rows:records(JSON.stringify(s.rows),true,",",true)}));
     load(next);
     try{transform(next.map((s:Source)=>s.rows),saved.plan);set(saved.plan);}
     catch{say("Sources restored. Load a valid preparation plan.");}
     if(mounted.current)mounted.current.open=true;
   }).catch(()=>{if(live)say("No draft available in this context.");}).finally(()=>{if(live)restored(true);});
   return ()=>{live=false;};
 },[scope?.tabId,scope?.documentId]);
 useEffect(()=>{
   if(!scope||!ready)return;
   const data=sources.length?JSON.stringify({sources,plan}):"";
   void window.zero.project({action:"data-draft",...scope,data}).catch(()=>say("Draft cannot follow this move. Save the plan and retain the source files."));
 },[scope?.tabId,scope?.documentId,ready,sources,plan]);
 const all=Array.from(new Set(sources.flatMap(s=>Object.keys(s.rows[0]))));
 const names=[...all,...(plan.calculate??[]).map(c=>c.as)];
 const selected=plan.columns??names;
 function update(next:Recipe){apply?.([]);say("");set(next);page(0);tab("output");}
 function edit(next:Partial<Recipe>){back([...past.slice(-24),plan]);forward([]);update({...plan,...next});}
 const preview=useMemo(()=>{
  if(!sources.length)return {};
  try{return {result:transform(sources.map(s=>s.rows),plan)};}
  catch(e){return {message:(e as Error).message};}
 },[plan,sources]);
 const result=preview.result;
 const rows:Row[]=view==="output"?result?.rows??[]:view==="rejected"?
  (result?.rejected??[]).map(r=>({source:String(r.source),row:String(r.row),reason:r.reason})):
  view==="groups"?(result?.groups??[]).map(([group,count])=>({group,count:String(count)})):sources[Number(view)]?.rows??[];
 const keys=Object.keys(rows[0]??{});
 const options=names.map(k=><option key={k}>{k}</option>);
 const condition={field,op:predicate,value,high};
 async function save(data:string,kind:string){
  working(true);
  try{const ok=await window.zero.project({action:"export-data",format:kind,data});say(ok?"Saved a new file":"Export cancelled");}
  catch{say("Choose a new writable filename with the selected extension. Check free space and the 4 MiB limit.");}
  finally{working(false);}
 }
 return <details ref={mounted} className="dataset-grid">
  <summary>Join, calculate and export</summary>
  <fieldset disabled={busy||!ready}>
   {!!sources.length&&<label><input type="checkbox" checked={append} onChange={e=>adding(e.target.checked)}/>Append files instead of replacing sources</label>}
   <label>Sources in join order (1–4)
    <input aria-label="Join sources" type="file" multiple accept=".csv,.tsv,.json,.jsonl,.txt,.xlsx" onChange={async e=>{
     const files=Array.from(e.target.files??[]);e.target.value="";if(!files.length)return;
     working(true);apply?.([]);reveal(false);
     try{
      if(files.length+(append?sources.length:0)>4)throw Error("Choose up to four sources");
      const next:Source[]=[];
      for(const f of files){
       if(f.size>2097152)throw Error("Each source must be at most 2 MiB");
       const bytes=new Uint8Array(await f.arrayBuffer());
       const rows=/\.xlsx$/i.test(f.name)?records(String(await window.zero.project({action:"workbook",bytes})),true,",",true):readTextRows(new TextDecoder("utf8",{fatal:true}).decode(bytes),f.name);
       next.push({name:f.name,rows});
      }
      if(mounted.current){update(empty);back([]);forward([]);load(append?[...sources,...next]:next);column("");pick([]);adding(false);}
     }catch{say("Selection unchanged. Check 1–4 sources, supported formats, file sizes, headers and plain string records.");}
     finally{working(false);}
    }}/>
   </label>
   {!!sources.length&&<>
    <label>Join key<select value={plan.key??""} onChange={e=>edit({key:e.target.value||undefined,join:undefined})}><option value="">None</option>
     {all.filter(k=>sources.every(s=>Object.hasOwn(s.rows[0],k))).map(k=><option key={k}>{k}</option>)}</select></label>
    {sources.length>1&&plan.key&&<label>Join<select value={plan.join??"inner"} onChange={e=>edit({join:e.target.value as "inner"|"left"})}><option value="inner">Matched only</option><option value="left">Keep primary rows · blank missing fields</option></select></label>}
    {sources.map((s,i)=><div key={i}>{i+1}. {s.name} · {s.rows.length} rows
      <button type="button" disabled={!i} onClick={()=>{const next=sources.slice();[next[i-1],next[i]]=[next[i],next[i-1]];load(next);update(plan);}}>Move up</button>
      <button type="button" onClick={()=>{load(sources.filter((_,n)=>n!==i));update(empty);back([]);forward([]);column("");pick([]);}}>Remove and reset plan</button></div>)}
    <label>Load plan<input type="file" accept=".json" aria-label="Load data plan" onChange={async e=>{
     const file=e.target.files?.[0];e.target.value="";if(!file)return;
     working(true);apply?.([]);
     try{if(file.size>16384)throw Error();const next=parseDataJSON(await file.text());if(!mounted.current)return;transform(sources.map(s=>s.rows),next);
      back([...past.slice(-24),plan]);forward([]);update(next);pick([]);column("");
     }catch{say("Invalid plan. Previous plan retained. Check for duplicate keys, columns and operations.");}finally{working(false);}
    }}/></label>
    <button type="button" disabled={!past.length} onClick={()=>{forward([plan,...future]);update(past[past.length-1]);back(past.slice(0,-1));}}>Undo changes</button>
    <button type="button" disabled={!future.length} onClick={()=>{back([...past,plan]);update(future[0]);forward(future.slice(1));}}>Redo changes</button>
    <button type="button" onClick={()=>{back([...past.slice(-24),plan]);forward([]);update(empty);}}>Reset plan</button>
    <button type="button" onClick={()=>{load([]);update(empty);back([]);forward([]);reveal(false);}}>Clear sources</button>
    <details><summary>Filters and conditions</summary>
     <select aria-label="Filter column" value={field} onChange={e=>column(e.target.value)}><option value="">Column</option>{options}</select>
     <select aria-label="Comparison" value={predicate} onChange={e=>test(e.target.value)}>{comparisons.map(k=><option key={k}>{k}</option>)}</select>
     <input aria-label="Compare with" placeholder="Value" maxLength={200} value={value} onChange={e=>enter(e.target.value)}/>
     {predicate==="between"&&<input aria-label="Upper bound" value={high} onChange={e=>upper(e.target.value)}/>}
     <select aria-label="Combine filters" value={plan.match??"all"} onChange={e=>edit({match:e.target.value as "all"|"any"})}><option value="all">AND</option><option value="any">OR</option></select>
     <button type="button" disabled={!field} onClick={()=>edit({filters:[...plan.filters??[],condition]})}>Add filter</button>
     <button type="button" disabled={!plan.filters?.length} onClick={()=>edit({groups:[...plan.groups??[],{match:plan.match??"all",filters:plan.filters!}],filters:[]})}>Group current filters</button>
     {plan.groups?.map((g,i)=><button type="button" key={i} onClick={()=>edit({groups:plan.groups?.filter((_,j)=>i!==j)})}>Remove ({g.filters.map(f=>f.field+" "+f.op+" "+(f.value??"")).join(g.match==="all"?" AND ":" OR ")})</button>)}
     {plan.filters?.map((p,i)=><button key={i} type="button" onClick={()=>edit({filters:plan.filters?.filter((_,j)=>i!==j)})}>Remove {p.field} {p.op} {p.value} {p.high}</button>)}
    </details>
    <details><summary>Calculated columns</summary>
     <select aria-label="Calculation" value={op} onChange={e=>{operation(e.target.value);arg("");pick([]);}}>{calculations.map(k=><option key={k}>{k}</option>)}</select>
     {op==="if"?<p>Uses the condition above · {field} {predicate} {value}</p>:names.map(k=><label key={k}><input type="checkbox" checked={fields.includes(k)} onChange={()=>pick(fields.includes(k)?fields.filter(f=>f!==k):[...fields,k])}/>{k}</label>)}
     {!["round","abs","trim","upper","lower","count","if"].includes(op)&&<input aria-label="Constant or separator" placeholder="Constant or separator" maxLength={200} value={constant} onChange={e=>arg(e.target.value)}/>}
     {["replace","if"].includes(op)&&<input aria-label="True or replacement" value={yes} onChange={e=>y(e.target.value)}/>}
     {op==="if"&&<input aria-label="False value" value={no} onChange={e=>n(e.target.value)}/>}
     <label>Decimals<input type="number" min={0} max={6} value={digits} onChange={e=>round(+e.target.value)}/></label>
     <input aria-label="New column" placeholder="New column" maxLength={40} value={as} onChange={e=>name(e.target.value)}/>
     <p>{as} = {op}({fields.join(", ")} {constant})</p>
     <button type="button" disabled={!as||(op==="if"?!field:!fields.length)} onClick={()=>{
       edit({calculate:[...plan.calculate??[],{as,op,fields:op==="if"?[field]:fields,constant,digits,...op==="if"?{when:condition,yes,no}:op==="replace"?{yes}:{}}]});
       name("");pick([]);arg("");
     }}>Add column</button>
     {plan.calculate?.map(c=><p key={c.as}>{c.as} = {c.op}({c.fields.join(", ")} {c.constant})</p>)}
    </details>
    <details><summary>Columns, sort and grouping</summary>
     {names.map(k=><label key={k}><input type="checkbox" checked={selected.includes(k)} onChange={()=>edit({columns:selected.includes(k)?selected.filter(f=>f!==k):[...selected,k]})}/>{k}</label>)}
     {(["start","limit","stride"] as const).map(k=><label key={k}>{k}<input type="number" min={1} max={10000} value={plan[k]??""} onChange={e=>edit({[k]:e.target.value?Number(e.target.value):undefined})}/></label>)}
     <p>Output order · {selected.join(", ")}</p>
     {(["sort","unique","group"] as const).map(k=><label key={k}>{k}<select value={plan[k]??""} onChange={e=>edit({[k]:e.target.value||undefined})}><option value="">None</option>{options}</select></label>)}
     <label><input type="checkbox" checked={!!plan.descending} onChange={()=>edit({descending:!plan.descending})}/>Descending</label>
    </details>
    {result&&<p>Primary · {sources[0].rows.length} in · {result.rows.length} selected · {result.rejected.filter(r=>r.source===1).length} rejected</p>}
    <p role="alert">{preview.message}</p>
    <div>{["output","rejected","groups",...sources.map((_,i)=>String(i))].map(k=><button type="button" aria-pressed={view===k} key={k} onClick={()=>{tab(k);page(0);}}>{sources[Number(k)]?.name??k}</button>)}</div>
    <p>{result?.rows.length??0} accepted · {result?.rejected.length??0} rejected · {rows.length} in view</p>
    <button type="button" onClick={()=>reveal(!show)}>{show?"Hide table":"Preview values"}</button>
    {show&&<div style={{overflow:"auto",maxHeight:260}}><table style={{whiteSpace:"nowrap",width:"max-content"}}><thead><tr><th>#</th>{keys.map(k=><th key={k} style={{padding:"3px 8px"}}>{k}</th>)}</tr></thead>
     <tbody>{rows.slice(offset,offset+50).map((r,i)=><tr key={i}><th>{offset+i+1}</th>{keys.map(k=><td key={k} style={{padding:"3px 8px",whiteSpace:"nowrap"}}>{r[k]||"∅"}</td>)}</tr>)}</tbody></table></div>}
    <button type="button" disabled={!offset} onClick={()=>page(offset-50)}>Previous 50</button>
    <button type="button" disabled={offset+50>=rows.length} onClick={()=>page(offset+50)}>Next 50</button>
    <select aria-label="Export format" value={format} onChange={e=>choose(e.target.value)}>{["csv","tsv","json","jsonl","txt","xlsx"].map(k=><option key={k}>{k}</option>)}</select>
    <button type="button" disabled={!rows.length} onClick={()=>{try{void save(encodeRows(rows,format==="xlsx"?"json":format),format);}catch{say("TXT requires one column");}}}>Export view</button>
    <button type="button" disabled={!result} onClick={()=>void save(JSON.stringify(plan),"json")}>Save plan</button>
    {result&&<OutcomeReview rows={result.rows} save={save}/>}
    {apply&&<button type="button" disabled={!result?.rows.length} onClick={()=>{apply(result!.rows);say("Output copied to batch selection. Review before binding.");}}>Use prepared output</button>}
   </>}
  </fieldset><p role="status">{busy?"Working…":error}</p>
 </details>;
}
