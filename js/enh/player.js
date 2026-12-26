/* How the player looks: skin tone, hair, facial hair, headwear, glasses and clothes on the person model (js/enh/people.js).
   The model (Rocketbox Male_Adult_06) is one head and one body with painted pictures. Where the skin, hair, shirt, jeans and shoes are on
   those pictures is known (hairAt / beardAt / bodyPaint), so colours are repainted, and the same map says which points of the head are hair:
   those are drawn in to the skull for short styles or out for big ones, and the jaw comes out a little for a beard. Long hair, a tail, hats and
   glasses are small shapes built here and hung on the head bone. A choice of null means "as the model comes", which costs nothing.
   ⚙️ Player → Customize opens the screen at the bottom of this file. Saved with height and build in ydPerson (people.js). */
(()=>{
'use strict';
const N=1024, clamp=(v,a,b)=>v<a?a:v>b?b:v, mix=(a,b,t)=>a+(b-a)*t, sm=(a,b,v)=>{ const t=clamp((v-a)/(b-a),0,1); return t*t*(3-2*t); };
const lum=(r,g,b)=>.3*r+.59*g+.11*b, rgb=h=>[(h>>16)&255,(h>>8)&255,h&255];
const hash=(x,y)=>{ let h=(x*374761393+y*668265263)|0; h=Math.imul(h^(h>>>13),1274126177); return ((h^(h>>>16))>>>0)/4294967296; };
const LIST={
  hairStyle:[['curly','Curly'],['short','Short'],['crop','Cropped'],['buzz','Buzz cut'],['swept','Swept back'],['afro','Afro'],['long','Long'],['tied','Ponytail'],['bun','Bun'],['bald','Bald']],
  beard:[['none','None'],['stubble','Stubble'],['mustache','Mustache'],['goatee','Goatee'],['short','Short beard'],['full','Full beard']],
  hat:[['none','None'],['cap','Cap'],['capback','Cap, backwards'],['beanie','Beanie'],['bucket','Bucket hat'],['cowboy','Cowboy hat'],['band','Headband'],['helmet','Hockey helmet']],
  topK:[['shirt','Shirt'],['hoodie','Hoodie']], patch:[['none','None'],['road','Road'],['bolt','Lightning'],['star','Star'],['yd','YD']], legK:[['jeans','Jeans'],['sweats','Sweatpants'],['shorts','Shorts']],
  glasses:[['none','None'],['square','Square'],['round','Round'],['sun','Sunglasses'],['aviator','Aviators']]
};
const COLORS={
  skin:[0xecbd9b,0xe2b48f,0xc98f6a,0xa8714f,0x7d4e32,0x4e3123], hair:[0x15100d,0x3b2a1e,0x6b4428,0x9a4a22,0xb98a4e,0xdcc38a,0x8d8f92,0xe4e2dc],
  hatC:[0x1c1e22,0x243044,0x8e2f2f,0x2f6b4f,0xc9b48a,0x6a4a30,0xe7e2d8,0xc4552a], glassesC:[0x17181b,0x5a3a22,0xb9a06a,0xaeb4ba,0x1d4e89,0x8e2f2f],
  top:[0x1c1e22,0x6f7780,0xe7e2d8,0x243044,0x1d4e89,0x2f6b4f,0x8e2f2f,0xc4552a,0xd0a53a,0x6b4a86,0xd6d7d3,0xa9abb1,0xcbb397], pants:[0x1e2430,0x2c3a52,0x4a6488,0x3e4a38,0x6a5640,0xcbb892,0x2a2a2a,0x8b8f94,0xd6d7d3,0xa9abb1],
  shoes:[0x1c1e22,0xe8e6e1,0x6e3b2a,0x243e6e,0xb23a34,0x3f6b4a]
};

/* ---------- where things are on the head picture (1024 square) ---------- */
const oval=(x,y,cx,cy,rx,ry)=>Math.hypot((x-cx)/rx,(y-cy)/ry);
/* where the hair ends at the back of the neck: the lower rim of the hair's own shape (the picture's edges, x 0 and 1024, meet at the nape).
   close: cropped, tied or shaved hair stops higher, above the fold the long hair leaves when it is drawn in */
const napeAt=(x,close)=>{ const d=Math.min(x,1024-x); if(close&&d<160) return mix(340,436,Math.pow(d/160,1.3)); return d<125?mix(468,452,d/125):d<200?mix(452,432,(d-125)/75):mix(432,415,clamp((d-200)/30,0,1)); };
/* 0 skin .. 1 hair; l = how light the picture is there (the hairline is read from it), -1 = not known */
function hairAt(x,y,l,close,soft){
  if(y>(x<150||x>874?640:600)) return 0;
  const line=napeAt(x,close), f=soft||9, end=sm(line+f,line-f,y);
  if(x>228&&x<812&&y>430) return 0;
  if(oval(x,y,250,366,50,66)<1||oval(x,y,783,366,50,66)<1) return 0;                            /* ears */
  if(oval(x,y,514,330,150,205)<1) return 0;                                                     /* the face proper */
  const hard=Math.min(sm(1,1.13,oval(x,y,514,330,216,250)),end); if(hard>=1||l<0) return hard;
  return Math.max(hard,end*sm(150,96,l));
}
/* the same for the shape: a little past the painted line, so no ledge is left where the hair stood off the forehead */
function hairShape(x,y){ if(y>640||(x>228&&x<812&&y>430)||oval(x,y,250,366,38,54)<1||oval(x,y,783,366,38,54)<1) return 0;
  const line=x<512?mix(585,430,clamp((x-60)/170,0,1)):mix(430,570,clamp((x-810)/170,0,1)); return Math.min(sm(.80,1.0,oval(x,y,514,330,216,250)),sm(line+20,line-25,y)); }
/* 0..1, how much beard of this kind grows there */
function beardAt(kind,x,y){
  const d=Math.abs(x-514), lips=sm(.84,1.0,oval(x,y,513,416,52,19)), f=9;
  const box=(v,a,b)=>sm(a-f,a+f,v)*sm(b+f,b-f,v);
  const stache=sm(72,56,d)*box(y,378+d*.12,404+d*.16)*lips;
  if(kind==='mustache') return stache;
  if(kind==='goatee') return Math.max(stache,sm(66,50,d+Math.max(0,y-500)*.35)*box(y,392,556)*lips);
  if(kind==='none') return 0;
  const up=d>188?300:d>150?mix(415,300,(d-150)/38):mix(398,415,clamp((d-60)/90,0,1)), low=mix(566,452,clamp((d-60)/170,0,1));
  return Math.max(stache,sm(222,206,d)*box(y,up,low)*lips);
}
const BEARD={none:[0,0],stubble:[.42,0],mustache:[.95,.004],goatee:[.95,.007],short:[.88,.005],full:[.97,.015]};      /* how thickly painted, how far it stands out (m) */

/* ---------- repainting ---------- */
function pixels(img,n){ n=n||N; const c=document.createElement('canvas'); c.width=c.height=n; const x=c.getContext('2d'); x.drawImage(img,0,0,n,n); return x.getImageData(0,0,n,n); }
function texture(id,like){ const c=document.createElement('canvas'); c.width=c.height=id.width; c.getContext('2d').putImageData(id,0,0); const t=new THREE.CanvasTexture(c);
  t.flipY=like.flipY; t.wrapS=like.wrapS; t.wrapT=like.wrapT; t.encoding=THREE.LinearEncoding; t.anisotropy=like.anisotropy; return t; }
const SKINH=[212,158,128], SKINB=[205,150,113], HAIRM=[72,53,38], HAIRL=lum(...HAIRM);          /* the model's own: face, hands, hair */
const inside=(x,y)=>y>745||y>606&&x<138;                                                         /* mouth, teeth and eyes: never repainted or moved */
const FLAT={crop:1,buzz:.80,bald:0}, STRAIGHT={long:1,tied:1,bun:1}, CLOSE={bald:1,buzz:1,crop:1,tied:1,bun:1};                                                          /* styles painted on the scalp, and how thickly */
/* His photo has wisps of long hair down the neck to the collar. Below the hairline: clean skin, from the bare sides of the neck. */
function cleanNape(d,close,bald){ for(const _ of napeSteps(d,close,bald)); }
function* napeSteps(d,close,bald){
  const side=[]; for(const x0 of [190,794]){ const rows=[]; for(let y=430;y<640;y++){ if(y%24===0) yield; const a=[0,0,0]; let n=0; for(let v=Math.max(446,y-9);v<=Math.max(464,Math.min(590,y+9));v++) for(let x=x0;x<x0+40;x+=2){ const i=(v*N+x)*4; for(let c=0;c<3;c++) a[c]+=d[i+c]; n++; } rows.push(a.map(q=>q/n)); } side.push(rows); }
  for(let y=330;y<614;y++){ if(y%12===0) yield; for(let e=0;e<222;e++) for(const x of [e,N-1-e]){ if(inside(x,y)) continue; const w=sm(-6,4,y-napeAt(x,close)+(bald?60:0))*sm(222,190,e)*sm(612,598,y), r=Math.max(0,y-430); if(!w) continue;
    const i=(y*N+x)*4, k=x<512?0:1, own=.5+.5*sm(0,120,e), g=1+(hash(x,y)-.5)*.035+(hash(x>>2,y>>2)-.5)*.02; for(let c=0;c<3;c++) d[i+c]=mix(d[i+c],mix(side[1-k][r][c],side[k][r][c],own)*g,w); } }
}
/* light and dark strands of a new hair color: gentler for light hair, and the skin showing through at the hairline doesn't glow */
const strand=(l,avg,soft)=>mix(Math.min(l/avg,1.6)*(1-.4*sm(95,150,l)),1,soft), softOf=c=>.55*sm(50,150,lum(...c));
/* the picture with a clean neck at half size, for everybody else's heads (js/enh/crowd.js): the slow part, done once for each kind of hair */
const CLEAN={};
function* cleanHalf(img,close,bald){ const k=(close?1:0)+(bald?2:0); if(CLEAN[k]) return CLEAN[k]; const id=pixels(img); yield; yield* napeSteps(id.data,close,bald); yield;
  const c=document.createElement('canvas'), h=document.createElement('canvas'); c.width=c.height=N; h.width=h.height=N/2; c.getContext('2d').putImageData(id,0,0); yield; const x=h.getContext('2d'); x.drawImage(c,0,0,N/2,N/2); return CLEAN[k]=x.getImageData(0,0,N/2,N/2).data; }
function headPaint(src,o,half,more){ const g=headSteps(src,o,half,more); for(;;){ const r=g.next(); if(r.done) return r.value; } }
function* headSteps(src,o,half,more){
  const n=half?N/2:N, st=N/n, id=half?new ImageData(new Uint8ClampedArray(yield* cleanHalf(src.image,!!CLOSE[o.hairStyle],FLAT[o.hairStyle]===0)),n,n):pixels(src.image), d=id.data, skin=o.skin==null?null:rgb(o.skin), k=[0,1,2].map(c=>skin?skin[c]/SKINH[c]:1), hc=o.hair==null?HAIRM:rgb(o.hair), bc=o.beardC==null?hc:rgb(o.beardC);
  const soft=softOf(hc), flat=FLAT[o.hairStyle], scalp=SKINH.map((v,c)=>v*k[c]*.98), [thick]=BEARD[o.beard]||BEARD.none;
  const close=!!CLOSE[o.hairStyle], soften=flat===0?45:9; if(!half) cleanNape(d,close,flat===0);
  for(let py=0;py<n;py++){ if(half&&py%8===7) yield; for(let px=0;px<n;px++){ const x=px*st, y=py*st;
    if(inside(x,y)) continue;
    const i=(py*n+px)*4, r=d[i], g=d[i+1], b=d[i+2], l=lum(r,g,b); if(l<4&&y>560&&x>150&&x<874) continue;
    const bare=flat!=null&&flat<1, h=bare?Math.max(hairAt(x,y,Math.max(0,l-(flat?12:45)),close,soften),flat===0&&(o.beard==='none'||o.beard==='mustache'||o.beard==='goatee')?sm(38,26,Math.abs(Math.abs(x-514)-200))*sm(285,310,y)*sm(440,405,y)*sm(140,118,l):0):hairAt(x,y,l,close), v=hash(x>>1,y>>2), v2=hash(x,y>>1), brow=(oval(x,y,436,258,52,24)<1||oval(x,y,588,258,52,24)<1)?sm(125,88,l):0;
    const be=thick?beardAt(o.beard,x,y)*thick:0;
    for(let c=0;c<3;c++){ let p=d[i+c]; if(skin) p*=k[c];
      if(brow&&o.hair!=null) p=mix(p,hc[c]*(.35+.25*l/HAIRL),brow);
      if(h>0){ let q; if(STRAIGHT[o.hairStyle]) q=hc[c]*(.62+.45*hash(x>>1,1)+.35*hash(x>>4,2))*(.68+.30*strand(l,HAIRL,soft)); else if(flat==null) q=o.hair==null?d[i+c]*Math.min(1,100/l):hc[c]*mix(strand(l,HAIRL,soft),.55+.30*v+.12*v2,sm(80,125,l)); else { const crop=o.hairStyle==='crop', grain=crop?(.5*l/HAIRL+.5*(.55+.6*v+.3*v2))*.86:.30+.70*v+.30*v2; q=mix(scalp[c]*(.97+.05*v2),hc[c]*grain,flat*(.72+.28*v)); } p=mix(p,q,h); }
      if(be>0){ const a=clamp(be*(.62+.55*v)*(.8+.3*v2),0,1); p=mix(p,bc[c]*(.40+.72*v+.28*v2),a); }
      d[i+c]=p; }
  } }
  if(more) more(d);
  return texture(id,src);
}
function hairPaint(src,o,half){ const id=pixels(src.image,half?N/2:N), d=id.data, t=rgb(o.hair), soft=softOf(t); for(let i=0;i<d.length;i+=4){ if(!d[i+3]) continue; const l=strand(lum(d[i],d[i+1],d[i+2]),44,soft); d[i]=t[0]*l; d[i+1]=t[1]*l; d[i+2]=t[2]*l; } return texture(id,src); }
/* His curls are loose strips that face every way. Dark hair hides that; on light hair the ones facing away showed as dark slots.
   A new color gets normals that point out from the head, the same on both sides of a strip. */
function locks(src){ const g=src.clone(), P=g.attributes.position, M=g.attributes.normal=src.attributes.normal.clone();
  for(let i=0;i<P.count;i++){ const x=P.getX(i), y=P.getY(i)-C[1], z=P.getZ(i)-Math.min(P.getZ(i),C[2]), L=Math.hypot(x,y,z)||1, a=M.getX(i), b=M.getY(i), c=M.getZ(i), s=(a*x+b*y+c*z<0?-1:1)*.35; const r=[x/L+a*s,y/L+b*s,z/L+c*s], R=Math.hypot(...r)||1; M.setXYZ(i,r[0]/R,r[1]/R,r[2]/R); }
  return g; }
function evenLight(mt){ const was=mt.onBeforeCompile; mt.onBeforeCompile=function(sh,r){ if(was) was.call(this,sh,r); sh.fragmentShader=sh.fragmentShader.replace('#include <normal_fragment_begin>',THREE.ShaderChunk.normal_fragment_begin.replace(/gl_FrontFacing/g,'true')); }; mt.customProgramCacheKey=()=>'locks'+(was||''); mt.needsUpdate=true; }
function bodyPaint(src,o){
  const id=pixels(src.image), d=id.data, to={}; for(const k of ['skin','top','pants','shoes']) to[k]=o[k]==null?null:rgb(o[k]);
  if(to.top) for(let y=824;y<854;y++) for(let x=606;x<640;x++){ const i=(y*N+x)*4, j=i-44*4; d[i]=d[j]; d[i+1]=d[j+1]; d[i+2]=d[j+2]; }      /* a little emblem at the hem */
  for(let y=0;y<N;y++) for(let x=0;x<N;x++){ const i=(y*N+x)*4, r=d[i], g=d[i+1], b=d[i+2], l=lum(r,g,b); if(l<5) continue;
    const hi=Math.max(r,g,b), lo=Math.min(r,g,b), s=(hi-lo)/hi; let t=null, m=0;
    if(y<498&&(x<309||x>716)&&s<.62){ t=to.pants; m=l/46; }
    else if(x>478&&x<614&&y>912) continue;                                                      /* the wrist band */
    else if(r===hi&&s>.52&&(g-b)/(hi-lo)<.24){ t=to.top; m=l/92; }
    else if(y>712&&s<.34&&((x>212&&x<432)||(x>598&&x<794))){ if(l>128) continue; t=to.shoes; m=l/92; }
    else if(r===hi&&y>715&&s>.12){ if(to.skin) for(let c=0;c<3;c++) d[i+c]*=to.skin[c]/SKINB[c]; continue; }
    if(t){ d[i]=t[0]*m; d[i+1]=t[1]*m; d[i+2]=t[2]*m; } }
  return texture(id,src);
}

/* ---------- the head's shape ----------
   In the model's own space: x = his left, y = back (the face is at minus), z = up, metres. */
const C=[0,-.012,1.69];
const inSkull=(x,y,z)=>{ const e=(Math.pow(Math.pow(Math.abs(x)/.0795,2.4)+Math.pow(Math.abs(y-C[1])/(y<C[1]?.117:.095),2.4)+Math.pow(Math.abs(z-C[2])/.117,2.4),1/2.4)-1)*.09, n=Math.hypot(x*1.02,y-.004)-.063, nk=z>1.64?n+(z-1.64)*1.2:n, k=.022, h=clamp(.5+.5*(nk-e)/k,0,1); return mix(nk,e,h)-k*h*(1-h); };
const HAIROFF={bald:.002,buzz:.004,crop:.009,afro:.034,swept:.012,tied:.012,bun:.012};      /* how far a hat's edge stands off the skull */
const hatLine=y=>mix(1.722,1.690,clamp((y+.11)/.2,0,1));
function headGeo(src,o){
  const g=src.clone(), P=g.attributes.position=src.attributes.position.clone(), U=src.attributes.uv, n=P.count, beard=(BEARD[o.beard]||BEARD.none)[1], style=o.hairStyle, hat=o.hat!=='none'&&o.hat!=='band';
  /* points that share a place (the seams of the picture) move together */
  const at=new Map(), key=i=>Math.round(P.getX(i)*2e4)+','+Math.round(P.getY(i)*2e4)+','+Math.round(P.getZ(i)*2e4), ks=[];
  for(let i=0;i<n;i++){ const k=key(i), u=U.getX(i)*N, v=U.getY(i)*N; ks.push(k); let q=at.get(k); if(!q) at.set(k,q={h:0,b:0,c:0,p:[P.getX(i),P.getY(i),P.getZ(i)],nn:[0,0,0]});
    const eye=inside(u,v); q.h+=eye?0:hairShape(u,v); q.b+=eye||!beard?0:beardAt(o.beard,u,v)*mix(.25,1,sm(400,480,v)); q.c++; }
  let moved=false;
  for(const q of at.values()){ let [x,y,z]=q.p; const h=q.h/q.c, b=q.b/q.c;
    if(h>.02){
      const a=[0,z>C[2]?C[1]:mix(.004,C[1],sm(1.6,C[2],z)),Math.min(z,C[2])], v=[x-a[0],y-a[1],z-a[2]], L=Math.hypot(...v)||1e-5; for(let c=0;c<3;c++) v[c]/=L;
      let lo=0, hi=.2; for(let k=0;k<18;k++){ const m=(lo+hi)/2; if(inSkull(a[0]+v[0]*m,a[1]+v[1]*m,a[2]+v[2]*m)<0) lo=m; else hi=m; }
      const own=Math.max(0,L-lo), top=sm(1.70,1.79,z), front=sm(.02,-.09,y);
      let t=style==='bald'?0:style==='buzz'?.0015:style==='crop'?.004+.004*top:style==='tied'||style==='bun'?.005+own*.3:style==='swept'?own*.55+.004+top*(.010+.013*front):style==='long'?.004+own*.5:
        style==='afro'?.010+.044*sm(1.65,1.75,z)*mix(sm(-.10,.01,y),mix(1,.72,front),sm(1.735,1.79,z))+.004*(hash(Math.round(x*70),Math.round(y*70+z*90))-.5):own;
      if(hat&&t>.005) t=mix(t,.005,sm(-.004,.012,z-hatLine(y)));
      if(o.hat==='band'&&t>.005){ const zb=1.746+hatTilt(clamp((y-C[1])/.11,-1,1)); t=mix(t,Math.min(t,(HAIROFF[style]||.018)-.006),1-sm(.024,.040,Math.abs(z-zb))); }      /* a headband presses the hair in */
      const D=mix(L,lo+t,sm(0,.8,h)); if(Math.abs(D-L)>1e-5){ moved=true; x=a[0]+v[0]*D; y=a[1]+v[1]*D; z=a[2]+v[2]*D; } }
    if(b>.03&&beard){ const L=Math.hypot(x,y+.02)||1, w=sm(0,.7,b)*beard, chin=sm(1.60,1.55,z)*sm(-.05,-.10,y); x+=x/L*w; y+=(y+.02)/L*w; z-=w*(.25+1.1*chin); moved=true; }
    q.p=[x,y,z]; }
  if(!moved){ g.dispose(); return src; }
  for(let i=0;i<n;i++) P.setXYZ(i,...at.get(ks[i]).p);
  /* smooth shading again, across the seams */
  const I=g.index, A=new THREE.Vector3(), B=new THREE.Vector3(), D=new THREE.Vector3();
  for(let f=0;f<I.count;f+=3){ const a=I.getX(f), b=I.getX(f+1), c=I.getX(f+2); A.fromBufferAttribute(P,a); B.fromBufferAttribute(P,b).sub(A); D.fromBufferAttribute(P,c).sub(A); B.cross(D); for(const i of [a,b,c]){ const q=at.get(ks[i]).nn; q[0]+=B.x; q[1]+=B.y; q[2]+=B.z; } }
  const M=g.attributes.normal=src.attributes.normal.clone();
  for(let i=0;i<n;i++){ const q=at.get(ks[i]), v=U.getY(i)*N, u=U.getX(i)*N; if(inside(u,v)||(q.h/q.c<.02&&q.b/q.c<.02)) continue; const L=Math.hypot(...q.nn);
    if(CLOSE[style]&&q.b/q.c<.02){ /* hair this close: the skull's own direction, or the fold the long hair had at the neck shows as a dark line */ const [x,y,z]=q.p, e=.002, f=inSkull(x,y,z), G=[inSkull(x+e,y,z)-f,inSkull(x,y+e,z)-f,inSkull(x,y,z+e)-f], l=Math.hypot(...G)||1, k=sm(.1,.9,q.h/q.c); const r=G.map((v,c)=>mix(L>1e-12?q.nn[c]/L:v/l,v/l,k)), R=Math.hypot(...r)||1; M.setXYZ(i,r[0]/R,r[1]/R,r[2]/R); continue; }
    if(L>1e-12) M.setXYZ(i,q.nn[0]/L,q.nn[1]/L,q.nn[2]/L); }
  return g;
}

/* ---------- hats, glasses, long hair: built round the skull, x right, y up, z back (the face is at minus) ---------- */
const mat=(col,o)=>{ const m=new THREE.MeshStandardMaterial(Object.assign({color:col,roughness:.85,metalness:0,transparent:true,opacity:1},o)); m.userData.own=1; return m; };
let STR=null;
function strands(){ if(STR) return STR; const c=document.createElement('canvas'); c.width=256; c.height=64; const g=c.getContext('2d');
  for(let x=0;x<256;x++){ const v=120+hash(x,1)*80+hash(x>>3,2)*55; g.fillStyle=`rgb(${v|0},${v|0},${v|0})`; g.fillRect(x,0,1,64); }
  STR=new THREE.CanvasTexture(c); STR.encoding=THREE.LinearEncoding; STR.wrapS=STR.wrapT=THREE.RepeatWrapping; return STR; }
/* a surface from a function of two numbers 0..1 */
function sheet(nu,nv,fn){ const p=[], uv=[], ix=[]; for(let j=0;j<=nv;j++) for(let i=0;i<=nu;i++){ p.push(...fn(i/nu,j/nv)); uv.push(i/nu,j/nv); }
  for(let j=0;j<nv;j++) for(let i=0;i<nu;i++){ const a=j*(nu+1)+i, b=a+nu+1; ix.push(a,b,a+1,b,b+1,a+1); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(p,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); g.setIndex(ix); g.computeVertexNormals();
  /* a surface that closes on itself: one normal along the join */
  const M=g.attributes.normal, P=g.attributes.position; for(let j=0;j<=nv;j++){ const a=j*(nu+1), b=a+nu; if(Math.hypot(P.getX(a)-P.getX(b),P.getY(a)-P.getY(b),P.getZ(a)-P.getZ(b))<1e-5){ const v=new THREE.Vector3(M.getX(a)+M.getX(b),M.getY(a)+M.getY(b),M.getZ(a)+M.getZ(b)).normalize(); M.setXYZ(a,v.x,v.y,v.z); M.setXYZ(b,v.x,v.y,v.z); } }
  return g; }
const TAU=Math.PI*2;
/* the head at angle a (0 = back, going round) and height y, `off` metres outside it */
function ringAt(a,y,off){ const v=Math.min(1,Math.abs(y-1.69)/.117), r=Math.pow(Math.max(0,1-Math.pow(v,2.4)),1/2.4), c=Math.cos(a), s=Math.sin(a), w=Math.pow(Math.pow(Math.abs(c),2.4)+Math.pow(Math.abs(s),2.4),-1/2.4); return [s*(.0795*r*w+off),y,-.012+c*((c<0?.117:.095)*r*w+off)]; }
/* a crown: from the brim line up to the top; lift = how high the cloth stands over the skull */
function crown(m,off,lift,low,seg){ return new THREE.Mesh(sheet(seg||28,10,(u,t)=>{ const a=u*TAU, base=low+hatTilt(Math.cos(a)), e=t*Math.PI/2, yy=base+(1.808+lift-base)*Math.sin(e), w=Math.pow(Math.cos(e),.72), b=ringAt(a,Math.min(base,1.73),off);
  return [b[0]*w,yy,-.012+(b[2]+.012)*w]; }),m); }
const hatTilt=c=>-.016*(c+1)/2+.012;      /* a hat sits a little higher over the forehead than at the back */
function tube(pts,r,m,seg,closed){ return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p)),!!closed,'catmullrom',.5),seg||32,typeof r==='number'?r:.01,8,!!closed),m); }
function hatOf(kind,col,out){
  const m=mat(col,{side:THREE.DoubleSide}), dark=mat(new THREE.Color(col).multiplyScalar(.62).getHex(),{side:THREE.DoubleSide});
  if(kind==='cap'||kind==='capback'){
    const g=new THREE.Group(); g.add(crown(m,.013,.022,1.712)); const s=kind==='cap'?-1:1, z0=kind==='cap'?-.012-.122-.006:-.012+.095+.006;
    const y0=1.712+hatTilt(s)+.004;
    /* the peak: two skins joined at the edge, curved down at the sides */
    const peak=(dy)=>sheet(16,6,(u,t)=>{ const a=(u-.5)*2, x=a*.074*(1-.05*t), edge=Math.sqrt(Math.max(0,1-a*a*.93)); const b=ringAt(kind==='cap'?Math.PI-a*1.02:a*1.02,1.715,.0125), zz=mix(b[2],z0+s*.078*edge,t); return [mix(b[0]*(kind==='cap'?1:1),x,t),mix(1.7135+hatTilt(s*Math.cos(a*1.02)),y0-.010-.016*a*a,sm(0,1,t*.75+.25*t*t))+dy*(1-.6*t)*(1-a*a*a*a),zz]; });
    g.add(new THREE.Mesh(peak(.004),m),new THREE.Mesh(peak(-.002),dark));
    const but=new THREE.Mesh(new THREE.SphereGeometry(.007,10,8),m); but.scale.y=.6; but.position.set(0,1.831,-.012); g.add(but);
    /* seams of the panels, and the band round the bottom */
    for(let i=0;i<3;i++){ const a0=i*Math.PI/3+Math.PI/6*0, pts=[]; for(let k=-8;k<=8;k++){ const e=(1-Math.abs(k)/8)*Math.PI/2, a=k<0?a0:a0+Math.PI, base=1.712+hatTilt(Math.cos(a)), b=ringAt(a,Math.min(base,1.73),.0135), w=Math.pow(Math.cos(e),.72); pts.push([b[0]*w,base+(1.830-base)*Math.sin(e)+.0004,-.012+(b[2]+.012)*w]); } g.add(tube(pts,.0011,dark,48)); }
    out.add(g); }
  else if(kind==='beanie'){ const g=crown(m,.012,.030,1.702,64); /* ribs */ const P=g.geometry.attributes.position; for(let i=0;i<P.count;i++){ const u=i%65, k=1+(u%2?.012:-.004); P.setX(i,P.getX(i)*k); P.setZ(i,-.012+(P.getZ(i)+.012)*k); } g.geometry.computeVertexNormals(); out.add(g);
    out.add(new THREE.Mesh(sheet(64,5,(u,t)=>{ const a=u*TAU, y=1.702+hatTilt(Math.cos(a))+t*.040, b=ringAt(a,1.725,.014+.005*Math.sin(Math.PI*clamp(t*1.02,0,1))+(Math.round(u*64)%2?.0012:0)); return [b[0],y,b[2]]; }),m)); }
  else if(kind==='helmet'){                                     /* a shell down over the ears, vents, ear guards, a clear visor and a chin strap */
    const rim=a=>{ const f=-Math.cos(a), k=Math.abs(Math.sin(a)); return f>0?1.742-.080*sm(.74,.99,k):1.662-.020*sm(0,1,-f); };
    out.add(new THREE.Mesh(sheet(40,12,(u,t)=>{ const a=u*TAU, base=rim(a), e=t*Math.PI/2, w=Math.pow(Math.max(0,Math.cos(e)),.50), b=ringAt(a,1.72,.020); return [b[0]*w,base+(1.834-base)*Math.pow(Math.sin(e),.92),-.012+(b[2]+.012)*w]; }),m));
    out.add(new THREE.Mesh(sheet(40,1,(u,t)=>{ const a=u*TAU, b=ringAt(a,1.72,.0215); return [b[0],rim(a)-.003+t*.012,b[2]]; }),dark));
    for(const s of [-1,1]) for(let i=0;i<3;i++){ const v=new THREE.Mesh(new THREE.BoxGeometry(.012,.004,.034),dark); v.position.set(s*(.030+.018*i),1.834-.006*i-.004*i*i,-.03+.012*i); v.rotation.z=-s*(.15+.18*i); out.add(v); }
    out.add(new THREE.Mesh(sheet(20,4,(u,t)=>{ const a=Math.PI+(u-.5)*2.3, b=ringAt(a,1.70,.030+.006*t); return [b[0],1.738-t*.075,b[2]]; }),mat(0xcfe3f2,{side:THREE.DoubleSide,opacity:.28,roughness:.1,depthWrite:false})));
    out.add(tube([[-.088,1.665,-.02],[-.070,1.600,-.055],[0,1.562,-.098],[.070,1.600,-.055],[.088,1.665,-.02]],.0022,dark,32)); }
  else if(kind==='bucket'){ out.add(new THREE.Mesh(sheet(40,12,(u,t)=>{ const a=u*TAU, base=1.742+hatTilt(Math.cos(a)); if(t<.5){ const k=t/.5, b=ringAt(a,1.715,mix(.050,.014,k)); return [b[0],base-.050*(1-k),b[2]]; }
      const k=(t-.5)/.5, b=ringAt(a,1.715,.014), h=Math.min(1,k/.62), w=k<.62?mix(1,.86,h):mix(.86,0,(k-.62)/.38); return [b[0]*w,base+.082*Math.pow(h,.9)+.004*(k>.62?1:0),-.012+(b[2]+.012)*w]; }),m));
    out.add(new THREE.Mesh(sheet(40,1,(u,t)=>{ const a=u*TAU, b=ringAt(a,1.715,.0155); return [b[0]*(1-.02*t),1.742+hatTilt(Math.cos(a))+.002+t*.014,-.012+(b[2]+.012)*(1-.02*t)]; }),dark)); }
  else if(kind==='cowboy'){ const base=a=>1.732+hatTilt(Math.cos(a))*.6;
    const brim=dy=>sheet(48,8,(u,t)=>{ const a=u*TAU, s=Math.sin(a), b=ringAt(a,1.72,.012), R=mix(0,.078+.012*Math.abs(Math.cos(a)),t), up=.050*Math.pow(Math.abs(s),3)*t*t-.014*t*t*Math.abs(Math.cos(a)); return [b[0]+s*R*(1-.18*Math.abs(s)*t),base(a)+up+dy,b[2]+Math.cos(a)*R]; });
    out.add(new THREE.Mesh(brim(.002),m),new THREE.Mesh(brim(-.002),dark));
    /* the crown: straight sides, then a top with a dip along the middle and a pinch at the front */
    out.add(new THREE.Mesh(sheet(48,14,(u,t)=>{ const a=u*TAU, b=ringAt(a,1.72,.012), k=Math.min(1,t/.6), q=t<.6?1-.13*k:mix(.87,0,(t-.6)/.4), front=(1-Math.cos(a))/2, x=b[0]*q*(1-.22*front*k), z=-.012+(b[2]+.012)*q; const dip=t>.6?.030*sm(0,1,(t-.6)/.4)*(1-.3*front):0; return [x,base(a)+.108*k-dip-.010*front*k,z]; }),m));
    out.add(new THREE.Mesh(sheet(48,1,(u,t)=>{ const a=u*TAU, b=ringAt(a,1.72,.0135), q=1-.03*t; return [b[0]*q*(1-.03*t*(1-Math.cos(a))/2),base(a)+.003+t*.020,-.012+(b[2]+.012)*q]; }),dark)); }
  else if(kind==='band') out.add(new THREE.Mesh(sheet(48,4,(u,t)=>{ const a=u*TAU, y=1.728+hatTilt(Math.cos(a))+t*.036, b=ringAt(a,y,mix(out.hairOff,.0045,sm(.1,.75,-Math.cos(a)))+.003*Math.sin(Math.PI*t)); return [b[0],y,b[2]]; }),m)); }
