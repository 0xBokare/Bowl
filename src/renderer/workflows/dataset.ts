// JSON.parse keeps only the final occurrence of a property. Scan the original
// tokens as well, so equivalent escaped and literal headers cannot shadow data.
export function parseDataJSON(text:string){
  let value;
  try{value=JSON.parse(text);}catch{throw Error("Invalid JSON");}
  const stack:Set<string>[]=[];
  for(const token of text.matchAll(/"(?:[^"\\]|\\.)*"(\s*:)?|[{}\[\]]/g)){
    const t=token[0];
    if(t==="{"||t==="["){
      if(stack.length>=20)throw Error("JSON nesting limit exceeded");
      stack.push(new Set());
    }else if(t==="}"||t==="]")stack.pop();
    else if(token[1]){
      const key=JSON.parse(t.slice(0,-token[1].length)),keys=stack[stack.length-1];
      if(keys.has(key))throw Error("Duplicate JSON field");
      keys.add(key);
    }
  }
  return value;
}

// Preserve the simple importer's decimal syntax, including .5 and 1.
function exact(raw:string){
  const s=raw.trim();
  if(s.length>200||!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s))return null;
  const [whole,fraction=""]=s.replace(/^[+-]/,"").split(".");
  return {n:BigInt(whole+fraction)*(s.startsWith("-")?-1n:1n),d:10n**BigInt(fraction.length)};
}
function ordering(rows:Row[],key:string){
  const values=new Map(rows.map(row=>[row[key],exact(row[key])]));
  if([...values.values()].some(v=>v===null))return new Intl.Collator("en",{numeric:true}).compare;
  return (a:string,b:string)=>{
    const x=values.get(a)!,y=values.get(b)!;
    const delta=x.n*y.d-y.n*x.d;
    return delta<0n?-1:delta>0n?1:0;
  };
}
function isoDay(v:string){
  if(!/^\d{4}-\d\d-\d\d$/.test(v)||v.startsWith("0000")||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v)
    throw Error("Expected ISO date");
  return Date.parse(v);
}
export function records(text: string, json: boolean, delimiter: ","|"\t"|";" = ",", bulk=false) {
  if (new TextEncoder().encode(text).length > (bulk?4194304:16384))
    throw Error(bulk?"File exceeds 4 MiB":"File exceeds 16 KiB");
  text = text.replace(/^\uFEFF/, "");
  let rows: unknown[], keys: string[];
  if (json) {
    const items = parseDataJSON(text);
    if (!Array.isArray(items) || !items.length || !items[0])
      throw Error("Choose an array of records");
    keys = Object.keys(items[0]);
    rows = items;
  } else {
    const data: string[][] = [];
    let row: string[] = [],
      field = "",
      quoted = false,
      closed = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) {
        if (c === '"') {
          if (text[i + 1] === '"') {
            field += '"';
            i++;
          } else {
            quoted = false;
            closed = true;
          }
        } else field += c;
      } else if (c === delimiter || c === "\n" || c === "\r") {
        if(row.length>=(bulk?20:10)||data.length>(bulk?10000:20))throw Error("Too many fields or rows");
        row.push(field);
        field = "";
        closed = false;
        if (c !== delimiter) {
          if (c === "\r" && text[i + 1] === "\n") i++;
          data.push(row);
          row = [];
        }
      } else if (c === '"' && !field && !closed) quoted = true;
      else if (c === '"' || closed) throw Error("Malformed CSV quoting");
      else field += c;
    }
    if (quoted) throw Error("Unclosed CSV quote");
    if (field || closed || row.length) data.push([...row, field]);
    keys = data.shift() || [];
    rows = data.map((r) => {
      if (r.length !== keys.length) throw Error("Column count changed");
      return Object.fromEntries(keys.map((k, i) => [k, r[i]]));
    });
  }
  validateTable(rows,keys,bulk);
  return rows as Record<string, string>[];
}

