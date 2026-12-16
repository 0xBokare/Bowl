'use strict';
const {randomUUID}=require('node:crypto');
const {CommandError}=require('./commands.cjs');
const MAX_ROWS=2000,MAX_BYTES=512*1024,MAX_CELL=4096;
const fail=message=>{throw new CommandError('INVALID_ARGUMENTS',message);};
function cell(value){return String(value??'').slice(0,MAX_CELL);}
function column(name){if(!/^[a-zA-Z0-9_ -]{1,80}$/.test(name)||['__proto__','constructor','prototype'].includes(name))fail('Invalid column');return name;}
class Dataset{
 constructor(){this.revision=0;this.clear();}
 identity(){return this.metadata||null;}
 matches(reference){return !!reference&&!!this.metadata&&reference.datasetId===this.metadata.datasetId&&reference.revision===this.metadata.revision;}
 touch(){if(this.metadata)this.metadata=Object.freeze({...this.metadata,revision:++this.revision,modifiedAt:Date.now()});}
 clear(){this.metadata=null;this.revision++;this.rows=[];this.columns=[];this.origin=null;this.kind=null;return this.summary();}
 load(kind,data,url,owner={}){
  const origin=new URL(url).origin;const rows=[];let columns=[];
  if(kind==='text'||kind==='element'){columns=['text'];rows.push({text:cell(data)});}
  else if(kind==='table'){const width=Math.min(20,Math.max(0,...data.flat().map(r=>r.length)));columns=['table','row',...Array.from({length:width},(_,i)=>'column'+(i+1))];for(const [i,table] of data.entries())for(const [j,values] of table.entries())rows.push({table:String(i+1),row:String(j+1),...Object.fromEntries(columns.slice(2).map((key,k)=>[key,cell(values[k])]))});}
  else if(kind==='links'||kind==='images'){columns=kind==='links'?['text','href']:['alt','width','height'];for(const item of data)rows.push(Object.fromEntries(columns.map(k=>[k,cell(item[k])])));}
  else fail('Unsupported dataset type');
  const bounded=[];let bytes=0;for(const row of rows.slice(0,MAX_ROWS)){const size=Buffer.byteLength(JSON.stringify(row))+1;if(bytes+size>MAX_BYTES)break;bounded.push(row);bytes+=size;}
  this.rows=bounded;this.columns=columns;this.origin=origin;this.kind=kind;this.metadata=Object.freeze({producer:'manual',producerId:null,operationId:randomUUID(),tabId:null,documentId:null,...owner,origin,datasetId:randomUUID(),revision:++this.revision,createdAt:Date.now(),modifiedAt:Date.now()});return {...this.summary(),truncated:bounded.length<rows.length};
 }
 summary(){return {kind:this.kind,origin:this.origin,columns:[...this.columns],rowCount:this.rows.length};}
 requireColumn(name){column(name);if(!this.columns.includes(name))fail('Unknown dataset column');return name;}
 preview(offset=0,limit=20){if(!Number.isSafeInteger(offset)||offset<0||!Number.isSafeInteger(limit)||limit<1||limit>100)fail('Use offset >= 0 and limit 1–100');return {...this.summary(),offset,rows:this.rows.slice(offset,offset+limit)};}
 filter(key,value){this.requireColumn(key);this.rows=this.rows.filter(row=>row[key].toLowerCase().includes(value.toLowerCase()));this.touch();return this.summary();}
 sort(key,direction='asc'){this.requireColumn(key);if(!['asc','desc'].includes(direction))fail('Use asc or desc');this.rows=this.rows.map((row,i)=>({row,i})).sort((a,b)=>{const x=a.row[key],y=b.row[key];return (x<y?-1:x>y?1:0)*(direction==='asc'?1:-1)||a.i-b.i;}).map(x=>x.row);this.touch();return this.summary();}
 deduplicate(){const seen=new Set();this.rows=this.rows.filter(row=>{const k=JSON.stringify(this.columns.map(c=>row[c]));if(seen.has(k))return false;seen.add(k);return true;});this.touch();return this.summary();}
 select(keys){if(!keys.length||new Set(keys).size!==keys.length)fail('Select unique columns');keys.forEach(k=>this.requireColumn(k));this.rows=this.rows.map(row=>Object.fromEntries(keys.map(k=>[k,row[k]])));this.columns=keys;this.touch();return this.summary();}
 serialize(format){if(!this.kind)fail('Extract a dataset first');if(format==='json')return JSON.stringify({...this.summary(),rows:this.rows},null,2)+'\n';if(format!=='csv')fail('Unsupported export format');return [this.columns.map(csvCell).join(','),...this.rows.map(row=>this.columns.map(k=>csvCell(row[k])).join(','))].join('\r\n')+'\r\n';}
}
function csvCell(value){let s=cell(value);if(/^[\s\u0000-\u001f\u007f-\u009f\ufeff]*[=+\-@＝＋－＠]/u.test(s)||/^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"';}
module.exports={Dataset,csvCell,MAX_ROWS,MAX_BYTES};
