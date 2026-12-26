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
