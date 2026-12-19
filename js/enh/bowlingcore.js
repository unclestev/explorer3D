/* Bowling, the parts that need no screen: scoring, ball and pin physics, and fitting lanes into a building
   (owner 2026-12-18: "any business identified as a bowling alley should have playable bowling"). js/enh/bowling.js draws
   and plays it. Everything here is in metres and seconds; lane coordinates are x across (0 = lane centre, + right) and
   y down the lane from the foul line. Checked without the game by tools/test-bowling.js.
   window.BOWLCORE = {DIM, pinSpots, newBall, step, simulate, sheet, layout} */
(()=>{
'use strict';
/* regulation: foul line to head pin 60 ft, lane 41.5 in, gutters 9.25 in, pins 12 in apart and 15 in tall, ball 8.5 in */
const DIM={LEN:18.288, W:1.054, GUT:.235, APPR:4.572, PIT:1.6, SPOT:.3048, BALL_R:.108, PIN_R:.0606, PIN_H:.381,
  BALL_M:7, PIN_M:1.55, CAP:.30, GAP:.05};
DIM.LANE=DIM.W+2*DIM.GUT;                    /* one lane with its gutters: 1.524 m */
DIM.PAIR=2*DIM.LANE+DIM.CAP;                 /* two lanes and the ball return between them */
DIM.DECK=DIM.LEN+.87;                        /* the back edge of the pin deck */

/* the ten spots, head pin first, rows of 1-2-3-4 */
function pinSpots(len){ const s=DIM.SPOT, y0=len||DIM.LEN, rh=s*Math.sqrt(3)/2, out=[];
  for(let row=0;row<4;row++) for(let k=0;k<=row;k++) out.push([(k-row/2)*s,y0+row*rh]); return out; }

/* ---------- one ball ----------
   speed (m/s), x0 (where it leaves your hand), aim (radians, + right), hook (-1..1, + curves right), up (which pins stand).
   The first two thirds of the lane are oiled: the ball skids straight, then the spin bites. */
function newBall(o){
  const len=o.len||DIM.LEN, sp=Math.max(2,o.speed||7);
  const pins=pinSpots(len).map(([x,y],i)=>({i,x,y,vx:0,vy:0,up:!o.up||!!o.up[i],gone:!!o.up&&!o.up[i],down:false,a:0,spin:0,t:0}));
  return {len,t:0,bumpers:!!o.bumpers,hook:o.hook||0,pins,over:false,quiet:0,hits:[],
    ball:{x:o.x0||0,y:0,vx:Math.sin(o.aim||0)*sp,vy:Math.cos(o.aim||0)*sp,gutter:false,out:false,hitPin:false}}; }

const LYING=.3;                               /* a fallen pin lies along its angle `a`, this far from end to end */
/* the point of a fallen pin nearest (x, y) */
function near(p,x,y){ if(p.up) return [p.x,p.y]; const dx=Math.cos(p.a)*LYING/2, dy=Math.sin(p.a)*LYING/2, ax=p.x-dx, ay=p.y-dy;
  const t=Math.max(0,Math.min(1,((x-ax)*dx*2+(y-ay)*dy*2)/(LYING*LYING))); return [ax+dx*2*t,ay+dy*2*t]; }

function topple(p,S){ if(!p.up) return; p.up=false; p.down=true; p.a=Math.atan2(p.vy,p.vx); p.spin=(Math.sin(p.i*12.9898+p.x*78.233)*1.7)%1*14; S.hits.push({pin:p.i,t:S.t}); }

/* hit the two apart along the line between them; mA / mB their masses, e how lively */
function knock(A,B,nx,ny,mA,mB,e){ const rel=(A.vx-B.vx)*nx+(A.vy-B.vy)*ny; if(rel<=0) return 0;
  const j=(1+e)*rel/(1/mA+1/mB); A.vx-=j/mA*nx; A.vy-=j/mA*ny; B.vx+=j/mB*nx; B.vy+=j/mB*ny; return rel; }

/* h: a small step (about 1/600 s) */
function step(S,h){
  const b=S.ball, half=DIM.W/2, R=DIM.BALL_R, len=S.len; S.t+=h;
  if(!b.out){
    if(!b.gutter){
      const dry=Math.max(0,Math.min(1,(b.y-len*.58)/(len*.12)));
      if(!b.hitPin) b.vx+=S.hook*1.05*dry*h;
      const v=Math.hypot(b.vx,b.vy); if(v>.2){ const k=Math.max(0,v-.22*h)/v; b.vx*=k; b.vy*=k; } }
    b.x+=b.vx*h; b.y+=b.vy*h;
    if(!b.gutter&&b.y<len-.1){
      if(S.bumpers){ const lim=half-R*.3; if(Math.abs(b.x)>lim){ b.x=Math.sign(b.x)*lim; b.vx*=-.7; } }
      else if(Math.abs(b.x)>half){ b.gutter=true; b.x=Math.sign(b.x)*(half+DIM.GUT/2); b.vx=0; b.vy=Math.max(3,b.vy*.9); } }
    else if(!b.gutter&&Math.abs(b.x)>half+DIM.GUT*.5){ b.gutter=true; b.vx=0; }
    if(b.y>len+1.25||b.y>len-.05&&Math.hypot(b.vx,b.vy)<.6){ b.out=true; b.vx=b.vy=0; } }   /* off the back, or spent among the pins: into the pit */
  const P=S.pins;
  for(const p of P){ if(p.gone||p.up) continue;
    p.x+=p.vx*h; p.y+=p.vy*h; p.t+=h; p.a+=p.spin*h;
    const v=Math.hypot(p.vx,p.vy), dec=3.4*h; if(v>dec){ const k=(v-dec)/v; p.vx*=k; p.vy*=k; } else p.vx=p.vy=0;
    p.spin*=Math.exp(-h*2.6);
    /* the kickbacks either side of the deck send them back across it */
    const wall=half+DIM.GUT-.04; if(Math.abs(p.x)>wall&&p.y>len-.3){ p.x=Math.sign(p.x)*wall; p.vx*=-.62; }
    if(p.y>len+1.35){ p.y=len+1.35; p.vx*=.3; p.vy*=-.2; } }
  /* ball against pins */
  if(!b.out&&!b.gutter) for(const p of P){ if(p.gone) continue; const q=near(p,b.x,b.y), dx=q[0]-b.x, dy=q[1]-b.y, d=Math.hypot(dx,dy), m=R+DIM.PIN_R;
    if(d>=m||d<1e-6) continue; const nx=dx/d, ny=dy/d, rel=knock(b,p,nx,ny,DIM.BALL_M,DIM.PIN_M,.72); p.x+=nx*(m-d); p.y+=ny*(m-d); b.hitPin=true;
    if(p.up){ if(rel>.25) topple(p,S); else { p.vx=p.vy=0; } } }
  /* pins against pins */
  for(let i=0;i<10;i++){ const A=P[i]; if(A.gone) continue; for(let j=i+1;j<10;j++){ const B=P[j]; if(B.gone||(A.up&&B.up)) continue;
      if(Math.abs(A.x-B.x)>.5||Math.abs(A.y-B.y)>.5) continue;
      /* a lying pin reaches further than a standing one: compare the closest points, both ways */
      let a=near(A,B.x,B.y), c=near(B,a[0],a[1]); a=near(A,c[0],c[1]);
      const dx=c[0]-a[0], dy=c[1]-a[1], d=Math.hypot(dx,dy), m=DIM.PIN_R*(A.up&&B.up?2:2.25);
      if(d>=m||d<1e-6) continue; const nx=dx/d, ny=dy/d, rel=knock(A,B,nx,ny,DIM.PIN_M,DIM.PIN_M,.75), push=(m-d)/2;
      if(!A.up){ A.x-=nx*push; A.y-=ny*push; } if(!B.up){ B.x+=nx*push; B.y+=ny*push; }
      if(rel>.3){ topple(A,S); topple(B,S); } else { if(A.up) A.vx=A.vy=0; if(B.up) B.vx=B.vy=0; } } }
  /* done when the ball is gone and the pins have stopped */
  const moving=!b.out||P.some(p=>!p.gone&&!p.up&&Math.hypot(p.vx,p.vy)>.06);
  S.quiet=moving?0:S.quiet+h; if(S.quiet>.45||S.t>12) S.over=true; }
/* the whole ball at once (tests) */
function simulate(o){ const S=newBall(o); while(!S.over) step(S,1/600); return S; }

/* ---------- the score sheet ----------
   rolls: pins knocked down by each ball, in order. -> {frames:[{marks:['X'], total}], frame (0-9), ball, done, total, fresh}
   fresh: the next ball gets a full rack. total per frame stays null until the balls that count towards it are thrown. */
function sheet(rolls){
  const frames=[]; let i=0, run=0, done=false, frame=0, ball=0, fresh=true;
  const mk=n=>n===0?'-':String(n);
  for(let f=0;f<10;f++){
    const a=rolls[i], b=rolls[i+1], c=rolls[i+2], F={marks:[],total:null};
    if(a===undefined){ frames.push(F); if(!done){ frame=f; ball=0; fresh=true; } for(let g=f+1;g<10;g++) frames.push({marks:[],total:null}); return {frames,frame:f,ball:0,done:false,total:run,fresh:true}; }
    if(f<9){
      if(a===10){ F.marks=['X']; if(c!==undefined){ run+=10+b+c; F.total=run; } i+=1; }
      else if(b===undefined){ F.marks=[mk(a)]; frames.push(F); for(let g=f+1;g<10;g++) frames.push({marks:[],total:null}); return {frames,frame:f,ball:1,done:false,total:run,fresh:false}; }
      else if(a+b===10){ F.marks=[mk(a),'/']; if(c!==undefined){ run+=10+c; F.total=run; } i+=2; }
      else { F.marks=[mk(a),mk(b)]; run+=a+b; F.total=run; i+=2; }
      frames.push(F); }
    else {
      F.marks.push(a===10?'X':mk(a));
      if(b!==undefined) F.marks.push(a===10?(b===10?'X':mk(b)):(a+b===10?'/':mk(b)));
      if(c!==undefined) F.marks.push(a===10&&b!==10?(b+c===10?'/':mk(c)):(c===10?'X':mk(c)));
      const three=a===10||(b!==undefined&&a+b===10);
      const n=three?3:2, have=[a,b,c].filter(v=>v!==undefined).length;
      if(have>=n){ run+=a+b+(three?c:0); F.total=run; done=true; frame=9; ball=n; }
      else { frame=9; ball=have; fresh=have===1?a===10:(a===10?b===10:a+b===10); }
      frames.push(F); } }
  return {frames,frame,ball,done,total:run,fresh}; }

/* ---------- fitting lanes into a building ----------
   p: the outline [[x east, y north]] in metres; doors: [{x0,y0,x1,y1}]; want: the real number of lanes, or 0 to fill.
   The bank runs along one of the building's own wall directions: R across it (to the bowler's right), F down the lane.
   -> {O:[x,y] the left end of the foul line, R, F, s (length scale, 1 = regulation), appr, n, lanes:[{x, pair, side}], width} or null */
const MAXFILL=40;
function inside(q,x){ const ys=[]; for(let i=0;i<q.length;i++){ const a=q[i], b=q[(i+1)%q.length]; if((a[0]>x)!==(b[0]>x)) ys.push(a[1]+(x-a[0])*(b[1]-a[1])/(b[0]-a[0])); }
  ys.sort((m,n)=>m-n); const out=[]; for(let i=0;i+1<ys.length;i+=2) out.push([ys[i],ys[i+1]]); return out; }
function axes(p){ const bins=[]; for(let i=0;i<p.length;i++){ const a=p[i], b=p[(i+1)%p.length], L=Math.hypot(b[0]-a[0],b[1]-a[1]); if(L<1) continue;
    let g=Math.atan2(b[1]-a[1],b[0]-a[0])%(Math.PI/2); if(g<0) g+=Math.PI/2;
    let hit=bins.find(o=>Math.min(Math.abs(o.g-g),Math.PI/2-Math.abs(o.g-g))<.09); if(hit){ if(L>hit.max){ hit.max=L; hit.g=g; } hit.w+=L; } else bins.push({g,w:L,max:L}); }
  return bins.sort((m,n)=>n.w-m.w).slice(0,2).map(o=>o.g); }

function fit(p,doors,want,s,appr,near){
  const need=DIM.DECK*s+(DIM.PIT-.87), cap=want||MAXFILL, M=.25, C=.25;   /* M: clear of the walls */
  let best=null;
  for(const g of axes(p)) for(let k=0;k<4;k++){
    const th=g+k*Math.PI/2, F=[Math.cos(th),Math.sin(th)], R=[F[1],-F[0]];
    const q=p.map(v=>[v[0]*R[0]+v[1]*R[1], v[0]*F[0]+v[1]*F[1]]);
    let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9; for(const v of q){ x0=Math.min(x0,v[0]); x1=Math.max(x1,v[0]); y0=Math.min(y0,v[1]); y1=Math.max(y1,v[1]); }
    if(x1-x0<DIM.LANE+2*M||y1-y0<need+appr) continue;
    const nx=Math.floor((x1-x0)/C)+1, col=[]; for(let i=0;i<nx;i++) col.push(inside(q,x0+Math.min(x1-x0-.01,Math.max(.01,i*C))));
    const dq=(doors||[]).map(d=>{ const x=(d.x0+d.x1)/2, y=(d.y0+d.y1)/2; return [x*R[0]+y*R[1], x*F[0]+y*F[1]]; });
    const clear=(a,b,lo,hi)=>{ const i0=Math.max(0,Math.floor((a-M-x0)/C)), i1=Math.ceil((b+M-x0)/C); if(a-M<x0||b+M>x1) return false;
      for(let i=i0;i<=i1&&i<nx;i++) if(!col[i].some(v=>v[0]+M<=lo&&v[1]-M>=hi)) return false; return true; };
    /* the pins as far back as the building goes, then the foul line wherever the most lanes fit */
    for(let foul=y1-need-M;foul>=y0+appr+M-1e-6;foul-=.5){
      const lo=foul-appr, hi=foul+need;
      for(let off=0;off<DIM.PAIR;off+=.42){
        const lanes=[]; let x=x0+M+off, pair=0;
        while(x<x1&&lanes.length<cap){
          if(cap-lanes.length>=2&&clear(x,x+DIM.PAIR,lo,hi)){ lanes.push({x:x+DIM.LANE/2,pair,side:0},{x:x+DIM.PAIR-DIM.LANE/2,pair,side:1}); x+=DIM.PAIR+DIM.GAP; pair++; }
          else if(clear(x,x+DIM.LANE,lo,hi)&&(cap-lanes.length<2||!clear(x+.25,x+.25+DIM.PAIR,lo,hi))){ lanes.push({x:x+DIM.LANE/2,pair,side:0}); x+=DIM.LANE+DIM.GAP; pair++; }
          else x+=C; }
        if(!lanes.length) continue;
        const a=lanes[0].x-DIM.LANE/2, b=lanes[lanes.length-1].x+DIM.LANE/2;
        /* a door on the lanes or in the pit is wrong; doors behind the bowlers are right */
        let bad=0, good=0; for(const d of dq){ if(d[0]>a-1.2&&d[0]<b+1.2&&d[1]>foul-1&&d[1]<hi+1) bad++; else if(d[1]<lo+1) good++; }
        const back=Math.min(6,Math.max(0,lo-y0));           /* room behind the approach for seats */
        const centred=-Math.abs((a-x0)-(x1-b))*.02;
        const mid=(a+b)/2, deckY=(foul+hi)/2;          /* near: where the business is, inside a shared building */
        const by=near?Math.hypot(mid-(near[0]*R[0]+near[1]*R[1]),deckY-(near[0]*F[0]+near[1]*F[1]))*6:0;
        const score=lanes.length*100-by-bad*260+Math.min(good,2)*30+back*8-(near?0:(y1-hi)*3)+centred;
        if(!best||score>best.score){ const ox=a, O=[R[0]*ox+F[0]*foul, R[1]*ox+F[1]*foul];
          best={score,O,R,F,s,appr,n:lanes.length,width:b-a,behind:lo-y0,lanes:lanes.map(l=>({x:l.x-a,pair:l.pair,side:l.side}))}; } } } }
  return best; }
/* regulation first; a building too small for a full lane gets a shorter approach, then shorter lanes (same widths) */
function layout(p,doors,want,near){
  for(const [s,appr] of [[1,DIM.APPR],[1,3.2],[.8,3],[.62,2.6],[.45,2]]){ const L=fit(p,doors,want,s,appr,near); if(L) return L; }
  return null; }

window.BOWLCORE={DIM,pinSpots,newBall,step,simulate,sheet,layout,MAXFILL};
})();
