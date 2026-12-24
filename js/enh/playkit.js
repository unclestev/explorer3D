/* What the indoor games share (owner 2026-12-15: shoot baskets in the gyms, darts in the bars): your two arms in first
   person, the power meter, the on-screen panel and a few synthesized sounds. js/enh/hoops.js and js/enh/darts.js register
   here; js/enh/walk.js calls PLAY.step every frame on foot indoors, and PLAY.drop when the room goes away.
   One control does everything: SHOOT (Space / the on-screen button / controller A): press and hold to draw back, let go to
   release. GRAB (Enter / the on-screen button) picks up and puts down. Both are in js/enh/controls.js.
   window.PLAY = {register, step, drop, leave, locked, blocks, act, ...helpers} */
(()=>{
'use strict';
const games=[];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const ease=t=>{ t=clamp(t,0,1); return t*t*(3-2*t); };
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];

/* ---------- the panel: a line of score / help on top, buttons above the pedals ---------- */
const css=document.createElement('style');
css.textContent=`#playHud{position:fixed;left:50%;top:calc(var(--st,8px) + 4px);transform:translateX(-50%);z-index:32;display:none;width:max-content;max-width:min(62vw,520px);font:600 14px/1.45 system-ui,sans-serif;color:#f8fafc;background:rgba(15,23,42,.86);border-radius:12px;padding:7px 14px;text-align:center;white-space:pre-line;pointer-events:none}
#playBar{position:fixed;left:0;right:0;bottom:calc(var(--sb,10px) + var(--ctl-h,120px) + var(--gap,10px));z-index:33;display:flex;flex-direction:column;align-items:center;gap:8px;pointer-events:none}
#playBar .row{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;max-width:96vw}
#playBar button{pointer-events:auto;font:600 15px system-ui,sans-serif;padding:11px 16px;border-radius:12px;border:0;background:rgba(20,24,32,.88);color:#fff;box-shadow:0 3px 10px rgba(0,0,0,.4);touch-action:none;user-select:none;-webkit-user-select:none}
#playBar button.go{background:#c2410c}
#playMeter{display:none;position:relative;width:min(240px,60vw);height:14px;border-radius:8px;background:rgba(15,23,42,.85);overflow:hidden;box-shadow:0 0 0 2px rgba(255,255,255,.35)}
#playMeter i{position:absolute;left:0;top:0;bottom:0;width:0;background:#f59e0b}
#playMeter b{position:absolute;top:0;bottom:0;background:rgba(34,197,94,.75)}
#playBar #playHud{position:static;transform:none;max-width:92vw;font-size:13px;line-height:1.35;padding:5px 12px}
body.seated #compass,body.seated #ctl{visibility:hidden}
#playBar.slim{bottom:calc(var(--sb,10px) - 2px)}#playBar.slim .row{gap:6px;flex-wrap:nowrap}
#playBar.slim button{position:relative;width:52px;height:48px;padding:0;border-radius:13px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;background:rgba(20,24,32,.72);box-shadow:0 2px 6px rgba(0,0,0,.35);font:600 11px/1.15 system-ui,sans-serif;overflow:hidden}
#playBar.slim button b{font:400 19px/1.1 system-ui,sans-serif}#playBar.slim button.go{background:rgba(194,65,12,.92)}
#playBar.slim button i{position:absolute;left:0;bottom:0;height:3px;background:#fbbf24}#playBar.slim button.go i{background:#fff}
@media(min-width:700px){#playBar.slim{left:auto;right:calc(var(--sr,8px) + 4px);align-items:flex-end}}`;
document.head.appendChild(css);
const hud=document.createElement('div'); hud.id='playHud';
const bar=document.createElement('div'); bar.id='playBar';
const meterEl=document.createElement('div'); meterEl.id='playMeter'; const fill=document.createElement('i'), spot=document.createElement('b'); meterEl.append(spot,fill);
const row=document.createElement('div'); row.className='row'; bar.append(meterEl,row);
document.body.append(hud,bar);
/* a phone held upright has no room at the top, so the score line rides on top of the buttons there */
const narrow=window.matchMedia('(max-width:600px)'), seat=()=>{ if(narrow.matches) bar.prepend(hud); else document.body.appendChild(hud); };
narrow.addEventListener('change',seat); seat();
let barSig='', hudText='', touchHeld=false, slim=false, bits=[];
/* buttons: [{t:'label', f:()=>{}, hold:true (the SHOOT button: held, not tapped), go:true}] — rebuilt only when the set changes,
   so a button being held isn't replaced under the finger */
function buttons(list){ list=list||[]; const sig=(slim?'s:':'')+list.map(b=>b.t+(b.hold?'~':'')+(slim&&b.go?'!':'')).join('|'); if(sig===barSig){ if(slim) list.forEach((b,i)=>left(bits[i],b.it)); return; } barSig=sig; row.textContent=''; bits=[];
  for(const b of list){ const el=document.createElement('button'); if(slim) small(el,b); else el.textContent=b.t; if(b.go) el.className='go';
    el.addEventListener('pointerdown',e=>{ e.preventDefault(); e.stopPropagation(); if(b.hold){ touchHeld=true; try{ el.setPointerCapture(e.pointerId); }catch(err){} } });   // no focus: Space must not "click" it again
    if(b.hold){ const up=()=>{ touchHeld=false; }; el.addEventListener('pointerup',up); el.addEventListener('pointercancel',up); el.addEventListener('lostpointercapture',up); }
    el.addEventListener('click',e=>{ e.stopPropagation(); el.blur(); if(!b.hold&&b.f) b.f(); });
    row.appendChild(el); } lift(); }
/* sitting down (owner 2026-12-23: the wide buttons "take up too much screen and interfere with what is on the table"): small keys in one row at
   the very bottom, where the pedals and the compass are while you walk; b.i = picture, b.s = one or two words, b.it = the food or drink it is
   about, with what is left of it as a line. The full words stay for screen readers and as the tip under the mouse */
function small(el,b){ const p=document.createElement('b'); p.textContent=b.i||'•'; p.setAttribute('aria-hidden','true'); el.append(p,b.s||b.t); el.title=b.t+(b.go?' (Enter)':''); el.setAttribute('aria-label',b.t); let bar=null; if(b.it){ bar=document.createElement('i'); el.append(bar); } bits.push(bar); left(bar,b.it); }
function left(bar,it){ if(!bar||!it) return; const w=Math.round(it.left*100)+'%'; if(bar.style.width!==w) bar.style.width=w; }
function seatBar(on){ if(on===slim) return; slim=on; bar.classList.toggle('slim',on); document.body.classList.toggle('seated',on); }
/* or tap the food or the drink itself: the thing on your table (r.on) nearest to the finger. r.eat(it) = a bite or a sip of it */
const V3=new THREE.Vector3(), BX=new THREE.Box3(), itemOf=o=>o.userData.it||o.userData.item;
function pickOn(x,y){ const r=table; if(!r||!r.on||!r.eat||!r.on.parent) return null; let best=null, bd=1e9; camera.updateMatrixWorld(); r.on.updateWorldMatrix(true,true); const W=innerWidth, H=innerHeight;
  (function walk(o){ const it=itemOf(o); if(!it||!it.m){ o.children.forEach(walk); return; } if(!(it.left>.03)||it.trash) return; BX.makeEmpty(); let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9; BX.setFromObject(o); if(BX.isEmpty()) return;
    for(let i=0;i<8;i++){ V3.set(i&1?BX.max.x:BX.min.x,i&2?BX.max.y:BX.min.y,i&4?BX.max.z:BX.min.z).project(camera); if(V3.z>1) return; const a=(V3.x+1)*W/2, b=(1-V3.y)*H/2; x0=Math.min(x0,a); x1=Math.max(x1,a); y0=Math.min(y0,b); y1=Math.max(y1,b); }
    if(x<x0-10||x>x1+10||y<y0-10||y>y1+10) return; const d=Math.hypot((x-(x0+x1)/2)/(x1-x0+20),(y-(y0+y1)/2)/(y1-y0+20)); if(d<bd){ bd=d; best=it; } })(r.on);
  return best; }
let table=null; function tap(e){ const it=e&&e.clientX!=null&&typeof mode!=='undefined'&&mode==='walk'?pickOn(e.clientX,e.clientY):null; if(!it) return false; table.eat(it); return true; }
{ let at=0, el=document.getElementById('map'), hand=false; if(el) el.addEventListener('pointermove',e=>{ if(!table&&!hand||e.pointerType==='touch'||e.buttons||e.timeStamp-at<90) return; at=e.timeStamp; const h=!!pickOn(e.clientX,e.clientY); if(h!==hand){ hand=h; const c=el.querySelector('canvas'); if(c) c.style.cursor=h?'pointer':''; } }); }
/* once: that you can tap it */
let hinted=false; function hint(r){ if(hinted||!r.on||!r.buttons.some(b=>b.it)) return; hinted=true; try{ if(localStorage.getItem('ydSeatHint')) return; localStorage.setItem('ydSeatHint','1'); }catch(e){} toast('Tap your food or drink on the table to have some.',3600); }
/* on a narrow screen the light switches (js/enh/walk.js) stand in the same place: they go above */
const lift=()=>document.body.style.setProperty('--play-h',narrow.matches&&(barSig||hudText)?bar.offsetHeight+8+'px':'0px');
narrow.addEventListener('change',lift);
function say(t){ t=t||''; if(t===hudText) return; hudText=t; hud.textContent=t; hud.style.display=t?'block':'none'; lift(); }
/* the power meter: it swings up and down while held; let go in the green for a clean release */
function meter(p,sweet){ if(p==null){ meterEl.style.display='none'; return; } meterEl.style.display='block'; fill.style.width=(p*100).toFixed(1)+'%';
  spot.style.left=((sweet-.045)*100)+'%'; spot.style.width='9%'; }
const pingpong=(t,period)=>{ const k=(t/period)%2; return k<1?k:2-k; };

/* ---------- held / released ---------- */
let was=false, other=false;                 /* other: a second source of "held" (the darts aiming screen) */
function input(){ const h=!!((window.CTRL&&CTRL.held&&CTRL.held('shoot'))||touchHeld||other); const r={held:h,down:h&&!was,up:!h&&was}; was=h; return r; }

/* ---------- your arms ----------
   Coordinates are the eye's: x right, y up, z forward is negative. Each arm runs shoulder -> elbow -> wrist, the elbow found
   from where the hand is, so any hand path gives a natural bend. */
function arms(scale){
  if(window.PEOPLE&&PEOPLE.fpArms) return PEOPLE.fpArms();
  const ps=window.PEOPLE&&PEOPLE.mat('skin'), pt=window.PEOPLE&&PEOPLE.mat('top');
  const skin=new THREE.MeshLambertMaterial({color:ps?ps.color:0xc98f6a,emissive:ps?ps.emissive:0x3a2418}), shirt=new THREE.MeshLambertMaterial({color:pt?pt.color:0x6f7780,emissive:pt?pt.emissive:0x202428});
  if(window.PEOPLE) PEOPLE.onChange(()=>{ const s=PEOPLE.mat('skin'), t=PEOPLE.mat('top'); skin.color.copy(s.color); skin.emissive.copy(s.emissive); shirt.color.copy(t.color); shirt.emissive.copy(t.emissive); });
  const cyl=(r0,r1,m)=>new THREE.Mesh(new THREE.CylinderGeometry(r1,r0,1,10),m), Y=new THREE.Vector3(0,1,0), D=new THREE.Vector3(), group=new THREE.Group();
  const place=(m,a,b)=>{ D.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]); const L=D.length()||1e-6; m.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2); m.scale.set(1,L,1); m.quaternion.setFromUnitVectors(Y,D.multiplyScalar(1/L)); };
  const k=scale||1;
  const make=side=>{ const up=cyl(.052*k,.04*k,shirt), fore=cyl(.04*k,.026*k,skin), hand=new THREE.Group(), palm=new THREE.Mesh(new THREE.BoxGeometry(.075*k,.085*k,.026*k),skin); palm.position.y=.042*k; hand.add(palm);
    const fingers=new THREE.Group(); fingers.position.y=.084*k; hand.add(fingers);
    for(let i=0;i<4;i++){ const f=new THREE.Mesh(new THREE.BoxGeometry(.015*k,.066*k,.018*k),skin); f.position.set((i-1.5)*.019*k,.03*k,0); fingers.add(f); }
    const th=new THREE.Mesh(new THREE.BoxGeometry(.018*k,.055*k,.02*k),skin); th.position.set(-side*.048*k,.035*k,0); th.rotation.z=side*.7; hand.add(th);
    group.add(up,fore,hand);
    /* wrist: where the wrist is; rot: [x,y,z] of the hand (0,0,0 = fingers up, palm facing away from you) */
    return {fingers,set(wrist,rot){ const sh=[side*.2,-.34,.06], el=[(sh[0]+wrist[0])/2+side*.1,Math.min(sh[1],wrist[1])-.13,(sh[2]+wrist[2])/2+.03];
      place(up,sh,el); place(fore,el,wrist); hand.position.set(wrist[0],wrist[1],wrist[2]); hand.rotation.set(rot[0],rot[1],rot[2]); },
      show(v){ up.visible=fore.visible=hand.visible=v; }}; };
  return {group,R:make(1),L:make(-1)}; }
