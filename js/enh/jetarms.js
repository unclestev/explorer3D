/* F/A-18 weapons and radar (owner 2026-12-31: "add more F18 functionality to allow for guns, missles, thrusters and other buttons and
   switches that are suitable for a fighter jet"). The flying, engines and other switches are in js/enh/jet.js.
     Master arm: SAFE (every flight starts there; nothing fires and nothing else appears in the sky), A/A (air-to-air), A/G (air-to-ground).
     A/A: gun, AIM-9 (heat seeker, close), AIM-120 (radar, far). Orange practice drones fly ahead while it is on: nobody is in them.
     A/G: gun, rockets, bombs, with a mark where they will land.
     Flares: for show. Land and stop to reload. No score, no enemy, nothing shoots back (free drive stays free drive).
   Nothing here can harm the town: a hit on the ground is a flash, dust and smoke, never a damaged house, car, tree or person.
   Everything flies in metres east (x) and north (y) of the jet, and above the ground (z); each frame it is moved back by what the jet flew.
   `see()` turns such a place into the car layer's camera space, for the chase and the HUD view alike (J.cam, set in jet.js).
   All smoke and fire is one point cloud (one draw call).
   window.JETARMS = {arm(mode), fire(), next(), target(), flare(), frame(dt,now), clear(), status(), state} */
