'use strict';
const {world,send}=require('../../core/elements.cjs');
const {error}=require('../../core/protocol/schemas.cjs');

// Fixed isolated-world traversal. Never return attributes, raw markup or form values.
function snapshot(image){
 const forbidden='iframe,frame,object,embed,webview,input[type=password],input[type=file],input[autocomplete*="cc-" i],input[autocomplete*="password" i],input[autocomplete*="one-time-code" i]';
 if(image)return {blocked:!!document.querySelector(forbidden)};
 let remaining=6000,budget=48000,incomplete=false;
 const allowed=new Set('article section main header footer nav div p span pre code ul ol li dl dt dd table caption thead tbody tfoot tr th td h1 h2 h3 h4 h5 h6 b strong i em br blockquote'.split(' '));
 function visit(node,depth){
  if(--remaining<0||depth>48||budget<=0){incomplete=true;return '';}
  if(node.nodeType===3){
   const s=node.data.slice(0,budget);if(s.length<node.length)incomplete=true;
   budget-=s.length;
   return s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  }
  if(node.nodeType!==1)return '';
  if(node.matches(forbidden+',script,style,noscript,template,input,select,textarea,svg,canvas,video,audio,[hidden],[aria-hidden=true],[contenteditable],[inert]')||node.shadowRoot){
   incomplete=true;return '';
  }
  const css=getComputedStyle(node);
  if(css.display==='none'||css.visibility!=='visible'||css.opacity==='0'||css.contentVisibility==='hidden'){incomplete=true;return '';}
  const tag=allowed.has(node.localName)?node.localName:'div';
  let body='';
  for(let c=node.firstChild;c;c=c.nextSibling){
   if(remaining<=0||budget<=0){incomplete=true;break;}
   body+=visit(c,depth+1);
  }
  return tag==='br'?'<br>':'<'+tag+'>'+body+'</'+tag+'>';
 }
 const data='<!doctype html><html><head><meta charset="utf-8"></head><body>'+visit(document.body,0)+'</body></html>';
 return {data,incomplete};
}
function responses(network,start,frame,origin){
 if(network?.mode!=='capturing'||!start||!frame.loaderId||!frame.frameId)throw error('TARGET_NOT_AUTHORIZED');
 const rows=network.rows.filter(r=>r.id>=start&&r.frameId===frame.frameId&&r.loaderId===frame.loaderId&&
  r.origin===origin&&r.documentOrigin===origin&&['XHR','Fetch'].includes(r.type));
 const data=rows.map(({id,method,status,state,type})=>({id,method,status,state,type}));
 return {format:'responses',data:JSON.stringify(data),incomplete:network.dropped>0||rows.some(r=>!r.status||r.state!=='finished')};
}
async function capture(t,scope,format,signal,check){
 const doc=scope.documentId,frame=await world(t,doc,signal);check();
 if(format==='responses')return responses(t.network,scope.networkStart,frame,scope.origin);
 const inspect=async()=>{
  const r=await send(t,doc,signal,'Runtime.callFunctionOn',{executionContextId:frame.contextId,functionDeclaration:snapshot.toString(),arguments:[{value:format==='png'}],returnByValue:true});
  check();
  if(!r.result?.value||r.result.value.blocked)throw error('TARGET_NOT_AUTHORIZED');
  return r.result.value;
 };
 const result=await inspect();
 if(format==='html'){
  if(Buffer.byteLength(JSON.stringify(result))>230000)throw error('PAYLOAD_TOO_LARGE');
  return {format,...result};
 }
 const image=await t.contents.capturePage();check();await inspect();
 if(image.isEmpty())throw error('TARGET_NOT_AUTHORIZED');
 const data=image.toPNG().toString('base64');
 if(data.length>230000)throw error('PAYLOAD_TOO_LARGE');
 return {format,data,incomplete:false};
}
module.exports={capture,responses};
