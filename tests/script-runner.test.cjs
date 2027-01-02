'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createRunner,request}=require('../src/main/local/script-runner.cjs');
const {terminalAction,projectAction}=require('../src/main/local/ipc.cjs');
const temp=t=>{const root=fs.mkdtempSync(path.join(os.tmpdir(),'bowl project '));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));return root;};
test('route exact active file launches, never inline commands',()=>{
 for(const file of ['student records.py','test.js','test.mjs','test.cjs'])
  assert.equal(request(['-a','-s',file],'/project').script,'/project/'+file);
 assert.equal(request([], '/project'),null);
 for(const args of [['-a'],['-s','arbitrary.py'],['-a','-s','file.sh'],['-a','-s','test.py','other'],['-a','-s','a\n.js']])assert.throws(()=>request(args,'/project'));
});
test('no input, shell or interactive sessions in output IPC',()=>{
 for(const action of ['input','create','restart','view','split','resize'])assert.equal(terminalAction.safeParse({action}).success,false);
 const id=require('node:crypto').randomUUID();
 for(const profile of ['bash','zsh','fish','default']){
  for(const action of ['terminal','run'])assert.equal(projectAction.safeParse({action,id,profile,path:'task.sh'}).success,false);
 }
 assert(projectAction.safeParse({action:'run',id,path:'task.py',profile:'python',active:true}).success);
});
async function finished(r){
 for(let n=0;n<250&&r.count();n++)await new Promise(resolve=>setTimeout(resolve,40));
 assert(!r.count());
 return r.state();
}
test('read a CSV and calculate using a real Node process without a shell',async t=>{
 const root=temp(t),file=path.join(root,'marks $(false).cjs');
 fs.writeFileSync(path.join(root,'data.csv'),'85,90,78');
 fs.writeFileSync(file,"console.log(require('fs').readFileSync('data.csv','utf8').split(',').map(Number).reduce((a,b)=>a+b,0))");
 const r=createRunner(()=>{});
 r.start(process.execPath,file,root);
 assert.throws(()=>r.start(process.execPath,file,root));
 assert.equal((await finished(r)).output,'253\n');
 r.clear();assert.equal(r.state().output,'');
});
test('one-use payload travels only on fd 3, separate from output and arguments',async t=>{
 const root=temp(t),file=path.join(root,'read.cjs');
 fs.writeFileSync(file,"const p=JSON.parse(require('fs').readFileSync(3)); if(JSON.stringify([process.argv,process.env]).includes(p.code))throw Error();console.log(p.instance)");
 const r=createRunner(()=>{});
 r.start(process.execPath,file,root,{code:'demo-only-code',instance:'ok'});
 assert.equal((await finished(r)).output,'ok\n');
});
test('bounded output, exit status, stop and reuse',async t=>{
 const root=temp(t),file=path.join(root,'long.js'),r=createRunner(()=>{});
 fs.writeFileSync(file,"setInterval(()=>{},999)");
 r.start(process.execPath,file,root);await r.closeAll();
 assert.equal(r.state().status,'Stopped');
 fs.writeFileSync(file,"console.error('x'.repeat(80000));process.exitCode=9");
 r.start(process.execPath,file,root);
 assert.equal((await finished(r)).status,'Exit 9');
 assert.equal(r.state().output.length,65536);
});
test('binary data paths stay independent from UTF-8 editing and detect replacements',t=>{
 const root=temp(t),project=require('../src/main/local/project.cjs').createProject();
 const id=project.open(root).root.id;
 t.after(()=>project.close());
 const name='grade sheet 📝.bin',file=path.join(root,name);
 fs.writeFileSync(file,Buffer.from([0,255,13]));
 assert.throws(()=>project.attachment(id,name));
 project.trust(id,true);
 assert.throws(()=>project.read(id,name));
 const first=project.attachment(id,name);
 assert.equal(first.path,file);
 fs.writeFileSync(file,Buffer.from([0,254,13]));
 assert.notEqual(first.revision,project.attachment(id,name).revision);
 fs.truncateSync(file,8*1024*1024);
 const large=project.attachment(id,name);
 fs.truncateSync(file,9*1024*1024);
 assert.notEqual(large.revision,project.attachment(id,name).revision);
 fs.symlinkSync(file,path.join(root,'alias'));
 for(const bad of ['../file',root,'alias',''])assert.throws(()=>project.attachment(id,bad));
 fs.linkSync(file,path.join(root,'copy'));
 assert.throws(()=>project.attachment(id,name));
});
test('multi-input launches bound both GUI and CLI and preserve single paths',()=>{
 const id=require('node:crypto').randomUUID();
 const gui=data=>projectAction.parse({action:'run',id,path:'report.py',profile:'python',data});
 const cli=data=>require('../src/main/local/launch.cjs').parse('--bowl-request='+Buffer.from(JSON.stringify({
  script:'/project/report.py',args:[],reply:'/tmp/bowl-result-a3Dk32/reply',timeout:5000,data
 })).toString('base64url'));
 for(const data of ['x.pdf',['x.pdf','y.db']]){
  assert.deepEqual(gui(data).data,data);
  const paths=[].concat(data).map(p=>'/project/'+p);
  assert.deepEqual(cli(paths).data,paths);
  assert.equal(cli(paths[0]).data,paths[0]);
 }
 for(const data of [[],[''],Array(17).fill('/project/file'),[5]]){
  assert.throws(()=>cli(data));assert.throws(()=>gui(data));
 }
});

test('distinct inputs scale to 100 within the serialized path budget',()=>{
 const id=require('node:crypto').randomUUID();
 const validate=data=>projectAction.safeParse({action:'run',id,path:'report.py',profile:'python',data}).success;
 const files=Array.from({length:100},(_,i)=>i+'.txt');
 assert(validate(files));
 assert(!validate([...files,'extra.txt']));
 assert(!validate(['x','x']));
 assert(!validate(files.map(x=>'a'.repeat(170)+x)));
});

test('schedule drafts survive reopening without storing grants or rearming a run',t=>{
 const root=temp(t),p=require('../src/main/local/project.cjs').createProject();
 t.after(()=>p.close());
 const {draft}=require('../src/main/local/schedule-draft.cjs');
 fs.writeFileSync(path.join(root,'main.py'),'pass');
 fs.writeFileSync(path.join(root,'sample.txt'),'private data');
 const req={action:'schedule-draft',name:'run',path:'main.py',id:p.open(root).root.id};
 const save={at:Date.now()+60000,seconds:300,files:['sample.txt']};
 assert.throws(()=>draft(p,{...req,save}));
 p.trust(req.id,true);
 assert.throws(()=>draft(p,{...req,save:{...save,args:['token']}}));
 assert.throws(()=>draft(p,{...req,save,name:'../hidden'}));
 draft(p,{...req,save});
 assert.throws(()=>draft(p,{...req,save}));
 assert(!fs.readFileSync(path.join(root,'run.schedule.json'),'utf8').includes('private data'));
 p.close();req.id=p.open(root).root.id;
 assert.throws(()=>draft(p,req));
 p.trust(req.id,true);
 assert.deepEqual(draft(p,req),{at:save.at,seconds:300,files:[{file:'sample.txt',size:12}]});
 fs.writeFileSync(path.join(root,'sample.txt'),'changed');
 assert.throws(()=>draft(p,req),/changed/);
 fs.writeFileSync(path.join(root,'main.py'),'print(2)');
 assert.throws(()=>draft(p,req),/original/);
});
