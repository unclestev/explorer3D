/* Controls screen (owner 2026-11-22): what every key, G29 wheel / shifter / pedal and Xbox or PlayStation controller button does, drawn
   so you can see at a glance which buttons are taken and by what (his complaint about ATS: you can't tell what's already
   mapped). Opened from ⚙️ → Driving → Controls, or the / key. While it's open the game ignores the controls, so pressing a
   button just lights it here (a quick way to check the button numbers on a real wheel).
   - Tabs: Racing wheel (wheel + shifter + pedals), Controller, Joystick (the FarmStick, the AV8R or any other; its buttons can be changed here), Keyboard. Opens on the device that's plugged in, and
     switches to whichever device you press something on.
   - Left: the drawing, with every control labelled with its action (greyed when nothing uses it). Right: every action,
     grouped, with its Key 1 / Key 2 / Wheel / Controller bindings.
   - Point at (or tap) a row and its buttons light up on the drawing; point at a button and its rows light up.
   Phase 1 shows the defaults from js/enh/controls.js (plus the wheel buttons learned in ⚙️). Planned: custom profiles —
   the chips and the drawn buttons become the places to rebind (pick → "press a key / button" → "already used by X:
   replace / swap / cancel"), so both are already built from the layout data, not hard-coded text.
   Shown only on devices that have a keyboard, mouse or controller (a phone without one doesn't get the ⚙️ row). Every
   part works by touch as well as by mouse. window.CTRLVIEW = {open(tab), close(), toggle()} */
