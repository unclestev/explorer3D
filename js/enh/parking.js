/* Parking lots (owner 2026-11-23: "can you make the parking lot visible?"). The map tiles (OpenFreeMap / OpenMapTiles)
   don't carry parking-lot outlines at all — only a 🅿 point — so lots looked like lawn. This asks OpenStreetMap's Overpass
   servers (the same mirrors as the water towers and signs, game.js ovFetch) for the surface lots within ~2.5 km of the
   car, draws them as dark asphalt with painted stalls (the tx-parking texture, js/enh/textures.js) and a light curb line,
   just under the roads, so they show in the chase view and from the driver's seat. Asks again after ~1.5 km of driving.
   Underground, multi-storey and rooftop parking is left out (it's a building or under one). The tyres feel a lot too
   (js/enh/feel.js asks PARKING.at). The last answer for an area is kept on this device for when the servers are slow.
   Stall lines (owner 2026-11-23: "can we make the parking lots have proper space lines visible?"): real painted lines,
   laid out per lot rather than a repeating picture: 2.75 m wide, 5.4 m deep stalls on both sides of every parking aisle
   the map knows (service=parking_aisle, in the map tiles even when Overpass is slow), and for lots without aisles rows of
   stalls along the lot's long side with 6.6 m aisles between. A stall is only drawn where it lies in the lot (when the
   lot's outline is known), not in a building, and not on another road. Aisles with no known lot get an asphalt pad.
   What is drawn as pavement, grass and curb near the car is worked out in one go by js/enh/lotshape.js.
   window.PARKING = {at(lng,lat), state} */
(()=>{
'use strict';
const {onReady,onTick,safe}=YD;
const P={feats:new Map(),polys:[],gRaw:new Map(),green:[],at:null,busy:false,retry:0,ready:false,lineAt:null,lineT:0,lineKey:'',nLines:0,ms:0,shaped:new WeakSet(),curbs:[],pave:[],shapeN:0,tiles:null,org:null};
const EMPTY={type:'FeatureCollection',features:[]};

function ringOf(geom){ const r=(geom||[]).map(p=>[+p.lon,+p.lat]).filter(p=>isFinite(p[0])&&isFinite(p[1]));
  if(r.length<4) return null; const a=r[0], b=r[r.length-1]; if(a[0]!==b[0]||a[1]!==b[1]) return null; return r; }
/* grass islands and planting strips (owner 2026-11-23: "if there is greenspace in parking lots, give it the grass texture"):
   OSM landuse=grass / flowerbed, leisure=garden. Only the small ones that sit in a lot are kept (a big grass area with a lot
   inside it must not cover the lot); drawn as lawn over the asphalt, with a curb, and stall lines stay off them. */
function addGreen(el){ const k='g'+el.id; if(P.gRaw.has(k)) return; const r=ringOf(el.geometry); if(r) P.gRaw.set(k,r); }
function sortGreen(){ const out=[];
  for(const r of P.gRaw.values()){ let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9,cx=0,cy=0; for(const [x,y] of r){ if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; cx+=x; cy+=y; }
    cx/=r.length; cy/=r.length; const kx=111320*Math.cos(cy*Math.PI/180), A=(x1-x0)*kx*(y1-y0)*111320;
    if(A>6000) continue;
    const mid=[(x0+x1)/2,(y0+y1)/2]; if(!(at(cx,cy)||at(mid[0],mid[1])||at(r[0][0],r[0][1]))) continue;
    out.push({type:'Feature',properties:{},geometry:{type:'Polygon',coordinates:[r]}}); }
  P.green=out; P.greenR=out.map(f=>f.geometry.coordinates[0]); }
/* What the map gets: lots whose shape is worked out (shapeJob: one clean line between pavement and grass) come from pk-pads / pk-isl / pk-edge;
   the rest, further off or not done yet, as mapped. */
const rawLots=()=>P.polys.filter(p=>!P.shaped.has(p)).map(p=>p.f), rawGreen=()=>P.green.filter(f=>!P.shaped.has(f.geometry.coordinates[0]));
/* a sawtooth edge in a lot's outline is filled (owner 2026-11-30: "this parking lot has weird triangles"): mappers trace angled
   parking as a run of 3-11 m teeth along the row ends (the island tips), but the stalls here are painted square to the rows, so
   the teeth showed as stray grass triangles. A run of 4+ corners in a row whose edges are all short (under 9 m) and which turn in
   and out by turns is a sawtooth: its inward corners are dropped (again, until none is left), so the edge runs along the tips.
   A lone notch or a big shape in the outline stays as mapped. */
function fillNotches(r){ if(!r||r.length<8) return r;
  const lat0=r[0][1], kx=111320*Math.cos(lat0*Math.PI/180), ky=111320, M=p=>[(p[0]-r[0][0])*kx,(p[1]-lat0)*ky];
  let q=r.slice(0,-1); const n=q.length; let A=0; for(let i=0;i<n;i++){ const a=M(q[i]), b=M(q[(i+1)%n]); A+=a[0]*b[1]-b[0]*a[1]; } const sg=Math.sign(A)||1;
  const info=q.map((_,i)=>{ const a=M(q[(i+n-1)%n]), b=M(q[i]), c=M(q[(i+1)%n]); const cr=(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]);
    return {inw:cr*sg<0, short:Math.hypot(b[0]-a[0],b[1]-a[1])<9&&Math.hypot(c[0]-b[0],c[1]-b[1])<9}; });
  const saw=new Array(n).fill(false);
  for(let i=0;i<n;i++){ let k=0; while(k<n&&info[(i+k)%n].short&&(k===0||info[(i+k)%n].inw!==info[(i+k-1)%n].inw)) k++;
    if(k>=4) for(let m=0;m<k;m++) saw[(i+m)%n]=true; }
  if(!saw.some(Boolean)) return r;
  /* only the teeth: a corner goes only if every original point it would bridge lies within 3.5 m of the new edge. Unlimited
     passes straightened a whole bowed edge into one chord (owner 2026-11-30: a lot along a shop front got a 6 m asphalt wedge
     past its real edge, "the triangle on the right") */
  let keep=q.map((p,i)=>({p,i,saw:saw[i]}));
  const fits=(a,c)=>{ const A=M(a.p), C=M(c.p), L=Math.hypot(C[0]-A[0],C[1]-A[1])||1;
    for(let k=(a.i+1)%n;k!==c.i;k=(k+1)%n){ const B=M(q[k]); if(Math.abs((C[0]-A[0])*(B[1]-A[1])-(C[1]-A[1])*(B[0]-A[0]))/L>3.5) return false; } return true; };
  for(let pass=0;pass<8;pass++){ let ch=false;
    for(let i=0;i<keep.length&&keep.length>4;i++){ if(!keep[i].saw) continue;
      const pa=keep[(i+keep.length-1)%keep.length], pc=keep[(i+1)%keep.length], a=M(pa.p), b=M(keep[i].p), c=M(pc.p), cr=(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]);
      if(cr*sg<0&&fits(pa,pc)){ keep.splice(i,1); i--; ch=true; } }
    if(!ch) break; }
  q=keep.map(o=>o.p); q.push(q[0]); return q; }
