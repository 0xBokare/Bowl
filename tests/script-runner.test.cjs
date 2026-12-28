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