function validateTable(rows:unknown[],keys:string[],bulk:boolean){
  if (
    !rows.length ||
    rows.length > (bulk?10000:20) ||
    !keys.length ||
    keys.length > (bulk?20:10) ||
    new Set(keys).size !== keys.length ||
    keys.some(
      (k) =>
        !/^[a-zA-Z][a-zA-Z0-9_]{0,39}$/.test(k) ||
        /password|token|secret|cookie|credential|constructor|prototype|authorization/i.test(
          k,
        ),
    )
  )
    throw Error(`Use 1–${bulk?"10,000":"20"} rows and 1–${bulk?20:10} unique public field names`);
  for (const r of rows) {
    if (
      !r ||
      typeof r !== "object" ||
      Array.isArray(r) ||
      Object.keys(r).length !== keys.length ||
      keys.some((k) => !Object.hasOwn(r, k)) ||
      Object.values(r).some(
        (v) => typeof v !== "string" || v.length > 200 || /[\x00-\x1f]/.test(v),
      )
    )
      throw Error("Use uniform string fields up to 200 characters");
  }

}

type Row = Record<string,string>;
export type Rules = {
  unique?:string; email?:string; required?:string; minimum?:string; numeric?:string;
  search?:string; sort?:string; field?:string; rename?:string;
  change?:"trim"|"upper"|"lower"|"percentage"|"replace"|"date";
  find?:string; replacement?:string; maximum?:string;
};
export function prepare(rows: Row[], rules: Rules, bulk=false) {
  const keys=Object.keys(rows[0]||{});
  validateTable(rows,keys,bulk);
  const {field,rename,numeric,required,email,unique,sort}=rules;
  for(const key of [field,numeric,required,email,unique,sort])
    if(key&&!keys.includes(key))throw Error("Select an existing field");
  if(rename&&(!field||(field!==rename&&keys.includes(rename))))throw Error("Choose a unique output field");
  if(rules.change&&!["trim","upper","lower","percentage","replace","date"].includes(rules.change))
    throw Error("Unknown field transformation");
  const minimum=exact(rules.minimum?.trim()||"0");
  const maximum=exact(rules.maximum??"");
  const seen=new Set<string>();
  const results=rows.map((row,index)=>{
    const issues:string[]=[];
    if(required&&!row[required].trim())issues.push("missing");
    if(email&&!/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(row[email].trim()))issues.push("email");
    if(numeric){
      const v=exact(row[numeric]);
      if(!v||!minimum)issues.push("number");
      else if(v.n*minimum.d<minimum.n*v.d)issues.push("below minimum");
    }
    const output={...row};
    if(field){
      let value=row[field].trim();
      switch(rules.change){
        case "upper":value=value.toUpperCase();break;
        case "lower":value=value.toLowerCase();break;
        case "percentage":{
          const score=exact(value);
          if(!score||!maximum||maximum.n<=0n){
            if(!issues.includes("number"))issues.push("number");
          }else value=rounded(score.n*100n*maximum.d,score.d*maximum.n,2,200);
          break;
        }
        case "date":{
          const d=new Date(value);
          if(!/^\d{4}-\d\d-\d\d$/.test(value)||!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==value)issues.push("date");
          else value=value.split("-").reverse().join("/");break;
        }
        case "replace":if(rules.find)value=value.replaceAll(rules.find,()=>rules.replacement||"");break;
      }
      if(value.length>200)throw Error("Mapped value exceeds 200 characters");
      if(rename&&rename!==field)delete output[field];
      Object.defineProperty(output,rename||field,{value,enumerable:true,configurable:true});
    }
    if(rules.search&&!Object.values(output).some(x=>x.toLowerCase().includes(rules.search!.toLowerCase())))issues.push("filtered");
    if(unique){
      const value=row[unique].trim().toLowerCase();
      if(!value)issues.push("missing key");
      else if(seen.has(value))issues.push("duplicate");
      else if(!issues.length)seen.add(value);
    }
    return {index:index+1,issues,output};
  });
  records(JSON.stringify(results.map(r=>r.output)),true,",",bulk);
  if(sort){const compare=ordering(rows,sort);results.sort((a,b)=>compare(rows[a.index-1][sort],rows[b.index-1][sort]));}
  return results;
}

