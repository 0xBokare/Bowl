'use strict';
const {app,BrowserWindow,dialog}=require('electron');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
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
 let origin='https://www.python.org',expected='www.python.org 80';
 async function visit(){
  await focus();
  assert((await call('command','open '+origin+'/')).ok);
  await until(()=>w.contentView.children.some(v=>v.webContents?.getURL()===origin+'/'&&!v.webContents.isLoadingMainFrame()),'live page');
  await focus();
 }
 await visit();
 await call('layout',{action:'mode',kind:'workspace',mode:'docked'});
 await call('layout',{action:'tool',tool:'project'});
 await until(()=>ui('!!document.querySelector(".project-workspace")'),'editor');
 // Only synthetic test files. Keep production IPC, document checks and pairing.
 dialog.showOpenDialog=async(_w,q)=>{assert.match(q.title,/project folder/);return {filePaths:[root],canceled:false};};
 let launches=0;
 dialog.showMessageBox=async(_w,q)=>{
  if(q.title==='Trust local project?')return {response:1};
  if(q.title==='Run saved script?'&&q.message.includes(origin)){launches++;return {response:1};}
  throw Error('Unexpected review '+q.title);
 };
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
 async function verify(){
  const pending=await until(async()=> (await call('automationServer',{action:'status'})).pending[0],'pair request');
  assert.deepEqual([...pending.capabilities].sort(),['dom','metadata']);assert.equal(pending.target.origin,origin);
  await focus();await call('automationServer',{action:'approve',id:pending.id,allow:true});
  await until(()=>ui('document.querySelector("[aria-label=\\"Script output\\"] pre")?.textContent.includes('+JSON.stringify(expected)+')'),'page title output');
  const result=await until(async()=>{const s=await call('localTerminal',{action:'state'});return !s.running&&s;},'exit');
  assert.equal(result.status,'Exit 0');assert.equal(result.output.trim(),expected);
  assert(!await ui('!!document.querySelector(".xterm,.native-terminal-host")'));
  await assert.rejects(call('localTerminal',{action:'create',profile:'bash'}));
  await call('localTerminal',{action:'clear'});
 }
 await until(()=>ui(`!!document.querySelector('[role="treeitem"][title="active.mjs"]')`),'script in explorer');
 await ui(`document.querySelector('[role="treeitem"][title="active.mjs"]').dispatchEvent(new MouseEvent("dblclick",{bubbles:true}))`);
 await press('Run on active tab');
 await verify();console.log('GUI_RUN_PASS');
 for(const host of ['www.python.org','playwright.dev']){
  if(origin!=='https://'+host){origin='https://'+host;expected=host+' 80';await visit();}
 const launcher=path.join(root,'fixture-launcher');
 fs.writeFileSync(launcher,'#!/bin/sh\nexec "$TEST_ELECTRON" "$TEST_MAIN" "$@"\n',{mode:0o700});
 for(const file of ['active.py','active.mjs']){
  const args=file.endsWith('py')?['-a','-s',file]:['run','--active','--script',file];
  const child=require('node:child_process').spawn(path.resolve(__dirname,'../bin/bowl'),[...args,'--json'],{
   cwd:root,env:{...process.env,BOWL_APPIMAGE:launcher,TEST_ELECTRON:process.execPath,TEST_MAIN:__filename},stdio:['ignore','pipe','inherit']});
  let output='';child.stdout.on('data',chunk=>output+=chunk);
  const exited=new Promise(resolve=>child.once('close',resolve));
  await verify();
  assert.equal(await exited,0,output);
  const record=JSON.parse(output);
  assert.equal(record.stdout.trim(),expected);assert.equal(record.stderr,'');assert.equal(record.truncated,false);
 }
 console.log('PUBLIC_CLI_PASS',host,'python node');
 }
 assert.equal(launches,5);
 app.exit(0);
}
if(!process.argv.some(arg=>arg==='-a'||arg.startsWith('--bowl-request=')))check().catch(e=>{console.error(e);app.exit(1);});