function glassesOf(kind,col,out){
  const f=mat(col,{roughness:.35,metalness:kind==='aviator'?.5:0}), sun=kind==='sun'||kind==='aviator', EX=.0325, EY=1.684;
  const lens=new THREE.MeshStandardMaterial({color:sun?(kind==='aviator'?0x3a2f22:0x101215):0xdfeaf2,roughness:.12,metalness:0,transparent:true,opacity:sun?.9:.14,depthWrite:false,side:THREE.DoubleSide}); lens.userData.own=1;
  /* the outline of the left-hand lens, from its middle; q = sideways, + away from the nose */
  const [w,h,p,drop,r]={square:[.0265,.0190,4.5,.004,.0018],round:[.0235,.0235,2,.003,.0014],sun:[.0290,.0205,3.6,.004,.0024],aviator:[.0290,.0245,2.5,.007,.0011]}[kind];
  const wrap=x=>-.129+.62*Math.pow(Math.max(0,Math.abs(x)-.008),1.9)*4.4;            /* follows the face round to the sides */
  const outline=s=>{ const a=[]; for(let i=0;i<28;i++){ const t=i/28*TAU, c=Math.cos(t), n=Math.sin(t), pw=2/p; let q=Math.sign(c)*Math.pow(Math.abs(c),pw)*w, y=Math.sign(n)*Math.pow(Math.abs(n),pw)*h; if(kind==='aviator'){ q+=(-y/h)*.004*(y<0?1:.3); y*=y<0?1.08:.86; } if(kind==='sun') y*=1-.16*(q<0?1:0); const x=s*(EX+.001+q); a.push([x,EY-drop+y+(sun&&q>0?.002:0),wrap(x)-.0*y]); } return a; };
  for(const s of [-1,1]){ const o=outline(s); out.add(tube(o,r,f,56,true));
    const g=new THREE.BufferGeometry(), c=[s*(EX+.001),EY-drop,wrap(EX)-.0015], ps=[...c]; o.forEach(q=>ps.push(...q)); const ix=[]; for(let i=0;i<28;i++) ix.push(0,1+i,1+(i+1)%28); g.setAttribute('position',new THREE.Float32BufferAttribute(ps,3)); g.setIndex(ix); g.computeVertexNormals();
    const L=new THREE.Mesh(g,lens); L.userData.lens=1; out.add(L);
    const xo=s*(EX+.001+w), ho=EY-drop+h*.55; out.add(tube([[xo*.995,ho,wrap(xo)],[s*.0725,ho+.001,wrap(xo)+.012],[s*.0805,ho,-.055],[s*.0835,ho-.001,-.012],[s*.0815,ho-.012,.010],[s*.078,ho-.030,.018]],Math.max(.0013,r*.8),f,36)); }
  const by=EY-drop+h*(kind==='aviator'?.62:.38), bx=EX+.001-w*(kind==='round'?.93:.97); out.add(tube([[-bx,by,wrap(bx)],[0,by+.004,-.1335],[bx,by,wrap(bx)]],r*.9,f,14)); if(kind==='aviator') out.add(tube([[-bx-.004,by+.009,wrap(bx)],[0,by+.0115,-.134],[bx+.004,by+.009,wrap(bx)]],r,f,14)); }
