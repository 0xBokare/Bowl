'use strict';
const {z}=require('zod');
const {locator,condition}=require('./locators.cjs');
const {CommandError}=require('./commands.cjs');
const invalid=()=>{throw new CommandError('INVALID_WORKFLOW','Invalid or excessive v2 plan. Check fields, types, nesting and expanded limits');};
const key=z.string().regex(/^[A-Za-z][A-Za-z0-9_]{0,39}$/).refine(k=>!['constructor','prototype'].includes(k));
const string=z.string().max(512);
const ref=z.strictObject({from:key,field:key.optional()});
const value=z.union([ref,z.strictObject({literal:z.json()}),z.strictObject({join:z.array(z.union([string,ref])).max(8)})]);
const compare=z.strictObject({left:value,op:z.enum(['eq','ne','lt','le','gt','ge','contains','starts','ends','empty','nonempty']),right:value});
const when=z.union([compare,condition]);
const count=z.int().min(1).max(20);
const steps=z.array(z.unknown()).min(1).max(30);
const op=(action,shape={})=>z.strictObject({action:z.literal(action),breakpoint:z.boolean().optional(),...shape});
const step=z.discriminatedUnion('action',[
 op('process',{path:z.string().max(180).regex(/^(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.(?:py|js|mjs|cjs)$/),value:ref,as:key}),
 op('delay',{ms:z.int().min(100).max(30000)}),
 op('extension',{extensionId:z.string().max(131).regex(/^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*){1,3}$/),version:z.string().max(20).regex(/^\d+\.\d+\.\d+$/),digest:z.string().regex(/^[0-9a-f]{64}$/),as:key}),
 op('set',{as:key,value}),op('return',{value}),op('log'),op('stop'),op('break'),op('continue'),
 op('if',{when,then:steps,otherwise:steps.optional()}),op('assert',{when}),
 op('forMatches',{target:locator,as:key,count,steps}),op('repeat',{count,steps}),op('while',{when,count,steps}),op('forEach',{rejectionText:z.string().max(120).regex(/^[^\x00-\x1f\x7f{}]*\{id\}[^\x00-\x1f\x7f{}]*$/).optional(),postStatus:z.int().min(200).max(299).optional(),mapDocuments:z.boolean().optional(),dependentOptions:z.boolean().optional(),receiptElement:z.string().regex(/^[A-Za-z][A-Za-z0-9_:-]{0,119}$/).optional(),confirmationPath:z.string().max(160).regex(/^\/(?!\/)[a-zA-Z0-9_./~-]*$/).optional(),attachmentId:z.string().regex(/^[A-Za-z][A-Za-z0-9_:-]{0,119}$/).optional(),allowPartial:z.boolean().optional(),checkpoint:z.boolean().optional(),reviewBatch:z.boolean().optional(),receiptKey:key.optional(),as:key,value,count:z.int().min(1).max(100),steps}),
 op('wait',{when:condition,timeoutMs:z.int().min(100).max(15000)}),
 op('locate',{target:locator,as:key}),
 op('read',{target:locator,as:key,property:z.enum(['name','role','visible','enabled','text','title','alt','placeholder','data-testid','aria-checked','aria-expanded'])}),op('scan'),op('extract',{kind:z.enum(['table','text','links','images'])}),
 op('open',{url:z.string().max(2048)}),op('scroll',{direction:z.enum(['top','bottom','up','down'])}),
 ...['fill','select'].map(k=>op(k,{target:locator,value:ref})),
 op('check',{target:locator,value:ref.optional(),choices:z.array(z.string().min(1).max(120)).min(1).max(32).optional()}),
 ...['click','clear','uncheck','focus'].map(k=>op(k,{target:locator}))
]);
const schema=z.strictObject({version:z.literal(2),name:z.string().min(1).max(100).regex(/^[^\p{C}]+$/u),
 description:string.optional(),origin:z.string().max(512).refine(s=>{try{return /^https?:/.test(s)&&new URL(s).origin===s;}catch{return false;}}),
 inputTypes:z.record(key,z.enum(["string","number","boolean","array","object","null"])).optional(),inputs:z.array(key).max(8).optional(),steps,limits:z.strictObject({steps:z.int().min(1).max(1001),iterations:z.int().min(1).max(100),ms:z.int().min(100).max(1800000)}),
 onError:z.literal('stop').optional()});
