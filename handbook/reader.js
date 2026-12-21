const $ = id => document.getElementById(id)
let dark = matchMedia('(prefers-color-scheme:dark)').matches
try { dark = JSON.parse(localStorage.getItem('bowl-dark') ?? String(dark)) } catch {}
function paint() {
  document.documentElement.dataset.theme = dark ? 'dark':'light'
  $('theme').textContent = dark?'Light':'Dark'
}
paint()
$('theme').onclick=()=>{dark=!dark;paint();try{localStorage.setItem('bowl-dark',JSON.stringify(dark))}catch{}}
$('menu').onclick=()=>$('menu').setAttribute('aria-expanded',String($('topics').classList.toggle('open')))
const query=$('query'), hits=$('hits')
query.oninput=()=>{
  hits.replaceChildren()
  const q=query.value.trim().toLowerCase()
  if(!q)return
  for(const [name,url,body] of records){
    const pos=body.indexOf(q)
    if(pos<0)continue
    const a=document.createElement('a'), note=document.createElement('small')
    a.href=url;a.textContent=name
    note.textContent=body.slice(Math.max(0,pos-32),pos+72)
    a.append(note);hits.append(a)
  }
  if(!hits.children.length)hits.textContent='No match. Try a shorter term.'
}
document.addEventListener('keydown',e=>{
  if(e.key==='/'&&e.target!==query&&!e.ctrlKey&&!e.metaKey){e.preventDefault();query.focus()}
  if(e.key==='Escape'){query.value='';query.oninput()}
  if(e.target===query&&e.key==='Enter')hits.querySelector('a')?.click()
})
const samples=[]
for(const pre of document.querySelectorAll('pre')){
 const block=pre.closest('div.sourceCode')||pre
 const btn=document.createElement('button');btn.textContent='Copy code'
 btn.onclick=async()=>{try{await navigator.clipboard.writeText(pre.innerText);btn.textContent='Copied'}catch{getSelection().selectAllChildren(pre);btn.textContent='Press Ctrl+C'}}
 block.before(btn)
 const lang=['python','javascript','typescript'].find(k=>pre.classList.contains(k))
 if(lang&&location.pathname.endsWith('sdk-connect.html'))samples.push({lang,btn,block})
}
if(samples.length>1){
 const bar=document.createElement('div')
 bar.setAttribute('role','group');bar.setAttribute('aria-label','Example language')
 samples[0].btn.before(bar)
 for(const sample of samples){
   const tab=document.createElement('button');tab.textContent=sample.lang;bar.append(tab)
   tab.onclick=()=>samples.forEach(({block,btn},i)=>{block.hidden=btn.hidden=block!==sample.block;bar.children[i].setAttribute('aria-pressed',String(!block.hidden))})
 }
 bar.firstChild.click()
}
