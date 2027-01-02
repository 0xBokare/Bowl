import {readdirSync,readFileSync,lstatSync} from "node:fs";
import {join} from "node:path";
import {createHash} from "node:crypto";

export function prepare(folder) {
  if(!lstatSync(folder).isDirectory()) throw Error("Select a regular folder");
  const files=readdirSync(folder).filter(f=>f.endsWith(".md")).sort();
  if(!files.length||files.length>100)throw Error("Choose 1–100 Markdown files");
  return files.map(file=>{
    if(!/^[a-zA-Z0-9_-]{1,100}\.md$/.test(file))throw Error("Use simple file names");
    const path=join(folder,file),info=lstatSync(path);
    if(!info.isFile()||info.size>256*1024)throw Error("Use regular Markdown files up to 256 KiB");
    const text=new TextDecoder("utf-8",{fatal:true}).decode(readFileSync(path));
    const [first,...lines]=text.split(/\r?\n/);
    const title=first.replace(/^# +/,"").trim(), body=lines.join("\n").trim();
    if(!title||!body)throw Error("Missing title or text in "+file);
    const hash=createHash("sha256").update(JSON.stringify({title,body})).digest("hex");
    return {file,hash,title,body,words:body.split(/\s+/u).length};
  });
}
