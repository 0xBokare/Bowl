'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {makeRecord,schema}=require('../src/main/browser/session-restore.cjs');
const {chromeShortcut}=require('../src/main/browser/editing.cjs');
const {createStore}=require('../src/main/settings/store.cjs');
function temp(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'alpha-profile-'));
 t.after(()=>fs.rmSync(dir,{force:true,recursive:true}));
 return dir
}
test('pins refer to eligible roots after private and sensitive exclusions',()=>{
 const tabs=['https://private.test/','https://example.test/?secret','https://one.test/','https://two.test/'].map((url,id)=>({id,url,pinned:id!==2,private:id===0}));
 const record=makeRecord(tabs,3);
 assert.deepEqual(schema.parse(record),{version:1,tabs:['https://one.test/','https://two.test/'],active:1,pinned:[1]});
 for(const pinned of [[2],[-1],[1,1],[0.2]])assert(!schema.safeParse({...record,pinned}).success);
 assert.equal(makeRecord(tabs.slice(0,2),0),null);
});
test('hard reload requires the exact browser chord',()=>{
 const input={type:'keyDown',key:'R',control:true,shift:true};
 assert.equal(chromeShortcut(input),'hard-reload');
 assert.equal(chromeShortcut({...input,shift:false}),'reload');
 assert.equal(chromeShortcut({...input,alt:true}),null);
});
