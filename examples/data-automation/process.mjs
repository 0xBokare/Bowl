import { readWorkbook } from "@bowl/sdk/workbook";
import { readTextRows, transform, encodeRows } from "@bowl/sdk/records";
import fs from "node:fs";
import { parseArgs } from "node:util";

const {values:{data}}=parseArgs({options:{data:{type:"string",multiple:true}}});
const paths=data??["students.xlsx","marks.csv","attendance.json"];
if(paths.length!==3||new Set(paths.map(p=>fs.realpathSync(p))).size!==3)
  throw Error("Provide three distinct sources");
const tables=[];
for(const path of paths){
  if(fs.statSync(path).size>2097152)throw Error("Choose sources up to 2 MiB");
  const bytes=fs.readFileSync(path);
  tables.push(path.endsWith(".xlsx")?await readWorkbook(bytes):readTextRows(new TextDecoder("utf8",{fatal:true}).decode(bytes),path));
}
const {rows,rejected}=transform(tables,JSON.parse(fs.readFileSync("rules.json","utf8")));
if(rows.some(r=>!/^[A-Za-z]+$/.test(r.name)||!/^\d+$/.test(r.roll_number)))
  throw Error("Use only the synthetic names and numbers");
const dir=fs.mkdtempSync("prepared-");
function write(name,text){fs.writeFileSync(dir+"/"+name,text,{flag:"wx",mode:0o600});}
write("eligible.json",encodeRows(rows,"json"));
write("failed.json",JSON.stringify(rejected));
write("summary.json",JSON.stringify({accepted:rows.length,rejected:rejected.length}));
const csv=rows.map(r=>({roll:r.roll_number,name:r.name,dob:"2005-01-01",subject:"BCA",marks:r.total.includes(".")?r.total.replace(/0+$/,"").replace(/\.$/,""):r.total,maximum:"300",email:r.name.toLowerCase()+"@example.com"}));
const header='"roll","name","dob","subject","marks","maximum","email"\r\n';
write("class.csv",csv.length?encodeRows(csv,"csv"):header);
console.log(dir,rows.length,"eligible",rejected.length,"exceptions");
