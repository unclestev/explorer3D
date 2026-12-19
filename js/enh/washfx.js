/* Car wash extras (owner 2026-12-18: "lets make those updates"): road dirt on your car, the self-serve bay's pressure wand,
   foam and water on the screen in a tunnel, and spinning brushes. Cosmetic only: no score, nothing to fail.
   Dirt builds as you drive (about 25 miles to filthy, faster in rain or snow), saved as ydDirt. In a self-serve bay, park,
   get out, and hold SHOOT (Space / A / the button) with the wand on the car: soap foams it, rinse takes foam and dirt off.
   K / Enter / the button switches between them. Off with the car washes: localStorage ydCarwash=0. */
(()=>{
'use strict';
const {safe,onTick}=YD;
let off=false; try{ off=localStorage.getItem('ydCarwash')==='0'; }catch(e){}
const N=2200, RAD=Math.PI/180, MLAT=111320;
let level=.35; try{ const v=parseFloat(localStorage.getItem('ydDirt')); if(v>=0&&v<=1) level=v; }catch(e){}
const save=()=>{ try{ localStorage.setItem('ydDirt',level.toFixed(3)); }catch(e){} };

/* ---------- points on the car's own surface ---------- */
let C=null;                                     /* {key, pos, nor, dirt, foam, dp, fp} */
function sample(){
  car.updateMatrixWorld(true); const inv=new THREE.Matrix4().copy(car.matrixWorld).invert(), tris=[]; let area=0;
  const a=new THREE.Vector3(), b=new THREE.Vector3(), c=new THREE.Vector3(), n=new THREE.Vector3(), e=new THREE.Vector3();
  let any=false;                               /* any: take hidden parts too (photo cars) */
  const walk=o=>{ if((!any&&!o.visible)||(C&&(o===C.dp||o===C.fp))) return;
    const m=o.material;
    if(o.isMesh&&o.geometry&&o.geometry.attributes.position&&!(Array.isArray(m)?m[0]:m).transparent&&(Array.isArray(m)?m[0]:m).visible){
      const P=o.geometry.attributes.position, I=o.geometry.index, T=(I?I.count:P.count)/3, M2=new THREE.Matrix4().multiplyMatrices(inv,o.matrixWorld);
      for(let t=0;t<T;t++){ const q=[0,1,2].map(k=>I?I.getX(t*3+k):t*3+k);
        a.fromBufferAttribute(P,q[0]).applyMatrix4(M2); b.fromBufferAttribute(P,q[1]).applyMatrix4(M2); c.fromBufferAttribute(P,q[2]).applyMatrix4(M2);
        n.subVectors(c,b).cross(e.subVectors(a,b)); const s=n.length()/2; if(!(s>1e-6)) continue; n.normalize();
        if(n.y<-.5) continue; area+=s; tris.push([area,a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z,n.x,n.y,n.z]); } }
    for(const k of o.children) walk(k); };
  for(const k of car.children) walk(k);
  if(tris.length<20){ any=true; walk(body); }        /* a photo car is flat pictures: use the plain 3D body's shape */
  if(tris.length<20) return null;
  const pos=new Float32Array(N*3), nor=new Float32Array(N*3);
  for(let i=0;i<N;i++){ const want=Math.random()*area; let lo=0, hi=tris.length-1; while(lo<hi){ const m=(lo+hi)>>1; if(tris[m][0]<want) lo=m+1; else hi=m; }
    const t=tris[lo]; let u=Math.random(), v=Math.random(); if(u+v>1){ u=1-u; v=1-v; }
    for(let k=0;k<3;k++){ nor[i*3+k]=t[10+k]; pos[i*3+k]=t[1+k]+(t[4+k]-t[1+k])*u+(t[7+k]-t[1+k])*v+t[10+k]*.025; } }
  return {pos,nor}; }
function dot(col,soft){ const c=document.createElement('canvas'); c.width=c.height=32; const x=c.getContext('2d'), g=x.createRadialGradient(16,16,0,16,16,16);
  g.addColorStop(0,col); g.addColorStop(soft,col); g.addColorStop(1,col.replace(/[\d.]+\)$/,'0)')); x.fillStyle=g; x.fillRect(0,0,32,32); return new THREE.CanvasTexture(c); }
function points(col,soft,order){ const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(N*3),3));
  const o=new THREE.Points(g,new THREE.PointsMaterial({map:dot(col,soft),size:1,sizeAttenuation:true,transparent:true,depthWrite:false})); o.frustumCulled=false; o.renderOrder=order; car.add(o); return o; }
