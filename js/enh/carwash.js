/* Car washes you can drive into (owner 2026-12-11: "make carwashes functional so that you can pull into them and get a car wash
   experience: larger ones guide you into the lane and pull you through, viewable from cockpit view; smaller manual ones you pull
   in and wash the car yourself with a pressure washer wand").
   Where: the map tiles carry no car wash points, so Overpass (`ovFetch`, like waterparks.js) is asked for amenity=car_wash within
   ~6 km; the last answer is kept per area (ydCw1:). Each is matched to the building under / beside it (ROOFS.doorsNear records).
   Kinds, from the building's own shape (smallest rotated rectangle round the outline, L x W):
     tunnel  L >= 22 m and L / W >= 1.8 (or tagged automated and L >= 16): the lane runs down the long axis. Both ends get an
             open doorway (a fixed garage record, so js/enh/walk.js cuts the wall and shows the room), the car is solid
             everywhere else inside. Roll up to the entrance slowly and it takes over: steers you onto the lane, then a conveyor
             pulls you through the stages (pre-soak, foam, brushes, rinse, wax, dryers) while the room and a screen overlay play
             them, and hands the car back at the exit with a green light.
     bay     anything else with a car wash point: a self-serve bay. Pull in from the long side; the car stops inside and you get
             the pressure wand (see the bay part of this file).
   Off: localStorage ydCarwash=0. */
(()=>{
'use strict';
const {safe,onReady,onTick}=YD;
let off=false; try{ off=localStorage.getItem('ydCarwash')==='0'; }catch(e){}
const RAD=Math.PI/180, MLAT=111320;
const W={sites:[],raw:[],at:null,busy:false,retry:0,ride:null,fx:null};

/* ---------- finding car washes ---------- */
function parse(j){ const out=[]; for(const e of (j&&j.elements)||[]){ const t=e.tags||{}, c=e.center||e; if(c.lat==null) continue;
    out.push({lat:c.lat,lng:c.lon,name:t.name||'',self:t.self_service==='yes',brand:t.brand||'',auto:t.automated==='yes',tags:{b:t.building?1:0}}); } return out; }
function load(){ if(W.busy||typeof ovFetch!=='function'||typeof S==='undefined'||Date.now()<W.retry) return;
  const lat=S.lat, lng=S.lng; W.busy=true; const ck='ydCw2:'+(Math.round(lat*10)/10).toFixed(1)+','+(Math.round(lng*10)/10).toFixed(1);
  const ar=`(around:6000,${lat.toFixed(5)},${lng.toFixed(5)})`, q=`[out:json][timeout:25];(node["amenity"="car_wash"]${ar};way["amenity"="car_wash"]${ar};);out center tags;`;
  const done=l=>{ W.busy=false; W.at=[lat,lng]; W.raw=l; };
  try{ const c=JSON.parse(localStorage.getItem(ck)||'null'); if(c) W.raw=c; }catch(e){}
  ovFetch(q).then(j=>{ const l=parse(j); try{ localStorage.setItem(ck,JSON.stringify(l)); }catch(e){} done(l); })
    .catch(()=>{ W.busy=false; W.retry=Date.now()+120000; }); }

/* ---------- geometry (record-local metres: x east, y north) ---------- */
const loc=(r,lat,lng)=>[(lng-r.cx)*r.kx,(lat-r.cy)*r.ky];
function inP(p,x,y){ let c=false; for(let i=0,j=p.length-1;i<p.length;j=i++){ const a=p[i],b=p[j]; if(((a[1]>y)!==(b[1]>y))&&(x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])) c=!c; } return c; }
function distP(p,x,y){ let d=1e9; for(let i=0;i<p.length;i++){ const a=p[i],b=p[(i+1)%p.length], dx=b[0]-a[0], dy=b[1]-a[1], L=dx*dx+dy*dy||1, t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/L)); d=Math.min(d,Math.hypot(a[0]+t*dx-x,a[1]+t*dy-y)); } return inP(p,x,y)?0:d; }
/* the smallest rectangle (over the outline's own edge directions) round the outline: axis u (unit), length L along it, width Wd, middle c */
function obb(p){ let best=null;
  for(let i=0;i<p.length;i++){ const a=p[i], b=p[(i+1)%p.length], L=Math.hypot(b[0]-a[0],b[1]-a[1]); if(L<1.5) continue;
    const ux=(b[0]-a[0])/L, uy=(b[1]-a[1])/L; let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9;
    for(const q of p){ const u=q[0]*ux+q[1]*uy, v=-q[0]*uy+q[1]*ux; u0=Math.min(u0,u); u1=Math.max(u1,u); v0=Math.min(v0,v); v1=Math.max(v1,v); }
    const A=(u1-u0)*(v1-v0); if(!best||A<best.A){ best=(u1-u0>=v1-v0)?{A,ux,uy}:{A,ux:-uy,uy:ux}; } }
  if(!best) return null;
  /* middle in the final axes */ let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9; for(const q of p){ const u=q[0]*best.ux+q[1]*best.uy, v=-q[0]*best.uy+q[1]*best.ux; u0=Math.min(u0,u); u1=Math.max(u1,u); v0=Math.min(v0,v); v1=Math.max(v1,v); }
  const uc=(u0+u1)/2, vc=(v0+v1)/2; best.cx=uc*best.ux-vc*best.uy; best.cy=uc*best.uy+vc*best.ux; best.L=u1-u0; best.Wd=v1-v0; return best; }
