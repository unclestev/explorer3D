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

/* a flat round sticker */
function disc(Z,x,y,z,r,col){ const n=14; for(let j=0;j<n;j++){ const a=j/n*TAU, b=(j+1)/n*TAU, A=[x+Math.cos(a)*r,y+Math.sin(a)*r,z], B=[x+Math.cos(b)*r,y+Math.sin(b)*r,z]; Z.q([x,y,z],A,B,B,col,M.paint); } }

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
  if(F.k==='slide'){ const g=F.sw?[.13,w-.13,h0+.3,h0+H-.12]:[.09,w-.09,h0+.13,h0+H-.1], i=(d,q)=>[g[0]+d,g[1]-d,g[2]+d,g[3]-d,z-q], blk=[.07,.075,.08];                          /* an automatic sliding door: a slim frame, clear glass, two bumper rails, a caution sticker */
    Z.sheet(0,w,h0,h0+H,z,[g],c,M.metal); const e=far?g.concat(z-.004):i(.004,.014); if(!far) Z.ring(i(0,0),i(.004,.014),c,M.metal,.7); if(!F.sw) Z.f(e[0],e[1],e[2],e[3],e[4],[.36,.46,.54],M.glass);   /* a swinging door (F.sw) has no pane drawn up close, so you look through its frame into the room (owner 2026-12-24: "let me see the inside"); clear light glass: from far away the doors were black (owner 2026-12-24) */
    if(F.sw){ Z.box(.11,w-.11,h0+1.0,h0+1.08,z-.012,z+.05,[.74,.76,.78],M.metal); for(const x of [.09,w-.13]) Z.box(x,x+.04,h0+.98,h0+1.1,z-.012,z+.052,blk,M.paint);   /* the silver push bar with black end caps (owner's video 2026-12-24) */
      if(far) return;
      Z.box(.12,w-.12,h0+.02,h0+.15,z-.012,z+.03,[.7,.72,.74],M.metal); Z.box(.03,w-.03,h0+.15,h0+.3,z-.01,z+.034,blk,M.paint); Z.box(.03,w-.03,h0+.84,h0+.93,z-.01,z+.034,blk,M.paint); Z.box(.11,w-.11,h0+.6,h0+.68,z-.012,z+.03,blk,M.paint); Z.box(.11,w-.11,h0+.68,h0+.72,z-.012,z+.034,[.74,.76,.78],M.metal);
      Z.box(0,.19,h0+.1,h0+H-.1,z-.013,z+.034,[.6,.62,.64],M.metal); for(const y of [.2,H-.55]) Z.box(0,.07,h0+y,h0+y+.2,z-.013,z+.05,blk,M.paint); Z.box(w-.2,w-.14,h0+.94,h0+1.14,z-.012,z+.07,blk,M.paint);   /* the brushed-steel hinge post, two black hinge blocks, and the black bracket of the push bar */ }   /* the ribbed silver kick plate and the lower rail with its silver top, as on the video's doors */
    else { for(const [a,b] of [[.84,.93],[.15,.3]]) Z.box(.03,w-.03,h0+a,h0+b,z-.01,z+.022,blk,M.paint); 
    if(!far) Z.box(.1,w-.1,h0+.3,h0+.84,z-.012,z-.004,[.03,.035,.04],M.paint); if(far) return; }   /* the dark lower panel under the push bar, as on the Meijer doors (owner's photo 2026-12-24) */
    Z.box(w-.012,w,h0,h0+H,z,z+.006,blk,M.paint);                                                                                          /* the rubber edge the two leaves meet on */
    if(F.sw){ const sg=inside?-F.sw:F.sw;   /* the back of the door has the other colour: red behind the green one, green behind the red one */
      for(const [y0,y1] of [[1.93,2.08],[1.5,1.62]]) Z.box(.03,.1,h0+y0,h0+y1,z-.013,z+.036,[.95,.82,.1],M.paint); disc(Z,w/2,h0+1.45,z-.011,.105,blk); disc(Z,w/2,h0+1.45,z-.009,.094,hex(sg>0?'#d62a22':'#2fa84f')); if(sg>0) Z.box(w/2-.06,w/2+.06,h0+1.435,h0+1.465,z-.0085,z-.007,[.95,.95,.95],M.paint); else { const ax=w/2; Z.box(ax-.018,ax+.018,h0+1.37,h0+1.47,z-.0085,z-.007,blk,M.paint); for(const [hw,y] of [[.07,1.47],[.045,1.495],[.02,1.52]]) Z.box(ax-hw,ax+hw,h0+y,h0+y+.025,z-.0085,z-.007,blk,M.paint); } return; }   /* the round sticker up on the glass: red with a white bar on the way-out door (no way in), green with a white plus on the way-in door, as in the owner's video but in his colours */   /* the round yellow caution sticker up on the glass and two small ones on the hinge post, as in the owner's video */
    disc(Z,w/2,h0+1.42,z-.011,.105,blk); disc(Z,w/2,h0+1.42,z-.009,.094,hex('#f1d21c')); Z.box(w/2-.011,w/2+.011,h0+1.41,h0+1.475,z-.009,z-.007,blk); Z.box(w/2-.011,w/2+.011,h0+1.37,h0+1.39,z-.009,z-.007,blk);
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

/* ---------- garage doors: four sections, each its own piece so it can roll up ---------- */
function section(Z,F,k,z,far,back){ const W=F.W, h=F.H/4, c=hex(F.c), y0=back?0:k*h, a=y0+.004, b=y0+h-.004, X=W/2, win=F.win&&k===3;
  if(back){ Z.f(-X,X,y0,y0+h,z,c,M.metal,.9); Z.f(-X,X,y0,a,z+.001,c,M.metal,.55); for(const y of [a+.02,b-.05]) Z.box(-X,X,y,y+.03,z,z+.03,c,M.metal,.95); const n=Math.max(3,Math.round(W/.9)); for(let i=0;i<=n;i++){ const x=-X+.03+(W-.06)*i/n; Z.box(x-.03,x+.03,a,b,z,z+.022,c,M.metal,.88); } return; }   /* the inside: steel with its ribs */
  Z.f(-X,X,y0,a,z-.012,c,M.paint,.45); Z.f(-X,X,b,y0+h,z-.012,c,M.paint,.45);                                                               /* the joint */
  if(F.st===2&&!win){ const n=far?1:5; Z.f(-X,X,a,b,z,c,M.paint); if(!far) for(let i=1;i<n;i++){ const y=a+(b-a)*i/n; Z.f(-X,X,y-.006,y+.006,z+.001,c,M.paint,.7); } return; }
  const cols=Math.max(2,Math.round(W/(F.st===1&&!win?1.25:.62))), H=[], m=.075, cw=(W-m)/cols; for(let i=0;i<cols;i++) H.push([-X+m+i*cw,-X+i*cw+cw,a+.085,b-.085]);
  if(far){ Z.f(-X,X,a,b,z,c,M.paint); for(const p of H){ if(win) Z.f(p[0],p[1],p[2],p[3],z+.002,[.1,.13,.16],M.glass); else { Z.f(p[0],p[1],p[2],p[2]+.03,z+.002,c,M.paint,.86); Z.f(p[0],p[1],p[3]-.03,p[3],z+.002,c,M.paint,.86); } } return; }
  Z.sheet(-X,X,a,b,z,H,c,M.paint); for(const p of H){ if(win){ lite(Z,p,z,c,M.paint,1,1); continue; } const i=(d,o)=>[p[0]+d,p[1]-d,p[2]+d,p[3]-d,z-o]; Z.ring(i(0,0),i(.014,.012),c,M.paint,.78); Z.ring(i(.014,.012),i(.05,.002),c,M.paint,.97); const e=i(.05,.002); Z.f(e[0],e[1],e[2],e[3],e[4],c,M.paint,1.02); } }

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
  if(F.k==='gar'){ const X=F.W/2, H=F.H, D=.1; Z.f(-X-.01,X+.01,0,.02,.075,[.08,.08,.08],M.paint);                                         /* the rubber along the floor */
    for(const s of [-1,1]){ const x0=Math.min(s*X,s*(X+.13)), x1=Math.max(s*X,s*(X+.13)); Z.box(x0,x1,0,H,0,D,c); if(!far) Z.box(Math.min(s*(X+.1),s*(X+.145)),Math.max(s*(X+.1),s*(X+.145)),0,H+.01,0,D+.02,c); }
    Z.box(-X-.13,X+.13,H,H+.14,0,D+.01,c); if(!far) Z.box(-X-.17,X+.17,H+.14,H+.18,0,D+.05,c); return; }
  if(F.k==='slide'){ const a=F.W/2, l=-a-(F.sl||0), r=a+(F.sr||0), dk=[.1,.13,.16], blk=[.07,.075,.08], h=2.12;
    Z.f(-a,a,0,h,.083,dk,M.glass);                                                                                                          /* the store behind, seen from too far off for its room to be there */
    Z.box(l-.06,r+.06,h,h+.24,.08,.24,c,M.metal); Z.f(l-.06,r+.06,h+.02,h+.03,.2405,c,M.metal,.6);                                           /* the case the motor and the track are in */
    Z.box(l-.06,r+.06,h+.46,h+.5,.08,.2,c,M.metal); Z.f(l,r,h+.24,h+.46,.1,dk,M.glass); for(const x of [l-.03,0,r+.03]) Z.box(x-.03,x+.03,h+.24,h+.46,.08,.18,c,M.metal);
    Z.box(l-.06,r+.06,0,.012,.08,.25,[.5,.51,.52],M.metal);                                                                                  /* the track in the floor */
    for(const x of [-a,a]) Z.box(x-.03,x+.03,0,h,.16,.215,c,M.metal);
    for(const [x0,x1] of [[l,-a],[a,r]]) if(x1-x0>.2){ const g=[x0+.06,x1-.06,.2,h-.07]; Z.sheet(x0,x1,0,h,.2,[g],c,M.metal); Z.f(g[0],g[1],g[2],g[3],.185,dk,M.glass); Z.box(x0+.03,x1-.03,.84,.93,.19,.222,blk); }    /* the fixed panes the leaves slide behind */
    Z.box(-.17,.17,h+.03,h+.13,.24,.31,blk); if(!far){ Z.f(-.13,.05,h+.05,h+.11,.3115,[.22,.03,.05],M.glass); Z.q([-.15,h+.03,.24],[.15,h+.03,.24],[.15,h+.03,.31],[-.15,h+.03,.31],[.2,.05,.07],M.glass); }   /* the sensor */
    return; }
  /* a metal frame: jambs, a bar between the doors and the glass over them */
  const a=F.hw||HW.glass, X=a+.08, top=2.12, H=2.47, z0=.04, z1=.17; for(const s of [-1,1]) Z.box(Math.min(s*a,s*X),Math.max(s*a,s*X),0,H,z0,z1,c,M.metal); Z.box(-a,a,top,top+.06,z0,z1,c,M.metal); Z.box(-a,a,H-.06,H,z0,z1,c,M.metal);
  if(F.k==='glass'){ Z.f(-a,a,top+.06,H-.06,.115,[.1,.13,.16],M.glass); Z.box(-.02,.02,top+.06,H-.06,.115,z1-.01,c,M.metal); } else Z.f(-a,a,top+.06,H-.06,.12,hex(F.c),M.paint,.95);
  if(far) return; Z.box(-a,a,0,.014,z0,z1+.03,[.55,.56,.57],M.metal);                                                                      /* the threshold */
  if(F.k==='glass') for(const s of [-1,1]) Z.box(s*a/2-.13,s*a/2+.13,top-.075,top-.02,.13,.185,c,M.metal,.9); }                               /* the closers */
