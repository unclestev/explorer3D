/* What you bought, in your hands and in the car (owner 2026-12-23: "ability to buy items that can be placed in bags or drink holders and
   placed in the car"; the first version, one thing at a time, was part of js/enh/shops.js).
   The rules (what fits in two hands, what goes where in a car) are in js/enh/shopcore.js, the shapes in js/enh/shopfit.js.
   On foot: a drink or cone in the right hand, a bag or drink carrier by its handle. What you eat or sip comes to the right hand for it.
   In the car: drinks stand in the cup holders, the rest in a carrier and a bag on the passenger seat. Tap a cup to sip; tap the bag or the
   carrier for the list. 3 = sip or eat (js/enh/controls.js). Kept over a reload (localStorage ydCarry).
   A new car needs a row in HOLDERS if it has cup holders and one in SEAT if it has a passenger seat.
   window.CARRY = {list, add, holding, sip, toss, open, HOLDERS, SEAT, well} */
(()=>{
'use strict';
const C=window.SHOPCORE, KEY='ydCarry', clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), mix=(a,b,t)=>a+(b-a)*t, ease=t=>{ t=clamp(t,0,1); return t*t*(3-2*t); };
const UP=new THREE.Vector3(0,1,0), V1=new THREE.Vector3();
const H={list:[],sel:null,sip:0,took:false,fp:null,cab:null,car:null,re:true,told:'',mn:0,tk:0}, low=it=>it.trash?C.empty(it):it.m.n.toLowerCase(), ready=it=>!it.trash&&!it.un&&!it.till&&!it.m.dry, eats=it=>it.hold!=='cup'&&it.hold!=='glass';
try{ const a=JSON.parse(localStorage.getItem(KEY)||'[]'); if(Array.isArray(a)) for(const o of a.slice(0,12)){ const it=C.thaw(o); if(it&&!C.room(H.list,it)) H.list.push(it); } }catch(e){}
const save=()=>{ try{ if(H.list.length) localStorage.setItem(KEY,JSON.stringify(H.list.map(C.freeze))); else localStorage.removeItem(KEY); }catch(e){} };
const say=(t,ms)=>{ if(typeof toast==='function') toast(t,ms||2200); };
function changed(){ save(); H.re=true; draw(); dirty=true; }
/* the one you'd sip or eat next: what you picked, else the first thing in your hands */
const cur=()=>{ if(H.sel&&H.list.includes(H.sel)&&!H.sel.till) return H.sel; const T=C.things(H.list).flatMap(t=>t.its); return T.find(ready)||T[0]||null; };
function add(its){ let n=0; for(const it of its) if(!C.room(H.list,it)){ H.list.push(it); n++; } H.list=C.tidy(H.list); H.sip=0; changed(); return n; }
/* eating at a table where you order at the counter (js/enh/shopseat.js): tray() = you carry one, tray(on,pal); at(f) = in your seat, f takes the bite */
function tray(on,pal){ if(on===undefined) return !!H.tray; if(!!on===!!H.tray) return !!on; H.tray=on?{pal}:null; H.slots=H.list.slice(); H.sip=0; H.re=true; draw(); dirty=true; return !!on; }
/* everything that has a place on the tray or table, also what is eaten: the rest doesn't move over */
const slots=fresh=>{ if(fresh||!H.slots) H.slots=[]; for(const i of H.list) if(!H.slots.includes(i)) H.slots.push(i); return H.slots; };
/* things from a shop's shelves (js/enh/storelife.js): not paid for yet (un), on the counter (till); back(L) = they go back on the shelf */
const back=L=>{ H.list=H.list.filter(i=>!L.includes(i)); if(L.includes(H.sel)) H.sel=null; H.sip=0; changed(); };
function drop(it){ const i=H.list.indexOf(it); if(i>=0) H.list.splice(i,1); if(H.sel===it) H.sel=null; H.sip=0; changed(); }
/* the last bite or sip: what it came in is trash now, and stays in your hand (or on your tray) until you throw it out */
function spent(it){ if(!H.list.includes(it)||!C.spend(it)) return drop(it); if(H.sel===it) H.sel=null; H.sip=0; H.list=C.tidy(H.list); changed(); }
/* into a trash can (js/enh/shopseat.js): your hand goes down to it, then the empties are gone, the tray too. now = without the gesture */
const trash=()=>H.list.filter(i=>i.trash), litter=now=>{ if(now){ H.put=0; if(trash().length) back(trash()); return true; } if(H.put>0||!H.tray&&!trash().length) return false; H.put=.75; dirty=true; return true; };
function putTick(dt){ if(!(H.put>0)) return false; H.put-=dt; if(H.put<=0){ H.put=0; tray(false); back(trash()); const P=window.PLAY; if(P&&P.noise) try{ P.noise(.16,.12,1500,1); }catch(e){} } return true; }
const putK=(all)=>H.put>0&&all?ease((.75-H.put)/.6):0;
function sip(it){ if(H.at) return H.at(it); it=it&&it.hold?it:cur(); if(!it||H.sip>0||mode!=='walk'&&mode!=='car') return false; if(it.un){ say('You haven\'t paid for your '+low(it)+' yet.'); return false; } if(it.trash){ say('That is empty.'); return false; } if(it.m.dry){ say('Your '+low(it)+' is for at home.'); return false; } H.sel=it; H.sip=mode==='car'?.7:1.7; H.took=false; draw(); dirty=true; return true; }
function toss(it){ it=it&&it.hold?it:cur(); if(!it||it.till) return false; const n=low(it); if(it.un){ back([it]); say('You put the '+n+' back.',1800); return true; } drop(it); say('Threw away your '+n+'.',1800); return true; }
/* at a bar (js/enh/barlife.js): a sip or bite of what stands in front of you, in your hand only for that; table(on): your own things are put
   down while you sit */
function taste(it,bite,then){ if(H.sip>0||mode!=='walk') return false; H.g={it,bite,then}; H.sel=it; H.sip=1.7; H.took=false; dirty=true; return true; }
function table(on){ if(!on&&H.g){ const f=H.g.then; H.g=null; H.sip=0; f(); } if(H.table!==!!on){ H.table=!!on; draw(); dirty=true; } }
function sipTick(dt){ if(!(H.sip>0)) return false; const it=H.sel; if(!it||!H.list.includes(it)&&!(H.g&&H.g.it===it)){ H.sip=0; return true; } H.sip-=dt;
  if(!H.took&&H.sip<.75){ H.took=true; it.left=Math.max(0,it.left-1/(it.hold==='glass'?8:it.hold==='cup'?6+it.size*2:it.hold==='box'?8:5)); const P=window.PLAY; if(P&&P.noise) try{ eats(it)?P.noise(.12,.1,1900,1):P.noise(.32,.07,2600,2); }catch(e){} changed(); }
  if(H.sip<=0&&H.g){ const f=H.g.then; H.g=null; H.sip=0; H.sel=null; f(); return true; }
  if(H.sip<=0){ H.sip=0; if(it.left<.02){ const n=low(it); spent(it); say('That was the last of your '+n+'.'); } } return true; }
/* 0 at rest, 1 at your mouth */
const sipK=()=>H.sip>0?ease(Math.min((1.7-H.sip)/.5,H.sip/.45)):0, tilt=it=>it.hold==='glass'||it.here&&it.m.glass?.45+.55*(1-it.left):it.hold==='cup'?(it.m.hot?.75:.3):it.hold==='bag'?.5:.35;

/* ---------- the chip (on foot) and the list ---------- */
const css=document.createElement('style'); css.textContent=`#shopChip{position:fixed;left:12px;bottom:calc(var(--sb,10px) + var(--ctl-h,120px) + var(--gap,10px) + var(--up,0px));z-index:32;display:none;align-items:center;gap:7px;padding:6px 7px;border-radius:14px;background:rgba(20,24,32,.88);color:#fff;font:600 14px system-ui,sans-serif;box-shadow:0 3px 10px rgba(0,0,0,.4)}
#shopChip button,#carryList button{font:600 14px system-ui,sans-serif;min-height:44px;min-width:44px;padding:0 12px;border:0;border-radius:10px;background:#3b4453;color:#fff;touch-action:manipulation;cursor:pointer}
#shopChip .w{max-width:34vw;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#carryList{position:fixed;left:50%;bottom:calc(var(--sb,10px) + 4px);transform:translateX(-50%);z-index:60;width:min(460px,94vw);max-height:min(62vh,560px);overflow:auto;display:none;box-sizing:border-box;padding:14px;border-radius:18px;background:rgba(24,22,24,.94);color:#fbf6ee;font:500 15px/1.3 system-ui,sans-serif;box-shadow:0 18px 50px rgba(0,0,0,.5);touch-action:pan-y}
#carryList .hd,#carryList .it{display:flex;align-items:center;gap:8px}#carryList .hd b{flex:1;font:700 18px Georgia,serif}#carryList .it{margin-top:8px}#carryList .it span{flex:1;min-width:0}#carryList .it i{display:block;height:4px;border-radius:2px;margin-top:5px;background:linear-gradient(90deg,#f0b767 var(--l),#4a4446 var(--l))}
@media(max-width:600px){#shopChip .w span{display:none}}`; document.head.appendChild(css);
const mkEl=(t,id)=>{ const e=document.createElement(t); if(id) e.id=id; return e; }, chip=mkEl('div','shopChip'), box=mkEl('div','carryList'); document.body.append(chip,box);
for(const e of [chip,box]) for(const n of ['pointerdown','touchstart','wheel']) e.addEventListener(n,ev=>ev.stopPropagation(),{passive:true});
const btn=(t,f,l)=>{ const e=mkEl('button'); e.textContent=t; e.setAttribute('aria-label',l||t); e.onclick=()=>{ e.blur(); f(); }; return e; };
let open=false; const cap=t=>t.charAt(0).toUpperCase()+t.slice(1);
/* a wide button in the middle (js/enh/playkit.js) would lie over it: then it sits above that */
let upT=0, up=0; function clear(dt){ if((upT-=dt)>0||chip.style.display==='none') return; upT=.2; const bar=document.getElementById('playBar'), a=chip.getBoundingClientRect(); let u=0; if(bar) for(const b of document.querySelectorAll('#playBar button,#playBar #playHud,#lightSw button')){ const r=b.getBoundingClientRect(); if(r.width&&r.left<a.right+6&&r.right>a.left&&r.top<innerHeight-10) u=Math.max(u,(parseFloat(getComputedStyle(chip).bottom)-up)*-1+innerHeight-r.top+8); } u=Math.round(Math.max(0,u)); if(u!==up){ up=u; chip.style.setProperty('--up',u+'px'); } }
function draw(){ const it=cur(), n=H.list.length; chip.style.display=it&&mode==='walk'&&!H.table?'flex':'none'; if(!n) open=false; box.style.display=open?'block':'none'; if(!it) return;
  const nm=it.trash?cap(C.empty(it)):it.m.n, k=it.m.i+nm+n+(it.un?'u':''); if(chip.dataset.k!==k){ chip.dataset.k=k; chip.textContent=''; const w=btn('',()=>show(true),'What you carry: '+n+(n===1?' thing':' things')), s=mkEl('span'); w.className='w'; w.append(it.m.i); s.textContent=' '+nm; w.append(s,n>1?' +'+(n-1):''); chip.append(w); if(ready(it)) chip.append(btn(eats(it)?'Eat':'Sip',()=>sip())); if(n===1) chip.append(it.un?btn('Put back',()=>toss()):btn('🗑',()=>toss(),'Throw away')); }
  if(open){ box.textContent=''; const hd=mkEl('div'), b=mkEl('b'); hd.className='hd'; b.textContent=H.list.some(i=>i.un)?'What you have':'What you bought'; hd.append(b,btn('Close',()=>show(false))); box.append(hd);
    for(const q of H.list.filter(i=>!i.till)){ const r=mkEl('div'), s=mkEl('span'), l=mkEl('i'), t=C.label(q); r.className='it'; s.textContent=q.m.i+' '+t.charAt(0).toUpperCase()+t.slice(1); l.style.setProperty('--l',Math.round(q.left*100)+'%'); if(!q.un&&!q.trash) s.append(l); r.append(s); if(ready(q)) r.append(btn(eats(q)?'Eat':'Sip',()=>sip(q),(eats(q)?'Eat ':'Sip ')+t)); r.append(q.un?btn('Put back',()=>toss(q),'Put back '+t):btn('🗑',()=>toss(q),'Throw away '+t)); box.append(r); } } }
function show(on){ open=!!on&&H.list.length>0; draw(); return open; }

/* ---------- in your hands ---------- */
const free=m=>{ if(!m) return; if(m.parent) m.parent.remove(m); m.traverse(o=>{ if(o.geometry) o.geometry.dispose(); }); };
const MESH=new Map(), IDS=new WeakMap(); let ids=0; const idOf=i=>{ if(!IDS.has(i)) IDS.set(i,++ids); return IDS.get(i)+':'+i.left.toFixed(3); };
function meshOf(t,use){ const k=t.k+t.its.map(idOf).join(); let m=MESH.get(k); if(!m){ m=t.k==='bite'?SHOPBAR.bite(t.its[0]):t.k==='tray'?SHOPFAST.tray(slots(),H.tray&&H.tray.pal,false,t.its):SHOPFIT.thing(t); m.traverse(o=>{ if(!o.isMesh) return; o.frustumCulled=false; o.renderOrder=/clear|glass/.test(o.name)?14:13; o.onBeforeRender=WALK.nearOn; o.onAfterRender=WALK.nearOff; }); MESH.set(k,m); } use.add(k); return m; }
const sweep=use=>{ for(const [k,m] of MESH) if(!use.has(k)){ free(m); MESH.delete(k); } };
/* which thing is in which hand: {R,L,up,sling}. A kind of thing stays in the hand that took it, also when the bag gets down to its last cookie.
   What you sip or eat goes up in the hand that holds it (up); out of a bag or carrier, that hand takes it and the rest slides to the crook
   of its arm (sling) */
const kind=t=>t.its[0].un&&(t.k==='basket'||!C.fits(t.its[0])||t.its[0].m.seal)?'basket':t.its[0].m.seal?'bag':C.fits(t.its[0])?'cup':t.its[0].hold, SIDE={};
function hands(){ const T=C.things(H.list), it=H.sip>0?H.sel:null, o={R:null,L:null,up:null,sling:null}; if(H.table){ if(H.g&&H.sip>0){ o.R={k:H.g.bite?'bite':'one',its:[H.g.it]}; o.up='R'; } for(const i of H.list) if(i.hold==='cone'&&!(H.g&&H.g.it===i)) o[o.R?'L':'R']={k:'one',its:[i]}; return o; }
  if(H.tray){ if(it){ o.R={k:'one',its:[it]}; o.up='R'; } o.tray={k:'tray',its:H.list.filter(i=>i!==it)}; return o; } for(const k in SIDE) if(!T.some(t=>kind(t)===k)) delete SIDE[k];
  for(const t of T){ const k=kind(t); if(!SIDE[k]) SIDE[k]=Object.values(SIDE).includes('R')?'L':'R'; o[SIDE[k]]=t; }
  for(const s of ['R','L']) if(it&&o[s]&&o[s].its.includes(it)){ o.up=s; if(o[s].k!=='one'){ o.sling={k:o[s].k,its:o[s].k==='box'?o[s].its:o[s].its.filter(i=>i!==it)}; o[s]={k:'one',its:[it]}; } }
  return o; }
const upright=(m,at,al)=>{ if(m.userData.flat){ m.rotation.set(0,0,0); m.position.set(at[0]-Math.sign(at[0])*.07,at[1]-FLAT+.012,at[2]-.05); }   /* pizzas lie on the open hand */
  else if(m.userData.hang){ m.quaternion.setFromAxisAngle(UP,m.userData.top<.21&&m.userData.gy>.22?0:Math.PI/2); m.position.set(at[0],at[1]-m.userData.gy,at[2]); }
  else { m.quaternion.setFromUnitVectors(UP,V1.set(al[0],al[1],al[2]).normalize()); m.position.set(at[0],at[1],at[2]).addScaledVector(V1,-m.userData.gy); } };
const FLAT=.09;                                       /* how round an open hand is */
const hideFp=()=>{ if(H.fp) H.fp.group.visible=false; };
let last='';
function onFoot(dt,mv){ const W=WALK.state, who=WALK.person, wet=W.medium==='swim', busy=window.PLAY&&PLAY.busy&&PLAY.busy(), body=who.visible, off=wet||busy, use=new Set(), k=sipK(), t=performance.now()/1000, bob=Math.min(1,Math.abs(W.gv||0)/1.6), ph=W.phase||0;
  const st=(body?'b':'f')+(off?'x':''); if(st!==last){ last=st; mv=true; } if(off){ hideFp(); for(const m of MESH.values()) m.visible=false; return mv; }
  const {R,L,up,sling,tray:TR}=hands(), h=who.userData&&who.userData.fig?1.78*who.userData.fig.scale.x*(who.userData.met?who.userData.met.h/1.78:1):1.75;
  if(!body){ if(!H.fp){ H.fp=PEOPLE.fpArms(); H.fp.group.renderOrder=13; scene.add(H.fp.group); mv=true; } const G=H.fp.group; G.visible=true; G.position.copy(camera.position); G.quaternion.copy(camera.quaternion); G.scale.setScalar(who.scale.x); G.updateMatrixWorld(true); }
  else hideFp();
  for(const [th,side] of [[R,'R'],[L,'L']]){ const sx=side==='L'?-1:1; if(!th){ if(!body&&H.fp&&!TR) H.fp[side].show(false); continue; }
    const m=meshOf(th,use), U=m.userData, hang=!!U.hang, flat=!!U.flat, q=side===up?k:0, lo=side===up&&sling?.8:0, food=eats(th.its[0]),   /* food stops a little further out, or you'd never see it */ a=q*tilt(th.its[0]), d=U.top-U.gy, tall=Math.min(.16,Math.max(0,d-.16)); let at, al, g;   /* a bunch of flowers or a lamp is held lower, so you see past it */
    if(body){ at=hang?[sx*.25,h*.445+.01*bob*Math.sin(ph*2),-.05-sx*.05*bob*Math.sin(ph)]:[mix(sx*.25,.02,q),mix(h*(.585-.1*lo)+.012*bob*Math.sin(ph*2),h*.925-.085-Math.cos(a)*d,q),mix(-.31,-.15-Math.sin(a)*d,q)]; al=hang?[0,0,-1]:[0,Math.cos(a),Math.sin(a)]; if(flat){ at=[sx*.17,h*.58+.01*bob*Math.sin(ph*2),-.33]; al=[sx,0,0]; } at[1]+=W.sitY||0; { const z=putK(th.its.every(i=>i.trash)); if(z) at=[at[0]*(1-.4*z),at[1]+(h*.5-at[1])*z,at[2]-.2*z]; }   /* sitting: your mouth is lower */
      g=PEOPLE.arm(who,side,Object.assign({at,along:al,r:flat?FLAT:U.r},hang?{palm:[-sx,0,0]}:flat?{palm:[0,1,0]}:{})); if(m.parent!==who) who.add(m); }
    else { at=hang?[sx*.24+.006*bob*Math.sin(ph),-.155+.008*bob*Math.cos(ph*2),-.47]:[mix(sx*.115+.006*bob*Math.sin(ph),food?sx*.03:.01,q),mix(-.155-.12*lo-tall+.008*bob*Math.cos(ph*2)+.0015*Math.sin(t*1.6),(food?-.075:-.115)-Math.cos(a)*d,q),mix(-.43,(food?-.27:-.17)-Math.sin(a)*d,q)]; al=hang?[0,0,-1]:[mix(-sx*.05,0,q),Math.cos(a),Math.sin(a)]; if(flat){ at=[sx*.15,-.2+.006*bob*Math.cos(ph*2),-.5]; al=[sx,0,0]; } const r=flat?FLAT:U.r, z=putK(th.its.every(i=>i.trash)); if(z) at=[at[0]*(1-.4*z),at[1]-.42*z,at[2]-.22*z];
      H.fp[side].show(true); g=H.fp[side].grip(at,al,flat?[0,1,0]:hang?[-sx,0,0]:[-sx,0,-.35],[sx*.42,-.62,-.05],r,PEOPLE.cupFold(r)); if(m.parent!==H.fp.group) H.fp.group.add(m); }
    m.visible=!!g; if(g) upright(m,g,al);
    if(side===up&&sling){ const c=meshOf(sling,use), par=body?who:H.fp.group; if(c.parent!==par) par.add(c); c.visible=true; if(sling.k==='box'){ c.rotation.set(0,0,0); c.position.set(...(body?[sx*-.1,h*.52,-.36]:[sx*-.12,-.4,-.55])); } else upright(c,body?[sx*.27,h*.6,-.07]:[sx*.34,-.4,-.2],[0,1,0]); } }
  if(TR){ /* in both hands; while you take a bite the left one has it */ const m=meshOf(TR,use), U=m.userData, x0=body?0:R?-.1:0, z=putK(true); let g=null;
    for(const s of R?['L']:['L','R']){ const sx=s==='L'?-1:1, by=.006*bob*Math.cos(ph*2), q=body?PEOPLE.arm(who,s,{at:[sx*U.half,h*.6+by*2+.06*z,-.36-.16*z],along:[0,0,-1],r:U.r,palm:[-sx,0,0]}):(H.fp[s].show(true),H.fp[s].grip([x0+sx*U.half,-.25+by-.4*z,-.5-.2*z],[0,0,-1],[-sx,0,0],[sx*.42,-.62,-.05],U.r,PEOPLE.cupFold(U.r))); if(s==='L') g=q; }
    const par=body?who:H.fp.group; if(m.parent!==par) par.add(m); m.visible=!!g; if(g){ m.rotation.set(body?0:.12,0,0); m.position.set(g[0]+U.half,g[1]-U.gy,g[2]); } }
  if(!body) H.fp.rig.traverse(o=>{ if(!o.isMesh) return; if(o.onBeforeRender!==WALK.nearOn){ o.onBeforeRender=WALK.nearOn; o.onAfterRender=WALK.nearOff; } o.renderOrder=12; });
  if(!body) for(const s of ['R','L']) if(!(s==='R'?R:L||TR)&&!(TR&&!R)) H.fp[s].set([(s==='L'?-1:1)*.3,-.95,.15]);
  sweep(use); return mv; }

/* ---------- in the car ---------- the cup holders of each cabin, [x, z, how far the cup sinks] in the cabin's metres (js/enh/cockpit.js),
   measured from above; the height is found by feeling down. Most wells are only painted, so the cup is let down through the panel; the
   Model Y's and Raptor's are real. */
const XPH=[[.056,-.2,.045],[-.056,-.2,.045]], EXH=[[0,-.464,.045],[0,-.364,.045]], EPH=[[.055,-.255,.045],[.055,-.17,.045]];
const HOLDERS={ explorer:[[.064,-.590,.045],[.064,-.500,.045]], explorerxlt:EXH, explorerxltv2:EXH, suv3:EXH, explorerphoto:EPH, golfcart:EPH, raptor:[[.072,-.208,-.02],[-.078,-.208,-.02]], escalade:[[.092,-.5,.035],[.091,-.405,.035]],
  navi23:[[.064,-.105,.045],[-.064,-.105,.045]], modely:[[.046,-.1,0],[-.046,-.1,0]], modelx:[[.07,-.235,.03],[-.07,-.225,.03]], expedition:XPH, snowplow:XPH };
/* a clear spot on the passenger seat's cushion, [x, z], measured in every cabin (2026-12-23); its height and slope are felt for. Not here:
   vehicles with one seat, where you keep hold of your things */
const SEAT={ explorer:[.49,-.33], explorerxlt:[.5,-.33], explorerxltv2:[.5,-.33], suv3:[.5,-.33], explorerphoto:[.38,-.08], raptor:[.46,-.5], escalade:[.44,-.25], navigator:[.38,-.03], navi19:[.46,-.14], navi23:[.47,-.08], aviator:[.42,-.31],
  javelin3d2:[.38,.05], muscle70:[.38,.05], modely:[.37,.14], modelx:[.54,-.25], timemachine:[.4,.02], expedition:[.42,-.03], snowplow:[.42,-.03], garbage:[.74,-.17], garbage2:[.74,-.17], garbagetruck:[.74,-.17], golfcart:[.38,.05] };
const meshes=G=>{ let n=0; G.traverse(o=>{ if(o.isMesh) n++; }); return n; }, mine=o=>{ for(;o;o=o.parent) if(o===H.car) return true; return false; };
function clearCar(){ free(H.car); H.car=null; H.cab=null; }
function inCar(){ hideFp(); for(const m of MESH.values()) m.visible=false; const K=window.COCKPIT, cab=K&&K.cab; if(!cab||!cab.G) return false; hookTap(); { const t=!!(window.RIDE&&RIDE.taken&&RIDE.taken()); if(t!==!!H.sat){ H.sat=t; H.re=true; } }   /* somebody sits there: you keep hold of your bag */
  if(cab===H.cab&&!H.re){ if((H.tk++)%30) return false; const k=meshes(cab.G)-(H.car?meshes(H.car):0); if(k===H.mn) return false; }   /* the cabin's own file came in: feel for the holders again */
  clearCar(); H.cab=cab; H.re=false; H.mn=meshes(cab.G); const hl=HOLDERS[cab.key]||[], s=H.sat?null:SEAT[cab.key], q=C.inCar(H.list,hl.length,!!s), G=new THREE.Group(); G.name='carried';
  const put=(m,x,y,z,ry,tap)=>{ m.position.set(x,y,z); m.rotation.y=ry; m.userData.tap=tap; m.traverse(o=>{ if(o.isMesh) o.renderOrder=/clear/.test(o.name)?6:4; }); G.add(m); };
  q.holders.forEach((it,i)=>{ const [x,z,d]=hl[i]; put(SHOPFIT.item(it),x,well(cab,x,z)-d,z,.5,it); });
  const two=q.carrier.length&&q.bag.length, seat=(m,dx,ry,up)=>{ const x=s[0]+dx, y0=cab.P.eye[1]-.1, a=well(cab,x,s[1]-.08,undefined,y0), b=well(cab,x,s[1]+.08,undefined,y0), t=clamp(Math.atan2(a-b,.16),-.05,.24), h=Math.max((a+b)/2,well(cab,x,s[1],undefined,y0)); put(m,x,h+(up||0),s[1],ry,'list'); m.rotation.order='XYZ'; m.rotation.x=t; };   /* it leans back with the cushion */
  let up=0; if(q.box.length){ const m=SHOPFIT.thing({k:'box',its:q.box}); up=m.userData.top; seat(m,0,.06); }                /* pizzas lie flat, the rest stands on them */
  if(q.carrier.length) seat(SHOPFIT.carrier(q.carrier),two?-.12:0,.1,up); if(q.bag.length) seat(q.bag.length>1?SHOPFIT.bag(q.bag):SHOPFIT.item(q.bag[0]),two?.13:0,-.25,up);
  H.car=G; cab.G.add(G);
  const names=H.list.map(low).join(); if(H.told!==cab.key+names){ const was=H.told; H.told=cab.key+names; if(!was.startsWith(cab.key)) tell(q); } dirty=true; return true; }
function tell(q){ const n=L=>L.length===1?'your '+low(L[0]):L.length+(L.every(C.fits)?' drinks':' things'), P=[]; if(q.holders.length) P.push(n(q.holders)+(q.holders.length>1?' are in the cup holders':' is in the cup holder'));
  const s=q.carrier.concat(q.bag,q.box); if(s.length) P.push(n(s)+(s.length>1?' are':' is')+' on the passenger seat'); if(q.kept.length) P.push('you keep hold of '+n(q.kept)); const t=P.join(', '); if(t) say(t.charAt(0).toUpperCase()+t.slice(1)+'.',3000); }
/* the floor of the holder: the highest thing under the cup's middle */
function well(cab,x,z,miss,from){ cab.G.updateWorldMatrix(true,true); const o=cab.G.localToWorld(new THREE.Vector3(x,from||1.25,z)), b=cab.G.localToWorld(new THREE.Vector3(x,0,z)), R=new THREE.Raycaster(o,b.sub(o).normalize()), h=R.intersectObject(cab.G,true).find(q=>q.object.visible&&!mine(q.object)); return h?cab.G.worldToLocal(h.point.clone()).y+.002:miss===undefined?.6:miss; }
/* tap a cup: a sip. Tap the bag or the carrier: the list */
function hookTap(){ const K=window.COCKPIT; if(!K||!K.tapKey||K.tapKey.shop) return; const f=K.tapKey, g=function(e){ try{ if(H.car&&K.cab&&mode==='car'&&e&&e.clientX!=null){ const r=new THREE.Raycaster(), cam=K.cab.cam; cam.updateMatrixWorld(); r.setFromCamera(new THREE.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),cam); const h=r.intersectObject(H.car,true)[0];
      if(h){ let o=h.object; while(o&&!o.userData.tap&&!o.userData.it) o=o.parent; const it=o&&(o.userData.it||o.userData.tap); if(it){ it==='list'?show(true):o.parent!==H.car?show(true):sip(it); return true; } } } }catch(err){} return f.apply(this,arguments); }; g.shop=true; K.tapKey=g; }

