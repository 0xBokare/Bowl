'use strict';
const {parse}=require('../core.cjs');
class CommandError extends Error {
 constructor(code,message,data){super(message);this.code=code;this.data=data;}
}
class Registry {
 constructor(){this.commands=new Map();}
 add(name,min,max,handler,options={}){const item={name,min,max,handler,description:options.description||name,capabilities:options.capabilities||['browser.control'],timeout:options.timeout||15000,output:'json',sensitive:options.sensitive||false,aliases:options.aliases||[]};for(const key of [name,...item.aliases]){if(this.commands.has(key))throw Error('Duplicate command');this.commands.set(key,item);}return this;}
 match(line){if(typeof line!=='string'||line.length>4096)throw new CommandError('INVALID_INPUT','Invalid command');let words;try{words=parse(line);}catch{throw new CommandError('INVALID_INPUT','Invalid quoting');}for(let n=Math.min(words.length,2);n>0;n--){const entry=this.commands.get(words.slice(0,n).join(' '));if(entry){const args=words.slice(n);if(args.length<entry.min||args.length>entry.max)throw new CommandError('INVALID_ARGUMENTS','Wrong number of arguments for '+entry.name);return {entry,args};}}throw new CommandError('UNKNOWN_COMMAND','Unknown command. Type help.');}
 help(){return [...new Set(this.commands.values())].map(({name,description,min,max})=>({name,description,min,max}));}
}
function guard(signal){if(signal.aborted)throw new CommandError('CANCELLED','Operation interrupted; prior dispatched effects cannot be undone');}
function publicError(e){return {code:e instanceof CommandError?e.code:'BROWSER_ERROR',message:e instanceof CommandError?e.message:'Browser operation failed; inspect the page and scan again',data:e instanceof CommandError?e.data:undefined};}
class Executor {
 constructor(registry,authorize=()=>true){this.registry=registry;this.authorize=authorize;this.jobs=new Map();}
 stop(tab){const job=this.jobs.get(tab.id);if(job){job.controller.abort();if(job.name==='open')tab.view.webContents.stop();}else if(tab.view?.webContents?.isLoading())tab.view.webContents.stop();return {requested:Boolean(job),message:job?'Cancellation requested; pending browser calls must drain':'No active operation'};}
 async run(tab,line){const start=Date.now();let job,timer;try{const {entry,args}=this.registry.match(line);if(entry.name==='stop')return {ok:true,data:this.stop(tab),message:'Stop request processed',durationMs:Date.now()-start};
 if(this.jobs.has(tab.id))throw new CommandError('BUSY','An operation is already running on this tab');
 if(!this.authorize(entry.capabilities,tab))throw new CommandError('DENIED','Capability denied');
 const controller=new AbortController();job={controller,name:entry.name,timedOut:false};this.jobs.set(tab.id,job);timer=setTimeout(()=>{job.timedOut=true;controller.abort();if(entry.name==='open')tab.view.webContents.stop();},entry.timeout);
 const data=await entry.handler(tab,args,controller.signal);guard(controller.signal);return {ok:true,data,message:'Completed',durationMs:Date.now()-start};
 }catch(e){const err=job?.timedOut?{code:'TIMEOUT',message:'Operation timed out after pending calls drained'}:job?.controller.signal.aborted?{code:'CANCELLED',message:'Operation interrupted; prior dispatched effects cannot be undone'}:publicError(e);return {ok:false,...err,durationMs:Date.now()-start};}finally{clearTimeout(timer);if(job&&this.jobs.get(tab.id)===job)this.jobs.delete(tab.id);}}
}
module.exports={Registry,Executor,CommandError,guard};