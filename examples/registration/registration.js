// Run once on the loopback synthetic registration fixture.
async function main() {
  const fs = await import("node:fs");
  const { parseArgs } = await import("node:util");
  const { Browser } = await import("@bowl/sdk");
  const { records } = await import("@bowl/sdk/records");
  const { values } = parseArgs({ options: { resume: {type:"boolean"}, data: { type: "string" } } });
  const data = values.data || "students.csv";
  if (fs.statSync(data).size > 16384) throw Error("File too large");
  const fields = {name:"Student name",email:"Contact address",roll_number:"Roll number",course:"Course code",marks:"Exam marks"};
  const seen = new Set();
  const raw = fs.readFileSync(data);
  const batch = (await import("node:crypto")).createHash("sha256").update(raw).digest("hex");
  const rows = records(new TextDecoder("utf-8",{fatal:true}).decode(raw), false).map((row,i) => {
    const {name,email,roll_number:id,course,marks} = row;
    let state;
    if (!/^\d{3}$/.test(id) || !name?.trim() || !course?.trim() ||
        !/^[^@\s]+@[^@.\s]+\.[^@\s]+$/.test(email) || !/^\d{1,3}$/.test(marks) || +marks>100) state="invalid";
    else if (seen.has(id)) state="duplicate";
    else {
      seen.add(id);
      state = +marks>=40 ? "eligible" : "ineligible";
    }
    return {row,state,index:i+1};
  });
  if(rows.filter(r=>r.state==="eligible").length>2) throw Error("Use at most two eligible students");
  const browser = await Browser.current(["metadata","discover","interact","extract"]);
  try {
    const page = browser.authorizedTab();
    if (await page.origin() !== "http://127.0.0.1:8766" || await page.title() !== "Practice registration")
      throw Error("Open the local registration fixture");
    const c=fs.constants;
    const fd=fs.openSync("node-report.jsonl",c.O_RDWR|c.O_NOFOLLOW|c.O_NONBLOCK|c.O_APPEND|
      (values.resume?0:c.O_CREAT|c.O_EXCL),0o600);
    try {
      const info=fs.fstatSync(fd);
      if(!info.isFile()||info.size>65536||info.nlink!==1)throw Error("Unsafe report");
      const previous=new Map();
      for(const line of fs.readFileSync(fd,"utf8").split("\n").filter(Boolean)){
        const event=JSON.parse(line);
        if(event.batch!==batch)throw Error("CSV changed");
        previous.set(event.row,event.status);
      }
      const record=(row,status)=>{
        fs.writeSync(fd,JSON.stringify({row,status,batch})+"\n");
        fs.fsyncSync(fd);
      };
      let submitted = false;
      for(const {row,state,index} of rows) {
        if(state!=="eligible"){if(!previous.has(index))record(index,state);continue;}
        const receipt = "Registered ["+row.roll_number+"]";
        if((await page.extractText()).includes(receipt)){
          if(!["confirmed","existing"].includes(previous.get(index)))record(index,"existing");
          continue;
        }
        if(previous.has(index))throw Error("Reconcile row "+index+" before continuing. Missing receipt");
        if(submitted) await new Promise(resolve=>setTimeout(resolve,10000));
        record(index,"started");
        try {
          for(const [key,label] of Object.entries(fields))
            await (await page.locator(label).one()).fill(row[key]);
          await (await page.locator("Register student").one()).click();
          await page.waitForText(receipt);
        } catch(error) {
          record(index,"review");
          throw error;
        }
        record(index,"confirmed");
        submitted=true;
      }
    } finally { fs.closeSync(fd); }
  } finally { await browser.disconnect(); }
  console.log("Registration checked");
}
main().catch(error=>{console.error(error.code||error.message);process.exitCode=1;});
