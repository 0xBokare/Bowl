import {useMemo,useState} from 'react';
import type {CommandSpec,About} from '../../shared/contracts';
function group(name:string){const first=name.split(' ')[0];if(first==='page'||first==='frame'||first==='element'||first==='wait')return 'Page and elements';if(first==='extract'||first==='data'||first==='dataset'||first==='export')return 'Data';if(first==='workflow'||first==='record')return 'Workflows';if(first==='script')return 'Scripts';if(first==='network'||first==='security')return 'Network and security';if(['diagnostics','performance','memory','console','accessibility','permissions','privacy','storage','report'].includes(first))return 'Developer diagnostics';if(first==='extension')return 'Extensions';if(first==='help'||first==='version')return 'Application';return 'Browser and interaction';}
export function HelpPanel({about,navigate,commands,prefill,busy,privateTab}:{about?:About;navigate:(url:string)=>void;commands:CommandSpec[];prefill:(line:string)=>void;busy:boolean;privateTab:boolean}){
 const [query,setQuery]=useState('');const groups=useMemo(()=>{const q=query.trim().toLowerCase();const entries=new Map<string,CommandSpec[]>();for(const c of commands){if(q&&![c.name,c.description,c.example||'',...c.capabilities].some(x=>x.toLowerCase().includes(q)))continue;const g=group(c.name);entries.set(g,[...(entries.get(g)||[]),c]);}return [...entries.entries()].sort(([a],[b])=>a.localeCompare(b));},[commands,query]);
 return <section className="settings-workspace help-workspace"><div className="eyebrow">START HERE · VERSION {about?.version||'…'}</div><h1>Welcome to Bowl</h1><p>Use Project to open a folder you trust. Save a Python or JavaScript file before choosing Run File. Enable Automation Server for Run on active tab. Use Ctrl+` to toggle output.</p>
 <h2>System terminal</h2><p>With Bowl already open, run <code>bowl -a -s automation.py</code> or <code>bowl -a -s automation.js</code> from your project in Linux. Review the request in Bowl. Scripts run with your account permissions.</p>
 <h2>About Bowl</h2><p>Experimental version {about?.version} · MIT license · 0xBokare</p><p>Electron {about?.electron} · Chromium {about?.chromium}</p>
 <h2>Local exercise</h2><button disabled={busy||privateTab} onClick={()=>navigate('http://127.0.0.1:8765/')}>Open local demo</button>
 <ol className="help-steps"><li>Open Project and choose a trusted folder.</li><li>Save the script and select Run on active tab.</li><li>Review access and check Output.</li></ol>
 <h2>Browser operations reference</h2><p>These internal names describe operations used by Bowl. They are not Linux commands.</p>
 <input type="search" id="command-search" aria-label="Search operations" value={query} onChange={e=>setQuery(e.target.value)}/>
 {groups.map(([name,entries])=><section className="help-group" key={name}><h3>{name}</h3>{entries.map(c=><article key={c.name}><strong>{c.name}</strong> {c.description} <code>{c.capabilities.join(', ')}</code></article>)}</section>)}
 </section>;
}