function paint(){ if(!C) return;
  for(const [o,flag] of [[C.dp,C.dirt],[C.fp,C.foam]]){ const a=o.geometry.attributes.position; let n=0;
    for(let i=0;i<N;i++) if(flag[i]){ a.array.set(C.pos.subarray(i*3,i*3+3),n*3); n++; }
    o.geometry.setDrawRange(0,n); a.needsUpdate=true; o.visible=n>0; }
  dirty=true; }
function ensure(){
  if(off||typeof car==='undefined'||typeof CARKEY==='undefined') return null;
  if(C&&C.key===CARKEY) return C;
  if(window.COCKPIT&&COCKPIT.on&&mode==='car') return C;                       /* the body is hidden from the seat */
  if(typeof CARSPEC!=='undefined'&&CARSPEC.model&&!MODELS[CARKEY]) return null;  /* its model is still loading */
  if(typeof MODELS!=='undefined'&&MODELS[CARKEY]&&suv.visible) return null;      /* the stand-in body is still showing */
  const s=sample(); if(!s) return null;
  if(C){ car.remove(C.dp,C.fp); }
  C={key:CARKEY,pos:s.pos,nor:s.nor,dirt:new Uint8Array(N),foam:new Uint8Array(N),dp:points('rgba(105,82,55,.85)',.45,5),fp:points('rgba(248,251,255,.95)',.6,6)};
  for(let i=0;i<N;i++) C.dirt[i]=Math.random()<level?1:0;
  paint(); return C; }
/* bring the number of dirty specks to the level */
function setLevel(v){ level=Math.max(0,Math.min(1,v)); if(!C) return; let have=0; for(let i=0;i<N;i++) have+=C.dirt[i];
  const want=Math.round(level*N), add=want>have, flip=Math.abs(want-have), pool=[]; for(let i=0;i<N;i++) if(!!C.dirt[i]!==add) pool.push(i);
  for(let k=0;k<flip&&pool.length;k++){ const j=Math.random()*pool.length|0; C.dirt[pool[j]]=add?1:0; pool[j]=pool[pool.length-1]; pool.pop(); }
  paint(); }
let last=null, unsaved=0;
function wetness(){ const a=YD.AT||{}; return a.wx>=51?3:1; }
onTick(1000,function washDirt(){ if(off||typeof S==='undefined') return; if(!ensure()) return;
  if(mode==='car'&&last&&!(window.WASH&&WASH.ride)){ const d=Math.hypot((S.lat-last[0])*MLAT,(S.lng-last[1])*MLAT*Math.cos(S.lat*RAD));
    if(d>0&&d<400&&level<1){ unsaved+=d/40000*wetness(); if(unsaved>.01){ setLevel(level+unsaved); unsaved=0; save(); } } }
  last=[S.lat,S.lng]; });

/* ---------- the screen: foam, water, the wand ---------- */
const cv=document.createElement('canvas'); cv.style.cssText='position:fixed;left:0;top:0;width:100%;height:100%;pointer-events:none;z-index:6;display:none'; document.body.appendChild(cv);
const g2=cv.getContext('2d');
let drops=[], shown=false, owed=0;
function screen(on){ if(on!==shown){ shown=on; cv.style.display=on?'block':'none'; if(!on) drops=[]; }
  if(!on) return false; const w=Math.round(innerWidth/2), h=Math.round(innerHeight/2); if(cv.width!==w||cv.height!==h){ cv.width=w; cv.height=h; } g2.clearRect(0,0,w,h); return true; }
