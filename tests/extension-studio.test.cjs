const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {catalog}=require('../src/core/extensions/catalog.cjs'),m=require('../src/core/extensions/manifest.cjs'),e=require('../src/core/extensions/execution.cjs'),integration=require('../src/core/extensions/workflow.cjs'),{createExtensionStore}=require('../src/main/extensions/store.cjs'),w=require('../src/core/workflows.cjs');
const def={...catalog()[6],manifestVersion:2,id:'local.demo',entry:{type:'declarative',steps:[{action:'roleCount',role:'button'}]}};
const origin='http://127.0.0.1:8765',node={action:'extension',extensionId:def.id,digest:m.digest(def),version:def.version,as:'count'};
const tab={id:1,refs:{document:'A'},contents:{isCrashed:()=>false,isDestroyed:()=>false,getURL:()=>origin}};
const input={version:2,origin,name:'Reviewed integration',steps:[node],limits:{steps:2,iterations:1,ms:10000}};
test('generated schema and closed inventory',()=>{
 assert.deepEqual(m.definition(),require('../protocol/extension-schema.json'));
 for(const item of catalog()){
 assert(m.compatible(item));assert.throws(()=>m.validate({...item,permissions:[]}));assert.throws(()=>m.validate({...item,script:'file'}));
 }
 for(const x of [{role:'password'},{role:'button',code:'invalid'},{role:'button',ref:'@123'}])assert.throws(()=>m.validate({...def,entry:{type:'declarative',steps:[{action:'roleCount',...x}]}}));
 assert.throws(()=>m.validate({...def,manifestVersion:1}));
 const table={...def,permissions:['data.read'],entry:{type:'declarative',steps:[{action:'extractTable'},{action:'sample',rows:4}]}};
 assert.equal(m.validate(table).entry.steps[1].rows,4);
 for(const rows of [0,21,0.1,'5'])assert.throws(()=>m.validate({...table,entry:{type:'declarative',steps:[{action:'extractTable'},{action:'sample',rows}]}}));
 assert.throws(()=>m.validate({...table,entry:{type:'declarative',steps:[{action:'sample',rows:1}]}}));
});
test('100 atomic lifecycles, rollback review substitution and bounded settings',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bowl18-'));
 try{
 const store=createExtensionStore(dir),t=performance.now();
 for(let i=0;i<100;i++){
 assert(!store.install(store.candidate(def,'local')).enabled);
 store.setEnabled(def.id,true);store.setEnabled(def.id,false);
 const prefs={favorite:true,view:'compact',rows:4};
 store.configure(def.id,prefs);
 assert.throws(()=>store.configure(def.id,{...prefs,rows:21}));
 const next={...def,version:'1.1.0'};
 store.install(store.candidate(next,'local',true));
 assert.throws(()=>store.candidate({...def,name:'Other'},'local',true,true));
 const rev=store.candidate(def,'local',true,true);
 assert.throws(()=>store.install({...rev,manifest:{...def,description:'Changed'}}));
 const restored=store.install(rev);assert(!restored.enabled);assert.deepEqual(restored.preferences,prefs);
 assert.throws(()=>store.install(rev));
 store.remove(def.id);assert.deepEqual(store.list(),[]);
 }
 console.log('EXT_LIFECYCLE_MS',performance.now()-t)
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
});
test('500 validations and executions plus 100 cancellations through the shared interpreter',async()=>{
 const row={enabled:true,manifest:def},store={get:()=>row},active=()=>true;
 const t=performance.now();
 for(let i=0;i<500;i++)m.validate(def);
 console.log('EXT_VALIDATE_MS',performance.now()-t);
 const start=performance.now();
 for(let i=0;i<600;i++){
 const controller=new AbortController(),executor={jobs:new Map([[1,{name:'extension run',controller,operationId:'job'}]]),invoke:async(t,n)=>{assert.equal(n,'locator count');if(i>=500)controller.abort();return 2}};
 const token=e.prepare(tab,row,active).command.split(' ')[3],job=e.execute(tab,row,token,controller.signal,{store,executor,isActive:active,progress(){}});
 if(i<500)assert.equal((await job).outputs[0].data,2);else await assert.rejects(job,{code:'CANCELLED'});
 }
 console.log('EXT_EXECUTE_CANCEL_MS',performance.now()-start)
});
test('100 pinned workflow executions, rejection of nested, changed, declined and revoked reads',async()=>{
 let row={enabled:true,manifest:def};const store={get:()=>row},plan=w.plan(input);
 assert.equal(plan.operationCount,1);
 assert.throws(()=>w.plan({...input,steps:[{action:'repeat',steps:[node],count:1}]}));
 const start=performance.now();
 for(let i=0;i<100;i++){
 const signal=new AbortController().signal;
 const r=await w.execute(plan,tab,signal,{check(){},progress(){},extension:s=>integration.authorize(store,s,async()=>true,origin,signal),invoke:async op=>{assert.equal(op.name,'locator count');return 4}});
 assert.equal(r.operations,1);assert.deepEqual(r.variables,[{name:'count',type:'number'}])
 }
 console.log('EXT_WORKFLOW_MS',performance.now()-start)
 const auth=fn=>integration.authorize(store,node,fn,origin,new AbortController().signal);
 await assert.rejects(auth(async()=>false));
 await assert.rejects(auth(async()=>{row.enabled=false;return true}));
 row={enabled:true,manifest:{...def,version:'1.0.1'}};assert.throws(()=>integration.preflight(store,input));
 row={enabled:true,manifest:{...def,name:'Changed'}};assert.throws(()=>integration.preflight(store,input));
});
test('controlled 10, 50, 100 entry catalog models remain distinct',()=>{
 for(const n of [10,50,100]){
 const start=performance.now();
 const rows=Array.from({length:n},(_,i)=>m.validate({...def,id:'local.item'+i}));
 assert.equal(new Set(rows.map(m.digest)).size,n);
 console.log('EXT_CATALOG_MS',n,performance.now()-start);
 }
})
