/* Hockey as plain numbers (owner 2026-12-21: "enhance the hockey experience … game play and skating and stick handling and
   directional shooting"). Nothing here draws, so tools/tests/hockey.test.js can check it: js/enh/rink.js shows it on the ice,
   js/enh/walk.js skates with it. Metres, seconds. On the rink x runs along the ice, y across it, z up; e = +1 / -1 is the end.
   window.HOCKEY = {turnRate, glide, aimStart, aimPoint, shot, slide, goalie, predict, saves, rival, bounceOff, LEVELS} */
(()=>{
'use strict';
const clamp=(v,a,b)=>v<a?a:v>b?b:v, sm=t=>{ t=clamp(t,0,1); return t*t*(3-2*t); }, hyp=Math.hypot, sgn=v=>v<0?-1:1;
const GW=1.83, GH=1.22, GD=1.0, PR=.05, G=9.81, TOP=9.6;
/* what Easy / Normal / Hard change: how fast the goalie moves, reacts and reaches, and the other skater's legs and hands */
const LEVELS={easy:{reach:.13,angle:.45,move:1.5,react:.27,hands:2.2,lunge:.5,top:.68,poke:.25,shoot:.15},normal:{reach:.155,angle:.6,move:1.9,react:.25,hands:3,lunge:.6,top:.82,poke:.42,shoot:.4},hard:{reach:.18,angle:.75,move:2.3,react:.21,hands:3.6,lunge:.8,top:.95,poke:.6,shoot:.6}};

/* ---------- skating ---------- */
/* degrees a second for an edge of -1..1: tight when slow, long carves when fast */
const turnRate=(edge,sp)=>edge*165/(1+sp*.20);
/* one step of gliding. s = {vx,vy,held}; (fx,fy) = the way you face. The blades turn sideways drift into forward speed, so a carve
   keeps its speed; the brake is a hockey stop, and held after you have stopped it pushes you backwards. */
function glide(s,fx,fy,gas,edge,dt,top){
  top=top||TOP; const lx=fy, ly=-fx; let f=s.vx*fx+s.vy*fy, l=s.vx*lx+s.vy*ly; const stop=gas<-.05;
  s.stop=0; s.push=gas>.05?Math.min(1,gas):0;
  const l2=l*Math.exp(-dt*(stop?3.2:6.5)); if(!stop&&Math.abs(f)>.6) f=sgn(f)*Math.sqrt(f*f+.9*(l*l-l2*l2)); l=l2;
  if(s.push) f+=s.push*(f<0?9:5.6*Math.max(0,1-f/top)*(1+.25*Math.min(1,Math.abs(edge||0))*sm(f/3)))*dt;
  if(stop){ if(f>.05||Math.abs(l)>.6){ s.held=0; s.stop=clamp(hyp(f,l)/3,0,1); f=f>0?Math.max(0,f-8.5*dt):f; l-=sgn(l)*Math.min(Math.abs(l),5*dt); }
    else{ s.held=(s.held||0)+dt; if(s.held>.15) f=Math.max(-5,f-3.6*dt); } }
  else{ s.held=0; f*=Math.exp(-dt*.07); }
  if(!gas&&hyp(f,l)<.05) f=l=0;
  s.vx=f*fx+l*lx; s.vy=f*fy+l*ly; return f; }
/* into the boards: along them you keep going, straight in you stop (n = the way back onto the ice) */
function bounceOff(s,nx,ny,keep){ const v=s.vx*nx+s.vy*ny; if(v>=0) return 0; s.vx-=v*(1+(keep||.12))*nx; s.vy-=v*(1+(keep||.12))*ny; s.vx*=.985; s.vy*=.985; return -v; }

/* ---------- aiming and shooting ---------- */
/* where a shot starts out aimed: at the net you face, where you face it. null = no net ahead, so it just goes where you look */
function aimStart(px,py,fx,fy,gx){ let best=null, bs=.34;
  for(const e of [-1,1]){ const dx=e*gx-px, d=hyp(dx,py); if(e*dx<.6||d<.5) continue; const c=(dx*fx-py*fy)/d; if(c>bs){ bs=c; best=e; } }
  if(!best) return null; const t=(best*gx-px)/(Math.abs(fx)<.05?.05*best:fx), y=t>0?py+fy*t:0;
  return {e:best,y:clamp(y,-.72,.72),z:.25}; }
/* the aim moved by hand: x right on your screen, up = higher; a little outside the net is allowed, so you can miss */
function aimPoint(a,right,up){ a.y=clamp(a.y-a.e*right,-1.12,1.12); a.z=clamp(a.z+up,.04,1.42); return a; }
/* the puck's speed for a shot from p to the point t. q 0..1 = how far you drew back; rnd() 0..1; late = seconds held too long */
function shot(p,t,q,speed,late,rnd){
  const s=17+17*q, dx=t.x-p.x, dy=t.y-p.y, d=Math.max(.5,hyp(dx,dy)), off=(.008+.014*q*q+.010*clamp(speed/9,0,1)+.05*clamp(late||0,0,1));
  const a=Math.atan2(dy,dx)+(rnd()+rnd()-1)*off, T=d/s, z=Math.max(0,t.z+(rnd()+rnd()-1)*off*d*.6), vz=z<.1?0:Math.min(s*.5,(z-(p.z||0))/T+.5*G*T);
  return {vx:Math.cos(a)*s,vy:Math.sin(a)*s,vz}; }

/* ---------- the puck ----------
   P = {x,y,z,vx,vy,vz,in}; r = {A,B,Rr,gx} half length, half width, corner, goal line. on(what,value) hears: goal, post, bar, board, glass, save.
   blocks = goalies to test as it passes them. Small steps, so a hard shot can't skip through anything. */
function slide(P,r,dt,on,blocks){
  const n=Math.max(1,Math.ceil(hyp(P.vx,P.vy,P.vz)*dt/.07)), h=dt/n;
  for(let i=0;i<n;i++){
    const ox=P.x, oy=P.y, oz=P.z; P.x+=P.vx*h; P.y+=P.vy*h; P.z+=P.vz*h;
    if(P.z>0||P.vz>0){ P.vz-=G*h; if(P.z<=0){ P.z=0; if(P.vz<-1.2){ P.vz*=-.32; P.vx*=.96; P.vy*=.96; } else P.vz=0; } }
    else{ P.z=0; const f=Math.exp(-h*.16); P.vx*=f; P.vy*=f; }
    if(!P.in&&blocks) for(const g of blocks){ const a=ox-g.x, b=P.x-g.x; if(a*b<=0&&a!==b&&(g.x-ox)*g.e>=0&&P.vx*g.e>0){ const s=saves(g,oy+(P.y-oy)*a/(a-b),oz+(P.z-oz)*a/(a-b)); if(s){ P.x=g.x-g.e*.07; on('save',{g,by:s,v:hyp(P.vx,P.vy)}); break; } } }
    for(const e of [-1,1]){ const gl=e*r.gx, dep=e*(P.x-gl);
      if(P.in===e){ const lim=GD-.07, yl=GW/2-.07; if(dep>lim){ P.x=gl+e*lim; P.vx*=-.15; P.vy*=.6; } if(dep<.05){ P.x=gl+e*.05; P.vx=e*Math.abs(P.vx)*.2; } if(Math.abs(P.y)>yl){ P.y=sgn(P.y)*yl; P.vy*=-.2; } if(P.z>GH-.07){ P.z=GH-.07; P.vz=Math.min(0,P.vz)*.3; } P.vx*=1-3*h; P.vy*=1-3*h; continue; }
      if(P.in||dep<-.3||dep>GD+.3) continue;
      if(P.z<GH+.06) for(const y of [-GW/2,GW/2]){ const dx=P.x-gl, dy=P.y-y, d=hyp(dx,dy); if(d<PR+.04&&d>1e-6){ const nx=dx/d, ny=dy/d, v=P.vx*nx+P.vy*ny; if(v<0){ P.vx-=1.7*v*nx; P.vy-=1.7*v*ny; on('post',-v); } P.x=gl+nx*(PR+.04); P.y=y+ny*(PR+.04); } }
      if(Math.abs(P.y)<GW/2&&Math.abs(P.z-GH)<.06&&e*(ox-gl)<=0&&dep>-.02&&P.vx*e>0){ on('bar',P.vx*e); const under=P.z<GH-.025; if(under){ P.z=GH-.07; P.vz=-Math.abs(P.vz)-1; } else { P.x=gl-e*.03; P.vx*=-.4; P.vz=Math.abs(P.vz)*.5+1; continue; } }
      const d2=e*(P.x-gl); if(!(d2>0&&d2<GD&&Math.abs(P.y)<GW/2-.02)||P.z>=GH) continue;
      if(oz>=GH){ P.z=GH; P.vz=Math.abs(P.vz)*.25; P.vx=e*Math.max(1.2,Math.abs(P.vx)*.6); }                                    /* down on top of the net: it rolls off the back */
      else if(e*(ox-gl)<=1e-9&&e*P.vx>0){ P.in=e; P.vx*=.35; P.vy*=.35; on('goal',e); }                                        /* over the line, between the posts, under the bar */
      else if(Math.abs(oy)>=GW/2-.021){ P.y=sgn(oy)*(GW/2-.019); P.vy*=-.3; }                                                  /* the side netting */
      else if(e*(ox-gl)>=GD*.5){ P.x=gl+e*(GD+.001); P.vx*=-.3; }                                                              /* the back of the net */
      else { P.x=gl-e*.001; P.vx*=-.4; } }
    if(!P.in){ const A=r.A-PR, B=r.B-PR, R=r.Rr, qx=Math.abs(P.x)-(A-R), qy=Math.abs(P.y)-(B-R); let hit=0;
      if(qx>0&&qy>0){ const d=hyp(qx,qy); if(d>R-PR){ const nx=sgn(P.x)*qx/d, ny=sgn(P.y)*qy/d, v=P.vx*nx+P.vy*ny; if(v>0){ P.vx-=1.6*v*nx; P.vy-=1.6*v*ny; hit=v; } const k=(R-PR)/d; P.x=sgn(P.x)*(A-R+qx*k); P.y=sgn(P.y)*(B-R+qy*k); } }
      else{ if(Math.abs(P.x)>A){ P.x=sgn(P.x)*A; if(P.x*P.vx>0){ hit=Math.abs(P.vx); P.vx*=-.62; } } if(Math.abs(P.y)>B){ P.y=sgn(P.y)*B; if(P.y*P.vy>0){ hit=Math.max(hit,Math.abs(P.vy)); P.vy*=-.62; } } }
      if(hit>1) on(P.z>1.1?'glass':'board',hit); } }
  if(!P.z&&hyp(P.vx,P.vy)<.02) P.vx=P.vy=0; return P; }

/* ---------- the goalie ----------
   g = {e,gx,x,y,down,L,R}; L and R are his hands {y,z} beside him. He stays between the puck and the middle of the net, just in front of it. When a
   shot comes he needs a moment to read it, then drops for a low one or throws a hand out: the corners are open if you are quick. */
const newGoalie=(e,gx)=>({e,gx,x:e*(gx-.55),y:0,vy:0,down:0,reach:.155,L:{y:-.35,z:.62},R:{y:.35,z:.62},seen:0,hold:0});
/* where a loose puck will pass him: {t,y,z}, or null */
function predict(P,x,e){ const t=(x-P.x)/P.vx; if(!(e*P.vx>5)||!(t>0)||t>1.6) return null; let z=P.z+P.vz*t-.5*G*t*t; if(P.z<=0&&P.vz<=0||z<0) z=0; return {t,y:P.y+P.vy*t,z}; }
const go=(v,to,d)=>v<to?Math.min(to,v+d):Math.max(to,v-d);
function goalie(g,dt,P,L,loose){
  const at=loose&&predict(P,g.x,g.e), real=at&&Math.abs(at.y)<GW/2+.35&&at.z<GH+.3; g.seen=real?g.seen+dt:0;
  const d=Math.max(.6,Math.abs(g.e*(g.gx+.1)-P.x)), track=clamp(P.y/d*L.angle,-.6,.6);
  let ty=track, v=L.move, lo=0, l=[-.35,.62], r=[.35,.62]; g.reach=L.reach;
  if(real&&g.seen>L.react){ ty=clamp(at.y,-.75,.75); v=L.move+L.lunge; if(at.z<.52) lo=1; const s=at.y-g.y; if(Math.abs(s)>.2||at.z>.75) (s<0?l:r).splice(0,2,clamp(s,-.78,.78),clamp(at.z,.12,1.3)); }
  else if(hyp(P.x-g.x,P.y-g.y)<1.8&&P.z<.2) lo=.6;                                                              /* a puck at his feet: he crouches over it */
  const y0=g.y; g.y=go(g.y,ty,v*dt); g.vy=(g.y-y0)/Math.max(dt,1e-4); g.down=go(g.down,lo,dt/.17);
  for(const [h,to] of [[g.L,l],[g.R,r]]){ h.y=go(h.y,to[0],L.hands*dt); h.z=go(h.z,to[1]-(to[1]>.6&&lo?.12:0),L.hands*dt); }
  return g; }
/* what of him a puck passing at (y,z) meets, or '' */
function saves(g,y,z){ const d=Math.abs(y-g.y), k=g.down;
  for(const s of ['L','R']) if(hyp(y-g.y-g[s].y,z-g[s].z)<g.reach) return (s==='L')===(g.e>0)?'glove':'blocker';                 /* the glove is on his left */
  if(z<1.42-.32*k&&d<.27) return z<.26&&d<.05&&k<.4?'':'body';
  if(z<.86-.56*k&&d<.30+.33*k) return 'pads';
  return z<.07&&d<.36?'stick':''; }

/* ---------- the other skater (1-on-1) ----------
   v = {x,y,vx,vy,a,edge,stun,cd}; c = {P,hold ('me','riv',''),me:{x,y,vx,vy,bx,by},r,e: the end he shoots at,deked: seconds since your deke}. Returns what he does: '', 'shoot' or 'poke'. */
function rival(v,dt,c,L,rnd){
  v.stun=Math.max(0,(v.stun||0)-dt); v.cd=Math.max(0,(v.cd||0)-dt); v.t=(v.t||0)+dt; const P=c.P, me=c.me, gx=c.e*c.r.gx; let tx, ty, gas=1, act='';
  if(c.hold==='riv'){ const d=hyp(gx-v.x,v.y); tx=gx-c.e*3.5; ty=Math.sin(v.t*1.1)*1.6;
    const ahead=(me.x-v.x)*c.e, side=me.y-v.y; if(ahead>0&&ahead<5.5&&Math.abs(side)<2.6){ tx=v.x+c.e*4; ty=clamp(v.y-sgn(side||1)*4.5,-c.r.B+2,c.r.B-2); }               /* round you */
    if((gx-v.x)*c.e<1.2){ tx=gx-c.e*6; ty=sgn(v.y)*2; }
    if(d<7.5+2*Math.sin(v.t)&&d>2.2&&v.cd<=0&&Math.cos(v.a)*c.e>.55){ act='shoot'; v.cd=1.6; } }
  else if(c.hold==='me'){ const dx=me.bx-v.x, dy=me.by-v.y, d=hyp(dx,dy);
    if(d>3.2){ const nx=-gx-me.x, ny=-me.y, n=hyp(nx,ny)||1, k=Math.min(3,d*.45); tx=me.x+me.vx*.35+nx/n*k; ty=me.y+me.vy*.35+ny/n*k; } else { tx=me.bx+me.vx*.12; ty=me.by+me.vy*.12; }
    if(d<1.55&&v.cd<=0&&!v.stun){ v.cd=1; if(c.deked<.45) v.stun=.9; else if(rnd()<L.poke) act='poke'; } }                                        /* a deke at the right moment sends him the wrong way */
  else { tx=P.x+P.vx*.45; ty=P.y+P.vy*.45; }
  if(Math.abs(tx)>c.r.A-1) tx=sgn(tx)*(c.r.A-1); if(Math.abs(ty)>c.r.B-1) ty=sgn(ty)*(c.r.B-1);
  let da=Math.atan2(ty-v.y,tx-v.x)-v.a; da=Math.atan2(Math.sin(da),Math.cos(da)); const want=clamp(-da*2,-1,1);                              /* edge > 0 = to his right, like yours */
  v.edge+=(want-v.edge)*Math.min(1,dt*7); if(v.stun){ gas=0; v.edge*=.9; } else if(Math.abs(da)>1.3) gas=hyp(v.vx,v.vy)>3?-.5:.35;
  v.a-=turnRate(v.edge,hyp(v.vx,v.vy))*Math.PI/180*dt; glide(v,Math.cos(v.a),Math.sin(v.a),gas,v.edge,dt,TOP*L.top); v.gas=gas;
  v.x+=v.vx*dt; v.y+=v.vy*dt; keepIn(v,c.r,.55); netOut(v,c.r.gx); return act; }
/* keep a skater inside the boards (m metres off them) and out of the nets */
function keepIn(v,r,m){ const A=r.A-m, B=r.B-m, R=Math.max(.2,r.Rr-m), qx=Math.abs(v.x)-(A-R), qy=Math.abs(v.y)-(B-R); let nx=0, ny=0;
  if(qx>0&&qy>0){ const d=hyp(qx,qy); if(d<=R) return 0; nx=-sgn(v.x)*qx/d; ny=-sgn(v.y)*qy/d; v.x=sgn(v.x)*(A-R+qx*R/d); v.y=sgn(v.y)*(B-R+qy*R/d); return bounceOff(v,nx,ny); }
  let h=0; if(Math.abs(v.x)>A){ v.x=sgn(v.x)*A; h=bounceOff(v,-sgn(v.x),0); } if(Math.abs(v.y)>B){ v.y=sgn(v.y)*B; h=Math.max(h,bounceOff(v,0,-sgn(v.y))); } return h; }
function netOut(v,gx){ let h=0; for(const e of [-1,1]){ const x0=-.35, x1=GD+.35, y1=GW/2+.35, d=e*(v.x-e*gx); if(d<=x0||d>=x1||Math.abs(v.y)>=y1) continue;
    const a=d-x0, b=x1-d, c=y1-Math.abs(v.y), m=Math.min(a,b,c); if(m===c){ v.y=sgn(v.y)*y1; h=bounceOff(v,0,sgn(v.y)); } else { v.x=e*gx+e*(m===a?x0:x1); h=bounceOff(v,m===a?-e:e,0); } } return h; }
/* how far a puck is from a stick held from (ax,ay) to its blade (bx,by): any part of the lower shaft stops it, so one along the boards can be dug out */
function toStick(p,ax,ay,bx,by){ const dx=bx-ax, dy=by-ay, t=clamp(((p.x-ax)*dx+(p.y-ay)*dy)/(dx*dx+dy*dy||1),.2,1); return hyp(p.x-ax-dx*t,p.y-ay-dy*t); }
window.HOCKEY={toStick,turnRate,glide,bounceOff,aimStart,aimPoint,shot,slide,newGoalie,goalie,predict,saves,rival,keepIn,netOut,LEVELS,GW,GH,GD,TOP};
})();
