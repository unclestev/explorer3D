/* Trees (owner 2026-12-23: "enhancing the realism of the landscaping … without sacrificing performance", "start with trees, but make sure to
   keep the christmas lights concept on them"). They were stacks of map blocks, each tree built on its own. Now a few shapes per kind (maple, oak,
   birch, spruce and the small front-yard evergreen) are made once: a tapered trunk, limbs and branches, and leaf sprays, twigs or needle boughs
   as see-through cards. The graphics card repeats them, each turned, mirrored, stretched and tinted its own way: one drawing call per shape.
   Near: the whole tree. Further off: fewer, larger cards. Far: a flat picture of the same tree. One dissolves into the next.
   Who asks for trees: game.js (woods and parks), roadside.js (country roads), parktrees.js (streets, yards); each hands over its list, TREES.set(name,list).
   TREES.skeleton(t) = the trunk and limbs of one tree where they really stand: the Christmas lights (js/enh/holiday.js) are wound round those.
   Shadow: the tree's own picture laid on the ground away from the sun, and a soft dark patch at the foot.
   The cars, people and lights are on their own canvas over the map: the nearest trees are drawn there too, invisibly (depth only), to hide what is behind them.
   If the layer can't run, ok stays false and everybody draws the old block trees. */
(()=>{
'use strict';
const {safe,onReady}=YD;
const TAU=Math.PI*2, NV=2, KINDS=['maple','oak','birch','spruce','ever'], CELL={maple:0,oak:1,birch:2,spruce:3,ever:3,twig:4,blob:5,everFar:6};
const T={ok:false,lists:{},dirty:true,from:null,o:null,n:0,tris:0,draws:0,near:[],ms:0,late:0,ter:null,season:''};
const farCell=(kind,v)=>kind==='ever'?CELL.everFar:8+KINDS.indexOf(kind)*NV+v;
const hex=c=>[1,3,5].map(i=>parseInt(c.substr(i,2),16)/255);
const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
function prng(s){ let r=(s*2654435761)>>>0||7; return ()=>{ r=(r+0x6d2b79f5)|0; let t=Math.imul(r^(r>>>15),1|r); t=(t+Math.imul(t^(t>>>7),61|t))^t; return ((t^(t>>>14))>>>0)/4294967296; }; }
const add=(a,b,k)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k], sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]], cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>{ const l=Math.hypot(...a)||1; return [a[0]/l,a[1]/l,a[2]/l]; };
/* along a line of points, t 0..1 */
function along(p,t){ const n=p.length-1, i=Math.min(n-1,Math.floor(t*n)), f=t*n-i; return add(p[i],sub(p[i+1],p[i]),f); }

/* ---------- the shapes, 10 m tall as made (the small evergreen: 1 m tall and 1 m in radius) ----------
   H height, R crown radius, cb where the crown starts, tr trunk radius, fork where the limbs start, N limbs, up how steeply they climb */
const SHAPE={maple:{H:10,R:3.3,cb:2.7,tr:.2,fork:2.5,N:9,up:.62,wob:.12,mid:.42,half:.6},oak:{H:10,R:4.4,cb:2.5,tr:.3,fork:2.3,N:9,up:.36,wob:.3,mid:.36,half:.68},
  birch:{H:10,R:2.2,cb:2.4,tr:.14,fork:2.1,N:10,up:.95,wob:.1,mid:.36,half:.68}};
const prof=(q,u)=>Math.sqrt(Math.max(.04,1-Math.pow((u-q.mid)/q.half,2)));
/* limbs: {p: points, r0, r1: radius at each end, lvl: 0 trunk, 1 limb, 2 branch}; the first is the trunk up to the fork, the second its leader */
const BONES=new Map();
function bones(kind,v){ const id=kind+v; if(BONES.has(id)) return BONES.get(id);
  const q=SHAPE[kind], R=prng(KINDS.indexOf(kind)*17+v*101+3), L=[], j=k=>(R()-.5)*k;
  const top=q.H*.94, lead=[[0,0,q.fork]]; for(let i=1;i<=4;i++) lead.push([j(q.wob*1.6*i*.6),j(q.wob*1.6*i*.6),q.fork+(top-q.fork)*i/4]);
  L.push({p:[[0,0,0],[0,0,q.fork*.5],[0,0,q.fork]],r0:q.tr,r1:q.tr*.74,lvl:0}); L.push({p:lead,r0:q.tr*.72,r1:.025,lvl:1});
  const a0=R()*TAU;
  for(let i=0;i<q.N;i++){ const f=i/(q.N-1), z0=q.fork-.1+f*(q.H*.72-q.fork), a=a0+i*2.39996+j(.5), u=(z0-q.cb)/(q.H-q.cb)+.12*q.up+.08, len=q.R*prof(q,Math.max(.04,Math.min(.95,u)))*(.86+R()*.18);
    const b=along(lead,(z0-q.fork)/(top-q.fork)>0?(z0-q.fork)/(top-q.fork):0), c=Math.cos(a), s=Math.sin(a), rise=len*q.up*(.9+R()*.35), p=[[b[0],b[1],z0]];
    for(let k=1;k<=3;k++){ const t=k/3, w=j(q.wob*len*.5); p.push([b[0]+c*len*t-s*w,b[1]+s*len*t+c*w,Math.min(q.H*.97,z0+rise*Math.pow(t,1.25)+(k<3?j(q.wob*.6):0))]); }
    const r=q.tr*.46*(1-f*.5); L.push({p,r0:r,r1:.022,lvl:1});
    for(let k=0;k<3;k++){ const t=.42+k*.2+j(.06), at=along(p,t), d=norm(sub(p[3],p[0])), side=k%2?1:-1, sp=.75+R()*.3, l=len*(.46-.08*k)+.3;   /* branches off the limb, left and right in turn */
      const dir=norm([d[0]*.75-d[1]*side*sp,d[1]*.75+d[0]*side*sp,d[2]*.6+.25+R()*.35]); L.push({p:[at,add(at,dir,l)],r0:r*.42,r1:.012,lvl:2}); } }
  const B={H:q.H,R:q.R,cb:q.cb,fork:q.fork,limbs:L}; BONES.set(id,B); return B; }