(()=>{
'use strict';
if(!window.CTRL) return;
const C=CTRL, NS='http://www.w3.org/2000/svg';
const GC={'Driving':'#3b82f6','Gears':'#a855f7','Car':'#f97316','Lights & signals':'#eab308','View':'#14b8a6','Music & voice':'#ec4899','Getting around':'#22c55e','F/A-18':'#38bdf8','Joystick':'#60a5fa','Game':'#94a3b8'};
const SHORT={steerL:'Steer ◀',steerR:'Steer ▶',steer:'Steering',steerFine:'Fine steer',gas:'Gas',brake:'Brake',handbrake:'Handbrake',gearD:'Drive',gearR:'Reverse',gearN:'Neutral',
  gearToggle:'D / R',engine:'Engine',horn:'Horn',wipers:'Wipers',washer:'Washer',lights:'Headlights',sigL:'◀ Signal',sigR:'Signal ▶',hazard:'Hazards',
  view:'Cockpit view',hud:'Head-up',lookL:'Glance ◀',lookR:'Glance ▶',look:'Look around',recenter:'Look ahead',music:'Music',next:'Next ⏭',prev:'⏮ Prev',
  volUp:'Vol +',volDn:'Vol −',voice:'Voice',walk:'Walk',jump:'Jump',shoot:'Shoot',grab:'Grab',glider:'Glider',controls:'Controls',
  jet:'F/A-18',jetUp:'Nose up',jetDown:'Nose down',jetGear:'Landing gear',jetThrUp:'Throttle +',jetThrDn:'Throttle −',sip:'Sip / eat',
  jetArm:'Master arm',jetSwAA:'Arm: air-to-air',jetSwAG:'Arm: air-to-ground',jetGun:'Gun',jetFire:'Missile / bomb',jetWpn:'Next weapon',jetTgt:'Next target',jetFlare:'Flares',jetAB:'Afterburners',jetBrk:'Speed brake',jetFlaps:'Flaps',jetHook:'Hook',jetAP:'Autopilot',jetLights:'Jet lights',joyTh:'Throttle',suvOpen:'Car doors',carLock:'Lock car',keyFob:'Key fob',phone:'Phone',carmenu:'Garage',garage:'Garage door',park:'Park Assist',drive:'Drive mode'};
const nameOf=a=>SHORT[a.id]||a.label.split(':').pop().trim();
const css=document.createElement('style'); css.textContent=`
#ctrlView{position:fixed;inset:0;z-index:90;display:none;background:rgba(6,10,20,.96);color:var(--txt,#e2e8f0);font:14px system-ui,Arial,sans-serif;
 padding:max(env(safe-area-inset-top),12px) max(env(safe-area-inset-right),14px) max(env(safe-area-inset-bottom),12px) max(env(safe-area-inset-left),14px);box-sizing:border-box;flex-direction:column;gap:10px}
#ctrlView.on{display:flex}
#ctrlView .cvHead{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
#ctrlView .cvHead b{font-size:19px}
#ctrlView .cvTabs{display:flex;gap:4px;background:rgba(255,255,255,.06);border-radius:10px;padding:3px}
#ctrlView .cvTabs button{border:0;background:transparent;color:#cbd5e1;font:600 14px system-ui,sans-serif;padding:9px 14px;border-radius:8px;cursor:pointer}
#ctrlView .cvTabs button.on{background:#1d4ed8;color:#fff}
#ctrlView .cvTabs button .dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:#22c55e;margin-left:6px;vertical-align:middle;visibility:hidden}
#ctrlView .cvTabs button.conn .dot{visibility:visible}
#ctrlView .cvLay{color:var(--muted,#94a3b8);font-size:13px;flex:1;min-width:180px}
#ctrlView .cvLay span{background:rgba(255,255,255,.08);border-radius:6px;padding:3px 8px;color:#e2e8f0;margin-right:6px}
#ctrlView .cvX{border:0;background:rgba(255,255,255,.1);color:#fff;width:40px;height:40px;border-radius:10px;font-size:18px;cursor:pointer}
#ctrlView .cvBody{flex:1;min-height:0;display:flex;gap:14px}
#ctrlView .cvDraw{flex:1.35;min-width:0;display:flex;flex-direction:column;gap:6px;overflow:auto}
#ctrlView .cvDraw svg{width:100%;height:auto;display:block;touch-action:manipulation;user-select:none}
#ctrlView .cvInfo{min-height:22px;color:#cbd5e1;font-size:14px;padding:2px 4px}
#ctrlView .cvInfo b{color:#fff}
#ctrlView .cvList{flex:1;min-width:330px;overflow:auto;background:rgba(255,255,255,.03);border:1px solid var(--line,rgba(255,255,255,.12));border-radius:12px}
#ctrlView table{border-collapse:collapse;width:100%}
#ctrlView th{white-space:nowrap;position:sticky;top:0;background:#0d1424;color:var(--muted,#94a3b8);font:600 12px system-ui;text-align:left;padding:8px 6px;z-index:1}
#ctrlView th.cur{color:#93c5fd}
#ctrlView td{padding:6px;border-top:1px solid rgba(255,255,255,.06);vertical-align:middle}
#ctrlView tr.grp td{background:rgba(255,255,255,.04);font:700 12px system-ui;letter-spacing:.04em;text-transform:uppercase;color:#cbd5e1;padding:9px 8px}
#ctrlView tr.grp i{display:inline-block;width:9px;height:9px;border-radius:3px;margin-right:7px}
#ctrlView tr.act{cursor:pointer}
#ctrlView tr.act td:first-child{min-width:130px}
#ctrlView tr.act small{display:block;color:var(--muted,#94a3b8);font-size:11px;margin-top:2px}
#ctrlView tr.act:hover,#ctrlView tr.act.hi{background:rgba(59,130,246,.16)}
#ctrlView tr.act.live{background:rgba(34,197,94,.22)}
#ctrlView .chip{display:inline-block;background:rgba(255,255,255,.09);border:1px solid rgba(255,255,255,.1);border-radius:6px;padding:3px 7px;margin:1px 2px 1px 0;font:600 12px system-ui;white-space:nowrap;color:#e2e8f0}
#ctrlView td.cur .chip{border-color:rgba(147,197,253,.45)}
#ctrlView .none{color:#475569}
#ctrlView .ctl{cursor:pointer}
#ctrlView .ctl .sh{fill:#1e293b;stroke:#64748b;stroke-width:2}
#ctrlView .ctl.used .sh{fill:#334155;stroke:#cbd5e1}
#ctrlView .ctl.hi .sh{stroke:#60a5fa;stroke-width:5}
#ctrlView .ctl.live .sh{fill:#16a34a;stroke:#86efac}
#ctrlView .lab{cursor:pointer}
#ctrlView .lab rect{fill:rgba(255,255,255,.04);stroke:rgba(255,255,255,.12)}
#ctrlView .lab.used rect{fill:rgba(255,255,255,.08)}
#ctrlView .lab.hi rect{stroke:#60a5fa;stroke-width:3;fill:rgba(59,130,246,.18)}
#ctrlView .lab.live rect{fill:rgba(34,197,94,.3);stroke:#86efac}
#ctrlView .lead{fill:none;stroke:rgba(203,213,225,.28);stroke-width:1.5}
#ctrlView .lead.hi{stroke:#60a5fa;stroke-width:3}
#ctrlView .lead.live{stroke:#86efac;stroke-width:3}
#ctrlView .cvDraw svg{fill:#e2e8f0;font-family:system-ui,Arial,sans-serif}
#ctrlView text.bn{fill:#94a3b8;font-size:15px}
#ctrlView text.an{font-size:20px;font-weight:700}
#ctrlView .unused text.an{fill:#64748b;font-weight:500}
#ctrlView .cvJoy{display:flex;gap:8px;flex-wrap:wrap;padding:0 4px}
#ctrlView .cvJoy button,#ctrlView .cvInfo button{border:0;background:#1d4ed8;color:#fff;font:600 14px system-ui,sans-serif;padding:9px 14px;border-radius:8px;cursor:pointer;margin-left:8px}
#ctrlView .cvJoy button{margin:0;background:rgba(255,255,255,.12)}
#ctrlView.joy .cvInfo{min-height:42px}
#ctrlView.joy .cvDraw{flex:1.9}
#ctrlView.joy .cvDraw svg{flex:none}
#ctrlView.joy .cvJoy,#ctrlView.joy .cvInfo{position:sticky;top:0;z-index:2;background:#0a1020}
#ctrlView.joy .cvInfo{top:44px;padding:6px 4px}
#ctrlView.joy .chip{white-space:normal}
#ctrlView.joy text.bn{font-size:18px}
#ctrlView.joy text.an{font-size:22px}
#ctrlView.kb .cvDraw{flex:1.7}
#ctrlView.kb .cvList{min-width:470px}
@media (max-width:900px){ #ctrlView .cvBody{flex-direction:column;overflow:auto} #ctrlView .cvDraw{flex:none;overflow:visible} #ctrlView .cvList{flex:none;min-width:0;overflow:visible} }
`; document.head.appendChild(css);

const root=document.createElement('div'); root.id='ctrlView'; root.setAttribute('role','dialog'); root.setAttribute('aria-label','Controls');
root.innerHTML=`<div class="cvHead"><b>Controls</b><div class="cvTabs" role="tablist"><button data-k="wheel">Racing wheel<span class="dot"></span></button><button data-k="pad">Controller<span class="dot"></span></button><button data-k="joy">Joystick<span class="dot"></span></button><button data-k="keyboard">Keyboard</button></div>
<div class="cvLay"><span>Layout: Default</span>Point at or tap a button or a row · press anything to see it light up</div><button class="cvX" aria-label="Close controls">✕</button></div>
<div class="cvBody"><div class="cvDraw"></div><div class="cvList"></div></div>`;
document.body.appendChild(root);
for(const t of ['pointerdown','click','wheel','touchstart']) root.addEventListener(t,e=>e.stopPropagation(),{passive:true});
const $=s=>root.querySelector(s), drawEl=$('.cvDraw'), listEl=$('.cvList');
let tab='wheel', L=null, sel=null, hover=null, raf=0, hatI=-1;

/* ---------- helpers ---------- */
function el(tag,at,parent,txt){ const e=document.createElementNS(NS,tag); for(const k in at) e.setAttribute(k,at[k]); if(txt!=null) e.textContent=txt; if(parent) parent.appendChild(e); return e; }
function svg(w,h){ return el('svg',{viewBox:`0 0 ${w} ${h}`,role:'img'}); }
const devId=k=>{ const d=window.WHEEL&&WHEEL.device&&WHEEL.device(); return d&&d.kind===k?d.id:undefined; };
function layouts(){ return {keyboard:C.DEFAULTS.keyboard, wheel:C.layout('wheel',devId('wheel')), pad:C.layout('pad',devId('pad')), joy:C.layout('joy',window.JOY&&JOY.vid()||undefined)}; }
// actions on a control: m(binding) says whether a binding uses it
function actionsOn(kind,m){ const out=[], Lk=L[kind]; for(const a of C.ACTIONS){ const bs=Lk[a.id]; if(!bs) continue; for(const b of bs) if(m(b)){ out.push({a,b}); break; } } return out; }
const isBtn=i=>b=>b.b===i||b.shift===i||Array.isArray(b.b)&&b.b.includes(i);
function labelFor(kind,list,i){ // singles first; combos as "+ other: action"
  const s=list.filter(x=>!Array.isArray(x.b.b)).map(x=>kind==='joy'?(x.a.g==='F/A-18'&&x.a.id!=='jet'?'✈ ':'')+nameOf(x.a):SHORT[x.a.id]).filter(Boolean), c=list.filter(x=>Array.isArray(x.b.b)).map(x=>'+'+C.btnName(kind,x.b.b.find(j=>j!==i)).replace(/ paddle/,'').replace('Shifter ','')+': '+SHORT[x.a.id]);
  return s.concat(c).join(' · ')||'—'; }

/* ---------- drawings ----------
   Each control: {k (key for highlighting), name, x, y, side ('l'/'r' label column), draw(g), m (binding matcher)}.
   Positions are drawn from the G29 / Xbox layouts by eye; they're plain numbers here so they're easy to nudge. */
const shape={
  circ:(r)=>(g,x,y)=>el('circle',{cx:x,cy:y,r,class:'sh'},g),
  pill:(w,h)=>(g,x,y)=>el('rect',{x:x-w/2,y:y-h/2,width:w,height:h,rx:h/2,class:'sh'},g),
  rect:(w,h,r)=>(g,x,y)=>el('rect',{x:x-w/2,y:y-h/2,width:w,height:h,rx:r||6,class:'sh'},g),
  dpadArm:(dx,dy)=>(g,x,y)=>el('rect',{x:x+dx*22-11,y:y+dy*22-11,width:22,height:22,rx:4,class:'sh'},g),
  glyph:(r,t,col)=>(g,x,y)=>{ el('circle',{cx:x,cy:y,r,class:'sh'},g); el('text',{x,y:y+6,'text-anchor':'middle','font-size':17,'font-weight':700,fill:col||'#e2e8f0','pointer-events':'none'},g,t); },
};
function wheelCtls(){ const c=[];
  const add=(k,name,x,y,side,draw,m)=>c.push({k,name,x,y,side,draw,m});
  add('b5','Left paddle',470,232,'l',shape.rect(70,26,10),isBtn(5));
  add('b4','Right paddle',730,232,'r',shape.rect(70,26,10),isBtn(4));
  add('hat','D-pad',445,325,'l',(g,x,y)=>{ for(const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0]]) shape.dpadArm(dx,dy)(g,x,y); el('rect',{x:x-11,y:y-11,width:22,height:22,class:'sh'},g); },b=>!!b.hat);
  add('b8','Share',412,382,'l',shape.pill(30,14),isBtn(8));
  add('b7','L2',452,392,'l',shape.circ(12),isBtn(7));
  add('b11','L3',490,392,'l',shape.circ(12),isBtn(11));
  add('b20','−',560,462,'l',shape.circ(11),isBtn(20));
  add('b19','+',560,432,'l',shape.circ(11),isBtn(19));
  add('b24','PS',600,522,'l',shape.circ(13),isBtn(24));
  add('b3','△',755,292,'r',shape.glyph(15,'△','#5eead4'),isBtn(3));
  add('b1','◻',723,324,'r',shape.glyph(15,'◻','#f9a8d4'),isBtn(1));
  add('b2','○',787,324,'r',shape.glyph(15,'○','#fca5a5'),isBtn(2));
  add('b0','✕',755,356,'r',shape.glyph(15,'✕','#93c5fd'),isBtn(0));
  add('b9','Options ≡',808,384,'r',shape.pill(30,14),isBtn(9));
  add('b10','R3',710,392,'r',shape.circ(12),isBtn(10));
  add('b6','R2',748,392,'r',shape.circ(12),isBtn(6));
  add('b22','Red dial: turn left',614,466,'r',(g,x,y)=>el('path',{d:`M${x+6} ${y-9} L${x-7} ${y} L${x+6} ${y+9} Z`,class:'sh'},g),isBtn(22));
  add('b21','Red dial: turn right',686,466,'r',(g,x,y)=>el('path',{d:`M${x-6} ${y-9} L${x+7} ${y} L${x-6} ${y+9} Z`,class:'sh'},g),isBtn(21));
  add('b23','Enter (dial centre)',650,466,'l',shape.circ(12),isBtn(23));
  return c; }
