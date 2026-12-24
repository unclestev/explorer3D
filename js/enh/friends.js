/* Friends in your room (js/enh/rooms.js), drawn in the car layer: their vehicle, them on foot, and their name above.
   - A vehicle is its light copy from js/enh/vehicles.js; one without a copy (tractor, Scooper, time machine) is its own model, a cart, sled or
     photo car the nearest shape. On foot: a person in the friend's own look (CROWD), with their vehicle where they parked it.
   - Indoors you see a friend who is in the same building on the same floor; one who went into another building is only a name.
   - Friends never block or bump: two computers can't agree on who hit whom. */
(()=>{
'use strict';
const M=window.MULTI; if(!M||!M.SERVER) return;
const rad=d=>d*Math.PI/180, FAR=600, FACE=70, INK=['#1d4ed8','#b45309','#15803d','#a21caf','#0f766e','#be123c'];
const AS={navigator:'navi23',explorerphoto:'explorer'};
let G=null, SH=null; const D=new Map();                     /* player id -> what is drawn for them */
function shadow(w,l){ if(!SH){ const c=document.createElement('canvas'); c.width=c.height=64; const x=c.getContext('2d'), g=x.createRadialGradient(32,32,4,32,32,32); g.addColorStop(0,'rgba(0,0,0,.5)'); g.addColorStop(.6,'rgba(0,0,0,.34)'); g.addColorStop(1,'rgba(0,0,0,0)'); x.fillStyle=g; x.fillRect(0,0,64,64); const q=new THREE.PlaneGeometry(1,1); q.rotateX(-Math.PI/2); SH={g:q,m:new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false})}; }
  const s=new THREE.Mesh(SH.g,SH.m); s.scale.set(w,1,l); s.position.y=.02; return s; }
/* a player model that has no light copy: loaded once, then shared */
const OWN={};
function own(key,then){ const o=OWN[key]; if(o){ if(o.g) then(o.g); else if(o.wait) o.wait.push(then); return; } const url=key==='tractor'?'models/tractor.glb?v=1':CARS[key].model, W=OWN[key]={wait:[then]};
  const bad=e=>{ W.wait=null; console.warn('friend model '+key,e); };
  gltfReady().then(()=>loadGLB(url,gl=>{ const g=new THREE.Group(), seen=new Set(), env=typeof envTex==='function'?envTex():null; gl.scene.rotation.y=Math.PI; g.add(gl.scene);
    gl.scene.traverse(o=>{ if(/^CabinTrim/.test(o.name)) o.visible=false; if(o.isMesh) for(const m of [].concat(o.material)){ if(seen.has(m)) continue; seen.add(m); if(m.color&&Math.max(m.color.r,m.color.g,m.color.b)>=.05) m.color.convertLinearToSRGB(); for(const t of [m.map,m.emissiveMap]) if(t) t.encoding=THREE.LinearEncoding; if(m.isMeshStandardMaterial) m.envMap=env; m.needsUpdate=true; } });
    W.g=g; for(const f of W.wait.splice(0)) f(g); },bad),bad); }
/* a golf cart or a snowmobile, simply: they are only ever driven as code-built ones */
function little(key,col){ const g=new THREE.Group(), paint=new THREE.MeshPhongMaterial({color:col}), dark=new THREE.MeshPhongMaterial({color:0x1d2127}), box=(w,h,l,x,y,z,m)=>{ const q=new THREE.Mesh(new THREE.BoxGeometry(w,h,l),m); q.position.set(x,y,z); g.add(q); return q; }, wheels=[], fronts=[];
  if(key==='snowmobile'){ box(.5,.6,1.7,0,.32,.35,dark); box(.56,.5,.9,0,.5,-.75,paint); box(.4,.16,1.1,0,.8,.45,dark); box(.44,.34,.04,0,.95,-.6,dark).rotation.x=.5; for(const x of [-.46,.46]) box(.14,.05,1.05,x,.06,-1.05,dark); g.userData={wid:1.2,len:3}; }
  else { box(1.2,.3,2.3,0,.42,0,paint); box(1.1,.5,.5,0,.72,-.85,paint); box(1.1,.14,.5,0,.8,.25,dark); box(1.1,.5,.1,0,1.1,.5,dark); box(1.24,.06,1.7,0,1.86,.1,paint); for(const x of [-.55,.55]) for(const z of [-.7,.85]) box(.04,1.2,.04,x,1.25,z,dark);
    for(const z of [-.8,.8]) for(const x of [-.55,.55]){ const pv=new THREE.Group(), w=new THREE.Mesh(new THREE.CylinderGeometry(.22,.22,.18,14),dark); w.geometry.rotateZ(Math.PI/2); pv.position.set(x,.22,z); pv.add(w); g.add(pv); wheels.push(w); if(z<0) fronts.push(pv); } g.userData={wid:1.25,len:2.4}; }
  Object.assign(g.userData,{wheels,fronts,r:.22,wb:1.6,spin:0,steer:0}); return g; }