/* the cards of a tree: {c: middle or root, d: direction (a card that grows out from c), s: size, w: width, cell, k: how dark, n: normal} */
function cards(kind,v,season,lod){ const out=[], R=prng(KINDS.indexOf(kind)*31+v*7+lod*1000+(season==='bare'?500:0)), j=k=>(R()-.5)*k;
  if(kind==='spruce'||kind==='ever'){ const H=kind==='ever'?1:10, W=kind==='ever'?1:2.15, z0=kind==='ever'?.05:1, T1=kind==='ever'?(lod?4:9):(lod?6:12), per=kind==='ever'?(lod?5:10):(lod?5:7);
    for(let i=0;i<T1;i++) for(let k=0;k<per;k++){ const f=(i+R()*.5)/T1, a=(k+(i%2)*.5+j(.35))/per*TAU, l=W*(1-f*.9)*(.88+R()*.24)+W*.06, c=Math.cos(a), s=Math.sin(a), z=z0+(H*.97-z0)*f+(kind==='ever'?.12:.75)*(1-f*.6);
        out.push({c:[c*l*.06,s*l*.06,z],d:norm([c,s,-(kind==='ever'?.3:.36)+f*.5]),s:l*1.06,w:l*(lod?1.05:kind==='ever'?.6:.82)+(kind==='ever'?.08:.25),cell:CELL.spruce,k:.72+.32*f,n:norm([c*.8,s*.8,.62])}); }
    out.push({c:[0,0,H*(lod?.8:.86)],d:[0,0,1],s:H*(lod?.2:.14),w:W*.3,cell:CELL.spruce,k:1.05,n:[0,0,1]}); return out; }
  const q=SHAPE[kind], B=bones(kind,v), cz=q.cb+(q.H-q.cb)*.42, out1=(c,s,k)=>out.push({c,s,cell:CELL[kind],k,n:norm([c[0],c[1],(c[2]-cz)*.8+1.1]),roll:R()*TAU,tilt:j(1.1)});
  if(season==='bare'){ const tw=(p,t,s)=>{ const n=p.length-1, i=Math.min(n-1,Math.floor(t*n)), d=norm(add(norm(sub(p[i+1],p[i])),[j(.7),j(.7),.35+j(.4)],1)), c=along(p,t); out.push({c,d,s,w:s*.92,cell:CELL.twig,k:.95+R()*.15,n:norm([c[0],c[1],2])}); };
    const L=B.limbs, S0=q.R*.44; for(let n=1;n<L.length;n++){ if(L[n].lvl===2){ if(!lod){ tw(L[n].p,1,S0*.8); if(n%2) tw(L[n].p,.45,S0*.7); } } else if(lod){ tw(L[n].p,.95,S0*1.25); tw(L[n].p,.6,S0*1.35); tw(L[n].p,.75,S0*1.2); } else { tw(L[n].p,.98,S0*.95); tw(L[n].p,.72,S0*.8); } }
    for(const t of lod?[.6,.85]:[.5,.65,.8,.92]) tw(L[1].p,t,S0*(1.1-t*.3)); return out; }
  const s0=q.R*(kind==='birch'?.78:.68)*(lod?1.45:1), N=lod?26:92;
  for(let i=0;i<N;i++){ const u=(i+.5)/N, a=i*2.39996+j(.5), r=q.R*prof(q,u*.97)*(i%4?.76+R()*.16:.35+R()*.3), c=[Math.cos(a)*r,Math.sin(a)*r,q.cb+.45+(q.H-q.cb-1.2)*u+j(.4)];   /* most of them round the outside, one in four further in */
    out1(c,s0*(.8+R()*.4)*(1-.25*u),(.6+.4*Math.min(1,r/(q.R*.8)))*(.74+.34*u)); }
  return out; }

/* ---------- the pictures: leaf sprays, twigs, a needle bough, then the flat far trees ---------- */
const SZ=256, IN=8;
function canvas(w,h){ const c=document.createElement('canvas'); c.width=w; c.height=h; return c; }
function spray(kind,R){ const c=canvas(SZ,SZ), x=c.getContext('2d'); x.translate(SZ/2,SZ/2); x.strokeStyle='#5c5a54'; x.lineWidth=2;
  for(let i=0;i<9;i++){ const a=i/9*TAU+R(); x.beginPath(); x.moveTo(0,0); x.quadraticCurveTo(Math.cos(a)*40,Math.sin(a)*40+8,Math.cos(a+.2)*88,Math.sin(a+.2)*88); x.stroke(); }
  const n=kind==='birch'?210:kind==='oak'?120:130, big=kind==='birch'?9:14;
  for(let i=0;i<n;i++){ const a=R()*TAU, r=Math.sqrt(R())*(SZ/2-IN-big-4)*(.72+.28*Math.abs(Math.sin(a*2.5+1))), l=150+R()*92*(.45+.55*i/n), g=k=>Math.round(Math.min(255,l*k)), s=big*(.7+R()*.55);
    x.save(); x.translate(Math.cos(a)*r,Math.sin(a)*r); x.rotate(R()*TAU); x.scale(1,.55+R()*.45); x.fillStyle='rgb('+g(1.02)+','+g(1)+','+g(.86)+')'; x.beginPath();
    if(kind==='maple') for(let k=0;k<10;k++){ const b=k/10*TAU, q=k%2?s*.5:s*(k===0?1.12:.95); x[k?'lineTo':'moveTo'](Math.cos(b)*q,Math.sin(b)*q); }
    else if(kind==='oak') for(let k=0;k<=16;k++){ const b=k/16*TAU, q=.82+.18*Math.cos(b*6); x[k?'lineTo':'moveTo'](Math.cos(b)*s*1.15*q,Math.sin(b)*s*.62*q); }
    else { x.moveTo(-s,0); x.quadraticCurveTo(0,-s*.8,s*1.1,0); x.quadraticCurveTo(0,s*.8,-s,0); }
    x.fill(); x.strokeStyle='rgba(60,60,45,.35)'; x.lineWidth=.9; x.beginPath(); x.moveTo(-s*.8,0); x.lineTo(s*.8,0); x.stroke(); x.restore(); }
  return c; }
