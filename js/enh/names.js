/* Business names as signs on the buildings (owner 2026-11-30: "can we display business names above buildings that are near?";
   2026-12-22: "make the business names appear like signs on the building" instead of labels floating over the roof).
   The map tiles' points of interest (shops, restaurants, fuel, banks...) near you that stand inside a building footprint (so
   parks, bus stops and the like are left out) get a sign cabinet fixed to the wall: over the business's own door in a strip of
   shops, sized to its stretch of wall; a building with one business also carries it on its other sides, so you can read it
   from the street whichever way the entrance faces. White letters on a dark panel (a known chain: its colors), all the same make; after dark the letters
   light up. The size is real: a sign does not grow with distance. Drawn in the car layer, so buildings in front hide it.
   ⚙️ View -> Business names (ydNames, on by default). window.NAMES = {state, set, layout, wallsOf} (tests: tools/tests/names.test.js) */
(()=>{
'use strict';
const {safe,onReady,onTick}=YD;
const NM={on:true,list:[],at:null,t:0,group:null,o:[0,0],k:-1,cache:new Map(),live:new Map()};
try{ NM.on=localStorage.getItem('ydNames')!=='0'; }catch(e){}
const RANGE=190, MAXN=()=>POWER?6:14, DEEP=.22;                     // metres; businesses at once; how far a cabinet stands out

function inP(p,x,y){ let c=false; for(let i=0,j=p.length-1;i<p.length;j=i++){ const a=p[i],b=p[j]; if(((a[1]>y)!==(b[1]>y))&&(x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])) c=!c; } return c; }

/* ---------- where the signs go (plain geometry, metres round the building's middle) ---------- */
/* the outline's straight walls: {a: start, u: along, n: outward, L}; pieces in one line are one wall */
function wallsOf(p){ let q=p.slice(); const n0=q.length; if(n0>1&&Math.hypot(q[0][0]-q[n0-1][0],q[0][1]-q[n0-1][1])<.02) q.pop();
  let A=0; for(let i=0,j=q.length-1;i<q.length;j=i++) A+=q[j][0]*q[i][1]-q[i][0]*q[j][1]; if(A<0) q.reverse();
  q=q.filter((c,i)=>{ const d=q[(i+q.length-1)%q.length]; return Math.hypot(c[0]-d[0],c[1]-d[1])>.02; });
  const dir=(c,d)=>{ const L=Math.hypot(d[0]-c[0],d[1]-c[1])||1; return [(d[0]-c[0])/L,(d[1]-c[1])/L]; };
  const K=q.filter((c,i)=>{ const u=dir(q[(i+q.length-1)%q.length],c), v=dir(c,q[(i+1)%q.length]); return Math.abs(u[0]*v[1]-u[1]*v[0])>.05||u[0]*v[0]+u[1]*v[1]<0; });
  return K.map((c,i)=>{ const d=K[(i+1)%K.length], u=dir(c,d); return {a:c,u,n:[u[1],-u[0]],L:Math.hypot(d[0]-c[0],d[1]-c[1])}; }); }
/* the bottom edge of a sign H tall on a wall h tall: near the top, but clear of the canopy over the shop windows and the lamps above it
   (js/enh/buildings.js, storefront); on a tall building over the lobby door */
const sill=(h,H)=>h>12?3.05:Math.max(h-H-.25,h>=4.2?Math.min(4.1,h-.45)+.14:Math.min(3.25,h-.6));
/* one line or two, whichever gives the bigger letters in the room there is; {W,H,two} in metres. ar: width/height of the text on one line and on two */
function fit(ar,room,row){ const one=Math.min(row,(room-.5)/ar[0]), two=ar[1]?Math.min(row,(room-.5)/ar[1]):0, t=two>one*1.15, l=Math.max(.2,t?two:one);
  return {two:t,row:l,W:(t?ar[1]:ar[0])*l+l*.8,H:l*(t?2.05:1)+l*.45}; }
/* biz: [{name,x,y,ar}] of one building; B: {p,h,doors,shut(x,y)}. -> [{i (which business), x,y,n, b (bottom), W,H,two,row}] */
function layout(B,biz){ const walls=wallsOf(B.p), out=[]; if(!walls.length||!biz.length) return out;
  const at=(w,s,o)=>[w.a[0]+w.u[0]*s+w.n[0]*o,w.a[1]+w.u[1]*s+w.n[1]*o], free=(w,s)=>!(B.shut&&B.shut(...at(w,s,.7)));
  const on=(x,y)=>{ let best=null; for(const w of walls){ const dx=x-w.a[0], dy=y-w.a[1], s=Math.max(0,Math.min(w.L,dx*w.u[0]+dy*w.u[1])), d=Math.hypot(w.a[0]+w.u[0]*s-x,w.a[1]+w.u[1]*s-y); if(!best||d<best.d) best={w,s,d}; } return best; };
  const D=(B.doors||[]).map(d=>on((d.x0+d.x1)/2,(d.y0+d.y1)/2)).filter(q=>q.d<1&&q.w.L>=2.4);
  const spots=[];                                                  // {i,w,s}
  if(biz.length===1){
    let f=null; for(const w of walls){ const n=D.filter(q=>q.w===w).length; if(n&&(!f||w.L>f.w.L)) f={w,n}; }
    if(!f) for(const w of walls) if(free(w,w.L/2)&&(!f||w.L>f.w.L)) f={w,n:0};
    if(!f) return out;
    spots.push({i:0,w:f.w,s:f.n===1?D.find(q=>q.w===f.w).s:f.w.L/2});
    for(const [x,y] of [[-f.w.n[1],f.w.n[0]],[f.w.n[1],-f.w.n[0]],[-f.w.n[0],-f.w.n[1]]]){ let b=null;                    // the longest wall on each other side
      for(const w of walls) if(w.L>=5&&w.n[0]*x+w.n[1]*y>.75&&(!b||w.L>b.L)&&free(w,w.L/2)) b=w; if(b) spots.push({i:0,w:b,s:b.L/2}); }
  } else {
    const pairs=[]; biz.forEach((q,i)=>D.forEach((d,j)=>{ const c=at(d.w,d.s,0); pairs.push([Math.hypot(c[0]-q.x,c[1]-q.y),i,j]); })); pairs.sort((q,r)=>q[0]-r[0]);
    const bi=new Set(), dj=new Set(); for(const [,i,j] of pairs) if(!bi.has(i)&&!dj.has(j)){ bi.add(i); dj.add(j); spots.push({i,w:D[j].w,s:D[j].s}); }
    biz.forEach((q,i)=>{ if(bi.has(i)) return; let b=null;            // more businesses than doors: on the door side, straight in front of it
      for(const w of walls){ if(w.L<4||(D.length&&!D.some(d=>d.w===w))) continue; const s=Math.max(1.5,Math.min(w.L-1.5,(q.x-w.a[0])*w.u[0]+(q.y-w.a[1])*w.u[1])), c=at(w,s,0), d=Math.hypot(c[0]-q.x,c[1]-q.y); if(free(w,s)&&(!b||d<b.d)) b={w,s,d}; }
      if(b&&!spots.some(t=>t.w===b.w&&Math.abs(t.s-b.s)<2.2)) spots.push({i,w:b.w,s:b.s}); }); }
  for(const w of walls){ const L=spots.filter(t=>t.w===w).sort((t,v)=>t.s-v.s), row=(w.L>=40&&B.h>=5.5?1.3:w.L>=12?1:.8)*(B.h>12?1.1:1);
    L.forEach((t,k)=>{ const lo=k?(L[k-1].s+t.s)/2+.2:.25, hi=k<L.length-1?(L[k+1].s+t.s)/2-.2:w.L-.25, F=fit(biz[t.i].ar,hi-lo,row), W=Math.min(F.W,hi-lo), s=Math.max(lo+W/2,Math.min(hi-W/2,t.s)), c=at(w,s,0);
      out.push({i:t.i,x:c[0],y:c[1],n:w.n,b:sill(B.h,F.H),W,H:F.H,two:F.two,row:F.row}); }); }
  return out; }

/* ---------- the sign itself ---------- */
const FONT=px=>'700 '+px+'px system-ui,-apple-system,Segoe UI,Roboto,sans-serif';
const PANEL=['#1c232c','#26303a','#2b2622','#1f2b27','#2a2430'];    // the cabinets: dark, a slightly different paint per business; a known chain has its own colors (js/enh/bizcolors.js; owner 2026-12-23), never its logo or lettering
let MC=null; const AR=new Map();
/* the name broken into two lines of about the same length */
function halves(t){ const w=t.split(' '); if(w.length<2) return null; let b=null; for(let i=1;i<w.length;i++){ const l=[w.slice(0,i).join(' '),w.slice(i).join(' ')], d=Math.max(l[0].length,l[1].length); if(!b||d<b.d) b={l,d}; } return b.l; }
function ratio(t){ let r=AR.get(t); if(r) return r; if(!MC) MC=document.createElement('canvas').getContext('2d'); MC.font=FONT(100); const w=s=>MC.measureText(s).width/100, h=halves(t);
  AR.set(t,r=[Math.max(1,w(t)),h?Math.max(1,w(h[0]),w(h[1])):0]); return r; }
/* two pictures per name: the panel with its letters, and the light the letters give after dark (their glow reaches past the panel by GL rows) */
const GL=.9;
const lum=h=>{ const n=parseInt(h.slice(1),16); return .3*(n>>16)+.59*(n>>8&255)+.11*(n&255); };
function faces(name,g){ const BC=window.BIZCOLORS&&BIZCOLORS.of(name,g.type), key=name+'|'+(BC?BC.k:'')+'|'+g.two+'|'+(g.W/g.row).toFixed(1); let c=NM.cache.get(key); if(c) return c;
  const pr=Math.min(96,1000/(g.W/g.row+2*GL)), w=g.W/g.row*pr, h=g.H/g.row*pr, L=g.two?halves(name):[name], cv=(W,H)=>{ const e=document.createElement('canvas'); e.width=Math.ceil(W); e.height=Math.ceil(H); return e; };
  const text=(x,ox,oy)=>{ x.font=FONT(pr); x.textAlign='center'; x.textBaseline='middle'; L.forEach((t,i)=>x.fillText(t,ox+w/2,oy+h/2+(i-(L.length-1)/2)*pr*1.05+pr*.03,w-pr*.3)); };
  const a=cv(w,h), x=a.getContext('2d'); let hs=0; for(const q of name) hs=(hs*31+q.charCodeAt(0))>>>0;
  x.fillStyle=BC?BC.bg:PANEL[hs%PANEL.length]; x.fillRect(0,0,a.width,a.height); x.strokeStyle='#8d959d'; x.lineWidth=Math.max(2,pr*.07); x.strokeRect(x.lineWidth/2,x.lineWidth/2,a.width-x.lineWidth,a.height-x.lineWidth);
  x.fillStyle=BC?BC.ink:'#f6f4ec'; text(x,0,0);
  const o=GL*pr, e=cv(w+2*o,h+2*o), y=e.getContext('2d'); glow(BC?lum(BC.bg)>lum(BC.ink)?BC.bg:BC.ink:null);
  /* after dark the letters light up; dark letters on a light panel stay dark and the panel lights up round them */
  function glow(c){ if(BC&&c===BC.bg){ y.fillStyle=c; y.globalAlpha=.8; y.fillRect(o,o,w,h); y.globalAlpha=1; y.globalCompositeOperation='destination-out'; y.fillStyle='#000'; text(y,o,o); return; }
    y.fillStyle=c||'#fff6df'; y.shadowColor=c?c+'bb':'rgba(255,226,170,.75)'; y.shadowBlur=o*.75; text(y,o,o); y.shadowBlur=0; text(y,o,o); }
  const tex=q=>{ const t=new THREE.CanvasTexture(q); t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()); return t; };
  c={face:new THREE.MeshBasicMaterial({map:tex(a)}),lit:new THREE.MeshBasicMaterial({map:tex(e),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending})};
  shade(c); NM.cache.set(key,c); return c; }
