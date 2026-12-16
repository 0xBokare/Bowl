'use strict';
// Runs in a separate Electron process, using the actual application entry point.
const {app,BrowserWindow}=require('electron'),assert=require('node:assert/strict');
const profile=process.argv[2],mode=process.argv[3],url=process.argv[4];
app.setPath('userData',profile);
require('../src/main.cjs');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){for(let i=0;i<150;i++){if(await fn())return;await delay(100);}throw Error('Profile probe timeout');}
const watchdog=setTimeout(()=>app.exit(1),25000);
app.whenReady().then(async()=>{
 // A secondary process must exit before reaching this point.
 if(mode==='secondary')throw Error('Secondary reached ready');
 let w;await until(()=>Boolean(w=BrowserWindow.getAllWindows()[0]));
 const ui=s=>w.webContents.executeJavaScript(s);
 await until(()=>ui('Boolean(window.zero && document.querySelector("#tabs button"))').catch(()=>false));
 const ok=async line=>{const r=await ui('window.zero.command('+JSON.stringify(line)+')');assert.equal(r.ok,true,JSON.stringify(r));return r.data;};
 await ok('open '+url);
 const rows=await ok('extension list');
 if(mode==='primary'){
  assert.equal(rows.installed.length,2);
  assert.equal(rows.installed.find(r=>r.manifest.id==='zero.table-exporter').reviewRequired,true);
  assert.equal(rows.installed.find(r=>r.manifest.id==='zero.link-collector').enabled,true);
  await ui('document.querySelector("[title=Extensions]").click()');
  await until(()=>ui('document.querySelector(".extension-workspace")?.textContent.includes("Quarantined")'));
  await ui('Array.from(document.querySelectorAll(".extension-workspace .library-row")).find(b=>b.textContent.includes("Quarantined")).click()');
  await until(()=>ui('document.querySelector(".extension-workspace")?.textContent.includes("Bundled definition changed")'));
  assert(await ui('Array.from(document.querySelectorAll(".extension-workspace button")).find(b=>b.textContent==="Review run").disabled'));
  assert(await ui('Array.from(document.querySelectorAll(".extension-workspace button")).find(b=>b.textContent==="Enable").disabled'));
  await ui('Array.from(document.querySelectorAll(".extension-workspace button")).find(b=>b.textContent==="Review replacement package").click()');
  await until(()=>ui('document.querySelector(".extension-workspace")?.textContent.includes("Explicit approval")'));
  await ui('Array.from(document.querySelectorAll(".extension-workspace button")).find(b=>b.textContent==="Confirm reviewed action").click()');
  await until(async()=>!(await ok('extension info zero.table-exporter')).reviewRequired);
  assert.equal((await ok('extension info zero.table-exporter')).enabled,false);
  await ok('extension enable zero.table-exporter');
  const review=await ok('extension prepare zero.table-exporter');
  assert.equal((await ok(review.command)).status.status,'completed');
  assert.equal((await ok('extension info zero.link-collector')).enabled,true);
  console.log('PROFILE_PRIMARY_READY');
  await until(()=>require('node:fs').existsSync(require('node:path').join(profile,'finish-probe')));
  assert.equal((await ok('extension info zero.table-exporter')).enabled,true);
 }else if(mode==='restart'){
  assert.equal(rows.installed.length,2);
  assert(rows.installed.every(r=>r.enabled&&!r.reviewRequired));
  console.log('PROFILE_RESTART_VERIFIED');
 }else{assert.equal(rows.installed.length,0);console.log('PROFILE_INDEPENDENT_VERIFIED');}
 clearTimeout(watchdog);w.close();
}).catch(e=>{console.error(e);app.exit(1);});
