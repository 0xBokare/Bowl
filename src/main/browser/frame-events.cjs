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
module.exports={childNavigation,childDetached,retainMain};