/* put a view group at your eyes, looking where you look (room coordinates) */
function eye(view,me){ view.position.set(me.x,me.eye,-me.y); view.rotation.order='YXZ'; view.rotation.set(me.pitch,-me.hdg,0); view.updateMatrix(); }
/* an eye-frame point [x,y,z] in room coordinates */
function toRoom(view,p){ return new THREE.Vector3(p[0],p[1],p[2]).applyMatrix4(view.matrix); }
function draw(g){ g.traverse(o=>{ if(o.isMesh){ o.frustumCulled=false; if(!o.renderOrder) o.renderOrder=3; } }); }

/* ---------- sounds (synthesized) ---------- */
let ac=null;
function actx(){ try{ const AC=window.AudioContext||window.webkitAudioContext; if(!AC) return null; if(!ac) ac=new AC(); if(ac.state==='suspended') ac.resume(); return ac; }catch(e){ return null; } }
function tone(f,f2,dur,vol,type){ const c=actx(); if(!c) return; const t=c.currentTime, o=c.createOscillator(), g=c.createGain(); o.type=type||'sine';
  o.frequency.setValueAtTime(f,t); o.frequency.exponentialRampToValueAtTime(f2,t+dur); g.gain.setValueAtTime(vol,t); g.gain.exponentialRampToValueAtTime(.0001,t+dur); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t+dur+.02); }
