/* Your key (jjcodesnow 2026-12-28, his photo of a five-button fob: "have me have those keys"). 🔑 in the right-hand bar (or Y) pulls it up: unlock on top, a big round lock,
   remote start (press twice), the trunk (press twice), and a red panic button. Drawn after his picture in plain shapes: no maker's mark on it.
   It works on the Fords and Lincolns that open (js/enh/threerow.js): lock and unlock and the trunk when you stand within 60 m of the parked car; remote start and
   panic from anywhere you can reach it (the engine key works from inside too). Nothing here happens by itself: every action is a press.
   window.KEYFOB = { open(), close(), toggle(), press(name) } */
(()=>{
'use strict';
const {safe,onReady,onTick}=YD;
const RANGE=60, DOUBLE=1600;
let box=null, hint={}, btn=null, panicT=0, hazWas=false;
const here=()=>!!window.THREEROW&&THREEROW.here();
const onFoot=()=>typeof mode==='string'&&mode==='walk';
/* metres to the parked car, 0 when you are in it, null when there is none */
function reach(){ if(typeof mode==='string'&&mode==='car') return 0; if(!onFoot()||!window.WALK||!WALK.parkedAt) return null; const P=WALK.parkedAt; if(P.mode!=='car') return null; return Math.hypot((S.lng-P.lng)*111320*Math.cos(S.lat*Math.PI/180),(S.lat-P.lat)*111320); }
function near(){ const d=reach(); if(d==null){ toast('Your car is not here to reach',1600); return false; } if(d>RANGE){ toast('Too far from the car: get within '+RANGE+' m',1800); return false; } return true; }
/* the second press of a two-press key must come soon after the first */
function twice(k,say){ const now=performance.now(); if(hint[k]&&now-hint[k]<DOUBLE){ hint[k]=0; return true; } hint[k]=now; toast(say,1500); return false; }
function press(name){ if(!here()){ toast('This key is for the Fords and Lincolns',1600); return false; }
  const T=window.THREEROW;
  if(name==='unlock'||name==='lock'){ if(!near()) return false; if(typeof mode==='string'&&mode==='car'){ toast('Get out of the car first',1600); return false; } name==='lock'?T.lock():T.unlock(); return true; }
  if(name==='start'){ if(!twice('start','Press again to start or stop the engine')) return false; const g=window.IGN; if(!g) return false; if(near()){ const on=g.state==='on'||g.state==='crank'; if(on&&Math.abs(S.v||0)>2) { toast('Slow down first',1500); return false; } g.button(); toast(on?'Engine off':'Starting',1400); return true; } return false; }
  if(name==='gate'){ if(!twice('gate','Press again to open or close the trunk')) return false; if(!near()) return false; if(typeof mode==='string'&&mode==='car'&&Math.abs(S.v||0)>.3){ toast('Stop the car first',1500); return false; } T.flip('trunk'); return true; }
  if(name==='panic') return panic();
  return false; }
/* panic: the horn and the lights for a few seconds; a second press stops it */
function panic(){ if(!near()) return false; const SG=window.SIG, PH=window.PHONE; if(panicT){ stopPanic(); return true; } let k=0;
  const tgl=()=>{ if(!panicT) return; if(SG&&SG.hazard) SG.hazard(); k++; if(k>=8) stopPanic(); else panicT=setTimeout(tgl,380); };
  hazWas=!!(SG&&SG.haz); if(PH) PH.horn=true; panicT=setTimeout(tgl,0); toast('Panic: press again to stop',1500); return true; }
function stopPanic(){ clearTimeout(panicT); panicT=0; if(window.PHONE) PHONE.horn=false; const SG=window.SIG; if(SG&&SG.haz&&!hazWas) SG.hazard(); }

/* ---------- the fob ---------- */
const IC={
  unlock:'<svg viewBox="0 0 40 40"><rect x="9" y="18" width="22" height="16" rx="2.5" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M14 18v-5a6 6 0 0 1 11.5-2.4" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><circle cx="20" cy="26" r="2" fill="currentColor"/></svg>',
  lock:'<svg viewBox="0 0 40 40"><rect x="9" y="18" width="22" height="16" rx="2.5" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M14 18v-5a6 6 0 0 1 12 0v5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><circle cx="20" cy="26" r="2" fill="currentColor"/></svg>',
  start:'<svg viewBox="0 0 70 40"><path d="M6 31a12 12 0 0 1 0-22M13 27a7 7 0 0 1 0-14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M64 31a12 12 0 0 0 0-22M57 27a7 7 0 0 0 0-14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="35" cy="20" r="13" fill="none" stroke="currentColor" stroke-width="2.4"/><text x="35" y="26" text-anchor="middle" font-size="16" font-weight="800" fill="currentColor" font-family="system-ui,Arial">2x</text></svg>',
  gate:'<svg viewBox="0 0 70 40"><text x="12" y="27" text-anchor="middle" font-size="16" font-weight="800" fill="currentColor" font-family="system-ui,Arial">2x</text><path d="M26 30v-8l6-8h20l6 8v8z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"/><path d="M32 14l-10-4" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><circle cx="34" cy="31" r="2.6" fill="currentColor"/><circle cx="52" cy="31" r="2.6" fill="currentColor"/></svg>',
  panic:'<svg viewBox="0 0 70 40"><path d="M6 14a14 14 0 0 0 0 12M13 10a20 20 0 0 0 0 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M30 14h7l10-7v26l-10-7h-7z" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round"/></svg>'};
const css=document.createElement('style'); css.textContent=`
#fob{display:none;position:absolute;right:calc(var(--sr) + var(--btn) + var(--gap)*2);bottom:calc(var(--sb) + 8px);z-index:28;font-size:clamp(9px,2.3vh,15px);width:11em;padding:1.1em .9em 1.2em;box-sizing:border-box;border-radius:5.5em 5.5em 1.3em 1.3em;
  background:linear-gradient(160deg,#3a3c40,#1c1d20 60%,#26282b);border:.18em solid #0a0a0b;box-shadow:0 .5em 1.6em rgba(0,0,0,.55),0 0 0 .12em #6d7076 inset;touch-action:manipulation;user-select:none;-webkit-user-select:none}
#fob.on{display:block}
#fob button{display:flex;align-items:center;justify-content:center;width:100%;border:.12em solid #0d0d0e;color:#1b1c1f;font:inherit;padding:0;margin:0 0 .55em;cursor:pointer;touch-action:manipulation;
  background:linear-gradient(180deg,#a8abb0,#82858b);box-shadow:0 .12em 0 #cfd2d6 inset,0 .15em .3em rgba(0,0,0,.5)}
#fob button:active,#fob button.hit{filter:brightness(1.3);transform:translateY(.08em)}
#fob button svg{display:block;width:100%;height:100%}
#fob .u{height:3.2em;border-radius:3em 3em .5em .5em;width:60%;margin-left:auto;margin-right:auto;padding:.3em}
#fob .l{width:5.9em;height:5.9em;border-radius:50%;margin:.15em auto .7em;padding:1.1em;border:.5em solid #0e0e10;box-shadow:0 0 0 .14em #7d8086,0 .12em 0 #cfd2d6 inset}
#fob .s,#fob .g,#fob .p{height:3.1em;border-radius:.5em;padding:.3em .8em}
#fob .p{margin-bottom:0;color:#d42a22}
#fob .x{position:absolute;top:.5em;right:.2em;width:2.3em;height:2.3em;margin:0;border-radius:50%;background:rgba(0,0,0,.35);color:#cfd2d6;font-size:1.1em;box-shadow:none;border:0;display:flex;align-items:center;justify-content:center}
#fob .s{margin-top:.2em}
`;
function build(){ if(box) return box; document.head.appendChild(css); box=document.createElement('div'); box.id='fob'; box.setAttribute('role','group'); box.setAttribute('aria-label','Key fob');
  const mk=(c,t,n,h)=>{ const b=document.createElement('button'); b.type='button'; b.className=c; b.title=t; b.setAttribute('aria-label',t); b.innerHTML=h; b.addEventListener('click',e=>{ e.stopPropagation(); b.classList.add('hit'); setTimeout(()=>b.classList.remove('hit'),140); safe('key fob',()=>press(n)); }); box.appendChild(b); return b; };
  mk('u','Unlock','unlock',IC.unlock); mk('l','Lock','lock',IC.lock); mk('s','Remote start (press twice)','start',IC.start); mk('g','Trunk (press twice)','gate',IC.gate); mk('p','Panic','panic',IC.panic);
  const x=document.createElement('button'); x.type='button'; x.className='x'; x.textContent='\u2715'; x.title='Put the key away'; x.setAttribute('aria-label','Put the key away'); x.addEventListener('click',e=>{ e.stopPropagation(); close(); }); box.appendChild(x);
  for(const ev of ['pointerdown','touchstart','mousedown']) box.addEventListener(ev,e=>e.stopPropagation(),{passive:true});
  const z=document.getElementById('zoom'), host=(z&&z.parentNode)||document.body; host.appendChild(box); return box; }
function open(){ if(!here()){ toast('This key is for the Fords and Lincolns',1600); return; } build().classList.add('on'); if(btn) btn.classList.add('on'); }
function close(){ if(box) box.classList.remove('on'); if(btn) btn.classList.remove('on'); }
const toggle=()=>{ box&&box.classList.contains('on')?close():open(); };
/* the 🔑 shows only in a car that has a key like this; the fob goes away with it */
function sync(){ if(!btn) return; const h=here(); btn.style.display=h?'':'none'; if(!h&&box&&box.classList.contains('on')) close(); }
onReady(()=>{ btn=document.getElementById('fobBtn'); if(btn) btn.onclick=()=>{ toggle(); btn.blur(); }; sync(); onTick(400,()=>safe('key fob',sync)); });
window.KEYFOB={open,close,toggle,press,get isOpen(){ return !!box&&box.classList.contains('on'); }};
})();
