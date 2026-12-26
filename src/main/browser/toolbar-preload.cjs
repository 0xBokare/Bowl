'use strict';
const {contextBridge,ipcRenderer}=require('electron');
const invoke=(op,arg)=>ipcRenderer.invoke('bowl:panel',op,arg);
contextBridge.exposeInMainWorld('zero',{
 panel:invoke,command:line=>invoke('command',line),downloads:action=>invoke('downloads',action),
 onDownloadsChanged:fn=>{const listener=()=>fn();ipcRenderer.on('zero:downloads-changed',listener);return ()=>ipcRenderer.removeListener('zero:downloads-changed',listener);}
});
