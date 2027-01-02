'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{randomUUID}=require('node:crypto');
const {z}=require('zod');
const MAX=40,CONCURRENT=3,MAX_BYTES=2*1024*1024*1024;
const actionSchema=z.strictObject({action:z.enum(['pause','resume','cancel','open','folder','remove','clear','retry']),id:z.string().uuid().optional()});
function webOrigin(value){try{const u=new URL(value);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password?u.origin:null;}catch{return null;}}
function filename(value){if(typeof value!=='string')throw Error('Invalid filename');const name=value.normalize('NFC');if(!name||name==='.'||name==='..'||name.startsWith('.')||/[\/\\\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/u.test(name)||Buffer.byteLength(name)>180)throw Error('Unsafe filename');return name;}
function risky(name){return /\.(?:exe|msi|com|bat|cmd|ps1|sh|bash|zsh|fish|desktop|appimage|deb|rpm|run|bin|js|mjs|cjs|vbs|py|pl|jar|scr|dll|so|apk|dmg|pkg|hta|lnk|url|svg|html?|xhtml)$/i.test(name);}
function identity(p){const s=fs.lstatSync(p,{bigint:true});if(!s.isDirectory()||s.isSymbolicLink())throw Error('Unsafe destination directory');return s.dev+':'+s.ino;}
function absent(p){try{fs.lstatSync(p);return false;}catch(e){if(e.code==='ENOENT')return true;throw e;}}
function stage(destination){if(typeof destination!=='string'||!path.isAbsolute(destination))throw Error('Invalid destination');filename(path.basename(destination));const parent=path.dirname(destination);if(fs.realpathSync(parent)!==parent||!absent(destination))throw Error('Choose a new file in a real directory; overwrite is disabled');const parentId=identity(parent),dir=fs.mkdtempSync(path.join(parent,'.0xowl-download-'));fs.chmodSync(dir,0o700);return {destination,parent,parentId,dir,dirId:identity(dir),file:path.join(dir,'payload')};}
function cleanup(s){try{if(identity(s.parent)===s.parentId&&identity(s.dir)===s.dirId)fs.rmSync(s.dir,{recursive:true,force:true});}catch{}}
function publish(s,expected){if(identity(s.parent)!==s.parentId||identity(s.dir)!==s.dirId||!absent(s.destination))throw Error('Destination changed');const f=fs.lstatSync(s.file);if(!f.isFile()||f.isSymbolicLink()||f.nlink!==1||f.size!==expected||f.size>MAX_BYTES)throw Error('Unexpected staged file');fs.chmodSync(s.file,0o600);fs.linkSync(s.file,s.destination);}
function createDownloads({approvedJob=()=>false,dialog,shell,window,lookup,eligible,focused,gesture,changed,downloadDir,now=Date.now}){
 const rows=new Map(),tickets=new WeakMap();let prompting=false,lastPrompt=-Infinity,closed=false;
 const pending=r=>r.pending;const visible=(r,t)=>!r.hidden&&t&&r.private===t.private&&(!r.private||r.tabId===t.id);
 const notify=()=>{if(!closed)changed();},active=()=>[...rows.values()].filter(pending).length;
 function explicit(t,url,reviewed=false){if(!(reviewed?approvedJob(t):eligible(t))||!webOrigin(url)||url.length>2048)throw Error('Download context unavailable');tickets.set(t,{url,reviewed,document:t.refs.document,expires:now()+5000});t.contents.downloadURL(url);}
 async function verified(t,url,signal,check){
  // Reserve no network work until the global prompt interval has elapsed.
  const delay=1000-(now()-lastPrompt);
  if(delay>0)await require('node:timers/promises').setTimeout(delay+1,undefined,{signal});
  if(closed||prompting||active()>=CONCURRENT||now()-lastPrompt<1000)throw Error('Download busy');
  return new Promise((resolve,reject)=>{
   check();
   if(signal.aborted||!approvedJob(t)||webOrigin(url)!==webOrigin(t.contents.getURL()))throw Error('Review required');
   const ticket={url,document:t.refs.document,expires:now()+5000,reviewed:true,signal,check};
   const abort=()=>{ticket.cancel?.();finish(null);};
   function finish(result){
    if(tickets.get(t)===ticket)tickets.delete(t);
    signal.removeEventListener('abort',abort);clearTimeout(timer);
    if(result)resolve(result);else reject(Error('Download incomplete'));
   }
   const timer=setTimeout(()=>finish(null),5000);
   ticket.claim=cancel=>{clearTimeout(timer);ticket.cancel=cancel;};
   ticket.finish=finish;
   tickets.set(t,ticket);signal.addEventListener('abort',abort,{once:true});
   try{t.contents.downloadURL(url);}catch{finish(null);}
  });
 }
 function list(t){return [...rows.values()].filter(r=>visible(r,t)).reverse().map(({id,name,origin,mime,received,total,status,speed,eta,canResume,danger,pending,retryUrl,tabId,document})=>({id,name,origin,mime,received,total,status,speed,eta,canResume,danger,active:pending,canRetry:!pending&&status!=='completed'&&!!retryUrl&&tabId===t.id&&document===t.refs.document}));}
 function begin(event,item,contents,session,frame){
  const t=lookup(contents),orig=webOrigin(contents?.isDestroyed()?null:contents?.getURL()),chain=item.getURLChain();
  if(!Array.isArray(chain)||!chain.length){event.preventDefault();return;}
  const ticket=t?tickets.get(t):null,explicitRequest=!!ticket&&ticket.document===t.refs.document&&ticket.expires>=now()&&ticket.url===chain[0];if(t)tickets.delete(t);
  const validChain=urls=>Array.isArray(urls)&&urls.length>0&&urls.every(webOrigin)&&(!webOrigin(chain[0])?.startsWith('https://')||urls.every(u=>webOrigin(u)?.startsWith('https://')));
  if(closed||prompting||!t||t.session!==session||(!eligible(t)&&!(explicitRequest&&ticket.reviewed&&approvedJob(t)))||(!explicitRequest&&(!focused(t)||!gesture(t)))||!orig||(frame&&frame!==contents.mainFrame)||(!explicitRequest&&item.getInitiatorOrigin?.()&&webOrigin(item.getInitiatorOrigin())!==orig)||!validChain(chain)||explicitRequest&&ticket.reviewed&&!chain.every(url=>webOrigin(url)===orig)||active()>=CONCURRENT||now()-lastPrompt<1000){event.preventDefault();if(explicitRequest)ticket.finish?.(null);return;}
  const receipt=explicitRequest&&ticket.finish?ticket:null;
  const permitted=()=>{try{receipt?.check();return !receipt||!receipt.signal.aborted&&approvedJob(t);}catch{return false;}};
  if(!permitted()){event.preventDefault();return;}
  let name,source;const initial=item.getTotalBytes();if(initial>MAX_BYTES){event.preventDefault();return;}
  try{name=filename(item.getFilename());const parent=fs.realpathSync(os.tmpdir()),parentId=identity(parent),dir=fs.mkdtempSync(path.join(parent,'0xowl-transfer-'));fs.chmodSync(dir,0o700);source={parent,parentId,dir,dirId:identity(dir),file:path.join(dir,'payload')};item.setSavePath(source.file);}catch{if(source)cleanup(source);event.preventDefault();return;}
  while(rows.size>=MAX){const old=[...rows.values()].find(x=>!pending(x));if(!old)break;rows.delete(old.id);}
  const doc=t.refs.document,row={id:randomUUID(),name,origin:webOrigin(chain.at(-1)),mime:String(item.getMimeType()||'').slice(0,100),received:0,total:initial>0?initial:null,status:'choosing destination',speed:null,eta:null,canResume:false,danger:risky(name),private:t.private,tabId:t.id,document:doc,retryUrl:explicitRequest&&webOrigin(ticket.url)===orig&&!/[?#]/.test(ticket.url)?ticket.url:null,item,pending:true,source,dest:null,target:null,decision:null,transfer:null,lastAt:now(),lastBytes:0,cancelled:false,finalizing:false};
  rows.set(row.id,row);prompting=true;lastPrompt=now();
  const scope=()=>!closed&&!row.cancelled&&(receipt?permitted():eligible(t))&&t.refs.document===doc&&webOrigin(t.contents.getURL())===orig;
  const sample=()=>{const received=item.getReceivedBytes(),total=item.getTotalBytes(),time=now(),dt=time-row.lastAt;row.received=received;row.total=total>0?total:null;if(dt>=500){row.speed=Math.max(0,(received-row.lastBytes)*1000/dt);row.eta=row.speed>0&&row.total?Math.max(0,(row.total-received)/row.speed):null;row.lastAt=time;row.lastBytes=received;}};
  async function settle(){if(row.finalizing||!row.transfer||!row.decision)return;row.finalizing=true;try{
    if(row.transfer==='completed'&&row.decision==='approved'&&!row.cancelled&&!closed){row.status='finalizing';notify();const f=fs.lstatSync(source.file);if(identity(source.dir)!==source.dirId||!f.isFile()||f.isSymbolicLink()||f.nlink!==1||f.size!==row.received||f.size>MAX_BYTES)throw Error('Staged transfer changed');await fs.promises.copyFile(source.file,row.target.file,fs.constants.COPYFILE_EXCL);if(row.cancelled||closed||!permitted()||receipt&&(t.refs.document!==doc||webOrigin(t.contents.getURL())!==orig||!itemChainOK()||row.total!==null&&row.total!==row.received))throw Error('Transfer cancelled');publish(row.target,row.received);row.dest=row.target.destination;row.saved=fs.statSync(row.dest,{bigint:true});row.parentId=row.target.parentId;row.status='completed';}
    else row.status=row.cancelled||row.decision==='denied'||closed?'cancelled':row.transfer;
   }catch{row.status=row.cancelled||closed?'cancelled':'failed';}finally{cleanup(source);if(row.target)cleanup(row.target);row.source=null;row.target=null;row.cancel=null;row.pending=false;row.speed=null;row.eta=null;row.canResume=false;if(row.hidden)rows.delete(row.id);
   receipt?.finish(row.status==='completed'?{saved:true,suggestedName:name,bytes:row.received}:null);
   notify();}}
  const cancel=()=>{row.cancelled=true;row.decision='denied';if(row.item)try{row.item.cancel();}catch{}void settle();};row.cancel=cancel;
  let verifiedChain=false;
  const itemChainOK=()=>verifiedChain;
  receipt?.claim(cancel);
  const onUpdated=(_e,status)=>{if(!row.item)return;sample();if(row.received>MAX_BYTES||row.total>MAX_BYTES||!validChain(item.getURLChain())){cancel();return;}if(!row.decision){if(!item.isPaused())item.pause();}else if(row.decision==='approved'){row.status=item.isPaused()?'paused':status;row.canResume=item.canResume();}notify();};item.on('updated',onUpdated);
  item.once('done',(_e,status)=>{item.removeListener('updated',onUpdated);try{sample();const finalChain=item.getURLChain();verifiedChain=validChain(finalChain)&&finalChain[0]===chain[0]&&finalChain.every(u=>webOrigin(u)===orig);row.transfer=validChain(finalChain)?status:'failed';}catch{row.transfer='failed';}row.item=null;void settle();});
  try{item.pause();}catch{}
  const choose=async()=>{try{const result=await dialog.showSaveDialog(window(),{title:'Save download from '+orig,defaultPath:path.join(downloadDir(),name),buttonLabel:'Save new file',message:'Source: '+row.origin+(risky(name)?' — potentially executable or active content.':''),properties:['showOverwriteConfirmation','createDirectory']});if(result.canceled||!result.filePath||!scope())throw Error('Download approval expired');
    if(risky(name)||risky(path.basename(result.filePath))){const choice=await dialog.showMessageBox(window(),{type:'warning',title:'Potentially dangerous file',message:'Save this potentially executable or active-content file?',detail:'Only save files you trust. Bowl does not scan files for malware and never opens them automatically.',buttons:['Cancel','Save file'],defaultId:0,cancelId:0});if(choice.response!==1||!scope())throw Error('Cancelled');}
    row.target=stage(result.filePath);row.name=path.basename(result.filePath);row.danger=risky(name)||risky(row.name);row.decision='approved';row.status='progressing';if(row.item){row.item.resume();row.canResume=row.item.canResume();}await settle();
   }catch{cancel();}finally{prompting=false;notify();}};
  notify();return choose();
 }
 function act(t,input){const a=actionSchema.parse(input);if(!t)throw Error('No active tab');if(a.action==='clear'){for(const [id,r] of rows)if(visible(r,t)&&!pending(r))rows.delete(id);notify();return list(t);}const r=rows.get(a.id);if(!r||!visible(r,t))throw Error('Download unavailable');if(a.action==='retry'){if(r.pending||r.status==='completed'||!r.retryUrl||r.tabId!==t.id||r.document!==t.refs.document)throw Error('Retry requires original reviewed link');explicit(t,r.retryUrl);}else if(a.action==='remove'){if(pending(r))throw Error('Cancel active transfer first');rows.delete(r.id);}else if(a.action==='folder'||a.action==='open'){if(!r.dest||r.status!=='completed')throw Error('No completed file');const p=path.dirname(r.dest);if(fs.realpathSync(p)!==p||identity(p)!==r.parentId)throw Error('Folder changed');if(a.action==='open'){
   const safe=()=>{const f=fs.lstatSync(r.dest,{bigint:true});return !r.danger&&/\.(txt|png|jpe?g|webp|gif)$/i.test(r.name)&&f.isFile()&&f.ino===r.saved.ino&&f.dev===r.saved.dev&&f.mtimeNs===r.saved.mtimeNs&&!(f.mode&0o111n);};
   if(!safe())throw Error('Use the containing folder to inspect this file');
   if(dialog.showMessageBoxSync(window(),{message:'Open with the system viewer?',detail:r.name,buttons:['Cancel','Open'],defaultId:0,cancelId:0})===1&&safe())void shell.openPath(r.dest).catch(()=>{});
  }else void shell.openPath(p).catch(()=>{});}else if(a.action==='cancel'&&r.pending)r.cancel();else{if(!r.item||r.decision!=='approved')throw Error('Transfer unavailable');if(a.action==='pause'){r.item.pause();r.status='paused';r.canResume=r.item.canResume();}else if(a.action==='resume'&&r.item.canResume()){r.item.resume();r.status='progressing';}else throw Error('Resume unavailable');}notify();return list(t);}
 function disposeTab(t){if(!t.private)return;for(const [id,r] of rows)if(r.private&&r.tabId===t.id){if(r.pending){r.hidden=true;r.cancel();}else rows.delete(id);}notify();}
 async function drainPrivate(t){if(!t.private)return;const deadline=Date.now()+5000;while([...rows.values()].some(r=>r.private&&r.tabId===t.id&&r.pending)){if(Date.now()>=deadline)throw Error('Private downloads did not drain');await new Promise(r=>setTimeout(r,25));}}
 async function shutdown(){closed=true;for(const r of rows.values())if(r.pending)r.cancel();const deadline=Date.now()+10000;while(active()&&Date.now()<deadline)await new Promise(r=>setTimeout(r,25));if(active())throw Error('Downloads did not drain');rows.clear();}
 return {begin,list,act,explicit,verified,disposeTab,drainPrivate,shutdown};
}
module.exports={createDownloads,filename,webOrigin,risky,stage,publish,cleanup};