/* root at the bottom middle, growing up */
function twigs(R){ const c=canvas(SZ,SZ), x=c.getContext('2d'); x.lineCap='round';
  const go=(px,py,a,l,w,d)=>{ let X=px, Y=py; const n=d>2?2:4; for(let i=0;i<n;i++){ const b=a+(R()-.5)*.28, nx=X+Math.sin(b)*l/n, ny=Y-Math.cos(b)*l/n, g=Math.round(190+R()*60); x.strokeStyle='rgb('+g+','+g+','+g+')'; x.lineWidth=Math.max(1.5,w*(1-i/n*.5)); x.beginPath(); x.moveTo(X,Y); x.lineTo(nx,ny); x.stroke(); X=nx; Y=ny; a=b;
      if(d<3&&(d<2||i%2)) for(const s of d?[i%2?1:-1]:[-1,1]) go(X,Y,a+s*(.36+R()*.34),l*(d?.55:.6)*(1-i*.15),w*.55,d+1); } };
  go(SZ/2,SZ-IN,0,SZ*.72,5,0); return c; }
function bough(R){ const c=canvas(SZ,SZ), x=c.getContext('2d'); x.lineCap='round';
  const arm=(px,py,a,l,w)=>{ const ex=px+Math.sin(a)*l, ey=py-Math.cos(a)*l; x.strokeStyle='#6e6a60'; x.lineWidth=w; x.beginPath(); x.moveTo(px,py); x.lineTo(ex,ey); x.stroke();
    const n=Math.round(l/2.1); for(let i=0;i<=n;i++) for(const s of [-1,1]){ const t=i/n, X=px+(ex-px)*t, Y=py+(ey-py)*t, b=a+s*(.75+R()*.35), q=13*(1-t*.35)+R()*4, g=130+R()*110*(.6+.4*t); x.strokeStyle='rgb('+Math.round(g*.96)+','+Math.round(g)+','+Math.round(g*.93)+')'; x.lineWidth=2.1; x.beginPath(); x.moveTo(X,Y); x.lineTo(X+Math.sin(b)*q,Y-Math.cos(b)*q); x.stroke(); } };
  for(let i=0;i<9;i++){ const y=SZ-IN-14-i*24, l=(SZ/2-IN-22)*Math.pow(1-i/10.5,.8)*(i?1:.72); for(const s of [-1,1]) arm(SZ/2,y,s*(1.02-R()*.12),l,3); }
  arm(SZ/2,SZ-IN,0,SZ-IN*2-14,5); return c; }
const dim=(c,k)=>{ const d=canvas(SZ,SZ), x=d.getContext('2d'); x.drawImage(c,0,0); x.globalCompositeOperation='source-atop'; x.fillStyle=k<1?'rgba(0,0,0,'+(1-k)+')':'rgba(255,255,255,'+(k-1)+')'; x.fillRect(0,0,SZ,SZ); return d; };
const BARK={maple:'#65564a',oak:'#574b40',birch:'#d6d1c6',spruce:'#4d3d30',ever:'#4d3d30'}, TWIG={maple:'#54463d',oak:'#4c4138',birch:'#533f39'};
/* one tree from the side, as large as the cell lets it; returns nothing: its size is span() */
const span=kind=>{ const q=SHAPE[kind]; return kind==='ever'?2.2:kind==='spruce'?10.3:Math.max(q.H,q.R*2+1.2)*1.05; };
function portrait(x,X0,Y0,kind,v,season,art){ const s=(SZ-IN*2)/span(kind), P=p=>[X0+SZ/2+p[0]*s,Y0+SZ-IN-p[2]*s], conif=kind==='spruce'||kind==='ever', bare=season==='bare'&&!conif;
  x.save(); x.beginPath(); x.rect(X0+2,Y0+2,SZ-4,SZ-4); x.clip(); x.lineCap='round';
  const wood=bare?BARK[kind]:'#4a4640', L=conif?[{p:[[0,0,0],[0,0,(kind==='ever'?.5:8)]],r0:kind==='ever'?.05:.17,r1:.03,lvl:0}]:bones(kind,v).limbs;
  for(const l of L){ if(l.lvl===2&&!bare) continue; const n=l.p.length-1; for(let i=0;i<n;i++){ const a=P(l.p[i]), b=P(l.p[i+1]); x.strokeStyle=l.lvl===2&&kind==='birch'?TWIG.birch:wood; x.lineWidth=Math.max(1.5,(l.r0+(l.r1-l.r0)*(i+.5)/n)*2*s); x.beginPath(); x.moveTo(...a); x.lineTo(...b); x.stroke(); } }
  const C=cards(kind,v,season,0).sort((a,b)=>b.c[1]-a.c[1]), tw=bare?hex(TWIG[kind]).map(q=>Math.round(q*255)):null;
  for(const c of C){ const [px,py]=P(c.c), w=c.s*s, pic=art(c.cell,Math.round(Math.max(.5,Math.min(1.1,c.k))*10)/10,tw); x.save(); x.translate(px,py);
    if(c.d){ const l=Math.hypot(c.d[0],c.d[2]); x.rotate(Math.atan2(c.d[0],c.d[2])); x.drawImage(pic,-c.w*s/2,-w*Math.max(.35,l),c.w*s,w*Math.max(.35,l)); } else { x.rotate(c.roll); x.drawImage(pic,-w/2,-w/2,w,w); }
    x.restore(); }
  x.restore(); }
function* atlas(season){ const c=canvas(1024,1024), x=c.getContext('2d'), at=i=>[i%4*SZ,(i>>2)*SZ], base=[], shades=new Map();
  base[CELL.maple]=spray('maple',prng(5)); yield; base[CELL.oak]=spray('oak',prng(9)); yield; base[CELL.birch]=spray('birch',prng(13)); yield; base[CELL.spruce]=bough(prng(17)); yield; base[CELL.twig]=twigs(prng(21)); yield;
  for(let i=0;i<5;i++) x.drawImage(base[i],...at(i));
  { const [X,Y]=at(CELL.blob), g=x.createRadialGradient(X+128,Y+128,0,X+128,Y+128,122); g.addColorStop(0,'rgba(0,0,0,1)'); g.addColorStop(.35,'rgba(0,0,0,.62)'); g.addColorStop(1,'rgba(0,0,0,0)'); x.fillStyle=g; x.fillRect(X,Y,SZ,SZ); }
  const art=(cell,k,tw)=>{ const id=cell+'|'+k+'|'+(tw||''); let d=shades.get(id); if(!d){ d=dim(base[cell],k); if(tw){ const y=d.getContext('2d'); y.globalCompositeOperation='multiply'; y.fillStyle='rgb('+tw+')'; y.fillRect(0,0,SZ,SZ); y.globalCompositeOperation='destination-in'; y.drawImage(base[cell],0,0); } shades.set(id,d); } return d; };
  for(const kind of KINDS) for(let v=0;v<(kind==='ever'?1:NV);v++){ portrait(x,...at(farCell(kind,v)),kind,v,season,art); yield; }
  return c; }