/* the first outline edge a ray from (x,y) along (dx,dy) crosses: {ei, s (metres along the edge from its start), t (metres along the ray), len} */
function exitEdge(p,x,y,dx,dy){ let best=null;
  for(let i=0;i<p.length;i++){ const a=p[i], b=p[(i+1)%p.length], ex=b[0]-a[0], ey=b[1]-a[1], den=dx*ey-dy*ex; if(Math.abs(den)<1e-9) continue;
    const t=((a[0]-x)*ey-(a[1]-y)*ex)/den, s=((a[0]-x)*dy-(a[1]-y)*dx)/den; if(t<0||s<0||s>1) continue; if(!best||t<best.t) best={ei:i,s:s*Math.hypot(ex,ey),t,len:Math.hypot(ex,ey)}; }
  return best; }
const edgeDist=(p,x,y)=>{ let d=1e9; for(let i=0;i<p.length;i++){ const a=p[i],b=p[(i+1)%p.length], dx=b[0]-a[0], dy=b[1]-a[1], L=dx*dx+dy*dy||1, t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/L)); d=Math.min(d,Math.hypot(a[0]+t*dx-x,a[1]+t*dy-y)); } return d; };
/* the straightest, longest clear run down the building's long axis (an outline with notches and an office wing has no centre-line lane):
   tries parallel lines across the building and keeps the one with the longest stretch at least 1.8 m from every wall */
function bestLane(p,o){ const px=-o.uy, py=o.ux; let best=null;
  for(let off=-o.Wd/2+1.8;off<=o.Wd/2-1.8+1e-6;off+=.4){ let run=null, br=null;
    for(let t=-o.L/2-1;t<=o.L/2+1;t+=.5){ const x=o.cx+o.ux*t+px*off, y=o.cy+o.uy*t+py*off, ok=inP(p,x,y)&&edgeDist(p,x,y)>=1.8;
      if(ok){ if(!run) run=[t,t]; else run[1]=t; } else if(run){ if(!br||run[1]-run[0]>br[1]-br[0]) br=run; run=null; } }
    if(run&&(!br||run[1]-run[0]>br[1]-br[0])) br=run;
    if(br&&(!best||br[1]-br[0]>best.len+.01)) best={off,t0:br[0],t1:br[1],len:br[1]-br[0]}; }
  return best; }
let GK=9100000;
/* an opening where the lane meets the outline: the door record js/enh/walk.js cuts the wall with (like a garage door that stays up) */
function doorway(r,hit,width){ if(!hit||hit.len<2.8) return null;
  const a=r.p[hit.ei], b=r.p[(hit.ei+1)%r.p.length], ux=(b[0]-a[0])/hit.len, uy=(b[1]-a[1])/hit.len, hw=Math.min(width/2,(hit.len-.8)/2);
  const s0=Math.max(.4,hit.s-hw), s1=Math.min(hit.len-.4,hit.s+hw);
  return {ei:hit.ei,s0,s1,x0:a[0]+ux*s0,y0:a[1]+uy*s0,x1:a[0]+ux*s1,y1:a[1]+uy*s1,nx:uy,ny:-ux,gk:GK++,col:'#8e959c',D:12,fixed:true,h:3.6}; }   /* h: a wash doorway is tall, so you see in (js/enh/walk.js) */

