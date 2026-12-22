/* Walking and running (js/enh/gait.js): a planted foot must not slide, nothing may jump, and standing still means hands at the sides. */
const test=require('node:test'), A=require('assert'), {page,load}=require('./load');
const G=load(page({}),'js/enh/gait.js').GAIT, TAU=Math.PI*2, SPEEDS=[.4,.8,1.4,2,2.6,3.4,4.5,5.4], copy=o=>JSON.parse(JSON.stringify(o));

test('a foot that is flat on the ground moves back exactly as fast as the ground',()=>{
  for(const v of SPEEDS){ const D=G.duty(v), T=1/G.cadence(v), n=400; let seen=0;
    for(let i=0;i<n;i++){ const p=i/n, q=p+.001; if(p<D*.22||q>D*.48) continue; const a=copy(G.at(v,p*TAU).L), b=copy(G.at(v,q*TAU).L); seen++;
      A.ok(Math.abs((b.z-a.z)/(.001*T)-v)<.03*v+.01,`${v} m/s at ${p}: foot ${((b.z-a.z)/(.001*T)).toFixed(2)}`); }
    A.ok(seen>5); } });

test('nothing jumps: not through a step, and not when the speed changes',()=>{
  const flat=o=>[o.hip.x,o.hip.y,o.hip.yaw,o.hip.roll,o.lean,o.twist,o.L.y,o.L.z,o.L.pitch,o.R.y,o.R.z,o.R.pitch,o.armL.swing,o.armL.flex,o.armR.swing,o.armR.flex,o.curl];
  const near=(a,b,lim,m)=>a.forEach((x,i)=>A.ok(Math.abs(x-b[i])<lim,`${m}: part ${i} jumps ${(b[i]-x).toFixed(3)}`));
  for(const v of SPEEDS){ let was=flat(G.at(v,0)); for(let i=1;i<=500;i++){ const now=flat(G.at(v,i/500*TAU)); near(was,now,.07,v+' m/s'); was=now; } }
  for(let k=0;k<8;k++){ let was=flat(G.at(0,k)); for(let v=.01;v<6;v+=.01){ const now=flat(G.at(v,k)); near(was,now,.07,'speeding up at '+v.toFixed(2)); was=now; } } });

test('standing still: both sides alike, whatever part of a step you stopped in',()=>{
  const a=copy(G.at(0,0)); for(let p=0;p<7;p+=.5) A.deepStrictEqual(JSON.stringify(G.at(0,p).armR),JSON.stringify(a.armR));
  A.strictEqual(a.armL.swing,a.armR.swing); A.ok(Math.abs(a.armL.swing)<.06,'upper arms hang down'); A.ok(a.armL.flex>.15&&a.armL.flex<.5,'elbows bent a little, so the hands rest in front of the hips');
  A.ok(Math.abs(a.L.z-a.R.z)<.001&&Math.abs(a.L.pitch)<.001); });

test('the legs always reach a foot on the ground',()=>{ const B=G.BODY, top=B.ay+B.leg*.9975;
  for(const v of SPEEDS) for(let i=0;i<200;i++){ const o=G.at(v,i/200*TAU); for(const f of [o.L,o.R]) if(!f.air) A.ok(Math.hypot(top+o.hip.y-f.y,f.z)<=B.leg+.004,`${v} m/s, ${i}`); } });

test('arms go with the opposite leg, and running has a moment with both feet off the ground',()=>{
  const o=G.at(1.4,.1); A.ok(o.armR.swing>o.armL.swing,'left heel down: right arm ahead');
  const air=v=>{ let n=0; for(let i=0;i<200;i++){ const q=G.at(v,i/200*TAU); if(q.L.air&&q.R.air) n++; } return n; };
  A.strictEqual(air(1.4),0); A.ok(air(4.5)>10); });
