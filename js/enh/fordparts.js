/* What you see when a Ford or Lincoln opens (owner 2026-12-28, four photos: the ST's headlights at night, its second- and third-row seats, a rear door from inside, the open
   trunk; "make the button flip trunk on all the Ford cars, and the Lincoln cars"). Our own shapes after his photos, in code: no file is downloaded, no badge or lettering.
   - The trunk lid (the Raptor's tailgate) is cut out of the car the first time it opens (js/enh/carcut.js); js/enh/threerow.js swings it and works the buttons.
     Behind it: a lined lid with its two buttons and latch, a trimmed opening, a carpeted floor and sill plate. The ST and the Expedition were empty shells and get rows of seats.
   - The Explorer ST's four doors open too, with a trimmed panel inside, and its whole cabin is there. The same seats and door panels are used in the view from the seat (js/enh/cockpit.js).
   - The ST's lamps at night: a white bar along the top, two bright lenses, the amber corner.
   Everything is in the car files' own metres: x to the car's left, y up from the ground, z forward.
   window.FORDPARTS = {SPEC, has(key), doors(key), button(key,md), open(key,md), seats(mat,o), panel(front,mat), night(md,on), struts(md)} */
(()=>{
'use strict';
const V3=THREE.Vector3, ss=(a,b,x)=>{ const t=Math.max(0,Math.min(1,(x-a)/(b-a))); return t*t*(3-2*t); }, lerp=(a,b,t)=>a+(b-a)*t;
/* gate: half the lid's outline from behind [x, y], bottom to top. hinge [y, z], up: how far it swings. win: the glass [y0, y1, half width below, above]. out: the button's height. sill: floor height.
   bay: how far in the trimmed walls go. row: where the seat rows stand (third-row backs) when the file has none */
const SPEC={
  explorer:{gate:[[.63,.735],[.70,.80],[.705,1.29],[.665,1.5],[.61,1.67],[.565,1.735]],hinge:[1.72,-1.93],up:1.42,win:[1.335,1.505,.56,.525],out:1.150,floor:.745,belt:1.26,bay:.30,cabin:true,
    clear:[-.72,.72,.70,1.655,-2.30,1.12], lampsStay:/^(Taillight|LampCover|wire_187|wire_188)/, narrow:/^wire_115/,
    doors:{fl:[[1.0,.36],[1.055,1.08],[1.03,1.19],[.33,1.645],[.15,1.668],[-.125,1.668],[-.117,1.25],[-.10,.36]],rl:[[-.10,.36],[-.117,1.25],[-.125,1.668],[-.93,1.658],[-1.18,1.42],[-1.255,1.28],[-1.215,1.0],[-1.10,.36]]},
    hingeF:[.90,1.04],hingeR:[.90,-.11]},
  navi19:{gate:[[.785,.725],[.785,1.34],[.74,1.5],[.665,1.78],[.64,1.83]],hinge:[1.81,-2.10],up:1.45,win:[1.40,1.71,.62,.56],out:1.005,floor:.80,belt:1.33,bay:.42},
  navi23:{gate:[[.765,.695],[.765,1.3],[.73,1.5],[.68,1.71],[.65,1.765]],hinge:[1.75,-2.27],up:1.45,win:[1.36,1.65,.60,.55],out:1.045,floor:.76,belt:1.29,bay:.34},
  aviator:{gate:[[.64,.745],[.70,.83],[.70,1.23],[.66,1.42],[.61,1.57],[.58,1.635]],hinge:[1.62,-1.97],up:1.42,win:[1.29,1.52,.56,.50],out:1.045,floor:.79,belt:1.22,bay:.36,rid:.34},
  expedition:{gate:[[.80,.665],[.80,1.45],[.77,1.7],[.73,1.85],[.70,1.895]],hinge:[1.88,-2.36],up:1.45,win:[1.50,1.80,.70,.64],out:1.415,floor:.74,belt:1.45,bay:.50,rows:[-2.02,-1.02],k:1.13,clear:[-.77,.77,.70,1.80,-2.46,-.45],shelf:true},
  raptor:{gate:[[.83,.82],[.83,1.435]],hinge:[.835,-2.80],up:-1.5,bed:true,out:1.385}};
const has=k=>k in SPEC, doors=k=>!!(SPEC[k]&&SPEC[k].doors);
const both=h=>h.concat(h.slice().reverse().map(q=>[-q[0],q[1]]));

/* ---------- finishes ---------- */
let TX=null; function tex(){ if(TX) return TX; const mk=(n,f)=>{ const c=document.createElement('canvas'); c.width=c.height=n; f(c.getContext('2d'),n); const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; return t; };
  let s=7; const r=()=>(s=(s*16807)%2147483647)/2147483647;
  const grain=mk(128,(x,n)=>{ x.fillStyle='#808080'; x.fillRect(0,0,n,n); for(let i=0;i<900;i++){ x.fillStyle=r()<.5?'rgba(90,90,90,.5)':'rgba(170,170,170,.45)'; x.beginPath(); x.arc(r()*n,r()*n,1+r()*1.8,0,7); x.fill(); } });
  const pile=mk(128,(x,n)=>{ for(let i=0;i<n*n;i++){ const v=95+r()*70|0; x.fillStyle=`rgb(${v},${v},${v})`; x.fillRect(i%n,i/n|0,1,1); } });
  const mesh=mk(32,(x,n)=>{ x.fillStyle='#8a8a8a'; x.fillRect(0,0,n,n); x.fillStyle='#050505'; for(const [a,b] of [[8,8],[24,24]]){ x.beginPath(); x.arc(a,b,5.5,0,7); x.fill(); } });
  const wood=mk(256,(x,n)=>{ x.fillStyle='#7d6c5e'; x.fillRect(0,0,n,n); for(let i=0;i<150;i++){ const y=r()*n, d=r()<.5; x.strokeStyle=d?`rgba(58,40,27,${.10+r()*.28})`:`rgba(172,154,136,${.08+r()*.22})`; x.lineWidth=.6+r()*2.2; x.beginPath(); const p=r()*7, a=1+r()*4; for(let X=0;X<=n;X+=8) x.lineTo(X,y+Math.sin(X/n*Math.PI*2+p)*a); x.stroke(); } });
  const pane=mk(128,(x,n)=>{ x.clearRect(0,0,n,n); x.fillStyle='rgba(70,92,104,.20)'; x.fillRect(0,0,n,n); for(const [a,w,o] of [[30,22,.20],[62,8,.16],[92,30,.12]]){ x.fillStyle=`rgba(225,238,246,${o})`; x.beginPath(); x.moveTo(a,0); x.lineTo(a+w,0); x.lineTo(a+w-46,n); x.lineTo(a-46,n); x.closePath(); x.fill(); } });
  return TX={grain,pile,mesh,wood,pane}; }
const LOOK={leather:{color:0x18181a,roughness:.52,bump:['grain',9,.0011]},soft:{color:0x121214,roughness:.66,bump:['grain',9,.0007]},hard:{color:0x0f0f11,roughness:.78,bump:['grain',14,.0004]},carpet:{color:0x141415,roughness:1,bump:['pile',7,.003]},
  satin:{color:0x8b8e92,roughness:.4,metalness:.35},chrome:{color:0xd5d9de,roughness:.14,metalness:1},dark:{color:0x070708,roughness:.8},gloss:{color:0x08080a,roughness:.16},liner:{color:0x77746f,roughness:.95,bump:['pile',10,.001]},
  thread:{color:0x8b8d92,roughness:.85},red:{color:0xb3151a,roughness:.45},rubber:{color:0x0b0b0c,roughness:.85},wood:{color:0x9a9088,roughness:.5,map:['wood',2]},slat:{color:0x1e1f22,roughness:.45},key:{color:0x25272b,roughness:.45},tray:{color:0x34363a,roughness:.4,metalness:.4},glass:{color:0x9fb2bd,roughness:.05},grille:{color:0x4a4a4d,roughness:.7,map:['mesh',60]},fold:{color:0x050506,roughness:1},trim:{color:0x2b2c2f,roughness:.58,bump:['grain',9,.0035]},ring:{color:0xdfe3e8,roughness:.25,metalness:.5},button:{color:0x3a3d44,roughness:.42},screen:{color:0x030304,roughness:.1}};
/* the outside car's own: lit and mirrored like the rest of it */
function carMat(md){ const M={}; let env=null, k=1; md.g.traverse(o=>{ if(!env&&o.isMesh&&o.material.envMap){ env=o.material.envMap; k=o.material.envMapIntensity; } });
  return n=>{ if(M[n]) return M[n]; const L=LOOK[n], T=tex(), o={color:L.color,roughness:L.roughness,metalness:L.metalness||0,side:THREE.DoubleSide,name:'Fp_'+n}; if(env){ o.envMap=env; o.envMapIntensity=k; } if(L.bump){ const t=T[L.bump[0]]; o.bumpMap=t; o.bumpScale=L.bump[2]; } if(n==='glass'){ o.transparent=true; o.opacity=.16; o.depthWrite=false; } if(L.map){ o.map=T[L.map[0]].clone(); o.map.needsUpdate=true; o.map.repeat.set(L.map[1]/4,L.map[1]/4); }   /* fine holes, not coins */
    const m=M[n]=new THREE.MeshStandardMaterial(o); if(md.mats){ if(md.mats.add) md.mats.add(m); else if(md.mats.push) md.mats.push(m); } return m; }; }
function add(g,geo,m,name){ if(!geo.attributes.uv||geo.userData.flat!==true) box3(geo); const o=new THREE.Mesh(geo,m); o.userData.added=true; if(name) o.name=name; g.add(o); return o; }
/* the grain at one real size on every piece: 11 cm a tile, seen from the side it faces */
function box3(geo){ if(!geo.attributes.normal) geo.computeVertexNormals(); const p=geo.attributes.position, n=geo.attributes.normal, uv=new Float32Array(p.count*2), K=9; for(let i=0;i<p.count;i++){ const x=Math.abs(n.getX(i)), y=Math.abs(n.getY(i)), z=Math.abs(n.getZ(i)); let a,b; if(x>=y&&x>=z){ a=p.getZ(i); b=p.getY(i); } else if(y>=z){ a=p.getX(i); b=p.getZ(i); } else { a=p.getX(i); b=p.getY(i); } uv[i*2]=a*K; uv[i*2+1]=b*K; } geo.setAttribute('uv',new THREE.BufferAttribute(uv,2)); geo.userData.flat=true; }
const at=(o,x,y,z,rx,ry,rz)=>{ o.position.set(x,y,z); o.rotation.set(rx||0,ry||0,rz||0); return o; };

/* ---------- padded shapes ---------- */
/* a cushion: w wide, h high, t thick, facing +z, standing on y 0. seams are lines in [-1..1, 0..1], pressed in; stitch lays a row of thread each side of one */
function pad(o){ const nx=o.nx||56, ny=o.ny||64, rho=o.rho==null?.07:o.rho, wide=o.wide||(()=>1), lines=(o.seams||[]).map(s=>({p:s.p,d:s.d||.006,r:s.r||.0075,st:s.st}));
  const flat=(u,v)=>{ const q=2*v-1, a=Math.pow(Math.abs(q),8), b=Math.pow(Math.abs(u),8); return [o.w/2*u*wide(v)*(1-rho*a),o.h*(.5+.5*q*(1-rho*(o.w/o.h)*b))]; };
  const press=lines.map(s=>({...s,q:s.p.map(([u,v])=>flat(u,v))}));
  const face=(u,v)=>{ const [x,y]=flat(u,v), e=Math.max(0,(1-Math.pow(Math.abs(u),o.pu||7))*(1-Math.pow(Math.abs(2*v-1),o.pv||7))); let z=o.t/2*Math.pow(e,.36)+(o.bol||0)*ss(.62,.86,Math.abs(u))*Math.pow(e,.4)+(o.crown||0)*(1-u*u)*Math.sin(Math.PI*v);
    for(const s of press){ let m=9; for(let i=1;i<s.q.length;i++){ const [ax,ay]=s.q[i-1], [bx,by]=s.q[i], dx=bx-ax, dy=by-ay, t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1))), d=Math.hypot(ax+dx*t-x,ay+dy*t-y); if(d<m) m=d; } if(m<s.r*3) z-=s.d*Math.exp(-(m*m)/(s.r*s.r))*Math.pow(e,.3); }
    return [x,y,z]; };
  const P=[], I=[], S=t=>Math.sin(t*Math.PI/2), row=nx+1; for(let j=0;j<=ny;j++) for(let i=0;i<=nx;i++) P.push(...face(S(i/nx*2-1),.5+.5*S(j/ny*2-1)));
  const n=row*(ny+1), bx=Math.round(nx/3), by=Math.round(ny/3); for(let j=0;j<ny;j++) for(let i=0;i<nx;i++){ const a=j*row+i; I.push(a,a+1,a+row+1,a,a+row+1,a+row); }
  const Q=[], J=[], rb=bx+1; for(let j=0;j<=by;j++) for(let i=0;i<=bx;i++){ const u=S(i/bx*2-1), v=.5+.5*S(j/by*2-1), [x,y]=flat(u,v), e=Math.max(0,(1-Math.pow(Math.abs(u),7))*(1-Math.pow(Math.abs(2*v-1),7))); Q.push(x,y,-o.t/2*Math.pow(e,.36)); }
  for(let j=0;j<by;j++) for(let i=0;i<bx;i++){ const a=j*rb+i+n; J.push(a,a+rb+1,a+1,a,a+rb,a+rb+1); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P.concat(Q),3)); g.setIndex(I.concat(J)); g.computeVertexNormals();
  /* the thread: short flat dashes lying on the leather beside the seam */
  const T=[]; for(const s of press) if(s.st) for(const side of s.st===2?[-1,1]:[1]){ const L=s.p; let left=0; for(let i=1;i<L.length;i++){ const [au,av]=L[i-1], [bu,bv]=L[i], [ax,ay]=flat(au,av), [bx2,by2]=flat(bu,bv), len=Math.hypot(bx2-ax,by2-ay); if(len<1e-4) continue; const ox=-(by2-ay)/len, oy=(bx2-ax)/len; 
        for(let d=left;d<len;d+=.0088){ const p=k=>{ const q=k/len, u=au+(bu-au)*q+side*ox*.0095/(o.w/2), v=av+(bv-av)*q+side*oy*.0095/o.h; return face(Math.max(-.97,Math.min(.97,u)),Math.max(.02,Math.min(.98,v))); }, a=p(d), b=p(Math.min(len,d+.0058)), lx=ox*.0009, ly=oy*.0009, zl=.0011; T.push(a[0]-lx,a[1]-ly,a[2]+zl,b[0]-lx,b[1]-ly,b[2]+zl,b[0]+lx,b[1]+ly,b[2]+zl,a[0]-lx,a[1]-ly,a[2]+zl,b[0]+lx,b[1]+ly,b[2]+zl,a[0]+lx,a[1]+ly,a[2]+zl); left=d+.0088-len; } if(left<0) left=0; } }
  let th=null; if(T.length){ th=new THREE.BufferGeometry(); th.setAttribute('position',new THREE.Float32BufferAttribute(T,3)); th.computeVertexNormals(); }
  /* the fold itself: a fine dark line down in every seam */
  const F=[]; for(const s of press){ let a=null; for(let i=1;i<s.p.length;i++){ const [au,av]=s.p[i-1], [bu,bv]=s.p[i], [ax,ay]=flat(au,av), [bx2,by2]=flat(bu,bv), len=Math.hypot(bx2-ax,by2-ay); if(len<1e-4) continue; const n=Math.max(1,Math.ceil(len/.008)), ox=-(by2-ay)/len*.0010, oy=(bx2-ax)/len*.0010; for(let e=a?1:0;e<=n;e++){ const p=face(au+(bu-au)*e/n,av+(bv-av)*e/n), c=[p[0]-ox,p[1]-oy,p[2]+.0012+s.d*.42,p[0]+ox,p[1]+oy,p[2]+.0012+s.d*.42]; if(a) F.push(...a,...c.slice(0,3),...c.slice(0,3),...a.slice(3),...c.slice(3)); a=c; } } }
  let ln=null; if(F.length){ ln=new THREE.BufferGeometry(); ln.setAttribute('position',new THREE.Float32BufferAttribute(F,3)); ln.computeVertexNormals(); }
  return {g,th,ln}; }
