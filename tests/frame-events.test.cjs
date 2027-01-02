'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {childNavigation,childDetached,retainMain}=require('../src/main/browser/frame-events.cjs');
test('same-document and new-document Electron events use different argument positions',()=>{
 assert.equal(childNavigation('did-start-navigation',{},false,true),false);
 assert.equal(childNavigation('did-start-navigation',{},true,false),true);
 assert.equal(childNavigation('did-navigate-in-page',{},false,42),true);
 assert.equal(childNavigation('did-navigate-in-page',{},true,42),false);
 assert.equal(childNavigation('did-start-navigation',{isMainFrame:false}),true);
 assert.equal(childNavigation('did-start-navigation',{isMainFrame:true},true,false),false);
 assert.equal(childNavigation('did-start-navigation',{}),false);
 assert.equal(childNavigation('render-process-gone',{isMainFrame:false}),false);
});
test('only a current document root identifies child detach events',()=>{
 const t={refs:{document:'A'},inspectionRoot:{document:'A',id:'root'}};
 assert.equal(childDetached(t,'child'),true);
 assert.equal(childDetached(t,'root'),false);
 assert.equal(childDetached(t,undefined),false);
 t.refs.document='B';assert.equal(childDetached(t,'child'),false);
});
test('child activity expires frame lists and never preserves selected-frame work',()=>{
 const t={frameCatalog:{}};
 assert.equal(retainMain(t,true),true);assert.equal(t.frameCatalog,null);
 assert.equal(retainMain(t,false),false);
 t.frameSelection={frameId:'chosen'};assert.equal(retainMain(t,true),false);
});
const {refreshRoot}=require('../src/main/browser/frame-events.cjs');
test('a previously inspected tab binds the new root before the next field scan',async()=>{
 const t={refs:{document:'B'},inspectionRoot:{document:'A',id:'old'}};
 const d={isAttached:()=>true,sendCommand:async method=>{
  assert.equal(method,'Page.getFrameTree');
  return {frameTree:{frame:{id:'current'}}};
 }};
 await refreshRoot(t,d);
 assert.equal(childDetached(t,'child'),true);
 assert.equal(childDetached(t,'current'),false);
 t.frameSelection={frameId:'child'};
 assert.equal(retainMain(t,childDetached(t,'child')),false);
});
test('late frame replies, uninspected tabs and closed sessions never establish a root',async()=>{
 for(const mode of ['changed','new','private','closed','failed','invalid','newer']){
  const t={refs:{document:'B'},private:mode==='private'};
  if(mode!=='new')t.inspectionRoot={document:'A',id:'old'};
  let calls=0;
  await refreshRoot(t,{isAttached:()=>mode!=='closed',sendCommand:async()=>{
   calls++;
   if(mode==='changed')t.refs.document='C';
   if(mode==='newer')t.inspectionRoot={document:'B',id:'newer'};
   if(mode==='failed')throw Error('gone');
   return {frameTree:{frame:{id:'unexpected',parentId:mode==='invalid'?'parent':undefined}}};
  }});
  assert.equal(calls,['new','private','closed'].includes(mode)?0:1);
  assert.notEqual(t.inspectionRoot?.id,'unexpected');
 }
});