function add(el){ if(el.g||(el.tags&&!el.tags.amenity)) return addGreen(el);
  const k=el.type[0]+el.id; if(P.feats.has(k)) return;
  let rings=[];
  if(el.type==='way'){ const r=ringOf(el.geometry); if(r) rings=[r]; }
  else if(el.members){ const outs=[], ins=[];
    for(const m of el.members){ if(m.type!=='way') continue; const r=ringOf(m.geometry); if(!r) continue; (m.role==='inner'?ins:outs).push(r); }
    if(outs.length){ rings=[outs[0],...ins]; for(const o of outs.slice(1)) add({type:'x',id:el.id+'_'+o.length,geometry:o.map(p=>({lon:p[0],lat:p[1]}))}); } }
  if(!rings.length) return;
  rings[0]=fillNotches(rings[0]);
  const f={type:'Feature',properties:{},geometry:{type:'Polygon',coordinates:rings}}; P.feats.set(k,f);
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; for(const [x,y] of rings[0]){ if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; }
  P.polys.push({rings,f,k,b:[x0,y0,x1,y1]}); }
function inRing(r,x,y){ let c=false; for(let i=0,j=r.length-1;i<r.length;j=i++){ const [xi,yi]=r[i],[xj,yj]=r[j]; if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi) c=!c; } return c; }
function at(lng,lat){ for(const p of P.polys){ const b=p.b; if(lng<b[0]||lng>b[2]||lat<b[1]||lat>b[3]) continue;
    if(inRing(p.rings[0],lng,lat)&&!p.rings.slice(1).some(r=>inRing(r,lng,lat))) return true; } return false; }

/* the curb goes only where a lot meets something that isn't lot (owner 2026-11-30: "the parking spots are all boxed in"): a big lot
   is often mapped as several polygons edge to edge (one per bay), and outlining every polygon drew a thick curb between them.
   Each edge is looked at in ~3 m pieces: where there is lot on both sides of it (0.7 m out each way), no curb there. */
function* curbJob(){ const out=P.curbs.slice(); let nc=0;
  for(const pl of P.polys) if(!P.shaped.has(pl)) for(const r of pl.rings){ const lat0=r[0][1], kx=111320*Math.cos(lat0*Math.PI/180), ky=111320; let run=null;
    const flush=()=>{ if(run&&run.length>1) out.push({type:'Feature',properties:{},geometry:{type:'LineString',coordinates:run}}); run=null; };
    for(let i=1;i<r.length;i++){ const a=r[i-1], b=r[i], dx=(b[0]-a[0])*kx, dy=(b[1]-a[1])*ky, L=Math.hypot(dx,dy); if(L<.05) continue;
      const nx=-dy/L, ny=dx/L, n=Math.max(1,Math.ceil(L/3)); if((nc+=n)>150){ nc=0; yield; }
      for(let k=0;k<n;k++){ const t0=k/n, t1=(k+1)/n, tm=(t0+t1)/2, mx=a[0]+(b[0]-a[0])*tm, my=a[1]+(b[1]-a[1])*tm;
        const inner=at(mx+nx*.7/kx,my+ny*.7/ky)&&at(mx-nx*.7/kx,my-ny*.7/ky);
        const p0=[a[0]+(b[0]-a[0])*t0,a[1]+(b[1]-a[1])*t0], p1=[a[0]+(b[0]-a[0])*t1,a[1]+(b[1]-a[1])*t1];
        if(inner){ flush(); continue; }
        if(!run) run=[p0]; run.push(p1); } }
    flush(); }
  const e=map.getSource('pk-edge'); if(e) e.setData({type:'FeatureCollection',features:out}); }
function draw(){ sortGreen(); safe('parking draw',()=>{ const s=map.getSource('parking'); if(s) s.setData({type:'FeatureCollection',features:rawLots()});
    YD.job('parking curbs',curbJob,true);
    const g=map.getSource('pk-green'); if(g) g.setData({type:'FeatureCollection',features:rawGreen()}); }); P.lineKey=''; P.lineT=0; }

/* ---------- stall lines ---------- */
const SW=2.75, SD=5.4, AH=3.2, AISLE=6.6;                         // stall width / depth, half an aisle, a full aisle (m)
/* half a lane's width to the middle of its curb (roads.js: a 4.5 m lane, a .15 m curb outside it). The lot's curb along a lane runs exactly there, so
   where the lot's curb ends and the lane's own goes on, nobody can tell (owner 2026-12-23: a curb that stopped and went on beside itself) */
