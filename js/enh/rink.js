/* Ice arenas with a hockey rink inside (owner 2026-11-24: "ice arenas should have hockey rinks inside that you can skate
   on and shoot a puck around and into hockey nets").
   Which buildings: OpenStreetMap buildings that contain a leisure=ice_rink / sport=ice_hockey, or a building named like an
   ice arena / rink / skating centre, asked from the Overpass mirrors (game.js ovFetch) around where you are. RINK.force(rec)
   marks any building as an arena for testing (RINK.forceHere() = the one you're in or next to).
   Inside (js/enh/walk.js calls build / step / onIce / blocks): a regulation NHL rink (61 x 26 m, 8.5 m corners; shrunk to fit
   if the building is smaller, never below 45 %) laid along the building's long axis: painted ice (red centre line, blue lines,
   goal lines, face-off circles and dots, creases), boards with kick plate, cap and glass, a gate in the boards by the nearest
   door, two nets (1.8 x 1.2 m), a scoreboard and a puck. You skate with the same physics as on frozen water (walk.js); outside
   the boards is the concrete concourse. The hockey itself (owner 2026-12-21: "game play and skating and stick handling and
   directional shooting") is worked out in js/enh/hockey.js; this file shows it. Hold SHOOT: a ring marks the spot in the net, steer
   moves it left and right, gas / brake up and down (or drag the on-screen button), longer = harder. DEKE (E) pulls the puck across to
   the other side of your stick. Free skate, a shootout (5 breakaways) or 3 minutes 1-on-1; goalies; Easy / Normal / Hard ('ydHockey').
   window.RINK: build / step / drop by walk.js; steer() before you move, guide() keeps you inside the boards, deke(), act() (Enter). */
