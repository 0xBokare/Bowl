export type Hit = {path:string; from:number; line:number};
export function searchOpen(files:readonly {path:string;text:string}[], query:string, definitions:boolean) {
 const hits:Hit[]=[];
 if(!query||query.length>128)return hits;
 for(const {path,text} of files){
  let line=1, scanned=0;
  for(let from=text.indexOf(query);from>=0;from=text.indexOf(query,from+query.length)){
   while(scanned<from)if(text[scanned++]==='\n')line++;
   if(definitions){
    if(/[\w$]/.test(text[from+query.length]??''))continue;
    if(!/(?:^|\s)(?:def|function|class|let|const|var)\s+$/.test(text.slice(Math.max(0,from-80),from)))continue;
   }
   hits.push({path,from,line});
   if(hits.length===51)return hits;
  }
 }
 return hits;
}

export function replacement(text:string,term:string,value:string){
 if(!term||term.length>128||value.length>256||value.includes('\0'))throw Error('Invalid replacement');
 let count=0;
 for(let i=text.indexOf(term);i!==-1;i=text.indexOf(term,i+term.length)){
  if(++count>10000)throw Error('Too many matches in one file');
 }
 if(text.length+count*(value.length-term.length)>1048576)throw Error('Replacement exceeds 1 MiB');
 const result=text.replaceAll(term,()=>value);
 if(new TextEncoder().encode(result).length>1048576)throw Error('Replacement exceeds 1 MiB');
 return {text:result,count};
}
