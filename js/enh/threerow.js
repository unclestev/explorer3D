/* The trunk and doors of the Explorer XLT and the three-row SUV (jjcodesnow 2026-12-26: people should be able to open the trunk by pressing the button
   on it, with a button inside the open lid to close it). The three-row SUV is an original (tools/three-row-suv.html, written to
   models/three-row-suv.glb by tools/make-three-row.py); the Explorer XLT's file gets its pieces from tools/make-xlt-doors.py. Doors,
   lid and buttons are nodes of their own on hinges, with the same names in both; a new car needs them and a line in CARS_.
   - On foot: at the back, or beside a door, the button in the bar (or J) works the one you stand at. Tapping the car's own
     button does the same: the one above the plate opens, the one in the lid closes, the padlock shuts everything and locks the car (also the lock button in the bar, or U).
   - In the car, standing still: the same button opens or closes the trunk.
   Driving off shuts everything. window.THREEROW = { here(), target(), press(), flip(part), is(part), closeAll() } */
(()=>{
'use strict';
const {safe,onReady,onTick}=YD;
/* the cars with these pieces, and how far the lid goes up (rad) */
const CARS_={suv3:1.775, explorerxlt:1.5, explorerxltv2:1.5};
/* the other Fords and Lincolns: their pieces are cut out of the file and fitted the first time something opens (js/enh/fordparts.js) */
const ford=k=>!!window.FORDPARTS&&FORDPARTS.has(k), sides=()=>CARKEY in CARS_||ford(CARKEY)&&FORDPARTS.doors(CARKEY), up=k=>k in CARS_?CARS_[k]:ford(k)?FORDPARTS.SPEC[k].up:1.2;
const title=k=>k==='trunk'&&ford(CARKEY)&&FORDPARTS.SPEC[CARKEY].bed?'Tailgate':NAMES[k];
const TRUNK_TIME=3.3, /* the lid takes this long up and down, the same both ways (jjcodesnow 2026-12-29: the slow close he saw in the video) */ DOOR_TIME=.8;
const NAMES={trunk:'Trunk',fl:'Driver door',fr:'Front passenger door',rl:'Left middle door',rr:'Right middle door'};
const want={}, at={}, push={out:0,close:0,lock:0};
let rig=null, flash=0, was='', shown='', locked=false;
const here=()=>typeof CARKEY==='string'&&(CARKEY in CARS_||ford(CARKEY));
const el=()=>document.getElementById('suvBtn');

/* where you stand in the car's own metres: r = to its right, f = toward its front (null when not on foot beside it) */
function spot(){ if(typeof mode!=='string'||mode!=='walk'||!window.WALK) return null; const P=WALK.parkedAt; if(!P||P.mode!=='car') return null;
  const e=(S.lng-P.lng)*MLNG, n=(S.lat-P.lat)*MLAT, h=P.hdg*Math.PI/180;
  return {r:e*Math.cos(h)-n*Math.sin(h), f:e*Math.sin(h)+n*Math.cos(h)}; }
/* what the button works from here: 'trunk', a door, or null */
function target(){ if(!here()) return null;
  if(mode==='car') return !(window.RIDE&&RIDE.on)&&Math.abs(S.v||0)<.3?'trunk':null;
  const p=spot(); if(!p) return null;
  if(p.f<-2&&p.f>-4.8&&Math.abs(p.r)<1.6) return 'trunk';
  if(!sides()) return null; const a=Math.abs(p.r); if(a<.6||a>2.7||p.f<-1.6||p.f>1.5) return null;
  return (p.f>-.1?'f':'r')+(p.r<0?'l':'r'); }

function click(f,late,len){ safe('suv sound',()=>{ const A=window.SOUND&&SOUND.on&&SOUND.state&&SOUND.state.ctx; if(!A||A.state!=='running') return;
  const o=A.createOscillator(), g=A.createGain(), t=A.currentTime+(late||0); o.frequency.value=f; g.gain.setValueAtTime(.06,t); g.gain.exponentialRampToValueAtTime(.0005,t+len); o.connect(g); g.connect(A.destination); o.start(t); o.stop(t+len+.02); }); }
/* the trunk-closing chime (jjcodesnow 2026-12-29, his screen recording of the real one: three soft bell notes, A4 then E5 then C#5 that rings out; he asked for it "a little faster", so the notes start 0.11 s apart instead of 0.15 s; every note rings out together like the recording: instant start, decay time constant 0.2 s in the video, and he asked for 4 s of it "over and over": the three notes repeat every 0.6 s for 3 s, fading at the end). Plain sines, no recording. */
function chime(){ safe('trunk chime',()=>{ const A=window.SOUND&&SOUND.on&&SOUND.state&&SOUND.state.ctx; if(!A) return; if(A.state==='suspended'&&A.resume) A.resume(); if(A.state!=='running'&&A.state!=='suspended') return;
  const T=A.currentTime, M=A.createGain(); M.gain.setValueAtTime(1,T); M.gain.setValueAtTime(1,T+2.6); M.gain.linearRampToValueAtTime(0,T+3); M.connect(A.destination);   /* the whole thing lasts 3 s and fades out at the end */
  for(let r=0;r<5;r++) for(const [f,at,v] of [[440,0,.075],[659.3,.13,.05],[549.5,.26,.05]]){ const o=A.createOscillator(), g=A.createGain(), t=T+r*.6+at; o.type='sine'; o.frequency.value=f;
    g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(v,t+.003); g.gain.setTargetAtTime(0,t+.003,.2); o.connect(g); g.connect(M); o.start(t); o.stop(t+1.2); } }); }
function flip(k,by){ if(!NAMES[k]) return false; if(was!==CARKEY) change(); if(k!=='trunk'&&!sides()) return false;
  if(ford(CARKEY)){ const md=typeof MODELS!=='undefined'&&MODELS[CARKEY]; if(!md){ toast('Still loading the car',1400); return false; } if(!md.fpOpen){ let ok=false; safe('ford parts',()=>{ ok=FORDPARTS.open(CARKEY,md); }); if(!ok) return false; rig=null; } }
  if(locked&&!want[k]) unlock();   /* you carry the key: a pull at a locked door or the trunk unlocks the car first */
  want[k]=!want[k];
  if(k==='trunk'){ push[by||(want[k]?'out':'close')]=1; if(!want[k]) chime();   /* opening is silent (jjcodesnow 2026-12-29) */ } else click(want[k]?420:170,0,.08);
  toast(title(k)+(want[k]?' opening':' closing'),1400); label(); dirty=true; return want[k]; }
/* the lock button (owner 2026-12-28: "the lock button lock the car"): everything shuts, the car stays locked until you open something or get in; two flashes and beeps, one for unlocking */
function lock(){ push.lock=1; closeAll(); locked=true; flash=1; click(1320,0,.07); click(1320,.14,.07); click(150,.05,.10); toast('Car locked',1500); shown=''; label(); dirty=true; }
function unlock(quiet){ if(!locked) return; locked=false; flash=.5; click(990,0,.09); click(190,.04,.08); if(!quiet) toast('Car unlocked',1200); shown=''; label(); dirty=true; }
function closeAll(){ if(want.trunk) chime(); for(const k in NAMES) want[k]=false; label(); dirty=true; }
function press(){ const k=target(); if(!k){ if(here()) toast('Stop the car, or walk up to the trunk or a door',2200); return false; } flip(k); return true; }

/* ---------- the button in the bar ---------- */
function label(){ const b=el(); if(!b) return; const k=target(), s=k?k+(want[k]?1:0)+(locked?'L':''):''; if(s===shown) return; shown=s;
  { const l=document.getElementById('lockBtn'); if(l){ l.style.display=k&&mode==='walk'?'':'none'; l.textContent=locked?'🔒':'🔓'; l.classList.toggle('on',locked); l.title=locked?'Unlock the car':'Lock the car'; l.setAttribute('aria-label',l.title); } }
  b.style.display=k?'':'none'; if(!k) return; b.classList.toggle('on',!!want[k]); b.textContent=k==='trunk'?'🧳':'🚪';
  b.title=(want[k]?'Close the ':'Open the ')+title(k).toLowerCase()+' (J)'; b.setAttribute('aria-label',b.title); }

/* ---------- the pieces on their hinges ---------- */
function getRig(){ const md=typeof MODELS!=='undefined'&&MODELS[CARKEY]; if(!md) return null; if(rig&&rig.md===md) return rig;
  const N=n=>md.g.getObjectByName(n); rig={md,gate:N('Gate'),out:N('Btn_out'),close:N('Btn_close'),lock:N('Btn_lock')}; for(const k of ['fl','fr','rl','rr']) rig[k]=N('Door_'+k); return rig; }
function pose(R,k,t){ const e=t*t*(3-2*t); if(k==='trunk'){ if(R.gate) R.gate.rotation.x=up(was)*e; } else if(R[k]) R[k].rotation.y=(k[1]==='l'?-1:1)*(k[0]==='r'?1.3:1.13)*e; }
/* another car picked: the one you leave is shut, the new one starts shut */
function change(){ if(rig&&was) for(const k in NAMES) pose(rig,k,0); for(const k in NAMES){ want[k]=false; at[k]=0; } locked=false; rig=null; was=CARKEY; shown=''; }
function frame(dt){ if(was!==CARKEY) change(); if(!here()) return false; const R=getRig(); if(!R) return false; let moved=false;
  if(locked&&mode==='car'&&!(window.RIDE&&RIDE.on)) unlock(true);   /* you got in */
  if(mode==='car'&&Math.abs(S.v||0)>1.5) for(const k in NAMES) want[k]=false;
  for(const k in NAMES){ const w=want[k]?1:0, a=at[k]||0; if(a===w) continue;
    at[k]=a+Math.sign(w-a)*Math.min(dt/(k==='trunk'?TRUNK_TIME:DOOR_TIME),Math.abs(w-a)); pose(R,k,at[k]); moved=true; }
  for(const b in push) if(push[b]>0){ push[b]=Math.max(0,push[b]-dt*3); if(R[b]) R[b].position.z=(b==='out'?1:-1)*.006*Math.sin(push[b]*Math.PI); moved=true; }
  /* locked: the lamps flash twice (game.js placeModel reads `wink`) */
  if(flash>0){ flash=Math.max(0,flash-dt); THREEROW.wink=flash>.75||flash>.25&&flash<=.5; moved=true; } else if(THREEROW.wink) THREEROW.wink=false;
  if(moved) dirty=true; return moved; }

/* ---------- a tap on the car's own buttons ---------- */
/* a button's middle, measured from its own shape once */
const mid=o=>o.userData.mid||(o.updateWorldMatrix(true,true),o.userData.mid=o.worldToLocal(new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3())));
function onScreen(b){ const R=getRig(); if(!R||!R[b]) return null; const v=mid(R[b]).clone(); R[b].updateWorldMatrix(true,false); R[b].localToWorld(v); v.project(camera);
  if(Math.abs(v.z)>1) return null; const x=(v.x+1)/2*innerWidth, y=(1-v.y)/2*innerHeight, e=mid(R[b]).clone(); e.x+=.03; R[b].localToWorld(e); e.project(camera);   /* 3 cm to the side: how big the key is on the screen from here */
  return [x,y,Math.hypot((e.x+1)/2*innerWidth-x,(1-e.y)/2*innerHeight-y)]; }
let lastTap=0, down=null;   /* a finger's tap can arrive as a pointer-up only (the thumb stick holds the pointer), so both are taken, once */
/* where the outside handle of each door is, in the car file's metres (x to the left, y up, z forward): at the door's back edge, just under the window */
const HANDLE={fl:[.99,1.17,.12],fr:[-.99,1.17,.12],rl:[.99,1.17,-1.02],rr:[-.99,1.17,-1.02]};
/* and the middle of each door's panel, so a tap anywhere on the door works, not only on the handle (jjcodesnow 2026-12-29: "when I tap the door make it open") */
const PANEL={fl:[.99,.85,.45],fr:[-.99,.85,.45],rl:[.99,.85,-.60],rr:[-.99,.85,-.60]};
function handleOn(k,body){ const R=getRig(); if(!R||!R[k]||!HANDLE[k]) return null; const g=R.md.g, h=(body?PANEL:HANDLE)[k], v=new THREE.Vector3(h[0],h[1],h[2]); g.updateWorldMatrix(true,false); g.localToWorld(v); v.project(camera);
  if(Math.abs(v.z)>1) return null; const x=(v.x+1)/2*innerWidth, y=(1-v.y)/2*innerHeight, e=new THREE.Vector3(h[0],h[1],h[2]+(body?.35:.08)); g.localToWorld(e); e.project(camera);
  return [x,y,Math.hypot((e.x+1)/2*innerWidth-x,(1-e.y)/2*innerHeight-y)]; }   /* 8 cm along the door: how big a handle is on the screen from here */
function tap(e){ if(!e.target||!(e.target.tagName==='CANVAS'||e.target.id==='map'||e.target.closest&&e.target.closest('#map'))||!target()) return; if(mode==='car'&&window.COCKPIT&&COCKPIT.on) return; if(e.timeStamp-lastTap<400) return;
  const open=(at.trunk||0)>.05||!!want.trunk; let best=null, d=1, door=null;
  if(target()==='trunk') for(const b of open?['close','lock']:['out']){ const p=onScreen(b); if(!p) continue; const q=Math.hypot(p[0]-e.clientX,p[1]-e.clientY)/Math.max(44,p[2]*1.5); if(q<d){ d=q; best=b; } }
  if(sides()) for(const k of ['fl','fr','rl','rr']){ const p=handleOn(k); if(!p) continue; const q=Math.hypot(p[0]-e.clientX,p[1]-e.clientY)/Math.max(40,p[2]*1.2); if(q<d){ d=q; best=null; door=k; } }   /* tap a door handle: that door opens (or shuts) */
  if(sides()&&!door) for(const k of ['fl','fr','rl','rr']){ const p=handleOn(k,true); if(!p) continue; const q=Math.hypot(p[0]-e.clientX,p[1]-e.clientY)/Math.max(50,p[2]*1.4); if(q<d){ d=q; best=null; door=k; } }   /* the door's panel */
  if(door){ lastTap=e.timeStamp; if(locked&&!want[door]) unlock(); flip(door,'out'); return; }
  if(!best) return; lastTap=e.timeStamp; if(best==='lock') lock(); else flip('trunk',best); }
onReady(()=>{ const b=el(); if(b) b.onclick=()=>{ press(); b.blur(); }; const l=document.getElementById('lockBtn'); if(l) l.onclick=()=>{ locked?unlock():lock(); l.blur(); }; FRAME_HOOKS.push(frame); addEventListener('click',e=>safe('suv tap',()=>tap(e)),true); addEventListener('pointerdown',e=>{ down={id:e.pointerId,x:e.clientX,y:e.clientY,t:e.timeStamp}; },true); addEventListener('pointerup',e=>safe('suv tap',()=>{ if(e.pointerType==='touch'&&down&&down.id===e.pointerId&&e.timeStamp-down.t<500&&Math.hypot(e.clientX-down.x,e.clientY-down.y)<12) tap(e); }),true); });
onTick(250,label);
window.THREEROW={wink:false,lock,unlock,locked:()=>locked,toggleLock:()=>{ if(!here()||!target()){ if(here()) toast('Walk up to the car to lock it',1800); return; } locked?unlock():lock(); },here,target,press,flip,is:k=>!!want[k],closeAll,frame,at,screen:onScreen};
})();
