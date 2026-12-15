'use strict';
const {randomUUID}=require('node:crypto');
// Process-unique monotonically increasing aliases; no reuse, including across tabs.
// The random process prefix also prevents accidental reuse across application restarts.
const prefix=randomUUID().replace(/-/g,'').slice(0,16);let sequence=0n;
const {CommandError}=require('./commands.cjs');
class References {
 constructor(tabId){this.tabId=tabId;this.document=randomUUID();this.generation=0;this.rows=[];this.truncated=false;}
 invalidate(){this.document=randomUUID();this.rows=[];this.truncated=false;}
 begin(){this.rows=[];this.truncated=false;return {document:this.document,generation:++this.generation};}
 commit(scan,rows,{truncated=false}={}){if(scan.document!==this.document||scan.generation!==this.generation)throw new CommandError('STALE','Document or scan changed');this.truncated=truncated;this.rows=rows.map(r=>({...r,tabId:this.tabId,documentId:scan.document,scanGeneration:scan.generation,id:'@'+prefix+'-'+(++sequence).toString(36)}));return this.list();}
 list(){return this.rows.map(({backendNodeId,contextId,...r})=>r);}
 resolve(target){let matches;if(target.startsWith('@'))matches=this.rows.filter(r=>r.id===target);else if(target.startsWith('role=')){const m=/^role=([a-zA-Z][a-zA-Z0-9-]*);name=(.{1,200})$/.exec(target);if(!m)throw new CommandError('INVALID_ARGUMENTS','Use role=button;name=Submit');matches=this.rows.filter(r=>r.type===m[1]&&r.name.toLowerCase()===m[2].toLowerCase());}else matches=this.rows.filter(r=>r.name.toLowerCase()===target.toLowerCase());if(matches.length===1&&!target.startsWith('@')&&this.truncated)throw new CommandError('DISCOVERY_LIMIT','Scan incomplete; use the explicit scoped reference');if(matches.length!==1)throw new CommandError(matches.length?'AMBIGUOUS':'STALE',matches.length?'Ambiguous element name; use a reference':'Unknown or stale element; scan again',matches.map(({id,name,type})=>({id,name,type})));return matches[0];}
}
module.exports={References};