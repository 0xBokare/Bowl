import {Browser} from '@bowl/sdk';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const b=await Browser.connect({socketPath:process.argv[2],instance:process.argv[3],
 label:"Node website QA",capabilities:["metadata","discover","dom","styles","accessibility","events"],
 credentialProvider:()=>readFileSync(0,"utf8").trim()});
try{
 await new Promise(resolve=>setTimeout(resolve,1800));
 const p=b.authorizedTab();
 assert.equal(await p.origin(),"https://example.com");
 assert((await p.title()).trim());
 await b.subscribe();
 assert.equal((await p.domSupport()).version,1);
 const node=(await p.domFind("a")).rows[0];
 assert.equal(node.tag,"a");
 assert((await p.domStyle(node.ref)).details.length);
 assert((await p.domAccessibility(node.ref)).details.length);
 assert((await p.scan()).elements.length);
 assert.equal((await b.workflowSupport()).version,2);
 await new Promise(resolve=>setTimeout(resolve,2800));
 console.log("LIVE_READER_OK");
} finally {await b.disconnect();}
