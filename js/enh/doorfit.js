/* Doors with their panels, glass, handles and trim (owner 2026-12-22: "can we enhance the doors on the buildings? they are also pretty
   plain … the trim should be updated as well"). Built here, no downloaded models: a door has to fit each building's own opening, colour
   and way of swinging, and the outside and the inside of one door must be the same door.
   js/enh/buildings.js asks for a look (of) when it places a door and hands the shut doors over (set); they are drawn by a small shader in
   the map's own 3D scene, like the window glass (js/enh/windows.js), so porches, trees and walls cover them, all in one buffer.
   js/enh/walk.js takes the same leaf (leaf) for the one that swings in front of you; while a door is open its shut leaf isn't drawn (open).
   A look: {k: 'house' | 'glass' | 'steel', st: which design, c: paint, wood, tc: trim colour, tr: trim design, m: metal colour, lit}.
   Local metres: x along the wall from the middle, y up, z out from the wall. */
(()=>{
'use strict';
const {safe}=YD, TAU=Math.PI*2;
const hex=h=>[1,3,5].map(i=>parseInt(h.substr(i,2),16)/255);
const M={paint:0,wood:1,metal:2,glass:3,stone:4,mat:5};

/* ---------- which door a building has: always the same one ---------- */
const FRAMES=['#2b2d30','#3a332c','#b4b9be','#e4e6e6'], BRASS='#b8954a', NICKEL='#a9acb0', BLACK='#1d1e20';
function of(seed,o){ const a=hash(seed,211), b=hash(seed,223), c=hash(seed,227);
  if(o.house) return {k:'house',st:a<.3?0:a<.5?1:a<.72?2:a<.88?3:4,c:o.c,wood:o.c.toLowerCase()==='#5a4632',tc:o.tc,tr:b<.45?0:b<.75||o.porch?1:2,m:c<.35?BRASS:c<.7?NICKEL:BLACK,lit:o.lit?1:0,side:!!o.side,step:o.step||0};
  if(o.steel) return {k:'steel',st:a<.5?0:1,c:['#59636b','#6d6a62','#44525c','#7a7f82'][Math.floor(b*4)%4],tc:'#4a4e52',m:NICKEL,lit:0};
  const f=FRAMES[a<.45?0:a<.65?1:a<.9?2:3]; return {k:'glass',st:c<.5?0:1,c:f,tc:f,m:f===FRAMES[2]||f===FRAMES[3]?BLACK:'#c3c8cc',lit:o.lit?1:0}; }

/* ---------- shapes: four-cornered pieces {p: 4 points, c: colour, m: material, k: shade} ---------- */
function Pen(){ const Q=[]; const Z={Q,
  q(a,b,c,d,col,m,k){ Q.push({p:[a,b,c,d],c:col,m:m||0,k:k==null?1:k}); },
  /* a face at depth z */
  f(x0,x1,y0,y1,z,col,m,k){ if(x1-x0>1e-4&&y1-y0>1e-4) Z.q([x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z],col,m,k); },
  /* a block: front, sides, top and foot; its back is against something */
  box(x0,x1,y0,y1,z0,z1,col,m,k){ k=k||1; Z.f(x0,x1,y0,y1,z1,col,m,k); Z.q([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],col,m,k*.92); Z.q([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],col,m,k*.92);
    Z.q([x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],col,m,k); Z.q([x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1],col,m,k*.6); },
  /* between two rectangles, one inside the other: a = [x0,x1,y0,y1,z] */
  ring(a,b,col,m,k){ const P=r=>[[r[0],r[2],r[4]],[r[1],r[2],r[4]],[r[1],r[3],r[4]],[r[0],r[3],r[4]]], A=P(a), B=P(b); for(let i=0;i<4;i++){ const j=(i+1)%4; Z.q(A[i],A[j],B[j],B[i],col,m,k); } },
  /* something round, its axis from (x,y,z0) outward: rings [radius, how far out] */
  knob(x,y,z,L,col,n){ n=n||8; for(let i=0;i+1<L.length;i++) for(let j=0;j<n;j++){ const P=(r,a)=>[x+Math.cos(a)*r[0],y+Math.sin(a)*r[0],z+r[1]], a=j/n*TAU, b=(j+1)/n*TAU; Z.q(P(L[i],a),P(L[i],b),P(L[i+1],b),P(L[i+1],a),col,M.metal); } },
  /* a rod standing up or lying down, half round toward you */
  rod(x0,y0,x1,y1,z,r,col){ const v=Math.abs(y1-y0)>Math.abs(x1-x0), n=5; for(let i=0;i<n;i++){ const P=(t,e)=>{ const a=-.35*Math.PI+t/n*1.7*Math.PI, s=-Math.cos(a)*r*1, o=Math.sin(a)*r; return v?[x0+s,e?y1:y0,z+o]:[e?x1:x0,y0+s,z+o]; };
      if(v) Z.q(P(i,0),P(i+1,0),P(i+1,1),P(i,1),col,M.metal); else Z.q(P(i+1,0),P(i+1,1),P(i,1),P(i,0),col,M.metal); } },
  /* a flat face with holes left in it: holes [x0,x1,y0,y1] */
  sheet(x0,x1,y0,y1,z,holes,col,m){ const X=[x0,x1], Y=[y0,y1]; for(const h of holes){ X.push(h[0],h[1]); Y.push(h[2],h[3]); } const u=a=>[...new Set(a.map(v=>+v.toFixed(4)))].sort((p,q)=>p-q), xs=u(X), ys=u(Y);
    for(let j=0;j+1<ys.length;j++){ let s=null; for(let i=0;i<xs.length;i++){ const cx=(xs[i]+(xs[i+1]||0))/2, cy=(ys[j]+ys[j+1])/2, solid=i+1<xs.length&&!holes.some(h=>cx>h[0]&&cx<h[1]&&cy>h[2]&&cy<h[3]);
        if(solid&&s==null) s=xs[i]; if(!solid&&s!=null){ Z.f(s,xs[i],ys[j],ys[j+1],z,col,m); s=null; } } } } };
  return Z; }
/* a raised panel in its hole: a groove round it, then up over a wide bevel to the field */
function panel(Z,h,z,c,m){ const i=(d,o)=>[h[0]+d,h[1]-d,h[2]+d,h[3]-d,z-o], w=Math.min(h[1]-h[0],h[3]-h[2]), b=Math.min(.045,w*.24);
  Z.ring(i(0,0),i(.012,.013),c,m,.8); Z.ring(i(.012,.013),i(.02,.013),c,m,.74); Z.ring(i(.02,.013),i(.02+b,.003),c,m,.98); const e=i(.02+b,.003); Z.f(e[0],e[1],e[2],e[3],e[4],c,m,1.02); }
/* a sunk flat panel (craftsman, steel) */
function sunk(Z,h,z,c,m,o){ const i=(d,q)=>[h[0]+d,h[1]-d,h[2]+d,h[3]-d,z-q]; Z.ring(i(0,0),i(.006,o||.014),c,m,.78); const e=i(.006,o||.014); Z.f(e[0],e[1],e[2],e[3],e[4],c,m,.95); }
/* glass in its hole, a bead round it, bars across: nx by ny panes */
function lite(Z,h,z,c,m,nx,ny,bar){ const i=(d,q)=>[h[0]+d,h[1]-d,h[2]+d,h[3]-d,z-q]; Z.ring(i(-.014,0),i(-.008,-.007),c,m,1.02); Z.ring(i(-.008,-.007),i(.004,-.007),c,m,1.04); Z.ring(i(.004,-.007),i(.01,.016),c,m,.72); const g=i(.01,.016); Z.f(g[0],g[1],g[2],g[3],g[4],[.1,.13,.16],M.glass);
  const w=g[1]-g[0], t=g[3]-g[2], b=bar||.011; for(let k=1;k<nx;k++) Z.box(g[0]+w*k/nx-b,g[0]+w*k/nx+b,g[2],g[3],g[4],z-.002,c,m); for(let k=1;k<ny;k++) Z.box(g[0],g[1],g[2]+t*k/ny-b,g[2]+t*k/ny+b,g[4],z-.003,c,m); }

/* ---------- one face of a leaf, x from the hinge (0) to the free edge (w), standing from y0 ---------- */
function face(Z,F,w,y0,H,z,inside,far){ const c=hex(F.c), mt=F.wood?M.wood:M.paint, met=hex(F.m), h0=y0;
  if(F.k==='house'){ const s=Math.min(.125,w*.13), mid=.05, L=s, R=w-s, C=w/2, two=(a,b)=>[[L,C-mid,a,b],[C+mid,R,a,b]], P=[], G=[]; let f=null;
    const top=h0+H-.12, lock=h0+H*.47;
    if(F.st===0){ P.push(...two(h0+.24,lock-.1),...two(lock+.06,top-.33),...two(top-.24,top)); }                                              /* six panels */
    else if(F.st===1){ G.push([[L,R,lock+.08,top],3,3]); P.push(...two(h0+.24,lock-.08)); }                                                   /* nine panes over two panels */
    else if(F.st===2){ G.push([[L,R,top-.36,top],3,1]); }                                                                                     /* craftsman: three small panes, a shelf, two tall flat panels */
    else if(F.st===3){ f=[L,R,top-.36,top]; P.push(...two(h0+.24,lock-.1),...two(lock+.06,top-.46)); }                                        /* a fan light over four panels */
    else for(let k=0;k<4;k++) G.push([[C-.075,C+.075,h0+.36+k*(H-.62)/4,h0+.36+k*(H-.62)/4+.24],1,1]);                                        /* modern: four small panes down the middle */
    const flat=F.st===2?two(h0+.24,top-.5):[];
    Z.sheet(0,w,h0,h0+H,z,far?G.map(g=>g[0]):P.concat(G.map(g=>g[0]),flat,f?[f]:[]),c,mt);
    if(far){ for(const g of G) Z.f(g[0][0],g[0][1],g[0][2],g[0][3],z-.004,[.1,.13,.16],M.glass); return; }
    for(const p of P) panel(Z,p,z,c,mt); for(const p of flat) sunk(Z,p,z,c,mt); for(const g of G) lite(Z,g[0],z,c,mt,g[1],g[2]);
    if(F.st===2){ Z.box(L-.04,R+.04,top-.415,top-.385,z,z+.035,c,mt); for(let k=0;k<7;k++){ const x=L+.03+(R-L-.06)*k/6; Z.box(x-.018,x+.018,top-.445,top-.415,z,z+.022,c,mt); } }
    if(F.st===4) for(let k=1;k<7;k++){ const y=h0+H*k/7; Z.f(0,C-.1,y-.004,y+.004,z+.001,c,mt,.55); Z.f(C+.1,w,y-.004,y+.004,z+.001,c,mt,.55); }
    if(f){ const cx=C, r=(R-L)/2, ry=f[3]-f[2], n=10, g=[.1,.13,.16], A=(t,q,o)=>[cx-Math.cos(t)*r*q,f[2]+Math.sin(t)*ry*q,z-o];                /* the half-round glass, the wood round it and its spokes */
      for(let k=0;k<n;k++){ const a=k/n*Math.PI, b=(k+1)/n*Math.PI, xa=cx-Math.cos(a)*r, xb=cx-Math.cos(b)*r; Z.q([xa,f[2]+Math.sin(a)*ry,z],[xb,f[2]+Math.sin(b)*ry,z],[xb,f[3],z],[xa,f[3],z],c,mt);
        Z.q(A(a,1,.0),A(b,1,.0),A(b,.94,.014),A(a,.94,.014),c,mt,.75); Z.q(A(a,.94,.014),A(b,.94,.014),A(b,.02,.014),A(a,.02,.014),g,M.glass); Z.q(A(a,.34,.004),A(b,.34,.004),A(b,.27,.004),A(a,.27,.004),c,mt); }
      for(const t of [.25,.5,.75]){ const a=t*Math.PI, d=[Math.sin(a)*.011,Math.cos(a)*.011], p=A(a,.3,.005), q=A(a,.96,.005); Z.q([p[0]-d[0],p[1]-d[1],p[2]],[p[0]+d[0],p[1]+d[1],p[2]],[q[0]+d[0],q[1]+d[1],q[2]],[q[0]-d[0],q[1]-d[1],q[2]],c,mt); } }
    /* a deadbolt over a knob, or over a long pull with a thumb latch on the darker, newer ones; a kick plate on some */
    const hx=w-.07, hy=h0+.93; Z.knob(hx,hy+.17,z,[[.029,0],[.029,.012],[.02,.018],[.0,.02]],met);
    if(F.st===4||F.st===2){ Z.box(hx-.022,hx+.022,hy-.3,hy+.08,z,z+.008,met,M.metal); Z.rod(hx,hy-.25,hx,hy-.02,z+.05,.011,met); Z.box(hx-.009,hx+.009,hy-.26,hy-.24,z,z+.05,met,M.metal); Z.box(hx-.009,hx+.009,hy-.03,hy-.01,z,z+.05,met,M.metal); }
    else Z.knob(hx,hy,z,[[.034,0],[.034,.006],[.013,.012],[.012,.03],[.026,.04],[.031,.054],[.024,.068],[0,.072]],met);
    if(!inside&&F.tr===0&&F.st!==4) Z.box(.05,w-.05,h0+.03,h0+.19,z,z+.003,met,M.metal);
    return; }
  if(F.k==='steel'){ const v=F.st?[w*.5-.1,w*.5+.1,h0+H*.66,h0+H*.86]:[w-.3,w-.16,h0+H*.52,h0+H*.86]; Z.sheet(0,w,h0,h0+H,z,[v],c,M.paint); if(far){ Z.f(v[0],v[1],v[2],v[3],z-.004,[.1,.13,.16],M.glass); return; }
    lite(Z,v,z,c,M.paint,1,1); Z.box(.03,w-.03,h0+.02,h0+.26,z,z+.003,[.62,.64,.66],M.metal); if(inside) bar(Z,w,h0,z,met); else { Z.box(w-.1,w-.05,h0+.86,h0+1.12,z,z+.005,met,M.metal); Z.rod(w-.075,h0+.9,w-.075,h0+1.08,z+.045,.011,met); }
    return; }
  /* store doors: a slim aluminium frame, one sheet of glass, a deep foot rail; a long pull outside, a push bar inside */
  const r=.065, g=[r,w-r,h0+.24,h0+H-.085], i=(d,q)=>[g[0]+d,g[1]-d,g[2]+d,g[3]-d,z-q]; Z.sheet(0,w,h0,h0+H,z,[g],c,M.metal);
  if(far){ Z.f(g[0],g[1],g[2],g[3],z-.006,[.1,.13,.16],M.glass); Z.box(w*.2,w*.8,h0+1,h0+1.05,z,z+.04,met,M.metal); return; }
  Z.ring(i(0,0),i(.004,.018),c,M.metal,.7); const e=i(.004,.018); Z.f(e[0],e[1],e[2],e[3],e[4],[.1,.13,.16],M.glass);
  if(inside) bar(Z,w,h0,z,met);
  else if(F.st===0){ Z.rod(w-.11,h0+.75,w-.11,h0+1.35,z+.06,.014,met); for(const y of [.82,1.28]) Z.box(w-.12,w-.1,h0+y-.01,h0+y+.01,z-.01,z+.06,met,M.metal); }
  else { Z.rod(.1,h0+1.02,w-.1,h0+1.02,z+.05,.015,met); Z.rod(w-.1,h0+1.02,w-.1,h0+1.34,z+.05,.015,met); for(const x of [.12,w-.12]) Z.box(x-.01,x+.01,h0+1.01,h0+1.03,z-.01,z+.05,met,M.metal); }
  Z.knob(w-.034,h0+.92,z,[[.019,0],[.019,.006],[0,.008]],[.7,.71,.72]); }
function bar(Z,w,h0,z,met){ Z.box(.06,w-.06,h0+.96,h0+1.04,z,z+.03,met,M.metal,.9); Z.box(.12,w-.2,h0+.97,h0+1.03,z+.03,z+.062,[.72,.74,.76],M.metal); Z.box(w-.17,w-.05,h0+.93,h0+1.07,z,z+.05,met,M.metal,.85); }

/* ---------- what stays on the wall: casing, head, sill, step ---------- */
const HW={house:.5,glass:.87,steel:.87};
function trim(Z,F,far){ const c=hex(F.tc);
  if(F.k==='house'){ const a=.485, top=2.115, D=.1;
    Z.q([-a,0,.012],[-a,0,D],[-a,top,D],[-a,top,.012],c,0,.62); Z.q([a,0,D],[a,0,.012],[a,top,.012],[a,top,D],c,0,.62); Z.q([-a,top,D],[a,top,D],[a,top,.012],[-a,top,.012],c,0,.5);          /* the reveal the leaf sits in */
    const W=F.tr===1?.13:.115, X=a+W;
    if(far){ for(const s of [-1,1]) Z.box(Math.min(s*a,s*X),Math.max(s*a,s*X),0,top,0,D,c); Z.box(-X-.04,X+.04,top,top+.2,0,D+.03,c); return; }
    for(const s of [-1,1]){ const v=(o0,z0,o1,z1,y0,y1,k)=>{ const A=[s*(a+o0),y0,z0], B=[s*(a+o1),y0,z1], C=[s*(a+o1),y1,z1], E=[s*(a+o0),y1,z0]; s>0?Z.q(A,B,C,E,c,0,k):Z.q(B,A,E,C,c,0,k); };
      if(F.tr===1){ v(0,D,W,D,0,top,1); v(W,D,W,0,0,top,.85); }                                                                          /* craftsman: plain flat boards */
      else { const p=[[0,D],[.012,D+.012],[.024,D+.004],[.03,D-.006],[.078,D-.002],[.086,D+.014],[W,D+.02],[W,0]], k=[1.04,.86,.7,1,.82,1.04,.85]; for(let i=0;i+1<p.length;i++) v(p[i][0],p[i][1],p[i+1][0],p[i+1][1],.2,top,k[i]);   /* a bead, a flat, a raised back band */
        Z.box(Math.min(s*(a-.0),s*(X+.012)),Math.max(s*(a-.0),s*(X+.012)),0,.2,0,D+.03,c); } }                                             /* and a block at the foot */
    if(F.tr===1){ Z.box(-X-.03,X+.03,top,top+.022,0,D+.03,c); Z.box(-X,X,top+.022,top+.19,0,D+.008,c); Z.box(-X-.06,X+.06,top+.19,top+.235,0,D+.06,c); }
    else { Z.box(-X,X,top,top+.13,0,D+.012,c); 
      let y=top+.13, o=.0; for(const [dy,d2,k] of [[.03,.028,.8],[.03,.075,.7],[.03,.085,1.04]]){ const e=y+dy, a0=X+o, a1=X+d2, z0=D+.012+o, z1=D+.012+d2; Z.q([-a0,y,z0],[a0,y,z0],[a1,e,z1],[-a1,e,z1],c,0,k); Z.q([a0,y,z0],[a0,y,0],[a1,e,0],[a1,e,z1],c,0,k*.92); Z.q([-a0,y,0],[-a0,y,z0],[-a1,e,z1],[-a1,e,0],c,0,k*.92); y=e; o=d2; }   /* the crown: one moulding, curving out */
      Z.q([-X-o,y,D+.012+o],[X+o,y,D+.012+o],[X+o,y,0],[-X-o,y,0],c,0,1);
      if(F.tr===2){ const w=X+.075, h=.24, z=D+.02, L=[-w,y,z], R=[w,y,z], T=[0,y+h,z]; Z.q(L,R,T,T,c,0,.9);                                                          /* a low gable over it */
        for(const s of [-1,1]){ const A=[s*w,y,D+.075], B=[0,y+h,D+.075], A2=[s*(w+.02),y+.045,D+.075], B2=[0,y+h+.055,D+.075]; const q=[A,B,B2,A2], b=p=>[p[0],p[1],0]; s<0?Z.q(...q,c,0,1.03):Z.q(q[1],q[0],q[3],q[2],c,0,1.03);
          s<0?Z.q(A2,B2,b(B2),b(A2),c,0,1):Z.q(B2,A2,b(A2),b(B2),c,0,1); s<0?Z.q(b(A),b(B),B,A,c,0,.55):Z.q(b(B),b(A),A,B,c,0,.55); } } }
    const y0=F.step; Z.box(-a,a,y0,y0+.022,0,D+.025,[.62,.62,.6],M.metal);                                                                /* the sill */
    if(F.step&&!F.side){ const d=[[.30,.24,.17],[.22,.23,.21],[.33,.27,.2]][F.st%3]; Z.box(-.4,.4,y0,y0+.016,.24,.74,d,M.mat); }                    /* a doormat */
    return; }
  /* a metal frame: jambs, a bar between the doors and the glass over them */
  const X=.95, a=HW.glass, top=2.12, H=2.47, z0=.04, z1=.17; for(const s of [-1,1]) Z.box(Math.min(s*a,s*X),Math.max(s*a,s*X),0,H,z0,z1,c,M.metal); Z.box(-a,a,top,top+.06,z0,z1,c,M.metal); Z.box(-a,a,H-.06,H,z0,z1,c,M.metal);
  if(F.k==='glass'){ Z.f(-a,a,top+.06,H-.06,.115,[.1,.13,.16],M.glass); Z.box(-.02,.02,top+.06,H-.06,.115,z1-.01,c,M.metal); } else Z.f(-a,a,top+.06,H-.06,.12,hex(F.c),M.paint,.95);
  if(far) return; Z.box(-a,a,0,.014,z0,z1+.03,[.55,.56,.57],M.metal);                                                                      /* the threshold */
  if(F.k==='glass') for(const s of [-1,1]) Z.box(s*.44-.13,s*.44+.13,top-.075,top-.02,.13,.185,c,M.metal,.9); }                               /* the closers */
/* the shut leaves of a door, seen from outside */
function leaves(Z,F,far){ if(F.k==='house'){ const w=.97; put(Z,-w/2,0,p=>face(p,F,w,F.step?F.step+.022:.022,2.085-(F.step||0),.05,false,far)); return; }
  const w=.86; for(const s of [0,1]) put(Z,s?.867:-.867,s,p=>face(p,F,w,.014,2.1,.14,false,far)); }
/* a leaf set at x (its hinge); m: mirrored, hinged on the right */
function put(Z,x,m,fn){ const p=Pen(); fn(p); for(const q of p.Q){ const P=q.p.map(v=>[m?x-v[0]:x+v[0],v[1],v[2]]); Z.Q.push(Object.assign({},q,{p:m?[P[1],P[0],P[3],P[2]]:P})); } }
const normal=p=>{ const a=p[0], b=p[1], d=p[2], e=p[3], u=[d[0]-a[0],d[1]-a[1],d[2]-a[2]], v=[e[0]-b[0],e[1]-b[1],e[2]-b[2]], n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]], L=Math.hypot(...n)||1; return n.map(q=>q/L); };
/* the same design in the same colours is worked out once */
const MADE=new Map(); const sig=(F,far)=>[F.k,F.st,F.c,F.tc,F.tr,F.m,F.step,F.side?1:0,far?1:0].join();
function made(F,far){ const k=sig(F,far); let m=MADE.get(k); if(m) return m; if(MADE.size>150) MADE.clear(); const a=Pen(), b=Pen(); trim(a,F,far); leaves(b,F,far); const N=q=>{ q.n=normal(q.p); return q; }; m={trim:a.Q.map(N),leaf:b.Q.map(N)}; MADE.set(k,m); return m; }

