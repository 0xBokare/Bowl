// Run against the installed SDKs. Replace only the browser connection with a synthetic page.
const assert=require('node:assert/strict'), fs=require('node:fs'),path=require('node:path');
const {spawnSync}=require('node:child_process');
const project=process.env.BOWL_FIXTURE_PROJECT;
const root=fs.mkdtempSync(path.join(project,'registration-'));
const csv='name,email,roll_number,course,marks\nAarav,a@example.com,101,BCA,75\n';
const write=(name,value)=>fs.writeFileSync(path.join(root,name),value);
try{
 for(const name of ['registration.py','registration.js','prepare.py'])
  fs.copyFileSync(path.join(__dirname,'../examples/registration',name),path.join(root,name));
 write('driver.py',`
from pathlib import Path
import json, os, runpy
import bowl_sdk
class Page:
    sent=False
    def __enter__(self):return self
    def __exit__(self,*args):pass
    def authorized_tab(self):return self
    def origin(self):return "http://127.0.0.1:8766"
    def title(self):return "Practice registration"
    def locator(self,label):return self
    def one(self):return self
    def fill(self,v):pass
    def click(self):
        self.sent=True
        with open("clicks","a") as f:print("click",file=f)
    def wait_for_text(self,expected):pass
    def dom_find(self,query):
        assert query=="visible:#receipts>li&text~=101"
        return json.loads(os.environ["AFTER" if self.sent else "BEFORE"])
bowl_sdk.Browser.current=lambda **kwargs: Page()
runpy.run_path("registration.py",run_name="__main__")
`);
 write('driver.mjs',`
import {Browser} from '@bowl/sdk';
import fs from 'node:fs';
let sent=false;
const page={
 authorizedTab:()=>page, origin:()=>'http://127.0.0.1:8766', title:()=>'Practice registration',
 locator:()=>page,one:()=>page,fill(){},disconnect(){},waitForText(){},
 click(){sent=true;fs.appendFileSync('clicks','click\\n');},
 domFind(q){
  if(q!=='visible:#receipts>li&text~=101')throw Error('Wrong query');
  return JSON.parse(sent?process.env.AFTER:process.env.BEFORE);
 }
};
Browser.current=()=>page;
await import('./registration.js');
`);
 const ok={text:'Registered [101]',children:1,visible:true},bad={...ok,text:'Not Registered [101]'};
 for(const [exe,script,prefix] of [[path.join(project,'.venv/bin/python'),'driver.py','python'],[process.execPath,'driver.mjs','node']]){
  const report=path.join(root,prefix+'-report.jsonl'),marker=path.join(root,prefix+'-attempt-1.sha256');
  const clicks=path.join(root,'clicks');
  function run({before=[],after=[ok],resume=false,data=csv,more=false,success=false,expected=0}={}){
   write('students.csv',data);write('clicks','');
   const result=spawnSync(exe,[script,...resume?['--resume']:[]],{cwd:root,encoding:'utf8',timeout:15000,
    env:{...process.env,BEFORE:JSON.stringify({rows:before,more:false}),AFTER:JSON.stringify({rows:after,more})}});
   assert.equal(result.status,success?0:1,result.stderr);
   assert.equal(fs.readFileSync(clicks,'utf8'),'click\n'.repeat(expected));
  }
  const reset=()=>{for(const file of [report,marker])fs.rmSync(file,{force:true});};
  for(const data of [csv.replace('101','101\n'),csv.replace('marks','marks,x').replace('75','75,y'),csv.replace('Aarav','Aa"rav'),csv.replace('Aarav','\nAarav')]){
   run({data});assert(!fs.existsSync(report));
  }
  run({before:[bad]});reset();
  for(const after of [[bad],[ok,bad],[ok,ok],[],[{...ok,visible:false}],[{...ok,children:2}]]){
   run({after,expected:1});
   assert.equal(JSON.parse(fs.readFileSync(report,'utf8').trim().split('\n').at(-1)).status,'review');
   run({resume:true});reset();
  }
  run({more:true,expected:1});reset();
  run({success:true,expected:1});
  function audit(success){
   const original=fs.readFileSync(report);
   const result=spawnSync(exe,[script,'--audit'],{cwd:root,encoding:'utf8',timeout:15000});
   assert.equal(result.status,success?0:1,result.stderr);
   if(success)assert.match(result.stdout,/1\/1 resolved/);
   assert.deepEqual(fs.readFileSync(report),original);
  }
  audit(true);
  run({resume:true,before:[ok],success:true});
  run({resume:true});
  fs.truncateSync(report);audit(false);
  run({resume:true});
  fs.unlinkSync(report);run();reset();
  console.log('REGISTRATION_SAFETY_PASS',prefix);
 }
}finally{fs.rmSync(root,{recursive:true,force:true});}