/* ---------- the shapes as triangles: aP place, aN normal, aT picture, aK (dark, what, sway) ----------
   what: 0 wood, 1 card, 2 the far picture (faces you), 3 the far crown seen from above, 4 the shadow, 5 the patch at the foot */
const N=11;
const uv=(cell,u,v)=>[(cell%4+(IN*.5+u*(SZ-IN))/SZ)/4,((cell>>2)+(IN*.5+v*(SZ-IN))/SZ)/4];
function Mesh(){ const V=[], I=[]; return {V,I,wood:0,
  v(p,n,t,k,m,s){ V.push(p[0],p[1],p[2],n[0],n[1],n[2],t[0],t[1],k,m,s); return V.length/N-1; },
  quad(P,n,cell,k,m,sw){ const c=[[0,1],[1,1],[1,0],[0,0]], b=P.map((p,i)=>this.v(p,n,m===2||m===3||m===4||m===5?c[i]:uv(cell,...c[i]),k,m,sw[i])); I.push(b[0],b[1],b[2],b[0],b[2],b[3]); },
  tube(p,r0,r1,sides,step){ const n=p.length-1, id=[]; let run=0; for(let i=0;i<=n;i+=step){ const d=norm(sub(p[Math.min(n,i+1)],p[Math.max(0,i-1)])), a=norm(cross(d,Math.abs(d[2])>.9?[1,0,0]:[0,0,1])), b=cross(d,a), r=r0+(r1-r0)*i/n, ring=[]; if(i) run+=Math.hypot(...sub(p[i],p[i-step]));
      for(let k=0;k<=sides;k++){ const t=k/sides*TAU, q=[0,1,2].map(j=>a[j]*Math.cos(t)+b[j]*Math.sin(t)); ring.push(this.v(add(p[i],q,r),q,[k/sides*r0*6.3,run],1,0,0)); } id.push(ring); }
    for(let i=1;i<id.length;i++) for(let k=0;k<sides;k++) I.push(id[i-1][k],id[i-1][k+1],id[i][k+1],id[i-1][k],id[i][k+1],id[i][k]); }}; }
function shape(kind,v,season,lod){ const M=Mesh(), conif=kind==='spruce'||kind==='ever', bare=season==='bare'&&!conif;
  if(conif){ const e=kind==='ever'; M.tube([[0,0,0],[0,0,e?.5:9]],e?.07:.19,.02,lod?4:7,1); if(!e||!lod){ const z0=e?.12:1.5, z1=e?.85:8.6, r=e?.5:1.05, n=7; const id=[]; for(let k=0;k<=n;k++){ const a=k/n*TAU; id.push([M.v([Math.cos(a)*r,Math.sin(a)*r,z0],[Math.cos(a),Math.sin(a),.2],[0,0],.55,6,0)]); } const t=M.v([0,0,z1],[0,0,1],[0,0],.75,6,0); for(let k=0;k<n;k++) M.I.push(id[k][0],id[k+1][0],t); } }   /* a dark core, or the sky shows through */
  else for(const l of bones(kind,v).limbs){ if(l.lvl===2&&(lod||!bare)) continue; if(lod&&!bare&&l.lvl) continue; const tr=l.lvl===0, n=l.p.length-1;
    if(tr&&!lod){ const f=l.r0*1.55; M.tube([[0,0,-.3],[0,0,.12],[0,0,.5]],f*1.05,l.r0,8,1); M.tube([[0,0,.5],l.p[1],l.p[2]],l.r0,l.r1,8,1); }             /* the foot spreads into the ground */
    else M.tube(tr?[[0,0,-.3],l.p[1],l.p[2]]:l.p,l.r0,l.r1,lod?(tr?5:3):l.lvl===2?3:l===bones(kind,v).limbs[1]?6:5,lod&&!tr?n:1); }
  M.wood=M.I.length;
  for(const c of cards(kind,v,season,lod)){ if(c.d){ const e=add(c.c,c.d,c.s), sd=norm(cross(c.d,Math.abs(c.d[2])>.92?[1,0,0]:[0,0,1])), t=(c.c[0]*7+c.c[2]*3)%1*(bare?3:.5), up=cross(sd,c.d), w=[0,1,2].map(i=>(sd[i]*Math.cos(t)+up[i]*Math.sin(t))*c.w/2);
      M.quad([add(c.c,w,-1),add(c.c,w,1),add(e,w,1),add(e,w,-1)],c.n,c.cell,c.k,1,[0,0,1,1]); }
    else { const f=norm(add([c.n[0],c.n[1],c.n[2]*.35],[Math.cos(c.roll)*c.tilt,Math.sin(c.roll)*c.tilt,c.tilt*.3],1)), a=norm(cross(f,Math.abs(f[2])>.9?[1,0,0]:[0,0,1])), b=cross(a,f), h=c.s/2, ca=Math.cos(c.roll)*h, sa=Math.sin(c.roll)*h, X=[0,1,2].map(i=>a[i]*ca+b[i]*sa), Y=[0,1,2].map(i=>b[i]*ca-a[i]*sa);
      const at=(x,y)=>[0,1,2].map(i=>c.c[i]+X[i]*x+Y[i]*y); M.quad([at(-1,-1),at(1,-1),at(1,1),at(-1,1)],c.n,c.cell,c.k,1,[.6,.6,1,1]); } }
  return M; }