/* ---------- the shut doors on the map ---------- */
const VS=`ATT vec3 aP; ATT vec3 aN; ATT vec4 aC; ATT vec4 aU;
uniform mat4 uM; uniform vec3 uEye; VOUT vec3 vP; VOUT vec3 vN; VOUT vec4 vC; VOUT vec4 vU;
void main(){ vP=aP; vN=aN; vC=aC; vU=aU; gl_Position=uM*vec4(aP+(uEye-aP)*.0006,1.); }`;
const FS=`precision highp float; uniform vec3 uEye,uLP,uLC,uSky,uHor,uSun; uniform float uLI,uK,uGl,uLow; VIN vec3 vP; VIN vec3 vN; VIN vec4 vC; VIN vec4 vU;
float h1(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.55); }
float ns(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+vec2(1.,1.)),f.x),f.y); }
void main(){ vec3 n=normalize(vN), V=normalize(vP-uEye), c=vC.rgb; float m=floor(vC.a+.5), sh=vU.z, day=1.-uK, px=length(fwidth(vU.xy)), near=1.-smoothstep(.004,.02,px);
  vec3 R=reflect(V,n); float az=atan(R.x,R.y)*9., tl=.05+.09*ns(vec2(az,3.)); vec3 sky=mix(uHor,uSky,smoothstep(0.,.5,R.z)), env=mix(mix(vec3(.24,.28,.20),vec3(.17,.21,.16),smoothstep(-.25,tl,R.z))*(.12+.88*day),sky,smoothstep(tl-.012,tl+.012,R.z));
  float fr=pow(1.-clamp(-dot(V,n),0.,1.),4.), sp=max(dot(R,uSun),0.);
  if(m==3.){ float on=vU.w*smoothstep(.3,.6,uK); c=mix(vec3(.13,.155,.175)*(.35+.65*day)*(.8+.5*clamp(vU.y*.35,0.,1.)),vec3(1.,.82,.54)*(.62+.2*clamp(vU.y*.4,0.,1.)),on);
    c=mix(c,env,clamp(.12+.10*day+.7*fr,0.,.85)*mix(1.,.45,on)); c+=vec3(1.,.93,.78)*uGl*(pow(sp,400.)*1.1+pow(sp,40.)*.1); OUT=vec4(clamp(c,0.,1.),1.); return; }
  if(uLow<.5&&near>0.){ float g=0.; if(m==1.){ g=(ns(vec2(vU.x*95.,vU.y*3.5))-.5)*.34+(ns(vec2(vU.x*22.+ns(vU.xy*2.)*3.,vU.y*1.1))-.5)*.3; } else if(m==0.) g=(ns(vec2(vU.x*160.,vU.y*14.))-.5)*.05; else if(m==2.) g=(ns(vec2(vU.x*9.,vU.y*420.))-.5)*.07; else if(m==5.) g=(ns(vU.xy*260.)-.5)*.5; c*=1.+g*near; }
  /* the map's own light, so a door matches the wall round it; bevels turned up or down a little lighter or darker still */
  c+=.03; float v=dot(c,vec3(.2126,.7152,.0722)), d=clamp(dot(vec3(n.x,-n.y,n.z),uLP),0.,1.); d=mix(1.-uLI,max(1.-v+uLI,1.),d);
  c=clamp(c*d*uLC,mix(vec3(0.),vec3(.3),1.-uLC),vec3(1.))*sh*(1.+.16*n.z);
  if(uLow<.5){ float s=m==2.?1.:m==0.?.16:m==1.?.12:0.; c=mix(c,env*mix(vec3(1.),vC.rgb*1.5,m==2.?.8:0.),s*(m==2.?.34:.12+.5*fr)); c+=vec3(1.,.93,.78)*uGl*s*pow(sp,m==2.?60.:24.)*.45; }
  OUT=vec4(clamp(c,0.,1.),1.); }`;