(()=>{
'use strict';
const D2R=Math.PI/180, G0=9.81, K=500/34, FAR=30000, clamp=(v,a,b)=>v<a?a:v>b?b:v, rnd=(a,b)=>a+Math.random()*(b-a);
const say=(m,ms)=>{ if(typeof toast==='function') toast(m,ms||1800); };
const snd=(f,...a)=>{ if(window.JETSND&&JETSND[f]) try{ JETSND[f](...a); }catch(e){} };
const FULL={gun:578,'AIM-9':4,'AIM-120':4,RKT:14,BOMB:6,flare:30};
const RACK={safe:[],aa:['AIM-9','AIM-120'],ag:['RKT','BOMB']}, NAME={safe:'SAFE',aa:'ARM A/A',ag:'ARM A/G'};
/* v: speed it settles at (m/s), acc, turn (rad/s), cone it can lock in (rad), reach (m), life (s) */
const MSL={'AIM-9':{v:820,acc:420,turn:.9,cone:22*D2R,min:300,reach:8000,life:18},'AIM-120':{v:1200,acc:380,turn:.6,cone:35*D2R,min:900,reach:20000,life:32}};
const A={mode:'safe',pick:{aa:0,ag:0},ammo:Object.assign({},FULL),tgt:null,locked:0,sw:'',rounds:[],msl:[],bombs:[],drones:[],parts:[],gunT:0,spawnT:0,nid:1,firing:false,mark:null,full:true};
const J=()=>JET.state;
const wpn=()=>RACK[A.mode][A.pick[A.mode]]||null;
const inJet=()=>typeof mode!=='undefined'&&mode==='jet';

/* ---------- sums ---------- */
const dirOf=(h,g)=>({x:Math.sin(h)*Math.cos(g),y:Math.cos(h)*Math.cos(g),z:Math.sin(g)});
const len=v=>Math.hypot(v.x,v.y,v.z), dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z;
const jetDir=()=>dirOf(S.hdg*D2R,J().gam);
const angle=(d,p)=>Math.acos(clamp(dot(d,p)/(len(p)||1),-1,1));
/* a place on the jet: r metres right, f forward, u up, turned with its heading, climb and bank */
function onJet(r,f,u){ const j=J(), h=S.hdg*D2R, d=jetDir(), c=Math.cos(j.roll), s=Math.sin(j.roll), up={x:-Math.sin(h)*Math.sin(j.gam),y:-Math.cos(h)*Math.sin(j.gam),z:Math.cos(j.gam)}, rt={x:Math.cos(h),y:-Math.sin(h),z:0};
  const a=r*c+u*s, b=-r*s+u*c; return {x:d.x*f+rt.x*a+up.x*b,y:d.y*f+rt.y*a+up.y*b,z:j.alt+2+d.z*f+up.z*b}; }
/* closest distance between the point p (moving by m this frame) and q (moving by n) */
function near(p,m,q,n){ const x=p.x-q.x,y=p.y-q.y,z=p.z-q.z,a=m.x-n.x,b=m.y-n.y,c=m.z-n.z,L=a*a+b*b+c*c, t=L?clamp(-(x*a+y*b+z*c)/L,0,1):0; return Math.hypot(x+a*t,y+b*t,z+c*t); }
/* where something let go now would come down: speed `add` along the nose on top of the jet's own */
function impact(add){ const j=J(), d=jetDir(), V=j.v+add, vz=d.z*V, t=(vz+Math.sqrt(vz*vz+2*G0*(j.alt+2)))/G0; return {x:d.x*V*t,y:d.y*V*t,z:0,t}; }
/* turn the direction v towards w by at most a */
function steer(v,w,a){ const V=len(v), W=len(w)||1, u={x:v.x/V,y:v.y/V,z:v.z/V}, q={x:w.x/W,y:w.y/W,z:w.z/W}, an=Math.acos(clamp(dot(u,q),-1,1)); if(an<1e-4) return; const k=Math.min(1,a/an);
  const o={x:u.x+(q.x-u.x)*k,y:u.y+(q.y-u.y)*k,z:u.z+(q.z-u.z)*k}, l=len(o)||1; v.x=o.x/l*V; v.y=o.y/l*V; v.z=o.z/l*V; }
/* where to point so that something this fast meets it */
function lead(p,d,speed){ let t=len(p)/speed; for(let i=0;i<3;i++) t=Math.hypot(p.x+d.vx*t,p.y+d.vy*t,p.z+d.vz*t)/speed; return {x:p.x+d.vx*t,y:p.y+d.vy*t,z:p.z+d.vz*t}; }
const rel=q=>({x:q.x,y:q.y,z:q.z-J().alt-2});

/* ---------- smoke and fire ---------- */
const MAXP=900;
/* kind 0 smoke, 1 fire; r0..r1 size in metres; a = how solid */
function puff(p,kind,r0,r1,life,a,v,c){ if(A.parts.length>=MAXP) A.parts.shift(); A.parts.push({x:p.x,y:p.y,z:Math.max(.5,p.z),kind,r0,r1,life,t:0,a,vx:v?v.x:0,vy:v?v.y:0,vz:v?v.z:0,c:c||(kind?[1,.62,.2]:[.62,.6,.58])}); }
function boom(p,big){ const k=big?2:1, n=big?20:12, air=p.z>15;
  for(let i=0;i<n*1.5;i++){ const h=rnd(0,6.28), v=rnd(4,30)*k; puff({x:p.x+rnd(-3,3)*k,y:p.y+rnd(-3,3)*k,z:p.z+rnd(0,5)*k},1,2.5*k,rnd(5,12)*k,rnd(.4,1.5),rnd(.6,.95),{x:Math.sin(h)*v,y:Math.cos(h)*v,z:rnd(air?-22:3,26)*k},[[1,.42,.08],[1,.6,.18],[.85,.25,.05],[1,.85,.5]][i%4]); }
  puff(p,1,8*k,22*k,.22,1,null,[1,.95,.8]);
  for(let i=0;i<n;i++) puff({x:p.x+rnd(-9,9)*k,y:p.y+rnd(-9,9)*k,z:p.z+rnd(0,8)*k},0,5*k,rnd(14,34)*k,rnd(4,big?13:7),.7,{x:rnd(-4,4)*k,y:rnd(-4,4)*k,z:rnd(air?-2:3,9)*k},i%2?[.2,.19,.18]:[.42,.38,.34]);
  const d=Math.hypot(p.x,p.y,p.z-J().alt); snd('boom',d,big); if(d<500&&typeof shake!=='undefined') shake=Math.max(shake,(big?1:.4)*(1-d/500)); }

/* ---------- the switches ---------- */
function arm(m){ if(!inJet()) return; const to=m||{safe:'aa',aa:'ag',ag:'safe'}[A.mode]; if(to===A.mode) return; A.mode=to; A.tgt=null; A.locked=0; A.mark=null; snd('beep');
  if(to!=='aa') A.drones.length=0; else A.spawnT=0;
  say(to==='safe'?'Master arm: safe':to==='aa'?'Master arm: air-to-air. Orange practice drones are up':'Master arm: air-to-ground. The mark shows where it will land',2600); }
function next(){ if(A.mode==='safe') return say('Master arm is on safe'); A.pick[A.mode]=(A.pick[A.mode]+1)%RACK[A.mode].length; A.locked=0; snd('beep'); say(label(wpn())+': '+A.ammo[wpn()]+' left',1200); }
const label=w=>({RKT:'Rockets',BOMB:'Bombs'}[w]||w);
function target(){ if(A.mode!=='aa') return; const l=seen(); if(!l.length){ say('Nothing on the radar: turn around'); return; } const i=l.indexOf(A.tgt); A.tgt=l[(i+1)%l.length]; A.locked=0; snd('beep'); }
/* drones the radar can see, nearest to the nose first */
function seen(){ const d=jetDir(); return A.drones.map(q=>({q,p:rel(q)})).filter(o=>len(o.p)<26000&&angle(d,o.p)<60*D2R).sort((a,b)=>angle(d,a.p)-angle(d,b.p)).map(o=>o.q); }
function fire(){ if(!inJet()) return; const w=wpn(), j=J(); if(!w) return say('Master arm is on safe',1400); if(j.phase!=='air') return say('Take off first');
  if(!A.ammo[w]){ snd('empty'); return say(label(w)+': none left. Land and stop to reload'); }
  A.ammo[w]--; A.full=false; const d=jetDir(), side=A.ammo[w]%2?1:-1;
  if(w==='BOMB'){ const p=onJet(side*2.2,-.5,-1.2); A.bombs.push(Object.assign(p,{vx:d.x*j.v,vy:d.y*j.v,vz:d.z*j.v,t:0})); snd('drop'); return; }
  const m=MSL[w], p=onJet(side*(m?5.2:3.4),0,-.6), go=m?j.v+25:j.v+260; let t=null;
  if(m&&A.tgt&&A.locked>=1) t=A.tgt; else if(m) say('No lock: it flies straight on',1300);
  A.msl.push(Object.assign(p,{vx:d.x*go,vy:d.y*go,vz:d.z*go,m:m||null,tgt:t,t:0,life:m?m.life:7,smoke:0})); snd('launch',!!m); }
function flare(){ if(!inJet()) return; if(J().phase!=='air') return say('Take off first'); if(!A.ammo.flare){ snd('empty'); return say('No flares left. Land and stop to reload'); }
  A.full=false; const j=J(), d=jetDir(), n=Math.min(6,A.ammo.flare); A.ammo.flare-=n; snd('flare');
  for(let i=0;i<n;i++){ const s=i%2?1:-1, p=onJet(s*1.2,-4,-.8), q=onJet(s*1.2+s*rnd(14,34),-4,-.8-rnd(6,20)); A.bombs.push(Object.assign(p,{flare:true,t:-i*.05,vx:d.x*j.v*.8+(q.x-p.x),vy:d.y*j.v*.8+(q.y-p.y),vz:d.z*j.v*.8+(q.z-p.z)})); } }

/* ---------- each frame ---------- */
const HELD=id=>!!(window.CTRL&&CTRL.held(id));
let touchGun=false;
function drone(){ const j=J(), h=S.hdg*D2R+rnd(-.6,.6), r=rnd(3500,7000), z=clamp(j.alt+rnd(-300,500),500,9000), go=S.hdg*D2R+rnd(-1.1,1.1);
  A.drones.push({id:A.nid++,x:Math.sin(h)*r,y:Math.cos(h)*r,z,h:go,v:rnd(130,175),bank:0,turn:rnd(-.05,.05),turnT:rnd(4,10),hp:4,vx:0,vy:0,vz:0}); }
function kill(q){ const i=A.drones.indexOf(q); if(i<0) return; A.drones.splice(i,1); boom(q,true); A.spawnT=10; if(A.tgt===q){ A.tgt=null; A.locked=0; } say('🎯 Good hit',1500); }
function move(dt){ const j=J(), d=jetDir(), mx=d.x*j.v*dt, my=d.y*j.v*dt;       /* everything stays where it is while the jet flies on */
  for(const l of [A.rounds,A.msl,A.bombs,A.drones,A.parts]) for(const q of l){ q.x-=mx; q.y-=my; }
  /* drones: gentle turns; far behind = a new one ahead */
  for(const q of A.drones){ q.turnT-=dt; if(q.turnT<0){ q.turn=rnd(-.09,.09); q.turnT=rnd(5,12); } q.h+=q.turn*dt; q.bank+=(Math.atan(q.turn*q.v/G0)-q.bank)*Math.min(1,dt); q.vx=Math.sin(q.h)*q.v; q.vy=Math.cos(q.h)*q.v; q.x+=q.vx*dt; q.y+=q.vy*dt; }
  A.drones=A.drones.filter(q=>Math.hypot(q.x,q.y)<28000); if(A.tgt&&!A.drones.includes(A.tgt)) A.tgt=null;
  if(A.mode==='aa'&&j.phase==='air'&&j.alt>120&&A.drones.length<3&&(A.spawnT-=dt)<=0){ drone(); A.spawnT=A.drones.length<3?.5:0; }
  /* gun: 100 rounds a second, one in four drawn. Close to the right aim, the rounds go where the drone will be */
  A.firing=(HELD('jetGun')||touchGun)&&A.mode!=='safe'&&j.phase==='air'&&A.ammo.gun>0;
  if(A.firing){ A.full=false; A.gunT+=dt; let aim=d; if(A.tgt){ const w=lead(rel(A.tgt),A.tgt,1000+j.v); if(angle(d,w)<2.6*D2R){ const l=len(w); aim={x:w.x/l,y:w.y/l,z:w.z/l}; } }
    while(A.gunT>0){ A.gunT-=.04; A.ammo.gun=Math.max(0,A.ammo.gun-4); const p=onJet(0,8,.9), V=1000+j.v, s=.0022; A.rounds.push(Object.assign(p,{vx:(aim.x+rnd(-s,s))*V,vy:(aim.y+rnd(-s,s))*V,vz:(aim.z+rnd(-s,s))*V,t:0})); }
    if(!A.ammo.gun) say('Gun empty. Land and stop to reload'); } else A.gunT=0;
  for(const q of A.rounds){ q.t+=dt; q.vz-=G0*dt; const m={x:q.vx*dt,y:q.vy*dt,z:q.vz*dt}; for(const e of A.drones) if(near(q,m,e,{x:e.vx*dt,y:e.vy*dt,z:0})<9){ q.t=9; puff(e,1,2,7,.25,.9); if(--e.hp<=0) kill(e); break; }
    if(q.t<9&&q.z+m.z<=0){ const k=q.z/Math.max(.01,-m.z); puff({x:q.x+m.x*k,y:q.y+m.y*k,z:1},0,1.5,rnd(5,9),rnd(.8,1.6),.55,{x:0,y:0,z:5},[.55,.5,.42]); q.t=9; } q.x+=m.x; q.y+=m.y; q.z+=m.z; }
  A.rounds=A.rounds.filter(q=>q.t<3);
  /* missiles and rockets */
  for(const q of A.msl){ q.t+=dt; const v={x:q.vx,y:q.vy,z:q.vz}; let V=len(v);
    if(q.m){ if(q.tgt&&!A.drones.includes(q.tgt)) q.tgt=null; if(q.tgt&&q.t>.35){ const p={x:q.tgt.x-q.x,y:q.tgt.y-q.y,z:q.tgt.z-q.z}; steer(v,lead(p,q.tgt,V),q.m.turn*dt*(q.t>q.life*.7?1.6:1)); } const top=Math.max(q.m.v,J().v+300); V+=clamp(top-V,-60*dt,q.m.acc*dt); }
    else { V=Math.min(V+300*dt,900); v.z-=G0*dt; }
    const l=len(v); q.vx=v.x/l*V; q.vy=v.y/l*V; q.vz=v.z/l*V; const m={x:q.vx*dt,y:q.vy*dt,z:q.vz*dt};
    for(const e of A.drones) if(near(q,m,e,{x:e.vx*dt,y:e.vy*dt,z:0})<(q.m?14:9)){ kill(e); q.t=99; break; }
    if(q.t<99&&q.z+m.z<=0){ const k=q.z/Math.max(.01,-m.z); boom({x:q.x+m.x*k,y:q.y+m.y*k,z:1},!!q.m); q.t=99; continue; }
    const gap=q.m?14:18, n=Math.min(6,Math.floor((q.smoke+=V*dt)/gap)); if(n){ q.smoke%=gap; for(let i=0;i<n;i++){ const k=i/n; puff({x:q.x+m.x*k,y:q.y+m.y*k,z:q.z+m.z*k},0,.6,q.m?4.5:2.6,q.m?2.6:1.3,.5,null,[.86,.86,.88]); } }
    q.x+=m.x; q.y+=m.y; q.z+=m.z; }
  A.msl=A.msl.filter(q=>q.t<q.life);
  /* bombs fall, flares burn */
  for(const q of A.bombs){ q.t+=dt; if(q.t<0){ continue; } if(q.flare){ const k=Math.exp(-dt*.9); q.vx*=k; q.vy*=k; q.vz=q.vz*k-G0*dt*.8; if(Math.random()<dt*24) puff(q,0,.8,5,2.4,.35,null,[.8,.8,.8]); puff(q,1,2.2,1,.09,1,null,[1,.9,.65]); } else q.vz-=G0*dt;
    q.x+=q.vx*dt; q.y+=q.vy*dt; q.z+=q.vz*dt; if(q.z<=0){ if(!q.flare) boom({x:q.x,y:q.y,z:1},true); q.t=99; } }
  A.bombs=A.bombs.filter(q=>q.t<(q.flare?3.5:60));
  for(const q of A.parts){ q.t+=dt; const k=Math.exp(-dt*1.4); q.vx*=k; q.vy*=k; q.vz*=q.kind?k:Math.exp(-dt*.35); q.x+=q.vx*dt; q.y+=q.vy*dt; q.z=Math.max(.5,q.z+q.vz*dt); } A.parts=A.parts.filter(q=>q.t<q.life); }
function radar(dt){ const w=wpn(), m=MSL[w], j=J(); A.mark=null;
  if(A.mode==='ag'&&j.phase==='air'){ const p=impact(w==='BOMB'?0:640); if(p.t<40&&Math.hypot(p.x,p.y)<12000) A.mark=p; }
  if(A.mode!=='aa'){ A.tgt=null; A.locked=0; return; }
  if(A.tgt&&(len(rel(A.tgt))>26000||angle(jetDir(),rel(A.tgt))>75*D2R)){ A.tgt=null; A.locked=0; } if(!A.tgt){ A.tgt=seen()[0]||null; A.locked=0; }
  if(!A.tgt||!m){ A.locked=0; return; } const p=rel(A.tgt), r=len(p), ok=r>m.min&&r<m.reach&&angle(jetDir(),p)<m.cone, was=A.locked>=1; A.locked=ok?Math.min(1,A.locked+dt/.8):0; if(!was&&A.locked>=1) snd('lock'); }
function frame(dt,now){ dt=Math.min(dt,.4); const j=J();
  /* a switch that stays put (the AV8R's mode switch): its position is the master arm; a change counts, so P still works next to it */
  if(!(window.CTRL&&CTRL.paused)){ const sw=HELD('jetSwAA')?'aa':HELD('jetSwAG')?'ag':'safe'; if(A.sw===''?sw!=='safe':sw!==A.sw) arm(sw); A.sw=sw; }
  for(let i=0,n=Math.max(1,Math.ceil(dt/.05-1e-6));i<n;i++) move(dt/n); radar(dt);
  if(j.phase==='ground'&&j.v<1&&!A.full){ A.ammo=Object.assign({},FULL); A.full=true; snd('servo'); say('Reloaded',1500); }
  if(typeof THREE!=='undefined'){ draw(now); buttons(); } }
function status(){ const w=wpn(), o=[]; if(A.mode!=='safe'){ o.push(NAME[A.mode],label(w)+' '+A.ammo[w],'GUN '+A.ammo.gun); if(A.locked>=1) o.push('LOCK'); } return o; }
function clear(){ for(const k of ['rounds','msl','bombs','drones','parts']) A[k].length=0; Object.assign(A,{mode:'safe',tgt:null,locked:0,mark:null,sw:'',firing:false,full:true,ammo:Object.assign({},FULL)}); touchGun=false; if(gfx){ gfx.group.visible=false; gfx.cv.style.display='none'; } if(panel) panel.className=''; }

/* ---------- drawing ---------- */
let gfx=null;
function build(){ const group=new THREE.Group(); camera.add(group);
  const pg=new THREE.BufferGeometry(), at=(n,k)=>{ const a=new THREE.BufferAttribute(new Float32Array(n*k),k); a.setUsage(THREE.DynamicDrawUsage); return a; };
  pg.setAttribute('position',at(MAXP,3)); pg.setAttribute('look',at(MAXP,4)); pg.setAttribute('px',at(MAXP,2));
  const pm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendEquation:THREE.AddEquation,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,
    vertexShader:'attribute vec4 look; attribute vec2 px; varying vec4 c; varying float f; void main(){ c=look; f=px.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); gl_PointSize=px.x; }',
    fragmentShader:'varying vec4 c; varying float f; void main(){ float r=length(gl_PointCoord-.5)*2.; float a=c.a*pow(max(0.,1.-r*r),mix(1.1,1.7,f)); gl_FragColor=vec4(c.rgb*a,a*(1.-f*.35)); }'});
  const pts=new THREE.Points(pg,pm); pts.frustumCulled=false; pts.renderOrder=6; group.add(pts);
  const lg=new THREE.BufferGeometry(); lg.setAttribute('position',at(400,3)); const lines=new THREE.LineSegments(lg,new THREE.LineBasicMaterial({color:0xffc65a,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false})); lines.frustumCulled=false; lines.renderOrder=7; group.add(lines);
  const mat=c=>new THREE.MeshPhongMaterial({color:c,specular:0x222222}), cyl=(r0,r1,l,m,z)=>{ const o=new THREE.Mesh(new THREE.CylinderGeometry(r0,r1,l,10),m); o.rotation.x=-Math.PI/2; o.position.z=z||0; return o; }, box=(x,y,z,m,py,pz)=>{ const o=new THREE.Mesh(new THREE.BoxGeometry(x,y,z),m); o.position.set(0,py||0,pz||0); return o; };
  const grey=mat(0xd5d8da), dark=mat(0x55605a), orange=mat(0xff6a13), black=mat(0x24272a);           /* noses point to -z */
  const missile=()=>{ const g=new THREE.Group(); g.add(cyl(.09,.09,3,grey),cyl(0,.09,.4,black,-1.7),box(.7,.02,.35,grey,0,1.25),box(.02,.7,.35,grey,0,1.25)); return g; };
  const bomb=()=>{ const g=new THREE.Group(); g.add(cyl(.18,.18,1.3,dark),cyl(0,.18,.5,dark,-.9),cyl(.18,.06,.5,dark,.9),box(.55,.03,.35,dark,0,1),box(.03,.55,.35,dark,0,1)); return g; };
  const drn=()=>{ const g=new THREE.Group(); g.add(cyl(.45,.45,6,orange),cyl(0,.45,1.3,black,-3.65),cyl(.45,.25,1.2,orange,3.6),box(5.4,.1,1.3,orange,0,.4),box(2.4,.08,.8,orange,.2,3.4),box(.1,1.3,1,orange,.8,3.4),cyl(.28,.28,2.2,black,.6)); g.children[6].position.y=-.6; return g; };
  const pool=(make,n)=>{ const l=[]; for(let i=0;i<n;i++){ const o=make(); o.visible=false; group.add(o); l.push(o); } return l; };
  const cv=document.createElement('canvas'); cv.id='jetSight'; cv.style.cssText='position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:6;display:none'; document.body.appendChild(cv);
  gfx={group,pg,lg,pts,lines,msl:pool(missile,16),bomb:pool(bomb,8),drn:pool(drn,3),cv,q:new THREE.Quaternion(),q2:new THREE.Quaternion()}; }
