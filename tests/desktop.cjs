'use strict';
const {app,BrowserWindow,webContents,nativeImage}=require('electron');const assert=require('node:assert/strict');const http=require('node:http');const fs=require('node:fs');const os=require('node:os');const path=require('node:path');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'zero-test-'));app.setPath('userData',profile);
const fixture=fs.readFileSync(path.join(__dirname,'../demo/index.html'));const advanced=fs.readFileSync(path.join(__dirname,'../demo/advanced.html'));const frameFixture=fs.readFileSync(path.join(__dirname,'../demo/advanced-frame.html'));const server=http.createServer((req,res)=>{res.setHeader('Content-Type','text/html');res.end(req.url==='/frame.html'?'<button>Frame button</button>':req.url==='/advanced'?advanced:req.url==='/advanced-frame.html'?frameFixture:fixture);});
const delay=ms=>new Promise(r=>setTimeout(r,ms));async function until(fn){for(let i=0;i<100;i++){const v=await fn();if(v)return v;await delay(100);}throw Error('Timed out waiting for desktop state');}
let diagnosticPage,diagnosticWindow;
async function diagnostics(){if(!diagnosticPage||diagnosticPage.isDestroyed())return;const dir=path.join(process.cwd(),'test-diagnostics');fs.mkdirSync(dir,{recursive:true});if(await diagnosticPage.executeJavaScript('document.title==="Zero advanced local fixture"')){fs.writeFileSync(path.join(dir,'advanced-page.png'),(await diagnosticPage.capturePage()).toPNG());fs.writeFileSync(path.join(dir,'advanced-state.json'),JSON.stringify(await diagnosticPage.executeJavaScript('({scrollY,edit:document.querySelector("#edit")?.innerHTML,key:document.querySelector("#key-result")?.textContent,title:document.title})'),null,2));return;}const data=await diagnosticPage.executeJavaScript(`(()=>{const b=document.getElementById('submit');const r=b.getBoundingClientRect();return {events:window.pointerTrace,result:document.getElementById('result').textContent,rect:r.toJSON(),hit:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.outerHTML,viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio},focused:document.hasFocus()}})()`);data.bounds=diagnosticWindow.contentView.children.map(v=>v.getBounds());data.windowFocused=diagnosticWindow.isFocused();data.windowVisible=diagnosticWindow.isVisible();data.pageFocused=diagnosticPage.isFocused();data.uiPointerTrace=await diagnosticWindow.webContents.executeJavaScript('window.uiPointerTrace||[]');console.log('SUBMIT_DIAGNOSTICS',JSON.stringify(data));fs.writeFileSync(path.join(dir,'submit.json'),JSON.stringify(data,null,2));fs.writeFileSync(path.join(dir,'page.png'),(await diagnosticPage.capturePage()).toPNG());}
async function physicalProbe(){
  if(!diagnosticPage||diagnosticPage.isDestroyed()||!diagnosticWindow)return;
  const {execFile}=require('node:child_process');
  const {promisify}=require('node:util');
  const execute=promisify(execFile);
  const view=diagnosticWindow.contentView.children.find(v=>v.webContents===diagnosticPage);
  if(!view)return;
  const rect=await diagnosticPage.executeJavaScript('document.getElementById("submit").getBoundingClientRect().toJSON()');
  const b=diagnosticWindow.getContentBounds(),v=view.getBounds();
  const x=Math.round(b.x+v.x+rect.x+rect.width/2),y=Math.round(b.y+v.y+rect.y+rect.height/2);
  // Diagnostic only, AFTER the application's original assertion failed. Never turn failure into a pass.
  await execute('xdotool',['mousemove','--sync',String(x),String(y),'click','1'],{timeout:3000});
  try{await until(()=>diagnosticPage.executeJavaScript('document.getElementById("result").textContent==="Submitted"'));}catch{}
  const data=await diagnosticPage.executeJavaScript('({events:window.pointerTrace,result:document.getElementById("result").textContent})');
  console.log('PHYSICAL_POINTER_DIAGNOSTICS',JSON.stringify({x,y,...data}));
  fs.writeFileSync(path.join(process.cwd(),'test-diagnostics','physical-pointer.json'),JSON.stringify({x,y,...data},null,2));
}
const watchdog=setTimeout(()=>{console.error('Desktop watchdog timed out');app.exit(1);},180000);
async function main(){await new Promise(r=>server.listen(0,'127.0.0.1',r));require('../src/main.cjs').authorizeFixture('http://127.0.0.1:'+server.address().port);await app.whenReady();const w=await until(()=>BrowserWindow.getAllWindows()[0]);await until(()=>w.webContents.executeJavaScript('Boolean(window.zero && document.querySelector("#tabs button"))').catch(()=>false));
assert(await w.webContents.executeJavaScript('Boolean(document.querySelector("[data-renderer=react]")&&document.querySelector(".xterm"))'),'React and xterm must be mounted');
const ui=script=>w.webContents.executeJavaScript(script);
const {execFileSync}=require('node:child_process');
const nativeKey=(...keys)=>execFileSync('xdotool',['key',...keys],{timeout:3000});
const focusTerminal=async()=>{
  w.focus();w.webContents.focus();
  const rect=await ui('document.querySelector("#terminal").getBoundingClientRect().toJSON()');
  const b=w.getContentBounds();
  execFileSync('xdotool',['mousemove',String(Math.round(b.x+rect.x+30)),String(Math.round(b.y+rect.y+20)),'click','1'],{timeout:3000});
  await ui('document.querySelector("#terminal textarea").focus()');
  await until(()=>w.webContents.isFocused()&&ui('document.activeElement===document.querySelector("#terminal textarea")'));
};
async function screenshot(name){
  fs.mkdirSync('test-diagnostics',{recursive:true});
  if(process.env.CI)execFileSync('scrot',['-o','-u',path.resolve('test-diagnostics',name+'.png')],{timeout:5000});
  else fs.writeFileSync(path.join('test-diagnostics',name+'.png'),(await w.webContents.capturePage()).toPNG());
}
async function viewMatches(){
  const rect=await ui('(()=>{const r=document.getElementById("viewport").getBoundingClientRect();return {x:Math.floor(r.x),y:Math.floor(r.y),width:Math.floor(r.width),height:Math.floor(r.height)}})()');
  const view=w.contentView.children.find(v=>v.webContents===page);
  return view&&JSON.stringify(view.getBounds())===JSON.stringify(rect);
}
const run=line=>w.webContents.executeJavaScript('window.zero.command('+JSON.stringify(line)+')');const ok=async line=>{const r=await run(line);assert.equal(r.ok,true,JSON.stringify(r));return r.data;};const url='http://127.0.0.1:'+server.address().port;
await ok('open '+url);assert.equal(await ok('page title'),'Zero local demo');const page=await until(()=>webContents.getAllWebContents().find(c=>c.getURL().startsWith(url)));assert.equal(await page.executeJavaScript('typeof require'),'undefined');assert.equal(await page.executeJavaScript('typeof window.zero'),'undefined');const prefs=page.getLastWebPreferences();assert.equal(prefs.sandbox,true);assert.equal(prefs.nodeIntegration,false);assert.equal(prefs.contextIsolation,true);assert.equal(prefs.webSecurity,true);
const outsider=new BrowserWindow({show:false,webPreferences:{preload:path.join(__dirname,'unauthorized-preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false}});await outsider.loadURL('data:text/html,<title>IPC negative test</title>');assert.match(await outsider.webContents.executeJavaScript('window.attemptUnauthorized()'),/Untrusted IPC sender/);assert.match(await outsider.webContents.executeJavaScript('window.attemptUnauthorizedSettings()'),/Untrusted IPC sender/);assert.match(await outsider.webContents.executeJavaScript('window.attemptUnauthorizedClipboard()'),/Untrusted IPC sender/);outsider.destroy();
diagnosticPage=page;diagnosticWindow=w;
await w.webContents.executeJavaScript(`window.uiPointerTrace=[];for(const type of ['pointerdown','pointerup','click'])document.addEventListener(type,e=>window.uiPointerTrace.push({type,x:e.clientX,y:e.clientY,target:e.target.id||e.target.tagName}),true)`);
w.show();w.focus();page.focus();await until(()=>w.isFocused()&&page.isFocused());
page.on('before-mouse-event',(_event,input)=>console.log('NATIVE_MOUSE',JSON.stringify(input)));
const first=(await ok('page scan')).elements;assert(first.some(r=>r.name==='Name'));assert.equal((await run('click "Duplicate"')).code,'AMBIGUOUS');const pending=run('wait "Disabled"');await until(async()=> (await run('page title')).code==='BUSY');assert.equal((await ok('stop')).requested,true);assert.equal((await pending).code,'CANCELLED');await ok('element highlight '+first.find(r=>r.name==='Name').id);await ok('fill "Name" "Example User"');assert.equal(await page.executeJavaScript('document.getElementById("name").value'),'Example User');await ok('click "Submit"');try{await until(async()=>await page.executeJavaScript('document.getElementById("result").textContent')==='Submitted');}finally{await diagnostics();}assert.equal(await page.executeJavaScript('document.getElementById("result").textContent'),'Submitted');assert(await page.executeJavaScript('window.pointerTrace.some(e=>e.type==="click"&&e.target==="submit"&&e.trusted)'),'Submit must receive a trusted native click');
await ok('clear "Name"');assert.equal(await page.executeJavaScript('document.getElementById("name").value'),'');
await ok('check "Remember me"');await until(()=>page.executeJavaScript('document.getElementById("remember").checked'));await ok('uncheck "Remember me"');assert.equal(await page.executeJavaScript('document.getElementById("remember").checked'),false);
await ok('double-click "Double target"');
await until(()=>page.executeJavaScript('document.getElementById("double").dataset.done==="yes"'));
assert(await page.executeJavaScript('window.pointerTrace.some(e=>e.type==="dblclick"&&e.target==="double"&&e.trusted&&e.detail===2)'),'Double-click must be a trusted dblclick event');
await ok('focus "Name"');
assert.equal(await page.executeJavaScript('document.activeElement.id'),'name','Focus must reach the named field');
await ok('hover "Hover target"');
await until(()=>page.executeJavaScript('document.getElementById("hover").dataset.done==="yes"'));
console.log('Native focus, hover and double-click verified');
assert.equal((await run('click "Disabled"')).code,'UNAVAILABLE');assert.equal((await run('fill "Read only" "Change"')).code,'UNAVAILABLE');
const hidden=first.find(row=>row.tag==='button'&&!row.visible);
assert(hidden,'Hidden button must be represented as invisible');
assert.equal((await run('click '+hidden.id)).code,'UNAVAILABLE');
assert.equal((await run('fill "Password" "blocked"')).code,'UNAVAILABLE');
const second=(await ok('page scan')).elements;assert.notEqual(first[0].id,second[0].id);assert.equal((await run('click '+first[0].id)).code,'STALE');await ok('click "Insert element"');const third=(await ok('page scan')).elements;assert(third.some(r=>r.name==='Dynamic'));await ok('click "Dynamic"');assert.equal((await run('click '+third.find(r=>r.name==='Dynamic').id)).ok,false);assert((await ok('extract text')).includes('Submitted'));assert((await ok('extract table')).length>0);
// Exercise actual renderer snapshots, not only direct IPC result objects.
await w.webContents.executeJavaScript('document.querySelector("#inspector button[data-command]").click()');
await until(()=>w.webContents.executeJavaScript('document.querySelectorAll("#elements code").length>0'));
// Actual UI filters, native terminal completion and cancellation.
await ui(`(()=>{const field=document.querySelector('#element-search');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(field,'Name');field.dispatchEvent(new Event('input',{bubbles:true}));})()`);
await until(()=>ui('document.querySelectorAll("#elements article").length===1'));
assert.match(await ui('document.querySelector("#elements article strong").textContent'),/Name/);
await ui(`(()=>{const field=document.querySelector('#element-search');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(field,'');field.dispatchEvent(new Event('input',{bubbles:true}));})()`);
await until(()=>ui('document.querySelectorAll("#elements article").length>1'));
await ui('window.terminalKeyTrace=[];document.addEventListener("keydown",e=>window.terminalKeyTrace.push({key:e.ctrlKey?e.key:"[key]",ctrl:e.ctrlKey,target:e.target.className}),true)');
const generationBeforeCompletion=await ui('window.zero.getState().then(s=>s.tabs.find(t=>t.id===s.active).scanGeneration)');
await focusTerminal();
execFileSync('xdotool',['type','--clearmodifiers','page s'],{timeout:3000});
nativeKey('Tab','Return');
await until(()=>ui('window.zero.getState().then(s=>s.tabs.find(t=>t.id===s.active).scanGeneration>'+generationBeforeCompletion+')'));
await until(()=>ui('document.querySelector("#element-count")?.textContent.includes("of")&&document.querySelectorAll("#elements code").length>0'));
await until(()=>ui('document.querySelector(".statusbar").textContent.includes("Completed: page scan")'));
const cancelViaTerminal=run('wait "Disabled"');
await until(async()=> (await run('page title')).code==='BUSY');
await focusTerminal();nativeKey('ctrl+c');
const cancelled=await cancelViaTerminal;
console.log('TERMINAL_KEY_DIAGNOSTICS',JSON.stringify({keys:await ui('window.terminalKeyTrace'),status:await ui('document.querySelector(".statusbar").textContent')}));
assert.equal(cancelled.code,'CANCELLED','Native terminal Ctrl+C cancels pending operation');
await until(viewMatches);
const oldBounds=w.contentView.children.find(v=>v.webContents===page).getBounds();
await ui(`document.querySelector('[aria-label="Resize inspector"]').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true}))`);
await until(()=>{const b=w.contentView.children.find(v=>v.webContents===page).getBounds();return b.width<oldBounds.width;});
await until(viewMatches);
const oldHeight=w.contentView.children.find(v=>v.webContents===page).getBounds().height;
await ui(`document.querySelector('[aria-label="Resize terminal"]').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowUp',bubbles:true}))`);
await until(()=>w.contentView.children.find(v=>v.webContents===page).getBounds().height<oldHeight);
await until(viewMatches);
await screenshot('zero-dark');
await ui(`document.querySelector('[title="Settings"]').click()`);
await until(()=>ui('Boolean(document.querySelector("[aria-label=Theme]"))'));
await until(()=>w.contentView.children.find(v=>v.webContents===page).getBounds().width===0);
await ui(`(()=>{const s=document.querySelector('[aria-label=Theme]');s.value='light';s.dispatchEvent(new Event('change',{bubbles:true}));})()`);
await ui('document.querySelector("[aria-label=Theme]").closest("form").requestSubmit()');
await until(()=>ui('document.documentElement.dataset.theme==="light"'));
assert.equal(JSON.parse(fs.readFileSync(path.join(profile,'zero-settings.json'),'utf8')).theme,'light');
await screenshot('zero-settings-light');
await ui(`document.querySelector('[title="Browser"]').click()`);await until(viewMatches);
// Bounds alone do not prove the compositor has painted the restored page.
await until(async()=>{
  await screenshot('zero-light');
  if(!process.env.CI)return true;
  const capture=nativeImage.createFromPath(path.resolve('test-diagnostics','zero-light.png'));
  const {width,height}=capture.getSize(),bitmap=capture.toBitmap();
  const rect=w.contentView.children.find(v=>v.webContents===page).getBounds();
  // The controlled fixture has a white document; the local light shell is #F6F8FA.
  let white=0;
  for(const a of [.55,.7,.85])for(const b of [.55,.7,.85]){
    const x=Math.floor(rect.x+rect.width*a),y=Math.floor(rect.y+rect.height*b);
    if(x<0||y<0||x>=width||y>=height)continue;
    const i=(y*width+x)*4;
    if(bitmap[i]===255&&bitmap[i+1]===255&&bitmap[i+2]===255)white++;
  }
  return white>=3;
});
console.log('Restored browser surface visually verified in light theme');
await ui(`document.querySelector('[title="Settings"]').click()`);
await until(()=>ui('Boolean(document.querySelector("[aria-label=Theme]"))'));
await ui(`(()=>{const s=document.querySelector('[aria-label=Theme]');s.value='dark';s.dispatchEvent(new Event('change',{bubbles:true}));})()`);
await ui('document.querySelector("[aria-label=Theme]").closest("form").requestSubmit()');
await until(()=>ui('document.documentElement.dataset.theme==="dark"'));
await ui(`document.querySelector('[title="Browser"]').click()`);await until(viewMatches);
assert.equal(await ui('window.zero.saveSettings({theme:"bad"}).then(()=>false,()=>true)'),true);
console.log('React, xterm completion/cancellation, inspector filters, resizing and persisted theme verified');
const shownRef=await w.webContents.executeJavaScript('document.querySelector("#elements code").textContent');
assert(shownRef);
const waiting=run('wait "Disabled"');
await until(async()=> (await run('page title')).code==='BUSY');
assert.equal((await run('tab close 1')).code,'BUSY','Closing a busy tab must not release its lock');
await page.loadURL(url+'?navigation=1');
assert.equal((await waiting).code,'CANCELLED','External navigation must cancel an active wait');
assert.equal((await run('click '+shownRef)).code,'STALE','Previous document reference must never resolve');
await until(()=>w.webContents.executeJavaScript('document.querySelectorAll("#elements code").length===0'));
await ok('page scan');
assert.equal((await run('wait "Disabled"')).code,'TIMEOUT','Real desktop wait must time out');
await w.webContents.executeJavaScript('document.querySelector("#inspector button[data-command]").click()');
await until(()=>w.webContents.executeJavaScript('document.querySelectorAll("#elements code").length>0'));
const activeRef=await w.webContents.executeJavaScript('document.querySelector("#elements code").textContent');
await ok('tab new');
await until(()=>w.webContents.executeJavaScript('document.querySelectorAll("#elements code").length===0'));
assert.equal((await run('click '+activeRef)).code,'STALE','A different tab must reject the prior reference');
console.log('Navigation, operation timeout and real inspector invalidation verified');
assert.equal((await ok('tab list')).length,2);await ok('tab switch 1');assert.equal(await ok('page title'),'Zero local demo');await ok('tab close 2');await ok('tab private');await ok('open '+url);const privatePage=webContents.getAllWebContents().find(c=>c.id!==page.id&&c.getURL().startsWith(url));assert(privatePage);assert.notEqual(privatePage.session,page.session);assert.equal(privatePage.session.isPersistent(),false);await ok('open '+url+'/private-only');const saved=await ui('window.zero.getLibrary()');assert(!saved.history.some(e=>e.url.includes('/private-only')),'Private page must not enter persistent history');assert(saved.history.some(e=>e.url.startsWith(url)),'Normal history must persist');assert.equal(await ui('window.zero.libraryAction("toggle-bookmark").then(()=>false,()=>true)'),true);await ok('tab switch 1');w.setSize(1000,700);await delay(300);assert(w.contentView.children.some(v=>v.webContents===page&&v.getBounds().width>0));await until(viewMatches);
await ui('document.querySelector("#inspector button[data-command]").click()');await until(()=>ui('document.querySelectorAll("#elements code").length>0'));
const detachRef=await ui('document.querySelector("#elements code").textContent');
const detachWait=run('wait "Disabled"');await until(async()=> (await run('page title')).code==='BUSY');page.debugger.detach();assert.equal((await detachWait).code,'CANCELLED');assert.equal((await run('click '+detachRef)).code,'STALE');await until(()=>ui('document.querySelectorAll("#elements code").length===0'));
await ui('document.querySelector("#inspector button[data-command]").click()');await until(()=>ui('document.querySelectorAll("#elements code").length>0'));
page.forcefullyCrashRenderer();await until(()=>ui('window.zero.getState().then(s=>s.tabs.find(t=>t.id===s.active)?.crashed)'));await until(()=>ui('document.querySelectorAll("#elements code").length===0'));await ok('reload');await until(()=>ui('window.zero.getState().then(s=>{const t=s.tabs.find(t=>t.id===s.active);return t&&!t.crashed&&!t.loading})'));assert.equal(await ok('page title'),'Zero local demo');
console.log('Debugger detachment and renderer crash recovery verified');
console.log('Phase 2.2 desktop assertions preserved');
await ok('open '+url+'/advanced');await until(()=>page.executeJavaScript('document.title==="Zero advanced local fixture"'));
let advancedRows=(await ok('page scan')).elements;
const ref=name=>{const row=advancedRows.find(x=>x.name===name);assert(row,'Missing '+name);return row.id;};
assert(advancedRows.some(x=>x.name==='Nested shadow'&&x.shadow));
assert.equal((await run('click "Duplicate shadow"')).code,'AMBIGUOUS');
assert.equal((await run('click "Disabled shadow"')).code,'UNAVAILABLE');
assert(advancedRows.some(x=>x.tag==='button'&&x.shadow&&!x.visible),'Hidden shadow discovered');
await ok('click '+ref('Single shadow'));await until(()=>page.executeJavaScript('document.querySelector("#shadow-host").shadowRoot.querySelector("#single").dataset.clicked==="true"'));
await ok('click '+ref('Nested shadow'));await until(()=>page.executeJavaScript('document.querySelector("#shadow-host").shadowRoot.querySelector("#nested").shadowRoot.querySelector("#deep").dataset.clicked==="true"'));
const oldShadow=ref('Nested shadow');await ok('click "Replace shadow"');assert.equal((await run('click '+oldShadow)).ok,false,'Replaced shadow reference rejected');
advancedRows=(await ok('page scan')).elements;
await ok('select "Advanced country" "Japan"');assert.equal(await page.executeJavaScript('document.querySelector("#country").value'),'Japan');
await ok('press "Keyboard target" Enter');await until(()=>page.executeJavaScript('document.querySelector("#key-result").textContent==="true"'));
await ok('fill "Editable note" "Updated note"');assert.equal(await page.executeJavaScript('document.querySelector("#edit").innerText'),'Updated note');
const cleared=await run('clear "Editable note"');console.log('CONTENTEDITABLE_CLEAR',JSON.stringify({result:cleared,dom:await page.executeJavaScript('({text:document.querySelector("#edit").textContent,html:document.querySelector("#edit").innerHTML})')}));assert.equal(cleared.ok,true,JSON.stringify(cleared));assert.equal(await page.executeJavaScript('document.querySelector("#edit").textContent'),'');
await ok('page watch start');const old=ref('Keyboard target');await page.executeJavaScript('document.querySelector("#key").setAttribute("aria-label","Changed keyboard")');
await until(async()=>{const r=await run('page watch status');return r.ok&&r.data.dirty;});
assert.equal((await run('click '+old)).code,'STALE');await ok('page watch stop');
await ok('element refresh');await ok('click "Insert delayed"');assert.equal((await ok('wait visible "role=button;name=Delayed control" 4000')).matched,true);
assert.equal((await run('wait exists "Never appears" 200')).code,'TIMEOUT');
const waitAdvanced=run('wait exists "Never appears" 10000');await until(async()=> (await run('page title')).code==='BUSY');await ok('stop');assert.equal((await waitAdvanced).code,'CANCELLED');
const filtered=await ok('element filter role=button visible=true');assert(filtered.total>0&&filtered.elements.every(x=>x.type==='button'&&x.visible));
await ok('scroll bottom');assert(await page.executeJavaScript('scrollY>0'));await ok('scroll top');assert.equal(await page.executeJavaScript('scrollY'),0);
await ok('scroll to "Bottom target"');assert(await page.executeJavaScript('scrollY>0'));await ok('scroll top');
const frameRows=await ok('frame list');console.log('PHASE3_FRAME_LIST',JSON.stringify(frameRows));
const same=frameRows.find(f=>!f.main&&f.supported);assert(same,'Same-origin frame discovered');
const cross=frameRows.find(f=>!f.supported);assert(cross,'Cross-origin frame reported');assert.equal((await run('frame select '+cross.id)).code,'UNSUPPORTED_FRAME');
await ok('frame select '+same.id);const frameScan=(await ok('page scan')).elements;assert(frameScan.some(x=>x.name==='Frame action'&&x.frameOrigin===url));
await ok('click "Frame action"');await until(()=>page.executeJavaScript('document.querySelector("#same").contentDocument.querySelector("#result").textContent==="true"'));
const frameRef=frameScan.find(x=>x.name==='Frame action').id;
await page.executeJavaScript('document.querySelector("#same").src="/advanced-frame.html?next=1"');
await until(()=>page.executeJavaScript('document.querySelector("#same").contentDocument?.location.search==="?next=1"&&document.querySelector("#same").contentDocument.readyState==="complete"'));
assert.equal((await run('click '+frameRef)).code,'STALE','Frame navigation invalidates its old reference');
await ok('frame reset');assert.equal((await run('click '+frameRef)).code,'STALE');
await page.executeJavaScript('(()=>{const d=document.createElement("div");d.id="limit-fixture";d.hidden=true;for(let i=0;i<510;i++){const b=document.createElement("button");b.textContent="Bound "+i;d.append(b);}document.body.append(d);})()');
const limited=await run('wait hidden "Missing beyond scan limit" 3000');assert.equal(limited.code,'DISCOVERY_LIMIT','Bounded discovery cannot assert absence');
await page.executeJavaScript('document.querySelector("#limit-fixture").remove()');
await ok('extract links');assert.equal((await ok('data deduplicate')).rowCount,2);await ok('data sort text desc');assert.equal((await ok('data preview')).rows[0].text,'Beta');await ok('data filter text Alpha');assert.equal((await ok('data preview')).rowCount,1);await ok('data clear');
await ok('extract table');assert((await ok('data preview')).rowCount>=3);
async function nativeExport(format){
 const target=path.join(profile,'phase3-export.'+format);
 const pendingExport=run('export '+format);
 try{
  await until(()=>{try{return /Export .*dataset/i.test(execFileSync('xdotool',['getactivewindow','getwindowname'],{timeout:1000}).toString());}catch{return false;}});
  nativeKey('ctrl+l','ctrl+a');
  execFileSync('xdotool',['type','--clearmodifiers',target],{timeout:3000});
  const windowId=execFileSync('xdotool',['getactivewindow'],{timeout:1000}).toString().trim();
  const geometry=execFileSync('xdotool',['getwindowgeometry','--shell',windowId],{timeout:1000}).toString();
  const width=Number(/WIDTH=(\d+)/.exec(geometry)?.[1]),height=Number(/HEIGHT=(\d+)/.exec(geometry)?.[1]);
  assert(width>100&&height>100,'Native save dialog geometry unavailable');
  execFileSync('xdotool',['mousemove','--window',windowId,String(width-50),String(height-25),'click','1'],{timeout:3000});
  await until(()=>fs.existsSync(target));
  const result=await pendingExport;assert.equal(result.ok,true,JSON.stringify(result));
  return fs.readFileSync(target,'utf8');
 }catch(e){await screenshot('zero-export-failure').catch(()=>{});nativeKey('Escape');await pendingExport.catch(()=>{});throw e;}
}
const json=JSON.parse(await nativeExport('json'));assert.equal(json.rows[1].column2,'=1+1');assert.equal(json.origin,url);
const csv=await nativeExport('csv');assert(csv.includes('"Unicode café","\'=1+1"'));assert(csv.includes('"Comma, ""quote"""'));console.log('Native JSON and CSV save dialogs and on-disk bytes verified');
await ok('page scan');await ui('document.querySelector("[title=Settings]").click()');await until(()=>w.contentView.children.find(v=>v.webContents===page).getBounds().width===0);assert.equal((await run('click "Changed keyboard"')).code,'DENIED');await ui('document.querySelector("[title=Browser]").click()');await until(viewMatches);
await ui('document.querySelector("#inspector button[data-command]").click()');await until(()=>ui('document.querySelectorAll("#elements code").length>0'));
await ui('Array.from(document.querySelectorAll("#inspector button")).find(b=>b.textContent==="Watch DOM").click()');
await until(()=>ui('document.querySelector("#inspector").textContent.includes("Live · monitoring")'));
await ui('Array.from(document.querySelectorAll("#inspector label")).find(l=>l.textContent.includes("Auto-refresh")).querySelector("input").click()');
await page.executeJavaScript('document.querySelector("#key").setAttribute("aria-label","Live updated control")');
await until(()=>ui('Array.from(document.querySelectorAll("#elements article strong")).some(e=>e.textContent==="Live updated control")'));
await ui('Array.from(document.querySelectorAll("#inspector button")).find(b=>b.textContent==="Stop watch").click()');
await until(()=>ui('document.querySelector("#inspector").textContent.includes("Static snapshot")'));
await screenshot('zero-phase3');
assert.equal((await run('tab recover')).code,'UNAVAILABLE','Healthy target cannot be discarded via recovery');
const crashedId=await ui('window.zero.getState().then(s=>s.active)');
page.forcefullyCrashRenderer();await until(()=>ui('window.zero.getState().then(s=>s.tabs.find(t=>t.id===s.active)?.crashed)'));
const recovering=run('tab recover');
try{
 await until(()=>{try{return /Recover browser target/i.test(execFileSync('xdotool',['getactivewindow','getwindowname'],{timeout:1000}).toString());}catch{return false;}});
 const modal=execFileSync('xdotool',['getactivewindow'],{timeout:1000}).toString().trim();
 const geo=execFileSync('xdotool',['getwindowgeometry','--shell',modal],{timeout:1000}).toString();
 const width=Number(/WIDTH=(\d+)/.exec(geo)?.[1]),height=Number(/HEIGHT=(\d+)/.exec(geo)?.[1]);
 assert(width>100&&height>80);execFileSync('xdotool',['mousemove','--window',modal,String(width-60),String(height-25),'click','1'],{timeout:3000});
 const recovered=await recovering;assert.equal(recovered.ok,true,JSON.stringify(recovered));assert.equal(recovered.data.discardedTabId,crashedId);assert.notEqual(recovered.data.newTabId,crashedId);
 await until(()=>page.isDestroyed());assert.equal(await ui('window.zero.getState().then(s=>s.active)'),recovered.data.newTabId);
 assert.equal((await ok('data list')).rowCount,0,'Fresh recovery target has no prior dataset');
}catch(error){await screenshot('zero-recovery-failure').catch(()=>{});nativeKey('Escape');await recovering.catch(()=>{});throw error;}
console.log('Explicit crashed-target recreation and data disposal verified');
console.log('Phase 3 native shadow, frame, keyboard, watch, waits, datasets and guards verified');
console.log('Desktop integration assertions passed');}
main().then(()=>{clearTimeout(watchdog);server.close();app.exit(0);},async e=>{console.error(e);await diagnostics().catch(console.error);await physicalProbe().catch(console.error);clearTimeout(watchdog);server.close();app.exit(1);});