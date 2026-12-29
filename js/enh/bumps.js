/* Bumps you can feel (owner 2026-12-28: "When there's like a little bump, make the car bounce a little bit and when I go over a train cover make it bounce a little bit or big
   cracks or bumps make it bounce big"). What lies on the road (sealed cracks, patches, drain covers, wide broken cracks: js/enh/roadwear.js ROADWEAR.marks) and train tracks
   (js/enh/signs.js) pushes the wheels that roll over it, front axle first, then the rear; the body rides on a spring: up, down, and settling after two or three swings.
   Only the look, the sound and the buzz: the car's line and speed never change. js/enh/feel.js calls frame() and puts the motion on the car (S.by, S.bx, S.bz), so it follows
   ⚙️ Realistic driving and Reduced motion like the rest of the ride.
   window.BUMPS = {frame(dt,speed), hit(axle,side,size), rails(metres ahead), reset(), z, p, r, thud, live, SIZE} */
(()=>{
'use strict';
/* how big: 1 = the biggest. A sealed crack goes by its width */
const SIZE={big:1,rail:.85,curb:.45,hole:.55,patch:.16,crack:w=>Math.max(.04,Math.min(.2,(w-.03)*5))};
const FRONT=1.45, REAR=-1.45, SIDE=.8, W=2*Math.PI*1.7, DAMP=.2, LIFT=.105, TIP=.03, LEAN=.022;   // where the wheels are (m from the middle); the spring; metres up and radians for size 1
const B={z:0,p:0,r:0,vz:0,vp:0,vr:0,live:false,thud:0,SIZE,frame,hit,rails,reset};
let marks=null, L=[], o=null, prev=null, rest=[], due=[], spd=0;
const clamp=(v,a,b)=>v<a?a:v>b?b:v;

/* axle 1 front, -1 rear, 0 both; side -1 left, 1 right, 0 both wheels */
function hit(axle,side,size){ const k=size*clamp(.45+spd/20,.45,1.15), up=k*W*1.3*(axle?.5:1)*(side?.7:1);
  B.vz=Math.min(B.vz+up*LIFT,LIFT*W*1.5); if(axle) B.vp=clamp(B.vp+up*TIP*2*(axle>0?1:-.7),-TIP*W*2,TIP*W*2); if(side) B.vr=clamp(B.vr+up*LEAN*2*side,-LEAN*W*2,LEAN*W*2);
  B.thud=Math.max(B.thud,k); B.live=true; }
/* two rails, m metres ahead: each axle takes both */
function rails(m){ for(const [q,a] of [[0,1],[1.44,1],[FRONT-REAR,-1],[FRONT-REAR+1.44,-1]]) due.push([Math.max(0,m-FRONT)+q,a]); }
function reset(){ B.z=B.p=B.r=B.vz=B.vp=B.vr=B.thud=0; B.live=false; prev=null; due=[]; rest=[]; }

/* the marks in metres round the place they were made */
function take(M){ marks=M; L=[]; prev=null; if(!M||!M.length) return; const f=M[0].geometry.coordinates, a=typeof f[0][0]==='number'?f[0]:f[0][0]; o=[a[0],a[1],111320*Math.cos(a[1]*Math.PI/180),111320];
  for(const m of M){ const g=m.geometry, t=m.properties.t, P=(g.type==='Polygon'?g.coordinates[0]:g.coordinates).map(q=>[(q[0]-o[0])*o[2],(q[1]-o[1])*o[3]]), X=P.map(q=>q[0]), Y=P.map(q=>q[1]);
    const b={t,P,b:[Math.min(...X),Math.min(...Y),Math.max(...X),Math.max(...Y)],k:t==='crack'?(m.properties.big?SIZE.big:SIZE.crack(m.properties.w)):SIZE[t]};
    if(t==='hole') b.c=[(b.b[0]+b.b[2])/2,(b.b[1]+b.b[3])/2]; L.push(b); } }
const cross=(a,b,c,d)=>{ const s=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]); return s(a,b,c)*s(a,b,d)<0&&s(c,d,a)*s(c,d,b)<0; };
const near=(c,a,b)=>{ const x=b[0]-a[0], y=b[1]-a[1], n=x*x+y*y, t=n?clamp(((c[0]-a[0])*x+(c[1]-a[1])*y)/n,0,1):0; return Math.hypot(a[0]+x*t-c[0],a[1]+y*t-c[1]); };

