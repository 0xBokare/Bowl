// Exercise the installed SDK and the actual three-source example in an isolated copy.
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const project=process.env.BOWL_FIXTURE_PROJECT;
const cwd=fs.mkdtempSync(path.join(project,'grades-'));
const file=name=>path.join(cwd,name);
const read=name=>fs.readFileSync(file(name),'utf8');
const write=(name,data)=>fs.writeFileSync(file(name),data);
function run(script,args=[],expected=0){
 const exe=script.endsWith('.py')?path.join(project,'.venv/bin/python'):process.execPath;
 const res=spawnSync(exe,[script,...args],{cwd,encoding:'utf8',timeout:30000});
 assert.equal(res.status,expected,res.stderr||res.stdout);
 return res.stdout;
}
try{
 for(const name of ['students.xlsx','marks.csv','attendance.json','rules.json','process.py','process.mjs'])
  fs.copyFileSync(path.join(project,'mixed',name),file(name));
 fs.symlinkSync(path.join(project,'node_modules'),file('node_modules'),'dir');
 for(const [folder,names] of Object.entries({college:['college.py','college.mjs','form.json'],registration:['registration.py','registration.js','prepare.py'],'project/pets':['main.py','helpers.py']}))
  for(const name of names)fs.copyFileSync(path.join(__dirname,'../examples',folder,name),file(name));
 const input=read('marks.csv').trimEnd().split(/\r?\n/);
 for(const score of ['39.9','39.999999','40','40.000001']){
  write('marks.csv',input.map((s,i)=>i===0?s:s.split(',')[0]+(i===1?','+score+',40,40':',0,0,0')).join('\n')+'\n');
  let previous;
  for(const script of ['process.py','process.mjs']){
   const dir=run(script).trim().split(/\s+/)[0];
   const csv=read(dir+'/class.csv'),rows=JSON.parse(read(dir+'/eligible.json'));
   assert.equal(rows.length,Number(Number(score)>=40));
   assert.equal(csv.split('\r\n')[0],'"roll","name","dob","subject","marks","maximum","email"');
   if(previous)assert.equal(csv,previous);
   previous=csv;
   if(rows.length)assert.equal(rows[0].total,score==='40'?'120.000000':'120.000001');
  }
 }
 write('class.csv','roll,name,dob,subject,marks,maximum,email\n1,A,2000-01-01,BCA,119.999999,300,a@example.org\n2,B,2000-01-01,BCA,120,300,b@example.org\n');
 for(const script of ['college.py','college.mjs']){
  run(script,['--data','class.csv']);
  assert.equal(read('grades.csv').replaceAll('\r',''),'record,percentage,result\n1,40,Fail\n2,40,Pass\n');
  fs.unlinkSync(file('grades.csv'));
 }
 for(const script of ['college.py','college.mjs','registration.py','registration.js','main.py']){
  const py=script.endsWith('.py');
  const result=spawnSync(py?path.join(project,'.venv/bin/python'):process.execPath,
   [script,'--data','missing.csv','--data','class.csv'],{cwd,encoding:'utf8',timeout:10000});
  assert.notEqual(result.status,0);
  assert.match(result.stderr,/exactly one roster/);
 }
 console.log('GRADE_BOUNDARIES_PASS');
}finally{fs.rmSync(cwd,{recursive:true,force:true});}
