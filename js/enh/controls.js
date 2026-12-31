/* Controls: every action in the game and which key / wheel button / controller button does it (owner 2026-11-22:
   "a key mapping interface like in ATS, but with ... visually seeing which buttons on the G29 are mapped"). One place
   for all bindings, instead of each file listening for its own keys, so the Controls screen (js/enh/controls-view.js)
   always shows what really happens.
   Phase 1 (now): the default layouts below, shown on the Controls screen; nothing is customisable yet. Planned next:
   custom profiles (copy a default, rebind, export / import). The shapes here are built for that: a layout is plain data
   {action id: [bindings]}, saved later as JSON per device kind, and the lookups (held / dispatch) only read layouts.
   Bindings
     keyboard  KeyboardEvent.code strings, [primary, secondary] (code = the physical key, so it works on any keyboard layout)
     wheel     {b:n} a button (Gamepad API index, counting from 0), {b:[n,m]} both together (a combo), {axis:n}, {pedal:'gas'},
               {hat:1} the D-pad, {shift:n} a shifter slot (also a button index; shown on the shifter drawing)
     pad       standard-layout controller: same shapes
     joy       flight / farm joystick (js/enh/joystick.js): {b:n} and {ax:'x'|'y'|'tw'|'look'|'thL'|'thR'}; the player can change its buttons
   Action types: press (fires once), hold (true while held), axis (analog; read by js/enh/wheel.js and js/game.js).
   Combos: when the second button of a pair goes down within 0.25 s of the first, the pair's action fires instead, and the
   first button's own action is undone if it can be (a turn signal is pressed again to cancel it).
   window.CTRL = {ACTIONS, GROUPS, DEFAULTS, layout(kind,id), held(action), poll(gamepad,kind), keyName(code),
                  btnName(kind,i) (a PlayStation pad's own names: js/enh/pspad.js), live, paused, onLive(fn)} */