FRAME_HOOKS.push(function carryFrame(dt){ dt=Math.min(dt||.016,.05); try{ clear(dt);
    if(!H.list.length&&!H.g&&!H.tray){ if(MESH.size||H.car||H.fp&&H.fp.group.visible){ sweep(new Set()); clearCar(); hideFp(); H.told=''; return true; } return false; }
    if(!window.SHOPFIT||!window.WALK||!window.PEOPLE) return false; const mv=[sipTick(dt),putTick(dt)].some(Boolean); if(!H.list.length&&!H.g&&!H.tray) return true;
    if(mode==='car') return inCar()||mv; if(H.car) clearCar(); if(mode!=='walk'){ hideFp(); for(const m of MESH.values()) m.visible=false; return mv; }
    return onFoot(dt,mv); }catch(e){ if(!H.warned){ H.warned=true; console.warn('carry',e); } return false; } });
const pm=window.onModeChange; window.onModeChange=(m,was)=>{ if(pm) pm(m,was); H.sip=0; H.put=0; if(m!=='walk') tray(false); if(m!=='car') H.told=''; show(false); };
draw();
window.CARRY={get list(){ return H.list; },add,taste,table,tray,slots,at:f=>{ H.at=f; },finish:spent,litter,trash,holding:cur,sip,toss,open:()=>show(!open),back,refresh:changed,HOLDERS,SEAT,well,state:H};
})();
