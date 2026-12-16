'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{EventEmitter}=require('node:events');
const {createPrinting}=require('../src/main/browser/printing.cjs');
function fixture(){
 let active=true,url='https://example.com/page',answer,done,promptCount=0;
 const printed=[],tab={private:true,refs:{document:1},contents:Object.assign(new EventEmitter(),{getURL:()=>url,print:(options,callback)=>{printed.push(options);done=callback;}})};
 const manager=createPrinting({eligible:t=>active&&t===tab,window:()=>null,dialog:{showMessageBox:(_w,opts)=>{promptCount++;assert.equal(opts.defaultId,0);assert.match(opts.detail,/Private browsing/);return new Promise(r=>answer=r);}}});
 return {manager,tab,printed,approve:()=>answer({response:1}),deny:()=>answer({response:0}),complete:value=>done(value),hide:()=>active=false,navigate:()=>{url='https://example.com/changed';tab.refs.document++;},prompts:()=>promptCount};
}
test('printing requires explicit confirmation and never silently prints',async()=>{const f=fixture();let q=f.manager.request(f.tab);assert.equal(await f.manager.request(f.tab),false);f.deny();assert.equal(await q,false);assert.equal(f.printed.length,0);q=f.manager.request(f.tab);f.approve();await Promise.resolve();assert.deepEqual(f.printed,[{silent:false,printBackground:false}]);assert.equal(await f.manager.request(f.tab),false);f.complete(false);assert.equal(await q,false);q=f.manager.request(f.tab);f.approve();await Promise.resolve();f.complete(true);assert.equal(await q,true);});
test('print approval cannot survive changed document or inactive tab',async()=>{const f=fixture();let q=f.manager.request(f.tab);f.navigate();f.approve();assert.equal(await q,false);assert.equal(f.printed.length,0);q=f.manager.request(f.tab);f.hide();f.approve();assert.equal(await q,false);assert.equal(await f.manager.request(f.tab),false);assert.equal(f.prompts(),2);});

test('destroyed print guest settles once and detaches the native lifecycle listener',async()=>{const f=fixture(),q=f.manager.request(f.tab);f.approve();await Promise.resolve();assert.equal(f.tab.contents.listenerCount('destroyed'),1);f.tab.contents.emit('destroyed');assert.equal(await q,false);assert.equal(f.tab.contents.listenerCount('destroyed'),0);f.complete(true);});
