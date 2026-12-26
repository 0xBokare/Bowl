'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {identity,preference}=require('../src/main/browser/identity.cjs');
const {createStore}=require('../src/main/settings/store.cjs');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
test('runtime default and private isolation across every named profile',()=>{
 for(const profile of Object.keys(require('../src/shared/identities.json'))){
  const input=profile==='custom'?{profile,value:'Lab/1'}:{profile};
  assert.equal(identity(input,false,'156.2.1.4').profile,profile);
  const {ua}=identity(input,true,'156.2.1.4');
  assert.match(ua,/Chrome\/156\.2\.1\.4 /);assert.doesNotMatch(ua,/Bowl|Electron|Lab/);
 }
});
test('reject malformed and injected identities including trailing line breaks',()=>{
 for(const value of ['',null,'a\rb','a\n','A\r\nTest: yes','\0',' x','x ','a'.repeat(513),'☃','x\t'])
  assert(!preference.safeParse({profile:'custom',value}).success);
 assert(!preference.safeParse({profile:'other'}).success);
});
test('custom identity survives store restart and resets without retaining its value',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'identity-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const store=createStore(dir),custom={profile:'custom',value:'Browser Test/1.0'};
 store.saveSettings({...store.settings(),identity:custom});
 assert.deepEqual(createStore(dir).settings().identity,custom);
 store.saveSettings({...store.settings(),identity:{profile:'default'}});
 assert.deepEqual(createStore(dir).settings().identity,{profile:'default'});
});
