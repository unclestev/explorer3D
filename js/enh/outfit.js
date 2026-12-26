/* A hoodie, sweatpants and shorts for the player (jjcodesnow 2026-12-26: "make it so I can change my outfit"). No brand names or logos; the badges for the chest are our own.
   The person model wears a long-sleeved shirt and jeans. Here that same body is let out a little (fleece hangs looser), gathered at the cuffs,
   the hem and the ankles, and painted again as fleece; the hood, its cords and the shorts' legs are pieces of their own. Bare legs under shorts
   are the jeans drawn in to a leg, painted as skin, with white socks. js/enh/player.js calls body() while it dresses the figure.
   The model's own space: x = his left, y = back (the face is at minus), z = up, metres; the picture is 1024 square (u across, v down).
   window.OUTFIT = {on(o), body(...), SETS} */
(()=>{
'use strict';
const N=1024, clamp=(v,a,b)=>v<a?a:v>b?b:v, mix=(a,b,t)=>a+(b-a)*t, sm=(a,b,v)=>{ const t=clamp((v-a)/(b-a),0,1); return t*t*(3-2*t); }, rgb=h=>[(h>>16)&255,(h>>8)&255,h&255];
const hash=(x,y)=>{ let h=(x*374761393+y*668265263)|0; h=Math.imul(h^(h>>>13),1274126177); return ((h^(h>>>16))>>>0)/4294967296; };
const TOP=0xad3735, PANTS=0x1c2430, SKIN=[205,150,113], HEM=246;                  /* HEM: how far down the leg's picture the shorts go (just above the knee) */
/* one tap for a whole outfit (the Clothes tab) */
const SETS=[['As made',{topK:'shirt',legK:'jeans',top:null,pants:null}],['Light gray, shorts',{topK:'hoodie',legK:'shorts',top:0xd6d7d3,pants:0xd6d7d3}],
  ['Gray sweatsuit',{topK:'hoodie',legK:'sweats',top:0xa9abb1,pants:0xa9abb1}],['Black sweatsuit',{topK:'hoodie',legK:'sweats',top:0x1c1d20,pants:0x1c1d20}],['Tan sweatsuit',{topK:'hoodie',legK:'sweats',top:0xcbb397,pants:0xcbb397}]];
const on=o=>o.topK==='hoodie'||o.legK==='sweats'||o.legK==='shorts';
const isLeg=(u,v)=>v<498&&(u<309||u>716);

/* ---------- the shape ---------- */
function shape(src,o,shorts){
  const g=src.clone(), P=g.attributes.position=src.attributes.position.clone(), U=src.attributes.uv, M=src.attributes.normal, n=P.count, hood=o.topK==='hoodie', at=new Map(), ks=[];
  for(let i=0;i<n;i++){ const k=Math.round(P.getX(i)*2e4)+','+Math.round(P.getY(i)*2e4)+','+Math.round(P.getZ(i)*2e4); ks.push(k); let q=at.get(k); if(!q) at.set(k,q={n:[0,0,0],leg:0,c:0}); q.n[0]+=M.getX(i); q.n[1]+=M.getY(i); q.n[2]+=M.getZ(i); q.c++; q.leg+=P.getZ(i)<1&&isLeg(U.getX(i)*N,U.getY(i)*N)?1:0; }
  /* the middle of each leg, slice by slice */
  const mid=[[],[]], cut=z=>clamp(z/.06,0,11.999);
  for(let i=0;i<n;i++) if(isLeg(U.getX(i)*N,U.getY(i)*N)&&P.getZ(i)<.76){ const s=P.getX(i)>0?1:0, c=cut(P.getZ(i)); for(const b of [Math.floor(c)-1,Math.floor(c),Math.floor(c)+1]){ if(b<0) continue; const m=mid[s][b]||(mid[s][b]=[9,-9,9,-9]); m[0]=Math.min(m[0],P.getX(i)); m[1]=Math.max(m[1],P.getX(i)); m[2]=Math.min(m[2],P.getY(i)); m[3]=Math.max(m[3],P.getY(i)); } }
  const axis=(s,z)=>{ const c=cut(z), a=mid[s][Math.floor(c)]||[0,0,0,0], b=mid[s][Math.min(11,Math.floor(c)+1)]||a, t=c%1; return [mix(a[0]+a[1],b[0]+b[1],t)/2,mix(a[2]+a[3],b[2]+b[3],t)/2]; };
  /* the chest beside the shirt's button strip, by height: the strip is pressed flat onto it under a hoodie */
  const flat=[]; if(hood) for(let i=0;i<n;i++){ const a=Math.abs(P.getX(i)), z=P.getZ(i); if(P.getY(i)<-.02&&a>.040&&a<.115&&z>1.15&&z<1.52) flat.push([z,P.getY(i)+(a*a)*1.6]); }
  const chestAt=z=>{ let w=0, y=0; for(const [a,b] of flat){ const k=Math.exp(-Math.pow((a-z)/.028,2)); w+=k; y+=k*b; } return w>1e-3?y/w:null; }, MM=hood?(g.attributes.normal=M.clone()):M;
  /* his left sleeve (x below 0 here) is rolled up on the model: from the elbow on it takes the other arm's thickness, slice by slice */
  const arm=[[],[]], bin=a=>clamp((a-.30)/.025,0,8.999); if(hood) for(const pass of [0,1]) for(let i=0;i<n;i++){ const a=Math.abs(P.getX(i)); if(P.getZ(i)<1||a<.27||a>.53) continue; const A=arm[P.getX(i)>0?1:0], c=bin(a); for(const b of [Math.floor(c),Math.floor(c)+1]){ const m=A[b]||(A[b]={y0:9,y1:-9,z0:9,z1:-9,r:0,n:0});
      if(!pass){ m.y0=Math.min(m.y0,P.getY(i)); m.y1=Math.max(m.y1,P.getY(i)); m.z0=Math.min(m.z0,P.getZ(i)); m.z1=Math.max(m.z1,P.getZ(i)); } else { const d=Math.hypot(P.getY(i)-(m.y0+m.y1)/2,P.getZ(i)-(m.z0+m.z1)/2); m.r+=d; m.n++; } } }
  const slice=(s,a)=>{ const c=bin(a), t=c%1, f=k=>arm[s][k]||arm[s][Math.floor(c)]||null, p=f(Math.floor(c)), q=f(Math.floor(c)+1); return p&&q&&p.n?[mix(p.y0+p.y1,q.y0+q.y1,t)/2,mix(p.z0+p.z1,q.z0+q.z1,t)/2,mix(p.r/p.n,q.r/(q.n||1),t)]:null; };
  for(let i=0;i<n;i++){ const q=at.get(ks[i]), L=Math.hypot(...q.n)||1, nx=q.n[0]/L, ny=q.n[1]/L, nz=q.n[2]/L; let x=P.getX(i), y=P.getY(i), z=P.getZ(i), off=0; const leg=q.leg*2>q.c, ax=Math.abs(x), s=x>0?1:0;
    if(leg){
      const toward=(r,k)=>{ const c=axis(s,z), dx=x-c[0], dy=y-c[1], d=Math.hypot(dx,dy)||1e-5, w=mix(d,r,k)/d; x=c[0]+dx*w; y=c[1]+dy*w; };
      if(shorts) off=.016*sm(.90,.80,z)+.030*sm(.80,.50,z);
      else if(o.legK==='shorts'){ if(z<.62){ const r=z<.10?.040:z<.34?mix(.040,.057,sm(.10,.30,z)):mix(.057,.066,sm(.34,.50,z)); toward(r,sm(.62,.50,z)*.92); if(z<.10) z=mix(z,.10,.8); } else off=-.004; }
      else if(o.legK==='sweats'){ if(z<.13){ toward(z<.085?.050:mix(.050,.074,sm(.085,.13,z)),.9); z=Math.max(z,.062); } else off=.026*sm(.88,.68,z)+.010*sm(.36,.18,z); }
      if(hood&&z>.84&&!shorts) off-=.004; }
    else if(hood&&z>.86&&ax<.53){
      if(ax>.215){ off=.017+.012*sm(.22,.30,ax)+.007*sm(.34,.44,ax)*sm(.485,.455,ax)-.028*sm(.462,.490,ax); if(x<0&&ax>.31){ const me=slice(0,ax), you=slice(1,ax); if(me&&you){ const w=sm(.31,.35,ax)*sm(.512,.492,ax), dy=y-me[0], dz=z-me[1], d=Math.hypot(dy,dz)||1e-5, k=mix(1,(you[2]+off)/d,w); P.setXYZ(i,x+nx*off*(1-w),mix(y+ny*off,me[0]+dy*k,w),mix(z+nz*off,me[1]+dz*k,w)); continue; } } off*=sm(.515,.498,ax); }
      else { off=.019+.017*sm(1.42,1.28,z)+.014*sm(.94,.99,z)*sm(1.14,1.02,z)-.022*sm(.965,.925,z); off=mix(off,.004,Math.max(sm(1.46,1.53,z)*sm(.13,.08,ax),sm(1.42,1.45,z)*sm(.12,.09,ax)*sm(0,-.03,y)));
        if(ax<.040&&y<-.02&&z>1.24&&z<1.52){ const c=chestAt(z); if(c!=null){ const w=sm(1.24,1.265,z)*sm(1.52,1.505,z)*sm(.040,.030,ax), u=c-ax*ax*1.6; y=mix(y,u,w)+.026*sm(1.415,1.445,z); const e=chestAt(z+.02), t=e==null?0:(e-c)/.02, l=Math.hypot(1,t); MM.setXYZ(i,mix(MM.getX(i),x*3.2,w),mix(MM.getY(i),-1/l,w),mix(MM.getZ(i),t/l,w)); P.setXYZ(i,x,y-off,z); continue; } } } }
    P.setXYZ(i,x+nx*off,y+ny*off,z+nz*off); }
  if(shorts){ const I=src.index, keep=[]; for(let f=0;f<I.count;f+=3){ const t=[I.getX(f),I.getX(f+1),I.getX(f+2)]; if(t.every(i=>isLeg(U.getX(i)*N,U.getY(i)*N))) keep.push(...t); } g.setIndex(keep); }
  return g; }

/* ---------- the paint ---------- */
function blur(d,r){ const a=new Float32Array(N*N), b=new Float32Array(N*N); for(let i=0;i<N*N;i++) a[i]=.3*d[i*4]+.59*d[i*4+1]+.11*d[i*4+2];
  const pass=(s,t,st,ln)=>{ for(let j=0;j<N;j++){ let sum=0; const o=j*ln; for(let k=-r;k<=r;k++) sum+=s[o+clamp(k,0,N-1)*st]; for(let i=0;i<N;i++){ t[o+i*st]=sum/(2*r+1); sum+=s[o+Math.min(N-1,i+r+1)*st]-s[o+Math.max(0,i-r)*st]; } } };
  pass(a,b,1,N); pass(b,a,N,1); return a; }
/* fleece: soft folds, a melange of lighter and darker threads (plain to see on gray, hardly on black) */
const thread=(x,y,c)=>1+((hash(x>>1,y>>2)-.5)*.075+(hash(x,y)-.5)*.055)*(c[0]+c[1]+c[2]>240?1:.55);
const seam=(d,w)=>1-.26*Math.exp(-(d*d)/(w*w));
function pocket(u,v){ /* the front pocket: how far this point is from its outline (big = nowhere near) */
  const x=Math.abs(u-512), top=704, mid=752, low=806, hw=46, bw=76; if(v<top-12||v>low+8||x>bw+10) return 99;
  const side=v<mid?mix(hw,bw,(v-top)/(mid-top)):bw; let r=Math.abs(x-side); if(x<=hw+2) r=Math.min(r,Math.abs(v-top)); if(x<=bw) r=Math.min(r,Math.abs(v-low)); return r; }
function paint(src,o,shorts,api){
  const id=api.pixels(src.image), d=id.data, soft=blur(d,6), hood=o.topK==='hoodie', soft_=o.legK!=='jeans', tc=rgb(o.top==null?TOP:o.top), pc=rgb(o.pants==null?PANTS:o.pants), sk=o.skin==null?SKIN:rgb(o.skin);
  const put=(i,c,m)=>{ d[i]=c[0]*m; d[i+1]=c[1]*m; d[i+2]=c[2]*m; };
  for(let y=0;y<N;y++) for(let x=0;x<N;x++){ const i=(y*N+x)*4, r=d[i], g=d[i+1], b=d[i+2], l=soft[y*N+x]; d[i+3]=255;
    const hi=Math.max(r,g,b), lo=Math.min(r,g,b), red=hi>5&&r===hi&&(hi-lo)/hi>.52&&(g-b)/(hi-lo)<.24;
    if(soft_&&isLeg(x,y)&&!(red&&y>440)){
      const f=clamp(1+.34*(l/50-1),.80,1.16);
      if(shorts){ d[i+3]=y<HEM?255:0; let m=f*thread(x,y,pc); m*=seam(y-(HEM-13),1.6); put(i,pc,Math.min(m,1.2)); continue; }
      if(o.legK==='shorts'){ if(y<190){ put(i,pc,f); continue; } if(y>404){ const w=(x%5<2?.90:.98)*seam(y-408,2); put(i,[232,232,228],w); continue; }      /* socks */
        put(i,sk,(.93+.10*sm(420,250,y))*(1+(hash(x,y)-.5)*.05+(hash(x>>3,y>>3)-.5)*.03)); continue; }
      let m=f*thread(x,y,pc); if(y>418) m*=(x%6<2?.88:1)*seam(y-419,2); put(i,pc,m); continue; }
    if(!hood) continue;
    const bare=y>716&&y<860&&(x<232||x<268&&r===hi&&(hi-lo)/(hi||1)>.2);
    const body=x>309&&x<716&&y>28&&y<900&&!(y>862&&(x<330||x>690));
    if(!red&&!bare&&!(body&&hi>5&&y<862)) continue;
    let k=l; if(body&&x>452&&x<572&&y>420&&y<690) k=mix(l,78,sm(452,478,x)*sm(572,546,x)*sm(420,440,y)*sm(690,655,y));                 /* the shirt's buttons: gone */
    if(bare) k=78; let m=clamp(1+.42*(k/80-1),.74,1.14)*thread(x,y,tc);
    if(body){ if(y>826||y<108) m*=(x%6<2?.90:1); m*=seam(Math.min(Math.abs(y-826),Math.abs(y-108)),2); if(y>600) m*=seam(pocket(x,y),1.7); }
    else if(y>800) m*=(x%6<2?.88:1)*seam(y-801,2);
    put(i,tc,m); }
  return api.texture(id,src); }

/* ---------- the hood, lying on his back, and its cords: x right, y up, z back, like the hats ---------- */
let CLOTH=null;
function cloth(){ if(CLOTH) return CLOTH; const c=document.createElement('canvas'); c.width=c.height=128; const x=c.getContext('2d'), im=x.createImageData(128,128); for(let j=0;j<128;j++) for(let i=0;i<128;i++){ const v=clamp(238*thread(i,j,[255,255,255]),0,255), k=(j*128+i)*4; im.data[k]=im.data[k+1]=im.data[k+2]=v; im.data[k+3]=255; } x.putImageData(im,0,0);
  CLOTH=new THREE.CanvasTexture(c); CLOTH.encoding=THREE.LinearEncoding; CLOTH.wrapS=CLOTH.wrapT=THREE.RepeatWrapping; CLOTH.repeat.set(3,1.5); return CLOTH; }
function hoodOf(o,geo,api,out){
  const c=o.top==null?TOP:o.top, m=api.mat(c,{side:THREE.DoubleSide,roughness:.95,map:cloth()}), dark=api.mat(new THREE.Color(c).multiplyScalar(.72).getHex(),{side:THREE.DoubleSide,roughness:.95});
  const B=[[.062,1.500],[.072,1.548],[.092,1.572],[.124,1.560],[.150,1.510],[.152,1.440],[.128,1.372],[.090,1.350]], F=[[.066,1.470],[.072,1.502],[.084,1.514],[.100,1.508],[.112,1.488],[.116,1.462],[.112,1.440],[.100,1.428]];
  const at=(u,t)=>{ const a=(u-.5)*2*Math.PI, w=Math.pow(sm(-1.02,.95,Math.cos(a)),1.25), k=t*(B.length-1), i=Math.min(B.length-2,Math.floor(k)), f=k-i, e=f*f*(3-2*f)*.5+f*.5, r=mix(mix(F[i][0],F[i+1][0],e),mix(B[i][0],B[i+1][0],e),w), y=mix(mix(F[i][1],F[i+1][1],e),mix(B[i][1],B[i+1][1],e),w), s=Math.sin(a), q=Math.cos(a), front=sm(.2,-1,q);
    return [s*r*mix(1.18,1.02,front),y-.030*front*front,.012+q*r*(q<0?1.16:1)-.004*front]; };
  out.add(new THREE.Mesh(api.sheet(48,20,at),m));
  /* its edge, a thicker roll along the opening */
  const rim=[]; for(let i=0;i<=40;i++){ const p=at(i/40,.27); rim.push(p); } out.add(api.tube(rim,.0055,m,80));
  /* cords from the front of the hood down the chest, lying on the cloth */
  const P=geo.attributes.position, chest=(x,y)=>{ let best=9, z=-.12; for(let i=0;i<P.count;i++){ const a=P.getX(i)+x, b=P.getZ(i)-y, f=P.getY(i); if(f>-.01||Math.abs(P.getX(i))>.12) continue; const D=a*a+b*b; if(D<best){ best=D; z=f; } } return z; };
  for(const s of [-1,1]){ const pts=[], z=[1.440,1.40,1.35,1.30,1.265].map(y=>chest(s*.034,y)); [1.440,1.40,1.35,1.30,1.265].forEach((y,i)=>{ const zz=(z[Math.max(0,i-1)]+z[i]+z[Math.min(4,i+1)])/3; pts.push([s*(.030+.005*i/4),y,zz-.010]); }); out.add(api.tube(pts,.0030,dark,28));
    const e=new THREE.Mesh(new THREE.SphereGeometry(.0052,8,6),dark); e.position.set(...pts[4]); e.scale.y=1.5; out.add(e); } }

/* a badge on the hoodie's chest and the same one on the left leg of the sweatpants or shorts, our own designs: light on dark cloth, dark on light, with one bright color */
const CHEST=[566,590,.76,.74], LEG={sweats:[820,164,.72,.75],shorts:[822,202,.62,.72]};      /* where on the picture: middle, then width and height */
function badge(x,kind,c,at){ const light=c[0]*.3+c[1]*.59+c[2]*.11>120, ink=light?'#1d2430':'#f2f1ec', gap=light?'#f2f1ec':'#1d2430'; x.save(); x.translate(at[0],at[1]); x.scale(at[2],at[3]); x.lineJoin=x.lineCap='round';
  const disc=()=>{ x.fillStyle=ink; x.beginPath(); x.arc(0,0,29,0,7); x.fill(); x.strokeStyle=gap; x.lineWidth=1.8; x.beginPath(); x.arc(0,0,25,0,7); x.stroke(); };
  if(kind==='road'){ disc(); x.save(); x.beginPath(); x.arc(0,0,23.5,0,7); x.clip(); x.fillStyle='#e8842c'; x.beginPath(); x.arc(0,-3,10,0,7); x.fill(); x.fillStyle='#4f8a5b'; x.fillRect(-26,-2,52,30); x.fillStyle=gap; x.beginPath(); x.moveTo(-3,-2); x.lineTo(3,-2); x.lineTo(17,26); x.lineTo(-17,26); x.fill(); x.fillStyle=ink; for(const [y,h,w] of [[2,3,.9],[8,5,1.5],[16,7,2.4]]) x.fillRect(-w,y,2*w,h); x.restore(); }
  else if(kind==='bolt'){ disc(); x.fillStyle='#f2c230'; x.beginPath(); for(const [a,b] of [[5,-20],[-11,3],[-2,3],[-6,20],[11,-5],[1,-5]]) x.lineTo(a,b); x.closePath(); x.fill(); }
  else if(kind==='star'){ disc(); x.fillStyle='#e04a3a'; x.beginPath(); for(let i=0;i<10;i++){ const r=i%2?7.5:18, a=-Math.PI/2+i*Math.PI/5; x.lineTo(r*Math.cos(a),r*Math.sin(a)); } x.closePath(); x.fill(); }
  else if(kind==='yd'){ x.fillStyle=ink; x.font='900 italic 44px system-ui,sans-serif'; x.textAlign='center'; x.fillText('YD',0,12); x.fillStyle='#e8842c'; x.fillRect(-27,18,54,5); }
  x.restore(); }

/* ---------- onto the figure ---------- */
function body(J,mesh,o,order,api){
  const mt=mesh.material, src=mt.map, g0=mesh.geometry, K=['topK','legK','top','pants','shoes','skin','patch'], fit=['topK','legK'];
  const base=o.skin!=null||o.top!=null||o.pants!=null||o.shoes!=null?api.kept('body',api.js(o,['skin','top','pants','shoes']),()=>api.bodyPaint(src,o)):src;
  /* skin, shoes and whatever stays a shirt or jeans come from the usual repaint; fleece is read from the picture as made */
  const make=shorts=>{ const own={image:src.image,flipY:src.flipY,wrapS:src.wrapS,wrapT:src.wrapT,anisotropy:src.anisotropy}, tx=paint(own,o,shorts,api); const c=tx.image, x=c.getContext('2d'), any=o.patch&&o.patch!=='none', leg=()=>badge(x,o.patch,rgb(o.pants==null?PANTS:o.pants),LEG[o.legK]); if(shorts){ if(any) leg(); return tx; }
    const mark=()=>{ if(any&&o.topK==='hoodie') badge(x,o.patch,rgb(o.top==null?TOP:o.top),CHEST); if(any&&o.legK==='sweats') leg(); return tx; }; if(base===src) return mark(); const a=x.getImageData(0,0,N,N), b=api.pixels(base.image), q=api.pixels(src.image); for(let i=0;i<a.data.length;i+=4) if(a.data[i]===q.data[i]&&a.data[i+1]===q.data[i+1]&&a.data[i+2]===q.data[i+2]){ a.data[i]=b.data[i]; a.data[i+1]=b.data[i+1]; a.data[i+2]=b.data[i+2]; } x.putImageData(a,0,0); return mark(); };
  mt.map=api.kept('fleece',api.js(o,K),()=>make(false));
  mesh.geometry=api.kept('fit',api.js(o,fit),()=>shape(g0,o,false));
  if(o.legK==='shorts'){ const m=mt.clone(); m.userData.own=1; m.side=THREE.DoubleSide; m.alphaTest=.5; m.map=api.kept('short',api.js(o,['pants','patch']),()=>make(true)); const s=new THREE.SkinnedMesh(api.kept('shortG',api.js(o,fit),()=>shape(g0,o,true)),m); s.name='outfit_shorts'; s.frustumCulled=false; s.castShadow=false; s.renderOrder=mesh.renderOrder; s.position.copy(mesh.position); s.quaternion.copy(mesh.quaternion); s.scale.copy(mesh.scale); mesh.parent.add(s); s.bind(mesh.skeleton,mesh.bindMatrix); }
  const i=mesh.skeleton.bones.indexOf(J.spine2); if(o.topK!=='hoodie'||i<0) return;
  const h=new THREE.Group(); h.name='hood'; hoodOf(o,mesh.geometry,api,h);
  h.matrixAutoUpdate=false; h.matrix.copy(new THREE.Matrix4().set(-1,0,0,0, 0,0,1,0, 0,1,0,0, 0,0,0,1).premultiply(mesh.bindMatrix).premultiply(mesh.skeleton.boneInverses[i])); J.spine2.add(h);
  h.traverse(q=>{ if(!q.isMesh) return; q.frustumCulled=false; q.castShadow=false; if(order) q.renderOrder=order; }); }
window.OUTFIT={on,body,SETS};
})();
