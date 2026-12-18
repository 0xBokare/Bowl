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

module.exports=async ({command,call,focus,origin,until,webContents})=>{
 const {net,session}=require('electron');
 const initial=(await call('getState')).active;
 const partition=session.fromPartition('persist:zero');
 const url=origin+'/favicon.ico';
 for(const kind of ['cancel','consume','abort','native','native-abort','tab']){
  const before=count();
  for(let i=0;i<32;i++){
   if(kind==='tab'){
    await focus();
    const id=await command('tab new');
    await command('open '+origin+'/transient');
    const w=await until(()=>webContents.getAllWebContents().find(c=>c.getURL()===origin+'/transient'&&!c.isLoading()),'loaded tab');
    await focus();
    await command('tab switch '+initial);
    await command('tab close '+id);
    await until(()=>w.isDestroyed(),'tab closed');
   }else if(kind.startsWith('native')){
    await new Promise((resolve,reject)=>{
     const req=net.request({url,session:partition,credentials:'omit',redirect:'error'});
     req.on('error',reject);
     req.on('response',res=>{
      res.on('error',reject);
      if(kind==='native-abort'){req.abort();resolve();return;}
      res.on('data',()=>{});
      res.on('end',resolve);
     });
     req.end();
    });
   }else{
    const c=new AbortController();
    const res=await partition.fetch(url,{credentials:'omit',redirect:'error',cache:'force-cache',signal:c.signal});
    if(kind==='abort')c.abort();
    else if(kind==='cancel')await res.body.cancel();
    else await res.arrayBuffer();
   }
  }
  console.log('ELECTRON_CONTROL',kind,0,JSON.stringify({before,after:count()}));
 }
};
