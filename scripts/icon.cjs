'use strict';
// Deterministic original 0xOwl rasterizer, matching the editable SVG.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
function crc32(bytes){let c=0xffffffff;for(const b of bytes){c^=b;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
function chunk(name,data){const type=Buffer.from(name),body=Buffer.concat([type,data]),out=Buffer.alloc(data.length+12);out.writeUInt32BE(data.length,0);body.copy(out,4);out.writeUInt32BE(crc32(body),out.length-4);return out;}
function sdRound(x,y,x0,y0,w,h,r){const qx=Math.abs(x-x0-w/2)-(w/2-r),qy=Math.abs(y-y0-h/2)-(h/2-r);return Math.hypot(Math.max(qx,0),Math.max(qy,0))+Math.min(Math.max(qx,qy),0)-r;}
function segment(x,y,x0,y0,x1,y1){const dx=x1-x0,dy=y1-y0,t=Math.max(0,Math.min(1,((x-x0)*dx+(y-y0)*dy)/(dx*dx+dy*dy)));return Math.hypot(x-x0-t*dx,y-y0-t*dy);}
function pixel(x,y){if(sdRound(x,y,1,1,78,78,17)>0)return [0,0,0,0];const left=Math.abs(sdRound(x,y,12,17,23,32,11.5))<=2.75,slash=segment(x,y,19,39,28,27)<=1.75,right=Math.abs(Math.hypot(x-55,y-33)-14)<=2.75,beak=Math.min(segment(x,y,34,52,46,66),segment(x,y,46,52,34,66))<=2.75;if(left||slash||right||beak)return [0,255,136,255];return [13,17,23,255];}
function raster(n){const raw=Buffer.alloc((n*4+1)*n);for(let y=0;y<n;y++)for(let x=0;x<n;x++){let p=[0,0,0,0];for(const a of [.125,.375,.625,.875])for(const b of [.125,.375,.625,.875]){const q=pixel((x+a)*80/n,(y+b)*80/n);for(let i=0;i<4;i++)p[i]+=q[i];}const o=y*(n*4+1)+1+x*4;for(let i=0;i<4;i++)raw[o+i]=Math.round(p[i]/16);}
const header=Buffer.alloc(13);header.writeUInt32BE(n,0);header.writeUInt32BE(n,4);header[8]=8;header[9]=6;return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',zlib.deflateSync(raw,{level:9})),chunk('IEND',Buffer.alloc(0))]);}
function generate(){const dir=path.resolve(__dirname,'../src/assets');fs.mkdirSync(dir,{recursive:true});for(const size of [16,32,48,64,128,256,512]){const png=raster(size);fs.writeFileSync(path.join(dir,'0xowl-'+size+'.png'),png);if(size===512)fs.writeFileSync(path.join(dir,'zero-icon.png'),png);}}
if(require.main===module)generate();
module.exports={raster};
