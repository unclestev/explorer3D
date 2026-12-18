/* Golf courses (owner 2026-12-15: "plot the actual courses using the database data... with water and sand traps and other course
   items", "ideally this would be available on any golf course"). Nothing is stored per course in the game: when you come near one,
   its mapped features (OpenStreetMap golf=hole / green / tee / fairway / bunker / water / cart path) are read from Overpass, drawn
   here and kept in this browser's storage. Playing a round is js/enh/golfplay.js.
   A course with greens and tees but no mapped hole lines gets holes paired up from them and is marked estimated.
   window.GOLFMAP = {courses(), load(), frame(lat,lng), parse(info,els)} */
(()=>{
'use strict';
const {safe,onReady,onTick,mz}=YD;
const hyp=Math.hypot, EMPTY={type:'FeatureCollection',features:[]};
const LISTR=6000, NEAR=1800, KEEP=3;
let found=[], foundAt=null, busy=false, retryT=0, dirty2=false;
const loaded=new Map();                                     /* id -> course, newest last */

function frame(lat0,lng0){ const kx=111320*Math.cos(lat0*Math.PI/180), ky=111320;
  return {lat0,lng0,xy:(lat,lng)=>[(lng-lng0)*kx,(lat-lat0)*ky],ll:(x,y)=>[+(lng0+x/kx).toFixed(7),+(lat0+y/ky).toFixed(7)]}; }
function inRing(r,x,y){ let c=false; for(let i=0,j=r.length-1;i<r.length;j=i++){ const a=r[i],b=r[j]; if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]) c=!c; } return c; }
const centre=r=>{ let x=0,y=0; for(const p of r){ x+=p[0]; y+=p[1]; } return [x/r.length,y/r.length]; };
const dist=(a,b)=>hyp(a[0]-b[0],a[1]-b[1]);
const len=l=>{ let s=0; for(let i=1;i<l.length;i++) s+=dist(l[i-1],l[i]); return s; };

/* ---------- the course's outline: line segments, so a multipolygon's pieces work without joining them ---------- */
function inEdge(edge,x,y){ let c=false; for(const [a,b] of edge) if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]) c=!c; return c; }
function edgeDist(edge,x,y){ let best=1e9; for(const [a,b] of edge) best=Math.min(best,YD.psd(x,y,a[0],a[1],b[0],b[1])[0]); return best; }

/* ---------- the map elements -> a course ---------- */
function parse(info,els){
  const b=info.bb, F=frame((b[0]+b[2])/2,(b[1]+b[3])/2);
  const pts=g=>g.map(q=>F.xy(q.lat,q.lon));
  const edge=[];
  for(const e of els){ if((e.tags||{}).leisure!=='golf_course') continue;
    const ways=e.members?e.members.filter(m=>m.geometry&&m.role!=='inner').map(m=>m.geometry):e.geometry?[e.geometry]:[];
    for(const g of ways){ const P=pts(g); for(let i=1;i<P.length;i++) edge.push([P[i-1],P[i]]); } }
  const inside=p=>!edge.length||inEdge(edge,p[0],p[1])||edgeDist(edge,p[0],p[1])<35;
  const A={rough:[],fairway:[],water:[],tee:[],green:[],bunker:[],path:[]}, holes=[], pins=[], house=[], lots=[], bldgs=[], clubs=[];
  for(const e of els){ const t=e.tags||{}, g=t.golf;
    if(t.leisure==='golf_course') continue;
    if(e.type==='node'){ const p=F.xy(e.lat,e.lon); if(!inside(p)) continue; if(g==='pin') pins.push(p); else if(g==='clubhouse'||t.amenity==='clubhouse'||t.club==='golf') house.push(p); continue; }
    if(!e.geometry||e.geometry.length<2) continue;
    const P=pts(e.geometry);
    if(t.amenity==='parking'){ if(P.length>3) lots.push(P); continue; }
    if(t.building&&g!=='clubhouse'&&t.building!=='clubhouse'&&t.amenity!=='clubhouse'&&t.club!=='golf'){ if(P.length>3) bldgs.push({P,t}); continue; }
    if(!inside(centre(P))) continue;
    if(g==='hole'){ holes.push({ref:parseInt(t.ref,10)||0,par:parseInt(t.par,10)||0,line:P}); continue; }
    if(g==='cartpath'||g==='path'){ A.path.push(P); continue; }
    if(g==='clubhouse'||t.amenity==='clubhouse'||t.building==='clubhouse'||t.club==='golf'){ house.push(centre(P)); if(P.length>3) clubs.push({P,t}); continue; }
    if(P.length<4) continue;
    const k=g==='green'?'green':g==='tee'?'tee':g==='fairway'?'fairway':g==='bunker'?'bunker':g==='rough'?'rough':(g==='water_hazard'||g==='lateral_water_hazard'||t.natural==='water')?'water':null;
    if(k) A[k].push(P); }
  const H=buildHoles(holes,A,pins,house);
  return Object.assign({id:info.id,name:info.name||'Golf course',F,edge,A,pins,house},H,{shop:pickShop(edge,inside,clubs,bldgs,lots,H.holes,house)}); }

