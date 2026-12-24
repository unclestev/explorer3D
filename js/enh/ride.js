/* Riding along in a friend's vehicle (owner 2026-12-24: "it would be cool if both players could get into the same car... first person in is the
   driver and second/third/fourth, etc get other seats, with the second getting front passenger").
   - A vehicle's owner always drives it. Everybody else gets the next free seat: front passenger, then the back. It may be parked with nobody
     in it: you sit and wait for the driver.
   - While you ride, the game is in car mode with the driver's vehicle as yours (cabin, chase view, map, traffic all work as ever), only its
     place comes from the driver's messages (game.js stepPart). Your own vehicle stays where you parked it.
   - Said to the others in the usual place message, as mode 5: [ms, lat, lng, hdg, seat, 0, 5, driver's id]. So the server needs nothing new,
     and a game from before this shows such a friend as a name only.
   - Two into the same seat at once: the lower id keeps it, the other moves on to the next.
   window.RIDE = {on, of, seat, enter(), out(), place(), near(), crew(id)}; the rules without a screen are in RIDE.rules (tools/tests/ride.test.js) */
(()=>{
'use strict';
/* ---------- the rules ---------- */
const FEW={tractor:0,snowmobile:0,timemachine:1,garbage:1,garbage2:1,garbagetruck:1,golfcart:1,muscle70:3,javelin3d2:3};
const room=key=>FEW[key]===undefined?4:FEW[key];                     /* passengers beside the driver (a room holds five people) */
/* list: [{id, of, seat}] everybody riding; the first free seat in driver `of`'s vehicle for player `me`, or 0 */
function free(list,of,key,me){ for(let s=1;s<=room(key);s++) if(!list.some(q=>q.of===of&&q.seat===s&&q.id!==me)) return s; return 0; }
const bumped=(list,of,seat,me)=>list.some(q=>q.of===of&&q.seat===seat&&q.id<me);
/* where a seat's eyes are, from the driver's eye, metres in the cabin's own frame: x right, z back */
function spot(eye,seat,o){ const b=o&&o.back||.86, f=o&&o.front||[0,0,0]; return seat===0?[0,0,0]:seat===1?[-2*eye[0]+f[0],f[1],f[2]]:seat===2?[-2*eye[0],.03,b]:seat===3?[0,.03,b]:[-eye[0],.05,b]; }
const rules={room,free,bumped,spot};

const M=window.MULTI, R=window.RIDE={on:false,of:0,seat:0,own:null,rules,near:()=>null,crew:()=>[],busy:false}; if(!M||!M.SERVER) return;
const say=(t,ms)=>{ if(typeof toast==='function') toast(t,ms||2600); }, rad=d=>d*Math.PI/180;
const last=p=>p.tr.last(), isRider=p=>{ const q=last(p); return q&&q[6]===5?{id:p.id,of:q[7],seat:q[4],p}:null; };
const riders=()=>[...M.players.values()].map(isRider).filter(Boolean);
R.crew=id=>riders().filter(q=>q.of===id).sort((a,b)=>a.seat-b.seat);
const name=k=>{ const c=typeof CARS!=='undefined'&&CARS[k]; return c&&c.name?c.name.replace(/^\S+\s/,''):'car'; };
/* where a friend's vehicle is now: driven, or parked; null = no vehicle to sit in (in the boat, flying) */
function vehicle(p,now){ const q=p.tr.at(now); if(!q) return null; if(q.mode===0) return q; return (q.mode===1||q.mode===5)&&p.park?{lat:p.park[0],lng:p.park[1],hdg:p.park[2],v:0,steer:0,parked:true}:null; }

/* ---------- getting in ---------- */
let look={t:0,p:null};
R.near=()=>{ if(!M.on||mode!=='walk'||R.on||WALK.inside.rec) return null; const now=performance.now(); if(now-look.t<250) return look.p; look={t:now,p:null}; let best=4.2;
  for(const p of M.players.values()){ if(p.gone||!CARS[p.car]) continue; const v=vehicle(p,now); if(!v) continue; const d=meters(S.lat,S.lng,v.lat,v.lng); if(d<best){ best=d; look.p=p; look.d=d; } } return look.p; };
/* F or 🚶 by a friend's vehicle: true = that is what you meant (your own is not nearer) */
R.take=ownD=>{ look.t=0; const p=R.near(); if(!p||look.d>=ownD) return false; R.enter(p); return true; };
const swap=f=>{ R.busy=true; try{ f(); } finally{ R.busy=false; } };
/* another vehicle for a while: your own stays the one the game starts with */
function use(key){ let c=null; try{ c=localStorage.getItem('ydCar'); }catch(e){} setCar(key); try{ if(c===null) localStorage.removeItem('ydCar'); else localStorage.setItem('ydCar',c); }catch(e){} }
R.enter=p=>{ const v=vehicle(p,performance.now()), key=p.car; if(!v||R.on||mode!=='walk') return; if(Math.abs(v.v)>1.4){ say(p.n+' has to stop first'); return; }
  if(!room(key)){ say('There is only room for the driver'); return; } const s=free(riders(),p.id,key,M.id); if(!s){ say(p.n+'’s '+name(key)+' is full'); return; }
  const K=WALK.parkedAt, W=WALK.state; R.own={key:CARKEY,col:CARSPEC.paint,mode:K.mode||'car',lat:K.lat,lng:K.lng,hdg:K.hdg}; W.jumpY=W.jumpV=0; W.v=0;
  Object.assign(R,{on:true,of:p.id,seat:s,at:v,v0:null,drove:!v.parked});
  swap(()=>{ use(key); K.mode=null; car.position.set(0,0,0); S.lat=v.lat; S.lng=v.lng; S.hdg=S.camB=v.hdg; S.v=S.steer=0; S.roll=S.pitch=0; setMode(CARS[key].tractor?'tractor':'car'); });
  step.cam=null; step.mph=-1; step.detOnce=false; if(window.IGN) IGN.set('on'); document.body.classList.add('riding'); M.nudge(); tick(); dirty=true;
  say((s===1?'You are in the front seat of ':'You are in the back of ')+p.n+'’s '+name(key)+(v.parked?' · waiting for the driver':'')+' · tap 🚶 to get out',4000); };

/* ---------- getting out ---------- */
R.out=why=>{ if(!R.on) return; const a=R.at, o=R.own; if(!why&&Math.abs(a.v)>1.4){ say('Wait until the car stops, then tap 🚶 to get out',2400); return; }
  const w=(CARSPEC.W||2.35)/2+.55, side=R.seat===1||R.seat===2?1:-1, back=R.seat>1?-1:0;
  R.on=false; seat(null); document.body.classList.remove('riding'); clear();
  swap(()=>{ WALK.alight({lat:a.lat,lng:a.lng,hdg:a.hdg,spots:[[side*w,back],[-side*w,back],[0,-3.4],[0,3.4]],park:{mode:o.mode,lat:o.lat,lng:o.lng,hdg:o.hdg}}); use(o.key); });
  R.of=R.seat=0; R.own=null; M.nudge(); dirty=true; const d=meters(S.lat,S.lng,o.lat,o.lng); offer(d); if(why) say(why,3500); else if(d<=150) say('Out · your '+name(o.key)+' is '+Math.round(d*3.281/10)*10+' ft away'); };
/* your own is far off now: it can come here (nobody has to walk three miles) */
let offT=0; const offer=d=>{ offT=d>150?performance.now()+20000:0; }; R.far=d=>{ if(M.on&&d>150) offer(d); };

/* ---------- every step (game.js) ---------- */
R.place=dt=>{ const p=M.players.get(R.of), v=p&&vehicle(p,performance.now()); if(v){ R.at=v; if(!v.parked) R.drove=true; }
  const a=R.at, h=((a.hdg-S.hdg)%360+540)%360-180; S.yr=dt>0?Math.max(-1.5,Math.min(1.5,rad(h)/dt)):0; S.lat=a.lat; S.lng=a.lng; S.hdg+=h; S.v=a.v; S.steer=a.steer; S.slip=0; };
/* what may have changed, a few times a second: the driver left, took another vehicle, someone else has my seat */
function tick(){ if(!R.on) return; const p=M.players.get(R.of); if(!M.on||!p) return R.out(M.on?'The driver left the room':'Out of the room: back on your own feet');
  const v=vehicle(p,performance.now()); if(!v&&last(p)&&last(p)[6]>1) return R.out(p.n+' left without the '+name(CARKEY));
  if(p.car!==CARKEY){ if(!CARS[p.car]||!room(p.car)) return R.out(p.n+' switched to something with one seat'); swap(()=>{ use(p.car); const m=CARS[p.car].tractor?'tractor':'car'; if(mode!==m) setMode(m); }); }
  const L=riders(); if(R.seat>room(p.car)||bumped(L,R.of,R.seat,M.id)){ const s=free(L,R.of,p.car,M.id); if(!s) return R.out('No seat left in '+p.n+'’s '+name(p.car)); if(s!==R.seat){ R.seat=s; M.nudge(); } } }
setInterval(()=>{ try{ tick(); }catch(e){ console.warn('ride',e); } },300);
/* somebody got in or out of the vehicle I drive */
const with_=new Map(); setInterval(()=>{ const L=!M.on||!M.id?[]:R.crew(M.id); for(const q of L) if(!with_.has(q.id)){ with_.set(q.id,q.p.n); if(!R.on) say('🚗 '+q.p.n+' got in'); } for(const [id,n] of with_) if(!L.some(q=>q.id===id)){ with_.delete(id); if(M.on&&!R.on&&M.players.has(id)) say(n+' got out'); } },500);
/* changing vehicle or taking off while you ride (setCar, setMode, glider): not in somebody else's car */
R.no=()=>{ if(!R.on||R.busy) return false; say('You are riding along · get out first (🚶)'); return true; };
/* what savepos.js keeps: your own vehicle where it stands, and you on foot beside the one you ride in */
R.saved=()=>{ const o=R.own, a=R.at, h=rad(a.hdg), r=1.9*(R.seat===1||R.seat===2?1:-1); return {lng:o.lng,lat:o.lat,hdg:((o.hdg%360)+360)%360,foot:{lng:a.lng+Math.cos(h)*r/(111320*Math.cos(rad(a.lat))),lat:a.lat-Math.sin(h)*r/111320,hdg:((a.hdg%360)+360)%360,yaw:0,pit:0}}; };

/* ---------- my seat, and who sits in the others ---------- */
function seat(eye){ const C=window.COCKPIT; if(!C) return; const o=BACK[C.cab&&C.cab.key], p=C.seat=eye&&R.on?spot(eye,R.seat,o):null; if(p&&o&&o.peek&&(R.seat===2||R.seat===3)){ p[0]+=R.seat===2?-o.peek[0]:o.peek[0]; p[1]+=o.peek[1]; } }      /* peek: tall seats in front, so you look past them, toward the middle */
const GT={front:[0,.04,-.23]}, OLD={back:.95,peek:[.22,.08]}, COUPE={back:.78,peek:[.22,.04]}, BACK={escalade:{back:1},garbage:GT,garbage2:GT,garbagetruck:GT,explorerphoto:OLD,expedition:OLD,snowplow:OLD,navigator:OLD,javelin3d2:COUPE,muscle70:COUPE};      /* cabins whose seats are not where the others have them (seen from each, 2026-12-24) */
const cast=new Map(); let G=null, gcab=null;
function drop(id){ const c=cast.get(id); if(!c) return; cast.delete(id); if(c.o.parent) c.o.parent.remove(c.o); try{ CROWD.free(c.rig); }catch(e){} }
function clear(){ for(const id of [...cast.keys()]) drop(id); if(G&&G.parent) G.parent.remove(G); G=gcab=null; }
function aboard(){ if(!M.on||mode!=='car'&&mode!=='tractor') return []; if(!R.on) return R.crew(M.id).map(q=>({p:q.p,seat:q.seat})); const p=M.players.get(R.of), L=R.crew(R.of).filter(q=>q.id!==M.id).map(q=>({p:q.p,seat:q.seat})); if(p&&R.at&&!R.at.parked) L.unshift({p,seat:0}); return L; }
R.taken=()=>R.on||aboard().some(q=>q.seat===1);                      /* the front passenger seat is no place for your bag (carry.js) */
function people(dt){ const C=window.COCKPIT, cab=C&&C.on&&C.cab; if(!cab||!cab.G||!cab.P){ if(cast.size) clear(); return false; } seat(cab.P.eye); const L=aboard(); if(!L.length&&!cast.size) return false;
  if(gcab!==cab){ clear(); gcab=cab; G=new THREE.Group(); G.name='riders'; cab.G.add(G); } for(const id of [...cast.keys()]) if(!L.some(q=>q.p.id===id)) drop(id);
  const E=cab.P.eye; for(const q of L){ const k=JSON.stringify(q.p.look)+q.p.n; let c=cast.get(q.p.id); if(c&&c.k!==k){ drop(q.p.id); c=null; }
    if(!c){ if(!window.CROWD||!window.FRIENDS) continue; const w=people.w||(people.w={}); if(!w[k]) w[k]=FRIENDS.lookOf(q.p); if(!CROWD.ready(w[k])) continue; const rig=CROWD.make(w[k]); if(!rig) continue; rig.rotation.y=0; const o=new THREE.Group(); o.add(rig); G.add(o); rig.traverse(m=>{ if(m.isMesh) m.frustumCulled=false; }); cast.set(q.p.id,c={o,rig,k,lk:w[k],s:-1,st:9}); }
    const s=q.seat===0?S.steer||0:0; if(c.s!==q.seat||Math.abs(s-c.st)>.02){ c.s=q.seat; c.st=s; sitIn(c,q.seat,cab.P,s); } }
  return true; }
/* sat so that their eyes are where the seat's eyes are (felt for: people differ in height and build); the driver's hands on the wheel */
const EYE=[0,.075,-.085], tmp=new THREE.Vector3();                   /* the eyes, from the head's joint */
function sitIn(c,s,P,steer){ const E=P.eye, d=spot(E,s,BACK[gcab.key]), seatY=.36, W=P.wheel, st={gv:0,sit:1,seat:seatY,foot:.04,lean:s===0?.06:-.08}, J=c.rig.userData; PEOPLE.act(c.rig,st);
  if(J.head){ c.o.updateWorldMatrix(true,true); c.o.worldToLocal(J.head.getWorldPosition(tmp)); } else tmp.set(0,1.1,0);
  const x=E[0]+d[0]-tmp.x, y=E[1]+d[1]-.04-tmp.y-EYE[1], z0=E[2]+d[2]+.04-tmp.z-EYE[2]; let z=z0;
  if(s===0&&W&&W.c&&J.shL){ c.o.worldToLocal(J.shL.getWorldPosition(tmp)); z=Math.max(z0-.24,Math.min(z0,W.c[2]+.55-tmp.z)); }      /* forward until the arms reach the wheel */
  c.o.position.set(x,y,z);
  if(s===0&&W&&W.c){ const r=W.r||.19, a=Math.max(-.5,Math.min(.5,steer*2)), q=(W.tilt||22)*Math.PI/180; for(const [n,k] of [['L',-1],['R',1]]){ const t=(k<0?Math.PI-.15:.15)-a, u=Math.sin(t)*r; st[n]={r:.016,at:[W.c[0]+Math.cos(t)*r-x,W.c[1]+u*Math.cos(q)-y,W.c[2]-u*Math.sin(q)-z],along:[0,Math.cos(q),-Math.sin(q)],palm:[-k,0,-.3]}; } PEOPLE.act(c.rig,st); } }

/* ---------- the button ---------- */
const box=document.createElement('button'); box.id='rideBtn'; document.body.appendChild(box); let kind='';
{ const s=document.createElement('style'); s.textContent='#rideBtn{position:fixed;left:50%;bottom:calc(var(--sb,0px) + 150px);transform:translateX(-50%);z-index:12;display:none;max-width:70vw;border:1px solid var(--line);border-radius:22px;padding:11px 18px;background:#16a34a;color:#fff;font:700 15px system-ui,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.4)}#rideBtn.on{display:block}@media (max-height:480px){#rideBtn{bottom:calc(var(--sb,0px) + 84px)}}body.riding #ctl{visibility:hidden}body.riding #parkBtn{display:none!important}'; document.head.appendChild(s); }
box.addEventListener('click',e=>{ e.stopPropagation(); if(kind==='in'){ const p=R.near(); if(p) R.enter(p); } else if(kind==='bring'&&WALK.bring()) offT=0; chip(); });
function chip(){ const p=R.near(); let t=''; kind=''; if(p){ kind='in'; const v=vehicle(p,performance.now()), s=room(p.car)&&free(riders(),p.id,p.car,M.id); if(s&&v&&Math.abs(v.v)<1.4) t='🚗 '+(v.parked?'Get in ':'Ride with ')+p.n+(v.parked?'’s '+name(p.car):''); }
  else if(offT>performance.now()&&mode==='walk'&&!WALK.inside.rec){ kind='bring'; t='🚗 Bring my '+name(CARKEY)+' here'; } if(box.textContent!==t) box.textContent=t; box.classList.toggle('on',!!t); }
setInterval(()=>{ try{ chip(); if(R.on&&window.STICK) STICK.busy(); }catch(e){} },300);

const was=window.onCarChange; window.onCarChange=k=>{ if(was) was(k); clear(); };
FRAME_HOOKS.push(dt=>{ try{ if(R.on){ people(dt); return true; } return people(dt); }catch(e){ if(!people.bad){ people.bad=true; console.warn('riders',e); } return R.on; } });
})();
