'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {create}=require('../src/main/local/runs.cjs');
const {compile}=require('../src/core/program.cjs');
const {execute}=require('../src/core/workflows.cjs');
const {records}=require('../src/renderer/workflows/dataset.ts');
const {decode}=require('../src/main/local/workbook.cjs');
const {execFileSync}=require('node:child_process');
function dir(t){const d=fs.mkdtempSync(path.join(os.tmpdir(),'bowl-runs-'));t.after(()=>fs.rmSync(d,{recursive:true,force:true}));return d;}
test('a restarted checkpoint requires review and never blindly replays a pending row',async t=>{
 const d=dir(t),r=create(d);
 r.begin('node');r.begin('python')('completed');
 const id={records:['confidential-data']},a=await r.checkpoint(id);
 a.before(0);a.after(0);a.before(1);
 const fresh=create(d);
 assert.equal(fresh.list()[1].state,'interrupted');
 assert(!fs.readFileSync(path.join(d,'automation-runs-v1.json'),'utf8').includes('confidential-data'));
 await assert.rejects(fresh.checkpoint(id,()=>false));
 const b=await fresh.checkpoint(id,(i,p)=>i===1&&p);
 assert.equal(b.start,2);assert.throws(()=>b.before(1));
 assert.equal((await fresh.checkpoint({records:['changed']})).start,0);
});
test('larger file import is opt-in and bounded separately from the runtime',()=>{
 const csv='roll\n'+Array.from({length:10000},(_,i)=>i).join('\n');
 assert.throws(()=>records(csv,false));assert.equal(records(csv,false,',',true).length,10000);
 assert.throws(()=>records(csv+'\n10001',false,',',true));
});
test('workbook imports inline, numeric and shared values and rejects formulas and hidden rows',async()=>{
 const workbook=(data)=>execFileSync('/usr/bin/python3',['-I','-c',`import io,sys,zipfile
b=io.BytesIO()
with zipfile.ZipFile(b,"w",8) as z:
 z.writestr('xl/workbook.xml','<book xmlns:r="urn:r"><sheets><sheet r:id="a"/></sheets></book>')
 z.writestr('xl/_rels/workbook.xml.rels','<Relations><Rel Id="a" Target="worksheets/sheet1.xml"/></Relations>')
 z.writestr('xl/sharedStrings.xml','<sst><si><t>name</t></si></sst>')
 z.writestr('xl/worksheets/sheet1.xml','<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="inlineStr"><is><t>marks</t></is></c></row>'+sys.argv[1]+'</sheetData></worksheet>')
sys.stdout.buffer.write(b.getvalue())`,data]);
 const row='<row r="2"><c r="B2"><v>90</v></c></row>';
 assert.deepEqual(JSON.parse(await decode(workbook(row))),[{name:'',marks:'90'}]);
 for(const v of [row.replace('<v>','<f>1</f><v>'),row.replace('<row','<row hidden="1"')])await assert.rejects(decode(workbook(v)));
});
const plan=steps=>compile({name:'Test',version:2,origin:'https://example.org',inputs:['records'],steps,limits:{steps:20,ms:5000,iterations:5}});
test('local step inside loop is scoped, returns an object and cannot select external paths',async()=>{
 const step={action:'process',path:'calc.js',value:{from:'row'},as:'out'};
 for(const file of ['/tmp/x.py','../x.py','x.sh'])assert.throws(()=>plan([{...step,path:file}]));
 const p=plan([{action:'forEach',as:'row',value:{from:'records'},count:2,steps:[step,{action:'assert',when:{left:{from:'out',field:'flag'},op:'eq',right:{literal:'pass'}}}]}]);
 p.inputs={records:[{marks:'50'}]};
 const host={check(){},progress(){},async processRows(file,rows){assert.equal(file,'calc.js');assert.equal(rows[0].marks,'50');return [{flag:'pass'}];}};
 const tab={id:1,refs:{document:'one'}};
 assert.equal((await execute(p,tab,new AbortController().signal,host)).status,'completed');
 await assert.rejects(execute(p,tab,new AbortController().signal,{...host,processRows:null}));
});
test('named profiles reject links and traversal and isolate session paths',t=>{
 const profiles=require('../src/main/local/management.cjs').profiles;
 const base=dir(t);
 assert.equal(profiles(base).directory(),null);
 assert.throws(()=>profiles(base,'../other'));
 const first=profiles(base,'demo').directory(),second=profiles(base,'research').directory();
 assert.notEqual(first,second);
 fs.symlinkSync(first,path.join(base,'BowlProfiles','link'));
 assert.throws(()=>profiles(base,'link').directory());
 assert.deepEqual(profiles(base,'demo').list().filter(p=>p.selected),[{name:'demo',selected:true}]);
});
test('CLI refuses private and changed targets and arbitrary commands',async()=>{
 const {manage}=require('../src/main/local/management.cjs');
 const tab={id:1,refs:{document:1}},target={id:2,private:true,refs:{document:2}};
 const tabs=new Map([[1,tab],[2,target]]);
 let reviews=0;
 const action=manage({tabs,current:()=>tab,executor:{jobs:new Map(),recoveries:new Map()},runs:{list:()=>[]},local:{terminalCount:()=>0},dialog:{async showMessageBox(){reviews++;target.refs.document++;return {response:1};}},isClosing:()=>false});
 const req={command:'tabs close',id:2,signal:new AbortController().signal,send:assert.fail};
 await assert.rejects(action(req));assert.equal(reviews,0);
 target.private=false;await assert.rejects(action(req));assert.equal(reviews,1);
 const {parse}=require('../src/main/local/launch.cjs');
 assert.throws(()=>parse('--bowl-request='+Buffer.from(JSON.stringify({command:'shell',reply:'/tmp/bowl-result-123456/reply'})).toString('base64url')));
});
test('reviewed batches bind the exact value and node and expire on revocation',async()=>{
 const {review}=require('../src/main/permissions/batch.cjs');
 const {createAuthorization}=require('../src/main/permissions/authorization.cjs');
 const target={visible:true,enabled:true,frameDepth:0,frameId:'top',frameDocument:'doc'};
 const fields=[{...target,backendNodeId:1,tag:'input',inputType:'text',type:'textbox',name:'Roster number'},{...target,backendNodeId:2,tag:'button',type:'button',name:'Register from roster'}];
 const tab={id:1,isInteractive:()=>true,view:{webContents:{getURL:()=>'http://127.0.0.1:8766/'}},refs:{document:'doc',resolve:i=>fields[i]}};
 let answer=1,now=0;
 const auth=createAuthorization({now:()=>now,isActive:()=>true,getWindow:()=>null,dialog:{async showMessageBox(_,options){assert.match(options.detail,/101/);return {response:answer};}}});
 const flow=require('../examples/registration/verified-batch.json');
 const loop=compile(flow).workflow.steps[0];
 const start=()=>review(tab,loop,[{roll_number:'101'}],0,new AbortController().signal,auth.authorizeBatch,async(_,q)=>fields.filter(f=>f.name===q.name));
 const op={name:'fill',args:[0,'101']};
 let dispatch=await start();
 assert.throws(()=>dispatch({name:'fill',args:[0,'102']}));
 dispatch=await start();auth.revoke(tab);assert.throws(()=>dispatch(op));
 dispatch=await start();now=60001;assert.throws(()=>dispatch(op));
 dispatch=await start();fields[0].backendNodeId++;assert.throws(()=>dispatch(op));
 dispatch=await start();dispatch(op);dispatch({name:'click',args:[1]});assert.throws(()=>dispatch(op));
 answer=0;await assert.rejects(start());
 fields[0].sensitive=true;await assert.rejects(start());
 assert.throws(()=>compile({...flow,steps:[{...loop,count:20}]}));
});

