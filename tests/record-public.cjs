'use strict';
// Only invoked by the isolated, signed-out Xvfb walkthrough.
const {spawn,execFileSync}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
module.exports=(w,root)=>{
 let video,done;
 w.setBounds({x:8,y:32,width:1664,height:986});
 async function note(msg,ms){
  fs.writeFileSync('/tmp/script-label.tmp',msg);
  fs.renameSync('/tmp/script-label.tmp','/tmp/script-label.txt');
  await wait(ms);
 }
 async function start(){
  await note('Python.org   /   Inspect the active page with a saved JavaScript file.',300);
  const r=w.getContentBounds();
  video=spawn('ffmpeg',['-loglevel','error','-y','-f','x11grab','-framerate','18','-video_size',r.width+'x'+r.height,'-i',process.env.DISPLAY+'+'+r.x+','+r.y,
    '-vf','pad=iw:ih+86:0:0:color=0x11161e,drawtext=font=DejaVuSans:fontsize=16:fontcolor=0x9edaff:x=30:y=h-70:text=B O W L    /    P R O J E C T    /    LIVE SDK,drawtext=font=DejaVuSans:fontsize=25:fontcolor=white:x=30:y=h-46:textfile=/tmp/script-label.txt:reload=1',
    '-c:v','libx264','-crf','17','-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart','/tmp/scripts.mp4'],{stdio:'inherit'});
  done=new Promise(resolve=>video.once('close',resolve));
  await wait(2400);
 }
 async function terminal(file,launcher,verify,expected){
  assert(['active.py','active.mjs'].includes(file));
  await note((file.endsWith('.py')?'Python':'Node.js')+'   /   Check page links, then print the hostname and calculated average.',100);
  const result=path.join(root,'verified.txt');
  fs.rmSync(result,{force:true});
  const child=spawn('xterm',['-T','Bowl | Linux terminal','-geometry','100x22+70+310','-fa','DejaVu Sans Mono','-fs','14','-bg','#11161e','-fg','#dce8f8','-b','18','-e','/bin/bash','-c',`
   set -eo pipefail
   printf '\\033[96m$ cat %s\\033[0m\\n' "$1"
   cat "$1"
   sleep 3
   printf '\\n\\033[96m$ bowl -a -s %s\\033[0m\\n' "$1"
   sleep 1
   bowl -a -s "$1" | tee verified.txt
   sleep 4`,'check',file],{cwd:root,env:{...process.env,PATH:path.resolve(__dirname,'../bin')+':'+process.env.PATH,BOWL_APPIMAGE:launcher,TEST_ELECTRON:process.execPath,TEST_MAIN:require.resolve('./public-cli.cjs')},stdio:'inherit'});
  const exited=new Promise(resolve=>child.once('close',resolve));
  await wait(900);
  execFileSync('wmctrl',['-r','Bowl | Linux terminal','-b','add,above']);
  await verify();
  assert.equal(await exited,0);
  assert.equal(fs.readFileSync(result,'utf8').trim(),expected);
 }
 async function finish(){
  await note('Both scripts passed on Python.org and Playwright. No form was submitted.',3300);
  video.kill('SIGINT');await done;
 }
 return {start,note,terminal,finish};
};
