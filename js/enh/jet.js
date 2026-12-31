/* F/A-18 Hornet: its own mode (mode 'jet'), separate from the hang glider (owner 2026-12-18: "prep it for the game… authentic
   sounds… figure out best way to control with g29"). ✈️ (or key 1) takes the car's place with the jet where you are; taxi,
   take off and land anywhere. No crashes and no scores: a hard touchdown is a thump.
   Model: models/f18.glb ("F18" by manilov.ap, CC BY 4.0, prepared by tools/make-f18.py). Sounds: js/enh/jetsound.js.
   Controls (js/enh/controls.js, group "F/A-18"). G29: wheel = bank (150° of wheel is all of it), gas pedal = throttle
   (afterburner in the last bit of travel), brake pedal = speed brake / wheel brakes, right paddle = nose up, left paddle =
   nose down (let go and the jet holds that climb or dive, as the real one's flight computer does), ◻ = landing gear,
   red dial Enter = engines, △ = views.
   Two engines (owner 2026-12-31, Saitek AV8R: "thrusters and other buttons and switches that are suitable for a fighter jet"): each has
   its own lever on a stick with two; everything else moves both. Burner switch, flaps, speed brake, hook, autopilot and outside lights
   are here; guns, missiles, bombs, radar and flares are in js/enh/jetarms.js.
   Flight model: flight-path angle, bank, speed; the flight computer holds height in a turn. Speeds are real (no SPEEDUP).
   Views: chase (the model in the car layer, placed in camera space) and HUD (from the seat: the map itself is rolled and
   shifted with CSS in an oversize square, since MapLibre 3.6 can't bank and stops at 85° of tilt). */