test('large runs require strict mapped receipts and save a restart-safe cursor',async t=>{
 const flow=structuredClone(require('../examples/registration/hundred.json'));
 const spec=compile(flow),loop=spec.workflow.steps[0];
 assert.equal(spec.operationCount,801);
 for(const change of [{count:101},{reviewBatch:false},{receiptKey:'unknown'},{checkpoint:false},{receiptKey:undefined}]){
  assert.throws(()=>compile({...flow,steps:[{...loop,...change}]}));
 }
 const dirPath=dir(t),store=create(dirPath),identity={workflow:flow,record:'hidden-example'};
 const journal=await store.checkpoint(identity);
 for(let i=0;i<99;i++){journal.before(i);journal.after(i);}
 journal.before(99);
 const restarted=create(dirPath);
 await assert.rejects(restarted.checkpoint(identity,()=>false));
 const end=await restarted.checkpoint(identity,(n,pending)=>n===99&&pending);
 assert.equal(end.start,100);
 assert.throws(()=>end.before(99));
 assert(!fs.readFileSync(path.join(dirPath,'automation-runs-v1.json'),'utf8').includes('hidden-example'));
});
test('large reviews reject duplicate IDs and stop before writes if any page is denied',async()=>{
 const {review}=require('../src/main/permissions/batch.cjs');
 const {createAuthorization}=require('../src/main/permissions/authorization.cjs');
 const loop=compile(require('../examples/registration/hundred.json')).workflow.steps[0];
 const rows=Array.from({length:100},(_,i)=>({roll_number:'R'+(i+1),score:'75'}));
 const tab={id:1,isInteractive:()=>true,view:{webContents:{getURL:()=>'http://127.0.0.1:8766/'}},refs:{document:'doc'}};
 let prompts=0;
 const auth=createAuthorization({isActive:()=>true,getWindow:()=>null,dialog:{async showMessageBox(){return {response:++prompts===3?0:1};}}});
 const start=()=>review(tab,loop,rows,0,new AbortController().signal,auth.authorizeBatch,async(_,q)=>{
  const button=q.name.startsWith('Register');
  return [{name:q.name,tag:button?'button':'input',inputType:'text',type:button?'button':'textbox',visible:true,enabled:true,frameDepth:0,frameId:'top',frameDocument:'doc',backendNodeId:1}];
 });
 await assert.rejects(start());assert.equal(prompts,3);
 rows[1].roll_number=rows[0].roll_number;
 await assert.rejects(start());assert.equal(prompts,3);
});
test('mixed batches map only reviewed choices and require literal checkbox states',()=>{
 const {recordSteps,receiptText}=require('../src/core/program.cjs');
 const input=require('../examples/registration/enrol.json');
 const loop=compile(input).workflow.steps[0];
 const row={student:'S3',subject:'Arts',bus:'false',slot:'Afternoon'};
 const steps=recordSteps(loop,row);
 assert.equal(steps[2].action,'uncheck');assert.equal(steps[3].target.name,'Afternoon');
 assert.equal(recordSteps(loop,{...row,bus:'true'})[2].action,'check');
 for(const patch of [{slot:'Enrol'},{bus:'maybe'},{slot:'anything'}])assert.throws(()=>recordSteps(loop,{...row,...patch}));
 assert.equal(receiptText('Accepted {id}',row.student),'Accepted S3');
 assert.equal(receiptText('Accepted',row.student),'Accepted [S3]');
 const unsafe=structuredClone(input);unsafe.steps[0].steps[5].when.value='{id} {id}';
 assert.throws(()=>compile(unsafe));
});
test('report survives an interruption without storing field data or claiming an uncertain receipt',async t=>{
 const root=dir(t),store=create(root),finish=store.begin('workflow');
 const identity={id:'demo',inputs:{records:[{id:'PRIVATE_ROW'},{id:'PRIVATE_ROW2'}]}};
 const first=await store.checkpoint(identity,null,finish.track);
 first.before(0);first.after(0);first.before(1);
 const again=create(root),r=again.list()[0];
 assert.deepEqual(r.batch,{total:2,start:0,confirmed:1,pending:true});assert.equal(r.state,'interrupted');
 assert(!fs.readFileSync(path.join(root,'automation-runs-v1.json'),'utf8').includes('PRIVATE_ROW'));
 const done=again.begin('workflow');
 await again.checkpoint(identity,()=>true,done.track);done('completed');
 assert.deepEqual(create(root).list()[0].batch,{total:2,start:2,confirmed:2,pending:false});
});
test('generated receipts require a stable unique code and a same-document path',()=>{
 const {verifyReceipt}=require('../src/core/locators.cjs');
 const scope={submitted:false};
 assert.equal(verifyReceipt(scope,'Ticket A','C1'),true);
 assert.equal(scope.codes,undefined);
 scope.submitted=true;
 for(let i=0;i<2;i++)assert.equal(verifyReceipt(scope,'Ticket A','C1'),true);
 assert.throws(()=>verifyReceipt(scope,'Ticket A','C2'),/changed/);
 assert.throws(()=>verifyReceipt(scope,'Ticket B','C1'),/Duplicate/);
 const plan=structuredClone(require('../examples/registration/enrol.json')),loop=plan.steps[0];
 const when=loop.steps.at(-1).when;
 when.value='Ticket {id} code {receipt}';
 loop.confirmationPath='/confirmed';
 compile(plan);
 for(const path of ['//external','/../confirmed','https://example.org','/x?y']){
  loop.confirmationPath=path;assert.throws(()=>compile(plan));
 }
 for(const value of ['Ticket {receipt}','{id} {receipt} {receipt}','{id} {unknown}']){
  loop.confirmationPath='/confirmed';when.value=value;assert.throws(()=>compile(plan));
 }
});
test('20-field form import and review preserve hard write bounds',async()=>{
 const keys=Array.from({length:20},(_,i)=>'field'+i);
 const data=records(keys.join(',')+'\n'+keys.join(','),false,',',true);
 assert.equal(Object.keys(data[0]).length,20);
 const plan=structuredClone(require('../examples/registration/enrol.json')),loop=plan.steps[0];
 loop.count=28;loop.receiptKey=keys[0];
 loop.steps=[...keys.map(name=>({action:'fill',target:{name},value:{from:'row',field:name}})),...loop.steps.slice(-2)];
 compile(plan);
 loop.count=29;assert.throws(()=>compile(plan));
 loop.count=1;loop.steps.unshift({action:'fill',target:{name:'extra'},value:{from:'row',field:'extra'}});
 assert.throws(()=>compile(plan));loop.steps.shift();
 loop.mapDocuments=true;assert.throws(()=>compile(plan));loop.attachmentId='document';compile(plan);
 loop.receiptElement='invalid > *';assert.throws(()=>compile(plan));
 const {createAuthorization}=require('../src/main/permissions/authorization.cjs');
 const tab={id:1,isInteractive:()=>true,refs:{document:'A'},view:{webContents:{getURL:()=>plan.origin}}};
 let prompts=0;
 const auth=createAuthorization({isActive:()=>true,getWindow:()=>null,dialog:{async showMessageBox(){prompts++;return {response:1};}}});
 const ops=[...keys.map(name=>({verb:'fill',name,value:'value'})),{verb:'click',name:'Send'}];
 const valid=await auth.authorizeBatch(tab,ops,new AbortController().signal,21);
 assert.equal(prompts,5);assert(valid());tab.refs.document='B';assert(!valid());
});
test('select uploads by exact record ID independent of file chooser order',async t=>{
 const {chooseMapped}=require('../src/main/automation/documents.cjs'),d=dir(t);
 const paths=['B.txt','A.txt'].map(n=>path.join(d,n));
 paths.forEach(p=>fs.writeFileSync(p,'test'));
 let approved=true;
 const pick=ids=>chooseMapped({showOpenDialog:async()=>({filePaths:paths}),showMessageBox:async()=>({response:Number(approved)})},null,'https://example.org','file',ids,new AbortController().signal);
 assert.equal((await pick(['A','B'])).get('A').file,paths[1]);
 await assert.rejects(pick(['A','C']));approved=false;await assert.rejects(pick(['A','B']));
});
test('queue persists jobs, cancels and never launches changed files',t=>{
 const home=dir(t),file=path.join(home,'script.py');fs.writeFileSync(file,'pass');
 const call=(...args)=>execFileSync(process.execPath,[path.resolve(__dirname,'../bin/bowl'),'queue',...args],{env:{...process.env,HOME:home},encoding:'utf8'});
 const add=()=>JSON.parse(call('add',new Date(Date.now()+60000).toISOString(),file));
 const first=add();call('cancel',first.id);assert.match(call('report'),/cancelled/);
 const second=add();fs.writeFileSync(file,'raise Exception()');
 const p=path.join(home,'.bowl-jobs-default',second.id+'.pending'),job=JSON.parse(fs.readFileSync(p));
 fs.writeFileSync(p,JSON.stringify({...job,at:Date.now()}));
 assert.throws(()=>call('work'));
 assert.match(call('list'),/changed/);
 assert.equal(call('work'),'');
});
test('POST receipt checks require one completed request from this frame after dispatch',()=>{
 const {confirmedPost}=require('../src/core/locators.cjs');
 const origin='https://example.org',frame={frameId:'top',loaderId:'doc'};
 const row={...frame,id:3,origin,documentOrigin:origin,type:'Fetch',method:'POST',state:'pending'};
 const rows=[{...row,id:1},{...row,frameId:'other'},row];
 const scope={origin,postStatus:201,responseStart:2,responseRows:rows};
 const test=()=>confirmedPost({mode:'capturing',rows},scope,frame);
 assert.equal(test(),false);
 row.state='finished';row.status=400;assert.throws(test,/failed/);
 row.status=201;assert(test());rows.push({...row,id:4});assert.throws(test,/Ambiguous/);
 assert.throws(()=>confirmedPost({mode:'capturing',rows:[]},scope,frame),/unavailable/);
 const plan=structuredClone(require('../examples/registration/enrol.json'));
 plan.steps[0].postStatus=201;assert(compile(plan).capabilities.includes('data.read'));
 plan.steps[0].postStatus=500;assert.throws(()=>compile(plan));
});
test('record checkpoints retain completed and unresolved cursors beyond 100 jobs',async t=>{
 const d=dir(t),r=create(d),id=i=>({id:String(i),inputs:{records:[{name:'secret-sample'}]}});
 for(let i=0;i<125;i++){
  const x=await r.checkpoint(id(i));x.before(0);if(i!==1)x.after(0);
 }
 const fresh=create(d);
 assert.equal((await fresh.checkpoint(id(0),()=>true)).start,1);
 await assert.rejects(fresh.checkpoint(id(1),()=>false));
 const again=await fresh.checkpoint(id(1),(n,p)=>p&&n===0?'retry':false);
 assert.equal(again.start,0);
 again.before(0);again.after(0);
 assert.equal((await create(d).checkpoint(id(1),()=>true)).start,1);
 for(const name of fs.readdirSync(path.join(d,'workflow-checkpoints')))
  assert(!fs.readFileSync(path.join(d,'workflow-checkpoints',name),'utf8').includes('secret-sample'));
});
test('correct only remaining records while preserving the confirmed prefix',async t=>{
 const d=dir(t),identity={id:'reviewed',workflow:require('../examples/registration/enrol.json'),inputs:{records:[{student:'A',grade:'1'},{student:'B',grade:'2'}]}};
 const first=await create(d).checkpoint(identity);
 first.before(0);first.after(0);first.before(1);
 identity.inputs.records[1].grade='corrected';
 const second=await create(d).checkpoint(identity,(n,p)=>n===1&&p?'retry':false);
 assert.equal(second.start,1);assert.throws(()=>second.before(0));
 await assert.rejects(create(d).checkpoint(identity,()=>false));
 second.before(1);second.after(1);
 assert.equal((await create(d).checkpoint(identity,()=>true)).start,2);
 identity.inputs.records[0].grade='changed';
 await assert.rejects(create(d).checkpoint(identity,()=>true),/Restore/);
});
test('scheduled scripts require unchanged snapshots, respect cancellation and never replay',async()=>{
 let now=10,current='first',launched=0,tick;
 const scheduler=require('../src/main/local/schedule.cjs').createSchedule({snapshot:()=>current,now:()=>now,set:fn=>{tick=fn;},clear(){},launch:async()=>{launched++;return true;}});
 const add=()=>scheduler.add({path:'main.py',at:now+10,active:true});
 add();current='changed';now+=10;await tick();assert.equal(scheduler.list()[0].status,'changed');
 scheduler.cancel(add());now+=10;await tick();assert.equal(launched,0);
 add();now+=40000;await tick();assert.equal(scheduler.list()[1].status,'missed');
 add();now+=10;await tick();await tick();assert.equal(launched,1);
 scheduler.reset();assert.deepEqual(scheduler.list(),[]);
});
test('dependent select replacements require a fresh one-action decision',async()=>{
 const {review}=require('../src/main/permissions/batch.cjs');
 const tab={refs:{resolve:()=>({...field,backendNodeId:99,enabled:true,supportedActions:['select']})}};
 const field={tag:'select',name:'Region',visible:true,enabled:false,frameDepth:0,frameId:'top',frameDocument:'A',backendNodeId:2};
 const step={dependentOptions:true,reviewBatch:true,checkpoint:true,receiptKey:'id',count:1,steps:[
  {action:'select',target:{name:'Region'},value:{field:'region'}},{action:'click',target:{name:'Send'}}]};
 const consume=await review(tab,step,[{id:'A',region:'West'}],0,new AbortController().signal,async()=>()=>true,async(_,q)=>[q.name==='Region'?field:{...field,name:'Send',tag:'button',type:'button',enabled:true,backendNodeId:3}]);
 const op={name:'select',args:['ref','West']};
 await assert.rejects(consume.reviewReplacement(op,async()=>false));
 await consume.reviewReplacement(op,async(name,value)=>name==='Region'&&value==='West');
 assert(consume(op)());assert.throws(()=>consume(op));
});
test('receipt IDs survive regrouping, edits, unresolved writes and restarts without exposing data',async t=>{
 const d=dir(t),job=(...ids)=>({id:'saved',workflow:require('../examples/registration/enrol.json'),inputs:{records:ids.map(student=>({student}))}});
 const a='CONFIDENTIAL_001',b='CONFIDENTIAL_002',c='CONFIDENTIAL_003';
 await create(d).checkpoint(job(b,a)); // opening a plan claims nothing
 const run=await create(d).checkpoint(job(a,b,c));
 run.before(0);run.after(0);run.before(1);
 for(const j of [job(b,a,c),job(a),job(c,b),{...job(a,b,c),workflow:{...job(a).workflow,name:'Edited'}}]){
  await assert.rejects(create(d).checkpoint(j),{code:'BATCH_OVERLAP'});
 }
 assert.equal((await create(d).checkpoint(job(c))).start,0);
 const folder=path.join(d,'workflow-checkpoints');
 const index=fs.readdirSync(folder).filter(x=>x.startsWith('record-'));
 assert.equal(index.length,2);
 for(const name of index){
  assert.doesNotMatch(name+fs.readFileSync(path.join(folder,name),'utf8'),/CONFIDENTIAL/);
  fs.unlinkSync(path.join(folder,name)); // simulate a pre-index cursor
 }
 const resumed=await create(d).checkpoint(job(a,b,c),async(n,pending)=>{
  assert.equal(n,1);assert.equal(pending,true);return 'retry';
 });
 assert.equal(resumed.start,1);
 await assert.rejects(create(d).checkpoint(job(b)),{code:'BATCH_OVERLAP'});
 resumed.before(1);resumed.after(1);
 await assert.rejects(create(d).checkpoint(job(a)),{code:'BATCH_OVERLAP'});
});
test('receipt field verification rejects silent resets and invalid controls',t=>{
 const {unchanged}=require('../src/main/permissions/batch.cjs');
 const doc={};global.document=doc;t.after(()=>delete global.document);
 const input={isConnected:true,ownerDocument:doc,matches:()=>false,closest:()=>null,localName:'input',type:'text',value:'Sample'};
 assert.ok(unchanged.call(input,'fill','Sample'));
 for(const change of [{value:''},{validity:{valid:false}},{isConnected:false},{ownerDocument:{}},{type:'password'},{matches:()=>true}]){
  assert.equal(unchanged.call({...input,...change},'fill','Sample'),false);
 }
 const select={...input,localName:'select',selectedOptions:[{label:'Arts',matches:()=>false}]};
 assert.ok(unchanged.call(select,'select','Arts'));
 assert.equal(unchanged.call(select,'select','Science'),false);
 for(const type of ['radio','checkbox']){
  const row={...input,type,checked:true};
  assert.equal(unchanged.call({...row,value:'changed'},'check',null,type==='radio','Sample'),false);
  assert.equal(unchanged.call({...row,value:'changed',checked:false},'uncheck',null,false,'Sample'),false);
  assert.ok(unchanged.call(row,'check',null,type==='radio','Sample'));
  assert.equal(unchanged.call({...row,checked:false},'check',null,type==='radio','Sample'),false);
 }
});
test('a changed pending row cannot be skipped, a new attempt replaces its digest',async t=>{
 const d=dir(t),job=subject=>({id:'saved',workflow:require('../examples/registration/enrol.json'),inputs:{records:[{student:'A',subject}]}});
 (await create(d).checkpoint(job('Science'))).before(0);
 await assert.rejects(create(d).checkpoint(job('Arts'),(n,p,changed)=>{assert.ok(changed);return true;}),{code:'PENDING_CHANGED'});
 const retry=await create(d).checkpoint(job('Arts'),()=> 'retry');
 retry.before(0);
 await assert.rejects(create(d).checkpoint(job('Science'),()=>true),{code:'PENDING_CHANGED'});
 assert.equal((await create(d).checkpoint(job('Arts'),()=>true)).start,1);
 const copy=job('Science');copy.id='copy';copy.workflow={...copy.workflow,name:'Another name'};
 await assert.rejects(create(d).checkpoint(copy),{code:'BATCH_OVERLAP'});
});
test('an unchanged dropdown label cannot conceal a changed value or a duplicate',async t=>{
 const e=require('../src/core/elements.cjs'),{verifyFields,optionValue,invalidControl}=require('../src/main/permissions/batch.cjs');
 const opt={label:'Arts',value:'ART',matches:()=>false};
 const select={isConnected:true,options:[opt]};
 const row={tag:'select',inputType:'',connected:true,enabled:true,visible:true};
 t.mock.method(e,'withNode',async(a,b,c,d,fn)=>fn(1));
 t.mock.method(e,'call',async(a,b,c,d,fn)=>fn===e.inspect?row:fn===invalidControl.toString()?false:fn===optionValue.toString()?optionValue.call(select,'Arts'):true);
 const verify=()=>verifyFields({refs:{document:'d'}},new AbortController().signal,[{row,verb:'select',value:'Arts',option:'ART'}],()=>true);
 await verify();opt.value='SCI';
 await assert.rejects(verify(),{code:'FIELD_CHANGED'});
 opt.value='ART';select.options.push({...opt});
 await assert.rejects(verify(),{code:'FIELD_CHANGED'});
});
test('streamed CSV and JSONL windows preserve Unicode and reject later schema changes',async()=>{
 const {readWindow}=require('../src/renderer/workflows/dataset.ts');
 const file=new Blob(['id,label\r\n',Array.from({length:12001},(_,i)=>i+',"मराठी, '+('x'.repeat(180))+'"').join('\r\n')]);
 let cursor;
 do{
  const {rows,next}=await readWindow(file,'source.csv',',',cursor);
  assert.equal(rows[0].id,String(cursor?.count||0));
  assert.equal(rows.at(-1).id,String(next.count-1));
  assert.ok(rows.length<=1000);cursor=next;
 }while(cursor.byte<file.size);
 assert.equal(cursor.count,12001);
 const json=new Blob(['{"id":"1"}\n'.repeat(1000),'{"other":"1"}']);
 const first=await readWindow(json,'source.jsonl',',');
 await assert.rejects(readWindow(json,'source.jsonl',',',first.next),/columns/);
});
test('split reports separate pending from unstarted and clean up cancelled output',t=>{
 const {splitReport}=require('../src/main/local/reports.cjs');
 const d=dir(t),run={id:'sample',state:'interrupted',batch:{start:1,confirmed:2,pending:true,total:4}};
 let checks=0;
 assert.throws(()=>splitReport(run,d,()=>{if(++checks===4)throw Error('revoked');}),/revoked/);
 assert.deepEqual(fs.readdirSync(d),[]);
 const out=splitReport(run,d,()=>{});
 for(const [i,key] of ['previous','confirmed','unresolved','unstarted'].entries()){
  assert.equal(fs.readFileSync(path.join(d,out,key+'.csv'),'utf8'),'run,row,outcome\nsample,'+(i+1)+','+key+'\n');
 }
});
test('one destination produces separate confirmed, failed and unresolved JSON reports',t=>{
 const d=dir(t),groups={confirmed:[{id:"1"}],failed:[{id:"2"}],unresolved:[]};
 const name=require('../src/main/local/reports.cjs').splitDecisions(groups,d,()=>{});
 for(const [key,rows] of Object.entries(groups)){
  const file=path.join(d,name,key+'.json');
  assert.equal(fs.statSync(file).mode&0o077,0);
  assert.deepEqual(JSON.parse(fs.readFileSync(file)),rows);
 }
});
test('recovery ignores column order and declined reviews cannot claim a second path',async t=>{
 const root=dir(t),db=create(root);
 const job=(id,row)=>({id,workflow:require('../examples/registration/enrol.json'),inputs:{records:[row]}});
 const a=job('original',{student:'A',subject:'Science'}),b=job('original',{subject:'Science',student:'A'});
 const run=await db.checkpoint(a,null,null,'/one');run.before(0);
 const resumed=await db.checkpoint(b,(n,p,changed)=>{assert.equal(changed,false);return true;},null,'/one');
 assert.equal(resumed.start,1);
 const files=()=>fs.readdirSync(path.join(root,'workflow-checkpoints')).sort(),before=files();
 await assert.rejects(db.checkpoint(a,()=>false,null,'/two'),/declined/);
 assert.deepEqual(files(),before);
 assert.equal((await db.checkpoint({...a,id:'different'},null,null,'/two')).start,0);
 assert.equal((await db.checkpoint(a,()=>true,null,'/one')).start,1);
});
test('whole-file indexing filters after rejecting all duplicates, sorts across windows and preserves last record',async()=>{
 const {indexFile,indexedRows}=require('../src/renderer/workflows/dataset.ts');
 const signal=new AbortController().signal;
 for(const ext of ['csv','jsonl']){
  const source=Array.from({length:2005},(_,i)=>({id:'P'+i,category:i===1001?'hide':'show'}));
  source[1001].id='p0';
  const file=new Blob([ext==='csv'?'id,category\r\n'+source.map(r=>r.id+','+r.category).join('\r\n'):source.map(r=>JSON.stringify(r)).join('\n')]);
  const plan={unique:'id',sort:'id',descending:true,search:'Show'};
  const result=await indexFile(file,ext,',',plan,signal);
  assert.equal(result.excluded,2);assert.equal(result.count,2003);
  const rows=[];
  for(let i=0;i<result.count;i+=1000)rows.push(...await indexedRows(file,ext,',',result,i));
  assert.deepEqual(rows,source.filter((_,i)=>i!==0&&i!==1001).reverse());
  await assert.rejects(indexFile(file,ext,',',plan,AbortSignal.abort()),{name:'AbortError'});
 }
});
test('website rejection requires an exact record identifier and a distinct success pattern',()=>{
 const plan=structuredClone(require('../examples/registration/enrol.json'));
 const loop=plan.steps[0];
 loop.rejectionText='Rejected {id}';assert(compile(plan).review.some(line=>line.includes('Rejected {id}')));
 for(const text of ['Rejected','{id}','Rejected {id} {id}','Accepted {id}','No {id}\n','{receipt}']){
  loop.rejectionText=text;assert.throws(()=>compile(plan));
 }
});
test('disk indexing partitions rows without leaving a database or publishing partial input',async t=>{
 const {partition}=require('../src/main/local/large-records.cjs');
 const root=dir(t),input=path.join(root,'large.csv');
 fs.writeFileSync(input,'id,text\n'+Array.from({length:10003},(_,i)=>'P'+i+',मराठी\n').join('')+'p0,other');
 const opts={sort:'id',unique:'id',search:'मराठी',descending:true,delimiter:','};
 const go=(signal=new AbortController().signal)=>partition(input,root,opts,()=>{},signal);
 const result=await go(),folder=path.join(root,result.folder);
 assert.deepEqual([result.total,result.excluded,result.kept,result.parts],[10004,2,10002,2]);
 const files=fs.readdirSync(folder).sort();assert.equal(files.length,2);
 const rows=files.flatMap(f=>fs.readFileSync(path.join(folder,f),'utf8').trim().split('\n').map(JSON.parse));
 assert.equal(rows[0].id,'P10002');assert.equal(rows.at(-1).id,'P1');
 const before=fs.readdirSync(root).sort();
 fs.appendFileSync(input,'\ninvalid-column-count');
 await assert.rejects(go());assert.deepEqual(fs.readdirSync(root).sort(),before);
 const c=new AbortController(),task=go(c.signal);c.abort();await assert.rejects(task);
 assert.deepEqual(fs.readdirSync(root).sort(),before);
});
test('custom validity, ARIA and rejected POST signals require no message template',()=>{
 const {invalidControl}=require('../src/main/permissions/batch.cjs'),{confirmedPost}=require('../src/core/locators.cjs');
 const old=global.document;global.document={};
 try{
  const field={isConnected:true,ownerDocument:document,getAttribute:()=>null,validity:{valueMissing:true}};
  assert.equal(invalidControl.call(field),false);
  assert.equal(invalidControl.call({...field,getAttribute:()=> 'true'}),true);
  assert.equal(invalidControl.call({...field,validity:{customError:true}}),true);
 }finally{if(old===undefined)delete global.document;else global.document=old;}
 const frame={loaderId:'d',frameId:'frame'},origin='https://example.com';
 const rows=[{...frame,id:1,origin,documentOrigin:origin,state:'finished',method:'POST',type:'Fetch',status:422}];
 assert.throws(()=>confirmedPost({rows,mode:'capturing'},{responseRows:rows,responseStart:1,origin,postStatus:200},frame),{code:'POST_REJECTED'});
});

