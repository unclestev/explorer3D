/* The back of the Explorer ST from jjcodesnow's photo of the rear (2026-12-28): clear inner lenses in the tail lamps, a silver bar above the plate with our own
   word on it ("EXPLORE", plain letters, not the maker's lettering), and the game's own blue oval badge (an "ST", no maker mark) where a maker's badge would be.
   Flat pictures laid on the file's own shapes, one set per car, made the first time the car is on the road and hidden while the lid is open (the lid is rebuilt then).
   window.REARLOOK = { spec, apply(md) } */
(()=>{
'use strict';
const {safe,onTick}=YD;
const SPEC={ explorer:{ bar:{y:1.165,w:1.04,h:.114,z:-2.474}, badge:{y:1.268,w:.078,h:.049,z:-2.452,tilt:.45}, lamp:/^taillight$/i } };
const SC={Int8Array:127,Uint8Array:255,Int16Array:32767,Uint16Array:65535};
function tex(w,h,draw){ const c=document.createElement('canvas'); c.width=w; c.height=h; draw(c.getContext('2d'),w,h); const t=new THREE.CanvasTexture(c); t.anisotropy=4; return t; }
function rr(x,X,Y,W,H,r){ x.beginPath(); x.moveTo(X+r,Y); x.lineTo(X+W-r,Y); x.quadraticCurveTo(X+W,Y,X+W,Y+r); x.lineTo(X+W,Y+H-r); x.quadraticCurveTo(X+W,Y+H,X+W-r,Y+H); x.lineTo(X+r,Y+H); x.quadraticCurveTo(X,Y+H,X,Y+H-r); x.lineTo(X,Y+r); x.quadraticCurveTo(X,Y,X+r,Y); x.closePath(); }
function plane(w,h,map,o){ const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial(Object.assign({map,transparent:true,alphaTest:.04,roughness:.4,metalness:.2},o))); m.rotation.y=Math.PI; m.userData.added=true; m.renderOrder=2; return m; }   /* turned to face the back */
function lampPic(inner){ return tex(256,400,(x,W,H)=>{   /* traced from the photo of the real lamp: a thick red C (top bar, outer side, thin bottom bar) round a clear ribbed lens with a slanted bottom. Seen from behind, outer side on the left; inner = 1 when the middle of the car is to the right of the picture */
  if(inner<0){ x.translate(W,0); x.scale(-1,1); }
  const P=(a,b)=>[(a-40)/390*256,(b-150)/590*400], mv=(a,b)=>x.moveTo(...P(a,b)), ln=(a,b)=>x.lineTo(...P(a,b)), qc=(a,b,c,d)=>x.quadraticCurveTo(...P(a,b),...P(c,d));
  x.beginPath(); mv(40,235); qc(40,150,125,150); ln(330,158); ln(372,262); ln(418,690); qc(420,725,380,728); ln(300,734); qc(170,730,120,640); qc(40,560,40,235); x.closePath();
  const g=x.createLinearGradient(0,0,W*.4,H); g.addColorStop(0,'#e5282d'); g.addColorStop(.55,'#c4161c'); g.addColorStop(1,'#a01015'); x.fillStyle=g; x.fill(); x.strokeStyle='#e9a0a4'; x.lineWidth=4; x.stroke();
  x.save(); x.beginPath(); mv(162,278); ln(366,272); ln(384,430); ln(414,690); ln(398,716); ln(334,712); ln(190,562); ln(160,556); x.closePath();   /* the clear lens */
  const l=x.createLinearGradient(0,P(0,270)[1],0,P(0,716)[1]); l.addColorStop(0,'#f6f2f1'); l.addColorStop(.5,'#e4e6ea'); l.addColorStop(1,'#bfc6ce'); x.fillStyle=l; x.fill(); x.strokeStyle='#f4f6f8'; x.lineWidth=5; x.stroke(); x.clip();
  x.strokeStyle='rgba(110,118,128,.45)'; x.lineWidth=1.6; for(let y=290;y<720;y+=14){ x.beginPath(); x.moveTo(...P(150,y)); x.lineTo(...P(430,y)); x.stroke(); }
  x.fillStyle='rgba(232,168,158,.6)'; x.beginPath(); x.ellipse(...P(262,350),30,38,0,0,7); x.fill(); x.fillStyle='rgba(255,255,255,.55)'; x.beginPath(); x.ellipse(...P(300,520),26,50,.2,0,7); x.fill(); x.restore(); }); }
function barPic(){ return tex(1024,112,(x,W,H)=>{   /* the ST's gloss-black bar, wide, thinner in the middle with its ends swept down and out (jjcodesnow's photo of the ST's back); our own word pressed into it */
  const g=x.createLinearGradient(0,0,0,H); g.addColorStop(0,'#2c2d30'); g.addColorStop(.5,'#101012'); g.addColorStop(1,'#050506'); x.fillStyle=g;
  x.beginPath(); x.moveTo(14,8); x.lineTo(1010,8); x.lineTo(1018,44); x.lineTo(990,106); x.quadraticCurveTo(512,38,34,106); x.lineTo(6,44); x.closePath(); x.fill(); x.strokeStyle='rgba(120,124,130,.4)'; x.lineWidth=3; x.stroke();
  const K=2.0; x.save(); x.scale(K,1); x.font='600 42px Arial,system-ui,sans-serif'; x.textAlign='center'; x.textBaseline='middle'; const t='EXPLORE', sp=6; let w=0; for(const ch of t) w+=x.measureText(ch).width+sp; let u=(W/K-w+sp)/2;
  for(const ch of t){ const cw=x.measureText(ch).width; x.fillStyle='rgba(165,170,176,.28)'; x.fillText(ch,u+cw/2+1.2,36.5); x.fillStyle='#141517'; x.fillText(ch,u+cw/2,35); u+=cw+sp; } x.restore(); }); }
function stPic(){ return tex(256,128,(x,W,H)=>{   /* a small red "ST" in plain letters, outlined like a sport badge, our own lettering */
  x.font='700 96px Arial,system-ui,sans-serif'; x.textAlign='center'; x.textBaseline='middle'; x.lineWidth=7; x.strokeStyle='#c6252b'; x.strokeText('ST',W/2,H/2+4); x.fillStyle='rgba(120,20,24,.55)'; x.fillText('ST',W/2,H/2+4); }); }
function badgePic(){ return tex(256,160,(x,W,H)=>{
  const r=x.createLinearGradient(0,0,0,H); r.addColorStop(0,'#f2f4f7'); r.addColorStop(.5,'#9aa0a8'); r.addColorStop(1,'#d9dce0'); x.fillStyle=r; x.beginPath(); x.ellipse(W/2,H/2,W/2-2,H/2-2,0,0,7); x.fill();
  const g=x.createRadialGradient(W/2,H*.4,8,W/2,H*.55,W*.5); g.addColorStop(0,'#2a62c4'); g.addColorStop(1,'#0b2252'); x.fillStyle=g; x.beginPath(); x.ellipse(W/2,H/2,W/2-16,H/2-14,0,0,7); x.fill();
  x.fillStyle='#eef2f7'; x.font='700 66px Arial,system-ui,sans-serif'; x.textAlign='center'; x.textBaseline='middle'; x.fillText('ST',W/2,H/2+4); }); }
/* a tail lamp built in 3D (traced from the photo of the real one): a thick red C with rounded edges, a chrome rim, a clear ribbed lens with a pink reflector and a bulb behind it.
   Photo points -> metres here; drawn with the outer side on the left, sgn = -1 flips it for the other lamp. */
function lamp3(W,H,sgn){ const g=new THREE.Group(), P=(a,b)=>new THREE.Vector2(sgn*(((a-40)/390-.5)*W),-(((b-150)/590)-.5)*H);
  const poly=pts=>{ const sh=new THREE.Shape(); pts.forEach((q,i)=>i?sh.lineTo(q.x,q.y):sh.moveTo(q.x,q.y)); return sh; }, curve=(a,b,c,d,e,f,n=8)=>{ const q=[]; for(let i=1;i<=n;i++){ const t=i/n, u=1-t; q.push(P(u*u*a+2*u*t*c+t*t*e,u*u*b+2*u*t*d+t*t*f)); } return q; };
  const outer=[P(40,235),...curve(40,235,40,150,125,150),P(330,158),P(372,262),P(418,690),...curve(418,690,420,725,380,728),P(300,734),...curve(300,734,170,730,120,640),...curve(120,640,40,560,40,235)];
  const lens=[P(162,278),P(366,272),P(384,430),P(414,690),P(398,716),P(334,712),P(190,562),P(160,556)];
  const cx=lens.reduce((q,v)=>q+v.x,0)/lens.length, cy=lens.reduce((q,v)=>q+v.y,0)/lens.length, grow=(k)=>lens.map(v=>new THREE.Vector2(cx+(v.x-cx)*k,cy+(v.y-cy)*k));
  const red=new THREE.MeshPhysicalMaterial({color:0x7d202b,roughness:.42,metalness:0,clearcoat:.3,clearcoatRoughness:.35,side:THREE.DoubleSide}), chrome=new THREE.MeshStandardMaterial({color:0xc9ced4,roughness:.35,metalness:.25,side:THREE.DoubleSide}),
    clear=new THREE.MeshPhysicalMaterial({color:0xc6c9d6,roughness:.2,metalness:0,clearcoat:1,clearcoatRoughness:.08,transparent:true,opacity:.35,side:THREE.DoubleSide}), rib=new THREE.MeshStandardMaterial({color:0x7c838c,roughness:.4,metalness:.2,transparent:true,opacity:.4}), pink=new THREE.MeshStandardMaterial({color:0xc98a86,roughness:.35,metalness:.2}), bulb=new THREE.MeshStandardMaterial({color:0xffb347,roughness:.3,emissive:0x331a00});
  const add=(geo,m,z)=>{ const o=new THREE.Mesh(geo,m); o.position.z=z||0; o.userData.added=true; g.add(o); return o; };
  const hs=poly(outer); hs.holes.push(new THREE.Path(lens)); add(new THREE.ExtrudeGeometry(poly(lens),{depth:.002,bevelEnabled:false}),new THREE.MeshStandardMaterial({color:0xc4c8d6,roughness:.3,metalness:.5,side:THREE.DoubleSide}),-.012);   /* the lamp's white back plate, seen through the lens */
  add(new THREE.ExtrudeGeometry(hs,{depth:.034,bevelEnabled:true,bevelThickness:.004,bevelSize:.0035,bevelSegments:3}),red,-.03);   /* the red housing, rounded at its edges */
  const rim=poly(grow(1.045)); rim.holes.push(new THREE.Path(grow(.985))); add(new THREE.ExtrudeGeometry(rim,{depth:.004,bevelEnabled:false}),chrome,.0105);   /* the chrome edge round the lens */
  add(new THREE.ExtrudeGeometry(poly(lens),{depth:.010,bevelEnabled:true,bevelThickness:.003,bevelSize:.002,bevelSegments:2}),clear,.003);   /* the clear lens, a little sunk into the red */
  const L=lens, y0=Math.min(...L.map(v=>v.y)), y1=Math.max(...L.map(v=>v.y)); for(let y=y0+.012;y<y1-.006;y+=.0085){ const xs=[]; for(let i=0;i<L.length;i++){ const a=L[i], b=L[(i+1)%L.length]; if((a.y-y)*(b.y-y)<0) xs.push(a.x+(b.x-a.x)*(y-a.y)/(b.y-a.y)); } if(xs.length<2) continue; const x0=Math.min(...xs)+.004, x1=Math.max(...xs)-.004, r=add(new THREE.CylinderGeometry(.0009,.0009,x1-x0,5),rib,.0175); r.rotation.z=Math.PI/2; r.position.set((x0+x1)/2,y,.0175); }   /* the ribs across the lens */
  const rf=P(262,350); add(new THREE.CircleGeometry(.024,24),pink,-.008).position.set(rf.x,rf.y,-.008);   /* the pink reflector */
  const bb=P(300,470); const bs=add(new THREE.SphereGeometry(.009,12,10),bulb,-.004); bs.position.set(bb.x,bb.y,-.004);
  return g; }
/* each tail lamp's own box, from its vertices */
function lamps(R,re){ const out={l:null,r:null}; R.updateMatrixWorld(true); const inv=new THREE.Matrix4().copy(R.matrixWorld).invert(), v=new THREE.Vector3(), M=new THREE.Matrix4();
  R.traverse(o=>{ if(!o.isMesh||!re.test(o.material&&o.material.name||'')) return; const p=o.geometry.attributes.position, d=p.normalized?SC[(p.array||p.data.array).constructor.name]||1:1; M.multiplyMatrices(inv,o.matrixWorld);
    for(let i=0;i<p.count;i++){ v.fromBufferAttribute(p,i); if(d!==1) v.divideScalar(d); v.applyMatrix4(M); const k=v.x>0?'l':'r', b=out[k]||(out[k]={x0:9,x1:-9,y0:9,y1:-9,z:9}); b.x0=Math.min(b.x0,v.x); b.x1=Math.max(b.x1,v.x); b.y0=Math.min(b.y0,v.y); b.y1=Math.max(b.y1,v.y); b.z=Math.min(b.z,v.z); } });
  return out; }
function apply(md,key){ const S=SPEC[key]; if(!S||md.rearLook||!md.g) return false; const R=md.g.children[0]&&md.g.children.find(c=>!c.isMesh)||md.g, G=new THREE.Group(); G.name='RearLook';
  const b=plane(S.bar.w,S.bar.h,barPic(),{roughness:.25,metalness:.2}); b.position.set(0,S.bar.y,S.bar.z); G.add(b);
  const q=plane(S.badge.w,S.badge.h,badgePic(),{roughness:.85,metalness:0,color:0xb8b8b8}); q.position.set(0,S.badge.y,S.badge.z); q.rotation.x=S.badge.tilt||0; G.add(q);
  const L=lamps(R,S.lamp); for(const k of ['l','r']){ const a=L[k]; if(!a||a.x1<a.x0) continue; const W=.215, H=.35, sg=k==='l'?1:-1, cx=k==='l'?a.x1-W/2+.025:a.x0+W/2-.025, zin=-2.468, zout=a.z-.003, ph=Math.atan((zout-zin)/W), m=lamp3(W,H,sg); m.position.set(cx,a.y1+.05-H/2,(zin+zout)/2+.02); m.rotation.y=Math.PI-sg*ph; G.add(m); }   /* the lid stands further back than the lamp's own face, so the lamp is tilted to run from in front of the lid on the inside to the lamp's corner on the outside */
  { const st=plane(.085,.043,stPic(),{roughness:.5,metalness:0}); st.position.set(-.62,.80,-2.47); G.add(st); }
  /* side(R,G,L): a red strip on the side was tried and looked like a flap, left out */
  R.add(G); md.rearLook=G; return true; }
/* each lamp wraps round onto the side of the car as a slim tapered red strip (jjcodesnow's side photo), laid on the body at the height of the lamp */
function side(R,G,L){ R.updateMatrixWorld(true); const meshes=[]; R.traverse(o=>{ if(o.isMesh&&!o.userData.added) meshes.push(o); }); const ray=new THREE.Raycaster(), hit=(sg,y,z)=>{ ray.set(new THREE.Vector3(sg*2.2,y,z),new THREE.Vector3(-sg,0,0)); const h=ray.intersectObjects(meshes,false)[0]; return h?Math.abs(h.point.x):null; };
  const mat=new THREE.MeshPhysicalMaterial({color:0x7d202b,roughness:.35,clearcoat:.7,clearcoatRoughness:.15,side:THREE.DoubleSide});
  for(const k of ['l','r']){ const a=L[k]; if(!a) continue; const sg=k==='l'?1:-1, z0=a.z-.02, yt=a.y1+.045, yb=a.y0-.065, pts=[[0,yt],[.135,yt-.03],[.105,yb+.09],[.018,yb]];   /* (forward from the rear edge, height) */
    const sh=new THREE.Shape(); pts.forEach((q,i)=>i?sh.lineTo(q[0],q[1]):sh.moveTo(q[0],q[1])); const g=new THREE.ShapeGeometry(sh), P=g.attributes.position;
    for(let i=0;i<P.count;i++){ const u=P.getX(i), v=P.getY(i), x=hit(sg,v,z0+u); P.setXYZ(i,(x==null?.99:x)*sg+sg*.004,v,z0+u); }   /* each corner dropped onto the body */
    g.computeVertexNormals(); const m=new THREE.Mesh(g,mat); m.userData.added=true; G.add(m); } }
function tick(){ const k=window.CARKEY, S=SPEC[k]; if(!S) return; const md=typeof MODELS!=='undefined'&&MODELS[k]; if(!md||!md.g) return; if(!md.rearLook) safe('rear look',()=>apply(md,k)); const G=md.rearLook; if(!G) return; const W=md.fpSwap; G.visible=!W||W.shut||!md.fpOpen; }
YD.onReady(()=>{ onTick(400,tick); });
window.REARLOOK={spec:SPEC,apply};
})();
