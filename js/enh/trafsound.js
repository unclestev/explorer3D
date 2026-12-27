/* The other cars sound like what they are and how they drive (jjcodesnow 2026-12-26: "make it so the car is actually sound like how they
   drive"; before, all of them were the same whoosh, js/enh/ambience.js, which stays as their tyres and wind). The nearest few each get the
   engine their model has (CARS[key].sound, the same synthesized engines as yours: js/enh/engine-worklet.js, no recordings), run by what the
   car is doing: it pulls and changes gear while speeding up, settles at a steady speed, goes quiet slowing down and idles at a stop. From
   its own side, softer and duller farther off, higher coming and lower going (Doppler). On ⚙️ A/V: Weather and traffic volume, and the
   Sound switch; the cabin muffles it. All in real metres and seconds (the world's speed / SPEEDUP). */
(()=>{
'use strict';
const REACH=60, LEVEL=.6, MAXV=()=>Q3(1,2,3);
const OLD={classic:'amc401',semi:'jd68',box:'jd68'};                       // the plain low-poly cars that show until a model has loaded
const kindOf=a=>{ const u=a.mesh&&a.mesh.userData||{}, k=u.real&&u.real.key, C=k&&typeof CARS!=='undefined'&&CARS[k]; return C&&C.sound||OLD[u.kind]||'ecoboost30'; };

/* one car's engine: revs, gear and how hard it works, from its own speed. q = what is remembered between frames, v = m/s */
function engine(E,q,v,dt){
  if(q.v==null){ q.v=v; q.acc=0; q.gear=0; q.rpm=E.idle||0; q.load=0; q.boost=0; q.shift=0; q.first=true; }
  const acc=dt>0?Math.max(-9,Math.min(6,(v-q.v)/dt)):0; q.v=v; q.acc+=(acc-q.acc)*Math.min(1,dt*7);
  const drag=v>.5?.07+v*v*.00022:0, want=v<.3&&q.acc<.2?0:Math.max(0,Math.min(1,drag+q.acc*.17));     // the pedal it takes: a little to hold a speed, most of it to pull away
  q.load+=(want-q.load)*Math.min(1,dt*(want>q.load?6:9));
  if(E.ev){ q.rpm=v/E.tyre*60*E.ratio; return q; }
  let to;
  if(E.ivt){ to=E.idle+(E.rated-E.idle)*Math.min(1,q.load*1.1+v*.018); }                                 // a truck's diesel: up with the work, not far with the speed
  else { const s=v/E.tyre*60*E.axle, g=E.gears, k=Math.pow(q.load,2.5), up=E.up[0]+k*E.up[1], down=Math.min(E.down[0]+k*E.down[1],up/1.7); q.shift-=dt;
    if(q.first) while(q.gear<g.length-1&&s*g[q.gear]>up) q.gear++;                                       // met on the move: already in the right gear
    else if(q.shift<=0){ if(q.gear<g.length-1&&s*g[q.gear]>up){ q.gear++; q.shift=.45; } else if(q.gear>0&&s*g[q.gear]<down){ q.gear--; q.shift=.3; } }
    const r=s*g[q.gear]; to=Math.min(E.redline,Math.max(E.idle,r,E.idle+E.flare[0]*q.load*Math.max(0,1-r/E.flare[1]))); }
  q.rpm=q.first?to:q.rpm+(to-q.rpm)*Math.min(1,dt*(to>q.rpm?5:4)); q.first=false;
  const b=E.na?0:q.load*Math.min(1,Math.max(0,(q.rpm-1100)/1500)); q.boost+=(b-q.boost)*Math.min(1,dt*(b>q.boost?1.8:6));
  return q; }

/* who is heard: the nearest first, but one already playing keeps its voice until another is clearly nearer (no flicker) */
const foot=()=>mode==='walk';
function heard(dt){ const T=window.TRAFFIC&&TRAFFIC.state, L=[]; if(!T||!T.on||flying()) return L;
  const px=S.lng*MLNG, py=S.lat*MLAT, h=rad(foot()?S.camB:S.hdg), sh=Math.sin(h), ch=Math.cos(h), mv=foot()?0:S.v||0, SO=window.SOUND, max=MAXV();
  for(const a of T.agents){ if(!a.path||!a.mesh||!(a.fade>.3)){ a.snd=null; continue; }
    const dx=a.px-px, dy=a.py-py, d=Math.hypot(dx,dy); if(d>REACH){ a.snd=null; continue; }
    const k=kindOf(a), E=SO.ENG[k]; if(!E) continue; if(!a.snd||a.snd.k!==k) a.snd={k};
    const v=a.v/SPEEDUP, q=engine(E,a.snd,v,dt), away=((Math.sin(a.hd)*v-sh*mv)*dx+(Math.cos(a.hd)*v-ch*mv)*dy)/Math.max(3,d);
    L.push({a,q,k,E,v,d:Math.max(0,d-2),n:d-(V.some(o=>o.a===a)?8:0),pan:Math.max(-.85,Math.min(.85,(dx*ch-dy*sh)/Math.max(6,d))),dop:343/(343+Math.max(-60,Math.min(60,away)))}); }
  return L.sort((x,y)=>x.n-y.n).slice(0,max); }

/* a voice: its own engines (made the first time one is needed) -> distance filter -> side -> the game's sound output */
const V=[]; let C=null, bad=false, tN=0;
function voice(c,out){ const f=c.createBiquadFilter(), p=c.createStereoPanner?c.createStereoPanner():null; f.type='lowpass'; f.frequency.value=6000; f.Q.value=.4; if(p){ f.connect(p); p.connect(out); } else f.connect(out); return {f,p,nodes:{},a:null,k:null}; }
function quiet(o,t){ if(o.k) o.nodes[o.k].parameters.get('gain').setTargetAtTime(0,t,.12); o.a=o.k=null; }
const vol=()=>window.AMBIENCE?AMBIENCE.vol/6:1, inside=()=>foot()&&!!(window.WALK&&WALK.inside&&WALK.inside.rec);
let near=0;                                                                  // something to hear with your own engine off
const loud=x=>LEVEL*x.E.gain*(x.E.traf||1)*vol()*(x.E.ev?2.4:.45+.75*x.q.load)/(1+(x.d/10)*(x.d/10))*Math.min(1,(REACH-x.d)/12)*(inside()?.25:1);
FRAME_HOOKS.push(function trafficEngines(dt){ if(bad||!window.SOUND) return false; tN+=dt||.016; if(tN<.033) return false; const step=Math.min(.4,tN); tN=0;
  const A=SOUND.state, on=SOUND.on&&vol()>0&&!document.hidden&&(mode==='car'||mode==='tractor'||foot()), L=on?heard(step):[]; near=L.length?Math.max(...L.map(loud)):0;
  if(!A.ready||!A.ctx||A.ctx.state!=='running') return false;
  try{ const t=A.ctx.currentTime; if(C!==A.ctx){ C=A.ctx; V.length=0; }
    for(const o of V) if(o.a&&!L.some(x=>x.a===o.a&&x.k===o.k)) quiet(o,t);
    for(const x of L){ let o=V.find(q=>q.a===x.a);
      if(!o){ o=V.find(q=>!q.a&&t-(q.off||0)>.25)||(V.length<3?(V.push(voice(C,A.bus)),V[V.length-1]):V.find(q=>!q.a)); if(!o) continue; o.a=x.a; o.k=x.k; o.fresh=true;
        if(!o.nodes[x.k]){ const n=o.nodes[x.k]=new AudioWorkletNode(C,x.E.proc||x.k,{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[2],processorOptions:x.E.opt}); n.connect(o.f); } }
      const P=o.nodes[o.k].parameters, set=(k,v,tc)=>{ const p=P.get(k); if(!p) return; if(o.fresh&&k!=='gain') p.setValueAtTime(v,t); p.setTargetAtTime(v,t,tc); };
      set('rpm',x.q.rpm*x.dop,.04); set('load',x.q.load,.06); set('boost',x.q.boost,.06); set('speed',x.v,.06); set('gain',loud(x),.09);
      o.f.frequency.setTargetAtTime(inside()?500:900+6500*Math.exp(-x.d/22),t,.1); if(o.p) o.p.pan.setTargetAtTime(x.pan,t,o.fresh?.001:.08); o.fresh=false; }
    for(const o of V) if(!o.a&&!o.off) o.off=t; else if(o.a) o.off=0;
  }catch(e){ console.warn('traffic engines',e); bad=true; for(const o of V) try{ o.f.disconnect(); }catch(_){} }
  return false; });
/* the sound may sleep only when nobody is near either */
{ const A=window.SOUND&&SOUND.state; if(A){ const was=A.hold; A.hold=()=>!!(was&&was())||(SOUND.on&&!document.hidden&&near>.004); } }
window.TRAFSOUND={engine,heard,loud,kindOf,voices:V};
})();
