import {useState} from 'react';
type Slice={text:string;revision:string;offset:number;next:number;size:number};
export type PageDraft={id:string;file:string;part:Slice;text:string;target:string};

export function AttachmentPreview({id,file,close,begin,editing}:{id:string;file:string;close:()=>void;begin:(draft:PageDraft)=>void;editing:boolean}){
 const [part,show]=useState<Slice>(),[busy,setBusy]=useState(false),[message,status]=useState('');
 const [history,setHistory]=useState<number[]>([]);
 async function read(offset:number,previous:number[]){
  setBusy(true);status('');
  try{
   const result=await window.zero.project({action:'preview',id,path:file,offset,revision:part?.revision});
   show(result as Slice);setHistory(previous);
  }catch(e){show(undefined);setHistory([]);status(String(e));}
  finally{setBusy(false);}
 }
 return <div className="attachment-preview">
  <strong>UTF-8 preview · {file}</strong>
  <div>
   <button disabled={busy} onClick={()=>void read(0,[])}>{part?'First page':'Read first page'}</button>
   <button disabled={busy||!history.length} onClick={()=>void read(history.at(-1)!,history.slice(0,-1))}>Previous</button>
   <button disabled={busy||!part||part.next>=part.size} onClick={()=>part&&void read(part.next,[...history.slice(-63),part.offset])}>Next</button>
   <button disabled={busy} onClick={close}>Close preview</button>
  </div>
  {part&&<><span>Bytes {part.size?part.offset+1:0}–{part.next} of {part.size} · Original protected</span>
   <pre key={part.offset} tabIndex={0}>{part.text}</pre>
   {part.size<=8388608?<button disabled={busy||editing} onClick={()=>begin({id,file,part,text:part.text,target:''})}>Edit page as copy</button>:<small>Use a script for edits over 8 MiB.</small>}</>}
  <span role="status">{busy?'Reading…':message}</span>
 </div>;
}

// Owned by the project, independent of the currently open script or attachment list.
export function PageEditor({draft,update,saved}:{draft:PageDraft;update:(draft?:PageDraft)=>void;saved:()=>void}){
 const {id,file,part,text,target}=draft;
 const [busy,wait]=useState(false),[message,tell]=useState(''),[confirm,ask]=useState(false);
 async function save(){
  wait(true);tell('');
  try{
   const content=part.text.includes('\r\n')?text.replace(/\r?\n/g,'\r\n'):text;
   await window.zero.project({action:'edit-copy',id,path:file,to:target,text:content,offset:part.offset,revision:part.revision});
   saved();
  }catch(e){tell(String(e));}
  finally{wait(false);}
 }
 return <details open className="attachment-preview" style={{maxHeight:'45vh',overflow:'auto'}}>
  <summary>Unsaved page · {file} · byte {part.offset}</summary>
  <textarea autoFocus aria-label="Page text" rows={6} style={{width:'100%'}} value={text} onChange={e=>{ask(false);update({...draft,text:e.target.value});}} disabled={busy} spellCheck={false}/>
  <label>New project path<input value={target} disabled={busy} onChange={e=>{ask(false);update({...draft,target:e.target.value});}}/></label>
  <small>Replaces this page in a new copy. The original stays attached. Edited pages use one line ending style.</small>
  <button disabled={busy||!target||target===file} onClick={()=>void save()}>Save full copy</button>
  <button disabled={busy} onClick={()=>confirm?update():ask(true)}>{confirm?'Confirm discard':'Discard page edit'}</button>
  <span role="status">{busy?'Saving…':message}</span>
 </details>;
}
