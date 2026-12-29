/* Street signs, stop signs, traffic lights, rail crossings and speed limits. */
(()=>{
'use strict';
const {ENH,EMPTY,PXM,UNDER,mz,mzE,safe,addUnder,srcName,img,addImg,onReady,onTick,psd,polyDist,segX,abbr,post,octa,rrect,ISZ,BILL}=YD;

/* ---------- 2. STREET SIGNS, STOP SIGNS, TRAFFIC LIGHTS, RAIL CROSSINGS, SPEED LIMITS ---------- */
// OpenStreetMap data via Overpass (same servers as the water towers), refreshed as you drive
const SG={dirty:false};                                     // 3D street-name signs (see the end of this file)
const OX={at:null,busy:false,failT:0,stops:[],sigs:[],xings:[],speeds:[]};
const EST={motorway:65,trunk:55,primary:45,secondary:40,tertiary:35,minor:30,service:15,track:10};   // Illinois-style defaults when a road has no posted limit in OSM
function parseMph(v){ const m=/(\d+(?:\.\d+)?)\s*(mph|km\/h|kmh|kph)?/i.exec(String(v||'')); if(!m) return null;
  const n=+m[1]; if(!n) return null; return /mph/i.test(m[2]||'')?Math.round(n):Math.round(n*.621371/5)*5; }   // OSM default unit is km/h
/* Two small questions instead of one big one (jjcodesnow 2026-12-28: no traffic lights at all on his PC): the stop signs, signals and crossings are a few
   dozen points and arrive fast; the speed-limit ways are the heavy part and can time out without taking the signals with them. The points are kept
   per area in localStorage (`ydSig:`, as lng/lat so the east-west scale never matters) and show at once on the next visit. */
const sigKey=(cx,cy)=>'ydSig:'+cx.toFixed(2)+','+cy.toFixed(2);
function takeNodes(els,cx,cy,keep){
  const stops=[],sigs=[],xings=[], seen=new Set(), raw=[];
  for(const el of els||[]){ const t=el.tags||{}; if(el.type!=='node'||el.lat==null) continue;
    const k=t.highway==='stop'?'s':t.highway==='traffic_signals'?'g':t.railway==='level_crossing'?'x':''; if(!k) continue;
    const key=k+el.id; if(seen.has(key)) continue; seen.add(key); raw.push([k,el.id,el.lon,el.lat]);
    (k==='s'?stops:k==='g'?sigs:xings).push({id:el.id,x:el.lon*MLNG,y:el.lat*MLAT}); }
  Object.assign(OX,{stops,sigs,xings,at:[cx,cy]}); ENH.signsDirty=true;   /* at: set now, so the signals show before the speed limits arrive */
  if(keep) try{ localStorage.setItem(sigKey(cx,cy),JSON.stringify(raw)); }catch(e){} }
async function loadExtras(){
  if(OX.busy) return; OX.busy=true;
  const cx=S.lng, cy=S.lat, dy=.02, dx=.027;                     // ~4.4 km square around the car
  const bb=`(${(cy-dy).toFixed(4)},${(cx-dx).toFixed(4)},${(cy+dy).toFixed(4)},${(cx+dx).toFixed(4)})`;
  const qn=`[out:json][timeout:25];(node["highway"~"^(stop|traffic_signals)$"]${bb};node["railway"="level_crossing"]${bb};);out qt;`;
  const qw=`[out:json][timeout:25];way["highway"]["maxspeed"]${bb};out geom qt;`;
  let jn=null, jw=null;
  try{
    if(!OX.sigs.length&&!OX.stops.length){ try{ const c=JSON.parse(localStorage.getItem(sigKey(cx,cy))||'null'); if(c&&c.length) takeNodes(c.map(r=>({type:'node',id:r[1],lon:r[2],lat:r[3],tags:r[0]==='s'?{highway:'stop'}:r[0]==='g'?{highway:'traffic_signals'}:{railway:'level_crossing'}})),cx,cy,false); }catch(e){} }
    try{ jn=await ovFetch(qn,true); }catch(e){ jn=null; }              // game.js: three mirrors, 40 s each
    if(jn) takeNodes(jn.elements,cx,cy,true);
    /* say what came back, once per load: when the lights are missing this shows whether the map server did not answer or has none here (jjcodesnow 2026-12-29: "still don't see it") */
    if(typeof toast==='function') toast(jn?'Map data: '+OX.sigs.length+' traffic lights, '+OX.stops.length+' stop signs nearby':'Map server did not answer: traffic lights missing, trying again soon',5000);
    try{ jw=await ovFetch(qw); }catch(e){ jw=null; }
    const speeds=[];
    for(const el of (jw&&jw.elements)||[]){ const t=el.tags||{}; if(el.type!=='way'||!el.geometry) continue; const mph=parseMph(t.maxspeed); if(!mph) continue;
      const pts=el.geometry.filter(Boolean).map(g=>[g.lon*MLNG,g.lat*MLAT]); if(pts.length<2) continue;
      speeds.push({mph,name:t.name||'',pts,bb:bboxOf(pts)}); }
    if(jw) OX.speeds=speeds;
    OX.at=[cx,cy]; OX.failT=(jn&&jw)?0:Date.now(); ENH.signsDirty=true;
  }catch(e){ console.warn('osm extras',e); OX.failT=Date.now(); OX.at=[cx,cy]; }
  finally{ OX.busy=false; }
}
/* stored in metres: keep them where they are when the east-west scale changes (js/scale.js) */
SCALE.on(r=>{ for(const L of [OX.stops,OX.sigs,OX.xings,blades,PTS]) for(const o of L) o.x*=r;
  for(const w of OX.speeds){ for(const p of w.pts) p[0]*=r; w.bb[0]*=r; w.bb[2]*=r; }
  if(YD.cancel('street names')) ENH.bladesStale=true; YD.cancel('street signs'); ENH.signsDirty=true; ENH.prevXY=null; SG.dirty=CS.dirty=true; CS.at=null; });
onTick(2000,function extrasTick(){
  if(OX.busy) return;
  const moved=OX.at?meters(OX.at[1],OX.at[0],S.lat,S.lng):1e9;
  if(moved>1300 || (OX.failT && Date.now()-OX.failT>90000)) loadExtras();
});

// street-name blades at intersections, found from where differently named roads cross in the map's own data
let blades=[], bladeAt=null;
function* computeBlades(){
  const at0=[S.lng,S.lat]; let n=0;
  const cx=S.lng*MLNG, cy=S.lat*MLAT, R=420, segs=[];
  let feats=[]; try{ feats=map.querySourceFeatures(srcName(),{sourceLayer:'transportation_name'}); }catch(e){}
  yield; for(const f of feats){ if(++n%80===0) yield; const p=f.properties||{}, nm=p.name||p['name:latin']||p.ref; if(!nm) continue;
    if(/^(path|track|service|footway|cycleway|pedestrian|bridleway|steps|rail|transit)$/.test(p.class||'')) continue;
    const g=f.geometry, lines=!g?[]:g.type==='LineString'?[g.coordinates]:g.type==='MultiLineString'?g.coordinates:[];
    for(const ln of lines) for(let i=1;i<ln.length;i++){
      const ax=ln[i-1][0]*MLNG, ay=ln[i-1][1]*MLAT, bx=ln[i][0]*MLNG, by=ln[i][1]*MLAT;
      if(Math.max(ax,bx)<cx-R||Math.min(ax,bx)>cx+R||Math.max(ay,by)<cy-R||Math.min(ay,by)>cy+R) continue;
      segs.push([ax,ay,bx,by,nm,(typeof ROAD_HALF!=='undefined'&&ROAD_HALF[p.class])||5.5]); }
    if(segs.length>8000) break; }
  const C=50, grid=new Map();
  segs.forEach((s,k)=>{ for(let i=Math.floor(Math.min(s[0],s[2])/C);i<=Math.floor(Math.max(s[0],s[2])/C);i++)
    for(let j=Math.floor(Math.min(s[1],s[3])/C);j<=Math.floor(Math.max(s[1],s[3])/C);j++){ const kk=i+','+j; let a=grid.get(kk); if(!a) grid.set(kk,a=[]); a.push(k); } });
  const out=[]; yield;
  for(const list of grid.values()){ if(++n%40===0) yield; for(let a=0;a<list.length;a++) for(let b=a+1;b<list.length;b++){
    const s=segs[list[a]], t=segs[list[b]]; if(s[4]===t[4]) continue;
    const p=segX(s,t); if(!p) continue;
    if(++n%4===0) yield;
    const names=[s[4],t[4]].sort(), key=names.join('|');
    if(out.some(o=>o.key===key&&Math.hypot(o.x-p[0],o.y-p[1])<40)) continue;
    // stand the post on a corner, just behind the curb of both streets: a point that is (road half-width + 2.5 m)
    // from each centre line. The corner is picked from the intersection's position, so it stays put between visits.
    const ux=s[2]-s[0], uy=s[3]-s[1], ul=Math.hypot(ux,uy)||1, vx=t[2]-t[0], vy=t[3]-t[1], vl=Math.hypot(vx,vy)||1;
    const sin=Math.abs((ux*vy-uy*vx)/(ul*vl))||1, q=Math.floor(hash(Math.round(p[0]),Math.round(p[1]))*4);
    const da=(t[5]+2.5)/sin*(q&1?1:-1), db=(s[5]+2.5)/sin*(q&2?1:-1);   // (not a/b: those are the loop counters)
    let bx0=p[0]+ux/ul*da+vx/vl*db, by0=p[1]+uy/ul*da+vy/vl*db; try{ const c=placeClear(bx0/MLNG,by0/MLAT,1.2,1.5); if(!c) continue; bx0=c[0]*MLNG; by0=c[1]*MLAT; }catch(e){}   // a third road or a wide one: still behind the curb, and never in or against a building (no clear spot: no sign)
    out.push({key,x:bx0,y:by0,names,
      st:[{name:s[4],hd:Math.atan2(ux,uy),w:s[5]},{name:t[4],hd:Math.atan2(vx,vy),w:t[5]}]}); } }
  out.sort((a,b)=>Math.hypot(a.x-cx,a.y-cy)-Math.hypot(b.x-cx,b.y-cy));
  blades=out.slice(0,50); bladeAt=at0; ENH.signsDirty=true; SG.dirty=true;
}
/* Stop points away from any street are in parking lots, where the map has one at nearly every aisle end (owner 2026-12-24: "an excessive amount of
   stop signs"): where a lot meets a street each keeps its sign, 12 m apart at least; further in, one per 60 m. Which ones stay does not
   depend on where you are. streets = the traffic roads (they hold no lot lanes); without them everything counts as a lot */
function thin(list,streets){ const cell=new Map(), C=30, seg=streets||[]; for(const s of seg){ const n=Math.ceil(s.len/15); for(let i=0;i<=n;i++){ const x=s.a.x+(s.b.x-s.a.x)*i/n, y=s.a.y+(s.b.y-s.a.y)*i/n, k=Math.floor(x/C)+','+Math.floor(y/C); if(!cell.has(k)) cell.set(k,[]); cell.get(k).push(x,y); } }
  const street=o=>{ const a=Math.floor(o.x/C), b=Math.floor(o.y/C); for(let i=-1;i<2;i++) for(let j=-1;j<2;j++){ const q=cell.get((a+i)+','+(b+j)); if(q) for(let k=0;k<q.length;k+=2) if(Math.hypot(q[k]-o.x,q[k+1]-o.y)<25) return true; } return false; };
  const all=list.map(o=>({o,st:street(o)})).sort((a,b)=>b.st-a.st||a.o.id-b.o.id), keep=[]; for(const c of all) if(!keep.some(k=>Math.hypot(k.o.x-c.o.x,k.o.y-c.o.y)<(c.st?12:60))) keep.push(c); return keep.map(k=>k.o); }
// drop signs a few metres off to a corner so they stand beside the road, not in it
function* buildSigns(){
  const src=map.getSource('enh-signs'); if(!src) return; ENH.signsDirty=false; const at0=[S.lng,S.lat], P2=[]; let n=0;
  const cx=S.lng*MLNG, cy=S.lat*MLAT, R=450, F=[], near=o=>Math.hypot(o.x-cx,o.y-cy)<R;
  // every post is then moved out of the road bands to just behind the curb (game.js offRoad): the map's stop / signal
  // points sit on the road's centre line, and a fixed few metres can still be in the lane on a wide or angled street
  const pt=(x,y,props,face)=>{ let c=[x/MLNG,y/MLAT], ang=null; try{ const c0=c; c=null; for(const [dx,dy] of [[0,0],[5,0],[-5,0],[0,5],[0,-5]]){ c=placeClear(c0[0]+dx/MLNG,c0[1]+dy/MLAT,1.1,1.5); if(c) break; } if(!c) return; const r=roadNear(c[0],c[1]); if(r&&r.seg){ const q=r.seg; ang=Math.atan2(q[2]-q[0],q[3]-q[1]); } }catch(e){}
    F.push({type:'Feature',properties:props,geometry:{type:'Point',coordinates:c}}); P2.push({k:props.k,ph:props.ph||0,x:c[0]*MLNG,y:c[1]*MLAT,ang,fx:face?face[0]:null,fy:face?face[1]:null}); };   // ang: the road it stands by (for the cockpit's 3D signs)
  /* stop signs and signals come per approach from the road graph (js/enh/traffic.js markControls): on the driver's right of that
     approach, short of the junction, facing the oncoming driver. Only mapped points that match no junction, or everything while
     the traffic graph isn't built (traffic off), keep the old fixed-offset placement. */
  const lots=list=>thin(list,window.TRAFFIC&&TRAFFIC.state?TRAFFIC.state.segs:null);
  const TS=window.TRAFFIC&&TRAFFIC.state, CT=TS&&TS.controls&&TS.oxAt===OX.at?TS:null;
  if(CT){ for(const c of CT.controls) if(near(c)){ if(++n%4===0) yield; pt(c.x,c.y,c.k==='stop'?{k:'stop'}:{k:'sig',ph:c.ph},[c.fx,c.fy]); }
    for(const o of lots(CT.unmatched.stops)) if(near(o)) pt(o.x+3,o.y-3,{k:'stop'});
    for(const o of CT.unmatched.sigs) if(near(o)) pt(o.x-6,o.y-6,{k:'sig',ph:hash(Math.round(o.x/60),Math.round(o.y/60))<.5?0:1}); }
  else{
    for(const o of lots(OX.stops)) if(near(o)) pt(o.x+3,o.y-3,{k:'stop'});
    for(const o of OX.sigs) if(near(o)) pt(o.x-6,o.y-6,{k:'sig',ph:hash(Math.round(o.x/60),Math.round(o.y/60))<.5?0:1}); }
  yield; for(const o of OX.xings) if(near(o)) pt(o.x+4,o.y+4,{k:'xing'});
  src.setData({type:'FeatureCollection',features:F}); PTS.length=0; for(const q of P2) PTS.push(q); CS.dirty=true; ENH.signsAt=at0;
}
function signImages(){
  addImg('sg-stop',img(64,128,(x,w,h)=>{ post(x,w,h,40); octa(x,32,27,26); x.fillStyle='#fff'; x.fill(); octa(x,32,27,22.5); x.fillStyle='#c8102e'; x.fill();
    x.fillStyle='#fff'; x.font='bold 14px sans-serif'; x.textAlign='center'; x.textBaseline='middle'; x.fillText('STOP',32,28); }));
  for(const on of ['r','y','g']) addImg('sg-sig-'+on,img(48,160,(x,w,h)=>{ post(x,w,h,70);
    rrect(x,11,3,26,70,6); x.fillStyle='#facc15'; x.fill(); rrect(x,14,6,20,64,5); x.fillStyle='#1f2937'; x.fill();
    [['r',17,'#ef4444'],['y',38,'#fbbf24'],['g',59,'#22c55e']].forEach(([k,y,c])=>{ x.beginPath(); x.arc(24,y,8,0,7);
      if(k===on){ x.shadowColor=c; x.shadowBlur=12; x.fillStyle=c; } else { x.shadowBlur=0; x.fillStyle='#3b4452'; } x.fill(); x.shadowBlur=0; }); }));
  addImg('sg-xing',img(96,128,(x,w,h)=>{ post(x,w,h,48);
    for(const [a,t] of [[.6,'RAILROAD'],[-.6,'CROSSING']]){ x.save(); x.translate(48,32); x.rotate(a); x.fillStyle='#111'; x.fillRect(-45,-9,90,18);
      x.fillStyle='#fff'; x.fillRect(-43,-7,86,14); x.fillStyle='#111'; x.font='bold 10px sans-serif'; x.textAlign='center'; x.textBaseline='middle'; x.fillText(t,0,1); x.restore(); } }));
  addImg('sg-post',img(12,128,(x,w,h)=>post(x,w,h,0)));
  addImg('sg-bpost',img(16,96,(x,w,h)=>{ post(x,w,h,8); x.fillStyle='#6b737d'; x.fillRect(w/2-4,4,8,6); }));   // post + bracket cap
}
const sigImg=(a,b)=>['match',['get','k'],'stop','sg-stop','xing','sg-xing','post','sg-post','bpost','sg-bpost',['match',['get','ph'],0,'sg-sig-'+a,'sg-sig-'+b]];
onReady(function signLayers(){
  signImages();
  map.addSource('enh-signs',{type:'geojson',data:EMPTY});
  map.addLayer({id:'sg-icons',type:'symbol',source:'enh-signs',minzoom:15,filter:['in',['get','k'],['literal',['stop','sig','xing','post','bpost']]],
    layout:Object.assign({'icon-image':sigImg('g','r'),'icon-size':ISZ},BILL)});
  // new map tiles may reveal more intersections
  map.on('sourcedata',e=>{ if(e.sourceId===srcName()&&e.tile){ clearTimeout(ENH.bT); ENH.bT=setTimeout(()=>{ ENH.bladesStale=true; },800); } });
});
onTick(1000,function signsTick(){
  if(!map.getSource('enh-signs')||YD.jobs.has('street signs')||YD.jobs.has('street names')) return;
  const bMoved=bladeAt?meters(bladeAt[1],bladeAt[0],S.lat,S.lng):1e9, bAge=Date.now()-(ENH.bladeT||0);
  if(bMoved>(POWER?250:120) || (ENH.bladesStale && bAge>(POWER?20000:6000) && (bMoved>30||!blades.length))){ ENH.bladesStale=false; ENH.bladeT=Date.now(); YD.job('street names',computeBlades); return; }
  if(ENH.signsDirty || !ENH.signsAt || meters(ENH.signsAt[1],ENH.signsAt[0],S.lat,S.lng)>(POWER?250:150)) YD.job('street signs',buildSigns);
});
// traffic lights cycle: 12 s green, 3 s yellow, 15 s red; opposite phase for the cross street
onTick(500,function signalTick(){
  if(!map.getLayer('sg-icons')||!OX.sigs.length) return;
  const t=(Date.now()/1000)%30, a=t<12?'g':t<15?'y':'r', b=t<15?'r':t<27?'g':'y';
  if(a+b===ENH.sigKey) return; ENH.sigKey=a+b; map.setLayoutProperty('sg-icons','icon-image',sigImg(a,b));
});
// rail crossings: a bump as you cross (checked along the path travelled, so it can't be skipped at speed) and a heads-up
onTick(100,function xingTick(){
  const x=S.lng*MLNG, y=S.lat*MLAT, p=ENH.prevXY||[x,y]; ENH.prevXY=[x,y];
  if(!OX.xings.length||flying()||mode==='boat'||mode==='walk') return;
  const sp=Math.abs(S.v), now=Date.now(), hx=Math.sin(rad(S.hdg)), hy=Math.cos(rad(S.hdg));
  for(const o of OX.xings){
    const dx=o.x-x, dy=o.y-y, d=Math.hypot(dx,dy);
    if(d>400){ o.warned=false; continue; }
    if(sp>2 && now-(o.bump||0)>4000 && psd(o.x,o.y,p[0],p[1],x,y)[0]<7){
      o.bump=now; if(window.BUMPS&&REAL) BUMPS.rails(Math.max(0,Math.min(7,(dx*hx+dy*hy)*(S.v<0?-1:1)))); else { S.pitch-=Math.min(.12,.03+sp*.004); shake=Math.max(shake,.25+Math.min(.4,sp*.01)); } dirty=true; }
    if(!o.warned && d<220 && d>15 && sp>3 && (dx*hx+dy*hy)/d>.85){ o.warned=true; toast('⚠ Railroad crossing ahead',2200); }
  }
});
// speed limit for the road under the car (posted limit from OSM, else a default for that kind of road)
const limEl=document.getElementById('lim'), limNum=limEl&&limEl.querySelector('b');
function roadClassHere(){ try{ const p=map.project([S.lng,S.lat]); const f=(QGEO()?[]:hitRoad(p.x,p.y,6)||[]).find(f=>f.properties&&EST[f.properties.class]); if(f) return f.properties.class;
  const g=typeof roadGeo==='object'&&roadGeo.hit; return g&&EST[g.cls]?g.cls:null; }catch(e){ return null; } }   // off screen (cockpit view): the road line under the car
onTick(400,function speedTick(){
  if(!limEl) return;
  let lim=null, est=false;
  if(mode==='car'&&onRoad){
    const x=S.lng*MLNG, y=S.lat*MLAT; let best=18, bw=null;
    for(const w of OX.speeds){ if(x<w.bb[0]-25||x>w.bb[2]+25||y<w.bb[1]-25||y>w.bb[3]+25) continue;
      let d=polyDist(w.pts,x,y); if(roadName&&w.name===roadName) d-=6; if(d<best){ best=d; bw=w; } }
    if(bw) lim=bw.mph; else { const c=roadClassHere(); if(c){ lim=EST[c]; est=true; } } }
  YD.limit=lim;                                                   // autopilot drives to this
  limEl.classList.toggle('on',lim!=null); limEl.classList.toggle('est',est);
  if(lim!=null&&limNum.textContent!==String(lim)) limNum.textContent=lim;
  limEl.title=est?'Typical limit for this road (not posted in map data)':'Posted speed limit';
  mphEl.classList.toggle('fast',lim!=null&&Math.abs(S.v)*2.237>lim+5);
});
/* ---------- 3D street-name signs (owner's request 2026-10-01: "like real street signs work") ----------
   A real post with two crossed blades on top, drawn in the car layer like the traffic cars. Each blade runs parallel
   to the street it names, with the name on both faces — so as you drive toward an intersection the cross street's
   blade faces you, and the blade for the road you're on runs along your road, pointing at the cross street. The wider
   road's blade is on top. Blades are about 10x a real blade (posts ~2x) and grow with Car size — at real size a name is
   only a few pixels from the chase camera. One picture per street name, shared by every sign for that street. Hidden while gliding and when a
   building stands between the sign and the camera (same check as traffic). Flat ground, like the traffic cars. */
const BH=2.4, BT=.18, GAP=.16, TOPC=6.8;                          // blade height / thickness / gap, upper blade centre (m, before Car size)
const SUFFIX=/^(St|Ave|Rd|Dr|Ln|Ct|Blvd|Pkwy|Pl|Cir|Hwy|Trl|Ter|Way|Rte|Loop|Pass|Xing|Sq)$/;
const FONT=w=>`${w} "Avenir Next Condensed","Roboto Condensed","Arial Narrow","Helvetica Neue",Arial,sans-serif`;
const TEX=new Map();                                               // street name -> {mat, aspect, n (signs using it)}
let G3=null, GREEN=null, POSTM=null, BOX=null, CYL=null, signs3=new Map(), occT=0, dimK=-1;
function nameTex(name){
  let t=TEX.get(name); if(t){ t.n++; return t; }
  const w=abbr(name).split(' '), suf=w.length>1&&SUFFIX.test(w[w.length-1])?w.pop():'', main=w.join(' ');
  const H=96, c=document.createElement('canvas'), x=c.getContext('2d');
  const meas=()=>{ x.font=FONT('700 66px'); let m=x.measureText(main).width; if(suf){ x.font=FONT('700 44px'); m+=14+x.measureText(suf).width; } return m; };
  const tw=meas(), W=Math.min(500,Math.max(240,Math.ceil(tw+56)));   // long names are squeezed, not longer
  c.width=W; c.height=H;
  x.fillStyle='#0b6b38'; x.fillRect(0,0,W,H);
  x.strokeStyle='#fff'; x.lineWidth=5; rrect(x,6,6,W-12,H-12,9); x.stroke();
  const sc=Math.min(1,(W-40)/tw), x0=(W-tw*sc)/2;
  x.save(); x.translate(x0,H/2+23); x.scale(sc,1); x.fillStyle='#fff';
  x.font=FONT('700 66px'); x.fillText(main,0,0);
  if(suf){ const mw=x.measureText(main).width; x.font=FONT('700 44px'); x.fillText(suf,mw+14,0); }
  x.restore();
  const tex=new THREE.CanvasTexture(c); tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy()); tex.minFilter=THREE.LinearMipmapLinearFilter;
  t={mat:new THREE.MeshBasicMaterial({map:tex}),aspect:W/H,n:1}; TEX.set(name,t); return t;
}
function dropTex(name){ const t=TEX.get(name); if(!t) return; if(--t.n<=0){ t.mat.map.dispose(); t.mat.dispose(); TEX.delete(name); } }
function makeSign(b){
  const g=new THREE.Group(), st=b.st.slice().sort((p,q)=>q.w-p.w||(p.name<q.name?-1:1));   // wider road on top
  // post up to the lower blade, a short bracket between the blades (never inside a blade: it would show through)
  const low=TOPC-(BH+GAP)-BH/2, post=new THREE.Mesh(CYL,POSTM); post.scale.set(1,low,1); post.position.y=low/2; g.add(post);
  const br=new THREE.Mesh(CYL,POSTM); br.scale.set(1.3,GAP,1.3); br.position.y=TOPC-BH/2-GAP/2; g.add(br);
  st.forEach((o,i)=>{ const t=nameTex(o.name), L=BH*t.aspect;
    // box faces: +x, -x carry the name (each reads left-to-right from its own side), the rest plain green
    const m=new THREE.Mesh(BOX,[t.mat,t.mat,GREEN,GREEN,GREEN,GREEN]); m.scale.set(BT,BH,L);
    m.position.y=TOPC-i*(BH+GAP); m.rotation.y=-o.hd; m.userData.aspect=t.aspect; g.add(m); });
  g.userData={b,names:st.map(o=>o.name),fade:0,fp:false}; g.visible=false; G3.add(g); return g;
}
// cockpit view (js/enh/cockpit.js): real-size post (~3 m) and blades only ~1.5x a real one (readable from the driver's seat);
// the chase view keeps the ~10x signs it needs to be read from up there
function layoutSign(g,fp){ const u=g.userData; u.fp=fp;
  const top=fp?2.95:TOPC, bh=fp?.32:BH, gap=fp?.035:GAP, bt=fp?.035:BT, pr=fp?.45:1, low=top-(bh+gap)-bh/2, ch=g.children;
  ch[0].scale.set(pr,low,pr); ch[0].position.y=low/2; ch[1].scale.set(1.3*pr,gap,1.3*pr); ch[1].position.y=top-bh/2-gap/2;
  for(let i=2;i<ch.length;i++){ const m=ch[i]; m.scale.set(bt,bh,bh*(m.userData.aspect||4)); m.position.y=top-(i-2)*(bh+gap); } }
function killSign(g){ G3.remove(g); for(const n of g.userData.names) dropTex(n); }
function syncSigns(){
  SG.dirty=false; if(!G3) return;
  const cx=S.lng*MLNG, cy=S.lat*MLAT, R=POWER?260:340, max=POWER?12:24, want=new Map();
  for(const b of blades){ if(want.size>=max) break; if(Math.hypot(b.x-cx,b.y-cy)<R) want.set(b.key+'@'+Math.round(b.x)+','+Math.round(b.y),b); }
  for(const [k,g] of signs3) if(!want.has(k)){ killSign(g); signs3.delete(k); }
  for(const [k,b] of want) if(!signs3.has(k)) signs3.set(k,makeSign(b));
}
onReady(function signs3d(){
  G3=new THREE.Group(); scene.add(G3);
  GREEN=new THREE.MeshBasicMaterial({color:0x0b6b38}); POSTM=new THREE.MeshBasicMaterial({color:0x8b949e});
  BOX=new THREE.BoxGeometry(1,1,1); CYL=new THREE.CylinderGeometry(.075,.075,1,8);
  const prev=window.onModeChange;
  window.onModeChange=(m,was)=>{ if(prev) prev(m,was); if(G3) G3.visible=m!=='glider'; };
});
FRAME_HOOKS.push(function streetSigns(dt){
  if(!G3) return false;
  if(flying()){ if(G3.visible){ G3.visible=false; return true; } return false; }
  let changed=false;
  if(SG.dirty){ syncSigns(); changed=true; }
  if(!signs3.size) return changed;
  G3.visible=true;
  const px=S.lng*MLNG, py=S.lat*MLAT, m=mpp(S.lat,S.zoom), b=rad(S.camB), sb=Math.sin(b), cb=Math.cos(b);
  const H=innerHeight, dist=.5*H/Math.tan(rad(camera.fov)/2)*m, tp=rad(map.getPitch()), CE=window.COCKPIT&&COCKPIT.on&&COCKPIT.eyeWorld, FP=!!CE;
  // chase view: the street-name signs stay at the old 1.6x (easy to read) now that the cars are real size (2026-11-23);
  // the cockpit draws them real size as before
  const sc=(FP?EXAG:Math.max(EXAG,1.6))/m;
  const camX=CE?CE.x:px-sb*dist*Math.sin(tp), camY=CE?CE.y:py-cb*dist*Math.sin(tp), camH=CE?CE.h:dist*Math.cos(tp);
  const now=performance.now(), doOcc=now-occT>(POWER?700:300), hid=window.TRAFFIC&&TRAFFIC.hidden; if(doOcc) occT=now;
  // a little dimmer after dark (they're reflective, so not much)
  const k=YD.AT?Math.round((YD.AT.k||0)*10)/10:0;
  if(k!==dimK){ dimK=k; const f=1-.4*k; GREEN.color.setRGB(.043*f,.42*f,.22*f); POSTM.color.setRGB(.55*f,.58*f,.62*f); for(const t of TEX.values()) t.mat.color.setScalar(f); changed=true; }
  for(const g of signs3.values()){ const u=g.userData, o=u.b, dx=o.x-px, dy=o.y-py;
    if(doOcc&&hid) u.occ=hid({px:o.x,py:o.y},camX,camY,camH);
    if(u.occ){ if(g.visible){ g.visible=false; changed=true; } continue; }
    if(!g.visible){ g.visible=true; changed=true; }
    if(u.fp!==FP){ layoutSign(g,FP); changed=true; }
    if(u.fade<1){ u.fade=Math.min(1,u.fade+dt*2.5); changed=true; }
    const f=dx*sb+dy*cb, r=dx*cb-dy*sb;                              // metres ahead / to the right of the camera's view
    g.position.set(r/m,0,-f/m); g.scale.setScalar(sc*u.fade); g.rotation.y=b; }
  return changed;
});
/* In every view from the ground since 2026-12-24 (owner: stop signs "sometimes show through buildings"): the flat icons are painted over
   everything, so they are only for flying now.
   ---------- cockpit: real-size stop signs, traffic signals and railroad crossbucks (owner 2026-11-21: "street lights and
   stop signs from far away show up real big"). The map icons (sg-icons) keep one screen size at every distance, which
   suits the chase camera; from the driver's seat they are hidden and these 3D ones stand in the car layer instead, at
   real size, facing along the road they stand by (toward whoever drives that road), hidden behind buildings like traffic.
   Stop: 0.76 m octagon, 2.1 m up. Signal: post-mounted head 1.05 m tall, top at 4.4 m, lamps follow the same cycle as
   the icons. Crossbuck: two 1.22 m boards, centre 2.7 m up. ---------- */
const PTS=[], CS={g:null,map:new Map(),dirty:false,occT:0,vis:null,mats:null};
window.SIGN_PTS=PTS;   // stop signs, signals, crossbucks (m): the parking sensors look for them too
function csMats(){ if(CS.mats) return CS.mats;
  const tex=(w,h,draw)=>{ const c=document.createElement('canvas'); c.width=w; c.height=h; draw(c.getContext('2d'),w,h); const t=new THREE.CanvasTexture(c); t.anisotropy=4; return t; };
  const stop=tex(128,128,(x)=>{ octa(x,64,64,63); x.fillStyle='#fff'; x.fill(); octa(x,64,64,56); x.fillStyle='#c8102e'; x.fill();
    x.fillStyle='#fff'; x.font='bold 34px Arial,sans-serif'; x.textAlign='center'; x.textBaseline='middle'; x.fillText('STOP',64,66); });
  const xb=tex(256,48,(x,w,h)=>{ x.fillStyle='#111'; x.fillRect(0,0,w,h); x.fillStyle='#fff'; x.fillRect(3,3,w-6,h-6); x.fillStyle='#111'; x.font='bold 30px Arial,sans-serif'; x.textAlign='center'; x.textBaseline='middle'; x.fillText('RAILROAD',w/2,h/2+1); });
  const xb2=tex(256,48,(x,w,h)=>{ x.fillStyle='#111'; x.fillRect(0,0,w,h); x.fillStyle='#fff'; x.fillRect(3,3,w-6,h-6); x.fillStyle='#111'; x.font='bold 30px Arial,sans-serif'; x.textAlign='center'; x.textBaseline='middle'; x.fillText('CROSSING',w/2,h/2+1); });
  const back=tex(128,128,(x)=>{ octa(x,64,64,63); x.fillStyle='#fff'; x.fill(); });
  CS.plane=new THREE.PlaneGeometry(.76,.76);
  CS.mats={stop:new THREE.MeshBasicMaterial({map:stop,alphaTest:.5}), back:new THREE.MeshBasicMaterial({map:back,alphaTest:.5,color:0x8d939a}),
    post:new THREE.MeshBasicMaterial({color:0x8b949e}), head:new THREE.MeshBasicMaterial({color:0x1d2127}), visor:new THREE.MeshBasicMaterial({color:0x111316}),
    xb:new THREE.MeshBasicMaterial({map:xb,side:THREE.DoubleSide}), xb2:new THREE.MeshBasicMaterial({map:xb2,side:THREE.DoubleSide}),
    lamp:{r:[0xff2a1a,0x3a0d0b],y:[0xffb21a,0x3a2a0b],g:[0x22e07a,0x0b2e1a]}};
  return CS.mats; }
function csMake(o){ const M=csMats(), g=new THREE.Group(), cyl=(r,h,mat)=>{ const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,10),mat); m.position.y=h/2; g.add(m); return m; };
  if(o.k==='stop'){ cyl(.03,2.1,M.post); const f=new THREE.Mesh(CS.plane,M.stop); f.position.set(0,2.1,.035); g.add(f);   // the octagon is in the picture (cut-out)
    const bk=new THREE.Mesh(CS.plane,M.back); bk.rotation.y=Math.PI; bk.position.set(0,2.1,.03); g.add(bk); }
  else if(o.k==='sig'&&window.MAST){ let nb=null,bd=60; for(const b of blades){ const d=Math.hypot(b.x-o.x,b.y-o.y); if(d<bd){ bd=d; nb=b; } } g.add(MAST.make(o,o.y/MLAT,o.x/MLNG,nb&&nb.names)); }   /* mast arm + yellow-backed heads: js/enh/mastarm.js */
  else if(o.k==='sig'){ cyl(.09,3.4,M.post); const hd=new THREE.Mesh(new THREE.BoxGeometry(.36,1.05,.26),M.head); hd.position.set(0,3.875,0); g.add(hd);
    g.userData.lamps=[]; ['r','y','g'].forEach((c,i)=>{ const L=new THREE.Mesh(new THREE.CircleGeometry(.1,16),new THREE.MeshBasicMaterial({color:M.lamp[c][1]})); L.position.set(0,4.2-i*.33,.135); g.add(L);
      const v=new THREE.Mesh(new THREE.BoxGeometry(.26,.02,.14),M.visor); v.position.set(0,4.31-i*.33,.2); g.add(v); g.userData.lamps.push({m:L.material,c}); }); }
  else { cyl(.05,3.1,M.post); for(const [a,mat] of [[.785,M.xb],[-.785,M.xb2]]){ const b=new THREE.Mesh(new THREE.PlaneGeometry(1.22,.23),mat); b.rotation.z=a; b.position.set(0,2.7,.06); g.add(b); } }
  g.userData.o=o; g.visible=false; CS.g.add(g); return g; }
