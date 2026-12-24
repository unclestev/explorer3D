/* Shoppers' cars at the Meijer stores (owner 2026-12-24: "make people actually drive to Meijer and park and walk in the store and have it sometimes
   be busy ... and make me pick if I want it busy"). The lot is as full as the setting says (Normal about a third of the stalls near the front, Busy nearly full), with cars still coming and going. Stage 1 of 3 (the other two: the shoppers walking to the doors, and shopping carts).
   Near a Meijer, cars come off a road, drive into the lot, park in a free stall close to the front, stay a while (the time the shoppers would
   spend inside) and back out and leave. How many is ⚙️ Places → Meijer crowd: Quiet (none) / Normal / Busy (localStorage 'ydBusy', default Normal,
   the owner's pick). Nothing here is scored or can go wrong for the player: no penalty, no mission. These cars are light drawings in the car layer
   like the traffic ones (js/enh/vehicles.js models, varied paint), not part of the traffic graph, so the traffic switch (⚙️ Driving) turns them off too.
   They give way to your vehicle but are not solid yet (you can drive through one): the traffic's solidity lives in js/game.js and would need these added.
   window.SHOPPERS = {level, set, state} */
(()=>{
'use strict';
const {safe,onReady,onTick}=YD;
const LV=['quiet','normal','busy'], KEY='ydBusy', CAP={quiet:0,normal:4,busy:10}, GAP={normal:[8,18],busy:[2.5,6]}, DWELL={normal:[40,110],busy:[25,70]};
let lvl='normal'; try{ const v=localStorage.getItem(KEY); if(LV.includes(v)) lvl=v; }catch(e){}
const C={cars:[],group:null,site:null,next:0,rnd:(()=>{ let s=Math.floor(Math.random()*1e9)|1; return ()=>((s=(s*1664525+1013904223)>>>0)/4294967296); })()};
const rr=(a,b)=>a+(b-a)*C.rnd(), xy=(lng,lat)=>[lng*MLNG,lat*MLAT], wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const traffOn=()=>{ const T=window.TRAFFIC&&TRAFFIC.state; return !T||T.on!==false; };
const flies=()=>{ try{ return typeof flying==='function'&&flying(); }catch(e){ return false; } };

/* ---------- where: the nearest Meijer with a lot beside it ---------- */
function findSite(){
  const st=window.STORES, P=window.PARKING; if(!st||!st.list||!P) return null; const kx=111320*Math.cos(S.lat*Math.PI/180);
  let best=null, bd=1e9; for(const s of st.list){ if(s.brand!=='Meijer') continue; const d=Math.hypot((s.cx-S.lng)*kx,(s.cy-S.lat)*111320); if(d<bd){ bd=d; best=s; } }
  if(!best||bd>360) return null;
  const stalls=P.stalls; if(!stalls||!stalls.length) return null;
  /* the front: where the tower doors are (stores.js ents), else the store's middle */
  let fl=[best.cx,best.cy]; const r=best.rec; if(r&&r.ents&&r.ents.length&&r.kx){ let sx=0, sy=0; for(const e of r.ents){ const F=e.E; sx+=F.a[0]+F.ux*e.sm+F.nx*(e.TD||0); sy+=F.a[1]+F.uy*e.sm+F.ny*(e.TD||0); } sx/=r.ents.length; sy/=r.ents.length; fl=[r.cx+sx/r.kx,r.cy+sy/r.ky]; }
  const F=xy(fl[0],fl[1]), near=[];
  for(const q of stalls){ const p=xy(q.lng,q.lat), d=Math.hypot(p[0]-F[0],p[1]-F[1]); if(d<14||d>135) continue; if(st.meijerAt&&st.meijerAt(q.lng,q.lat)) continue; near.push({q,p,d}); }
  if(near.length<6) return null; near.sort((a,b)=>a.d-b.d);
  return {s:best,front:F,stalls:near.slice(0,160)}; }

/* ---------- a road to come in from ---------- */
function roadPoint(target){
  const G=window.roadGeo||(typeof roadGeo!=='undefined'?roadGeo:null); if(!G||!G.segs||!G.segs.length) return null;
  const kx=111320*Math.cos(G.lat*Math.PI/180), cand=[];
  for(const sg of G.segs){ const mx=(sg[0]+sg[2])/2, my=(sg[1]+sg[3])/2, p=xy(G.lng+mx/kx,G.lat+my/111320), d=Math.hypot(p[0]-target[0],p[1]-target[1]); if(d>55&&d<190&&sg[4]<=12) cand.push({p,d}); }
  if(!cand.length) return null; cand.sort((a,b)=>Math.abs(a.d-110)-Math.abs(b.d-110)); const c=cand[Math.floor(C.rnd()*Math.min(8,cand.length))]; return c.p; }

const key=q=>q.lng.toFixed(6)+','+q.lat.toFixed(6);
const hs=q=>{ let h=Math.imul(Math.round(q.lng*1e6)|0,73856093)^Math.imul(Math.round(q.lat*1e6)|0,19349663); h^=h>>>13; h=Math.imul(h,1274126177); return ((h^(h>>>16))>>>0)/4294967296; };   /* the same stalls are full every time: seeded by the stall, never Math.random */
const FILL={quiet:0,normal:.3,busy:.92}, PCAP=()=>[14,30,56][Math.max(0,Math.min(2,gfx('traf')))];
const moving=()=>C.cars.filter(c=>!c.fixed);
/* the lot's standing cars: how full it is follows the setting (Normal about a third, Busy nearly full); the nearest stalls first, up to what the graphics level can draw */
function syncFixed(){
  const want=new Map(); if(C.site&&lvl!=='quiet'){ const cap=PCAP(), f=FILL[lvl]||0; let n=0; for(const o of C.site.stalls){ if(n>=cap) break; if(hs(o.q)<f){ want.set(key(o.q),o); n++; } } }
  for(const c of C.cars.slice()) if(c.fixed&&!want.has(c.key)) drop(c);
  const have=new Set(C.cars.filter(c=>c.fixed).map(c=>c.key)); let made=0;
  for(const [k,o] of want){ if(have.has(k)||made>=6) continue; if(C.cars.some(c=>!c.fixed&&c.stall&&key(c.stall)===k)) continue;   /* a few at a time, so the frame never stalls */
    const into=o.q.into*Math.PI/180; C.cars.push({mesh:mesh(),fixed:true,key:k,stall:o.q,x:o.p[0],y:o.p[1],hd:into,v:0,st:'park',fade:0,t:0,legs:[],k:0,dwell:1e9}); made++; } }

/* ---------- a car ---------- */
/* shoppers drive ordinary cars: never the garbage trucks or the snow plow (anything over 6.5 m); a shuffled bag keeps the mix of models */
let bag=[];
const pickCar=()=>{ const R=YD.VEH.REAL; if(!bag.length){ bag=Object.keys(R).filter(k=>R[k].len<6.5&&!R[k].snow); for(let i=bag.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [bag[i],bag[j]]=[bag[j],bag[i]]; } } return bag.pop(); };
const mesh=()=>{ const k=YD.VEH.REAL&&YD.VEH.buildReal?pickCar():null, col=k?YD.VEH.REAL[k].colors[Math.floor(Math.random()*YD.VEH.REAL[k].colors.length)]:0, g=k?YD.VEH.buildReal(k,col,shadow.material):YD.VEH.build(shadow.material); g.visible=false; C.group.add(g); return g; };
function arrive(){
  if(moving().length>=CAP[lvl]||!C.site) return false;
  const free=C.site.stalls.filter(o=>!C.cars.some(c=>c.stall&&key(c.stall)===key(o.q))); if(!free.length) return false;
  const o=free[Math.floor(Math.pow(C.rnd(),1.6)*free.length)], q=o.q, into=q.into*Math.PI/180, ax=Math.sin(into), ay=Math.cos(into);
  const appr=[o.p[0]-ax*7,o.p[1]-ay*7], from=roadPoint(appr); if(!from) return false;
  const c={mesh:mesh(),stall:q,x:from[0],y:from[1],hd:Math.atan2(appr[0]-from[0],appr[1]-from[1]),v:0,st:'in',fade:0,t:0,
    legs:[{p:appr.slice(),v:6},{p:o.p.slice(),v:2.2}],k:0,home:from.slice(),appr:appr.slice(),into,dwell:rr(...DWELL[lvl]||DWELL.normal)};
  C.cars.push(c); return true; }
function leave(c){ c.st='out'; c.k=0; c.legs=[{p:c.appr.slice(),v:1.6,rev:true},{p:c.home.slice(),v:6}]; }
function drop(c){ C.group.remove(c.mesh); const i=C.cars.indexOf(c); if(i>=0) C.cars.splice(i,1); }

function step(c,dt,px,py){
  const SU=SPEEDUP||1; c.t+=dt; c.fade=Math.min(1,c.fade+dt*2); if(c.fixed) return false;
  if(c.st==='park'){ if(c.t>c.dwell) leave(c); else return false; }
  const L=c.legs[c.k]; if(!L){ if(c.st==='in'){ c.st='park'; c.t=0; c.hd=c.into; c.v=0; return false; } c.dead=true; return false; }
  const dx=L.p[0]-c.x, dy=L.p[1]-c.y, d=Math.hypot(dx,dy);
  /* give way: to your vehicle, and to a car just ahead of this one */
  let slow=1; const h=L.rev?c.hd+Math.PI:Math.atan2(dx,dy), sx=Math.sin(h), cy=Math.cos(h);
  const vs=[[px,py,7]]; for(const o of C.cars) if(o!==c) vs.push([o.x,o.y,5.5]);
  for(const [ox,oy,R] of vs){ const f=(ox-c.x)*sx+(oy-c.y)*cy, s=Math.abs((ox-c.x)*cy-(oy-c.y)*sx); if(f>0&&f<R&&s<2.4){ slow=0; break; } }
  const want=L.rev?c.hd:h, dh=wrap(want-c.hd), turn=Math.abs(dh), mx=dt*2.4*SU; if(!L.rev) c.hd+=Math.max(-mx,Math.min(mx,dh));   /* it turns at a car's rate, so it swings into a bend instead of snapping */
  const tv=L.v*SU*slow*(L.rev?1:Math.max(.3,1-turn/1.3)); c.v+=(tv-c.v)*Math.min(1,dt*3);
  const m=Math.min(d,c.v*dt); if(d>.05){ const ux=dx/d, uy=dy/d; c.x+=ux*m; c.y+=uy*m; }
  if(d<.6||m>=d){ c.k++; }
  return c.v>.05; }

/* ---------- drawing, like the traffic cars ---------- */
let near=[];
function frame(dt){
  if(!C.group) return false;
  const off=lvl==='quiet'||!traffOn()||flies()||(window.WALK&&WALK.inside&&WALK.inside.rec&&WALK.inside.rec.key);
  if(off){ if(C.group.visible){ for(const c of C.cars.slice()) drop(c); C.group.visible=false; return true; } return false; }
  C.group.visible=true; dt=Math.min(dt||.016,.1);
  const px=S.lng*MLNG, py=S.lat*MLAT, m=mpp(S.lat,S.zoom), b=rad(S.camB), sb=Math.sin(b), cb=Math.cos(b), sc=EXAG/m;
  C.next-=dt; if(C.next<=0&&C.site){ if(arrive()){ const g=GAP[lvl]||GAP.normal; C.next=rr(g[0],g[1]); } else C.next=1.5; }
  let any=false; near.length=0;
  for(const c of C.cars.slice()){
    if(step(c,dt,px,py)) any=true;
    if(c.dead||Math.hypot(c.x-px,c.y-py)>520){ drop(c); any=true; continue; }
    const g=c.mesh, dx=c.x-px, dy=c.y-py, f=dx*sb+dy*cb, r=dx*cb-dy*sb;
    g.visible=true; g.position.set(r/m,0,-f/m); g.scale.setScalar(sc*c.fade); g.rotation.y=-(c.hd-b);
    const u=g.userData; if(u&&u.wheels){ u.spin=(u.spin||0)-c.v/(SPEEDUP||1)*dt/(u.r||.35); for(const w of u.wheels) w.rotation.x=u.spin; }
    c.d=Math.hypot(dx,dy); if(u&&u.real) near.push(c); }
  /* the full model only on the nearest few, as the traffic does */
  near.sort((a,b2)=>a.d-b2.d); let n=0; const cap=3;
  for(const c of near){ const R=c.mesh.userData.real, want=n<cap&&c.d<(R&&R.show===1?95:80); if(YD.VEH&&YD.VEH.detail(c.mesh,want)) n++; }
  return any; }
FRAME_HOOKS.push(function shoppers(dt){ try{ return frame(dt); }catch(e){ console.warn('[shoppers]',e&&e.message||e); return false; } });

/* every x kept between frames is metres east: when the longitude band changes (js/scale.js) they are rescaled */
SCALE.on(r=>{ for(const c of C.cars){ c.x*=r; if(c.home){ c.home[0]*=r; c.appr[0]*=r; } for(const L of c.legs) L.p[0]*=r; } if(C.site){ C.site.front[0]*=r; for(const o of C.site.stalls) o.p[0]*=r; } });
onReady(function shoppersInit(){ C.group=new THREE.Group(); scene.add(C.group); });
onTick(2000,function shoppersSite(){ if(lvl==='quiet'||!traffOn()){ C.site=null; for(const c of C.cars.slice()) drop(c); return; } safe('shoppers site',()=>{ C.site=findSite(); syncFixed(); }); });

/* ---------- ⚙️ Places → Meijer crowd: Quiet / Normal / Busy ---------- */
const pick=document.getElementById('busyPick');
function show(){ if(pick) for(const b of pick.querySelectorAll('button')) b.classList.toggle('on',b.dataset.busy===lvl); }
function set(v){ if(!LV.includes(v)) return; lvl=v; try{ localStorage.setItem(KEY,v); }catch(e){} C.next=0; show(); if(v==='quiet') for(const c of C.cars.slice()) drop(c); else safe('shoppers fill',syncFixed); }
if(pick) pick.addEventListener('click',e=>{ e.stopPropagation(); const b=e.target.closest('button[data-busy]'); if(!b) return; set(b.dataset.busy);
  if(typeof say==='function') say(b.dataset.busy==='quiet'?'Meijer crowd: quiet, no shoppers':b.dataset.busy==='busy'?'Meijer crowd: busy':'Meijer crowd: normal',2400); });
show();
window.SHOPPERS={level:()=>lvl,set,state:C};
})();
