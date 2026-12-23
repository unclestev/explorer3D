/* Schools (owner 2026-12-15: every school has at least one gym in the most logical place, a sign outside the gym entrance, big
   double doors from the gym into the rest of the school, everywhere reachable once you're in, a sign over the main entrance, and
   desks and lockers in every school, not only Traughber).
   It works on the walk-in records of ROOFS.doorsNear() (buildings.js / traughber.js), once per record:
   - every school building is furnished as a school (`furnish:'schoolrooms'`: interiors.js classrooms, lockers, stairs)
   - a school with no gym building of its own gets a walled gym inside its footprint (`gymZone`): the biggest court-sized
     rectangle against an outside wall, as far from the main entrance as it can be, with its own outside doors and wide double
     doors into the halls. walk.js draws it (walls, maple floor, gymDecor, hoops); interiors.js keeps classrooms out of it
   - school buildings that share a wall (a separate gym block, Traughber's gym) get double doors through that wall, in both
   - "MAIN ENTRANCE" and "GYMNASIUM" signs on the outside walls: extrusion letters, so walls and trees hide them properly
   The layout depends only on the outline, so a school is the same every visit.
   window.SCHOOLS_IN = {apply(list), blocks(rec,a,b)} */
(()=>{
'use strict';
const {safe,onReady,onTick}=YD;
const hyp=Math.hypot, GH=7, DOOR=3.2;
function inP(p,x,y){ let c=false; for(let i=0,j=p.length-1;i<p.length;j=i++){ const a=p[i],b=p[j]; if(((a[1]>y)!==(b[1]>y))&&(x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])) c=!c; } return c; }
const edge=(p,i)=>{ const a=p[i], b=p[(i+1)%p.length], L=hyp(b[0]-a[0],b[1]-a[1])||1e-6, ux=(b[0]-a[0])/L, uy=(b[1]-a[1])/L; return {a,L,ux,uy,nx:uy,ny:-ux}; };   /* n: outward (the outline runs counter-clockwise) */
const doorAt=(p,i,s0,s1,dk)=>{ const e=edge(p,i); return {ei:i,s0,s1,x0:e.a[0]+e.ux*s0,y0:e.a[1]+e.uy*s0,x1:e.a[0]+e.ux*s1,y1:e.a[1]+e.uy*s1,nx:e.nx,ny:e.ny,dk}; };
const mid=d=>[(d.x0+d.x1)/2,(d.y0+d.y1)/2];
let DK=9.7e8;
function mainDoor(r){
  if(r.main) return r.main;
  let best=null, bs=-1e9; for(const d of r.doors||[]){ if(d.shared) continue; const sc=hyp(d.x1-d.x0,d.y1-d.y0)+.02*edge(r.p,d.ei).L+(d.can?d.can[3]*.3:0); if(sc>bs){ bs=sc; best=d; } }
  return best; }

/* ---------- where the gym goes ---------- */
function planGym(r){
  const p=r.p, A=r.area||0, n=p.length, md=mainDoor(r); if(!md) return null;
  const M=mid(md), cap=Math.max(110,A*.2);
  const sizes=[[32,22],[28,19],[24,16],[20,14],[16,12],[13,10],[11,8]].filter(s=>s[0]*s[1]<=cap);
  for(const [a,b] of sizes){ let best=null;
    for(const [W,D] of [[a,b],[b,a]]) for(let i=0;i<n;i++){ const e=edge(p,i); if(e.L<W+.2) continue;
      const at=(t,o)=>[e.a[0]+e.ux*t-e.nx*o,e.a[1]+e.uy*t-e.ny*o], inside=(t,o)=>{ const q=at(t,o); return inP(p,q[0],q[1]); };
      for(let t=.1;t<=e.L-W-.1;t+=1.5){
        let ok=true; for(let x=0;ok&&x<=8;x++) for(let y=0;y<=8;y++) if(!inside(t+x*W/8,.08+y*(D-.08)/8)){ ok=false; break; }
        if(!ok) continue;
        if(p.some(q=>{ const dx=q[0]-e.a[0], dy=q[1]-e.a[1], s=dx*e.ux+dy*e.uy, o=-(dx*e.nx+dy*e.ny); return s>t+.3&&s<t+W-.3&&o>.5&&o<D-.3; })) continue;   /* no corner of the outline pokes in */
        const halls=(inside(t+W/2,D+2)?1:0)+(inside(t-2,D/2)?1:0)+(inside(t+W+2,D/2)?1:0); if(!halls) continue;           /* at least one side faces the rest of the school */
        const c=at(t+W/2,D/2), door=(r.doors||[]).some(d=>d.ei===i&&(d.s0+d.s1)/2>t+1&&(d.s0+d.s1)/2<t+W-1);
        const sc=hyp(c[0]-M[0],c[1]-M[1])+(door?6:0)+(W>D?3:0);
        if(!best||sc>best.sc) best={sc,i,t,W,D,at}; } }
    if(best) return best; }
  return null; }
function addGym(r){
  const G=planGym(r); if(!G) return;
  const {i,t,W,D,at}=G, p=r.p, ring=[at(t,.06),at(t+W,.06),at(t+W,D),at(t,D)];
  /* the gym's own outside doors: the school's door there if it has one, else a new pair of double doors */
  let out=null; for(const d of r.doors) if(d.ei===i){ const m=(d.s0+d.s1)/2; if(m>t+1&&m<t+W-1&&(!out||Math.abs(m-t-W/2)<Math.abs((out.s0+out.s1)/2-t-W/2))) out=d; }
  if(out===r.main) out=null;
  if(!out){ let c=t+W/2; if(r.main&&r.main.ei===i&&Math.abs((r.main.s0+r.main.s1)/2-c)<5) c=t+3; out=doorAt(p,i,c-DOOR/2,c+DOOR/2,DK++); out.made=true; r.doors.push(out); }
  /* openings in the gym's walls: any outside door that opens straight into it, then the double doors to the halls */
  const ways=[];
  for(let j=0;j<4;j++){ const e=edge(ring,j);
    for(const d of r.doors){ const m=mid(d), dx=m[0]-e.a[0], dy=m[1]-e.a[1], s=dx*e.ux+dy*e.uy, o=Math.abs(dx*e.nx+dy*e.ny), h=(d.s1-d.s0)/2;
      if(o<.7&&s>h*.5&&s<e.L-h*.5&&Math.abs(d.nx*e.nx+d.ny*e.ny)>.9){ const q=doorAt(ring,j,Math.max(.1,s-h),Math.min(e.L-.1,s+h),d.dk); q.ext=true; ways.push(q); } } }
  for(let j=1;j<4;j++){ const e=edge(ring,j); if(e.L<DOOR+1) continue;
    for(const f of e.L>=18?[.27,.73]:[.5]){ const c=e.L*f, ox=e.a[0]+e.ux*c+e.nx*1.8, oy=e.a[1]+e.uy*c+e.ny*1.8;
      if(!inP(p,ox,oy)||ways.some(w=>w.ei===j&&c+DOOR/2>w.s0-.3&&c-DOOR/2<w.s1+.3)) continue;
      ways.push(doorAt(ring,j,c-DOOR/2,c+DOOR/2,DK++)); } }
  r.gymZone={ring,ways,h:GH,door:out}; r.planDoors=[mainDoor(r)]; }

/* ---------- double doors through walls two school buildings share ---------- */
function link(A,B){
  const dx=(B.cx-A.cx)*A.kx, dy=(B.cy-A.cy)*A.ky, sx=A.kx/B.kx, sy=A.ky/B.ky, q=B.p.map(v=>[v[0]*sx+dx,v[1]*sy+dy]);
  let made=0;
  for(let i=0;i<A.p.length&&made<3;i++){ const a=edge(A.p,i); if(a.L<4) continue;
    for(let j=0;j<q.length&&made<3;j++){ const b=edge(q,j); if(b.L<4||a.nx*b.nx+a.ny*b.ny>-.95) continue;
      const o=(b.a[0]-a.a[0])*a.nx+(b.a[1]-a.a[1])*a.ny; if(Math.abs(o)>.9) continue;
      const s0=(b.a[0]-a.a[0])*a.ux+(b.a[1]-a.a[1])*a.uy, s1=s0+(b.a[0]+b.ux*b.L-b.a[0])*a.ux+(b.a[1]+b.uy*b.L-b.a[1])*a.uy;
      const lo=Math.max(.3,Math.min(s0,s1)), hi=Math.min(a.L-.3,Math.max(s0,s1)); if(hi-lo<DOOR+.6) continue;
      for(const f of hi-lo>=18?[.3,.7]:[.5]){ const c=lo+(hi-lo)*f;
        const x=a.a[0]+a.ux*c, y=a.a[1]+a.uy*c, u=(x-b.a[0])*b.ux+(y-b.a[1])*b.uy;
        const clear=(r,ei,s)=>!r.doors.some(d=>d.ei===ei&&s+DOOR/2>d.s0-.2&&s-DOOR/2<d.s1+.2);
        const bs=u;                                                       /* (both frames are metres: the same length) */
        if(!clear(A,i,c)||!clear(B,j,bs)) continue;
        const dk=DK++, da=doorAt(A.p,i,c-DOOR/2,c+DOOR/2,dk), db=doorAt(B.p,j,bs-DOOR/2,bs+DOOR/2,dk); da.shared=db.shared=true; da.fit=db.fit={k:'steel',st:0,c:/^trj/.test(A.key)||/^trj/.test(B.key)?'#8a1f26':'#6e2620',tc:'#3a3d42',m:'#c3c8cc',lit:0,blind:1};   /* solid steel with narrow frosted windows: the other side is another room */ A.doors.push(da); B.doors.push(db); made++; } } } }

const near=(A,B,m)=>{ const gx=Math.max(0,Math.max(A.bb[0],B.bb[0])-Math.min(A.bb[2],B.bb[2]))*A.kx, gy=Math.max(0,Math.max(A.bb[1],B.bb[1])-Math.min(A.bb[3],B.bb[3]))*A.ky; return hyp(gx,gy)<m; };
let LIST=[];
const isSchool=r=>!!(r&&r.zone==='school'&&!r.house&&r.p&&r.bb&&r.kx);
function apply(list){
  const L=list.filter(isSchool); LIST=L; if(!L.length) return;
  for(const r of L) if(!r.area){ let a=0; for(let i=0;i<r.p.length;i++){ const u=r.p[i], v=r.p[(i+1)%r.p.length]; a+=u[0]*v[1]-v[0]*u[1]; } r.area=Math.abs(a)/2; }
  for(let i=0;i<L.length;i++) for(let j=i+1;j<L.length;j++){ const A=L[i], B=L[j]; if(!near(A,B,1.5)) continue;
    const s=A._link||(A._link=new Set()); if(s.has(B.key)) continue; s.add(B.key); safe('school link',()=>link(A,B)); }
  for(const r of L){ if(r._sch) continue;
    if(r.gym){ r._sch=true; continue; }
    if(r.area<450) continue;
    /* a block with a gym building against it has its gym already; a small block beside bigger ones is part of their school */
    const hasGym=L.some(o=>o!==r&&o.gym&&near(r,o,25)), small=r.area<1500&&L.some(o=>o!==r&&o.area>r.area&&near(r,o,150));
    r._sch=true; r.furnish='schoolrooms';
    if(!hasGym&&!small) safe('school gym',()=>addGym(r)); } }

/* would a step from a to b ([lat, lng]) go through a gym wall? (walk.js asks; upstairs the gym is closed off all round) */
function blocks(rec,a,b){ const G=rec&&rec.gymZone; if(!G) return false;
  const loc=q=>[(q[1]-rec.cx)*rec.kx,(q[0]-rec.cy)*rec.ky], A=loc(a), B=loc(b), rx=B[0]-A[0], ry=B[1]-A[1];
  for(let j=0;j<4;j++){ const e=edge(G.ring,j), ex=e.ux*e.L, ey=e.uy*e.L;
    for(const o of [0,.2]){ const cx=e.a[0]-e.nx*o, cy=e.a[1]-e.ny*o, den=rx*ey-ry*ex; if(Math.abs(den)<1e-9) continue;
      const t=((cx-A[0])*ey-(cy-A[1])*ex)/den, u=((cx-A[0])*ry-(cy-A[1])*rx)/den; if(t<0||t>1||u<0||u>1) continue;
      const s=u*e.L; if(rec.lvl!==1&&G.ways.some(w=>w.ei===j&&s>w.s0+.05&&s<w.s1-.05)) continue;
      return true; } }
  return false; }

/* ---------- the signs ---------- */
const FONT={S:['01111','10000','10000','01110','00001','00001','11110'],U:['10001','10001','10001','10001','10001','10001','01110'],A:['01110','10001','10001','11111','10001','10001','10001'],C:['01110','10001','10000','10000','10000','10001','01110'],
  E:['11111','10000','10000','11110','10000','10000','11111'],G:['01110','10001','10000','10111','10001','10001','01110'],
  I:['11111','00100','00100','00100','00100','00100','11111'],M:['10001','11011','10101','10101','10001','10001','10001'],
  N:['10001','11001','10101','10011','10001','10001','10001'],R:['11110','10001','10001','11110','10100','10010','10001'],
  T:['11111','00100','00100','00100','00100','00100','00100'],Y:['10001','10001','01010','00100','00100','00100','00100']};
/* A sign hangs where nothing else is (owner 2026-12-19: signs were sunk into the door trim): over the door casing and the
   lamps beside it (2.84 m) and under the upstairs sills, or on the front of a door's canopy where it has one
   (d.can = [how far the canopy stands out, its underside, its top, half its width]). Its size follows the building, and it
   never runs past the end of its wall or the canopy. */
function sign(out,r,d,text,col){
  const nx=d.nx, ny=d.ny, rx=-ny, ry=nx, m=mid(d), cols=text.length*6-1, c=d.can, E=edge(r.p,d.ei);
  const room=c?2*c[3]-.1:Math.min(E.L-.5,9), want=(r.area||0)>4000?.085:(r.area||0)>1500?.075:.065;
  const px=Math.min(want,(room-.4)/cols,c?.08:(Math.min(3.95,(r.h||5)-.15)-2.92-.2)/7); if(px<.035) return;
  const tw=cols*px, W=tw+.4, o=c?c[0]:0, base=c?c[1]+.05:2.92, top=base+7*px+.2;
  const at=(m[0]-E.a[0])*rx+(m[1]-E.a[1])*ry, sh=c||E.L<W+.4?0:Math.max(W/2+.2,Math.min(E.L-W/2-.2,at))-at;      /* slid along so it stays on its wall */
  const ll=(s,q)=>[+(r.cx+(m[0]+rx*(s+sh)+nx*(q+o))/r.kx).toFixed(7),+(r.cy+(m[1]+ry*(s+sh)+ny*(q+o))/r.ky).toFixed(7)];
  const put=(s0,s1,o0,o1,b,h,c)=>{ const ring=[ll(s0,o0),ll(s1,o0),ll(s1,o1),ll(s0,o1)]; ring.push(ring[0]); out.push({type:'Feature',properties:{c,b,h},geometry:{type:'Polygon',coordinates:[ring]}}); };
  put(-W/2-.06,W/2+.06,.04,.18,base-.06,top+.06,'#e9e4d6'); put(-W/2,W/2,.08,.22,base,top,col);
  for(let k=0;k<text.length;k++){ const g=FONT[text[k]]; if(!g) continue; const x0=-tw/2+k*6*px;
    for(let row=0;row<7;row++){ let c=0; while(c<5){ if(g[row][c]!=='1'){ c++; continue; } let e=c; while(e<5&&g[row][e]==='1') e++;
        const b=base+.1+(6-row)*px; put(x0+c*px,x0+e*px,.2,.27,b,b+px,'#ffffff'); c=e; } } } }
/* a new pair of gym doors in an outside wall: dark frame, two glazed leaves */
function doors(out,r,d){
  const L=hyp(d.x1-d.x0,d.y1-d.y0), ux=(d.x1-d.x0)/L, uy=(d.y1-d.y0)/L, m=mid(d);
  const ll=(s,o)=>[+(r.cx+(m[0]+ux*s+d.nx*o)/r.kx).toFixed(7),+(r.cy+(m[1]+uy*s+d.ny*o)/r.ky).toFixed(7)];
  const put=(s0,s1,o0,o1,b,h,c)=>{ const ring=[ll(s0,o0),ll(s1,o0),ll(s1,o1),ll(s0,o1)]; ring.push(ring[0]); out.push({type:'Feature',properties:{c,b,h},geometry:{type:'Polygon',coordinates:[ring]}}); };
  put(-L/2-.12,L/2+.12,-.02,.05,0,2.55,'#8a2a22');
  for(const z of [-1,1]){ const c=z*L/4, w=L/4-.08; put(c-w,c+w,.04,.08,.06,2.4,'#33404e'); put(c-w+.14,c+w-.14,.07,.1,1,2.2,'#8fb4cc'); put(c-w+.1,c+w-.1,.09,.13,.9,.98,'#d0d4d8'); } }
let SIG='';
const EMPTY={type:'FeatureCollection',features:[]};
function draw(){
  if(!window.ROOFS||!ROOFS.doorsNear||typeof map==='undefined') return;
  ROOFS.doorsNear(); const L=LIST;
  const jobs=[];
  for(const r of L){
    if(r.gym){ const d=r.doors.find(q=>!q.shared); if(d) jobs.push({r,d,t:'GYMNASIUM',c:'#7a1f1f'}); continue; }
    if(r.gymZone) jobs.push({r,d:r.gymZone.door,t:'GYMNASIUM',c:'#7a1f1f',make:r.gymZone.door.made});
    if(r.furnish==='schoolrooms'&&r.area>=450&&!L.some(o=>o!==r&&!o.gym&&o.area>r.area&&near(r,o,8))){ const d=mainDoor(r); if(d) jobs.push({r,d,t:'MAIN ENTRANCE',c:'#14315c'}); } }
  const DF=!!(window.DOORFIT&&DOORFIT.state.ok), sig=DF+jobs.map(j=>j.r.key+j.t+(j.make?'m':'')+mid(j.d)[0].toFixed(1)).sort().join(';'); if(sig===SIG&&map.getSource('sch-sign')) return;
  const out=[], fits=[]; for(const j of jobs){ if(j.make){ if(DF){ const r=j.r, d=j.d, m=mid(d); d.fit={k:'steel',st:0,c:'#6e2620',tc:'#3a3d42',m:'#a9acb0',lit:0,hw:+(hyp(d.x1-d.x0,d.y1-d.y0)/2).toFixed(2)};   /* a painted steel pair with small windows (js/enh/doorfit.js) */
        fits.push({at:[r.cx+m[0]/r.kx,r.cy+m[1]/r.ky],u:[-d.ny,d.nx],n:[d.nx,d.ny],fit:d.fit,dk:d.dk,bk:r.key}); } else doors(out,j.r,j.d); } sign(out,j.r,j.d,j.t,j.c); }
  if(!map.getSource('sch-sign')){
    map.addSource('sch-sign',{type:'geojson',data:EMPTY,maxzoom:20,tolerance:0,buffer:8});
    map.addLayer({id:'sch-sign',type:'fill-extrusion',source:'sch-sign',minzoom:15,paint:{'fill-extrusion-color':['get','c'],'fill-extrusion-base':['get','b'],'fill-extrusion-height':['get','h'],'fill-extrusion-vertical-gradient':false}},map.getLayer('hn-big')?'hn-big':undefined); }
  map.getSource('sch-sign').setData({type:'FeatureCollection',features:out}); if(DF) DOORFIT.set(fits,'gyms'); SIG=sig; }

if(window.ROOFS&&ROOFS.doorsNear){ const prev=ROOFS.doorsNear; ROOFS.doorsNear=()=>{ const l=prev(); safe('schools',()=>apply(l)); return l; }; }
window.SCHOOLS_IN={apply,blocks,list:()=>LIST};
onReady(function schools(){});
onTick(1200,function schoolTick(){ if(typeof styleReady!=='undefined'&&styleReady) safe('school signs',draw); });
})();
