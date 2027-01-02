import fs from "node:fs";
import { Browser } from "@bowl/sdk";

const args = process.argv.slice(2);
const data = args[0] === "--data" ? args.splice(0, 2)[1] : "hundred.csv";
if (args.length !== 1) throw Error("Supply one saved workflow ID");
const [workflow] = args;
const [header, ...lines] = fs.readFileSync(data, "utf8").trim().split(/\r?\n/);
if (header !== "roll_number,score" || lines.length !== 100) throw Error("Expected hundred.csv");
const records = lines.map((line, i) => {
  const roll_number = "R" + String(i + 1).padStart(3, "0");
  const score = String(((i + 1) % 51) + 50);
  if (line !== roll_number + "," + score) throw Error("Check practice row " + (i + 1));
  return { roll_number, score };
});
function record(status, summary = {}) {
  fs.appendFileSync("node-batch.jsonl", JSON.stringify({ workflow, status, ...summary }) + "\n", {flush: true});
}
const browser = await Browser.current(["metadata", "discover", "extract", "interact"]);
try {
  const page = browser.authorizedTab();
  if ((await page.origin()) !== "http://127.0.0.1:8766" || (await page.title()) !== "Practice registration")
    throw Error("Open the local registration example");
  record("started");
  const job = await browser.runBatch(workflow, records);
  const result = await job.result;
  record("completed", result);
  console.log(result);
} finally {
  await browser.disconnect();
}
