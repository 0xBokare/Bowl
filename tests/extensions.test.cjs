'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {catalog}=require('../src/core/extensions/catalog.cjs'),m=require('../src/core/extensions/manifest.cjs'),e=require('../src/core/extensions/execution.cjs'),{createExtensionStore}=require('../src/main/extensions/store.cjs');
const sample={...catalog()[0],id:'local.tables'};
test('six bundled packages validate and strict manifest rejects executable or escalated input',()=>{
 assert.equal(catalog().length,6);
 for(const x of catalog())assert.equal(m.validate(x).id,x.id);
 for(const x of [{...sample,entry:{type:'javascript',file:'../../evil.js'}},{...sample,permissions:['security.test']},{...sample,permissions:['page.read']},{...sample,id:'../evil'},{...sample,appVersion:'9.0.0'},{...sample,extra:true},{...sample,description:'x'.repeat(70000)},{...sample,entry:{type:'declarative',steps:[{action:'preview'}]}}])assert.throws(()=>m.validate(x),{code:'INVALID_EXTENSION'});
});
test('local extension store rejects collisions, preserves reviewed identity and disables updates',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'zero-ext-'));try{const store=createExtensionStore(root),review=store.candidate(sample,'local');assert.equal(store.install(review).enabled,false);assert.throws(()=>store.candidate(sample,'local'));assert.throws(()=>store.candidate(catalog()[0],'local'));store.setEnabled(sample.id,true);
 const next={...sample,version:'1.1.0',permissions:['data.read','data.export','security.read'],entry:{type:'declarative',steps:[...sample.entry.steps,{action:'headers'}]}};
 const update=store.candidate(next,'local',true);assert.deepEqual(update.added,['security.read']);assert.equal(store.get(sample.id).manifest.version,'1.0.0');assert.equal(store.install(update).enabled,false);assert.equal(createExtensionStore(root).get(sample.id).manifest.version,'1.1.0');assert.throws(()=>store.install(update));store.remove(sample.id);assert.equal(store.list().length,0);
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});
const tab=()=>({id:1,refs:{document:'doc'},contents:{isDestroyed:()=>false,isCrashed:()=>false,getURL:()=> 'http://127.0.0.1:8000/'}}),active=id=>id===1,row={manifest:sample,enabled:true};
test('extension execution approval is one-use, version/digest, tab, document, origin and expiry bound',()=>{
 const t=tab(),token=()=>e.prepare(t,row,active,0).command.split(' ')[3];
 let k=token();assert.equal(e.consume(t,row,k,active,1).doc,'doc');assert.throws(()=>e.consume(t,row,k,active,1));
 k=token();assert.throws(()=>e.consume(t,row,k,active,60000));
 k=token();assert.throws(()=>e.consume(t,{...row,manifest:{...sample,version:'1.0.1'}},k,active,1));
 k=token();t.refs.document='next';assert.throws(()=>e.consume(t,row,k,active,1));
 assert.throws(()=>e.prepare({...t,private:true},row,active));assert.throws(()=>e.prepare(t,{...row,enabled:false},active));assert.throws(()=>e.prepare(t,row,()=>false));
});
test('extension cancellation uses shared interpreter and stops dispatching after abort',async()=>{
 const t=tab(),p=e.prepare(t,row,active),controller=new AbortController(),calls=[];
 t.dataset={summary:()=>({rowCount:1}),origin:'http://127.0.0.1:8000'};
 const executor={jobs:new Map([[1,{name:'extension run',controller}]]),invoke:async(_t,name)=>{calls.push(name);controller.abort();}};
 await assert.rejects(e.execute(t,row,p.command.split(' ')[3],controller.signal,{store:{get:()=>row},executor,isActive:active,progress:()=>{}}),{code:'CANCELLED'});assert.deepEqual(calls,['extract table']);
});