const blob=(x,y,r,c)=>{ g2.fillStyle=c; g2.beginPath(); g2.arc(x,y,r,0,7); g2.fill(); };
/* what the tunnel is doing to you right now; strong from the seat, light in the chase view */
function tunnelFx(dt){ const R=window.WASH&&WASH.ride; if(!R||R.phase!=='ride') return false;
  const name=WASH.stageAt(R.prog)[2], w=cv.width, h=cv.height, seat=!!(window.COCKPIT&&COCKPIT.on), k=seat?1:.35, t=R.time;
  const spawn=(rate,o)=>{ owed+=rate*dt*(seat?1:.3); for(;owed>=1;owed--) if(drops.length<(seat?160:45)) drops.push(Object.assign({x:Math.random()*w,y:Math.random()*h*(seat?.45:.75),life:1},o())); };
  if(name==='Pre-soak') spawn(50,()=>({r:2+Math.random()*4,vy:30,c:'170,205,255'}));
  else if(name==='Soap and foam') spawn(32,()=>({r:8+Math.random()*22,vy:22,c:Math.random()<.3?'255,190,225':'250,252,255'}));
  else if(name==='Rinse') spawn(110,()=>({y:-10,r:2+Math.random()*3,vy:h*1.3,c:'190,225,255',long:true}));
  else if(name==='Triple foam shine') spawn(24,()=>({r:8+Math.random()*20,vy:28,c:['255,120,200','120,180,255','255,225,110'][Math.random()*3|0]}));
  const blow=name==='Dryers';
  g2.save(); if(seat){ g2.beginPath(); g2.rect(0,0,w,h*.52); g2.clip(); }             /* the windshield, not the dash */
  for(let i=drops.length-1;i>=0;i--){ const d=drops[i];
    if(blow){ d.y-=h*.9*dt; d.x+=(d.x-w/2)*dt*1.6; d.life-=dt*.9; } else { d.y+=d.vy*dt; d.life-=dt*(d.long?.9:name==='Brushes'?.8:.35); }
    if(d.life<=0||d.y>h+20||d.y<-30){ drops.splice(i,1); continue; }
    const a=Math.min(1,d.life*1.6)*.75*k;
    if(d.long){ g2.fillStyle='rgba('+d.c+','+a+')'; g2.fillRect(d.x,d.y,d.r*.7,d.r*9); } else blob(d.x,d.y,d.r*(seat?1:.6),'rgba('+d.c+','+a+')'); }
  if(name==='Brushes'){ for(let i=0;i<5;i++){ const x=((i/5+t*.3)%1)*w*1.2-w*.1; g2.fillStyle=(i&1?'rgba(58,122,216,':'rgba(240,192,48,')+(.28*k)+')';
      for(let j=0;j<5;j++){ const dx=x+j*5+Math.sin(t*11+i+j*1.7)*9; g2.beginPath(); g2.moveTo(dx,0); g2.quadraticCurveTo(dx+Math.sin(t*9+i)*18,h*.3,dx-10,h*(seat?.55:.4)); g2.lineTo(dx-7,h*(seat?.55:.4)); g2.quadraticCurveTo(dx+Math.sin(t*9+i)*18+4,h*.3,dx+4,0); g2.fill(); } } }
  g2.restore(); return true; }
function wandFx(spraying,soap){ const w=cv.width, h=cv.height, tip=[w*.64,h*.74];
  g2.lineCap='round'; g2.strokeStyle='#2b2f33'; g2.lineWidth=14; g2.beginPath(); g2.moveTo(w*.86,h*1.04); g2.lineTo(w*.78,h*.88); g2.stroke();
  g2.strokeStyle='#aab2ba'; g2.lineWidth=7; g2.beginPath(); g2.moveTo(w*.78,h*.88); g2.lineTo(tip[0],tip[1]); g2.stroke();
  g2.strokeStyle='#e0392e'; g2.lineWidth=11; g2.beginPath(); g2.moveTo(tip[0]+4,tip[1]+3); g2.lineTo(tip[0],tip[1]); g2.stroke();
  if(spraying) for(let i=0;i<150;i++){ const f=Math.random(), s=f*w*.07, x=tip[0]+(w/2-tip[0])*f+(Math.random()-.5)*s*2, y=tip[1]+(h/2-tip[1])*f+(Math.random()-.5)*s*2;
    blob(x,y,soap?2+f*5:1+f*2,soap?'rgba(250,252,255,.55)':'rgba(180,220,255,.6)'); }
  g2.strokeStyle='rgba(255,255,255,.7)'; g2.lineWidth=1.5; g2.beginPath(); g2.arc(w/2,h/2,7,0,7); g2.stroke(); }

