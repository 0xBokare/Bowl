'use strict';
// Real signed-out pages. Only browser commands and counts are logged.
const {app,BrowserWindow}=require('electron'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'bowl-live-'));
app.setPath('userData',profile);
require('../src/main.cjs');
const pause=n=>new Promise(r=>setTimeout(r,n));
async function main(){
 await app.whenReady();
 const win=BrowserWindow.getAllWindows()[0],ui=s=>win.webContents.executeJavaScript(s);
 const call=(k,...a)=>ui('window.zero.'+k+'('+a.map(x=>JSON.stringify(x)).join(',')+')');
 for(let i=0;i<100;i++){if(await ui('!!window.zero&&!!document.querySelector("#tabs button")').catch(()=>false))break;await pause(100);}
 const cmd=async line=>{const r=await call('command',line);if(!r.ok)throw Error(r.code);return r.data;};
 const assert=require('node:assert/strict'),{dialog}=require('electron');
 let prompts=0,passed=0,failed=0,blocked=0,effects=0;
 // A dialog request is an immediate test failure. No driver accepts prompts.
 for(const key of ['showMessageBox','showMessageBoxSync','showOpenDialog','showSaveDialog']){
  dialog[key]=()=>{prompts++;throw Error('UNEXPECTED_DIALOG');};
 }
 const publicOnly=process.argv.includes('--public-only');
 const server=!publicOnly&&require('node:http').createServer((_,res)=>{
  res.setHeader('Content-Type','text/html; charset=utf-8');
  res.end(`<title>Field tests</title><label>Alpha<input id=a></label>
  <label>Beta<input id=b></label><input aria-label=Twin><input aria-label=Twin>
  <input type=password aria-label=Secret><input type=hidden aria-label=Token>
  <input disabled aria-label=Disabled><input readonly aria-label=Locked>
  <input hidden aria-label=Invisible><iframe srcdoc="<input aria-label=Nested>"></iframe>
  <script>document.querySelector('#a').oninput=e=>{
   if(e.target.value==='swap')document.querySelector('#b').replaceWith(document.querySelector('#b').cloneNode());
   if(e.target.value==='remove')document.querySelector('#b').remove();
  }</script>`);
 });
 if(server)await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const local=server&&'http://127.0.0.1:'+server.address().port+'/';
 win.setBounds({x:15,y:30,width:1450,height:900});
 await call('layout',{action:'mode',kind:'terminal',mode:'hidden'});
 await call('layout',{action:'mode',kind:'workspace',mode:'docked'});
 await call('layout',{action:'tool',tool:'scripts'});
 let guest,context,origin,inFlight=false;
 const observed=new WeakSet();
 const open=async url=>{
  win.focus();win.webContents.focus();
  const started=Date.now();
  // Count readiness events without collecting page data or frame URLs.
  const progress={committed:false,dom:false,finished:false,children:0,childLoads:0};
  const listeners={
   'did-navigate':()=>{progress.committed=true;},
   'dom-ready':()=>{progress.dom=true;},
   'did-finish-load':()=>{progress.finished=true;},
   'did-start-navigation':(event,_url,_same,main)=>{if((event.isMainFrame??main)===false)progress.children++;},
   'did-frame-finish-load':(_event,main)=>{if(!main)progress.childLoads++;}
  };
  const priorPage=guest;
  for(const [event,listener] of Object.entries(listeners))priorPage?.on(event,listener);
  try{await cmd('open '+url);}finally{
   for(const [event,listener] of Object.entries(listeners))priorPage?.removeListener(event,listener);
   console.log('FIELD_OPEN_MS',new URL(url).hostname,Date.now()-started,JSON.stringify(progress));
  }
  await pause(900);
  guest=win.contentView.children.find(v=>v.webContents?.getURL()===url)?.webContents;
  if(!guest){
   const candidate=win.contentView.children.find(v=>v.webContents?.getURL().startsWith(new URL(url).origin+'/'))?.webContents;
   if(candidate&&candidate.getURL().replace(/#.*$/,'')===url)guest=candidate;
   else throw Error('FIXTURE_UNAVAILABLE');
  }
  if(['practice.expandtesting.com','demo.playwright.dev','www.w3schools.com'].includes(new URL(url).hostname))
   await require('./field-settle.cjs')(guest,new URL(url).hostname,new URL(url).hostname==='www.w3schools.com');
  if(!observed.has(guest))guest.on('did-start-navigation',(event,_url,_same,main)=>{
   if(inFlight)console.log('DURING_FIELD_NAVIGATION',(event.isMainFrame??main)===false?'subframe':'main');
  });
  observed.add(guest);
  const state=await call('getState'),t=state.tabs.find(t=>t.id===state.active);
  context={tabId:t.id,documentId:t.document};origin=new URL(url).origin;
 };
 const op=async request=>{inFlight=true;try{return await call('scriptLibrary',request,context);}finally{inFlight=false;}};
 const find=()=>op({action:'findFields',origin});
 const run=(source,slow=false)=>op({action:'runFields',origin,source,slow});
 const check=async(name,fn)=>{
  const start=prompts;
  try{
   const result=await fn();
   assert.equal(prompts,start);
   if(result==='unavailable'){blocked++;console.log('FIELD_BLOCKED',name);return;}
   passed++;console.log('FIELD_PASS',name);
  }catch(e){failed++;console.log('FIELD_FAIL',name,e.code||e.name,String(e.message).slice(0,120));}
 };
 const expectRun=async source=>{
  const result=await run(source);
  assert.equal(result.completed,source.split('\n').length,result.error);
  effects+=result.completed;
 };
 const negative=async source=>assert.ok((await run(source)).error);
 const selenium='https://www.selenium.dev/selenium/web/web-form.html';
 await check('Selenium: five actions, exact final state',async()=>{
  await open(selenium);
  await expectRun('fill("Text input","Bowl")\ncheck("Default checkbox")\nselect("Dropdown (select)","Two")\nuncheck("Default checkbox")\nclear("Text input")');
  assert.ok(await guest.executeJavaScript('document.querySelector("#my-text-id").value===""&&!document.querySelector("#my-check-2").checked&&document.querySelector("select").selectedOptions[0].text.trim()==="Two"'));
 });
 await check('Selenium: all twelve calls',async()=>{
  await expectRun(Array.from({length:6},()=> 'fill("Text input","Bowl")\nclear("Text input")').join('\n'));
 });
 await check('Selenium: over budget rejected before writing',async()=>{
  await negative(Array(13).fill('fill("Text input","Blocked")').join('\n'));
  assert.equal(await guest.executeJavaScript('document.querySelector("#my-text-id").value'),'');
 });
 await check('Selenium: incorrect origin',async()=>{
  assert.ok((await call('scriptLibrary',{action:'runFields',origin:'https://example.org',source:'clear("Text input")',slow:false},context)).error);
 });
 const prior=context;
 for(const [url,selector,action] of [
  ['https://www.qa-practice.com/elements/input/simple','#id_text_string','fill'],
  ['https://www.qa-practice.com/elements/select/single_select','select[name=choose_language]','select'],
  ['https://www.qa-practice.com/elements/checkbox/single_checkbox','input[type=checkbox]','check'],
  ['https://the-internet.herokuapp.com/dropdown','#dropdown','unnamed'],
  ['https://the-internet.herokuapp.com/checkboxes','#checkboxes input','unnamed'],
  ['https://www.w3schools.com/html/html_forms.asp','#fname','fill'],
  ['https://demo.playwright.dev/todomvc/','.new-todo','fill'],
  ['https://practice.expandtesting.com/inputs','#input-text','fill']
 ]){
  await check(url,async()=>{
   try{await open(url);}catch(e){if(e.message==='FIXTURE_UNAVAILABLE')return 'unavailable';throw e;}
   const target='document.querySelector('+JSON.stringify(selector)+')';
   const data=await guest.executeJavaScript('(()=>{const e='+target+';return e?{name:e.labels?.[0]?.innerText.trim()||e.getAttribute("aria-label")||e.placeholder||"",option:e.options?.[1]?.text.trim(),checked:e.checked}:null})()');
   if(!data){console.log('MISSING_SELECTOR',selector);return 'unavailable';}
   const {fields,error}=await find();assert.ok(fields,error);
   if(action==='unnamed'){
    assert.equal(data.name,'');assert(!fields.some(f=>['select','check'].includes(f.action)));return;
   }
   const field=fields.find(f=>f.action===action&&f.name===data.name);
   if(!field){
    const matching=await guest.executeJavaScript('Array.from(document.querySelectorAll("input,select")).filter(e=>e.labels?.[0]?.innerText.trim()==='+JSON.stringify(data.name)+').length');
    console.log('FIELD_NO_EXACT_NAME',url,fields.length,matching);return 'unavailable';
   }
   const name=JSON.stringify(field.name);
   if(action==='fill'){
    await expectRun('fill('+name+',"Bowl QA")');
    assert.equal(await guest.executeJavaScript(target+'.value'),'Bowl QA');
    await expectRun('clear('+name+')');
    assert.equal(await guest.executeJavaScript(target+'.value'),'');
   }else if(action==='select'){
    assert.ok(data.option);await expectRun('select('+name+','+JSON.stringify(data.option)+')');
    assert.equal(await guest.executeJavaScript(target+'.selectedOptions[0].text.trim()'),data.option);
   }else{
    assert.equal(data.checked,false);await expectRun('check('+name+')');
    assert.equal(await guest.executeJavaScript(target+'.checked'),true);
    await expectRun('uncheck('+name+')');
   }
   assert.equal(guest.getURL().replace(/#.*$/,''),url);
  });
 }
 if(server){
 await open(local);
 await check('stale document',()=>assert.rejects(call('scriptLibrary',{action:'findFields',origin},prior)));
 await check('discovery excludes unsupported and duplicate fields',async()=>{
  const {fields}=await find();assert.deepEqual([...new Set(fields.map(f=>f.name))].sort(),['Alpha','Beta']);
 });
 for(const name of ['Twin','Secret','Token','Disabled','Locked','Invisible','Nested','Absent']){
  await check('preflight '+name,async()=>{
   await negative('fill("Alpha","unexpected")\nfill("'+name+'","blocked")');
   assert.equal(await guest.executeJavaScript('document.querySelector("#a").value'),'');
  });
 }
 for(const source of ['click("Submit")','fill("Alpha",variable)','check("Alpha")','clear("Alpha");clear("Beta")']){
  await check('unsupported '+source,()=>negative(source));
 }
 await check('Unicode and quoted literal',async()=>{
  const sample='Bowl "Pune" पुणे';
  await expectRun('fill("Alpha",'+JSON.stringify(sample)+')');
  assert.equal(await guest.executeJavaScript('document.querySelector("#a").value'),sample);
 });
 for(const change of ['swap','remove']){
  await check('dynamic '+change,async()=>{
   await open(local+'?'+change);
   await negative('fill("Alpha","'+change+'")\nfill("Beta","unexpected")');
   assert.equal(await guest.executeJavaScript('document.querySelector("#a").value'),change);
   assert.equal(await guest.executeJavaScript('document.querySelector("#b")?.value||""'),'');
  });
 }
 await check('unrelated iframe navigation and removal during a paced script',async()=>{
  await open(local+'?iframe');
  const pending=run('fill("Alpha","one")\nfill("Beta","two")',true);
  await pause(350);
  await guest.executeJavaScript(`new Promise(resolve=>{
   const frame=document.querySelector('iframe');
   frame.onload=()=>{frame.onload=null;frame.contentWindow.location.hash='changed';setTimeout(()=>{frame.remove();resolve(true);},150);};
   frame.srcdoc='<p>different child document</p>';
  })`);
  const result=await pending;
  assert.equal(result.completed,2,result.error);
  assert.equal(await guest.executeJavaScript('document.querySelector("#b").value'),'two');
  effects+=2;
 });
 await check('main document hash navigation cancels pending writes',async()=>{
  await open(local+'?hash');
  const pending=run('fill("Alpha","one")\nfill("Beta","unexpected")',true);
  await pause(400);
  await guest.executeJavaScript('location.hash="changed"');
  assert.ok((await pending).error);
  assert.equal(await guest.executeJavaScript('document.querySelector("#b").value'),'');
 });
 await check('Stop and recovery',async()=>{
  await open(local+'?cancel');
  const pending=run('fill("Alpha","first")\nfill("Beta","unexpected")',true);
  await pause(500);await cmd('stop');assert.ok((await pending).error);
  assert.equal(await guest.executeJavaScript('document.querySelector("#b").value'),'');
  await expectRun('fill("Alpha","recovered")');
 });
 await check('concurrent Run rejected without interrupting the first',async()=>{
  const pending=run('fill("Alpha","first")\nclear("Alpha")',true);
  await pause(300);
  await assert.rejects(run('fill("Beta","competing")'));
  assert.equal((await pending).completed,2);
  assert.equal(await guest.executeJavaScript('document.querySelector("#b").value'),'');
  effects+=2;
 });
 await check('an empty source cannot launch',()=>assert.rejects(run('')));
 await check('oversized source rejected',()=>assert.rejects(run('x'.repeat(4097))));
 await check('links before fields cannot exhaust field discovery',async()=>{
  await open(local+'?manylinks');
  await guest.executeJavaScript('document.body.insertAdjacentHTML("afterbegin",\'<a href="#sample">Link</a>\'.repeat(550))');
  assert.ok((await find()).fields.some(f=>f.name==='Alpha'));
  await expectRun('fill("Alpha","visible")');
  assert.equal(await guest.executeJavaScript('document.querySelector("#a").value'),'visible');
 });
 await check('incomplete field scans still reject writes',async()=>{
  await guest.executeJavaScript('document.body.insertAdjacentHTML("beforeend",\'<input aria-label="Many">\'.repeat(501))');
  assert.match((await run('fill("Alpha","unwanted")')).error,/DISCOVERY_LIMIT/);
  assert.equal(await guest.executeJavaScript('document.querySelector("#a").value'),'visible');
 });
 await check('dropdown preflight prevents partial writes and skips disabled choices',async()=>{
  await open(local+'?dropdown');
  await guest.executeJavaScript(`document.body.insertAdjacentHTML('afterbegin','<select aria-label="Country"><option selected disabled>Choose</option><option>India</option><optgroup disabled label="Unavailable"><option>Skip</option></optgroup><option>Japan</option><option>Canada</option><option>Duplicate</option><option>Duplicate</option></select><select multiple aria-label="Multi"><option>One</option></select>')`);
  const {fields}=await find();
  assert.ok(fields.some(f=>f.name==='Country'));
  assert.ok(!fields.some(f=>f.name==='Multi'));
  for(const label of ['Missing','Skip','Duplicate']){
   await negative('fill("Alpha","unexpected")\nselect("Country","'+label+'")');
   assert.equal(await guest.executeJavaScript('document.querySelector("#a").value'),'');
  }
  await expectRun('select("Country","Japan")');
  assert.equal(await guest.executeJavaScript('document.querySelector("select").value'),'Japan');
 });
 await check('more than 100 operations and uppercase input types',async()=>{
  await open(local+'?manyfields');
  await guest.executeJavaScript(`for(let i=0;i<60;i++){const el=document.createElement('input');el.setAttribute('type','TEXT');el.setAttribute('aria-label','Item '+i);document.body.append(el)}`);
  const {fields}=await find();
  assert.equal(fields.filter(f=>f.name.startsWith('Item ')).length,120);
  await expectRun('fill("Item 59","last")');
  assert.equal(await guest.executeJavaScript('document.querySelector("input[aria-label=\\"Item 59\\"]").value'),'last');
 });
 await check('private isolation',async()=>{
  const id=await cmd('tab private');
  try{const t=(await call('getState')).tabs.find(t=>t.id===id);assert.ok(t);await assert.rejects(call('scriptLibrary',{action:'findFields',origin},{tabId:id,documentId:t.document}));}finally{await cmd('tab close '+id);}
 });
 await pause(1000);
 server.closeAllConnections();server.close();
 }
 console.log('FIELD_TOTAL',JSON.stringify({passed,failed,blocked,effects,prompts}));
 if(failed||blocked||prompts)console.error('FIELD_ERRORS');
 else console.log('FIELD_COMPLETE');
 win.close();
}
main().catch(e=>{console.error('FIELD_ABORT',e.message.slice(0,140));app.exit(1);});