const LANE=2.325;
function* stallJob(){                                            // spread over frames by the tick below (a few ms at a time)
  const t0=performance.now(), R=650, org=P.org&&meters(P.org[1],P.org[0],S.lat,S.lng)<60?P.org:(P.org=[S.lng,S.lat]), lat0=org[1], lng0=org[0], kx=111320*Math.cos(lat0*Math.PI/180), ky=111320;
  const L=(lng,lat)=>[(lng-lng0)*kx,(lat-lat0)*ky], G=(x,y)=>[+(lng0+x/kx).toFixed(7),+(lat0+y/ky).toFixed(7)];
  let tf=[], bf=[]; try{ tf=map.querySourceFeatures(bSrc,{sourceLayer:'transportation'}); bf=map.querySourceFeatures(bSrc,{sourceLayer:'building'}); }catch(e){ return; }
  /* roads and aisles as the map draws them (smooth.js keeps only the most detailed tile's copy): the raw tiles also hold their
     coarser parents, so every aisle came twice (a long straight chord and its real pieces) and rows broke where they disagreed */
  { const rs=map.getSource('roads-smooth'), d=rs&&rs._data&&rs._data.features; if(d&&d.length) tf=d; }
  const lines=f=>{ const g=f.geometry; return !g?[]:g.type==='LineString'?[g.coordinates]:g.type==='MultiLineString'?g.coordinates:[]; };
  // aisles, and the other roads (stalls stay off them), in local metres
  const aisles=[], roads=[], seen=new Set(); let nl0=0;
  let nf=0;
  for(const f of tf){ if(++nf%150===0) yield; const pr=f.properties||{}, cl=pr.class||''; if(/^(path|rail|transit|ferry|pier|aerialway|bridge)/.test(cl)) continue;
    const isA=cl==='service'&&pr.service==='parking_aisle';
    for(const l of lines(f)) for(let i=1;i<l.length;i++){ const a=L(l[i-1][0],l[i-1][1]), b=L(l[i][0],l[i][1]);
      if(Math.min(Math.abs(a[0]),Math.abs(b[0]))>R+60||Math.min(Math.abs(a[1]),Math.abs(b[1]))>R+60) continue;
      const k=a[0].toFixed(1)+','+a[1].toFixed(1)+','+b[0].toFixed(1)+','+b[1].toFixed(1); if(seen.has(k)) continue; seen.add(k);
      const s={a,b,len:Math.hypot(b[0]-a[0],b[1]-a[1]),half:isA?AH:cl==='service'?2.6:cl==='minor'?4.5:6}; if(s.len<.3) continue;
      (isA?aisles:roads).push(s); } }
  // road pieces on a 20 m grid (each in every cell its strip touches), so a stall only checks the roads beside it
  const seg=(list)=>{ const g=new Map(); for(const s of list){ const m=s.half+1;
      for(let gx=Math.floor((Math.min(s.a[0],s.b[0])-m)/20);gx<=Math.floor((Math.max(s.a[0],s.b[0])+m)/20);gx++)
        for(let gy=Math.floor((Math.min(s.a[1],s.b[1])-m)/20);gy<=Math.floor((Math.max(s.a[1],s.b[1])+m)/20);gy++){ const k=gx+','+gy; let a=g.get(k); if(!a) g.set(k,a=[]); a.push(s); } }
    return g; };
  yield; const RG=seg(roads), AG=seg(aisles); yield;
  const near=(G,x,y,pad,skip)=>{ for(const s of G.get(Math.floor(x/20)+','+Math.floor(y/20))||[]){ if(skip&&(s===skip||(skip.parts&&skip.parts.has(s)))) continue; const dx=s.b[0]-s.a[0], dy=s.b[1]-s.a[1], t=Math.max(0,Math.min(1,((x-s.a[0])*dx+(y-s.a[1])*dy)/(s.len*s.len)));
      if(Math.hypot(s.a[0]+dx*t-x,s.a[1]+dy*t-y)<s.half+pad) return true; } return false; };
  // buildings on a 25 m grid
  const grid=new Map(), gk=(x,y)=>Math.floor(x/25)+','+Math.floor(y/25);
  for(const f of bf){ yield; const g=f.geometry, pls=!g?[]:g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[];
    for(const pl of pls){ if(++nl0%80===0) yield; const r=(pl[0]||[]).map(q=>L(q[0],q[1])); if(r.length<4) continue; let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
      for(const q of r){ if(q[0]<x0)x0=q[0]; if(q[0]>x1)x1=q[0]; if(q[1]<y0)y0=q[1]; if(q[1]>y1)y1=q[1]; }
      if(x1<-R||x0>R||y1<-R||y0>R) continue; const o={r,b:[x0,y0,x1,y1]};
      for(let gx=Math.floor(x0/25);gx<=Math.floor(x1/25);gx++) for(let gy=Math.floor(y0/25);gy<=Math.floor(y1/25);gy++){ const k=gx+','+gy; let a=grid.get(k); if(!a) grid.set(k,a=[]); a.push(o); } } }
  yield;
  const inBld=(x,y)=>{ for(const o of grid.get(gk(x,y))||[]){ const b=o.b; if(x<b[0]||x>b[2]||y<b[1]||y>b[3]) continue; if(inRing(o.r,x,y)) return true; } return false; };
  // the lots, in local metres
  const lots=[]; let nl=0; for(const p of P.polys){ if(++nl%60===0) yield; const r0=p.rings[0].map(q=>L(q[0],q[1])); let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;
    for(const q of r0){ if(q[0]<x0)x0=q[0]; if(q[0]>x1)x1=q[0]; if(q[1]<y0)y0=q[1]; if(q[1]>y1)y1=q[1]; }
    if(x1<-R||x0>R||y1<-R||y0>R) continue; lots.push({r:r0,holes:p.rings.slice(1).map(h=>h.map(q=>L(q[0],q[1]))),b:[x0,y0,x1,y1],pl:p,aisle:false}); }
  const LG=new Map(); for(const o of lots) for(let gx=Math.floor(o.b[0]/40);gx<=Math.floor(o.b[2]/40);gx++) for(let gy=Math.floor(o.b[1]/40);gy<=Math.floor(o.b[3]/40);gy++){ const k=gx+','+gy; let l=LG.get(k); if(!l) LG.set(k,l=[]); l.push(o); }   // lots on a 40 m grid
  const greens=(P.greenR||[]).map(r=>{ const q=r.map(p=>L(p[0],p[1])); let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; for(const [x,y] of q){ if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; } return {r:q,src:r,b:[x0-.3,y0-.3,x1+.3,y1+.3]}; });
  /* planting read off the satellite photo (js/enh/lotphoto.js): where a lot has been looked at, its islands are those, and no island is guessed */
  for(const o of lots){ const ph=window.LOTPHOTO?LOTPHOTO.of(o.pl.k):null; o.photo=!!ph; if(!ph) continue; yield;
    for(const pg of ph){ const rs=pg.map(r=>r.map(p=>L(p[0],p[1]))); let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; for(const [x,y] of rs[0]){ if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; } greens.push({r:rs[0],rings:rs,b:[x0-.3,y0-.3,x1+.3,y1+.3]}); } }
  const onGreen=(x,y)=>greens.some(o=>x>=o.b[0]&&x<=o.b[2]&&y>=o.b[1]&&y<=o.b[3]&&inRing(o.r,x,y)&&!(o.rings&&o.rings.slice(1).some(h=>inRing(h,x,y))));
  const planted=(a,b,c,d)=>greens.length>0&&[.2,.5,.8].some(f=>onGreen((a[0]+c[0])/2*(1-f)+(b[0]+d[0])/2*f,(a[1]+c[1])/2*(1-f)+(b[1]+d[1])/2*f));   // an island in the stall between the lines a-b and c-d
  const skL=new Map(), skAdd=o=>{ for(let gx=Math.floor(o.b[0]/20);gx<=Math.floor(o.b[2]/20);gx++) for(let gy=Math.floor(o.b[1]/20);gy<=Math.floor(o.b[3]/20);gy++){ const k=gx+','+gy; let l=skL.get(k); if(!l) skL.set(k,l=[]); l.push(o); } };   // the paved strips (below), local metres, 20 m grid
  const lotAt=(x,y)=>{ for(const o of skL.get(Math.floor(x/20)+','+Math.floor(y/20))||[]){ const b=o.b; if(x>=b[0]&&x<=b[2]&&y>=b[1]&&y<=b[3]&&inRing(o.r,x,y)) return o.lot; }
    for(const o of LG.get(Math.floor(x/40)+','+Math.floor(y/40))||[]){ const b=o.b; if(x<b[0]||x>b[2]||y<b[1]||y>b[3]) continue; if(inRing(o.r,x,y)&&!o.holes.some(h=>inRing(h,x,y))) return o; } return null; };
  const quads=[], stalls=[], stall=(cx,cy,ix,iy)=>{   /* quads: each stall's outline, local metres */ const c=G(cx,cy); stalls.push({lng:c[0],lat:c[1],into:Math.atan2(ix,iy)*180/Math.PI}); };   // for Park Assist (js/enh/park.js)
  const out=[], pads=[], line=(p,q)=>out.push({type:'Feature',properties:{},geometry:{type:'LineString',coordinates:[G(p[0],p[1]),G(q[0],q[1])]}});
  /* a painted yellow end island at each end of a row of stalls (owner 2026-11-30, a photo of a striped lot: white stall lines, a
     line where rows meet, a yellow double outline at the row end) where that spot is open lot: L = the end stall line {p,q},
     u = unit along the row, dir = -1 / +1 for before the first / after the last stall */
  const yl=(a,b)=>out.push({type:'Feature',properties:{k:'y'},geometry:{type:'LineString',coordinates:[G(a[0],a[1]),G(b[0],b[1])]}});
  /* a planted end island where a row of stalls ends short of the road (owner 2026-11-30: rows have a planted island at their ends;
     "extend the asphalt to accommodate the parking lot spaces... and then fill in with green area"): grass from the end stall
     line out to whatever closes the row end (a drawn road or drive, a building, another aisle, a grass island, or the end of the
     paved lot), each long side and the middle on their own so the island's end follows a slanted drive. Rows already run as far
     as they fit (section 1), so this is only the leftover between the last stall and the road. Nothing closes it within 8 m:
     open lot (a cross aisle), no island. Under 1.7 m: left as asphalt. This only says where; js/enh/lotshape.js
     trims it to the drives, joins neighbours and rounds the corners, so it reaches a little past what closes it. */
  const isl=[], island=(L,u,dir,lot)=>{ if(lot&&lot.photo) return false; const free=(x,y)=>!!lotAt(x,y)&&!inBld(x,y)&&!near(DG,x,y,0)&&!near(AG,x,y,-.4)&&!(greens.length&&onGreen(x,y));
    let open=false; const reach=o=>{ let t=0; while(t<8&&free(o[0]+u[0]*dir*(t+.25),o[1]+u[1]*dir*(t+.25))) t+=.25; if(t>=8) open=true; return t; };
    const at=f=>[L.p[0]+(L.q[0]-L.p[0])*f,L.p[1]+(L.q[1]-L.p[1])*f], m=at(.5), a=reach(at(.1)), b=reach(at(.9)), c=reach(m);   /* not right at the ends: those lie on the edge of the lot or the next row, which reads as nothing there */
    if(open||Math.max(a,b,c)<1.7) return false;
    const e=(o,t)=>[o[0]+u[0]*dir*t,o[1]+u[1]*dir*t];
    isl.push([L.p,L.q,e(L.q,b+.5),e(m,c+.5),e(L.p,a+.5),L.p]); return true; };
  const cap=(L,u,dir,lot)=>{ if(island(L,u,dir,lot)) return;
    if(greens.length) for(let t=.5;t<6;t+=.7) for(const f of [.2,.5,.8]) if(onGreen(L.p[0]+(L.q[0]-L.p[0])*f+u[0]*dir*t,L.p[1]+(L.q[1]-L.p[1])*f+u[1]*dir*t)) return;   // a real island closes the row: no painted one before it
    const W=1.25, d=.22, P2=[L.p[0]+u[0]*dir*W,L.p[1]+u[1]*dir*W], Q2=[L.q[0]+u[0]*dir*W,L.q[1]+u[1]*dir*W]; if(!ok(P2,Q2,lot)) return;
    const vl=Math.hypot(L.q[0]-L.p[0],L.q[1]-L.p[1])||1, v=[(L.q[0]-L.p[0])/vl,(L.q[1]-L.p[1])/vl], at=(o,a,s)=>[o[0]+u[0]*dir*a+v[0]*s,o[1]+u[1]*dir*a+v[1]*s];
    yl(L.p,P2); yl(P2,Q2); yl(Q2,L.q);                                               // outer outline (the stall line closes it)
    const A=at(L.p,d,d), B=at(L.p,W-d,d), C=at(L.q,W-d,-d), D=at(L.q,d,-d); yl(A,B); yl(B,C); yl(C,D); yl(D,A); };   // inner outline
  const runCaps=(run,last,u,lot)=>{ if(!run||run===last) return; cap(run,u,-1,lot); cap(last,u,1,lot); };
  // a head line is one continuous line per run of stalls (short pieces showed as a dotted line)
  let head=null; const headTo=(p,q)=>{ if(head&&head[head.length-1]===p) head.push(q); else { headEnd(); head=[p,q]; } }, headEnd=()=>{ if(head&&head.length>1) out.push({type:'Feature',properties:{},geometry:{type:'LineString',coordinates:head.map(v=>G(v[0],v[1]))}}); head=null; };
  const ok=(p,q,lot)=>{ const m=[(p[0]+q[0])/2,(p[1]+q[1])/2];
    if(lot){ const lp=lotAt(p[0],p[1]), lq=lotAt(q[0],q[1]), lm=lotAt(m[0],m[1]); if(!lp||!lq||!lm||(lp!==lot&&lq!==lot&&lm!==lot)) return false; }   /* a lot mapped bay by bay: stalls run on across the seam */
    if(greens.length&&(onGreen(p[0],p[1])||onGreen(q[0],q[1])||onGreen(m[0],m[1]))) return false;
    return !inBld(p[0],p[1])&&!inBld(q[0],q[1])&&!inBld(m[0],m[1])&&!near(RG,q[0],q[1],.6)&&!near(RG,m[0],m[1],.6); };
  /* back to back (owner 2026-11-30: "where the parking spots abut, there should not be a gap... one striped line that divides them"):
     the distance from a stall's aisle to the next aisle behind it, along the stall; the two rows then each reach half-way, so their
     back lines are one line. Real aisles are rarely exactly 2 x (3.2 + 5.4) m apart, and fixed-depth stalls left a strip between. */
  const behind=(x,y,dx,dy,skip)=>{ let best=null;
    for(const s2 of aisles){ if(s2===skip||(skip&&skip.parts&&skip.parts.has(s2))) continue; const ex=s2.b[0]-s2.a[0], ey=s2.b[1]-s2.a[1], ux2=ex/s2.len, uy2=ey/s2.len;
      if(Math.abs(ux2*dy-uy2*dx)<.9) continue;                      // not running alongside (the stall points across it)
      const den=dx*ey-dy*ex; if(Math.abs(den)<1e-9) continue;
      const wx=s2.a[0]-x, wy=s2.a[1]-y, t=(wx*ey-wy*ex)/den, u=(wx*dy-wy*dx)/den;   // ray x+d*t meets the aisle at a+e*u
      if(t>2*AH+7&&t<2*(AH+SD)+7&&u>-.05&&u<1.05&&(best==null||t<best)) best=t; }
    return best; };
  /* no strips of grass between a lot and the road beside it (owner 2026-11-30: "there are still random triangles... just fill with
     whatever surface makes the most sense"): a lot's mapped edge and the drawn road beside it rarely meet exactly, and the gap
     showed as grass slivers and wedges. Every ~2 m of lot edge looks straight out; where the drawn asphalt of a road, driveway or
     aisle (roads-smooth, at the style's real width) starts within 4.5 m, the strip between counts as lot for the stalls (the paving
     itself, and the curb, come from js/enh/lotshape.js with the same width). Wider strips are real planting strips and stay grass; nothing is paved over a building or a mapped
     grass island, or where another lot already is. */
  const DS=[]; { const W24=id=>{ try{ const e=map.getPaintProperty(id,'line-width'); if(Array.isArray(e)) for(let i=3;i+1<e.length;i+=2) if(e[i]===24) return e[i+1]*40075016.7*Math.cos(lat0*Math.PI/180)/(512*Math.pow(2,24))/2; }catch(_){} return null; };
    const HW={}; for(const [c,id,d] of [['service','road_service_track',2.2],['track','road_service_track',2.2],['minor','road_minor',4],['tertiary','road_secondary_tertiary',5],['secondary','road_secondary_tertiary',5],['primary','road_trunk_primary',6],['trunk','road_trunk_primary',6],['motorway','road_motorway',7]]) HW[c]=W24(id)||d;
    const rs=map.getSource('roads-smooth'), fs=rs&&rs._data&&rs._data.features||[]; let nf2=0;
    for(const f of fs){ if(++nf2%300===0) yield; const c=(f.properties||{}).class||'', h=/link/.test(c)?HW.minor:HW[c]; if(!h) continue; const l=f.geometry&&f.geometry.coordinates; if(!l) continue;
      for(let i=1;i<l.length;i++){ const a=L(l[i-1][0],l[i-1][1]), b=L(l[i][0],l[i][1]); if(Math.min(Math.abs(a[0]),Math.abs(b[0]))>R+30||Math.min(Math.abs(a[1]),Math.abs(b[1]))>R+30) continue;
        const len=Math.hypot(b[0]-a[0],b[1]-a[1]); if(len>.02) DS.push({a,b,len,half:h,lane:/service|track/.test(c)}); } } }
  yield; const DG=seg(DS), onRoad=(x,y)=>near(DG,x,y,0);
  for(const lot of lots){ yield; const r=lot.r; let A=0; for(let i=1;i<r.length;i++) A+=r[i-1][0]*r[i][1]-r[i][0]*r[i-1][1]; const sg=A>0?1:-1;
    const gap=(x,y,nx,ny)=>{ if(onRoad(x,y)) return null; for(let t=.3;t<=4.5;t+=.3){ const X=x+nx*t, Y=y+ny*t;
        if(inBld(X,Y)||(greens.length&&onGreen(X,Y))) return null; const o=lotAt(X,Y);
        if(o&&o!==lot) return t>.35?t+.05:null;                              /* a strip between two pieces of one lot (mapped bay by bay): paved across */
        if(onRoad(X,Y)){ let a=t-.3, b=t; for(let k=0;k<5;k++){ const m=(a+b)/2; if(onRoad(x+nx*m,y+ny*m)) b=m; else a=m; } return b+.3; } } return null; };
    for(let i=1;i<r.length;i++){ if(i%6===0) yield; const a=r[i-1], b=r[i], dx=b[0]-a[0], dy=b[1]-a[1], len=Math.hypot(dx,dy); if(len<.3) continue;
      const nx=dy/len*sg, ny=-dx/len*sg, n=Math.max(1,Math.round(len/2));           /* outward (counter-clockwise ring: right of travel is out) */
      let prev=gap(a[0],a[1],nx,ny);
      for(let k=1;k<=n;k++){ const p0=[a[0]+dx*(k-1)/n,a[1]+dy*(k-1)/n], p1=[a[0]+dx*k/n,a[1]+dy*k/n], g1=gap(p1[0],p1[1],nx,ny);
        if(prev!=null&&g1!=null){
          const lq=[p0,p1,[p1[0]+nx*g1,p1[1]+ny*g1],[p0[0]+nx*prev,p0[1]+ny*prev]]; skAdd({r:lq,lot,b:[Math.min(...lq.map(v=>v[0])),Math.min(...lq.map(v=>v[1])),Math.max(...lq.map(v=>v[0])),Math.max(...lq.map(v=>v[1]))]}); }
        prev=g1; } } }
  /* an aisle mapped in several pieces that run straight on is one row (owner 2026-11-30, a big lot whose rows broke half-way with
     a gap where the aisle's line had a node): pieces meeting end to end within 8 degrees and 0.6 m of one straight line are joined */
  yield; const runsA=[]; { const ek=p=>Math.round(p[0]*2)+','+Math.round(p[1]*2), ends=new Map(), used=new Set();
    for(const a of aisles) for(const e of [a.a,a.b]){ const k=ek(e); let l=ends.get(k); if(!l) ends.set(k,l=[]); l.push(a); }
    const dir=a=>[(a.b[0]-a.a[0])/a.len,(a.b[1]-a.a[1])/a.len];
    for(const a0 of aisles){ if(used.has(a0)) continue; used.add(a0); let A=a0.a, B=a0.b; const parts=new Set([a0]), d0=dir(a0);
      const grow=(end,sgn)=>{ for(;;){ const l=(ends.get(ek(end))||[]).filter(x=>!used.has(x)); if(l.length!==1) return end; const x=l[0], dx=dir(x);
          if(Math.abs(dx[0]*d0[0]+dx[1]*d0[1])<.99) return end;                       /* within ~8 degrees */
          const far=Math.hypot(x.a[0]-end[0],x.a[1]-end[1])<Math.hypot(x.b[0]-end[0],x.b[1]-end[1])?x.b:x.a;
          const o=sgn>0?A:B, L2=Math.hypot(far[0]-o[0],far[1]-o[1])||1, off=Math.abs((far[0]-o[0])*(end[1]-o[1])-(far[1]-o[1])*(end[0]-o[0]))/L2; if(off>.6) return end;
          used.add(x); parts.add(x); end=far; } };
      B=grow(B,1); A=grow(A,-1); const len=Math.hypot(B[0]-A[0],B[1]-A[1]); if(len<.3) continue; runsA.push({a:A,b:B,len,half:a0.half,parts}); } }
  yield;
  // 1. along the aisles
  if(window.LOTSHAPE) LOTSHAPE.align(runsA,SW,2*AH+7,2*(AH+SD)+7); yield;   // back-to-back rows share one set of stall lines
  let nA=0;
  const bare=s=>{ if(lotAt((s.a[0]+s.b[0])/2,(s.a[1]+s.b[1])/2)) return; const w=LANE-.1, ux=(s.b[0]-s.a[0])/s.len*w, uy=(s.b[1]-s.a[1])/s.len*w, c=[[s.a[0]-uy,s.a[1]+ux],[s.a[0]+uy,s.a[1]-ux],[s.b[0]+uy,s.b[1]-ux],[s.b[0]-uy,s.b[1]+ux]]; c.push(c[0]); pads.push(c); };   /* an aisle with no lot in the map and no room for stalls: just the lane, so that it gets a curb like any other */
  for(const s of runsA){ if(Math.hypot((s.a[0]+s.b[0])/2,(s.a[1]+s.b[1])/2)<=R&&s.len<SW*2+1) bare(s);
    if(s.len<SW*2+1||Math.hypot((s.a[0]+s.b[0])/2,(s.a[1]+s.b[1])/2)>R) continue; if(++nA%3===0) yield;
    const ux=(s.b[0]-s.a[0])/s.len, uy=(s.b[1]-s.a[1])/s.len, mid=[(s.a[0]+s.b[0])/2,(s.a[1]+s.b[1])/2];
    const lot=lotAt(mid[0],mid[1]); if(lot) lot.aisle=true;
    /* the lines cross the aisle at t metres along it: every SW metres of the group's direction G0, square to G0 */
    const G0=s.U||[ux,uy], cs=ux*G0[0]+uy*G0[1], sg=cs<0?-1:1, nx=G0[1]*sg, ny=-G0[0]*sg, wa=s.a[0]*G0[0]+s.a[1]*G0[1], w0=s.w0!=null?s.w0:wa+(s.len-Math.floor((s.len-2)/SW)*SW)/2, step=SW/Math.abs(cs);
    let t0=(w0-wa)/cs; t0-=Math.floor((t0+2*step)/step)*step; let any=false;          // the first line at most two stalls before the aisle's start
    /* rows as long as they fit (owner 2026-11-30: "maximize the parking lot spaces... extend the asphalt to accommodate the parking
       lot spaces... and then fill in with green area"): a row that reaches the mapped lot's edge goes on, up to 4 more stalls and
       a little past the aisle's ends, while the stall stays clear of drawn roads and drives (0.5 m), buildings, grass islands and
       other aisles; the asphalt under those stalls is paved. The row then ends square, and an island fills from its end to the
       drive (island() below), so no odd grass shapes are left where the mapped edge runs at a slant to the rows. */
    const freeX=(x,y)=>!inBld(x,y)&&!near(DG,x,y,.5)&&!near(AG,x,y,.3,s)&&!(greens.length&&onGreen(x,y));
    for(const side of [1,-1]){ let prevOk=false, prevQ=null, prevP=null, prevB=null, prevX=false, run=null, last=null; const U=[ux,uy], endRun=()=>{ runCaps(run,last,U,lot); run=last=null; };
      const col=[]; for(let t=t0;t<=s.len+2*step;t+=step){ const bx=s.a[0]+ux*t, by=s.a[1]+uy*t;
        const D=behind(bx,by,nx*side,ny*side,s), sd=D!=null?D/2-AH:SD;   // to half-way to the aisle behind, else the usual depth
        const p=[bx+nx*side*AH,by+ny*side*AH], q=[bx+nx*side*(AH+sd),by+ny*side*(AH+sd)], m=[(p[0]+q[0])/2,(p[1]+q[1])/2];
        const cross=near(AG,m[0],m[1],.3,s);                      // where another aisle crosses
        col.push({b:[bx,by],p,q,sd,cross,st:!cross&&t>=.9&&t<=s.len-.9&&ok(p,q,lot)?'in':null,fx:!cross&&freeX(p[0],p[1])&&freeX(q[0],q[1])&&freeX(m[0],m[1])}); }
      for(const dirn of [1,-1]){ let c=0, prev=null; for(let i=dirn>0?0:col.length-1;i>=0&&i<col.length;i+=dirn){ const e=col[i];
        if(e.st==='in'){ c=0; prev='in'; continue; }
        if((prev==='in'||prev==='x')&&c<4&&e.fx&&!e.st){ e.st='x'; c++; prev='x'; } else prev=e.st==='x'?'x':null; } }
      for(const e of col){ const {p,q}=e; if(e.st&&prevOk&&planted(prevP,prevQ,p,q)){ prevOk=false; endRun(); }
        if(e.st){ line(p,q); any=true; if(prevOk){ stall((prevP[0]+prevQ[0]+p[0]+q[0])/4,(prevP[1]+prevQ[1]+p[1]+q[1])/4,nx*side,ny*side);
            headTo(prevQ,q);                                     // the head line at the back of the stalls (owner 2026-11-30): where two rows meet back to back their lines coincide: one line between the abutting spaces
            if(e.st==='x'||prevX){ pads.push([prevB,prevQ,q,e.b,prevB]); }
            quads.push([prevP,prevQ,q,p,prevP]); }
          prevOk=true; prevQ=q; prevP=p; prevB=e.b; prevX=e.st==='x'; last={p,q}; if(!run) run=last; } else { prevOk=false; endRun(); } }
      endRun(); }
    if(any&&!lot){ const w=AH+SD+.3, c=[[-w,-.4],[w,-.4],[w,s.len+.4],[-w,s.len+.4]].map(([o,t])=>[s.a[0]+ux*t+nx*o,s.a[1]+uy*t+ny*o]); c.push(c[0]); pads.push(c); } else if(!any) bare(s); }
  // 2. lots with no aisle in the map: rows along the long side
  for(const lot of lots){ if(lot.aisle) continue; const r=lot.r.slice(0,-1); if(r.length<3) continue; yield;
    let best=null;
    for(let i=0;i<r.length;i++){ const a=r[i], b=r[(i+1)%r.length], ang=Math.atan2(b[1]-a[1],b[0]-a[0]), c=Math.cos(ang), sn=Math.sin(ang);
      let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9; for(const q of r){ const u=q[0]*c+q[1]*sn, v=-q[0]*sn+q[1]*c; if(u<u0)u0=u; if(u>u1)u1=u; if(v<v0)v0=v; if(v>v1)v1=v; }
      const A=(u1-u0)*(v1-v0); if(!best||A<best.A) best={A,c,sn,u0,u1,v0,v1}; }
    if(!best||best.A<250) continue;
    if(best.u1-best.u0<best.v1-best.v0) best={A:best.A,c:-best.sn,sn:best.c,u0:best.v0,u1:best.v1,v0:-best.u1,v1:-best.u0};   // u: the long side
    const B=best, W2=(u,v)=>[u*B.c-v*B.sn,u*B.sn+v*B.c];
    let v=B.v0+.4, row=0;
    while(v+SD<=B.v1-.3){ yield; let prevOk=false; const iv=row%2===0?-1:1, iw=W2(0,iv);
      let prevH=null, prevP=null, run=null, last=null; const U=[B.c,B.sn];
      for(let u=B.u0+1.2;u<=B.u1-1.2;u+=SW){ const p=W2(u,v), q=W2(u,v+SD); if(prevOk&&planted(prevP,prevH,p,q)){ prevOk=false; runCaps(run,last,U,lot); run=last=null; } if(ok(p,q,lot)){ line(p,q); if(prevOk){ const c=W2(u-SW/2,v+SD/2); stall(c[0],c[1],iw[0],iw[1]); quads.push([prevP,prevH,q,p,prevP]); if(row%2===0) headTo(prevH,q); } prevOk=true; prevH=q; prevP=p; last={p,q}; if(!run) run=last; } else { prevOk=false; runCaps(run,last,U,lot); run=last=null; } }
      runCaps(run,last,U,lot);   // even rows: the line where they meet the next row back to back
      v+=SD; if(row%2===0) v+=AISLE; row++; }                     // stalls, aisle, stalls | back to back | stalls, aisle, stalls ...
  }
  headEnd(); yield;
  /* pavement, grass and curbs from one line (js/enh/lotshape.js), a 64 m tile at a time: the lots and the asphalt added above, off
     which the islands (mapped ones, holes in the outline, and row ends) are cut. The whole answer is swapped in at once. */
  const SH=window.LOTSHAPE, pave=[], grass=[], curbs=[], done=[], tiles=P.tiles, keep=new Map();   /* tiles whose surroundings didn't change since the last run are taken as they were */
  let np=0; if(SH){ const cells=new Map(), put=(k,r,rs)=>{ let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; for(const [x,y] of r){ if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; } const m=SH.PAD, make=k==='paved';
      for(let i=Math.floor((x0-m)/SH.T);i<=Math.floor((x1+m)/SH.T);i++) for(let j=Math.floor((y0-m)/SH.T);j<=Math.floor((y1+m)/SH.T);j++){ const c=i+','+j; let o=cells.get(c); if(!o){ if(!make) continue; cells.set(c,o={i,j,paved:[],stalls:[],green:[],roads:[]}); } o[k].push(rs?Object.assign(r.slice(),{rings:rs}):r); } };
    for(const l of lots){ put('paved',l.r); done.push(l.pl); } for(const r of pads) put('paved',r); yield; for(const r of quads){ put('paved',r); if(++np%200===0) yield; }
    for(const r of quads){ put('stalls',r); if(++np%200===0) yield; }
    for(const l of lots) for(const h of l.holes) put('green',h); for(const o of greens) put('green',o.r,o.rings); for(const r of isl) put('green',r); yield;
    const road=(s,half)=>{ const m=half+SH.PAD; for(let i=Math.floor((Math.min(s.a[0],s.b[0])-m)/SH.T);i<=Math.floor((Math.max(s.a[0],s.b[0])+m)/SH.T);i++) for(let j=Math.floor((Math.min(s.a[1],s.b[1])-m)/SH.T);j<=Math.floor((Math.max(s.a[1],s.b[1])+m)/SH.T);j++){ const o=cells.get(i+','+j); if(o) o.roads.push({a:s.a,b:s.b,half}); } };
    for(const s of DS){ road(s,s.lane?LANE:s.half+.2); if(++np%300===0) yield; }   /* lanes: right on the lane's own curb. Streets: under the street's gutter */
    for(const s of aisles) road(s,LANE);   /* not wider than a lane, or its round end shows past the far side of the lane it joins */
    const ll=r=>r.map(v=>G(v[0],v[1])), F=(type,coordinates)=>({type:'Feature',properties:{},geometry:{type,coordinates}});
    for(const o of [...cells.values()].sort((a,b)=>Math.hypot(a.i+.5,a.j+.5)-Math.hypot(b.i+.5,b.j+.5))){ yield;
      let h=7; const mix=v=>{ h=Math.imul(h^Math.round(v*100),16777619)+(h>>>13)|0; }; for(const k of ['paved','stalls','green']) for(const r of o[k]){ mix(r.length); for(const p of r){ mix(p[0]); mix(p[1]); } if(r.rings) mix(r.rings.length); } for(const s of o.roads){ mix(s.a[0]); mix(s.a[1]); mix(s.b[0]); mix(s.b[1]); mix(s.half); }
      const key=org.join()+':'+o.i+','+o.j+':'+h, r=tiles&&tiles.has(key)?tiles.get(key):yield* SH.tile(o.i*SH.T,o.j*SH.T,o); keep.set(key,r); if(!r) continue;
      for(const p of r.pave) pave.push(F('Polygon',p.map(ll))); for(const p of r.grass) grass.push(F('Polygon',p.map(ll))); for(const l of r.curbs) curbs.push(F('LineString',ll(l))); }
    yield; }
  /* paint only on the pavement: islands are joined and rounded, and edges trimmed, after the stalls are laid out, so some lines ran on over the grass */
  const paint=SH?[]:out; if(SH){ const GG=new Map(), gc=(x,y)=>Math.floor(x/30)+','+Math.floor(y/30); for(const f of pave){ if(++np%20===0) yield; const r=f.geometry.coordinates.map(q=>q.map(p=>L(p[0],p[1]))); let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; for(const [x,y] of r[0]){ if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; }
      for(let i=Math.floor(x0/30);i<=Math.floor(x1/30);i++) for(let j=Math.floor(y0/30);j<=Math.floor(y1/30);j++){ const k=i+','+j; let l=GG.get(k); if(!l) GG.set(k,l=[]); l.push({r,b:[x0,y0,x1,y1]}); } }
    const on=(x,y)=>(GG.get(gc(x,y))||[]).some(o=>x>=o.b[0]&&x<=o.b[2]&&y>=o.b[1]&&y<=o.b[3]&&inRing(o.r[0],x,y)&&!o.r.slice(1).some(h=>inRing(h,x,y)));
    let nk=0; for(const f of out){ const l=f.geometry.coordinates.map(p=>L(p[0],p[1])), runs=[]; let run=null, cut=false;
      for(let i=1;i<l.length;i++){ const a=l[i-1], b=l[i], n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.4)); if((nk+=n)>400){ nk=0; yield; }
        for(let q=0;q<n;q++){ const P0=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t], m=P0((q+.5)/n); if(!on(m[0],m[1])){ cut=true; run=null; continue; } if(!run) runs.push(run=[P0(q/n)]); else if(q) run.pop(); run.push(P0((q+1)/n)); } }
      if(!cut) paint.push(f); else for(const r of runs) if(Math.hypot(r[0][0]-r[r.length-1][0],r[0][1]-r[r.length-1][1])>1) paint.push({type:'Feature',properties:f.properties,geometry:{type:'LineString',coordinates:r.map(p=>G(p[0],p[1]))}}); } }
  yield;
  safe('pk lines',()=>{ const set=(id,f)=>{ const s=map.getSource(id); if(s) s.setData({type:'FeatureCollection',features:f}); };
    if(SH){ P.tiles=keep; P.pave=pave.map(f=>{ const r=f.geometry.coordinates; let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; for(const [x,y] of r[0]){ if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; } return {r,b:[x0,y0,x1,y1]}; }); P.shapeN++;
      P.shaped=new WeakSet(done); for(const o of greens) if(o.src&&lots.some(l=>o.b[0]<=l.b[2]&&o.b[2]>=l.b[0]&&o.b[1]<=l.b[3]&&o.b[3]>=l.b[1])) P.shaped.add(o.src); P.curbs=curbs; set('parking',rawLots()); set('pk-green',rawGreen()); }
    set('pk-lines',paint); set('pk-pads',pave); set('pk-isl',grass); });
  yield; yield* curbJob();
  P.stalls=stalls; P.nLines=out.length; P.nPads=pave.length; P.ms=performance.now()-t0;
}
function layers(){ safe('parking layers',()=>{
  if(!map.getSource('parking')) map.addSource('parking',{type:'geojson',data:EMPTY});
  const all=map.getStyle().layers, road=(all.find(l=>l['source-layer']==='transportation')||{}).id, before=road&&map.getLayer(road)?road:undefined;
  if(!map.getLayer('pk-base')) map.addLayer({id:'pk-base',type:'fill',source:'parking',minzoom:12,paint:{'fill-color':'#5f6368','fill-opacity':1}},before);
  const lot=()=>window.TXLOT?TXLOT.name():'tx-parking';
  if(!map.getLayer('pk-stalls')&&map.hasImage(lot())) map.addLayer({id:'pk-stalls',type:'fill',source:'parking',minzoom:14,paint:{'fill-pattern':lot(),'fill-opacity':1}},before);
  if(!map.getSource('pk-lines')) map.addSource('pk-lines',{type:'geojson',data:EMPTY,tolerance:0,buffer:32,maxzoom:18});
  if(!map.getSource('pk-pads')) map.addSource('pk-pads',{type:'geojson',data:EMPTY,tolerance:0});
  if(!map.getLayer('pk-pad')) map.addLayer({id:'pk-pad',type:'fill',source:'pk-pads',minzoom:14,paint:{'fill-color':'#5f6368','fill-opacity':1}},before);
  if(!map.getLayer('pk-padtx')&&map.hasImage(lot())) map.addLayer({id:'pk-padtx',type:'fill',source:'pk-pads',minzoom:14,paint:{'fill-pattern':lot(),'fill-opacity':1}},before);
  if(!map.getSource('pk-green')) map.addSource('pk-green',{type:'geojson',data:{type:'FeatureCollection',features:rawGreen()}});
  if(!map.getLayer('pk-grass')&&map.hasImage('tx-lawn')) map.addLayer({id:'pk-grass',type:'fill',source:'pk-green',minzoom:14,paint:{'fill-pattern':'tx-lawn','fill-opacity':1}},before);
  if(!map.getLayer('pk-gcurb')) map.addLayer({id:'pk-gcurb',type:'line',source:'pk-green',minzoom:15,layout:{'line-join':'round'},
    paint:{'line-color':'#a8a79f','line-width':YD.mz(.15),'line-opacity':1}},before);
  if(!map.getSource('pk-isl')) map.addSource('pk-isl',{type:'geojson',data:EMPTY,tolerance:0});
  if(!map.getLayer('pk-igrass')&&map.hasImage('tx-lawn')) map.addLayer({id:'pk-igrass',type:'fill',source:'pk-isl',minzoom:14,paint:{'fill-pattern':'tx-lawn','fill-opacity':1}},before);
  if(!map.getSource('pk-edge')) map.addSource('pk-edge',{type:'geojson',data:EMPTY,tolerance:0});
  if(map.getLayer('pk-curb')&&map.getLayer('pk-curb').source!=='pk-edge') map.removeLayer('pk-curb');
  if(!map.getLayer('pk-curb')) map.addLayer({id:'pk-curb',type:'line',source:'pk-edge',minzoom:14,layout:{'line-join':'round','line-cap':'round'},
    paint:{'line-color':'#a8a79f','line-width':YD.mz(.15),'line-opacity':1}},before);   /* a real curb's top: as wide as a lane's own (roads.js EDGE_W), colour and grain with it (textures.js TXLOT, roadwear.js) */
  // painted lines ~12 cm wide at any zoom (world-scaled width)
  if(!map.getLayer('pk-lines')) map.addLayer({id:'pk-lines',type:'line',source:'pk-lines',minzoom:15,layout:{'line-cap':'butt'},
    paint:{'line-color':['match',['get','k'],'y','#f2c418','#ffffff'],'line-width':['interpolate',['exponential',2],['zoom'],15,.07,22,8.6],'line-opacity':.95}},before);   /* ~13 cm white stall lines, yellow end islands */
  if(window.TXLOT) TXLOT.apply();
  draw(); }); }

