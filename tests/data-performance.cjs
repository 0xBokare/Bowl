'use strict';
const {records,transform,encodeRows}=require('../src/renderer/workflows/dataset.ts');
const assert=require('node:assert/strict');
function timed(fn){
 const t=performance.now(),value=fn();
 return [value,+(performance.now()-t).toFixed(2)];
}
for(const count of [100,1000,10000]){
 const a=['id,n'],b=['id,course'];
 for(let i=0;i<count;i++){a.push(i+','+(i%100));b.push(i+',BCA');}
 const [rows,parse]=timed(()=>records(a.join('\n'),false,',',true));
 const other=records(b.join('\n'),false,',',true);
 const [out,join]=timed(()=>transform([rows,other],{version:1,key:'id'}));
 const [scores,calculate]=timed(()=>transform([out.rows],{version:1,calculate:[{as:'score',op:'percentage',fields:['n'],constant:'100'}]}));
 const [passing,filter]=timed(()=>transform([scores.rows],{version:1,filters:[{op:'ge',field:'score',value:'40'}]}));
 assert.equal(passing.rows.length,count*0.6);
 const [csv,write]=timed(()=>encodeRows(passing.rows,'csv'));
 assert.equal(csv.split('\n').length,passing.rows.length+2);
 global.gc?.();
 console.log(JSON.stringify({count,parse,join,calculate,filter,encode:write,peakKiB:process.resourceUsage().maxRSS}));
}