/* ---------- the self-serve bay ---------- */
let soap=true, wand=null, idle=0;               /* wand: the bay you're washing in (on foot) */
function carInBay(){ if(off||!window.WASH||!window.WALK||!WALK.inside||!WALK.inside.rec) return null; const s=WALK.inside.rec.wash;
  if(!s||s.kind!=='bay') return null; const p=WALK.parkedAt; return WALK.parked()&&WALK.inRec(s.rec,p.lat,p.lng)?s:null; }
function spray(dt){ if(!C) return; car.updateMatrixWorld(true); camera.updateMatrixWorld(true);
  const p=new THREE.Vector3(), n=new THREE.Vector3(), eye=new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld), m=mpp(S.lat,S.zoom), asp=innerWidth/innerHeight; let hit=false;
  for(let i=0;i<N;i++){ if(!(soap?!C.foam[i]:C.foam[i]||C.dirt[i])) continue;
    p.fromArray(C.pos,i*3).applyMatrix4(car.matrixWorld); n.fromArray(C.nor,i*3).transformDirection(car.matrixWorld);
    if((eye.x-p.x)*n.x+(eye.y-p.y)*n.y+(eye.z-p.z)*n.z<0||p.distanceTo(eye)*m>7) continue;
    p.project(camera); if(p.z>1||Math.hypot(p.x*asp,p.y)>.3||Math.random()>dt*5) continue;
    if(soap) C.foam[i]=1; else { C.foam[i]=0; C.dirt[i]=0; } hit=true; }
  if(hit){ let d=0; for(let i=0;i<N;i++) d+=C.dirt[i]; level=d/N; save(); paint(); } }
const swap=()=>{ soap=!soap; toast(soap?'🧼 Wand on soap':'💦 Wand on rinse',1200); };
function step(dt,rec,me,io){ const s=carInBay(); if(!s||!me||!rec||rec.wash!==s){ wand=null; return null; }
  ensure(); if(!C) return null; wand=s; idle=0;
  const on=!!io.held; if(on) spray(dt);
  if(screen(true)) wandFx(on,soap);
  let d=0, f=0; for(let i=0;i<N;i++){ d+=C.dirt[i]; f+=C.foam[i]; }
  return {hud:'🧽 '+s.name+' · '+(soap?'SOAP':'RINSE')+' · dirt left '+Math.round(d/N*100)+'%'+(d||f?f?' · foam on the car':'':' · sparkling'),
    buttons:[{t:(soap?'🧼':'💦')+' Hold to spray (Space)',hold:true,go:true},{t:soap?'Switch to rinse (Enter)':'Switch to soap (Enter)',f:swap}],power:null}; }
if(window.PLAY) PLAY.register({step,drop(){ wand=null; },leave(){ wand=null; },act(){ if(!wand) return false; swap(); return true; }});

/* ---------- the tunnel washes it too ---------- */
let rode=null, told=null;
function tunnelClean(){ const R=window.WASH&&WASH.ride; if(!R||R.phase!=='ride'||!C) return; const name=WASH.stageAt(R.prog)[2]; if(name===rode) return; rode=name;
  if(name==='Soap and foam'||name==='Triple foam shine'){ for(let i=0;i<N;i++) C.foam[i]=Math.random()<.7?1:0; paint(); }
  else if(name==='Brushes'){ setLevel(level*.3); }
  else if(name==='Rinse'){ C.foam.fill(0); setLevel(0); save(); }
  else if(name==='Dryers'||name==='All done'){ C.foam.fill(0); paint(); save(); } }
/* parked in a bay, still in the seat: say what to do */
onTick(500,function washBayHint(){ if(off||typeof S==='undefined'||mode!=='car'||!window.WASH||Math.abs(S.v||0)>.3){ return; }
  for(const s of WASH.nearSites(S.lat,S.lng,2)) if(s.kind==='bay'&&WALK.inRec(s.rec,S.lat,S.lng)&&told!==s.id){ told=s.id; toast('🧽 In the bay: get out (F / 🚶) and take the pressure wand',3200); } });

