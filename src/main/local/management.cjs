'use strict';
const fs=require('node:fs'),path=require('node:path');
const profilePattern=/^[a-z][a-z0-9_-]{0,31}$/;
function profiles(base,selected='default'){
 if(typeof selected!=='string'||!profilePattern.test(selected))throw Error('Invalid local profile');
 const parent=path.join(base,'BowlProfiles');
 function ensure(dir){
  try{fs.mkdirSync(dir,{mode:0o700});}catch(e){if(e.code!=='EEXIST')throw e;}
  const s=fs.lstatSync(dir);
  if(!s.isDirectory()||s.uid!==process.getuid()||(s.mode&0o077))throw Error('Check local profile directory permissions');
 }
 function directory(){
  if(selected==='default')return null;
  ensure(parent);
  const dir=path.join(parent,selected);
  ensure(dir);return dir;
 }
 function list(){
  ensure(parent);
  return ['default',...fs.readdirSync(parent,{withFileTypes:true}).filter(d=>d.isDirectory()&&d.name!=='default'&&profilePattern.test(d.name)).map(d=>d.name).sort()].map(name=>({name,selected:name===selected}));
 }
 return {directory,list};
}
function manage({tabs,current,window,dialog,executor,local,runs,profiles,state,isClosing}){
 let pending=false;
 return async function execute({command,id,signal,send}){
  const tab=current(),doc=tab.refs.document;
  const target=typeof id==='number'?tabs.get(id):null;
  const targetDoc=target?.refs.document;
  const active=runs.list().find(r=>r.state==='running'&&['python','node','processor'].includes(r.kind));
  function check(){
   if(isClosing()||signal.aborted||tab.private||tab.retiring||tab!==current()||tab.refs.document!==doc||
      (typeof id==='number'&&(!target||target.private||target.retiring||tabs.get(id)!==target||target.refs.document!==targetDoc))||
      (command==='tabs close'&&tabs.size>1&&[...tabs.values()].filter(t=>!t.private).length===1))throw Error('Target unavailable');
  }
  check();
  if(pending)throw Error('Review pending');
  pending=true;
  try{
   const name=command+(id?' '+id:'');
   const answer=await dialog.showMessageBox(window,{signal,type:'warning',title:'Bowl local request',message:name+'?',detail:'A local process requested this operation in the current profile. Results are returned to that process. No access is retained.',buttons:['Deny','Allow once'],defaultId:0,cancelId:0});
   check();
   if(answer.response!==1)return send(4,'DECLINED');
   let result;
   if(command==='profiles list')result=profiles.list();
   else if(command==='tabs list')result=[...tabs.values()].filter(t=>!t.private&&!t.retiring).map(t=>({id:t.id,active:t===tab}));
   else if(command==='runs list')result=runs.list();
   else if(command==='runs show'){
    result=runs.list().find(r=>r.id===id);if(!result)throw Error('Unknown run');
    if(result.batch){
     const {total,start,confirmed,pending}=result.batch;
     result.records=Array.from({length:total},(_,i)=>({row:i+1,outcome:i<start?'previously reviewed':i<confirmed?'confirmed':pending&&i===confirmed?'unresolved':'not started'}));
    }
   }else if(command==='stop'||command==='runs cancel'){
    if(!active||id&&active.id!==id||!runs.list().some(r=>r.id===active.id&&r.state==='running'))throw Error('No matching local run');
    await local.stop();result={stopped:active.id};
   }else{
    const line=command==='tabs new'?'tab new':command==='tabs select'?'tab switch '+id:command==='tabs close'?'tab close '+id:command;
    if(!/^(tab (new|(?:switch|close) [1-9]\d*)|workflow list|record (start|pause|resume|stop|discard))$/.test(line)||executor.jobs.size||executor.recoveries.size||local.terminalCount())throw Error('Busy or unsupported');
    const response=await executor.run(tab,line);
    state();
    if(!response.ok)throw Error('Operation failed');
    result=command.startsWith('record ')?{operation:command}:response.data;
   }
   send(0,'OK',JSON.stringify(result)+'\n');
  }finally{pending=false;}
 };
}
module.exports={profiles,manage};