/* the light on them: AT's darkness, 0 by day to 1 at night */
let SIDEM=null, BOX=null, FLAT=null;
const dark=()=>window.ATMOS&&ATMOS.k||0;
function shade(c){ const k=NM.k<0?dark():NM.k; c.face.color.setScalar(1-.62*k); c.lit.opacity=Math.min(1,k*1.15); c.lit.visible=k>.05; }
function relight(){ const k=+dark().toFixed(2); if(k===NM.k) return false; NM.k=k; for(const c of NM.cache.values()) shade(c); if(SIDEM) SIDEM.color.set('#3a4047').multiplyScalar(1-.7*k); return true; }
function build(o){ const g=new THREE.Group(), c=faces(o.name,o); g.userData.c=c;
  if(!BOX){ BOX=new THREE.BoxGeometry(1,1,1); FLAT=new THREE.PlaneGeometry(1,1); SIDEM=new THREE.MeshBasicMaterial({color:0x3a4047}); NM.k=-1; relight(); }
  const b=new THREE.Mesh(BOX,SIDEM), f=new THREE.Mesh(FLAT,c.face), l=new THREE.Mesh(FLAT,c.lit), G=2*GL*o.row;
  b.scale.set(o.W,o.H,DEEP); b.position.z=.06+DEEP/2; f.scale.set(o.W,o.H,1); f.position.z=.08+DEEP; l.scale.set(o.W+G,o.H+G,1); l.position.z=.11+DEEP; l.renderOrder=6;
  g.add(b,f,l); g.rotation.y=Math.atan2(o.n[0],-o.n[1]); return g; }

