/* The hockey numbers (js/enh/hockey.js): skating, aiming, the puck, the goalie and the other skater. */
const test=require('node:test'), assert=require('node:assert'), {page,load}=require('./load.js');
const H=load(page({}),'js/enh/hockey.js').HOCKEY;
const R={A:30.48,B:12.95,Rr:8.5,gx:27.1};
const rng=s=>()=>((s=(s*16807)%2147483647)/2147483647);
const puck=o=>Object.assign({x:0,y:0,z:0,vx:0,vy:0,vz:0,in:0},o);
const run=(P,T,blocks,r)=>{ const ev=[]; for(let t=0;t<T;t+=1/60) H.slide(P,r||R,1/60,(w,v)=>ev.push(w),blocks); return ev; };

test('skating: speeds up, tops out, stops, then goes backwards',()=>{
  const s={vx:0,vy:0}; for(let i=0;i<60;i++) H.glide(s,1,0,1,0,1/60); assert.ok(s.vx>3.5&&s.vx<7,'after 1 s '+s.vx);
  for(let i=0;i<900;i++) H.glide(s,1,0,1,0,1/60); assert.ok(s.vx>8&&s.vx<=9.7,'top '+s.vx);
  let t=0; while(s.vx>.05&&t<5){ H.glide(s,1,0,-1,0,1/60); t+=1/60; } assert.ok(t>.6&&t<1.6,'stops in '+t);
  for(let i=0;i<90;i++) H.glide(s,1,0,-1,0,1/60); assert.ok(s.vx<-1&&s.vx>=-5.01,'backwards '+s.vx); });
test('a carve keeps its speed and never gains any',()=>{
  const s={vx:7,vy:0}; let a=0; for(let i=0;i<90;i++){ a-=H.turnRate(1,Math.hypot(s.vx,s.vy))*Math.PI/180/60; H.glide(s,Math.cos(a),Math.sin(a),0,1,1/60); }
  const v=Math.hypot(s.vx,s.vy); assert.ok(v>5&&v<=7.001,'speed '+v); assert.ok(Math.abs(a)>1,'turned '+a); });
test('the boards and the nets keep you out, and let you slide along',()=>{
  const v={x:0,y:13,vx:5,vy:3}; H.keepIn(v,R,.42); assert.ok(v.y<=R.B-.42+1e-9&&v.vx>4.5&&v.vy<=0);
  const c={x:30,y:12.5,vx:3,vy:3}; H.keepIn(c,R,.42); assert.ok(Math.hypot(c.x-(R.A-R.Rr),c.y-(R.B-R.Rr))<=R.Rr-.42+1e-6);
  const n={x:27.3,y:.1,vx:4,vy:0}; H.netOut(n,R.gx); assert.ok(n.x<R.gx-.34||n.x>R.gx+1.3); });
test('the aim: right on the screen is right in the net, at either end',()=>{
  for(const e of [-1,1]){ const a=H.aimStart(e*15,2,e,0,R.gx); assert.equal(a.e,e); const y=a.y; H.aimPoint(a,.3,.2); assert.ok(e*(y-a.y)>.29); }
  assert.equal(H.aimStart(0,0,0,1,R.gx),null); });
test('a clean shot goes where it is aimed; bar, post, over and wide are not goals',()=>{
  const mid=()=>.5, fire=(y,z,q)=>{ const P=puck({x:17}); Object.assign(P,H.shot(P,{x:R.gx,y,z},q,0,0,mid)); return [P,run(P,.7)]; };
  for(const y of [-.75,0,.75]) for(const z of [.05,.5,1.0]) for(const q of [0,.5,1]){ const [P,ev]=fire(y,z,q); assert.ok(ev.includes('goal'),[y,z,q,ev]); assert.equal(P.in,1); }
  assert.ok(fire(0,1.22,.5)[1].includes('bar')); assert.ok(fire(.915,.05,.5)[1].includes('post'));
  assert.ok(!fire(0,1.42,.5)[1].includes('goal')); assert.ok(!fire(1.1,.1,.5)[1].includes('goal')); });
test('the puck never leaves the rink and never gets into a net from behind or the side',()=>{
  const r=rng(7); for(let i=0;i<300;i++){ const P=puck({x:(r()-.5)*50,y:(r()-.5)*22}); if(Math.abs(P.x)>26) P.x=26*Math.sign(P.x); const behind=i%3===0; if(behind){ P.x=29.4; P.y=(r()-.5)*4; }
    const a=r()*7, v=35*r(); P.vx=behind?-Math.abs(Math.cos(a)*v):Math.cos(a)*v; P.vy=behind?0:Math.sin(a)*v; P.vz=r()*4; let goals=0; H.slide(P,R,.12,w=>{ if(w==='goal') goals++; }); if(behind) assert.equal(goals,0,'from behind');
    run(P,2); assert.ok(Math.abs(P.x)<=R.A&&Math.abs(P.y)<=R.B&&isFinite(P.z)&&P.z>=0,JSON.stringify(P)); } });
const pct=(lv,q,corner,seed)=>{ const r=rng(seed), L=H.LEVELS[lv]; let n=0; for(let i=0;i<400;i++){ const g=H.newGoalie(1,R.gx), P=puck({x:R.gx-6-r()*5,y:(r()-.5)*7}); for(let k=0;k<60;k++) H.goalie(g,1/60,P,L,false);
    const y=corner?(r()<.5?-.7:.7):(r()-.5)*.8, z=corner?(r()<.5?.12:1.0):.1+r()*.5; Object.assign(P,H.shot(P,{x:R.gx,y,z},q,4,0,r));
    for(let k=0;k<60&&!P.in;k++){ H.goalie(g,1/60,P,L,true); let s=0; H.slide(P,R,1/60,w=>{ if(w==='save') s=1; },[g]); if(s) break; } if(P.in) n++; } return n/400; };
test('the goalie can be beaten, more in the corners, less when he is good',()=>{
  const t={}; for(const lv of ['easy','normal','hard']){ t[lv]=[pct(lv,.8,true,5),pct(lv,.8,false,6)]; } console.log(JSON.stringify(t));
  assert.ok(t.easy[0]>t.normal[0]&&t.normal[0]>t.hard[0]); for(const lv in t) assert.ok(t[lv][0]>t[lv][1]&&t[lv][0]>.08&&t[lv][0]<.9,lv+t[lv]); });
test('the other skater gets the puck, brings it down the ice and shoots; a deke beats him',()=>{
  const r=rng(11), P=puck({x:0,y:4}), v={x:12,y:-3,vx:0,vy:0,a:0,edge:0}; let hold='', shot=0; const me={x:-20,y:-10,vx:0,vy:0,bx:-20,by:-9};
  for(let i=0;i<60*25&&!shot;i++){ const w=H.rival(v,1/60,{P,hold,me,r:R,e:-1,deked:9},H.LEVELS.normal,r); if(!hold&&Math.hypot(v.x-P.x,v.y-P.y)<1.4) hold='riv'; if(hold){ P.x=v.x; P.y=v.y; } if(w==='shoot') shot=1; assert.ok(Math.abs(v.x)<=R.A&&Math.abs(v.y)<=R.B); }
  assert.equal(shot,1); const w={x:0,y:0,vx:0,vy:0,a:0,edge:0}; H.rival(w,1/60,{P,hold:'me',me:{x:2,y:0,vx:0,vy:0,bx:1,by:0},r:R,e:-1,deked:.2},H.LEVELS.hard,()=>0); assert.ok(w.stun>.5); });
