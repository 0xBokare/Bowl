'use strict';

// Electron supplies different legacy argument positions for the two events.
// Any disagreement or unknown scope must follow normal invalidation.
function childNavigation(event,details,first,second){
 if(event!=='did-start-navigation'&&event!=='did-navigate-in-page')return false;
 const legacy=event==='did-start-navigation'?second:first;
 const flag=details?.isMainFrame;
 return (flag===false||legacy===false)&&(flag===undefined||flag===false)&&
  (legacy===undefined||legacy===false);
}

function childDetached(tab,frameId){
 const root=tab.inspectionRoot;
 return !!root&&root.document===tab.refs.document&&typeof root.id==='string'&&!!root.id&&
  typeof frameId==='string'&&!!frameId&&frameId!==root.id;
}

// A frame picker snapshot includes children, even when the current target is
// the main page. Drop that snapshot before retaining any main-page work.
function retainMain(tab,child){
 if(!child||tab.frameSelection)return false;
 tab.frameCatalog=null;
 return true;
}
// Page events may remain enabled after a previously inspected tab navigates.
// Identify the new root at commit, before the next field scan. Never attach
// a debugger here or carry an old document's frame ID into the new one.
async function refreshRoot(tab,debuggerSession){
 const previous=tab.inspectionRoot,document=tab.refs.document;
 if(!previous||previous.document===document||tab.private||tab.retiring)return;
 try{
  if(!debuggerSession.isAttached())return;
  const tree=await debuggerSession.sendCommand('Page.getFrameTree');
  const root=tree?.frameTree?.frame;
  if(!root||root.parentId!==undefined||typeof root.id!=='string'||!root.id)return;
  if(tab.inspectionRoot===previous&&tab.refs.document===document&&!tab.retiring&&debuggerSession.isAttached())
   tab.inspectionRoot={document,id:root.id};
 }catch{/* Unidentified detach events still invalidate work. */}
}
module.exports={childNavigation,childDetached,retainMain,refreshRoot};
