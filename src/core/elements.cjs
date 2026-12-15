'use strict';
const {guard,CommandError}=require('./commands.cjs');
const selector='input:not([type=hidden]),textarea,button,a[href],select,[contenteditable=true],[role=button],[role=checkbox],[role=textbox],[role=radio],[role=combobox]';
function check(t,doc,signal){guard(signal);if(t.refs.document!==doc)throw new CommandError('STALE','Document changed; scan again');}
async function send(t,doc,signal,method,args={}){check(t,doc,signal);const result=await t.view.webContents.debugger.sendCommand(method,args);check(t,doc,signal);return result;}
async function world(t,doc,signal){const d=t.view.webContents.debugger;if(!d.isAttached())d.attach('1.3');const tree=await send(t,doc,signal,'Page.getFrameTree');const frameId=tree.frameTree.frame.id;const {executionContextId}=await send(t,doc,signal,'Page.createIsolatedWorld',{frameId,worldName:'zero-inspection'});return {frameId,contextId:executionContextId};}
async function withNode(t,row,doc,signal,fn){const d=t.view.webContents.debugger;const {object}=await send(t,doc,signal,'DOM.resolveNode',{backendNodeId:row.backendNodeId,executionContextId:row.contextId});if(!object.objectId)throw new CommandError('STALE','Element detached');try{return await fn(object.objectId);}finally{await d.sendCommand('Runtime.releaseObject',{objectId:object.objectId}).catch(()=>{});}}
async function call(t,doc,signal,objectId,functionDeclaration,args=[]){const r=await send(t,doc,signal,'Runtime.callFunctionOn',{objectId,functionDeclaration,arguments:args.map(value=>({value})),returnByValue:true});if(r.exceptionDetails)throw new CommandError('STALE','Element inspection failed');return r.result.value;}
const inspect=function(scroll){if(!this.isConnected||this.ownerDocument!==document)return {connected:false};if(scroll)this.scrollIntoView({block:'center',inline:'center',behavior:'instant'});const r=this.getBoundingClientRect(),s=getComputedStyle(this);const x=r.left+r.width/2,y=r.top+r.height/2;const hit=document.elementFromPoint(x,y);return {connected:true,tag:this.localName,visible:!!(r.width&&r.height&&this.getClientRects().length&&s.visibility==='visible'&&s.display!=='none'&&Number(s.opacity)>0),enabled:!this.matches(':disabled,[aria-disabled=true]')&&!this.closest('[inert],[aria-disabled=true]'),readOnly:!!this.readOnly,sensitive:!!this.matches('input[type=password],input[type=file],input[autocomplete*=password],input[autocomplete=one-time-code],input[autocomplete*=cc-]'),inputType:this.getAttribute('type')||'',rect:{x:r.x,y:r.y,width:r.width,height:r.height},x,y,hit:!!hit&&(hit===this||this.contains(hit))};}.toString();
async function scan(t,limit,signal){const token=t.refs.begin(),doc=token.document;const {frameId,contextId}=await world(t,doc,signal);await send(t,doc,signal,'DOM.enable');const root=await send(t,doc,signal,'DOM.getDocument',{depth:0});const result=await send(t,doc,signal,'DOM.querySelectorAll',{nodeId:root.root.nodeId,selector});const rows=[];for(const nodeId of result.nodeIds.slice(0,limit)){const desc=await send(t,doc,signal,'DOM.describeNode',{nodeId});const row={backendNodeId:desc.node.backendNodeId,contextId};const meta=await withNode(t,row,doc,signal,id=>call(t,doc,signal,id,inspect,[false]));if(!meta.connected)continue;const ax=await send(t,doc,signal,'Accessibility.getPartialAXTree',{nodeId,fetchRelatives:false});const a=ax.nodes[0];rows.push({...row,...meta,frameId,name:String(a?.name?.value||'').slice(0,200),type:a?.role?.value||meta.tag});}return {elements:t.refs.commit(token,rows),totalCandidates:result.nodeIds.length,limit};}
async function action(t,verb,target,value,signal,approve){const doc=t.refs.document,row=t.refs.resolve(target);await approve(t,verb,signal);check(t,doc,signal);
return withNode(t,row,doc,signal,async id=>{const meta=await call(t,doc,signal,id,inspect,[verb!=='highlight']);if(!meta.connected||!meta.visible||!meta.enabled||meta.sensitive)throw new CommandError('UNAVAILABLE','Element unavailable or sensitive');
if(verb==='highlight'){await send(t,doc,signal,'Overlay.enable');await send(t,doc,signal,'Overlay.highlightNode',{backendNodeId:row.backendNodeId,highlightConfig:{contentColor:{r:0,g:255,b:136,a:0.25},borderColor:{r:0,g:255,b:136,a:1}}});return 'Highlighted';}
// The DevTools overlay can consume pointer input; dismiss it before interacting.
await send(t,doc,signal,'Overlay.hideHighlight');
if(verb==='focus'||verb==='fill'||verb==='clear'){if(verb!=='focus'&&(meta.readOnly||!['input','textarea'].includes(meta.tag)||meta.tag==='input'&&!['','text','email','search','tel','url'].includes(meta.inputType.toLowerCase())))throw new CommandError('UNAVAILABLE','Not a supported editable text field');await send(t,doc,signal,'DOM.focus',{backendNodeId:row.backendNodeId});if(verb==='focus'){if(!await call(t,doc,signal,id,'function(){return this.isConnected&&document.activeElement===this}'))throw new CommandError('UNAVAILABLE','Element did not receive focus');return 'Focused';}const focused=await call(t,doc,signal,id,'function(){return this.isConnected&&document.activeElement===this&&!this.readOnly&&!this.disabled}');if(!focused)throw new CommandError('STALE','Focus changed');await keyPair(t,doc,signal,{key:'a',code:'KeyA',windowsVirtualKeyCode:65,modifiers:2});if(!await call(t,doc,signal,id,'function(){return this.isConnected&&document.activeElement===this&&!this.readOnly&&!this.disabled}'))throw new CommandError('STALE','Focus changed before input');if(verb==='clear'||value===''){await keyPair(t,doc,signal,{key:'Backspace',code:'Backspace',windowsVirtualKeyCode:8});}else await send(t,doc,signal,'Input.insertText',{text:value});const expected=verb==='clear'?'':value;await verify(t,doc,signal,()=>call(t,doc,signal,id,'function(expected){return this.isConnected&&document.activeElement===this&&this.value===expected}',[expected]),'Field value did not match requested input');return {dispatched:true,verified:'field-value'};}
if(!meta.hit)throw new CommandError('UNAVAILABLE','Element center is obscured or outside viewport');const w=t.view.webContents;const zoom=w.getZoomFactor();const x=Math.round(meta.x*zoom),y=Math.round(meta.y*zoom),origin=t.screenOrigin();const mouse={x,y,globalX:origin.x+x,globalY:origin.y+y};w.focus();check(t,doc,signal);if(verb==='hover'){w.sendInputEvent({type:'mouseMove',...mouse});return 'Hover dispatched';}if(verb==='check'||verb==='uncheck'){const state=await call(t,doc,signal,id,'function(){return this.matches("input[type=checkbox]")?this.checked:null}');if(state===null)throw new CommandError('UNAVAILABLE','Not a native checkbox');if(state===(verb==='check'))return 'Already in desired state';}
// Native compositor gesture, not a DOM click. Check the target immediately before dispatch.
const fresh=await call(t,doc,signal,id,inspect,[false]);
if(!fresh.connected||!fresh.hit||!fresh.visible||!fresh.enabled||fresh.sensitive||fresh.x!==meta.x||fresh.y!==meta.y)throw new CommandError('STALE','Element moved or changed');
if(verb==='double-click'){
  // A compositor tapCount of two emits two independent single clicks.
  // Explicit native mouse pairs preserve Chromium's click-count metadata.
  for(let count=1;count<=2;count++){
    const current=await call(t,doc,signal,id,inspect,[false]);
    if(!current.connected||!current.hit||!current.visible||!current.enabled||current.sensitive||current.x!==meta.x||current.y!==meta.y)throw new CommandError('STALE','Double-click target changed');
    await mousePair(t,doc,signal,meta,count);
  }
}else{
  await send(t,doc,signal,'Input.synthesizeTapGesture',{x:meta.x,y:meta.y,gestureSourceType:'mouse',tapCount:1});
}
if(verb==='check'||verb==='uncheck')await verify(t,doc,signal,()=>call(t,doc,signal,id,'function(expected){return this.isConnected&&this.checked===expected}',[verb==='check']),'Checkbox state did not change as requested');
return {dispatched:true,verified:['check','uncheck'].includes(verb)?'checkbox-state':null};});}
async function mousePair(t,doc,signal,point,clickCount){
  check(t,doc,signal);
  const d=t.view.webContents.debugger;
  const args={x:point.x,y:point.y,button:'left',pointerType:'mouse',clickCount};
  try{await d.sendCommand('Input.dispatchMouseEvent',{...args,type:'mousePressed',buttons:1});}
  finally{if(t.refs.document===doc&&d.isAttached())await d.sendCommand('Input.dispatchMouseEvent',{...args,type:'mouseReleased',buttons:0});}
  check(t,doc,signal);
}
async function keyPair(t,doc,signal,key){
  check(t,doc,signal);
  const d=t.view.webContents.debugger;
  try{await d.sendCommand('Input.dispatchKeyEvent',{type:'rawKeyDown',...key});}
  finally{if(t.refs.document===doc&&d.isAttached())await d.sendCommand('Input.dispatchKeyEvent',{type:'keyUp',...key,modifiers:0});}
  check(t,doc,signal);
}
async function verify(t,doc,signal,predicate,message){
  for(let i=0;i<20;i++){check(t,doc,signal);if(await predicate())return;await new Promise(r=>setTimeout(r,50));}
  throw new CommandError('EFFECT_UNVERIFIED',message);
}
async function wait(t,target,signal){const doc=t.refs.document,row=t.refs.resolve(target);for(;;){const meta=await withNode(t,row,doc,signal,id=>call(t,doc,signal,id,inspect,[false]));if(!meta.connected)throw new CommandError('STALE','Element detached');if(meta.visible&&meta.enabled)return 'Element ready';await new Promise(resolve=>setTimeout(resolve,100));check(t,doc,signal);}}
module.exports={scan,action,world,send,wait};