(()=>{
'use strict';
const say=(m,ms)=>{ if(typeof toast==='function') toast(m,ms||1400); };
const has=o=>typeof o!=='undefined'&&o;
const GROUPS=['Driving','Gears','Car','Lights & signals','View','Music & voice','Getting around','Snow plow','Garbage truck','F/A-18','Bowling','Joystick','Game'];
// run: what a press does. undo: how to take back a press (used by combos). note: shown on the Controls screen.
const A=[
  {id:'steerL',  g:'Driving', label:'Steer left',           t:'hold'},
  {id:'steerR',  g:'Driving', label:'Steer right',          t:'hold'},
  {id:'steerFine',g:'Driving',label:'Fine steering (hold with a steering key)', t:'hold', note:'Keeps the steering to about a third, for long gentle bends. A quick tap of a steering key is also just a nudge'},
  {id:'steer',   g:'Driving', label:'Steering',             t:'axis', dev:true},
  {id:'gas',     g:'Driving', label:'Gas',                  t:'hold'},
  {id:'brake',   g:'Driving', label:'Brake',                t:'hold', note:'With a wheel or controller it only brakes; the gear decides forward or back'},
  {id:'handbrake',g:'Driving',label:'Handbrake',            t:'hold'},
  {id:'gearD',   g:'Gears',   label:'Drive',                t:'hold', dev:true},
  {id:'gearR',   g:'Gears',   label:'Reverse',              t:'hold', dev:true},
  {id:'gearN',   g:'Gears',   label:'Neutral',              t:'hold', dev:true, note:'Any other shifter slot, or the middle'},
  {id:'gearToggle',g:'Gears', label:'Switch Drive / Reverse',t:'press', dev:true, run:()=>window.WHEEL&&WHEEL.toggleGear&&WHEEL.toggleGear(), note:'Wheel: both paddles together, even with the shifter (moving the shifter takes over again)'},
  {id:'carmenu', g:'Car',     label:'Garage: choose a vehicle', t:'press', always:true, run:()=>window.CARMENU&&CARMENU.toggle(), note:'Or the 🚘 button. Once open: D-pad / stick to move, ✕ or A picks, ○ or B closes'},
  {id:'engine',  g:'Car',     label:'Engine start / stop',  t:'press', run:()=>mode==='jet'?window.JET&&JET.engine():window.IGN&&IGN.button()},
  {id:'timecircuits', g:'Car', label:'Time circuits on / off (time machine)', t:'press', run:()=>window.TIMECAR&&TIMECAR.toggle()},
  {id:'doors',   g:'Car',     label:'Doors open / close (time machine)', t:'press', run:()=>window.TIMECAR&&TIMECAR.doors()},
  {id:'suvOpen', g:'Car',     label:'Fords, Lincolns, three-row SUV: open / close the trunk or the door you stand at', t:'press', run:()=>{ if(window.THREEROW&&THREEROW.here()) THREEROW.press(); }, note:'Walk up to the trunk or a door, or stop the car for the trunk; the on-screen button and tapping the car\'s own trunk button do the same'},
  {id:'carLock', g:'Car',     label:'Fords, Lincolns, three-row SUV: lock / unlock the car (on foot beside it)', t:'press', run:()=>{ if(window.THREEROW&&THREEROW.here()&&typeof mode!=='undefined'&&mode==='walk') THREEROW.toggleLock(); }, note:'The padlock in the open trunk lid and the on-screen button do the same'},
  {id:'keyFob', g:'Car',     label:'Fords, Lincolns, three-row SUV: key fob (lock, unlock, remote start, trunk, panic)', t:'press', run:()=>{ if(window.KEYFOB&&window.THREEROW&&THREEROW.here()) KEYFOB.toggle(); }, note:'The 🔑 button in the right-hand bar does the same'},
  {id:'horn',    g:'Car',     label:'Horn',                 t:'hold'},
  {id:'wipers',  g:'Car',     label:'Wipers on / off',      t:'press', run:()=>window.COCKPIT&&COCKPIT.wiper&&COCKPIT.wiper(), note:'Automatic in the rain until switched'},
  {id:'washer',  g:'Car',     label:'Washer fluid',         t:'press', run:()=>window.COCKPIT&&COCKPIT.washer&&COCKPIT.washer()},
  {id:'lights',  g:'Lights & signals', label:'Headlights: Auto / On / Off', t:'press', run:()=>window.LIGHTS&&LIGHTS.cycle()},
  {id:'sigL',    g:'Lights & signals', label:'Left turn signal',  t:'press', run:()=>window.SIG&&SIG.press(-1), undo:()=>window.SIG&&SIG.press(-1)},
  {id:'sigR',    g:'Lights & signals', label:'Right turn signal', t:'press', run:()=>window.SIG&&SIG.press(1),  undo:()=>window.SIG&&SIG.press(1)},
  {id:'hazard',  g:'Lights & signals', label:'Hazard lights',     t:'press', run:()=>window.SIG&&SIG.hazard()},
  {id:'garage',  g:'Car',     label:'Garage door opener / car wash',   t:'press', run:()=>{ if(window.WASH&&WASH.press('key')) return; if(window.GARAGE) GARAGE.press('key'); if(window.COCKPIT&&COCKPIT.on&&COCKPIT.hlFlash) COCKPIT.hlFlash(); }, note:'In the driveway in front of a garage, or inside it; in a car or on foot'},
  {id:'view',    g:'View',    label:'Chase / first-person view', t:'press', run:()=>mode==='jet'?window.JET&&JET.view():mode==='walk'?window.WALK&&WALK.view&&WALK.view():window.COCKPIT&&COCKPIT.toggle(), note:'On foot, C switches chase and first person, outdoors and indoors'},
  {id:'hud',     g:'View',    label:'Head-up display',      t:'press', run:()=>window.COCKPIT&&COCKPIT.hudToggle&&COCKPIT.hudToggle()},
  {id:'lookL',   g:'View',    label:'Glance left',          t:'hold', note:'Cockpit view'},
  {id:'lookR',   g:'View',    label:'Glance right',         t:'hold', note:'Cockpit view'},
  {id:'look',    g:'View',    label:'Look around',          t:'axis', dev:true},
  {id:'recenter',g:'View',    label:'Look straight ahead',  t:'press', run:()=>{ if(window.LOOKAROUND) LOOKAROUND.reset(); if(window.COCKPIT&&COCKPIT.recenter) COCKPIT.recenter(); }},
  {id:'music',   g:'Music & voice', label:'Music panel',    t:'press', run:k=>window.MUSIC&&MUSIC.toggle(k==='key'?undefined:false)},
  // in the snow plow the red dial (next / previous) turns the blade instead (js/enh/plow.js)
  {id:'next',    g:'Music & voice', label:'Next song / station',     t:'press', run:()=>{ if(typeof CARKEY!=='undefined'&&CARKEY==='snowplow'&&window.PLOW) return PLOW.step(1); window.MUSIC&&MUSIC.next&&MUSIC.next(); }, note:'In the snow plow: turns the blade right'},
  {id:'prev',    g:'Music & voice', label:'Previous song / station', t:'press', run:()=>{ if(typeof CARKEY!=='undefined'&&CARKEY==='snowplow'&&window.PLOW) return PLOW.step(-1); window.MUSIC&&MUSIC.prev&&MUSIC.prev(); }, note:'In the snow plow: turns the blade left'},
  {id:'volUp',   g:'Music & voice', label:'Volume up',      t:'press', rep:true, run:()=>window.MUSIC&&MUSIC.volStep&&MUSIC.volStep(1)},
  {id:'volDn',   g:'Music & voice', label:'Volume down',    t:'press', rep:true, run:()=>window.MUSIC&&MUSIC.volStep&&MUSIC.volStep(-1)},
  {id:'voice',   g:'Music & voice', label:'Voice command',  t:'press', run:()=>window.VOICE&&VOICE.listen()},
  {id:'walk',    g:'Getting around', label:'Get out and walk / back in', t:'press', run:()=>window.WALK&&WALK.toggle&&WALK.toggle()},
  {id:'jump',    g:'Getting around', label:'Jump', t:'press', run:()=>window.WALK&&WALK.jump&&WALK.jump(), note:'On foot, on land. Space, or the controller A / ✕, or wheel ✕. Space still swings or shoots in golf, bowling, hockey and the gym'},
  {id:'shoot',   g:'Getting around', label:'Shoot: puck, basketball, dart or golf swing (hold)', t:'hold', note:'Hockey rinks, school gyms, bar dart boards; shares its button with the handbrake'},
  {id:'grab',    g:'Getting around', label:'Pick up / put down ball, order in a shop, sit down at a bar, play darts, golf: check in / address the ball', t:'press', run:()=>(window.GOLF&&GOLF.act())||(window.RINK&&RINK.act())||(window.PLAY&&PLAY.act())||(window.BINCAN&&BINCAN.act&&BINCAN.act()), note:'Indoors on foot, or on a golf course. At a trash can: take the lid off / put it back. On a hockey rink: the next game (free skate, shootout, 1-on-1)'},
  {id:'sip',     g:'Getting around', label:'Sip or eat what you bought', t:'press', run:()=>window.BARLIFE&&BARLIFE.sip()||window.CARRY&&CARRY.sip(), note:'After you buy something in a shop: on foot, or in the car (tap the cup works too; tap the bag for everything you have)'},
  {id:'deke',    g:'Getting around', label:'Hockey: deke (pull the puck across)', t:'press', run:()=>window.RINK&&RINK.deke(), note:'On a hockey rink'},
  {id:'glider',  g:'Getting around', label:'Hang glider',   t:'press', run:()=>typeof toggleGlider==='function'&&toggleGlider()},
  {id:'park',    g:'Car', label:'Park Assist (Explorer / Expedition): tap to scan, hold to park', t:'hold'},
  {id:'trashMode', g:'Garbage truck', label:'Garbage route on / off', t:'press', run:()=>window.GARBAGE&&GARBAGE.toggle(), note:'Scooper truck only. Or the 🗑 button'},
  {id:'trashGrab', g:'Garbage truck', label:'Claws: grab the cart', t:'press', run:()=>window.GARBAGE&&GARBAGE.grab()},
  {id:'trashLift', g:'Garbage truck', label:'Claws: lift / lower the cart', t:'press', run:()=>window.GARBAGE&&GARBAGE.liftLower()},
  {id:'trashBucket', g:'Garbage truck', label:'Lift the bucket and dump it over the top', t:'press', run:()=>window.GARBAGE&&GARBAGE.bucket(), note:'Wheel and controller buttons are not set; the on-screen buttons work on a phone'},
  {id:'plowL',   g:'Snow plow', label:'Turn the blade left (hold)',  t:'hold'},
  {id:'plowR',   g:'Snow plow', label:'Turn the blade right (hold)', t:'hold'},
  {id:'plowStraight', g:'Snow plow', label:'Straighten the blade', t:'press', run:()=>window.PLOW&&PLOW.straight()},
  {id:'plowLift', g:'Snow plow', label:'Raise / lower the blade', t:'hold'},
  {id:'plowWing', g:'Snow plow', label:'Wing plow down / up', t:'hold'},
  {id:'plowSalt', g:'Snow plow', label:'Salt spreader on / off', t:'hold'},
  {id:'drive',   g:'Car',     label:'Tesla: Chill / Sport mode', t:'press', run:()=>window.DRIVE&&DRIVE.toggle()},
  {id:'jet',     g:'F/A-18',  label:'F/A-18: get in / out',        t:'press', run:()=>window.JET&&JET.toggle()},
  {id:'jetUp',   g:'F/A-18',  label:'F/A-18: nose up (hold)',      t:'hold', note:'Keyboard: ↓, like pulling a stick back. Controller: left stick'},
  {id:'jetDown', g:'F/A-18',  label:'F/A-18: nose down (hold)',    t:'hold', note:'Keyboard: ↑'},
  {id:'jetThr',  g:'F/A-18',  label:'F/A-18: throttle (W / S)',    t:'axis', dev:true, note:'Gas pedal or right trigger; all the way down lights the afterburner'},
  {id:'jetGear', g:'F/A-18',  label:'F/A-18: landing gear',        t:'press', jet:true, run:()=>window.JET&&JET.gear(), note:'Also works by itself'},
  {id:'jetThrUp',g:'F/A-18',  label:'F/A-18: throttle up (hold)',  t:'hold', note:'Keyboard: W. The throttle stays where you leave it'},
  {id:'jetThrDn',g:'F/A-18',  label:'F/A-18: throttle down, then brake (hold)', t:'hold', note:'Keyboard: S'},
  /* the jet's weapons and switches (js/enh/jetarms.js, js/enh/jet.js) */
  {id:'jetArm',  g:'F/A-18',  label:'F/A-18: master arm (safe / air-to-air / air-to-ground)', t:'press', jet:true, run:()=>window.JETARMS&&JETARMS.arm(), note:'Nothing fires while it is on safe'},
  {id:'jetSwAA', g:'F/A-18',  label:'F/A-18: master arm switch at air-to-air',    t:'hold', note:'A switch that stays put, like the AV8R\'s mode switch; neither position = safe'},
  {id:'jetSwAG', g:'F/A-18',  label:'F/A-18: master arm switch at air-to-ground', t:'hold'},
  {id:'jetGun',  g:'F/A-18',  label:'F/A-18: gun (hold)',          t:'hold'},
  {id:'jetFire', g:'F/A-18',  label:'F/A-18: launch missile / rocket / bomb', t:'press', jet:true, run:()=>window.JETARMS&&JETARMS.fire()},
  {id:'jetWpn',  g:'F/A-18',  label:'F/A-18: next weapon',         t:'press', jet:true, run:()=>window.JETARMS&&JETARMS.next(), note:'Air-to-air: AIM-9, AIM-120. Air-to-ground: rockets, bombs. Land and stop to reload'},
  {id:'jetTgt',  g:'F/A-18',  label:'F/A-18: next target',         t:'press', jet:true, run:()=>window.JETARMS&&JETARMS.target()},
  {id:'jetFlare',g:'F/A-18',  label:'F/A-18: flares',              t:'press', jet:true, run:()=>window.JETARMS&&JETARMS.flare()},
  {id:'jetAB',   g:'F/A-18',  label:'F/A-18: afterburners on / off', t:'press', jet:true, run:()=>window.JET&&JET.burner(), note:'Full thrust until pressed again or the throttle is moved'},
  {id:'jetBrk',  g:'F/A-18',  label:'F/A-18: speed brake out / in', t:'press', jet:true, run:()=>window.JET&&JET.speedbrake()},
  {id:'jetFlaps',g:'F/A-18',  label:'F/A-18: flaps (auto / half / full)', t:'press', jet:true, run:()=>window.JET&&JET.flaps(), note:'Slower take-off and landing; they go back to auto above 250 knots'},
  {id:'jetHook', g:'F/A-18',  label:'F/A-18: arresting hook',      t:'press', jet:true, run:()=>window.JET&&JET.hook(), note:'Down when you touch down: stops you in a couple of seconds'},
  {id:'jetAP',   g:'F/A-18',  label:'F/A-18: autopilot (level off and hold)', t:'press', jet:true, run:()=>window.JET&&JET.ap(), note:'Moving the stick switches it off'},
  {id:'jetLights',g:'F/A-18', label:'F/A-18: outside lights',      t:'press', jet:true, run:()=>window.JET&&JET.lights()},
  {id:'joyTh',   g:'Joystick',label:'Throttle levers',      t:'axis', dev:true, note:'F/A-18: left lever = left engine, right lever = right engine; all the way forward = afterburner'},
  {id:'joyX',    g:'Joystick',label:'Tilt left / right',    t:'axis', dev:true, note:'On foot: turn. Hang glider: lean and turn. F/A-18: bank'},
  {id:'joyY',    g:'Joystick',label:'Tilt forward / back',  t:'axis', dev:true, note:'On foot: walk, further = run, back = step back. Hang glider: faster / slower. F/A-18: nose down / up'},
  {id:'joyTw',   g:'Joystick',label:'Twist the handle',     t:'axis', dev:true, note:'On foot: sidestep. F/A-18: steer on the ground'},
  // bowling (js/enh/bowling.js): move your feet with steering (D-pad on the wheel); swing with SHOOT or the gas pedal
  {id:'bowlAimL', g:'Bowling', label:'Aim left (hold)',   t:'hold', note:'Wheel: turn the wheel. Controller: right stick'},
  {id:'bowlAimR', g:'Bowling', label:'Aim right (hold)',  t:'hold'},
  {id:'bowlHookL',g:'Bowling', label:'More hook left',    t:'hold', note:'Feet: steering (wheel: D-pad). Swing: hold SHOOT, or press the gas and lift off'},
  {id:'bowlHookR',g:'Bowling', label:'More hook right',   t:'hold'},
  {id:'bowlCosmic',g:'Bowling', label:'Cosmic bowling on / off', t:'press', run:()=>window.BOWLING&&BOWLING.toggleCosmic(), note:'In a bowling alley'},
  {id:'phone',   g:'Game',    label:'Phone',            t:'press', run:()=>window.PHONE&&PHONE.toggle()},
  {id:'controls',g:'Game',    label:'Show / hide this screen', t:'press', always:true, run:()=>window.CTRLVIEW&&CTRLVIEW.toggle()},
];
const ACT={}; for(const a of A) ACT[a.id]=a;

/* ---------- default layouts ----------
   Logitech G29 numbering in Chrome / Edge (counting from 0): 0 ✕, 1 ◻, 2 ○, 3 △, 4 right paddle, 5 left paddle, 6 R2,
   7 L2, 8 Share, 9 Options, 10 R3, 11 L3, 12-17 shifter 1-6, 18 shifter R, 19 +, 20 −, 21 red dial right, 22 red dial
   left, 23 Enter (middle of the dial), 24 PS; D-pad = one "hat" axis. */
const DEFAULTS={
  keyboard:{
    steerL:['KeyA','ArrowLeft'], steerR:['KeyD','ArrowRight'], steerFine:['ShiftLeft'], gas:['KeyW','ArrowUp'], brake:['KeyS','ArrowDown'], handbrake:['Space'],shoot:['Space'],jump:['Space'],grab:['Enter'], sip:['Digit3'], deke:['KeyE'], bowlAimL:['KeyQ'], bowlAimR:['KeyE'], bowlHookL:['KeyZ'], bowlHookR:['KeyX'], bowlCosmic:['KeyK'],
    engine:['KeyI'], carmenu:['Digit2'], horn:['KeyB'], timecircuits:['Digit8'], doors:['Digit7'], suvOpen:['KeyJ'], carLock:['KeyU'], keyFob:['KeyY'], wipers:['KeyP'], washer:['KeyO'], lights:['KeyL'], garage:['KeyK'],
    sigL:['BracketLeft'], sigR:['BracketRight'], hazard:['Backslash'],
    jet:['Digit1'], jetUp:['ArrowDown'], jetDown:['ArrowUp'], jetGear:['KeyL'], jetArm:['KeyP'], jetGun:['KeyF'], jetFire:['KeyG'], jetWpn:['KeyQ'], jetTgt:['KeyR'], jetFlare:['KeyX'], jetAB:['KeyB'], jetBrk:['KeyO'], jetFlaps:['KeyJ'], jetHook:['KeyH'], jetAP:['KeyU'], jetLights:['KeyY'], view:['KeyC'], hud:['KeyH'], lookL:['KeyQ'], lookR:['KeyE'], recenter:['KeyR'],
    music:['KeyM'], next:['Period'], prev:['Comma'], volUp:['Equal'], volDn:['Minus'], voice:['KeyV'],
    walk:['KeyF'], glider:['KeyG'], phone:['KeyT'], plowL:['KeyZ'], plowR:['KeyX'], plowStraight:['KeyN'], plowLift:['KeyU'], plowWing:['KeyJ'], plowSalt:['KeyY'], trashMode:['Digit4'], trashGrab:['Digit5'], trashLift:['Digit6'], trashBucket:['Quote'], park:['Digit0'], drive:['Digit9'], controls:['Slash'] },
  wheel:{
    steer:[{axis:0}], gas:[{pedal:'gas'}], brake:[{pedal:'brake'}],
    gearD:[{shift:12}], gearR:[{shift:13},{shift:18}], gearN:[{shift:14},{shift:15},{shift:16},{shift:17}], gearToggle:[{b:[4,5]}],
    shoot:[{b:0}], jump:[{b:0}], grab:[{b:3}], deke:[{b:4}], bowlHookL:[{b:5}], bowlHookR:[{b:4}], bowlCosmic:[{b:2}], engine:[{b:23}], horn:[{b:0}], wipers:[{b:6}], washer:[{b:10}], lights:[{b:1}],
    sigL:[{b:5}], sigR:[{b:4}], hazard:[{b:8}],
    jetUp:[{b:4}], jetDown:[{b:5}], jetGear:[{b:1}], jetGun:[{b:0}], jetFire:[{b:10}], jetWpn:[{b:11}], jetFlare:[{b:6}], jetArm:[{b:8}], jetTgt:[{b:24}], view:[{b:2}], hud:[{b:11}], recenter:[{b:3}], look:[{hat:1}],
    music:[{b:7}], next:[{b:21}], prev:[{b:22}], volUp:[{b:19}], volDn:[{b:20}], voice:[{b:9}], park:[{b:24}] },
  pad:{
    steer:[{axis:0}], gas:[{b:7}], brake:[{b:6}], handbrake:[{b:1}], shoot:[{b:0}], jump:[{b:0}], grab:[{b:2}], deke:[{b:5}], bowlHookL:[{b:4}], bowlHookR:[{b:5}], bowlCosmic:[{b:3}],
    gearToggle:[{b:3}], jetGear:[{b:1}], jetGun:[{b:0}], jetFire:[{b:3}], jetWpn:[{b:4}], jetFlare:[{b:5}], jetArm:[{b:12}], jetTgt:[{b:13}], jetBrk:[{b:10}],
    engine:[{b:2}], horn:[{b:0}], wipers:[{b:12}], washer:[{b:13}], lights:[{b:10}],
    sigL:[{b:4}], sigR:[{b:5}], hazard:[{b:[4,5]}],
    view:[{b:8}], recenter:[{b:11}], look:[{axis:2}],
    music:[{b:9}], next:[{b:15}], prev:[{b:14}] },
  joy:{
    joyX:[{ax:'x'}], joyY:[{ax:'y'}], joyTw:[{ax:'tw'}], joyTh:[{ax:'thL'},{ax:'thR'}], look:[{ax:'look'}],
    jump:[{b:0}], shoot:[{b:0}], grab:[{b:1}], jetGear:[{b:1}], view:[{b:2}], recenter:[{b:3}], jetThrUp:[{b:4}], jetThrDn:[{b:5}],
    engine:[{b:6}], walk:[{b:7}], glider:[{b:8}], jet:[{b:9}], suvOpen:[{b:10}], sip:[{b:11}],
    jetGun:[{b:0}], jetArm:[{b:7}], jetFire:[{b:8}], jetWpn:[{b:10}] }
};

/* the layout in use for a device kind. Phase 1: the default, with the wheel buttons learned in ⚙️ (Wheel) on top —
   a learned button takes over its action and anything else on that button is dropped, so the screen shows what's true.
   Later: a saved custom profile replaces the default here. */
function clone(o){ return JSON.parse(JSON.stringify(o)); }
const bBtns=b=>b.b!=null?[].concat(b.b):b.shift!=null?[b.shift]:[];
function layout(kind,devId){ const L=clone(DEFAULTS[kind]||{});
  if(kind==='wheel'&&window.WHEEL&&WHEEL.learned){ const c=WHEEL.learned(devId)||{};
    const take=(act,binds)=>{ const used=new Set(binds.flatMap(bBtns));
      for(const k in L) L[k]=L[k].filter(b=>!bBtns(b).some(i=>used.has(i)));
      L[act]=binds; };
    if(c.start!=null) take('engine',[{b:c.start}]);
    if(c.view!=null) take('view',[{b:c.view}]);
    if(c.shift){ take('gearD',[{shift:c.shift.d}]); take('gearR',[{shift:c.shift.r}]);
      L.gearN=(L.gearN||[]).filter(b=>b.shift!==c.shift.d&&b.shift!==c.shift.r); }
  }
  if(kind==='pad'&&window.PSPAD&&/ps[45]/.test(devId?PSPAD.kind(devId):PSPAD.now())) L.controls=[{b:17}];      /* PS4 / PS5: pressing the touchpad shows the Controls screen */
  if(kind==='joy'&&window.JOY){ const own=JOY.binds(devId||JOY.vid()); if(JOY.model(devId||JOY.vid())!=='av8r') delete L.joyTh;      /* the buttons the player chose replace all of the default ones */
    if(own){ for(const k in L) if(L[k].some(b=>b.b!=null)) delete L[k]; for(const k in own) if(ACT[k]) L[k]=own[k].map(b=>({b})); } }
  return L; }

/* ---------- names for the screen ---------- */
const KEYN={Space:'Space',ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',BracketLeft:'[',BracketRight:']',Backslash:'\\',
  Comma:',',Period:'.',Slash:'/',Equal:'=',Minus:'−',Semicolon:';',Quote:"'",Backquote:'`',Enter:'Enter',Escape:'Esc',Tab:'Tab',
  ShiftLeft:'Shift',ShiftRight:'R Shift',ControlLeft:'Ctrl',ControlRight:'R Ctrl',AltLeft:'Alt',AltRight:'R Alt',Backspace:'Backspace'};
const keyName=c=>KEYN[c]||(c.startsWith('Key')?c.slice(3):c.startsWith('Digit')?c.slice(5):c.startsWith('Numpad')?'Num '+c.slice(6):c);
const BTN={
  wheel:['✕','◻','○','△','Right paddle','Left paddle','R2','L2','Share','Options ≡','R3','L3','Shifter 1','Shifter 2','Shifter 3','Shifter 4','Shifter 5','Shifter 6','Shifter R','+','−','Dial right','Dial left','Enter','PS'],
  pad:['A','B','X','Y','LB','RB','LT','RT','View ⧉','Menu ≡','Left stick click','Right stick click','D-pad up','D-pad down','D-pad left','D-pad right','Guide'] };
const btnName=(kind,i)=>kind==='joy'&&window.JOY&&(JOY.spotAt(i)||i>=JOY.VB&&'Extra '+(i-JOY.VB+1))||kind==='pad'&&window.PSPAD&&(PSPAD.names(PSPAD.now())||[])[i]||(BTN[kind]&&BTN[kind][i])||('Button '+(i+1));
function bindName(kind,b){ if(kind==='keyboard') return keyName(b);
  if(b.ax) return {x:'Tilt ◀ ▶',y:'Tilt ▲ ▼',tw:'Twist',look:window.JOY&&JOY.model(JOY.vid())==='av8r'?'Hat':'Thumb stick',thL:'Left throttle',thR:'Right throttle'}[b.ax];
  if(b.b!=null) return [].concat(b.b).map(i=>btnName(kind,i)).join(' + ');
  if(b.shift!=null) return btnName(kind,b.shift);
  if(b.pedal) return b.pedal==='gas'?'Gas pedal':'Brake pedal';
  if(b.hat) return 'D-pad';
  if(b.axis!=null) return kind==='pad'?(b.axis<2?'Left stick':'Right stick'):'Wheel';
  return '?'; }

/* ---------- keyboard ---------- */
const keys=new Set();
const typing=e=>{ const t=e.target; return !!(t&&(/INPUT|TEXTAREA|SELECT/.test(t.tagName)||t.isContentEditable)); };
const kbIndex=()=>{ const ix={}, L=DEFAULTS.keyboard; for(const id in L) for(const c of L[id]) (ix[c]=ix[c]||[]).push(id); return ix; };
let KIX=kbIndex();
addEventListener('keydown',e=>{ if(typing(e)) return;
  if(e.code.startsWith('Arrow')||e.code==='Space') e.preventDefault();
  keys.add(e.code); note('keyboard',e.code,true);
  for(const id of KIX[e.code]||[]){ const a=ACT[id]; if(a.t!=='press'||!a.run) continue; if(CTRL.paused&&!a.always) continue; if(e.repeat&&!a.rep) continue; fire(a,'key'); } });
addEventListener('keyup',e=>{ keys.delete(e.code); note('keyboard',e.code,false); });
addEventListener('blur',()=>keys.clear());
/* buttons that belong to the car do nothing in the F/A-18, where the same ones fly it; and the other way round */
const NOJET=new Set(['suvOpen','carLock','keyFob','sigL','sigR','hazard','lights','wipers','washer','horn','walk','glider','garage','park','gearToggle','hud','grab','drive','recenter']);
/* while you're bowling, the car's buttons under your thumbs do nothing */
const NOBOWL=new Set(['suvOpen','carLock','keyFob','engine','gearToggle','sigL','sigR','hazard','lights','view','recenter','wipers','washer','garage','park','drive','horn']);
function fire(a,src){ if(NOBOWL.has(a.id)&&(window.BOWLING&&BOWLING.playing()||a.id!=='view'&&window.RINK&&RINK.playing())) return; const inJet=typeof mode!=='undefined'&&mode==='jet'; if(inJet?NOJET.has(a.id)&&!(a.id==='recenter'&&(src==='wheel'||src==='joy')):a.jet) return; try{ a.run(src); }catch(err){ console.warn('control',a.id,err); } }

/* ---------- gamepads (js/enh/wheel.js calls poll every frame with the wheel or controller in use) ---------- */
const padState={wheel:{down:[],combo:null,L:null,id:null}, pad:{down:[],combo:null,L:null,id:null}, joy:{down:[],combo:null,L:null,id:null}};
function poll(g,kind){ const P=padState[kind]; if(P.id!==g.id||!P.L){ P.id=g.id; P.L=layout(kind,g.id); P.down=[]; }
  const bs=g.buttons||[], dn=i=>!!(bs[i]&&(bs[i].pressed||bs[i].value>.5)), now=performance.now();
  P.t=now; CTRL.lives[kind]=CTRL.live={kind,id:g.id,t:now,buttons:bs.map((b,i)=>dn(i)),vals:bs.map(b=>+b.value||(b.pressed?1:0)),axes:g.axes.slice()};
  for(let i=0;i<bs.length;i++){ const d=dn(i); if(d!==!!P.down[i]) note(kind,i,d); if(!d||P.down[i]) continue;
    if(CTRL.paused) continue;
    // a combo this button finishes?
    const c=P.combo; let comboHit=null;
    if(c&&now-c.t<250&&c.i!==i&&mode!=='jet') for(const id in P.L) for(const b of P.L[id]) if(Array.isArray(b.b)&&b.b.includes(c.i)&&b.b.includes(i)) comboHit=id;
    if(comboHit){ for(const id of c.fired){ const a=ACT[id]; if(a.undo) try{ a.undo(); }catch(e){} } P.combo=null; fire(ACT[comboHit],kind); continue; }
    const fired=[];
    for(const id in P.L){ const a=ACT[id]; if(a.t!=='press'||!a.run) continue; if(P.L[id].some(b=>b.b===i)){ fire(a,kind); fired.push(id); } }
    P.combo={t:now,i,fired}; }
  P.down=bs.map((b,i)=>dn(i)); }
// is a hold action held right now (keys, or a bound gamepad button)?
function held(id){ if(typeof mode!=='undefined'&&mode==='jet'&&NOJET.has(id)) return false; const ks=DEFAULTS.keyboard[id]; if(ks) for(const c of ks) if(keys.has(c)) return !CTRL.paused;
  if(CTRL.paused) return false;
  const now=performance.now();
  for(const kind in padState){ const P=padState[kind]; if(!P.L||!P.L[id]||!P.t||now-P.t>300) continue;
    for(const b of P.L[id]){ const bb=b.b!=null?b.b:b.shift; if(typeof bb==='number'&&P.down[bb]) return true; } }
  return false; }
function clearPad(kind){ const P=padState[kind]; if(!P) return; P.down=[]; P.combo=null; P.t=0; delete CTRL.lives[kind]; if(CTRL.live&&CTRL.live.kind===kind) CTRL.live=null; }
// a gamepad's buttons bound to an action (wheel.js reads the shifter slots this way)
const buttonsFor=(kind,id)=>{ const P=padState[kind]; return ((P.L||layout(kind))[id]||[]).flatMap(bBtns); };

// live input for the Controls screen (it lights what's pressed)
const liveFns=[]; function note(kind,code,down){ for(const f of liveFns) try{ f(kind,code,down); }catch(e){} }

const CTRL={NOJET,ACTIONS:A,ACT,GROUPS,DEFAULTS,layout,held,poll,clearPad,buttonsFor,keyName,btnName,bindName,live:null,lives:{},paused:false,
  onLive:f=>liveFns.push(f), keys,
  relayout(){ for(const k in padState) padState[k].L=null; KIX=kbIndex(); } };
window.CTRL=CTRL;
})();