function padCtls(){ const c=[], add=(k,name,x,y,side,draw,m)=>c.push({k,name,x,y,side,draw,m});
  add('b6','LT',440,150,'l',shape.rect(80,34,12),isBtn(6));
  add('b4','LB',435,197,'l',shape.rect(120,20,10),isBtn(4));
  add('ls','Left stick',455,292,'l',shape.circ(36),b=>b.axis===0||b.axis===1);
  add('b10','Left stick click',455,292,'l',shape.circ(14),isBtn(10));
  add('b8','View ⧉',560,272,'l',shape.circ(12),isBtn(8));
  add('b12','D-pad up',535,370,'l',shape.rect(22,22,4),isBtn(12));
  add('b14','D-pad left',513,392,'l',shape.rect(22,22,4),isBtn(14));
  add('b15','D-pad right',557,392,'l',shape.rect(22,22,4),isBtn(15));
  add('b13','D-pad down',535,414,'l',shape.rect(22,22,4),isBtn(13));
  add('b7','RT',760,150,'r',shape.rect(80,34,12),isBtn(7));
  add('b5','RB',765,197,'r',shape.rect(120,20,10),isBtn(5));
  add('b16','Guide',600,232,'r',shape.circ(20),isBtn(16));
  add('b9','Menu ≡',640,272,'r',shape.circ(12),isBtn(9));
  add('b3','Y',750,250,'r',shape.glyph(18,'Y','#fde047'),isBtn(3));
  add('b2','X',715,285,'r',shape.glyph(18,'X','#93c5fd'),isBtn(2));
  add('b1','B',785,285,'r',shape.glyph(18,'B','#fca5a5'),isBtn(1));
  add('b0','A',750,320,'r',shape.glyph(18,'A','#86efac'),isBtn(0));
  add('rs','Right stick',665,392,'r',shape.circ(36),b=>b.axis===2||b.axis===3);
  add('b11','Right stick click',665,392,'r',shape.circ(14),isBtn(11));
  return c; }

/* PlayStation pads (js/enh/pspad.js): the sticks side by side, the D-pad where an Xbox pad has its left stick; PS4 and PS5 have the touchpad */
function psCtls(k){ const c=[], N=PSPAD.names(k), old=k==='ps3', add=(i,x,y,side,draw)=>c.push({k:'b'+i,name:N[i],x,y,side,draw,m:isBtn(i)});
  add(6,440,150,'l',shape.rect(80,34,12)); add(4,435,197,'l',shape.rect(120,20,10));
  add(12,415,266,'l',shape.rect(22,22,4)); add(14,393,288,'l',shape.rect(22,22,4)); add(15,437,288,'l',shape.rect(22,22,4)); add(13,415,310,'l',shape.rect(22,22,4));
  if(old) add(8,556,290,'l',shape.pill(34,16)); else { add(8,478,238,'l',shape.pill(14,30)); add(17,600,258,'l',shape.rect(k==='ps5'?210:190,88,k==='ps5'?16:8)); }
  c.push({k:'ls',name:'Left stick',x:505,y:385,side:'l',draw:shape.circ(38),m:b=>b.axis===0||b.axis===1}); add(10,505,385,'l',shape.circ(14));
  add(7,760,150,'r',shape.rect(80,34,12)); add(5,765,197,'r',shape.rect(120,20,10));
  if(old) add(9,644,290,'r',shape.pill(34,16)); else add(9,722,238,'r',shape.pill(14,30));
  add(3,785,250,'r',shape.glyph(18,'△','#5eead4')); add(2,750,288,'r',shape.glyph(18,'◻','#f9a8d4')); add(1,820,288,'r',shape.glyph(18,'○','#fca5a5')); add(0,785,326,'r',shape.glyph(18,'✕','#93c5fd'));
  add(16,600,old?335:375,'r',shape.circ(16));
  c.push({k:'rs',name:'Right stick',x:695,y:385,side:'r',draw:shape.circ(38),m:b=>b.axis===2||b.axis===3}); add(11,695,385,'r',shape.circ(14));
  return c; }
const padLook=()=>window.PSPAD?PSPAD.now():'xbox';
/* which pad to draw: a PlayStation one that is plugged in shows as itself; anything else (none, or a tool that makes it look like an Xbox pad) can be picked */
function padTools(){ const d=document.createElement('div'); d.className='cvJoy'; if(!window.PSPAD||PSPAD.here()) return d;
  for(const k in PSPAD.KINDS){ const b=document.createElement('button'); b.textContent=(padLook()===k?'✓ ':'')+PSPAD.KINDS[k]; b.addEventListener('click',()=>{ PSPAD.look(k); sel=hover=null; render(); }); d.appendChild(b); }
  return d; }

let ctls=[], nodes={};   // nodes[k] = {ctl:g, lab:g, lead:path}
function labels(s,ctlList,kind,W,H,top){ // the two label columns with leader lines
  for(const side of ['l','r']){ const list=ctlList.filter(c=>c.side===side).sort((a,b)=>a.y-b.y);
    const gap=58, y0=top||32, y1=H-32, n=list.length; let ys=list.map(c=>c.y);
    for(let i=0;i<n;i++) ys[i]=Math.max(ys[i],i?ys[i-1]+gap:y0);
    if(ys[n-1]>y1){ ys[n-1]=y1; for(let i=n-2;i>=0;i--) ys[i]=Math.min(ys[i],ys[i+1]-gap); }
    list.forEach((c,i)=>{ const y=ys[i], lx=side==='l'?10:W-305, ex=side==='l'?305:W-305, acts=actionsOn(kind,c.m), txt=labelFor(kind,acts,+c.k.slice(1));
      const d=`M${ex} ${y} L${side==='l'?ex+40:ex-40} ${y} L${c.x} ${c.y}`;
      const lead=el('path',{d,class:'lead'},s.querySelector('.leads')||s);
      const g=el('g',{class:'lab'+(acts.length?' used':' unused'),'data-k':c.k},s);
      el('rect',{x:lx,y:y-25,width:295,height:50,rx:8},g); el('text',{x:lx+10,y:y-6,class:'bn'},g,c.name);
      const an=el('text',{x:lx+10,y:y+18,class:'an'},g,txt); if(txt.length>25){ an.setAttribute('textLength',275); an.setAttribute('lengthAdjust','spacingAndGlyphs'); }
      if(acts.length) an.setAttribute('fill',GC[acts[0].a.g]);
      nodes[c.k]=Object.assign(nodes[c.k]||{},{lab:g,lead,acts}); }); } }
function drawCtls(s,list){ el('g',{class:'leads'},s); const top=el('g',{},s); for(const c of list){ const g=el('g',{class:'ctl','data-k':c.k},top); c.draw(g,c.x,c.y); nodes[c.k]=Object.assign(nodes[c.k]||{},{ctl:g}); } }

