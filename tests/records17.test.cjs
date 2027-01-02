'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {records,prepare}=require('../src/renderer/workflows/dataset.ts');
const {decode,request}=require('../src/main/local/process-rows.cjs');
const rows=records('roll\tname\temail\tmarks\n1\t a \ta@example.com\t70\n1\tb\tb@example.com\t60\n3\tc\tbad\t30\n4\td\td@example.com\t38',false,'\t');
test('map and filter bounded record inputs with rejection details',()=>{
 const result=prepare(rows,{unique:'roll',email:'email',required:'name',numeric:'marks',minimum:'40',field:'name',rename:'student',change:'upper'});
 assert.deepEqual(result.map(r=>r.issues),[[],['duplicate'],['email','below minimum'],['below minimum']]);
 assert.equal(result[0].output.student,'A');
 assert.equal(prepare(rows,{field:'marks',change:'percentage',maximum:'80'})[0].output.marks,'87.50');
 assert.equal(prepare(rows,{sort:'marks'})[0].index,3);
 assert.throws(()=>prepare(rows,{field:'name',rename:'__proto__'}));
 assert.throws(()=>prepare(rows,{field:'name',rename:'marks'}));
 assert.equal(records('a;b\n"ok;yes";z',false,';')[0].a,'ok;yes');
});
test('process requests and replies require public uniform data and version',()=>{
 const spec={action:'process',path:'transform.py',rows};
 assert(request.safeParse(spec).success);
 assert.deepEqual(decode(JSON.stringify({version:1,rows})),rows);
 for(const bad of [[{token:'x'}],[{a:'1'},{b:'1'}],Array(21).fill({a:'x'}),[{a:5}],[{a:'x'.repeat(201)}]]){
  assert.throws(()=>decode(JSON.stringify({version:1,rows:bad})));
  assert(!request.safeParse({...spec,rows:bad}).success);
 }
 assert.throws(()=>decode(JSON.stringify({version:2,rows})));
 assert(!request.safeParse({...spec,path:'bad.sh'}).success);
});
test('optional input negotiation retains legacy saved IDs and rejects unsafe fields',()=>{
 const {methods}=require('../src/core/protocol/schemas.cjs');
 const {randomUUID}=require('node:crypto'),workflowId=randomUUID();
 assert(methods['workflow.support'].params.safeParse({inputsVersion:1}).success);
 assert(!methods['workflow.support'].params.safeParse({inputsVersion:2}).success);
 const pair={name:'records',value:'[]'};
 for(const method of ['workflow.validate','workflow.run']){
  const s=methods[method].params;
  assert(s.safeParse({workflowId}).success);
  assert(s.safeParse({workflowId,inputs:[pair]}).success);
  for(const inputs of [[pair,pair],[{...pair,name:'constructor'}],[{...pair,value:'X'.repeat(513)}],[],[{...pair,value:1}]]){
   assert(!s.safeParse({workflowId,inputs}).success);
  }
 }
});
test('only eligible rows reserve a key and percentages require decimal inputs',()=>{
 const rules={unique:'roll',numeric:'marks',field:'marks',change:'percentage',maximum:'80',search:'keep'};
 const result=prepare(['0xFF','0b11','1e3','8','32.4','16'].map((marks,i)=>({roll:'1',marks,name:i===3?'skip':'keep'})),rules);
 assert.deepEqual(result.map(r=>r.issues),[['number'],['number'],['number'],['filtered'],[],['duplicate']]);
 assert.equal(result[4].output.marks,'40.50');
 assert.throws(()=>prepare(rows,{field:'marks',change:'percent'}),/Unknown field/);
 assert.throws(()=>records('x'.repeat(4194305),false,',',true),/4 MiB/);
});
const {namedInputs,readTextRows,transform,encodeRows}=require('../src/renderer/workflows/dataset.ts');
test('ordered aliases, Unicode lines, explicit formats and protected spreadsheet output',()=>{
 const files=['marks 1.xlsx','विद्यार्थी.csv'];
 assert.equal(namedInputs(files,['names=2']).names,files[1]);
 for(const aliases of [['bad=0'],['same=1','same=2'],['other=3']])assert.throws(()=>namedInputs(files,aliases));
 assert.deepEqual(readTextRows('नाव\r\nstudent\n','sample.txt'),[{text:'नाव'},{text:'student'}]);
 const data=readTextRows('{"id":"001"}\n{"id":"=1+2"}\n','test.jsonl');
 assert.deepEqual(readTextRows(encodeRows(data,'jsonl'),'jsonl'),data);
 assert.match(encodeRows(data,'tsv'),/'=1/);
 assert.throws(()=>readTextRows('{}\nBAD','jsonl'),/line 2/);
 assert.throws(()=>readTextRows('raw','pdf'));
 assert.throws(()=>readTextRows('a,a\n1,2','csv'));
});
test('one-to-one joins preserve exact IDs and reject every ambiguous source row',()=>{
 const a=readTextRows('id,name\n001,X\n002,Y\n003,Z\n,Missing','csv');
 const b=readTextRows('id,price\n001,0.10\n002,3\n002,5\n004,9','csv');
 const r=transform([a,b],{version:1,key:'id',calculate:[{as:'cost',op:'sum',fields:['price'],constant:'0.20'}]});
 assert.deepEqual(r.rows,[{id:'001',name:'X',price:'0.10',cost:'0.30'}]);
 assert.equal(r.rejected.length,6);
 assert.equal(a[0].price,undefined);
 assert.throws(()=>transform([a,a],{version:1,key:'id'}),/overlapping/);
});
test('calculation precision, invalid operands, ranges, groups and unsupported operations',()=>{
 const a=readTextRows('id,n,d\n0001,2.675,1\n0002,-2.675,1\n0003,2,0\n0004,NaN,2','csv');
 const recipe={version:1,calculate:[{op:'divide',fields:['n','d'],as:'v'}],columns:['v'],group:'d'};
 const r=transform([a],recipe);
 assert.deepEqual(r.rows,[{v:'2.68'},{v:'-2.68'}]);
 assert.deepEqual(r.groups,[['1',2]]);
 assert.match(r.rejected[0].reason,/zero/);
 assert.equal(r.rejected.length,2);
 assert.equal(transform([a],{...recipe,filters:[{field:'v',op:'between',value:'2',high:'3'}]}).rows.length,1);
 for(const bad of [{version:2},{columns:['__proto__']},{sort:'missing'},{calculate:[{as:'x',op:'eval',fields:['n']}]},{filters:[{field:'n',op:'regex'}]},{stride:0},{limit:-1}])
  assert.throws(()=>transform([a],{version:1,...bad}));
});
test('ambiguous JSON headers including escaped keys fail closed without printing values',()=>{
 for(const [suffix,text] of [['json','[{"a":"private","a":"2"}]'],['jsonl','{"a":"private","\\u0061":"2"}']]){
  assert.throws(()=>readTextRows(text,suffix),e=>/duplicate|invalid json/i.test(e.message)&&!e.message.includes('private'));
 }
 assert.deepEqual(readTextRows(JSON.stringify([{a:'"a":{} []'}, {a:'x'}]),'json'),[{a:'"a":{} []'},{a:'x'}]);
});
test('decimal comparisons, rounding and sorting agree across preparation modes',()=>{
 const scores=['1.005','-1.005','0.005','.5','1.','+1.2'].map(n=>({n}));
 assert.deepEqual(prepare(scores,{field:'n',change:'percentage',maximum:'100'}).map(x=>x.output.n),
  ['1.01','-1.01','0.01','0.50','1.00','1.20']);
 assert.deepEqual(prepare([{n:'9007199254740992'}],{numeric:'n',minimum:'9007199254740993'})[0].issues,['below minimum']);
 const rows=['-10','1.2','1.12','-2','0001','1.0'].map(n=>({n}));
 const order=['-10','-2','0001','1.0','1.12','1.2'];
 assert.deepEqual(prepare(rows,{sort:'n'}).map(x=>x.output.n),order);
 assert.deepEqual(transform([rows],{version:1,sort:'n'}).rows.map(x=>x.n),order);
});
test('plans reject silently ignored operands, empty join keys and malformed calculation options',()=>{
 const rows=[{a:'4',b:'9'}];
 for(const extra of [{op:'round',fields:['a','b']},{op:'trim',constant:'1'},{op:'multiply',constant:'typo'},
  {op:'sum',digits:null},{op:'round',constant:'10'},{op:'days',constant:'2024-02-30'}]){
   assert.throws(()=>transform([rows],{version:1,calculate:[{as:'v',fields:['a'],...extra}]}));
 }
 for(const key of ['',false,0,null])assert.throws(()=>transform([rows],{version:1,key}));
});
test('direct SDK tables cannot skip parser checks through projection',()=>{
 for(const table of [[{id:'1',extra:12}],[{id:'1',password:'private'}],[{id:'1',x:''},{id:'2'}]]){
  assert.throws(()=>transform([table],{version:1,columns:['id']}));
 }
});
test('left joins preserve unmatched IDs and reject duplicate secondary keys with grouped filters',()=>{
 const a=[{id:'001',x:'-2.675'},{id:'1',x:'5'},{id:'2',x:'4'}],b=[{id:'001',name:'सई'},{id:'2',name:'a'},{id:'2',name:'b'}];
 const plan={version:1,key:'id',join:'left',calculate:[{as:'y',op:'abs',fields:['x']}],groups:[{match:'any',filters:[{field:'name',op:'empty'},{field:'y',op:'lt',value:'3'}]}]};
 const result=transform([a,b],plan);
 assert.deepEqual(result.rows.map(r=>[r.id,r.name,r.y]),[['001','सई','2.68'],['1','','5.00']]);
 assert.equal(result.rejected.length,3);
 assert.throws(()=>transform([a,b],{...plan,groups:[{match:'any',filters:[]}]}));
 assert.throws(()=>transform([a,b],{...plan,calculate:[{as:'z',op:'abs',fields:['z']}]}));
});
test('plain XLSX output preserves Unicode and literal formulas and rejects malformed records',async()=>{
 const io=require('../src/main/local/workbook.cjs');
 const values=[{id:'000123',name:'सई & <a>',value:'=1+1'},{id:'90071992547409931234',name:' परीक्षण ',value:'-3.2'}];
 const file=await io.decode(Buffer.from(JSON.stringify(values)),true);
 assert.deepEqual(JSON.parse(await io.decode(file)),values);
 await assert.rejects(io.decode(Buffer.from('[{"token":"x"}]'),true));
});
test('process scripts accept the same 20 columns as the bulk reader in both directions',()=>{
 for(const count of [10,11,15,20,21]){
  const rows=[Object.fromEntries(Array.from({length:count},(_,i)=>['field'+i,'ok']))];
  const data=JSON.stringify({version:1,rows});
  assert.equal(request.safeParse({action:'process',path:'main.py',rows}).success,count<=20);
  if(count>20)assert.throws(()=>decode(data));
  else assert.deepEqual(records(JSON.stringify(decode(data)),true,',',true),rows);
 }
});