function flat(kind){ const M=Mesh(), q=[[-1,0,0],[1,0,0],[1,0,1],[-1,0,1]], g=[[-1,-1,0],[1,-1,0],[1,1,0],[-1,1,0]], s=[0,0,0,0];
  if(kind==='far'){ M.quad(q,[0,0,1],0,1,2,s); M.quad(g,[0,0,1],0,1,3,s); } else { M.quad(q,[0,0,1],0,1,4,s); M.quad(g,[0,0,1],0,1,5,s); } return M; }

/* ---------- one tree's own size, turn and colour ---------- */
const TINT={summer:{maple:['#4c7d33','#5b8a38','#456f31'],oak:['#4d7434','#5c7c39','#41672f'],birch:['#7ba047','#89ab50','#6d9640']},fall:{maple:['#c9581f','#dd8a24','#b23a20','#d9a52c'],oak:['#8f5a2e','#a56c33','#7d5330'],birch:['#dcb440','#cfa23a','#e0c050']}};
const PINE=['#3b6242','#456f4a','#33573e'];
function own(t){ if(t._o) return t._o; const s=t.seed|0, h=k=>hash(s,k*7919+31), kind=t.kind, e=kind==='ever', base=t.H||10, m=h(1)<.5?-1:1, a=h(2)*TAU, w=e?t.r:base/10*(.92+h(3)*.2);
  const hz=e?t.h:base/10, v=e?0:Math.floor(h(4)*NV), sh=.9+h(5)*.2, S0=T.season, pal=kind==='spruce'||e?PINE:S0==='bare'?null:TINT[S0][kind];
  const leaf=(pal?mix(hex(pal[Math.floor(h(6)*pal.length)]),hex(pal[Math.floor(h(7)*pal.length)]),h(8)):hex(TWIG[kind])).map(q=>q*sh), far=pal?leaf:[sh,sh,sh];
  return t._o={v,m,a,w,hz,R:e?t.r:(kind==='spruce'?2.15:SHAPE[kind].R)*w,side:span(kind)*(e?t.r:w),tall:span(kind)*hz,leaf,far,bark:hex(BARK[kind]).map(q=>q*(.92+h(9)*.16)),
    M:[Math.cos(a)*w*m,-Math.sin(a)*w,Math.sin(a)*w*m,Math.cos(a)*w]}; }
/* the trunk and limbs of a street tree, in metres from its foot: [0] the trunk to the fork, [1] on up to the top, then the limbs. r: how thick at each point. twigs: the side branches */
function skeleton(t){ const o=own(t), B=bones(t.kind,o.v), M=o.M, f=p=>[M[0]*p[0]+M[1]*p[1],M[2]*p[0]+M[3]*p[1],p[2]*o.hz], k=(o.w+o.hz)/2;
  return {H:B.H*.97*o.hz,fork:B.fork*o.hz,limbs:B.limbs.filter(l=>l.lvl<2).map(l=>{ const n=l.p.length-1; return {p:l.p.map(f),r:l.p.map((_,i)=>(l.r0+(l.r1-l.r0)*i/n)*k),w:l.r0*2*k}; }),twigs:B.limbs.filter(l=>l.lvl===2).map(l=>({p:l.p.map(f)}))}; }

/* ---------- drawing ---------- */
const VS=`precision highp float; ATT vec3 aP; ATT vec3 aN; ATT vec2 aT; ATT vec3 aK; ATT vec4 iA; ATT vec4 iM; ATT vec4 iS; ATT vec4 iC; ATT vec3 iB; ATT vec2 iG;
uniform mat4 uM; uniform vec3 uEye,uSun; uniform vec4 uR; uniform vec2 uC; uniform float uT,uFlat; VOUT vec3 vP,vN,vC; VOUT vec4 vT; VOUT float vF,vG;
vec2 cel(float c,vec2 t){ return vec2(mod(c,4.)+.0157+t.x*.9686,floor(c/4.)+.0157+t.y*.9686)*.25; }
void main(){ float m=aK.y; vec3 p, n=vec3(0.,0.,1.); vec2 t=aT; vec3 c=iC.rgb; vF=distance(iA.xy,uC); vG=vF>=uR.x&&vF<=uR.w?1.:0.;
  if(m<1.5||m>5.5){ vec3 q=aP; if(uFlat>.5) q.z=max(q.z,0.); vec2 xy=vec2(dot(iM.xy,q.xy),dot(iM.zw,q.xy)); p=vec3(iA.xy+xy,iA.z+q.z*iA.w);
    float ph=iA.x*.13+iA.y*.09; p.xy+=aK.z*(sin(uT*1.1+ph)*vec2(.05,.03)+sin(uT*2.7+ph*3.+q.z+q.x*2.)*.022)*min(1.,iA.w+.2); n=normalize(vec3(dot(iM.xy,aN.xy),dot(iM.zw,aN.xy),aN.z*length(iM.xz)+1e-4)); if(m<.5) c=iB; }
  else if(m<2.5){ vec2 d=normalize(uEye.xy-iA.xy+1e-4), r=vec2(-d.y,d.x); p=vec3(iA.xy+r*aP.x*iS.x*.5,iA.z+aP.z*iS.y); n=normalize(vec3(r*aP.x*.75+d*.45,.25+aP.z*.6)); t=cel(iS.z,aT); }
  else if(m<3.5){ p=vec3(iA.xy+aP.xy*iS.w,iA.z+iS.y*.62); t=cel(iC.a,aT); }
  else { vec2 s=uSun.xy/max(length(uSun.xy),1e-3), r=vec2(-s.y,s.x), xy; if(m<4.5){ xy=r*aP.x*iS.x*.5-s*aP.z*iS.y*min(1.5,length(uSun.xy)/max(uSun.z,.05)); t=cel(iS.z,aT); } else { xy=aP.xy*iS.w*.7; t=cel(5.,aT); }
    p=vec3(iA.xy+xy,iA.z+dot(iG,xy)+.05); }
  vP=p; vN=n; vC=c; vT=vec4(t,aK.x,m); gl_Position=uM*vec4(p,1.); }`;
