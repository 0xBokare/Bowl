'use strict';
// Called only for synthetic, signed-out scenes on the CI virtual display.
const {spawn}=require('node:child_process');
const path=require('node:path');
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
module.exports=async function record(win,folder,name,title){
 if(process.env.BOWL_CORE_CAPTURE!=='1')return async()=>{};
 const r=win.getBounds();
 const child=spawn('ffmpeg',['-nostdin','-loglevel','error','-y','-f','x11grab','-framerate','12',
  '-video_size',r.width+'x'+r.height,'-i',process.env.DISPLAY+'+'+Math.max(0,r.x)+','+Math.max(0,r.y),
  '-vf',"pad=ceil(iw/2)*2:ceil(ih/2)*2+56:0:0:color=0x161b22,drawtext=font=DejaVuSans:fontsize=20:fontcolor=white:x=20:y=h-36:text='"+title+"'",
  '-c:v','libx264','-preset','ultrafast','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',path.join(folder,name+'.mp4')],{stdio:'inherit'});
 const done=new Promise(resolve=>child.once('close',resolve));
 await wait(1100);
 return async()=>{await wait(1500);child.kill('SIGINT');await done;};
};
