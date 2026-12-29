/* The back of the Explorer ST from jjcodesnow's photo of the rear (2026-12-28): clear inner lenses in the tail lamps, a silver bar above the plate with our own
   word on it ("EXPLORE", plain letters, not the maker's lettering), and the game's own blue oval badge (an "ST", no maker mark) where a maker's badge would be.
   Flat pictures laid on the file's own shapes, one set per car, made the first time the car is on the road and hidden while the lid is open (the lid is rebuilt then).
   window.REARLOOK = { spec, apply(md) } */
(()=>{
'use strict';
const {safe,onTick}=YD;
const SPEC={ explorer:{ bar:{y:1.17,w:.80,h:.090,z:-2.474}, badge:{y:1.268,w:.078,h:.049,z:-2.452,tilt:.45}, lamp:/^taillight$/i } };
const SC={Int8Array:127,Uint8Array:255,Int16Array:32767,Uint16Array:65535};
function tex(w,h,draw){ const c=document.createElement('canvas'); c.width=w; c.height=h; draw(c.getContext('2d'),w,h); const t=new THREE.CanvasTexture(c); t.anisotropy=4; return t; }
function rr(x,X,Y,W,H,r){ x.beginPath(); x.moveTo(X+r,Y); x.lineTo(X+W-r,Y); x.quadraticCurveTo(X+W,Y,X+W,Y+r); x.lineTo(X+W,Y+H-r); x.quadraticCurveTo(X+W,Y+H,X+W-r,Y+H); x.lineTo(X+r,Y+H); x.quadraticCurveTo(X,Y+H,X,Y+H-r); x.lineTo(X,Y+r); x.quadraticCurveTo(X,Y,X+r,Y); x.closePath(); }
function plane(w,h,map,o){ const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial(Object.assign({map,transparent:true,alphaTest:.04,roughness:.4,metalness:.2},o))); m.rotation.y=Math.PI; m.userData.added=true; m.renderOrder=2; return m; }   /* turned to face the back */
function lampPic(inner){ return tex(256,160,(x,W,H)=>{   /* seen from behind; inner = the side toward the middle of the car, 1 = right of the picture */
  const X0=inner>0?.30:.06, X1=inner>0?.94:.70;
  x.fillStyle='rgba(214,206,208,.86)'; rr(x,W*X0,H*.26,W*(X1-X0),H*.66,10); x.fill();
  x.strokeStyle='rgba(60,20,22,.9)'; x.lineWidth=5; rr(x,W*X0,H*.26,W*(X1-X0),H*.66,10); x.stroke();
  x.strokeStyle='rgba(120,110,110,.55)'; x.lineWidth=2; for(let i=1;i<6;i++){ const u=W*(X0+(X1-X0)*i/6); x.beginPath(); x.moveTo(u,H*.36); x.lineTo(u,H*.90); x.stroke(); }
  x.fillStyle='rgba(255,255,255,.95)'; x.beginPath(); x.arc(W*(X0+X1)/2,H*.62,H*.10,0,7); x.fill(); }); }
function barPic(){ return tex(1024,112,(x,W,H)=>{
  const g=x.createLinearGradient(0,0,0,H); g.addColorStop(0,'#f1f3f5'); g.addColorStop(.45,'#b8bcc2'); g.addColorStop(.55,'#8d9299'); g.addColorStop(1,'#d6d9dd'); x.fillStyle=g; rr(x,2,2,W-4,H-4,H*.42); x.fill();
  x.strokeStyle='rgba(40,42,46,.55)'; x.lineWidth=3; rr(x,2,2,W-4,H-4,H*.42); x.stroke();
  const K=2.1; x.save(); x.scale(K,1); x.font='700 62px Arial,system-ui,sans-serif'; x.textAlign='center'; x.textBaseline='middle'; const t='EXPLORE', sp=7; let w=0; for(const ch of t) w+=x.measureText(ch).width+sp; let u=(W/K-w+sp)/2;   /* wide letters across most of the bar, like the photo */
  for(const ch of t){ const cw=x.measureText(ch).width; x.fillStyle='rgba(255,255,255,.75)'; x.fillText(ch,u+cw/2+1,H/2+4); x.fillStyle='#55585d'; x.fillText(ch,u+cw/2,H/2+2); u+=cw+sp; } x.restore(); }); }
function badgePic(){ return tex(256,160,(x,W,H)=>{
  const r=x.createLinearGradient(0,0,0,H); r.addColorStop(0,'#f2f4f7'); r.addColorStop(.5,'#9aa0a8'); r.addColorStop(1,'#d9dce0'); x.fillStyle=r; x.beginPath(); x.ellipse(W/2,H/2,W/2-2,H/2-2,0,0,7); x.fill();
  const g=x.createRadialGradient(W/2,H*.4,8,W/2,H*.55,W*.5); g.addColorStop(0,'#2a62c4'); g.addColorStop(1,'#0b2252'); x.fillStyle=g; x.beginPath(); x.ellipse(W/2,H/2,W/2-16,H/2-14,0,0,7); x.fill();
  x.fillStyle='#eef2f7'; x.font='700 66px Arial,system-ui,sans-serif'; x.textAlign='center'; x.textBaseline='middle'; x.fillText('ST',W/2,H/2+4); }); }
/* each tail lamp's own box, from its vertices */
function lamps(R,re){ const out={l:null,r:null}; R.updateMatrixWorld(true); const inv=new THREE.Matrix4().copy(R.matrixWorld).invert(), v=new THREE.Vector3(), M=new THREE.Matrix4();
  R.traverse(o=>{ if(!o.isMesh||!re.test(o.material&&o.material.name||'')) return; const p=o.geometry.attributes.position, d=p.normalized?SC[(p.array||p.data.array).constructor.name]||1:1; M.multiplyMatrices(inv,o.matrixWorld);
    for(let i=0;i<p.count;i++){ v.fromBufferAttribute(p,i); if(d!==1) v.divideScalar(d); v.applyMatrix4(M); const k=v.x>0?'l':'r', b=out[k]||(out[k]={x0:9,x1:-9,y0:9,y1:-9,z:9}); b.x0=Math.min(b.x0,v.x); b.x1=Math.max(b.x1,v.x); b.y0=Math.min(b.y0,v.y); b.y1=Math.max(b.y1,v.y); b.z=Math.min(b.z,v.z); } });
  return out; }
function apply(md,key){ const S=SPEC[key]; if(!S||md.rearLook||!md.g) return false; const R=md.g.children[0]&&md.g.children.find(c=>!c.isMesh)||md.g, G=new THREE.Group(); G.name='RearLook';
  const b=plane(S.bar.w,S.bar.h,barPic(),{roughness:.3,metalness:.6}); b.position.set(0,S.bar.y,S.bar.z); G.add(b);
  const q=plane(S.badge.w,S.badge.h,badgePic(),{roughness:.3,metalness:.3}); q.position.set(0,S.badge.y,S.badge.z); q.rotation.x=S.badge.tilt||0; G.add(q);
  const L=lamps(R,S.lamp); for(const k of ['l','r']){ const a=L[k]; if(!a||a.x1<a.x0) continue; const w=a.x1-a.x0, h=a.y1-a.y0, m=plane(w,h,lampPic(k==='l'?1:-1)); m.position.set((a.x0+a.x1)/2,(a.y0+a.y1)/2,a.z-.003); G.add(m); }
  R.add(G); md.rearLook=G; return true; }
function tick(){ const k=window.CARKEY, S=SPEC[k]; if(!S) return; const md=typeof MODELS!=='undefined'&&MODELS[k]; if(!md||!md.g) return; if(!md.rearLook) safe('rear look',()=>apply(md,k)); const G=md.rearLook; if(!G) return; const W=md.fpSwap; G.visible=!W||W.shut||!md.fpOpen; }
YD.onReady(()=>{ onTick(400,tick); });
window.REARLOOK={spec:SPEC,apply};
})();
