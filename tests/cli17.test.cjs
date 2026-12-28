'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawnSync}=require('node:child_process');
const cli=path.resolve('bin/bowl');
const invoke=(args,env={})=>spawnSync(cli,args,{encoding:'utf8',env:{...process.env,...env},timeout:10000});
test('CLI help, version, rejection and absolute HTTP target validation',()=>{
 assert.match(invoke(['--help']).stdout,/--active/);
 assert.match(invoke(['--version']).stdout,/0.1.0-alpha.2/);
 for(const args of [['open','file:///etc/passwd'],['run','-a','-s','bad.sh'],['run','-s','a.py'],['run','-a','-s','a.py','--timeout','0']])assert.equal(invoke(args).status,2);
});
test('strict launch envelope refuses foreign reply paths and unknown flags',()=>{
 const parse=require('../src/main/local/launch.cjs').parse;
 const opts={script:'/project/a.js',timeout:3000,args:[],reply:'/tmp/bowl-result-a1B2c3/reply'};
 const encode=q=>'--bowl-request='+Buffer.from(JSON.stringify(q)).toString('base64url');
 assert.deepEqual(parse(encode(opts)),opts);
 for(const partial of [{reply:'/tmp/test'},{script:'bad.js'},{args:['a\nb']},{shell:true},{timeout:0}])assert.throws(()=>parse(encode({...opts,...partial})));
});
test('runner keeps stderr separate, returns status and cancels by deadline',async()=>{
 const runner=require('../src/main/local/script-runner.cjs').createRunner(()=>{});
 const go=(source,timeout=4000)=>new Promise(resolve=>runner.start(process.execPath,'-e',process.cwd(),null,{args:[source],timeout,send:(...values)=>resolve(values)}));
 const [code,,out,err]=await go('console.log(42);console.error("notice");process.exitCode=7');
 assert.equal(code,7);assert.equal(out,'42\n');assert.equal(err,'notice\n');
 assert.equal((await go('setInterval(()=>{},1000)',200))[0],124);assert.equal(runner.count(),0);
});
