'use strict';
const {webOrigin}=require('./downloads.cjs');
// Browser chrome only. Approval is scoped to the document that initiated the action.
// Once a native print job is accepted by the OS we cannot recall it.
function createPrinting({eligible,dialog,window}){
 let pending=false;
 async function request(tab){
  if(pending||!tab||!eligible(tab))return false;
  const contents=tab.contents,document=tab.refs.document,url=contents.getURL(),origin=webOrigin(url);
  if(!origin)return false;
  const valid=()=>eligible(tab)&&tab.contents===contents&&tab.refs.document===document&&contents.getURL()===url;
  pending=true;
  try{
   const choice=await dialog.showMessageBox(window(),{type:'question',title:'Print current page',message:'Print the current document from '+origin+'?',detail:'Continue to the system print dialog. Choose a printer or cancel there. '+(tab.private?'Private browsing does not hide printed documents or printer history. ':'')+'A submitted operating-system job cannot be recalled by 0xOwl.',buttons:['Cancel','Continue to print'],defaultId:0,cancelId:0});
   if(choice.response!==1||!valid())return false;
   // Electron owns printer selection and native confirmation. Never silent-print.
   return await new Promise((resolve,reject)=>{
    let done=false;
    const cleanup=()=>contents.removeListener('destroyed',destroyed);
    const finish=success=>{if(done)return;done=true;cleanup();resolve(success===true);};
    const destroyed=()=>finish(false);
    contents.once('destroyed',destroyed);
    try{contents.print({silent:false,printBackground:false},finish);}
    catch{if(!done){done=true;cleanup();reject(Error('Native printing unavailable'));}}
   });
  }finally{pending=false;}
 }
 return {request};
}
module.exports={createPrinting};
