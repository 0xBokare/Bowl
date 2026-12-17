'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),net=require('node:net'),{randomUUID}=require('node:crypto');
const {createServer}=require('../src/main/automation/server.cjs'),{error,limits,methods}=require('../src/core/protocol/schemas.cjs'),{Client}=require('./reference-clients/node.cjs');
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,label='condition'){for(let i=0;i<200;i++){const v=fn();if(v)return v;await delay(10);}throw Error('Timeout '+label);}
function fixture(){let clock=Date.now(),doc='doc-one',origin='http://127.0.0.1:3000',effects=0,privateTab=false;
 const adapter={capture(){if(privateTab)throw error('PRIVATE_TAB_DENIED');return {tabId:1,documentId:doc,origin};},validate(s){if(privateTab)throw error('PRIVATE_TAB_DENIED');if(s.documentId!==doc)throw error('DOCUMENT_CHANGED');if(s.origin!==origin)throw error('ORIGIN_CHANGED');},async perform(scope,method,p,spec,signal){adapter.validate(scope);if(method==='wait.visible'){await new Promise(r=>{const t=setTimeout(r,1000);signal.addEventListener('abort',()=>{clearTimeout(t);r();},{once:true});});if(signal.aborted)throw error('OPERATION_CANCELLED');}if(method==='element.click')effects++;return method==='page.title'?{title:'Fixture'}:method==='element.click'?{dispatched:true,verified:null}:{condition:'visible',matched:true,elapsedMs:1};}};
 const server=createServer({adapter,now:()=>clock});return {server,advance:ms=>clock+=ms,document:()=>doc='doc-two',origin:()=>origin='http://127.0.0.1:3001',private:()=>privateTab=true,effects:()=>effects};}
async function approved(server,caps=['metadata']){const pair=server.issue(),client=new Client(pair.socketPath,pair.instance),pending=client.connect(pair.code,'Fixture client',caps);pending.catch(()=>{});const req=await until(()=>server.status().pending[0],'pending pairing');assert.equal(server.approve(req.id,true),true);await pending;return {pair,client};}
async function raw(path,value){return new Promise((resolve,reject)=>{const socket=net.createConnection(path),timer=setTimeout(()=>{socket.destroy();reject(Error('raw timeout'));},3000);let buf='';socket.on('error',e=>{clearTimeout(timer);reject(e);});socket.on('connect',()=>socket.write(value));socket.on('data',chunk=>{buf+=chunk;const end=buf.indexOf('\n');if(end>=0){clearTimeout(timer);socket.destroy();resolve(JSON.parse(buf.slice(0,end)));}});});}
const skip=process.platform!=='linux'||process.getuid()===0;
test('strict method schemas and bounded method registry',()=>{assert.equal(methods['eval'],undefined);assert.equal(methods['page.scan'].params.safeParse({limit:101}).success,false);assert.equal(methods['page.title'].params.safeParse({tabId:2}).success,false);assert.equal(methods['element.click'].params.safeParse({ref:'role=button'}).success,false);assert.equal(methods['element.fill'].params.safeParse({ref:'@0123456789abcdef-1',value:'x'.repeat(257)}).success,false);});
test('real Unix transport: default disabled, permissions, malformed and unauthenticated frames, one-use pairing, scoped requests, revocation',{skip},async()=>{const f=fixture(),s=f.server;assert.equal(s.status().enabled,false);const status=await s.enable();const socket=status.socketPath;try{
 assert.equal(fs.statSync(socket).mode&0o777,0o600);assert.equal(fs.statSync(require('node:path').dirname(socket)).mode&0o777,0o700);
 const unauth=await raw(socket,JSON.stringify({version:1,id:'x',method:'page.title',params:{}})+'\n');assert.equal(unauth.error.code,'AUTHENTICATION_REQUIRED');
 assert.equal((await raw(socket,'{bad}\n')).error.code,'INVALID_REQUEST');assert.equal((await raw(socket,'x'.repeat(limits.frame+1)+'\n')).error.code,'PAYLOAD_TOO_LARGE');
 assert.equal((await raw(socket,'{"version":2,"id":"x"}\n')).error.code,'UNSUPPORTED_VERSION');
 const {client,pair}=await approved(s);try{
 assert.equal((await client.request('page.title')).title,'Fixture');
 await assert.rejects(client.request('element.click',{ref:'@0123456789abcdef-1'}),{code:'CAPABILITY_DENIED'});assert.equal(f.effects(),0);
 await assert.rejects(client.request('page.title',{tabId:2}),{code:'INVALID_REQUEST'});
 await assert.rejects(client.request('process.exec',{}),{code:'UNSUPPORTED_METHOD'});
 const replay=new Client(socket,status.instance);try{await assert.rejects(replay.connect(pair.code,'Replay'),{code:'AUTHENTICATION_FAILED'});}finally{replay.closePending();}
 const stolen=new Client(socket,status.instance);try{stolen.session=client.session;stolen.token=client.token;await assert.rejects(stolen.request('page.title'),{code:'AUTHENTICATION_REQUIRED'});}finally{stolen.closePending();}
 s.revoke(client.session);await until(()=>client.closed,'revoked socket');assert.equal(s.status().clients.length,0);
 }finally{client.closePending();}
 const expired=s.issue();f.advance(limits.pairMs+1);const c=new Client(socket,status.instance);try{await assert.rejects(c.connect(expired.code,'Expired'),{code:'AUTHENTICATION_FAILED'});}finally{c.closePending();}
 f.private();assert.throws(()=>s.issue(),{code:'PRIVATE_TAB_DENIED'});
 }finally{await s.disable();}assert.equal(fs.existsSync(socket),false);
});
test('duplicate requests, bounded one-in-flight, cancellation, document/origin invalidation and expiry',{skip},async()=>{const f=fixture(),s=f.server;await s.enable();try{
 const {client:c}=await approved(s,['metadata','discover','interact','events']);await c.request('events.subscribe');const ref='@0123456789abcdef-1',id=randomUUID();
 await c.request('element.click',{ref},id);await assert.rejects(c.request('element.click',{ref},id),{code:'INVALID_REQUEST'});assert.equal(f.effects(),1);
 const waitId=randomUUID(),pending=c.request('wait.visible',{ref,timeoutMs:1000},waitId);pending.catch(()=>{});await until(()=>s.status().clients[0]?.operation?.id===waitId);
 await assert.rejects(c.request('page.title'),{code:'OPERATION_BUSY'});assert.equal((await c.request('request.cancel',{id:waitId})).requested,true);await assert.rejects(pending,{code:'OPERATION_CANCELLED'});
 assert(c.events.some(e=>e.event==='operation.started'));
 f.document();s.sweep();await until(()=>c.closed);assert.equal(s.status().clients.length,0);
 const {client:c2}=await approved(s);f.origin();s.sweep();await until(()=>c2.closed);
 const {client:c3}=await approved(s);f.advance(limits.sessionMs+1);s.sweep();await until(()=>c3.closed);
 }finally{await s.disable();}
});

