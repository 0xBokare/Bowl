import {prepare} from "./prepare.mjs";
import {parseArgs} from "node:util";
import {journal} from "./journal.mjs";
import {setTimeout as wait} from "node:timers/promises";

const {values:args}=parseArgs({options:{
  "start-at":{type:"string"},
  folder:{type:"string",default:"articles"},
  minutes:{type:"string",default:"120"},
  publish:{type:"string"}, run:{type:"string"}, resume:{type:"boolean"}
}});
const articles=prepare(args.folder);
const scheduled=args["start-at"];
if(scheduled!==undefined){
  const at=Date.parse(scheduled);
  const iso=/^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.exec(scheduled);
  const now=Date.now();
  if(!iso||!Number.isFinite(at)||new Date(iso[1]+"T00:00:00Z").toISOString().slice(0,10)!==iso[1]||
     at<=now||at-now>7200000)
    throw Error("Use a future ISO timestamp with timezone within two hours");
  console.log("Planned start",new Date(at).toISOString());
  if(args.publish){

    while(Date.now()<at)await wait(Math.min(30000,at-Date.now()));
    if(JSON.stringify(articles)!==JSON.stringify(prepare(args.folder)))throw Error("Scheduled files changed");
    if(Date.now()-at>30000)throw Error("Missed start. Check the clock and reschedule.");
  }
}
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
  const {offset,close,record}=journal(args.run,target,articles,args.resume);
  try {
    if(offset)console.log("Skipping",offset,"confirmed articles");
    const start=performance.now();
    let previous=-Infinity;
    for(let i=offset;i<articles.length;i++){
      const item=articles[i];
      const due=Math.max(start+(i-offset)*period,previous+0.9*period);
      if((i-offset)%10===0)console.log("Remaining",articles.length-i,"• next slot in",Math.ceil(Math.max(0,due-performance.now())/1000),"s • estimated last slot",new Date(Date.now()+Math.max(0,due-performance.now())+(articles.length-i-1)*period).toISOString());
      while(performance.now()<due)await wait(Math.ceil(due-performance.now()));
      if(performance.now()-start>=duration*60000)throw Error("Window expired. Check the journal.");
      const key={file:item.file,hash:item.hash};
      record({...key,state:"started"});
      console.log(i+1,"/",articles.length,item.file,"sending");
      previous=performance.now();
      if(previous-start>=duration*60000)throw Error("Window expired during journal sync. Reconcile before resuming.");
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
  }finally{close();}
}
