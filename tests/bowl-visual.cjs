'use strict';
// Actual native screenshots with isolated profiles; no production credentials.
const {app,BrowserWindow,nativeImage}=require('electron');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict'),{execFileSync,spawn}=require('node:child_process');
const root=path.resolve(process.argv[2]||'.'),label=process.argv[3];
assert(['before','after'].includes(label));const output=path.resolve('test-diagnostics','bowl-visual');
fs.mkdirSync(output,{recursive:true});
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'bowl-visual-'));app.setPath('userData',profile);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,name){for(let i=0;i<150;i++){try{const v=await fn();if(v)return v;}catch{}await wait(100);}throw Error('Visual probe timeout: '+name);}
const watchdog=setTimeout(()=>app.exit(1),100000);
function shot(name){return execFileSync('scrot',['-o',path.join(output,label+'-'+name+'.png')],{timeout:5000});}
const stage=async(name,fn)=>{await fn();await wait(500);shot(name);console.log('BOWL_VISUAL_CAPTURE '+label+' '+name);};
async function main(){
 require(path.join(root,'src/main.cjs'));await app.whenReady();const w=await until(()=>BrowserWindow.getAllWindows()[0],'main window');w.setBounds({x:40,y:40,width:1280,height:850});
 const ui=s=>w.webContents.executeJavaScript(s),call=(name,...args)=>ui('window.zero.'+name+'('+args.map(x=>JSON.stringify(x)).join(',')+')');
 const focus=async()=>{w.focus();w.webContents.focus();await until(()=>w.isFocused()&&w.webContents.isFocused(),'main focus');};
 const layout=q=>call('layout',q);
 const tool=async(name)=>{await focus();await layout({action:'mode',kind:'workspace',mode:'docked'});await layout({action:'side',side:'right'});await layout({action:'tool',tool:name});};
 const svg=fs.readFileSync(path.join(root,'src/renderer/assets/icon.svg'),'utf8');
 await until(()=>ui('document.querySelector(".phase8-new-tab h1")?.textContent==="Bowl"'),'new tab');await focus();
 assert.equal(w.getTitle(),'Bowl');
 const verifyImage=async(expected)=>{const result=await ui('Promise.all([...document.querySelectorAll(".zero-symbol,.phase8-new-tab img")].map(async i=>({loaded:i.complete&&i.naturalWidth>0,src:i.currentSrc||i.src})))');assert.equal(result.length,2);
  for(const item of result){assert(item.loaded);const url=item.src;let bytes;
   if(url.startsWith('data:'))bytes=url.includes(';base64,')?Buffer.from(url.split(',')[1],'base64').toString():decodeURIComponent(url.slice(url.indexOf(',')+1));
   else {const {fileURLToPath}=require('node:url');bytes=fs.readFileSync(fileURLToPath(url),'utf8');}
   assert.equal(bytes.trim(),expected.trim(),'actual chrome and new-tab images use generated SVG');
  }
 };
 await stage('new-tab-dark',async()=>{await verifyImage(svg);});
 if(label==='after'){
  const setTheme=async(theme)=>{await focus();const s=await call('getSettings');await call('saveSettings',{...s,theme});await until(async()=> (await call('getSettings')).theme===theme,'theme');await wait(600);};
  await stage('new-tab-light',async()=>{await setTheme('light');await verifyImage(fs.readFileSync(path.join(root,'src/renderer/assets/icon-light.svg'),'utf8'));});
  await setTheme('dark');
  await stage('about-welcome',async()=>{await tool('help');await until(()=>ui('document.querySelector(".help-workspace")?.textContent.includes("About Bowl")'),'about');});
  await stage('settings',async()=>{await tool('settings');await until(()=>ui('document.querySelector(".settings-workspace h1")?.textContent==="Settings"'),'settings');});
  await stage('automation-disabled',async()=>{await until(()=>ui('document.querySelector("[aria-label=\\"Automation Server\\"]")?.textContent.includes("Disabled")'),'automation disabled');await ui('document.querySelector("[aria-label=\\"Automation Server\\"]").scrollIntoView({block:"start"})');});
  await layout({action:'mode',kind:'workspace',mode:'hidden'});await layout({action:'mode',kind:'terminal',mode:'docked'});
  await stage('console',async()=>{await until(()=>ui('document.querySelector("#terminal")?.textContent.includes("bowl >")'),'console');});
  await stage('system-terminal',async()=>{await focus();await call('localTerminal',{action:'view',view:'system'});await until(()=>ui('!!document.querySelector(".local-terminal")'),'system terminal');});
  await focus();const driver=spawn('node',[path.join(root,'tests/native-browser-dialog.cjs'),'Native local execution','allow','','bowl-visual-terminal-consent'],{stdio:'inherit'});
  const approved=new Promise((res,rej)=>{driver.once('error',rej);driver.once('exit',c=>c===0?res():rej(Error('Native terminal consent driver failed')));});approved.catch(()=>{});
  const create=call('localTerminal',{action:'create',profile:'bash'});await approved;await create;
  await stage('system-shell',async()=>{await until(async()=>{const s=await call('localTerminal',{action:'state'});return s.sessions.some(t=>t.pid&&t.status==='running')&&await ui('document.querySelector(".native-terminal-host")?.dataset.nativeReady==="true"');},'native Bash prompt');});
  const state=await call('localTerminal',{action:'state'});assert(state.active);await focus();await call('localTerminal',{action:'close',id:state.active});
  await layout({action:'mode',kind:'terminal',mode:'hidden'});
  await stage('menu',async()=>{await focus();await ui('document.querySelector("#browser-menu").click()');await wait(300);});
  execFileSync('xdotool',['key','Escape'],{timeout:3000});
 }
 const closed=new Promise(res=>w.once('closed',res));w.close();await closed;
 console.log('BOWL_VISUAL_PASS '+label);
}
main().then(()=>{clearTimeout(watchdog);fs.rmSync(profile,{recursive:true,force:true});app.quit();},e=>{console.error(e);clearTimeout(watchdog);app.exit(1);});