const mir=p=>p.concat(p.slice().reverse().map(([u,v])=>[-u,v]));
/* a flat shape with rounded corners, given thickness: pts [a, b], r corner radius (or one for each corner), d depth, b bevel */
function slab(pts,r,d,bev,hole){ const mk=(P,R,S)=>{ const n=P.length; for(let i=0;i<n;i++){ const a=P[(i+n-1)%n], b=P[i], c=P[(i+1)%n], la=Math.hypot(a[0]-b[0],a[1]-b[1]), lc=Math.hypot(c[0]-b[0],c[1]-b[1]), q=Math.min(Array.isArray(R)?R[i]:R,la*.45,lc*.45), s=[b[0]+(a[0]-b[0])/la*q,b[1]+(a[1]-b[1])/la*q], e=[b[0]+(c[0]-b[0])/lc*q,b[1]+(c[1]-b[1])/lc*q]; i?S.lineTo(...s):S.moveTo(...s); S.quadraticCurveTo(b[0],b[1],e[0],e[1]); } S.closePath(); return S; };
  const s=mk(pts,r,new THREE.Shape()); if(hole) s.holes.push(mk(hole.p,hole.r,new THREE.Path())); const g=new THREE.ExtrudeGeometry(s,{depth:Math.max(.0005,d-bev),bevelEnabled:bev>0,bevelThickness:bev,bevelSize:bev,bevelOffset:-bev,bevelSegments:3,curveSegments:4}); return g; }

/* ---------- seats ---------- */
let PAD=null; function pads(){ if(PAD) return PAD; const q=typeof QL==='number'?QL:1, n=[[26,30],[36,42],[46,52]][q];
  /* second photo: a stitched frame round the insert, a curved seam under the shoulders, a straight one low down, two shoulder seams */
  const frame=mir([[-.81,.325],[-.775,.340],[-.745,.368],[-.728,.41],[-.718,.48],[-.712,.60],[-.708,.71],[-.700,.770],[-.682,.815],[-.652,.848],[-.610,.869],[-.555,.881],[-.48,.886]]);
  PAD={back:pad({w:.54,h:.655,t:.122,bol:.030,crown:.010,nx:n[0],ny:n[1],rho:.085,wide:v=>1-.10*ss(.55,1,v)-.05*ss(.25,0,v),
      seams:[{p:frame,d:.0085,st:2},{p:mir([[-.695,.742],[-.65,.712],[-.58,.685],[-.50,.668],[-.38,.658],[-.20,.655]]),d:.0145,r:.0085},{p:[[-.64,.335],[.64,.335]],d:.013},{p:[[-.50,.664],[-.515,.52],[-.57,.40],[-.64,.335],[-.66,.02]],d:.011},{p:[[.50,.664],[.515,.52],[.57,.40],[.64,.335],[.66,.02]],d:.011},{p:[[-.66,.845],[-.72,.92],[-.79,.99]],d:.009},{p:[[.66,.845],[.72,.92],[.79,.99]],d:.009}]}),
    cush:pad({w:.55,h:.50,t:.15,bol:.024,crown:.006,nx:n[0],ny:n[1]-10,rho:.07,wide:v=>1-.06*ss(.6,1,v),
      seams:[{p:mir([[-.62,.02],[-.66,.35],[-.62,.72],[-.55,.80],[-.45,.83]]),d:.0085,st:2},{p:[[-.62,.30],[.62,.30]],d:.010},{p:[[-.63,.58],[.63,.58]],d:.010}]}),
    head:pad({w:.262,h:.225,t:.115,crown:.008,nx:18,ny:16,rho:.12,wide:v=>1-.10*ss(.4,0,v),seams:[{p:[[-.86,.06],[-.86,.94]],d:.002,st:1},{p:[[.86,.94],[.86,.06]],d:.002,st:1}]}),
    arm:pad({w:.082,h:.34,t:.084,nx:12,ny:18,rho:.10,seams:[{p:[[-.9,.18],[.9,.18]],d:.003,st:1},{p:[[-.9,.84],[.9,.84]],d:.003,st:1}]}),
    back3:pad({w:.505,h:.60,t:.10,bol:.010,crown:.004,nx:n[0]-8,ny:n[1]-10,rho:.05,seams:[{p:[[-.97,.62],[.97,.62]],d:.012},{p:[[-.97,.30],[-.34,.30]],d:.010},{p:[[-.34,.62],[-.34,.02]],d:.012},{p:[[.34,.62],[.34,.02]],d:.012},{p:[[.34,.30],[.97,.30]],d:.010}]}),
    cush3:pad({w:.505,h:.44,t:.12,bol:.006,crown:.004,nx:20,ny:22,rho:.06,seams:[{p:[[-.97,.45],[.97,.45]],d:.006}]}),
    head3:pad({w:.215,h:.205,t:.10,crown:.006,nx:16,ny:15,rho:.13,wide:v=>1-.08*ss(.4,0,v)})}; return PAD; }
const TILT=.24;                                                    // how far the backs lean
function put(g,P,m,x,y,z,rx,mat){ const s=new THREE.Group(); add(s,P.g,m,'Seat'); if(P.th) add(s,P.th,mat('thread'),'Thread'); if(P.ln) add(s,P.ln,mat('fold'),'Thread'); at(s,x,y,z,rx); g.add(s); return s; }
/* one captain's chair: x its middle, z where back and cushion meet, y the cushion's top. arm: 1 / -1 = on its left / right side; up: folded up beside the back */
function chair(mat,x,y,z,o){ const D=pads(), L=mat('leather'), g=new THREE.Group(); at(g,x,y,z); const c=new THREE.Group(); at(c,0,-.055,-.015,Math.PI/2-.10); c.scale.z=-1; add(c,D.cush.g,L,'Seat'); if(D.cush.th) add(c,D.cush.th,mat('thread'),'Thread'); add(c,D.cush.ln,mat('fold'),'Thread'); g.add(c);
  const b=new THREE.Group(); at(b,0,-.03,-.03,-TILT); g.add(b); put(b,D.back,L,0,0,0,0,mat);
  if(!o.nohead){ put(b,D.head,L,0,.706,-.005,.10,mat); for(const s of [-1,1]) at(add(b,new THREE.CylinderGeometry(.0065,.0065,.10,10),mat('chrome')),s*.056,.682,-.008); for(const s of [-1,1]) at(add(b,new THREE.CylinderGeometry(.015,.017,.012,12),mat('dark')),s*.056,.650,-.006); }
  if(o.arm){ const a=new THREE.Group(); at(a,o.arm*.305,.262,.030); b.add(a); const p=new THREE.Group(); at(p,0,-.01,0,o.up?.0:Math.PI/2+TILT-.10); a.add(p); add(p,D.arm.g,L,'Seat'); if(D.arm.th) add(p,D.arm.th,mat('thread'),'Thread'); }
  /* the hard shell behind and beside it, its feet on the floor */
  const sh=add(b,slab([[-.22,.03],[.22,.03],[.21,.54],[-.21,.54]],.05,.02,.008),mat('hard')); at(sh,0,0,-.062,0,Math.PI);
  for(const s of [-1,1]) at(add(g,slab([[-.13,-.18],[.30,-.17],[.33,-.10],[.02,-.05],[-.04,.10],[-.12,.10]],.04,.018,.006),mat('hard')),s*.286,0,0,0,-Math.PI/2);
  const h=y-.13-(o.floor||.44); if(h>.02) at(add(g,new THREE.BoxGeometry(.36,h,.40),mat('dark')),0,-.13-h/2,.22);
  if(o.buckle) at(add(g,new THREE.BoxGeometry(.03,.012,.022),mat('red')),o.buckle*.282,.03,.05,-.5);
  return g; }
/* the split bench at the back: carpeted behind, that is what you see from the trunk */
function bench(mat,y,z,k,o){ const D=pads(), L=mat('leather'), g=new THREE.Group(); at(g,0,y,z); for(const s of [-1,1]){ const x=s*.258*k; const c=new THREE.Group(); at(c,x,-.045,-.01,Math.PI/2-.12); c.scale.set(k,1,-1); add(c,D.cush3.g,L,'Seat'); add(c,D.cush3.ln,mat('fold'),'Thread'); g.add(c);
    const b=new THREE.Group(); at(b,x,-.03,-.03,-.20); b.scale.x=k; g.add(b); put(b,D.back3,L,0,0,0,0,mat); const hx=-s*.03; put(b,D.head3,L,hx,.645,-.005,.08,mat); for(const q of [-1,1]) at(add(b,new THREE.CylinderGeometry(.006,.006,.10,10),mat('chrome')),hx+q*.045,.625,-.005);
    at(add(b,slab([[-.245,-.10],[.245,-.10],[.245,.585],[-.245,.585]],.03,.03,.010),mat('carpet')),0,0,-.035,0,Math.PI);
    at(add(b,slab([[-.024,0],[.024,0],[.024,.075],[-.024,.075]],.006,.006,.002),mat('hard')),s<0?-.03:.12,.115,-.064,0,Math.PI); at(add(b,new THREE.BoxGeometry(.024,.030,.004),mat('dark')),s<0?-.03:.12,.155,-.071);
    if(s<0) at(add(b,new THREE.BoxGeometry(.018,.36,.003),mat('rubber')),-.16,.27,-.070,0,0,.02);
    at(add(g,new THREE.BoxGeometry(.022,.045,.014),mat('red')),s*.03,.035,.03,-.4); }
  return g; }
/* every seat of the Explorer. o.driver false: his headrest is left out (you sit in it) */
function seats(mat,o){ o=o||{}; const g=new THREE.Group(); g.name='FordSeats';
  g.add(chair(mat,.490,.735,-.10,{nohead:o.driver===false,buckle:-1}),chair(mat,-.490,.735,-.10,{buckle:1}));
  g.add(chair(mat,.462,.735,-.92,{arm:-1,buckle:-1}),chair(mat,-.462,.735,-.92,{arm:1,up:true,buckle:1})); g.add(bench(mat,.80,-1.72,1)); g.add(rearConsole(mat)); return g; }
/* the console between the second-row chairs (jjcodesnow 2026-12-28, photo): a stitched armrest pad on a hard body, and on its back, facing the third row, two knobs either side
   of a small display (the right one ringed blue and red), two keys under them and an open bin. All ours, no lettering. Rear face at z -1.03, floor at y .44. */
function rearConsole(mat){ const g=new THREE.Group(); g.name='RearConsole'; const Z=-1.03, top=.745;
  at(add(g,new THREE.BoxGeometry(.292,top-.44,.40),mat('hard')),0,(top+.44)/2,Z+.20);
  for(const s of [-1,1]) at(add(g,new THREE.BoxGeometry(.012,top-.44,.40),mat('dark')),s*.147,(top+.44)/2,Z+.20);
  /* the pad: leather, soft front edge, a stitched line each side of its top */
  at(add(g,slab([[-.150,-.205],[.150,-.205],[.150,.205],[-.150,.205]],[.060,.060,.050,.050],.060,.022),mat('leather')),0,top-.004,Z+.20,-Math.PI/2);
  for(const s of [-1,1]) at(add(g,new THREE.BoxGeometry(.0022,.0012,.40),mat('thread')),s*.105,top+.0575,Z+.20);
  at(add(g,new THREE.BoxGeometry(.21,.0012,.0022),mat('thread')),0,top+.0575,Z+.035);
  /* the face toward the back: turned half round, so its own +z is the car's rear */
  const f=new THREE.Group(); at(f,0,.60,Z-.0005,0,Math.PI); g.add(f);
  const T=FORDPARTS.kit.tex(), key=(w,h,draw)=>{ const c=document.createElement('canvas'); c.width=Math.round(w*1000); c.height=Math.round(h*1000); const x=c.getContext('2d'); draw(x,c.width,c.height); const t=new THREE.CanvasTexture(c); return new THREE.MeshBasicMaterial({map:t,transparent:true,toneMapped:false,depthWrite:false}); };
  at(add(f,slab([[-.130,-.070],[.130,-.070],[.130,.072],[-.130,.072]],.012,.012,.004),mat('dark')),0,.045,.0);
  at(add(f,slab([[-.122,-.062],[.122,-.062],[.122,.064],[-.122,.064]],.010,.010,.003),mat('satin')),0,.045,-.002).scale.set(1,1,.35);
  at(add(f,slab([[-.116,-.056],[.116,-.056],[.116,.058],[-.116,.058]],.008,.010,.003),mat('hard')),0,.045,.002);
  const ring=(x,y,col)=>{ const o=new THREE.Group(); at(o,x,y,.012); f.add(o); at(add(o,new THREE.CylinderGeometry(.0295,.0310,.016,40),mat('satin')),0,0,0,Math.PI/2); at(add(o,new THREE.CylinderGeometry(.0225,.0235,.019,40),mat('gloss')),0,0,.003,Math.PI/2);
    if(col) for(const [a,c] of [[0,0x2f7fe0],[Math.PI,0xe0322e]]){ const m=new THREE.MeshBasicMaterial({color:c,toneMapped:false}), t=new THREE.Mesh(new THREE.TorusGeometry(.0262,.0022,6,24,Math.PI),m); t.rotation.z=a+Math.PI/2; t.position.z=.0105; o.add(t); }
    for(let i=0;i<12;i++){ const a=i/12*Math.PI*2; at(add(o,new THREE.BoxGeometry(.0016,.0055,.004),mat('satin')),Math.cos(a)*.0215,Math.sin(a)*.0215,.0125,0,0,a+Math.PI/2); }
    at(add(o,new THREE.BoxGeometry(.0030,.0085,.003),mat('chrome')),0,.0155,.0125); return o; };
  ring(-.080,.048); ring(.080,.048,true);
  /* the display between the knobs: a dark strip with a lit mark or two */
  const disp=new THREE.Mesh(new THREE.PlaneGeometry(.082,.030),key(.082,.030,(x,w,h)=>{ x.fillStyle='#07080a'; x.fillRect(0,0,w,h); x.fillStyle='#e8eef6'; x.font='600 '+Math.round(h*.62)+'px system-ui,Arial'; x.textAlign='center'; x.textBaseline='middle'; x.fillText('AUTO',w*.5,h*.54); x.fillStyle='#e0322e'; x.beginPath(); x.arc(w*.14,h*.5,h*.09,0,7); x.fill(); x.fillStyle='#2f7fe0'; x.beginPath(); x.arc(w*.86,h*.5,h*.09,0,7); x.fill(); })); disp.position.set(0,.060,.0125); f.add(disp);
  for(const x of [-.050,-.016,.016,.050]) at(add(f,new THREE.BoxGeometry(.020,.006,.004),mat('key')),x,.022,.0125);
  /* two keys and the bin */
  for(const [x,sym] of [[-.072,0],[.072,1]]){ at(add(f,slab([[-.034,-.027],[.034,-.027],[.034,.027],[-.034,.027]],.010,.012,.004),mat('key')),x,-.043,.0);
    const m=key(.044,.036,(c,w,h)=>{ c.strokeStyle='#d7dce2'; c.fillStyle='#d7dce2'; c.lineWidth=h*.07; if(!sym){ c.strokeRect(w*.30,h*.42,w*.40,h*.34); c.beginPath(); c.arc(w*.5,h*.38,w*.14,Math.PI,0); c.stroke(); } else { for(const [a,b,k] of [[.28,.32,.16],[.28,.56,.16]]){ c.strokeRect(w*a,h*b,w*.44,h*.12); } c.fillRect(w*.72,h*.34,w*.07,h*.36); } }); const q=new THREE.Mesh(new THREE.PlaneGeometry(.044,.036),m); q.position.set(x,-.043,.0145); f.add(q); }
  at(add(f,slab([[-.108,-.052],[.108,-.052],[.108,.052],[-.108,.052]],.014,.014,.004),mat('hard')),0,-.128,.002);
  at(add(f,slab([[-.098,-.043],[.098,-.043],[.098,.043],[-.098,.043]],.012,.030,.003),mat('dark')),0,-.128,-.010);
  at(add(f,new THREE.BoxGeometry(.200,.004,.060),mat('rubber')),0,-.158,-.018,-.5);
  return g; }


