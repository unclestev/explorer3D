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
  for(let c=0;c<2;c++){ const d=buf.getChannelData(c); for(const [ms,a] of [[11,.5],[19,.4],[27,.34],[38,.3],[52,.24],[71,.18]]){ const i=Math.floor(ctx.sampleRate*(ms+c*3.7)/1000); if(i<n) d[i]+=(c?-1:1)*a; } }  /* the first bounces off the near walls and floor, which is what makes a hall sound like a hall */
  return buf; }
/* a cabinet: it can't play the deepest lows or the top octave, has a honk in the upper mids and a bite at the top, and breaks up a little when pushed */
function cabinet(ctx,inp,mk,voice){ if(voice){ /* speech: clean and forward, no break-up, no honk; the consonants (2-4 kHz) lifted so words stay clear */
    const hp=mk('highpass',130,.8), mud=mk('peaking',300,.9,-3), pres=mk('peaking',3000,.9,5), air=mk('lowpass',8500,.7); inp.connect(hp); hp.connect(mud); mud.connect(pres); pres.connect(air); return air; }
  const hp=mk('highpass',150,.9), lo=mk('lowshelf',250,null,-4), mid=mk('peaking',1600,.8,6), pres=mk('peaking',4000,1,4), air=mk('lowpass',9500,.7);
  const ws=ctx.createWaveShaper(), n=1024, c=new Float32Array(n); for(let i=0;i<n;i++){ const x=i/(n-1)*2-1; c[i]=Math.tanh(2.6*x)/Math.tanh(2.6); } ws.curve=c;
  inp.connect(hp); hp.connect(lo); lo.connect(mid); mid.connect(pres); pres.connect(ws); ws.connect(air); return air; }
/* the speaker graph. `inp` is any node that carries the song; returns what the tick moves. Kept apart so it can be tested offline. */
function build(ctx,inp,spk,opt){ const voice=!!(opt&&opt.voice), o={pan:[]}, mk=(t,f,q,g)=>{ const b=ctx.createBiquadFilter(); b.type=t; b.frequency.value=f; if(q!=null) b.Q.value=q; if(g!=null) b.gain.value=g; return b; };
  o.master=ctx.createGain(); o.master.gain.value=0; const comp=ctx.createDynamicsCompressor(); comp.threshold.value=-14; comp.knee.value=12; comp.ratio.value=5; comp.attack.value=.006; comp.release.value=.25;
  o.master.connect(comp); comp.connect(ctx.destination);
  const hp1=mk('highpass',SUBF,.707), hp2=mk('highpass',SUBF,.707), lp1=mk('lowpass',SUBF,.707), lp2=mk('lowpass',SUBF,.707), boom=mk('peaking',62,.9,5);
  inp.connect(hp1); hp1.connect(hp2); inp.connect(lp1); lp1.connect(lp2); lp2.connect(boom);
  const rev=ctx.createConvolver(); rev.buffer=impulse(ctx,2.2,1.8); const send=ctx.createGain(), wet=ctx.createGain(); send.gain.value=voice?.18:.9; wet.gain.value=voice?.4:.85; const cab=cabinet(ctx,hp2,mk,voice); cab.connect(send); send.connect(rev); rev.connect(wet); wet.connect(o.master);
  const hung=spk.filter(s=>!s.sub), subs=spk.filter(s=>s.sub), gh=hung.length?1/Math.sqrt(hung.length)*1.5:0;
  for(const s of spk){ const p=ctx.createPanner(), g=ctx.createGain();
    if(s.sub){ p.panningModel='equalpower'; p.distanceModel='inverse'; p.refDistance=5; p.rolloffFactor=.5; g.gain.value=1.1/Math.max(1,subs.length)*1.4; const rum=mk('highpass',34,.7); boom.connect(rum); rum.connect(g); }
    else { p.panningModel='HRTF'; p.distanceModel='inverse'; p.refDistance=3; p.rolloffFactor=.85; p.coneInnerAngle=90; p.coneOuterAngle=250; p.coneOuterGain=.3; g.gain.value=gh; const dl=ctx.createDelay(.5), lp=mk('lowpass',16000,.5); cab.connect(dl); dl.connect(lp); lp.connect(g); o.air=o.air||[]; o.air.push({s,dl,lp}); }
    p.maxDistance=400; const set=(k,v)=>{ if(p[k]) p[k].value=v; };
    if(p.positionX){ set('positionX',s.x); set('positionY',s.y); set('positionZ',s.z); set('orientationX',s.sub?0:s.dx); set('orientationY',s.sub?0:s.dy); set('orientationZ',s.sub?-1:s.dz); }
    else { p.setPosition(s.x,s.y,s.z); p.setOrientation(s.sub?0:s.dx,s.sub?0:s.dy,s.sub?-1:s.dz); }
    if(s.sub){ p.coneInnerAngle=360; p.coneOuterAngle=360; p.coneOuterGain=1; }
    g.connect(p); p.connect(o.master); o.pan.push(p); }
  const fill=ctx.createGain(); fill.gain.value=.16; boom.connect(fill); fill.connect(o.master);     /* the bass you feel everywhere in a room this size */
  return o; }
/* sound takes time and loses its highs on the way: each cabinet is delayed by its distance (343 m/s) and darkened by it, so near and far ones
   arrive at different moments, as in a real hall (x, y: your spot; same axes as listen) */
