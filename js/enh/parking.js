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
const P={feats:new Map(),polys:[],gRaw:new Map(),green:[],at:null,busy:false,retry:0,ready:false,lineAt:null,lineT:0,lineKey:'',nLines:0,ms:0,shaped:new WeakSet(),curbs:[],pave:[],shapeN:0,wait:false,laid:null,org:null};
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
const FAR=650, NEAR=220;                                                      // how far round the car lots are laid out (m); arriving somewhere new, first only those close by
/* what the map knows near the car, handed to js/enh/lotrows.js, which lays the lots out (in a worker); the answer is drawn by showJob */
function* stallJob(){
  const t0=performance.now(), R=P.laid&&meters(P.laid[1],P.laid[0],S.lat,S.lng)<FAR?FAR:NEAR, org=P.org&&meters(P.org[1],P.org[0],S.lat,S.lng)<60?P.org:(P.org=[S.lng,S.lat]), lat0=org[1], lng0=org[0], mx=1/(111320*Math.cos(lat0*Math.PI/180)), my=1/111320;
  const off=(l,m)=>{ let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; for(const [x,y] of l){ if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; } return x1<lng0-mx*m||x0>lng0+mx*m||y1<lat0-my*m||y0>lat0+my*m; };
  let tf=[], bf=[]; try{ tf=map.querySourceFeatures(bSrc,{sourceLayer:'transportation'}); bf=map.querySourceFeatures(bSrc,{sourceLayer:'building'}); }catch(e){ return; }
  /* roads and aisles as the map draws them (smooth.js keeps only the most detailed tile's copy): the raw tiles also hold their
     coarser parents, so every aisle came twice (a long straight chord and its real pieces) and rows broke where they disagreed */
  let smooth=false; { const rs=map.getSource('roads-smooth'), d=rs&&rs._data&&rs._data.features; if(d&&d.length){ tf=d; smooth=true; } }
  const roads=[], blds=[]; let n=0; yield;
  for(const f of tf){ if(++n%150===0) yield; const pr=f.properties||{}, g=f.geometry; if(!g) continue; const l=(g.type==='LineString'?[g.coordinates]:g.type==='MultiLineString'?g.coordinates:[]).filter(q=>!off(q,R+60));
    if(l.length) roads.push({c:pr.class||'',aisle:pr.class==='service'&&pr.service==='parking_aisle',l}); }
  for(const f of bf){ yield; const g=f.geometry; for(const pl of !g?[]:g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[]){ if(++n%80===0) yield; if(pl[0]&&!off(pl[0],R)) blds.push(pl[0]); } }
  yield;
  /* half the drawn width of each kind of road, from the map's style */
  const W24=id=>{ try{ const e=map.getPaintProperty(id,'line-width'); if(Array.isArray(e)) for(let i=3;i+1<e.length;i+=2) if(e[i]===24) return e[i+1]*40075016.7*Math.cos(lat0*Math.PI/180)/(512*Math.pow(2,24))/2; }catch(_){} return null; }, HW={};
  for(const [c,id,d] of [['service','road_service_track',2.2],['track','road_service_track',2.2],['minor','road_minor',4],['tertiary','road_secondary_tertiary',5],['secondary','road_secondary_tertiary',5],['primary','road_trunk_primary',6],['trunk','road_trunk_primary',6],['motorway','road_motorway',7]]) HW[c]=W24(id)||d;
  const near=P.polys.filter(p=>!off(p.rings[0],R)), greens=P.greenR||[];
  const d={org,R,smooth,HW,roads,blds,lots:near.map(p=>({rings:p.rings,photo:window.LOTPHOTO?LOTPHOTO.of(p.k):null})),greens};
  /* the same as last time (more map came in, but nothing new near here): what is drawn stays. Whatever order it came in. */
  let sum=0, hh=0; const mix=v=>{ hh=Math.imul(hh^Math.round(v*1e6),16777619)+(hh>>>13)|0; }, one=(k,r)=>{ hh=k; for(const p of r){ mix(p[0]); mix(p[1]); } sum=sum+hh|0; };
  for(const f of roads){ if(++n%150===0) yield; for(const l of f.l) one(f.aisle?1:2+f.c.length,l); } for(const r of blds){ if(++n%80===0) yield; one(40,r); } yield;
  for(const l of d.lots){ for(const r of l.rings) one(41,r); if(l.photo) for(const g of l.photo) for(const r of g) one(42,r); sum=sum+(l.photo?7:3)|0; } for(const r of greens) one(43,r);
  const key=R+':'+org.join()+smooth+sum+JSON.stringify(HW); if(key===P.lineKey) return;
  yield;
  const draw=a=>{ P.wait=false; P.lineKey=key; P.laid=org; if(R===NEAR) P.lineT=0; YD.job('parking draw',()=>showJob(a,near,greens,t0),true,true); };
  if(window.LOTROWS){ P.wait=true; if(!LOTROWS.ask(d,a=>{ if(a) draw(a); else YD.job('parking lines',function*(){ P.wait=false; draw(yield* LOTROWS.plan(d)); },true); })){ P.wait=false; draw(yield* LOTROWS.plan(d)); } } }
/* swaps the whole answer in at once */
function* showJob(a,near,greens,t0){ const pv=a.pave.map(f=>{ const r=f.geometry.coordinates; let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; for(const [x,y] of r[0]){ if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; } return {r,b:[x0,y0,x1,y1]}; }); yield;
  safe('pk lines',()=>{ const set=(id,f)=>{ const s=map.getSource(id); if(s) s.setData({type:'FeatureCollection',features:f}); };
    P.pave=pv; P.shapeN++; P.shaped=new WeakSet(near); for(const i of a.greens) P.shaped.add(greens[i]); P.curbs=a.curbs;
    set('parking',rawLots()); set('pk-green',rawGreen()); set('pk-lines',a.lines); set('pk-pads',a.pave); set('pk-isl',a.grass); });
  P.stalls=a.stalls; P.nLines=a.n; P.nPads=a.pave.length; P.kept=a.kept; P.ms=performance.now()-t0;
  yield; yield* curbJob(); }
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
  if(!P.wait&&!YD.jobs.has('parking lines')&&!YD.jobs.has('parking draw')&&(moved>300||(P.tilesNew&&age>4000)||(!P.lineT&&age>1500))){ P.tilesNew=false; P.lineAt=[S.lng,S.lat]; P.lineT=performance.now(); YD.job('parking lines',stallJob,false,true); } });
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
