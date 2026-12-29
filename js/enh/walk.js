/* On foot: get out of the car and walk or run around as a person, then get back in.
   🚶 button (or F key) gets out when you're stopped (not on the water, in the air or during a police chase); the car,
   tractor or photo car stays parked where you left it, engine off. On foot the same controls drive the person:
   steering turns (on the spot too), GAS walks — press higher up the pedal to jog and run — BRAKE steps back, Space jumps on land, and C switches chase and first person.
   Buildings and water stop you (you don't plow through like the car). The button turns into 🚗 and lights up green
   when you're close enough to get back in; the HUD says where the car is when you've wandered off. You can also take
   off in the hang glider on foot; landing puts you back on foot, with the car still where you parked it.
   Movement uses the same 3x world speed-up as driving, so the mph and miles on foot agree with the rest of the game.
   The person is the rigged figure from js/enh/people.js, drawn in the car layer at real size, and so is the parked car while you're on
   foot (owner 2026-11-23: at the old 1.6x the person was taller than the doors and the car twice the garage), whatever
   the car-size setting; the camera comes in closer instead (WX).
   Doors (owner 2026-11-22: "enter buildings through doors, and not just walk through the walls"): the front doors and
   glass entrances that js/enh/buildings.js draws on nearby buildings can be walked through — the door shows open (dark)
   when you're at it, and walking at a wall near a door slides you into the doorway. Inside, that one building is hidden
   and drawn cut away instead — a floor, waist-high walls with the doorways and their frames — and the camera looks
   down more steeply, so you can see the inside (empty for now). Its walls keep you in; leave through a door. Only the
   ground floor; buildings without a drawn door (sheds, buildings split across map tiles, far away) stay solid. */
(()=>{
'use strict';
const {safe}=YD;
const btn=document.getElementById('walkBtn');
const PK={mode:null,lat:0,lng:0,hdg:0};                          // the parked vehicle while you're on foot
const W={v:0,phase:0,amp:0,run:0,order:0,blockT:0,near:false,lastAnim:false,medium:null,vx:0,vy:0,push:0,swing:0,jumpY:0,jumpV:0,sport:false,view:null,gv:0,step:0,bank:0,posed:true,edge:0,sk:0,stop:0,side:.35,wind:0,swingQ:0,sl:0};   // medium: null (land), 'swim', 'ice' (skating); view: null (the usual view), 'fp', 'chase'
const WALKV=1.4, RUNV=5.4, BACKV=.9;                              // m/s on the speedometer (3.1 / 12 / 2 mph)
/* ⚙️ Player → Walking pace: 'quick' (the usual: outdoors the ground goes by 3x, like driving) or 'real' (outdoors like indoors: the feet match the ground exactly) */
let PACE='quick'; try{ if(localStorage.getItem('ydPace')==='real') PACE='real'; }catch(e){}
const worldK=()=>IN.rec||PACE==='real'||window.MULTI&&MULTI.on?1:SPEEDUP;

/* ---------- the person (js/enh/people.js: rigged body, front = -z, feet on y = 0) ---------- */
const person=new THREE.Group(); person.visible=false;
const shade=new THREE.Mesh(new THREE.PlaneGeometry(.95,.75),shadow.material); shade.rotation.x=-Math.PI/2; shade.position.y=.02; person.add(shade);
PEOPLE.attach(person); scene.add(person);
/* Indoors the walls round you never hide you: the whole figure is drawn in the nearest sliver of the depth range, so it is in front of the room and
   still in front of itself (with the depth test simply off, a far arm or a pair of glasses showed through the body). */
const nearOn=r=>{ if(IN.rec&&W.medium!=='ice') r.getContext().depthRange(0,.004); }, nearOff=r=>{ if(IN.rec&&W.medium!=='ice') r.getContext().depthRange(0,1); };
function inFront(){ person.traverse(o=>{ if(o.name==='personFig') o.traverse(q=>{ if(q.isMesh){ q.onBeforeRender=nearOn; q.onAfterRender=nearOff; } }); }); }
// the water round a swimmer: a translucent pool of blue drawn over the lower body, with two ripple rings that spread and fade
const swimFx=(()=>{ const g=new THREE.Group(); g.visible=false; person.add(g);
  const pool=new THREE.Mesh(new THREE.CircleGeometry(1,28),new THREE.MeshBasicMaterial({color:0x3f86b8,transparent:true,opacity:.5,depthTest:false,depthWrite:false}));
  pool.rotation.x=-Math.PI/2; pool.scale.set(.75,1.35,1); pool.position.set(0,.04,0); pool.renderOrder=14; g.add(pool);
  const rings=[0,1].map(()=>{ const m=new THREE.Mesh(new THREE.RingGeometry(.92,1,28),new THREE.MeshBasicMaterial({color:0xe6f3fb,transparent:true,opacity:.6,depthTest:false,depthWrite:false}));
    m.rotation.x=-Math.PI/2; m.position.y=.05; m.renderOrder=15; g.add(m); return m; });
  return {g,rings}; })();
function setOrder(n){ if(W.order===n) return; W.order=n; person.traverse(o=>{ if(o.isMesh) o.renderOrder=n; }); }
setOrder(12);

// walk / run / swim / skate: the shared rig (js/enh/people.js) bends at the hips, knees, ankles, shoulders and elbows
function pose(){ if(W.sit) PEOPLE.act(person,W.sit); else PEOPLE.pose(person,W); }   /* W.sit: on a bar stool (js/enh/barlife.js) */
pose(); inFront();
PEOPLE.onChange(()=>{ const n=W.order; W.order=-1; setOrder(n); inFront(); pose(); dirty=true; });

/* ---------- helpers ---------- */
const cosLat=()=>Math.cos(rad(S.lat));
// a point `r` metres right and `f` metres ahead of (lat, lng) facing heading h
function offsetPt(lat,lng,h,r,f){ const e=Math.sin(h)*f+Math.cos(h)*r, n=Math.cos(h)*f-Math.sin(h)*r;
  return [lat+n/111320, lng+e/(111320*Math.cos(rad(lat)))]; }
function inBuilding(lat,lng){
  if(!styleReady||!blockIds.length) return false;
  if(QGEO()) return geoBlocks(lng,lat).some(f=>contains(f.geometry,lng,lat));   // terrain on: from the data (no GPU read-back)
  const p=map.project([lng,lat]); return hit(p.x,p.y,6,blockIds).some(f=>contains(f.geometry,lng,lat)); }
function inWater(lat,lng){
  if(!inAny(landCache.water,lng,lat)) return false;
  /* a road or path over water is ground, like the car's check in game.js (owner 2026-12-13): the real road lines decide (1.5 m past
     the drawn edge for the sidewalk / railing side), as well as the screen; a tunnel under the water doesn't count */
  const r=geoRoads(lng,lat,1.5); if(r&&r.some(f=>f.properties.brunnel!=='tunnel')) return false;
  if(QGEO()) return true;
  const p=map.project([lng,lat]); return !hit(p.x,p.y,5,bridgeIds).length; }
const vehName=()=>PK.mode==='tractor'?'tractor':PK.mode==='boat'?'boat':(CARSPEC&&CARSPEC.name?CARSPEC.name.replace(/^\S+\s/,''):'car');
/* Chase view on foot (owner 2026-12-22: "he currently looks too far away ... use standard gaming distance"), as game.js CHASE does for cars: at
   1.0x you stand WCH.fill of the screen's height tall on any screen, seen from a little above and about 8 m back; Camera zoom (zoomOff) moves in
   or out from there. A wall behind you nearer than the camera (js/enh/indoorcam.js `room`) brings the camera in front of it. The ice keeps its
   own view from higher up, to see the puck. */
const WCH={fill:.32,tall:1.8,pitch:74,max:24};
const chasePitch=ice=>viewPitch(ice?62:WCH.pitch);
function chaseZ(ice){ if(ice) return Math.min(22.4,21.95+zoomOff);
  const p=rad(chasePitch(false)), px=WCH.fill*Math.min(innerHeight,innerWidth*1.6)/(WCH.tall*Math.sin(p)), Z=k=>Math.log2(78271.517*Math.cos(rad(S.lat))/k); let mm=1/px*Math.pow(2,-zoomOff);
  const back=1.5*innerHeight*Math.sin(p), room=window.INDOORCAM?INDOORCAM.room:1e9; if(mm*back<16&&room-.5<mm*back) mm=Math.max(3.2,room-.5)/back;
  return Math.min(WCH.max,Z(mm)); }
const WX=1;                                                        // on foot everything is drawn real size
const reach=()=>4.2;                                               // close enough to get in (metres)
function carInfo(){
  const d=meters(S.lat,S.lng,PK.lat,PK.lng);
  const dy=(PK.lat-S.lat)*111320, dx=(PK.lng-S.lng)*111320*cosLat();
  const rel=((Math.atan2(dx,dy)*180/Math.PI-S.hdg)%360+540)%360-180;
  const where=Math.abs(rel)<35?'ahead':Math.abs(rel)>145?'behind you':rel>0?'to your right':'to your left';
  const ft=d*3.281; const dist=ft<1000?Math.round(ft/10)*10+' ft':(YD.fmtDist?YD.fmtDist(d):Math.round(d)+' m');
  return {d,where,dist};
}
function setPedals(onFoot){
  const g=document.querySelector('#sp span'), b=document.querySelector('#brake span');
  if(g) g.textContent=onFoot?'WALK':'GAS'; if(b) b.textContent=onFoot?'BACK':'BRAKE';
}
function updateBtn(){
  if(!btn) return;
  const foot=mode==='walk'||(mode==='glider'&&PK.mode);
  btn.textContent=foot?'🚗':'🚶';
  btn.title=foot?'Get back in':'Get out of the car';
  btn.classList.toggle('on',mode==='walk'&&W.near);
}

/* ---------- doors and insides ---------- */
const IN={rec:null,key:null,ip:68,told:false,open:null};
const WALL=1.05, TH=.18;                                            // cut-away wall height and thickness (m)
const loc=(r,lat,lng)=>[(lng-r.cx)*r.kx,(lat-r.cy)*r.ky];
function inP(p,x,y){ let c=false; for(let i=0,j=p.length-1;i<p.length;j=i++){ const a=p[i],b=p[j]; if(((a[1]>y)!==(b[1]>y))&&(x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])) c=!c; } return c; }
const inRec=(r,lat,lng)=>{ const q=loc(r,lat,lng); return inP(r.p,q[0],q[1]); };
function recsNear(lat,lng){                                       // buildings with walk-in doors around you
  const out=[]; if(!window.ROOFS||!ROOFS.doorsNear) return out;
  const mlat=14/111320, mlng=14/(111320*cosLat());
  for(const r of ROOFS.doorsNear()){ const b=r.bb; if(lng<b[0]-mlng||lng>b[2]+mlng||lat<b[1]-mlat||lat>b[3]+mlat) continue;
    /* a strip of shops: its units instead, each with its own doors and room (js/enh/interiors.js, owner 2026-12-03) */
    const us=window.INTERIOR&&INTERIOR.units?safe('units',()=>INTERIOR.units(r)):null; if(us) out.push(...us); else out.push(r); }
  if(IN.rec&&!out.includes(IN.rec)) out.push(IN.rec);
  return out; }
// does the step from a to b (lat,lng) pass through one of r's doorways? (a little wider than the frame, for comfort)
const gOpen=g=>!!(window.GARAGE&&GARAGE.openness(g.gk)>.85);                 // an open garage door is a way in too
const ways=r=>r.garages&&r.garages.length?r.doors.concat(r.garages.filter(gOpen)):r.doors;
function doorCross(r,a,b){ const A=loc(r,a[0],a[1]), B=loc(r,b[0],b[1]);
  for(const d of ways(r)){ const L=Math.hypot(d.x1-d.x0,d.y1-d.y0)||1, ux=(d.x1-d.x0)/L, uy=(d.y1-d.y0)/L, w=.15;
    const cx=d.x0-ux*w, cy=d.y0-uy*w, ex=d.x1+ux*w-cx, ey=d.y1+uy*w-cy, rx=B[0]-A[0], ry=B[1]-A[1], den=rx*ey-ry*ex;
    if(Math.abs(den)<1e-9) continue;
    const t=((cx-A[0])*ey-(cy-A[1])*ex)/den, u=((cx-A[0])*ry-(cy-A[1])*rx)/den;
    if(t>=0&&t<=1&&u>=0&&u<=1){ if(d.dir==='out'&&(A[0]-d.x0)*d.nx+(A[1]-d.y0)*d.ny>0) continue; return d; } }   /* a Meijer's way-out door (red sticker) cannot be walked into from outside */
  return null; }
// the nearest doorway to where you stand: {r,d,lat (along the wall from its middle), off (out from the wall)}
function nearDoor(recs,lat,lng){ let best=null;
  for(const r of recs){ const q=loc(r,lat,lng);
    for(const d of ways(r)){ const L=Math.hypot(d.x1-d.x0,d.y1-d.y0)||1, ux=(d.x1-d.x0)/L, uy=(d.y1-d.y0)/L, mx=(d.x0+d.x1)/2, my=(d.y0+d.y1)/2;
      const al=(q[0]-mx)*ux+(q[1]-my)*uy, off=(q[0]-mx)*d.nx+(q[1]-my)*d.ny, dist=Math.hypot(Math.max(0,Math.abs(al)-L/2),off);
      if(!best||dist<best.dist) best={r,d,al,off,dist,ux,uy,half:L/2}; } }
  return best; }
// hide the building you're in (its extrusion, roof cap, pitched roof, windows and doors); null = show it again.
// OpenFreeMap gives a whole group of neighbouring buildings one id (often a whole subdivision), and the map can only hide
// by id — so, like smashing (js/game.js addSurvivors), the group is hidden and every other building of it within ~800 m
// is redrawn from its own outline (layers 'inrest-3d' + its roof cap), leaving out only the one you're in.
const REST={type:'FeatureCollection',features:[]};
function restLayers(){
  if(map.getSource('inrest')) return;
  map.addSource('inrest',{type:'geojson',data:REST,tolerance:0});
  const before=map.getLayer('hn-big')?'hn-big':undefined, pp=id=>{ const L=map.getStyle().layers.find(l=>l.id===id); return L&&L.paint?JSON.parse(JSON.stringify(L.paint)):null; };
  const bp=pp('building-3d')||{'fill-extrusion-color':'#d6dbe2','fill-extrusion-height':['coalesce',['get','render_height'],6],'fill-extrusion-base':['coalesce',['get','render_min_height'],0]};
  bp['fill-extrusion-opacity']=1;
  map.addLayer({id:'inrest-3d',type:'fill-extrusion',source:'inrest',paint:bp},before);
  const cp=pp('roof-cap'); if(cp) map.addLayer({id:'inrest-cap',type:'fill-extrusion',source:'inrest',paint:cp},before);
}
/* the houses of the group that must be redrawn when the group's shared map id is hidden, all but the one you're in (within 800 m). Building the
   list means going through every loaded building tile (~8 ms), so it's made while you walk up to the door (restPrep) and used when you cross. */
const RESTC={key:null,feats:null,t:0};
function restFeatures(r,idl){
  if(RESTC.key===r.key&&RESTC.feats&&performance.now()-RESTC.t<8000) return RESTC.feats;
  const out=[], seen=new Set(), lim=800/111320, kx=Math.cos(rad(S.lat));
  let fs=[]; try{ fs=tm('hide.query',()=>map.querySourceFeatures(bSrc,{sourceLayer:'building'})); }catch(e){}
  for(const q of fs){ if(!idl.includes(q.id)) continue; const g=q.geometry, pls=!g?[]:g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[];
    for(const pl of pls){ const ring=pl[0]; if(!ring||ring.length<4) continue;
      let x=0,y=0; const n=ring.length-1; for(let i=0;i<n;i++){ x+=ring[i][0]; y+=ring[i][1]; } x/=n; y/=n;
      if(Math.abs(y-S.lat)>lim||Math.abs(x-S.lng)*kx>lim) continue;
      const key=ring.length+':'+ring[0][0].toFixed(6)+','+ring[0][1].toFixed(6); if(seen.has(key)) continue; seen.add(key);   // the same piece from two tiles
      if(inRec(r,y,x)) continue;                                                               // the one you're in
      out.push({type:'Feature',properties:q.properties||{},geometry:{type:'Polygon',coordinates:pl}}); } }
  RESTC.key=r.key; RESTC.feats=out; RESTC.t=performance.now(); return out; }
function restPrep(r){ if(!r||RESTC.key===r.key&&performance.now()-RESTC.t<5000) return; const rr=r.parent||r, id=rr.id; if(id==null) return;
  const idl=Array.isArray(id)?id:[id]; if(!idl.some(i=>!destroyed.includes(i))) return; safe('rest prep',()=>tm('rest prep',()=>restFeatures(rr,idl))); }
let HTOK=0;
function hideBuilding(r){
  if(r&&r.parent) r=r.parent;                                       /* in a shop of a strip: the whole building */
  const id=r?r.id:null, tok=++HTOK;
  const idl=id==null?[]:Array.isArray(id)?id:[id];
  const feats=(r&&idl.some(i=>!destroyed.includes(i)))?restFeatures(r,idl):[];     // the rest of the group: what the map's own layers lose when they hide the shared id (prepared ahead)
  const doFilters=()=>{ if(tok!==HTOK) return;
    if(window.TRJ&&TRJ.hide) safe('trj hide',()=>TRJ.hide(!!(r&&r.key==='trj-gym')));
    HIDE.walk=id; tm('hide.filters',()=>applyHides());              // js/game.js: with the smashed ones and the redrawn groups
    if(window.WINDOWS) WINDOWS.hide(r?(r.keys||[]).concat([r.key]):null);
    if(window.DOORFIT) DOORFIT.hide(r?(r.keys||[]).concat([r.key]):null);
    if(map.getLayer('roof-3d')) safe('inside roofs',()=>tm('hide.roofs',()=>map.setFilter('roof-3d',r?['!',['in',['coalesce',['get','bk'],''],['literal',(r.keys||[]).concat([r.key])]]]:null)));
    for(const lid of ['inrest-3d']) if(r&&!blockIds.includes(lid)) blockIds.push(lid); };                 // the redrawn ones still stop you (and the car)
  const doData=()=>{ if(tok!==HTOK) return; REST.features=feats; safe('inside rest',()=>{ restLayers(); tm('hide.setData '+feats.length,()=>map.getSource('inrest').setData(REST)); }); };
  /* two frames, so the work isn't one hitch, and in an order that never leaves a gap: going in, the neighbours are put up first and the shared id
     hidden a frame later; coming out, the shared id comes back first and the stand-ins go a frame later */
  const later=f=>requestAnimationFrame(()=>requestAnimationFrame(f));
  if(r){ doData(); later(doFilters); } else { doFilters(); later(doData); }
}
// the cut-away inside: floor, waist-high walls with gaps at the doors, door frames
function interiorFeatures(r){
  const out=[], toLL=q=>[+(r.cx+q[0]/r.kx).toFixed(7),+(r.cy+q[1]/r.ky).toFixed(7)];
  const poly=(pts,c,b,h)=>{ const ring=pts.map(toLL); ring.push(ring[0]); out.push({type:'Feature',properties:{c,b,h},geometry:{type:'Polygon',coordinates:[ring]}}); };
  poly(r.p,r.house?'#b48a5c':'#d9d6cf',0,.05);                                                    // wood floor in houses, pale tile elsewhere
  const p=r.p;
  for(let i=0;i<p.length;i++){ const a=p[i], b=p[(i+1)%p.length], L=Math.hypot(b[0]-a[0],b[1]-a[1]); if(L<.05) continue;
    const ux=(b[0]-a[0])/L, uy=(b[1]-a[1])/L, nx=uy, ny=-ux;                                     // outward normal (counter-clockwise outline)
    const at=(s,o)=>[a[0]+ux*s-nx*o,a[1]+uy*s-ny*o];                                               // s along the wall, o in from it
    const strip=(s0,s1,o0,o1,c,b0,h)=>{ if(s1-s0>.01) poly([at(s0,o0),at(s1,o0),at(s1,o1),at(s0,o1)],c,b0,h); };
    const gar=(r.garages||[]).filter(d=>d.ei===i);
    const gaps=r.doors.concat(gar).filter(d=>d.ei===i).map(d=>[d.s0,d.s1]).sort((x,y)=>x[0]-y[0]);
    for(const g of gar){ const o=window.GARAGE?GARAGE.openness(g.gk):0, b0=.05+o*1.95;      // the garage door, cut away like the walls; it rolls up
      strip(g.s0,g.s1,.02,.1,g.col||'#ece6da',b0,Math.max(WALL,b0+.15)); }
    let s=0; for(const g of gaps.concat([[L,L]])){ strip(s,Math.max(s,g[0]),0,TH,'#ece6da',.05,WALL); strip(s,Math.max(s,g[0]),0,TH,'#8f877c',WALL,WALL+.04); s=Math.max(s,g[1]); }
    for(const g of gaps){                                                                          // door frame: two posts, a head, a sill
      strip(g[0]-.12,g[0],-.02,TH+.02,'#f4f1ea',.05,2.2); strip(g[1],g[1]+.12,-.02,TH+.02,'#f4f1ea',.05,2.2);
      strip(g[0]-.12,g[1]+.12,-.02,TH+.02,'#f4f1ea',2.05,2.2); strip(g[0],g[1],0,TH,'#7a6a58',.05,.07); } }
  return out; }
function drawInterior(r){
  if(!map.getSource('interior')){
    map.addSource('interior',{type:'geojson',data:{type:'FeatureCollection',features:[]},maxzoom:20,tolerance:0,buffer:8});
    map.addLayer({id:'interior-3d',type:'fill-extrusion',source:'interior',
      paint:{'fill-extrusion-color':['get','c'],'fill-extrusion-base':['get','b'],'fill-extrusion-height':['get','h'],'fill-extrusion-vertical-gradient':false}},
      map.getLayer('hn-big')?'hn-big':undefined); }
  map.getSource('interior').setData({type:'FeatureCollection',features:[]});   /* the old waist-high cut-away (interiorFeatures) is no longer drawn */
  if(r) buildRoom(r); else { const pk=safe('peek',()=>peekPick(recsNear(S.lat,S.lng))); PEEK.r=pk||null; if(pk) buildRoom(pk); else dropRoom(); }   /* in the car too (owner 2026-11-29: "keep the walls visible when pulling into a garage"); walking out of a door you're still at: keep the room up */
}
/* ---------- first person indoors (owner 2026-11-23: "could the building stay and the doors just open to let you in, and when
   you are inside you see the walls and the roof if you look up?") ----------
   On foot inside a building the camera goes to your eyes (1.62 m) and the room is built in the car layer at real size:
   full-height walls with the doorways cut through (and their jambs), the ceiling, the floor, the door leaves — they swing
   open as you come up to them and close behind you — and the garage door, rolling up with the opener. The map building
   itself stays hidden (you're inside it); through an open doorway you see the street. Drag to look round and up. */
const ROOM={g:null,key:null,leaves:[],gar:[],r:null};
const FPV={on:false,fov:58};
const MATS={};
function rmat(k,c,emi){ if(!MATS[k]) MATS[k]=new THREE.MeshLambertMaterial({color:c,emissive:emi||0x000000,side:THREE.DoubleSide}); return MATS[k]; }
const to3=(x,y)=>[x,-y];                                           // local (east, north) metres -> car-layer (x, z)
function quad(pos,a,b,y0,y1){ const [ax,az]=to3(a[0],a[1]), [bx,bz]=to3(b[0],b[1]); pos.push(ax,y0,az, bx,y0,bz, bx,y1,bz, ax,y0,az, bx,y1,bz, ax,y1,az); }
/* the same between two level edges at different heights: a0-b0 at y0, a1-b1 at y1 */
function slope(pos,a0,b0,y0,a1,b1,y1){ const A=to3(...a0), B=to3(...b0), C=to3(...b1), D=to3(...a1); pos.push(A[0],y0,A[1], B[0],y0,B[1], C[0],y1,C[1], A[0],y0,A[1], C[0],y1,C[1], D[0],y1,D[1]); }
function meshOf(pos,mat,uv){ const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); if(uv) g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); g.computeVertexNormals(); return new THREE.Mesh(g,mat); }
/* ---------- what the rooms look like (owner 2026-11-23: "floors and walls and ceiling textures inside the buildings, only loaded
   when you enter... use your best judgement for the building type... the same textures when you enter it multiple times").
   Nothing here exists until you walk into a building: its textures are painted on a small canvas the first time they're
   asked for (a handful of 256 px ones, shared by every building of that look, thrown away when too many pile up) and the
   room's own meshes are dropped when you leave. Which look a building gets comes only from its key (where it stands) —
   a seeded pick, not Math.random — so the same building looks the same on every visit and on every device.
   Kinds: house (wood, laminate or carpet floors, painted walls, stippled ceiling), shop (vinyl tile / concrete / wood-look
   floors, painted drywall, dropped ceiling), school (speckled or checked vinyl tile, painted block walls with a darker
   lower band, dropped ceiling), office (carpet tile, drywall, dropped ceiling), industrial (sealed concrete, ribbed metal
   walls, exposed deck), Meijer (js/enh/stores.js: its own tiles). Every non-house gets the troffer lights that were made
   for Meijer (troffers() below). */
