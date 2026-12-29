import { readWorkbook } from "@bowl/sdk/workbook";
import { readTextRows, transform, encodeRows } from "@bowl/sdk/records";
import fs from "node:fs";
import { parseArgs } from "node:util";

const {values:{data}}=parseArgs({options:{data:{type:"string",multiple:true}}});
const paths=data??["students.xlsx","marks.csv","attendance.json"];
const tables=[];
for(const path of paths){
  if(fs.statSync(path).size>2097152)throw Error("Choose sources up to 2 MiB");
  const bytes=fs.readFileSync(path);
  tables.push(path.endsWith(".xlsx")?await readWorkbook(bytes):readTextRows(new TextDecoder("utf8",{fatal:true}).decode(bytes),path));
}
if(tables.length!==3)throw Error("Supply three sources");
const {rows,rejected}=transform(tables,JSON.parse(fs.readFileSync("rules.json","utf8")));
const dir=fs.mkdtempSync("prepared-");
function write(name,text){fs.writeFileSync(dir+"/"+name,text,{flag:"wx",mode:0o600});}
write("eligible.json",encodeRows(rows,"json"));
write("failed.json",JSON.stringify(rejected));
write("summary.json",JSON.stringify({accepted:rows.length,rejected:rejected.length}));
const csv=rows.map(r=>({roll:r.roll_number,name:r.name,dob:"2005-01-01",subject:"BCA",marks:r.total,maximum:"300",email:r.name.toLowerCase()+"@example.com"}));
write("class.csv",encodeRows(csv,"csv"));
console.log(dir,rows.length,"eligible",rejected.length,"exceptions");
