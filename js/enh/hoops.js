/* Shooting baskets in the school gyms (owner 2026-12-15: "add the ability to shoot baskets in the gyms where basketball hoops
   exist... a cart of basketballs that you can grab to shoot. count the baskets on the scoreboard and count properly for 2s
   and 3s. make the shooting motion look smooth and accurate").
   js/enh/walk.js gymDecor lays the court and hangs the hoops and the scoreboard, then calls HOOPGAME.build. Walk to the cart,
   GRAB a ball, face a basket, hold SHOOT and let go in the green. Real sizes: size 7 ball (24 cm), 46 cm rim at 3.05 m,
   1.8 x 1.05 m board. A shot is worth 3 when your feet are outside the painted three-point line as you let go (on the line
   is 2, as in the rules). The ball flies under gravity and bounces off the rim, the board, the walls and the floor; it counts
   when it drops down through the ring. Facing within 12 degrees of a basket, your aim is nudged most of the way to it (the
   arrow keys can't aim to a degree); how far it goes is all your release.
   window.HOOPGAME = {build, points, line, state} */
(()=>{
'use strict';
const {clamp,ease,mix,pingpong,sfx}=PLAY;
const BR=.12, RIM=.23, TUBE=.016, G=9.81, SWEET=.7, NBALL=6;
const SCORES=new Map();                                        /* building key -> {pts, two, three, shots}: kept while you play */
let C=null;                                                    /* the gym you're in */
const inP=(p,x,y)=>{ let c=false; for(let i=0,j=p.length-1;i<p.length;j=i++){ const a=p[i],b=p[j]; if(((a[1]>y)!==(b[1]>y))&&(x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])) c=!c; } return c; };

/* ---------- the three-point line: 19 ft 9 in from the middle of the ring (high school), smaller only in a gym too small for it */
const line=(CL,CW)=>Math.max(1.5,Math.min(6.02,CW/2-.45,CL/2-2));
/* 2 or 3 for feet at (x, y), shooting at end e: inside the arc round the ring, or between the straight lines behind it = 2 */
function points(court,e,x,y){ const {cx,cy,ang,CL,R3}=court, ux=Math.cos(ang), uy=Math.sin(ang), dx=x-cx, dy=y-cy, s=dx*ux+dy*uy, l=-dx*uy+dy*ux;
  const a=(e*(CL/2-1.65)-s)*e;                                  /* how far out from the ring toward half court */
  return (a>=0?Math.hypot(a,l):Math.abs(l))<=R3+.03?2:3; }

/* a basket's worth from (x, y): end baskets use the painted line; a side basket the same radius round its ring */
function pts(h,x,y){ return h.side?(Math.hypot(x-h.x,y-h.y)<=C.court.R3+.03?2:3):points(C.court,h.e,x,y); }

/* A real ball's lines: the equator, one great circle round the other way, and a closed curve round each side. The shop's name sits in
   the big panel inside one of those curves (owner 2026-12-21: "JJ Sporting Goods"). Drawn once, point by point on the sphere. */
const LOGO=(()=>{ const n=(x,y,z)=>{ const L=Math.hypot(x,y,z); return [x/L,y/L,z/L]; }, c=n(1,.4,0), r=[0,0,-1], u=[r[1]*c[2]-r[2]*c[1], r[2]*c[0]-r[0]*c[2], r[0]*c[1]-r[1]*c[0]];
  return {c,r,u:[-u[0],-u[1],-u[2]]}; })();
let BTEX=null;
function ballTex(){ if(BTEX) return BTEX; const W=1024, H=512;
  const t=document.createElement('canvas'); t.width=512; t.height=200; const q=t.getContext('2d'); q.fillStyle='#fff'; q.textAlign='center'; q.textBaseline='middle';
  q.font='italic 900 112px Arial, sans-serif'; q.fillText('JJ',256,64); q.font='bold 50px Arial, sans-serif'; q.fillText('SPORTING GOODS',256,156,500);
  const ink=q.getImageData(0,0,512,200).data;
  const c=document.createElement('canvas'); c.width=W; c.height=H; const x=c.getContext('2d'), im=x.createImageData(W,H), d=im.data;
  let seed=7; const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const grain=new Float32Array(W*H); for(let i=0;i<W*H;i++) grain[i]=rnd()<.2?.86+rnd()*.07:.97+rnd()*.06;      /* pebbled leather */
  /* a sphere's picture pinches at its two poles: keep them in blank panels, off every seam (the geometry is turned back to match, ballShape) */
  const turn=new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(.92,-.39,0).normalize())), e=turn.elements;
  for(let py=0;py<H;py++){ const th=(py+.5)/H*Math.PI, st=Math.sin(th), Y=Math.cos(th);
    for(let px=0;px<W;px++){ const ph=(px+.5)/W*Math.PI*2, gx0=-Math.cos(ph)*st, gz0=Math.sin(ph)*st, X=e[0]*gx0+e[4]*Y+e[8]*gz0, BY=e[1]*gx0+e[5]*Y+e[9]*gz0, Z=e[2]*gx0+e[6]*Y+e[10]*gz0, i=(py*W+px)*4, g=grain[py*W+px];
      /* angle from the nearest seam: the two great circles, and |x| = .27 + 1.05 y² (fitted to a photo of a real ball: the curve comes
         within 16° of one circle where it crosses the other, and swings out to 48°) */
      const gy=Math.abs(BY), gx=Math.abs(X), f=Math.abs(X)-.27-1.05*BY*BY, dx=Math.sign(X)||1, dy=-2.1*BY, along=dx*X+dy*BY, len=Math.hypot(dx-along*X,dy-along*BY,along*Z)||1;
      const near=Math.min(gy,gx,Math.abs(f)/len), seam=Math.max(0,Math.min(1,(.024-near)/.006));
      let R=206*g, G=92*g, B=32*g;
      const dc=X*LOGO.c[0]+BY*LOGO.c[1]+Z*LOGO.c[2];
      if(dc>.45){ const a=(X*LOGO.r[0]+BY*LOGO.r[1]+Z*LOGO.r[2])/dc, b=(X*LOGO.u[0]+BY*LOGO.u[1]+Z*LOGO.u[2])/dc, tx=Math.round(256+a/.62*256), ty=Math.round(100-b/.62*256);
        if(tx>=0&&tx<512&&ty>=0&&ty<200){ const k=ink[(ty*512+tx)*4+3]/255; R+=(24-R)*k; G+=(14-G)*k; B+=(8-B)*k; } }
      d[i]=R+(26-R)*seam; d[i+1]=G+(16-G)*seam; d[i+2]=B+(11-B)*seam; d[i+3]=255; } }
  x.putImageData(im,0,0); BTEX=new THREE.CanvasTexture(c); BTEX.anisotropy=4; BTEX.turn=turn; return BTEX; }