/* the openings of each bay, on both long walls */
function bayDoors(r,o){ const n=Math.max(1,Math.round(o.L/5)), slot=o.L/n, px=-o.uy, py=o.ux, doors=[];
  for(let i=0;i<n;i++){ const t=(i+.5)*slot-o.L/2, x=o.cx+o.ux*t, y=o.cy+o.uy*t; if(!inP(r.p,x,y)) continue;
    for(const d of [1,-1]){ const g=doorway(r,exitEdge(r.p,x,y,px*d,py*d),Math.min(3.8,slot-.8)); if(g) doors.push(g); } }
  return {n,doors}; }
/* which bay a spot is in or lined up with: {i, t (along the building from the bay's middle), v (across)} */
function bayAt(s,lat,lng){ const o=s.o, q=loc(s.rec,lat,lng), dx=q[0]-o.cx, dy=q[1]-o.cy, u=dx*o.ux+dy*o.uy, v=-dx*o.uy+dy*o.ux, slot=o.L/s.bayN;
  const i=Math.max(0,Math.min(s.bayN-1,Math.floor((u+o.L/2)/slot))); return {i,t:u-((i+.5)*slot-o.L/2),v}; }

/* bind each found car wash to its building and decide what kind it is */
function bind(){ if(!window.ROOFS||!ROOFS.doorsNear) return; const recs=ROOFS.doorsNear().filter(r=>r.p&&r.kx&&!r.house&&!r.parent); const have=new Set(W.sites.map(s=>s.id));
  /* the game rebuilds its building records now and then: put the doorways and the room's look back on the new one */
  const keys=new Map(recs.map(r=>[r.key,r]));
  for(const s of W.sites){ if(recs.includes(s.rec)) continue; const nr=keys.get(s.rec.key); if(!nr) continue; nr.garages=(nr.garages||[]).filter(g=>!g.fixed).concat(s.doors||[]); nr.furnish='carwash'; nr.wash=s; s.rec=nr; }
  for(const w of W.raw){ const id=w.lat.toFixed(5)+','+w.lng.toFixed(5); if(have.has(id)||Math.hypot((w.lat-S.lat)*MLAT,(w.lng-S.lng)*MLAT*Math.cos(S.lat*RAD))>400) continue;
    let s0=null, best=null, bd=1e9; for(const r of recs){ const q=loc(r,w.lat,w.lng), d=distP(r.p,q[0],q[1]); if(d<bd){ bd=d; best=r; } }
    if(!best||bd>14) continue;                                    /* no building of its own: an open-air wash, left alone */
    const o=obb(best.p); if(!o) continue; let tunnel=(o.L>=22&&o.L/o.Wd>=1.8)||(w.auto&&o.L>=16&&o.L/o.Wd>=1.6), lane=null, g1=null, g2=null;
    if(tunnel){ lane=bestLane(best.p,o); if(!lane||lane.len<12) tunnel=false; else {
      const px=-o.uy, py=o.ux, at=t=>[o.cx+o.ux*t+px*lane.off,o.cy+o.uy*t+py*lane.off], A=at(lane.t0), B=at(lane.t1);
      const hA=exitEdge(best.p,A[0],A[1],-o.ux,-o.uy), hB=exitEdge(best.p,B[0],B[1],o.ux,o.uy); g1=doorway(best,hA,4.8); g2=doorway(best,hB,4.8);
      if(!g1||!g2) tunnel=false; else { const ta=lane.t0-hA.t, tb=lane.t1+hB.t, m=at((ta+tb)/2); o.cx=m[0]; o.cy=m[1]; o.L=tb-ta; o.Wd=Math.min(o.Wd,6); } } }
    let kind=tunnel?'tunnel':'bay';
    if(!tunnel){ /* self-serve bays: side by side along the long axis, you drive across the building. A big building with a
         car wash point is a shop that also has one: no holes are cut in it */
      if(o.Wd>14||o.L>50||o.L*o.Wd>550) continue;
      /* a gas station shop tagged with its wash keeps its walls: self-serve, a wash-like name, or nothing to go on */
      if(!w.self&&(w.auto||w.brand||(w.name&&!/wash|self|coin|spa|spray/i.test(w.name)))) continue; s0=bayDoors(best,o); if(!s0.doors.length) continue; }
    const s={id,rec:best,name:w.name||w.brand||'Car wash',kind,o,lane:null,bayN:s0?s0.n:1};
    if(s0){ best.garages=(best.garages||[]).filter(g=>!g.fixed).concat(s0.doors); s.doors=s0.doors;
      if(window.GARAGE&&GARAGE.state) for(const g of s.doors) GARAGE.state.o[g.gk]=1; }
    if(tunnel){ best.garages=(best.garages||[]).filter(g=>!g.fixed).concat([g1,g2]); s.doors=[g1,g2];
      if(window.GARAGE&&GARAGE.state) for(const g of s.doors) GARAGE.state.o[g.gk]=1; }
    if(tunnel){ /* the entrance is the end nearer a street (cars come in from the road) */
      const rc=e=>{ const x=o.cx+e*o.ux*(o.L/2+9), y=o.cy+e*o.uy*(o.L/2+9); try{ return roadClear(best.cx+x/best.kx,best.cy+y/best.ky); }catch(_){ return 99; } };
      s.e0=rc(-1)<=rc(1)?1:-1; }                              /* e0 = +1: you drive toward +u, so the entrance is the -u end */
    best.furnish=best.furnish||'carwash'; best.wash=s; W.sites.push(s);
    if(tunnel) rewall();
    if(window.WALK&&WALK.redrawInside&&WALK.inside&&WALK.inside.rec===best) WALK.redrawInside(); } }

