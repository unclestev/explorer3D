/* The school bell (owner 2026-12-19, his screen recording of a wall bell: "when I set a time for the bell make it sound like this and make
   it go all over the school and make it go through the gym speaker").
   ⚙️ Places → School bell: switch it On and add times of day (the game's clock: real time unless ?hour= fixes it). When the clock reaches
   one, the bell rings for 5 s. You hear it where you are:
   - in a school room or hall: out of the flat ceiling speakers (walk.js ceilSpk), the four nearest ones, each a 3D-placed source that comes
     from its own spot, arrives a moment later the further it is, and loses a little top end; a short hard-hall echo is added;
   - in a school gym: out of the gym's hung cabinets and floor subs (the same graph as the music, js/enh/gymaudio.js);
   - outside, near a school: faintly and muffled through the walls (fades out over ~70 m from the building).
   The sound is measured from his recording and rebuilt in code (nothing from the clip is stored): a plain 800.1 Hz tone with a sharp
   start, a soft 2nd harmonic (-24 dB) and 5th (-31 dB), easing about 3 dB over the first second, and a sharp stop. The clip showed only
   1.2 s of ring, so the 5 s length is my choice. "Ring now" tests it. window.SCHOOLBELL = {ring, buf, buildHall, nearest} */
(()=>{ try{
const AC=window.AudioContext||window.webkitAudioContext; if(!AC) return;
const KEY='ydBell', LEN=5, B={on:false,times:[]};
try{ const j=JSON.parse(localStorage.getItem(KEY)||'null'); if(j){ B.on=!!j.on; B.times=Array.isArray(j.times)?j.times.filter(t=>/^\d\d:\d\d$/.test(t)).slice(0,12):[]; } }catch(e){}
const save=()=>{ try{ localStorage.setItem(KEY,JSON.stringify({on:B.on,times:B.times})); }catch(e){} };
const say=(t,ms)=>{ try{ if(typeof toast==='function') toast(t,ms||3000); }catch(_){} };
const A={ctx:null,bus:null,R:null,gym:{},hall:null,out:null,last:{}};

/* the bell itself */
function buf(ctx,len){ const sr=ctx.sampleRate, n=Math.floor(sr*len), b=ctx.createBuffer(1,n,sr), d=b.getChannelData(0), F=800.1, H=[[1,1],[2,.06],[3,.007],[5,.028]];
  for(let i=0;i<n;i++){ const t=i/sr; let v=0; for(const [h,a] of H) v+=a*Math.sin(2*Math.PI*F*h*t);
    d[i]=.45*v*(1-.3*Math.min(1,t/.9))*Math.min(1,t/.003)*Math.min(1,(len-t)/.025); }
  return b; }
const mk=(ctx,t,f,q,g)=>{ const b=ctx.createBiquadFilter(); b.type=t; b.frequency.value=f; if(q!=null) b.Q.value=q; if(g!=null) b.gain.value=g; return b; };
/* the ceiling speakers' graph: `inp` carries the bell; four voices, moved to the four nearest speakers by aim() */
function buildHall(ctx,inp){ const o={v:[]}; o.master=ctx.createGain(); o.master.gain.value=0; const comp=ctx.createDynamicsCompressor(); comp.threshold.value=-16; comp.ratio.value=4; o.master.connect(comp); comp.connect(ctx.destination);
  const band=mk(ctx,'highpass',260,.7), top=mk(ctx,'lowpass',7000,.7); inp.connect(band); band.connect(top);        /* a ceiling cone: no deep lows, no top octave */
  const rev=ctx.createConvolver(), send=ctx.createGain(), wet=ctx.createGain(); send.gain.value=.5; wet.gain.value=.6; rev.buffer=window.GYMAUDIO&&GYMAUDIO.impulse?GYMAUDIO.impulse(ctx,1.6,.9):null;
  if(rev.buffer){ top.connect(send); send.connect(rev); rev.connect(wet); wet.connect(o.master); }
  for(let i=0;i<4;i++){ const p=ctx.createPanner(), g=ctx.createGain(), dl=ctx.createDelay(.5), lp=mk(ctx,'lowpass',12000,.5);
    p.panningModel='HRTF'; p.distanceModel='inverse'; p.refDistance=2.5; p.rolloffFactor=1; p.maxDistance=300; p.coneInnerAngle=140; p.coneOuterAngle=300; p.coneOuterGain=.55;
    if(p.orientationX){ p.orientationX.value=0; p.orientationY.value=-1; p.orientationZ.value=0; } else p.setOrientation(0,-1,0);
    g.gain.value=.62; top.connect(dl); dl.connect(lp); lp.connect(g); g.connect(p); p.connect(o.master); o.v.push({p,dl,lp,g}); }
  return o; }
/* the four speakers nearest a spot (room metres, three.js axes), with how far each is */
function nearest(spk,x,y){ const L=[x,1.65,-y]; return spk.map(s=>({s,d:Math.hypot(s.x-L[0],s.y-L[1],s.z-L[2])})).sort((a,b)=>a.d-b.d).slice(0,4); }
function aim(ctx,o,spk,x,y){ const now=ctx.currentTime, N=nearest(spk,x,y);
  o.v.forEach((v,i)=>{ const q=N[i]; if(!q){ v.g.gain.setTargetAtTime(0,now,.05); return; } const s=q.s;
    if(v.p.positionX){ v.p.positionX.setTargetAtTime(s.x,now,.05); v.p.positionY.setTargetAtTime(s.y,now,.05); v.p.positionZ.setTargetAtTime(s.z,now,.05); } else v.p.setPosition(s.x,s.y,s.z);
    v.g.gain.setTargetAtTime(.62,now,.05); v.dl.delayTime.setTargetAtTime(Math.min(.45,q.d/343),now,.1); v.lp.frequency.setTargetAtTime(Math.max(3000,12000/(1+q.d*.08)),now,.1); }); }

/* a school nearby, from outside: metres to the nearest school building (0 inside it) */
const inP=(p,x,y)=>{ let c=false; for(let i=0,j=p.length-1;i<p.length;j=i++){ const a=p[i],b=p[j]; if(((a[1]>y)!==(b[1]>y))&&(x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])) c=!c; } return c; };
function schoolDist(){ let best=1e9; const L=window.SCHOOLS_IN&&SCHOOLS_IN.list?SCHOOLS_IN.list():[];
  for(const r of L){ if(!r.p||!r.kx) continue; const x=(S.lng-r.cx)*r.kx, y=(S.lat-r.cy)*r.ky; if(inP(r.p,x,y)) return 0;
    for(let i=0;i<r.p.length;i++){ const a=r.p[i], b=r.p[(i+1)%r.p.length], dx=b[0]-a[0], dy=b[1]-a[1], l2=dx*dx+dy*dy||1e-9, t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/l2)); best=Math.min(best,Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy)); } }
  return best; }

