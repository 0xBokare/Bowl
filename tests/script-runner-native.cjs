'use strict';
const {app,BrowserWindow,dialog}=require('electron');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),os=require('node:os'),assert=require('node:assert/strict');
const root=process.env.BOWL_FIXTURE_PROJECT;
assert(root&&root.startsWith('/tmp/bowl-script-'));
app.setPath('userData',process.env.BOWL_TEST_PROFILE);
require('../src/main.cjs');
async function check(){
 await app.whenReady();
 const w=await until(()=>BrowserWindow.getAllWindows()[0],'main window');
 const ui=code=>w.webContents.executeJavaScript(code);
 const call=(name,arg)=>ui('window.zero.'+name+'('+JSON.stringify(arg)+')');
 function sleep(ms){return new Promise(r=>setTimeout(r,ms));}
 async function until(fn,label){
  for(let i=0;i<200;i++){const v=await fn();if(v)return v;await sleep(100);}
  throw Error('Timeout: '+label);
 }
 const focus=async()=>{w.focus();w.webContents.focus();await until(()=>w.isFocused()&&w.webContents.isFocused(),'focused main renderer');};
 await until(()=>ui('!!window.zero&&!!document.querySelector("#tabs button")'),'renderer');
 const server=http.createServer((_,res)=>{
  if(_.url==='/receipt.txt'){res.setHeader('Content-Type','text/plain');res.setHeader('Content-Disposition','attachment; filename="receipt.txt"');return res.end('sample receipt');}
  if(_.url==='/registration/stage-two'){res.setHeader('Content-Type','text/html');return res.end('<title>Practice registration</title><input type="file" id="practice">');}
  res.setHeader('Content-Type','text/html');res.end(fs.readFileSync(path.join(__dirname,_.url==='/pets'?'../examples/project/pets/site/index.html':_.url.startsWith('/registration/enrol.')?'../examples/registration/site/enrol.html':_.url.startsWith('/registration/')?'../examples/registration/site/index.html':'../examples/classroom/site/index.html')));});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 await focus();
 const origin='http://127.0.0.1:'+server.address().port;
 assert((await call('command','open '+origin+'/')).ok);
 await focus();
 await call('layout',{action:'mode',kind:'workspace',mode:'docked'});
 await call('layout',{action:'tool',tool:'project'});
 await until(()=>ui('!!document.querySelector(".project-workspace")'),'editor');
 // Only synthetic test files. Keep production IPC, document checks and pairing.
 dialog.showOpenDialog=async(_w,q)=>{assert.match(q.title,/project folder/);return {filePaths:[root],canceled:false};};
 for(const name of ['pets.txt','main.py','helpers.py'])fs.copyFileSync(path.join(__dirname,'../examples/project/pets',name),path.join(root,name));
 fs.writeFileSync(path.join(root,'scheduled.py'),'print("scheduled output")\n');
 fs.writeFileSync(path.join(root,'debug.py'),'num = 7\nprint(num * 6)\n');
 for(const name of ['field.py','field.mjs'])fs.writeFileSync(path.join(root,name),'');
 const classroom=path.join(__dirname,'../examples/classroom');
 fs.copyFileSync(path.join(classroom,'students.csv'),path.join(root,'students.csv'));
 fs.writeFileSync(path.join(root,'register.py'),fs.readFileSync(path.join(classroom,'register.py'),'utf8').replace('http://127.0.0.1:8765',origin));
 let launches=0,operations=0,expectedWrites=[],batchReviews=0,resumes=0;
 dialog.showMessageBox=async(_w,q)=>{
  if(q.title==='Run saved script?'&&q.message==='Run local script?'&&q.detail.includes('/scheduled.py'))return {response:1};
  if(q.title==='Run saved script?'&&q.message==='Run local script?'&&q.detail.includes('/debug.py')&&q.detail.includes('Debug at lines 1'))return {response:1};
  if(q.title==='Run saved script?'&&q.message==='Run local script?'&&q.detail.includes('/long.js'))return {response:1};
  if(q.title==='Run saved script?'&&q.detail.includes('Process 2 records via stdin.'))return {response:1};
  if(q.title==='Run saved script?'&&q.detail.includes('Process 5 records via stdin.')&&q.detail.includes('prepare.py'))return {response:1};
  if(q.title==='Bowl local request'&&/^(profiles list|runs list|tabs list|tabs new|tabs close [0-9]+|tabs select [0-9]+)\?$/.test(q.message))return {response:1};
  if(q.title==='Review exact batch'&&q.message==='Authorize 4 writes once?'&&q.detail.includes(origin)&&q.detail.includes('"101"')&&q.detail.includes('"102"')){batchReviews++;return {response:1};}
  if(q.title==='Resume reviewed rows'&&q.message==='Skip 2 completed rows?'){resumes++;return {response:1};}
  if(q.title==='Trust local project?')return {response:1};
  if(q.title==='Run saved script?'&&q.message.includes(origin)){launches++;return {response:1};}
  if(q.title==='Bowl saved program'&&launches===7&&q.message.includes('Practice roster'))return {response:1};
  if(q.title==='Bowl external automation'&&launches>=4&&launches<=7){operations++;return {response:1};}
  if(expectedWrites.length&&q.message==='Allow '+expectedWrites[0]+' on '+origin+'?'&&q.buttons[1]==='Allow &once'){
   expectedWrites.shift();return {response:1};
  }
  console.error('Unexpected dialog',q.message,q.detail);return {response:0};
 };
 await focus();
 const press=async label=>{
  const button='[...document.querySelectorAll(".project-workspace button")].find(b=>b.textContent.trim()==='+JSON.stringify(label)+'&&!b.disabled)';
  await until(()=>ui('!!'+button),label);
  await focus();await ui(button+'.click()');
 };
 await press('Open folder');
 const id=await until(async()=> (await call('project',{action:'state'})).root?.id,'folder open');
 const run={action:'run',active:true,profile:'node',path:'active.mjs',id};
 await assert.rejects(call('project',run));
 await press('Trust project');
 await until(async()=> (await call('project',{action:'state'})).root?.trusted,'trust');
 await call('automationServer',{action:'enable'});
 await until(()=>ui(`!!document.querySelector('[role="treeitem"][title="debug.py"]')`),'debug entry');
 await ui(`document.querySelector('[role="treeitem"][title="debug.py"]').dispatchEvent(new MouseEvent("dblclick",{bubbles:true}))`);
 await until(()=>ui('!!document.querySelector(".cm-bowl-breaks")'),'debug gutter');
 await ui(`document.querySelector('.cm-content').dispatchEvent(new KeyboardEvent('keydown',{key:'F9',code:'F9',bubbles:true,cancelable:true}))`);
 await press('Run File');
 await until(async()=>(await call('localTerminal',{action:'state'})).debug,'entry line paused');
 await focus();await call('localTerminal',{action:'over'});
 await until(async()=>(await call('localTerminal',{action:'state'})).output.includes('Entry · line 2'),'step over');
 await focus();await call('localTerminal',{action:'resume'});
 await until(async()=>{const s=await call('localTerminal',{action:'state'});return !s.running&&s.status==='Exit 0'&&s.output.trim().endsWith('42');},'debug exit');
 console.log('EDITOR_DEBUG_PASS');
 await focus();
 assert(await ui("[...document.querySelectorAll('summary')].some(s=>s.textContent==='Schedule a run')"));
 const savedTime={action:'schedule-draft',name:'tomorrow',id,path:'scheduled.py'};
 const timing={at:Date.now()+60000,seconds:300,files:['debug.py']};
 await call('project',{...savedTime,save:timing});
 const restoredTime=await call('project',savedTime);
 assert.equal(restoredTime.at,timing.at);
 assert.equal(restoredTime.files[0].file,'debug.py');
 assert.equal((await call('project',{action:'scheduled'})).length,0);
 assert.equal((await call('project',{action:'preview',id,path:'debug.py',offset:0})).text,fs.readFileSync(path.join(root,'debug.py'),'utf8'));
 const source=await call('project',{action:'preview',id,path:'debug.py',offset:0});
 const change={action:'edit-copy',id,path:'debug.py',to:'edited.txt',offset:0,revision:source.revision,text:'परीक्षा'};
 assert.equal(await call('project',change),true);
 assert.equal(fs.readFileSync(path.join(root,'edited.txt'),'utf8'),change.text);
 assert.equal(fs.readFileSync(path.join(root,'debug.py'),'utf8'),source.text);
 await assert.rejects(call('project',change));
 await assert.rejects(call('project',{...change,to:'invalid.txt',revision:'stale'}));
 assert(!fs.existsSync(path.join(root,'invalid.txt')));
 console.log('PAGE_COPY_PASS');
 console.log('DRAFT_PREVIEW_PASS');
 const scheduled=await call('project',{action:'run',id,path:'scheduled.py',profile:'python',at:Date.now()+1500});
 await until(async()=> (await call('project',{action:'scheduled'})).some(j=>j.id===scheduled&&j.status==='launched'),'scheduled run');
 await until(async()=>{const s=await call('localTerminal',{action:'state'});return !s.running&&s.status==='Exit 0'&&s.output.trim()==='scheduled output';},'scheduler result');
 console.log('SCHEDULE_PASS');
 async function verify(){
  const pending=await until(async()=> (await call('automationServer',{action:'status'})).pending[0],'pair request');
  assert.deepEqual(pending.capabilities,['metadata']);assert.equal(pending.target.origin,origin);
  await focus();await call('automationServer',{action:'approve',id:pending.id,allow:true});
  await until(()=>ui('document.querySelector("[aria-label=\\"Script output\\"] pre")?.textContent.includes("Local classroom")'),'page title output');
  const result=await until(async()=>{const s=await call('localTerminal',{action:'state'});return !s.running&&s;},'exit');
  assert.equal(result.status,'Exit 0');assert.equal(result.output.trim(),'Local classroom');
  assert(!await ui('!!document.querySelector(".xterm,.native-terminal-host")'));
  await assert.rejects(call('localTerminal',{action:'create',profile:'bash'}));
  await call('localTerminal',{action:'clear'});
 }
 await until(()=>ui(`!!document.querySelector('[role="treeitem"][title="active.mjs"]')`),'script in explorer');
 await ui(`document.querySelector('[role="treeitem"][title="active.mjs"]').dispatchEvent(new MouseEvent("dblclick",{bubbles:true}))`);
 await until(()=>ui('!!document.querySelector(`.editor-controls button[title^="Run with"]`)'),'run controls on the editor toolbar');
 await until(()=>ui('!!document.querySelector(`.cm-content[aria-label="Code editor active.mjs"]`)'),'active script editor');
 await press('Run on active tab');
 await verify();console.log('GUI_RUN_PASS');
 fs.copyFileSync(path.join(classroom,'automation.js'),path.join(root,'automation.js'));
 const launcher=path.join(root,'fixture-launcher');
 fs.writeFileSync(launcher,'#!/bin/sh\nexec "$TEST_ELECTRON" "$TEST_MAIN" "$@"\n',{mode:0o700});
 for(const file of ['active.py','automation.js']){
  const args=file.endsWith('py')?['-a','-s',file]:['run','--active','--script',file];
  const child=require('node:child_process').spawn(path.resolve(__dirname,'../bin/bowl'),[...args,'--json'],{
   cwd:root,env:{...process.env,BOWL_APPIMAGE:launcher,TEST_ELECTRON:process.execPath,TEST_MAIN:__filename},stdio:['ignore','pipe','inherit']});
  let output='';child.stdout.on('data',chunk=>output+=chunk);
  const exited=new Promise(resolve=>child.once('close',resolve));
  await verify();
  assert.equal(await exited,0,output);
  const record=JSON.parse(output);
  assert.equal(record.stdout.trim(),'Local classroom');assert.equal(record.stderr,'');assert.equal(record.truncated,false);
 }
 assert.equal(launches,3);
 console.log('CLI_RUN_PASS');
 await focus();
 await call('project',{...run,profile:'python',path:'register.py',interpreter:path.join(root,'.venv/bin/python')});
 const pending=await until(async()=> (await call('automationServer',{action:'status'})).pending[0],'classroom approval');
 assert.equal(pending.target.origin,origin);
 assert.deepEqual([...pending.capabilities].sort(),['discover','extract','interact','metadata']);
 await focus();const begin=Date.now();
 await call('automationServer',{action:'approve',id:pending.id,allow:true});
 const result=await until(async()=>{const s=await call('localTerminal',{action:'state'});return !s.running&&s;},'classroom exit');
 assert.equal(result.status,'Exit 0',result.output);
 assert.match(result.output,/Verified record 1 of 2\s+Verified record 2 of 2/);
 assert.equal(operations,12);assert(Date.now()-begin>=10000);
 console.log('CLASSROOM_PASS');
 const registration=path.join(__dirname,'../examples/registration');
 for(const file of ['students.csv','prepare.py','registration.py','registration.js']){
  fs.writeFileSync(path.join(root,file),fs.readFileSync(path.join(registration,file),'utf8').replace('http://127.0.0.1:8766',origin));
 }
 const workflow={...require('../examples/registration/roster.json'),origin};
 const saved=await call('workflowLibrary',{action:'save',id:null,workflow});
 fs.writeFileSync(path.join(root,'roster.mjs'),`
 import {Browser} from '@bowl/sdk';
 import {records,prepare} from '@bowl/sdk/records';
 import fs from 'node:fs';
 const rows=prepare(records(fs.readFileSync('students.csv','utf8'),false),${JSON.stringify(require('../examples/registration/registration.json').rules)}).filter(r=>!r.issues.length).map(r=>r.output);
 const b=await Browser.current(['metadata','discover','extract','interact']);
 try{
  const op=await b.runWorkflow('${saved.id}',{inputs:{records:JSON.stringify(rows)}});
  console.log(await op.result);
 } finally {await b.disconnect();}
 `);
 for(const file of ['registration.py','registration.js','roster.mjs']){
  const url=origin+'/registration/'+file;
  await focus();assert((await call('command','open '+url)).ok);
  const page=await until(()=>w.contentView.children.find(v=>v.webContents&&!v.webContents.isDestroyed()&&v.webContents.getURL()===url&&v.webContents.getTitle()==='Practice registration')?.webContents,'registration page');
  await focus();
  const child=require('node:child_process').spawn(path.resolve(__dirname,'../bin/bowl'),['-a','-s',file,'--json',...file.endsWith('mjs')?[]:['-d','students.csv']],{
   cwd:root,env:{...process.env,BOWL_APPIMAGE:launcher,TEST_ELECTRON:process.execPath,TEST_MAIN:__filename},stdio:['ignore','pipe','inherit']});
  let output='',closed=false;child.stdout.on('data',chunk=>output+=chunk);
  const exited=new Promise(resolve=>child.once('close',code=>{closed=true;resolve(code);}));
  const approval=await until(async()=>{assert(!closed,output);return (await call('automationServer',{action:'status'})).pending[0];},'registration approval');
  assert.equal(approval.target.origin,origin);
  await focus();const started=Date.now();
  await call('automationServer',{action:'approve',id:approval.id,allow:true});
  assert.equal(await exited,0,output);
  assert.deepEqual(await page.executeJavaScript('Array.from(document.querySelectorAll("li"),e=>e.textContent)'),['Registered [106]','Registered [101]','Registered [102]']);
  if(!file.endsWith('mjs')){
   assert(Date.now()-started>=10000);
   const report=fs.readFileSync(path.join(root,file.endsWith('py')?'python-report.jsonl':'node-report.jsonl'),'utf8');
   assert.deepEqual(report.trim().split('\n').map(s=>JSON.parse(s).status),['started','confirmed','started','confirmed','ineligible','duplicate','invalid']);
  }
  console.log('REGISTRATION_PASS',file);
 }

 // Exercise the installed SDK executable in a real, isolated test TTY.
 const cliUrl=origin+'/registration/cli';
 await focus();assert((await call('command','open '+cliUrl)).ok);
 const cliPage=await until(()=>w.contentView.children.find(v=>v.webContents&&!v.webContents.isDestroyed()&&v.webContents.getURL()===cliUrl&&v.webContents.getTitle()==='Practice registration')?.webContents,'workflow CLI page');
 fs.writeFileSync(path.join(root,'registration.json'),JSON.stringify({...require('../examples/registration/registration.json'),workflowId:saved.id}));
 await focus();
 const ticket=await call('automationServer',{action:'pair'});
 const cli=require('node:child_process').spawn('script',['-qefc','bowl workflow run registration.json -d students.csv --json','/dev/null'],{
  cwd:root,env:{...process.env,BOWL_SOCKET:ticket.socketPath,BOWL_INSTANCE:ticket.instance,PATH:[path.resolve(__dirname,'../bin'),path.join(root,'node_modules/.bin'),process.env.PATH].join(':')},stdio:'pipe'});
 let transcript='',finished=false;
 const end=new Promise(resolve=>cli.once('close',code=>{finished=true;resolve(code);}));
 cli.stdout.on('data',chunk=>transcript+=chunk);
 try{
  await until(()=>{assert(!finished,'CLI exited before pairing');return transcript.includes('code (hidden)');},'hidden pairing prompt');
  cli.stdin.write(ticket.code+'\n');
  const cliRequest=await until(async()=>{assert(!finished,'CLI exited before approval');return (await call('automationServer',{action:'status'})).pending[0];},'workflow CLI approval');
  assert.equal(cliRequest.target.origin,origin);
  await focus();await call('automationServer',{action:'approve',id:cliRequest.id,allow:true});
  assert.equal(await end,0,transcript.replaceAll(ticket.code,'[redacted]'));
  assert(!transcript.includes(ticket.code));
  assert.match(transcript,/"accepted":2/);
  assert.deepEqual(await cliPage.executeJavaScript('Array.from(document.querySelectorAll("li"),e=>e.textContent)'),['Registered [106]','Registered [101]','Registered [102]']);
  console.log('WORKFLOW_CLI_PASS');
 }finally{if(!finished)cli.kill();}
 for(const file of ['registration.py','registration.js']){
  await focus();
  const child=require('node:child_process').spawn(path.resolve(__dirname,'../bin/bowl'),['-a','-s',file,'--resume','--json'],{
   cwd:root,env:{...process.env,BOWL_APPIMAGE:launcher,TEST_ELECTRON:process.execPath,TEST_MAIN:__filename},stdio:['ignore','pipe','inherit']});
  let output='';child.stdout.on('data',chunk=>output+=chunk);
  const done=new Promise(resolve=>child.once('close',resolve));
  const request=await until(async()=> (await call('automationServer',{action:'status'})).pending[0],'resume permission');
  await focus();await call('automationServer',{action:'approve',id:request.id,allow:true});
  assert.equal(await done,0,output);
  assert.equal(fs.readFileSync(path.join(root,file.endsWith('.py')?'python-report.jsonl':'node-report.jsonl'),'utf8').trim().split('\n').length,7);
 }
 console.log('RESUME_PASS');
 await focus();
 await call('automationServer',{action:'disable'});
 const stopped=await call('automationServer',{action:'status'});
 assert.equal(stopped.enabled,false);
 assert.equal(stopped.resources.connections,0);
 assert.equal(stopped.resources.active,0);
 assert.equal(stopped.resources.pending,0);
 fs.writeFileSync(path.join(root,'long.js'),'console.log("READY");setInterval(()=>{},1000)');
 await focus();
 await call('project',{...run,active:false,path:'long.js'});
 await until(()=>ui('document.querySelector("pre#terminal")?.textContent.includes("READY")'),'long script');
 const keys=(...args)=>require('node:child_process').execFileSync('xdotool',['key',...args],{timeout:3000});
 await ui('document.querySelector("pre#terminal").focus()');
 keys('ctrl+a','ctrl+c');
 await until(()=>ui('getSelection().toString().includes("READY")'),'selection');
 assert.equal((await call('localTerminal',{action:'state'})).running,true);
 await ui('getSelection().removeAllRanges()');
 keys('ctrl+c');
 await until(async()=> (await call('localTerminal',{action:'state'})).status==='Stopped','keyboard stop');
 await focus();
 fs.writeFileSync(path.join(root,'transform.py'),'import sys,json,os\nassert "BOWL_RUN" not in os.environ\nd=json.load(sys.stdin)\nd["rows"]=[r for r in d["rows"] if int(r["marks"])>=40]\nprint(json.dumps(d))');
 await call('layout',{action:'tool',tool:'workflows'});
 await until(()=>ui('!!document.querySelector(".workflow-workspace")'),'studio');
 await focus();
 const processed=await call('project',{action:'process',path:'transform.py',rows:[{marks:'70'},{marks:'38'}]});
 assert.deepEqual(processed,[{marks:'70'}]);
 assert.equal((await call('localTerminal',{action:'state'})).output,'');
 console.log('HYBRID_PASS');
 const integrated=await call('workflowLibrary',{action:'save',id:null,workflow:{...workflow,name:'Reviewed local step',steps:[
  {action:'process',path:'transform.py',value:{from:'records'},as:'eligible'},
  {action:'forEach',value:{from:'eligible'},as:'item',count:1,steps:[{action:'assert',when:{left:{from:'item',field:'marks'},op:'eq',right:{literal:'70'}}}]}
 ]}});
 const args=JSON.stringify(JSON.stringify({records:JSON.stringify([{marks:'70'},{marks:'38'}])}));
 const approved=await call('command','workflow prepare '+integrated.id+' '+args);
 assert(approved.ok,JSON.stringify(approved));assert.match(JSON.stringify(approved.data.steps),/transform.py/);
 await focus();
 const completed=await call('command',approved.data.command);
 assert(completed.ok,JSON.stringify(completed));
 const log=await call('project',{action:'runs'});
 assert(log.some(r=>r.kind==='workflow'&&r.state==='completed'));
 assert(log.some(r=>r.kind==='processor'&&r.state==='completed'));
 assert(!JSON.stringify(log).includes('marks'));
 console.log('INTEGRATED_PROCESS_PASS');
 for(const mode of ['visual','hybrid','mapped']){
  const address=origin+'/registration/'+mode;
  await focus();
  assert((await call('command','open '+address)).ok);
  const guest=await until(()=>w.contentView.children.find(v=>v.webContents&&!v.webContents.isDestroyed()&&v.webContents.getURL()===address&&v.webContents.getTitle()==='Practice registration')?.webContents,mode+' page');
  await focus();
  await call('layout',{action:'tool',tool:'workflows'});
  const row='[...document.querySelectorAll(".workflow-workspace .library-row")].find(b=>b.textContent.includes("Practice roster"))';
  await until(()=>ui('!!'+row),mode+' saved roster');
  await ui(row+'.click()');
  await until(()=>ui('!!document.querySelector(".runtime-data")'),mode+' data');
  if(mode==='visual'||mode==='mapped'){
   const done=mode==='mapped'?await require('./core-record.cjs')(w,'/tmp','core-visual','Bowl   /   Mixed records and visual mapping   /   Test runner approves synthetic batch'):null;
   const inputs=async(label,files)=>{
    const uploads=files.map(file=>[file,[...fs.readFileSync(path.join(root,'mixed',file))]]);
    await ui(`(()=>{
     const runtime=document.querySelector('.runtime-data');if(runtime)runtime.open=true;
     const panel=document.querySelector('.dataset-grid');panel.open=true;
     const picker=panel.querySelector('[aria-label="'+${JSON.stringify(label)}+'"]');
     const transfer=new DataTransfer();
     for(const [name,bytes] of ${JSON.stringify(uploads)})transfer.items.add(new File([new Uint8Array(bytes)],name));
     picker.files=transfer.files;picker.dispatchEvent(new Event('change',{bubbles:true}));
    })()`);
   };
   await inputs('Join sources',['students.xlsx','marks.csv','attendance.json']);
   await until(()=>ui('document.querySelector(".dataset-grid").textContent.includes("students.xlsx")'),'three sources');
   await inputs('Load data plan',['rules.json']);
   await until(()=>ui('document.querySelector(".dataset-grid").textContent.includes("2 accepted · 10 rejected")'),'eligible preview');
   const gridButton=label=>ui(`Array.from(document.querySelectorAll('.dataset-grid button')).find(b=>b.textContent===${JSON.stringify(label)}).click()`);
   if(mode==='mapped'){
    const press=async label=>{
     const b='[...document.querySelectorAll(".workflow-workspace button")].find(b=>!b.disabled&&b.textContent.trim().startsWith('+JSON.stringify(label)+'))';
     await until(()=>ui('!!'+b),'map '+label);await focus();await ui(b+'.click()');
    };
    if(process.env.BOWL_CORE_CAPTURE==='1'){
     await ui('document.querySelector(".dataset-grid input[type=file]")?.scrollIntoView({block:"center"})');
     await sleep(1800);
     for(const heading of ['Calculated columns','Filters and conditions']){
      await ui(`(()=>{const el=[...document.querySelectorAll('.dataset-grid summary')].find(s=>s.textContent===${JSON.stringify(heading)});el.parentElement.open=true;el.scrollIntoView({block:'start'});})()`);
      await sleep(2200);
      await ui(`[...document.querySelectorAll('.dataset-grid summary')].find(s=>s.textContent===${JSON.stringify(heading)}).parentElement.open=false`);
     }
     await gridButton('Preview values');
     await ui('document.querySelector(".dataset-grid table")?.scrollIntoView({block:"center"})');
     await sleep(2000);
    }
    await gridButton('Use prepared output');
    await until(()=>ui('!!document.querySelector(".column-mapping")'),'mapper');
    await ui('document.querySelector(".column-mapping").open=true');
    await press('Refresh form fields');
    const marker='[...document.querySelectorAll(".column-mapping label")].find(l=>l.textContent.includes("Roster number"))';
    await until(()=>ui('!!'+marker),'discover roster');
    await ui(`(()=>{const el=${marker}.querySelector("select");el.value="roll_number";el.dispatchEvent(new Event("change",{bubbles:true}));})()`);
    const entry=async(label,value)=>ui(`(()=>{
     const el=document.querySelector('.column-mapping [aria-label="'+${JSON.stringify(label)}+'"]');
     Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,${JSON.stringify(value)});
     el.dispatchEvent(new Event('input',{bubbles:true}));
    })()`);
    await entry('Submit button name','Register from roster');
    await entry('New confirmation text','Registration confirmed');
    await press('Preview first record');
    await until(()=>ui('document.querySelector(".column-mapping code")?.textContent==="101"'),'sample mapping');
    await ui('document.querySelector(".column-mapping").scrollIntoView({block:"center"})');
    await sleep(350);
    fs.writeFileSync('/tmp/core-map.png',(await w.webContents.capturePage()).toPNG());
    await sleep(1400);await press('Create mapped draft');
    await until(()=>ui('document.querySelector(".workflow-workspace").textContent.includes("Review the mapped draft")'),'mapped validation');
    await press('Save workflow');
    await until(()=>ui('document.querySelector(".workflow-workspace").textContent.includes("Saved locally.")'),'mapped save');
    await inputs('Join sources',['preview.csv']);
    await until(()=>ui('document.querySelector(".dataset-grid").textContent.includes("2 accepted")'),'reload selected');
    await gridButton('Use prepared output');
    await press('Use 2 rows');
    await press('Review and run');
    await until(()=>ui('[...document.querySelectorAll("button")].some(b=>b.textContent==="Run approved workflow")'),'mapped approval');
    await focus();await ui('[...document.querySelectorAll("button")].find(b=>b.textContent==="Run approved workflow").click()');
    await until(()=>ui('window.zero.getState().then(s=>s.tabs.find(t=>t.id===s.active)?.workflowStatus?.status==="completed")'),'mapped completion');
    assert.deepEqual(await guest.executeJavaScript('Array.from(document.querySelectorAll("li"),e=>e.textContent)'),['Registered [106]','Registered [101]','Registered [102]']);
    assert.equal(batchReviews,1);
    await guest.executeJavaScript('document.getElementById("receipts").scrollIntoView({block:"center"})');
    await sleep(1800);
    fs.writeFileSync('/tmp/core-receipts.png',(await guest.capturePage()).toPNG());
    await focus();await call('layout',{action:'mode',kind:'workspace',mode:'docked'});
    await call('layout',{action:'tool',tool:'datasets'});
    await until(()=>ui('!!document.querySelector(".dataset-grid")&&!document.querySelector(".dataset-grid fieldset").disabled&&!document.querySelector(".runtime-data")'),'data tool');
    await inputs('Join sources',['preview.csv']);
    await until(()=>ui('!!document.querySelector(".outcome-review")'),'receipt classification');
    const selectOutcome=(label,value)=>ui(`(()=>{
     const box=document.querySelector(".outcome-review");box.open=true;
     const control=box.querySelector('[aria-label="'+${JSON.stringify(label)}+'"]');
     control.value=${JSON.stringify(value)};control.dispatchEvent(new Event("change",{bubbles:true}));
     box.scrollIntoView({block:"center"});
    })()`);
    await selectOutcome('Unique receipt identifier','roll_number');
    await until(()=>ui('document.querySelector(".outcome-review").textContent.includes("Export unresolved (2)")'),'default unresolved');
    for(const n of [1,2])await selectOutcome('Outcome for row '+n,'confirmed');
    const original=dialog.showSaveDialog;
    try{
     for(const [status,count] of [['confirmed',2],['failed',0]]){
      const dest=path.join(root,'mixed',status+'.json');
      dialog.showSaveDialog=async()=>({canceled:false,filePath:dest});
      await focus();await gridButton('Export '+status+' ('+count+')');
      await until(()=>fs.existsSync(dest)&&ui('!document.querySelector(".dataset-grid fieldset").disabled'),status+' export');
      assert.deepEqual(JSON.parse(fs.readFileSync(dest,'utf8')).map(r=>r.roll_number),count?['101','102']:[]);
     }
    }finally{dialog.showSaveDialog=original;}
    await sleep(1600);
    await selectOutcome('Unique receipt identifier','student_id');
    await until(()=>ui('document.querySelector(".outcome-review").textContent.includes("Export unresolved (2)")'),'reset classification');
    console.log('OUTCOME_EXPORT_PASS');
    await done();console.log('MAPPED_ROSTER_PASS');
    continue;
   }
   await gridButton('Preview values');
   await until(()=>ui('document.querySelector(".dataset-grid table")?.textContent.includes("82.00")'),'grade preview');
   await ui("document.querySelector('.dataset-grid table').scrollIntoView({block:'center'})");
   await sleep(300);
   const capture=await w.webContents.capturePage();
   assert(!capture.isEmpty());fs.writeFileSync('/tmp/bowl-data-preview.png',capture.toPNG());
   const dest=path.join(root,'mixed','preview.csv');
   const original=dialog.showSaveDialog;
   dialog.showSaveDialog=async()=>({canceled:false,filePath:dest});
   await focus();await gridButton('Export view');
   await until(()=>ui('document.querySelector(".dataset-grid").textContent.includes("Saved a new file")'),'export');
   dialog.showSaveDialog=original;
   assert(fs.readFileSync(dest,'utf8').includes('"0001","Aarav","101","225.000000","75.00"'));
   await gridButton('Use prepared output');
   await until(()=>ui('document.querySelector(".runtime-data").textContent.includes("2 records")'),'apply output');
   for(const size of [1,20]){
    await ui(`(()=>{
     document.querySelector('.column-mapping').open=true;
     const el=document.querySelector('.runtime-data [aria-label="Batch size"]');
     Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,String(${size}));
     el.dispatchEvent(new Event('input',{bubbles:true}));
    })()`);
    await until(()=>ui('document.querySelector(".column-mapping")?.open===false'),'reset previous mapping');
   }
   fs.writeFileSync(path.join(root,'mixed','ambiguous.json'),'{"version":1,"version":1}');
   await inputs('Load data plan',['ambiguous.json']);
   await until(()=>ui('document.querySelector(".dataset-grid").textContent.includes("Invalid plan")'),'duplicate plan keys');
   assert(await ui('!document.querySelector(".column-mapping")'));
   await gridButton('Clear sources');
   await ui("document.querySelector('.dataset-grid').open=false");
   console.log('MIXED_STUDIO_PASS');
  }
  const excel=mode==='visual';
  const csv=fs.readFileSync(path.join(root,'students.csv'),'utf8');
  const data=excel?require('node:child_process').execFileSync('/usr/bin/python3',['-I','-c',`import csv,io,sys,zipfile
from xml.sax.saxutils import escape
b=io.BytesIO()
with zipfile.ZipFile(b,"w",8) as z:
 z.writestr('xl/workbook.xml','<book xmlns:r="urn:r"><sheets><sheet r:id="a"/></sheets></book>')
 z.writestr('xl/_rels/workbook.xml.rels','<Relations><Rel Id="a" Target="worksheets/sheet1.xml"/></Relations>')
 rows=[]
 for n,row in enumerate(csv.reader(sys.stdin),1):
  cells=''.join(f'<c r="{col}{n}" t="inlineStr"><is><t>{escape(value)}</t></is></c>' for col,value in zip('ABCDEFGHIJ',row))
  rows.append(f'<row r="{n}">{cells}</row>')
 z.writestr('xl/worksheets/sheet1.xml','<worksheet><sheetData>'+''.join(rows)+'</sheetData></worksheet>')
sys.stdout.buffer.write(b.getvalue())`],{input:csv}):Buffer.from(csv);
  await ui(`(()=>{
    const d=document.querySelector('.runtime-data');d.open=true;
    const input=d.querySelector('input[type=file]'),files=new DataTransfer();
    files.items.add(new File([new Uint8Array(${JSON.stringify([...data])})],'students.${excel?'xlsx':'csv'}'));
    input.files=files.files;input.dispatchEvent(new Event('change',{bubbles:true}));
  })()`);
  await until(()=>ui('document.querySelector(".runtime-data")?.textContent.includes("5 records")'),mode+' import');
  const set=async(selector,value)=>ui(`(()=>{
    const el=document.querySelector('.runtime-data '+${JSON.stringify(selector)});
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value').set.call(el,${JSON.stringify(value)});
    el.dispatchEvent(new Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}));
  })()`);
  const pressStudio=async label=>{
   const target='[...document.querySelectorAll(".workflow-workspace button")].find(b=>!b.disabled&&b.textContent.trim().startsWith('+JSON.stringify(label)+'))';
   await until(()=>ui('!!'+target),mode+' '+label);
   await focus();await ui(target+'.click()');
  };
  if(mode==='visual'){
   for(const [label,value] of [['Required','name'],['Check email','email'],['Duplicate key','roll_number'],['Minimum field','marks']]){
    await ui(`(()=>{const el=[...document.querySelectorAll('.runtime-data label')].find(l=>l.textContent.startsWith('${label}')).querySelector('select');el.value='${value}';el.dispatchEvent(new Event('change',{bubbles:true}));})()`);
   }
   await set('[aria-label="Minimum value"]','40');
  }else{
   await ui("document.querySelector('.runtime-data details:not(.dataset-grid):has([aria-label=\"Project script\"])').open=true");
   await set('[aria-label="Project script"]','prepare.py');
   await pressStudio('Process selected rows');
  }
  if(mode!=='visual'){
   await until(()=>ui('document.querySelector(".runtime-data")?.textContent.includes("Processed output")'),mode+' output');
   assert(await ui('document.querySelector(".runtime-data").textContent.includes("5 records")'));
   await pressStudio('Restore batch');
   assert(await ui('!document.querySelector(".runtime-data").textContent.includes("Processed output")'));
   await pressStudio('Process selected rows');
  }
  await pressStudio('Use 2 rows');
  assert.deepEqual(await ui(`JSON.parse(document.querySelector('input[type=password][aria-label=records]').value).map(r=>r.roll_number)`),['101','102']);
  await pressStudio('Review and run');
  const confirm='[...document.querySelectorAll("button")].find(b=>b.textContent==="Run approved workflow")';
  await until(()=>ui('!!'+confirm),mode+' approval');
  expectedWrites=['fill','click','fill','click'];
  await focus();await ui(confirm+'.click()');
  await until(()=>ui('window.zero.getState().then(s=>s.tabs.find(t=>t.id===s.active)?.workflowStatus?.status==="completed")'),mode+' complete');
  assert.deepEqual(await guest.executeJavaScript('Array.from(document.querySelectorAll("li"),e=>e.textContent)'),['Registered [106]','Registered [101]','Registered [102]']);
  assert.equal(expectedWrites.length,0);
  console.log('STUDIO_REGISTRATION_PASS',mode);
 }
 const verifiedUrl=origin+'/registration/verified';
 await focus();assert((await call('command','open '+verifiedUrl)).ok);
 const verifiedPage=await until(()=>w.contentView.children.find(v=>v.webContents&&!v.webContents.isDestroyed()&&v.webContents.getURL()===verifiedUrl&&v.webContents.getTitle()==='Practice registration')?.webContents,'batch fixture');
 const verified={...require('../examples/registration/verified-batch.json'),origin};
 const batch=await call('workflowLibrary',{action:'save',id:null,workflow:verified});
 const input=JSON.stringify(JSON.stringify({records:JSON.stringify([{roll_number:'101'},{roll_number:'102'}])}));
 for(let i=0;i<2;i++){
  await focus();
  const preview=await call('command','workflow prepare '+batch.id+' '+input);
  assert(preview.ok,JSON.stringify(preview));
  const result=await call('command',preview.data.command);
  assert(result.ok,JSON.stringify(result));
  assert.deepEqual(await verifiedPage.executeJavaScript('Array.from(document.querySelectorAll("li"),e=>e.textContent)'),['Registered [106]','Registered [101]','Registered [102]']);
 }
 assert.equal(batchReviews,2);assert.equal(resumes,1);
 console.log('VERIFIED_BATCH_PASS');
 {
  const original=dialog.showMessageBox;
  await verifiedPage.executeJavaScript(`document.body.append(Object.assign(document.createElement('p'),{textContent:'Not Registered [R001]'}))`);
  const rows=fs.readFileSync(path.join(__dirname,'../examples/registration/hundred.csv'),'utf8').trim().split('\n').slice(1).map((line,index)=>{
   const [roll_number,score]=line.split(',');
   const calculated=String((index+1)%51+50);assert.equal(score,calculated);
   return {roll_number,score:calculated};
  });
  const large=await call('workflowLibrary',{action:'save',id:null,workflow:{...require('../examples/registration/hundred.json'),origin}});
  const prepare='workflow prepare '+large.id+' '+JSON.stringify(JSON.stringify({records:JSON.stringify(rows)}));
  assert(prepare.length>4096);
  let reviewed=0;
  dialog.showMessageBox=async(win,q)=>{
   if(q.title!=='Review receipt batch')return original(win,q);
   assert(q.detail.includes(origin)&&q.detail.includes('Roster number')&&q.detail.includes('Register from roster'));
   for(const row of rows.slice(reviewed,reviewed+10))assert(q.detail.includes(JSON.stringify(row.roll_number)));
   reviewed+=10;return {response:1};
  };
  await focus();const plan=await call('command',prepare);
  assert(plan.ok,JSON.stringify(plan));
  const executing=call('command',plan.data.command);
  await until(async()=>((await call('command','workflow status')).data?.batch?.confirmed||0)>=2,'first receipts');
  assert((await call('command','workflow pause')).ok);
  await until(async()=>(await call('command','workflow status')).data?.status==='paused','batch pause');
  const paused=await verifiedPage.executeJavaScript('document.querySelectorAll("li").length');
  await sleep(500);assert.equal(await verifiedPage.executeJavaScript('document.querySelectorAll("li").length'),paused);
  assert((await call('command','workflow resume')).ok);
  const result=await executing;assert(result.ok,JSON.stringify(result));
  assert.equal(reviewed,100);
  assert.equal(result.data.batch.confirmed,100);assert.equal(result.data.batch.remaining,0);
  assert.deepEqual(await verifiedPage.executeJavaScript('Array.from(document.querySelectorAll("li"),e=>e.textContent).slice(3)'),rows.map(r=>'Registered ['+r.roll_number+']'));
  dialog.showMessageBox=original;
  const previousSave=dialog.showSaveDialog,report=path.join(root,'hundred-report.json');
  dialog.showSaveDialog=async(_,q)=>{assert.equal(q.title,'Export masked diagnostics');return {canceled:false,filePath:report};};
  await focus();
  assert(await call('workflowLibrary',{action:'diagnostics',id:result.data.operationId}));
  dialog.showSaveDialog=previousSave;
  const exportedReport=JSON.parse(fs.readFileSync(report,'utf8'));
  assert.equal(exportedReport.records.length,100);
  assert(exportedReport.records.every((r,i)=>r.outcome==='confirmed'&&r.row===i+1));
  assert(!JSON.stringify(exportedReport).includes('R001'));
  console.log('HUNDRED_RECEIPTS_PASS',result.data.operations,result.data.elapsedMs);
 }

 async function manage(...args){
  await focus();
  const {stdout}=await require('node:util').promisify(require('node:child_process').execFile)(path.resolve(__dirname,'../bin/bowl'),args,{
    cwd:root,env:{...process.env,BOWL_APPIMAGE:launcher,TEST_ELECTRON:process.execPath,TEST_MAIN:__filename},timeout:12000});
  return JSON.parse(stdout);
 }
 assert((await manage('runs','list')).some(r=>r.kind==='processor'&&r.state==='completed'));
 assert((await manage('profiles','list')).some(p=>p.selected));
 const before=(await manage('tabs','list','--all')).find(t=>t.active);
 const created=await manage('tabs','new');
 assert.notEqual(created,before.id);
 await manage('tabs','select',String(before.id));
 await manage('tabs','close',String(created));
 assert.deepEqual((await manage('tabs','list','--all')).find(t=>t.active),before);
 console.log('MANAGEMENT_PASS');
 await focus();
 assert.equal((await call('automationServer',{action:'status'})).enabled,false);
 await call('automationServer',{action:'enable'});
 await call('layout',{action:'mode',kind:'workspace',mode:'docked'});
 await call('layout',{action:'tool',tool:'project'});
 await focus();
 const college=path.join(__dirname,'../examples/college');
 for(const file of ['college.py','college.mjs','class.csv'])
  fs.copyFileSync(path.join(college,file),path.join(root,file));
 fs.writeFileSync(path.join(root,'form.json'),JSON.stringify({origin,title:'Practice registration',
  fields:{name:'Student name',email:'Contact address',roll:'Roll number',subject:'Course code',percentage:'Exam marks'},
  button:'Register student',receipt:'Registered [{roll}]'}));
 const dataset=path.join(root,'class.csv');
 dialog.showOpenDialog=async(_w,q)=>{assert.equal(q.title,'Choose project data');return {filePaths:[dataset],canceled:false};};
 await focus();
 const data=await call('project',{action:'choose-data',id});
 assert.equal(data,'class.csv');
 await assert.rejects(call('project',{action:'run',id,data:'../outside.csv',path:'college.py',profile:'python'}));
 await assert.rejects(call('project',{action:'run',id,data,args:['--data','students.csv'],path:'college.py',profile:'python'}));
 dialog.showMessageBox=async(_w,q)=>{
  if(q.title==='Run saved script?'&&(q.detail.includes(dataset)||q.detail.includes('prepared-')&&q.detail.includes('class.csv'))&&
    (q.message==='Run local script?'||q.message.includes(origin)))return {response:1};
  if(q.title==='Bowl external automation'&&q.detail.includes(origin))return {response:1};
  throw Error('Unexpected college dialog '+q.title);
 };
 for(const [file,profile] of [['college.py','python'],['college.mjs','node']]){
  const opts={action:'run',id,data,path:file,profile,...(profile==='python'?{interpreter:path.join(root,'.venv/bin/python')}:{})};
  const completed=async()=>{
   const state=await until(async()=>{const s=await call('localTerminal',{action:'state'});return !s.running&&s;},file);
   assert.equal(state.status,'Exit 0',state.output);
  };
  await focus();await call('project',opts);await completed();
  const grades=path.join(root,'grades.csv');
  assert.equal(fs.readFileSync(grades,'utf8').replaceAll('\r',''),'record,percentage,result\n1,75,Pass\n2,82,Pass\n3,38,Fail\n');
  fs.renameSync(grades,grades+'.'+profile);
  for(const mixed of [false,true]){
  const url=origin+'/registration/college-'+profile+'-'+mixed;
  await focus();assert((await call('command','open '+url)).ok);
  const page=await until(()=>w.contentView.children.find(v=>v.webContents&&!v.webContents.isDestroyed()&&v.webContents.getURL()===url&&v.webContents.getTitle()==='Practice registration')?.webContents,'college form');
  await focus();const prepared=fs.readdirSync(path.join(root,'mixed')).filter(x=>x.startsWith('prepared-')).sort();
  assert.equal(prepared.length,2);
  const endPython=mixed&&profile==='python'?await require('./core-record.cjs')(w,'/tmp','core-python','Python   /   Prepared roster   /   Local form and verified receipts'):null;
  const input=mixed?'mixed/'+prepared[profile==='python'?0:1]+'/class.csv':data;
  await call('project',{...opts,active:true,data:input,args:['--submit']});
  const request=await until(async()=> (await call('automationServer',{action:'status'})).pending[0],'college approval');
  assert.equal(request.target.origin,origin);
  await focus();const began=Date.now();
  await call('automationServer',{action:'approve',id:request.id,allow:true});
  await completed();assert(Date.now()-began>=10000);
  assert.deepEqual(await page.executeJavaScript('Array.from(document.querySelectorAll("li"),e=>e.textContent)'),['Registered [106]','Registered [101]','Registered [102]']);
  for(const i of [1,2]){
   const log=path.join(root,'submission-'+i+'.csv');
   const hash=require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(root,input))).update('\0').update(fs.readFileSync(path.join(root,'form.json'))).digest('hex');
   assert.equal(fs.readFileSync(log,'utf8'),'record,status,batch\n'+i+',started,'+hash+'\n'+i+',confirmed,'+hash+'\n');
   fs.renameSync(log,log+'.'+profile+(mixed?'.mixed':''));
  }
  if(!mixed){
   // Synthetic crash point after receipt 102, before the second journal flush.
   const first=path.join(root,'submission-1.csv'),second=path.join(root,'submission-2.csv');
   const proof=path.join(root,'reconciliation-2.csv');
   fs.copyFileSync(first+'.'+profile,first,fs.constants.COPYFILE_EXCL);
   const partial=fs.readFileSync(second+'.'+profile,'utf8').split('\n').slice(0,2).join('\n')+'\n';
   fs.writeFileSync(second,partial,{flag:'wx'});
   await focus();await call('project',{...opts,active:true,args:['--reconcile','2']});
   const check=await until(async()=> (await call('automationServer',{action:'status'})).pending[0],'receipt review');
   assert.equal(check.target.origin,origin);
   await focus();await call('automationServer',{action:'approve',id:check.id,allow:true});
   await completed();
   assert.equal(fs.readFileSync(second,'utf8'),partial);
   assert.equal(fs.readFileSync(proof,'utf8'),partial.replace(',started,',',reconciled,'));
   assert.deepEqual(await page.executeJavaScript('Array.from(document.querySelectorAll("li"),e=>e.textContent)'),['Registered [106]','Registered [101]','Registered [102]']);
   for(const temp of [first,second,proof])fs.renameSync(temp,temp+'.recovery.'+profile);
   console.log('RECONCILIATION_PASS',profile);
  }
  for(const i of [1,2]){
   const marker=path.join(root,'college-attempt-'+i+'.sha256');
   const hash=require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(root,input))).update('\0').update(fs.readFileSync(path.join(root,'form.json'))).digest('hex');
   assert.equal(fs.readFileSync(marker,'utf8'),i+','+hash+'\n');
   fs.renameSync(marker,marker+'.'+profile+(mixed?'.mixed':''));
  }
  if(endPython)await endPython();
  console.log(mixed?'MIXED_REGISTRATION_PASS':'COLLEGE_PASS',profile);
  }
 }
 const previousDialog=dialog.showMessageBox;
 const inputs=['terms.json','minimum.txt.gz'];
 for(const name of ['report.py','report.mjs','terms.json','make-input.py'])
  fs.copyFileSync(path.join(__dirname,'../examples/file-reports',name),path.join(root,name));
 require('node:child_process').execFileSync('python3',['make-input.py'],{cwd:root});
 dialog.showOpenDialog=async(_w,q)=>{
  assert(q.properties.includes('multiSelections'));
  return {filePaths:inputs.map(file=>path.join(root,file)),canceled:false};
 };
 dialog.showMessageBox=async(_w,q)=>{
  if(q.title==='Run saved script?'&&inputs.every(file=>q.detail.includes(path.join(root,file))))return {response:1};
  if(q.title==='Bowl external automation'&&q.detail.includes(origin))return {response:1};
  throw Error('Unexpected report dialog '+q.title);
 };
 await focus();
 const chosen=await call('project',{action:'choose-data',id});
 assert.deepEqual(chosen,inputs);
 const reports=()=>fs.readdirSync(root).filter(name=>/^report-/.test(name)&&fs.statSync(path.join(root,name)).isDirectory());
 for(const mode of ['gui','cli'])for(const file of ['report.py','report.mjs']){
  const previous=reports();
  await focus();
  let pending;
  if(mode==='gui'){
   await call('project',{action:'run',id,active:true,path:file,data:chosen,
    ...(file.endsWith('.py')?{profile:'python',interpreter:path.join(root,'.venv/bin/python')}:{profile:'node'})});
  }else{
   pending=manage('-a','-s',file,'-d',inputs[1],'--data',inputs[0],'--json').catch(e=>e);
  }
  const request=await until(async()=> (await call('automationServer',{action:'status'})).pending[0],'report '+mode+' '+file);
  assert.equal(request.target.origin,origin);
  await focus();await call('automationServer',{action:'approve',id:request.id,allow:true});
  if(pending){
   const result=await pending;
   if(result instanceof Error)throw result;
   assert.equal(result.code,0);
  }else{
   const state=await until(async()=>{const s=await call('localTerminal',{action:'state'});return !s.running&&s;},file);
   assert.equal(state.status,'Exit 0',state.output);
  }
  const created=reports().filter(name=>!previous.includes(name));
  assert.equal(created.length,1);
  const output=path.join(root,created[0]);
  assert.equal(fs.statSync(output).mode&0o077,0);
  const csv=fs.readFileSync(path.join(output,'counts.csv'),'utf8').replaceAll('\r','');
  assert.equal(csv,'term,count\nRegistered,3\n');
  const summary=require('node:zlib').gunzipSync(fs.readFileSync(path.join(output,'summary.json.gz')));
  assert.deepEqual(JSON.parse(summary),{counts:{Registered:3},total:3});
  console.log('FILE_REPORT_PASS',mode,file);
 }
 dialog.showMessageBox=previousDialog;
 for(const [query,dest] of [['inspect fields','fields.json'],['find input','inputs.json'],['inspect links','links.json']]){
  await focus();
 const ticket=await call('automationServer',{action:'pair'});
 const cli=require('node:child_process').spawn('script',['-qefc','bowl '+query+' --output '+dest,'/dev/null'],{
  cwd:root,env:{...process.env,BOWL_SOCKET:ticket.socketPath,BOWL_INSTANCE:ticket.instance,PATH:[path.resolve(__dirname,'../bin'),path.join(root,'node_modules/.bin'),process.env.PATH].join(':')},stdio:'pipe'});
 let transcript='',finished=false;
 const end=new Promise(resolve=>cli.once('close',code=>{finished=true;resolve(code);}));
 cli.stdout.on('data',chunk=>transcript+=chunk);
 try{
  await until(()=>{assert(!finished,'CLI exited before pairing');return transcript.includes('code (hidden)');},'hidden pairing prompt');
  cli.stdin.write(ticket.code+'\n');
  const cliRequest=await until(async()=>{assert(!finished,'CLI exited before approval');return (await call('automationServer',{action:'status'})).pending[0];},'workflow CLI approval');
  assert.equal(cliRequest.target.origin,origin);
  await focus();await call('automationServer',{action:'approve',id:cliRequest.id,allow:true});
  assert.equal(await end,0,transcript.replaceAll(ticket.code,'[redacted]'));
  assert(!transcript.includes(ticket.code));
  const out=path.join(root,dest);
  const result=JSON.parse(fs.readFileSync(out,'utf8'));
  assert.equal(fs.statSync(out).mode&0o777,0o600);
  if(query==='inspect fields')assert(result.elements.some(e=>e.name==='Roll number'));
  else if(query==='find input')assert(result.rows.length>=5);
  else assert(Array.isArray(result.rows));
 } finally {cli.kill();}
 }
 console.log('DISCOVERY_EXPORT_PASS');
 const inventory=http.createServer((_,res)=>{
  res.setHeader('Content-Type','text/html');
  res.end(fs.readFileSync(path.join(root,'mixed','table.html')));
 });
 await new Promise((resolve,reject)=>inventory.once('error',reject).listen(8767,'127.0.0.1',resolve));
 try{
  const endCatalog=await require('./core-record.cjs')(w,'/tmp','core-catalog','Bowl   /   Python SDK   /   Filter product data and verify four local files');
  const target='http://127.0.0.1:8767';
  await focus();assert((await call('command','open '+target+'/table.html')).ok);
  await until(()=>w.contentView.children.some(v=>v.webContents&&!v.webContents.isDestroyed()&&v.webContents.getTitle()==='Bowl inventory practice'),'inventory page');
  dialog.showMessageBox=async(_w,q)=>{
   if(q.title==='Run saved script?'&&q.detail.includes('website.py')&&q.message.includes(target))return {response:1};
   if(q.title==='Bowl external automation'&&q.detail.includes(target))return {response:1};
   throw Error('Unexpected inventory dialog '+q.title);
  };
  await focus();
  const catalogPage=w.contentView.children.find(v=>v.webContents?.getTitle()==='Bowl inventory practice').webContents;
  fs.writeFileSync(path.join(root,'practice.pdf'),await catalogPage.printToPDF({}),{flag:'wx'});
  await focus();
  await call('project',{action:'run',active:true,id,args:['--check-practice-pdf'],path:'mixed/website.py',profile:'python',interpreter:path.join(root,'.venv/bin/python')});
  const pairing=await until(async()=>(await call('automationServer',{action:'status'})).pending[0],'inventory pairing');
  assert.equal(pairing.target.origin,target);
  await focus();await call('automationServer',{action:'approve',id:pairing.id,allow:true});
  const state=await until(async()=>{const s=await call('localTerminal',{action:'state'});return !s.running&&s;},'inventory export');
  assert.equal(state.status,'Exit 0',state.output);
  const directory=fs.readdirSync(root).find(x=>x.startsWith('inventory-'));
  assert(directory);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(root,directory,'restock.json'),'utf8')),{Pen:12});
  const exported=name=>JSON.parse(fs.readFileSync(path.join(root,directory,name),'utf8'));
  assert.deepEqual(exported('summary.json'),{selected:2,total:'1798.50'});
  assert.deepEqual(exported('products.json').map(row=>row.id),['0001','0005']);
  assert(state.output.includes('PRACTICE_PDF_PASS'));
  await endCatalog();console.log('CATALOG_EXPORT_PASS');
  console.log('INVENTORY_PASS');
 }finally{inventory.close();}
 await focus();
 const petsURL=origin+'/pets';
 assert((await call('command','open '+petsURL)).ok);
 const petsPage=await until(()=>w.contentView.children.find(v=>v.webContents&&!v.webContents.isDestroyed()&&v.webContents.getURL()===petsURL&&v.webContents.getTitle()==='Bowl pet practice')?.webContents,'practice form');
 await call('layout',{action:'mode',kind:'workspace',mode:'docked'});
 await call('layout',{action:'tool',tool:'project'});
 const openSource=async name=>{
  const item='[...document.querySelectorAll(".project-tree [role=treeitem]")].find(b=>b.title==='+JSON.stringify(name)+')';
  await until(()=>ui('!!'+item),'entry '+name);
  await ui(item+'.dispatchEvent(new MouseEvent("dblclick",{bubbles:true}))');
  await until(()=>ui('document.querySelector(".project-editors .cm-content")?.getAttribute("aria-label")==='+JSON.stringify("Code editor "+name)),'editor '+name);
 };
 await openSource('field.py');
 await press('Focus editor');
 await until(()=>ui('document.querySelector(".local-code-editor").clientHeight>=150'),"usable editor height");
 w.setBounds({x:8,y:30,width:1664,height:990});
 await call('layout',{action:'mode',kind:'terminal',mode:'hidden'});
 await call('saveSettings',{...await ui('window.zero.getSettings()'),inspectorWidth:600,terminalHeight:216});
 await sleep(600);
 assert((await call('command','network start')).ok);
 await petsPage.executeJavaScript(`document.forms[0].addEventListener('submit',()=>fetch('/receipt?private=omitted'));`);
 const video=await require('./core-record.cjs')(w,'/tmp','core-pets' ,'Bowl   /   Project   /   Selected fields and a separate Python helper   /   Synthetic data');
 for(const name of ['field.py','field.mjs']){
  if(name!=='field.py'){
   await press('Show files');await openSource(name);await press('Focus editor');
  }
  await ui('document.querySelector(".project-fields").open=true');
  await press('Find fields');
  await until(()=>ui('document.querySelector(".project-fields").textContent.includes("fill · Pet name")'),'project discovery');
  await sleep(1200);
  await ui('Array.from(document.querySelectorAll(".field-choices button")).find(b=>b.textContent==="fill · Pet name").scrollIntoView({block:"nearest"})');
  await sleep(1100);await press('fill · Pet name');
  await until(()=>ui('document.querySelector(".cm-content").textContent.includes("EDIT_ME")'),'inserted editable code');
  await sleep(1400);
  await press('clear · Age');
  await ui('document.querySelector(".project-fields").open=false');
  await sleep(1800);
  await press('Save');
  const file=path.join(root,name);
  await until(()=>fs.readFileSync(file,'utf8').includes('.clear()'),'saved generated code');
  const code=fs.readFileSync(file,'utf8');
  assert(code.includes('locator("Pet name")')&&code.includes('locator("Age")')&&!code.includes('locator("Animal")'));
  assert.equal(await petsPage.executeJavaScript('document.querySelector("[name=pet]").value'),'');
 }
 console.log('PROJECT_INSERT_PASS');
 await press('Show files');await openSource('pets.txt');await sleep(2300);
 await openSource('helpers.py');await sleep(1500);
 await openSource('main.py');await press('Focus editor');await sleep(1800);
 dialog.showMessageBox=async(_w,q)=>{
  if(q.title==='Bowl evidence export'&&q.detail.includes(origin))return {response:1};
  if(q.title==='Run saved script?'&&q.detail.includes('main.py')&&q.message.includes(origin))return {response:1};
  if(q.title==='Bowl external automation'&&q.detail.includes(origin))return {response:1};
  throw Error('Unexpected practice dialog '+q.title);
 };
 await focus();
 dialog.showOpenDialog=async(_w,q)=>{
  assert.equal(q.title,'Choose project data');
  return {filePaths:[path.join(root,'pets.txt')],canceled:false};
 };
 await press('Choose data');
 await until(()=>ui(`!!document.querySelector('[aria-label="Alias for pets.txt"]')`),"pet attachment");
 await press('Preview');
 await press('Read first page');
 await press('Edit page as copy');
 await until(()=>ui(`!!document.querySelector('[aria-label="Page text"]')`),'page draft');
 await ui(`(()=>{
  const el=document.querySelector('[aria-label="Page text"]');
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(el,'unsaved page');
  el.dispatchEvent(new Event('input',{bubbles:true}));
 })()`);
 await press("Edit file");
 await until(()=>ui('document.querySelector(".project-editors .cm-content")?.getAttribute("aria-label")==="Code editor pets.txt"'),"attached text");
 await sleep(1200);await ui('document.querySelector(`.editor-tab button[title="main.py"]`).click()');
 await until(()=>ui(`!!document.querySelector('[aria-label="Alias for pets.txt"]')`),"retained attachment");
 assert.equal(await ui(`document.querySelector('[aria-label="Page text"]')?.value`),'unsaved page');
 await press('Discard page edit');await press('Confirm discard');
 await until(()=>ui(`!document.querySelector('[aria-label="Page text"]')`),'discard page');
 console.log('PAGE_DRAFT_PASS');
 await ui(`(()=>{
  const controls=document.querySelector(".editor-controls");
  const el=controls.querySelector("textarea");el.closest("details").open=true;
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,"value").set.call(el,${JSON.stringify('--port\n'+server.address().port+'\n--submit\n--evidence')});
  el.dispatchEvent(new Event("input",{bubbles:true}));
  el.scrollIntoView({block:"center"});
  [...controls.querySelectorAll("label")].find(l=>l.textContent.trim()==="Custom interpreter").querySelector("input").click();
 })()`);
 await sleep(1700);await press('Use .venv path');
 await ui('document.querySelector(".editor-controls").scrollTop=0');
 await until(()=>ui('document.querySelector(".editor-controls textarea").value.includes("--submit")'),'arguments');
 await until(()=>ui('!!document.querySelector(`.editor-controls button[title^="Run with"]`)'),'run controls on the editor toolbar');
 await sleep(1800);await press('Run on active tab');
 const pairing=await until(async()=>(await call('automationServer',{action:'status'})).pending[0],'pets permission');
 assert.equal(pairing.target.origin,origin);
 await focus();await call('automationServer',{action:'approve',id:pairing.id,allow:true});
 const final=await until(async()=>{const state=await call('localTerminal',{action:'state'});return !state.running&&state;},'pets runner');
 assert.equal(final.status,'Exit 0',final.output);
 assert.deepEqual(await petsPage.executeJavaScript('Array.from(document.querySelectorAll("li"),e=>e.textContent)'),['Saved [P01]','Saved [P02]']);
 for(const key of ['P01','P02']){
  const entries=fs.readFileSync(path.join(root,'receipt-'+key+'.jsonl'),'utf8').trim().split('\n').map(JSON.parse);
  assert.deepEqual(entries.map(e=>e.status),['started','confirmed']);assert.equal(entries[1].message,'Saved ['+key+']');
 }
 await video();console.log('PETS_PROJECT_PASS');
 const html=fs.readFileSync(path.join(root,'practice.html.txt'),'utf8');
 assert(html.includes('Saved [P02]')&&!/<script|<input|private=omitted/i.test(html));
 assert.equal(fs.readFileSync(path.join(root,'practice.png')).subarray(0,8).toString('hex'),'89504e470d0a1a0a');
 const statuses=JSON.parse(fs.readFileSync(path.join(root,'practice.json'),'utf8'));
 assert.equal(statuses.filter(r=>r.type==='Fetch'&&r.status===200).length,2);
 assert(!JSON.stringify(statuses).includes('private'));
 assert((await call('command','network stop')).ok);console.log('PROJECT_EVIDENCE_PASS');
 await require('./core-project.cjs')({root,origin,launcher,main:__filename,call,dialog,w,focus,until});

 await focus();await call('automationServer',{action:'disable'});
 assert.equal((await call('automationServer',{action:'status'})).enabled,false);
 console.log('CLEANUP_PASS');
 server.close();w.close();
}
if(!process.argv.some(arg=>arg==='-a'||arg.startsWith('--bowl-request=')))check().catch(e=>{console.error(e);app.exit(1);});
