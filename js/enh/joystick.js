/* Flight / farm joystick on a PC (owner 2026-12-29: "a thrustmaster farm stick … used to control flying and possibly the person when in
   person mode"; made for the Thrustmaster SimTask FarmStick, works for any stick the browser sees). It flies the F/A-18 and the hang
   glider and walks the person; driving stays with the wheel, controller, keys or touch. Its buttons work in every mode.
     Axes: tilt = turn / bank and walk / nose, twist = sidestep on foot and steer on the runway, thumb stick (or hat) = look around.
     Chrome and Edge on Windows put X, Y, Z, RX, RY, RZ at axes 0-5 and the hat at 9, so tilt (0, 1) and twist (5) work at once;
     the thumb stick differs per stick, so ⚙️ → Joystick → Set up learns every axis: move it when asked. A button press skips a step.
     Buttons: the 'joy' layout in js/enh/controls.js. SPOTS = every button of the FarmStick by its place (from the maker's picture, owner
     2026-12-29); that picture has no numbers, so the player presses each one once (Controls screen → Press each button) and the starting
     jobs follow the places. Until then, and for any other stick, buttons go by number. `bind` changes one.
     A wheel or rocker that the stick reports as an axis is learned as a button too: numbers from VB up (`va`).
   The stick takes over on foot and in the air once you move it or press one of its buttons, until you are back in a car, so a wheel
   left turned next to it does nothing. Untested on the real stick.
   Saved per device in localStorage ydJoy: {id: {on, ax:{x,y,tw,lx,ly}, spots:{place:button}, va:[{i,c,s}], binds:{action:[button]}}}; an axis is {i, c (centre), f (full)}.
   window.JOY = {is(gamepad), read() -> {x right, y forward, tw, side, lx, ly, used} or null, id(), setup(), prompt, bind(action,button),
                 unbind(action), reset(), binds(id), menu(gamepad)} */
