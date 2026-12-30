'use strict';
// Synthetic integrity cycles, with no remote page or real writes to a form.
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {transform,encodeRows,readTextRows}=require('../src/renderer/workflows/dataset.ts');
const {safeExport}=require('../src/main/safe-export.cjs');
const runs=require('../src/main/local/runs.cjs');
(async()=>{
 const start=performance.now(),root=fs.mkdtempSync(path.join(os.tmpdir(),'core-check-'));
 const data=Array.from({length:100},(_,n)=>({id:String(n).padStart(5,'0'),a:'1.005'}));
 const plan={version:1,calculate:[{as:'rounded',op:'round',fields:['a']}]};
 try{
  for(let cycle=0;cycle<100;cycle++){
   const {rows}=transform([data],plan);
   assert.equal(rows.length,100);
   assert.equal(rows[0].rounded,'1.01');
   const target=path.join(root,cycle+'.csv');
   await safeExport(target,encodeRows(rows,'csv'));
   assert.deepEqual(readTextRows(fs.readFileSync(target,'utf8'),'csv'),rows);
   const key={cycle,rows,plan};
   const job=await runs.create(root).checkpoint(key,()=>assert.fail('Unexpected history'));
   job.before(0);job.after(0);job.before(1);
   const fresh=runs.create(root);
   await assert.rejects(fresh.checkpoint(key,(next,pending)=>{assert.equal(next,1);assert.equal(pending,true);return false;}),/declined/);
   const reviewed=await fresh.checkpoint(key,(next,pending)=>next===1&&pending);
   assert.equal(reviewed.start,2);
   assert.throws(()=>reviewed.before(1),/Unresolved/);
  }
  console.log('CORE_CYCLES_PASS',JSON.stringify({plans:100,exports:100,recoveries:100,ms:Math.round(performance.now()-start),peakKiB:process.resourceUsage().maxRSS}));
 }finally{fs.rmSync(root,{recursive:true,force:true});}
})().catch(error=>{console.error(error);process.exitCode=1;});