function air(ctx,o,x,y){ if(!o||!o.air) return; const now=ctx.currentTime;
  for(const a of o.air){ const d=Math.hypot(a.s.x-x,a.s.y-1.65,a.s.z+y);
    a.dl.delayTime.setTargetAtTime(Math.min(.45,d/343),now,.12); a.lp.frequency.setTargetAtTime(Math.max(2500,15000/(1+d*.07)),now,.12); } }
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
/* the microphone (owner 2026-12-19: "when I'm in the gym ... when I talk it goes through the speakers"): your voice goes through the same room as the music, from the same hung cabinets, with their delay, honk and echo.
   The browser asks for the microphone once; the sound never leaves this page (nothing is recorded or sent anywhere), and the mic is let go the moment you switch it off or leave the gym. */
const M={on:false,pend:false,stream:null,src:null,o:null,inp:null,key:null};
const say=(t,ms)=>{ try{ if(typeof toast==='function') toast(t,ms||2600); }catch(_){} };
function micGraph(g){ if(!A.ctx) A.ctx=new AC(); const ctx=A.ctx; if(M.o&&M.key!==g.key){ try{ M.o.master.disconnect(); M.inp.disconnect(); }catch(e){} M.o=null; }
  if(!M.o){ M.inp=ctx.createGain(); M.inp.gain.value=2.6; M.o=build(ctx,M.inp,g.spk,{voice:true}); M.key=g.key; } }
async function micOn(){ if(M.on||M.pend||!cur) return M.on;
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){ say('This browser can\'t give the game a microphone'); return false; }
  M.pend=true;
  try{ const st=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
    if(!cur){ st.getTracks().forEach(t=>t.stop()); M.pend=false; return false; }
    micGraph(cur); if(A.ctx.state!=='running') A.ctx.resume().catch(()=>{});
    M.src=A.ctx.createMediaStreamSource(st); M.src.connect(M.inp); M.stream=st; M.on=true; M.o.master.gain.setTargetAtTime(1,A.ctx.currentTime,.05);
    say('🎤 Mic on: you\'re on the gym speakers. Headphones stop it squealing',3600);
  }catch(e){ say('Allow the microphone for this page, then tap 🎤 again',3600); }
  M.pend=false; return M.on; }
function micOff(){ if(!M.on&&!M.stream) return; M.on=false; try{ M.src&&M.src.disconnect(); }catch(e){} if(M.stream) M.stream.getTracks().forEach(t=>t.stop()); M.stream=M.src=null; if(M.o&&A.ctx) M.o.master.gain.setTargetAtTime(0,A.ctx.currentTime,.05); }
function micTick(g){ if(!g){ micOff(); return; } if(!M.on||!M.o) return; if(A.ctx.state!=='running') A.ctx.resume().catch(()=>{}); listen(A.ctx,g.x,g.y,g.hdg); air(A.ctx,M.o,g.x,g.y); }
const micToggle=()=>{ if(!cur) return false; if(M.on){ micOff(); say('🎤 Mic off',1600); return false; } micOn(); return true; };
function off(){ if(A.on){ A.on=false; if(A.g) A.g.master.gain.setTargetAtTime(0,A.ctx.currentTime,.08); try{ A.el.pause(); }catch(e){} }
  if(A.muted){ A.muted=false; au.muted=false; } }
function tick(){ const g=cur=(window.WALK&&WALK.gym&&WALK.gym())||null; micTick(g);
  const t=MUSIC.now, playing=!!t&&!au.paused&&!au.ended;
  if(!g||!playing||A.failed){ A.why=A.failed?'failed':''; off(); return; }
  if(A.track!==t){ A.track=t; A.blob=null; A.on&&off(); A.fetching=usable(t).then(u=>{ if(A.track===t){ A.blob=u; if(!u&&!A.told&&!t.radio){ A.told=true; if(typeof toast==='function') toast('That one can\'t come out of the gym speakers; 📁 My music can',3200); } } }); }
  if(!A.blob){ A.why=t.radio?'radio':(A.bad.has(t.url)?'blocked':'wait'); return; }                                    /* radio, or not fetched yet: plays through the normal player */
  if(!ensure(g)) return;
  if(A.ctx.state!=='running') A.ctx.resume().catch(()=>{});
  listen(A.ctx,g.x,g.y,g.hdg); air(A.ctx,A.g,g.x,g.y);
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
const kb=document.createElement('button'); kb.type='button'; kb.style.cssText=mb.style.cssText.replace('+ 176px','+ 232px'); kb.onclick=micToggle; document.body.appendChild(kb);
setInterval(()=>{ try{ const on=!!cur; if(on!==(mb.style.display==='block')){ mb.style.display=on?'block':'none'; kb.style.display=on?'block':'none'; } if(on){ const t=M.on?'🎤 Mic ON · tap to stop':M.pend?'🎤 Asking for the mic…':'🎤 Mic: talk through the speakers'; if(kb.textContent!==t){ kb.textContent=t; kb.style.background=M.on?'rgba(190,30,40,.92)':'rgba(20,24,32,.85)'; } }
  if(on){ const pl=window.MUSIC&&MUSIC.playing&&MUSIC.playing(), t=pl?(A.on?'🔊 Gym speakers · change music':(A.why==='radio'?'📻 Radio plays plain · pick My music':A.why==='blocked'?'⚠️ Not routed · use My music':A.why==='failed'?'⚠️ Speakers failed':'🎵 Starting speakers…')):'🎵 Play my music'; if(mb.textContent!==t) mb.textContent=t; } }catch(_){} },300);
window.GYMAUDIO={mic:micToggle, micOn:()=>M.on, in:()=>!!cur, active:()=>A.on, build, impulse, listen, air, SUBF, state:A};
}catch(e){ console.warn('gym audio',e); } })();
