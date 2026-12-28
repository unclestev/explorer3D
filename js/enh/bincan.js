/* The domed push-door trash can (his photos of the black 25-gallon can, 2026-12-27): a straight matte drum, a ribbed rim, a smooth dome with an arched frame and a flap that swings in at the bottom when you throw something away, and a dome lid that lifts open on its back hinge, with the bag showing inside, for a tray. Plain black plastic, no lettering. The room kit (interiors.js K.dyn) hands each can its own group. */
(function(){ 'use strict';
if(!window.THREE) return;
const LIST=[]; let on=false;
/* the door's outline in his photo: straight sides, small top corners, a shallow arched top */
const arch=(w,h,k,s)=>{ k=k==null?.04:k; s=s==null?.045:s; const S=new THREE.Shape(), x=w/2, t=h-s; S.moveTo(-x,0); S.lineTo(x,0); S.lineTo(x,t-k); S.quadraticCurveTo(x,t,x-k,t+s*.25); S.quadraticCurveTo(0,t+s*1.75,-x+k,t+s*.25); S.quadraticCurveTo(-x,t,-x,t-k); S.lineTo(-x,0); return S; };
const grain=()=>{ if(grain.t) return grain.t; const c=document.createElement('canvas'); c.width=c.height=128; const x=c.getContext('2d'); x.fillStyle='#8c8d8f'; x.fillRect(0,0,128,128); for(let i=0;i<2600;i++){ x.fillStyle=Math.random()<.5?"rgba(255,255,255,.3)":"rgba(0,0,0,.34)"; x.fillRect(Math.random()*128,Math.random()*128,2,2); } const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(4,4); return grain.t=t; };
function make(g,K,u,v){
  const tex=grain(), pl=(hex,emi,smooth)=>{ const m=new THREE.MeshPhongMaterial({color:hex,map:smooth?null:tex,emissive:emi,specular:smooth?0x6a6a6a:0x2a2a2c,shininess:smooth?48:22}); K.mats.push(m); return m; };   /* his photo: fine pebbled matte plastic */
  const fr=pl(0x363736,0x121312), body=pl(0x2a2b2a,0x090909,1), dome=pl(0x303130,0x0c0c0c,1), rim=pl(0x323332,0x0d0d0d,1), dark=K.mat(0x050506,0x000000), bagm=K.mat(0xeeeae0,0x403f3a), red=K.mat(0xd22a2a,0x300808), seam=K.mat(0x2b2c30,0x070708);
  const M=(geo,m,x,y,z)=>{ const o=new THREE.Mesh(geo,m); o.position.set(x,y,z); o.frustumCulled=false; return o; };
  const R=.25, H=.9;
  { const pf=[[.158,0],[.572,.018],[.756,.036],[.875,.054],[.925,.072],[.934,.09],[.949,H*.3],[.972,H*.62],[1,H]]; g.add(M(new THREE.LatheGeometry(pf.map(q=>new THREE.Vector2(q[0]*R,q[1])),40),body,0,0,0)); }   /* body outline traced from his photo: tapers toward a rounded base */
  g.add(M(new THREE.CylinderGeometry(R-.012,R-.012,.02,32),dark,0,H-.01,0));   /* the dark inside, seen with the lid up */
  const cuff=M(new THREE.TorusGeometry(R-.03,.012,6,32),bagm,0,H-.03,0); cuff.rotation.x=Math.PI/2; g.add(cuff);
  g.add(M(new THREE.CylinderGeometry(.011,.011,.012,10),red,0,H+.002,R-.03));   /* the red button where the strap fixes at the rim */
  const lid=new THREE.Group(); lid.position.set(0,H,R-.01); g.add(lid);   /* hinge: the back top of the drum */
  const L=new THREE.Group(); L.position.set(0,0,-(R-.01)); lid.add(L);
  const BH=.066, RR=R*1.03; L.add(M(new THREE.LatheGeometry([[RR*.955,0],[RR*.985,.008],[RR*1.002,.03],[RR*1.005,.055],[RR*.99,.078],[RR*.955,BH]].map(q=>new THREE.Vector2(q[0],q[1])),40),rim,0,0,0));   /* his photo: one thick band with a soft lip */   /* the thick ribbed band the dome sits on */
  const DR=R*1.035, DY=1.06, sp=new THREE.SphereGeometry(DR,40,20,0,Math.PI*2,0,Math.PI/2); sp.scale(1,DY,1); { const sm=M(sp,dome,0,BH,0); sm.visible=!window.NODOME; L.add(sm); }
  /* flat pieces drawn as if on a wall, then laid onto the dome: x across, y up the surface from the band, z out of it (his photo: they follow the dome) */
  const dm=pl(0x323332,0x0f100f); 
  /* cut every triangle into small ones first, or the flat faces would stay flat chords through the curved dome */
  const fine=(geo,L)=>{ geo=geo.index?geo.toNonIndexed():geo; const P=geo.attributes.position.array, U=geo.attributes.uv?geo.attributes.uv.array:null, op=[], ou=[]; const V=(a,i)=>[a[i*3],a[i*3+1],a[i*3+2]];
    const go=(p0,p1,p2,u0,u1,u2,dep)=>{ const e=[Math.hypot(p0[0]-p1[0],p0[1]-p1[1],p0[2]-p1[2]),Math.hypot(p1[0]-p2[0],p1[1]-p2[1],p1[2]-p2[2]),Math.hypot(p2[0]-p0[0],p2[1]-p0[1],p2[2]-p0[2])]; if(dep>5||Math.max(e[0],e[1],e[2])<=L){ op.push(...p0,...p1,...p2); ou.push(...u0,...u1,...u2); return; }
      const m=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2], mu=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2], a=m(p0,p1), b=m(p1,p2), d=m(p2,p0), au=mu(u0,u1), bu=mu(u1,u2), du=mu(u2,u0);
      go(p0,a,d,u0,au,du,dep+1); go(a,p1,b,au,u1,bu,dep+1); go(d,b,p2,du,bu,u2,dep+1); go(a,b,d,au,bu,du,dep+1); };
    for(let i=0;i+2<P.length/3;i+=3) go(V(P,i),V(P,i+1),V(P,i+2),U?[U[i*2],U[i*2+1]]:[0,0],U?[U[i*2+2],U[i*2+3]]:[0,0],U?[U[i*2+4],U[i*2+5]]:[0,0],0);
    const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(op,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(ou,2)); return g; };
  const smoothN=geo=>{ const q=geo.attributes.position, n=new Float32Array(q.count*3), key=i=>Math.round(q.getX(i)*1e4)+','+Math.round(q.getY(i)*1e4)+','+Math.round(q.getZ(i)*1e4), acc=new Map(), A=new THREE.Vector3(), B=new THREE.Vector3(), N=new THREE.Vector3();
    for(let i=0;i+2<q.count;i+=3){ A.set(q.getX(i+1)-q.getX(i),q.getY(i+1)-q.getY(i),q.getZ(i+1)-q.getZ(i)); B.set(q.getX(i+2)-q.getX(i),q.getY(i+2)-q.getY(i),q.getZ(i+2)-q.getZ(i)); N.crossVectors(A,B); for(let k=0;k<3;k++){ const kk=key(i+k); let s=acc.get(kk); if(!s) acc.set(kk,s=new THREE.Vector3()); s.add(N); } }
    for(let i=0;i<q.count;i++){ const s=acc.get(key(i)).clone().normalize(); n[i*3]=s.x; n[i*3+1]=s.y; n[i*3+2]=s.z; } geo.setAttribute('normal',new THREE.BufferAttribute(n,3)); return geo; };   /* soft shading across the small triangles */
  const wrap=(geo,z0,s0,smooth)=>{ geo=fine(geo,.025); geo.translate(0,0,z0); const q=geo.attributes.position; for(let i=0;i<q.count;i++){ const x=q.getX(i), s=q.getY(i)+(s0||0), d=q.getZ(i), e=Math.min(1.4,s/DR), rr=Math.sqrt(Math.max(0,DR*DR-x*x)); q.setXYZ(i,x,BH+DR*DY*Math.sin(e)+Math.sin(e)*d*DY,-(rr*Math.cos(e)+Math.cos(e)*d)); } for(let i=0;i+2<q.count;i+=3){ const x1=q.getX(i+1),y1=q.getY(i+1),z1=q.getZ(i+1); q.setXYZ(i+1,q.getX(i+2),q.getY(i+2),q.getZ(i+2)); q.setXYZ(i+2,x1,y1,z1); }   /* laying it on the dome mirrors it, so turn the triangles back */
    geo.computeVertexNormals(); return smooth?smoothN(geo):geo; };
  const fw=.335, fh=.24, hw=.31, hh=.218, gp=.009;
  const as=arch(fw,fh,.06,.045), hp=arch(hw,hh,.05,.04).getPoints(10).map(q=>new THREE.Vector2(q.x,q.y+.016)); as.holes.push(new THREE.Path(hp));
  L.add(M(wrap(new THREE.ExtrudeGeometry(as,{depth:.03,bevelEnabled:true,bevelThickness:.004,bevelSize:.004,bevelSegments:2}),.004),fr,0,0,0));   /* the ridge round the door */
  L.add(M(wrap(new THREE.ExtrudeGeometry(arch(hw,hh,.05,.04),{depth:.002,bevelEnabled:false}),.006,.016,1),dark,0,0,0));   /* the groove: dark behind the door */
  const dw=hw-gp*2, dh=hh-gp*2, s0=.016+gp, P=new THREE.Group(), tt=Math.min(1.4,(s0+dh)/DR), pv=[BH+DR*DY*Math.sin(tt),-(DR*Math.cos(tt))];
  const dgeo=wrap(new THREE.ExtrudeGeometry(arch(dw,dh,.045,.04),{depth:.012,bevelEnabled:false}),.01,s0,1); dgeo.translate(0,-pv[0],-pv[1]);   /* the door, hinged at its top edge */
  P.position.set(0,pv[0],pv[1]); const dmesh=M(dgeo,dm,0,0,0); dmesh.renderOrder=6; dmesh.visible=!window.NODOOR; P.add(dmesh); L.add(P);   /* drawn last while it swings in, so it shows inside the opening */
  const e={g,lid,P,dm,u,v,a:0,b:0}; LIST.push(e); start(); return e; }
