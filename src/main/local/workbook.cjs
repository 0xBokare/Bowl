'use strict';
const {spawn}=require('node:child_process'),fs=require('node:fs'),path=require('node:path');
let busy=false;
async function decode(bytes,write=false){
 if(busy||!bytes.length||bytes.length>(write?4194304:2097152))throw Error('Workbook unavailable or too large');
 const source=fs.readFileSync(path.join(__dirname,'workbook.py'),'utf8');
 busy=true;
 try{return await new Promise((resolve,reject)=>{
  const child=spawn('/usr/bin/python3',['-I','-S','-c',source,...(write?['write']:[])],{env:{LANG:'C.UTF-8'},timeout:6000,killSignal:'SIGKILL',stdio:['pipe','pipe','ignore']});
  const chunks=[];let size=0;
  child.stdout.on('data',chunk=>{size+=chunk.length;if(size>4194304)child.kill('SIGKILL');else chunks.push(chunk);});
  child.once('error',()=>reject(Error('Python 3 required')));
  child.once('close',code=>code===0&&size<=4194304?resolve(write?Buffer.concat(chunks):Buffer.concat(chunks).toString('utf8')):reject(Error('Invalid or unsupported workbook')));
  child.stdin.on('error',()=>{});child.stdin.end(bytes);
 });}finally{busy=false;}
}
module.exports={decode};
