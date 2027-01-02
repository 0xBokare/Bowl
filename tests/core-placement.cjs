'use strict';
// Measure native creation, overlay paint and teardown, not just layout serialization.
const {app,BrowserWindow}=require('electron');
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
app.setPath('userData',fs.mkdtempSync(path.join(os.tmpdir(),'core-placement-')));
require('../src/main.cjs');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(f){
 for(let i=0;i<200;i++){try{if(await f())return;}catch{}await wait(50);}
 throw Error('Native surface not ready');
}
async function measure(){
 await app.whenReady();
 const w=BrowserWindow.getAllWindows()[0],ui=s=>w.webContents.executeJavaScript(s);
 const call=(key,...args)=>ui('window.zero.'+key+'(...'+JSON.stringify(args)+')');
 const mode=mode=>call('layout',{action:'mode',kind:'workspace',mode});
 const overlay=()=>w.contentView.children.find(v=>v.webContents?.getURL().includes('toolWindow=workspace'));
 await until(()=>ui('!!document.querySelector("#tabs button")'));
 const base=await call('getState'),tab=base.tabs.find(t=>t.id===base.active);
 const memory=()=>app.getAppMetrics().map(m=>[m.type,m.memory.workingSetSize,m.cpu.percentCPUUsage]);
 const before=memory(),start=performance.now();
 await call('layout',{action:'tool',tool:'datasets'});
 for(let n=0;n<100;n++){
  await mode('docked');
  await until(()=>ui('!!document.querySelector(".dataset-grid")'));
  await mode('overlay');
  await until(()=>overlay()?.getVisible()&&overlay().webContents.executeJavaScript('!!document.querySelector(".dataset-grid")'));
  await call('settingsPage','privacy',{tabId:tab.id,documentId:tab.document});
  await until(()=>ui('!!document.querySelector("#viewport .preferences")'));
  const current=await call('getState');
  assert.notEqual(current.active,base.active);
  assert.equal(current.layout.workspace,'overlay');
  assert((await call('command','tab close '+current.active)).ok);
  assert.equal((await call('getState')).active,base.active);
  await mode('docked');
  await until(()=>!overlay()&&ui('!!document.querySelector(".dataset-grid")'));
  await mode('hidden');
  await until(()=>ui('!document.querySelector(".dataset-grid")'));
  if(n%20===19)console.log('CORE_PROGRESS',n+1);
 }
 await call('layout',{action:'tool',tool:'workflows'});
 await mode('docked');
 const draft={action:'workflow-draft',tabId:tab.id,documentId:tab.document};
 await until(()=>ui('!!document.querySelector("[aria-label=\\"Workflow templates\\"]")'));
 assert.equal(await call('project',{...draft,text:'synthetic unsaved draft'}),true);
 assert.equal(await call("project",{...draft,automatic:true,text:"automatic draft"}),true);
 await mode('overlay');
 await until(()=>overlay()?.getVisible()&&overlay().webContents.executeJavaScript('!!document.querySelector("[aria-label=\\"Workflow templates\\"]")'));
 await until(()=>overlay().webContents.executeJavaScript('document.querySelector(".workflow-editor")?.value==="automatic draft"'));
 const transfer=q=>overlay().webContents.executeJavaScript('window.zero.project('+JSON.stringify(q)+')');
 assert.equal(await transfer(draft),'synthetic unsaved draft');
 await assert.rejects(transfer({...draft,documentId:'other-document'}));
 await transfer({...draft,text:''});
 await mode('docked');
 assert.equal(await call('project',draft),null);
 console.log('WORKFLOW_TRANSFER_PASS');
 const sample=path.join(__dirname,'../examples/registration/hundred.csv');
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),'bowl-disk-'));
 const {dialog}=require('electron'),original=dialog.showOpenDialog;
 try{
  dialog.showOpenDialog=async(_,opts)=>({canceled:false,filePaths:[opts.properties.includes('openFile')?sample:folder]});
  const result=await call('project',{action:'partition',unique:'roll_number',sort:'score',descending:true,search:'',delimiter:','});
  assert.equal(result.kept,100);
  assert.equal(result.parts,1);
  const first=fs.readFileSync(path.join(folder,result.folder,'part-00000001.jsonl'),'utf8').split('\n')[0];
  assert.equal(JSON.parse(first).score,'100');
  console.log('NATIVE_DISK_PASS');
 }finally{dialog.showOpenDialog=original;fs.rmSync(folder,{recursive:true,force:true});}
 const elapsedMs=Math.round(performance.now()-start);
 await wait(3000);
 assert.equal((await call('getState')).tabs.length,base.tabs.length);
 console.log('CORE_PLACEMENT_PASS',JSON.stringify({cycles:100,elapsedMs,before,after:memory()}));
 app.exit(0);
}
measure().catch(e=>{console.error(e);app.exit(1);});
