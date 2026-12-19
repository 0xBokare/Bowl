'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {bounds,markup}=require('../src/core/inspection-tip.cjs');
test('tooltip avoids edges and escapes page markup',()=>{
 const v={x:20,y:15,width:800,height:600};
 for(const p of [{x:25,y:20},{x:800,y:610}]){
  const b=bounds(p,v);assert(b.x>=20&&b.y>=15&&b.x+b.width<=820&&b.y+b.height<=615);
  assert(p.x<b.x||p.x>b.x+b.width);
 }
 const html=markup({attributes:[{key:'class',value:'<img>'}],width:1,height:3,tag:'<script>'},[{key:'computedName',value:'<svg>'}],true);
 assert(!/<(svg|script|img)/.test(html));assert.match(html,/default-src 'none'/);
});
