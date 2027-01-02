'use strict';
const {z}=require('zod');
const {CommandError,guard}=require('./commands.cjs');
const elements=require('./elements.cjs');
const text=z.string().min(1).max(200).regex(/^[^\x00-\x1f\x7f]+$/);
const css=text.regex(/^[a-zA-Z0-9_.#* >+~-]+$/);
const attributes=['id','title','alt','placeholder','data-testid','aria-label','aria-checked','aria-expanded','role','name','type'];
const attribute=z.enum(attributes);
const keys=['role','name','text','label','placeholder','title','alt','id','testId'];
const locator=z.strictObject({
 ...Object.fromEntries(keys.map(k=>[k,text.optional()])),
 ref:z.string().regex(/^@[a-f0-9]{16}-[a-z0-9]{1,20}$/).optional(),
 css:css.optional(),within:css.optional(),attribute:z.strictObject({key:attribute,value:text}).optional(),
 partial:z.boolean().optional(),ignoreCase:z.boolean().optional(),visible:z.boolean().optional(),enabled:z.boolean().optional(),
 pick:z.union([z.literal('first'),z.literal('last'),z.int().min(0).max(499)]).optional()
}).refine(q=>[...keys,'css','ref','attribute'].some(k=>q[k]!==undefined));
function parse(schema,value){
 const result=schema.safeParse(value);
 if(!result.success)throw new CommandError('INVALID_ARGUMENTS','Invalid locator or condition at '+result.error.issues[0].path.join('.'));
 return result.data;
}
function matches(q,r){
 const norm=s=>q.ignoreCase?s.toLowerCase():s;
 return !r.sensitive&&!r.protocolRestrictedName&&r.localMatch!==false&&
 ['visible','enabled'].every(k=>q[k]===undefined||q[k]===r[k])&&
 ['role','name'].every(k=>q[k]===undefined||(q.partial?norm(k==='role'?r.type:r.name).includes(norm(q[k])):norm(k==='role'?r.type:r.name)===norm(q[k])));
}
// Fixed isolated-world predicate. Return no field values or arbitrary attributes.
function predicate(q){
 if(!this.isConnected)return false;
 try{
  if(q.css&&!this.matches(q.css)||q.within&&!this.parentElement?.closest(q.within))return false;
 }catch{return 'invalid';}
 const norm=s=>q.ignoreCase?s.toLowerCase():s;
 const eq=(a,b)=>a!==null&&(q.partial?norm(a).includes(norm(b)):norm(a)===norm(b));
 for(const k of ['id','title','placeholder','alt','testId'])if(q[k]&&!eq(this.getAttribute(k==='testId'?'data-testid':k),q[k]))return false;
 if(q.attribute&&!eq(this.getAttribute(q.attribute.key),q.attribute.value))return false;
 if(q.text&&(!this.getClientRects().length||!eq(this.innerText||'',q.text)))return false;
 if(q.label&&!Array.from(this.labels||[]).some(n=>eq(n.innerText||'',q.label)))return false;
 return true;
}
function select(rows,q,one){
 if(rows.truncated)throw new CommandError('DISCOVERY_LIMIT','Incomplete scan cannot establish matches');
 let hits=rows.filter(r=>matches(q,r)&&(!q.text||r.visible));
 if(q.pick!==undefined)hits=[hits.at(q.pick==='first'?0:q.pick==='last'?-1:q.pick)].filter(Boolean);
 if(one&&hits.length!==1)throw new CommandError(hits.length?'AMBIGUOUS':'NOT_FOUND',hits.length?'Choose pick explicitly':'No matching element');
 return hits;
}
async function resolve(t,query,signal,one=false){
 const q=parse(locator,query),doc=t.refs.document;
 guard(signal);elements.interactive(t);
 if(t.private||t.retiring)throw new CommandError('DENIED','Locator unavailable on this tab');
 const ref=q.ref?t.refs.resolve(q.ref):null;
 const rows=await elements.candidates(t,doc,signal,500,{predicate:predicate.toString(),q});
 const scoped=ref?rows.filter(r=>r.backendNodeId===ref.backendNodeId&&r.frameDocument===ref.frameDocument&&r.frameId===ref.frameId):rows;
 if(ref&&(!scoped.length||scoped[0].type!==ref.type||scoped[0].name!==ref.name))throw new CommandError('STALE','Reference changed');
 return select(scoped,q,one);
}
async function read(t,query,property,signal){
 const doc=t.refs.document;
 const [row]=await resolve(t,query,signal,true);
 if(!row.visible)throw new CommandError('UNAVAILABLE','Reading requires a visible match');
 if(['name','role','visible','enabled'].includes(property))return row[property==='role'?'type':property];
 const reader=function(key){
  if(!this.isConnected||this.ownerDocument!==document||this.closest('input[type=password],[contenteditable],textarea,[autocomplete]'))return null;
  if(key==='text'){
   if(this.matches('input,select')||this.querySelector('input,textarea,select,[contenteditable],[autocomplete]'))return null;
   return (this.innerText||'').slice(0,512);
  }
  if(!['title','alt','placeholder','data-testid','aria-checked','aria-expanded'].includes(key))return null;
  return this.getAttribute(key)?.slice(0,512)??null;
 };
 return elements.withNode(t,row,doc,signal,async id=>{
  const meta=await elements.call(t,doc,signal,id,elements.inspect,[false]);
  if(!meta.connected||meta.sensitive||!meta.visible||meta.protocolRestrictedName)throw new CommandError('STALE','Reading scope changed');
  return elements.call(t,doc,signal,id,reader.toString(),[property]);
 });
}
async function preview(t,q,s,mode){
 const rows=await resolve(t,q,s,mode==='find');
 if(mode==='count')return rows.length;
 const result=q.ref?rows.map(r=>({...r,id:q.ref})):t.refs.commit(t.refs.begin(),rows);
 return result.map(({id,type,name,visible,enabled})=>({id,role:type,name,visible,enabled}));
}
const leaf=z.union([
 z.strictObject({is:z.enum(['exists','missing','visible','hidden','enabled','disabled']),target:locator}),
 z.strictObject({is:z.literal('count'),target:locator,value:z.int().min(0).max(500)}),
 z.strictObject({is:z.enum(['text','noText','url']),value:text}),
 z.strictObject({is:z.literal('ready'),value:z.enum(['loading','interactive','complete'])})
]);
const group=child=>z.union([leaf,z.strictObject({all:z.array(child).min(1).max(5)}),z.strictObject({any:z.array(child).min(1).max(5)}),z.strictObject({not:child})]);
const condition=group(group(leaf));
async function test(t,c,s,doc){
 if(t.refs.document!==doc)throw new CommandError('STALE','Document replaced');
 guard(s);elements.interactive(t);
 if(t.private||t.retiring)throw new CommandError('DENIED','Unavailable target');
 if(c.not)return !await test(t,c.not,s,doc);
 if(c.all||c.any){
  for(const item of c.all||c.any)if(await test(t,item,s,doc)===!!c.any)return !!c.any;
  return !!c.all;
 }
 if(c.target){
  const hits=await resolve(t,c.target,s);
  if(c.is==='count')return hits.length===c.value;
  if(hits.length>1)throw new CommandError('AMBIGUOUS','Use count or select a single match');
  const r=hits[0];
  return {exists:!!r,missing:!r,visible:!!r?.visible,hidden:!r?.visible,enabled:!!r?.enabled,disabled:!!r&&!r.enabled}[c.is];
 }
 const frame=await elements.world(t,doc,s);
 const fn=function(kind,value,expectedPath,elementId,rejection){
  if(kind==='receiptLine'){
   let root=document.body;
   if(elementId){
    const hits=document.querySelectorAll('#'+CSS.escape(elementId));
    if(hits.length>1)return null;
    root=hits[0];
    if(!root||!root.getClientRects().length||!root.checkVisibility({opacityProperty:true,visibilityProperty:true}))return false;
   }
   const text=root?.innerText||'';
   if(text.length>1000000)return null;
   const lines=text.split('\n');
   if(rejection&&lines.some(line=>line.trim()===rejection))return {rejected:true};
   if(expectedPath&&location.pathname!==expectedPath)return false;
   if(!value.includes('{receipt}')){
    const matches=lines.filter(line=>line.trim()===value);
    return matches.length>1?null:matches.length===1;
   }
   const [prefix,suffix]=value.split('{receipt}');
   let match=false;
   for(const source of lines){
    const line=source.trim();
    if(!line.startsWith(prefix)||!line.endsWith(suffix))continue;
    const code=line.slice(prefix.length,line.length-suffix.length);
    if(!/^[\p{L}\p{N}_-][\p{L}\p{N}\p{M}_.:/-]{0,63}$/u.test(code))continue;
    if(match!==false)return null;
    match=code;
   }
   return match;
  }
  return kind==='ready'?document.readyState===value:kind==='url'?location.href===value:(document.body?.innerText||'').includes(value)!==(kind==='noText');};
 const result=await elements.send(t,doc,s,'Runtime.callFunctionOn',{executionContextId:frame.contextId,functionDeclaration:fn.toString(),arguments:[{value:t.workflowScope?.receiptLines&&c.is==='text'?'receiptLine':c.is},{value:c.value},{value:t.workflowScope?.submitted?t.workflowScope.confirmationPath||'':''},{value:t.workflowScope?.receiptElement||''},{value:t.workflowScope?.rejection||''}],returnByValue:true});
 if(result.result?.value?.rejected===true)throw new CommandError(t.workflowScope?.submitted?'SITE_REJECTED':'PRIOR_REJECTION','Check the visible rejection and reconcile before retrying');
 if(t.workflowScope?.submitted&&c.is==='text'&&result.result?.value===false)
  await t.workflowScope.checkInvalid?.();
 if(t.workflowScope?.submitted&&t.workflowScope.postStatus&&c.is==='text'&&!confirmedPost(t.network,t.workflowScope,frame))return false;
 if(t.workflowScope?.receiptLines&&c.is==='text'&&typeof result.result?.value==='string'){
  return verifyReceipt(t.workflowScope,c.value,result.result.value);
 }
 if(typeof result.result?.value!=='boolean')throw new CommandError('STALE','Condition unavailable');
 return result.result.value;
}
async function wait(t,input,ms,s){
 const c=parse(condition,input),end=Date.now()+ms,doc=t.refs.document;
 while(Date.now()<end){
  const ok=await test(t,c,s,doc);
  guard(s);if(t.refs.document!==doc)throw new CommandError('STALE','Document replaced');
  if(ok&&Date.now()<=end)return true;
  await require('./waiting.cjs').pause(s,Math.min(150,Math.max(1,end-Date.now())));
 }
 throw new CommandError('TIMEOUT','Condition '+(c.is||'group')+' unmet after '+ms+' ms');
}
function verifyReceipt(scope,pattern,code){
 if(!scope.submitted)return true;
 const codes=scope.codes??=new Map();
 if(codes.has(pattern)){
  if(codes.get(pattern)!==code)throw new CommandError('ASSERTION_FAILED','Receipt changed during recheck');
  return true;
 }
 if(codes.size>=100||[...codes.values()].includes(code))throw new CommandError('ASSERTION_FAILED','Duplicate receipt. Reconcile with the site.');
 codes.set(pattern,code);
 return true;
}
function confirmedPost(network,scope,frame){
 if(network?.mode!=='capturing'||scope.responseRows!==network.rows||!frame.loaderId||!frame.frameId||
    !scope.responseStart||network.rows[0]?.id>scope.responseStart)
  throw new CommandError('STALE','Network history unavailable. Reconcile before continuing.');
 const matches=network.rows.filter(r=>r.id>=scope.responseStart&&r.method==='POST'&&['XHR','Fetch'].includes(r.type)&&
  r.origin===scope.origin&&r.documentOrigin===scope.origin&&r.frameId===frame.frameId&&r.loaderId===frame.loaderId);
 if(matches.length>1)throw new CommandError('ASSERTION_FAILED','Ambiguous POST activity');
 const row=matches[0];
 if(!row||row.state==='pending')return false;
 if(row.state==='finished'&&row.status>=400&&row.status<500)
  throw new CommandError('POST_REJECTED','POST confirmation failed. Review the destination before retrying.');
 if(row.state!=='finished'||row.status!==scope.postStatus)throw new CommandError('ASSERTION_FAILED','POST confirmation failed');
 return true;
}
async function waitOption(tab,target,value,signal,document,check){
 const end=Date.now()+5000;
 while(Date.now()<end){
  check();guard(signal);
  const rows=await resolve(tab,target,signal);
  if(rows.length>1)throw new CommandError('AMBIGUOUS','Multiple dependent controls');
  const row=rows[0];
  if(row&&row.frameDepth===0&&row.visible&&row.enabled&&row.tag==='select'&&
     await elements.withNode(tab,row,document,signal,id=>elements.call(tab,document,signal,id,elements.optionPlan,[value]))){
   check();return;
  }
  await require('./waiting.cjs').pause(signal,150);
 }
 throw new CommandError('TIMEOUT','Dependent option unavailable');
}
module.exports={waitOption,confirmedPost,verifyReceipt,read,locator,condition,select,preview,wait,resolve,test,attribute};