/* which businesses: the tiles' poi layer, near you, inside a building outline from the tiles themselves (any building, also one
   cut in two by a tile edge, which js/enh/buildings.js leaves plain: a Jewel-Osco in Yorkville got no sign that way) */
function pick(){ NM.at=[S.lng,S.lat]; NM.t=performance.now();
  const kx0=111320*Math.cos(S.lat*Math.PI/180), seen=new Set(), recs=[], by=new Map();
  let fs=[], bf=[]; try{ fs=map.querySourceFeatures(bSrc,{sourceLayer:'poi'}); bf=map.querySourceFeatures(bSrc,{sourceLayer:'building'}); }catch(e){ return; }
  for(const f of bf){ const g=f.geometry, pls=!g?[]:g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[], pr=f.properties||{};
    for(const pl of pls){ const r=pl[0]; if(!r||r.length<4) continue; let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; for(const q of r){ if(q[0]<x0)x0=q[0]; if(q[0]>x1)x1=q[0]; if(q[1]<y0)y0=q[1]; if(q[1]>y1)y1=q[1]; }
      if(Math.hypot(((x0+x1)/2-S.lng)*kx0,((y0+y1)/2-S.lat)*111320)>RANGE+150) continue;
      const A=(x1-x0)*kx0*(y1-y0)*111320; if(A<60) continue;           // sheds and kiosks
      recs.push({r,bb:[x0,y0,x1,y1],h:+(pr.render_height!=null?pr.render_height:pr.height!=null?pr.height:6)||6,key:(x0+x1).toFixed(5)+','+(y0+y1).toFixed(5)}); } }
  const inAny=(lng,lat,not)=>recs.some(r=>r!==not&&r.key!==not.key&&lng>=r.bb[0]&&lng<=r.bb[2]&&lat>=r.bb[1]&&lat<=r.bb[3]&&inP(r.r,lng,lat));
  /* the walk-in record of the building (js/enh/buildings.js): its doors, its real outline and height */
  const near=window.ROOFS&&ROOFS.doorsNear?ROOFS.doorsNear():[], recAt=(lng,lat)=>near.find(r=>r.p&&r.kx&&Math.abs((lng-r.cx)*r.kx)<400&&Math.abs((lat-r.cy)*r.ky)<400&&inP(r.p,(lng-r.cx)*r.kx,(lat-r.cy)*r.ky));
  for(const f of fs){ const p=f.properties||{}, name=(p['name:latin']||p.name||'').trim(); if(!name||name.length>40) continue;
    const g=f.geometry; if(!g||g.type!=='Point') continue; const [lng,lat]=g.coordinates, d=Math.hypot((lng-S.lng)*kx0,(lat-S.lat)*111320); if(d>RANGE+150) continue;
    let rec=null; for(const r of recs){ const b=r.bb; if(lng<b[0]||lng>b[2]||lat<b[1]||lat>b[3]) continue; if(inP(r.r,lng,lat)){ rec=r; break; } }
    if(!rec) continue;
    const w=recAt(lng,lat), id=w?'w'+w.key:rec.key, key=name+'@'+id; if(seen.has(key)) continue; seen.add(key);
    let B=by.get(id); if(!B) by.set(id,B={id,w,rec,biz:[],d:1e9}); B.biz.push({name,lng,lat,d,type:window.INTERIOR&&INTERIOR.typeOf?INTERIOR.typeOf({cls:p.class,sub:p.subclass,name}):null}); B.d=Math.min(B.d,d); }
  const out=[]; let n=0;
  for(const B of [...by.values()].sort((q,r)=>q.d-r.d)){ if(B.d>RANGE||n>=MAXN()) break; const w=B.w, R=B.rec, cx=w?w.cx:(R.bb[0]+R.bb[2])/2, cy=w?w.cy:(R.bb[1]+R.bb[3])/2, kx=w?w.kx:kx0, ky=w?w.ky:111320;
    B.biz.sort((q,r)=>q.name<r.name?-1:1);
    const biz=B.biz.map(q=>({name:q.name,type:q.type,x:(q.lng-cx)*kx,y:(q.lat-cy)*ky,ar:ratio(q.name)}));
    /* A Meijer with its two towers carries one big name sign on the front wall between them (owner 2026-12-24: "put the sign in the middle of the store, but make it big"); plain letters like every other sign */
    let L=null; try{ const mi=biz.findIndex(q=>/meijer/i.test(q.name)), sr=mi>=0&&window.STORES&&STORES.recs&&STORES.recs().find(r=>r.ents&&r.ents.length>1&&r.p&&inP(r.p,(B.biz[0].lng-r.cx)*r.kx,(B.biz[0].lat-r.cy)*r.ky));
      if(sr){ const A=sr.ents[0], Z=sr.ents[sr.ents.length-1], pa=[A.E.a[0]+A.E.ux*A.sm,A.E.a[1]+A.E.uy*A.sm], pz=[Z.E.a[0]+Z.E.ux*Z.sm,Z.E.a[1]+Z.E.uy*Z.sm], gap=Math.hypot(pz[0]-pa[0],pz[1]-pa[1])-2*4.6-4;
        if(gap>=12){ const F=fit(biz[mi].ar,gap,2.6), W=Math.min(F.W,gap), hh=Math.max(sr.h||8,7), mx2=(pa[0]+pz[0])/2, my2=(pa[1]+pz[1])/2;
          L=[{i:mi,x:0,y:0,lng:sr.cx+mx2/sr.kx,lat:sr.cy+my2/sr.ky,n:[A.E.nx,A.E.ny],b:Math.max(3,hh-F.H-.8),W,H:F.H,two:F.two,row:F.row}]; } } }catch(e){}
    if(!L) L=layout({p:w?w.p:R.r.map(q=>[(q[0]-cx)*kx,(q[1]-cy)*ky]),h:(w?w.h:R.h)||6,doors:w?w.doors:[],shut:(x,y)=>inAny(cx+x/kx,cy+y/ky,R)},biz);
    n+=biz.length; let mx=0, my=0; for(const q of R.r){ mx+=q[0]/R.r.length; my+=q[1]/R.r.length; }
    for(const q of L) out.push(Object.assign(q,{name:biz[q.i].name,type:biz[q.i].type,lng:q.lng!=null?q.lng:cx+q.x/kx,lat:q.lat!=null?q.lat:cy+q.y/ky,wc:[mx,my]})); }
  /* signs that are still right stay as they are (this runs every few seconds) */
  const live=new Map(); NM.o=[S.lng,S.lat];
  for(const o of out){ const k=[o.name,o.lng.toFixed(6),o.lat.toFixed(6),o.W.toFixed(2),o.H.toFixed(2),o.b.toFixed(2),o.n[0].toFixed(2)].join('|'); if(live.has(k)) continue; const was=NM.live.get(k); if(was){ o.g=was.g; o.el=was.el; } else { o.g=build(o); NM.group.add(o.g); } live.set(k,o);
    o.g.position.x=(o.lng-NM.o[0])*kx0; o.g.position.z=-(o.lat-NM.o[1])*111320; }
  for(const [k,o] of NM.live) if(!live.has(k)) NM.group.remove(o.g);
  NM.live=live; NM.list=[...live.values()];
  if(NM.cache.size>90){ const used=new Set(NM.list.map(o=>o.g.userData.c)); for(const [k,c] of NM.cache){ if(used.has(c)) continue; for(const m of [c.face,c.lit]){ m.map.dispose(); m.dispose(); } NM.cache.delete(k); if(NM.cache.size<=60) break; } }
  dirty=true; }