/* ---------- a door's inside ---------- */
/* third photo, on the left side of the car; the right one is its mirror. a = along the car, y up, w = how far it stands into the cabin from x .845 */
function panel(front,mat){ const g=new THREE.Group(), Y=new THREE.Group(); g.add(Y); Y.position.x=.845; Y.rotation.y=-Math.PI/2; Y.scale.x=1;   /* local x -> along the car, local z -> into the cabin */
  const z0=y=>front?-.055:lerp(-.70,-1.135,ss(.50,1.02,y)), z1=y=>front?lerp(.93,.99,ss(.4,1.1,y)):-.15, U=(u,y)=>[lerp(z0(y),z1(y),u),y], run=(a,b,f)=>Array.from({length:9},(_,i)=>{ const u=lerp(a,b,i/8); return U(u,f(u)); });
  const lay=(pts,r,d,bev,m,w,hole)=>{ const o=add(Y,slab(pts,r,d,bev,hole),mat(m),'Door'); o.position.z=w; return o; };
  const crest=u=>1.003+.092*ss(.02,front?.44:.50,u), l1=u=>.925+.022*u, l2=u=>.838+.014*u, side=[U(0,.50),U(0,.62),U(0,.80),U(0,.95)];
  lay([U(0,.44),U(1,.44),U(1,.80),U(1,1.165),U(0,1.165),...side.slice().reverse()],.02,.028,.008,'hard',0);
  lay([...run(.004,.992,crest),U(.992,1.168),U(.004,1.168)],.012,.044,.018,'soft',.022);                                       // the shoulder over the swoosh
  lay([...run(.012,.905,l1),...run(.905,.012,u=>crest(u)-.002)],.010,.026,.010,'soft',.022);                                     // the pad under it, down to the stitched line
  lay([...run(.020,.905,l2),...run(.905,.020,u=>l1(u)-.004)],.010,.022,.008,'soft',.022);
  /* the armrest, then the pod with the pockets and the window switch, a satin strip under it */
  lay([U(.075,.862),U(.625,.866),U(.625,.915),U(.56,.922),U(.10,.905)],.022,.075,.026,'soft',.022); lay([U(.09,.822),U(.625,.832),U(.625,.866),U(.09,.860)],.012,.060,.018,'soft',.022);
  const pod=[U(.615,.842),U(.985,.852),U(.985,.905),U(.615,.905)]; lay(pod,.008,.080,.006,'hard',.022);
  const top=(a,b,w0,w1,m,h)=>{ const p=U((a+b)/2,.9), len=(b-a)*(z1(.9)-z0(.9)); at(add(Y,new THREE.BoxGeometry(len,h||.003,w1-w0),mat(m)),p[0],.9068,(w0+w1)/2); }; top(.645,.755,.042,.092,'dark'); top(.845,.955,.040,.092,'dark'); top(.775,.825,.052,.084,'gloss',.008); top(.790,.812,.060,.078,'satin',.013);
  lay([U(.615,.806),U(.90,.822),U(.985,.868),U(.985,.876),U(.80,.872),U(.615,.858)],.005,.012,.004,'satin',.096);
  /* the handle, traced from the owner's photo (2026-12-28: "make the door handle like the picture"): h(x, y) = a point of that picture. A silver frame, broad behind and thin in front,
     round it a dark edge; in it one bent silver lever round a black cup, and a black pad in front. All of one size on every door; in front it sits further back, clear of the steering wheel
     (owner 2026-12-28: "move it a little bit more back so I can open it"). `g.userData.grip` = where a finger takes it */
  const fz=z1(1.05)-(front?.25:.048), h=(x,y)=>[fz+(x-1005)/845*.255,.992+(440-y)/290*.0875], P=l=>l.map(q=>h(...q));
  g.userData.grip=[fz-.1275,1.037];
  lay(P([[140,458],[140,162],[1025,126],[1025,420]]),[.010,.018,.040,.040],.036,.006,'hard',.020);
  lay(P([[160,440],[160,180],[1005,146],[1005,402]]),[.004,.014,.036,.036],.014,.0035,'satin',.053,{p:P([[262,420],[262,204],[972,180],[972,374]]),r:[.007,.007,.028,.028]});
  lay(P([[250,430],[250,196],[985,170],[985,388]]),[.006,.006,.028,.028],.004,0,'dark',.054);
  lay(P([[532,404],[640,328],[676,196],[964,186],[964,369]]),[.003,.012,.003,.026,.026],.0095,.0025,'hard',.056);
  lay(P([[270,226],[664,208],[652,278],[622,328],[522,392],[270,405],[268,374],[366,366],[392,377],[474,374],[516,346],[552,230],[424,238],[392,250],[268,254]]),[.004,.002,.010,.010,.004,.004,.004,.003,.003,.006,.008,.004,.003,.003,.004],.0145,.0032,'satin',.0565);
  /* the lower half: a map pocket with its lip and the speaker */
  lay([U(.30,.560),U(.62,.560),U(.80,.735),U(.62,.735),U(.44,.640),U(.30,.606)],.030,.004,0,'dark',.029); lay([U(.20,.500),U(.64,.500),U(.69,.545),U(.645,.560),U(.20,.556)],.018,.050,.012,'hard',.022);
  const sp=[U(.735,.548),U(.93,.510),U(.968,.545),U(.968,.712),U(.94,.738),U(.905,.738)]; lay(sp,.022,.012,.005,'hard',.028); const c=sp.reduce((a,p)=>[a[0]+p[0]/6,a[1]+p[1]/6],[0,0]); lay(sp.map(p=>[lerp(c[0],p[0],.90),lerp(c[1],p[1],.90)]),.020,.003,0,'grille',.0385);
  /* thread along the two seams */
  const T=[], dash=(f,w,a,b,off)=>{ const p0=U(a,f(a)), p1=U(b,f(b)), len=p1[0]-p0[0], n=Math.floor(Math.abs(len)/.0088); for(let i=0;i<n;i++){ const q=k=>{ const u=lerp(a,b,k/n), p=U(u,f(u)+off); return p; }, A=q(i), B=q(i+.66), h=.0009; T.push(A[0],A[1]-h,w,B[0],B[1]-h,w,B[0],B[1]+h,w,A[0],A[1]-h,w,B[0],B[1]+h,w,A[0],A[1]+h,w); } };
  dash(l1,.0492,.03,.89,.014); dash(l1,.0492,.03,.89,.020); dash(u=>.848+.010*u,.0835,.115,.61,0); dash(u=>.848+.010*u,.0835,.115,.61,-.006); const th=new THREE.BufferGeometry(); th.setAttribute('position',new THREE.Float32BufferAttribute(T,3)); th.computeVertexNormals(); add(Y,th,mat('thread'),'Thread');
  return g; }

/* ---------- the trunk ---------- */
/* the lid's inside: a lining that follows the outer skin a few centimetres in, open at the glass */
const LIP=.074;   /* the painted edge you see round the trim at the bottom of an open lid */
/* where the trunk buttons are (from the middle, and above the trim's edge), and how the trim itself swells there so they face whoever stands behind the car: one soft shape, no frame */
const KX=-.425, KY=.060, swell=(x,v)=>(1-ss(.13,.25,Math.abs(x-KX)))*(v<KY+.055?.078*Math.max(0,Math.min(1,(v-KY+.060)/.115)):.078*(1-ss(KY+.055,KY+.21,v)));
function lining(g,S,zs,mat){ const O=both(S.gate), y0=S.gate[0][1]+(S.bed?.006:LIP), y1=S.gate[S.gate.length-1][1]-(S.bed?.03:.010), half=y=>{ const G=S.gate; for(let i=1;i<G.length;i++) if(y<=G[i][1]) return lerp(G[i-1][0],G[i][0],(y-G[i-1][1])/(G[i][1]-G[i-1][1]||1)); return G[G.length-1][0]; };
  const deep=(x,y)=>{ let m=-9; for(const dx of [-.05,0,.05]) for(const dy of [-.04,0,.04]){ const X=Math.max(-half(y)+.02,Math.min(half(y)-.02,x+dx)), Y=Math.max(y0,Math.min(y1,y+dy)), z=zs(X,Y); if(z<5&&z>m) m=z; } return m; };
  const W=S.win, inWin=(x,y)=>W&&y>W[0]&&y<W[1]&&Math.abs(x)<lerp(W[2],W[3],(y-W[0])/(W[1]-W[0])), nx=30, ys=[]; for(let i=0;i<=26;i++) ys.push(lerp(y0,y1,i/26)); if(W) for(const w of [W[0],W[1]]){ let b=0; ys.forEach((y,i)=>{ if(Math.abs(y-w)<Math.abs(ys[b]-w)) b=i; }); ys[b]=w; }
  const P=[], I=[], back=[]; ys.forEach((y,j)=>{ const h=half(y)-.012, ww=W&&y>=W[0]-1e-6&&y<=W[1]+1e-6?lerp(W[2],W[3],(y-W[0])/(W[1]-W[0])):null, xs=[]; for(let i=0;i<=nx;i++) xs.push(lerp(-h,h,i/nx)); if(W){ const w=ww==null?(y<W[0]?W[2]:W[3]):ww; for(const s of [-1,1]){ const i=s<0?4:nx-4; xs[i]=s*w; } for(let i=5;i<nx-4;i++) xs[i]=lerp(-w,w,(i-4)/(nx-8)); for(let i=1;i<4;i++){ xs[i]=lerp(-h,-w,i/4); xs[nx-i]=-xs[i]; } }
    xs.forEach((x,i)=>{ const e=Math.min(1,Math.min(h-Math.abs(x),y-y0,y1-y)/.045), z=deep(x,y); P.push(x,y,(S.bed?0:swell(x,y-y0))+Math.min(S.bed?9:S.hinge[1]+.004,lerp(zs(Math.sign(x)*Math.min(Math.abs(x),h-.012),y)+.004,z+(S.bed?.055:W&&y>W[1]?.050:.042),ss(0,1,Math.max(0,W&&y>W[1]?Math.min(1,(h-Math.abs(x))/.02):e))))); back.push(z); }); });
  for(let j=0;j<ys.length-1;j++) for(let i=0;i<nx;i++){ const a=j*(nx+1)+i, cy=(ys[j]+ys[j+1])/2; if(W&&cy>W[0]&&cy<W[1]&&i>=4&&i<nx-4) continue; I.push(a,a+1,a+nx+2,a,a+nx+2,a+nx+1); }
  const q=new THREE.BufferGeometry(); q.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); q.setIndex(I); q.computeVertexNormals(); const skin=add(g,q,mat(S.bed?'hard':'trim'),'Lining'); const lin=(x,y)=>deep(x,y)+(S.bed?.055:.042);
  if(W){ const c=[]; for(const [x,y] of [[-W[2],W[0]],[W[2],W[0]],[W[3],W[1]],[-W[3],W[1]]]) c.push([x,y]); const pts=[]; for(let e=0;e<4;e++){ const a=c[e], b=c[(e+1)%4]; for(let i=0;i<10;i++){ const x=lerp(a[0],b[0],i/10), y=lerp(a[1],b[1],i/10); pts.push(new V3(x,y,lin(x,y)+.002)); } } add(g,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts,true),120,.007,6,true),mat('rubber')); }
  return {lin,half,skin}; }
const ICON={}; function icon(kind){ if(ICON[kind]) return ICON[kind]; const c=document.createElement('canvas'); c.width=c.height=96; const x=c.getContext('2d'); x.fillStyle='#141416'; x.fillRect(0,0,96,96); x.strokeStyle=x.fillStyle='#e9ecf0'; x.lineWidth=6; x.lineJoin=x.lineCap='round';
  if(kind==='lock'){ x.fillRect(28,46,40,30); x.beginPath(); x.arc(48,46,13,Math.PI,0); x.stroke(); } else { x.beginPath(); x.moveTo(14,70); x.lineTo(14,56); x.lineTo(34,52); x.lineTo(46,38); x.lineTo(68,38); x.lineTo(68,70); x.closePath(); x.stroke(); x.beginPath(); x.moveTo(68,36); x.lineTo(84,20); x.stroke(); if(kind==='close'){ x.beginPath(); x.moveTo(84,38); x.lineTo(84,62); x.moveTo(76,54); x.lineTo(84,63); x.lineTo(92,54); x.stroke(); } }
  return ICON[kind]=new THREE.CanvasTexture(c); }
function key(kind,w,h,mat){ const g=new THREE.Group(); at(add(g,slab([[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]],.006,.010,.003),mat('hard')),0,0,0); const m=new THREE.Mesh(new THREE.PlaneGeometry(h*.8,h*.8),new THREE.MeshBasicMaterial({map:icon(kind),toneMapped:false})); m.userData.added=true; m.position.z=.0114; g.add(m); return g; }
/* the button panel in the open lid (owner 2026-12-28, a close photo of it): a tray sunk between raised edges, in it a pill with a silver ring and two gray keys, close and lock, in light
   blue with a sliver of light between them, and beside it the pressed-in signs: a foot under the bumper, SET, and the open book ("see the manual") */
