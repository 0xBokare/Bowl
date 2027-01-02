'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'), os=require('node:os'), path=require('node:path');
const {spawnSync}=require('node:child_process');

// Synthetic SDK responses exercise the example's journal boundary without contacting a site.
for(const script of ['college.py','college.mjs'])test(script+' verifies the individual receipt before committing',t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'bowl-confirm-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const source=path.join(__dirname,'../examples/college');
 const write=(name,text)=>fs.writeFileSync(path.join(root,name),text);
 fs.copyFileSync(path.join(source,script),path.join(root,script));
 write('class.csv','roll,name,dob,subject,marks,maximum,email\n101,Sam,2000-01-01,Math,8,10,s@example.org\n');
 write('form.json',JSON.stringify({origin:'https://college.invalid',title:'Registration',fields:{roll:'ID'},button:'Save',receipt:'Registered [{roll}]'}));
 const pkg='node_modules/@bowl/sdk';
 fs.mkdirSync(path.join(root,pkg),{recursive:true});
 write(pkg+'/package.json',JSON.stringify({type:'module',exports:{'.':'./page.js','./records':'./page.js'}}));
 write(pkg+'/page.js',`
import fs from 'node:fs';
export const records=text=>[Object.fromEntries(text.split('\\n')[0].split(',').map((key,i)=>[key,text.split('\\n')[1].split(',')[i]]))];
let sent=false;
export const Browser={
 current:caps=>{sent=!caps.includes("interact");return Browser;},authorizedTab:()=>Browser,disconnect(){},origin:()=>'https://college.invalid',title:()=>'Registration',
 scan:()=>({elements:['ID','Save'].map(name=>({name,visible:true,enabled:true}))}),
 locator:()=>Browser,one:()=>Browser,fill(){},click(){sent=true;},extractText:()=>'',waitForText(){},
 domFind(query){if(query!=='visible:#receipts>li&text~=101')throw Error('Wrong selector');
 return sent?JSON.parse(fs.readFileSync('response.json')):{rows:[{text:'Registered [1010]',visible:true,children:1}],more:false};}
};`);
 write('bowl_sdk.py',`
from types import SimpleNamespace
import json
class Browser:
    sent=False
    @classmethod
    def current(cls,**kwargs):
        page=cls()
        page.sent="interact" not in kwargs["capabilities"]
        return page
    def __enter__(self):return self
    def __exit__(self,*args):pass
    def authorized_tab(self):return self
    def origin(self):return 'https://college.invalid'
    def title(self):return 'Registration'
    def scan(self,n):return SimpleNamespace(possibly_truncated=False,elements=[SimpleNamespace(name=s,visible=True,enabled=True) for s in ['ID','Save']])
    def locator(self,label):return self
    def one(self):return self
    def fill(self,val):pass
    def click(self):self.sent=True
    def extract_text(self):return ''
    def wait_for_text(self,val):pass
    def dom_find(self,query):
        assert query=='visible:#receipts>li&text~=101'
        return json.load(open('response.json')) if self.sent else {'rows':[dict(text='Registered [1010]',visible=True,children=1)], 'more':False}
`);
 const ok={text:'Registered [101]',visible:true,children:1};
 for(const [rows,more,pass] of [
   [[{...ok,text:'Error: Registered [101] was rejected.'}],false,false],
   [[ok,{...ok,text:'Registration cancelled [101]'}],false,false],
   [[ok,ok],false,false],[[ok],true,false],[[{...ok,visible:false}],false,false],
   [[{...ok,children:2}],false,false],[[],false,false],[[ok],false,true],[[ok,{...ok,text:'Registered [1010]'}],false,true]
 ]){
  write('response.json',JSON.stringify({rows,more}));
  const result=spawnSync(script.endsWith('.py')?'python3':process.execPath,[script,'--data','class.csv','--submit'],{cwd:root,encoding:'utf8',timeout:10000});
  assert.equal(result.status,pass?0:1,result.stderr);
  if(!pass)assert.match(result.stderr,/Unconfirmed submission|Incomplete receipt/);
  const journal=path.join(root,'submission-1.csv');
  const log=fs.readFileSync(journal,'utf8');
  assert.match(log,/1,started,/);
  assert.equal(log.includes('1,confirmed,'),pass);
  if(!pass){
   const reconcile=(...args)=>spawnSync(script.endsWith('.py')?'python3':process.execPath,[script,'--data','class.csv',...args],{cwd:root,encoding:'utf8',timeout:10000});
   const proof=path.join(root,'reconciliation-1.csv');
   assert.equal(reconcile('--reconcile','1').status,1);
   assert(!fs.existsSync(proof));
   write('response.json',JSON.stringify({rows:[ok],more:false}));
   const verified=reconcile('--reconcile','1');
   assert.equal(verified.status,0,verified.stderr);
   assert.equal(fs.readFileSync(journal,'utf8'),log);
   assert.equal(fs.readFileSync(proof,'utf8'),log.replace(',started,',',reconciled,'));
   assert.match(reconcile('--audit').stdout,/Complete/);
   assert.match(reconcile('--submit','--resume').stdout,/Complete/);
   fs.appendFileSync(proof,'corrupted');
   assert.equal(reconcile('--audit').status,1);
   fs.unlinkSync(proof);
  }
  fs.unlinkSync(journal);
  const resume=spawnSync(script.endsWith('.py')?'python3':process.execPath,[script,'--data','class.csv','--submit','--resume'],{cwd:root,encoding:'utf8'});
  assert.equal(resume.status,1);
  assert.match(resume.stderr,/Missing journal/);
  assert(!fs.existsSync(journal));
  fs.unlinkSync(path.join(root,'college-attempt-1.sha256'));
 }
});