const D={ok:false,list:[],n:0,tris:0,ms:0,hidden:null,dk:null,dirty:false,o:null,runs:null,parts:[]}; let P=null, vb=null, ib=null, loc=null;
const N=14, ATTR=[['aP',3],['aN',3],['aC',4],['aU',4]], UNI=['uM','uEye','uLP','uLC','uLI','uK','uGl','uLow','uSky','uHor','uSun'];
const NEAR=()=>POWER?0:Q3(0,90,170), FULL=()=>Q3(0,60,140);           /* metres and how many get every detail; the rest a plainer one */
function fill(gl){ const t0=performance.now(); D.dirty=false; D.runs=null; D.parts=[]; D.n=0; D.tris=0; const L=D.list, MC=maplibregl.MercatorCoordinate; if(!L.length) return;
  const o=MC.fromLngLat(L[0].at), mu=o.meterInMercatorCoordinateUnits(), kx=111320*Math.cos(S.lat*Math.PI/180); D.o=[o.x,o.y,mu]; D.from=[S.lng,S.lat];
  const lim=NEAR(), full=new Set(L.map((q,i)=>[Math.hypot((q.at[0]-S.lng)*kx,(q.at[1]-S.lat)*111320),i]).filter(q=>q[0]<lim).sort((a,b)=>a[0]-b[0]).slice(0,FULL()).map(q=>q[1])), G=L.map((q,i)=>made(q.fit,!full.has(i)));
  let nq=0; for(const g of G) nq+=g.trim.length+g.leaf.length; const v=new Float32Array(nq*4*N), ix=new Uint32Array(nq*6); let k=0, i=0;
  L.forEach((q,li)=>{ const A=MC.fromLngLat(q.at), ox=(A.x-o.x)/mu, oy=(o.y-A.y)/mu, e=q.e||0, [ux,uy]=q.u, [nx,ny]=q.n, g=G[li], part={dk:q.dk,bk:q.bk,a:i*6};
    for(const set of [g.trim,g.leaf]){ if(set===g.leaf) part.l=i*6; for(const f of set){ const n=f.n;
      for(const p of f.p){ v[k]=ox+ux*p[0]+nx*p[2]; v[k+1]=oy+uy*p[0]+ny*p[2]; v[k+2]=p[1]+e; v[k+3]=ux*n[0]+nx*n[2]; v[k+4]=uy*n[0]+ny*n[2]; v[k+5]=n[1]; v[k+6]=f.c[0]; v[k+7]=f.c[1]; v[k+8]=f.c[2]; v[k+9]=f.m; v[k+10]=p[0]+p[2]; v[k+11]=p[1]; v[k+12]=f.k; v[k+13]=q.fit.lit||0; k+=N; }
      const b=i*4; ix.set([b,b+1,b+2,b,b+2,b+3],i*6); i++; } } part.z=i*6; D.parts.push(part); });
  gl.bindBuffer(gl.ARRAY_BUFFER,vb); gl.bufferData(gl.ARRAY_BUFFER,v,gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ix,gl.STATIC_DRAW); D.n=L.length; D.tris=nq*2; D.ms=performance.now()-t0; }