(()=>{
'use strict';
const {safe,onReady,onTick}=YD;
const H=HOCKEY, FT=.3048, RL=200*FT, RW=85*FT, RC=28*FT, BLUE=25*FT, GOALX=89*FT, CIRX=69*FT, CIRY=22*FT, CIRR=15*FT, GW=H.GW, GH=H.GH, GD=H.GD;
const R={list:[],at:null,busy:false,force:new Set(),specs:new Map(),negT:new Map(),cur:null,goals:0,shots:0,charge:0,touch:false,wasHeld:false,ac:null,mode:'free',g:null,aim:null,hold:'',side:.35,to:.35,sideT:0,dekeT:9,over:0,cd:0,t:0,me:null,opt:{lvl:'normal',goalies:true}};
try{ const o=JSON.parse(localStorage.getItem('ydHockey')||'null'); if(o){ if(H.LEVELS[o.lvl]) R.opt.lvl=o.lvl; R.opt.goalies=o.goalies!==false; } }catch(e){}
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const inP=(p,x,y)=>{ let c=false; for(let i=0,j=p.length-1;i<p.length;j=i++){ const a=p[i],b=p[j]; if(((a[1]>y)!==(b[1]>y))&&(x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])) c=!c; } return c; };

/* ---------- which buildings are arenas ---------- */
async function load(){
  if(R.busy||typeof ovFetch!=='function'||typeof S==='undefined') return; R.busy=true;
  const lat=S.lat,lng=S.lng, d=.03, dl=d/Math.cos(lat*Math.PI/180), bb=`(${(lat-d).toFixed(4)},${(lng-dl).toFixed(4)},${(lat+d).toFixed(4)},${(lng+dl).toFixed(4)})`;
  const q=`[out:json][timeout:20];(nwr["leisure"="ice_rink"]${bb};nwr["sport"="ice_hockey"]${bb};nwr["building"]["name"~"ice (arena|rink|center|centre|complex|palace)|skating (rink|center|centre)",i]${bb};);out center tags;`;
  try{ const j=await Promise.race([ovFetch(q),new Promise((_,no)=>setTimeout(()=>no(new Error('slow')),20000))]);
    const seen=new Set(R.list.map(a=>a.id)); let n=0;
    for(const e of (j&&j.elements)||[]){ const c=e.center||(e.lat!=null?{lat:e.lat,lon:e.lon}:null); if(!c) continue; const id=e.type+e.id; if(seen.has(id)) continue; seen.add(id);
      R.list.push({id,lat:c.lat,lng:c.lon,name:(e.tags&&e.tags.name)||'',tags:e.tags||{}}); n++; }
    R.at=[lng,lat]; R.nextTry=0;
    if(n){ R.specs.clear(); try{ localStorage.setItem('ydRinkList',JSON.stringify(R.list)); }catch(e){}
      const rec=window.WALK&&WALK.inside&&WALK.inside.rec;                                          // already standing in one when its answer arrives: redraw the room
      if(rec&&spec(rec)){ WALK.setInside(null); WALK.setInside(rec); } } }
  catch(e){ R.nextTry=performance.now()+25000; }                 // slow or failed (the mirrors often are): ask again in 25 s, not only after moving 1.5 km
  R.busy=false; }
try{ const c=JSON.parse(localStorage.getItem('ydRinkList')||'[]'); if(Array.isArray(c)) R.list=c; }catch(e){}   // arenas found on earlier visits
onReady(function rinks(){ setTimeout(()=>safe('rinks',load),4000); });
onTick(5000,function rinkTick(){ if(R.busy||performance.now()<(R.nextTry||0)) return;
  if(!R.at||meters(R.at[1],R.at[0],S.lat,S.lng)>1000) safe('rinks',load); });                 // never asked here yet, or you've moved on (e.g. a teleport)

/* ---------- the rink laid into a building ---------- */
function ext(p,c,s){ let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9; for(const q of p){ const u=q[0]*c+q[1]*s, v=-q[0]*s+q[1]*c; if(u<x0)x0=u; if(u>x1)x1=u; if(v<y0)y0=v; if(v>y1)y1=v; } return {x0,x1,y0,y1}; }
/* the map's own tiles already carry the rink: a 'poi' point of class ice_rink (OpenFreeMap), so no Overpass is needed (it is often
   down: owner 2026-11-24, All Seasons Ice Rinks in Naperville showed no rink). Re-read every 3 s; names that look like an arena too. */
function tilePts(){ const now=performance.now(); if(R.tile&&now-R.tileT<3000) return R.tile; R.tileT=now; const out=[];
  try{ if(typeof map!=='undefined'&&typeof bSrc!=='undefined') for(const f of map.querySourceFeatures(bSrc,{sourceLayer:'poi'})){ const p=f.properties||{}, g=f.geometry;
      if(!g||g.type!=='Point') continue;
      if(p.class!=='ice_rink'&&p.subclass!=='ice_rink'&&!/ice (arena|rink|center|centre|complex|palace)|skating (rink|center|centre)/i.test(p.name||'')) continue;
      out.push({lat:g.coordinates[1],lng:g.coordinates[0]}); } }catch(e){}
  R.tile=out; return out; }
/* Where the rink(s) go (owner 2026-11-24: "it has some of the walls in the middle... make sure the rinks are laid out so they fit
   entirely"): the building outline is painted onto a 1 m grid, then every angle along its walls (and square to them) and every
   spot on it is tried for the biggest regulation rink that fits with a metre to spare all round, so an L-shaped or notched building
   gets its rink in the open part. A second rink goes in too when one at 85 % or more still fits beside the first (Fox Valley has two). */
function layoutRinks(rec){
  const p=rec.p; let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9; for(const q of p){ if(q[0]<x0)x0=q[0]; if(q[0]>x1)x1=q[0]; if(q[1]<y0)y0=q[1]; if(q[1]>y1)y1=q[1]; }
  const nx=Math.ceil(x1-x0)+1, ny=Math.ceil(y1-y0)+1, ok=new Uint8Array(nx*ny); let cnt=0, sx=0, sy=0;
  for(let j=0;j<ny;j++) for(let i=0;i<nx;i++){ const x=x0+i+.5, y=y0+j+.5; if(inP(p,x,y)){ ok[j*nx+i]=1; cnt++; sx+=x; sy+=y; } }
  if(!cnt) return [];
  const mx=sx/cnt, my=sy/cnt, at=(x,y)=>{ const i=Math.floor(x-x0), j=Math.floor(y-y0); return i>=0&&j>=0&&i<nx&&j<ny&&ok[j*nx+i]===1; };
  const angs=new Set(); for(let i=0;i<p.length;i++){ const a=p[i], b=p[(i+1)%p.length]; if(Math.hypot(b[0]-a[0],b[1]-a[1])<2) continue;
    const d=((Math.round(Math.atan2(b[1]-a[1],b[0]-a[0])*90/Math.PI)*2)%180+180)%180; angs.add(d); angs.add((d+90)%180); }
  if(!angs.size){ angs.add(0); angs.add(90); }
  const fit=(c,s,cx,cy,sc)=>{ const A=RL*sc/2+1, B=RW*sc/2+1, P=(u,v)=>at(cx+u*c-v*s,cy+u*s+v*c);
    for(let u=-A;u<=A;u+=1.2) if(!P(u,-B)||!P(u,B)) return false;
    for(let v=-B;v<=B;v+=1.2) if(!P(-A,v)||!P(A,v)) return false;
    for(let u=-A+2.5;u<A;u+=2.5) for(let v=-B+2.5;v<B;v+=2.5) if(!P(u,v)) return false;
    return true; };
  const search=minSc=>{ let best=null; const st=cnt>6000?2:1.5;
    for(const ad of angs){ const c=Math.cos(ad*Math.PI/180), s=Math.sin(ad*Math.PI/180);
      for(let cy=y0;cy<=y1;cy+=st) for(let cx=x0;cx<=x1;cx+=st){ if(!at(cx,cy)) continue;
        for(let sc=1;sc>=minSc-1e-6;sc-=.05){ if(best&&sc<best.sc-1e-6) break;
          if(fit(c,s,cx,cy,sc)){ const d=Math.hypot(cx-mx,cy-my); if(!best||sc>best.sc+1e-6||(Math.abs(sc-best.sc)<1e-6&&d<best.d)) best={sc,c,s,cx,cy,d}; break; } } } }
    return best; };
  const out=[], b1=search(.45);
  if(b1){ out.push(b1);
    const A=RL*b1.sc/2+3, B=RW*b1.sc/2+3;                                     // keep the second one clear of the first (and a concourse between)
    for(let j=0;j<ny;j++) for(let i=0;i<nx;i++){ const x=x0+i+.5-b1.cx, y=y0+j+.5-b1.cy, u=x*b1.c+y*b1.s, v=-x*b1.s+y*b1.c; if(Math.abs(u)<A&&Math.abs(v)<B) ok[j*nx+i]=0; }
    const b2=b1.sc>=.85?search(.85):null; if(b2) out.push(b2); }
  return out; }
function mkSpec(rec,b){ const sp={c:b.c,s:b.s,cx:b.cx,cy:b.cy,sc:b.sc,rec}; sp.A=RL*sp.sc/2; sp.B=RW*sp.sc/2; sp.Rr=RC*sp.sc;
  // the gate in the boards: on the long side nearest the closest door, beside where that door is
  let bd=null,bdd=1e9; for(const d of rec.doors||[]){ const dx=(d.x0+d.x1)/2-sp.cx, dy=(d.y0+d.y1)/2-sp.cy, dd=Math.hypot(dx,dy); if(dd<bdd){ bdd=dd; bd=[dx*sp.c+dy*sp.s,-dx*sp.s+dy*sp.c]; } }
  sp.gs=bd&&bd[1]<0?-1:1; sp.gx=Math.max(-(sp.A-sp.Rr-1.5),Math.min(sp.A-sp.Rr-1.5,bd?bd[0]:0)); return sp; }
// the old way, if nothing fits: the smallest box round the outline, rink shrunk into it
function boxRink(rec){ let best=null; const p=rec.p;
  for(let i=0;i<p.length;i++){ const a=p[i], b=p[(i+1)%p.length], L=Math.hypot(b[0]-a[0],b[1]-a[1]); if(L<1) continue;
    const c=(b[0]-a[0])/L, s=(b[1]-a[1])/L, e=ext(p,c,s), A=(e.x1-e.x0)*(e.y1-e.y0); if(!best||A<best.A) best={A,c,s}; }
  if(!best) return null; let {c,s}=best, e=ext(p,c,s); if(e.y1-e.y0>e.x1-e.x0){ const c2=-s, s2=c; c=c2; s=s2; e=ext(p,c,s); }
  const u=(e.x0+e.x1)/2, v=(e.y0+e.y1)/2, L=e.x1-e.x0, W=e.y1-e.y0;
  return {c,s,cx:u*c-v*s,cy:u*s+v*c,sc:Math.max(.45,Math.min(1,(L-4)/RL,(W-4)/RW))}; }
function spec(rec){                                                   // the rinks in a building: an array, or null when it isn't an arena
  const had=R.specs.get(rec.key);
  if(had!==undefined&&(had||performance.now()-(R.negT.get(rec.key)||0)<6000)) return had;      // a "no" is only believed for 6 s: the tiles may still be loading
  let yes=R.force.has(rec.key);
  if(!yes){ const b=rec.bb; for(const a of R.list.concat(tilePts())){ if(a.lng<b[0]||a.lng>b[2]||a.lat<b[1]||a.lat>b[3]) continue;
      if(inP(rec.p,(a.lng-rec.cx)*rec.kx,(a.lat-rec.cy)*rec.ky)){ yes=true; break; } } }
  let rs=null;
  if(yes){ let bs=[]; try{ bs=layoutRinks(rec); }catch(e){ console.warn('rink layout',e); }
    if(!bs.length){ const b=boxRink(rec); if(b) bs=[b]; }
    if(bs.length) rs=bs.map(b=>mkSpec(rec,b)); }
  R.specs.set(rec.key,rs); if(!rs) R.negT.set(rec.key,performance.now()); return rs; }
const rc=(sp,x,y)=>{ const dx=x-sp.cx, dy=y-sp.cy; return [dx*sp.c+dy*sp.s,-dx*sp.s+dy*sp.c]; };
function inside(sp,px,py,m){ m=m||0; const A=sp.A-m, B=sp.B-m, Rr=Math.max(.1,sp.Rr-m), qx=Math.abs(px)-(A-Rr), qy=Math.abs(py)-(B-Rr);
  if(qx>0&&qy>0) return Math.hypot(qx,qy)<=Rr; return Math.abs(px)<=A&&Math.abs(py)<=B; }
const loc=(r,lat,lng)=>[(lng-r.cx)*r.kx,(lat-r.cy)*r.ky];
function onIce(rec,lat,lng){ const rs=spec(rec); if(!rs) return false; const q=loc(rec,lat,lng); return rs.some(sp=>{ const c=rc(sp,q[0],q[1]); return inside(sp,c[0],c[1]); }); }
// a step from a to b that goes over the boards anywhere but a gate is stopped
function blocks(rec,a,b){ const rs=spec(rec); if(!rs) return false;
  const qa=loc(rec,a[0],a[1]), qb=loc(rec,b[0],b[1]);
  for(const sp of rs){ const ca=rc(sp,qa[0],qa[1]), cb=rc(sp,qb[0],qb[1]), ia=inside(sp,ca[0],ca[1]), ib=inside(sp,cb[0],cb[1]);
    if(ia===ib) continue; const o=ia?cb:ca;
    if(!(Math.abs(o[0]-sp.gx)<.95&&Math.sign(o[1])===sp.gs&&Math.abs(o[1])>sp.B-1.6)) return true; }
  return false; }

/* ---------- painting and building ---------- */
function iceTexture(){
  const k=32, w=Math.round(RL*k), h=Math.round(RW*k), cv=document.createElement('canvas'); cv.width=w; cv.height=h; const x=cv.getContext('2d');
  x.save(); x.beginPath(); const Rr=RC*k; x.moveTo(Rr,0); x.lineTo(w-Rr,0); x.arcTo(w,0,w,Rr,Rr); x.lineTo(w,h-Rr); x.arcTo(w,h,w-Rr,h,Rr); x.lineTo(Rr,h); x.arcTo(0,h,0,h-Rr,Rr); x.lineTo(0,Rr); x.arcTo(0,0,Rr,0,Rr); x.closePath(); x.clip();
  x.fillStyle='#eaf4fa'; x.fillRect(0,0,w,h);
  let sd=7; const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;
  for(let i=0;i<260;i++){ x.strokeStyle=`rgba(${150+rnd()*60|0},${185+rnd()*40|0},${215+rnd()*30|0},${.05+rnd()*.07})`; x.lineWidth=.5+rnd()*1.6; x.beginPath(); const a=rnd()*w, b=rnd()*h; x.moveTo(a,b); x.quadraticCurveTo(a+(rnd()-.5)*400,b+(rnd()-.5)*140,a+(rnd()-.5)*700,b+(rnd()-.5)*240); x.stroke(); }   // skate scuffs
  x.translate(w/2,h/2); x.scale(k,k);                                              // now in metres from centre ice, x along the rink
  const line=(x0,y0,x1,y1,c,lw)=>{ x.strokeStyle=c; x.lineWidth=lw; x.beginPath(); x.moveTo(x0,y0); x.lineTo(x1,y1); x.stroke(); };
  const RED='#c8202f', BL='#2457b8', RB=RW/2;
  line(0,-RB,0,RB,RED,.3); for(const e of[-1,1]) line(e*BLUE,-RB,e*BLUE,RB,BL,.3); for(const e of[-1,1]) line(e*GOALX,-RB,e*GOALX,RB,RED,.05);
  x.beginPath(); x.arc(0,0,CIRR,0,7); x.strokeStyle=BL; x.lineWidth=.06; x.stroke(); x.beginPath(); x.arc(0,0,.3,0,7); x.fillStyle=BL; x.fill();                  // centre circle and dot
  for(const e of[-1,1]) for(const f of[-1,1]){ x.beginPath(); x.arc(e*CIRX,f*CIRY,CIRR,0,7); x.strokeStyle=RED; x.lineWidth=.06; x.stroke(); x.beginPath(); x.arc(e*CIRX,f*CIRY,.3,0,7); x.fillStyle=RED; x.fill(); }
  for(const e of[-1,1]){ x.beginPath(); x.arc(e*GOALX,0,GW,e<0?-Math.PI/2:Math.PI/2,e<0?Math.PI/2:Math.PI*1.5); x.closePath(); x.fillStyle='rgba(120,175,230,.55)'; x.fill(); x.strokeStyle=RED; x.lineWidth=.05; x.stroke(); }   // creases
  x.restore();
  const t=new THREE.CanvasTexture(cv); t.minFilter=THREE.LinearFilter; t.generateMipmaps=false; return t; }
function board(sp){                                                                   // boards round the rink: kick plate, boards, cap, glass; a gap at the gate
  const A=sp.A,B=sp.B,Rr=sp.Rr, pts=[];
  const cs=[[1,1,0],[-1,1,90],[-1,-1,180],[1,-1,270]];
  for(const [sx,sy,a0] of cs) for(let k=0;k<=8;k++){ const a=(a0+k*11.25)*Math.PI/180; pts.push([sx*(A-Rr)+Math.cos(a)*Rr, sy*(B-Rr)+Math.sin(a)*Rr]); }
  const segs=[]; for(let i=0;i<pts.length;i++){ const a=pts[i], b=pts[(i+1)%pts.length];
    if(Math.abs(a[1]-sp.gs*B)<1e-4&&Math.abs(b[1]-sp.gs*B)<1e-4){ const lo=Math.min(a[0],b[0]), hi=Math.max(a[0],b[0]), g0=sp.gx-.8, g1=sp.gx+.8;
      if(g0>lo+.01) segs.push([[lo,a[1]],[Math.min(g0,hi),a[1]]]); if(g1<hi-.01) segs.push([[Math.max(g1,lo),a[1]],[hi,a[1]]]); }
    else segs.push([a,b]); }
  return segs; }
function buildUnit(g,sp){
  const RG=new THREE.Group(); RG.position.set(sp.cx,0,-sp.cy); RG.rotation.y=Math.atan2(sp.s,sp.c); g.add(RG);
  const mk=(c,e,op)=>new THREE.MeshLambertMaterial({color:c,emissive:e||0,side:THREE.DoubleSide,transparent:op!=null,opacity:op==null?1:op,depthWrite:op==null});
  // the ice
  const tex=iceTexture(), ice=new THREE.Mesh(new THREE.PlaneGeometry(RL*sp.sc,RW*sp.sc),new THREE.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}));
  ice.rotation.x=-Math.PI/2; ice.position.y=.03; ice.renderOrder=2; RG.add(ice);
  // boards
  const segs=board(sp), arr={kick:[],wall:[],cap:[],glass:[]};
  const quad=(a,A,b,c,y0,y1)=>{ const ax=b[0],az=-b[1],bx=c[0],bz=-c[1]; A.push(ax,y0,az,bx,y0,bz,bx,y1,bz,ax,y0,az,bx,y1,bz,ax,y1,az); };
  for(const [a,b] of segs){ quad(0,arr.kick,a,b,0,.25); quad(0,arr.wall,a,b,.25,1.07); quad(0,arr.cap,a,b,1.07,1.13); quad(0,arr.glass,a,b,1.13,2.4); }
  const mats={kick:mk(0xe8c21a,0x2a2400),wall:mk(0xf2f2ef,0x2b2b2b),cap:mk(0x2c2f34),glass:mk(0xbfe0f2,0,.16)};
  for(const kk in arr){ const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(arr[kk],3)); geo.computeVertexNormals(); const m=new THREE.Mesh(geo,mats[kk]); m.renderOrder=kk==='glass'?5:3; RG.add(m); }
  // the nets, on the goal lines, opening towards centre ice
  const red=mk(0xd3202b,0x300508), netM=mk(0xf4f4f4,0,.4), gx=GOALX*sp.sc;
  for(const e of[-1,1]){ const n=new THREE.Group(); n.position.set(e*gx,0,0); RG.add(n);
    const box=(w,h,d,x,y,z,m)=>{ const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m); b.position.set(x,y,z); n.add(b); return b; };
    for(const z of[-GW/2,GW/2]){ box(.07,GH,.07,0,GH/2,z,red); box(.05,GH,.05,e*GD,GH/2,z,red); box(GD,.05,.05,e*GD/2,.03,z,red); box(GD,.05,.05,e*GD/2,GH,z,red); }
    box(.07,.07,GW,0,GH,0,red); box(.012,GH,GW,e*GD,GH/2,0,netM); box(GD,GH,.012,e*GD/2,GH/2,-GW/2,netM); box(GD,GH,.012,e*GD/2,GH/2,GW/2,netM); box(GD,.012,GW,e*GD/2,GH,0,netM); }
  // the puck (a little bigger than real so you can see it down the rink)
  const puck=new THREE.Group(); puck.position.set(0,.05,0); RG.add(puck);                       // the puck: drawn bigger than real (the physics stays 5 cm) with a bright orange ring so you can find it
  const pk=new THREE.Mesh(new THREE.CylinderGeometry(.11,.11,.05,20),new THREE.MeshLambertMaterial({color:0x111214,emissive:0x050506})); pk.renderOrder=4; puck.add(pk);
  const pr=new THREE.Mesh(new THREE.RingGeometry(.2,.34,28),new THREE.MeshBasicMaterial({color:0xff7a00,transparent:true,opacity:.9,depthWrite:false,side:THREE.DoubleSide})); pr.rotation.x=-Math.PI/2; pr.position.y=-.012; pr.renderOrder=4; puck.add(pr);
  for(const c of RG.children) c.traverse(m=>{ if(m.isMesh) m.frustumCulled=false; });
  const u={sp,RG,puck,disc:pk,r:{A:sp.A,B:sp.B,Rr:sp.Rr,gx},P:{x:0,y:0,z:0,vx:0,vy:0,vz:0,in:0,t:0},goalT:0};
  u.goalies=[-1,1].map(e=>{ const g=H.newGoalie(e,gx); g.fig=goalieFig(e<0?0x2a5db0:0xb03030); g.fig.G.rotation.y=e*Math.PI/2; RG.add(g.fig.G); return g; });
  /* the aim: a ring in the net where the shot goes, and a line on the ice */
  const am=new THREE.MeshBasicMaterial({color:0xff3b30,transparent:true,opacity:.95,depthTest:false,depthWrite:false,side:THREE.DoubleSide}), lm=am.clone(); lm.opacity=.35;
  u.ring=new THREE.Mesh(new THREE.RingGeometry(.11,.17,28),am); u.dot=new THREE.Mesh(new THREE.CircleGeometry(.04,12),am); u.ring.add(u.dot); u.ring.rotation.y=Math.PI/2; u.line=new THREE.Mesh(new THREE.PlaneGeometry(1,.05),lm); u.line.rotation.order='YXZ'; u.line.rotation.x=-Math.PI/2;
  for(const m of [u.ring,u.dot,u.line]){ m.renderOrder=30; m.frustumCulled=false; } u.ring.visible=u.line.visible=false; RG.add(u.ring,u.line);
  /* snow off the blades in a hard stop */
  const sg=new THREE.BufferGeometry(); sg.setAttribute('position',new THREE.Float32BufferAttribute(new Float32Array(SNOW*3).fill(-9),3));
  u.snow=new THREE.Points(sg,new THREE.PointsMaterial({color:0xffffff,size:3,sizeAttenuation:false,transparent:true,opacity:.85,depthWrite:false})); u.snow.frustumCulled=false; u.snow.renderOrder=13; u.snow.visible=false; u.flakes=[]; RG.add(u.snow);
  centre(u); return u; }