let TRAY=null, KEYS={}; function trayPic(){ if(TRAY) return TRAY; const c=document.createElement('canvas'); c.width=1024; c.height=360; const x=c.getContext('2d'), g=x.createLinearGradient(0,0,0,360); g.addColorStop(0,'#09090a'); g.addColorStop(.20,'#141415'); g.addColorStop(.34,'#232426'); g.addColorStop(1,'#2b2c2e'); x.fillStyle=g; x.fillRect(0,0,1024,360);
  const ink=(dx,dy,col)=>{ x.save(); x.translate(dx,dy); x.strokeStyle=x.fillStyle=col; x.lineWidth=9; x.lineJoin=x.lineCap='round'; const L=(...p)=>{ x.beginPath(); p.forEach((q,i)=>i?x.lineTo(...q):x.moveTo(...q)); x.stroke(); };
    L([570,176],[570,134],[602,110],[678,110],[710,134],[710,176],[570,176]); x.setLineDash([12,11]); for(const r of [38,62,86]){ x.beginPath(); x.arc(640,176,r,.32*Math.PI,.68*Math.PI); x.stroke(); } x.setLineDash([]); L([614,284],[614,252],[644,252],[660,274],[694,280],[694,294],[614,294],[614,284]);
    x.font='600 62px Arial,system-ui'; x.textAlign='center'; x.textBaseline='middle'; x.fillText('SET',856,136); L([856,204],[800,186],[770,192],[770,286],[800,280],[856,300],[912,280],[942,286],[942,192],[912,186],[856,204],[856,300]); L([762,204],[758,204],[758,300],[800,296],[856,316],[912,296],[954,300],[954,204],[950,204]); x.fillRect(894,234,9,36); x.beginPath(); x.arc(898,216,6,0,7); x.fill(); x.restore(); }; ink(3,4,'rgba(168,171,178,.85)'); ink(0,0,'#050506'); return TRAY=new THREE.CanvasTexture(c); }
function keyPic(kind){ if(KEYS[kind]) return KEYS[kind]; const c=document.createElement('canvas'); c.width=256; c.height=224; const x=c.getContext('2d'); x.strokeStyle='#e3f1ff'; x.lineWidth=9; x.lineJoin=x.lineCap='round'; x.shadowColor='#8fc8ff'; x.shadowBlur=7; x.beginPath();
  if(kind==='lock'){ x.rect(92,104,72,60); x.moveTo(106,104); x.lineTo(106,86); x.arc(128,86,22,Math.PI,0); x.lineTo(150,104); } else { x.moveTo(66,150); x.lineTo(52,146); x.lineTo(50,122); x.lineTo(84,112); x.lineTo(108,88); x.lineTo(160,88); x.lineTo(214,64); x.moveTo(94,152); x.lineTo(154,152); x.moveTo(182,150); x.lineTo(192,146); x.lineTo(188,112); x.moveTo(94,152); x.arc(80,152,14,0,Math.PI,true); x.moveTo(182,152); x.arc(168,152,14,0,Math.PI,true); }
  x.stroke(); return KEYS[kind]=new THREE.CanvasTexture(c); }
/* takes a hole (a convex outline O, seen from behind the car) out of the given meshes, cut cleanly; R = the car's root, z0 = nothing further out than this is touched */
function punch(L,R,O,z0){ const H=O.map((p,i)=>{ const q=O[(i+1)%O.length], l=Math.hypot(q[0]-p[0],q[1]-p[1])||1; return [-(q[1]-p[1])/l,(q[0]-p[0])/l,((q[1]-p[1])*p[0]-(q[0]-p[0])*p[1])/l]; }), xs=O.map(p=>p[0]), ys=O.map(p=>p[1]), x0=Math.min(...xs), x1=Math.max(...xs), y0=Math.min(...ys), y1=Math.max(...ys);
  R.updateMatrixWorld(true); const inv=R.matrixWorld.clone().invert(), SC={Int8Array:127,Uint8Array:255,Int16Array:32767,Uint16Array:65535};
  for(const o of L){ const G=o.geometry, I=G.index, n=I?I.count:G.attributes.position.count, names=Object.keys(G.attributes), M=new THREE.Matrix4().multiplyMatrices(inv,o.matrixWorld), v=new V3(), out=[]; let hit=0;
    const GET=['getX','getY','getZ','getW'], read=i=>{ const r=[]; v.fromBufferAttribute(G.attributes.position,i); if(G.attributes.position.normalized) v.divideScalar(SC[(G.attributes.position.array||G.attributes.position.data.array).constructor.name]||1); v.applyMatrix4(M); r.push(v.x,v.y,v.z); for(const k of names){ const a=G.attributes[k], d=a.normalized?SC[(a.array||a.data.array).constructor.name]||1:1; for(let c=0;c<a.itemSize;c++) r.push(a[GET[c]](i)/d); } return r; };
    for(let t=0;t<n;t+=3){ let P=[0,1,2].map(e=>read(I?I.getX(t+e):t+e)); const X=P.map(p=>p[0]), Y=P.map(p=>p[1]); if(Math.max(...X)<x0||Math.min(...X)>x1||Math.max(...Y)<y0||Math.min(...Y)>y1||Math.min(P[0][2],P[1][2],P[2][2])<z0){ out.push(P); continue; }
      const rest=[]; for(const h of H){ const D=P.map(p=>h[0]*p[0]+h[1]*p[1]+h[2]), a=[], b=[]; for(let e=0;e<P.length;e++){ const f=(e+1)%P.length; (D[e]>=0?a:b).push(P[e]); if(D[e]>=0!==D[f]>=0){ const s=D[e]/(D[e]-D[f]), c=P[e].map((r,z)=>r+(P[f][z]-r)*s); a.push(c); b.push(c); } } if(b.length>2) rest.push(b); P=a; if(P.length<3){ P=[]; break; } }
      if(!P.length){ out.push([0,1,2].map(e=>read(I?I.getX(t+e):t+e))); continue; } hit++; out.push(...rest); }
    if(!hit) continue; const B=new THREE.BufferGeometry(), F=[]; for(const p of out) for(let q=2;q<p.length;q++) F.push(p[0],p[q-1],p[q]); let c=3; for(const k of names){ const z=G.attributes[k].itemSize, a=new Float32Array(F.length*z); F.forEach((p,q)=>{ for(let e=0;e<z;e++) a[q*z+e]=p[c+e]; }); B.setAttribute(k,new THREE.BufferAttribute(a,z)); c+=z; } o.geometry=B; } }
/* the trunk buttons, sunk into the lid's own trim: a hole in it, four walls and a floor, no frame round it (owner 2026-12-28: "Make it more up and don't have that thing around it just have it built in to the car").
   x, y its middle, skins = the meshes the hole goes through. Shallow, so its edge never hides the keys from behind the car; the lean comes from the trim itself (swell) */
function tray(g,x,y,skins,R,mat,lean){ R.updateMatrixWorld(true); const inv=R.matrixWorld.clone().invert(), ray=new THREE.Raycaster(), a=new V3(), d=new V3(0,0,-1).transformDirection(R.matrixWorld), surf=(u,v)=>{ a.set(u,v,-1.2).applyMatrix4(R.matrixWorld); ray.set(a,d); const h=ray.intersectObjects(skins,false)[0]; return h?h.point.clone().applyMatrix4(inv).z:null; }, z=surf(x,y);
  const O=[]; for(const [e,f,k] of [[1,1,0],[-1,1,1],[-1,-1,2],[1,-1,3]]) for(let i=0;i<=5;i++){ const t=(k+i/5)*Math.PI/2; O.push([x+e*.112+.017*Math.cos(t),y+f*.023+.017*Math.sin(t)]); }
  const top=O.map(q=>{ const w=surf(q[0],q[1]); return w==null?z:w; }), fx=(surf(x+.11,y)-surf(x-.11,y))/.22, fy=(surf(x,y+.035)-surf(x,y-.035))/.07, rx=Math.atan(fy), ty=Math.tan(rx), flat=(u,v)=>ty*(v-y);   /* level: no sideways tilt (jjcodesnow 2026-12-29: "don't have it sideways, make it straight") */ let base=9; O.forEach((q,i)=>{ base=Math.min(base,top[i]-.006-flat(q[0],q[1])); }); base=Math.min(base,z-.007);
  punch(skins,R,O,z-.06); { const P=[], I=[], m=O.length; O.forEach((q,i)=>{ P.push(q[0],q[1],top[i]+.0004, q[0],q[1],base+flat(q[0],q[1])-.003); }); for(let i=0;i<m;i++){ const b=2*((i+1)%m), c=2*i; I.push(c,b,c+1,b,b+1,c+1); } const q=new THREE.BufferGeometry(); q.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); q.setIndex(I); q.computeVertexNormals(); const w=mat('trim').clone(); w.side=THREE.DoubleSide; w.color.multiplyScalar(.5); add(g,q,w,'PanelWall'); }
  let p=new THREE.Group(); at(p,x,y,base+.026,rx+(lean||.6),0);   /* lifted so its lower edge is not covered by the trim */ p.name='LidPanel'; g.add(p); { const t=new THREE.Group(); t.rotation.z=Math.PI; p.add(t); p=t; }   /* the right way up for somebody standing under the open lid */
  const pic=(w,h,t,o)=>{ const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial(Object.assign({map:t,toneMapped:false},o))); m.userData.added=true; return m; };
  { const f=pic(.262,.088,trayPic()); f.material=new THREE.MeshStandardMaterial({map:trayPic(),roughness:.7,color:new THREE.Color(1.5,1.5,1.5)}); p.add(f); const u=new THREE.Mesh(new THREE.PlaneGeometry(.30,.12),mat('trim')); u.userData.added=true; u.position.z=-.002; p.add(u); const k=new THREE.Group(); k.position.z=-.009; p.add(k); p=k; }
  { let lo=9, hi=-9; for(const e of [-1,0,1]) for(const f of [-1,0,1]){ const u=x+e*.146, v=y+f*.056, w=surf(u,v); if(w==null) continue; const r=w-(base+flat(u,v)); lo=Math.min(lo,r); hi=Math.max(hi,r); } if(lo>hi){ lo=.006; hi=.006; } const FZ=lo-.004, FD=hi-lo+.016;   /* the frame stands on the highest part of the trim and reaches down to the lowest, so no side of it is buried or floats */
  const bz=mat('trim').clone(); bz.map=null; bz.normalMap=null; bz.bumpMap=null; bz.roughnessMap=null; bz.color.set(0x1d1e20); bz.roughness=.42; const hw=.129, hh=.040, OUT=[[-hw-.017,-hh-.016],[hw+.017,-hh-.016],[hw+.017,hh+.016],[-hw-.017,hh+.016]];   /* the raised molded frame with its grab shelf along the top (owner 2026-12-28, his photo: "Make it like this") */
    /* (no raised frame or shelf round the panel any more: it is sunk into the trim, owner 2026-12-29) */ }
  const cx=-.066, cy=-.010, w=.106, h=.054, big=k=>[[-w/2-k,-h/2-k],[w/2+k,-h/2-k],[w/2+k,h/2+k],[-w/2-k,h/2+k]].map(q=>[q[0]+cx,q[1]+cy]);
  at(add(p,slab(big(.0052),.019,.010,.003,{p:big(.0022),r:.0165}),mat('ring')),0,0,.005); at(add(p,slab(big(.0025),.0165,.006,0),mat('dark')),0,0,.004);
  for(const [n,k,a,b] of [['Btn_close','close',-w/2+.004,.0055],['Btn_lock','lock',.0075,w/2-.004]]){ const o=new THREE.Group(); o.name=n; const l=n==='Btn_close', P=[[a,-h/2+.004],[b,-h/2+.004],[b,h/2-.004],[a,h/2-.004]].map(q=>[q[0]+cx,q[1]+cy]); at(add(o,slab(P,l?[.013,.002,.002,.013]:[.002,.013,.013,.002],.010,.0025),mat('button')),0,0,.006); const q=pic(.042,.037,keyPic(k),{transparent:true}); q.position.set(cx+(a+b)/2,cy,.0165); o.add(q); p.add(o); }
  const s=pic(.0024,.020,null,{color:0xf2f7fb}); s.position.set(cx+.0065,cy,.0160); p.add(s); return p; }
function lidKeys(g,S,L,mat){ const bed=S.bed, y0=S.gate[0][1]; if(!bed) tray(g,KX,y0+LIP+KY,[L.skin],L.root,mat);   /* up in the trim, clear of the painted edge (owner 2026-12-28, his second photo: "instead of the buttons at the bottom of the door can you put it here") */
  /* the big pull handle in the middle of the lid's trim (jjcodesnow's photo of the open lid, 2026-12-28): a broad raised block, in it a dark recess, a light pull tab and the hook under it */
  const y=S.gate[0][1]+(bed?.05:LIP+.100), z=L.lin(0,y), gm=mat('hard').clone(); gm.map=null; gm.normalMap=null; gm.bumpMap=null; gm.roughnessMap=null; gm.color.set(0x585a5f); gm.roughness=.6; const tm=gm.clone(); tm.color.set(0xa4a6aa);
  at(add(g,slab([[-.27,-.052],[.27,-.052],[.245,.062],[-.245,.062]],.022,.034,.014),gm),0,y,z);
  { const lm=mat('trim').clone(); lm.map=null; lm.normalMap=null; lm.bumpMap=null; lm.roughnessMap=null; lm.color.set(0x3b3c41); lm.roughness=.55;   /* a small part standing out along the top of the trim (jjcodesnow 2026-12-29: "at the top make a little part that's out") */
    at(add(g,slab([[-.47,-.034],[.47,-.034],[.50,0],[-.50,0]],.016,.030,.010),lm),0,y-.092,z+.012); }
  at(add(g,slab([[-.105,-.040],[.105,-.040],[.105,.040],[-.105,.040]],.008,.012,.003),mat('dark')),0,y-.002,z+.033);
  const u=add(g,slab([[-.062,-.034],[.062,-.034],[.062,.032],[-.062,.032]],.007,.014,.004,{p:[[-.030,-.026],[.030,-.026],[.030,.004],[-.030,.004]],r:.007}),tm); at(u,0,y,z+.040);
  at(add(g,new THREE.BoxGeometry(.011,.030,.012),mat('dark')),0,y-.026,z+.046); }
