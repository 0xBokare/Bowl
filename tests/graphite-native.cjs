'use strict';
const {app,BrowserWindow}=require('electron');
const assert=require('node:assert/strict');
const fs=require('node:fs'), os=require('node:os'), path=require('node:path');
app.setPath('userData',fs.mkdtempSync(path.join(os.tmpdir(),'bowl-graphite-')));
require('../src/main.cjs');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function check(){
 await app.whenReady();
 const w=BrowserWindow.getAllWindows()[0];
 const ui=code=>w.webContents.executeJavaScript(code);
 async function until(expr){
  for(let i=0;i<160;i++){if(await ui(expr))return;await sleep(75);}
  throw Error('Timed out waiting for '+expr);
 }
 const ready=sel=>until('document.querySelector('+JSON.stringify(sel)+')?.offsetWidth>0');
 const click=async sel=>{
  await ready(sel);
  await ui('document.querySelector('+JSON.stringify(sel)+').click()');
 };
 fs.mkdirSync('graphite',{recursive:true});
 for(const [width,height,theme] of [[1024,768,'dark'],[1280,720,'light'],[1366,768,'dark'],[1920,1080,'light']]){
  await ready('.home-search');
  w.setContentSize(width,height);
  await until('innerWidth==='+width+' && innerHeight==='+height);
  const capture=async(name,selectors)=>{
   await sleep(300);
   const shot=await w.webContents.capturePage();
   assert.deepEqual(shot.getSize(),{width,height});
   fs.writeFileSync('graphite/'+width+'-'+theme+'-'+name+'.png',shot.toPNG());
   const issues=await ui('('+function(selectors){
    const errors=[];
    for(const sel of ['#nav','#url','#new','.tab-close','#toggle-inspector',...selectors]){
     const e=document.querySelector(sel),r=e?.getBoundingClientRect();
     if(!r||r.width<24||r.height<24||r.left<0||r.right>innerWidth||r.top<0||r.bottom>innerHeight||
       !e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))errors.push([sel,r?.toJSON()]);
    }
    if(document.querySelector('#nav').getBoundingClientRect().bottom>82)errors.push('toolbar height');
    return errors;
   }.toString()+')('+JSON.stringify(selectors)+')');
   assert.deepEqual(issues,[]);
   console.log('GRAPHITE_PASS',width,height,theme,name);
  };
  w.webContents.sendInputEvent({type:'mouseMove',x:10,y:height-10});
  await click('.home-page footer button');
  await ready('.preferences select[aria-label="Theme"]');
  await ui(`{const s=document.querySelector('.preferences select[aria-label="Theme"]');s.value='${theme}';s.dispatchEvent(new Event('change',{bubbles:true}));}`);
  await until('document.documentElement.dataset.theme==='+JSON.stringify(theme));
  await capture('settings',['.preferences input[type=search]','.preferences select[aria-label="Theme"]']);
  await ui('document.querySelector("#tabs .selected .tab-close").click()');
  await ready('.home-tools');
  await capture('home',['.home-search input','.home-tools button','.home-page footer button']);
  await click('.home-tools button');
  await ready('.project-start');
  await capture('project',['.project-start button','[aria-label="Close workspace"]','.home-search input']);
  await click('[aria-label="Close workspace"]');
  await until('!document.querySelector(".project-workspace")?.offsetWidth');
 }
 assert.equal(await ui('window.zero.command("tab private").then(r=>r.ok)'),true);
 await until('document.querySelector(".home-brand h1")?.textContent==="Private browsing"');
 assert.equal(await ui('document.querySelectorAll(".home-tools,.quick-links,.home-page footer").length'),0);
 console.log('GRAPHITE_PRIVATE_PASS');
 app.exit(0);
}
check().catch(e=>{console.error(e);app.exit(1);});
