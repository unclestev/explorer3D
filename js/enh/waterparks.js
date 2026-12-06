/* Outdoor water parks (owner 2026-12-05: fence round Raging Waves, the park inside it, "you would have to enter the park
   entrance to enter the game" — and "make this apply to all outdoor waterparks"). From OpenStreetMap (Overpass), anywhere:
   - Which places: `leisure=water_park` areas, and `tourism=theme_park` areas that are really water parks (a watery name,
     or 5+ water slides and no water-park area of their own inside — so Six Flags' rides don't count, its water park does).
     Indoor ones (tagged building / indoor / location=indoor, or a building covering most of the area) are left out:
     they are buildings.
   - The fence: the park's own mapped fences, walls and gates (`barrier=*` on or near the outline). When less than ~40% of
     the outline has a mapped fence, a chain-link fence is drawn along the outline instead, with one gate where the park
     meets its biggest parking lot. Fences are solid on foot and to a car with ⚙️ Realistic driving (game.js / walk.js ask
     `WATERPARKS.cross`). Closed (access=private / no) gates are solid too.
   - The slides: every `attraction=water_slide` line as an open flume at height, from its `layer` (pieces of one slide meet
     at shared points: the higher layer is upstream), a tower at each top with platforms and a canopy, posts underneath.
     Seeded colours per slide name, so a slide always has the same colour.
   - The game: walking in through an open gate opens Splash Bay (js/enh/portals.js, `passed`).
   Drawn as two fill-extrusion layers (`wp-solid`, and `wp-mesh` see-through for chain-link) so the map hides them behind
   buildings and trees and lifts them onto terrain like everything else.
   window.WATERPARKS = {parks, cross(lat0,lng0,lat1,lng1), passed(lat0,lng0,lat1,lng1), gateAt(lat,lng,r), covers(lat,lng), reload()} */
(()=>{
'use strict';
const {safe,onReady,onTick}=YD;
const EMPTY={type:'FeatureCollection',features:[]};
const COLS=['#e8412c','#f5b800','#1f7fe0','#22a05a','#f07a1a','#8a45d6','#11a7b8','#e0457b'];
const LEVEL=[1.2,6,10.5,15,18.5];
const WATERY=/water|wave|splash|aqua|lagoon|surf|slide|beach|bay|rapids|cove|river/i;
let parks=[], at=null, busy=false, retryT=0, data={solid:EMPTY,mesh:EMPTY}, segs=[];
function hash(s){ let h=2166136261>>>0; s=String(s); for(let i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619)>>>0; } return h; }

/* ---------- geometry helpers (lat/lng <-> metres round a park's own origin) ---------- */
function frame(lat0,lng0){ const kx=111320*Math.cos(lat0*Math.PI/180), ky=111320;
  return {kx,ky,m:(lat,lng)=>[(lng-lng0)*kx,(lat-lat0)*ky],g:(x,y)=>[lng0+x/kx,lat0+y/ky]}; }
function inRing(r,x,y){ let c=false; for(let i=0,j=r.length-1;i<r.length;j=i++){ const a=r[i],b=r[j];
  if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]) c=!c; } return c; }
function area(r){ let s=0; for(let i=0,j=r.length-1;i<r.length;j=i++) s+=(r[j][0]+r[i][0])*(r[j][1]-r[i][1]); return Math.abs(s/2); }
function segDist(px,py,ax,ay,bx,by){ const dx=bx-ax,dy=by-ay,L=dx*dx+dy*dy; let t=L?((px-ax)*dx+(py-ay)*dy)/L:0; t=t<0?0:t>1?1:t; return Math.hypot(px-ax-t*dx,py-ay-t*dy); }
function ringDist(r,x,y){ let d=1e9; for(let i=1;i<r.length;i++) d=Math.min(d,segDist(x,y,r[i-1][0],r[i-1][1],r[i][0],r[i][1])); return d; }
function cross2(a,b,c,d){ const o=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
  return o(a,b,c)*o(a,b,d)<0&&o(c,d,a)*o(c,d,b)<0; }
const len=P=>{ let s=0; for(let i=1;i<P.length;i++) s+=Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1]); return s; };

