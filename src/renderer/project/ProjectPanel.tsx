import {localSchedule} from './scheduleTime';
import {DependencyList} from './DependencyList';
import {RunHistory} from './RunHistory';
import {AttachmentPreview,PageEditor,type PageDraft} from './AttachmentPreview';
import {Icon} from "../components/Icon";
import {replacement,searchOpen,type Hit} from './open-search';
import {ProjectFields,type ProjectPage} from "./ProjectFields";
import {useEffect,useRef,useState} from 'react';
import {CodeEditor} from './CodeEditor';
import type {EditorSnapshot} from './CodeEditor';
import {DirectoryTree} from './DirectoryTree';
import type {ProjectState,ProjectFile,ProjectListing,ProjectSearch,ProjectProfiles,ProjectWatch,ProjectRequest,ProjectEntry,LocalProfile} from '../../shared/local-contracts';
type BufferFile=ProjectFile&{args?:string;saved:string;editor:EditorSnapshot;fontSize:number;wrap:boolean;external?:'changed'|'unavailable';acknowledged?:boolean};
const buffer=(f:ProjectFile):BufferFile=>({...f,saved:f.text,editor:{},fontSize:13,wrap:false});
type Cache={id:string;draft?:PageDraft;files:BufferFile[];active:string;folder:string};
let cache:Cache|null=null; // renderer-lifetime only; never persisted to disk.
const empty:ProjectState={root:null,recents:[],dirty:false};
const errorText=(e:unknown)=>e instanceof Error?e.message:'Project operation failed';
const parent=(p:string)=>p.includes('/')?p.slice(0,p.lastIndexOf('/')):'';
export function ProjectPanel({theme,page}:{page?:ProjectPage;theme:'dark'|'light'}){
 const [state,setState]=useState<ProjectState>(empty),[ready,setReady]=useState(false),[hydrated,setHydrated]=useState<string|null>(null),[treeEpoch,setTreeEpoch]=useState(0),[folder,setFolder]=useState(''),[listing,setListing]=useState<ProjectListing|null>(null),[query,setQuery]=useState(''),[files,setFiles]=useState<BufferFile[]>([]),[active,setActive]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[name,setName]=useState(''),[kind,setKind]=useState<'file'|'directory'>('file'),[selected,setSelected]=useState<ProjectEntry|null>(null),[destination,setDestination]=useState('');
 type Input={file:string;size:number;alias?:string};
 const [attached,attach]=useState<Map<EditorSnapshot,Input[]>>(new Map());
 const [needle,setNeedle]=useState(''),[defs,setDefs]=useState(false),[hits,setHits]=useState<Hit[]>([]);
 const [replace,setReplace]=useState(''),[matched,setMatched]=useState<string[]>([]),[searchNote,note]=useState('');
 const [proposal,propose]=useState<{path:string;text:string;before:string;count:number}[]>([]);
 type DiskEdit={path:string;revision:ProjectFile["revision"];text:string;count:number};
 const [diskEdits,setDiskEdits]=useState<DiskEdit[]>([]);
 const token=useRef('');
 const [jump,setJump]=useState<Hit|null>(null);
 useEffect(()=>{setHits([]);propose([]);},[needle,defs,files,replace]);
 useEffect(()=>{setDiskEdits([]);setMatched([]);note('');token.current='';},[needle,replace,state.root?.id]);
 useEffect(()=>{
  if(!jump||jump.path!==active)return;
  files.find(f=>f.path===active)?.editor.jump?.(jump.from,needle);
  setJump(null);
 },[jump,active,files,needle]);
 const bufferId=files.find(f=>f.path===active)?.editor;
 const inputs=bufferId?attached.get(bufferId)??[]:[];
 function setDataFile(value:Input[]){if(bufferId)attach(prev=>new Map(prev).set(bufferId,value));}
 const dataFile=inputs.map(x=>x.file);
 const aliases=inputs.flatMap((x,i)=>x.alias?["--alias",x.alias+"="+(i+1)]:[]);
 const argv=files.find(f=>f.path===active)?.args??"";
 const invalidNames=aliases.length+(argv?argv.split("\n").length:0)>32||inputs.some(x=>x.alias&&(!/^[A-Za-z][A-Za-z0-9_]{0,31}$/.test(x.alias)||inputs.filter(y=>y.alias===x.alias).length!==1));
 function updateInputs(next:Input[]){
  if(next.length>100||new Set(next.map(x=>x.file)).size!==next.length){setError("Choose up to 100 distinct files");return;}
  if(new TextEncoder().encode(JSON.stringify(next.map(x=>state.root?.path+'/'+x.file))).length>16000){setError("Input paths exceed 16,000 bytes. Select fewer files.");return;}
  setArgv("");setDataFile(next);
 }
 async function choose(replace?:number){
  if(!root)return;
  const result=await action({action:'choose-data',id:root.id,details:true});
  if(!Array.isArray(result)||current.current.rootId!==root.id||current.current.active!==active)return;
  if(replace!==undefined&&result.length!==1){setError("Choose one replacement");return;}
  updateInputs(replace===undefined?[...inputs,...result]:inputs.map((x,i)=>i===replace?result[0]:x));
 }
 const [installed,setInstalled]=useState<ProjectProfiles>({available:false,profiles:[]}),[runProfile,setRunProfile]=useState<LocalProfile>('python'),[runCwd,setRunCwd]=useState(''),[seconds,setSeconds]=useState(300),[customRun,setCustomRun]=useState(false),[customInterpreter,setCustomInterpreter]=useState('');
 useEffect(()=>{let alive=true;void window.zero.project({action:'profiles'}).then(v=>{if(alive)setInstalled(v as ProjectProfiles);}).catch(()=>{});return()=>{alive=false;};},[]);
 const [fsEpoch,setFsEpoch]=useState(0),[expandedPaths,setExpandedPaths]=useState<string[]>([]),[watchStatus,setWatchStatus]=useState(''),[diskPreview,setDiskPreview]=useState<{path:string;text:string}|null>(null);
 const [recursive,setRecursive]=useState(false),[includeDeps,setIncludeDeps]=useState(false),[searchResult,setSearchResult]=useState<ProjectSearch|null>(null),[searching,setSearching]=useState(false);
 const searchRequest=useRef<{id:string;token:string}|null>(null);
 const [draft,setDraft]=useState<PageDraft>();
 const root=state.root,rootId=root?.id,selectedFile=hydrated===rootId?files.find(f=>f.path===active):undefined,dirty=!!draft||files.some(f=>f.text!==f.saved);
 function setArgv(args:string){setFiles(old=>old.map(f=>f.path===active?{...f,args}:f));}
 const current=useRef({rootId,files,active,folder});current.current={rootId,files,active,folder};
 const refreshState=async()=>{const v=await window.zero.project({action:'state'}) as ProjectState;setState(v);setReady(true);return v;};
 const refresh=async(id=rootId,p=folder,q=query)=>{if(!id)return;try{const value=await window.zero.project({action:'list',id,path:p,query:q}) as ProjectListing;if(current.current.rootId===id)setListing(value);}catch(e){setError(errorText(e));setListing(null);}};
 useEffect(()=>{let alive=true;void refreshState().catch(e=>{if(alive)setError(errorText(e));});const off=window.zero.onProjectChanged(()=>{if(alive){void refreshState().catch(()=>{});setFsEpoch(n=>n+1);}});return()=>{alive=false;off();};},[]);
 useEffect(()=>{if(!ready)return;if(!rootId){setHydrated(null);setDraft(undefined);setFiles([]);setActive('');setFolder('');setListing(null);setSelected(null);cache=null;return;}setDraft(cache?.id===rootId?cache.draft:undefined);if(cache?.id===rootId){setFiles(cache.files);setActive(cache.active);setFolder(cache.folder);}else{setFiles([]);setActive('');setFolder('');setSelected(null);cache={id:rootId,files:[],active:'',folder:''};}setHydrated(rootId);},[rootId,ready]);
 useEffect(()=>{if(rootId&&hydrated===rootId&&cache?.id===rootId){cache={id:rootId,draft,files:files.map(({args,...file})=>file),active,folder};void window.zero.project({action:'dirty',id:rootId,value:dirty}).catch(()=>{});}},[rootId,hydrated,files,active,folder,dirty,draft]);
 useEffect(()=>{if(rootId&&!recursive)void refresh(rootId,folder,query);},[rootId,folder,query,recursive,fsEpoch]);
 function cancelSearch(){const request=searchRequest.current;searchRequest.current=null;setSearching(false);if(request)void window.zero.project({action:'search-cancel',...request}).catch(()=>{});}
 useEffect(()=>{
  setSearchResult(null);
  if(!rootId||!recursive||!query.trim()){setSearching(false);return;}
  const request={id:rootId,token:crypto.randomUUID()};searchRequest.current=request;setSearching(true);
  const timer=setTimeout(()=>{if(searchRequest.current!==request)return;void window.zero.project({action:'search',...request,query:query.trim(),includeDependencies:includeDeps}).then(v=>{if(searchRequest.current===request){setSearchResult(v as ProjectSearch);setSearching(false);searchRequest.current=null;}}).catch(e=>{if(searchRequest.current===request){setError(errorText(e));setSearching(false);searchRequest.current=null;}});},250);
  return()=>{clearTimeout(timer);if(searchRequest.current===request){searchRequest.current=null;void window.zero.project({action:'search-cancel',...request}).catch(()=>{});}};
 },[rootId,recursive,query,includeDeps,treeEpoch,fsEpoch]);

 const fileKey=JSON.stringify(files.map(f=>f.path)),watchKey=JSON.stringify([...new Set([folder,...files.map(f=>parent(f.path)),...expandedPaths])].slice(0,64));
 useEffect(()=>{if(!rootId||hydrated!==rootId)return;let alive=true;
  void window.zero.project({action:'watch',id:rootId,paths:JSON.parse(watchKey) as string[]}).then(v=>{if(alive){const w=v as ProjectWatch;setWatchStatus(w.skipped||w.truncated?'Some folders could not be watched; use Refresh if needed.':'');}}).catch(()=>{if(alive)setWatchStatus('File watching unavailable; use Refresh.');});return()=>{alive=false;};
 },[rootId,hydrated,watchKey,fsEpoch]);
 useEffect(()=>{if(!rootId||hydrated!==rootId)return;let alive=true;const opened=current.current.files;
  void Promise.all(opened.map(async f=>{let status:BufferFile['external'];try{const disk=await window.zero.project({action:'read',id:rootId,path:f.path}) as ProjectFile;status=disk.revision!==f.revision?'changed':undefined;}catch{status='unavailable';}return {f,status};})).then(results=>{if(!alive||current.current.rootId!==rootId)return;setFiles(old=>{let changed=false;const next=old.map(f=>{const result=results.find(x=>x.f.path===f.path&&x.f.editor===f.editor&&x.f.revision===f.revision);if(!result||result.status===f.external)return f;changed=true;return {...f,external:result.status,acknowledged:false};});return changed?next:old;});});
  return()=>{alive=false;};
 },[rootId,hydrated,fileKey,fsEpoch]);
 useEffect(()=>{setDiskPreview(null);},[rootId,active]);
 async function inspectDisk(){if(!rootId||!selectedFile)return;const file=selectedFile;try{const disk=await window.zero.project({action:'read',id:rootId,path:file.path}) as ProjectFile;if(current.current.rootId===rootId&&current.current.active===file.path)setDiskPreview({path:file.path,text:disk.text.slice(0,4096)+(disk.text.length>4096?'\n[Preview limited to 4096 characters]':'')});}catch(e){setError(errorText(e));}}
 async function action(request:ProjectRequest,refreshList=false){setBusy(true);setError('');try{const result=await window.zero.project(request);await refreshState();if(refreshList){await refresh();setTreeEpoch(n=>n+1);}return result;}catch(e){setError(errorText(e));return null;}finally{setBusy(false);}}
 async function openFile(p:string){if(!rootId)return;setError('');const already=files.find(f=>f.path===p);if(already){setActive(p);return;}if(files.length>=12){setError('Close an editor tab before opening another (maximum 12)');return;}try{const v=await window.zero.project({action:'read',id:rootId,path:p}) as ProjectFile;if(current.current.rootId!==rootId)return;setFiles(old=>old.some(f=>f.path===p)?old:[...old,buffer(v)]);setActive(p);}catch(e){setError(errorText(e));}}
 async function searchProject(){
  if(!rootId||!needle.trim()||needle!==needle.trim())return;
  const id=crypto.randomUUID();token.current=id;note('Searching…');
  try{
   const result=await window.zero.project({action:'search',content:true,id:rootId,token:id,query:needle,includeDependencies:false}) as ProjectSearch;
   if(token.current!==id||current.current.rootId!==rootId)return;
   const paths=result.entries.map(x=>x.path).filter(path=>!files.some(f=>f.path===path));
   setMatched([...files.filter(f=>f.text.includes(needle)).map(f=>f.path),...paths]);
   note((result.cancelled?'Cancelled. ':result.truncated?'Partial scan. ':'')+result.scanned+' entries scanned · '+result.skipped+' skipped');
  }catch(e){if(token.current===id)note(errorText(e));}
 }
 async function previewProject(){
  if(!rootId||!root?.trusted||busy||!needle||needle===replace)return;
  const id=crypto.randomUUID();token.current=id;
  setBusy(true);propose([]);setDiskEdits([]);
  try{
   const result=await window.zero.project({action:'search',content:true,id:rootId,token:id,query:needle,includeDependencies:false}) as ProjectSearch;
   if(result.cancelled||result.truncated)throw Error("Partial scan. Narrow the search before replacing.");
   const edits:DiskEdit[]=[];
   let size=0;
   for(const entry of result.entries){
    if(current.current.rootId!==rootId||token.current!==id)return;
    if(current.current.files.some(f=>f.path===entry.path))continue;
    const file=await window.zero.project({action:'read',id:rootId,path:entry.path}) as ProjectFile;
    const next=replacement(file.text,needle,replace);
    if(!next.count)continue;
    size+=next.text.length;
    if(size>4194304||edits.length>=50)throw Error("Narrow the search to 50 files and 4 MiB of text.");
    edits.push({path:file.path,revision:file.revision,...next});
   }
   if(token.current!==id||current.current.rootId!==rootId)return;
   setDiskEdits(edits);note(edits.length?'Review closed files below. Open tabs are excluded.':'No matching closed files.');
  }catch(e){note(errorText(e));}finally{setBusy(false);}
 }
 async function saveDiskEdits(){
  if(!rootId||!root?.trusted||busy||!diskEdits.length)return;
  const id=token.current;
  setBusy(true);setDiskEdits([]);
  let saved=0;
  try{
   for(const edit of diskEdits){
    if(!id||token.current!==id||current.current.rootId!==rootId||current.current.files.some(f=>f.path===edit.path))throw Error("Project or tabs changed");
    await window.zero.project({action:'save',id:rootId,path:edit.path,revision:edit.revision,text:edit.text});
    saved++;
   }
   note('Saved '+saved+' closed files.');
  }catch(e){note('Stopped after '+saved+' saves. '+errorText(e));}finally{setBusy(false);}
 }
 function previewReplacement(){
  try{
   if(!needle||needle===replace)return;
   const edits=files.filter(f=>f.text.includes(needle)).map(f=>{
    if(f.external)throw Error('Resolve external changes first');
    return {path:f.path,before:f.text,...replacement(f.text,needle,replace)};
   });
   propose(edits);note(edits.length?'Preview edits before applying':'No open files match');
  }catch(e){note(errorText(e));}
 }
 function applyReplacement(){
  if(proposal.some(edit=>!files.some(f=>f.path===edit.path&&f.text===edit.before&&!f.external)))return;
  setFiles(files.map(f=>{
   const edit=proposal.find(e=>e.path===f.path);
   return edit?{...f,text:edit.text}:f;
  }));
  propose([]);note('Review the modified tabs before saving.');
 }
 function edit(text:string){setFiles(old=>old.map(f=>f.path===active?{...f,text}:f));}
 async function saveAll(){
  if(!rootId||busy)return;
  const pending=files.filter(f=>f.text!==f.saved);
  if(pending.some(f=>f.external)){setError("Resolve externally changed files before Save all.");return;}
  setBusy(true);setError("");
  try{
   for(const file of pending){
    if(current.current.rootId!==rootId)return;
    const result=await window.zero.project({action:"save",id:rootId,path:file.path,text:file.text,revision:file.revision}) as ProjectFile;
    if(current.current.rootId!==rootId)return;
    setFiles(old=>old.map(f=>f.path===file.path&&f.revision===file.revision?{...f,revision:result.revision,saved:result.text}:f));
   }
   await refreshState();
  }catch(e){setError("Save all stopped. Check unsaved tabs. "+errorText(e));}finally{setBusy(false);}
 }
 async function save(){if(!rootId||!selectedFile)return;const file=selectedFile;const result=await action({action:'save',id:rootId,path:file.path,text:file.text,revision:file.revision}) as ProjectFile|null;if(result&&current.current.rootId===rootId)setFiles(old=>old.map(f=>f.path===file.path?{...f,revision:result.revision,saved:result.text,external:undefined,acknowledged:false}:f));}
 async function saveAs(){if(!rootId||!selectedFile||!destination)return;const file=selectedFile;const result=await action({action:'save-as',id:rootId,path:destination,text:file.text},true) as ProjectFile|null;if(result&&current.current.rootId===rootId){setFiles(old=>[...old.filter(f=>f.path!==result.path),buffer(result)]);setActive(result.path);setDestination('');}}
 function closeFile(p:string){const f=files.find(x=>x.path===p);if(f&&f.text!==f.saved){setError('Save or reload the modified file before closing it.');return;}if(f)attach(old=>{const next=new Map(old);next.delete(f.editor);return next;});setFiles(old=>old.filter(x=>x.path!==p));if(active===p)setActive(files.find(x=>x.path!==p)?.path||'');}
 async function reload(discard=false){if(!rootId||!selectedFile)return;if(selectedFile.text!==selectedFile.saved&&!discard){setError('Unsaved changes: choose Discard changes and reload, or Save As first.');return;}try{const original=selectedFile;const v=await window.zero.project({action:'read',id:rootId,path:original.path}) as ProjectFile;if(current.current.rootId!==rootId)return;const latest=current.current.files.find(f=>f.path===original.path);if(!latest||latest.editor!==original.editor||latest.text!==original.text||latest.revision!==original.revision){setError('File changed during reload; review and retry.');return;}setFiles(old=>old.map(f=>f.path===original.path&&f.editor===original.editor&&f.text===original.text&&f.revision===original.revision?{...buffer(v),fontSize:f.fontSize,wrap:f.wrap}:f));}catch(e){setError(errorText(e));}}
 async function create(){if(!rootId||!name)return;const p=folder?folder+'/'+name:name;const result=await action({action:'create',id:rootId,path:p,kind},true);if(result){setName('');if(kind==='file')void openFile(p);}}
 function moveSelected(){if(!rootId||!selected||!destination)return;if(files.some(f=>f.path===selected.path||f.path.startsWith(selected.path+'/'))){setError('Close affected editor tabs before moving a file or folder.');return;}void action({action:'move',id:rootId,path:selected.path,to:destination},true).then(v=>{if(v){setSelected(null);setDestination('');}});}
 function deleteSelected(){if(!rootId||!selected)return;if(files.some(f=>f.path===selected.path||f.path.startsWith(selected.path+'/'))){setError('Close affected editor tabs before deleting.');return;}void action({action:'delete',id:rootId,path:selected.path},true).then(v=>{if(v)setSelected(null);});}
 const extension=active.split('.').pop()?.toLowerCase();const compatible:Exclude<LocalProfile,'default'>[]=extension==='py'?['python']:['mjs','cjs','js'].includes(extension||'')?['node']:[];const interpreter=compatible.find(p=>p===runProfile)||compatible[0];
 useEffect(()=>{attach(new Map());setSeconds(300);setRunCwd('');setRunProfile('python');setCustomRun(false);setCustomInterpreter('');},[rootId]);
 const [preview,showPreview]=useState('');
 useEffect(()=>{showPreview('');setDate('');setUseTab(false);},[active,rootId,root?.trusted]);
 const [date,setDate]=useState(''),[useTab,setUseTab]=useState(false);
 const scheduledTime=localSchedule(date);
 const [drafts,setDrafts]=useState<string[]>([]);
 const [draftName,nameDraft]=useState('next-run'),[draftStatus,tellDraft]=useState('');
 useEffect(()=>{tellDraft('');nameDraft('next-run');},[active,rootId]);
 async function scheduleDraft(save:boolean){
  if(!root?.trusted||!selectedFile||dirty||(save&&!scheduledTime.at))return;
  const result=await action({action:'schedule-draft',id:root.id,path:active,name:draftName,
   save:save?{at:scheduledTime.at!,seconds,files:dataFile}:undefined},save);
  if(!result||current.current.active!==active||current.current.rootId!==root.id)return;
  if(save){setDrafts(names=>Array.from(new Set([...names,draftName])).sort());tellDraft('Saved '+draftName+'.schedule.json. No run scheduled.');return;}
  const restored=result as {at:number;seconds:number;files:Input[]};
  const when=new Date(restored.at);
  setDate(new Date(when.getTime()-when.getTimezoneOffset()*60000).toISOString().slice(0,16));
  setUseTab(false);setSeconds(restored.seconds);setDataFile(restored.files);
  setArgv('');setRunCwd('');setCustomRun(false);setCustomInterpreter('');
  tellDraft('Draft loaded. Check the local time and inputs. Re-enter any arguments and select the target before scheduling.');
 }
 type Scheduled={id:string;path:string;at:number;active:boolean;status:string};
 const [jobs,setJobs]=useState<Scheduled[]>([]),[visibleJobs,viewJobs]=useState(false);
 useEffect(()=>{
  if(!visibleJobs||!rootId)return;
  let live=true;
  const refresh=()=>void window.zero.project({action:'scheduled'}).then(rows=>{if(live)setJobs(rows as Scheduled[]);}).catch(()=>{if(live)setJobs([]);});
  refresh();const timer=setInterval(refresh,2000);
  return ()=>{live=false;clearInterval(timer);};
 },[visibleJobs,rootId]);
 useEffect(()=>{
  setDrafts([]);
  if(!rootId||!root?.trusted)return;
  let live=true;
  void window.zero.project({action:'list',id:rootId,path:'',query:'.schedule.json'}).then(result=>{
   if(!live)return;
   const rows=result as ProjectListing;
   setDrafts(rows.entries.filter(e=>e.kind==='file'&&/^[a-zA-Z0-9_-]{1,48}\.schedule\.json$/.test(e.name))
    .map(e=>e.name.slice(0,-14)));
  }).catch(()=>{if(live)tellDraft('Could not list drafts. Enter the name manually.');});
  return ()=>{live=false;};
 },[visibleJobs,rootId,root?.trusted,treeEpoch]);
 const [focusEditor,focus]=useState(false);
 useEffect(()=>{if(!selectedFile)focus(false);},[selectedFile?.path,rootId]);
 const openFolder = <button className={!root?'project-primary':undefined} disabled={busy} onClick={()=>void action({action:'open'})}><Icon name="folder" size={15}/>Open folder</button>;
 return <section className="project-workspace" data-focus={focusEditor&&!!selectedFile} aria-label="Local project workspace">{root&&(
  <div className="project-header">
   <div><strong>{root.name}</strong><span className="muted project-root-path" title={root.path}>{root.path}</span></div>
   {openFolder}
   <button disabled={busy} onClick={()=>void action({action:'close',id:root.id})}>Close project</button>
  </div>
 )}{root?.trusted&&draft&&draft.id===root.id&&<PageEditor draft={draft} update={setDraft} saved={()=>{setDraft(undefined);setTreeEpoch(n=>n+1);void refresh();}}/>}{error&&<div className="local-error" role="alert">{error}</div>}{!root?<div className="local-empty project-start"><Icon name="folder" size={32}/><h2>Open a local project</h2><p>Choose a folder with your Python or JavaScript files and data. You can read and edit files in restricted mode. Running scripts requires project trust.</p>{openFolder}{state.recents.length>0&&<><h3>Recent projects</h3>{state.recents.map((p,i)=><button key={p} title={p} disabled={busy} onClick={()=>void action({action:'recent',index:i})}>{p}</button>)}</>}</div>:<><div className="project-trust"><span role="status">{root.trusted?'Trusted workspace':'Restricted mode — local execution disabled'}</span><button disabled={busy} onClick={()=>void action({action:'trust',id:root.id,value:!root.trusted})}>{root.trusted?'Revoke trust':'Trust project'}</button></div><div className="project-body"><div className="project-explorer">{watchStatus&&<span role="status" className="muted">{watchStatus}</span>}<div className="project-actions"><button disabled={!folder} onClick={()=>{setFolder(parent(folder));setSelected(null);}}>Up</button><button onClick={()=>{void refresh();setTreeEpoch(n=>n+1);}}>Refresh</button><span title={folder||'/'}>{folder||'/'}</span></div><label><input type="checkbox" checked={recursive} onChange={e=>{setRecursive(e.target.checked);setSelected(null);}}/> Search whole project</label><input aria-label={recursive?'Search project filenames recursively':'Search project directory filenames'} placeholder={recursive?'Find files and folders':'Filter filenames'} value={query} maxLength={200} onChange={e=>setQuery(e.target.value)}/>{recursive?<><label><input type="checkbox" checked={includeDeps} onChange={e=>setIncludeDeps(e.target.checked)}/> Include dependency folders</label>{searching&&<button onClick={cancelSearch}>Cancel search</button>}<div className="project-tree" role="region" aria-label="Recursive filename results">{searching?<span role="status">Searching…</span>:searchResult?<><span role="status">{searchResult.entries.length} results / {searchResult.scanned} scanned{searchResult.truncated?' — limited results':''}{searchResult.skipped?' — '+searchResult.skipped+' skipped':''}{searchResult.excluded?' — '+searchResult.excluded+' excluded':''}</span>{searchResult.entries.map(e=><div className="project-tree-node" key={e.path}><button title={e.path} onClick={()=>{setSelected(e);if(e.kind==='directory'){setFolder(e.path);setRecursive(false);setQuery('');}else void openFile(e.path);}}>{e.path}</button></div>)}</>:<span className="muted">Enter a filename or start another search.</span>}</div></>:<DirectoryTree key={root.id+':'+folder+':'+treeEpoch} epoch={fsEpoch} onWatchPaths={setExpandedPaths} rootId={root.id} listing={listing} selected={selected?.path} onSelect={setSelected} onOpen={e=>{if(e.kind==='directory'){setFolder(e.path);setSelected(null);setQuery('');}else if(e.kind==='file')void openFile(e.path);}} onError={setError}/>}<form className="project-actions" onSubmit={e=>{e.preventDefault();void create();}}><select aria-label="Create item type" value={kind} onChange={e=>setKind(e.target.value as typeof kind)}><option value="file">File</option><option value="directory">Folder</option></select><input aria-label="New file or folder name" value={name} onChange={e=>setName(e.target.value)} placeholder="Name" maxLength={255}/><button disabled={busy||!name} type="submit">Create</button></form>{selected&&<div className="project-selection"><span>{selected.name}</span><div className="project-actions"><button onClick={()=>{if(selected.kind==='directory'){setFolder(selected.path);setSelected(null);setQuery('');}else void openFile(selected.path);}}>Open</button><button onClick={()=>void action({action:'reveal',id:root.id,path:selected.path,kind:selected.kind==='directory'?'directory':'file'})}>Reveal</button><button onClick={()=>void window.zero.copy(root.path+'/'+selected.path).catch(e=>setError(errorText(e)))}>Copy path</button><button disabled={busy} onClick={deleteSelected}>Delete</button></div></div>}</div><div className="project-editors"><nav className="editor-tabs" aria-label="Open editor files">{selectedFile&&<button className="focus-editor" aria-pressed={focusEditor} onClick={()=>focus(v=>!v)}>{focusEditor?"Show files":"Focus editor"}</button>}{files.length>1&&<><button disabled={!dirty||busy} onClick={()=>void saveAll()}>Save all</button><select aria-label="Switch open file" value={active} onChange={e=>setActive(e.target.value)}>{files.map(f=><option key={f.path} value={f.path}>{f.text!==f.saved?"• ":""}{f.path}</option>)}</select></>}{files.map(f=><div className="editor-tab" key={f.path}><button aria-pressed={f.path===active} onClick={()=>setActive(f.path)} title={f.path}>{f.path.split('/').pop()}{f.text!==f.saved?' ●':''}{f.external?' ⚠':''}</button><button aria-label={'Close '+f.path} onClick={()=>closeFile(f.path)}>×</button></div>)}</nav>{selectedFile?<>{selectedFile.external&&<div className="local-error" role="status" aria-label="External file change">{selectedFile.external==='changed'?'File changed outside Bowl.':'File is no longer readable or available.'} {selectedFile.acknowledged?'Local buffer retained; use Save As or Reload.':'Local text has been retained.'}<div className="project-actions"><button onClick={()=>void reload()}>Reload disk</button><button onClick={()=>setFiles(old=>old.map(f=>f.path===active?{...f,acknowledged:true}:f))}>Keep local changes</button><button onClick={()=>void inspectDisk()}>Inspect disk</button></div>{diskPreview?.path===active&&<pre aria-label="Disk content preview" style={{maxHeight:120,overflow:'auto',whiteSpace:'pre-wrap'}}>{diskPreview.text}</pre>}</div>}<div className="project-actions editor-controls"><button disabled={busy||selectedFile.text===selectedFile.saved} onClick={()=>void save()}>Save</button>
<button className="project-primary" title="Run saved file locally" disabled={dirty||!Number.isInteger(seconds)||seconds<1||seconds>10800||invalidNames||!!selectedFile.external||!root.trusted||!interpreter||!installed.available||(customRun?!customInterpreter.startsWith('/'):!installed.profiles.includes(interpreter))||busy||selectedFile.text!==selectedFile.saved} onClick={()=>{if(interpreter)void action({action:'run',lines:selectedFile.editor.points?.(),id:root.id,path:active,data:dataFile.length?dataFile:undefined,cwd:runCwd,args:[...aliases,...(argv?argv.split("\n"):[])],timeout:seconds*1000,profile:interpreter,interpreter:customRun?customInterpreter:undefined});}}>Run File</button><button title="Run with one-use SDK pairing for the active document" disabled={seconds>7800||dirty||!Number.isInteger(seconds)||seconds<1||seconds>10800||invalidNames||!!selectedFile.external||!root.trusted||!interpreter||!installed.available||(customRun?!customInterpreter.startsWith('/'):!installed.profiles.includes(interpreter))||busy||selectedFile.text!==selectedFile.saved} onClick={()=>{if(interpreter)void action({action:'run',lines:selectedFile.editor.points?.(),active:true,id:root.id,path:active,data:dataFile.length?dataFile:undefined,cwd:runCwd,args:[...aliases,...(argv?argv.split("\n"):[])],timeout:seconds*1000,profile:interpreter,interpreter:customRun?customInterpreter:undefined});}}><Icon name="run" size={13}/>Run on active tab</button>
<button onClick={()=>void reload()}>Reload</button>{selectedFile.text!==selectedFile.saved&&<button onClick={()=>{if(error==='Click Discard changes again to confirm')void reload(true);else setError('Click Discard changes again to confirm');}}>Discard changes</button>}{compatible.length>0&&<><select aria-label="Run interpreter" value={interpreter||''} onChange={e=>setRunProfile(e.target.value as LocalProfile)}>{compatible.map(p=><option key={p} value={p} disabled={!customRun&&!installed.profiles.includes(p)}>{p}{installed.profiles.includes(p)?'':' (not installed)'}</option>)}</select><input aria-label="Run working directory" placeholder="Project root (default)" value={runCwd} maxLength={4096} onChange={e=>setRunCwd(e.target.value)}/><button onClick={()=>setRunCwd(parent(active))}>File folder</button><button disabled={!root.trusted||busy||!interpreter} title="Choose up to 100 project files of any format. Each path is passed with --data." onClick={()=>void choose()}>{inputs.length?"Add files":"Choose data"}</button>
{inputs.map(({file,size,alias},i)=><div key={file} style={{display:"flex",alignItems:"center",gap:4,flexWrap:"wrap",width:"100%"}}>
 <span style={{overflowWrap:"anywhere"}}>{i+1}. {file} · {size.toLocaleString()} B · {/[.](csv|jsonl?|txt|xlsx|tsv)$/i.test(file)?"Studio or script":"Script"}</span>
 <button disabled={busy||!root.trusted} onClick={()=>showPreview(file)}>Preview</button>
 {preview===file&&root.trusted&&<AttachmentPreview key={root.id+file} id={root.id} file={file} editing={!!draft} begin={setDraft} close={()=>showPreview('')}/>}
 <button disabled={busy||size>1048576} title="Open this attachment as text" onClick={()=>void openFile(file)}>Edit file</button>
 <input disabled={busy} aria-label={"Alias for "+file} placeholder="Alias (optional)" maxLength={32} value={alias||""} onChange={e=>updateInputs(inputs.map((x,j)=>j===i?{...x,alias:e.target.value}:x))}/>
 <button disabled={busy||!i} onClick={()=>{const next=inputs.slice();[next[i-1],next[i]]=[next[i],next[i-1]];updateInputs(next);}}>Move up</button>
 <button disabled={busy} onClick={()=>void choose(i)}>Replace</button>
 <button disabled={busy} onClick={()=>updateInputs(inputs.filter((_,j)=>j!==i))}>Remove</button>
</div>)}
{invalidNames&&<span role="alert">Use at most 32 argument lines including two per alias. Use unique aliases starting with a letter and containing letters, digits or underscores.</span>}
{!!inputs.length&&<button disabled={busy} onClick={()=>updateInputs([])}>Remove data</button>}
<details><summary>Search and replace</summary>
 <input aria-label="Literal text or symbol" maxLength={128} value={needle} onChange={e=>setNeedle(e.target.value)}/>
 <label><input type="checkbox" checked={defs} onChange={e=>setDefs(e.target.checked)}/>Common declarations only</label>
 <button disabled={!needle} onClick={()=>setHits(searchOpen(files,needle,defs))}>Find</button>
 <small role="status">{hits.length>50?'First 50 matches':hits.length+' matches'}</small>
 {hits.slice(0,50).map(h=><button key={h.path+':'+h.from} onClick={()=>{setActive(h.path);setJump(h);}}>{h.path}:{h.line}</button>)}
 <button disabled={!root.trusted||!needle.trim()||needle!==needle.trim()} onClick={()=>void searchProject()}>Search project text</button>
 <small role="status">{searchNote}</small>
 {matched.map(path=><button key={path} onClick={()=>void openFile(path)}>{path}</button>)}
 <input aria-label="Replace literal text in open tabs" placeholder="Replacement" value={replace} maxLength={256} onChange={e=>setReplace(e.target.value)}/>
 <button disabled={defs||!needle||needle===replace||busy} onClick={previewReplacement}>Preview in open tabs</button>
 <button disabled={!root.trusted||defs||!needle.trim()||needle!==needle.trim()||needle===replace||busy} onClick={()=>void previewProject()}>Preview closed files</button>
 {diskEdits.map(p=><div key={p.path}>{p.path} · {p.count} replacements</div>)}
 {!!diskEdits.length&&<button disabled={busy} onClick={()=>void saveDiskEdits()}>Save replacements to {diskEdits.length} closed files</button>}
 {proposal.map(p=><div key={p.path}>{p.path} · {p.count} replacements</div>)}
 {!!proposal.length&&<button disabled={busy} onClick={applyReplacement}>Apply to unsaved buffers</button>}
</details>
 {root.trusted&&page&&<RunHistory key={root.id+':'+page.tabId+':'+page.documentId}/>}
 {root.trusted&&['requirements.lock','package.json','package-lock.json'].includes(selectedFile.path)&&
  <DependencyList key={selectedFile.path} file={selectedFile.path} text={selectedFile.text}/>}
<details><summary>Project environment</summary>
 {['requirements.lock','package.json','package-lock.json'].map(file=><button key={file} disabled={busy||!root.trusted} onClick={()=>void openFile(file)}>Review {file}</button>)}
 <small>Use the project root. Review dependencies before installing. The output panel shows progress.</small>
 {(['venv','wheels','node'] as const).map(kind=><button key={kind} disabled={busy||dirty||!root.trusted} onClick={()=>void action({action:'setup',kind,id:root.id},true)}>{kind==='venv'?'Create .venv':kind==='wheels'?'Install requirements.lock':'Install package-lock.json'}</button>)}
 <button disabled={busy} onClick={()=>{setCustomRun(true);setCustomInterpreter(root.path+'/.venv/bin/python');}}>Select .venv Python</button>
</details>
<details onToggle={e=>viewJobs(e.currentTarget.open)}><summary>Schedule a run{drafts.length>0&&` · ${drafts.length} saved`}</summary>
 {drafts.length>0&&<label>Saved schedules<select value={drafts.includes(draftName)?draftName:''} onChange={e=>{nameDraft(e.target.value);tellDraft('');}}>
  <option value="">Choose a draft</option>{drafts.map(name=><option key={name} value={name}>{name}</option>)}
 </select></label>}
 <label>Draft name<input value={draftName} maxLength={48} onChange={e=>{nameDraft(e.target.value);tellDraft('');}}/></label>
 <small>Save timing, script and input paths in a new project file. No arguments, aliases, interpreter, working directory or approvals are saved. Loading resets these options.</small>
 <button type="button" disabled={busy||dirty||!scheduledTime.at||!root.trusted||!draftName} onClick={()=>void scheduleDraft(true)}>Save schedule draft</button>
 <button type="button" disabled={busy||dirty||!root.trusted||!draftName} onClick={()=>void scheduleDraft(false)}>Load schedule draft</button>
 <span role="status">{draftStatus}</span>
 <label>Local date and time<input type="datetime-local" value={date} onChange={e=>setDate(e.target.value)}/></label>
 {date&&scheduledTime.error&&<small role="alert">{scheduledTime.error}</small>}
 {scheduledTime.at&&<small>Scheduled instant · {new Date(scheduledTime.at).toISOString()}</small>}
 <label><input type="checkbox" checked={useTab} onChange={e=>setUseTab(e.target.checked)}/>Use this active document</label>
 <small>Keep Bowl and this trusted project open. Review at launch. Closing the project cancels scheduled runs. Breakpoints apply to immediate runs only.</small>
 <button type="button" disabled={!scheduledTime.at||busy||dirty||!root.trusted||!interpreter||invalidNames||!!selectedFile.external||!Number.isInteger(seconds)||seconds<1||seconds>(useTab?7800:10800)}
  onClick={async()=>{if(!interpreter)return;const job=await action({action:'run',at:scheduledTime.at!,active:useTab,id:root.id,path:active,data:dataFile.length?dataFile:undefined,cwd:runCwd,args:[...aliases,...(argv?argv.split("\n"):[])],timeout:seconds*1000,profile:interpreter,interpreter:customRun?customInterpreter:undefined});if(job)setDate('');}}>Schedule saved script</button>
 <ul>{jobs.map(j=><li key={j.id}>{j.path} · {new Date(j.at).toLocaleString()} · {j.active?'active tab':'local'} · {j.status}
 <button type="button" onClick={()=>void action({action:'unschedule',job:j.id})}>{['waiting','review'].includes(j.status)?'Cancel':'Dismiss'}</button></li>)}</ul>
</details>
<details><summary>Run options{argv?" · arguments set":""}</summary><small>Click the breakpoint gutter or press F9 on an executable line before Run. Changing the data file clears arguments.</small><label>Arguments, one per line<textarea rows={3} maxLength={4096} value={argv} onChange={e=>setArgv(e.target.value)}/></label><label>Timeout in seconds<input type="number" min={1} max={10800} value={seconds} onChange={e=>setSeconds(Number(e.target.value))}/></label><small>Run File up to 3 hours. Active tab up to 7800 seconds. Default 300. Action limits still apply.</small></details><label><input type="checkbox" checked={customRun} onChange={e=>setCustomRun(e.target.checked)}/> Custom interpreter</label>{customRun&&<><input aria-label="Absolute interpreter path" placeholder="/absolute/path/to/executable" maxLength={4096} value={customInterpreter} onChange={e=>setCustomInterpreter(e.target.value)}/>{interpreter==='python'&&<button onClick={()=>setCustomInterpreter(root.path+'/.venv/bin/python')}>Use .venv path</button>}</>}</>}<label>Size <input type="number" aria-label="Editor font size" min={10} max={24} value={selectedFile.fontSize} onChange={e=>{const fontSize=Math.max(10,Math.min(24,Number(e.target.value)||13));setFiles(old=>old.map(f=>f.path===active?{...f,fontSize}:f));}}/></label><label><input type="checkbox" checked={selectedFile.wrap} onChange={e=>{const wrap=e.target.checked;setFiles(old=>old.map(f=>f.path===active?{...f,wrap}:f));}}/> Wrap</label></div>{page&&root.trusted&&interpreter&&<ProjectFields key={JSON.stringify([root.id,active,page.tabId,page.documentId,page.origin])} page={page} python={interpreter==="python"} empty={!selectedFile.text.trim()} insert={code=>selectedFile.editor.insert?.(code)??false}/>}<CodeEditor key={root.id+':'+active} file={active} value={selectedFile.text} snapshot={selectedFile.editor} onChange={edit} onSave={()=>void save()} fontSize={selectedFile.fontSize} wrap={selectedFile.wrap} theme={theme}/></>:<div className="local-empty">Open a text file to edit it.</div>}</div></div><div className="project-actions"><input aria-label="Destination project-relative path" placeholder="Destination path (relative)" value={destination} onChange={e=>setDestination(e.target.value)}/><button disabled={!selected||!destination||busy} onClick={moveSelected}>Move / rename</button><button disabled={!selectedFile||!destination||busy} onClick={()=>void saveAs()}>Save As</button></div></>}</section>;
}
