'use strict';
// Run with node --expose-gc tests/batch-endurance.cjs 30 for a half-hour
// local workload. Exercises file processing and recovery without network I/O.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {readWindow,transform,encodeRows,readTextRows}=require('../src/renderer/workflows/dataset.ts');
const {safeExport}=require('../src/main/safe-export.cjs'),{create}=require('../src/main/local/runs.cjs');
const {splitReport}=require('../src/main/local/reports.cjs');
async function main(){
 const minutes=Number(process.argv[2]??0);
 assert(Number.isFinite(minutes)&&minutes>=0&&minutes<=120);
 const start=performance.now(),until=start+60000*minutes;
 const stats=[],sample=()=>{global.gc?.();const {rss,heapUsed}=process.memoryUsage();stats.push({rounds,ms:Math.round(performance.now()-start),rss,heapUsed});};
 let rounds=0;
 const file=new Blob(['student,score\n'+Array.from({length:1101},(_,n)=>'ID'+n+',1.005\n').join('')]);
 do{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'bowl-endurance-'));
  try{
   const first=await readWindow(file,'marks.csv',','),last=await readWindow(file,'marks.csv',',',first.next);
   assert.equal(first.rows.length,1000);assert.equal(last.next.count,1101);
   const {rows}=transform([last.rows],{version:1,calculate:[{as:'rounded',op:'round',fields:['score']}]});
   assert.equal(rows[0].rounded,'1.01');
   const dest=path.join(root,'report.csv');
   await safeExport(dest,encodeRows(rows,'csv'));
   assert.deepEqual(readTextRows(fs.readFileSync(dest,'utf8'),'csv'),rows);
   const job={id:'local',workflow:require('../examples/registration/enrol.json'),inputs:{records:rows.slice(0,10)}};
   const db=create(root),finish=db.begin('workflow'),run=await db.checkpoint(job,null,finish.track);
   run.before(0);run.after(0);run.before(1);finish('interrupted');
   const fresh=create(root),dir=splitReport(fresh.list()[0],root,()=>{});
   assert.match(fs.readFileSync(path.join(root,dir,'unresolved.csv'),'utf8'),/,2,unresolved/);
   const changed=structuredClone(job);changed.inputs.records[1].rounded='2';
   await assert.rejects(fresh.checkpoint(changed,()=>true),{code:'PENDING_CHANGED'});
   const resumed=await fresh.checkpoint(job,()=>true);assert.equal(resumed.start,2);
   rounds++;
  }finally{fs.rmSync(root,{recursive:true,force:true});}
  if(!stats.length||performance.now()-start-stats.at(-1).ms>=300000)sample();
  if(minutes)await new Promise(resolve=>setTimeout(resolve,1000));
 }while(performance.now()<until);
 sample();console.log('BATCH_ENDURANCE_PASS',JSON.stringify({rounds,stats,peakKiB:process.resourceUsage().maxRSS}));
}
main().catch(error=>{console.error(error);process.exitCode=1;});