function ensure(){ if(A.ctx) return true;
  try{ A.ctx=new AC(); A.bus=A.ctx.createGain(); A.bus.gain.value=.9; return true; }catch(e){ console.warn('school bell',e); return false; } }
function ring(test){ try{ if(window.SCHOOLPASS) SCHOOLPASS(!!test); }catch(e){} if(!ensure()) return; const c=A.ctx; if(c.state!=='running') c.resume().catch(()=>{});
  const s=c.createBufferSource(); s.buffer=buf(c,LEN); s.connect(A.bus); s.start(); A.R={until:c.currentTime+LEN+2};
  const g=!!(window.WALK&&WALK.gym&&WALK.gym()), h=!g&&!!(window.WALK&&WALK.hall&&WALK.hall()), o=!g&&!h&&!(window.WALK&&WALK.inside&&WALK.inside.rec)&&schoolDist()<70;
  if(g||h) say('🔔 The bell is ringing',2600); else if(test) say(o?'🔔 The bell is ringing, faintly through the walls':'🔔 Go inside a school (or stand near one) to hear the bell',3400); }
function tick(){ const R=A.R; if(!R||!A.ctx) return; const c=A.ctx, now=c.currentTime;
  const g=window.WALK&&WALK.gym&&WALK.gym(), h=!g&&window.WALK&&WALK.hall&&WALK.hall(), hdg=g?g.hdg:h?h.hdg:0;
  for(const k in A.gym){ const o=A.gym[k]; o.master.gain.setTargetAtTime(g&&g.key===k&&now<R.until?1:0,now,.06); }
  if(g&&window.GYMAUDIO&&GYMAUDIO.build){ if(!A.gym[g.key]) A.gym[g.key]=GYMAUDIO.build(c,A.bus,g.spk); GYMAUDIO.listen(c,g.x,g.y,hdg); GYMAUDIO.air(c,A.gym[g.key],g.x,g.y); }
  if(h&&window.GYMAUDIO){ if(!A.hall) A.hall=buildHall(c,A.bus); GYMAUDIO.listen(c,h.x,h.y,hdg); aim(c,A.hall,h.spk,h.x,h.y); }
  if(A.hall) A.hall.master.gain.setTargetAtTime(h&&now<R.until?1:0,now,.06);
  /* from outside: muffled, fading with distance */
  let ov=0; if(!g&&!h&&!(window.WALK&&WALK.inside&&WALK.inside.rec)&&window.SCHOOLS_IN){ const d=schoolDist(); ov=d<70?Math.pow(1-d/70,2)*.5:0; }
  if(ov>0&&!A.out){ A.out={g:c.createGain(),lp:mk(c,'lowpass',900,.7)}; A.out.g.gain.value=0; A.bus.connect(A.out.lp); A.out.lp.connect(A.out.g); A.out.g.connect(c.destination); }
  if(A.out) A.out.g.gain.setTargetAtTime(now<R.until?ov:0,now,.1);
  if(now>R.until+.5) A.R=null; }
