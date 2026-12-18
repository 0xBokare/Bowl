'use strict';
const {randomBytes}=require('node:crypto');
const {z}=require('zod');
const {CommandError}=require('./commands.cjs');
const {world,send}=require('./elements.cjs');
const id=z.string().min(1).max(64),short=z.string().max(160),pair=z.strictObject({key:id,value:short});
const node=z.strictObject({ref:id,parent:id.nullable(),tag:id,depth:z.int().min(0).max(64),children:z.int().min(0).max(50001),visible:z.boolean(),enabled:z.boolean(),focused:z.boolean(),text:short,attributes:z.array(pair).max(12),x:z.number(),y:z.number(),width:z.number(),height:z.number()});
const response=z.strictObject({document:id,frame:id,rows:z.array(node).max(20),more:z.boolean(),details:z.array(pair).max(40)});
const params=z.strictObject({ref:id.optional(),query:short.optional(),offset:z.int().min(0).max(50000).optional()});
const contexts=new WeakMap();
function inspectPage(key,op,{ref,query='',offset=0},picked){
 const state=globalThis.__bowlInspection??={};
 if(state.key!==key)Object.assign(state,{key,refs:new Map(),ids:new WeakMap(),sequence:0});
 function identify(n){
  if(!n)return null;
  let id=state.ids.get(n);
  if(!id){id='n'+key+'-'+(++state.sequence).toString(36);state.ids.set(n,id);}
  if(state.refs.size>=1024)state.refs.delete(state.refs.keys().next().value);
  state.refs.set(id,new WeakRef(n));return id;
 }
 const parent=n=>n instanceof ShadowRoot?n.host:n.parentNode;
 const restricted='script,style,template,noscript,object,embed,meta,link,base,textarea,[contenteditable],input[type=hidden],input[type=password],input[type=file],[autocomplete*=password i],[autocomplete*=one-time i],[autocomplete*=cc- i]';
 function allowed(n){
  if(!n?.isConnected||n!==document&&n.ownerDocument!==document)return false;
  let d=0;
  for(let p=n;p;p=parent(p)){
   if(++d>64||p instanceof ShadowRoot&&p.mode!=='open'||p.nodeType===1&&(p.namespaceURI!=='http://www.w3.org/1999/xhtml'||p.matches(restricted)))return false;
   if(p===document)return true;
  }
  return false;
 }
 const root=picked||(ref?state.refs.get(ref)?.deref():document);
 if(!allowed(root))return null;
 const rows=[],details=[],deadline=performance.now()+60;
 let more=false,seen=0,visited=0;
 const clean=s=>{s=String(s??'').slice(0,320);return /password|token|secret|bearer|cookie|api.key|session|[a-z0-9_=-]{32}|:\/\//i.test(s)?'':s.replace(/[\x00-\x1f\u202a-\u202e\u2066-\u2069]/g,' ').trim().slice(0,160);};
 const add=(key,value)=>details.push({key,value:clean(value)});
 const tag=n=>n instanceof ShadowRoot?'#shadow-root':n.nodeName.toLowerCase().slice(0,64);
 function* children(n){
  if(n.shadowRoot)yield n.shadowRoot;
  for(let c=n.firstChild;c;c=c.nextSibling)yield c;
 }
 function describe(n){
  const e=n.nodeType===1?n:n.parentElement;
  const rect=e?.getBoundingClientRect(),style=e&&getComputedStyle(e);
  const visible=!!(rect?.width&&rect.height&&e.checkVisibility({opacityProperty:true,visibilityProperty:true})&&style.visibility==='visible');
  let depth=0;for(let p=parent(n);p;p=parent(p))depth++;
  let text='';
  if(visible){
   if(n.nodeType===3)text=clean(n.substringData(0,160));
   else for(let i=0;i<12&&i<n.childNodes.length;i++){const c=n.childNodes[i];if(c.nodeType===3)text+=c.substringData(0,160);}
  }
  const attributes=[];
  if(n===e&&visible)for(const key of ['id','class','role','aria-label','aria-expanded','aria-checked','aria-required','placeholder','title','alt','data-testid','type']){
   const value=clean(e.getAttribute(key));if(value)attributes.push({key,value});
  }
  return {ref:identify(n),parent:identify(parent(n)),tag:tag(n),depth,children:Math.min(50001,n.childNodes.length+Number(!!n.shadowRoot)),visible,enabled:!!e&&!e.matches(':disabled,[aria-disabled=true],[inert]'),focused:n===document.activeElement,text:clean(text),attributes,x:rect?.x||0,y:rect?.y||0,width:rect?.width||0,height:rect?.height||0};
 }
 function take(n){
  if(++visited>50000||performance.now()>deadline){more=true;return false;}
  if(![1,3,9,11].includes(n.nodeType)||!allowed(n)||n.nodeType===3&&!n.substringData(0,160).trim())return true;
  if(seen++<offset)return true;
  if(rows.length===20){more=true;return false;}
  rows.push(describe(n));return true;
 }
 if(op==='children'||op==='siblings'){
  const base=op==='siblings'?parent(root):root;
  if(base)for(const c of children(base))if((op!=='siblings'||c!==root)&&!take(c))break;
 }else if(op==='ancestors'||op==='parent'){
  for(let p=parent(root);p;p=parent(p))if(!take(p)||op==='parent')break;
 }else take(root);
 return {rows,more,details};
}
async function inspect(t,op,input,signal,owner=t){
 const parsed=params.safeParse(input);
 if(!parsed.success)throw new CommandError('INVALID_ARGUMENTS','Invalid DOM query');
 if(t.private||!/^https?:\/\//.test(t.contents.getURL()))throw new CommandError('DENIED','Inspection requires a regular web page');
 const doc=t.refs.document,frame=await world(t,doc,signal);
 const identity=JSON.stringify([doc,frame.frameId,frame.loaderId]);
 let ctx=contexts.get(owner);
 if(ctx?.identity!==identity){ctx={identity,key:randomBytes(12).toString('hex')};contexts.set(owner,ctx);}
 const result=await send(t,doc,signal,'Runtime.callFunctionOn',{executionContextId:frame.contextId,functionDeclaration:inspectPage.toString(),arguments:[ctx.key,op,parsed.data].map(value=>({value})),returnByValue:true});
 if(result.exceptionDetails||!result.result.value)throw new CommandError('STALE','Node unavailable. Refresh this document.');
 return response.parse({...result.result.value,document:doc,frame:ctx.key});
}
module.exports={inspect,params,response,inspectPage};