/* what to draw: everything but the leaf of the open door and the doors of the building you are in */
function runs(){ const R=[]; let a=0; const cut=(s,e)=>{ if(s>a) R.push([a,s-a]); a=e; }; let z=0; for(const p of D.parts){ if(D.hidden&&D.hidden.has(p.bk)) cut(p.a,p.z); else if(D.dk!=null&&p.dk===D.dk) cut(p.l,p.z); z=p.z; } if(z>a) R.push([a,z-a]); return R; }
/* moved on far enough that other doors are the near ones now */
const moved=()=>D.from&&!POWER&&Math.hypot((S.lng-D.from[0])*83000,(S.lat-D.from[1])*111320)>Q3(0,25,40);
function draw(gl){ if(D.dirty||D.n&&moved()) fill(gl); if(!D.n) return; const T=map.transform, ws=T.worldSize, [ox,oy,mu]=D.o, m=T.projMatrix, sx=mu*ws, X=new Float64Array(16), W=WINDOWS;
  for(let i=0;i<4;i++){ X[i]=m[i]*sx; X[i+4]=-m[i+4]*sx; X[i+8]=m[i+8]; X[i+12]=m[i]*ox*ws+m[i+4]*oy*ws+m[i+12]; }
  gl.useProgram(P); gl.uniformMatrix4fv(loc.uM,false,new Float32Array(X)); gl.uniform3fv(loc.uEye,W.eye(X)); W.light(gl,loc);
  gl.bindBuffer(gl.ARRAY_BUFFER,vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib); let o=0; for(const [n,c] of ATTR){ const a=loc[n]; if(a>=0){ gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a,c,gl.FLOAT,false,N*4,o); } o+=c*4; }
  gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); for(const [s,n] of D.runs||(D.runs=runs())) gl.drawElements(gl.TRIANGLES,n,gl.UNSIGNED_INT,s*4);
  for(const [n] of ATTR) if(loc[n]>=0) gl.disableVertexAttribArray(loc[n]); }
