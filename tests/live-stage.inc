{
 const project=path.join(process.env.OWL_SDK_PROJECT,'external');
 await focus();await command('open https://example.com/');
 await until(()=>guest.getURL()==='https://example.com/'&&!guest.isLoading(),'public document');
 for(const [language,exe,file] of [['Python',path.join(project,'.venv/bin/python'),'live-read.py'],['Node','node','live-read.mjs']]){
   if(guest.getURL()!=='https://example.com/')throw Error('Unexpected site');
   const pair=await issue();
   const child=spawn(exe,[path.join(project,file),pair.socketPath,pair.instance],{cwd:project,timeout:25000,stdio:['pipe','pipe','pipe']});
   let out='';
   child.stdout.on('data',chunk=>out+=chunk);
   child.stderr.on('data',chunk=>out+=chunk);
   const done=new Promise(resolve=>child.on('close',resolve));
   child.stdin.end(pair.code+'\n');
   try{
     await approvePending();
     const code=await done;
     console.log('PUBLIC_SDK',language,code===0&&out.includes('LIVE_READER_OK')?'PASS':'CHECK',out.match(/(?:line |live-read.mjs:)\d+/g)?.slice(-2));
   }finally{if(child.exitCode===null)child.kill();}
   await until(async()=>!(await status()).clients.length,'public client cleanup');
 }
 await focus();await command('open '+origin+'/');
 await until(()=>guest.getURL()===origin+'/'&&!guest.isLoading(),'local fixture restored');
}
{
 const url='https://www.selenium.dev/selenium/web/web-form.html';
 const project=path.join(process.env.OWL_SDK_PROJECT,'external');
 await focus();await command('open '+url);
 await until(()=>guest.getURL()===url&&!guest.isLoading(),'Selenium test fixture');
 const pair=await issue();
 const child=spawn(path.join(project,'.venv/bin/python'),[path.join(project,'live-form.py'),pair.socketPath,pair.instance],{cwd:project,timeout:60000,stdio:['pipe','pipe','pipe']});
 let review=Promise.resolve();
 const done=new Promise(resolve=>child.on('close',resolve));
 const lines=require('node:readline').createInterface({input:child.stdout});
 lines.on('line',line=>{
  if(/^REQUEST (focus|hover|fill|clear|check|uncheck|select)$/.test(line)){
   review=review.then(async()=>{
    if(guest.getURL()!==url||child.exitCode!==null)throw Error('Fixture changed');
    await dialog('allow');
   }).catch(()=>child.kill());
  }
  if(/^RESULT [a-z]+ [a-zA-Z_]+$/.test(line))console.log('WEB_FORM '+line);
 });
 child.stderr.resume();child.stdin.end(pair.code+'\n');
 try{await approvePending();console.log('WEB_FORM_EXIT',await done);await review;}finally{if(child.exitCode===null)child.kill();}
 await until(async()=>!(await status()).clients.length,'fixture client cleanup');
 await focus();await command('open '+origin+'/');
 await until(()=>guest.getURL()===origin+'/'&&!guest.isLoading(),'local fixture restored');
}
