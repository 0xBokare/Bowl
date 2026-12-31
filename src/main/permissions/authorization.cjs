'use strict';
const {guard,CommandError}=require('../../core/commands.cjs');
const classes=['focus','hover','scroll'];
const sessionClass=verb=>verb.startsWith('scroll ')?'scroll':verb;
function createAuthorization({dialog,getWindow,isActive,fixtureScopes,now=Date.now,onChanged=()=>{}}){
 // A tab owns at most one short-lived grant. Never retain field values.
 const fields=new WeakMap();
 function fieldGroup(row){
  if(!row||row.sensitive||row.protocolRestrictedName||row.frameDepth!==0||
     !Number.isSafeInteger(row.backendNodeId)||row.backendNodeId<1)return null;
  if(row.tag==='input'&&['','text','search'].includes(row.inputType))return 'focus hover fill clear';
  if(row.tag==='input'&&row.inputType==='checkbox')return 'check uncheck';
  if(row.tag==='select'&&row.supportedActions?.includes('select'))return 'select';
  return null;
 }
 const sessions=new WeakMap(),epochs=new WeakMap();
 const revoke=tab=>{fields.delete(tab);const r=sessions.get(tab);if(r?.timer)clearTimeout(r.timer);sessions.delete(tab);epochs.set(tab,(epochs.get(tab)||0)+1);};
 function scope(tab,frameOrigin,frameId,frameDocument){const origin=new URL(tab.view.webContents.getURL()).origin;return {epoch:epochs.get(tab)||0,tabId:tab.id,document:tab.refs.document,origin,frameOrigin:frameOrigin||origin,frameId:frameId||null,frameDocument:frameDocument||null};}
 const same=(a,b)=>['epoch','tabId','document','origin','frameOrigin','frameId','frameDocument'].every(k=>a[k]===b[k]);
 function valid(tab,record){return !!record&&!tab.private&&isActive(tab.id)&&(!tab.isInteractive||tab.isInteractive())&&record.expires>now()&&record.remaining>0&&same(record,scope(tab,record.frameOrigin,record.frameId,record.frameDocument));}
 function status(tab){const r=sessions.get(tab);if(!r)return null;try{if(valid(tab,r))return {origin:r.origin,expires:r.expires,remaining:r.remaining,classes:[...classes]};}catch{}revoke(tab);return null;}
 async function approve(tab,verb,signal,frameOrigin,frameId,frameDocument){
  guard(signal);if(!isActive(tab.id)||tab.isInteractive&&!tab.isInteractive())throw new CommandError('DENIED','Active tab changed');
  let current=scope(tab,frameOrigin,frameId,frameDocument);
  if(tab.fieldCall){
   const call=tab.fieldCall;
   delete tab.fieldCall;
   if(call.valid&&!call.valid()||call.signal!==signal||call.verb!==verb||tab.workflowTarget?.id!==call.id||
      tab.private||tab.protocolReview||current.document!==call.document||
      current.origin!==call.origin||current.frameOrigin!==current.origin)
    throw new CommandError('DENIED','Field script scope changed');
   return;
  }
  const external=tab.protocolReview;
  if(external&&external.signal===signal){
   external.check();
   if(current.frameOrigin!==current.origin)throw new CommandError('DENIED','Cross-origin interaction is unavailable');
   const {field,client}=external;
   const group=fieldGroup(field);
   const eligible=!!(group&&client&&client.tab===tab&&!tab.private&&frameId&&frameDocument&&
    field.frameId===frameId&&field.frameDocument===frameDocument&&field.id===external.ref&&
    external.method==='element.'+verb&&group.split(' ').includes(verb));
   const prior=client&&fields.get(tab);
   if(prior&&prior.owner.deref()===client&&eligible&&prior.group===group&&prior.node===field.backendNodeId&&
      prior.name===field.name&&prior.type===field.inputType&&prior.expires>now()&&
      prior.remaining>0&&same(prior,current)){
    prior.remaining--;
    return;
   }
   fields.delete(tab);
   const detail=['Unverified client: '+external.label,'Tab '+tab.id+' · '+current.origin,
    external.method+' '+(external.ref||external.direction||''),
    'Element: '+(external.name||'not applicable'),
    ...(external.value===undefined?[]:['Value: '+JSON.stringify(external.value)]),
    eligible?'Allow field permits '+group.split(' ').join(', ')+' on this control only, including different values. Up to 12 actions in 60 seconds on this document. Page events may send data. Revoke the client to stop.':'One reviewed operation only. Dispatched effects cannot be reversed.'
   ].join('\n');
   const response=await dialog.showMessageBox(getWindow(),{signal,type:'warning',title:'Bowl external automation',
    message:'Allow external application operation?',detail,
    buttons:eligible?['Deny','Allow once','Allow field (60s)']:['Deny','Allow once'],defaultId:0,cancelId:0});
   guard(signal);external.check();
   if(!(response.response===1||eligible&&response.response===2)||!same(current,scope(tab,frameOrigin,frameId,frameDocument)))
    throw new CommandError('DENIED','Action not approved or page changed');
   if(client&&external.method==='element.click'&&verb==='click')client.reviewedClickUntil=now()+10000;
   if(response.response===2)fields.set(tab,{owner:new WeakRef(client),...current,node:field.backendNodeId,group,
    name:field.name,type:field.inputType,expires:now()+60000,remaining:11});
   return;
  }
  if(verb==='highlight')return;
  if(current.frameOrigin!==current.origin)throw new CommandError('UNSUPPORTED_FRAME','Cross-origin interaction is unavailable');
  if(fixtureScopes?.has(current.origin))return;
  const cls=sessionClass(verb),eligible=!tab.private&&classes.includes(cls)&&!!frameId&&!!frameDocument;
  const record=sessions.get(tab);if(eligible&&valid(tab,record)&&same(record,current)){record.remaining--;return;}
  if(record){revoke(tab);current=scope(tab,frameOrigin,frameId,frameDocument);}
  const result=await dialog.showMessageBox(getWindow(),{signal,type:'warning',normalizeAccessKeys:true,buttons:eligible?['&Deny','Allow &once','Allow reviewed &session']:['&Deny','Allow &once'],defaultId:0,cancelId:0,message:'Allow '+verb+' on '+current.origin+'?',detail:'Bowl automation · tab '+tab.id+'\n'+(eligible?'Session permits focus, hover and scroll only, on this document/frame, up to 12 actions within 60 seconds. These can trigger page events. Clicks, typing, selection, key presses and exports need separate approval.':'This action is outside the reusable session scope and may change website state. Independent approval is required.')});
  guard(signal);if(![1,2].includes(result.response)||result.response===2&&!eligible||!same(current,scope(tab,frameOrigin,frameId,frameDocument))||!isActive(tab.id)||tab.isInteractive&&!tab.isInteractive())throw new CommandError('DENIED','Action not approved or page changed');
  if(result.response===2){const record={...current,expires:now()+60000,remaining:11};record.timer=setTimeout(()=>{if(sessions.get(tab)===record){revoke(tab);onChanged();}},60000);record.timer.unref?.();sessions.set(tab,record);}
 }
 async function authorizeBatch(tab,calls,signal,width=0){
  const original=scope(tab),expires=now()+(width?1800000:60000);
  const valid=()=>!signal.aborted&&now()<expires&&!tab.private&&!tab.protocolReview&&(!tab.workflowClient||width&&tab.workflowClient.batchSignal===signal)&&
   isActive(tab.id)&&tab.isInteractive()&&same(original,scope(tab));
  if(width){
   if(!Number.isInteger(width)||width<2||width>21||calls.length>600||!calls.length||calls.length%width||calls.length>width*100||!valid())throw new CommandError('DENIED','Invalid record plan');
   const names=calls.slice(0,width).map(c=>JSON.stringify(c.name));
   const total=calls.length/width;
   if(width>6){
    for(let row=0;row<total;row++){
     const part=calls.slice(row*width,(row+1)*width);
     if(part.some((c,i)=>i===width-1?c.verb!=='click'||JSON.stringify(c.name)!==names[i]:
       c.radio?c.verb!=='check':JSON.stringify(c.name)!==names[i]||!['fill','select','check','uncheck'].includes(c.verb)))throw new CommandError('DENIED','Record layout changed');
     for(let i=0;i<width-1;i+=4){
      const last=i+4>=width-1&&row+1===total;
      const detail=['Tab '+tab.id+' · '+original.origin+' · current document only',...part.slice(i,Math.min(width-1,i+4)).map(c=>c.verb+' '+JSON.stringify(c.name)+(c.value===undefined?'':' = '+JSON.stringify(c.value))),
       'Then click '+names.at(-1)+' once per record. '+calls.length+' writes. Stop to revoke.'].join('\n');
      const answer=await dialog.showMessageBox(getWindow(),{signal,type:'warning',title:'Review receipt batch',message:'Record '+(row+1)+' of '+total+' · fields '+(i+1)+'–'+Math.min(width-1,i+4),detail,buttons:['Cancel',last?'Run reviewed records':'Next fields'],defaultId:0,cancelId:0});
      if(answer.response!==1||!valid())throw new CommandError('DENIED','Review declined or document changed');
     }
    }
   }else for(let row=0;row<total;){
    const first=row,lines=[];
    while(row<total&&lines.length<10){
     const part=calls.slice(row*width,(row+1)*width);
     if(part.some((c,i)=>i===width-1?c.verb!=='click'||JSON.stringify(c.name)!==names[i]:
       c.radio?c.verb!=='check':JSON.stringify(c.name)!==names[i]||!['fill','select','check','uncheck'].includes(c.verb)))throw new CommandError('DENIED','Record layout changed');
     const line=(row+1)+'. '+JSON.stringify(part.slice(0,-1).map(c=>c.radio?'choose '+c.name:c.value??c.verb));
     if(lines.length&&lines.join('\n').length+line.length>1200)break;
     lines.push(line);row++;
    }
    const detail=['Tab '+tab.id+' · '+original.origin,'In order: '+calls.slice(0,width-1).map(c=>c.radio?'Radio option':(['check','uncheck'].includes(c.verb)?'Checkbox':c.verb)+' '+JSON.stringify(c.name)).join(', '),'Then click '+names.at(-1)+' once per row. '+calls.length+' writes total. Current document only. Expires within 30 minutes. Stop to revoke.',...lines].join('\n');
    const answer=await dialog.showMessageBox(getWindow(),{signal,type:'warning',title:'Review receipt batch',message:'Review records '+(first+1)+'–'+row+' of '+total,detail,buttons:['Cancel',row===total?'Run reviewed records':'Review next records'],defaultId:0,cancelId:0});
    if(answer.response!==1||!valid())throw new CommandError('DENIED','Review declined or document changed');
   }
   return valid;
  }
  if(!valid()||!calls.length||calls.length>12)throw new CommandError('DENIED','Batch unavailable');
  const detail=['Tab '+tab.id+' · '+original.origin,
    'These exact actions can submit data. Each runs at most once, in order, on the current document. Expires in 60 seconds. Stop to revoke.',
    ...calls.map((c,i)=>(i+1)+'. '+c.verb+' '+JSON.stringify(c.name)+(c.value===undefined?'':' = '+JSON.stringify(c.value)))].join('\n');
  const answer=await dialog.showMessageBox(getWindow(),{signal,type:'warning',title:'Review exact batch',message:'Authorize '+calls.length+' writes once?',detail,buttons:['Cancel','Run listed actions'],defaultId:0,cancelId:0});
  if(answer.response!==1||!valid())throw new CommandError('DENIED','Batch declined or stale');
  return valid;
 }
 return {approve,revoke,status,authorizeBatch};
}
module.exports={createAuthorization};
