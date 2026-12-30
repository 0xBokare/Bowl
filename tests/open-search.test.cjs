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
