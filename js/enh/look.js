/* Look around: drag one finger on the map to turn the camera round your car, person or glider.
   Left/right orbits round you (the view keeps following as you turn, just offset); up/down tilts between almost
   straight down and a low view toward the horizon. Two fingers still pinch-zoom (js/enh/settings.js). While the view
   is panned, the compass gets a blue ring and a ↺ badge: tap it (or double-tap the map) to look straight ahead again.
   Works in every mode (car, tractor, boat, on foot, hang glider). The offsets live in LOOK (js/game.js), which the
   cameras in game.js / walk.js add to the follow bearing and to each mode's tilt. */
(()=>{
'use strict';
const compass=document.getElementById('compass');
const pts=new Map(); let drag=null, lastTap=0, easing=0;
const panned=()=>Math.abs(LOOK.yaw)>2||Math.abs(LOOK.pitch)>2;
/* how far up you can look: from the driver's seat or in a room all the way; on foot outdoors to the signs, roofs and the sky (owner 2026-12-24) */
const top=()=>{ if(window.COCKPIT&&COCKPIT.on) return 135; if(mode!=='walk'||!window.WALK) return 12; return WALK.inside&&WALK.inside.rec?135:WALK.fpv&&WALK.fpv.on?75:42; };
function show(){ if(compass) compass.classList.toggle('look',panned()); }

mapEl.addEventListener('pointerdown',e=>{
  pts.set(e.pointerId,true);
  drag=pts.size===1?{id:e.pointerId,x:e.clientX,y:e.clientY,on:false}:null;   // a second finger = pinch, not look
});
mapEl.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.id||pts.size!==1) return;
  const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
  if(!drag.on){ if(Math.hypot(dx,dy)<8) return; drag.on=true; easing=0; }   // small wobbles stay taps
  drag.x=e.clientX; drag.y=e.clientY;
  const dYaw=dx*300/Math.max(innerWidth,320);                     // a swipe across the screen turns ~300 degrees
  LOOK.yaw=((LOOK.yaw+dYaw)%360+540)%360-180;
  S.camB=((S.camB+dYaw)%360+360)%360;                             // move right away (the follow lag would feel sluggish)
  const hi=top();
  LOOK.pitch=Math.max(-55,Math.min(hi,LOOK.pitch-dy*.25));         // finger up = look up toward the horizon
  dirty=true; show();
});
function tap(e){ if(window.COCKPIT&&COCKPIT.tapKey&&COCKPIT.tapKey(e)||window.PLAY&&PLAY.tap&&PLAY.tap(e)) lastTap=0;   /* a tap on a cockpit key (the sunroof's) or on the food on your table, not the map */
  else { const t=performance.now(); if(t-lastTap<320){ reset(); lastTap=0; } else lastTap=t; } }   /* double tap */
const lift=e=>{
  if(!pts.delete(e.pointerId)) return;
  if(drag&&drag.id===e.pointerId){
    if(!drag.on) tap(e);
    drag=null; }
};
mapEl.addEventListener('pointerup',lift); mapEl.addEventListener('pointercancel',lift);

// back to straight ahead: ease over ~0.4 s
function reset(){ if(panned()) ease(0,0,400); }
// ease the look to yaw / pitch (degrees) — also used by voice commands ("look left", "look up")
function ease(yT,pT,ms){
  const hi=top(); pT=Math.max(-55,Math.min(hi,pT));
  const y0=LOOK.yaw, p0=LOOK.pitch, t0=performance.now(), my=++easing;
  (function tick(now){
    if(my!==easing) return;                                       // a new drag took over
    const k=Math.min(1,(now-t0)/(ms||600)), e=1-Math.pow(1-k,3);
    const ny=y0+(yT-y0)*e, dYaw=ny-LOOK.yaw; LOOK.yaw=ny; S.camB=((S.camB+dYaw)%360+360)%360;
    LOOK.pitch=p0+(pT-p0)*e; dirty=true;
    if(k<1) requestAnimationFrame(tick); else { LOOK.yaw=yT; LOOK.pitch=pT; show(); }
  })(performance.now());
}
if(compass) compass.addEventListener('click',e=>{ e.stopPropagation(); reset(); });
window.LOOKAROUND={reset,ease,show,tap,state:LOOK};
})();
