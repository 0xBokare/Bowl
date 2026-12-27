'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {compileFields,control}=require('../src/core/field-script.cjs');
const {createAuthorization}=require('../src/main/permissions/authorization.cjs');
const origin='https://example.org';
test('field literals compile to bounded existing workflow operations',()=>{
 const {plan,calls}=compileFields('fill("Name", "A")\nclear("Name")\ncheck("Box")\nuncheck("Box")\nselect("Choice", "Two")',origin);
 assert.equal(calls.length,5);assert.equal(plan.operationCount,12);
 assert.deepEqual(plan.workflow.steps[1].target,{name:'Name'});
 assert.deepEqual(plan.capabilities,['page.interact','page.read']);
});
test('reject expressions, excess calls and unsupported side effects before execution',()=>{
 for(const s of ['','fill("x", variable)','click("Go")','fill("A","x");clear("A")','open("https://example.org")','check("A")\n'.repeat(13),'check("A",{})','select("A","")','fill("a", "x\\u0000")'])assert.throws(()=>compileFields(s,origin));
});
test('limit field operations to visible supported native controls',()=>{
 const row={name:'A',frameDepth:0,backendNodeId:3,tag:'input',inputType:'text',enabled:true,visible:true};
 assert.deepEqual(control(row),['fill','clear']);
 for(const change of [{frameDepth:1},{enabled:false},{visible:false},{sensitive:true},{inputType:'password'},{readOnly:true},{protocolRestrictedName:true}])assert.deepEqual(control({...row,...change}),[]);
});
test('one internal field call cannot authorize a second action or a replaced document',async()=>{
 const signal=new AbortController().signal,tab={id:1,refs:{document:'doc'},view:{webContents:{getURL:()=>origin}},workflowTarget:{id:'@1'}};
 let prompts=0;
 const auth=createAuthorization({getWindow:()=>null,isActive:()=>true,dialog:{showMessageBox:async()=>{prompts++;return {response:0};}}});
 const ticket={signal,verb:'fill',id:'@1',document:'doc',origin};
 const fill=()=>auth.approve(tab,'fill',signal,origin,'main','loader');
 tab.fieldCall=ticket;await fill();assert.equal(prompts,0);
 await assert.rejects(fill(),{code:'DENIED'});assert.equal(prompts,1);
 tab.fieldCall=ticket;tab.refs.document='replaced';await assert.rejects(fill(),{code:'DENIED'});
});
test('discovery offers only names and dropdowns the script can use',()=>{
 const row={name:'A',frameDepth:0,backendNodeId:3,tag:'select',supportedActions:['select'],enabled:true,visible:true};
 assert.deepEqual(control(row),['select']);
 for(const change of [{name:' '},{name:'A'.repeat(201)},{nameTruncated:true},{name:'A\tB'},{supportedActions:['focus']}]){
  assert.deepEqual(control({...row,...change}),[]);
 }
 assert.throws(()=>compileFields('clear("First")\nfill("Second","REPLACE_WITH_NON_SECRET_VALUE")',origin),{code:'INVALID_SCRIPT'});
});
test('generated field calls round-trip quoted and Unicode names at length boundaries',()=>{
 for(const name of ['A"B','A\\B','A\u2028B','A\u2029B','नाव','A'.repeat(200)]){
  const source='fill('+JSON.stringify(name)+',"hello")';
  assert.equal(compileFields(source,origin).calls[0].name,name);
 }
});
