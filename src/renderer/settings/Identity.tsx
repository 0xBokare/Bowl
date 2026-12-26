import {useState} from 'react';
import profiles from '../../shared/identities.json';
import type {Settings,BrowserTab} from '../../shared/contracts';

export function Identity({current,settings,save}:{current?:BrowserTab['identity'];settings:Settings;save:(s:Settings)=>Promise<boolean>}) {
 const [draft,set]=useState(settings.identity);
 const [message,report]=useState('');
 const apply=async(identity:Settings['identity'])=>{
   if(identity.profile==='custom'&&(!identity.value||identity.value.trim()!==identity.value||/[^ -~]/.test(identity.value)||identity.value.length>512)){
     report('Enter 1–512 printable ASCII characters without surrounding spaces.');return;
   }
   const ok=await save({...settings,identity});
   if(ok)set(identity);
   report(ok?'Saved for new regular tabs.':'Unable to save identity.');
 };
 return <section className="identity-settings">
  <h2>Browser Identity</h2>
  <p>Changes apply to new regular tabs. Private tabs always use Chromium. Simulations change the User-Agent only. Site features and client hints still depend on Chromium.</p>
  <label>New tabs <select value={draft.profile} onChange={e=>{report('');set({profile:e.target.value as keyof typeof profiles});}}>
   {Object.entries(profiles).map(([id,name])=><option key={id} value={id}>{name}</option>)}
  </select></label>
  {draft.profile==='custom'&&<textarea rows={4} aria-label="Custom User-Agent" maxLength={512} value={draft.value||''} onChange={e=>set({...draft,value:e.target.value})}/>}
  <div className="workflow-actions"><button onClick={()=>void apply(draft)}>Apply</button><button onClick={()=>void apply({profile:'default'})}>Restore default</button></div>
  {current&&<><p>Active tab · {profiles[current.profile]}</p><code>{current.ua}</code>
   <button onClick={()=>void window.zero.copy(current.ua).then(()=>report('Copied.'),()=>report('Focus Bowl and try again.'))}>Copy effective User-Agent</button></>}
  <p role="status">{message}</p>
 </section>;
}
