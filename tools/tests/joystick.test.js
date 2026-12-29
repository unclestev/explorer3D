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
test('setup learns axes that sit elsewhere or run backwards, the thumb stick and the throttle buttons',()=>{ const g=stick(), c=make([g]); c.step(); assert.equal(c.JOY.setup(),true);
  const move=(i,v)=>{ for(const k of [.4,.8,1,.5,0]){ g.axes[i]=v*k; c.step(); } };
  move(3,1); move(2,-1); move(6,1); move(0,.8); move(1,-.8); for(const i of [20,21]){ press(g,i,true); c.step(); press(g,i,false); c.step(); }
  assert.equal(c.JOY.prompt,''); g.axes[3]=1; let q=c.step(); assert.equal(q.y,1); g.axes[3]=0; g.axes[2]=-1; q=c.step(); assert.equal(q.x,1); assert.equal(q.y,0); g.axes[2]=0; g.axes[1]=-.8; q=c.step(); assert.equal(q.ly,1); assert.equal(q.y,0);
  const L=c.CTRL.layout('joy',ID); assert.equal(L.jetThrUp[0].b,20); assert.equal(L.jetThrDn[0].b,21); });
test('setup: a button skips a step, a hat needs no learning, nothing moving stops it',()=>{ const g=stick(), c=make([g]); c.step(); c.JOY.setup(); const tap=i=>{ press(g,i,true); c.step(); press(g,i,false); c.step(); };
  tap(2); tap(2); tap(2); assert.match(c.JOY.prompt,/4 of 7/); g.axes[9]=0; c.step(); g.axes[9]=1.2857; c.step(); assert.match(c.JOY.prompt,/6 of 7/); tap(3); tap(4); assert.equal(c.JOY.prompt,'');
  const e=make([stick()]); e.step(); e.JOY.setup(); for(let i=0;i<400;i++) e.step(100); assert.equal(e.JOY.prompt,''); assert.equal(e.localStorage.getItem('ydJoy'),null); });
test('a device with an unknown name becomes the joystick by setting it up',()=>{ const g=dev('Generic USB (Vendor: 1234 Product: 0001)',6,12), c=make([g]); assert.equal(c.JOY.id(),null); c.JOY.setup();
  for(const v of [-.6,-1,0]){ g.axes[1]=v; c.step(); } for(let i=0;i<6;i++){ press(g,0,true); c.step(); press(g,0,false); c.step(); } assert.equal(c.JOY.id(),g.id); assert.equal(c.WHEEL.device(),null); });
test('the Controls screen open or unplugging: the stick rests',()=>{ const g=stick(), c=make([g]); c.step(); g.axes[1]=-1; c.step(); c.CTRL.paused=true; assert.equal(c.step().y,0); c.CTRL.paused=false; assert.equal(c.step().y,1); g.connected=false; assert.equal(c.step(),null); assert.equal(c.JOY.out.used,false); assert.equal(c.JOY.out.y,0); });