const ITX={}, IMT={};
function seedOf(k){ let h=2166136261; k=String(k); for(let i=0;i<k.length;i++){ h^=k.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; }
function prng(s){ return ()=>{ s=(s+0x6D2B79F5)|0; let t=Math.imul(s^(s>>>15),1|s); t=(t+Math.imul(t^(t>>>7),61|t))^t; return ((t^(t>>>14))>>>0)/4294967296; }; }
const pickOf=(a,R)=>a[Math.floor(R()*a.length)%a.length];
const gray=v=>'rgb('+(v|0)+','+(v|0)+','+(v|0)+')';
// name: [pixels w, pixels h, metres w, metres h, draw(ctx,w,h,rnd,a,b), clampV]
const TXM={
  planks:[256,256,1.2,1.2,(x,w,h,R)=>{ x.fillStyle='#e6e6e6'; x.fillRect(0,0,w,h); const rows=8, rh=h/rows;
    for(let i=0;i<rows;i++){ let px=-R()*128; while(px<w){ const L=96+R()*96; x.fillStyle=gray(205+R()*50); x.fillRect(px,i*rh,L,rh);
      x.strokeStyle='rgba(0,0,0,.24)'; x.lineWidth=1; x.strokeRect(px+.5,i*rh+.5,L,rh);
      x.strokeStyle='rgba(60,60,60,.13)'; for(let g=0;g<3;g++){ const gy=i*rh+4+R()*(rh-8); x.beginPath(); x.moveTo(px,gy); x.lineTo(px+L,gy+(R()-.5)*3); x.stroke(); }
      px+=L; } } }],
  carpet:[128,128,1,1,(x,w,h,R)=>{ x.fillStyle='#d2d2d2'; x.fillRect(0,0,w,h); for(let i=0;i<2600;i++){ x.fillStyle=gray(150+R()*105); x.globalAlpha=.4; x.fillRect(R()*w,R()*h,1.4,1.4); } x.globalAlpha=1; }],
  ctile:[256,256,1,1,(x,w,h,R)=>{ for(let i=0;i<4;i++){ const X=(i%2)*128, Y=(i>>1)*128; x.fillStyle=gray(198+R()*30); x.fillRect(X,Y,128,128);
      for(let j=0;j<500;j++){ x.fillStyle=gray(140+R()*115); x.globalAlpha=.35; x.fillRect(X+R()*128,Y+R()*128,1.5,1.5); } x.globalAlpha=1; }
    x.fillStyle='rgba(0,0,0,.28)'; for(const v of [0,128]){ x.fillRect(v,0,1,h); x.fillRect(0,v,w,1); } }],
  vct:[256,256,.61,.61,(x,w,h,R,mode)=>{ for(let i=0;i<4;i++){ const X=(i%2)*128, Y=(i>>1)*128; x.fillStyle=mode==='chk'?((i===1||i===2)?gray(168):gray(246)):gray(222+R()*18); x.fillRect(X,Y,128,128);
      for(let j=0;j<(mode==='chk'?40:170);j++){ x.fillStyle=gray(90+R()*110); x.globalAlpha=.3; x.fillRect(X+R()*128,Y+R()*128,2+R()*2,1+R()); } x.globalAlpha=1; }
    x.fillStyle='rgba(0,0,0,.2)'; for(const v of [0,128]){ x.fillRect(v,0,1,h); x.fillRect(0,v,w,1); } }],
  concrete:[256,256,2.4,2.4,(x,w,h,R)=>{ x.fillStyle='#d6d6d6'; x.fillRect(0,0,w,h);
    for(let i=0;i<70;i++){ const cx=R()*w, cy=R()*h, r=14+R()*40, g=x.createRadialGradient(cx,cy,0,cx,cy,r), d=R()<.5; g.addColorStop(0,d?'rgba(90,90,90,.16)':'rgba(255,255,255,.2)'); g.addColorStop(1,'rgba(128,128,128,0)'); x.fillStyle=g; x.fillRect(cx-r,cy-r,2*r,2*r); }
    for(let i=0;i<900;i++){ x.fillStyle=gray(120+R()*130); x.globalAlpha=.25; x.fillRect(R()*w,R()*h,1.3,1.3); } x.globalAlpha=1;
    x.fillStyle='rgba(0,0,0,.4)'; x.fillRect(0,0,2,h); x.fillRect(0,0,w,2); }],
  drywall:[128,128,2,2,(x,w,h,R)=>{ x.fillStyle='#fbfbfa'; x.fillRect(0,0,w,h); for(let i=0;i<500;i++){ x.fillStyle=gray(228+R()*27); x.globalAlpha=.5; x.fillRect(R()*w,R()*h,2,2); } x.globalAlpha=1; }],
  stipple:[128,128,1,1,(x,w,h,R)=>{ x.fillStyle='#f6f6f4'; x.fillRect(0,0,w,h); for(let i=0;i<2600;i++){ x.fillStyle=R()<.5?'rgba(150,150,145,.3)':'rgba(255,255,255,.8)'; x.fillRect(R()*w,R()*h,1.6,1.6); } }],
  // painted concrete block: courses of 0.2 x 0.4 m; the picture is 3.2 m tall, floor at the bottom, a darker band 1.2 m high (a, b = upper, lower colour)
  block:[256,512,1.6,3.2,(x,w,h,R,a,b)=>{ x.fillStyle=a; x.fillRect(0,0,w,h); const wh=Math.round(1.2*160); x.fillStyle=b; x.fillRect(0,h-wh,w,wh);
    x.fillStyle='rgba(0,0,0,.28)'; x.fillRect(0,h-wh-5,w,5);                                                 // the stripe where the two colours meet
    for(let r=0;r<16;r++){ const Y=r*32, off=r&1?32:0; for(let c=-1;c<5;c++){ x.fillStyle=R()<.5?'rgba(0,0,0,.05)':'rgba(255,255,255,.06)'; x.fillRect(c*64+off,Y,64,32); }
      x.fillStyle='rgba(0,0,0,.2)'; x.fillRect(0,Y,w,2); for(let c=0;c<5;c++) x.fillRect(c*64+off,Y,2,32); } },1],
  // painted wall over a darker wainscot (restaurants, banks, childcare): the picture is 3.2 m tall, floor at the bottom; a = upper, b = lower colour
  wains:[256,512,2,3.2,(x,w,h,R,a,b)=>{ x.fillStyle=a; x.fillRect(0,0,w,h); for(let i=0;i<900;i++){ x.fillStyle=R()<.5?'rgba(0,0,0,.035)':'rgba(255,255,255,.06)'; x.fillRect(R()*w,R()*(h-150),2,2); }
    const wh=144; x.fillStyle=b; x.fillRect(0,h-wh,w,wh); x.fillStyle='rgba(0,0,0,.18)'; for(let c=0;c<4;c++) x.fillRect(c*64,h-wh,2,wh);   /* panel joints */
    x.fillStyle='rgba(255,255,255,.12)'; x.fillRect(0,h-wh+6,w,2); x.fillStyle=b; x.fillRect(0,h-wh-8,w,8); x.fillStyle='rgba(0,0,0,.3)'; x.fillRect(0,h-wh-1,w,2); x.fillStyle='rgba(255,255,255,.18)'; x.fillRect(0,h-wh-8,w,2); },1],
  // rubber gym flooring: dark with coloured flecks
  rubber:[128,128,1,1,(x,w,h,R)=>{ x.fillStyle='#cfcfcf'; x.fillRect(0,0,w,h); for(let i=0;i<1400;i++){ x.fillStyle=R()<.15?'rgba(255,255,255,.6)':gray(120+R()*90); x.globalAlpha=.5; x.fillRect(R()*w,R()*h,1.6,1.6); } x.globalAlpha=1; }],
  metal:[256,256,1.6,1.6,(x,w,h)=>{ for(let i=0;i<16;i++){ const g=x.createLinearGradient(i*16,0,i*16+16,0); g.addColorStop(0,'#c8c8c8'); g.addColorStop(.35,'#f4f4f4'); g.addColorStop(.7,'#dcdcdc'); g.addColorStop(1,'#a8a8a8'); x.fillStyle=g; x.fillRect(i*16,0,16,h); } }],
  deck:[256,256,1.6,1.6,(x,w,h)=>{ for(let i=0;i<8;i++){ x.fillStyle=i&1?'#bdbdbd':'#e8e8e8'; x.fillRect(i*32,0,32,h); x.fillStyle='rgba(0,0,0,.18)'; x.fillRect(i*32,0,2,h); } }]
};
function itex(name,a,b){ const k=name+'|'+(a||'')+'|'+(b||''); if(ITX[k]) return ITX[k];
  const D=TXM[name], c=document.createElement('canvas'); c.width=D[0]; c.height=D[1]; D[4](c.getContext('2d'),D[0],D[1],prng(seedOf(k)),a,b);
  const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; if(D[5]) t.wrapT=THREE.ClampToEdgeWrapping; t.repeat.set(1/D[2],1/D[3]); t.anisotropy=8; return ITX[k]=t; }
function imat(name,tint,a,b,glow){ const k=name+'|'+tint+'|'+(a||'')+'|'+(b||''); if(IMT[k]) return IMT[k]; const t=itex(name,a,b), col=new THREE.Color(tint);
  const o={color:col.clone().multiplyScalar(.7),map:t,emissive:col.clone().multiplyScalar(glow||.22),emissiveMap:t,side:THREE.DoubleSide};
  return IMT[k]=window.FINISH?FINISH.room(o,name):new THREE.MeshLambertMaterial(o); }   /* relief, floor shine and darker corners: js/enh/finish.js */
function itexTrim(){ if(Object.keys(ITX).length<=14) return; for(const k in IMT) IMT[k].dispose(); for(const k in ITX) ITX[k].dispose(); for(const k in IMT) delete IMT[k]; for(const k in ITX) delete ITX[k]; }
const WALLS_HOUSE=['#f3eee3','#e9dfcc','#d9e2dc','#dfe6ee','#efe3cf','#e6d6d0','#d8dfc9','#f4f1ea'], FLOORS_HOUSE=[['planks','#d8b27f'],['planks','#8a5a36'],['planks','#b9b3a7'],['carpet','#cdbfa8'],['carpet','#9ba1a9'],['planks','#c99a62']];
function roomKind(r,SH){ if(SH) return 'store'; if(window.RINK&&RINK.arena(r)) return 'arena'; if(r.house) return 'house'; if(r.zone==='school') return 'school'; if(r.zone==='industrial') return 'industrial'; return (r.h||0)>12?'office':'shop'; }
// the look of one building's room, picked from its key alone: {kind, HC (ceiling height), wallM, floorM, ceilM, trof}
/* a business (js/enh/interiors.js, owner 2026-12-03): restaurant, bank, gym… from the map's business points in the building; in a
   strip of shops, the one nearest where you stand (the door you came in by). null = not a business we know: the kinds below */
function bizLook(r,SH){ if(!SH&&window.BOWLING&&window.INTERIOR&&BOWLING.isAlley(r)) return INTERIOR.look(Object.assign({},r,{biz:[{cls:'bowling_alley',sub:'bowling_alley',name:'',x:0,y:0}]}),prng(seedOf(r.key+'|biz')),null);   /* a bowling alley (js/enh/bowling.js) */
  if(SH||r.house||r.gym||!window.INTERIOR||!window.ROOFS||!ROOFS.bizOf||(window.RINK&&RINK.arena(r))) return null;
  if(r.furnish) return INTERIOR.look(Object.assign({},r,{biz:[{cls:r.furnish,sub:r.furnish,name:'',x:0,y:0}]}),prng(seedOf(r.key+'|biz')),null);   /* a building that says what it is (Traughber's school: js/enh/traughber.js) */
  r.biz=ROOFS.bizOf(r); if(!r.biz.length) return null; const at=r.kx?[(S.lng-r.cx)*r.kx,(S.lat-r.cy)*r.ky]:null;
  return INTERIOR.look(r,prng(seedOf(r.key+'|biz')),at); }
function roomLook(r,SH){
  const HM=(r.house&&window.HOMES&&window.INTERIOR&&INTERIOR.homeLook&&r.kx)?safe('home',()=>HOMES.spec(r.cx,r.cy,r.area||0,r.kx,r.ky)):null;
  const B=(HM&&HM.n==='315')?INTERIOR.homeLook(r.lvl):safe('biz look',()=>bizLook(r,SH));
  if(B){ const mk=(e,gl)=>imat(e[0],e[1],e[2]||0,e[3]||0,gl), L={kind:'biz',biz:B,trof:!B.fam||B.fam!=='home315',HC:B.HC};
    L.wallM=mk(B.wall); L.floorM=mk(B.floor,.18); L.ceilM=B.ceil[0]==='drop'?storeMat('ceil'):mk(B.ceil); return L; }
  const kind=roomKind(r,SH), R=prng(seedOf(r.key)), H=r.h||3, L={kind,trof:kind!=='house'};
  if(kind==='house'){ const f=pickOf(FLOORS_HOUSE,R); L.HC=Math.max(2.4,Math.min(2.7,H-.3));
    L.wallM=imat('drywall',pickOf(WALLS_HOUSE,R)); L.floorM=imat(f[0],f[1],0,0,.18); L.ceilM=imat('stipple','#f7f6f2'); }
  else if(kind==='store'){ L.HC=Math.max(5.4,Math.min(6.8,H-.6)); L.strips=true; L.wallM=imat('drywall','#ddd5c0'); L.floorM=storeMat('floor'); L.ceilM=storeMat('deck');   /* owner 2026-12-24, his photo of a Meijer: a high grey ribbed ceiling, steel trusses, long strip lights in rows */ L.biz=window.INTERIOR&&INTERIOR.storeLook?INTERIOR.storeLook(SH.brand):null; }   /* a Meijer / Walmart is stocked as a grocery (owner 2026-12-12) */
  else if(kind==='school'){ const w=pickOf([['#efe7cf','#c8b58d'],['#e9eef0','#7f9db5'],['#efe9dd','#8aa58a']],R), chk=R()<.4; L.HC=Math.max(2.6,Math.min(3.6,H-.4));                  // the ground floor of a two-storey school
    L.wallM=imat('block','#ffffff',w[0],w[1]); L.floorM=imat('vct','#ffffff',chk?'chk':'spk',0,.18); L.ceilM=storeMat('ceil');
    if(r.gym){ L.trof=false; L.HC=Math.max(6,Math.min(13,H-.9)); L.floorM=imat('planks','#e0b070',0,0,.2); L.ceilM=imat('deck','#e4e4e4'); } }   // the gymnasium: a varnished wood floor under a high roof deck
  else if(kind==='arena'){ L.trof=false; L.HC=Math.max(7,Math.min(11,H-.8)); L.wallM=imat('block','#ffffff','#dfe3e6','#8f9aa3'); L.floorM=imat('concrete','#cfcfcb',0,0,.2); L.ceilM=imat('deck','#d8dde2'); }   // an ice arena: full-height block walls (nothing outside is drawn from first person), concrete concourse, a roof deck that hides while you skate (chase camera)
  else if(kind==='office'){ L.HC=3; L.wallM=imat('drywall',pickOf(['#f4f3f0','#e6e8ea','#eee9df'],R)); L.floorM=imat('ctile',pickOf(['#9aa0a6','#7b8794','#a39d92','#6a6e73'],R),0,0,.18); L.ceilM=storeMat('ceil'); }
  else if(kind==='industrial'){ L.HC=Math.max(3.4,Math.min(5,H-.6)); L.wallM=imat('metal',pickOf(['#cfd3d6','#d8d0bf','#b9c3cc'],R)); L.floorM=imat('concrete','#d4d4d0',0,0,.18); L.ceilM=imat('deck','#dcdcdc'); }
  else { const f=pickOf([['vct','#ffffff','chk'],['vct','#efe4cc','spk'],['concrete','#d0d0cc'],['planks','#dcc7a6']],R); L.HC=Math.max(2.6,Math.min(3.3,H-.4));   // shop
    L.wallM=imat('drywall',pickOf(['#f3f1ec','#e3e5e6','#ece2cf','#dbe6ef'],R)); L.floorM=f[0]==='vct'?imat('vct',f[1],f[2],0,.18):imat(f[0],f[1],0,0,.18); L.ceilM=storeMat('ceil'); }
  return L; }
/* the gymnasium (owner 2026-11-23, two photos of Traughber's gym): tan block walls with a dark stripe under white upper walls with
   tall black acoustic panels, tall narrow windows high up, a black wall pad, banners, a flag, folded bleachers along a wall, a
   scoreboard, a maple floor with the court lines, hoops, and white steel roof trusses with round high-bay lights hung from them */
function gymDecor(g,p,HC,r,TH2){
  /* works for any school gym (owner 2026-11-24), whatever its outline: everything is measured along the room's own long axis
     (its longest wall) and across it, trusses and lights are cut to the inside of the outline, and the doors and windows are
     the room's real ones (r.doors, r.win: the same openings the outside shows) — nothing painted on that isn't there */
  const o=TH2+.014, tan=[], stripe=[], ora=[], panel=[], pad=[], ban=[], gold=[], dfr=[];
  const n=p.length, DH=2.12;
  const gaps=i=>(r.doors||[]).filter(d=>d.ei===i).map(d=>[d.s0-.15,d.s1+.15]).sort((a,b)=>a[0]-b[0]);
  const wins=i=>(r.win||[]).filter(w=>w.ei===i);
  let best=0, bi=0;
  for(let i=0;i<n;i++){ const a=p[i], b=p[(i+1)%n], L=Math.hypot(b[0]-a[0],b[1]-a[1]); if(L>best){ best=L; bi=i; } }
  const a0=p[bi], a1=p[(bi+1)%n], ang=Math.atan2(a1[1]-a0[1],a1[0]-a0[0]), UX=Math.cos(ang), UY=Math.sin(ang), VX=-UY, VY=UX;
  let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9; for(const q of p){ const u=q[0]*UX+q[1]*UY, v=q[0]*VX+q[1]*VY; u0=Math.min(u0,u); u1=Math.max(u1,u); v0=Math.min(v0,v); v1=Math.max(v1,v); }
  const LU=u1-u0, LV=v1-v0, um=(u0+u1)/2, vm=(v0+v1)/2, cx=UX*um+VX*vm, cy=UY*um+VY*vm;     // the room's middle and its size along / across
  // where a line across the room (at u) is inside the outline: the stretch round the middle, from wall to wall
  const across=u=>{ const hits=[]; for(let i=0;i<n;i++){ const a=p[i], b=p[(i+1)%n], ua=a[0]*UX+a[1]*UY, ub=b[0]*UX+b[1]*UY; if((ua>u)===(ub>u)) continue;
      const t=(u-ua)/(ub-ua); hits.push((a[0]+(b[0]-a[0])*t)*VX+(a[1]+(b[1]-a[1])*t)*VY); }
    hits.sort((x,y)=>x-y); let seg=null; for(let k=0;k+1<hits.length;k+=2){ const s0=hits[k], s1=hits[k+1]; if(!seg||s1-s0>seg[1]-seg[0]) seg=[s0,s1]; } return seg; };
  /* where a line along the room (at v) is inside the outline: the stretch from end to end (the other way round from `across`) */
  const along=v=>{ const hits=[]; for(let i=0;i<n;i++){ const a=p[i], b=p[(i+1)%n], va=a[0]*VX+a[1]*VY, vb=b[0]*VX+b[1]*VY; if((va>v)===(vb>v)) continue;
      const t=(v-va)/(vb-va); hits.push((a[0]+(b[0]-a[0])*t)*UX+(a[1]+(b[1]-a[1])*t)*UY); }
    hits.sort((x,y)=>x-y); let seg=null; for(let k=0;k+1<hits.length;k+=2){ const s0=hits[k], s1=hits[k+1]; if(!seg||s1-s0>seg[1]-seg[0]) seg=[s0,s1]; } return seg; };
  const wallOf=i=>{ const a=p[i], b=p[(i+1)%n], L=Math.hypot(b[0]-a[0],b[1]-a[1]), ux=(b[0]-a[0])/L, uy=(b[1]-a[1])/L; return {i,a,b,L,ux,uy,nx:uy,ny:-ux}; };
  // the long wall facing the longest one (for the bleachers) and the longest wall across (for the scoreboard)
  let opp=null, cross=null; for(let i=0;i<n;i++){ if(i===bi) continue; const w=wallOf(i), par=Math.abs(w.ux*UX+w.uy*UY), mid=((w.a[0]+w.b[0])/2)*VX+((w.a[1]+w.b[1])/2)*VY;
    if(par>.95&&w.L>4&&(!opp||Math.abs(mid-(a0[0]*VX+a0[1]*VY))*w.L>opp.sc)) opp={...w,sc:Math.abs(mid-(a0[0]*VX+a0[1]*VY))*w.L};
    if(par<.3&&(!cross||w.L>cross.L)) cross=w; }
  const PH=Math.min(HC-1.2,7.6);
  for(let i=0;i<n;i++){ const a=p[i], b=p[(i+1)%n], L=Math.hypot(b[0]-a[0],b[1]-a[1]); if(L<3) continue;
    const ux=(b[0]-a[0])/L, uy=(b[1]-a[1])/L, nx=uy, ny=-ux, at=(t,off)=>[a[0]+ux*t-nx*off,a[1]+uy*t-ny*off];
    const spans=[]; { let t=.2; for(const [g0,g1] of gaps(i)){ if(g0>t) spans.push([t,g0]); t=Math.max(t,g1); } if(L-.2>t) spans.push([t,L-.2]); }
    /* owner 2026-12-20 (photo of the real gym): tan block to 4.3 m with a dark band on top, orange walls above it, no panels or banners */
    for(const [t0,t1] of spans) quad(tan,at(t0,o),at(t1,o),0,4.3);
    quad(stripe,at(.2,o),at(L-.2,o),4.3,4.45);
    const W2=wins(i).slice().sort((x,y)=>x.s0-y.s0); { let cur=.2; for(const w of W2){ if(w.s0>cur) quad(ora,at(cur,o),at(w.s0,o),4.45,HC); quad(ora,at(w.s0,o),at(w.s1,o),4.45,w.b); quad(ora,at(w.s0,o),at(w.s1,o),w.h,HC); cur=Math.max(cur,w.s1); } if(L-.2>cur) quad(ora,at(cur,o),at(L-.2,o),4.45,HC); }
    for(const d of (r.doors||[]).filter(d=>d.ei===i)){ const h=DH+.12;                                                                           // a frame round each real door
      quad(dfr,at(d.s0-.14,o+.02),at(d.s0,o+.02),0,h); quad(dfr,at(d.s1,o+.02),at(d.s1+.14,o+.02),0,h); quad(dfr,at(d.s0-.14,o+.02),at(d.s1+.14,o+.02),DH,h); }
  }
  const mk=(arr,col,emi)=>{ if(arr.length){ const m=rmat('gym'+col,col,emi||0x000000); (GYMM.list=GYMM.list||[]).includes(m)||GYMM.list.push(m); g.add(meshOf(arr,m)); } };
  mk(tan,0xb9aa8e,0x2c271c); mk(stripe,0x8a7d66,0x1c1912); mk(ora,0xe0915c,0x4a2a14); mk(dfr,0x7a5a34,0x1e1608);
  /* the blue sign over a door, as in the photo */
  { const dd=(r.doors||[]).find(d=>cross&&d.ei===cross.i)||(r.doors||[])[0]; if(dd){ const w=wallOf(dd.ei), sm=(dd.s0+dd.s1)/2, c=document.createElement('canvas'); c.width=460; c.height=100; const x=c.getContext('2d'); x.fillStyle='#e0842c'; x.fillRect(0,0,460,100); x.fillStyle='#14306a'; x.fillRect(6,6,448,88); x.fillStyle='#fff'; x.font='bold 40px Arial, sans-serif'; x.textAlign='center'; x.fillText('TRAUGHBER',230,50); x.font='bold 30px Arial, sans-serif'; x.fillText('JUNIOR HIGH',230,86);
      const m=new THREE.Mesh(new THREE.PlaneGeometry(2.3,.5),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c)})); m.position.set(w.a[0]+w.ux*sm-w.nx*(TH2+.03),2.95,-(w.a[1]+w.uy*sm-w.ny*(TH2+.03))); m.rotation.y=Math.atan2(-w.nx,w.ny); g.add(m); } }
  // the floor: court lines on the maple, along the room's long side
  const CL=Math.max(10,Math.min(28,LU-4)), CW=Math.max(6,Math.min(15,LV-3));
  const R3=window.HOOPGAME?HOOPGAME.line(CL,CW):Math.min(6,CW/2-.45);   /* the three-point line's radius: js/enh/hoops.js scores by the same one */
  ROOM.court={cx,cy,ang,CL,CW,R3}; ROOM.board=null;
  { const c=document.createElement('canvas'); c.width=1024; c.height=Math.round(1024*CW/CL); const x=c.getContext('2d'), sx=c.width/CL, sy=c.height/CW;
    x.strokeStyle='#1d1a16'; x.fillStyle='rgba(0,0,0,0)'; x.lineWidth=5; x.strokeRect(4,4,c.width-8,c.height-8);
    x.beginPath(); x.moveTo(c.width/2,0); x.lineTo(c.width/2,c.height); x.stroke();
    x.beginPath(); x.arc(c.width/2,c.height/2,1.8*sx,0,7); x.stroke();
    for(const e of [0,1]){ const X=e?c.width:0, d=e?-1:1; x.strokeRect(e?X-5.8*sx:X,c.height/2-2.45*sy,5.8*sx,4.9*sy);
      x.beginPath(); x.arc(X+d*5.8*sx,c.height/2,1.8*sx,e?Math.PI/2:-Math.PI/2,e?Math.PI*1.5:Math.PI/2); x.stroke();
      const hx=X+d*1.65*sx, m=c.height/2;                       /* round the middle of the ring, straight back to the baseline */
      x.beginPath(); x.moveTo(X,m-R3*sy); x.lineTo(hx,m-R3*sy); x.ellipse(hx,m,R3*sx,R3*sy,0,-Math.PI/2,Math.PI/2,!!e); x.lineTo(X,m+R3*sy); x.stroke(); }
    const t=new THREE.CanvasTexture(c); t.anisotropy=8;
    const m=new THREE.Mesh(new THREE.PlaneGeometry(CL,CW),new THREE.MeshBasicMaterial({map:t,transparent:true,opacity:.75,depthWrite:false}));
    m.rotation.x=-Math.PI/2; m.rotation.z=ang; m.position.set(cx,.016,-cy); m.renderOrder=2; g.add(m); }
  /* bleachers (owner 2026-12-20, photo of black ones with yellow letters): 14 rows, 7 m tall, black with one big yellow TBJS across the middle;
     a wall switch rolls them out or folds them against the wall (10 s); out, they are solid */
  ROOM.ble=null;
  if(opp){ const ds=(r.doors||[]).filter(d=>d.ei===opp.i).map(d=>[d.s0-1,d.s1+1]).sort((x,y)=>x[0]-y[0]); let sp=null, t=.5;
    for(const [g0,g1] of ds.concat([[opp.L-.5,opp.L]])){ if(g0-t>(sp?sp[1]-sp[0]:0)) sp=[t,g0]; t=Math.max(t,g1); }
    const bl=sp?Math.min(sp[1]-sp[0]-.5,opp.L*.7,30):0;
    if(bl>=5){ const {a,ux,uy,nx,ny}=opp, sm=(sp[0]+sp[1])/2, NS=14, rise=.5, run=.56, mx=a[0]+ux*sm-nx*(TH2+.04), my=a[1]+uy*sm-ny*(TH2+.04), B=new THREE.Group();
      B.position.set(mx,0,-my); B.rotation.y=Math.atan2(uy,ux); g.add(B);                 /* local x along the wall, local -z into the room */
      const blk=rmat('bleachB',0x17181b,0x060607), deckM=rmat('bleachD',0x26282c,0x0a0a0c);
      /* one big TBJS across the middle of the stack, drawn on one canvas and cut into a slice per row (owner 2026-12-20: "big letters in the middle, not the small ones all over") */
      const key='bleachBig'+Math.round(bl*4), rm=(()=>{ if(!MATS[key]){ const w=2048, h=Math.max(64,Math.round(w*NS*rise/bl)), c=document.createElement('canvas'); c.width=w; c.height=h; const x=c.getContext('2d');
          x.fillStyle='#16171a'; x.fillRect(0,0,w,h); x.fillStyle='#f4c430'; x.font='bold '+Math.round(h*.8)+'px Impact, Arial Black, sans-serif'; x.textAlign='center'; x.textBaseline='middle'; x.fillText('TBJS',w/2,h*.54);
          x.fillStyle='#2a2c31'; for(let k=0;k<NS;k++) x.fillRect(0,k*h/NS,w,Math.max(2,h/NS*.07));
          const tx=new THREE.CanvasTexture(c); tx.anisotropy=4; MATS[key]=[]; for(let k=0;k<NS;k++){ const t=tx.clone(); t.needsUpdate=true; t.repeat.set(1,1/NS); t.offset.set(0,k/NS); const m=new THREE.MeshLambertMaterial({map:t,emissive:0x0d0d0d}); MATS[key].push(m); (GYMM.list=GYMM.list||[]).push(m); } }
        return MATS[key]; })(), rows=[];
      const back=new THREE.Mesh(new THREE.BoxGeometry(bl,NS*rise,.06),blk); back.position.set(0,NS*rise/2,-.03); B.add(back);
      for(let i=0;i<NS;i++){ const f=new THREE.Mesh(new THREE.BoxGeometry(bl,rise,.06),[blk,blk,deckM,blk,blk,rm[i]]), d=new THREE.Mesh(new THREE.BoxGeometry(bl,.05,1),deckM); B.add(f); B.add(d); rows.push({f,d}); }
      const poles=new THREE.Group(); B.add(poles);                                          /* a rail with loops at each end of the front row, like the photo's */
      for(const sg of [-1,1]){ const px=sg*(bl/2-.35), pm=rmat('hcab',0x1b1c1f,0x050506), p1=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,3.4,8),pm); p1.position.set(px,1.7,0); poles.add(p1);
        for(const y of [.9,1.6,2.3,3.0]){ const lp=new THREE.Mesh(new THREE.TorusGeometry(.2,.012,6,14),pm); lp.rotation.y=Math.PI/2; lp.position.set(px,y,-.05); poles.add(lp); } }
      const ble={B,rows,poles,NS,rise,run,bl,mx,my,ux,uy,nx,ny,depth:1,o:BLEO[r.key]||0,t:BLEO[r.key]||0}; ROOM.ble=ble; blePose(); } }
  // the scoreboard high on the end wall, beside any window there
  /* a second board on the opposite end wall (owner 2026-12-19: "put another Scoreboard on the other side of the gym"): the same canvas and texture, so both always show the same score and clock */
  let cross2=null; if(cross){ for(let i=0;i<n;i++){ if(i===cross.i) continue; const w=wallOf(i); if(Math.abs(w.ux*UX+w.uy*UY)<.3&&w.L>=6&&w.nx*cross.nx+w.ny*cross.ny<-.5&&(!cross2||w.L>cross2.L)) cross2=w; } }
  { const y=Math.min(HC-2.2,6.2); let tex=null;
    for(const cw of [cross,cross2]){ if(!cw) continue; const {i,a,L,ux,uy,nx,ny}=cw, W2=wins(i); let sm=null;
      for(let k=0;k<30&&sm==null;k++){ const s=L/2+(k%2?1:-1)*Math.ceil(k/2)*.8; if(s>2.3&&s<L-2.3&&W2.every(w=>s+2.2<w.s0||s-2.2>w.s1||y+.9<w.b||y-.9>w.h)) sm=s; }
      if(sm==null) continue;
      if(!tex){ const c=document.createElement('canvas'); c.width=320; c.height=128; const x=c.getContext('2d'); x.fillStyle='#0c0d10'; x.fillRect(0,0,320,128); x.fillStyle='#e8a43a'; x.font='bold 30px monospace'; x.fillText('SCOREBOARD',22,70);
        tex=new THREE.CanvasTexture(c); ROOM.board={canvas:c,tex}; }   /* js/enh/hoops.js keeps the score on it */
      const m=new THREE.Mesh(new THREE.PlaneGeometry(3.9,1.56),new THREE.MeshBasicMaterial({map:tex})), q=[a[0]+ux*sm-nx*(TH2+.03),a[1]+uy*sm-ny*(TH2+.03)];
      m.position.set(q[0],y,-q[1]); m.rotation.y=Math.atan2(-nx,ny); g.add(m); } }
  /* the PA (owner 2026-12-19: "put the speakers in the spots at Traughber junior high in the gym"): four black two-way cabinets hung
     on cables from the trusses, spread over the ceiling, some over the middle, and a floor subwoofer in
     a corner at each end. Their spots are kept in ROOM.spk (room metres, three.js axes: x, up, -y) for the sound (js/enh/gymaudio.js) */
  if(window.GYMSPK){ const list=[], SY=Math.max(3.6,Math.min(HC-1.9,7.6)), TY=HC-1.4, P2=(u,v)=>[UX*u+VX*v,UY*u+VY*v];
    const put=(kind,u,v,y,o)=>{ const q=P2(u,v), m=GYMSPK.make(kind,rmat,o), k=(o&&o.k!=null)?o.k:1, dx=(cx-q[0])*k, dz=-(cy-q[1])*k, d=Math.hypot(dx,dz)||.01, ty=kind==='sub'?y:1.4;
      m.position.set(q[0],y,-q[1]); m.rotation.order='YXZ'; m.rotation.y=Math.atan2(dx,dz); m.rotation.x=kind==='sub'?0:Math.atan2(y-ty,d); g.add(m);
      const dy=ty-y, dl=Math.hypot(dx,dy,dz); list.push({sub:kind==='sub',x:q[0],y:y,z:-q[1],dx:dx/dl,dy:dy/dl,dz:dz/dl}); };
    /* spread over the ceiling, not along the walls (owner 2026-12-19): two rows of three hung cabinets over the floor, each aimed mostly down and a little toward the middle; a floor subwoofer in a corner at each end */
    /* staggered, so some hang over the middle of the floor and not only toward the sides: two toward each side at the ends, two over the centre line between them */
    for(const [f,r] of [[-.33,-1],[-.33,1],[.33,-1],[.33,1],[-.12,0],[.12,0]]){ const u=um+f*LU, seg=across(u);
      if(seg&&seg[1]-seg[0]>=9){ const sm=(seg[0]+seg[1])/2, off=r*Math.min(5.5,(seg[1]-seg[0])/4); put('hung',u,sm+off,SY,{cable:TY-(SY+.35),k:.25}); } }
    for(const e of [-1,1]){ const us=um+e*(LU/2-TH2-.6), sg=across(us); if(sg&&sg[1]-sg[0]>=6) put('sub',us,e<0?sg[1]-TH2-.7:sg[0]+TH2+.7,.35); }
    if(list.length) ROOM.spk=list; }
  // the hoops hang up under the trusses on cables; a wall switch lowers them slowly (owner 2026-11-24), another raises them again
  { const list=[], up=Math.max(1.5,HC-1.4-4.12-1.5), o0=HOOPO[r.key]||[];
    /* the two end baskets (e = which end) and, across the court from each other, two side baskets (owner 2026-12-19): board toward the wall, rim toward the middle; ax = the way the rim points away from the board's plane */
    const sv=(()=>{ let half=CW/2+.5; for(const q of [1,-1]){ const seg=across(um+q*CL/4); if(!seg) return 0; half=Math.min(half,(seg[1]-seg[0])/2-TH2-2.4); } return half>=3?half:0; })();   /* quarter point, so the divider curtain at the middle isn't in the way */
    const specs=[[-1,0],[1,0]].concat(sv?[[-1,1],[1,1],[-1,-1],[1,-1]]:[]);   /* a pair on each side of the divider curtain */
    for(const [e,side] of specs){ const hx=side?cx+UX*side*CL/4+VX*e*sv:cx+UX*e*(CL/2-1.2), hy=side?cy+UY*side*CL/4+VY*e*sv:cy+UY*e*(CL/2-1.2), th=side?ang+Math.PI/2:ang, H=new THREE.Group(); H.position.set(hx,0,-hy); H.rotation.y=th; g.add(H); const S=new THREE.Group(); H.add(S);
      /* the hoop as in the owner's photo (2026-12-20): a clear glass board in a white frame hung from a beam under the roof by a centre pole and two slanted struts */
      if(!MATS.glassB) MATS.glassB=new THREE.MeshLambertMaterial({color:0xcfe3ea,emissive:0x1a2428,transparent:true,opacity:.3,side:THREE.DoubleSide,depthWrite:false});
      const bb=new THREE.Mesh(new THREE.BoxGeometry(.03,1.05,1.8),MATS.glassB); bb.position.set(0,3.6,0); S.add(bb);
      const wm=rmat('boardfr',0xf2f2f2,0x383838), fb=(sx,sy,sz,y,z)=>{ const m=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),wm); m.position.set(0,y,z); S.add(m); };
      fb(.07,.05,1.85,4.125,0); fb(.07,.05,1.85,3.075,0); fb(.07,1.05,.05,3.6,.9); fb(.07,1.05,.05,3.6,-.9);
      fb(.075,.025,.6,3.53,0); fb(.075,.025,.6,3.17,0); fb(.075,.36,.025,3.35,.3); fb(.075,.36,.025,3.35,-.3);
      const beam=new THREE.Mesh(new THREE.BoxGeometry(.12,.14,3.2),rmat('hcab',0x1b1c1f,0x050506)); beam.position.set(.1*e,6,0); H.add(beam);
      const rim=new THREE.Mesh(new THREE.TorusGeometry(.23,.015,6,20),rmat('rim',0xe8571a,0x401808)); rim.rotation.x=Math.PI/2; rim.position.set(-.45*e,3.05,0); S.add(rim);
      const net=new THREE.Mesh(new THREE.CylinderGeometry(.23,.13,.4,12,1,true),new THREE.MeshBasicMaterial({color:0xf4f4f4,wireframe:true})); net.position.set(-.45*e,2.85,0); S.add(net);
      const arm=new THREE.Mesh(new THREE.BoxGeometry(.5,.05,.05),rmat('harm',0x2a2c30,0x08080a)); arm.position.set(-.25*e,3.05,0); S.add(arm);
      const cabs=[0,-1,1].map(z=>{ const c=new THREE.Mesh(new THREE.CylinderGeometry(z?.02:.035,z?.02:.035,1,8),rmat('hcab',0x1b1c1f,0x050506)); c.position.set(.1*e,0,0); S.add(c); return c; });
      list.push({H,S,cabs,beam,e,side:!!side,ax:[Math.cos(th),Math.sin(th)],o:o0[list.length]||0,t:o0[list.length]||0}); }
    ROOM.hoops={list,up,top:HC-1.4,o:Math.max(0,...list.map(q=>q.o)),t:Math.max(0,...list.map(q=>q.t)),lt:0}; ROOM.hoops.lt=ROOM.hoops.t; hoopPose(); }
  /* a gym divider curtain across the middle (owner 2026-12-19, from his photo of Traughber's): a grey vinyl curtain rolled up in a lumpy tube hung just under the middle truss; a wall switch lowers it
     (12 s) to a hand's width off the floor and it splits the gym in two (walking can't cross it); the switch raises it again. */
  { const seg0=along(vm), yb=HC-1.4, seg=seg0&&[seg0[0]+5,seg0[1]-5];   /* owner 2026-12-20: it runs the long way down the middle; stops 5 m short of each end so the end hoops stay clear */
    if(seg&&seg[1]-seg[0]>=8){ const s0=seg[0], s1=seg[1], W=s1-s0, uc2=(s0+s1)/2, c=[UX*uc2+VX*vm,UY*uc2+VY*vm], C=new THREE.Group();
      C.position.set(c[0],0,-c[1]); C.rotation.y=ang; g.add(C);                      /* local x runs along the room, local z across it */
      const top=yb-.3, hD=top-.12, cm=rmat('curt',0x5b5e63,0x202225), cm2=rmat('curtd',0x44474b,0x141517);
      const tg=new THREE.CylinderGeometry(.24,.24,W,12,Math.max(8,Math.round(W/.45)),false); tg.rotateZ(Math.PI/2); { const ps=tg.attributes.position; for(let i=0;i<ps.count;i++){ const x=ps.getX(i), y=ps.getY(i), z=ps.getZ(i), k=1+.13*Math.sin(x*2.3)+.07*Math.sin(x*5.1+1); ps.setY(i,y*k+.04*Math.sin(x*.9)); ps.setZ(i,z*k); } tg.computeVertexNormals(); }
      const tube=new THREE.Mesh(tg,cm); tube.position.set(0,top,0); C.add(tube);
      const sg=new THREE.PlaneGeometry(W,1,Math.max(12,Math.round(W/.1)),1); { const ps=sg.attributes.position; for(let i=0;i<ps.count;i++){ ps.setZ(i,.035*Math.sin(ps.getX(i)*Math.PI*2/.3)); } sg.computeVertexNormals(); }
      const sheet=new THREE.Mesh(sg,cm2.clone()); sheet.material.side=THREE.DoubleSide; C.add(sheet);
      const rail=new THREE.Mesh(new THREE.BoxGeometry(W,.03,.03),rmat('hcab',0x1b1c1f,0x050506)); rail.position.set(0,yb-.03,0); C.add(rail);
      for(let x=-W/2+1.2;x<W/2-.6;x+=3){ const hk=new THREE.Mesh(new THREE.BoxGeometry(.07,.12,.07),rmat('hcab',0x1b1c1f,0x050506)); hk.position.set(x,yb-.1,0); C.add(hk); }
      const bar=new THREE.Mesh(new THREE.BoxGeometry(W,.06,.06),rmat('hcab',0x1b1c1f,0x050506)); C.add(bar);       /* the weighted hem */
      ROOM.curt={C,tube,sheet,bar,top,hD,W,uc:vm,UX:VX,UY:VY,ang,s0,s1,o:CURTO[r.key]||0,t:CURTO[r.key]||0}; curtPose(); } }
  /* the roof: white steel trusses across the room every ~6 m, each running wall to wall (cut to the inside of the outline, so
     none pokes through a wall), with round high-bay lights hung under them, kept 1.8 m clear of the walls */
  { const nT=Math.max(2,Math.floor(LU/6)), yb=HC-1.4, yt=HC-.2, rows=[];
    for(let k=0;k<nT;k++){ const u=u0+(k+.5)*LU/nT, seg=across(u); if(!seg) continue; const s0=seg[0]+TH2+.12, s1=seg[1]-TH2-.12; if(s1-s0<4) continue; rows.push({k,u,s0,s1,n:Math.max(4,Math.round((s1-s0)/2.4))}); }
    const trussM=rmat('truss',0xeeeeea,0x2a2a28), boxG=new THREE.BoxGeometry(1,.09,.09), dm=new THREE.Object3D(), nD=rows.reduce((t,q)=>t+q.n,0)||1;
    const chords=new THREE.InstancedMesh(boxG,trussM,Math.max(1,rows.length*2)), diags=new THREE.InstancedMesh(boxG,trussM,nD);
    let ci=0, di=0; const bulbs=[], P=(u,v)=>[UX*u+VX*v,UY*u+VY*v], rotV=Math.atan2(VY,VX);
    for(const q of rows){ const L=q.s1-q.s0, m=P(q.u,(q.s0+q.s1)/2);
      for(const y of [yb,yt]){ dm.position.set(m[0],y,-m[1]); dm.rotation.set(0,rotV,0); dm.scale.set(L,1,1); dm.updateMatrix(); chords.setMatrixAt(ci++,dm.matrix); }
      for(let j=0;j<q.n;j++){ const a=q.s0+j*L/q.n, b=a+L/q.n, up=j%2===0, ya=up?yb:yt, yc=up?yt:yb, e=P(q.u,(a+b)/2), L2=Math.hypot(L/q.n,yc-ya);
        dm.position.set(e[0],(ya+yc)/2,-e[1]); dm.rotation.set(0,rotV,0); dm.rotateZ(Math.atan2(yc-ya,L/q.n)); dm.scale.set(L2,1,1); dm.updateMatrix(); diags.setMatrixAt(di++,dm.matrix); }
      /* the lights sit up on the ceiling (owner 2026-12-19: "put it on the ceiling instead of those metal poles"): halfway between two trusses, not hung from them */
      const u2=q.u+LU/nT/2, sg2=u2<u0+LU-1.2?across(u2):null; if(!sg2) continue;
      const c0=sg2[0]+TH2+1.8, c1=sg2[1]-TH2-1.8, nb=c1<c0?0:Math.max(1,Math.round((c1-c0)/7)+1);                                               // lights every ~7 m along it
      for(let j=0;j<nb;j++) bulbs.push([...P(u2,nb>1?c0+j*(c1-c0)/(nb-1):(c0+c1)/2),q.k%2]); }
    chords.count=ci; diags.count=di; chords.instanceMatrix.needsUpdate=diags.instanceMatrix.needsUpdate=true; chords.frustumCulled=diags.frustumCulled=false; g.add(chords); g.add(diags);
    // round UFO high-bay lights (owner 2026-11-24, product photo): black finned body with a ring, hook up to the truss, white lens under it, a soft glow
    // two banks of lights (every other truss), one per switch (owner 2026-11-24: "add light switches in the gym")
    /* night lights (owner 2026-11-24: "a small set of lights remained on when both switches were off"): about one in six, spread out along
       the trusses, are on no switch (bank 2), like the store's. Each bank still has at least one light so a small gym keeps its night light. */
    bulbs.forEach((q,i)=>{ if(i%6===3) q[2]=2; }); if(bulbs.length&&!bulbs.some(q=>q[2]===2)) bulbs[Math.floor(bulbs.length/2)][2]=2;
    const n=Math.max(1,bulbs.length), dark=rmat('ufo',0x16181b,0x050506), lms=[0,1,2].map(()=>new THREE.MeshBasicMaterial({color:0xffffff,map:lensTex(),side:THREE.DoubleSide})),
      body=new THREE.InstancedMesh(ufoBody(),dark,n), hook=new THREE.InstancedMesh(ufoHook(),rmat('ufohook',0xb8bcc2,0x30323a),n), glowM=new THREE.MeshBasicMaterial({map:roundGlow(),transparent:true,opacity:.5,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,toneMapped:false});
    const cnt=[0,1,2].map(k=>bulbs.filter(q=>q[2]===k).length);
    const lens=[0,1,2].map(k=>new THREE.InstancedMesh(new THREE.CircleGeometry(.31,16),lms[k],Math.max(1,cnt[k]))), knob=[0,1,2].map(k=>new THREE.InstancedMesh(new THREE.CylinderGeometry(.07,.075,.07,16),lms[k],Math.max(1,cnt[k]))),
      halo=[0,1,2].map(k=>new THREE.InstancedMesh(new THREE.CircleGeometry(1.1,12),glowM,Math.max(1,cnt[k]))), ci2=[0,0,0];
    bulbs.forEach(([bx,by,bk],i)=>{ const y=HC-.16, j2=ci2[bk]++;   /* a low flush-mounted body against the ceiling, no hook or hanger */
      dm.rotation.set(0,(i*1.7)%6.28,0); dm.scale.set(1,.35,1); dm.position.set(bx,y,-by); dm.updateMatrix(); body.setMatrixAt(i,dm.matrix);
      dm.rotation.set(Math.PI/2,0,0); dm.scale.set(1,1,1); dm.position.set(bx,y+.01,-by); dm.updateMatrix(); lens[bk].setMatrixAt(j2,dm.matrix);
      dm.rotation.set(0,0,0); dm.position.set(bx,y-.005,-by); dm.updateMatrix(); knob[bk].setMatrixAt(j2,dm.matrix);
      dm.rotation.set(Math.PI/2,0,0); dm.position.set(bx,y-.08,-by); dm.updateMatrix(); halo[bk].setMatrixAt(j2,dm.matrix); });
    body.count=bulbs.length; hook.count=0; for(const k of [0,1,2]){ lens[k].count=knob[k].count=halo[k].count=cnt[k]; halo[k].renderOrder=1; }
    for(const o of [body,hook,...lens,...knob,...halo]){ o.instanceMatrix.needsUpdate=true; o.frustumCulled=false; g.add(o); }
    ROOM.glow=[[halo[0]],[halo[1]],[halo[2]]]; ROOM.tro=lms; }
}
/* a second floor for the big schools (owner 2026-12-04): the same building built again as its own room, raised FH m (eyes too), no outside doors,
   a stairwell in the same place on both floors; stepping on it fades to the other floor */
