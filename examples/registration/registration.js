// Run once on the loopback synthetic registration fixture.
async function main() {
  const fs = await import("node:fs");
  const {parseArgs} = await import("node:util");
  const {Browser} = await import("@bowl/sdk");
  const {confirmedPrefix, hasReceipt, readSubmissionCsv} = await import("@bowl/sdk/submissions");
  const {values} = parseArgs({options:{audit:{type:"boolean"},resume:{type:"boolean"}, data:{type:"string",multiple:true}}});
  if(values.data?.length>1)throw Error("Choose exactly one roster with --data");
  const data = values.data?.[0] ?? "students.csv";
  if (fs.statSync(data).size > 16384) throw Error("File too large");
  const fields = {name:"Student name",email:"Contact address",roll_number:"Roll number",course:"Course code",marks:"Exam marks"};
  const raw = fs.readFileSync(data);
  const batch = (await import("node:crypto")).createHash("sha256").update(raw).digest("hex");
  const seen = new Set();
  const rows = readSubmissionCsv(raw, Object.keys(fields)).map((row,i) => {
    const {name,email,roll_number:id,course,marks} = row;
    let state;
    if (!/^\d{3}$/.test(id) || !name.trim() || !course.trim() ||
        !/^[^@\s]+@[^@.\s]+\.[^@\s]+$/.test(email) || !/^\d{1,3}$/.test(marks) || +marks>100) state="invalid";
    else if (seen.has(id)) state="duplicate";
    else {
      seen.add(id);
      state = +marks>=40 ? "eligible" : "ineligible";
    }
    return {row,state,index:i+1};
  });
  if(rows.filter(r=>r.state==="eligible").length>2) throw Error("Use at most two eligible students");
  const c=fs.constants;
  if(values.audit&&values.resume)throw Error("Use --audit or --resume separately");
  const mode=values.audit?c.O_RDONLY:c.O_RDWR|c.O_APPEND|(values.resume?0:c.O_CREAT|c.O_EXCL);
  const fd=fs.openSync("node-report.jsonl",mode|c.O_NOFOLLOW|c.O_NONBLOCK,0o600);
  try {
    const info=fs.fstatSync(fd);
    if(!info.isFile()||info.size>65536||info.nlink!==1)throw Error("Unsafe report");
    const previous=fs.readFileSync(fd,"utf8");
    const count=(values.audit||values.resume)?confirmedPrefix(previous,batch,rows.map(r=>r.state)):0;
    const attempts=new Set(previous.split("\n").filter(Boolean).map(line=>JSON.parse(line))
      .filter(event=>event.status==="started").map(event=>event.row));
    for(let i=1;i<=20;i++){
      const marker="node-attempt-"+i+".sha256";
      const stat=fs.lstatSync(marker,{throwIfNoEntry:false});
      if(Boolean(stat)!==attempts.has(i) || (stat&&(!stat.isFile()||stat.size!==65||
          fs.readFileSync(marker,"utf8")!==batch+"\n")))
        throw Error("Report and attempt markers disagree. Review this batch.");
    }
    if(values.audit){
      console.log("Local history verified: "+count+"/"+rows.length+" resolved, including skipped rows");
      return;
    }
    const record=(row,status)=>{
      fs.writeFileSync(fd,JSON.stringify({row,status,batch})+"\n");
      fs.fsyncSync(fd);
    };
    const browser=await Browser.current(["metadata","discover","interact","extract","dom"]);
    try {
      const page=browser.authorizedTab();
      if(await page.origin()!=="http://127.0.0.1:8766" || await page.title()!=="Practice registration")
        throw Error("Open the local registration fixture");
      let submitted=false;
      for(const {row,state,index} of rows){
        if(state!=="eligible"){if(index>count)record(index,state);continue;}
        const receipt="Registered ["+row.roll_number+"]";
        const present=async()=>hasReceipt(await page.domFind("visible:#receipts>li&text~="+row.roll_number),receipt);
        if(submitted&&index>count)await new Promise(resolve=>setTimeout(resolve,10000));
        if(await present()){
          if(index>count)record(index,"existing");
          continue;
        }
        if(index<=count)throw Error("Missing receipt for row "+index+". Reconcile manually.");
        fs.writeFileSync("node-attempt-"+index+".sha256",batch+"\n",{flag:"wx",mode:0o600,flush:true});
        record(index,"started");
        try {
          for(const [key,label] of Object.entries(fields))
            await (await page.locator(label).one()).fill(row[key]);
          await (await page.locator("Register student").one()).click();
          await page.waitForText(receipt);
          if(!await present())throw Error("Missing receipt. Check the destination.");
        } catch(error) {
          record(index,"review");
          throw error;
        }
        record(index,"confirmed");
        submitted=true;
      }
    } finally {await browser.disconnect();}
  } finally {fs.closeSync(fd);}
  console.log("Registration checked");
}
main().catch(error=>{console.error(error.code||error.message);process.exitCode=1;});
