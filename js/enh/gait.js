/* How a person walks and runs, as plain numbers (no 3D here, so tools/tests/gait.test.js can check it): js/enh/people.js puts the
   figure where this says. One cycle = two steps; phase 0 is the left heel touching down. x right, y up, z minus = ahead.
   GAIT.at(speed, phase, body) -> feet, hips, trunk and arms. Everything shrinks smoothly to the standing pose as the speed goes to 0, so
   there is no separate "stopped" pose to jump to. While a foot is down it moves back exactly as fast as the ground does. */
(()=>{
'use strict';
const TAU=Math.PI*2, clamp=(v,a,b)=>v<a?a:v>b?b:v, mix=(a,b,t)=>a+(b-a)*t, sm=t=>{ t=clamp(t,0,1); return t*t*(3-2*t); };
const runOf=g=>sm((g-1.9)/1.3);                                        /* 0 walking, 1 running */
const cadence=g=>mix(.62+.38*g,1.25+.05*g,runOf(g));                     /* cycles a second */
const duty=g=>mix(.62,clamp(.40-.026*g,.2,.36),runOf(g));              /* the part of the cycle a foot is on the ground */
const cycle=g=>g/cadence(g);                                           /* metres a cycle */
const herm=(a,b,va,vb,t)=>{ const u=t*t, w=u*t; return a*(2*w-3*u+1)+b*(3*u-2*w)+va*(w-2*u+t)+vb*(w-u); };
const BODY={leg:.77,ay:.10,hx:.095,hy:.87,heel:.05,ball:.13,sz:1};     /* leg: hip to ankle; ay: ankle height; heel / ball: how far they are behind / ahead of the ankle; sz: metres per unit */
/* the ankle of a foot that is flat at z, rolled on its heel (th > 0, toes up) or its ball (th < 0) */
function roll(o,z,th,B){ const c=Math.cos(th), s=Math.sin(th);
  if(th>=0){ o.y=B.ay*c+B.heel*s; o.z=z+B.heel*(1-c)+B.ay*s; } else { o.y=B.ay*c-B.ball*s; o.z=z-B.ball*(1-c)+B.ay*s; }
  o.pitch=th; return o; }
const A0={}, A1={};
function foot(out,p,K,B){
  p-=Math.floor(p); const D=K.D, z0=-K.R/2+K.shift;
  if(p<D){ const u=p/D, th=u<.2?K.th0*(1-sm(u/.2)):-K.th1*Math.pow(clamp((u-.5)/.5,0,1),1.8); roll(out,z0+K.R*u,th,B); out.air=0; out.t=0; return out; }
  const t=(p-D)/(1-D); roll(A0,z0+K.R,-K.th1,B); roll(A1,z0,K.th0,B);
  const m=K.R*(1-D)/D*mix(.55,.3,K.run);
  out.z=herm(A0.z,A1.z,m,m*.5,t); out.y=mix(A0.y,A1.y,sm(t))+K.lift*Math.pow(Math.sin(Math.PI*Math.pow(t,K.run>.01?mix(1,.8,K.run):1)),1.5);
  /* the toes trail as the foot comes through, then lift for the heel */
  out.pitch=mix(-K.th1,K.th0,sm(t/.85))-K.trail*Math.pow(Math.sin(Math.PI*clamp(t/.8,0,1)),1.5);
  out.air=1; out.t=t; return out; }
const OUT={L:{x:0,y:0,z:0,pitch:0},R:{x:0,y:0,z:0,pitch:0},hip:{x:0,y:0,z:0,yaw:0,roll:0},lean:0,twist:0,armL:{},armR:{},curl:0,run:0,q:0}, K={};
const reach=(f,L)=>f.y+Math.sqrt(Math.max(.05,L*L-f.z*f.z));                  /* how high the hips can be and still reach a foot */
const FT={};
/* the hips ride a smooth path (walking: lowest with both feet down; running: lowest over the foot, highest in the air), let down just
   far enough that the leg reaches the ground all through a step */
const path=(a,mid,both,w)=>[-w*mix(.012,.050-.030*Math.cos(2*(a-mid)+Math.PI),K.run), mix(.5+.5*Math.cos(2*(a-both)),1,K.run)];
function drop(B,stand,mid,both,w){ let d=0; const L=B.leg*.992;
  for(let i=0;i<=16;i++){ const p=K.D*(i/16)*.9999; foot(FT,p,K,B); const [t,s]=path(p*TAU,mid,both,w), over=stand+t-reach(FT,L); if(over>0) d=Math.max(d,over/Math.max(.15,s)); }
  return d; }
function at(v,phase,B,o){
  B=B||BODY; o=o||{}; const g=Math.abs(v), run=runOf(g), step=clamp(o.step||0,0,1), C=o.cycle||cycle(g), D=duty(g), ph=phase/TAU;
  const q=sm(C/1.15), w=Math.max(q,step*.5);                             /* how much of a full stride */
  K.D=D; K.R=C*D/(B.sz||1); K.run=run; K.shift=mix(.025,.15,run)*q; K.th0=mix(.34,.10,run)*q; K.th1=mix(.72,.98,run)*q;
  K.lift=mix(.035,clamp(.13+.045*(g-2),.13,.34),run)*w+.03*step*(1-q); K.trail=mix(.05,.75,run)*q;
  const L=foot(OUT.L,ph,K,B), R=foot(OUT.R,ph+.5,K,B), c=Math.cos(phase), s=Math.sin(phase);
  const narrow=mix(1.24,mix(.95,.55,run),q)*B.hx; L.x=-narrow; R.x=narrow;   /* the feet come in under you as you go */
  const stand=B.ay+B.leg*.9975, mid=TAU*D/2;                             /* mid: the left foot is right under you */
  const both=TAU*(D-.5)/2, [t,sh]=path(phase,mid,both,w);
  OUT.hip.y=t-drop(B,stand,mid,both,w)*sh;
  const over=Math.cos(phase-mid);                                        /* +1 over the left foot, -1 over the right */
  OUT.hip.x=-over*mix(.022,.012,run)*w; OUT.hip.roll=-over*mix(.045,.05,run)*w; OUT.hip.yaw=-c*mix(.10,.12,run)*q; OUT.hip.z=0;
  OUT.lean=mix(.035,.17,run)*q*(v<0?-.4:1); OUT.twist=c*mix(.11,.20,run)*q;
  /* arms: each goes with the opposite leg, a moment behind it. swing: upper arm, + is ahead; flex: elbow; out: away from the body; turn: hand across the body */
  const la=Math.cos(phase-.22), arm=(a,k)=>{ a.swing=mix(-.03,mix(.02+.36*k,-.26+.66*k,run),q); a.flex=mix(.30,mix(.34+.16*k,1.62+.16*k,run),q);
    a.out=mix(.085,mix(.10,.20,run),q); a.turn=mix(.0,mix(.05,.30+.14*k,run),q); };
  arm(OUT.armL,-la); arm(OUT.armR,la);
  OUT.curl=mix(.34,mix(.42,.95,run),q); OUT.run=run; OUT.q=q; return OUT; }
window.GAIT={at,cycle,cadence,duty,runOf,BODY};
})();