export function namedInputs(paths:string[], aliases:string[]){
  if(paths.length>100)throw Error("Choose up to 100 files");
  const result:Record<string,string>=Object.create(null);
  for(const pair of aliases){
    const m=/^([A-Za-z][A-Za-z0-9_]{0,31})=([1-9][0-9]?|100)$/.exec(pair);
    if(!m||Object.hasOwn(result,m[1])||+m[2]>paths.length)
      throw Error("Use distinct aliases with valid one-based positions");
    result[m[1]]=paths[+m[2]-1];
  }
  return result;
}

export function readTextRows(text:string,ext:string,delimiter:","|"\t"|";"=","){
  const kind=ext.toLowerCase().replace(/^.*[.]/,"");
  if(kind==="json")return records(text,true,",",true);
  if(kind==="csv"||kind==="tsv")return records(text,false,kind==="tsv"?"\t":delimiter,true);
  if(kind!=="jsonl"&&kind!=="txt")throw Error("Use CSV, TSV, JSON, JSONL, TXT or XLSX. For other files use a local script.");
  const lines=text.replace(/^\uFEFF/,"").replace(/(\r\n|\r|\n)$/,"").split(/\r\n?|\n/,10001);
  if(!text||lines.length>10000)throw Error("Supply 1–10,000 lines");
  return records(JSON.stringify(lines.map((line,i)=>{
    if(kind==="txt")return {text:line};
    try{return parseDataJSON(line);}catch{throw Error("Invalid JSON at line "+(i+1));}
  })),true,",",true);
}

export function encodeRows(rows:Row[],format:string){
  if(format==="json")return JSON.stringify(rows)+"\n";
  if(format==="jsonl")return rows.map(row=>JSON.stringify(row)+"\n").join("");
  if(format==="txt"){
    if(rows.some(r=>Object.keys(r).length!==1))throw Error("Select one output column for TXT");
    return rows.map(r=>Object.values(r)[0]+"\n").join("");
  }
  if(format!=="csv"&&format!=="tsv")throw Error("Choose CSV, TSV, JSON, JSONL or TXT");
  if(!rows.length)return "";
  const columns=Object.keys(rows[0]),sep=format==="csv"?",":"\t";
  const quote=(s:string)=>'"'+(/^[\s\uFEFF]*[=+@\-＝＋－＠]/u.test(s)?"'":"")+s.replaceAll('"','""')+'"';
  return [columns,...rows.map(r=>columns.map(k=>r[k]))].map(line=>line.map(quote).join(sep)+"\r\n").join("");
}