const ballShape=(r,w,h)=>new THREE.SphereGeometry(r,w,h).applyMatrix4(ballTex().turn);
/* turn the ball so the lettering faces your eyes, a little above the hands */
function showName(m,at){ const toEye=new THREE.Vector3(-at[0],-at[1],-at[2]).normalize().add(new THREE.Vector3(-.12,.42,0)).normalize();
  const up=new THREE.Vector3(0,1,0).addScaledVector(toEye,-toEye.y).normalize(), right=new THREE.Vector3().crossVectors(up,toEye);
  const want=new THREE.Matrix4().makeBasis(right,up,toEye), mine=new THREE.Matrix4().makeBasis(new THREE.Vector3(...LOGO.r),new THREE.Vector3(...LOGO.u),new THREE.Vector3(...LOGO.c));
  m.quaternion.setFromRotationMatrix(want.multiply(mine.transpose())); }

/* ---------- the scoreboard on the wall ---------- */
const fmt=t=>{ t=Math.max(0,Math.ceil(t)); return String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0'); };
function paintBoard(){ if(!C||!C.board) return; const {canvas,tex}=C.board, x=canvas.getContext('2d'), s=C.score, n=v=>String(v).padStart(2,'0'), up=s.left<=0&&s.over, blink=up&&Math.floor(C.t*2)%2===0;
  x.fillStyle='#0c0d10'; x.fillRect(0,0,320,128); x.textBaseline='alphabetic';
  x.fillStyle='#e8a43a'; x.font='bold 22px monospace'; x.textAlign='left'; x.fillText('TIME',14,44);
  x.fillStyle=blink?'#2a0d08':(s.run?'#5aff7a':'#ff5a36'); x.font='bold 56px monospace'; x.textAlign='right'; x.fillText(fmt(s.left),306,54);
  x.fillStyle='#2a2d34'; x.fillRect(14,64,292,2);
  x.fillStyle='#e8a43a'; x.font='bold 22px monospace'; x.textAlign='left'; x.fillText('SCORE',14,100);
  x.fillStyle='#ff5a36'; x.font='bold 46px monospace'; x.textAlign='right'; x.fillText(n(s.pts),306,102);
  x.fillStyle='#9aa0aa'; x.font='bold 17px monospace'; x.textAlign='center'; x.fillText('2PT '+n(s.two)+'  3PT '+n(s.three)+'  SHOTS '+n(s.shots),160,124);
  tex.needsUpdate=true; C.shown=fmt(s.left)+(blink?'b':'')+(s.run?'r':''); }
/* the game clock (owner 2026-12-19): counts down while it runs, buzzes at 00:00 */
function clockTick(dt){ const s=C.score; if(!s.run) return;
  s.left-=dt; if(s.left<=0){ s.left=0; s.run=false; s.over=true; C.msg='⏱ Time!'; C.msgT=4; if(PLAY.sfx.buzzer) PLAY.sfx.buzzer(); paintBoard(); } }
function clockSet(m){ const s=C.score; s.set=clamp(Math.round((s.set||600)/60+m),1,60)*60; if(!s.run){ s.left=s.set; s.over=false; } paintBoard(); }
function clockGo(){ const s=C.score; if(s.run){ s.run=false; } else { if(s.left<=0){ s.left=s.set; } s.over=false; s.run=true; } paintBoard(); }
function clockReset(){ const s=C.score; s.run=false; s.over=false; s.left=s.set; paintBoard(); }

/* ---------- the cart: a rolling two-tier rack ---------- */
function cart(g,x,y,ang,ballGeo,ballMat){
  const c=new THREE.Group(); c.position.set(x,0,-y); c.rotation.y=ang; g.add(c);
  const steel=new THREE.MeshLambertMaterial({color:0x9aa2ac,emissive:0x22262c}), black=new THREE.MeshLambertMaterial({color:0x16181b,emissive:0x050506});
  const box=(w,h,d,px,py,pz,m)=>{ const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m||steel); b.position.set(px,py,pz); c.add(b); };
  for(const sx of [-.45,.45]) for(const sz of [-.2,.2]){ box(.035,.9,.035,sx,.53,sz); const w=new THREE.Mesh(new THREE.CylinderGeometry(.055,.055,.035,10),black); w.rotation.x=Math.PI/2; w.position.set(sx,.055,sz); c.add(w); }
  for(const sh of [.38,.74]){ for(const sz of [-.09,.09]) box(.9,.025,.025,0,sh,sz); for(const sz of [-.2,.2]) box(.9,.025,.025,0,sh+.11,sz); for(const sx of [-.45,.45]) box(.025,.025,.4,sx,sh+.11,0); }
  const balls=[];
  for(let i=0;i<NBALL;i++){ const m=new THREE.Mesh(ballGeo,ballMat); m.position.set(-.3+(i%3)*.3,(i<3?.74:.38)+.105,0); m.rotation.set(i*1.3,i*2.1,i*.7); c.add(m); balls.push(m); }
  return {group:c,balls,x,y,ang}; }