/* how far down hair that hangs goes, how far round to the face, and how full it is */
const HANG={long:[1.435,1.9,.013],shoulder:[1.515,2.05,.016],bob:[1.585,2.2,.019]};
function hairOf(style,col,hat,out){
  const c=new THREE.Color(col==null?0x4b3524:col).multiplyScalar(1.5), m=mat(c,{map:strands(),side:THREE.DoubleSide});
  if(HANG[style]){ const [end,half,body]=HANG[style];
    /* a curtain from ear to ear round the back, falling to the shoulders, with ends of uneven length */
    const lay=(off0,len,ph)=>sheet(44,12,(u,t)=>{ const a=(u-.5)*2*half, e=Math.abs(u-.5)*2, top=mix(hat?1.735:1.785,1.725,Math.pow(e,2)), bot=len+.020*Math.pow(e,3)+.012*hash(Math.round(u*44),7), y=mix(top,bot,t), off=mix(off0,.016,Math.pow(e,4))*sm(0,.38,t)-.002*(1-t), b=ringAt(a,Math.max(y,1.665),off+body*Math.sin(Math.PI*clamp(t*1.25,0,1))+.0035*Math.sin(a*11+ph)*t-(style==='bob'?.020*sm(.55,1,t):0));
      const fall=sm(1.62,1.46,y), k=1+.10*fall*(1-e*.3); return [b[0]*k,y,-.012+(b[2]+.012)*k+.020*fall*(1-e)]; });
    out.add(new THREE.Mesh(lay(.017,end,0),m),new THREE.Mesh(lay(.010,end+.010,2),m)); }
  if(style==='tied'){ const y0=hat?1.665:1.715, pts=[[0,y0-.004,.076],[0,y0+.006,.100],[0,y0-.012,.122],[0,y0-.070,.128],[0,y0-.145,.116],[0,y0-.205,.110]], cv=new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p)));
    out.add(new THREE.Mesh(sheet(18,22,(u,t)=>{ const p=cv.getPoint(t), d=cv.getTangent(t), s=new THREE.Vector3(1,0,0), n=new THREE.Vector3().crossVectors(d,s).normalize(), r=(t<.2?mix(.011,.030,sm(0,1,t/.2)):.030*Math.pow(1-(t-.2)/.8,.5)+.001)*(1+.05*Math.sin(u*TAU*5)), a=u*TAU; return [p.x+Math.cos(a)*r*1.25,p.y+n.y*Math.sin(a)*r,p.z+n.z*Math.sin(a)*r]; }),m));
    const b=new THREE.Mesh(new THREE.TorusGeometry(.0135,.004,8,16),mat(0x1c1e22)); b.position.set(0,y0+.003,.092); out.add(b); }
  if(style==='bun'&&!hat){ const b=new THREE.Mesh(new THREE.SphereGeometry(.034,20,16),mat(c,{map:strands()})); b.scale.set(1.08,.86,.92); b.rotation.x=-.75; b.position.set(0,1.772,.090); out.add(b); const t=new THREE.Mesh(new THREE.TorusGeometry(.020,.005,8,18),m); t.rotation.x=-.75; t.position.set(0,1.757,.076); out.add(t); } }

