'use strict';
const {randomUUID}=require('node:crypto');
const {CommandError}=require('./commands.cjs');
const selector='input:not([type=hidden]),textarea,button,a[href],select,form,[contenteditable]:not([contenteditable=false]),[role=button],[role=checkbox],[role=textbox],[role=radio],[role=combobox],[role=link],[role=switch],[role=menuitem],[role=tab],[role=slider],[role=spinbutton],[role=listbox],[role=option]';
// Native field calls never target links or buttons. Keep the same candidate
// set for listing, preflight, lookup and the final identity check.
const fieldSelector='input:not([type=hidden]),textarea,select,[role=checkbox],[role=textbox],[role=combobox]';
function selectorFor(tab,signal){
 return signal&&tab.fieldScriptSignal===signal?fieldSelector:selector;
}
// Runs only in a fixed isolated world. Walk at most 12,000 elements and open roots.
function discover(selector,limit){
 const roots=[document],rows=[];let visited=0,rootLimit=false;
 while(roots.length&&visited<12000&&rows.length<limit){
  const root=roots.shift(),walker=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT);
  for(let node=walker.nextNode();node&&visited<12000&&rows.length<limit;node=walker.nextNode()){
   visited++;if(node.matches(selector))rows.push(node);
   if(node.shadowRoot){if(roots.length<256)roots.push(node.shadowRoot);else rootLimit=true;}
  }
 }
 rows.zeroTruncated=rootLimit||visited>=12000||rows.length>=limit||roots.length>0;
 return rows;
}
function flatten(tree,rootOrigin,parentSupported=true,out=[]){
 const f=tree.frame,origin=f.securityOrigin||'';
 const supported=parentSupported&&origin===rootOrigin&&/^https?:\/\//.test(origin);
 out.push({frameId:f.id,loaderId:f.loaderId,origin,main:out.length===0,supported});
 for(const child of tree.childFrames||[])flatten(child,rootOrigin,supported,out);
 return out;
}
async function frames(t,doc,signal,send){
 const d=t.view.webContents.debugger;if(!d.isAttached())d.attach('1.3');
 await send(t,doc,signal,'Page.enable');
 const {frameTree}=await send(t,doc,signal,'Page.getFrameTree');
 // send() checks the document before and after the CDP request.
 t.inspectionRoot={document:doc,id:frameTree.frame.id};
 return flatten(frameTree,frameTree.frame.securityOrigin);
}
async function listFrames(t,doc,signal,send){
 const rows=await frames(t,doc,signal,send);
 // OOPIFs can be omitted by the top-level CDP session. Electron's frame tree
 // supplies diagnostic entries only; no cross-origin target attachment.
 const counts=new Map();for(const row of rows)counts.set(row.origin,(counts.get(row.origin)||0)+1);
 for(const f of t.view.webContents.mainFrame.framesInSubtree||[]){
   let origin;try{origin=new URL(f.url).origin;}catch{continue;}
   const n=counts.get(origin)||0;if(n){counts.set(origin,n-1);continue;}
   rows.push({frameId:null,loaderId:null,origin,main:false,supported:false});
 }
 t.frameCatalog={document:doc,rows:rows.map(row=>({...row,id:'@f-'+randomUUID()}))};
 return t.frameCatalog.rows.map(({frameId,loaderId,...row})=>({...row,selected:t.frameSelection?t.frameSelection.frameId===frameId:row.main}));
}
function selectFrame(t,target){
 const row=t.frameCatalog?.document===t.refs.document&&t.frameCatalog.rows.find(r=>r.id===target);
 if(!row)throw new CommandError('STALE','Frame reference expired; run frame list');
 if(!row.supported)throw new CommandError('UNSUPPORTED_FRAME','Only same-origin, non-opaque frames are supported');
 t.frameSelection=row.main?null:row;t.refs.begin();return {selected:row.id,origin:row.origin};
}
async function resolveFrame(t,doc,signal,send){
 const rows=await frames(t,doc,signal,send);
 if(!t.frameSelection)return rows[0];
 const row=rows.find(r=>r.frameId===t.frameSelection.frameId&&r.loaderId===t.frameSelection.loaderId&&r.supported);
 if(!row)throw new CommandError('STALE','Selected frame changed; reset frame context');
 return row;
}
function resetFrame(t){t.frameSelection=null;t.frameCatalog=null;t.refs.begin();return {selected:'main'};}
module.exports={selector,selectorFor,discover,flatten,listFrames,selectFrame,resolveFrame,resetFrame};