/* ---------- reading the Overpass answer ---------- */
const geomOf=e=>e.geometry?e.geometry.map(q=>[q.lon,q.lat]):null;
function ringOf(e){ if(e.type==='way'){ const g=geomOf(e); return g&&g.length>3?g:null; }
  if(e.type==='relation'&&e.members){ let best=null; for(const m of e.members) if(m.role!=='inner'&&m.geometry){ const g=m.geometry.map(q=>[q.lon,q.lat]); if(g.length>3&&(!best||g.length>best.length)) best=g; } return best; }
  return null; }
function parse(j){
  const els=j.elements||[], P=[], items=[], seen=new Set();
  for(const e of els){ const t=e.tags||{}, k=e.type+e.id; if(seen.has(k)) continue; seen.add(k);   /* the area and the edge searches overlap */
    if(t.leisure==='water_park'||t.tourism==='theme_park'){ const r=ringOf(e); if(r) P.push({id:e.type[0]+e.id,t,r}); }
    else items.push(e); }
  const out=[];
  for(const p of P){ const t=p.t;
    if(t.building||t.indoor==='yes'||t.location==='indoor'||t.covered==='yes') continue;
    let c=[0,0]; for(const q of p.r){ c[0]+=q[0]; c[1]+=q[1]; } c=[c[0]/p.r.length,c[1]/p.r.length];
    const F=frame(c[1],c[0]), R=p.r.map(q=>F.m(q[1],q[0])), A=area(R); if(A<1500) continue;
    const inside=(lng,lat)=>{ const m=F.m(lat,lng); return inRing(R,m[0],m[1]); };
    const near=(lng,lat,d)=>{ const m=F.m(lat,lng); return inRing(R,m[0],m[1])||ringDist(R,m[0],m[1])<d; };
    const slides=[], pools=[], lots=[], fences=[], gates=[], blds=[]; let covered=false;
    for(const e of items){ const t2=e.tags||{}, g=geomOf(e), pt=g?g[0]:[e.lon,e.lat]; if(pt[0]==null) continue;
      if(t2.attraction==='water_slide'&&g&&inside(pt[0],pt[1])) slides.push({name:t2.name||'',layer:Math.max(0,Math.min(4,parseInt(t2.layer)||0)),g});
      else if(t2.leisure==='swimming_pool'&&g&&inside(pt[0],pt[1])) pools.push(g);
      else if(t2.amenity==='parking'&&g&&near(pt[0],pt[1],120)) lots.push(g);
      else if(t2.building&&g&&g.length>3){ const B=g.map(q=>F.m(q[1],q[0])); if(area(B)>A*.5&&inRing(B,0,0)) covered=true; else if(area(B)>=60) blds.push(g); }
      else if(t2.barrier&&(g?g.some(q=>near(q[0],q[1],30)):near(pt[0],pt[1],30))){
        const closed=t2.access==='private'||t2.access==='no';
        if(/^(gate|turnstile|entrance|lift_gate|swing_gate|sliding_gate)$/.test(t2.barrier)) gates.push({g:g||[pt],closed});
        else if(/^(fence|wall|hedge|retaining_wall)$/.test(t2.barrier)&&g) fences.push({g,wall:t2.barrier!=='fence'&&t2.barrier!=='hedge'}); } }
    if(covered) continue;
    if(t.tourism==='theme_park'&&t.leisure!=='water_park'&&!(WATERY.test(t.name||'')||slides.length>=5)) continue;
    out.push({id:p.id,theme:t.leisure!=='water_park',name:t.name||'Water park',ring:p.r,c,slides,pools,lots,fences,gates,blds}); }
  /* a theme park with its own water-park area inside: only the water park counts */
  return out.filter(p=>!(p.theme&&out.some(q=>q!==p&&!q.theme&&inRingLL(p.ring,q.c))));
}
function inRingLL(r,pt){ return inRing(r,pt[0],pt[1]); }

