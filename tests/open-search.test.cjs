const test=require('node:test'),assert=require('node:assert/strict');
const {searchOpen}=require('../src/renderer/project/open-search.ts');
test('literal open file navigation, unsaved definitions and truncation',()=>{
 const files=[{path:'a.py',text:'\nasync def calc(x):\n  calc(x)'},{path:'b.js',text:'const calc2 = 5; function calc() {}'}];
 assert.deepEqual(searchOpen(files,'calc',true).map(x=>[x.path,x.line]),[['a.py',2],['b.js',1]]);
 assert.equal(searchOpen(files,'calc',false).length,4);
 assert.equal(searchOpen(files,'.*',false).length,0);
 assert.equal(searchOpen(files,'',false).length,0);
 assert.equal(searchOpen([{path:'c',text:'*'.repeat(5000)}],'*',false).length,51);
});
test('replacement treats dollar signs literally and rejects excessive edits',()=>{
 const {replacement}=require('../src/renderer/project/open-search.ts');
 assert.deepEqual(replacement('a a','a','$&'),{text:'$& $&',count:2});
 assert.throws(()=>replacement('a'.repeat(10001),'a','x'));
 assert.throws(()=>replacement('a','', 'b'));
});