test('socket substitution fails closed without deleting unrelated replacement entries',{skip},async()=>{const f=fixture(),s=f.server;const {socketPath}=await s.enable(),dir=require('node:path').dirname(socketPath),moved=dir+'-moved',sub=fs.mkdtempSync('/tmp/owl-substitution-');const sentinel=require('node:path').join(sub,'automation.sock');fs.writeFileSync(sentinel,'unrelated');const {client}=await approved(s);try{fs.renameSync(dir,moved);fs.symlinkSync(sub,dir);assert.throws(()=>s.issue(),{code:'BROWSER_UNAVAILABLE'});await assert.rejects(client.request('page.title'));await until(()=>client.closed);await s.disable();assert.equal(fs.readFileSync(sentinel,'utf8'),'unrelated');}finally{client.closePending();await s.disable().catch(()=>{});for(const p of [dir,moved,sub])fs.rmSync(p,{recursive:true,force:true});}});
test('resource ceilings, explicit denial and revocation during a pending operation',{skip},async()=>{const f=fixture(),s=f.server;await s.enable();const clients=[];try{const ticket=s.issue(),denied=new Client(ticket.socketPath,ticket.instance),pending=denied.connect(ticket.code,'Denied fixture',['metadata']);pending.catch(()=>{});const req=await until(()=>s.status().pending[0]);s.approve(req.id,false);await assert.rejects(pending,{code:'USER_DENIED'});denied.closePending();
 for(let i=0;i<limits.clients;i++){const {client}=await approved(s,['metadata','discover','events']);clients.push(client);}
 const extra=s.issue(),extraClient=new Client(extra.socketPath,extra.instance),extraPending=extraClient.connect(extra.code,'Extra fixture',['metadata']);extraPending.catch(()=>{});const extraReq=await until(()=>s.status().pending[0]);assert.equal(s.approve(extraReq.id,true),false);await assert.rejects(extraPending,{code:'RATE_LIMITED'});extraClient.closePending();
 const first=clients[0];await first.request('events.subscribe');const id=randomUUID(),operation=first.request('wait.visible',{ref:'@0123456789abcdef-1',timeoutMs:1000},id);operation.catch(()=>{});await until(()=>s.status().clients[0]?.operation?.id===id);s.revoke(first.session);await assert.rejects(operation);await until(()=>first.closed);assert.equal(f.effects(),0);
 const next=clients[1];for(let i=0;i<limits.rate-1;i++)await next.request('page.title');await assert.rejects(next.request('page.title'),{code:'RATE_LIMITED'});await until(()=>next.closed);s.stopAll();await until(()=>clients.every(c=>c.closed));assert.equal(s.status().clients.length,0);
 }finally{for(const c of clients)c.closePending();await s.disable();}});
