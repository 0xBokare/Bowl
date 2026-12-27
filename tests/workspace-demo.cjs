'use strict';
// Real signed-out pages. Only browser commands and counts are logged.
const {app,BrowserWindow}=require('electron'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'bowl-live-'));
app.setPath('userData',profile);
require('../src/main.cjs');
const pause=n=>new Promise(r=>setTimeout(r,n));
async function main(){
 await app.whenReady();
 const win=BrowserWindow.getAllWindows()[0],ui=s=>win.webContents.executeJavaScript(s);
 const call=(k,...a)=>ui('window.zero.'+k+'('+a.map(x=>JSON.stringify(x)).join(',')+')');
 for(let i=0;i<100;i++){if(await ui('!!window.zero&&!!document.querySelector("#tabs button")').catch(()=>false))break;await pause(100);}
 const cmd=async line=>{const r=await call('command',line);if(!r.ok)throw Error(r.code);return r.data;};
 const {spawn,execFileSync}=require('node:child_process');
 const x=(...args)=>execFileSync('xdotool',args,{timeout:4000});
 const until=async(fn,what)=>{for(let i=0;i<100;i++){if(await fn())return;await pause(140);}throw Error(what);};
 const target='https://www.selenium.dev/selenium/web/web-form.html';
 win.setBounds({x:8,y:32,width:1664,height:986});
 await call('saveSettings',{...await call('getSettings'),inspectorWidth:560,onboardingDismissed:true});
 await call('layout',{action:'mode',kind:'terminal',mode:'hidden'});
 await call('layout',{action:'mode',kind:'workspace',mode:'docked'});
 await call('layout',{action:'side',side:'right'});
 await call('layout',{action:'tool',tool:'browser'});
 await cmd('open '+target);await pause(1300);
 const guest=win.contentView.children.find(v=>v.webContents?.getURL()===target).webContents;
 const read=()=>guest.executeJavaScript('JSON.stringify([document.querySelector("#my-text-id").value,document.querySelector("#my-check-2").checked,document.querySelector("select").selectedOptions[0].text.trim()])');
 console.log('Initial',await read());
 win.focus();win.webContents.focus();await pause(500);
 const rect=win.getContentBounds(),caption=msg=>{console.log('STEP',msg);fs.writeFileSync('/tmp/label.tmp',msg);fs.renameSync('/tmp/label.tmp','/tmp/label.txt');};
 const button=text=>'[...document.querySelectorAll("button")].find(e=>e.textContent.trim()==='+JSON.stringify(text)+'&&e.getClientRects().length)';
 async function click(expr){
  const r=await ui('(()=>{const e='+expr+';if(!e||e.disabled)return null;e.scrollIntoView({block:"nearest",inline:"nearest"});return e.getBoundingClientRect().toJSON()})()');
  if(!r)throw Error('Control unavailable '+expr);
  x('mousemove',String(Math.floor(rect.x+r.x+r.width/2)),String(Math.floor(rect.y+r.y+r.height/2)));
  await pause(650);x('click','1');await pause(800);
 }
 const press=text=>click(button(text));
 caption('Open the Selenium test form in Bowl. The workspace is docked on the right.');
 const proc=spawn('ffmpeg',['-loglevel','error','-y','-f','x11grab','-framerate','18','-video_size',rect.width+'x'+rect.height,'-i',process.env.DISPLAY+'+'+rect.x+','+rect.y,
 '-vf','pad=iw:ih+86:0:0:color=0x11161e,drawtext=font=DejaVuSans:fontsize=16:fontcolor=0x9edaff:x=30:y=h-70:text=B O W L    /    S C R I P T S    /    LIVE WORKSPACE,drawtext=font=DejaVuSans:fontsize=25:fontcolor=white:x=30:y=h-46:textfile=/tmp/label.txt:reload=1',
 '-c:v','libx264','-crf','17','-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart','/tmp/Bowl-Workspace.mp4'],{stdio:'inherit'});
 const done=new Promise(r=>proc.once('close',r));
 try{
  await pause(3200);
  caption('01    Open Scripts from the workspace tool list.');
  const selector='document.querySelector("select.compact-tool-select")';
  if(await ui('!!'+selector+'?.getClientRects().length')){
   await click(selector);x('key','s','c','r','i','p','t','s');await pause(850);x('key','Return');await pause(800);
  }else await press('Scripts');
  if(!await ui('!!('+button('Field script')+')'))await call('layout',{action:'tool',tool:'scripts'});
  await pause(1300);await press('Field script');
  caption('02    Choose Find fields. Bowl looks for unique, editable controls on this page.');
  await pause(1100);await press('Find fields');
  await until(()=>ui('!!('+button('fill · Text input')+')'),'no fields');
  await pause(2900);
  const editor='document.querySelector(\'textarea[aria-label="Field script source"]\')';
  async function insert(label,value){
   await press(label);
   if(value){
    await click(editor);
    x('key','ctrl+End','Left','Left','Left');await pause(550);
    x('type','--delay','155',value);
   }
   console.log('SOURCE',await ui(editor+'.value'));await pause(1300);
  }
  caption('03    Insert fill for Text input. Type a sample value between the quotes.');
  await insert('fill · Text input','Hello Bowl');
  caption('04    Add check for Default checkbox. The field name comes from the scan.');
  await insert('check · Default checkbox');
  caption('05    Insert select and type the option label Two.');
  await insert('select · Dropdown (select)','Two');
  caption('06    Add uncheck and clear to return both controls to their original state.');
  await insert('uncheck · Default checkbox');await insert('clear · Text input');
  caption('07    Review the five lines and the origin. Run starts the script on this document.');
  await pause(3000);
  await press('Run');
  const states=new Set();
  const status=()=>ui('document.querySelector(\'section[aria-label="Field script"] [role="status"]\').innerText');
  let previous='';
  for(let i=0;i<160;i++){
   const result=await read();
   if(previous!==result){console.log('STATE',result);states.add(result);previous=result;
    caption(['Running    /    Fill the text input','Running    /    Check the box','Running    /    Select Two','Running    /    Uncheck the box','Running    /    Clear the text'][states.size-1]||'Running');}
   const msg=await status();if(!msg.startsWith('Running')){console.log('STATUS',msg);break;}
   await pause(125);
  }
  const final=await read();states.add(final);
  if(await status()!=='Completed 5 actions.'||states.size<5||final!==JSON.stringify(['',false,'Two']))throw Error('Unverified effects');
  caption('Completed    /    5 actions    /    0 permission dialogs    /    No form submission');
  await pause(4500);console.log('WORKSPACE_PASS');
 }finally{proc.kill('SIGINT');await done;}
 app.exit(0);
}
main().catch(e=>{console.error(e.message);app.exit(1);});
