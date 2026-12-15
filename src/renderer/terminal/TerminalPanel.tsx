import {useEffect,useImperativeHandle,useRef,useState} from 'react';
import type {RefObject} from 'react';
import {Terminal} from '@xterm/xterm';
import {FitAddon} from '@xterm/addon-fit';
import {SearchAddon} from '@xterm/addon-search';
import {sanitize,mayRemember,displayInput,completions} from '../../shared/terminal.mjs';
import type {BrowserTab,CommandResult,CommandSpec,ElementReference,Settings,FrameChoice} from '../../shared/contracts';
import {commandSchema,scanSchema} from '../../shared/contracts';
import {z} from 'zod';
export interface TerminalHandle{report(r:CommandResult):void;message(text:string,error?:boolean):void;prefill(line:string):void;focus():void}
type Props={apiRef:RefObject<TerminalHandle|null>;settings:Settings;commands:CommandSpec[];rows:ElementReference[];tabs:BrowserTab[];frames:FrameChoice[];busy:boolean;run:(line:string)=>Promise<void>};
const prompt='\x1b[32musername@zero[~]>\x1b[0m ';
const themes={dark:{background:'#0D1117',foreground:'#E6EDF3',cursor:'#00FF88',selectionBackground:'#254A43',green:'#00FF88',cyan:'#79C0FF',red:'#FF7B72'},light:{background:'#F6F8FA',foreground:'#24292F',cursor:'#087A47',selectionBackground:'#C6EBDD',green:'#087A47',cyan:'#075985',red:'#B42318'}};
export function TerminalPanel(props:Props){
  const host=useRef<HTMLDivElement>(null),term=useRef<Terminal|null>(null),fit=useRef<FitAddon|null>(null),searchAddon=useRef<SearchAddon|null>(null);
  const input=useRef(''),history=useRef<string[]>([]),index=useRef(0),current=useRef(props);current.current=props;
  const [query,setQuery]=useState(''),[status,setStatus]=useState(''),[length,setLength]=useState(0);
  function redraw(){const t=term.current;if(!t)return;const text=displayInput(input.current,current.current.commands),available=Math.max(4,t.cols-22);t.write('\r\x1b[2K'+prompt+(text.length>available?'…'+text.slice(-(available-1)):text));setLength(input.current.length);}
  function message(text:string,error=false){const t=term.current;if(!t)return;t.write('\r\x1b[2K'+(error?'\x1b[31m':'\x1b[36m')+sanitize(text).slice(0,100000).replace(/\n/g,'\r\n')+'\x1b[0m\r\n');redraw();}
  function report(r:CommandResult){let data=r.data===undefined?'':typeof r.data==='string'?r.data:JSON.stringify(r.data,null,2);if(r.ok&&['page scan','element refresh'].includes(r.command||'')){const parsed=scanSchema.safeParse(r.data);if(parsed.success)data=parsed.data.elements.length+' elements discovered. Inspect or complete their scoped references.';}if(r.ok&&r.command==='help'){const parsed=z.array(commandSchema).safeParse(r.data);if(parsed.success)data=parsed.data.map(c=>c.name+' — '+c.description+'\n  '+(c.example||c.name)).join('\n');}message((r.ok?'OK ':'ERROR ')+(r.command||'invalid command')+' · '+r.durationMs+' ms'+(r.code?' · '+r.code:'')+'\n'+r.message+(data?'\n'+data:''),!r.ok);}
  function insert(s:string){input.current=(input.current+sanitize(s).replace(/\n/g,' ')).slice(0,4096);redraw();}
  async function paste(){try{insert(await window.zero.paste());}catch{message('Clipboard unavailable',true);}}
  async function copy(){const selection=term.current?.getSelection();if(selection)try{await window.zero.copy(sanitize(selection));}catch{message('Copy failed',true);}}
  function complete(){const options=completions(input.current,current.current.commands,current.current.rows,current.current.tabs,current.current.frames);if(options.length===1){input.current=options[0]+' ';redraw();}else message(options.join('\n')||'No completion. Type help.');}
  function submit(){const line=input.current.trim();input.current='';redraw();if(!line)return;if(line==='clear'){term.current?.clear();redraw();return;}if(line==='history'){message(history.current.join('\n')||'No safe history entries');return;}if(mayRemember(line)){history.current.push(line);history.current=history.current.slice(-100);}index.current=history.current.length;void current.current.run(line);}
  useImperativeHandle(props.apiRef,()=>({report,message,prefill(line){input.current=line.slice(0,4096);redraw();term.current?.focus();},focus(){term.current?.focus();}}));
  useEffect(()=>{if(!host.current)return;const t=new Terminal({fontFamily:'"DejaVu Sans Mono",monospace',fontSize:current.current.settings.terminalFontSize,theme:themes[current.current.settings.theme],cursorBlink:true,scrollback:1000,allowProposedApi:false});const f=new FitAddon(),s=new SearchAddon();t.loadAddon(f);t.loadAddon(s);t.open(host.current);term.current=t;fit.current=f;searchAddon.current=s;
    const observer=new ResizeObserver(()=>{if(host.current?.clientWidth&&host.current.clientHeight){f.fit();redraw();}});observer.observe(host.current);f.fit();t.writeln('ZERO TERMINAL · Browser automation only');t.writeln('Type help. Tab completes commands and active references.');redraw();
    const data=t.onData(value=>{if(value==='\r'){submit();return;}if(value==='\t'){complete();return;}if(value==='\x03'){input.current='';redraw();void current.current.run('stop');return;}if(value==='\x0c'){t.clear();redraw();return;}if(value==='\x7f'||value==='\b'){input.current=Array.from(input.current).slice(0,-1).join('');redraw();return;}if(value==='\x1b[A'||value==='\x1b[B'){index.current=Math.max(0,Math.min(history.current.length,index.current+(value.endsWith('A')?-1:1)));input.current=history.current[index.current]||'';redraw();return;}if(!value.startsWith('\x1b'))insert(value);});
    const terminalHost=host.current;
    const cancelKey=(e:KeyboardEvent)=>{if(e.ctrlKey&&!e.shiftKey&&e.key.toLowerCase()==='c'){e.preventDefault();e.stopImmediatePropagation();input.current='';redraw();void current.current.run('stop');}};
    terminalHost.addEventListener('keydown',cancelKey,true);
    t.attachCustomKeyEventHandler(e=>{if(e.type!=='keydown')return true;if(e.ctrlKey&&!e.shiftKey&&e.key.toLowerCase()==='l'){e.preventDefault();t.clear();redraw();return false;}if(e.key==='Tab'&&!e.shiftKey){e.preventDefault();complete();return false;}if(e.ctrlKey&&e.shiftKey&&e.key.toLowerCase()==='c'){void copy();return false;}if(e.ctrlKey&&e.shiftKey&&e.key.toLowerCase()==='v'){void paste();return false;}return true;});
    return()=>{terminalHost.removeEventListener('keydown',cancelKey,true);observer.disconnect();data.dispose();t.dispose();term.current=null;fit.current=null;searchAddon.current=null;};
  },[]);
  useEffect(()=>{const t=term.current;if(t){t.options.fontSize=props.settings.terminalFontSize;t.options.theme=themes[props.settings.theme];fit.current?.fit();redraw();}},[props.settings.theme,props.settings.terminalFontSize]);
  const find=()=>setStatus(query&&searchAddon.current?.findNext(sanitize(query),{regex:false})?'Match found':'No match');
  return <section className="terminal-panel" aria-label="Zero Terminal"><div className="panel-header"><div className="flex items-center gap-2"><span className="accent">›_</span><strong>ZERO TERMINAL</strong><span className={props.busy?'busy':'muted'}>{props.busy?'Operation active':'Ready'}</span></div><div className="flex gap-1"><button onClick={()=>void props.run('help')}>Help</button><button onClick={()=>void props.run('stop')}>Cancel</button><button onClick={()=>{term.current?.clear();redraw();}}>Clear</button><button onClick={()=>void copy()}>Copy</button><button onClick={()=>void paste()}>Paste</button></div></div><div className="terminal-tools"><input aria-label="Search terminal output" placeholder="Find in terminal" value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==='Enter')find();}}/><button onClick={find}>Find</button><span className="muted">{status||'Ctrl+C stop · Ctrl+L clear · Tab complete'}</span><span className="muted ml-auto">{length} chars</span></div><div ref={host} id="terminal" className="terminal-host"/></section>;
}