const FS=`uniform sampler2D uTx; uniform vec3 uEye,uLP,uLC,uSun; uniform vec4 uR; uniform float uLI,uGl,uSnow,uK,uShade,uTw; VIN vec3 vP,vN,vC; VIN vec4 vT; VIN float vF,vG;
float h1(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.55); }
float ns(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+vec2(1.,1.)),f.x),f.y); }
void main(){ float m=floor(vT.w+.5); vec4 x=TEX(uTx,vT.xy); float px=length(fwidth(vT.xy))*1024.; if(vG<.5) discard;
  if(m==4.||m==5.){ float a=m==4.?TEXB(uTx,vT.xy,1.6).a*.6*uGl:x.a*.5*(1.-.5*uK); a*=uShade*(1.-smoothstep(uR.z,uR.w,vF)); if(a<.01) discard; OUT=vec4(0.,0.,0.,a); return; }
  float q=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))); if(uR.y>0.&&q>=smoothstep(uR.x,uR.y,vF)) discard; if(uR.w<1e5&&q<smoothstep(uR.z,uR.w,vF)) discard;
  vec3 n=normalize(vN), V=normalize(vP-uEye), c=vC; float a=x.a*(1.+max(0.,log2(max(px,1.)))*(uTw>.5?.1:.28));
  vec3 fn=normalize(cross(dFdx(vP),dFdy(vP))); if(m==1.&&abs(dot(fn,V))<.13) discard;                 /* a card seen edge-on is a sliver, not a leaf */
  if(m==3.&&V.z>-.42) discard;
  if(m==0.){ float b=ns(vec2(vT.x*26.,vT.y*3.))*.55+ns(vec2(vT.x*60.,vT.y*9.))*.25+.52; if(vC.r>.7){ b=.9+.12*ns(vT.xy*20.); b*=1.-.72*smoothstep(.72,.8,ns(vec2(vT.x*4.,vT.y*13.))); } c*=b; }
  else if(m==6.) c*=vT.z*.75;
  else { if(a<(uTw>.5?mix(.42,.12+.6*fract(q*7.13+.37),smoothstep(1.2,3.,px)):.42)) discard; c*=x.rgb/max(x.a,.05)*vT.z*(uTw>.5?1.18:1.62); }
  c=mix(c,vec3(.93,.95,.98),uSnow*smoothstep(.25,.8,n.z+(m==0.?0.:.15))*.8);
  float l=dot(c,vec3(.2126,.7152,.0722)), d=dot(vec3(n.x,-n.y,n.z),uLP); d=clamp(m==0.?d*.75+.25:d*.6+.4,0.,1.); d=mix(1.-uLI,max(1.-l+uLI,1.),d);
  float nf=min(1.,.35+l*1.6); c=clamp(c*d*uLC,mix(vec3(0.),vec3(.3),1.-uLC)*nf,vec3(1.)); if(m==1.||m==2.) c+=vC*x.rgb*uGl*pow(max(dot(V,uSun),0.),4.)*.35;
  OUT=vec4(min(c,1.),1.); }`;
const ATTR=[['aP',3],['aN',3],['aT',2],['aK',3]], INST=[['iA',4],['iM',4],['iS',4],['iC',4],['iB',3],['iG',2]], NI=21, UNI=['uM','uEye','uLP','uLC','uLI','uK','uGl','uLow','uSky','uHor','uSun','uR','uC','uT','uTx','uSnow','uShade','uTw','uFlat'];
let P=null, loc=null, two=false, ext=null, vb=null, ib=null, qb=null, tx=null, art=null, SH=null, RUN=[], clock=0, artJob='';
/* where the whole tree gives way to the lighter one, and that to the picture */
const NEAR=()=>[26,42,62][gfx('tree')], MID=()=>[55,105,165][gfx('tree')], BAND=3, STEP=()=>POWER?10:5;
const kindSeason=k=>k==='spruce'||k==='ever'?'':T.season;
/* every shape of this season, in one pair of buffers: SH key -> {at, n, wood} */
function forms(gl){ const V=[], I=[]; SH=new Map(); let base=0; const put=(k,M)=>{ SH.set(k,{at:I.length,n:M.I.length,wood:M.wood,M}); for(const i of M.I) I.push(i+base); for(const x of M.V) V.push(x); base+=M.V.length/N; };
  for(const k of KINDS) for(let v=0;v<(k==='ever'?1:NV);v++) for(const lod of [0,1]) put(k+v+lod,shape(k,v,T.season,lod)); put('far',flat('far')); put('shade',flat('shade'));
  gl.bindBuffer(gl.ARRAY_BUFFER,vb); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(V),gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(I),gl.STATIC_DRAW); T.verts=base; }
function paint(gl){ gl.activeTexture(gl.TEXTURE0); if(!tx) tx=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,tx); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,art); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE); }
/* the ground under a tree and, for its shadow, how it slopes */
function ground(t,e0,near,now){ if(!map.terrain){ t._e=0; t._g=null; return 0; } if(t._e!=null&&t._w===!!near&&now-(t._t||0)<(near?4000:20000)) return t._e;
  const q=(x,y)=>{ const e=map.queryTerrainElevation([t.lng+x/MLNG,t.lat+y/MLAT]); return e==null?null:e+e0; }, e=q(0,0); if(e==null){ T.late=now+2000; return t._e||0; }
  t._e=e; t._t=now; t._w=!!near; if(near){ const x=q(3,0), y=q(0,3); t._g=x==null||y==null?null:[(x-e)/3,(y-e)/3]; } return e; }
