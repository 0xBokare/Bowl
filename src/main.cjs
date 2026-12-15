'use strict';
const {app,BrowserWindow,WebContentsView,ipcMain,session,dialog,Menu,clipboard}=require('electron');
// Fail closed if an external launcher attempts to disable Chromium's sandbox.
if(['no-sandbox','disable-setuid-sandbox'].some(flag=>app.commandLine.hasSwitch(flag)||process.argv.includes('--'+flag))){
  console.error('Zero Brouser refuses to run without Chromium sandboxing.');
  app.exit(1);
}
app.enableSandbox();
const path=require('node:path');
const {createStore}=require('./main/settings/store.cjs');
const {secureSession}=require('./main/sessions/security.cjs');
const {commandSchema,boundsSchema,settingsSchema,libraryActionSchema,copySchema}=require('./main/ipc/contracts.cjs');
const {safeURL}=require('./core.cjs');
const {Registry,Executor,CommandError,guard}=require('./core/commands.cjs');
const {References}=require('./core/references.cjs');
const elements=require('./core/elements.cjs');
let win,store,active=0,next=1,revision=0;const tabs=new Map();let bounds={x:0,y:110,width:1000,height:500};
function current(){const t=tabs.get(active);if(!t)throw Error('No active tab');return t;}
function redactedURL(value){try{const u=new URL(value);return u.origin+u.pathname.replace(/[^/]+/g,'[path]');}catch{return '';}}
function snapshot(){return {revision,active,tabs:[...tabs].filter(([,t])=>!t.view.webContents.isDestroyed()).map(([id,t])=>({id,title:t.view.webContents.getTitle()||'New tab',url:t.view.webContents.getURL(),document:t.refs.document,scanGeneration:t.refs.generation,loading:t.view.webContents.isLoading(),private:t.private,crashed:t.view.webContents.isCrashed(),busy:executor.jobs.has(id)}))};}
function state(){revision++;if(win&&!win.isDestroyed())win.webContents.send('zero:state',snapshot());}
function show(id){if(!tabs.has(id))throw new CommandError('INVALID_ARGUMENTS','Unknown tab');if(tabs.has(active))win.contentView.removeChildView(current().view);active=id;win.contentView.addChildView(current().view);current().view.setBounds(bounds);state();}
function add(isPrivate=false){const id=next++,partition=isPrivate?'zero-private-'+id:'persist:zero';secureSession(session.fromPartition(partition));const view=new WebContentsView({webPreferences:{partition,sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true}});const t={id,view,refs:new References(id),private:isPrivate,screenOrigin:()=>{const b=win.getContentBounds(),v=view.getBounds();return {x:b.x+v.x,y:b.y+v.y};}};tabs.set(id,t);const w=view.webContents;
w.setZoomFactor(store.settings().defaultZoom);
w.on('did-navigate',(_event,url)=>{try{store.record({private:t.private,url,title:w.getTitle()});}catch{console.warn('Browsing history write failed');}});
w.setWindowOpenHandler(()=>({action:'deny'}));w.on('will-navigate',(e,url)=>{try{safeURL(url)}catch{e.preventDefault();}});w.on('will-redirect',(e,url)=>{try{safeURL(url)}catch{e.preventDefault();}});
for(const event of ['did-start-navigation','render-process-gone','did-navigate-in-page'])w.on(event,()=>{t.refs.invalidate();executor.abort(t,{navigation:event!=='render-process-gone'});state();});
w.debugger.on('detach',()=>{t.refs.invalidate();executor.abort(t);state();});
for(const event of ['did-navigate','page-title-updated','did-start-loading','did-stop-loading','did-fail-load'])w.on(event,state);
show(id);return id;}
function close(id){const old=tabs.get(id);if(!old)throw new CommandError('INVALID_ARGUMENTS','Unknown tab');if(executor.jobs.has(id)&&executor.jobs.get(id).name!=='tab close')throw new CommandError('BUSY','Tab has pending operation; cancel and wait for it to drain before closing');if(id===active)win.contentView.removeChildView(old.view);tabs.delete(id);old.view.webContents.close();if(id===active){active=0;if(tabs.size)show(tabs.keys().next().value);else add();}state();return 'Closed';}
function tabId(value){if(!/^[1-9]\d*$/.test(value)||!Number.isSafeInteger(Number(value)))throw new CommandError('INVALID_ARGUMENTS','Invalid tab ID');return Number(value);}
const fixtureScopes=new Set();
// Main-process-only test harness capability; never exposed over IPC.
function authorizeFixture(origin){const u=new URL(origin);if(u.protocol!=='http:'||u.hostname!=='127.0.0.1'||u.origin!==origin)throw Error('Invalid test scope');fixtureScopes.add(origin);}
module.exports={authorizeFixture};
async function approve(t,verb,signal){guard(signal);if(verb==='highlight')return;const u=new URL(t.view.webContents.getURL());if(fixtureScopes.has(u.origin))return;const doc=t.refs.document;const r=await dialog.showMessageBox(win,{signal,type:'warning',buttons:['Cancel','Allow once'],defaultId:0,cancelId:0,message:'Allow automation action on '+u.origin+'?',detail:verb+' may change webpage state, including through focus or hover events.'});guard(signal);if(r.response!==1||doc!==t.refs.document||active!==t.id)throw new CommandError('DENIED','Action not approved or page changed');}
const registry=new Registry();
const readOnly=new Set(['help','version','page title','page url','page info','page scan','element list','element info','element highlight','wait','tab list']);
const commandDescriptions={"help":["List registered commands","help"],"open":["Navigate to an HTTP(S) URL","open https://example.com"],"page scan":["Create a scoped element snapshot","page scan 100"],"fill":["Fill a supported text field","fill <reference> \"value\""],"click":["Dispatch a trusted native click","click <reference>"],"double-click":["Dispatch a native double click","double-click <reference>"],"clear":["Clear an editable field","clear <reference>"],"check":["Check and verify a checkbox","check <reference>"],"uncheck":["Uncheck and verify a checkbox","uncheck <reference>"],"hover":["Dispatch native pointer movement","hover <reference>"],"focus":["Focus a supported element","focus <reference>"],"wait":["Wait until a scanned element is ready","wait <reference>"],"stop":["Request cancellation; dispatched effects cannot be undone","stop"],"tab new":["Create a persistent tab","tab new"],"tab private":["Create an isolated private session","tab private"],"element highlight":["Highlight a scanned element","element highlight <reference>"],"extract text":["Extract visible page text","extract text"]};
const cmd=(name,min,max,fn,opts={})=>registry.add(name,min,max,fn,{description:commandDescriptions[name]?.[0]||name,example:commandDescriptions[name]?.[1]||name,capabilities:[readOnly.has(name)?'page.read':name.startsWith('extract ')?'data.read':name.startsWith('tab ')?'tab.manage':['open','back','forward','reload','stop'].includes(name)?'browser.navigate':'page.interact'],...opts});
cmd('help',0,0,()=>registry.help());cmd('stop',0,0,()=>null);cmd('version',0,0,()=>require('../package.json').version);
cmd('open',1,1,async(t,[url],s)=>{guard(s);await t.view.webContents.loadURL(safeURL(url));return 'Loaded';},{timeout:30000,sensitive:true});
cmd('back',0,0,t=>{const n=t.view.webContents.navigationHistory;if(n.canGoBack())n.goBack();return 'Back requested';});
cmd('forward',0,0,t=>{const n=t.view.webContents.navigationHistory;if(n.canGoForward())n.goForward();return 'Forward requested';});
cmd('reload',0,0,t=>{t.view.webContents.reload();return 'Reload requested';});
cmd('page title',0,0,t=>t.view.webContents.getTitle());cmd('page url',0,0,t=>redactedURL(t.view.webContents.getURL()));cmd('page info',0,0,t=>({title:t.view.webContents.getTitle(),url:redactedURL(t.view.webContents.getURL())}));
cmd('page scan',0,1,(t,[limit='200'],s)=>{if(!/^\d+$/.test(limit)||Number(limit)<1||Number(limit)>500)throw new CommandError('INVALID_ARGUMENTS','Scan limit must be 1–500');const pending=elements.scan(t,Number(limit),s);state();return pending;},{timeout:60000});
cmd('element list',0,2,(t,[offset='0',limit='50'])=>{if(!/^\d+$/.test(offset)||!/^\d+$/.test(limit)||Number(limit)<1||Number(limit)>500)throw new CommandError('INVALID_ARGUMENTS','Use offset and limit (1–500)');return t.refs.list().slice(Number(offset),Number(offset)+Number(limit));});
cmd('element info',1,1,(t,[target])=>{const {backendNodeId,contextId,...r}=t.refs.resolve(target);return r;},{sensitive:true});
for(const name of ['click','double-click','clear','check','uncheck','hover','focus','element highlight'])cmd(name,1,1,(t,[target],s)=>elements.action(t,name==='element highlight'?'highlight':name,target,undefined,s,approve),{sensitive:true});
cmd('wait',1,1,(t,[target],s)=>elements.wait(t,target,s),{timeout:10000,sensitive:true});
cmd('fill',2,2,(t,[target,value],s)=>elements.action(t,'fill',target,value,s,approve),{sensitive:true});
cmd('tab new',0,0,()=>add());cmd('tab private',0,0,()=>add(true));cmd('tab list',0,0,()=>[...tabs.keys()]);cmd('tab switch',1,1,(_t,[id])=>{show(tabId(id));return 'Switched';});cmd('tab close',1,1,(_t,[id])=>close(tabId(id)));
async function extract(t,s,expression){const doc=t.refs.document,{contextId}=await elements.world(t,doc,s);const r=await elements.send(t,doc,s,'Runtime.evaluate',{expression,contextId,returnByValue:true});if(r.exceptionDetails)throw new CommandError('BROWSER_ERROR','Extraction failed');return r.result.value;}
cmd('extract text',0,0,(t,_,s)=>extract(t,s,'document.body?.innerText.slice(0,100000)||""'));
cmd('extract links',0,0,(t,_,s)=>extract(t,s,'Array.from(document.querySelectorAll("a[href]")).slice(0,500).map(a=>({text:a.innerText,href:new URL(a.href).origin}))'));
cmd('extract images',0,0,(t,_,s)=>extract(t,s,'Array.from(document.images).slice(0,500).map(a=>({alt:a.alt,width:a.naturalWidth,height:a.naturalHeight}))'));
cmd('extract table',0,0,(t,_,s)=>extract(t,s,'Array.from(document.querySelectorAll("table")).slice(0,20).map(t=>Array.from(t.rows).slice(0,200).map(r=>Array.from(r.cells).slice(0,50).map(c=>c.innerText.slice(0,1000))))'));
const granted=new Set(['page.read','data.read','tab.manage','browser.navigate','page.interact']);
const executor=new Executor(registry,caps=>caps.every(c=>granted.has(c)));
app.whenReady().then(()=>{store=createStore(app.getPath('userData'));Menu.setApplicationMenu(null);win=new BrowserWindow({width:1200,height:850,icon:path.join(__dirname,'assets','zero-icon.png'),webPreferences:{preload:path.join(__dirname,'preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true}});
win.webContents.setWindowOpenHandler(()=>({action:'deny'}));win.webContents.on('will-navigate',e=>e.preventDefault());
function trusted(e){return e.sender===win.webContents&&e.senderFrame===win.webContents.mainFrame;}
function requireTrusted(e){if(!trusted(e))throw Error('Untrusted IPC sender');}
ipcMain.handle('zero:command',async(e,line)=>{requireTrusted(e);const t=current();const parsed=commandSchema.safeParse(line);if(!parsed.success)return {ok:false,code:'INVALID_INPUT',message:'Invalid command payload',operationId:require('node:crypto').randomUUID(),tabId:t.id,documentId:t.refs.document,scanGeneration:t.refs.generation,durationMs:0};const pending=executor.run(t,parsed.data);state();try{return await pending;}finally{state();}});
ipcMain.handle('zero:get-state',e=>{requireTrusted(e);return snapshot();});
ipcMain.handle('zero:get-commands',e=>{requireTrusted(e);return registry.help();});
ipcMain.handle('zero:paste',e=>{requireTrusted(e);return clipboard.readText().slice(0,4096);});
ipcMain.handle('zero:get-settings',e=>{requireTrusted(e);return store.settings();});
ipcMain.handle('zero:save-settings',(e,input)=>{requireTrusted(e);const parsed=settingsSchema.safeParse(input);if(!parsed.success)throw Error('Invalid settings');const before=store.settings();const result=store.saveSettings(parsed.data);if(before.defaultZoom!==result.defaultZoom){for(const t of tabs.values()){if(!t.view.webContents.isDestroyed()){executor.abort(t);t.refs.invalidate();t.view.webContents.setZoomFactor(result.defaultZoom);}}state();}return result;});
ipcMain.handle('zero:get-library',e=>{requireTrusted(e);return store.library();});
ipcMain.handle('zero:library-action',(e,input)=>{requireTrusted(e);const action=libraryActionSchema.parse(input);const t=current();if(t.private)throw Error('Library changes unavailable in private tabs');return action==='clear-history'?store.clearHistory():store.bookmark({private:t.private,url:t.view.webContents.getURL(),title:t.view.webContents.getTitle()});});
ipcMain.handle('zero:copy',(e,input)=>{requireTrusted(e);clipboard.writeText(copySchema.parse(input));return true;});
ipcMain.on('zero:bounds',(e,b)=>{if(!trusted(e)||!tabs.has(active))return;const parsed=boundsSchema.safeParse(b);if(!parsed.success)return;b=parsed.data;const [width,height]=win.getContentSize();bounds={x:Math.min(b.x,width),y:Math.min(b.y,height),width:Math.max(0,Math.min(b.width,width-b.x)),height:Math.max(0,Math.min(b.height,height-b.y))};current().view.setBounds(bounds);});
win.loadFile(path.join(__dirname,'renderer-dist','index.html'));win.webContents.once('did-finish-load',()=>{add();});win.on('close',()=>{for(const t of tabs.values())executor.abort(t);});win.on('closed',()=>{for(const t of tabs.values())if(!t.view.webContents.isDestroyed())t.view.webContents.close();tabs.clear();});});app.on('window-all-closed',()=>app.quit());