const FH=4;
let LVL=0, LVLCD=false, LVLBUSY=false;
const eyeH=()=>(window.PEOPLE?PEOPLE.eye():1.62)+(LVL&&IN.rec?FH:0)+(W.jumpY||0)+(W.sitY||0);
const is315=r=>{ if(!(r&&r.house&&r.kx&&window.HOMES&&window.INTERIOR&&INTERIOR.homeLook)) return false; if(r._is315==null) r._is315=!!safe('home',()=>{ const h=HOMES.spec(r.cx,r.cy,r.area||0,r.kx,r.ky); return h&&h.n==='315'; }); return r._is315; };
const upOf=r=>{ if(!(r&&((r.furnish==='schoolrooms'&&(r.area||0)>1500)||is315(r)))) return null; return r.up||(r.up=Object.assign({},r,{key:r.key+'|2',base:r.key,src:r,lvl:1,planDoors:r.planDoors||r.doors,doors:[],garages:[],up:null})); };
/* a school's gym inside its own outline (js/enh/schools.js): block walls to the high roof, open double doors to the halls, a maple
   floor and everything a gym has (gymDecor). Upstairs it is just walls: you go in from the ground floor */
function gymZone(g,r,GZ,TH2){
  const Z=GZ.ring, up=r.lvl===1, H=up?3.4:GZ.h, DH=2.12, ways=up?[]:GZ.ways;
  const wm=rmat('gzwall',0xe7ddc6,0x4a4636), lf=rmat('gzleaf',0x8a2a22,0x2a0c08), gl=rmat('gzglass',0x9db4c6,0x2a333a), bar=rmat('gzbar',0xd0d4d8,0x40444a); wm.side=THREE.DoubleSide;
  const wall=[];
  for(let j=0;j<4;j++){ const a=Z[j], b=Z[(j+1)%4], L=Math.hypot(b[0]-a[0],b[1]-a[1]), ux=(b[0]-a[0])/L, uy=(b[1]-a[1])/L, nx=uy, ny=-ux, at=(t,o)=>[a[0]+ux*t-nx*o,a[1]+uy*t-ny*o];
    const gaps=ways.filter(w=>w.ei===j).sort((x,y)=>x.s0-y.s0);
    for(const o of [0,TH2]){ let t=o; for(const q of gaps){ if(q.s0>t) quad(wall,at(t,o),at(q.s0,o),0,H); quad(wall,at(q.s0,o),at(q.s1,o),DH,H); t=Math.max(t,q.s1); } if(L-o>t) quad(wall,at(t,o),at(L-o,o),0,H); }
    for(const q of gaps){ quad(wall,at(q.s0,0),at(q.s0,TH2),0,DH); quad(wall,at(q.s1,0),at(q.s1,TH2),0,DH);
      if(q.ext) continue;                                                        // outside doors swing by themselves
      for(const [s,sg] of [[q.s0,1],[q.s1,-1]]){ const w=(q.s1-q.s0)/2-.03, H2=new THREE.Group(), h=at(s,-.02);        // the two leaves, propped open into the hall
        H2.position.set(h[0],0,-h[1]); H2.rotation.y=Math.atan2(uy,ux)+(sg>0?0:Math.PI)-sg*Math.PI*.56; g.add(H2);
        const leaf=new THREE.Mesh(new THREE.BoxGeometry(w,DH-.04,.05),lf); leaf.position.set(w/2,(DH-.04)/2,0); H2.add(leaf);
        const pane=new THREE.Mesh(new THREE.BoxGeometry(w*.5,.8,.06),gl); pane.position.set(w/2,1.5,0); H2.add(pane);
        const push=new THREE.Mesh(new THREE.BoxGeometry(w*.8,.05,.09),bar); push.position.set(w/2,1.02,0); H2.add(push); } } }
  g.add(meshOf(wall,wm));
  if(up) return;
  const sh=new THREE.Shape(Z.map(q=>new THREE.Vector2(q[0],q[1])));
  const fl=new THREE.Mesh(new THREE.ShapeGeometry(sh),imat('planks','#e0b070',0,0,.2)); fl.rotation.x=-Math.PI/2; fl.position.y=.01; g.add(fl);
  const ce=new THREE.Mesh(new THREE.ShapeGeometry(sh),imat('deck','#e4e4e4')); ce.rotation.x=-Math.PI/2; ce.position.y=H; ce.material.side=THREE.DoubleSide; g.add(ce);
  const gr=Object.assign({},r,{p:Z,doors:ways,win:[],gym:true});
  safe('gym',()=>gymDecor(g,Z,H,gr,TH2));
  if(window.HOOPGAME) safe('hoop game',()=>HOOPGAME.build(g,gr,{HC:H,court:ROOM.court,hoops:ROOM.hoops,board:ROOM.board})); }