/* a place in the world -> camera space, and how much smaller to draw it (far things are pulled in, with the same size on the screen) */
let C=null;
function eye(){ const c=J().cam; C=Object.assign({sb:Math.sin(c.b*D2R),cb:Math.cos(c.b*D2R),sd:Math.sin(c.d),cd:Math.cos(c.d),sr:Math.sin(c.roll),cr:Math.cos(c.roll),alt:J().alt+2},c); }
function see(q){ const f=q.x*C.sb+q.y*C.cb+C.back, r=q.x*C.cb-q.y*C.sb, u=q.z-C.alt-C.up, Y=f*C.sd+u*C.cd, Z=-f*C.cd+u*C.sd; let k=K; const L=Math.hypot(r,Y,Z)*K; if(L>FAR) k*=FAR/L;
  return {x:(r*C.cr-Y*C.sr)*C.mag*k,y:(r*C.sr+Y*C.cr)*C.mag*k,z:Z*k,k}; }
const AX={}; function pose(o,q,h,g,b){ const p=see(q); if(p.z>-12){ o.visible=false; return; } if(!AX.x){ AX.x=new THREE.Vector3(1,0,0); AX.y=new THREE.Vector3(0,1,0); AX.z=new THREE.Vector3(0,0,1); }
  o.visible=true; o.position.set(p.x,p.y,p.z); o.scale.setScalar(p.k*C.mag); const Q=gfx.q, R=gfx.q2; Q.setFromAxisAngle(AX.z,C.roll).multiply(R.setFromAxisAngle(AX.x,C.d)).multiply(R.setFromAxisAngle(AX.y,-(h-C.b*D2R))).multiply(R.setFromAxisAngle(AX.x,g)); if(b) Q.multiply(R.setFromAxisAngle(AX.z,-b)); o.quaternion.copy(Q); }
