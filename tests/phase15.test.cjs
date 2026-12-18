const test=require('node:test'),assert=require('node:assert/strict');
const {select,locator,condition,wait}=require('../src/core/locators.cjs');
const rows=[{name:'OK',type:'button',visible:true},{name:'Ok',type:'button',visible:false},{name:'OK',sensitive:true}];
test('duplicate, hidden and sensitive controls',()=>{
 const q={name:'ok',ignoreCase:true};
 assert.throws(()=>select(rows,q,true),{code:'AMBIGUOUS'});
 assert.deepEqual(select(rows,{...q,pick:'last'},true),[rows[1]]);
 assert.deepEqual(select(rows,{...q,visible:true},true),[rows[0]]);
 assert.throws(()=>select([] ,q,true),{code:'NOT_FOUND'});
 assert.throws(()=>select(Object.assign([],{truncated:true}),q,true),{code:'DISCOVERY_LIMIT'});
});
test('restricted predicates and bounded composition',()=>{
 for(const q of [{},{css:':visited'},{attribute:{key:'value',value:'x'}},{name:'A',pick:-1}])assert.equal(locator.safeParse(q).success,false);
 assert.ok(condition.parse({any:[{not:{is:'visible',target:{id:'x'}}},{is:'ready',value:'complete'}]}));
});
test('abort before polling',async()=>{await assert.rejects(wait({refs:{}},{is:'text',value:'a'},100,AbortSignal.abort()),{code:'CANCELLED'});});
const program=require('../src/core/program.cjs');
const def=steps=>({name:'Sample',origin:'http://localhost',version:2,limits:{steps:100,ms:5000,iterations:100},steps});
test('limits cover expansion before review',()=>{
 const repeat=steps=>({action:'repeat',count:20,steps});
 assert.equal(program.compile(def([repeat([{action:'log'}])])).expanded,21);
 for(const step of [repeat([repeat([{action:'log'}])]),{action:'break'},{action:'while',steps:[]},{action:'set',as:'constructor',value:{literal:null}},{action:'fill',target:{id:'x'},value:'secret'}])
 assert.throws(()=>program.compile(def([step])),{code:'INVALID_WORKFLOW'});
});
test('typed references and no prototype traversal',()=>{
 const vars=new Map([['a',{x:'ok'}]]);
 assert.equal(program.read({join:['hi ',{from:'a',field:'x'}]},vars),'hi ok');
 assert.throws(()=>program.read({from:'a',field:'toString'},vars));
 assert.throws(()=>program.compile(def([{action:'set',as:'a',value:{literal:JSON.parse('{"__proto__":1}')}}])));
 assert.throws(()=>program.compareValues({op:'lt',left:{literal:'1'},right:{literal:2}},vars));
});
