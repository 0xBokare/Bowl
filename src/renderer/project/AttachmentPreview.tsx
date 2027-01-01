import {useState} from 'react';
type Slice={text:string;revision:string;offset:number;next:number;size:number};

export function AttachmentPreview({id,file,close}:{id:string;file:string;close:()=>void}){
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
   <button onClick={close}>Close preview</button>
  </div>
  {part&&<><span>Bytes {part.size?part.offset+1:0}–{part.next} of {part.size} · Read only</span>
   <pre key={part.offset} tabIndex={0}>{part.text}</pre></>}
  <span role="status">{busy?'Reading…':message}</span>
 </div>;
}
