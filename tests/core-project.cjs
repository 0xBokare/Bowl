'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
module.exports=async function({root,origin,launcher,main,call,dialog,w,focus,until}){
 const examples=path.join(__dirname,'../examples/registration');
 const rows=fs.readFileSync(path.join(examples,'hundred.csv'),'utf8');
 fs.writeFileSync(path.join(root,'hundred.csv'),rows);
 const open=async name=>{
  const url=origin+'/registration/'+name;
  await focus();assert((await call('command','open '+url)).ok);
  return until(()=>w.contentView.children.find(v=>v.webContents&&!v.webContents.isDestroyed()&&v.webContents.getURL()===url&&v.webContents.getTitle()===(name.startsWith('enrol.')?'Practice enrolment':'Practice registration'))?.webContents,'batch target');
 };
 let reviews=0,replacements=0,combine=false;
 dialog.showMessageBox=async(_,q)=>{
  if(combine&&q.title==='Bowl automation navigation'){
   assert(q.detail.includes(origin+'/registration/stage-two'));
   assert.equal(q.buttons[2],'Allow and request pairing');
   return {response:2};
  }
  if(combine&&q.title==='Bowl next document')throw Error('Unexpected repeated pairing prompt');
  if(q.title==='Review replacement dropdown'&&q.detail.includes(origin)&&q.detail.includes('Subject')){replacements++;return {response:1};}
  if(q.title==='Review receipt batch'&&q.detail.includes(origin)){reviews++;return {response:1};}
  if(['Review mapped uploads','Run saved script?','Bowl reviewed records','Bowl document operation','Bowl automation navigation','Bowl next document'].includes(q.title)&&
     (q.detail.includes(origin)||q.message.includes(origin)))return {response:1};
  throw Error('Unexpected dialog '+q.title);
 };
 async function launch(file,args,stages=1){
  await focus();
  const child=require('node:child_process').spawn(path.resolve(__dirname,'../bin/bowl'),['-a','-s',file,'--json',...args],{
   cwd:root,env:{...process.env,BOWL_APPIMAGE:launcher,TEST_ELECTRON:process.execPath,TEST_MAIN:main},stdio:['ignore','pipe','inherit']});
  let output='',closed=false;child.stdout.on('data',chunk=>output+=chunk);
  const exited=new Promise(resolve=>child.once('close',code=>{closed=true;resolve(code);}));
  for(let i=0;i<stages;i++){
   const approval=await until(async()=>{assert(!closed,output);return (await call('automationServer',{action:'status'})).pending[0];},'project approval '+file);
   if(combine&&i===1)assert.equal(approval.pairedAddress,origin+'/registration/stage-two');
   assert.equal(approval.target.origin,origin);await focus();await call('automationServer',{action:'approve',id:approval.id,allow:true});
  }
  assert.equal(await exited,0,output);
 }
 let mappings=0;
 dialog.showOpenDialog=async(_,q)=>{
  assert(q.title.includes(origin)&&q.title.includes('#document'));
  if(q.title.includes('ID.ext')){
   const files=(mappings++===0?['S3','S1']:['S4']).map(id=>path.join(root,id+'.txt'));
   for(const file of files)fs.writeFileSync(file,'synthetic');
   return {filePaths:files,canceled:false};
  }
  return {filePaths:[path.join(root,'hundred.csv')],canceled:false};
 };
 fs.copyFileSync(path.join(examples,'enrol-data.json'),path.join(root,'enrol-data.json'));
 for(const ext of ['py','mjs']){
  const file='enrol.'+ext,guest=await open(file);
  const workflow={...require('../examples/registration/enrol.json'),origin,name:'Mixed form '+ext};
  if(ext==='py')workflow.steps=workflow.steps.map(loop=>({...loop,attachmentId:'document'}));
  if(ext==='mjs'){
   await guest.executeJavaScript(`(()=>{
    document.querySelector('select').disabled=true;
    document.querySelector('[name=student]').addEventListener('input',()=>{
     const old=document.querySelector('select'),next=old.cloneNode(true);
     next.disabled=true;old.replaceWith(next);
     setTimeout(()=>{next.disabled=false;},250);
    });
   })()`);
   workflow.steps=structuredClone(workflow.steps);
   workflow.steps[0].attachmentId='document';workflow.steps[0].mapDocuments=true;
   workflow.steps[0].receiptElement="results";workflow.steps[0].dependentOptions=true;
   workflow.steps[0].confirmationPath='/registration/'+file;
   workflow.steps[0].steps.at(-1).when.value='Ticket {id} code {receipt}';
  }
  const saved=await call('workflowLibrary',{action:'save',id:null,workflow});
  fs.writeFileSync(path.join(root,file),fs.readFileSync(path.join(examples,file),'utf8').replace('http://127.0.0.1:8766',origin));
  reviews=0;
  await launch(file,['-d','enrol-data.json','--',saved.id,'--skip-invalid'],2);
  assert.equal(reviews,2);
  if(ext==='mjs')assert.equal(replacements,3);
  assert.deepEqual(await guest.executeJavaScript('Array.from(document.querySelectorAll("section p"),e=>[e.textContent,e.dataset.record])'),[
   ['Accepted S1','Science/true/Morning'],['Accepted S3','Arts/false/Afternoon'],['Accepted S4','Science/true/Morning']]);
  assert.deepEqual(await guest.executeJavaScript('Array.from(document.querySelectorAll("section p"),e=>e.dataset.document)'),ext==='py'?Array(3).fill('hundred.csv'):['S1.txt','S3.txt','S4.txt']);
  const log=fs.readFileSync(path.join(root,ext==='py'?'enrol-python.jsonl':'enrol-node.jsonl'),'utf8').trim().split('\n').map(JSON.parse);
  assert.deepEqual(log.filter(r=>r.status==='confirmed').map(r=>r.row),[1,3,4]);
  assert.deepEqual(log.filter(r=>r.status==='invalid').map(r=>r.row),[2]);
  console.log('MIXED_BATCH_PASS',ext);
  if(ext==='mjs'){
   await guest.executeJavaScript(`(()=>{
    window.submitClicks=0;
    document.querySelector('button').addEventListener('click',()=>window.submitClicks++);
    document.querySelector('[value=Afternoon]').addEventListener('change',()=>{
     document.querySelector('[name=student]').value='altered';
    });
   })()`);
   const changed=structuredClone(require('../examples/registration/enrol.json'));
   changed.origin=origin;changed.name='Stop on field reset';changed.steps[0].dependentOptions=true;
   const plan=await call('workflowLibrary',{action:'save',id:null,workflow:changed});
   fs.writeFileSync(path.join(root,'changed.mjs'),`
    import {Browser} from '@bowl/sdk';
    const browser=await Browser.current(['metadata','discover','extract','interact']);
    try{
     const op=await browser.runBatch('${plan.id}',[{student:'S5',subject:'Arts',bus:'false',slot:'Afternoon'}]);
     await op.result.then(()=>{throw Error('Unexpected success');},error=>{if(!error.code)throw error;});
    }finally{await browser.disconnect();}
   `);
   await launch('changed.mjs',[]);
   assert.deepEqual(await guest.executeJavaScript(`[document.querySelector('[name=student]').value,window.submitClicks,document.querySelectorAll('section p').length]`),['altered',0,3]);
   console.log('CHANGED_FIELD_STOP_PASS');
   await guest.executeJavaScript(`(()=>{
    document.querySelector('[value=Morning]').addEventListener('change',()=>{
     document.querySelector('select').selectedOptions[0].value='wrong-code';
    });
   })()`);
   fs.writeFileSync(path.join(root,'changed-option.mjs'),fs.readFileSync(path.join(root,'changed.mjs'),'utf8').replace("student:'S5'","student:'S6'").replace("slot:'Afternoon'","slot:'Morning'"));
   await launch('changed-option.mjs',[]);
   assert.deepEqual(await guest.executeJavaScript(`[document.querySelector('select').value,document.querySelector('select').selectedOptions[0].label,window.submitClicks,document.querySelectorAll('section p').length]`),['wrong-code','Arts',0,3]);
   console.log('CHANGED_OPTION_STOP_PASS');
   await guest.executeJavaScript(`(()=>{
    document.querySelector('[name=transport]').addEventListener('change',e=>{e.target.value='changed';});
   })()`);
   fs.writeFileSync(path.join(root,'changed-check.mjs'),fs.readFileSync(path.join(root,'changed-option.mjs'),'utf8').replace("student:'S6'","student:'S7'").replace("bus:'false'","bus:'true'"));
   await launch('changed-check.mjs',[]);
   assert.deepEqual(await guest.executeJavaScript(`[document.querySelector('[name=transport]').value,window.submitClicks]`),['changed',0]);
   console.log('CHANGED_CHECK_STOP_PASS');
   const rejected=await open('enrol.reject');
   await rejected.executeJavaScript(`document.querySelector("form").onsubmit=e=>{e.preventDefault();document.querySelector("section").textContent="Rejected S8";};void 0`);
   const denied=structuredClone(changed);denied.name='Check exact rejection';denied.steps[0].rejectionText='Rejected {id}';
   const rule=await call('workflowLibrary',{action:'save',id:null,workflow:denied});
   fs.writeFileSync(path.join(root,'rejected.mjs'),fs.readFileSync(path.join(root,'changed.mjs'),'utf8').replace(plan.id,rule.id).replace("student:'S5'","student:'S8'"));
   await launch('rejected.mjs',[]);
   assert.equal(await rejected.executeJavaScript('document.querySelector("section").textContent'),'Rejected S8');
   assert.equal((await call('command','workflow status')).data.errorCode,'SITE_REJECTED');
   console.log('REJECTION_STOP_PASS');
   const invalid=await open('enrol.invalid');
   await invalid.executeJavaScript(`document.querySelector('form').onsubmit=e=>{e.preventDefault();document.querySelector('[name=student]').setAttribute('aria-invalid','true');};void 0`);
   fs.writeFileSync(path.join(root,'invalid.mjs'),fs.readFileSync(path.join(root,'changed.mjs'),'utf8').replace("student:'S5'","student:'S9'"));
   await launch('invalid.mjs',[]);
   assert.equal(await invalid.executeJavaScript('document.querySelector("[name=student]").getAttribute("aria-invalid")'),'true');
   assert.equal((await call('command','workflow status')).data.errorCode,'FORM_INVALID');
   console.log('FORM_INVALID_PASS');
  }
 }
 for(const ext of ['py','mjs']){
  const file='submit.'+ext,guest=await open(file);
  const workflow={...require('../examples/registration/hundred.json'),origin,name:'Practice batch '+ext};
  const saved=await call('workflowLibrary',{action:'save',id:null,workflow});
  fs.writeFileSync(path.join(root,file),fs.readFileSync(path.join(examples,file),'utf8').replace('http://127.0.0.1:8766',origin));
  reviews=0;await launch(file,['-d','hundred.csv','--',saved.id]);
  assert.equal(reviews,10);
  const receipts=await guest.executeJavaScript('Array.from(document.querySelectorAll("li"),e=>e.textContent).slice(1)');
  assert.deepEqual(receipts,rows.trim().split('\n').slice(1).map(line=>'Registered ['+line.split(',')[0]+']'));
  const log=fs.readFileSync(path.join(root,ext==='py'?'python-batch.jsonl':'node-batch.jsonl'),'utf8');
  assert.equal(JSON.parse(log.trim().split('\n').at(-1)).confirmed,100);
  console.log('SDK_HUNDRED_PASS',ext);
 }
 const doc=await open('evidence');
 dialog.showSaveDialog=async(_,q)=>{
  if(q.title.startsWith('Save download from '))return {filePath:path.join(root,'receipt-download.txt'),canceled:false};
  assert.equal(q.title,'Save reviewed evidence');return {filePath:path.join(root,q.defaultPath),canceled:false};
 };
 dialog.showOpenDialog=async(_,q)=>{
  assert(q.title.includes(origin)&&q.title.includes('#practice'));return {filePaths:[path.join(root,'hundred.csv')],canceled:false};
 };
 fs.writeFileSync(path.join(root,'proof.py'),`
from bowl_sdk import Browser
with Browser.current(capabilities=["metadata","discover","extract","interact","navigate"]) as b:
    p=b.authorized_tab()
    assert p.save_evidence("pdf")["saved"]
    assert p.save_evidence("full")["saved"]
    assert p.save_evidence("element", ref=p.locator("Roster number").one().ref)["saved"]
    p.navigate("${origin}/registration/stage-two")
with Browser.next_stage(expected_path="/registration/stage-two",capabilities=["metadata","discover","interact","navigate"]) as b:
    p=b.authorized_tab()
    assert p.title()=="Practice registration"
    assert p.attach("practice")["count"]==1
    assert p.download("${origin}/receipt.txt")["requested"]
`);
 await launch('proof.py',[],2);
 assert.equal(fs.readFileSync(path.join(root,'bowl-evidence.pdf')).subarray(0,4).toString(),'%PDF');
 for(const name of ['full','element'])assert.equal(fs.readFileSync(path.join(root,'bowl-'+name+'.png')).subarray(0,8).toString('hex'),'89504e470d0a1a0a');
 assert.equal(await doc.executeJavaScript('document.querySelector("#practice").files[0].name'),'hundred.csv');
 await until(()=>fs.existsSync(path.join(root,'receipt-download.txt')),'reviewed download');
 assert.equal(fs.readFileSync(path.join(root,'receipt-download.txt'),'utf8'),'sample receipt');
 console.log('PROJECT_DOCUMENTS_PASS py');
 dialog.showSaveDialog=async(_,q)=>({filePath:path.join(root,q.title.startsWith('Save download from ')?'verified.txt':q.defaultPath),canceled:false});
 const js=await open('js-evidence');
 fs.writeFileSync(path.join(root,'proof.mjs'),`
import {Browser} from '@bowl/sdk';
import assert from 'node:assert/strict';
const b=await Browser.current(['metadata','discover','extract','navigate']);
try {
 const p=b.authorizedTab();
 const row=await p.locator('Roster number').one();
 assert.equal((await p.saveEvidence('element',row.ref)).saved,true);
 await p.navigate('${origin}/registration/stage-two');
} finally {await b.disconnect();}
const next=await Browser.nextStage(['metadata','discover','interact','navigate'],"/registration/stage-two");
try {
 const page=next.authorizedTab();
 assert.equal(await page.title(),'Practice registration');
 assert.equal((await page.attach('practice')).count,1);
 assert.deepEqual(await page.downloadVerified('${origin}/receipt.txt'),{saved:true,suggestedName:'receipt.txt',bytes:14});
} finally {await next.disconnect();}
`);
 fs.unlinkSync(path.join(root,'bowl-element.png'));
 await launch('proof.mjs',[],2);
 assert.equal(fs.readFileSync(path.join(root,'bowl-element.png')).subarray(0,8).toString('hex'),'89504e470d0a1a0a');
 assert.equal(await js.executeJavaScript('document.querySelector("#practice").files[0].name'),'hundred.csv');
 assert.equal(fs.readFileSync(path.join(root,'verified.txt'),'utf8'),'sample receipt');
 console.log('PROJECT_DOCUMENTS_PASS');
 // Exercise the convenience helpers independently of the explicit stage calls.
 for(const ext of ['py','mjs']){
  const guest=await open('fresh-'+ext),script='stage.'+ext;
  fs.writeFileSync(path.join(root,script),ext==='py'?`
from bowl_sdk import Browser
b=Browser.current(capabilities=["metadata","navigate"])
with b.navigate_stage("/registration/stage-two", capabilities=["metadata"]) as p:
    assert p.authorized_tab().title()=="Practice registration"
`:`
import {Browser} from '@bowl/sdk';
const b=await Browser.current(['metadata','navigate']);
const p=await b.navigateStage('/registration/stage-two',['metadata']);
try{if(await p.authorizedTab().title()!=='Practice registration')throw Error('Wrong page');}
finally{await p.disconnect();}
`);
  combine=ext==='mjs';
  await launch(script,[],2);
  combine=false;
  assert.equal(guest.getURL(),origin+'/registration/stage-two');
  console.log('REVIEWED_TRANSITION_PASS',ext);
 }
 if(process.env.BOWL_COMBINED==='30'){
  const guest=await open('combined-0'),start=performance.now(),samples=[];
  const expected=rows.trim().split('\n').slice(1).map(line=>'Registered ['+line.split(',')[0]+']');
  let rounds=0;
  do{
   const ext=rounds%2?'mjs':'py',file='submit.'+ext;
   // Each loopback path is an independent roster with no existing entries.
   if(rounds)await guest.loadURL(origin+'/registration/combined-'+rounds);
   assert.equal(await guest.executeJavaScript('document.querySelectorAll("li").length'),1);
   const workflow={...require('../examples/registration/hundred.json'),origin,name:'Combined '+rounds};
   const saved=await call('workflowLibrary',{action:'save',id:null,workflow});
   reviews=0;await launch(file,['-d','hundred.csv','--',saved.id]);
   assert.equal(reviews,10);
   assert.deepEqual(await guest.executeJavaScript('Array.from(document.querySelectorAll("li"),e=>e.textContent).slice(1)'),expected);
   const status=await call('automationServer',{action:'status'});
   assert.equal(status.pending.length,0);
   const sample={round:++rounds,ext,ms:Math.round(performance.now()-start),mainRSS:process.memoryUsage().rss};
   samples.push(sample);console.log('COMBINED_ROUND',JSON.stringify(sample));
  }while(performance.now()-start<1800000);
  assert(rounds>=2);
  console.log('COMBINED_PASS',JSON.stringify({rounds,receipts:rounds*100,ms:samples.at(-1).ms}));
 }
};
