import {breakpoints,lines} from './Breakpoints';
import {syntaxTree} from '@codemirror/language';
import {linter,type Diagnostic} from '@codemirror/lint';
import {completeFromList} from '@codemirror/autocomplete';

function scriptTools(file:string):Extension {
 if(!/\.(?:py|[mc]?js|ts)$/i.test(file))return [];
 const methods=file.toLowerCase().endsWith('.py')
  ?'authorized_tab run_batch run_workflow next_stage save_evidence find_one find_all'
  :'authorizedTab runBatch runWorkflow nextStage saveEvidence findOne findAll';
 const source=completeFromList(('locator preview count one attach download '+methods).split(' ').map(label=>({label,type:'method',detail:'Bowl SDK'})));
 return [EditorState.languageData.of(()=>[{autocomplete:source}]),linter(view=>{
  const errors:Diagnostic[]=[];
  const {from,to}=view.viewport;
  syntaxTree(view.state).iterate({from,to,enter(node){
   if(errors.length>=20)return false;
   if(node.type.isError)errors.push({from:node.from,to:node.to,severity:'warning',message:'Check syntax near this position'});
  }});
  return errors;
 },{needsRefresh:update=>update.viewportChanged})];
}
import {useEffect,useRef} from 'react';
import {basicSetup} from 'codemirror';
import {Compartment,EditorState,Transaction} from '@codemirror/state';
import {EditorView,keymap} from '@codemirror/view';
import {StreamLanguage,syntaxHighlighting,defaultHighlightStyle} from '@codemirror/language';
import {python} from '@codemirror/lang-python';
import {javascript} from '@codemirror/lang-javascript';
import {json} from '@codemirror/lang-json';
import {html} from '@codemirror/lang-html';
import {css} from '@codemirror/lang-css';
import {markdown} from '@codemirror/lang-markdown';
import {yaml} from '@codemirror/lang-yaml';
import {shell} from '@codemirror/legacy-modes/mode/shell';
import type {Extension} from '@codemirror/state';
function language(file:string):Extension{const ext=file.split('.').pop()?.toLowerCase();switch(ext){case 'py':return python();case 'ts':return javascript({typescript:true});case 'tsx':return javascript({typescript:true,jsx:true});case 'js':case 'mjs':case 'cjs':return javascript();case 'jsx':return javascript({jsx:true});case 'json':return json();case 'html':case 'htm':return html();case 'css':return css();case 'md':return markdown();case 'yaml':case 'yml':return yaml();case 'sh':case 'bash':case 'zsh':case 'fish':return StreamLanguage.define(shell);default:return [];}}
// Each open buffer owns its snapshot; closing a buffer releases it.
export type EditorSnapshot={points?:()=>number[];jump?:(from:number,word:string)=>void;insert?:(code:string)=>boolean;state?:EditorState;scrollTop?:number;scrollLeft?:number};
const options=new Compartment(),actions=new Compartment();
export function CodeEditor({file,value,snapshot,onChange,onSave,fontSize,wrap,theme}:{file:string;value:string;snapshot:EditorSnapshot;onChange:(value:string)=>void;onSave:()=>void;fontSize:number;wrap:boolean;theme:'dark'|'light'}){
 const host=useRef<HTMLDivElement>(null),view=useRef<EditorView|null>(null),callbacks=useRef({onChange,onSave});callbacks.current={onChange,onSave};
 function config(){return [EditorView.theme({'&':{backgroundColor:'var(--bg)',color:'var(--text)',height:'100%',fontSize:fontSize+'px'},'.cm-content':{caretColor:'var(--focus)'},'.cm-gutters':{backgroundColor:'var(--surface)',color:'var(--muted)',borderRight:'1px solid var(--border)'},'.cm-activeLine,.cm-activeLineGutter':{backgroundColor:'var(--selected)'},'.cm-selectionBackground':{backgroundColor:'var(--selected)'},'.cm-cursor':{borderLeftColor:'var(--focus)'},'.cm-panels':{backgroundColor:'var(--surface)',color:'var(--text)'},'.cm-tooltip':{backgroundColor:'var(--surface)',color:'var(--text)'}},{dark:theme==='dark'}),wrap?EditorView.lineWrapping:[]];}
 function bindings(){return [keymap.of([{key:'Mod-s',run:()=>{callbacks.current.onSave();return true;},preventDefault:true}]),EditorView.updateListener.of(u=>{if(u.docChanged)callbacks.current.onChange(u.state.doc.toString());})];}
 useEffect(()=>{
  if(!host.current)return;
  const previous=snapshot.state;
  const state=previous&&previous.doc.toString()===value
   ?previous.update({effects:[options.reconfigure(config()),actions.reconfigure(bindings())]}).state
   :EditorState.create({doc:value,extensions:[basicSetup,language(file),scriptTools(file),/\.(py|[cm]?js)$/i.test(file)?breakpoints:[],syntaxHighlighting(defaultHighlightStyle,{fallback:true}),options.of(config()),EditorView.contentAttributes.of({'aria-label':'Code editor '+file}),actions.of(bindings())]});
  const v=new EditorView({state,parent:host.current});view.current=v;
  snapshot.points=()=>lines(v.state);
  snapshot.jump=(from,word)=>{
   if(v.state.doc.sliceString(from,from+word.length)!==word)return;
   v.dispatch({selection:{anchor:from,head:from+word.length},scrollIntoView:true});
   v.focus();
  };
  snapshot.insert=code=>{
   const {doc,selection}=v.state;
   const line=doc.lineAt(selection.main.head);
   if(selection.ranges.length!==1||!selection.main.empty||line.text.trim())return false;
   const from=doc.toString().trim()?line.to:0;
   const to=doc.toString().trim()?from:doc.length;
   const starter=code.includes("\n");
   const split=starter?code.indexOf("\n",code.indexOf("page.locator(")):code.length;
   const prefix=code.slice(0,split)+"\n"+(starter?"    ":line.text);
   const insert=prefix+code.slice(split);
   v.dispatch({changes:{from,to,insert},selection:{anchor:from+prefix.length},scrollIntoView:true,userEvent:"input.insert"});
   v.focus();return true;
  };
  const frame=requestAnimationFrame(()=>{if(snapshot.scrollTop!==undefined)v.scrollDOM.scrollTop=snapshot.scrollTop;if(snapshot.scrollLeft!==undefined)v.scrollDOM.scrollLeft=snapshot.scrollLeft;});
  return()=>{cancelAnimationFrame(frame);delete snapshot.points;delete snapshot.jump;delete snapshot.insert;snapshot.state=v.state;snapshot.scrollTop=v.scrollDOM.scrollTop;snapshot.scrollLeft=v.scrollDOM.scrollLeft;v.destroy();view.current=null;};
 },[file,snapshot]);
 useEffect(()=>{view.current?.dispatch({effects:options.reconfigure(config())});},[fontSize,wrap,theme]);
 useEffect(()=>{const v=view.current;if(v&&v.state.doc.toString()!==value)v.dispatch({changes:{from:0,to:v.state.doc.length,insert:value},annotations:Transaction.addToHistory.of(false)});},[value]);
 return <div className="local-code-editor" ref={host}/>;
}
