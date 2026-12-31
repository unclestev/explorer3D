/* F/A-18 sounds (js/enh/jet.js), synthesized like the game's engines: no recordings.
   Outside (chase view): the twin F404s: a low roar that grows with thrust, the hiss of the jet wash, the compressors' high
   whine (loudest at idle), and in afterburner a deep ragged rumble with crackle. Start-up: the APU's rising whine, then each
   engine winds up. From the seat (HUD view): the same muffled, with airflow over the canopy that grows with speed.
   One-offs: gear (hydraulic whine and thump), tyre chirp on touchdown, afterburner light-off thud.
   Warnings as in the Hornet: the voice "Altitude", "Pull up", "Gear" (the computer's own speech) and the stall tone.
   Follows the game's sound switch and engine volume (window.SOUND). window.JETSND = {update, start, shutdown, gear,
   touch, light, warn, stop, build} */
(()=>{
'use strict';
let G=null, idleT=0;
const AC=window.AudioContext||window.webkitAudioContext;
const on=()=>!window.SOUND||SOUND.on;
const vol=()=>window.SOUND?Math.pow(SOUND.vol/6,1.2):1;

function noise(c,seconds,brown){
  const n=Math.floor(c.sampleRate*seconds), b=c.createBuffer(1,n,c.sampleRate), d=b.getChannelData(0);
  let last=0; for(let i=0;i<n;i++){ const w=Math.random()*2-1; if(brown){ last=(last+.02*w)/1.02; d[i]=last*3.5; } else d[i]=w; }
  for(let i=0;i<256;i++){ const k=i/256; d[i]=d[i]*k+d[n-256+i]*(1-k); }        // no click where it loops
  return b;
}
// the whole sound graph on any context (also an OfflineAudioContext, for checking levels)
function build(c){
  const g={c};
  g.out=c.createGain(); g.out.gain.value=0; g.comp=c.createDynamicsCompressor();
  g.cabin=c.createBiquadFilter(); g.cabin.type='lowpass'; g.cabin.frequency.value=18000; g.cabin.Q.value=.4;
  g.cabin.connect(g.comp); g.comp.connect(g.out); g.out.connect(c.destination);
  const white=noise(c,3,false), brown=noise(c,4,true); g.white=white; g.brown=brown;
  const loop=(buf,rate)=>{ const s=c.createBufferSource(); s.buffer=buf; s.loop=true; s.playbackRate.value=rate||1; s.start(); return s; };
  const layer=(src,type,f,q,dest)=>{ const fl=c.createBiquadFilter(); fl.type=type; fl.frequency.value=f; fl.Q.value=q; const gn=c.createGain(); gn.gain.value=0; src.connect(fl); fl.connect(gn); gn.connect(dest||g.cabin); return {f:fl,g:gn}; };
  g.roar=layer(loop(brown),'lowpass',300,.7);
  g.body=layer(loop(white,.5),'bandpass',420,.6);
  g.hiss=layer(loop(white),'bandpass',2600,.5);
  g.ab=layer(loop(brown,.6),'lowpass',130,1.1);
  // crackle: sparse sharp pops
  const cr=c.createBuffer(1,c.sampleRate*2,c.sampleRate), d=cr.getChannelData(0);
  for(let k=0;k<150;k++){ const at=Math.floor(Math.random()*(d.length-600)), a=.3+Math.random()*.7; for(let i=0;i<500;i++) d[at+i]+=(Math.random()*2-1)*a*Math.exp(-i/90); }
  g.crackle=layer(loop(cr),'bandpass',900,.6);
  // the gun: a rough low noise chopped 100 times a second (6,000 rounds a minute), so it is one long buzz
  { const chop=c.createGain(), lfo=c.createOscillator(), depth=c.createGain(); chop.gain.value=.5; lfo.type='square'; lfo.frequency.value=100; depth.gain.value=.5; lfo.connect(depth); depth.connect(chop.gain); lfo.start(); chop.connect(g.cabin);
    g.gun=layer(loop(brown,1.4),'lowpass',900,.8,chop); }
  g.wind=layer(loop(white,.8),'bandpass',700,.35,g.comp);                      // heard from the seat: not muffled again
  // compressor / turbine whine: two engines a few hertz apart, plus a higher blade tone
  g.whine=c.createGain(); g.whine.gain.value=0; g.whine.connect(g.cabin);
  g.tones=[[1,'sine',.5],[1.012,'sine',.45],[2.37,'sine',.16],[.5,'triangle',.3]].map(([m,type,a])=>{
    const o=c.createOscillator(), a2=c.createGain(); o.type=type; o.frequency.value=900*m; a2.gain.value=a; o.connect(a2); a2.connect(g.whine); o.start(); return {o,m}; });
  g.apu=c.createOscillator(); g.apu.type='sawtooth'; g.apu.frequency.value=200;
  const af=c.createBiquadFilter(); af.type='bandpass'; af.frequency.value=1700; af.Q.value=3; g.apuG=c.createGain(); g.apuG.gain.value=0;
  g.apu.connect(af); af.connect(g.apuG); g.apuG.connect(g.cabin); g.apu.start();
  return g;
}
// s: {eng, n, thr, ab, v, cockpit, ground, brake, g}. n = spool while starting (0..1), thr = idle..military
function set(g,s,t,tc){
  const P=(a,v,k)=>a.setTargetAtTime(v,t,k||tc);
  const n=s.eng==='off'?s.n*.8:s.n, p=s.thr, ab=s.ab, run=s.eng==='run'?1:n;
  const inside=s.cockpit?1:0, q=Math.min(1,s.v/300);
  P(g.roar.g.gain,run*(.09+.62*p+.2*ab)*(inside?.6:1)); P(g.roar.f.frequency,220+520*p+200*ab);
  P(g.body.g.gain,run*(.03+.22*p+.1*ab)*(inside?.5:1)); P(g.body.f.frequency,300+300*p);
  P(g.hiss.g.gain,run*(.012+.085*p*p+.04*ab)*(inside?.25:1)); P(g.hiss.f.frequency,1900+1500*p);
  P(g.ab.g.gain,ab*1.5); P(g.crackle.g.gain,ab*(inside?.05:.22),.05);
  // idle about 1.5 kHz, rising with the spool; the roar buries it at full power
  const f=(260+1250*Math.min(1,n))*(1+.75*p);
  for(const x of g.tones) P(x.o.frequency,f*x.m,.12);
  P(g.whine.gain,Math.min(1,n*1.4)*(.125-.095*p)*(1-.5*ab)*(inside?.5:1));
  P(g.gun.g.gain,s.gun?1.5:0,.015);
  P(g.wind.g.gain,q*q*(inside?.55:.16)+(s.brake>.05&&!s.ground?.14*q:0)+(s.cockpit&&s.g>4?(s.g-4)*.04:0)); P(g.wind.f.frequency,350+1400*q);
  P(g.cabin.frequency,inside?1500:18000,.12);
}
function ensure(){
  if(!AC||!on()) return null;
  if(!G){ try{ G=build(new AC({latencyHint:'interactive'})); }catch(e){ console.warn('jet sound',e); return null; } }
  if(G.c.state==='suspended'&&!document.hidden) G.c.resume().catch(()=>{});
  return G;
}
function burst(buf,type,freq,q,peak,dur,rate){
  const g=ensure(); if(!g) return; const c=g.c, t=c.currentTime, s=c.createBufferSource(); s.buffer=buf||g.white; s.playbackRate.value=rate||1;
  const f=c.createBiquadFilter(); f.type=type; f.frequency.value=freq; f.Q.value=q; const a=c.createGain();
  a.gain.setValueAtTime(.0001,t); a.gain.exponentialRampToValueAtTime(peak,t+.015); a.gain.exponentialRampToValueAtTime(.0001,t+dur);
  s.connect(f); f.connect(a); a.connect(g.comp); s.start(t); s.stop(t+dur+.05);
}
function tone(type,freq,to,peak,dur,at){
  const g=ensure(); if(!g) return; const c=g.c, t=c.currentTime+(at||0), o=c.createOscillator(), a=c.createGain(); o.type=type;
  o.frequency.setValueAtTime(freq,t); o.frequency.linearRampToValueAtTime(to,t+dur);
  a.gain.setValueAtTime(0,t); a.gain.linearRampToValueAtTime(peak,t+.02); a.gain.setValueAtTime(peak,t+dur-.04); a.gain.linearRampToValueAtTime(0,t+dur);
  o.connect(a); a.connect(g.comp); o.start(t); o.stop(t+dur+.02);
}
function speak(text){ if(!on()||!window.speechSynthesis) return; try{ const u=new SpeechSynthesisUtterance(text); u.rate=1.05; u.pitch=1.15; u.volume=.9;
  const v=speechSynthesis.getVoices().find(v=>/^en/i.test(v.lang)&&/female|zira|samantha|aria|jenny/i.test(v.name)); if(v) u.voice=v; speechSynthesis.speak(u); }catch(e){} }

window.JETSND={
  build,set,
  update(s){ if(!on()){ if(G) G.out.gain.setTargetAtTime(0,G.c.currentTime,.1); return; }
    const g=ensure(); if(!g) return; const t=g.c.currentTime, quiet=s.eng==='off'&&s.n<.01&&s.v<1;
    g.out.gain.setTargetAtTime(.8*vol(),t,.1); set(g,s,t,.09); idleT=performance.now();
    if(s.eng!=='start') g.apuG.gain.setTargetAtTime(0,t,.8);
    if(s.gearMoving&&!quiet&&!this.gm){ tone('sawtooth',320,300,.03,2.2); } this.gm=s.gearMoving; },
  // APU: its own small turbine winds up first and drops out once the engines are turning
  start(){ const g=ensure(); if(!g) return; const t=g.c.currentTime; g.apu.frequency.cancelScheduledValues(t); g.apu.frequency.setValueAtTime(180,t);
    g.apu.frequency.exponentialRampToValueAtTime(2100,t+4); g.apuG.gain.cancelScheduledValues(t); g.apuG.gain.setValueAtTime(0,t); g.apuG.gain.linearRampToValueAtTime(.07,t+1.5); g.apuG.gain.setValueAtTime(.07,t+6); g.apuG.gain.linearRampToValueAtTime(0,t+9);
    burst(g.brown,'lowpass',400,.7,.5,1.2); },
  shutdown(){ if(G) G.apuG.gain.setTargetAtTime(0,G.c.currentTime,.3); },
  gear(down){ setTimeout(()=>burst(G&&G.brown,'lowpass',down?220:170,1,.9,.3),2300); burst(null,'bandpass',1200,.8,.12,.5); },
  touch(k){ burst(null,'bandpass',2300,4,.35*k,.35); burst(G&&G.brown,'lowpass',160,1,1.4*k,.45); },
  light(){ burst(G&&G.brown,'lowpass',180,1,1.3,.6); },
  /* switches and weapons */
  servo(){ tone('sawtooth',210,260,.03,.7); }, beep(){ tone('sine',1100,1100,.05,.07); },
  wire(){ burst(G&&G.brown,'lowpass',260,1,1.5,.9); tone('sawtooth',420,120,.05,1.2); },
  launch(big){ burst(null,'bandpass',big?700:1100,.5,.5,1.6,.7); burst(G&&G.brown,'lowpass',240,1,1,.5); },
  drop(){ burst(G&&G.brown,'lowpass',200,1,.9,.25); }, flare(){ burst(null,'highpass',1800,.6,.16,.35); }, empty(){ tone('square',240,240,.04,.08); },
  lock(){ tone('sine',1600,1600,.05,.16); },
  boom(dist,big){ const k=Math.min(1,(big?1100:500)/Math.max(60,dist)); if(k<.02) return; setTimeout(()=>{ if(typeof mode==='undefined'||mode!=='jet') return; burst(G&&G.brown,'lowpass',big?130:200,.9,2*k,big?2.2:1.1,.7); burst(null,'lowpass',900,.5,.3*k,.5,.5); },Math.min(6000,dist/340*1000)); },
  warn(name){
    if(name==='stall'){ tone('square',900,900,.05,.18); return; }
    tone('square',1250,1250,.045,.09); tone('square',950,950,.045,.09,.11);
    speak(name==='pullup'?'Pull up. Pull up.':name==='gear'?'Landing gear':'Altitude. Altitude.'); },
  stop(){ if(!G) return; const g=G; g.out.gain.setTargetAtTime(0,g.c.currentTime,.1); if(window.speechSynthesis) try{ speechSynthesis.cancel(); }catch(e){}
    setTimeout(()=>{ if(G===g&&performance.now()-idleT>500) g.c.suspend().catch(()=>{}); },700); }
};
// silent while the page is hidden or another experience is on top
setInterval(()=>{ if(!G||G.c.state!=='running') return; if(document.hidden||(window.PORTAL&&PORTAL.open)||performance.now()-idleT>2500) G.c.suspend().catch(()=>{}); },1000);
document.addEventListener('pointerdown',()=>{ if(G&&G.c.state==='suspended'&&typeof mode!=='undefined'&&mode==='jet') G.c.resume().catch(()=>{}); },{passive:true});
})();