test('queue rejects dates normalized into a different day and ambiguous time zones',t=>{
 const home=dir(t),file=path.join(home,'script.py');fs.writeFileSync(file,'pass');
 const call=(when,...data)=>execFileSync(process.execPath,[path.resolve(__dirname,'../bin/bowl'),'queue','add',when,file,...data],{env:{...process.env,HOME:home},stdio:'pipe'});
 for(const when of ['2099-02-30T10:00:00Z','2099-01-01T10:00'])assert.throws(()=>call(when),/ISO timestamp/);
 assert.throws(()=>call('2099-01-01T10:00:00Z',file,file),/Duplicate input/);
});

test('persistent jobs accept 100 distinct inputs and reject oversized launch specs before enqueue',t=>{
 const home=dir(t),file=path.join(home,'script.py');fs.writeFileSync(file,'pass');
 const inputs=Array.from({length:101},(_,i)=>{const f=path.join(home,i+'.txt');fs.writeFileSync(f,'data');return f;});
 const call=(...files)=>execFileSync(process.execPath,[path.resolve(__dirname,'../bin/bowl'),'queue','add','2099-01-01T10:00:00Z',file,...files],{env:{...process.env,HOME:home},stdio:'pipe'});
 assert.match(String(call(...inputs.slice(0,100))),/pending/);
 assert.throws(()=>call(...inputs),/100 data files/);
 const long=inputs.slice(0,100).map(f=>{const n=f+'x'.repeat(160);fs.renameSync(f,n);return n;});
 assert.throws(()=>call(...long),/16000 bytes/);
 assert.equal(fs.readdirSync(path.join(home,'.bowl-jobs-default')).length,1);
});
