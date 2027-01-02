'use strict';
const {z}=require('zod'),fs=require('node:fs'),net=require('node:net'),path=require('node:path');
const safe=z.string().max(4096).regex(/^[^\p{C}]*$/u);
const file=safe.refine(path.isAbsolute);
const scriptJob=z.strictObject({
 script:file.refine(s=>/\.(py|m?js|cjs)$/i.test(s)),cwd:file.optional(),data:z.union([file,z.array(file).min(1).max(100).refine(items=>new Set(items).size===items.length&&Buffer.byteLength(JSON.stringify(items))<=16000)]).optional(),
 lines:z.array(z.int().min(1).max(1048576)).min(1).max(64).optional(),interpreter:file.optional(),timeout:z.number().int().min(100).max(7800000),
 args:z.array(safe).max(32),reply:z.string().regex(/^\/tmp\/bowl-result-[A-Za-z0-9]{6}\/reply$/)
});
const reply=scriptJob.shape.reply;
const schema=z.union([scriptJob,
 z.strictObject({reply,command:z.enum(['tabs new','tabs list','profiles list','workflow list','runs list','stop','record start','record pause','record resume','record stop','record discard'])}),
 z.strictObject({reply,command:z.enum(['tabs select','tabs close']),id:z.int().positive().max(999999999)}),
 z.strictObject({reply,command:z.enum(['runs show','runs cancel']),id:z.uuid()})
]);
function parse(arg){
 if(arg.length>25000)throw Error('Request too large');
 return schema.parse(JSON.parse(Buffer.from(arg.slice('--bowl-request='.length),'base64url').toString()));
}
async function dispatch(input,run){
 const opts=schema.parse(input);
 const dir=fs.lstatSync(path.dirname(opts.reply)),target=fs.lstatSync(opts.reply);
 if(!dir.isDirectory()||dir.uid!==process.getuid()||dir.mode&0o077||!target.isSocket()||target.uid!==dir.uid)throw Error('Untrusted output channel');
 const client=net.createConnection(opts.reply);
 const controller=new AbortController();
 client.on('close',()=>controller.abort());
 client.on('error',()=>controller.abort());
 await require('node:events').once(client,'connect');
 const send=(code,status,stdout='',stderr='',extra={})=>{if(!client.destroyed)client.end(JSON.stringify({code,status,stdout,stderr,...extra}));};
 try{
  await run(opts.script,{...opts,signal:controller.signal,send});
 }catch{if(opts.command)return send(4,'REQUEST_REJECTED');send(4,'RUN_REJECTED','','Check the trusted project, runtime, active document and Automation Server.\n');}
}
module.exports={parse,dispatch};