/* the opening's own trim, the floor, the sill plate */
function bay(g,S,zs,mat){ const O=both(S.gate), n=O.length, y0=S.gate[0][1], C=[0,(y0+S.gate[n/2-1][1])/2], ring=[]; for(let i=0;i<n;i++){ const a=O[i], b=O[(i+1)%n], m=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/.05)); for(let k=0;k<m;k++) ring.push([lerp(a[0],b[0],k/m),lerp(a[1],b[1],k/m)]); }
  const edge=p=>zs(p[0]*.975,Math.max(y0+.02,C[1]+(p[1]-C[1])*.98)), M=ring.length, hy=S.hinge[0]-.05;
  add(g,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ring.filter((_,i)=>i%2===0).map(p=>new V3(p[0]*.985,C[1]+(p[1]-C[1])*.985,Math.min(S.hinge[1],edge(p)+.045))),true),160,.013,8,true),mat('rubber'));   /* the seal */
  const steps=[[0,1.004,1],[.05,.985,1],[.12,.955,1],[S.bay,.93,0]], P=[], low=[], up=[]; steps.forEach(([d,k,all])=>ring.forEach(p=>{ const top=p[1]>S.belt; P.push(p[0]*k,p[1]<y0+.02?Math.max(p[1],lerp(p[1],S.floor,Math.min(1,d/.12))):C[1]+(p[1]-C[1])*k,Math.min(p[1]>hy?S.hinge[1]:9,edge(p)+.006)+(top&&!all?.20:d)); }));
  for(let s=0;s<steps.length-1;s++) for(let i=0;i<M;i++){ const a=s*M+i, b=s*M+(i+1)%M, m=(ring[i][1]+ring[(i+1)%M][1])/2, t=m>S.belt?up:low; t.push(a,b,b+M,a,b+M,a+M); }
  for(const [ix,m] of [[low,'hard'],[up,'hard']]){ const q=new THREE.BufferGeometry(); q.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); q.setIndex(ix); const f=q.toNonIndexed(); f.computeVertexNormals(); add(g,f,mat(m)); }
  const w=S.gate[1][0]-.03, zr=zs(0,y0+.03), zf=S.floorTo||zr+(S.cabin?.62:S.rows?1.0:S.bay+.12), pl=(x0,x1,y,a,b,m)=>at(add(g,new THREE.BoxGeometry(x1-x0,.012,b-a),mat(m)),(x0+x1)/2,y,(a+b)/2); pl(-w,w,S.floor-.006,zr+.10,zf,'carpet');
  /* the sill: a black plate with small ribs either side of the latch, a scuff strip outside it */
  const sl=add(g,slab([[-w+.03,0],[w-.03,0],[w-.05,.085],[-w+.05,.085]],.02,.022,.007),mat('hard')); at(sl,0,S.floor-.004,zr+.115,-Math.PI/2); for(const s of [-1,1]) for(let i=0;i<16;i++) at(add(g,new THREE.BoxGeometry(.012,.006,.050),mat('dark')),s*(.17+i*(w-.26)/16),S.floor+.020,zr+.072,0,s*.35);
  at(add(g,slab([[-.115,0],[.115,0],[.095,.095],[-.095,.095]],.012,.030,.008),mat('hard')),0,S.floor-.004,zr+.122,-Math.PI/2); for(const q of [-.03,0,.03]) at(add(g,new THREE.BoxGeometry(.012,.010,.034),mat('satin')),q,S.floor+.028,zr+.070);
  at(add(g,new THREE.BoxGeometry(.10,.004,.028),mat('gloss')),0,S.floor+.003,zr+.20);
  if(S.cabin) for(const s of [-1,1]){ const q=add(g,slab([[-2.10,.74],[-1.24,.74],[-1.20,1.27],[-2.06,1.27]],.03,.03,.008),mat('hard')); q.rotation.y=-Math.PI/2; q.position.set(s*.70+.015,0,0); at(add(g,new THREE.BoxGeometry(.13,.014,.90),mat('hard')),s*.755,1.268,-1.66); const w=add(g,slab([[-1.94,.74],[-1.24,.74],[-1.24,.96],[-1.36,1.03],[-1.80,1.03],[-1.94,.96]],.05,.16,.012),mat('hard')); w.rotation.y=-Math.PI/2; w.position.set(s>0?.70:-.54,0,0); at(add(g,new THREE.BoxGeometry(.17,.54,.05),mat('hard')),s*.77,1.0,-1.205); at(add(g,new THREE.BoxGeometry(.025,.52,.95),mat('hard')),s*.722,1.0,-1.66); }
  /* on the walls: the vent slots and switches on one side, a hook each side */
  const wx=w*.955; for(let i=0;i<8;i++) at(add(g,new THREE.BoxGeometry(.006,.004,.085),mat('dark')),-wx+.004,S.floor+.15+i*.012,zr+.24); for(const s of [-1,1]) at(add(g,new THREE.TorusGeometry(.016,.0035,8,18,Math.PI),mat('satin')),s*(wx-.012),S.floor+.055,zr+.20,0,Math.PI/2,Math.PI);
  at(add(g,new THREE.BoxGeometry(.008,.060,.045),mat('gloss')),-wx+.004,S.floor+.31,zr+.24); for(const q of [-.014,.014]) at(add(g,new THREE.BoxGeometry(.010,.018,.030),mat('hard')),-wx+.006,S.floor+.31+q,zr+.24); return {zr,w}; }
/* the ST's file has nothing inside: floor, dash, wheel, console, roof lining, pillars */
function cabin(g,mat){ const B=(x,y,z,w,h,d,m,rx)=>at(add(g,new THREE.BoxGeometry(w,h,d),mat(m)),x,y,z,rx||0); B(0,.435,-.12,1.60,.012,2.55,'carpet'); B(0,.60,-1.42,1.34,.32,.02,'carpet'); B(0,.726,-1.64,1.34,.012,.46,'carpet'); B(0,.78,1.16,1.60,.72,.02,'dark');
  for(const s of [-1,1]){ B(s*.815,.425,.02,.15,.05,1.98,'hard'); B(s*.80,.80,-.125,.07,.80,.15,'hard'); const p=B(s*.735,1.43,-.125,.045,.52,.12,'liner'); p.rotation.z=s*.33; const q=B(s*.79,.86,-1.30,.05,.80,.14,'hard'); q.rotation.x=.25; }
  add(g,slab([[-.60,-1.90],[.60,-1.90],[.62,.42],[-.62,.42]],.10,.014,.004,{p:[[-.40,-.72],[.40,-.72],[.40,.22],[-.40,.22]],r:.06}),mat('liner')).rotation.x=Math.PI/2; g.children[g.children.length-1].position.y=1.672; B(0,1.675,-.25,.84,.006,.98,'gloss');
  for(const s of [-1,1]) at(add(g,slab([[-.20,0],[.20,0],[.20,.17],[-.20,.17]],.03,.018,.007),mat('liner')),s*.33,1.625,.33,Math.PI/2-.20);   /* sun visors */
  if(window.STDASH){ const d=STDASH.shape(mat); d.rotation.y=Math.PI; g.add(d); const w=STDASH.wheel(mat), h=new THREE.Group(); at(h,-.50,1.04,-.80,-24*Math.PI/180); h.add(w); d.add(h); at(add(h,new THREE.CylinderGeometry(.045,.055,.20,18),mat('hard')),0,-.01,-.13,Math.PI/2); at(add(d,slab([[-.0905,-.14],[.0905,-.14],[.0905,.14],[-.0905,.14]],.010,.020,.004),mat('gloss')),.01,1.14,-.958); at(add(h,slab([[-.13,-.05],[.13,-.05],[.13,.05],[-.13,.05]],.01,.01,.003),mat('gloss')),0,.13,-.16); } }

/* ---------- put together ---------- */
const swing=(name,x,y,z)=>{ const g=new THREE.Group(); g.name=name; g.position.set(x,y,z); return g; };
const into=(hinge,o)=>{ o.position.x-=hinge.position.x; o.position.y-=hinge.position.y; o.position.z-=hinge.position.z; hinge.add(o); };
const rootOf=md=>md.g.children[0]&&md.g.children.find(c=>!c.isMesh)||md.g;
/* the button on the outside, there from the start */
function button(k,md){ const S=SPEC[k]; if(!S||md.fpBtn) return; const R=rootOf(md), mat=md.fpMat=md.fpMat||carMat(md); let L; try{ L=CARCUT.solids(R); }catch(e){ console.warn('trunk button',e); return; } const zs=md.fpSkin=CARCUT.skin(L,'rear',[-1,1,.5,2,-1]), b=new THREE.Group(); b.name='Btn_out'; let z=9; for(const x of [-.03,0,.03]) z=Math.min(z,zs(x,S.out)); const q=key('open',.070,.030,mat); q.rotation.y=Math.PI; q.position.set(0,S.out,z-.001); b.add(q); R.add(b); md.fpBtn=b; md.fpAll=L; }
/* cuts the lid (and the ST's doors) and fits what is behind; once per car, about a quarter of a second on a PC */
function open(k,md){ const S=SPEC[k]; if(!S||md.fpOpen) return !!md.fpOpen; const t0=performance.now(); button(k,md); const R=rootOf(md), mat=md.fpMat, L=md.fpAll, zs=md.fpSkin; let lx=null, rx=null; if(!L) return false; L.root=R; md.fpAll=null; const was=new Map(), kids=new Set(R.children); R.traverse(o=>{ if(o.isMesh&&!o.userData.added) was.set(o,o.geometry); });
  if(S.clear){ lx=CARCUT.skin(L,'left',[-1.3,1.1,.34,1.7,-.4]), rx=CARCUT.skin(L,'right',[-1.3,1.1,.34,1.7,-.4]); const W=S.win; clear(L,S.clear,S.shelf?null:(x,y,z)=>y>W[0]&&y<W[1]&&Math.abs(x)<lerp(W[2],W[3],(y-W[0])/(W[1]-W[0]))&&z<S.hinge[1]&&z>zs(x,y)+.010
      ||z>-1.02&&z<.55&&y>1.29&&y<1.625&&!(z>-.20&&z<-.05)&&(x>0?x<lx(z,y)-.010:x>rx(z,y)+.010),S.shelf); }   /* torn black scraps the file has behind its window glass go too */
  const gate=swing('Gate',0,S.hinge[0],S.hinge[1]), is=(re,m)=>!!re&&re.test(m.o.material.name||''), some=f=>Object.assign(L.filter(f),{root:R}), top=S.hinge[0]-.09, W=S.win, main=some(m=>!is(S.lampsStay,m)&&!is(S.narrow,m)),
    lid=CARCUT.cut(main,'rear',both(S.gate),(x,y,z)=>S.bed?z+.17:y>top?Math.min(S.hinge[1]-.01,z+.045):y>W[0]-.02&&y<W[1]+.03?z+.13:z+.038,zs);
  /* deeper than the lining: nothing the lid needs, and it would hang out of it */
  if(!S.bed) CARCUT.cut(main,'rear',both(S.gate),(x,y,z)=>y>top?z+.045:z+(S.rid&&y<1.205?S.rid:.15),zs);
  if(S.narrow) lid.add(CARCUT.cut(some(m=>is(S.narrow,m)),'rear',both(S.gate.map(q=>[Math.min(q[0],.60),q[1]])),(x,y,z)=>z+.05,zs));
  if(S.cabin) lid.traverse(o=>{ if(!o.isMesh||/glass|privacy/i.test(o.material.name||'')) return; const p=o.geometry.attributes.position, K=[]; for(let i=0;i<p.count;i+=3){ const x=(p.getX(i)+p.getX(i+1)+p.getX(i+2))/3, y=(p.getY(i)+p.getY(i+1)+p.getY(i+2))/3, z=(p.getZ(i)+p.getZ(i+1)+p.getZ(i+2))/3; if(!(y>W[0]+.004&&y<W[1]-.004&&Math.abs(x)<lerp(W[2],W[3],(y-W[0])/(W[1]-W[0]))-.004&&z>zs(x,y)+.008)) K.push(i,i+1,i+2); } if(K.length<p.count) o.geometry.setIndex(K); });   /* torn black scraps the file has behind the glass */
  if(S.lampsStay){ const have=new Set(L.map(m=>m.o)); for(const m of main) if(!have.has(m.o)) L.push(m); }
  else L.splice(0,L.length,...main);
  if(!S.bed){ const O=both(S.gate), P=[], ya=S.gate[0][1]+.020, yz=S.hinge[0]-.005; O.forEach((q,i)=>{ const r=O[(i+1)%O.length], n=Math.max(1,Math.round(Math.hypot(r[0]-q[0],r[1]-q[1])/.05)); for(let e=0;e<n;e++){ const x=lerp(q[0],r[0],e/n)*.975, y=lerp(q[1],r[1],e/n); P.push(new V3(x,Math.min(yz,Math.max(ya,y)),Math.min(S.hinge[1]-.004,zs(x*.97,Math.max(ya+.015,Math.min(yz-.015,y)))+.030))); } }); add(lid,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P,true,'catmullrom',.2),220,.019,7,true),mat('rubber')); }   /* a rubber edge all round: no raw cut */
  if(!S.bed){ let pm=null; R.traverse(o=>{ if(!pm&&o.isMesh&&/^paint$/i.test(o.material.name||'')) pm=o.material; }); if(pm){ pm=pm.clone(); pm.side=THREE.DoubleSide; pm.name='LidPaint'; if(md.mats) md.mats.push?md.mats.push(pm):md.mats.add(pm); const y0=S.gate[0][1], w=S.gate[1][0]-.03, n=40, P=[], I=[]; for(let j=0;j<=4;j++) for(let i=0;i<=n;i++){ const x=lerp(-w,w,i/n), y=y0+lerp(.012,LIP+.020,j/4); let d=-9; for(const a of [-.10,-.05,0,.05,.10]) for(const b of [-.02,0,.03,.06]){ const z=zs(Math.max(-w,Math.min(w,x+a)),y+b); if(z<5) d=Math.max(d,z); } P.push(x,y,d+lerp(.018,.040,j/4)+.004*Math.sin(j/4*Math.PI)); if(j<4&&i<n){ const q=j*(n+1)+i; I.push(q,q+1,q+n+2,q,q+n+2,q+n+1); } } const q=new THREE.BufferGeometry(); q.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); q.setIndex(I); q.computeVertexNormals(); add(lid,q,pm,'Lip'); } }   /* the painted edge below the trim */
  const lin=lining(lid,S,zs,mat); lin.root=R; R.add(lid); lidKeys(lid,S,lin,mat); R.remove(lid); const twin=md.fpBtn.clone(true); twin.name='LidKey'; lid.add(twin); into(gate,lid); R.add(gate);
  const body=new THREE.Group(); body.name='FordInside'; R.add(body); if(!S.bed){ const b=bay(body,S,zs,mat); if(!S.cabin||true) md.fpStrut=struts0(gate,body,S,zs,mat); }
  if(S.rows){ const [a,c]=S.rows, q=S.k||1; const r3=bench(mat,.80,a+.26,q*1.12); r3.scale.set(1,q,1); r3.position.y=.80; body.add(r3); for(const s of [-1,1]){ const h=chair(mat,s*.50,.86,c,{floor:.5}); h.scale.set(q,q,q); body.add(h); } const B=(x,y,z,w,h,d,m)=>at(add(body,new THREE.BoxGeometry(w,h,d),mat(m)),x,y,z); B(0,1.15,-.42,1.8,1.5,.02,'dark'); B(0,.62,-1.45,1.62,.02,2.0,'carpet'); B(0,1.862,-1.35,1.50,.012,1.9,'liner'); for(const s of [-1,1]) B(s*.80,1.02,-1.42,.02,.86,1.95,'hard'); }
  if(S.cabin){ cabin(body,mat); body.add(seats(mat)); }
  if(S.doors) for(const [n,view,f] of [['fl','left',1],['rl','left',0],['fr','right',1],['rr','right',0]]){ const O=S.doors[f?'fl':'rl'], sg=view==='left'?1:-1, h=f?S.hingeF:S.hingeR, d=swing('Door_'+n,sg*h[0],0,h[1]);
      const skin=(a,b)=>0, arch=f?null:(a,y)=>Math.hypot(a+1.356,y-.393)-.605, m=CARCUT.cut(L,view,O,(a,y)=>-(y<1.17?.835:.80-(y-1.17)*.60),skin,arch); CARCUT.cut(L,view,O,(a,y)=>-.52,skin,arch);   /* the file's own inner door skin is left out: the panel takes its place */ const p=panel(!!f,mat); { let gl=null; const to=f?'Glass':'Privacy', from=f?'Privacy':'Glass'; R.traverse(o=>{ if(!gl&&o.isMesh&&o.material.name===to) gl=o.material; }); if(gl) m.traverse(o=>{ if(o.isMesh&&o.material.name===from) o.material=gl; }); }   /* the file's dark glass runs on from the rear window into the front one with a torn edge: clear in front, dark behind */ if(sg<0) p.scale.x=-1; m.add(p);
      /* the window frame's inside, all in one piece */
      { const f3=O.filter(q=>q[1]>=1.18), c=f3.reduce((s,q)=>[s[0]+q[0]/f3.length,s[1]+q[1]/f3.length],[0,0]), X=sg>0?lx:rx, P=[]; f3.forEach((q,i)=>{ const r=f3[i+1]; for(let k=0;k<(r?6:1);k++){ const a=r?lerp(q[0],r[0],k/6):q[0], y=r?lerp(q[1],r[1],k/6):q[1], za=lerp(c[0],a,.965), ya=lerp(c[1],y,.955); P.push(new V3(sg*Math.min(.86-(ya-1.15)*.36,Math.abs(X(za,ya))-.012),ya,za)); } }); const e=add(m,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P,false,'catmullrom',.1),70,.020,7),mat('rubber')); e.name='Frame'; }
