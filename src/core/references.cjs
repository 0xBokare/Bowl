'use strict';
const {randomUUID}=require('node:crypto');
const {CommandError}=require('./commands.cjs');
class References {
 constructor(tabId){this.tabId=tabId;this.document=randomUUID();this.generation=0;this.rows=[];}
 invalidate(){this.document=randomUUID();this.rows=[];}
 begin(){this.rows=[];return {document:this.document,generation:++this.generation};}
 commit(scan,rows){if(scan.document!==this.document||scan.generation!==this.generation)throw new CommandError('STALE','Document or scan changed');this.rows=rows.map((r,i)=>({...r,id:'@t'+this.tabId+'-'+scan.document+'-s'+scan.generation+'-e'+(i+1)}));return this.list();}
 list(){return this.rows.map(({backendNodeId,contextId,...r})=>r);}
 resolve(target){const matches=this.rows.filter(r=>target.startsWith('@')?r.id===target:r.name.toLowerCase()===target.toLowerCase());if(matches.length!==1)throw new CommandError(matches.length?'AMBIGUOUS':'STALE',matches.length?'Ambiguous element name; use a reference':'Unknown or stale element; scan again',matches.map(({id,name,type})=>({id,name,type})));return matches[0];}
}
module.exports={References};