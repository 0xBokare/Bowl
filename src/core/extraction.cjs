'use strict';
// Fixed isolated-world extraction; no selectors or JavaScript supplied by caller.
function readPage(kind){
 const blocked='input,textarea,select,option,[contenteditable], [autocomplete], [role=textbox], script,style,template,noscript';
 function text(node,limit){
  if(!node||node.closest(blocked))return '';
  const walker=document.createTreeWalker(node,NodeFilter.SHOW_TEXT);
  const parts=[];let length=0,visited=0;
  for(let n=walker.nextNode();n&&length<limit&&visited++<12000;n=walker.nextNode()){
   const p=n.parentElement;if(!p||p.closest(blocked))continue;
   let visible=true;for(let e=p;e;e=e.parentElement){const s=getComputedStyle(e);if(e.hidden||s.display==='none'||s.visibility!=='visible'||Number(s.opacity)===0){visible=false;break;}}
   if(!visible)continue;const value=n.textContent.slice(0,limit-length);parts.push(value);length+=value.length+1;
  }
  return parts.join(' ').slice(0,limit);
 }
 if(kind==='text')return text(document.body,100000);
 if(kind==='links')return Array.from(document.querySelectorAll('a[href]')).slice(0,500).map(a=>{let href='';try{const u=new URL(a.href);if(['http:','https:'].includes(u.protocol))href=u.origin;}catch{}return {text:text(a,512),href};});
 if(kind==='images')return Array.from(document.images).slice(0,500).map(a=>({alt:(a.alt||'').slice(0,512),width:a.naturalWidth,height:a.naturalHeight}));
 if(kind==='table'){
  let remaining=150000,totalRows=0;const output=[];
  for(const t of Array.from(document.querySelectorAll('table')).slice(0,20)){
   const rows=[];
   for(const r of Array.from(t.rows).slice(0,200)){
    if(remaining<=0||totalRows>=1000)break;
    const cells=[];for(const c of Array.from(r.cells).slice(0,20)){const v=text(c,Math.min(1000,remaining));cells.push(v);remaining-=Math.max(1,v.length);}
    rows.push(cells);totalRows++;
   }
   output.push(rows);
  }
  return output;
 }
 return null;
}
function expression(kind){if(!['text','links','images','table'].includes(kind))throw Error('Unsupported extraction');return '('+readPage.toString()+')('+JSON.stringify(kind)+')';}
module.exports={expression};
