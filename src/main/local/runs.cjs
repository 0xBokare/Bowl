'use strict';
const fs=require('node:fs'),path=require('node:path'),{randomUUID,randomBytes,createHmac}=require('node:crypto'),{z}=require('zod');
const {CommandError}=require('../../core/commands.cjs');
const kinds=['workflow','field','python','node','processor'];
const states=['running','completed','failed','cancelled','interrupted','timeout'];
const count=z.int().nonnegative().max(100);
const cursor=z.strictObject({canonical:z.literal(true).optional(),tag:z.string().regex(/^[a-f0-9]{64}$/),next:count,pending:z.boolean(),pendingHash:z.string().regex(/^[a-f0-9]{64}$/).optional(),prefix:z.string().regex(/^[a-f0-9]{64}$/).optional()});
const schema=z.strictObject({
 key:z.string().regex(/^[a-f0-9]{64}$/),
 runs:z.array(z.strictObject({id:z.uuid(),kind:z.enum(kinds),state:z.enum(states),batch:z.strictObject({total:count,start:count,confirmed:count,pending:z.boolean()}).optional(),started:z.int().positive(),ms:z.int().nonnegative()})).max(200),
 batches:z.array(z.strictObject({tag:z.string().regex(/^[a-f0-9]{64}$/),next:count,pending:z.boolean()})).max(100)
});
function create(dir){
 const file=path.join(dir,'automation-runs-v1.json');
 let db;
 try{
  const stat=fs.lstatSync(file);
  if(!stat.isFile()||stat.size>131072||(stat.mode&0o077)||stat.uid!==process.getuid())throw Error('Invalid run store');
  db=schema.parse(JSON.parse(fs.readFileSync(file,'utf8')));
 }catch(e){
  if(e.code!=='ENOENT')return {list:()=>[],begin:()=>()=>{},checkpoint:()=>{throw Error('Inspect the damaged run store before resuming');}};
  if(fs.existsSync(path.join(dir,'workflow-checkpoints')))return {list:()=>[],begin:()=>()=>{},checkpoint:()=>{throw Error('Missing original run store');}};
  db={key:randomBytes(32).toString('hex'),runs:[],batches:[]};
 }
 function write(file,data){
  const tmp=file+'.'+randomUUID();
  try{
   fs.writeFileSync(tmp,JSON.stringify(data),{mode:0o600,flag:'wx',flush:true});
   fs.renameSync(tmp,file);
   const fd=fs.openSync(path.dirname(file),'r');try{fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
  }finally{fs.rmSync(tmp,{force:true});}
 }
 function save(){write(file,schema.parse(db));}
 function record(){try{save();}catch{console.warn('Run history unavailable');}}
 for(const r of db.runs)if(r.state==='running')r.state='interrupted';
 function begin(kind){
  const r={id:randomUUID(),kind,state:'running',started:Date.now(),ms:0};
  db.runs.unshift(r);db.runs.length=Math.min(200,db.runs.length);record();
  const finish=state=>{r.state=state;r.ms=Math.max(0,Date.now()-r.started);record();};
  finish.track=(total,start,confirmed,pending)=>{r.batch={total,start,confirmed,pending};};
  return finish;
 }
 async function checkpoint(identity,review,track,pathname=''){
  const digest=value=>createHmac('sha256',db.key).update(JSON.stringify(value)).digest('hex');
  const rows=identity.inputs?.records,total=rows?.length,key=identity.workflow?.steps?.[0]?.receiptKey;
  const ordered=key&&Array.isArray(rows)?rows.map(row=>row?.[key]):null;
  if(ordered&&(!ordered.length||ordered.length>100||new Set(ordered).size!==ordered.length||
     ordered.some(v=>typeof v!=='string'||!/^[a-zA-Z0-9_-]{1,48}$/.test(v))))throw Error('Invalid receipt IDs');
  const exact=digest(identity);
  const tag=ordered?digest(['registration',identity.id,identity.workflow,ordered]):exact;
  const folder=path.join(dir,'workflow-checkpoints');
  // Keep the original profile key durable before recording progress under it.
  if(!fs.existsSync(file)){
   if(fs.existsSync(folder))throw Error('Missing original run store');
   save();
  }
  if(!fs.existsSync(folder))fs.mkdirSync(folder,{mode:0o700});
  const st=fs.lstatSync(folder);
  if(!st.isDirectory()||st.uid!==process.getuid()||(st.mode&0o077))throw Error('Unsafe checkpoint folder');
  const dest=path.join(folder,tag+'.json');
  let entry;
  try{
   const stat=fs.lstatSync(dest);
   if(!stat.isFile()||stat.uid!==process.getuid()||stat.size>1024||(stat.mode&0o077))throw Error('Unsafe checkpoint');
   entry=cursor.parse(JSON.parse(fs.readFileSync(dest,'utf8')));
   if(entry.tag!==tag)throw Error('Checkpoint mismatch');
  }catch(e){
   if(e.code!=='ENOENT')throw e;
   const legacy=db.batches.find(x=>x.tag===exact);
   if(legacy)entry={...legacy,tag};
  }
  // Keep the original cursor as the recovery authority. This secondary index
  // prevents a different order or group size from bypassing it.
  const claims=ordered?.map(id=>path.join(folder,'record-'+digest(['row',identity.id,identity.workflow.origin,id])+'.json'));
  // A renamed copy of the same plan gets a new library id, but still
  // points at the same destination. Keep the per-id index for edited plans.
  const shape=ordered&&JSON.stringify({...identity.workflow,name:''},(_,v)=>
   v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
  const shared=ordered?.map(id=>path.join(folder,'plan-'+digest(['copy',pathname,shape,id])+'.json'));
  function exists(name,i){
   let stat;
   try{stat=fs.lstatSync(name);}catch(e){if(e.code==='ENOENT')return false;throw e;}
   if(!stat.isFile()||stat.uid!==process.getuid()||stat.size>256||(stat.mode&0o077))throw Error('Unsafe record checkpoint');
   const saved=JSON.parse(fs.readFileSync(name,'utf8'));
   if(saved.tag!==tag||saved.position!==i)
    throw new CommandError('BATCH_OVERLAP','Record '+(i+1)+' overlaps another batch. Restore the original workflow and record order.');
   return true;
  }
  function claimed(i){
   const direct=exists(claims[i],i),copy=exists(shared[i],i);
   return {any:direct||copy,both:direct&&copy};
  }
  function reserve(i){
   if(claims)for(const name of [shared[i],claims[i]])if(!exists(name,i))write(name,{tag,position:i});
  }
  const missing=[];
  if(claims)for(let i=0;i<claims.length;i++){
   const {any,both}=claimed(i);
   if(any&&(!entry||i>=entry.next+Number(entry.pending)))throw Error('Missing matching batch progress');
   if(!both&&entry&&i<entry.next+Number(entry.pending))missing.push(i);
  }
  // Only column order is immaterial. Never reorder the record array.
  const canonical=ordered&&rows.map(row=>Object.fromEntries(Object.keys(row).sort().map(k=>[k,row[k]])));
  const prefix=n=>ordered?digest(canonical.slice(0,n)):undefined;
  const matches=(hash,current,original)=>hash===digest(current)||(!entry.canonical&&hash===digest(original));
  let retry=false;
  if(entry){
   if(ordered&&(entry.next>total||entry.pending&&entry.next===total||entry.prefix&&!matches(entry.prefix,canonical.slice(0,entry.next),rows.slice(0,entry.next))))
    throw Error('Restore previously confirmed rows before correcting remaining records');
   const changed=!!(ordered&&entry.pending&&!matches(entry.pendingHash,canonical[entry.next],rows[entry.next]));
   const decision=await review(entry.next,entry.pending,changed);
   if(changed&&decision===true)throw new CommandError('PENDING_CHANGED','Cannot confirm an edited or unverifiable pending row');
   retry=entry.pending&&decision==='retry';
   if(!retry&&decision!==true)throw Error('Resume declined');
   for(const i of missing)reserve(i);
  }else entry={tag,next:0,pending:false};
  function commit(next,pending){
   const updated=cursor.parse({tag,next,pending,canonical:ordered?true:undefined,pendingHash:pending&&ordered?digest(canonical[next]):undefined,prefix:prefix(next)});
   write(dest,updated);
   entry=updated;if(track)record();
  }
  if(entry.pending&&!retry)commit(entry.next+1,false);
  const start=entry.next;
  const report=(confirmed,pending)=>{if(track&&Number.isInteger(total)&&total>0&&total<=100)track(total,start,confirmed,pending);};
  report(start,entry.pending);
  return {
   start,
   before(i){
    if(i!==entry.next||entry.pending&&!retry||claims&&i>=claims.length)throw Error('Unresolved row');
    if(claims&&!retry&&claimed(i).any)throw Error('Record already started');
    retry=false;report(i,true);commit(i,true);reserve(i);
   },
   after(i){if(i!==entry.next||!entry.pending||retry)throw Error('Unresolved row');report(i+1,false);try{commit(i+1,false);}catch(error){report(i,true);throw error;}}
  };
 }
 return {begin,checkpoint,list:()=>structuredClone(db.runs)};
}
module.exports={create};