/* a clear spot for the cart: beside the court, on the longest wall's side first, away from the doors */
function cartSpot(r,court){ const {cx,cy,ang,CL,CW}=court, ux=Math.cos(ang), uy=Math.sin(ang);
  for(const side of [-1,1]) for(const s of [2.2,-2.2,4.5,-4.5,0]) for(const inset of [.75,1.6]){ const l=side*(CW/2-inset), x=cx+ux*s-uy*l, y=cy+uy*s+ux*l;
    if(Math.abs(s)>CL/2-2) continue;
    if(![[0,0],[.8,0],[-.8,0],[0,.8],[0,-.8]].every(q=>inP(r.p,x+q[0],y+q[1]))) continue;
    if((r.doors||[]).some(d=>Math.hypot((d.x0+d.x1)/2-x,(d.y0+d.y1)/2-y)<4.2)) continue;
    return [x,y]; }
  return [cx,cy]; }

function build(g,r,o){
  drop(); if(!o||!o.court||!o.hoops) return;
  const court=o.court, ballGeo=ballShape(BR,32,24), ballMat=new THREE.MeshLambertMaterial({map:ballTex(),emissive:0x2a1406});
  const at=cartSpot(r,court), K=cart(g,at[0],at[1],court.ang,ballGeo,ballMat);
  let score=SCORES.get(r.key); if(!score){ score={pts:0,two:0,three:0,shots:0,set:600,left:600,run:false,over:false}; SCORES.set(r.key,score); }
  const ux=Math.cos(court.ang), uy=Math.sin(court.ang);
  /* the two baskets, in room coordinates; lift follows the winch (the hoops hang up high until lowered) */
  const hoops=o.hoops.list.map((h,i)=>{ const e=h.e!=null?h.e:(i?1:-1), ax=h.ax||[ux,uy], bx=h.H.position.x, by=-h.H.position.z; return {e,ax,side:!!h.side,H:h.H,bx,by,x:bx-ax[0]*.45*e,y:by-ax[1]*.45*e}; });   /* the side baskets point across the court */
  const view=new THREE.Group(), A=PLAY.arms(.72), held=new THREE.Mesh(ballGeo,ballMat); held.scale.setScalar(1); held.renderOrder=2; /* real size 7 */ view.add(held,A.group); view.visible=false; g.add(view); PLAY.draw(view); held.renderOrder=2;
  C={key:r.key,r,g,court,hoops,winch:o.hoops,HC:o.HC,board:o.board,score,cart:K,ballGeo,ballMat,view,A,held,flying:[],st:'none',t:0,q:0,du:0,dw:0,back:null,pos:[.04,-.40,-.50],told:false,pitch0:null,msg:'',msgT:0};
  PLAY.draw(K.group); paintBoard(); }
