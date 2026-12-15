'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {References}=require('../src/core/references.cjs');
test('short references preserve identity, never retarget, and semantic names reject ambiguity',()=>{const refs=new References(7);const rows=refs.commit(refs.begin(),[{name:'Submit',type:'button',frameId:'frame'},{name:'Submit',type:'link'}]);assert(rows[0].id.length<30);assert.equal(refs.resolve('role=button;name=Submit').id,rows[0].id);assert.throws(()=>refs.resolve('Submit'),{code:'AMBIGUOUS'});assert.equal(refs.resolve(rows[0].id).frameId,'frame');assert.equal(rows[0].documentId,refs.document);const old=rows[0].id;refs.commit(refs.begin(),[{name:'Submit',type:'button'}]);assert.throws(()=>refs.resolve(old),{code:'STALE'});});
