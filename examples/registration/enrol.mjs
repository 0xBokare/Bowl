import { Browser, planBatches } from "@bowl/sdk";
import { parseArgs } from "node:util";
import fs from "node:fs";
const { values:args, positionals }=parseArgs({allowPositionals:true,options:{
  data:{type:"string",default:"enrol-data.json"},size:{type:"string",default:"2"},
  "skip-invalid":{type:"boolean"}
}});
const { groups,rejected }=planBatches(JSON.parse(fs.readFileSync(args.data,"utf8")),"student",Number(args.size));
console.log("Group sizes",groups.map(g=>g.positions.length),"Rejected rows",rejected);
if(!positionals.length)process.exit(0);
if(positionals.length!==1||!groups.length||groups.length>10||rejected.length&&!args["skip-invalid"])
  throw Error("Review rejected records and choose 1–10 groups");
const caps=["metadata","discover","extract","interact"];
const report=fs.openSync("enrol-node.jsonl","wx",0o600);
function log(positions,status){
  for(const row of positions)fs.writeFileSync(report,JSON.stringify({row,status})+"\n");
  fs.fsyncSync(report);
}
try{
  log(rejected,"invalid");
  for(const group of groups)log(group.positions,"pending");
  for(const [i,group] of groups.entries()){
    const browser=await (i?Browser.nextStage(caps):Browser.current(caps));
    try{
      const page=browser.authorizedTab();
      if(await page.origin()!=="http://127.0.0.1:8766"||await page.title()!=="Practice enrolment")
        throw Error("Check destination");
      log(group.positions,"unresolved");
      const result=await (await browser.runBatch(positionals[0],group.records)).result;
      if(result.confirmed!==group.positions.length)throw Error("Reconcile this group in Operations");
      log(group.positions,"confirmed");
      console.log("Confirmed rows",group.positions);
    }finally{await browser.disconnect();}
  }
}finally{fs.closeSync(report);}