function buildRoom(r){
  if(LVL&&IN.rec&&r.key===IN.rec.key&&upOf(r)) r=upOf(r);
  if(ROOM.key===r.key&&ROOM.g) return; dropRoom();
  const SH=window.STORES&&STORES.own?STORES.own(r):null;      // a Meijer (js/enh/stores.js): high dropped ceiling, troffer lights
  itexTrim(); const LK=roomLook(r,SH);                           // floor, wall and ceiling textures for this kind of building, picked from its key
  const g=new THREE.Group(), p=r.p, HC=LK.HC, DH=2.12, TH2=.2;
  const wallM=LK.wallM, ceilM=LK.ceilM, trimM=rmat('trim',0xfbfaf7,0x3a3a3a), floorM=LK.floorM; if(window.FINISH) FINISH.height(wallM,HC);
  // floor and ceiling from the outline
  const sh=new THREE.Shape(p.map(q=>new THREE.Vector2(q[0],q[1])));
  const GZ=r.gymZone, csh=sh.clone(); if(GZ&&r.lvl!==1) csh.holes.push(new THREE.Path(GZ.ring.map(q=>new THREE.Vector2(q[0],q[1]))));   /* the gym's part of a school has its own floor and high roof (js/enh/schools.js) */
  const fl=new THREE.Mesh(new THREE.ShapeGeometry(csh),floorM); fl.rotation.x=-Math.PI/2; fl.position.y=.01; g.add(fl);   // shape (x, y=north) -> (x, z=-north)
  const ce=new THREE.Mesh(new THREE.ShapeGeometry(csh),ceilM); ce.rotation.x=-Math.PI/2; ce.position.y=HC; g.add(ce); g.userData.ce=ce;
  // walls along the outline, with the doorways (and garage openings) cut out; jambs give them depth
  const wall=[], wuv=[], trim=[], jambs={}, wq=(a,b,y0,y1,u0,u1)=>{ quad(wall,a,b,y0,y1); wuv.push(u0,y0,u1,y0,u1,y1,u0,y0,u1,y1,u0,y1); }, ways=r.doors.map(d=>({d,h:DH,gar:false})).concat((r.garages||[]).map(d=>({d,h:d.h||2.2,gar:true})));
  for(let i=0;i<p.length;i++){ const a=p[i], b=p[(i+1)%p.length], L=Math.hypot(b[0]-a[0],b[1]-a[1]); if(L<.05) continue;
    const ux=(b[0]-a[0])/L, uy=(b[1]-a[1])/L, nx=uy, ny=-ux, at=(t,o)=>[a[0]+ux*t-nx*o,a[1]+uy*t-ny*o];
    const gaps=ways.filter(w=>w.d.ei===i).map(w=>({s0:w.d.s0,s1:w.d.s1,h:w.h,gar:w.gar,fit:w.d.fit})).sort((x,y)=>x.s0-y.s0);
    const E=TH2+.03;                                                 // walls run on past the corners, so inside corners close up
    const WN=(LK.kind==='store'?[]:(r.win||[]).filter(w=>w.ei===i&&w.b<HC-.4)).map(w=>({s0:w.s0,s1:w.s1,b:Math.max(.05,w.b),h:Math.min(w.h,HC-.12)})).sort((x,y)=>x.s0-y.s0);
    // a stretch of wall with the window openings cut out of it (the map building is hidden while you're in, so you see the outside through them)
    const solid=(a0,a1)=>{ let c=a0; for(const w of WN){ if(w.s0<c-.001||w.s1>a1+.001) continue;
        wq(at(c,TH2),at(w.s0,TH2),0,HC,c,w.s0); wq(at(w.s0,TH2),at(w.s1,TH2),0,w.b,w.s0,w.s1); wq(at(w.s0,TH2),at(w.s1,TH2),w.h,HC,w.s0,w.s1);
        wq(at(w.s0,0),at(w.s0,TH2),w.b,w.h,0,TH2); wq(at(w.s1,0),at(w.s1,TH2),w.b,w.h,0,TH2);   // reveals
        for(const [u0,u1,y0,y1] of [[w.s0-.07,w.s0,w.b-.07,w.h+.07],[w.s1,w.s1+.07,w.b-.07,w.h+.07],[w.s0-.07,w.s1+.07,w.h,w.h+.07],[w.s0-.1,w.s1+.1,w.b-.07,w.b]]) quad(trim,at(u0,TH2+.012),at(u1,TH2+.012),y0,y1);   // casing and sill
        c=w.s1; }
      if(a1>c+.001) wq(at(c,TH2),at(a1,TH2),0,HC,c,a1); };
    let t=-E; for(const q of gaps){ if(q.s0>t) solid(t,q.s0); wq(at(q.s0,TH2),at(q.s1,TH2),q.h,HC,q.s0,q.s1);   // wall up to the gap, header over it
      if(!q.gar){ const mc=!r.store&&q.fit&&q.fit.k!=='house'?q.fit.tc:null, trim0=trim; { const trim=mc?(jambs[mc]=jambs[mc]||[]):trim0;   /* a shop's metal frame keeps its own colour */
        for(const s of [q.s0,q.s1]) quad(trim,at(s,0),at(s,TH2),0,q.h); slope(trim,at(q.s0,0),at(q.s1,0),q.h,at(q.s0,TH2),at(q.s1,TH2),q.h);   /* a door's frame: painted like its casing... */
        if(!r.store){ for(const [s,e] of [[q.s0,q.s0+.045],[q.s1,q.s1-.045]]){ quad(trim,at(s,.03),at(e,.03),0,q.h); quad(trim,at(e,0),at(e,.03),0,q.h); }                    /* ...with the stop the shut leaf rests against */
          quad(trim,at(q.s0,.03),at(q.s1,.03),q.h-.055,q.h); slope(trim,at(q.s0,0),at(q.s1,0),q.h-.055,at(q.s0,.03),at(q.s1,.03),q.h-.055); } } }
      else { wq(at(q.s0,0),at(q.s0,TH2),0,q.h,0,TH2); wq(at(q.s1,0),at(q.s1,TH2),0,q.h,0,TH2);                                   // jambs
 const P=at(q.s0,0), Q=at(q.s1,0), R2=at(q.s1,TH2), S2=at(q.s0,TH2); const [px,pz]=to3(...P),[qx,qz]=to3(...Q),[rx,rz]=to3(...R2),[sx,sz]=to3(...S2);
        wall.push(px,q.h,pz, qx,q.h,qz, rx,q.h,rz, px,q.h,pz, rx,q.h,rz, sx,q.h,sz); wuv.push(0,0,0,0,0,0,0,0,0,0,0,0); }                                    // underside of the header
      /* the casing round the opening, a moulded board: [how far from the opening, how far out from the wall]; the head has the same shape and a cap */
      const CP=[[0,0],[0,.016],[.012,.02],[.022,.012],[.07,.014],[.08,.024],[.1,.026],[.1,0]];
      for(let k=0;k+1<CP.length;k++){ const [u0,o0]=CP[k], [u1,o1]=CP[k+1]; quad(trim,at(q.s0-u0,TH2+o0),at(q.s0-u1,TH2+o1),0,q.h); quad(trim,at(q.s1+u0,TH2+o0),at(q.s1+u1,TH2+o1),0,q.h);
        slope(trim,at(q.s0-.1,TH2+o0),at(q.s1+.1,TH2+o0),q.h+u0,at(q.s0-.1,TH2+o1),at(q.s1+.1,TH2+o1),q.h+u1); }
      for(const [y0,y1,o] of [[.1,.115,.034],[.115,.135,.044]]){ quad(trim,at(q.s0-.1-o/2,TH2+o),at(q.s1+.1+o/2,TH2+o),q.h+y0,q.h+y1); slope(trim,at(q.s0-.1-o/2,TH2+o),at(q.s1+.1+o/2,TH2+o),q.h+y1,at(q.s0-.1-o/2,TH2),at(q.s1+.1+o/2,TH2),q.h+y1); slope(trim,at(q.s0-.1-o/2,TH2),at(q.s1+.1+o/2,TH2),q.h+y0,at(q.s0-.1-o/2,TH2+o),at(q.s1+.1+o/2,TH2+o),q.h+y0); }
      t=Math.max(t,q.s1); }
    if(L+E>t) solid(t,L+E);
    /* skirting board: a flat with a rounded top edge, stopping at the casings; not across the doorways */
    let sk=0; for(const q of gaps.concat([{s0:L,s1:L}])){ const a0=sk, a1=q.s0-(q.s0<L?.1:0); if(a1-a0>.02){ quad(trim,at(a0,TH2+.014),at(a1,TH2+.014),0,.085);
        slope(trim,at(a0,TH2+.014),at(a1,TH2+.014),.085,at(a0,TH2+.007),at(a1,TH2+.007),.1); slope(trim,at(a0,TH2+.007),at(a1,TH2+.007),.1,at(a0,TH2),at(a1,TH2),.104); } sk=Math.max(sk,q.s1+.1); }
  }
  if(r.vparts){ const at2=(t,o)=>[E.a[0]+E.ux*t+E.nx*o,E.a[1]+E.uy*t+E.ny*o]; let E=null;   /* the partition between a Meijer's tower and the store, with a doorway for each pair of sliding doors (js/enh/stores.js) */
    for(const v of r.vparts){ E=v.E; let t=v.c-v.TW; for(const [g0,g1] of v.gaps.concat([[v.c+v.TW,v.c+v.TW]])){ if(g0>t+.01){ for(const [o,rev] of [[.02,0],[-.02,1]]){ const A=at2(t,o), B=at2(g0,o); if(rev) wq(B,A,0,HC,t,g0); else wq(A,B,0,HC,t,g0); } }
        if(g1>g0) for(const [o,rev] of [[.02,0],[-.02,1]]){ const A=at2(g0,o), B=at2(g1,o); if(rev) wq(B,A,DH,HC,g0,g1); else wq(A,B,DH,HC,g0,g1); }
        t=g1; } } }
  g.add(meshOf(wall,wallM,wuv)); g.add(meshOf(trim,trimM)); for(const c in jambs) g.add(meshOf(jambs[c],rmat('jamb'+c,parseInt(c.slice(1),16),0x0c0c0c)));
  if(r.gym){ safe('gym',()=>gymDecor(g,p,HC,r,TH2)); if(window.HOOPGAME) safe('hoop game',()=>HOOPGAME.build(g,r,{HC,court:ROOM.court,hoops:ROOM.hoops,board:ROOM.board})); }   /* the ball cart and shooting */
  if(GZ) safe('gym zone',()=>gymZone(g,r,GZ,TH2));
  LKEY=r.key; { const sv=LSWS[r.key]; LSW[0]=sv?sv[0]:true; LSW[1]=sv?sv[1]:true; }     // each building keeps its own switch positions
  ROOM.dimM=[wallM,floorM,ceilM]; ROOM.gm=(r.gym||GZ)&&GYMM.list?GYMM.list.concat([rmat('truss',0xeeeeea,0x2a2a28)]):null;
  /* furniture for a business (js/enh/interiors.js phase 2): laid out from the door you're at / came in by; it dims with the switches */
  if(LK.biz&&LK.biz.fam==='bowling'){ if(window.BOWLING) safe('lanes',()=>{ const res=BOWLING.build(g,r,{HC,wallM}); if(res) ROOM.gm=(ROOM.gm||[]).concat(res.mats); }); }   /* the lanes, always (js/enh/bowling.js) */
  else if(LK.biz&&!r.thru&&window.INTERIOR&&INTERIOR.build) safe('furnish',()=>{ const b0=r.src||r, at=r.lvl?b0._at:(r.kx?[(S.lng-r.cx)*r.kx,(S.lat-r.cy)*r.ky]:null); if(!r.lvl) r._at=at; const res=INTERIOR.build(g,r,{look:LK.biz,HC,at,wallM});
    if(res&&res.mats.length) ROOM.gm=(ROOM.gm||[]).concat(res.mats); });
  if(r.gym) safe('students',()=>students(g,r,HC,LK));
  if(LK.trof){ if(LK.strips){ safe('store trusses',()=>storeTrusses(g,p,HC)); stripLights(g,p,HC,GZ&&GZ.ring); } else troffers(g,p,HC,GZ&&GZ.ring,r); safe('hall lights',()=>hallStrips(g,r,HC)); if(!r.gym&&((LK.kind==='school')||(LK.biz&&LK.biz.type==='schoolrooms'))) safe('students',()=>students(g,r,HC,LK)); if(!r.gym&&((LK.kind==='school')||(LK.biz&&LK.biz.type==='schoolrooms'))) safe('ceiling speakers',()=>ceilSpk(g,p,HC,GZ&&GZ.ring)); switches(g,r,HC,2); if(SH) greeterFig(g,r,SH); }
  else { let cx=0,cy=0; for(const q of p){ cx+=q[0]; cy+=q[1]; } cx/=p.length; cy/=p.length;       // a ceiling light in the middle of the room
    if(inP(p,cx,cy)&&!r.gym){ const [x3,z3]=to3(cx,cy);
      const base=new THREE.Mesh(new THREE.CylinderGeometry(.2,.2,.03,24),trimM); base.position.set(x3,HC-.015,z3); g.add(base);
      const globe=new THREE.Mesh(new THREE.SphereGeometry(.17,20,10,0,Math.PI*2,Math.PI/2,Math.PI/2),new THREE.MeshBasicMaterial({color:0xfff6df,side:THREE.DoubleSide}));
      globe.position.set(x3,HC-.03,z3); g.add(globe); ROOM.tro=[globe.material]; }          // one light, one switch by the door
    switches(g,r,HC,r.gym?2:1);
    if(r.gym&&ROOM.hoops&&ROOM.sw&&ROOM.sw[0]){ const lv=ROOM.sw[0].lv, th=lv.rotation.y, ax=Math.cos(th), az=-Math.sin(th), q0=ROOM.sw[0].pos, H=ROOM.hoops, nH=H.list.length, wH=.045*nH+.055;
      /* beside the light switch (owner 2026-12-19): one blue lever per hoop on a plate of its own, then the curtain's grey lever; the same bank is mirrored onto the opposite wall below */
      const plateAt=(d,w)=>{ const pl=new THREE.Mesh(new THREE.BoxGeometry(w,.13,.012),rmat('swplate',0xf6f5f1,0x55544f)); pl.position.set(lv.position.x+ax*d,1.2,lv.position.z+az*d); pl.rotation.y=th; g.add(pl); ROOM.bank.push(pl); return pl; };
      const leverAt=(pl,d,mat)=>{ const l=new THREE.Mesh(new THREE.BoxGeometry(.022,.045,.02),mat); l.rotation.order='YXZ'; l.position.set(pl.position.x+ax*d+Math.sin(th)*.013,1.2,pl.position.z+az*d+Math.cos(th)*.013); l.rotation.y=th; g.add(l); ROOM.bank.push(l); return l; };
      const dh=.17+wH/2, ph=plateAt(dh,wH), blue=rmat('swlever2',0x3a7bd5,0x1a3a6a);
      H.list.forEach((q,i)=>{ q.lvs=[leverAt(ph,(i-(nH-1)/2)*.045,blue)]; });
      ROOM.hs=[[q0[0]+ax*dh,q0[1]-az*dh]];
      let dc=0; if(ROOM.curt){ dc=.17+wH+.025+.05; const pc=plateAt(dc,.1); leverAt(pc,0,rmat('swlever3',0x8a8d92,0x3a3b3d)); ROOM.cs=[[q0[0]+ax*dc,q0[1]-az*dc]]; }
      if(ROOM.ble){ const db=ROOM.curt?dc+.125:.17+wH+.025+.05, pb=plateAt(db,.1); leverAt(pb,0,rmat('swlever4',0xe8c23a,0x5a4a10)); ROOM.bs=[[q0[0]+ax*db,q0[1]-az*db]]; }   /* the bleachers' lever */
      /* the same bank on the opposite wall: a half-turn about the middle of the gym, if that spot is a wall too (a plain rectangle is) */
      { const p=r.p; let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9; for(const q of p){ x0=Math.min(x0,q[0]); x1=Math.max(x1,q[0]); y0=Math.min(y0,q[1]); y1=Math.max(y1,q[1]); }
        const mx=(x0+x1)/2, my=(y0+y1)/2, pl0=ROOM.bank[0], rx=pl0.position.x, ry=-pl0.position.z, ox=2*mx-q0[0], oy=2*my-q0[1], gx=2*mx-rx, gy=2*my-ry;
        const dx=gx-ox, dy=gy-oy, dl=Math.hypot(dx,dy)||1, out=inP(p,gx+dx/dl*.5,gy+dy/dl*.5);          /* the spot standing 0.6 m out from the new bank is in the room, a hand's width behind the plate is not */
        if(inP(p,ox,oy)&&inP(p,gx,gy)&&!out){ const mir=m=>{ const c=m.clone(); c.position.set(2*(mx)-m.position.x,m.position.y,-(2*my)-m.position.z); c.rotation.order='YXZ'; c.rotation.y=m.rotation.y+Math.PI; c.rotation.x=m.rotation.x; g.add(c); return c; };
          const mm=new Map(); for(const m of ROOM.bank) mm.set(m,mir(m));
          for(const w of ROOM.sw.slice()) ROOM.sw.push({lv:mm.get(w.lv),k:w.k,pos:[2*mx-w.pos[0],2*my-w.pos[1]]});
          for(const q of H.list) q.lvs.push(mm.get(q.lvs[0]));
          ROOM.hs.push([2*mx-ROOM.hs[0][0],2*my-ROOM.hs[0][1]]); if(ROOM.cs) ROOM.cs.push([2*mx-ROOM.cs[0][0],2*my-ROOM.cs[0][1]]); if(ROOM.bs) ROOM.bs.push([2*mx-ROOM.bs[0][0],2*my-ROOM.bs[0][1]]); } }
      hoopPose(); } }
  // door leaves, hinged at the jamb; double doors on the wide glass entrances
  ROOM.leaves=[];
  const SEE=()=>STX.see||(STX.see=new THREE.MeshLambertMaterial({color:0x9db4c6,transparent:true,opacity:.22,depthWrite:false,side:THREE.DoubleSide}));   // clear glass
  const AUTO=!!r.store, SLIDE=AUTO&&window.DOORFIT&&DOORFIT.state.ok;                                              // store entrances are automatic: no knobs, they open by themselves
  for(const d of r.doors.concat(r.vest||[])){ const W0=d.s1-d.s0, two=W0>1.5, lw=two?(W0-.06)/2:W0-.04, glass=two||AUTO;
    const leafM=glass?rmat('glassdoor',0x2f3e4e,0x0a1420):((LK.biz&&LK.biz.fam==='home315'&&(!r.planDoors||r.planDoors.includes(d)))?rmat('door315',0x16171a,0x08080a):(MATS.door||(MATS.door=window.FINISH?FINISH.plain(0x7a5236,0x1a120c,'wood'):rmat('door',0x7a5236,0x1a120c))));
    const L=Math.hypot(d.x1-d.x0,d.y1-d.y0)||1, ux=(d.x1-d.x0)/L, uy=(d.y1-d.y0)/L;
    /* a big store: the two leaves slide aside along the outside of the wall, as on the map (js/enh/stores.js runs the sensor), and the sensor over the door in here */
    if(SLIDE&&d.slide){ const w=W0/2-.004, dl=[];
      for(const side of [0,1]){ const pv=new THREE.Group(), sx=side?d.x1:d.x0, sy=side?d.y1:d.y0, [bx,bz]=to3(sx+d.nx*.1025,sy+d.ny*.1025), sg=side?-1:1, [vx,vz]=to3(-ux*sg,-uy*sg);
        pv.position.set(bx,0,bz); pv.rotation.y=Math.atan2(-to3(ux*sg,uy*sg)[1],ux*sg); pv.add(DOORFIT.leaf(d.slide,w,2.1,side?-1:1)); g.add(pv); const lf={pv,d,o:0,auto:true,sl:[bx,bz,vx*(w-.056),vz*(w-.056)]}; if(d.slide.sw){ const tx=d.nx*d.slide.sw, ty=d.ny*d.slide.sw, a0=pv.rotation.y; let da=Math.atan2(-to3(tx,ty)[1],tx)-a0; da=((da+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI; lf.angC=a0; lf.dA=da; }   /* a Meijer's door swings about its jamb, out or in, instead of sliding */
          dl.push(lf); ROOM.leaves.push(lf); }
      const [cx3,cz3]=to3((d.x0+d.x1)/2-d.nx*(TH2+.075),(d.y0+d.y1)/2-d.ny*(TH2+.075)), sb=new THREE.Mesh(new THREE.BoxGeometry(.34,.1,.09),rmat('blackbar',0x16181b,0x050505)); sb.position.set(cx3,DH+.06,cz3); sb.rotation.y=Math.atan2(-to3(ux,uy)[1],ux); g.add(sb);
      const led=new THREE.Mesh(new THREE.BoxGeometry(.03,.018,.094),new THREE.MeshBasicMaterial({color:0xf21f1a})); led.position.set(.1,0,0); sb.add(led); dl[0].led=led; continue; }
    for(const side of two?[0,1]:[0]){
      const hx=side?d.x1-ux*.02:d.x0+ux*.02, hy=side?d.y1-uy*.02:d.y0+uy*.02;    // hinge point on the jamb
      const cdx=side?-ux:ux, cdy=side?-uy:uy;                        // closed: along the wall, from the hinge
      const pv=new THREE.Group(); const [hx3,hz3]=to3(hx-d.nx*.06,hy-d.ny*.06); pv.position.set(hx3,0,hz3);
      /* the same door as outside (js/enh/doorfit.js): d.fit, or for a door another module made, one that suits it */
      const FT=!AUTO&&window.DOORFIT?(d.fit||(d.fit=DOORFIT.of(Math.round(Math.abs(d.x0*31+d.y0*17)*10),two?{lit:0}:{house:1,c:'#7a5236',tc:'#f1efe9'}))):null;
      if(FT) pv.add(DOORFIT.leaf(FT,lw,2.07,side?-1:1)); else { const leaf=new THREE.Mesh(new THREE.BoxGeometry(lw,2.04,.045),AUTO?rmat('alu',0xdfe2e4,0x282a2c):leafM); leaf.position.set(lw/2,1.03,0); pv.add(leaf); }
      if(AUTO){ const gl=new THREE.Mesh(new THREE.BoxGeometry(lw-.16,1.5,.05),SEE()); gl.position.set(lw/2,1.3,0); pv.add(gl);   // a white aluminium door round dark glass...
        for(const [y,h,w] of [[.85,.07,lw-.16],[.2,.14,lw-.1]]){ const bar=new THREE.Mesh(new THREE.BoxGeometry(w,h,.07),rmat('blackbar',0x16181b,0x050505)); bar.position.set(lw/2,y,0); pv.add(bar); }
        const st=new THREE.Mesh(new THREE.BoxGeometry(.18,.18,.056),new THREE.MeshBasicMaterial({color:0xf1d21c})); st.position.set(lw/2,1.3,0); pv.add(st); }   // ...with the photo's two black bars
      else if(!FT){ const kn=new THREE.Mesh(new THREE.SphereGeometry(.03,8,6),rmat('knob',0xc9a14a,0x30240c)); kn.position.set(lw-.08,1.0,.04); pv.add(kn);
        const kn2=kn.clone(); kn2.position.z=-.04; pv.add(kn2); }
      const angC=Math.atan2(-to3(cdx,cdy)[1],cdx), angO=Math.atan2(-to3(-d.nx,-d.ny)[1],-d.nx);   // rotation.y for a leaf pointing along / in
      let dA=angO-angC; dA=((dA+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;
      pv.rotation.y=angC; g.add(pv); ROOM.leaves.push({pv,angC,dA,d,o:0,auto:AUTO}); } }
  // lit EXIT signs on the inside, over every way out (owner 2026-11-23). Unlit-material boxes: they are not part of ROOM.tro /
  // ROOM.dimM, so the light switches never touch them — always on, like the real ones on their own circuit.
  for(const d of r.doors){ const a=p[d.ei], b=p[(d.ei+1)%p.length], L=Math.hypot(b[0]-a[0],b[1]-a[1])||1, ux=(b[0]-a[0])/L, uy=(b[1]-a[1])/L, nx=uy, ny=-ux, t=(d.s0+d.s1)/2;
    const [x3,z3]=to3(a[0]+ux*t-nx*(TH2+.026),a[1]+uy*t-ny*(TH2+.026)), [dx3,dz3]=to3(-nx,-ny), y3=Math.min(DH+.3,HC-.13), ry=Math.atan2(dx3,dz3);   // facing into the room
    const sg=new THREE.Mesh(new THREE.BoxGeometry(.36,.16,.05),exitMats()); sg.position.set(x3,y3,z3); sg.rotation.y=ry; g.add(sg);
    const gl=new THREE.Mesh(new THREE.PlaneGeometry(.95,.6),exitGlow()); gl.position.set(x3+dx3*.04,y3,z3+dz3*.04); gl.rotation.y=ry; gl.renderOrder=4; g.add(gl); }
  /* the garage itself (owner 2026-11-29): behind the garage doors a bay as deep as the garage (q.D, the depth the car may drive
     in, js/enh/garage.js) with a grey concrete floor, plain drywall walls closing it off from the house and a ceiling light, so
     an open door shows a garage, not the living room, and the car sits in a garage when you pull in */
  { const byE={}; for(const q of r.garages||[]) if(!q.thru&&!q.h) (byE[q.ei]=byE[q.ei]||[]).push(q);   /* a drive-through opening (js/enh/drivethru.js) or a car wash doorway (q.h) has no garage bay behind it: its back wall stood across the lane */
    const gw=[], gf=[];
    for(const k in byE){ const G=byE[k], q0=G[0], L0=Math.hypot(q0.x1-q0.x0,q0.y1-q0.y0)||1, ux=(q0.x1-q0.x0)/L0, uy=(q0.y1-q0.y0)/L0, nx=q0.nx, ny=q0.ny;
      const a=p[q0.ei], b=p[(q0.ei+1)%p.length], LE=Math.hypot(b[0]-a[0],b[1]-a[1]);
      let t0=1e9, t1=-1e9; for(const q of G) for(const [x,y] of [[q.x0,q.y0],[q.x1,q.y1]]){ const t=(x-q0.x0)*ux+(y-q0.y0)*uy; t0=Math.min(t0,t); t1=Math.max(t1,t); }
      t0=Math.max(t0-.35,-q0.s0+TH2+.02); t1=Math.min(t1+.35,LE-q0.s0-TH2-.02);
      const D=Math.max(3,Math.min(...G.map(q=>q.D||6))), P=(t,d)=>[q0.x0+ux*t-nx*d,q0.y0+uy*t-ny*d];
      const c=[P(t0,TH2),P(t1,TH2),P(t1,D),P(t0,D)].map(q=>to3(q[0],q[1]));
      gf.push(c[0][0],.02,c[0][1], c[1][0],.02,c[1][1], c[2][0],.02,c[2][1], c[0][0],.02,c[0][1], c[2][0],.02,c[2][1], c[3][0],.02,c[3][1]);   // concrete slab
      quad(gw,P(t0,D),P(t1,D),0,HC); quad(gw,P(t0,TH2),P(t0,D),0,HC); quad(gw,P(t1,TH2),P(t1,D),0,HC);                          // back and side walls
      const [lx,lz]=to3(...P((t0+t1)/2,D/2)); const lamp=new THREE.Mesh(new THREE.BoxGeometry(1.2,.05,.25),new THREE.MeshBasicMaterial({color:0xf4f1e6})); lamp.position.set(lx,HC-.03,lz); g.add(lamp); }
    if(gf.length){ g.add(meshOf(gf,rmat('garfloor2',0x5c5a56,0x0e0e0d))); g.add(meshOf(gw,rmat('garwall2',0x77726a,0x121211))); } }
  // the garage door: a panel across the opening that rolls up with the opener
  ROOM.gar=[];
  for(const q of r.garages||[]){ const [ax,az]=to3(q.x0-q.nx*.08,q.y0-q.ny*.08), [bx,bz]=to3(q.x1-q.nx*.08,q.y1-q.ny*.08), W0=Math.hypot(bx-ax,bz-az);
    if(window.DOORFIT&&!q.h){ const F=Object.assign({k:'gar',st:2,tc:'#e5dfd3'},q.fit,{c:q.col||'#e5dfd3',W:+W0.toFixed(2),H:2.2}), G3=DOORFIT.garage(F,Math.max(.14,Math.min(.35,HC-2.32)));   /* its four sections, up the track and back under the ceiling */
      G3.g.position.set((ax+bx)/2,0,(az+bz)/2); G3.g.rotation.y=-Math.atan2(bz-az,bx-ax); g.add(G3.g); ROOM.gar.push({q,pose:G3.pose,light:G3.light}); continue; }
    const m=new THREE.Mesh(new THREE.BoxGeometry(W0,1,.05),rmat('gar'+q.col,new THREE.Color(q.col||'#e5dfd3').getHex(),0x202020));
    m.position.set((ax+bx)/2,0,(az+bz)/2); m.rotation.y=-Math.atan2(bz-az,bx-ax); g.add(m); ROOM.gar.push({m,q}); }
  for(const o of g.children) o.traverse(c=>{ if(c.isMesh){ if(!c.renderOrder) c.renderOrder=1; c.frustumCulled=false; } });
  if(LK.kind==='arena') safe('rink',()=>RINK.build(g,r,{HC}));       // the hockey rink (js/enh/rink.js)
  /* the building's outside, depth-only, with the doorways and garage openings left open (owner 2026-11-29: "update all
     doors/garage doors to show the interior when they open"). The room is also built while you stand outside at an open
     door (peekTick below); then this shell hides it everywhere but through the doorway, and stands in for the building's
     blocker in the car layer (js/enh/traffic.js leaves that building out). Windows stay shut: no rooms seen through them. */
  { const H=Math.max(HC+.4,+r.h||0), sm=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial({colorWrite:false,side:THREE.DoubleSide}));
    sm.renderOrder=-1; sm.frustumCulled=false; g.add(sm); g.userData.shell=sm; g.userData.shellArgs={p,ways,sh,H}; g.userData.shellSig=null; }
  scene.add(g); ROOM.g=g; ROOM.key=r.key; ROOM.r=r; garUpdate(); }
/* the shell's openings follow the doors (owner 2026-11-30: "parked in front of the middle garage door and all of them opened"):
   only a door that is actually open (a garage door rolled up at all, a door leaf swung) is a hole; a shut one stays covered,
   so the map's own door shows there instead of the room's plain stand-in panel. Rebuilt only when that set changes. */
function wayOpen(w){ if(w.d.slide&&ROOM.leaves.some(L=>L.sl&&L.d===w.d)) return true;   /* clear glass: you see in through a store's shut doors too */
  if(w.gar) return !!(window.GARAGE&&GARAGE.openness(w.d.gk)>.02); return ROOM.leaves.some(L=>L.d===w.d&&L.o>.02); }
function shellSync(){ const U=ROOM.g&&ROOM.g.userData, A=U&&U.shellArgs; if(!A) return;
  const open=A.ways.map(wayOpen), sig=open.map(x=>x?1:0).join(''); if(sig===U.shellSig) return; U.shellSig=sig;
  const {p,ways,sh,H}=A, sp=[];                                      /* a little outside the outline (the room's walls run on past the corners), and on the wall itself, so the trim round an open door isn't covered by the room's wall */
  for(const O of [-.3,-.004]) for(let i=0;i<p.length;i++){ const a=p[i], b=p[(i+1)%p.length], L=Math.hypot(b[0]-a[0],b[1]-a[1]); if(L<.05) continue;
    const ux=(b[0]-a[0])/L, uy=(b[1]-a[1])/L, nx=uy, ny=-ux, at=t=>[a[0]+ux*t-nx*O,a[1]+uy*t-ny*O];
    const gaps=ways.filter((w,k)=>open[k]&&w.d.ei===i).map(w=>({s0:w.d.s0,s1:w.d.s1,h:w.h})).sort((x,y)=>x.s0-y.s0);
    let t=0; for(const q of gaps){ if(q.s0>t) quad(sp,at(t),at(q.s0),0,H); quad(sp,at(q.s0),at(q.s1),q.h,H); t=Math.max(t,q.s1); }
    if(L>t) quad(sp,at(t),at(L),0,H); }
  const top=new THREE.ShapeGeometry(sh), tp=top.attributes.position.array, idx=top.index?top.index.array:null;
  const nv=idx?idx.length:tp.length/3; for(let k=0;k<nv;k++){ const v=idx?idx[k]:k; sp.push(tp[v*3],H,-tp[v*3+1]); }
  top.dispose(); const sg=new THREE.BufferGeometry(); sg.setAttribute('position',new THREE.Float32BufferAttribute(sp,3));
  U.shell.geometry.dispose(); U.shell.geometry=sg; dirty=true; }
/* exit signs: a white-faced box with red EXIT letters and a faint red halo, drawn unlit so it glows in a dark room too */
let EXM=null, EXG=null;
function exitMats(){ if(EXM) return EXM;
  const c=document.createElement('canvas'); c.width=256; c.height=112; const x=c.getContext('2d');
  x.fillStyle='#f6f3ee'; x.fillRect(0,0,256,112); x.strokeStyle='#8f1d1d'; x.lineWidth=5; x.strokeRect(4,4,248,104);
  x.fillStyle='#e0141b'; x.font='bold 84px Arial, Helvetica, sans-serif'; x.textAlign='center'; x.textBaseline='middle'; x.fillText('EXIT',128,60);
  const tex=new THREE.CanvasTexture(c); tex.anisotropy=4;
  const side=new THREE.MeshBasicMaterial({color:0xb7b3ab}), face=new THREE.MeshBasicMaterial({map:tex,toneMapped:false});
  EXM=[side,side,side,side,face,side]; return EXM; }
function exitGlow(){ if(EXG) return EXG;
  const c=document.createElement('canvas'); c.width=c.height=64; const x=c.getContext('2d'), gr=x.createRadialGradient(32,32,2,32,32,32);
  gr.addColorStop(0,'rgba(255,40,40,.55)'); gr.addColorStop(.45,'rgba(255,30,30,.18)'); gr.addColorStop(1,'rgba(255,0,0,0)'); x.fillStyle=gr; x.fillRect(0,0,64,64);
  EXG=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false,side:THREE.DoubleSide}); return EXG; }
/* store ceilings and lights (owner 2026-11-23, a photo of the lights inside Meijer): 2 x 2 ft speckled ceiling tiles in a
   white grid, and 2 x 4 ft parabolic-louvre troffers — a grid of deep shiny cells, bright where they catch the tubes and
   blue-grey in their shadows — in rows across the store */
const STX={};
function storeMat(k){ if(STX[k]) return STX[k]; const c=document.createElement('canvas'), x=c.getContext('2d');
  if(k==='ceil'){ c.width=c.height=256; x.fillStyle='#e9e7e1'; x.fillRect(0,0,256,256);                    // 2 tiles x 2 tiles = 1.22 m
    for(let i=0;i<900;i++){ x.fillStyle=Math.random()<.5?'rgba(150,145,135,.35)':'rgba(255,255,255,.7)'; x.fillRect(Math.random()*256,Math.random()*256,1.4,1.4); }
    x.fillStyle='#f7f6f2'; for(const v of [0,128]){ x.fillRect(v,0,5,256); x.fillRect(0,v,256,5); } x.fillStyle='rgba(0,0,0,.12)'; for(const v of [5,133]){ x.fillRect(v,0,1,256); x.fillRect(0,v,256,1); } }
  else if(k==='deck'){ c.width=c.height=256; x.fillStyle='#c9cbca'; x.fillRect(0,0,256,256);                 /* painted steel deck, white as in his ceiling photo (2026-12-28): fine ribs every 5 cm */
    for(let i=0;i<256;i+=8){ x.fillStyle='rgba(30,32,36,.28)'; x.fillRect(i,0,2,256); x.fillStyle='rgba(190,194,198,.2)'; x.fillRect(i+3,0,1,256); }
    for(let i=0;i<500;i++){ x.fillStyle=Math.random()<.5?'rgba(40,42,46,.18)':'rgba(170,174,178,.16)'; x.fillRect(Math.random()*256,Math.random()*256,2,1); } }
  else { c.width=c.height=256; x.fillStyle='#ece9e2'; x.fillRect(0,0,256,256);                              // 12 in vinyl tile, 2 x 2
    for(let i=0;i<4;i++){ const X=(i%2)*128, Y=(i>>1)*128; x.fillStyle=i===1||i===2?'#e6e3dc':'#efece6'; x.fillRect(X,Y,128,128);
      for(let j=0;j<70;j++){ const r=Math.random(); x.fillStyle=r<.5?'rgba(105,118,140,.6)':r<.8?'rgba(120,120,122,.5)':'rgba(70,74,84,.5)'; x.save(); x.translate(X+Math.random()*128,Y+Math.random()*128); x.rotate(Math.random()*3); x.fillRect(0,0,3+Math.random()*3,1.6); x.restore(); } }   /* his photo: speckled glossy vinyl */
    x.fillStyle='rgba(0,0,0,.1)'; for(const v of [0,128]){ x.fillRect(v,0,1,256); x.fillRect(0,v,256,1); } }
  const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(1/1.22,1/1.22); t.anisotropy=8;
  const o={map:t,emissive:k==='ceil'?0x9a9890:k==='deck'?0x5e6060:0x55524c,emissiveMap:t,side:THREE.DoubleSide}; STX[k]=window.FINISH?FINISH.room(o,k==='ceil'?'stipple':k==='deck'?'deck':'vct'):new THREE.MeshLambertMaterial(o); return STX[k]; }
function trofferTex(){ if(STX.trof) return STX.trof;
  /* drawn after the owner's photo of a Meijer fixture: 3 columns x 10 rows of parabolic cells in a light metal trim, every
     cell the same bright white */
  const W=512, H=1024, c=document.createElement('canvas'); c.width=W; c.height=H; const x=c.getContext('2d');
    x.fillStyle='#c9ccce'; x.fillRect(0,0,W,H);                                                   // trim
  x.fillStyle='#262a30'; x.fillRect(14,14,W-28,H-28);                                         // the gap inside the trim
  const m=22, cols=3, rows=10, cw=(W-2*m)/cols, ch=(H-2*m)/rows;
  // each cell like the photo's: a curved mirror, pillow-shaped — bright white where it faces the tubes, a soft grey
  // shadow sweeping into its lower corner, a faint crease down the middle where the two curved halves meet, and a
  // bending highlight across it. Every cell drawn the same and in neutral white/grey (owner: "all the same white").
  const cell=document.createElement('canvas'), CW=Math.round(cw), CH=Math.round(ch); cell.width=CW; cell.height=CH; const y=cell.getContext('2d');
  y.fillStyle='#d9dbdf'; y.fillRect(0,0,CW,CH);                                              // the metal, in its own light
  let g=y.createLinearGradient(0,0,CW,CH); g.addColorStop(0,'rgba(255,255,255,.55)'); g.addColorStop(.6,'rgba(160,164,172,.25)'); g.addColorStop(1,'rgba(95,100,110,.7)');
  y.fillStyle=g; y.fillRect(0,0,CW,CH);                                                       // lit on one side, shadowed into the far corner
  // the rippled reflections: bright white bands bending across the cell, grey between them
  y.filter='blur(5px)';
  const band=(y0,a,w,al)=>{ y.strokeStyle='rgba(255,255,255,'+al+')'; y.lineWidth=w; y.beginPath();
    for(let k=0;k<=24;k++){ const t=k/24, xx=-CW*.05+CW*1.1*t, yy=y0-Math.sin(t*Math.PI*1.3+.3)*a+t*CH*.12; k?y.lineTo(xx,yy):y.moveTo(xx,yy); } y.stroke(); };
  band(CH*.38,CH*.22,CH*.26,1); band(CH*.82,CH*.16,CH*.16,.9); band(CH*.1,CH*.1,CH*.1,.7);
  y.strokeStyle='rgba(110,116,126,.55)'; y.lineWidth=CH*.08; y.beginPath();                  // the grey trough between the two big bands
  for(let k=0;k<=24;k++){ const t=k/24, xx=-CW*.05+CW*1.1*t, yy=CH*.62-Math.sin(t*Math.PI*1.3+.3)*CH*.18+t*CH*.12; k?y.lineTo(xx,yy):y.moveTo(xx,yy); } y.stroke();
  y.filter='blur(2px)'; y.strokeStyle='rgba(120,126,136,.5)'; y.lineWidth=2.5;                // the crease down the middle, where the two curved halves meet
  y.beginPath(); y.moveTo(CW*.5,0); y.quadraticCurveTo(CW*.46,CH*.5,CW*.52,CH); y.stroke(); y.filter='none';
  g=y.createLinearGradient(0,0,0,CH); g.addColorStop(0,'rgba(90,95,104,.5)'); g.addColorStop(.1,'rgba(90,95,104,0)'); g.addColorStop(.92,'rgba(90,95,104,0)'); g.addColorStop(1,'rgba(90,95,104,.45)');
  y.fillStyle=g; y.fillRect(0,0,CW,CH);                                                       // the blades' shade top and bottom
  for(let i=0;i<cols;i++) for(let j=0;j<rows;j++) x.drawImage(cell,m+i*cw,m+j*ch,cw,ch);
  // the blades between the cells: thin bright edges catching the light, with a dark line under each
  for(let j=0;j<=rows;j++){ const y=m+j*ch; x.fillStyle='rgba(120,122,126,.8)'; x.fillRect(m,y-1.5,W-2*m,3); }
  for(let i=0;i<=cols;i++){ const X=m+i*cw; x.fillStyle='rgba(120,122,126,.8)'; x.fillRect(X-1.5,m,3,H-2*m); }
  const t=new THREE.CanvasTexture(c); t.anisotropy=8; STX.trof=t; return t; }
// a soft glow round a fixture (brightness bleeding onto the ceiling) and its reflection on the shiny floor
// one UFO high-bay light, like the product photo: a black ring, 28 curved cooling fins stepping up to a round housing with a SET UP cap, a silver hook ring on top
let UFOB=null, UFOH=null, LENST=null;
function mergeGeo(parts){ const pos=[], nor=[]; for(const [geo,m] of parts){ const gg=geo.index?geo.toNonIndexed():geo; gg.applyMatrix4(m); pos.push(...gg.attributes.position.array); const nm=new THREE.Matrix3().getNormalMatrix(m), nn=gg.attributes.normal.array; for(let i=0;i<nn.length;i+=3){ const v=new THREE.Vector3(nn[i],nn[i+1],nn[i+2]).applyMatrix3(nm).normalize(); nor.push(v.x,v.y,v.z); } }
  const G=new THREE.BufferGeometry(); G.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); G.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3)); return G; }
