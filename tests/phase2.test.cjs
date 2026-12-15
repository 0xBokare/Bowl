const test=require('node:test');const assert=require('node:assert/strict');const {References}=require('../src/core/references.cjs');const {Registry,Executor,guard}=require('../src/core/commands.cjs');
test('references never reuse after rescan, navigation or another tab',()=>{const r=new References(1);const first=r.commit(r.begin(),[{name:'Save'}])[0].id;const second=r.commit(r.begin(),[{name:'Save'}])[0].id;assert.notEqual(first,second);assert.throws(()=>r.resolve(first),{code:'STALE'});const other=new References(2);assert.notEqual(other.commit(other.begin(),[{name:'Save'}])[0].id,second);r.invalidate();assert.throws(()=>r.resolve(second),{code:'STALE'});});
test('ambiguous names include candidates',()=>{const r=new References(1);r.commit(r.begin(),[{name:'Save'},{name:'Save'}]);assert.throws(()=>r.resolve('save'),e=>e.code==='AMBIGUOUS'&&e.data.length===2);});
test('navigation during scan rejects commit',()=>{const r=new References(1);const s=r.begin();r.invalidate();assert.throws(()=>r.commit(s,[]),{code:'STALE'});});
test('invalid count, denied capability and unknown commands',async()=>{const r=new Registry().add('fill',2,2,()=>1).add('blocked',0,0,()=>1,{capabilities:['other']});const e=new Executor(r,c=>!c.includes('other'));assert.equal((await e.run({id:1},'fill x')).code,'INVALID_ARGUMENTS');assert.equal((await e.run({id:1},'blocked')).code,'DENIED');assert.equal((await e.run({id:1},'missing')).code,'UNKNOWN_COMMAND');});
test('stop drains operation and prevents further effect',async()=>{let release,effect=false;const r=new Registry().add('stop',0,0,()=>{}).add('wait',0,0,async(t,a,s)=>{await new Promise(resolve=>release=resolve);guard(s);effect=true;});const e=new Executor(r),t={id:1};const pending=e.run(t,'wait');assert.equal((await e.run(t,'stop')).data.requested,true);assert.equal((await e.run(t,'wait')).code,'BUSY');release();assert.equal((await pending).code,'CANCELLED');assert.equal(effect,false);});
test('result identity and stale inspector snapshot rejection',async()=>{
 const {belongsToSnapshot}=require('../src/inspector-state.js');
 const refs=new References(1), tab={id:1,refs};
 const registry=new Registry().add('page scan',0,0,()=>({elements:refs.commit(refs.begin(),[{name:'Save'}])}));
 const result=await new Executor(registry).run(tab,'page scan');
 const active={id:1,document:refs.document,scanGeneration:refs.generation,loading:false};
 assert(result.operationId);assert(belongsToSnapshot(result,active));
 assert(!belongsToSnapshot(result,{...active,id:2}));
 assert(!belongsToSnapshot(result,{...active,document:'new'}));
 assert(!belongsToSnapshot(result,{...active,scanGeneration:refs.generation+1}));
 assert(!belongsToSnapshot(result,{...active,loading:true}));
});
test('stop authorization is not bypassed',async()=>{
 const registry=new Registry().add('stop',0,0,()=>{}, {capabilities:['stop']});
 assert.equal((await new Executor(registry,()=>false).run({id:1},'stop')).code,'DENIED');
});
test('timeout aborts at next safe checkpoint',async()=>{const r=new Registry().add('slow',0,0,async(t,a,s)=>{await new Promise(r=>setTimeout(r,30));guard(s);},{timeout:5});assert.equal((await new Executor(r).run({id:1},'slow')).code,'TIMEOUT');});