'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawnSync}=require('node:child_process');
function folder(t) {
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bowl-records-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 return dir;
}
test('article schedules validate the source calendar day before timezone conversion',t=>{
 const cwd=folder(t);
 fs.writeFileSync(path.join(cwd,'one.md'),'# One\nBody');
 const entry=path.resolve(__dirname,'../examples/project/articles/main.mjs');
 for(const [stamp,ok] of [['2027-02-29T01:00:00Z',false],['2027-03-01 01:00Z',false],
   ['2027-03-01T01:00',false],['2027-03-01T01:00:00Z',true],['2027-02-28T20:00:00-05:00',true]]){
  const result=spawnSync(process.execPath,['-e',`Date.now=()=>Date.parse('2027-03-01T00:00Z');import(${JSON.stringify(entry)})`,'--','--folder','.','--start-at',stamp],{cwd,encoding:'utf8'});
  assert.equal(result.status,ok?0:1,result.stderr);
  assert.match(ok?result.stdout:result.stderr,ok?/Preview only/:/future ISO/);
 }
});

test('pet recovery requires a unique exact visible receipt and cannot resubmit an uncertain write',t=>{
 const cwd=folder(t);
 const file=name=>path.join(cwd,name);
 for(const name of ['main.py','helpers.py','pets.txt'])
  fs.copyFileSync(path.resolve(__dirname,'../examples/project/pets',name),file(name));
 fs.writeFileSync(file('bowl_sdk.py'),`
from pathlib import Path
import json,time
time.sleep=lambda _:None
class Browser:
    sent=False
    @classmethod
    def current(cls,capabilities):
        assert "dom" in capabilities
        page=cls()
        page.readonly="interact" not in capabilities
        return page
    def __enter__(self):return self
    def __exit__(self,*args):pass
    def authorized_tab(self):return self
    def origin(self):return "http://127.0.0.1:8768"
    def title(self):return "Bowl pet practice"
    def extract_text(self):return ""
    def locator(self,s):
        assert not self.readonly
        return self
    def one(self):return self
    def fill(self,v):
        if v.startswith("P0"):self.id=v
    def click(self):
        self.sent=True
        with open("clicks","a") as out:print(self.id,file=out)
    def wait_for_text(self,s):pass
    def dom_find(self,q):
        assert q.startswith("visible:#receipts>li&text~=")
        if not self.readonly and not self.sent:return dict(rows=[],more=False)
        if q.endswith("P02"):return dict(rows=[dict(text="Saved [P02]",children=1,visible=True)],more=False)
        return json.loads(Path("response").read_text())
`);
 const run=(ok,...args)=>{
  const r=spawnSync('python3',['main.py',...args],{cwd,encoding:'utf8'});
  assert.equal(r.status,ok===true?0:ok===false?1:ok,r.stderr+r.stdout);
  return r.stdout;
 };
 const good={text:'Saved [P01]',visible:true,children:1};
 const set=(rows,more=false)=>fs.writeFileSync(file('response'),JSON.stringify({rows,more}));
 set([{...good,text:'Not Saved [P01]'}]);
 run(false,'--submit');
 assert.match(run(false,'--audit'),/P01 unresolved/);
 run(2,'--submit','--resume');
 for(const rows of [[],[good,good],[{...good,visible:false}],[{...good,children:2}],[{...good,text:'Not Saved [P01]'}]]){
  set(rows);run(false,'--reconcile','P01');
 }
 set([good],true);run(false,'--reconcile','P01');
 set([good]);run(true,'--reconcile','P01');
 assert.match(run(true,'--audit'),/P01 confirmed/);
 run(true,'--submit','--resume');
 run(true,'--submit','--resume');
 assert.equal(fs.readFileSync(file('clicks'),'utf8'),'P01\nP02\n');
 for(const missing of ['receipt-P01.jsonl','receipt-P02.jsonl','pet-attempt-P02.sha256']){
  const original=fs.readFileSync(file(missing));
  fs.unlinkSync(file(missing));
  run(false,'--audit');
  run(false,'--submit','--resume');
  assert.equal(fs.existsSync(file(missing)),false);
  assert.equal(fs.readFileSync(file('clicks'),'utf8'),'P01\nP02\n');
  fs.writeFileSync(file(missing),original);
 }
 fs.appendFileSync(file('receipt-P02.jsonl'),'extra');
 run(false,'--submit','--resume');
});