export const comparisons=["eq","ne","gt","ge","lt","le","contains","starts","ends","empty","present","in","between"];
export const calculations=["sum","abs","subtract","multiply","divide","percentage","average","min","max","count","round","if","days","combine","split","trim","upper","lower","replace","default"];
export type Predicate={field:string;op:string;value?:string;high?:string};
export type Calculation={as:string;op:string;fields:string[];constant?:string;digits?:number;when?:Predicate;yes?:string;no?:string;highIndex?:number};
export type Recipe={version:1;key?:string;join?:"inner"|"left";groups?:{match:"any"|"all";filters:Predicate[]}[];calculate?:Calculation[];filters?:Predicate[];match?:"all"|"any";columns?:string[];sort?:string;descending?:boolean;unique?:string;start?:number;limit?:number;stride?:number;group?:string};
const scale=1000000n;
function decimal(raw:string){
  const s=raw.trim();
  if(!/^[+-]?\d{1,24}(?:\.\d{1,6})?$/.test(s))throw Error("Expected decimal with up to six fractional digits");
  const [whole,fraction=""]=s.replace(/^[+-]/,"").split(".");
  return (s.startsWith("-")?-1n:1n)*(BigInt(whole)*scale+BigInt(fraction.padEnd(6,"0")));
}
function rounded(n:bigint,d:bigint,digits:number,maxDigits=24){
  if(!d)throw Error("Division by zero");
  const abs=(v:bigint)=>v<0n?-v:v;
  const unit=10n**BigInt(digits),v=(abs(n)*unit+abs(d)/2n)/abs(d);
  const s=(v/unit).toString();
  if(s.length>maxDigits)throw Error("Result exceeds decimal precision");
  return ((n<0n)!==(d<0n)&&v?"-":"")+s+(digits?"."+(v%unit).toString().padStart(digits,"0"):"");
}
function match(row:Row,p:Predicate){
  const a=row[p.field],b=p.value??"";
  switch(p.op){
    case "eq":return a===b;
    case "ne":return a!==b;
    case "contains":return a.includes(b);
    case "starts":return a.startsWith(b);
    case "ends":return a.endsWith(b);
    case "empty":return !a.trim();
    case "present":return !!a.trim();
    case "in":return b.split(",").includes(a);
    case "between":return decimal(a)>=decimal(b)&&decimal(a)<=decimal(p.high!);
    case "gt":return decimal(a)>decimal(b);
    case "ge":return decimal(a)>=decimal(b);
    case "lt":return decimal(a)<decimal(b);
    case "le":return decimal(a)<=decimal(b);
    default:throw Error("Unknown comparison");
  }
}
function compute(row:Row,c:Calculation){
  const values=c.fields.map(k=>row[k]),s=values[0],arg=c.constant??"",digits=c.digits??2;
  switch(c.op){
    case "if":return match(row,c.when!)?c.yes!:c.no!;
    case "combine":return values.join(arg);
    case "split":return s.split(arg)[Number(c.highIndex??0)]??"";
    case "replace":return s.replaceAll(arg,()=>c.yes??"");
    case "default":return s.trim()?s:arg;
    case "trim":return s.trim();
    case "upper":return s.toUpperCase();
    case "lower":return s.toLowerCase();
    case "count":return String(values.filter(v=>v.trim()).length);
    case "days":return String((isoDay(s)-isoDay(values[1]??arg))/86400000);
  }
  if(arg)values.push(arg);
  const nums=values.map(decimal),[a,b]=nums;
  switch(c.op){
    case "subtract":return rounded(a-b,scale,digits);
    case "multiply":return rounded(a*b,scale*scale,digits);
    case "divide":return rounded(a,b,digits);
    case "percentage":return rounded(a*100n,b,digits);
    case "min":return rounded(nums.reduce((x,y)=>x<y?x:y),scale,digits);
    case "max":return rounded(nums.reduce((x,y)=>x>y?x:y),scale,digits);
    case "abs":return rounded(a<0n?-a:a,scale,digits);
    case "round":return rounded(a,scale,digits);
    case "sum":case "average":return rounded(nums.reduce((x,y)=>x+y),scale*BigInt(c.op==="sum"?1:nums.length),digits);
    default:throw Error("Unknown calculation");
  }
}

