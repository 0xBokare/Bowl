const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createRunner}=require('../src/main/local/script-runner.cjs');
for(const [exe,ext,source] of [
 ['/usr/bin/python3','py','def add(x):\n    y=x+1\n    return y\nprivate="SENTINEL"\nanswer=add(41)\nprint(answer)'],
 [process.execPath,'mjs','function add(x){\n const y=x+1;\n return y;}\nconst hidden="SENTINEL";\nconst answer=add(41);\nconsole.log(answer);']
])test('entry breakpoints and step into, over, out: '+ext,async t=>{
 const cwd=fs.mkdtempSync(path.join(os.tmpdir(),'bowl-steps-')),file=path.join(cwd,'main.'+ext);
 const runner=createRunner(()=>{});
 t.after(async()=>{await runner.closeAll();fs.rmSync(cwd,{recursive:true,force:true});});
 fs.writeFileSync(file,source);
 const exit=new Promise(resolve=>runner.start(exe,file,cwd,null,{lines:[5],timeout:15000,send:resolve}));
 async function paused(line){
  for(let i=0;i<300&&runner.state().status==='Running';i++)await new Promise(r=>setTimeout(r,20));
  const s=runner.state();
  assert.equal(s.status,'Paused',s.output.slice(-550));
  assert.equal(s.debug,true);assert.doesNotMatch(s.output,/SENTINEL/);
  assert.match(s.output.split('Entry · line ').at(-1),new RegExp('^'+line+' '));
 }
 await paused(5);runner.resume('into');await paused(2);runner.resume('over');await paused(3);
 runner.resume('out');await paused(6);runner.resume();
 assert.equal(await exit,0);assert.match(runner.state().output,/42/);
});