const fill=(pool,list,f)=>pool.forEach((o,i)=>{ const q=list[i]; if(q) f(o,q); else o.visible=false; });
function draw(now){ const busy=A.parts.length||A.rounds.length||A.msl.length||A.bombs.length||A.drones.length||A.mode!=='safe'; if(!busy){ if(gfx){ gfx.group.visible=false; gfx.cv.style.display='none'; } return; }
  if(!J().cam) return; if(!gfx) build(); eye(); const g=gfx, H=innerHeight, fp=.5*H/Math.tan(18.435*D2R), pr=renderer.getPixelRatio(), dim=1-.72*(window.ATMOS?ATMOS.k:0); g.group.visible=true;
  fill(g.drn,A.drones,(o,q)=>pose(o,q,q.h,0,q.bank)); const way=(o,q)=>pose(o,q,Math.atan2(q.vx,q.vy),Math.atan2(q.vz,Math.hypot(q.vx,q.vy)));
  fill(g.msl,A.msl,way); fill(g.bomb,A.bombs.filter(q=>!q.flare),way);
  /* smoke first, fire over it; missiles' motors and the gun's flash are fire for one frame */
  const P=g.pg.attributes, pos=P.position.array, col=P.look.array, px=P.px.array; let n=0;
  const add=(q,r,c,a,fire)=>{ if(n>=MAXP) return; const p=see(q); if(p.z>-12) return; const size=2*r*p.k*C.mag/-p.z*fp*pr; if(size<.4) return; pos[n*3]=p.x; pos[n*3+1]=p.y; pos[n*3+2]=p.z; const l=fire?1:dim; col[n*4]=c[0]*l; col[n*4+1]=c[1]*l; col[n*4+2]=c[2]*l; col[n*4+3]=a; px[n*2]=Math.min(size,900); px[n*2+1]=fire?1:0; n++; };
  for(const kind of [0,1]) for(const q of A.parts) if(q.kind===kind){ const t=q.t/q.life; add(q,q.r0+(q.r1-q.r0)*Math.sqrt(t),q.c,q.a*(kind?1-t:Math.min(1,t*12)*(1-t)),kind); }
  for(const q of A.msl) add({x:q.x-q.vx*.002,y:q.y-q.vy*.002,z:q.z-q.vz*.002},q.m?2.2:1.3,[1,.8,.5],1,1);
  if(A.firing&&J().view!=='hud'&&now%60<34) add(onJet(0,8.8,.9),.75,[1,.8,.4],.9,1);
  g.pg.setDrawRange(0,n); for(const k in P) P[k].needsUpdate=true; g.pts.visible=n>0;
  const lp=g.lg.attributes.position, la=lp.array; let m=0; for(const q of A.rounds){ if(m>=398) break; const V=Math.hypot(q.vx,q.vy,q.vz), e=Math.min(26,q.t*V)/V, a=see(q), b=see({x:q.x-q.vx*e,y:q.y-q.vy*e,z:q.z-q.vz*e}); if(a.z>-12||b.z>-12) continue; la.set([a.x,a.y,a.z,b.x,b.y,b.z],m*3); m+=2; }
  g.lg.setDrawRange(0,m); lp.needsUpdate=true; g.lines.visible=m>0;
  sight(now,fp); }