function fill(gl){ const t0=performance.now(), now=t0, L=[]; T.dirty=false; T.late=0; T.ter=!!map.terrain; for(const k in T.lists) for(const t of T.lists[k]) L.push(t);
  RUN=[]; T.near=[]; T.n=L.length; T.tris=0; T.from=[S.lng,S.lat]; if(!L.length) return; const M=maplibregl.MercatorCoordinate, o=M.fromLngLat([S.lng,S.lat]), mu=o.meterInMercatorCoordinateUnits(), e0=map.terrain?(map.transform.elevation||0):0; T.o=[o.x,o.y,mu];
  const kx=MLNG, near=NEAR(), mid=MID(), pad=STEP()+2, G=new Map(), into=(k,t)=>{ let a=G.get(k); if(!a) G.set(k,a=[]); a.push(t); };
  for(const t of L){ const A=own(t), x=(t.lng-S.lng)*kx, y=(t.lat-S.lat)*MLAT, d=Math.hypot(x,y); t._x=x; t._y=y; t._d=d; ground(t,e0,d<mid,now);
    if(!POWER&&d<near+BAND+pad) into(t.kind+A.v+0,t); if((POWER||d>near-pad)&&d<mid+BAND+pad) into(t.kind+A.v+1,t); if(d>mid-pad) into('far',t); if(d<mid*.75+pad) into('shade',t); if(d<(POWER?60:150)) T.near.push(t); }
  let n=0; for(const a of G.values()) n+=a.length; const B=new Float32Array(n*NI); let i=0;
  for(const [k,a] of G){ const f=SH.get(k), at=i; for(const t of a){ const A=t._o, g=t._g||[0,0], far=k==='far', c=far?A.far:A.leaf, b=A.bark;
      B.set([t._x,t._y,t._e||0,A.hz,A.M[0],A.M[1],A.M[2],A.M[3],A.side,A.tall,farCell(t.kind,A.v),A.R,c[0],c[1],c[2],t.kind==='spruce'||t.kind==='ever'?CELL.spruce:T.season==='bare'?CELL.twig:CELL[t.kind],b[0],b[1],b[2],g[0],g[1]],i*NI); i++; }
    RUN.push({k,at:f.at,n:f.n,i:at,c:a.length,lod:k==='far'?2:k==='shade'?3:+k.slice(-1)}); T.tris+=f.n/3*a.length; }
  gl.bindBuffer(gl.ARRAY_BUFFER,qb); gl.bufferData(gl.ARRAY_BUFFER,B,gl.DYNAMIC_DRAW); T.draws=RUN.length; T.ms=performance.now()-t0; T.block=true; }
function draw(gl){ if(!art) return; if(T.redo){ T.redo=false; forms(gl); paint(gl); T.dirty=true; T.blockArt=true; }
  const go=T.from&&Math.hypot((S.lng-T.from[0])*MLNG,(S.lat-T.from[1])*MLAT)>STEP(); if(T.dirty||go||T.ter!==!!map.terrain||T.late&&performance.now()>T.late) fill(gl); if(!RUN.length) return;
  const X=map.transform, ws=X.worldSize, [ox,oy,mu]=T.o, m=X.projMatrix, sx=mu*ws, Q=new Float64Array(16), W=WINDOWS; for(let i=0;i<4;i++){ Q[i]=m[i]*sx; Q[i+4]=-m[i+4]*sx; Q[i+8]=m[i+8]; Q[i+12]=m[i]*ox*ws+m[i+4]*oy*ws+m[i+12]; }
  gl.useProgram(P); gl.uniformMatrix4fv(loc.uM,false,new Float32Array(Q)); gl.uniform3fv(loc.uEye,W.eye(Q)); W.light(gl,loc);
  gl.uniform1f(loc.uFlat,map.terrain?0:1); gl.uniform1f(loc.uT,clock); gl.uniform2f(loc.uC,(S.lng-T.from[0])*MLNG,(S.lat-T.from[1])*MLAT); gl.uniform1f(loc.uSnow,window.SNOWCOVER?SNOWCOVER.level:0); gl.uniform1f(loc.uShade,T.season==='bare'?.75:1); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,tx); gl.uniform1i(loc.uTx,0);
  const div=(l,n)=>two?gl.vertexAttribDivisor(l,n):ext.vertexAttribDivisorANGLE(l,n), bind=(A,b,st,off,d)=>{ gl.bindBuffer(gl.ARRAY_BUFFER,b); let o=off; for(const [n,c] of A){ const l=loc[n]; if(l>=0){ gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l,c,gl.FLOAT,false,st*4,o); div(l,d); } o+=c*4; } };
  gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); bind(ATTR,vb,N,0,0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib); const near=NEAR(), mid=MID(), FAR=1e6;
  const one=r=>{ const R=r.lod===0?[0,0,near,near+BAND]:r.lod===1?[POWER?0:near,POWER?0:near+BAND,mid,mid+BAND]:r.lod===2?[mid,mid+BAND,FAR,FAR]:[0,0,mid*.45,mid*.75]; gl.uniform4f(loc.uR,...R); gl.uniform1f(loc.uTw,twig(r)); bind(INST,qb,NI,r.i*NI*4,1);
    if(two) gl.drawElementsInstanced(gl.TRIANGLES,r.n,gl.UNSIGNED_SHORT,r.at*2,r.c); else ext.drawElementsInstancedANGLE(gl.TRIANGLES,r.n,gl.UNSIGNED_SHORT,r.at*2,r.c); };
  /* twigs thin out into the sky with distance instead of closing up */
  const twig=r=>T.season==='bare'&&!/^(spruce|ever)/.test(r.k)?1:0;
  const sh=RUN.find(r=>r.lod===3); if(sh){ gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFuncSeparate(gl.ZERO,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE); gl.depthMask(false); one(sh); gl.depthMask(true); gl.disable(gl.BLEND); }
  for(const r of RUN) if(r.lod<3) one(r);
  for(const [n] of ATTR.concat(INST)) if(loc[n]>=0){ div(loc[n],0); gl.disableVertexAttribArray(loc[n]); } }