export function transform(tables:Row[][],plan:Recipe){
  function check(ok:unknown,reason="Invalid preparation plan"){
    if(!ok)throw Error(reason);
  }
  function shape(x:object,keys:string){
    check(x&&typeof x==="object"&&!Array.isArray(x)&&Object.keys(x).every(k=>keys.split(" ").includes(k)));
  }
  const string=(v:unknown)=>typeof v==="string"&&v.length<=200&&!/[\x00-\x1f]/.test(v);
  const integer=(n:number,max=10000)=>Number.isInteger(n)&&n>=1&&n<=max;
  shape(plan,"version key join groups calculate filters match columns sort descending unique start limit stride group");
  check(plan.version===1&&tables.length>=1&&tables.length<=4&&JSON.stringify(plan).length<=16384);
  check([plan.start,plan.limit,plan.stride].every(v=>v===undefined||integer(v)));
  check(plan.descending===undefined||typeof plan.descending==="boolean");
  check(plan.match===undefined||["all","any"].includes(plan.match));
  const {key,calculate=[],filters=[]}=plan;
  if(key!==undefined)check(string(key)&&key.length>0,"Select a shared join key");
  check(plan.columns!==null);
  check(Array.isArray(calculate)&&calculate.length<=12&&Array.isArray(filters)&&filters.length<=16);
  check(plan.join===undefined||!!key&&tables.length>1&&["inner","left"].includes(plan.join));
  const rejected:{source:number;row:number;reason:string}[]=[];
  const reject=(source:number,row:number,reason:string)=>rejected.push({source:source+1,row:row+1,reason});
  const names:string[]=[];
  const indexes=tables.map((table,i)=>{
    check(table.length&&table.length<=10000,"Supply 1–10,000 rows per source");
    const headers=Object.keys(table[0]??{});
    validateTable(table,headers,true);
    check(tables.length===1&&!key||key&&headers.includes(key),"Select a shared join key");
    for(const name of headers){
      if(i&&name===key)continue;
      check(!names.includes(name),"Rename overlapping columns before joining");
      names.push(name);
    }
    const map=new Map<string,number>();
    if(key)for(const [j,row] of table.entries()){
      const id=row[key].trim();
      if(id)map.set(id,map.has(id)?-1:j);
    }
    return map;
  });
  const column=(k:string)=>check(names.includes(k),"Choose an existing column");
  function predicate(p:Predicate){
    shape(p,"field op value high");column(p.field);
    check(comparisons.includes(p.op)&&string(p.value??"")&&string(p.high??""));
    if(!["empty","present"].includes(p.op))check(string(p.value));
    if(["gt","ge","lt","le","between"].includes(p.op)){
      const n=decimal(p.value!);
      if(p.op==="between")check(string(p.high)&&decimal(p.high!)>=n,"Check range bounds");
    }
  }
  for(const c of calculate){
    shape(c,"as op fields constant digits when yes no highIndex");
    check(calculations.includes(c.op)&&Array.isArray(c.fields)&&c.fields.length<=10&&c.fields.length>0);
    c.fields.forEach(column);
    check(string(c.as)&&!names.includes(c.as),"Choose a new calculated column name");
    records(JSON.stringify([{[c.as]:""}]),true);
    check([c.constant,c.yes,c.no].every(v=>v===undefined||string(v)));
    check(c.digits===undefined||(Number.isInteger(c.digits)&&integer(c.digits+1,7)),"Choose 0–6 decimal places");
    if(["divide","percentage","subtract","multiply","days"].includes(c.op))
      check(c.fields.length+Number(!!c.constant)===2,"Choose two operands");
    if(["round","abs","trim","upper","lower","replace","split","default","if"].includes(c.op))
      check(c.fields.length===1,"Choose one column for this operation");
    if(["round","abs","trim","upper","lower","count","if"].includes(c.op))
      check(!c.constant,"Remove the unused constant");
    if(c.constant&&c.op==="days")isoDay(c.constant);
    if(c.constant&&["sum","average","min","max","divide","percentage","multiply","subtract"].includes(c.op))decimal(c.constant);
    if(c.highIndex!==undefined)check(c.op==="split"&&Number.isInteger(c.highIndex));
    if(c.op==="if"){
      check(c.when&&string(c.yes)&&string(c.no));predicate(c.when!);
      check(c.when!.field===c.fields[0],"Use the condition column for if");
    }
    if(c.op==="split"||c.op==="replace")check(c.constant&&integer((c.highIndex??0)+1,201));
    names.push(c.as);
  }
  filters.forEach(predicate);
  const groupsOfFilters=plan.groups===undefined?[]:plan.groups;
  check(Array.isArray(groupsOfFilters)&&groupsOfFilters.length<=8);
  let total=filters.length;
  for(const g of groupsOfFilters){
    shape(g,"match filters");
    check(["all","any"].includes(g.match)&&Array.isArray(g.filters)&&g.filters.length&&(total+=g.filters.length)<=32);
    g.filters.forEach(predicate);
  }
  for(const k of [plan.unique,plan.sort,plan.group])if(k!==undefined)column(k);
  const columns=plan.columns??names;
  check(Array.isArray(columns)&&integer(columns.length,20)&&new Set(columns).size===columns.length,"Select 1–20 distinct output columns");
  columns.forEach(column);
  const seen=new Set<string>(),accepted:{row:Row;index:number}[]=[];
  for(const [source,table] of tables.entries())for(const [index,original] of table.entries()){
    const row={...original};
    if(key){
      const id=row[key].trim();
      if(!id){reject(source,index,"Missing key");continue;}
      const hits=indexes.map(map=>map.get(id));
      if(hits.includes(-1)){reject(source,index,"Duplicate join key");continue;}
      if(hits.includes(undefined)&&(plan.join!=="left"||hits[0]===undefined)){reject(source,index,"Unmatched key");continue;}
      if(source)continue;
      tables.forEach((t,i)=>{if(i)for(const [k,v] of Object.entries(hits[i]===undefined?Object.fromEntries(Object.keys(t[0]).map(k=>[k,""])):t[hits[i]!]))if(k!==key)row[k]=v;});
    }
    if(source)continue;
    let stage="Filter";
    try{
      for(const c of calculate){
        stage=c.as;
        row[c.as]=compute(row,c);
        if(!string(row[c.as]))throw Error("Check output length");
      }
      stage="Filter";
      const tests=filters.map(p=>match(row,p));
      for(const group of groupsOfFilters){
        const matches=group.filters.map(p=>match(row,p));
        tests.push(group.match==="all"?matches.every(Boolean):matches.some(Boolean));
      }
      if(tests.length&&!(plan.match==="any"?tests.some(Boolean):tests.every(Boolean)))throw Error("Filtered");
      if(plan.unique){
        const id=row[plan.unique].trim();
        if(!id||seen.has(id))throw Error(id?"Duplicate":"Missing key");
        seen.add(id);
      }
      accepted.push({row,index});
    }catch(e){reject(source,index,stage+" · "+(e as Error).message);}
  }
  if(plan.sort){
    const k=plan.sort,compare=ordering(accepted.map(x=>x.row),k);
    accepted.sort((a,b)=>compare(a.row[k],b.row[k])*(plan.descending?-1:1));
  }
  const groups=new Map<string,number>();
  const rows:Row[]=[];
  const start=(plan.start??1)-1;
  accepted.forEach(({row,index},i)=>{
    if(i<start||(i-start)%(plan.stride??1)||rows.length>=(plan.limit??10000)){
      reject(0,index,"Outside selection");return;
    }
    if(plan.group)groups.set(row[plan.group],(groups.get(row[plan.group])??0)+1);
    rows.push(Object.fromEntries(columns.map(k=>[k,row[k]])));
  });
  if(rows.length)records(JSON.stringify(rows),true,",",true);
  return {rows,rejected,groups:[...groups],columns};
}

