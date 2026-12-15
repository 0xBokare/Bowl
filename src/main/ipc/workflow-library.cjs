'use strict';
const {z}=require('zod');
const fs=require('node:fs/promises');
const {validate,MAX_BYTES}=require('../../core/workflows.cjs');
const id=z.string().uuid();
const request=z.discriminatedUnion('action',[
 z.strictObject({action:z.literal('list')}),
 z.strictObject({action:z.literal('recording')}),
 z.strictObject({action:z.literal('save'),id:id.nullable(),workflow:z.unknown()}),
 z.strictObject({action:z.literal('delete'),id}),
 z.strictObject({action:z.literal('import')}),
 z.strictObject({action:z.literal('export'),id})
]);
function registerWorkflowLibrary({ipcMain,win,dialog,executor,current,store,recording,isTrusted}){
 ipcMain.handle('zero:workflow-library',async(e,input)=>{
  if(!isTrusted(e))throw Error('Untrusted IPC sender');
  const req=request.parse(input),tab=current();
  if(tab.private||tab.retiring)throw Error('Workflow library unavailable in private or recovering tab');
  if(req.action==='list')return store.list();
  if(req.action==='recording')return recording(tab);
  if(executor.jobs.size||executor.recoveries.size)throw Error('Finish active browser operations before changing workflow library');
  if(req.action==='save')return store.save(req.id,req.workflow);
  if(req.action==='delete')return store.remove(req.id);
  if(req.action==='import'){
   const selected=await dialog.showOpenDialog(win,{title:'Import workflow JSON (review before running)',properties:['openFile'],filters:[{name:'Zero workflow JSON',extensions:['json']}]});
   if(selected.canceled||selected.filePaths.length!==1)return null;
   if(current()!==tab||tab.private||tab.retiring)throw Error('Active tab changed');
   const handle=await fs.open(selected.filePaths[0],'r');let buffer;
   try{const info=await handle.stat();if(!info.isFile()||info.size>MAX_BYTES)throw Error('Invalid workflow file');buffer=Buffer.alloc(MAX_BYTES+1);const {bytesRead}=await handle.read(buffer,0,buffer.length,0);if(bytesRead>MAX_BYTES)throw Error('Workflow file too large');buffer=buffer.subarray(0,bytesRead);}finally{await handle.close();}
   if(current()!==tab||tab.private||tab.retiring)throw Error('Active tab changed');
   return store.save(null,validate(JSON.parse(buffer.toString('utf8'))));
  }
  const workflow=store.get(req.id);
  const selected=await dialog.showSaveDialog(win,{title:'Export workflow definition (review for sensitive data)',defaultPath:'zero-workflow.json',filters:[{name:'JSON',extensions:['json']}]});
  if(selected.canceled||!selected.filePath)return null;
  if(current()!==tab||tab.private||tab.retiring)throw Error('Active tab changed');
  await fs.writeFile(selected.filePath,JSON.stringify(workflow,null,2)+'\n',{encoding:'utf8',mode:0o600});
  return true;
 });
}
module.exports={registerWorkflowLibrary};