/* ---------- putting it on a figure ----------
   The pictures and head shapes are kept for the look in use (every figure of the player shares them) and dropped when it changes. */
const KEEP={fleece:[],fit:[],short:[],shortG:[],body:[],head:[],hair:[],geo:[],locks:[]};
/* the last two of each are kept: yours, and the other hockey player's */
function kept(kind,key,make){ const K=KEEP[kind], i=K.findIndex(q=>q.key===key); if(i>=0){ const q=K.splice(i,1)[0]; K.push(q); return q.val; }
  const val=make(); K.push({key,val}); if(K.length>2){ const old=K.shift().val; if(old&&old.dispose&&!old.isSource&&!K.some(q=>q.val===old)) setTimeout(()=>old.dispose(),0); } return val; }
const js=(o,ks)=>JSON.stringify(ks.map(k=>o[k]));
function norm(o){ const w=Object.assign({},o); for(const k in LIST) if(!LIST[k].some(a=>a[0]===w[k])) w[k]=LIST[k][0][0]; return w; }
function dress(J,spec,order){
  const o=norm(spec); let hm=null; const hat=o.hat!=='none'&&o.hat!=='band', gone=[];
  const all=[]; J.model.traverse(m=>{ if(m.isSkinnedMesh) all.push(m); }); all.forEach(m=>{ const mt=m.material, src=mt.map, nm=mt.name; if(!src||!src.image) return;
    if(/opacity/i.test(nm)){ if(o.hairStyle!=='curly'||o.hat!=='none') gone.push(m); else if(o.hair!=null){ mt.map=kept('hair',js(o,['hair']),()=>hairPaint(src,o)); m.geometry=kept('locks','1',((g)=>()=>locks(g))(m.geometry)); evenLight(mt); } }
    else if(/head/i.test(nm)){ hm=m; const plain=o.hairStyle==='curly'&&o.hat==='none'&&o.skin==null&&o.hair==null&&o.beard==='none'&&FLAT[o.hairStyle]==null&&!STRAIGHT[o.hairStyle];
      if(!plain) mt.map=kept('head',js(o,['skin','hair','beard','beardC'])+(FLAT[o.hairStyle]==null?STRAIGHT[o.hairStyle]?'straight':'':o.hairStyle),()=>headPaint(src,o));
      const g=m.geometry; m.geometry=kept('geo',js(o,['hairStyle','beard'])+(hat?1:o.hat==='band'?2:0),()=>{ const n=headGeo(g,o); if(n===g) n.isSource=true; return n; }); }
    else if(window.OUTFIT&&OUTFIT.on(o)) OUTFIT.body(J,m,o,order,{kept,js,pixels,texture,bodyPaint,mat,sheet,tube});
    else if(o.skin!=null||o.top!=null||o.pants!=null||o.shoes!=null) mt.map=kept('body',js(o,['skin','top','pants','shoes']),()=>bodyPaint(src,o)); });
  for(const m of gone) m.parent.remove(m);
  if(hm) wear(J,hm,o,null,order);
}
/* hair that hangs, hat and glasses on the head bone. `eye`: the middle between the eyes of another model (js/enh/faces.js), to fit them to her head */
const EYEM=[0,1.686,-.094];
function wear(J,hm,o,eye,order){
  const i=hm.skeleton.bones.indexOf(J.head), hat=o.hat!=='none'&&o.hat!=='band'; if(i<0) return null;
  const g=new THREE.Group(); g.name='headwear'; g.hairOff=HAIROFF[o.hairStyle]||.018;
  hairOf(o.hairStyle,o.hair,hat,g); if(o.hat!=='none') hatOf(o.hat,o.hatC,g); const spec=new THREE.Group(); if(o.glasses!=='none') glassesOf(o.glasses,o.glassesC,spec);
  if(eye) for(const [q,k] of [[g,1.05],[spec,.97]]) q.traverse(m=>{ if(m.isMesh){ m.updateMatrix(); m.geometry.applyMatrix4(m.matrix).translate(-EYEM[0],-EYEM[1],-EYEM[2]).scale(k,k,k).translate(eye[0],eye[2],eye[1]); m.position.set(0,0,0); m.rotation.set(0,0,0); m.scale.set(1,1,1); } });
  while(spec.children.length) g.add(spec.children[0]);
  if(!g.children.length) return null;
  /* from "x right, y up, z back" to the model's space, then to the head bone's */
  const m=new THREE.Matrix4().set(-1,0,0,0, 0,0,1,0, 0,1,0,0, 0,0,0,1).premultiply(hm.bindMatrix).premultiply(hm.skeleton.boneInverses[i]);
  g.matrixAutoUpdate=false; g.matrix.copy(m); J.head.add(g); J.wear=g;
  g.traverse(q=>{ if(!q.isMesh) return; q.name='head_wear'; q.frustumCulled=false; q.castShadow=false; if(order) q.renderOrder=order; });
  return g;
}
/* ---------- the Player screen (⚙️ Player → Customize) ----------
   Choices on one side, him on the other: drag to turn him round. He is drawn only when something changes, with a small renderer of its own that is
   let go when the screen shuts. */
