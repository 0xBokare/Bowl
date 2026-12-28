'use strict';
const {z}=require('zod');
const field=z.string().regex(/^[A-Za-z][A-Za-z0-9_]{0,39}$/).refine(k=>!/password|token|secret|cookie|credential|constructor|prototype|authorization/i.test(k));
const row=z.record(field,z.string().max(200).regex(/^[^\x00-\x1f]*$/));
const records=z.array(row).min(1).max(20).refine(rows=>{
 const keys=Object.keys(rows[0]||{});
 return keys.length>0&&keys.length<=10&&rows.every(r=>Object.keys(r).length===keys.length&&keys.every(k=>Object.hasOwn(r,k)))&&Buffer.byteLength(JSON.stringify(rows))<=16384;
});
const request=z.strictObject({action:z.literal('process'),path:z.string().max(4096).regex(/\.(py|m?js|cjs)$/i),rows:records});
function decode(raw){
 return z.strictObject({version:z.literal(1),rows:records}).parse(JSON.parse(raw)).rows;
}
module.exports={request,decode};
