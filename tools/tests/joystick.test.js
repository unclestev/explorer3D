/* A flight / farm joystick (js/enh/joystick.js) next to controls.js and wheel.js, with made-up gamepads */
const test=require('node:test'), assert=require('node:assert'); const {page,load,run}=require('./load.js');
const ID='SimTask FarmStick (Vendor: 044f Product: 0001)';
const dev=(id,n,b,o)=>Object.assign({id,connected:true,mapping:'',axes:Array(n).fill(0),buttons:Array.from({length:b},()=>({pressed:false,value:0}))},o);
function make(list){ const c=page({mode:'walk',S:{camB:0},LOOK:{yaw:0,pitch:0},dirty:false}); c.navigator.getGamepads=()=>list; load(c,'js/enh/controls.js','js/enh/joystick.js','js/enh/wheel.js'); c.fired=[]; 
  c.WALK={jump:()=>c.fired.push('jump'),toggle:()=>c.fired.push('walk')}; c.JET={gear:()=>c.fired.push('gear'),toggle:()=>{},engine:()=>c.fired.push('engine')};
  c.step=(ms=20)=>{ c.clock.t+=ms; return c.JOY.read(); }; return c; }
const stick=()=>{ const g=dev(ID,10,32); g.axes[9]=1.2857; return g; };
const press=(g,i,on)=>{ g.buttons[i]={pressed:on,value:on?1:0}; };

test('a farm stick is a joystick, not a wheel; a G29 stays a wheel',()=>{ const g=stick(), w=dev('G29 Driving Force Racing Wheel',10,25), c=make([g,w]);
  assert.equal(c.JOY.is(g),true); assert.equal(c.JOY.is(w),false); assert.equal(c.WHEEL.device().id,w.id);
  const only=make([stick()]); assert.equal(only.WHEEL.device(),null); assert.equal(only.WHEEL.read(),null); });
test('tilt works without any setup, and counts as used only on foot or in the air',()=>{ const g=stick(), c=make([g]); let q=c.step(); assert.equal(q.used,false);
  g.axes[1]=-1; g.axes[0]=.5; q=c.step(); assert.equal(q.y,1); assert.ok(q.x>.2&&q.x<.5); assert.equal(q.used,true);
  c.mode='car'; assert.equal(c.step().used,false); });
test('an axis resting at its end (a slider) is no twist',()=>{ const g=stick(); g.axes[5]=-1; const c=make([g]); assert.equal(c.step().tw,0); g.axes[5]=0; c.step(); g.axes[5]=1; assert.equal(c.step().tw,1); });
test('the hat looks around',()=>{ const g=stick(), c=make([g]); c.step(); g.axes[9]=-1+2/3.5; c.step(100); assert.ok(c.LOOK.yaw>0); });
test('buttons: jump on foot, landing gear in the jet; throttle is held',()=>{ const g=stick(), c=make([g]); c.step(); press(g,0,true); c.step(); assert.deepEqual([...c.fired],['jump']); press(g,0,false); c.step();
  press(g,1,true); c.step(); assert.equal(c.fired.includes('gear'),false); press(g,1,false); c.step(); c.mode='jet'; press(g,1,true); c.step(); assert.ok(c.fired.includes('gear'));
  press(g,4,true); c.step(); assert.equal(c.CTRL.held('jetThrUp'),true); press(g,4,false); c.step(); assert.equal(c.CTRL.held('jetThrUp'),false); });
test('changing a button: takes over in the same place, shares otherwise, survives a restart, resets',()=>{ const g=stick(), c=make([g]); c.step();
  c.JOY.bind('jump',7); let L=c.CTRL.layout('joy',ID); assert.equal(L.jump[0].b,7); assert.equal(L.walk,undefined); assert.equal(L.shoot[0].b,0); assert.ok(L.joyX);
  c.JOY.bind('jetGear',7); L=c.CTRL.layout('joy',ID); assert.equal(L.jump[0].b,7); assert.equal(L.jetGear[0].b,7);
  const d=page({}); d.localStorage.setItem('ydJoy',c.localStorage.getItem('ydJoy')); d.navigator.getGamepads=()=>[g]; load(d,'js/enh/controls.js','js/enh/joystick.js'); assert.equal(d.CTRL.layout('joy',ID).jump[0].b,7);
  c.JOY.reset(); assert.equal(c.CTRL.layout('joy',ID).walk[0].b,7); });