/* ---------- drawing ---------- */
function build(){
  const S_=[], M_=[]; segs=[];
  for(const p of parks){ const F=frame(p.c[1],p.c[0]), ll=(x,y)=>F.g(x,y);
    const poly=(L,pts,b,h,c)=>L.push({type:'Feature',properties:{b,h,c},geometry:{type:'Polygon',coordinates:[[...pts.map(q=>ll(q[0],q[1])),ll(pts[0][0],pts[0][1])]]}});
    const quad=(L,a,q,w,b,h,c)=>{ const dx=q[0]-a[0],dy=q[1]-a[1],d=Math.hypot(dx,dy)||1,nx=-dy/d*w/2,ny=dx/d*w/2;
      poly(L,[[a[0]+nx,a[1]+ny],[q[0]+nx,q[1]+ny],[q[0]-nx,q[1]-ny],[a[0]-nx,a[1]-ny]],b,h,c); };
    const box=(L,x,y,s,b,h,c)=>poly(L,[[x-s,y-s],[x+s,y-s],[x+s,y+s],[x-s,y+s]],b,h,c);
    const M=g=>g.map(q=>F.m(q[1],q[0]));
    const addSeg=(a,b)=>segs.push({p:p.id,a:F.g(a[0],a[1]),b:F.g(b[0],b[1])});
    /* fences */
    const R=M(p.ring); let fl=0; for(const f of p.fences) fl+=len(M(f.g));
    const fence=(P,wall)=>{ let acc=0;
      for(let i=1;i<P.length;i++){ const a=P[i-1],b=P[i],d=Math.hypot(b[0]-a[0],b[1]-a[1]); if(d<.05) continue; addSeg(a,b);
        if(wall){ quad(S_,a,b,.3,0,2.2,'#b9b4aa'); continue; }
        quad(M_,a,b,.05,.05,1.8,'#6b7178'); quad(S_,a,b,.07,1.78,1.86,'#5b6168');
        for(let s=(3-acc%3)%3;s<=d;s+=3){ const k=s/d; box(S_,a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,.05,0,1.95,'#4f555c'); }
        acc+=d; } };
    const arch=(a,b,col)=>{ box(S_,a[0],a[1],.3,0,3.4,col); box(S_,b[0],b[1],.3,0,3.4,col); quad(S_,a,b,.5,2.9,3.5,col); quad(S_,a,b,.52,3.5,3.62,'#f8f4e8'); };
    const gcol=COLS[hash(p.id)%COLS.length];
    p.entries=[];
    /* where people come in from: the middle of the park's biggest parking lot (else the far south) */
    let lot=null, la=0; for(const g of p.lots){ const L=M(g), A=area(L); if(A>la){ la=A; lot=L; } }
    let tx=0,ty=-1e4; if(lot){ tx=0; ty=0; for(const q of lot){ tx+=q[0]; ty+=q[1]; } tx/=lot.length; ty/=lot.length; }
    /* a 5 m gateway cut into line P nearest (tx,ty): returns the two pieces either side and the gap's ends */
    const cut=(P,closed)=>{ let bi=1,bt=.5,bd=1e9; for(let i=1;i<P.length;i++){ const a=P[i-1],b=P[i],dx=b[0]-a[0],dy=b[1]-a[1],L2=dx*dx+dy*dy; if(L2<64) continue;
        let t=((tx-a[0])*dx+(ty-a[1])*dy)/L2; t=Math.max(.15,Math.min(.85,t)); const d=Math.hypot(a[0]+t*dx-tx,a[1]+t*dy-ty); if(d<bd){ bd=d; bi=i; bt=t; } }
      const a=P[bi-1],b=P[bi],dx=b[0]-a[0],dy=b[1]-a[1],gw=5/Math.hypot(dx,dy);
      const g0=[a[0]+dx*(bt-gw/2),a[1]+dy*(bt-gw/2)], g1=[a[0]+dx*(bt+gw/2),a[1]+dy*(bt+gw/2)];
      return {d:bd,g0,g1,parts:closed?[[g1,...P.slice(bi),...P.slice(1,bi),g0]]:[[...P.slice(0,bi),g0],[g1,...P.slice(bi)]]}; };
    p.glines=[]; p.gpts=[];
    const gateway=(g0,g1)=>{ arch(g0,g1,gcol); p.entries.push(F.g((g0[0]+g1[0])/2,(g0[1]+g1[1])/2)); p.glines.push([F.g(g0[0],g0[1]),F.g(g1[0],g1[1])]); };
    if(fl>=.4*len(R)){
      const FL=p.fences.map(f=>({P:M(f.g),wall:f.wall}));
      /* one way in (owner 2026-12-06: "there should only be one entry gate near the building next to the parking lot"):
         the open gate beside the biggest building on the fence (the ticket building) that has parking within 60 m; with
         no such building, the open gate nearest a parking lot. Every other gate is shut (drawn and solid as fence). */
      const BL=(p.blds||[]).map(M).map(b=>({b,A:area(b)})), LT=p.lots.map(M);
      const near=(P,list)=>{ let d=1e9; for(const L of list) for(const q of P) d=Math.min(d,inRing(L,q[0],q[1])?0:ringDist(L,q[0],q[1])); return d; };
      let main=null, ms=-1e9;
      for(const g of p.gates){ if(g.closed) continue; const P=M(g.g), dl=near(P,LT);
        let ba=0; for(const o of BL) if(near(P,[o.b])<4&&near(o.b,LT)<60) ba=Math.max(ba,o.A);
        const sc=ba>0?1e4+ba:-dl; if(sc>ms){ ms=sc; main=g; } }
      for(const g of p.gates){ const P=M(g.g);
        if(g!==main){ if(P.length>1) FL.push({P,wall:false}); continue; }   /* a gate mapped as a point sits on a fence line: shut already */
        if(P.length>1) gateway(P[0],P[P.length-1]); else { p.entries.push(F.g(P[0][0],P[0][1])); p.gpts.push(F.g(P[0][0],P[0][1])); } }
      /* mapped fences but no open gate mapped: cut one where the fence faces the parking lot */
      if(!p.entries.length){ let best=null, bk=-1; FL.forEach((f,k)=>{ if(f.wall||len(f.P)<12) return; const c=cut(f.P,false); if(!best||c.d<best.d){ best=c; bk=k; } });
        if(best){ FL.splice(bk,1,...best.parts.map(P=>({P,wall:false}))); gateway(best.g0,best.g1); } }
      for(const f of FL) fence(f.P,f.wall);
      p.made=false;
    } else {
      /* no mapped fence: one along the outline, with a gate facing the biggest parking lot */
      const c=cut(R,true); fence(c.parts[0],false); gateway(c.g0,c.g1); p.made=true; }
    /* slides: heights from layer, joined at shared points */
    const pcs=p.slides.map(s=>({s,P:M(s.g)})), key=q=>q[0].toFixed(1)+','+q[1].toFixed(1), ends={};
    for(const c of pcs){ for(const e of [0,1]){ const k=key(e?c.P[c.P.length-1]:c.P[0]); (ends[k]=ends[k]||[]).push(c); } }
    const poolsM=p.pools.map(M), poolD=q=>{ let d=1e9; for(const pl of poolsM) d=Math.min(d,inRing(pl,q[0],q[1])?0:ringDist(pl,q[0],q[1])); return d; };
    const lev=c=>LEVEL[c.s.layer];
    const tops=[];
    for(const c of pcs){ const A=c.P[0],B=c.P[c.P.length-1], nA=ends[key(A)], nB=ends[key(B)];
      const jh=n=>{ const ls=n.map(lev); return (Math.max(...ls)+Math.min(...ls))/2; };
      let hA=null,hB=null;
      if(nA.length>1) hA=jh(nA); if(nB.length>1) hB=jh(nB);
      const top=lev(c)+(c.s.layer?2.5:2.8), bot=.8;
      if(hA==null&&hB==null){ const aTop=poolD(A)>=poolD(B); hA=aTop?top:bot; hB=aTop?bot:top; }
      else if(hA==null) hA=hB<lev(c)||(hB<=lev(c)&&poolD(A)>poolD(B))?Math.max(top,hB+1):bot;
      else if(hB==null) hB=hA<lev(c)||(hA<=lev(c)&&poolD(B)>poolD(A))?Math.max(top,hA+1):bot;
      if(nA.length===1&&hA>hB) tops.push([A,hA]); if(nB.length===1&&hB>hA) tops.push([B,hB]);
      const tot=len(c.P)||1, col=COLS[hash(c.s.name||p.id+c.s.g[0])%COLS.length]; let acc=0, nxt=0;
      for(let i=1;i<c.P.length;i++){ const a=c.P[i-1],b=c.P[i],d=Math.hypot(b[0]-a[0],b[1]-a[1]); if(d<.05) continue;
        const z0=hA+(hB-hA)*acc/tot, z1=hA+(hB-hA)*(acc+d)/tot, z=(z0+z1)/2;
        quad(S_,a,b,1.4,Math.max(0,z-.35),z+.4,col);
        while(nxt<=acc+d){ const k=(nxt-acc)/d, zz=z0+(z1-z0)*k; if(zz>1.6) box(S_,a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,.14,0,zz-.35,'#9aa3ab'); nxt+=7; }
        acc+=d; } }
    /* towers at the top ends (tops within 7 m share one) */
    const T=[]; for(const [q,h] of tops){ const t=T.find(t=>Math.hypot(t.x-q[0],t.y-q[1])<7); if(t){ t.n++; t.x+=(q[0]-t.x)/t.n; t.y+=(q[1]-t.y)/t.n; t.h=Math.max(t.h,h); } else T.push({x:q[0],y:q[1],h,n:1}); }
    for(const t of T){ const s=2.2, h=t.h, cc=COLS[hash(p.id+t.x.toFixed(0))%COLS.length];
      for(const [ox,oy] of [[-1,-1],[1,-1],[1,1],[-1,1]]) box(S_,t.x+ox*s,t.y+oy*s,.16,0,h+2.6,'#d8dde2');
      for(let z=3.5;z<h-.5;z+=3.5) box(S_,t.x,t.y,s,z-.15,z,'#a9b3bc');
      box(S_,t.x,t.y,s+.15,h-.2,h,'#a9b3bc');
      box(S_,t.x,t.y,s+.7,h+2.6,h+2.85,cc); box(S_,t.x,t.y,s*.6,h+2.85,h+3.6,cc); }
  }
  data={solid:{type:'FeatureCollection',features:S_},mesh:{type:'FeatureCollection',features:M_}};
  safe('waterparks data',()=>{ const a=map.getSource('wp-solid'), b=map.getSource('wp-mesh'); if(a) a.setData(data.solid); if(b) b.setData(data.mesh); });
}
function layers(){ safe('waterparks layers',()=>{
  const before=map.getLayer('wall-3d')?'wall-3d':undefined;
  if(!map.getSource('wp-solid')) map.addSource('wp-solid',{type:'geojson',data:data.solid});
  if(!map.getSource('wp-mesh')) map.addSource('wp-mesh',{type:'geojson',data:data.mesh});
  const paint=o=>({'fill-extrusion-color':['get','c'],'fill-extrusion-base':['get','b'],'fill-extrusion-height':['get','h'],'fill-extrusion-vertical-gradient':false,'fill-extrusion-opacity':o});
  if(!map.getLayer('wp-solid')) map.addLayer({id:'wp-solid',type:'fill-extrusion',source:'wp-solid',minzoom:13,paint:paint(1)},before);
  if(!map.getLayer('wp-mesh')) map.addLayer({id:'wp-mesh',type:'fill-extrusion',source:'wp-mesh',minzoom:14,paint:paint(.42)},before); }); }