function safe(root){
 const stack=[[root,0]];
 let nodes=0;
 while(stack.length){
  const [v,d]=stack.pop();
  if(++nodes>4096||d>16)invalid();
  if(typeof v==='string'&&v.length>2048||typeof v==='number'&&!Number.isFinite(v))invalid();
  if(v&&typeof v==='object'){
   if(!Array.isArray(v)&&![Object.prototype,null].includes(Object.getPrototypeOf(v)))invalid();
   for(const [k,x] of Object.entries(v)){
    if(['constructor','prototype','__proto__'].includes(k))invalid();
    stack.push([x,d+1]);
   }
  }
 }
}
function compile(input){
 safe(input);
 const parsed=schema.safeParse(input);if(!parsed.success)invalid();
 const workflow=parsed.data,parameters=workflow.inputs||[],cap=new Set(['page.read']),review=[];
 if(Object.keys(workflow.inputTypes||{}).some(k=>!parameters.includes(k)))invalid();
 if(new Set(parameters).size!==parameters.length)invalid();
 const bulk=workflow.steps.length===1&&workflow.steps[0]?.action==='forEach'&&!!workflow.steps[0]?.receiptKey;
 if(!bulk&&(workflow.limits.steps>100||workflow.limits.ms>90000))invalid();
 let operations=0,expanded=0,iterations=0,n=0;
 function visit(list,depth,mult,loop){
  if(depth>4)invalid();
  return list.map(raw=>{
   const result=step.safeParse(raw);if(!result.success)invalid();
   const s=result.data,a=s.action;
   if(++n>30||!loop&&['break','continue'].includes(a))invalid();
   expanded+=mult;
   const write=['click','clear','check','uncheck','focus','fill','select','scroll'].includes(a);
   if(a==='check'&&(s.value||s.choices)&&(!bulk||depth!==2||!s.value))invalid();
   if(write)cap.add('page.interact');
   if(a==='open'){
    let u;try{u=new URL(s.url);}catch{invalid();}
    if(depth!==1||raw!==list.at(-1)||u.origin!==workflow.origin||u.username||u.password||u.search||u.hash||u.href!==s.url)invalid();
    cap.add('browser.navigate');
   }
   if(s.action==='forEach'&&!s.receiptKey&&(s.rejectionText||s.postStatus||s.mapDocuments||s.dependentOptions||s.receiptElement||s.confirmationPath||s.attachmentId||s.allowPartial||s.count>20))invalid();
   if(s.receiptKey&&(!bulk||!s.reviewBatch||s.as==='records'||s.value.from!=='records'||s.value.field||
      parameters.length!==1||workflow.inputTypes?.records!=='array'))invalid();
   if(s.reviewBatch){
    const writes=s.steps.filter(x=>['fill','click','check','select'].includes(x?.action));
    if(!s.checkpoint||s.steps.some(x=>!(s.receiptKey?['fill','select','check','click','wait','delay']:['fill','click','wait','delay']).includes(x?.action))||
       s.steps.at(-1)?.when?.is!=='text'||writes.length<2||writes.length*s.count>(s.receiptKey?600:12)||
       writes.some((x,i)=>!x.target?.name||Object.keys(x.target).length!==1||
        (i===writes.length-1?x.action!=='click':!['fill','select','check'].includes(x.action)||x.value?.from!==s.as||!x.value?.field)))invalid();
   }
   if(s.receiptKey){
    const click=s.steps.findIndex(x=>x.action==='click');
    if(click<1||click>20||s.steps.slice(0,click).some(x=>!['fill','check','select'].includes(x.action))||
       !s.steps.slice(0,click).some(x=>x.action==='fill'&&x.value.field===s.receiptKey)||
       s.steps.some(x=>x.choices&&(x.action!=='check'||!Array.isArray(x.choices)||!x.choices.includes(x.target.name)||new Set(x.choices).size!==x.choices.length))||
       new Set(s.steps.slice(0,click+1).map(x=>x.target.name)).size!==click+1||
       !['wait','wait,delay,wait'].includes(s.steps.slice(click+1).map(x=>x.action).join(','))||
       s.steps.slice(click+1).some(x=>x.action==='wait'&&(x.when?.is!=='text'||x.when.value!==s.steps.at(-1).when.value||x.when.value.length>120)))invalid();
    const pattern=s.steps.at(-1).when.value;
    if(/[{}]/.test(pattern.replace('{id}','').replace('{receipt}','')))invalid();
    if(pattern.includes('{id}')&&(pattern.split('{id}').length!==2||pattern.trim()!==pattern))invalid();
    if(pattern.includes('{receipt}')&&(!pattern.includes('{id}')||pattern.split('{receipt}').length!==2))invalid();
    if(s.confirmationPath){
     if(new URL(s.confirmationPath,workflow.origin).pathname!==s.confirmationPath)invalid();
     review.push('Require address path '+s.confirmationPath+' on the same document after submitting.');
    }
    if(s.rejectionText){
     if(s.rejectionText.trim()!==s.rejectionText||s.rejectionText===receiptText(pattern,'{id}')||s.rejectionText==='{id}')invalid();
     review.push('Stop for an exact visible rejection line '+JSON.stringify(s.rejectionText)+'. Reconcile before retrying.');
    }
    if(s.postStatus){
     cap.add('data.read');
     review.push('Require one same-origin main-frame Fetch/XHR POST with status '+s.postStatus+' and matching text. Start Network capture first.');
    }
    if(s.receiptElement)review.push('Require a unique visible confirmation inside #'+s.receiptElement);
    if(s.mapDocuments){
     if(!s.attachmentId)invalid();
     review.push('Choose documents before starting. Match filenames to remaining IDs and share one file per record.');
    }
    if(s.dependentOptions)review.push('Wait up to 5 seconds for each dependent option. Review labels before choices load.');
    if(s.attachmentId){
     if((click+2)*s.count>600)invalid();
     review.push('Choose files for #'+s.attachmentId+' before each submission. Sharing may upload immediately.');
     operations+=2*s.count; // Check for a pre-existing receipt before sharing the file.
    }
    operations+=s.count;
    review.push('Receipt required per record: '+JSON.stringify(receiptText(pattern,s.receiptKey))+'. Review every page of exact writes before execution.');
   }
   if(s.checkpoint&&(depth!==1||workflow.steps.length!==1||!s.value.from||s.steps.some(x=>!['fill','click','wait','assert','delay','check','select','clear','focus','uncheck'].includes(x?.action))||!['wait','assert'].includes(s.steps.at(-1)?.action)))invalid();
   if(a==='extension'&&depth!==1)invalid();
   if(a==='extract')cap.add('data.read');
   operations+=mult*(a==='while'?s.count:s.target&&write?2:1);
   const target=s.target?Object.entries(s.target).map(([k,v])=>['visible','enabled','pick','role'].includes(k)?k+'='+String(v).slice(0,40):k).join(', '):'';
   review.push(n+'. '+a+(s.reviewBatch?' · separate one-time review of every write':'')+(s.checkpoint?' · checkpoint after verified row':'')+(a==='process'?' · '+s.path+' · local code, separate review':'')+(a==='delay'?' '+s.ms+' ms':'')+(a==='extension'?' '+s.extensionId+' v'+s.version+' · page.read · separate confirmation':'')+(s.url?' · end program at '+s.url:'')+(target?' by '+target:'')+(write?' · site input':'')+(s.count?' · up to '+s.count:'')+(s.kind?' · '+s.kind:'')+(s.property?' · '+s.property:'')+' × '+mult);
   if(s.steps){iterations+=mult*s.count;s.steps=visit(s.steps,depth+1,mult*s.count,true);}
   for(const k of ['then','otherwise'])if(s[k])s[k]=visit(s[k],depth+1,mult,loop);
   return s;
  });
 }
 workflow.steps=visit(workflow.steps,1,1,false);
 if(Buffer.byteLength(JSON.stringify(workflow))>65536)invalid();
 if(expanded>workflow.limits.steps||iterations>workflow.limits.iterations||operations>(bulk?1601:100))invalid();
 return {workflow,parameters,capabilities:[...cap].sort(),operationCount:operations,expanded,iterations,review};
}
function read(v,vars){
 if(Object.hasOwn(v,'literal'))return v.literal;
 if(v.join){
  const text=v.join.map(x=>typeof x==='string'?x:read(x,vars)).map(x=>{if(typeof x!=='string')invalid();return x;}).join('');
  if(text.length>512)invalid();return text;
 }
 if(!vars.has(v.from))invalid();
 const x=vars.get(v.from);
 if(!v.field)return x;
 if(!x||typeof x!=='object'||!Object.hasOwn(x,v.field))invalid();
 return x[v.field];
}
function compareValues(c,vars){
 const x=read(c.left,vars),y=read(c.right,vars);
 if(c.op==='eq'||c.op==='ne')return (x===y)===(c.op==='eq');
 if(['empty','nonempty'].includes(c.op))return (x===null||x===''||Array.isArray(x)&&!x.length)===(c.op==='empty');
 if(['contains','starts','ends'].includes(c.op)){
  if(typeof x!=='string'||typeof y!=='string')invalid();
  return c.op==='contains'?x.includes(y):c.op==='starts'?x.startsWith(y):x.endsWith(y);
 }
 if(typeof x!=='number'||typeof y!=='number')invalid();
 return {lt:x<y,le:x<=y,gt:x>y,ge:x>=y}[c.op];
}
function receiptText(pattern,id){
 return pattern.includes('{id}')?pattern.replace('{id}',id):pattern+' ['+id+']';
}
function recordSteps(loop,item){
 if(!loop.receiptKey)return loop.steps;
 const used=new Set();
 return loop.steps.map(s=>{
  if(!s.target)return s;
  let target=s.target,out=s;
  if(s.action==='check'){
   if(!Object.hasOwn(item,s.value.field))invalid();
   const value=item[s.value.field];
   if(s.choices){
    if(!s.choices.includes(value))invalid();
    target={name:value};
    out={action:'check',target,radio:true,breakpoint:s.breakpoint};
   }else{
    if(!['true','false'].includes(value))invalid();
    out={action:value==='true'?'check':'uncheck',target,breakpoint:s.breakpoint};
   }
  }
  if(used.has(target.name))invalid();
  used.add(target.name);
  return out;
 });
}
module.exports={receiptText,recordSteps,safe,compile,read,compareValues};