const smooth=(c,t,dt,k)=>c+(t-c)*Math.min(1,dt*k);
function start(){ if(on) return; on=true; let last=performance.now();
  const loop=now=>{ const dt=Math.min(.1,(now-last)/1000); last=now; try{ tick(dt); }catch(e){} requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
function shown(o){ while(o){ if(o.visible===false) return false; if(o.isScene) return true; o=o.parent; } return false; }
function tick(dt){ if(window.BINCAN&&BINCAN.hold) return; const C=window.CARRY, SS=window.SHOPSEAT, st=C&&C.state, put=st&&st.put>0, tray=put&&C&&C.tray&&C.tray();
  for(const e of LIST){ if(!shown(e.g)){ continue; } const near=put&&SS&&SS.near&&SS.near(e.u,e.v,1.7);
    const ta=near&&!tray?.38:0, tb=near&&tray?1.95:0;
    e.a=smooth(e.a,ta,dt,near?14:6); e.b=smooth(e.b,tb,dt,near?6:3); e.P.rotation.x=e.a; e.lid.rotation.x=e.b; e.dm.depthTest=e.a<.05; } }
window.BINCAN={make,list:LIST,open:(i,a,b)=>{ const e=LIST[i]; if(e){ e.a=a; e.b=b; e.P.rotation.x=a; e.lid.rotation.x=b; e.dm.depthTest=a<.05; } }};
})();
