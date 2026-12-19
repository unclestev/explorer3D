/* The gym's sound system (owner 2026-12-19: "make me be able to play my songs and make it sound like it's coming from the speakers
   with the base sound and the song"). Inside a school gym on foot (WALK.gym(): the speakers hung by walk.js gymDecor), whatever the
   car's music player is playing goes through the room instead of straight to your ears:
   - the highs come out of the four hung cabinets, each a 3D-positioned, directional source (HRTF), so you hear which end and which side
     it comes from, it gets quieter with distance, and it thins out behind a cabinet;
   - the lows (below ~110 Hz) go to the two floor subs, which carry much further and spread wider, and a little of the bass fills the whole room;
   - a long hard-room echo (about 1.8 s, made in code) is added, so it sounds like a gym, not headphones.
   It listens from where you stand and turns with the camera. The engine doesn't have to be on: the gym has its own speakers
   (music.js `carOn` asks `GYMAUDIO.in()`). It works on songs from 📁 My music, and on Apple's previews when the browser lets us fetch
   them; live radio can't be placed in the room (the browser won't let a stream be reshaped), so it plays as usual.
   The music player's own element is muted while this plays and keeps running in step (so next / pause / volume all still work). */
(()=>{ try{
const AC=window.AudioContext||window.webkitAudioContext; if(!AC||!window.MUSIC||!MUSIC.au) return;
const au=MUSIC.au, A={ctx:null,g:null,el:null,src:null,on:false,track:null,blob:null,fetching:null,told:false,cache:new Map(),bad:new Set()};
const SUBF=110;                                          /* the crossover between the cabinets and the subs, Hz */

/* a hard, big room: noise with an exponential tail (RT60 ~1.8 s) that darkens as it dies, 25 ms before it starts */
function impulse(ctx,secs,rt){ const n=Math.floor(ctx.sampleRate*secs), buf=ctx.createBuffer(2,n,ctx.sampleRate), pre=Math.floor(ctx.sampleRate*.025);
  for(let c=0;c<2;c++){ const d=buf.getChannelData(c); let lp=0, seed=12345+c*777;
    for(let i=pre;i<n;i++){ const t=(i-pre)/ctx.sampleRate; seed=(seed*1664525+1013904223)>>>0; const w=seed/2147483648-1;
      const k=Math.min(.95,.25+t*.55); lp+=(w-lp)*(1-k);                      /* a one-pole low-pass that closes with time: the highs die first */
      d[i]=lp*Math.exp(-t*6.9/rt)*(i-pre<ctx.sampleRate*.004?(i-pre)/(ctx.sampleRate*.004):1); } }
  return buf; }
/* the speaker graph. `inp` is any node that carries the song; returns what the tick moves. Kept apart so it can be tested offline. */
function build(ctx,inp,spk){ const o={pan:[]}, mk=(t,f,q,g)=>{ const b=ctx.createBiquadFilter(); b.type=t; b.frequency.value=f; if(q!=null) b.Q.value=q; if(g!=null) b.gain.value=g; return b; };
  o.master=ctx.createGain(); o.master.gain.value=0; const comp=ctx.createDynamicsCompressor(); comp.threshold.value=-14; comp.knee.value=12; comp.ratio.value=5; comp.attack.value=.006; comp.release.value=.25;
  o.master.connect(comp); comp.connect(ctx.destination);
  const hp1=mk('highpass',SUBF,.707), hp2=mk('highpass',SUBF,.707), lp1=mk('lowpass',SUBF,.707), lp2=mk('lowpass',SUBF,.707), boom=mk('peaking',62,.9,5);
  inp.connect(hp1); hp1.connect(hp2); inp.connect(lp1); lp1.connect(lp2); lp2.connect(boom);
  const rev=ctx.createConvolver(); rev.buffer=impulse(ctx,2.2,1.8); const send=ctx.createGain(), wet=ctx.createGain(); send.gain.value=.55; wet.gain.value=.5; hp2.connect(send); send.connect(rev); rev.connect(wet); wet.connect(o.master);
  const hung=spk.filter(s=>!s.sub), subs=spk.filter(s=>s.sub), gh=hung.length?1/Math.sqrt(hung.length)*1.9:0;
  for(const s of spk){ const p=ctx.createPanner(), g=ctx.createGain();
    if(s.sub){ p.panningModel='equalpower'; p.distanceModel='inverse'; p.refDistance=5; p.rolloffFactor=.5; g.gain.value=1.1/Math.max(1,subs.length)*1.4; boom.connect(g); }
    else { p.panningModel='HRTF'; p.distanceModel='inverse'; p.refDistance=3; p.rolloffFactor=.85; p.coneInnerAngle=90; p.coneOuterAngle=250; p.coneOuterGain=.3; g.gain.value=gh; hp2.connect(g); }
    p.maxDistance=400; const set=(k,v)=>{ if(p[k]) p[k].value=v; };
    if(p.positionX){ set('positionX',s.x); set('positionY',s.y); set('positionZ',s.z); set('orientationX',s.sub?0:s.dx); set('orientationY',s.sub?0:s.dy); set('orientationZ',s.sub?-1:s.dz); }
    else { p.setPosition(s.x,s.y,s.z); p.setOrientation(s.sub?0:s.dx,s.sub?0:s.dy,s.sub?-1:s.dz); }
    if(s.sub){ p.coneInnerAngle=360; p.coneOuterAngle=360; p.coneOuterGain=1; }
    g.connect(p); p.connect(o.master); o.pan.push(p); }
  const fill=ctx.createGain(); fill.gain.value=.16; boom.connect(fill); fill.connect(o.master);     /* the bass you feel everywhere in a room this size */
  return o; }
/* where you listen from: your spot and which way the camera faces (h degrees clockwise from north); three.js axes: x east, y up, z = -north */
function listen(ctx,x,y,h,t){ const L=ctx.listener, r=h*Math.PI/180, fx=Math.sin(r), fz=-Math.cos(r), now=ctx.currentTime;
  if(L.positionX){ L.positionX.setTargetAtTime(x,now,.04); L.positionY.setTargetAtTime(1.65,now,.04); L.positionZ.setTargetAtTime(-y,now,.04);
    L.forwardX.setTargetAtTime(fx,now,.05); L.forwardY.setTargetAtTime(0,now,.05); L.forwardZ.setTargetAtTime(fz,now,.05); L.upX.value=0; L.upY.value=1; L.upZ.value=0; }
  else { L.setPosition(x,1.65,-y); L.setOrientation(fx,0,fz,0,1,0); } }

let cur=null;                                            /* WALK.gym() last tick */
function ensure(g){ if(A.g) return true;
  try{ if(!A.ctx){ A.ctx=new AC(); }
    if(A.ctx.state!=='running') A.ctx.resume().catch(()=>{});
    A.el=new Audio(); A.el.preload='auto'; A.src=A.ctx.createMediaElementSource(A.el);
    A.key=g.key; A.g=build(A.ctx,A.src,g.spk); return true; }catch(e){ console.warn('gym audio',e); A.failed=true; return false; } }
/* the song as something this page may reshape: your own files already are; a preview is fetched once (if the host allows it) */
function usable(t){ if(!t||t.radio) return Promise.resolve(null); if(/^blob:|^data:/.test(t.url)) return Promise.resolve(t.url);
  if(A.cache.has(t.url)) return Promise.resolve(A.cache.get(t.url)); if(A.bad.has(t.url)) return Promise.resolve(null);
  return fetch(t.url,{mode:'cors'}).then(r=>{ if(!r.ok) throw 0; return r.blob(); }).then(b=>{ const u=URL.createObjectURL(b); A.cache.set(t.url,u); return u; }).catch(()=>{ A.bad.add(t.url); return null; }); }
function off(){ if(A.on){ A.on=false; if(A.g) A.g.master.gain.setTargetAtTime(0,A.ctx.currentTime,.08); try{ A.el.pause(); }catch(e){} }
  if(A.muted){ A.muted=false; au.muted=false; } }
function tick(){ const g=cur=(window.WALK&&WALK.gym&&WALK.gym())||null;
  const t=MUSIC.now, playing=!!t&&!au.paused&&!au.ended;
  if(!g||!playing||A.failed){ off(); return; }
  if(A.track!==t){ A.track=t; A.blob=null; A.on&&off(); A.fetching=usable(t).then(u=>{ if(A.track===t){ A.blob=u; if(!u&&!A.told&&!t.radio){ A.told=true; if(typeof toast==='function') toast('That one can\'t come out of the gym speakers; 📁 My music can',3200); } } }); }
  if(!A.blob) return;                                    /* radio, or not fetched yet: plays through the normal player */
  if(!ensure(g)) return;
  if(A.ctx.state!=='running') A.ctx.resume().catch(()=>{});
  listen(A.ctx,g.x,g.y,g.hdg);
  const want=Math.max(0,Math.min(1,au.volume))*1.0;
  if(!A.on){ if(A.el.src!==A.blob) A.el.src=A.blob; A.el.currentTime=au.currentTime; const p=A.el.play(); if(p&&p.catch) p.catch(()=>{});
    A.on=true; au.muted=true; A.muted=true; }
  else if(A.el.paused){ const p=A.el.play(); if(p&&p.catch) p.catch(()=>{}); }
  if(Math.abs(A.el.currentTime-au.currentTime)>.35) A.el.currentTime=au.currentTime;       /* stay in step after a skip back or a stall */
  A.g.master.gain.setTargetAtTime(want,A.ctx.currentTime,.08); }
setInterval(()=>{ try{ tick(); }catch(e){ console.warn('gym audio tick',e); off(); } },50);
/* a browser only starts sound after a tap or key; the first one wakes this room's audio too */
for(const ev of ['pointerdown','touchend','keydown']) document.addEventListener(ev,()=>{ if(cur&&A.ctx&&A.ctx.state!=='running') A.ctx.resume().catch(()=>{}); },{passive:true});
/* a button in the gym that opens your phone / PC's file picker straight away (owner 2026-12-19: "make it so I can play my own music"):
   whole songs from the device, played through the speakers; the 🎵 panel (M) is still there for search, radio and skipping */
const mb=document.createElement('button'); mb.type='button'; mb.style.cssText='position:fixed;left:12px;bottom:calc(var(--gap,10px) + 176px);z-index:32;display:none;font:600 15px system-ui;padding:10px 14px;border-radius:12px;border:0;background:rgba(20,24,32,.85);color:#fff;box-shadow:0 3px 10px rgba(0,0,0,.4)';
mb.onclick=()=>{ const f=document.getElementById('musicFiles'); if(f) f.click(); else if(window.MUSIC) MUSIC.open(); };
document.body.appendChild(mb);
setInterval(()=>{ try{ const on=!!cur; if(on!==(mb.style.display==='block')) mb.style.display=on?'block':'none';
  if(on){ const t=(window.MUSIC&&MUSIC.playing&&MUSIC.playing())?'🎵 Change my music':'🎵 Play my music'; if(mb.textContent!==t) mb.textContent=t; } }catch(_){} },300);
window.GYMAUDIO={in:()=>!!cur, active:()=>A.on, build, impulse, listen, SUBF, state:A};
}catch(e){ console.warn('gym audio',e); } })();
