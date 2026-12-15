'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {semantic,timeout}=require('../src/core/waiting.cjs');
test('declarative wait target grammar and bounds',()=>{assert.deepEqual(semantic('role=button;name=Submit'),{role:'button',name:'Submit'});assert.deepEqual(semantic('Name'),{name:'Name'});assert.throws(()=>semantic('role=button'));assert.equal(timeout('30000'),30000);assert.throws(()=>timeout('0'));assert.throws(()=>timeout('30001'));});