test('setup learns axes that sit elsewhere or run backwards, the thumb stick and the throttle buttons',()=>{ const ID='Flight Joystick (Vendor: 1111 Product: 0001)', g=Object.assign(stick(),{id:ID}), c=make([g]); c.step(); assert.equal(c.JOY.setup(),true);
  const move=(i,v)=>{ for(const k of [.4,.8,1,.5,0]){ g.axes[i]=v*k; c.step(); } };
  move(3,1); move(2,-1); move(6,1); move(0,.8); move(1,-.8); for(const i of [20,21]){ press(g,i,true); c.step(); press(g,i,false); c.step(); }
  assert.equal(c.JOY.prompt,''); g.axes[3]=1; let q=c.step(); assert.equal(q.y,1); g.axes[3]=0; g.axes[2]=-1; q=c.step(); assert.equal(q.x,1); assert.equal(q.y,0); g.axes[2]=0; g.axes[1]=-.8; q=c.step(); assert.equal(q.ly,1); assert.equal(q.y,0);
  const L=c.CTRL.layout('joy',ID); assert.equal(L.jetThrUp[0].b,20); assert.equal(L.jetThrDn[0].b,21); });
test('setup: a button skips a step, a hat needs no learning, nothing moving stops it',()=>{ const g=stick(), opened=[], c=make([g]); c.step(); c.CTRLVIEW={open:t=>opened.push(t),learn:()=>opened.push('learn')}; c.JOY.setup(); const tap=i=>{ press(g,i,true); c.step(); press(g,i,false); c.step(); };
  tap(2); tap(2); tap(2); assert.match(c.JOY.prompt,/4 of 5/); g.axes[9]=0; c.step(); g.axes[9]=1.2857; c.step(); assert.equal(c.JOY.prompt,''); assert.deepEqual(opened,['joy','learn']);      /* the FarmStick's buttons come next, on the Controls screen */
  const e=make([stick()]); e.step(); e.JOY.setup(); for(let i=0;i<400;i++) e.step(100); assert.equal(e.JOY.prompt,''); assert.equal(e.localStorage.getItem('ydJoy'),null); });
test('a device with an unknown name becomes the joystick by setting it up',()=>{ const g=dev('Generic USB (Vendor: 1234 Product: 0001)',6,12), c=make([g]); assert.equal(c.JOY.id(),null); c.JOY.setup();
  for(const v of [-.6,-1,0]){ g.axes[1]=v; c.step(); } for(let i=0;i<6;i++){ press(g,0,true); c.step(); press(g,0,false); c.step(); } assert.equal(c.JOY.id(),g.id); assert.equal(c.WHEEL.device(),null); });
test('the Controls screen open or unplugging: the stick rests',()=>{ const g=stick(), c=make([g]); c.step(); g.axes[1]=-1; c.step(); c.CTRL.paused=true; assert.equal(c.step().y,0); c.CTRL.paused=false; assert.equal(c.step().y,1); g.connected=false; assert.equal(c.step(),null); assert.equal(c.JOY.out.used,false); assert.equal(c.JOY.out.y,0); });
test('every place of the FarmStick has a name and real jobs',()=>{ const c=make([stick()]), ids=c.JOY.SPOTS.map(s=>s[0]); assert.equal(new Set(ids).size,ids.length); for(const [,n,acts] of c.JOY.SPOTS){ assert.ok(n); for(const a of acts) assert.ok(c.CTRL.ACT[a],a); } });
test('pressing each button: jobs follow the places, guesses go, own changes move along later',()=>{ const g=stick(), c=make([g]); c.step(); c.JOY.bind('jump',9); c.JOY.setSpots({trig:14,l1:3,h2:3+1});
  let L=c.CTRL.layout('joy',ID); assert.equal(L.jump[0].b,14); assert.equal(L.walk[0].b,3); assert.equal(L.jetGear[0].b,4); assert.equal(L.engine,undefined); assert.equal(c.CTRL.btnName('joy',14),'Trigger');
  c.fired.length=0; press(g,14,true); c.step(); press(g,14,false); c.step(); assert.deepEqual([...c.fired],['jump']);
  c.JOY.bind('jump',3); assert.equal(c.CTRL.layout('joy',ID).walk,undefined); c.JOY.setSpots({l1:20}); assert.equal(c.CTRL.layout('joy',ID).jump[0].b,20); c.JOY.reset(); assert.equal(c.CTRL.layout('joy',ID).walk[0].b,20); });
test('a thumbwheel that is an axis is learned as two buttons and holds the throttle',()=>{ const g=stick(), c=make([g]), got=[]; c.step(); assert.equal(c.JOY.learn(i=>got.push(i)),true);
  for(const v of [.3,.9,1,1,0]){ g.axes[7]=v; c.step(); } for(let i=0;i<20;i++) c.step(); for(const v of [-.8,-1,0]){ g.axes[7]=v; c.step(); } for(let i=0;i<20;i++) c.step(); g.axes[0]=1; c.step(); g.axes[0]=0; c.step();
  assert.deepEqual(got,[40,41]); press(g,5,true); c.step(); press(g,5,false); c.step(); assert.deepEqual(got,[40,41,5]); c.JOY.learn(null); c.JOY.setSpots({whU:40,whD:41}); c.mode='jet'; g.axes[7]=1; c.step(); assert.equal(c.CTRL.held('jetThrUp'),true); assert.equal(c.CTRL.held('jetThrDn'),false); g.axes[7]=-1; c.step(); assert.equal(c.CTRL.held('jetThrUp'),false); assert.equal(c.CTRL.held('jetThrDn'),true); });