/* ---------- the pro shop: a building the map knows, by the parking lot; failing that, one built here ---------- */
const area=P=>{ let s=0; for(let i=0;i<P.length;i++){ const a=P[i], b=P[(i+1)%P.length]; s+=a[0]*b[1]-b[0]*a[1]; } return Math.abs(s)/2; };
/* the wall nearest a point, and which way is out */
function entrance(P,toward){ let best=null, bd=1e9; const c=centre(P);
  for(let i=0;i<P.length;i++){ const a=P[i], b=P[(i+1)%P.length], L=dist(a,b); if(L<3) continue; const m=[(a[0]+b[0])/2,(a[1]+b[1])/2], d=dist(m,toward); if(d<bd){ bd=d; best={a,b,m,L}; } }
  if(!best) return null;
  const ux=(best.b[0]-best.a[0])/best.L, uy=(best.b[1]-best.a[1])/best.L; let nx=uy, ny=-ux;
  if((best.m[0]-c[0])*nx+(best.m[1]-c[1])*ny<0){ nx=-nx; ny=-ny; }
  return {door:best.m,nrm:[nx,ny],wall:best.L}; }
const NOT=/^(church|school|retail|industrial|warehouse|apartments|house|residential|detached|garage|garages|hotel|hospital|kindergarten|university|civic)$/;
function pickShop(edge,inside,clubs,bldgs,lots,holes,house){
  const near=P=>{ const c=centre(P); return !edge.length||inEdge(edge,c[0],c[1])||edgeDist(edge,c[0],c[1])<220; };
  const L=lots.filter(P=>near(P)&&area(P)>250).sort((a,b)=>{ const ia=edge.length&&inEdge(edge,...centre(a))?0:1, ib=edge.length&&inEdge(edge,...centre(b))?0:1; return ia-ib||area(b)-area(a); });   /* lots on the course first */
  const tee=holes.length?holes[0].tee:[0,0], big=holes.length>=18;
  let bld=null, lot=null;
  if(clubs.length) bld=clubs.slice().sort((a,b)=>area(b.P)-area(a.P))[0].P;
  if(!bld){ const n=bldgs.find(b=>/pro ?shop|club ?house|golf/i.test(b.t.name||'')); if(n) bld=n.P; }
  const nearest=c=>{ let b=null, bd=150; for(const l of L){ const d=dist(centre(l),c); if(d<bd){ bd=d; b=l; } } return b; };
  if(bld) lot=nearest(centre(bld));
  else{ let bs=0;                                              /* the biggest building by one of the course's biggest lots */
    for(const l of L.slice(0,4)){ const lc=centre(l); for(const b of bldgs){ const a=area(b.P), c=centre(b.P), d=dist(c,lc), bt=b.t.building;
        if(a<150||a>2500||d>110||NOT.test(bt)||edge.length&&!inEdge(edge,c[0],c[1])&&edgeDist(edge,c[0],c[1])>15) continue;      /* on the course's own land, not a church or a store next door */
        const home=Math.min(dist(c,tee),holes.length?dist(c,holes[holes.length-1].pin):1e9), sc=Math.min(a,1800)/(d+30)*Math.sqrt(area(l))/(1+home/250);   /* a clubhouse stands near the first tee and the last green */ if(sc>bs){ bs=sc; bld=b.P; lot=l; } } } }
  if(bld){ const e=entrance(bld,lot?centre(lot):house[0]||tee); if(e){ const t=(bldgs.find(b=>b.P===bld)||{}).t||{}; return {kind:'mapped',P:bld,door:e.door,nrm:e.nrm,wall:e.wall,lot:lot?centre(lot):null,h:+t.height||(+t['building:levels']?+t['building:levels']*3.2:6)}; } }
  /* none mapped: a clubhouse built at the lot's edge (a bigger one for an 18-hole course), or behind the first tee */
  let c, dir;
  if(L.length){ const lc=centre(L[0]), r=Math.sqrt(area(L[0])/Math.PI); dir=[tee[0]-lc[0],tee[1]-lc[1]]; const d=hyp(dir[0],dir[1])||1; dir=[dir[0]/d,dir[1]/d]; c=[lc[0]+dir[0]*(r+12),lc[1]+dir[1]*(r+12)]; }
  else{ const h=holes[0], d=h?[h.line[1][0]-h.tee[0],h.line[1][1]-h.tee[1]]:[0,1], n=hyp(d[0],d[1])||1; dir=[-d[0]/n,-d[1]/n]; c=[tee[0]+dir[0]*40,tee[1]+dir[1]*40]; }
  const w=big?28:holes.length>=9?20:13, dp=big?14:10, ux=-dir[1], uy=dir[0], P=[[-w/2,-dp/2],[w/2,-dp/2],[w/2,dp/2],[-w/2,dp/2]].map(q=>[c[0]+ux*q[0]+dir[0]*q[1],c[1]+uy*q[0]+dir[1]*q[1]]);
  return {kind:'built',P,door:[c[0]-dir[0]*dp/2,c[1]-dir[1]*dp/2],nrm:[-dir[0],-dir[1]],wall:w,lot:L.length?centre(L[0]):null,h:5}; }

