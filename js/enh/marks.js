/* Skid marks (owner 2026-12-21, "start phase 3"): where the tyres let go on pavement (game.js S.skid: a hard stop, the handbrake, a turn too
   fast) they leave two dark lines on the road in the car layer, hidden behind buildings like the traffic. The oldest go first; nothing is
   saved. ⚙️ Realistic driving only. Not with 3D terrain on (the car layer's ground is flat) and not for the snowmobile. */
(()=>{
'use strict';
const MAX=POWER?160:420, geo=new THREE.BufferGeometry(), P=new Float32Array(MAX*12), C=new Float32Array(MAX*16), idx=[];
for(let i=0;i<MAX;i++){ const b=i*4; idx.push(b,b+1,b+2,b+1,b+3,b+2); }
geo.setAttribute('position',new THREE.BufferAttribute(P,3)); geo.setAttribute('color',new THREE.BufferAttribute(C,4)); geo.setIndex(idx); geo.setDrawRange(0,0);
const mat=new THREE.MeshBasicMaterial({color:0x14151a,transparent:true,opacity:1,depthWrite:false,side:THREE.DoubleSide,vertexColors:true});
const M=new THREE.Mesh(geo,mat); M.frustumCulled=false; M.renderOrder=-5; M.visible=false; scene.add(M);
let o=null, n=0, used=0, last=null;
function add(a,b,al){ const i=n*4; n=(n+1)%MAX; used=Math.min(MAX,used+1);
  const w=.11, dx=b[0]-a[0], dy=b[1]-a[1], L=Math.hypot(dx,dy)||1, nx=-dy/L*w, ny=dx/L*w, q=[[a[0]+nx,a[1]+ny],[a[0]-nx,a[1]-ny],[b[0]+nx,b[1]+ny],[b[0]-nx,b[1]-ny]];
  for(let k=0;k<4;k++){ P[(i+k)*3]=q[k][0]; P[(i+k)*3+1]=.02; P[(i+k)*3+2]=-q[k][1]; const c=(i+k)*4; C[c]=C[c+1]=C[c+2]=1; C[c+3]=al; } }
FRAME_HOOKS.push(function skidMarks(){
  const show=used>0&&!terrainOn&&!flying()&&mode!=='jet'; if(M.visible!==show) M.visible=show;
  const x=S.lng*MLNG, y=S.lat*MLAT, sk=S.skid||0, on=REAL&&mode==='car'&&!CARSPEC.sled&&sk>.22&&(Math.abs(S.v)>3||(S.ws||0)>1.5)&&window.FEEL&&(FEEL.surf===FEEL.SURF.paved||FEEL.surf===FEEL.SURF.lot)&&wxGrip()>.6;
  if(on){ if(!o||Math.hypot(x-o[0],y-o[1])>900){ o=[x,y]; n=used=0; last=null; }
    const h=S.hdg*Math.PI/180, sh=Math.sin(h), ch=Math.cos(h), at=(l,f)=>[x-o[0]+ch*l+sh*f,y-o[1]-sh*l+ch*f], ax=(S.ws||0)>1.5&&S.wsDrv==='fwd'?1.5:-1.4, now=[at(-.78,ax),at(.78,ax)];   /* front drive marks from the front wheels */
    if(!last) last=now; else { const d=Math.hypot(now[0][0]-last[0][0],now[0][1]-last[0][1]);
      if(d>14) last=now; else if(d>.5){ const al=Math.min(.6,.18+.5*sk); add(last[0],now[0],al); add(last[1],now[1],al); last=now; geo.attributes.position.needsUpdate=geo.attributes.color.needsUpdate=true; geo.setDrawRange(0,used*6); } } }
  else last=null;
  if(show&&o){ const m=mpp(S.lat,S.zoom), b=S.camB*Math.PI/180, sb=Math.sin(b), cb=Math.cos(b), dx=o[0]-x, dy=o[1]-y;
    M.position.set((dx*cb-dy*sb)/m,0,-(dx*sb+dy*cb)/m); M.rotation.set(0,b,0); M.scale.setScalar(1/m); }
  return false; });
SCALE.on(r=>{ if(o) o[0]*=r; });
window.MARKS={get count(){ return used; },mesh:M,clear(){ used=n=0; last=null; geo.setDrawRange(0,0); dirty=true; }};
})();