(()=>{
'use strict';
const KEY='ydJoy', clamp=(v,a,b)=>v<a?a:v>b?b:v;
let cfg={}; try{ cfg=JSON.parse(localStorage.getItem(KEY)||'{}')||{}; }catch(e){ cfg={}; }
const save=()=>{ try{ localStorage.setItem(KEY,JSON.stringify(cfg)); }catch(e){} };
const say=(m,ms)=>{ if(typeof toast==='function') toast(m,ms||3200); };
const pads=()=>{ try{ return [...(navigator.getGamepads?navigator.getGamepads():[])].filter(g=>g&&g.connected); }catch(e){ return []; } };
const WHEELS=/wheel|g29|g920|g923|g27|g25|driving force|racing/i, STICKS=/farm\s?stick|joystick|flight|hotas|t\.?16000|sidestick|extreme 3d/i;
const is=g=>!!g&&!WHEELS.test(g.id||'')&&!!(cfg[g.id]&&cfg[g.id].on||STICKS.test(g.id||''));
const find=()=>pads().find(is)||null;

/* ---------- the FarmStick's buttons by place: [id, name, starting jobs] in the order they are asked for ---------- */
const SPOTS=[['trig','Trigger',['jump','shoot']],['whU','Thumbwheel up',['jetThrUp']],['whD','Thumbwheel down',['jetThrDn']],['ts','Thumb stick, pressed in',['recenter']],
  ['lrU','Left rocker up',['volUp']],['lrD','Left rocker down',['volDn']],['rrU','Right rocker up',['next']],['rrD','Right rocker down',['prev']],
  ['h1','Small button, top left',['view']],['h2','Small button, top middle',['jetGear']],['h3','Orange small button',['grab']],
  ['f1','F1',['sip']],['f2','F2',['suvOpen']],['f3','Small button beside F2',['hud']],
  ['l1','Left side, outer row 1',['walk']],['l2','Left side, outer row 2',['glider']],['l3','Left side, outer row 3',['jet']],
  ['l4','Left side, inner row 1',['carmenu']],['l5','Left side, inner row 2',['phone']],['l6','Left side, inner row 3',['garage']],['l7','Left side, single',['controls']],
  ['r1','Right side, outer row 1',['lights']],['r2','Right side, outer row 2',['wipers']],['r3','Right side, outer row 3',['washer']],
  ['r4','Right side, inner row 1',['horn']],['r5','Right side, inner row 2',['music']],['r6','Right side, inner row 3',['voice']],['r7','Right side, single',[]],
  ['m1','Middle, left',['sigL']],['m2','Middle, round',['hazard']],['m3','Middle, right',['sigR']],['start','START',['engine']],
  ['xlU','Left rocker up, other mode',[]],['xlD','Left rocker down, other mode',[]],['xrU','Right rocker up, other mode',[]],['xrD','Right rocker down, other mode',[]]];
const VB=40;
/* is it the FarmStick? The PS5 one may give another name, so any Thrustmaster (044f) stick that isn't a known flight stick counts */
const farm=id=>!id||/farm/i.test(id)||/044f/i.test(id)&&!/t\.?16000|flight|hotas/i.test(id);
function fromSpots(id){ const m=(cfg[id]||{}).spots; if(!m) return null; const o={}; for(const [s,,acts] of SPOTS) if(m[s]!=null) for(const a of acts) o[a]=[m[s]]; return o; }
const spotAt=(id,i)=>{ const m=(cfg[id]||{}).spots; const q=m&&SPOTS.find(s=>m[s[0]]===i); return q?q[1]:null; };
/* what is pressed, with the axes that count as buttons behind the real ones */
function withAxes(g){ const va=(cfg[g.id]||{}).va; if(!va||!va.length) return g; const b=Array.from({length:VB},(_,i)=>(g.buttons||[])[i]||{pressed:false,value:0});
  for(const q of va){ const on=(g.axes[q.i]-q.c)*q.s>.5; b.push({pressed:on,value:on?1:0}); } return {id:g.id,axes:g.axes,buttons:b}; }
/* learning the places: the Controls screen says which one is asked for and hears about a press; an axis that moves counts as well */
let hunt=null;
function learn(cb){ const g=find(); hunt=cb&&g?{cb,base:g.axes.slice(),wait:0}:null; return !!hunt; }
function hunting(g,d){ const hit=d.findIndex((v,i)=>v&&!prev[i]); if(hit>=0){ hunt.base=g.axes.slice(); hunt.wait=0; return hunt.cb(hit); }
  if(hunt.wait){ if(g.axes.every((v,i)=>Math.abs(v-(hunt.prev[i]||0))<.02)) hunt.wait--; hunt.prev=g.axes.slice(); if(!hunt.wait) hunt.base=g.axes.slice(); return; }
  const own=(cfg[g.id]||{}).ax||{}, taken=new Set(Object.keys(own).map(k=>own[k].i)); for(const k in DEF) if(!own[k]) taken.add(DEF[k].i); const h=hatOf(g); if(h>=0) taken.add(h);
  const i=g.axes.findIndex((v,j)=>!taken.has(j)&&Math.abs(v-(hunt.base[j]||0))>.5); if(i<0) return;
  const o=cfg[g.id]=Object.assign(cfg[g.id]||{},{on:true}), va=o.va=o.va||[], c=hunt.base[i]||0, s=Math.sign(g.axes[i]-c); let k=va.findIndex(q=>q.i===i&&q.s===s); if(k<0){ va.push({i,c,s}); k=va.length-1; } else va[k].c=c;
  save(); hunt.wait=12; hunt.prev=g.axes.slice(); hunt.cb(VB+k); }
/* keep what was learned. The first time, the places decide what every button does; later, buttons you changed move along with their place */
function setSpots(m){ const id=J.id(); if(!id||!Object.keys(m).length) return; const o=cfg[id]=Object.assign(cfg[id]||{},{on:true}), old=o.spots, now=Object.assign({},old);
  for(const s in m){ for(const q in now) if(now[q]===m[s]) delete now[q]; now[s]=m[s]; }
  if(o.binds){ if(!old) delete o.binds; else for(const a in o.binds) o.binds[a]=o.binds[a].map(n=>{ const s=Object.keys(old).find(q=>old[q]===n); return s&&now[s]!=null?now[s]:n; }); }
  o.spots=now; save(); if(window.CTRL) CTRL.relayout(); }

/* ---------- axes ---------- */
const DEF={x:{i:0,c:0,f:1},y:{i:1,c:0,f:-1},tw:{i:5,c:0,f:1}};
const sum=(v,dead,pow)=>{ const m=Math.abs(v); return m<dead?0:Math.sign(v)*Math.pow(Math.min(1,(m-dead)/(.96-dead)),pow); };
let rest={};                                                         /* an axis that was never set up counts only once it has been seen near its middle */
function ax(g,k){ const own=(cfg[g.id]||{}).ax||{}, a=own[k]||DEF[k]; if(!a||!own[k]&&Object.keys(own).some(q=>own[q].i===a.i)) return 0; const v=g.axes[a.i]; if(v===undefined||!isFinite(v)) return 0;
  const n=(v-a.c)/(a.f-a.c); if(!own[k]&&!rest[k]){ if(Math.abs(n)<.12) rest[k]=1; else return 0; } return clamp(n,-1,1); }
/* a hat is one axis in 8 steps from -1 to 1, outside that range when let go */
const hats={};
const hatOf=g=>{ if(hats[g.id]==null){ const i=g.axes.findIndex(v=>Math.abs(v)>1.05); if(i>=0) hats[g.id]=i; } return hats[g.id]==null?-1:hats[g.id]; };
function hat(g){ const i=hatOf(g), v=i<0?9:g.axes[i]; if(!(v>=-1.05&&v<=1.05)) return [0,0];
  const a=(Math.round((v+1)*3.5)&7)*Math.PI/4; return [Math.round(Math.sin(a)),Math.round(Math.cos(a))]; }

/* ---------- setting it up: one movement after another ---------- */
const STEPS=[['y','Push the stick FORWARD, then let go'],['x','Tilt the stick to the RIGHT, then let go'],['tw','TWIST the handle to the RIGHT (clockwise), then let go'],
  ['lx','Push the small thumb stick to the RIGHT, then let go'],['ly','Push the small thumb stick UP, then let go'],
  ['jetThrUp','Press the button you want for THROTTLE UP'],['jetThrDn','Press the button you want for THROTTLE DOWN']];
const downs=g=>(g.buttons||[]).map(b=>!!(b&&(b.pressed||b.value>.5)));
let cal=null;
/* a stick the game doesn't know by name is found by moving it */
const able=()=>{ const g=find(); return g?[g]:pads().filter(q=>q.mapping!=='standard'&&!WHEELS.test(q.id||'')); };
function ask(){ J.prompt='Joystick setup '+(cal.n+1)+' of '+cal.of+': '+STEPS[cal.n][1]+(cal.n<5?' (any button = skip)':' (or wait to skip)'); say(J.prompt,12000); }
function setup(){ const l=able(); if(!l.length){ say('Move the joystick or press one of its buttons so the browser sees it, then try again'); return false; }
  cal={of:farm(l[0].id)?5:STEPS.length,n:0,t:0,id:null,base:{},was:{},ax:{},btn:{},hold:null}; for(const g of l){ cal.base[g.id]=g.axes.slice(); cal.was[g.id]=downs(g); } ask(); return true; }
function next(g){ cal.n++; cal.t=0; cal.hold=null; if(cal.n>=cal.of||cal.n>1&&!cal.id) return finish(); if(g) cal.base[g.id]=g.axes.slice(); ask(); }
function finish(){ const c=cal; cal=null; J.prompt='';
  if(!c.id){ say('Joystick setup stopped: nothing moved'); return; }
  const o=cfg[c.id]=Object.assign(cfg[c.id]||{},{on:true}); o.ax=Object.assign(o.ax||{},c.ax); save();
  for(const k in c.btn) bind(k,c.btn[k],c.id);
  if(window.CTRL) CTRL.relayout(); row();
  if(farm(c.id)&&!o.spots&&window.CTRLVIEW&&CTRLVIEW.learn){ CTRLVIEW.open('joy'); CTRLVIEW.learn(); return; }      /* next: its buttons, one by one */
  say('🕹️ Joystick ready. See and change its buttons in ⚙️ → Driving → Controls',5000); }
function runCal(dt){ cal.t+=dt; const l=able().filter(g=>!cal.id||g.id===cal.id); if(!l.length){ cal=null; J.prompt=''; say('Joystick setup stopped: it was unplugged'); return; }
  if(cal.t>14) return next(l[0]);
  const key=STEPS[cal.n][0], wantBtn=cal.n>=5;
  for(const g of l){ const d=downs(g), was=cal.was[g.id]||[], hit=d.findIndex((v,i)=>v&&!was[i]); cal.was[g.id]=d;
    if(hit>=0&&!cal.hold){ cal.id=g.id; if(wantBtn) cal.btn[key]=hit; return next(g); }
    if(wantBtn) continue;
    const b=cal.base[g.id]||(cal.base[g.id]=g.axes.slice()), hi=hatOf(g);
    if(cal.hold){ const h=cal.hold, v=g.axes[h.i]; if(Math.abs(v-h.c)>Math.abs(h.f-h.c)) h.f=v;
      if(Math.abs(v-h.c)<Math.abs(h.f-h.c)*.3){ cal.ax[key]={i:h.i,c:h.c,f:h.f}; return next(g); }
      return; }
    if(cal.n>=3&&hi>=0&&Math.abs(b[hi])>1.05&&Math.abs(g.axes[hi])<=1.05){ cal.n=4; return next(g); }   /* the thumb stick is a hat: nothing to learn */
    let bi=-1, bd=.5; g.axes.forEach((v,i)=>{ if(i===hi||Object.keys(cal.ax).some(k=>cal.ax[k].i===i)) return; const q=Math.abs(v-(b[i]||0)); if(q>bd){ bd=q; bi=i; } });
    if(bi>=0){ cal.id=g.id; cal.hold={i:bi,c:b[bi]||0,f:g.axes[bi]}; return; } } }

/* ---------- buttons you changed ---------- */
/* where an action can fire: two actions may share a button when they never meet (landing gear in the jet, pick up on foot) */
const place=a=>a.g==='F/A-18'&&a.id!=='jet'?1:a.g==='Getting around'?2:3;
function current(id){ const L=CTRL.layout('joy',id), o={}; for(const k in L){ const b=L[k].filter(q=>typeof q.b==='number').map(q=>q.b); if(b.length) o[k]=b; } return o; }
function put(id,b){ cfg[id]=Object.assign(cfg[id]||{},{binds:b}); save(); if(window.CTRL) CTRL.relayout(); }
function bind(act,i,id){ id=id||J.id(); const a=window.CTRL&&CTRL.ACT[act]; if(!id||!a) return false; const b=current(id);
  for(const k in b) if(k!==act&&place(CTRL.ACT[k])&place(a)){ b[k]=b[k].filter(n=>n!==i); if(!b[k].length) delete b[k]; }
  b[act]=[i]; put(id,b); return true; }
function unbind(act){ const id=J.id(); if(!id) return; const b=current(id); delete b[act]; put(id,b); }
function reset(){ const id=J.id(); if(!id||!cfg[id]) return; delete cfg[id].binds; save(); CTRL.relayout(); }

/* ---------- every frame (game.js) ---------- */
const out={x:0,y:0,tw:0,side:0,lx:0,ly:0,used:false}; let last=performance.now(), was=null, prev=[];
const zero=()=>{ out.x=out.y=out.tw=out.side=out.lx=out.ly=0; return out; };
function read(){ const now=performance.now(), dt=Math.min(.1,(now-last)/1000); last=now;
  if(cal){ runCal(dt); return zero(); }
  const g=find(); if(!g){ if(was){ was=null; hunt=null; out.used=false; zero(); if(window.CTRL) CTRL.clearPad('joy'); row(); say('Joystick disconnected'); } return null; }
  if(was!==g.id){ was=g.id; rest={}; prev=downs(g); row(); say(cfg[g.id]&&cfg[g.id].ax?'🕹️ Joystick connected':'🕹️ Joystick connected: it flies and walks. Set it up in ⚙️ → Driving → Joystick',5000); }
  if(window.CTRL) CTRL.poll(withAxes(g),'joy');
  const d=downs(g); if(hunt) hunting(g,d); const hit=d.some((v,i)=>v&&!prev[i]); prev=d;
  if(window.CTRL&&CTRL.paused) return zero();
  out.x=sum(ax(g,'x'),.06,1.5); out.y=sum(ax(g,'y'),.06,1.2); out.tw=sum(ax(g,'tw'),.14,1.4); out.side=out.tw;
  const h=hat(g); out.lx=clamp(sum(ax(g,'lx'),.18,1.3)+h[0],-1,1); out.ly=clamp(sum(ax(g,'ly'),.18,1.3)+h[1],-1,1);
  const md=typeof mode==='undefined'?'':mode, mine=md==='walk'||md==='glider'||md==='jet';
  if(!mine) out.used=false; else if(hit||Math.abs(out.x)>.1||Math.abs(out.y)>.1||Math.abs(out.tw)>.1) out.used=true;
  if((out.lx||out.ly)&&typeof LOOK!=='undefined'){ const ck=window.COCKPIT&&COCKPIT.on, dY=out.lx*90*dt;   /* as the controller's right stick (wheel.js) */
    LOOK.yaw=((LOOK.yaw+dY)%360+540)%360-180; S.camB=((S.camB+dY)%360+360)%360; LOOK.pitch=Math.max(-55,Math.min(ck?135:12,LOOK.pitch+out.ly*(ck?70:45)*dt)); dirty=true;
    const c=document.getElementById('compass'); if(c) c.classList.add('look'); }
  return out; }

const J=window.JOY={is,read,out,setup,bind,unbind,reset,prompt:'',id:()=>{ const g=find(); return g?g.id:null; }, binds:id=>(cfg[id]||{}).binds||fromSpots(id),
  SPOTS,VB,farm,learn,setSpots,spots:()=>(cfg[J.id()]||{}).spots||null,spotAt:i=>spotAt(J.id(),i),raw:()=>{ const g=find(); return g?g.buttons.length:0; },
  axes:()=>{ const g=find(); return g?{x:ax(g,'x'),y:ax(g,'y'),tw:ax(g,'tw'),lx:ax(g,'lx')||hat(g)[0],ly:ax(g,'ly')||hat(g)[1]}:null; },
  /* the garage menu: tilt or hat to move, the trigger (or button 1) picks, the small top left button (or button 2) closes */
  menu:g=>{ const h=hat(g), d=downs(g), x=ax(g,'x'), y=ax(g,'y'), m=(cfg[g.id]||{}).spots||{}, a=m.trig==null?0:m.trig, b=m.h1==null?1:m.h1; return {x:h[0]||(x>.6?1:x<-.6?-1:0), y:-h[1]||(y>.6?-1:y<-.6?1:0), ok:!!d[a], back:!!d[b]}; }};

/* ---------- ⚙️ → Driving → Joystick: shown once a stick, or something the game doesn't know, is plugged in ---------- */
function row(){ const r=document.getElementById('joyRow'); if(!r) return; const g=find(); if(g||able().length) r.style.display='';
  const s=document.getElementById('joyStat'); if(s) s.textContent=g?'🕹️ Connected · flies and walks':able().length?'Is this a joystick? Tap Set up and move it':'Not connected'; }
addEventListener('gamepadconnected',row); addEventListener('gamepaddisconnected',row);
const shut=()=>{ const s=document.getElementById('settings'), g=document.getElementById('gear'); if(s) s.classList.remove('on'); if(g) g.classList.remove('on'); };
const on=(id,f)=>{ const b=document.getElementById(id); if(b) b.addEventListener('click',e=>{ e.stopPropagation(); f(); }); };
on('joyBtn',()=>{ if(setup()) shut(); }); on('joyView',()=>window.CTRLVIEW&&CTRLVIEW.open('joy')); row();
})();
