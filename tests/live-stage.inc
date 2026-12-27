// Capture only the left, public page and browser chrome. Never record settings.
async function recordDemo(name,title){
 const b=win.getContentBounds(),r=await ui('document.querySelector("#viewport").getBoundingClientRect().toJSON()');
 const width=Math.floor((r.right-6)/2)*2,height=Math.floor((r.bottom-8)/2)*2;
 console.log('DEMO_SIZE',width,height);
 assert(width>540&&width<1300&&height>420&&b.x>=0&&b.y>=0);
 const label='/tmp/'+name+'.txt';
 function caption(msg){fs.writeFileSync(label+'.tmp',msg);fs.renameSync(label+'.tmp',label);}
 caption(title);
 const proc=spawn('ffmpeg',['-loglevel','error','-y','-f','x11grab','-framerate','15','-draw_mouse','0','-video_size',width+'x'+height,'-i',process.env.DISPLAY+'+'+b.x+','+b.y,
 '-vf','pad=iw:ih+86:0:0:color=0x14181e,drawtext=font=DejaVuSans:fontsize=16:fontcolor=0x94ccfd:x=24:y=h-71:text=BOWL   /   '+name+' SDK   /   Automated test approvals,drawtext=font=DejaVuSans:fontsize=22:fontcolor=white:x=24:y=h-43:textfile='+label+':reload=1',
 '-c:v','libx264','-preset','veryfast','-crf','21','-threads','2','-pix_fmt','yuv420p','/tmp/'+name+'.mp4'],{stdio:'inherit'});
 const done=new Promise(resolve=>proc.once('close',resolve));
 return {caption,async stop(){proc.kill('SIGINT');await done;assert(fs.statSync('/tmp/'+name+'.mp4').size>5000);}};
}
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
     const video=language==='Node'?await recordDemo('JavaScript','example.com   /   Inspect the public link and its styles'):null;
     const code=await done;
     if(video)await video.stop();
     assert(code===0&&out.includes('LIVE_READER_OK'));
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
 let review=Promise.resolve(),movie,passed=0;
 const titles={focus:'Focus the text input',hover:'Hover over the input',fill:'Enter synthetic text',clear:'Clear the field',check:'Check the default checkbox',uncheck:'Uncheck the default checkbox',select:'Select Two from the dropdown'};
 const done=new Promise(resolve=>child.on('close',resolve));
 const lines=require('node:readline').createInterface({input:child.stdout});
 lines.on('line',line=>{
  if(/^REQUEST (focus|hover|fill|clear|check|uncheck|select)$/.test(line)){
   review=review.then(async()=>{
    if(guest.getURL()!==url||child.exitCode!==null)throw Error('Fixture changed');
    movie.caption('selenium.dev   /   '+titles[line.split(' ')[1]]);
    await dialog('allow');
   }).catch(()=>child.kill());
  }
  if(/^RESULT [a-z]+ PASS$/.test(line))passed++;
  if(/^RESULT [a-z]+ [a-zA-Z_]+$/.test(line))console.log('WEB_FORM '+line);
 });
 child.stderr.resume();child.stdin.end(pair.code+'\n');
 try{
  await approvePending();
  movie=await recordDemo('Python','selenium.dev   /   Discover the web form');
  const exit=await done;
  await review;
  await movie.stop();
  console.log('WEB_FORM_EXIT',exit,passed);
  assert.equal(exit,0);assert.equal(passed,7);
 }finally{if(child.exitCode===null)child.kill();}
 await until(async()=>!(await status()).clients.length,'fixture client cleanup');
 await focus();await command('open '+origin+'/');
 await until(()=>guest.getURL()===origin+'/'&&!guest.isLoading(),'local fixture restored');
}
