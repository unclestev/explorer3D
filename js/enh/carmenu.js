/* The Garage (owner 2026-12-18: "grouping by brand so we don't have just one long list", then "i like the garage route"):
   a full page of vehicle pictures with its own 🚘 button, opened also by the 2 key, ⚙️ Vehicle or voice.
   The hidden #carPick buttons in ⚙️ stay the one list of vehicles: a card here clicks its button, so picking behaves
   as it always did (and the phone app and voice keep reading that list). A new vehicle: add its button in index.html,
   its group in GROUPS and a picture img/garage/<key>.webp (one that isn't listed shows under More).
   While open, the game's keys and wheel / controller buttons are paused (CTRL.paused) and drive the menu instead.
   window.CARMENU = {open, close, toggle, isOpen} */
(()=>{
'use strict';
const PICS='img/garage/', V='?v=7';
/* [name on the card, small line, picture if not img/garage/<key>.webp] */
const CARS_={ aviator:['Aviator','2020'], navi19:['Navigator','2019'], navi23:['Navigator','2023'], navigator:['Navigator','2026','img/navigator-rear.webp?v=2'],
  explorer:['Explorer ST',''], explorerphoto:['Explorer ST','Photo','img/explorer-front.webp?v=1'], explorerxlt:['Explorer XLT','2020'], explorerxltv2:['Explorer XLT v2','Fuller cabin'], suv3:['Three-row SUV','Trunk and doors open'], raptor:['F-150 Raptor R','2024'], expedition:['Expedition','2025'], escalade:['Escalade','2021'], modely:['Model Y',''], modelx:['Model X',''],
  javelin3d2:['Javelin AMX','AMC'], muscle70:["70's Muscle Car",''], timemachine:['Time Machine',''], tractor:['Tractor',''],
  garbage:['Garbage truck','Front loader'], garbage2:['Garbage truck','Green'], garbagetruck:['Garbage truck','Scooper'],
  snowplow:['Snow plow',''], snowmobile:['Snowmobile','While there is snow'], boat:['Boat','On the water'] };
const GROUPS=[['Cadillac',['escalade']],['Lincoln',['aviator','navi19','navi23']],['Ford',['explorer','explorerxlt','explorerxltv2','raptor']],['Tesla',['modely','modelx']],
  ['Our own',['suv3']],['Classics & fun',['javelin3d2','muscle70','timemachine']],['Work & play',['tractor','garbage','garbage2','garbagetruck','snowplow','snowmobile','boat']],
  ['Graveyard',['explorerphoto','expedition','navigator']]];
const $=id=>document.getElementById(id);
const src=k=>document.querySelector('#carPick [data-car="'+k+'"]');
const offered=k=>{ const b=src(k); return !!b&&b.style.display!=='none'; };
const current=()=>{ const b=document.querySelector('#carPick .on'); return b?b.dataset.car:(typeof CARKEY==='string'?CARKEY:''); };
let recent=[]; try{ recent=JSON.parse(localStorage.getItem('ydRecentCars')||'[]').filter(k=>typeof k==='string'); }catch(e){}
function used(k){ if(!CARS_[k]||k==='boat') return; recent=[k,...recent.filter(x=>x!==k)].slice(0,4); try{ localStorage.setItem('ydRecentCars',JSON.stringify(recent)); }catch(e){} }

const css=document.createElement('style'); css.textContent=`
#carPick{display:none}
#carmenu{position:fixed;inset:0;z-index:200;display:none;align-items:center;justify-content:center;background:rgba(4,8,18,.55);color:#eef2f8}
#carmenu.on{display:flex}
#carmenu .gm{width:min(1040px,100% - 24px);height:min(760px,100% - 24px);background:#111827;border-radius:18px;display:flex;flex-direction:column;box-shadow:0 12px 40px #000a;overflow:hidden}
#carmenu button{font:inherit;color:inherit;cursor:pointer;border:0}
#carmenu button:focus-visible,#carmenu .gmCard.cur{outline:3px solid #fbbf24;outline-offset:-3px}
#carmenu header{display:flex;align-items:center;gap:10px;padding:calc(12px + env(safe-area-inset-top,0px)) 16px 10px;border-bottom:1px solid #ffffff18}
#carmenu header b{flex:1;font-size:20px}
#carmenu .gmX{background:#ffffff14;width:40px;height:40px;border-radius:10px}
#carmenu nav{display:flex;gap:6px;padding:10px 16px;overflow-x:auto;flex:none}
#carmenu nav button{background:#ffffff12;padding:7px 13px;border-radius:999px;white-space:nowrap}
#carmenu .gmList{overflow-y:auto;padding:0 16px 16px;position:relative;overscroll-behavior:contain;touch-action:pan-y}
#carmenu h2{font-size:12px;letter-spacing:.09em;text-transform:uppercase;color:#93a4bf;margin:16px 0 8px}
#carmenu .gmGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:10px}
#carmenu .gmCard{background:#ffffff0d;border-radius:14px;padding:0 0 10px;text-align:left;overflow:hidden;box-shadow:0 0 0 1px #ffffff12 inset}
#carmenu .gmCard:hover{background:#ffffff17}
#carmenu .gmCard.sel{box-shadow:0 0 0 2px #4d8dff inset;background:#2f6fe02a}
#carmenu .gmPic{display:block;height:110px;background:radial-gradient(ellipse at 50% 75%,#48546c,#1b2334 70%)}
#carmenu .gmPic img{width:100%;height:100%;object-fit:contain;display:block}
#carmenu .gmN{display:block;padding:8px 10px 0;font-weight:600}
#carmenu .gmS{display:block;padding:2px 10px 0;font-size:12px;color:#93a4bf}
#carmenu .gmTag{font-size:11px;background:#4d8dff;border-radius:6px;padding:1px 6px;margin-left:6px}
@media (max-width:560px),(max-height:500px){ #carmenu .gm{width:100%;height:100%;border-radius:0} #carmenu .gmGrid{grid-template-columns:repeat(auto-fill,minmax(150px,1fr))} #carmenu .gmPic{height:88px} }
#garOpen{padding:8px 12px}`;
document.head.appendChild(css);
const root=document.createElement('div'); root.id='carmenu'; root.setAttribute('role','dialog'); root.setAttribute('aria-label','Garage');
root.innerHTML='<div class="gm"><header><b>Garage</b><button class="gmX" aria-label="Close">✕</button></header><nav></nav><div class="gmList"></div></div>';
document.body.appendChild(root);
const nav=root.querySelector('nav'), list=root.querySelector('.gmList');

function card(k,cur){ const c=CARS_[k]||[src(k).textContent,''], pic=c[2]||PICS+k+'.webp'+V;
  return '<button class="gmCard'+(k===cur?' sel':'')+'" data-k="'+k+'"><span class="gmPic"><img src="'+pic+'" alt="" loading="lazy"></span><span class="gmN">'+c[0]+(k===cur?'<span class="gmTag">Driving</span>':'')+'</span><span class="gmS">'+(c[1]||'&nbsp;')+'</span></button>'; }
function draw(){ const cur=current(), known=new Set(GROUPS.flatMap(g=>g[1]));
  const extra=[...document.querySelectorAll('#carPick button')].map(b=>b.dataset.car).filter(k=>!known.has(k));
  const G=[['Recent',recent.slice(0,3)],...GROUPS,['More',extra]].map(([n,ks])=>[n,ks.filter(offered)]).filter(g=>g[1].length);
  nav.innerHTML=G.map(([n],i)=>'<button data-g="'+i+'">'+n+'</button>').join('');
  list.innerHTML=G.map(([n,ks],i)=>'<h2 data-g="'+i+'">'+n+'</h2><div class="gmGrid">'+ks.map(k=>card(k,cur)).join('')+'</div>').join(''); }

/* ---------- moving about with keys, a D-pad, a stick or the red dial ---------- */
const cards=()=>[...list.querySelectorAll('.gmCard')];
let at=0;
function mark(i){ const a=cards(); if(!a.length) return; at=Math.max(0,Math.min(a.length-1,i)); for(const [j,c] of a.entries()) c.classList.toggle('cur',j===at);
  a[at].focus({preventScroll:true}); a[at].scrollIntoView({block:'nearest'}); }
/* left / right step through the cards; up / down take the nearest card on the next line, across group headings */
function move(dx,dy){ const a=cards(); if(!a.length) return; if(dx) return mark(at+dx);
  const r=a[at].getBoundingClientRect(); let best=-1, score=1e9;
  a.forEach((c,i)=>{ const q=c.getBoundingClientRect(), down=(q.top-r.top)*dy; if(down<10) return; const s=down*10+Math.abs(q.left-r.left); if(s<score){ score=s; best=i; } });
  if(best>=0) mark(best); }

/* ---------- open / close / pick ---------- */
let raf=0, wasPaused=false;
const isOpen=()=>root.classList.contains('on');
function open(){ if(isOpen()) return; const C=window.CTRL; if(C&&C.paused) return;       // another screen (Controls, a visit to another game) has the buttons
  const x=$('setX'); if($('settings')&&$('settings').classList.contains('on')&&x) x.click();
  draw(); root.classList.add('on'); if(C){ wasPaused=C.paused; C.paused=true; } if($('garageBtn')) $('garageBtn').classList.add('on');
  list.scrollTop=0; const a=cards(), i=a.findIndex(c=>c.classList.contains('sel')); mark(i<0?0:i);
  seen=null; raf=requestAnimationFrame(pads); }
function close(){ if(!isOpen()) return; root.classList.remove('on'); if(window.CTRL) CTRL.paused=wasPaused; if($('garageBtn')) $('garageBtn').classList.remove('on');
  cancelAnimationFrame(raf); if(document.activeElement) document.activeElement.blur(); }
const toggle=()=>isOpen()?close():open();
function pick(k){ const b=src(k); close(); if(b&&k!==current()) b.click(); }

for(const t of ['pointerdown','pointerup','click','wheel','touchstart']) root.addEventListener(t,e=>e.stopPropagation(),{passive:true});
root.addEventListener('click',e=>{ const c=e.target.closest('.gmCard'), n=e.target.closest('nav button');
  if(c) return pick(c.dataset.k);
  if(n){ const h=list.querySelector('h2[data-g="'+n.dataset.g+'"]'); if(h) list.scrollTo({top:h.offsetTop-6,behavior:'smooth'}); return; }
  if(e.target.closest('.gmX')||e.target===root) close(); });
/* only while the menu has the focus; these keys stop here so they don't also reach the car (the 2 key passes, to close) */
root.addEventListener('keydown',e=>{ const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.code];
  if(d){ e.preventDefault(); move(...d); }
  else if(e.code==='Escape'){ e.preventDefault(); close(); }
  else if(e.code!=='Enter'&&e.code!=='Space'&&e.code!=='Tab') return;
  e.stopPropagation(); });

/* wheel / controller. Controller: D-pad or left stick, A picks, B or Menu closes. G29: D-pad (one "hat" axis), red dial
   or paddles to step, ✕ or the dial's Enter picks, ○ or Options closes. Not tried on the real wheel. */
let seen=null, next=0; const hats={};
function read(g){ if(window.JOY&&JOY.is(g)) return JOY.menu(g);
  const b=i=>!!(g.buttons[i]&&(g.buttons[i].pressed||g.buttons[i].value>.5)), std=g.mapping==='standard';
  let x=0,y=0;
  if(std){ x=(b(15)||g.axes[0]>.6?1:0)-(b(14)||g.axes[0]<-.6?1:0); y=(b(13)||g.axes[1]>.6?1:0)-(b(12)||g.axes[1]<-.6?1:0); }
  else { if(hats[g.id]==null){ const i=g.axes.findIndex(v=>Math.abs(v)>1.05); if(i>=0) hats[g.id]=i; }
    const v=hats[g.id]!=null?g.axes[hats[g.id]]:9; if(v>=-1.05&&v<=1.05){ const k=Math.round((v+1)*3.5)&7, a=k*Math.PI/4; x=Math.round(Math.sin(a)); y=-Math.round(Math.cos(a)); }
    if(b(21)||b(4)) x=1; if(b(22)||b(5)) x=-1; }
  return {x, y, ok:std?b(0):b(0)||b(23), back:std?b(1)||b(9):b(2)||b(9)}; }
function pads(now){ if(!isOpen()) return; raf=requestAnimationFrame(pads);
  const all=[...(navigator.getGamepads?navigator.getGamepads():[])].filter(Boolean); if(!all.length) return;
  const s={x:0,y:0,ok:false,back:false}; for(const g of all){ const r=read(g); s.x=s.x||r.x; s.y=s.y||r.y; s.ok=s.ok||r.ok; s.back=s.back||r.back; }
  if(!seen){ seen=s; next=now+400; return; }                    // whatever was already held when it opened does nothing
  if(s.back&&!seen.back) close();
  else if(s.ok&&!seen.ok){ const a=cards()[at]; if(a) pick(a.dataset.k); }
  else if((s.x||s.y)&&(s.x!==seen.x||s.y!==seen.y||now>next)){ move(s.x,s.x?0:s.y); next=now+(s.x!==seen.x||s.y!==seen.y?400:160); }
  seen=s; }

const side=document.createElement('button'); side.id='garageBtn'; side.title='Garage: choose a vehicle (2)'; side.textContent='🚘';
if($('find')) $('find').after(side);
side.addEventListener('click',e=>{ e.stopPropagation(); side.blur(); toggle(); });
if($('garOpen')) $('garOpen').addEventListener('click',e=>{ e.stopPropagation(); e.target.blur(); open(); });
window.CARMENU={open,close,toggle,isOpen};
{ const prev=window.onCarChange; window.onCarChange=k=>{ if(prev) prev(k); used(k); }; }
if(typeof CARKEY==='string') used(CARKEY);
})();