function layer(before){ if(!window.WINDOWS||map.getLayer('door-fit')) return;
  map.addLayer({id:'door-fit',type:'custom',renderingMode:'3d',
    onAdd(m,gl){ try{ const two=typeof WebGL2RenderingContext!=='undefined'&&gl instanceof WebGL2RenderingContext; if(!two&&!gl.getExtension('OES_element_index_uint')) return; P=WINDOWS.program(gl,VS,FS); if(!P) return;
      vb=gl.createBuffer(); ib=gl.createBuffer(); loc={}; for(const [n] of ATTR) loc[n]=gl.getAttribLocation(P,n); for(const n of UNI) loc[n]=gl.getUniformLocation(P,n); D.ok=true; D.dirty=true; }catch(e){ D.ok=false; console.warn('doors',e); } },
    render(gl){ if(!D.ok) return; try{ draw(gl); }catch(e){ D.ok=false; console.warn('doors',e); if(window.ROOFS) ROOFS.redo(); } }},before); }
const again=()=>{ D.runs=null; map.triggerRepaint(); };
/* a door: {at: [lng,lat] of its middle on the wall, u: along the wall, n: outward, fit, dk, bk, e: ground height} */
function set(list){ D.list=list; D.dirty=true; map.triggerRepaint(); }
function hide(keys){ D.hidden=keys&&keys.length?new Set(keys):null; again(); }
function open(dk){ if(D.dk===dk) return; D.dk=dk; again(); }

