'use strict';
// Export documentation from the actual authoritative runtime schema. No secrets.
const {z}=require('zod');
const {hello,request,methods,limits,capabilities}=require('../src/core/protocol/schemas.cjs');
const schema=x=>z.toJSONSchema(x,{io:'input'});
console.log(JSON.stringify({version:1,limits,capabilities,connect:schema(hello),request:schema(request),methods:Object.fromEntries(Object.entries(methods).map(([name,m])=>[name,{capability:m.capability,kind:m.kind,params:schema(m.params)}]))},null,2));
