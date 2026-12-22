/* Business names over nearby buildings (owner 2026-11-30: "can we display business names above buildings that are near?").
   The map tiles' points of interest (shops, restaurants, fuel, banks...) within ~150 m of you that stand inside a building
   footprint (so parks, bus stops and the like are left out) get a small sign with their name floating ~2 m over that
   building's roof, at the spot the business is mapped (a strip of shops: one sign per shop). Drawn in the car layer: other
   buildings hide them (the depth-only building blockers), they fade out with distance, up to 12 at once (6 on Low graphics).
   With 3D terrain they stand on the ground height there. ⚙️ View -> Business names (ydNames, on by default). */
(()=>{
'use strict';
const {safe,onReady,onTick}=YD;
const NM={on:true,list:[],at:null,t:0,group:null,cache:new Map()};
try{ NM.on=localStorage.getItem('ydNames')!=='0'; }catch(e){}
const RANGE=150, MAXN=()=>POWER?6:12;

function inP(p,x,y){ let c=false; for(let i=0,j=p.length-1;i<p.length;j=i++){ const a=p[i],b=p[j]; if(((a[1]>y)!==(b[1]>y))&&(x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])) c=!c; } return c; }
/* the sign: white bold name on a dark rounded panel, drawn once per name (kept: the same shops come back) */
function sprite(name){ let s=NM.cache.get(name); if(s) return s;
  const c=document.createElement('canvas'), x=c.getContext('2d'), F=44, pad=18;
  x.font='600 '+F+'px system-ui,-apple-system,Segoe UI,Roboto,sans-serif'; const w=Math.min(900,Math.ceil(x.measureText(name).width)+pad*2), h=F+pad*1.4;
  c.width=w; c.height=Math.ceil(h); x.font='600 '+F+'px system-ui,-apple-system,Segoe UI,Roboto,sans-serif';
  const r=14; x.fillStyle='rgba(18,22,28,.82)'; x.beginPath(); x.moveTo(r,0); x.arcTo(w,0,w,h,r); x.arcTo(w,h,0,h,r); x.arcTo(0,h,0,0,r); x.arcTo(0,0,w,0,r); x.fill();
  x.fillStyle='#fff'; x.textBaseline='middle'; x.textAlign='center'; x.fillText(name,w/2,h/2+1,w-pad*2);
  const t=new THREE.CanvasTexture(c); t.minFilter=THREE.LinearFilter;
  const m=new THREE.SpriteMaterial({map:t,transparent:true,depthWrite:false}); s=new THREE.Sprite(m); s.userData.ar=w/h; s.renderOrder=6;
  if(NM.cache.size>80){ for(const [k,v] of NM.cache){ if(!v.parent){ v.material.map.dispose(); v.material.dispose(); NM.cache.delete(k); } if(NM.cache.size<=60) break; } }
  NM.cache.set(name,s); return s; }

/* which businesses: the tiles' poi layer, near you, inside a building outline from the tiles themselves (any building, also one
   cut in two by a tile edge, which js/enh/buildings.js leaves plain: a Jewel-Osco in Yorkville got no sign that way) */
function pick(){ NM.at=[S.lng,S.lat]; NM.t=performance.now();
  const kx0=111320*Math.cos(S.lat*Math.PI/180), seen=new Set(), out=[], recs=[];
  let fs=[], bf=[]; try{ fs=map.querySourceFeatures(bSrc,{sourceLayer:'poi'}); bf=map.querySourceFeatures(bSrc,{sourceLayer:'building'}); }catch(e){ return; }
  for(const f of bf){ const g=f.geometry, pls=!g?[]:g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[], pr=f.properties||{};
    for(const pl of pls){ const r=pl[0]; if(!r||r.length<4) continue; let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; for(const q of r){ if(q[0]<x0)x0=q[0]; if(q[0]>x1)x1=q[0]; if(q[1]<y0)y0=q[1]; if(q[1]>y1)y1=q[1]; }
      if(Math.hypot(((x0+x1)/2-S.lng)*kx0,((y0+y1)/2-S.lat)*111320)>RANGE+150) continue;
      const A=(x1-x0)*kx0*(y1-y0)*111320; if(A<60) continue;           // sheds and kiosks
      recs.push({r,bb:[x0,y0,x1,y1],h:+(pr.render_height!=null?pr.render_height:pr.height!=null?pr.height:6)||6,key:(x0+x1).toFixed(5)+','+(y0+y1).toFixed(5)}); } }
  for(const f of fs){ const p=f.properties||{}, name=(p['name:latin']||p.name||'').trim(); if(!name||name.length>40) continue;
    const g=f.geometry; if(!g||g.type!=='Point') continue; const [lng,lat]=g.coordinates, d=Math.hypot((lng-S.lng)*kx0,(lat-S.lat)*111320); if(d>RANGE) continue;
    let rec=null; for(const r of recs){ const b=r.bb; if(lng<b[0]||lng>b[2]||lat<b[1]||lat>b[3]) continue; if(inP(r.r,lng,lat)){ rec=r; break; } }
    if(!rec) continue;
    const key=name+'@'+rec.key; if(seen.has(key)) continue; seen.add(key);
    out.push({name,lng,lat,h:rec.h||6,d}); }
  out.sort((a,b)=>a.d-b.d); out.length=Math.min(out.length,MAXN());
  for(const o of NM.list) if(NM.group) NM.group.remove(o.s);
  for(const o of out){ o.s=sprite(o.name); o.el=null; if(NM.group) NM.group.add(o.s); }
  NM.list=out; }

function setOn(v){ NM.on=!!v; try{ localStorage.setItem('ydNames',NM.on?'1':'0'); }catch(e){}
  const b=document.getElementById('namesBtn'); if(b) b.classList.toggle('on',NM.on);
  if(NM.group) NM.group.visible=NM.on; if(NM.on) NM.at=null; dirty=true; }

onReady(function names(){
  NM.group=new THREE.Group(); NM.group.visible=NM.on; scene.add(NM.group);
  const b=document.getElementById('namesBtn'); if(b){ b.classList.toggle('on',NM.on); b.addEventListener('click',e=>{ e.stopPropagation(); setOn(!NM.on); }); }
  // every frame: stand each sign over its roof, in the car layer's frame (scene units: pixels, the car at the origin)
  FRAME_HOOKS.push(function nameSigns(){
    const ice=!!(window.RINK&&RINK.playing&&RINK.playing());        /* the hockey camera looks down from where the arena's own sign hangs */
    if(!NM.on||!NM.list.length||flying()||ice){ if(NM.group.visible&&(!NM.on||flying()||ice)){ NM.group.visible=false; return true; } return false; }
    NM.group.visible=true;
    const m=mpp(S.lat,S.zoom), b=rad(S.camB), sb=Math.sin(b), cb=Math.cos(b), kx=111320*Math.cos(S.lat*Math.PI/180), e0=terrainOn?(map.transform.elevation||0):0;
    for(const o of NM.list){
      if(terrainOn&&o.el==null){ try{ const e=map.queryTerrainElevation([o.lng,o.lat]); if(e!=null) o.el=e+e0; }catch(_){} }   /* MapLibre answers relative to the camera's centre height: kept absolute */
      const dx=(o.lng-S.lng)*kx, dy=(o.lat-S.lat)*111320, f=dx*sb+dy*cb, r=dx*cb-dy*sb, d=Math.hypot(dx,dy), up=o.h+2.8+(terrainOn?(o.el||0)-e0:0);
      const H=Math.max(2.4,d*.035);                                // ~2.4 m tall up close, growing with distance so far ones stay readable
      o.s.position.set(r/m,up/m,-f/m); o.s.scale.set(H*o.s.userData.ar/m,H/m,1);
      o.s.material.opacity=Math.max(0,Math.min(1,(RANGE+20-d)/40)); }
    return false; });
});
onTick(1500,function nameTick(){ if(!NM.on||!styleReady||flying()) return;
  const moved=NM.at?meters(NM.at[1],NM.at[0],S.lat,S.lng):1e9; if(moved>25||performance.now()-NM.t>8000) safe('names',pick); });
window.NAMES={state:NM,set:setOn};
})();
