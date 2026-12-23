/* What things indoors are made of (owner 2026-12-22: "upgrade the interior of the buildings … textured surfaces so that objects aren't just
   flat objects"). js/enh/interiors.js builds furniture from boxes and cylinders; every one of its materials comes from here and has a finish:
   wood, brushed metal, leather, cloth, stone… One small picture per finish, painted once: red = light and dark, green = height (lit as relief),
   blue = how shiny. The shader lays it on in real metres (from each piece's own size, grain along its long side, shifted piece by piece),
   rounds the edges off, and darkens what is near the floor or underneath. Low graphics: the same without relief and shine.
   room(m): the same relief, floor shine and corner shading for the walls and floors of js/enh/walk.js, from their own pictures.
   window.FINISH = {mat, skin, room, height, shadows, screen, menu, mirror, KINDS} */
(()=>{
'use strict';
const rich=()=>{ try{ return QL>0; }catch(e){ return true; } };
const N=256;

/* ---------- the pictures ---------- */
const RND=new Float32Array(65536); { let s=1234567; for(let i=0;i<65536;i++){ s=(Math.imul(s,1103515245)+12345)&0x7fffffff; RND[i]=(s>>>8&0xffff)/65535; } }
const rnd=(x,y,k)=>RND[(x*157+y*7919+k*3571)&65535];
/* smooth noise that repeats every fx by fy cells over the picture */
function noise(x,y,fx,fy,k){ const u=x*fx/N, v=y*fy/N, i=Math.floor(u), j=Math.floor(v); let a=u-i, b=v-j; a=a*a*(3-2*a); b=b*b*(3-2*b); const i1=(i+1)%fx, j1=(j+1)%fy;
  const p=rnd(i,j,k), q=rnd(i1,j,k), r=rnd(i,j1,k), s=rnd(i1,j1,k); return p+(q-p)*a+(r-p)*b+(p-q-r+s)*a*b; }
/* distance to the nearest of a sprinkle of points, one per cell: pebbled leather */
function cells(x,y,f,k){ const u=x*f/N, v=y*f/N, i=Math.floor(u), j=Math.floor(v); let d1=9, d2=9;
  for(let b=-1;b<2;b++) for(let a=-1;a<2;a++){ const ci=(i+a+f)%f, cj=(j+b+f)%f, dx=i+a+.15+.7*rnd(ci,cj,k)-u, dy=j+b+.15+.7*rnd(ci,cj,k+1)-v, d=dx*dx+dy*dy; if(d<d1){ d2=d1; d1=d; } else if(d<d2) d2=d; }
  return Math.sqrt(d2)-Math.sqrt(d1); }
const cl=v=>v<0?0:v>1?1:v;
/* each: size of one picture in metres, relief, edge rounding, shine (specular, exponent), and [light, height, gloss] at a pixel */
const KINDS={
  wood:{m:.9,rel:.8,edge:1,sp:.16,ex:26,f:(x,y)=>{ const w=noise(x,y,2,5,1)*26, g=noise(x,(y+w)%N,3,42,2), f=noise(x,y,10,128,3), r=Math.abs(Math.sin((y+w)*Math.PI*6/N)); const p=f>.74?(f-.74)*2.4:0;
    return [.70+.2*g+.12*r-.45*p,.6+.2*g-.9*p,.55+.3*g]; }},
  laminate:{m:.5,rel:.1,edge:1,sp:.22,ex:40,f:(x,y)=>{ const s=rnd(x>>1,y>>1,5); return [.9+.03*noise(x,y,5,5,4)+(s>.93?-.16:s<.06?.07:0),.5+.1*rnd(x,y,6),.8]; }},
  stone:{m:.6,rel:.25,edge:1,sp:.42,ex:60,f:(x,y)=>{ const a=noise(x,y,6,6,7), b=noise(x,y,40,40,8), s=rnd(x>>1,y>>1,9); return [.72+.18*a+.14*b+(s>.95?-.3:s<.05?.16:0),.6,.9]; }},
  metal:{m:.35,rel:.5,edge:1,sp:.6,ex:34,f:(x,y)=>{ const a=noise(x,y,2,128,10), b=noise(x,y,5,256,11); return [.78+.13*a+.1*b,.4+.35*b,.6+.4*a]; }},
  paint:{m:.3,rel:.1,edge:1,sp:.2,ex:30,f:(x,y)=>{ const a=noise(x,y,36,36,12), b=noise(x,y,4,4,13); return [.9+.05*b+.03*a,.4+.4*a,.7+.2*b]; }},
  plastic:{m:.16,rel:.5,edge:1,sp:.2,ex:24,f:(x,y)=>{ const a=noise(x,y,64,64,14); return [.88+.08*a,.3+.5*a,.6]; }},
  leather:{m:.2,rel:1.6,edge:1.6,sp:.22,ex:20,f:(x,y)=>{ const c=cl(cells(x,y,26,15)*2.6), b=noise(x,y,3,3,17); return [.66+.22*c+.12*b,.25+.6*c,.4+.5*c]; }},
  cloth:{m:.11,rel:1.3,edge:1.6,sp:0,ex:8,f:(x,y)=>{ const p=8, i=x/p|0, j=y/p|0, o=(i+j)&1, a=Math.sin(((o?y:x)%p+.5)/p*Math.PI), n=noise(x,y,8,8,18); return [.66+.22*a+.1*n+.06*rnd(i,j,19),.2+.7*a,0]; }},
  garment:{m:.5,rel:1.2,edge:1,sp:0,ex:8,f:(x,y)=>{ const a=noise(x,y,2,14,20), b=noise(x,y,128,128,21); return [.62+.34*a+.08*b,.2+.7*a,0]; }},
  carpet:{m:.4,rel:1.7,edge:0,sp:0,ex:8,f:(x,y)=>{ const a=noise(x,y,90,90,22), b=noise(x,y,5,5,23); return [.62+.3*a+.1*b,a,0]; }},
  rubber:{m:.3,rel:.8,edge:1,sp:.1,ex:12,f:(x,y)=>{ const a=noise(x,y,80,80,24), s=rnd(x>>1,y>>1,25); return [.82+.12*a+(s>.97?.2:0),a,.5]; }},
  plaster:{m:.8,rel:.7,edge:0,sp:0,ex:8,f:(x,y)=>{ const a=noise(x,y,44,44,26), b=noise(x,y,4,4,27); return [.93+.04*b+.02*a,.3+.5*a,0]; }},
  tile:{m:.6,rel:1,edge:0,sp:.3,ex:50,f:(x,y)=>{ const g=(x%128<3||y%128<3)?1:0, a=noise(x,y,9,9,28); return [g?.66:.86+.1*a,g?.2:.7,g?.1:.9]; }},
  leaf:{m:.3,rel:2.4,edge:0,sp:.08,ex:16,f:(x,y)=>{ const c=cl(cells(x,y,12,29)*1.7), a=noise(x,y,20,20,31); return [.38+.5*c+.14*a,c,.5]; }},
  ceramic:{m:.5,rel:0,edge:1.4,sp:.6,ex:80,f:()=>[.95,.5,1]},
  smooth:{m:1,rel:0,edge:.6,sp:.3,ex:50,f:()=>[1,.5,1]}
};
const TX={};
function pic(kind){ if(TX[kind]) return TX[kind]; const K=KINDS[kind], c=document.createElement('canvas'); c.width=c.height=N; const x=c.getContext('2d'), im=x.createImageData(N,N), d=im.data; let sum=0;
  for(let j=0,i=0;j<N;j++) for(let q=0;q<N;q++,i+=4){ const v=K.f(q,j), a=cl(v[0]); sum+=a; d[i]=a*255; d[i+1]=cl(v[1])*255; d[i+2]=cl(v[2])*255; d[i+3]=255; }
  x.putImageData(im,0,0); const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.anisotropy=8;
  return TX[kind]={t,gain:N*N/sum}; }                 /* gain: the finish leaves a colour as light as it was, on average */

/* ---------- the shader ---------- */
const VH=`
attribute float aCyl; varying vec4 vFa; varying vec2 vFu; varying vec3 vFt, vFb; varying vec2 vFy;
`, VB=`#include <begin_vertex>
{ mat4 fM=mat4(1.);
#ifdef USE_INSTANCING
  fM=instanceMatrix;
#endif
  vec3 fs=vec3(length(fM[0].xyz),length(fM[1].xyz),length(fM[2].xyz)), fp=position*fs, fn=abs(normal), fA=vec3(1.,0.,0.), fB=vec3(0.,1.,0.); vec4 q; bool turn;
  if(aCyl>.5&&fn.y<.5){ q=vec4((uv.x-.5)*3.1416*fs.x,fp.y,9.,fs.y*.5); fA=vec3(normal.z,0.,-normal.x); turn=fs.y>fs.x; }
  else { if(fn.y>.5){ q=vec4(fp.x,fp.z,fs.x*.5,fs.z*.5); fB=vec3(0.,0.,1.); } else if(fn.x>.5){ q=vec4(fp.z,fp.y,fs.z*.5,fs.y*.5); fA=vec3(0.,0.,1.); } else q=vec4(fp.x,fp.y,fs.x*.5,fs.y*.5);
    turn=q.w>q.z; if(aCyl>.5) q.zw=vec2(9.); }
  if(turn){ q=q.yxwz; vec3 z=fA; fA=fB; fB=z; }
  vFa=q; vec2 h=fM[3].xz+fM[3].y; vFu=q.xy+fract(sin(vec2(dot(h,vec2(12.9,78.2)),dot(h,vec2(39.3,11.1))))*437.58);
  mat3 fR=mat3(fM[0].xyz/fs.x,fM[1].xyz/fs.y,fM[2].xyz/fs.z); vFt=normalMatrix*(fR*fA); vFb=normalMatrix*(fR*fB);
  vFy=vec2((fM*vec4(position,1.)).y,(fR*normal).y); }`;
const FH=`
uniform sampler2D fMap; uniform vec4 fP; varying vec4 vFa; varying vec2 vFu; varying vec3 vFt, vFb; varying vec2 vFy;
`, FM=`#include <map_fragment>
vec3 fT=texture2D(fMap,vFu*fP.x).rgb; float fSh=fT.r*fP.y; vec2 fE=vec2(0.);
#if __VERSION__ >= 300
{ vec2 d=vFa.zw-abs(vFa.xy), w=min(vec2(.011),vFa.zw*.3), px=max(fwidth(vFa.xy),vec2(1e-5)); fE=(1.-smoothstep(vec2(0.),w,d))*clamp(w/px*.8,0.,1.)*fP.w; fSh*=1.+.12*max(fE.x,fE.y); }
#endif
fSh*=vFy.y<-.6?.6:vFy.y>.6?1.:mix(.66,1.,smoothstep(-.02,.32,vFy.x));
diffuseColor.rgb*=fSh;`;
const EM='#include <emissivemap_fragment>\n totalEmissiveRadiance*=fSh;';
const NM=`#include <normal_fragment_maps>
{ vec2 u=vFu*fP.x; float h0=fT.g, hx=texture2D(fMap,u+vec2(.0039,0.)).g-h0, hy=texture2D(fMap,u+vec2(0.,.0039)).g-h0; vec3 t=normalize(vFt), b=normalize(vFb);
  normal=normalize(normal-fP.z*(hx*t+hy*b)+.75*(fE.x*sign(vFa.x)*t+fE.y*sign(vFa.y)*b)); }`;
/* bright white tops and floors in full light keep their pattern: everything over .7 eases toward white and never burns out */
const SOFT='#include <envmap_fragment>\n outgoingLight=mix(outgoingLight,.7+.3*(1.-exp((.7-outgoingLight)/.42)),step(.7,outgoingLight));';
const SM='#include <specularmap_fragment>\n specularStrength*=fT.b;';
function hook(s){ const D=this.userData.fin, P=pic(D.k), K=KINDS[D.k]; s.uniforms.fMap={value:P.t}; s.uniforms.fP={value:new THREE.Vector4(1/K.m,P.gain,K.rel,D.flat?0:K.edge)};
  s.vertexShader=VH+s.vertexShader.replace('#include <begin_vertex>',VB);
  s.fragmentShader=FH+s.fragmentShader.replace('#include <map_fragment>',FM).replace('#include <emissivemap_fragment>',EM).replace('#include <normal_fragment_maps>',NM).replace('#include <specularmap_fragment>',SM).replace('#include <envmap_fragment>',SOFT); }
const kept={};
function mat(hex,emi,kind){ const R=rich(), o={color:hex,emissive:emi==null?0x1a1a1a:emi}, m=R?new THREE.MeshPhongMaterial(o):new THREE.MeshLambertMaterial(o);
  m.userData.fin={k:'plastic'}; m.onBeforeCompile=hook; m.customProgramCacheKey=()=>'ydFinish1'; set(m,kind||'plastic'); return m; }
/* the finish can still change until the material is first drawn. One material of each finish outlives its room, so the shader is only built once */
function set(m,kind){ if(!m||!m.userData.fin||!KINDS[kind]) return m; const K=KINDS[kind]; m.userData.fin.k=kind; if(m.isMeshPhongMaterial){ m.specular.setScalar(K.sp); m.shininess=K.ex; }
  const k=m.type+kind; if(!kept[k]){ kept[k]=m; m.dispose=()=>{}; } return m; }
/* skin(S, {wood:'top leg', metal:'steel'}): which parts of a furniture set are made of what */
function skin(S,by){ for(const k in by) for(const n of by[k].split(' ')) if(S[n]) set(S[n],k); return S; }

/* ---------- walls, floors, ceilings: relief from the material's own picture, corners darker, a floor that shines at a low angle ---------- */
const RVH='\nvarying float vRy;\n', RFH='\nuniform vec4 rP; varying float vRy;\n';
function roomHook(s){ const u=this.userData.room; s.uniforms.rP=u;
  s.vertexShader=RVH+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vRy=position.y;');
  s.fragmentShader=RFH+s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
float rSh=rP.w>0.?mix(.72,1.,smoothstep(0.,.45,vRy))*mix(.84,1.,smoothstep(0.,.6,rP.w-vRy)):1.; diffuseColor.rgb*=rSh; float rG=0.;`)
   .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
#if __VERSION__ >= 300
{ vec3 p=-vViewPosition, dx=dFdx(p), dy=dFdy(p); vec2 a=dFdx(vUv), b=dFdy(vUv); vec3 t=dx*b.y-dy*a.y, c=dy*a.x-dx*b.x; float k=max(dot(t,t),dot(c,c));
  if(k>0.){ k=inversesqrt(k); vec2 e=1.5/vec2(textureSize(map,0)); float h=texture2D(map,vUv).g, s=sign(a.x*b.y-a.y*b.x);
    normal=normalize(normal-rP.x*s*k*(t*(texture2D(map,vUv+vec2(e.x,0.)).g-h)+c*(texture2D(map,vUv+vec2(0.,e.y)).g-h))); } }
#endif
rG=rP.y*pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),3.);`)
   .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance*=rSh*(1.+2.2*rG);').replace('#include <envmap_fragment>',SOFT); }
/* o = {rel: relief, shine: at a low angle, sp, ex: specular}; the wall's height comes later (height) */
const ROOMK={planks:[1.1,.8,.2,30],carpet:[1.6,0,0,8],ctile:[1,.9,.24,40],vct:[.7,1,.26,44],concrete:[.9,.35,.08,16],drywall:[.8,0,0,8],stipple:[1.6,0,0,8],block:[1.7,0,.05,14],wains:[1.4,0,.08,20],rubber:[1.1,.1,.04,12],metal:[1.2,.1,.25,24],deck:[1.4,0,.1,18]};
function room(o,name){ const K=ROOMK[name]||ROOMK.drywall; if(!rich()){ const l=new THREE.MeshLambertMaterial(o); l.onBeforeCompile=s=>{ s.fragmentShader=s.fragmentShader.replace('#include <envmap_fragment>',SOFT); }; l.customProgramCacheKey=()=>'ydRoom0'; return l; }
  const m=new THREE.MeshPhongMaterial(o); m.specular.setScalar(K[2]); m.shininess=K[3]; m.userData.room={value:new THREE.Vector4(K[0],K[1],0,0)}; m.onBeforeCompile=roomHook; m.customProgramCacheKey=()=>'ydRoom1'; return m; }
const height=(m,h)=>{ if(m&&m.userData.room) m.userData.room.value.w=h; };

/* ---------- soft shadows where things meet the floor: one flat piece per thing you can't walk through ---------- */
let SHM=null, SHG=null;
function shadows(list){ if(!list.length) return null; if(!SHM){ SHM=new THREE.MeshBasicMaterial({color:0x000000,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
    SHM.onBeforeCompile=s=>{ s.vertexShader='varying vec4 vS;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vec2 z=vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[2].xyz)); vS=vec4(position.xz*z,z*.5);');
      s.fragmentShader='varying vec4 vS;\n'+s.fragmentShader.replace('#include <map_fragment>','vec2 e=smoothstep(vec2(0.),vec2(.34),vS.zw-abs(vS.xy)); diffuseColor.a=.42*e.x*e.y;'); };
    SHM.customProgramCacheKey=()=>'ydShade1'; }
  SHG=new THREE.PlaneGeometry(1,1); SHG.rotateX(-Math.PI/2); const im=new THREE.InstancedMesh(SHG,SHM,list.length); list.forEach((m,i)=>im.setMatrixAt(i,m)); im.frustumCulled=false; im.renderOrder=2; return im; }

/* ---------- lit pictures: a till's screen, a menu board, a mirror ---------- */
const PX={}; const lit=(k,w,h,f)=>{ if(PX[k]) return PX[k]; const c=document.createElement('canvas'); c.width=w; c.height=h; f(c.getContext('2d'),w,h); const t=new THREE.CanvasTexture(c); t.anisotropy=8; return PX[k]=t; };
const screen=()=>lit('scr',128,96,(x,w,h)=>{ x.fillStyle='#16222e'; x.fillRect(0,0,w,h); x.fillStyle='#2f6f9a'; x.fillRect(0,0,w,12); const c=['#3f8f6a','#c08a3a','#4a78b0','#a85a5a','#6a6a9a']; for(let j=0;j<4;j++) for(let i=0;i<4;i++){ x.fillStyle=c[(i*3+j*2)%5]; x.fillRect(5+i*19,18+j*19,16,15); }
  x.fillStyle='#e8eef2'; x.fillRect(84,18,39,72); x.fillStyle='#8a96a0'; for(let j=0;j<8;j++) x.fillRect(88,23+j*7,j%3?20:28,2); x.fillStyle='#3a8a4a'; x.fillRect(88,80,31,7); });
/* a menu board: a heading bar, pictures of plates, lines where the words are (no names, no prices) */
const menu=k=>lit('menu'+(k%3),256,128,(x,w,h)=>{ const D=k%3===1, ink=D?'#f2ead8':'#4a3a2e'; x.fillStyle=D?'#23262a':'#fbf4e6'; x.fillRect(0,0,w,h); x.fillStyle=['#b0412e','#d69a1f','#3f7f5a'][k%3]; x.fillRect(0,0,w,20); x.fillStyle='#fff'; x.fillRect(82,8,92,5);
  for(let i=0;i<4;i++){ const X=34+i*63, Y=54, g=x.createRadialGradient(X-4,Y-5,2,X,Y,23); g.addColorStop(0,'#fff'); g.addColorStop(1,'#d8d2c6'); x.fillStyle=g; x.beginPath(); x.arc(X,Y,23,0,7); x.fill();
    const f=[['#c8803a','#7a3a1e','#6a9a3a'],['#e0b050','#c0402a','#e8d8a0'],['#8a4a2a','#d8a860','#4a7a3a'],['#d8602a','#f0d070','#7aa848']][(i+k)%4]; f.forEach((c,q)=>{ x.fillStyle=c; x.beginPath(); x.ellipse(X+(q-1)*5,Y+(q%2)*4-2,11-q*2,8-q,q*.8,0,7); x.fill(); });
    x.fillStyle=ink; x.fillRect(X-22,86,44,4); x.globalAlpha=.5; x.fillRect(X-22,95,38,2.5); x.fillRect(X-22,101,41,2.5); x.fillRect(X-22,107,30,2.5); x.globalAlpha=1; } });
/* a framed picture: hills, a sun and water, in four moods */
const poster=k=>lit('post'+(k%4),128,160,(x,w,h)=>{ const C=[['#f4d8a8','#d8784a','#7a4a5a','#3a3a52'],['#cfe4ee','#8ab0a8','#4a7a6a','#2a4a4a'],['#f0d0c8','#c87a8a','#6a5a8a','#34345a'],['#efe6d0','#c8b070','#8a8a4a','#4a5a3a']][k%4]; x.fillStyle=C[0]; x.fillRect(0,0,w,h); x.fillStyle='#fff6dc'; x.beginPath(); x.arc(w*.66,h*.3,15,0,7); x.fill();
  for(let i=1;i<4;i++){ x.fillStyle=C[i]; x.beginPath(); x.moveTo(0,h); for(let q=0;q<=w;q+=4) x.lineTo(q,h*(.34+i*.15)+Math.sin(q*.05*(4-i)*.5+i*2+k)*11/i*1.4); x.lineTo(w,h); x.fill(); } });
const mirror=()=>lit('mir',128,128,(x,w,h)=>{ const g=x.createLinearGradient(0,0,w,h); g.addColorStop(0,'#eef4f8'); g.addColorStop(.32,'#c2ccd4'); g.addColorStop(.36,'#e6edf2'); g.addColorStop(.46,'#dbe4ea'); g.addColorStop(.5,'#b4c0c8'); g.addColorStop(1,'#8f9ca6'); x.fillStyle=g; x.fillRect(0,0,w,h); });

/* paint the pictures one at a time while nothing much happens, so the first door you open doesn't stall */
if(window.YD&&YD.onReady) YD.onReady(()=>{ const L=Object.keys(KINDS).map(k=>()=>pic(k)).concat(window.GOODS?GOODS.prep:[]); const go=()=>{ const f=L.shift(); if(!f) return; try{ f(); }catch(e){} setTimeout(go,350); }; setTimeout(go,9000); });
/* the same on an ordinary mesh made at its real size (a door leaf): no rounded edges, its pieces aren't boxes of one unit */
function plain(hex,emi,kind){ const m=mat(hex,emi,kind); m.userData.fin.flat=true; return m; }
window.FINISH={mat,plain,poster,set,skin,room,height,shadows,screen,menu,mirror,KINDS,pic,rich};
})();
