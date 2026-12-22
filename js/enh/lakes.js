/* Rounded shorelines (owner 2026-12-11: "round the border of the lakes so it is not so polygon looking", like the roads in smooth.js).
   The map tiles store every lake, pond and river outline as a simplified polygon, so from the chase camera a shore is a run of
   straight pieces with a corner at each point. This module draws the water from a copy of that data with the corners rounded:
   - each polygon ring of each loaded water tile is cut to the tile's own square (a hair larger, so neighbours overlap instead of
     leaving a hairline), then every corner that is not on the cut is replaced by a short quadratic bend, from at most half-way
     along the piece before to half-way along the piece after and at most DEV metres inside the corner (the rule smooth.js uses for
     roads). Points on the cut stay where they are, so tiles still meet.
   - the outline layers (the white shoreline, the shallows band) get the rings as LineStrings with the pieces that lie on the tile cut
     left out, so no line is drawn across a lake at a tile edge. Fill layers take the polygons.
   - every layer of the style (and of the game) that drew the tiles' 'water' layer is moved onto this copy with the same id, paint,
     filter and place, so the rest of the game still finds them by name. js/enh/ice.js adds its layers here too (LAKES.src).
   The game's own water tests (swimming, boats, tree and ice logic) keep reading the tiles, at most DEV m from what is drawn.
   Off with localStorage ydLakes=0. */
