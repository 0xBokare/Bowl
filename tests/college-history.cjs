// Run inside a temporary project with the installed JS SDK. No browser session.
const { spawnSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");
const root = fs.mkdtempSync(path.join(process.env.BOWL_FIXTURE_PROJECT, "history-"));
try {
  const source = path.join(__dirname, "../examples/college");
  for (const file of ["class.csv", "form.json", "college.py", "college.mjs"])
    fs.copyFileSync(path.join(source, file), path.join(root, file));
  const data = fs.readFileSync(path.join(root, "class.csv"), "utf8");
  const form = fs.readFileSync(path.join(root, "form.json"), "utf8");
  const digest = createHash("sha256").update(data).update("\0").update(form).digest("hex");
  const partial = "record,status,batch\n1,started," + digest + "\n";
  const full = partial + "1,confirmed," + digest + "\n";
  for (const [exe, script] of [["python3", "college.py"], ["node", "college.mjs"]]) {
    const run = (...args) => spawnSync(exe, [script, "--data", "class.csv", ...args], {
      cwd: root, env: {PATH: process.env.PATH}, encoding: "utf8", timeout: 10000
    });
    const write = (name, text) => fs.writeFileSync(path.join(root, name), text);
    const reject = (message) => {
      const result = run("--submit", "--start", "2");
      assert.equal(result.status, 1, result.stderr);
      assert.match(result.stderr, message);
    };
    const preview = run();
    assert.equal(preview.status, 0, preview.stderr);
    const grades = path.join(root, "grades.csv");
    assert.equal(fs.readFileSync(grades,"utf8").replaceAll("\r",""),"record,percentage,result\n1,75,Pass\n2,82,Pass\n3,38,Fail\n");
    fs.unlinkSync(grades);
    reject(/Check submission history/);
    write("college-attempt-1.sha256","1,"+digest+"\n");
    write("submission-1.csv", partial);
    reject(/Unconfirmed or changed batch/);
    assert.match(run("--audit").stderr,/Unconfirmed or changed batch/);
    assert.match(run("--submit","--resume").stderr,/Unconfirmed or changed batch/);
    write("submission-1.csv", full);
    assert.match(run("--audit").stdout,/Journal confirmed 1 of 3. Next --start 2/);
    assert.match(run("--submit","--audit").stderr,/Choose --audit/);
    assert.equal(fs.existsSync(grades),false);
    write("class.csv", data.replace("150,200", "151,200"));
    reject(/Unconfirmed or changed batch/);
    write("class.csv", data);
    write("form.json", form + " ");
    reject(/Unconfirmed or changed batch/);
    write("form.json", form);
    fs.unlinkSync(path.join(root,"submission-1.csv"));
    assert.match(run("--audit").stderr,/Missing journal/);
    fs.unlinkSync(path.join(root,"college-attempt-1.sha256"));
    for(const [replacement,accepted] of [['Aa"rav',false],['"Aa""rav"',true],['"Aarav, K"',true],['"Aarav',false]]){
      write("class.csv",data.replace("Aarav",replacement));
      assert.equal(run("--audit").status,accepted?0:1,script+" "+replacement);
    }
    write("class.csv",data.replace("102,","\n102,"));
    assert.equal(run("--audit").status,1,script+" blank row");
    for(const [name,ok] of [["आरव",true],["A\u00a0B",false],["A\u2028B",false],["A\u2029B",false],["😀".repeat(101),false]]){
      write("class.csv",data.replace("Aarav",name));
      const check=run("--audit");
      assert.equal(check.status,ok?0:1,script+" "+JSON.stringify(name)+" "+check.stderr);
    }
    write("class.csv",data);
    console.log("HISTORY_PASS", script);
  }
} finally {
  fs.rmSync(root, {recursive:true,force:true});
}
