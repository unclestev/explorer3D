/* Your key (jjcodesnow 2026-12-28, his photo of a five-button fob: "have me have those keys"). 🔑 in the right-hand bar (or Y) pulls it up: unlock on top, a big round lock,
   remote start (press twice), the trunk (press twice), and the panic button (gray, like his picture of the real fob, 2026-12-29). Drawn after his picture in plain shapes: no maker's mark on it.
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
  unlock:'<svg viewBox="0 0 40 40"><rect x="9" y="19" width="22" height="15" rx="3" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M13.5 19v-6a6.5 6.5 0 0 1 12.6-2.2" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><circle cx="20" cy="26.5" r="1.9" fill="currentColor"/></svg>',
  lock:'<svg viewBox="0 0 40 40"><rect x="9" y="18" width="22" height="16" rx="3" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M13.5 18v-5a6.5 6.5 0 0 1 13 0v5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><circle cx="20" cy="26" r="1.9" fill="currentColor"/></svg>',
  start:'<svg viewBox="0 0 70 44"><path d="M47 14a15 15 0 1 0 3 11" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M47 14l2.5-7.5M47 14l-7.5-.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><text x="35" y="30" text-anchor="middle" font-size="15" font-weight="800" fill="currentColor" font-family="system-ui,Arial">2X</text></svg>',
  gate:'<svg viewBox="0 0 90 30"><circle cx="9" cy="15" r="1.6" fill="currentColor" opacity=".55"/><circle cx="81" cy="15" r="1.6" fill="currentColor" opacity=".55"/><text x="29" y="21" text-anchor="middle" font-size="15" font-weight="800" fill="currentColor" font-family="system-ui,Arial">2X</text><path d="M44 22v-7l5-6h15l5 6v7z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><path d="M49 9l-9-3M40 6l3 5M40 6l5-1" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="50" cy="23" r="2.2" fill="currentColor"/><circle cx="64" cy="23" r="2.2" fill="currentColor"/></svg>',
  panic:'<svg viewBox="0 0 90 28"><path d="M26 9a7 7 0 0 0 0 10M31 6a11 11 0 0 0 0 16M36 3a15 15 0 0 0 0 22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M45 10h6l9-6v20l-9-6h-6z" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round"/><circle cx="66" cy="14" r="1.8" fill="currentColor"/></svg>'};
const css=document.createElement('style'); css.textContent=`
#fob{display:none;position:absolute;right:calc(var(--sr) + var(--btn) + var(--gap)*2);bottom:calc(var(--sb) + 8px);z-index:28;font-size:clamp(9px,2.3vh,15px);width:12em;padding:1.1em .9em 2.1em;box-sizing:border-box;border-radius:3em 3em 1em 1em;
  background:linear-gradient(165deg,#25272c 0%,#101113 35%,#0a0a0b 100%);border:.16em solid #050506;box-shadow:0 .5em 1.6em rgba(0,0,0,.6),0 0 0 .1em #3c3e44 inset,0 .25em .6em rgba(255,255,255,.07) inset;touch-action:manipulation;user-select:none;-webkit-user-select:none}
#fob.on{display:block}
#fob .cap{position:absolute;left:.35em;right:.35em;bottom:.2em;height:.85em;border-radius:.2em .2em .9em .9em;background:linear-gradient(180deg,#d9dbdf,#8f9298 55%,#c5c7cb);box-shadow:0 .1em .2em rgba(0,0,0,.6)}
#fob button{display:flex;align-items:center;justify-content:center;border:.1em solid #050506;color:#0c0c0e;font:inherit;padding:0;margin:0 auto .5em;cursor:pointer;touch-action:manipulation;
  background:linear-gradient(180deg,#a9acb1,#85888d 50%,#686b70);box-shadow:0 .08em 0 #c9cbcf inset,0 .12em .25em rgba(0,0,0,.55)}
#fob button svg *{stroke-width:1.7}
#fob .s{background:radial-gradient(circle at 50% 70%,#9a9da2 0,#85888d 38%,#6c6f74 100%)}
#fob button:active,#fob button.hit{filter:brightness(1.25);transform:translateY(.08em)}
#fob button svg{display:block;width:100%;height:100%}
#fob .u{height:4.6em;width:94%;border-radius:2.6em 2.6em .3em .3em;clip-path:polygon(0 18%,6% 6%,16% 0,84% 0,94% 6%,100% 18%,100% 100%,0 100%);padding:.5em 1.4em 1.6em}
#fob .l{position:relative;z-index:2;width:6.4em;height:6.4em;border-radius:50%;margin:-.9em auto -1.9em;padding:1.35em;border:.62em solid #060607;background:linear-gradient(180deg,#85888d,#64676c);color:#0a0a0b;box-shadow:0 0 0 .1em #2b2d31,0 .1em 0 #a2a5aa inset}
#fob .s{height:5.4em;width:94%;border-radius:.5em;padding:1.9em 2.4em .3em;margin-bottom:.4em}
#fob .g{height:3.1em;width:94%;clip-path:polygon(2% 0,100% 0,98% 100%,0 100%);border-radius:.45em;padding:.35em .6em;margin-bottom:.45em}
#fob .p{height:2.5em;width:94%;clip-path:polygon(1% 0,100% 0,99% 100%,0 100%);border-radius:.45em;padding:.3em .6em;margin-bottom:0}
#fob .x{position:absolute;top:-1em;right:-1em;width:2.3em;height:2.3em;margin:0;border-radius:50%;background:rgba(0,0,0,.45);color:#cfd2d6;font-size:1.1em;box-shadow:none;border:0;display:flex;align-items:center;justify-content:center}
`;
function build(){ if(box) return box; document.head.appendChild(css); box=document.createElement('div'); box.id='fob'; box.setAttribute('role','group'); box.setAttribute('aria-label','Key fob');
  const mk=(c,t,n,h)=>{ const b=document.createElement('button'); b.type='button'; b.className=c; b.title=t; b.setAttribute('aria-label',t); b.innerHTML=h; b.addEventListener('click',e=>{ e.stopPropagation(); b.classList.add('hit'); setTimeout(()=>b.classList.remove('hit'),140); safe('key fob',()=>press(n)); }); box.appendChild(b); return b; };
  mk('u','Unlock','unlock',IC.unlock); mk('l','Lock','lock',IC.lock); mk('s','Remote start (press twice)','start',IC.start); mk('g','Trunk (press twice)','gate',IC.gate); mk('p','Panic','panic',IC.panic);
  const x=document.createElement('button'); x.type='button'; x.className='x'; x.textContent='\u2715'; x.title='Put the key away'; x.setAttribute('aria-label','Put the key away'); x.addEventListener('click',e=>{ e.stopPropagation(); close(); }); box.appendChild(x);
  const cap=document.createElement('div'); cap.className='cap'; box.appendChild(cap);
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
