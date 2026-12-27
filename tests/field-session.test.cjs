'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createAuthorization}=require('../src/main/permissions/authorization.cjs');
function setup(){
 const tab={id:4,refs:{document:'doc'},view:{webContents:{getURL:()=> 'https://example.org/'}}};
 const client={tab},signal=new AbortController().signal;
 let clock=0,choice=2;
 const prompts=[];
 const auth=createAuthorization({isActive:()=>true,getWindow:()=>null,now:()=>clock,
  dialog:{async showMessageBox(_,options){prompts.push(options);return {response:choice};}}});
 const run=(verb='fill',changes={},session=client)=>{
  const field={id:'id',name:'Search',frameDepth:0,frameId:'main',frameDocument:'loader',backendNodeId:10,tag:'input',inputType:'text',...changes};
  tab.protocolReview={client:session,method:'element.'+verb,ref:field.id,field,signal,check(){}};
  return auth.approve(tab,verb,signal,'https://example.org',field.frameId,field.frameDocument);
 };
 return {tab,run,prompts,choose:n=>choice=n,advance:()=>clock+=60000,revoke:()=>auth.revoke(tab)};
}
test('field grant includes the first action, survives rescans and expires without sliding',async()=>{
 const s=setup();await s.run();
 for(let i=0;i<11;i++)await s.run('clear',{id:'new'+i});
 assert.equal(s.prompts.length,1);await s.run();assert.equal(s.prompts.length,2);
 s.advance();await s.run();assert.equal(s.prompts.length,3);
 s.revoke();await s.run();assert.equal(s.prompts.length,4);
});
test('one-shot, changed identity and a new client require fresh approval',async()=>{
 const s=setup();s.choose(1);await s.run();s.choose(2);await s.run();
 await s.run('fill',{}, {tab:s.tab});await s.run();
 await s.run('fill',{backendNodeId:11});await s.run('fill',{backendNodeId:11,name:'Other'});
 s.tab.refs.document='replacement';await s.run('fill',{backendNodeId:11,name:'Other'});
 assert.equal(s.prompts.length,7);
});
test('no reusable grant for clicks, sensitive controls or embedded frames',async()=>{
 for(const [verb,field] of [['click',{}],['fill',{sensitive:true}],['fill',{frameDepth:1}],['fill',{inputType:'password'}],['press',{}]]){
  const s=setup();await s.run();await assert.rejects(s.run(verb,field),{code:'DENIED'});
  assert.deepEqual(s.prompts[1].buttons,['Deny','Allow once']);
 }
});
test('checkbox and dropdown grants cannot change operation groups',async()=>{
 const s=setup(),box={inputType:'checkbox'};
 await s.run('check',box);await s.run('uncheck',box);
 await s.run('select',{tag:'select',supportedActions:['select']});await s.run('select',{tag:'select',supportedActions:['select']});
 assert.equal(s.prompts.length,2);
 s.choose(0);await assert.rejects(s.run('click'),{code:'DENIED'});
});