/* ---------- loading (Overpass, ~5 km round the car; the last answer per area is kept for when the servers are down) ---------- */
function load(){ if(busy||typeof ovFetch!=='function'||typeof S==='undefined'||Date.now()<retryT) return;
  const lat=S.lat, lng=S.lng; busy=true;
  const ck='ydWp3:'+(Math.round(lat*20)/20).toFixed(2)+','+(Math.round(lng*20)/20).toFixed(2);
  const ar=`(around:5000,${lat.toFixed(5)},${lng.toFixed(5)})`;
  const q=`[out:json][timeout:30];(way["leisure"="water_park"]${ar};relation["leisure"="water_park"]${ar};way["tourism"="theme_park"]${ar};relation["tourism"="theme_park"]${ar};)->.p;.p out geom tags;`+
    `.p map_to_area->.a;(way["attraction"="water_slide"](area.a);way["leisure"="swimming_pool"](area.a);way["building"](area.a);way["amenity"="parking"](area.a);way["barrier"](area.a);node["barrier"~"gate|turnstile|entrance"](area.a););out geom tags;`+
    `(way["barrier"](around.p:30);node["barrier"~"gate|turnstile|entrance"](around.p:30);way["amenity"="parking"](around.p:120););out geom tags;`;
  const done=list=>{ busy=false; at=[lat,lng]; parks=list; build(); };
  /* what was found here last time shows at once; the fresh answer replaces it when it comes */
  try{ const c=JSON.parse(localStorage.getItem(ck)||'null'); if(c){ parks=c; build(); } }catch(e){}
  ovFetch(q).then(j=>{ const list=parse(j); try{ localStorage.setItem(ck,JSON.stringify(list)); }catch(e){} done(list); })
    .catch(()=>{ let c=null; try{ c=JSON.parse(localStorage.getItem(ck)||'null'); }catch(_){} busy=false; retryT=Date.now()+120000; if(c) done(c); }); }

