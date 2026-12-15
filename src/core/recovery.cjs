'use strict';
const {randomUUID}=require('node:crypto');
const {CommandError,guard}=require('./commands.cjs');

function issueChallenge(tab,now=Date.now()){
  const token=randomUUID();
  tab.recoveryChallenge={token,tabId:tab.id,document:tab.refs.document,expiresAt:now+60000};
  return {confirmationRequired:true,command:'tab recover '+token,warning:'Unsaved page state, references and in-memory data will be lost. Already dispatched effects cannot be undone. Run this command within 60 seconds to confirm.'};
}
function revokeChallenge(tab){tab.recoveryChallenge=null;}
function consumeChallenge(tab,token,now=Date.now()){
  const c=tab.recoveryChallenge;revokeChallenge(tab);
  if(!c||c.token!==token||c.tabId!==tab.id||c.document!==tab.refs.document||now>=c.expiresAt)
    throw new CommandError('DENIED','Recovery confirmation invalid or expired; run tab recover again');
}
function awaitDestruction(contents,dispatch,timeoutMs=5000){
  if(contents.isDestroyed())return Promise.resolve(true);
  return new Promise((resolve,reject)=>{
    let timer,settled=false;
    const finish=(error,value)=>{
      if(settled)return;
      settled=true;clearTimeout(timer);contents.removeListener('destroyed',onDestroyed);
      if(error)reject(error);else resolve(value);
    };
    const onDestroyed=()=>finish(null,true);
    contents.once('destroyed',onDestroyed);
    timer=setTimeout(()=>finish(null,contents.isDestroyed()),timeoutMs);
    try{dispatch();if(contents.isDestroyed())finish(null,true);}catch(error){finish(error);}
  });
}
/**
 * Destruction is a commit point: cancellation before dispatch stops it.
 * After dispatch wait for destruction and never reuse the old target or its ID.
 * A changed active tab or closing window must not be manipulated.
 */
async function retireTarget(tab,signal,host){
  guard(signal);
  if(!host.owns(tab)||!host.isActive(tab)||!host.windowOpen())throw new CommandError('CANCELLED','Recovery target changed');
  tab.retiring=true;
  const contents=tab.contents||tab.view.webContents;
  try{
    const destroyed=await awaitDestruction(contents,()=>host.dispatchClose(tab),host.timeoutMs);
    if(!destroyed)throw new CommandError('RECOVERY_BLOCKED','Target destruction was not confirmed; target quarantined. Close the application.');
  }catch(error){
    if(error instanceof CommandError)throw error;
    throw new CommandError('RECOVERY_BLOCKED','Target close failed; target quarantined. Close the application.');
  }
  if(host.cleanup){
    try{await host.cleanup(tab);}catch{
      throw new CommandError('RECOVERY_BLOCKED','Target destroyed but private-session cleanup failed; close the application.');
    }
  }
  if(!host.windowOpen()||!host.owns(tab))return {discardedTabId:tab.id,newTabId:null,private:tab.private,cancelRequested:signal.aborted};
  const wasActive=host.isActive(tab);
  host.remove(tab);
  // Cancellation after destruction cannot undo the close. Restore a usable
  // workspace only if this was still the active target. Preserve privacy.
  const newTabId=wasActive?host.replace(tab.private,signal.aborted):null;
  return {discardedTabId:tab.id,newTabId,private:tab.private,cancelRequested:signal.aborted};
}
module.exports={issueChallenge,revokeChallenge,consumeChallenge,awaitDestruction,retireTarget};