const SNOW=48;
/* a goalie: all pads, mask and jersey, built from simple shapes (looks along -z, feet on the ice) */
function goalieFig(col){ const G=new THREE.Group(), L=c=>new THREE.MeshLambertMaterial({color:c}), jer=L(col), white=L(0xf1f1ec), dark=L(0x1b1d22), tan=L(0x9a6b3d), S=new THREE.SphereGeometry(1,16,12), C=new THREE.CylinderGeometry(1,.86,1,10);
  const m=(g,mt,x,y,z,sx,sy,sz)=>{ const q=new THREE.Mesh(g,mt); q.position.set(x,y,z); q.scale.set(sx,sy,sz); q.renderOrder=4; q.frustumCulled=false; return q; }, B=new THREE.BoxGeometry(1,1,1);
  const f={G,up:new THREE.Group(),pads:[],arms:[]}; G.add(f.up);
  f.up.add(m(S,jer,0,1.03,0,.31,.36,.22),m(S,dark,0,.72,.02,.27,.20,.22),m(S,jer,-.27,1.2,0,.14,.13,.14),m(S,jer,.27,1.2,0,.14,.13,.14),m(S,white,0,1.47,-.03,.125,.155,.145),m(S,dark,0,1.46,-.085,.088,.085,.10));
  for(let i=-2;i<=2;i++) f.up.add(m(B,white,i*.032,1.46,-.183+Math.abs(i)*.006,.006,.13,.006)); f.up.add(m(B,white,0,1.47,-.186,.15,.006,.006));
  for(const s of [-1,1]){ const p=new THREE.Group(); p.add(m(B,white,0,.02,-.05,.25,.74,.13),m(B,jer,0,.16,-.117,.18,.07,.01),m(B,jer,0,-.10,-.117,.18,.07,.01),m(B,dark,0,-.38,-.02,.10,.07,.30)); G.add(p); f.pads.push(p); }
  for(let k=0;k<2;k++){ const a=m(C,jer,0,0,0,.075,1,.075); G.add(a); f.arms.push(a); }
  f.glove=m(S,tan,0,0,0,.15,.16,.09); f.block=new THREE.Group(); f.block.add(m(B,white,0,0,-.03,.20,.36,.05),m(B,jer,0,.05,-.058,.14,.1,.01));
  f.stick=new THREE.Group(); f.stick.add(m(B,tan,0,-.28,0,.075,.56,.022),m(B,tan,0,.28,0,.03,.6,.022),m(B,dark,-.15,-.60,0,.36,.09,.022)); G.add(f.glove,f.block,f.stick); return f; }
