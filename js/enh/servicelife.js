/* Places where somebody does something for you (owner 2026-12-23, docs/open-businesses-plan.md phase 6): hair salons and barbers, nails, massage, tattoos,
   banks, agents, doctors, dentists, vets, post offices, laundromats, dry cleaners, repair shops and offices. Somebody at the front desk asks what you
   came for, tells you to wait, and calls you; you sit down (or stand at the window) and are looked after, and may get something to take along
   (js/enh/carry.js). A haircut, a color or a beard trim really changes your player, and the mirror in front of you shows it. At the repair shop your own
   car goes on the lift. Other customers do the same. No money, nothing you can do wrong; walk out whenever you like.
   What a place offers and says: SERVE in js/enh/shopcore.js. Where everything stands: `serve` in js/enh/interiors.js. Walking, hands and talking are
   js/enh/shops.js's (SHOPS.kit), sitting down is js/enh/barlife.js's. It runs a profile with flow 'service'.
   A post is one place where people are looked after: {k: hair | nails | rub | ink | exam | teeth | desk (you sit), window (you stand), lift (your car),
   wash | dry (machines you use yourself), seat, spot, at (whoever works there), to, by: who is there now ('me' or a customer), man: who works there}
   window.SERVICELIFE = {state} */
(()=>{
'use strict';
const C=window.SHOPCORE, K=window.SHOPS&&SHOPS.kit, B=window.BARLIFE&&BARLIFE.kit; if(!K||!B||!window.CARRY) return;
const {person,go,straight,hold,reach,rest,setMesh,load,say,snd,looks,lookAt,faceTo,local,eyeOf,carry,phone,customer,pick,rnd,clamp,ease,mix,hyp}=K, {kill}=B, show=(m,at,a)=>{ m.position.set(at[0],at[2],-at[1]); m.rotation.order='YXZ'; m.rotation.y=a||0; m.renderOrder=1; return B.show(m); };   /* at = across, in from the door, up */
let X=null, G=null;
const N=()=>[2,3,5][gfx('ppl')], CREW=()=>[2,3,5][gfx('ppl')], SELF=/^(wash|dry)$/, OWN=/^(run|bike|bench|mat|pew|read|look)$/, FREE=k=>SELF.test(k)||OWN.test(k), near=(a,r)=>X.me&&hyp(X.me.u-a[0],X.me.v-a[1])<r;
const carName=()=>{ try{ return CARS[CARKEY].name; }catch(e){ return 'car'; } };
const fill=(t,it)=>t.replace(/\{car\}/g,carName()).replace(/\{it\}/g,it||'');
const STYLE={curly:'Curls',short:'Short hair',crop:'A close crop',buzz:'A buzz cut',swept:'Swept back',afro:'An afro',long:'Long hair',tied:'A ponytail',bun:'A bun',bald:'All off'}, HAIR=['Black','Dark brown','Brown','Auburn','Light brown','Blond','Gray','White'];

/* ---------- opening up ---------- */
function open(x,R,shirt){ X=x; G=X.G; X.cash=null; X.mw={me:true,seat:null,on:[],go:[],item:null}; X.mach=[]; B.use(X);
  const r=C.reach(X.grid,[0,.75]); for(const p of G.posts){ p.by=p.man=null; p.ok=C.reaches(X.grid,r,p.seat?p.seat.out:p.spot); p.spot=p.spot||p.seat.out; } for(const s of G.wait){ s.by=null; s.ok=C.reaches(X.grid,r,s.out); }
  const hire=o=>{ const top=G.prof.mix&&o.staff!=='desk'?[0x3a5a7a,0xd8d2c4,0x6a4a5a,0x4a6a5a,0xb8c4d0][X.ppl.length%5]:shirt, lk=looks(R,top), p=person(Object.assign({lk,h:lk.h,st:'idle'},o)); if(p.seat){ p.u=p.seat.u; p.v=p.seat.v; p.sit=1; p.th=Math.atan2(p.seat.d[0],p.seat.d[1]); } else p.th=Math.atan2(p.to[0]-p.u,p.to[1]-p.v); X.ppl.push(p); return p; };
  const d=G.desk; let left=CREW(); if(d){ X.cash=hire({staff:'desk',u:d.at[0],v:d.at[1],to:d.to}); left--; }
  /* the nearest places are open; every other one stays empty */
  const from=G.queue?G.queue[0]:[0,2]; G.wait.sort((a,b)=>hyp(a.u-from[0],a.v-from[1])-hyp(b.u-from[0],b.v-from[1])); const P=G.posts.filter(p=>p.ok&&!FREE(p.k)).sort((a,b)=>(b===free1())-(a===free1())||hyp(a.spot[0]-from[0],a.spot[1]-from[1])-hyp(b.spot[0]-from[0],b.spot[1]-from[1])); X.open=P.slice(0,Math.max(1,left));
  for(const p of X.open){ p.man=hire({staff:'work',post:p,u:p.at[0],v:p.at[1],to:p.to,seat:p.staff||null}); left--; } if(!X.cash&&X.open.length) X.cash=X.open[0].man; X.bar=X.cash;
  for(const t of G.type.slice().sort((a,b)=>hyp(a.seat.u,a.seat.v)-hyp(b.seat.u,b.seat.v))){ if(left<=0) break; hire({staff:'type',seat:t.seat,to:t.to}); left--; }
  /* somebody is being helped already, somebody else waits */
  const n=N()-1; for(let i=0;i<n;i++){ const p=client(), q=i===0&&X.open.length>1?X.open.find(z=>!z.by&&z.k!=='lift'):null, m=G.posts.filter(z=>FREE(z.k)&&z.ok&&!z.by); if(q){ q.by=p; p.post=q; X.ppl.push(p); sitAt(p,q); p.st='served'; p.t=rnd(1,4); p.T=rnd(14,26); }
    else if(m.length){ const z=pick(m); z.by=p; p.post=z; const w=z.on||z.spot; p.u=w[0]; p.v=w[1]; if(z.seat) sitAt(p,z); p.wy=p.y=z.on?z.y:0; faceTo(p,z.to[0],z.to[1]); p.th=p.tth; p.st='served'; p.t=0; p.T=OWN.test(z.k)?rnd(20,70):rnd(8,20); X.ppl.push(p); }
    else { const s=seatFor(); if(!s) break; X.ppl.push(p); s.by=p; p.seat=s; p.u=s.u; p.v=s.v; p.th=Math.atan2(s.d[0],s.d[1]); p.sit=1; p.st='wait'; p.t=0; } } }
const client=()=>{ const lk=looks(Math.random); return person({lk,h:lk.h,st:'enter',job:pick(G.prof.does)}); };
const seatFor=()=>{ const L=G.wait.filter(s=>!s.by&&s.ok&&!(X.me&&hyp(X.me.u-s.u,X.me.v-s.v)<.9)); return L.length?pick(L.slice(0,6)):null; };
function sitAt(p,q){ if(q.seat){ const s=q.seat; s.by=p; p.seat=s; p.u=s.u; p.v=s.v; p.sit=1; p.th=Math.atan2(s.d[0],s.d[1]); } else { p.u=q.spot[0]; p.v=q.spot[1]; p.th=Math.atan2(q.to[0]-p.u,q.to[1]-p.v); } }
function arrive(){ const p=client(), s=Math.random()<.5?-1:1; p.u=s*4.5; p.v=-2.6; X.ppl.push(p); p.th=Math.atan2(-s,.2); straight(p,[[s*.9,-1.7],[0,-.75],[0,.75]],()=>{ const m=G.posts.filter(z=>FREE(z.k)&&z.ok&&!z.by&&!(X.me&&hyp(X.me.u-z.spot[0],X.me.v-z.spot[1])<1)); if(m.length&&Math.random()<.7) return toPost(p,pick(m)); if(G.queue){ p.st='line'; X.line.join(p.id); } else rests(p); }); }

/* ---------- the other customers ---------- */
/* takes a seat to wait, or stands about */
function rests(p){ p.st='walk'; const s=seatFor(); if(s){ s.by=p; go(p,s.out,()=>down(p,s,'wait')); } else go(p,[clamp((p.id%3-1)*1.2,-1.4,1.4),2.6],()=>{ p.st='wait'; p.t=0; }); }
function down(p,s,then){ p.seat=s; p.st='down'; p.t=0; p.from=[p.u,p.v]; p.then2=then; }
function rise(p,then){ if(!p.seat) return then(); p.st='up'; p.t=0; p.then2=then; }
function toPost(p,q){ q.by=p; p.post=q; rise(p,()=>{ p.st='walk'; const at=()=>{ p.st='served'; p.t=0; p.T=SELF.test(q.k)?rnd(9,18):OWN.test(q.k)?rnd(30,80):rnd(14,28); faceTo(p,q.to[0],q.to[1]); }; if(q.seat) go(p,q.seat.out,()=>{ q.seat.by=p; down(p,q.seat,'served'); p.T=OWN.test(q.k)?rnd(30,80):rnd(14,28); }); else go(p,q.spot,q.on?()=>{ p.wy=q.y; straight(p,[q.on],at); }:at); }); }
function leave(p){ const from=p.post; if(from&&OWN.test(from.k)){ tool(p,null); p.wy=0; p.tlean=0; p.pedal=null; } if(p.post){ if(p.post.by===p) p.post.by=null; p.post=null; } phone(p,false); rest(p,'L'); rest(p,'R'); rise(p,()=>{ p.st='leave'; const s=Math.random()<.5?-1:1, off=()=>go(p,[0,.7],()=>straight(p,[[0,-.9],[s*1.2,-1.9],[s*6,-2.7]],()=>{ p.gone=true; })); if(from&&from.on) straight(p,[from.spot],off); else off(); }); }
/* never the chair you still sit in */
const freePost=()=>X.open.find(q=>!q.by&&!(q.seat&&X.mw.seat===q.seat)&&q.k!=='lift'&&q.man&&q.man.rig&&!(X.me&&X.my.st===''&&hyp(X.me.u-q.spot[0],X.me.v-q.spot[1])<.8));
/* what people do for themselves: running, riding, lifting, stretching, praying, reading, looking at something */
function doing(p,q,dt){ const t=p.t, i=p.idle, arms=(l,r)=>{ if(l) reach(p,'L',l,.4,[0,-.2,-1],[.7,-.6,0]); else rest(p,'L'); if(r) reach(p,'R',r,.4,[0,-.2,-1],[-.7,-.6,0]); else rest(p,'R'); };
  if(p.seat) p.tth=Math.atan2(p.seat.d[0],p.seat.d[1]); else faceTo(p,q.to[0],q.to[1]);
  if(q.k==='run'){ p.spd=1.5+.8*((i*7)%1); p.tl=[.1*Math.sin(t*.3),-.06]; }
  else if(q.k==='bike'){ p.pedal=(p.pedal||0)+dt*6.4; p.tlean=.2; arms([-.17,1.1,-.35],[.17,1.1,-.35]); p.tl=[.15*Math.sin(t*.25+i),-.05]; }
  else if(q.k==='bench'){ const on=(t+i)%16<11; tool(p,'bell'); const k=on?.5-.5*Math.cos(t*2.6):0; hold(p,'R',[.23,.66+.36*k,-.24-.16*Math.sin(k*Math.PI)],[1,0,0]); rest(p,'L'); p.tlean=.06; p.tl=on?[0,-.1]:[.4*Math.sin(t*.4),0]; }
  else if(q.k==='mat'){ const c=(t+i)%18, h=p.h, k=.5-.5*Math.cos(Math.min(1,(c%6)/1.6)*Math.PI); if(c<6){ arms([-.12,.8*h+.45*k,-.12],[.12,.8*h+.45*k,-.12]); p.tlean=-.05*k; p.tl=[0,.25*k]; } else if(c<12){ arms([-.17-.42*k,.8*h,-.06],[.17+.42*k,.8*h,-.06]); p.tlean=0; } else { p.tlean=.55*k; arms([-.13,.52*h-.12*k,-.34],[.13,.52*h-.12*k,-.34]); p.tl=[0,-.2*k]; } }
  else if(q.k==='pew'){ if(Math.sin(t*.16+i)>.1){ arms([-.035,.68,-.3],[.035,.68,-.3]); p.tl=[0,-.5]; } else { arms(); p.tl=[.12*Math.sin(t*.2+i),.04]; } }
  else if(q.k==='read'){ tool(p,'book'); hold(p,'R',[.13,.97,-.37],[0,.78,-.62]); reach(p,'L',(t+i)%9<.8?[.06,1.02,-.36]:[-.13,.95,-.37],.4,[.2,.5,-1],[.8,.2,.3]); p.tl=[.07*Math.sin(t*.9),-.48]; }
  else { arms(); lookAt(p,q.to[0]+.3*Math.sin(t*.4+i),q.to[1],(q.y||1.3)+.1*Math.sin(t*.27)); if((t+i)%14>10.5&&q.y>1.25) reach(p,'R',[.2,1.25,-.42],.3,[0,.2,-1],[-.6,-.3,0]); }
  if(t>p.T) leave(p); }
function who(p,dt){ if(p.staff) return p.staff==='type'?typist(p,dt):p.staff==='desk'?greeter(p,dt):worker(p,dt); if(p.st==='enter'||p.st==='leave'){ if(p.y) p.y=Math.max(0,p.y-dt*.5); return customer(p,dt); } p.t+=dt; p.tl=null; if(p.kit||p.item) carry(p); const q=p.post; if(p.wy!=null&&p.y!==p.wy) p.y=clamp(p.wy,(p.y||0)-dt*.5,(p.y||0)+dt*.5);
  if(p.st==='down'){ const s=p.seat, k=ease(p.t/.8); p.u=mix(p.from[0],s.u,k); p.v=mix(p.from[1],s.v,k); p.tth=Math.atan2(s.d[0],s.d[1]); p.sit=ease(p.t/1.2); if(p.t>1.25){ p.sit=1; p.st=p.then2; p.t=0; } }
  else if(p.st==='up'){ const s=p.seat, k=ease((p.t-.4)/.75); p.sit=1-ease(p.t/1.1); p.u=mix(s.u,s.out[0],k); p.v=mix(s.v,s.out[1],k); if(p.t>1.2){ p.sit=0; if(s.by===p) s.by=null; p.seat=null; p.then2(); } }
  else if(p.st==='line'){ const i=X.line.pos(p.id), g=G.queue[clamp(i,0,3)], d=hyp(g[0]-p.u,g[1]-p.v); if(d>.16&&(!p.path||hyp(p.path[p.path.length-1][0]-g[0],p.path[p.path.length-1][1]-g[1])>.1)) go(p,g); if(p.path) return; const D=G.desk; if(i>0) faceTo(p,...G.queue[clamp(i-1,0,2)]); else faceTo(p,D?D.to[0]:g[0],D?D.to[1]:g[1]+1);
    if(i!==0||d>.4) { phone(p,i>0&&Math.sin(p.t*.3+p.idle)>.2); return; } phone(p,false);
    if(!D){ const z=freePost(); if(z){ X.line.leave(p.id); toPost(p,z); if(z.man.rig&&Math.random()<.6) say(z.man,pick(['Next, please!','I can help you here!'])); } }
    else if(X.my.st!=='menu'&&!near(D.reg,1)&&X.cash.rig){ p.st='ask'; p.t=0; p.sd=0; } else if(near(D.reg,1)) lookAt(p,X.me.u,X.me.v,X.me.eye); }
  else if(p.st==='ask'){ lookAt(p,X.cash.u,X.cash.v,eyeOf(X.cash)); if(p.sd===0&&p.t>.6){ p.sd=1; say(p,pick(['Hi, I have an appointment.','Hello! '+p.job.n+', please.','Hi, do you have time for me?'])); } if(p.sd===1&&p.t>3.2){ p.sd=2; say(X.cash,pick(['Have a seat, it won\'t be long.','Great, you can wait over there.','Of course. Take a seat, please.'])); } if(p.t>5.2){ X.line.leave(p.id); rests(p); } }
  else if(p.st==='wait'){ p.wt=(p.wt||0)+dt; if(p.seat){ p.tth=Math.atan2(p.seat.d[0],p.seat.d[1]); if(Math.sin(p.t*.12+p.idle)>-.2) phone(p,true); else { phone(p,false); p.tl=[.5*Math.sin(p.t*.23+p.idle),-.05]; } } else p.tl=[.5*Math.sin(p.t*.3+p.idle),0];
    if(X.open.every(z=>z.k==='lift')){ if(p.wt>rnd(30,60)) { say(X.cash,'All done! It\'s parked out front.'); leave(p); } return; }
    if(p.wt>2.5&&!/wait|go/.test(X.my.st)){ const z=freePost(); if(z){ phone(p,false); say(z.man,pick(G.prof.next)); toPost(p,z); } } else if(p.wt>90) leave(p); }
  else if(p.st==='served'){ if(!q) return leave(p); if(OWN.test(q.k)) return doing(p,q,dt); const m=q.man; if(!p.seat) faceTo(p,q.to[0],q.to[1]);
    if(SELF.test(q.k)){ const a=local(p,q.to[0],q.to[1],0), y=q.y, on=p.t<4||p.T-p.t<3; if(on){ p.tlean=y<1?.35:.05; for(const s of ['L','R']) reach(p,s,[a[0]+(s==='L'?-.13:.13)+.04*Math.sin(p.t*3+(s==='L'?1:0)),y+.12+.06*Math.sin(p.t*2),Math.max(-.5,a[2]-.02)],.6,[0,y<1?-.6:0,-1],[s==='L'?.6:-.6,-.5,0]); lookAt(p,q.to[0],q.to[1],y); if(!q.run) spin(q,true); } else { p.tlean=0; rest(p,'L'); rest(p,'R'); phone(p,true); } }
    else if(m){ if(/hair|teeth/.test(q.k)) p.tl=[.06*Math.sin(p.t*.4),q.k==='teeth'?.3:0]; else lookAt(p,m.u,m.v,eyeOf(m)); if(q.k==='nails') for(const s of ['L','R']) reach(p,s,[s==='L'?-.1:.1,.8,-.46],.15,[0,-.1,-1],[0,-1,0]); }
    if(p.t>p.T||p.t>6&&X.my.st==='wait'&&X.open.every(z=>z.by||z.k==='lift')){ if(SELF.test(q.k)){ spin(q,false); phone(p,false); p.tlean=0; } else if(m&&m.rig){ say(m,pick(['All done!','There you go. Take care!','See you next time!'])); if(Math.random()<.5) say(p,pick(['Thank you!','Thanks so much!'])); } leave(p); } } }

/* ---------- the staff ---------- */
const free1=()=>G.posts.find(p=>p.k==='lift');   /* the lift kept free for your car */
/* whoever is looked after there: where the head is */
const headOf=q=>q.by==='me'?X.me&&[X.me.u,X.me.v,X.me.eye]:q.by&&q.by.st==='served'?[q.by.u,q.by.v,eyeOf(q.by)]:null;
const served=q=>q.by==='me'?X.my.st==='serve':!!q.by&&q.by.st==='served';
const typing=(p,y,z)=>{ for(const s of ['L','R']) reach(p,s,[(s==='L'?-.11:.11)+.03*Math.sin(p.t*5+(s==='L'?2:0)),y+.012*Math.sin(p.t*9+(s==='L'?1:0)),z],.35,[0,-.35,-1],[0,-1,0]); };
const gest=(p,y)=>{ if(Math.sin(p.t*1.1+p.idle)>0) reach(p,'R',[.2+.05*Math.sin(p.t*3),y+.05*Math.sin(p.t*2.3),-.34],.3,[0,.45,-1],[-.6,.6,0]); else rest(p,'R'); };
function typist(p,dt){ p.t+=dt; const m=X.me, s=Math.sin(p.t*.21+p.idle); p.tth=Math.atan2(p.seat.d[0],p.seat.d[1]); p.tl=null; if(m&&hyp(m.u-p.u,m.v-p.v)<1.7){ rest(p,'L'); rest(p,'R'); lookAt(p,m.u,m.v,m.eye); if(!p.hey){ p.hey=true; say(p,pick(['Hello!','Hi! Are you new here?','Oh, hi there.']),'me'); } } else { if(!m||hyp(m.u-p.u,m.v-p.v)>5) p.hey=false; if(s>.75) { rest(p,'L'); phone(p,true,'R'); } else { phone(p,false); typing(p,.80,-.36); p.tl=[.1*Math.sin(p.t*.4),-.22]; } } }
function greeter(p,dt){ p.t+=dt; p.tl=null; const m=X.me, D=G.desk, c=X.ppl.find(q=>q.st==='ask'); faceTo(p,p.to[0],p.to[1]); if(m&&(X.my.st==='menu'||near(D.reg,1.6))){ faceTo(p,m.u,m.v); lookAt(p,m.u,m.v,m.eye); rest(p,'L'); if(p.bubT>0) gest(p,1.2); else rest(p,'R'); } else if(c){ lookAt(p,c.u,c.v,eyeOf(c)); rest(p,'R'); reach(p,'L',[-.2,1.07,-.4],.2,[.1,-.12,-1],[0,-1,0]); } else if(D.fold){ const k=p.t*1.4; p.tlean=.12; reach(p,'R',[.16+.1*Math.sin(k),.99+.07*Math.abs(Math.sin(k)),-.42],.4,[0,-.4,-1],[-.5,-.8,0]); reach(p,'L',[-.16-.1*Math.sin(k),.99+.07*Math.abs(Math.sin(k)),-.42],.4,[0,-.4,-1],[.5,-.8,0]); p.tl=[.1*Math.sin(p.t),-.5]; } else { typing(p,1.1,-.4); p.tl=[.5*Math.max(0,Math.sin(p.t*.3)),-.35]; }
  if(m&&near(p.to,4.2)&&!X.my.hey&&p.rig&&!c){ X.my.hey=true; say(p,pick(G.prof.hi),'me'); } }
function worker(p,dt){ p.t+=dt; p.tl=null; const q=p.post, h=served(q)?headOf(q):null, m=X.me; if(p.seat) p.tth=Math.atan2(p.seat.d[0],p.seat.d[1]); else faceTo(p,q.to[0],q.to[1]); const bare=q.k==='lift'&&q===free1()&&!X.car; tool(p,(h||q.k==='lift')&&!bare?{hair:'cut',lift:'gun',ink:'pen'}[q.k]:null); p.tlean=0;
  if(bare){ rest(p,'L'); rest(p,'R'); if(m&&hyp(m.u-p.u,m.v-p.v)<5){ faceTo(p,m.u,m.v); lookAt(p,m.u,m.v,m.eye); } else p.tl=[.6*Math.sin(p.t*.3),-.1]; return; }
  if(q.k==='exam'){ const k=clamp(dt*2.2,0,1), d=q.seat.d, on=q.by==='me'?1:0; p.u=mix(p.u,q.at[0]+(d[0]*.36+d[1]*.24)*on,k); p.v=mix(p.v,q.at[1]+(d[1]*.36-d[0]*.24)*on,k); }   /* a step back while you sit there */
  if(q.k==='lift'){ const c=(p.t+p.idle)%9, a=local(p,q.to[0],q.to[1],0), y=1.5; if(c<6){ if(c<.1&&m) snd('ratch',p.u,p.v); hold(p,'R',[a[0]+.04,y+.03*Math.sin(p.t*2),Math.max(-.46,a[2]+.1)],[0,.3,-1]); reach(p,'L',[a[0]-.18,y+.05,Math.max(-.46,a[2]+.08)],.5,[0,.1,-1],[.8,0,0]); lookAt(p,q.to[0],q.to[1],y); } else { hold(p,'R',[.2,.95,-.2],[0,0,-1]); rest(p,'L'); if(m&&hyp(m.u-p.u,m.v-p.v)<4) lookAt(p,m.u,m.v,m.eye); } return; }
  if(h){ const a=local(p,h[0],h[1],h[2]), y=h[2], f=Math.max(-.5,a[2]); lookAt(p,h[0],h[1],y); const talk=p.bubT>0;
    if(q.k==='hair'){ const s=p.t*1.7, sx=.09+.03*Math.sin(p.t*.6); const b=q.by==='me'?.15:0; /* behind your own eyes */ hold(p,'R',[a[0]+sx+b*.3,y+.04+b*.4+.05*Math.sin(p.t*.9),f+.04+b+.03*Math.sin(s)],b?[-.7,.7,-.1]:[-.5,.5,-.7]); reach(p,'L',[a[0]-.1-b*.3-.02*Math.sin(p.t*.7),y+.03+.04*Math.sin(p.t*.8+1),f+.05+b],.45,[.3,.1,-1],[.8,-.3,0]); p.tlean=.05; p.sn=(p.sn||0)-dt; if(p.sn<0){ p.sn=rnd(.5,1.1); snd(q.buzz?'buzz':'snip',p.u,p.v); } }
    else if(/ink|nails/.test(q.k)){ const z=Math.max(-.48,a[2]+.12), w=q.k==='nails'?.8:y-.42; if(q.k==='ink') hold(p,'R',[a[0]+.05+.02*Math.sin(p.t*5),w+.09,z+.05],[0,.9,.45]); else reach(p,'R',[.06+.03*Math.sin(p.t*3),w+.04,-.44],.6,[0,-.4,-1],[-.4,-.8,0]); reach(p,'L',[q.k==='nails'?-.08:a[0]-.12,w,q.k==='nails'?-.44:z],.3,[0,-.2,-1],[0,-1,0]); p.tlean=.12; p.tl=[0,-.42]; if(talk) lookAt(p,h[0],h[1],y); if(q.k==='ink'&&Math.sin(p.t*1.5)>.98) snd('buzz',p.u,p.v); }
    else if(q.k==='rub'){ const s=p.t*2.4; for(const g of ['L','R']) reach(p,g,[a[0]+(g==='L'?-.13:.13),y-.2+.03*Math.sin(s+(g==='L'?0:1.6)),f+.06],.5,[0,-.2,-1],[g==='L'?.5:-.5,-.6,0]); }
    else if(/exam|teeth/.test(q.k)&&q.by==='me'){ const t=q.k==='teeth', b=Math.sin(p.t*.9)>0; /* seen through your own eyes: never right in front of them */
      if(talk) gest(p,1.15); else if(b) reach(p,'R',[.12+.02*Math.sin(p.t*1.7),y-(t?.2:.3)+.02*Math.sin(p.t),-.34],.55,[-.1,.2,-1],[-.7,-.3,0]); else rest(p,'R'); reach(p,'L',[-.16,1.0,-.26],.3,[.3,-.1,-1],[.5,-.7,0]); p.tlean=t?.08:.05; }
    else if(/exam|teeth/.test(q.k)){ const t=q.k==='teeth'; if(talk&&!t) gest(p,1.25); else reach(p,'R',[a[0]+.03*Math.sin(p.t),t?y-.09:y-.34+.05*Math.sin(p.t*.7),f+(t?.1:.16)],.65,[0,-.1,-1],[-.7,-.3,0]); reach(p,'L',[a[0]-.16,t?y-.05:y-.24,f+.1],.35,[.1,-.05,-1],[.7,-.3,0]); p.tlean=t?.14:.04; }
    else if(p.seat){ if(talk) gest(p,1.0); else typing(p,.80,-.40); if(!talk&&Math.sin(p.t*.8)>.2) p.tl=[-.35,-.25]; }
    else if(q.k==='talk'){ if(talk) gest(p,1.2); else { rest(p,'R'); reach(p,'L',[-.06,1.0,-.24],.4,[.8,0,-.5],[0,-.3,1]); } }
    else { if(talk) gest(p,1.25); else typing(p,1.14,-.42); if(!talk&&Math.sin(p.t*.8)>.4) p.tl=[p.tl[0]*.3+.3,-.35]; } return; }
  /* nobody there: looks up at you, else busies themself */
  const by=m&&hyp(m.u-p.u,m.v-p.v)<3.4||X.my.st==='go'&&X.my.post===q; if(by&&m){ if(!p.seat) faceTo(p,m.u,m.v); lookAt(p,m.u,m.v,m.eye); rest(p,'L'); rest(p,'R'); if(!G.desk&&!X.my.hey&&p.rig){ X.my.hey=true; say(p,pick(G.prof.hi),'me'); } return; }
  if(q.k==='talk'){ rest(p,'L'); rest(p,'R'); p.tl=[.7*Math.sin(p.t*.22+p.idle),0]; return; }
  if(p.seat||q.k==='window') typing(p,p.seat?.80:1.14,-.4); else { const a=local(p,q.to[0],q.to[1],0); reach(p,'R',[a[0]+.1*Math.sin(p.t*2),q.k==='hair'?1.1:.98,Math.max(-.44,a[2]+.1)],.25,[0,-.3,-1],[0,-1,0]); rest(p,'L'); } p.tl=[.35*Math.sin(p.t*.3),-.35]; }

/* ---------- things in hand and on you ---------- */
let MAT=null; const mats=()=>MAT||(MAT={st:new THREE.MeshLambertMaterial({color:0xb8bec4,emissive:0x30343a}),dk:new THREE.MeshLambertMaterial({color:0x24262a,emissive:0x0c0d0f}),red:new THREE.MeshLambertMaterial({color:0xb0302a,emissive:0x2a0806}),page:new THREE.MeshLambertMaterial({color:0xf6f1e4,emissive:0x4a4740}),ink:new THREE.MeshLambertMaterial({color:0x8a8478,emissive:0x1a1816}),cape:new THREE.MeshLambertMaterial({color:0x2a2c32,emissive:0x101114,side:THREE.DoubleSide}),cape2:new THREE.MeshLambertMaterial({color:0x2a2c32,emissive:0x101114,side:THREE.BackSide,transparent:true,depthTest:false,depthWrite:false}),suds:new THREE.MeshLambertMaterial({color:0xffffff,emissive:0x3a4046,vertexColors:true})});
/* scissors, a tattoo pen or a small power tool: the hand closes round the origin */
function tool(p,k){ if((p.tk||null)===(k||null)||!p.rig) return; p.tk=k; if(!k){ setMesh(p,null); rest(p,'R'); return; } const g=new THREE.Group(), M=mats(), add=(geo,m,x,y,z,rz,rx)=>{ const q=new THREE.Mesh(geo,m); q.position.set(x,y,z); q.rotation.set(rx||0,0,rz||0); q.frustumCulled=false; g.add(q); return q; };
  if(k==='cut'){ for(const s of [-1,1]){ add(new THREE.BoxGeometry(.008,.1,.003),M.st,s*.006,.075,0,-s*.09); add(new THREE.BoxGeometry(.006,.06,.004),M.st,s*.009,-.005,0,s*.2); add(new THREE.TorusGeometry(.013,.0032,6,14),M.dk,s*.018,-.042,0); } g.userData={r:.012,gy:0,top:.12}; }
  else if(k==='book'){ for(const s of [-1,1]){ add(new THREE.BoxGeometry(.13,.2,.006),M.red,s*.064,0,-.006,0,0).rotation.y=-s*.16; add(new THREE.BoxGeometry(.12,.188,.012),M.page,s*.061,0,.004,0,0).rotation.y=-s*.16; for(let i=0;i<9;i++) add(new THREE.BoxGeometry(i%4===3?.06:.09,.0035,.001),M.ink,s*(i%4===3?.046:.061),.07-i*.017,.0112+(i%4===3?-.0015:0)+.0005,0,0).rotation.y=-s*.16; } g.userData={r:.012,gy:-.05,top:.1}; for(const q of g.children) q.position.x-=.11; }
  else if(k==='bell'){ add(new THREE.CylinderGeometry(.014,.014,.15,12),M.st,0,0,0); for(const s of [-1,1]){ add(new THREE.CylinderGeometry(.058,.058,.052,6),M.dk,0,s*.098,0); add(new THREE.CylinderGeometry(.045,.045,.06,6),M.dk,0,s*.1,0); } g.userData={r:.014,gy:0,top:.12}; }
  else if(k==='pen'){ add(new THREE.CylinderGeometry(.009,.007,.11,10),M.dk,0,.01,0); add(new THREE.CylinderGeometry(.0065,.0018,.04,8),M.st,0,-.06,0); add(new THREE.CylinderGeometry(.012,.012,.03,10),M.red,0,.06,0); g.userData={r:.008,gy:0,top:.07}; }
  else { add(new THREE.CylinderGeometry(.018,.02,.12,12),M.dk,0,0,0); add(new THREE.CylinderGeometry(.026,.026,.13,14),M.red,0,.075,-.02,0,Math.PI/2); add(new THREE.CylinderGeometry(.009,.009,.06,10),M.st,0,.075,-.11,0,Math.PI/2); g.userData={r:.02,gy:0,top:.1}; } setMesh(p,g); }
/* the cape round whoever has a haircut */
function cape(q){ const on=q.k==='hair'&&served(q)&&(q.by!=='me'||X.my.st==='serve'); if(on===!!q.cape) return; if(!on){ kill(q.cape); q.cape=null; X.dirty=true; return; } const s=q.seat, H=q.by==='me'?PEOPLE.eye()/.93:q.by.h, y=s.h+H*(q.by==='me'?.335:.30); const g=new THREE.LatheGeometry([[.07,.05],[.092,.01],[.19,-.035],[.265,-.1],[.31,-.24],[.34,-.42],[.36,-.6]].map(a=>new THREE.Vector2(a[0],a[1])),28), P=g.attributes.position;
  for(let i=0;i<P.count;i++){ const Y=P.getY(i), z=P.getZ(i), a=Math.atan2(P.getX(i),z), k=clamp(-Y/.3,0,1); P.setZ(i,z*(1+.5*k*(z<0?1:-.35))+.012*k*Math.sin(a*9)); P.setX(i,P.getX(i)*(1+.02*k*Math.sin(a*7))); } g.computeVertexNormals(); q.cape=show(new THREE.Mesh(g,mats().cape),[s.u-s.d[0]*.03,s.v-s.d[1]*.03,y],Math.atan2(-s.d[0],s.d[1])); }
/* clothes going round behind a machine's window */
function spin(q,on){ q.run=!!on; if(!on){ if(q.drum) q.drum.userData.go=false; return; } if(!q.drum){ const P=[], c=[], K3=[0xe8ecf0,0x5a86b8,0xc8506a,0xe8d8a8,0x3a4a6a,0xf4f4f0,0x6a9a7a,0xd8925a], sd=Math.floor(Math.abs(q.spot[0]*7+q.spot[1]*3)+q.y);
  for(let i=0;i<9;i++){ const k=new THREE.Color(K3[(i*3+sd)%8]), an=i*2.4+sd, d=i?.045+.012*(i%5):0, x=Math.cos(an)*d, y=Math.sin(an)*d, r=i?.055+.01*((i*7+sd)%4):.16, z=i*.0012; if(!i) k.setHex(0x3c444e); for(let j=0;j<12;j++) for(const t of [null,j,j+1]){ const e=t===null?0:r*(1+(i?.18*Math.sin(t%12*1.57+i):0)), w=(t||0)/12*Math.PI*2; P.push(x+Math.cos(w)*e,y+Math.sin(w)*e,z); c.push(k.r,k.g,k.b); } }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('color',new THREE.Float32BufferAttribute(c,3)); g.computeVertexNormals(); const du=q.spot[0]-q.to[0], dv=q.spot[1]-q.to[1], L=hyp(du,dv)||1, o=new THREE.Mesh(g,mats().suds); q.drum=show(o,[q.to[0]+du/L*.03,q.to[1]+dv/L*.03,q.y],Math.atan2(du,-dv)); X.mach.push(q); } q.drum.visible=true; q.drum.userData.go=true; }

/* ---------- the mirror in front of you ---------- drawn from behind the glass, only while you sit there and see through your own eyes */
const GL={rt:null,cam:null,mesh:null,q:null,t:0};
function mirrorOff(){ if(GL.mesh){ kill(GL.mesh); GL.mesh.material.dispose(); GL.mesh=null; } if(GL.rt){ GL.rt.dispose(); GL.rt=null; } GL.q=null; if(X) X.dirty=true; }
function mirror(dt){ const w=X.mw, q=w.seat&&w.k>.6&&!w.up&&G.posts.find(p=>p.seat===w.seat&&p.glass), body=WALK.person, m=X.me; if(!q||!m||!body||body.visible){ if(GL.mesh) mirrorOff(); return false; }
  const g=q.glass, n=[g.n[0],0,-g.n[1]] , R=[-n[2],0,n[0]], c=[g.c[0]+g.n[0]*.014,g.y,-(g.c[1]+g.n[1]*.014)];
  if(GL.q!==q){ mirrorOff(); GL.q=q; const k=[320,512,768][QL]||512; GL.rt=new THREE.WebGLRenderTarget(k,Math.round(k*g.h/g.w),{minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter}); if(!GL.cam) GL.cam=new THREE.Camera(); const P=new THREE.PlaneGeometry(g.w,g.h), U=P.attributes.uv; for(let i=0;i<U.count;i++) U.setX(i,1-U.getX(i)); GL.mesh=show(new THREE.Mesh(P,new THREE.MeshBasicMaterial({map:GL.rt.texture,color:0xf0f4f6})),[c[0],-c[2],c[1]],Math.atan2(n[0],n[2])); GL.mesh.renderOrder=2; GL.t=0; }
  GL.t-=dt; if(GL.t>0) return false; GL.t=[.2,.12,.07][QL]||.12;
  const E=[m.u,m.eye,-m.v], d=(E[0]-c[0])*n[0]+(E[2]-c[2])*n[2]; if(d<.15) return false; const V=[E[0]-2*d*n[0],E[1],E[2]-2*d*n[2]], x=(c[0]-V[0])*R[0]+(c[2]-V[2])*R[2], y=c[1]-V[1], cam=GL.cam;
  /* the camera's own frame: right, up, and backward = away from the room */
  X.root.updateWorldMatrix(true,false); cam.matrixAutoUpdate=false; cam.matrix.set(R[0],0,-n[0],V[0],0,1,0,V[1],R[2],0,-n[2],V[2],0,0,0,1).premultiply(X.root.matrixWorld); cam.matrixWorldNeedsUpdate=true; cam.projectionMatrix.makePerspective(x-g.w/2,x+g.w/2,y+g.h/2,y-g.h/2,d+.02,60); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  const vis=body.visible, H=window.HAZE; /* you are drawn last (js/enh/walk.js), so the cape goes on after you */ const co=q.cape; if(co){ co.renderOrder=13; co.material=mats().cape2; } body.visible=true; GL.mesh.visible=false; try{ if(H) H.hold(true); renderer.setRenderTarget(GL.rt); renderer.clear(); renderer.render(scene,cam); }finally{ renderer.setRenderTarget(null); if(H) H.hold(false); body.visible=vis; GL.mesh.visible=true; if(co){ co.renderOrder=1; co.material=mats().cape; } } return true; }

/* ====================================================================================================================
   you */
const M=()=>X.my, idle=()=>{ const m=M(); if(m.post&&m.post.by==='me') m.post.by=null; m.st=''; m.svc=m.post=m.it=null; m.t=0; };
const dirOf=(u,v)=>{ const m=X.me, P=X.P, a=Math.sin(m.hdg), c=Math.cos(m.hdg), p=P.xy(m.u,m.v), q=P.xy(u,v), dx=q[0]-p[0], dy=q[1]-p[1], r=dx*c-dy*a, f=dx*a+dy*c; return Math.abs(r)>Math.abs(f)?r>0?'to your right':'to your left':f>0?'ahead of you':'behind you'; };
const room=svc=>{ if(!svc.gives) return ''; return C.room(CARRY.list,C.make(X.shop,svc.gives)); };
/* what would you like? then which one */
function ask(from,then){ const m=M(); m.st='menu'; m.hey=true; if(from&&from.bubT<=0) say(from,pick(['What can I do for you?','How can I help?','What will it be today?']),'me'); const main=()=>K.choose('What can we do for you?',G.prof.does.map(s=>({t:s.n,e:s.i,f:()=>s.ask?which(s,then,main):got(s,null,then)}))); main(); return true; }
function which(s,then,back){ const L=window.PLAYER&&PLAYER.LIST, now=PEOPLE.look(), o=s.ask==='color'?PLAYER.COLORS.hair.map((c,i)=>({v:c,t:HAIR[i],dot:c})):(s.ask==='beard'?L.beard:L.hairStyle).map(([v,t])=>({v,t:s.ask==='beard'&&v==='none'?'Clean shave':t,e:s.i}));
  K.choose(s.ask==='color'?'Which color?':s.ask==='beard'?'Which beard?':'Which haircut?',o.filter(q=>q.v!==now[s.look]).map(q=>Object.assign(q,{f:()=>got(s,q,then)})),back); }
function got(s,it,then){ K.closeMenu(); const m=M(); m.svc=s; m.it=it; m.st=''; then(); }
/* told to wait: whoever is free next takes you */
function wait(){ const m=M(); if(X.open.some(q=>q.k==='lift')){ lift(); return; } m.st='wait'; m.t=0; say(X.cash,pick(['Have a seat, somebody will be right with you.','Great! They\'ll call you in a moment.']),'me'); }
function begin(){ const m=M(); m.st='serve'; m.t=0; m.sd=0; m.done=false; if(m.post.k==='hair') m.post.buzz=!!(m.it&&/buzz|bald|crop/.test(m.it.v)); }
/* your own car, up on the free lift */
function lift(){ const m=M(), q=X.open.find(z=>z.k==='lift'); m.post=q; q.by='me'; say(X.cash,fill('We\'ll take care of your {car} right away. Have a seat.'),'me'); carUp(q); begin(); }
function carUp(q){ const V=window.YD&&YD.VEH; if(!V||!V.show||X.car||q!==free1()) return; try{ const k=V.REAL[CARKEY]?CARKEY:null; if(!k) return; const g=V.show(k,CARS[CARKEY].paint||V.REAL[k].colors[0],o=>{ if(o.isMesh){ o.frustumCulled=false; o.renderOrder=1; } }); if(!g) return; g.position.set(q.lift[0],1.25,-q.lift[1]); X.root.add(g); X.car=g; X.dirty=true; snd('ratch',q.lift[0],q.lift[1]); }catch(e){ console.warn('lift',e); } }
function carDown(){ if(X.car&&X.car.parent) X.car.parent.remove(X.car); X.car=null; X.dirty=true; }
/* the choice goes on your player; a hat comes off so you can see it */
function put(){ const m=M(), s=m.svc; if(!s.look||!m.it) return; const o={[s.look]:m.it.v}; if(s.look!=='beard'){ m.hat=PEOPLE.look().hat!=='none'&&PEOPLE.look().hat!=='band'; if(m.hat) o.hat='none'; if(s.look==='hair'&&PEOPLE.look().hairStyle==='bald') o.hairStyle='buzz'; } PEOPLE.set(o); dirty=true; }
function serve(dt){ const m=M(), s=m.svc, q=m.post, man=q.k==='lift'?X.cash:q.man; m.t+=dt; const n=s.say.length, k=m.t/s.T; while(m.sd<n&&k>(m.sd+.12)/(n+.35)){ m.line=fill(s.say[m.sd],m.it?s.ask==='style'?STYLE[m.it.v]||m.it.t:m.it.t:''); say(man,m.line,q.k==='lift'?null:'me'); m.sd++; }
  if(!m.put&&k>.72){ m.put=true; put(); } if(k<1) return; m.put=false; m.line=fill(s.end); say(man,m.line,'me'); if(X.mw.seat) m.last=3.4; if(s.wash&&window.WASHFX) try{ WASHFX.setDirt(0,0); }catch(e){} if(q.k==='lift') carDown();
  if(s.gives){ if(!room(s)){ const it=C.make(X.shop,s.gives); if(G.pal) it.pal=G.pal; CARRY.add([it]); snd('paper',X.me.u,X.me.v); } else toast('Your hands are full, so you left the '+C.PROFILES[X.shop].menu.find(i=>i.id===s.gives).n.toLowerCase()+' here.',3000); }
  if(m.hat){ m.hat=false; toast('Your hat is off so you can see your hair. Put it back on in ⚙️ Player.',3600); } idle(); m.no=2.5; if(s.run&&window.GOLFROUND) setTimeout(()=>GOLFROUND.here(s.run),1600); }
/* what you do for yourself there (the same places the others use): on a treadmill or a mat you stand, else you sit */
const DO={run:'Get on the treadmill',bike:'Ride the bike',bench:'Lift weights',mat:'Stretch',pew:'Sit down',read:'Sit down and read',look:'Take a closer look'};
const mySeat=q=>q.seat||(q.mine=q.mine||{u:q.on[0],v:q.on[1],d:[0,1],h:.46,t:[q.on[0],q.on[1]+.6,.6],out:q.spot,stand:true,y:q.y,by:null});
const myPost=w=>w.seat?G.posts.find(q=>OWN.test(q.k)&&(q.seat||q.mine)===w.seat):null;
function busy(dt,w){ const q=myPost(w), W=WALK.state, m=M(); if(!q) return; const k=ease(w.k), go=w.k===1&&!w.up; if(!w.up) q.by='me'; if(go) m.own=(m.own||0)+dt; const t=m.own||0;
  if(w.seat.stand){ const run=q.k==='run'&&go; W.sit=null; W.posed=true; W.sitY=w.seat.y*k+(run?.022*Math.abs(Math.sin(t*8.2)):0); if(run) W.step=1; if(run) dirty=true; }
  else if(q.k==='bike'&&W.sit&&go){ W.sit.pedal=t*6.4; W.sit.lean=.2; W.sitY+=.008*Math.sin(t*12.8); dirty=true; } }
const BOOK=['It was raining the night the old truck came back to town.','Nobody had driven that road in twenty years.','She turned the key, and to her surprise it started.','The map showed a bridge. There was no bridge.','By morning they were three states away.','And the dog, of course, had known all along.'];
const myHud=(q,t)=>q.k==='run'?'Treadmill: '+(t*2.7/1609).toFixed(2)+' miles, '+Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0'):q.k==='bike'?'Bike: '+(t*6.5/1609).toFixed(2)+' miles':q.k==='bench'?'Lifting: '+Math.floor(t/2.4)+' times':q.k==='mat'?(t%12<6?'Reach up high.':'Now down to your toes.'):q.k==='read'?'“'+BOOK[Math.floor(t/7)%BOOK.length]+'”':'';
function ownNear(){ let b=null, bd=.85; for(const q of G.posts) if(OWN.test(q.k)&&q.ok&&!q.by&&X.me&&(q.k!=='look'||q.txt)){ const a=q.seat?q.seat.out:q.spot, c=q.seat?[q.seat.u,q.seat.v]:q.on||a, d=Math.min(hyp(X.me.u-a[0],X.me.v-a[1]),hyp(X.me.u-c[0],X.me.v-c[1])+.1); if(d<bd){ bd=d; b=q; } } return b; }
function ownGo(q){ const m=M(); if(q.k==='look'){ m.see={q,t:7}; return; } m.own=0; const s=mySeat(q); q.by='me'; if(!sit(s)) q.by=null; }
/* the machines: your wash in a washer, then in a dryer */
const RUN=16;
function machine(){ const m=M(), w=m.wash, me=X.me; if(w){ if(!w.done) return near(w.q.spot,1.6)?{hud:(w.q.k==='wash'?'Washing: ':'Drying: ')+Math.ceil(RUN-w.t)+' seconds left.',buttons:[]}:null; if(near(w.q.spot,1.3)) return {hud:'',buttons:[{t:w.q.k==='wash'?'Take the wet clothes out':'Take your clothes out',go:true,f:()=>unload(w)}]}; return null; }
  let b=null, bd=1.05; for(const q of G.posts) if(SELF.test(q.k)&&!q.by&&!q.run&&(q.k==='dry')===!!m.wet){ const d=hyp(me.u-q.spot[0],me.v-q.spot[1]); if(d<bd){ bd=d; b=q; } } return b?{hud:'',buttons:[{t:m.wet?'Put them in the dryer':'Wash your clothes',go:true,f:()=>{ b.by='me'; m.wet=false; m.wash={q:b,t:0}; spin(b,true); snd('cup',b.to[0],b.to[1]); }}]}:null; }
function unload(w){ const m=M(); w.q.by=null; if(w.q.drum) w.q.drum.visible=false; m.wash=null; if(w.q.k==='wash'){ m.wet=true; toast('Now the dryer. They stand along the walls.',2600); } else { const it=C.make(X.shop,'clean'), no=C.room(CARRY.list,it); if(no) toast('You put your clean clothes on right away.',2400); else CARRY.add([it]); snd('paper',w.q.to[0],w.q.to[1]); } }
function washTick(dt){ const w=M().wash; if(!w||w.done) return; w.t+=dt; if(w.t>RUN){ w.done=true; spin(w.q,false); snd('bell',w.q.to[0],w.q.to[1]); toast(w.q.k==='wash'?'Your washer is done.':'Your dryer is done.',2200); } }

const near0=(s,r)=>near(s.out,r)||near([s.u,s.v],r+.1);
function sit(s){ const w=X.mw=Object.assign(X.mw,{seat:null,out:s.out}); if(!B.sitDown(s)) return false; if(M().st==='sit') M().st=''; return !!w.seat; }
const up=()=>{ const w=X.mw; if(!w.seat||w.up||w.k<1) return false; w.up=true; return true; };
/* gave up half way: nothing happens, nobody minds */
function drop(){ const m=M(), q=m.post; K.closeMenu(); if(m.st==='serve'&&q&&q.man&&q.k!=='lift') say(q.man,'No problem, another time!','me'); m.put=false; idle(); if(X.mw.seat) up(); }
function mine(dt,me,rec){ const m=M(), w=X.mw; if(w.seat){ B.seated(dt,me,rec); if(w.seat) busy(dt,w); CARRY.table(!!w.seat); if(!w.seat&&m.st==='sit') m.st=''; } washTick(dt); const r=yours(dt,m,w); m.go=r&&r.buttons&&(r.buttons.find(b=>b.go)||m.st!=='serve'&&r.buttons[0])||null; return r; }
function yours(dt,m,w){ if(m.st==='menu'){ K.keysTick(); return {hud:'',buttons:[]}; } if(w.seat&&(w.k<1||w.up)) return {hud:'',buttons:[]};
  const q=m.post, UP={t:'Get up',i:'🚶',f:up};
  if(m.st==='serve'){ const s=m.svc, left=Math.max(1,Math.ceil(s.T-m.t)); serve(dt); if(m.st!=='serve') return {hud:'',buttons:w.seat?[UP]:[]}; if(q.k==='lift') { const o=waitSeat(w); return {hud:'They\'re working on your '+carName()+': '+left+' seconds.',buttons:w.seat?[UP]:o?[{t:'Sit down',go:true,f:()=>sit(o)}]:[]}; }
    if(!w.seat&&!near(q.spot,1.5)){ drop(); return null; } const man=q.man, /* close up the bubble is out of sight */ near2=man&&w.seat&&man.bubT>0&&m.line; return {hud:near2?'“'+m.line+'”':s.n+(m.it?': '+m.it.t.toLowerCase():''),buttons:w.seat?[{t:'Never mind',i:'✖️',f:drop}]:[]}; }
  if(m.st==='wait'){ m.t+=dt; const z=m.t>3?X.open.find(p=>!p.by&&p.man&&p.man.rig):null; if(z){ z.by='me'; m.post=z; m.st='go'; m.t=0; say(z.man,pick(G.prof.next),'me'); } const o=waitSeat(w); return {hud:'Somebody will call you in a moment.',buttons:w.seat?[UP]:o?[{t:'Sit down',go:true,f:()=>sit(o)}]:[]}; }
  if(m.st==='go'){ const at=q.seat?q.seat.out:q.spot, C0={t:'Never mind',f:drop}; if(w.seat&&w.seat!==q.seat) return {hud:'The '+G.prof.who+' is ready for you.',buttons:[Object.assign({},UP,{go:true})]};
    if(q.seat?near0(q.seat,1.1):near(q.spot,.8)){ if(!q.seat){ begin(); return {hud:'',buttons:[]}; } return {hud:'',buttons:[{t:'Take a seat',go:true,f:()=>{ if(sit(q.seat)) begin(); }}]}; } return {hud:'The '+G.prof.who+' is ready for you, '+dirOf(at[0],at[1])+'.',buttons:[C0]}; }
  if(m.no>0) m.no-=dt; if(m.last>0) m.last-=dt;
  /* in a chair of theirs with nothing asked for yet */
  if(m.see&&((m.see.t-=dt)<0||!near(m.see.q.spot,1.6))) m.see=null;
  if(w.seat){ const mq=myPost(w); if(mq) return {hud:myHud(mq,m.own||0),buttons:[{t:w.seat.stand?mq.k==='run'?'Step off':'Done':'Get up',i:'🚶',go:true,f:up}]}; const p=X.open.find(p=>p.seat===w.seat); return {hud:m.last>0?'“'+m.line+'”':'',buttons:p&&p.man&&!(m.no>0)?[{t:'Talk to the '+G.prof.who,i:'💬',s:'Talk',go:true,f:()=>{ p.by='me'; m.post=p; ask(p.man,()=>{ m.post=p; begin(); }); }},UP]:[Object.assign({},UP,{go:true})]}; }
  const mac=machine(); if(mac&&mac.buttons.length) return mac;
  const D=G.desk, bin=window.SHOPSEAT&&SHOPSEAT.bin(X), b=[]; if(bin) b.push(bin);
  if(D&&near(D.reg,1.25)&&X.cash.rig){ const c=X.ppl.find(p=>p.st==='ask'); if(c) return {hud:'You\'re next.',buttons:b}; b.push({t:'Talk to the '+(G.prof.desk||G.prof.who),go:!bin,f:()=>ask(X.cash,wait)}); return {hud:'',buttons:b}; }
  for(const p of X.open){ if(p.k==='lift'||!p.man||!p.man.rig) continue; if(!(p.seat?near0(p.seat,.95):near(p.spot,.85))) continue; if(p.by&&p.by!=='me') return {hud:'The '+G.prof.who+' is with somebody. '+(X.open.some(q=>q!==p&&q.man&&!q.by)?'Try another '+(p.seat?'seat':'window')+', or wait a moment.':'One moment, please.'),buttons:b};
    b.push(p.seat?{t:'Sit down',go:!bin,f:()=>{ p.by='me'; m.post=p; if(!sit(p.seat)) idle(); else m.no=0; }}:{t:'Talk to the '+G.prof.who,go:!bin,f:()=>{ p.by='me'; m.post=p; ask(p.man,()=>{ m.post=p; begin(); }); }}); return {hud:'',buttons:b}; }
  const own=ownNear(), o=!own&&waitSeat(w); if(own&&!(m.see&&m.see.q===own)) b.push({t:DO[own.k],go:!b.length,f:()=>ownGo(own)}); if(o) b.push({t:'Sit down',go:!b.length,f:()=>sit(o)}); if(m.see) return {hud:m.see.q.txt,buttons:b}; const h=mac&&mac.hud||window.SHOPSEAT&&SHOPSEAT.where(X)||''; return b.length||h?{hud:h,buttons:b}:null; }
function waitSeat(w){ if(w.seat) return null; let b=null, bd=.85; for(const s of G.wait) if(!s.by&&X.me){ const d=Math.min(hyp(X.me.u-s.u,X.me.v-s.v),hyp(X.me.u-s.out[0],X.me.v-s.out[1])+.1); if(d<bd){ bd=d; b=s; } } return b; }
function act(){ const g=M().go; if(!g||!X.me) return false; g.f(); return true; }
/* closed the menu without choosing */
function cancel(){ const m=M(); K.closeMenu(); if(m.st!=='menu') return; const q=m.post; idle(); m.no=3; if(X.mw.seat){ m.no=6; } const p=q&&q.man||X.cash; if(p) say(p,'No problem, take your time.','me'); }
function tick(dt){ let mv=false; const m=M();
  if(!X.me&&m.st&&m.st!=='menu'&&!X.mw.seat){ m.out=(m.out||0)+dt; if(m.out>1.5){ m.out=0; if(m.post&&m.post.k==='lift') carDown(); m.put=false; idle(); } } else m.out=0;
  if(!X.mw.seat) for(const q of G.posts) if(q.by==='me'&&OWN.test(q.k)) q.by=null;
  if(m.post&&m.post.by==='me'&&m.st===''&&!X.mw.seat){ m.post.by=null; m.post=null; }
  for(const q of G.posts) if(q.k==='hair') cape(q);
  for(const q of X.mach) if(q.drum&&q.drum.visible){ if(q.drum.userData.go){ q.drum.rotation.z-=dt*(q.k==='wash'?4.4:3.2); if(X.me&&hyp(X.me.u-q.spot[0],X.me.v-q.spot[1])<9) mv=true; } else if(q.by!=='me') q.drum.visible=false; }
  try{ if(mirror(dt)) mv=true; }catch(e){ console.warn('mirror',e); mirrorOff(); G.posts.forEach(p=>{ p.glass=null; }); } return mv; }
function close(){ if(!X) return; const w=X.mw, W=WALK.state; if(w.seat){ w.seat.by=null; w.seat=null; W.sitY=0; W.sit=null; W.posed=true; } CARRY.table(false); mirrorOff(); carDown(); for(const q of G.posts){ kill(q.cape); kill(q.drum); q.cape=q.drum=null; q.run=false; q.by=q.man=null; } B.use(null); X=G=null; }
K.flows.service={open,arrive,who,tick,mine,act,fit:()=>true,order:cancel,cancel,close,locked:()=>!!(X&&(X.my.st==='menu'||X.mw.seat))};
window.SERVICELIFE={state:()=>X};
})();
