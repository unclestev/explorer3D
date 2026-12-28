/* The domed push-door trash can (his photos of the black 25-gallon can, 2026-12-27): a straight matte drum, a ribbed rim, a smooth dome with an arched frame and a flap that swings in at the bottom when you throw something away, and a dome lid that lifts open on its back hinge, with the bag showing inside, for a tray. Plain black plastic, no lettering. The room kit (interiors.js K.dyn) hands each can its own group. */
(function(){ 'use strict';
if(!window.THREE) return;
const LIST=[]; let on=false;
const arch=(w,h,r)=>{ const s=new THREE.Shape(), x=w/2; s.moveTo(-x,0); s.lineTo(x,0); s.lineTo(x,h-r); s.bezierCurveTo(x,h-r*.15,x-r*.4,h,x-r*1.1,h); s.lineTo(-x+r*1.1,h); s.bezierCurveTo(-x+r*.4,h,-x,h-r*.15,-x,h-r); s.lineTo(-x,0); return s; };
const grain=()=>{ if(grain.t) return grain.t; const c=document.createElement('canvas'); c.width=c.height=128; const x=c.getContext('2d'); x.fillStyle='#8c8d8f'; x.fillRect(0,0,128,128); for(let i=0;i<1400;i++){ x.fillStyle=Math.random()<.5?'rgba(255,255,255,.16)':'rgba(0,0,0,.2)'; x.fillRect(Math.random()*128,Math.random()*128,1.5,1.5); } const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(4,4); return grain.t=t; };
function make(g,K,u,v){
  const tex=grain(), pl=(hex,emi)=>{ const m=new THREE.MeshLambertMaterial({color:hex,map:tex,emissive:emi}); K.mats.push(m); return m; };   /* his photo: fine pebbled matte plastic */
  const body=pl(0x3c3d40,0x121213), dome=pl(0x505155,0x1a1a1c), rim=pl(0x4a4b4f,0x18181a), dark=K.mat(0x050506,0x000000), bagm=K.mat(0xeeeae0,0x403f3a), red=K.mat(0xd22a2a,0x300808), seam=K.mat(0x2b2c30,0x070708);
  const M=(geo,m,x,y,z)=>{ const o=new THREE.Mesh(geo,m); o.position.set(x,y,z); o.frustumCulled=false; return o; };
  const R=.265, H=.9;
  g.add(M(new THREE.CylinderGeometry(R,R*1.01,H,32),body,0,H/2,0)); g.add(M(new THREE.CylinderGeometry(R*1.03,R*1.03,.03,32),rim,0,.015,0));
  g.add(M(new THREE.CylinderGeometry(R-.012,R-.012,.02,32),dark,0,H-.01,0));   /* the dark inside, seen with the lid up */
  const cuff=M(new THREE.TorusGeometry(R-.03,.012,6,32),bagm,0,H-.03,0); cuff.rotation.x=Math.PI/2; g.add(cuff);
  g.add(M(new THREE.CylinderGeometry(.011,.011,.012,10),red,0,H+.002,R-.03));   /* the red button where the strap fixes at the rim */
  const lid=new THREE.Group(); lid.position.set(0,H,R-.01); g.add(lid);   /* hinge: the back top of the drum */
  const L=new THREE.Group(); L.position.set(0,0,-(R-.01)); lid.add(L);
  const RR=R*1.1; L.add(M(new THREE.CylinderGeometry(RR,RR*.99,.07,32),rim,0,.035,0)); L.add(M(new THREE.CylinderGeometry(RR*1.025,RR*1.025,.014,32),rim,0,.045,0)); L.add(M(new THREE.CylinderGeometry(RR*1.01,RR*1.01,.012,32),rim,0,.01,0)); L.add(M(new THREE.CylinderGeometry(RR*1.01,RR*1.01,.01,32),rim,0,.065,0));   /* the thick ribbed band the dome sits on */
  const DR=R*1.02, sp=new THREE.SphereGeometry(DR,32,16,0,Math.PI*2,0,Math.PI/2); sp.scale(1,.92,1); L.add(M(sp,dome,0,.07,0));
  /* the flap: a wide arched frame, the dark opening, and the door hinged at its top edge; faces the front (-z) */
  const th=.7, top=.8, W=new THREE.Group(); W.position.set(0,.07+DR*.92*Math.sin(top)+.012,-DR*Math.cos(top)*1.0); W.rotation.y=Math.PI; L.add(W);
  const T=new THREE.Group(); T.rotation.x=-th; T.position.set(0,.025,.03); W.add(T);
  const bend=geo=>{ const q=geo.attributes.position; for(let i=0;i<q.count;i++){ const x=q.getX(i); q.setZ(i,q.getZ(i)-x*x/(2*DR*1.0)); } geo.computeVertexNormals(); return geo; };   /* wrap the flat pieces round the dome */
  const fw=.37, fh=.27, as=arch(fw,fh,.15), ho=new THREE.Path(); { const w=.335,h=.23,x=w/2,y0=.022; ho.moveTo(-x,y0); ho.lineTo(x,y0); ho.lineTo(x,y0+h-.12); ho.bezierCurveTo(x,y0+h-.02,x-.05,y0+h,x-.12,y0+h); ho.lineTo(-x+.12,y0+h); ho.bezierCurveTo(-x+.05,y0+h,-x,y0+h-.02,-x,y0+h-.12); ho.lineTo(-x,y0); } as.holes.push(ho);
  T.add(M(bend(new THREE.ExtrudeGeometry(as,{depth:.032,bevelEnabled:true,bevelThickness:.006,bevelSize:.005,bevelSegments:2})),rim,0,-fh,-.02));
  T.add(M(bend(new THREE.ExtrudeGeometry(arch(.335,.23,.13),{depth:.004,bevelEnabled:false})),dark,0,-fh+.022,-.012));
  const P=new THREE.Group(); P.position.set(0,-.05,.004); T.add(P);   /* the hinge, near the top of the opening */
  P.add(M(bend(new THREE.ExtrudeGeometry(arch(.325,.222,.125),{depth:.014,bevelEnabled:false})),dome,0,-.2,.004));
  const e={g,lid,P,u,v,a:0,b:0}; LIST.push(e); start(); return e; }
const smooth=(c,t,dt,k)=>c+(t-c)*Math.min(1,dt*k);
function start(){ if(on) return; on=true; let last=performance.now();
  const loop=now=>{ const dt=Math.min(.1,(now-last)/1000); last=now; try{ tick(dt); }catch(e){} requestAnimationFrame(loop); }; requestAnimationFrame(loop); }
function shown(o){ while(o){ if(o.visible===false) return false; if(o.isScene) return true; o=o.parent; } return false; }
function tick(dt){ if(window.BINCAN&&BINCAN.hold) return; const C=window.CARRY, SS=window.SHOPSEAT, st=C&&C.state, put=st&&st.put>0, tray=put&&C&&C.tray&&C.tray();
  for(const e of LIST){ if(!shown(e.g)){ continue; } const near=put&&SS&&SS.near&&SS.near(e.u,e.v,1.7);
    const ta=near&&!tray?.85:0, tb=near&&tray?1.95:0;
    e.a=smooth(e.a,ta,dt,near?14:6); e.b=smooth(e.b,tb,dt,near?6:3); e.P.rotation.x=e.a; e.lid.rotation.x=e.b; } }
window.BINCAN={make,list:LIST,open:(i,a,b)=>{ const e=LIST[i]; if(e){ e.a=a; e.b=b; e.P.rotation.x=a; e.lid.rotation.x=b; } }};
})();
