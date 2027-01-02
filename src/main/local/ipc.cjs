'use strict';
const fs=require('node:fs'),{randomUUID}=require('node:crypto'),path=require('node:path'),os=require('node:os'),{fileURLToPath}=require('node:url'),{z}=require('zod');
const {profiles,inspectInterpreter}=require('./interpreters.cjs'),{createProject}=require('./project.cjs');
const {isTrustedSender,hasClipboardFocus}=require('../ipc/handlers.cjs');
const id=z.string().uuid(),rel=z.string().max(4096),profile=z.enum(['default','bash','zsh','fish','python','node']),name=z.string().min(1).max(80).regex(/^[^\x00-\x1f\x7f]+$/),text=z.string().max(1048576),revision=z.string().regex(/^[0-9a-f]{64}$/);
const terminalAction=z.strictObject({action:z.enum(['state','stop','clear','resume','into','over','out'])});
const rowProcess=require('./process-rows.cjs');
const outcomeRows=z.array(z.record(z.string().regex(/^[a-zA-Z][a-zA-Z0-9_]{0,39}$/).refine(k=>!/(password|token|secret|cookie|credential|constructor|prototype|authorization)/i.test(k)),z.string().max(200)).refine(row=>Object.keys(row).length<=20)).max(100);
const projectAction=z.discriminatedUnion('action',[rowProcess.request,
 z.strictObject({action:z.literal('partition-stop')}),
 z.strictObject({action:z.literal('partition'),unique:z.string().max(40),sort:z.string().max(40),search:z.string().max(200).regex(/^[^\x00-\x1f]*$/),descending:z.boolean(),delimiter:z.enum([',',';','\t'])}),
 z.strictObject({action:z.literal('split-decisions'),confirmed:outcomeRows,failed:outcomeRows,unresolved:outcomeRows}),z.strictObject({action:z.literal('workflow-draft'),automatic:z.boolean().optional(),tabId:z.int().positive(),documentId:z.string().max(128),text:z.string().max(131072).optional()}),z.strictObject({action:z.literal('split-report'),id}),z.strictObject({action:z.literal('setup'),id,kind:z.enum(['venv','wheels','node'])}),z.strictObject({action:z.literal('data-draft'),tabId:z.int().positive(),documentId:z.string().max(128),data:z.string().max(12582912).optional()}),z.strictObject({action:z.literal('export-data'),format:z.enum(['csv','tsv','json','jsonl','txt','xlsx']),data:z.string().max(4194304)}),z.strictObject({action:z.literal('choose-data'),id,details:z.boolean().optional()}),z.strictObject({action:z.literal('runs')}),z.strictObject({action:z.literal('workbook'),bytes:z.instanceof(Uint8Array).refine(b=>b.byteLength<=2097152)}),
 z.strictObject({action:z.literal('state')}),z.strictObject({action:z.literal('open')}),z.strictObject({action:z.literal('profiles')}),z.strictObject({action:z.literal('recent'),index:z.number().int().min(0).max(9)}),z.strictObject({action:z.literal('close'),id}),
 z.strictObject({action:z.literal('trust'),id,value:z.boolean()}),z.strictObject({action:z.literal('dirty'),id,value:z.boolean()}),
 z.strictObject({action:z.literal('list'),id,path:rel,query:z.string().max(200).optional()}),z.strictObject({action:z.literal('search'),id,token:id,query:z.string().trim().min(1).max(200),includeDependencies:z.boolean(),content:z.boolean().optional()}),z.strictObject({action:z.literal('search-cancel'),id,token:id}),z.strictObject({action:z.literal('watch'),id,paths:z.array(rel).max(64)}),z.strictObject({action:z.literal('edit-copy'),id,path:rel,to:rel,offset:z.int().nonnegative(),revision:z.string().min(1).max(200),text:z.string().max(65536)}),z.strictObject({action:z.literal('preview'),id,path:rel,offset:z.int().nonnegative(),revision:z.string().max(200).optional()}),z.strictObject({action:z.literal('read'),id,path:rel}),z.strictObject({action:z.literal('create'),id,path:rel,kind:z.enum(['file','directory'])}),
 z.strictObject({action:z.literal('save'),id,path:rel,text,revision}),z.strictObject({action:z.literal('save-as'),id,path:rel,text}),z.strictObject({action:z.literal('move'),id,path:rel,to:rel}),z.strictObject({action:z.literal('delete'),id,path:rel}),
 z.strictObject({action:z.literal('reveal'),id,path:rel,kind:z.enum(['file','directory'])}),require('./schedule-draft.cjs').request,z.strictObject({action:z.literal('scheduled')}),z.strictObject({action:z.literal('unschedule'),job:id}),
 z.strictObject({action:z.literal('run'),at:z.int().positive().optional(),id,path:rel,lines:z.array(z.int().min(1).max(1048576)).max(64).optional(),data:z.union([rel.min(1),z.array(rel.min(1)).min(1).max(100).refine(items=>new Set(items).size===items.length&&Buffer.byteLength(JSON.stringify(items))<=16000)]).optional(),cwd:rel.optional(),interpreter:rel.optional(),active:z.boolean().optional(),timeout:z.number().int().min(100).max(10800000).optional(),args:z.array(z.string().max(1024).regex(/^[^\p{C}]*$/u)).max(32).optional(),profile:z.enum(['python','node'])})]).refine(a=>a.action!=='run'||!a.active||(a.timeout??0)<=7800000);
