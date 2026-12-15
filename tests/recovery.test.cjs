'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {Registry,Executor,guard}=require('../src/core/commands.cjs');
test('recovery never releases unresolved operation lock',async()=>{
 let release;const registry=new Registry().add('slow',0,0,async(_t,_a,signal)=>{await new Promise(r=>release=r);guard(signal);}).add('stop',0,0,()=>{}).add('tab recover',0,0,()=>({discarded:true}),{recovery:true});
 const executor=new Executor(registry),tab={id:1};const pending=executor.run(tab,'slow');
 assert.equal((await executor.run(tab,'tab recover')).code,'BUSY');
 await executor.run(tab,'stop');assert.equal((await executor.run(tab,'tab recover')).ok,true);
 assert(executor.jobs.has(1),'Old pending operation must retain its lock');
 assert.equal((await executor.run(tab,'slow')).code,'BUSY');
 release();assert.equal((await pending).code,'CANCELLED');assert(!executor.jobs.has(1));
});
test('recovery cannot bypass capabilities',async()=>{const r=new Registry().add('tab recover',0,0,()=>{}, {recovery:true,capabilities:['recover']});assert.equal((await new Executor(r,()=>false).run({id:1},'tab recover')).code,'DENIED');});
test('incomplete scan requires explicit reference',()=>{const {References}=require('../src/core/references.cjs');const r=new References(1),rows=r.commit(r.begin(),[{name:'Submit',type:'button'}],{truncated:true});assert.throws(()=>r.resolve('Submit'),{code:'DISCOVERY_LIMIT'});assert.equal(r.resolve(rows[0].id).name,'Submit');});
