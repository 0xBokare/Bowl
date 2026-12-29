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
