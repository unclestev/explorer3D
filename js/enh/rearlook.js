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
function lampPic(inner){ return tex(256,400,(x,W,H)=>{   /* seen from behind, drawn with the outer side on the left; inner = 1 when the middle of the car is to the right of the picture */
  if(inner<0){ x.translate(W,0); x.scale(-1,1); }
  const body=()=>{ x.beginPath(); x.moveTo(14,70); x.quadraticCurveTo(14,18,70,14); x.lineTo(222,26); x.quadraticCurveTo(244,30,244,60); x.lineTo(244,250); x.lineTo(96,384); x.quadraticCurveTo(70,396,40,386); x.quadraticCurveTo(12,372,14,330); x.closePath(); };
  body(); const g=x.createLinearGradient(0,0,W,H); g.addColorStop(0,'#d21a21'); g.addColorStop(.6,'#a70f15'); g.addColorStop(1,'#6e0a0e'); x.fillStyle=g; x.fill(); x.strokeStyle='#150506'; x.lineWidth=7; x.stroke();
  x.save(); x.beginPath(); x.moveTo(96,120); x.lineTo(226,120); x.lineTo(226,250); x.lineTo(110,356); x.quadraticCurveTo(90,370,78,352); x.lineTo(96,120); x.closePath();   /* the clear lens, inner and low */
  const l=x.createLinearGradient(96,120,226,356); l.addColorStop(0,'#e6d9d9'); l.addColorStop(1,'#b4a6a8'); x.fillStyle=l; x.fill(); x.strokeStyle='#3a1114'; x.lineWidth=5; x.stroke(); x.clip();
  x.strokeStyle='rgba(95,88,92,.8)'; x.lineWidth=3; for(let i=0;i<5;i++){ x.beginPath(); x.ellipse(170,225,18+i*20,26+i*26,0,0,7); x.stroke(); }
  x.fillStyle='#fff'; x.beginPath(); x.arc(168,228,16,0,7); x.fill(); x.fillStyle='rgba(255,170,60,.8)'; x.beginPath(); x.arc(168,228,7,0,7); x.fill(); x.restore(); }); }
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
  const L=lamps(R,S.lamp); for(const k of ['l','r']){ const a=L[k]; if(!a||a.x1<a.x0) continue; const W=.17, H=.28, cx=k==='l'?a.x1-W/2+.025:a.x0+W/2-.025, m=plane(W,H,lampPic(k==='l'?1:-1)); m.position.set(cx,a.y1+.045-H/2,a.z-.003); G.add(m); }
  R.add(G); md.rearLook=G; return true; }
function tick(){ const k=window.CARKEY, S=SPEC[k]; if(!S) return; const md=typeof MODELS!=='undefined'&&MODELS[k]; if(!md||!md.g) return; if(!md.rearLook) safe('rear look',()=>apply(md,k)); const G=md.rearLook; if(!G) return; const W=md.fpSwap; G.visible=!W||W.shut||!md.fpOpen; }
YD.onReady(()=>{ onTick(400,tick); });
window.REARLOOK={spec:SPEC,apply};
})();