// Parse independent windows. Keep only the byte offset and schema between
// windows, never a second copy of the complete input. Multiline values are
// already prohibited by validateTable.
export async function readWindow(file:Blob,name:string,delimiter:","|"\t"|";",cursor={byte:0,count:0,header:"",keys:""}){
 const kind=name.toLowerCase().split(".").pop();
 if(!kind||!["csv","tsv","jsonl","txt"].includes(kind)||file.size>256*1024*1024)throw Error("Use CSV, TSV, JSONL or TXT up to 256 MiB");
 const csv=kind==="csv"||kind==="tsv";
 const chunk=new Uint8Array(await file.slice(cursor.byte,cursor.byte+1048576).arrayBuffer());
 const starts:number[]=[];
 if(!csv||cursor.byte)starts.push(cursor.byte);
 let lines=0,end=0;
 for(let i=0;i<chunk.length;i++){
  if(chunk[i]!==10&&chunk[i]!==13)continue;
  if(chunk[i]===13){
   if(i+1===chunk.length&&cursor.byte+chunk.length<file.size)break;
   if(chunk[i+1]===10)i++;
  }
  end=i+1;starts.push(cursor.byte+end);
  if(++lines>=1000+Number(csv&&!cursor.byte))break;
 }
 if(cursor.byte+chunk.length===file.size&&lines<1000+Number(csv&&!cursor.byte))end=chunk.length;
 if(!end)throw Error("Record exceeds the streaming window");
 const text=new TextDecoder("utf-8",{fatal:true,ignoreBOM:!!cursor.byte}).decode(chunk.subarray(0,end));
 const header=cursor.header||(csv?text.split(/[\r\n]/,1)[0]:"");
 const rows=readTextRows((cursor.byte&&csv?header+"\n":"")+text,name,delimiter);
 const keys=JSON.stringify(Object.keys(rows[0]).sort());
 if(cursor.keys&&keys!==cursor.keys)throw Error("Changed columns");
 if(starts.at(-1)===cursor.byte+end)starts.pop();
 if(rows.length!==starts.length)throw Error("Unexpected record boundary");
 return {rows,starts,next:{byte:cursor.byte+end,count:cursor.count+rows.length,header,keys}};
}