/* ---------- a clear way through the outside walls (owner 2026-12-18: "carwash entrances globally have clear clean passage into
   the carwash and you can see the carwash components through the entry") ----------
   js/enh/buildings.js asks: below the header, a tunnel's walls are its outline with the lane's strip cut right out, end to
   end, and no door, window or trim goes over either mouth. */
const HW=2.6;
/* the part of a ring on one side of a line: keeps points where side(q) >= 0 */
function half(p,side){ const out=[]; for(let i=0;i<p.length;i++){ const a=p[i], b=p[(i+1)%p.length], sa=side(a), sb=side(b);
    if(sa>=0) out.push(a); if((sa>=0)!==(sb>=0)){ const k=sa/(sa-sb); out.push([a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k]); } }
  return out; }
function cut(ring){ for(const s of W.sites){ if(s.kind!=='tunnel') continue; const r=s.rec, o=s.o, p=ring.slice(0,-1).map(q=>loc(r,q[1],q[0]));
    if(!inP(p,o.cx,o.cy)) continue;
    const w=q=>-(q[0]-o.cx)*o.uy+(q[1]-o.cy)*o.ux, parts=[half(p,q=>w(q)-HW),half(p,q=>-w(q)-HW)].filter(h=>h.length>2);
    return parts.map(h=>{ const l=h.map(q=>[r.cx+q[0]/r.kx,r.cy+q[1]/r.ky]); l.push(l[0]); return [l]; }); }
  return null; }
/* is a wall piece (middle at lng/lat, half as long as `hl`) over a mouth of a lane? */
function mouth(lng,lat,hl){ for(const s of W.sites){ if(s.kind!=='tunnel'||!s.doors) continue; const r=s.rec, o=s.o, q=loc(r,lat,lng);
    for(const g of s.doors){ const dx=q[0]-(g.x0+g.x1)/2, dy=q[1]-(g.y0+g.y1)/2; if(Math.abs(-dx*o.uy+dy*o.ux)<HW+hl&&Math.abs(dx*o.ux+dy*o.uy)<2.5) return true; } }
  return false; }
/* the walls and their details are redrawn when a tunnel is found */
function rewall(){ if(!window.ROOFS||!ROOFS.walls) return; ROOFS.walls.cache.clear(); ROOFS.walls.sig=''; ROOFS.redo(null); dirty=true; }

/* ---------- where the car is in a tunnel's lane ---------- */
/* t: metres in from the entrance end (e = +1: the +u end is the exit), w: metres to the left of the lane's direction of travel */
function frame(s,e,lat,lng){ const r=s.rec, o=s.o, q=loc(r,lat,lng), dx=q[0]-o.cx, dy=q[1]-o.cy, ux=o.ux*e, uy=o.uy*e;
  return {t:dx*ux+dy*uy+o.L/2, w:-dx*uy+dy*ux, ux,uy}; }
