'use strict';
const fs=require('node:fs'),path=require('node:path'),{spawn}=require('node:child_process');
async function partition(source,parent,options,verify,signal){
 const kind=path.extname(source).slice(1).toLowerCase();
 if(!['csv','tsv','txt','jsonl'].includes(kind)||!path.isAbsolute(parent)||!path.isAbsolute(source))throw Error('Choose a supported table');
 verify();signal.throwIfAborted();
 const fd=fs.openSync(source,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW|fs.constants.O_NONBLOCK);
 let folder;
 try{
  if(!fs.fstatSync(fd).isFile())throw Error('Expected regular file');
  const script=fs.readFileSync(path.join(__dirname,'large_records.py'),'utf8');
  folder=fs.mkdtempSync(path.join(parent,'Bowl-records-'));
  const args=['-I','-S','-c',script,'--kind='+kind];
  if(options.descending)args.push('--descending');
  // Do not put search values, selected columns or paths into process arguments.
  const raw=await new Promise((resolve,reject)=>{
   const child=spawn('/usr/bin/python3',args,{cwd:folder,env:{LANG:'C.UTF-8'},stdio:[fd,'pipe','ignore','pipe'],timeout:3600000,killSignal:'SIGKILL'});
   let output='',failure;
   const stop=()=>child.kill('SIGKILL');
   const timer=setInterval(()=>{try{verify();signal.throwIfAborted();}catch{stop();}},500);
   signal.addEventListener('abort',stop,{once:true});
   child.once('error',err=>{failure=err;});
   child.stdio[3].on('error',stop);
   child.stdio[3].end(JSON.stringify(options));
   child.stdout.on('data',chunk=>{output+=chunk;if(output.length>1024)stop();});
   child.once('close',code=>{
    clearInterval(timer);signal.removeEventListener('abort',stop);
    if(code!==0||failure)reject(Error('File preparation stopped'));else resolve(output);
   });
  });
  verify();signal.throwIfAborted();
  const result=JSON.parse(raw);
  return {...result,folder:path.basename(folder)};
 }catch(error){
  if(folder)await fs.promises.rm(folder,{recursive:true,force:true});
  throw error;
 }finally{fs.closeSync(fd);}
}
module.exports={partition};
