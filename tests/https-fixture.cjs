'use strict';
const {app,BrowserWindow}=require('electron'),assert=require('node:assert/strict'),https=require('node:https'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const root=process.env.ZERO_HTTPS_FIXTURE;if(!root)throw Error('Use isolated fixture runner');
app.setPath('userData',path.join(root,'profile'));const servers=[];
require('../src/main.cjs');
function stage(name){console.log('HTTPS_STAGE '+name);}
async function bounded(label,promise,ms=15000){let timer;try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(label+' timed out')),ms);})]);}finally{clearTimeout(timer);}}
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){for(let i=0;i<100;i++){const v=await fn();if(v)return v;await delay(100);}throw Error('HTTPS fixture timed out');}
async function listen(server){servers.push(server);await new Promise((r,j)=>{server.once('error',j);server.listen(0,'127.0.0.1',r);});return server.address().port;}
app.on('will-quit',()=>{for(const s of servers){s.closeAllConnections();s.close();}});
async function main(){
 stage('servers');const plain=await listen(http.createServer((req,res)=>{res.writeHead(200,{'Content-Type':'text/plain','Access-Control-Allow-Origin':'*'});res.end('loopback fixture');}));
 const ports={};
 for(const kind of ['valid','mismatch','untrusted','expired']){
  ports[kind]=await listen(https.createServer({key:fs.readFileSync(path.join(root,kind+'.key')),cert:fs.readFileSync(path.join(root,kind+'.crt'))},(req,res)=>{
   res.writeHead(200,{'Content-Type':'text/html','X-Content-Type-Options':'nosniff','Strict-Transport-Security':'max-age=3600','Set-Cookie':'fixture=not-exported; Secure; HttpOnly; SameSite=Lax'});
   res.end('<title>Zero HTTPS fixture</title><p>Local HTTPS fixture</p>');
  }));
 }
 stage('app ready');await app.whenReady();
 const win=await until(()=>BrowserWindow.getAllWindows()[0]);stage('window');win.show();win.focus();await until(()=>bounded('renderer readiness',win.webContents.executeJavaScript('Boolean(window.zero && document.querySelector("#tabs button"))'),3000).catch(()=>false));stage('renderer ready');
 const run=async line=>{stage(line.split(' ').slice(0,2).join(' '));return bounded('command '+line.split(' ')[0],win.webContents.executeJavaScript('window.zero.command('+JSON.stringify(line)+')'),25000);};
 const ok=async line=>{const r=await run(line);assert(r.ok,JSON.stringify(r));return r.data;};
 const origin='https://127.0.0.1:'+ports.valid;
 await ok('open http://127.0.0.1:'+plain);stage('warmup document loaded');await ok('network start');await ok('open '+origin);
 const view=await until(()=>win.contentView.children.find(v=>v.webContents?.getURL().startsWith(origin)));
 assert.equal(view.webContents.getLastWebPreferences().sandbox,true);
 const headers=await ok('security headers');assert(headers.available);assert(headers.findings.some(f=>f.evidence==='x-content-type-options: nosniff'));
 const cookies=await ok('security cookies');assert(cookies.rows.some(c=>c.secure&&c.httpOnly));assert(!JSON.stringify(cookies).includes('not-exported'));
 const transport=await ok('security transport');assert.equal(transport.origin,origin);assert(transport.tls.some(t=>t.state==='secure'));
 stage('loopback subresource');const mixed=await bounded('mixed content',view.webContents.executeJavaScript("fetch('http://127.0.0.1:"+plain+"').then(r=>r.ok?'allowed':'http-error').catch(()=> 'blocked')"));
 assert(['allowed','blocked'].includes(mixed));console.log('HTTPS_LOOPBACK_HTTP_BEHAVIOR '+mixed);
 for(const [kind,error] of [['mismatch','ERR_CERT_COMMON_NAME_INVALID'],['untrusted','ERR_CERT_AUTHORITY_INVALID'],['expired','ERR_CERT_DATE_INVALID']]){
  stage(kind);await assert.rejects(bounded(kind,view.webContents.loadURL('https://127.0.0.1:'+ports[kind])),e=>String(e).includes(error));
 }
 console.log('PHASE7_HTTPS_REGRESSION trusted local TLS, redacted cookie, hostname mismatch and untrusted certificate rejection verified');
 win.close();
}
const timeout=setTimeout(()=>{console.error('HTTPS watchdog');app.exit(1);},80000);timeout.unref();
main().catch(e=>{console.error(e);app.exit(1);});