function noise(dur,vol,freq,q){ const c=actx(); if(!c) return; const n=Math.ceil(c.sampleRate*dur), b=c.createBuffer(1,n,c.sampleRate), d=b.getChannelData(0); for(let i=0;i<n;i++) d[i]=(Math.random()*2-1)*(1-i/n);
  const s=c.createBufferSource(), f=c.createBiquadFilter(), g=c.createGain(); s.buffer=b; f.type='bandpass'; f.frequency.value=freq; f.Q.value=q||1; g.gain.value=vol; s.connect(f); f.connect(g); g.connect(c.destination); s.start(); }
/* a gym horn (owner 2026-12-19): one long blast, two slightly detuned buzzing tones and an octave, cut off sharply */
function buzzer(){ const c=actx(); if(!c) return; const t=c.currentTime, L=1.7, g=c.createGain(); g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(.32,t+.03); g.gain.setValueAtTime(.32,t+L-.05); g.gain.linearRampToValueAtTime(0,t+L); const lp=c.createBiquadFilter(); lp.type='lowpass'; lp.frequency.value=2600; g.connect(lp); lp.connect(c.destination);
  for(const [f,ty,v] of [[233,'sawtooth',.55],[236.5,'square',.4],[466,'sawtooth',.2]]){ const o=c.createOscillator(), og=c.createGain(); o.type=ty; o.frequency.value=f; og.gain.value=v; o.connect(og); og.connect(g); o.start(t); o.stop(t+L+.02); } }
