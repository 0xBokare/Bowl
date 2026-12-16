'use strict';
const {app,BrowserWindow,webContents,clipboard}=require('electron');
const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{execFileSync}=require('node:child_process');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'zero-phase8-'));app.setPath('userData',profile);
const fixture=fs.readFileSync(path.join(__dirname,'../demo/index.html'));const server=http.createServer((_req,res)=>{res.setHeader('Content-Type','text/html');res.end(fixture);});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){for(let i=0;i<100;i++){const v=await fn();if(v)return v;await delay(100);}throw Error('Timed out waiting for Phase 8 native state');}
const nativeKey=(...keys)=>execFileSync('xdotool',['key','--clearmodifiers',...keys],{timeout:3000});
let teardown=false;app.on('before-quit',e=>{if(!teardown)e.preventDefault();});
const watchdog=setTimeout(()=>{console.error('Phase 8 watchdog');app.exit(1);},180000);
async function main(){
 await new Promise(r=>server.listen(0,'127.0.0.1',r));require('../src/main.cjs');await app.whenReady();
 const w=await until(()=>BrowserWindow.getAllWindows()[0]),ui=script=>w.webContents.executeJavaScript(script);
 const screenshot=async name=>{fs.mkdirSync('test-diagnostics',{recursive:true});execFileSync('scrot',['-o',path.resolve('test-diagnostics',name+'.png')],{timeout:5000});};
 await until(()=>ui('Boolean(window.zero && document.querySelector("#tabs button"))').catch(()=>false));
 await until(()=>ui('!document.querySelector(".activity")&&!document.querySelector("#terminal")'));
 await screenshot('zero-phase8-new-tab');
 const run=line=>ui('window.zero.command('+JSON.stringify(line)+')'),ok=async line=>{const r=await run(line);assert.equal(r.ok,true,JSON.stringify(r));return r.data;};
 const url='http://127.0.0.1:'+server.address().port;
 await ok('open '+url);const page=await until(()=>webContents.getAllWebContents().find(c=>c.getURL().startsWith(url)));
 const viewMatches=async()=>{const rect=await ui('(()=>{const r=document.getElementById("viewport").getBoundingClientRect();return {x:Math.floor(r.x),y:Math.floor(r.y),width:Math.floor(r.width),height:Math.floor(r.height)}})()');const view=w.contentView.children.find(v=>v.webContents===page);return view&&JSON.stringify(view.getBounds())===JSON.stringify(rect);};
 const focusTerminal=async()=>{w.focus();w.webContents.focus();await ui('document.querySelector("#terminal textarea").focus()');await until(()=>w.webContents.isFocused()&&ui('document.activeElement===document.querySelector("#terminal textarea")'));};
 const failures=[];
 async function stage(name,fn){try{await fn();console.log('PHASE8_STAGE_PASS '+name);}catch(e){failures.push(name+': '+e.message);console.error('PHASE8_STAGE_FAIL '+name,e);await screenshot('zero-phase8-failed-'+name).catch(()=>{});}}
// Native Phase 8 tool composition: real windows, actual page bounds, focus and clipboard.
const layoutCall=a=>ui('window.zero.layout('+JSON.stringify(a)+')'),layoutState=()=>ui('window.zero.getState().then(s=>s.layout)');
const setMode=async(kind,mode)=>{await layoutCall({action:'mode',kind,mode});await until(async()=> (await layoutState())[kind]===mode);};
const currentBounds=()=>w.contentView.children.find(v=>v.webContents===page).getBounds();
const measure=()=>{const p=app.getAppMetrics();return {processes:p.length,workingSetKiB:p.reduce((n,x)=>n+(x.memory?.workingSetSize||0),0)};};
const measurements={};
await setMode('workspace','hidden');await setMode('terminal','hidden');await until(()=>ui('!document.querySelector(".activity")&&!document.querySelector("#terminal")'));await until(viewMatches);const browserOnly=currentBounds();assert(browserOnly.width>w.getContentSize()[0]*.9);assert(browserOnly.height>w.getContentSize()[1]*.8);measurements.browserOnly=measure();await screenshot('zero-phase8-browser-only');
await stage('clipboard',async()=>{
// Browser editing is actual Chromium native input; test exact clipboard bytes, never log contents.
w.focus();page.focus();await until(()=>page.isFocused());await page.executeJavaScript('document.querySelector("#name").focus()');
const editTrace=[];const traceEdit=(_e,input)=>{if(input.control&&['a','c','x','v'].includes(input.key.toLowerCase()))editTrace.push({type:input.type,key:input.key.toLowerCase(),focused:page.isFocused()});};page.on('before-input-event',traceEdit);
const fieldSelection=()=>page.executeJavaScript('(()=>{const f=document.querySelector("#name");return {active:document.activeElement===f,focused:document.hasFocus(),length:f.value.length,start:f.selectionStart,end:f.selectionEnd}})()');
const selectionReady=async()=>{const x=await fieldSelection();return x.active&&x.start===0&&x.end===x.length&&x.length>0;};
for(let i=0;i<3;i++){const marker='zero-clipboard-fixture-'+i;clipboard.writeText(marker,'clipboard');nativeKey('ctrl+a','ctrl+v');await until(()=>page.executeJavaScript('document.querySelector("#name").value==='+JSON.stringify(marker)));console.log('PHASE8_CLIPBOARD page paste '+i);clipboard.writeText('','clipboard');nativeKey('ctrl+a');try{await until(selectionReady);}catch(e){console.log('PHASE8_EDIT_DIAGNOSTIC '+JSON.stringify({stage:'select',field:await fieldSelection(),keys:editTrace.slice(-8)}));throw e;}console.log('PHASE8_CLIPBOARD page selection '+i);nativeKey('ctrl+c');try{await until(()=>clipboard.readText('clipboard')===marker);}catch(e){console.log('PHASE8_EDIT_DIAGNOSTIC '+JSON.stringify({stage:'copy',field:await fieldSelection(),keys:editTrace.slice(-8),clipboardLength:clipboard.readText('clipboard').length,primaryLength:clipboard.readText('selection').length}));throw e;}console.log('PHASE8_CLIPBOARD page copy '+i);nativeKey('ctrl+a');await until(()=>page.executeJavaScript('(()=>{const f=document.querySelector("#name");return f.selectionStart===0&&f.selectionEnd===f.value.length})()'));nativeKey('ctrl+x');await until(()=>page.executeJavaScript('document.querySelector("#name").value===""'));console.log('PHASE8_CLIPBOARD page cut '+i);}page.removeListener('before-input-event',traceEdit);
// Native page shortcut must focus omnibox; copy/cut/paste in the React field.
nativeKey('ctrl+l');await until(()=>ui('document.activeElement?.id==="url"'));clipboard.writeText('zero-omnibox-fixture','clipboard');nativeKey('ctrl+a','ctrl+v');await until(()=>ui('document.querySelector("#url").value==="zero-omnibox-fixture"'));clipboard.writeText('','clipboard');nativeKey('ctrl+a');await until(()=>ui('(()=>{const f=document.querySelector("#url");return f.selectionStart===0&&f.selectionEnd===f.value.length})()'));nativeKey('ctrl+c');await until(()=>clipboard.readText('clipboard')==='zero-omnibox-fixture');nativeKey('ctrl+x');await until(()=>ui('document.querySelector("#url").value===""'));nativeKey('Escape');
});
await stage('menu',async()=>{
await ui('document.querySelector("#browser-menu").click()');await delay(250);await screenshot('zero-phase8-menu');nativeKey('Escape');await until(()=>ui('document.querySelector("#browser-menu").getAttribute("aria-pressed")==="false"'));
});
await stage('layout',async()=>{
await setMode('workspace','docked');await until(()=>ui('Boolean(document.querySelector(".phase8-workspace"))'));await until(()=>currentBounds().width<browserOnly.width);measurements.dockedWorkspace=measure();await screenshot('zero-phase8-workspace-right');await layoutCall({action:'side',side:'left'});await until(()=>currentBounds().x>0);await screenshot('zero-phase8-workspace-left');await layoutCall({action:'side',side:'right'});await until(()=>currentBounds().x===0);
await setMode('workspace','hidden');await setMode('terminal','docked');await until(()=>ui('Boolean(document.querySelector("#terminal"))'));await until(()=>currentBounds().height<browserOnly.height);measurements.dockedTerminal=measure();await screenshot('zero-phase8-terminal-docked');await focusTerminal();clipboard.writeText('version','clipboard');nativeKey('ctrl+shift+v');await until(()=>ui('document.querySelector(".terminal-tools").textContent.includes("7 chars")'));nativeKey('Return');await until(()=>ui('document.querySelector("#terminal").textContent.includes("0.0.1")'));
await setMode('terminal','hidden');await setMode('workspace','floating');const floatWorkspace=await until(()=>BrowserWindow.getAllWindows().find(x=>x!==w&&x.getTitle()==='Zero Workspace'));await until(()=>floatWorkspace.webContents.executeJavaScript('Boolean(document.querySelector("#inspector"))').catch(()=>false));await until(()=>currentBounds().width===browserOnly.width);assert.equal(floatWorkspace.webContents.getLastWebPreferences().sandbox,true);assert.equal(floatWorkspace.webContents.getLastWebPreferences().nodeIntegration,false);assert.equal(floatWorkspace.webContents.getLastWebPreferences().contextIsolation,true);assert.match(await floatWorkspace.webContents.executeJavaScript('window.zero.command("page info").then(()=>"unexpected",e=>e.message)'),/requires document context/);assert.match(await floatWorkspace.webContents.executeJavaScript('window.zero.layout({action:"reset"}).then(()=>"unexpected",e=>e.message)'),/denied/i);floatWorkspace.setSize(490,490);const beforeMove=floatWorkspace.getBounds();floatWorkspace.setPosition(beforeMove.x+30,beforeMove.y+20);await until(()=>floatWorkspace.getBounds().width>=480);measurements.floatingWorkspace=measure();await screenshot('zero-phase8-floating-workspace');
await setMode('terminal','floating');const floatTerminal=await until(()=>BrowserWindow.getAllWindows().find(x=>x!==w&&x.getTitle()==='Zero Terminal'));await until(()=>floatTerminal.webContents.executeJavaScript('Boolean(document.querySelector(".xterm"))').catch(()=>false));await until(()=>currentBounds().height===browserOnly.height);measurements.bothFloating=measure();await screenshot('zero-phase8-both-floating');await setMode('workspace','hidden');await until(()=>floatWorkspace.isDestroyed());measurements.floatingTerminal=measure();await screenshot('zero-phase8-floating-terminal');await setMode('terminal','docked');await until(()=>floatTerminal.isDestroyed());await setMode('terminal','hidden');await until(viewMatches);assert.deepEqual(currentBounds(),browserOnly);measurements.allClosed=measure();
await layoutCall({action:'reset'});assert.equal((await layoutState()).workspace,'hidden');assert.equal((await layoutState()).terminal,'hidden');clipboard.clear('clipboard');fs.mkdirSync('test-diagnostics',{recursive:true});fs.writeFileSync('test-diagnostics/phase8-layout-memory.json',JSON.stringify(measurements,null,2));console.log('PHASE8_NATIVE_LAYOUT_CLIPBOARD '+JSON.stringify(measurements));
});

 if(failures.length)throw Error(failures.join('; '));
 const closed=new Promise(r=>w.once('closed',r));w.close();await closed;assert.equal(webContents.getAllWebContents().filter(c=>!c.isDestroyed()).length,0);server.closeAllConnections();await new Promise(r=>server.close(r));teardown=true;clearTimeout(watchdog);app.quit();
}
main().catch(e=>{console.error(e);clearTimeout(watchdog);app.exit(1);});
