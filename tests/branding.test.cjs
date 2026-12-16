'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {raster}=require('../scripts/icon.cjs');
const root=path.resolve(__dirname,'..'),read=f=>fs.readFileSync(path.join(root,f),'utf8');
test('0xBrowser icon raster sizes and editable vector are present',()=>{for(const n of [16,32,48,64,128,256,512]){const png=raster(n);assert.equal(png.subarray(1,4).toString(),'PNG');assert.equal(png.readUInt32BE(16),n);assert.equal(png.readUInt32BE(20),n);}assert.match(read('src/renderer/assets/icon.svg'),/<title>0xBrowser<\/title>/);});
test('public branding retains existing internal packaging and profile identity pending native compatibility review',()=>{assert.equal(require('../package.json').version,'0.0.1');assert.equal(require('../package.json').name,'zero-brouser');assert.match(read('scripts/package-linux.cjs'),/productName:'Zero Brouser'/);assert.match(read('scripts/package-linux.cjs'),/Name=0xBrowser/);assert.match(read('scripts/package-linux.cjs'),/0xBrowser-/);assert.match(read('src/renderer/index.html'),/<title>0xBrowser<\/title>/);});
