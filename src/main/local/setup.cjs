'use strict';
const fs=require('node:fs'),path=require('node:path');
const {inspectInterpreter}=require('./interpreters.cjs');
function absent(file){
 try{fs.lstatSync(file);}catch(error){if(error.code==='ENOENT')return;throw error;}
 throw Error('Already exists. Existing environments are never overwritten.');
}
function plan(project,id,kind){
 project.requireTrust(id);
 if(project.state().dirty)throw Error('Save project changes before setup');
 const cwd=project.absoluteDir(id,''),files={};
 function source(name){
  const file=project.read(id,name);
  files[name]=file.revision;
  return file.text;
 }
 function fixed(executable,args){
  return {cwd,files,tool:inspectInterpreter(executable),args};
 }
 if(kind==='venv'){
  absent(path.join(cwd,'.venv'));
  return fixed('/usr/bin/python3',['-I','-m','venv','.venv']);
 }
 if(kind==='wheels'){
  const bin=project.absoluteDir(id,'.venv/bin');
  const cfg=source('.venv/pyvenv.cfg');
  if(!/^include-system-site-packages\s*=\s*false\s*$/mi.test(cfg))throw Error('Use an isolated Python environment');
  const specs=source('requirements.lock').split(/\r?\n/).map(s=>s.trim()).filter(s=>s&&!s.startsWith('#'));
  if(!specs.length||specs.length>200||specs.some(s=>!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,90}==[A-Za-z0-9][A-Za-z0-9_.+-]{0,59} --hash=sha256:[a-fA-F0-9]{64}$/.test(s)))
   throw Error('Use one package==version --hash=sha256:... per line in requirements.lock');
  return fixed(path.join(bin,'python'),['-I','-m','pip','--require-virtualenv','--isolated','--disable-pip-version-check','install','--only-binary=:all:','--require-hashes','--no-deps','--no-input','-r','requirements.lock']);
 }
 if(kind!=='node')throw Error('Unknown environment action');
 for(const item of ['node_modules','.npmrc','npm-shrinkwrap.json'])absent(path.join(cwd,item));
 const pkg=JSON.parse(source('package.json')),lock=JSON.parse(source('package-lock.json'));
 if(pkg.workspaces||lock.lockfileVersion!==3||!lock.packages||!Object.hasOwn(lock.packages,''))throw Error('Use a standalone npm v3 lock');
 for(const [key,entry] of Object.entries(lock.packages)){
  if(!key)continue;
  if(!key.startsWith('node_modules/')||key.includes('..')||entry.link||!/^https:\/\/registry\.npmjs\.org\/[a-zA-Z0-9@._/+%-]+\.tgz$/.test(entry.resolved)||!/^sha512-[a-zA-Z0-9+/]+={0,2}$/.test(entry.integrity))
   throw Error('Use integrity-pinned npm registry packages without links');
 }
 return fixed('/usr/bin/npm',['ci','--ignore-scripts','--no-audit','--no-fund','--no-progress','--workspaces=false']);
}
module.exports={plan};
