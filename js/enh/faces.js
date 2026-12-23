/* A face of their own for everybody who isn't you (owner 2026-12-22: "make sure they are using random appearances … the customers were all the
   same character with different clothes"). There are two person models, one of each sex. FACES makes different people of them: the shape of the
   head and face, eyes, hair style, beard, glasses, hat and build. js/enh/crowd.js puts it on the figure; the colors stay the caller's.
   roll(R,o,opt) says who somebody is, as plain numbers (tools/tests/faces.test.js); like(a,b) how much two people look alike; meet(...) somebody
   who doesn't look like the ones already there. Points are in the model's own space: x = their left, y = back, z = up, metres. */
(()=>{
'use strict';
const clamp=(v,a,b)=>v<a?a:v>b?b:v, mix=(a,b,t)=>a+(b-a)*t, sm=(a,b,v)=>{ const t=clamp((v-a)/(b-a),0,1); return t*t*(3-2*t); }, bell=(v,m,w)=>Math.exp(-(v-m)*(v-m)/(w*w));
const rng=h=>()=>{ h=(h+0x6D2B79F5)>>>0; let t=Math.imul(h^h>>>15,1|h); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
const hash=s=>{ let h=2166136261; for(const c of String(s)) h=Math.imul(h^c.charCodeAt(0),16777619)>>>0; return h; };
const lum=h=>.3*(h>>16&255)+.59*(h>>8&255)+.11*(h&255);

/* ---------- who somebody is ---------- */
/* [style, how common, how common for the young] */
const MEN=[['short',26,34],['crop',20,18],['curly',14,20],['buzz',13,10],['swept',10,8],['bald',11,0],['afro',5,6],['tied',3,2],['long',3,3],['bun',2,2]];
const WOMEN=[['tail',20,30],['long',24,30],['bob',22,14],['shoulder',18,18],['bun',10,8],['pixie',11,0],['afro',6,0]];
const BEARDS=[['none',46],['stubble',18],['short',14],['full',10],['goatee',7],['mustache',5]];
const EYES=[0x4a2f1c,0x5c4326,0x6a5a34,0x4f6b4a,0x5b7f9e,0x6f8791];
const HATC=[0x1c1e22,0x243044,0x8e2f2f,0x2f6b4f,0xc9b48a,0xe7e2d8], FRAME=[0x17181b,0x17181b,0x5a3a22,0xb9a06a,0xaeb4ba,0x1d4e89], LIPS=[null,null,null,0xb5505c,0x9c3f4a,0xc0686c];
const GRAY=[0x8d8f92,0xb4b2ac,0x6e6c6a];
/* the numbers that shape a face, each -1..1, most of them near the middle */
const SHAPE=['jaw','cheek','long','chin','noseW','noseL','noseUp','eyeGap','eyeSize','eyeTilt','brow','ridge','mouth','lips','full','size'];
function odds(R,list,i){ let n=0; for(const q of list) n+=q[i]; let k=R()*n; for(const q of list){ k-=q[i]; if(k<0) return q[0]; } return list[0][0]; }
function roll(R,o,opt){ opt=opt||{}; const young=!!opt.young, dark=lum(o.skin)<120, f={shape:{}};
  for(const k of SHAPE) f.shape[k]=clamp((R()+R()-1)*1.35,-1,1);
  f.style=odds(R,o.fem?WOMEN:MEN,young?2:1);
  if(f.style==='afro'&&!dark) f.style=o.fem?'bob':'curly';
  if(dark&&(f.style==='swept'||f.style==='long'&&!o.fem)) f.style=R()<.5?'buzz':'afro';
  const b=odds(R,BEARDS,1), g=R(), h=R(), a=R(), hc=R(); f.beard=o.fem||young?'none':b;
  const gl=R(); f.glasses=g<(young?.18:.30)?(gl<.6?'square':'round'):'none'; f.glassesC=FRAME[Math.floor(R()*FRAME.length)];
  f.hat='none'; if(!young&&(opt.staff?h<.35:h<.16)&&f.style!=='afro'&&f.style!=='bun') f.hat=opt.staff?'cap':a<.6?'cap':a<.75?'capback':'beanie';
  f.hatC=opt.hatC!=null?opt.hatC:HATC[Math.floor(hc*HATC.length)];
  const old=R(); f.gray=!young&&old<(f.style==='bald'?.45:.17)?GRAY[Math.floor(old*97)%GRAY.length]:null;
  if(!o.fem&&f.style==='curly'&&lum(f.gray==null?o.hair:f.gray)>95) f.style='short';      /* light curls show the skin through them */
  f.build=clamp(1+(R()+R()-1)*(young?.10:.15)+(o.fem?-.01:.015),.88,1.16);
  f.eye=EYES[Math.floor(R()*(dark?2:EYES.length))]; const l=Math.floor(R()*LIPS.length); f.lips=o.fem&&!young?LIPS[l]:null;
  return f; }
/* 0 = nothing alike .. 1 = the same person in other clothes. What you notice first counts most */
function like(a,b){ if(a.fem!==b.fem) return 0; const f=a.face, g=b.face; if(!f||!g) return 0; const near=(p,q)=>{ let d=0; for(const s of [16,8,0]) d+=Math.abs((p>>s&255)-(q>>s&255)); return clamp(1-d/120,0,1); };
  let d=0; for(const k of SHAPE) d+=Math.abs(f.shape[k]-g.shape[k]); const ha=f.gray==null?a.hair:f.gray, hb=g.gray==null?b.hair:g.gray;
  return .34*(f.style===g.style)+.16*near(ha,hb)+.14*near(a.skin,b.skin)+.12*(f.beard===g.beard)+.08*(f.glasses===g.glasses)+.06*(f.hat===g.hat)+.10*clamp(1-d/SHAPE.length/.8,0,1); }
/* make() until somebody turns up who isn't like anyone here: the least alike of eight */
function meet(make,here){ let best=null, bs=9; for(let i=0;i<8;i++){ const q=make(); let s=0; for(const p of here) if(p) s=Math.max(s,like(q,p)); if(s<bs){ bs=s; best=q; } if(bs<.5) break; } return best; }

/* ---------- the shape of the head ---------- */
/* the middle between the eyes, from the models' bones */
const EYE={m:[0,-.094,1.686,.0319],f:[0,-.0294,1.6121,.0300]};
/* where a point of the head goes. Nothing above the brow or down at the collar moves, so hats, hair and the neck still fit */
function warp(s,fem,p){ const E=EYE[fem?'f':'m'], k=E[3]/.0319; let x=p[0], y=p[1], z=p[2]; const X=x/k, D=-(y-E[1])/k, Z=(z-E[2])/k; if(Z>.045||Z<-.19) return p;
  const front=sm(-.05,.0,D), side=Math.sign(X), ax=Math.abs(X);
  let dx=0, dy=0, dz=0;
  dx+=X*(.115*s.jaw)*sm(-.02,-.07,Z)*sm(-.17,-.115,Z)*sm(-.12,-.07,D);
  dx+=X*(.055*s.cheek)*bell(Z,-.022,.03)*sm(-.07,-.02,D);
  const low=sm(-.015,-.10,Z)*sm(-.185,-.115,Z)*sm(-.06,.0,D); dz-=.0085*s.long*low;
  dy-=.0055*s.chin*bell(Z,-.100,.022)*front*bell(X,0,.032);
  const nose=sm(.022,.040,D)*bell(X,0,.019)*bell(Z,-.034,.018); dx+=X*.34*s.noseW*nose; dy-=.0062*s.noseL*nose; dz+=.0045*s.noseUp*nose;
  const ex=ax-.0319, eye=Math.exp(-(ex*ex+Z*Z)/(.021*.021))*front, wide=Math.exp(-(ex*ex+Z*Z)/(.032*.032))*front;
  dx+=side*(.0026*s.eyeGap*wide+ex*.13*s.eyeSize*eye); dz+=Z*.17*s.eyeSize*eye+ex*.13*s.eyeTilt*eye;
  const brow=bell(Z,.016,.012)*front*sm(.062,.035,ax); dz+=.0030*s.brow*brow; dy-=.0030*s.ridge*brow;
  const mouth=bell(Z,-.071,.013)*sm(.0,.02,D); dx+=X*.15*s.mouth*mouth*sm(.05,.03,ax); dz+=(Z+.071)*.28*s.lips*mouth*sm(.034,.02,ax); dy-=.0016*s.lips*mouth*sm(.03,.015,ax);
  const pad=Math.exp(-((ax-.046)*(ax-.046)+(Z+.052)*(Z+.052))/(.026*.026))*front; dx+=side*.0055*s.full*pad; dy-=.0040*s.full*pad;
  return [x+dx*k,y+dy*k,z+dz*k]; }
/* points that share a place (the seams of the picture) and the smooth direction of the surface there */
function smooth(P,I,ids,n){ const N=new Float32Array(n*3); for(let f=0;f<I.length;f+=3){ const a=I[f], b=I[f+1], c=I[f+2], ax=P.getX(a), ay=P.getY(a), az=P.getZ(a), bx=P.getX(b)-ax, by=P.getY(b)-ay, bz=P.getZ(b)-az, cx=P.getX(c)-ax, cy=P.getY(c)-ay, cz=P.getZ(c)-az, x=by*cz-bz*cy, y=bz*cx-bx*cz, z=bx*cy-by*cx;
    for(const q of [ids[a]*3,ids[b]*3,ids[c]*3]){ N[q]+=x; N[q+1]+=y; N[q+2]+=z; } }
  for(let i=0;i<N.length;i+=3){ const L=Math.hypot(N[i],N[i+1],N[i+2])||1; N[i]/=L; N[i+1]/=L; N[i+2]/=L; } return N; }
const WELD=new WeakMap();
function weld(g){ let w=WELD.get(g); if(w) return w; const P=g.attributes.position, n=P.count, at=new Map(), ids=new Int32Array(n); for(let i=0;i<n;i++){ const k=Math.round(P.getX(i)*2e4)+','+Math.round(P.getY(i)*2e4)+','+Math.round(P.getZ(i)*2e4); let q=at.get(k); if(q==null) at.set(k,q=at.size); ids[i]=q; }
  const I=g.index.array; WELD.set(g,w={ids,m:at.size,I,N:smooth(P,I,ids,at.size)}); return w; }
/* a copy of the geometry with this person's features; `puff(p,u,v)` may move a point first (hair with body) */
function shaped(src,s,fem,puff,flat){ const g=src.clone(), P=g.attributes.position=src.attributes.position.clone(), U=src.attributes.uv; g.userData={}; g.boundingSphere=null;
  for(let i=0;i<P.count;i++){ let p=[P.getX(i),P.getY(i),P.getZ(i)]; if(puff) p=puff(p,U.getX(i)*1024,U.getY(i)*1024); p=warp(s,fem,p); P.setXYZ(i,p[0],p[1],p[2]); }
  if(!flat){ const w=weld(src), N1=smooth(P,w.I,w.ids,w.m), M=g.attributes.normal=src.attributes.normal.clone();
    for(let i=0;i<P.count;i++){ const q=w.ids[i]*3, x=M.getX(i)+N1[q]-w.N[q], y=M.getY(i)+N1[q+1]-w.N[q+1], z=M.getZ(i)+N1[q+2]-w.N[q+2], L=Math.hypot(x,y,z)||1; M.setXYZ(i,x/L,y/L,z/L); } }
  return g; }
/* the triangles of g for which keep(u,v,y) holds at every corner */
function only(g,keep){ const o=g.clone(), I=g.index.array, U=g.attributes.uv, P=g.attributes.position, a=[], ok=i=>keep(U.getX(i)*1024,U.getY(i)*1024,P.getY(i)); for(let f=0;f<I.length;f+=3) if(ok(I[f])&&ok(I[f+1])&&ok(I[f+2])) a.push(I[f],I[f+1],I[f+2]); o.setIndex(a); return o; }
/* where her tail grew there is a hole: closed with a patch of plain hair */
function patched(g){ const w=weld(g), E=new Map(), I=w.I, P=g.attributes.position, U=g.attributes.uv; for(let f=0;f<I.length;f+=3) for(let k=0;k<3;k++){ const a=I[f+k], b=I[f+(k+1)%3], A=w.ids[a], B=w.ids[b]; if(A===B) continue; const r=B+'>'+A; if(E.has(r)) E.delete(r); else E.set(A+'>'+B,[a,b,A,B]); }
  const at=new Map(); for(const [a,,A,B] of E.values()) if(P.getY(a)>.11&&P.getZ(a)>1.6) at.set(B,[a,A]);      /* walked the other way round, so it faces out */
  const start=at.keys().next().value, ring=[]; let q=start; for(let i=0;i<200&&q!=null&&at.has(q);i++){ const [a,A]=at.get(q); ring.push(a); q=A; if(q===start) break; } if(ring.length<3||q!==start) return g;
  const n=P.count, m=ring.length, o=g.clone(), mid=[0,0,0]; for(const i of ring){ mid[0]+=P.getX(i)/m; mid[1]+=P.getY(i)/m; mid[2]+=P.getZ(i)/m; }
  for(const k in g.attributes){ const s=g.attributes[k], z=s.itemSize, T=s.array.constructor, arr=new T((n+m+1)*z), get=['getX','getY','getZ','getW']; for(let i=0;i<n+m+1;i++) for(let c=0;c<z;c++) arr[i*z+c]=(s[get[c]])(i<n?i:ring[(i-n)%m]); o.setAttribute(k,new THREE.BufferAttribute(arr,z,s.normalized)); }
  o.attributes.position.setXYZ(n+m,mid[0],mid[1]+.006,mid[2]); const uv=o.attributes.uv; for(let i=n;i<=n+m;i++) uv.setXY(i,.15+(o.attributes.position.getX(i)-mid[0])*1.2,.22+(o.attributes.position.getZ(i)-mid[2])*1.2);
  const N=o.attributes.normal; { let x=0,y=0,z=0; for(let i=n;i<n+m;i++){ x+=N.getX(i); y+=N.getY(i); z+=N.getZ(i); } const L=Math.hypot(x,y,z)||1; N.setXYZ(n+m,x/L,y/L,z/L); } const ix=Array.from(I); for(let i=0;i<m;i++) ix.push(n+i,n+(i+1)%m,n+m); o.setIndex(ix); return o; }

/* ---------- on the figure ---------- */
/* her picture: the tail is painted lower right; her scalp is everything that isn't face, ears or neck */
const tailUV=(u,v,y)=>v>600&&u>480&&y>.10,      /* the front of her neck is painted there too */
  lashUV=(u,v)=>v>880&&u>740;
const oval=(x,y,cx,cy,rx,ry)=>Math.hypot((x-cx)/rx,(y-cy)/ry);
const scalpF=(u,v)=>v>560?0:Math.min(sm(.98,1.16,oval(u,v,512,330,200,226)),sm(1,1.3,oval(u,v,250,366,52,70)),sm(1,1.3,oval(u,v,774,366,52,70)),sm(470,380,v));
const FULL={bob:.007,shoulder:.006,long:.005,pixie:.008,afro:.040,bun:.001,tail:0};
const CF=[0,.052,1.622], KEEP=new Map();
const kept=(k,make)=>{ let v=KEEP.get(k); if(!v){ v=make(); KEEP.set(k,v); if(KEEP.size>40) KEEP.delete(KEEP.keys().next().value); } return v; };
/* what is different about this person, on the model's meshes: {head, hair} geometries of their own and the things on the head.
   Gives back what must be let go with them */
function put(J,o){ const f=o.face, P=window.PLAYER, own=[], fem=!!o.fem, hat=f.hat!=='none', style=f.style; let hm=null, om=null;
  J.model.traverse(m=>{ if(!m.isSkinnedMesh) return; const nm=(m.material&&m.material.name)||''; if(/opacity/i.test(nm)) om=m; else if(/head/i.test(nm)) hm=m; }); if(!hm) return own;
  const hair=f.gray==null?o.hair:f.gray, set=(m,g)=>{ m.geometry=g; own.push(g); };
  if(fem){ const tail=style==='tail', amt=hat?0:FULL[style]||0;
    const base=tail?hm.geometry:kept('f-head',()=>patched(only(hm.geometry,(u,v,y)=>!tailUV(u,v,y))));
    set(hm,shaped(base,f.shape,true,amt?(p,u,v)=>{ const w=scalpF(u,v); if(w<=0) return p; const c=[0,CF[1],Math.min(p[2],CF[2])], d=[p[0]-c[0],p[1]-c[1],p[2]-c[2]], L=Math.hypot(d[0],d[1],d[2])||1, up=style==='afro'?mix(.35,1,sm(1.60,1.68,p[2])):sm(1.60,1.70,p[2]), a=amt*w*up/L; return [p[0]+d[0]*a,p[1]+d[1]*a,p[2]+d[2]*a]; }:null));
    if(om) set(om,shaped(tail?om.geometry:kept('f-lash',()=>only(om.geometry,lashUV)),f.shape,true,null,true)); }
  else { const n=P.norm({hairStyle:style,beard:f.beard,hat:f.hat}), g=hm.geometry; set(hm,shaped(kept('m'+style+f.beard+(hat?1:0),()=>P.headGeo(g,n)),f.shape,false));
    if(om&&(style!=='curly'||hat)) om.parent.remove(om); else if(om){ const c=kept('locks',()=>P.locks(om.geometry)); set(om,shaped(c,f.shape,false,null,true)); P.evenLight(om.material); } }
  const b=f.build, s=J.fig.scale.y, hs=1+.035*f.shape.size; J.fig.scale.set(s*b,s,s*b); if(J.head) J.head.scale.set(hs,hs/b,hs/b);       /* a broad person's head isn't broader */
  const worn=P.wear(J,hm,{hairStyle:fem?(style==='tail'?'none':style):style,hair,hat:f.hat,hatC:f.hatC,glasses:f.glasses,glassesC:f.glassesC},fem?EYE.f:null);
  if(worn) worn.traverse(q=>{ if(q.isMesh) own.push(q.geometry); });
  own.worn=worn; own.hair=hair; return own; }
window.FACES={roll,like,meet,warp,put,rng,hash,SHAPE,MEN,WOMEN};
})();