function frame(dt,speed){ spd=speed; B.thud=0; const M=window.ROADWEAR&&ROADWEAR.look?ROADWEAR.marks||null:null; if(M!==marks) take(M);
  if(o||due.length){ const h=S.hdg*Math.PI/180, sx=Math.sin(h), sy=Math.cos(h), org=o||[S.lng,S.lat,111320*Math.cos(S.lat*Math.PI/180),111320]; if(!o) o=org;
    const x=(S.lng-o[0])*o[2], y=(S.lat-o[1])*o[3], at=(f,s)=>[x+sx*f+sy*s,y+sy*f-sx*s], now=[at(FRONT,-SIDE),at(FRONT,SIDE),at(REAR,-SIDE),at(REAR,SIDE),at(FRONT,0),at(REAR,0)], was=prev, gone=was?Math.hypot(now[4][0]-was[4][0],now[4][1]-was[4][1]):0;
    prev=now; if(was&&gone<25&&speed>.4){
      for(let i=due.length-1;i>=0;i--) if((due[i][0]-=gone)<=0){ hit(due[i][1],0,SIZE.rail); due.splice(i,1); }
      for(let i=0;i<4;i++) rest[i]=(rest[i]||0)-dt;
      const x0=Math.min(x,was[4][0],was[5][0])-3, x1=Math.max(x,was[4][0],was[5][0])+3, y0=Math.min(y,was[4][1],was[5][1])-3, y1=Math.max(y,was[4][1],was[5][1])+3;
      const best=[0,0,0,0]; for(const m of L){ const b=m.b; if(b[0]>x1||b[2]<x0||b[1]>y1||b[3]<y0) continue;
        if(m.t==='hole'){ for(let a=0;a<2;a++){ const p=was[4+a], q=now[4+a]; if(m.on===a+1||near(m.c,p,q)>1.25) continue; if((m.c[0]-q[0])*(q[0]-p[0])+(m.c[1]-q[1])*(q[1]-p[1])>0) continue;   /* a cover anywhere under the car: the nearer wheel drops onto it as the axle passes */
              if((m.c[0]-p[0])*(q[0]-p[0])+(m.c[1]-p[1])*(q[1]-p[1])<=0) continue; const right=Math.hypot(m.c[0]-now[a*2+1][0],m.c[1]-now[a*2+1][1])<Math.hypot(m.c[0]-now[a*2][0],m.c[1]-now[a*2][1])?1:0; best[a*2+right]=Math.max(best[a*2+right],m.k); } continue; }
        for(let i=0;i<4;i++){ if(best[i]>=m.k) continue; for(let j=1;j<m.P.length;j++) if(cross(was[i],now[i],m.P[j-1],m.P[j])){ best[i]=m.k; break; } } }
      for(let i=0;i<4;i++) if(best[i]&&rest[i]>0&&best[i]<=B['k'+i]) best[i]=0;                /* a crack that runs along under a wheel is one bump, not twenty */
      for(let a=0;a<2;a++){ const l=best[a*2], r=best[a*2+1]; for(let s=0;s<2;s++) if(best[a*2+s]){ rest[a*2+s]=.14; B['k'+(a*2+s)]=best[a*2+s]; } if(l||r) hit(a?-1:1,l&&r?0:r?1:-1,Math.max(l,r)); } }
    if(gone>=25) due=[]; }
  if(B.live){ const n=Math.max(1,Math.ceil(Math.min(dt,.1)/.008)), d=Math.min(dt,.1)/n; for(let i=0;i<n;i++) for(const [q,v] of [['z','vz'],['p','vp'],['r','vr']]){ B[v]-=(W*W*B[q]+2*DAMP*W*B[v])*d; B[q]+=B[v]*d; }
    if(Math.abs(B.z)+Math.abs(B.p)+Math.abs(B.r)<.0012&&Math.abs(B.vz)+Math.abs(B.vp)+Math.abs(B.vr)<.012){ B.z=B.p=B.r=B.vz=B.vp=B.vr=0; B.live=false; } }
  return B; }
window.BUMPS=B;
})();