const greenAt=(A,p,r)=>{ let best=null, bd=r; for(const g of A.green){ if(inRing(g,p[0],p[1])) return g; const d=dist(centre(g),p); if(d<bd){ bd=d; best=g; } } return best; };
const parFor=m=>m<230?3:m<430?4:5;
function buildHoles(raw,A,pins,house){
  let estimated=false, holes=[];
  for(const h of raw){ const L=h.line.slice(); if(L.length<2||len(L)<40) continue;
    if(greenAt(A,L[0],20)&&!greenAt(A,L[L.length-1],20)) L.reverse();          /* mapped green-first */
    holes.push({ref:h.ref,par:h.par,line:L}); }
  if(!holes.length&&A.green.length>2&&A.tee.length){                            /* no hole lines: pair each green with a tee */
    estimated=true; const used=new Set(), tees=A.tee.map(centre);
    for(const g of A.green){ const c=centre(g); let best=-1, bs=1e9;
      tees.forEach((t,i)=>{ if(used.has(i)) return; const d=dist(t,c); if(d<90||d>550) return; const s=Math.abs(d-300); if(s<bs){ bs=s; best=i; } });
      if(best<0) continue; const t=tees[best]; tees.forEach((q,i)=>{ if(dist(q,t)<40) used.add(i); }); holes.push({ref:0,par:0,line:[t,c]}); } }
  /* order: by number (a 27-hole club repeats 1-9: each next one is the tee nearest the last green), else as you'd walk them */
  const out=[]; let at=house[0]||[0,0]; const left=holes.slice();
  const take=list=>{ let best=list[0]; for(const h of list) if(dist(h.line[0],at)<dist(best.line[0],at)) best=h; left.splice(left.indexOf(best),1); out.push(best); at=best.line[best.line.length-1]; };
  const refs=[...new Set(holes.map(h=>h.ref).filter(Boolean))].sort((a,b)=>a-b);
  for(const r of refs) take(left.filter(h=>h.ref===r));
  if(!refs.length) while(left.length&&out.length<18) take(left);
  return {estimated,holes:out.slice(0,18).map((h,i)=>{
    const tee=h.line[0], end=h.line[h.line.length-1], green=greenAt(A,end,35);
    let pin=end, pd=30; for(const p of pins){ const d=dist(p,end); if(d<pd){ pd=d; pin=p; } }
    return {n:h.ref||i+1,par:h.par||parFor(len(h.line)),line:h.line,tee,pin,green,metres:Math.round(len(h.line))}; })}; }