const nearSites=(lat,lng,m)=>{ const out=[]; for(const s of W.sites){ const r=s.rec, q=loc(r,lat,lng); if(Math.hypot(q[0]-s.o.cx,q[1]-s.o.cy)<s.o.L/2+m) out.push(s); } return out; };

/* the game's collision step (js/game.js): 'pass' inside a tunnel's lane (and a lane's length of approach), 'wall' for the rest of the inside */
function gate(lat,lng,nLat,nLng,ahead){
  for(const s of nearSites(lat,lng,30)){ const r=s.rec, o=s.o;
    if(s.kind==='tunnel'){ const f=frame(s,1,ahead[1],ahead[0]); const a=Math.abs(f.t-o.L/2);
      if(Math.abs(f.w)<2.1&&a<o.L/2+16) return 'pass';
      const q=loc(r,ahead[1],ahead[0]); if(inP(r.p,q[0],q[1])) return 'wall'; }
    else { const b=bayAt(s,ahead[1],ahead[0]); if(Math.abs(b.t)<1.7&&Math.abs(b.v)<o.Wd/2+8) return 'pass';
      const q=loc(r,ahead[1],ahead[0]); if(inP(r.p,q[0],q[1])) return 'wall'; } }
  return null; }

/* ---------- riding through ---------- */
const STAGES=[[0,.1,'Pre-soak','#6aa8ff'],[.1,.27,'Soap and foam','#ff7ac8'],[.27,.52,'Brushes','#ffd23a'],[.52,.66,'Rinse','#5ad1ff'],[.66,.78,'Triple foam shine','#c58aff'],[.78,.94,'Dryers','#e8f1ff'],[.94,1.01,'All done','#4ade80']];
const stageAt=f=>{ for(const s of STAGES) if(f>=s[0]&&f<s[1]) return s; return STAGES[STAGES.length-1]; };
function eligible(){ if(off||window.RIDE&&RIDE.on||mode!=='car'||(window.IGN&&!IGN.drive())) return null; if(W.ride) return null;
  for(const s of nearSites(S.lat,S.lng,24)){ if(s.kind!=='tunnel') continue;
    for(const e of [(window.DRIVETHRU&&DRIVETHRU.washDir(s))||s.e0||1]){ const f=frame(s,e,S.lat,S.lng), h=S.hdg*RAD, d=Math.sin(h)*f.ux+Math.cos(h)*f.uy;
      if(f.t>-20&&f.t<s.o.L*.3&&Math.abs(f.w)<4.5&&d>.8&&(S.v||0)>-.1) return {s,e,f}; } }
  return null; }
function begin(s,e){ const o=s.o; W.ride={s,e,phase:'guide',t0:0,T:Math.max(38,Math.min(75,o.L*1.5)),prog:0,said:'',time:0,exitT:0};
  toast('🧼 '+s.name+': hands off, the lane will guide you in',2600); dirty=true; }