/* a rubber edge round the door below the window and round its opening: no raw cuts to be seen */
      { const X=sg>0?lx:rx, on=(a,y,k)=>new V3(sg*(Math.abs(X(a,y))-k),y,a), c=[O.reduce((q,r)=>q+r[0],0)/O.length,O.reduce((q,r)=>q+r[1],0)/O.length], ring=[]; O.forEach((q,i)=>{ const r=O[(i+1)%O.length], n=Math.max(1,Math.round(Math.hypot(r[0]-q[0],r[1]-q[1])/.05)); for(let e=0;e<n;e++) ring.push([lerp(q[0],r[0],e/n),lerp(q[1],r[1],e/n)]); });
        const fix=(k)=>ring.map(([a,y])=>{ a=lerp(c[0],a,k); y=lerp(c[1],y,k); if(arch){ const e=arch(a,y), w=k<1?.018:-.004; if(e<w){ const q=Math.atan2(y-.393,a+1.356); a=-1.356+Math.cos(q)*(.605+w); y=.393+Math.sin(q)*(.605+w); } } return [a,y]; }), tube=(P,k,r,to,nm)=>{ const p=P.map(q=>on(q[0],q[1],k)), t=add(to,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p,true,'catmullrom',.2),200,r,6,true),mat('rubber')); t.name=nm; };
        tube(fix(.975),.030,.021,m,'Edge'); tube(fix(1.004),.050,.017,R,'Seal'); }
      into(d,m); R.add(d); }
  /* shut, the car is its own file again, not a hair different, and none of this is drawn (`shut`) */
  md.fpSwap={shut:false,geo:[...was].filter(([o,g])=>o.geometry!==g).map(([o,g])=>[o,g,o.geometry]),add:R.children.filter(o=>!kids.has(o)),hinges:['Gate','Door_fl','Door_fr','Door_rl','Door_rr'].map(n=>R.getObjectByName(n)).filter(Boolean)}; md.fpBtn.visible=false;
  md.fpOpen=true; R.traverse(o=>{ if(o.isMesh) o.frustumCulled=false; }); FORDPARTS.ms=performance.now()-t0; return true; }
function shut(md){ const W=md.fpSwap; if(!W) return false; const s=W.hinges.every(h=>Math.abs(h.rotation.x)+Math.abs(h.rotation.y)<1e-4); if(s===W.shut) return false; W.shut=s; for(const [o,a,b] of W.geo) o.geometry=s?a:b; for(const o of W.add) o.visible=!s; md.fpBtn.visible=s; return true; }
/* what the file has inside its shell where the new cabin goes (the ST: a black box up to the windows) */
function clear(L,[x0,x1,y0,y1,z0,z1],scrap,all){ for(const {o,A} of L){ if(/glass|privacy|lamp|tail|reflect/i.test(o.material.name||'')||!all&&/paint|glass|privacy|lamp|tail|reflect/i.test(o.material.name||'')) continue; const I=o.geometry.index, n=I?I.count:A.length/3, keep=[]; for(let t=0;t<n;t+=3){ const i=I?I.getX(t):t, j=I?I.getX(t+1):t+1, k=I?I.getX(t+2):t+2, x=(A[i*3]+A[j*3]+A[k*3])/3, y=(A[i*3+1]+A[j*3+1]+A[k*3+1])/3, z=(A[i*3+2]+A[j*3+2]+A[k*3+2])/3; if(x>x0&&x<x1&&y>y0&&y<y1&&z>z0&&z<z1||scrap&&scrap(x,y,z)) continue; keep.push(i,j,k); }
    if(keep.length<n){ const B=o.geometry.clone(); B.setIndex(A.length/3>65535?new THREE.BufferAttribute(new Uint32Array(keep),1):new THREE.BufferAttribute(new Uint16Array(keep),1)); o.geometry=B; } } }
/* the two gas struts holding the lid up */
function struts0(gate,body,S,zs,mat){ const out=[], G=S.gate, y=S.belt-.10, x=G[G.length-3][0]+.005; for(const s of [-1,1]){ const a=new V3(s*(G[1][0]-.060),y,zs(s*(G[1][0]-.05),y)+.10), b=new V3(s*(x-.055),S.belt+.16,zs(s*(x-.07),S.belt+.16)+.065).sub(gate.position), m=new THREE.Group(); add(m,new THREE.CylinderGeometry(.0095,.0095,1,10),mat('rubber')).position.y=.25; m.children[0].scale.y=.5; add(m,new THREE.CylinderGeometry(.0045,.0045,1,8),mat('chrome')).position.y=.75; m.children[1].scale.y=.5; body.add(m); out.push({a,b,m}); } return {gate,out}; }
const UP=new V3(0,1,0), Pq=new V3(); function struts(md){ const s=md.fpStrut; if(!s) return; for(const {a,b,m} of s.out){ Pq.copy(b).applyEuler(s.gate.rotation).add(s.gate.position).sub(a); m.position.copy(a); m.scale.set(1,Pq.length(),1); m.quaternion.setFromUnitVectors(UP,Pq.normalize()); m.visible=s.gate.rotation.x>.02; } }

/* ---------- the ST's lamps at night (first photo) ---------- */
function lamps(md){ const R=rootOf(md), L=CARCUT.solids(R), N=md.fpNight={on:null,m:[]}; const glow=(o,c,k)=>{ const m=o.material.clone(); m.name='Night_'+(o.material.name||''); m.emissive=new THREE.Color(c); m.emissiveIntensity=0; m.transparent=true;   /* drawn after the clear cover, which would grey it */ if(md.mats){ md.mats.add?md.mats.add(m):md.mats.push(m); } N.m.push([m,k]); return m; };
  /* the bar along the top of the lamp and the amber corner are pieces of bigger parts of the file: they get a finish of their own */
  const pick=(re,test,c,k)=>{ for(const {o,A} of L){ if(!re.test(o.material.name||'')) continue; const I=o.geometry.index; if(!I) continue; const keep=[], mine=[]; for(let t=0;t<I.count;t+=3){ const i=I.getX(t), j=I.getX(t+1), q=I.getX(t+2), x=Math.abs(A[i*3]+A[j*3]+A[q*3])/3, y=(A[i*3+1]+A[j*3+1]+A[q*3+1])/3, z=(A[i*3+2]+A[j*3+2]+A[q*3+2])/3; (test(x,y,z)?mine:keep).push(i,j,q); } if(!mine.length) continue;
      const g=o.geometry.clone(), T=A.length/3>65535?Uint32Array:Uint16Array; g.setIndex(new THREE.BufferAttribute(new T(mine),1)); const n=new THREE.Mesh(g,glow(o,c,k)); n.name='Night'; n.renderOrder=4; n.userData.added=true; o.parent.add(n); n.position.copy(o.position); n.quaternion.copy(o.quaternion); n.scale.copy(o.scale); const b=o.geometry.clone(); b.setIndex(new THREE.BufferAttribute(new T(keep),1)); o.geometry=b; } };
  pick(/^wire_(187|127|115)/,(x,y,z)=>z>1.85&&x>.44&&y>1.028&&y<1.115,0xf4f8ff,2.4); pick(/^wire_188/,()=>true,0xff5a00,.85); pick(/^LampCover/,(x,y,z)=>z>1.9&&y<.80,0xeef3ff,.95); { const b=N.m[N.m.length-1]; b[2]=b[0].opacity; }   /* the bar low in the bumper: its cover lights up */
  /* the lenses: the outer one next to the amber corner is the bright one, with a flare; the inner one glows (first photo) */
  const c=document.createElement('canvas'); c.width=c.height=128; const q=c.getContext('2d'), gr=q.createRadialGradient(64,64,0,64,64,64); gr.addColorStop(0,'#ffffff'); gr.addColorStop(.26,'#ffffff'); gr.addColorStop(.36,'rgba(226,236,255,.55)'); gr.addColorStop(.62,'rgba(190,212,255,.16)'); gr.addColorStop(1,'rgba(170,200,255,0)'); q.fillStyle=gr; q.fillRect(0,0,128,128); const t=new THREE.CanvasTexture(c);
  for(const s of [-1,1]) for(const [x,y,z,w,h,k] of [[.735,.990,2.250,.30,.17,1],[.594,.977,2.352,.19,.11,.55]]){ const m=new THREE.MeshBasicMaterial({map:t,transparent:true,opacity:0,toneMapped:false,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide}), o=new THREE.Mesh(new THREE.PlaneGeometry(w,h),m); o.userData.added=true; o.name='Night'; o.position.set(s*x,y,z); o.rotation.y=s*.42; o.renderOrder=6; R.add(o); N.m.push([m,k]); } }
function night(md,on){ if(!md.fpNight) return; const N=md.fpNight; if(N.on===on) return; N.on=on; for(const [m,k,o] of N.m) if(o!=null){ m.opacity=on?.92:o; m.emissiveIntensity=on?k:0; } else if(m.isMeshBasicMaterial){ m.opacity=on?k:0; m.visible=on; } else m.emissiveIntensity=on?k:0; dirty=true; }
/* the Explorer XLT's lid is a piece of its own file, with a plain strip by the edge: the panel takes its place, up in the trim */
function xltPanel(md){ md.fpXlt=true; const G=md.g.getObjectByName('Gate'), R=rootOf(md); if(!G) return; md.g.updateMatrixWorld(true); const skin=[]; G.traverse(o=>{ if(o.isMesh&&/^Gate/.test(o.name)) skin.push(o); });
  for(const n of ['BtnStrip','Btn_close','Btn_lock']){ const o=G.getObjectByName(n); if(o){ o.visible=false; o.name='Old_'+n; } }
  const t=new THREE.Group(); t.position.copy(G.position).negate(); G.add(t); tray(t,-.375,.975,skin,R,carMat(md)); dirty=true; }
/* the ST's wheels like the photo jjcodesnow sent (2026-12-29: "make the Ford Explorer ST the same exact look as this"): silver rims, dark brake calipers, and no maker's oval on the hub */
function wheels(md){ const R=md.g; let n=0; R.traverse(m=>{ if(m.isMesh&&m.material&&m.material.name==='Paint'&&!m.material.userData.gray){ m.material.userData.gray=1; m.material.color.setRGB(.046,.048,.054); n++; } });   /* the paint: the photo's neutral black-grey, not blue */
  R.traverse(m=>{ if(m.isMesh&&m.material&&m.material.name==='Taillight'&&!m.material.userData.pale){ m.material.userData.pale=1; m.material.color.setRGB(.62,.58,.58); n++; } });   /* the clear inner part of the tail lamp, pale over the red */
  R.traverse(m=>{ if(m.isMesh&&m.material&&m.material.name==='LampCover'&&!m.material.userData.clear){ m.material=m.material.clone(); m.material.userData.clear=1; m.material.transparent=true; m.material.opacity=.32; m.material.depthWrite=false; m.material.color.setRGB(.7,.74,.8); n++; } });   /* the headlamp's cover is clear glass over the silver lamp */ R.traverse(o=>{ if(!/^Wheel_/.test(o.name)) return; o.traverse(m=>{ if(!m.isMesh||!m.material||m.userData.silver) return; m.userData.silver=1;
  const set=(c,met,rou)=>{ const x=m.material.clone(); x.color.set(c); x.map=null; if('metalness' in x){ x.metalness=met; x.roughness=rou; } m.material=x; n++; }, k=m.material.name||'';
  if(k==='Logos_wire_155000000') set(0xc4c7cc,.3,.38);      /* the rim */
  else if(k==='wire_155000000') set(0x2b2c2f,.2,.6);       /* the brake caliper, red on the ST */
  else if(k==='Logos_wire_080080080'||k==='Logos_wire_115115115') set(0xb4b7bc,.3,.4);   /* the hub cap: plain, no oval */ }); }); if(n) dirty=true; }