onReady(function waterparks(){ layers(); map.on('styledata',()=>{ if(!map.getLayer('wp-solid')) layers(); }); });
onTick(3000,function waterparksTick(){ if(typeof S==='undefined'||mode==='glider') return;
  if(!at||Math.hypot((S.lat-at[0])*111320,(S.lng-at[1])*111320*Math.cos(S.lat*Math.PI/180))>3000) load(); });

/* ---------- questions from the rest of the game ---------- */
/* does the step from (lat0,lng0) to (lat1,lng1) go through a fence? */
function cross(lat0,lng0,lat1,lng1){ if(!segs.length) return false;
  const k=111320*Math.cos(lat0*Math.PI/180), A=[0,0], B=[(lng1-lng0)*k,(lat1-lat0)*111320], R=Math.hypot(B[0],B[1])+2;
  for(const s of segs){ const a=[(s.a[0]-lng0)*k,(s.a[1]-lat0)*111320], b=[(s.b[0]-lng0)*k,(s.b[1]-lat0)*111320];
    if(Math.min(a[0],b[0])>R||Math.max(a[0],b[0])<-R||Math.min(a[1],b[1])>R||Math.max(a[1],b[1])<-R) continue;
    if(cross2(A,B,a,b)) return true; }
  return false; }
/* standing at an open gate of a water park (within r metres)? -> {park, name} */
function gateAt(lat,lng,r){ const k=111320*Math.cos(lat*Math.PI/180);
  for(const p of parks) for(const e of p.entries||[]) if(Math.hypot((e[0]-lng)*k,(e[1]-lat)*111320)<r) return {park:p,name:p.name};
  return null; }
