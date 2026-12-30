'use strict';
const {CommandError,guard}=require('../../core/commands.cjs');
const {control}=require('../../core/field-script.cjs');
const {resolve}=require('../../core/locators.cjs');
const deny=()=>{throw new CommandError('DENIED','Reviewed batch changed or unavailable. Check the last receipt.');};
function permitted(row,verb){
 if(row.frameDepth!==0||row.nameTruncated||!row.name||row.name.length>120||/\p{C}/u.test(row.name)||
    row.sensitive||row.protocolRestrictedName||!row.visible||!row.enabled||!row.frameDocument||
    !Number.isSafeInteger(row.backendNodeId))return false;
 return verb==='click'?row.tag==='button'&&row.type==='button':verb==='fill'&&control(row).includes('fill');
}
async function review(tab,step,items,start,signal,authorize,lookup=resolve){
 const writes=step.steps.filter(s=>s.action==='fill'||s.action==='click');
 if(tab.private||tab.protocolReview||tab.workflowClient&&(!step.receiptKey||tab.workflowClient.batchSignal!==signal)||!authorize||!writes.length||
    (items.length-start)*writes.length>(step.receiptKey?600:12)||start>items.length)deny();
 if(step.receiptKey){
  if(writes.length<2||writes.length>6||items.length>100||!step.reviewBatch||!step.checkpoint)deny();
  const ids=items.map(item=>item?.[step.receiptKey]);
  if(items.length!==step.count||new Set(ids).size!==items.length||
   ids.some(v=>typeof v!=='string'||!/^[a-zA-Z0-9_-]{1,48}$/.test(v)))deny();
 }
 if(items.length===start)return ()=>deny();
 const expected=[];
 const fields=[];
 for(const s of writes){
  const [row]=await lookup(tab,s.target,signal,true);
  if(!permitted(row,s.action)||s.target.name!==row.name)deny();
  fields.push(row);
 }
 for(const item of items.slice(start))for(const [i,s] of writes.entries()){
  const row=fields[i];
  let value;
  if(s.action==='fill'){
   if(!item||!Object.hasOwn(item,s.value.field))deny();
   value=item[s.value.field];
   if(typeof value!=='string'||!value.trim()||value.length>120||/\p{C}/u.test(value))deny();
  }
  expected.push({name:row.name,verb:s.action,node:row.backendNodeId,frame:row.frameDocument,frameId:row.frameId,value});
 }
 const check=await authorize(tab,expected,signal,step.receiptKey?writes.length:0);
 return op=>{
  guard(signal);
  const next=expected.shift(),row=tab.refs.resolve(op.args[0]);
  if(!next||!check()||next.verb!==op.name||next.value!==op.args[1]||!permitted(row,op.name)||
    row.name!==next.name||row.backendNodeId!==next.node||row.frameId!==next.frameId||row.frameDocument!==next.frame)deny();
  return check;
 };
}
module.exports={review};