function registerLocal({runs,automation,current,ipcMain,win,layout,dialog,shell,html,profileDir,isClosing}){
 let busy=false,homeConsent=false;
 const windowForTerminal=()=>{const m=layout.snapshot().terminal;return m==='docked'?win:['floating','overlay'].includes(m)?layout.windows.get('terminal'):null;};
 const send=(w,channel)=>{if(w&&!w.isDestroyed()&&w.isVisible()&&!w.webContents.isDestroyed())try{w.webContents.send(channel);}catch{}};
 const terminal=require('./script-runner.cjs').createRunner(()=>send(windowForTerminal(),'zero:local-terminal-changed'));
 const schedule=require('./schedule.cjs').createSchedule({
  snapshot(a){
   project.requireTrust(a.id);
   const tab=current();
   if(tab.private||tab.retiring||project.state().dirty||isClosing())throw Error('Check the project and tab');
   return JSON.stringify([a.active?[tab.id,tab.refs.document,tab.contents.getURL()]:null,
    project.read(a.id,a.path).revision,inspectInterpreter(a.interpreter||profiles()[a.profile]).identity,
    project.absoluteDir(a.id,a.cwd||''),[].concat(a.data||[]).map(file=>project.attachment(a.id,file).revision)]);
  },
  launch:(a,signal,checkWindow)=>exclusive(()=>run(a,null,{signal,checkWindow,args:a.args||[],timeout:a.timeout,data:a.data}))
 });
 const project=createProject({profileDir,changed:()=>{send(win,'zero:project-changed');send(windowForTerminal(),'zero:local-terminal-changed');},invalidated:()=>{schedule.reset();void terminal.closeAll().catch(()=>console.error('Terminal cleanup after project root replacement was not confirmed'));}});
 function validLocal(e){try{return e.senderFrame===e.sender.mainFrame&&path.resolve(fileURLToPath(e.senderFrame.url))===path.resolve(html);}catch{return false;}}
 function checkTerminal(e,focus=false){const owner=windowForTerminal();if(isClosing()||!owner||owner.isDestroyed()||!owner.isVisible()||owner.isMinimized()||!isTrustedSender(owner.webContents,e)||!validLocal(e))throw Error('Visible local terminal owner required');if(focus&&!hasClipboardFocus(owner,e.sender))throw Error('Focused local terminal required');return owner;}
 let savedData,workflowDraft,autoDraft,partitionJob;
 function dataDraft(e,a){
  const target=current(),role=layout.role(e),view=layout.snapshot();
  if(isClosing()||target.private||target.retiring||target.settingsPage||target.id!==a.tabId||
     target.refs.document!==a.documentId||view.tool!=='datasets'||!validLocal(e)||
     !(view.workspace==='docked'?isTrustedSender(win.webContents,e):
       ['overlay','floating'].includes(view.workspace)&&role==='workspace'))throw Error('No active Data view');
  if(a.data===undefined)return savedData?.id===target.id&&savedData.doc===target.refs.document?savedData.data:null;
  savedData=null;
  if(Buffer.byteLength(a.data)>12*1024*1024)throw Error('Draft too large');
  if(a.data)savedData={id:target.id,doc:target.refs.document,data:a.data};
  return true;
 }
 function checkData(e){
  const role=layout.role(e),placement=layout.snapshot();
  if(isClosing()||!validLocal(e)||current().settingsPage||current().private||!['workflows','datasets'].includes(placement.tool))throw Error('Select Workflows or Data on a regular tab');
  if(role==='workspace'&&layout.visible(role)&&['overlay','floating'].includes(placement.workspace))return;
  checkMain(e);
  if(placement.workspace!=='docked')throw Error('Open Data or Workflows');
 }
 function checkMain(e,focus=false,workspace=false){if(isClosing()||!isTrustedSender(win.webContents,e)||!validLocal(e))throw Error('Trusted main project renderer required');if(workspace&&(layout.snapshot().workspace!=='docked'||layout.snapshot().tool!=='project'))throw Error('Open Project workspace first');if(focus&&!hasClipboardFocus(win,e.sender))throw Error('Focused project workspace required');}
 async function afterDialog(e,owner,workspace=false,terminalOwner=false){const parent=owner.embedded?win:owner;for(let i=0;i<20;i++){if(terminalOwner){if(checkTerminal(e,false)!==owner)throw Error('Terminal owner changed');}else checkMain(e,false,workspace);if(parent.isFocused())return;await new Promise(r=>setTimeout(r,50));}throw Error('Original native window did not regain focus');}
 async function exclusive(fn){if(busy)throw Error('Local workspace change pending');busy=true;try{return await fn();}finally{busy=false;}}
 async function confirm(title,message,detail,button,owner=win){const r=await dialog.showMessageBox(owner.embedded?win:owner,{type:'warning',title,message,detail,buttons:['Cancel',button],defaultId:0,cancelId:0,noLink:true});return r.response===1;}
 async function allowDiscard(){return !project.state().dirty||await confirm('Unsaved project files','Discard unsaved editor changes?','Unsaved buffers will be lost. Save files before switching or closing projects.','Discard changes');}
 function showTerminal(){if(layout.snapshot().terminal==='hidden')layout.apply({action:'mode',kind:'terminal',mode:'docked'});send(windowForTerminal(),'zero:local-terminal-changed');}
 ipcMain.handle('zero:local-terminal',async(e,input)=>{
  const a=terminalAction.parse(input);
  checkTerminal(e,a.action!=='state');
  if(a.action==='stop')await terminal.closeAll();
  if(a.action==='clear')terminal.clear();
  if(['resume','into','over','out'].includes(a.action))terminal.resume(a.action);
  return terminal.state();
 });
 async function run(a,e,opts={}){
  project.requireTrust(a.id);
  if(project.state().dirty)throw Error('Save project changes before running');
  const ext=path.extname(a.path).toLowerCase();
  if(!({python:['.py'],node:['.js','.mjs','.cjs']})[a.profile]?.includes(ext))throw Error('Choose Python or JavaScript');
  const relative=a.cwd||'',cwd=project.absoluteDir(a.id,relative);
  const identity=relative?project.inspect(a.id,relative).identity:null;
  const script=project.absoluteFile(a.id,a.path),before=project.read(a.id,a.path).revision;
  const exe=inspectInterpreter(a.interpreter||profiles()[a.profile]);
  const tab=current(),doc=tab.refs.document;
  if(tab.private)throw Error('Scripts unavailable in private tabs');
  const target=a.active?new URL(tab.contents.getURL()).origin:null;
  if(a.active&&(!automation.status().enabled||!/^https?:/.test(target)))throw Error('Open a regular web page and enable Automation Server first');
  if(opts.data&&opts.args?.some(arg=>arg==='--data'||arg.startsWith('--data=')))throw Error('Choose a dataset only once');
  const paths=[].concat(opts.data||[]);
  const files=paths.map(p=>project.attachment(a.id,p));
  const data=files.map(f=>f.path);
  if(Buffer.byteLength(JSON.stringify(data))>16000)throw Error('Input paths exceed 16,000 bytes. Select fewer files');
  if(new Set(data).size!==data.length)throw Error('Duplicate input file');
  const changed=()=>files.some((file,i)=>{
   const now=project.attachment(a.id,paths[i]);
   return file.path!==now.path||file.revision!==now.revision;
  });
  if(terminal.count())throw Error('Stop the current script first');
  const studio=()=>layout.snapshot().workspace==='docked'&&layout.snapshot().tool==='workflows';
  if(opts.payload&&!opts.inPlan&&!studio())throw Error('Dock Workflows to process records');
  opts.checkWindow?.();
  if(!await confirm('Run saved script?',a.active?'Run on '+target+'?':'Run local script?',
   (opts.lines?.length?'Debug at lines '+opts.lines.join(', ')+'\n':'')+'File: '+JSON.stringify(script)+'\nDirectory: '+JSON.stringify(cwd)+'\nInterpreter: '+JSON.stringify(exe.resolved)+
   (opts.payload?'\nProcess '+opts.records+' records via stdin. No SDK ticket. Limit 30 seconds.':opts.send?'\nReturn stdout and stderr to the requesting local program.\nArguments: '+JSON.stringify(opts.args)+'\nDataset: '+JSON.stringify(data)+'\nTime limit: '+opts.timeout+' ms':'\nDataset: '+JSON.stringify(data)+'\nArguments: '+JSON.stringify(opts.args||[])+'\nTime limit: '+(opts.timeout??300000)+' ms')+
   '\nThis code has your account’s file and network access.'+(a.active?' A one-use SDK pairing code for this document will be sent to this process. Review access in Automation Server. The session may last up to the displayed time limit.':''),'Run'))return opts.send?.(4,'DECLINED');
  if(e)await afterDialog(e,win,!opts.payload);
  if(opts.payload&&!opts.inPlan&&!studio())throw Error('Workflow workspace changed');
  project.requireTrust(a.id);
  if(opts.signal?.aborted||changed()||isClosing()||current()!==tab||tab.retiring||tab.refs.document!==doc||project.state().dirty||
     project.absoluteFile(a.id,a.path)!==script||project.read(a.id,a.path).revision!==before||
     project.absoluteDir(a.id,relative)!==cwd||(relative&&project.inspect(a.id,relative).identity!==identity)||
     inspectInterpreter(exe.path).identity!==exe.identity)throw Error('Script, project or target changed');
  if(a.active&&new URL(tab.contents.getURL()).origin!==target)throw Error('Target changed');
  opts.checkWindow?.();
  let ticket=a.active?automation.issue(opts.timeout??300000):null;
  const nextStage=async expectedPath=>{
   if(!ticket||current()!==tab||opts.signal?.aborted||isClosing())throw Error('Launch ended');
   const next=await automation.nextStage(ticket,scope=>confirm('Bowl next document',scope.batch?'Start a new reviewed session after the completed batch?':'Pair this script with a new document?',JSON.stringify(script)+'\nTab '+scope.tabId+' · '+scope.origin+' · '+scope.documentId+(expectedPath?'\nOnly on path '+expectedPath:'')+'\nReview the next client separately.','Continue'),expectedPath);
   ticket=next;
   return next;
  };
  const finish=runs?.begin(opts.payload?'processor':a.profile);
  const send=(code,...rest)=>{if(ticket)automation.finishLaunch?.(ticket);finish?.(code===0?'completed':code===124?'timeout':code===130?'cancelled':'failed');opts.send?.(code,...rest);};
  try{opts.checkWindow?.();terminal.start(exe.path,script,cwd,ticket,{...opts,nextStage,send,args:[...data.flatMap(p=>['--data',p]),...(opts.args||[])]});}
  catch(error){if(ticket)automation.finishLaunch?.(ticket);finish?.('failed');throw error;}
  if(!opts.payload)showTerminal();
  return true;
 }
 function external(script,opts={}){
  return exclusive(async()=>{
   const root=project.state().root;
   if(!root?.trusted||!path.isAbsolute(script)||/[\p{C}]/u.test(script))throw Error('Open and trust the script project in Bowl first');
   const relative=path.relative(root.path,script);
   if(relative.startsWith('../')||path.isAbsolute(relative))throw Error('Script outside trusted project');
   const profile=relative.toLowerCase().endsWith('.py')?'python':'node';
   const venv=path.join(root.path,'.venv/bin/python');
   const cwd=opts.cwd?path.relative(root.path,opts.cwd):'';
   const data=opts.data?[].concat(opts.data).map(p=>path.relative(root.path,p)):undefined;
   await run({id:root.id,path:relative,profile,active:true,cwd,interpreter:opts.interpreter||(profile==='python'&&fs.existsSync(venv)?venv:undefined)},null,{...opts,data});
  });
 }
 async function processRows(e,a,signal){
  if(e)checkMain(e,true);
  const root=project.state().root;
  if(!root?.trusted)throw Error('Open a trusted project');
  const profile=a.path.toLowerCase().endsWith('.py')?'python':'node';
  const venv=path.join(root.path,'.venv/bin/python');
  const tab=current(),doc=tab.refs.document;
  let finish;
  const result=new Promise(resolve=>{finish=resolve;});
  await exclusive(()=>run({id:root.id,path:a.path,profile,interpreter:profile==='python'&&fs.existsSync(venv)?venv:undefined},e,{
   signal,inPlan:!!signal,payload:JSON.stringify({version:1,rows:a.rows}),records:a.rows.length,timeout:30000,
   send:(code,status,stdout,stderr,meta)=>finish({code,stdout,truncated:meta?.truncated})
  }));
  const completed=await result;
  if(e)checkMain(e);
  if(signal?.aborted||completed.code!==0||completed.truncated||current()!==tab||tab.refs.document!==doc||tab.private||
     project.state().root?.id!==root.id||!project.state().root.trusted)throw Error('Processing interrupted');
  try{return rowProcess.decode(completed.stdout);}catch{throw Error('Invalid structured result');}
 }
 ipcMain.handle('zero:project',async(e,input)=>{const a=projectAction.parse(input);if(a.action==='scheduled'||a.action==='unschedule'){
  checkMain(e,a.action==='unschedule',true);
  if(current().private)throw Error('Unavailable on private tabs');
  return a.action==='scheduled'?schedule.list():schedule.cancel(a.job);
 }if(a.action==='data-draft')return dataDraft(e,a);if(a.action==='partition-stop'){
  checkData(e);
  if(partitionJob?.sender===e.sender)partitionJob.controller.abort();
  return true;
 }
 if(a.action==='partition')return exclusive(async()=>{
  checkData(e);
  const tab=current(),doc=tab.refs.document;
  const verify=()=>{checkData(e);if(current()!==tab||tab.refs.document!==doc||tab.retiring||layout.snapshot().tool!=='workflows')throw Error('Document changed');};
  verify();
  const input=await dialog.showOpenDialog(win,{title:'Prepare public records on disk',properties:['openFile'],filters:[{name:'Tables',extensions:['csv','tsv','txt','jsonl']}]});
  if(input.canceled)return false;
  verify();
  const dest=await dialog.showOpenDialog(win,{title:'Choose a private folder for the temporary index and new JSONL parts',properties:['openDirectory']});
  if(dest.canceled)return false;
  verify();
  const controller=new AbortController();
  partitionJob={controller,sender:e.sender};
  try{return await require('./large-records.cjs').partition(input.filePaths[0],dest.filePaths[0],a,verify,controller.signal);}
  finally{partitionJob=null;}
 });
 if(a.action==='workflow-draft'){
  checkData(e);
  const tab=current();
  if(layout.snapshot().tool!=='workflows'||tab.retiring||tab.id!==a.tabId||tab.refs.document!==a.documentId)throw Error('Draft target changed');
  if(a.automatic){
   if(a.text===undefined)return autoDraft?.tabId===tab.id&&autoDraft.doc===tab.refs.document?autoDraft.text:null;
   autoDraft=a.text?{tabId:tab.id,doc:tab.refs.document,text:a.text}:null;
   return true;
  }
  if(a.text==='')autoDraft=null;
  if(a.text===undefined)return workflowDraft?.tabId===tab.id&&workflowDraft.doc===tab.refs.document?workflowDraft.text:null;
  workflowDraft=a.text?{tabId:tab.id,doc:tab.refs.document,text:a.text}:null;
  return true;
 }
 if(a.action==='split-report'||a.action==='split-decisions')return exclusive(async()=>{
  checkData(e);const tab=current(),doc=tab.refs.document;
  const verify=()=>{checkData(e);if(current()!==tab||tab.refs.document!==doc||tab.retiring)throw Error('Document changed');};
  const run=a.action==='split-report'&&runs.list().find(r=>r.id===a.id&&r.batch&&r.state!=='running');
  if(a.action==='split-report'&&!run)throw Error('Choose a finished batch');
  const choice=await dialog.showOpenDialog(win,{title:'Create a new folder with separate outcome reports',properties:['openDirectory']});
  if(choice.canceled)return false;
  if(a.action==='split-decisions')return require('./reports.cjs').splitDecisions(a,choice.filePaths[0],verify);
  return require('./reports.cjs').splitReport(run,choice.filePaths[0],verify);
 });
 if(a.action==='runs'){if(layout.role(e)==='workspace')checkData(e);else checkMain(e);if(current().private)throw Error('Unavailable in private tabs');return runs.list();}if(a.action==='export-data')return exclusive(async()=>{
  checkData(e);const tab=current(),doc=tab.refs.document;
  const verify=()=>{checkData(e);if(tab.private||current()!==tab||tab.refs.document!==doc||Buffer.byteLength(a.data)>4194304)throw Error('Export unavailable');};
  verify();
  const choice=await dialog.showSaveDialog(win,{title:'Save prepared data to a new file',defaultPath:'prepared.'+a.format});
  if(choice.canceled)return false;
  verify();
  if(path.extname(choice.filePath)!=='.'+a.format)throw Error('Check file extension');
  const ensureNew=()=>{verify();if(fs.existsSync(choice.filePath))throw Error('Choose an unused destination');};
  await require('../safe-export.cjs').safeExport(choice.filePath,a.format==='xlsx'?await require('./workbook.cjs').decode(Buffer.from(a.data),true):a.data,ensureNew);
  return true;
 });
 if(a.action==='workbook'){
  checkData(e);const tab=current(),doc=tab.refs.document;
  const check=()=>{checkData(e);if(current()!==tab||tab.private||tab.refs.document!==doc)throw Error('Select Workflows on a regular tab');};
  check();const data=await require('./workbook.cjs').decode(a.bytes);check();return data;
 }if(a.action==='process')return processRows(e,a);const general=['state','trust','dirty','profiles'].includes(a.action);checkMain(e,!['state','list','read','dirty','search','search-cancel','profiles','watch'].includes(a.action),!general);if(a.action==='state')return project.state();if(a.action==='profiles'){return {available:process.platform==='linux',profiles:Object.keys(profiles()).filter(p=>['python','node'].includes(p))};}if(a.action==='dirty'){project.setDirty(a.id,a.value);return true;}if(busy)throw Error('Local workspace change pending');if(a.action==='open'||a.action==='recent'||a.action==='close')return exclusive(async()=>{if(a.action==='close'&&project.state().root?.id!==a.id)throw Error('Project changed');if(!await allowDiscard())return project.state();await afterDialog(e,win,true);let selected;if(a.action==='open'){const result=await dialog.showOpenDialog(win,{title:'Open or create a project folder',properties:['openDirectory','createDirectory']});if(result.canceled||result.filePaths.length!==1)return project.state();selected=result.filePaths[0];}else if(a.action==='recent'){selected=project.state().recents[a.index];if(!selected)throw Error('Recent project unavailable');}await afterDialog(e,win,true);schedule.reset();await terminal.closeAll();terminal.clear();await afterDialog(e,win,true);if(a.action==='close'){project.close();return project.state();}return project.open(selected);});
 if(a.action==='trust')return exclusive(async()=>{const r=project.assertRoot(a.id);if(a.value){if(!await confirm('Trust local project?','Allow local execution in this project?','Folder: '+r.path+'\nScripts can access the filesystem and network with your OS permissions. Workspace trust is consent, not sandboxing.','Trust project'))return project.state();await afterDialog(e,win);project.assertRoot(a.id);return project.trust(a.id,true);}schedule.reset();project.trust(a.id,false);await terminal.closeAll();terminal.clear();return project.state();});
 if(a.action==='setup')return exclusive(async()=>{
  const {plan}=require('./setup.cjs');
  const tab=current(),doc=tab.refs.document;
  if(tab.private||terminal.count())throw Error('Use a regular tab with no script running');
  const spec=plan(project,a.id,a.kind);
  const detail=[JSON.stringify(spec.cwd),JSON.stringify([spec.tool.path,...spec.args]),...Object.keys(spec.files),
    a.kind==='venv'?'Creates a new .venv folder.':'Downloads dependencies and writes files. Review the lock and trust the packages before proceeding.',
    'Runs with your local user permissions. Stop can leave a partial installation.'].join('\n');
  if(!await confirm('Set up project environment?',a.kind==='venv'?'Create Python environment?':'Install locked packages?',detail,'Proceed'))return false;
  await afterDialog(e,win,true);
  if(current()!==tab||tab.private||doc!==tab.refs.document||terminal.count()||JSON.stringify(plan(project,a.id,a.kind))!==JSON.stringify(spec))throw Error('Setup changed. Review again.');
  const [first,...args]=spec.args;
  terminal.start(spec.tool.path,first,spec.cwd,null,{args,timeout:300000,setup:true});
  showTerminal();return true;
 });
 if(a.action==='choose-data')return exclusive(async()=>{
  project.requireTrust(a.id);
  const root=project.state().root;
  const selected=await dialog.showOpenDialog(win,{title:'Choose project data',defaultPath:root.path,properties:['openFile','multiSelections']});
  await afterDialog(e,win,true);
  project.requireTrust(a.id);
  if(selected.canceled||!selected.filePaths.length)return null;
  if(selected.filePaths.length>100)throw Error('Choose up to 100 project files');
  if(Buffer.byteLength(JSON.stringify(selected.filePaths))>16000)throw Error('Input paths exceed 16,000 bytes. Select fewer files');
  const paths=selected.filePaths.map(file=>{
   const relative=path.relative(root.path,file);
   if(project.attachment(a.id,relative).path!==file)throw Error('Choose project files');
   return relative;
  });
  if(a.details)return paths.map(file=>({file,size:project.attachment(a.id,file).size}));
  return paths.length===1?paths[0]:paths;
 });
 if(['preview','edit-copy','schedule-draft'].includes(a.action)&&(current().private||current().settingsPage))throw Error('Use a regular tab for project data');
 switch(a.action){case 'list':return project.list(a.id,a.path,a.query);case 'search':return project.search(a.id,a.token,a.query,a.includeDependencies,a.content);case 'search-cancel':return project.cancelSearch(a.id,a.token);case 'watch':return project.watch(a.id,a.paths);case 'schedule-draft':return require('./schedule-draft.cjs').draft(project,a);case 'edit-copy':return project.editCopy(a.id,a.path,a.offset,a.revision,a.text,a.to);case 'preview':return project.preview(a.id,a.path,a.offset,a.revision);case 'read':return project.read(a.id,a.path);case 'create':return project.create(a.id,a.path,a.kind);case 'save':return project.save(a.id,a.path,a.text,a.revision);case 'save-as':return project.saveAs(a.id,a.path,a.text);case 'move':return project.move(a.id,a.path,a.to);case 'delete':return exclusive(async()=>{const expected=project.inspect(a.id,a.path);if(!await confirm('Delete project item?','Permanently delete '+a.path+'?','Only empty directories can be deleted. This operation cannot be undone here.','Delete'))return false;await afterDialog(e,win,true);return project.remove(a.id,a.path,expected);});case 'reveal':{const absolute=a.kind==='directory'?project.absoluteDir(a.id,a.path):project.absoluteFile(a.id,a.path);shell.showItemInFolder(absolute);return true;}case 'run':if(a.at)return schedule.add(a);return exclusive(()=>run(a,e,{lines:a.lines,args:a.args||[],timeout:a.timeout,data:a.data}));}
 });
 return {external,cancelSchedule:schedule.reset,stop:()=>{schedule.reset();return terminal.closeAll();},workflowStep:(file,rows,signal)=>processRows(null,rowProcess.request.parse({action:'process',path:file,rows}),signal),terminalCount:terminal.count,shutdown:async()=>{partitionJob?.controller.abort();schedule.reset();await terminal.closeAll();project.close();},hasDirty:()=>project.state().dirty,allowDiscard};
}
module.exports={registerLocal,terminalAction,projectAction};