/* the tail lamps' red lenses: in the file the lamp housings are part of the tinted-glass mesh (body_9), so the triangles low on the back corners (below the window, behind the rear wheel) get a red lens of their own, like the photo's wrap-round lamp */
function tailLens(md){ const g=md.g; g.updateMatrixWorld(true); const inv=new THREE.Matrix4().copy(g.matrixWorld).invert(), v=new THREE.Vector3(); let done=0;
  /* the lamp's top outer corner is flatter, a straight slant, as in his photo (jjcodesnow 2026-12-29): the lamp and its outline pieces are held inside one slanted line */
  g.traverse(m=>{ if(!m.isMesh||!m.geometry||m.userData.flat||!/^(body_9|edge_body_9|body_3|body_4|body_5)$/.test(m.name)) return; m.userData.flat=1; const P=m.geometry.attributes.position, M=new THREE.Matrix4().multiplyMatrices(inv,m.matrixWorld), Mi=new THREE.Matrix4().copy(M).invert(), out=new Float32Array(P.count*3); let hit=0;
    for(let i=0;i<P.count;i++){ v.fromBufferAttribute(P,i).applyMatrix4(M); const sx=v.x<0?-1:1, ax=Math.abs(v.x); if(ax>.76&&ax<.9&&v.y>1.16&&v.y<1.34&&v.z<-1.95){ const lim=.868-(v.y-1.16)*.715; if(ax>lim){ v.x=sx*lim; hit++; } } v.applyMatrix4(Mi); out[3*i]=v.x; out[3*i+1]=v.y; out[3*i+2]=v.z; }
    if(hit) m.geometry.setAttribute('position',new THREE.BufferAttribute(out,3)); });
  g.traverse(m=>{ if(m.name!=='body_9'||!m.isMesh||!m.geometry||m.userData.lens||Array.isArray(m.material)||!m.material||m.material.name!=='Privacy') return; m.userData.lens=1;
    const geo=m.geometry, P=geo.attributes.position, I=geo.index; if(!I) return; const M=new THREE.Matrix4().multiplyMatrices(inv,m.matrixWorld), a=[], b=[], c2=[];   /* a = glass, b = the red round the side, c2 = the red on the back (the one that brightens when braking: jjcodesnow 2026-12-29, "don't make the part in the side go red") */
    for(let i=0;i<I.count;i+=3){ let x=0,y=0,z=0; for(let k=0;k<3;k++){ v.fromBufferAttribute(P,I.getX(i+k)).applyMatrix4(M); x+=v.x; y+=v.y; z+=v.z; } x/=3; y/=3; z/=3;
      ((Math.abs(x)>.70&&z<-1.95&&y<1.29&&y>.7)?(z<-2.2?c2:b):a).push(I.getX(i),I.getX(i+1),I.getX(i+2)); }
    if(!b.length&&!c2.length) return; const lens=m.material.clone(); lens.name='TailLens'; lens.color.setRGB(.41,.065,.05); if(lens.emissive) lens.emissive.setRGB(0,0,0);   /* the photo's bright lamp red */ lens.transparent=false; lens.opacity=1; if('metalness' in lens){ lens.metalness=0; lens.roughness=.25; }
    const Ctor=P.count>65535?Uint32Array:Uint16Array; geo.setIndex(new THREE.BufferAttribute(new Ctor(a.concat(b,c2)),1)); geo.clearGroups(); geo.addGroup(0,a.length,0); geo.addGroup(a.length,b.length,1); geo.addGroup(a.length+b.length,c2.length,2); const back=lens.clone(); back.name='TailLensBack'; lens.name='TailSide'; lens.color.setRGB(.41,.065,.05);   /* the part round the side: a lighter red, lit by the brakes like the back (jjcodesnow 2026-12-29) */ /* brake glow fades smoothly from the back (full) round to the side (none), so no ragged edge shows where the two parts meet: a value for each vertex from its z, read by the lens materials */
    const zf=new Float32Array(P.count); for(let i=0;i<P.count;i++){ v.fromBufferAttribute(P,i).applyMatrix4(M); zf[i]=Math.min(1,Math.max(0,(-2.2-v.z)/.08)); } geo.setAttribute('zf',new THREE.BufferAttribute(zf,1));
    /* where a point sits across the lamp's lit band, 0 at the window side to 1 at the outer edge (the side bar by its x, the top bar by its y): the brake glow is yellow in the middle, orange, then a red edge, as in his photo */
    const gp=new Float32Array(P.count*3); for(let i=0;i<P.count;i++){ v.fromBufferAttribute(P,i).applyMatrix4(M); gp[3*i]=v.x; gp[3*i+1]=v.y; gp[3*i+2]=v.z; } geo.setAttribute('gp',new THREE.BufferAttribute(gp,3));   /* the point's place on the car: the band is worked out for every pixel from it, so its edges are clean straight lines */
    /* a clear glossy coat over the red lens, like in his photo: the lens materials become physical ones with a clearcoat (the reverse and signal chambers are not touched) */
    const glossy=mt=>{ const q=new THREE.MeshPhysicalMaterial({color:mt.color.clone(),emissive:mt.emissive?mt.emissive.clone():new THREE.Color(0),roughness:.55,metalness:0,clearcoat:.2,clearcoatRoughness:.4}); q.name=mt.name; return q; }, lensP=glossy(lens), backP=glossy(back);
    for(const mt of [lensP,backP]){ mt.polygonOffset=true; mt.polygonOffsetFactor=-6; mt.polygonOffsetUnits=-6; mt.onBeforeCompile=sh=>{ sh.vertexShader=sh.vertexShader.replace('#include <common>','attribute float zf;\nattribute vec3 gp;\nvarying float vzf;\nvarying vec3 vgp;\n#include <common>').replace('#include <begin_vertex>','vzf=zf; vgp=gp;\n#include <begin_vertex>'); sh.fragmentShader=sh.fragmentShader.replace('#include <common>','varying float vzf;\nvarying vec3 vgp;\n#include <common>').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n if(totalEmissiveRadiance.r>.5){ float vbt=clamp(max((abs(vgp.x)-.774)/.094,(vgp.y-1.151)/.094),0.,2.); vec3 c=mix(vec3(.75,.14,.09),vec3(.88,.34,.07),smoothstep(.0,.02,vbt)); c=mix(c,vec3(.97,.63,.1),smoothstep(.02,.07,vbt)); c=mix(c,vec3(.88,.34,.07),smoothstep(.36,.46,vbt)); c=mix(c,vec3(.75,.14,.09),smoothstep(.46,.54,vbt)); totalEmissiveRadiance=c*(1.-smoothstep(.52,.62,vbt)); }\n totalEmissiveRadiance*=vzf;'); }; mt.onBeforeCompile=(f=>sh=>{ f(sh); sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n if(vgp.z!=0.&&vgp.z>-2.2) discard; if(vgp.z!=0.){ diffuseColor.rgb=mix(vec3(.22,.035,.06),vec3(.22,.035,.06),clamp((-2.2-vgp.z)/.03,0.,1.)); }'); })(mt.onBeforeCompile); mt.customProgramCacheKey=()=>'tailcut10'; }   /* the dark side and the red back are told apart per pixel by their place, so the line between them is clean, not cut along triangles */
    m.material=[m.material,lensP,backP]; md.fpFx=Object.assign(md.fpFx||{},{lens:backP,side:lensP}); done++; });
  /* the lamp's own edge pieces (dark strips round the top corner showed up as holes): the same red as the lens, lit with it */
  if(done) g.traverse(m=>{ if(m.name!=='edge_body_9'||!m.isMesh||!m.geometry||Array.isArray(m.material)||m.userData.lens) return; m.userData.lens=1; const n=m.geometry.attributes.position.count, one=new Float32Array(n).fill(1); m.geometry.setAttribute('zf',new THREE.BufferAttribute(one,1)); m.geometry.setAttribute('gp',new THREE.BufferAttribute(new Float32Array(n*3),3)); m.material=md.fpFx.lens;
    const I=m.geometry.index, P=m.geometry.attributes.position, M=new THREE.Matrix4().multiplyMatrices(inv,m.matrixWorld), keep=[]; if(I){ for(let i=0;i<I.count;i+=3){ let y=0; for(let k=0;k<3;k++){ v.fromBufferAttribute(P,I.getX(i+k)).applyMatrix4(M); y+=v.y; } if(y/3<1.29) keep.push(I.getX(i),I.getX(i+1),I.getX(i+2)); } const Ctor=n>65535?Uint32Array:Uint16Array; m.geometry.setIndex(new THREE.BufferAttribute(new Ctor(keep),1)); } });
  if(done) dirty=true; }
/* the clear inner part of the tail lamp, with the lamp's inside to be seen in it (his photo: "see the inside of the white"): silver reflector rings round a white bulb, a ribbed lens, a thin red edge */
/* the brake light's lit C, from his photo (a yellow core, orange, red edge round the clear part of the lamp): a clean ribbon laid just outside the lamp's back, following its curve, one for each lamp; shown only while braking. Photo pixels (clear part x 365-545, y 235-545) are mapped onto the lamp (x .774 to .668, y 1.151 to .944) */
function brakeC(md){ const g=md.g; if(md.fpFx&&md.fpFx.c) return; g.updateMatrixWorld(true); const inv=new THREE.Matrix4().copy(g.matrixWorld).invert(), v=new THREE.Vector3(), bins={}; let any=0;
  g.traverse(m=>{ if(m.name!=='body_9'||!m.isMesh||!Array.isArray(m.material)) return; const P=m.geometry.attributes.position, I=m.geometry.index, M=new THREE.Matrix4().multiplyMatrices(inv,m.matrixWorld);
    for(const G of m.geometry.groups){ const nm=(m.material[G.materialIndex]||{}).name; if(nm!=='TailLensBack'&&nm!=='TailSide') continue;
      for(let i=G.start;i<G.start+G.count;i++){ v.fromBufferAttribute(P,I.getX(i)).applyMatrix4(M); if(v.x<.66||v.y<.95||v.y>1.22) continue; const k=Math.round(v.x*100); bins[k]=Math.min(bins[k]===undefined?9:bins[k],v.z); any=1; } } });
  if(!any) return;
  const zAt=x=>{ const k=Math.round(x*100); let a=bins[k]; for(let d=1;a===undefined&&d<8;d++) a=bins[k-d]!==undefined?bins[k-d]:bins[k+d]; return (a===undefined?-2.34:a)-.004; };
  const X0=.66, W=.235, Y0=.93, H=.30, cv=document.createElement('canvas'); cv.width=cv.height=512; const cx=cv.getContext('2d'); cx.lineCap='round'; cx.lineJoin='miter'; cx.miterLimit=4;   /* square corner, then a small flat cut on the top outer corner, as in his photo */
  cx.setTransform(-1.75,1.14*.045,0,1.140,900,-133.1-1.14*.045*365);   /* a small shear: his photo is taken at an angle, so its top bar rises to the right; this levels it on the car */
  /* the lit C, traced from his photo: the outlines of its red edge, orange and yellow (photo pixels; the clear part sits at x 365-545, y 235-545), cut off where the lamp ends */
  const SP=[498.4, 177.2, 31.0, 493.5, 176.7, 31.0, 487.1, 176.4, 31.0, 479.8, 176.2, 31.0, 471.9, 176.4, 31.0, 464.0, 176.9, 31.0, 456.0, 177.6, 31.0, 448.0, 178.4, 31.0, 440.0, 179.2, 31.0, 432.0, 180.0, 31.0, 424.0, 180.8, 31.0, 416.0, 181.6, 31.0, 408.0, 182.5, 31.0, 400.0, 183.4, 31.0, 392.0, 184.3, 31.0, 384.0, 185.1, 31.0, 376.0, 186.0, 31.0, 368.0, 186.8, 31.0, 360.0, 187.6, 31.0, 352.0, 188.5, 31.0, 344.0, 189.4, 31.0, 336.0, 190.5, 31.0, 328.0, 191.7, 31.0, 320.1, 193.3, 31.1, 312.4, 195.8, 31.3, 305.0, 199.4, 32.0, 298.2, 204.5, 33.5, 292.1, 211.0, 36.3, 286.7, 218.3, 40.4, 282.1, 226.1, 45.3, 278.4, 234.0, 50.1, 275.4, 242.0, 53.8, 273.0, 250.0, 56.1, 271.0, 258.0, 57.3, 269.3, 266.0, 57.8, 267.8, 274.0, 57.9, 266.5, 282.0, 58.0, 265.6, 290.0, 58.0, 265.1, 298.0, 58.0, 265.2, 306.0, 58.0, 265.7, 314.0, 58.0, 266.4, 322.0, 58.0, 267.1, 330.0, 58.0, 267.9, 338.0, 58.0, 268.7, 346.0, 58.0, 269.5, 354.0, 58.0, 270.2, 362.0, 58.0, 270.9, 370.0, 58.0, 271.6, 378.0, 58.0, 272.2, 386.0, 58.0, 272.7, 394.0, 58.0, 273.4, 402.0, 58.0, 274.3, 410.0, 57.9, 275.7, 417.9, 57.7, 278.0, 425.8, 57.3, 281.1, 433.7, 56.8, 284.8, 441.4, 55.9, 288.9, 449.2, 54.9, 293.0, 457.1, 53.6, 297.1, 465.0, 52.0, 301.4, 472.9, 49.9, 306.0, 480.6, 47.4, 311.4, 488.1, 44.4, 317.6, 495.0, 41.1, 324.6, 501.3, 37.6, 332.2, 506.6, 34.1, 340.0, 510.7, 30.5, 348.0, 513.8, 26.9, 355.9, 516.0, 23.4, 363.5, 517.5, 19.9, 370.5, 518.5, 16.7, 376.2, 519.2, 13.9, 378.4, 519.5, 11.8];   /* x, y, half-width of its orange and yellow, every 5th point of the centre line found in the photo */
  /* the lit C, traced from his photo: its yellow core and the orange round it, as outlines found in the photo (photo pixels) and drawn as plain shapes; the red edge is the orange outline stroked wide */
  const TY=[479, 154, 467, 152, 412, 154, 275, 170, 257, 178, 244, 192, 222, 234, 219, 246, 219, 260, 238, 461, 246, 488, 254, 496, 271, 505, 310, 507, 324, 498, 339, 496, 328, 484, 320, 467, 319, 434, 312, 381, 307, 277, 308, 249, 312, 237, 324, 224, 341, 217, 455, 205, 481, 198, 487, 191, 487, 173], TO=[523, 151, 508, 146, 491, 145, 412, 150, 270, 166, 257, 172, 253, 169, 254, 163, 248, 162, 234, 175, 224, 177, 217, 184, 193, 226, 193, 229, 199, 233, 200, 239, 192, 253, 191, 275, 199, 336, 198, 356, 202, 364, 202, 375, 207, 385, 206, 393, 210, 403, 216, 453, 215, 469, 218, 477, 234, 491, 241, 490, 251, 501, 271, 514, 306, 529, 341, 533, 365, 532, 385, 529, 394, 523, 391, 517, 367, 501, 367, 495, 349, 481, 339, 462, 337, 429, 333, 416, 329, 324, 325, 304, 325, 244, 332, 234, 329, 226, 338, 220, 349, 221, 392, 217, 523, 200, 530, 192, 532, 175, 531, 161];
  const path=A=>{ cx.beginPath(); for(let i=0;i<A.length;i+=2) i?cx.lineTo(A[i],A[i+1]):cx.moveTo(A[i],A[i+1]); cx.closePath(); };
  cx.save(); cx.beginPath(); cx.rect(190,0,400,700); cx.clip(); cx.lineJoin='round';   /* nothing past the lamp's back edge: no glow on the fat side part */ cx.filter='blur(1.8px)';
  path(TY); cx.lineWidth=26; cx.strokeStyle='#9a2a1d'; cx.stroke();
  path(TY); cx.lineWidth=21; cx.strokeStyle='#c53a27'; cx.stroke();
  path(TY); cx.lineWidth=14; cx.strokeStyle='#e07a30'; cx.stroke();
  /* the bottom corner: the glow runs on past the yellow's end as a thinning orange and red line, along the clear part's slanted lower edge, as in his photo */
  cx.save(); cx.beginPath(); cx.rect(290,455,300,200); cx.clip();
  const bg=cx.createLinearGradient(330,0,497,0); bg.addColorStop(0,'#ecd548'); bg.addColorStop(.35,'#eab03e'); bg.addColorStop(.6,'#e27a30'); bg.addColorStop(.85,'#7a1c1c'); bg.addColorStop(1,'#3a0710');
  cx.fillStyle=bg; cx.beginPath(); cx.moveTo(262,484); cx.lineTo(320,482); cx.quadraticCurveTo(410,494,450,522); cx.quadraticCurveTo(478,538,496,550); cx.quadraticCurveTo(450,548,400,542); cx.bezierCurveTo(350,538,300,532,262,520); cx.closePath(); cx.fill();   /* the lit bar carries on at full thickness along the bottom to the corner: one smooth shape, yellow going orange then red */
  cx.restore();
  cx.filter='blur(2px)';
  const gy=cx.createLinearGradient(230,0,520,0); gy.addColorStop(0,'#eddc4a'); gy.addColorStop(.55,'#ecd548'); gy.addColorStop(1,'#e8b53f');
  path(TY); cx.fillStyle=gy; cx.fill(); cx.lineWidth=3; cx.strokeStyle=gy; cx.stroke();
  cx.restore(); cx.filter='none';
  cx.setTransform(1,0,0,1,0,0);
  const tex=new THREE.CanvasTexture(cv), N=28, pos=[], uvs=[], idx=[];
  for(let i=0;i<=N;i++){ const x=X0+W*i/N, z=zAt(x); for(let j=0;j<=1;j++){ pos.push(x,Y0+H*j,z); uvs.push(i/N,j); } if(i<N){ const a=i*2; idx.push(a,a+2,a+1,a+1,a+2,a+3); } }
  const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); geo.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2)); geo.setIndex(idx);
  const mat=new THREE.MeshBasicMaterial({map:tex,transparent:true,side:THREE.DoubleSide,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-14,polygonOffsetUnits:-14,fog:false}), c=new THREE.Group();
  /* nothing is drawn past the lens's slanted top corner, so no light sticks out of the lamp (per pixel, so the cut is a clean line) */
  mat.onBeforeCompile=sh=>{ sh.vertexShader=sh.vertexShader.replace('#include <common>','varying vec3 vlp;\n#include <common>').replace('#include <begin_vertex>','vlp=position;\n#include <begin_vertex>'); sh.fragmentShader=sh.fragmentShader.replace('#include <common>','varying vec3 vlp;\n#include <common>').replace('#include <map_fragment>','if(vlp.x>.842||(vlp.x<.70&&vlp.y>1.12)) discard;\n#include <map_fragment>\n diffuseColor.rgb=mix(vec3(.22,.035,.06),diffuseColor.rgb,smoothstep(.06,.22,diffuseColor.g)); vec2 cq=vec2(.782,1.17); if(vlp.x>.782&&vlp.y>1.17&&length(vlp.xy-cq)>.06) discard; /* the outer top corner is round, like his photo */'); }; mat.customProgramCacheKey=()=>'brakec10';
  for(const sx of [1,-1]){ const o=new THREE.Mesh(geo,mat); o.scale.x=sx; o.renderOrder=3; c.add(o); }
  c.visible=false; g.add(c); md.fpFx=Object.assign(md.fpFx||{},{c}); dirty=true; }