function drawWheel(){ const W=1200,H=680, s=svg(W,H), cx=600, cy=330;
  el('circle',{cx,cy,r:250,fill:'none',stroke:'#111827',  'stroke-width':54},s);           // rim
  el('circle',{cx,cy,r:250,fill:'none',stroke:'#374151','stroke-width':46},s);
  el('rect',{x:cx-4,y:cy-276,width:8,height:20,fill:'#64748b'},s);                           // top-centre mark
  el('path',{d:`M${cx-235} ${cy-38} Q${cx-120} ${cy-62} ${cx} ${cy-58} Q${cx+120} ${cy-62} ${cx+235} ${cy-38} L${cx+235} ${cy+82} Q${cx+130} ${cy+92} ${cx+95} ${cy+140} L${cx+70} ${cy+218} L${cx-70} ${cy+218} L${cx-95} ${cy+140} Q${cx-130} ${cy+92} ${cx-235} ${cy+82} Z`,fill:'#1f2937',stroke:'#0b1220','stroke-width':3},s);   // spokes and hub
  el('ellipse',{cx,cy:cy+26,rx:78,ry:58,fill:'#111827'},s);                                  // centre pad (no logo)
  el('circle',{cx:650,cy:466,r:30,fill:'#7f1d1d',stroke:'#b91c1c','stroke-width':3},s);          // the red dial
  el('text',{x:470,y:268,'text-anchor':'middle',class:'bn','font-size':11},s,'behind the wheel'); el('text',{x:730,y:268,'text-anchor':'middle',class:'bn','font-size':11},s,'behind the wheel');
  ctls=wheelCtls(); drawCtls(s,ctls); labels(s,ctls,'wheel',W,H); return s; }

function drawShifterPedals(){ const W=1200,H=300, s=svg(W,H);
  el('text',{x:20,y:28,'font-size':18,'font-weight':700},s,'Shifter'); el('text',{x:620,y:28,'font-size':18,'font-weight':700},s,'Pedals and steering');
  // H pattern: 1 3 5 on top, 2 4 6 below, R (push down) after 6
  const X=[110,210,310,410], yT=80, yB=230, yM=155;
  el('path',{d:`M${X[0]} ${yT} V${yB} M${X[1]} ${yT} V${yB} M${X[2]} ${yT} V${yB} M${X[0]} ${yM} H${X[3]} M${X[3]} ${yM} V${yB}`,stroke:'#475569','stroke-width':10,'stroke-linecap':'round',fill:'none'},s);
  const slots=[[12,X[0],yT,'1'],[13,X[0],yB,'2'],[14,X[1],yT,'3'],[15,X[1],yB,'4'],[16,X[2],yT,'5'],[17,X[2],yB,'6'],[18,X[3],yB,'R']];
  for(const [i,x,y,t] of slots){ const acts=actionsOn('wheel',isBtn(i)), g=el('g',{class:'ctl'+(acts.length?' used':''),'data-k':'b'+i},s);
    el('circle',{cx:x,cy:y,r:26,class:'sh'},g); el('text',{x,y:y+6,'text-anchor':'middle','font-size':18,'font-weight':700,'pointer-events':'none'},g,t);
    const lab=acts.map(a=>SHORT[a.a.id]).join(' · ')||'—', ty=y===yT?y-36:y+48;
    const tl=el('text',{x,y:ty,'text-anchor':'middle','font-size':15,'font-weight':700,fill:acts.length?GC[acts[0].a.g]:'#64748b'},g,lab);
    nodes['b'+i]={ctl:g,lab:null,acts}; }
  el('text',{x:470,y:yM+5,class:'bn'},s,'middle = Neutral');
  // pedals: clutch (not used), brake, gas — live bars
  const P=[['clutch','Clutch',700],['brake','Brake',840],['gas','Gas',980]];
  for(const [k,n,x] of P){ const acts=k==='clutch'?[]:actionsOn('wheel',b=>b.pedal===k), g=el('g',{class:'ctl'+(acts.length?' used':''),'data-k':'p'+k},s);
    el('rect',{x:x-40,y:90,width:80,height:150,rx:10,class:'sh'},g); el('rect',{x:x-32,y:232,width:64,height:0,rx:6,fill:'#22c55e',class:'fill'},g);
    el('text',{x,y:268,'text-anchor':'middle',class:'bn'},g,n); el('text',{x,y:290,'text-anchor':'middle','font-size':15,'font-weight':700,fill:acts.length?GC[acts[0].a.g]:'#64748b'},g,acts.length?SHORT[acts[0].a.id]:'not used');
    nodes['p'+k]={ctl:g,acts}; }
  // steering meter
  const g=el('g',{class:'ctl used','data-k':'steer'},s); el('rect',{x:1060,y:90,width:120,height:150,rx:10,class:'sh'},g);
  el('rect',{x:1070,y:158,width:100,height:14,rx:7,fill:'#0b1220'},g); el('rect',{x:1117,y:154,width:6,height:22,rx:3,fill:'#60a5fa',class:'needle'},g);
  el('text',{x:1120,y:120,'text-anchor':'middle',class:'bn'},g,'Wheel'); el('text',{x:1120,y:215,'text-anchor':'middle','font-size':15,'font-weight':700,fill:GC.Driving},g,'Steering');
  nodes.steer={ctl:g,acts:actionsOn('wheel',b=>b.axis===0)};
  return s; }

function drawPad(){ const W=1200,H=640, s=svg(W,H);
  el('path',{d:'M395 205 C450 175 750 175 805 205 C880 245 930 440 905 505 C880 565 815 555 780 500 L735 445 L465 445 L420 500 C385 555 320 565 295 505 C270 440 320 245 395 205 Z',fill:'#1f2937',stroke:'#0b1220','stroke-width':3},s);
  ctls=padLook()==='xbox'?padCtls():psCtls(padLook()); drawCtls(s,ctls); labels(s,ctls,'pad',W,H,40); return s; }

/* joystick: the four movements in a strip on top; below it the FarmStick with every button in its own place (js/enh/joystick.js SPOTS), drawn after the maker's
   picture without its name or badge. A place lights up once its number is learned; numbers without a place, and other sticks, are plain numbered tiles. */
const JAX=[['x','Tilt left / right','Turn · bank'],['y','Tilt forward / back','Walk · nose down / up'],['tw','Twist the handle','Sidestep · runway steering'],['look','Thumb stick','Look around']];
const JLEV=[['thL','Left throttle lever','Left engine'],['thR','Right throttle lever','Right engine']];
const jaxNow=()=>kindNow()==='av8r'?JAX.map(j=>j[0]==='look'?['look','Hat','Look around']:j).concat(JLEV):JAX;
const px=x=>600+(x-365)*1.75, py=y=>250+(y-140)*1.75;
const JAT=(()=>{ const o={}, put=(id,x,y,side,draw,top)=>{ o[id]={x:px(x),y:py(y),side,draw,top}; }, sq=(w,h,a)=>(g,x,y)=>el('rect',{x:x-w/2,y:y-h/2,width:w,height:h,rx:5,class:'sh',transform:`rotate(${a||0} ${x} ${y})`},g);
  put('whU',349,155,'l',sq(20,28),1); put('whD',349,172,'l',sq(20,28),1); put('ts',380,162,'r',shape.circ(17),1); put('trig',327,240,'l',(g,x,y)=>el('path',{d:`M${x+12} ${y-34} Q${x-20} ${y-10} ${x-12} ${y+18} Q${x-4} ${y+34} ${x+14} ${y+28} Z`,class:'sh'},g),1);
  put('lrU',351,192,'l',sq(44,14),1); put('lrD',351,201,'l',sq(44,14),1); put('rrU',382,192,'r',sq(44,14),1); put('rrD',382,201,'r',sq(44,14),1);
  put('h1',346,217,'l',sq(30,30),1); put('h2',366,217,'l',sq(30,30),1); put('h3',386,217,'r',sq(30,30),1); put('f1',346,239,'l',sq(30,30),1); put('f2',366,239,'l',sq(30,30),1); put('f3',386,239,'r',sq(30,30),1);
  [[284,420],[262,441],[241,463],[290,445],[268,467],[246,489]].forEach(([x,y],i)=>{ put('l'+(i+1),x,y,'l',sq(36,34,-42)); put('r'+(i+1),730-x,y,'r',sq(36,34,42)); });
  put('l7',279,492,'l',sq(40,28,-42)); put('r7',451,492,'r',sq(40,28,42));
  put('m1',334,489,'l',sq(42,32,8)); put('m2',365,491,'r',shape.circ(20)); put('m3',396,489,'r',sq(42,32,-8)); put('start',364,521,'l',sq(46,24));
  put('xlU',447,283,'r',sq(40,14)); put('xlD',447,292,'r',sq(40,14)); put('xrU',475,283,'r',sq(40,14)); put('xrD',475,292,'r',sq(40,14)); return o; })();
