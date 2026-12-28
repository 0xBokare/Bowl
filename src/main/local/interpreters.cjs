'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');

function executable(p){try{const r=fs.realpathSync(p);if(!fs.statSync(r).isFile())return null;fs.accessSync(p,fs.constants.X_OK);return p;}catch{return null;}}
// Explicit custom executable consent uses its lexical path (venv symlinks
// matter to Python) and rechecks the selected target identity before launch.
function inspectInterpreter(input){
 if(typeof input!=='string'||input.length>4096||!path.isAbsolute(input)||/[\x00-\x1f\x7f]/.test(input))throw Error('Interpreter must be an absolute executable path');
 const selected=path.resolve(input);let resolved,stat,entry;
 try{resolved=fs.realpathSync(selected);stat=fs.statSync(selected,{bigint:true});entry=fs.lstatSync(selected,{bigint:true});if(!stat.isFile())throw Error('not file');fs.accessSync(selected,fs.constants.X_OK);}catch{throw Error('Custom interpreter is unavailable or not executable');}
 const identity=[resolved,stat.dev,stat.ino,stat.size,stat.mtimeNs,stat.ctimeNs,entry.dev,entry.ino,entry.mtimeNs,entry.ctimeNs].map(String).join(':');
 return {path:selected,resolved,identity};
}
function profiles(){const candidates={python:'/usr/bin/python3',node:'/usr/bin/node'};const result={};for(const [key,p] of Object.entries(candidates)){let resolved=path.isAbsolute(p)?executable(p):null;if(!resolved&&['python','node'].includes(key))resolved=executable('/usr/local/bin/'+(key==='python'?'python3':key));if(resolved)result[key]=resolved;}return result;}
// Preserve host session variables, not AppImage/Chromium or loader injection state.
function hostEnvironment(source=process.env,account=os.userInfo()){
 const env={...source};
 const bundled=[source.APPDIR,process.versions.electron?path.dirname(process.execPath):null].filter(x=>typeof x==='string'&&path.isAbsolute(x)).map(x=>path.resolve(x));
 function insideBundle(value){if(!path.isAbsolute(value))return false;let resolved=path.resolve(value);try{resolved=fs.realpathSync(value);}catch{}return bundled.some(root=>resolved===root||resolved.startsWith(root+path.sep)||path.resolve(value)===root||path.resolve(value).startsWith(root+path.sep));}
 for(const k of Object.keys(env))if(/^(?:ELECTRON_|CHROME_|CHROMIUM_|APPIMAGE(?:$|_)|APPDIR$|ARGV0$|OWD$|LD_|DYLD_|NODE_OPTIONS$|NODE_PATH$|PYTHON(?:PATH|HOME|STARTUP|INSPECT)$|GCONV_PATH$|BASH_ENV$|ENV$|BASH_FUNC_|0XOWL_|ZERO_)/i.test(k))delete env[k];
 const paths=(source.PATH||'').split(path.delimiter).filter(x=>path.isAbsolute(x)&&!insideBundle(x));
 env.PATH=[...new Set([...paths,'/usr/local/sbin','/usr/local/bin','/usr/sbin','/usr/bin','/sbin','/bin'])].join(path.delimiter);
 env.HOME=account.homedir;env.USER=account.username;env.LOGNAME=account.username;env.SHELL=account.shell||'/bin/bash';env.TERM='xterm-256color';env.COLORTERM='truecolor';
 return env;
}
module.exports={profiles,hostEnvironment,inspectInterpreter};
