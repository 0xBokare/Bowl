'use strict';
const fs=require('node:fs'),path=require('node:path');
const {world,send,call,inspect,assertSemanticIdentity}=require('../../core/elements.cjs');
const {error}=require('../../core/protocol/schemas.cjs');
const {safeExport,MAX_EXPORT}=require('../safe-export.cjs');

function files(paths){
 if(!paths.length||paths.length>8||new Set(paths).size!==paths.length)throw error('INVALID_REQUEST');
 let bytes=0;
 return paths.map(p=>{
  if(!path.isAbsolute(p)||/[\p{C}]/u.test(p))throw error('INVALID_REQUEST');
  const st=fs.lstatSync(p);
  if(!st.isFile()||(bytes+=st.size)>32*1024*1024)throw error('PAYLOAD_TOO_LARGE');
  return [st.dev,st.ino,st.size,st.mtimeMs,st.ctimeMs];
 });
}
function clip(rect){
 const {x,y,width,height}=rect;
 if(![x,y,width,height].every(Number.isFinite)||x<0||y<0||width<1||height<1||width>8192||height>16000||width*height>12000000)throw error('PAYLOAD_TOO_LARGE');
 return {x,y,width,height,scale:1};
}
async function chooseMapped(dialog,owner,origin,id,ids,signal){
 const choice=await dialog.showOpenDialog(owner,{title:'Choose ID.ext for '+origin+' · #'+id,properties:['openFile','multiSelections']});
 if(choice.canceled||signal.aborted)throw error('USER_DENIED');
 if(ids.length>100||!ids.length||choice.filePaths.length!==ids.length)throw error('INVALID_REQUEST');
 const result=new Map();
 for(const file of choice.filePaths){
  const {name,ext}=path.parse(file);
  if(!ids.includes(name)||result.has(name)||!/^\.[a-zA-Z0-9]{1,12}$/.test(ext)||fs.realpathSync(file)!==file)throw error('INVALID_REQUEST');
  result.set(name,{file,identity:files([file])});
 }
 for(let i=0;i<ids.length;i+=6){
  const detail=[origin+' · #'+id+' · files can upload immediately',...ids.slice(i,i+6).map(key=>key+' → '+result.get(key).file)].join('\n');
  const answer=await dialog.showMessageBox(owner,{signal,title:'Review mapped uploads',message:'Share these files for the listed records?',detail,type:'warning',buttons:['Deny','Approve listed files'],defaultId:0,cancelId:0});
  if(signal.aborted||answer.response!==1)throw error('USER_DENIED');
 }
 return result;
}
async function perform({method,p,mapped,t,scope,row,signal,check,dialog,owner,label,requestDownload,verify}){
 const doc=scope.documentId;
 const request=(name,params)=>send(t,doc,signal,name,params);
 async function allow(message,detail){
  check();
  const result=await dialog.showMessageBox(owner,{signal,type:'warning',title:'Bowl document operation',message,
   detail:['Unverified client: '+label,'Tab '+t.id+' · '+scope.origin,detail].join('\n'),buttons:['Deny','Allow once'],cancelId:0,defaultId:0});
  check();if(result.response!==1)throw error('USER_DENIED');
 }
 if(method==='page.download'||method==='page.downloadVerified'){
  let u;try{u=new URL(p.url);}catch{throw error('INVALID_REQUEST');}
  if(u.origin!==scope.origin||u.username||u.password||!['http:','https:'].includes(u.protocol)||u.search||u.hash)throw error('TARGET_NOT_AUTHORIZED');
  if(method==='page.downloadVerified'){
   await allow('Download and verify saved bytes?',u.href+'\nChoose a new destination. Return the suggested filename and byte count only.');
   check();
   try{const result=await requestDownload(t,u.href,signal,check);check();return result;}
   catch{check();throw error('ELEMENT_NOT_INTERACTABLE');}
  }
  await allow('Request this download?',u.href+'\nChoose the destination in Downloads. This request does not verify completion.');
  check();requestDownload(t,u.href);return {requested:true};
 }
 const frame=await world(t,doc,signal);
 if(method==='page.attach'){
  const resolve=async()=>{
   const result=await request('Runtime.callFunctionOn',{executionContextId:frame.contextId,arguments:[{value:p.fieldId}],
    functionDeclaration:function(id){
     const nodes=Array.from(document.querySelectorAll('input[type=file]')).filter(e=>e.id===id);
     const e=nodes[0];
     if(nodes.length!==1||document.getElementById(id)!==e||e.matches(':disabled')||e.webkitdirectory||e.files.length||
        !e.checkVisibility({opacityProperty:true,visibilityProperty:true})||e.closest('[inert],[hidden],[aria-hidden=true]'))return null;
     const r=e.getBoundingClientRect();
     return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===e?e:null;
    }.toString()});
   const objectId=result.result?.objectId;
   if(!objectId)throw error('ELEMENT_NOT_INTERACTABLE');
   try{
    const {node}=await request('DOM.describeNode',{objectId});
    return {backendNodeId:node.backendNodeId,multiple:await call(t,doc,signal,objectId,function(){return this.multiple;}.toString())};
   }finally{await t.contents.debugger.sendCommand('Runtime.releaseObject',{objectId}).catch(()=>{});}
  };
  const field=await resolve();
  const choice=mapped?{filePaths:[mapped.file]}:await dialog.showOpenDialog(owner,{title:'Choose files for '+scope.origin+' · #'+p.fieldId,properties:field.multiple?['openFile','multiSelections']:['openFile']});
  check();if(choice.canceled)throw error('USER_DENIED');
  const paths=choice.filePaths,identity=files(paths);
  if(!field.multiple&&paths.length>1)throw error('INVALID_REQUEST');
  if(mapped&&(fs.realpathSync(mapped.file)!==mapped.file||JSON.stringify(mapped.identity)!==JSON.stringify(identity)))throw error('STALE_ELEMENT');
  if(!mapped)await allow('Share files with this page immediately?', 'Field #'+p.fieldId+'\n'+paths.join('\n')+'\nThe website may upload them as soon as you allow.');
  if(verify){await verify();check();}
  if(JSON.stringify(await resolve())!==JSON.stringify(field)||JSON.stringify(files(paths))!==JSON.stringify(identity))throw error('STALE_ELEMENT');
  await request('DOM.setFileInputFiles',{backendNodeId:field.backendNodeId,files:paths});check();
  const {object}=await request('DOM.resolveNode',{backendNodeId:field.backendNodeId,executionContextId:frame.contextId});
  if(!object.objectId)throw error('STALE_ELEMENT');
  try{
   const same=await call(t,doc,signal,object.objectId,function(id,expected){
    return this.isConnected&&document.getElementById(id)===this&&this.files?.length===expected.length&&
     expected.every(([name,size],i)=>this.files[i].name===name&&this.files[i].size===size);
   }.toString(),[p.fieldId,paths.map((file,i)=>[path.basename(file),identity[i][2]])]);
   if(!same)throw error('ELEMENT_NOT_INTERACTABLE');
  }finally{await t.contents.debugger.sendCommand('Runtime.releaseObject',{objectId:object.objectId}).catch(()=>{});}
  check();return {count:paths.length};
 }
 if((p.format==='element')!==!!row||p.format!=='element'&&p.ref)throw error('INVALID_REQUEST');
 const ext=p.format==='pdf'?'pdf':'png';
 const blocked=async()=>{
  const r=await request('Runtime.callFunctionOn',{executionContextId:frame.contextId,returnByValue:true,
   functionDeclaration:function(){
    const roots=[document];let budget=50000;
    while(roots.length){
     const root=roots.pop();
     const walker=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT);
     for(let e=walker.nextNode();e;e=walker.nextNode()){
      if(--budget<0||e.matches('iframe,frame,object,embed,webview,input[type=password],input[type=file],input[autocomplete*="cc-" i],input[autocomplete*="password" i],input[autocomplete*="one-time-code" i]'))return true;
      if(e.shadowRoot)roots.push(e.shadowRoot);
     }
    }
    return false;
   }.toString()});
  if(r.result?.value!==false)throw error('TARGET_NOT_AUTHORIZED');
 };
 await blocked();
 await allow('Save '+p.format+' evidence?', 'The file may include private information outside the viewport. Review the whole page before saving.');
 const choice=await dialog.showSaveDialog(owner,{title:'Save reviewed evidence',defaultPath:'bowl-'+(ext==='pdf'?'evidence':p.format)+'.'+ext,filters:[{name:ext,extensions:[ext]}]});
 check();if(choice.canceled||!choice.filePath)throw error('USER_DENIED');
 if(path.extname(choice.filePath).toLowerCase()!=='.'+ext)throw error('INVALID_REQUEST');
 await blocked();
 const {cssContentSize}=await request('Page.getLayoutMetrics');
 const bounds=clip(cssContentSize);
 let data;
 if(ext==='pdf')data=await t.contents.printToPDF({printBackground:true});
 else{
  let area=bounds;
  if(row){
   const {object}=await request('DOM.resolveNode',{backendNodeId:row.backendNodeId,executionContextId:frame.contextId});
   if(!object.objectId)throw error('STALE_ELEMENT');
   try{
    const meta=await call(t,doc,signal,object.objectId,inspect,[false]);
    if(!meta.connected||!meta.visible||meta.sensitive||meta.protocolRestrictedName)throw error('STALE_ELEMENT');
    const ax=await request('Accessibility.getPartialAXTree',{backendNodeId:row.backendNodeId,fetchRelatives:false});
    assertSemanticIdentity(row,ax.nodes[0],meta.tag);
    const rect=await call(t,doc,signal,object.objectId,function(){
     if(!this.isConnected||!this.checkVisibility({opacityProperty:true,visibilityProperty:true}))return null;
     const r=this.getBoundingClientRect();return {x:r.left+scrollX,y:r.top+scrollY,width:r.width,height:r.height};
    }.toString());
    if(!rect)throw error('STALE_ELEMENT');area=clip(rect);
   }finally{await t.contents.debugger.sendCommand('Runtime.releaseObject',{objectId:object.objectId}).catch(()=>{});}
  }
  const result=await request('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:area});
  data=Buffer.from(result.data,'base64');
 }
 check();await blocked();
 if(!data.length||data.length>MAX_EXPORT)throw error('PAYLOAD_TOO_LARGE');
 await safeExport(choice.filePath,data,check);return {saved:true};
}
module.exports={chooseMapped,perform,clip,files};
