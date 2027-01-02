// Local preview by default. --submit requires an approved Bowl active-tab launch.
import {createHash} from "node:crypto";
import fs from "node:fs";
import {parseArgs} from "node:util";
import {setTimeout as wait} from "node:timers/promises";
import {records} from "@bowl/sdk/records";

const {values:args} = parseArgs({options:{
  data:{type:"string",multiple:true}, start:{type:"string"}, reconcile:{type:"string"}, audit:{type:"boolean"}, resume:{type:"boolean"}, submit:{type:"boolean"}
}});
if(args.data?.length!==1)throw Error("Choose exactly one roster with --data");
args.data=args.data[0];
function millionths(value){
  const [whole,fraction=""]=value.split(".");
  return BigInt(whole)*1000000n+BigInt(fraction.padEnd(6,"0"));
}
if (!args.data || fs.statSync(args.data).size > 1048576) throw Error("Choose a CSV up to 1 MiB");
const data=fs.readFileSync(args.data);
const rows = records(new TextDecoder("utf8",{fatal:true}).decode(data),false,",",true);
const seen = new Set();
for(const [i,row] of rows.entries()){
  const {roll,dob,marks,maximum,email}=row;
  const date=new Date(dob+"T00:00:00Z");
  if(Object.keys(row).join()!=="roll,name,dob,subject,marks,maximum,email" ||
     Object.values(row).some(v=>!v||v.trim()!==v||/(?! )[\p{C}\p{Z}]/u.test(v)) ||
     !/^[A-Za-z0-9_-]{1,32}$/.test(roll)||seen.has(roll)||
     !/^[^@\s]+@[^@.\s]+\.[^@\s]+$/.test(email)||
     !/^\d{4}-\d{2}-\d{2}$/.test(dob)||!Number.isFinite(+date)||date.getUTCFullYear()<1||
     date.toISOString().slice(0,10)!==dob||+date>Date.now()||
     ![marks,maximum].every(n=>/^\d{1,6}(?:\.\d{1,6})?$/.test(n)))
    throw Error("Check missing, invalid or duplicate data in record "+(i+1));
  seen.add(roll);
  const earned=millionths(marks),limit=millionths(maximum);
  if(!limit||earned>limit)throw Error("Check marks in record "+(i+1));
  row.percentage=String(Number((earned*10000n+limit/2n)/limit)/100);
  row.result=earned*100n>=limit*40n?"Pass":"Fail";
}
const form=fs.readFileSync(new URL("./form.json",import.meta.url));
const cfg=JSON.parse(new TextDecoder("utf8",{fatal:true}).decode(form));
const fields=Object.entries(cfg.fields), labels=[...Object.values(cfg.fields),cfg.button];
if(!Object.hasOwn(cfg.fields,"roll")||fields.some(([key])=>!Object.hasOwn(rows[0],key))||
   labels.some(s=>typeof s!=="string"||!s.trim())||new Set(labels).size!==labels.length||
   cfg.receipt.split("{roll}").length!==2||cfg.receipt.endsWith("{roll}")||!cfg.title.trim())
  throw Error("Review form.json and include a delimited receipt");
const selector=cfg.receiptSelector===undefined?"#receipts>li":cfg.receiptSelector;
if(typeof selector!=="string"||!/^#[A-Za-z_][A-Za-z0-9_-]{0,47}(?:>[A-Za-z][A-Za-z0-9-]{0,19})?$/.test(selector)||
   cfg.receipt.length>100||cfg.receipt.trim()!==cfg.receipt||/(?! )[\p{C}\p{Z}]/u.test(cfg.receipt))
  throw Error("Use a short single-line receipt and #id or #id>tag receiptSelector");
async function verifyReceipt(page,roll,expected,submitted){
  const result=await page.domFind("visible:"+selector+"&text~="+roll);
  if(result.more)throw Error("Incomplete receipt search. Review the portal before continuing.");
  // Ignore only exact receipts for a different ID, never conflicting messages.
  const [prefix,suffix]=cfg.receipt.split("{roll}");
  const hits=result.rows.filter(({text,visible,children})=>{
    if(!visible||children!==1||!text.startsWith(prefix)||!text.endsWith(suffix))return true;
    const other=text.slice(prefix.length,text.length-suffix.length);
    return !/^[A-Za-z0-9_-]{1,32}$/.test(other)||other.toLowerCase()===roll.toLowerCase();
  });
  if(!submitted&&hits.length)throw Error("Existing receipt. Review before continuing.");
  if(submitted&&!(hits.length===1&&hits[0].visible&&hits[0].children===1&&hits[0].text===expected))
    throw Error("Unconfirmed submission. Check the portal before continuing.");
}
if((args.audit&&args.submit)||(args.resume&&!args.submit)||((args.resume||args.audit)&&args.start!==undefined))
  throw Error("Choose --audit alone or --submit with either --resume or --start");
const reconcile=args.reconcile!==undefined;
if(reconcile&&(args.audit||args.submit||args.resume||args.start!==undefined||!/^[1-9]\d{0,4}$/.test(args.reconcile)))
  throw Error("Use --reconcile N alone");