function setOn(v){ NM.on=!!v; try{ localStorage.setItem('ydNames',NM.on?'1':'0'); }catch(e){}
  const b=document.getElementById('namesBtn'); if(b) b.classList.toggle('on',NM.on);
  if(NM.group) NM.group.visible=NM.on; if(NM.on) NM.at=null; dirty=true; }

onReady(function names(){
  NM.group=new THREE.Group(); NM.group.visible=NM.on; scene.add(NM.group);
  const b=document.getElementById('namesBtn'); if(b){ b.classList.toggle('on',NM.on); b.addEventListener('click',e=>{ e.stopPropagation(); setOn(!NM.on); }); }
  // every frame: the whole set stands in the car layer's frame (scene units: pixels, the car at the origin); a sign facing away isn't drawn
  FRAME_HOOKS.push(function nameSigns(){
    const ice=!!(window.RINK&&RINK.playing&&RINK.playing());        /* the hockey camera looks down from where the arena's own sign hangs */
    const show=NM.on&&NM.list.length>0&&!flying()&&!ice, was=NM.group.visible; NM.group.visible=show; if(!show) return was;
    const lit=relight(), m=mpp(S.lat,S.zoom), b=rad(S.camB), sb=Math.sin(b), cb=Math.cos(b), kx=111320*Math.cos(S.lat*Math.PI/180), e0=terrainOn?(map.transform.elevation||0):0;
    const dx=(NM.o[0]-S.lng)*kx, dy=(NM.o[1]-S.lat)*111320;
    NM.group.position.set((dx*cb-dy*sb)/m,-e0/m,-(dx*sb+dy*cb)/m); NM.group.rotation.y=b; NM.group.scale.setScalar(1/m);
    const back=m*innerHeight*1.5, ex=S.lng-sb*back/kx, ey=S.lat-cb*back/111320;            // about where the camera is
    for(const o of NM.list){
      if(terrainOn&&o.el==null){ try{ const e=map.queryTerrainElevation(o.wc); if(e!=null) o.el=e+e0; }catch(_){} }   /* MapLibre answers relative to the camera's centre height: kept absolute */
      o.g.position.y=(terrainOn?o.el||0:0)+o.b+o.H/2;
      o.g.visible=(ex-o.lng)*kx*o.n[0]+(ey-o.lat)*111320*o.n[1]>-2; }
    return lit||!was; });
});
/* the doors as they stand: a building can turn its front to another side once the parking round it is known, and its sign goes along */
function doorSig(){ let n=0; try{ for(const r of ROOFS.doorsNear()) if(!r.house) for(const d of r.doors) n+=d.x0*7.13+d.y0+1; }catch(e){} return n; }
onTick(1500,function nameTick(){ if(!NM.on||!styleReady||flying()) return;
  const moved=NM.at?meters(NM.at[1],NM.at[0],S.lat,S.lng):1e9, D=doorSig(); if(moved>25||D!==NM.sig||performance.now()-NM.t>8000){ NM.sig=D; safe('names',pick); } });
window.NAMES={state:NM,set:setOn,layout,wallsOf};
})();