const KEY=(lat,lng)=>'ydPark2:'+lat.toFixed(2)+','+lng.toFixed(2);
function take(j){ if(P.feats.size>4000){ P.feats.clear(); P.polys=[]; } if(P.gRaw.size>20000) P.gRaw.clear();   // a long drive: start over with what's near
  for(const el of (j&&j.elements)||[]) add(el); draw(); }
async function load(){ if(P.busy||typeof ovFetch!=='function') return; P.busy=true;
  const cy=S.lat, cx=S.lng, dy=.023, dx=.031, bb=`(${(cy-dy).toFixed(4)},${(cx-dx).toFixed(4)},${(cy+dy).toFixed(4)},${(cx+dx).toFixed(4)})`;
  const q=`[out:json][timeout:25];(way["amenity"="parking"]["parking"!~"underground|multi-storey|rooftop"]${bb};relation["amenity"="parking"]["type"="multipolygon"]["parking"!~"underground|multi-storey|rooftop"]${bb};way["landuse"~"^(grass|flowerbed)$"]${bb};way["leisure"="garden"]${bb};way["landcover"="grass"]${bb};way["natural"~"^(shrubbery|scrub)$"]${bb};way["area:highway"="traffic_island"]${bb};way["traffic_calming"="island"]["area"="yes"]${bb};);out geom;`;
  const ck=KEY(cy,cx);
  try{ const c=JSON.parse(localStorage.getItem(ck)||'null'); if(c) take(c); }catch(e){}
  try{ const j=await ovFetch(q); take(j); P.at=[cx,cy];
    try{ localStorage.setItem(ck,JSON.stringify({elements:(j.elements||[]).map(e=>({type:e.type,id:e.id,g:e.tags&&!e.tags.amenity?1:0,geometry:e.geometry,members:e.members&&e.members.map(m=>({type:m.type,role:m.role,geometry:m.geometry}))}))})); }catch(e){} }
  catch(e){ console.warn('parking',e); P.retry=Date.now()+120000; }
  finally{ P.busy=false; } }

