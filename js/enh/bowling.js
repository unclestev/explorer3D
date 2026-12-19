/* Bowling alleys (owner 2026-12-18: "any business identified as a bowling alley should have playable bowling available in
   it ... lanes should be appropriate dimensions and if the number of lanes is known that should be used, otherwise it should
   fill with as many lanes as fit ... keep score and track the bowling in the stats ... g29 and xbox control ... bowler should
   go through the motion ... TV(s) across the top ... signs outside with pins and bowling ball").
   js/enh/bowlingcore.js has the scoring, the ball and pin physics and the lane fitting; this draws and plays it:
   - which buildings: the map's business points (tiles) and OpenStreetMap leisure=bowling_alley / sport=10pin (Overpass,
     cached `ydBowl1:`), with the real lane count from OSM's tags or the short KNOWN list
   - the room: lanes, gutters, ball returns, pinsetter masking, seats and a TV over every pair; the pins are live on your lane
   - the game: stand behind a lane and press Bowl; 1-4 players, bumpers, ten frames; your bowler walks the approach and swings
   - the TVs show the score; a YouTube link can play on the big one over your lane (YouTube's own embedded player)
   - outside: a sign on the roof with BOWLING, a giant pin and a ball, and one over the door (all original designs)
   window.BOWLING = {isAlley, build, playing, start, state} */
