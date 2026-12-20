'use strict';
const {digest,operations,compatible}=require('./manifest.cjs');
const {CommandError}=require('../commands.cjs');
function resolve(store,step){
 const row=store?.get(step.extensionId),m=row?.manifest;
 if(!row?.enabled||row.reviewRequired||!compatible(m)||m.version!==step.version||digest(m)!==step.digest||
   m.permissions.length!==1||m.permissions[0]!=='page.read'||m.entry.steps.length!==1||
   !['roleCount','pageInfo','scan'].includes(m.entry.steps[0].action))
   throw new CommandError('DENIED','Extension disabled, changed or incompatible. Inspect it and insert a new reviewed node.');
 return m.entry.steps[0];
}
function preflight(store,input){
 if(input.version===2)for(const step of input.steps)if(step.action==='extension')resolve(store,step);
}
async function authorize(store,step,confirm,origin,signal){
 const operation=resolve(store,step);
 const expires=Date.now()+30000;
 if(!await confirm({origin,id:step.extensionId,version:step.version,digest:step.digest,operation,signal})||signal.aborted||Date.now()>=expires)
  throw new CommandError('DENIED','Extension review declined or expired');
 return operations(resolve(store,step))[0];
}
module.exports={resolve,preflight,authorize};