let learnt=null;                                                     /* pressing each button once: {n, map, msg} */
const spotNow=id=>{ if(learnt&&learnt.map[id]!=null) return learnt.map[id]; const m=window.JOY&&JOY.spots(); return m&&m[id]!=null&&!(learnt&&Object.values(learnt.map).includes(m[id]))?m[id]:null; };
const kindNow=()=>window.JOY?JOY.model(JOY.vid()):'farm', places=()=>JOY.list(JOY.vid());                /* which stick is drawn, and its places */
const spotKey=id=>{ const n=spotNow(id); return n==null?'s'+id:'b'+n; };
/* the Saitek AV8R (owner 2026-12-31), drawn by hand from its description: stick with trigger, covered launch button, two buttons and hat; base with the mode switch, four two-way
   switches (T1-T8) and two throttle levers. The levers move with the real ones. */
const JAV=(()=>{ const o={}, put=(id,x,y,side,draw,top)=>{ o[id]={x,y,side,draw,top}; };
  put('trig',528,430,'l',(g,x,y)=>el('path',{d:`M${x+16} ${y-46} Q${x-24} ${y-14} ${x-14} ${y+22} Q${x-4} ${y+42} ${x+18} ${y+34} Z`,class:'sh'},g),1);
  put('launch',574,292,'l',(g,x,y)=>{ el('rect',{x:x-24,y:y-30,width:48,height:58,rx:9,fill:'none',stroke:'#f87171','stroke-width':3,'stroke-dasharray':'7 5'},g); el('circle',{cx:x,cy:y,r:16,class:'sh'},g); },1);
  put('b3',644,336,'r',shape.circ(16),1); put('b4',644,380,'r',shape.circ(16),1);
  const tog=up=>(g,x,y)=>{ el('rect',{x:x-17,y:y-24,width:34,height:48,rx:9,class:'sh'},g); el('path',{d:up?`M${x-8} ${y+5} L${x} ${y-8} L${x+8} ${y+5} Z`:`M${x-8} ${y-5} L${x} ${y+8} L${x+8} ${y-5} Z`,fill:'#e2e8f0','pointer-events':'none'},g); };
  [['t1','t2',420],['t3','t4',500],['t5','t6',700],['t7','t8',780]].forEach(([a,b,x])=>{ const sd=x<600?'l':'r'; put(a,x,858,sd,tog(true)); put(b,x,910,sd,tog(false)); });
  put('ma',574,908,'l',shape.circ(14)); put('mb',626,908,'r',shape.circ(14)); return o; })();
function drawAv(s,H0){ el('g',{class:'leads'},s);
  el('path',{d:'M372 720 Q600 640 828 720 Q872 850 866 1010 Q860 1070 780 1078 L420 1078 Q340 1070 334 1010 Q328 850 372 720 Z',fill:'#64748b',stroke:'#0b1220','stroke-width':3},s); el('ellipse',{cx:600,cy:738,rx:104,ry:44,fill:'#111827'},s);
  el('rect',{x:548,y:884,width:104,height:48,rx:24,fill:'#0f172a',stroke:'#cbd5e1','stroke-width':2},s); el('text',{x:600,y:872,'text-anchor':'middle',class:'bn',style:'fill:#e2e8f0'},s,'Mode switch');
  const h=el('g',{class:'jHandle'},s);
  el('path',{d:'M556 716 L552 600 L536 470 L534 300 Q540 250 604 246 Q668 250 674 300 L672 470 L650 600 L646 716 Z',fill:'#1f2937',stroke:'#0b1220','stroke-width':3},h); el('path',{d:'M508 668 Q600 706 700 668 Q694 716 604 728 Q514 716 508 668 Z',fill:'#273449',stroke:'#0b1220','stroke-width':3},h);
  const hat=el('g',{class:'ctl lab used','data-k':'jlook'},h); el('circle',{cx:640,cy:284,r:19,class:'sh'},hat); el('path',{d:'M640 272 V296 M628 284 H652',stroke:'#e2e8f0','stroke-width':3,'pointer-events':'none'},hat); nodes.jlook.lead=hat;
  for(const [k,x] of [['thL',560],['thR',640]]){ el('rect',{x:x-6,y:968,width:12,height:92,rx:6,fill:'#0b1220'},s); const g=el('g',{class:'ctl used','data-k':'j'+k},s); el('rect',{x:x-32,y:1036,width:64,height:22,rx:7,class:'sh lev','data-l':k},g); nodes['j'+k].lead=g; }
  el('text',{x:600,y:958,'text-anchor':'middle',class:'bn',style:'fill:#e2e8f0'},s,'Throttle levers');
  const flat=el('g',{},s); ctls=places().map(([id,name])=>Object.assign({k:spotKey(id),spot:id,name,m:isBtn(spotNow(id))},JAV[id]));
  for(const c of ctls){ const none=c.k[0]==='s', acts=none?[]:actionsOn('joy',c.m), g=el('g',{class:'ctl'+(none?'':' used'),'data-k':c.k},c.top?h:flat); c.draw(g,c.x,c.y); nodes[c.k]={ctl:g,acts}; }
  labels(s,ctls,'joy',1200,H0-10,290); }
