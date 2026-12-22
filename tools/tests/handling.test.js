/* Handling: js/handling.js (steering keys, cornering, braking, lean) and that the game uses it. */
const test=require('node:test'), A=require('assert'), {page,load,run,read}=require('./load');
const c=load(page({}),'js/handling.js'), H=run(c,'HANDLING'), WB=3.05, MPH=2.237, rad=d=>d*Math.PI/180;
const hold=(sec,mph,fine,s=0,dt=1/60)=>{ for(let t=0;t<sec-1e-9;t+=dt) s=H.steerKey(s,1,mph/MPH,dt,fine); return s; };
const radius=(mph,deg,world=1,mu=1)=>1/Math.abs(H.curve(mph/MPH,rad(deg),WB,H.latMax('car',mu,mph/MPH,world)));
const g=(mph,r)=>(mph/MPH)**2/r/9.81;

test('a quick tap is a nudge, holding builds up, slower at speed',()=>{
  for(const mph of [30,60]) A.ok(hold(.1,mph)>.05&&hold(.1,mph)<.16,`${mph} mph tap ${hold(.1,mph)}`);
  A.ok(hold(.4,3)>.999); A.ok(hold(.5,30)<.9&&hold(.65,30)>.99); A.ok(hold(.8,70)<.9&&hold(1.05,70)>.99); });
test('the same at any frame rate',()=>{ A.ok(Math.abs(hold(.3,45,false,0,1/120)-hold(.3,45,false,0,1/20))<.02); });
test('Shift holds it to about a third, also when pressed late',()=>{ A.ok(Math.abs(hold(2,45,true)-.35)<1e-6); A.ok(Math.abs(hold(1,45,true,1)-.35)<1e-6); });
test('letting go straightens, the other arrow straightens at once',()=>{ let s=1; for(let i=0;i<60;i++) s=H.steerKey(s,0,20,1/60); A.strictEqual(s,0);
  s=1; for(let i=0;i<11;i++) s=H.steerKey(s,-1,20,1/60); A.ok(s<=.02&&s>-.05,String(s)); });
test('from full gas, the brake key is fully on within half a second',()=>{ let p=1,t=0; while(p>-1&&t<2){ p=H.pedalKey(p,-1,1/60); t+=1/60; } A.ok(t<.5,String(t)); });
test('no turning on a dime: about .9 g on dry road whatever the wheel does',()=>{
  for(const mph of [30,45,60,80,120]) for(const deg of [6,12,29]) for(const w of [1,3]) A.ok(g(mph,radius(mph,deg,w))<.905,`${mph} mph ${deg} deg`);
  A.ok(radius(60,29)>80&&radius(80,29)>140); A.ok(radius(30,29)<24); });
test('slow and gentle turns are exact, and more steering never turns tighter once sliding',()=>{
  A.ok(Math.abs(radius(8,29)-WB/Math.tan(rad(29)))<1e-6); A.ok(Math.abs(radius(60,1)-WB/Math.tan(rad(1)))<1e-6); A.ok(radius(60,25)>=radius(60,8)-1e-6); });
test('wet and snow run wider; chase view opens bends only above 35 mph',()=>{ A.ok(radius(45,10,1,.45)>2*radius(45,10));
  A.strictEqual(radius(30,29,3),radius(30,29,1)); A.ok(Math.abs(radius(75,29,3)/radius(75,29,1)-1.5)<.02); });
test('60 to 0 at full brakes: about 38 m of ground in both views',()=>{ for(const w of [1,3]){ const v=60/MPH, d=v*v/(2*28*H.brakeK(w))*w; A.ok(d>36&&d<41,String(d)); } });
test('the body leans with the cornering force and settles',()=>{ const o={roll:0}; let top=0; for(let i=0;i<180;i++){ H.lean(o,8.8,1/60); top=Math.max(top,o.roll); }
  A.ok(Math.abs(o.roll-8.8/9.81*.065)<1e-4); A.ok(top>o.roll*1.03&&top<o.roll*1.2); });
test('handling.js loads before game.js',()=>{ const h=read('index.html'); A.ok(h.indexOf('js/handling.js')>0&&h.indexOf('js/handling.js')<h.indexOf('js/game.js')); });