(()=>{
'use strict';
const {safe}=YD;
window.CREDITS_EXTRA=window.CREDITS_EXTRA||[];
CREDITS_EXTRA.push('"F18" (<a href="https://sketchfab.com/3d-models/f18-1078f49726f34447ba5ec116b6ee50d0">https://sketchfab.com/3d-models/f18-1078f49726f34447ba5ec116b6ee50d0</a>) by manilov.ap is licensed under CC BY 4.0 (<a href="https://creativecommons.org/licenses/by/4.0/">https://creativecommons.org/licenses/by/4.0/</a>). Modified: repainted, parts merged, landing gear added.');

const D2R=Math.PI/180, KT=1.94384, FT=3.28084, g0=9.81;
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const wrap=a=>((a+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;
const J={view:'chase', phase:'ground', from:'car', v:0, gam:0, roll:0, alt:0, lever:0, thr:0, ab:0, eng:'off', engT:0, n:0,
  pi:0, gear:true, gearPos:1, gearHold:0, brake:0, g:1, exitAsk:0, warnT:{}, hintT:0, lastAlt:0, nose:0, D:0,
  tl:0, tr:0, al:0, ar:0, split:null, q0:null, armT:false, tSaid:false, abBtn:false, brkOn:false, flap:0, hook:false, wire:false, ap:false, lights:true, cam:null};
const FRESH={tl:0,tr:0,al:0,ar:0,split:null,q0:null,armT:false,tSaid:false,abBtn:false,brkOn:false,flap:0,hook:false,wire:false,ap:false,lights:true};
const VS=[64,58,52];                          // stall speed with the flaps up (auto), half, full; it lifts off 4 m/s above that
const say=(m,ms)=>{ if(typeof toast==='function') toast(m,ms||2600); };
const snd=(f,...a)=>{ if(window.JETSND) safe('jet sound',()=>JETSND[f](...a)); };
const keys=c=>!!(window.CTRL&&CTRL.keys.has(c)&&!CTRL.paused);
const held=id=>!!(window.CTRL&&CTRL.held(id));

/* ---------- the model ---------- */
const root=new THREE.Group(); root.visible=false; camera.add(root);
const body=new THREE.Group(); root.add(body);
const air=new THREE.Group(); air.rotation.y=Math.PI; air.position.y=-2; body.add(air);      // glTF nose +z -> nose -z, turning about the middle
const gearG=new THREE.Group(); air.add(gearG);
let loaded=false, loading=false;
function load(){
  if(loaded||loading) return; loading=true;
  gltfReady().then(()=>loadGLB('models/f18.glb?v=1',gl=>{
    const meshes=[]; gl.scene.traverse(o=>{ if(o.isMesh) meshes.push(o); });
    for(const o of meshes){ const m=o.material, c=m.color.clone().convertLinearToSRGB(), see=m.transparent;
      o.material=new THREE.MeshPhongMaterial({color:c,side:THREE.DoubleSide,transparent:see,opacity:m.opacity,depthWrite:!see,
        shininess:see?140:18,specular:see?0x99aabb:0x222628});
      (/^gear/.test(m.name)?gearG:air).add(o); }
    loaded=true; loading=false; dirty=true;
  },e=>{ loading=false; console.warn('f18 model',e); say('The jet\'s model didn\'t load: check the connection',3500); }),
  ()=>{ loading=false; });
}
// afterburner plumes, nozzle glow, navigation lights
const glow=(color,opacity)=>new THREE.MeshBasicMaterial({color,transparent:true,opacity,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});
const flames=[];
for(const x of [-.48,.48]){
  const f=new THREE.Group(); f.position.set(x,1.78,-8); air.add(f);
  for(const [r,len,col,op] of [[.38,4.6,0xff7a1c,.55],[.24,3.0,0xffd9a0,.75],[.15,1.5,0x9fc4ff,.9]]){
    const c=new THREE.Mesh(new THREE.ConeGeometry(r,len,14,1,true),glow(col,op)); c.rotation.x=-Math.PI/2; c.position.z=-len/2; f.add(c); }
  f.visible=false; flames.push(f);
}
const dot=(col,x,y,z,r)=>{ const m=new THREE.Mesh(new THREE.SphereGeometry(r||.11,8,6),new THREE.MeshBasicMaterial({color:col})); m.position.set(x,y,z); air.add(m); return m; };
const nav=[dot(0xff2020,6.05,1.95,-2.6),dot(0x20ff50,-6.05,1.95,-2.6)];                 // left wing red, right wing green
const strobe=[dot(0xffffff,3.1,4.45,-6.6,.14),dot(0xffffff,-3.1,4.45,-6.6,.14)];
const hookG=new THREE.Group(); hookG.position.set(0,1.15,-6.2); air.add(hookG);         // the arresting hook, folded away until it is let down
{ const m=new THREE.MeshPhongMaterial({color:0xd8d8d0}), rod=new THREE.Mesh(new THREE.CylinderGeometry(.05,.06,1.9,8),m), foot=new THREE.Mesh(new THREE.BoxGeometry(.26,.1,.22),m);
  rod.position.y=-.95; foot.position.y=-1.9; hookG.add(rod,foot); hookG.rotation.x=.85; hookG.visible=false; }
const shadow=new THREE.Mesh(new THREE.CircleGeometry(1,24),new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.3,depthWrite:false}));
shadow.renderOrder=-1; camera.add(shadow); shadow.visible=false;

/* ---------- in and out ---------- */
function toggle(){
  if(window.RIDE&&RIDE.no()) return;
  if(mode==='jet'){
    if(J.phase==='ground'&&J.v<4) return leave();
    if(performance.now()-J.exitAsk<3500) return leave();
    J.exitAsk=performance.now(); say('Still moving. Press ✈️ again to drop straight back into your car',3200); return; }
  if(mode!=='car'&&mode!=='tractor'){ say(mode==='glider'?'Land the glider first':'Get back in your car first'); return; }
  if(Math.abs(S.v)>2){ say('Stop the car first'); return; }
  if(window.AUTO&&AUTO.on) AUTO.takeover();
  Object.assign(J,{from:mode,phase:'ground',v:0,gam:0,roll:0,alt:0,lever:0,thr:0,ab:0,eng:'off',engT:0,n:0,pi:0,gear:true,gearPos:1,gearHold:0,brake:0,exitAsk:0,warnT:{},lastAlt:0,nose:0},FRESH);
  S.v=0; S.steer=0; G.alt=0; G.phase='jet'; load(); setMode('jet'); dirty=true; step.W=0;
  say(window.JOY&&JOY.id()?'F/A-18. Start the engines, hold throttle up, pull the stick back at 135 knots. Its buttons: ⚙️ → Driving → Controls':window.WHEEL&&WHEEL.device()&&WHEEL.device().kind==='wheel'
    ?'F/A-18. Enter (red dial) starts the engines. Gas = throttle · wheel = bank · right paddle = nose up'
    :'F/A-18. Start the engines ('+(matchMedia('(pointer:coarse)').matches?'⏻':'I')+'), add throttle, pull up at 135 knots',6000);
}
function leave(){
  if(window.JETARMS) safe('jet weapons',JETARMS.clear); setHud(false); snd('stop'); G.alt=0; G.phase='';
  root.visible=shadow.visible=false; hud.style.display='none'; bar.classList.remove('on');
  setMode(J.from); S.v=0; S.zoom=19.3; step.W=0; step.cam=null; dirty=true; say('Back in your car');
}
function engine(){
  if(J.eng==='off'){ J.eng='start'; J.engT=0; snd('start'); say('APU on… engines spooling up',3000); }
  else if(J.phase==='ground'&&J.v<2){ J.eng='off'; snd('shutdown'); say('Engines off'); }
  else say('Land and stop before shutting down');
}
function gear(){
  if(J.phase==='ground'){ say('Gear stays down on the ground'); return; }
  setGear(!J.gear); J.gearHold=performance.now()+20000;
}
function setGear(down){ if(J.gear===down) return; J.gear=down; snd('gear',down); say(down?'Gear down':'Gear up',1500); }
function view(){ setHud(J.view!=='hud'); }
/* the switches */
const flying=()=>J.phase==='air';
function burner(){ if(J.eng!=='run'){ say('Start the engines first'); return; } J.abBtn=!J.abBtn; if(J.abBtn) J.brkOn=false; say(J.abBtn?'Afterburners on':'Afterburners off',1200); }
function speedbrake(){ if(!flying()){ say('The speed brake is for the air. Brake with S or the brake pedal'); return; } J.brkOn=!J.brkOn; snd('servo'); say(J.brkOn?'Speed brake out':'Speed brake in',1200); }
function flaps(){ if(!J.flap&&flying()&&J.v>128){ say('Too fast for flaps: slow down below 250 knots'); return; } J.flap=(J.flap+1)%3; snd('servo'); say('Flaps '+['auto','half','full'][J.flap],1200); }
function hook(){ J.hook=!J.hook; snd('servo'); say(J.hook?'Hook down: you stop short when you touch down':'Hook up',1800); }
function ap(){ if(!flying()){ say('Autopilot works in the air'); return; } J.ap=!J.ap; snd('beep'); say(J.ap?'Autopilot: levelling off and holding. Move the stick to take over':'Autopilot off',2000); }
function lights(){ J.lights=!J.lights; snd('beep'); say(J.lights?'Outside lights on':'Outside lights off',1200); }

/* ---------- the HUD view's bigger, rotatable map ---------- */
const HUDFOV=48;            // vertical degrees seen on screen from the seat
let saved=null;
function setHud(on){
  if((J.view==='hud')===on&&!!saved===on) return;
  J.view=on?'hud':'chase';
  const el=document.getElementById('map'), sky=document.getElementById('sky');
  if(on){
    saved={css:el.style.cssText,fov:map.transform.fov,bg:document.body.style.background};
    sizeHud(); if(sky) sky.style.visibility='hidden';
    document.body.style.background='linear-gradient(#3f74b5,#a9c9e8 70%,#c6d9ea)';
    safe('jet ratio',()=>map.setPixelRatio(Math.min(1,mapPR())));
  } else if(saved){
    el.style.cssText=saved.css; map.transform.fov=saved.fov; document.body.style.background=saved.bg; saved=null;
    if(sky) sky.style.visibility='';
    safe('jet ratio',()=>map.setPixelRatio(mapPR())); map.resize();
  }
  dirty=true; step.W=0;
}
function sizeHud(){
  const el=document.getElementById('map'), W=innerWidth, H=innerHeight, D=Math.ceil(Math.hypot(W,H)), f=.5*H/Math.tan(HUDFOV*D2R/2);
  el.style.position='fixed'; el.style.width=el.style.height=D+'px'; el.style.left=(W-D)/2+'px'; el.style.top=(H-D)/2+'px';
  el.style.right=el.style.bottom='auto'; el.style.transformOrigin='50% 50%';
  map.resize(); map.transform.fov=2*Math.atan(D/2/f)/D2R; J.D=D; J.f=f; J.WH=W+'x'+H;
}

/* ---------- on-screen: HUD canvas, chase readout, touch pitch buttons ---------- */
const css=document.createElement('style'); css.textContent=
  '#jetHud{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:6;display:none}'+
  '#jetBar{position:fixed;left:50%;transform:translateX(-50%);bottom:136px;z-index:8;display:none;gap:14px;padding:7px 14px;border-radius:10px;background:rgba(8,16,28,.72);color:#e2e8f0;font:700 13px ui-monospace,Consolas,monospace;white-space:nowrap;pointer-events:none}'+
  '#jetBar{flex-wrap:wrap;justify-content:center;row-gap:4px;max-width:min(94vw,760px);width:max-content;box-sizing:border-box}#jetBar.on{display:flex}@media (max-width:600px){#jetBar{bottom:168px;font-size:12px;gap:4px 10px}}#jetBar b{color:#86efac}'+
  '#jetPitch{position:fixed;left:18px;bottom:104px;z-index:9;display:none;flex-direction:row;gap:10px}'+
  '#jetPitch button{width:58px;height:52px;border-radius:12px;border:0;background:rgba(8,16,28,.72);color:#fff;font:700 13px system-ui,Arial;touch-action:none}'+
  'body.jet #jetPitch{display:flex}body.jet.wheel #jetPitch{display:none}body.jet #parkBtn,body.jet #washBtn,body.jet #garBtn{display:none!important}'+
  '#jetBtn.on{background:#ea580c;box-shadow:0 0 0 2px #fdba74 inset}';
document.head.appendChild(css);
const hud=document.createElement('canvas'); hud.id='jetHud'; document.body.appendChild(hud);
const bar=document.createElement('div'); bar.id='jetBar'; document.body.appendChild(bar);
const pad=document.createElement('div'); pad.id='jetPitch'; document.body.appendChild(pad);
let touchPitch=0;
for(const [label,v,title] of [['▼ NOSE',-1,'Nose down'],['▲ NOSE',1,'Nose up']]){
  const b=document.createElement('button'); b.textContent=label; b.title=title;
  b.addEventListener('pointerdown',e=>{ e.stopPropagation(); b.setPointerCapture(e.pointerId); touchPitch=v; });
  const up=()=>{ touchPitch=0; }; b.addEventListener('pointerup',up); b.addEventListener('pointercancel',up);
  pad.insertBefore(b,pad.firstChild);
}
const glide=document.getElementById('glide');
const btn=document.createElement('button'); btn.id='jetBtn'; btn.textContent='✈️'; btn.title='F/A-18: get in / out (1)';
glide.parentNode.insertBefore(btn,glide.nextSibling);
btn.addEventListener('click',e=>{ e.stopPropagation(); toggle(); });

/* ---------- controls in ---------- */
function padStick(){ for(const r of (navigator.getGamepads?navigator.getGamepads():[])){ const p=window.PSPAD&&r?PSPAD.std(r):r; if(p&&p.connected&&p.mapping==='standard'&&!(window.JOY&&JOY.is(p))&&!/wheel|g29|g920|g923/i.test(p.id)){
  const y=p.axes[1]||0; return Math.abs(y)<.15?0:y; } } return 0; }          // pull the stick back (+) = nose up
function inputs(dt,I){
  const Q=I.JV&&I.JV.used?I.JV:null;                                            // the joystick (js/enh/joystick.js), once it's been used
  const W=I.WH, isWheel=!!(W&&!W.pad&&!W.cal), touchS=Math.abs(I.tSteer)>.05, keyS=Math.abs(I.kS)>.02;
  // bank stick: the wheel reaches full at ±150° of its 450° each way
  let st=touchS?I.tSteer*.85:keyS?I.kS*.85:Q&&(Q.x||!W||!W.pad)?Q.x:W?(W.pad?W.st:clamp(W.st*3,-1,1)):0;
  const ground=touchS?I.tSteer:keyS?I.kS:Q&&(Q.x||Q.tw||!W||!W.pad)?clamp(Q.tw+Q.x,-1,1):W?clamp(W.st*(W.pad?1:2),-1,1):0;
  // throttle: pedal / trigger / on-screen GAS as held, or the keyboard's lever (W and S move it and it stays)
  const up=held('jetThrUp'), dn=held('jetThrDn');                                // buttons: a quick click (a thumbwheel) counts for a twentieth
  const Lv=I.JV&&I.JV.tl!=null?I.JV:null;                                         // two throttle levers: one engine each. They count once both have been at idle, so a lever left forward never starts the jet
  if(Lv){ const a=Lv.tl, b=Lv.tr, q=J.q0||(J.q0=[a,b]), moved=Math.abs(a-q[0])>.015||Math.abs(b-q[1])>.015||a!==q[0]&&(a===0||a===1)||b!==q[1]&&(b===0||b===1);
    if(!J.armT&&a<.12&&b<.12) J.armT=true;
    if(moved&&J.armT){ J.split=[a,b]; J.q0=[a,b]; J.abBtn=false; } else if(moved&&!J.tSaid){ J.tSaid=true; say('Pull both throttle levers back to idle first',3500); } }
  if(J.split&&(keys('KeyW')||keys('KeyS')||up||dn)){ J.lever=(J.split[0]+J.split[1])/2; J.split=null; }
  if(keys('KeyS')||dn) J.abBtn=false;
  if(keys('KeyW')||up) J.lever=Math.min(1,J.lever+dt*.6+(up&&!J.tUp?.04:0));
  if(keys('KeyS')||dn) J.lever=Math.max(0,J.lever-dt*.8-(dn&&!J.tDn?.04:0));
  J.tUp=up; J.tDn=dn;
  const foot=Math.max(W&&!W.cal?W.pedal||0:0, Math.max(0,I.tGas));
  if(isWheel&&foot>.1){ J.lever=0; J.split=null; }
  const full=J.abBtn?1:0, tl=Math.max(J.split?J.split[0]:J.lever,foot,full), tr=Math.max(J.split?J.split[1]:J.lever,foot,full), thr=(tl+tr)/2;
  const brake=Math.max(W&&!W.cal?W.brake||0:0, Math.max(0,-I.tGas), (keys('KeyS')||dn)&&J.lever===0?1:0, keys('Space')?1:0, J.split&&J.phase==='ground'&&thr<.02?.6:0, J.brkOn&&J.phase==='air'?1:0);
  const p=clamp((keys('ArrowDown')?1:0)-(keys('ArrowUp')?1:0)+(held('jetUp')?1:0)-(held('jetDown')?1:0)+touchPitch+padStick()-(Q?Q.y:0),-1,1);
  J.pi+=(p-J.pi)*Math.min(1,dt*7);
  if(J.ap&&(Math.abs(st)>.12||Math.abs(p)>.12)){ J.ap=false; say('Autopilot off',1200); }
  return {st:J.ap?0:st,ground,thr,tl,tr,brake,p:J.ap?0:p};
}

/* ---------- flight ---------- */
function warn(name,every){ const t=performance.now(); if(t-(J.warnT[name]||0)<every) return; J.warnT[name]=t; snd('warn',name); }
function fly(dt,c){
  // engines: idle 0 … military 1; the last bit of travel lights the afterburner
  if(J.eng==='off'&&c.thr>.3){ engine(); }
  if(J.eng==='start'){ J.engT+=dt; J.n=Math.min(1,J.engT/9); if(J.engT>=9){ J.eng='run'; say('Engines at idle',1800); } }
  else if(J.eng==='off') J.n=Math.max(0,J.n-dt/6);
  const run=J.eng==='run', wasL=J.al>.3, wasR=J.ar>.3;
  for(const [t,a,x] of [['tl','al',c.tl],['tr','ar',c.tr]]){                     // left and right engine
    const want=run?clamp((x-.05)/.8,0,1):0; J[t]+=(want-J[t])*Math.min(1,dt*(want>J[t]?1.3:1.8));     // the engines take a moment to spool
    const abWant=run&&x>.92&&J[t]>.85?1:0; J[a]+=(abWant-J[a])*Math.min(1,dt*(abWant?3:6)); }
  J.thr=(J.tl+J.tr)/2; J.ab=(J.al+J.ar)/2; if(!wasL&&J.al>.3||!wasR&&J.ar>.3) snd('light');
  J.brake=c.brake;
  const vs=VS[J.flap], drag=[0,2.5e-5,6e-5][J.flap], push=(J.tl-J.tr)*1.5+(J.al-J.ar)*1.5;           // more thrust on one side pushes the nose to the other
  if(J.flap&&J.phase==='air'&&J.v>130){ J.flap=0; say('Flaps back to auto: over 250 knots',1800); }
  const thrust=run?.35+5.8*J.thr+3.8*J.ab:0, v0=Math.max(J.v,1);

  if(J.phase==='ground'){
    let a=thrust-7e-5*J.v*J.v-(J.v>.1?.12:0)-c.brake*7;
    if(J.wire){ a=-32; if(J.v<1.5){ J.wire=false; J.hook=false; J.v=0; a=0; say('Stopped. Hook up',1800); } }
    if(J.v<.05&&a<0){ J.v=0; a=0; } J.v=Math.max(0,J.v+a*dt);
    const yaw=c.ground*Math.min(.5,9/Math.max(J.v,1))*Math.min(1,J.v/6);
    S.hdg=(S.hdg+(yaw/D2R+push*Math.min(1,J.v/12))*dt+360)%360;
    J.nose+=(((J.v>vs-9&&c.p>0)?c.p*9*D2R:0)-J.nose)*Math.min(1,dt*3);
    J.gam=0; J.roll*=Math.exp(-dt*8); J.alt=0; J.g=1;
    if(J.v>vs+4&&J.pi>.35&&!J.wire){ J.phase='air'; J.gam=5*D2R; J.alt=.6; J.gearHold=0; }
  } else {
    // bank: the wheel asks for an angle (level when let go); hard against the stop it keeps rolling
    if(Math.abs(c.st)>.92) J.roll=wrap(J.roll+Math.sign(c.st)*3.5*dt);
    else { const err=wrap(c.st/.92*80*D2R-J.roll); J.roll=wrap(J.roll+clamp(err*3.2,-3,3)*dt); }
    // nose: paddles change the flight path; let go and it is held
    const q=Math.min(.42,7*g0/v0)*clamp((J.v-vs+9)/45,0,1);
    J.gam+=J.pi*q*dt;
    if(!c.p&&Math.abs(J.gam)<1.2*D2R&&J.alt>30) J.gam*=Math.exp(-dt*2);
    if(J.ap) J.gam*=Math.exp(-dt*1.1);
    const stall=J.v<vs; if(stall){ J.gam-=dt*.22; warn('stall',450); }
    // flare help: gear down, close to the ground, coming down, hands off: ease to a gentle touchdown
    if(J.gear&&J.alt<30&&J.gam<0&&c.p<=0){ const t=-(1.2+J.alt/12)*D2R; if(J.gam<t) J.gam+=(t-J.gam)*Math.min(1,dt*2.2*(c.p<0?0:1)); }
    J.gam=clamp(J.gam,stall?-35*D2R:-80*D2R,80*D2R); if(J.alt>12000&&J.gam>0) J.gam*=Math.exp(-dt*2);
    // turn rate from the bank (the flight computer holds the height), g shown on the HUD
    const tn=Math.abs(J.roll)<=Math.PI/2?Math.tan(clamp(J.roll,-82*D2R,82*D2R)):Math.sin(J.roll);
    S.hdg=(S.hdg+(clamp(g0*tn/v0,-.44,.44)/D2R+push*.6)*dt+360)%360;
    J.g=clamp(Math.cos(J.gam)/Math.max(.13,Math.abs(Math.cos(J.roll)))+J.pi*q*v0/g0,-2,7.5);
    const a=thrust-7e-5*J.v*J.v-g0*Math.sin(J.gam)-.4*Math.max(0,Math.abs(J.g)-1)-c.brake*(.8+1.1e-4*J.v*J.v)-((J.gear?3e-5:0)+drag)*J.v*J.v;
    J.v=clamp(J.v+a*dt,40,330);
    J.alt+=J.v*Math.sin(J.gam)*dt;
    // gear looks after itself unless you just chose
    if(performance.now()>J.gearHold){ if(J.gear&&J.alt>25&&J.v>105&&J.gam>-.01) setGear(false); else if(!J.gear&&J.alt<180&&J.v<105&&J.gam<0) setGear(true); }
    const sink=-J.v*Math.sin(J.gam);
    if(sink>12&&J.alt<sink*7) warn('pullup',1600);
    else if(!J.gear&&J.alt<120&&J.v<110&&J.gam<0) warn('gear',2500);
    else if(J.alt<305&&J.lastAlt>=305&&J.gam<-.03) warn('altitude',4000);
    if(J.alt<=0){                                                  // touchdown: never a crash
      const hard=sink>6||Math.abs(J.roll)>18*D2R;
      if(!J.gear) setGear(true);
      if(sink>20){ J.v*=.55; say('Very hard landing',2200); } else if(hard) say('Hard landing',1800);
      snd('touch',clamp(sink/8,.25,1)); shake=Math.max(shake,hard?.8:.25);
      J.phase='ground'; J.alt=0; J.gam=0; J.nose=8*D2R; J.ap=J.brkOn=false;
      if(J.hook){ J.wire=true; J.abBtn=false; snd('wire'); shake=Math.max(shake,.6); }
    }
  }
  J.lastAlt=J.alt;
  const hz=J.v*Math.cos(J.gam)*dt, h=S.hdg*D2R;
  S.lat+=Math.cos(h)*hz/111320; S.lng+=Math.sin(h)*hz/(111320*Math.cos(S.lat*D2R));
  J.gearPos+=clamp((J.gear?1:0)-J.gearPos,-dt/2.5,dt/2.5);
}

/* ---------- cameras ---------- */
const qx=new THREE.Quaternion(), qy=new THREE.Quaternion(), qx2=new THREE.Quaternion(), qz=new THREE.Quaternion();
const AX=new THREE.Vector3(1,0,0), AY=new THREE.Vector3(0,1,0), AZ=new THREE.Vector3(0,0,1);
function mapAt(back,eye,pitch,H,focal){       // camera `back` m behind the jet at height `eye`, tilted `pitch`° from straight down
  const hb=S.camB*D2R, pr=pitch*D2R, ahead=eye*Math.tan(pr)-back, slant=eye/Math.cos(pr);
  const lat=S.lat+Math.cos(hb)*ahead/111320, lng=S.lng+Math.sin(hb)*ahead/(111320*Math.cos(S.lat*D2R));
  const z=clamp(Math.log2(78271.517*Math.cos(S.lat*D2R)*focal/slant),10,23);
  map.jumpTo({center:[lng,lat],bearing:S.camB,zoom:z,pitch,padding:{top:0,bottom:0,left:0,right:0}});
}
function chaseCam(dt,now){
  const W=innerWidth, H=innerHeight;
  if(W!==step.W||H!==step.H){ step.W=W; step.H=H; renderer.setSize(W,H,false); camera.aspect=W/H; camera.clearViewOffset(); aimCam3D(H,68); }
  const dB=((S.hdg+LOOK.yaw-S.camB+540)%360)-180; S.camB=(S.camB+dB*(1-Math.exp(-dt*3))+360)%360;
  const onG=J.phase==='ground', tall=W<H?1.45:1, zk=Math.pow(2,-zoomOff*.5)*tall, back=(onG?34:46)*zk, up=(onG?8:10)*zk;
  J.cam={b:S.camB,back,up,d:0,roll:0,mag:1};
  const aa=!onG&&window.JETARMS&&JETARMS.state.mode==='aa'?1:0; J.up=(J.up||0)+(aa-(J.up||0))*(1-Math.exp(-dt*2));      // air-to-air: look level, or drones at your own height sit at the top edge
  const base=onG?79:80-18*clamp((J.alt-300)/3000,0,1)*(1-J.up)+4*J.up+J.gam/D2R*.45, pitch=clamp(base+LOOK.pitch,35,84);
  mapAt(back,J.alt+2+up,pitch,H,.5*H/Math.tan(36.87*D2R/2));
  // the model, in the camera's own space: d = how far the camera looks below level
  const d=(90-pitch)*D2R, k=500/34; J.cam.d=d; const sd=Math.sin(d), cd=Math.cos(d), place=(o,f,u)=>o.position.set(0,(f*sd+u*cd)*k,(-f*cd+u*sd)*k);
  const rel=((S.hdg-S.camB+540)%360-180)*D2R;
  const aoa=onG?J.nose:clamp(3*Math.pow(150/Math.max(J.v,70),2),1,11)*D2R;
  place(root,back,-up); root.scale.setScalar(k);
  qx.setFromAxisAngle(AX,d); qy.setFromAxisAngle(AY,-rel); qx2.setFromAxisAngle(AX,J.gam+aoa); qz.setFromAxisAngle(AZ,-J.roll);
  root.quaternion.copy(qx).multiply(qy); body.quaternion.copy(qx2).multiply(qz);
  root.visible=loaded;
  shadow.visible=loaded&&J.alt<150;
  if(shadow.visible){ place(shadow,back,-(up+J.alt+1.9)); shadow.quaternion.copy(qx).multiply(qy).multiply(qx2.setFromAxisAngle(AX,-Math.PI/2));
    shadow.scale.set(3*k,7.5*k,1); shadow.material.opacity=.32*(1-J.alt/150); }
  gearG.visible=J.gearPos>.02; gearG.position.y=(1-J.gearPos)*1.25;
  flames.forEach((f,i)=>{ const q=i?J.al:J.ar; f.visible=q>.05; if(f.visible) f.scale.set(1,1,q*(.9+Math.random()*.2)); });      // the model's left is +x
  hookG.visible=J.hook; for(const n of nav) n.visible=J.lights;
  for(const s of strobe) s.visible=J.lights&&J.eng!=='off'&&now%1100<70;
}
function hudCam(dt){
  const W=innerWidth, H=innerHeight;
  if(J.WH!==W+'x'+H) sizeHud();
  if(W!==step.W||H!==step.H){ step.W=W; step.H=H; renderer.setSize(W,H,false); camera.aspect=W/H; camera.clearViewOffset(); aimCam3D(H,68); }
  S.camB=(S.hdg+LOOK.yaw+360)%360; root.visible=shadow.visible=false;
  const gam=J.gam/D2R+(J.phase==='ground'?J.nose/D2R:0)+LOOK.pitch;
  const pitch=clamp(90+gam,35,85), shift=J.f*(Math.tan((90-pitch)*D2R)+Math.tan(clamp(gam,-55,65)*D2R));
  J.cam={b:S.camB,back:0,up:1.4,d:-clamp(gam,-55,65)*D2R,roll:J.roll,mag:J.f/(.5*H/Math.tan(36.87*D2R/2))};
  mapAt(0,J.alt+3.4,pitch,H,J.D/2/Math.tan(map.transform.fov*D2R/2));
  document.getElementById('map').style.transform='rotate('+(-J.roll/D2R).toFixed(2)+'deg) translateY('+shift.toFixed(1)+'px)';
}
const power=(t,a)=>a>.3?'AB':Math.round(65+t*35)+'%';
const switches=()=>[J.flap&&'FLAPS '+['','HALF','FULL'][J.flap],J.hook&&'HOOK',J.ap&&'AUTOPILOT',!J.lights&&'LIGHTS OFF'].filter(Boolean);
const compass=h=>['N','NE','E','SE','S','SW','W','NW'][Math.round(h/45)%8];
function drawHud(){
  const W=innerWidth, H=innerHeight, r=Math.min(2,devicePixelRatio||1);
  if(hud.width!==Math.round(W*r)||hud.height!==Math.round(H*r)){ hud.width=W*r; hud.height=H*r; }
  const x=hud.getContext('2d'); x.setTransform(r,0,0,r,0,0); x.clearRect(0,0,W,H);
  const cx=W/2, cy=H/2, f=J.f, s=Math.min(W,H)/100;
  x.strokeStyle=x.fillStyle='#4dff88'; x.lineWidth=1.6; x.font='600 '+Math.max(12,2.1*s)+'px ui-monospace,Consolas,monospace';
  x.shadowColor='rgba(0,0,0,.65)'; x.shadowBlur=3;
  const text=(t,px,py,al)=>{ x.textAlign=al||'center'; x.textBaseline='middle'; x.fillText(t,px,py); };
  const line=(...p)=>{ x.beginPath(); x.moveTo(p[0],p[1]); for(let i=2;i<p.length;i+=2) x.lineTo(p[i],p[i+1]); x.stroke(); };
  // pitch ladder, rolled with the horizon
  x.save(); x.beginPath(); x.rect(cx-24*s,cy-30*s,48*s,60*s); x.clip(); x.translate(cx,cy); x.rotate(-J.roll);
  const gam=J.gam/D2R;
  for(let p=-80;p<=80;p+=5){ const y=f*Math.tan(clamp(gam-p,-60,60)*D2R); if(Math.abs(y)>32*s) continue;
    if(!p){ line(-30*s,y,-5*s,y); line(5*s,y,30*s,y); continue; }
    x.setLineDash(p<0?[7,5]:[]); line(-15*s,y,-6*s,y,-6*s,y+(p>0?1.4*s:-1.4*s)); line(15*s,y,6*s,y,6*s,y+(p>0?1.4*s:-1.4*s)); x.setLineDash([]);
    text(String(Math.abs(p)),-17.5*s,y); text(String(Math.abs(p)),17.5*s,y); }
  x.restore();
  // flight path marker: where the jet is going (the middle of the view)
  x.beginPath(); x.arc(cx,cy,1.3*s,0,7); x.stroke(); line(cx-1.3*s,cy,cx-3.6*s,cy); line(cx+1.3*s,cy,cx+3.6*s,cy); line(cx,cy-1.3*s,cx,cy-2.8*s);
  // airspeed and altitude boxes
  const box=(t,px,py)=>{ const w=13*s; x.strokeRect(px-w/2,py-2.2*s,w,4.4*s); text(t,px,py); };
  const lx=cx-Math.min(34*s,W*.36), rx=cx+Math.min(34*s,W*.36);
  box(String(Math.round(J.v*KT)),lx,cy-8*s); box(String(Math.round(J.alt*FT/10)*10),rx,cy-8*s);
  text('KTS',lx,cy-12.4*s); text('FT',rx,cy-12.4*s);
  text('M '+(J.v/(340-J.alt*.004)).toFixed(2),lx,cy-3*s); text('G '+J.g.toFixed(1),lx,cy+.4*s);
  const vs=J.v*Math.sin(J.gam)*FT*60; text((vs>=0?'+':'')+Math.round(vs/100)*100,rx,cy-3*s);
  // heading tape and bank scale
  for(let h=-30;h<=30;h+=5){ const a=Math.round(S.hdg/5)*5+h, off=a-S.hdg, px=cx+off*s*.8; if(Math.abs(off)>28) continue;
    const n=(a+360)%360; line(px,cy-33*s,px,cy-33*s+(n%10?.7*s:1.4*s)); if(n%10===0) text(String(n/10).padStart(2,'0'),px,cy-35.5*s); }
  line(cx,cy-30.8*s,cx-s,cy-29*s,cx+s,cy-29*s,cx,cy-30.8*s);
  for(const b of [-60,-45,-30,-15,0,15,30,45,60]){ const a=b*D2R, R=27*s; line(cx+Math.sin(a)*R,cy+Math.cos(a)*R,cx+Math.sin(a)*(R+1.3*s),cy+Math.cos(a)*(R+1.3*s)); }
  { const a=clamp(-J.roll,-1.1,1.1), R=26*s; line(cx+Math.sin(a)*R,cy+Math.cos(a)*R,cx+Math.sin(a-.035)*(R-1.8*s),cy+Math.cos(a-.035)*(R-1.8*s),cx+Math.sin(a+.035)*(R-1.8*s),cy+Math.cos(a+.035)*(R-1.8*s),cx+Math.sin(a)*R,cy+Math.cos(a)*R); }
  // engine, gear, speed brake
  const st=J.eng==='off'?'ENG OFF':J.eng==='start'?'ENG START '+Math.round(J.n*65)+'%':'THR '+(Math.abs(J.tl-J.tr)>.04||Math.abs(J.al-J.ar)>.3?power(J.tl,J.al)+' | '+power(J.tr,J.ar):power(J.thr,J.ab));
  text(st,lx,cy+5*s); [J.gear&&'GEAR',J.brake>.05&&'BRAKE',...switches()].filter(Boolean).forEach((t,i)=>text(t,rx,cy+(1+3.5*i)*s));
  if(J.phase==='air'&&J.v<VS[J.flap]) text('STALL',cx,cy-14*s);
  if(J.phase==='air'&&-J.v*Math.sin(J.gam)>12&&J.alt<-J.v*Math.sin(J.gam)*7&&performance.now()%400<250) text('PULL UP',cx,cy+14*s);
  // canopy bow, so it reads as a seat view
  x.shadowBlur=0; x.strokeStyle='rgba(12,16,20,.92)'; x.lineWidth=2.4*s;
  x.beginPath(); x.moveTo(-2*s,H*.86); x.quadraticCurveTo(W*.04,-H*.04,cx,-s); x.quadraticCurveTo(W*.96,-H*.04,W+2*s,H*.86); x.stroke();
  x.fillStyle='rgba(16,19,23,.96)'; x.beginPath(); x.moveTo(0,H); x.lineTo(0,H*.97); x.quadraticCurveTo(cx,H*.83,W,H*.97); x.lineTo(W,H); x.fill();
}
const pct=(t,a)=>a>.3?'AB':Math.round(t*100)+'%';
let barT=0;
function readout(now){
  if(now-barT<150) return; barT=now;
  roadEl.textContent='F/A-18'; roadEl.className=''; surfEl.textContent=J.eng==='off'?'Engines off':J.eng==='start'?'Engines starting':J.phase==='ground'?'On the ground':J.gear?'Gear down':'Flying';
  nearEl.textContent=typeof nearestPoi==='function'?nearestPoi():'';
  mphEl.textContent=Math.round(J.v*KT);
  bar.innerHTML='<span><b>'+Math.round(J.v*KT)+'</b> kt</span><span><b>'+Math.round(J.alt*FT).toLocaleString()+'</b> ft</span><span>hdg <b>'+String(Math.round(S.hdg)%360).padStart(3,'0')+'</b> '+compass(S.hdg)+'</span><span>thr <b>'+(J.eng!=='run'?'--':Math.abs(J.tl-J.tr)>.04||Math.abs(J.al-J.ar)>.3?pct(J.tl,J.al)+' | '+pct(J.tr,J.ar):pct(J.thr,J.ab))+'</b></span>'+(J.gear?'<span>GEAR</span>':'')+(J.brake>.05?'<span>BRAKE</span>':'')+switches().concat(window.JETARMS?JETARMS.status():[]).map(t=>'<span>'+t+'</span>').join('');
}

/* ---------- one frame (game.js step) ---------- */
function frameStep(dt,now,I){
  const c=inputs(dt,I);
  for(let i=0,n=Math.max(1,Math.ceil(dt/.05-1e-6));i<n;i++) fly(dt/n,c);       // a slow frame in slices
  G.alt=J.alt;                                     // the level of detail while flying (js/enh/glidelod.js) reads it
  S.v=0; S.gas=0;
  if(J.view==='hud'){ hudCam(dt); hud.style.display='block'; drawHud(); bar.classList.remove('on'); }
  else { chaseCam(dt,now); hud.style.display='none'; bar.classList.add('on'); }
  if(window.JETARMS) safe('jet weapons',()=>JETARMS.frame(dt,now));
  snd('update',{eng:J.eng,n:J.n,thr:J.thr,ab:J.ab,v:J.v,alt:J.alt,brake:J.brake,cockpit:J.view==='hud',ground:J.phase==='ground',g:J.g,gearMoving:J.gearPos>.001&&J.gearPos<.999});
  updateFx(dt,0,0);
  if(window.TRAFFIC) TRAFFIC.frame(dt);
  runFrameHooks(dt);
  placePhoto(false);
  renderer.render(scene,camera);
  readout(now);
  if(every('place',1)) updatePlace(); if(every('house',.25)) updateHouseFilter(false);
  if(every('compass',POWER?.12:.05)) updateCompass();
  if(every('decor',.6)&&styleReady&&J.alt<200&&J.v<120&&(!decorAt||meters(decorAt[1],decorAt[0],S.lat,S.lng)>250)) buildDecor();
}

{ const prev=window.onModeChange; window.onModeChange=(m,was)=>{ if(prev) prev(m,was);
  const on=m==='jet'; document.body.classList.toggle('jet',on); btn.classList.toggle('on',on);
  const u=document.querySelector('#hud .unit'); if(u) u.textContent=on?'kt':'mph';
  if(was==='jet'&&!on){ if(window.JETARMS) safe('jet weapons',JETARMS.clear); setHud(false); snd('stop'); root.visible=shadow.visible=false; hud.style.display='none'; bar.classList.remove('on'); } }; }

window.JET={nose:v=>{ touchPitch=v; },step:frameStep,toggle,engine,gear,view,burner,speedbrake,flaps,hook,ap,lights,root,state:J,fly,inputs,get on(){ return mode==='jet'; }};
})();
