'use strict';
const {app,BrowserWindow}=require('electron'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
const input=path.resolve(process.argv[2]),output=path.resolve(process.argv[3]);
app.whenReady().then(async()=>{const w=new BrowserWindow({width:1360,height:900,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false}});for(const name of (process.argv.length>4?process.argv.slice(4):['asset-sheet','launcher','browser-readme'])){
 await w.loadFile(path.join(input,name+'.html'));await w.webContents.executeJavaScript('Promise.all([...document.images].filter(i=>i.src.startsWith("data:")).map(i=>i.decode()))');await w.webContents.executeJavaScript('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))');
 execFileSync('scrot',['-o',path.join(output,name+'.png')]);assert(fs.statSync(path.join(output,name+'.png')).size>1000);
 console.log('BOWL_ASSET_CAPTURE '+name);
}w.destroy();app.quit();}).catch(e=>{console.error(e);app.exit(1);});