function ufoBody(){ if(UFOB) return UFOB; const M=new THREE.Matrix4(), parts=[];
  const ring=new THREE.LatheGeometry([[.28,0],[.4,0],[.42,.02],[.42,.075],[.38,.1],[.3,.1],[.28,.06]].map(q=>new THREE.Vector2(q[0],q[1])),16); parts.push([ring,M.clone()]);
  const house=new THREE.LatheGeometry([[0,.1],[.3,.1],[.3,.16],[.2,.2],[.17,.3],[.2,.34],[.2,.4],[.14,.42],[0,.42]].map(q=>new THREE.Vector2(q[0],q[1])),12); parts.push([house,M.clone()]);
  const sh=new THREE.Shape(); sh.moveTo(.4,.09); sh.lineTo(.4,.14); sh.quadraticCurveTo(.4,.26,.3,.3); sh.lineTo(.2,.31); sh.lineTo(.2,.18); sh.lineTo(.3,.1); sh.closePath();
  const fin=new THREE.ExtrudeGeometry(sh,{depth:.04,bevelEnabled:false,curveSegments:2}); fin.translate(0,0,-.02);
  for(let k=0;k<14;k++){ const m=new THREE.Matrix4().makeRotationY(k/14*Math.PI*2); parts.push([fin,m]); }
  const cap=new THREE.BoxGeometry(.12,.04,.07); parts.push([cap,new THREE.Matrix4().makeTranslation(.12,.43,.06)]);
  return UFOB=mergeGeo(parts); }
function ufoHook(){ if(UFOH) return UFOH; const parts=[], tr=new THREE.TorusGeometry(.055,.014,6,14); parts.push([tr,new THREE.Matrix4().makeTranslation(0,.6,0)]);
  parts.push([new THREE.CylinderGeometry(.03,.035,.1,8),new THREE.Matrix4().makeTranslation(0,.47,0)]); return UFOH=mergeGeo(parts); }
function lensTex(){ if(LENST) return LENST; const c=document.createElement('canvas'); c.width=c.height=128; const x=c.getContext('2d'); x.fillStyle='#dfe3e6'; x.fillRect(0,0,128,128);
  for(let r=60;r>8;r-=6){ x.strokeStyle=r%12?'rgba(255,255,255,.95)':'rgba(170,178,184,.7)'; x.lineWidth=3; x.beginPath(); x.arc(64,64,r,0,7); x.stroke(); }
  x.fillStyle='#f6f6f6'; x.beginPath(); x.arc(64,64,12,0,7); x.fill(); return LENST=new THREE.CanvasTexture(c); }
function roundGlow(){ if(STX.rg) return STX.rg; const c=document.createElement('canvas'); c.width=c.height=64; const x=c.getContext('2d'); const g=x.createRadialGradient(32,32,0,32,32,32); g.addColorStop(0,'rgba(255,255,255,.85)'); g.addColorStop(.3,'rgba(255,255,255,.35)'); g.addColorStop(1,'rgba(255,255,255,0)'); x.fillStyle=g; x.fillRect(0,0,64,64); return STX.rg=new THREE.CanvasTexture(c); }
function glowTex(k){ if(STX['g'+k]) return STX['g'+k]; const c=document.createElement('canvas'); c.width=128; c.height=256; const x=c.getContext('2d');
  const g=x.createRadialGradient(64,64,0,64,64,64); if(k==='halo'){ g.addColorStop(0,'rgba(255,255,255,.9)'); g.addColorStop(.35,'rgba(255,255,255,.45)'); g.addColorStop(1,'rgba(255,255,255,0)'); }
  else { g.addColorStop(0,'rgba(255,255,255,.85)'); g.addColorStop(.3,'rgba(255,255,255,.35)'); g.addColorStop(1,'rgba(255,255,255,0)'); }
  x.setTransform(1,0,0,2,0,0); x.fillStyle=g; x.fillRect(0,0,128,128); x.setTransform(1,0,0,1,0,0);   // stretched to the fixture's 1:2
  const t=new THREE.CanvasTexture(c); STX['g'+k]=t; return t; }
function troffers(g,p,HC,skip,rr){
  // rows along the building's long side: a 2 x 4 ft fixture every 2.44 m across and 3.66 m along (a common store layout).
  // Two switches (owner 2026-11-23): in a chequerboard pattern, every other light on the first switch and the ones between
  // on the second, so either one alone leaves the store evenly lit. A few (one in sixteen, spread out) are night lights on
  // no switch: they stay on when both switches are off (owner 2026-11-23), like a real store after hours
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; for(const q of p){ x0=Math.min(x0,q[0]); x1=Math.max(x1,q[0]); y0=Math.min(y0,q[1]); y1=Math.max(y1,q[1]); }
  const along=(x1-x0)>=(y1-y0), sx=along?3.66:2.44, sy=along?2.44:3.66, pts=[[],[],[]];
  /* a school hall (owner 2026-12-20): the middle of a hall has no ceiling lights, the wall strips light it (hallStrips); classrooms keep theirs */
  const hl=rr&&rr.hallLites&&rr.hallLites.length?rr.hallLites:null, cr=hl&&rr.classRings||[];
  const hallDark=(x,y)=>{ if(!hl) return false; for(const ring of cr) if(inP(ring,x,y)) return false; for(const h of hl) if(Math.hypot(h.x-x,h.y-y)<2.6) return true; return false; };
  let xi=0; for(let x=x0+sx/2;x<x1;x+=sx,xi++){ let yi=0; for(let y=y0+sy/2;y<y1;y+=sy,yi++){ if(!inP(p,x,y)||(skip&&inP(skip,x,y))||hallDark(x,y)) continue; let ok=true;
    for(const [dx,dy] of [[-.8,-.8],[.8,-.8],[.8,.8],[-.8,.8]]) if(!inP(p,x+dx,y+dy)){ ok=false; break; } if(ok) pts[xi%4===1&&yi%4===1?2:(xi+yi)%2].push([x,y]); } }
  ROOM.tro=[]; ROOM.glow=[]; ROOM.trp=[].concat(...pts).map(q=>[q[0],q[1],along]);   /* kept so the ceiling speakers keep clear of them */
  const geo=new THREE.PlaneGeometry(.61,1.22); geo.rotateX(Math.PI/2); if(along) geo.rotateY(Math.PI/2);   // facing down
  const M=new THREE.Matrix4();
  pts.forEach((P,k)=>{ if(!P.length) return;
    const mat=new THREE.MeshBasicMaterial({map:trofferTex(),side:THREE.DoubleSide,toneMapped:false});
    const lens=new THREE.InstancedMesh(geo,mat,P.length);
    // set into the ceiling (owner 2026-11-23: "make the lights in the ceiling"): flush with the tiles, no box hanging below
    P.forEach(([x,y],i)=>{ const [x3,z3]=to3(x,y); M.makeTranslation(x3,HC-.006,z3); lens.setMatrixAt(i,M); });
    // brightness: a soft glow on the ceiling round each one, and its reflection on the polished floor below
    const hg=new THREE.PlaneGeometry(along?2.1:1.25,along?1.25:2.1); hg.rotateX(Math.PI/2);
    const halo=new THREE.InstancedMesh(hg,new THREE.MeshBasicMaterial({map:glowTex('halo'),transparent:true,opacity:.3,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,toneMapped:false}),P.length);
    const fg=new THREE.PlaneGeometry(along?2.2:1.1,along?1.1:2.2); fg.rotateX(-Math.PI/2);
    const spot=new THREE.InstancedMesh(fg,new THREE.MeshBasicMaterial({map:glowTex('floor'),transparent:true,opacity:.32,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}),P.length);
    P.forEach(([x,y],i)=>{ const [x3,z3]=to3(x,y); M.makeTranslation(x3,HC-.012,z3); halo.setMatrixAt(i,M); M.makeTranslation(x3,.02,z3); spot.setMatrixAt(i,M); });
    halo.renderOrder=1; spot.renderOrder=2; lens.renderOrder=3; g.add(lens); g.add(halo); g.add(spot); ROOM.tro[k]=mat; (ROOM.glow=ROOM.glow||[])[k]=[halo,spot]; });
}

/* a Meijer / Walmart roof (owner 2026-12-24, his photo): steel trusses across the room every 5 m under the grey deck, and long strip lights in rows
   along the long side, hung just under it. Strips are 3.75 m dashes end to end with a small gap; rows every 3.6 m, two switches (every other row)
   and a few night lights on neither, as troffers() does. */
function storeTrusses(g,p,HC){
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; for(const q of p){ x0=Math.min(x0,q[0]); x1=Math.max(x1,q[0]); y0=Math.min(y0,q[1]); y1=Math.max(y1,q[1]); }
  const along=(x1-x0)>=(y1-y0), SP=5, PN=1.2, D=1.3, mat=rmat('truss2',0xe2e3df,0x74756f), box=new THREE.BoxGeometry(1,.14,.14), chords=[], diags=[];   /* white painted steel, as in his ceiling photo */
  const lo=along?y0:x0, hi=along?y1:x1, a0=along?x0:y0, a1=along?x1:y1;   /* the trusses run across the room (the short way), standing every SP along it */
  for(let s=a0+SP/2;s<a1;s+=SP){ let run=null; for(let t=lo;t<=hi+PN;t+=PN){ const x=along?s:t, y=along?t:s, inn=t<=hi&&inP(p,x,y);
      if(inn&&run==null) run=t; if((!inn||t+PN>hi)&&run!=null){ const e=inn?t:t-PN; if(e-run>=PN*2){ chords.push([s,run,e]); for(let k=run,i=0;k+PN<=e+.01;k+=PN,i++) diags.push([s,k,k+PN,i%2]); } run=null; } } }
  if(!chords.length) return;
  const Y=new THREE.Vector3(0,1,0), Z=new THREE.Vector3(0,0,1), M=new THREE.Matrix4(), Q=new THREE.Quaternion(), Q2=new THREE.Quaternion(), S=new THREE.Vector3(), P3=new THREE.Vector3();
  const ch=new THREE.InstancedMesh(box,mat,chords.length*2), dg=new THREE.InstancedMesh(box,mat,Math.max(1,diags.length));
  const put=(im,i,ax,ay,bx,by,ya,yb)=>{ const [X0,Z0]=to3(along?ax:ay,along?ay:ax), [X1,Z1]=to3(along?bx:by,along?by:bx), dx=X1-X0, dz=Z1-Z0, dy=yb-ya, L=Math.hypot(dx,dz,dy);
    const dir=new THREE.Vector3(dx,dy,dz).normalize(); Q.setFromUnitVectors(new THREE.Vector3(1,0,0),dir); S.set(L,1,1); P3.set((X0+X1)/2,(ya+yb)/2,(Z0+Z1)/2); M.compose(P3,Q,S); im.setMatrixAt(i,M); };
  chords.forEach(([s,a,b],i)=>{ put(ch,i*2,s,a,s,b,HC-.06,HC-.06); put(ch,i*2+1,s,a,s,b,HC-.06-D,HC-.06-D); });
  diags.forEach(([s,a,b,f],i)=>put(dg,i,s,a,s,b,f?HC-.06:HC-.06-D,f?HC-.06-D:HC-.06));
  dg.count=diags.length; ch.frustumCulled=dg.frustumCulled=false; g.add(ch); g.add(dg); }
function stripTex(){ if(STX.strip) return STX.strip; const c=document.createElement('canvas'); c.width=96; c.height=512; const x=c.getContext('2d');
  x.fillStyle='#a9adb0'; x.fillRect(0,0,96,512); x.fillStyle='#d8dcde'; x.fillRect(0,0,6,512); x.fillRect(90,0,6,512);   /* his ceiling photo: a long fixture of five bright tubes side by side in a silver reflector */
  for(let k=0;k<5;k++){ const cx=10+k*19; x.fillStyle='#eef4ff'; x.fillRect(cx-7,2,14,508); x.fillStyle='#fff'; x.fillRect(cx-3,2,6,508); }
  x.fillStyle='rgba(60,64,68,.45)'; for(let y=0;y<512;y+=128) x.fillRect(0,y,96,3);   /* a joint every few metres */
  const t=new THREE.CanvasTexture(c); t.anisotropy=8; STX.strip=t; return t; }
function stripLights(g,p,HC,skip){
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; for(const q of p){ x0=Math.min(x0,q[0]); x1=Math.max(x1,q[0]); y0=Math.min(y0,q[1]); y1=Math.max(y1,q[1]); }
  const along=(x1-x0)>=(y1-y0), ROW=3.6, SEG=3.9, PER=4.0, pts=[[],[],[]], Y=HC-1.25;
  const lo=along?y0:x0, hi=along?y1:x1, a0=along?x0:y0, a1=along?x1:y1; let ri=0;
  for(let s=lo+ROW/2;s<hi;s+=ROW,ri++){ let si=0; for(let t=a0+PER/2;t<a1;t+=PER,si++){ const ok=[-1.9,0,1.9].every(d=>{ const x=along?t+d:s, y=along?s:t+d; return inP(p,x,y)&&!(skip&&inP(skip,x,y)); }); if(!ok) continue; const x=along?t:s, y=along?s:t;
      pts[ri%6===2&&si%4===0?2:ri%2].push([x,y]); } }
  ROOM.tro=[]; ROOM.glow=[]; ROOM.trp=[].concat(...pts).map(q=>[q[0],q[1],along]);
  const geo=new THREE.PlaneGeometry(.66,SEG); geo.rotateX(Math.PI/2); if(along) geo.rotateY(Math.PI/2);
  const rod=new THREE.CylinderGeometry(.012,.012,1.25-.1,5), M=new THREE.Matrix4(), rmM=rmat('truss2',0xe2e3df,0x74756f);
  pts.forEach((P,k)=>{ if(!P.length) return;
    const mat=new THREE.MeshBasicMaterial({map:stripTex(),side:THREE.DoubleSide,toneMapped:false}), lens=new THREE.InstancedMesh(geo,mat,P.length), rods=new THREE.InstancedMesh(rod,rmM,P.length);
    P.forEach(([x,y],i)=>{ const [x3,z3]=to3(x,y); M.makeTranslation(x3,Y,z3); lens.setMatrixAt(i,M); M.makeTranslation(x3,HC-.65,z3); rods.setMatrixAt(i,M); });
    const hg=new THREE.PlaneGeometry(along?SEG+1:2.1,along?2.1:SEG+1); hg.rotateX(Math.PI/2);
    const halo=new THREE.InstancedMesh(hg,new THREE.MeshBasicMaterial({map:glowTex('halo'),transparent:true,opacity:.42,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,toneMapped:false}),P.length);
    const fg=new THREE.PlaneGeometry(along?SEG+1.5:2.6,along?2.6:SEG+1.5); fg.rotateX(-Math.PI/2);
    const spot=new THREE.InstancedMesh(fg,new THREE.MeshBasicMaterial({map:glowTex('floor'),transparent:true,opacity:.3,depthWrite:false,blending:THREE.AdditiveBlending,toneMapped:false}),P.length);
    P.forEach(([x,y],i)=>{ const [x3,z3]=to3(x,y); M.makeTranslation(x3,Y+.02,z3); halo.setMatrixAt(i,M); M.makeTranslation(x3,.02,z3); spot.setMatrixAt(i,M); });
    for(const m of [lens,rods,halo,spot]) m.frustumCulled=false; halo.renderOrder=1; spot.renderOrder=2; lens.renderOrder=3; g.add(lens); g.add(rods); g.add(halo); g.add(spot); ROOM.tro[k]=mat; ROOM.glow[k]=[halo,spot]; }); }
/* hall lights (owner 2026-12-20, his photo of Traughber's hall): a long white strip light along the top of the wall, on both sides of the hall,
   set into the ceiling right against the wall (owner: "in the ceiling on the side of the wall, touching"), with a soft glow and a wash down the block wall. Spots come from interiors.js schoolFloor (rec.hallLites). They share the room's
   two light switches (every other strip on each) and are kept in ROOM.trp so the ceiling speakers keep clear of them. */
function hallStrips(g,r,HC){ const L=r.hallLites; if(!L||!L.length) return;
  const groups=[[],[]]; L.forEach((l,i)=>groups[i%2].push(l)); ROOM.strp=[null,null]; if(!ROOM.glow) ROOM.glow=[]; if(!ROOM.trp) ROOM.trp=[];
  const hg=new THREE.PlaneGeometry(1.24,.32), lg=new THREE.PlaneGeometry(1.16,.26); lg.rotateX(Math.PI/2); hg.rotateX(Math.PI/2);
  const gg=new THREE.PlaneGeometry(1.3,2.8), wg=new THREE.PlaneGeometry(2.6,1.5); gg.rotateX(Math.PI/2);
  const M=new THREE.Matrix4(), Q=new THREE.Quaternion(), Y=new THREE.Vector3(0,1,0), V=new THREE.Vector3(), O1=new THREE.Vector3(1,1,1), hm=rmat('hlhouse',0xeeeeea,0xa8a8a4);
  groups.forEach((P,k)=>{ if(!P.length) return;
    const mat=new THREE.MeshBasicMaterial({color:0xffffff,toneMapped:false,side:THREE.DoubleSide}), lens=new THREE.InstancedMesh(lg,mat,P.length), box=new THREE.InstancedMesh(hg,hm,P.length);
    const halo=new THREE.InstancedMesh(gg,new THREE.MeshBasicMaterial({map:glowTex('halo'),transparent:true,opacity:.34,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,toneMapped:false}),P.length);
    const wash=new THREE.InstancedMesh(wg,new THREE.MeshBasicMaterial({map:glowTex('halo'),transparent:true,opacity:.3,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,toneMapped:false}),P.length);
    P.forEach((l,i)=>{ const [x3,z3]=to3(l.x,l.y), th=Math.atan2(l.dy,l.dx);
      Q.setFromAxisAngle(Y,th); M.compose(V.set(x3,HC-.006,z3),Q,O1); box.setMatrixAt(i,M); M.compose(V.set(x3,HC-.011,z3),Q,O1); lens.setMatrixAt(i,M);
      Q.setFromAxisAngle(Y,Math.atan2(l.dx,-l.dy)); M.compose(V.set(x3,HC-.016,z3),Q,O1); halo.setMatrixAt(i,M);
      const wx=l.wx, wz=-l.wy; Q.setFromAxisAngle(Y,Math.atan2(-wx,-wz)); M.compose(V.set(x3+wx*.12,HC-.8,z3+wz*.12),Q,O1); wash.setMatrixAt(i,M);   /* the wall wash: plane facing out from the wall, just off it */
      ROOM.trp.push([l.x,l.y,Math.abs(l.dx)>.7]); });
    halo.renderOrder=1; wash.renderOrder=1; box.renderOrder=3; lens.renderOrder=4; for(const o of [lens,box,halo,wash]){ o.frustumCulled=false; g.add(o); }
    ROOM.strp[k]=mat; (ROOM.glow[k]=ROOM.glow[k]||[]).push(halo,wash); }); }

/* Students in the schools (owner 2026-12-20: "for all the schools, add students, size the students for the schools that are appropriate").
   Plain low-poly figures sized by the kind of school (elementary 1.1-1.4 m, junior high 1.4-1.7 m, high school 1.55-1.85 m), seeded from the
   building so the same school always has the same kids. Spots come from interiors.js schoolFloor (rec.stu: desks, locker fronts, hall lines,
   teachers) and the gym's court. Shown only in school hours by the game clock (weekdays 8:00-15:00) unless ⚙️ View → Students any time is on; ?students=1 always, ?students=0 never. */
const STUM={}, STUCOL={skin:[0xf1c8a0,0xd9a273,0xb97f55,0x8d5a3a,0x6b4228],hair:[0x1f1a17,0x3b2a1e,0x6b4a2b,0xa0752e,0xc9a24a,0x7a3b24],top:[0xc4343a,0x2f5f8a,0x3a6a4a,0xe0b23a,0x6a4a8a,0x8a8f96,0xe8e6e1,0x1f2430,0xd9722b],jeans:[0x2c3a52,0x3b4a66,0x1f2430,0x5a5f66,0x6b5a3a]};
function stuMat(c){ if(!STUM[c]){ const m=new THREE.MeshLambertMaterial({color:c,emissive:new THREE.Color(c).multiplyScalar(.5)}); STUM[c]=m; } if(ROOM.dimM&&!ROOM.dimM.includes(STUM[c])) ROOM.dimM.push(STUM[c]); return STUM[c]; }
function schoolLevel(r,LK){ const nm=((r.name||'')+' '+(r.src&&r.src.name||'')+' '+(LK&&LK.biz&&LK.biz.name||'')+' '+(r.key||'')).toLowerCase();
  if(/trj|junior|middle|jr\.? ?high/.test(nm)) return 'mid'; if(/high|\bhs\b/.test(nm)) return 'high'; if(/elementary|grade|primary|kinder|early/.test(nm)) return 'elem';
  return (r.area||0)>9000?'high':((r.area||0)>0?'elem':'mid'); }
const STUH={elem:[1.1,1.4],mid:[1.42,1.7],high:[1.55,1.85]};
/* a student is rounded shapes, one mesh for each colour on each moving part (about 15 draws each, so a full school stays cheap) */
const STUG={};
function stuGeo(key,parts){ if(STUG[key]) return STUG[key];
  const pos=[], nor=[]; for(const g0 of parts()){ const g=g0.index?g0.toNonIndexed():g0; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); }
  const G=new THREE.BufferGeometry(); G.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); G.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3)); return STUG[key]=G; }
const sBall=(r,x,y,z,sx,sy,sz)=>{ const g=new THREE.SphereGeometry(r,10,8); g.scale(sx||1,sy||1,sz||1); g.translate(x,y,z); return g; };
/* a tapered limb hanging from y0 down to y1, round at both ends */
const sLimb=(r0,r1,y0,y1,x,z)=>{ const c=new THREE.CylinderGeometry(r0,r1,y0-y1,10,1,true); c.translate(x||0,(y0+y1)/2,z||0); return [c,sBall(r0,x||0,y0,z||0),sBall(r1,x||0,y1,z||0)]; };
/* forearm, wrist and a hand with a thumb, the fingers a little folded; `sg` is the side */
const stuHand=sg=>[...sLimb(.033,.022,0,-.21),sBall(.03,0,-.245,.004,.62,1.15,1.05),
  sBall(.024,-sg*.003,-.288,.012,.6,1.25,1),sBall(.017,-sg*.01,-.312,.022,.62,1,1),...sLimb(.011,.008,-.232,-.272,-sg*.012,.033)];
function stuFig(h,rn,pose){ const sc=h/1.72, G=new THREE.Group(), F=new THREE.Group(); G.add(F); F.scale.setScalar(sc);
  const pk=a=>a[Math.floor(rn()*a.length)], skc=pk(STUCOL.skin), hrc=pk(STUCOL.hair), dark=c=>.3*(c>>16&255)+.59*(c>>8&255)+.11*(c&255), sk=stuMat(skc), hr=stuMat(dark(skc)<125&&dark(hrc)>60?0x1a1614:hrc), tp=stuMat(pk(STUCOL.top)), jn=stuMat(pk(STUCOL.jeans)), sh=stuMat(0xe8e6e1), ey=stuMat(0x241a16);
  const part=(to,mt,key,parts)=>{ const o=new THREE.Mesh(stuGeo(key,parts),mt); to.add(o); return o; }, U={F,sc}, long=rn()<.45, sleeves=rn()<.55;
  for(const sg of [-1,1]){ const hip=new THREE.Group(); hip.position.set(sg*.085,.9,0); F.add(hip); part(hip,jn,'thigh',()=>sLimb(.078,.056,-.02,-.45));
    const kn=new THREE.Group(); kn.position.y=-.45; hip.add(kn); part(kn,jn,'shin',()=>sLimb(.056,.042,0,-.41)); part(kn,sh,'shoe',()=>[sBall(.052,0,-.45,.04,1,.68,2.1),sBall(.046,0,-.425,-.005,1.05,.9,1.1)]); U[sg<0?'hl':'hr']=hip; U[sg<0?'kl':'kr']=kn;
    const sd=new THREE.Group(); sd.position.set(sg*.185,1.4,0); sd.rotation.z=sg*.07; F.add(sd); part(sd,tp,'upper',()=>sLimb(.05,.037,0,-.27));
    const el=new THREE.Group(); el.position.y=-.27; sd.add(el);
    if(sleeves){ part(el,tp,'sleeve',()=>sLimb(.037,.027,0,-.19)); part(el,sk,'hand'+sg,()=>stuHand(sg)); } else part(el,sk,'arm'+sg,()=>stuHand(sg));
    U[sg<0?'al':'ar']=sd; U[sg<0?'el':'er']=el; }
  part(F,jn,'hips',()=>[sBall(.13,0,.93,0,1.12,.8,.78)]);
  part(F,tp,'torso',()=>{ const t=new THREE.LatheGeometry([[0,.93],[.128,.95],[.122,1.08],[.142,1.24],[.168,1.34],[.17,1.4],[.13,1.45],[.055,1.48],[0,1.49]].map(q=>new THREE.Vector2(q[0],q[1])),14); t.scale(1,1,.68); return [t,sBall(.058,-.15,1.39,0,1.2,.9,1),sBall(.058,.15,1.39,0,1.2,.9,1)]; });
  part(F,sk,'head',()=>[...sLimb(.04,.042,1.54,1.46),sBall(.108,0,1.62,0,.9,1.1,.96),sBall(.016,0,1.6,.104,.8,1.2,.9),sBall(.022,-.096,1.615,0,.4,1,.6),sBall(.022,.096,1.615,0,.4,1,.6),sBall(.03,0,1.56,.07,1.3,.7,.8)]);
  part(F,ey,'eyes',()=>[sBall(.011,-.033,1.628,.098,1.2,.8,.6),sBall(.011,.033,1.628,.098,1.2,.8,.6),sBall(.018,0,1.568,.094,1.2,.28,.4)]);
  part(F,hr,long?'hairL':'hairS',()=>{ const c=new THREE.SphereGeometry(.116,14,10,0,Math.PI*2,0,Math.PI*.54); c.scale(.95,1.1,1.02); c.rotateX(-.42); c.translate(0,1.628,-.006); return long?[c,sBall(.09,0,1.57,-.045,1.12,1.25,.75)]:[c,sBall(.085,0,1.63,-.028,1.08,1,.95)]; });
  U.look={fem:long,h,skin:sk.color.getHex(),hair:hr.color.getHex(),top:tp.color.getHex(),jeans:jn.color.getHex()};   /* js/enh/crowd.js dresses the full model the same */
  G.userData=U; stuPose(G,pose==='sit'); return G; }
function stuPose(G,sit){ const U=G.userData; U.sit=!!sit; U.walk=null; if(sit){ U.F.position.y=.46-.9*U.sc; U.hl.rotation.x=U.hr.rotation.x=-Math.PI/2; U.kl.rotation.x=U.kr.rotation.x=Math.PI/2; U.al.rotation.x=U.ar.rotation.x=-.42; U.el.rotation.x=U.er.rotation.x=-1.15; }
  else{ U.F.position.y=0; U.hl.rotation.x=U.hr.rotation.x=U.kl.rotation.x=U.kr.rotation.x=U.al.rotation.x=U.ar.rotation.x=0; U.el.rotation.x=U.er.rotation.x=-.16; } }
let stuForce=false;
function stuOn(){ const q=/[?&]students=(\d)/.exec(location.search); if(q) return q[1]==='1'; if(stuForce) return true; try{ if(localStorage.getItem('ydStudents')==='always') return true; }catch(e){} const d=window.AT&&AT.now?AT.now():new Date(), dy=d.getDay(), t=d.getHours()+d.getMinutes()/60; return dy>0&&dy<6&&t>=8&&t<15; }
/* Students sit in their classrooms during class (owner 2026-12-20: "make the people actually in the classrooms and then when the bell rings have them go
   to their next class ... walk in the hallway"). At the bell each one stands, walks seat -> aisle -> door -> along the hall -> into another room on the
   same stretch of corridor (interiors.js rec.stu: seat paths, rooms, groups) and sits. The bell is schoolbell.js (it calls SCHOOLPASS); with no bell times
   set, a built-in schedule passes every 55 min from 8:50 (50-minute classes). Teachers stay at their boards. */
function students(g,r,HC,LK){ const lv=schoolLevel(r,LK), H=STUH[lv], rn=prng(seedOf((r.key||'')+'|students')), grp=new THREE.Group(), kids=[]; let n=0;
  const put=(x,y,fx,fy,h,pose)=>{ if(n>=90) return null; n++; const f=stuFig(h,rn,pose), [x3,z3]=to3(x,y); f.position.set(x3,0,z3); f.rotation.y=Math.atan2(fx,-fy); grp.add(f); return f; }, hh=()=>H[0]+rn()*(H[1]-H[0]);
  const S0=r.stu; if(S0){ S0.seats.forEach((s,i)=>{ if(rn()<.75){ const f=put(s.x,s.y,s.fx,s.fy,hh(),'sit'); if(f) kids.push({f,seat:i,st:0}); } });
    for(const t of S0.teach) put(t.x,t.y,t.fx,t.fy,1.68,null); }
  if(r.gym&&ROOM.court){ const C=ROOM.court, ax=Math.cos(C.ang), ay=Math.sin(C.ang), cnt=16; for(let i=0;i<cnt;i++){ const sd=i%2?1:-1, a=(rn()-.5)*C.CL*.8, off=sd*(C.CW/2+1+rn()*.8), x=C.cx+ax*a-ay*off, y=C.cy+ay*a+ax*off; put(x,y,ay*sd,-ax*sd,hh(),null); } }
  if(!grp.children.length) return; g.add(grp); ROOM.stu={grp,kids,S0,on:null,pass:0,moving:0,seed:seedOf((r.key||'')+'|pass'),auto:null}; }
/* the bell: everyone in a room that has a neighbour on the same corridor swaps to another room */
function stuBell(){ const U=ROOM.stu; if(!U||!U.S0||U.moving) return false; const S=U.S0, rn=prng(U.seed+(++U.pass)*7919), occ=new Set(); let any=false;
  for(const grpRooms of S.groups){ const inG=new Set(grpRooms), seats=S.seats.map((s,i)=>i).filter(i=>inG.has(S.seats[i].room)&&S.seats[i].path), kids=U.kids.filter(k=>inG.has(S.seats[k.seat].room)&&S.seats[k.seat].path);
    for(let i=kids.length-1;i>0;i--){ const j=Math.floor(rn()*(i+1)), t=kids[i]; kids[i]=kids[j]; kids[j]=t; }
    for(const k of kids){ const from=S.seats[k.seat], m=grpRooms.length, pos=grpRooms.indexOf(from.room), to=grpRooms[(pos+1+Math.floor(rn()*(m-1)))%m];
      let free=seats.filter(i=>S.seats[i].room===to&&!occ.has(i)); if(!free.length) free=seats.filter(i=>!occ.has(i)&&S.seats[i].room!==from.room); if(!free.length) continue;
      const ti=free[Math.floor(rn()*free.length)], T=S.seats[ti]; occ.add(ti);
      const A=S.rooms[from.room], B=S.rooms[T.room], off=(rn()<.5?-1:1)*(.22+rn()*.22), sh=(p,R)=>[p[0]+R.pv[0]*off,p[1]+R.pv[1]*off];
      const pts=[[from.x,from.y]].concat(from.path.slice(1,-1), [sh(A.A,A),sh(B.A,B)], T.path.slice(1,-1).reverse(), [[T.x,T.y]]);
      const cum=[0]; for(let i=1;i<pts.length;i++) cum.push(cum[i-1]+Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]));
      k.go={pts,cum,d:0,delay:rn()*7,sp:1.15+rn()*.35,ph:rn()*6,to:ti,T}; U.moving++; any=true; } }
  return any; }
