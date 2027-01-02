'use strict';
const {CommandError,guard}=require('../../core/commands.cjs');
const workflow=require('../../core/workflows.cjs');
const {currentDataset,commitDataset}=require('../../core/datasets.cjs');
function currentOrigin(tab){try{return new URL(tab.contents.getURL()).origin;}catch{return null;}}
function checkTarget(tab,origin,document,allowInitialNavigation,isActive){
 if(!isActive(tab.id)||tab.private||tab.retiring||tab.contents.isDestroyed()||tab.contents.isCrashed()||!tab.isInteractive()||tab.frameSelection||tab.watch||tab.recorder?.status==='recording')
   throw new CommandError('DENIED','Workflow requires the active visible non-private main-frame tab with DOM watch stopped');
 if(tab.refs.document!==document)throw new CommandError('STALE','Workflow document changed');
 if(!allowInitialNavigation&&currentOrigin(tab)!==origin)throw new CommandError('DENIED','Workflow origin scope changed');
}
const integration=require('../../core/extensions/workflow.cjs');
function createGateway({dialog,owner,authorizeBatch,runs,processRows,reviewResume,executor,store,isActive,state,extensionStore,confirmExtension=async()=>false}){
 function prepare(tab,id,params={}){const input=store.get(id);checkTarget(tab,input.origin,tab.refs.document,input.version===1&&input.steps[0].action==='open',isActive);integration.preflight(extensionStore,input);return workflow.prepare(tab,id,input,Date.now(),params);}
 async function run(tab,id,token,signal){
  const input=store.get(id),p=workflow.consume(tab,id,token,input);
  checkTarget(tab,p.workflow.origin,tab.refs.document,p.workflow.version===1&&p.workflow.steps[0].action==='open',isActive);
  integration.preflight(extensionStore,p.workflow);
  return executePlan(tab,id,p,signal);
 }
 async function fields(tab,request){
  const {compileFields,control}=require('../../core/field-script.cjs');
  const doc=tab.refs.document,origin=request.origin;
  const check=()=>checkTarget(tab,origin,doc,false,isActive);
  check();
  if(executor.jobs.size||executor.recoveries.size||tab.protocolReview||tab.workflowClient)throw new CommandError('BUSY','Finish the active operation');
  const job={name:'workflow run',controller:new AbortController(),operationId:require('node:crypto').randomUUID()};
  const signal=job.controller.signal;
  executor.jobs.set(tab.id,job);
  tab.fieldScriptSignal=signal;
  const expiry=setTimeout(()=>job.controller.abort(),60000);
  try{
   const compiled=request.action==='runFields'?compileFields(request.source,origin):null;
   const elements=require('../../core/elements.cjs');
   const rows=await elements.candidates(tab,doc,signal,500);
   check();guard(signal);
   if(rows.truncated)throw new CommandError('DISCOVERY_LIMIT','Incomplete field scan');
   const unique=new Map();
   for(const row of rows)unique.set(row.name,unique.has(row.name)?null:row);
   if(request.action==='batchFields')return {fields:[...unique.values()].flatMap(row=>{
    if(!row)return [];
    const actions=control(row);
    if(require('./batch.cjs').waitingSelect(row))actions.push('select');
    if(row.tag==='input'&&row.inputType==='radio'&&control({...row,inputType:'checkbox'}).includes('check'))actions.push('radio');
    return actions.filter(action=>['radio','check','fill','select'].includes(action)).map(action=>({name:row.name,action}));
   })};
   if(!compiled)return {fields:[...unique.values()].flatMap(row=>control(row,request.action==='projectFields').map(action=>({name:row.name,action})))};
   const calls=compiled.calls.map(call=>{
    const row=unique.get(call.name);
    if(!control(row).includes(call.action))throw new CommandError('DENIED','Missing, ambiguous or unsupported field');
    return {...call,node:row.backendNodeId,frame:row.frameDocument};
   });
   // Validate every label before the first write. Recheck on dispatch too.
   for(const call of calls){
    if(call.action!=='select')continue;
    const option=await elements.withNode(tab,unique.get(call.name),doc,signal,
     id=>elements.call(tab,doc,signal,id,elements.optionPlan,[call.value]));
    check();guard(signal);
    if(!option)throw new CommandError('INVALID_SCRIPT','Check the dropdown label. Choose one unique, enabled option.');
   }
   const count=calls.length;
   await executePlan(tab,job.operationId,compiled.plan,signal,calls,request.slow);
   if(calls.length)throw new CommandError('DENIED','Incomplete script');
   return {completed:count};
  }finally{
   clearTimeout(expiry);delete tab.fieldCall;delete tab.fieldScriptSignal;
   if(executor.jobs.get(tab.id)===job)executor.jobs.delete(tab.id);
   state();
  }
 }
 async function executePlan(tab,id,p,signal,calls,slow){
  const job=executor.jobs.get(tab.id);
  if(!job||job.name!=='workflow run'||job.controller.signal!==signal)throw new CommandError('DENIED','Workflow must own the active executor lock');
  if([...executor.jobs.values()].some(j=>j!==job&&j.name==='workflow run'))throw new CommandError('BUSY','Another workflow is running');
  const timer=setTimeout(()=>{job.timedOut=true;job.controller.abort();},p.workflow.limits?.ms||workflow.MAX_DURATION);
  tab.workflowScope={origin:p.workflow.origin,postStatus:p.workflow.steps[0]?.postStatus,receiptElement:p.workflow.steps[0]?.receiptElement,confirmationPath:p.workflow.steps[0]?.confirmationPath,receiptLines:!!p.workflow.steps[0]?.receiptKey};job.datasetOwner={producer:'workflow',producerId:id};
  const finish=runs?.begin(calls?'field':'workflow');
  let outcome='failed',batchWrite,mapped;
  try{const status=await workflow.execute(p,tab,signal,{operationId:job.operationId,timedOut:()=>job.timedOut,
   check:(t,origin,doc,allow)=>{t.workflowClient?.authority?.();checkTarget(t,origin,doc,allow,isActive);},
   batch:async(step,items)=>{
    if(!runs||!reviewResume||tab.protocolReview||tab.workflowClient&&(!step.receiptKey||tab.workflowClient.batchSignal!==signal))throw new CommandError('DENIED','Checkpoints require a local workflow');
    if(step.postStatus&&tab.network?.mode!=='capturing')throw new CommandError('DENIED','Start Network capture before running this plan');
    const saved=await runs.checkpoint({id,workflow:p.workflow,inputs:p.inputs},async(next,pending,changed)=>{
     let evidence='';
     if(pending&&!changed&&step.receiptKey){
      const value=require('../../core/program.cjs').receiptText(step.steps.at(-1).when.value,items[next][step.receiptKey]);
      const found=await require('../../core/locators.cjs').test(tab,{is:'text',value},signal,tab.refs.document);
      evidence=found?'Matching text visible on this document. Confirm the destination independently.':'Matching text not visible here. This does not establish that the record is absent.';
     }
     return reviewResume(next,pending,signal,changed,evidence);
    },step.receiptKey?finish?.track:undefined,step.receiptKey?new URL(tab.contents.getURL()).pathname:"");
    if(step.reviewBatch)batchWrite=await require('./batch.cjs').review(tab,step,items,saved.start,signal,authorizeBatch);
    if(step.mapDocuments&&saved.start<items.length){
     mapped=await require('../automation/documents.cjs').chooseMapped(dialog,owner(),p.workflow.origin,step.attachmentId,items.slice(saved.start).map(row=>row[step.receiptKey]),signal);
    }
    return saved;
   },
   processRows:async(path,rows)=>{
    if(!processRows||tab.protocolReview||tab.workflowClient)throw new CommandError('DENIED','Local workflow required');
    return processRows(path,rows,signal);
   },
   extension:async step=>{
    if(tab.protocolReview||tab.workflowClient)throw new CommandError('DENIED','Extension nodes are browser-only');
    return integration.authorize(extensionStore,step,confirmExtension,p.workflow.origin,signal);
   },
   finalize:()=>commitDataset(tab,job,signal),
   pace:slow?850:100,progress:value=>{tab.workflowStatus={...value,workflowId:id};state();},
   invoke:async(op,s,caps)=>{
    guard(s);
    if(tab.protocolReview?.signal===s){
     const review=tab.protocolReview;
     review.check();
     review.method='workflow.run · '+op.name;
     review.ref=op.args[0]?.startsWith('@')?op.args[0]:undefined;
     review.name=review.ref?tab.refs.resolve(review.ref).name:undefined;
    }
    if(!caps.includes(op.cap))throw new CommandError('DENIED','Workflow capability denied');
    if(op.name.startsWith('data ')&&currentDataset(tab,job).origin!==p.workflow.origin)throw new CommandError('DENIED','Dataset is outside the authorized origin');
    if(op.name==='batch attach'){
     if(!batchWrite||!dialog||!owner||!tab.workflowScope.receiptLines)throw new CommandError('DENIED','Missing upload review');
     if(mapped&&!mapped.has(op.args[2]))throw new CommandError('DENIED','File mapping changed');
     await batchWrite.verify();
     const valid=batchWrite(op),origin=tab.workflowScope.origin,documentId=tab.refs.document;
     const check=()=>{
      guard(signal);tab.workflowClient?.authority?.();
      if(!valid())throw new CommandError('DENIED','Attachment review expired');
      checkTarget(tab,origin,documentId,false,isActive);
     };
     check();
     return require('../automation/documents.cjs').perform({method:'page.attach',mapped:mapped?.get(op.args[2]),p:{fieldId:op.args[0]},t:tab,
      scope:{origin,documentId},signal,check,verify:batchWrite.verify,dialog,owner:owner(),label:'Reviewed workflow row '+op.args[1]});
    }
    if(batchWrite&&op.cap==='page.interact'){
     if(op.name==='click')await batchWrite.verify();
     if(op.name==='select')await batchWrite.reviewReplacement(op,async(name,value)=>{
      const answer=await dialog.showMessageBox(owner(),{type:'warning',signal,title:'Review replacement dropdown',
       message:'The website replaced this control. Select the listed option once?',
       detail:p.workflow.origin+' · Tab '+tab.id+'\n'+JSON.stringify(name)+' → '+JSON.stringify(value),
       buttons:['Cancel','Select once'],defaultId:0,cancelId:0});
      return answer.response===1;
     });
     if(op.name==='select')await batchWrite.bindOption(op);
     const valid=batchWrite(op);
     tab.fieldCall={signal,verb:op.name,id:op.args[0],document:tab.refs.document,origin:p.workflow.origin,valid};
    }
    if(calls&&op.name!=='locator find'){
     const call=calls.shift(),row=tab.refs.resolve(op.args[0]);
     if(!call||call.action!==op.name||call.value!==op.args[1]||call.name!==row.name||
        call.node!==row.backendNodeId||call.frame!==row.frameDocument||
        !require('../../core/field-script.cjs').control(row).includes(op.name))
      throw new CommandError('STALE','Script target changed');
     tab.fieldCall={signal,verb:op.name,id:op.args[0],document:tab.refs.document,origin:p.workflow.origin};
    }
    job.allowNavigation=Boolean(op.navigation);
    try{return await executor.invoke(tab,op.name,op.args,s,caps);}
    finally{delete tab.fieldCall;job.allowNavigation=false;}
   }
  });if(status.status!=='completed')throw new CommandError('DENIED','Workflow did not complete');outcome='completed';return status;}finally{finish?.(job.timedOut?'timeout':signal.aborted?'cancelled':outcome);clearTimeout(timer);job.datasetStage=null;job.datasetOwner=null;tab.workflowScope=null;job.allowNavigation=false;state();}
 }
 function navigationAllowed(tab,url,isMainFrame=true){
  if(!tab.workflowScope||!isMainFrame)return true;
  const job=executor.jobs.get(tab.id);
  let origin;try{origin=new URL(url).origin;}catch{return false;}
  return job?.name==='workflow run'&&job.allowNavigation===true&&origin===tab.workflowScope.origin;
 }
 return {prepare,run,fields,navigationAllowed};
}
module.exports={createGateway,checkTarget};