/* ---------- the leaf that swings (js/enh/walk.js): both faces and the edges, x from the hinge, y up, w wide ---------- */
let MT=null;
function mats(){ if(MT) return MT; const o=new THREE.MeshPhongMaterial({vertexColors:true,emissive:0x1c1c1c,specular:0x2a2a2a,shininess:26});
  /* wood and metal by a number on each corner: the same grain as outside */
  o.onBeforeCompile=s=>{ s.vertexShader='attribute float aM; varying float vM; varying vec2 vL;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n vM=aM; vL=position.xy;');
    s.fragmentShader='varying float vM; varying vec2 vL; float dh(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.55); } float dn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(dh(i),dh(i+vec2(1.,0.)),f.x),mix(dh(i+vec2(0.,1.)),dh(i+vec2(1.,1.)),f.x),f.y); }\n'+
      s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n float dg=vM>1.5?(dn(vec2(vL.x*9.,vL.y*420.))-.5)*.07:vM>.5?(dn(vec2(vL.x*95.,vL.y*3.5))-.5)*.34+(dn(vec2(vL.x*22.+dn(vL*2.)*3.,vL.y*1.1))-.5)*.3:(dn(vec2(vL.x*160.,vL.y*14.))-.5)*.05; diffuseColor.rgb*=1.+dg;')
       .replace('#include <specularmap_fragment>','#include <specularmap_fragment>\n specularStrength*=vM>1.5?3.:1.;'); }; o.customProgramCacheKey=()=>'ydDoor1';
  return MT=[o,new THREE.MeshPhongMaterial({color:0x9db4c6,transparent:true,opacity:.2,depthWrite:false,side:THREE.DoubleSide,specular:0xffffff,shininess:120})]; }
