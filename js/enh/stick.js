/* Thumbstick for touch screens (owner 2026-12-24: the slider and pedals "are not good ... is roblox style control feasible?").
   It appears where the left thumb lands, so nobody has to look for it; the right side of the screen stays free for looking round.
   Driving: up = gas, down = brake, then reverse, sideways = steering. On foot: you go where you push, as seen by the camera, further = faster.
   One round button on the right: Brake (full brakes, holds, never reverses) or Jump. The jet: stick = bank and nose, pedals = throttle.
   ⚙️ Driving → Touch controls (`ydTouch`): stick (default on touch screens) / both (stick steers, pedals drive) / classic (the old slider).
   A tap in the stick's corner still taps what is there (cockpit keys, food on the table), and a finger on the stick is no pinch.
   STICK.shape / drive / foot / turn are plain sums, tested in tools/tests/stick.test.js. */
(()=>{
'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), wrap=a=>((a%360)+540)%360-180;
/* thumb offset (pixels) -> x right, y up, m = how far out, all within the ring */
function shape(dx,dy,R){ const d=Math.hypot(dx,dy), m=Math.min(1,d/R); return d<1?{x:0,y:0,m:0}:{x:dx/d*m,y:-dy/d*m,m}; }
/* a dead middle of `z`, full at `full`, gentle at first */
const axis=(v,z,full,pow)=>Math.sign(v)*Math.pow(clamp((Math.abs(v)-z)/(full-z),0,1),pow);
/* full gas and full steering fit together: the corner of the ring (.7, .7) is full gas and nearly full lock */
const drive=q=>({st:axis(q.x,.12,.86,1.45),gas:axis(q.y,.16,.7,1.1)});
/* on foot: a light push strolls, past two thirds you jog, right out you run (walk.js: .55 = walking, .85 = running) */
const pace=m=>m<.18?0:m<.62?.3+.25*(m-.18)/.44:.55+.45*(m-.62)/.38;
/* on foot: body = where you face, look = camera against the body (degrees). First person never turns its back on what you see: it steps back.
   -> {turn, gas, drift}: turn the body, how fast to go, and the camera coming round while you go sideways, so one thumb can take a corner */
function foot(q,look,fp,dt){ const g=pace(q.m); if(!g) return {turn:fp?wrap(look)*(1-Math.exp(-dt*10)):0,gas:0,drift:0};
  let a=Math.atan2(q.x,q.y)*180/Math.PI, s=1; if(fp&&Math.abs(a)>115){ a=wrap(a+180); s=-1; }
  const off=wrap(look+a), turn=off*(1-Math.exp(-dt*13));
  return {turn,gas:s*g*(Math.abs(off)>75?.25:1),drift:Math.sin(a*Math.PI/180)*s*(fp?48:62)*q.m*dt}; }
const KINDS=['stick','both','classic'], T=window.STICK={style:'classic',on:false,q:{x:0,y:0,m:0},hold:0,shape,drive,foot,pace};
const touchy=(()=>{ try{ return navigator.maxTouchPoints>0||matchMedia('(any-pointer: coarse)').matches; }catch(e){ return false; } })();
const ctl=document.getElementById('ctl'), map0=document.getElementById('map'); if(!ctl||!map0) return;

const css=document.createElement('style'); css.textContent=`
body.tstick{--ctl-h:var(--stick)}
:root{--stick:clamp(112px,33vmin,140px)}
#stick{display:none;position:relative;width:var(--stick);height:var(--stick);border-radius:50%;box-sizing:border-box;touch-action:none;pointer-events:auto;opacity:.62;transition:opacity .15s;
  background:radial-gradient(circle,rgba(12,18,32,.30) 0 45%,rgba(12,18,32,.52) 100%);border:2px solid rgba(255,255,255,.42);box-shadow:0 3px 12px rgba(0,0,0,.3)}
#stick.on{opacity:1;border-color:rgba(255,255,255,.75)}
#stick i{position:absolute;left:0;right:0;text-align:center;font:800 10px system-ui,sans-serif;letter-spacing:.6px;color:#fff;opacity:.85;pointer-events:none;text-shadow:0 1px 2px rgba(0,0,0,.7)}
#stick .u{top:7px}#stick .d{bottom:7px}
#stick b{position:absolute;left:50%;top:50%;width:44%;height:44%;margin:-22% 0 0 -22%;border-radius:50%;box-sizing:border-box;border:2px solid #fff;background:rgba(226,232,240,.82);box-shadow:0 2px 8px rgba(0,0,0,.45);pointer-events:none}
#stick.go b{background:#22c55e}#stick.no b{background:#ef4444}
#tAct{display:none;width:clamp(72px,20vmin,88px);height:clamp(72px,20vmin,88px);border-radius:50%;border:2px solid rgba(255,255,255,.55);background:rgba(185,28,28,.8);color:#fff;font:800 13px system-ui,sans-serif;letter-spacing:.5px;touch-action:none;pointer-events:auto;padding:0;box-shadow:0 4px 14px rgba(0,0,0,.4);user-select:none;-webkit-user-select:none}
#tAct.foot{background:rgba(12,18,32,.72)}#tAct.down{transform:scale(.94);border-color:#fff;filter:brightness(1.25)}
body.tstick #st{display:none}body.tstick #stick{display:block}
body.tstick.tone #pedals{display:none}body.tstick.tone #tAct.show{display:block}
body.tstick #jetPitch{display:none!important}
body.tstick.tone #parkBtn{right:calc(var(--sr,10px) + clamp(72px,20vmin,88px) + 14px)}`;
document.head.appendChild(css);
const ring=document.createElement('div'); ring.id='stick'; ring.setAttribute('aria-label','Thumbstick'); ring.innerHTML='<i class="u"></i><i class="d"></i><b></b>';
const knob=ring.querySelector('b'), up=ring.querySelector('.u'), dn=ring.querySelector('.d');
const act=document.createElement('button'); act.id='tAct'; act.type='button';
ctl.insertBefore(ring,ctl.firstChild); ctl.appendChild(act);

/* ---------- what the stick does right now ---------- */
const kind=()=>mode==='walk'?'foot':mode==='jet'?'jet':'drive';
const one=()=>T.style==='stick'&&mode!=='jet';                       /* the jet needs its throttle: pedals stay */
let look='';
function dress(){ const k=kind(), sig=T.style+k+mode; if(sig===look) return; look=sig; let b=document.body.classList;
  b.toggle('tstick',T.style!=='classic'); b.toggle('tone',one());
  const dr=k==='drive'&&T.style==='stick'; up.textContent=k==='jet'?'NOSE ▼':k==='foot'?'▲':dr?(mode==='glider'?'FASTER':'GAS'):''; dn.textContent=k==='jet'?'NOSE ▲':k==='foot'?'▼':dr?(mode==='glider'?'SLOWER':'BRAKE'):'';
  act.classList.toggle('show',mode!=='glider'); act.classList.toggle('foot',k==='foot'); act.textContent=k==='foot'?'JUMP':'BRAKE'; }
function send(){ const q=T.q, k=kind(), d=drive(q); let s=0,g=0,n=0;
  if(T.on){ s=k==='foot'&&direct()?0:d.st; if(k==='jet') n=-axis(q.y,.14,.9,1.3); else if(k==='foot'&&direct()) g=0; else if(k==='foot') g=Math.sign(q.y)*Math.max(0,Math.abs(d.gas)); else if(T.style==='stick') g=d.gas; }
  tSteer=s; if(k==='foot'||T.style==='stick'&&k!=='jet') tGas=g; else if(sent) tGas=pGas-pBrake; sent=g!==0;
  if(window.JET&&JET.nose) JET.nose(k==='jet'?n:0);
  ring.classList.toggle('go',g>.04); ring.classList.toggle('no',g<-.04&&k==='drive'); }
let sent=false;

/* ---------- on foot: walk.js asks every step ---------- */
let busy=0; T.busy=()=>{ busy=performance.now(); };                  /* the golf club (game.js) is steering with the stick: it aims, you don't walk */
const direct=()=>{ const W=window.WALK&&WALK.state; return !(W&&W.medium==='ice')&&!(window.PLAY&&PLAY.locked&&PLAY.locked())&&performance.now()-busy>250; };
T.walk=(dt,fp)=>{ if(T.style==='classic'||document.body.classList.contains('wheel')||!direct()) return null;
  if(!T.on&&(!fp||Math.abs(LOOK.yaw)<.05)) return null;              /* thumb off in first person: the body comes round to where you look */
  const r=foot(T.on?T.q:{x:0,y:0,m:0},LOOK.yaw,fp,dt);
  LOOK.yaw=wrap(LOOK.yaw-r.turn+r.drift); S.camB=((S.camB+r.drift)%360+360)%360; if(window.LOOKAROUND&&LOOKAROUND.show) LOOKAROUND.show(); dirty=true; return r; };

/* ---------- the thumb ---------- */
let F=null;                                                          /* {id, x,y = middle of the ring, tap} */
const R=()=>Math.max(30,ring.offsetWidth*.40);
function place(x,y){ ring.style.transform=x==null?'':`translate(${(x-F.hx).toFixed(1)}px,${(y-F.hy).toFixed(1)}px)`; }
function begin(e,tap){ const r=ring.getBoundingClientRect(); F={id:e.pointerId,hx:r.left+r.width/2,hy:r.top+r.height/2,x:e.clientX,y:e.clientY,x0:e.clientX,y0:e.clientY,t:performance.now(),tap};
  const h=r.width/2+4; F.x=clamp(F.x,h,innerWidth-h); F.y=clamp(F.y,h,innerHeight-h); if(!tap){ F.x=F.hx; F.y=F.hy; }
  T.on=true; ring.classList.add('on'); move(e); }
function move(e){ const r=R(); let dx=e.clientX-F.x, dy=e.clientY-F.y; const d=Math.hypot(dx,dy), far=r*1.35;
  if(d>far){ F.x+=dx*(1-far/d); F.y+=dy*(1-far/d); dx*=far/d; dy*=far/d; }   /* the ring comes along, so turning back never takes a long way */
  if(F.tap&&Math.hypot(e.clientX-F.x0,e.clientY-F.y0)>8) F.tap=false;
  T.q=F.tap?{x:0,y:0,m:0}:shape(dx,dy,r); place(F.x,F.y); knob.style.transform=`translate(${(T.q.x*r).toFixed(1)}px,${(-T.q.y*r).toFixed(1)}px)`; send(); }
function end(e){ const f=F; F=null; T.on=false; T.q={x:0,y:0,m:0}; ring.classList.remove('on'); ring.style.transform=knob.style.transform=''; send();
  if(e&&e.type==='pointerup'&&f&&f.tap&&performance.now()-f.t<400&&window.LOOKAROUND&&LOOKAROUND.tap) LOOKAROUND.tap(e); }
const free=()=>T.style!=='classic'&&!F&&!document.body.classList.contains('wheel')&&!document.body.classList.contains('seated');
/* the corner where a left thumb rests */
const zone=(x,y)=>x<innerWidth*.46&&y>innerHeight*(innerWidth>innerHeight?.34:.5);
map0.addEventListener('pointerdown',e=>{ if(e.pointerType!=='touch'||!free()||!zone(e.clientX,e.clientY)) return;
  e.stopImmediatePropagation(); try{ map0.setPointerCapture(e.pointerId); }catch(_){} begin(e,true); },true);
ring.addEventListener('pointerdown',e=>{ e.stopPropagation(); if(!free()) return; e.preventDefault(); try{ ring.setPointerCapture(e.pointerId); }catch(_){} begin(e,false); });
addEventListener('pointermove',e=>{ if(F&&e.pointerId===F.id){ e.stopImmediatePropagation(); move(e); } },true);
for(const n of ['pointerup','pointercancel']) addEventListener(n,e=>{ if(F&&e.pointerId===F.id){ e.stopImmediatePropagation(); end(e); } },true);

/* the round button */
let aid=null; const letGo=()=>{ aid=null; T.hold=0; act.classList.remove('down'); };
act.addEventListener('pointerdown',e=>{ e.preventDefault(); e.stopPropagation(); aid=e.pointerId; try{ act.setPointerCapture(aid); }catch(_){} act.classList.add('down');
  if(kind()==='foot'){ if(window.WALK&&WALK.jump) WALK.jump(); } else T.hold=1; });
for(const n of ['pointerup','pointercancel','lostpointercapture']) act.addEventListener(n,e=>{ if(e.pointerId===aid) letGo(); });
act.addEventListener('click',e=>e.stopPropagation());
const drop=()=>{ if(F) end(); letGo(); }; addEventListener('blur',drop); document.addEventListener('visibilitychange',()=>{ if(document.hidden) drop(); });
{ const was=window.onModeChange; window.onModeChange=function(){ if(was) was.apply(this,arguments); drop(); dress(); }; }

/* ---------- ⚙️ ---------- */
const row=document.getElementById('touchRow'), seg=document.getElementById('touchPick');
function set(v,save){ T.style=KINDS.includes(v)?v:'classic'; if(save) try{ localStorage.setItem('ydTouch',T.style); }catch(e){} drop(); dress();
  if(seg) for(const b of seg.children) b.classList.toggle('on',b.dataset.touch===T.style); }
T.set=v=>set(v,true);
if(row) row.style.display=touchy?'':'none';
if(seg) seg.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return; e.stopPropagation(); set(b.dataset.touch,true); });
let v=null; try{ v=localStorage.getItem('ydTouch'); }catch(e){}
set(v||(COARSE?'stick':'classic'));
if(window.YD&&YD.onReady) YD.onReady(()=>{ dress(); try{ if(T.style!=='stick'||!COARSE||document.body.classList.contains('wheel')||localStorage.getItem('ydStickHint')) return; localStorage.setItem('ydStickHint','1'); setTimeout(()=>toast('New controls: left thumb anywhere down here drives or walks, the right side looks round. Prefer pedals? ⚙️ Driving → Touch controls',8000),2500); }catch(e){} });
})();
