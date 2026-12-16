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
  const A={rough:[],fairway:[],water:[],tee:[],green:[],bunker:[],path:[]}, holes=[], pins=[], house=[];
  for(const e of els){ const t=e.tags||{}, g=t.golf;
    if(t.leisure==='golf_course') continue;
    if(e.type==='node'){ const p=F.xy(e.lat,e.lon); if(!inside(p)) continue; if(g==='pin') pins.push(p); else if(g==='clubhouse'||t.amenity==='clubhouse'||t.club==='golf') house.push(p); continue; }
    if(!e.geometry||e.geometry.length<2) continue;
    const P=pts(e.geometry); if(!inside(centre(P))) continue;
    if(g==='hole'){ holes.push({ref:parseInt(t.ref,10)||0,par:parseInt(t.par,10)||0,line:P}); continue; }
    if(g==='cartpath'||g==='path'){ A.path.push(P); continue; }
    if(g==='clubhouse'||t.amenity==='clubhouse'||t.building==='clubhouse'||t.club==='golf'){ house.push(centre(P)); continue; }
    if(P.length<4) continue;
    const k=g==='green'?'green':g==='tee'?'tee':g==='fairway'?'fairway':g==='bunker'?'bunker':g==='rough'?'rough':(g==='water_hazard'||g==='lateral_water_hazard'||t.natural==='water')?'water':null;
    if(k) A[k].push(P); }
  return Object.assign({id:info.id,name:info.name||'Golf course',F,edge,A,pins,house},buildHoles(holes,A,pins,house)); }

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
    for(const h of C.holes){ const [x,y]=h.pin;
      block(x,y,.035,0,2.3,'#f4f4ee'); poly(up,[[x+.03,y-.02],[x+.62,y-.02],[x+.62,y+.02],[x+.03,y+.02]],{c:'#d8262c',b:1.85,h:2.28});
      if(!h.green) poly(paint,Array.from({length:20},(_,i)=>[x+Math.cos(i*Math.PI/10)*9,y+Math.sin(i*Math.PI/10)*9]),{c:COL.green,o:ORD.green});
      const nx=h.line[1][0]-h.tee[0], ny=h.line[1][1]-h.tee[1], L=hyp(nx,ny)||1;
      for(const s of [-1,1]) block(h.tee[0]-ny/L*2.4*s,h.tee[1]+nx/L*2.4*s,.12,0,.28,'#f2c618'); } }
  return {paint,paths,up}; }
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
const KEYS=['golf','ref','par','name','natural','building','amenity','club','leisure'];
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
  const cached=read('ydGolf1:'+info.id); if(cached){ add(info,cached); return; }
  busy=true; const bb=info.bb.join(',');
  ovFetch(`[out:json][timeout:40];(${info.type}(${info.ref});way[golf](${bb});node[golf](${bb});way[natural=water](${bb});way[amenity=clubhouse](${bb});way[building=clubhouse](${bb});nwr[club=golf](${bb}););out tags geom qt;`)
    .then(j=>{ if(!(j.elements||[]).length) throw new Error('empty answer'); const els=j.elements.map(slim); save('ydGolf1:',info.id,els,10); add(info,els); })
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

window.GOLFMAP={courses:()=>[...loaded.values()],list:()=>found,load,frame,parse,inRing,inEdge,edgeDist,centre,busy:()=>busy};
onReady(function golf(){ setTimeout(()=>safe('golf',load),5000); });
onTick(5000,function golfTick(){ if(typeof mode!=='undefined'&&mode!=='glider') safe('golf',load); });
})();