(()=>{
'use strict';
const {onReady,onTick,safe,job,drain}=YD;
const SRC='water-smooth', DEV=3, PAD=5e-6;
let on=true; try{ on=localStorage.getItem('ydLakes')!=='0'; }catch(e){}
const LK={on:false, moved:false, src:null, vec:null, cache:new Map(), keys:'', t:0, want:false, n:0, ms:0};
window.LAKES=LK;
const tileBox=(z,x,y)=>{ const n=2**z, lat=v=>Math.atan(Math.sinh(Math.PI*(1-2*v/n)))*180/Math.PI;
  return [x/n*360-180, lat(y+1), (x+1)/n*360-180, lat(y)]; };

/* Sutherland-Hodgman against the four sides of a lng/lat box; returns the clipped ring (open, no repeated end point) */
function clipRing(R,b){
  let P=R; if(P.length>1&&P[0][0]===P[P.length-1][0]&&P[0][1]===P[P.length-1][1]) P=P.slice(0,-1);
  const sides=[[0,1,b[0]],[0,-1,b[2]],[1,1,b[1]],[1,-1,b[3]]];    // [axis, +1 keep >= edge / -1 keep <= edge, edge]
  for(const [ax,sg,e] of sides){
    if(!P.length) break;
    const inside=p=>sg>0?p[ax]>=e:p[ax]<=e, out=[];
    for(let i=0;i<P.length;i++){ const a=P[(i+P.length-1)%P.length], c=P[i], ia=inside(a), ic=inside(c);
      if(ic!==ia){ const t=(e-a[ax])/(c[ax]-a[ax]); const q=[0,0]; q[ax]=e; q[1-ax]=a[1-ax]+(c[1-ax]-a[1-ax])*t; out.push(q); }
      if(ic) out.push(c); }
    P=out; }
  return P.length>=3?P:null;
}
const sideMask=(p,b)=>(Math.abs(p[0]-b[0])<1e-9?1:0)|(Math.abs(p[0]-b[2])<1e-9?2:0)|(Math.abs(p[1]-b[1])<1e-9?4:0)|(Math.abs(p[1]-b[3])<1e-9?8:0);

/* round the corners of a closed ring; points on the tile cut (mask != 0) are kept. Returns {P, M} (points and their cut masks) */
function roundRing(R,b,step){
  const n=R.length, lat0=R[0][1], kx=111320*Math.cos(lat0*Math.PI/180), ky=111320;
  const X=R.map(p=>(p[0]-R[0][0])*kx), Y=R.map(p=>(p[1]-lat0)*ky), mk=R.map(p=>sideMask(p,b));
  const P=[], M=[];
  const add=(x,y,m,orig)=>{ const l=P.length-1; if(l>=0&&Math.abs(P[l][2]-x)+Math.abs(P[l][3]-y)<.01&&!m) return;
    P.push(orig||[R[0][0]+x/kx,lat0+y/ky,x,y]); M.push(m); };
  for(let i=0;i<n;i++){
    const pi=(i+n-1)%n, ni=(i+1)%n;
    if(mk[i]){ add(X[i],Y[i],mk[i],[R[i][0],R[i][1],X[i],Y[i]]); continue; }
    const ax=X[i]-X[pi], ay=Y[i]-Y[pi], bx=X[ni]-X[i], by=Y[ni]-Y[i], la=Math.hypot(ax,ay), lb=Math.hypot(bx,by);
    if(la<1e-3||lb<1e-3){ add(X[i],Y[i],0); continue; }
    const turn=Math.acos(Math.max(-1,Math.min(1,(ax*bx+ay*by)/(la*lb))));
    if(turn<.01||turn>Math.PI*.97){ add(X[i],Y[i],0); continue; }
    const d=Math.min(.5*la,.5*lb,2*DEV/Math.max(1e-6,Math.sin(turn/2)));
    const x0=X[i]-ax/la*d, y0=Y[i]-ay/la*d, x2=X[i]+bx/lb*d, y2=Y[i]+by/lb*d, m=Math.max(2,Math.min(8,Math.ceil(turn/step)+1));
    for(let k=0;k<=m;k++){ const t=k/m, u=1-t; add(u*u*x0+2*u*t*X[i]+t*t*x2, u*u*y0+2*u*t*Y[i]+t*t*y2, 0); } }
  if(P.length>1){ const a=P[0], c=P[P.length-1]; if(Math.abs(a[2]-c[2])+Math.abs(a[3]-c[3])<.01&&!M[0]&&!M[M.length-1]){ P.pop(); M.pop(); } }
  return {P:P.map(p=>[p[0],p[1]]),M};
}

/* polygons + shoreline pieces of one tile */
function buildTile(z,x,y,feats){
  const out=[], box=tileBox(z,x,y), b=[box[0]-PAD,box[1]-PAD,box[2]+PAD,box[3]+PAD], step=(z>=13?8:z>=11?16:90)*Math.PI/180;
  for(const f of feats){ const g=f.geometry; if(!g) continue;
    const parts=g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:null; if(!parts) continue;
    const pr=Object.assign({},f.properties);
    for(const pl of parts){
      const rings=[], lines=[];
      for(let r=0;r<pl.length;r++){ const c=clipRing(pl[r],b); if(!c){ if(r===0) break; continue; }
        const q=z>=9?roundRing(c,b,step):{P:c,M:c.map(p=>sideMask(p,b))};
        if(q.P.length<3){ if(r===0) break; continue; }
        rings.push(q.P.concat([q.P[0]]));
        // shoreline: runs of edges that are not along the cut
        const P=q.P, M=q.M, N=P.length; let start=-1;
        for(let i=0;i<N;i++) if(M[i]&M[(i+1)%N]){ start=(i+1)%N; break; }    // an edge on the cut: begin just after it
        if(start<0){ lines.push(P.concat([P[0]])); continue; }
        let run=null;
        for(let k=0;k<N;k++){ const i=(start+k)%N, j=(i+1)%N, cut=M[i]&M[j];
          if(cut){ if(run&&run.length>1) lines.push(run); run=null; continue; }
          if(!run) run=[P[i]]; run.push(P[j]); }
        if(run&&run.length>1) lines.push(run); }
      if(!rings.length) continue;
      out.push({type:'Feature',properties:pr,geometry:{type:'Polygon',coordinates:rings}});
      for(const ln of lines) out.push({type:'Feature',properties:pr,geometry:{type:'LineString',coordinates:ln}}); } }
  return out;
}

function* rebuild(){
  const t0=performance.now(); LK.t=t0; LK.want=false;
  let fs; try{ fs=map.querySourceFeatures(LK.vec,{sourceLayer:'water'}); }catch(e){ return; }
  const by=new Map();
  for(const f of fs){ const T=f.tile||{z:f._z,x:f._x,y:f._y}; if(T.z==null) continue;
    const key=T.z+'/'+T.x+'/'+T.y; let a=by.get(key); if(!a) by.set(key,a={T,f:[]}); a.f.push(f); }
  const hasKid=new Set();                                         // a tile shown while its more detailed children load: drop it where they are in
  for(const {T} of by.values()) for(let z=T.z-1,x=T.x>>1,y=T.y>>1;z>=0;z--,x>>=1,y>>=1) hasKid.add(z+'/'+x+'/'+y);
  const keys=[...by.keys()].filter(k=>!hasKid.has(k)).sort(), ks=keys.join(' ');
  if(ks===LK.keys&&LK.on) return;
  for(const k of keys) if(!LK.cache.has(k)){ const {T,f}=by.get(k); LK.cache.set(k,safe('lake tile',()=>buildTile(T.z,T.x,T.y,f))||[]); yield; }
  for(const k of [...LK.cache.keys()]) if(!by.has(k)) LK.cache.delete(k);
  const feats=[]; for(const k of keys) for(const it of LK.cache.get(k)) feats.push(it);
  const src=map.getSource(SRC); if(src) src.setData({type:'FeatureCollection',features:feats});
  LK.keys=ks; LK.n=feats.length; LK.ms=performance.now()-t0;
  if(!LK.moved&&feats.length) safe('lakes move',moveLayers);
}

/* move every layer that drew the tiles' water onto the rounded copy: same id, paint, place */
function moveLayers(){
  const L=map.getStyle().layers, ids=L.map(l=>l.id);
  const take=L.map((l,i)=>[l,i]).filter(([l])=>l.source===LK.vec&&l['source-layer']==='water'&&(l.type==='fill'||l.type==='line'));
  for(let j=take.length-1;j>=0;j--){ const [l,i]=take[j], before=ids[i+1];
    const spec=Object.assign({},l,{source:SRC}); delete spec['source-layer'];
    const geom=l.type==='line'?'LineString':'Polygon';
    spec.filter=l.filter?['all',l.filter,['==',['geometry-type'],geom]]:['==',['geometry-type'],geom];
    if(spec.paint&&spec.paint['fill-outline-color']){ spec.paint=Object.assign({},spec.paint); delete spec.paint['fill-outline-color']; }
    safe('lakes '+l.id,()=>{ map.removeLayer(l.id); map.addLayer(spec,before&&map.getLayer(before)?before:undefined); }); }
  LK.moved=true; LK.src=SRC; if(typeof dirty!=='undefined') dirty=true;
  return take.length;
}

/* layers another module adds later (ice.js) call this to sit on the rounded copy too */
LK.layer=spec=>{ if(!LK.moved) return spec;
  const s=Object.assign({},spec,{source:SRC}); delete s['source-layer'];
  const geom=spec.type==='line'?'LineString':'Polygon';
  s.filter=spec.filter?['all',spec.filter,['==',['geometry-type'],geom]]:['==',['geometry-type'],geom];
  if(s.paint&&s.paint['fill-outline-color']){ s.paint=Object.assign({},s.paint); delete s.paint['fill-outline-color']; }
  return s; };

onReady(function roundedLakes(){
  if(!on) return;
  const w=map.getLayer('water'); if(!w||w.source==null) return;
  LK.vec=w.source;
  map.addSource(SRC,{type:'geojson',data:YD.EMPTY,maxzoom:18,tolerance:.1,buffer:32});
  LK.on=true; drain(rebuild());
  map.on('sourcedata',e=>{ if(e.sourceId===LK.vec&&e.tile) LK.want=true; });
});
onTick(300,function lakesTick(){ if(!LK.on) return; const now=performance.now();
  if((LK.want&&now-LK.t>900)||now-LK.t>3000) job('lakes',rebuild); });
})();
