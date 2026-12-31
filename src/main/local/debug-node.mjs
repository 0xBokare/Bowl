// Private inspector session in the launched Node process. No listener, evaluation or remote commands.
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { Session } from 'node:inspector/promises';
import { Socket } from 'node:net';
import { once } from 'node:events';
import { pathToFileURL } from 'node:url';
if(isMainThread&&process.env.BOWL_BREAKPOINTS){
  const lines=JSON.parse(process.env.BOWL_BREAKPOINTS);
  delete process.env.BOWL_BREAKPOINTS;
  const worker=new Worker(new URL(import.meta.url),{execArgv:[],workerData:{entry:pathToFileURL(process.argv[1]).href,lines}});
  await once(worker,'message');
  worker.unref();
}else if(!isMainThread&&workerData?.entry&&workerData?.lines){
  const {entry,lines}=workerData;
  const folder=new URL('.',entry).href;
  const session=new Session(),pipe=new Socket({fd:6});
  session.connectToMainThread();
  const urls=new Map();
  session.on('Debugger.scriptParsed',({params:{scriptId,url}})=>{
    if(url.startsWith(folder)&&!url.includes('/node_modules/'))urls.set(scriptId,url);
  });
  const commands={resume:'Debugger.resume',into:'Debugger.stepInto',out:'Debugger.stepOut',over:'Debugger.stepOver'};
  session.on('Debugger.paused',async({params})=>{
    try{
      const frame=params.callFrames[0],loc=frame.location,url=urls.get(loc.scriptId);
      if(!url){await session.post('Debugger.resume');return;}
      const types=[];
      const local=frame.scopeChain.find(s=>s.type==='local'||s.type==='module'||s.type==='script');
      if(local?.object.objectId){
        const {result}=await session.post('Runtime.getProperties',{objectId:local.object.objectId,ownProperties:true});
        for(const {name,value} of result){
          if(!/^[a-zA-Z_]\w{0,30}$/.test(name)||!value)continue;
          const kind=['boolean','string','number'].includes(value.type)?value.type:
            ['null','array'].includes(value.subtype)?value.subtype:'object';
          types.push(name+':'+kind);
          if(types.length===16)break;
        }
      }
      const reply=once(pipe,'data');
      pipe.write(JSON.stringify({line:loc.lineNumber+1,types,entry:url===entry})+'\n');
      const action=String((await reply)[0]).trim();
      if(!Object.hasOwn(commands,action))throw Error('Invalid debugger command');
      await session.post(commands[action]);
    }catch{process.kill(process.pid,'SIGTERM');}
  });
  await session.post('Debugger.enable');
  const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  await session.post('Debugger.setBlackboxPatterns',{patterns:['^(?!'+escape(folder)+')','/node_modules/']});
  for(const line of lines)await session.post('Debugger.setBreakpointByUrl',{url:entry,lineNumber:line-1});
  parentPort.postMessage('ready');
}
