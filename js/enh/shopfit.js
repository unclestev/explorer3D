/* What stands in a coffee shop and in an ice cream shop (owner 2026-12-21: "give them a more realistic look … include icecream buckets at
   the ice cream shops and coffee makers and all of the other stuff that goes with them at the coffee shop"), and the things you can buy.
   js/enh/interiors.js (dining) calls SHOPFIT.plan while it lays out a café or ice cream room: the counter with everything on and behind it,
   the lane for the line, tables with real chairs. It says where the staff stand to use each thing (stations) and where people can sit.
   Shapes are made at their real size and joined into one mesh per finish, so a full shop is about a dozen draws.
   js/enh/shops.js brings the people. No brand names, logos or look-alikes; the menus have no prices.
   Inside this file: x = right as you walk in (u), y = up, z = back toward the door (-v), metres.
   What to build comes from the business's profile (SHOPCORE.PROFILES); a known chain brings its colors (L.brand, js/enh/bizcolors.js).
   A small room (from 2.4 m wide and 4 m deep) gets a short counter with one employee.
   window.SHOPFIT = {plan, item, thing, pack, PIECE, Fit} */
(()=>{
'use strict';
const TAU=Math.PI*2, C=window.SHOPCORE, FL=C.FLAVORS;
const hash=(x,y)=>{ let h=(x*374761393+y*668265263)|0; h=Math.imul(h^(h>>>13),1274126177); return ((h^(h>>>16))>>>0)/4294967296; };
const pick=(a,R)=>a[Math.floor(R()*a.length)%a.length];

/* ---------- pictures (drawn once, kept) ---------- */
const TX={};
function tex(name,w,h,draw,rep){ if(TX[name]) return TX[name]; const c=document.createElement('canvas'); c.width=w; c.height=h; draw(c.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(c); t.anisotropy=8; if(rep) t.wrapS=t.wrapT=THREE.RepeatWrapping; return TX[name]=t; }
const woodT=()=>tex('wood',512,256,(x,w,h)=>{ x.fillStyle='#e2ddd6'; x.fillRect(0,0,w,h);
  for(let i=0;i<150;i++){ const y=hash(i,1)*h, a=2+hash(i,2)*5, f=.006+hash(i,3)*.012, p=hash(i,4)*TAU; x.strokeStyle='rgba('+(70+hash(i,5)*40|0)+',48,30,'+(.05+hash(i,6)*.13)+')'; x.lineWidth=.6+hash(i,7)*2;
    x.beginPath(); for(let q=0;q<=w;q+=16) x.lineTo(q,y+Math.sin(q*TAU/w+p)*a); x.stroke(); }
  for(let i=0;i<900;i++){ x.fillStyle='rgba(50,32,18,.16)'; x.fillRect(hash(i,8)*w,hash(i,9)*h,6+hash(i,10)*16,1); } },true);
const tileT=()=>tex('tile',256,256,(x,w,h)=>{ x.fillStyle='#b9b4aa'; x.fillRect(0,0,w,h);
  for(let r=0;r<4;r++) for(let c=-1;c<2;c++){ const X=c*128+(r%2?64:0)+2, Y=r*64+2, v=238+hash(r,c+3)*14|0, g=x.createLinearGradient(0,Y,0,Y+60); g.addColorStop(0,'rgb('+v+','+v+','+(v-3)+')'); g.addColorStop(1,'rgb('+(v-13)+','+(v-13)+','+(v-17)+')'); x.fillStyle=g; x.fillRect(X,Y,124,60); x.fillStyle='rgba(255,255,255,.55)'; x.fillRect(X+3,Y+2,118,2); } },true);
const waffleT=()=>tex('waffle',128,128,(x,w,h)=>{ x.fillStyle='#d79a4e'; x.fillRect(0,0,w,h); for(let i=-2;i<6;i++) for(const s of [1,-1]){ x.lineWidth=9; x.strokeStyle='#b5722e'; x.beginPath(); x.moveTo(i*32+3,s>0?0:h); x.lineTo(i*32+3+w,s>0?h:0); x.stroke(); x.lineWidth=4; x.strokeStyle='#ecba74'; x.beginPath(); x.moveTo(i*32,s>0?0:h); x.lineTo(i*32+w,s>0?h:0); x.stroke(); } },true);
/* the room as brushed steel sees it: bright ceiling lights, walls, a dark floor */
const envT=()=>{ if(TX.env) return TX.env; const t=tex('env',256,128,(x,w,h)=>{ const g=x.createLinearGradient(0,0,0,h); g.addColorStop(0,'#d8dadb'); g.addColorStop(.42,'#b9b4ab'); g.addColorStop(.52,'#8b8378'); g.addColorStop(.6,'#5a5047'); g.addColorStop(1,'#3b342e'); x.fillStyle=g; x.fillRect(0,0,w,h);
    x.fillStyle='#ffffff'; for(let i=0;i<5;i++) x.fillRect(i*52+8,14+(i%2)*10,30,9); x.fillStyle='rgba(40,34,30,.35)'; for(let i=0;i<7;i++) x.fillRect(i*37,54,12,30); }); t.mapping=THREE.EquirectangularReflectionMapping; return t; };
/* a menu board: heading and lines, plain lettering */
function boardT(prof,i){ return tex('menu|'+prof.id+'|'+i,768,440,(x,w,h)=>{ const ice=prof.layout==='ice', [head,on]=prof.boards[i];
  x.fillStyle=ice?'#fff6f1':'#23262a'; x.fillRect(0,0,w,h); if(!ice) for(let k=0;k<240;k++){ x.fillStyle='rgba(255,255,255,.018)'; x.fillRect(hash(k,1)*w,hash(k,2)*h,90*hash(k,3),2); }
  const L=on==='flavors'?null:prof.menu.filter(on).map(m=>m.n);
  x.textAlign='center'; x.textBaseline='middle'; x.fillStyle=ice?'#c9466f':'#e9c58c'; x.font='700 50px Georgia, serif'; x.fillText(head,w/2,50); x.fillRect(w/2-70,84,140,3);
  x.fillStyle=ice?'#4a3a40':'#f2ece0';
  if(L){ const st=Math.min(60,(h-118)/L.length); x.font='500 '+Math.min(50,st*.86|0)+'px Georgia, serif'; L.forEach((t,k)=>x.fillText(t,w/2,122+st*(k+.45))); }
  else { x.font='600 28px Georgia, serif'; x.textAlign='left'; FL.forEach((f,k)=>{ const X=70+(k%2)*350, Y=120+Math.floor(k/2)*38; x.fillStyle='#'+f.c.toString(16).padStart(6,'0'); x.beginPath(); x.arc(X,Y,12,0,TAU); x.fill(); x.strokeStyle='rgba(70,50,50,.35)'; x.lineWidth=2; x.stroke(); x.fillStyle='#4a3a40'; x.fillText(f.n,X+24,Y+1); }); }
  if(prof.id==='coffee'&&i===2){ x.strokeStyle='#e9c58c'; x.lineWidth=5; const X=w/2, Y=h-62; x.beginPath(); x.moveTo(X-46,Y-26); x.quadraticCurveTo(X-42,Y+34,X,Y+34); x.quadraticCurveTo(X+42,Y+34,X+46,Y-26); x.closePath(); x.stroke(); x.beginPath(); x.arc(X+54,Y,17,-1.4,1.5); x.stroke(); for(const s of [-18,0,18]){ x.beginPath(); x.moveTo(X+s,Y-38); x.bezierCurveTo(X+s-10,Y-50,X+s+10,Y-58,X+s,Y-70); x.stroke(); } } }); }
/* the little name cards on the dipping cabinet: one picture, a row each */
const cardsT=()=>tex('cards',256,1024,(x,w,h)=>{ const s=h/16; FL.forEach((f,i)=>{ x.fillStyle='#fffdf8'; x.fillRect(0,i*s,w,s); x.fillStyle='#'+f.c.toString(16).padStart(6,'0'); x.fillRect(0,i*s+s-12,w,12); x.fillStyle='#3a3034'; x.textAlign='center'; x.textBaseline='middle'; let px=40; do{ x.font='600 '+px+'px system-ui, sans-serif'; px-=2; }while(x.measureText(f.n).width>w-18); x.fillText(f.n,w/2,i*s+26); }); });
const artT=(k,ice)=>tex('art'+k+(ice?'i':'c'),256,320,(x,w,h)=>{ const P=ice?['#ffe3ea','#f6a5bd','#8fd3c2','#ffd98a','#a9cdf2']:['#efe3cf','#b5683c','#38505a','#d9a441','#6d7a52']; x.fillStyle=P[0]; x.fillRect(0,0,w,h);
  for(let i=0;i<5;i++){ x.fillStyle=P[1+(i+k)%4]; x.globalAlpha=.88; x.beginPath(); const X=w*(.2+.6*hash(i,k)), Y=h*(.18+.64*hash(k,i+5)), r=34+58*hash(i+9,k); if((i+k)%3===0) x.rect(X-r,Y-r*.6,r*2,r*1.2); else if((i+k)%3===1) x.arc(X,Y,r,0,TAU); else x.arc(X,Y,r,Math.PI,TAU); x.fill(); } x.globalAlpha=1; });
const rugT=()=>tex('rug',256,192,(x,w,h)=>{ x.fillStyle='#7a3b30'; x.fillRect(0,0,w,h); for(const [d,c,l] of [[8,'#d9b88a',5],[20,'#2f3f4c',10],[36,'#d9b88a',3]]){ x.strokeStyle=c; x.lineWidth=l; x.strokeRect(d,d,w-2*d,h-2*d); } for(let i=0;i<5;i++){ x.fillStyle=i%2?'#d9b88a':'#c4744a'; x.beginPath(); const X=60+i*34, Y=h/2; x.moveTo(X,Y-26); x.lineTo(X+14,Y); x.lineTo(X,Y+26); x.lineTo(X-14,Y); x.fill(); } for(let i=0;i<h;i+=2){ x.fillStyle='rgba(0,0,0,.06)'; x.fillRect(0,i,w,1); } });

/* ---------- finishes ---------- the colour is on the shape, so one finish does every colour of it */
function finish(kind){
  const lit=(m,e)=>{ m.vertexColors=true; m.color.setHex(0xb6b6b6); m.emissive.setHex(e); /* the glow takes the shape's own colour, so a room at night keeps its colours */
    m.onBeforeCompile=s=>{ s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance*=diffuseColor.rgb;'); }; m.customProgramCacheKey=()=>'shopfit'; return m; };
  const phong=(o,e)=>lit(new THREE.MeshPhongMaterial(o),e==null?0x545454:e);
  switch(kind){
    case 'wood': return phong({map:woodT(),specular:0x1c1814,shininess:26});
    case 'tile': return phong({map:tileT(),specular:0x4a4a4a,shininess:70});
    case 'waffle': return lit(new THREE.MeshLambertMaterial({map:waffleT()}),0x545454);
    case 'gloss': return phong({specular:0x5a5a5a,shininess:60});
    case 'steel': return phong({specular:0x777777,shininess:50,envMap:envT(),combine:THREE.MixOperation,reflectivity:.5},0x202020);
    case 'glass': { const m=phong({specular:0xffffff,shininess:120,envMap:envT(),combine:THREE.MixOperation,reflectivity:.25,transparent:true,opacity:.16,depthWrite:false,side:THREE.DoubleSide}); return m; }
    case 'clear': return phong({specular:0xffffff,shininess:110,transparent:true,opacity:.34,depthWrite:false,side:THREE.DoubleSide});
    case 'glow': return new THREE.MeshBasicMaterial({vertexColors:true});
    default: return lit(new THREE.MeshLambertMaterial({}),0x545454); } }

/* ---------- shapes at real size ---------- */
const GEO=new Map();
const keep=(k,f)=>{ let g=GEO.get(k); if(!g){ g=f(); GEO.set(k,g); if(GEO.size>700) GEO.delete(GEO.keys().next().value); } return g; };
/* a box with softened edges (r) */
function boxG(w,h,d,r){ r=Math.min(r||0,w/2,h/2,d/2); return keep('b'+[w,h,d,r].map(v=>v.toFixed(4)),()=>{ if(!(r>.0005)) return new THREE.BoxGeometry(w,h,d);
  const g=new THREE.BoxGeometry(1,1,1,3,3,3), p=g.attributes.position, n=g.attributes.normal, H=[w/2,h/2,d/2], v=[0,0,0], N=[0,0,0];
  for(let i=0;i<p.count;i++){ for(let a=0;a<3;a++){ const t=p.array[i*3+a], s=Math.sign(t), out=Math.abs(t)>.4, inn=H[a]-r; N[a]=out?s:0; v[a]=s*inn; }
    const L=Math.hypot(N[0],N[1],N[2])||1; for(let a=0;a<3;a++){ p.array[i*3+a]=v[a]+N[a]/L*r; n.array[i*3+a]=N[a]/L; } }
  return g; }); }
const cylG=(r0,r1,h,s,open)=>keep('c'+[r0,r1,h].map(v=>v.toFixed(4))+s+(open?'o':''),()=>new THREE.CylinderGeometry(r1,r0,h,s,1,!!open));      /* r0 bottom, r1 top */
const sphG=(r,s)=>keep('s'+r.toFixed(4)+s,()=>new THREE.SphereGeometry(r,s,Math.ceil(s*.7)));
const latG=(P,s)=>keep('l'+P.flat().map(v=>v.toFixed(4))+s,()=>new THREE.LatheGeometry(P.map(q=>new THREE.Vector2(Math.max(.0001,q[0]),q[1])),s));
const torG=(R,r,s,arc)=>keep('t'+R.toFixed(4)+r.toFixed(4)+s+(arc||0),()=>new THREE.TorusGeometry(R,r,6,s,arc||TAU));
/* a scoop: a lumpy ball with a ragged skirt where it was pressed down */
const scoopG=(r,k)=>keep('sc'+r.toFixed(4)+k,()=>{ const g=new THREE.SphereGeometry(r,18,14), p=g.attributes.position; for(let i=0;i<p.count;i++){ const x=p.getX(i), y=p.getY(i), z=p.getZ(i), a=Math.atan2(z,x), low=Math.max(0,-y/r-.05); const f=1+.035*Math.sin(a*5+k+y/r*4)+.03*Math.sin(a*9-k*2+y/r*7)+(low>0&&low<.75?.17*Math.sin(Math.min(1,low/.45)*Math.PI)*(1+.35*Math.sin(a*7+k)):0); p.setXYZ(i,x*f,y<-.55*r?-.55*r+(y+.55*r)*.3:y,z*f); } g.computeVertexNormals(); return g; });
/* what's in a tub: a low hill with the grooves a scoop leaves */
const moundG=(r,k)=>keep('mo'+r.toFixed(4)+k,()=>{ const g=new THREE.SphereGeometry(r,20,8,0,TAU,0,Math.PI/2), p=g.attributes.position, a0=k*2.1; for(let i=0;i<p.count;i++){ const x=p.getX(i), z=p.getZ(i), q=Math.hypot(x,z)/r, s=(x*Math.cos(a0)+z*Math.sin(a0))/r; let y=p.getY(i)*.36+(.012*Math.sin(x*70+k)*Math.sin(z*60-k))*(1-q*q); y-=.03*Math.exp(-Math.pow((s-.25)/.3,2))*(1-q*q); p.setY(i,Math.max(q>.97?0:.004,y)); } g.computeVertexNormals(); return g; });

/* gathers shapes per finish; pen.* put a shape in the frame of the piece being made */
function Fit(){
  const L=new Map(), M=new THREE.Matrix4(), T=new THREE.Matrix4(), E=new THREE.Euler(), Q=new THREE.Quaternion(), V=new THREE.Vector3(), ONE=new THREE.Vector3(1,1,1), Cc=new THREE.Color(), F={mats:[],extra:[],tris:0};
  /* scale: metres a picture covers, for finishes with a picture laid over the shape */
  const SC={wood:1.1,tile:.5,waffle:.06};
  F.put=(kind,col,g,base,x,y,z,rx,ry,rz,sc)=>{ let l=L.get(kind); if(!l) L.set(kind,l={p:[],n:[],c:[],u:[],i:[]});
    E.set(rx||0,ry||0,rz||0,'YXZ'); T.compose(V.set(x,y,z),Q.setFromEuler(E),sc?new THREE.Vector3(sc[0],sc[1],sc[2]):ONE); M.multiplyMatrices(base,T);
    const e=M.elements, P=g.attributes.position.array, N=g.attributes.normal.array, U=g.attributes.uv&&g.attributes.uv.array, n0=l.p.length/3, cnt=P.length/3, s=SC[kind]; Cc.setHex(col); let up=false; if(kind==='wood'){ if(!g.boundingBox) g.computeBoundingBox(); const q=g.boundingBox; up=q.max.y>1.6*Math.max(q.max.x,q.max.z); }   /* the grain runs along the piece */
    for(let i=0;i<cnt;i++){ const a=P[i*3],b=P[i*3+1],c=P[i*3+2], q=N[i*3],w=N[i*3+1],r=N[i*3+2];
      l.p.push(e[0]*a+e[4]*b+e[8]*c+e[12],e[1]*a+e[5]*b+e[9]*c+e[13],e[2]*a+e[6]*b+e[10]*c+e[14]);
      const X=e[0]*q+e[4]*w+e[8]*r,Y=e[1]*q+e[5]*w+e[9]*r,Z=e[2]*q+e[6]*w+e[10]*r,k=1/(Math.hypot(X,Y,Z)||1); l.n.push(X*k,Y*k,Z*k); l.c.push(Cc.r,Cc.g,Cc.b);
      if(s&&kind!=='waffle'){ const ax=Math.abs(q), ay=Math.abs(w), az=Math.abs(r); if(ay>=ax&&ay>=az) l.u.push(a/s,c/s*2); else if(ax>az) l.u.push(c/s,b/s*(kind==='wood'?2:1)); else l.u.push(a/s,b/s*(kind==='wood'?2:1)); if(up){ const k=l.u.length, t=l.u[k-2]; l.u[k-2]=l.u[k-1]/2+.37*col%1; l.u[k-1]=t*2; } }
      else if(U) l.u.push(U[i*2]*(kind==='waffle'?4:1),U[i*2+1]*(kind==='waffle'?2:1)); else l.u.push(0,0); }
    const I=g.index; if(I) for(let i=0;i<I.count;i++) l.i.push(n0+I.array[i]); else for(let i=0;i<cnt;i++) l.i.push(n0+i); };
  /* a piece standing at (u, v), y up; turn: 0 = its front faces the door, PI = faces the back */
  F.at=(u,v,y,turn)=>{ const B=new THREE.Matrix4().makeRotationY(turn||0); B.setPosition(u,y||0,-v); const p={B,F,
    box:(k,c,x,y,z,w,h,d,r,rx,ry,rz)=>{ F.put(k,c,boxG(w,h,d,r),B,x,y,z,rx,ry,rz); return p; },
    cyl:(k,c,x,y,z,r,h,o)=>{ o=o||{}; F.put(k,c,cylG(r,o.r2==null?r:o.r2,h,o.s||18,o.open),B,x,y,z,o.rx,o.ry,o.rz); return p; },
    sph:(k,c,x,y,z,r,sc,rot)=>{ F.put(k,c,sphG(r,12),B,x,y,z,0,rot||0,0,sc); return p; },
    lathe:(k,c,x,y,z,P,s)=>{ F.put(k,c,latG(P,s||20),B,x,y,z); return p; },
    tor:(k,c,x,y,z,R,r,rx,ry,rz,arc)=>{ F.put(k,c,torG(R,r,20,arc),B,x,y,z,rx,ry,rz); return p; },
    geo:(k,c,g,x,y,z,rx,ry,rz,sc)=>{ F.put(k,c,g,B,x,y,z,rx,ry,rz,sc); return p; },
    /* a flat picture facing the front */
    pic:(t,x,y,z,w,h,glow,rx,uv,ry)=>{ const g=new THREE.PlaneGeometry(w,h); if(uv){ const a=g.attributes.uv.array; for(let i=0;i<4;i++) a[i*2+1]=uv[0]+(uv[1]-uv[0])*a[i*2+1]; }
      E.set(rx||0,ry||0,0,'YXZ'); T.compose(V.set(x,y,z),Q.setFromEuler(E),ONE); g.applyMatrix4(M.multiplyMatrices(B,T)); F.extra.push([g,t,glow]); return p; } }; return p; };
  F.build=root=>{ for(const [k,l] of L){ const g=new THREE.BufferGeometry(); for(const [n,a,s] of [['position',l.p,3],['normal',l.n,3],['color',l.c,3],['uv',l.u,2]]) g.setAttribute(n,new THREE.Float32BufferAttribute(a,s));
      g.setIndex(l.p.length/3>65535?new THREE.Uint32BufferAttribute(l.i,1):new THREE.Uint16BufferAttribute(l.i,1)); F.tris+=l.i.length/3;
      const m=finish(k), me=new THREE.Mesh(g,m); me.frustumCulled=false; me.renderOrder=k==='glass'||k==='clear'?7:1; me.name='shop-'+k; root.add(me); F.mats.push(m); }
    const by=new Map(); for(const [g,t,glow] of F.extra){ let m=by.get(t.uuid+glow); if(!m){ m=glow?new THREE.MeshBasicMaterial({map:t}):new THREE.MeshLambertMaterial({map:t,color:0xb6b6b6,emissive:0x545454,emissiveMap:t}); by.set(t.uuid+glow,m); F.mats.push(m); } const me=new THREE.Mesh(g,m); me.frustumCulled=false; me.renderOrder=1; root.add(me); }
    return F.mats; };
  return F; }

/* ====================================================================================================================
   the pieces. p = a pen (F.at) whose front, +z, is the side people use */
const ST=0xc9cdd1, DK=0x2a2b2e, BLK=0x17181a, WH=0xf4f1ea, CHR=0xe4e7ea, KRAFT=0xc09a6a;
const PIECE={
  /* an espresso machine for two baristas: group heads, portafilters, steam wands, warming cups on top */
  espresso(p,w,col){ p.box('steel',ST,0,.25,-.02,w,.36,.44,.03).box('gloss',col,0,.25,-.245,w*.82,.2,.02,.01).box('steel',CHR,0,.445,-.02,w+.02,.03,.47,.01).box('steel',0x8d9296,0,.035,.05,w,.07,.5,.012).box('gloss',BLK,0,.075,.13,w-.06,.012,.3);
    for(let i=0;i<14;i++) p.box('steel',CHR,-w/2+.06+i*(w-.12)/13,.083,.13,.006,.006,.28);
    for(const s of [-1,1]){ const x=s*w*.22; p.cyl('steel',CHR,x,.24,.24,.042,.07).cyl('steel',0xaeb3b7,x,.195,.24,.038,.03).box('gloss',BLK,x,.19,.36,.028,.03,.17,.012).cyl('steel',CHR,x-.014,.165,.24,.006,.04).cyl('steel',CHR,x+.014,.165,.24,.006,.04);
      p.box('gloss',BLK,x,.35,.205,.17,.07,.02,.006); for(let k=0;k<4;k++) p.cyl('glow',k===1?0x9fe8ff:0xe8ecef,x-.054+k*.036,.35,.217,.01,.006,{rx:Math.PI/2,s:12});
      p.cyl('steel',CHR,s*(w/2-.05),.2,.25,.006,.26,{rx:-.25,rz:s*.12}).cyl('gloss',BLK,s*(w/2-.05),.27,.235,.012,.05,{rx:-.25}).cyl('gloss',BLK,s*(w/2-.05),.375,.225,.024,.03,{rx:Math.PI/2}); }
    p.cyl('gloss',WH,0,.34,.207,.035,.012,{rx:Math.PI/2}).box('gloss',0xc0392b,.008,.345,.215,.004,.026,.003,0,0,0,-.7);
    for(let i=0;i<Math.floor((w-.1)/.1);i++) for(let j=0;j<3;j++) p.lathe('gloss',WH,-w/2+.1+i*.1,.46,-.16+j*.11,[[.0,0],[.022,0],[.036,.05],[.034,.05],[.02,.006]],12);
    for(const y of [.5,.55]) p.box('steel',CHR,0,y,-.235,w,.006,.006).box('steel',CHR,-w/2,y,-.02,.006,.006,.44).box('steel',CHR,w/2,y,-.02,.006,.006,.44); },
  /* a grinder: clear hopper of beans, dosing spout */
  grinder(p){ p.box('gloss',DK,0,.02,.02,.2,.04,.32,.01).box('gloss',DK,0,.2,-.03,.16,.34,.2,.03).box('steel',ST,0,.3,.075,.1,.08,.03,.01).cyl('steel',CHR,0,.2,.1,.022,.06,{r2:.03}).box('steel',CHR,0,.13,.12,.07,.01,.07).box('glow',0x9fe8ff,0,.31,.092,.05,.025,.003);
    p.cyl('gloss',0x3b2214,0,.44,-.03,.05,.12,{r2:.085}).cyl('clear',0xe8eef0,0,.47,-.03,.052,.2,{r2:.1}).cyl('gloss',BLK,0,.578,-.03,.1,.016); for(let i=0;i<12;i++) p.sph('gloss',i%2?0x4a2a18:0x2e1a10,(hash(i,1)-.5)*.13,.503,-.03+(hash(i,2)-.5)*.13,.011,[1.4,.8,1],i); },
  /* the drip brewer with two warmers of house coffee */
  brewer(p){ p.box('steel',ST,0,.34,-.1,.5,.68,.16,.015).box('steel',ST,0,.62,.03,.5,.13,.36,.02).box('gloss',BLK,0,.018,.03,.52,.036,.4,.01); for(const s of [-1,1]){ const x=s*.12; p.cyl('gloss',BLK,x,.525,.07,.07,.07,{r2:.085}).cyl('steel',0x7d8286,x,.045,.07,.075,.02);
      p.lathe('clear',0xdfe7ea,x,.055,.07,[[0,0],[.07,0],[.088,.05],[.082,.11],[.05,.15],[.054,.17]],20).lathe('gloss',0x24130a,x,.058,.07,[[0,0],[.067,0],[.084,.05],[.079,.1],[0,.1]],20).tor('gloss',s>0?0xc4612a:BLK,x,.145,.155,.045,.009,0,Math.PI/2).tor('gloss',s>0?0xc4612a:BLK,x,.22,.07,.053,.008,Math.PI/2); }
    p.box('glow',0xffb04a,-.1,.625,.212,.03,.012,.004).box('glow',0x7be08a,.1,.625,.212,.03,.012,.004); },
  /* insulated pump pots */
  airpot(p,c){ p.cyl('steel',ST,0,.15,0,.075,.26).cyl('gloss',BLK,0,.02,0,.08,.03).cyl('gloss',BLK,0,.3,0,.078,.05,{r2:.06}).cyl('gloss',BLK,0,.34,0,.03,.03).box('gloss',BLK,0,.3,.09,.03,.03,.09,.01).box('gloss',c,0,.16,.074,.07,.05,.006).tor('gloss',BLK,0,.34,0,.075,.006,0,0,0,Math.PI); },
  blender(p,c){ p.box('gloss',BLK,0,.09,0,.18,.18,.2,.03).cyl('steel',CHR,0,.09,.102,.022,.012,{rx:Math.PI/2}).cyl('gloss',c,0,.27,0,.05,.13,{r2:.062}).cyl('clear',0xe2ecef,0,.31,0,.055,.24,{r2:.078}).cyl('gloss',BLK,0,.44,0,.08,.025).box('clear',0xe2ecef,.1,.32,0,.02,.14,.03,.008); },
  /* hot water tower / cold taps */
  tower(p,taps,c){ p.box('steel',ST,0,.03,.03,.3,.05,.28,.012).cyl('steel',CHR,0,.2,-.05,.028,.32).box('steel',CHR,0,.37,-.03,.24,.055,.09,.02); for(let i=0;i<taps;i++){ const x=(i-(taps-1)/2)*.09; p.cyl('steel',CHR,x,.32,.03,.009,.07).box('gloss',c[i%c.length],x,.43,.01,.022,.09,.022,.008); } },
  syrups(p,n){ const c=[0xb5651d,0xe8c27a,0x7a2e1a,0xd98c2b,0x5f8a3a,0xc23b4e]; for(let i=0;i<n;i++) p.cyl('gloss',c[i%6],i*.085,.09,0,.034,.18,{s:14}).cyl('gloss',c[i%6],i*.085,.2,0,.034,.05,{r2:.013,s:14}).cyl('gloss',BLK,i*.085,.24,0,.014,.04,{s:10}).box('gloss',BLK,i*.085,.265,.018,.016,.012,.055,.004).box('gloss',WH,i*.085,.09,.0335,.045,.07,.004); },
  cups(p,n,c){ for(let i=0;i<n;i++){ const h=8+(i*3)%5; for(let k=0;k<h;k++) p.cyl('gloss',k===h-1?0xffffff:c,i*.1,.05+k*.016,0,.042,.014,{r2:.031,s:14}); p.cyl('gloss',c,i*.1,.03+h*.016+.05,0,.042,.085,{r2:.03,s:14}); } },
  mugs(p,n,c){ for(let i=0;i<n;i++) p.lathe('gloss',c[i%c.length],i*.11,0,0,[[0,0],[.034,0],[.039,.01],[.04,.09],[.036,.09],[.034,.012],[0,.01]],16).tor('gloss',c[i%c.length],i*.11+.045,.048,0,.024,.006); },
  sink(p){ p.box('steel',0x767b80,0,.002,0,.46,.006,.36).box('gloss',0x4b5055,0,.006,0,.4,.004,.3).cyl('steel',CHR,0,.12,-.17,.013,.24).tor('steel',CHR,0,.24,-.11,.06,.011,0,Math.PI/2,0,Math.PI).cyl('steel',CHR,.1,.03,-.17,.014,.06).cyl('steel',CHR,-.1,.03,-.17,.014,.06); },
  register(p,c){ p.cyl('gloss',BLK,0,.012,0,.09,.02).cyl('steel',CHR,0,.12,-.01,.016,.2).box('gloss',BLK,0,.27,0,.32,.22,.022,.008,-.3).box('glow',0xdce9f2,0,.274,.0125,.295,.195,.004,0,-.3).box('glow',c,0,.342,-.006,.295,.036,.005,0,-.3); for(let i=0;i<6;i++) p.box('glow',i%2?0xf2b35c:0x86b8d8,-.09+(i%3)*.09,.292-(i>2?.06:0),.0105+(i>2?.02:0),.07,.045,.004,0,-.3); },
  /* what the customer sees: a card reader and a jar for tips */
  reader(p){ p.box('gloss',BLK,0,.03,0,.08,.022,.15,.008,.35).box('glow',0xbfe6c8,0,.05,-.03,.06,.004,.05,0,.35); },
  tips(p){ p.cyl('clear',0xe6eef0,0,.075,0,.05,.15).tor('clear',0xe6eef0,0,.15,0,.05,.005,Math.PI/2); for(let i=0;i<5;i++) p.box('gloss',0x7ea383,(hash(i,1)-.5)*.045,.05+i*.012,(hash(i,2)-.5)*.045,.06,.003,.028,0,hash(i,3)-.5,i); },
  napkins(p){ p.box('steel',ST,0,.06,0,.12,.12,.1,.012).box('gloss',0xffffff,0,.06,.052,.085,.075,.004); },
  /* baked things */
  croissant(p,x,y,z,t){ for(let i=0;i<5;i++){ const a=(i-2)*.42+(t||0), r=.018-Math.abs(i-2)*.0042; p.sph('gloss',i%2?0xc98436:0xdc9c4a,x+Math.sin(a)*.05,y+r*.9,z+Math.cos(a)*.05-.045,r*1.5,[1,.82,.78],a); } },
  muffin(p,x,y,z,k){ p.cyl('gloss',0x7a4a2c,x,y+.018,z,.024,.036,{r2:.031,s:12}).sph('gloss',0xc48a4e,x,y+.038,z,.037,[1,.62,1]); for(let i=0;i<4;i++) p.sph('gloss',0x35305c,x+(hash(i,k)-.5)*.045,y+.058,z+(hash(k,i)-.5)*.045,.006); },
  cookie(p,x,y,z,k){ p.cyl('gloss',0xbd834a,x,y+.006,z,.038,.012,{s:14}); for(let i=0;i<5;i++) p.box('gloss',0x3f2415,x+(hash(i,k)-.5)*.05,y+.013,z+(hash(k,i+3)-.5)*.05,.009,.006,.009); },
  donut(p,x,y,z,c){ p.tor('gloss',0xcf9a5a,x,y+.015,z,.028,.016,Math.PI/2).tor('gloss',c,x,y+.02,z,.028,.0145,Math.PI/2); },
  /* a glass case of baked goods, set into the counter: w wide */
  pastry(p,w,wood){ p.box('wood',wood,0,.17,0,w,.34,.7,.01).box('steel',0x8d9296,0,.36,0,w,.03,.7).box('gloss',WH,0,.8,-.34,w,.86,.02).box('steel',CHR,0,1.235,-.1,w,.03,.5,.008);
    for(const x of [-w/2+.012,w/2-.012]) p.box('glass',0xe6f2f4,x,.8,0,.01,.86,.68).box('steel',CHR,x,.8,.34,.022,.86,.02).box('steel',CHR,x,.8,-.34,.022,.86,.02);
    p.box('glass',0xe6f2f4,0,.72,.345,w,.7,.008).box('glass',0xe6f2f4,0,1.155,.245,w,.008,.27,0,.62); p.box('glow',0xfff0cf,0,1.212,.08,w-.08,.012,.03);
    [.385,.66,.93].forEach((y,k)=>{ const d=k===2?.5:.62, z0=k===2?-.06:0; if(k) p.box('glass',0xdcebee,0,y,z0,w-.03,.012,d); const n=Math.max(2,Math.floor((w-.12)/.22));
      for(let i=0;i<n;i++){ const x=-w/2+.06+(i+.5)*(w-.12)/n, kind=(i+k*2)%5; p.box('gloss',0xfbfaf6,x,y+.012,z0,.2,.008,d-.12,.003).pic(PLAIN(),x,y+.035,z0+d/2-.03,.07,.035,false,-.25);
        for(let r=0;r<(k===2?2:3);r++) for(let q=0;q<2;q++){ const X=x-.048+q*.096, Z=z0-d/2+.13+r*.14, j=i*7+r*3+q; if(kind===0) PIECE.croissant(p,X,y+.016,Z+.03,0); else if(kind===1) PIECE.muffin(p,X,y+.016,Z,j); else if(kind===2) PIECE.cookie(p,X,y+.016,Z,j); else if(kind===3) PIECE.donut(p,X,y+.016,Z,[0xf2a0b8,0x5a3220,0xf6ecd8][(r+k)%3]); else p.box('gloss',0xb87a40,X,y+.045,Z,.06,.055,.085,.012).box('gloss',0xf5ead6,X,y+.076,Z,.058,.01,.082,.004); } } }); },
  /* the ice cream buckets: a dipping cabinet with two rows of round tubs, slanted glass, name cards. list = flavour numbers */
  dipping(p,w,n,col){ const W0=w-.16, dx=W0/n, r=Math.min(.128,dx/2-.008);
    p.box('gloss',col,0,.42,.02,w,.72,.72,.03).box('steel',0x8d9296,0,.05,.02,w-.04,.1,.66).box('gloss',WH,0,.42,.385,w-.2,.4,.012,.01).box('steel',CHR,0,.79,.0,w,.03,.76,.008).box('gloss',0xdfe6ea,0,.806,0,W0+.06,.01,.64);
    const spot=[]; for(let row=0;row<2;row++) for(let i=0;i<n;i++){ const f=(row*n+i)%FL.length, q=FL[f], x=-W0/2+dx*(i+.5), z=row?-.165:.135, y=row?.835:.815, k=(f*3+row)%7;
      p.cyl('steel',CHR,x,y,z,r,.05,{s:24}).cyl('gloss',0xffffff,x,y+.018,z,r*.965,.034,{s:24}).geo('gloss',q.c,moundG(r*.95,k),x,y+.034,z,0,i,0);
      if(q.b!=null) for(let j=0;j<11;j++){ const a=j*2.4+k, d=r*.8*Math.sqrt(hash(j,f)); p.box('gloss',q.b,x+Math.cos(a)*d,y+.042+.026*(1-Math.pow(d/r,2)),z+Math.sin(a)*d,.013,.008,.011,0,a,a); }
      if((i+row*2)%4===1) p.cyl('steel',CHR,x+.03,y+.1,z-.05,.008,.16,{rx:-.7}).cyl('gloss',BLK,x+.03,y+.15,z-.095,.012,.08,{rx:-.7}).sph('steel',CHR,x+.03,y+.055,z,.03,[1,.7,1]);
      const c=1-f/16; p.pic(cardsT(),x,row?1.2:.905,row?.115:.352,Math.min(.2,dx*.86),.05,false,row?-.2:-.5,[c-1/16,c]); if(!spot[f]) spot[f]=[x,y+.05,z]; }
    /* the sneeze guard: a slanted pane, a shelf of glass on top, steel ends */
    p.box('glass',0xe6f4f7,0,1.02,.235,w-.05,.47,.008,0,-.53).box('glass',0xe6f4f7,0,1.232,-.02,w-.05,.01,.28);
    for(const s of [-1,1]){ const x=s*(w/2-.02); p.box('steel',CHR,x,1.02,.24,.022,.48,.02,0,-.53).box('steel',CHR,x,1.02,-.15,.022,.44,.022).box('steel',CHR,x,1.232,-.02,.022,.02,.3); } p.box('glow',0xffffff,0,1.218,-.02,w-.2,.01,.03);
    return spot; },
  /* soft serve: two hoppers, a spout with a star tip, drip tray */
  soft(p,c){ p.box('steel',ST,0,.36,-.04,.44,.72,.46,.025).box('steel',CHR,0,.735,-.04,.4,.03,.4,.01).box('gloss',c,0,.6,.195,.38,.13,.012,.006).box('steel',0x9a9fa3,0,.03,.2,.34,.03,.16,.008); for(const x of [-.1,0,.1]) p.cyl('steel',CHR,x,.42,.23,.024,.1,{r2:.03}).box('gloss',BLK,x,.5,.26,.02,.08,.03,.008,.4).cyl('gloss',WH,x,.36,.23,.016,.02,{r2:.02}); p.box('glow',0x8fe0ff,-.1,.6,.203,.09,.05,.004).box('glow',0x7be08a,.09,.6,.203,.025,.025,.004); },
  /* the milkshake mixer: three spindles and their steel cups */
  shaker(p,c){ p.box('gloss',c,0,.03,.03,.42,.06,.26,.02).box('gloss',c,0,.24,-.07,.36,.4,.08,.03).box('gloss',c,0,.44,.0,.42,.12,.22,.04); for(const x of [-.13,0,.13]) p.cyl('steel',CHR,x,.33,.06,.007,.16).cyl('steel',CHR,x,.16,.06,.036,.18,{r2:.05,s:16}).cyl('steel',CHR,x,.51,.03,.012,.02); },
  waffler(p){ p.box('steel',ST,0,.05,0,.26,.1,.28,.02).cyl('gloss',BLK,0,.115,0,.115,.03).cyl('gloss',BLK,0,.24,-.13,.115,.03,{rx:1.2}).cyl('waffle',0xffffff,0,.133,0,.1,.006,{s:22}).box('gloss',BLK,0,.1,.18,.03,.025,.1,.01); },
  cones(p,n,big){ p.box('gloss',WH,0,.09,0,n*.11+.04,.02,.14,.006).box('gloss',WH,0,.01,0,n*.11+.04,.02,.14,.006); for(const s of [-1,1]) p.box('gloss',WH,s*(n*.055+.01),.05,0,.015,.09,.13,.004); for(let i=0;i<n;i++) for(let k=0;k<4;k++) p.cyl('waffle',k%2?0xffffff:0xf2e6d2,(i-(n-1)/2)*.11,.1+k*.03,0,.006,big?.15:.13,{r2:big?.045:.035,s:14}); },
  toppings(p,n){ const c=[0x5a2f1a,0xe8c98a,0xc43a4a,0x9a6a3a,0xf4efe4,0x5a8a4a,0xf0b429]; p.box('steel',CHR,0,.05,0,n*.12+.04,.1,.2,.01); for(let i=0;i<n;i++){ const x=(i-(n-1)/2)*.12; p.box('gloss',0x3a3d40,x,.101,0,.1,.004,.16).geo('gloss',c[i%7],moundG(.05,i),x,.098,0,0,i,0,[.9,.6,1.4]); for(let j=0;j<9;j++) p.box('gloss',[c[i%7],c[(i+2)%7],0xffffff][j%3],x+(hash(j,i)-.5)*.07,.116,(hash(i,j)-.5)*.12,.012,.005,.005,0,0,j); } },
  jars(p,n){ const c=[0xe05a7a,0x5ab4e0,0xf0c040,0x6ac08a,0x7a4a2a]; for(let i=0;i<n;i++){ p.cyl('gloss',c[i%5],i*.13,.07,0,.045,.12,{s:16}).cyl('clear',0xe6eef0,i*.13,.09,0,.05,.18,{s:16}).cyl('steel',CHR,i*.13,.19,0,.052,.022,{s:16}); for(let j=0;j<8;j++) p.sph('gloss',c[(i+j)%5],i*.13+(hash(j,i)-.5)*.07,.13,(hash(i,j)-.5)*.07,.011); } },
  /* the walk-up freezer: cartons and spare 3-gallon buckets behind lit glass doors */
  freezer(p,w,col){ p.box('gloss',WH,0,1.02,-.28,w,1.96,.06,.01).box('gloss',WH,0,.06,0,w,.12,.62,.01).box('gloss',col,0,1.94,0,w,.16,.62,.02); for(const s of [-1,1]) p.box('gloss',WH,s*(w/2-.02),1.0,0,.04,1.8,.6,.01); p.box('glow',0xeaf4ff,0,1.85,.18,w-.1,.02,.05);
    const n=Math.max(2,Math.round((w-.1)/.29)), kr=[0xf6e9d2,0xf4c3d0,0xcfe8dd,0xe8d0a8];
    for(let k=0;k<5;k++){ const y=.13+k*.345; p.box('steel',CHR,0,y,0,w-.08,.012,.5); for(let i=0;i<n;i++){ const x=(i-(n-1)/2)*((w-.1)/n), f=FL[(k*n+i)%FL.length]; p.cyl('gloss',kr[(k+i)%4],x,y+.13,.03,.105,.24,{r2:.118,s:20}).cyl('gloss',f.c,x,y+.12,.03,.1115,.09,{r2:.1155,s:20}).cyl('gloss',0xffffff,x,y+.258,.03,.122,.018,{s:20}); } }
    const d=(w-.04)/2; for(const s of [-1,1]) p.box('glass',0xe8f4fa,s*d/2,1.0,.3,d-.05,1.72,.01).box('steel',CHR,s*.045,1.0,.335,.018,.5,.03,.006); for(const x of [-w/2+.02,0,w/2-.02]) p.box('gloss',0xdadfe2,x,1.0,.3,.04,1.78,.03,.004); },
  /* a grab-and-go cooler of bottles, open front */
  cooler(p,w){ p.box('gloss',DK,0,.75,-.27,w,1.5,.05,.01).box('gloss',DK,0,.1,0,w,.2,.6,.015).box('gloss',DK,0,1.47,-.05,w,.08,.5,.015); for(const s of [-1,1]) p.box('gloss',DK,s*(w/2-.015),.78,-.03,.03,1.4,.52,.008); p.box('glow',0xf2f8ff,0,1.425,.12,w-.1,.014,.03);
    const c=[0xf0a030,0xa8d060,0xd04a5a,0xe8f0f4,0x7a4a2a,0xf4e6b0]; for(let k=0;k<4;k++){ const y=.22+k*.3, d=.46-k*.06; p.box('steel',0x9a9fa3,0,y,-.02,w-.06,.014,d); for(let i=0;i<Math.floor((w-.1)/.085);i++) for(let r=0;r<2;r++){ const x=-w/2+.09+i*.085, z=-.2+d/2+.02-r*.09, q=c[(k*2+Math.floor(i/3))%6]; p.cyl('gloss',q,x,y+.08,z,.031,.14,{s:12}).cyl('gloss',q,x,y+.17,z,.03,.04,{r2:.013,s:12}).cyl('gloss',WH,x,y+.2,z,.015,.022,{s:10}); } } },
  /* milk, sugar, lids and napkins */
  condiments(p,wood,top){ p.box('wood',wood,0,.44,0,1.15,.84,.5,.012).box('gloss',top,0,.88,0,1.2,.04,.55,.01).box('gloss',BLK,.4,.7,.252,.26,.16,.008,.004); for(const x of [-.46,-.35]) p.cyl('steel',ST,x,1.02,-.08,.05,.22,{r2:.045}).cyl('gloss',BLK,x,1.145,-.08,.047,.03).box('gloss',BLK,x,1.05,.0,.02,.12,.03,.008);
    for(let i=0;i<4;i++) p.cyl('clear',0xe6eef0,-.2+i*.08,.955,-.1,.028,.11,{s:14}).cyl('gloss',[0xffffff,0x8a5a30,0xf2ead8,0x5a3018][i],-.2+i*.08,.94,-.1,.025,.075,{s:14}).cyl('steel',CHR,-.2+i*.08,1.018,-.1,.029,.022,{r2:.018,s:14});
    p.box('gloss',BLK,.25,.95,-.1,.24,.1,.18,.01); for(let i=0;i<3;i++) for(let k=0;k<5;k++) p.cyl('gloss',i?WH:0x2a2a2c,.175+i*.076,.965+k*.012,-.1,.034,.009,{s:14}); PIECE.napkins(F_at(p,.46,.9,-.05)); for(let i=0;i<9;i++) p.cyl('gloss',0xd9b98a,-.02+(i%3)*.008,.97,.12+(i/3|0)*.008,.0022,.15,{s:6,rz:(i-4)*.02}); p.cyl('gloss',WH,-.012,.94,.128,.028,.09,{s:14,open:true}); },
  bin(p,wood){ p.box('wood',wood,0,.5,0,.46,1.0,.46,.015).box('gloss',BLK,0,.8,.232,.3,.17,.008,.006).box('steel',ST,0,.8,.236,.28,.15,.004,.004,-.12).box('gloss',0x33363a,0,1.012,0,.48,.025,.48,.008); },
  plant(p,h,c){ p.cyl('gloss',c,0,.17,0,.13,.34,{r2:.17}).cyl('paint',0x3a2a1e,0,.33,0,.155,.02); for(let i=0;i<16;i++){ const a=i*2.4, t=.35+.65*hash(i,4), y=.38+h*(.25+.6*hash(i,5)), r=.12+.22*t; p.geo('paint',i%3?0x3f7046:0x5b8c4c,sphG(.12,8),Math.cos(a)*r,y,Math.sin(a)*r,0,-a,.7-1.1*hash(i,6),[1.5,.1,.62]).cyl('paint',0x4a6a3a,Math.cos(a)*r*.45,(y+.34)/2,Math.sin(a)*r*.45,.006,y-.34,{s:5,rz:-Math.cos(a)*.3*t,rx:Math.sin(a)*.3*t}); } },
  /* chairs: the front is the way you face when you sit */
  chair(p,wood){ p.box('wood',wood,0,.455,0,.41,.028,.4,.012); for(const x of [-1,1]){ p.cyl('wood',wood,x*.175,.22,.165,.013,.45,{r2:.017,s:8,rx:-.06,rz:x*.05}).cyl('wood',wood,x*.17,.44,-.185,.013,.88,{r2:.014,s:8,rx:-.09,rz:x*.02}); } for(const [y,h] of [[.8,.1],[.64,.045]]) for(let i=-2;i<=2;i++) p.box('wood',wood,i*.075,y,-.225-(y-.64)*.1+.012*(i*i)*.35,.08,h,.016,.006,-.09,-i*.09); p.box('wood',wood,0,.2,-.17,.33,.018,.014).box('wood',wood,0,.2,.17,.33,.018,.014); },
  parlor(p,col){ p.cyl('gloss',col,0,.455,0,.195,.045,{s:24}).tor('steel',CHR,0,.445,0,.195,.012,Math.PI/2); for(const x of [-1,1]) for(const z of [-1,1]) p.cyl('steel',CHR,x*.15,.22,z*.14,.011,.46,{s:8,rz:x*.12,rx:-z*.12}); p.tor('steel',CHR,0,.68,-.185,.165,.011,-.1,0,0).tor('steel',CHR,0,.65,-.183,.085,.008,-.1,0,0); for(const x of [-1,1]) p.cyl('steel',CHR,x*.13,.52,-.175,.01,.16,{s:8}); p.tor('steel',CHR,0,.2,0,.16,.007,Math.PI/2); },
  armchair(p,c,wood){ p.box('paint',c,0,.27,.02,.66,.2,.66,.06).box('paint',c,0,.4,.06,.52,.12,.56,.055).box('paint',c,0,.62,-.3,.68,.6,.16,.07,-.14); for(const x of [-1,1]) p.box('paint',c,x*.35,.42,.0,.13,.4,.66,.06).cyl('wood',wood,x*.27,.085,.27,.016,.18,{r2:.024,s:10}).cyl('wood',wood,x*.27,.085,-.27,.016,.18,{r2:.024,s:10}); },
  table(p,r,h,col,kind,base){ p.cyl(kind,col,0,h-.015,0,r,.03,{s:36}).cyl('steel',base,0,h/2,0,.03,h-.05,{s:14}).cyl('steel',base,0,.022,0,.2,.012,{r2:.06,s:26}).cyl('steel',base,0,.01,0,.21,.016,{s:26}).cyl('steel',base,0,h-.045,0,.09,.03,{s:14}); },
  stool(p,wood,h){ p.cyl('wood',wood,0,h,0,.17,.035,{s:24}); for(let i=0;i<4;i++){ const a=i*TAU/4+.785; p.cyl('steel',DK,Math.cos(a)*.14,h/2,Math.sin(a)*.14,.011,h,{s:8,rz:Math.cos(a)*.09,rx:-Math.sin(a)*.09}); } p.tor('steel',DK,0,.26,0,.17,.008,Math.PI/2); },
  pendant(p,drop,col,glow){ p.cyl('gloss',BLK,0,drop/2,0,.004,drop,{s:6}).lathe('gloss',col,0,-.16,0,[[.17,0],[.165,.03],[.13,.1],[.05,.15],[.03,.18],[0,.18]],28).lathe('glow',glow,0,-.158,0,[[.16,0],[.125,.09],[.04,.14],[0,.14]],24).sph('glow',0xfff6dc,0,-.1,0,.045); }
};
const PLAIN=()=>tex('plain',64,32,(x,w,h)=>{ x.fillStyle='#fffdf6'; x.fillRect(0,0,w,h); x.fillStyle='#7a6a5a'; x.fillRect(8,9,w-16,5); x.fillRect(14,20,w-28,3); });
/* a pen of its own inside another piece */
let FC=null; const F_at=(p,x,y,z)=>{ const q=p.F.at(0,0,0,0); q.B.copy(p.B).multiply(new THREE.Matrix4().makeTranslation(x,y,z)); return q; };

/* where the counter goes: {a, b (its ends), cv (its front), back (the wall behind the staff), gap (the way to the back room), tiny (one
   employee)} or null. o: wide = the longest counter, min = the narrowest room for two, deep / tiny = from the counter's front to the back wall */
function frame(P,R,HC,H,o){ const D=P.D;
  /* a deep room gets a back room, so the counter isn't at the end of a hall */
  let back=P.v1, gap=null; const hw=o.wide/2;
  const backAt=u=>{ for(let v=P.v1-.1;v>0;v-=P.c){ const k=P.cell(u,v); if(k>=0&&P.st[k]) return v+P.c/2; } return 0; };
  const mid=(P.u0+P.u1)/2, w0=P.u1-P.u0; let a=P.u0, b=P.u1; if(w0>o.wide+.6){ const c=Math.max(P.u0+hw+.3,Math.min(P.u1-hw-.3,(mid)*.7)); a=c-hw; b=c+hw; }
  if(D>=(o.far?15:12.5)){ back=o.far?Math.max(10.8,Math.min(o.far,D-4.2)):Math.max(9.2,Math.min(14.2,D*.66)); let deep=true; for(let u=a+.4;u<b;u+=.5) if(backAt(u)<back+1.5) deep=false; if(deep){ P.vp=back; gap=H.partition(H.K,H.S,P,back,HC,R()<.5?1:-1); H.kitchen(H.K,H.S,P,back,R); back-=.07; } else back=P.v1; }
  if(!P.vp){ for(let u=a+.4;u<b-.3;u+=.4) back=Math.min(back,backAt(u)); back-=.02; }
  /* the counter runs between the side walls where the room is narrow */
  const side=(u0,s,cv)=>{ let u=u0; for(let i=0;i<60;i++,u+=s*.1){ let ok=true; for(let v=cv+.1;v<back-.15;v+=.3){ const k=P.cell(u,v); if(k<0||!P.st[k]) ok=false; } if(ok) return u; } return null; };
  /* tiny: a short counter that one person runs */
  const fitIn=t=>{ const cv=back-(t?o.tiny:o.deep); if(cv<(t?1.7:2.5)) return null; const A=side(a+.05,1,cv), B=side(b-.05,-1,cv); return A==null||B==null||B-A<(t?2.1:o.min-.3)?null:{cv,a:A,b:B}; };
  let q=w0>=o.min&&D>=5?fitIn(false):null; const tiny=!q; if(tiny) q=fitIn(true); return q&&Object.assign(q,{back,gap,tiny}); }
/* f(pen) stands something len long and dep deep against a side wall, as near v = pv as there is room */
function wallStand(P,F,cv,mk,len,dep,pv,f){ let best=null; for(const s of ['l','r']) for(let v=1.2;v+len<cv-1.3;v+=.25) for(let i=0;i<8;i++){ const u0=s==='l'?P.u0+.2+i*.25:P.u1-.2-dep-i*.25; if(!P.free(u0,v,u0+dep,v+len)) continue; if(!P.touch(u0,v,u0+dep,v+len,s,.3)) continue; const e=Math.abs(v+len/2-pv); if(!best||e<best.e) best={e,u:u0+dep/2,v:v+len/2,turn:s==='l'?Math.PI/2:-Math.PI/2,s}; break; }
  const q=best; if(!q) return null; mk(q.u-dep/2-.1,q.v-len/2-.1,q.u+dep/2+.1,q.v+len/2+.1,2); P.block(q.u-dep/2,q.v-len/2,q.u+dep/2,q.v+len/2); f(F.at(q.u,q.v,0,q.turn)); return q; }
/* f(pen, k): something flat on the bare walls of the room in front of the counter, every 2.3 m, up to n */
function onWalls(P,F,cv,n,f){ const q=P.q, rec=P.rec; let k=0; for(let i=0;i<q.length;i++){ const A2=q[i], B2=q[(i+1)%q.length], LL=Math.hypot(B2[0]-A2[0],B2[1]-A2[1]); if(LL<2) continue; const eu=(B2[0]-A2[0])/LL, ev=(B2[1]-A2[1])/LL; let nu=-ev, nv=eu; { const c=P.cell((A2[0]+B2[0])/2+nu*.5,(A2[1]+B2[1])/2+nv*.5); if(c<0||!P.st[c]){ nu=-nu; nv=-nv; } }
  const holes=(rec.win||[]).concat(rec.doors||[],rec.garages||[]).filter(h=>h.ei===i); for(let s=1.2;s<LL-.8;s+=2.3){ const v=A2[1]+ev*s, u=A2[0]+eu*s; if(v>cv-.5||v<.6||holes.some(h=>s>h.s0-.6&&s<h.s1+.6)) continue; f(F.at(u+nu*.225,v+nv*.225,0,Math.atan2(nu,-nv)),k); if(++k>=n) return; } } }

/* ====================================================================================================================
   the plan. P: the room's plan (js/enh/interiors.js); H = its helpers {partition, kitchen, spread, K, S}. null = too small, the old layout stands */
function plan(P,R,L,HC,H){
  const prof=C.profileOf(L.type,L.name,L.sub); if(!prof) return null; if(prof.layout==='bar') return window.SHOPBAR&&window.SHOPFAST?SHOPBAR.plan(P,R,L,HC,H,prof):null; if(prof.layout==='dine') return window.SHOPDINE&&window.SHOPBAR&&window.SHOPFAST?SHOPDINE.plan(P,R,L,HC,H,prof):null; if(prof.layout==='fast') return window.SHOPFAST?SHOPFAST.plan(P,R,L,HC,H,prof):null;
  const ice=prof.layout==='ice', BR=L.brand||null; if(P.u1-P.u0<2.4||P.D<4) return null;
  const mk=(a0,b0,a1,b1,s)=>P.mark(Math.max(P.u0,a0),Math.max(P.v0,b0),Math.min(P.u1,a1),Math.min(P.v1,b1),s);
  const fr=frame(P,R,HC,H,{wide:8,min:3.6,deep:2.52,tiny:2.1}); if(!fr) return null; const {a,b,cv,back,gap,tiny}=fr, W=b-a;
  const F=FC=Fit(), flip=R()<.5, X=t=>flip?b-t:a+t;
  const wood=pick(ice?[0xe9d3ae,0xf3e6d0]:[0x8a5a38,0x6b452b,0xa9754a],R), acc0=pick(ice?[0xf2a7bd,0x9ad8c8,0xa6cdf0]:[0x3f5b4c,0x7c3a2c,0x33505f],R), acc=BR?BR.main:acc0, top=ice?0xfbf8f2:pick([0x35332f,0xe8e3d8,0x8f8a82],R), base=ice?CHR:0x34363a;
  const G={ice,prof,solo:tiny,pal:BR?[BR.main,BR.acc]:null,apron:BR?BR.main:prof.apron==null?acc:prof.apron,cv,back,a,b,W,F,acc,wood,seats:[],st:{},art:[]};
  const S=G.st, sFront=cv+(tiny?1.06:1.12), sBack=back-(tiny?.98:1.02), face=(u,v,y,s)=>({at:[u,s>0?sBack:sFront],to:[u,v],y,s});       /* s: 1 = turned to the back counter, -1 = to the customers */

  /* ---- the front counter ---- */
  const seg=(t0,t1)=>{ const u=X((t0+t1)/2), w=t1-t0; if(w<.03) return; const p=F.at(u,cv+.35,0,0); p.box('gloss',BLK,0,.05,-.02,w,.1,.6);
    if(ice){ p.box('gloss',WH,0,.53,0,w,.86,.66).box('gloss',acc,0,.72,.332,w,.1,.012).box('gloss',acc,0,.2,.332,w,.05,.012); for(let i=0;i<Math.floor(w/.16);i++) p.box('gloss',i%2?0xffffff:0xf6efe8,-w/2+.08+i*.16+(w%.16)/2,.45,.334,.145,.4,.012,.006); }
    else { p.box('wood',wood,0,.53,-.01,w,.86,.64); const n=Math.max(1,Math.round(w/.075)); for(let i=0;i<n;i++) p.box('wood',wood,-w/2+(i+.5)*w/n,.53,.32,w/n*.62,.86,.025,.006); }
    p.box('gloss',top,0,.985,0,w,.05,.74,.012); };
  let reg, pickT;
  if(tiny){ const cw=ice?Math.max(.75,Math.min(W-1.35,2)):Math.max(.75,Math.min(W-1.35,1.15)), c0=X(.12+cw/2); reg=.12+cw+.43; pickT=W-.38; seg(0,.12); seg(.12+cw,W);
    if(ice){ const n=Math.max(3,Math.min(6,Math.floor((cw-.16)/.27))); G.tubs=PIECE.dipping(F.at(c0,cv+.4,0,0),cw,n,acc); FL.forEach((f,i)=>{ const q=G.tubs[i]||G.tubs[i%(n*2)%G.tubs.length]; S['tub'+i]=face(c0+q[0],cv+.4-q[2],q[1],-1); }); }
    else { PIECE.pastry(F.at(c0,cv+.36,0,0),cw,wood); S.case=face(c0,cv+.4,.95,-1); } }
  else if(ice){ const cw=Math.min(W-2.15,3.3), n=Math.max(3,Math.min(8,Math.floor((cw-.16)/.27))); G.tubs=PIECE.dipping(F.at(X(.12+cw/2),cv+.4,0,0),cw,n,acc); reg=.12+cw+.52; pickT=W-.5; seg(.0,.12); seg(.12+cw,W);
    const c0=X(.12+cw/2); FL.forEach((f,i)=>{ const q=G.tubs[i]||G.tubs[i%(n*2)%G.tubs.length]; S['tub'+i]=face(c0+q[0],cv+.4-q[2],q[1],-1); });
    const m=(reg+pickT)/2+.12; if(pickT-reg>1.0){ PIECE.cones(F.at(X(m),cv+.5,1.01,0),3,true); PIECE.jars(F.at(X(m)-.13,cv+.2,1.01,0),3); S.cones=face(X(m),cv+.5,1.15,-1); }
    else { PIECE.cones(F.at(X(reg+.36),cv+.45,1.01,0),2); S.cones=face(X(reg+.36),cv+.45,1.15,-1); } }
  else { const cw=W>5.4?1.7:W>4.3?1.15:0; if(cw){ PIECE.pastry(F.at(X(.12+cw/2),cv+.36,0,0),cw,wood); S.case=face(X(.12+cw/2),cv+.4,.95,-1); } seg(0,cw?.12:.01); seg(cw?.12+cw:.01,W); reg=cw+(cw?.62:.5); pickT=W-.5;
    const ew=pickT-reg>2.6?.92:.72, e=reg+Math.max(1.02,(pickT-reg)*.46); PIECE.espresso(F.at(X(e),cv+.38,1.01,Math.PI),ew,acc); S.esp=face(X(e)+.16,cv+.5,1.2,-1); S.steam=face(X(e)-.3,cv+.52,1.18,-1);
    const gt=e+ew/2+.18; if(gt<pickT-.3){ PIECE.grinder(F.at(X(gt),cv+.4,1.01,Math.PI)); S.grind=face(X(gt),cv+.5,1.16,-1); } else S.grind=S.esp;
    if(gt+.24<pickT-.32) PIECE.grinder(F.at(X(gt+.24),cv+.4,1.01,Math.PI)); }
  const ru=X(reg); PIECE.register(F.at(ru+(flip?-.12:.12),cv+.42,1.01,Math.PI),acc); PIECE.reader(F.at(ru+(flip?.16:-.16),cv+.16,1.01,0)); if(!tiny) PIECE.tips(F.at(ru+(flip?-.32:.32),cv+.15,1.01,0));
  S.reg=face(ru,cv+.42,1.2,-1);
  const pu=X(pickT); { const p=F.at(pu,cv+.35,1.01,0); p.box('wood',wood,0,.006,.12,tiny?.5:.62,.012,.3,.004).cyl('steel',CHR,tiny?.27:.34,.12,-.12,.006,.24,{s:8}).box('gloss',ice?0xffffff:BLK,.34,.27,-.12,.24,.1,.012,.006).pic(tex('pickup'+(ice?'i':'c'),256,104,(x,w,h)=>{ x.fillStyle=ice?'#fff6f1':'#23262a'; x.fillRect(0,0,w,h); x.fillStyle=ice?'#c9466f':'#e9c58c'; x.textAlign='center'; x.textBaseline='middle'; x.font='700 46px Georgia, serif'; x.fillText('PICK UP',w/2,h/2+2); }),.34,.27,-.113,.23,.092,false); }
  S.pick=face(pu,cv+.25,1.05,-1); G.pick=[-.18,.02,.2].map(d=>[pu+d,cv+.2]);

  /* ---- behind it: the back counter, shelves, tiles, menu boards ---- */
  let ba=a+.02, bb=b-.02; if(gap&&gap[1]>a&&gap[0]<b){ if(gap[0]-a>b-gap[1]) bb=gap[0]-.16; else ba=gap[1]+.16; }
  const bw=bb-ba, bm=(ba+bb)/2, bz=back-.31, inv=ba>a+.1!==flip;   /* the pieces run from the register's end */
  const fz=ice&&bw>3.6?1.15:0, Y=.94, U=t=>inv?bb-t:ba+t; if(fz) PIECE.freezer(F.at(U(bw-fz/2),bz,0,0),fz,acc);
  { const w=bw-fz, u=U(w/2), p=F.at(u,bz,0,0); p.box('gloss',BLK,0,.05,-.02,w,.1,.54).box(ice?'gloss':'wood',ice?WH:wood,0,.49,-.01,w,.78,.58).box('steel',ST,0,.91,0,w,.04,.63,.008);
    const n=Math.max(2,Math.round(w/.62)); for(let i=0;i<n;i++){ const x=-w/2+(i+.5)*w/n, fr=i%3===1; p.box(fr?'steel':ice?'gloss':'wood',fr?ST:ice?acc:wood,x,.49,.29,w/n-.03,.7,.02,.006).box('steel',CHR,x+(fr?w/n/2-.07:0),fr?.6:.74,.315,fr?.018:.16,fr?.36:.016,.016,.004); }
    p.box('tile',ice?0xffffff:pick([0xffffff,0xdfe6e0,0xf2e6d4],R),0,1.5,-.285,w,1.14,.02);
    /* shelves on brackets */
    const yy=[1.5,1.83]; for(const y of yy){ p.box('wood',wood,0,y,-.17,w-.1,.032,.23,.005); for(let i=0;i<=n;i++) p.box('steel',base,-w/2+.12+i*(w-.24)/n,y-.05,-.24,.014,.09,.06); }
    const sh=(x,y)=>F_at(p,x,y+.017,-.16), x0=-w/2+.16;
    if(ice){ PIECE.jars(sh(x0,1.5),Math.min(6,Math.floor(w/.4))); PIECE.cups(sh(x0+.95,1.5),Math.min(5,Math.floor((w-1.3)/.2)),0xf7d4de); for(let i=0;i<Math.floor((w-.3)/.2);i++) sh(x0+i*.2+.02,1.83).cyl('gloss',[0xf6e9d2,0xf4c3d0,0xcfe8dd][i%3],0,.09,0,.075,.17,{r2:.085,s:18}).cyl('gloss',0xffffff,0,.183,0,.088,.014,{s:18}).cyl('gloss',FL[i%16].c,0,.09,0,.081,.05,{r2:.0835,s:18}); }
    else { PIECE.syrups(sh(x0,1.5),Math.min(9,Math.floor((w*.5)/.085))); PIECE.mugs(sh(x0+w*.5+.12,1.5),Math.min(9,Math.floor((w*.5-.4)/.11)),[0xf4f1ea,acc,0xd9b98a]);
      for(let i=0;i<Math.floor((w-.3)/.17);i++){ const q=sh(x0+i*.17,1.83), c=[KRAFT,0x3a3a3c,acc][Math.floor(i/3)%3]; q.box('paint',c,0,.095,0,.12,.19,.08,.016).box('paint',c,0,.2,0,.115,.03,.02,.004).box('gloss',WH,0,.09,.041,.07,.07,.004).box('gloss',0xc0a060,0,.2,.012,.09,.008,.006); } } }
  const put=(t,f)=>{ if(t<.12||t>bw-fz-.12) return null; const u=U(t); f(F.at(u,bz,.93,0)); return u; };
  const stn=(k,u,y)=>{ if(u!=null) S[k]=face(u,bz,y,1); };
  { const w=bw-fz, q=k=>.3+(w-.6)*k;
    if(tiny&&ice){ stn('soft',put(q(0),p=>PIECE.soft(p,acc)),1.3); stn('shake',put(q(.32),p=>PIECE.shaker(p,acc)),1.15); stn('cones',put(q(.58),p=>PIECE.cones(p,2)),1.15); stn('cups',put(q(.78),p=>PIECE.cups(F_at(p,-.05,0,0),2,0xf7d4de)),1.05); stn('cold',put(q(1),p=>PIECE.tower(p,3,[0x5a2c16,acc,0xf0c060])),1.2); }
    else if(tiny){ stn('esp',put(q(.06),p=>PIECE.espresso(p,.6,acc)),1.2); S.steam=S.esp; stn('brew',put(q(.42),p=>PIECE.brewer(F_at(p,.04,0,0))),1.15); stn('cups',put(q(.66),p=>PIECE.cups(F_at(p,-.05,0,0),2,WH)),1.05); stn('blend',put(q(.82),p=>PIECE.blender(p,0xa87a56)),1.1); stn('cold',put(q(1),p=>PIECE.tower(p,3,[0xc23b3b,BLK,acc])),1.2); S.water=S.ice=S.cold; S.grind=S.esp; }
    else if(ice){ stn('soft',put(q(0),p=>PIECE.soft(p,acc)),1.3); if(w>3.2) put(q(0)+.5,p=>PIECE.soft(p,acc)); const z=w>3.2?.34:.27; stn('shake',put(q(z),p=>PIECE.shaker(p,acc)),1.15); stn('tops',put(q(.55),p=>PIECE.toppings(p,w>3?6:4)),1.05); if(w>2.7) put(q(.76),p=>PIECE.waffler(p)); stn('cups',put(q(w>2.7?.9:.8),p=>PIECE.cups(F_at(p,-.1,0,0),3,0xf7d4de)),1.05); stn('cold',put(q(1),p=>PIECE.tower(p,3,[0x5a2c16,acc,0xf0c040])),1.2); }
    else { stn('brew',put(q(0),p=>PIECE.brewer(p)),1.15); if(w>4) put(q(0)+.44,p=>{ PIECE.airpot(F_at(p,-.02,0,-.05),0xc4612a); PIECE.airpot(F_at(p,.17,0,-.05),0x4a7a5a); });
      stn('water',put(q(.27),p=>PIECE.tower(p,1,[0xc23b3b])),1.2); stn('cups',put(q(.42),p=>PIECE.cups(F_at(p,-.1,0,0),3,WH)),1.05); stn('blend',put(q(.58),p=>{ PIECE.blender(p,0xa87a56); if(w>3.4) PIECE.blender(F_at(p,.24,0,0),0xd9c3a0); }),1.1);
      stn('ice',put(q(.77),p=>{ p.box('steel',CHR,0,.03,.02,.36,.06,.34,.008).box('gloss',0x6d757b,0,.058,.02,.31,.008,.29); for(let i=0;i<34;i++) p.box('clear',0xe9f5fb,(hash(i,1)-.5)*.28,.065+hash(i,2)*.02,.02+(hash(i,3)-.5)*.26,.028,.024,.028,.004,hash(i,4),i); }),1.03); stn('cold',put(q(.93),p=>PIECE.tower(p,2,[BLK,acc])),1.2); if(w>5.2) put(q(.18)+.35,p=>PIECE.sink(p)); } }
  for(const k of ['cups','ice','cold','water','brew','blend','soft','shake','tops','cones','esp','steam','grind','case']) if(!S[k]) S[k]=S.cups||S.reg;
  /* menu boards on the wall over it all */
  { const w=Math.min(1.62,(bw-.3)/3), h=w*440/768, y=Math.max(2.0+h/2,Math.min(HC-h/2-.06,2.08+h/2)); for(let i=0;i<3;i++){ const p=F.at(bm+(i-1)*(w+.07),back-.05,0,0); p.box(ice?'gloss':'wood',ice?0xffffff:wood,0,y,0,w+.05,h+.05,.03,.006).pic(boardT(prof,i),0,y,.018,w,h,true); } }
  if(ice){ /* the striped awning */ const st=.3, n=Math.floor(W/st), y=Math.min(HC-.14,2.72); for(let i=0;i<n;i++){ const p=F.at(a+(i+.5)*W/n,cv+.1,0,0), c=i%2?0xffffff:acc; p.box('paint',c,0,y,0,W/n,.02,.9,0,.24).box('paint',c,0,y-.19,.44,W/n,.16,.015).cyl('paint',c,0,y-.27,.44,W/n/2,.015,{rx:Math.PI/2,s:18}); } }
  else for(let i=0,n=Math.max(2,Math.round(W/1.5));i<n;i++) PIECE.pendant(F.at(a+(i+.5)*W/n,cv+.1,HC-.42,0),.42,i%2?acc:0x26282b,0xffe3ad);
  /* an open end gets a side wall up to the counter's height */
  for(const [u,s] of [[a,-1],[b,1]]){ const k=P.cell(u+s*.35,cv+1.2); if(k>=0&&P.st[k]) F.at(u,(cv+back)/2,0,0).box('wood',wood,0,.52,0,.06,1.04,back-cv).box('gloss',top,0,1.05,0,.1,.03,back-cv,.008); }
  P.block(a-.02,cv,b+.02,back+.05); mk(a-.1,cv-.02,b+.1,back+.1,2);

  /* ---- room to line up, to wait, and to walk in ---- */
  mk(a,cv-1.35,b,cv-.02,3); mk(ru-.6,cv-4.1,ru+.6,cv,3); mk(-.55,.1,.55,cv-1,3);
  G.queue=[0,1,2,3].map(i=>[ru,cv-.62-i*.86]); G.lineMax=tiny?2:4; G.wait=[]; for(const d of [-.5,.35,-1.25]){ const u=pu+(flip?-d:d); if(u>a+.3&&u<b-.3&&Math.abs(u-ru)>.75) G.wait.push([u,cv-1.02]); } if(!G.wait.length) G.wait.push([pu,cv-1.0]);
  G.reg=[ru,cv]; G.pickAt=[pu,cv-.6];

  /* ---- along the walls ---- */
  const stand=(len,dep,pv,f)=>wallStand(P,F,cv,mk,len,dep,pv,f);
  const can=!!(window.BINCAN&&H&&H.K&&H.K.dyn);   /* the domed can of js/enh/bincan.js wherever the room can hold one, else the old box */
  const bin=stand(.5,.5,2.2,p=>{ if(!can) PIECE.bin(p,wood); }); if(bin&&can) H.K.dyn(bin.u,bin.v,gr=>BINCAN.make(gr,H.K,bin.u,bin.v)); if(bin) G.bin=[bin.u+(bin.s==='l'?.62:-.62),bin.v,bin.u,bin.v];
  if(!ice){ stand(1.2,.55,cv-2.4,p=>PIECE.condiments(p,wood,top)); if(cv>5.5) stand(1.1,.62,cv-3.4,p=>PIECE.cooler(p,1.05)); }
  stand(.5,.5,cv-1.6,p=>PIECE.plant(p,1.0,ice?0xffffff:0xb5623c)); if(cv>6) stand(.5,.5,1.4,p=>PIECE.plant(p,.8,ice?acc:0x3a3c3f));
  if(ice&&cv>4.6) stand(.62,.62,1.6,p=>{ /* the big cone by the door */ p.cyl('gloss',acc,0,.05,0,.27,.1).cyl('waffle',0xffffff,0,.56,0,.05,.94,{r2:.24,s:26}); [[0,1.1,0],[2,1.42,1],[9,1.7,2]].forEach(([f,y,k])=>p.geo('gloss',FL[f].c,scoopG(.27-.035*k,k),0,y,0)); p.sph('gloss',0xc4263a,0,1.95,0,.05); });

  /* ---- tables ---- */
  const seat=(u,v,du,dv,tu,tv,ty,h)=>G.seats.push({u,v,d:[du,dv],t:[tu,tv,ty],h,by:null});
  const cw=ice?acc:wood, chairAt=(u,v,tu,tv,ty)=>{ const L2=Math.hypot(tu-u,tv-v), du=(tu-u)/L2, dv=(tv-v)/L2, p=F.at(u,v,0,Math.atan2(du,-dv)); if(ice) PIECE.parlor(p,cw); else PIECE.chair(p,wood); seat(u,v,du,dv,tu,tv,ty,ice?.475:.468); };
  if(!ice){ /* two soft chairs on a rug */ let done=false; for(const s of [1,-1]){ if(done) break; for(let v=1.3;v<cv-3.4&&!done;v+=.25) for(let u=s>0?P.u1-2.7:P.u0+.35,i=0;i<5&&!done;i++,u-=s*.25){ if(!P.free(u,v,u+2.3,v+1.9,.3)) continue; done=true; const cu=u+1.15, c=v+.95; F.at(cu,c,.012,0).geo('paint',0xffffff,new THREE.PlaneGeometry(.01,.01),0,-.05,0).pic(rugT(),0,.004,0,2.3,1.75,false,-Math.PI/2);
      PIECE.table(F.at(cu,c,0,0),.3,.45,wood,'wood',base); const col=pick([0x5b6f62,0x9a5a3c,0x40566a,0xb09468],R); for(const e of [-1,1]){ PIECE.armchair(F.at(cu+e*.8,c,0,-e*Math.PI/2),col,wood); seat(cu+e*.74,c,-e,0,cu,c,.45,.45); } mk(u-.15,v-.15,u+2.45,v+2.05,2); P.block(u+.05,c-.35,u+.7,c+.35); P.block(u+1.6,c-.35,u+2.25,c+.35); P.block(cu-.28,c-.28,cu+.28,c+.28); } } }
  let nt=0; const tb=(cu,c)=>{ if(!P.free(cu-1.0,c-.72,cu+1.0,c+.72,.32)) return false; const r=ice?.34:.36, col=ice?0xfbf8f2:wood; PIECE.table(F.at(cu,c,0,0),r,.74,col,ice?'gloss':'wood',base); if(ice) F.at(cu,c,0,0).tor('steel',CHR,0,.725,0,r,.012,Math.PI/2);
    for(const e of [-1,1]) chairAt(cu+e*.62,c,cu,c,.74); dress(cu,c);
    if(HC<4) PIECE.pendant(F.at(cu,c,HC-.62,0),.62,nt%2?acc:ice?0xffffff:0x26282b,0xffe3ad); mk(cu-1.0,c-.62,cu+1.0,c+.62,2); P.block(cu-.34,c-.34,cu+.34,c+.34); nt++; return true; };
  /* two-tops along the side walls, one after the other, chairs facing each other along the wall */
  const wallTop=(cu,c)=>{ const r=.33, col=ice?0xfbf8f2:wood; PIECE.table(F.at(cu,c,0,0),r,.74,col,ice?'gloss':'wood',base); if(ice) F.at(cu,c,0,0).tor('steel',CHR,0,.725,0,r,.012,Math.PI/2); for(const e of [-1,1]) chairAt(cu,c+e*.62,cu,c,.74); dress(cu,c); mk(cu-.5,c-.95,cu+.5,c+.95,2); P.block(cu-.31,c-.31,cu+.31,c+.31); nt++; };
  const dress=(cu,c)=>{ if(nt%2===0) PIECE.napkins(F.at(cu,c+.2,.74,0)); else F.at(cu,c+.16,.74,0).cyl('gloss',acc,0,.05,0,.026,.1,{r2:.02,s:14}).geo('paint',0x4f8a50,sphG(.05,8),0,.13,0,0,0,0,[1,1.1,1]).sph('paint',0xf2d060,.02,.17,.01,.018).sph('paint',0xf09ab0,-.02,.18,0,.018); };
  for(const s of R()<.5?['l','r']:['r','l']){ let k=0; for(let v=.9;v+1.9<cv-1.35&&k<4;v+=.25) for(let i=0;i<8;i++){ const u0=s==='l'?P.u0+.2+i*.25:P.u1-1.15-i*.25; if(!P.free(u0,v,u0+.95,v+1.9)) continue; if(!P.touch(u0,v,u0+.95,v+1.9,s,.3)) break; wallTop(u0+.475+(s==='l'?.04:-.04),v+.95); v+=1.8; k++; break; } }
  H.spread(P,1.1,cv-1.25,2.15,1.6,ice?10:12,tb); if(nt<2) H.spread(P,.8,cv-1.2,2.05,1.45,4,tb);

  /* ---- pictures on the bare walls ---- */
  onWalls(P,F,cv,8,(p,k)=>{ const h=k%2?.72:.86; p.box('wood',ice?0xffffff:wood,0,1.72,0,h*.8+.05,h+.05,.025,.004).pic(artT(k%4,ice),0,1.72,.014,h*.8,h,false); });
  return P.shop=G; }

/* ====================================================================================================================
   the things you buy. The group stands on its base; userData: r = how thick it is where you hold it, gy = how high that is, top = where you sip */
const IM={}; const im=k=>IM[k]||(IM[k]=finish(k));
function item(it){ if(it.here&&it.m.plate&&window.SHOPBAR) return SHOPBAR.plate(it); const g=new THREE.Group(), F=Fit(), p=F.at(0,0,0,0), m=it.m, pal=it.pal, prof=C.PROFILES[it.shop], left=Math.max(0,it.left), U=g.userData; U.item=it;
  const ball=(f,y,r,k)=>{ const q=FL[f]; p.geo('gloss',q.c,scoopG(r,k),0,y,0); if(q.b!=null) for(let j=0;j<16;j++){ const a=j*2.4+k, e=-.25+1.15*hash(j,k), c=Math.sqrt(Math.max(0,1-e*e)); p.box('gloss',q.b,Math.cos(a)*c*r,y+e*r,Math.sin(a)*c*r,.0075,.005,.0065,0,a,a,j); } };
  const swirl=(y,r,col,n)=>{ for(let i=0;i<n;i++){ const q=r*(1-i/n*.8); p.tor('gloss',col,0,y+i*r*.42,0,q*.55,q*.5,Math.PI/2+.09,i*1.3); } p.cyl('gloss',col,0,y+n*r*.42+r*.1,0,r*.2,r*.55,{r2:.0008,s:10,rz:.25}); };
  if((m.g||m.wrap)&&window.SHOPSHELF) return SHOPSHELF.good(it);
  if(it.here&&m.glass&&window.SHOPBAR){ SHOPBAR.glass(p,it,U); return done(F,g); }
  if(m.shape==='clam'&&window.SHOPDINE){ SHOPDINE.clam(p,it,U); return done(F,g); }
  if(m.shape&&window.SHOPFAST&&SHOPFAST.shape(p,it,U)) return done(F,g);
  if(m.hold==='cup'){ const h=[.098,.122,.15][it.size], r0=.029, r1=.041; U.r=.037; U.gy=h*.52; U.top=h+.012;
    if(m.hot){ p.cyl('gloss',0xfaf8f3,0,h/2,0,r0,h,{r2:r1,s:28}).tor('gloss',0xfaf8f3,0,h,0,r1,.0022,Math.PI/2); const y0=h*.27, y1=h*.72, rr=y=>r0+(r1-r0)*y/h+.0016; const sl=pal?pal[0]:KRAFT, rib=pal?new THREE.Color(sl).multiplyScalar(.86).getHex():0xae8858; p.cyl('paint',sl,0,(y0+y1)/2,0,rr(y0),y1-y0,{r2:rr(y1),s:28}); for(let i=0;i<28;i++){ const a=i/28*TAU; p.box('paint',rib,Math.sin(a)*rr((y0+y1)/2),(y0+y1)/2,Math.cos(a)*rr((y0+y1)/2),.0012,y1-y0-.003,.0012,0,Math.atan((r1-r0)/h),a); }
      p.cyl('gloss',0x2a2a2d,0,h+.004,0,r1+.0028,.009,{s:28}).cyl('gloss',0x2a2a2d,0,h+.013,0,r1-.002,.011,{r2:r1-.006,s:28}).box('gloss',0x0c0c0d,0,h+.0188,-.026,.011,.0008,.005); }
    else { const H=h*1.12, R1=.0425, rr=y=>r0+(R1-r0)*y/H, liq=Math.max(.012,H*.9*left); U.r=.038; U.gy=H*.5; U.top=H+.05; const col=m.col!=null?m.col:FL[it.flav[0]].c;
      if(left>.02) p.cyl('gloss',col,0,.004+liq/2,0,r0-.0015,liq,{r2:rr(liq)-.0015,s:26}); if(m.way==='ice'&&left>.05) for(let i=0;i<7;i++) p.box('gloss',0xe6d6c4,(hash(i,1)-.5)*.045,liq-.002+hash(i,2)*.006,(hash(i,3)-.5)*.045,.017,.015,.017,.003,hash(i,4),i);
      p.cyl('clear',0xf0f6f8,0,H/2,0,r0,H,{r2:R1,s:28,open:true}).tor('gloss',0xf4f7f8,0,H,0,R1,.0018,Math.PI/2);
      if(m.top&&left>.4){ if(m.top==='cream') swirl(liq+.004,.036,0xfffaf0,4); else p.geo('gloss',0xf3e3c4,scoopG(.03,3),0,liq+.012,0); if(m.top==='cream') p.sph('gloss',0xc4263a,.002,liq+.068,0,.0085); }
      if(!m.top) p.cyl('clear',0xf4f8fa,0,H+.003,0,R1+.002,.006,{s:28}); p.cyl('gloss',pal?pal[0]:prof.straw,.012,H*.62+.02,-.004,.0034,H*1.05,{s:10,rz:-.13}); } }
  else if(m.hold==='cone'){ const big=m.big, h=big?.135:.12, r=big?.037:.029; U.r=.02; U.gy=h*.55; p.cyl('waffle',0xffffff,0,h/2,0,.0035,h,{r2:r,s:22}).tor('waffle',0xf0d8b0,0,h-.004,0,r,.003,Math.PI/2); if(big) p.tor('waffle',0xffffff,0,h-.018,0,r-.003,.0035,Math.PI/2+.12); p.cyl('paint',0xf6f2ea,0,h*.34,0,.0062,h*.5,{r2:.0195,s:18});
    if(m.swirl){ const n=Math.max(0,Math.round(6*left)); if(n) swirl(h+.002,.037,0xfbf3df,n); U.top=h+n*.0155+.02; }
    else { const n=it.flav.length, all=n*left; U.top=h+.02; it.flav.forEach((f,i)=>{ const q=Math.min(1,all-i); if(q>.05){ const s=.6+.4*q, R=(big?.039:.036)*s, y=h+.014+i*.051; ball(f,y,R,i+2); U.top=y+R; } }); } }
  else if(m.hold==='bowl'){ const h=.058; U.r=.04; U.gy=h*.55; p.cyl('gloss',0xfdf0f3,0,h/2,0,.034,h,{r2:.047,s:28}).cyl('gloss',pal?pal[0]:0xf2a7bd,0,h*.5,0,.0395,.014,{r2:.0425,s:28}).tor('gloss',0xfdf0f3,0,h,0,.047,.002,Math.PI/2); const n=it.flav.length, all=n*left; U.top=h+.05;
    it.flav.forEach((f,i)=>{ const q=Math.min(1,all-i); if(q>.05){ const o=n>1?(i?.017:-.017):0, R=.034*(.6+.4*q), k=scoopG(R,i+2); p.geo('gloss',FL[f].c,k,o,h-.004+i*.008,i?.004:-.004); if(FL[f].b!=null) for(let j=0;j<9;j++){ const a=j*2.4; p.box('gloss',FL[f].b,o+Math.cos(a)*R*.6,h+R*.72+i*.008,Math.sin(a)*R*.6,.007,.005,.006,0,a); } } });
    if(m.fudge&&left>.3){ p.geo('gloss',0x3a1c10,scoopG(.03,5),0,h+.018,0,0,0,0,[1.25,.62,1.1]); swirl(h+.03,.024,0xfffaf0,3); p.sph('gloss',0xc4263a,0,h+.066,0,.0085); } p.box('gloss',0xe0c090,.034,h+.03,.018,.008,.085,.002,0,.2,0,-.5); }
  else { U.r=.045; U.gy=.075; U.top=.15; p.box('paint',KRAFT,0,.065,0,.095,.13,.055,.004); for(let i=0;i<7;i++) p.box('paint',i%2?0xb68f5e:KRAFT,-.041+i*.0136,.134,.026,.0136,.012,.003,0,0,0,.4).box('paint',i%2?0xb68f5e:KRAFT,-.041+i*.0136,.134,-.026,.0136,.012,.003,0,0,0,.4); if(left>.05) p.sph('gloss',m.food,0,.128,0,.034,[1.05,.8*left+.2,.62]); if(m.id==='muffin'&&left>.5) for(let j=0;j<5;j++) p.sph('gloss',0x35305c,(hash(j,2)-.5)*.045,.152,(hash(j,3)-.5)*.025,.0055); }
  return done(F,g); }
const done=(F,g)=>{ const made=F.build(g); g.children.forEach(o=>{ const k=o.name.replace('shop-',''); if(!o.isMesh||k===o.name) return; o.material=im(k); o.renderOrder=k==='clear'||k==='glass'?8:5; }); made.forEach(q=>q.dispose()); return g; };
/* a paper bag with twisted handles, the shop's color as a band; held by the handles (gy) */
function bag(its){ const g=new THREE.Group(), F=Fit(), p=F.at(0,0,0,0), U=g.userData, pal=(its.find(i=>i.pal)||{}).pal, w=.2, h=its.length>4?.27:.22, d=.115, col=pal?pal[0]:0x5a4632; U.r=.012; U.gy=h+.078; U.top=h; U.hang=true; U.its=its;
  p.box('paint',KRAFT,0,h/2,0,w,h,d,.002).box('paint',col,0,h*.42,0,w+.0015,h*.2,d+.0015).box('paint',0x6e5638,0,h+.0006,0,w-.006,.0012,d-.006); if(pal) p.box('paint',pal[1],0,h*.42+h*.12,0,w+.0015,.007,d+.0015);
  for(const s of [-1,1]) p.box('paint',0xaa8757,s*(w/2+.0004),h/2,0,.0008,h,.002).box('paint',0xb08c5a,0,h-.012,s*(d/2+.0006),w-.05,.022,.0012); for(const s of [-1,1]) p.cyl('paint',0xb79562,-.038,h+.03,s*.03,.0026,.095,{s:8,rx:-s*.55}).cyl('paint',0xb79562,.038,h+.03,s*.03,.0026,.095,{s:8,rx:-s*.55}).cyl('paint',0xb79562,0,h+.07,s*.008,.0032,.08,{s:8,rz:Math.PI/2});
  return done(F,g); }
/* a card drink carrier with a handle down its middle: up to four cups, two a side */
function carrier(its){ const g=new THREE.Group(), F=Fit(), p=F.at(0,0,0,0), U=g.userData, pal=(its.find(i=>i.pal)||{}).pal, c=pal?pal[0]:0x8a6a44, L=.21, D=.215; U.r=.013; U.gy=.225; U.top=.2; U.hang=true; U.its=its;
  p.box('paint',KRAFT,0,.004,0,D,.008,L).box('paint',KRAFT,0,.11,0,.008,.21,L*.62); for(const s of [-1,1]) p.box('paint',c,s*D/2,.036,0,.004,.07,L).box('paint',c,0,.036,s*L/2,D,.07,.004).box('paint',KRAFT,s*D/4,.036,0,D/2,.066,.004); p.box('paint',c,0,.225,0,.02,.024,L*.62,.008);
  done(F,g); its.forEach((it,i)=>{ const m=item(it); m.position.set(i%2?.054:-.054,.0085,i<2?-.052:.052); m.userData.it=it; g.add(m); }); return g; }
/* what a hand holds: one thing, a carrier or a bag (SHOPCORE.things) */
const thing=t=>{ if(t.k==='bag') return bag(t.its); if(t.k==='carrier') return carrier(t.its); if(t.k==='basket') return SHOPSHELF.basket(t.its); if(t.k==='box') return SHOPFAST.boxes(t.its); const m=t.its[0].trash&&litter(t.its[0])||item(t.its[0]); m.userData.it=t.its[0]; return m; };
/* an empty wrapper, crumpled; a cup, bottle or box looks as it did (null) */
function litter(it){ const m=it.m; if(it.hold!=='bag'||m.seal) return null; const g=new THREE.Group(), F=Fit(), p=F.at(0,0,0,0), U=g.userData, c=m.wrap?m.food:m.g?0xb9bec4:it.pal?it.pal[0]:0xf1ece0; U.item=it; U.r=.03; U.gy=.032; U.top=.066;
  for(let i=0;i<16;i++){ const a=i*2.4, y=1-2*(i+.5)/16, r=Math.sqrt(1-y*y)*.017; p.box('paint',i%4===1?0xf4efe4:new THREE.Color(c).multiplyScalar(.8+.3*hash(i,5)).getHex(),Math.cos(a)*r,.032+y*.017,Math.sin(a)*r,.026+.014*hash(i,1),.018+.012*hash(i,2),.024,.003,hash(i,3)*3,a,hash(i,4)*3); } return done(F,g); }
/* an order on the counter, side by side; its lot stands on its base. tray = to eat here */
function pack(its,tray){ if(tray) return SHOPFAST.tray(its); const T=C.things(its), g=new THREE.Group(), w=T.map(t=>t.k==='box'?.4:.25), all=w.reduce((x,y)=>x+y,0); let x=-all/2; T.forEach((t,i)=>{ const m=thing(t); m.position.x=x+w[i]/2; x+=w[i]; g.add(m); }); return g; }
/* the tools a layout in a file of its own needs (js/enh/shopfast.js) */
const kit={start:()=>FC=Fit(),F_at,frame,wallStand,onWalls,tex,done,hash,pick,sphG,ST,DK,BLK,WH,CHR,KRAFT};
window.SHOPFIT={plan,item,thing,bag,carrier,pack,kit,PIECE,Fit};
})();
