'use strict';
// Actual Electron application, actual native PTY and OS Unix sockets. Only local fixture writes.
const {app,BrowserWindow,webContents,ipcMain}=require('electron'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),http=require('node:http'),net=require('node:net'),{randomUUID}=require('node:crypto'),{spawn,execFileSync}=require('node:child_process');
const {Client}=require('./reference-clients/node.cjs');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'owl13-test-'));app.setPath('userData',path.join(tmp,'profile'));
const html=fs.readFileSync(path.join(__dirname,'fixtures/automation.html'));
const serve=()=>http.createServer((req,res)=>{res.writeHead(200,{'Content-Type':'text/html','Cache-Control':'no-store'});res.end(req.url==='/next'?'<title>New fixture document</title><h1>New document</h1>':html);});
const first=serve(),second=serve(),delay=ms=>new Promise(r=>setTimeout(r,ms)),report={stages:[],timings:[],clients:[],environment:{cpu:os.availableParallelism(),ramMiB:Math.round(os.totalmem()/1048576),release:os.release()}};
let win,guest,endpoint,failed=false;
async function until(fn,label,ms=15000){const end=Date.now()+ms;while(Date.now()<end){try{const v=await fn();if(v)return v;}catch{}await delay(80);}throw Error('Phase 13 timeout: '+label);}
const x=(...args)=>execFileSync('xdotool',args,{timeout:5000});
async function shot(name){await delay(250);fs.mkdirSync('test-diagnostics',{recursive:true});execFileSync('scrot',['-o',path.resolve('test-diagnostics','phase13-'+name+'.png')]);}
function dialog(mode,name){const p=spawn('node',[path.join(__dirname,'native-browser-dialog.cjs'),'0xOwl external automation|0xOwl automation navigation',mode,'',name?'phase13-'+name:''],{stdio:'inherit'});const promise=new Promise((resolve,reject)=>{p.once('error',reject);p.once('exit',c=>c===0?resolve():reject(Error('Native review dialog driver failed')));});promise.catch(()=>{});return promise;}
function nativeConsent(){const p=spawn('node',[path.join(__dirname,'native-browser-dialog.cjs'),'Native local execution','allow'],{stdio:'inherit'});return new Promise((r,j)=>{p.once('error',j);p.once('exit',c=>c===0?r():j(Error('Terminal consent failed')));});}
function metrics(){return {memoryKiB:app.getAppMetrics().reduce((n,p)=>n+(p.memory?.workingSetSize||0),0),processes:app.getAppMetrics().length};}
async function main(){
 await Promise.all([first,second].map(s=>new Promise(r=>s.listen(0,'127.0.0.1',r))));
 const origin='http://127.0.0.1:'+first.address().port,other='http://127.0.0.1:'+second.address().port;
 require('../src/main.cjs');await app.whenReady();win=await until(()=>BrowserWindow.getAllWindows()[0],'main window');win.setBounds({x:20,y:20,width:1500,height:940});
 const ui=script=>win.webContents.executeJavaScript(script),call=(name,...args)=>ui('window.zero.'+name+'('+args.map(x=>JSON.stringify(x)).join(',')+')');
 const status=()=>call('automationServer',{action:'status'}),act=q=>call('automationServer',q),layout=q=>call('layout',q),focus=async()=>{win.focus();win.webContents.focus();await until(()=>win.isFocused()&&win.webContents.isFocused(),'main focus');};
 const click=async(label)=>{await focus();await until(()=>ui('(()=>{const b=[...document.querySelectorAll("[aria-label=\\"Automation Server\\"] button")].find(x=>x.textContent.trim()==='+JSON.stringify(label)+'&&!x.disabled);if(!b)return false;b.scrollIntoView({block:"center"});b.click();return true;})()'),'button '+label);};
 const command=async(line)=>{const r=await call('command',line);assert(r.ok,JSON.stringify(r));return r.data;};
 async function stage(name,fn){console.log('PHASE13_STAGE_BEGIN '+name);await fn();report.stages.push(name);console.log('PHASE13_STAGE_PASS '+name);}
 const count=()=>guest.executeJavaScript('Number(document.body.dataset.count||0)');
 await until(()=>ui('!!window.zero&&!!document.querySelector("#tabs button")'),'renderer');await focus();await command('open '+origin+'/');guest=await until(()=>webContents.getAllWebContents().find(c=>c.getURL()===origin+'/'),'local fixture guest');
 assert.deepEqual(await guest.executeJavaScript('({zero:typeof window.zero,require:typeof require,process:typeof process})'),{zero:'undefined',require:'undefined',process:'undefined'});
 await layout({action:'mode',kind:'workspace',mode:'docked'});await layout({action:'side',side:'right'});await layout({action:'tool',tool:'settings'});
 await until(()=>ui('!!document.querySelector("[aria-label=\\"Automation Server\\"]")'),'automation UI');
 await ui('document.querySelector("[aria-label=\\"Automation Server\\"]").scrollIntoView({block:"start"})');
 await stage('default-disabled-and-enable',async()=>{const s=await status();assert.equal(s.enabled,false);assert.equal(s.socketPath,null);report.disabled=metrics();await shot('disabled');await click('Enable Automation Server');const on=await until(async()=>{const s=await status();return s.enabled&&s;},'enabled');endpoint=on.socketPath;assert.equal(fs.lstatSync(endpoint).mode&0o777,0o600);assert.equal(fs.lstatSync(path.dirname(endpoint)).mode&0o777,0o700);report.enabled=metrics();await shot('enabled');});
 // Explicit user action creates a ticket; no shell environment or command line carries it.
 async function issue(){await focus();return act({action:'pair'});}
 async function approvePending(){const pending=await until(async()=>{const s=await status();return s.pending[0];},'pending client');await ui('document.querySelector("[aria-label=\\"Pending client\\"]")?.scrollIntoView({block:"center"})');await shot('pending');await click('Approve client');await until(async()=> (await status()).clients.some(c=>c.label===pending.label),'connected client');return pending;}
 async function connect(caps){const p=await issue(),client=new Client(p.socketPath,p.instance),pending=client.connect(p.code,'Native test client',caps);pending.catch(()=>{});await approvePending();await pending;return client;}
 await stage('readonly-denials-and-revoke',async()=>{const c=await connect(['metadata','events']);try{const begin=performance.now();for(let i=0;i<8;i++)assert.equal((await c.request('page.title')).title,'0xOwl protocol fixture');report.timings.push({readCount:8,totalMs:performance.now()-begin});report.connected=metrics();await shot('connected');await assert.rejects(c.request('element.click',{ref:'@0123456789abcdef-1'}),{code:'CAPABILITY_DENIED'});await assert.rejects(c.request('page.title',{tabId:999}),{code:'INVALID_REQUEST'});await assert.rejects(c.request('browser.eval',{}),{code:'UNSUPPORTED_METHOD'});assert.equal(await count(),0);await click('Revoke client');await until(()=>c.closed,'revoked');await assert.rejects(c.request('page.title'));assert.equal(await count(),0);await shot('revoked');}finally{c.closePending();}});
 await stage('native-system-terminal-reference-clients',async()=>{
  await focus();await layout({action:'mode',kind:'terminal',mode:'docked'});await call('localTerminal',{action:'view',view:'system'});const consent=nativeConsent();consent.catch(()=>{});const shell=await call('localTerminal',{action:'create',profile:'bash'});await consent;assert(shell.id);
  const output=async()=>{const r=await call('localTerminal',{action:'read',id:shell.id,after:0});return r.entries.map(x=>x.text).join('');};
  await until(async()=> (await output()).length>0,'native shell');
  async function input(text){await focus();await call('localTerminal',{action:'input',id:shell.id,text});}
  for(const [label,exe,file,marker] of [['Python','python3','python.py','PYTHON'],['Node','node','node.cjs','NODE']]){
   const pair=await issue(),script=path.join(__dirname,'reference-clients',file),before=(await output()).length;
   await input(exe+' '+JSON.stringify(script)+' '+JSON.stringify(pair.socketPath)+' '+JSON.stringify(pair.instance)+' --fixture\n');
   await until(async()=> (await output()).slice(before).includes('One-use pairing code (hidden):'),'private code prompt');
   await input(pair.code+'\n');const d=dialog('allow',label.toLowerCase()+'-review');await approvePending();await d;
   for(let i=1;i<4;i++)await dialog('allow');
   await until(async()=> (await output()).slice(before).includes(marker+'_CLIENT_PASS'),label+' native client completion',25000);
   const text=(await output()).slice(before);assert(text.includes(marker+'_TITLE'));assert(text.includes(marker+'_DISCOVERY'));assert(text.includes(marker+'_TABLE'));assert(text.includes(marker+'_FIXTURE_PASS'));assert(!text.includes(pair.code),'Pairing credential echoed in native terminal');
   assert.equal(await count(),label==='Python'?2:4);report.clients.push({language:label,nativePty:true,fixtureOperations:4,success:true});await shot(label.toLowerCase()+'-terminal');
   await until(async()=> (await status()).clients.length===0,'client disconnect');
  }
  await focus();await call('localTerminal',{action:'close',id:shell.id});await layout({action:'mode',kind:'terminal',mode:'hidden'});
 });
 await stage('stale-reference-and-cancel-review',async()=>{const c=await connect(['metadata','discover','interact','events']);try{await c.request('events.subscribe');const scan=await c.request('page.scan',{limit:50});assert(!JSON.stringify(scan).includes('fixture-hidden-value'));assert(!scan.elements.some(e=>e.name==='Sensitive fixture'));const button=scan.elements.find(e=>e.name==='Run fixture');assert(button);const next=await c.request('page.scan',{limit:50});await assert.rejects(c.request('element.click',{ref:button.ref}),{code:'STALE_ELEMENT'});assert.equal(await count(),4);
 const fresh=next.elements.find(e=>e.name==='Run fixture');const requestId=randomUUID(),operation=c.request('element.click',{ref:fresh.ref},requestId);operation.catch(()=>{});await until(()=>execFileSync('wmctrl',['-l'],{encoding:'utf8'}).includes('0xOwl external automation'),'pending native action review');await shot('operation-pending');assert((await c.request('request.cancel',{id:requestId})).requested);await assert.rejects(operation,{code:'OPERATION_CANCELLED'});assert.equal(await count(),4);assert(c.events.some(e=>e.event==='operation.started'));await until(async()=> !(await status()).clients[0]?.operation,'drained executor');await c.disconnect();}finally{c.closePending();}});
 await stage('scope-invalidation-and-navigation',async()=>{let c=await connect(['metadata','navigate','events']);await c.request('events.subscribe');await assert.rejects(c.request('page.navigate',{url:other+'/'}),{code:'ORIGIN_CHANGED'});assert.equal(guest.getURL(),origin+'/');const d=dialog('allow','navigation-review');const nav=c.request('page.navigate',{url:origin+'/next'});nav.catch(()=>{});await d;const result=await nav;assert(result.dispatched&&result.authorizationEnds);await until(()=>guest.getURL()===origin+'/next'&&!guest.isLoading(),'reviewed same-origin navigation');await until(()=>c.closed,'new document revoked');assert(c.events.some(e=>e.event==='page.navigationStarted'||e.event==='session.ended'));await assert.rejects(c.request('page.title'));await focus();await command('open '+origin+'/');await until(()=>guest.getURL()===origin+'/'&&!guest.isLoading(),'fixture restored');c=await connect(['metadata']);await focus();await command('open '+other+'/');await until(()=>c.closed,'cross-origin session invalidated');await assert.rejects(c.request('page.title'));await focus();await command('tab private');await assert.rejects(act({action:'pair'}));const s=await status();assert.equal(s.clients.length,0);});
 await stage('shutdown-and-cleanup',async()=>{await click('Disable Automation Server');await until(async()=> !(await status()).enabled,'disabled');assert(!fs.existsSync(endpoint));report.cleaned=metrics();await shot('shutdown-disabled');});
 fs.mkdirSync('test-diagnostics',{recursive:true});fs.writeFileSync('test-diagnostics/phase13-report.json',JSON.stringify(report,null,2));console.log('PHASE13_REPORT '+JSON.stringify(report));win.close();await until(()=>win.isDestroyed(),'browser closed');
}
app.on('window-all-closed',()=>{first.close();second.close();if(!failed)app.quit();});
main().catch(e=>{failed=true;console.error(e.stack);try{fs.mkdirSync('test-diagnostics',{recursive:true});execFileSync('scrot',['-o',path.resolve('test-diagnostics','phase13-failure.png')]);}catch{}first.close();second.close();app.exit(1);});