function tailInner(md){ const g=md.g; g.updateMatrixWorld(true); const inv=new THREE.Matrix4().copy(g.matrixWorld).invert(), v=new THREE.Vector3(); let tex=null;
  g.traverse(m=>{ if(!m.isMesh||!m.geometry||m.userData.inner||Array.isArray(m.material)||!m.material||m.material.name!=='Taillight') return; m.userData.inner=1;
    if(!tex){ const c=document.createElement('canvas'); c.width=c.height=256; const x=c.getContext('2d');
      /* the inside of the clear part, drawn after his photo of the lit lamp: a thin grey frame, a dark upper chamber with its socket, a grey bar across, a lower chamber with a bulb and bright glints, the bottom corner cut slanted. The picture is mirrored (u runs outward), and drawn in the coordinates of a 2x enlargement of the photo, where the clear part is x 120-495, y 50-650 */
      x.setTransform(-256/375,0,0,256/600,256*495/375,-256*50/600);
      const R=(x0,y0,x1,y1,col)=>{ x.fillStyle=col; x.fillRect(x0,y0,x1-x0,y1-y0); };
      R(100,30,520,680,'#2a2123');
      const uc=x.createLinearGradient(0,60,0,290); uc.addColorStop(0,'#2e2224'); uc.addColorStop(1,'#43302f'); x.fillStyle=uc; x.fillRect(135,60,345,230);
      R(150,70,215,280,'#52322f'); R(420,70,478,280,'#3a2d2f');
      x.fillStyle='#2b2223'; x.beginPath(); x.roundRect?x.roundRect(240,108,170,135,22):x.rect(240,108,170,135); x.fill();
      x.fillStyle='#6a5456'; x.beginPath(); x.roundRect?x.roundRect(256,124,138,102,16):x.rect(256,124,138,102); x.fill();
      R(130,283,492,306,'#8b8e92'); R(130,283,492,288,'#b9bcc0'); R(130,300,492,306,'#4b4d51');
      const lc=x.createLinearGradient(0,306,0,650); lc.addColorStop(0,'#5b5e62'); lc.addColorStop(.5,'#4a4c50'); lc.addColorStop(1,'#34363a'); x.fillStyle=lc; x.fillRect(135,306,345,344);
      x.filter='blur(5px)'; R(160,330,245,430,'#222326'); R(330,330,470,420,'#303236'); x.filter='none';
      x.filter='blur(6px)'; x.fillStyle='rgba(175,180,185,.6)'; x.beginPath(); x.moveTo(190,450); x.lineTo(330,430); x.lineTo(360,600); x.lineTo(240,620); x.closePath(); x.fill();
      x.fillStyle='rgba(200,204,208,.5)'; x.beginPath(); x.moveTo(380,470); x.lineTo(470,440); x.lineTo(470,600); x.lineTo(400,610); x.closePath(); x.fill(); x.filter='none';
      const bg=x.createRadialGradient(272,415,2,272,415,22); bg.addColorStop(0,'#f3eec0'); bg.addColorStop(1,'rgba(220,210,150,0)'); x.fillStyle=bg; x.fillRect(240,385,64,64);
      x.globalCompositeOperation='destination-out'; x.beginPath(); x.moveTo(100,492); x.lineTo(392,656); x.lineTo(100,700); x.closePath(); x.fill(); x.globalCompositeOperation='source-over';   /* the corner is cut slanted, as in his photo */
      x.strokeStyle='#9b9ea2'; x.lineWidth=11; x.lineJoin='round'; x.beginPath(); x.moveTo(127,52); x.lineTo(492,52); x.lineTo(492,640); x.lineTo(392,646); x.lineTo(127,493); x.closePath(); x.stroke();
      x.strokeStyle='#54565a'; x.lineWidth=3; x.stroke();
      tex=new THREE.CanvasTexture(c); }
    const geo=m.geometry, P=geo.attributes.position, uv=new Float32Array(P.count*2), M=new THREE.Matrix4().multiplyMatrices(inv,m.matrixWorld);
    let x0=9,x1=-9,y0=9,y1=-9; for(let i=0;i<P.count;i++){ v.fromBufferAttribute(P,i).applyMatrix4(M); x0=Math.min(x0,Math.abs(v.x)); x1=Math.max(x1,Math.abs(v.x)); y0=Math.min(y0,v.y); y1=Math.max(y1,v.y); }   /* this block's own extent */
    for(let i=0;i<P.count;i++){ v.fromBufferAttribute(P,i).applyMatrix4(M); uv[2*i]=(Math.abs(v.x)-x0)/Math.max(.01,x1-x0);   /* u runs outward: the picture comes out mirrored, right for the left lamp */
       uv[2*i+1]=(v.y-y0)/Math.max(.01,y1-y0); }
    geo.setAttribute('uv',new THREE.BufferAttribute(uv,2));
    /* one material for each side, so a turn signal can light only its own lamp: x > 0 is the car's left. The emissive pictures are the same shape as the lens picture: white lower chamber (reversing), amber upper chamber (turn signal) */
    const mk=()=>{ const mt=m.material.clone(); mt.map=tex; mt.alphaTest=.5; mt.color.setRGB(1,1,1); mt.emissive=new THREE.Color(1,1,1); mt.emissiveIntensity=0; if('metalness' in mt){ mt.metalness=.2; mt.roughness=.3; } return mt; };
    const A=mk(), B=mk(), I=geo.index; let fx=md.fpFx;
    if(I){ const L=[], Rr=[]; for(let i=0;i<I.count;i+=3){ v.fromBufferAttribute(P,I.getX(i)).applyMatrix4(M); (v.x>0?L:Rr).push(I.getX(i),I.getX(i+1),I.getX(i+2)); }
      const Ctor=P.count>65535?Uint32Array:Uint16Array; geo.setIndex(new THREE.BufferAttribute(new Ctor(L.concat(Rr)),1)); geo.clearGroups(); geo.addGroup(0,L.length,0); geo.addGroup(L.length,Rr.length,1); m.material=[A,B]; md.fpFx=fx=Object.assign(fx||{},{L:A,R:B,key:''}); }
    else { m.material=A; md.fpFx=fx=Object.assign(fx||{},{L:A,R:A,key:''}); }
    fx.tex=emTex(); dirty=true; }); }
/* the lit pictures, in the lamp picture's own coordinates (see tailInner): [lower chamber, upper chamber] */
function emTex(){ const mk=(lo,up)=>{ const c=document.createElement('canvas'); c.width=c.height=256; const x=c.getContext('2d'); x.fillStyle='#000'; x.fillRect(0,0,256,256); x.scale(256/390,256/750); x.translate(-20,-15);
    if(lo){ x.fillStyle='#ffffff'; x.fillRect(78,352,272,386); }   /* white: reversing */
    if(up){ x.fillStyle='#ff9d10'; x.fillRect(78,64,272,232); }   /* amber: turn signal */
    return new THREE.CanvasTexture(c); }; return {none:null,lo:mk(1,0),up:mk(0,1),both:mk(1,1)}; }
/* every frame: the lamp's inside follows the car (white in reverse, amber with the turn signal on that side) and the red lens brightens when braking */
function lampFx(md,night){ const fx=md.fpFx; if(!fx) return false; const rev=!!(window.REVLIGHTS&&REVLIGHTS.on), sg=window.SIG||{}, br=typeof S==='object'&&mode==='car'&&(S.gas||0)<-.05&&(S.v||0)>1&&!(window.IGN&&(IGN.state==='off'||IGN.state==='stop')), key=[rev,!!sg.left,!!sg.right,br,night].join();
  if(key===fx.key) return false; fx.key=key; const pick=(up)=>rev&&up?'both':rev?'lo':up?'up':'none';
  for(const [mt,up] of [[fx.L,!!sg.left],[fx.R,!!sg.right]]){ const name=pick(up); mt.emissiveMap=fx.tex[name]; mt.emissiveIntensity=name==='none'?0:1.7; mt.needsUpdate=true; }
  if(fx.lens){ if(br) fx.lens.emissive.setRGB(.03,0,.005); else fx.lens.emissive.setRGB(night?.12:0,0,0); fx.lens.emissiveIntensity=1; }   /* braking: the red lens of the lamp itself lights up, like the reverse and signal chambers */
  if(fx.c) fx.c.visible=br;   /* braking shows the traced lit C over the lamp */
  if(fx.side){ if(br) fx.side.emissive.setRGB(0,0,0); else fx.side.emissive.setRGB(night?.08:0,0,0); fx.side.emissiveIntensity=1; }   /* the side never lights with the brakes: only the back does (jjcodesnow 2026-12-29) */
  return true; }
/* the car you are in: its button and lamps are fitted once the model is there, the lamps follow the headlights */
if(typeof FRAME_HOOKS!=='undefined') FRAME_HOOKS.push(()=>{ if(typeof CARKEY==='string'&&CARKEY==='explorerxlt'&&typeof MODELS!=='undefined'&&MODELS.explorerxlt&&!MODELS.explorerxlt.fpXlt){ try{ xltPanel(MODELS.explorerxlt); }catch(e){ console.warn('ford parts',e); } return true; }
  const md=typeof MODELS!=='undefined'&&typeof CARKEY==='string'&&has(CARKEY)&&MODELS[CARKEY]; if(!md||md.fpBad) return false;
  try{ if(!md.fpBtn){ if(CARKEY==='explorer'){ lamps(md); wheels(md); tailLens(md); tailInner(md); brakeC(md); } button(CARKEY,md); if(!md.fpBtn) md.fpBad=true; dirty=true; return true; } if(md.fpNight){ const nt=!!md.head&&md.head.emissiveIntensity>1; night(md,nt); if(lampFx(md,nt)) dirty=true; } if(shut(md)){ dirty=true; return true; } struts(md); }catch(e){ md.fpBad=true; console.warn('ford parts',e); } return false; });
/* the front door's window for the seat view: a frame round it and the glass, on the left side */
function windowOf(mat){ const g=new THREE.Group(), O=SPEC.explorer.doors.fl.filter(q=>q[1]>=1.18), X=y=>.868-(y-1.15)*.36, P=O.map(q=>[Math.min(.965,q[0]),Math.min(1.640,q[1])]), v=q=>new V3(X(q[1]),q[1],q[0]); P[0]=[.965,1.19]; P[P.length-1]=[-.085,1.19]; P[P.length-2][0]=-.085;
  add(g,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.flatMap((q,i)=>{ const r=P[i+1]; return r?[0,.25,.5,.75].map(t=>v([lerp(q[0],r[0],t),lerp(q[1],r[1],t)])):[v(q)]; }),false,'catmullrom',.15),90,.017,8),mat('rubber'),'Frame');
  const c=[.40,1.36], I=[], Q=[X(c[1]),c[1],c[0]], n=P.length; for(const q of P) Q.push(X(q[1])+.004,q[1],q[0]); for(let i=0;i<n;i++) I.push(0,1+i,1+(i+1)%n); const q=new THREE.BufferGeometry(); q.setAttribute('position',new THREE.Float32BufferAttribute(Q,3)); q.setIndex(I); const o=add(g,q,mat('glass'),'Pane'), p=q.attributes.position, uv=[]; for(let i=0;i<p.count;i++) uv.push((p.getZ(i)+.1)/1.1,(p.getY(i)-1.19)/.46); q.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); o.renderOrder=8; return g; }
window.FORDPARTS={kit:{add,slab,at,tex},wheels,tailLens,tailInner,brakeC,lampFx,rearConsole,windowOf,SPEC,has,doors,button,open,seats,panel,lamps,night,struts,shut,xltPanel,LOOK,ms:0};
})();