function drop(){ if(C&&C.A&&C.A.drop) C.A.drop(); C=null; }
function leave(){ if(!C) return; C.st='none'; C.view.visible=false; C.live=false; }
/* SHOOT is yours while a ball is in your hands, on its way back, or at your feet: walk.js doesn't jump then */
const busy=()=>!!(C&&C.live&&C.me&&(C.st!=='none'||nearCart(C.me)||looseNear(C.me)||C.flying.some(b=>b.mine)));

/* ---------- picking up and putting back ---------- */
const nearCart=me=>Math.hypot(me.x-C.cart.x,me.y-C.cart.y)<1.6;
const looseNear=me=>C.flying.find(b=>b.rest>.3&&Math.hypot(b.p.x-me.x,-b.p.z-me.y)<1.1);
function grab(){ if(!C||!C.me||C.st!=='none') return false; const me=C.me, loose=looseNear(me);
  if(loose){ C.g.remove(loose.m); C.flying.splice(C.flying.indexOf(loose),1); }
  else if(nearCart(me)){ const m=C.cart.balls.find(b=>b.visible); if(!m) return false; m.visible=false; }
  else return false;
  C.st='hold'; C.t=0; C.dw=0; C.pos=[.04,-.17,-.49]; C.view.visible=true; C.held.visible=true;
  if(!C.winch.list.some(q=>q.t>.5)){ C.winch.t=1; toast('🏀 Lowering the hoops… (16 seconds)',3200); }
  else if(!C.told) toast('🏀 Face a basket, hold SHOOT (Space) and let go in the green',3600);
  C.told=true; return true; }
function putBack(){ if(!C||C.st!=='hold') return false; C.st='none'; C.view.visible=false; refill(); return true; }
/* a ball goes back in the cart (the oldest loose one is collected when the cart runs out) */
function refill(){ const m=C.cart.balls.find(b=>!b.visible); if(m) m.visible=true; }
function act(){ if(!C||!C.me) return false; return C.st==='hold'?putBack():grab(); }

