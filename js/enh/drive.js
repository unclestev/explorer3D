/* Drive mode for the Tesla Model Y (owner 2026-12-12: "a chill mode and a sport mode ... for the comfort, a slower start").
   Chill: the pedal builds over about half a second and feels softer, and the launch is held to about half the car's pull
   (game.js longitudinal block, `chill`). Sport: the car exactly as it was (default, so nothing changes until you pick Chill).
   Only the Model Y has the modes. Switch with the 9 key, ⚙️ Driving → Drive mode, or the Chill / Sport button in the phone's
   Model Y app (CTRL action 'drive'). Saved as ydDrive.
   Also the Tesla's regen settings (owner 2026-12-13: "regenerative braking like a tesla has with the options to control it"),
   used by game.js's longitudinal block: Stopping mode Creep / Roll / Hold (saved ydStopMode, default Hold as Tesla ships it)
   and Regenerative braking Standard / Low (ydRegen, default Standard), both in ⚙️ Driving.
   For every car (owner 2026-12-22, "real FWD, RWD, AWD feel"; js/tires.js): Drive wheels Car's own / Front / Rear / All (ydWheels) and
   Traction control Auto / On / Off (ydTC). Auto: modern cars have it, the Javelin, the 70's muscle car and the time machine don't.
   window.DRIVE = { mode, stop, regen, wheels, tc, set(m), setStop(m), setRegen(m), setWheels(w), setTC(t), toggle(), onModely() } */
