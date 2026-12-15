'use strict';
function parse(line) {
 const out=[]; let word='', quote='', started=false;
 for(let i=0;i<line.length;i++){const c=line[i]; if(c==='\\' && i+1<line.length){word+=line[++i];started=true;}else if(quote){if(c===quote)quote='';else word+=c;}else if(c==='"'||c==="'"){quote=c;started=true;}else if(/\s/.test(c)){if(started){out.push(word);word='';started=false;}}else{word+=c;started=true;}}
 if(quote)throw Error('Unclosed quote');if(started)out.push(word);return out;
}
function safeURL(value){const u=new URL(value);if(!['http:','https:'].includes(u.protocol)||u.username||u.password)throw Error('Only HTTP(S) URLs without embedded credentials are allowed');return u.href;}
function resolve(rows,target){const matches=rows.filter(r=>target.startsWith('@')?r.id===target:r.name.toLowerCase()===target.toLowerCase());if(matches.length!==1)throw Error(matches.length?'Ambiguous element name':'Unknown or stale element reference; scan again');return matches[0];}
module.exports={parse,safeURL,resolve};