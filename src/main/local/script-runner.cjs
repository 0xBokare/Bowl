'use strict';
const path=require('node:path');
const {spawn}=require('node:child_process');
const {hostEnvironment}=require('./interpreters.cjs');
function request(args,cwd){
 if(args.length===1&&args[0].startsWith('--bowl-request='))return {job:require('./launch.cjs').parse(args[0])};
 if(args.length===1&&/^https?:\/\//i.test(args[0])){
  const u=new URL(args[0]);
  if(u.username||u.password)throw Error('Credentials in URLs are unsupported');
  return {url:u.href};
 }
 if(!args.includes('-a')&&!args.includes('-s'))return null;
 if(args.length!==3||args[0]!=='-a'||args[1]!=='-s'||typeof args[2]!=='string'||
    !/\.(py|m?js|cjs)$/i.test(args[2])||/[\p{C}]/u.test(args[2])||args[2].length>4096)
  throw Error('Usage: bowl -a -s FILE.py|FILE.js');
 return {script:path.resolve(cwd,args[2])};
}
function createRunner(changed){
 let child=null,output='',status='Idle',timer,killTimer,resumePoint=null;
 function resume(mode='resume'){
  if(!['resume','into','over','out'].includes(mode)||mode!=='resume'&&!resumePoint?.debug)throw Error('No line breakpoint');
  if(!child||!resumePoint||status!=='Paused')throw Error('No script checkpoint');
  const go=resumePoint;resumePoint=null;status='Running';go(mode);notify();
 }
 const notify=()=>{if(!timer)timer=setTimeout(()=>{timer=null;changed();},100);};
 const state=()=>({output,status,running:!!child,...(resumePoint?.debug?{debug:true}:{})});
 const count=()=>Number(!!child);
 function clear(){output='';changed();}
 function append(chunk){
  output=(output+chunk.replace(/[\x00-\x08\x0b-\x1f\x7f]/g,'')).slice(-65536);
  notify();
 }
 function start(exe,script,cwd,ticket,opts={}){
  if(opts.signal?.aborted)throw Error('Cancelled');
  const id=require('node:crypto').randomUUID(),began=Date.now();
  let stdout='',stderr='',truncated=false,timedOut=false;
  const capture=(previous,chunk)=>{
   const next=previous+chunk.replace(/[\x00-\x08\x0b-\x1f\x7f-\x9f]/g,'');
   if(next.length>65536)truncated=true;
   return next.slice(-65536);
  };
  if(child)throw Error('Stop the running script first');
  const env=hostEnvironment();
  delete env.BOWL_RUN;
  delete env.BOWL_STAGES;
  delete env.BOWL_CHECKPOINT;
  if(!opts.payload&&!opts.setup)env.BOWL_CHECKPOINT='1';
  if(opts.setup){
   for(const key of Object.keys(env))if(/^(?:npm_|node_|pip_|python|virtual_env|bowl_)/i.test(key))delete env[key];
   env.PATH='/usr/bin:/bin';
   env.PIP_CONFIG_FILE='/dev/null';
  }
  if(ticket&&opts.nextStage)env.BOWL_STAGES='1';
  if(ticket)env.BOWL_RUN='1';
  env.PYTHONUNBUFFERED='1';
  const debugging=!!opts.lines?.length;
  delete env.BOWL_BREAKPOINTS;
  let prefix=[];
  if(debugging){
   if(opts.payload||!Array.isArray(opts.lines)||opts.lines.length>64||opts.lines.some(n=>!Number.isSafeInteger(n)||n<1||n>1048576))throw Error('Invalid breakpoint list');
   const python=script.toLowerCase().endsWith('.py');
   const source=require('node:fs').readFileSync(path.join(__dirname,python?'debug-python.py':'debug-node.mjs'));
   env.BOWL_BREAKPOINTS=JSON.stringify([...new Set(opts.lines)]);
   prefix=python?['-c',source.toString()]:['--import=data:text/javascript;base64,'+source.toString('base64')];
  }
  const proc=spawn(exe,[...prefix,script,...(opts.args||[])],{cwd,env,shell:false,detached:true,stdio:[opts.payload?'pipe':'ignore','pipe','pipe',ticket?'pipe':'ignore',ticket&&opts.nextStage?'pipe':'ignore',opts.payload?'ignore':'pipe',debugging?'pipe':'ignore']});
  if(opts.payload){
   proc.stdin.on('error',()=>{});
   proc.stdin.end(opts.payload);
  }
  child=proc;output='';status='Running';
  let failed=false;
  const cancel=()=>{if(child===proc)void closeAll().catch(()=>{status='Cleanup failed';notify();});};
  opts.signal?.addEventListener('abort',cancel,{once:true});
  const deadline=setTimeout(()=>{timedOut=true;cancel();},opts.timeout??300000);
  proc.once('error',()=>{failed=true;status='Launch failed';notify();});
  for(const stream of [proc.stdout,proc.stderr]){
   stream.setEncoding('utf8');
   stream.on('data',chunk=>{
    if(stream===proc.stdout)stdout=capture(stdout,chunk);else stderr=capture(stderr,chunk);
    if(!opts.payload)append(chunk);
   });
  }
  proc.once('close',(code,signal)=>{
   clearTimeout(deadline);clearTimeout(killTimer);
   opts.signal?.removeEventListener('abort',cancel);
   status=timedOut?'Timed out':failed?'Launch failed':status==='Stopping'?'Stopped':signal?'Interrupted':'Exit '+code;
   if(!opts.payload&&code&&/ModuleNotFoundError|ERR_MODULE_NOT_FOUND|Cannot find module/.test(stderr))
    append('\nCheck the selected interpreter and install missing dependencies in your project environment.\n');
   child=null;resumePoint=null;notify();
   opts.send?.(timedOut?124:status==='Stopped'?130:failed?126:code??1,status,stdout,stderr,{id,elapsedMs:Date.now()-began,truncated});
  });
  if(!opts.payload)for(const fd of debugging?[5,6]:[5]){
   const stream=proc.stdio[fd];let buffer='',count=0;
   stream.on('error',()=>{if(fd===6)cancel();});
   proc.once('exit',()=>stream.destroy());
   stream.setEncoding('utf8');
   stream.on('data',chunk=>{
    if(child!==proc||status!=='Running'||buffer.length+chunk.length>2048||count>=1000){if(fd===6)cancel();stream.destroy();return;}
    buffer+=chunk;
    if(!buffer.endsWith('\n'))return;
    try{
     const point=JSON.parse(buffer);buffer='';
     if(!Number.isSafeInteger(point.line)||point.line<1||!Array.isArray(point.types)||point.types.length>16||
        !point.types.every(x=>typeof x==='string'&&/^[a-zA-Z_]\w{0,30}:(string|number|boolean|array|object|null)$/.test(x)))throw Error();
     count++;status='Paused';
     append('\n'+(fd===6?(point.entry?'Entry':'Helper'):'Checkpoint '+count)+' · line '+point.line+' · values hidden\n'+point.types.join('  ')+'\n');
     resumePoint=mode=>stream.write((fd===6?mode:'continue')+'\n');
     resumePoint.debug=fd===6;
    }catch{if(fd===6)cancel();stream.destroy();}
   });
  }
  if(ticket&&opts.nextStage){
   const pipe=proc.stdio[4];let waiting=false,remaining=9;
   pipe.on('error',()=>{});
   proc.once('exit',()=>pipe.destroy());
   pipe.on('data',async chunk=>{
    const request=/^next(?: (\/(?!\/)[A-Za-z0-9_./~-]{0,159}))?\n$/.exec(chunk.toString());
    if(waiting||!request||request[0]!==chunk.toString()||remaining--<=0||child!==proc||status!=='Running'){pipe.destroy();return;}
    waiting=true;
    try{
     const next=await opts.nextStage(request[1]);
     if(child!==proc||status!=='Running')throw Error();
     pipe.write(JSON.stringify(next)+'\n');
    }catch{pipe.end('{}\n');}
    finally{waiting=false;}
   });
  }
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
 return {start,state,count,clear,closeAll,resume};
}
module.exports={request,createRunner};
