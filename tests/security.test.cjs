'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const s=require('../src/core/security/analysis.cjs'),local=require('../src/core/security/local-test.cjs');
const origin='http://127.0.0.1:8000';
test('header observations distinguish missing evidence, HTTP HSTS and weak configurations',()=>{
 assert.equal(s.analyzeHeaders(origin,null).findings[0].verification,'insufficient-evidence');
 const result=s.analyzeHeaders(origin,{id:1,headers:{'strict-transport-security':'max-age=0','x-content-type-options':'unrecognized'}});
 assert.equal(result.findings.find(x=>x.title.includes('Strict Transport')).verification,'not-applicable');
 assert.equal(result.findings.find(x=>x.title.includes('MIME')).verification,'potentially-weak');
 assert(!result.findings.some(x=>x.severity==='high'||x.severity==='critical'));
});
test('cookie metadata excludes names and values and redacts paths',()=>{
 const result=s.analyzeCookies(origin,[{name:'secretname',value:'secretvalue',domain:'127.0.0.1',path:'/secretpath',secure:false,httpOnly:true,sameSite:'lax',session:true}]);
 assert.equal(result.rows[0].httpOnly,true);assert(!JSON.stringify(result).includes('secret'));assert.equal(result.findings.length,1);
});
test('form and transport observations reflect context, HTML export escapes hostile evidence',()=>{
 const forms=s.analyzeForms(origin,[{id:1,password:true,actionOrigin:'http://outside.test',crossOrigin:true}]);assert.equal(forms.length,2);
 const tlsOrigin='https://example.test';
 const transport=s.analyzeTransport(tlsOrigin,[{id:1,origin:'http://example.test',documentOrigin:tlsOrigin,blockedReason:'mixed-content',url:'http://example.test/',state:'failed'}]);assert.equal(transport[0].verification,'blocked');
 const t={private:false,contents:{getURL:()=>origin,isDestroyed:()=>false,isCrashed:()=>false},findings:[s.finding(origin,'forms','<script>alert(1)</script>','<img onerror=x>','Explanation','Fix')]};
 const html=s.report(t,'html','1');assert(!html.includes('<script>'));assert(html.includes('&lt;script&gt;'));assert(!html.includes('<img'));const md=s.report(t,'md','1');assert(!md.includes('<script>'));assert(md.includes('Recommendation:'));assert.equal(JSON.parse(s.report(t,'json','1')).findings.length,1);
 assert.throws(()=>s.report({...t,private:true},'json','1'),{code:'DENIED'});
});
test('local security test denies external, private, hidden, stale and replayed scope',()=>{
 const t={id:1,refs:{document:'doc'},contents:{getURL:()=>origin+'/zero-security-lab.html',isDestroyed:()=>false,isCrashed:()=>false},isInteractive:()=>true};
 const p=local.prepare(t,0),token=p.command.split(' ')[2];assert.equal(local.consume(t,token,1).origin,origin);assert.throws(()=>local.consume(t,token,2),{code:'DENIED'});
 assert.throws(()=>local.prepare({...t,private:true}),{code:'DENIED'});
 assert.throws(()=>local.prepare({...t,isInteractive:()=>false}),{code:'DENIED'});
 assert.throws(()=>local.prepare({...t,contents:{...t.contents,getURL:()=> 'https://example.com/zero-security-lab.html'}}),{code:'DENIED'});
 const p2=local.prepare(t,0);t.refs.document='changed';assert.throws(()=>local.consume(t,p2.command.split(' ')[2],1),{code:'DENIED'});
});

test('local scope cancellation prevents subsequent browser operations',async()=>{
 const t={id:1,refs:{document:'doc'},contents:{getURL:()=>origin+'/zero-security-lab.html',isDestroyed:()=>false,isCrashed:()=>false},isInteractive:()=>true};
 const token=local.prepare(t).command.split(' ')[2],controller=new AbortController(),calls=[];
 await assert.rejects(local.execute(t,token,controller.signal,{invoke:async(_t,name)=>{calls.push(name);controller.abort();}}),{code:'CANCELLED'});
 assert.deepEqual(calls,['page scan']);assert.equal(t.securityChallenge,null);
});