function stuTick(dt){ const U=ROOM.stu; if(!U) return; const on=stuOn(); if(on!==U.on){ U.on=on; U.grp.visible=on; } if(!on) return;
  const B=window.SCHOOLBELL&&SCHOOLBELL.state; if(!(B&&B.on&&B.times&&B.times.length)){ const d=window.AT&&AT.now?AT.now():new Date(), m=d.getHours()*60+d.getMinutes()-480, id=m>=50?d.toDateString()+'|'+Math.floor(m/55):null;
    if(id&&m%55>=50&&U.auto!==id){ U.auto=id; stuBell(); } }
  for(const k of U.kids){ const o=k.go; if(!o) continue; if(o.delay>0){ o.delay-=dt; if(o.delay>0) continue; stuPose(k.f,false); }
    o.d+=o.sp*dt; const L=o.cum[o.cum.length-1], u=k.f.userData;
    if(o.d>=L){ const T=o.T; const [x3,z3]=to3(T.x,T.y); k.f.position.set(x3,0,z3); k.f.rotation.y=Math.atan2(T.fx,-T.fy); stuPose(k.f,true); k.seat=o.to; k.go=null; U.moving--; continue; }
    let i=1; while(i<o.cum.length-1&&o.cum[i]<o.d) i++; const a=o.pts[i-1], b=o.pts[i], seg=(o.cum[i]-o.cum[i-1])||1, t=(o.d-o.cum[i-1])/seg, x=a[0]+(b[0]-a[0])*t, y=a[1]+(b[1]-a[1])*t, [x3,z3]=to3(x,y);
    k.f.position.x=x3; k.f.position.z=z3; const hd=Math.atan2(b[0]-a[0],-(b[1]-a[1])); let dr=hd-k.f.rotation.y; dr=Math.atan2(Math.sin(dr),Math.cos(dr)); k.f.rotation.y+=dr*Math.min(1,dt*8);
    o.ph+=dt*o.sp*5.5; u.walk=o.ph; const sw=Math.sin(o.ph)*.55; u.hl.rotation.x=sw; u.hr.rotation.x=-sw; u.kl.rotation.x=Math.max(0,-sw)*.6; u.kr.rotation.x=Math.max(0,sw)*.6; u.al.rotation.x=-sw*.7; u.ar.rotation.x=sw*.7; u.el.rotation.x=-.3-Math.max(0,sw)*.35; u.er.rotation.x=-.3-Math.max(0,-sw)*.35; }
  if(window.CROWD) safe('crowd',()=>CROWD.tick(U.grp,dt,ROOM.dimM)); }
window.SCHOOLPASS=function(test){ if(test) stuForce=true; if(ROOM.stu){ ROOM.stu.grp.visible=stuOn(); ROOM.stu.on=stuOn(); } return stuBell(); };
/* ceiling speakers in a school (owner 2026-12-19, his photo of one: a flat grey cloth grille, fine vertical ribs, a faint round driver under it,
   set into the dropped ceiling in place of a tile, 2 x 4 ft in the tile grid). One about every 6 m over the halls and rooms, clear of the
   lights and of the gym. Their spots are kept in ROOM.hall (room metres, three.js axes: x, up, -y) for the bell (js/enh/schoolbell.js) */
const SPKM={};   /* not in STX: it dims with the switches through ROOM.dimM */
function spkTex(){ if(SPKM.m) return SPKM.m; const W=512,H=256,c=document.createElement('canvas'); c.width=W; c.height=H; const x=c.getContext('2d');
  x.fillStyle='#ecebe5'; x.fillRect(0,0,W,H);                                                   /* the white tee-bar frame round it */
  x.fillStyle='#777873'; x.fillRect(14,12,W-28,H-24);                                           /* the grille */
  for(let i=14;i<W-14;i+=3){ x.fillStyle=(i/3)%2?'rgba(60,62,58,.22)':'rgba(215,217,210,.20)'; x.fillRect(i,12,1.5,H-24); }   /* fine vertical ribs */
  const g=x.createRadialGradient(W/2,H/2,10,W/2,H/2,H*.46); g.addColorStop(0,'rgba(0,0,0,.035)'); g.addColorStop(.85,'rgba(0,0,0,.025)'); g.addColorStop(1,'rgba(0,0,0,0)'); x.fillStyle=g; x.fillRect(14,12,W-28,H-24);   /* the round driver, faint */
  x.fillStyle='rgba(0,0,0,.28)'; x.fillRect(14,12,W-28,2); x.fillRect(14,12,2,H-24);             /* the frame's shadow along two edges */
  const t=new THREE.CanvasTexture(c); t.anisotropy=8; SPKM.m=new THREE.MeshLambertMaterial({map:t,emissive:0x7a7a76,emissiveMap:t,side:THREE.DoubleSide}); return SPKM.m; }
function ceilSpk(g,p,HC,skip){
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; for(const q of p){ x0=Math.min(x0,q[0]); x1=Math.max(x1,q[0]); y0=Math.min(y0,q[1]); y1=Math.max(y1,q[1]); }
  const SP=6.1, tro=ROOM.trp||[], pts=[], fits=(x,y)=>{ for(const [dx,dy] of [[-.7,-.45],[.7,-.45],[.7,.45],[-.7,.45]]){ if(!inP(p,x+dx,y+dy)||(skip&&inP(skip,x+dx,y+dy))) return false; }
    for(const [tx,ty,al] of tro){ const tw=al?1.22:.61, th=al?.61:1.22; if(Math.abs(tx-x)<(tw+1.22)/2+.12&&Math.abs(ty-y)<(th+.61)/2+.12) return false; } return true; };
  for(let x=x0+SP/2;x<x1;x+=SP) for(let y=y0+SP/2;y<y1;y+=SP){ const gx=Math.round(x/.61)*.61;                 /* centred on a tee line, so it covers two 2 ft cells */
    for(const dy of [0,1.22,-1.22,2.44,-2.44]){ const gy=(Math.floor((y+dy)/.61)+.5)*.61; if(fits(gx,gy)){ pts.push([gx,gy]); break; } } }
  if(!pts.length) return;
  const geo=new THREE.PlaneGeometry(1.22,.61); geo.rotateX(Math.PI/2); const M=new THREE.Matrix4(), im=new THREE.InstancedMesh(geo,spkTex(),pts.length);
  pts.forEach(([x,y],i)=>{ const [x3,z3]=to3(x,y); M.makeTranslation(x3,HC-.009,z3); im.setMatrixAt(i,M); }); im.renderOrder=3; g.add(im);
  ROOM.hall=pts.map(([x,y])=>({x,y:HC-.02,z:-y})); if(ROOM.dimM) ROOM.dimM.push(SPKM.m); }
/* the two light switches: on the wall just inside the way in, at 1.2 m, a white two-gang plate. Walk up to them and a
   button shows (or say "turn off the lights" / "lights on"); each flips its half of the lights (every other one). Remembered while you play. */
const LSW=[true,true], GYMM={list:null};
/* where the bank can go (owner 2026-12-21: "switches should always be next to the doors, not on them"): the free wall nearest the way in.
   A plate at s takes [s - back, s + .1] of its wall (a gym's rows of levers grow back toward lower t); none of it may lie on a door, a garage
   door or a window at that height, nor, in a gym, may the copy on the opposite wall. */
function switchSpot(r,back){ const p=r.p, n=p.length, d=r.doors[0], holes=r.doors.concat(r.garages||[]), M=.25;
  const edge=i=>{ const a=p[i], b=p[(i+1)%n], L=Math.hypot(b[0]-a[0],b[1]-a[1])||1; return {a,L,ux:(b[0]-a[0])/L,uy:(b[1]-a[1])/L}; };
  const clear=(i,lo,hi)=>lo>.2&&hi<edge(i).L-.2&&!holes.some(q=>q.ei===i&&q.s1+M>lo&&q.s0-M<hi)&&!(r.win||[]).some(w=>w.ei===i&&w.b<1.4&&w.s1+.12>lo&&w.s0-.12<hi);
  let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9; for(const q of p){ x0=Math.min(x0,q[0]); x1=Math.max(x1,q[0]); y0=Math.min(y0,q[1]); y1=Math.max(y1,q[1]); }
  const across=(i,lo,hi)=>{ const e=edge(i), ends=[lo,hi].map(t=>[x0+x1-(e.a[0]+e.ux*t),y0+y1-(e.a[1]+e.uy*t)]);
    for(let j=0;j<n;j++){ const f=edge(j), t=ends.map(q=>(q[0]-f.a[0])*f.ux+(q[1]-f.a[1])*f.uy), off=ends.map(q=>Math.abs((q[0]-f.a[0])*f.uy-(q[1]-f.a[1])*f.ux));
      if(off[0]<.5&&off[1]<.5&&Math.min(...t)>-.1&&Math.max(...t)<f.L+.1) return clear(j,Math.min(...t),Math.max(...t)); }
    return true; };                                                   // no wall there: no copy is made
  const ok=(i,s)=>clear(i,s-back,s+.1)&&(back<.2||across(i,s-back,s+.1));
  for(let k=0;k<60;k++){ const off=k*.2;                              // beside the latch side first, then the hinge side, then further along
    for(const s of [d.s1+M+.05+back+off,d.s0-M-.15-off]) if(ok(d.ei,s)) return {ei:d.ei,s}; }
  for(let j=1;j<n;j++){ const i=(d.ei+j)%n; for(let s=back+.3;s<edge(i).L;s+=.25) if(ok(i,s)) return {ei:i,s}; }
  return {ei:d.ei,s:d.s1+M+.05+back}; }
function switches(g,r,HC,n){ ROOM.sw=[]; ROOM.bank=[]; if(!r.doors[0]){ lightsApply(); return; }
  const spot=switchSpot(r,r.gym&&ROOM.hoops?.17+(.045*ROOM.hoops.list.length+.055)+(ROOM.curt?.125:0)+(ROOM.ble?.125:0)+.05:.1), s=spot.s;
  const p=r.p, a=p[spot.ei], b=p[(spot.ei+1)%p.length], L=Math.hypot(b[0]-a[0],b[1]-a[1])||1, ux=(b[0]-a[0])/L, uy=(b[1]-a[1])/L, nx=uy, ny=-ux;
  const at=(t,o)=>[a[0]+ux*t-nx*o,a[1]+uy*t-ny*o], ang=Math.atan2(-to3(-nx,-ny)[1],-nx);   // facing into the store
  const plate=new THREE.Mesh(new THREE.BoxGeometry(n===1?.1:.2,.13,.012),rmat('swplate',0xf6f5f1,0x55544f)), [px,pz]=to3(...at(s,.212));
  plate.position.set(px,1.2,pz); plate.rotation.y=ang+Math.PI/2; g.add(plate); ROOM.bank.push(plate);
  for(const k of n===1?[0]:[0,1]){ const lv=new THREE.Mesh(new THREE.BoxGeometry(.022,.045,.02),rmat('swlever',0xffffff,0x6a6a66)), off=n===1?0:(k?.045:-.045);
    const [lx,lz]=to3(...at(s+off,.225)); lv.position.set(lx,1.2,lz); lv.rotation.order='YXZ'; lv.rotation.y=ang+Math.PI/2; g.add(lv); ROOM.bank.push(lv);
    ROOM.sw.push({lv,k,pos:at(s+off,.6)}); }
  lightsApply(); }
/* the greeter (owner 2026-11-23: "a greeter at the entrance of every Meijer … and every Walmart"): a plain team member in the
   store's colour shirt (no logos) standing just inside the front doors, facing them, who waves when you come in. The welcome
   is spoken by js/enh/stores.js `STORES.greet` when you step inside (⚙️ A/V → Store greeter switches the voice off). */
function greeterFig(g,r,SH){ let d=null, bd=1e9; const me=loc(r,S.lat,S.lng);                    // the door you came in by: the one nearest you as the room is built
  for(const q of r.doors){ const dd=Math.hypot(me[0]-(q.x0+q.x1)/2,me[1]-(q.y0+q.y1)/2); if(dd<bd){ bd=dd; d=q; } }
  if(!d) return;
  const p=r.p, a=p[d.ei], b=p[(d.ei+1)%p.length], L=Math.hypot(b[0]-a[0],b[1]-a[1])||1, ux=(b[0]-a[0])/L, uy=(b[1]-a[1])/L, nx=uy, ny=-ux;
  const at=(t,o)=>[a[0]+ux*t-nx*o,a[1]+uy*t-ny*o], mid=(d.s0+d.s1)/2; let pos=null;
  for(const t of [d.s0-1.1,d.s1+1.1,d.s0-2.2,d.s1+2.2]){ const q=at(t,1.5); if(t>.6&&t<L-.6&&inP(p,q[0],q[1])){ pos=q; break; } }
  if(!pos) return;
  const walmart=(SH.brand||'')==='Walmart', own=window.CROWD&&window.FACES&&(()=>{      /* another woman in every store, the same one each time you come (js/enh/faces.js) */
    const R=FACES.rng(FACES.hash('greeter|'+r.key)), p=a=>a[Math.floor(R()*a.length)], skin=p([0xf0c9a8,0xe2b48c,0xc68c62,0xa06a44,0x7a4c30]), o={fem:true,h:1.60+R()*.14,skin,hair:p(skin===0xa06a44||skin===0x7a4c30?[0x2a1c14,0x1a1614]:[0x2a1c14,0x4a3020,0x7a5230,0x8e6638,0xdcc38a])};
    o.face=FACES.roll(R,o,{}); o.face.hat='none'; const rig=CROWD.make(o); if(!rig) return null; const w=new THREE.Group(); w.add(rig); w.userData.rig=rig; rig.rotation.y=0; return w; })(),
    who=own||PEOPLE.build({model:'female',height:walmart?1.74:1.68,build:walmart?1.02:.96},{order:5});
  who.visible=true; who.traverse(o=>{ if(o.isMesh){ o.renderOrder=5; o.frustumCulled=false; } });   // plain opaque: always drawn with the room
  const [x3,z3]=to3(pos[0],pos[1]), dm=at(mid,0), fx=dm[0]-pos[0], fy=dm[1]-pos[1];
  who.position.set(x3,0,z3); who.rotation.y=Math.atan2(-fx,fy);            // front is -z; face the doors
  g.add(who); ROOM.gr={who:own?own.userData.rig:who,own:!!own,pos,w:0,t:Math.random()*6}; }
function greeterTick(dt,q){ const G=ROOM.gr; if(!G) return; G.t+=dt; const d=Math.hypot(q[0]-G.pos[0],q[1]-G.pos[1]), want=d<9?1:0;
  G.w+=Math.max(-1,Math.min(1,want-G.w))*dt*2.2; PEOPLE.wave(G.who,G.t,G.w); }
const LSWS={}; let LKEY=null;                                     // switch positions by building
function lightsApply(){ if(ROOM.sw&&ROOM.sw.length===1) LSW[1]=LSW[0]; if(LKEY) LSWS[LKEY]=LSW.slice();
  for(const k of [0,1]){ const sm=ROOM.strp&&ROOM.strp[k]; if(sm){ sm.color.setHex(LSW[k]?0xffffff:0x3b3f47); sm.needsUpdate=true; } }
  for(const k of [0,1]){ const m=ROOM.tro&&ROOM.tro[k]; if(m){ m.color.setHex(LSW[k]?0xffffff:0x3b3f47); m.needsUpdate=true; } for(const o of (ROOM.glow&&ROOM.glow[k])||[]) o.visible=LSW[k]; }
  if(ROOM.gm){ const on0=(LSW[0]?1:0)+(LSW[1]?1:0), ff=on0===2?1:on0===1?.62:.3, mix=.22+.78*ff; for(const m of ROOM.gm){ if(!m.userData.c0){ m.userData.c0=m.color.clone(); m.userData.e0=m.emissive?m.emissive.clone():null; } m.color.copy(m.userData.c0).multiplyScalar(mix); if(m.emissive&&m.userData.e0) m.emissive.copy(m.userData.e0).multiplyScalar(ff); } }
  for(const w of ROOM.sw||[]){ w.lv.position.y=1.2+(LSW[w.k]?.012:-.012); w.lv.rotation.x=LSW[w.k]?-.35:.35; }
  const on=(LSW[0]?1:0)+(LSW[1]?1:0), f=on===2?1:on===1?.62:.3;           // the night lights keep a little light          // the room dims as rows go out
  { const stx=Object.values(STX); for(const m of ROOM.dimM||[]) if(m&&!stx.includes(m)) m.emissiveIntensity=.12+.88*f; }       // the textured walls, floor and ceiling dim with the lights
  for(const k of ['ceil','floor']) if(STX[k]){ STX[k].emissiveIntensity=f; STX[k].color.setScalar(.35+.65*f); }
  if(typeof swLabel==='function'&&swBtn.style.display==='flex') swLabel();
  if(typeof dirty!=='undefined') dirty=true; }
function flipLights(k,on){ if(k==null){ LSW[0]=LSW[1]=on; } else LSW[k]=on==null?!LSW[k]:on; lightsApply(); return LSW.slice(); }
// the button by the switches
const swBtn=document.createElement('div'); swBtn.id='lightSw';
swBtn.style.cssText='position:absolute;left:50%;bottom:calc(var(--gap,10px) + 120px + var(--play-h,0px));transform:translateX(-50%);z-index:32;display:none;gap:10px';
for(const k of [0,1]){ const b=document.createElement('button'); b.style.cssText='font:600 15px system-ui;padding:10px 14px;border-radius:12px;border:0;background:rgba(20,24,32,.85);color:#fff;box-shadow:0 3px 10px rgba(0,0,0,.4)';
  b.onclick=e=>{ e.stopPropagation(); flipLights(k); swLabel(); }; swBtn.appendChild(b); }
document.body.appendChild(swBtn);
const hoopBtn=document.createElement('div'); hoopBtn.style.cssText='position:absolute;left:50%;bottom:calc(var(--gap,10px) + 288px);transform:translateX(-50%);z-index:32;display:none;grid-template-columns:1fr 1fr;gap:6px;width:min(92vw,420px)';
const BSTYLE='font:600 15px system-ui;padding:10px 14px;border-radius:12px;border:0;background:rgba(20,24,32,.85);color:#fff;box-shadow:0 3px 10px rgba(0,0,0,.4)';
const curtBtn=document.createElement('button'); curtBtn.style.cssText=BSTYLE+';position:absolute;left:50%;bottom:calc(var(--gap,10px) + 232px);transform:translateX(-50%);z-index:32;display:none';
curtBtn.onclick=e=>{ e.stopPropagation(); const c=ROOM.curt; if(c){ c.t=c.t>.5?0:1; curtLabel(); } }; document.body.appendChild(curtBtn);
function curtLabel(){ const c=ROOM.curt; if(!c) return; curtBtn.textContent=c.o!==c.t?(c.t>c.o?'🎭 Lowering the curtain…  (tap to stop and raise)':'🎭 Raising the curtain…  (tap to lower)'):(c.o>=1?'🎭 Curtain: down. Raise it':'🎭 Curtain: up. Lower it'); }
const bleBtn=document.createElement('button'); bleBtn.style.cssText=BSTYLE+';position:absolute;left:50%;bottom:calc(var(--gap,10px) + 176px);transform:translateX(-50%);z-index:32;display:none';
bleBtn.onclick=e=>{ e.stopPropagation(); const c=ROOM.ble; if(c){ c.t=c.t>.5?0:1; bleLabel(); } }; document.body.appendChild(bleBtn);
function bleLabel(){ const c=ROOM.ble; if(!c) return; bleBtn.textContent=c.o!==c.t?(c.t>c.o?'🪑 Rolling the bleachers out…  (tap to fold)':'🪑 Folding the bleachers…  (tap to roll out)'):(c.o>=1?'🪑 Bleachers: out. Fold them':'🪑 Bleachers: folded. Roll them out'); }
document.body.appendChild(hoopBtn);
function hoopLabel(){ const h=ROOM.hoops; if(!h) return; const L=h.list;
  while(hoopBtn.children.length<L.length+1){ const i=hoopBtn.children.length-1, b=document.createElement('button'); b.style.cssText=BSTYLE+(i<0?';grid-column:1 / 3':'');
    b.onclick=e=>{ e.stopPropagation(); const hh=ROOM.hoops; if(!hh) return; if(i<0){ hh.t=hh.t>.5?0:1; } else { const q=hh.list[i]; q.t=q.t>.5?0:1; hh.t=hh.lt=Math.max(...hh.list.map(z=>z.t)); } hoopLabel(); hoopPose(); }; hoopBtn.appendChild(b); }
  while(hoopBtn.children.length>L.length+1) hoopBtn.lastChild.remove();
  const kids=[...hoopBtn.children], anyDown=L.some(q=>q.t>.5);
  const set=(el,t)=>{ if(el.textContent!==t) el.textContent=t; }; set(kids[0],anyDown?'🏀 All hoops: raise':'🏀 All hoops: lower');
  L.forEach((q,i)=>{ const n=q.side?'Side '+(L.filter((z,j)=>j<=i&&z.side).length):'End '+(i+1), mv=q.o!==q.t; set(kids[i+1],'🏀 '+n+': '+(mv?(q.t>q.o?'lowering…':'raising…'):q.o>=1?'down · raise':'up · lower')); }); }
function swLabel(){ const one=ROOM.sw&&ROOM.sw.length===1; [...swBtn.children].forEach((b,k)=>{ b.style.display=one&&k?'none':''; b.textContent=(LSW[k]?'💡':'⚫')+(one?' Light: ':' Switch '+(k+1)+': ')+(LSW[k]?'on':'off'); }); }
function switchNear(){ const r=ROOM.r; let near=false;
  if(r&&ROOM.sw&&ROOM.sw.length&&mode==='walk'){ const q=loc(r,S.lat,S.lng); near=ROOM.sw.some(w=>Math.hypot(q[0]-w.pos[0],q[1]-w.pos[1])<2.2); }
  { let cn=false; if(r&&ROOM.cs&&ROOM.curt&&mode==='walk'){ const q=loc(r,S.lat,S.lng); cn=ROOM.cs.some(w=>Math.hypot(q[0]-w[0],q[1]-w[1])<2.4); } if(cn!==(curtBtn.style.display==='block')){ curtBtn.style.display=cn?'block':'none'; if(cn) curtLabel(); } }
  { let hn=false; if(r&&ROOM.hs&&ROOM.hoops&&mode==='walk'){ const q=loc(r,S.lat,S.lng); hn=ROOM.hs.some(w=>Math.hypot(q[0]-w[0],q[1]-w[1])<2.4); } if(hn!==(hoopBtn.style.display==='grid')){ hoopBtn.style.display=hn?'grid':'none'; if(hn) hoopLabel(); } }
  { let bn=false; if(r&&ROOM.bs&&ROOM.ble&&mode==='walk'){ const q=loc(r,S.lat,S.lng); bn=ROOM.bs.some(w=>Math.hypot(q[0]-w[0],q[1]-w[1])<2.4); } if(bn!==(bleBtn.style.display==='block')){ bleBtn.style.display=bn?'block':'none'; if(bn) bleLabel(); } }
  if(near&&window.PLAY&&PLAY.locked()) near=false;               /* sitting at a table: not over its buttons */
  if(near!==(swBtn.style.display==='flex')){ swBtn.style.display=near?'flex':'none'; if(near) swLabel(); } }
function dropRoom(){ if(window.PLAY) PLAY.drop(); if(window.RINK) RINK.drop(); if(window.INTERIOR&&INTERIOR.drop) safe('furn drop',()=>INTERIOR.drop()); if(ROOM.gr&&ROOM.gr.own) safe('greeter drop',()=>CROWD.free(ROOM.gr.who)); ROOM.gr=null; ROOM.tro=null; ROOM.glow=null; ROOM.gm=null; ROOM.hoops=null; ROOM.curt=null; ROOM.cs=null; ROOM.ble=null; ROOM.bs=null; bleBtn.style.display='none'; ROOM.spk=null; ROOM.hall=null; ROOM.trp=null; ROOM.strp=null; if(ROOM.stu&&window.CROWD) safe('crowd drop',()=>CROWD.drop(ROOM.stu.grp)); ROOM.stu=null; stuForce=false; ROOM.court=null; ROOM.board=null; ROOM.hs=null; ROOM.sw=null; ROOM.dimM=null; LKEY=null; swBtn.style.display='none'; hoopBtn.style.display='none'; if(!ROOM.g) return; scene.remove(ROOM.g); ROOM.g.traverse(o=>{ if(o.geometry) o.geometry.dispose(); }); ROOM.g=null; ROOM.key=null; ROOM.r=null; ROOM.leaves=[]; ROOM.gar=[]; }
function garUpdate(){ for(const G2 of ROOM.gar){ const o=window.GARAGE?GARAGE.openness(G2.q.gk):0; if(G2.pose){ G2.light(G2.q.nx,G2.q.ny); if(G2.o!==o){ G2.o=o; G2.pose(o); } continue; } const b0=o*1.95, top=2.2, h=Math.max(.15,top-b0);
  G2.m.scale.y=h; G2.m.position.y=b0+h/2; G2.m.visible=!G2.q.h; } }   /* a car wash doorway (q.h) has no door panel */
// the room sits round the building's middle, turned with the camera, at the map's scale (like the cars)
function placeRoom(m,b){ const r=ROOM.r; if(!r) return; const kx=111320*cosLat();
  const rk=r.base||r.key, inThis=!!(IN.rec&&IN.rec.key===rk&&(mode!=='walk'||CAMX.inst||HID.key===rk)), U=ROOM.g.userData;       // on foot: once the camera is through the door (hideSync)
  /* coming out, the camera backs up through the house (the chase camera sits behind you): looking outward, it would see the room's ceiling
     from above — so the room is left out while the camera is inside the building, and back for the view through the doorway */
  ROOM.g.visible=!(mode==='walk'&&!IN.rec&&CAMX.u>.12&&CAMX.u<.88);
  if(U.shell) U.shell.visible=!inThis;                                /* outside: only the doorways show the room */
  if(U.shell&&!inThis) shellSync();
  if(ROOM.gar.length) garUpdate();                                    /* the room's own garage door follows the opener */
  if(U.ce&&mode!=='walk') U.ce.visible=!inThis||!!(window.COCKPIT&&COCKPIT.on);   /* in the car in the garage: no ceiling in chase view (the camera looks in from above), a ceiling from the driver's seat */
  const dx=(r.cx-S.lng)*kx, dy=(r.cy-S.lat)*111320, sb=Math.sin(b), cb=Math.cos(b), f=dx*sb+dy*cb, rr=dx*cb-dy*sb;
  ROOM.g.position.set(rr/m,r.lvl?FH/m:0,-f/m); ROOM.g.scale.setScalar(1/m); ROOM.g.rotation.y=b; }
// doors swing open when you're within ~1.8 m of them, and shut again behind you
const HOOPO={}, CURTO={}, BLEO={};
function blePose(){ const c=ROOM.ble; if(!c) return; const e=c.o*c.o*(3-2*c.o), dd=c.run*e+.12*(1-e);
  c.rows.forEach((q,i)=>{ const z=-(.5+(c.NS-1-i)*dd); q.f.position.set(0,i*c.rise+c.rise/2,z); q.d.scale.z=dd+.06; q.d.position.set(0,(i+1)*c.rise-.025,z+(dd+.06)/2-.03); });
  c.poles.position.z=-(.5+(c.NS-1)*dd)-.15; c.depth=.5+(c.NS-1)*dd+.2; }
function bleTick(dt){ const c=ROOM.ble; if(!c||c.o===c.t) return; const st=dt/10; c.o=c.t>c.o?Math.min(c.t,c.o+st):Math.max(c.t,c.o-st); BLEO[ROOM.r&&ROOM.r.key]=c.o; blePose(); dirty=true; if(bleBtn.style.display==='block') bleLabel(); }
/* the bleachers are solid: you can't step into the stack from outside it */
function bleBlocks(rec,a,b){ const c=ROOM.ble, r=ROOM.r; if(!c||!r||!rec||rec.key!==r.key) return false; const q0=loc(r,a[0],a[1]), q1=loc(r,b[0],b[1]);
  const inR=q=>{ const s=(q[0]-c.mx)*c.ux+(q[1]-c.my)*c.uy, d=-((q[0]-c.mx)*c.nx+(q[1]-c.my)*c.ny); return Math.abs(s)<c.bl/2+.15&&d>-.1&&d<c.depth; }; return inR(q1)&&!inR(q0); }
function curtPose(){ const c=ROOM.curt; if(!c) return; const e=c.o*c.o*(3-2*c.o), h=Math.max(.04,.04+e*(c.hD-.04));
  c.sheet.scale.y=h; c.sheet.position.y=c.top-h/2; c.sheet.visible=e>.01; c.bar.position.y=c.top-h; c.bar.visible=e>.01; c.tube.scale.set(1,1-.5*e,1-.5*e); c.tube.position.y=c.top-.24*.5*e; }
function curtTick(dt){ const c=ROOM.curt; if(!c||c.o===c.t) return; const st=dt/12; c.o=c.t>c.o?Math.min(c.t,c.o+st):Math.max(c.t,c.o-st); CURTO[ROOM.r&&ROOM.r.key]=c.o; curtPose(); dirty=true; if(curtBtn.style.display==='block') curtLabel(); }
/* a lowered curtain (hem under 2 m) is a wall: stepping across the line it hangs on is blocked */
function vestBlocks(rec,a,b){ const r=ROOM.r; if(!r||!rec||rec.key!==r.key||!r.vparts) return false; const q0=loc(r,a[0],a[1]), q1=loc(r,b[0],b[1]);
  for(const v of r.vparts){ const E=v.E, d0=(q0[0]-E.a[0])*E.nx+(q0[1]-E.a[1])*E.ny, d1=(q1[0]-E.a[0])*E.nx+(q1[1]-E.a[1])*E.ny; if(!((d0<0&&d1>=0)||(d0>0&&d1<=0))) continue;
    const t=(q1[0]-E.a[0])*E.ux+(q1[1]-E.a[1])*E.uy; if(t<v.c-v.TW||t>v.c+v.TW) continue; for(let gi=0;gi<v.gaps.length;gi++){ const g0=v.gaps[gi][0], g1=v.gaps[gi][1]; if(t>g0&&t<g1) return v.gd&&v.gd[gi]==='out'&&d0>0; } return true; } return false; }   /* the way-out inner door cannot be walked into from the tower room */   /* the partition between tower and store: walk through its doorways */
