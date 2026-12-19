const {test}=require('node:test'),assert=require('node:assert/strict')
const {graph,move,decode,problems,templates,create,blank,labels}=require('../src/renderer/workflows/studio.ts')
const {compile}=require('../src/core/program.cjs')
test('all templates and supported node defaults compile',()=>{
 for(const plan of templates()){
 const parsed=decode(JSON.stringify(plan));assert.deepEqual(parsed,plan);assert.deepEqual(compile(parsed),compile(plan));assert.deepEqual(problems(parsed),[])
 }
 for(const action of Object.keys(labels))compile({...blank(),inputs:['sample'],steps:['break','continue'].includes(action)?[{...create('repeat'),steps:[create(action)]}]:[create(action)]})
})
test('ordered blocks preserve nested logic, breakpoints, inputs and loop bindings',()=>{
 const plan={...blank(),steps:[create('if'),create('repeat'),create('set')]}
 const after=move(plan,'steps.1','steps.0','then')
 assert.throws(()=>move(after,'steps.0','steps.0.then.1','steps'))
 assert.throws(()=>move(plan,'steps.1','steps.0','steps'))
 assert.deepEqual(compile(decode(JSON.stringify(after))),compile(after))
 assert.equal(plan.steps.length,3)
})
test('reject unsafe graph data, unknown operations and disconnected flow',()=>{
 const draft=JSON.stringify({...blank(),steps:[create('log')]})
 assert.throws(()=>decode(draft.replace('"log"','"script"')))
 assert.throws(()=>decode(draft.replace('"log"','"log","__proto__":{}')))
 const plan={...blank(),steps:[create('repeat')]};plan.steps[0].steps=plan.steps;assert.throws(()=>graph(plan))
 assert(problems({...blank(),steps:[{...create('if'),then:[create('set')]},create('fill')]}).length)
})
test('over-budget plans stay editable and never compile',()=>{
 const p={...blank(),steps:Array.from({length:31},()=>create('log'))}
 assert.equal(graph(decode(JSON.stringify(p))).length,31);assert.throws(()=>compile(p))
 assert.throws(()=>compile({...blank(),steps:[{...create('repeat'),count:21}]}))
})
