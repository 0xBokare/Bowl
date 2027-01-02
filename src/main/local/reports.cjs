'use strict';
const fs=require('node:fs'),path=require('node:path');
function splitReport(run,parent,verify){
 const b=run.batch;
 if(!b||run.state==='running'||!path.isAbsolute(parent)||b.start>b.confirmed||b.confirmed>b.total||b.total>100)throw Error('Invalid report');
 const reports={confirmed:[],unresolved:[],previous:[],unstarted:[]};
 for(let i=0;i<b.total;i++){
  const key=i<b.start?'previous':i<b.confirmed?'confirmed':i===b.confirmed&&b.pending?'unresolved':'unstarted';
  reports[key].push(i+1);
 }
 return publish(parent,verify,Object.entries(reports).map(([key,rows])=>[key+'.csv','run,row,outcome\n'+rows.map(n=>run.id+','+n+','+key+'\n').join('')]));
}
function splitDecisions(groups,parent,verify){
 const output=['confirmed','failed','unresolved'].map(key=>[key+'.json',JSON.stringify(groups[key])]);
 if(!path.isAbsolute(parent)||output.reduce((sum,[,text])=>sum+Buffer.byteLength(text),0)>4194304)throw Error('Invalid destination or report size');
 return publish(parent,verify,output);
}
function publish(parent,verify,output){
 verify();
 const dir=fs.mkdtempSync(path.join(parent,'Bowl-outcomes-')),written=[];
 try{
  for(const [name,body] of output){
   verify();
   const dest=path.join(dir,name);
   fs.writeFileSync(dest,body,{flag:'wx',mode:0o600,flush:true});
   written.push(dest);
  }
  return path.basename(dir);
 }catch(error){
  for(const file of written)fs.rmSync(file,{force:true});
  fs.rmdirSync(dir);throw error;
 }
}
module.exports={splitReport,splitDecisions};