function curtBlocks(rec,a,b){ const c=ROOM.curt, r=ROOM.r; if(!c||!r||!rec||rec.key!==r.key) return false; const e=c.o*c.o*(3-2*c.o); if(c.top-e*(c.hD-.04)>2) return false;
  const q0=loc(r,a[0],a[1]), q1=loc(r,b[0],b[1]), d0=q0[0]*c.UX+q0[1]*c.UY-c.uc, d1=q1[0]*c.UX+q1[1]*c.UY-c.uc; if(!((d0<0&&d1>=0)||(d0>0&&d1<=0))) return false; const uu=q1[0]*Math.cos(c.ang)+q1[1]*Math.sin(c.ang); return uu>=c.s0-.3&&uu<=c.s1+.3; }
function hoopPose(){ const h=ROOM.hoops; if(!h) return;
  /* raising a hoop swings it up on its beam instead of lifting it straight (owner 2026-12-20): end hoops tip forward into the court, side hoops tip back toward their wall; the pole shortens as it goes */
  for(const q of h.list){ const e=q.o*q.o*(3-2*q.o), R=1-e, lift=R*h.up; q.H.position.y=lift; const tl=h.top-lift, by=4.12, len=Math.max(.05,tl-by); if(q.beam) q.beam.position.y=tl;
      const phi=(q.side?q.e:-q.e)*R*1.1, px=.1*q.e, cs=Math.cos(phi), sn=Math.sin(phi); if(q.S){ q.S.rotation.z=phi; q.S.position.set(px-(px*cs-tl*sn),tl-(px*sn+tl*cs),0); }
      if(q.cabs[0]){ q.cabs[0].scale.y=len; q.cabs[0].position.y=by+len/2; }
      for(let k=1;k<3;k++){ const c=q.cabs[k]; if(!c) continue; const sg=k===1?-1:1, dz=sg*.75, L=Math.hypot(dz,len); c.scale.y=L; c.position.y=by+len/2; c.position.z=sg*(.75+.75/2); c.rotation.x=Math.atan2(dz,len); }
    for(const l of q.lvs||[]){ l.position.y=1.2+(q.t>.5?.012:-.012); l.rotation.x=q.t>.5?-.35:.35; } }   /* each hoop's own lever: up = raise, down = lower */
  if(typeof hoopLabel==='function') hoopLabel(); }
/* every hoop has its own winch and switch (owner 2026-12-19); h.t / h.o stay as "any hoop" for js/enh/hoops.js: h.t = the highest target, h.o = the most lowered; setting h.t sends every hoop there */
function hoopTick(dt){ const h=ROOM.hoops; if(!h) return; if(h.t!==h.lt){ for(const q of h.list) q.t=h.t; h.lt=h.t; }
  let mv=false; for(const q of h.list){ if(q.o===q.t) continue; mv=true; const st=dt/16; q.o=q.t>q.o?Math.min(q.t,q.o+st):Math.max(q.t,q.o-st); }
  h.o=Math.max(...h.list.map(q=>q.o)); h.t=h.lt=Math.max(...h.list.map(q=>q.t));
  if(mv){ HOOPO[ROOM.r&&ROOM.r.key]=h.list.map(q=>q.o); hoopPose(); dirty=true; } }   // 16 s from up to down
function doorSwing(dt){ const r=ROOM.r; if(!r) return; const q=loc(r,S.lat,S.lng);
  greeterTick(dt,q);
  for(const L of ROOM.leaves){ const mx=(L.d.x0+L.d.x1)/2, my=(L.d.y0+L.d.y1)/2;
    if(L.sl){ if(window.SHOPS&&SHOPS.at(mx,my,1.5)) STORES.sense(L.d.dk); L.o=STORES.slideOf(L.d.dk); if(L.dA!=null) L.pv.rotation.y=L.angC+L.dA*(L.d.slide.sw>0?.95:.8)*L.o;   /* the way-out door opens straight, the way-in door only part of the way */ else L.pv.position.set(L.sl[0]+L.sl[2]*L.o,0,L.sl[1]+L.sl[3]*L.o); if(L.led) L.led.material.color.setHex(L.o>.001?0x1af24d:0xf21f1a); continue; }
    const near=Math.hypot(q[0]-mx,q[1]-my)<(L.auto?3.8:1.8)||!!(window.SHOPS&&SHOPS.at(mx,my,1.5));   // automatic doors sense you from further off, and open quicker
    L.o=Math.max(0,Math.min(1,L.o+(near?1:-1)*dt/(L.auto?.45:.7))); L.pv.rotation.y=L.angC+L.dA*.95*(L.o*L.o*(3-2*L.o)); } }
/* The camera between the chase view and your own eyes (owner 2026-12-04: "transitions when moving into buildings can sometimes be clunky ...
   can we make entrances and exits from buildings seamless"). It used to cut: one frame the camera hung behind and above you, the next it
   was at eye height inside the room. Now it glides: CAMX.u runs 0 (chase) to 1 (first person) over ~0.9 s going in, ~0.75 s coming out,
   and the camera is described by where its eye is (height, distance behind you, pitch, lens, how far the picture is pushed down) —
   every one of them blended — and the map and the car layer are aimed from that eye, exactly as the chase and first-person views are
   (so u = 0 and u = 1 are those views). The building and the room's shell switch when the camera reaches the doorway (hideSync). */
const CAMX={u:0,z:null,d:1e3,pit0:68,blended:false,inst:false};   // inst: an ice arena (the chase camera stays inside it): its building hides at once
const smooth=x=>x*x*(3-2*x);
const lerpN=(a,b,t)=>a+(b-a)*t;
function roomEye(){
  const HC=(ROOM.g&&ROOM.g.userData.ce&&ROOM.g.userData.ce.position.y)||3;
  const h=Math.max(1.72,Math.min(2.28,HC-.32)), look=1.12;
  const rec=IN.rec, face=S.hdg+(LOOK.yaw||0), hr=rad(face), sr=rad(face+90);
  const inside=(dist,side)=>{ if(!rec) return true; const lat=S.lat-Math.cos(hr)*dist/111320+Math.cos(sr)*side/111320, lng=S.lng-Math.sin(hr)*dist/(111320*cosLat())+Math.sin(sr)*side/(111320*cosLat()); return inRec(rec,lat,lng); };
  let d=4.4, side=0, found=!rec;
  if(rec){ for(const sd of [0,.85,-.85,1.4,-1.4]){ for(let dist=4.4;dist>=2.2;dist-=.25){ if(inside(dist,sd)){ d=dist; side=sd; found=true; break; } } if(found) break; }
    if(!found){ d=1.5; for(;d>1.05;d-=.15) if(inside(d,0)) break; } }
  return {h,d,side,look,pit:90-Math.atan2(h-look,Math.hypot(d,side))*180/Math.PI};
}
function roomCam(dt){
  if(FPV.on) fpOff(true);
  const E=roomEye(), W2=innerWidth, H=innerHeight, DEGR=Math.PI/180;
  const dB=((S.hdg+LOOK.yaw-S.camB+540)%360)-180; S.camB+=dB*(1-Math.exp(-dt*4));
  const pit=Math.min(85,E.pit), pr=pit*DEGR, fov=42, cl=Math.cos(S.lat*DEGR);
  const Dpx=.5*H/Math.tan(fov*DEGR/2), z=Math.min(24,Math.log2(78271.517*cl/(E.h/(Dpx*Math.cos(pr))))), mm=78271.517*cl/Math.pow(2,z);
  S.zoom=z; CAMX.d=E.d; CAMX.blended=true; CAMX.fromRoom=true;
  const b=S.camB*DEGR, F=Dpx*mm*Math.sin(pr), c=F-E.d, sd=E.side||0;
  try{ if(Math.abs(map.transform.fov-fov)>.01) map.transform.fov=fov; }catch(e){}
  map.jumpTo({center:[S.lng+(c*Math.sin(b)+sd*Math.cos(b))/(111320*cosLat()),S.lat+(c*Math.cos(b)-sd*Math.sin(b))/111320],bearing:S.camB,zoom:z,pitch:pit,padding:{top:0,bottom:0,left:0,right:0}});
  if(W2!==step.W||H!==step.H){ step.W=W2; step.H=H; renderer.setSize(W2,H,false); }
  camera.clearViewOffset(); camera.fov=fov; camera.aspect=W2/H; camera.near=Math.max(.4,.04/mm); camera.far=4000/mm;
  camera.position.set(sd/mm,E.h/mm,E.d/mm); camera.up.set(0,1,0); camera.lookAt(0,E.look/mm,0); camera.updateProjectionMatrix();
  step.cam=null; }
function blendCam(dt,tz){
  const W2=innerWidth, H=innerHeight, DEGR=Math.PI/180, e=smooth(CAMX.u);
  if(FPV.on) fpOff(true);
  CAMX.blended=true;
  if(CAMX.z==null) CAMX.z=S.zoom;
  CAMX.z+=(tz-CAMX.z)*Math.min(1,dt*2.5);                                         // the chase zoom keeps easing to where it is going
  const ice=!!(IN.rec&&W.medium==='ice'&&window.RINK&&RINK.chase&&RINK.chase(IN.rec));
  const RE=(IN.rec&&!ice&&(W.view==='chase'||CAMX.fromRoom))?roomEye():null;
  const cl=Math.cos(S.lat*DEGR), PITc=RE?RE.pit:CAMX.pit0, fovC=RE?42:36.87, fovF=FPV.fov, fov=lerpN(fovC,fovF,e);
  const mmC=78271.517*cl/Math.pow(2,CAMX.z), DpxC=.5*H/Math.tan(fovC*DEGR/2), prC=PITc*DEGR;
  const hC=RE?RE.h:DpxC*mmC*Math.cos(prC), dC=RE?RE.d:DpxC*mmC*Math.sin(prC);                      // the chase camera's eye: height and distance behind you (m)
  const h=lerpN(hC,eyeH(),e), d=lerpN(dC,0,e), pit=lerpN(PITc,Math.min(86,85),e), padTop=RE?0:lerpN(H*(ice?.22:.34),0,e), sd=RE?lerpN(RE.side||0,0,e):0;
  const Dpx=.5*H/Math.tan(fov*DEGR/2), pr=pit*DEGR, z=Math.min(24,Math.log2(78271.517*cl/(h/(Dpx*Math.cos(pr))))), mm=78271.517*cl/Math.pow(2,z), F=Dpx*mm*Math.sin(pr);
  S.zoom=z; CAMX.d=d;
  const dB=((S.hdg+LOOK.yaw-S.camB+540)%360)-180; S.camB+=dB*(1-Math.exp(-dt*(4+10*e)));
  const b=S.camB*DEGR, c=F-d;
  try{ if(Math.abs(map.transform.fov-fov)>.01) map.transform.fov=fov; }catch(err){}
  map.jumpTo({center:[S.lng+(c*Math.sin(b)+sd*Math.cos(b))/(111320*cosLat()),S.lat+(c*Math.cos(b)-sd*Math.sin(b))/111320],bearing:S.camB,zoom:z,pitch:pit,padding:{top:padTop,bottom:0,left:0,right:0}});
  if(W2!==step.W||H!==step.H){ step.W=W2; step.H=H; renderer.setSize(W2,H,false); }
  camera.fov=fov; camera.aspect=W2/H; camera.near=Math.max(.5,.05/mm); camera.far=4000/mm;
  if(padTop>.5) camera.setViewOffset(W2,H,0,-padTop/2,W2,H); else camera.clearViewOffset();
  camera.position.set(sd/mm,h/mm,d/mm); camera.up.set(0,1,0); camera.lookAt(0,RE?lerpN(RE.look,eyeH(),e)/mm:h/mm-Math.cos(pr)*100,d/mm-Math.sin(pr)*100); camera.updateProjectionMatrix();
  step.cam=null; }
const HID={key:null,rec:null};                                                    // the building whose map shape is hidden right now (see hideSync)
function hideSync(){
  let want;
  if(mode!=='walk'||CAMX.inst) want=IN.rec;                                       // in the car (a garage) or an ice arena: at once
  else if(IN.rec) want=(CAMX.u>=.85||W.view==='chase')?IN.rec:(HID.rec&&HID.rec.key===IN.key?HID.rec:null);   // going in: once the camera has reached the doorway; chase indoors keeps the building hidden
  else want=CAMX.u>.85?HID.rec:null;                                              // coming out: only after the camera has backed out through it
  const key=want?want.key:null; if(key===HID.key) return;
  HID.key=key; HID.rec=want; safe('inside hide',()=>tm('hide',()=>hideBuilding(want))); dirty=true; }
function fpCam(dt){
  if(!FPV.on){ FPV.on=true; if(!CAMX.blended) step.W=0; LOOK.pitch=PIT; PIT=0; }
  CAMX.d=0;
  const W2=innerWidth, H=innerHeight, fov=FPV.fov, DEGR=Math.PI/180;
  S.camB=((S.hdg+LOOK.yaw)%360+360)%360;
  const want=86+LOOK.pitch*.6, p=Math.max(30,Math.min(160,want)), mp=Math.min(p,85), tilt=Math.min(IN.rec?70:45,Math.max(0,p-85));
  const Dpx=.5*H/Math.tan(fov*DEGR/2), pr=mp*DEGR, eh=eyeH();
  const z=Math.min(24,Math.log2(78271.517*Math.cos(S.lat*DEGR)/(eh/(Dpx*Math.cos(pr))))), mm=78271.517*Math.cos(S.lat*DEGR)/Math.pow(2,z);
  /* looking up outdoors: the picture's middle moves down the screen (map and 3D things alike, so signs stay on their walls); only past the
     bottom edge does the map picture itself slide */
  const rise=Dpx*Math.tan(tilt*DEGR), off=IN.rec?0:Math.min(rise,H*.49);
  S.zoom=z; const b=S.camB*DEGR, camH=Dpx*mm*Math.cos(pr), F=Dpx*mm*Math.sin(pr);
  try{ if(Math.abs(map.transform.fov-fov)>.01) map.transform.fov=fov; }catch(e){}
  map.jumpTo({center:[S.lng+F*Math.sin(b)/(111320*cosLat()),S.lat+F*Math.cos(b)/111320],bearing:S.camB,zoom:z,pitch:mp,padding:{top:off*2,bottom:0,left:0,right:0}});
  // looking up past the map's 85 degree limit: the room's camera keeps tilting, the map picture slides down to match
  const drop=Math.round(rise-off); if(drop!==FPV.drop){ FPV.drop=drop; map.getCanvas().style.transform=drop?'translateY('+drop+'px)':''; }
  if(W2!==step.W||H!==step.H){ step.W=W2; step.H=H; renderer.setSize(W2,H,false); }
  if(IN.rec||rise<.5) camera.clearViewOffset(); else camera.setViewOffset(W2,H,0,-rise,W2,H); camera.fov=fov; camera.aspect=W2/H; camera.near=Math.max(.5,.05/mm); camera.far=4000/mm;
  camera.position.set(0,camH/mm,0); camera.up.set(0,1,0); camera.lookAt(0,camH/mm-Math.cos(pr)*100,-Math.sin(pr)*100);
  if(tilt&&IN.rec) camera.rotateX(tilt*DEGR); camera.updateProjectionMatrix();
  step.cam=null; }
function fpOff(keep){ FPV.on=false; FPV.drop=0; map.getCanvas().style.transform=''; try{ map.transform.fov=36.87; }catch(e){}
  camera.fov=36.87; camera.near=10; camera.far=50000; camera.updateProjectionMatrix(); LOOK.pitch=Math.min(LOOK.pitch,12); if(!keep) step.W=0; step.cam=null; dirty=true; }
const PERF={log:[]};                                               /* how long each part of going in or out took (ms), newest last: WALK.perf */
const tm=(name,f)=>{ const t=performance.now(); try{ return f(); } finally{ PERF.log.push([name,+(performance.now()-t).toFixed(1),Math.round(performance.now())]); if(PERF.log.length>60) PERF.log.shift(); } };
function setInside(r,lvl){
  LVL=lvl||0; LVLCD=!!lvl; IN.biz=!!(r&&safe('biz',()=>bizLook(r))); IN.rec=r; IN.key=r?r.key:null; if(r) PEEK.r=null;
  hideSync();                                                                                  // the map's own shape: now in a car, when the camera reaches the door on foot
  safe('inside draw',()=>tm('draw',()=>drawInterior(r)));
  if(window.TRAFFIC&&TRAFFIC.occRebuild) tm('occ',()=>TRAFFIC.occRebuild());                                    // and drop it from the car layer's building blockers
  step.cam=null; dirty=true; step.surf=null;
  if(r&&window.STORES&&STORES.own){ const st=STORES.own(r); if(st) safe('greeter',()=>STORES.greet(st)); }   // "Welcome to Meijer" / "Welcome to Walmart"
  if(mode==='walk') W.view=null;
  if(r&&!IN.told){ IN.told=true; toast(mode==='walk'?'Inside: walk out through a door to leave · C switches chase and first person':'In the garage: the roof is off in chase view so you can see the car (C: the view from the seat)',3800); }
}
/* ---------- a look in through an open door from outside (owner 2026-11-29: "update all doors/garage doors to show the interior
   when they open ... same for doors that open in person mode (walking) ... also noticed at meijer") ----------
   On foot at a door (within ~2.6 m, kept until you're ~4.5 m off), or anywhere near a house whose garage door is open (within
   ~45 m), that building's room is built while you're still outside; its door leaves swing open as you come up and the
   depth-only shell (buildRoom) shows the room only through the doorway. One building at a time; inside always wins. */
const PEEK={r:null,t:0};
function peekPick(recs){
  if(RES||IN.rec||mode==='glider') return null;
  let best=null, bd=1e9;
  if(mode==='walk'){ const nd=recs.length?nearDoor(recs,S.lat,S.lng):null;
    if(nd&&(nd.dist<(nd.r.store?6:2.6)||(PEEK.r&&nd.r.key===PEEK.r.key&&nd.dist<(nd.r.store?9:4.5)))) return nd.r; }
  if(window.GARAGE&&window.ROOFS&&ROOFS.doorsNear){ const lim=45;
    for(const r of ROOFS.doorsNear()){ if(!(r.garages||[]).some(g=>GARAGE.openness(g.gk)>.02)) continue;
      const q=loc(r,S.lat,S.lng); let d=Math.hypot(q[0],q[1]);
      if(r.wash) for(const g of r.garages) if(g.h) d=Math.min(d,Math.hypot(q[0]-(g.x0+g.x1)/2,q[1]-(g.y0+g.y1)/2)-15);   /* a long wash tunnel: measured to its doorways, so the equipment shows as you drive up */
      if(d<lim&&d<bd){ bd=d; best=r; } } }
  return best; }
function peekTick(recs){
  const t=performance.now(); if(t-PEEK.t<250) return; PEEK.t=t;
  const r=safe('peek',()=>peekPick(recs||recsNear(S.lat,S.lng)))||null;
  const stale=!!(r&&r.wash&&PEEK.r&&r!==PEEK.r);   /* a car wash's record was rebuilt (its lane or doorways moved): draw its room again */
  if((r?r.key:null)===(PEEK.r?PEEK.r.key:null)&&!stale) return;
  PEEK.r=r;
  if(stale&&!IN.rec) dropRoom();
  if(r){ safe('peek room',()=>tm('peek room',()=>buildRoom(r))); setTimeout(()=>{ if(PEEK.r===r) restPrep(r); },60); } else if(!IN.rec) dropRoom();   /* the neighbour list for the moment you cross, made while you walk up */
  if(window.TRAFFIC&&TRAFFIC.occRebuild) tm('peek occ',()=>TRAFFIC.occRebuild());       /* the shell stands in for that building's blocker */
  dirty=true; }
/* in the car (js/enh/garage.js calls this every frame): the room for an open garage, or the garage you're in */
function roomTick(dt){ peekTick(null); if(!ROOM.g) return false; safe('students tick',()=>stuTick(dt));
  const m=mpp(S.lat,S.zoom), b=rad(S.camB); placeRoom(m,b); doorSwing(dt); return true; }
// work out which building you're in (if any), from where you stand
/* in the car the building only opens up when the car is well inside it (a garage, a store's doorway): a footprint that is a metre or
   two off the real house, or a car parked on the apron, must not strip the walls (owner 2026-11-24). On foot any step through a door counts. */
const deepIn=(r,lat,lng,m)=>{ const q=loc(r,lat,lng); if(!inP(r.p,q[0],q[1])) return false; const p=r.p;
  for(let i=0;i<p.length;i++){ const a=p[i], b=p[(i+1)%p.length], dx=b[0]-a[0], dy=b[1]-a[1], L2=dx*dx+dy*dy||1, t=Math.max(0,Math.min(1,((q[0]-a[0])*dx+(q[1]-a[1])*dy)/L2));
    if(Math.hypot(a[0]+t*dx-q[0],a[1]+t*dy-q[1])<m) return false; } return true; };
const FADE=document.createElement('div'); FADE.style.cssText='position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;z-index:40;transition:opacity .22s'; document.body.appendChild(FADE);
function stairTick(){ if(!IN.rec||mode!=='walk'||!upOf(IN.rec)||!window.INTERIOR||!INTERIOR.stairDist) return;
  const d=INTERIOR.stairDist(S.lat,S.lng); if(d==null) return;
  if(d>2.3){ LVLCD=false; return; }
  if(d<.9&&!LVLCD&&!LVLBUSY){ LVLBUSY=true; FADE.style.opacity=1;
    setTimeout(()=>{ LVL=LVL?0:1; LVLCD=true; safe('level',()=>{ dropRoom(); buildRoom(IN.rec); const c=INTERIOR.cur(), P=c&&c.P, st=P&&P.stair; if(st){ const t=P.xy(st.ar?st.ar[0]:st.u,st.ar?st.ar[1]:st.v-1.4), r=P.rec; S.lng=r.cx+t[0]/r.kx; S.lat=r.cy+t[1]/r.ky; S.hdg=(Math.atan2(P.F[0],P.F[1])*180/Math.PI+(st.ar?0:180)+360)%360; LOOK.yaw=0; } }); step.cam=null; dirty=true; FADE.style.opacity=0; LVLBUSY=false; toast(LVL?'Upstairs':'Downstairs',1200); },240); } }
function updInside(recs){
  if(RES&&!resumeIn(recs)) return;
  let r=null; if(IN.rec&&inRec(IN.rec,S.lat,S.lng)) r=IN.rec; else for(const q of recs) if(inRec(q,S.lat,S.lng)&&(mode==='walk'||deepIn(q,S.lat,S.lng,2.4))){ r=q; break; }
  if((r?r.key:null)!==IN.key) setInside(r);
}

/* ---------- back where you were after a refresh (owner 2026-12-23: "return you to your last position regardless of in car or in person view") ----------
   spot() is what js/enh/savepos.js keeps while you're on foot; resume() puts you back. Indoors, the building and its businesses take a few seconds to load:
   until your own room is there (RES) you stand still in first person, and after 25 s you may walk whatever has loaded. */
/* BACK: until the map is ready you see yourself from behind (first person looks to the horizon: more map to wait for, and nothing to see yet) */
let RES=null, BACK=false, PIT=0;                               // PIT: how far up or down you looked, for when first person starts
function spot(){ if(mode!=='walk'||!PK.mode) return null; const at=window.BARLIFE&&BARLIFE.stand&&safe('stand',()=>BARLIFE.stand())||S, f={lng:at.lng,lat:at.lat,hdg:((S.hdg%360)+360)%360,yaw:Math.round(LOOK.yaw),pit:Math.round(LOOK.pitch)};
  if(RES) return Object.assign(f,RES.f,{hdg:f.hdg,yaw:f.yaw,pit:f.pit});
  if(W.view) f.view=W.view; if(IN.key){ f.in=IN.key; if(LVL) f.lvl=1; if(IN.biz) f.biz=1; } return f; }
function resumeIn(recs){ const f=RES.f, r=recs.find(q=>q.key===f.in&&inRec(q,S.lat,S.lng)), late=RES.t>25;
  if(!r||f.biz&&!late&&!safe('biz',()=>bizLook(r))){ if(late) RES=null; return late; }
  RES=null; IN.told=true; toast('Back inside',900); setInside(r,f.lvl); W.view=f.view||null; return true; }
function resume(f,park){ if(mode==='walk'||!f||!park) return false;
  Object.assign(PK,{mode:CARSPEC&&CARSPEC.tractor?'tractor':'car',lat:park.lat,lng:park.lng,hdg:park.hdg});
  S.lat=f.lat; S.lng=f.lng; S.hdg=S.camB=f.hdg; S.v=0; S.steer=0; S.roll=S.pitch=0;
  const view=f.view==='fp'||f.view==='chase'?f.view:null; Object.assign(W,{v:0,phase:0,amp:0,run:0,near:false,jumpY:0,jumpV:0,view});
  if(typeof f.in==='string') RES={f:{in:f.in,lvl:f.lvl?1:0,biz:f.biz?1:0,view},t:0};
  setMode('walk'); LOOK.yaw=Math.max(-140,Math.min(140,+f.yaw||0)); LOOK.pitch=Math.max(-80,Math.min(80,+f.pit||0)); S.camB=S.hdg+LOOK.yaw;
  BACK=true; PIT=LOOK.pitch; step.cam=null; step.mph=-1; dirty=true; return true; }

/* ---------- getting out and back in ---------- */
function getOut(){
  if(mode==='walk') return getIn();
  if(window.RIDE&&RIDE.on) return RIDE.out();                      /* out of a friend's car (js/enh/ride.js) */
  if(mode==='jet'){ toast('Get out of the jet first (✈️)'); return; }
  if(mode==='glider'){ toast(PK.mode?'Land first (tap 🪂), then walk back to your '+vehName():'Land first (tap 🪂)',2400); return; }
  if(mode==='boat'){ toast("You can't get out on the water. Head for the shore first",2600); return; }
  if(YD.POLICE&&YD.POLICE.state&&YD.POLICE.state.chase){ toast('🚓 Police are behind you: stop for the ticket or lose them first',2800); return; }
  if(Math.abs(S.v)>1.4){ toast('Stop first, then tap 🚶 to get out',2200); return; }
  if(window.AUTO&&AUTO.on) AUTO.takeover();
  Object.assign(PK,{mode,lat:S.lat,lng:S.lng,hdg:S.hdg});
  // step out of the driver's door (left); the other side, behind or in front if a building is in the way
  const EX=WX;                                                     // the parked car is drawn real size while you're on foot
  const h=rad(S.hdg), half=(mode==='tractor'?1.6:((CARSPEC&&CARSPEC.W)||2.35)/2)*EX, side=half+.55*EX, end=3.4*EX;
  const spots=[[-side,0],[side,0],[0,-end],[0,end]];
  let at=offsetPt(S.lat,S.lng,h,spots[0][0],spots[0][1]);
  const ir=IN.rec&&inRec(IN.rec,S.lat,S.lng)?IN.rec:null;
  if(ir){ at=[S.lat,S.lng];                                       // parked in a garage (js/enh/garage.js): step out beside the car, still inside
    for(const [r,f] of [[-1.5,0],[1.5,0],[-1.1,-1],[1.1,-1],[0,-3],[0,3]]){ const p=offsetPt(S.lat,S.lng,h,r,f); if(inRec(ir,p[0],p[1])){ at=p; break; } } }
  else for(const [r,f] of spots){ const p=offsetPt(S.lat,S.lng,h,r,f); if(!safe('walk spot',()=>inBuilding(p[0],p[1])||inWater(p[0],p[1]))){ at=p; break; } }
  S.lat=at[0]; S.lng=at[1]; S.v=0; S.steer=0; S.roll=S.pitch=0;
  Object.assign(W,{v:0,phase:0,amp:0,run:0,near:true,jumpY:0,jumpV:0,view:null});
  setMode('walk');
  step.cam=null; step.mph=-1; dirty=true;
  toast('On foot: steer to turn · WALK to walk, press higher to run · Space jumps · C switches the view · tap 🚗 by the '+vehName()+' to get back in',4500);
}
/* out of a friend's car, o: {lat, lng, hdg, spots: [[right, ahead]…], park: your own vehicle, still where you left it} */
const dryOpen=(la,ln)=>!safe('walk spot',()=>inBuilding(la,ln)||inWater(la,ln));
function alight(o){ const h=rad(o.hdg); let at=null; for(const [r,f] of o.spots){ const p=offsetPt(o.lat,o.lng,h,r,f); if(!at) at=p; if(dryOpen(p[0],p[1])){ at=p; break; } }
  Object.assign(PK,o.park); S.lat=at[0]; S.lng=at[1]; S.hdg=o.hdg; S.v=0; S.steer=0; S.roll=S.pitch=0; Object.assign(W,{v:0,phase:0,amp:0,run:0,near:false,jumpY:0,jumpV:0,view:null}); setMode('walk'); step.cam=null; step.mph=-1; dirty=true; }
/* your own vehicle, far away after a ride, to where you stand */
function bring(){ if(mode!=='walk'||!PK.mode||IN.rec) return false; const h=rad(S.hdg); for(const [r,f] of [[3.2,0],[-3.2,0],[0,6],[0,-6],[5,5],[-5,5],[7,0],[-7,0]]){ const p=offsetPt(S.lat,S.lng,h,r,f), a=offsetPt(p[0],p[1],h,0,2.6), b=offsetPt(p[0],p[1],h,0,-2.6);
    if(![p,a,b].every(q=>dryOpen(q[0],q[1]))) continue; Object.assign(PK,{lat:p[0],lng:p[1],hdg:S.hdg}); dirty=true; toast('Your '+vehName()+' is here',1800); return true; } toast('No room for it here: go to an open spot',2400); return false; }