(()=>{ try{
const DRIVE=window.DRIVE={ mode:'sport', stop:'hold', regen:'standard', wheels:'', tc:'auto' };
try{ DRIVE.mode=localStorage.getItem('ydDrive')==='chill'?'chill':'sport';
  const st=localStorage.getItem('ydStopMode'); if(st==='creep'||st==='roll'||st==='hold') DRIVE.stop=st;
  DRIVE.regen=localStorage.getItem('ydRegen')==='low'?'low':'standard';
  const w=localStorage.getItem('ydWheels'), t=localStorage.getItem('ydTC'); if(/^(fwd|rwd|awd)$/.test(w||'')) DRIVE.wheels=w; if(t==='on'||t==='off') DRIVE.tc=t; }catch(e){}
const isY=()=>typeof CARKEY==='string'&&isTesla(CARKEY);   /* either Tesla */
DRIVE.onModely=isY;
const say=m=>{ if(typeof toast==='function') toast(m,1800); };
const NAMES={fwd:'front-wheel drive',rwd:'rear-wheel drive',awd:'all-wheel drive'};
const seg=(id,key,v)=>{ const p=document.getElementById(id); if(p) for(const b of p.querySelectorAll('button')) b.classList.toggle('on',(b.dataset[key]||'')===v); };
const FEELS={fwd:'Front: pulls you along, runs wide if you floor it in a turn',rwd:'Rear: floor it and the tail swings out, donuts',awd:'All: the best launch, slides on all four'};
function layout(){ seg('wheelsPick','wheels',DRIVE.wheels||'own'); seg('tcPick','tc',DRIVE.tc); if(typeof CARKEY!=='string'||typeof TIRES==='undefined') return;
  const has=!!(typeof CARSPEC==='object'&&CARSPEC.perf&&!CARSPEC.sled), s=TIRES.setup(CARKEY,DRIVE.wheels,DRIVE.tc), a=document.getElementById('wheelsStat'), b=document.getElementById('tcStat');
  if(a) a.textContent=has?FEELS[s.drv]+(DRIVE.wheels?'':' (as built)'):'For the cars and trucks';
  if(b) b.textContent=!has?'For the cars and trucks':s.tc?'On: the car stops wheelspin for you':'Off: floor it and the tyres spin'+(DRIVE.tc==='auto'?' (this car never had it)':''); }
DRIVE.setWheels=function(w){ DRIVE.wheels=NAMES[w]?w:''; try{ localStorage.setItem('ydWheels',DRIVE.wheels); }catch(e){} say(DRIVE.wheels?'🛞 Every car: '+NAMES[DRIVE.wheels]:'🛞 Each car drives the wheels it was built to'); sync(); };
DRIVE.setTC=function(t){ DRIVE.tc=t==='on'||t==='off'?t:'auto'; try{ localStorage.setItem('ydTC',DRIVE.tc); }catch(e){} say('Traction control: '+(DRIVE.tc==='auto'?'as each car was built':DRIVE.tc)); sync(); };
function sync(){ layout(); const pk=document.getElementById('drivePick'); if(pk) for(const b of pk.querySelectorAll('button')) b.classList.toggle('on',b.dataset.drive===DRIVE.mode);
  const st=document.getElementById('driveStat'); if(st) st.textContent=isY()?(DRIVE.mode==='chill'?'Chill: soft pedal and a slower start':'Sport: full pull off the line'):'Only the Teslas have drive modes';
  const sp=document.getElementById('stopPick'); if(sp) for(const b of sp.querySelectorAll('button')) b.classList.toggle('on',b.dataset.stop===DRIVE.stop);
  const ss=document.getElementById('stopStat'); if(ss) ss.textContent=STOPTXT[DRIVE.stop]+(isY()?'':' (Teslas)');
  const rp=document.getElementById('regenPick'); if(rp) for(const b of rp.querySelectorAll('button')) b.classList.toggle('on',b.dataset.regen===DRIVE.regen);
  const rs=document.getElementById('regenStat'); if(rs) rs.textContent=(DRIVE.regen==='low'?'Low: gentler slowing when you lift off':'Standard: strong slowing when you lift off, brake lights on when it slows hard')+(isY()?'':' (Teslas)'); }
const STOPTXT={creep:'Creep: moves off slowly on its own, like an automatic',roll:'Roll: coasts freely at low speed, like neutral',hold:'Hold: lifting off slows to a stop and holds the car (one-pedal driving)'};
DRIVE.setStop=function(m){ DRIVE.stop=m==='creep'||m==='roll'?m:'hold'; try{ localStorage.setItem('ydStopMode',DRIVE.stop); }catch(e){}
  say(isY()?'🛑 Stopping mode: '+DRIVE.stop[0].toUpperCase()+DRIVE.stop.slice(1):'Stopping mode is for the Teslas (saved for when you drive it)'); sync(); };
DRIVE.setRegen=function(m){ DRIVE.regen=m==='low'?'low':'standard'; try{ localStorage.setItem('ydRegen',DRIVE.regen); }catch(e){}
  say(isY()?'🔋 Regenerative braking: '+(DRIVE.regen==='low'?'Low':'Standard'):'Regenerative braking is for the Teslas (saved for when you drive it)'); sync(); };
DRIVE.set=function(m,quiet){ DRIVE.mode=m==='chill'?'chill':'sport'; try{ localStorage.setItem('ydDrive',DRIVE.mode); }catch(e){}
  if(!quiet) say(isY()?(DRIVE.mode==='chill'?'🌿 Chill: soft pedal, slower start':'🏁 Sport: full acceleration'):'Drive modes are for the Teslas (saved for when you drive it)'); sync(); };
DRIVE.toggle=()=>DRIVE.set(DRIVE.mode==='chill'?'sport':'chill');
const pk=document.getElementById('drivePick');
if(pk) pk.addEventListener('click',e=>{ e.stopPropagation(); const b=e.target.closest('button[data-drive]'); if(b) DRIVE.set(b.dataset.drive); });
{ const sp=document.getElementById('stopPick'); if(sp) sp.addEventListener('click',e=>{ e.stopPropagation(); const b=e.target.closest('button[data-stop]'); if(b) DRIVE.setStop(b.dataset.stop); });
  const rp=document.getElementById('regenPick'); if(rp) rp.addEventListener('click',e=>{ e.stopPropagation(); const b=e.target.closest('button[data-regen]'); if(b) DRIVE.setRegen(b.dataset.regen); });
  const wp=document.getElementById('wheelsPick'); if(wp) wp.addEventListener('click',e=>{ e.stopPropagation(); const b=e.target.closest('button[data-wheels]'); if(b) DRIVE.setWheels(b.dataset.wheels); });
  const tp=document.getElementById('tcPick'); if(tp) tp.addEventListener('click',e=>{ e.stopPropagation(); const b=e.target.closest('button[data-tc]'); if(b) DRIVE.setTC(b.dataset.tc); }); }
sync(); setInterval(sync,3000);
}catch(e){ console.warn('drive modes',e); } })();