const PARTS=[['Face',[['skin','Skin tone'],['glasses','Glasses'],['glassesC','Frame color','glasses']]],
  ['Hair',[['hairStyle','Style'],['hair','Color','','bald']]],
  ['Beard',[['beard','Facial hair'],['beardC','Color','beard']]],
  ['Headwear',[['hat','Headwear'],['hatC','Color','hat']]],
  ['Clothes',[['outfit','Outfit'],['topK','Top'],['top','Top color'],['patch','Badge'],['legK','Bottoms'],['pants','Bottoms color'],['shoes','Shoes']]],
  ['Body',[['height','Height'],['build','Build']]]];
const NAMES={skin:'Model\u2019s own',hair:'Model\u2019s own',beardC:'Same as hair',top:'Red (as made)',pants:'Dark jeans (as made)',shoes:'Gray (as made)'}, OWN={skin:0xc5906e,hair:0x48352a,top:0xad3735,pants:0x1c2430,shoes:0x4a5058};
let UI=null, part='Face';
const el=(t,c,x)=>{ const e=document.createElement(t); if(c) e.className=c; if(x!=null) e.textContent=x; return e; };
const css=n=>'#'+(n|0).toString(16).padStart(6,'0');
const feet=m=>{ const i=Math.round(m*39.3701); return Math.floor(i/12)+'\u2032'+i%12+'\u2033'; };
function stage(cv){                                              /* the little scene he stands in */
  const r=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true}); r.setPixelRatio(Math.min(2,devicePixelRatio||1));
  const sc=new THREE.Scene(), cam=new THREE.PerspectiveCamera(26,1,.05,20), rig=PEOPLE.build(PEOPLE.look(),{}); sc.add(rig);
  sc.add(new THREE.HemisphereLight(0xeaf2ff,0x6a665e,.82)); const sun=new THREE.DirectionalLight(0xfff2dd,.62); sun.position.set(-2.5,4,-4); sc.add(sun);
  const st={turn:-.45,asked:0,close:-1,to:1};
  const draw=()=>{ st.asked=0; if(!UI||!UI.st) return; const w=cv.clientWidth, h=cv.clientHeight; if(!w||!h) return; const q=r.getSize(new THREE.Vector2()); if(q.x!==w||q.y!==h) r.setSize(w,h,false);
    st.close=st.close<0?st.to:st.close+(st.to-st.close)*.25; if(Math.abs(st.to-st.close)<.004) st.close=st.to; else ask();
    const H=PEOPLE.look().height, k=st.close, y=mix(H*.5,H*.93,k), tall=mix(H*1.16,.50,k), wide=mix(.95,.42,k), a=w/h, t=Math.tan(cam.fov*Math.PI/360)*2, d=Math.max(tall/t,wide/(t*a)); cam.aspect=a; cam.position.set(0,y+.03*d,-d); cam.lookAt(0,y,0); cam.updateProjectionMatrix();
    rig.rotation.y=st.turn; r.render(sc,cam); };
  const ask=()=>{ if(!st.asked) st.asked=requestAnimationFrame(draw); };
  let on=null; cv.addEventListener('pointerdown',e=>{ on=e.clientX; try{ cv.setPointerCapture(e.pointerId); }catch(_){} });
  cv.addEventListener('pointermove',e=>{ if(on==null) return; st.turn+=(e.clientX-on)*.011; on=e.clientX; ask(); });
  for(const t of ['pointerup','pointercancel','lostpointercapture']) cv.addEventListener(t,()=>{ on=null; });
  return {st,ask,dress(){ PEOPLE.mount(rig,PEOPLE.look(),{}); PEOPLE.pose(rig,{gv:0}); ask(); }, end(){ if(st.asked) cancelAnimationFrame(st.asked); PEOPLE.dispose(rig); r.dispose(); if(r.forceContextLoss) r.forceContextLoss(); }}; }