const _a=new THREE.Vector3(), _b=new THREE.Vector3(), _u=new THREE.Vector3(0,1,0);
function drawGoalie(g){ const f=g.fig, k=g.down, m=g.e;                       /* he faces centre ice, so his own right is the rink's y times e */
  f.G.position.set(g.x,0,-g.y); const lean=clamp(-g.vy*g.e*.07,-.2,.2);
  f.up.position.y=-.36*k-.05; f.up.rotation.set(-.16,0,lean);
  for(let i=0;i<2;i++){ const s=i?1:-1, p=f.pads[i]; p.position.set(s*(.17+.24*k),.42-.26*k,-.02-.05*k); p.rotation.z=s*(.10+1.30*k); }
  const hands=[g.L,g.R];
  hands.forEach((h,i)=>{ const x=m*h.y, y=h.z, z=-.30, s=x<0?-1:1, o=x<0?f.glove:f.block; o.position.set(x,y,z); const arm=f.arms[i]; _a.set(s*.29,1.17-.36*k,0); _b.set(x*.97,y,z+.05); arm.position.copy(_a).lerp(_b,.5); arm.scale.y=Math.max(.05,_a.distanceTo(_b)); arm.quaternion.setFromUnitVectors(_u,_b.sub(_a).normalize()); if(o===f.block){ f.stick.position.set(x,Math.max(.66,y-.02),z-.05); f.stick.rotation.z=clamp(.05,-.3,.3); f.stick.scale.y=1; } }); }
function build(g,rec,o){
  drop(); const rs=spec(rec); if(!rs||!rs.length) return;
  R.cur={rec,units:rs.map(sp=>buildUnit(g,sp))}; R.goals=0; R.shots=0; R.charge=0; R.mode='free'; R.g=null; R.hold=''; showHud(true,true); score(); }
function centre(u){ const P=u.P; P.x=P.y=P.z=P.vx=P.vy=P.vz=P.in=P.t=0; u.puck.visible=true; }
function drop(){ if(R.riv){ PEOPLE.dispose(R.riv.fig); R.riv=null; } R.cur=null; R.g=null; R.mode='free'; R.aim=null; R.me=null; showBar(false); showHud(false); R.charge=0; }
const playing=()=>!!(R.cur&&R.me&&R.me.on&&mode==='walk');

