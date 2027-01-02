'use strict';
const {z}=require('zod');
const path=z.string().min(1).max(4096);
const files=z.array(path).max(100).refine(items=>new Set(items).size===items.length&&Buffer.byteLength(JSON.stringify(items))<=16000);
const timing=z.strictObject({at:z.int().positive().max(8640000000000000),seconds:z.int().min(1).max(10800),files});
const request=z.strictObject({
 action:z.literal('schedule-draft'),id:z.uuid(),path,
 name:z.string().regex(/^[a-zA-Z0-9_-]{1,48}$/),save:timing.optional()
});
const schema=timing.extend({version:z.literal(1),script:path,revision:z.string().max(200),inputs:z.array(z.string().max(200)).max(100)});

// A draft is inert project data. Neither path returns an executable job.
function draft(project,input){
 const {id,path:script,name,save}=request.parse(input);
 project.requireTrust(id);
 const filename=name+'.schedule.json';
 const revision=project.read(id,script).revision;
 const setting=save||schema.parse(JSON.parse(project.read(id,filename).text));
 if(!save&&(setting.script!==script||setting.revision!==revision))throw Error('Reopen the original, unchanged script');
 const attachments=setting.files.map(file=>({file,...project.attachment(id,file)}));
 const inputs=attachments.map(file=>file.revision);
 if(save){
  project.saveAs(id,filename,JSON.stringify({version:1,...save,script,revision,inputs},null,2)+'\n');
  return {filename};
 }
 if(JSON.stringify(inputs)!==JSON.stringify(setting.inputs))throw Error('Scheduled inputs changed. Review them and create a new draft.');
 return {at:setting.at,seconds:setting.seconds,files:attachments.map(({file,size})=>({file,size}))};
}
module.exports={request,draft};
