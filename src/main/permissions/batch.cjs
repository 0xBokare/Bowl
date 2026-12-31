'use strict';
const {CommandError,guard}=require('../../core/commands.cjs');
const {control}=require('../../core/field-script.cjs');
const {resolve}=require('../../core/locators.cjs');
const deny=()=>{throw new CommandError('DENIED','Reviewed batch changed or unavailable. Check the last receipt.');};
function permitted(row,verb,radio=false){
 if(row.frameDepth!==0||row.nameTruncated||!row.name||row.name.length>120||/\p{C}/u.test(row.name)||
    row.sensitive||row.protocolRestrictedName||!row.visible||!row.enabled||!row.frameDocument||
    !Number.isSafeInteger(row.backendNodeId))return false;
 if(radio)return verb==='check'&&row.tag==='input'&&row.inputType==='radio'&&!row.readOnly;
 return verb==='click'?row.tag==='button'&&row.type==='button':['fill','select','check','uncheck'].includes(verb)&&control(row).includes(verb);
}
function waitingSelect(row){
 return row?.tag==='select'&&!row.enabled&&permitted({...row,enabled:true,supportedActions:['select']},'select');
}
async function review(tab,step,items,start,signal,authorize,lookup=resolve){
 const actions=steps=>steps.filter(s=>['fill','click','select','check','uncheck'].includes(s.action));
 const writes=actions(step.steps);
 if(tab.private||tab.protocolReview||tab.workflowClient&&(!step.receiptKey||tab.workflowClient.batchSignal!==signal)||!authorize||!writes.length||
    (items.length-start)*writes.length>(step.receiptKey?600:12)||start>items.length)deny();
 if(step.receiptKey){
  if(writes.length<2||writes.length>21||items.length>100||!step.reviewBatch||!step.checkpoint)deny();
  const ids=items.map(item=>item?.[step.receiptKey]);
  if(!items.length||items.length>step.count||!step.allowPartial&&items.length!==step.count||new Set(ids).size!==items.length||
   ids.some(v=>typeof v!=='string'||!/^[a-zA-Z0-9_-]{1,48}$/.test(v)))deny();
 }
 if(items.length===start)return ()=>deny();
 const expected=[];
 const fields=new Map(),options=new Map();
 for(const item of items.slice(start))for(const s of actions(require('../../core/program.cjs').recordSteps(step,item))){
  const name=s.target.name;
  if(!fields.has(name)){
   if(fields.size>=64)deny();
   const [found]=await lookup(tab,s.target,signal,true);
   fields.set(name,found);
  }
  const row=fields.get(name);
  if(!row||name!==row.name||!(permitted(row,s.action,s.radio)||step.dependentOptions&&s.action==='select'&&waitingSelect(row)))deny();
  let value;
  if(s.action==='fill'||s.action==='select'){
   if(!item||!Object.hasOwn(item,s.value.field))deny();
   value=item[s.value.field];
   if(typeof value!=='string'||!value.trim()||value.length>120||/\p{C}/u.test(value))deny();
  }
  if(s.action==='select'&&!step.dependentOptions){
   const key=JSON.stringify([name,value]);
   if(!options.has(key)){
    const e=require('../../core/elements.cjs'),doc=tab.refs.document;
    if(!await e.withNode(tab,row,doc,signal,id=>e.call(tab,doc,signal,id,e.optionPlan,[value])))deny();
    options.set(key,true);
   }
  }
  expected.push({radio:s.radio,name:row.name,verb:s.action,node:row.backendNodeId,frame:row.frameDocument,frameId:row.frameId,value});
 }
 const check=await authorize(tab,expected,signal,step.receiptKey?writes.length:0);
 let attached=false;
 const consume=op=>{
  if(step.attachmentId&&op.name==='batch attach'){
   if(attached||expected[0]?.verb!=='click'||op.args[0]!==step.attachmentId||!check())deny();
   attached=true;
   return check;
  }
  if(op.name==='click'&&step.attachmentId){
   if(!attached)deny();
   attached=false;
  }
  guard(signal);
  const next=expected.shift(),row=tab.refs.resolve(op.args[0]);
  if(!next||!check()||next.verb!==op.name||next.value!==op.args[1]||!permitted(row,op.name,next.radio)||!!next.radio!==!!tab.workflowTarget?.radio||
    row.name!==next.name||row.backendNodeId!==next.node||row.frameId!==next.frameId||row.frameDocument!==next.frame)deny();
  return check;
 };
 consume.reviewReplacement=async(op,confirm)=>{
  const next=expected[0],row=tab.refs.resolve(op.args[0]);
  if(!step.dependentOptions||op.name!=='select'||next?.node===row.backendNodeId)return;
  if(!check()||next?.verb!=='select'||row.name!==next.name||op.args[1]!==next.value||
    row.frameDocument!==next.frame||row.frameId!==next.frameId||!permitted(row,'select'))deny();
  if(!await confirm(row.name,next.value)||!check())deny();
  guard(signal);
  next.node=row.backendNodeId;
 };
 return consume;
}
module.exports={review,waitingSelect};
