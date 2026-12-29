export function records(text: string, json: boolean, delimiter: ","|"\t"|";" = ",", bulk=false) {
  if (new TextEncoder().encode(text).length > (bulk?4194304:16384))
    throw Error(bulk?"File exceeds 4 MiB":"File exceeds 16 KiB");
  text = text.replace(/^\uFEFF/, "");
  let rows: unknown[], keys: string[];
  if (json) {
    const items = JSON.parse(text);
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
        if(row.length>=10||data.length>(bulk?10000:20))throw Error("Too many fields or rows");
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
  if (
    !rows.length ||
    rows.length > (bulk?10000:20) ||
    !keys.length ||
    keys.length > 10 ||
    new Set(keys).size !== keys.length ||
    keys.some(
      (k) =>
        !/^[a-zA-Z][a-zA-Z0-9_]{0,39}$/.test(k) ||
        /password|token|secret|cookie|credential|constructor|prototype|authorization/i.test(
          k,
        ),
    )
  )
    throw Error(`Use 1–${bulk?"10,000":"20"} rows and 1–10 unique public field names`);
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
  return rows as Record<string, string>[];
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
  const {field,rename,numeric,required,email,unique,sort}=rules;
  for(const key of [field,numeric,required,email,unique,sort])
    if(key&&!keys.includes(key))throw Error("Select an existing field");
  if(rename&&(!field||(field!==rename&&keys.includes(rename))))throw Error("Choose a unique output field");
  if(rules.change&&!["trim","upper","lower","percentage","replace","date"].includes(rules.change))
    throw Error("Unknown field transformation");
  const decimal=(s:string)=>/^[+-]?(?:[0-9]+(?:[.][0-9]*)?|[.][0-9]+)$/.test(s)&&Number.isFinite(Number(s));
  const seen=new Set<string>();
  const results=rows.map((row,index)=>{
    const issues:string[]=[];
    if(required&&!row[required].trim())issues.push("missing");
    if(email&&!/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(row[email].trim()))issues.push("email");
    if(numeric){
      const v=row[numeric].trim(),min=rules.minimum?.trim()||"0";
      if(!decimal(v)||!decimal(min))issues.push("number");
      else if(Number(v)<Number(min))issues.push("below minimum");
    }
    const output={...row};
    if(field){
      let value=row[field].trim();
      switch(rules.change){
        case "upper":value=value.toUpperCase();break;
        case "lower":value=value.toLowerCase();break;
        case "percentage":{
          const max=Number(rules.maximum);
          if(!decimal(value)||!decimal(rules.maximum?.trim()||"")||!(max>0)||!Number.isFinite(Number(value)*100/max)){
            if(!issues.includes("number"))issues.push("number");
          }
          else value=(Number(value)*100/max).toFixed(2);break;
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
  if(sort){const collator=new Intl.Collator(undefined,{numeric:true});results.sort((a,b)=>collator.compare(rows[a.index-1][sort],rows[b.index-1][sort]));}
  return results;
}
