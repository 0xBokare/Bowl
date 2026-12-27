import {useRef} from 'react';
export function ResizeHandle({axis,value,min,max,onPreview,onCommit,reverse=false,label}:{label?:string;reverse?:boolean;axis:'x'|'y';value:number;min:number;max:number;onPreview:(v:number)=>void;onCommit:(v:number)=>void}){
 const drag=useRef<{id:number;start:number;value:number}|null>(null),clamp=(v:number)=>Math.round(Math.min(max,Math.max(min,v)));
 // A quick release may arrive before the next coalesced pointermove.
 function position(d:{start:number;value:number},e:{clientX:number;clientY:number}){
  return clamp(d.value+(reverse?-1:1)*(d.start-(axis==='x'?e.clientX:e.clientY)));
 }
 function cancel(){const d=drag.current;if(d){drag.current=null;onPreview(d.value);}}
 return <div className={'resize-handle '+(axis==='x'?'vertical':'horizontal')} role="separator" tabIndex={0} aria-label={label??(axis==='x'?'Resize inspector':'Resize terminal')} aria-orientation={axis==='x'?'vertical':'horizontal'} aria-valuemin={min} aria-valuemax={max} aria-valuenow={value} onPointerDown={e=>{if(e.button!==0||!e.isPrimary)return;e.currentTarget.focus({preventScroll:true});e.currentTarget.setPointerCapture(e.pointerId);drag.current={id:e.pointerId,start:axis==='x'?e.clientX:e.clientY,value};e.preventDefault();}} onPointerMove={e=>{const d=drag.current;if(d&&d.id===e.pointerId){onPreview(position(d,e));}}} onPointerUp={e=>{const d=drag.current;if(d&&d.id===e.pointerId){drag.current=null;onCommit(position(d,e));}}} onPointerCancel={cancel} onLostPointerCapture={cancel} onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();cancel();return;}if(drag.current)return;if(e.key==='Home'||e.key==='End'){e.preventDefault();e.stopPropagation();onCommit(e.key==='Home'?min:max);return;}const keys=axis==='x'?['ArrowLeft','ArrowRight']:['ArrowUp','ArrowDown'];if(keys.includes(e.key)){e.preventDefault();e.stopPropagation();onCommit(clamp(value+(reverse?-1:1)*(e.key===keys[0]?20:-20)));}}}/>;
}
