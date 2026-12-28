/* The domed push-door trash can (his photos of the black 25-gallon can, 2026-12-27): a straight matte drum, a ribbed rim, a smooth dome with an arched frame and a flap that swings in at the bottom when you throw something away, and a dome lid that lifts open on its back hinge, with the bag showing inside, for a tray. Plain black plastic, no lettering. The room kit (interiors.js K.dyn) hands each can its own group. */
(function(){ 'use strict';
if(!window.THREE) return;
const LIST=[]; let on=false;
const arch=(w,h,r)=>{ const s=new THREE.Shape(), x=w/2; s.moveTo(-x,0); s.lineTo(x,0); s.lineTo(x,h-r); s.quadraticCurveTo(x,h,x-r*1.2,h); s.lineTo(-x+r*1.2,h); s.quadraticCurveTo(-x,h,-x,h-r); s.lineTo(-x,0); return s; };
function make(g,K,u,v){
  const body=K.mat(0x17181a,0x040404), dome=K.mat(0x1f2023,0x060607), rim=K.mat(0x26272a,0x08080a), dark=K.mat(0x050506,0x000000), bagm=K.mat(0xeeeae0,0x403f3a), red=K.mat(0xd22a2a,0x300808), seam=K.mat(0x2b2c30,0x070708);
  const M=(geo,m,x,y,z)=>{ const o=new THREE.Mesh(geo,m); o.position.set(x,y,z); o.frustumCulled=false; return o; };
  const R=.27, H=.86;
  g.add(M(new THREE.CylinderGeometry(R,R*1.012,H,28),body,0,H/2,0)); g.add(M(new THREE.CylinderGeometry(R*1.03,R*1.03,.035,28),rim,0,.018,0));
  const ins=M(new THREE.CylinderGeometry(R-.012,R-.012,.02,28),dark,0,H-.01,0); g.add(ins);   /* the dark inside, seen with the lid up */
  const cuff=M(new THREE.TorusGeometry(R-.006,.012,6,28),bagm,0,H-.004,0); cuff.rotation.x=Math.PI/2; g.add(cuff);
  g.add(M(new THREE.BoxGeometry(.01,.8,.01),seam,0,.45,-R-.001)); const sc=M(new THREE.CylinderGeometry(R*1.016,R*1.016,.09,28),seam,0,.1,0); g.add(sc);
  g.add(M(new THREE.CylinderGeometry(.012,.012,.012,10),red,0,H+.002,R-.03));   /* the red button where the strap fixes at the rim, as in his photo */
  const lid=new THREE.Group(); lid.position.set(0,H,R-.01); g.add(lid);   /* hinge: the back top of the drum */
  const L=new THREE.Group(); L.position.set(0,0,-(R-.01)); lid.add(L);
  L.add(M(new THREE.CylinderGeometry(R*1.07,R*1.06,.06,28),rim,0,.03,0)); L.add(M(new THREE.CylinderGeometry(R*1.1,R*1.1,.012,28),dome,0,.062,0));
  const sp=new THREE.SphereGeometry(R*1.04,28,12,0,Math.PI*2,0,Math.PI/2); sp.scale(1,.98,1); L.add(M(sp,dome,0,.066,0));
  /* the flap: an arched frame, a dark opening, and the door hinged at its top edge; faces the front (-z) */
  const th=.7, W=new THREE.Group(); W.position.set(0,.066+R*Math.sin(th)*.98+.02,-R*1.04*Math.cos(th)+.012); W.rotation.y=Math.PI; L.add(W);
  const T=new THREE.Group(); T.rotation.x=-th; W.add(T);
  const as=arch(.34,.27,.06); const fr=as.clone(); const ho=new THREE.Path(); { const w=.27,h=.2,x=w/2,y0=.035; ho.moveTo(-x,y0); ho.lineTo(x,y0); ho.lineTo(x,y0+h-.05); ho.quadraticCurveTo(x,y0+h,x-.06,y0+h); ho.lineTo(-x+.06,y0+h); ho.quadraticCurveTo(-x,y0+h,-x,y0+h-.05); ho.lineTo(-x,y0); } fr.holes.push(ho);
  const fg=new THREE.ExtrudeGeometry(fr,{depth:.03,bevelEnabled:false}); T.add(M(fg,rim,0,-.27,-.015));
  const bk=new THREE.ExtrudeGeometry(arch(.27,.2,.05),{depth:.004,bevelEnabled:false}); T.add(M(bk,dark,0,-.235,-.01));
  const P=new THREE.Group(); P.position.set(0,-.07,.004); T.add(P);   /* the hinge, near the top of the opening */
  const dg=new THREE.ExtrudeGeometry(arch(.255,.185,.05),{depth:.012,bevelEnabled:false}); P.add(M(dg,dome,0,-.17,.006));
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
