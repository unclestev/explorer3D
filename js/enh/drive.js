/* Drive mode for the Tesla Model Y (owner 2026-12-12: "a chill mode and a sport mode ... for the comfort, a slower start").
   Chill: the pedal builds over about half a second and feels softer, and the launch is held to about half the car's pull
   (game.js longitudinal block, `chill`). Sport: the car exactly as it was (default, so nothing changes until you pick Chill).
   Only the Model Y has the modes. Switch with the 9 key, ⚙️ Driving → Drive mode, or the Chill / Sport button in the phone's
   Model Y app (CTRL action 'drive'). Saved as ydDrive. window.DRIVE = { mode, set(m), toggle(), onModely() } */
(()=>{ try{
const DRIVE=window.DRIVE={ mode:'sport' };
try{ DRIVE.mode=localStorage.getItem('ydDrive')==='chill'?'chill':'sport'; }catch(e){}
const isY=()=>typeof CARKEY==='string'&&CARKEY==='modely';
DRIVE.onModely=isY;
const say=m=>{ if(typeof toast==='function') toast(m,1800); };
function sync(){ const pk=document.getElementById('drivePick'); if(pk) for(const b of pk.querySelectorAll('button')) b.classList.toggle('on',b.dataset.drive===DRIVE.mode);
  const st=document.getElementById('driveStat'); if(st) st.textContent=isY()?(DRIVE.mode==='chill'?'Chill: soft pedal and a slower start':'Sport: full pull off the line'):'Only the Tesla Model Y has drive modes'; }
DRIVE.set=function(m,quiet){ DRIVE.mode=m==='chill'?'chill':'sport'; try{ localStorage.setItem('ydDrive',DRIVE.mode); }catch(e){}
  if(!quiet) say(isY()?(DRIVE.mode==='chill'?'🌿 Chill: soft pedal, slower start':'🏁 Sport: full acceleration'):'Drive modes are for the Tesla Model Y (saved for when you drive it)'); sync(); };
DRIVE.toggle=()=>DRIVE.set(DRIVE.mode==='chill'?'sport':'chill');
const pk=document.getElementById('drivePick');
if(pk) pk.addEventListener('click',e=>{ e.stopPropagation(); const b=e.target.closest('button[data-drive]'); if(b) DRIVE.set(b.dataset.drive); });
sync(); setInterval(sync,3000);
}catch(e){ console.warn('drive modes',e); } })();