/* the shut leaves of a door, seen from outside */
function leaves(Z,F,far){ if(F.k==='house'){ const w=.97; put(Z,-w/2,0,p=>face(p,F,w,F.step?F.step+.022:.022,2.085-(F.step||0),.05,false,far)); return; }
  if(F.k==='gar'){ for(let k=0;k<4;k++) section(Z,F,k,.075,far); return; }
  if(F.k==='slide'){ const w=F.W/2-.004; for(const s of [0,1]){ const n=Z.Q.length; put(Z,s?F.W/2:-F.W/2,s,p=>face(p,F,w,.014,2.1,.125,false,far)); for(let i=n;i<Z.Q.length;i++) Z.Q[i].i=s?1:-1; }
    if(!far){ Z.f(.08,.13,2.195,2.215,.312,[.95,.12,.1],M.paint,1.6); Z.Q[Z.Q.length-1].led=1; } return; }                                      /* the sensor's little light: red, green while it sees somebody */
  const h=F.hw||HW.glass, w=h-.01; for(const s of [0,1]) put(Z,s?h-.003:-h+.003,s,p=>face(p,F,w,.014,2.1,.14,false,far)); }
/* a leaf set at x (its hinge); m: mirrored, hinged on the right */
function put(Z,x,m,fn){ const p=Pen(); fn(p); for(const q of p.Q){ const P=q.p.map(v=>[m?x-v[0]:x+v[0],v[1],v[2]]); Z.Q.push(Object.assign({},q,{p:m?[P[1],P[0],P[3],P[2]]:P})); } }
const normal=p=>{ const a=p[0], b=p[1], d=p[2], e=p[3], u=[d[0]-a[0],d[1]-a[1],d[2]-a[2]], v=[e[0]-b[0],e[1]-b[1],e[2]-b[2]], n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]], L=Math.hypot(...n)||1; return n.map(q=>q/L); };
/* the same design in the same colours is worked out once */
const MADE=new Map(); const sig=(F,far)=>[F.k,F.st,F.c,F.tc,F.tr,F.m,F.step,F.side?1:0,far?1:0,F.W?F.W.toFixed(2):'',F.H||'',F.hw||'',F.sl||'',F.sr||'',F.win?1:'',F.blind?1:'',F.sw||''].join();
function made(F,far){ const k=sig(F,far); let m=MADE.get(k); if(m) return m; if(MADE.size>400) MADE.clear(); const a=Pen(), b=Pen(); trim(a,F,far); leaves(b,F,far); const N=q=>{ q.n=normal(q.p); return q; }; m={trim:a.Q.map(N),leaf:b.Q.map(N)}; MADE.set(k,m); return m; }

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
const D={ok:false,list:[],n:0,tris:0,ms:0,hidden:null,dk:null,dirty:false,extra:{},mov:[],mk:'',o:null,runs:null,parts:[]}; let P=null, vb=null, ib=null, vb2=null, ib2=null, dynN=0, loc=null;
const N=14, ATTR=[['aP',3],['aN',3],['aC',4],['aU',4]], UNI=['uM','uEye','uLP','uLC','uLI','uK','uGl','uLow','uSky','uHor','uSun'];
const NEAR=()=>POWER?0:Q3(0,90,170), FULL=()=>Q3(0,60,140);           /* metres and how many get every detail; the rest a plainer one */
/* the buildings' doors, and the ones other modules look after (big stores, schools) */
const all=()=>{ let L=D.list; for(const k in D.extra) L=L.concat(D.extra[k]); return L; };
/* the ground under a door: given (e), or asked for here, as the map does for its own blocks */
function ground(q){ if(q.e!=null) return q.e; if(!map.terrain) return 0; if(q._e==null){ const e=map.queryTerrainElevation(q.at); if(e==null){ D.late=performance.now()+2000; return 0; } q._e=e+(map.transform.elevation||0); } return q._e; }
/* a door that moves, o open: a sliding leaf goes aside, garage sections go up and stop at the top of the opening */
function posed(p,f,F,o){ if(F.k==='slide'&&F.sw){ const xh=f.i*F.W/2, d=p[0]-xh, a=o*(F.sw>0?1.5:1.25), ca=Math.cos(a), sa=Math.sin(a); return [xh+d*ca,p[1],p[2]+Math.abs(d)*sa*F.sw]; }   /* a swinging leaf turns about its jamb, out (+1) or in (-1) */
  if(F.k==='slide') return f.i?[p[0]+f.i*o*(F.W/2-.06),p[1],p[2]]:p; return [p[0],Math.min(F.H,p[1]+o*(F.H-.12)),p[2]]; }