const sfx={ buzzer, bounce:v=>{ const k=clamp(v,0,1); tone(190,85,.11,.24*k); tone(540,470,.13,.075*k,'triangle'); noise(.035,.16*k,1100,.8); },   /* a ball on a maple floor: thump, the hollow ring of the air inside, the slap of leather (the thump alone is too low for small speakers) */
   rim:v=>{ tone(520,500,.3,.08*clamp(v,0,1),'triangle'); tone(1310,1290,.18,.04*clamp(v,0,1),'triangle'); },
  board:v=>tone(230,150,.12,.14*clamp(v,0,1),'square'), swish:()=>noise(.28,.3,3200,.8), dart:()=>{ noise(.05,.35,900,2); tone(190,120,.07,.12); }, throwing:()=>noise(.12,.08,1800,.7) };

/* ---------- the games ---------- */
let cur=null, curBody=false;                   /* the game that owns the panel this frame; it is showing your body */
function step(dt,rec,me){
  const io=input(); cur=null; curBody=false; let hudT='', btns=null, pw=null, sw=.7, st=null;
  for(const g of games){ const r=g.step(Math.min(dt,.05),rec,me,io); if(r){ cur=g; if(r.body) curBody=true; hudT=r.hud; btns=r.buttons; pw=r.power; sw=r.sweet==null?.7:r.sweet; if(r.seat) st=r; } }
  table=st; seatBar(!!st); if(st&&st.eat) hint(st); say(hudT); buttons(btns); meter(pw,sw); return !!cur; }
