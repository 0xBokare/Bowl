import {useState} from 'react';
type Slice={text:string;revision:string;offset:number;next:number;size:number};

export function AttachmentPreview({id,file,close,saved}:{id:string;file:string;close:()=>void;saved:()=>void}){
 const [part,show]=useState<Slice>(),[busy,setBusy]=useState(false),[message,status]=useState('');
 const [edit,change]=useState<string>(),[target,choose]=useState('');
 const locked=busy||edit!==undefined;
 async function save(){
  if(!part||edit===undefined)return;
  setBusy(true);status('');
  try{
   const text=part.text.includes('\r\n')?edit.replace(/\r?\n/g,'\r\n'):edit;
   await window.zero.project({action:'edit-copy',id,path:file,to:target,text,offset:part.offset,revision:part.revision});
   change(undefined);status('Saved '+target+'. The original remains attached.');choose('');saved();
  }catch(e){status(String(e));}
  finally{setBusy(false);}
 }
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
   <button disabled={locked} onClick={()=>void read(0,[])}>{part?'First page':'Read first page'}</button>
   <button disabled={locked||!history.length} onClick={()=>void read(history.at(-1)!,history.slice(0,-1))}>Previous</button>
   <button disabled={locked||!part||part.next>=part.size} onClick={()=>part&&void read(part.next,[...history.slice(-63),part.offset])}>Next</button>
   <button disabled={locked} onClick={close}>Close preview</button>
  </div>
  {part&&<><span>Bytes {part.size?part.offset+1:0}–{part.next} of {part.size} · Original protected</span>
   {edit===undefined?<><pre key={part.offset} tabIndex={0}>{part.text}</pre>
    {part.size<=8388608?<button disabled={busy} onClick={()=>change(part.text)}>Edit page as copy</button>:<small>Use a script for edits over 8 MiB.</small>}</>:<>
    <textarea aria-label="Page text" rows={8} style={{width:'100%'}} value={edit} onChange={e=>change(e.target.value)} disabled={busy} spellCheck={false}/>
    <label>New project path<input value={target} disabled={busy} onChange={e=>choose(e.target.value)}/></label>
    <small>Copies the whole file with this page replaced. Edited pages use one line ending style. Save before leaving Preview.</small>
    <button disabled={busy||!target||target===file} onClick={()=>void save()}>Save full copy</button>
    <button disabled={busy} onClick={()=>{change(undefined);status('');}}>Discard page edit</button>
   </>}</>}
  <span role="status">{busy?'Working…':message}</span>
 </div>;
}