onReady(function parking(){ layers(); P.ready=true; map.on('styledata',()=>{ if(!map.getLayer('pk-base')) layers(); });
  map.on('sourcedata',e=>{ if(e.sourceId===bSrc&&e.tile) P.tilesNew=true; }); });
// the stall lines: again after ~300 m of driving, or when new map tiles / lot outlines are in (at most every 4 s)
/* the map draws parking aisles as service roads with a pale curb along both edges, which boxed in every row of stalls
   (owner 2026-11-30): aisles keep the asphalt but lose the curb lines (driveways and alleys keep theirs) */
function aisleCurbs(){ for(const id of ['road_service_track_casing','tunnel_service_track_casing','bridge_service_track_casing']){ if(!map.getLayer(id)) continue;
    const f=map.getFilter(id); if(JSON.stringify(f||'').includes('parking_aisle')) continue;
    safe('aisle curbs',()=>map.setFilter(id,f?['all',f,['!=',['get','service'],'parking_aisle']]:['!=',['get','service'],'parking_aisle'])); } }
onTick(1000,function parkingLines(){ aisleCurbs(); if(!P.ready||!map.getSource('pk-lines')) return;
  const moved=P.lineAt?meters(P.lineAt[1],P.lineAt[0],S.lat,S.lng):1e9, age=performance.now()-P.lineT;
  if(!YD.jobs.has('parking lines')&&(moved>300||(P.tilesNew&&age>4000)||(!P.lineT&&age>1500))){ P.tilesNew=false; P.lineAt=[S.lng,S.lat]; P.lineT=performance.now(); YD.job('parking lines',stallJob); } });