const GREEN=[.1,.95,.3];
function buffer(nq){ return {v:new Float32Array(nq*4*N),ix:new Uint32Array(nq*6),k:0,i:0}; }
function write(B,q,set,mv){ const A=maplibregl.MercatorCoordinate.fromLngLat(q.at), [X0,Y0,mu]=D.o, ox=(A.x-X0)/mu, oy=(Y0-A.y)/mu, e=ground(q), [ux,uy]=q.u, [nx,ny]=q.n, v=B.v, z0=q.z||0;
  for(const f of set){ const n=f.n, c=mv&&f.led?GREEN:f.c; let k=B.k;
    for(let p of f.p){ if(mv) p=posed(p,f,q.fit,mv); const z=p[2]+z0; v[k]=ox+ux*p[0]+nx*z; v[k+1]=oy+uy*p[0]+ny*z; v[k+2]=p[1]+e; v[k+3]=ux*n[0]+nx*n[2]; v[k+4]=uy*n[0]+ny*n[2]; v[k+5]=n[1]; v[k+6]=c[0]; v[k+7]=c[1]; v[k+8]=c[2]; v[k+9]=f.m; v[k+10]=p[0]+p[2]; v[k+11]=p[1]; v[k+12]=f.k; v[k+13]=q.fit.lit||0; k+=N; }
    const b=B.i*4; B.ix.set([b,b+1,b+2,b,b+2,b+3],B.i*6); B.k=k; B.i++; } }
