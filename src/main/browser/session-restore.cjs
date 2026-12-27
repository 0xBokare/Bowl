'use strict';
const fs=require('node:fs'),path=require('node:path'),{randomUUID}=require('node:crypto'),{z}=require('zod');
const LIMIT=10,MAX=32768;
// Conservatively exclude all non-root paths, queries and fragments rather than guessing which contain tokens.
function restoreURL(value){try{if(typeof value!=='string'||value.length>2048)return null;const u=new URL(value);if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.pathname!=='/'||u.search||u.hash||value.includes('?')||value.includes('#'))return null;return u.href;}catch{return null;}}
const schema=z.strictObject({version:z.literal(1),tabs:z.array(z.string().refine(x=>restoreURL(x)===x)).min(1).max(LIMIT),pinned:z.array(z.number().int().nonnegative()).max(LIMIT).optional(),active:z.number().int().nonnegative()}).refine(x=>x.active<x.tabs.length&&(!x.pinned||x.pinned.every((v,i,a)=>v<x.tabs.length&&a.indexOf(v)===i)));
function makeRecord(tabs,active){
 const eligible=tabs.filter(t=>!t.private&&!t.retiring&&!t.crashed&&restoreURL(t.url));
 if(!eligible.length)return null;
 // Apply the cap only after reserving the selected root and eligible pins.
 const priority=t=>t.id===active?0:t.pinned?1:2;
 const keep=new Set([...eligible].sort((a,b)=>priority(a)-priority(b)).slice(0,LIMIT));
 const saved=eligible.filter(t=>keep.has(t));
 const index=saved.findIndex(t=>t.id===active);
 const pinned=saved.flatMap((t,i)=>t.pinned?[i]:[]);
 return {version:1,...(pinned.length?{pinned}:{}),tabs:saved.map(t=>restoreURL(t.url)),active:Math.max(0,index)};
}
function createSessionStore(root){const file=path.join(root,'zero-browser-session.json');
 function clear(){try{fs.unlinkSync(file);}catch(e){if(e.code!=='ENOENT')throw e;}}
 function consume(enabled){let result=null;try{const s=fs.lstatSync(file);if(enabled&&s.isFile()&&!s.isSymbolicLink()&&s.size<=MAX){const p=schema.safeParse(JSON.parse(fs.readFileSync(file,'utf8')));if(p.success)result=p.data;}}catch{}// Consume before any network access; a crash cannot loop restoration.
 clear();return result;}
 function save(enabled,tabs,active){clear();if(!enabled)return false;const record=makeRecord(tabs,active);if(!record)return false;const temporary=file+'.'+randomUUID()+'.tmp';try{fs.writeFileSync(temporary,JSON.stringify(record)+'\n',{mode:0o600,flag:'wx'});fs.renameSync(temporary,file);return true;}finally{try{fs.unlinkSync(temporary);}catch{}}}
 return {consume,save,clear};
}
module.exports={restoreURL,makeRecord,createSessionStore,schema,LIMIT};
