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
