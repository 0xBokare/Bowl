'use strict';
// Local, sandboxed Electron control. No Bowl code, external page or saved profile.
const {app,BrowserWindow,WebContentsView}=require('electron');
const {once}=require('node:events');
const fs=require('node:fs');
const http=require('node:http');
const profile=fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(),'bowl-fd-'));
app.setPath('userData',profile);
const mode=process.argv.at(-1);
app.enableSandbox();
if(mode==='precise')app.commandLine.appendSwitch('enable-precise-memory-info');
if(mode==='lock')app.requestSingleInstanceLock();
if(mode==='early')app.commandLine.appendSwitch('enable-features','PassHistogramSharedMemoryOnLaunch');
if(mode==='late')app.commandLine.appendSwitch('disable-features','PassHistogramSharedMemoryOnLaunch');
function count(){
 const result={total:0,shared:0,blocks:0};
 for(const f of fs.readdirSync('/proc/self/fd')){
  try{
   const p='/proc/self/fd/'+f;
   const target=fs.readlinkSync(p);
   result.total++;
   if(target.includes('memfd:')){
    const s=fs.statSync(p);
    if(s.size===2097152){result.shared++;result.blocks+=s.blocks;}
   }
  }catch(e){if(e.code!=='ENOENT')throw e;}
 }
 return result;
}
const server=http.createServer((req,res)=>res.end('<title>Bowl</title>Local test'));
app.whenReady().then(async()=>{
 server.listen(0,'127.0.0.1');
 await once(server,'listening');
 const origin='http://127.0.0.1:'+server.address().port+'/';
 const webPreferences={sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true};
 const win=new BrowserWindow({webPreferences});
 await win.loadURL(origin);
 for(const dwell of [0,50,200]){
  const before=count();
  for(let i=0;i<16;i++){
   const v=new WebContentsView({webPreferences:{...webPreferences,partition:'persist:local'}});
   win.contentView.addChildView(v);
   v.setBounds({x:0,y:0,width:480,height:320});
   const w=v.webContents;
   await w.loadURL(origin);
   if(mode==='metrics')app.getAppMetrics();
   if(mode==='focus')require('node:child_process').execFileSync('true');
   if(dwell)await new Promise(resolve=>setTimeout(resolve,dwell));
   win.contentView.removeChildView(v);
   const closed=once(w,'destroyed');
   w.close({waitForBeforeUnload:false});
   await closed;
  }
  console.log('ELECTRON_CONTROL',mode,dwell,JSON.stringify({before,after:count()}));
 }
 win.destroy();
 server.close();
 app.quit();
}).catch(e=>{console.error(e);app.exit(1);});
app.once('quit',()=>fs.rmSync(profile,{recursive:true,force:true}));