function send(gl,a,b,B){ gl.bindBuffer(gl.ARRAY_BUFFER,a); gl.bufferData(gl.ARRAY_BUFFER,B.v,gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,b); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,B.ix,gl.STATIC_DRAW); }
function fill(gl){ const t0=performance.now(); D.dirty=false; D.late=0; D.runs=null; D.parts=[]; D.mov=[]; D.mk=''; dynN=0; D.n=0; D.tris=0; const L=all(); if(!L.length) return;
  const o=maplibregl.MercatorCoordinate.fromLngLat(L[0].at), kx=111320*Math.cos(S.lat*Math.PI/180); D.o=[o.x,o.y,o.meterInMercatorCoordinateUnits()]; D.from=[S.lng,S.lat]; D.ter=!!map.terrain;
  const lim=NEAR(), full=new Set(); let nf=0, ng=0; const mf=FULL(), mg=Q3(0,16,36);
  for(const [d,i] of L.map((q,i)=>[Math.hypot((q.at[0]-S.lng)*kx,(q.at[1]-S.lat)*111320),i]).filter(q=>q[0]<lim).sort((a,b)=>a[0]-b[0])){ if(L[i].fit.k==='gar'){ if(d<lim*.5&&ng<mg){ ng++; full.add(i); } } else if(nf<mf){ nf++; full.add(i); } }   /* a garage door is the big one: full detail for the nearest only */
  const G=L.map((q,i)=>made(q.fit,!full.has(i))); let nq=0; for(const g of G) nq+=g.trim.length+g.leaf.length; const B=buffer(nq);
  L.forEach((q,li)=>{ const g=G[li], part={dk:q.dk,bk:q.bk,a:B.i*6,q,g}; write(B,q,g.trim); part.l=B.i*6; write(B,q,g.leaf); part.z=B.i*6; D.parts.push(part); if(q.mv) D.mov.push(part); });
  send(gl,vb,ib,B); D.n=L.length; D.tris=nq*2; D.ms=performance.now()-t0; }
