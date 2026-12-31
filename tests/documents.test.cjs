'use strict';
const {perform,files,clip}=require('../src/main/automation/documents.cjs');
const assert=require('node:assert/strict'), test=require('node:test');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
test('attachment rejects links, duplicates, non-files and excess bytes',t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'bowl-docs-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const p=path.join(root,'file');
 fs.writeFileSync(p,'a');fs.symlinkSync(p,p+'.link');
 assert.equal(files([p]).length,1);
 for(const list of [[],[root],[p,p],[p+'.link'],['a']])assert.throws(()=>files(list));
 fs.truncateSync(p,32*1024*1024+1);assert.throws(()=>files([p]));
});
test('evidence bounds reject invalid dimensions and excess pixels',()=>{
 const rect={x:0,y:0,width:600,height:400};
 assert.equal(clip(rect).scale,1);
 for(const patch of [{width:0},{height:Infinity},{x:-1},{width:5000,height:5000}])assert.throws(()=>clip({...rect,...patch}));
});
test('reviewed downloads honor denial and revocation before dispatch',async()=>{
 const origin='https://example.org',url=origin+'/file';
 let count=0,dialogs=0,response=0,revoked=false;
 const run=url=>perform({method:'page.download',p:{url},scope:{origin},t:{id:1},
  dialog:{async showMessageBox(){dialogs++;return {response};}},
  check(){if(revoked&&dialogs>=2)throw Error('revoked');},requestDownload(){count++;}});
 for(const other of [url+'?token=test',url+'#hash','https://elsewhere.example','https://u@example.org'])await assert.rejects(run(other));
 assert.equal(dialogs,0);
 await assert.rejects(run(url));
 response=1;revoked=true;await assert.rejects(run(url),/revoked/);
 assert.equal(count,0);
 revoked=false;assert.deepEqual(await run(url),{requested:true});assert.equal(count,1);
});
test('article recovery locks a plan and refuses changed or incomplete journals',async t=>{
 const {journal}=await import('../examples/project/articles/journal.mjs');
 const run='test-'+require('node:crypto').randomUUID(),target=new URL('https://example.org');
 t.after(()=>fs.rmSync(run+'.jsonl',{force:true}));
 const items=[{file:'a.md',hash:'a'},{file:'b.md',hash:'b'}];
 const job=journal(run,target,items,false);
 assert.throws(()=>journal(run,target,items,true));
 job.record({...items[0],state:'started'});
 job.record({...items[0],state:'confirmed',status:201,receipt:'id1'});
 job.close();
 assert.throws(()=>journal(run,new URL('https://example.org/other'),items,true));
 assert.throws(()=>journal(run,target,items.slice().reverse(),true));
 const resumed=journal(run,target,items,true);
 assert.equal(resumed.offset,1);
 resumed.record({...items[1],state:'started'});resumed.close();
 assert.throws(()=>journal(run,target,items,true));
});
test('an API reusing a publication receipt stops the live run and blocks replay',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'bowl-post-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 for(let i=1;i<=3;i++)fs.writeFileSync(path.join(dir,i+'.md'),'# Article '+i+'\nText '+i);
 let requests=0;
 const server=require('node:http').createServer((req,res)=>{
  requests++;req.resume();res.writeHead(201,{'X-Article-Id':'SAME'});res.end();
 });
 await new Promise((ok,no)=>server.once('error',no).listen(0,'127.0.0.1',ok));t.after(()=>server.close());
 const run=(...args)=>require('node:util').promisify(require('node:child_process').execFile)(process.execPath,
  [path.resolve(__dirname,'../examples/project/articles/main.mjs'),'--folder','.','--publish','http://127.0.0.1:'+server.address().port,'--run','test','--minutes','0.05',...args],{cwd:dir});
 await assert.rejects(run('--start-at','invalid'),/future ISO/);
 await assert.rejects(run(),/Duplicate publication receipt/);
 const rows=fs.readFileSync(path.join(dir,'test.jsonl'),'utf8').trim().split('\n').map(JSON.parse);
 assert.deepEqual(rows.map(x=>x.state),['started','confirmed','started','unresolved']);
 await assert.rejects(run('--resume'),/uncertain outcome/);assert.equal(requests,2);
});
