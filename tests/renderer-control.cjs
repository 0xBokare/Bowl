'use strict';
// Count only anonymous region sizes and allocation, never contents or names.
const fs=require('node:fs');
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

module.exports=async ({win,command,call,focus,origin,until,webContents})=>{
 const {WebContentsView}=require('electron');
 const initial=(await call('getState')).active;
 const mode=process.env.BOWL_FD_CONTROL;
 const delay=ms=>new Promise(r=>setTimeout(r,ms));
 for(const kind of ['bare','wait','after','before','subscribe','newtab','session','switch','tab','early','pause','background','close-active','second','preload','hide']){
   if(kind==='hide')await call('layout',{action:'mode',kind:'workspace',mode:'hidden'});
   const before=count();
   const trace=[];
   for(let i=0;i<12;i++){
    const mark=()=>{if(i===0)trace.push(count().shared);};
    mark();
    if(['bare','wait','after','before','subscribe','newtab','session','switch'].includes(kind)){
     const original=win.contentView.children.find(x=>x.webContents?.getURL()===origin+'/');
     if(kind==='switch'&&original)win.contentView.removeChildView(original);
     const v=new WebContentsView({webPreferences:{partition:'persist:zero',sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true}});
     const w=v.webContents;
     if(kind==='session'){void w.session;w.setWindowOpenHandler(()=>({action:'deny'}));}
     win.contentView.addChildView(v);
     v.setBounds({x:0,y:0,width:480,height:320});
     if(kind==='subscribe'){
      w.on('before-mouse-event',()=>{});
      w.on('before-input-event',()=>{});
      w.on('page-favicon-updated',()=>{});
      w.on('audio-state-changed',()=>{});
      w.on('media-started-playing',()=>{});
     }
     if(kind==='newtab'){
      v.setVisible(false);
      w.on('did-start-loading',()=>v.setVisible(!!w.getURL()));
      w.on('did-stop-loading',()=>v.setVisible(!!w.getURL()));
     }
     mark();
     if(kind==='before')await delay(150);
     if(kind==='wait')await delay(10);
     await w.loadURL(origin+'/bare');
     mark();
     if(kind==='after')await delay(150);
     win.contentView.removeChildView(v);
     if(kind==='switch'&&original)win.contentView.addChildView(original);
     w.close({waitForBeforeUnload:false});
     await until(()=>w.isDestroyed(),'control closed');
     mark();
    }else{
     await focus();
     const known=new Set(webContents.getAllWebContents());
     const id=await command('tab new');
     const w=webContents.getAllWebContents().find(x=>!known.has(x));
     mark();
     if(kind==='preload')await delay(150);
     if(kind==='early')await command('tab switch '+initial);
     await w.loadURL(origin+'/transient');
     mark();
     if(kind==='second')await w.loadURL(origin+'/second');
     if(kind==='pause')await delay(150);
     mark();
     await focus();
     if(!['early','close-active'].includes(kind))await command('tab switch '+initial);
     mark();
     if(kind==='background')await delay(150);
     await command('tab close '+id);
     await until(()=>w.isDestroyed(),'tab closed');
     mark();
    }
   }
   console.log('ELECTRON_CONTROL',mode+'-'+kind,0,JSON.stringify({before,after:count(),trace}));
 }
 await call('layout',{action:'mode',kind:'workspace',mode:'docked'});
};