/* ---------- drawing ---------- */
const COL={rough:'#5c8f45',fairway:'#72b554',tee:'#86c662',green:'#8fd06a',fringe:'#79bd5a',bunker:'#e6d3a0',water:'#3f86b8'};
const ORD={rough:1,fairway:2,water:3,tee:4,fringe:5,green:6,bunker:7};
function features(){
  const paint=[], paths=[], up=[];
  for(const C of loaded.values()){ const ll=p=>C.F.ll(p[0],p[1]);
    const poly=(arr,P,p)=>{ const r=P.map(ll); const a=r[0], z=r[r.length-1]; if(a[0]!==z[0]||a[1]!==z[1]) r.push(a); arr.push({type:'Feature',properties:p,geometry:{type:'Polygon',coordinates:[r]}}); };
    const block=(x,y,r,b,h,c)=>poly(up,[[x-r,y-r],[x+r,y-r],[x+r,y+r],[x-r,y+r]],{c,b,h});
    for(const g of C.A.green){ const c=centre(g); poly(paint,g.map(p=>{ const d=dist(p,c)||1; return [p[0]+(p[0]-c[0])/d*2.2,p[1]+(p[1]-c[1])/d*2.2]; }),{c:COL.fringe,o:ORD.fringe}); }
    for(const k of ['rough','fairway','water','tee','green','bunker']) for(const P of C.A[k]) poly(paint,P,{c:COL[k],o:ORD[k]});
    for(const P of C.A.path) paths.push({type:'Feature',properties:{},geometry:{type:'LineString',coordinates:P.map(ll)}});
    if(C.shop) shopFeatures(C,poly,up);
    for(const h of C.holes){ const [x,y]=h.pin;
      block(x,y,.035,0,2.3,'#f4f4ee'); poly(up,[[x+.03,y-.02],[x+.62,y-.02],[x+.62,y+.02],[x+.03,y+.02]],{c:'#d8262c',b:1.85,h:2.28});
      if(!h.green) poly(paint,Array.from({length:20},(_,i)=>[x+Math.cos(i*Math.PI/10)*9,y+Math.sin(i*Math.PI/10)*9]),{c:COL.green,o:ORD.green});
      const nx=h.line[1][0]-h.tee[0], ny=h.line[1][1]-h.tee[1], L=hyp(nx,ny)||1;
      for(const s of [-1,1]) block(h.tee[0]-ny/L*2.4*s,h.tee[1]+nx/L*2.4*s,.12,0,.28,'#f2c618'); } }
  return {paint,paths,up}; }
/* ---------- the pro shop's sign, canopy and flag ---------- */
const FONT={P:['11110','10001','10001','11110','10000','10000','10000'],R:['11110','10001','10001','11110','10100','10010','10001'],O:['01110','10001','10001','10001','10001','10001','01110'],
  S:['01111','10000','10000','01110','00001','00001','11110'],H:['10001','10001','10001','11111','10001','10001','10001'],C:['01110','10001','10000','10000','10000','10001','01110'],
  E:['11111','10000','10000','11110','10000','10000','11111'],K:['10001','10010','10100','11000','10100','10010','10001'],I:['11111','00100','00100','00100','00100','00100','11111'],
  N:['10001','11001','10101','10011','10001','10001','10001'],G:['01110','10001','10000','10111','10001','10001','01110'],L:['10000','10000','10000','10000','10000','10000','11111'],
  F:['11111','10000','10000','11110','10000','10000','10000']};