function vehicle(p){ const V=YD.VEH, key=AS[p.car]!==undefined&&AS[p.car]||p.car, col=p.col==null?0x9aa3ad:p.col; let g;
  if(V.REAL[key]) g=V.buildReal(key,col,null);
  else if(key==='golfcart'||key==='snowmobile') g=little(key,col);
  else { g=V.buildKind(key==='timemachine'?'classic':'big',col,null); if(typeof CARS!=='undefined'&&CARS[key]&&(CARS[key].model||key==='tractor')){ const parts=g.children.slice(); own(key,o=>{ for(const c of parts) c.visible=false; g.add(o.clone()); dirty=true; }); } }
  const u=g.userData; g.add(shadow((u.wid||2)*1.25,(u.len||5)*1.12)); return g; }
/* the friend's own look; what they left as it comes gets a face of its own, from the name, so two such friends differ */
function lookOf(p){ const L=p.look||{}, F=window.FACES, R=F.rng(F.hash([p.n.length,...[...p.n].map(c=>c.codePointAt(0))])), pick=a=>a[Math.floor(R()*a.length)], or=(v,a)=>{ const d=pick(a); return v==null?d:v; };
  const o={fem:!!L.fem,h:L.h||1.75,skin:or(L.skin,[0xe0b594,0xc49278,0x9c6b4a,0x6f4a32]),hair:or(L.hair,[0x2b1d14,0x4a3020,0x7a5a36,0x15110f]),top:or(L.top,[0x9f2f2f,0x2f5f9f,0x3f7f55,0x6b4b8a,0xc98a2b]),jeans:or(L.jeans,[0x2a3550,0x39465f,0x23262d])};
  const f=o.face=F.roll(R,o,{}); f.hat='none'; f.gray=null; if(!o.fem){ if(L.st&&PLAYER.LIST.hairStyle.some(a=>a[0]===L.st)) f.style=L.st; if(L.beard&&PLAYER.LIST.beard.some(a=>a[0]===L.beard)) f.beard=L.beard; }
  if(L.hat&&PLAYER.LIST.hat.some(a=>a[0]===L.hat)){ f.hat=L.hat; if(L.hatC!=null) f.hatC=L.hatC; } if(L.gl&&PLAYER.LIST.glasses.some(a=>a[0]===L.gl)) f.glasses=L.gl; return o; }
function person(d,p){ if(d.man||d.failed) return; if(!d.lk) try{ d.lk=lookOf(p); }catch(e){ d.failed=true; console.warn('friend look',e); return; }
  if(!window.CROWD||!CROWD.ready(d.lk)) return; const rig=CROWD.make(d.lk); if(!rig) return; rig.rotation.y=0; d.man=new THREE.Group(); d.man.add(rig,shadow(.9,.9)); d.rig=rig; d.ph=0; d.gv=0; G.add(d.man); }
