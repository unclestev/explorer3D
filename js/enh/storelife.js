/* Buying off the shelves (owner 2026-12-23, docs/open-businesses-plan.md phase 5): gas stations and convenience stores first, then the other stores. You take what you
   want from the shelf, the cooler or a machine; it is in your hands, in a basket when there are several things. At the register the cashier
   rings up each thing and bags them, and you take the bag (js/enh/carry.js takes it to the car). Other customers do the same.
   What isn't paid for (it.un) stays in the shop: walk out with it and it is back on the shelf. No money and no penalties.
   The room is js/enh/shopshelf.js (P.shop.takes = where everything is), walking and hands js/enh/shops.js's (SHOPS.kit). It runs a profile with
   flow 'shelf'.
   window.STORELIFE = {state, unpaid} */
(()=>{
'use strict';
const C=window.SHOPCORE, K=window.SHOPS&&SHOPS.kit; if(!K||!window.SHOPSHELF) return;
const {person,go,straight,hold,reach,rest,setMesh,load,say,snd,looks,lookAt,faceTo,local,eyeOf,carry,phone,customer,cap,pick,rnd,clamp,hyp}=K;
let X=null, G=null, last=null;
const N=()=>[2,4,6][gfx('ppl')], low=it=>it.m.n.toLowerCase(), unpaid=()=>CARRY.list.filter(i=>i.un), inHand=()=>unpaid().filter(i=>!i.till);
/* each place: what its button says, its title, and what it has (at in the menu) */
const KINDS={coffee:['Pour a coffee','Coffee bar'],fountain:['Fill a drink','Soda fountain'],slush:['Get a slush','Slush machine'],grill:['Get something hot','Roller grill'],bakery:['Open the case','Donuts'],candy:['Look at the candy','Candy'],
  cold:['Open the cooler','Cold drinks','drinks'],cooler:['Open the cooler','Milk and more'],freezer:['Open the freezer','Freezer'],snacks:['Take a snack','Snacks'],drinks:['Take a drink','Drinks'],canned:['Take something','Cans and pasta'],household:['Take something','For the house'],breakfast:['Take something','Breakfast'],
  produce:['Take some produce','Fruit and vegetables'],baking:['Take something','Baking'],pets:['Take something','For your pet'],health:['Take something','Health and beauty'],wine:['Take a bottle','Wine'],spirits:['Take a bottle','Spirits'],beer:['Open the cooler','Beer'],
  hardware:['Take something','Paint and tools'],auto:['Take something','For the car'],books:['Take a book','Books'],tech:['Take something','Electronics'],folded:['Take something','Clothes'],holiday:['Take something','Holiday'],toys:['Take something','Toys and games'],gifts:['Take something','Gifts'],
  folded:['Pick something out','Clothes'],racks:['Look through the rack','Clothes','folded'],flowers:['Pick some flowers','Flowers'],case:['Look at these','On display']};
const goods=k=>G.prof.menu.filter(m=>m.at===(KINDS[k]&&KINDS[k][2]||k)), POUR=/coffee|fountain|slush/;
const kill=m=>{ if(!m) return; if(m.parent) m.parent.remove(m); m.traverse(o=>{ if(o.geometry) o.geometry.dispose(); }); };
const show=(m,q,turn)=>{ m.traverse(o=>{ if(o.isMesh) o.frustumCulled=false; }); m.position.set(q[0],q[2],-q[1]); m.rotation.y=turn||0; X.root.add(m); X.dirty=true; return m; };
const own=it=>{ if(it&&G.pal) it.pal=G.pal; return it; };
/* the nearest point of a place's front */
const onto=(t,u,v)=>{ const du=t.b[0]-t.a[0], dv=t.b[1]-t.a[1], k=clamp(((u-t.a[0])*du+(v-t.a[1])*dv)/(du*du+dv*dv||1),0,1); return [t.a[0]+du*k,t.a[1]+dv*k]; };

/* ---------- opening up ---------- */
function open(x,R,shirt){ X=x; G=X.G; X.till=null; X.fill=null; G.takes=G.takes.filter(t=>KINDS[t.k]&&goods(t.k).length);
  const lk=looks(R,shirt); X.cash=X.bar=person({staff:'cash',lk,h:lk.h,u:G.cashAt[0],v:G.cashAt[1],th:Math.atan2(G.reg[0]-G.cashAt[0],G.reg[1]-G.cashAt[1]),st:'idle'}); X.ppl.push(X.cash);
  { const r=C.reach(X.grid,[0,.75]); for(const t of G.takes) t.ok=C.reaches(X.grid,r,t.at); }
  for(const s of G.staff){ const l=looks(R,shirt); X.ppl.push(person({staff:s.job,say:s.say,to:s.to,lk:l,h:l.h,u:s.at[0],v:s.at[1],th:Math.atan2(s.to[0]-s.at[0],s.to[1]-s.at[1]),st:'idle'})); }
  if(G.prof.staff==='stock'&&N()>3){ const t=pick(G.takes.filter(t=>t.ok&&t.k!=='candy')); if(t){ const l=looks(R,shirt), q=onto(t,t.at[0],t.at[1]); X.ppl.push(person({staff:'stock',lk:l,h:l.h,u:t.at[0],v:t.at[1],th:Math.atan2(q[0]-t.at[0],q[1]-t.at[1]),st:'look',on:t,t:0,T:rnd(6,14)})); } }
  for(let i=0;i<Math.max(1,N()-2);i++){ const p=shopper(); if(!p.stops.length) break; const t=p.stops[0]; p.u=t.at[0]; p.v=t.at[1]; p.th=Math.atan2(onto(t,p.u,p.v)[0]-p.u,onto(t,p.u,p.v)[1]-p.v); p.st='look'; p.t=rnd(0,1.5); X.ppl.push(p); }
  /* back after a refresh: what lay on the counter is in your hands again */ for(const i of unpaid()) i.till=false; CARRY.refresh(); }
/* a place not too far from you: in a store this size nobody would be seen otherwise */
function near(A){ if(!G.big) return pick(A); const u=X.me?X.me.u:0, v=X.me?X.me.v:0; return [0,1,2,3].map(()=>pick(A)).sort((a,b)=>hyp(a.at[0]-u,a.at[1]-v)-hyp(b.at[0]-u,b.at[1]-v))[0]; }
/* somebody who wants one to three things */
function shopper(){ const lk=looks(Math.random), A=G.takes.filter(t=>t.ok&&t.k!=='candy'), one=A.length?near(A):null, L=A.filter(t=>hyp(t.at[0]-one.at[0],t.at[1]-one.at[1])<15).sort(()=>Math.random()-.5)   /* in a big store: things near each other */, n=Math.random()<.45?1:Math.random()<.6?2:3, stops=[], used=new Set(); for(const t of L){ if(stops.length>=n) break; if(used.has(t.k)||[...used].some(k=>POUR.test(k))&&POUR.test(t.k)||X.ppl.some(p=>p.stops&&p.stops[0]===t)) continue; used.add(t.k); stops.push(t); }
  return person({lk,h:lk.h,stops,its:[],st:'enter'}); }
function arrive(){ const p=shopper(), s=Math.random()<.5?-1:1; p.u=s*4.5; p.v=-2.6; X.ppl.push(p); straight(p,[[s*.9,-1.7],[0,-.75],[0,.75]],()=>next(p)); p.th=Math.atan2(-s,.2); }

/* ---------- customers ---------- */
function next(p){ if(p.stops.length){ p.st='walk'; go(p,p.stops[0].at,()=>{ p.st='look'; p.t=0; p.got=false; }); } else if(p.its.length){ p.st='line'; X.line.join(p.id); } else leave(p); }
function leave(p){ p.st='leave'; const s=Math.random()<.5?-1:1; go(p,[0,.7],()=>straight(p,[[0,-.9],[s*1.2,-1.9],[s*6,-2.7]],()=>{ p.gone=true; })); }
function holdAll(p){ const L=p.its; if(!L.length){ p.kit=null; setMesh(p,null); return; } p.kit=L; p.side='R'; setMesh(p,L.length>1?SHOPSHELF.basket(L):SHOPFIT.item(L[0])); }
function who(p,dt){ if(p.staff) return p.staff==='cash'?cashier(p,dt):p.staff==='stock'?stocker(p,dt):helper(p,dt); if(p.st==='enter'||p.st==='leave') return customer(p,dt); p.t+=dt; p.tl=null; if(p.kit) carry(p);
  if(p.st==='look'){ const t=p.stops[0], q=onto(t,p.u,p.v), a=local(p,q[0],q[1],0), hi=.95+.35*Math.sin(p.idle*3), pour=POUR.test(t.k), T=pour?4.6:3.4; faceTo(p,q[0],q[1]); lookAt(p,q[0],q[1],p.t<1.6?hi+.25*Math.sin(p.t*2):hi); const s=p.kit?'L':'R';
    if(p.t>1.6&&p.t<T) reach(p,s,[a[0]+(s==='L'?-.08:.08),pour?1.08:hi,Math.min(-.2,a[2]-.05)],.45,[0,-.05,-1],[s==='L'?.9:-.9,-.2,0]); else rest(p,s);
    if(pour&&p.t>1.9&&!p.snd){ p.snd=true; snd(t.k==='slush'?'soft':'pour',q[0],q[1]); }
    if(p.t>T-.4&&!p.got){ p.got=true; p.snd=false; const L=goods(t.k), it=own(C.make(X.shop,pick(L).id,{size:Math.floor(rnd(0,3))})); it.un=true; p.its.push(it); holdAll(p); }
    if(p.t>T+.3){ rest(p,s); p.stops.shift(); next(p); } return; }
  if(p.st==='line'){ const i=X.line.pos(p.id), q=G.queue[clamp(i,0,3)], d=hyp(q[0]-p.u,q[1]-p.v); if(d>.14&&(!p.path||hyp(p.path[p.path.length-1][0]-q[0],p.path[p.path.length-1][1]-q[1])>.1)) go(p,q);
    if(!p.path){ if(i>0) faceTo(p,...G.queue[i>3?2:i-1]); else faceTo(p,G.reg[0],G.reg[1]); if(i===0) lookAt(p,X.cash.u,X.cash.v,eyeOf(X.cash)); }
    const jam=atReg()&&!X.my.st&&d<1.9;   /* you stand in the way without buying: he is served from where he is */
    if(i===0&&(d<.3&&!p.path||jam)&&p.rig&&!X.till&&X.my.st!=='menu'){ p.path=null; p.st='pay'; p.t=0; ring(p.its,p); p.kit=null; setMesh(p,null); rest(p,'L'); rest(p,'R'); } return; }
  if(p.st==='pay'){ faceTo(p,G.reg[0],G.reg[1]); const z=X.till; if(!z||z.who!==p){ X.line.leave(p.id); return leave(p); } if(z.st==='done'&&z.t>.5){ const q=local(p,G.bagAt[0],G.bagAt[1],0); reach(p,'R',[q[0],1.1,q[2]],.5,[0,-.2,-1],[-1,-.1,0]); if(z.t>1.1){ for(const i of p.its){ i.un=false; } clearTill(); load(p,p.its); say(p,pick(['Thanks!','Thank you!','Have a good one!'])); X.line.leave(p.id); rest(p,'R'); leave(p); } } else lookAt(p,z.st==='done'?G.bagAt[0]:X.cash.u,z.st==='done'?G.bagAt[1]:X.cash.v,z.st==='done'?1:eyeOf(X.cash)); } }

/* ---------- the register ---------- X.till = {its, who: 'me' or a customer, i: how many are rung up, m: the things still lying there, bag, st: ring | done} */
function ring(its,w){ const turn=Math.atan2(-(G.cashAt[0]-G.reg[0]),G.cashAt[1]-G.reg[1]); X.till={its,who:w,i:0,t:0,st:'ring',m:its.map((it,i)=>show(SHOPFIT.item(it),G.pile[i%8],turn)),bag:null,turn}; snd('paper',G.reg[0],G.reg[1]); }
function clearTill(){ const z=X&&X.till; if(!z) return; z.m.forEach(kill); kill(z.bag); X.till=null; X.dirty=true; }
/* what is packed so far, at the end of the counter */
function packed(z){ kill(z.bag); const L=z.its.slice(0,z.i); z.bag=L.length?show(SHOPFIT.pack(L.map(i=>Object.assign({},i,{un:false,till:false}))),G.bagAt,z.turn):null; }
function cashier(p,dt){ p.t+=dt; p.tl=null; const z=X.till, me=X.me; faceTo(p,G.reg[0],G.reg[1]);
  if(z){ z.t+=dt; p.tlean=.06; if(z.st==='ring'){ const it=z.its[z.i], a=G.pile[z.i%8], k=z.t/.85, b=k<.5?a:G.bagAt, q=local(p,b[0],b[1],0); for(const s of ['R','L']) reach(p,s,[q[0]*(k<.5?1:.9)+(s==='R'?.07:-.07),1.08+.08*Math.sin(Math.min(1,k)*Math.PI),Math.max(-.55,q[2])],.5,[0,-.25,-1],[s==='R'?-.8:.8,-.4,0]); lookAt(p,b[0],b[1],1);
      if(!z.beep&&k>.5){ z.beep=true; snd('beep',G.reg[0],G.reg[1]); kill(z.m[z.i]); z.m[z.i]=null; X.dirty=true; }
      if(k>=1){ z.i++; z.t=0; z.beep=false; packed(z); snd(it.hold==='cup'&&!it.m.seal?'cup':'paper',G.bagAt[0],G.bagAt[1]); if(z.i>=z.its.length){ z.st='done'; const mine=z.who==='me', n=z.its.length; say(p,(n>1?'There you go, all bagged up. ':'There you go. ')+pick(['Have a good one!','Take care!','Drive safe!']),mine?'me':null); if(mine){ X.my.st='ready'; X.my.t=0; } } } }
    else { rest(p,'L'); rest(p,'R'); p.tlean=0; if(z.who==='me'&&me) lookAt(p,me.u,me.v,me.eye); else if(z.who.rig) lookAt(p,z.who.u,z.who.v,eyeOf(z.who)); } return; }
  p.tlean=0; const near=me&&hyp(me.u-p.u,me.v-p.v)<4.5; if(near){ rest(p,'R'); rest(p,'L'); lookAt(p,me.u,me.v,me.eye); if(!X.my.hey){ X.my.hey=true; say(p,pick(G.prof.hi),'me'); } } else { const c=(p.t+p.idle)%16; if(c<6){ const q=local(p,G.reg[0],G.reg[1],0); reach(p,'R',[q[0]+.05*Math.sin(p.t*3),1.1,Math.max(-.45,q[2])],.4,[0,-.4,-1],[0,-1,0]); p.tl=[.1*Math.sin(p.t),-.42]; } else { rest(p,'R'); p.tl=[.7*Math.sin(p.t*.3),-.05]; } } }

/* somebody of the staff who tidies the shelves, one place after another */
function stocker(p,dt){ p.t+=dt; p.tl=null; const m=X.me, t=p.on; if(p.path) return; const q=onto(t,p.u,p.v), a=local(p,q[0],q[1],0), y=.75+.5*Math.abs(Math.sin(p.t*.45+p.idle)), near=m&&hyp(m.u-p.u,m.v-p.v)<1.9;
  if(near){ rest(p,'L'); rest(p,'R'); faceTo(p,m.u,m.v); lookAt(p,m.u,m.v,m.eye); if(!p.hey){ p.hey=true; say(p,pick(['Finding everything okay?','Hi! Let me know if you need a hand.','Hello!']),'me'); } return; }
  faceTo(p,q[0],q[1]); lookAt(p,q[0],q[1],y); for(const s of ['L','R']) reach(p,s,[a[0]+(s==='L'?-.12:.12)+.04*Math.sin(p.t*1.7+(s==='L'?2:0)),y+.04*Math.sin(p.t*2.3+(s==='L'?1:0)),Math.max(-.5,Math.min(-.25,a[2]-.02))],.45,[0,-.05,-1],[s==='L'?.9:-.9,-.2,0]);
  if(p.t>p.T){ const L=G.takes.filter(z=>z.ok&&z!==t&&z.k!=='candy'&&hyp(z.at[0]-p.u,z.at[1]-p.v)<14); if(!L.length){ p.t=0; return; } rest(p,'L'); rest(p,'R'); p.on=pick(L); p.hey=false; go(p,p.on.at,()=>{ p.t=0; p.T=rnd(6,14); }); p.t=0; } }
/* somebody behind a counter of their own: the pharmacist */
function helper(p,dt){ p.t+=dt; p.tl=null; const m=X.me, near=m&&hyp(m.u-p.u,m.v-p.v)<3.2; faceTo(p,p.to[0],p.to[1]); if(near){ rest(p,'L'); rest(p,'R'); lookAt(p,m.u,m.v,m.eye); if(!p.hey){ p.hey=true; say(p,pick(p.say),'me'); } return; } if(!m||hyp(m.u-p.u,m.v-p.v)>6) p.hey=false;
  const q=local(p,p.to[0],p.to[1],0); for(const s of ['L','R']) reach(p,s,[(s==='L'?-.11:.11)+.03*Math.sin(p.t*2.1+(s==='L'?2:0)),1.18+.02*Math.sin(p.t*3+(s==='L'?1:0)),Math.max(-.46,q[2])],.4,[0,-.4,-1],[0,-1,0]); p.tl=[.12*Math.sin(p.t*.5),-.42]; }

/* ====================================================================================================================
   you */
/* the place you are at: the nearest one, what you look at first */
function spot(){ const m=X.me, P=X.P; if(!m) return null; const x=Math.sin(m.hdg), y=Math.cos(m.hdg), fu=x*P.Rt[0]+y*P.Rt[1], fv=x*P.F[0]+y*P.F[1]; let b=null, bd=1.55; for(const t of G.takes){ const q=onto(t,m.u,m.v), a=q[0]-m.u, c=q[1]-m.v, d=hyp(a,c); if(d>1.25) continue; const e=d+(1-(a*fu+c*fv)/(d||1))*.55; if(e<bd){ bd=e; b=t; } } return b; }
const atReg=()=>X.me&&hyp(X.me.u-G.queue[0][0],X.me.v-G.queue[0][1])<1.05, nearReg=()=>X.me&&Math.min(...G.queue.map(q=>hyp(X.me.u-q[0],X.me.v-q[1])))<1.6;
const closeM=()=>{ K.closeMenu(); X.my.st=''; };
const fitsIn=m=>!C.room(CARRY.list,C.make(X.shop,m.id));
function browse(t,again){ const L=goods(t.k).filter(fitsIn), mine=inHand(), top=[]; if(!L.length&&!again){ toast('You can\'t carry any more. Pay first, or put something in the car.',2600); return true; } X.my.st='menu'; X.my.at=t;
  if(again) top.push({t:'That\'s all',e:'✅',f:closeM}); for(const i of mine.filter(i=>goods(t.k).includes(i.m)).slice(-2)) top.push({t:(POUR.test(t.k)?'Pour out the ':'Put back the ')+low(i),e:'↩️',f:()=>{ CARRY.back([i]); again||inHand().length?browse(t,true):closeM(); }});
  K.choose(again?'You have: '+tally(mine)+(L.length?'. Anything else?':'. That\'s all you can carry.'):KINDS[t.k][1],top.concat(L.map(m=>({t:m.n,e:m.i,f:()=>grab(t,m)})))); return true; }
const tally=L=>{ const M=new Map(); for(const i of L){ const t=C.label(i); M.set(t,(M.get(t)||0)+1); } return [...M].map(([t,n])=>n>1?n+' × '+t:t).join(', ')||'nothing yet'; };
function grab(t,m){ if(m.ask==='size') return K.choose(m.n+': what size?',C.SIZES.map((s,i)=>({t:s,e:m.i,f:()=>pour(t,C.make(X.shop,m.id,{size:i}))})),()=>browse(t));
  const it=own(C.make(X.shop,m.id)); it.un=true; CARRY.add([it]); snd(t.k==='bakery'||t.k==='grill'||t.k==='snacks'?'paper':'cup',X.me?X.me.u:0,X.me?X.me.v:0); browse(t,true); }
/* a machine fills your cup while you stand there */
function pour(t,it){ K.closeMenu(); it.un=true; own(it); X.my.st='fill'; X.my.t=0; X.fill={it,T:1.7+it.size*.5}; const q=t.at; snd('cup',q[0],q[1]); snd(t.k==='slush'?'soft':'pour',q[0],q[1]); if(t.k==='fountain') snd('ice',q[0],q[1]); }
function checkOut(){ if(!inHand().length||X.my.st) return false; X.line.join('me'); X.my.st='line'; X.my.t=0; return true; }
function start(){ const L=inHand(); X.my.st='ring'; for(const i of L) i.till=true; CARRY.refresh(); X.my.its=L; ring(L,'me'); }
function take(){ if(X.my.st!=='ready') return false; for(const i of X.my.its){ i.un=false; i.till=false; } clearTill(); X.line.leave('me'); X.my.st=''; X.my.its=null; CARRY.refresh(); snd('paper',G.bagAt[0],G.bagAt[1]); return true; }
function mine(dt){ const my=X.my, r=yours(dt,my); my.go=r&&r.buttons&&(r.buttons.find(b=>b.go)||r.buttons[0])||null; return r; }
function yours(dt,my){ const L=inHand(), m=X.me, door=m.v<1.5&&Math.abs(m.u)<1.8;
  if(my.st==='menu'){ K.keysTick(); return {hud:'',buttons:[]}; }
  if(my.st==='fill'){ my.t+=dt; if(my.t>=X.fill.T){ const it=X.fill.it; X.fill=null; my.st=''; CARRY.add([it]); } else return {hud:'Filling your cup…',buttons:[]}; }
  if(my.st==='ring') return {hud:'The cashier is ringing up your '+(my.its.length>1?'things ('+X.till.i+' of '+my.its.length+')':low(my.its[0]))+'.',buttons:[]};
  if(my.st==='ready'){ const n=my.its.length>1?'bag':low(my.its[0]); return hyp(m.u-G.reg[0],m.v-G.reg[1])<2.1?{hud:'',buttons:[{t:'Take your '+n,go:true,f:take}]}:{hud:'Your '+n+' is on the counter.'}; }
  if(my.st==='line'){ if(!L.length||(my.t=nearReg()?0:my.t+dt)>1.2){ X.line.leave('me'); my.st=''; } else { const free=!X.till&&X.cash.rig, first=atReg()&&!X.ppl.some(p=>!p.staff&&p.st==='line'&&hyp(p.u-G.queue[0][0],p.v-G.queue[0][1])<.45); if(free&&first){ X.line.front('me'); start(); return {hud:'',buttons:[]}; } const i=X.line.pos('me'); return {hud:i>0?'In line: '+i+(i===1?' person':' people')+' ahead of you.':X.till?'You\'re next.':atReg()?'':'Step up to the register.',buttons:[]}; } }
  const t=spot(), b=[]; if(L.length&&nearReg()&&(atReg()||!t||t.k==='candy')) b.push({t:'Check out',go:true,f:checkOut}); if(t) b.push({t:KINDS[t.k][0],go:!b.length,f:()=>browse(t)}); const z=window.SHOPSEAT&&SHOPSEAT.bin(X); if(z) b.unshift(Object.assign(z,{go:!L.length||!nearReg()}));
  if(door&&L.length){ if(!my.told){ my.told=true; say(X.cash,'Don\'t forget to pay for '+(L.length>1?'those':'that')+'!','me'); } return {hud:'You haven\'t paid yet. Pay at the register, or it goes back on the shelf.',buttons:b}; } if(m.v>3) my.told=false;
  return b.length?{hud:L.length&&!nearReg()?'Pay at the register when you have everything.':'',buttons:b}:window.SHOPSEAT&&SHOPSEAT.where(X)?{hud:SHOPSEAT.where(X)}:null; }
function act(){ const g=X.my.go; if(!g||!X.me) return false; g.f(); return true; }
function cancel(){ closeM(); }
function tick(){ last=X; return false; }
function close(){ if(!X) return; clearTill(); X=G=null; }
K.flows.shelf={open,arrive,who,tick,mine,act,fit:(c,m)=>fitsIn(m),order:cancel,cancel,close,locked:()=>!!(X&&/menu|fill/.test(X.my.st))};
/* out of the door with something that isn't paid for: it goes back on the shelf */
let out=0; FRAME_HOOKS.push(function unpaidFrame(dt){ if(!window.CARRY) return false; const L=unpaid(); if(!L.length){ out=0; return false; } if(X&&X.me||window.WALK&&WALK.waiting&&WALK.waiting()){ if(X) out=0; return false; }
  out+=Math.min(dt||.016,.05); if(out<(last?1.2:9)) return false; out=0; if(X){ clearTill(); X.my.st=''; X.my.its=null; X.fill=null; X.line.leave('me'); } CARRY.back(L); toast(L.length>1?'You hadn\'t paid for '+L.length+' things. They are back on the shelf.':'You hadn\'t paid for the '+low(L[0])+'. It is back on the shelf.',3600); return true; });
window.STORELIFE={state:()=>X,unpaid};
})();