function choose(o){ PEOPLE.set(o); if(UI&&UI.st) UI.st.dress(); rows(); }
function rows(){ if(!UI) return; const L=PEOPLE.look(), box=UI.rows, top=box.scrollTop; box.textContent='';
  for(const b of UI.tabs.children){ const on=b.dataset.p===part; b.classList.toggle('on',on); b.setAttribute('aria-selected',on?'true':'false'); }
  for(const [key,label,needs,unless] of PARTS.find(p=>p[0]===part)[1]){
    if(key==='patch'&&!(window.OUTFIT&&OUTFIT.on(L))||needs&&L[needs]==='none'||unless&&L.hairStyle===unless) continue;
    const r=el('div','plRow'); r.appendChild(el('div','plLab',label)); const w=el('div','plSet'); r.appendChild(w); box.appendChild(r);
    if(key==='outfit'){ if(!window.OUTFIT){ r.remove(); continue; } for(const [t,o] of OUTFIT.SETS){ const now=Object.keys(o).every(k=>L[k]===o[k]), b=el('button','plChip'+(now?' on':''),t); b.type='button'; b.setAttribute('aria-pressed',now?'true':'false'); b.onclick=()=>choose(o); w.appendChild(b); } }
    else if(LIST[key]) for(const [v,t] of LIST[key]){ const b=el('button','plChip'+(L[key]===v?' on':''),t); b.type='button'; b.setAttribute('aria-pressed',L[key]===v?'true':'false'); b.onclick=()=>choose({[key]:v}); w.appendChild(b); }
    else if(COLORS[key]){ const sw=(v,name)=>{ const on=L[key]===v, b=el('button','plSw'+(on?' on':'')); b.type='button'; b.style.background=css(v==null?key==='beardC'?(L.hair==null?OWN.hair:L.hair):OWN[key]:v); b.title=name; b.setAttribute('aria-label',label+': '+name); b.setAttribute('aria-pressed',on?'true':'false'); b.onclick=()=>choose({[key]:v}); if(v==null) b.classList.add('own'); w.appendChild(b); };
      if(NAMES[key]) sw(null,NAMES[key]); COLORS[key].forEach((c,i)=>sw(c,'color '+(i+1)));
      const mine=L[key]!=null&&!COLORS[key].includes(L[key]), pick=el('label','plSw plAny'+(mine?' on':'')), inp=el('input'); pick.title='Any color'; inp.type='color'; inp.setAttribute('aria-label',label+': any color'); inp.value=css(L[key]==null?OWN[key]||OWN.hair:L[key]); if(mine) pick.style.background=css(L[key]); inp.onchange=()=>choose({[key]:parseInt(inp.value.slice(1),16)}); pick.append(inp); w.appendChild(pick); }
    else { const h=key==='height', [d,a,b]=h?[.02,1.52,1.98]:[.04,.84,1.16], go=(t,n,x)=>{ const q=el('button','plChip plStep',t); q.type='button'; q.setAttribute('aria-label',n); q.onclick=()=>choose({[key]:clamp(+(L[key]+x).toFixed(3),a,b)}); return q; };
      w.append(go('\u2212',h?'Shorter':'Slimmer',-d),el('b','plVal',h?feet(L.height)+' \u00b7 '+L.height.toFixed(2)+' m':L.build<.94?'Slim':L.build>1.06?'Broad':'Average'),go('+',h?'Taller':'Broader',d)); } }
  box.scrollTop=top; }
