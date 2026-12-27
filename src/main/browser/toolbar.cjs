'use strict';
const {z}=require('zod'),path=require('node:path');
const {requireContext}=require('../ipc/contracts.cjs');
const id=z.string().regex(/^[a-zA-Z0-9._-]{1,131}$/);
const input=z.strictObject({
 anchor:z.strictObject({left:z.int(),top:z.int(),right:z.int(),bottom:z.int()}).optional(),
 full:z.boolean().optional(),kind:z.enum(['downloads','extensions']),x:z.number().int(),y:z.number().int(),
 tabId:z.number().int(),documentId:z.string().max(128),theme:z.enum(['dark','light']),
 pins:z.array(z.strictObject({id,name:z.string().max(200)})).max(3),selected:id.optional()
});
function rectangle([w,h],x,y){
 const width=Math.min(416,w),top=Math.min(Math.max(0,y),Math.max(0,h-180));
 return {x:Math.max(0,Math.min(x-width,w-width)),y:top,width,height:Math.min(370,h-top)};
}
function toolbar({win,ipcMain,WebContentsView,current,downloads,dispatch,openPage}){
 let live;
 function close(result=null){
  const p=live;if(!p)return;
  live=null;
  clearTimeout(p.dismissTimer);
  if(p.challenge&&p.t.extensionChallenge?.token===p.challenge.split(' ').at(-1))p.t.extensionChallenge=null;
  if(!win.isDestroyed())win.contentView.removeChildView(p.view);
  if(!p.w.isDestroyed())p.w.close();
  p.resolve(result);
 }
 function valid(p){
  if(!p||p!==live||p.w.isDestroyed()||p.t.retiring)return false;
  try{return p.t===current()&&p.t.refs.document===p.data.documentId;}catch{return false;}
 }
 win.on('resize',()=>close());win.on('blur',()=>close());win.on('closed',()=>close());
 ipcMain.handle('bowl:toolbar',(event,raw)=>{
  if(event.sender!==win.webContents||event.senderFrame!==win.webContents.mainFrame||!win.isFocused())throw Error('Focused browser required');
  const data=input.parse(raw),t=current();
  requireContext(t,{tabId:data.tabId,documentId:data.documentId});
  if(t.private&&data.kind==='extensions')throw Error('Private tab');
  const toggle=valid(live)&&live.data.kind===data.kind&&!data.full&&!data.selected;
  close();
  if(toggle)return null;
  if(data.full&&data.kind==='downloads'&&!t.private){openPage();return null;}
  const view=new WebContentsView({webPreferences:{preload:path.join(__dirname,'toolbar-preload.cjs'),sandbox:true,contextIsolation:true,nodeIntegration:false,webSecurity:true}});
  const w=view.webContents;
  return new Promise(resolve=>{
   const p=live={view,w,t,data:{...data,privateTab:t.private},resolve,event};
   const dismiss=()=>{if(p===live)close();};
   w.setWindowOpenHandler(()=>({action:'deny'}));
   for(const name of ['will-navigate','will-redirect','will-attach-webview'])w.on(name,e=>e.preventDefault());
   for(const name of ['destroyed','render-process-gone'])w.once(name,dismiss);
   w.once('blur',()=>{
    if(p!==live)return;
    // Native focus moves before the owning button receives its click.
    // Hide immediately and keep only the toggle decision alive briefly.
    const a=data.anchor,b=win.getContentBounds(),point=require('electron').screen.getCursorScreenPoint();
    const x=point.x-b.x,y=point.y-b.y;
    if(!a||x<a.left||x>=a.right||y<a.top||y>=a.bottom)return dismiss();
    view.setVisible(false);
    p.dismissTimer=setTimeout(dismiss,600);
   });
   w.on('before-input-event',(e,key)=>{if(key.key==='Escape'&&key.type==='keyDown'){e.preventDefault();dismiss();}});
   view.setBounds(rectangle(win.getContentSize(),data.x,data.y));
   view.setVisible(false);win.contentView.addChildView(view);
   p.ready=w.loadFile(path.join(__dirname,'../../renderer-dist/index.html'),{query:{toolbar:'1'}}).then(()=>{
    if(!valid(p)||!win.isFocused())return dismiss();
    view.setVisible(true);w.focus();
   },dismiss);
  });
 });
 ipcMain.handle('bowl:panel',async(event,op,arg)=>{
  const p=live;
  if(!valid(p)||event.sender!==p.w||event.senderFrame!==p.w.mainFrame)throw Error('Stale panel');
  if(op==='init'){await p.ready;return p.data;}
  if(op==='close')return close();
  if(op==='downloads'&&p.data.kind==='downloads'&&arg===null)return downloads.list(p.t);
  if(!p.w.isFocused()||!win.isFocused())throw Error('Focus panel first');
  if(p.data.kind==='downloads'){
   if(op==='downloads')return downloads.act(p.t,arg);
   if(op==='all'&&!p.t.private){close();openPage();return;}
  }else{
   if(op==='manager'){close(arg===true?'studio':'manager');return;}
   if(op==='pin'){const item=z.strictObject({id,name:z.string().max(200)}).parse(arg);close(item);return;}
   if(op==='command'&&typeof arg==='string'&&(arg==='extension list'||/^extension prepare [a-zA-Z0-9._-]{1,131}$/.test(arg)||arg===p.challenge)){
    if(arg===p.challenge)p.challenge=null;
    const r=await dispatch(p.event,arg,{tabId:p.t.id,documentId:p.data.documentId});
    if(!valid(p))throw Error('Tab changed');
    if(arg.startsWith('extension prepare ')&&r.ok&&r.data?.approvalRequired)p.challenge=r.data.command;
    return r;
   }
  }
  throw Error('Unsupported panel operation');
 });
 return {sync(){if(live&&!valid(live))close();},changed(){if(valid(live)&&live.data.kind==='downloads')live.w.send('zero:downloads-changed');},close};
}
module.exports={toolbar,rectangle};