const size=Math.floor(12/labels.length);
let start=Number(args.start??"1");
if(!Number.isInteger(start)||start<1||start>rows.length)throw Error("Check --start");
console.log(rows.length,"records, up to",size,"per session");
if(!args.submit&&!args.audit&&!reconcile){
  const lines=rows.map((r,i)=>[i+1,r.percentage,r.result].join(","));
  console.log(lines.slice(0,20).join("\n"));
  fs.writeFileSync("grades.csv","record,percentage,result\n"+lines.join("\n")+"\n",{flag:"wx",mode:0o600});
  console.log("Preview only. Saved grades.csv");
}else{
  const digest=createHash("sha256").update(data).update("\0").update(form).digest("hex");
  const header="record,status,batch\n";
  const files=fs.readdirSync(".");
  const logs=new Set(files.filter(name=>/^submission-[0-9]+\.csv$/.test(name)));
  const attempts=new Set(files.filter(name=>name.startsWith("college-attempt-")&&name.endsWith(".sha256")));
  if(attempts.size!==logs.size)throw Error("Missing journal or attempt marker. Check submission history manually.");
  const proofs=new Set(files.filter(name=>/^reconciliation-[0-9]+\.csv$/.test(name)));
  if(reconcile&&Number(args.reconcile)!==logs.size)throw Error("Only the last started row can be reconciled");
  if(args.resume||args.audit||reconcile){
    if(logs.size>rows.length)throw Error("Check submission history against the roster");
    start=logs.size+1;
  }
  if(logs.size!==start-1)throw Error("Check submission history and --start before continuing");
  for(const name of proofs)if(!logs.has(name.replace("reconciliation-","submission-")))
    throw Error("Orphan reconciliation. Check submission history");
  const matches=(file,expected)=>{
    const stat=fs.lstatSync(file,{throwIfNoEntry:false});
    return stat?.isFile()&&stat.size===expected.length&&fs.readFileSync(file,"utf8")===expected;
  };
  for(let i=1;i<start;i++){
    if(!matches("college-attempt-"+i+".sha256",i+","+digest+"\n"))
      throw Error("Unconfirmed or changed batch at record "+i+". Review portal receipts.");
    const file="submission-"+i+".csv",proof="reconciliation-"+i+".csv";
    const started=header+i+",started,"+digest+"\n";
    const complete=started+i+",confirmed,"+digest+"\n";
    const verified=header+i+",reconciled,"+digest+"\n";
    const requested=reconcile&&Number(args.reconcile)===i;
    if(requested&&!proofs.has(proof)&&matches(file,started)){
      const {Browser}=await import("@bowl/sdk");
      const client=await Browser.current(["metadata","dom"]);
      try{
        const page=client.authorizedTab();
        if(await page.origin()!==cfg.origin||await page.title()!==cfg.title)
          throw Error("Wrong page. Check the original destination.");
        const roll=rows[i-1].roll;
        await verifyReceipt(page,roll,cfg.receipt.replace("{roll}",roll),true);
      }finally{await client.disconnect();}
      if(!matches(file,started))throw Error("Journal changed during verification");
      fs.writeFileSync(proof,verified,{flag:"wx",mode:0o600,flush:true});
      console.log("Reconciled record "+i+". No submission sent.");
      break;
    }
    const valid=proofs.has(proof)?matches(file,started)&&matches(proof,verified):matches(file,complete);
    if(!valid)throw Error("Unconfirmed or changed batch at record "+i+". Review portal receipts.");
    if(requested)throw Error("Record already confirmed");
  }
  if(!reconcile&&(args.audit||start>rows.length)){
    console.log("Journal confirmed "+logs.size+" of "+rows.length+".",start>rows.length?"Complete.":"Next --start "+start);
  }else if(!reconcile)await submitGroup(start,digest,header);
}
async function submitGroup(start,digest,header){
  const {Browser}=await import("@bowl/sdk");
  const client=await Browser.current(["metadata","discover","interact","extract","dom"]);
  try{
    const page=client.authorizedTab();
    if(await page.origin()!==cfg.origin||await page.title()!==cfg.title)
      throw Error("Wrong page. No submission started.");
    if(start>1)await wait(10000);
    const last=Math.min(rows.length,start+size-1);
    for(let i=start;i<=last;i++){
      const row=rows[i-1], receipt=cfg.receipt.replace("{roll}",row.roll);
      await verifyReceipt(page,row.roll,receipt,false);
      if((await page.extractText()).includes(receipt))throw Error("Existing receipt for record "+i);
      const scan=await page.scan(100);
      if(scan.possiblyTruncated)throw Error("Incomplete scan. Inspect the form before continuing.");
      for(const label of labels){
        const hits=scan.elements.filter(e=>e.name===label);
        if(hits.length!==1||!hits[0].visible||!hits[0].enabled)
          throw Error("A control is missing, ambiguous or unavailable.");
      }
      fs.writeFileSync("college-attempt-"+i+".sha256",i+","+digest+"\n",{flag:"wx",mode:0o600,flush:true});
      const fd=fs.openSync("submission-"+i+".csv","wx",0o600);
      try{
        fs.writeSync(fd,header+i+",started,"+digest+"\n");fs.fsyncSync(fd);
        for(const [key,label] of fields){
          await wait(200); // Keep discovery and writes within the session rate limit.
          await (await page.locator(label).one()).fill(row[key]);
        }
        await (await page.locator(cfg.button).one()).click();
        await page.waitForText(receipt);
        await verifyReceipt(page,row.roll,receipt,true);
        fs.writeSync(fd,i+",confirmed,"+digest+"\n");fs.fsyncSync(fd);
      }finally{fs.closeSync(fd);}
      console.log("Confirmed record",i);
      if(i<last)await wait(10000);
    }
    console.log(last===rows.length?"Finished":"Review receipts. Next --start "+(last+1));
  }finally{await client.disconnect();}
}
