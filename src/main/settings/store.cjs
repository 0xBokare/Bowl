'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {randomUUID}=require('node:crypto');
const {settingsSchema,defaults,librarySchema,webURL}=require('../ipc/contracts.cjs');
// A fallback is for this run only. Never overwrite an unreadable or future profile.
function read(file,schema,fallback,locked){
  try{
    const info=fs.lstatSync(file);
    if(!info.isFile()||info.size>2_000_000)throw Error('Unsupported profile file');
    const saved=JSON.parse(fs.readFileSync(file,'utf8'));
    if(schema===settingsSchema && saved && typeof saved==='object'&&!Array.isArray(saved)&&!settingsSchema.shape.searchEngine.safeParse(saved.searchEngine).success)saved.searchEngine=defaults.searchEngine;
    return schema.parse(saved);
  }catch(err){
    if(err.code!=='ENOENT')locked.add(file);
    return structuredClone(fallback);
  }
}
function write(file,value){
  fs.mkdirSync(path.dirname(file),{recursive:true,mode:0o700});
  const temporary=file+'.'+randomUUID()+'.tmp';
  try{
    fs.writeFileSync(temporary,JSON.stringify(value,null,2)+'\n',{mode:0o600,flag:'wx'});
    fs.renameSync(temporary,file);
  }finally{try{fs.unlinkSync(temporary);}catch{}}
}
function entry(url,title){
  if(!webURL.safeParse(url).success)return null;
  const u=new URL(url);
  // Query strings and fragments often carry credentials or personal identifiers.
  u.search='';u.hash='';
  return {url:u.href,title:String(title||u.hostname).slice(0,200),visitedAt:Date.now()};
}
function createStore(root){
  const settingsFile=path.join(root,'zero-settings.json'),libraryFile=path.join(root,'zero-library.json');
  const locked=new Set();
  let settings=read(settingsFile,settingsSchema,defaults,locked);
  const writable=file=>{if(locked.has(file))throw Error("Unreadable profile data preserved. Back up and repair the profile before saving.");};
  let library=read(libraryFile,librarySchema,{history:[],bookmarks:[]},locked);
  const snapshot=()=>structuredClone(library);
  function updateLibrary(next){writable(libraryFile);const safe=librarySchema.parse(next);write(libraryFile,safe);library=safe;return snapshot();}
  return {
    settings:()=>structuredClone(settings),
    profileLocked:()=>locked.size>0,
    settingsLocked:()=>locked.has(settingsFile),
    saveSettings(input){writable(settingsFile);const safe=settingsSchema.parse(input);write(settingsFile,safe);settings=safe;return structuredClone(settings);},
    library:snapshot,
    record({private:isPrivate,url,title}){
      if(locked.size||isPrivate||!settings.rememberHistory)return false;
      const item=entry(url,title);if(!item)return false;
      updateLibrary({...library,history:[item,...library.history.filter(r=>r.url!==item.url)].slice(0,500)});return true;
    },
    updateHistoryTitle({private:isPrivate,url,title}){
      if(locked.size||isPrivate||!settings.rememberHistory||typeof title!=='string'||!title.trim())return false;
      const item=entry(url,title);if(!item)return false;
      const existing=library.history.find(r=>r.url===item.url);
      if(!existing||existing.title===item.title)return false;
      updateLibrary({...library,history:library.history.map(r=>r.url===item.url?{...r,title:item.title}:r)});return true;
    },
    bookmark({private:isPrivate,url,title}){
      if(isPrivate)throw Error('Bookmarks unavailable in private tabs');
      const item=entry(url,title);if(!item)throw Error('No bookmarkable page');
      const exists=library.bookmarks.some(r=>r.url===item.url);
      return updateLibrary({...library,bookmarks:exists?library.bookmarks.filter(r=>r.url!==item.url):[item,...library.bookmarks].slice(0,500)});
    },
    changeEntries(input){
      const action=require('../ipc/contracts.cjs').libraryActionSchema.parse(input);
      if(action.action==='delete'){
        const urls=new Set(action.urls);
        return updateLibrary({...library,[action.kind]:library[action.kind].filter(x=>!urls.has(x.url))});
      }
      if(action.action!=='edit'||!library.bookmarks.some(x=>x.url===action.url))throw Error('Bookmark unavailable');
      return updateLibrary({...library,bookmarks:library.bookmarks.map(x=>x.url===action.url?{...x,title:action.title,folder:action.folder}:x)});
    },
    clearHistory(){return updateLibrary({...library,history:[]});},
    clearBookmarks(){return updateLibrary({...library,bookmarks:[]});}
  };
}
module.exports={createStore,entry};
