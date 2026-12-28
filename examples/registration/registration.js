// Run once on the loopback synthetic registration fixture.
async function main() {
  const fs = await import("node:fs");
  const { parseArgs } = await import("node:util");
  const { Browser } = await import("@bowl/sdk");
  const { records } = await import("@bowl/sdk/records");
  const { values } = parseArgs({ options: { data: { type: "string" } } });
  const data = values.data || "students.csv";
  if (fs.statSync(data).size > 16384) throw Error("File too large");
  const fields = {name:"Student name",email:"Contact address",roll_number:"Roll number",course:"Course code",marks:"Exam marks"};
  const seen = new Set();
  const rows = records(fs.readFileSync(data, "utf8"), false).map((row,i) => {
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
    const fd = fs.openSync("node-report.jsonl","wx",0o600);
    try {
      const record = (row,status) => fs.writeSync(fd,JSON.stringify({row,status})+"\n");
      let submitted = false;
      for(const {row,state,index} of rows) {
        if(state!=="eligible"){record(index,state);continue;}
        const receipt = "Registered ["+row.roll_number+"]";
        if((await page.extractText()).includes(receipt)){record(index,"existing");continue;}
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
