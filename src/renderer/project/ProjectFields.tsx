import {useState} from "react";
import {z} from "zod";
import type {ExpectedContext} from "../../shared/contracts";
import {fieldCode,type Field} from "./snippets";
const result=z.object({fields:z.array(z.object({name:z.string(),action:z.string()}))});
export type ProjectPage=ExpectedContext&{origin:string};
export function ProjectFields({page,python,empty,insert}:{page:ProjectPage;python:boolean;empty:boolean;insert:(code:string)=>boolean}){
 const [fields,list]=useState<Field[]>([]),[busy,waiting]=useState(false),[status,say]=useState(""),[column,key]=useState(""),[search,filter]=useState("");
 const visible=fields.filter(f=>(f.action+" "+f.name).toLowerCase().includes(search.toLowerCase()));
 async function find(){
  waiting(true);list([]);say("");filter("");
  const {origin,tabId,documentId}=page;
  try{
   const data=result.parse(await window.zero.scriptLibrary({action:"projectFields",origin},{tabId,documentId}));
   list(data.fields);
   say(data.fields.length?"":"No supported, unique fields. Check labels and visibility.");
  }catch{say("Scan unavailable. Focus the page, finish other actions and try again.");}
  finally{waiting(false);}
 }
 function add(field:Field){
  try{
   if(!insert(fieldCode(field,python,page.origin,empty,empty?"":column.trim()))){say("Move the cursor to a blank code line inside your page block.");return;}
   say("Inserted only. Edit the code and save before running.");
  }catch{say("Check the field name and column.");}
 }
 return <details className="project-fields">
  <summary>Insert page fields</summary>
  <div><button type="button" disabled={busy} onClick={()=>void find()}>{busy?"Scanning…":"Find fields"}</button> <small>{page.origin}</small></div>
  {fields.length>0&&<>
   <div><input aria-label="Filter page fields" placeholder="Filter fields" value={search} onChange={e=>filter(e.target.value)}/>
   {!empty&&<input aria-label="Record column" placeholder="Optional row key" value={column} maxLength={120} onChange={e=>key(e.target.value)}/>}</div>
   <small>{empty?"Insert a starter script for this site.":"Insert on a blank line with page in scope. Add a row key inside a record loop."} Replace EDIT_ME before running.</small>
   <div className="field-choices">{visible.map(f=><button type="button" key={f.action+":"+f.name} onClick={()=>add(f)}>{f.action} · {f.name}</button>)}</div>
  </>}
  <small role="status">{status}</small>
 </details>;
}
