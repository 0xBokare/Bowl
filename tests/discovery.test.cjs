'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {flatten,selectFrame,resetFrame}=require('../src/core/discovery.cjs');
const {References}=require('../src/core/references.cjs');
test('frame discovery rejects cross-origin ancestry and stale selection',()=>{const frame=(id,securityOrigin,childFrames=[])=>({frame:{id,securityOrigin,loaderId:id+'-doc'},childFrames});const rows=flatten(frame('root','https://a.test',[frame('same','https://a.test'),frame('cross','https://b.test',[frame('nested','https://a.test')])]),'https://a.test');assert.deepEqual(rows.map(r=>r.supported),[true,true,false,false]);const t={refs:new References(1)};t.frameCatalog={document:t.refs.document,rows:rows.map(r=>({...r,id:r.frameId}))};assert.throws(()=>selectFrame(t,'cross'),{code:'UNSUPPORTED_FRAME'});selectFrame(t,'same');assert.equal(t.frameSelection.frameId,'same');resetFrame(t);assert.throws(()=>selectFrame(t,'same'),{code:'STALE'});});