/* the green symbols: target box, where to aim the gun, where a bomb will land, what is selected */
function sight(now,fp){ const cv=gfx.cv, W=innerWidth, H=innerHeight, r=Math.min(2,devicePixelRatio||1), on=A.mode!=='safe'; cv.style.display=on?'block':'none'; if(!on) return;
  if(cv.width!==Math.round(W*r)||cv.height!==Math.round(H*r)){ cv.width=Math.round(W*r); cv.height=Math.round(H*r); } const x=cv.getContext('2d'); x.setTransform(r,0,0,r,0,0); x.clearRect(0,0,W,H);
  const s=Math.max(5,Math.min(W,H)/100), hud=J().view==='hud', at=q=>{ const p=see(q); return p.z>-12?null:{x:W/2+p.x/-p.z*fp,y:H/2-p.y/-p.z*fp}; }, d=jetDir(), w=wpn();
  x.strokeStyle=x.fillStyle='#4dff88'; x.lineWidth=1.8; x.font='600 '+Math.max(12,2*s)+'px ui-monospace,Consolas,monospace'; x.textAlign='center'; x.textBaseline='middle'; x.shadowColor='rgba(0,0,0,.8)'; x.shadowBlur=3;
  const line=(...p)=>{ x.beginPath(); x.moveTo(p[0],p[1]); for(let i=2;i<p.length;i+=2) x.lineTo(p[i],p[i+1]); x.stroke(); }, ring=(p,R)=>{ x.beginPath(); x.arc(p.x,p.y,R,0,7); x.stroke(); };
  const far=v=>({x:v.x*3000,y:v.y*3000,z:v.z*3000+J().alt+2}), nose=at(far(d));
  if(nose&&J().phase==='air'){ line(nose.x-2.4*s,nose.y,nose.x-.8*s,nose.y); line(nose.x+.8*s,nose.y,nose.x+2.4*s,nose.y); line(nose.x,nose.y-2.4*s,nose.x,nose.y-.8*s); }
  if(A.tgt){ const p=rel(A.tgt), R=len(p), a=at(A.tgt), m=MSL[w], lk=A.locked>=1; const out=!a||a.x<20||a.x>W-20||a.y<10||a.y>H-20;
    if(!out){ const b=2.6*s; if(lk){ x.save(); x.translate(a.x,a.y); x.rotate(Math.PI/4); x.strokeRect(-b,-b,2*b,2*b); x.restore(); } x.strokeRect(a.x-b,a.y-b,2*b,2*b); x.fillText((R/1852).toFixed(1)+' NM',a.x,a.y+b+2.4*s);
      if(lk&&now%500<320) x.fillText('SHOOT',a.x,a.y-b-2.6*s); else if(!lk&&m&&R>m.reach) x.fillText('TOO FAR',a.x,a.y-b-2.6*s); else if(!lk&&m&&R<m.min) x.fillText('USE GUN',a.x,a.y-b-2.6*s); }
    else { const h=Math.atan2(p.x,p.y)-S.hdg*D2R, side=Math.sin(h)>0?1:-1, y=H/2; line(W/2+side*22*s,y-2*s,W/2+side*25*s,y,W/2+side*22*s,y+2*s); x.fillText('TARGET',W/2+side*22*s,y+4.4*s); }
    if(R<1800){ const v=lead(p,A.tgt,1000+J().v), q=at({x:v.x,y:v.y,z:v.z+J().alt+2}); if(q){ ring(q,1.7*s); x.fillRect(q.x-1.5,q.y-1.5,3,3); if(angle(d,v)<2.6*D2R) x.fillText('GUN',q.x+4.2*s,q.y); } } }
  if(A.mark){ const p=at(A.mark); if(p){ ring(p,2.2*s); x.fillRect(p.x-2,p.y-2,4,4); if(nose) line(nose.x,nose.y+s,p.x,p.y-2.2*s); x.fillText(A.mark.t.toFixed(0)+' s',p.x+5*s,p.y); } }
  if(hud){ const X=W/2-Math.min(34*s,W*.36), Y=H/2+9*s; [NAME[A.mode],label(w).toUpperCase()+' '+A.ammo[w],'GUN '+A.ammo.gun,'FLR '+A.ammo.flare].forEach((t,i)=>x.fillText(t,X,Y+i*3*s)); } }