/* ---------- spinning brushes in the tunnel you're in ---------- */
let B=null;
function brush(len,r,col){ const g=new THREE.Group(), mat=new THREE.MeshLambertMaterial({color:col,emissive:new THREE.Color(col).multiplyScalar(.25),side:THREE.DoubleSide});
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,len,10),new THREE.MeshLambertMaterial({color:0x60666c})));
  const fin=new THREE.BoxGeometry(r,len*.94,.025); for(let i=0;i<22;i++){ const a=i/22*6.283, f=new THREE.Mesh(fin,mat); f.position.set(Math.cos(a)*r/2,0,-Math.sin(a)*r/2); f.rotation.y=a; g.add(f); }
  return g; }
function makeBrushes(s){ const o=s.o, e=s.e0||1, ux=o.ux*e, uy=o.uy*e, SP=Math.max(8,o.L-5.2), root=new THREE.Group(), spin=[];
  const at=(f,w)=>{ const t=2+f*SP; return [o.cx+(t-o.L/2)*ux-w*uy, o.cy+(t-o.L/2)*uy+w*ux]; };
  for(const [f,col] of [[.40,0xe8a02a],[.47,0x3a8ae0]]) for(const sd of [-1,1]){ const p=at(f,sd*1.45), b=brush(1.9,.5,col); b.position.set(p[0],1.05,-p[1]); root.add(b); spin.push({o:b,v:sd*7}); }
  { const p=at(.31,0), hold=new THREE.Group(), b=brush(3.1,.42,0x3a7ad8); hold.add(b); b.rotation.z=Math.PI/2; hold.position.set(p[0],2.45,-p[1]); hold.rotation.y=Math.atan2(uy,ux)+Math.PI/2; root.add(hold); spin.push({o:b,v:6,roll:true,f:.31}); }
  root.traverse(m=>{ if(m.isMesh){ m.frustumCulled=false; m.renderOrder=3; } }); scene.add(root); return {s,root,spin}; }
let prevT=0;
FRAME_HOOKS.push(function washFx(){
  const now=performance.now(), dt=Math.min(.05,(now-prevT)/1000)||0; prevT=now; let moved=false;
  const rec=!off&&window.WALK&&(WALK.inside&&WALK.inside.rec||WALK.peek&&WALK.peek.r), s=rec&&rec.wash&&rec.wash.kind==='tunnel'?rec.wash:null;
  if(B&&B.s!==s){ scene.remove(B.root); B=null; moved=true; }
  if(s&&!B){ B=makeBrushes(s); moved=true; }
  if(B){ const r=B.s.rec, m=mpp(S.lat,S.zoom), b=S.camB*RAD, sb=Math.sin(b), cb=Math.cos(b), dx=(r.cx-S.lng)*MLAT*Math.cos(S.lat*RAD), dy=(r.cy-S.lat)*MLAT;
    B.root.position.set((dx*cb-dy*sb)/m,0,-(dx*sb+dy*cb)/m); B.root.rotation.set(0,b,0); B.root.scale.setScalar(1/m);
    for(const q of B.spin) q.o.rotateY(q.v*dt); moved=true; }
  if(C&&C.dp){ const m=mpp(S.lat,S.zoom), t=Math.tan(camera.fov*RAD/2); C.dp.material.size=(mode==='walk'?.035:.08)/m/t; C.fp.material.size=.11/m/t; }
  /* a photo car is flat pictures in the chase view: specks on the stand-in shape would hang beside it */
  if(C&&C.dp&&!(CARSPEC.model||CARSPEC.proc)){ const on=mode==='walk'; C.dp.visible=on&&C.dp.geometry.drawRange.count>0; C.fp.visible=on&&C.fp.geometry.drawRange.count>0; }
  tunnelClean(); if(!(window.WASH&&WASH.ride)) rode=null;
  if(window.WASH&&WASH.ride&&WASH.ride.phase==='ride'){ if(screen(true)) tunnelFx(dt); moved=true; }
  else if(!wand||!carInBay()){ wand=null; screen(false); }
  else moved=true;
  return moved; });
window.WASHFX={cycle(){ if(!wand||!carInBay()) return false; swap(); return true; }, state(){ let d=0,f=0; if(C) for(let i=0;i<N;i++){ d+=C.dirt[i]; f+=C.foam[i]; } return {level,points:!!C,dirt:d,foam:f,wand:!!wand,soap,brushes:!!B}; }, setDirt:v=>{ setLevel(v); save(); }};
})();
