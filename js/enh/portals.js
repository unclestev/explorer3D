/* Other experiences (owner 2026-12-05): a few real places open a separate game when you go in. Raging Waves in
   Yorkville opens jjcodesnow's Splash Bay water park (its own repo, its own site: https://github.com/jjcodesnow/splashbay).
   - Nothing opens by itself: at the place (on foot, or stopped in a vehicle) a 🌊 button appears; it or the Enter key
     (controls.js action 'portal') goes in.
   - The game is shown full screen in a frame on top of this one. While it is open this game stops: no frames drawn
     (game.js loop), no background jobs (boot.js), engine sound and music paused, keys ignored (CTRL.paused).
   - "Leave" (our own button over the frame, so the other game needs no changes) closes it and you are back where you
     were. The other game may also ask to leave: window.parent.postMessage({type:'explorer3d:leave'},'*') — accepted only
     from that game's own site.
   - ⚙️ Places → Other experiences: On / Off (localStorage 'ydXp', default on). Off = no button, nothing loads.
   - The other game runs on its own site, so the browser keeps it walled off from this game's settings and saved spot.
   window.PORTAL = {XP, open, enter(i), leave(), press(), here(), enabled()} */
(()=>{
'use strict';
try{
const XP=[
  {id:'splashbay', place:'Raging Waves', game:'Splash Bay', icon:'🌊', by:'jjcodesnow',
   url:'https://jjcodesnow.github.io/splashbay/', lng:-88.44446, lat:41.6989, r:230, area:{layer:'landuse',cls:'theme_park'}, fallback:true},
  /* any outdoor water park's open gate (js/enh/waterparks.js), on foot: place, lat, lng filled in when you stand there */
  {id:'splashbay', place:'the water park', game:'Splash Bay', icon:'🌊', by:'jjcodesnow',
   url:'https://jjcodesnow.github.io/splashbay/', lng:0, lat:0, r:15, gate:true},
];
const KEY='ydXp';
const enabled=()=>{ try{ return localStorage.getItem(KEY)!=='off'; }catch(e){ return true; } };
const say=(m,ms)=>{ if(typeof toast==='function') toast(m,ms||2400); };
const $=id=>document.getElementById(id);

/* ---------- where you are ---------- */
const gMode=()=>{ try{ return typeof mode!=='undefined'?mode:'car'; }catch(e){ return 'car'; } };   /* game.js top-level let */
function dist(x){ if(typeof S==='undefined') return 1e9;
  const dN=(S.lat-x.lat)*111320, dE=(S.lng-x.lng)*111320*Math.cos(x.lat*Math.PI/180); return Math.hypot(dN,dE); }
/* the place's outline: the map's own area round the anchor point (Raging Waves is a landuse 'theme_park' area in the
   OpenFreeMap tiles); read again every few seconds while near; the circle r is only used until tiles give the outline */
const SRC=()=>{ try{ const st=map.getStyle().sources; for(const k in st) if(st[k].type==='vector') return k; }catch(e){} return null; };
function inRing(r,x,y){ let c=false; for(let i=0,j=r.length-1;i<r.length;j=i++){ const a=r[i],b=r[j];
  if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]) c=!c; } return c; }
function outline(x){ const now=performance.now(); if(x._t&&now-x._t<3000) return x._poly; x._t=now;
  try{ const src=SRC(); if(!src||!x.area) return x._poly;
    for(const f of map.querySourceFeatures(src,{sourceLayer:x.area.layer})){ if(f.properties.class!==x.area.cls) continue;
      const g=f.geometry, polys=g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[];
      for(const pg of polys) if(inRing(pg[0],x.lng,x.lat)){ x._poly=pg[0]; return x._poly; } } }catch(e){}
  return x._poly; }
function inside(x){ const d=dist(x); if(d>1500) return false; const pg=outline(x);
  return pg?inRing(pg,S.lng,S.lat):d<x.r; }
/* standing at the place: on foot, or stopped in a car / tractor / sled (not flying, not in the boat) */
function here(){ if(!enabled()||typeof S==='undefined') return -1; const m=gMode();
  if(m==='glider'||m==='boat') return -1;
  if(m!=='walk'&&Math.abs(S.v||0)>1.2) return -1;
  const WP=window.WATERPARKS;
  for(let i=0;i<XP.length;i++){ const x=XP[i];
    if(x.gate){ if(m!=='walk'||!WP) continue; const g=WP.gateAt(S.lat,S.lng,8); if(g){ x.place=g.name; x.lat=S.lat; x.lng=S.lng; return i; } continue; }
    /* the Raging Waves fallback: only until the water-park data (with its real fence and gates) has loaded there */
    if(x.fallback&&WP&&WP.covers(x.lat,x.lng)) continue;
    if(inside(x)) return i; }
  return -1; }

/* ---------- the button (with the 🚶 / 🪂 buttons) ---------- */
const css=document.createElement('style');
css.textContent=
 '#xpBtn.on{background:#0369a1;box-shadow:0 0 0 2px #7dd3fc inset}'+
 '#xpShell{position:fixed;inset:0;z-index:10000;background:#0b1220;display:flex}'+
 '#xpShell iframe{flex:1;width:100%;height:100%;border:0;display:block;background:#0b1220}'+
 '#xpLeave{position:fixed;bottom:calc(env(safe-area-inset-bottom,0px) + 12px);left:50%;transform:translateX(-50%);z-index:10002;'+
   'border:1px solid rgba(255,255,255,.35);border-radius:999px;background:rgba(12,18,32,.78);color:#fff;font:600 14px/1 system-ui,sans-serif;'+
   'padding:9px 14px;box-shadow:0 3px 10px rgba(0,0,0,.35);cursor:pointer}'+
 '#xpLeave:active{transform:translateX(-50%) scale(.96)}'+
 '#xpMsg{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:10001;color:#e2e8f0;font:600 16px/1.4 system-ui,sans-serif;'+
   'text-align:center;max-width:80vw;pointer-events:none}';
document.head.appendChild(css);
const btn=document.createElement('button');
btn.id='xpBtn'; btn.style.display='none';
{ const z=$('zoom'), before=$('prog'); if(z) z.insertBefore(btn,before&&before.parentNode===z?before:null); }
btn.addEventListener('click',e=>{ e.stopPropagation(); press(); });

let at=-1, told=-1, cur=null;
let atName='';
function showBtn(i){ const nm=i>=0?XP[i].place:''; if(i===at&&nm===atName) return; at=i; atName=nm;
  if(i<0){ btn.style.display='none'; btn.classList.remove('on'); return; }
  const x=XP[i]; btn.textContent=x.icon; btn.title='Go into '+x.place+': '+x.game+' (Enter)';
  btn.style.display=''; btn.classList.add('on');
  if(told!==i){ told=i; say(x.icon+' '+x.place+': tap '+x.icon+' or press Enter to go in',3400); } }
setInterval(()=>{ try{ if(cur) return; showBtn(here()); if(at<0&&told>=0&&!inside(XP[told])&&dist(XP[told])>XP[told].r*1.5) told=-1; }catch(e){} },400);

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
function enter(i){ if(cur||!enabled()) return; const x=XP[i]; if(!x) return;
  if(!navigator.onLine){ say('📶 '+x.place+' needs an internet connection',2800); return; }
  showBtn(-1);
  const shell=document.createElement('div'); shell.id='xpShell';
  const msg=document.createElement('div'); msg.id='xpMsg'; msg.textContent='Opening '+x.game+'…';
  const fr=document.createElement('iframe');
  fr.title=x.game; fr.allow='autoplay; fullscreen; gamepad'; fr.referrerPolicy='no-referrer';
  const leaveB=document.createElement('button'); leaveB.id='xpLeave'; leaveB.textContent='⟵ Leave '+x.place;
  leaveB.addEventListener('click',e=>{ e.stopPropagation(); leave(); });
  shell.appendChild(fr); document.body.appendChild(shell); document.body.appendChild(msg); document.body.appendChild(leaveB);
  let origin=''; try{ origin=new URL(x.url).origin; }catch(e){}
  cur={x,shell,fr,msg,leaveB,origin,loaded:false,
    slow:setTimeout(()=>{ if(cur&&!cur.loaded) msg.textContent=x.place+' is taking a while to open. Check the connection, or tap Leave.'; },20000)};
  fr.addEventListener('load',()=>{ if(!cur) return; cur.loaded=true; msg.remove(); try{ fr.focus(); }catch(e){} });
  fr.src=x.url;
  pauseGame(); }
function leave(){ if(!cur) return; const c=cur; cur=null; clearTimeout(c.slow);
  try{ c.fr.src='about:blank'; }catch(e){}           /* free the other game's 3D view and sound right away */
  c.shell.remove(); c.msg.remove(); c.leaveB.remove();
  resumeGame(); at=-2; showBtn(here()); say('Back from '+c.x.place,1800); }
function press(){ if(cur){ leave(); return; } const i=here();
  if(i<0){ if(!enabled()) say('Other experiences are off (⚙️ Places)',2400); return; } enter(i); }

addEventListener('message',e=>{ if(!cur||e.source!==cur.fr.contentWindow||e.origin!==cur.origin) return;
  const d=e.data; if(d&&typeof d==='object'&&d.type==='explorer3d:leave') leave(); });

/* ---------- ⚙️ Places → Other experiences: On / Off ---------- */
const pick=$('xpPick');
function showPick(){ const v=enabled()?'on':'off'; if(pick) for(const b of pick.querySelectorAll('button')) b.classList.toggle('on',b.dataset.xp===v); }
if(pick) pick.addEventListener('click',e=>{ e.stopPropagation(); const b=e.target.closest('button[data-xp]'); if(!b) return;
  try{ localStorage.setItem(KEY,b.dataset.xp); }catch(_){}
  showPick(); if(b.dataset.xp==='off'){ showBtn(-1); }
  say(b.dataset.xp==='on'?'Other experiences on: places like Raging Waves can be entered':'Other experiences off: nothing else will load',2600); });
showPick();

window.PORTAL={XP,get open(){ return !!cur; },enter,leave,press,here,enabled};
}catch(e){ console.warn('portals',e); }
})();
