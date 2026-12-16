'use strict';
const fs=require('node:fs'),path=require('node:path'),{randomUUID}=require('node:crypto');
const {z}=require('zod');
const MAX=40,CONCURRENT=3,MAX_BYTES=2*1024*1024*1024;
const actionSchema=z.strictObject({action:z.enum(['pause','resume','cancel','folder','remove','clear','retry']),id:z.string().uuid().optional()});
function webOrigin(value){try{const u=new URL(value);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password?u.origin:null;}catch{return null;}}
function filename(value){if(typeof value!=='string')throw Error('Invalid filename');const name=value.normalize('NFC');if(!name||name==='.'||name==='..'||name.startsWith('.')||/[\/\\\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/u.test(name)||Buffer.byteLength(name)>180)throw Error('Unsafe filename');return name;}
function risky(name){return /\.(?:exe|msi|com|bat|cmd|ps1|sh|bash|zsh|fish|desktop|appimage|deb|rpm|run|bin|js|mjs|cjs|vbs|py|pl|jar|scr|dll|so|apk|dmg|pkg|hta|lnk|url|svg|html?|xhtml)$/i.test(name);}
function identity(p){const s=fs.lstatSync(p,{bigint:true});if(!s.isDirectory()||s.isSymbolicLink())throw Error('Unsafe destination directory');return s.dev+':'+s.ino;}
function absent(p){try{fs.lstatSync(p);return false;}catch(e){if(e.code==='ENOENT')return true;throw e;}}
function stage(destination){if(typeof destination!=='string'||!path.isAbsolute(destination))throw Error('Invalid destination');filename(path.basename(destination));const parent=path.dirname(destination);if(fs.realpathSync(parent)!==parent||!absent(destination))throw Error('Choose a new file in a real directory; overwrite is disabled');const parentId=identity(parent),dir=fs.mkdtempSync(path.join(parent,'.0xowl-download-'));fs.chmodSync(dir,0o700);return {destination,parent,parentId,dir,dirId:identity(dir),file:path.join(dir,'payload')};}
function cleanup(s){try{if(identity(s.parent)===s.parentId&&identity(s.dir)===s.dirId)fs.rmSync(s.dir,{recursive:true,force:true});}catch{}}
function publish(s,expected){if(identity(s.parent)!==s.parentId||identity(s.dir)!==s.dirId||!absent(s.destination))throw Error('Destination changed');const f=fs.lstatSync(s.file);if(!f.isFile()||f.isSymbolicLink()||f.nlink!==1||f.size!==expected||f.size>MAX_BYTES)throw Error('Unexpected staged file');fs.chmodSync(s.file,0o600);fs.linkSync(s.file,s.destination);}
function createDownloads({dialog,shell,window,lookup,eligible,focused,gesture,changed,downloadDir,now=Date.now}){
 const rows=new Map(),tickets=new WeakMap();let prompting=false,lastPrompt=-Infinity,closed=false;
 const pending=r=>!!r.item;const visible=(r,t)=>!r.hidden&&t&&r.private===t.private&&(!r.private||r.tabId===t.id);
 function explicit(t,url){if(!eligible(t)||!webOrigin(url)||url.length>2048)throw Error('Download context unavailable');tickets.set(t,{url,document:t.refs.document,expires:now()+5000});t.contents.downloadURL(url);}
 const notify=()=>{if(!closed)changed();};
 const active=()=>[...rows.values()].filter(pending).length;
 function list(t){return [...rows.values()].filter(r=>visible(r,t)).reverse().map(({id,name,origin,mime,received,total,status,speed,eta,canResume,danger,item,retryUrl,tabId,document})=>({id,name,origin,mime,received,total,status,speed,eta,canResume,danger,active:!!item,canRetry:!item&&status!=='completed'&&!!retryUrl&&tabId===t.id&&document===t.refs.document}));}
 function begin(event,item,contents,session,frame){
  const t=lookup(contents),orig=webOrigin(contents?.isDestroyed()?null:contents?.getURL()),chain=item.getURLChain();
  const ticket=t?tickets.get(t):null;const explicitRequest=!!ticket&&ticket.document===t.refs.document&&ticket.expires>=now()&&ticket.url===chain[0];if(t)tickets.delete(t);
  if(closed||prompting||!t||t.session!==session||!eligible(t)||(!explicitRequest&&(!focused(t)||!gesture(t)))||!orig||(frame&&frame!==contents.mainFrame)||(!explicitRequest&&item.getInitiatorOrigin?.()&&webOrigin(item.getInitiatorOrigin())!==orig)||!Array.isArray(chain)||!chain.length||chain.some(u=>!webOrigin(u))||(webOrigin(chain[0])?.startsWith('https://')&&chain.some(u=>!webOrigin(u)?.startsWith('https://')))||active()>=CONCURRENT||now()-lastPrompt<1000){event.preventDefault();return;}
  let name;try{name=filename(item.getFilename());}catch{event.preventDefault();return;}
  const initial=item.getTotalBytes();if(initial>MAX_BYTES){event.preventDefault();return;}
  const doc=t.refs.document;let s;
  prompting=true;lastPrompt=now();
  try{
   const result=dialog.showSaveDialogSync(window(),{title:'Save download from '+orig,defaultPath:path.join(downloadDir(),name),buttonLabel:'Save new file',message:'Source: '+webOrigin(chain.at(-1))+(risky(name)?' — potentially executable or active content; never opened automatically.':''),properties:['showOverwriteConfirmation','createDirectory']});
   if(!result||!eligible(t)||t.refs.document!==doc||closed)throw Error('Download approval expired');
   if(risky(name)||risky(path.basename(result))){const choice=dialog.showMessageBoxSync(window(),{type:'warning',title:'Potentially dangerous file',message:'Save this potentially executable or active-content file?',detail:'Only save files you trust. 0xOwl does not scan files for malware and never opens them automatically.',buttons:['Cancel','Save file'],defaultId:0,cancelId:0});if(choice!==1||!eligible(t)||t.refs.document!==doc||closed)throw Error('Cancelled');}
   s=stage(result);item.setSavePath(s.file);
  }catch{if(s)cleanup(s);event.preventDefault();return;}finally{prompting=false;}
  while(rows.size>=MAX){const old=[...rows.values()].find(x=>!pending(x));if(!old)break;rows.delete(old.id);}
  const row={id:randomUUID(),name:path.basename(s.destination),origin:webOrigin(chain.at(-1)),mime:String(item.getMimeType()||'').slice(0,100),received:0,total:initial>0?initial:null,status:'progressing',speed:null,eta:null,canResume:false,danger:risky(name)||risky(path.basename(s.destination)),private:t.private,tabId:t.id,document:doc,retryUrl:explicitRequest&&webOrigin(ticket.url)===orig&&!/[?#]/.test(ticket.url)?ticket.url:null,item,s,dest:null,parentId:s.parentId,lastAt:now(),lastBytes:0,cancelled:false};
  rows.set(row.id,row);
  const sample=()=>{const received=item.getReceivedBytes(),total=item.getTotalBytes(),time=now(),dt=time-row.lastAt;row.received=received;row.total=total>0?total:null;if(dt>=500){row.speed=Math.max(0,(received-row.lastBytes)*1000/dt);row.eta=row.speed>0&&row.total?Math.max(0,(row.total-received)/row.speed):null;row.lastAt=time;row.lastBytes=received;}};
  const cancel=()=>{row.cancelled=true;item.cancel();};row.cancel=cancel;
  item.on('updated',(_e,status)=>{if(!row.item)return;sample();if(row.received>MAX_BYTES||row.total>MAX_BYTES||item.getURLChain().some(u=>!webOrigin(u))){cancel();return;}row.status=item.isPaused()?'paused':status;row.canResume=item.canResume();notify();});
  item.once('done',(_e,status)=>{try{sample();row.status=status;if(status==='completed'&&!row.cancelled&&!closed&&item.getURLChain().every(webOrigin)&&(!webOrigin(chain[0])?.startsWith('https://')||item.getURLChain().every(u=>webOrigin(u)?.startsWith('https://')))){publish(s,row.received);row.dest=s.destination;}else if(status==='completed')row.status='cancelled';}catch{row.status='failed';}finally{row.item=null;row.cancel=null;row.s=null;row.speed=null;row.eta=null;row.canResume=false;cleanup(s);if(row.hidden)rows.delete(row.id);notify();}});
  notify();
 }
 function act(t,input){const a=actionSchema.parse(input);if(!t)throw Error('No active tab');if(a.action==='clear'){for(const [id,r] of rows)if(visible(r,t)&&!pending(r))rows.delete(id);notify();return list(t);}const r=rows.get(a.id);if(!r||!visible(r,t))throw Error('Download unavailable');if(a.action==='retry'){if(r.item||r.status==='completed'||!r.retryUrl||r.tabId!==t.id||r.document!==t.refs.document)throw Error('Retry requires the original reviewed link');explicit(t,r.retryUrl);}else if(a.action==='remove'){if(pending(r))throw Error('Cancel active transfer first');rows.delete(r.id);}else if(a.action==='folder'){if(!r.dest||r.status!=='completed')throw Error('No completed file');const p=path.dirname(r.dest);if(fs.realpathSync(p)!==p||identity(p)!==r.parentId)throw Error('Folder changed');void shell.openPath(p).catch(()=>{});}else{if(!r.item)throw Error('Transfer ended');if(a.action==='cancel')r.cancel();else if(a.action==='pause'){r.item.pause();r.status='paused';r.canResume=r.item.canResume();}else if(a.action==='resume'&&r.item.canResume()){r.item.resume();r.status='progressing';}else throw Error('Resume unavailable');}notify();return list(t);}
 function disposeTab(t){if(!t.private)return;for(const [id,r] of rows)if(r.private&&r.tabId===t.id){if(r.item){r.hidden=true;r.cancel();}else rows.delete(id);}notify();}
 async function shutdown(){closed=true;for(const r of rows.values())if(r.item)r.cancel();const deadline=now()+5000;while(active()&&now()<deadline)await new Promise(r=>setTimeout(r,25));if(active())throw Error('Downloads did not drain');rows.clear();}
 return {begin,list,act,explicit,disposeTab,shutdown};
}
module.exports={createDownloads,filename,webOrigin,risky,stage,publish,cleanup};