/* ---------- on-screen buttons (phones, and a mouse) ---------- */
let panel=null, sig='', more=false;
function buttons(){ if(!panel){ const css=document.createElement('style'); css.textContent='#jetArms{position:fixed;left:calc(env(safe-area-inset-left) + 12px);top:50%;transform:translateY(-50%);z-index:9;display:none;grid-template-columns:repeat(2,58px);gap:6px}body.jet #jetArms{display:grid}body.jet.wheel #jetArms,body.jet.joyfly #jetArms{display:none}'+
      '#jetArms button{height:42px;border-radius:10px;border:1px solid rgba(255,255,255,.16);background:rgba(8,16,28,.72);color:#fff;font:700 12px system-ui,Arial;touch-action:none;padding:0;cursor:pointer;-webkit-user-select:none;user-select:none}#jetArms button.hot{background:#b91c1c}#jetArms button.on{background:#15803d}@media (max-height:480px){#jetArms{grid-template-columns:repeat(4,56px);left:auto;right:calc(env(safe-area-inset-right) + 12px);top:58px;transform:none;direction:rtl}#jetArms button{height:34px}}'; document.head.appendChild(css);
    panel=document.createElement('div'); panel.id='jetArms'; document.body.appendChild(panel);
    const act={arm:()=>arm(),fire,next,target,flare,more:()=>{ more=!more; },burner:()=>JET.burner(),brake:()=>JET.speedbrake(),flaps:()=>JET.flaps(),hook:()=>JET.hook(),ap:()=>JET.ap(),lights:()=>JET.lights()};
    panel.addEventListener('pointerdown',e=>{ e.stopPropagation(); const b=e.target.closest('button'); if(!b) return; e.preventDefault(); if(b.dataset.a==='gun'){ touchGun=true; } else act[b.dataset.a](); });
    for(const t of ['pointerup','pointercancel']) addEventListener(t,()=>{ touchGun=false; }); panel.addEventListener('click',e=>e.stopPropagation()); panel.addEventListener('contextmenu',e=>e.preventDefault()); }
  document.body.classList.toggle('joyfly',!!(window.JOY&&JOY.out.used)); const j=J(), hot=A.mode!=='safe', w=wpn();
  const l=[['arm',hot?NAME[A.mode].slice(4)+' ⚠':'ARM',hot?'hot':'','Master arm: safe / air-to-air / air-to-ground (P)'],['more',more?'LESS':'MORE','','More switches']];
  if(hot) l.push(['gun','GUN','','Gun, hold (F)'],['fire',w==='BOMB'?'DROP':'FIRE',A.locked>=1?'on':'','Launch (G)'],['next',{'AIM-9':'AIM-9','AIM-120':'AIM-120',RKT:'ROCKET',BOMB:'BOMB'}[w],'','Next weapon (Q)'],['flare','FLARE','','Flares (X)']); if(A.mode==='aa') l.push(['target','TARGET','','Next target (R)']);
  if(more) l.push(['burner','BURNER',j.abBtn?'on':'','Afterburners (B)'],['brake','AIR BRK',j.brkOn?'on':'','Speed brake (O)'],['flaps',['FLAPS','FLAPS ½','FLAPS ▼'][j.flap],j.flap?'on':'','Flaps (J)'],['hook','HOOK',j.hook?'on':'','Arresting hook (H)'],['ap','AUTO',j.ap?'on':'','Autopilot (U)'],['lights','LIGHTS',j.lights?'on':'','Outside lights (Y)']);
  const q=JSON.stringify(l); if(q===sig) return; sig=q; panel.innerHTML=l.map(([a,t,c,n])=>`<button data-a="${a}" class="${c}" title="${n}">${t}</button>`).join(''); }

window.JETARMS={arm,fire,next,target,flare,frame,clear,status,state:A,FULL,MSL,impact,see:q=>{ eye(); return see(q); }};
})();
