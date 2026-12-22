/* Graphics > Custom: the controls under ⚙️ A/V > Graphics when Custom is picked. "Overall detail" sets the level everything else follows
   (Battery / Balanced / Quality); each row below is on its own. The values live in game.js (GFX, saved as ydGfx; gfx(key) is what the
   modules ask). Picking Custom the first time starts from the level in use, so nothing changes until you change it. 3D terrain keeps its
   own picker. */
(()=>{
'use strict';
const box=document.getElementById('gfxCustom'); if(!box) return;
const ROWS=[
 ['base','Overall detail','Windows, textures, lights and everything not listed here',[[0,'Battery'],[1,'Balanced'],[2,'Quality']]],
 ['fps','Frame limit','Lower saves battery and heat',[[30,'30'],[60,'60'],[0,'No limit']]],
 ['res','Sharpness','How much of the screen\'s own resolution is drawn · lower is faster and a little softer',[[.6,'60%'],[.8,'80%'],[1,'Full']]],
 ['bld','Building distance','How far away buildings are drawn',[[0,'Near'],[1,'Medium'],[2,'Far']]],
 ['traf','Traffic','How many other cars are around you',[[0,'Light'],[1,'Normal'],[2,'Busy']]],
 ['tree','Trees','How many, and how far out they are detailed',[[0,'Few'],[1,'Medium'],[2,'Many']]],
 ['ppl','Detailed people','How many people near you are drawn in full detail',[[0,'Few'],[1,'Normal'],[2,'Many']]],
 ['mir','Mirrors','How often the cockpit mirrors are redrawn',[[0,'Slow'],[1,'Medium'],[2,'Smooth']]],
 ['shd','Cockpit shadows','Sun shadows inside the car',[[0,'Off'],[1,'On']]]];
const nearest=(v,o)=>o.reduce((b,x)=>Math.abs(x[0]-v)<Math.abs(b-v)?x[0]:b,o[0][0]);
const save=()=>{ try{ localStorage.setItem('ydGfx',JSON.stringify(GFX)); }catch(e){} };
/* every row filled in from the level in use */
function fill(){ const d=Math.min(devicePixelRatio||1,2.5); GFX.base=QL; for(const k in GDEF) GFX[k]=GDEF[k][QL]; GFX.res=nearest(map.getPixelRatio?map.getPixelRatio()/d:1,ROWS[2][3]); save(); }
box.innerHTML=ROWS.map(([k,t,s,o])=>'<div class="setRow carRow"><span>'+t+'<small>'+s+'</small></span><div class="seg" data-k="'+k+'">'+o.map(([v,l])=>'<button data-v="'+v+'">'+l+'</button>').join('')+'</div></div>').join('');
function paint(){ const on=QMODE==='custom'; box.style.display=on?'':'none'; if(!on) return;
  for(const seg of box.querySelectorAll('.seg')){ const k=seg.dataset.k; for(const b of seg.children) b.classList.toggle('on',+b.dataset.v===(k==='base'?QL:k==='res'?GFX.res:gfx(k))); } }
function set(k,v){ const r=ROWS.find(x=>x[0]===k); if(!r||!r[3].some(o=>o[0]===v)) return; if(QMODE!=='custom') pick();
  GFX[k]=v; save();
  if(k==='base') applyQuality(v);
  else if(k==='res'){ try{ map.setPixelRatio(mapPR()); }catch(e){} renderer.setPixelRatio(carPR()); step.W=0; }
  else if(k==='tree'){ decorAt=null; if(window.ROADSIDE) ROADSIDE.state.at=null; }
  else if(k==='shd'&&window.COCKPIT&&COCKPIT.shadows) COCKPIT.shadows();
  dirty=true; paint(); if(window.QUAL) QUAL.paint(); }
/* Custom picked: the first time it starts as a copy of the level in use */
function pick(){ if(GFX.res==null) fill(); setQuality('custom'); paint(); }
box.addEventListener('click',e=>{ const b=e.target.closest('button[data-v]'); if(!b) return; e.stopPropagation(); set(b.parentNode.dataset.k,+b.dataset.v); });
paint();
window.GFXUI={paint,set,pick,rows:ROWS};
})();