/* did the step from (lat0,lng0) to (lat1,lng1) go in through an open gate (through the gateway, or past a gate mapped as
   a single point within 2.5 m, ending nearer the park's middle)? -> the park */
function passed(lat0,lng0,lat1,lng1){ const k=111320*Math.cos(lat0*Math.PI/180), m=(lng,lat)=>[(lng-lng0)*k,(lat-lat0)*111320];
  const A=[0,0], B=m(lng1,lat1); if(Math.hypot(B[0],B[1])>40) return null;          /* a jump (teleport), not a step */
  for(const p of parks){ const c=m(p.c[0],p.c[1]); if(Math.hypot(c[0],c[1])>3000) continue;
    if(Math.hypot(B[0]-c[0],B[1]-c[1])>=Math.hypot(c[0],c[1])) continue;              /* not heading in */
    for(const g of p.glines||[]){ const a=m(g[0][0],g[0][1]), b=m(g[1][0],g[1][1]); if(cross2(A,B,a,b)) return p; }
    for(const q of p.gpts||[]){ const a=m(q[0],q[1]); if(segDist(a[0],a[1],0,0,B[0],B[1])<2.5&&Math.hypot(a[0],a[1])>.3) return p; } }
  return null; }
function covers(lat,lng){ for(const p of parks) if(inRing(p.ring,lng,lat)) return true; return false; }
window.WATERPARKS={get parks(){ return parks; },cross,gateAt,passed,covers,parse,use:list=>{ parks=list; build(); },reload:()=>{ at=null; retryT=0; }};
})();