onTick(1500,function lotPhotos(){ if(!P.ready||!window.LOTPHOTO||!P.polys.length||flying()) return;
  const isOn=!!(window.DSURF&&DSURF.on), kx=111320*Math.cos(S.lat*Math.PI/180), away=b=>Math.hypot(Math.max(b[0]-S.lng,0,S.lng-b[2])*kx,Math.max(b[1]-S.lat,0,S.lat-b[3])*111320);
  const news=LOTPHOTO.near(P.polys.map(p=>({k:p.k,rings:p.rings,d:away(p.b)}))); if(news||(P.photoOn!=null&&P.photoOn!==isOn)) P.lineT=0; P.photoOn=isOn; });
onTick(2000,function parkingTick(){ if(!P.ready||P.busy||Date.now()<P.retry) return;
  if(!P.at||meters(P.at[1],P.at[0],S.lat,S.lng)>1500) load(); });
/* is the ground here paved as part of a lot, as drawn (off the islands, with the strips paved up to a road)? */
const paved=(lng,lat)=>P.pave.some(o=>{ const b=o.b; return lng>=b[0]&&lng<=b[2]&&lat>=b[1]&&lat<=b[3]&&inRing(o.r[0],lng,lat)&&!o.r.slice(1).some(h=>inRing(h,lng,lat)); });
/* the same, and lots not shaped yet count as mapped: where a lane has no curb because the lot goes on beside it (js/enh/roadwear.js) */
const open=(lng,lat)=>paved(lng,lat)||P.polys.some(p=>{ const b=p.b; return lng>=b[0]&&lng<=b[2]&&lat>=b[1]&&lat<=b[3]&&!P.shaped.has(p)&&inRing(p.rings[0],lng,lat)&&!p.rings.slice(1).some(r=>inRing(r,lng,lat)); });
window.PARKING={at,paved,open,state:P,get stalls(){ return P.stalls||[]; }};   // stalls: {lng,lat,into: compass heading from the aisle into the space}
})();