function shopFeatures(C,poly,up){
  const sh=C.shop, [dx,dy]=sh.door, [nx,ny]=sh.nrm, rx=-ny, ry=nx, at=(s,o)=>[dx+rx*s+nx*o,dy+ry*s+ny*o];
  const rect=(s0,s1,o0,o1,b,h,c)=>poly(up,[at(s0,o0),at(s1,o0),at(s1,o1),at(s0,o1)],{c,b,h});
  const roof=sh.kind==='built'?5.9:Math.max(3,sh.h||6);
  if(sh.kind==='built'){ const c=centre(sh.P); poly(up,sh.P,{c:'#efe6d0',b:0,h:5}); poly(up,sh.P.map(p=>[c[0]+(p[0]-c[0])*1.07,c[1]+(p[1]-c[1])*1.07]),{c:'#14532d',b:5,h:5.9});
    rect(-1.6,1.6,-.05,.12,0,2.5,'#7c2d12'); }
  rect(-4.5,4.5,0,3.6,3.3,3.65,'#15803d'); for(const s of [-4.4,4.1]) rect(s,s+.3,3.2,3.5,0,3.3,'#f8fafc');      /* canopy over the door */
  /* the sign stands on the roof above the door, facing the way you arrive */
  const W=Math.max(9,Math.min(14.6,(sh.wall||14)-.8)), px=(W-1.2)/47, p2=px/2, H=px*14.4, z0=roof+.7, o0=-1.15, o1=-.85, ox=o1+.01;
  for(const s of [-W*.38,W*.38]) rect(s-.12,s+.12,o0+.05,o1-.05,roof,z0+.05,'#334155');
  rect(-W/2,W/2,o0,o1,z0,z0+H,'#14532d'); rect(-W/2-.1,W/2+.1,o0-.02,o1+.02,z0-.12,z0,'#facc15'); rect(-W/2-.1,W/2+.1,o0-.02,o1+.02,z0+H,z0+H+.12,'#facc15');
  rect(-W/2-.1,-W/2,o0-.02,o1+.02,z0,z0+H,'#facc15'); rect(W/2,W/2+.1,o0-.02,o1+.02,z0,z0+H,'#facc15');
  const word=(text,pp,zb)=>{ const tw=(text.length*6-1)*pp;
    for(let k=0;k<text.length;k++){ const g=FONT[text[k]]; if(!g) continue; const x0=-tw/2+k*6*pp;
      for(let row=0;row<7;row++){ let c=0; while(c<5){ if(g[row][c]!=='1'){ c++; continue; } let e=c; while(e<5&&g[row][e]==='1') e++;
          const b=zb+(6-row)*pp; rect(x0+c*pp,x0+e*pp,ox,ox+.07,b,b+pp,'#ffffff'); c=e; } } } };
  word('PRO SHOP',px,z0+H-1.2*px-7*px); word('CHECK IN',p2,z0+1.2*px);
  const fx=W/2+1.4; rect(fx,fx+.3,o0,o1,roof,roof+20,'#e5e7eb'); rect(fx+.3,fx+5.8,o0+.13,o1-.13,roof+16,roof+19.2,'#dc2626'); rect(fx+.3,fx+3,o0+.13,o1-.13,roof+16,roof+17.6,'#f8fafc'); }       /* a flagpole you can see from the road */
function put(){
  if(typeof map==='undefined'||!styleReady) return;
  if(!map.getSource('glf')){
    const L=map.getStyle().layers; const first=L.findIndex(l=>l.source==='roads-smooth'||(l.type==='line'&&l['source-layer']==='transportation'));
    const before=first>=0?L[first].id:undefined, src={type:'geojson',data:EMPTY,maxzoom:20,tolerance:0,buffer:8};
    map.addSource('glf',src); map.addSource('glfp',src); map.addSource('glfu',src);
    map.addLayer({id:'glf-paint',type:'fill',source:'glf',minzoom:12,layout:{'fill-sort-key':['get','o']},paint:{'fill-color':['get','c'],'fill-antialias':false}},before);
    map.addLayer({id:'glf-path',type:'line',source:'glfp',minzoom:14,layout:{'line-cap':'round','line-join':'round'},paint:{'line-color':'#bdb8ae','line-width':mz(2.4,1)}},before);
    map.addLayer({id:'glf-up',type:'fill-extrusion',source:'glfu',minzoom:15,paint:{'fill-extrusion-color':['get','c'],'fill-extrusion-base':['get','b'],'fill-extrusion-height':['get','h'],'fill-extrusion-vertical-gradient':false}},map.getLayer('hn-big')?'hn-big':undefined);
    dirty2=true; }
  if(dirty2){ const f=features(); for(const [id,a] of [['glf',f.paint],['glfp',f.paths],['glfu',f.up]]) map.getSource(id).setData({type:'FeatureCollection',features:a}); dirty2=false; if(typeof dirty!=='undefined') dirty=true; } }

/* ---------- reading the map ---------- */
const read=k=>{ try{ return JSON.parse(localStorage.getItem(k)||'null'); }catch(e){ return null; } };
function save(prefix,key,val,cap){ try{ const old=Object.keys(localStorage).filter(k=>k.startsWith(prefix)); if(old.length>=cap) old.forEach(k=>localStorage.removeItem(k)); localStorage.setItem(prefix+key,JSON.stringify(val)); }catch(e){} }
const r6=v=>+v.toFixed(6), geo=g=>g&&g.map(q=>({lat:r6(q.lat),lon:r6(q.lon)}));
const KEYS=['golf','ref','par','name','natural','building','amenity','club','leisure','height','building:levels'];
const slim=e=>{ const t={}; for(const k of KEYS) if(e.tags&&e.tags[k]!=null) t[k]=e.tags[k];
  return {type:e.type,lat:e.lat,lon:e.lon,tags:t,geometry:geo(e.geometry),members:e.members&&e.members.map(m=>({role:m.role,geometry:geo(m.geometry)}))}; };