/* ---------- the score, the games to pick and the help ---------- */
let hud=null, helpT=0;
const css=document.createElement('style');
css.textContent=`body.rink #toast{top:auto;bottom:calc(var(--sb,10px) + var(--ctl-h,120px) + 78px)}
#rinkHud{position:fixed;left:50%;top:calc(var(--st,8px) + 4px);transform:translateX(-50%);z-index:34;width:max-content;max-width:min(70vw,440px);font:13px/1.4 system-ui,sans-serif;color:#f8fafc;text-align:center;display:none;pointer-events:none}
#rkScore{display:inline-block;background:rgba(15,23,42,.88);border:0;color:inherit;border-radius:999px;padding:8px 15px;pointer-events:auto;cursor:pointer;font:600 14px system-ui,sans-serif}
#rkHelp{margin-top:6px;background:rgba(15,23,42,.93);border-radius:12px;padding:10px 12px;text-align:left;pointer-events:auto;max-height:min(58vh,430px);overflow:auto}
#rkHelp .r{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px}#rkHelp button{font:600 13px system-ui,sans-serif;color:#fff;background:rgba(255,255,255,.14);border:0;border-radius:9px;padding:10px 12px}#rkHelp button.on{background:#1d4ed8}
#rkBar{position:fixed;left:0;right:0;bottom:calc(var(--sb,10px) + var(--ctl-h,120px) + var(--gap,10px));z-index:33;display:none;justify-content:center;gap:10px;pointer-events:none}
#rkBar button{pointer-events:auto;font:600 15px system-ui,sans-serif;padding:13px 20px;border-radius:12px;border:0;background:rgba(20,24,32,.88);color:#fff;box-shadow:0 3px 10px rgba(0,0,0,.4);touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
#rkBar .go{background:linear-gradient(90deg,#f97316 var(--q,0%),#c2410c var(--q,0%))}
@media (max-height:520px){ #rkBar{left:auto;right:calc(var(--sr,8px) + 142px);bottom:calc(var(--sb,8px) + 4px);flex-direction:column;gap:8px} #rkBar button{padding:12px 14px;font-size:14px} #rinkHud{left:41%;max-width:min(52vw,440px)} #rkHelp{max-height:70vh} body.rink #toast{bottom:calc(var(--sb,8px) + 84px)} }`;
document.head.appendChild(css);
const TOUCH=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0&&innerWidth<900;
const MODES=[['free','Free skate'],['so','Shootout'],['game','1-on-1']], LV=[['easy','Easy'],['normal','Normal'],['hard','Hard']];
function mkHud(){ if(hud) return hud; hud=document.createElement('div'); hud.id='rinkHud'; hud.innerHTML='<button id="rkScore" title="Games and controls"></button><div id="rkHelp"></div>'; document.body.appendChild(hud);
  hud.addEventListener('click',e=>{ e.stopPropagation(); const h=hud.querySelector('#rkHelp'), b=e.target.closest('button'); if(!b) return; b.blur();
    if(b.id==='rkScore'){ const open=h.style.display==='none'; if(open) h.innerHTML=helpHtml(); h.style.display=open?'':'none'; helpT=1e9; return; }
    const d=b.dataset; if(d.m){ setMode(d.m); h.style.display='none'; return; } if(d.l) R.opt.lvl=d.l; if(d.g) R.opt.goalies=!R.opt.goalies; if(d.x){ h.style.display='none'; return; } helpT=1e9;
    try{ localStorage.setItem('ydHockey',JSON.stringify(R.opt)); }catch(err){} h.innerHTML=helpHtml(); });
  return hud; }
function helpHtml(){ const b=(k,v,t,on)=>'<button data-'+k+'="'+v+'"'+(on?' class="on"':'')+'>'+t+'</button>';
  return '<div class="r">'+MODES.map(m=>b('m',m[0],m[1],R.mode===m[0])).join('')+'</div><div class="r">'+LV.map(l=>b('l',l[0],l[1],R.opt.lvl===l[0])).join('')+b('g','1','Goalies: '+(R.opt.goalies?'on':'off'),R.opt.goalies)+'</div>'
   +'<div><b>Skate</b>: gas, steer to carve · brake = hockey stop, keep holding to go backwards</div>'
   +'<div><b>Shoot</b>: '+(TOUCH?'hold 🏒 and drag it to aim the ring':'hold Space (or 🏒) and aim the ring: steer = left and right, gas / brake = high and low')+'. Longer = harder, too long = wild</div>'
   +'<div><b>Deke</b>: '+(TOUCH?'':'E or ')+'↔ pulls the puck across, past a stick or a goalie</div>'
   +(TOUCH?'':'<div style="opacity:.8">Enter: next game · controller: A / ✕ shoots, RB / R1 dekes · wheel: ✕ shoots, right paddle dekes</div>')+'<div class="r" style="margin:8px 0 0">'+b('x','1','Close')+'</div>'; }
function showHud(v,help){ mkHud(); hud.style.display=v?'block':'none'; if(v&&help){ const h=hud.querySelector('#rkHelp'); h.innerHTML=helpHtml(); h.style.display=''; helpT=14; } }
const mmss=t=>{ t=Math.max(0,Math.ceil(t)); return Math.floor(t/60)+':'+String(t%60).padStart(2,'0'); };
function score(){ if(!hud) return; const g=R.g, t=R.mode==='so'&&g?'🏒 Shootout · '+Math.min(5,g.n)+' of 5 · '+g.you+(g.you===1?' goal':' goals'):R.mode==='game'&&g?'🏒 You '+g.you+' – '+g.them+' Blue · '+(g.sudden?'next goal wins':mmss(g.clock)):'🏒 Goals '+R.goals+' · Shots '+R.shots;
  const e=hud.querySelector('#rkScore'); if(e.textContent!==t+' ▾') e.textContent=t+' ▾'; }
onTick(1000,function rinkHelp(){ if(!hud||!R.cur||helpT>=1e8) return; if((helpT-=1)<=0){ const h=hud.querySelector('#rkHelp'); if(h) h.style.display='none'; } });

/* ---------- the buttons: shoot (drag it to aim) and deke ---------- */
const bar=document.createElement('div'); bar.id='rkBar'; bar.innerHTML='<button id="rkDeke" title="Deke: pull the puck across (E)">↔ Deke</button><button id="rkShoot" class="go" title="Hold to aim, let go to shoot (Space)">🏒 Hold to shoot</button>'; document.body.appendChild(bar);
const shootB=bar.querySelector('#rkShoot'); let drag=null;
function showBar(v){ if(document.body.classList.contains('rink')!==v){ document.body.classList.toggle('rink',v); setTimeout(()=>window.ATMOS&&ATMOS.again(),0); } bar.style.display=v?'flex':'none'; if(!v){ R.touch=false; drag=null; } }
shootB.addEventListener('pointerdown',e=>{ e.preventDefault(); e.stopPropagation(); try{ shootB.setPointerCapture(e.pointerId); }catch(x){} R.touch=true; drag={x:e.clientX,y:e.clientY}; });
shootB.addEventListener('pointermove',e=>{ if(!drag||!R.aim) return; aimBy((e.clientX-drag.x)/85,(drag.y-e.clientY)/75); drag.x=e.clientX; drag.y=e.clientY; });
for(const k of ['pointerup','pointercancel']) shootB.addEventListener(k,e=>{ e.stopPropagation(); R.touch=false; drag=null; });
bar.querySelector('#rkDeke').addEventListener('pointerdown',e=>{ e.preventDefault(); e.stopPropagation(); deke(); });
bar.addEventListener('click',e=>e.stopPropagation()); bar.addEventListener('contextmenu',e=>e.preventDefault());
const snd=(k,v)=>{ try{ if(window.PLAY&&PLAY.sfx[k]) PLAY.sfx[k](v); }catch(e){} };
function horn(){ try{ const AC=window.AudioContext||window.webkitAudioContext; if(!AC) return; const c=R.ac||(R.ac=new AC()), t=c.currentTime;
  for(const f of[196,233]){ const o=c.createOscillator(), g=c.createGain(); o.type='sawtooth'; o.frequency.value=f; g.gain.setValueAtTime(.0001,t); g.gain.exponentialRampToValueAtTime(.12,t+.05); g.gain.exponentialRampToValueAtTime(.0001,t+1.3); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t+1.4); } }catch(e){} }