/* the doors on the move, or standing open: put where they are now, in a small buffer of their own */
function movers(gl){ let k='', nq=0; const on=[]; for(const p of D.mov){ const o=p.o=p.q.mv()||0; if(o>.001&&!(D.hidden&&D.hidden.has(p.bk))){ k+=p.a+':'+o.toFixed(3)+';'; nq+=p.g.leaf.length; on.push(p); } } if(k===D.mk) return; D.mk=k; D.runs=null; dynN=nq*6; if(!nq) return;
  const B=buffer(nq); for(const p of on) write(B,p.q,p.g.leaf,p.o); send(gl,vb2,ib2,B); }
/* what to draw: everything but the leaf of the open door and the doors of the building you are in */
function runs(){ const R=[]; let a=0; const cut=(s,e)=>{ if(s>a) R.push([a,s-a]); a=e; }; let z=0; for(const p of D.parts){ if(D.hidden&&D.hidden.has(p.bk)) cut(p.a,p.z); else if(p.q.mv?p.o>.001:D.dk!=null&&p.dk===D.dk) cut(p.l,p.z); z=p.z; } if(z>a) R.push([a,z-a]); return R; }
/* moved on far enough that other doors are the near ones now */
const moved=()=>D.from&&!POWER&&Math.hypot((S.lng-D.from[0])*83000,(S.lat-D.from[1])*111320)>Q3(0,25,40);
function draw(gl){ if(D.dirty||D.n&&(moved()||D.ter!==!!map.terrain||D.late&&performance.now()>D.late)){ if(D.ter!==!!map.terrain) for(const q of all()) q._e=null; fill(gl); } if(!D.n) return; movers(gl); const T=map.transform, ws=T.worldSize, [ox,oy,mu]=D.o, m=T.projMatrix, sx=mu*ws, X=new Float64Array(16), W=WINDOWS;
  for(let i=0;i<4;i++){ X[i]=m[i]*sx; X[i+4]=-m[i+4]*sx; X[i+8]=m[i+8]; X[i+12]=m[i]*ox*ws+m[i+4]*oy*ws+m[i+12]; }
  gl.useProgram(P); gl.uniformMatrix4fv(loc.uM,false,new Float32Array(X)); gl.uniform3fv(loc.uEye,W.eye(X)); W.light(gl,loc);
  gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND);
  const pass=(a,b,R)=>{ gl.bindBuffer(gl.ARRAY_BUFFER,a); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,b); let o=0; for(const [n,c] of ATTR){ const l=loc[n]; if(l>=0){ gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l,c,gl.FLOAT,false,N*4,o); } o+=c*4; } for(const [s,n] of R) gl.drawElements(gl.TRIANGLES,n,gl.UNSIGNED_INT,s*4); };
  pass(vb,ib,D.runs||(D.runs=runs())); if(dynN) pass(vb2,ib2,[[0,dynN]]);
  for(const [n] of ATTR) if(loc[n]>=0) gl.disableVertexAttribArray(loc[n]); }
