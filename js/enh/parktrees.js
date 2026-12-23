/* Right-of-way (parkway) trees (owner 2026-12-18: "add logic for logical placement of right of way trees").
   On residential streets in town a tree stands in the grass strip between the curb and the sidewalk, in front of houses:
   one kind of tree and one spacing per street (as a subdivision plants them), about 8 streets in 10 have them. None near
   a corner (the other street's edge), across a driveway (the pads in front of the garage doors and the mapped service
   ways), or beside a street light, hydrant or mailbox. Seeded from the street, so a tree is always in the same place.
   js/enh/roadside.js hands over the candidate spots (PARKWAY.offer) each time it rebuilds; this module drops the ones in
   driveways and draws the rest. With the leaves down the branches are drawn one by one (not the pale crown the park trees
   use), so strings of lights can be wound round them (js/enh/holiday.js reads PARKWAY.trees). It also draws the small
   front-yard evergreens that holiday.js asks for. */
(()=>{
'use strict';
const {safe,onReady,onTick}=YD;
const P={cand:[],trees:[],pts:[],shrubs:[],extra:[],extraShrubs:[],ver:0,dirty:true,roofT:0,season:''};
const nk=s=>{ let h=2166136261; for(const ch of String(s)) h=Math.imul(h^ch.charCodeAt(0),16777619); return h>>>0; };
const rnd=(a,b)=>hash(a|0,b|0);                                   // game.js hash(): 0..1

/* the skeleton of one bare tree: a trunk, a leader and six limbs, each a polyline [east, north, up] in metres, with widths */
function skeleton(seed){
  const H=5.4+rnd(seed,1)*1.6, fork=2.1+rnd(seed,2)*.5, limbs=[];
  limbs.push({w:.34,p:[[0,0,0],[0,0,fork]]});
  limbs.push({w:.2,p:[[0,0,fork],[(rnd(seed,3)-.5)*.3,(rnd(seed,4)-.5)*.3,(fork+H)/2],[(rnd(seed,5)-.5)*.4,(rnd(seed,6)-.5)*.4,H]]});
  const a0=rnd(seed,7)*6.28;
  for(let i=0;i<6;i++){ const a=a0+i*2.39996, z=fork-.15+i*(H-fork-1.1)/6, l=(1.25+rnd(seed,10+i)*.9)*(1-i*.07), up=.8+rnd(seed,20+i)*.9;
    const c=Math.cos(a), s=Math.sin(a);
    limbs.push({w:.13,p:[[0,0,z],[c*l*.55,s*l*.55,z+up*.4],[c*l,s*l,z+up]]}); }
  return {H,fork,limbs};
}
const sq=(lng,lat,kx,x,y,w)=>{ const h=w/2, r=[[x-h,y-h],[x+h,y-h],[x+h,y+h],[x-h,y+h],[x-h,y-h]].map(q=>[lng+q[0]/kx,lat+q[1]/111320]); return {type:'Polygon',coordinates:[r]}; };
function bareFeats(t,near,out){
  const kx=111320*Math.cos(t.lat*Math.PI/180), c=t.bark;
  for(let n=0;n<t.sk.limbs.length;n++){ const L=t.sk.limbs[n]; if(!near&&n>4) break;
    for(let i=1;i<L.p.length;i++){ const a=L.p[i-1], b=L.p[i], w=L.w*(1-(i-1)*.3), steps=a[0]===b[0]&&a[1]===b[1]?1:near?4:2;
      /* short pieces laid along the branch, each a little longer than its share so they join up */
      const dx=b[0]-a[0], dy=b[1]-a[1], l=Math.hypot(dx,dy), ux=l?dx/l:1, uy=l?dy/l:0, half=(l/steps+w)/2, hw=w/2;
      for(let k=0;k<steps;k++){ const u=(k+.5)/steps, z0=a[2]+(b[2]-a[2])*k/steps, z1=a[2]+(b[2]-a[2])*(k+1)/steps, x=a[0]+dx*u, y=a[1]+dy*u;
        const ring=[[-half,-hw],[half,-hw],[half,hw],[-half,hw],[-half,-hw]].map(([p,q])=>[t.lng+(x+ux*p-uy*q)/kx,t.lat+(y+uy*p+ux*q)/111320]);
        out.push({type:'Feature',properties:{k:'trunk',b:+z0.toFixed(2),h:+(z1+.04).toFixed(2),c},geometry:{type:'Polygon',coordinates:[ring]}}); } } }
}
/* a small evergreen: a stub of trunk and stacked tiers narrowing to the top */
function shrubFeats(s,out){
  const kx=111320*Math.cos(s.lat*Math.PI/180), pat=typeof leafPat==='function'?leafPat(LEAF.pine[1]):undefined;
  out.push({type:'Feature',properties:{k:'trunk',b:0,h:.3,c:'#4a3626'},geometry:sq(s.lng,s.lat,kx,0,0,.18)});
  const N=5; for(let i=0;i<N;i++){ const r=s.r*(1-i/N*.85), ring=[]; for(let k=0;k<=8;k++){ const a=(k%8)/8*6.283; ring.push([s.lng+Math.cos(a)*r/kx,s.lat+Math.sin(a)*r/111320]); }
    out.push({type:'Feature',properties:{k:'crown',b:+(.25+(s.h-.25)*i/N).toFixed(2),h:+(.25+(s.h-.25)*(i+1)/N+.01).toFixed(2),c:LEAF.pine[Math.min(3,i)],p:pat},geometry:{type:'Polygon',coordinates:[ring]}}); }
}

/* the driveways: everything straight out from a garage door, as far as the street */
function pads(){
  const out=[], recs=window.ROOFS&&ROOFS.st0?ROOFS.st0():[];
  for(const b of recs) for(const g of b.garages||[]){ const mx=(g.x0+g.x1)/2, my=(g.y0+g.y1)/2, w=Math.hypot(g.x1-g.x0,g.y1-g.y0);
    out.push({lng:b.cx+mx/b.kx,lat:b.cy+my/b.ky,nx:g.nx,ny:g.ny,half:w/2+1.3}); }
  return out;
}
function inPad(c,list){
  for(const d of list){ const x=(c.lng-d.lng)*MLNG, y=(c.lat-d.lat)*MLAT, along=x*d.nx+y*d.ny; if(along<0||along>40) continue;
    if(Math.abs(x*d.ny-y*d.nx)<d.half) return true; }
  return false;
}
function draw(){
  const src=map.getSource('parktrees'); if(!src) return;
  const NEW=window.TREES&&TREES.ok?[]:null, PD=pads(), trees=[], out=[], pts=[], obs=window.ROADSIDE?ROADSIDE.state.obs||[]:[], season=treeSeason();
  for(const c of P.cand){
    if(inPad(c,PD)) continue;
    const x=c.lng*MLNG, y=c.lat*MLAT; if(obs.some(o=>o[2]!==.28&&Math.hypot(o[0]-x,o[1]-y)<2.3)) continue;
    const d=Math.hypot((c.lng-S.lng)*MLNG,(c.lat-S.lat)*MLAT), near=d<TREE_NEAR()*1.3;
    const t={lng:c.lng,lat:c.lat,seed:c.seed,street:c.street,kind:c.kind,H:6.6+rnd(c.seed,1)*2.2}; if(NEW){ t.sk=TREES.skeleton(t); NEW.push(t); trees.push(t); pts.push(x,y); continue; }
    t.sk=skeleton(c.seed); t.bark=(c.kind==='birch'?'#cfc9bb':c.kind==='oak'?'#4d3f33':'#5b4636');
    trees.push(t); pts.push(x,y);
    if(season==='bare') bareFeats(t,near,out); else treeFeats(c.lng,c.lat,(c.seed%1000)/1000,.72,near,out,c.kind);
  }
  for(const e of P.extra){ if(NEW){ const t=Object.assign({},e,{H:5.8+rnd(e.seed,1)*1.6}); t.sk=TREES.skeleton(t); NEW.push(t); trees.push(t); pts.push(t.lng*MLNG,t.lat*MLAT); continue; }
    const t=Object.assign({},e,{sk:skeleton(e.seed),bark:'#5b4636'}), near=Math.hypot((t.lng-S.lng)*MLNG,(t.lat-S.lat)*MLAT)<TREE_NEAR()*1.3;
    trees.push(t); pts.push(t.lng*MLNG,t.lat*MLAT);
    if(season==='bare') bareFeats(t,near,out); else treeFeats(t.lng,t.lat,(t.seed%1000)/1000,.55,near,out,t.kind); }
  for(const s of P.shrubs.concat(P.extraShrubs)) if(NEW) NEW.push({lng:s.lng,lat:s.lat,seed:nk(s.lng.toFixed(6)+','+s.lat.toFixed(6)),kind:'ever',h:s.h,r:s.r}); else shrubFeats(s,out);
  if(NEW) TREES.set('street',NEW);
  P.trees=trees; P.pts=pts; P.season=season; P.ver++; P.dirty=false;
  if(window.ROADSIDE) ROADSIDE.state.obs=obs.filter(o=>o[2]!==.28).concat(trees.map(t=>[t.lng*MLNG,t.lat*MLAT,.28]));   /* for the parking sensors (.28 marks a tree) */
  src.setData({type:'FeatureCollection',features:out});
}

/* js/enh/roadside.js: the spots where a tree could stand, along residential streets in front of houses.
   spots: [{lng,lat,road}] with road the piece of street it stands beside */
function offer(spots){
  const names=(typeof roadGeo==='object'&&roadGeo.names)||[], kx=111320*Math.cos(roadGeo.lat*Math.PI/180), seen=new Set(), out=[];
  for(const q of spots){ const x=(q.lng-roadGeo.lng)*kx, y=(q.lat-roadGeo.lat)*111320; let best='', bd=25;
    for(const s of names){ const dx=s[2]-s[0], dy=s[3]-s[1], L2=dx*dx+dy*dy||1, t=Math.max(0,Math.min(1,((x-s[0])*dx+(y-s[1])*dy)/L2)), d=Math.hypot(s[0]+t*dx-x,s[1]+t*dy-y); if(d<bd){ bd=d; best=s[4]; } }
    const street=best||'?', k=nk(street); if(rnd(k,5)>.8) continue;                       /* a street without them */
    const key=Math.round(q.lng*MLNG/4)+','+Math.round(q.lat*MLAT/4); if(seen.has(key)) continue; seen.add(key);
    const kr=rnd(k,9), seed=nk(q.lng.toFixed(5)+','+q.lat.toFixed(5));
    out.push({lng:q.lng,lat:q.lat,street,seed,kind:kr<.5?'maple':kr<.72?'oak':kr<.86?'birch':'maple'}); }
  P.cand=out; P.dirty=true;
}
function setShrubs(list){ const k=list.map(s=>s.lng.toFixed(6)+s.lat.toFixed(6)).join(); if(k===P.shKey) return; P.shKey=k; P.shrubs=list; P.dirty=true; }

onReady(function parktrees(){
  try{
    if(typeof addLeafImages==='function') addLeafImages();
    map.addSource('parktrees',{type:'geojson',data:{type:'FeatureCollection',features:[]},maxzoom:19,tolerance:0});
    const top=map.getLayer('poi-pin')?'poi-pin':undefined;
    map.addLayer({id:'pk-trunk',type:'fill-extrusion',source:'parktrees',filter:['==',['get','k'],'trunk'],minzoom:15,
      paint:{'fill-extrusion-color':['get','c'],'fill-extrusion-height':['get','h'],'fill-extrusion-base':['get','b'],'fill-extrusion-vertical-gradient':false}},top);
    map.addLayer({id:'pk-crown',type:'fill-extrusion',source:'parktrees',filter:['==',['get','k'],'crown'],minzoom:15,
      paint:{'fill-extrusion-color':['get','c'],'fill-extrusion-pattern':['coalesce',['get','p'],'lf-386529'],'fill-extrusion-height':['get','h'],'fill-extrusion-base':['get','b']}},top);
  }catch(e){ console.warn('parktrees layers',e); }
});
onTick(900,function parkTick(){
  if(!map.getSource('parktrees')||flying()) return;
  const rt=window.ROOFS?ROOFS.state.setT||0:0;
  if(rt!==P.roofT){ P.roofT=rt; P.dirty=true; }                   /* new garages known: look at the driveways again */
  if(P.season!==treeSeason()) P.dirty=true;
  if(P.dirty) safe('parkway trees',draw);
});
function setExtra(trees,shrubs){ P.extra=trees; P.extraShrubs=shrubs; P.dirty=true; }
SCALE.on(r=>{ for(let i=0;i<P.pts.length;i+=2) P.pts[i]*=r; });
window.PARKWAY={offer,setShrubs,setExtra,state:P,get trees(){ return P.trees; },get pts(){ return P.pts; },get ver(){ return P.ver; }};
})();
