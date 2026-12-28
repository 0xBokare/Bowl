import {useRef,useState} from "react";
import {records,prepare} from "./dataset";
import type {Rules} from "./dataset";

export function RuntimeData({bind}:{bind:(value:string)=>void}){
 const [rows,setRows]=useState<Record<string,string>[]>([]);
 const [rules,setRules]=useState<Rules>({});
 const [delimiter,separator]=useState<","|"\t"|";">(",");
 const [message,say]=useState(""),[show,reveal]=useState(false),[path,script]=useState("");
 const [busy,working]=useState(false),[excluded,exclude]=useState<number[]>([]);
 const epoch=useRef(0);
 const keys=Object.keys(rows[0]||{});
 function change(next:Rules){bind("");exclude([]);setRules(next);}
 function reset(){bind("");setRows([]);change({});say("");reveal(false);return ++epoch.current;}
 let error="",results:ReturnType<typeof prepare>=[];
 try{if(rows.length)results=prepare(rows,rules);}catch(e){error=e instanceof Error?e.message:"Invalid data";}
 const accepted=results.filter(r=>!r.issues.length&&!excluded.includes(r.index)).map(r=>r.output);
 const data=JSON.stringify(accepted);
 const field=(key:"unique"|"required"|"email"|"sort"|"field"|"numeric",label:string)=>
  <label>{label}<select value={rules[key]||""} onChange={e=>change({...rules,[key]:e.target.value})}>
   <option value="">None</option>{keys.map(k=><option key={k}>{k}</option>)}</select></label>;
 async function processRows(){
  const id=epoch.current;
  working(true);say("");bind("");
  try{
   const result=await window.zero.project({action:"process",path,rows:accepted});
   if(id!==epoch.current)return;
   const next=records(JSON.stringify(result),true);
   reset();setRows(next);say("Processed. Review the new records before binding.");
  }catch{say("Processing failed or declined. Check the trusted project, saved script and JSON result.");}
  finally{working(false);}
 }
 return <details className="runtime-data">
  <summary>Data · import and prepare records</summary>
  <p>Public test data only. Up to 20 records, 10 columns and 16 KiB. Runtime values are temporary.</p>
  <fieldset disabled={busy}>
   <label>CSV delimiter<select value={delimiter} onChange={e=>{separator(e.target.value as typeof delimiter);reset();}}>
    <option value=",">Comma</option><option value=";">Semicolon</option><option value={"\t"}>Tab</option>
   </select></label>
   <input type="file" aria-label="Local CSV or JSON" accept=".csv,.tsv,.json" onChange={async e=>{
    const f=e.target.files?.[0];e.target.value="";const id=reset();if(!f)return;
    try{
     if(f.size>16384||!/[.](csv|tsv|json)$/i.test(f.name))throw Error("Select CSV, TSV or JSON up to 16 KiB");
     const next=records(new TextDecoder("utf-8",{fatal:true}).decode(await f.arrayBuffer()),/\.json$/i.test(f.name),/\.tsv$/i.test(f.name)?"\t":delimiter);
     if(epoch.current===id)setRows(next);
    }catch{if(epoch.current===id)say("Invalid UTF-8 file, shape, size or field name.");}
   }}/>
   {!!rows.length&&<>
    <p>{rows.length} records · {keys.join(", ")}</p>
    {field("required","Required")}{field("email","Check email")}{field("unique","Duplicate key")}
    {field("numeric","Minimum field")}
    {rules.numeric&&<input type="number" aria-label="Minimum value" value={rules.minimum??"0"} onChange={e=>change({...rules,minimum:e.target.value})}/>}
    {field("sort","Sort ascending")}{field("field","Map field")}
    {rules.field&&<>
     <input aria-label="Output field" maxLength={40} placeholder="Output field" value={rules.rename||""} onChange={e=>change({...rules,rename:e.target.value})}/>
     <select aria-label="Transform" value={rules.change||"trim"} onChange={e=>change({...rules,change:e.target.value as Rules["change"]})}>
      {["trim","upper","lower","percentage","replace","date"].map(t=><option key={t}>{t}</option>)}
     </select>
     {rules.change==="percentage"&&<input aria-label="Maximum marks" type="number" onChange={e=>change({...rules,maximum:e.target.value})}/>}
     {rules.change==="replace"&&<><input aria-label="Find literal" maxLength={80} onChange={e=>change({...rules,find:e.target.value})}/><input aria-label="Replace with" maxLength={80} onChange={e=>change({...rules,replacement:e.target.value})}/></>}
    </>}
    <input aria-label="Filter records" placeholder="Filter records" maxLength={100} value={rules.search||""} onChange={e=>change({...rules,search:e.target.value})}/>
    <button type="button" onClick={()=>reveal(!show)}>{show?"Mask preview":"Show values"}</button>
    <div style={{maxHeight:180,overflow:"auto"}}>
     {results.map(r=><label key={r.index}><input type="checkbox" disabled={!!r.issues.length} checked={!r.issues.length&&!excluded.includes(r.index)} onChange={e=>{bind("");exclude(e.target.checked?excluded.filter(n=>n!==r.index):[...excluded,r.index]);}}/>
      Row {r.index} · {r.issues.join(", ")||"Valid"} {show&&<code>{JSON.stringify(r.output)}</code>}</label>)}
    </div>
    <p role="alert">{error}</p>
    <details><summary>Process with a local script</summary>
     <p>Open and trust a Project first. Sends selected rows as JSON to a saved script. Review each run.</p>
     <input aria-label="Project script" placeholder="process.py or process.mjs" value={path} onChange={e=>script(e.target.value)}/>
     <button type="button" disabled={!path||!accepted.length} onClick={()=>void processRows()}>Process selected rows</button>
    </details>
    <button type="button" disabled={!accepted.length||data.length>512} onClick={()=>{reset();bind(data);say("Bound to masked input");}}>Use {accepted.length} rows · {data.length} / 512 characters</button>
    <button type="button" onClick={reset}>Clear rows</button>
   </>}
  </fieldset>
  <p role="status">{busy?"Processing…":message}</p>
 </details>;
}