/* ---------- the nearest trees on the cars' canvas, depth only ---------- */
const CAP=160, B={g:null,m:new Map(),wood:null,card:null,o:null};
function blockers(){ T.block=false; if(!art||!SH||typeof scene==='undefined') return; if(!B.g){ B.g=new THREE.Group(); scene.add(B.g); B.wood=new THREE.MeshBasicMaterial({colorWrite:false,side:THREE.DoubleSide}); }
  if(T.blockArt){ T.blockArt=false; for(const m of B.m.values()){ B.g.remove(m); m.geometry.dispose(); } B.m.clear(); if(B.card){ B.card.map.dispose(); B.card.dispose(); } const t=new THREE.CanvasTexture(art); t.flipY=false; B.card=new THREE.MeshBasicMaterial({colorWrite:false,side:THREE.DoubleSide,map:t,alphaTest:.45}); }
  for(const m of B.m.values()) m.count=0; const X=new THREE.Matrix4(), cam=S.camB*Math.PI/180;
  for(const t of T.near){ const o=t._o, k=t.kind+o.v+1, k0=POWER||t._d>45?k:t.kind+o.v+0, evergreen=t.kind==='spruce'||t.kind==='ever';
    /* a crown between the camera and you doesn't hide you */
    const back=-(t._x*Math.sin(cam)+t._y*Math.cos(cam)), side=Math.abs(t._x*Math.cos(cam)-t._y*Math.sin(cam)), leafy=(evergreen||T.season!=='bare')&&!POWER&&!(back>0&&back<30&&side<o.R+2), id=k0+(leafy?'l':'');
    let m=B.m.get(id); if(!m){ const M=SH.get(k0).M, n=M.V.length/N, p=new Float32Array(n*3), u=new Float32Array(n*2); for(let i=0;i<n;i++){ p[i*3]=M.V[i*N]; p[i*3+1]=M.V[i*N+2]; p[i*3+2]=-M.V[i*N+1]; u[i*2]=M.V[i*N+6]; u[i*2+1]=M.V[i*N+7]; }
      const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.BufferAttribute(p,3)); g.setAttribute('uv',new THREE.BufferAttribute(u,2)); g.setIndex(M.I); if(leafy){ g.addGroup(0,M.wood,0); g.addGroup(M.wood,M.I.length-M.wood,1); } else g.setDrawRange(0,M.wood);
      m=new THREE.InstancedMesh(g,leafy?[B.wood,B.card]:B.wood,CAP); m.count=0; m.frustumCulled=false; m.renderOrder=-10; B.m.set(id,m); B.g.add(m); }
    if(m.count>=CAP) continue; const q=o.M; X.set(q[0],0,-q[1],t._x, 0,o.hz,0,t._e||0, -q[2],0,q[3],-t._y, 0,0,0,1); m.setMatrixAt(m.count++,X); m.instanceMatrix.needsUpdate=true; }
  for(const m of B.m.values()) m.visible=m.count>0; B.o=[T.from[0],T.from[1]]; }
let shT=0;
FRAME_HOOKS.push(function treeBlockers(dt){ clock+=Math.min(.05,dt||0); if(!T.ok) return false; let ch=false; if((shT+=dt||0)>.4){ shT=0; T.shown=!map.getLayer('tree-real')||map.getLayoutProperty('tree-real','visibility')!=='none'; }   /* trees switched off hide nothing */ if(T.block||T.blockArt&&T.near.length){ safe('tree blockers',blockers); ch=true; } if(!B.g) return ch;
  const vis=!flying()&&T.shown!==false&&!(window.WALK&&WALK.inside&&WALK.inside.rec); if(vis!==B.g.visible){ B.g.visible=vis; ch=true; } if(!vis||!B.o) return ch;
  const m=mpp(S.lat,S.zoom), b=S.camB*Math.PI/180, sb=Math.sin(b), cb=Math.cos(b), e=map.terrain?(map.transform.elevation||0):0, dx=(B.o[0]-S.lng)*MLNG, dy=(B.o[1]-S.lat)*MLAT;
  B.g.position.set((dx*cb-dy*sb)/m,-e/m,-(dx*sb+dy*cb)/m); B.g.rotation.set(0,b,0); B.g.scale.setScalar(1/m); return ch; });

/* ---------- who is standing where ---------- */
/* t: {lng, lat, seed: whole number, kind, H: how tall (m)}; the small evergreen: {…, kind:'ever', h, r}. seed01: game.js's 0..1 number, which also picks the kind there */
function set(name,list){ T.lists[name]=list; T.dirty=true; map.triggerRepaint(); }
const kindOf=s=>s<.48?'maple':s<.66?'oak':s<.88?'spruce':'birch';
function tree(lng,lat,seed01,size,kind){ kind=kind||kindOf(seed01); const s=Math.floor(seed01*1e6), h=hash(s+2*7919,65), g=hash(s+7919,34); return {lng,lat,seed:s,kind,H:(kind==='maple'?8+h*6:kind==='spruce'?9+h*7:9+h*5)*size*(.85+g*.35)}; }
function dress(){ const s=treeSeason(); if(s===artJob) return; artJob=s; const g=atlas(s); YD.job('tree pictures',function*(){ let r=g.next(); while(!r.done){ yield; r=g.next(); } if(artJob!==s) return; art=r.value; T.season=s; for(const k in T.lists) for(const t of T.lists[k]) t._o=null; T.redo=true; map.triggerRepaint(); },true); }
onReady(function trees(){ if(!window.WINDOWS||!map.getSource('decor')) return; T.season=treeSeason();
  safe('tree layer',()=>map.addLayer({id:'tree-real',type:'custom',renderingMode:'3d',
    onAdd(m,gl){ try{ two=typeof WebGL2RenderingContext!=='undefined'&&gl instanceof WebGL2RenderingContext; ext=two?null:gl.getExtension('ANGLE_instanced_arrays'); if(!two&&!ext) return;
      const tex=two?'#define TEX texture\n#define TEXB texture\n':'#define TEX texture2D\n#define TEXB texture2D\n'; P=WINDOWS.program(gl,VS,(two?'':'precision highp float;\n')+tex+FS); if(!P) return; vb=gl.createBuffer(); ib=gl.createBuffer(); qb=gl.createBuffer(); tx=null; loc={}; for(const [n] of ATTR.concat(INST)) loc[n]=gl.getAttribLocation(P,n); for(const n of UNI) loc[n]=gl.getUniformLocation(P,n); T.ok=true; T.redo=!!art; dress(); }catch(e){ T.ok=false; console.warn('trees',e); } },
    render(gl){ if(!T.ok) return; try{ draw(gl); }catch(e){ T.ok=false; console.warn('trees',e); again(); } }},map.getLayer('tree-trunk')?'tree-trunk':undefined));
  if(T.ok) again(); });
/* everybody hands over their trees anew (or draws the old ones, if this can't run) */
function again(){ decorAt=null; if(window.PARKWAY) PARKWAY.state.dirty=true; if(window.ROADSIDE) ROADSIDE.state.at=null; }
YD.onTick(3000,function treeSeasonTick(){ if(T.ok&&treeSeason()!==artJob) dress(); });
SCALE.on(()=>{ T.dirty=true; });                     /* places are kept as lng/lat; the metres are worked out anew */
window.TREES={state:T,get ok(){ return T.ok; },set,tree,skeleton,bones,cards,shape,own,KINDS,NV,dress,get art(){ return art; },VS,FS};
})();