function getIn(){
  if(window.RIDE&&RIDE.take&&RIDE.take(carInfo().d)) return;
  if(IN.rec&&!inRec(IN.rec,PK.lat,PK.lng)){ toast('Walk out through a door first, then back to your '+vehName(),2600); return; }
  const c=carInfo();
  if(c.d>reach()){ if(window.RIDE&&RIDE.far) RIDE.far(c.d); toast('Your '+vehName()+' is '+c.dist+' '+c.where+'. Walk back to it to get in',2800); return; }
  S.lat=PK.lat; S.lng=PK.lng; S.hdg=PK.hdg; S.v=0; S.steer=0; S.roll=S.pitch=0; W.jumpY=0; W.jumpV=0;
  const m=PK.mode||'car'; PK.mode=null;
  car.position.set(0,0,0);
  setMode(m);
  step.cam=null; step.mph=-1; step.detOnce=false; dirty=true;
  toast('Back in the '+(m==='tractor'?'tractor':(CARSPEC&&CARSPEC.name)||'car'),1600);
}
if(btn) btn.addEventListener('click',e=>{ e.stopPropagation(); safe('walk',getOut); });
window.WALK={toggle:()=>safe('walk',getOut)};   /* the F key: js/enh/controls.js */

// mode changes (here, the glider, anything else): show/hide the person, relabel the pedals and the button
const prevMode=window.onModeChange;
window.onModeChange=(m,was)=>{ if(prevMode) prevMode(m,was);
  person.visible=(m==='walk'); setPedals(m==='walk'||m==='glider'&&!!PK.mode);
  if(m!=='walk'&&m!=='glider') PK.mode=null;                       // back in a vehicle
  if(m!=='walk'){ CAMX.u=0; CAMX.d=1e3; CAMX.z=null; CAMX.blended=false; }
  if(m!=='walk'&&FPV.on) fpOff();
  if(IN.rec&&(m==='walk'||was==='walk')) safe('inside draw',()=>drawInterior(IN.rec));   /* car <-> foot in a garage: cut-away <-> the room */
  if(m!=='walk'){ if(IN.rec&&(m==='glider'||!inRec(IN.rec,S.lat,S.lng))) setInside(null);   /* got back in the car in the garage: stay inside */ if(IN.open!=null&&window.ROOFS){ IN.open=null; ROOFS.openDoor(null); } IN.ip=68; }
  if(m==='walk'){ car.visible=true; W.v=0; W.vx=W.vy=0; S.zoom=Math.max(S.zoom,19.3); }
  if(m!=='walk'&&W.medium){ W.medium=null; swimFx.g.visible=false; pose(); }
  updateBtn();
};

/* ---------- every frame on foot (called from js/game.js step()) ---------- */
/* ---------- water and ice (owner 2026-11-24) ----------
   In water you swim (slow crawl, the person lies on the water); when the air is at or below freezing (js/enh/ice.js) the
   water is ice and you skate on it in hockey skates: the same gas and brake, but you glide (sideways grip is good, forward
   friction is low), speed builds up to about 20 mph and the brake is a hockey stop. Rinks inside arenas (js/enh/rink.js)
   are ice too: RINK.onIce(rec,lat,lng) says so. */
function mediumNow(){
  if(IN.rec) return window.RINK&&RINK.arena(IN.rec)&&RINK.onIce(IN.rec,S.lat,S.lng)?'ice':null;            // inside the boards of an arena's rink
  if(!landCache.at) safe('land',rebuildLandCache);
  return safe('medium',()=>inWater(S.lat,S.lng))?(window.ICE&&ICE.frozen?'ice':'swim'):null; }
function setMedium(m){
  if(m===W.medium) return; const was=W.medium; W.medium=m;
  if(m==='swim'){ swimFx.g.visible=true; W.jumpY=0; W.jumpV=0; toast('🏊 Swimming: you can cross the water, slowly',2600); }
  else swimFx.g.visible=false;
  if(m==='ice'){ W.vx=Math.sin(rad(S.hdg))*W.v; W.vy=Math.cos(rad(S.hdg))*W.v; toast(IN.rec?'⛸️ On the ice: hockey skates on':'⛸️ Frozen water: hockey skates on (gas pushes off, brake stops)',3000); }
  else if(was==='ice'){ W.v=Math.min(Math.abs(W.v),RUNV)*Math.sign(W.v); W.vx=W.vy=0; toast('Skates off',1200); }
  else if(was==='swim') toast('Out of the water',1200);
  pose(); }
function walkStep(dt,st,gas,now,fin=true,tot=dt){                 // called in slices of a slow frame (game.js step): only the last one draws
  { const q=!RES&&window.STICK&&STICK.walk?safe('stick',()=>STICK.walk(dt,FPV.on)):null; if(q){ S.hdg=(S.hdg+q.turn+360)%360; if(STICK.on){ st=0; gas=q.gas; } } }   /* touch thumbstick: you go where you push (js/enh/stick.js) */
  if(window.PLAY&&PLAY.locked()){ st=0; gas=0; W.v=0; }             /* at the dart line: your feet stay put and the keys aim */
  if(BACK&&styleReady){ BACK=false; if(wantFirst()) CAMX.u=1; else PIT=0; if(RES) toast('Taking you back inside…',9000); }
  if(RES){ gas=0; W.v=0; if(styleReady) RES.t+=dt; }                /* back after a refresh: your room is still loading */
  if(every('wmed',.1)) setMedium(RES?null:mediumNow());
  const swim=W.medium==='swim', skate=W.medium==='ice';
  if(skate){ if(IN.rec&&window.RINK&&RINK.steer){ const q=safe('aim',()=>RINK.steer(st,gas,dt)); if(q){ st=q[0]; gas=q[1]; } } W.edge+=(st-W.edge)*(1-Math.exp(-dt*9)); }      /* on a rink, SHOOT borrows the steering to aim */
  // speed: any press walks, the upper part of the pedal jogs and runs; brake steps backwards
  let tv=0;
  if(gas>.05) tv=gas<=.55?WALKV:WALKV+(Math.min(gas,.85)-.55)/.3*(RUNV-WALKV);
  else if(gas<-.05) tv=-BACKV;
  if(swim) tv=tv>0?1+(tv-WALKV)/(RUNV-WALKV)*1.4:tv<0?-.5:0;       // front crawl: about 2 mph, 5 mph flat out
  W.v+=(tv-W.v)*Math.min(1,dt*(Math.abs(tv)<Math.abs(W.v)?7:3.5));
  if(!tv&&Math.abs(W.v)<.03) W.v=0;
  // turning: on the spot or on the move (a bit wider when running)
  let sp=Math.abs(W.v);
  S.hdg=(S.hdg+(skate?HOCKEY.turnRate(W.edge,sp):st*(sp>3?110:160))*dt+360)%360;
  let h=rad(S.hdg);
  let dm=W.v*dt*worldK();                                     // indoors at real walking speed (rooms are small)
  if(skate){                                                       // a velocity vector: gliding, blades grip sideways, brake = hockey stop
    const was=W.stop; W.v=HOCKEY.glide(W,Math.sin(h),Math.cos(h),gas,W.edge,dt); W.stop=was+(W.stop-was)*(1-Math.exp(-dt*10)); sp=Math.hypot(W.vx,W.vy);      /* carving, crossovers, hockey stops: js/enh/hockey.js */
    h=sp>.05?Math.atan2(W.vx,W.vy):h; dm=sp*dt*worldK();
    if(sp<.04){ W.vx=W.vy=0; dm=0; } }
  else W.push=0;
  /* sidestep (a joystick's twist, js/enh/joystick.js): added to the walking, so you can go diagonally; not while you sit, play or stand waiting */
  const jo=window.JOY&&JOY.out, sway=jo&&jo.used&&!skate&&!RES&&!W.sit&&!W.seat&&!W.sport&&!(window.PLAY&&PLAY.locked())?jo.side*(swim?.5:WALKV):0;
  W.sl+=(sway-W.sl)*Math.min(1,dt*6); if(!sway&&Math.abs(W.sl)<.03) W.sl=0; if(skate) W.sl=0;
  if(W.sl){ h+=Math.atan2(W.sl,W.v); dm=Math.hypot(W.v,W.sl)*dt*worldK(); }
  // move; buildings stop you (unless you're already inside one, e.g. got out in a building); water doesn't any more: you swim or skate
  const recs=safe('doors',()=>recsNear(S.lat,S.lng))||[];
  safe('inside',()=>updInside(recs)); peekTick(recs); safe('stairs',stairTick);
  if(dm){
    let n=offsetPt(S.lat,S.lng,h,0,dm); if(skate&&IN.rec&&window.RINK&&RINK.guide){ const q=safe('boards glide',()=>RINK.guide(IN.rec,n,W)); if(q&&q!==n){ n=q; sp=Math.hypot(W.vx,W.vy); h=sp>.05?Math.atan2(W.vx,W.vy):h; } }      /* along the boards you keep gliding */
    const probe=offsetPt(n[0],n[1],h,0,Math.sign(dm)*.3);
    if(!landCache.at||every('landcache',3)||meters(landCache.at[1],landCache.at[0],S.lat,S.lng)>400) safe('land',rebuildLandCache);
    let thru=null; if(!LVL) for(const r of recs){ if(doorCross(r,[S.lat,S.lng],probe)){ thru=r; break; } }   // through a doorway: in or out
    const wall=!thru&&IN.rec&&!inRec(IN.rec,probe[0],probe[1]);                                     // inside: its walls keep you in
    const boards=!thru&&!wall&&IN.rec&&window.RINK&&RINK.arena(IN.rec)&&safe('boards',()=>RINK.blocks(IN.rec,[S.lat,S.lng],probe));      // the boards of a rink: use the gate
    const furn=!thru&&!wall&&!boards&&IN.rec&&window.INTERIOR&&INTERIOR.blocks&&safe('furn',()=>INTERIOR.blocks(IN.rec,[S.lat,S.lng],probe));   // counters, tables, kitchen walls (js/enh/interiors.js)
    const fence=!thru&&!wall&&!boards&&!furn&&!IN.rec&&!!(window.WATERPARKS&&safe('fence',()=>WATERPARKS.cross(S.lat,S.lng,probe[0],probe[1])));   /* water-park fences (js/enh/waterparks.js): use a gate */
    const gymw=!thru&&!wall&&!!(IN.rec&&window.SCHOOLS_IN&&safe('gym wall',()=>SCHOOLS_IN.blocks(IN.rec,[S.lat,S.lng],probe)));
    const cart=!thru&&!wall&&!!IN.rec&&window.PLAY&&safe('cart',()=>PLAY.blocks(IN.rec,[S.lat,S.lng],probe));
    const curt=!thru&&!wall&&!!(IN.rec&&ROOM.curt&&safe('curtain',()=>curtBlocks(IN.rec,[S.lat,S.lng],probe)));
    const vst=!thru&&!wall&&!!(IN.rec&&IN.rec.vparts&&safe('vestibule',()=>vestBlocks(IN.rec,[S.lat,S.lng],probe)));
    const ble=!thru&&!wall&&!!(IN.rec&&ROOM.ble&&safe('bleachers',()=>bleBlocks(IN.rec,[S.lat,S.lng],probe)));
    const block=!thru&&(wall||gymw||boards||furn||fence||cart||curt||vst||ble||safe('walk block',()=>(inBuilding(probe[0],probe[1])&&!inBuilding(S.lat,S.lng))));
    if(block){
      // walking at a wall right by a door: slide along it into the doorway
      const nd=LVL||fence?null:(wall||!inAny(landCache.water,probe[1],probe[0])?nearDoor(recs,S.lat,S.lng):null);
      /* lined up with a doorway and walking into it (owner 2026-12-03, Traughber's gym: its door frames stand on the real
         wall, ~0.6 m in front of the doorway the room uses, so you hit the brick before reaching the door and only got in
         when one step happened to jump the gap): the wall round a doorway doesn't stop you on the way in */
      const into=nd&&!wall&&!furn&&!boards&&nd.off>-.05&&nd.off<1.6&&Math.abs(nd.al)<nd.half-.05&&(Math.sin(h)*nd.d.nx+Math.cos(h)*nd.d.ny)*Math.sign(dm)<-.5;
      if(into){ S.lat=n[0]; S.lng=n[1]; safe('inside',()=>updInside(recs)); }
      else if(nd&&Math.abs(nd.off)<1.3&&Math.abs(nd.al)<nd.half+1.4&&Math.abs(nd.al)>.05){
        const sl=-Math.sign(nd.al)*Math.min(Math.abs(nd.al),1.2*dt*SPEEDUP), ex=nd.ux*sl/nd.r.kx, ey=nd.uy*sl/nd.r.ky;
        S.lng+=ex; S.lat+=ey; W.v*=.9;
      } else {
        W.v=0; W.sl=0; W.vx=W.vy=0; if(now-W.blockT>4000){ W.blockT=now; toast(cart?(typeof cart==='string'?cart:'The ball cart: walk round it'):gymw?'The gym wall: go through its double doors':fence?'A fence: walk round to a gate':boards?'The boards: skate through the gate':furn?'In the way: walk round it':wall?'A wall: walk out through a door':inAny(landCache.water,probe[1],probe[0])?"Water ahead: you can't swim here":'A building is in the way: walk in through a door',1600); } }
    }
    else { S.lat=n[0]; S.lng=n[1]; safe('inside',()=>updInside(recs)); }
  }
  if(IN.rec&&window.RINK&&RINK.arena(IN.rec)) safe('rink',()=>{ const q=loc(IN.rec,S.lat,S.lng), ice=W.medium==='ice', hh=rad(S.hdg);
    RINK.step(IN.rec,dt,{x:q[0],y:q[1],vx:ice?W.vx:Math.sin(hh)*W.v,vy:ice?W.vy:Math.cos(hh)*W.v,h:hh}); });
  // the door you're at shows open: once its room is there and its own leaf swings, so there is never a black hole in between
  if(window.ROOFS&&ROOFS.openDoor){ const nd=recs.length?nearDoor(recs,S.lat,S.lng):null, dk=nd&&ROOM.leaves.some(L=>L.d.dk===nd.d.dk&&!L.sl&&L.o>.02)?nd.d.dk:null;
    if(dk!==IN.open){ IN.open=dk; ROOFS.openDoor(dk); } }
  S.v=W.v; S.dist+=W.v*dt;
  // walk cycle
  const lv=W.sl?(W.v<-.05?-1:1)*Math.hypot(W.v,W.sl):W.v;            /* what the legs do: sideways steps count too */
  const moving=Math.abs(lv)>.05, run=Math.max(0,Math.min(1,(Math.abs(W.v)-1.8)/2.6));
  W.run+=(run-W.run)*Math.min(1,dt*5);
  W.amp+=((moving?.4+.42*W.run:0)-W.amp)*Math.min(1,dt*8);
  if(swim){ W.phase+=dt*(2.2+1.3*Math.abs(W.v)); const t=now/1000;                             // arms keep turning slowly even when treading water
    swimFx.rings.forEach((m,i)=>{ const k=((t*.45+i*.5)%1); m.scale.set(.55+k*.75,1,(.55+k*.75)*1.7); m.material.opacity=.55*(1-k)*(Math.abs(W.v)>.1?1:.5); }); }
  else if(skate){ W.sk+=((W.push||(W.v<-.3&&W.held>0)?1:0)-W.sk)*(1-Math.exp(-dt*4)); if(W.sk<.01) W.sk=0; W.phase+=dt*(4.4+.35*Math.abs(W.v))*(W.sk?1:0); W.swing=Math.max(0,W.swing-dt); }
  else {
    /* the steps (js/enh/gait.js). gv = the speed the legs show: the ground's own speed at 1x, so a planted foot stays put; at the quick outdoor pace no
       legs could keep up, so they only step a little brisker. It lags a stop, which gives the last short step in. */
    const want=lv*(worldK()>1?1.15:1), slow=Math.abs(want)<Math.abs(W.gv); W.gv=slow?W.gv+(want-W.gv)*Math.min(1,dt*6):want;
    if(Math.abs(W.gv)<.02&&!want) W.gv=0;
    const spin=!W.gv&&Math.abs(st)>.15?1:0; W.step+=(spin-W.step)*Math.min(1,dt*9); if(!spin&&W.step<.01) W.step=0;      /* turning on the spot: small steps round */
    W.bank+=(st*.10*W.run-W.bank)*Math.min(1,dt*6); if(Math.abs(W.bank)<.002&&!st) W.bank=0;                                 /* leaning into a turn at a run */
    if(W.gv||W.step) W.phase+=dt*2*Math.PI*Math.max(W.step*.95,W.gv?GAIT.cadence(Math.abs(W.gv)):0)*(W.gv<0?-1:1);
    else W.phase=Math.PI*.62; }
  if(W.jumpV||W.jumpY){ W.jumpV-=18*dt; W.jumpY+=W.jumpV*dt; if(W.jumpY<=0){ W.jumpY=0; W.jumpV=0; } }
  W.air=W.jumpY;
  if(!fin) return;
  dt=tot;
  /* one more pose after the last moving one, so he always ends up standing properly however slow the frames are */
  const anim=!!(W.gv||W.step||W.bank)||!!W.medium||W.jumpY>0; if(anim||W.posed||W.sit) pose(); W.posed=anim;

  // HUD + background jobs (same as driving)
  if(every('place',1)) updatePlace(); if(every('house',.25)) updateHouseFilter(false);
  if(every('compass',POWER?.12:.05)) updateCompass(); if(every('roadx',.25)) updateRoadX();
  if(every('towers',5) && !towerBusy && towerAt && (meters(towerAt[1],towerAt[0],S.lat,S.lng)>15000||towerRetry&&Date.now()>towerRetry)) { towerRetry=0; loadTowers(); }
  if(every('decor',.5) && styleReady && (!decorAt || meters(decorAt[1],decorAt[0],S.lat,S.lng)>250)) buildDecor();
  if(every('walkhud',.3)){
    if(styleReady){ const p=map.project([S.lng,S.lat]), f=QGEO()?geoRoads(S.lng,S.lat,4):hitRoad(p.x,p.y,8);

      roadEl.textContent=IN.rec?'Indoors':'On foot'; roadEl.className=''; /* the street shows next to it: game.js updateRoadX */ }
    const st2=swim?(Math.abs(W.v)<.1?'Treading water':'Swimming'):skate?(Math.abs(W.v)<.3?'On the ice':W.push>0?'Skating':'Gliding'):Math.abs(W.v)<.05?W.sit&&W.sit.sit>.5?'Sitting':'Standing':W.v<0?'Stepping back':W.run>.6?'Running':W.run>.15?'Jogging':'Walking';
    if(st2!==step.surf){ step.surf=st2; surfEl.textContent=st2; surfEl.style.color=''; }
    const c=carInfo(); W.near=c.d<=reach()&&(!IN.rec||inRec(IN.rec,PK.lat,PK.lng));
    nearEl.textContent=W.near?'Tap 🚗 to get back in':IN.rec?'Inside · walk out through a door to leave':W.near?'Tap 🚗 to get back in':(PK.mode==='tractor'?'🚜':'🚗')+' Your '+vehName()+': '+c.dist+' '+c.where;
    step.near=null; updateBtn();
  }

  const chaseIn=!!(IN.rec&&W.medium==='ice'&&window.RINK&&RINK.chase(IN.rec));      // first person in the building; the chase camera only once you're on the ice
  const indoorChase=!!(IN.rec&&W.view==='chase'&&!chaseIn);
  if(indoorChase) CAMX.fromRoom=true; else if(!IN.rec||CAMX.u>=1) CAMX.fromRoom=false;
  if(ROOM.g&&ROOM.g.userData.ce) ROOM.g.userData.ce.visible=!chaseIn;   /* ice chase looks in from above; indoor chase stays under the ceiling */
  let camMoved=true;
  const wantFP=wantFirst(), tzc=chaseZ(chaseIn);
  CAMX.inst=chaseIn&&!!IN.rec;
  if(CAMX.u===0&&wantFP) CAMX.pit0=(IN.rec&&CAMX.fromRoom)?roomEye().pit:chasePitch(chaseIn);                                  // the chase pitch it glides from
  CAMX.u=Math.max(0,Math.min(1,CAMX.hold!=null?CAMX.hold:CAMX.u+(wantFP?dt/.9:-dt/.75)));   /* CAMX.hold: a test can freeze the glide at any point */
  hideSync();
  if(wantFP&&CAMX.u>=1) fpCam(dt);                                  /* inside: through your own eyes (see fpCam); in an ice arena the chase camera stays (the rink) */
  else if(CAMX.u>0) blendCam(dt,tzc);                               // going in or coming out: the camera glides
  else if(indoorChase) roomCam(dt);
  else {
  CAMX.d=1e3; CAMX.z=null; if(CAMX.blended){ CAMX.blended=false; step.pit=null; }          // the glide is over: the chase code aims the cameras afresh
  if(FPV.on) fpOff();
  // camera: closer than driving, follows where you face
  const dB=((S.hdg+LOOK.yaw-S.camB+540)%360)-180; S.camB+=dB*(1-Math.exp(-dt*4));
  const gv=window.GOLF&&GOLF.view, tz=gv?gv.z:tzc;   /* over a golf ball (js/enh/golfplay.js) its own view */ S.zoom+=(tz-S.zoom)*Math.min(1,dt*2.5);
  const Wd=innerWidth,H=innerHeight,padTop=H*(gv?gv.pad:chaseIn?.22:.34+.62*Math.max(0,Math.min(1,(LOOK.pitch-10)/32))), cm0=step.cam||{}, PIT=gv?viewPitch(68):chasePitch(chaseIn);                       /* on a rink you look down more, to see your stick and the puck */
  camMoved=dirty||Wd!==cm0.W||H!==cm0.H||PIT!==cm0.p||Math.abs(S.lng-cm0.lng)>1e-8||Math.abs(S.lat-cm0.lat)>1e-8||Math.abs(S.camB-cm0.b)>.005||Math.abs(S.zoom-cm0.z)>.0003;
  if(camMoved){ step.cam={lng:S.lng,lat:S.lat,b:S.camB,z:S.zoom,W:Wd,H,p:PIT};
    map.jumpTo({center:[S.lng,S.lat],bearing:S.camB,zoom:S.zoom,pitch:PIT,padding:{top:padTop,bottom:0,left:0,right:0}}); }
  if(Wd!==step.W||H!==step.H||PIT!==step.pit||padTop!==step.pad){ step.W=Wd; step.H=H; step.pit=PIT; step.pad=padTop;   /* pad: looking up in chase view, you sink and the signs and sky come into view */
    renderer.setSize(Wd,H,false); camera.aspect=Wd/H; camera.setViewOffset(Wd,H,0,-padTop/2,Wd,H);
    aimCam3D(H,PIT); placeGlider(); }
  }

  // car layer: you at the centre, the parked vehicle where you left it (same projection as the traffic)
  const m=mpp(S.lat,S.zoom), sc=WX/m, b=rad(S.camB), sb=Math.sin(b), cb=Math.cos(b);
  person.scale.setScalar(sc); person.rotation.y=-rad(S.hdg-S.camB); person.position.y=(W.jumpY||0)*sc; shade.position.y=.02-(W.jumpY||0); person.visible=CAMX.d>.5&&!(window.GOLF&&GOLF.hidden);   /* first person indoors: you're the camera (not in an ice arena); on the glide you're seen until the camera is in your head */
  if(ROOM.g){ placeRoom(m,b); doorSwing(dt); hoopTick(dt); curtTick(dt); bleTick(dt); safe('students tick',()=>stuTick(dt)); if(ROOM.stu&&ROOM.stu.moving&&ROOM.stu.on) dirty=true; }
  /* baskets and darts (js/enh/playkit.js): in first person, after the camera is aimed; `me` is your eyes in the room */
  let playing=false;
  if(window.PLAY){ const rec=IN.rec&&ROOM.g&&ROOM.r&&ROOM.r.key===IN.rec.key&&!chaseIn&&(FPV.on||indoorChase||CAMX.fromRoom)?IN.rec:null;
    let me=null; if(rec){ const q=loc(rec,S.lat,S.lng); me={x:q[0],y:q[1],eye:eyeH(),hdg:rad(S.camB),pitch:FPV.on?rad(Math.max(30,Math.min(160,86+LOOK.pitch*.6))-90):0, chase:!FPV.on, phase:W.phase, amp:W.amp, v:W.gv}; if(ROOM.g.updateWorldMatrix) ROOM.g.updateWorldMatrix(true,true); }
    playing=!!safe('play',()=>PLAY.step(dt,rec,me)); if(PLAY.bodyShown&&PLAY.bodyShown()) person.visible=false; }
  W.sport=playing||!!(window.GOLF&&GOLF.state&&GOLF.state())||!!(window.BOWLING&&BOWLING.playing&&BOWLING.playing())||!!(window.RINK&&RINK.playing&&RINK.playing());
  switchNear();
  const dx=(PK.lng-S.lng)*111320*cosLat(), dy=(PK.lat-S.lat)*111320, f=dx*sb+dy*cb, r=dx*cb-dy*sb;
  /* inside a building the parked car isn't (its front is a flat photo drawn over the scene, so it showed on the walls between you and it); on the glide in/out it stays */
  car.visible=!(IN.rec&&!CAMX.inst&&CAMX.u>=.88&&(LVL||!inRec(IN.rec,PK.lat,PK.lng))); car.position.set(r/m,0,-f/m); car.scale.setScalar(sc); car.rotation.y=-(rad(PK.hdg)-b);
  body.rotation.set(0,0,0); tractorG.rotation.set(0,0,0); debris.scale.setScalar(sc);
  tails.forEach(t=>t.material=tailOff);
  placePhoto(false);
  setOrder(car.position.z>0&&Math.hypot(r,f)<12?9:12);       // the car photo covers you only when it's nearer the camera
  const traffic=(window.TRAFFIC?TRAFFIC.frame(dt):false)|runFrameHooks(dt);
  const live=updateFx(dt,0,0);
  if(camMoved||anim||W.lastAnim||live>0||shake>0||traffic||playing) renderer.render(scene,camera);
  W.lastAnim=anim; dirty=false;
  const mph=Math.round(Math.abs(W.v)*2.237); if(mph!==step.mph){ step.mph=mph; mphEl.textContent=mph; }
}
function wantFirst(){
  if(!styleReady) return false;
  if(RES) return RES.f.view!=='chase';
  const chaseIn=!!(IN.rec&&W.medium==='ice'&&window.RINK&&RINK.chase&&RINK.chase(IN.rec));
  if(chaseIn&&W.view!=='fp') return false;
  if(W.view==='fp') return true;
  if(W.view==='chase') return false;
  if(IN.rec&&!chaseIn) return true;
  return !IN.rec&&!!(window.INDOORCAM&&INDOORCAM.walkFP);
}
function setView(v){
  if(typeof mode!=='undefined'&&mode!=='walk') return false;
  W.view=v==='fp'?'fp':'chase'; dirty=true;
  if(window.COCKPIT&&COCKPIT.showPick) COCKPIT.showPick();
  toast(W.view==='fp'?'First person':'Chase view',1400); return true;
}
function view(){
  if(typeof mode!=='undefined'&&mode!=='walk') return false;
  return setView(wantFirst()?'chase':'fp');
}
function jump(){
  if(typeof mode!=='undefined'&&mode!=='walk') return false;
  if(W.medium||W.jumpY>0||W.jumpV>0) return false;
  if(window.GOLF&&GOLF.state&&GOLF.state()) return false;
  if(window.BOWLING&&BOWLING.playing&&BOWLING.playing()) return false;
  if(window.PLAY&&PLAY.locked&&PLAY.locked()) return false;
  if(window.PLAY&&PLAY.busy&&PLAY.busy()) return false;      /* a ball in your hands: Space / A only shoots */
  W.jumpV=4.3; W.jumpY=.001; return true;
}
window.WALK={spot:()=>safe('spot',spot), resume:(f,p)=>safe('resume',()=>resume(f,p)), waiting:()=>!!RES, stop:()=>{ W.v=0; W.vx=W.vy=0; W.push=0; },   /* stand still (portals.js: back from another game) */
  inStore:()=>!!(ROOM.sw&&ROOM.sw.length),storeLights:(k,on)=>flipLights(k,on),step:(dt,st,gas,now,fin,tot)=>{ try{ walkStep(dt,st,gas,now,fin,tot); }catch(e){ console.warn('walk',e); renderer.render(scene,camera); } },
  parked:()=>PK.mode, getOut:()=>safe('walk',getOut), alight:o=>safe('alight',()=>alight(o)), bring:()=>safe('bring',bring), toggle:()=>safe('walk',getOut), jump:()=>safe('jump',jump), pace:v=>{ if(v){ PACE=v==='real'?'real':'quick'; try{ localStorage.setItem('ydPace',PACE); }catch(e){} } return PACE; }, view:()=>safe('view',view), setView:v=>safe('view',()=>setView(v)), firstPerson:()=>wantFirst(), state:W, person, parkedAt:PK,   /* toggle: the F key (js/enh/controls.js) */
  insideId:()=>IN.rec?IN.rec.id:null, inside:IN, peek:PEEK, roomTick:dt=>safe('room',()=>roomTick(dt)),
  perf:PERF, camx:CAMX, fpv:FPV, nearOn, nearOff, dims:()=>ROOM.dimM, eyeHeight:()=>eyeH(),
  gym:()=>{ const r=IN.rec; if(!(r&&r.gym&&ROOM.spk&&ROOM.r&&ROOM.r.key===r.key&&inRec(r,S.lat,S.lng))) return null; const q=loc(r,S.lat,S.lng); return {key:r.key,spk:ROOM.spk,x:q[0],y:q[1],hdg:(typeof S.camB==='number'?S.camB:S.hdg)}; },   /* the gym you stand in and where its speakers hang (js/enh/gymaudio.js) */
  hall:()=>{ const r=IN.rec; if(!(r&&!r.gym&&ROOM.hall&&ROOM.r&&ROOM.r.key===r.key&&inRec(r,S.lat,S.lng))) return null; const q=loc(r,S.lat,S.lng); return {key:r.key,spk:ROOM.hall,x:q[0],y:q[1],hdg:(typeof S.camB==='number'?S.camB:S.hdg)}; },   /* the school room you stand in and where its ceiling speakers are (js/enh/schoolbell.js) */
  greeter:()=>{ const G=ROOM.gr; if(!G||!G.who) return null; const J=G.who.userData||{}; return {gender:J.gender||((J.spec&&J.spec.model)==='female'?'female':'male')}; },
  refreshRoom:()=>safe('room refresh',()=>{ const r=ROOM.r; if(r){ dropRoom(); buildRoom(r); } }),
  setInside:r=>safe('inside',()=>{ if((r?r.key:null)!==IN.key) setInside(r); }), deepIn,redrawInside:()=>{ if(IN.rec) safe('inside draw',()=>{ if(ROOM.g) garUpdate(); else drawInterior(IN.rec); }); }, inRec};
updateBtn();
})();
