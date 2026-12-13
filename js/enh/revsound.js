/* Your own reversing sound for the Tesla Model Y (owner 2026-12-12: "make it sound like the exact same thing as the video").
   Like ⚙️ Start-up sound: choose an audio (or video) file and it is kept only in this browser (localStorage ydRevSnd), never
   uploaded or put in the game's files. While the Model Y is in reverse with the engine on, the file plays on a loop, and the
   built-in synthesized reversing hum (js/enh/engine-worklet.js) stays quiet. A few seconds that loop cleanly work best
   (under 2.5 MB). With no file chosen, a bundled loop plays instead (audio/model-y-reverse.wav: cut from jjcodesnow's own video, PR #128,
   approved by the owner 2026-12-12; ends cross-faded so it loops without a click), fetched only once the Model Y is driven.
   Both follow ⚙️ Engine volume, and sit just above the car's quiet motor sounds. window.REVSND = { has(), active() } */
(()=>{ try{
const KEY='ydRevSnd', say=m=>{ if(typeof toast==='function') toast(m,3000); };
const stored=()=>{ try{ return localStorage.getItem(KEY); }catch(e){ return null; } };
const isY=()=>typeof CARKEY==='string'&&CARKEY==='modely'&&mode==='car';
let buf=null, bufFor='', src=null, gn=null, defBuf=null, defTried=false;
const REVSND=window.REVSND={ has:()=>!!stored()||!!defBuf, active:()=>!!src };
const inReverse=()=>{ const sel=window.S&&S.sel; return sel==='R'||(!sel&&(S.v||0)<-.2); };
function stat(){ const el=document.getElementById('revSndStat'); if(el) el.textContent=stored()?'Your file, for the Model Y':defBuf?'Built-in reversing sound (from the video)':'Built-in reversing sound'; }
function loadDef(A){ if(defTried||!isY()) return; defTried=true; fetch('audio/model-y-reverse.wav?v=2').then(r=>r.arrayBuffer()).then(a=>A.ctx.decodeAudioData(a)).then(b=>{ defBuf=b; stat(); }).catch(e=>console.warn('reverse sound default',e)); }
function decode(A){ const d=stored(); if(!d){ buf=defBuf; bufFor=''; return; } const id=d.length+d.slice(-24); if(bufFor===id) return; bufFor=id; buf=null;
  const bin=atob(d.split(',')[1]), u=new Uint8Array(bin.length); for(let i=0;i<bin.length;i++) u[i]=bin.charCodeAt(i);
  A.ctx.decodeAudioData(u.buffer).then(b=>{ buf=b; }).catch(e=>{ bufFor=''; say('That sound file can\'t be played here'); console.warn('reverse sound',e); }); }
function stop(A){ if(!src) return; try{ gn.gain.setTargetAtTime(0,A.ctx.currentTime,.08); const s=src; setTimeout(()=>{ try{ s.stop(); }catch(e){} },400); }catch(e){} src=null; gn=null; }
FRAME_HOOKS.push(function revSound(){
  const A=window.SOUND&&SOUND.state; if(!A||!A.ctx){ return false; }
  loadDef(A); decode(A); if(!buf){ if(src) stop(A); return false; }
  const go=!!buf&&SOUND.on&&A.ctx.state==='running'&&!document.hidden&&isY()&&!(window.IGN&&IGN.state==='off')&&inReverse();
  const vol=window.SOUND&&isFinite(SOUND.vol)?SOUND.vol:6, mul=1.4*Math.pow(vol/10,1.5);   /* as sound.js volMul: 6 -> .65 */
  const ck=window.COCKPIT&&COCKPIT.on, lvl=stored()?(ck?.6:.4)*mul/.65:(ck?.3:.2)*mul;   /* your file: as before at volume 6; the bundled loop (-12 dBFS): about -30 dB at 6, a little above the motor's hum */
  if(go&&!src){ try{ src=A.ctx.createBufferSource(); src.buffer=buf; src.loop=true; gn=A.ctx.createGain(); gn.gain.value=0; src.connect(gn); gn.connect(A.ctx.destination); src.start();
      gn.gain.setTargetAtTime(lvl,A.ctx.currentTime,.1); }catch(e){ src=null; console.warn('reverse sound',e); } }
  else if(go&&src) gn.gain.setTargetAtTime(lvl,A.ctx.currentTime,.1);
  else if(!go&&src) stop(A);
  return false; });
{ const fb=document.getElementById('revSndBtn'), fi=document.getElementById('revSndFile'), rb=document.getElementById('revSndReset');
  if(fb&&fi){ fb.addEventListener('click',e=>{ e.stopPropagation(); fi.click(); });
    fi.addEventListener('change',()=>{ const f=fi.files&&fi.files[0]; fi.value=''; if(!f) return;
      if(f.size>2.5e6){ say('That file is too big — trim it to a few seconds (under 2.5 MB)'); return; }
      const r=new FileReader(); r.onload=()=>{ try{ localStorage.setItem(KEY,r.result); bufFor=''; stat(); say('🔙 Reversing sound set for the Model Y — shift into reverse to hear it'); }
        catch(e){ say('Not enough room to save that file — try a shorter one'); } }; r.readAsDataURL(f); }); }
  if(rb) rb.addEventListener('click',e=>{ e.stopPropagation(); try{ localStorage.removeItem(KEY); }catch(_){} bufFor=''; buf=null; stat(); say('Reversing sound back to the built-in one'); }); }
stat();
}catch(e){ console.warn('reverse sound file',e); } })();