function layer(before){ if(!window.WINDOWS||map.getLayer('door-fit')) return;
  map.addLayer({id:'door-fit',type:'custom',renderingMode:'3d',
    onAdd(m,gl){ try{ const two=typeof WebGL2RenderingContext!=='undefined'&&gl instanceof WebGL2RenderingContext; if(!two&&!gl.getExtension('OES_element_index_uint')) return; P=WINDOWS.program(gl,VS,FS); if(!P) return;
      vb=gl.createBuffer(); ib=gl.createBuffer(); vb2=gl.createBuffer(); ib2=gl.createBuffer(); loc={}; for(const [n] of ATTR) loc[n]=gl.getAttribLocation(P,n); for(const n of UNI) loc[n]=gl.getUniformLocation(P,n); D.ok=true; D.dirty=true; }catch(e){ D.ok=false; console.warn('doors',e); } },
    render(gl){ if(!D.ok) return; try{ draw(gl); }catch(e){ D.ok=false; console.warn('doors',e); if(window.ROOFS) ROOFS.redo(); } }},before); }
const again=()=>{ D.runs=null; map.triggerRepaint(); };
/* a door: {at: [lng,lat] of its middle on the wall, u: along the wall, n: outward, fit, dk, bk, e: ground height;
   mv: how far open it is now (0..1), for the doors that slide or roll; z: metres further out; name: whose list this is (none: the buildings') */
function set(list,name){ if(name) D.extra[name]=list; else D.list=list; D.dirty=true; map.triggerRepaint(); }
function hide(keys){ D.hidden=keys&&keys.length?new Set(keys.map(k=>/^trj-school/.test(k)?'trj-school':k)):null; D.mk='-'; again(); }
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
/* shapes -> [solid, glass] geometries */
function geos(Z){ return [false,true].map(gl=>{ const p=[], n=[], co=[], m=[]; for(const q of Z.Q){ if((q.m===M.glass)!==gl) continue; const nn=normal(q.p); for(const i of [0,1,2,0,2,3]){ p.push(...q.p[i]); n.push(...nn); co.push(q.c[0]*q.k,q.c[1]*q.k,q.c[2]*q.k); m.push(q.m); } }
  if(!p.length) return null; const b=new THREE.BufferGeometry(); b.setAttribute('position',new THREE.Float32BufferAttribute(p,3)); b.setAttribute('normal',new THREE.Float32BufferAttribute(n,3)); if(!gl){ b.setAttribute('color',new THREE.Float32BufferAttribute(co,3)); b.setAttribute('aM',new THREE.Float32BufferAttribute(m,1)); } return b; }); }