function csKill(g){ CS.g.remove(g); g.traverse(m=>{ if(m.geometry&&m.geometry!==CS.plane) m.geometry.dispose(); }); for(const L of g.userData.lamps||[]) L.m.dispose(); g.traverse(m=>{ if(m.userData&&m.userData.mastName){ m.geometry.dispose(); if(window.MAST) MAST.drop(m.material); m.material.dispose(); } }); }
function csSync(){ CS.dirty=false; const cx=S.lng*MLNG, cy=S.lat*MLAT, R=POWER?260:380, want=new Map();
  const cand=PTS.filter(o=>Math.hypot(o.x-cx,o.y-cy)<R).sort((a,b)=>Math.hypot(a.x-cx,a.y-cy)-Math.hypot(b.x-cx,b.y-cy));   // the nearest ones (a head per approach: more of them now)
  for(const o of cand){ if(want.size>=(POWER?24:48)) break; want.set(o.k+'@'+Math.round(o.x)+','+Math.round(o.y),o); }
  for(const [k,g] of CS.map) if(!want.has(k)){ csKill(g); CS.map.delete(k); }
  for(const [k,o] of want) if(!CS.map.has(k)) CS.map.set(k,csMake(o)); }
FRAME_HOOKS.push(function cockpitSigns(dt){
  const FP=!flying(), SEAT=!!(window.COCKPIT&&COCKPIT.on&&COCKPIT.eyeWorld); let ch=false;
  if(map.getLayer('sg-icons')&&CS.vis!==FP){ CS.vis=FP; try{ map.setLayoutProperty('sg-icons','visibility',FP?'none':'visible'); }catch(e){} }   // the flat icons only outside
  if(!FP){ if(CS.g&&CS.g.visible){ CS.g.visible=false; return true; } return false; }
  if(!CS.g){ CS.g=new THREE.Group(); scene.add(CS.g); CS.dirty=true; }
  const cx=S.lng*MLNG, cy=S.lat*MLAT; if(!CS.at||Math.hypot(cx-CS.at[0],cy-CS.at[1])>60){ CS.at=[cx,cy]; CS.dirty=true; }
  if(CS.dirty){ csSync(); ch=true; } if(!CS.g.visible){ CS.g.visible=true; ch=true; }
  const m=mpp(S.lat,S.zoom), b=rad(S.camB), sb=Math.sin(b), cb=Math.cos(b), sc=1/m, D=.5*innerHeight/Math.tan(rad(camera.fov)/2)*m, tp=rad(map.getPitch()), CE=SEAT?COCKPIT.eyeWorld:{x:cx-sb*D*Math.sin(tp),y:cy-cb*D*Math.sin(tp),h:D*Math.cos(tp)};   /* not in the seat: the chase camera */
  const now=performance.now(), doOcc=now-CS.occT>(POWER?300:120), hid=window.TRAFFIC&&TRAFFIC.hidden; if(doOcc){ CS.occT=now; CS.rr=(CS.rr||0)+1; }
  const t=(Date.now()/1000)%30, ph=[t<12?'g':t<15?'y':'r', t<15?'r':t<27?'g':'y'];
  const k=YD.AT?(YD.AT.k||0):0, M=csMats(), f=1-.45*k; M.post.color.setRGB(.55*f,.58*f,.62*f); M.back.color.setRGB(.55*f,.58*f,.6*f); M.stop.color.setScalar(f); M.xb.color.setScalar(f); M.xb2.color.setScalar(f);
  if(window.MAST) MAST.tick(f,ph);
  const lk=ph[0]+ph[1]+f.toFixed(2); if(CS.lk!==lk){ CS.lk=lk; ch=true; }
  for(const g of CS.map.values()){ const o=g.userData.o, dx=o.x-cx, dy=o.y-cy;
    if(doOcc&&hid&&CE&&((g.id+CS.rr)%3===0)) g.userData.occ=hid({px:o.x,py:o.y},CE.x,CE.y,CE.h);   // a third of them per check: no pile-up in one frame
    if(g.visible===!!g.userData.occ){ g.visible=!g.userData.occ; ch=true; } if(!g.visible) continue;
    const fw=dx*sb+dy*cb, r=dx*cb-dy*sb; g.position.set(r/m,0,-fw/m); g.scale.setScalar(sc);
    // face along the road it stands by, toward the side the driver is on (seen edge-on from the cross street); no road known: face the driver
    const ex=CE?CE.x:cx, ey=CE?CE.y:cy; let de, dn;                  // world direction the sign's face points (east, north)
    if(o.fx!=null){ de=o.fx; dn=o.fy; }                                   // a per-approach control: it faces back along its approach, whoever looks
    else if(o.ang!=null){ const ux=Math.sin(o.ang), uy=Math.cos(o.ang), sd=(ex-o.x)*ux+(ey-o.y)*uy>=0?1:-1; de=ux*sd; dn=uy*sd; } else { de=ex-o.x; dn=ey-o.y; }
    g.rotation.y=Math.atan2(de*cb-dn*sb,-(de*sb+dn*cb));               // local +z (the face) onto that direction in the car layer
    if(g.userData.lamps){ const on=ph[o.ph?1:0]; for(const L of g.userData.lamps) L.m.color.setHex(M.lamp[L.c][L.c===on?0:1]); } }
  return SEAT||ch;   /* parked: nothing to draw again */
});
Object.assign(YD,{OX,thinStops:thin});
})();