function label(d,p,text){ if(d.text===text) return; d.text=text; if(d.tag){ d.tag.material.map.dispose(); d.tag.material.dispose(); G.remove(d.tag); }
  const c=document.createElement('canvas'), x=c.getContext('2d'), F='700 34px system-ui, sans-serif'; x.font=F; const w=c.width=Math.ceil(x.measureText(text).width)+44, h=c.height=54; x.font=F; x.beginPath(); const r=26; x.moveTo(r,1); x.arcTo(w-1,1,w-1,h-1,r); x.arcTo(w-1,h-1,1,h-1,r); x.arcTo(1,h-1,1,1,r); x.arcTo(1,1,w-1,1,r); x.closePath(); x.fillStyle=INK[(p.id-1)%INK.length]; x.fill(); x.lineWidth=2; x.strokeStyle='rgba(255,255,255,.75)'; x.stroke(); x.fillStyle='#fff'; x.textAlign='center'; x.textBaseline='middle'; x.fillText(text,w/2,h/2+2);
  const t=new THREE.CanvasTexture(c); t.minFilter=THREE.LinearFilter; d.tag=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthTest:false,depthWrite:false,sizeAttenuation:false})); d.tag.center.set(.5,0); d.tag.renderOrder=40; d.tw=w/h; G.add(d.tag); }
