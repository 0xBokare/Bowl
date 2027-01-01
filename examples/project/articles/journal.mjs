import {createHash} from "node:crypto";
import {openSync,closeSync,lstatSync,readFileSync,fstatSync,constants,mkdirSync,rmdirSync,fsyncSync,writeFileSync} from "node:fs";

export function journal(run,target,items,resume) {
  if(!/^[a-zA-Z0-9_-]{1,50}$/.test(run||""))throw Error("Supply a simple --run name");
  if(new Set(items.map(a=>a.hash)).size!==items.length)throw Error("Duplicate content. Review the articles.");
  const plan=createHash("sha256").update(JSON.stringify([target.href,items.map(a=>[a.file,a.hash])])).digest("hex");
  // A journal can lose a whole started/confirmed pair and still look complete.
  // Keep an independent durable marker for every attempted request.
  const marker=i=>run+".attempt-"+(i+1)+".sha256";
  function mark(i){
    const handle=openSync(marker(i),"wx",0o600);
    try{writeFileSync(handle,plan+"\n");fsyncSync(handle);}
    finally{closeSync(handle);}
    const dir=openSync(".",constants.O_RDONLY|constants.O_DIRECTORY);
    try{fsyncSync(dir);}finally{closeSync(dir);}
  }
  const lock=run+".lock";
  mkdirSync(lock,{mode:0o700});
  let fd;
  function close(){
    try {if(fd!==undefined)closeSync(fd);}finally{rmdirSync(lock);}
  }
  try {
    if(!resume&&lstatSync(marker(0),{throwIfNoEntry:false}))throw Error("Previous attempt found. Review publication history.");
    fd=openSync(run+".jsonl", constants.O_NOFOLLOW|constants.O_APPEND|constants.O_NONBLOCK|
      (resume?constants.O_RDWR:constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL),0o600);
    const st=fstatSync(fd);
    if(!st.isFile()||st.nlink!==1||st.size>262144)throw Error("Invalid journal");
    let offset=0;
    const seen=new Set();
    if(resume){
      const text=readFileSync(fd,"utf8");
      const rows=text.trimEnd().split("\n").map(JSON.parse);
      if(!text.endsWith("\n")||rows.length%2||rows.length>items.length*2)throw Error("Incomplete journal");

      for(const [i,row] of rows.entries()){
        const item=items[Math.floor(i/2)];
        if(row.plan!==plan||row.file!==item.file||row.hash!==item.hash||
           (i%2===0?row.state!=="started":row.state!=="confirmed"||![200,201].includes(row.status)||
            typeof row.receipt!=="string"||!/^[A-Za-z0-9_-]{1,100}$/.test(row.receipt)||seen.has(row.receipt)))
          throw Error("Changed plan or uncertain outcome. Check the server.");
        if(i%2)seen.add(row.receipt);
      }
      offset=rows.length/2;
      for(let i=0;i<items.length;i++){
        const info=lstatSync(marker(i),{throwIfNoEntry:false});
        if(Boolean(info)!==(i<offset)||(info&&(!info.isFile()||info.nlink!==1||info.size!==65||
            readFileSync(marker(i),"utf8")!==plan+"\n")))
          throw Error("Attempt history mismatch. Reconcile against the publication server.");
      }
    }
    let next=offset;
    return {offset,close,record(entry){
      if(entry.state==="started")mark(next++);
      const duplicate=entry.state==="confirmed"&&seen.has(entry.receipt);
      if(duplicate)entry={...entry,state:"unresolved",reason:"duplicate receipt",receipt:null};
      writeFileSync(fd,JSON.stringify({...entry,plan,at:new Date().toISOString()})+"\n");
      fsyncSync(fd);
      if(duplicate)throw Error("Duplicate publication receipt. Check the server before continuing.");
      if(entry.state==="confirmed")seen.add(entry.receipt);
    }};
  } catch(e){close();throw e;}
}