setInterval(()=>{ try{ tick(); }catch(e){ console.warn('school bell tick',e); } },100);
for(const ev of ['pointerdown','touchend','keydown']) document.addEventListener(ev,()=>{ if(A.ctx&&A.R&&A.ctx.state!=='running') A.ctx.resume().catch(()=>{}); },{passive:true});

/* the clock: ring once when the game's time reaches one of the set times */
const two=n=>String(n).padStart(2,'0');
setInterval(()=>{ try{ if(!B.on||!B.times.length) return; const d=window.AT&&AT.now?AT.now():new Date(), t=two(d.getHours())+':'+two(d.getMinutes()), day=d.toDateString();
  if(B.times.includes(t)&&A.last[t]!==day){ A.last[t]=day; ring(false); } }catch(e){} },1000);

/* ⚙️ Places → School bell */
function ui(){ const on=document.getElementById('bellPick'), list=document.getElementById('bellList'); if(!on||!list) return;
  const show=()=>{ for(const b of on.querySelectorAll('button')) b.classList.toggle('on',(b.dataset.bell==='on')===B.on);
    list.textContent=''; B.times.forEach((t,i)=>{ const r=document.createElement('div'); r.style.cssText='display:flex;gap:6px;align-items:center;margin:3px 0';
      const inp=document.createElement('input'); inp.type='time'; inp.value=t; inp.style.cssText='font:600 15px system-ui;padding:4px 6px;border-radius:8px;border:1px solid #556;background:#1b2028;color:#fff';
      inp.onchange=()=>{ if(/^\d\d:\d\d$/.test(inp.value)){ B.times[i]=inp.value; delete A.last[inp.value]; save(); } };
      const x=document.createElement('button'); x.textContent='✕'; x.style.cssText='width:auto;padding:0 10px;font-size:14px;font-weight:600'; x.onclick=e=>{ e.stopPropagation(); B.times.splice(i,1); save(); show(); };
      r.appendChild(inp); r.appendChild(x); list.appendChild(r); });
    const row=document.createElement('div'); row.style.cssText='display:flex;gap:6px;margin-top:4px';
    const add=document.createElement('button'); add.textContent='+ Add time'; add.style.cssText='width:auto;padding:0 10px;font-size:14px;font-weight:600'; add.onclick=e=>{ e.stopPropagation(); if(B.times.length<12){ B.times.push('08:00'); save(); show(); } };
    const now=document.createElement('button'); now.textContent='🔔 Ring now'; now.style.cssText=add.style.cssText; now.onclick=e=>{ e.stopPropagation(); ring(true); };
    row.appendChild(add); row.appendChild(now); list.appendChild(row); };
  on.addEventListener('click',e=>{ e.stopPropagation(); const b=e.target.closest('button[data-bell]'); if(!b) return; B.on=b.dataset.bell==='on'; save(); show(); });
  show(); }
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',ui); else ui();
window.SCHOOLBELL={ring:()=>ring(true),buf,buildHall,aim,nearest,state:B,A};
}catch(e){ console.warn('school bell',e); } })();