function fail(e){ console.warn('[golf]',e&&e.message||e); retryT=Date.now()+45000; }
function loadList(){
  const ck=S.lat.toFixed(2)+','+S.lng.toFixed(2), cached=read('ydGolfL1:'+ck), at=[S.lat,S.lng];
  if(cached){ found=cached; foundAt=at; return; }
  busy=true;
  ovFetch(`[out:json][timeout:25];(way[leisure=golf_course](around:${LISTR},${S.lat},${S.lng});relation[leisure=golf_course](around:${LISTR},${S.lat},${S.lng}););out tags bb qt;`)
    .then(j=>{ found=(j.elements||[]).filter(e=>e.bounds).map(e=>({id:e.type[0]+e.id,type:e.type,ref:e.id,name:(e.tags||{}).name,bb:[e.bounds.minlat,e.bounds.minlon,e.bounds.maxlat,e.bounds.maxlon]})); foundAt=at; save('ydGolfL1:',ck,found,8); })
    .catch(fail).finally(()=>{ busy=false; }); }
function add(info,els){ const C=parse(info,els); C.bb=info.bb; loaded.delete(info.id); loaded.set(info.id,C); while(loaded.size>KEEP) loaded.delete(loaded.keys().next().value); dirty2=true; put();
  if(C.holes.length&&typeof toast==='function') toast('⛳ '+C.name+' · '+C.holes.length+' holes'+(C.estimated?' (layout estimated)':''),3200); }
const away=bb=>{ const dy=Math.max(bb[0]-S.lat,0,S.lat-bb[2])*111320, dx=Math.max(bb[1]-S.lng,0,S.lng-bb[3])*111320*Math.cos(S.lat*Math.PI/180); return hyp(dx,dy); };
function loadCourse(info){
  const cached=read('ydGolf2:'+info.id); if(cached){ add(info,cached); return; }
  busy=true; const bb=info.bb.join(',');
  const b2=[info.bb[0]-.0015,info.bb[1]-.0015,info.bb[2]+.0015,info.bb[3]+.0015].join(',');
  ovFetch(`[out:json][timeout:40];way[amenity=parking](${b2})->.p;(${info.type}(${info.ref});way[golf](${bb});node[golf](${bb});way[natural=water](${bb});way[amenity=clubhouse](${bb});way[building=clubhouse](${bb});nwr[club=golf](${bb});.p;way[building](around.p:100););out tags geom qt;`)
    .then(j=>{ if(!(j.elements||[]).length) throw new Error('empty answer'); const els=j.elements.map(slim); save('ydGolf2:',info.id,els,10); add(info,els); })
    .catch(fail).finally(()=>{ busy=false; }); }
function load(){
  if(typeof S==='undefined'||typeof ovFetch!=='function'||!styleReady) return;
  if(busy||Date.now()<retryT) return put();
  if(!foundAt||hyp((S.lat-foundAt[0])*111320,(S.lng-foundAt[1])*111320*Math.cos(S.lat*Math.PI/180))>2000) return loadList();
  const next=found.filter(c=>!loaded.has(c.id)&&away(c.bb)<NEAR).sort((a,b)=>away(a.bb)-away(b.bb))[0];
  if(next&&(loaded.size<KEEP||[...loaded.values()].some(c=>away(c.bb)>away(next.bb)+500))){
    if(loaded.size>=KEEP){ const far=[...loaded.values()].sort((a,b)=>away(b.bb)-away(a.bb))[0]; loaded.delete(far.id); }
    loadCourse(next); }
  else put(); }

window.GOLFMAP={redraw:()=>{ dirty2=true; },courses:()=>[...loaded.values()],list:()=>found,load,frame,parse,inRing,inEdge,edgeDist,centre,busy:()=>busy};
onReady(function golf(){ setTimeout(()=>safe('golf',load),5000); });
onTick(5000,function golfTick(){ if(typeof mode!=='undefined'&&mode!=='glider') safe('golf',load); });
})();