/* ---------- the Saitek AV8R: known numbers, two throttle levers, a mode switch ---------- */
const AVID='Saitek Aviator (Vendor: 06a3 Product: 0461)';
const av=()=>{ const g=dev(AVID,10,14); g.axes[9]=1.2857; g.axes[2]=g.axes[6]=1; return g; };
test('AV8R: its buttons have places and jobs without any setup',()=>{ const g=av(), c=make([g]); c.step(); assert.equal(c.JOY.model(c.JOY.id()),'av8r'); const L=c.CTRL.layout('joy',AVID);
  assert.equal(L.jetGun[0].b,0); assert.equal(L.jetFire[0].b,1); assert.equal(L.jetGear[0].b,4); assert.equal(L.view[0].b,11); assert.equal(c.CTRL.btnName('joy',4),'T1'); assert.ok(L.joyTh); assert.equal(c.CTRL.layout('joy',ID).joyTh,undefined);
  for(const [,n,acts] of c.JOY.MODELS.av8r.spots){ assert.ok(n); for(const a of acts) assert.ok(c.CTRL.ACT[a],a); }
  c.mode='jet'; press(g,12,true); c.step(); assert.equal(c.CTRL.held('jetSwAA'),true); press(g,12,false); press(g,13,true); c.step(); assert.equal(c.CTRL.held('jetSwAA'),false); assert.equal(c.CTRL.held('jetSwAG'),true); });
test('AV8R: levers read 0 to 1, one engine each; a stick without levers reads null',()=>{ const g=av(), c=make([g]); let q=c.step(); assert.deepEqual([q.tl,q.tr],[0,0]); g.axes[2]=-1; q=c.step(); assert.deepEqual([q.tl,q.tr],[1,0]); g.axes[6]=0; q=c.step(); assert.ok(Math.abs(q.tr-.5)<.02);
  const d=make([stick()]); q=d.step(); assert.equal(q.tl,null); });
test('AV8R: setup learns levers that sit elsewhere or run the other way',()=>{ const g=av(); g.axes[2]=g.axes[6]=0; g.axes[3]=g.axes[4]=-1; const c=make([g]); c.step(); c.JOY.setup(); const tap=i=>{ press(g,i,true); c.step(); press(g,i,false); c.step(); };
  assert.match(c.JOY.prompt,/1 of 6/); tap(0); tap(0); tap(0); assert.match(c.JOY.prompt,/BOTH throttle/); tap(0); g.axes[3]=1; c.step(); tap(0); g.axes[4]=1; c.step(); tap(0); assert.equal(c.JOY.prompt,'');
  let q=c.step(); assert.deepEqual([q.tl,q.tr],[1,1]); g.axes[3]=-1; q=c.step(); assert.deepEqual([q.tl,q.tr],[0,1]); });
test('buttons changed before the weapons existed keep their jobs and get the new ones where free',()=>{ const g=stick(), c=make([g]); c.localStorage.setItem('ydJoy',JSON.stringify({[ID]:{on:true,spots:{trig:14,h3:3,f2:4},binds:{jump:[14],jetGear:[3]}}}));
  const d=page({mode:'jet'}); d.localStorage.setItem('ydJoy',c.localStorage.getItem('ydJoy')); d.navigator.getGamepads=()=>[g]; load(d,'js/enh/controls.js','js/enh/joystick.js'); const L=d.CTRL.layout('joy',ID);
  assert.equal(L.jump[0].b,14); assert.equal(L.jetGun[0].b,14); assert.equal(L.jetGear[0].b,3); assert.equal(L.jetFire,undefined); assert.equal(L.jetWpn[0].b,4);
  d.JOY.unbind('jetGun'); assert.equal(d.CTRL.layout('joy',ID).jetGun,undefined); });
test('two sticks plugged in: the one whose button is pressed is used',()=>{ const a=stick(), b=av(), c=make([a,b]); c.step(); c.step(); assert.equal(c.JOY.id(),ID); press(b,3,true); c.step(); assert.equal(c.JOY.id(),AVID); });
test('the car horn is silent in the jet, where its button is something else',()=>{ const g=av(), c=make([g]); c.step(); c.mode='car'; press(g,8,true); c.step(); assert.equal(c.CTRL.held('horn'),true); c.mode='jet'; assert.equal(c.CTRL.held('horn'),false); });