/* ---------- your stick ---------- */
/* side: -1 = backhand (to your left) .. 1 = forehand. The blade is just ahead of you, where the figure holds it (js/enh/people.js) */
const bladeAt=(x,y,fx,fy,side)=>[x+fx*1.08+fy*(.12+.42*side),y+fy*1.08-fx*(.12+.42*side)];
function deke(){ if(!playing()||R.aim) return false; R.to=R.side>.1?-1:1; R.sideT=.55; R.dekeT=0; snd('dart'); return true; }
function aimBy(right,up){ const a=R.aim; if(!a) return; if(a.e) H.aimPoint(a,right,up); else { a.a=clamp(a.a+right*.6,-1,1); a.z=clamp(a.z+up,.04,1.4); } }
/* before you move: what steering and gas are for just now. Holding SHOOT they aim (gas you were already on keeps you skating until you let go) */
function steer(st,gas,dt){ if(!playing()) return [st,gas]; const g=R.g;
  if(g&&g.phase==='ready'){ const W=WALK.state; W.vx=W.vy=0; return [0,0]; }
  const held=(window.CTRL&&CTRL.held&&CTRL.held('shoot'))||R.touch;
  if(held&&!R.wasHeld&&!R.fire){ const m=R.me; R.aim=H.aimStart(m.x,m.y,m.fx,m.fy,m.gx)||{e:0,a:0,z:.05}; R.aim.gas=Math.abs(gas)>.05; R.charge=0; R.over=0; }
  if(R.aim){ if(!held){ R.fire={t:R.charge>.5?.10:.03,q:R.charge,aim:R.aim,late:R.over}; R.aim=null; if(window.WALK) WALK.state.swing=.36; WALK.state.swingQ=R.charge; }
    else{ if(R.charge<1) R.charge=Math.min(1,R.charge+dt/.85); else R.over+=dt; if(Math.abs(gas)<=.05) R.aim.gas=false; if(R.aim.gas) gas=gas>0?gas*.6:gas; aimBy(st*1.45*dt,R.aim.gas?0:gas*1.15*dt); if(!R.aim.gas) gas=0; st=0; } }
  R.wasHeld=held; return [st,gas]; }
/* where you may be: inside the boards (but for the gate) and not in a net. at = [lat,lng], s = your velocity (east, north) */
function guide(rec,at,s){ const rs=spec(rec), me=R.me; if(!rs||!me||!me.on) return at; const q=loc(rec,at[0],at[1]), sp=me.sp, [x,y]=rc(sp,q[0],q[1]);
  if(Math.abs(x-sp.gx)<1.05&&Math.sign(y)===sp.gs&&Math.abs(y)>sp.B-1.7) return at;
  const v={x,y,vx:s.vx*sp.c+s.vy*sp.s,vy:-s.vx*sp.s+s.vy*sp.c}, r={A:sp.A,B:sp.B,Rr:sp.Rr}, hit=H.keepIn(v,r,.42)+H.netOut(v,me.gx); if(x===v.x&&y===v.y) return at;
  if(hit>2.5) snd('board',Math.min(1,hit/8)); s.vx=v.vx*sp.c-v.vy*sp.s; s.vy=v.vx*sp.s+v.vy*sp.c; const X=sp.cx+v.x*sp.c-v.y*sp.s, Y=sp.cy+v.x*sp.s+v.y*sp.c; return [rec.cy+Y/rec.ky,rec.cx+X/rec.kx]; }
function place(x,y,fx,fy){ const sp=R.me.sp, rec=R.cur.rec, X=sp.cx+x*sp.c-y*sp.s, Y=sp.cy+x*sp.s+y*sp.c, W=WALK.state; S.lat=rec.cy+Y/rec.ky; S.lng=rec.cx+X/rec.kx; S.hdg=(Math.atan2(fx*sp.c-fy*sp.s,fx*sp.s+fy*sp.c)*180/Math.PI+360)%360; W.vx=W.vy=W.v=0; Object.assign(R.me,{x,y,fx,fy,vx:0,vy:0}); R.side=R.to=.35; R.aim=R.fire=null; }

/* ---------- the games ---------- */
const LVL=()=>H.LEVELS[R.opt.lvl];
function setMode(m){ if(!playing()){ toast('Skate onto the ice first',1500); return; } R.mode=m; R.hold=''; R.aim=R.fire=null; const u=R.me.u; centre(u);
  if(m==='free'){ R.g=null; toast('Free skate',1200); } else { R.g={e:R.me.fx<0?-1:1,n:0,you:0,them:0,clock:180}; if(m==='so') attempt(); else faceoff(); } score(); }
function attempt(){ const g=R.g, u=R.me.u; g.n++; if(g.n>5) return finish(); centre(u); place(-g.e*1.08,0,g.e,0); R.hold='me'; g.phase='ready'; g.t=1.3; g.left=14; toast('Shot '+g.n+' of 5',1200); score(); }
function faceoff(){ const g=R.g, u=R.me.u; centre(u); place(-g.e*1.75,0,g.e,0); R.hold=''; g.phase='ready'; g.t=2.2; g.drop=true; const v=R.riv; if(v) Object.assign(v.s,{x:g.e*1.75,y:0,vx:0,vy:0,a:g.e>0?Math.PI:0,edge:0,stun:.12,cd:.6}); toast('Face-off',1200); score(); }
function dead(msg,t){ const g=R.g; if(!g||g.phase!=='play') return; g.phase='dead'; g.t=t||1.7; if(msg) toast(msg,1500); }
function finish(){ const g=R.g, so=R.mode==='so'; g.phase='over'; g.t=5; g.n=5; if(window.SPORTS&&SPORTS.hockeyGame) SPORTS.hockeyGame(R.mode,g.you,g.them);
  toast(so?'Shootout: '+g.you+' of 5'+(g.you>=4?' · superb!':g.you>=2?' · nice hands':' · keep at it'):g.you>g.them?'You win '+g.you+' – '+g.them+'!':'Blue wins '+g.them+' – '+g.you,4500); if(so||g.you>g.them) snd('buzzer'); }
function act(){ if(!playing()) return false; const i=MODES.findIndex(m=>m[0]===R.mode); setMode(MODES[(i+1)%MODES.length][0]); return true; }
function gameTick(dt){ const g=R.g; if(!g) return;
  if(g.phase==='play'){ if(R.mode==='so'){ if((g.left-=dt)<=0) dead('Time!'); } else if(!g.sudden&&(g.clock-=dt)<=0){ if(g.you===g.them){ g.sudden=true; toast('Tied: next goal wins',2200); } else finish(); } score(); return; }
  if((g.t-=dt)>0) return;
  if(g.phase==='ready'){ g.phase='play'; if(g.drop){ g.drop=false; snd('dart'); const P=R.me.u.P; P.vy=(Math.random()-.5)*1.6; } }
  else if(g.phase==='dead'){ if(R.mode==='so') attempt(); else if(g.sudden) finish(); else faceoff(); }
  else { R.mode='free'; R.g=null; score(); } }

/* ---------- the other skater ---------- */
function rivalOn(u,dt){ const g=R.g; if(R.mode!=='game'||!g){ if(R.riv) R.riv.fig.visible=false; return null; }
  if(!R.riv){ const f=window.PEOPLE&&PEOPLE.extra&&PEOPLE.extra(false,1.85,{gear:true,look:{...rivalFace(),top:0x2457b8,pants:0x15233f,hat:'helmet',hatC:0x1d3f86}}); if(!f) return null;
    f.traverse(m=>{ if(m.isMesh){ m.frustumCulled=false; m.renderOrder=4; } }); R.riv={fig:f,st:{medium:'ice',v:0,phase:0,sk:0,edge:0,side:.35,swing:0,stop:0,push:0},s:{x:g.e*1.75,y:0,vx:0,vy:0,a:g.e>0?Math.PI:0,edge:0,stun:0,cd:1}}; }
  const v=R.riv; if(v.fig.parent!==u.RG) u.RG.add(v.fig); v.fig.visible=true; return v; }
