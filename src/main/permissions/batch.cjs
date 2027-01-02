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
// Run in the isolated element world. Return a boolean, never field contents.
// Observe only the validity flags of controls in this approved row. The
// browser never returns validation messages, field contents or other forms.
function invalidControl(){
 return this.isConnected&&this.ownerDocument===document&&
  (this.validity?.customError===true||['true','grammar','spelling'].includes(this.getAttribute('aria-invalid')?.toLowerCase()));
}
async function invalidAfterSubmit(tab,signal,rows,check){
 const e=require('../../core/elements.cjs'),doc=tab.refs.document;
 for(const row of rows){
  guard(signal);if(!check())deny();
  const invalid=await e.withNode(tab,row,doc,signal,id=>e.call(tab,doc,signal,id,invalidControl.toString()));
  guard(signal);if(!check())deny();
  if(invalid)throw new CommandError('FORM_INVALID','A reviewed field was marked invalid. Check the pending record.');
 }
}
function unchanged(verb,value,radio,submission){
 if(!this.isConnected||this.ownerDocument!==document||this.matches(':disabled')||
    this.closest('[inert],[aria-disabled="true"]')||this.validity?.valid===false)return false;
 if(verb==='fill')return this.localName==='input'&&['text','search'].includes(this.type)&&this.value===value;
 if(verb==='select')return this.localName==='select'&&!this.multiple&&this.selectedOptions.length===1&&
  this.selectedOptions[0].label===value&&!this.selectedOptions[0].matches(':disabled');
 return this.localName==='input'&&this.type===(radio?'radio':'checkbox')&&
  typeof submission==='string'&&this.value===submission&&!this.indeterminate&&this.checked===(verb==='check');
}
// Only the main process sees the bounded option value. Never log or persist it.
function choiceValue(){
 return this.isConnected&&this.localName==='input'&&['radio','checkbox'].includes(this.type)&&
  this.value.length<=1024?this.value:null;
}
function optionValue(label){
 if(!this.isConnected||this.multiple||this.options.length>100)return null;
 const matches=Array.from(this.options).filter(o=>o.label===label&&!o.matches(':disabled'));
 return matches.length===1&&matches[0].value.length<=1024?matches[0].value:null;
}
async function readOption(tab,row,signal,label){
 const e=require('../../core/elements.cjs'),doc=tab.refs.document;
 return e.withNode(tab,row,doc,signal,id=>e.call(tab,doc,signal,id,optionValue.toString(),[label]));
}
async function verifyFields(tab,signal,completed,check){
 const e=require('../../core/elements.cjs'),doc=tab.refs.document;
 for(const {row,verb,value,radio,option} of completed){
  guard(signal);
  if(!check())deny();
  const valid=await e.withNode(tab,row,doc,signal,async id=>{
   const live=await e.call(tab,doc,signal,id,e.inspect,[false]);
   if(live.tag!==row.tag||live.inputType!==row.inputType||!live.connected||!live.enabled||!live.visible||live.sensitive||live.protocolRestrictedName||live.readOnly)return false;
   if(await e.call(tab,doc,signal,id,invalidControl.toString())===true)
    throw new CommandError('FORM_INVALID','Correct the marked field before continuing.');
   if(verb==='select'&&(typeof option!=='string'||await e.call(tab,doc,signal,id,optionValue.toString(),[value])!==option))return false;
   return e.call(tab,doc,signal,id,unchanged.toString(),[verb,value??null,!!radio,option??null]);
  });
  if(!valid)throw new CommandError('FIELD_CHANGED','A reviewed field changed or failed validation. Check the current record.');
 }
 guard(signal);if(!check())deny();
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
  let value,option;
  if(s.action==='fill'||s.action==='select'){
   if(!item||!Object.hasOwn(item,s.value.field))deny();
   value=item[s.value.field];
   if(typeof value!=='string'||!value.trim()||value.length>120||/\p{C}/u.test(value))deny();
  }
  if(step.receiptKey&&['check','uncheck'].includes(s.action)){
   const e=require('../../core/elements.cjs'),doc=tab.refs.document;
   if(!options.has(row.backendNodeId)){
    const initial=await e.withNode(tab,row,doc,signal,id=>e.call(tab,doc,signal,id,choiceValue.toString()));
    if(typeof initial!=='string')deny();
    options.set(row.backendNodeId,initial);
   }
   option=options.get(row.backendNodeId);
  }
  if(s.action==='select'&&!step.dependentOptions){
   const key=JSON.stringify([name,value]);
   if(!options.has(key)){
    const e=require('../../core/elements.cjs'),doc=tab.refs.document;
    if(!await e.withNode(tab,row,doc,signal,id=>e.call(tab,doc,signal,id,e.optionPlan,[value])))deny();
    const initial=await readOption(tab,row,signal,value);
    if(typeof initial!=='string')deny();
    options.set(key,initial);
   }
   option=options.get(key);
  }
  expected.push({option,radio:s.radio,name:row.name,verb:s.action,node:row.backendNodeId,frame:row.frameDocument,frameId:row.frameId,value});
 }
 const check=await authorize(tab,expected,signal,step.receiptKey?writes.length:0);
 let attached=false;
 const completed=[];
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
  if(op.name==='click'){
   if(step.receiptKey&&tab.workflowScope){
    const rows=completed.map(c=>c.row);
    tab.workflowScope.checkInvalid=()=>invalidAfterSubmit(tab,signal,rows,check);
   }
   completed.length=0;
  }
  else if(step.receiptKey)completed.push({row,verb:op.name,value:next.value,radio:next.radio,option:next.option});
  return check;
 };
 consume.verify=async()=>{
  if(!step.receiptKey)return;
  if(completed.length!==writes.length-1||expected[0]?.verb!=='click')deny();
  await verifyFields(tab,signal,completed,check);
 };
 consume.bindOption=async op=>{
  const next=expected[0],row=tab.refs.resolve(op.args[0]);
  if(!check()||next?.verb!=='select'||row.backendNodeId!==next.node||!permitted(row,'select'))deny();
  const value=await readOption(tab,row,signal,next.value);
  if(typeof value!=='string'||next.option!==undefined&&next.option!==value)
   throw new CommandError('FIELD_CHANGED','Dropdown value changed');
  next.option=value;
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
module.exports={review,waitingSelect,verifyFields,unchanged,optionValue,invalidControl};