function show(p){ part=p; if(UI){ UI.rows.scrollTop=0; if(UI.st){ UI.st.st.to=p==='Clothes'||p==='Body'?0:1; UI.st.ask(); } rows(); } }
function close(){ if(!UI) return; const u=UI; UI=null; if(u.st) u.st.end(); u.box.remove(); removeEventListener('resize',u.size); }
function open(){ if(UI||!window.PEOPLE) return; const x=document.getElementById('setX'); if(x&&document.getElementById('settings').classList.contains('on')) x.click();
  const box=el('div'); box.id='playerBox'; box.setAttribute('role','dialog'); box.setAttribute('aria-label','Player');
  for(const t of ['pointerdown','pointermove','click','touchstart','touchmove','wheel','dblclick']) box.addEventListener(t,e=>e.stopPropagation(),{passive:true});
  const head=el('div','plHead'), done=el('button','plDone','Done'), again=el('button','plReset','Reset look'); head.append(el('b','','Player'),again,done); done.type=again.type='button'; done.onclick=close;
  again.onclick=()=>{ const {height,build}=PEOPLE.look(); choose(Object.assign({},PEOPLE.DEFAULT,{height,build})); };
  const cv=el('canvas','plView'); cv.setAttribute('aria-label','Your player: drag to turn'); const right=el('div','plSide'), tabs=el('div','setTabs plTabs'), list=el('div','plRows'); tabs.setAttribute('role','tablist');
  for(const [p] of PARTS){ const b=el('button','',p); b.type='button'; b.dataset.p=p; b.setAttribute('role','tab'); b.onclick=()=>show(p); tabs.appendChild(b); }
  right.append(tabs,list); const mid=el('div','plMid'); mid.append(cv,right); box.append(head,mid); document.body.appendChild(box);
  UI={box,tabs,rows:list,st:null,size:()=>{ if(UI&&UI.st) UI.st.ask(); }}; addEventListener('resize',UI.size);
  try{ UI.st=stage(cv); }catch(e){ console.warn('player view',e); cv.style.display='none'; }     /* no second 3D view on this device: the choices still work */
  show(part); const u=UI; if(u.st) u.st.dress(); if(PEOPLE.ready) PEOPLE.ready().then(()=>{ if(UI===u&&u.st) u.st.dress(); }); }
window.PLAYER={dress,wear,headPaint,headSteps,hairPaint,locks,evenLight,LIST,COLORS,norm,hairAt,beardAt,headGeo,open,close,isOpen:()=>!!UI,show};
/* the ⚙️ Player tab */
const btn=document.getElementById('personBtn'); if(btn) btn.addEventListener('click',e=>{ e.stopPropagation(); open(); });
const pace=document.getElementById('pacePick'); if(pace){ const mark=()=>{ let v='quick'; try{ v=window.WALK&&WALK.pace?WALK.pace():localStorage.getItem('ydPace')==='real'?'real':'quick'; }catch(e){} for(const b of pace.children) b.classList.toggle('on',b.dataset.pace===v); };
  pace.addEventListener('click',e=>{ e.stopPropagation(); const b=e.target.closest('button[data-pace]'); if(b&&window.WALK) WALK.pace(b.dataset.pace); mark(); }); mark(); }
})();