/* ---------- the shot ---------- */
/* the basket you're facing (within 30 degrees) */
function target(me){ let best=null, bd=.52; for(const h of C.hoops){ if(h.H.position.y>.5) continue; const d=Math.atan2(h.x-me.x,h.y-me.y)-me.hdg, a=Math.abs(Math.atan2(Math.sin(d),Math.cos(d))); if(a<bd){ bd=a; best=h; } } return best; }
function release(me){
  const h=target(me); let yaw=me.hdg;
  const off=C.q-SWEET, err=Math.abs(off)<.045?0:off-Math.sign(off)*.045;
  if(h){ const br=Math.atan2(h.x-me.x,h.y-me.y), d=Math.atan2(Math.sin(yaw-br),Math.cos(yaw-br)); if(Math.abs(d)<.21) yaw=br+d*(Math.abs(d)<.07?.06:.2); }
  /* the ball leaves from just above and in front of your forehead */
  const fx=Math.sin(yaw), fy=Math.cos(yaw), rx=fy, ry=-fx;
  const p=new THREE.Vector3(me.x+fx*.32+rx*.07, 2.1, -(me.y+fy*.32+ry*.07));
  let th=.9, v=3+7*C.q;
  if(h){ const d=Math.max(.35,Math.hypot(h.x-p.x,h.y+p.z)), dh=h.H.position.y+3.05-p.y;
    th=clamp(Math.atan(dh/d+Math.hypot(dh/d,1))+.14,.84,1.36);       /* a shooter's arc: a bit above the least-effort one */
    const den=2*Math.cos(th)**2*(d*Math.tan(th)-dh); v=den>0?Math.sqrt(G*d*d/den):9;
    v*=1+err*.16; }
  const vel=new THREE.Vector3(Math.sin(yaw)*Math.cos(th)*v, Math.sin(th)*v, -Math.cos(yaw)*Math.cos(th)*v);
  const m=new THREE.Mesh(C.ballGeo,C.ballMat); C.g.add(m); PLAY.draw(m);
  /* drawn from where your hand had it, easing onto the true path over the first tenth of a second */
  const from=PLAY.toRoom(C.view,C.pos).sub(p);
  for(const b of C.flying) b.mine=false;               /* only your latest shot comes back to you */
  C.flying.push({p,v:vel,m,from,t:0,rest:0,mine:true,hitAt:0,worth:h?pts(h,me.x,me.y):points(C.court,Math.cos(yaw-Math.PI/2+C.court.ang)>0?1:-1,me.x,me.y),made:false,hit:false,spin:new THREE.Vector3(rx,0,-ry)});
  C.score.shots++; if(window.SPORTS) SPORTS.hoop('shot'); paintBoard(); sfx.throwing(); }

/* one small step of a loose ball */
function fly(b,h){
  const p=b.p, v=b.v, py=p.y; v.y-=G*h; p.addScaledVector(v,h);
  const bounce=(nx,ny,nz,e,snd)=>{ const vn=v.x*nx+v.y*ny+v.z*nz; if(vn>=0) return; v.x-=(1+e)*vn*nx; v.y-=(1+e)*vn*ny; v.z-=(1+e)*vn*nz; if(-vn>.6&&snd) snd(-vn/6); };
  if(p.y<BR){ if(!b.hitAt&&b.t>.3) b.hitAt=b.t; p.y=BR; bounce(0,1,0,.76,sfx.bounce); v.x*=.995; v.z*=.995; if(Math.abs(v.y)<.25){ v.y=0; const f=Math.exp(-h*.9); v.x*=f; v.z*=f; } }
  if(p.y>C.HC-.15){ p.y=C.HC-.15; bounce(0,-1,0,.4,null); }
  /* the walls (0.2 m inside the outline) */
  const P=C.r.p, x=p.x, y=-p.z, W=.2+BR;
  for(let i=0;i<P.length;i++){ const a=P[i], c=P[(i+1)%P.length], dx=c[0]-a[0], dy=c[1]-a[1], L2=dx*dx+dy*dy||1, t=clamp(((x-a[0])*dx+(y-a[1])*dy)/L2,0,1), qx=x-a[0]-dx*t, qy=y-a[1]-dy*t, d=Math.hypot(qx,qy);
    if(d>=W) continue; const L=Math.sqrt(L2); let nx=-dy/L, ny=dx/L; if(!inP(P,(a[0]+c[0])/2+nx*.1,(a[1]+c[1])/2+ny*.1)){ nx=-nx; ny=-ny; }
    const side=qx*nx+qy*ny, k=W-(side>=0?d:-d); p.x+=nx*k; p.z-=ny*k; bounce(nx,0,-ny,.65,sfx.bounce); }
  for(const hp of C.hoops){ const ux=hp.ax[0], uy=hp.ax[1], lift=hp.H.position.y;
    /* the board */
    const bx=p.x-hp.bx, by=-p.z-hp.by, s=bx*ux+by*uy, l=-bx*uy+by*ux, yy=p.y-lift;
    if(Math.abs(s)<BR+.03&&Math.abs(l)<.9+BR*.6&&yy>3.075-BR*.6&&yy<4.125+BR*.6){ const sg=s*hp.e<0?-hp.e:hp.e, k=sg*(BR+.03)-s; p.x+=ux*k; p.z-=uy*k; bounce(ux*sg,0,-uy*sg,.62,sfx.board); b.hit=true; }
    /* the ring: a torus, so the ball rolls and rattles off it */
    const rx=p.x-hp.x, ry=-p.z-hp.y, rr=Math.hypot(rx,ry), rimY=3.05+lift;
    if(rr>1e-4&&rr<RIM+BR+.1){ const qx=hp.x+rx/rr*RIM, qz=-(hp.y+ry/rr*RIM), ox=p.x-qx, oy=p.y-rimY, oz=p.z-qz, d=Math.hypot(ox,oy,oz);
      if(d<BR+TUBE&&d>1e-5){ const nx=ox/d, ny=oy/d, nz=oz/d, k=BR+TUBE-d; p.x+=nx*k; p.y+=ny*k; p.z+=nz*k; bounce(nx,ny,nz,.55,sfx.rim); b.hit=true; } }
    /* through the ring from above */
    const nrr=Math.hypot(p.x-hp.x,-p.z-hp.y);
    if(!b.made&&py>=rimY&&p.y<rimY&&v.y<0&&nrr<RIM-.02){ b.made=true; made(b); }
    if(b.made&&p.y<rimY&&p.y>rimY-.45&&nrr<RIM){ v.x*=.98; v.z*=.98; v.y*=.992; } } }             /* the net takes some of it */