(()=>{
'use strict';
const {safe,onTick}=YD, CORE=window.BOWLCORE; if(!CORE) return;
const D=CORE.DIM, hyp=Math.hypot, rad=d=>d*Math.PI/180, clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ease=t=>{ t=clamp(t,0,1); return t*t*(3-2*t); };
const inP=(p,x,y)=>{ let c=false; for(let i=0,j=p.length-1;i<p.length;j=i++){ const a=p[i],b=p[j]; if(((a[1]>y)!==(b[1]>y))&&(x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])) c=!c; } return c; };
const edgeDist=(p,x,y)=>{ let d=1e9; for(let i=0;i<p.length;i++){ const a=p[i], b=p[(i+1)%p.length], dx=b[0]-a[0], dy=b[1]-a[1], t=clamp(((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1),0,1); d=Math.min(d,hyp(x-a[0]-dx*t,y-a[1]-dy*t)); } return d; };

/* ====================================================================================================================
   which buildings are bowling alleys */
/* lane counts the map doesn't carry, from the businesses' own listings (2026-12-18); box = where that name means them */
const KNOWN=[[/parkside lanes/i,54,[41.6,-88.45,41.82,-88.2]],[/home ?town lanes/i,8,[41.62,-88.6,41.7,-88.45]],
  [/st\.? ?paul'?s? lanes/i,8,[41.72,-88.36,41.8,-88.26]],[/(bowlero|lucky strike)/i,40,[41.7,-88.24,41.82,-88.08]]];
const knownLanes=(name,lat,lng)=>{ for(const [re,n,b] of KNOWN) if(re.test(name||'')&&lat>b[0]&&lat<b[2]&&lng>b[1]&&lng<b[3]) return n; return 0; };
const isPoi=(name,cls,sub)=>sub==='bowling_alley'||cls==='bowling_alley'||/\bbowling\b|\bbowlero\b/i.test(name||'')&&!/supply|pro ?shop|trophy|lawn/i.test(name)
  ||/\blanes\b|\bbowl\b/i.test(name||'')&&/bar|beer|pub|sports_centre|attraction|amusement|leisure|entertainment/.test((cls||'')+' '+(sub||''))&&!/poke|pho|salad|noodle|rice|acai|super ?bowl/i.test(name);
let TILE=[], OSM=[], VER=0;
const pts=()=>TILE.concat(OSM);
function tilePoints(){ if(typeof map==='undefined'||typeof bSrc==='undefined') return; let fs=[]; try{ fs=map.querySourceFeatures(bSrc,{sourceLayer:'poi'}); }catch(e){ return; }
  const out=[], seen=new Set(TILE.map(q=>q.k));
  for(const f of fs){ const p=f.properties||{}; if(!isPoi(p.name,p.class,p.subclass)) continue; const c=f.geometry&&f.geometry.coordinates; if(!c) continue;
    const k=c[0].toFixed(4)+','+c[1].toFixed(4); if(seen.has(k)) continue; seen.add(k); out.push({k,lng:c[0],lat:c[1],name:p.name||'',lanes:0}); }
  if(out.length){ TILE=TILE.concat(out).slice(-60); VER++; } }
let osmAt=null, osmBusy=false, osmRetry=0;
function osmPoints(){ if(osmBusy||Date.now()<osmRetry||typeof ovFetch!=='function') return; const lat=S.lat, lng=S.lng;
  if(osmAt&&meters(osmAt[0],osmAt[1],lat,lng)<6000) return;
  const ck='ydBowl1:'+lat.toFixed(1)+','+lng.toFixed(1), dy=.09, dx=.12, bb=`(${(lat-dy).toFixed(4)},${(lng-dx).toFixed(4)},${(lat+dy).toFixed(4)},${(lng+dx).toFixed(4)})`;
  const take=els=>{ const seen=new Set(OSM.map(q=>q.k)); for(const e of els){ const y=e.lat!=null?e.lat:e.center&&e.center.lat, x=e.lon!=null?e.lon:e.center&&e.center.lon, t=e.tags||{}; if(y==null||x==null) continue;
      const k=e.type+e.id; if(seen.has(k)) continue; const n=parseInt(t['bowling:lanes']||t.lanes||t['capacity:lanes']||'',10); OSM.push({k,lng:x,lat:y,name:t.name||'',lanes:n>0&&n<200?n:0}); } VER++; };
  osmAt=[lat,lng];
  try{ const c=JSON.parse(localStorage.getItem(ck)||'null'); if(c&&Date.now()-c.t<14*864e5){ take(c.e); return; } }catch(e){}
  osmBusy=true;
  ovFetch(`[out:json][timeout:25];(nwr["leisure"="bowling_alley"]${bb};nwr["sport"="10pin"]["building"]${bb};);out center tags;`)
    .then(j=>{ take(j.elements||[]); try{ localStorage.setItem(ck,JSON.stringify({t:Date.now(),e:(j.elements||[]).map(e=>({type:e.type,id:e.id,lat:e.lat,lon:e.lon,center:e.center,tags:e.tags}))})); }catch(e){} })
    .catch(()=>{ osmAt=null; osmRetry=Date.now()+90000; }).finally(()=>{ osmBusy=false; }); }
/* the business point that makes this record a bowling alley, or null */
const CHOSEN=new Map();                          /* record key -> point: the nearest building, when a point stands in none */
function alleyPoint(r){
  if(!r||!r.p||!r.kx||r.house&&!CHOSEN.has(r.key)) return null;
  if(r._bw&&r._bw.v===VER) return r._bw.q;
  let hit=CHOSEN.get(r.key)||null;
  /* a unit of a strip: only the one the point is really in */
  if(!hit) for(const q of pts()){ const x=(q.lng-r.cx)*r.kx, y=(q.lat-r.cy)*r.ky; if(Math.abs(x)>200||Math.abs(y)>200) continue; if(inP(r.p,x,y)||!r.parent&&edgeDist(r.p,x,y)<4){ hit=q; break; } }
  r._bw={v:VER,q:hit}; return hit; }
const isAlley=r=>!!alleyPoint(r);
function lanesOf(r){ const q=alleyPoint(r); if(!q) return 0;
  /* the tiles and OSM can each have a point: take whichever says more */
  let n=0, name=q.name; for(const o of pts()){ if(meters(o.lat,o.lng,q.lat,q.lng)>90) continue; if(o.lanes) n=o.lanes; name=name||o.name; }
  return n||knownLanes(name,q.lat,q.lng); }

/* does the alley share its building with other businesses? A bar or grill of its own doesn't count (three or more do) */
function shared(r){ if(!r||r.parent||!window.ROOFS||!ROOFS.bizOf) return false; let shop=0, food=0;
  for(const b of ROOFS.bizOf(r)||[]){ const k=((b.cls||'')+' '+(b.sub||'')).trim(); if(!k||isPoi(b.name,b.cls,b.sub)||/bowl|pro ?shop/i.test(b.name||'')) continue;
    if(/\b(restaurant|fast_food|cafe|bar|beer|pub|ice_cream|amusement|attraction|entertainment)\b/.test(k)) food++; else shop++; }
  return shop>0||food>=3; }
/* the width of building its lanes want (m): the known count, else eight */
function widthFor(name){ const k=KNOWN.find(([re])=>re.test(name||'')), n=k?k[1]:8; return Math.min(n,40)/2*(D.PAIR+D.GAP)+1.6; }

/* ====================================================================================================================
   the room */
let C=null; const KEPT=new Map();
const lam=(c,e,o)=>new THREE.MeshLambertMaterial(Object.assign({color:c,emissive:e},o||{}));
function canvas(w,h){ const c=document.createElement('canvas'); c.width=w; c.height=h; return c; }
function texOf(c){ const t=new THREE.CanvasTexture(c); t.anisotropy=8; return t; }
/* 39 boards of maple and pine, the dots at 7 ft and the arrows at 15 ft; v runs from the foul line (bottom) to the pins */
function laneTex(len){ const c=canvas(256,2048), x=c.getContext('2d'), H=2048, W=256, bw=W/39;
  for(let i=0;i<39;i++){ const s=Math.sin(i*91.7)*43758.5, k=s-Math.floor(s); x.fillStyle=`hsl(33,${52+k*10}%,${62+k*9}%)`; x.fillRect(i*bw,0,bw+1,H); x.fillStyle='rgba(80,45,15,.25)'; x.fillRect(i*bw,0,1,H); }
  x.fillStyle='rgba(150,75,30,.35)'; x.fillRect(0,H*.0,W,H*.14);                 /* the pin deck end */
  const Y=m=>H-m/len*H;
  x.fillStyle='#4a2410'; for(const i of [3,5,8,11,14]) for(const b of [i,38-i]){ x.beginPath(); x.arc((b+.5)*bw,Y(2.13),bw*.55,0,7); x.fill(); }
  for(let k=-3;k<=3;k++){ const cx=W/2+k*5*bw, ay=Y(4.57+(3-Math.abs(k))*.3); x.beginPath(); x.moveTo(cx,ay-22); x.lineTo(cx+bw*.8,ay+14); x.lineTo(cx-bw*.8,ay+14); x.fill(); }
  return texOf(c); }
function woodTex(){ const c=canvas(256,256), x=c.getContext('2d'); for(let i=0;i<16;i++){ const k=(i*7%16)/16; x.fillStyle=`hsl(31,48%,${55+k*12}%)`; x.fillRect(i*16,0,16,256); x.fillStyle='rgba(70,40,15,.3)'; x.fillRect(i*16,0,1,256); x.fillRect(i*16,(i*97)%256,16,1); }
  const t=texOf(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; return t; }
/* a pin: a turned profile with two red bands at the neck (colours on the vertices) */
const PROF=[[0,0],[.028,0],[.038,.012],[.052,.04],[.0606,.09],[.0606,.125],[.052,.17],[.036,.215],[.027,.245],[.0245,.252],[.0245,.253],[.0238,.264],[.0238,.265],[.0242,.272],[.0242,.273],[.0258,.285],[.0258,.286],[.031,.31],[.0325,.335],[.029,.362],[.018,.377],[0,.381]];
let PINGEO=null;
function pinGeo(){ if(PINGEO) return PINGEO; const g=new THREE.LatheGeometry(PROF.map(p=>new THREE.Vector2(p[0],p[1])),10), pos=g.attributes.position, col=[];
  for(let i=0;i<pos.count;i++){ const y=pos.getY(i), red=(y>.2525&&y<.2645)||(y>.2725&&y<.2855); col.push(red?.8:1,red?.05:.98,red?.07:.94); }
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3)); g.userData.keep=true; return g; }
const GUIDE=60, AIMU=.008, AIMMAX=.064;
function drawGuide(){ const u=C.aim.userData, key=C.lane+'|'+C.line.toFixed(3)+'|'+C.aimA.toFixed(4)+'|'+C.hook; C.aim.position.set(C.lx(),0,0); if(u.key===key) return; u.key=key;
  const Sm=CORE.newBall({speed:6.8,aim:C.aimA,x0:C.line,hook:C.hook,len:C.len,up:Array(10).fill(false),bumpers:C.game&&C.game.bumpers}), b=Sm.ball, o=new THREE.Object3D(); let n=0, next=.35;
  for(let k=0;k<4000&&b.y<C.len&&!b.out&&n<GUIDE;k++){ CORE.step(Sm,1/300); if(b.y>=next){ o.position.set(b.x,.042,-b.y); o.updateMatrix(); u.dots.setMatrixAt(n++,o.matrix); next+=.34; } }
  u.dots.count=n; u.dots.instanceMatrix.needsUpdate=true; u.end.position.set(b.x,.044,-b.y); u.mat.color.setHex(b.gutter?0xe00000:C.hook?0xd81b9a:0x0a4cff); }
const sideOf=(n,w)=>!n?w:Math.abs(n)+(n<0?' left':' right');
const setup=()=>'feet '+sideOf(Math.round(C.line/.08),'centre')+' · aim '+sideOf(Math.round(C.aimA/AIMU),'straight')+' · hook '+sideOf(Math.round(C.hook*5),'none');
function ballTex(col){ const c=canvas(256,128), x=c.getContext('2d'); x.fillStyle=col; x.fillRect(0,0,256,128);
  for(let i=0;i<26;i++){ x.fillStyle=`rgba(255,255,255,${.04+(i%5)*.02})`; x.beginPath(); x.ellipse((i*67)%256,(i*41)%128,18+i%9,5+i%4,i,0,7); x.fill(); }
  x.fillStyle='#06070a'; for(const [u,v] of [[60,40],[78,40],[69,62]]){ x.beginPath(); x.arc(u,v,5,0,7); x.fill(); } return texOf(c); }
const BALLC=['#1f4fb8','#a5162c','#0f7a4a','#5a2a86'];

/* an InstancedMesh filled from a list of [x, y(height), z, sx, sy, sz] */
function inst(geo,mat,list){ const m=new THREE.InstancedMesh(geo,mat,Math.max(1,list.length)), o=new THREE.Object3D(); m.count=list.length;
  list.forEach((a,i)=>{ o.position.set(a[0],a[1],a[2]); o.scale.set(a[3]==null?1:a[3],a[4]==null?1:a[4],a[5]==null?1:a[5]); o.rotation.set(0,a[6]||0,0); o.updateMatrix(); m.setMatrixAt(i,o.matrix); });
  m.instanceMatrix.needsUpdate=true; return m; }

function build(g,rec,o){
  drop();
  if(!rec.bowlPlan||rec.bowlPlan.v!==VER){ const zone=shared(rec), q=alleyPoint(rec), at=zone&&q?[(q.lng-rec.cx)*rec.kx,(q.lat-rec.cy)*rec.ky]:null;
    rec.bowlPlan={v:VER,zone,L:CORE.layout(rec.p,rec.doors,lanesOf(rec)||(zone?12:0),at)}; }
  const L=rec.bowlPlan.L, zone=rec.bowlPlan.zone; if(!L) return null;
  const HC=o.HC, s=L.s, len=D.LEN*s, deck=len+.87, back=deck+D.PIT-.87, appr=L.appr, W=L.width;
  const G=new THREE.Group(); G.position.set(L.O[0],0,-L.O[1]); G.rotation.y=Math.atan2(-L.F[0],L.F[1]); g.add(G);       /* inside: X across, -Z down the lane */
  const mats=[], M=m=>{ mats.push(m); return m; };
  const box=new THREE.BoxGeometry(1,1,1), flat=new THREE.PlaneGeometry(1,1); flat.rotateX(-Math.PI/2);
  const add=(geo,mat,list)=>{ if(list.length){ const m=inst(geo,mat,list); G.add(m); return m; } return null; };
  const boards=[], gutters=[], caps=[], kick=[], hoods=[], arms=[], rackB=[[],[],[]], lines=[], lit=[];
  const pairs=[]; for(const l of L.lanes){ (pairs[l.pair]=pairs[l.pair]||[]).push(l); }
  for(const l of L.lanes){
    boards.push([l.x,.032,-deck/2,D.W,1,deck]);
    for(const sd of [-1,1]){ gutters.push([l.x+sd*(D.W+D.GUT)/2,.012,-deck/2,D.GUT,.012,deck]);
      kick.push([l.x+sd*(D.LANE/2+.012),.24,-(len+.4),.024,.48,1.3]); lines.push([l.x+sd*(D.W/2+.006),.035,-len/2,.012,.004,len]); } }
  for(const P of pairs){ if(!P) continue; const two=P.length>1, cx=two?(P[0].x+P[1].x)/2:P[0].x+D.LANE/2+D.CAP/2;
    if(two){ caps.push([cx,.06,-len/2+.1,D.CAP-.03,.1,len-.2]); lit.push([cx,.114,-len/2+.1,.03,.01,len-.6]); }
    const bx=two?cx:P[0].x+D.LANE/2+.04;
    /* the ball return: a rail from the pit end and the hooded end with the balls waiting */
    hoods.push([bx,.2,appr*.62,two?.34:.12,.4,.7]); arms.push([bx,.12,appr*.62+.75,two?.28:.1,.06,.85]);
    if(two) for(let k=0;k<3;k++) rackB[(P[0].pair+k)%3].push([bx+(k%2?.05:-.05),.27,appr*.62+.45+k*.24]); }
  const lt=laneTex(deck); add(flat,M(lam(0xffffff,0x4a3a28,{map:lt})),boards);
  /* the approach, one floor across the whole bank, and the foul line */
  const wt=woodTex(); wt.repeat.set(W/1.2,appr/1.6);
  { const a=new THREE.Mesh(flat,M(lam(0xe8d8c0,0x403020,{map:wt}))); a.position.set(W/2,.033,appr/2); a.scale.set(W+.1,1,appr); G.add(a); }
  { const f=new THREE.Mesh(box,M(new THREE.MeshBasicMaterial({color:0x1b1d24}))); f.position.set(W/2,.036,0); f.scale.set(W,.006,.04); G.add(f); }
  add(box,M(lam(0x23262c,0x0a0b0d)),gutters); add(box,M(lam(0x1c2f6b,0x0b1330)),caps); add(box,M(lam(0x2b2e36,0x0d0e11)),kick);
  add(box,new THREE.MeshBasicMaterial({color:0x35d6ff}),lit); add(box,new THREE.MeshBasicMaterial({color:0xd8cfc0}),lines);
  add(box,M(lam(0x25304a,0x0c1018)),hoods); add(box,M(lam(0x8d939c,0x202225)),arms);
  const ballGeo=new THREE.SphereGeometry(D.BALL_R,20,14);
  rackB.forEach((list,i)=>{ const bk=M(lam(0xffffff,0x222222,{map:ballTex(BALLC[i])})); bk.userData.ball=true; add(ballGeo,bk,list); });
  /* the pit, the pinsetter's face with the lane numbers, and glowing trim */
  { const dark=M(lam(0x0c0c10,0x030304));
    const p=new THREE.Mesh(box,dark); p.position.set(W/2,.02,-(deck+(back-deck)/2)); p.scale.set(W,.02,back-deck); G.add(p);
    const w=new THREE.Mesh(box,dark); w.position.set(W/2,.95,-back-.03); w.scale.set(W+.1,1.9,.06); G.add(w);
    const top=Math.min(HC-.1,2.05), mh=top-.78, mc=canvas(2048,128), x=mc.getContext('2d');
    const grad=x.createLinearGradient(0,0,0,128); grad.addColorStop(0,'#2a1458'); grad.addColorStop(1,'#0d2a5c'); x.fillStyle=grad; x.fillRect(0,0,2048,128);
    x.textAlign='center'; x.textBaseline='middle';
    for(let i=0;i<L.lanes.length;i++){ const u=L.lanes[i].x/W*2048, wd=D.LANE/W*2048; x.strokeStyle='#ff4fa3'; x.lineWidth=4; x.strokeRect(u-wd*.42,14,wd*.84,100);
      x.save(); x.translate(u,66); x.scale(Math.min(1,wd/70),1); x.fillStyle='#ffd23f'; x.font='bold 70px Arial'; x.fillText(String(i+1),0,0); x.restore(); }
    const mk=new THREE.Mesh(new THREE.PlaneGeometry(W,mh),new THREE.MeshBasicMaterial({map:texOf(mc)})); mk.position.set(W/2,.78+mh/2,-(len-.42)); G.add(mk);
    for(const [y,c] of [[.77,0xff4fa3],[top,0x35d6ff]]){ const n=new THREE.Mesh(box,new THREE.MeshBasicMaterial({color:c})); n.position.set(W/2,y,-(len-.4)); n.scale.set(W,.03,.03); G.add(n); } }
  /* seats behind the approach: a bench facing the lanes and a little table for each pair */
  const obs=[]; if(L.behind>=1.7){ const benches=[], backs=[], tables=[], legs=[];
    for(const P of pairs){ if(!P) continue; const cx=P.length>1?(P[0].x+P[1].x)/2:P[0].x, z=appr+1.35, w=P.length>1?2.2:1.2;
      benches.push([cx,.28,z,w,.14,.5]); backs.push([cx,.62,z+.25,w,.55,.1]); legs.push([cx,.11,z,w-.2,.22,.3]); tables.push([cx,.66,appr+.6,.7,.05,.45]); legs.push([cx,.33,appr+.6,.1,.66,.1]);
      obs.push([cx-w/2,-(z+.32),cx+w/2,-(z-.27)],[cx-.36,-(appr+.84),cx+.36,-(appr+.36)]); }
    add(box,M(lam(0xb3263a,0x3a0c12)),benches); add(box,M(lam(0x8c1c2d,0x2c090e)),backs); add(box,M(lam(0x3b3f47,0x0f1012)),legs); add(box,M(lam(0xe8e4da,0x3a3935)),tables); }
  /* the walls of an alley inside a mall or a shared building: round the lanes and seats, with a way in */
  if(zone) partition(G,L,{W,HC,appr,deck,back},rec,obs,M,box);
  /* pins on every lane (the one you're on gets its own, below) */
  const spots=CORE.pinSpots(len), pm=M(lam(0xffffff,0x4a4844,{vertexColors:true})), all=[]; pm.userData.pin=true;
  for(const l of L.lanes) for(const q of spots) all.push([l.x+q[0],.034,-q[1]]);
  const still=add(pinGeo(),pm,all);
  const live=spots.map(()=>{ const m=new THREE.Mesh(pinGeo(),pm); m.visible=false; G.add(m); return m; });
  /* a TV over every pair, showing the score; the big one moves over your lane and can play YouTube */
  const tvc=canvas(640,360), tvt=texOf(tvc), tvm=new THREE.MeshBasicMaterial({map:tvt}), frame=new THREE.MeshBasicMaterial({color:0x07080a});
  const tvY=Math.min(HC-.52,3), tvZ=-Math.min(7,len*.4), tvs=[], rods=[];
  for(const P of pairs){ if(!P) continue; const cx=P.length>1?(P[0].x+P[1].x)/2:P[0].x, t=new THREE.Group(); t.position.set(cx,tvY,tvZ);
    const fr=new THREE.Mesh(box,frame); fr.scale.set(1.5,.86,.06); t.add(fr); const sc=new THREE.Mesh(new THREE.PlaneGeometry(1.42,.8),tvm); sc.position.z=.034; t.add(sc); G.add(t); tvs[P[0].pair]=t;
    rods.push([cx,(tvY+.43+HC)/2,tvZ,.05,Math.max(.02,HC-tvY-.43),.05]); }
  add(box,frame,rods);
  const big=new THREE.Group(); { const fr=new THREE.Mesh(box,frame); fr.scale.set(2.52,1.44,.07); big.add(fr); const sc=new THREE.Mesh(new THREE.PlaneGeometry(2.4,1.35),tvm); sc.position.z=.04; big.add(sc); }
  big.visible=false; G.add(big);
  /* what you hold and roll, the aim line, the pinsetter's sweep and the bowler */
  const bm=lam(0xffffff,0x2a2a30,{map:ballTex(BALLC[0])}); bm.userData.ball=true; const ball=new THREE.Mesh(ballGeo,bm); ball.visible=false; G.add(ball);
  /* the guide: where this ball would roll with your feet, aim and hook (drawn by drawGuide) */
  const aim=new THREE.Group(); { const am=new THREE.MeshBasicMaterial({color:0x0a4cff,transparent:true,opacity:.92,depthWrite:false,depthTest:false});
    const dg=new THREE.CircleGeometry(.085,12); dg.rotateX(-Math.PI/2); const dots=new THREE.InstancedMesh(dg,am,GUIDE); dots.count=0; aim.add(dots);
    const f=new THREE.Mesh(new THREE.RingGeometry(.13,.22,24),am); f.rotation.x=-Math.PI/2; aim.add(f);
    aim.userData={dots,end:f,mat:am,key:''}; dots.renderOrder=f.renderOrder=20; } aim.visible=false; G.add(aim);
  const sweep=new THREE.Mesh(box,lam(0x9aa0aa,0x33363c)); sweep.scale.set(D.W+.3,.16,.05); sweep.visible=false; G.add(sweep);
  const man=bowler(); man.group.visible=false; G.add(man.group);
  G.traverse(c=>{ if(c.isMesh){ c.frustumCulled=false; if(!c.renderOrder) c.renderOrder=1; } });
  const neon=cosmicExtras(G,L,{W,HC,appr,deck,len}); 
  C={key:rec.key,rec,g,G,L,neon,zone,dark:null,len,deck,appr,W,HC,pairs,tvs,big,tvc,tvt,live,still,spots,ball,aim,sweep,man,obs,bm,
    mode:'off',st:'aim',t:0,lane:0,lx:()=>C.L.lanes[C.lane].x,line:0,aimA:0,hook:0,q:0,me:null,sim:null,wheel:null,armed:true,was:{},game:KEPT.get(rec.key)||null,note:'',noteT:0,tvAt:0};
  paintTV(); return {mats}; }
function drop(){ if(!C) return; setDark(false); leave(); stopTV(); C=null; }

/* ---------- the partition ---------- */
function partition(G,L,d,rec,obs,M,box){
  const {W,HC,appr,deck,back}=d, m=.8, X0=-m, X1=W+m, Y0=-appr-Math.min(3,L.behind)+.05, Y1=back+.15, T=.14, H=HC;
  const room=(X,Y)=>{ const {O,R,F}=L; return inP(rec.p,O[0]+R[0]*X+F[0]*Y,O[1]+R[1]*X+F[1]*Y); };
  /* each side as [along-axis, fixed coordinate, from, to, the way out] */
  const sides=[{ax:'x',c:Y0,a:X0,b:X1,out:-1},{ax:'y',c:X0,a:Y0,b:Y1,out:-1},{ax:'y',c:X1,a:Y0,b:Y1,out:1},{ax:'x',c:Y1,a:X0,b:X1,out:1}];
  const pt=(s,u,o)=>s.ax==='x'?[u,s.c+o*s.out]:[s.c+o*s.out,u];
  /* the doorway: behind the bowlers if there is floor beyond it, else a side; kept toward the bowlers' end */
  let door=null; for(const s of sides){ for(const u of s.ax==='x'?[(s.a+s.b)/2,s.a+1.6,s.b-1.6]:[s.a+1.6,s.a+3]){ const p=pt(s,u,1.2); if(room(p[0],p[1])){ door={s,u}; break; } } if(door) break; }
  const wall=M(lam(0x1d2350,0x10142e)), list=[], trim=[];
  const piece=(s,a,b)=>{ const c=(a+b)/2, len=b-a, p=pt(s,c,0), sx=s.ax==='x'?len:T, sz=s.ax==='x'?T:len;
    list.push([p[0],H/2,-p[1],sx,H,sz]); trim.push([p[0],2.35,-p[1],sx+.02,.07,sz+.02]);
    obs.push([p[0]-sx/2,p[1]-sz/2,p[0]+sx/2,p[1]+sz/2]); };
  for(const s of sides){ let from=null; const n=Math.max(1,Math.ceil((s.b-s.a)/.3)), st=(s.b-s.a)/n;
    for(let i=0;i<=n;i++){ const u=s.a+(i+.5)*st, p=i<n?pt(s,u,0):null, on=i<n&&room(p[0],p[1])&&!(door&&door.s===s&&Math.abs(u-door.u)<1.2);
      if(on&&from==null) from=s.a+i*st; else if(!on&&from!=null){ piece(s,from,s.a+i*st); from=null; } } }
  G.add(inst(box,wall,list)); G.add(inst(box,new THREE.MeshBasicMaterial({color:0xff4fa3}),trim));
  /* over the doorway: a header and the name */
  if(door){ const {s,u}=door, c=canvas(512,128), x=c.getContext('2d'); x.fillStyle='#161d52'; x.fillRect(0,0,512,128); x.strokeStyle='#ffd23f'; x.lineWidth=8; x.strokeRect(4,4,504,120);
    x.fillStyle='#fff'; x.font='bold 84px Arial'; x.textAlign='center'; x.textBaseline='middle'; x.fillText('BOWLING',256,68);
    const p=pt(s,u,0); if(HC>2.5){ const head=new THREE.Mesh(box,wall); head.position.set(p[0],(2.4+HC)/2,-p[1]); head.scale.set(s.ax==='x'?2.4:T,HC-2.4,s.ax==='x'?T:2.4); G.add(head); }
    const t=texOf(c);
    for(const o of [1,-1]){ const q=pt(s,u,o*(T/2+.012)), mk=new THREE.Mesh(new THREE.PlaneGeometry(2.2,.55),new THREE.MeshBasicMaterial({map:t}));
      const nx=s.ax==='x'?0:s.out*o, ny=s.ax==='x'?s.out*o:0; mk.position.set(q[0],Math.min(HC-.3,2.72),-q[1]); mk.rotation.y=Math.atan2(nx,-ny); G.add(mk); } } }

/* ---------- cosmic bowling: the lights out, black-light lanes, glowing pins, balls and gutters ---------- */
let COSMIC=false; try{ COSMIC=localStorage.getItem('ydCosmic')==='1'; }catch(e){}
function toggleCosmic(){ if(!C||!C.me) return false; COSMIC=!COSMIC; try{ localStorage.setItem('ydCosmic',COSMIC?'1':'0'); }catch(e){} toast(COSMIC?'🌌 Cosmic bowling':'💡 House lights up',1500); setDark(COSMIC); return true; }
function cosmicExtras(G,L,d){
  const {W,HC,appr,deck,len}=d, n=new THREE.Group(); n.visible=false; G.add(n);
  const COL=[0xff2fd0,0x22e6ff,0x8cff3a], mats=COL.map(c=>new THREE.MeshBasicMaterial({color:c})), box=new THREE.BoxGeometry(1,1,1), lists=[[],[],[]];
  L.lanes.forEach((l,i)=>{ for(const sd of [-1,1]) lists[i%3].push([l.x+sd*(D.W/2+D.GUT-.015),.045,-deck/2,.022,.012,deck]);
    lists[(i+1)%3].push([l.x,.046,-.02,D.W,.006,.05]);
    for(let k=-3;k<=3;k++) lists[(i+2)%3].push([l.x+k*5*D.W/39,.038,-(4.57+(3-Math.abs(k))*.3),.035,.002,.26]); });
  lists.forEach((a,i)=>n.add(inst(box,mats[i],a)));
  /* stars on the ceiling and the spots a mirror ball throws over the floor */
  const stars=[], rnd=k=>{ const s=Math.sin(k*127.1)*43758.5; return s-Math.floor(s); };
  for(let i=0;i<260;i++) stars.push(rnd(i+1)*W,HC-.06,appr-rnd(i+400)*(appr+len));
  const sg=new THREE.BufferGeometry(); sg.setAttribute('position',new THREE.Float32BufferAttribute(stars,3));
  n.add(new THREE.Points(sg,new THREE.PointsMaterial({color:0xcfe4ff,size:.035})));
  const dot=new THREE.CircleGeometry(.11,12); dot.rotateX(-Math.PI/2);
  const spots=[]; for(let i=0;i<30;i++){ const m=new THREE.Mesh(dot,new THREE.MeshBasicMaterial({color:COL[i%3],transparent:true,opacity:.34,depthWrite:false,blending:THREE.AdditiveBlending})); n.add(m); spots.push({m,u:rnd(i+7)*Math.PI*2,r:.2+rnd(i+90)*.8,s:(i%2?1:-1)*(.12+rnd(i+31)*.2)}); }
  const ball=new THREE.Mesh(new THREE.IcosahedronGeometry(.2,1),new THREE.MeshBasicMaterial({color:0xbfd4ff,wireframe:true})); ball.position.set(W/2,Math.min(HC-.25,3.3),appr*.4); n.add(ball);
  n.traverse(c=>{ if(c.isMesh||c.isPoints){ c.frustumCulled=false; c.renderOrder=2; } });
  return {group:n,mats,spots,ball,t:0,COL}; }
function neonTick(dt){ const N=C.neon; if(!COSMIC) return; N.t+=dt;
  N.mats.forEach((m,i)=>m.color.setHSL((N.t*.04+i/3)%1,1,.56)); N.ball.rotation.y+=dt*.7;
  const W=C.W; for(const s of N.spots){ const a=s.u+N.t*s.s; s.m.position.set(W/2+Math.cos(a)*s.r*W/2,.05,(Math.sin(a*1.3)*s.r*.5+.5)*(C.appr+C.len*.6)-C.len*.6); }
  if(typeof dirty!=='undefined') dirty=true; }
/* every material in the room gets a night twin while cosmic is on (the shared ones are left as they were) */
function setDark(on){ if(!C) return; C.neon.group.visible=on;
  if(!on){ if(C.dark){ for(const [mesh,day,night] of C.dark){ mesh.material=day; night.dispose(); } C.dark=null; } if(typeof dirty!=='undefined') dirty=true; return; }
  if(C.dark) return; C.dark=[]; const twins=new Map();
  C.g.traverse(o=>{ if(!o.isMesh||!o.material||Array.isArray(o.material)) return; for(let p=o;p&&p!==C.g;p=p.parent) if(p===C.neon.group) return;
    const day=o.material;
    if(o.isInstancedMesh&&day.isMeshBasicMaterial&&day.map&&day.side===THREE.DoubleSide){ let dim=twins.get(day); if(!dim){ dim=day.clone(); dim.color.setHex(0x17153a); twins.set(day,dim); } o.material=dim; C.dark.push([o,day,dim]); return; }   /* the store's ceiling panels */
    if(day.isMeshBasicMaterial&&day.map) return;                 /* the screens and lane numbers stay lit */
    if(day.isMeshBasicMaterial){ const gm=o.geometry; if(!gm.boundingBox) gm.computeBoundingBox();      /* only the ceiling lamps go out */
      if(o.isInstancedMesh||gm.boundingBox.min.y+o.position.y<C.HC-.2) return; }
    let night=twins.get(day); if(!night){ night=day.clone();
      if(day.userData.pin){ night.emissive.setHex(0xc4c8ff); night.color.setHex(0x8890ff); }
      else if(day.userData.ball){ night.emissive.setHex(0xffffff); night.emissiveMap=day.map; night.color.setHex(0x333333); }
      else { night.color.multiply(new THREE.Color(.16,.15,.34)); if(night.emissive){ night.emissive.multiplyScalar(.12); night.emissive.b+=.045; } if(night.emissiveIntensity!=null) night.emissiveIntensity*=.35; }
      twins.set(day,night); }
    o.material=night; C.dark.push([o,day,night]); }); }

/* ---------- the bowler: an original jointed figure; frame x right, y up, f forward (down the lane) ---------- */
function bowler(){
  const skin=lam(0xc98f6a,0x3a2418), shirt=lam(0xb3263a,0x2c0a10), pants=lam(0x2a3248,0x0b0d14), shoe=lam(0xe8e8e8,0x333333), hair=lam(0x3a281c,0x100a06);
  const group=new THREE.Group(), Y=new THREE.Vector3(0,1,0), V=new THREE.Vector3();
  const limb=(r0,r1,m)=>{ const c=new THREE.Mesh(new THREE.CylinderGeometry(r1,r0,1,10),m); group.add(c); return c; };
  const ballj=(r,m)=>{ const s=new THREE.Mesh(new THREE.SphereGeometry(r,14,10),m); group.add(s); return s; };
  const put=(c,a,b)=>{ V.set(b[0]-a[0],b[1]-a[1],-(b[2]-a[2])); const L=V.length()||1e-6; c.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,-(a[2]+b[2])/2); c.scale.set(1,L,1); c.quaternion.setFromUnitVectors(Y,V.multiplyScalar(1/L)); };
  const at=(s,p)=>s.position.set(p[0],p[1],-p[2]);
  const torso=limb(.13,.185,shirt), hips=ballj(.14,pants), chest=ballj(.185,shirt), neck=limb(.05,.05,skin), head=ballj(.115,skin), cap=ballj(.12,hair);
  const mk=()=>({up:limb(.075,.055,pants),lo:limb(.055,.04,pants),knee:ballj(.055,pants),foot:(()=>{ const f=new THREE.Mesh(new THREE.BoxGeometry(.11,.08,.27),shoe); group.add(f); return f; })()});
  const mka=()=>({up:limb(.055,.043,shirt),lo:limb(.04,.03,skin),el:ballj(.042,skin),sh:ballj(.065,shirt),hand:ballj(.045,skin)});
  const legs=[mk(),mk()], armz=[mka(),mka()];
  /* knee: the two-bone joint, bent forward */
  const knee=(hip,foot)=>{ const dx=foot[0]-hip[0], dy=foot[1]-hip[1], df=foot[2]-hip[2], d=Math.min(.9,hyp(dx,dy,df)), h=Math.sqrt(Math.max(0,.46*.46-d*d/4));
    const nf=-dy/(hyp(dy,df)||1), ny=df/(hyp(dy,df)||1); return [hip[0]+dx/2,hip[1]+dy/2+ny*h,hip[2]+df/2+nf*h]; };
  return {group,
    /* o: {hip, lean (rad), swing (rad, 0 = hanging, + forward), bend (elbow held, 0..1), bal (other arm out 0..1), lf, rf: feet [x,y,f]} */
    pose(o){ const P=[0,o.hip,0], Ch=[0,o.hip+.46*Math.cos(o.lean),.46*Math.sin(o.lean)], Hd=[0,Ch[1]+.3*Math.cos(o.lean*.5),Ch[2]+.3*Math.sin(o.lean*.5)];
      put(torso,P,Ch); at(hips,P); at(chest,Ch); put(neck,Ch,Hd); at(head,Hd); at(cap,[Hd[0],Hd[1]+.028,Hd[2]-.022]);
      [o.lf,o.rf].forEach((ft,i)=>{ const hip=[i?.1:-.1,o.hip-.03,0], k=knee(hip,ft), l=legs[i]; put(l.up,hip,k); put(l.lo,k,ft); at(l.knee,k); l.foot.position.set(ft[0],ft[1]+.02,-(ft[2]+.05)); });
      let hand=null;
      armz.forEach((a,i)=>{ const side=i?1:-1, sh=[side*.215,Ch[1]-.04,Ch[2]-.01]; let el, h;
        if(i){ const th=o.swing, u=[sh[0]+.01,sh[1]-.31*Math.cos(th*(1-o.bend*.6)),sh[2]+.31*Math.sin(th*(1-o.bend*.6))];
          const t2=th+o.bend*.9; h=[sh[0],u[1]-.33*Math.cos(t2),u[2]+.33*Math.sin(t2)]; el=u; hand=h; }
        else { const b=o.bal; el=[sh[0]-.24*b-.02,sh[1]-.28+b*.2,sh[2]+.04+(1-b)*.06]; h=[el[0]-.22*b,el[1]-.3+b*.29+(1-b)*.06,el[2]+(1-b)*.2]; }
        put(a.up,sh,el); put(a.lo,el,h); at(a.el,el); at(a.sh,sh); at(a.hand,h); });
      return hand; } }; }
/* the delivery, u 0..1: push away, four steps, backswing, slide and release at .75, follow through */
const KEYS=(t,k)=>{ if(t<=k[0][0]) return k[0][1]; for(let i=1;i<k.length;i++) if(t<=k[i][0]) return k[i-1][1]+(k[i][1]-k[i-1][1])*ease((t-k[i-1][0])/(k[i][0]-k[i-1][0])); return k[k.length-1][1]; };
const REL=.75, DUR=2.3;
const startF=()=>-Math.min(3.7,C.appr-.35);
function pose(u){
  const f0=startF(), f=KEYS(u,[[0,f0],[.12,f0+.05],[REL,-.5],[.86,-.34],[1,-.34]]);
  const walk=clamp((u-.1)/.52,0,1), ph=walk*Math.PI*4, gait=u>.1&&u<.62?1:0, slide=clamp((u-.6)/.16,0,1);
  const step=(i)=>{ const p=ph+(i?0:Math.PI); return [i?.1:-.1, gait*Math.max(0,Math.sin(p))*.13, -gait*Math.cos(p)*.3]; };
  let lf=step(0), rf=step(1);
  if(slide>0){ const s=ease(slide); lf=[lf[0]*(1-s)+-.02*s, lf[1]*(1-s), lf[2]*(1-s)+.38*s]; rf=[rf[0]*(1-s)+-.34*s, rf[1]*(1-s)+.14*s, rf[2]*(1-s)-.62*s]; }
  const hand=C.man.pose({
    hip:KEYS(u,[[0,.93],[.55,.9],[REL,.74],[1,.82]]),
    lean:KEYS(u,[[0,.14],[.35,.28],[.55,.5],[REL,.56],[1,.34]]),
    swing:KEYS(u,[[0,.35],[.16,1.05],[.34,0],[.55,-1.6],[.65,-.8],[REL,.3],[.88,2.1],[1,2.55]]),
    bend:KEYS(u,[[0,1],[.18,.25],[.32,0],[.82,0],[1,.35]]),
    bal:KEYS(u,[[0,0],[.3,.5],[REL,1],[1,.8]]),
    lf,rf});
  const bx=C.lx()+C.line-.215;
  C.man.group.position.set(bx,.035,-f);
  return {f,hand:[bx+hand[0],.035+hand[1],f+hand[2]]}; }

/* ---------- where things are ---------- */
/* lane coordinates (X across from the bank's left end, Y down-lane from the foul line) <-> the building's metres */
const toRoom=(X,Y)=>{ const {O,R,F}=C.L; return [O[0]+R[0]*X+F[0]*Y, O[1]+R[1]*X+F[1]*Y]; };
const toLane=(x,y)=>{ const {O,R,F}=C.L, dx=x-O[0], dy=y-O[1]; return [dx*R[0]+dy*R[1], dx*F[0]+dy*F[1]]; };
const nearLane=X=>{ let b=0; C.L.lanes.forEach((l,i)=>{ if(Math.abs(l.x-X)<Math.abs(C.L.lanes[b].x-X)) b=i; }); return b; };
function setLane(i){ C.lane=clamp(i,0,C.L.lanes.length-1); const l=C.L.lanes[C.lane], o=new THREE.Object3D();
  for(let k=0;k<C.L.lanes.length*10;k++){ const li=Math.floor(k/10), q=C.spots[k%10]; o.position.set(C.L.lanes[li].x+q[0],.034,-q[1]); o.scale.setScalar(li===C.lane&&C.mode==='play'?0:1); o.updateMatrix(); C.still.setMatrixAt(k,o.matrix); }
  C.still.instanceMatrix.needsUpdate=true;
  C.tvs.forEach((t,p)=>{ if(t) t.visible=true; });
  if(C.mode==='play'||TV.frame){ const t=C.tvs[l.pair]; if(t){ t.visible=false; C.big.position.copy(t.position); C.big.visible=true; } } else C.big.visible=false; }

/* ---------- the game ---------- */
const OPT={players:1,bumpers:false};
const newGame=()=>({players:Array.from({length:OPT.players},()=>({rolls:[],ball:0})),turn:0,bumpers:OPT.bumpers,over:false});
const sheetOf=i=>CORE.sheet(C.game.players[i].rolls);
function rack(){ C.up=Array(10).fill(true); showPins(null); }
function showPins(sim){ const l=C.L.lanes[C.lane], Q=new THREE.Quaternion(), ax=new THREE.Vector3();
  C.live.forEach((m,i)=>{ const p=sim&&sim.pins[i];
    if(p&&!p.gone){ if(p.up){ m.visible=true; m.quaternion.identity(); m.position.set(l.x+p.x,.034,-p.y); }
        else { const k=ease(p.t/.22), dx=Math.cos(p.a), dy=Math.sin(p.a); ax.set(-dy,0,-dx); Q.setFromAxisAngle(ax,k*Math.PI/2); m.quaternion.copy(Q);
          m.visible=p.y<C.deck+.25; const inG=Math.abs(p.x)>D.W/2; m.position.set(l.x+p.x-dx*.19*k,(inG?.015:.034)+.058*k,-(p.y-dy*.19*k)); } }
    else if(sim){ m.visible=false; }
    else { m.visible=C.up[i]; m.quaternion.identity(); m.position.set(l.x+C.spots[i][0],.034,-C.spots[i][1]); } }); }
function start(){ if(!C) return; C.game=newGame(); KEPT.set(C.key,C.game); stepUp(); }
function stepUp(){ if(!C||!C.game) return; C.mode='play'; setLane(C.lane); if(!C.up) rack(); else showPins(null); aimState();
  const f=window.WALK&&WALK.fpv; if(f){ if(C.fov0==null) C.fov0=f.fov; f.fov=52; } paintTV(); }
function aimState(){ C.st='aim'; C.t=0; C.sim=null; C.aimA=0; C.armed=false; C.ball.visible=true; C.man.group.visible=true; C.aim.visible=true; C.sweep.visible=false;
  const c=BALLC[C.game.turn%4]; if(C.bm.userData.c!==c){ setDark(false); C.bm.map.dispose(); C.bm.map=ballTex(c); C.bm.userData.c=c; C.bm.needsUpdate=true; } }
function leave(){ if(!C) return; rollSound(0);
  if(C.fov0!=null&&window.WALK&&WALK.fpv){ WALK.fpv.fov=C.fov0; C.fov0=null; if(typeof LOOK!=='undefined') LOOK.pitch=0; }
  const was=C.mode; C.mode='off'; document.body.classList.remove('bowling'); C.man.group.visible=C.aim.visible=C.ball.visible=C.sweep.visible=false; C.live.forEach(m=>m.visible=false);
  C.sim=null; C.st='aim'; setLane(C.lane); closePanel(); return was; }
/* step back off the lane, to where you can walk again */
function stepBack(){ if(!C) return; const X=C.L.lanes[C.lane].x, p=toRoom(X,-C.appr-.15); if(C.mode==='play'&&inP(C.rec.p,p[0],p[1])) place(X,-C.appr-.15); leave(); }
function place(X,Y){ const p=toRoom(X,Y); if(!inP(C.rec.p,p[0],p[1])) return false; S.lng=C.rec.cx+p[0]/C.rec.kx; S.lat=C.rec.cy+p[1]/C.rec.ky; return true; }

function deliver(q,err){ const rnd=()=>Math.random()-.5;
  C.st='go'; C.t=0; C.aim.visible=false; C.q=q;
  C.shot={speed:4.8+q*4.2+rnd()*.15, aim:C.aimA+err*.05+rnd()*.004, x0:C.line+err*.12+rnd()*.012, hook:C.hook}; }
function scoreBall(){
  const G=C.game, i=G.turn, P=G.players[i], before=sheetOf(i), was=C.up.filter(Boolean).length;
  const up=C.sim.pins.map(p=>!p.gone&&p.up), down=was-up.filter(Boolean).length, gutter=C.sim.ball.gutter&&!C.sim.ball.hitPin;
  P.rolls.push(down); const after=sheetOf(i), strike=was===10&&down===10&&(before.fresh), spare=!strike&&!before.fresh&&down===was&&was>0;
  if(window.SPORTS&&SPORTS.bowlBall) SPORTS.bowlBall({pins:down,strike,spare,gutter});
  C.note=strike?'STRIKE!':spare?'SPARE!':gutter?'Gutter ball':down?down+(down===1?' pin':' pins'):'Missed'; C.noteT=2.6; toast('🎳 '+C.note,1500); if(strike||spare) fanfare();
  C.next={up:after.fresh?Array(10).fill(true):up,over:after.done||after.frame!==before.frame};
  if(after.done&&window.SPORTS&&SPORTS.bowlGame) SPORTS.bowlGame(after.total);
  paintTV(); }
function nextTurn(){ const G=C.game; C.up=C.next.up;
  if(C.next.over){ C.up=Array(10).fill(true); let n=G.turn; for(let k=0;k<G.players.length;k++){ n=(n+1)%G.players.length; if(!sheetOf(n).done) break; }
    G.turn=n; if(G.players.every((p,i)=>sheetOf(i).done)) G.over=true; }
  showPins(null);
  if(G.over){ C.st='over'; C.ball.visible=false; C.man.group.visible=true; C.aim.visible=false; C.sweep.visible=false; C.sim=null; const T=G.players.map((p,i)=>sheetOf(i).total), best=Math.max(...T);
    toast(G.players.length>1?'🎳 Player '+(T.indexOf(best)+1)+' wins with '+best:'🎳 Game over: '+best,3200); }
  else aimState();
  paintTV(); }

/* ---------- the score ---------- */
function lines(){ const G=C.game, out=[];
  G.players.forEach((p,i)=>{ const s=sheetOf(i), from=Math.max(0,Math.min(s.frame-4,5));
    out.push((G.players.length>1?(i===G.turn&&!G.over?'▶ ':'  ')+'P'+(i+1)+'  ':'')+s.frames.slice(from,from+5).map((f,k)=>(from+k+1)+':'+(f.marks.join(' ')||'·')).join('  ')+'   = '+s.total); });
  return out; }
function paintTV(){ if(!C) return; const x=C.tvc.getContext('2d'), W=640, H=360;
  const gr=x.createLinearGradient(0,0,0,H); gr.addColorStop(0,'#101a3c'); gr.addColorStop(1,'#2a0f46'); x.fillStyle=gr; x.fillRect(0,0,W,H); x.textAlign='center'; x.textBaseline='middle';
  const G=C.game, big=C.noteT>0&&C.note;
  if(big){ x.fillStyle=/STRIKE|SPARE/.test(C.note)?'#ffd23f':'#ffffff'; x.font='bold '+(/STRIKE|SPARE/.test(C.note)?130:78)+'px Arial'; x.fillText(C.note,W/2,H/2); }
  else if(!G){ x.fillStyle='#ffd23f'; x.font='bold 96px Arial'; x.fillText('BOWLING',W/2,120); x.fillStyle='#fff'; x.font='36px Arial'; x.fillText(C.L.lanes.length+' lanes  ·  step up and bowl',W/2,230); }
  else { x.fillStyle='#ffd23f'; x.font='bold 30px Arial'; x.fillText('LANE '+(C.lane+1)+(G.over?'  ·  FINAL':''),W/2,26);
    const rows=G.players.length, rh=Math.min(120,(H-52)/rows), cw=(W-44-72)/10;
    G.players.forEach((p,i)=>{ const s=sheetOf(i), y=50+i*rh; x.fillStyle=i===G.turn&&!G.over?'rgba(53,214,255,.22)':'rgba(255,255,255,.07)'; x.fillRect(6,y,W-12,rh-6);
      x.fillStyle='#fff'; x.font='bold 24px Arial'; x.fillText('P'+(i+1),24,y+rh/2-3);
      s.frames.forEach((f,k)=>{ const fx=44+k*cw; x.strokeStyle='rgba(255,255,255,.35)'; x.lineWidth=1; x.strokeRect(fx,y+4,cw-3,rh-14);
        x.fillStyle='#9fe8ff'; x.font='bold '+(k===9?15:19)+'px Arial'; x.fillText(f.marks.join(' '),fx+cw/2-1,y+rh*.28);
        if(f.total!=null){ x.fillStyle='#fff'; x.font='bold 20px Arial'; x.fillText(String(f.total),fx+cw/2-1,y+rh*.66); } });
      x.fillStyle='#ffd23f'; x.font='bold 30px Arial'; x.fillText(String(s.total),W-36,y+rh/2-3); }); }
  C.tvt.needsUpdate=true; if(typeof dirty!=='undefined') dirty=true; }

/* ---------- YouTube on the big TV: the player is a page element laid over the screen, so it is bent to match it ---------- */
const TV={frame:null,box:null};
function playTV(id,list){ stopTV(); if(!C||(!id&&!list)) return;
  const d=document.createElement('div'); d.style.cssText='position:fixed;left:0;top:0;width:640px;height:360px;transform-origin:0 0;z-index:8;background:#000;pointer-events:none;visibility:hidden';
  const f=document.createElement('iframe'); f.allow='autoplay; encrypted-media; fullscreen'; f.referrerPolicy='strict-origin-when-cross-origin'; f.style.cssText='width:100%;height:100%;border:0;display:block';
  const q='autoplay=1&playsinline=1&rel=0&controls=0&origin='+encodeURIComponent(location.origin);
  f.src=list&&!id?'https://www.youtube-nocookie.com/embed/videoseries?list='+list+'&'+q:'https://www.youtube-nocookie.com/embed/'+id+'?'+(list?'list='+list+'&':'')+q;
  d.appendChild(f); document.body.appendChild(d); TV.box=d; TV.frame=f; if(window.MUSIC&&MUSIC.pause) MUSIC.pause(); setLane(C.lane); }
function stopTV(){ if(TV.box) TV.box.remove(); TV.box=TV.frame=null; if(C) setLane(C.lane); }
/* the 3x3 map taking the box's corners onto the four screen points, as a CSS matrix3d */
function warp(w,h,p){ const [[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=p, dx1=x1-x2, dx2=x3-x2, dx3=x0-x1+x2-x3, dy1=y1-y2, dy2=y3-y2, dy3=y0-y1+y2-y3, den=dx1*dy2-dx2*dy1;
  if(Math.abs(den)<1e-6) return null; const g=(dx3*dy2-dx2*dy3)/den, k=(dx1*dy3-dx3*dy1)/den;
  const a=x1-x0+g*x1, b=x3-x0+k*x3, d=y1-y0+g*y1, e=y3-y0+k*y3;
  return `matrix3d(${a/w},${d/w},0,${g/w},${b/h},${e/h},0,${k/h},0,0,1,0,${x0},${y0},0,1)`; }
function trackTV(){ if(!TV.box) return; let css=null;
  if(C&&C.big.visible){ C.big.updateWorldMatrix(true,false); camera.updateMatrixWorld();
    const P=[[-1.2,.675],[1.2,.675],[1.2,-.675],[-1.2,-.675]].map(([x,y])=>{ const v=new THREE.Vector3(x,y,.045).applyMatrix4(C.big.matrixWorld).applyMatrix4(camera.matrixWorldInverse); if(v.z>-camera.near) return null; v.applyMatrix4(camera.projectionMatrix); return [(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]; });
    if(P.every(Boolean)) css=warp(640,360,P); }
  TV.box.style.visibility=css?'visible':'hidden'; if(css) TV.box.style.transform=css; }
/* the TV's remote: paste a link, or pick one the car has played */
const panel=document.createElement('div');
panel.style.cssText='position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:45;display:none;width:min(92vw,360px);box-sizing:border-box;background:rgba(15,23,42,.97);color:#f8fafc;border-radius:14px;padding:12px;font:14px system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.5)';
document.body.appendChild(panel);
for(const t of ['pointerdown','click','touchstart','wheel']) panel.addEventListener(t,e=>e.stopPropagation(),{passive:true});
function closePanel(){ panel.style.display='none'; panel.textContent=''; }
function openPanel(){
  panel.textContent=''; panel.style.display='block';
  const el=(tag,css,txt)=>{ const e=document.createElement(tag); if(css) e.style.cssText=css; if(txt) e.textContent=txt; panel.appendChild(e); return e; };
  const BTN='display:block;width:100%;text-align:left;margin-top:6px;padding:9px 10px;border:0;border-radius:9px;background:rgba(255,255,255,.1);color:#fff;font:14px system-ui;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
  el('div','font-weight:700','📺 Lane TV');
  const inp=el('input','width:100%;box-sizing:border-box;margin-top:8px;padding:9px;border-radius:9px;border:0;font:14px system-ui'); inp.placeholder='Paste a YouTube link';
  const go=()=>{ const T=window.TUBE; if(!T) return; const id=T.idOf(inp.value), list=T.listOf(inp.value); if(!id&&!list){ toast('That is not a YouTube link',1800); return; } playTV(id,list); closePanel(); };
  inp.addEventListener('keydown',e=>{ if(e.key==='Enter'){ e.preventDefault(); go(); } });
  el('button',BTN,'▶ Play this link').onclick=go;
  let recent=[]; try{ recent=JSON.parse(localStorage.getItem('ydTubeRecent')||'[]'); }catch(e){}
  for(const o of recent.slice(0,5)) if(o&&(o.id||o.list)) el('button',BTN,(o.list?'▤ ':'▶ ')+(o.title||o.id||'Playlist')).onclick=()=>{ playTV(o.id,o.list); closePanel(); };
  if(TV.box) el('button',BTN,'⏹ Turn the video off').onclick=()=>{ stopTV(); closePanel(); };
  el('button',BTN,'Close').onclick=closePanel; }

/* ---------- sounds (synthesized) ----------
   One bus with a short room echo. Rolling: the rumble of the ball on the boards with a thump each turn, brighter and louder
   the faster it goes. A hit: the crack of ball on pin, then each pin's hollow wooden knock and the scatter after it. */
let ac=null, bus=null, roll=null, noise=null;
const actx=()=>{ try{ const A=window.AudioContext||window.webkitAudioContext; if(!A) return null; if(!ac) ac=new A(); if(ac.state==='suspended') ac.resume(); return ac; }catch(e){ return null; } };
function noiseBuf(c){ if(noise&&noise.sampleRate===c.sampleRate) return noise; const b=c.createBuffer(1,c.sampleRate*2,c.sampleRate), d=b.getChannelData(0); for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1; return noise=b; }
function out(c){ if(bus&&bus.c===c) return bus.in;
  const inp=c.createGain(), comp=c.createDynamicsCompressor(), rev=c.createConvolver(), wet=c.createGain();
  const ir=c.createBuffer(2,Math.ceil(c.sampleRate*.9),c.sampleRate); for(let ch=0;ch<2;ch++){ const d=ir.getChannelData(ch); for(let i=0;i<d.length;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,3.2); }
  rev.buffer=ir; wet.gain.value=.22; comp.threshold.value=-14; comp.ratio.value=4; inp.connect(comp); inp.connect(rev); rev.connect(wet); wet.connect(comp); comp.connect(c.destination);
  bus={c,in:inp}; return inp; }
const gainTo=(c,v)=>{ const g=c.createGain(); g.gain.value=v; g.connect(out(c)); return g; };
function burst(c,t,dur,vol,type,f,q){ const s=c.createBufferSource(), fl=c.createBiquadFilter(), g=c.createGain(); s.buffer=noiseBuf(c); fl.type=type; fl.frequency.value=f; fl.Q.value=q||1;
  g.gain.setValueAtTime(vol,t); g.gain.exponentialRampToValueAtTime(.0005,t+dur); s.connect(fl); fl.connect(g); g.connect(out(c)); s.start(t,Math.random()*1.5); s.stop(t+dur+.02); }
function ping(c,t,f,f2,dur,vol,type){ const o=c.createOscillator(), g=c.createGain(); o.type=type||'sine'; o.frequency.setValueAtTime(f,t); o.frequency.exponentialRampToValueAtTime(f2,t+dur);
  g.gain.setValueAtTime(vol,t); g.gain.exponentialRampToValueAtTime(.0005,t+dur); o.connect(g); g.connect(out(c)); o.start(t); o.stop(t+dur+.02); }
/* v 0..1: how fast it's going (0 stops); gutter: hollow and rattly */
function rollSound(v,gutter){ const c=v?actx():ac; if(!c) return;
  if(v&&!roll){ const src=[], g=gainTo(c,0), mk=(type,f,q,vol)=>{ const s=c.createBufferSource(), fl=c.createBiquadFilter(), gn=c.createGain(); s.buffer=noiseBuf(c); s.loop=true; fl.type=type; fl.frequency.value=f; fl.Q.value=q; gn.gain.value=vol; s.connect(fl); fl.connect(gn); gn.connect(g); s.start(); src.push(s); return {fl,gn}; };
    const low=mk('lowpass',170,.8,1.5), wood=mk('bandpass',420,2.5,.55), hiss=mk('bandpass',2400,.8,.06);
    const lfo=c.createOscillator(), depth=c.createGain(); lfo.type='sine'; depth.gain.value=.35; lfo.connect(depth); depth.connect(low.gn.gain); depth.connect(wood.gn.gain); lfo.start(); src.push(lfo);
    roll={g,src,low,wood,lfo}; }
  if(!roll) return; const t=c.currentTime;
  if(!v){ const r=roll; roll=null; r.g.gain.setTargetAtTime(0,t,.05); for(const s of r.src) try{ s.stop(t+.4); }catch(e){} return; }
  roll.g.gain.setTargetAtTime(.12+v*.5,t,.08); roll.lfo.frequency.setTargetAtTime(gutter?17:4+v*14,t,.1);
  roll.low.fl.frequency.setTargetAtTime(gutter?330:130+v*170,t,.1); roll.wood.fl.frequency.setTargetAtTime(gutter?900:330+v*330,t,.1); }
function thud(){ const c=actx(); if(!c) return; const t=c.currentTime; ping(c,t,150,55,.18,.55); burst(c,t,.09,.3,'lowpass',420); }
function gutterDrop(){ const c=actx(); if(!c) return; const t=c.currentTime; ping(c,t,210,90,.2,.4,'triangle'); ping(c,t+.11,190,100,.14,.22,'triangle'); burst(c,t,.12,.25,'bandpass',700,3); }
/* n: how many pins went before this one in the same ball */
function clack(n){ const c=actx(); if(!c) return; const t=c.currentTime+Math.random()*.035, v=clamp(1-n*.06,.4,1), k=.85+Math.random()*.35;
  if(!n){ burst(c,t,.05,.9,'highpass',1800); burst(c,t,.35,.55,'bandpass',1100,.7); ping(c,t,190,70,.22,.5);
    for(let i=0;i<14;i++) burst(c,t+.05+Math.random()*.7,.05,.1+Math.random()*.16,'bandpass',900+Math.random()*2200,6); }   /* the crash and the scatter */
  burst(c,t,.02,.45*v,'highpass',2500);
  for(const [f,a,d] of [[610,.26,.11],[1370,.17,.07],[2240,.09,.05],[3550,.05,.03]]) ping(c,t,f*k,f*k*.97,d,a*v,'triangle');
  burst(c,t,.09,.3*v,'bandpass',760*k,9); }
function sweepSound(){ const c=actx(); if(!c) return; const t=c.currentTime; ping(c,t,95,80,.5,.14,'square'); burst(c,t+.35,.7,.12,'bandpass',520,2);
  for(let i=0;i<8;i++) burst(c,t+.5+Math.random()*.7,.06,.14,'bandpass',800+Math.random()*900,8); }
function fanfare(){ const c=actx(); if(!c) return; [523,659,784,1047].forEach((f,i)=>ping(c,c.currentTime+.25+i*.09,f,f,.3,.1,'triangle')); }

/* ---------- each frame (js/enh/playkit.js, on foot in first person) ---------- */
const dz=v=>Math.abs(v||0)<.14?0:(v-Math.sign(v)*.14)/.86;
/* which gamepad is in use, its D-pad and sticks */
function padIn(){ const L=window.CTRL&&CTRL.live; if(!L||performance.now()-L.t>600) return null;
  let hat=0; if(L.kind==='wheel'){ const i=L.axes.findIndex(v=>Math.abs(v)>1.05); if(i>=0) C.hatAx=i; const v=C.hatAx!=null?L.axes[C.hatAx]:null;
      if(v!=null&&v>=-1.05&&v<=1.05){ const k=Math.round((v+1)*3.5)&7; hat=Math.round(Math.sin(k*Math.PI/4)); } }
  return {kind:L.kind,hat,lx:L.axes[0]||0,rx:L.axes[2]||0}; }
function controls(dt){
  const K=window.CTRL; if(!K) return; const held=id=>K.held(id), P=padIn();
  let feet=(held('steerR')?1:0)-(held('steerL')?1:0), turn=(held('bowlAimR')?1:0)-(held('bowlAimL')?1:0);
  if(P&&P.kind==='pad'){ feet+=dz(P.lx); turn+=dz(P.rx); }
  if(P&&P.kind==='wheel'){ feet+=P.hat; if(C.wheel!=null&&Math.abs(P.lx-C.wheel)>.004) C.aimA=clamp(P.lx*3,-1,1)*AIMMAX; C.wheel=P.lx; }
  C.line=clamp(C.line+feet*.45*dt,-.48,.48); C.aimA=clamp(C.aimA+turn*.045*dt,-AIMMAX,AIMMAX);
  for(const [id,d] of [['bowlHookL',-1],['bowlHookR',1]]){ const h=held(id); if(h&&!C.was[id]) nudgeHook(d); C.was[id]=h; } }
const nudgeHook=d=>{ C.hook=clamp(Math.round((C.hook+d*.2)*5)/5,-1,1); };
function camera_(dt,f){ /* over your bowler's left shoulder; after the release, down the lane after the ball */
  const x=C.lx()+C.line, b=C.sim&&C.sim.ball;
  let cx=x-1.05, cy=Math.max(f-3,-C.appr-C.L.behind+.35), look=C.len, pitch=-13;
  if(b){ const k=ease((C.t-.15)/1.1); cy=Math.max(cy,Math.min(C.len-5.2,b.y-3.2))*k+cy*(1-k); cx+=(C.lx()-.1-cx)*k; pitch=-13-k*7; }
  C.cam=C.cam||[cx,cy]; const s=1-Math.exp(-dt*(b?7:5)); C.cam[0]+=(cx-C.cam[0])*s; C.cam[1]+=(cy-C.cam[1])*s;
  for(let k=0;k<12&&!place(C.cam[0],C.cam[1]);k++) C.cam[1]+=.25;
  const t=toRoom(C.lx()+(x-C.lx())*.3,look), c=toRoom(C.cam[0],C.cam[1]);
  S.hdg=(Math.atan2(t[0]-c[0],t[1]-c[1])*180/Math.PI+360)%360; LOOK.yaw=0; LOOK.pitch=pitch; }
function step(dt,rec,me,io){
  if(!C) return null;
  if(!me||!rec||rec.key!==C.key){ document.body.classList.remove('bowling'); if(C.mode!=='off') leave(); if(TV.box) TV.box.style.visibility='hidden'; return null; }
  C.me=me; trackTV();
  document.body.classList.toggle('bowling',C.mode!=='off');
  if(COSMIC&&!C.dark) setDark(true); neonTick(dt);
  if(C.noteT>0){ C.noteT-=dt; if(C.noteT<=0) paintTV(); }
  const [X,Y]=toLane(me.x,me.y);
  const near=X>-1&&X<C.W+1&&Y<.6&&Y>-C.appr-Math.min(3,C.L.behind)+(C.zone?0:-.5);
  const cosBtn={t:COSMIC?'🌌 Cosmic: on':'🌌 Cosmic: off',f:toggleCosmic};
  const tvBtn={t:'📺 TV',f:()=>panel.style.display==='block'?closePanel():openPanel()};
  if(C.mode!=='play'){
    if(C.mode==='menu'&&!near){ C.mode='off'; }
    if(C.mode==='off'){
      if(!near) return TV.box||panel.style.display==='block'?{hud:'',buttons:[tvBtn],power:null}:null;
      C.lane=nearLane(X);
      const b=[{t:'🎳 Bowl (Enter)',f:()=>{ C.mode='menu'; },go:true},cosBtn,tvBtn]; if(C.game&&!C.game.over) b.push({t:'Resume game',f:stepUp});
      return {hud:'🎳 Lane '+(C.lane+1)+' of '+C.L.lanes.length+(C.game?'\n'+lines().join('\n'):''),buttons:b,power:null}; }
    return {hud:'🎳 Lane '+(C.lane+1)+' · new game',buttons:[{t:'Players: '+OPT.players+' ⇄',f:()=>{ OPT.players=OPT.players%4+1; }},{t:'Bumpers: '+(OPT.bumpers?'on':'off'),f:()=>{ OPT.bumpers=!OPT.bumpers; }},
      cosBtn,{t:'Start',f:start,go:true},{t:'Cancel',f:()=>{ C.mode='off'; }}],power:null}; }
  /* bowling: you're planted; the view is yours to aim with */
  const G=C.game; C.t+=dt; let f=startF(), power=null, sweet=.75;
  const gas=typeof S.gas==='number'?S.gas:0, keys=window.CTRL&&CTRL.keys, pedal=padIn()&&!(keys&&(keys.has('KeyW')||keys.has('ArrowUp')))?gas:0;
  if(pedal<.06&&!io.held) C.armed=true;
  if(C.st==='aim'){ controls(dt); const p=pose(0); f=p.f; ballAt(p.hand);
    drawGuide();
    if(C.armed&&pedal>.15){ C.st='pedal'; C.peak=pedal; C.t=0; }
    else if(C.armed&&io.down){ C.st='charge'; C.t=0; } }
  else if(C.st==='charge'){ controls(dt); const p=pose(0); f=p.f; ballAt(p.hand); drawGuide();
    C.q=PLAY.pingpong(C.t,1.2); power=C.q; if(io.up){ const off=C.q-sweet; deliver(C.q,Math.abs(off)<.06?0:off-Math.sign(off)*.06); } }
  else if(C.st==='pedal'){ controls(dt); const p=pose(0); f=p.f; ballAt(p.hand); drawGuide();
    C.peak=Math.max(C.peak,pedal); power=C.peak; sweet=.8; if(pedal<.06) deliver(C.peak,0); }
  else if(C.st==='go'||C.st==='roll'){
    const u=clamp((C.st==='go'?C.t:DUR*REL+C.t)/DUR,0,1), p=pose(u); f=p.f;
    if(C.st==='go'){ ballAt(p.hand); if(u>=REL){ C.st='roll'; C.t=0; C.sim=CORE.newBall({speed:C.shot.speed,aim:C.shot.aim,x0:C.shot.x0,hook:C.shot.hook,up:C.up,len:C.len,bumpers:G.bumpers}); C.heard=0; C.gut=false; thud(); } }
    else { const Sm=C.sim, n=Math.max(1,Math.ceil(dt*600)); for(let k=0;k<n&&!Sm.over;k++) CORE.step(Sm,Math.min(dt,.05)/n);
      const b=Sm.ball; C.ball.visible=!b.out; C.ball.position.set(C.lx()+b.x,(b.gutter?.02:.034)+D.BALL_R,-b.y); C.ball.rotation.x-=b.vy*dt/D.BALL_R; C.ball.rotation.z-=Sm.hook*dt*7;
      rollSound(b.out?0:b.gutter?.3:clamp(b.vy/9,.15,1),b.gutter); if(b.gutter&&!C.gut){ C.gut=true; gutterDrop(); }
      for(;C.heard<Sm.hits.length;C.heard++) clack(C.heard);
      showPins(Sm); if(Sm.over){ rollSound(0); sweepSound(); C.st='sweep'; C.t=0; scoreBall(); } } }
  else if(C.st==='sweep'){ pose(1); f=-.34; const k=C.t/1.9, l=C.L.lanes[C.lane];
    C.sweep.visible=true; const drop=ease(k/.2)*(1-ease((k-.8)/.2)), along=ease((k-.3)/.45);
    C.sweep.position.set(l.x,.62-drop*.52,-(C.len-.42+along*1.2));
    if(k>.55&&!C.swept){ C.swept=true; C.sim.pins.forEach((p,i)=>{ if(!p.up) C.live[i].visible=false; }); }
    if(k>=1){ C.swept=false; C.sweep.visible=false; C.cam=null; nextTurn(); } }
  else { pose(0); f=startF(); }
  if(C.mode==='play') camera_(dt,f);
  if(typeof dirty!=='undefined') dirty=true;
  const who=G.players.length>1?'Player '+(G.turn+1)+' · ':'', s=sheetOf(G.turn);
  const head='🎳 Lane '+(C.lane+1)+(G.bumpers?' · bumpers':'')+(G.over?' · final':' · '+who+'frame '+(s.frame+1)+', ball '+(s.ball+1));
  const tip=C.st==='aim'?(C.noteT>0?C.note+'\n':'Move, aim, then hold to swing\n')+setup():C.st==='charge'?'Let go in the green':C.st==='pedal'?'Lift off the pedal to bowl':C.noteT>0?C.note:'';
  const hud=head+'\n'+lines().join('\n')+(tip?'\n'+tip:'');
  let buttons;
  if(G.over) buttons=[{t:'Play again',f:start,go:true},{t:'New setup',f:()=>{ leave(); C.mode='menu'; }},cosBtn,tvBtn,{t:'Step back',f:stepBack}];
  else if(C.st!=='aim'&&C.st!=='charge'&&C.st!=='pedal') buttons=[tvBtn,{t:'Step back',f:stepBack}];
  else buttons=[{t:'🎳 Hold to bowl (Space)',hold:true,go:true},{t:'◀ Feet',f:()=>{ C.line=clamp(C.line-.08,-.48,.48); }},{t:'Feet ▶',f:()=>{ C.line=clamp(C.line+.08,-.48,.48); }},
    {t:'↶ Aim',f:()=>{ C.aimA=clamp(C.aimA-AIMU,-AIMMAX,AIMMAX); }},{t:'Aim ↷',f:()=>{ C.aimA=clamp(C.aimA+AIMU,-AIMMAX,AIMMAX); }},
    {t:'Hook ◀',f:()=>nudgeHook(-1)},{t:'Hook ▶',f:()=>nudgeHook(1)},cosBtn,tvBtn,{t:'Step back',f:stepBack}];
  return {hud,buttons,power,sweet}; }
function ballAt(h){ C.ball.visible=true; C.ball.position.set(h[0],h[1]-.06,-(h[2]+.03)); }
function act(){ if(!C||!C.me) return false;
  if(C.mode==='play'){ stepBack(); return true; }
  if(C.mode==='menu'){ start(); return true; }
  const [X,Y]=toLane(C.me.x,C.me.y); if(!(X>-1&&X<C.W+1&&Y<.6&&Y>-C.appr-Math.min(3,C.L.behind)-.5)) return false;
  C.lane=nearLane(X); if(C.game&&!C.game.over) stepUp(); else C.mode='menu'; return true; }
/* the lanes, the pit and the seats are solid to walk into */
function blocks(rec,a,b){ if(!C||!rec||rec.key!==C.key) return false;
  const at=q=>toLane((q[1]-rec.cx)*rec.kx,(q[0]-rec.cy)*rec.ky), bad=([X,Y])=>(X>-.1&&X<C.W+.1&&Y>-.05&&Y<C.deck+1)||C.obs.some(o=>X>o[0]&&X<o[2]&&Y>o[1]&&Y<o[3]);
  return bad(at(b))&&!bad(at(a)); }
PLAY.register({step,drop,leave:()=>{ if(C){ leave(); stopTV(); } },act,blocks,locked:()=>!!(C&&C.mode==='play')});

/* ====================================================================================================================
   outside: the signs */
const FONT={B:['11110','10001','10001','11110','10001','10001','11110'],O:['01110','10001','10001','10001','10001','10001','01110'],
  W:['10001','10001','10001','10101','10101','11011','10001'],L:['10000','10000','10000','10000','10000','10000','11111'],
  I:['11111','00100','00100','00100','00100','00100','11111'],N:['10001','11001','10101','10011','10001','10001','10001'],G:['01110','10001','10000','10111','10001','10001','01110']};
function signFor(out,r){
  let d=null, bs=-1e9; for(const q of r.doors||[]){ if(q.shared) continue; const a=r.p[q.ei], b=r.p[(q.ei+1)%r.p.length], sc=hyp(q.x1-q.x0,q.y1-q.y0)*3+hyp(b[0]-a[0],b[1]-a[1]); if(sc>bs){ bs=sc; d=q; } }
  let ei=d?d.ei:0; if(!d){ let bl=0; r.p.forEach((a,i)=>{ const b=r.p[(i+1)%r.p.length], L=hyp(b[0]-a[0],b[1]-a[1]); if(L>bl){ bl=L; ei=i; } }); }
  const a=r.p[ei], b=r.p[(ei+1)%r.p.length], EL=hyp(b[0]-a[0],b[1]-a[1])||1, ux=(b[0]-a[0])/EL, uy=(b[1]-a[1])/EL;
  let nx=uy, ny=-ux; const mx=(a[0]+b[0])/2, my=(a[1]+b[1])/2; if(inP(r.p,mx+nx*.3,my+ny*.3)){ nx=-nx; ny=-ny; }
  const rx=-ny, ry=nx;                                   /* to your right as you face the wall */
  const frame=(cx,cy)=>{ const ll=(s,o)=>[+(r.cx+(cx+rx*s+nx*o)/r.kx).toFixed(7),+(r.cy+(cy+ry*s+ny*o)/r.ky).toFixed(7)];
    const poly=(ring,bz,h,c)=>{ ring.push(ring[0]); out.push({type:'Feature',properties:{c,b:+bz.toFixed(2),h:+h.toFixed(2)},geometry:{type:'Polygon',coordinates:[ring]}}); };
    return {box:(s0,s1,o0,o1,bz,h,c)=>poly([ll(s0,o0),ll(s1,o0),ll(s1,o1),ll(s0,o1)],bz,h,c),
      disc:(s,o,rr,bz,h,c,deep)=>{ const ring=[]; for(let i=0;i<14;i++){ const t=i/14*Math.PI*2; ring.push(ll(s+Math.cos(t)*rr,o+Math.sin(t)*rr*(deep||1))); } poly(ring,bz,h,c); }}; };
  const word=(F,text,s,o,base,px,col)=>{ const tw=(text.length*6-1)*px; for(let k=0;k<text.length;k++){ const g=FONT[text[k]]; if(!g) continue; const x0=s-tw/2+k*6*px;
      for(let row=0;row<7;row++){ let c=0; while(c<5){ if(g[row][c]!=='1'){ c++; continue; } let e=c; while(e<5&&g[row][e]==='1') e++; F.box(x0+c*px,x0+e*px,o,o+.09,base+(6-row)*px,base+(7-row)*px,col); c=e; } } } };
  const pin=(F,s,o,base,H,deep)=>{ const n=26; for(let i=0;i<n;i++){ const y=(i+.5)/n*D.PIN_H; let j=1; while(j<PROF.length-1&&PROF[j][1]<y) j++; const p=PROF[j-1], q=PROF[j], rr=p[0]+(q[0]-p[0])*clamp((y-p[1])/(q[1]-p[1]||1),0,1);
      const red=(i===17||i===19); F.disc(s,o,Math.max(.01,rr)*H/D.PIN_H,base+i*H/n,base+(i+1)*H/n,red?'#c8102e':'#f7f4ec',deep); } };
  const ball=(F,s,o,base,R)=>{ const n=16; for(let i=0;i<n;i++){ const z=-R+(i+.5)*2*R/n; F.disc(s,o,Math.sqrt(Math.max(.01,R*R-z*z)),base+i*2*R/n,base+(i+1)*2*R/n,'#1d3f8f'); }
    for(const [hs,hz] of [[-.22,.45],[.12,.48],[-.04,.18]]){ const w=R*.09, dep=Math.sqrt(Math.max(0,1-hs*hs-hz*hz))*R; F.box(s+hs*R-w,s+hs*R+w,o+dep-.1,o+dep+.07,base+R+hz*R-w,base+R+hz*R+w,'#05070d'); } };
  /* on the roof, set back from the edge: ball, BOWLING, pin */
  const k=clamp((EL-1)/15,.5,1.25), H=(r.h>0?r.h:5), F=frame(mx-nx*1.6*k,my-ny*1.6*k), px=.2*k, bw=(7*6-1)*px+.9*k;
  for(const s of [-bw*.4,0,bw*.4]) F.box(s-.09,s+.09,-.12,.0,H,H+1.1*k,'#3a3f47');
  F.box(-bw/2-.14,bw/2+.14,-.06,.04,H+.86*k,H+3.0*k,'#ffd23f'); F.box(-bw/2,bw/2,-.02,.1,H+1.0*k,H+2.86*k,'#161d52');
  word(F,'BOWLING',0,.1,H+1.22*k,px,'#ffffff');
  ball(F,-(bw/2+1.45*k),0,H+.1,1.3*k);
  pin(F,bw/2+.95*k,0,H+.1,4.2*k); pin(F,bw/2+1.95*k,-.35*k,H+.1,3.3*k);
  /* and over the door, at eye level */
  if(d){ const F2=frame((d.x0+d.x1)/2,(d.y0+d.y1)/2), p2=.09, w2=(7*6-1)*p2;
    F2.box(-w2/2-.62,w2/2+.62,.03,.14,3.13,4.01,'#ffd23f'); F2.box(-w2/2-.55,w2/2+.55,.05,.17,3.2,3.94,'#161d52');
    word(F2,'BOWLING',0,.17,3.25,p2,'#ffffff');
    for(const sd of [-1,1]) pin(F2,sd*(w2/2+.32),.22,3.21,.7,.35); } }
let SIG='';
/* a point that stands in no footprint gives its alley to the nearest sizeable building */
function choose(list){ for(const q of pts()){ let inside=false, best=null, bd=45;
    for(const r of list){ if(!r.p||!r.kx) continue; const x=(q.lng-r.cx)*r.kx, y=(q.lat-r.cy)*r.ky; if(Math.abs(x)>200||Math.abs(y)>200) continue;
      if(inP(r.p,x,y)){ inside=true; break; } const d=edgeDist(r.p,x,y); if(d<4){ inside=true; break; } if(d<bd&&(r.area||0)>300){ bd=d; best=r; } }
    if(!inside&&best&&!CHOSEN.has(best.key)){ CHOSEN.set(best.key,q); delete best._bw; } } }
function draw(){
  if(!window.ROOFS||!ROOFS.doorsNear||typeof map==='undefined'||!pts().length) return;
  const list=ROOFS.doorsNear(); choose(list);
  const jobs=[]; for(const r of list){ if(r.parent||!r.p||!r.kx||!isAlley(r)||(r.area!=null&&r.area<=120)) continue;
    const us=window.INTERIOR&&INTERIOR.units?safe('units',()=>INTERIOR.units(r)):null, mine=(us||[]).filter(isAlley);
    if(mine.length) jobs.push(...mine); else jobs.push(r); }
  const sig=jobs.map(r=>r.key+':'+(r.h||0)+':'+(r.doors||[]).length).sort().join(';'); if(sig===SIG&&map.getSource('bowl-sign')) return;
  const out=[]; for(const r of jobs) safe('bowl sign',()=>signFor(out,r));
  if(!map.getSource('bowl-sign')){ map.addSource('bowl-sign',{type:'geojson',data:{type:'FeatureCollection',features:[]},maxzoom:20,tolerance:0,buffer:8});
    map.addLayer({id:'bowl-sign',type:'fill-extrusion',source:'bowl-sign',minzoom:14.5,paint:{'fill-extrusion-color':['get','c'],'fill-extrusion-base':['get','b'],'fill-extrusion-height':['get','h'],'fill-extrusion-vertical-gradient':false}},map.getLayer('hn-big')?'hn-big':undefined); }
  map.getSource('bowl-sign').setData({type:'FeatureCollection',features:out}); SIG=sig; }
onTick(2000,function bowlingTick(){ if(typeof styleReady==='undefined'||!styleReady) return; safe('bowling points',()=>{ tilePoints(); osmPoints(); }); safe('bowling signs',draw); });

window.BOWLING={shared,widthFor,toggleCosmic,cosmic:()=>COSMIC,isAlley,lanesOf,build,playing:()=>!!(C&&C.mode==='play'),start,playTV,stopTV,state:()=>C,
  points:pts, addPoint:q=>{ OSM.push(Object.assign({k:'test'+OSM.length,name:'',lanes:0},q)); VER++; },
  throwAt:(o)=>{ if(!C||C.mode!=='play') return false; C.line=o.x||0; C.aimA=o.aim||0; C.hook=o.hook||0; deliver(o.power==null?.75:o.power,0); return true; }};
})();
