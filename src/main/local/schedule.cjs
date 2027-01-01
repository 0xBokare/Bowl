'use strict';
const {randomUUID}=require('node:crypto');

function createSchedule({snapshot,launch,now=Date.now,set=setTimeout,clear=clearTimeout}){
 const jobs=new Map();
 function list(){
  return [...jobs.values()].map(({id,path,at,active,status})=>({id,path,at,active,status}));
 }
 function cancel(id){
  const job=jobs.get(id);
  if(!job)return false;
  jobs.delete(id);clear(job.timer);job.controller.abort();
  return true;
 }
 function add(spec){
  const {at,path}=spec;
  if(jobs.size>=20||!Number.isSafeInteger(at)||at<=now()||at-now()>7*86400000)
   throw Error('Choose a time within seven days and keep at most 20 scheduled entries');
  const initial=snapshot(spec),id=randomUUID(),controller=new AbortController();
  const job={id,path,at,active:!!spec.active,status:'waiting',controller};
  // Validation and the review dialog can both outlast the launch window.
  function checkWindow(){
   if(controller.signal.aborted||!jobs.has(id))throw Error('Schedule cancelled');
   const elapsed=now()-at;
   if(elapsed<0||elapsed>30000){
    job.status='missed';
    throw Error('Schedule outside launch window');
   }
  }
  const tick=async()=>{
   if(!jobs.has(id)||job.status!=='waiting')return;
   if(at>now()){job.timer=set(tick,Math.min(30000,at-now()));return;}
   if(now()-at>30000){job.status='missed';return;}
   try{
    if(initial!==snapshot(spec)){job.status='changed';return;}
    checkWindow();
    job.status='review';
    const started=await launch(spec,controller.signal,checkWindow);
    job.status=started?'launched':'declined';
   }catch{if(job.status!=='missed')job.status='blocked';}
  };
  jobs.set(id,job);
  job.timer=set(tick,Math.min(30000,Math.max(0,at-now())));
  return id;
 }
 return {add,list,cancel,reset(){for(const id of jobs.keys())cancel(id);}};
}
module.exports={createSchedule};