type GlobalRules={unique:string;sort:string;search:string;descending:boolean};
export type FileIndex={offsets:Uint32Array;order:Uint32Array;header:string;count:number;excluded:number;total:number};
// Index byte positions, never whole records. Do not expose any page until
// every window has passed schema checks and duplicate counting is complete.
export async function indexFile(file:Blob,name:string,delimiter:","|"\t"|";",rules:GlobalRules,signal:AbortSignal){
 const offsets=new Uint32Array(2000001),selected=new Uint32Array(2000000);
 const seen=new Map<string,number>(),labels:string[]=[];
 const needle=rules.search.trim().toLowerCase();
 let cursor={byte:0,count:0,header:"",keys:""},units=0,excluded=0;
 while(cursor.byte<file.size){
  signal.throwIfAborted();
  const {rows,next,starts}=await readWindow(file,name,delimiter,cursor);
  if(next.count>selected.length)throw Error("Whole-file limit is two million rows");
  for(const key of [rules.sort,rules.unique])if(key&&!Object.hasOwn(rows[0],key))throw Error("Unknown column");
  offsets.set(starts,cursor.count);
  for(const [j,row] of rows.entries()){
   const i=cursor.count+j;
   selected[i]=Number(!needle||Object.values(row).some(v=>v.toLowerCase().includes(needle)));
   if(rules.unique){
    const key=row[rules.unique].trim().toLowerCase(),first=seen.get(key);
    if(!key||first!==undefined){
     if(first!==undefined&&first>=0){selected[first]=0;excluded++;seen.set(key,-1);}
     selected[i]=0;excluded++;
    }else{seen.set(key,i);units+=key.length;}
   }
   if(rules.sort){const label=row[rules.sort];labels.push(label);units+=label.length;}
   if(units>32000000)throw Error("Index keys exceed 32 million characters");
  }
  cursor=next;
  await new Promise(resolve=>setTimeout(resolve,0));
 }
 seen.clear();
 offsets[cursor.count]=file.size;
 let count=0;
 for(let i=0;i<cursor.count;i++)if(selected[i])selected[count++]=i;
 const order=selected.slice(0,count);
 if(!count)throw Error("No matching rows. Missing or repeated keys: "+excluded);
 if(rules.sort){
  const compare=new Intl.Collator("en",{numeric:true}).compare,sign=rules.descending?-1:1;
  // Stable, yielding merge passes keep cancellation available on large files.
  const scratch=new Uint32Array(count);
  for(let width=1;width<count;width*=2){
   for(let base=0;base<count;base+=2*width){
    const mid=Math.min(base+width,count),end=Math.min(mid+width,count);
    let a=base,b=mid;
    for(let i=base;i<end;i++){
     if(i%32768===0){await new Promise(resolve=>setTimeout(resolve,0));signal.throwIfAborted();}
     scratch[i]=b===end||(a<mid&&sign*compare(labels[order[a]],labels[order[b]])<=0)?order[a++]:order[b++];
    }
   }
   order.set(scratch);
  }
 }
 signal.throwIfAborted();
 return {offsets,order,header:cursor.header,count,excluded,total:cursor.count};
}

export async function indexedRows(file:Blob,name:string,delimiter:","|"\t"|";",index:FileIndex,start:number){
 const parts:BlobPart[]=index.header?[index.header+"\n"]:[];
 const page=index.order.subarray(start,start+1000);
 for(const i of page){
  parts.push(file.slice(index.offsets[i],index.offsets[i+1]));
  if(i===index.total-1&&i!==page.at(-1)){
   const last=await file.slice(-1).text();
   if(last!=="\n"&&last!=="\r")parts.push("\n");
  }
 }
 const bytes=await new Blob(parts).arrayBuffer();
 const rows=readTextRows(new TextDecoder("utf-8",{fatal:true}).decode(bytes),name,delimiter);
 if(rows.length!==page.length)throw Error("Indexed source changed");
 return rows;
}