function laneHdg(s,e){ return Math.atan2(s.o.ux*e,s.o.uy*e)/RAD; }
/* called by game.js step() every frame while riding: {st,gas,brake} or null */
function control(dt){ const R=W.ride; if(!R) return null; const s=R.s, e=R.e, o=s.o, f=frame(s,e,S.lat,S.lng), lh=laneHdg(s,e); R.time+=dt;
  const wrap=a=>((a+540)%360)-180, herr=wrap(lh-S.hdg);
  if(mode!=='car'||(window.IGN&&!IGN.drive())){ W.ride=null; return null; }
  if(R.phase==='guide'){
    /* steer to a point a few metres further down the lane */
    const Ld=Math.max(4,Math.min(9,Math.abs(f.t)*.6+3)), tx=o.cx+(f.t+Ld-o.L/2)*o.ux*e, ty=o.cy+(f.t+Ld-o.L/2)*o.uy*e, q=loc(s.rec,S.lat,S.lng);
    const dx=tx-q[0], dy=ty-q[1], want=Math.atan2(dx,dy)/RAD, de=wrap(want-S.hdg);
    S.hdg+=de*Math.min(1,dt*2.4);                                                  /* the guide rails turn the car toward the lane */
    const st=Math.max(-1,Math.min(1,de/30));
    const vt=Math.max(1.5,Math.min(2.8,1.3+Math.abs(f.t)*.15))/SPEEDUP; S.v+=(vt-S.v)*Math.min(1,dt*3);
    if(f.t>1.6&&Math.abs(f.w)<.5&&Math.abs(herr)<6){ R.phase='ride'; R.t0=f.t; R.prog=0; toast('🧼 Car wash started: stay in neutral, the conveyor has you',2400); }
    if(Math.abs(f.w)>7||f.t<-26||f.t>o.L*.5){ W.ride=null; return null; }          /* wandered off */
    return {st,gas:0,brake:0}; }
  if(R.phase==='ride'){
    const span=o.L-3.2-R.t0, v=span/R.T; R.prog=Math.min(1,(f.t-R.t0)/span); S.v=v/SPEEDUP;
    /* the conveyor keeps the car dead straight in the lane */
    S.hdg+=herr*Math.min(1,dt*4); const k=111320*Math.cos(S.lat*RAD), push=-f.w*Math.min(1,dt*3); S.lng+=(-f.uy*push*-1)*0/k;
    const lx=-f.uy, ly=f.ux; S.lng+=(lx*push)/s.rec.kx; S.lat+=(ly*push)/s.rec.ky;
    const st=stageAt(R.prog); if(R.said!==st[2]){ R.said=st[2]; const msg=R.said==='All done'?null:'🧼 '+R.said; if(msg) toast(msg,1800); }
    if(f.t>=o.L-3.2||R.prog>=1){ R.phase='out'; R.exitT=0; toast('🟢 Green light: drive out',2800); }
    return {st:0,gas:0,brake:0}; }
  if(R.phase==='out'){ R.exitT+=dt; if(R.exitT>.6||f.t>o.L+5){ W.ride=null; return null; } S.v=Math.max(S.v,1.2/SPEEDUP); return {st:0,gas:0,brake:0}; }
  return null; }
/* auto start (rolling up slowly, lined up) or the button / K key */
function press(from){ if(window.WASHFX&&WASHFX.cycle()) return true; const el=eligible(); if(!el){ return false; }
  if((S.v||0)*SPEEDUP>7){ toast('🧼 Slow down to roll into the car wash',1800); return true; } begin(el.s,el.e); return true; }
/* in the lane inside a tunnel: show its room (js/enh/walk.js), like a car in a garage */
FRAME_HOOKS.push(function carwashRoom(dt){ if(off||mode!=='car'||!window.WALK||!WALK.setInside||!W.sites.length) return false;
  const cur=WALK.inside&&WALK.inside.rec; if(cur&&!cur.wash) return false;
  for(const s of nearSites(S.lat,S.lng,6)){ const inside=WALK.inRec(s.rec,S.lat,S.lng)&&(s.kind!=='tunnel'||Math.abs(frame(s,1,S.lat,S.lng).w)<2.6);
    if(inside&&cur!==s.rec){ WALK.setInside(s.rec); return true; } }
  return false; });
onTick(200,function carwashWatch(){ if(off||typeof S==='undefined') return; const el=eligible(), b=document.getElementById('washBtn');
  if(b){ b.style.display=el?'':'none'; }
  if(el){ const near=el.f.t>-3&&Math.abs(el.f.w)<2.4&&(S.v||0)*SPEEDUP<6; if(near) begin(el.s,el.e); } });
onTick(1500,function carwashBind(){ if(off||typeof S==='undefined'||flying()) return;
  if(!W.at||Math.hypot((S.lat-W.at[0])*MLAT,(S.lng-W.at[1])*MLAT*Math.cos(S.lat*RAD))>3500) load(); bind(); });
const wb=document.getElementById('washBtn'); if(wb) wb.addEventListener('click',e=>{ e.stopPropagation(); safe('carwash',()=>press('button')); });

window.WASH={cut:r=>{ try{ return off?null:cut(r); }catch(e){ console.warn('wash cut',e); return null; } }, mouth:(a,b,c)=>!off&&mouth(a,b,c), rewall,
  gate:(...a)=>{ try{ return off?null:gate(...a); }catch(e){ console.warn('wash gate',e); return null; } },
  control:dt=>{ try{ return off?null:control(dt); }catch(e){ console.warn('wash',e); W.ride=null; return null; } },
  get ride(){ return W.ride; }, bayAt, nearSites, press:f=>safe('carwash',()=>press(f))||false, state:W, STAGES, stageAt};
})();
