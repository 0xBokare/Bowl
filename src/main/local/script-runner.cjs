'use strict';
const path=require('node:path');
const {spawn}=require('node:child_process');
const {hostEnvironment}=require('./interpreters.cjs');
function request(args,cwd){
 if(!args.includes('-a')&&!args.includes('-s'))return null;
 if(args.length!==3||args[0]!=='-a'||args[1]!=='-s'||typeof args[2]!=='string'||
    !/\.(py|m?js|cjs)$/i.test(args[2])||/[\p{C}]/u.test(args[2])||args[2].length>4096)
  throw Error('Usage: bowl -a -s FILE.py|FILE.js');
 return {script:path.resolve(cwd,args[2])};
}
function createRunner(changed){
 let child=null,output='',status='Idle',timer,killTimer;
 const notify=()=>{if(!timer)timer=setTimeout(()=>{timer=null;changed();},100);};
 const state=()=>({output,status,running:!!child});
 const count=()=>Number(!!child);
 function clear(){output='';changed();}
 function append(chunk){
  output=(output+chunk.replace(/[\x00-\x08\x0b-\x1f\x7f]/g,'')).slice(-65536);
  notify();
 }
 function start(exe,script,cwd,ticket){
  if(child)throw Error('Stop the running script first');
  const env=hostEnvironment();
  delete env.BOWL_RUN;
  if(ticket)env.BOWL_RUN='1';
  env.PYTHONUNBUFFERED='1';
  const proc=spawn(exe,[script],{cwd,env,shell:false,detached:true,stdio:['ignore','pipe','pipe',ticket?'pipe':'ignore']});
  child=proc;output='';status='Running';
  let failed=false;
  proc.once('error',()=>{failed=true;status='Launch failed';notify();});
  for(const stream of [proc.stdout,proc.stderr]){
   stream.setEncoding('utf8');
   stream.on('data',append);
  }
  proc.once('close',(code,signal)=>{
   clearTimeout(killTimer);
   status=failed?'Launch failed':status==='Stopping'?'Stopped':signal?'Interrupted':'Exit '+code;
   child=null;notify();
  });
  if(ticket){
   proc.stdio[3].on('error',()=>{});
   proc.stdio[3].end(JSON.stringify(ticket));
  }
  changed();
 }
 function closeAll(){
  const proc=child;
  if(!proc)return Promise.resolve();
  return new Promise((resolve,reject)=>{
   proc.once('close',resolve);
   if(status==='Stopping')return;
   status='Stopping';notify();
   function signal(name){
    if(child!==proc||!proc.pid)return;
    try{process.kill(-proc.pid,name);}catch(e){if(e.code!=='ESRCH')reject(e);}
   }
   signal('SIGTERM');
   killTimer=setTimeout(()=>signal('SIGKILL'),1500);
  });
 }
 return {start,state,count,clear,closeAll};
}
module.exports={request,createRunner};
