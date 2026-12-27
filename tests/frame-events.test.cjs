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
