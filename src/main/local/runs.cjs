'use strict';
const fs=require('node:fs'),path=require('node:path'),{randomUUID,randomBytes,createHmac}=require('node:crypto'),{z}=require('zod');
const kinds=['workflow','field','python','node','processor'];
const states=['running','completed','failed','cancelled','interrupted','timeout'];
const count=z.int().nonnegative().max(100);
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
  if(!stat.isFile()||stat.size>65536||(stat.mode&0o077)||stat.uid!==process.getuid())throw Error('Invalid run store');
  db=schema.parse(JSON.parse(fs.readFileSync(file,'utf8')));
 }catch(e){
  if(e.code!=='ENOENT')return {list:()=>[],begin:()=>()=>{},checkpoint:()=>{throw Error('Inspect the damaged run store before resuming');}};
  db={key:randomBytes(32).toString('hex'),runs:[],batches:[]};
 }
 function save(){
  const tmp=file+'.'+randomUUID();
  try{
   fs.writeFileSync(tmp,JSON.stringify(schema.parse(db)),{mode:0o600,flag:'wx',flush:true});
   fs.renameSync(tmp,file);
   const fd=fs.openSync(dir,'r');try{fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
  }finally{fs.rmSync(tmp,{force:true});}
 }
 function record(){try{save();}catch{console.warn('Run history unavailable');}}
 for(const r of db.runs)if(r.state==='running')r.state='interrupted';
 function begin(kind){
  const r={id:randomUUID(),kind,state:'running',started:Date.now(),ms:0};
  db.runs.unshift(r);db.runs.length=Math.min(200,db.runs.length);record();
  const finish=state=>{r.state=state;r.ms=Math.max(0,Date.now()-r.started);record();};
  finish.track=(total,start,confirmed,pending)=>{r.batch={total,start,confirmed,pending};};
  return finish;
 }
 async function checkpoint(identity,review,track){
  const tag=createHmac('sha256',db.key).update(JSON.stringify(identity)).digest('hex');
  let entry=db.batches.find(x=>x.tag===tag);
  if(!entry){
   if(db.batches.length>=100)throw Error('Checkpoint storage full');
   entry={tag,next:0,pending:false};db.batches.push(entry);
  }else if(!await review(entry.next,entry.pending))throw Error('Resume declined');
  function commit(next,pending){
   const prior={...entry};Object.assign(entry,{next,pending});
   try{save();}catch(e){Object.assign(entry,prior);throw e;}
  }
  if(entry.pending)commit(entry.next+1,false);
  const start=entry.next,total=identity.inputs?.records?.length;
  const report=(confirmed,pending)=>{if(track&&Number.isInteger(total)&&total>0&&total<=100)track(total,start,confirmed,pending);};
  report(start,false);
  return {
   start,
   before(i){if(i!==entry.next||entry.pending)throw Error('Unresolved row');report(i,true);commit(i,true);},
   after(i){if(i!==entry.next||!entry.pending)throw Error('Unresolved row');report(i+1,false);try{commit(i+1,false);}catch(error){report(i,true);throw error;}}
  };
 }
 return {begin,checkpoint,list:()=>structuredClone(db.runs)};
}
module.exports={create};
