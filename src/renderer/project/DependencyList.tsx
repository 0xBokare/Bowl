import {useMemo,useState} from 'react';

function inventory(file:string,text:string):string[]{
 if(file==='requirements.lock'){
  return text.split(/\r?\n/).map(s=>s.trim()).filter(s=>s&&!s.startsWith('#')).map(s=>{
   const match=/^([A-Za-z0-9][A-Za-z0-9_.-]{0,90}==[A-Za-z0-9][A-Za-z0-9_.+-]{0,59}) --hash=sha256:[a-fA-F0-9]{64}$/.exec(s);
   if(!match)throw Error('Check requirements.lock syntax and hashes');
   return match[1];
  });
 }
 const data=JSON.parse(text);
 if(file==='package-lock.json'){
  if(data?.lockfileVersion!==3||!data.packages||typeof data.packages!=='object'||Array.isArray(data.packages))
   throw Error('Expected an npm v3 lockfile');
  return Object.keys(data.packages).filter(Boolean).map(key=>{
   const entry=data.packages[key];
   if(typeof entry?.version!=='string')throw Error('Check locked versions');
   return key.replace(/^node_modules\//,'')+' @ '+entry.version;
  });
 }
 if(!data||typeof data!=='object'||Array.isArray(data))throw Error('Invalid package.json');
 return ['dependencies','devDependencies','optionalDependencies','peerDependencies'].flatMap(group=>{
  const list=data[group]??{};
  if(typeof list!=='object'||Array.isArray(list))throw Error('Check dependency declarations');
  // Avoid displaying dependency URLs or local paths in the summary.
  return Object.keys(list).map(key=>key+' · '+group);
 });
}

export function DependencyList({file,text}:{file:string;text:string}){
 const [query,setQuery]=useState('');
 const result=useMemo(()=>{
  try{return {rows:inventory(file,text).sort()};}
  catch{return {rows:[],error:'Cannot read dependencies. Check the open manifest and lock format.'};}
 },[file,text]);
 const rows=result.rows.filter(s=>s.toLowerCase().includes(query.toLowerCase()));
 return <details>
  <summary>Dependencies · {result.rows.length}</summary>
  {result.error?<span role="alert">{result.error}</span>:<>
   <input type="search" aria-label="Filter dependencies" placeholder="Filter packages" value={query} onChange={e=>setQuery(e.target.value)}/>
   <small>Showing {Math.min(100,rows.length)} of {rows.length} matches in the editor. Installation uses saved locks.</small>
   <div style={{maxHeight:160,overflow:'auto',overflowWrap:'anywhere'}}>{rows.slice(0,100).map((s,i)=><div key={i}>{s}</div>)}</div>
  </>}
 </details>;
}
