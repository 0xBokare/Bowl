'use strict';
// Deterministic original Zero icon rasterizer; no external binary or font dependency.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const n=512,raw=Buffer.alloc((n*4+1)*n);
function crc32(bytes){let c=0xffffffff;for(const b of bytes){c^=b;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
function chunk(name,data){const type=Buffer.from(name),body=Buffer.concat([type,data]),out=Buffer.alloc(data.length+12);out.writeUInt32BE(data.length,0);body.copy(out,4);out.writeUInt32BE(crc32(body),out.length-4);return out;}
function rounded(x,y,inset,r){const a=Math.max(inset+r-x,0,x-(n-inset-r)),b=Math.max(inset+r-y,0,y-(n-inset-r));return Math.hypot(a,b)<=r;}
function pixel(x,y){if(!rounded(x,y,8,108))return [0,0,0,0];if(!rounded(x,y,16,100))return [48,54,61,255];const d=Math.hypot(x-256,y-256),t=Math.max(0,Math.min(1,((x-155)*202+(y-357)*-202)/(2*202*202))),slash=Math.hypot(x-(155+202*t),y-(357-202*t));return Math.abs(d-137)<=24||slash<=21?[0,255,136,255]:[13,17,23,255];}
for(let y=0;y<n;y++)for(let x=0;x<n;x++){let p=[0,0,0,0];for(const a of [.25,.75])for(const b of [.25,.75]){const q=pixel(x+a,y+b);for(let i=0;i<4;i++)p[i]+=q[i];}const o=y*(n*4+1)+1+x*4;for(let i=0;i<4;i++)raw[o+i]=Math.round(p[i]/4);}
const header=Buffer.alloc(13);header.writeUInt32BE(n,0);header.writeUInt32BE(n,4);header[8]=8;header[9]=6;
const target=path.resolve(__dirname,'../src/assets/zero-icon.png');fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',zlib.deflateSync(raw,{level:9})),chunk('IEND',Buffer.alloc(0))]));