/* another man every game */
function rivalFace(){ const p=a=>a[Math.floor(Math.random()*a.length)]; return {skin:p([null,0xecbd9b,0xc98f6a,0x7d4e32]),hair:p([0x15100d,0x3b2a1e,0x6b4428,0x9a4a22]),hairStyle:p(['short','crop','buzz']),beard:p(['none','none','stubble','full','goatee','mustache'])}; }
function drawRival(v,dt){ const s=v.s, q=v.st, sp=Math.hypot(s.vx,s.vy); v.fig.position.set(s.x,0,-s.y); v.fig.rotation.y=s.a-Math.PI/2; q.v=sp; q.edge=s.edge; q.stop+=((s.stop||0)-q.stop)*Math.min(1,dt*9); q.sk+=((s.push?1:0)-q.sk)*Math.min(1,dt*4); q.phase+=dt*(4.4+.35*sp)*Math.max(q.sk,.12); q.swing=Math.max(0,q.swing-dt); q.side=v.side||.35; PEOPLE.pose(v.fig,q); }

/* ---------- every moment on the ice ---------- */
function snow(u,m,k,dt){ const F=u.flakes, p=u.snow.geometry.attributes.position;
  if(k>.35) for(let i=0;i<3&&F.length<SNOW;i++){ const a=Math.random()-.5; F.push({x:m.x+m.vx*.05,y:m.y+m.vy*.05,z:.05,vx:m.vx*.7+a*2,vy:m.vy*.7-a*2,vz:.8+Math.random()*1.8,t:.5}); }
  if(!F.length){ u.snow.visible=false; return; }
  for(let i=F.length-1;i>=0;i--){ const f=F[i]; f.t-=dt; f.vz-=6*dt; f.x+=f.vx*dt; f.y+=f.vy*dt; f.z=Math.max(.02,f.z+f.vz*dt); if(f.t<=0) F.splice(i,1); }
  for(let i=0;i<SNOW;i++){ const f=F[i]; if(f) p.setXYZ(i,f.x,f.z,-f.y); else p.setXYZ(i,0,-9,0); } p.needsUpdate=true; u.snow.visible=true; }
function step(rec,dt,pl){
  const c=R.cur; if(!c||c.rec.key!==rec.key) return; dt=Math.min(dt,.05); R.t+=dt;
  let u=null, ud=1e9; for(const q of c.units){ const cc=rc(q.sp,pl.x,pl.y), d=inside(q.sp,cc[0],cc[1],-1)?-1:Math.hypot(cc[0],cc[1]); if(d<ud){ ud=d; u=q; } }      // the rink you're on (or nearest)
  if(!u) return; const sp=u.sp, P=u.P, W=WALK.state, [px,py]=rc(sp,pl.x,pl.y), pvx=pl.vx*sp.c+pl.vy*sp.s, pvy=-pl.vx*sp.s+pl.vy*sp.c;
  const fx=Math.sin(pl.h)*sp.c+Math.cos(pl.h)*sp.s, fy=-Math.sin(pl.h)*sp.s+Math.cos(pl.h)*sp.c, on=inside(sp,px,py,-.2), me=R.me=Object.assign(R.me||{},{u,sp,gx:u.r.gx,x:px,y:py,vx:pvx,vy:pvy,fx,fy,on});
  if(on!==(bar.style.display==='flex')) showBar(on); if(!on){ R.aim=R.fire=null; R.hold=''; if(R.g&&R.g.phase!=='ready'){ R.mode='free'; R.g=null; score(); } }
  for(const q of c.units) for(const g of q.goalies) g.fig.G.visible=q===u&&R.opt.goalies;
  gameTick(dt); const g=R.g, still=g&&g.phase==='ready', v=rivalOn(u,dt), L=LVL();
  /* your blade: the puck moves gently from side to side as you carry it, and jumps across when you deke */
  R.dekeT+=dt; if(R.sideT>0) R.sideT-=dt; else R.to=R.aim?.75:R.hold==='me'?.25+.42*Math.sin(R.t*(5+Math.min(4,Math.hypot(pvx,pvy)*.5))):.35;
  R.side+=(R.to-R.side)*(1-Math.exp(-dt*(R.sideT>0?17:9))); W.side=R.side; W.wind=R.aim&&R.charge>.5?(R.charge-.5)*2:0; const [bx,by]=bladeAt(me.x,me.y,me.fx,me.fy,R.side); me.bx=bx; me.by=by;
  shootB.style.setProperty('--q',(R.aim?R.charge*100:0)+'%');
  if(R.cd>0) R.cd-=dt;
  /* the shot itself, a moment after you let go: as the blade comes through */
  if(R.fire&&(R.fire.t-=dt)<=0){ const f=R.fire; R.fire=null;
    if(on&&!P.in&&(R.hold==='me'||Math.hypot(P.x-bx,P.y-by)<1&&P.z<.5)){ const a=f.aim, k=a.e?0:-a.a, dx=fx*Math.cos(k)-fy*Math.sin(k), dy=fx*Math.sin(k)+fy*Math.cos(k), t=a.e?{x:a.e*u.r.gx,y:a.y,z:a.z}:{x:px+dx*20,y:py+dy*20,z:a.z};
      Object.assign(P,H.shot(P,t,f.q,Math.hypot(pvx,pvy),f.late,Math.random)); R.hold=''; R.cd=.35; R.shots++; if(g) g.shot=true; if(window.SPORTS) SPORTS.hockey('shot'); score(); snd('throwing'); snd('board',.35+.5*f.q); if(f.q>.7) toast('Slap shot!',800); } }
  /* who has the puck */
  if(!P.in&&!still){ const near=Math.hypot(P.x-bx,P.y-by), rel=Math.hypot(P.vx-pvx,P.vy-pvy);
    if(R.hold==='me'&&(near>1.7||!on)) R.hold='';
    if(on&&R.cd<=0&&P.z<.35&&R.hold!=='me'){ if(R.hold===''&&H.toStick(P,px,py,bx,by)<.55&&rel<15){ if(rel>3) snd('dart'); R.hold='me'; R.touchT=R.t; } else if(R.hold==='riv'&&near<.55&&Math.random()<dt*2.6){ R.hold=''; R.rcd=.7; P.vx=v.s.vx*.4+(Math.random()-.5)*4; P.vy=v.s.vy*.4+(Math.random()-.5)*4; snd('dart'); toast('Stolen!',700); } } }
  if(v){ const s=v.s, sfx=Math.cos(s.a), sfy=Math.sin(s.a); v.side=v.side==null?.35:v.side; v.side+=((R.hold==='riv'?.3+.45*Math.sin(R.t*6.2):.35)-v.side)*Math.min(1,dt*9); R.rcd=Math.max(0,(R.rcd||0)-dt);
    const what=still||g.phase==='over'?'':H.rival(s,dt,{P,hold:R.hold,me,r:u.r,e:-g.e,deked:R.dekeT},L,Math.random), b=bladeAt(s.x,s.y,Math.cos(s.a),Math.sin(s.a),v.side), reach=H.toStick(P,s.x,s.y,b[0],b[1]), d=Math.hypot(P.x-b[0],P.y-b[1]);
    if(R.hold===''&&!still&&!s.stun&&R.rcd<=0&&P.z<.35&&reach<.55&&!P.in&&g.phase==='play'){ R.hold='riv'; snd('dart'); }
    if(R.hold==='riv'){ if(s.stun||d>1.7) R.hold=''; else { const k=1-Math.exp(-dt*18); P.x+=(b[0]-P.x)*k; P.y+=(b[1]-P.y)*k; P.z=0; P.vx=s.vx; P.vy=s.vy; P.vz=0; H.keepIn(P,u.r,.06); } }
    if(what==='shoot'&&R.hold==='riv'){ const e=-g.e, q=L.shoot+.35*Math.random(); Object.assign(P,H.shot(P,{x:e*u.r.gx,y:(Math.random()<.5?-1:1)*(.52+.24*Math.random()),z:.1+Math.random()*.9},q,6,.35,Math.random)); R.hold=''; R.rcd=.6; v.st.swing=.36; v.st.swingQ=q; snd('board',.5); }
    if(what==='poke'&&R.hold==='me'){ R.hold=''; R.cd=.45; P.vx=pvx*.4+sfx*3+(Math.random()-.5)*3; P.vy=pvy*.4+sfy*3+(Math.random()-.5)*3; snd('dart'); toast('Poke check!',800); }
    /* bodies: you bump, the faster one wins */
    const dx=s.x-px, dy=s.y-py, dd=Math.hypot(dx,dy)||1e-3; if(dd<.8&&on&&!still){ const nx=dx/dd, ny=dy/dd, hit=(pvx-s.vx)*nx+(pvy-s.vy)*ny; s.x=px+nx*.8; s.y=py+ny*.8; if(hit>0){ s.vx+=nx*hit*.8; s.vy+=ny*hit*.8; const k=hit*.45, ax=nx*k, ay=ny*k; W.vx-=ax*sp.c-ay*sp.s; W.vy-=ax*sp.s+ay*sp.c; if(hit>2) snd('board',Math.min(1,hit/8)); if(hit>4.2&&!s.stun){ s.stun=.9; if(R.hold==='riv') R.hold=''; toast('Big hit!',800); } } H.keepIn(s,u.r,.55); }
    drawRival(v,dt); }
  if(R.hold==='me'){ const k=1-Math.exp(-dt*(R.sideT>0?26:20)), ox=P.x; P.x+=(bx-P.x)*k; P.y+=(by-P.y)*k; P.z=0; P.vz=0; P.vx=pvx; P.vy=pvy; const l=Math.hypot(P.x-bx,P.y-by); if(l>.35&&R.t-(R.touchT||0)>.25){ P.x=bx+(P.x-bx)*.35/l; P.y=by+(P.y-by)*.35/l; } H.keepIn(P,u.r,.06);
    /* carried past the goalie and over the line: that counts too */
    for(const e of [-1,1]){ if(P.in) break; const gl=e*u.r.gx, q=R.opt.goalies&&u.goalies.find(o=>o.e===e); if(q&&(ox-q.x)*(P.x-q.x)<=0&&e*(P.x-ox)>0&&Math.abs(P.y-q.y)<.9){ const by=H.saves(q,P.y,0); if(by){ P.x=q.x-e*.1; P.vx=e*3; R.hold=''; R.cd=.4; save(u,{g:q,by,v:5}); break; } }
      if(e*(ox-gl)<=0&&e*(P.x-gl)>0&&Math.abs(P.y)<GW/2-.05){ P.in=e; P.vx=e*2; P.vy=0; R.hold=''; goal(u,e); } else if(e*(P.x-gl)>0&&e*(P.x-gl)<GD&&Math.abs(P.y)<GW/2){ P.y=Math.sign(P.y||1)*(GW/2+.06); } } }
  else if(!still&&R.hold!=='riv'){ const blocks=R.opt.goalies?u.goalies:null, ox=P.x;
    H.slide(P,u.r,dt,(what,val)=>{ if(what==='goal') goal(u,val); else if(what==='save') save(u,val); else if(what==='post'||what==='bar'){ snd('rim',1); toast(what==='bar'?'Off the crossbar!':'Off the post!',900); } else if(val>2) snd('board',Math.min(1,val/16)); },blocks);
    if(g&&R.mode==='so'&&g.phase==='play'&&!P.in&&P.x*g.e>u.r.gx+.05) dead('Wide!'); }
  if(R.hold==='me'&&R.mode==='so'&&g&&g.phase==='play'&&P.x*g.e>u.r.gx+.4) dead('Past the net');
  /* the goalies */
  if(R.opt.goalies) for(const q of u.goalies){ H.goalie(q,dt,P,R.mode==='game'&&g&&q.e!==g.e?H.LEVELS.normal:L,R.hold===''&&!P.in); drawGoalie(q);
    if(R.mode==='so'&&g&&g.phase==='play'&&!R.hold&&g.shot&&!P.in&&q.e===g.e&&Math.hypot(P.vx,P.vy)<.6) dead('No goal');
    const close=!P.in&&P.z<.3&&Math.hypot(P.x-q.x,P.y-q.y)<1&&Math.hypot(P.vx,P.vy)<3.2&&R.hold===''; q.hold=close?q.hold+dt:0;
    if(q.hold>.9){ q.hold=0; if(R.mode==='so') dead('Covered up'); else { const y=Math.random()<.5?-1:1; P.vx=-q.e*8; P.vy=y*7; P.vz=0; R.cd=.2; snd('dart'); } } }                    /* he plays it out to the side */
  if(P.in&&(u.goalT-=dt)<=0&&!g) centre(u);
  /* drawing */
  u.puck.position.set(P.x,.05,-P.y); u.disc.position.y=P.z; const a=R.aim; u.ring.visible=!!(a&&a.e); u.line.visible=!!a;
  if(a){ const far=a.e?Math.hypot(a.e*u.r.gx-px,a.y-py):0, k=a.e?0:-a.a, tx=a.e?a.e*u.r.gx:px+(fx*Math.cos(k)-fy*Math.sin(k))*9, ty=a.e?a.y:py+(fx*Math.sin(k)+fy*Math.cos(k))*9, l=Math.hypot(tx-P.x,ty-P.y); if(a.e){ u.ring.position.set(tx,a.z,-a.y); u.ring.scale.setScalar(clamp(.8+far*.05,.9,2)); const hot=R.over>.35; u.ring.material.color.setHex(hot?0xffc400:0xff3b30); }
    u.line.position.set((P.x+tx)/2,.06,-(P.y+ty)/2); u.line.scale.set(l,1+far*.03,1); u.line.rotation.y=Math.atan2(ty-P.y,tx-P.x); }
  snow(u,me,on?W.stop||0:0,dt); if(on&&(W.stop||0)>.6&&!R.scr){ R.scr=true; snd('swish'); } if(!(W.stop>.2)) R.scr=false; }
