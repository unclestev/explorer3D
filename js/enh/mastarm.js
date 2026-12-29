/* Traffic signals on a pole with a mast arm over the road (jjcodesnow 2026-12-28, two photos): yellow backplates round black three-lamp heads.
   - Downtown Oswego (Washington St, Main St, Harrison St): the black pole and arm, two heads and a regulatory "no left turn" sign on the arm (photo 1).
   - Everywhere else: a gray pole and a long gray arm with three heads (photo 2).
   One signal = a few merged meshes (pole+arm, housings, backplates, lamps by colour, sign), no matter how many heads. Lamp materials are shared: one set per phase,
   changed once a frame by MAST.tick (js/enh/signs.js calls it with the light cycle and the night dimming).
   Local frame of a signal: +z the face (toward whoever drives up to it), the road lies toward -x from the pole.
   window.MAST = { make(o, lat, lng), tick(f, phases), downtown(lat, lng), mats } */
(()=>{
'use strict';
const D2R=Math.PI/180, CENTRE=[41.6828,-88.3515], RADIUS=380;   /* downtown Oswego: Washington St between Main St and Harrison St */
const downtown=(lat,lng)=>Math.hypot((lng-CENTRE[1])*111320*Math.cos(lat*D2R),(lat-CENTRE[0])*111320)<RADIUS;
let M=null;
function mats(){ if(M) return M; const mb=c=>new THREE.MeshBasicMaterial(c);
  const tex=(w,h,draw)=>{ const c=document.createElement('canvas'); c.width=w; c.height=h; draw(c.getContext('2d'),w,h); const t=new THREE.CanvasTexture(c); t.anisotropy=4; return t; };
  const sign=tex(128,128,(x,w,h)=>{   /* a regulatory sign: no left turn */
    x.fillStyle='#fff'; x.beginPath(); x.moveTo(14,4); x.lineTo(114,4); x.quadraticCurveTo(124,4,124,14); x.lineTo(124,114); x.quadraticCurveTo(124,124,114,124); x.lineTo(14,124); x.quadraticCurveTo(4,124,4,114); x.lineTo(4,14); x.quadraticCurveTo(4,4,14,4); x.fill();
    x.strokeStyle='#111'; x.lineWidth=9; x.lineCap=x.lineJoin='round'; x.beginPath(); x.moveTo(72,100); x.lineTo(72,58); x.quadraticCurveTo(72,40,54,40); x.lineTo(40,40); x.stroke(); x.beginPath(); x.moveTo(54,24); x.lineTo(36,40); x.lineTo(54,56); x.stroke();
    x.strokeStyle='#c8102e'; x.lineWidth=11; x.beginPath(); x.arc(64,64,46,0,7); x.stroke(); x.beginPath(); x.moveTo(94,34); x.lineTo(34,94); x.stroke(); });
  M={gray:mb({color:0x8b949e}), black:mb({color:0x15171a}), head:mb({color:0x14171b}), yel:mb({color:0xf2c200}), sign:mb({map:sign,side:THREE.DoubleSide}),
    lamp:{r:[0xff2a1a,0x3a0d0b],y:[0xffb21a,0x3a2a0b],g:[0x22e07a,0x0b2e1a]}, lampS:[0,1].map(()=>({r:mb({color:0}),y:mb({color:0}),g:mb({color:0})}))};
  M.tick=(f,ph)=>{ M.gray.color.setRGB(.55*f,.58*f,.62*f); M.black.color.setRGB(.085*f,.09*f,.1*f); M.yel.color.setRGB(.95*f,.76*f,0); M.sign.color.setScalar(f); M.f=f; for(const m of M.names) m.color.setScalar(f);
    for(let i=0;i<2;i++) for(const c of ['r','y','g']) M.lampS[i][c].color.setHex(M.lamp[c][c===ph[i]?0:1]); };
  M.names=new Set(); M.tick(1,['g','r']); return M; }
const BOX=new THREE.BoxGeometry(1,1,1), CYL=new THREE.CylinderGeometry(1,1,1,10), CIRC=new THREE.CircleGeometry(1,16), PLN=new THREE.PlaneGeometry(1,1), TMP=new THREE.Matrix4(), Q=new THREE.Quaternion(), V=new THREE.Vector3(), S=new THREE.Vector3(), E=new THREE.Euler();
function put(list,geo,sx,sy,sz,x,y,z,rz){ E.set(0,0,rz||0); Q.setFromEuler(E); TMP.compose(V.set(x,y,z),Q,S.set(sx,sy,sz)); list.push([geo,TMP.clone()]); }
function merged(list,mat,g){ if(!list.length) return; let n=0; for(const [geo] of list) n+=(geo.index?geo.index.count:geo.attributes.position.count); const P=new Float32Array(n*3), N=new Float32Array(n*3), U=new Float32Array(n*2); let o=0; const v=new THREE.Vector3(), nm=new THREE.Matrix3();
  for(const [geo,m] of list){ nm.getNormalMatrix(m); const ix=geo.index, pos=geo.attributes.position, nor=geo.attributes.normal, uv=geo.attributes.uv, cnt=ix?ix.count:pos.count;
    for(let i=0;i<cnt;i++){ const k=ix?ix.getX(i):i; v.fromBufferAttribute(pos,k).applyMatrix4(m); P[o*3]=v.x; P[o*3+1]=v.y; P[o*3+2]=v.z; v.fromBufferAttribute(nor,k).applyMatrix3(nm).normalize(); N[o*3]=v.x; N[o*3+1]=v.y; N[o*3+2]=v.z; if(uv){ U[o*2]=uv.getX(k); U[o*2+1]=uv.getY(k); } o++; } }
  const b=new THREE.BufferGeometry(); b.setAttribute('position',new THREE.BufferAttribute(P,3)); b.setAttribute('normal',new THREE.BufferAttribute(N,3)); b.setAttribute('uv',new THREE.BufferAttribute(U,2)); const me=new THREE.Mesh(b,mat); me.userData.mast=true; g.add(me); }
/* o = the signal's record (o.ph = which phase it follows); returns the group, standing at the pole's foot */
function nameTex(names){ const k=names.join('|'); NT=NT||new Map(); let t=NT.get(k); if(t) return t;
  const c=document.createElement('canvas'); c.width=512; c.height=128; const x=c.getContext('2d'); x.fillStyle='#0b6b3a'; x.fillRect(0,0,512,128); x.strokeStyle='#fff'; x.lineWidth=5; x.strokeRect(5,5,502,118);
  x.fillStyle='#fff'; x.textBaseline='middle'; const fit=(txt,max)=>{ let f=44; x.font='bold '+f+'px Arial,sans-serif'; while(x.measureText(txt).width>max&&f>16){ f-=2; x.font='bold '+f+'px Arial,sans-serif'; } };
  x.textAlign='left'; fit('\u2190 '+names[0],480); x.fillText('\u2190 '+names[0],22,40); x.textAlign='right'; fit(names[1]+' \u2192',480); x.fillText(names[1]+' \u2192',490,92);
  t=new THREE.CanvasTexture(c); t.anisotropy=4; NT.set(k,t); return t; }
let NT=null;
function make(o,lat,lng,names){ const m=mats(), black=downtown(lat,lng), g=new THREE.Group();
  const pole=[], head=[], back=[], lamp={r:[],y:[],g:[]}, sign=[], ARM=black?6.1:6.4, LEN=black?6.6:9.2;
  put(pole,CYL,.14,ARM+.2,.14,0,(ARM+.2)/2,0);   /* the pole */
  put(pole,CYL,.075,LEN,.075,-LEN/2,ARM,0,Math.PI/2);   /* the arm, out over the road */
  put(pole,CYL,.17,.5,.17,0,.25,0);   /* its footing */
  const xs=black?[-1.1,-5.3]:[-2.5,-5.3,-8.1];
  const ZO=.2;   /* heads sit on the arm's front, bolted to it: no hanging */
  for(const x of xs){ const cy=black?ARM-.05:ARM-.42; put(head,BOX,.36,1.2,.26,x,cy,ZO); put(back,BOX,.58,1.48,.022,x,cy,ZO-.125);
    [['r',.4],['y',0],['g',-.4]].forEach(([c,dy])=>{ put(lamp[c],CIRC,.1,.1,1,x,cy+dy,ZO+.135); put(head,BOX,.25,.018,.16,x,cy+dy+.115,ZO+.2); }); }
  if(black) put(sign,PLN,.58,.58,1,-3.2,ARM-.05,ZO-.02);
  let nsign=null; if(names&&names[0]&&names[1]){ const sx=black?-7.5:-10.4; nsign=new THREE.Mesh(PLN.clone(),new THREE.MeshBasicMaterial({map:nameTex(names),side:THREE.FrontSide})); mats().names.add(nsign.material); nsign.material.color.setScalar(M.f||1); nsign.scale.set(2.3,.58,1); nsign.position.set(sx,ARM,ZO-.02);   /* on the arm's end, facing the same way as the lights */ nsign.userData.mastName=true;   /* (no sign at the arm's end any more) */
    const ps=new THREE.Mesh(PLN.clone(),nsign.material); ps.scale.set(1.6,.4,1); ps.position.set(0,ARM-1.3,.155); ps.userData.mastName=true; g.add(ps); }   /* and one on the pole itself, going up it */
  merged(pole,black?m.black:m.gray,g); merged(head,m.head,g); merged(back,m.yel,g); for(const c of ['r','y','g']) merged(lamp[c],m.lampS[o.ph?1:0][c],g); if(sign.length) merged(sign,m.sign,g);
  g.userData.mastStyle=black?'black':'gray'; return g; }
window.MAST={drop:m=>{ if(M) M.names.delete(m); },make,tick:(f,ph)=>mats().tick(f,ph),downtown,mats};
})();