function wipe(d){ if(d.car) G.remove(d.car); if(d.man){ G.remove(d.man); try{ CROWD.free(d.rig); }catch(e){} } if(d.tag){ G.remove(d.tag); d.tag.material.map.dispose(); d.tag.material.dispose(); } }
let was=false, n=0; const mine={g:null,k:''}, last7=p=>{ const l=p.tr.last(); return l?l[7]:0; };
function frame(dt){
  if(!M.on||!M.players.size||flying()){ if(!was) return false; was=false; for(const d of D.values()) wipe(d); D.clear(); if(G) G.visible=false; return true; }
  if(!YD.VEH||!YD.VEH.REAL) return false; if(!G){ G=new THREE.Group(); scene.add(G); } G.visible=was=true; n++;
  for(const [k,d] of D) if(M.players.get(k)!==d.p){ wipe(d); D.delete(k); }
  const now=performance.now(), m=mpp(S.lat,S.zoom), b=rad(S.camB), sb=Math.sin(b), cb=Math.cos(b), sc=EXAG/m, inn=mode==='walk'&&window.WALK&&WALK.inside&&WALK.inside.rec||null;
  if(inn&&now-(frame.t||0)>300){ frame.t=now; const f=WALK.spot(); frame.lv=f&&f.lvl?2:1; }
  const tag=2*Math.tan(rad(camera.fov)/2)/innerHeight*Math.max(20,Math.min(28,innerHeight*.03)), kx=111320*Math.cos(rad(S.lat));
  const put=(o,lat,lng,hdg,y)=>{ const dx=(lng-S.lng)*kx, dy=(lat-S.lat)*111320, f=dx*sb+dy*cb, r=dx*cb-dy*sb; o.position.set(r/m,(y||0)*sc,-f/m); if(hdg!=null){ o.scale.setScalar(sc); o.rotation.y=-(rad(hdg)-b); } return Math.hypot(dx,dy); };
  let i=0; for(const p of M.players.values()){ i++; let d=D.get(p.id); if(!d) D.set(p.id,d={p}); const q=p.tr.at(now); if(!q){ if(d.car) d.car.visible=false; if(d.man) d.man.visible=false; if(d.tag) d.tag.visible=false; continue; }
    const lk=JSON.stringify(p.look); if(d.lkS!==lk){ d.lkS=lk; if(d.man){ G.remove(d.man); try{ CROWD.free(d.rig); }catch(e){} } d.man=d.rig=d.lk=null; d.failed=false; }
    const RI=window.RIDE, rides=q.mode===5, walk=q.mode===1, same=inn&&q.floor===frame.lv&&WALK.inRec(inn,q.lat,q.lng), v=walk||rides?p.park&&{lat:p.park[0],lng:p.park[1],hdg:p.park[2],v:0,steer:0}:q.mode===0?q:null;
    /* the vehicle */
    const ck=p.car+p.col; if(d.car&&d.ck!==ck){ G.remove(d.car); d.car=null; } let far=1e9;
    if(v&&!inn&&!(RI&&RI.on&&RI.of===p.id)){ if(!d.car){ d.car=vehicle(p); d.ck=ck; G.add(d.car); } far=put(d.car,v.lat,v.lng,v.hdg); const g=d.car, u=g.userData; g.visible=far<FAR; if(g.visible){ if(u.real) YD.VEH.detail(g,far<(u.real.show===1?95:80)); u.spin-=v.v*dt/u.r; u.steer+=(v.steer-u.steer)*Math.min(1,dt*8); for(const w of u.wheels) w.rotation.x=u.spin; for(const w of u.fronts) w.rotation.y=-u.steer; } }
    else if(d.car) d.car.visible=false;
    /* the person */
    const see=walk&&(q.floor>0?same:!inn), D0=Math.hypot((q.lng-S.lng)*kx,(q.lat-S.lat)*111320); if(see&&D0<FACE*2) person(d,p);
    if(d.man){ d.man.visible=see&&D0<FACE*2; if(d.man.visible){ put(d.man,q.lat,q.lng,q.hdg); const L=d.at, mv=L?Math.hypot((q.lng-L[1])*kx,(q.lat-L[0])*111320)/Math.max(dt,.001):0; d.gv+=(Math.min(7,mv)-d.gv)*Math.min(1,dt*7); if(d.gv<.06) d.gv=0; const cy=GAIT.cycle(Math.max(.3,d.gv)); d.ph=(d.ph+d.gv*dt/cy*Math.PI*2)%(Math.PI*2);
      if((d.gv||d.moved)&&(M.players.size<3||(n+i)%2===0||!d.gv)){ PEOPLE.pose(d.rig,d.gv?{phase:d.ph,gv:d.gv,cycle:cy}:{amp:0}); d.moved=d.gv>0; } } } d.at=[q.lat,q.lng];
    /* the name */
    const crew=RI?RI.crew(p.id).map(c=>c.p.n):[], tail=q.mode===0&&crew.length?' + '+crew.join(' + '):''; let lat=q.lat, lng=q.lng, hide=!!(RI&&RI.on&&RI.of===p.id&&COCKPIT.on);
    if(rides&&RI){ const l=last7(p), me=l===M.id, w=M.players.get(l), wq=w&&w.tr.at(now), mine=me&&!RI.on, C=RI.crew(l); hide=C.length&&C[0].id!==p.id||!!(wq&&wq.mode===0)||me&&COCKPIT.on||RI.on&&RI.of===l&&COCKPIT.on; if(mine&&mode!=='walk'){ lat=S.lat; lng=S.lng; } if(C.length>1) d.all=C.map(c=>c.p.n).join(' + '); else d.all=null; }
    label(d,p,(rides&&d.all||p.n)+tail+(p.gone?' …':p.away?' · away':walk&&q.floor>0&&!same?' · inside':q.mode===2?' · boat':rides?'':q.mode>2?' · flying':'')); const near=D0<FAR*1.5&&!hide; d.tag.visible=near; if(near){ const h=walk?(d.lk?d.lk.h:1.8)+.22:q.mode===0||rides?/^garbage|snowplow|tractor/.test(p.car)?4:2.35:2.6; put(d.tag,lat,lng,null,h); d.tag.scale.set(tag*d.tw,tag,1); } }
  /* my own vehicle, parked, while I ride in somebody else's */
  const o=window.RIDE&&RIDE.on&&RIDE.own; if(o){ const k=o.key+o.col; if(mine.k!==k){ if(mine.g) G.remove(mine.g); mine.g=vehicle({car:o.key,col:o.col}); mine.k=k; G.add(mine.g); } mine.g.visible=put(mine.g,o.lat,o.lng,o.hdg)<FAR; } else if(mine.g) mine.g.visible=false;
  return true; }
FRAME_HOOKS.push(dt=>{ try{ return frame(dt); }catch(e){ if(!frame.bad){ frame.bad=true; console.warn('friends',e); } return false; } });
window.FRIENDS={drawn:D,lookOf};
})();
