const test=require('node:test'),assert=require('node:assert/strict'),{spawnSync,execFile}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),http=require('node:http');
const {fieldCode}=require('../src/renderer/project/snippets.ts');
const {control}=require('../src/core/field-script.cjs');
const {projectAction}=require('../src/main/local/ipc.cjs');
const origin='http://127.0.0.1:8768';
test('project-only controls never expand quick-script actions or expose restricted fields',()=>{
 const button={tag:'button',visible:true,enabled:true,name:'Save pet',frameDepth:0,backendNodeId:1,supportedActions:['click']};
 assert.deepEqual(control(button),[]);assert.deepEqual(control(button,true),['click']);
 for(const diff of [{frameDepth:1},{sensitive:true},{nameTruncated:true},{visible:false},{readOnly:true}])assert.deepEqual(control({...button,...diff},true),[]);
});
test('field and row names cannot become code in starter programs',()=>{
 const name='a"); throw 1 // ${alert(1)} \u0060 #';
 for(const python of [true,false]){
  const code=fieldCode({name,action:'fill'},python,origin,true,'');
  const result=python?spawnSync('python3',['-c','import ast,sys;ast.parse(sys.stdin.read())'],{input:code}):spawnSync(process.execPath,['--check'],{input:code});
  assert.equal(result.status,0,String(result.stderr));
  assert.match(fieldCode({name:'Age',action:'fill'},python,origin,false,'age'),/fill\(row\["age"\]\)/);
  assert.throws(()=>fieldCode({name:'x',action:'run'},python,origin,true,''));
 }
});
test('long local execution never extends active-tab authority',()=>{
 const req={action:'run',id:require('node:crypto').randomUUID(),profile:'node',path:'main.mjs',timeout:10800000};
 assert(projectAction.safeParse(req).success);
 assert(!projectAction.safeParse({...req,timeout:req.timeout+1}).success);
 assert(!projectAction.safeParse({...req,active:true}).success);
 assert(projectAction.safeParse({...req,active:true,timeout:7800000}).success);
 assert(!projectAction.safeParse({...req,active:true,timeout:7800001}).success);
});
test('calendar age observes birthdays and rejects future dates',()=>{
 const result=spawnSync('python3',['-B','-c',`from helpers import age
from datetime import date
assert age('2020-08-03', date(2026,8,2))==5
assert age('2020-08-03', date(2026,8,3))==6
try: age('2027-08-03', date(2026,8,3))
except ValueError: pass
else: raise AssertionError()`],{cwd:path.resolve(__dirname,'../examples/project/pets')});
 assert.equal(result.status,0,String(result.stderr));
});
test('100 Markdown files preview offline, send to a synthetic API and stop on uncertain receipt',async t=>{
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),'articles-'));
 t.after(()=>fs.rmSync(folder,{recursive:true,force:true}));
 const run=(...args)=>require('node:util').promisify(execFile)(process.execPath,[path.resolve(__dirname,'../examples/project/articles/main.mjs'),'--folder','.',...args],{cwd:folder});
 for(let i=0;i<100;i++)fs.writeFileSync(path.join(folder,i+'.md'),'# Article '+i+'\nSample text');
 const got=new Set();
 const server=http.createServer((req,res)=>{
  req.resume();got.add(req.headers['idempotency-key']);res.statusCode=201;
  if(req.url==='/ok')res.setHeader('X-Article-Id',String(got.size));
  res.end();
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>server.close());
 const url='http://127.0.0.1:'+server.address().port;
 assert.match((await run()).stdout,/72 seconds per slot/);assert.equal(got.size,0);
 // Budget for filesystem sync and scheduler contention across parallel suites.
 const args=['--publish',url+'/ok','--run','batch','--minutes','0.5'];
 await run(...args);assert.equal(got.size,100);
 const read=file=>fs.readFileSync(path.join(folder,file+'.jsonl'),'utf8').trim().split('\n').map(JSON.parse);
 const journal=read('batch');
 assert.equal(journal.length,200);
 const starts=journal.filter(x=>x.state==='started').map(x=>Date.parse(x.at));
 assert.equal(starts.length,100);
 assert.ok(starts[99]-starts[0]>=99*300*0.9,'must space posts');
 assert.equal(read('batch').filter(x=>x.state==='confirmed'&&x.status===201).length,100);
 await assert.rejects(run(...args));
 assert.match((await run(...args,'--resume')).stdout,/Skipping 100 confirmed articles/);
 assert.deepEqual(read('batch'),journal);
 await assert.rejects(run('--publish',url+'/ok','--run','expired','--minutes','0.000000001'),/Window expired/);
 await assert.rejects(run('--publish',url+'/missing','--run','uncertain','--minutes','0.25'));
 assert.deepEqual(read('uncertain').map(x=>x.state),['started','unresolved']);
});
