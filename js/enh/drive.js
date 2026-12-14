/* Drive mode for the Tesla Model Y (owner 2026-12-12: "a chill mode and a sport mode ... for the comfort, a slower start").
   Chill: the pedal builds over about half a second and feels softer, and the launch is held to about half the car's pull
   (game.js longitudinal block, `chill`). Sport: the car exactly as it was (default, so nothing changes until you pick Chill).
   Only the Model Y has the modes. Switch with the 9 key, ⚙️ Driving → Drive mode, or the Chill / Sport button in the phone's
   Model Y app (CTRL action 'drive'). Saved as ydDrive.
   Also the Tesla's regen settings (owner 2026-12-13: "regenerative braking like a tesla has with the options to control it"),
   used by game.js's longitudinal block: Stopping mode Creep / Roll / Hold (saved ydStopMode, default Hold as Tesla ships it)
   and Regenerative braking Standard / Low (ydRegen, default Standard), both in ⚙️ Driving.
   window.DRIVE = { mode, stop, regen, set(m), setStop(m), setRegen(m), toggle(), onModely() } */
(()=>{ try{
const DRIVE=window.DRIVE={ mode:'sport', stop:'hold', regen:'standard' };
try{ DRIVE.mode=localStorage.getItem('ydDrive')==='chill'?'chill':'sport';
  const st=localStorage.getItem('ydStopMode'); if(st==='creep'||st==='roll'||st==='hold') DRIVE.stop=st;
  DRIVE.regen=localStorage.getItem('ydRegen')==='low'?'low':'standard'; }catch(e){}
const isY=()=>typeof CARKEY==='string'&&CARKEY==='modely';
DRIVE.onModely=isY;
const say=m=>{ if(typeof toast==='function') toast(m,1800); };
function sync(){ const pk=document.getElementById('drivePick'); if(pk) for(const b of pk.querySelectorAll('button')) b.classList.toggle('on',b.dataset.drive===DRIVE.mode);
  const st=document.getElementById('driveStat'); if(st) st.textContent=isY()?(DRIVE.mode==='chill'?'Chill: soft pedal and a slower start':'Sport: full pull off the line'):'Only the Tesla Model Y has drive modes';
  const sp=document.getElementById('stopPick'); if(sp) for(const b of sp.querySelectorAll('button')) b.classList.toggle('on',b.dataset.stop===DRIVE.stop);
  const ss=document.getElementById('stopStat'); if(ss) ss.textContent=STOPTXT[DRIVE.stop]+(isY()?'':' (Tesla Model Y)');
  const rp=document.getElementById('regenPick'); if(rp) for(const b of rp.querySelectorAll('button')) b.classList.toggle('on',b.dataset.regen===DRIVE.regen);
  const rs=document.getElementById('regenStat'); if(rs) rs.textContent=(DRIVE.regen==='low'?'Low: gentler slowing when you lift off':'Standard: strong slowing when you lift off, brake lights on when it slows hard')+(isY()?'':' (Tesla Model Y)'); }
const STOPTXT={creep:'Creep: moves off slowly on its own, like an automatic',roll:'Roll: coasts freely at low speed, like neutral',hold:'Hold: lifting off slows to a stop and holds the car (one-pedal driving)'};
DRIVE.setStop=function(m){ DRIVE.stop=m==='creep'||m==='roll'?m:'hold'; try{ localStorage.setItem('ydStopMode',DRIVE.stop); }catch(e){}
  say(isY()?'🛑 Stopping mode: '+DRIVE.stop[0].toUpperCase()+DRIVE.stop.slice(1):'Stopping mode is for the Tesla Model Y (saved for when you drive it)'); sync(); };
DRIVE.setRegen=function(m){ DRIVE.regen=m==='low'?'low':'standard'; try{ localStorage.setItem('ydRegen',DRIVE.regen); }catch(e){}
  say(isY()?'🔋 Regenerative braking: '+(DRIVE.regen==='low'?'Low':'Standard'):'Regenerative braking is for the Tesla Model Y (saved for when you drive it)'); sync(); };
DRIVE.set=function(m,quiet){ DRIVE.mode=m==='chill'?'chill':'sport'; try{ localStorage.setItem('ydDrive',DRIVE.mode); }catch(e){}
  if(!quiet) say(isY()?(DRIVE.mode==='chill'?'🌿 Chill: soft pedal, slower start':'🏁 Sport: full acceleration'):'Drive modes are for the Tesla Model Y (saved for when you drive it)'); sync(); };
DRIVE.toggle=()=>DRIVE.set(DRIVE.mode==='chill'?'sport':'chill');
const pk=document.getElementById('drivePick');
if(pk) pk.addEventListener('click',e=>{ e.stopPropagation(); const b=e.target.closest('button[data-drive]'); if(b) DRIVE.set(b.dataset.drive); });
{ const sp=document.getElementById('stopPick'); if(sp) sp.addEventListener('click',e=>{ e.stopPropagation(); const b=e.target.closest('button[data-stop]'); if(b) DRIVE.setStop(b.dataset.stop); });
  const rp=document.getElementById('regenPick'); if(rp) rp.addEventListener('click',e=>{ e.stopPropagation(); const b=e.target.closest('button[data-regen]'); if(b) DRIVE.setRegen(b.dataset.regen); }); }
sync(); setInterval(sync,3000);
}catch(e){ console.warn('drive modes',e); } })();
