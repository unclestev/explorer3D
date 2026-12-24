/* The people in the bars and pubs, and you at the bar (owner 2026-12-23, docs/open-businesses-plan.md phase 3): sit down on a stool, the
   bartender comes over, makes what you order and sets it down in front of you; a server brings rounds to the tables; regulars come, order,
   drink up, have another or go home. Drinks in a glass are finished at the bar, food and soft drinks you can also have to go
   (js/enh/carry.js takes them to the car). The room is js/enh/shopbar.js; walking, talking and hands are lent by js/enh/shops.js
   (SHOPS.kit); it takes over for a profile with flow 'bar'. No money, and a drink changes nothing about how you walk or drive.
   Sitting at a table and what you do there is lent to js/enh/dinelife.js (restaurants) as BARLIFE.kit.
   window.BARLIFE = {sip, state, kit} */
(()=>{
'use strict';
const C=window.SHOPCORE, K=window.SHOPS&&SHOPS.kit; if(!K) return;
const {person,embody,go,straight,hold,reach,rest,setMesh,say,snd,looks,lookAt,faceTo,local,eyeOf,mouth,tilt,behind,carry,phone,customer,beside,asks,cap,pick,rnd,clamp,ease,mix,hyp,wrap}=K;
const TOP=1.08, OK=['Coming right up!','You got it!','Sure thing!'], MORE=['Another one?','Same again?','Can I get you anything else?'];
let X=null, G=null;                              /* the bar you are in: js/enh/shops.js's X, and its plan */
const kill=m=>{ if(!m) return; if(m.parent) m.parent.remove(m); m.traverse(o=>{ if(o.geometry) o.geometry.dispose(); }); };
const show=m=>{ m.traverse(o=>{ if(o.isMesh) o.frustumCulled=false; }); X.root.add(m); X.dirty=true; return m; };
const food=i=>!!i.m.plate, glassy=i=>i.hold==='glass', here=i=>{ i.here=true; if(G.pal) i.pal=G.pal; return i; };

/* ---------- what stands in front of somebody ---------- w = {seat, on: [items], item: the one in the hand, set: the shapes} */
const lay=w=>{ kill(w.set); w.set=null; if(!w.on||!w.on.length||!w.seat) return; const g=new THREE.Group(); let d=0, f=0; for(const it of w.on){ const p=spotOf(w.seat,food(it),food(it)?f++:d++); if(w.item===it&&!food(it)) continue; it.up=w.item===it; const m=SHOPFIT.item(it); m.position.set(p[0],p[2],-p[1]); m.rotation.y=p[3]; m.userData.it=it; g.add(m); } w.set=show(g); };
/* drinks to the right of the middle, food to the left: [u, v, y, turn] */
function spotOf(s,isFood,i){ const z=clamp(hyp(s.t[0]-s.u,s.t[1]-s.v),.43,.5), r=isFood?-.11-.25*i:.13+.1*i, f=z+(isFood?.03:i*.05), [a,b]=s.d; if(G.dine) return tableSpot(s,isFood,i); return [s.u+a*f+b*r,s.v+b*f-a*r,s.t[2]+.003,Math.atan2(-a,b)]; }
/* at a table: the plate right in front of you, a second one to the left of it, glasses up on the right */
function tableSpot(s,isFood,i){ const r=isFood?-.02-.3*i:.2+.085*i, f=isFood?.53+.05*i:.62+.05*i, [a,b]=s.d; return [s.u+a*f+b*r,s.v+b*f-a*r,s.t[2]+.003,Math.atan2(-a,b)]; }
const take=(p,it,side,bite)=>{ p.item=it; p.side=side||'R'; setMesh(p,it?bite?SHOPBAR.bite(it):SHOPFIT.item(it):null); };
/* a second thing, in the other hand: a bottle, a cloth */
const off=(p,kind,side)=>{ const k=kind||null; if((p.offK||null)===k) return; if(p.off) kill(p.off.m); p.off=null; p.offK=k; if(k&&p.rig){ const m=SHOPBAR.tool(k,p.id); m.traverse(o=>{ if(o.isMesh) o.frustumCulled=false; }); p.rig.add(m); p.off={m,side:side||'R'}; } };

/* ---------- opening up ---------- */
const wants=()=>C.meal(X.shop,Math.random,true).map(here), N=()=>[2,4,6][gfx('ppl')];
function open(x,R,shirt){ X=x; G=X.G; Object.assign(X,{slide:[],left:[],sv:null,mw:{me:true,seat:null,on:[],go:[],item:null}});
  const mk=(job,at,th)=>{ const lk=looks(R,shirt), p=person({staff:job,lk,h:lk.h,u:at[0],v:at[1],th,st:'idle'}); X.ppl.push(p); return p; }, s=G.stools[Math.floor(G.stools.length/2)];
  X.cash=X.bar=mk('bar',[s.u,G.cv+1.12],Math.PI); if(gfx('ppl')>0&&G.seats.length>1&&!G.tiny) X.srv=mk('server',home(),0);
  let left=Math.max(1,N()-1); while(left>0){ const S=place(left>1&&Math.random()<.6,true); if(!S) break; S.forEach((s,i)=>{ const lk=looks(Math.random), on=wants(); on.forEach(q=>{ q.left=rnd(.35,1); }); const p=person({lk,h:lk.h,u:s.u,v:s.v,th:Math.atan2(s.d[0],s.d[1]),st:'sit',seat:s,sit:1,o:'have',on,item:on[0],t:rnd(0,8),stay:rnd(40,160),n:i}); s.by=p; if(S.length>1) p.pair=S; X.ppl.push(p); left--; }); } }
const home=()=>[G.servAt[0],G.servAt[1]-.12];
/* free seats for one, or for two together; at the tables only when somebody serves them (or for who already has a drink) */
function place(two,any){ const free=s=>!s.by&&!(X.me&&hyp(X.me.u-s.u,X.me.v-s.v)<.95), B=G.stools, P=[], tab=any||X.srv; if(two) for(let i=1;i<B.length;i++) if(free(B[i])&&free(B[i-1])) P.push([B[i-1],B[i]]); if(two&&tab){ const T={}; for(const s of G.seats){ const k=s.t.slice(0,2).join(); (T[k]=T[k]||[]).push(s); } for(const t of Object.values(T)) if(t.length>1&&t.every(free)) P.push(t.slice(0,2),t.slice(0,2)); }
  if(!P.length){ const near=s=>B.some(q=>q!==s&&q.by&&hyp(q.u-s.u,q.v-s.v)<.9), L=B.filter(free), lone=L.filter(s=>!near(s)); (lone.length?lone:L).forEach(s=>P.push([s])); if(tab) for(const s of G.seats) if(free(s)&&!G.seats.some(q=>q.by&&q.t[0]===s.t[0]&&q.t[1]===s.t[1])) P.push([s]); } return P.length?pick(P):null; }
function arrive(){ if(X.ppl.filter(p=>!p.staff&&p.st!=='leave').length>=N()) return; const S=place(Math.random()<.4,false), s=Math.random()<.5?-1:1; if(!S) return;
  S.forEach((q,i)=>{ const lk=looks(Math.random), p=person({lk,h:lk.h,u:s*(4.5+i*.9),v:-2.6,st:'enter',seat:q,o:'',on:[],stay:rnd(60,190),n:i}); q.by=p; if(S.length>1) p.pair=S; X.ppl.push(p);
    straight(p,[[s*.9,-1.7],[0,-.75],[0,.75]],()=>{ p.st='toseat'; go(p,beside(q),()=>{ p.st='down'; p.t=0; p.from=[p.u,p.v]; const st=p.stay; p.keep=st; }); }); p.th=Math.atan2(-s,.2); }); }

/* ---------- somebody sitting ---------- o: '' would like to order, 'asked' talking, 'wait' it is being made, 'have' */
function sitting(p,dt){ const s=p.seat, w=X.me; p.t+=dt; p.tl=null; p.tth=Math.atan2(s.d[0],s.d[1]); if(!p.want&&p.o==='') p.want=wants();
  const mate=p.pair&&X.ppl.find(q=>q!==p&&q.st==='sit'&&p.pair.includes(q.seat)), talk=mate&&Math.sin(X.t*.31+Math.min(p.id,mate.id)*2)*(p.id<mate.id?1:-1)>0, z=clamp(hyp(s.t[0]-s.u,s.t[1]-s.v),.43,.5);
  if(p.o==='have'){ p.stay-=dt; p.c=(p.c==null?rnd(0,6):p.c)+dt; const D=p.on.filter(i=>!food(i)&&i.left>.03), E=p.on.filter(i=>food(i)&&i.left>.03), cy=p.c, act=cy>6.4&&cy<8.6;
    if(cy>9.4){ p.c=0; p.turn=!p.turn; } const eat=E.length&&(p.turn||!D.length), want=act&&eat?E[0]:D[0]||null; if(p.item!==want){ take(p,want,'R',want&&food(want)); lay(p); }
    if(p.item&&p.mesh){ const U=p.mesh.userData, f=food(p.item); if(act&&cy>6.7&&cy<8.3){ const a=cy>7.2&&cy<8?(f?.2:tilt(p.item)):.1; hold(p,'R',mouth(p,p.mesh,a),[0,Math.cos(a),Math.sin(a)]); p.did=true; } else { hold(p,'R',f?[-.05,s.t[2]+.08,-z]:[s.bar||!G.dine?.13:.19,s.t[2]+.004+U.gy,-z]); if(p.did&&cy>=8.3){ p.did=false; const it=p.item; it.left=Math.max(0,it.left-(f?.14:.1)); if(it.left<.04) it.left=0; take(p,it.left&&!f?it:null,'R'); lay(p); } } }
    else rest(p,'R');
    if(p.due>0){ /* more is on its way */ } else if(!D.length&&!E.length){ if(!p.again&&!p.fin&&p.stay>22&&Math.random()<.6){ p.again=true; p.o=''; p.want=[C.make(X.shop,(p.on.find(i=>!food(i))||p.on[0]).id)].map(here); p.t=0; } else over(p); } else if(p.stay<-40) over(p); }
  else { if(p.item) take(p,null); if(!talk) rest(p,'R'); }
  if(p.st!=='sit') return;
  const hand=!!p.item, side=hand?'L':'R', on=p.o==='asked'&&p.by;
  if(on){ phone(p,false); lookAt(p,p.by.u,p.by.v,eyeOf(p.by)); return; }
  if(talk&&Math.sin(p.t*1.3)>.1) { phone(p,false); reach(p,'L',[-.2-.05*Math.sin(p.t*3),s.t[2]+.22+.05*Math.sin(p.t*2.3),-.34],.3,[0,.45,-1],[.6,.6,0]); } else if(!mate&&Math.sin(p.t*.13+p.idle)>.25) phone(p,true,side); else { phone(p,false); if(p.o==='have') reach(p,'L',[-.2,s.t[2]+.03,-z+.06],.25,[.2,-.1,-1],[0,-1,0]); else rest(p,'L'); }
  const tv=G.tvs[(p.id)%Math.max(1,G.tvs.length)]; if(mate) lookAt(p,mate.u,mate.v,eyeOf(mate)-.02); else if(!p.ph1&&tv&&s.bar&&Math.sin(p.t*.2+p.idle)>-.4) lookAt(p,tv[0],tv[1],tv[2]); else if(!p.ph1){ const me=w&&hyp(w.u-p.u,w.v-p.v)<1.7&&Math.sin(p.t*.4)>.5; if(me) lookAt(p,w.u,w.v,w.eye); else p.tl=[.5*Math.sin(p.t*.23+p.idle),-.05+.1*Math.sin(p.t*.31)]; } }
const over=p=>X.fin?X.fin(p):done(p);
/* finished: the glasses stay behind for the staff to clear away */
function done(p){ phone(p,false); take(p,null); rest(p,'L'); rest(p,'R'); lay(p); if(p.set) X.left.push({m:p.set,s:p.seat,u:p.seat.u,v:p.seat.v,bar:!!p.seat.bar}); p.set=null; p.on=[]; p.st='up'; p.t=0; p.to=beside(p.seat); }
const askers=(bar)=>X.ppl.filter(p=>p.st==='sit'&&p.o===''&&p.want&&p.t>1.4&&p.rig&&!!p.seat.bar===bar);

/* ---------- making and serving ---------- an order: L = [{w: whose, it}], to 'seat' or 'serv' (the end of the bar, for the server) */
function units(L){ const U=L.filter(q=>q.it.here||!food(q.it)).map(q=>({w:q.w,its:[q.it]})), bag=L.filter(q=>!q.it.here&&food(q.it)); if(bag.length) U.push({w:bag[0].w,its:bag.map(q=>q.it)}); U.sort((a,b)=>food(a.its[0])-food(b.its[0])); return U.map((u,k)=>Object.assign(u,{steps:C.recipe(u.its[0]).slice(0,-1).map(s=>k?[s[0],s[1]*.75,s[2]]:s)})); }
const front=u=>[clamp(u,G.a+.35,G.b-.35),G.cv+1.12], toW=j=>j.to==='serv'?G.serv[0]:j.w.seat?j.w.seat.u:G.serv[0]-(G.serv[0]>(G.a+G.b)/2?.28:-.28);
const walkTo=(p,at,then)=>{ if(hyp(p.u-at[0],p.v-at[1])<.06){ p.path=null; then(); return; } straight(p,Math.abs(p.v-at[1])<.3&&Math.abs(at[1]-(G.cv+1.12))<.3?[at]:behind(p,at),then); };
function setDown(j,u){ const it=u.its[0], x=toW(j), from=[x,G.cv+.5,TOP+.004];
  if(j.to==='serv'){ X.sv=X.sv||{L:[],m:null}; X.sv.L.push({w:u.w,it}); kill(X.sv.m); const g=new THREE.Group(); X.sv.L.forEach((q,i)=>{ const m=SHOPFIT.item(q.it); m.position.set((i-(X.sv.L.length-1)/2)*.15,0,food(q.it)?.06:-.04); g.add(m); }); g.position.set(G.serv[0],TOP+.012,-(G.serv[1]+.08)); X.sv.m=show(g); }
  else if(!it.here){ const w=u.w; w.go.push(...u.its); kill(w.goM); const m=w.goM=SHOPFIT.pack(w.go), s=w.seat; m.position.set(s?s.u+.4:x,TOP+.003,-(G.cv+(s?.24:.3))); show(m); }
  else { const w=u.w, n=w.on.filter(i=>food(i)===food(it)).length, m=show(SHOPFIT.item(it)); if(!w.seat){ kill(m); return; } const t=spotOf(w.seat,food(it),n); m.position.set(from[0],from[2],-from[1]); X.slide.push({m,a:from,b:t,t:0,f:()=>{ kill(m); if(!w.seat) return; if(w.again&&!food(it)) w.on=w.on.filter(i=>i.left>.03); w.on.push(it); if(!w.me&&w.o!=='have'){ w.o='have'; w.want=null; w.c=0; } lay(w); }}); }
  snd(food(it)?'paper':'clink',x,G.cv); }
/* the pour: the glass in the left hand fills while the right one works the tap or tips the bottle */
function pouring(p,it,k){ const n=Math.round(clamp(k,0,1)*5)/5; if(p.fill===n&&p.item) return; p.fill=n; take(p,Object.assign({},it,{left:n}),'L'); }
function make(p,j,dt){ const u=j.U[j.i], it=u.its[0]; if(!u){ p.job=null; return; }
  if(j.st==='go'){ const s=u.steps[j.k]; j.T=s?G.st[s[0]]:null; if(s&&s[0]==='tap'){ const n=((it.id.charCodeAt(0)*7)%5-2)*.1; j.T=Object.assign({},j.T,{at:[j.T.at[0]+n,j.T.at[1]],to:[j.T.to[0]+n,j.T.to[1]]}); } j.st='way'; const at=s?j.T.at:front(toW(j)); walkTo(p,at,()=>{ j.st='do'; p.t=0; j.snd=false; }); }
  if(p.mesh&&p.item&&p.mesh.userData.half) carry(p); else if(p.kit) carry(p); else if(p.item) hold(p,'L',[-.13,p.h*.605,-.31]); else rest(p,'L');
  if(j.st==='way'){ off(p,null); rest(p,'R'); p.tl=[0,-.12]; return; }
  const s=u.steps[j.k];
  if(!s){ /* in front of whoever ordered it */ p.tth=Math.PI; const w=j.to==='serv'?null:u.w, e=w&&(w.me?X.me:w), U=p.mesh?p.mesh.userData:{gy:.05}; if(e) lookAt(p,e.u,e.v,w.me?e.eye:eyeOf(w)); else lookAt(p,G.serv[0],G.serv[1],TOP); const dn=ease(p.t/.45), y=mix(p.h*.605,TOP+.004+(U.gy||.05),dn); p.tlean=.12*dn;
    if(U.half) for(const q of ['L','R']) hold(p,q,[(q==='L'?-1:1)*U.half,y,mix(-.36,-.55,dn)],[0,0,-1]); else hold(p,p.side,[mix(p.side==='L'?-.13:.13,0,dn),y,mix(-.31,-.58,dn)],U.hang?[0,0,-1]:[0,1,0]);
    if(p.t>.62){ p.kit=null; take(p,null); rest(p,'L'); rest(p,'R'); p.tlean=0; setDown(j,u); j.i++; j.k=0; j.st='go'; p.fill=null; if(j.i>=j.U.length){ p.job=null; p.t=0; p.near=2.2; if(j.to==='serv') X.sv.ready=true; else { for(const q of new Set(j.L.map(l=>l.w))) if(q.me) X.my.st=q.seat?'':'ready'; const me=j.L.find(l=>l.w.me); say(p,me?(j.L.length>1?'Here you go. Enjoy!':cap(C.label(j.L[0].it))+' for you. Enjoy!'):pick(['Here you go!','Cheers!','Enjoy!']),me?'me':null); } } } return; }
  const T=j.T, q=local(p,T.to[0],T.to[1],T.y), n=s[0], k=p.t/s[1]; p.tth=T.s>0?0:Math.PI; p.tlean=T.y<1.1?.1:.03; if(!j.snd&&Math.abs(wrap(p.tth-p.th))<.35){ j.snd=true; if(s[2]) snd(s[2],p.u,p.v); } lookAt(p,T.to[0],T.to[1],T.y);
  const cup=it.here?it:Object.assign({},it), chest=[-.07,p.h*.63,-.36];
  if(n==='glass'){ reach(p,'R',[q[0],T.y+.03,q[2]+.05],.6,[0,-.1,-1],[-1,-.1,0]); if(k>.6) pouring(p,cup,0); }
  else if(n==='tap'){ const sp=[q[0],T.y+.03,q[2]+.0]; pouring(p,cup,(k-.12)/.8); const U=p.mesh?p.mesh.userData:{gy:.07}; hold(p,'L',[sp[0],1.33-(U.top-U.gy)+(T.s>0?-.12:0),sp[2]+.05],[0,Math.cos(.25*(1-k)),Math.sin(.25*(1-k))]); reach(p,'R',[sp[0]+.015,1.6+(T.s>0?-.12:0),sp[2]+(k>.1&&k<.92?.09:.02)],.8,[-.2,.2,-1],[-1,-.1,0]); }
  else if(n==='wine'||n==='spirits'){ if(k<.3){ off(p,null); reach(p,'R',[q[0]+.1,T.y+.02,q[2]+.04],.7,[0,0,-1],[-1,0,0]); } else { off(p,n==='wine'?'wine'+(it.m.col===0x5a1022?'r':'w'):'bottle'); const last=j.k===u.steps.length-1; pouring(p,cup,last?(k-.35)/.55:(k-.35)*.6); hold(p,'L',chest); const a=1.75*ease((k-.3)/.2)*(1-ease((k-.88)/.12)); hold(p,'R',[.12,p.h*.63+.19,-.37],[-Math.sin(a),Math.cos(a),0]); p.R.s={r:.031}; lookAt(p,...[p.u+(T.s>0?.02:-.02),p.v+(T.s>0?.4:-.4),p.h*.62]); } }
  else if(n==='well'){ if(s[2]==='shake'&&k>.12&&k<.8){ if(p.offK!=='shaker'){ setMesh(p,null); p.item=null; off(p,'shaker','R'); } const a=Math.sin(p.t*24)*.055; hold(p,'R',[.09,p.h*.79+a,-.3+a*.5],[.25,1,-.2]); p.R.s={r:.036}; reach(p,'L',[-.0,p.h*.79+.1+a,-.33+a*.5],.7,[.5,.4,-1],[.7,-.6,0]); lookAt(p,p.u,p.v-2,p.h*.85); }
    else { off(p,null); pouring(p,cup,s[2]==='shake'?(k-.8)*5+.4:k); hold(p,'L',[q[0]-.09,T.y+.16,q[2]+.1]); reach(p,'R',[q[0]+.08+.03*Math.sin(p.t*6),T.y+.13+.03*Math.sin(p.t*5),q[2]+.08],.7,[-.3,-.6,-.7],[-.6,-.6,0]); } }
  else { /* the hatch */ reach(p,'R',[q[0]+.1,T.y+.03,q[2]+.08],.4,[-.1,-.1,-1],[-.5,-.8,0]); reach(p,'L',[q[0]-.1,T.y+.03,q[2]+.08],.4,[.1,-.1,-1],[.5,-.8,0]); }
  if(p.t>s[1]){ j.k++; j.st='go'; p.tlean=0; off(p,null); if(j.k>=u.steps.length){ if(u.its.length>1){ p.item=null; K.load(p,u.its); } else take(p,it,it.here&&food(it)?'R':'L'); } } }

/* ---------- the bartender ---------- */
const HEY=['Hey there, have a seat anywhere!','Welcome in! Grab a stool.','Hi! Sit wherever you like.'];
function bartender(p,dt){ p.t+=dt; p.tl=null; const me=X.me, my=X.my, w=X.mw; if(!my.hey&&me&&me.v>1&&p.rig&&!p.job){ my.hey=true; say(p,pick(HEY),'me'); p.near=3; }
  const j=p.job; if(!j){ off(p,p.pol?'cloth':null); return next(p,dt); } p.pol=false;
  if(j.kind==='make') return make(p,j,dt);
  off(p,null); if(p.item) take(p,null); rest(p,'R'); rest(p,'L');
  if(j.st==='go'){ j.st='way'; walkTo(p,front(j.w?j.w.seat?j.w.seat.u:G.serv[0]:j.u),()=>{ j.st='do'; p.t=0; j.sd=0; }); }
  if(j.st==='way') return; p.tth=Math.PI;
  if(j.kind==='clear'){ const q=local(p,j.u,G.cv+.45,0); reach(p,'R',[q[0],TOP+.06,q[2]],.5,[0,-.2,-1],[-.6,-.6,0]); reach(p,'L',[q[0]-.2,TOP+.05,q[2]],.4,[0,-.2,-1],[.6,-.6,0]); p.tl=[0,-.4]; if(p.t>.8){ snd('clink',p.u,p.v); kill(j.m); X.dirty=true; } if(p.t>1.3) p.job=null; return; }
  if(j.w.me){ if(!me||!w.seat&&!w.stand||my.st==='made'||my.st==='ready'){ p.job=null; my.call=false; return; } lookAt(p,me.u,me.v,me.eye); p.tth=Math.PI+clamp(wrap(Math.atan2(me.u-p.u,me.v-p.v)-Math.PI),-.5,.5); reach(p,'L',[-.22,1.12,-.36],.2,[.1,-.12,-1],[0,-1,0]); if(!j.sd){ j.sd=1; if(!my.call) say(p,w.on.length?pick(MORE):pick(G.prof.hi),'me'); } if(my.call&&my.st!=='menu'){ my.call=false; K.startMenu(); } if(my.st==='menu') p.t=1; else if(p.t>13) { p.job=null; my.st=''; } return; }
  const q=j.w; if(q.st!=='sit'){ p.job=null; return; } lookAt(p,q.u,q.v,eyeOf(q)); reach(p,'L',[-.22,1.12,-.36],.2,[.1,-.12,-1],[0,-1,0]);
  talk(p,j,[q],()=>{ p.job=null; X.tk.unshift({kind:'make',to:'seat',w:q,L:q.want.map(it=>({w:q,it}))}); q.o='wait'; }); }
/* somebody orders: hello, what they'd like, on its way */
function talk(p,j,Q,then){ const n=Q.length; if(j.sd===0&&p.t>.25){ j.sd=1; Q.forEach(q=>{ q.o='asked'; q.by=p; }); say(p,Q[0].again?pick(MORE):pick(G.prof.hi)); } if(j.sd>=1&&j.sd<=n&&p.t>1.3+j.sd*1.2-.2){ const q=Q[j.sd-1]; j.sd++; if(q.want) say(q,cap(asks(q.want.map(C.label)))+', please.'); } if(j.sd===n+1&&p.t>3+n*1.2){ j.sd++; say(p,pick(OK)); } if(j.sd===n+2&&p.t>3.9+n*1.2){ Q.forEach(q=>{ q.by=null; }); then(); } }
function next(p,dt){ const my=X.my, w=X.mw, me=X.me;
  const mine=X.tk.findIndex(t=>t.w===w), start=t=>{ t.U=units(t.L); t.i=0; t.k=0; t.st='go'; p.job=t; p.fill=null; if(p.item) take(p,null); p.t=0; };
  if(mine>=0) return start(X.tk.splice(mine,1)[0]);
  if(me&&my.st==='sit'||my.call){ my.st=my.st==='sit'?'':my.st; p.job={kind:'ask',w,st:'go'}; return; }
  if(X.tk.length) return start(X.tk.shift());
  const a=askers(true)[0]; if(a){ p.job={kind:'ask',w:a,st:'go'}; return; }
  const c=X.left.findIndex(l=>l.bar); if(c>=0){ const l=X.left.splice(c,1)[0]; p.job={kind:'clear',m:l.m,u:l.u,st:'go'}; return; }
  /* quiet: polishes a glass, strolls along the bar, looks at who is near or at the game */
  if(p.stay==null||p.t>p.stay){ p.t=0; p.stay=rnd(9,16); const s=pick(G.stools); if(p.pol) straight(p,[front(s.u)]); p.pol=true; } if(p.path) { rest(p,'R'); if(p.item) hold(p,'L',[-.13,p.h*.605,-.31]); return; }
  p.tth=Math.PI; if(!p.item){ const it=C.make(X.shop,G.prof.menu[0].id); it.left=0; it.here=true; take(p,it,'L'); } hold(p,'L',[-.06,p.h*.66,-.31],[.25,1,-.1]); const a1=p.t*4.2; hold(p,'R',[.035+.018*Math.cos(a1),p.h*.70+.02*Math.sin(a1),-.315],[0,1,0]); if(p.R.s) p.R.s={r:.03};
  if(p.near>0) p.near-=dt; if(me&&(p.near>0||hyp(me.u-p.u,me.v-p.v)<2.6&&Math.sin(p.t*.5)>-.3)) lookAt(p,me.u,me.v,me.eye); else p.tl=Math.sin(p.t*.7+p.idle)>.2?[.06,-.42]:[.6*Math.sin(p.t*.3),-.02]; }

/* ---------- the server ---------- */
function server(p,dt){ p.t+=dt; p.tl=null; const j=p.job; if(p.kit||p.item) carry(p); else if(!j||j.st!=='do'){ rest(p,'L'); rest(p,'R'); }
  if(!j){ if(X.sv&&X.sv.ready){ p.job={kind:'bring',st:'go'}; return; } const A=askers(false); if(A.length&&!X.sv&&!X.tk.some(t=>t.to==='serv')&&!(X.bar.job&&X.bar.job.to==='serv')){ const a=A[0], Q=A.filter(q=>q===a||a.pair&&a.pair.includes(q.seat)), mate=a.pair&&X.ppl.find(q=>q!==a&&a.pair.includes(q.seat)); if(!(mate&&mate.st!=='sit'&&a.t<14)){ p.job={kind:'ask',Q,st:'go'}; return; } }
    const c=X.left.findIndex(l=>!l.bar); if(c>=0){ p.job={kind:'clear',l:X.left.splice(c,1)[0],st:'go'}; return; }
    const h=home(), me=X.me, inW=me&&hyp(me.u-G.servAt[0],me.v-G.servAt[1])<1.0, at=inW?[h[0]+(h[0]>0?-1.6:1.6),h[1]-.5]:h; if(!p.path&&hyp(p.u-at[0],p.v-at[1])>.25) go(p,at); if(!p.path){ p.tth=Math.PI; if(me&&hyp(me.u-p.u,me.v-p.v)<3) lookAt(p,me.u,me.v,me.eye); else p.tl=[.7*Math.sin(p.t*.35),-.06]; reach(p,'L',[-.06,p.h*.55,-.22],.4,[1,-.2,-.3],[0,.2,1]); reach(p,'R',[.06,p.h*.56,-.24],.4,[-1,-.2,-.3],[0,.2,1]); } return; }
  const by=s=>{ const c=s.t, d=[-1,1].flatMap(a=>[[c[0]+a*.62,c[1]-.62],[c[0]+a*.62,c[1]+.62],[c[0],c[1]+a*.85]]).concat([beside(s)]); return d.filter(okAt).sort((x,y)=>hyp(x[0]-p.u,x[1]-p.v)-hyp(y[0]-p.u,y[1]-p.v))[0]||beside(s); };
  const to=(at,f)=>{ j.st='way'; go(p,at,()=>{ j.st='do'; p.t=0; j.sd=0; f&&f(); }); };
  if(j.kind==='ask'){ const s=j.Q[0].seat; if(!s||j.Q.some(q=>q.st!=='sit')){ p.job=null; return; } if(j.st==='go') to(by(s)); if(j.st!=='do') return; faceTo(p,s.t[0],s.t[1]); const q=j.Q[clamp(j.sd-1,0,j.Q.length-1)]; lookAt(p,q.u,q.v,eyeOf(q));
    reach(p,'L',[-.08,p.h*.62,-.27],.6,[.6,.2,-.6],[.1,.8,.5]); reach(p,'R',[.03+.012*Math.sin(p.t*9),p.h*.64,-.28],.8,[-.5,-.3,-.7],[-.5,-.7,0]);
    talk(p,j,j.Q,()=>{ const L=j.Q.flatMap(q=>q.want.map(it=>({w:q,it}))); j.Q.forEach(q=>{ q.o='wait'; }); X.tk.push({kind:'make',to:'serv',w:{},L}); p.job=null; }); return; }
  if(j.kind==='bring'){ if(j.st==='go') to(G.servAt.slice()); if(j.st==='do'&&!j.got){ p.tth=0; const q=local(p,G.serv[0],G.serv[1],0); reach(p,'R',[q[0]+.1,TOP+.05,q[2]],.4,[0,-.1,-1],[-.8,-.5,0]); reach(p,'L',[q[0]-.1,TOP+.05,q[2]],.4,[0,-.1,-1],[.8,-.5,0]); if(p.t>.8){ j.got=X.sv.L; kill(X.sv.m); X.sv=null; p.item=null; p.kit=j.got; setMesh(p,SHOPBAR.served(j.got.map(l=>l.it))); snd('clink',p.u,p.v); const l=j.got.find(q=>q.w.seat&&q.w.st==='sit'); if(!l){ p.kit=null; setMesh(p,null); p.job=null; return; } j.s=l.w.seat; j.st='way'; go(p,by(j.s),()=>{ j.st='put'; p.t=0; }); } return; }
    if(j.st==='put'){ faceTo(p,j.s.t[0],j.s.t[1]); lookAt(p,j.s.t[0],j.s.t[1],j.s.t[2]+.1); p.tlean=.15; if(p.t>.9){ p.tlean=0; p.kit=null; setMesh(p,null); rest(p,'L'); rest(p,'R'); for(const l of j.got) if(l.w.st==='sit'&&l.w.seat){ const w=l.w; if(w.again&&!food(l.it)) w.on=w.on.filter(i=>i.left>.03); w.on.push(l.it); w.o='have'; w.want=null; w.c=0; lay(w); } snd('clink',p.u,p.v); say(p,pick(['Here you go!','Enjoy!','Cheers!'])); p.job=null; p.t=0; } } return; }
  /* clear a table */ const l=j.l; if(j.st==='go') to(by(l.s)); if(j.st==='do'){ faceTo(p,l.s.t[0],l.s.t[1]); p.tlean=.15; const q=local(p,l.s.t[0],l.s.t[1],0); reach(p,'R',[q[0]+.06,l.s.t[2]+.06,q[2]],.5,[0,-.2,-1],[-.6,-.6,0]); if(p.t>.9){ p.tlean=0; kill(l.m); X.dirty=true; snd('clink',p.u,p.v); p.job=null; } } }
const okAt=q=>{ const g=X.grid, i=Math.floor((q[0]-g.u0)/g.c), j=Math.floor((q[1]-g.v0)/g.c); return i>=0&&j>=0&&i<g.w&&j<g.h&&!!g.ok[j*g.w+i]; };

/* ====================================================================================================================
   you */
const rad=a=>a*Math.PI/180;
/* a place in the plan as a place on the map */
function toMap(P,u,v){ const o=P.uv(0,0), a=P.uv(1,0), b=P.uv(0,1), A=a[0]-o[0], B=b[0]-o[0], D=a[1]-o[1], E=b[1]-o[1], q=A*E-B*D, x=u-o[0], y=v-o[1]; return [(x*E-B*y)/q,(A*y-x*D)/q]; }
const nearStool=()=>{ const m=X.me; let b=null, bd=1.05; if(m) for(const s of G.stools){ if(s.by) continue; const d=hyp(m.u-s.u,m.v-(s.v-.35)); if(d<bd){ bd=d; b=s; } } return b; };
function sitDown(at){ const s=at&&at.d?at:nearStool(); if(!s||X.mw.seat) return false; const w=X.mw, W=WALK.state; s.by=w; w.seat=s; w.stand=false; w.k=0; w.up=false; w.from=[X.me.u,X.me.v]; W.v=0; const P=X.P, a=toMap(P,s.u,s.v), b=toMap(P,s.u+s.d[0],s.v+s.d[1]); w.h1=(Math.atan2(b[0]-a[0],b[1]-a[1])*180/Math.PI+360)%360; w.h0=S.hdg+LOOK.yaw; LOOK.yaw=0; X.my.st=X.my.st||'sit'; dirty=true; return true; }
function getUp(){ const w=X.mw; if(!w.seat||w.up||w.k<1||X.my.st==='menu') return false; w.up=true; X.my.call=false; if(w.go.length&&X.my.st!=='made') bagOff(w); return true; }
/* to go: into your hands */
function bagOff(w){ if(!w.go.length) return; CARRY.add(w.go); w.go=[]; kill(w.goM); w.goM=null; snd('paper',X.me?X.me.u:0,X.me?X.me.v:0); X.dirty=true; }
/* on your stool: you stay where you are, look round with the steering, and see from sitting height */
function seated(dt,me,rec){ const w=X.mw, s=w.seat, W=WALK.state, H=window.CTRL&&CTRL.held; w.k=clamp(w.k+(w.up?-dt:dt)/.75,0,1); const k=ease(w.k), out=w.up?w.out||[s.u,G.cv-1.0]:w.from, u=mix(out[0],s.u,k), v=mix(out[1],s.v,k), p=toMap(X.P,u,v), r=rec;
  S.lng=r.cx+p[0]/r.kx; S.lat=r.cy+p[1]/r.ky; if(!w.up&&w.k<1) S.hdg=(w.h0+(((w.h1-w.h0)%360+540)%360-180)*k+360)%360; me.x=p[0]; me.y=p[1]; X.me.u=u; X.me.v=v;
  if(H&&X.my.st!=='menu'&&w.k===1){ const t=(H('steerR')?1:0)-(H('steerL')?1:0), q=(H('gas')?1:0)-(H('brake')?1:0); if(t) LOOK.yaw=clamp(LOOK.yaw+t*75*dt,-120,120); if(q) LOOK.pitch=clamp(LOOK.pitch+q*60*dt,-70,60); if(t||q) dirty=true; } if(!w.up&&w.k<1) LOOK.pitch=mix(LOOK.pitch,s.t?innerWidth<innerHeight*.75?-46:-32:-24,k*.3) /* at a table: your plate clear of the keys at the bottom */;
  const h=PEOPLE.eye()/.93; W.sitY=-(h*.515-s.h)*k; W.sit={sit:k,seat:s.h,foot:s.foot,gv:0,lean:.05*k}; if(w.k<1) dirty=true;
  if(w.up&&w.k<=0) standing(); }
function standing(){ const w=X.mw, W=WALK.state; if(w.seat){ if(w.set) X.left.push({m:w.set,s:w.seat,u:w.seat.u,v:w.seat.v,bar:!!w.seat.bar}); w.seat.by=null; } w.set=null; w.seat=null; w.on=[]; w.item=null; w.up=false; W.sitY=0; W.sit=null; W.posed=true; if(X.my.st==='sit') X.my.st=''; dirty=true; }
/* what may still be added to an order: two glasses, and the rest must fit in front of you or in your hands */
const hereOK=L=>{ const w=X.mw, A=w.on.filter(i=>i.left>.03).concat(L); return !!w.seat&&A.filter(i=>!food(i)).length<=2&&A.filter(food).length<=2; }, goes=L=>L.filter(i=>!glassy(i)), goOK=L=>!C.roomFor(CARRY.list.concat(X.mw.go),goes(L));
function fit(cart,m){ const L=cart.concat(C.make(X.shop,m.id)); if(m.hold==='glass'&&(!X.mw.seat||!hereOK(L.filter(glassy)))) return false; return hereOK(L)||goOK(L); }
function order(cart){ const L=cart.slice(), g=goes(L), send=go=>{ K.closeMenu(); for(const i of L) if(glassy(i)||!go) here(i); else i.here=false; const w=X.mw, p=X.bar; w.on=w.on.filter(i=>i.left>.03); lay(w); X.my.its=L; X.my.st='made'; X.my.call=false; if(p.job&&p.job.kind==='ask'&&p.job.w===w) p.job=null; X.tk.unshift({kind:'make',to:'seat',w,L:L.map(it=>({w,it}))}); say(p,cap(L.length===1?C.label(L[0]):C.say(L))+(g.length&&go?' to go':'')+', '+pick(['coming right up!','you got it!','no problem!']),'me'); };
  if(!g.length) return send(false); const a=hereOK(L), b=goOK(L); if(a&&b) K.show('For here, or to go?',[{t:'For here',e:'🍽️',f:()=>send(false)},{t:'To go',e:'🛍️',f:()=>send(true)}],()=>K.menu(true)); else send(b); }
function cancel(){ const p=X.bar; if(X.my.st!=='menu') return; X.my.st=''; X.my.call=false; if(p.job&&p.job.kind==='ask'&&p.job.w===X.mw) p.job=null; X.mw.stand=false; say(p,'No problem, take your time.','me'); }
const call=()=>{ X.my.call=true; if(!X.mw.seat) X.mw.stand=true; const j=X.bar.job; if(j&&j.kind==='ask'&&j.w===X.mw) X.bar.t=0; return true; };
const low=it=>it.m.n.toLowerCase(), up=(w,f)=>w.on.find(i=>food(i)===f&&i.left>.03);
/* a sip or a bite of what is in front of you; what is in your hand is drawn by js/enh/carry.js */
function sip(it){ if(!X||!X.mw.seat||X.mw.k<1||X.mw.item) return false; const w=X.mw; it=it||w.last&&w.last.left>.03&&w.last||up(w,false)||up(w,true); if(!it) return false; if(!CARRY.taste(it,food(it),()=>{ w.item=null; if(X&&X.mw===w){ if(it.left<.04){ it.left=0; toast('That was the last of your '+low(it)+'.',2200); } lay(w); } })) return false; w.last=it; w.item=it; lay(w); return true; }
function mine(dt,me,rec){ const my=X.my, w=X.mw; if(w.seat) seated(dt,me,rec); CARRY.table(!!w.seat);
  if(my.st==='menu'){ K.keysTick(); return {hud:'',buttons:[]}; }
  if(w.seat){ if(w.k<1) return {hud:'',buttons:[]}; const B=[], d=up(w,false), f=up(w,true); if(my.st!=='made') B.push({t:w.on.length||w.go.length?'Order more':'Order',i:'📋',s:w.on.length||w.go.length?'More':'Order',go:!d&&!f,f:call}); if(d) B.push({t:'Sip '+low(d),i:d.m.i,s:'Sip',it:d,go:true,f:()=>sip(d)}); if(f) B.push({t:'Eat '+low(f),i:f.m.i,s:'Eat',it:f,go:!d,f:()=>sip(f)}); if(my.st!=='made') B.push({t:'Get up',i:'🚶',f:getUp});
    return {hud:my.st==='made'?'Your order is being made.':my.call?'The bartender is on the way.':w.go.length?'Your order to go is on the bar. You take it along when you get up.':'',buttons:B,eat:sip}; }
  const u=X.me.u, v=X.me.v, end=hyp(u-G.servAt[0],v-G.servAt[1])<.95;
  if(my.st==='ready'){ const dd=hyp(u-G.serv[0],v-G.cv)<1.7; return dd?{hud:'Your order is ready.',buttons:[{t:'Pick up',go:true,f:pickUp}]}:{hud:'Your order to go is ready at the end of the bar.'}; }
  if(my.st==='made') return {hud:'Your order to go is being made. Wait at the end of the bar.'};
  if(w.stand&&hyp(u-G.servAt[0],v-G.servAt[1])>1.6){ w.stand=false; my.call=false; }
  const s=nearStool(), B=[]; if(s) B.push({t:'Sit down',go:true,f:sitDown}); if(end) B.push({t:'Order to go',go:!s,f:call}); return B.length||w.stand?{hud:w.stand&&my.call?'The bartender is on the way.':'',buttons:B}:null; }
function pickUp(){ if(X.my.st!=='ready') return false; bagOff(X.mw); X.my.st=''; X.mw.stand=false; return true; }
/* Enter: the next thing you'd do */
function act(){ const w=X.mw, my=X.my; if(w.seat) return w.k<1?true:my.st==='made'?sip()||true:up(w,false)||up(w,true)?sip()||true:call(); if(my.st==='ready') return pickUp(); if(!X.me||my.st==='made') return false; if(nearStool()) return sitDown(); if(hyp(X.me.u-G.servAt[0],X.me.v-G.servAt[1])<.95) return call(); return false; }

/* ---------- each frame ---------- */
function tick(dt){ let mv=false; for(let i=X.slide.length-1;i>=0;i--){ const s=X.slide[i]; s.t+=dt/.4; const k=ease(s.t); s.m.position.set(mix(s.a[0],s.b[0],k),mix(s.a[2],s.b[2],k),-mix(s.a[1],s.b[1],k)); s.m.rotation.y=s.b[3]*k; mv=true; if(s.t>=1){ X.slide.splice(i,1); s.f(); } }
  if(G.tvs.length&&(X.tvT=(X.tvT||0)-dt)<0&&X.me){ X.tvT=gfx('ppl')>1?.1:.2; SHOPBAR.tv(X.t); mv=true; } return mv; }
function who(p,dt){ if(p.staff==='bar') bartender(p,dt); else if(p.staff==='server') server(p,dt); else if(p.st==='sit'){ if(p.keep){ p.stay=p.keep; p.keep=0; } if(p.on.length&&!p.set&&!p.laid){ p.laid=true; lay(p); } sitting(p,dt); } else customer(p,dt); }
function close(){ if(!X) return; const w=X.mw; if(w.go.length) CARRY.add(w.go); for(const p of X.ppl){ kill(p.set); if(p.off) kill(p.off.m); } kill(w.set); kill(w.goM); if(X.sv) kill(X.sv.m); for(const l of X.left) kill(l.m); for(const s of X.slide) kill(s.m); const W=WALK.state; W.sitY=0; W.sit=null; W.posed=true; CARRY.table(false); for(const s of G.stools.concat(G.seats)) s.by=null; X=G=null; }
K.flows.bar={open,arrive,who,tick,mine,act,fit,order,cancel,close,locked:()=>!!(X&&X.mw.seat)};
window.BARLIFE={stand:()=>{ const w=X&&X.mw, r=X&&X.P&&X.P.rec; if(!w||!w.seat||!w.from||!r) return null; const p=toMap(X.P,w.from[0],w.from[1]); return {lng:r.cx+p[0]/r.kx,lat:r.cy+p[1]/r.ky}; },   /* sitting: the free spot beside your seat (js/enh/savepos.js) */
  sip:()=>sip(),state:()=>X,kit:{use:x=>{ X=x; G=x&&x.G; },kill,show,food,glassy,here,lay,spotOf,take,wants,sitting,done,talk,pouring,okAt,sitDown,seated,bagOff,hereOK,goes,goOK,fit,sip,low,up,tick,close}};
})();