function made(b){ const s=C.score; s.pts+=b.worth; if(window.SPORTS) SPORTS.hoop('made',b.worth); if(b.worth===3) s.three++; else s.two++; paintBoard(); sfx.swish();
  C.msg=(b.hit?'':'Swish! ')+'+'+b.worth+(b.worth===3?'  from downtown':''); C.msgT=2.2; toast('🏀 '+C.msg,1600); }

function step(dt,rec,me,io){
  if(!C) return null;
  C.live=!!(me&&rec&&rec.key===C.key);
  if(!C.live){ C.view.visible=false; if(C.st!=='none'){ C.st='none'; refill(); } return null; }
  C.me=me; PLAY.eye(C.view,me); C.t+=dt;
  const chase=!!me.chase; if(C.msgT>0) C.msgT-=dt; clockTick(dt);
  { const s0=C.score, k=fmt(s0.left)+((s0.left<=0&&s0.over&&Math.floor(C.t*2)%2===0)?'b':'')+(s0.run?'r':''); if(k!==C.shown) paintBoard(); }
  /* loose balls: fly, settle, and after a while go back to the cart */
  for(let i=C.flying.length-1;i>=0;i--){ const b=C.flying[i]; b.t+=dt;
    /* after the bounce your ball comes back to your hands, in a low arc */
    if(b.mine&&!b.ret&&C.st==='none'&&((b.hitAt&&b.t>b.hitAt+.3)||b.t>4)){ const d=Math.hypot(b.p.x-me.x,-b.p.z-me.y); b.ret={t:0,T:clamp(d/9,.4,1.1),from:b.p.clone()}; }
    if(b.ret){ b.ret.t+=dt; const k=Math.min(1,b.ret.t/b.ret.T), to=PLAY.toRoom(C.view,[.04,-.30,-.45]);
      b.m.position.lerpVectors(b.ret.from,to,k); b.m.position.y+=Math.sin(Math.PI*k)*.55; b.m.rotateOnWorldAxis(b.spin,-9*dt);
      if(k>=1){ C.g.remove(b.m); C.flying.splice(i,1); C.st='hold'; C.t=0; C.dw=0; C.pos=[.04,-.30,-.45]; C.view.visible=true; C.held.visible=true; sfx.bounce(.5); }
      continue; }
    const n=Math.max(1,Math.ceil(dt*240)); for(let k=0;k<n;k++) fly(b,dt/n);
    const sp=b.v.length(); b.rest=sp<.35?b.rest+dt:0;
    b.m.position.copy(b.p).addScaledVector(b.from,1-ease(b.t/.12)); if(sp>.05) b.m.rotateOnWorldAxis(b.spin,(b.t<1.2?9:sp/BR)*dt);
    if(b.rest>7||b.t>25||C.flying.length>NBALL-1&&i===0){ C.g.remove(b.m); C.flying.splice(i,1); refill(); } }
  /* what your hands are doing */
  const wide=clamp(innerWidth/innerHeight/.9,.45,1); /* a phone held upright sees less to the sides */
  const HOLD=[.04*wide,-.17,-.49], SET=[.08*wide,.03,-.47], OUT=[.10*wide,.18,-.53];
  let ball=HOLD, q=null, roll=0;
  /* walking with it, you dribble: down off the hand, off the floor and back up (the floor is level however you tip your head) */
  let drib=null;
  const level=p=>{ const c=Math.cos(me.pitch||0), s=Math.sin(me.pitch||0); return [p[0],p[1]*c+p[2]*s,-p[1]*s+p[2]*c]; };
  if(C.st==='hold'){ if(io.down){ C.st='charge'; C.t=0; C.pitch0=LOOK.pitch; C.start=C.pos.slice(); C.dw=0; }
    else { C.dw=clamp(C.dw+((me.amp||0)>.12?dt:-dt)*5,0,1);
      if(C.dw>0){ const was=C.du%1; C.du+=dt*(1.55+.55*Math.min(1,me.amp||0)); const k=C.du%1; if(was<.5&&k>=.5&&C.dw>.6) sfx.bounce(.55);
        const x=chase?.29:.15, z=chase?-.36:-.60, hi=chase?-me.eye+.86:-.25,      /* first person: up where your eyes can see it */ lo=-me.eye+BR, y=lo+(hi-lo)*(1-Math.pow(1-Math.abs(1-2*k),2));
        const at=level([x,y,z]); drib={at,hand:level([x,Math.max(y,hi-.16),z])}; C.pos=mix(C.pos,at,C.dw>=1?1:1-Math.exp(-dt*14)); }
      else C.pos=mix(C.pos,HOLD,1-Math.exp(-dt*12)); }
    ball=C.pos; }
  else if(C.st==='charge'){ const k=ease(C.t/.62); C.q=pingpong(C.t,1.05); q=C.q;
    const dip=Math.sin(clamp(C.t/.62,0,1)*Math.PI)*.08*(1-k); ball=mix(mix(C.start||HOLD,HOLD,ease(C.t/.22)),SET,k); ball[1]-=dip; C.pos=ball;
    if(io.up){ C.st='push'; C.t=0; C.from=ball.slice(); } }
  else if(C.st==='push'){ const k=ease(C.t/.18); ball=mix(C.from,OUT,k); C.pos=ball; roll=k; q=C.q; if(C.t>=.18){ release(me); C.st='follow'; C.t=0; } }
  else if(C.st==='follow'){ roll=1; ball=OUT; if(C.t>=.85){ C.st='down'; C.t=0; } }
  else if(C.st==='down'){ roll=1-ease(C.t/.4); ball=mix(OUT,HOLD,ease(C.t/.4)); if(C.t>=.4){ C.st='none'; C.view.visible=false; } }
  /* the eyes follow the shot up to the basket, then come back */
  const h=target(me);
  if(chase){ C.pitch0=null; } else
  if((C.st==='charge'||C.st==='push'||C.st==='follow')&&h){ const d=Math.max(.6,Math.hypot(h.x-me.x,h.y-me.y)), elev=Math.atan2(h.H.position.y+3.05-me.eye,d)*180/Math.PI;
    const want=clamp((elev-9+4)/.6,C.pitch0==null?0:C.pitch0,90); LOOK.pitch+=(want-LOOK.pitch)*(1-Math.exp(-dt*6)); }
  else if(C.pitch0!=null){ LOOK.pitch+=(C.pitch0-LOOK.pitch)*(1-Math.exp(-dt*3)); if(C.st==='none'&&(Math.abs(LOOK.pitch-C.pitch0)<.5||C.flying.every(b=>b.t>2))) C.pitch0=null; }
  if(C.st!=='none'){
    const inHand=C.st==='hold'||C.st==='charge'||C.st==='push';
    C.held.visible=inHand; C.held.position.set(ball[0],ball[1],ball[2]);
    if(drib) C.held.rotateX(-dt*7); else showName(C.held,ball);
    if(C.st==='push') C.held.rotateOnWorldAxis(new THREE.Vector3(1,0,0),C.t*-9);      /* backspin */
    const b=ball;
    /* shooting hand under and behind the ball, fingers up; guide hand flat on the left side. The palm rolls from under the
       ball (the pocket) to behind it (the set point and the push). */
    const up=clamp((b[1]-HOLD[1])/(SET[1]-HOLD[1]),0,1);
    /* chase view shows all of you: knees dip as you gather, then drive up onto your toes */
    const dip=C.st==='charge'?.05+.09*Math.sin(Math.min(1,C.t/.62)*Math.PI/2)*(1-up*.6):C.st==='push'?.07*(1-roll)-.05*roll:C.st==='follow'?-.05:.02;
    if(C.A.body) C.A.body(chase,{dip:drib?.05:dip,phase:me.phase,amp:C.st==='hold'?me.amp:0,v:C.st==='hold'?me.v:0});
    const R=C.A.R, L=C.A.L, ePole=[.20,-.75,-.22], gPole=[-.55,-.55,-.15];
    if(drib&&R.hold&&L.pose){ R.hold(drib.hand,BR,[0,1,0],[-.08,-.18,-1],[.62,-.45,.25]); L.pose(level([-.30,-.80,-.10]),[0,-1,-.15],[1,0,0],gPole,.3); }
    else { if(inHand){ if(R.hold) R.hold(b,BR,mix([.75,-.52,.42],[.48,-.40,.78],up),[-.12,1,-.10],ePole);
      else R.set([b[0]+.05,b[1]-.16,b[2]+.08],[0,0,0]); }
    else if(R.pose) R.pose(mix([.11,.02,-.46],[.12,.08,-.50],roll),[-.05,-.45,-1],[0,-1,.45],ePole,.35);
    else R.set([.11,.02,-.46],[-1,0,0]);
    const guideOn=inHand&&!(C.st==='push'&&roll>.45);
    if(guideOn&&L.hold) L.hold(b,BR,[-.96,-.12,.26],[.10,1,-.12],gPole);
    else if(L.pose) L.pose([-.17,b[1]>0?-.06:-.30,-.40],[.25,.75,-.6],[1,-.1,-.1],gPole,.2);
    else L.set([b[0]-.16,b[1]-.08,b[2]],[0,0,0]); } }
  /* the panel */
  const near=nearCart(me), loose=C.st==='none'&&looseNear(me), s=C.score;
  if(C.st==='none'&&io.down&&(near||loose)) grab();
  if(C.st==='none'&&!near&&!loose&&!(C.flying.length&&C.flying.some(b=>b.t<4||b.mine))) return null;
  const buttons=[];
  if(C.st==='none'){ if(near||loose) buttons.push({t:'🏀 Grab a ball (Enter)',f:grab}); if(near&&(s.shots||s.pts)) buttons.push({t:'Reset score',f:()=>{ s.pts=s.two=s.three=s.shots=0; paintBoard(); }});
    if(near){ buttons.push({t:s.run?'⏸ Pause clock':'▶ Start clock ('+fmt(s.left>0?s.left:s.set)+')',f:clockGo}); if(!s.run){ buttons.push({t:'Clock −1 min',f:()=>clockSet(-1)}); buttons.push({t:'Clock +1 min',f:()=>clockSet(1)}); } if(s.left!==s.set||s.run) buttons.push({t:'Reset clock',f:clockReset}); } }
  else if(C.st==='hold'||C.st==='charge'){ buttons.push({t:'🏀 Hold to shoot (Space)',hold:true,go:true}); buttons.push({t:'Put it back',f:putBack}); }
  let hud='🏀 '+fmt(s.left)+' · '+s.pts+' points · 2s: '+s.two+' · 3s: '+s.three+' · shots: '+s.shots;
  if(C.msgT>0) hud+='\n'+C.msg;
  else if(C.st==='hold'||C.st==='charge') hud+='\n'+(C.winch.o<1?'Hoops coming down…':h?'From here: '+pts(h,me.x,me.y)+' points':'Turn to face a basket');
  return {hud,buttons,body:chase&&C.view.visible,power:C.st==='charge'||C.st==='push'?C.q:null,sweet:SWEET}; }
/* the cart is solid */
function blocks(rec,a,b){ if(!C||!rec||rec.key!==C.key) return false;
  const inC=q=>{ const x=(q[1]-rec.cx)*rec.kx-C.cart.x, y=(q[0]-rec.cy)*rec.ky-C.cart.y, ux=Math.cos(C.cart.ang), uy=Math.sin(C.cart.ang); return Math.abs(x*ux+y*uy)<.62&&Math.abs(-x*uy+y*ux)<.36; };
  return inC(b)&&!inC(a); }
PLAY.register({step,drop,leave,act,blocks,busy});
window.HOOPGAME={build,points,line,state:()=>C,release:(q)=>{ if(!C||!C.me) return; C.q=q==null?SWEET:q; C.view.visible=true; PLAY.eye(C.view,C.me); release(C.me); }};
})();
