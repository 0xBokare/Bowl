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
 for(const dwell of [0,35]){
  // Compare early startup with steady state after Chromium initialization.
  if(dwell)await new Promise(r=>setTimeout(r,dwell*1000));
  for(const kind of ['bare','tab','bare','tab']){
   const before=count();
   for(let i=0;i<16;i++){
    if(kind==='bare'){
     const v=new WebContentsView({webPreferences:{partition:'persist:zero',sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true}});
     win.contentView.addChildView(v);
     v.setBounds({x:0,y:0,width:480,height:320});
     const w=v.webContents;
     await w.loadURL(origin+'/bare');
     win.contentView.removeChildView(v);
     w.close({waitForBeforeUnload:false});
     await until(()=>w.isDestroyed(),'control closed');
    }else{
     await focus();
     const id=await command('tab new');
     await command('open '+origin+'/transient');
     const w=await until(()=>webContents.getAllWebContents().find(c=>c.getURL()===origin+'/transient'&&!c.isLoading()),'loaded tab');
     await focus();
     await command('tab switch '+initial);
     await command('tab close '+id);
     await until(()=>w.isDestroyed(),'tab closed');
    }
   }
   console.log('ELECTRON_CONTROL',mode+'-'+kind,dwell,JSON.stringify({before,after:count()}));
  }
 }
};
