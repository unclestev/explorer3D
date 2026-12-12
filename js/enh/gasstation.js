/* Gas stations and electric car chargers outside (owner 2026-12-11: "gas stations... look appropriate"; 2026-12-12: "place the pumps
   along the bigger, busier street, and make them as large as necessary for the property... incorporate electric vehicle charger
   location data... distinguish between tesla and others").
   Data: OpenStreetMap through Overpass (`amenity=fuel`, `building=roof` beside one, `amenity=charging_station`), 8 km round the car,
   cached per area as `ydFuel1:`. The tiles' fuel points are only the fallback when Overpass doesn't answer.
   Pumps:
     - a mapped canopy (building=roof at the station) is used as it is: its real outline, the game's solid building there is left out
       (window.TRJ.skip / ver are chained for that) and pump islands are laid out to its size;
     - otherwise the canopy is generated between the shop and the busiest street near it (road class), long side along that street,
       as big as fits (up to 12 pumps), inside the station's outline when one is mapped.
   Chargers: a row of stalls at the mapped point, one charger per mapped stall (`capacity`), turned along the nearest lane or street.
     Tesla (name / operator / network) gets a slim white post, others a graphite cabinet (fast) or a small green-capped post.
   All plain originals: no brand colours, logos or lettering.
   Drawn as a flat fill layer `gas-pad` (paving, stall lines; under the roads) and a fill-extrusion layer `gas-ext`.
   Off: localStorage ydGas=0. Not solid (cars and people pass through pumps and chargers). */
