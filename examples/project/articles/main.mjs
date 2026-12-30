import {prepare} from "./prepare.mjs";
import {parseArgs} from "node:util";
import {openSync,writeSync,fsyncSync,closeSync} from "node:fs";
import {setTimeout as wait} from "node:timers/promises";

const {values:args}=parseArgs({options:{
  folder:{type:"string",default:"articles"},
  minutes:{type:"string",default:"120"},
  publish:{type:"string"}, run:{type:"string"}
}});
const articles=prepare(args.folder);
const duration=Number(args.minutes);
if(!Number.isFinite(duration)||duration<=0||duration>150)throw Error("Set 1–150 minutes or a positive fraction");
const period=60000*duration/articles.length;
console.log(articles.length,"files •",articles.reduce((n,a)=>n+a.words,0),"words •",period/1000,"seconds per slot");
if(!args.publish){
  articles.forEach((a,i)=>console.log(i+1,a.file,a.words,"words"));
  console.log("Preview only. No network requests.");
}else{
  const target=new URL(args.publish);
  if(target.username||target.password||target.search||target.hash||
     !(target.protocol==="https:"||(target.hostname==="127.0.0.1"&&target.protocol==="http:")))
    throw Error("Use your authorized HTTPS endpoint or local practice server");
  if(!args.run||!/^[a-zA-Z0-9_-]{1,50}$/.test(args.run))throw Error("Supply a new --run name");
  // Never resume uncertain requests by replaying them.
  const fd=openSync(args.run+".jsonl","wx",0o600);
  function record(entry){
    writeSync(fd,JSON.stringify({...entry,at:new Date().toISOString()})+"\n");
    fsyncSync(fd);
  }
  try {
    const start=performance.now();
    let previous=-Infinity;
    for(const [i,item] of articles.entries()){
      const due=Math.max(start+i*period,previous+0.9*period);
      while(performance.now()<due)await wait(Math.ceil(due-performance.now()));
      if(performance.now()-start>=duration*60000)throw Error("Window expired. Check the journal.");
      const key={file:item.file,hash:item.hash};
      record({...key,state:"started"});
      console.log(i+1,"/",articles.length,item.file,"sending");
      previous=performance.now();
      const response=await fetch(target,{
        method:"POST",redirect:"error",signal:AbortSignal.timeout(15000),
        headers:{"Content-Type":"application/json","Idempotency-Key":item.hash},
        body:JSON.stringify({title:item.title,body:item.body})
      });
      // This example expects a documented receipt ID. Adapt this contract to your API.
      const receipt=response.headers.get("X-Article-Id")||"";
      await response.body?.cancel();
      const ok=[200,201].includes(response.status)&&/^[A-Za-z0-9_-]{1,100}$/.test(receipt);
      record({...key,state:ok?"confirmed":"unresolved",status:response.status,receipt:ok?receipt:null});
      if(!ok)throw Error("Unverified publication. Check the server before continuing.");
      console.log(item.file,"confirmed",response.status,receipt);
    }
  }finally{closeSync(fd);}
}
