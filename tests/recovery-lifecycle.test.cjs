'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const {issueChallenge,consumeChallenge,revokeChallenge,retireTarget}=require('../src/core/recovery.cjs');
const {Registry,Executor}=require('../src/core/commands.cjs');
function fixture(isPrivate=false){
 const contents=new EventEmitter();let destroyed=false;contents.isDestroyed=()=>destroyed;
 const tab={id:5,private:isPrivate,refs:{document:'doc'},view:{webContents:contents}};
 const state={owned:true,active:true,open:true,dispatches:0,replacements:[],removed:0};
 const host={owns:t=>state.owned&&t===tab,isActive:()=>state.active,windowOpen:()=>state.open,timeoutMs:30,
  dispatchClose:()=>{state.dispatches++},remove:()=>{state.owned=false;state.removed++},replace:p=>{state.replacements.push(p);return 9;}};
 return {tab,state,host,destroy:()=>{destroyed=true;contents.emit('destroyed');},contents};
}
const token=challenge=>challenge.command.split(' ')[2];
test('recovery confirmation expiry, invalid token, one-use, document and tab binding',()=>{
 const {tab}=fixture();let c=issueChallenge(tab,100);
 assert.throws(()=>consumeChallenge(tab,token(c),60100),{code:'DENIED'});
 c=issueChallenge(tab,100);assert.throws(()=>consumeChallenge(tab,'invalid',101),{code:'DENIED'});
 assert.throws(()=>consumeChallenge(tab,token(c),101),{code:'DENIED'});
 c=issueChallenge(tab,100);consumeChallenge(tab,token(c),59999);assert.throws(()=>consumeChallenge(tab,token(c),59999),{code:'DENIED'});
 c=issueChallenge(tab,100);tab.refs.document='new';assert.throws(()=>consumeChallenge(tab,token(c),101),{code:'DENIED'});
 c=issueChallenge(tab,100);assert.throws(()=>consumeChallenge({...tab,id:8},token(c),101),{code:'DENIED'});
 revokeChallenge(tab);assert.throws(()=>consumeChallenge(tab,token(c),101),{code:'DENIED'});
});
test('replacement waits for destruction and preserves private status',async()=>{
 const f=fixture(true);const pending=retireTarget(f.tab,new AbortController().signal,f.host);
 assert.equal(f.state.dispatches,1);assert.equal(f.tab.retiring,true);assert.deepEqual(f.state.replacements,[]);
 f.destroy();assert.deepEqual(await pending,{discardedTabId:5,newTabId:9,private:true,cancelRequested:false});assert.deepEqual(f.state.replacements,[true]);
});
test('switch or external removal during destruction never replaces unrelated target',async()=>{
 for(const change of ['active','owned','open']){
  const f=fixture();const pending=retireTarget(f.tab,new AbortController().signal,f.host);
  f.state[change]=false;f.destroy();assert.equal((await pending).newTabId,null);assert.deepEqual(f.state.replacements,[]);
 }
});
test('failed destruction quarantines target without replacement or listener leak',async()=>{
 const f=fixture();await assert.rejects(retireTarget(f.tab,new AbortController().signal,f.host),{code:'RECOVERY_BLOCKED'});
 assert(f.tab.retiring);assert.equal(f.state.removed,0);assert.deepEqual(f.state.replacements,[]);assert.equal(f.contents.listenerCount('destroyed'),0);
 const other=fixture();other.host.dispatchClose=()=>{throw Error('close failure');};await assert.rejects(retireTarget(other.tab,new AbortController().signal,other.host),{code:'RECOVERY_BLOCKED'});assert.equal(other.contents.listenerCount('destroyed'),0);
});
test('stop before dispatch prevents close; stop after dispatch reports irreversible effect',async()=>{
 const f=fixture();const c=new AbortController();c.abort();await assert.rejects(retireTarget(f.tab,c.signal,f.host),{code:'CANCELLED'});assert.equal(f.state.dispatches,0);
 const other=fixture();const controller=new AbortController();const pending=retireTarget(other.tab,controller.signal,other.host);controller.abort();other.destroy();assert.equal((await pending).cancelRequested,true);
});
test('executor blocks all normal commands during recovery and quarantined targets',async()=>{
 let finish;const r=new Registry().add('tab recover',0,0,()=>new Promise(resolve=>finish=resolve),{recovery:true}).add('stop',0,0,()=>{}).add('tab switch',1,1,()=>true).add('tab close',1,1,()=>true);
 const e=new Executor(r),tab={id:1};const pending=e.run(tab,'tab recover');
 assert.equal((await e.run(tab,'tab switch 2')).code,'BUSY');assert.equal((await e.run(tab,'tab close 1')).code,'BUSY');
 assert.equal((await e.run(tab,'stop')).data.requested,true);finish({cancelRequested:true});await pending;
 tab.retiring=true;assert.equal((await e.run(tab,'tab switch 2')).code,'RECOVERY_BLOCKED');
});

test('private cleanup completes after destruction and before replacement; failure blocks replacement',async()=>{
 const f=fixture(true);let release,started=false;
 f.host.cleanup=()=>{started=true;return new Promise(resolve=>release=resolve);};
 const pending=retireTarget(f.tab,new AbortController().signal,f.host);
 assert.equal(started,false);f.destroy();await Promise.resolve();
 assert.equal(started,true);assert.deepEqual(f.state.replacements,[]);
 release();assert.equal((await pending).newTabId,9);
 const bad=fixture(true);bad.host.cleanup=async()=>{throw Error('purge failure');};
 const blocked=retireTarget(bad.tab,new AbortController().signal,bad.host);bad.destroy();
 await assert.rejects(blocked,{code:'RECOVERY_BLOCKED'});assert.deepEqual(bad.state.replacements,[]);
});
