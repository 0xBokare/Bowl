'use strict';
// Observe navigation without reading frame URLs or replaying a command.
module.exports=async function settle(guest,site){
 const start=Date.now();
 let last=start,main=0,sub=0;
 const changed=(event,url,same,isMain)=>{
  last=Date.now();
  if((event.isMainFrame??isMain)===false)sub++;else main++;
 };
 guest.on('did-start-navigation',changed);
 try{
  while(guest.isLoading()||Date.now()-last<1800){
   if(Date.now()-start>45000){console.log('READINESS_TIMEOUT',site,main,sub,guest.isLoading());throw Error('PAGE_NOT_SETTLED');}
   await new Promise(r=>setTimeout(r,120));
  }
  console.log('PAGE_SETTLED',site,main,sub,Date.now()-start);
 }finally{guest.removeListener('did-start-navigation',changed);}
};