/* a game is drawing your whole body (chase view), so the walking figure steps aside */
const bodyShown=()=>!!(cur&&curBody);
function quiet(){ table=null; seatBar(false); say(''); buttons([]); meter(null); touchHeld=false; other=false; was=false; cur=null; }
function drop(){ for(const g of games) g.drop&&g.drop(); quiet(); }
function leave(){ for(const g of games) g.leave&&g.leave(); quiet(); }
/* indoors (a building, or out on a rink) the 3D terrain is off: nothing of it shows and it is the slowest thing drawn
   (owner 2026-12-18). Back a moment after you're out, so a doorway doesn't flip it back and forth. */
let outAt=0;
(window.YD&&YD.onTick?YD.onTick:(ms,f)=>setInterval(f,ms))(300,function indoorTerrain(){ const W=window.WALK, now=performance.now();
  const inside=!!(W&&W.inside&&W.inside.rec&&typeof mode!=='undefined'&&mode==='walk'||W&&typeof mode!=='undefined'&&mode==='walk'&&W.state.medium==='ice');
  if(inside) outAt=now; const want=inside||!!window.INDOORS&&now-outAt<2000;
  if(want!==!!window.INDOORS){ window.INDOORS=want; if(typeof applyTerrain==='function') applyTerrain(); } });
window.PLAY={register:g=>games.push(g),step,bodyShown,drop,leave,
  act(){ for(const g of games) if(g.act&&g.act()) return true; return false; },
  busy:()=>!!(cur&&cur.busy&&cur.busy()),                                          /* SHOOT belongs to the game: no jumping */
  locked:()=>games.some(g=>g.locked&&g.locked()),                                  /* your feet are planted (at the oche) */
  blocks:(rec,a,b)=>{ for(const g of games){ const r=g.blocks&&g.blocks(rec,a,b); if(r) return r; } return false; },                    /* a step into something solid (the ball cart) */
  setHeld:v=>{ other=!!v; },
  tap,                                                                              /* js/enh/look.js: a tap on the view; true = it was on your table */
  clamp,ease,mix,pingpong,arms,eye,toRoom,draw,sfx,tone,noise};
const prev=window.onModeChange;                                                   // back in the car: put everything away
window.onModeChange=(m,was2)=>{ if(prev) prev(m,was2); if(m!=='walk') leave(); };
})();