const meshes=g=>{ const G=new THREE.Group(), T=mats(); g.forEach((b,i)=>{ if(b){ const q=new THREE.Mesh(b,T[i]); if(i) q.renderOrder=2; G.add(q); } }); return G; };
const flip=B=>B.Q.map(q=>Object.assign({},q,{p:[1,0,3,2].map(i=>[q.p[i][0],q.p[i][1],-q.p[i][2]])}));
/* what the map's light makes of a wall-coloured face looking (nx,ny), as in the shader above: a garage door's outer face is seen by daylight, not by the room's lamps */
function daylight(c,nx,ny){ const L=map.style&&map.style.light&&map.style.light.properties; if(!L) return [1,1,1]; const lp=L.get('position'), lc=L.get('color'), I=L.get('intensity'), v=c[0]*.2126+c[1]*.7152+c[2]*.0722+.03, t=Math.max(0,Math.min(1,nx*lp.x-ny*lp.y)), a=1-I, d=a+(Math.max(1-v+I,1)-a)*t;
  return [lc.r,lc.g,lc.b].map((l,i)=>Math.min(1,Math.max((c[i]+.03)*d*l,.3*(1-l)))/Math.max(.02,c[i])); }
/* a garage door for the room behind it: +z outside, x from its middle; pose(o) rolls it up its track and back under the ceiling (r: the bend) */
function garage(F,r){ const h=F.H/4, G=new THREE.Group(), S4=[], skin=new THREE.MeshBasicMaterial({vertexColors:true});
  for(let k=0;k<4;k++){ const Z=Pen(), B=Pen(), A=Pen(); section(A,F,k,.02,false); for(const q of A.Q) Z.Q.push(Object.assign({},q,{p:q.p.map(v=>[v[0],v[1]-k*h,v[2]])})); section(B,F,k,.02,false,true); B.Q=flip(B); const m=meshes(geos(B)), g=geos(Z); G.add(m); S4.push(m);
    if(g[0]) m.add(new THREE.Mesh(g[0],skin)); if(g[1]) m.add(meshes([null,g[1]])); }
  const at=s=>{ const a=(s-F.H)/r; if(a<=0) return [s,0]; if(a<Math.PI/2) return [F.H+r*Math.sin(a),-r+r*Math.cos(a)]; return [F.H+r,-r-(s-F.H-r*Math.PI/2)]; };
  return {g:G,light:(nx,ny)=>skin.color.setRGB(...daylight(hex(F.c),nx,ny)),pose:o=>S4.forEach((m,k)=>{ const s=k*h+o*(F.H-.12), a=at(s), b=at(s+h); m.position.set(0,a[0],a[1]); m.rotation.x=Math.atan2(b[1]-a[1],b[0]-a[0]); })}; }
/* out: +1 if the leaf's own +z side is the outside of the building when shut, -1 if it is the inside */
function leaf(F,w,h,out){ const k=sig(F)+w.toFixed(2)+h.toFixed(2)+out; let g=LEAF.get(k);
  if(!g){ if(LEAF.size>40){ for(const q of LEAF.values()) q.forEach(b=>b&&b.dispose()); LEAF.clear(); } const T=.0225, Z=Pen(), B=Pen(), c=hex(F.c), mt=F.k==='glass'||F.k==='slide'?M.metal:F.wood?M.wood:M.paint;
    face(Z,F,w,.012,h,T,out<0,false); face(B,F,w,.012,h,T,out>0,false); for(const q of B.Q) Z.Q.push(Object.assign({},q,{p:[1,0,3,2].map(i=>[q.p[i][0],q.p[i][1],-q.p[i][2]])}));
    const y0=.012, y1=y0+h; Z.q([w,y0,T],[w,y0,-T],[w,y1,-T],[w,y1,T],c,mt,.9); Z.q([0,y0,-T],[0,y0,T],[0,y1,T],[0,y1,-T],c,mt,.9); Z.q([0,y1,T],[w,y1,T],[w,y1,-T],[0,y1,-T],c,mt,.9);
    if(F.blind) for(const q of Z.Q) if(q.m===M.glass){ q.m=M.paint; q.c=[.5,.55,.58]; q.k=1; }                                                /* frosted: a door between two rooms */
    g=geos(Z); LEAF.set(k,g); }
  return meshes(g); }

window.DOORFIT={state:D,of,layer:b=>safe('doors',()=>layer(b)),set,hide,open,leaf,garage,made,HW};
})();