(()=>{
'use strict';
const {safe,onReady,onTick}=YD;
const SRC='gas-ext';
let off=false; try{ off=localStorage.getItem('ydGas')==='0'; }catch(e){}
const done=new Map();                 /* site id -> {feats, at:[lng,lat]} (an empty list = nowhere clear) */
const D={fuel:[],roofs:[],ev:[],at:null,busy:false,t:0,ver:0,ok:false};
let sig='', last=null;
const ACC=['#3d5a73','#2f6b5a','#7a4040','#4a4f58','#8a6a30','#5a4a78','#2f5f6f','#6a5a46'];
const hash=s=>{ let h=2166136261; for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; };
const KX=lat=>111320*Math.cos(lat*Math.PI/180);
const inP=(p,x,y)=>{ let c=false; for(let i=0,j=p.length-1;i<p.length;j=i++) if((p[i][1]>y)!==(p[j][1]>y)&&x<(p[j][0]-p[i][0])*(y-p[i][1])/(p[j][1]-p[i][1])+p[i][0]) c=!c; return c; };
const centre=r=>{ const n=r.length-(r[0][0]===r[r.length-1][0]&&r[0][1]===r[r.length-1][1]?1:0); let x=0,y=0; for(let i=0;i<n;i++){ x+=r[i][0]; y+=r[i][1]; } return [x/n,y/n]; };

/* ---------- shapes: a frame o = {lng, lat, kx, cx, cy, a}: metres from (lng, lat), turned by a ---------- */
const ll=(o,u,v)=>{ const ca=Math.cos(o.a), sa=Math.sin(o.a); return [o.lng+(o.cx+u*ca-v*sa)/o.kx, o.lat+(o.cy+u*sa+v*ca)/111320]; };
const ringOf=(o,u0,v0,hl,hw)=>[[-1,-1],[1,-1],[1,1],[-1,1],[-1,-1]].map(([i,j])=>ll(o,u0+i*hl,v0+j*hw));
const poly=(out,ring,props)=>out.push({type:'Feature',properties:props,geometry:{type:'Polygon',coordinates:[ring]}});
const box=(o,out,u,v,hl,hw,b,h,c)=>poly(out,ringOf(o,u,v,hl,hw),{b,h,c});
const flat=(o,out,u,v,hl,hw,c)=>poly(out,ringOf(o,u,v,hl,hw),{pad:1,c});

/* ---------- the streets round a point ---------- */
const RANK={trunk:6,primary:5,secondary:4,tertiary:3,minor:2,residential:2,unclassified:2,service:1};
/* the closest point of each nearby road piece: {d, rank, x, y (metres east / north of the point), a (its direction)} */
function roadsAt(lng,lat,within){ const G=typeof roadGeo!=='undefined'?roadGeo:null; if(!G||!G.segs) return [];
  const k=KX(G.lat), px=(lng-G.lng)*k, py=(lat-G.lat)*111320, out=[];
  for(const s of G.segs){ const rank=RANK[s[6]]||0; if(!rank) continue; const dx=s[2]-s[0], dy=s[3]-s[1], L2=dx*dx+dy*dy||1, t=Math.max(0,Math.min(1,((px-s[0])*dx+(py-s[1])*dy)/L2)), x=s[0]+t*dx-px, y=s[1]+t*dy-py, d=Math.hypot(x,y);
    if(d<within) out.push({d,rank,x,y,a:Math.atan2(dy,dx),half:s[4]||4}); }
  return out; }
/* the busiest street a station fronts: highest class, then nearest */
const busiest=(lng,lat)=>roadsAt(lng,lat,110).sort((a,b)=>b.rank-a.rank||a.d-b.d)[0]||null;

const rc=(lng,lat)=>{ try{ return roadClear(lng,lat); }catch(e){ return 99; } };
const bc=(lng,lat)=>{ try{ return bldClear(lng,lat); }catch(e){ return 99; } };

/* ---------- pumps ---------- */
/* the price pole at the street's edge, level with the station */
function pole(out,acc,at,st){ if(!st) return; const kx=KX(at[1]), tx=Math.cos(st.a), ty=Math.sin(st.a); const n=Math.hypot(st.x,st.y)||1, nx=-st.x/n, ny=-st.y/n;      /* (nx,ny): from the street toward the station */
  for(const s of [14,-14,9,-9,20,-20]){ const x=st.x+tx*s+nx*(st.half+2.5), y=st.y+ty*s+ny*(st.half+2.5), lng=at[0]+x/kx, lat=at[1]+y/111320;
    if(rc(lng,lat)<.8||bc(lng,lat)<1.5) continue; const p={lng,lat,kx,cx:0,cy:0,a:st.a};
    box(p,out,0,0,.2,.2,0,6,'#8e959c'); box(p,out,0,0,.9,.22,6,8,acc); return; } }
/* one island with its pumps and posts: at v across the canopy, nu pumps spaced along it */
function island(o,out,v,nu,sp,acc,ok){ const half=(nu-1)*sp/2;
  const us=[]; for(let i=0;i<nu;i++){ const u=-half+i*sp; if(!ok||ok(u,v)) us.push(u); } if(!us.length) return;
  const u0=us[0], u1=us[us.length-1];
  box(o,out,(u0+u1)/2,v,(u1-u0)/2+1.6,.55,0,.18,'#b9b7ae');
  for(const u of us){ box(o,out,u,v,.5,.26,.18,1.5,'#e4e6e8'); box(o,out,u,v,.5,.26,1.5,1.95,'#2a2e34'); box(o,out,u,v,.5,.26,1.95,2.0,acc);
    if(!ok||ok(u+1.15,v)) box(o,out,u+1.15,v,.18,.18,.18,4.5,'#d8dadc'); } }
function apron(o,out,hl,hw){ flat(o,out,0,0,hl+4,hw+4,'#4b4e53'); flat(o,out,0,0,hl+.8,hw+.8,'#a9aaa6'); }

/* a mapped canopy: ring in lng/lat */
function mapped(site){ const ring=site.ring, out=[], acc=ACC[hash(site.id)%ACC.length], c=centre(ring), kx=KX(c[1]), p=ring.map(q=>[(q[0]-c[0])*kx,(q[1]-c[1])*111320]);
  /* its own long axis: the smallest box along one of its sides */
  let best=null; for(let i=0;i+1<p.length;i++){ const a=Math.atan2(p[i+1][1]-p[i][1],p[i+1][0]-p[i][0]), ca=Math.cos(a), sa=Math.sin(a); let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9;
    for(const q of p){ const u=q[0]*ca+q[1]*sa, v=-q[0]*sa+q[1]*ca; u0=Math.min(u0,u); u1=Math.max(u1,u); v0=Math.min(v0,v); v1=Math.max(v1,v); }
    const A=(u1-u0)*(v1-v0); if(!best||A<best.A) best={A,a,u0,u1,v0,v1}; }
  if(!best) return out; let {a,u0,u1,v0,v1}=best; const um=(u0+u1)/2, vm=(v0+v1)/2, cx=um*Math.cos(a)-vm*Math.sin(a), cy=um*Math.sin(a)+vm*Math.cos(a);
  let L=u1-u0, W=v1-v0; if(W>L){ a+=Math.PI/2; const t=L; L=W; W=t; }
  const o={lng:c[0],lat:c[1],kx,cx,cy,a};
  apron(o,out,L/2,W/2);
  poly(out,ring,{b:4.5,h:5.5,c:acc}); poly(out,ring.map(q=>[c[0]+(q[0]-c[0])*.985,c[1]+(q[1]-c[1])*.985]),{b:5.5,h:5.6,c:'#e8eaec'});
  const nv=W>=17?3:W>=8.5?2:1, nu=Math.max(1,Math.min(8,Math.floor((L-2)/6))), sp=Math.min(7,(L-3)/nu), gap=W/nv;
  const ok=(u,v)=>{ const q=ll(o,u,v); return inP(ring,q[0],q[1]); };
  for(let j=0;j<nv;j++) island(o,out,(j-(nv-1)/2)*gap,nu,sp,acc,ok);
  pole(out,acc,[site.lng,site.lat],busiest(site.lng,site.lat));
  return out; }

/* no canopy on the map: pick the biggest that fits between the shop and the busiest street */
const SIZES=[[6,2],[5,2],[4,2],[3,2],[4,1],[2,2],[3,1],[2,1]];             /* [pumps along, islands] */
function fits(o,hl,hw,road,lot){ const nu=Math.ceil(hl/2.5), nv=Math.ceil(hw/2.5);
  for(let i=-nu;i<=nu;i++) for(let j=-nv;j<=nv;j++){ const q=ll(o,i/nu*(hl+.5),j/nv*(hw+.5));
    if(lot&&!inP(lot,q[0],q[1])) return false; if(bc(q[0],q[1])<1.5||rc(q[0],q[1])<road) return false; }
  return true; }
function generated(site){ const st=busiest(site.lng,site.lat), kx=KX(site.lat), acc=ACC[hash(site.id)%ACC.length];
  const a=st?st.a:0, tx=Math.cos(a), ty=Math.sin(a); let nx=-ty, ny=tx; if(st&&(-st.x*nx-st.y*ny)<0){ nx=-nx; ny=-ny; }        /* square to the street, toward the station */
  /* candidate centres: out from the street toward the station and along it, the ones nearest the street and the station first */
  const spots=[]; for(let d=6;d<=56;d+=3) for(let s=-36;s<=36;s+=4){ const x=(st?st.x:0)+nx*d+tx*s, y=(st?st.y:0)+ny*d+ty*s, far=Math.hypot(x,y); if(far<=48) spots.push({x,y,score:d*.8+far}); }
  spots.sort((p,q)=>p.score-q.score);
  for(const lot of site.lot?[site.lot,null]:[null]) for(const [nu,nv] of SIZES){ const hl=nu*3+1.5, hw=nv===2?6:3.6;
    for(const road of [.6,-1.5]) for(const p of spots){ const o={lng:site.lng,lat:site.lat,kx,cx:p.x,cy:p.y,a};
      if(!fits(o,hl,hw,road,lot)) continue;
      const out=[]; apron(o,out,hl,hw); box(o,out,0,0,hl,hw,4.5,5.5,acc); box(o,out,0,0,hl-.15,hw-.15,5.5,5.6,'#e8eaec');
      for(let j=0;j<nv;j++) island(o,out,nv===1?0:(j?2.9:-2.9),nu,6,acc);
      pole(out,acc,[site.lng,site.lat],st); return out; } }
  return []; }

/* ---------- chargers ---------- */
function chargers(site){ const out=[], kx=KX(site.lat), n=site.n, near=roadsAt(site.lng,site.lat,45).sort((a,b)=>a.d-b.d)[0];
  const a=near?near.a:0, hl=n*1.45; let nx=-Math.sin(a), ny=Math.cos(a);
  if(near&&(near.x*nx+near.y*ny)<0){ nx=-nx; ny=-ny; }                       /* +n points at the lane: chargers stand at the far end of the stall */
  /* the mapped point, nudged off a building or out of a street if need be */
  let o=null; for(const d of [0,3,-3,6,-6,9,-9,13]){ for(const road of [.3,-1.5]){ const t={lng:site.lng,lat:site.lat,kx,cx:-nx*d,cy:-ny*d,a};
      if(fits(t,hl,2.8,road,null)){ o=t; break; } } if(o) break; }
  if(!o) o={lng:site.lng,lat:site.lat,kx,cx:0,cy:0,a};
  const side=(-Math.sin(a)*nx+Math.cos(a)*ny)>0?1:-1;                         /* which v of the frame faces the lane */
  flat(o,out,0,0,hl+.6,3.4,'#4b4e53');
  for(let i=0;i<=n;i++) flat(o,out,-hl+i*2.9,0,.07,2.7,'#e8eaec');
  for(let i=0;i<n;i++){ const u=-hl+1.45+i*2.9, v=-side*3;
    if(site.tesla&&site.fast){ box(o,out,u,v,.17,.11,0,1.75,'#f2f3f4'); box(o,out,u,v,.18,.12,1.15,1.35,'#2a2e34'); box(o,out,u,v,.28,.13,1.75,1.86,'#f2f3f4'); }
    else if(site.tesla){ box(o,out,u,v,.07,.07,0,1.0,'#8e959c'); box(o,out,u,v,.16,.09,1.0,1.45,'#f2f3f4'); }
    else if(site.fast){ box(o,out,u,v,.36,.24,0,1.85,'#3a4048'); box(o,out,u,v,.38,.26,1.2,1.55,'#2f8f7a'); box(o,out,u,v,.4,.28,1.85,1.95,'#c9ced3'); }
    else { box(o,out,u,v,.13,.13,0,1.25,'#aeb4ba'); box(o,out,u,v,.16,.16,1.25,1.42,'#3d9a63'); }
    box(o,out,u-.6,v,.05,.05,0,.9,'#e0b83a'); }                              /* a bollard beside each */
  return out; }

/* ---------- the data ---------- */
function parse(j){ const fuel=[], roofs=[], ev=[];
  for(const e of j.elements||[]){ const t=e.tags||{}, ring=e.geometry&&e.geometry.length>3?e.geometry.map(q=>[q.lon,q.lat]):null;
    const c=e.lat!=null?[e.lon,e.lat]:ring?centre(ring):null; if(!c) continue;
    if(t.building==='roof'&&ring) roofs.push({id:'r'+e.id,ring,c});
    if(t.amenity==='fuel') fuel.push({id:'f'+e.id,lng:c[0],lat:c[1],lot:ring&&!t.building?ring:null});
    else if(t.amenity==='charging_station'&&t.access!=='private'){ const who=[t.name,t.brand,t.operator,t.network].join(' '), tesla=/tesla|supercharger/i.test(who);
      const dc=Object.keys(t).some(k=>/^socket:(type1_combo|type2_combo|chademo|tesla_supercharger)$/.test(k));
      const fast=tesla?!/destination/i.test(who):dc||/electrify|evgo|pulse|recharge|fast/i.test(who);
      ev.push({id:'e'+e.id,lng:c[0],lat:c[1],tesla,fast,n:Math.max(1,Math.min(24,parseInt(t.capacity,10)||(tesla&&fast?8:2)))}); } }
  /* several mapped posts side by side are one row */
  const rows=[]; for(const e of ev){ const r=rows.find(r=>r.tesla===e.tesla&&r.fast===e.fast&&meters(r.lat,r.lng,e.lat,e.lng)<28);
    if(r) r.n=Math.min(24,r.n+e.n); else rows.push(Object.assign({},e)); }
  /* each canopy belongs to the station within 70 m; a station mapped twice (point and area) counts once */
  const stations=[], used=new Set();
  for(const r of roofs){ const f=fuel.find(f=>meters(f.lat,f.lng,r.c[1],r.c[0])<70); if(!f) continue; used.add(r.id); stations.push({id:r.id,lng:f.lng,lat:f.lat,ring:r.ring}); }
  for(const f of fuel){ if(stations.some(s=>meters(s.lat,s.lng,f.lat,f.lng)<70)) continue; stations.push(f); }
  D.fuel=stations; D.roofs=roofs.filter(r=>used.has(r.id)); D.ev=rows; D.ok=true; D.ver++; done.clear(); sig=''; }
function load(){ if(D.busy) return; D.busy=true; const lat=S.lat, lng=S.lng, ck='ydFuel1:'+lat.toFixed(1)+','+lng.toFixed(1); D.at=[lat,lng]; D.t=Date.now();
  try{ const c=JSON.parse(localStorage.getItem(ck)||'null'); if(c) parse(c); }catch(e){}
  const a='(around:8000,'+lat.toFixed(4)+','+lng.toFixed(4)+')';
  const q='[out:json][timeout:25];nwr["amenity"="fuel"]'+a+'->.f;(.f;way["building"="roof"](around.f:70);nwr["amenity"="charging_station"]'+a+';);out geom tags;';
  ovFetch(q).then(j=>{ const els=(j.elements||[]).map(e=>{ const b=e.bounds; return {type:e.type,id:e.id,lat:e.lat!=null?e.lat:e.type==='relation'&&b?(b.minlat+b.maxlat)/2:undefined,lon:e.lon!=null?e.lon:e.type==='relation'&&b?(b.minlon+b.maxlon)/2:undefined,geometry:e.geometry,tags:e.tags}; });
      try{ localStorage.setItem(ck,JSON.stringify({elements:els})); }catch(e){} safe('fuel data',()=>parse({elements:els})); D.busy=false; })
    .catch(()=>{ D.busy=false; D.t=Date.now()-180000; }); }          /* try again shortly */

/* ---------- the game's solid building under a mapped canopy is left out (chained onto Traughber's own skip) ---------- */
function skip(r){ if(off||!r||!r.length||!D.roofs.length) return false; let x=0,y=0; for(const q of r){ x+=q[0]; y+=q[1]; } x/=r.length; y/=r.length;
  for(const f of D.roofs){ if(Math.abs(f.c[0]-x)>.001||Math.abs(f.c[1]-y)>.001) continue; if(inP(f.ring,x,y)) return true; }
  return false; }
function chain(){ const T=window.TRJ||(window.TRJ={}); if(T.gasChained) return; T.gasChained=true;
  const s0=T.skip, v0=T.ver; T.skip=r=>!!(s0&&s0(r))||skip(r); T.ver=()=>(v0?v0():0)+'g'+D.ver; }

/* ---------- drawing ---------- */
function roadLayer(){ try{ const l=map.getStyle().layers.find(l=>l.type==='line'&&(l['source-layer']==='transportation'||l.source==='roads-smooth')); if(l) return l.id; }catch(e){}
  return map.getLayer('wall-3d')?'wall-3d':undefined; }
function layers(){ safe('gas layers',()=>{
  if(!map.getSource(SRC)) map.addSource(SRC,{type:'geojson',data:last||{type:'FeatureCollection',features:[]}});
  if(!map.getLayer('gas-pad')) map.addLayer({id:'gas-pad',type:'fill',source:SRC,minzoom:15,filter:['==',['get','pad'],1],paint:{'fill-color':['get','c'],'fill-opacity':1}},roadLayer());
  if(!map.getLayer(SRC)) map.addLayer({id:SRC,type:'fill-extrusion',source:SRC,minzoom:15,filter:['!=',['get','pad'],1],paint:{'fill-extrusion-color':['get','c'],'fill-extrusion-base':['get','b'],'fill-extrusion-height':['get','h'],'fill-extrusion-vertical-gradient':false,'fill-extrusion-opacity':1}},map.getLayer('wall-3d')?'wall-3d':undefined); }); }

function tileFuel(){ let fs=[]; try{ fs=map.querySourceFeatures(bSrc,{sourceLayer:'poi',filter:['==',['get','class'],'fuel']}); }catch(e){ return []; }
  const out=[]; for(const f of fs){ const c=f.geometry&&f.geometry.coordinates; if(c&&!out.some(s=>meters(s.lat,s.lng,c[1],c[0])<50)) out.push({id:'t'+c[0].toFixed(5)+','+c[1].toFixed(5),lng:c[0],lat:c[1]}); }
  return out; }
function tick(){ if(off||typeof S==='undefined'||mode==='glider'||!map||!map.getSource) return; chain();
  if(!D.at||meters(D.at[0],D.at[1],S.lat,S.lng)>4000||(!D.ok&&Date.now()-D.t>200000)) load();
  if(!D.ok&&D.busy&&Date.now()-D.t<60000) return;                             /* give Overpass a minute before falling back to the tiles */
  let todo=null; for(const s of (D.ok?D.fuel:tileFuel()).concat(D.ev)) if(!done.has(s.id)&&meters(s.lat,s.lng,S.lat,S.lng)<220){ todo=s; break; }   /* one a tick: the buildings round it must be loaded, and fitting takes a moment */
  if(todo){ try{ if(!roadGeo.segs||meters(roadGeo.lat,roadGeo.lng,S.lat,S.lng)>150) rebuildRoadGeo(); }catch(e){}
    const feats=safe('gas place',()=>todo.n?chargers(todo):todo.ring?mapped(todo):generated(todo))||[]; done.set(todo.id,{feats,at:[todo.lng,todo.lat]}); }
  const feats=[]; for(const [k,v] of done) if(meters(v.at[1],v.at[0],S.lat,S.lng)<900) for(const g of v.feats) feats.push(g);
  const s=feats.length+':'+done.size; if(s===sig) return; sig=s; last={type:'FeatureCollection',features:feats};
  const src=map.getSource(SRC); if(src) src.setData(last); else layers(); }
onReady(function gasstation(){ if(off) return; chain(); layers(); map.on('styledata',()=>{ if(!map.getLayer(SRC)) layers(); }); });
onTick(1200,tick);
window.GAS={done,data:D,skip,get off(){ return off; }};
})();
