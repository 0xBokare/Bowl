'use strict';
const {CommandError}=require('./commands.cjs');
const {compile}=require('./program.cjs');

// This language accepts only single-line calls with literal JSON strings.
function validString(v){
 return typeof v==='string'&&!!v.trim()&&v.length<=200&&!/\p{C}/u.test(v);
}
function compileFields(source,origin){
 const steps=[],calls=[];
 for(const [index,line] of source.split('\n').entries()){
  if(!line.trim())continue;
  const bad=()=>{throw new CommandError('INVALID_SCRIPT','Check field script line '+(index+1)+' (maximum 12 calls)');};
  const match=/^\s*(fill|clear|check|uncheck|select)\(([^\r\n]*)\);?\s*$/.exec(line);
  if(!match||calls.length>=12)bad();
  const action=match[1],needs=action==='fill'||action==='select';
  let args;
  try{args=JSON.parse('['+match[2]+']');}catch{bad();}
  if(args.length!==(needs?2:1)||!args.every(validString)||args[1]==='REPLACE_WITH_NON_SECRET_VALUE')bad();
  const [name,value]=args,as='arg'+index;
  if(needs)steps.push({action:'set',as,value:{literal:value}});
  steps.push({action,target:{name},...(needs?{value:{from:as}}:{})});
  calls.push({action,name,value});
 }
 if(!calls.length)throw new CommandError('INVALID_SCRIPT','Add a field call first');
 const plan=compile({version:2,name:'Field script',origin,steps,limits:{steps:24,iterations:1,ms:60000}});
 return {plan,calls};
}
function control(row,project=false){
 if(!row||row.frameDepth!==0||row.nameTruncated||!validString(row.name)||!row.visible||!row.enabled||row.sensitive||
    row.protocolRestrictedName||row.readOnly||!Number.isSafeInteger(row.backendNodeId))return [];
 if(project&&Array.isArray(row.supportedActions)){
  if(row.tag==="button"&&row.supportedActions.includes("click"))return ["click"];
  if(row.tag==="textarea"&&row.supportedActions.includes("fill"))return ["fill"];
 }
 if(row.tag==='input'&&['','text','search'].includes(row.inputType))return ['fill','clear'];
 if(row.tag==='input'&&row.inputType==='checkbox')return ['check','uncheck'];
 return row.tag==='select'&&row.supportedActions?.includes('select')?['select']:[];
}
module.exports={compileFields,control};
