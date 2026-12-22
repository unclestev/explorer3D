/* ⚙️ Comfort and saved data (owner 2026-12-21, "start phase 3": accessibility options).
   - Reduced motion: Auto follows the device's own setting; On: no screen shake, no bumping or swaying head, no lightning flash (thunder still
     sounds), panels don't slide or fade. Other modules read window.CALM (game.js updateFx, feel.js, cockpit.js, atmos.js).
   - Text size: the driving card, messages, route banner and panels at 100, 115 or 130 %.
   - High contrast: solid black panels, white text.
   - Screen readers: messages are announced, and every switch says whether it is on.
   - Search box at the top of ⚙️: every setting whose words match, from all tabs.
   - Saved data: Back up downloads everything the game keeps in this browser (settings, progress, records, favourites, places) as one file;
     Restore puts such a file back, here or on another device. Left out: map lookups (STORE.isCache) and the YouTube key (a password). */
(()=>{
'use strict';
const $=id=>document.getElementById(id), get=(k,d)=>{ try{ const v=localStorage.getItem(k); return v===null?d:v; }catch(e){ return d; } }, put=(k,v)=>{ try{ localStorage.setItem(k,v); }catch(e){} };
const mq=window.matchMedia?matchMedia('(prefers-reduced-motion: reduce)'):null, one=(v,l,d)=>l.includes(v)?v:d;
let motion=one(get('ydCalm','auto'),['auto','on','off'],'auto'), size=one(get('ydText','100'),['100','115','130'],'100'), solid=get('ydContrast','0')==='1';
const pickers=[];
function picker(id,key,cur,set){ const p=$(id); if(!p) return; const paint=()=>{ for(const b of p.children){ const on=b.dataset[key]===cur(); b.classList.toggle('on',on); b.setAttribute('aria-pressed',on?'true':'false'); } };
  p.addEventListener('click',e=>{ e.stopPropagation(); const b=e.target.closest('button'); if(b&&b.dataset[key]){ set(b.dataset[key]); apply(); } }); pickers.push(paint); }
function apply(){ window.CALM=motion==='on'||motion==='auto'&&!!(mq&&mq.matches); const R=document.documentElement;
  document.body.classList.toggle('calm',window.CALM); document.body.classList.toggle('solid',solid); R.style.setProperty('--tz',String(+size/100)); document.body.classList.toggle('bigtext',size!=='100');
  const st=$('calmStat'); if(st) st.textContent=(motion==='auto'?'Auto follows this device, now '+(window.CALM?'on':'off'):window.CALM?'On':'Off')+' · no shaking, bumps or lightning flashes'; const c=$('contrastBtn'); if(c) c.classList.toggle('on',solid);
  for(const f of pickers) f(); }
picker('calmPick','m',()=>motion,v=>{ motion=v; put('ydCalm',v); }); picker('textPick','z',()=>size,v=>{ size=v; put('ydText',v); });
if($('contrastBtn')) $('contrastBtn').addEventListener('click',e=>{ e.stopPropagation(); solid=!solid; put('ydContrast',solid?'1':'0'); apply(); });
if(mq&&mq.addEventListener) mq.addEventListener('change',apply); apply();
/* screen readers */
{ const t=$('toast'); if(t){ t.setAttribute('role','status'); t.setAttribute('aria-live','polite'); }
  const say=b=>{ const v=b.classList.contains('on')?'true':'false'; if(b.getAttribute('aria-checked')!==v) b.setAttribute('aria-checked',v); }, mo=new MutationObserver(l=>{ for(const m of l) say(m.target); });
  for(const b of document.querySelectorAll('#settings .switch')){ b.setAttribute('role','switch'); say(b); mo.observe(b,{attributes:true,attributeFilter:['class']}); } }
/* search */
const panel=$('settings'), q=$('setFind');
function find(){ const w=q.value.trim().toLowerCase().split(/\s+/).filter(Boolean); panel.classList.toggle('srch',w.length>0); let n=0;
  for(const g of panel.querySelectorAll('.setGrp')){ let hit=0; for(const r of g.querySelectorAll('.setRow')){ const t=(r.textContent+' '+g.dataset.tab).toLowerCase(), ok=!w.length||w.every(x=>t.includes(x)); r.classList.toggle('nohit',!ok); if(ok&&r.style.display!=='none') hit++; } g.classList.toggle('nohit',!hit); n+=hit; }
  const no=$('setNone'); if(no) no.style.display=w.length&&!n?'':'none'; }
if(q){ q.addEventListener('input',find); for(const t of ['keydown','keyup','keypress']) q.addEventListener(t,e=>{ e.stopPropagation(); if(t==='keydown'&&e.key==='Escape'){ q.value=''; find(); q.blur(); } });
  for(const id of ['gear','setX']) if($(id)) $(id).addEventListener('click',()=>{ if(q.value){ q.value=''; find(); } }); }
/* saved data */
const SKIP=new Set(['ydTubeKey','ydTp','ydStartOnce']), mine=k=>/^yd[A-Z0-9]/.test(k)&&!SKIP.has(k)&&!(window.STORE&&STORE.isCache(k));
function dump(){ const data={}; for(const k of Object.keys(localStorage)) if(mine(k)) data[k]=localStorage.getItem(k); return {game:'Yorkville Driver',backup:1,made:new Date().toISOString(),data}; }
function check(o){ if(!o||o.game!=='Yorkville Driver'||o.backup!==1||!o.data||typeof o.data!=='object') return null; const out={}; for(const k of Object.keys(o.data)) if(mine(k)&&typeof o.data[k]==='string') out[k]=o.data[k]; return Object.keys(out).length?out:null; }
/* all or nothing: if it doesn't fit, what was here goes back */
function restore(data){ const old=dump().data; const put=d=>{ for(const k of Object.keys(localStorage)) if(mine(k)) localStorage.removeItem(k); for(const k in d) localStorage.setItem(k,d[k]); };
  try{ put(data); return true; }catch(e){ try{ put(old); }catch(e2){} return false; } }
if($('bakSave')) $('bakSave').addEventListener('click',e=>{ e.stopPropagation(); const d=dump(), a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([JSON.stringify(d,null,1)],{type:'application/json'}));
  a.download='yorkville-driver-backup-'+d.made.slice(0,10)+'.json'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(a.href),20000); toast('💾 Backup saved to your downloads'); });
const inp=$('bakFile'); if($('bakLoad')&&inp){ $('bakLoad').addEventListener('click',e=>{ e.stopPropagation(); inp.value=''; inp.click(); }); inp.addEventListener('click',e=>e.stopPropagation());
  inp.addEventListener('change',async()=>{ const f=inp.files&&inp.files[0]; if(!f) return; let o=null; try{ if(f.size<2e7) o=JSON.parse(await f.text()); }catch(e){} const d=check(o);
    if(!d){ toast('⚠️ That isn\u2019t a Yorkville Driver backup',4000); return; }
    if(!confirm('Restore this backup'+(typeof o.made==='string'?' from '+o.made.slice(0,10).replace(/[^\d-]/g,''):'')+'?\n\nIt replaces the settings, progress and records saved in this browser, then reloads the game.')) return;
    if(window.SAVEPOS) SAVEPOS.stop(); if(!restore(d)){ toast('⚠️ It didn\u2019t fit in this browser\u2019s storage, so nothing was changed',5000); return; }
    Storage.prototype.setItem=Storage.prototype.removeItem=function(){}; location.reload(); }); }   /* nothing on its way out writes over it */
window.COMFORT={dump,check,restore,find,apply};
})();
