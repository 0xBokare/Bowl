import {ColumnMapping} from "./ColumnMapping";
import type {ExpectedContext} from "../../shared/contracts";
import type {Plan} from "./studio";
import {DataTable} from "./DataTable";
import {useEffect,useMemo,useRef,useState} from "react";
import {records,prepare,readTextRows,readWindow,indexFile,indexedRows,type FileIndex} from "./dataset";
import type {Rules} from "./dataset";

export function RuntimeData({bind,context,origin,create}:{context:ExpectedContext;origin:string;create:(plan:Plan)=>void;bind:(value:string)=>void}){
 const [rows,setRows]=useState<Record<string,string>[]>([]);
 const [rules,setRules]=useState<Rules>({});
 const [delimiter,separator]=useState<","|"\t"|";">(",");
 const [message,say]=useState(""),[show,reveal]=useState(false),[path,script]=useState("");
 const [busy,working]=useState(false),[excluded,exclude]=useState<number[]>([]);
 const [disk,setDisk]=useState({unique:"",sort:"",search:"",descending:false});
 const [partitioning,setPartitioning]=useState(false);
 async function partition(){
  working(true);setPartitioning(true);say("");unbind();
  try{
   const result=await window.zero.project({action:"partition",...disk,delimiter}) as false|{folder:string;total:number;kept:number;excluded:number;parts:number};
   say(result?`Prepared ${result.kept} of ${result.total} records. Excluded ${result.excluded} blank or duplicate keys. Open the ${result.parts} JSONL parts from ${result.folder} below.`:"Preparation cancelled.");
  }catch{say("Stopped. Check column names, file format, free space and Python 3. Keep Workflows open on this document.");}
  finally{working(false);setPartitioning(false);}
 }
 const [size,resize]=useState(20);
 const [offset,page]=useState(0);
 const [sourceStart,viewSource]=useState(0);
 const [processed,setProcessed]=useState<typeof rows>();
 const [editing,edit]=useState<number|null>(null);
 const [draft,revise]=useState<Record<string,string>>({});
 type Cursor=Awaited<ReturnType<typeof readWindow>>["next"];
 const [stream,setStream]=useState<{file:File;next:Cursor}>();
 async function loadWindow(file:File,id:number,cursor?:Cursor){
  working(true);
  try{
   const {rows,next}=await readWindow(file,file.name,delimiter,cursor);
   if(epoch.current!==id)return;
   reset();setRows(rows);setStream({file,next});
  }catch{if(epoch.current===id)say("Stopped at record "+((cursor?.count||0)+1)+". Check the next window, UTF-8, uniform headers and record lengths.");}
  finally{working(false);}
 }
 const [index,indexed]=useState<FileIndex>(),[start,move]=useState(0);
 const [full,configure]=useState({unique:"",sort:"",search:"",descending:false});
 const scan=useRef<AbortController|null>(null);
 useEffect(()=>()=>{epoch.current++;scan.current?.abort();},[]);
 async function globalPage(position:number,build=false){
  if(!stream||busy)return;
  const id=epoch.current,controller=new AbortController();
  scan.current=controller;working(true);unbind();
  try{
   const result=build?await indexFile(stream.file,stream.file.name,delimiter,full,controller.signal):index;
   if(!result)throw Error("Index unavailable");
   const output=await indexedRows(stream.file,stream.file.name,delimiter,result,position);
   if(epoch.current!==id||controller.signal.aborted)return;
   edit(null);revise({});change({});setRows(output);indexed(result);move(position);reveal(false);
  }catch(e){if(epoch.current===id)say(controller.signal.aborted?"Scan cancelled":e instanceof Error?e.message:"Check source file");}
  finally{scan.current=null;working(false);}
 }
 function correct(){
  if(editing===null)return;
  const updated=rows.map((row,i)=>i===editing?draft:row);
  try{
   records(JSON.stringify(updated),true,",",true);
   setRows(updated);edit(null);revise({});unbind();
   say("Row updated in memory. Keep the original IDs, order and batch size to resume a saved workflow.");
  }catch{say("Check public values, column lengths and file size.");}
 }
 const [mappingEpoch,invalidateMapping]=useState(0);
 function unbind(){invalidateMapping(v=>v+1);setProcessed(undefined);bind("");say("");}
 const epoch=useRef(0);
 const keys=Object.keys(rows[0]||{});
 function change(next:Rules){viewSource(0);page(0);unbind();exclude([]);setRules(next);}
 function reset(){indexed(undefined);configure({unique:"",sort:"",search:"",descending:false});setStream(undefined);edit(null);revise({});setRows([]);change({});say("");reveal(false);return ++epoch.current;}
 const {error,results}=useMemo(()=>{
  try{return {error:"",results:rows.length?prepare(rows,rules,true):[]};}
  catch(e){return {error:e instanceof Error?e.message:"Invalid data",results:[]};}
 },[rows,rules]);
 const omitted=new Set(excluded);
 const valid=results.filter(r=>!r.issues.length&&!omitted.has(r.index)).map(r=>r.output);
 const batch=valid.slice(offset,offset+size);
 const accepted=processed??batch;
 const data=JSON.stringify(accepted);
 const field=(key:"unique"|"required"|"email"|"sort"|"field"|"numeric",label:string)=>
  <label>{label}<select value={rules[key]||""} onChange={e=>{
   const next={...rules,[key]:e.target.value};
   if(key==="field"){delete next.rename;delete next.change;delete next.maximum;delete next.find;delete next.replacement;}
   change(next);
  }}>
   <option value="">None</option>{keys.map(k=><option key={k}>{k}</option>)}</select></label>;
 async function processRows(){
  const id=epoch.current;
  working(true);unbind();
  try{
   const result=await window.zero.project({action:"process",path,rows:batch});
   if(id!==epoch.current)return;
   const next=records(JSON.stringify(result),true,",",true);
   setProcessed(next);reveal(false);say("Processed this batch. Review the output before binding.");
  }catch{say("Processing failed or declined. Check the trusted project, saved script and JSON result.");}
  finally{working(false);}
 }
 return <details className="runtime-data">
  <summary>Data · import and prepare records</summary>
  <p>Public test data only. Up to 20 columns. CSV, TSV, JSONL and TXT over 2 MiB load in windows up to 1,000 records from files up to 256 MiB. One visible XLSX sheet, plain values only. Select up to 100 rows with a receipt key. Local row processing accepts 20 at once. Runtime values are temporary.</p>
  <fieldset disabled={busy}>
   <label>CSV delimiter<select value={delimiter} onChange={e=>{separator(e.target.value as typeof delimiter);reset();}}>
    <option value=",">Comma</option><option value=";">Semicolon</option><option value={"\t"}>Tab</option>
   </select></label>
   <details><summary>Prepare larger files on disk</summary>
    <p>Uses Python 3 and temporary disk space in your chosen folder. Enter optional column names before choosing a file. Open the prepared parts one at a time.</p>
    <label>Unique column<input value={disk.unique} maxLength={40} onChange={e=>setDisk({...disk,unique:e.target.value})}/></label>
    <label>Sort column<input value={disk.sort} maxLength={40} onChange={e=>setDisk({...disk,sort:e.target.value})}/></label>
    <label>Contains<input value={disk.search} maxLength={200} onChange={e=>setDisk({...disk,search:e.target.value})}/></label>
    <label><input type="checkbox" checked={disk.descending} onChange={e=>setDisk({...disk,descending:e.target.checked})}/>Descending</label>
    <button type="button" onClick={()=>void partition()}>Choose file and prepare parts</button>
   </details>
   <input type="file" aria-label="Local CSV or JSON" accept=".csv,.tsv,.json,.jsonl,.txt,.xlsx" onChange={async e=>{
    const f=e.target.files?.[0];e.target.value="";const id=reset();if(!f)return;
    try{
     if(f.size>2097152&&f.size<=268435456&&/[.](csv|tsv|jsonl|txt)$/i.test(f.name))return void loadWindow(f,id);
     if(f.size>2097152||!/[.](csv|tsv|json|jsonl|txt|xlsx)$/i.test(f.name))throw Error("Select CSV, TSV, XLSX or JSON up to 2 MiB");
     const bytes=new Uint8Array(await f.arrayBuffer());
     const next=/\.xlsx$/i.test(f.name)?records(String(await window.zero.project({action:"workbook",bytes})),true,",",true):readTextRows(new TextDecoder("utf-8",{fatal:true}).decode(bytes),f.name,delimiter);
     if(epoch.current===id)setRows(next);
    }catch{if(epoch.current===id)say("Check size, public headers and UTF-8 text. For XLSX use Python 3 and one visible sheet without formulas.");}
   }}/>
   <DataTable apply={next=>{reset();setRows(next);}}/>
   {!!rows.length&&<>
    {stream&&<details><summary>Whole-file search, duplicate check and sort</summary>
     <p>Scan the original file before binding. Excludes all occurrences of repeated or blank keys, including matches outside the filter. Natural text order. Rebuilding clears local edits and rules.</p>
     {(["unique","sort"] as const).map(k=><label key={k}>{k==="unique"?"Unique across file":"Sort across file"}<select value={full[k]} onChange={e=>configure({...full,[k]:e.target.value})}><option value="">None</option>{keys.map(key=><option key={key}>{key}</option>)}</select></label>)}
     <label>Contains<input value={full.search} maxLength={200} onChange={e=>configure({...full,search:e.target.value})}/></label>
     <label><input type="checkbox" checked={full.descending} onChange={e=>configure({...full,descending:e.target.checked})}/>Descending</label>
     <button type="button" disabled={editing!==null} onClick={()=>void globalPage(0,true)}>Scan whole file</button>
    </details>}
    {index&&<div>{index.count} matches from {index.total} rows · {index.excluded} duplicate or missing keys · results {start+1}–{start+rows.length}. Page changes discard local edits and rules.
     <button type="button" disabled={!start||editing!==null} onClick={()=>void globalPage(start-1000)}>Previous results</button>
     <button type="button" disabled={start+rows.length>=index.count||editing!==null} onClick={()=>void globalPage(start+1000)}>Next results</button>
    </div>}
    {stream&&!index&&<div>Source records {stream.next.count-rows.length+1}–{stream.next.count}. Sorting, duplicate checks and edits apply to this window only. Finish it before moving on. Loading the next window clears edits, rules and bound inputs.
     {stream.next.byte<stream.file.size?<button type="button" disabled={editing!==null} onClick={()=>void loadWindow(stream.file,epoch.current,stream.next)}>Load next window</button>:" End of file."}
    </div>}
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
     {rules.change==="percentage"&&<input aria-label="Maximum marks" value={rules.maximum||""} type="number" onChange={e=>change({...rules,maximum:e.target.value})}/>}
     {rules.change==="replace"&&<><input aria-label="Find literal" value={rules.find||""} maxLength={80} onChange={e=>change({...rules,find:e.target.value})}/><input aria-label="Replace with" value={rules.replacement||""} maxLength={80} onChange={e=>change({...rules,replacement:e.target.value})}/></>}
    </>}
    <input aria-label="Filter records" placeholder="Filter records" maxLength={100} value={rules.search||""} onChange={e=>change({...rules,search:e.target.value})}/>
    <button type="button" onClick={()=>{edit(null);revise({});reveal(!show);}}>{show?"Mask preview":"Show values"}</button>
    <div style={{maxHeight:180,overflow:"auto"}}>
     {results.slice(sourceStart,sourceStart+100).map(r=><div key={r.index}><label><input type="checkbox" disabled={!!r.issues.length} checked={!r.issues.length&&!omitted.has(r.index)} onChange={e=>{page(0);unbind();exclude(e.target.checked?excluded.filter(n=>n!==r.index):[...excluded,r.index]);}}/>
      Row {r.index} · {r.issues.join(", ")||"Valid"} {show&&<code>{JSON.stringify(r.output)}</code>}</label>
      {show&&<button type="button" onClick={()=>{edit(r.index-1);revise({...rows[r.index-1]});}}>Edit row {r.index}</button>}</div>)}
    </div>
    {show&&editing!==null&&<fieldset><legend>Source row {editing+1}</legend>
      {keys.map(k=><label key={k}>{k}<input maxLength={200} value={draft[k]??""} onChange={e=>revise({...draft,[k]:e.target.value})}/></label>)}
      <button type="button" onClick={correct}>Apply correction</button>
      <button type="button" onClick={()=>{edit(null);revise({});}}>Discard correction</button>
    </fieldset>}
    {results.length>100&&<div>
     <button type="button" disabled={!sourceStart} onClick={()=>viewSource(sourceStart-100)}>Previous rows</button>
     <span> Rows {sourceStart+1}–{Math.min(results.length,sourceStart+100)} of {results.length} </span>
     <button type="button" disabled={sourceStart+100>=results.length} onClick={()=>viewSource(sourceStart+100)}>Next rows</button>
    </div>}
    <label>Batch size<input type="number" aria-label="Batch size" min={1} max={100} value={size} onChange={e=>{unbind();page(0);resize(Math.max(1,Math.min(100,Math.trunc(Number(e.target.value))||1)));}}/></label>
    {show&&<pre>{data}</pre>}
    <p>{valid.length} valid · {valid.length?offset+1:0}–{offset+batch.length} selected</p>
    {processed&&<p>Processed output · {processed.length} rows <button type="button" onClick={unbind}>Restore batch</button></p>}
    <button type="button" disabled={!offset} onClick={()=>{unbind();page(offset-size);}}>Previous batch</button>
    <button type="button" disabled={offset+size>=valid.length} onClick={()=>{unbind();page(offset+size);}}>Next batch</button>
    <p role="alert">{error}</p>
    <details><summary>Process with a local script</summary>
     <p>Open and trust a Project first. Sends selected rows as JSON to a saved script. Review each run.</p>
     <input aria-label="Project script" placeholder="process.py or process.mjs" value={path} onChange={e=>{unbind();script(e.target.value);}}/>
     <button type="button" disabled={!path||batch.length>20||!batch.length||!!processed} onClick={()=>void processRows()}>Process selected rows</button>
    </details>
    <ColumnMapping key={mappingEpoch} rows={accepted} context={context} origin={origin} create={create}/>
    <button type="button" disabled={!accepted.length||data.length>32768} onClick={()=>{bind(data);reveal(false);say("Bound to masked input");}}>Use {accepted.length} rows · {data.length} / 32768 characters</button>
    <button type="button" onClick={reset}>Clear rows</button>
   </>}
  </fieldset>
  {partitioning&&<button type="button" onClick={()=>void window.zero.project({action:"partition-stop"}).catch(()=>say("Check the active workspace."))}>Stop preparation</button>}
  {busy&&scan.current&&<button type="button" onClick={()=>scan.current?.abort()}>Cancel scan</button>}
  <p role="status">{busy?"Processing…":message}</p>
 </details>;
}
