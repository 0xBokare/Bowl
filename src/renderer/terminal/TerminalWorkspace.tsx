import {useEffect,useState,useRef,useImperativeHandle} from 'react';
import type {ReactNode,RefObject} from 'react';
import {z} from 'zod';
import type {TerminalHandle} from './TerminalPanel';
import type {Settings} from '../../shared/contracts';

const schema=z.object({debug:z.boolean().optional(),running:z.boolean(),status:z.string(),output:z.string().max(65536)});
type Props={context?:{tabId:number;documentId:string};busy:boolean;apiRef:RefObject<TerminalHandle|null>;titleContent?:ReactNode;headerActions?:ReactNode;privateTab:boolean;settings:Settings;[key:string]:unknown;run:(line:string)=>Promise<void>};
export function TerminalWorkspace(props:Props){
 const [state,update]=useState<z.infer<typeof schema>>({running:false,status:'Idle',output:''});
 const view=useRef<HTMLPreElement>(null);
 useImperativeHandle(props.apiRef,()=>({
  focus(){view.current?.focus();},report(){},message(){},prefill(){},
  async transfer(mode){await window.zero.layout({action:'mode',kind:'terminal',mode});}
 }),[]);
 useEffect(()=>{
  if(props.privateTab)return;
  let alive=true,seq=0;
  async function refresh(){
   const n=++seq;
   try{
    const next=schema.parse(await window.zero.localTerminal({action:'state'}));
    if(alive&&n===seq)update(next);
   }catch{if(alive&&n===seq)update({running:false,status:'Output unavailable',output:''});}
  }
  const off=window.zero.onLocalTerminalChanged(()=>void refresh());
  void refresh();return()=>{alive=false;off();};
 },[props.privateTab]);
 const [error,setError]=useState('');
 async function control(action:'clear'|'stop'|'resume'|'into'|'over'|'out'){
  try{setError('');await window.zero.localTerminal({action});}catch{setError('Focus this panel and try again.');}
 }
 function stop(){
  if(props.privateTab)return;
  if(state.running)void control('stop');
  else void props.run('stop');
 }
 return <section className="terminal-panel" aria-label="Script output">
  <div className="tool-title terminal-title"><strong>{props.titleContent??'Output'}</strong>
   {!props.privateTab&&<><span role="status">{error||state.status}</span>
   {state.status==='Paused'&&<button onClick={()=>void control('resume')}>Continue script</button>}
   {state.debug&&state.status==='Paused'&&<><button onClick={()=>void control('into')}>Step into</button><button onClick={()=>void control('over')}>Step over</button><button onClick={()=>void control('out')}>Step out</button></>}
   <button disabled={props.privateTab||(!state.running&&!props.busy)} onClick={stop}>Stop</button>
   <button onClick={()=>void control('clear')}>Clear</button></>}{props.headerActions}</div>
  <pre id="terminal" key={props.context?.tabId} ref={view} onKeyDown={e=>{
   if(e.key==='Escape'||e.key==='F6'){
    e.preventDefault();e.stopPropagation();document.getElementById('url')?.focus();
   }
   if(e.ctrlKey&&e.key.toLowerCase()==='a'){
    e.preventDefault();window.getSelection()?.selectAllChildren(e.currentTarget);
   }
   if(e.ctrlKey&&e.key.toLowerCase()==='c'&&!window.getSelection()?.toString()){
    e.preventDefault();stop();
   }
  }} tabIndex={0} style={{overflow:'auto',flex:1,userSelect:'text',margin:8,whiteSpace:'pre-wrap',overflowWrap:'anywhere',fontSize:props.settings.terminalFontSize}}>
   {props.privateTab?'Output hidden in private tabs.':state.output||'Run a saved Python or JavaScript file from Project.'}
  </pre>
 </section>;
}
