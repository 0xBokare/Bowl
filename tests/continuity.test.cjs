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
