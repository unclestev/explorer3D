/* The people in the sit-down restaurants, and you at a table (owner 2026-12-23, docs/open-businesses-plan.md phase 4: "Host, servers and
   cooks; be seated, order, eat; or takeout at the host stand"). The host shows people to a table and lays the menus down; the server takes the
   order, brings the drinks first and the plates when the cook has set them in the pass; empty tables are cleared. You can also sit down at
   any free table yourself, or order to go at the host stand. What you leave can be boxed up (js/enh/carry.js takes it to the car).
   The room is js/enh/shopdine.js; sitting, sipping and eating are js/enh/barlife.js's (BARLIFE.kit), walking and hands js/enh/shops.js's
   (SHOPS.kit). It takes over for a profile with flow 'table'. On Battery one person does it all and the kitchen works out of sight. No money.
   window.DINELIFE = {state} */
(()=>{
'use strict';
const C=window.SHOPCORE, K=window.SHOPS&&SHOPS.kit, B=window.BARLIFE&&BARLIFE.kit; if(!K||!B||!window.SHOPDINE) return;
const {person,go,straight,hold,reach,rest,setMesh,say,snd,looks,lookAt,faceTo,local,eyeOf,carry,customer,beside,cap,pick,rnd,clamp,ease,hyp}=K;
const {kill,show,food,here,take,okAt,low,up}=B;
const NUM=['','one','two','three','four'];
let X=null, G=null;
const N=()=>[2,4,6][gfx('ppl')], mineNew=()=>({me:true,seat:null,on:[],go:[],item:null}), guests=()=>X.ppl.filter(p=>!p.staff&&p.st!=='leave').length;
const walkTo=(p,at,then)=>{ if(hyp(p.u-at[0],p.v-at[1])<.08){ p.path=null; then(); } else if(p.staff==='cook') straight(p,[at],then); else go(p,at,then); };

/* ---------- opening up ---------- */
function open(x,R,shirt){ X=x; G=X.G; Object.assign(X,{slide:[],left:[],dr:[],up:[],par:[],mn:new Map(),mineL:[],mw:mineNew(),fin}); B.use(X);
  for(const tb of G.tables){ tb.res=null; tb.by=null; tb.ok=tb.seats.filter(s=>okAt(beside(s))); if(tb.ok.length&&!C.path(X.grid,[0,.75],beside(tb.ok[0]))) tb.ok=[]; }
  const mk=(job,at,th)=>{ const lk=looks(R,shirt), p=person({staff:job,lk,h:lk.h,u:at[0],v:at[1],th,st:'idle',pace:job==='server'?1.45:1.25}); X.ppl.push(p); return p; }, l=gfx('ppl'); X.host=X.cash=X.bar=mk('host',G.hostPost,Math.PI);
  X.srvs=l>0?[mk('server',G.home[0],Math.PI)]:[X.host]; if(l>1&&G.tables.length>7) X.srvs.push(mk('server',G.home[1],Math.PI)); if(l>0) X.cook=mk('cook',G.st[G.hot[0]].at,0);
  /* people who were here already, some eating, some still reading the menu */
  let left=Math.max(1,N()-1); for(let i=0;i<4&&left>0;i++){ const n=Math.min(left,size()), tb=table(n); if(!tb) break; const eat=i===0||Math.random()<.6, pt={Q:[],tb}; tb.res=pt; X.par.push(pt); pt.on=true;
    seatsOf(tb,n).forEach((s,k)=>{ const lk=looks(Math.random), on=eat?B.wants():[]; on.forEach(q=>{ q.left=rnd(.35,1); }); const p=person({lk,h:lk.h,u:s.u,v:s.v,th:Math.atan2(s.d[0],s.d[1]),st:'sit',seat:s,sit:1,o:eat?'have':'',on,item:on[0]||null,t:rnd(0,3),stay:rnd(30,130),n:k,pt}); s.by=p; pt.Q.push(p); X.ppl.push(p); left--; }); pt.Q.forEach(q=>{ q.pair=pt.Q.map(z=>z.seat); }); } }
const size=()=>{ const r=Math.random(); return r<.2?1:r<.7?2:r<.85?3:4; };
/* a table for n: free, cleared, not where you are standing, and no bigger than it has to be */
const isFree=tb=>!tb.res&&tb.ok.length>0&&!tb.seats.some(s=>s.by)&&!X.left.some(l=>l.s.tb===tb);
function table(n,me){ const L=G.tables.filter(tb=>isFree(tb)&&tb.ok.length>=n&&(me||!X.me||hyp(X.me.u-tb.u,X.me.v-tb.v)>1.5)); if(!L.length) return null; const m=Math.min(...L.map(t=>t.ok.length)); const S=L.filter(t=>t.ok.length===m); return pick(me&&L.some(t=>t.booth)?L.filter(t=>t.booth):S); }
/* face to face first */
const seatsOf=(tb,n)=>{ const a=tb.ok[0], L=tb.ok.slice().sort((x,y)=>(x===a?-9:x.d[0]*a.d[0]+x.d[1]*a.d[1]+hyp(x.u-a.u,x.v-a.v)*.2)-(y===a?-9:y.d[0]*a.d[0]+y.d[1]*a.d[1]+hyp(y.u-a.u,y.v-a.v)*.2)); return L.slice(0,n); };
/* where a server stands at a table */
function stands(tb){ if(tb.by) return tb.by; const o=[]; for(const r of [.75,.9,1.05,1.2,1.4,1.65]){ for(let i=0;i<16;i++){ const a=i*Math.PI/8, q=[tb.u+Math.cos(a)*r,tb.v+Math.sin(a)*r]; if(okAt(q)&&!tb.seats.some(s=>hyp(s.u-q[0],s.v-q[1])<.42)) o.push(q); } if(o.length>2) break; } const L=o.filter(q=>C.path(X.grid,[0,.75],q)); return tb.by=L.length?L:[beside(tb.seats[0])]; }
const near=(tb,p)=>stands(tb).slice().sort((x,y)=>hyp(x[0]-p.u,x[1]-p.v)-hyp(y[0]-p.u,y[1]-p.v))[0];
/* menus on the table */
const lay=s=>{ if(X.mn.has(s)) return; const m=SHOPDINE.menu(G.acc,1,false), q=B.spotOf(s,true,0); m.position.set(q[0],q[2],-q[1]); m.rotation.y=q[3]; X.mn.set(s,show(m)); }, unlay=s=>{ const m=X.mn.get(s); if(m){ kill(m); X.mn.delete(s); X.dirty=true; } };

/* ---------- guests ---------- */
function arrive(){ const room=N()-guests(); if(room<1||X.par.some(p=>!p.on)) return; const n=Math.min(room,size()), tb=table(n); if(!tb) return; const pt={Q:[],tb,t:0}, s=Math.random()<.5?-1:1; tb.res=pt; X.par.push(pt);
  seatsOf(tb,n).forEach((q,i)=>{ const lk=looks(Math.random), p=person({lk,h:lk.h,u:s*(4.5+i*.9),v:-2.6,st:'enter',seat:null,to1:q,o:'',on:[],stay:rnd(60,170),n:i,pt}); q.by=p; pt.Q.push(p); X.ppl.push(p); straight(p,[[s*.9,-1.7],[0,-.75],[0,.75]],()=>{ p.st='lobby'; go(p,G.wait[i]); }); p.th=Math.atan2(-s,.2); }); pt.Q.forEach(q=>{ q.pair=pt.Q.map(z=>z.to1); }); }
/* a party goes home together */
function fin(p){ p.fin=true; const Q=p.pt?p.pt.Q:[p]; if(Q.every(q=>q.fin||q.st!=='sit')) Q.forEach((q,i)=>{ if(q.st==='sit') B.done(q); }); }
function guest(p,dt){ if(p.st==='sit'){ if(p.on.length&&!p.set&&!p.laid){ p.laid=true; B.lay(p); } if(p.o===''&&p.want&&X.mn.has(p.seat)&&p.t>.8){ B.sitting(p,dt); if(p.st==='sit'&&Math.sin(p.t*.6+p.idle)>-.5) p.tl=[.1*Math.sin(p.t*.7),-.5]; } else B.sitting(p,dt); return; }
  if(p.st==='lobby'){ p.t+=dt; p.tl=null; if(!p.path){ faceTo(p,G.host[0],G.host[1]+.5); const h=X.host; if(hyp(h.u-p.u,h.v-p.v)<3) lookAt(p,h.u,h.v,eyeOf(h)); else p.tl=[.6*Math.sin(p.t*.4+p.idle),-.03]; } return; }
  customer(p,dt); }
const toSeat=p=>{ p.st='toseat'; p.seat=p.to1; go(p,beside(p.to1),()=>{ p.st='down'; p.t=0; p.from=[p.u,p.v]; }); };

/* ---------- orders ---------- a line: {w: whose, it}. Drinks go to a server, plates to the cook; to go is kept apart */
function send(L){ for(const g of [true,false]){ const Q=L.filter(l=>!!l.it.here===g), d=Q.filter(l=>!food(l.it)), f=Q.filter(l=>food(l.it)); const add=L[0].w.me?'unshift':'push'; if(d.length) X.dr[add]({L:d,go:!g}); if(f.length) X.tk[add]({L:f,go:!g,i:0,T:0}); } }   /* yours first */
function deliver(L){ let me=false; for(const l of L){ let w=l.w; const it=l.it; if(w.me){ me=true; X.mineL=X.mineL.filter(q=>q!==l); if(!it.here) w=X.mw; } if(!it.here){ w.go.push(it); bagMesh(); continue; } if(!w.seat||!w.me&&w.st!=='sit') continue;
    if(w.again&&!food(it)) w.on=w.on.filter(i=>i.left>.03); w.on.push(it); if(!w.me){ w.due=Math.max(0,(w.due||0)-1); if(w.o!=='have'){ w.o='have'; w.c=0; } w.want=null; } B.lay(w); }
  if(me&&!X.mineL.length) X.my.st=X.mw.seat?'':X.mw.go.length?'ready':''; }
/* your things to go: on your table, or on the host stand */
function bagMesh(){ const w=X.mw, s=w.seat; kill(w.goM); w.goM=null; if(!w.go.length) return; const m=w.goM=SHOPFIT.pack(w.go); if(s){ const [a,b]=s.d; m.position.set(s.u+a*.62-b*.4,s.t[2]+.003,-(s.v+b*.62+a*.4)); } else m.position.set(G.bagAt[0],G.bagAt[2],-G.bagAt[1]); show(m); }

/* ---------- the cook ---------- */
function plated(l,t){ const k=G.pass.findIndex((_,i)=>!X.up.some(u=>u.k===i)); if(k<0) return false; const q=G.pass[k], m=show(SHOPFIT.item(l.it)); m.position.set(q[0],q[2],-q[1]); X.up.push({k,m,t}); t.i++; if(t.i>=t.L.length){ t.done=true; snd('bell',q[0],q[1]); } return true; }
const fire=l=>G.st[l.it.m.fire]||G.st[G.hot[0]];
function cook(p,dt){ p.t+=dt; p.tl=null; let j=p.job; if(!j){ const t=X.tk.find(t=>!t.done&&!t.on); if(t){ t.on=true; j=p.job={t,st:'go'}; } }
  if(!j){ /* nothing on order: tends what is on the stove, looks out through the pass */ const H=G.hot; p.k=p.k||0; if(p.stay==null) p.stay=rnd(7,14); if(p.t>p.stay&&!p.path){ p.t=0; p.stay=rnd(7,14); p.k=(p.k+1)%H.length; straight(p,[G.st[H[p.k]].at]); } if(p.path){ rest(p,'L'); rest(p,'R'); return; } work(p,G.st[H[p.k]]); return; }
  const l=j.t.L[j.t.i], s=fire(l); if(j.st==='go'){ j.st='way'; walkTo(p,s.at,()=>{ j.st='do'; p.t=0; snd(C.recipe(l.it)[0][2],p.u,p.v); }); }
  if(j.st==='do'){ work(p,s); if(p.t>(j.n?2.2:C.recipe(l.it)[0][1])){ j.n=1; p.tlean=0; take(p,l.it,'R'); j.st='way'; const k=G.pass.findIndex((_,i)=>!X.up.some(u=>u.k===i)); j.k=k<0?0:k; walkTo(p,[G.pass[j.k][0],G.cookV],()=>{ j.st='put'; p.t=0; }); } return; }
  if(p.item) carry(p); else { rest(p,'L'); rest(p,'R'); }
  if(j.st==='put'){ p.tth=Math.PI; const q=G.pass[j.k], U=p.mesh?p.mesh.userData:{gy:.03}, z=-Math.min(.6,p.v-q[1]); if(p.item) for(const s2 of U.half?['L','R']:['R']) hold(p,s2,[U.half?(s2==='L'?-1:1)*U.half:0,q[2]+(U.gy||.03)+.05,z],U.half||U.hang?[0,0,-1]:[0,1,0]); if(p.t>.6&&plated(l,j.t)){ take(p,null); rest(p,'L'); rest(p,'R'); p.t=0; if(j.t.done){ say(p,'Order up!'); p.job=null; } else j.st='go'; } } }
function work(p,s){ const q=local(p,s.to[0],s.to[1],s.y), c=(p.t+p.idle)%9, upw=!p.job&&c>7.4; p.tth=0; p.tlean=upw?.02:.12; reach(p,'R',[q[0]+.12+.09*Math.sin(p.t*2.4),s.y+.09+.035*Math.sin(p.t*4.8),q[2]+.12],.6,[-.1,-.35,-1],[-.6,-.7,0]); reach(p,'L',[q[0]-.16,s.y+.07+(c<3?.03*Math.sin(p.t*3):0),q[2]+.16],.4,[.1,-.3,-1],[.4,-.8,0]); p.tl=upw?[.5*Math.sin(p.idle+p.t*.2),-.05]:[.1*Math.sin(p.t),-.48]; }

/* ---------- the host and the servers ---------- */
const HEY=['Hi, welcome! A table, or an order to go?','Hello! Would you like a table, or something to go?','Welcome in! Dining with us, or an order to go?'], HERE=['Here you are. Your server will be right with you.','Here\'s your table. Enjoy your meal!'], MORE=['Can I get you anything else?','How is everything?'], ENJOY=['Here you go. Enjoy!','Enjoy your meal!','Here we are!'];
const end=p=>{ p.job=null; p.t=0; p.tlean=0; if(p.kit||p.item||p.mesh){ p.kit=null; take(p,null); } p.mnu=false; rest(p,'L'); rest(p,'R'); };
function staff(p,dt){ p.t+=dt; p.tl=null; const j=p.job, me=X.me; if(p.mnu) hold(p,'R',[.17,p.h*.6,-.3],[0,1,.12]); else if(p.kit||p.item) carry(p); else if(!j||j.st!=='do'){ rest(p,'L'); rest(p,'R'); }
  if(p===X.host&&me&&!X.my.hey&&me.v>.5&&!X.mw.seat&&!X.my.st&&(!j||j.kind!=='seat')&&hyp(me.u-p.u,me.v-p.v)<5){ X.my.hey=true; say(p,pick(HEY),'me'); }
  if(!j){ next(p); if(!p.job) idle(p); return; } JOB[j.kind](p,j,dt); }
function next(p){ const my=X.my, w=X.mw, set=j=>{ p.job=Object.assign({st:'go'},j); p.path=null; p.t=0; }, srv=X.srvs.includes(p);
  if(p===X.host){ if(my.st==='table'&&X.tbl) return set({kind:'seat',me:true,tb:X.tbl}); if(my.call&&!w.seat) return set({kind:'stand'}); const pt=X.par.find(q=>!q.on&&!q.led&&q.Q.every(z=>z.st==='lobby'&&!z.path&&z.rig)); if(pt){ pt.led=true; return set({kind:'seat',pt,tb:pt.tb}); } }
  if(!srv) return;
  if(w.seat&&w.k===1&&(my.call||my.st==='sit')&&!X.srvs.some(q=>q.job&&q.job.me)){ if(my.st==='sit') my.st=''; return set({kind:'ask',me:true,tb:w.seat.tb}); }
  let i=X.tk.findIndex(t=>t.done&&t.L[0].w.me); if(i<0) i=X.tk.findIndex(t=>t.done); if(i>=0) return set({kind:'food',t:X.tk.splice(i,1)[0]}); if(X.dr.length) return set({kind:'drinks',t:X.dr.shift(),i:0});
  const a=X.ppl.find(q=>q.st==='sit'&&q.o===''&&q.want&&q.rig&&!q.taken&&q.t>(q.again?1.4:3.5)&&(q.again||q.t>16||q.pt.Q.every(z=>z.st==='sit'&&z.rig))); if(a){ const Q=a.again?[a]:a.pt.Q.filter(q=>q.st==='sit'&&q.o===''&&q.want&&!q.taken); Q.forEach(q=>{ q.taken=true; }); return set({kind:'ask',Q,tb:a.seat.tb}); }
  if(X.left.length){ const tb=X.left[0].s.tb, L=X.left.filter(l=>l.s.tb===tb); if(!tb.seats.some(s=>s.by&&s.by.st==='up')){ X.left=X.left.filter(l=>l.s.tb!==tb); tb.dirty=L; return set({kind:'clear',L,tb}); } } }
function idle(p){ const me=X.me, host=p===X.host, i=Math.max(0,X.srvs.indexOf(p)); let at=host?G.hostPost:G.home[i]; if(!host&&me&&hyp(me.u-at[0],me.v-at[1])<.9) at=G.home[1-i]; if(!p.path&&hyp(p.u-at[0],p.v-at[1])>.2) go(p,at); if(p.path) return; p.tth=Math.PI; const m=me&&hyp(me.u-p.u,me.v-p.v)<3.6, g=host&&X.ppl.find(q=>q.st==='lobby');
  if(m) lookAt(p,me.u,me.v,me.eye); else if(g) lookAt(p,g.u,g.v,eyeOf(g)); else p.tl=host&&Math.sin(p.t*.3)>.2?[.1*Math.sin(p.t),-.45]:[.7*Math.sin(p.t*.35+p.idle),-.06];
  if(host){ const q=local(p,G.host[0],G.host[1],0); reach(p,'L',[-.2,1.11,Math.max(-.5,q[2]+.05)],.2,[.1,-.12,-1],[0,-1,0]); if(!m&&!g&&Math.sin(p.t*.3)>.2) reach(p,'R',[.2+.05*Math.sin(p.t*2),1.13,Math.max(-.5,q[2]+.05)],.4,[-.1,-.2,-1],[0,-1,0]); } else { reach(p,'L',[-.06,p.h*.55,-.22],.4,[1,-.2,-.3],[0,.2,1]); reach(p,'R',[.06,p.h*.56,-.24],.4,[-1,-.2,-.3],[0,.2,1]); } }
const way=(p,j,at,st)=>{ j.st='way'; walkTo(p,at,()=>{ j.st=st||'do'; p.t=0; j.sd=0; }); };
const JOB={
  /* to the table: hello, menus, "right this way" */
  seat(p,j){ const pt=j.pt, me=j.me, w=X.mw, n=me?1:pt.Q.length, q0=me?X.me:pt.Q[0]; if(me&&!X.tbl){ return end(p); }
    if(j.st==='go') way(p,j,G.hostPost,'hi'); if(j.st==='hi'){ if(!q0){ return end(p); } faceTo(p,q0.u,q0.v); lookAt(p,q0.u,q0.v,me?q0.eye:eyeOf(q0)); if(!j.sd&&p.t>.3){ j.sd=1; say(p,(me?'':'Hi, welcome! Table for '+NUM[n]+'? ')+pick(['Right this way.','Follow me, please.']),me?'me':null); } reach(p,'R',[.3,1.14,-.45],.5,[0,-.2,-1],[-.4,-.8,0]); if(p.t>(me?1.1:2.2)){ rest(p,'R'); setMesh(p,SHOPDINE.menu(G.acc,n,true)); p.side='R'; p.mnu=true; j.st='lead'; if(me) X.my.st='lead'; p.t=0; const at=near(j.tb,p); go(p,at,()=>{ j.st='there'; p.t=0; j.sd=0; }); } return; }
    if(j.st==='lead'||j.st==='there'){ if(pt) pt.Q.forEach((q,i)=>{ if(q.st==='lobby'&&(j.st==='there'||p.t>1.1+i*.7)) toSeat(q); }); if(me&&j.st==='lead'){ const d=X.me?hyp(X.me.u-p.u,X.me.v-p.v):0; p.pace0=p.pace0||p.pace; p.pace=d>3.2?.25:Math.min(1.2,p.pace0); } }
    if(j.st==='there'){ if(p.pace0) p.pace=p.pace0; faceTo(p,j.tb.u,j.tb.v); if(p.t>.5&&!j.sd){ j.sd=1; p.mnu=false; setMesh(p,null); rest(p,'R'); (me?j.tb.ok.slice(0,1):pt.Q.map(q=>q.to1)).forEach(lay); say(p,pick(HERE),me?'me':null); } if(j.sd&&p.t<2.4) lookAt(p,j.tb.u,j.tb.v,1); if(p.t>(me?1.8:1.5)){ if(pt) pt.on=true; if(me&&X.my.st==='lead') X.my.st='at'; end(p); } } },
  /* your order to go, at the stand */
  stand(p,j){ const my=X.my, me=X.me; if(j.st==='go') way(p,j,G.hostPost); if(!me||X.mw.seat||!my.call&&my.st!=='menu') return end(p); faceTo(p,me.u,me.v); if(j.st!=='do') return; lookAt(p,me.u,me.v,me.eye); const q=local(p,G.host[0],G.host[1],0); reach(p,'R',[.12+.03*Math.sin(p.t*7),1.2+.02*Math.sin(p.t*11),Math.max(-.5,q[2])],.5,[-.1,.1,-1],[0,-1,-.3]); if(my.call&&!my.st&&p.t>.2){ my.call=false; say(p,pick(['What can I get you?','Sure! What would you like?']),'me'); K.startMenu(); } },
  ask(p,j,dt){ const my=X.my, w=X.mw; if(j.st==='go') way(p,j,near(j.tb,p)); if(j.me){ if(!w.seat||my.st==='made') return end(p); } else if(j.Q.some(q=>q.st!=='sit')){ j.Q.forEach(q=>{ q.taken=false; }); return end(p); } if(j.st!=='do') return; faceTo(p,j.tb.u,j.tb.v);
    reach(p,'L',[-.08,p.h*.62,-.27],.6,[.6,.2,-.6],[.1,.8,.5]); reach(p,'R',[.03+.012*Math.sin(p.t*9),p.h*.64,-.28],.8,[-.5,-.3,-.7],[-.5,-.7,0]);
    if(j.me){ const me=X.me; if(me) lookAt(p,me.u,me.v,me.eye); if(!j.sd){ j.sd=1; if(!my.call) say(p,w.on.length?pick(MORE):pick(G.prof.hi),'me'); } if(my.call&&my.st!=='menu'){ my.call=false; my.st=''; K.startMenu(); } if(my.st==='menu') p.t=1; else if(p.t>13) end(p); return; }
    const q=j.Q[clamp(j.sd-1,0,j.Q.length-1)]; lookAt(p,q.u,q.v,eyeOf(q)); B.talk(p,j,j.Q,()=>{ const L=j.Q.flatMap(q=>q.want.map(it=>({w:q,it}))); j.Q.forEach(q=>{ q.o='wait'; q.taken=false; q.due=q.want.length; unlay(q.seat); }); j.tb.seats.forEach(unlay); send(L); end(p); }); },
  /* drinks at the servers' station: the glass in the left hand fills under the spout */
  drinks(p,j){ const S=G.st.drink, t=j.t; if(j.st==='go') way(p,j,S.at); if(j.st==='do'){ const l=t.L[j.i], it=l.it, q=local(p,S.to[0],S.to[1],0), k=p.t/1.6; p.tth=0; p.tlean=.08; if(!j.sd&&p.t>.3){ j.sd=1; snd(it.m.hot?'pour':it.m.way==='gun'?'ice':'clink',p.u,p.v); } if(k<.25){ reach(p,'R',[q[0]+.1,1.12,q[2]+.1],.5,[0,-.1,-1],[-1,-.1,0]); } else { B.pouring(p,Object.assign({},it),(k-.3)/.6); reach(p,'R',[q[0]+.12,1.3,q[2]+.1],.6,[-.2,.1,-1],[-1,-.1,0]); }
      if(p.item) hold(p,'L',[q[0]-.04,1.08,Math.max(-.5,q[2]+.12)]); lookAt(p,S.to[0],S.to[1],1.1); if(p.t>1.6){ p.t=0; j.sd=0; p.fill=null; if(++j.i>=t.L.length){ take(p,null); p.tlean=0; loadUp(p,t); bring(p,j); } } return; }
    if(j.st==='put') put(p,j); },
  food(p,j){ const t=j.t, U=X.up.filter(u=>u.t===t); if(j.st==='go') way(p,j,[G.pass[U.length?U[0].k:0][0],G.passV]); if(j.st==='do'){ p.tth=0; const a=G.pass[U.length?U[0].k:0], q=local(p,a[0],a[1],0); for(const s of ['L','R']) reach(p,s,[q[0]+(s==='L'?-.15:.15),a[2]+.06,q[2]],.4,[0,-.1,-1],[s==='L'?.8:-.8,-.5,0]); lookAt(p,a[0],a[1],a[2]); if(p.t>.8){ U.forEach(u=>kill(u.m)); X.up=X.up.filter(u=>u.t!==t); X.dirty=true; snd('clink',p.u,p.v); rest(p,'L'); rest(p,'R'); loadUp(p,t); bring(p,j); } return; }
    if(j.st==='put') put(p,j); },
  clear(p,j){ if(j.st==='go') way(p,j,near(j.tb,p)); if(j.st==='do'){ faceTo(p,j.tb.u,j.tb.v); lookAt(p,j.tb.u,j.tb.v,.8); p.tlean=.15; const q=local(p,j.tb.u,j.tb.v,0); reach(p,'R',[q[0]+.1+.08*Math.sin(p.t*4),.82,Math.max(-.6,q[2])],.4,[0,-.2,-1],[-.2,-.9,0]); if(p.t>.8&&!j.got){ j.got=1; snd('clink',p.u,p.v); j.L.forEach(l=>kill(l.m)); j.L=[]; X.dirty=true; } if(p.t>2){ j.tb.dirty=null; end(p); } } }
};
function loadUp(p,t){ const its=t.L.map(l=>l.it); if(t.go) K.load(p,its); else { p.item=null; p.kit=its; p.side='R'; setMesh(p,SHOPDINE.tray(its)); } }
/* where it goes: the table, or the host stand for an order to go */
function bring(p,j){ const t=j.t, l=t.L.find(l=>l.w.seat&&(l.w.me||l.w.st==='sit')), s=t.go?X.mw.seat:l&&l.w.seat; if(!s&&!t.go){ deliver(t.L); return end(p); } j.at=s?s.tb:null; j.st='way'; go(p,s?near(s.tb,p):G.bagFrom,()=>{ j.st='put'; p.t=0; }); }
function put(p,j){ if(j.t.go&&!!j.at!==!!X.mw.seat) return bring(p,j); const a=j.at?[j.at.u,j.at.v]:G.host; faceTo(p,a[0],a[1]); lookAt(p,a[0],a[1],.9); p.tlean=.14; if(p.t>.9){ const L=j.t.L, me=L.some(l=>l.w.me); deliver(L); snd(j.t.go?'paper':'clink',p.u,p.v); say(p,me&&!j.at?(X.my.st==='ready'?'Your order is ready. Enjoy!':'Here\'s the first part of your order.'):pick(ENJOY),me?'me':null); end(p); } }

/* ====================================================================================================================
   you */
const atStand=()=>X.me&&hyp(X.me.u-G.host[0],X.me.v-G.host[1])<1.75&&X.me.v<G.host[1]+.35;
const nearSeat=()=>{ const m=X.me; let b=null, bd=.95; if(m) for(const tb of G.tables){ if(tb.res&&tb.res!=='me'||X.left.some(l=>l.s.tb===tb)||tb.dirty) continue; for(const s of tb.ok){ if(s.by) continue; const q=beside(s), d=Math.min(hyp(m.u-s.u,m.v-s.v),hyp(m.u-q[0],m.v-q[1])+.1)-(X.tbl===tb?.7:0); if(d<bd){ bd=d; b=s; } } } return b; };
function wantTable(){ const tb=table(1,true); if(!tb) return false; tb.res='me'; X.tbl=tb; X.my.st='table'; X.my.wt=0; X.my.hey=true; return true; }
const noTable=()=>{ const t=X.tbl; if(t){ if(t.res==='me') t.res=null; if(!X.mw.seat||X.mw.seat.tb!==t) t.seats.forEach(unlay); } X.tbl=null; if(/^(table|lead|at)$/.test(X.my.st)) X.my.st=''; };
function sitDown(){ const s=nearSeat(); if(!s||X.mw.seat) return false; if(X.tbl!==s.tb) noTable(); s.tb.res='me'; X.tbl=s.tb; X.mw.out=beside(s); if(X.my.st!=='made'&&X.my.st!=='ready') X.my.st=''; s.tb.seats.forEach(unlay); lay(s); return B.sitDown(s); }
function getUp(){ const w=X.mw; if(!w.seat||w.up||w.k<1||X.my.st==='menu') return false; w.up=true; X.my.call=false; if(w.go.length) B.bagOff(w); return true; }
/* you have stood up: what was still to be brought to the table is off, an order to go goes to the stand */
function stoodUp(){ X.mw=mineNew(); X.mineL=X.mineL.filter(l=>!l.it.here); X.my.st=X.mineL.length?'made':''; const t=X.tbl; if(t){ t.res=null; t.seats.forEach(unlay); } X.tbl=null; }
const call=()=>{ X.my.call=true; for(const p of X.srvs) if(p.job&&p.job.me&&p.job.kind==='ask') p.t=Math.min(p.t,1); return true; };
function order(cart){ const L=cart.slice(), w=X.mw, p=w.seat&&X.srvs.find(q=>q.job&&q.job.me)||X.host, out=go=>{ K.closeMenu(); for(const i of L) if(w.seat&&(B.glassy(i)||!go)) here(i); else i.here=false; w.on=w.on.filter(i=>i.left>.03); B.lay(w); const Q=L.map(it=>({w,it})); X.mineL.push(...Q); X.my.its=L; X.my.st='made'; X.my.call=false; if(w.seat) w.seat.tb.seats.forEach(unlay); if(p.job&&(p.job.me||p.job.kind==='stand')) end(p); send(Q); say(p,cap(L.length===1?C.label(L[0]):C.say(L))+(go?' to go':'')+', '+pick(['coming right up!','great choice!','you got it!']),'me'); };
  if(!w.seat) return out(true); const a=B.hereOK(L), b=B.goes(L).length===L.length&&B.goOK(L); if(a&&b&&L.some(food)) K.show('For here, or to go?',[{t:'For here',e:'🍽️',f:()=>out(false)},{t:'To go',e:'🛍️',f:()=>out(true)}],()=>K.menu(true)); else out(!a); }
function cancel(){ if(X.my.st!=='menu') return; X.my.st=''; X.my.call=false; const p=X.ppl.find(q=>q.job&&(q.job.me&&q.job.kind==='ask'||q.job.kind==='stand')); if(p){ say(p,'No problem, take your time.','me'); end(p); } }
/* what is left on your plate, in a box */
const boxable=()=>{ const F=X.mw.on.filter(i=>food(i)&&i.left>.03); return F.length&&!C.roomFor(CARRY.list.concat(X.mw.go),F)?F:null; };
function boxUp(){ const F=boxable(), w=X.mw; if(!F||w.item) return false; w.on=w.on.filter(i=>!F.includes(i)); for(const i of F){ i.here=false; w.go.push(i); } B.lay(w); bagMesh(); snd('paper',X.me.u,X.me.v); toast('Boxed up. You take it along when you get up.',2400); return true; }
function pickUp(){ if(X.my.st!=='ready') return false; B.bagOff(X.mw); X.my.st=''; return true; }
function mine(dt,me,rec){ const my=X.my; if(X.mw.seat){ B.seated(dt,me,rec); if(!X.mw.seat) stoodUp(); } const w=X.mw; CARRY.table(!!w.seat); if(my.st==='menu'){ K.keysTick(); return {hud:'',buttons:[]}; }
  if(w.seat){ if(w.k<1) return {hud:'',buttons:[]}; const b=[], d=up(w,false), f=up(w,true), made=my.st==='made'; if(!made) b.push({t:w.on.length||w.go.length?'Order more':'Order',i:'📋',s:w.on.length||w.go.length?'More':'Order',go:!d&&!f,f:call}); if(d) b.push({t:'Sip '+low(d),i:d.m.i,s:'Sip',it:d,go:true,f:()=>B.sip(d)}); if(f){ b.push({t:'Eat '+low(f),i:f.m.i,s:'Eat',it:f,go:!d,f:()=>B.sip(f)}); if(!w.item&&boxable()) b.push({t:'Box it up',i:'🥡',s:'Box up',f:boxUp}); } b.push({t:'Get up',i:'🚶',f:getUp});
    return {hud:made?(w.on.length?'The rest of your order is on its way.':'Your order is being made.'):my.call?'Your server is on the way.':w.go.length?'Your order to go is on the table. You take it along when you get up.':'',buttons:b,eat:B.sip}; }
  const s=nearSeat(), b=[], st=atStand();
  if(X.tbl){ my.wt=(my.wt||0)+dt; const far=hyp(X.me.u-X.tbl.u,X.me.v-X.tbl.v); if(my.st==='table'&&!st&&my.wt>6||my.wt>75||my.st==='at'&&far>7) noTable(); }
  if(my.st==='ready') return hyp(X.me.u-G.host[0],X.me.v-G.host[1])<1.9?{hud:'Your order is ready.',buttons:[{t:'Pick up',go:true,f:pickUp}]}:{hud:'Your order to go is ready at the host stand.'};
  if(s&&(my.st==='at'||my.st==='lead'||!st)) b.push({t:'Sit down',go:true,f:sitDown});
  if(my.st==='made') return {hud:'Your order to go is being made. Wait by the host stand.',buttons:b};
  if(my.st==='table') return {hud:'The host will be right with you.',buttons:b}; if(my.st==='lead') return {hud:'Follow the host to your table.',buttons:b}; if(my.st==='at') return {hud:s?'':'Your table is ready. Step up to a chair to sit down.',buttons:b};
  if(my.call&&!st) my.call=false; if(st){ const t=G.tables.some(isFree); if(my.call) return {hud:'The host will be right with you.',buttons:[]}; if(t) b.push({t:'Get a table',go:!b.length,f:wantTable}); b.push({t:'Order to go',go:!t&&!b.length,f:call}); return {hud:t?'':'Every table is taken right now. You can still order to go.',buttons:b}; }
  return b.length?{hud:'',buttons:b}:null; }
/* Enter: the next thing you'd do */
function act(){ const w=X.mw, my=X.my; if(w.seat) return w.k<1?true:up(w,false)||up(w,true)?B.sip()||true:my.st==='made'?true:call(); if(!X.me) return false; if(my.st==='ready') return hyp(X.me.u-G.host[0],X.me.v-G.host[1])<1.9&&pickUp(); if(nearSeat()&&(!atStand()||my.st==='at')) return sitDown(); if(my.st) return false; if(atStand()) return G.tables.some(isFree)?wantTable():call(); return false; }

/* ---------- each frame ---------- */
function tick(dt){ for(let i=X.par.length-1;i>=0;i--){ const pt=X.par[i]; if(pt.on&&pt.Q.every(q=>q.gone||q.st==='leave')){ if(pt.tb.res===pt) pt.tb.res=null; X.par.splice(i,1); pt.tb.seats.forEach(unlay); } }
  if(!X.cook||!X.cook.rig) for(const t of X.tk) if(!t.done&&(t.T+=dt)>4.5&&plated(t.L[t.i],t)) t.T=1.5;                          /* no cook to be seen: it comes out all the same */
  return B.tick(dt); }
function who(p,dt){ if(p.staff==='cook') cook(p,dt); else if(p.staff) staff(p,dt); else guest(p,dt); }
function close(){ if(!X) return; for(const m of X.mn.values()) kill(m); for(const u of X.up) kill(u.m); for(const tb of G.tables){ (tb.dirty||[]).forEach(l=>kill(l.m)); tb.res=tb.dirty=tb.by=null; } B.close(); X=G=null; }
K.flows.table={open,arrive,who,tick,mine,act,fit:(c,m)=>B.fit(c,m),order,cancel,close,locked:()=>!!(X&&X.mw.seat)};
window.DINELIFE={state:()=>X};
})();
