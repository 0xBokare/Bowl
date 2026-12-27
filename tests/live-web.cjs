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
 const json=x=>JSON.stringify(JSON.stringify(x));
 const rows=[];let host='example.com',stale=null;
 async function check(name,fn){
  const t=Date.now();let value,status='PASS';
  try{value=await fn();if(value===false){status='CHECK';}}
  catch(e){status='CHECK';value=/^[A-Z_]+$/.test(e.message)?e.message:'EXCEPTION';}
  const row={host,name,status,value:typeof value==='number'||typeof value==='boolean'||status==='CHECK'?value:undefined,ms:Date.now()-t};
  rows.push(row);console.log('LIVE_CASE '+JSON.stringify(row));return status==='PASS';
 }
 const rejected=async(line,...codes)=>{const r=await call('command',line);return !r.ok&&codes.includes(r.code);};
 const sites=[
  ['https://example.com/','a'],['https://www.selenium.dev/selenium/web/web-form.html','input'],
  ['https://www.w3schools.com/html/html_tables.asp','#customers'],['https://quotes.toscrape.com/','.quote'],
  ['https://www.python.org/','a'],['https://developer.mozilla.org/en-US/','a'],
  ['https://github.com/','a'],['https://www.wikipedia.org/','a'],['https://www.iana.org/domains/reserved','a'],['https://books.toscrape.com/','article.product_pod'],['https://the-internet.herokuapp.com/tables','#table1'],['https://playwright.dev/','a']
 ];
 for(const [url,selector] of sites){
  host=new URL(url).hostname;
  if(!await check('open',async()=>{await cmd('open '+url);return win.contentView.children.some(v=>v.webContents?.getURL().startsWith(new URL(url).origin+'/'));}))continue;
  await pause(450);
  const guest=win.contentView.children.find(v=>v.webContents?.getURL().startsWith(new URL(url).origin+'/')).webContents;
  if(host==='www.w3schools.com')await require('./field-settle.cjs')(guest,host);
  if(host==='example.com'){
   const probe=await guest.executeJavaScript('({title:document.title==="Example Domain",h1:document.querySelectorAll("h1").length,marker:document.body.innerText.includes("Example Domain"),link:document.links.length,body:document.body.innerText.length,paragraph:document.querySelectorAll("p").length})');
   console.log('REFERENCE',JSON.stringify(probe));
   await check('native vs DOM h1',async()=>probe.h1===(await cmd('dom find h1')).rows.length);
   await check('native vs text wait',async()=>{const r=await call('command','wait text "Example Domain" 1500');return r.ok===probe.marker;});
  }
  if(stale)await check('old handle rejected',()=>rejected('dom inspect '+stale,'STALE','INVALID_ARGUMENTS'));
  await check('title',async()=>!!(await cmd('page title')).trim());
  await check('page info',()=>cmd('page info'));
  await check('discover',async()=>{await cmd('page scan 100');const n=(await cmd('element list 0 100')).length;return n||false;});
  await check('tree',async()=>!!(await cmd('dom children')).rows.length);
  let ref;
  await check('selector',async()=>{const found=await cmd('dom find '+selector);ref=found.rows[0]?.ref;return ref?found.rows.length:false;});
  if(ref){
   stale=ref;
   for(const op of ['inspect','parent','ancestors','attributes','style','box','accessibility','selector','text','highlight'])
    await check('dom '+op,()=>cmd('dom '+op+' '+ref));
   await check('clear highlight',()=>cmd('dom highlight clear'));
  }
  await check('links',async()=>!!(await cmd('dom links')).rows.length);
  await check('link dataset',async()=>{const result=await cmd('extract links');return Array.isArray(result)&&result.length>0;});
  if(host==='example.com'){
   const marker=await guest.executeJavaScript('document.querySelector("a").innerText.trim().slice(0,40)');
   await check('wait text',()=>!!marker&&cmd('wait text '+JSON.stringify(marker)+' 2500'));
   await check('timeout',()=>rejected('wait text "missing-Bowl-42" 500','TIMEOUT','TIMEOUT_ERROR'));
   const draft={name:'QA',version:1,origin:'https://example.com',source:'const n = 3; return n + 1;'};
   await check('draft valid',async()=>{const row=await call('scriptLibrary',{action:'save',id:null,script:draft});return (await cmd('script validate '+row.id)).valid;});
   await check('draft invalid',async()=>!(await call('scriptLibrary',{action:'validate',script:{...draft,source:'const ='}})).valid);
   await check('runtime disabled',async()=>!(await cmd('script status')).executionEnabled&&await rejected('script run synthetic','UNAVAILABLE'));
   await check('extension review',async()=>{
    const id='zero.page-information';await cmd((await cmd('extension install '+id)).command);await cmd('extension enable '+id);
    const p=await cmd('extension prepare '+id);if(p.origin!==new URL(url).origin)return false;
    const r=await cmd(p.command);return r.status.executionType==='extension'&&await rejected(p.command,'DENIED');
   });
   await check('reviewed workflow',async()=>{
    const workflow={version:1,name:'QA reader',origin:new URL(url).origin,steps:[{action:'waitText',value:marker,timeoutMs:3000},{action:'extract',kind:'links'}]};
    const {id}=await call('workflowLibrary',{action:'save',id:null,workflow});
    await cmd('workflow validate '+id);const p=await cmd('workflow prepare '+id);
    if(!p.approvalRequired)return false;
    const result=await cmd(p.command);return result.completedSteps===2&&await rejected(p.command,'DENIED');
   });
   await check('private separation',async()=>{const id=await cmd('tab private');try{return await rejected('script list','DENIED')&&await rejected('workflow list','DENIED');}finally{await cmd('tab close '+id);}});
  }
  if(host==='www.selenium.dev'){
   for(const [name,q] of Object.entries({css:{css:'#my-text-id'},id:{id:'my-text-id'},attr:{attribute:{key:'name',value:'my-text'}},label:{label:'Text input'},role:{role:'textbox',name:'Text input'},partial:{name:'TEXT INP',partial:true,ignoreCase:true}})){
    await check('locator '+name,async()=>{const n=await cmd('locator count '+json(q));if(n!==1)return false;return (await cmd('locator preview '+json(q))).length===n;});
   }
   await check('composed wait',()=>cmd('wait condition '+json({all:[{is:'visible',target:{id:'my-text-id'}},{is:'enabled',target:{id:'my-text-id'}}]})+' 3000'));
   await check('forms',async()=>!!(await cmd('dom forms')).rows.length);
   await check('unsupported attribute rejected',()=>rejected('dom find "input[type=password]"','INVALID_ARGUMENTS'));
   await check('sensitive filtered',async()=>await guest.executeJavaScript('!!document.querySelector("input[type=password]")')&&!(await cmd('dom find "input&name=my-password"')).rows.length);
   await check('wait for actual page text',()=>cmd('wait text "Web form" 2500'));
   await check('read-only form workflow',async()=>{
    const workflow={version:1,name:'QA form',origin:new URL(url).origin,steps:[{action:'waitText',value:'Web form',timeoutMs:2500},{action:'extract',kind:'links'}]};
    const {id}=await call('workflowLibrary',{action:'save',id:null,workflow});
    const plan=await cmd('workflow prepare '+id);if(!plan.approvalRequired)return false;
    const result=await cmd(plan.command);
    console.log('REPLAY_RESULT',(await call('command',plan.command)).code);
    return result.completedSteps===2;
   });
   for(const query of ['input#my-text-id','form input#my-text-id','form > div input#my-text-id','form > div > div > label','input[id=my-text-id]','form label input#my-text-id']){
    await check('css '+query,async()=>{
     const native=await guest.executeJavaScript('document.querySelectorAll('+JSON.stringify(query)+').length');
     const r=await cmd('dom find '+JSON.stringify(query));console.log('CSS_COUNTS',query,native,r.rows.length,r.more);
     return native===r.rows.length||r.more;
    });
   }
  }
  if(host==='www.w3schools.com'){
   await check('table detected',async()=>!!(await cmd('dom tables')).rows.length);
   if(ref)await check('table preview',async()=>!!(await cmd('dom data '+ref)).records.length);
   await check('table extraction',async()=>!!(await cmd('extract table')).length);
   await check('dataset preview',()=>cmd('dataset view 0 3'));
  }
  if(host==='quotes.toscrape.com')await check('repeated cards',async()=>{const p=await cmd('dom parent '+ref);return !!(await cmd('dom data '+p.rows[0].ref)).records.length;});
 }
 host='Browser UI';
 const openPanel=async selector=>{
   win.focus();win.webContents.focus();await pause(180);
   await ui('document.querySelector('+JSON.stringify(selector)+').click()');
   for(let i=0;i<40;i++){const v=win.contentView.children.find(v=>v.webContents?.getURL().includes('toolbar=1')&&v.getVisible());if(v)return v.webContents;await pause(100);}
   throw Error('MISSING_PANEL');
 };
 for(const selector of ['#downloads-button','#extension-menu']){
  await check('outside dismiss '+selector,async()=>{
   const wc=await openPanel(selector);await pause(320);
   const page=win.contentView.children.find(v=>v.webContents?.getURL().startsWith('https://')).webContents;
   page.focus();await pause(320);return wc.isDestroyed();
  });
  await check('repeat toolbar toggle '+selector,async()=>{
   const wc=await openPanel(selector);await pause(300);
   const pos=await ui('(()=>{const r=document.querySelector('+JSON.stringify(selector)+').getBoundingClientRect();return {x:Math.floor(r.x+r.width/2),y:Math.floor(r.y+r.height/2)}})()');
   const {execFileSync}=require('node:child_process'),b=win.getContentBounds();
   execFileSync('xdotool',['mousemove',String(b.x+pos.x),String(b.y+pos.y),'click','1']);await pause(600);
   const present=win.contentView.children.some(v=>v.webContents?.getURL().includes('toolbar=1'));
   console.log('TOGGLE',selector,'closed initial',wc.isDestroyed(),'panel present',present);
   win.webContents.focus();await pause(240);return !present;
  });
 }
 console.log('LIVE_TOTAL',rows.length,rows.filter(r=>r.status==='CHECK').length);
 app.exit(rows.some(r=>r.status==='CHECK')?1:0);
}
main().catch(()=>{console.error('Live harness incomplete');app.exit(1);});