function drawJoy(){ const jy=window.JOY, md=kindNow(), av=md==='av8r', farm=!jy||md==='farm'||av, W=1200, H0=av?1110:farm?1310:140, placed=farm?places().map(q=>spotNow(q[0])).filter(n=>n!=null):[];
  const raw=jy&&jy.raw()||(farm?0:32), rest=[]; for(let i=0;i<Math.min(40,raw);i++) if(!placed.includes(i)) rest.push(i);
  const cols=8, H=H0+(rest.length?40+Math.ceil(rest.length/cols)*92:0), s=svg(W,H);
  jaxNow().forEach(([k,nm,does],i)=>{ const x=6+(i%4)*299, Y=i<4?0:112, g=el('g',{class:'ctl lab used','data-k':'j'+k,transform:`translate(0 ${Y})`},s); el('rect',{x,y:6,width:291,height:104,rx:10},g);
    el('text',{x:x+14,y:34,class:'bn'},g,nm); el('text',{x:x+14,y:62,'font-size':20,'font-weight':700,fill:GC[k==='look'?'View':k[1]==='h'?'F/A-18':'Joystick']},g,does);
    el('rect',{x:x+14,y:82,width:263,height:14,rx:7,fill:'#0b1220'},g); el('rect',{x:x+141,y:77,width:8,height:24,rx:4,fill:'#60a5fa',class:'needle','data-c':x+141},g);
    nodes['j'+k]={ctl:g,lab:g,lead:null,acts:actionsOn('joy',b=>b.ax===k)}; });
  if(av) drawAv(s,H0); else if(farm){ el('g',{class:'leads'},s);
    el('path',{d:`M${px(262)} ${py(395)} Q${px(365)} ${py(372)} ${px(468)} ${py(395)} Q${px(508)} ${py(440)} ${px(516)} ${py(505)} Q${px(512)} ${py(545)} ${px(440)} ${py(556)} Q${px(365)} ${py(566)} ${px(290)} ${py(556)} Q${px(218)} ${py(545)} ${px(214)} ${py(505)} Q${px(222)} ${py(440)} ${px(262)} ${py(395)} Z`,fill:'#475569',stroke:'#0b1220','stroke-width':3},s);
    el('ellipse',{cx:px(365),cy:py(425),rx:84,ry:52,fill:'#111827'},s);
    const h=el('g',{class:'jHandle'},s);
    el('path',{d:`M${px(338)} ${py(385)} L${px(336)} ${py(330)} L${px(327)} ${py(260)} L${px(329)} ${py(158)} Q${px(334)} ${py(140)} ${px(365)} ${py(139)} Q${px(396)} ${py(140)} ${px(403)} ${py(158)} L${px(405)} ${py(260)} L${px(394)} ${py(330)} L${px(392)} ${py(385)} Z`,fill:'#1f2937',stroke:'#0b1220','stroke-width':3},h);
    el('path',{d:`M${px(303)} ${py(366)} Q${px(365)} ${py(392)} ${px(427)} ${py(366)} Q${px(425)} ${py(402)} ${px(365)} ${py(410)} Q${px(305)} ${py(402)} ${px(303)} ${py(366)} Z`,fill:'#273449',stroke:'#0b1220','stroke-width':3},h);
    el('text',{x:px(461),y:py(262),'text-anchor':'middle',class:'bn'},s,'Rockers in the'); el('text',{x:px(461),y:py(272),'text-anchor':'middle',class:'bn'},s,'other mode');
    const flat=el('g',{},s); ctls=jy.SPOTS.map(([id,name])=>Object.assign({k:spotKey(id),spot:id,name,m:isBtn(spotNow(id))},JAT[id]));
    for(const c of ctls){ const none=c.k[0]==='s', acts=none?[]:actionsOn('joy',c.m), g=el('g',{class:'ctl'+(none?'':' used'),'data-k':c.k},c.top?h:flat); c.draw(g,c.x,c.y); nodes[c.k]={ctl:g,acts}; }
    labels(s,ctls,'joy',W,H0-10,170); }
  if(rest.length){ el('text',{x:10,y:H0+18,'font-size':20,'font-weight':700},s,!farm?'Buttons: press one to see its number light up':placed.length?'Buttons without a place yet':'By number, until you press each button once');
    const w=(W-10)/cols; rest.forEach((i,q)=>{ const x=5+(q%cols)*w, y=H0+34+Math.floor(q/cols)*92, acts=actionsOn('joy',isBtn(i)), g=el('g',{class:'ctl'+(acts.length?' used':''),'data-k':'b'+i},s);
      el('rect',{x:x+3,y:y+3,width:w-6,height:84,rx:10,class:'sh'},g); el('text',{x:x+12,y:y+26,'font-size':17,'font-weight':700,fill:acts.length?'#fff':'#64748b'},g,String(i+1));
      acts.slice(0,2).forEach((a,j)=>{ const more=j===1&&acts.length>2, t=el('text',{x:x+12,y:y+49+j*22,'font-size':16,'font-weight':700,fill:GC[a.a.g]||'#e2e8f0'},g,nameOf(a.a)+(more?' +'+(acts.length-2):'')); if(t.textContent.length*8.8>w-22){ t.setAttribute('textLength',w-24); t.setAttribute('lengthAdjust','spacingAndGlyphs'); } });
      nodes['b'+i]={ctl:g,acts}; }); }
  return s; }
/* press each button once: the drawing points at a place, the next press is its number */
function learnStart(){ if(!window.JOY||!JOY.id()){ $('.cvInfo').textContent='Plug the stick in and press one of its buttons first'; return; }
  assign=null; sel=hover=null; learnt={n:0,map:{},msg:''}; JOY.learn(learnHit); render(); learnShow(); }
function learnHit(i){ if(!learnt) return; const S0=places(), dup=S0.find(q=>learnt.map[q[0]]===i);
  if(dup){ learnt.msg='That one is already "'+dup[1]+'". '; learnShow(); return; }
  learnt.map[S0[learnt.n][0]]=i; learnGo(1); }
function learnGo(d){ learnt.n=Math.max(0,learnt.n+d); learnt.msg=''; if(learnt.n>=places().length) return learnEnd(); if(d<0) delete learnt.map[places()[learnt.n][0]]; render(); learnShow(); }
function learnEnd(){ if(!learnt) return; const m=learnt.map; learnt=null; JOY.learn(null); JOY.setSpots(m); render(); const n=Object.keys(m).length; $('.cvInfo').textContent=n?n+' buttons learned. Press any of them to see it light up':'No buttons learned'; }
function learnShow(){ const q=places()[learnt.n], info=$('.cvInfo'), b=document.createElement('b'); info.innerHTML=''; b.textContent=(learnt.n+1)+' of '+places().length+': '+(/^m[ab]$/.test(q[0])&&kindNow()==='av8r'?'turn to ':'press ')+q[1];
  info.append(learnt.msg,b,/^x/.test(q[0])?' (switch the stick between Working and Driving mode first; skip if nothing happens)':''); 
  for(const [t,f] of [['Skip',()=>learnGo(1)],['Back',()=>learnGo(-1)],['Finish',learnEnd]]){ const e=document.createElement('button'); e.textContent=t; e.addEventListener('click',v=>{ v.stopPropagation(); f(); }); info.appendChild(e); }
  for(const k in nodes) for(const e of [nodes[k].ctl,nodes[k].lab,nodes[k].lead]) if(e) e.classList.toggle('hi',k===spotKey(q[0]));
  const at=nodes[spotKey(q[0])]; if(at&&at.ctl&&at.ctl.scrollIntoView) at.ctl.scrollIntoView({block:'center',inline:'nearest'}); }
/* its buttons can be changed: pick an action in the list, Change button, press the button */
let assign=null;
function learnStop(){ if(learnt){ const m=learnt.map; learnt=null; if(window.JOY){ JOY.learn(null); JOY.setSpots(m); } } }     /* leaving halfway keeps what was learned */
function joyTools(){ const d=document.createElement('div'); d.className='cvJoy';
  for(const [t,f] of [['Set up stick',()=>{ if(window.JOY&&JOY.setup()) close(); }],...(!window.JOY||kindNow()?[['Press each button',learnStart]]:[]),['Default buttons',()=>{ assign=null; if(window.JOY) JOY.reset(); render(); }],
    ...(window.JOY&&!JOY.id()?Object.keys(JOY.MODELS).map(k=>[(kindNow()===k?'✓ ':'')+JOY.MODELS[k].name,()=>{ JOY.shown=k; sel=hover=null; render(); }]):[])]){ const b=document.createElement('button'); b.textContent=t; b.addEventListener('click',f); d.appendChild(b); }
  return d; }
function joyChange(info,a){ if(tab!=='joy'||a.t==='axis'||!window.JOY||!JOY.id()) return;
  const add=(t,f)=>{ const b=document.createElement('button'); b.textContent=t; b.addEventListener('click',e=>{ e.stopPropagation(); f(); }); info.appendChild(b); };
  if(assign===a.id){ info.append(' · press a button on the stick now'); add('Cancel',()=>{ assign=null; paint(); }); return; }
  add('Change button',()=>{ assign=a.id; paint(); }); if((L.joy[a.id]||[]).length) add('Remove',()=>{ JOY.unbind(a.id); render(); }); }

/* keyboard: a US layout, 64 px a key unit; each bound key shows its action */
const KB=[[['Escape',1]],
  [['Backquote',1],...'1234567890'.split('').map(d=>['Digit'+d,1]),['Minus',1],['Equal',1],['Backspace',2]],
  [['Tab',1.5],...'QWERTYUIOP'.split('').map(c=>['Key'+c,1]),['BracketLeft',1],['BracketRight',1],['Backslash',1.5]],
  [['CapsLock',1.75],...'ASDFGHJKL'.split('').map(c=>['Key'+c,1]),['Semicolon',1],['Quote',1],['Enter',2.25]],
  [['ShiftLeft',2.25],...'ZXCVBNM'.split('').map(c=>['Key'+c,1]),['Comma',1],['Period',1],['Slash',1],['ShiftRight',2.75]],
  [['ControlLeft',1.25],['MetaLeft',1.25],['AltLeft',1.25],['Space',6.25],['AltRight',1.25],['MetaRight',1.25],['ContextMenu',1.25],['ControlRight',1.25]]];