function goal(u,e){ const g=R.g; u.goalT=2.4; horn(); if(!g){ R.goals++; if(window.SPORTS) SPORTS.hockey('goal'); toast('🚨 GOAL!',1800); score(); return; }
  if(g.phase!=='play') return; if(e===g.e){ g.you++; R.goals++; if(window.SPORTS) SPORTS.hockey('goal'); dead('🚨 GOAL!',2.2); } else { g.them++; dead('Blue scores',2.2); } score(); }
function save(u,s){ const P=u.P, g=s.g, y=P.y-g.y||.1, c=Math.min(s.v*.28,6.5); snd('board',.5); P.vx=-g.e*c*(s.by==='pads'||s.by==='stick'?1:.5); P.vy=(y<0?-1:1)*c*.9; P.vz=s.by==='body'?0:Math.min(1.2,P.z); g.seen=0; if(s.by==='glove'){ P.vx=-g.e*.3; P.vy=0; P.vz=0; toast('Glove save!',900); } else if(!R.g) toast('Saved!',700); if(R.mode==='so') dead(s.by==='glove'?'Glove save!':'Saved!'); }
// the nearest walk-in building (or the one you're in), for testing
function forceHere(){ const rs=(window.ROOFS&&ROOFS.doorsNear&&ROOFS.doorsNear())||[]; let best=null,bd=1e9;
  for(const r of rs){ const q=loc(r,S.lat,S.lng); const d=inP(r.p,q[0],q[1])?0:Math.hypot(q[0],q[1]); if(d<bd){ bd=d; best=r; } }
  if(best){ R.force.add(best.key); R.specs.delete(best.key); } return best&&best.key; }
window.RINK={steer,guide,deke,act,playing,setMode,arena:r=>!!spec(r),chase:r=>!!spec(r),onIce,blocks,build,drop,step,force:r=>{ R.force.add(r.key); R.specs.delete(r.key); },forceHere,state:R,list:()=>R.list,reload:load,spec};
})();
