/* Tyres and driven wheels: js/tires.js (wheelspin, donuts, front drive running wide, handbrake turns) and that the game uses it. */
const test=require('node:test'), A=require('assert'), {page,load,run,read}=require('./load');
const c=load(page({}),'js/tires.js'), T=run(c,'TIRES'), D=57.3;
const CAR={muscle70:{a0:6,pm:68},explorer:{a0:7.8,pm:86},snowplow:{a0:2.8,pm:400}};
/* a car on the keys: ctl(t,state) => {deg: front wheels, t: gas, hand} */
function drive(key,wheels,ctl,{sec=6,u=0,mu=1,world=1,dt=1/60}={}){ const s=T.setup(key,wheels,'off'), P=CAR[key], o={on:false,vy:0,ws:0}, L=3.05, r={maxU:0,spin:0,maxYaw:0,slip:0}; let yr=0,h=0;
  for(let t=0;t<sec;t+=dt){ const c=ctl(t,{u,o}), st=c.deg/D+(c.free?T.caster(o,u):0); if(o.ws>.5||c.hand&&Math.abs(u)>2.5) o.on=true;
    const q=T.step(o,{u,yr,steer:st,t:c.t||0,hand:c.hand,drv:s.drv,pull:T.pull(s.own,s.drv,P.a0,s.hold),punch:s.punch,pm:P.pm,A:8.8*mu,mu,L,world},dt); u=q.u;
    if(o.on) yr=q.yr; else { const k=Math.tan(st)/L; yr+=(u*world*Math.sign(k)*Math.min(Math.abs(k),8.8*mu/Math.max(u*u,.1))-yr)*dt/.13; o.vy*=Math.exp(-8*dt); }
    if(o.on&&T.done(o,u,q.rear,c.hand)) o.on=false;
    h+=yr*dt; r.maxU=Math.max(r.maxU,u); if(o.ws>1) r.spin+=dt; r.maxYaw=Math.max(r.maxYaw,Math.abs(yr)*D); if(u>3) r.slip=Math.max(r.slip,Math.abs(Math.atan2(o.vy,u))*D);
    A.ok([u,yr,o.vy,o.ws].every(Number.isFinite)); }
  return {...r,u,turn:h*D,on:o.on}; }
const floor=deg=>()=>({deg,t:1});

test('floored from a stop with the wheels turned: rear drive does donuts, front drive runs wide, all-wheel drive is between',()=>{ for(const world of [1,3]){
  const rwd=drive('explorer','rwd',floor(30),{world}), fwd=drive('explorer','fwd',floor(30),{world}), awd=drive('explorer','awd',floor(30),{world});
  A.ok(rwd.turn>360,'rwd '+rwd.turn); A.ok(fwd.turn<rwd.turn/3,'fwd '+fwd.turn); A.ok(awd.turn>fwd.turn&&awd.turn<rwd.turn,'awd '+awd.turn);
  A.ok(rwd.maxU<9,'a donut stays put'); A.ok(rwd.maxYaw<270,'not a blur '+rwd.maxYaw); } });
test('floored straight ahead: spins, stays straight, then hooks up',()=>{ const r=drive('muscle70','',floor(0),{sec:6}); A.ok(r.spin>1&&r.spin<4,String(r.spin)); A.ok(Math.abs(r.turn)<1); A.strictEqual(r.on,false); A.ok(r.u>20); });
test('half a pedal does not spin the tyres',()=>{ A.strictEqual(drive('muscle70','',()=>({deg:0,t:.5})).spin,0); });
test('all-wheel drive launches hardest, front drive least',()=>{ const v=w=>drive('explorer',w,floor(0),{sec:2}).u; A.ok(v('awd')>v('rwd')&&v('rwd')>v('fwd')); });
test('gas in a bend swings the tail of a rear-drive car, easing off saves it',()=>{ const r=drive('muscle70','',t=>({deg:t<1.4?11:0,t:t<1.4?1:0,free:true}),{u:13,sec:5}); A.ok(r.slip>1); A.strictEqual(r.on,false); A.ok(Math.abs(r.turn)<100&&r.u>8,JSON.stringify(r)); });
test('no gas, no slide: a bend within the grip never triggers it',()=>{ const r=drive('muscle70','',()=>({deg:6,t:0}),{u:13,sec:3}); A.strictEqual(r.on,false); A.strictEqual(r.spin,0); });
test('the handbrake turns the car round, but stops it straight',()=>{ A.ok(drive('explorer','',t=>({deg:t<1?11:0,hand:t<1}),{u:13,sec:4}).turn>90); const s=drive('explorer','',()=>({deg:0,hand:true}),{u:13,sec:5}); A.ok(Math.abs(s.turn)<1&&Math.abs(s.u)<1); });
test('snow spins easily; a plow truck never does on dry road',()=>{ A.ok(drive('muscle70','',()=>({deg:0,t:.5}),{mu:.45}).spin>1); A.strictEqual(drive('snowplow','',floor(0)).spin,0); });
test('the same at any frame rate',()=>{ const a=drive('muscle70','',floor(0),{dt:1/120}).u, b=drive('muscle70','',floor(0),{dt:1/30}).u; A.ok(Math.abs(a-b)<1,a+' '+b); });
test('settings: old cars have no traction control, the rest do; both can be changed',()=>{ A.strictEqual(T.setup('muscle70','','auto').tc,false); A.strictEqual(T.setup('explorer','','auto').tc,true);
  A.strictEqual(T.setup('muscle70','','on').tc,true); A.strictEqual(T.setup('explorer','rwd','off').drv,'rwd'); A.strictEqual(T.setup('explorer','','off').drv,'awd'); });
test('every car with real figures has a drivetrain, and tires.js loads before game.js',()=>{ const g=read('js/game.js'), list=g.slice(g.indexOf('const CARS={'),g.indexOf('const isTesla'));
  const keys=[...list.matchAll(/\n  (\w+):\{name:[\s\S]*?(?=\n  (?:\w+:\{|\/\/)|\n\};)/g)].filter(m=>/perf:/.test(m[0])&&!/sled:true/.test(m[0])).map(m=>m[1]); A.ok(keys.length>=15,String(keys.length)); for(const k of keys) A.ok(T.SPEC[k],k);
  const h=read('index.html'); A.ok(h.indexOf('js/tires.js')>0&&h.indexOf('js/tires.js')<h.indexOf('js/game.js')); });