function drawKeyboard(){ const U=64, W=Math.round(18.9*U), H=6*U+50, s=svg(W,H);
  const key=(code,x,y,w)=>{ const acts=actionsOn('keyboard',b=>b===code), g=el('g',{class:'ctl'+(acts.length?' used':''),'data-k':'k'+code},s);
    const r=el('rect',{x:x+3,y:y+3,width:w*U-6,height:U-6,rx:8,class:'sh'},g); if(acts.length) r.setAttribute('style',`stroke:${GC[acts[0].a.g]}`);
    const nm=code==='CapsLock'?'Caps':code==='MetaLeft'||code==='MetaRight'?'⊞':code==='ContextMenu'?'☰':C.keyName(code);
    el('text',{x:x+10,y:y+23,'font-size':16,fill:acts.length?'#fff':'#64748b','font-weight':600},g,nm);
    if(acts.length){ const t=acts.map(a=>SHORT[a.a.id]).join('/'), room=w*U-20, tt=el('text',{x:x+10,y:y+47,'font-size':14,'font-weight':700,fill:GC[acts[0].a.g]},g,t);
      if(t.length*8.2>room){ tt.setAttribute('textLength',room); tt.setAttribute('lengthAdjust','spacingAndGlyphs'); } }
    nodes['k'+code]={ctl:g,acts}; };
  KB.forEach((row,ri)=>{ let x=0; const y=ri*U+(ri?14:0); for(const [code,w] of row){ key(code,x,y,w); x+=w*U; } });
  const ax=15.4*U, y4=4*U+14, y5=5*U+14; key('ArrowUp',ax+U,y4,1); key('ArrowLeft',ax,y5,1); key('ArrowDown',ax+U,y5,1); key('ArrowRight',ax+2*U,y5,1);
  el('text',{x:0,y:H-6,class:'bn'},s,'Keys are where they sit on the keyboard, so they work the same on any layout');
  return s; }

/* ---------- the action list ---------- */
function drawList(){ const joy=tab==='joy', first=['Joystick','F/A-18','Getting around','View'];     /* the joystick's page: its own column, and what it is for on top */
  const cols=joy?[['joy',-1,'Joystick'],['keyboard',0,'Key']]:[['keyboard',0,'Key 1'],['keyboard',1,'Key 2'],['wheel',-1,'Wheel'],['pad',-1,'Controller']];
  const t=document.createElement('table'); const th=t.insertRow(); th.innerHTML='<th>Action</th>'+cols.map(([k,,n])=>`<th class="${k===tab?'cur':''}">${n}</th>`).join('');
  for(const grp of joy?first.concat(C.GROUPS.filter(g=>!first.includes(g))):C.GROUPS){ const acts=C.ACTIONS.filter(a=>a.g===grp&&(joy||grp!=='Joystick')); if(!acts.length) continue;
    const gr=t.insertRow(); gr.className='grp'; const gc=gr.insertCell(); gc.colSpan=cols.length+1; gc.innerHTML=`<i style="background:${GC[grp]||'#64748b'}"></i>`; gc.appendChild(document.createTextNode(grp));
    for(const a of acts){ const r=t.insertRow(); r.className='act'; r.dataset.id=a.id;
      const c0=r.insertCell(); c0.textContent=a.label; if(a.note){ const sm=document.createElement('small'); sm.textContent=a.note; c0.appendChild(sm); }
      for(const [k,idx] of cols){ const td=r.insertCell(); if(k===tab) td.className='cur'; let bs=(L[k]||{})[a.id]||[];
        if(k==='keyboard') bs=bs[idx]!=null?[bs[idx]]:[];
        if(!bs.length){ td.innerHTML='<span class="none">—</span>'; continue; }
        for(const b of bs){ const ch=document.createElement('span'); ch.className='chip'; ch.textContent=C.bindName(k,b); td.appendChild(ch); } } } }
  listEl.replaceChildren(t); }

/* ---------- highlighting ---------- */
// which controls on the current drawing an action uses
function ctlKeysFor(id){ const out=[], Lk=L[tab][id]||[];
  for(const b of Lk){ if(tab==='keyboard') out.push('k'+b);
    else if(b.b!=null) for(const i of [].concat(b.b)) out.push('b'+i);
    else if(b.shift!=null) out.push('b'+b.shift);
    else if(b.pedal) out.push('p'+b.pedal);
    else if(b.hat) out.push('hat');
    else if(b.ax) out.push('j'+b.ax);
    else if(b.axis!=null) out.push(tab==='pad'?(b.axis<2?'ls':'rs'):'steer'); }
  return out; }
function paint(){ if(learnt) return; const on=assign?{type:'act',id:assign}:hover||sel; let ks=new Set(), ids=new Set();
  if(on&&on.type==='act'){ ids.add(on.id); for(const k of ctlKeysFor(on.id)) ks.add(k); }
  if(on&&on.type==='ctl'){ ks.add(on.k); for(const x of (nodes[on.k]&&nodes[on.k].acts)||[]) ids.add(x.a.id); }
  for(const k in nodes){ const n=nodes[k], h=ks.has(k); for(const e of [n.ctl,n.lab,n.lead]) if(e) e.classList.toggle('hi',h); }
  for(const r of listEl.querySelectorAll('tr.act')) r.classList.toggle('hi',ids.has(r.dataset.id));
  const info=$('.cvInfo'); if(!info) return;
  if(on&&on.type==='ctl'){ const n=nodes[on.k], c=ctls.find(c=>c.k===on.k); const nm=c?c.name:tab==='joy'&&on.k.startsWith('j')?jaxNow().find(j=>'j'+j[0]===on.k)[1]:on.k.startsWith('k')?C.keyName(on.k.slice(1)):c&&c.spot?c.name:on.k.startsWith('b')?C.btnName(tab,+on.k.slice(1)):on.k==='steer'?'Wheel':on.k==='pclutch'?'Clutch pedal':on.k==='pbrake'?'Brake pedal':'Gas pedal';
    info.innerHTML=''; const b=document.createElement('b'); b.textContent=nm; info.append(b,document.createTextNode(n&&n.acts&&n.acts.length?' → '+n.acts.map(x=>x.a.label+(Array.isArray(x.b.b)?' (with '+x.b.b.filter(j=>'b'+j!==on.k).map(j=>C.btnName(tab,j)).join(', ')+')':'')).join(' · '):tab==='joy'&&on.k[0]==='s'?' → not learned yet: Press each button':' → not used')); }
  else if(on&&on.type==='act'){ const a=C.ACT[on.id]; info.innerHTML=''; const b=document.createElement('b'); b.textContent=a.label;
    const where=(L[tab][on.id]||[]).map(x=>C.bindName(tab,x)); info.append(b,document.createTextNode(where.length?' → '+where.join(' or '):' → nothing on the '+(tab==='keyboard'?'keyboard':tab==='wheel'?'wheel':tab==='joy'?'joystick':'controller')+' does this')); joyChange(info,a); }
  else info.textContent=' '; }
function wire(){ // pointer + touch on drawn controls, labels and rows
  for(const g of drawEl.querySelectorAll('[data-k]')){ const k=g.dataset.k;
    g.addEventListener('pointerenter',e=>{ if(e.pointerType==='mouse'){ hover={type:'ctl',k}; paint(); } });
    g.addEventListener('pointerleave',e=>{ if(e.pointerType==='mouse'){ hover=null; paint(); } });
    g.addEventListener('click',()=>{ sel=sel&&sel.type==='ctl'&&sel.k===k?null:{type:'ctl',k}; paint(); }); }
  for(const r of listEl.querySelectorAll('tr.act')){ const id=r.dataset.id;
    r.addEventListener('pointerenter',e=>{ if(e.pointerType==='mouse'){ hover={type:'act',id}; paint(); } });
    r.addEventListener('pointerleave',e=>{ if(e.pointerType==='mouse'){ hover=null; paint(); } });
    r.addEventListener('click',()=>{ sel=sel&&sel.type==='act'&&sel.id===id?null:{type:'act',id}; paint(); }); } }

