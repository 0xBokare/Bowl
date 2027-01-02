import { Browser } from "@bowl/sdk";
import fs from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { gzipSync, gunzipSync } from "node:zlib";

const { values } = parseArgs({ options: { data: { type: "string", multiple: true } } });
const inputs = values.data ?? [];
const files = new Map(inputs.map(p => [path.extname(p), p]));
if (inputs.length !== 2 || !files.has(".gz") || !files.has(".json"))
  throw Error("Choose terms.json and minimum.txt.gz");
if (inputs.some(p => fs.statSync(p).size > 16384))
  throw Error("Use small configuration files (16 KiB each)");
const terms = JSON.parse(fs.readFileSync(files.get(".json"), "utf8"));
const threshold = gunzipSync(fs.readFileSync(files.get(".gz")), { maxOutputLength: 16 })
  .toString("latin1").replace(/^[ \t\r\n\v\f]+|[ \t\r\n\v\f]+$/g, "");
if (!/^[0-9]+$/.test(threshold) || +threshold < 1 || +threshold > 10000)
  throw Error("Expected a minimum count from 1 to 10000");
if (!Array.isArray(terms) || !terms.length || terms.length > 100 ||
    terms.some(t => typeof t !== "string" || !/^[A-Za-z]{1,64}$/.test(t)) ||
    new Set(terms).size !== terms.length)
  throw Error("Supply distinct ASCII words in a JSON list");

const browser = await Browser.current(["metadata", "extract"]);
let text;
try {
  text = await browser.authorizedTab().extractText();
} finally {
  await browser.disconnect();
}
const rows = terms.map(t => [t, text.split(t).length - 1]).filter(([, n]) => n >= +threshold);
const report = { counts: Object.fromEntries(rows), total: rows.reduce((sum, [, n]) => sum + n, 0) };
const folder = fs.mkdtempSync("report-");
const save = (name, bytes) => fs.writeFileSync(path.join(folder, name), bytes, { flag: "wx", mode: 0o600 });
save("counts.csv", "term,count\r\n" + rows.map(([t, n]) => t + "," + n + "\r\n").join(""));
save("summary.json.gz", gzipSync(JSON.stringify(report)));
console.log("Saved", folder);
