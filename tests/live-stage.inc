// Capture only the left, public page and browser chrome. Never record settings.
async function recordDemo(name,title){
 const b=win.getContentBounds(),r=await ui('document.querySelector("#viewport").getBoundingClientRect().toJSON()');
 const width=Math.floor((r.right-6)/2)*2,height=Math.floor((r.bottom-8)/2)*2;
 console.log('DEMO_SIZE',width,height);
 assert(width>540&&width<1300&&height>420&&b.x>=0&&b.y>=0);
 const label='/tmp/'+name+'.txt';
 function caption(msg){fs.writeFileSync(label+'.tmp',msg);fs.renameSync(label+'.tmp',label);}
 caption(title);
 const snippet='/tmp/code.txt';
 fs.writeFileSync(snippet,[
 'for record in ["Bowl 01",',
 '               "Bowl 02",',
 '               "Bowl 03"]:',
 '    step("Text input", "fill", record)',
 '    step("Text input", "clear")',
 '',
 'step("Text input", "fill", "Ready")',
 'step("Default checkbox", "check")',
 'step("Default checkbox", "uncheck")',
 '',
 'for option in ["One", "Two", "Three"]:',
 '    step("Dropdown (select)",',
 '         "select", option)'
 ].join('\n'));
 const proc=spawn('ffmpeg',['-loglevel','error','-y','-f','x11grab','-framerate','15','-draw_mouse','0','-video_size',width+'x'+height,'-i',process.env.DISPLAY+'+'+b.x+','+b.y,
 '-vf','pad=iw+650:ih+86:0:0:color=0x14181e,drawtext=font=DejaVuSans:fontsize=18:fontcolor=0x94ccfd:x=w-605:y=66:text=B O W L    /    S C R I P T I N G,drawtext=font=DejaVuSans:fontsize=39:fontcolor=white:x=w-605:y=125:text=One approval per field,drawtext=font=DejaVuSansMono:fontsize=23:fontcolor=white:x=w-605:y=242:line_spacing=13:textfile='+snippet+',drawtext=font=DejaVuSans:fontsize=21:fontcolor=0x94ccfd:x=w-605:y=h-196:text=12 actions maximum per control  /  60 seconds,drawtext=font=DejaVuSans:fontsize=20:fontcolor=white:x=w-605:y=h-146:text=Synthetic records  /  No submission,drawtext=font=DejaVuSans:fontsize=16:fontcolor=0x94ccfd:x=24:y=h-71:text=BOWL   /   '+name+' SDK   /   Automated test approvals,drawtext=font=DejaVuSans:fontsize=22:fontcolor=white:x=24:y=h-43:textfile='+label+':reload=1',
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
     const video=null;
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
 let review=Promise.resolve(),movie,passed=0,prompts=0,requested=0;
 const actions=['fill','clear','fill','clear','fill','clear','fill','check','uncheck','select','select','select'];
 const expected=['Bowl 01','','Bowl 02','','Bowl 03','','Ready',true,false,'One','Two','Three'];
 const done=new Promise(resolve=>child.on('close',resolve));
 const lines=require('node:readline').createInterface({input:child.stdout});
 lines.on('line',line=>{
  review=review.then(async()=>{
   if(guest.getURL()!==url)throw Error('Fixture changed');
   if(line==='REQUEST '+actions[requested]){
    const index=requested++;
    movie.caption('selenium.dev   /   Step '+(index+1)+' of 12     '+actions[index]+'   '+expected[index]);
    if([0,7,9].includes(index)){
     prompts++;
     await dialog('field');
    }
   }else if(line==='RESULT '+actions[passed]+' PASS'){
    const actual=await guest.executeJavaScript(passed<7?'document.querySelector("#my-text-id").value':
     passed<9?'document.querySelector("#my-check-2").checked':'document.querySelector("select").selectedOptions[0].text.trim()');
    assert.equal(actual,expected[passed]);
    console.log('SCRIPT_VERIFIED',++passed,prompts);
   }else throw Error('Unexpected script event');
  });
  review.catch(()=>child.kill());
 });
 child.stderr.resume();child.stdin.end(pair.code+'\n');
 try{
  await approvePending();
  movie=await recordDemo('Python','selenium.dev   /   Run a Python loop with the Bowl SDK');
  const exit=await done;
  await review;
  console.log('SCRIPT_EXIT',exit,passed,prompts);
  assert.equal(exit,0);assert.equal(passed,12);assert.equal(prompts,3);
  movie.caption('12 actions verified    /    3 field approvals    /    No form submitted');
  await new Promise(r=>setTimeout(r,2400));
  await movie.stop();
 }finally{if(child.exitCode===null)child.kill();}
 await until(async()=>!(await status()).clients.length,'fixture client cleanup');
 await focus();await command('open '+origin+'/');
 await until(()=>guest.getURL()===origin+'/'&&!guest.isLoading(),'local fixture restored');
}