function render(){ L=layouts(); nodes={}; ctls=[];
  drawEl.replaceChildren(); const info=document.createElement('div'); info.className='cvInfo'; info.textContent=' ';
  if(tab==='wheel'){ drawEl.append(drawWheel(),info,drawShifterPedals()); }
  else if(tab==='pad'){ drawEl.append(padTools(),drawPad(),info); }
  else if(tab==='joy'){ drawEl.append(joyTools(),info,drawJoy()); }
  else { drawEl.append(drawKeyboard(),info); }
  root.classList.toggle('kb',tab==='keyboard'); root.classList.toggle('joy',tab==='joy'); drawList(); wire(); paint();
  for(const b of root.querySelectorAll('.cvTabs button')){ b.classList.toggle('on',b.dataset.k===tab); b.setAttribute('aria-selected',b.dataset.k===tab); }
  const d=window.WHEEL&&WHEEL.device&&WHEEL.device();
  for(const b of root.querySelectorAll('.cvTabs button')) b.classList.toggle('conn',!!d&&d.kind===b.dataset.k||b.dataset.k==='joy'&&!!(window.JOY&&JOY.id())); }
for(const b of root.querySelectorAll('.cvTabs button')) b.addEventListener('click',()=>{ tab=b.dataset.k; learnStop(); sel=hover=assign=null; render(); });

/* ---------- live input ---------- */
const liveOn=new Set();
C.onLive((kind,code,down)=>{ if(!root.classList.contains('on')) return;
  if(learnt){ if(kind==='joy') return; if(code==='Escape') return; }
  if(assign&&kind==='joy'){ if(down){ const id=assign; assign=null; JOY.bind(id,code); sel={type:'act',id}; hover=null; render(); } return; }
  if(assign&&kind==='keyboard'&&code==='Escape') return;
  if(down&&kind!==tab&&!(kind==='keyboard'&&(code==='Escape'||code==='Tab'))){ tab=kind; sel=hover=assign=null; render(); }
  if(kind!==tab) return; const k=kind==='keyboard'?'k'+code:'b'+code, n=nodes[k];
  if(down) liveOn.add(k); else liveOn.delete(k);
  if(n) for(const e of [n.ctl,n.lab,n.lead]) if(e) e.classList.toggle('live',down);
  const ids=new Set(); for(const kk of liveOn) for(const x of (nodes[kk]&&nodes[kk].acts)||[]) ids.add(x.a.id);
  for(const r of listEl.querySelectorAll('tr.act')) r.classList.toggle('live',ids.has(r.dataset.id));
  if(down&&n){ hover=null; sel={type:'ctl',k}; paint(); } });
function tick(){ raf=requestAnimationFrame(tick); const lv=C.lives[tab]; if(!lv||lv.kind!==tab||performance.now()-lv.t>500) return;
  if(tab==='wheel'){ const ax=lv.axes, n=nodes.steer; if(n){ const nd=n.ctl.querySelector('.needle'); if(nd) nd.setAttribute('x',1117+Math.max(-1,Math.min(1,ax[0]||0))*47); }
    const cfg=window.WHEEL&&WHEEL.learned&&WHEEL.learned(lv.id)||{};
    for(const p of ['gas','brake']){ const q=cfg[p], nn=nodes['p'+p]; if(!nn) continue; let v=0; if(q&&ax[q.i]!==undefined) v=Math.max(0,Math.min(1,(ax[q.i]-q.rest)/(q.full-q.rest)));
      const f=nn.ctl.querySelector('.fill'); if(f){ f.setAttribute('height',v*142); f.setAttribute('y',236-v*142); } nn.ctl.classList.toggle('live',v>.05); }
    // the D-pad is one "hat" axis: the axis that rests outside -1…1
    if(hatI<0) hatI=ax.findIndex(v=>Math.abs(v)>1.05);
    const h=nodes.hat; if(h&&hatI>=0){ const v=ax[hatI], down=v>=-1.05&&v<=1.05; for(const e of [h.ctl,h.lab,h.lead]) if(e) e.classList.toggle('live',down); } }
  else if(tab==='joy'){ const a=JOY.axes(); if(!a) return; for(const [k] of jaxNow()){ const n=nodes['j'+k]; if(!n) continue; const th=k[1]==='h', v=k==='look'?a.lx:th?(a[k]||0)*2-1:a[k], mv=th?a[k]>.05:k==='look'?Math.hypot(a.lx,a.ly)>.25:Math.abs(v)>.2;
      const nd=n.lab.querySelector('.needle'); nd.setAttribute('x',+nd.dataset.c+v*124); for(const e of [n.ctl]) e.classList.toggle('live',mv); if(th){ const l=drawEl.querySelector('[data-l='+k+']'); if(l) l.setAttribute('y',1036-(a[k]||0)*66); } }
    const h=drawEl.querySelector('.jHandle'); if(h) h.setAttribute('transform',`rotate(${(a.x*7).toFixed(1)} ${px(365)} ${kindNow()==='av8r'?720:py(400)}) translate(0 ${(-a.y*8).toFixed(1)})`); }
  else if(tab==='pad'){ const ax=lv.axes; for(const [k,i] of [['ls',0],['rs',2]]){ const n=nodes[k]; if(!n) continue; const mv=Math.hypot(ax[i]||0,ax[i+1]||0)>.25; for(const e of [n.ctl,n.lab,n.lead]) if(e) e.classList.toggle('live',mv); } } }

/* ---------- open / close ---------- */
function open(t){ const d=window.WHEEL&&WHEEL.device&&WHEEL.device(); const m=typeof mode==='undefined'?'':mode, jy=window.JOY&&JOY.id();
  tab=t||(jy&&(!d||m==='walk'||m==='glider'||m==='jet')?'joy':d?d.kind:'keyboard'); sel=hover=assign=null; hatI=-1; liveOn.clear();
  root.classList.add('on'); C.paused=true; render(); cancelAnimationFrame(raf); raf=requestAnimationFrame(tick);
  const sp=document.getElementById('settings'); if(sp) sp.classList.remove('on'); const gr=document.getElementById('gear'); if(gr) gr.classList.remove('on'); }
function close(){ learnStop(); root.classList.remove('on'); C.paused=false; cancelAnimationFrame(raf); }
const toggle=()=>root.classList.contains('on')?close():open();
$('.cvX').addEventListener('click',close);
addEventListener('keydown',e=>{ if(root.classList.contains('on')&&e.code==='Escape'){ if(learnt) learnEnd(); else if(assign){ assign=null; paint(); } else close(); } });
addEventListener('gamepadconnected',()=>{ if(root.classList.contains('on')&&!learnt) render(); }); addEventListener('gamepaddisconnected',()=>{ if(root.classList.contains('on')){ learnStop(); render(); } });
window.CTRLVIEW={open,close,toggle,learn:learnStart};

/* ⚙️ → Driving → Controls row: only where there's a keyboard, mouse or controller (not a phone on its own) */
const row=document.getElementById('ctrlRow'), btn=document.getElementById('ctrlBtn');
const showRow=()=>{ if(row) row.style.display=''; };
try{ if(matchMedia('(any-pointer: fine)').matches) showRow(); }catch(e){}
addEventListener('keydown',showRow,{once:true}); addEventListener('gamepadconnected',showRow);
try{ if([...navigator.getGamepads()].some(Boolean)) showRow(); }catch(e){}
if(btn) btn.addEventListener('click',e=>{ e.stopPropagation(); open(); });
})();
