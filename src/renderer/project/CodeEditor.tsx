import {useEffect,useRef} from 'react';
import {basicSetup} from 'codemirror';
import {Compartment,EditorState} from '@codemirror/state';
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
export function CodeEditor({file,value,onChange,onSave,fontSize,wrap,theme}:{file:string;value:string;onChange:(value:string)=>void;onSave:()=>void;fontSize:number;wrap:boolean;theme:'dark'|'light'}){
 const host=useRef<HTMLDivElement>(null),view=useRef<EditorView|null>(null),callbacks=useRef({onChange,onSave});callbacks.current={onChange,onSave};
 const opts=useRef(new Compartment());
 function config(){return [EditorView.theme({'&':{backgroundColor:'var(--bg)',color:'var(--text)',height:'100%',fontSize:fontSize+'px'},'.cm-content':{caretColor:'var(--focus)'},'.cm-gutters':{backgroundColor:'var(--surface)',color:'var(--muted)',borderRight:'1px solid var(--border)'},'.cm-activeLine,.cm-activeLineGutter':{backgroundColor:'var(--selected)'},'.cm-selectionBackground':{backgroundColor:'var(--selected)'},'.cm-cursor':{borderLeftColor:'var(--focus)'},'.cm-panels':{backgroundColor:'var(--surface)',color:'var(--text)'},'.cm-tooltip':{backgroundColor:'var(--surface)',color:'var(--text)'}},{dark:theme==='dark'}),wrap?EditorView.lineWrapping:[]];}
 useEffect(()=>{if(!host.current)return;const v=new EditorView({state:EditorState.create({doc:value,extensions:[basicSetup,language(file),syntaxHighlighting(defaultHighlightStyle,{fallback:true}),opts.current.of(config()),EditorView.contentAttributes.of({'aria-label':'Code editor '+file}),keymap.of([{key:'Mod-s',run:()=>{callbacks.current.onSave();return true;},preventDefault:true}]),EditorView.updateListener.of(u=>{if(u.docChanged)callbacks.current.onChange(u.state.doc.toString());})]}),parent:host.current});view.current=v;return()=>{v.destroy();view.current=null;};},[file]);
 useEffect(()=>{view.current?.dispatch({effects:opts.current.reconfigure(config())});},[fontSize,wrap,theme]);
 useEffect(()=>{const v=view.current;if(v&&v.state.doc.toString()!==value)v.dispatch({changes:{from:0,to:v.state.doc.length,insert:value}});},[value]);
 return <div className="local-code-editor" ref={host}/>;
}