test('GUI calendar rejects normalized days, spring gaps and ambiguous fall times',()=>{
 const previous=process.env.TZ;
 try{
  process.env.TZ='America/New_York';
  const {localSchedule}=require('../src/renderer/project/scheduleTime.ts');
  for(const value of ['2027-02-29T10:00','2027-03-14T02:30','2027-11-07T01:30'])
   assert.ok(localSchedule(value).error,value);
  process.env.TZ='Asia/Kolkata';
  assert.equal(localSchedule('2027-03-14T02:30').at,Date.parse('2027-03-13T21:00Z'));
 }finally{
  if(previous===undefined)delete process.env.TZ;else process.env.TZ=previous;
 }
});

test('scheduled runs check the clock after validation and again after review',async()=>{
 const {createSchedule}=require('../src/main/local/schedule.cjs');
 for(const [delay,review,expected] of [[32000,0,'missed'],[0,30001,'missed'],[15000,15000,'launched'],[-1000,0,'missed']]){
  let now=0,tick,launches=0,reviews=0;
  const schedule=createSchedule({
   now:()=>now,set:fn=>{tick=fn;},
   snapshot(){if(now)now+=delay;return 'unchanged';},
   launch(spec,signal,checkWindow){
    reviews++;
    now+=review;
    checkWindow();
    launches++;
    return true;
   }
  });
  schedule.add({path:'job.py',at:10000});
  now=10000;
  await tick();
  await tick();
  assert.equal(schedule.list()[0].status,expected);
  assert.equal(reviews,delay>30000||delay<0?0:1);
  assert.equal(launches,expected==='launched'?1:0);
 }
});

test('publisher compares outgoing JSON and detects loss of whole journal pairs',t=>{
 const cwd=folder(t),file=n=>path.join(cwd,n);
 const entry=path.resolve(__dirname,'../examples/project/articles/main.mjs');
 fs.writeFileSync(file('one.md'),'# First\nHello\n');
 fs.writeFileSync(file('two.md'),'# First\r\nHello\r\n');
 const runner=`
  const fs=require('node:fs'),hash=require('node:crypto').createHash;
  global.fetch=async(_,request)=>{
   if(hash('sha256').update(request.body).digest('hex')!==request.headers['Idempotency-Key'])throw Error('Wrong key');
   fs.appendFileSync('requests',request.body+'\\n');
   return new Response(null,{status:201,headers:{'X-Article-Id':JSON.parse(request.body).title}});
  };
  import(${JSON.stringify(entry)});
 `;
 const run=(...args)=>spawnSync(process.execPath,['-e',runner,'--','--folder','.','--run','edition',
   '--publish','http://127.0.0.1/','--minutes','0.02',...args],{cwd,encoding:'utf8',timeout:10000});
 assert.match(run().stderr,/Duplicate content/);
 assert(!fs.existsSync(file('requests')));
 fs.writeFileSync(file('two.md'),'# Second\nHello');
 const result=run();
 assert.equal(result.status,0,result.stderr);
 const sent=fs.readFileSync(file('requests'),'utf8');
 assert.equal(sent.trim().split('\n').length,2);
 assert.equal(run('--resume').status,0);
 const log=file('edition.jsonl');
 fs.writeFileSync(log,fs.readFileSync(log,'utf8').split('\n').slice(0,2).join('\n')+'\n');
 assert.match(run('--resume').stderr,/Attempt history mismatch/);
 fs.unlinkSync(log);
 assert.match(run().stderr,/Previous attempt/);
 assert.equal(fs.readFileSync(file('requests'),'utf8'),sent);
});
