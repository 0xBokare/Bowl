'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const {raster}=require('../scripts/icon.cjs'),{vectors}=require('../scripts/bowl-art.cjs');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
test('Bowl vector variants and deterministic transparent raster sizes',()=>{
 for(const [name,svg] of Object.entries(vectors()))assert.equal(read(name),svg,name);
 for(const n of [16,24,32,48,64,128,256,512]){
  const png=raster(n);assert.equal(png.subarray(1,4).toString(),'PNG');assert.equal(png.readUInt32BE(16),n);assert.equal(png.readUInt32BE(20),n);
 }
 assert.match(read('src/renderer/assets/icon.svg'),/<title>Bowl<\/title>/);assert.match(read('README.md'),/docs\/branding\/approved-logo\.svg/);
});
test('Bowl display identity preserves stable source and packaged bootstrap aliases',()=>{
 const p=require('../package.json'),l=require('../package-lock.json');
 assert.equal(p.version,'0.0.1');assert.equal(p.name,'0xowl');assert.equal(p.productName,'zero-brouser');assert.equal(p.displayName,'Bowl');
 assert.equal(l.name,p.name);assert.equal(l.packages[''].name,p.name);
 assert.match(read('src/main.cjs'),/app\.setName\('Bowl'\)/);assert.match(read('scripts/package-linux.cjs'),/productName:'Zero Brouser'/);
 assert.match(read('scripts/package-linux.cjs'),/Name=Bowl/);assert.match(read('scripts/package-linux.cjs'),/Bowl-/);
 assert.match(read('src/renderer/index.html'),/<title>Bowl<\/title>/);
});
test('Bowl Console prompt is distinct from System Terminal',()=>{
 assert.match(read('src/renderer/terminal/TerminalPanel.tsx'),/bowl >/);
 assert.match(read('src/renderer/terminal/TerminalWorkspace.tsx'),/>Bowl Console</);
 assert.match(read('src/renderer/terminal/TerminalWorkspace.tsx'),/>System Terminal</);
 assert.match(read('src/renderer/automation/AutomationPanel.tsx'),/>Bowl Automation Server</);
});
test('16px bowl icon has transparent padding, rim and contrasting curved silhouette',()=>{
 const png=raster(16);assert.deepEqual(png,raster(16));let pos=8,idat=[];
 while(pos<png.length){const n=png.readUInt32BE(pos),kind=png.toString('ascii',pos+4,pos+8);if(kind==='IDAT')idat.push(png.subarray(pos+8,pos+8+n));pos+=n+12;}
 const raw=zlib.inflateSync(Buffer.concat(idat));const alpha=(x,y)=>raw[y*65+1+x*4+3];
 for(let i=0;i<16;i++){assert.equal(alpha(i,0),0);assert.equal(alpha(i,15),0);}
 let opaque=0;for(let y=0;y<16;y++)for(let x=0;x<16;x++)if(alpha(x,y)>200)opaque++;
 assert(opaque>=55&&opaque<=150);assert(alpha(8,3)>80);assert(alpha(8,10)>200);assert(alpha(1,12)<30);
});
