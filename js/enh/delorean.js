/* The time machine (CARS.timemachine, models/delorean.glb): its lights and sounds.
   - Lamps: the model's own lit lenses (headlights, tail lamps brighter under braking, the blue strips), dark with the car off.
   - Flux bands: blue-white tubes along the sides and over the rear quarters. Faint while the car is on; with the TIME CIRCUITS
     on they grow with speed from 40 mph, pulsing faster and crackling towards 88.
   - At 88 mph with the circuits on: a white flash, three cracks of thunder, two trails of fire left on the road, then the car
     steams and ticks as it cools. You stay where you are (it is only a show). Drop below 70 to do it again.
   - The circuits are OFF until you switch them on: the ⏱ button or the 8 key (js/enh/controls.js 'timecircuits').
   - Gull-wing doors (the DoorL / DoorR nodes, hinged at the roof): the 🚪 button or the 7 key does both, voice does one or both.
     Only when stopped; they shut themselves if you drive off. Outside and from the seat.
   Every sound is synthesized here; nothing is taken from the films.
   window.TIMECAR = { armed, toggle(), jump(), doors(side,open), door } */
(()=>{ try{
'use strict';
const KEY='timemachine';
const T=window.TIMECAR={armed:false};
const say=(m,ms)=>{ if(typeof toast==='function') toast(m,ms||2200); };
const mph=()=>Math.abs(S.v||0)*2.237;
const mine=()=>typeof CARKEY==='string'&&CARKEY===KEY&&mode==='car';
const off=()=>!!(window.IGN&&(IGN.state==='off'||IGN.state==='stop'));

/* ---------- sound ---------- */
const audio=()=>{ const A=window.SOUND&&SOUND.state; return A&&A.ctx&&SOUND.on&&A.ctx.state==='running'?A.ctx:null; };
let NOISE=null;
function noise(c){ if(NOISE&&NOISE.sampleRate===c.sampleRate) return NOISE; const b=c.createBuffer(1,c.sampleRate*2,c.sampleRate), d=b.getChannelData(0); for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1; return NOISE=b; }
function burst(c,t,dur,type,f0,f1,level,q,atk){ const s=c.createBufferSource(); s.buffer=noise(c); s.loop=true;
  const fl=c.createBiquadFilter(); fl.type=type; fl.Q.value=q||.7; fl.frequency.setValueAtTime(f0,t); fl.frequency.exponentialRampToValueAtTime(f1,t+dur);
  const g=c.createGain(); g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(level,t+(atk||.005)); g.gain.exponentialRampToValueAtTime(.0008,t+dur);
  s.connect(fl); fl.connect(g); g.connect(c.destination); s.start(t,Math.random()); s.stop(t+dur+.05); }
function tone(c,t,f0,f1,dur,level,type){ const o=c.createOscillator(); o.type=type||'sine'; o.frequency.setValueAtTime(f0,t); o.frequency.exponentialRampToValueAtTime(f1,t+dur);
  const g=c.createGain(); g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(level,t+.006); g.gain.setValueAtTime(level,t+dur*.6); g.gain.exponentialRampToValueAtTime(.0008,t+dur);
  o.connect(g); g.connect(c.destination); o.start(t); o.stop(t+dur+.05); }
function beeps(on){ const c=audio(); if(!c) return; const t=c.currentTime;
  (on?[880,1175,1568,2093]:[1175,784]).forEach((f,i)=>tone(c,t+i*.085,f,f,.07,.07,'square')); }
function thunder(){ const c=audio(); if(!c) return; const t=c.currentTime;
  [0,.19,.37].forEach((d,i)=>{ const k=1-i*.12;                        /* three cracks, each a sharp snap over a deep boom */
    burst(c,t+d,.12,'highpass',2600,900,.5*k); burst(c,t+d,.9,'lowpass',900,60,.8*k,.6); tone(c,t+d,95,32,.7,.5*k); });
  burst(c,t+.02,1.6,'bandpass',300,4200,.22,1.4,.4);                  /* the rush past */
  burst(c,t+.9,2.6,'lowpass',500,50,.25,.5,.1); }
function cooling(){ const c=audio(); if(!c) return; const t=c.currentTime;
  burst(c,t+1.1,1.4,'highpass',5200,3000,.13,.5,.04); burst(c,t+2.9,.8,'highpass',6000,3800,.09,.5,.03); burst(c,t+4.6,.5,'highpass',6500,4500,.06,.5,.02);
  for(let i=0,d=1.6;i<22;i++){ d+=.09+Math.random()*.16*(1+i/8); tone(c,t+d,2600+Math.random()*2200,1800,.025,.035*(1-i/30),'triangle'); } }
/* the flux hum: two detuned saws through a resonant band, chopped by a pulse that quickens with speed */
let HUM=null;
function humStart(c){ const out=c.createGain(); out.gain.value=0; out.connect(c.destination);
  const amp=c.createGain(); amp.gain.value=.6; amp.connect(out);
  const bp=c.createBiquadFilter(); bp.type='bandpass'; bp.Q.value=4; bp.connect(amp);
  const o=[0,7].map(dt=>{ const x=c.createOscillator(); x.type='sawtooth'; x.detune.value=dt; x.connect(bp); x.start(); return x; });
  const lfo=c.createOscillator(), depth=c.createGain(); lfo.type='sine'; depth.gain.value=.45; lfo.connect(depth); depth.connect(amp.gain); lfo.start();
  return HUM={c,out,bp,o,lfo}; }
function hum(level){
  const c=audio();
  if(HUM&&(level<=0||!c||HUM.c!==c)){ const h=HUM; HUM=null; try{ h.out.gain.setTargetAtTime(0,h.c.currentTime,.08); setTimeout(()=>{ h.o.forEach(x=>x.stop()); h.lfo.stop(); h.out.disconnect(); },500); }catch(e){} }
  if(level<=0||!c) return;
  const h=HUM||humStart(c), t=c.currentTime, f=70+150*level;
  h.o[0].frequency.setTargetAtTime(f,t,.1); h.o[1].frequency.setTargetAtTime(f*1.503,t,.1); h.bp.frequency.setTargetAtTime(350+1900*level,t,.1);
  h.lfo.frequency.setTargetAtTime(3+15*level*level,t,.1); h.out.gain.setTargetAtTime(.012+.075*level*level,t,.12);
}
function crackle(level){ const c=audio(); if(!c) return; const t=c.currentTime; for(let i=0;i<3;i++) burst(c,t+Math.random()*.09,.012+Math.random()*.025,'bandpass',2500+Math.random()*5000,1500,.16*level,2); }

/* gas struts letting go (a click, then a soft hiss); the latch is a low thud and a click */
function strut(open){ const c=audio(); if(!c) return; const t=c.currentTime;
  burst(c,t,.03,'bandpass',3200,1400,.18,2); burst(c,t+.04,open?1.3:1,'highpass',open?2400:4200,open?4600:2200,.05,.6,.15); }
function latch(){ const c=audio(); if(!c) return; const t=c.currentTime;
  burst(c,t,.18,'lowpass',420,90,.5,.8); tone(c,t,110,55,.14,.25); burst(c,t+.03,.02,'bandpass',2600,1500,.22,3); }

/* ---------- the gull-wing doors ---------- */
const OPEN=72*Math.PI/180, SIDES={l:'DoorL',r:'DoorR'};
const D=T.door={l:{want:0,k:0},r:{want:0,k:0}};
const atCar=()=>typeof CARKEY==='string'&&CARKEY===KEY&&(mode==='car'||mode==='walk'&&!!window.WALK&&WALK.parked()==='car');
/* side 'l' | 'r' | undefined (both); open true / false / undefined (the other way) */
T.doors=(side,open)=>{
  if(!atCar()){ say('The gull-wing doors are on the Time Machine (\u2699\uFE0F \u2192 Vehicle)'); return; }
  const list=side?[side]:['l','r'], to=open===undefined?(list.some(s=>D[s].want)?0:1):open?1:0;
  if(to&&mph()>3){ say('Stop to open the doors'); return; }
  if(!list.some(s=>D[s].want!==to)) return;
  for(const s of list) D[s].want=to;
  strut(!!to); dirty=true; };
/* every model that has the doors: the car outside, and the cabin seen from the seat (js/enh/cockpit.js) */
function swing(root){ if(!root) return; for(const s in SIDES){ const o=root.getObjectByName(SIDES[s]); if(!o) continue;
  const k=D[s].k, a=(s==='l'?1:-1)*OPEN*k*k*(3-2*k); if(o.rotation.z!==a) o.rotation.z=a; } }
function moveDoors(dt){ let moved=false;
  if(mode==='car'&&mph()>3&&(D.l.want||D.r.want)) D.l.want=D.r.want=0;
  for(const s in SIDES){ const d=D[s]; if(d.k===d.want) continue; moved=true;
    d.k=d.want?Math.min(1,d.k+dt/1.6):Math.max(0,d.k-dt/1.2); if(d.k===0) latch(); }
  return moved; }

/* ---------- the lights on the car ---------- */
const radial=(stops)=>{ const c=document.createElement('canvas'); c.width=c.height=64; const x=c.getContext('2d'), g=x.createRadialGradient(32,32,1,32,32,32);
  for(const [p,col] of stops) g.addColorStop(p,col); x.fillStyle=g; x.fillRect(0,0,64,64); return new THREE.CanvasTexture(c); };
const DOT=radial([[0,'rgba(255,255,255,1)'],[.25,'rgba(255,255,255,.6)'],[1,'rgba(255,255,255,0)']]);
const glowMat=(color,extra)=>new THREE.MeshBasicMaterial(Object.assign({color,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:0},extra));
const spriteMat=color=>new THREE.SpriteMaterial({map:DOT,color,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:0});
/* the bands, in the model's metres (x out from the middle, y up, z forward), measured off models/delorean.glb; mirrored */
const BANDS=[
  [[.86,.54,1.61],[.82,.56,1.50],[.81,.67,1.25],[.83,.63,1.02],[.88,.46,.88],[.83,.26,.74],[.82,.20,.60],[.82,.20,.10],[.82,.20,-.40],[.85,.27,-.63],[.87,.45,-.77],[.86,.66,-.83]],
  [[.60,1.10,-.78],[.75,.90,-.78],[.82,.77,-.82],[.86,.72,-.91],[.84,.72,-1.20],[.84,.72,-1.49],[.84,.66,-1.61],[.84,.53,-1.68],[.83,.40,-1.70]]];
let FX=null;
function rig(md){
  const g=new THREE.Group(); md.g.add(g);
  const core=glowMat(0xbfe4ff), halo=glowMat(0x2f7dff), paths=[];
  for(const sd of [1,-1]) for(const pts of BANDS){ const cur=new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(sd*(p[0]+.012),p[1],p[2])));
    paths.push(cur); for(const [r,m] of [[.011,core],[.034,halo]]){ const t=new THREE.Mesh(new THREE.TubeGeometry(cur,64,r,6,false),m); t.renderOrder=12; g.add(t); } }
  const sparks=[]; const sm=spriteMat(0xd6ecff);
  for(let i=0;i<26;i++){ const s=new THREE.Sprite(sm.clone()); s.visible=false; g.add(s); sparks.push(s); }
  const vents=[]; for(const x of [.40,-.40]){ const s=new THREE.Sprite(spriteMat(0xff7a22)); s.position.set(x,.98,-2.18); s.scale.set(.75,.55,1); g.add(s); vents.push(s); }
  const steam=[]; for(let i=0;i<18;i++){ const s=new THREE.Sprite(new THREE.SpriteMaterial({map:DOT,color:0xe8eef4,transparent:true,depthWrite:false,opacity:0})); s.visible=false; g.add(s); steam.push({s,life:0}); }
  const burstSp=new THREE.Sprite(spriteMat(0xcfe8ff)); burstSp.position.set(0,.7,.3); g.add(burstSp);
  const lamps={}; for(const m of md.mats) if(/^Lamp[FR]$/.test(m.name)) lamps[m.name]=m;
  FX={host:md.g,g,core,halo,paths,sparks,vents,steam,burst:burstSp,lamps,lampState:''};
}

/* ---------- fire left on the road ---------- */
const TRACE=[];                                                        /* where you have just been, for the trails */
let FIRE=null;                                                        /* {born, until, pts:[[lng,lat,hdg]]} */
function offsets(pts,side){ return pts.map(([lng,lat,h])=>{ const r=h*Math.PI/180, m=side*.73;
  return [lng+Math.cos(r)*m/(111320*Math.cos(lat*Math.PI/180)), lat-Math.sin(r)*m/110540]; }); }
function fireData(){ return {type:'FeatureCollection',features:FIRE&&FIRE.pts.length>1?[-1,1].map(s=>({type:'Feature',properties:{},geometry:{type:'LineString',coordinates:offsets(FIRE.pts,s)}})):[]}; }
const LAYERS=[['tm-fire-glow','#ff5a00',1.7,.6],['tm-fire','#ffb01c',.55,1],['tm-fire-core','#fff6c8',.24,1]];   /* id, colour, width m, opacity */
function fireDraw(){ try{
  if(!map.getSource('tm-fire')){ map.addSource('tm-fire',{type:'geojson',data:fireData()});
    for(const [id,color,w] of LAYERS){ const px=z=>w*Math.pow(2,z)*512/(40075016*Math.cos(S.lat*Math.PI/180));   /* metres -> screen pixels */
      map.addLayer({id,type:'line',source:'tm-fire',layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':color,'line-width':['interpolate',['exponential',2],['zoom'],14,px(14),23,px(23)],'line-blur':id==='tm-fire-glow'?6:1}}); } }
  else map.getSource('tm-fire').setData(fireData()); }catch(e){ console.warn('fire trails',e); FIRE=null; } }
function fireFade(k){ for(const [id,,,op] of LAYERS) if(map.getLayer(id)) map.setPaintProperty(id,'line-opacity',op*k*(.82+.18*Math.random())); }

/* ---------- the jump ---------- */
let since=99, wasFast=false, sparkT=0, crackT=0, fadeT=0, flashEl=null;
function flash(){ if(!flashEl){ flashEl=document.createElement('div'); flashEl.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:40;background:radial-gradient(circle,#fff 0%,#dbeeff 45%,#7fb8ff 100%);opacity:0'; document.body.appendChild(flashEl); }
  flashEl.style.transition='none'; flashEl.style.opacity='.95'; void flashEl.offsetWidth; flashEl.style.transition='opacity .9s ease-out'; flashEl.style.opacity='0'; }
T.jump=()=>{ if(!mine()) return; since=0; flash(); thunder(); cooling();
  const now=performance.now(); FIRE={born:now,add:1.1,pts:TRACE.slice(-60)}; fireDraw(); };
T.toggle=()=>{ if(!mine()){ say('The time circuits are in the Time Machine (⚙️ → Vehicle)'); return; }
  T.armed=!T.armed; beeps(T.armed); say(T.armed?'⏱ Time circuits ON · take it to 88 mph':'⏱ Time circuits off'); if(!T.armed) hum(0); show(); dirty=true; };

/* the ⏱ and door buttons, beside the turn signals */
const btn=document.createElement('button'); btn.id='tcBtn'; btn.textContent='⏱'; btn.setAttribute('aria-label','Time circuits on / off'); btn.style.display='none';
const box=document.getElementById('sigBtns'); if(box) box.appendChild(btn);
btn.addEventListener('pointerdown',e=>e.stopPropagation()); btn.addEventListener('click',e=>{ e.stopPropagation(); T.toggle(); });
const dbtn=document.createElement('button'); dbtn.id='dmcDoorBtn'; dbtn.textContent='\u{1F6AA}'; dbtn.setAttribute('aria-label','Open / close the gull-wing doors'); dbtn.style.display='none';
if(box) box.appendChild(dbtn);
dbtn.addEventListener('pointerdown',e=>e.stopPropagation()); dbtn.addEventListener('click',e=>{ e.stopPropagation(); T.doors(); });
function show(){ dbtn.style.display=typeof CARKEY==='string'&&CARKEY===KEY?'':'none'; btn.style.display=typeof CARKEY==='string'&&CARKEY===KEY?'':'none'; btn.style.color=T.armed?'#5cff6a':''; btn.style.borderColor=T.armed?'#5cff6a':''; }
{ const prev=window.onCarChange; window.onCarChange=k=>{ if(prev) prev(k); T.armed=false; D.l.want=D.l.k=D.r.want=D.r.k=0; show(); if(k===KEY) say('Time Machine · press 8 or ⏱ for the time circuits',3200); }; }
show();

FRAME_HOOKS.push(function timeMachine(dt){
  const active=mine(), md=typeof MODELS==='object'&&MODELS[KEY];
  if(md&&(!FX||FX.host!==md.g)) rig(md);
  if(active){ TRACE.push([S.lng,S.lat,S.hdg]); if(TRACE.length>60) TRACE.shift(); }
  let changed=moveDoors(dt);
  if(md) swing(md.g);
  swing(window.dmcCab);                                              /* also catches a cabin that has just loaded */
  if(FIRE){ const age=(performance.now()-FIRE.born)/1000;
    if(age<FIRE.add&&active){ FIRE.pts.push([S.lng,S.lat,S.hdg]); fireDraw(); }
    if(age>7){ FIRE=null; fireDraw(); } else { fadeT+=dt; if(fadeT>.08){ fadeT=0; fireFade(Math.min(1,(7-age)/3.5)); } }
    changed=true; }
  if(!FX) return changed;
  since+=dt;
  const on=active&&!off(), v=mph(), charge=on&&T.armed?Math.min(1,Math.max(0,(v-40)/48)):0;
  if(on&&T.armed){ if(v>=88&&!wasFast){ wasFast=true; T.jump(); } else if(v<70) wasFast=false; } else wasFast=false;
  hum(since<1.2?0:charge);
  /* lamps: the lit lenses. Off with the car; brighter after dark and under braking */
  const night=typeof tailOff!=='undefined'&&tailOff.color.r>.7, braking=on&&(S.gas||0)<-.05&&v>1, state=[off(),night,braking].join();
  if(state!==FX.lampState){ FX.lampState=state; changed=true;
    if(FX.lamps.LampF) FX.lamps.LampF.emissiveIntensity=off()?0:night?1.9:.45;
    if(FX.lamps.LampR) FX.lamps.LampR.emissiveIntensity=off()?0:braking?2.6:night?1.2:.4; }
  /* flux bands */
  const t=performance.now()/1000, pulse=charge>0?.75+.25*Math.sin(t*Math.PI*2*(2+9*charge)):1, after=since<3?1-since/3:0;
  const level=Math.max(on?(night?.16:.07):0, charge*pulse, after);
  if(Math.abs(level-FX.core.opacity)>.005){ FX.core.opacity=level; FX.halo.opacity=level*.55; changed=true; }
  /* sparks jumping off the bands near the top of the run */
  sparkT+=dt; crackT+=dt;
  const wild=Math.max(charge>.55?(charge-.55)/.45:0, after);
  if(sparkT>.045){ sparkT=0;
    for(const s of FX.sparks){ const lit=wild>0&&Math.random()<wild*.75; if(!lit&&!s.visible) continue; s.visible=lit; changed=true; if(!lit) continue;
      const p=FX.paths[Math.random()*FX.paths.length|0].getPoint(Math.random()); s.position.set(p.x*(1.02+Math.random()*.14),p.y+(Math.random()-.3)*.22,p.z+(Math.random()-.5)*.2);
      const k=.05+Math.random()*.2*wild; s.scale.set(k,k*(Math.random()<.5?.3:1),1); s.material.opacity=.95; } }
  if(charge>.6&&since>1.5&&crackT>.11){ crackT=0; if(Math.random()<charge) crackle((charge-.6)*2.5); }
  /* the flash round the car, the hot vents, the steam */
  const bo=since<.6?1-since/.6:0; if(Math.abs(bo-FX.burst.material.opacity)>.01){ FX.burst.material.opacity=bo; const k=2+since*9; FX.burst.scale.set(k,k*.7,1); changed=true; }
  const hot=active&&since<9?Math.min(1,(9-since)/6):charge*.35;
  for(const s of FX.vents) if(Math.abs(s.material.opacity-hot*.9)>.01){ s.material.opacity=hot*.9; changed=true; }
  for(const p of FX.steam){
    if(p.life<=0){ if(active&&since>.3&&since<6&&Math.random()<dt*3){ p.life=1; p.s.visible=true; p.s.position.set((Math.random()<.5?1:-1)*(.3+Math.random()*.35),.85+Math.random()*.2,-1.6-Math.random()*.6); } continue; }
    p.life-=dt*.7; p.s.position.y+=dt*.55; p.s.position.z-=dt*.35; const k=.15+(1-p.life)*.75; p.s.scale.set(k,k,1); p.s.material.opacity=Math.max(0,p.life)*.4; if(p.life<=0) p.s.visible=false; changed=true; }
  return changed;
});
}catch(e){ console.warn('time machine',e); } })();