const LEAF=new Map();
/* out: +1 if the leaf's own +z side is the outside of the building when shut, -1 if it is the inside */
function leaf(F,w,h,out){ const k=sig(F)+w.toFixed(2)+h.toFixed(2)+out; let g=LEAF.get(k);
  if(!g){ if(LEAF.size>40){ for(const q of LEAF.values()) q.forEach(b=>b&&b.dispose()); LEAF.clear(); } const T=.0225, Z=Pen(), B=Pen(), c=hex(F.c), mt=F.k==='glass'?M.metal:F.wood?M.wood:M.paint;
    face(Z,F,w,.012,h,T,out<0,false); face(B,F,w,.012,h,T,out>0,false); for(const q of B.Q) Z.Q.push(Object.assign({},q,{p:[1,0,3,2].map(i=>[q.p[i][0],q.p[i][1],-q.p[i][2]])}));
    const y0=.012, y1=y0+h; Z.q([w,y0,T],[w,y0,-T],[w,y1,-T],[w,y1,T],c,mt,.9); Z.q([0,y0,-T],[0,y0,T],[0,y1,T],[0,y1,-T],c,mt,.9); Z.q([0,y1,T],[w,y1,T],[w,y1,-T],[0,y1,-T],c,mt,.9);
    g=[false,true].map(gl=>{ const p=[], n=[], co=[], m=[]; for(const q of Z.Q){ if((q.m===M.glass)!==gl) continue; const nn=normal(q.p); for(const i of [0,1,2,0,2,3]){ p.push(...q.p[i]); n.push(...nn); co.push(q.c[0]*q.k,q.c[1]*q.k,q.c[2]*q.k); m.push(q.m); } }
      if(!p.length) return null; const b=new THREE.BufferGeometry(); b.setAttribute('position',new THREE.Float32BufferAttribute(p,3)); b.setAttribute('normal',new THREE.Float32BufferAttribute(n,3)); if(!gl){ b.setAttribute('color',new THREE.Float32BufferAttribute(co,3)); b.setAttribute('aM',new THREE.Float32BufferAttribute(m,1)); } return b; }); LEAF.set(k,g); }
  const G=new THREE.Group(), T=mats(); g.forEach((b,i)=>{ if(b){ const q=new THREE.Mesh(b,T[i]); if(i) q.renderOrder=2; G.add(q); } }); return G; }

window.DOORFIT={state:D,of,layer:b=>safe('doors',()=>layer(b)),set,hide,open,leaf,made,HW};
})();
