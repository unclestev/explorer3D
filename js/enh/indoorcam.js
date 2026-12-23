/* First person while walls would block the chase camera (owner 2026-12-06: "when in buildings, sometimes the chase camera
   makes it so that you can't see anything ... can we add 1st person view temporarily until the chase view is clean").
   - In a vehicle (car, tractor, plow, sled) inside a building or a garage: the seat (cockpit) view, via COCKPIT.indoor;
     back to chase once the vehicle is out. Your own Chase / Cockpit choice (C, ⚙️) is untouched and not saved.
   - On foot outside, with a building right behind you (where the chase camera sits, e.g. just out of a door, or along a
     wall): through your own eyes, via INDOORCAM.walkFP (walk.js); inside a building it was first person already.
   - Switches back only after ~1.2 s clear, so it doesn't flicker at a corner.
   - On foot, a building 5-14 m behind you: `room` is how far back the way is clear, and the chase camera stays that side of it.
   Checked every 0.2 s from the map's own building shapes (no screen read-back with terrain on).
   window.INDOORCAM = {walkFP, carIn, room, test(lat,lng)} */
(()=>{
'use strict';
const ST={room:1e9,walkFP:false,carIn:false,wT:0,cT:0,told:false};
function inB(lat,lng,geo){               /* geo: from the building shapes, never from the screen (points behind the camera aren't on it) */ try{
  if(!styleReady||!blockIds.length) return false;
  if(geo||QGEO()) return geoBlocks(lng,lat).some(f=>contains(f.geometry,lng,lat));
  const p=map.project([lng,lat]); return hit(p.x,p.y,6,blockIds).some(f=>contains(f.geometry,lng,lat)); }catch(e){ return false; } }
function behind(m,b){ const h=((b==null?S.hdg:b)+180)*Math.PI/180, k=111320*Math.cos(S.lat*Math.PI/180);
  return inB(S.lat+Math.cos(h)*m/111320,S.lng+Math.sin(h)*m/k,true); }
setInterval(()=>{ try{
  if(typeof S==='undefined'||typeof mode==='undefined'||(window.PORTAL&&PORTAL.open)) return;
  const now=performance.now(), rec=window.WALK&&WALK.inside&&WALK.inside.rec;
  if(mode==='walk'){
    let room=1e9; if(!rec) for(let d=5.5;d<=14;d+=1) if(behind(d,S.camB)){ room=d-1; break; } if(room!==ST.room){ ST.room=room; dirty=true; }
    const blocked=!rec&&!inB(S.lat,S.lng)&&(behind(2.5)||behind(5));
    if(blocked){ ST.walkFP=true; ST.wT=now; } else if(ST.walkFP&&now-ST.wT>1200) ST.walkFP=false;
    ST.carIn=false; }
  else if(mode==='car'||mode==='tractor'){
    const inside=!!rec||inB(S.lat,S.lng);
    if(inside){ if(!ST.carIn&&!ST.told&&window.COCKPIT&&!COCKPIT.want){ ST.told=true; if(typeof toast==='function') toast('🎥 Inside: the seat view until you are out',2400); }
      ST.carIn=true; ST.cT=now; }
    else if(ST.carIn&&now-ST.cT>1200) ST.carIn=false;
    ST.walkFP=false; }
  else { ST.walkFP=false; ST.carIn=false; }
  if(window.COCKPIT) COCKPIT.indoor=ST.carIn;
}catch(e){} },200);
window.INDOORCAM={get walkFP(){ return ST.walkFP; },get carIn(){ return ST.carIn; },get room(){ return ST.room; },test:inB};
})();
