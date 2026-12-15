'use strict';
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('attemptUnauthorized',async()=>{
  try{await ipcRenderer.invoke('zero:command','tab new');return 'Unexpectedly permitted';}
  catch(error){return error.message;}
});
