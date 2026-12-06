/* Other experiences (owner 2026-12-05/06): walking in through an outdoor water park's entrance gate (js/enh/waterparks.js)
   opens jjcodesnow's Splash Bay water park (its own repo and site: https://github.com/jjcodesnow/splashbay).
   - No button: you go in by walking through an open gate toward the park, on foot (owner 2026-12-06: "just have the
     game enter splash city app when you walk through the entrance gate and remove the button"). Walking up to a gate
     shows a one-time hint. Driving, flying and swimming never open it.
   - The game is shown full screen in a frame on top of this one. While it is open this game stops: no frames drawn
     (game.js loop), no background jobs (boot.js), engine sound and music paused, keys ignored (CTRL.paused).
   - "Leave" (our own button over the frame, so the other game needs no changes) closes it and puts you back just
     outside the gate, facing away from the park. The other game may also ask to leave:
     window.parent.postMessage({type:'explorer3d:leave'},'*') — accepted only from that game's own site.
   - ⚙️ Places → Other experiences: On / Off (localStorage 'ydXp', default on). Off = gates are just gates.
   - The other game runs on its own site, so the browser keeps it walled off from this game's settings and saved spot.
   window.PORTAL = {GAME, open, enter(place, back), leave(), enabled()} */
(()=>{
'use strict';
try{
const GAME={id:'splashbay', game:'Splash Bay', by:'jjcodesnow', url:'https://jjcodesnow.github.io/splashbay/'};
const KEY='ydXp';
const enabled=()=>{ try{ return localStorage.getItem(KEY)!=='off'; }catch(e){ return true; } };
const say=(m,ms)=>{ if(typeof toast==='function') toast(m,ms||2400); };
const $=id=>document.getElementById(id);
const gMode=()=>{ try{ return typeof mode!=='undefined'?mode:'car'; }catch(e){ return 'car'; } };   /* game.js top-level let */

const css=document.createElement('style');
css.textContent=
 '#xpShell{position:fixed;inset:0;z-index:10000;background:#0b1220;display:flex}'+
 '#xpShell iframe{flex:1;width:100%;height:100%;border:0;display:block;background:#0b1220}'+
 '#xpLeave{position:fixed;bottom:calc(env(safe-area-inset-bottom,0px) + 12px);left:50%;transform:translateX(-50%);z-index:10002;'+
   'border:1px solid rgba(255,255,255,.35);border-radius:999px;background:rgba(12,18,32,.78);color:#fff;font:600 14px/1 system-ui,sans-serif;'+
   'padding:9px 14px;box-shadow:0 3px 10px rgba(0,0,0,.35);cursor:pointer}'+
 '#xpLeave:active{transform:translateX(-50%) scale(.96)}'+
 '#xpMsg{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:10001;color:#e2e8f0;font:600 16px/1.4 system-ui,sans-serif;'+
   'text-align:center;max-width:80vw;pointer-events:none}';
document.head.appendChild(css);

/* ---------- watching your steps: a gate passed on the way in opens the game ---------- */
let cur=null, prev=null, hinted=null;
setInterval(()=>{ try{
  if(cur||typeof S==='undefined') return;
  const WP=window.WATERPARKS, now=[S.lat,S.lng,S.hdg];
  if(enabled()&&WP&&gMode()==='walk'&&prev){
    const p=WP.passed(prev[0],prev[1],now[0],now[1]);
    if(p){ /* where Leave puts you: 2 m back out along the way you actually came (owner 2026-12-06: walking in backwards,
              the old "behind where you face" put you back inside), facing out */
      const k=111320*Math.cos(now[0]*Math.PI/180), e=(prev[1]-now[1])*k, n=(prev[0]-now[0])*111320, d=Math.hypot(e,n)||1;
      enter(p.name,[prev[0]+n/d*2/111320,prev[1]+e/d*2/k,Math.atan2(e,n)*180/Math.PI]); prev=null; return; }
    const g=WP.gateAt(S.lat,S.lng,12);
    if(g&&hinted!==g.park.id){ hinted=g.park.id; say('🌊 '+g.name+': walk in through the gate to play '+GAME.game,3400); }
    else if(!g&&hinted&&!WP.gateAt(S.lat,S.lng,60)) hinted=null; }
  prev=now; }catch(e){} },150);

/* ---------- pause / resume this game ---------- */
let musicWas=false;
function pauseGame(){ if(window.CTRL){ CTRL.paused=true; if(CTRL.keys) CTRL.keys.clear(); }
  try{ const c=window.SOUND&&SOUND.state&&SOUND.state.ctx; if(c&&c.state==='running') c.suspend().catch(()=>{}); }catch(e){}
  try{ const a=window.MUSIC; musicWas=!!(a&&a.playing&&a.playing()); }catch(e){ musicWas=false; }
  try{ if(window.MUSIC&&MUSIC.pause) MUSIC.pause(); }catch(e){} }
function resumeGame(){ if(window.CTRL){ CTRL.paused=false; if(CTRL.keys) CTRL.keys.clear(); }
  try{ const c=window.SOUND&&SOUND.state&&SOUND.state.ctx; if(c&&c.state!=='running') c.resume().catch(()=>{}); }catch(e){}
  try{ if(musicWas&&window.MUSIC&&MUSIC.resume) MUSIC.resume(); }catch(e){}
  try{ if(typeof map!=='undefined'&&map.triggerRepaint) map.triggerRepaint(); }catch(e){} }

/* ---------- open / close ---------- */
/* back: [lat, lng, heading] just outside the gate, facing out: where Leave puts you */
function enter(place,back){ if(cur||!enabled()) return;
  if(!navigator.onLine){ say('📶 '+GAME.game+' needs an internet connection',2800); return; }
  const shell=document.createElement('div'); shell.id='xpShell';
  const msg=document.createElement('div'); msg.id='xpMsg'; msg.textContent='Opening '+GAME.game+'…';
  const fr=document.createElement('iframe');
  fr.title=GAME.game; fr.allow='autoplay; fullscreen; gamepad'; fr.referrerPolicy='no-referrer';
  const leaveB=document.createElement('button'); leaveB.id='xpLeave'; leaveB.textContent='⟵ Leave '+(place||GAME.game);
  leaveB.addEventListener('click',e=>{ e.stopPropagation(); leave(); });
  shell.appendChild(fr); document.body.appendChild(shell); document.body.appendChild(msg); document.body.appendChild(leaveB);
  let origin=''; try{ origin=new URL(GAME.url).origin; }catch(e){}
  cur={place,back,shell,fr,msg,leaveB,origin,loaded:false,
    slow:setTimeout(()=>{ if(cur&&!cur.loaded) msg.textContent=GAME.game+' is taking a while to open. Check the connection, or tap Leave.'; },20000)};
  fr.addEventListener('load',()=>{ if(!cur) return; cur.loaded=true; msg.remove(); try{ fr.focus(); }catch(e){} });
  fr.src=GAME.url;
  pauseGame(); }
function leave(){ if(!cur) return; const c=cur; cur=null; clearTimeout(c.slow);
  try{ c.fr.src='about:blank'; }catch(e){}           /* free the other game's 3D view and sound right away */
  c.shell.remove(); c.msg.remove(); c.leaveB.remove();
  if(c.back&&typeof S!=='undefined'){ S.lat=c.back[0]; S.lng=c.back[1]; S.hdg=(c.back[2]+360)%360; S.v=0; if(window.WALK&&WALK.stop) WALK.stop(); }   /* outside the gate, facing out */
  prev=null; resumeGame(); say('Back from '+(c.place||GAME.game),1800); }

addEventListener('message',e=>{ if(!cur||e.source!==cur.fr.contentWindow||e.origin!==cur.origin) return;
  const d=e.data; if(d&&typeof d==='object'&&d.type==='explorer3d:leave') leave(); });

/* ---------- ⚙️ Places → Other experiences: On / Off ---------- */
const pick=$('xpPick');
function showPick(){ const v=enabled()?'on':'off'; if(pick) for(const b of pick.querySelectorAll('button')) b.classList.toggle('on',b.dataset.xp===v); }
if(pick) pick.addEventListener('click',e=>{ e.stopPropagation(); const b=e.target.closest('button[data-xp]'); if(!b) return;
  try{ localStorage.setItem(KEY,b.dataset.xp); }catch(_){}
  showPick();
  say(b.dataset.xp==='on'?'Other experiences on: walk in through a water park gate to play Splash Bay':'Other experiences off: nothing else will load',2600); });
showPick();

window.PORTAL={GAME,get open(){ return !!cur; },enter,leave,enabled};
}catch(e){ console.warn('portals',e); }
})();
