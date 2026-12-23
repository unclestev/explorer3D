/* The people in the coffee shops and ice cream shops, ordering, and carrying what you bought (owner 2026-12-21: "add employees and customers
   and have the ability to order … if you buy something, you get to pick it up and walk with it. if you get in your car you put your drink in
   the cup holder if one exists … employees will look at you when talking to you").
   A cashier and somebody making the orders stand behind the counter js/enh/shopfit.js lays out. Customers come in, get in line, order, wait,
   pick up, sit down or leave; you stand in the same line. No money, one thing at a time (owner).
   Places are the room plan's (u right as you walk in, v inward from the door); the shop's group has x = u, y up, z = -v.
   Order / pick up: Enter or the on-screen button (js/enh/playkit.js). Sip: 3 or the button on the chip. In the car: tap the cup, or 3.
   window.SHOPS = {at, holding, give, sip, toss, state} */
(()=>{
'use strict';
const C=window.SHOPCORE, TAU=Math.PI*2, clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), mix=(a,b,t)=>a+(b-a)*t, ease=t=>{ t=clamp(t,0,1); return t*t*(3-2*t); };
const rnd=(a,b)=>a+Math.random()*(b-a), pick=a=>a[Math.floor(Math.random()*a.length)], hyp=Math.hypot, wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
let X=null, seq=0;                     /* X: the shop you are in (or looking into) */

/* ---------- looks ---------- */
const SKIN=[0xf0c9a8,0xe2b48c,0xc68c62,0xa06a44,0x7a4c30,0xdca888], HAIR=[0x2a1c14,0x4a3020,0x7a5230,0x8e6638,0x1a1614,0x5a4a40,0x6a2e1c,0xb98a4e,0xdcc38a], TOP=[0x3a5a7a,0x8a3a3a,0x4a6a4a,0xd8d2c4,0x5a4a7a,0xb8863a,0x2e3238,0x7a9ab0,0xa85a72], JEANS=[0x2e3e58,0x3a4a66,0x24262c,0x6a5e4c,0x4a4e54];
/* somebody new, who doesn't look like anyone already in the shop (js/enh/faces.js) */
const looks=(R,staff)=>{ const one=()=>{ const o=someone(R,staff); if(window.FACES) o.face=FACES.roll(R,o,{staff:!!staff,hatC:staff?(X.G.ice?0xd9587c:X.G.acc):null}); return o; }; return window.FACES?FACES.meet(one,X.ppl.map(q=>q.lk)):one(); };
const someone=(R,staff)=>{ const p=a=>a[Math.floor(R()*a.length)%a.length], fem=R()<.5, skin=p(SKIN); return {fem,h:fem?1.58+R()*.14:1.70+R()*.17,skin,hair:p(skin===0xa06a44||skin===0x7a4c30?HAIR.filter((c,i)=>i===0||i===4):HAIR),top:staff||p(TOP),jeans:staff?0x24262c:p(JEANS)}; };
/* an apron: bib, straps, a pocket, a name tag */
const APR={};
function apronMat(hex){ if(APR[hex]) return APR[hex]; const c=document.createElement('canvas'); c.width=c.height=256; const x=c.getContext('2d'), col='#'+hex.toString(16).padStart(6,'0');
  x.fillStyle=col; x.beginPath(); x.moveTo(84,36); x.quadraticCurveTo(128,44,172,36); x.lineTo(182,96); x.quadraticCurveTo(192,120,244,128); x.lineTo(248,250); x.lineTo(8,250); x.lineTo(12,128); x.quadraticCurveTo(64,120,74,96); x.closePath(); x.fill();
  x.lineWidth=11; x.strokeStyle=col; for(const s of [-1,1]){ x.beginPath(); x.moveTo(128+s*40,40); x.lineTo(128+s*50,-6); x.stroke(); }
  x.strokeStyle='rgba(255,255,255,.4)'; x.lineWidth=1.6; x.setLineDash([5,4]); x.beginPath(); x.moveTo(88,42); x.quadraticCurveTo(128,50,168,42); x.stroke(); x.strokeRect(84,158,88,56); x.setLineDash([]); x.strokeStyle='rgba(0,0,0,.28)'; x.strokeRect(82,156,92,60); x.beginPath(); x.moveTo(128,158); x.lineTo(128,214); x.stroke();
  x.fillStyle='#f6f2ea'; x.fillRect(136,70,28,13); x.fillStyle='#6a6058'; x.fillRect(140,75,20,3);
  const t=new THREE.CanvasTexture(c); t.anisotropy=4; return APR[hex]=new THREE.MeshLambertMaterial({map:t,color:0xc4c4c4,emissive:0x484848,emissiveMap:t,alphaTest:.5,side:THREE.DoubleSide}); }

/* ---------- a person ---------- */
const newArm=()=>({w:0,tw:0,at:null,al:[0,1,0],s:null});
function person(o){ return Object.assign({id:++seq,u:0,v:0,th:0,tth:null,path:null,pi:0,spd:0,pace:rnd(1.0,1.22),ph:rnd(0,6),sit:0,look:[0,0],tl:null,lean:0,tlean:0,L:newArm(),R:newArm(),item:null,mesh:null,side:'R',st:'',t:0,stale:9,idle:rnd(0,9),blk:0},o); }
/* the model itself (about 20 ms): one at a time, so nothing stutters */
function embody(p){ if(!window.CROWD||!CROWD.ready(p.lk)) return false; const rig=CROWD.make(p.lk); if(!rig) return false; p.rig=rig; p.g=new THREE.Group(); p.g.add(rig); X.root.add(p.g); rig.userData.root=rig;
  if(p.staff) try{ PEOPLE.apron(rig,apronMat(X.G.ice?0xd9587c:X.G.acc)); PEOPLE.act(rig,{}); }catch(e){ console.warn('apron',e); }
  const D=WALK.dims&&WALK.dims(), M=rig.userData.crowd.mats; if(D){ for(const m of M){ m.emissiveIntensity=D.length?D[0].emissiveIntensity:1; D.push(m); } }
  p.stale=9; put(p); if(p.item) give(p,p.item,p.side); return true; }
function unbody(p){ if(!p.g) return; const D=WALK.dims&&WALK.dims(); if(D) for(const m of p.rig.userData.crowd.mats){ const i=D.indexOf(m); if(i>=0) D.splice(i,1); }
  setMesh(p,null); bubble(p,null); p.rig.traverse(o=>{ if(o.name==='apron') o.visible=false; }); CROWD.free(p.rig); if(p.g.parent) p.g.parent.remove(p.g); p.g=null; }
const put=p=>{ if(p.g){ p.g.position.set(p.u,0,-p.v); p.g.rotation.y=Math.PI-p.th; } };
/* a place in the room in the person's own frame: x right, y up, z minus = ahead */
const local=(p,u,v,y)=>{ const a=u-p.u, b=v-p.v, s=Math.sin(p.th), c=Math.cos(p.th); return [a*c-b*s,y,-(a*s+b*c)]; };
const eyeOf=p=>p.h*.93-(p.seat?(p.h*.515-p.seat.h)*p.sit:0);
const lookAt=(p,u,v,y)=>{ const q=local(p,u,v,y), f=-q[2]; p.tl=[clamp(-Math.atan2(q[0],f),-1.25,1.25),clamp(Math.atan2(y-eyeOf(p),Math.max(.3,hyp(q[0],f))),-.65,.45)]; };
const faceTo=(p,u,v)=>{ p.tth=Math.atan2(u-p.u,v-p.v); };
/* one hand: hold(p,side,at,{along}) keeps hold of p's thing there; reach(...) a free hand to a point, no further than an arm goes */
const hold=(p,side,at,along)=>{ const A=p[side], U=p.mesh?p.mesh.userData:{r:.035}; A.tw=1; A.tat=at; A.tal=along||[0,1,0]; A.s={r:U.r}; };
const reach=(p,side,at,curl,finger,palm)=>{ const A=p[side], k=p.h/1.78, sx=side==='L'?-1:1, S=[sx*.17*k,p.h*.80-(p.seat?(p.h*.515-p.seat.h)*p.sit:0),0], d=[at[0]-S[0],at[1]-S[1],at[2]-S[2]], L=hyp(d[0],d[1],d[2]), m=.52*k, q=L>m?m/L:1; A.tw=1; A.tat=[S[0]+d[0]*q,S[1]+d[1]*q,S[2]+d[2]*q]; A.tal=[0,1,0]; A.s={curl:curl==null?.35:curl,finger:finger||[0,-.35,-1],palm:palm||[-sx*.35,-1,0]}; };
const rest=(p,side)=>{ p[side].tw=0; };
function setMesh(p,m){ if(p.mesh){ if(p.mesh.parent) p.mesh.parent.remove(p.mesh); p.mesh.traverse(o=>{ if(o.geometry) o.geometry.dispose(); }); } p.mesh=m; if(m&&p.rig) p.rig.add(m); }
function give(p,it,side){ p.item=it; p.side=side||'R'; if(p.rig) setMesh(p,it?SHOPFIT.item(it):null); }
const setHeld=(m,at,al)=>{ m.quaternion.setFromUnitVectors(UP,V1.set(al[0],al[1],al[2]).normalize()); m.position.set(at[0],at[1],at[2]).addScaledVector(V1,-m.userData.gy); }, UP=new THREE.Vector3(0,1,0), V1=new THREE.Vector3();
/* one arm on its way to where it should be */
function armTick(A,dt){ const w0=A.w; A.w+=clamp(A.tw-A.w,-dt*3.4,dt*3.4); if(!A.tat) return A.w!==w0; if(!A.at||w0<.02) { A.at=A.tat.slice(); A.al=(A.tal||[0,1,0]).slice(); return A.w!==w0; } const k=1-Math.exp(-dt*6.5); let d=0; for(let i=0;i<3;i++){ const q=(A.tat[i]-A.at[i])*k; A.at[i]+=q; d+=Math.abs(q); A.al[i]+=(A.tal[i]-A.al[i])*k; } return d>.0006||A.w!==w0; }
const spec=A=>A.w>.01&&A.at&&A.s?Object.assign({at:A.at,along:A.al,t:ease(A.w)},A.s):null;
function poseIt(p){ const o=PEOPLE.act(p.rig,{gv:p.spd>.05?p.spd:0,phase:p.ph,sit:ease(p.sit),seat:p.seat?p.seat.h:.46,lean:p.lean+(p.sit>.5?.07:0),look:p.look,L:spec(p.L),R:spec(p.R)});
  if(p.mesh){ const g=o[p.side]; p.mesh.visible=!!g; if(g) setHeld(p.mesh,g,p[p.side].al); } p.stale=0; }

/* ---------- getting about ---------- */
function go(p,to,then){ const path=C.path(X.grid,[p.u,p.v],to); p.path=path||[[p.u,p.v],to]; p.pi=1; p.then=then||null; p.blk=0; }
const straight=(p,pts,then)=>{ p.path=[[p.u,p.v]].concat(pts); p.pi=1; p.then=then||null; p.blk=0; };
function inWay(p,nu,nv,du,dv){ if(X.me&&!p.staff){ const a=X.me.u-nu, b=X.me.v-nv; if(hyp(a,b)<.52&&a*du+b*dv>0) return 'me'; }
  for(const q of X.ppl){ if(q===p||!q.g||q.sit>.3) continue; const a=q.u-nu, b=q.v-nv, d=hyp(a,b); if(d<.46&&a*du+b*dv>.05&&!(q.path&&q.id>p.id&&q.blk>.2)) return q; } return null; }
function walk(p,dt){ if(!p.path){ if(p.spd>0){ p.spd=Math.max(0,p.spd-dt*4); p.ph+=p.spd*dt/cyc(p.spd)*TAU; return true; } return false; }
  const T=p.path[p.pi], du=T[0]-p.u, dv=T[1]-p.v, d=hyp(du,dv), end=p.pi===p.path.length-1;
  if(d<(end?.03:.14)){ if(!end){ p.pi++; return true; } p.path=null; const f=p.then; p.then=null; if(f) f(); return true; }
  const a=Math.atan2(du,dv), turn=wrap(a-p.th); p.th=wrap(p.th+clamp(turn,-dt*6.5,dt*6.5)); let want=Math.abs(turn)>1.2?.15:p.pace; if(end) want=Math.min(want,.25+d*2.2);
  const by=!p.ghost&&inWay(p,p.u+du/d*.18,p.v+dv/d*.18,du/d,dv/d);
  if(by){ want=0; p.blk+=dt; if(by!=='me'&&p.blk>2.6) p.ghost=1.2; else if(by==='me'&&p.blk>1.6&&p.st!=='line'){ p.blk=0; p.tries=(p.tries||0)+1; if(p.tries>2){ p.tries=0; p.ghost=1.6; } else around(p); } }   /* never stuck for good */ else { p.blk=Math.max(0,p.blk-dt); if(p.ghost) p.ghost=Math.max(0,p.ghost-dt)||0; }
  p.spd+=clamp(want-p.spd,-dt*5,dt*2.6); const s=Math.min(d,p.spd*dt); p.u+=du/d*s; p.v+=dv/d*s; if(p.spd>.05) p.ph+=s/cyc(p.spd)*TAU; return true; }
const cyc=g=>window.GAIT?GAIT.cycle(Math.max(.3,g)):1.1;
/* you're standing in the way: they go round you */
function around(p){ const g=X.grid, ok=g.ok, me=X.me; if(!me||!p.path) return; const c=ok.slice(), R=Math.ceil(.55/g.c), i0=Math.floor((me.u-g.u0)/g.c), j0=Math.floor((me.v-g.v0)/g.c); for(let j=-R;j<=R;j++) for(let i=-R;i<=R;i++){ const a=i0+i,b=j0+j; if(a>=0&&b>=0&&a<g.w&&b<g.h&&hyp(i,j)*g.c<.58) c[b*g.w+a]=0; }
  const to=p.path[p.path.length-1], q=C.path(Object.assign({},g,{ok:c}),[p.u,p.v],to); if(q){ p.path=q; p.pi=1; } }

/* ---------- talking ---------- a bubble over the head; out loud when it is said to you (⚙️ A/V → Store greeter) */
function bubble(p,text){ if(p.bub){ if(p.bub.parent) p.bub.parent.remove(p.bub); p.bub.material.map.dispose(); p.bub.material.dispose(); p.bub=null; } if(!text||!p.g) return;
  const c=document.createElement('canvas'), x=c.getContext('2d'), F='600 40px system-ui, sans-serif'; x.font=F; const words=text.split(' '), L=['']; for(const w of words){ const t=L[L.length-1]?L[L.length-1]+' '+w:w; if(x.measureText(t).width>470&&L[L.length-1]) L.push(w); else L[L.length-1]=t; }
  const W=Math.ceil(Math.max(...L.map(t=>{ return x.measureText(t).width; })))+52, H=L.length*48+52; c.width=W; c.height=H; x.font=F; x.fillStyle='rgba(255,255,255,.96)'; const r=24, h=H-20; x.beginPath(); x.moveTo(r,0); x.arcTo(W,0,W,h,r); x.arcTo(W,h,0,h,r); x.lineTo(W/2+14,h); x.lineTo(W/2,H); x.lineTo(W/2-14,h); x.arcTo(0,h,0,0,r); x.arcTo(0,0,W,0,r); x.closePath(); x.fill(); x.fillStyle='#22262c'; x.textAlign='center'; x.textBaseline='middle'; L.forEach((t,i)=>x.fillText(t,W/2,38+i*48));
  const t=new THREE.CanvasTexture(c); t.minFilter=THREE.LinearFilter; const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthTest:false,depthWrite:false})), k=.00125; s.scale.set(W*k,H*k,1); s.center.set(.5,0); s.renderOrder=30; p.g.add(s); p.bub=s; }
function say(p,text,to){ bubble(p,text); p.bubT=clamp(1.2+text.length*.055,1.8,4.2); if(to==='me'&&window.STORES&&STORES.speak) STORES.speak(text,p.lk.fem); X.dirty=true; }

/* ---------- sounds, softer from further off ---------- */
function snd(k,u,v){ const P=window.PLAY, m=X&&X.me; if(!P||!P.tone||!m) return; const q=clamp(1.6/Math.max(1,hyp(m.u-u,m.v-v)),.1,1), n=P.noise, t=P.tone;
  try{ if(k==='grind'){ n(1.3,.16*q,2300,.7); t(150,135,1.2,.03*q,'sawtooth'); } else if(k==='pour') n(1.9,.07*q,1500,1.1); else if(k==='steam') n(2.1,.13*q,5600,.6); else if(k==='ice') for(let i=0;i<5;i++) setTimeout(()=>n(.05,.16*q,2600+i*300,3),i*130);
    else if(k==='blend'){ t(170,240,2.4,.035*q,'sawtooth'); n(2.4,.08*q,1200,.6); } else if(k==='scoop') n(.45,.07*q,800,1); else if(k==='soft') t(96,92,2.2,.05*q,'triangle'); else if(k==='paper') n(.35,.1*q,4200,.7); else if(k==='cup'){ t(620,420,.07,.07*q); n(.04,.1*q,1800,1); } else if(k==='beep') t(1320,1310,.08,.03*q); else if(k==='sip') n(.3,.09,2600,2); else if(k==='bite') n(.12,.14,1900,1); }catch(e){} }

/* ---------- opening up ---------- */
const N=()=>[2,4,6][gfx('ppl')];
function open(P){ const G=P.shop; X={P,G,root:G.root,ppl:[],tk:[],line:C.newLine(),spots:[null,null,null],me:null,my:{st:'',t:0},spawn:rnd(4,8),dirty:true,born:0,shop:G.ice?'ice':'coffee'};
  X.grid=C.grid(P.u0,P.v0,P.u1,P.v1,.25,(u,v)=>{ if(v>G.cv-.3&&u>G.a-.2&&u<G.b+.2) return false; const k=P.cell(u,v); if(k<0||(P.st[k]!==1&&P.st[k]!==3)) return false; for(const o of P.obs){ const a=u-o.c[0], b=v-o.c[1], c=Math.cos(o.a), s=Math.sin(o.a); if(Math.abs(a*c+b*s)<o.h[0]+.2&&Math.abs(-a*s+b*c)<o.h[1]+.2) return false; } return true; });
  /* the same two people work here every time */
  let h=7; for(const ch of P.rec.key+'|staff') h=Math.imul(h^ch.charCodeAt(0),16777619)>>>0; const R=()=>{ h=(h+0x6D2B79F5)>>>0; let t=Math.imul(h^h>>>15,1|h); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; };
  const shirt=G.ice?0xf2f0ec:0x26282c, S=G.st, mk=(job,s)=>{ const lk=looks(R,shirt), p=person({staff:job,lk,h:lk.h,u:s.at[0],v:s.at[1],th:Math.PI,st:'idle'}); X.ppl.push(p); return p; };
  X.cash=mk('cash',S.reg); X.bar=mk('bar',S.pick);
  /* people who were here already: friends at a table, somebody ordering */
  const n=N(), T={}; G.seats.forEach(s=>{ const k=s.t.slice(0,2).join(); (T[k]=T[k]||[]).push(s); }); const tables=Object.values(T).sort(()=>Math.random()-.5); let left=Math.min(Math.max(0,n-1),4);
  for(const t of tables){ if(left<=0) break; const two=left>1&&t.length>1&&Math.random()<.7; t.slice(0,two?2:1).forEach((s,i,a)=>{ const lk=looks(Math.random), it=C.random(X.shop,Math.random); it.left=rnd(.45,1); const p=person({lk,h:lk.h,u:s.u,v:s.v,th:Math.atan2(s.d[0],s.d[1]),st:'sit',seat:s,sit:1,item:it,t:rnd(0,6),stay:rnd(25,110)}); s.by=p; if(two) p.pair=true; X.ppl.push(p); left--; }); }
  if(n>1){ const lk=looks(Math.random), q=G.queue[0], p=person({lk,h:lk.h,u:q[0],v:q[1],th:0,st:'line',t:0}); X.line.join(p.id); X.ppl.push(p); }
}
function close(){ if(!X) return; for(const p of X.ppl) try{ unbody(p); }catch(e){} for(const s of X.spots) if(s&&s.mesh) s.mesh.traverse(o=>{ if(o.geometry) o.geometry.dispose(); }); menu(false); X=null; }
function arrive(){ const G=X.G, lk=looks(Math.random), s=Math.random()<.5?-1:1, p=person({lk,h:lk.h,u:s*4.5,v:-2.6,st:'enter'}); X.ppl.push(p); X.line.join(p.id);
  straight(p,[[s*.9,-1.7],[0,-.75],[0,.75]],()=>{ p.st='line'; p.t=0; }); p.th=Math.atan2(-s,.2); }

/* ---------- customers ---------- */
const NICE=['Thanks!','Thank you!','Perfect, thanks.'], HI=['Hi there! What can I get for you?','Hello! What would you like?','Hi! What are you having today?'], OK=['Coming right up!','You got it!','Sure thing!'];
function freeSeat(){ const L=X.G.seats.filter(s=>!s.by&&!(X.me&&hyp(X.me.u-s.u,X.me.v-s.v)<.9)); if(!L.length) return null; const lone=L.filter(s=>!X.G.seats.some(q=>q!==s&&q.by&&q.t[0]===s.t[0]&&q.t[1]===s.t[1])); return pick(lone.length?lone:L); }
/* where you stand before you sit: beside the chair, or behind it */
function beside(s){ const [a,b]=s.d; for(const [f,r] of [[0,.58],[0,-.58],[-.62,0],[-.3,.75],[-.3,-.75]]){ const q=[s.u+a*f+b*r,s.v+b*f-a*r], g=X.grid, i=Math.floor((q[0]-g.u0)/g.c), j=Math.floor((q[1]-g.v0)/g.c); if(i>=0&&j>=0&&i<g.w&&j<g.h&&g.ok[j*g.w+i]) return q; } return [s.u-a*.6,s.v-b*.6]; }
const carry=p=>hold(p,p.side,[(p.side==='L'?-1:1)*.17,p.h*.585,-.30]);
const mouth=(p,m,a)=>{ const d=m.userData.top-m.userData.gy; return [(p.side==='L'?-1:1)*.015,eyeOf(p)-.085-Math.cos(a)*d,-.135-Math.sin(a)*d-(p.sit>.5?.05:0)]; };
const tilt=it=>it.hold==='cup'?(it.m.hot?.75:.3):it.hold==='bag'?.5:.35;
function leave(p){ if(p.seat){ p.seat.by=null; } p.seat=null; p.st='leave'; const s=Math.random()<.5?-1:1; go(p,[0,.7],()=>straight(p,[[0,-.9],[s*1.2,-1.9],[s*6,-2.7]],()=>{ p.gone=true; })); }
function customer(p,dt){ const G=X.G, L=X.line; p.t+=dt; p.tl=null;
  if(p.item&&p.st!=='sit') carry(p);
  switch(p.st){
    case 'enter': { const m=X.me, door=m&&Math.abs(m.u)<1.1&&m.v<1.9; if(p.v>-.05) break;                       /* someone coming out goes first: step aside, then come in */
      if(door&&!p.aside&&p.v>-1.7&&Math.abs(p.u)<1){ const f=p.then; p.aside=f||true; straight(p,[[p.u<0?-1.15:1.15,-1.15]],()=>{ faceTo(p,0,0); }); }
      else if(p.aside&&!door&&!p.path){ const f=p.aside; p.aside=null; straight(p,[[0,-.9],[0,.7]],f===true?null:f); }
      else if(p.aside&&m) lookAt(p,m.u,m.v,m.eye); break; }
    case 'line': { const i=L.pos(p.id), q=G.queue[Math.min(i,3)], to=i>3?[q[0]+(G.pick[1][0]>G.reg[0]?-.75:.75)*0,q[1]-(i-3)*.86]:q, d=hyp(to[0]-p.u,to[1]-p.v);
      if(d>.12&&(!p.path||hyp(p.path[p.path.length-1][0]-to[0],p.path[p.path.length-1][1]-to[1])>.1)) go(p,[to[0],Math.max(.6,to[1])]);
      if(!p.path){ p.tth=0; const m=Math.sin(p.t*.35+p.idle); if(m>.2) p.tl=[(G.ice?-.2:0)+.25*Math.sin(p.t*.5),.28]; else if(m<-.75&&i>0) phone(p,true); if(m>-.7) phone(p,false); }
      if(i===0&&p.blk>2.5&&X.me&&L.q[1]==='me'){ L.leave(p.id); L.q.splice(1,0,p.id); p.blk=0; }                     /* you stepped up first: after you */
      if(i===0&&!p.path&&d<.3&&!X.cash.with&&p.rig&&X.cash.rig&&X.my.st!=='menu'){ phone(p,false); X.cash.with=p; p.st='order'; p.t=0; p.sd=0; p.want=C.random(X.shop,Math.random); } break; }
    case 'order': { lookAt(p,X.cash.u,X.cash.v,eyeOf(X.cash)); p.tth=0; const t=p.t;
      if(p.sd===0&&t>.5){ p.sd=1; say(X.cash,pick(HI)); } if(t>2&&t<3.4) p.tl=[.25,.32]; if(p.sd===1&&t>3.3){ p.sd=2; say(p,cap(C.label(p.want))+', please.'); } if(t>3.3&&t<4.6) reach(p,'R',[.2,p.h*.68,-.42],.35,[-.1,.2,-1],[-1,.1,0]); else rest(p,'R');
      if(p.sd===2&&t>5.6){ p.sd=3; say(X.cash,pick(OK)); snd('beep',G.reg[0],G.cv); X.tk.push({who:p,it:p.want}); } if(t>6.6){ rest(p,'R'); L.leave(p.id); X.cash.with=null; p.st='wait'; p.t=0; const s=G.wait.findIndex((_,i)=>!X.ppl.some(q=>q!==p&&q.ws===i&&/wait|get/.test(q.st))); p.ws=s; const w=s>=0?G.wait[s]:[G.pickAt[0]+rnd(-.4,.4),G.cv-1.7]; go(p,w); } break; }
    case 'wait': if(!p.path){ faceTo(p,G.pickAt[0],G.cv+1); phone(p,Math.sin(p.t*.3+p.idle)>.1); if(p.spot!=null){ phone(p,false); p.st='get'; p.t=0; go(p,[X.G.pick[p.spot][0],G.cv-.42],()=>{ p.t=0; }); } } break;
    case 'get': if(!p.path){ const s=X.spots[p.spot], q=G.pick[p.spot]; p.tth=0; lookAt(p,q[0],q[1],1.05); if(p.t<.7) reach(p,'R',[local(p,q[0],q[1],0)[0],1.11,local(p,q[0],q[1],0)[2]+.05],.4,[0,-.1,-1],[-1,-.1,0]);
        else { give(p,s.it,'R'); clearSpot(p.spot); p.spot=null; p.ws=-1; lookAt(p,X.bar.u,X.bar.v,eyeOf(X.bar)); say(p,pick(NICE)); const seat=Math.random()<.62&&freeSeat(); if(seat){ seat.by=p; p.seat=seat; p.st='toseat'; const b=beside(seat); go(p,b,()=>{ p.st='down'; p.t=0; p.from=[p.u,p.v]; p.stay=rnd(35,120); }); } else leave(p); } } break;
    case 'toseat': break;
    case 'down': { const s=p.seat, t=ease(p.t/1.25); p.u=mix(p.from[0],s.u,ease(p.t/.8)); p.v=mix(p.from[1],s.v,ease(p.t/.8)); p.tth=Math.atan2(s.d[0],s.d[1]); p.sit=t; if(p.t>1.3){ p.sit=1; p.st='sit'; p.t=rnd(0,3); } break; }
    case 'sit': { const s=p.seat, mate=X.ppl.find(q=>q!==p&&q.st==='sit'&&q.seat&&q.seat.t[0]===s.t[0]&&q.seat.t[1]===s.t[1]); p.tth=Math.atan2(s.d[0],s.d[1]); const cy=p.t%11, sip=p.item&&cy>7.5&&cy<9.4;
      const talk=mate&&Math.sin(X.t*.31+Math.min(p.id,mate.id)*2)*(p.id<mate.id?1:-1)>0;
      if(p.item&&p.mesh){ const U=p.mesh.userData, sx=p.side==='L'?-1:1; if(sip){ const a=cy>8&&cy<9?tilt(p.item):.1; hold(p,p.side,mouth(p,p.mesh,a),[0,Math.cos(a),Math.sin(a)]); p.sipd=true; } else { hold(p,p.side,s.t[2]>.6?[sx*.13,s.t[2]+.006+U.gy,-.43]:[sx*.17,.66,-.32]); if(p.sipd){ p.sipd=false; const it=p.item; it.left=Math.max(0,it.left-.09); if(it.left>.02) give(p,it,p.side); } } }
      const o=p.side==='L'?'R':'L'; if(talk&&Math.sin(p.t*1.3)>.1) reach(p,o,[(o==='L'?-1:1)*(.2+.05*Math.sin(p.t*3)),s.t[2]+.24+.05*Math.sin(p.t*2.3),-.34],.3,[0,.45,-1],[o==='L'?.6:-.6,.6,0]); else if(!mate&&Math.sin(p.t*.12+p.idle)>-.2) phone(p,true,o); else { phone(p,false); rest(p,o); }
      if(mate) lookAt(p,mate.u,mate.v,eyeOf(mate)-.02); else if(!p.ph1) p.tl=[.5*Math.sin(p.t*.23+p.idle),-.05+.1*Math.sin(p.t*.31)];
      if((p.stay-=dt)<0||p.item&&p.item.left<=.03){ phone(p,false); p.st='up'; p.t=0; const b=beside(s); p.to=b; } break; }
    case 'up': { const s=p.seat, t=1-ease(p.t/1.1); p.sit=t; const m=ease((p.t-.45)/.75); p.u=mix(s.u,p.to[0],m); p.v=mix(s.v,p.to[1],m); if(p.t>1.25){ p.sit=0; s.by=null; p.seat=null; if(G.bin&&p.item&&p.item.left<.5){ p.st='bin'; go(p,[G.bin[0],G.bin[1]],()=>{ p.t=0; }); } else leave(p); } break; }
    case 'bin': if(!p.path){ faceTo(p,G.bin[2],G.bin[3]); lookAt(p,G.bin[2],G.bin[3],.85); if(p.item){ const q=local(p,G.bin[2],G.bin[3],.86); hold(p,p.side,[q[0],.98,Math.max(-.48,q[2]+.12)]); if(p.t>1.1){ snd('paper',p.u,p.v); give(p,null); rest(p,p.side); p.t=0; } } else if(p.t>.4) leave(p); } break;
    case 'leave': break; } }
/* a phone in the hand: a dark slab with a lit face */
let PHONE=null; function phone(p,on,side){ if(!!on===!!p.ph1) { if(on) p.tl=[p.ph1==='L'?.12:-.12,-.52]; return; } if(on){ side=side||(p.side==='R'&&p.item?'L':'R'); if(p.item&&side===p.side) return; p.ph1=side; if(!PHONE){ PHONE=[new THREE.BoxGeometry(.072,.15,.009),new THREE.MeshLambertMaterial({color:0x202226,emissive:0x101114}),new THREE.PlaneGeometry(.064,.136),new THREE.MeshBasicMaterial({color:0xbfd8ee})]; }
    const g=new THREE.Group(), s=new THREE.Mesh(PHONE[2],PHONE[3]); s.position.z=.0052; g.add(new THREE.Mesh(PHONE[0],PHONE[1]),s); g.traverse(o=>{ o.frustumCulled=false; }); p.phm=g; if(p.rig) p.rig.add(g); const sx=side==='L'?-1:1, y=p.sit>.5?p.seat.t[2]+.2:p.h*.64; reach(p,side,[sx*.12,y,-.30],.55,[-sx*.35,.62,-.7],[-sx*.25,.55,.8]); }
  else { if(p.phm&&p.phm.parent) p.phm.parent.remove(p.phm); p.phm=null; rest(p,p.ph1); p.ph1=null; } }
function phonePut(p){ if(!p.phm) return; const J=p.rig.userData, H=J['hand'+p.ph1]; p.phm.visible=p[p.ph1].w>.85; if(!p.phm.visible) return; H.getWorldPosition(V1); p.rig.worldToLocal(V1); const sx=p.ph1==='L'?-1:1; p.phm.position.set(V1.x-sx*.045,V1.y+.085,V1.z-.035); p.phm.rotation.set(-.62,-sx*.12,0); }
const clearSpot=i=>{ const s=X.spots[i]; X.spots[i]=null; if(s&&s.mesh){ X.root.remove(s.mesh); s.mesh.traverse(o=>{ if(o.geometry) o.geometry.dispose(); }); } };

/* ---------- the staff ---------- */
/* what the thing looks like part of the way through: an empty cup, a cone with the first scoop on it */
function partly(it,done,steps){ const cup=steps.slice(0,done).some(s=>/^(cups|cones|case)$/.test(s[0])); if(!cup) return null; const n=steps.slice(0,done).filter(s=>/^tub/.test(s[0])).length, k=it.flav.length;
  const q=Object.assign({},it); if(it.m.scoops&&it.id!=='shake'){ q.m=Object.assign({},it.m,done<steps.length-1?{fudge:0}:{}); q.flav=it.flav.slice(0,Math.max(1,n)); q.left=n?1:0; } else q.left=done>=steps.length-1?1:0; return q; }
function cashier(p,dt){ p.t+=dt; const G=X.G, S=G.st.reg, me=X.me, my=X.my, w=p.with; let tgt=null; p.tl=null;
  if(w&&w!=='me') tgt=[w.u,w.v,eyeOf(w)]; else if(me&&(w==='me'||my.st==='menu'||hyp(me.u-p.u,me.v-p.v)<3.4&&me.v<G.cv)) tgt=[me.u,me.v,me.eye];
  if(!w){ const f=X.line.first(), q=f!=='me'&&X.ppl.find(c=>c.id===f); if(q&&q.st==='line') tgt=[q.u,q.v,eyeOf(q)]; }
  if(!p.path&&hyp(p.u-S.at[0],p.v-S.at[1])>.06) straight(p,[S.at]);
  if(!p.path){ p.tth=Math.PI; if(tgt){ const a=Math.atan2(tgt[0]-p.u,tgt[1]-p.v); p.tth=Math.PI+clamp(wrap(a-Math.PI),-.55,.55); lookAt(p,tgt[0],tgt[1],tgt[2]); }
    const typing=w&&w!=='me'?w.t>3.6&&w.t<6.2:my.tap>0; if(my.tap>0) my.tap-=dt; const q=local(p,S.to[0]+(G.ice?0:0),S.to[1],0);
    if(typing){ reach(p,'R',[q[0]+.05+.03*Math.sin(p.t*7),1.27+.025*Math.sin(p.t*11),q[2]+.16],.5,[-.1,.25,-1],[0,-1,-.3]); if(Math.sin(p.t*2.2)>0) p.tl=[p.tl?p.tl[0]*.4:0,-.32]; rest(p,'L'); }
    else if(!tgt){ /* nobody: wipes the counter, looks round the room */ const c=(p.t+p.idle)%14; if(c<6.5){ reach(p,'R',[.16+.16*Math.sin(p.t*3.4),1.075,-.44+.05*Math.cos(p.t*3.4)],.15,[-.2,-.15,-1],[0,-1,0]); p.tl=[-.15+.12*Math.sin(p.t*1.7),-.5]; } else { rest(p,'R'); p.tl=[.7*Math.sin(p.t*.4),-.05]; } reach(p,'L',[-.2,1.09,-.36],.2,[.1,-.12,-1],[0,-1,0]); }
    else { rest(p,'R'); if(w&&p.bubT>0) reach(p,'L',[-.22,1.18+.05*Math.sin(p.t*4),-.34],.3,[-.1,.35,-1],[.5,.8,0]); else reach(p,'L',[-.2,1.09,-.36],.2,[.1,-.12,-1],[0,-1,0]); } } }
/* past the cashier along the back counter, not through them */
const behind=(p,at)=>{ const b=X.G.back-1.0; return Math.abs(p.u-at[0])>.45?[[p.u+Math.sign(at[0]-p.u)*.12,b],[at[0]-Math.sign(at[0]-p.u)*.12,b],at]:[at]; };
function barista(p,dt){ p.t+=dt; const G=X.G, S=G.st, me=X.me; p.tl=null;
  if(!p.job){ if(p.item) give(p,null); rest(p,'L');
    if(p.near>0&&me){ p.near-=dt; p.tth=Math.PI+clamp(wrap(Math.atan2(me.u-p.u,me.v-p.v)-Math.PI),-.8,.8); lookAt(p,me.u,me.v,me.eye); rest(p,'R'); return; }   /* it's yours: they look at you as they hand it over */
    const i=X.tk.findIndex(t=>!t.on); if(i>=0){ let k=X.tk.findIndex(t=>!t.on&&t.who==='me'); if(k<0) k=i; const t=X.tk[k]; t.on=true; p.job={t,steps:C.recipe(t.it),i:0,st:'go'}; }
    else { /* between orders: tidies the back counter, looks up at whoever comes near */ const c=(p.t+p.idle)%18, s=c<9?S.cups:S.pick; if(!p.path&&hyp(p.u-s.at[0],p.v-s.at[1])>.08) straight(p,behind(p,s.at));
      if(!p.path){ p.tth=s.s>0?0:Math.PI; const near=me&&s.s<0&&hyp(me.u-p.u,me.v-p.v)<3.2; if(near){ lookAt(p,me.u,me.v,me.eye); rest(p,'R'); } else { const q=local(p,s.to[0],s.to[1],s.to[2]||1); reach(p,'R',[q[0]+.1*Math.sin(p.t*2.6),s.s>0?1.02:1.075,-.44],.2,[-.1,-.15,-1],[0,-1,0]); p.tl=[.1*Math.sin(p.t),-.45]; } } }
    return; }
  const J=p.job, s=J.steps[J.i], T=S[s[0]]||S.cups, held=J.i>0&&p.item;
  if(held) hold(p,'L',[-.13,p.h*.605,-.31]); else rest(p,'L');
  if(J.st==='go'){ J.st='way'; straight(p,behind(p,T.at),()=>{ J.st='do'; p.t=0; J.snd=false; }); if(!T.at||hyp(p.u-T.at[0],p.v-T.at[1])<.05){ p.path=null; J.st='do'; p.t=0; J.snd=false; } }
  if(J.st==='way'){ rest(p,'R'); p.tl=[0,-.12]; return; }
  p.tth=T.s>0?0:Math.PI; const q=local(p,T.to[0],T.to[1],T.y), low=T.y<1; p.tlean=low?.34:T.y<1.1?.1:.02;
  if(!J.snd&&Math.abs(wrap(p.tth-p.th))<.3){ J.snd=true; if(s[2]) snd(s[2],p.u,p.v); }
  const last=s[0]==='pick';
  if(last){ const sp=J.sp!=null?J.sp:(J.sp=X.spots.findIndex(z=>!z)); if(sp<0){ J.sp=null; p.t=0; return; } const at=G.pick[sp], e=local(p,at[0],at[1],0), U=p.mesh?p.mesh.userData:{gy:.06}; X.spots[sp]=X.spots[sp]||{hold:true}; if(p.item) hold(p,'L',[e[0],1.022+U.gy+.02*(p.t<.5?1:0),Math.max(-.60,e[2])]); rest(p,'R'); lookAt(p,at[0],at[1],1.05);
    if(p.t>.95){ const mesh=SHOPFIT.item(J.t.it); mesh.position.set(at[0],1.022,-at[1]); mesh.traverse(o=>{ if(o.isMesh) o.frustumCulled=false; }); X.root.add(mesh); X.spots[sp]={it:J.t.it,mesh,who:J.t.who}; give(p,null); snd('cup',at[0],at[1]); X.tk.splice(X.tk.indexOf(J.t),1); p.job=null; p.tlean=0; const n=C.label(J.t.it);
      if(J.t.who==='me'){ X.my.st='ready'; X.my.spot=sp; say(p,cap(n)+' for you! Enjoy.','me'); p.near=3.5; } else { J.t.who.spot=sp; say(p,cap(n)+'!'); } p.t=0; } return; }
  const w=.5+.5*Math.sin(p.t*5), dig=/^tub/.test(s[0]); reach(p,'R',[q[0]+(dig?.05*Math.sin(p.t*4):.012*Math.sin(p.t*6)),T.y+(dig?.03*w:.02*w),q[2]+.06],/tub|pick/.test(s[0])?.9:.45,low||dig?[0,-.75,-.8]:[0,-.05,-1],dig?[-.5,-.5,.2]:[-.8,-.5,0]); lookAt(p,T.to[0],T.to[1],T.y);
  if(p.t>s[1]){ J.i++; J.st='go'; p.tlean=0; const it=partly(J.t.it,J.i,J.steps); if(it) give(p,it,'L'); } }

/* ---------- each frame ---------- */
function tick(dt){ if(!X) return false; const G=X.G, now=X.t=(X.t||0)+dt; let mv=false;
  X.born-=dt; if(X.born<=0){ const p=X.ppl.find(q=>!q.rig); if(p){ if(embody(p)) mv=true; X.born=.12; } }
  X.spawn-=dt; if(X.spawn<0){ X.spawn=rnd(9,20); const cust=X.ppl.filter(p=>!p.staff&&p.st!=='leave').length; if(cust<N()&&X.line.length<4) arrive(); }
  for(const p of X.ppl){ if(!p.rig){ if(p.path) continue; if(!p.staff) continue; continue; }
    const was=p.path||p.spd>0; if(p.staff==='cash') cashier(p,dt); else if(p.staff) barista(p,dt); else customer(p,dt);
    let ch=walk(p,dt)||was||/down|up/.test(p.st);
    if(!p.path&&p.tth!=null){ const d=wrap(p.tth-p.th); if(Math.abs(d)>.01){ p.th=wrap(p.th+clamp(d*Math.min(1,dt*7),-dt*4,dt*4)); ch=true; if(Math.abs(d)>.25&&!p.sit) p.ph+=dt*4; } }
    const L=p.tl||[0,0], k=1-Math.exp(-dt*5.5); for(let i=0;i<2;i++){ const d=(L[i]-p.look[i])*k; p.look[i]+=d; if(Math.abs(d)>.001) ch=true; } p.lean+=(p.tlean-p.lean)*k;
    if(armTick(p.L,dt)|armTick(p.R,dt)) ch=true; p.stale+=dt*(ch?(p.staff||p.path?3:2):.35); if(ch) p.ch=true; put(p); if(ch) mv=true;
    if(p.bub){ p.bubT-=dt; p.bub.position.y=eyeOf(p)+.28; if(p.bubT<=0){ bubble(p,null); mv=true; } } }
  /* posing costs 1 to 2 ms a person: the ones who wait longest first */
  const due=X.ppl.filter(p=>p.rig&&(p.ch||p.stale>.5)).sort((a,b)=>b.stale-a.stale).slice(0,gfx('ppl')>1?4:3); for(const p of due){ try{ poseIt(p); phonePut(p); }catch(e){ console.warn('shop pose',e); } p.ch=false; }
  for(let i=X.ppl.length-1;i>=0;i--) if(X.ppl[i].gone){ const p=X.ppl[i]; X.line.leave(p.id); unbody(p); X.ppl.splice(i,1); mv=true; }
  if(X.dirty){ X.dirty=false; mv=true; } return mv; }

/* ====================================================================================================================
   you: the line, the menu, picking up */
const css=document.createElement('style'); css.textContent=`#shopMenu{position:fixed;left:50%;bottom:calc(var(--sb,10px) + 4px);transform:translateX(-50%);z-index:60;width:min(620px,94vw);max-height:min(62vh,560px);overflow:auto;display:none;box-sizing:border-box;padding:16px;border-radius:18px;background:rgba(24,22,24,.94);color:#fbf6ee;font:500 15px/1.35 system-ui,sans-serif;box-shadow:0 18px 50px rgba(0,0,0,.5);touch-action:pan-y}
#shopMenu .hd{display:flex;align-items:center;gap:10px;margin:0 2px 12px}#shopMenu .hd b{flex:1;font:700 19px Georgia,serif}
#shopMenu .gr{display:grid;grid-template-columns:repeat(auto-fill,minmax(138px,1fr));gap:9px}
#shopMenu button{font:600 15px system-ui,sans-serif;color:#fbf6ee;background:#3a3436;border:2px solid transparent;border-radius:12px;padding:11px 10px;min-height:52px;display:flex;align-items:center;gap:9px;text-align:left;cursor:pointer;touch-action:manipulation}
#shopMenu button.on{border-color:#f0b767;background:#54484a}#shopMenu button .e{font-size:24px;line-height:1}#shopMenu button i{width:22px;height:22px;border-radius:50%;flex:none;box-shadow:inset 0 -3px 5px rgba(0,0,0,.18)}#shopMenu .hd button{padding:7px 13px;min-height:40px}
@media(max-width:600px){#shopMenu{padding:11px}#shopMenu .hd{margin-bottom:8px}#shopMenu .hd b{font-size:17px}#shopMenu .gr{grid-template-columns:1fr 1fr;gap:6px}#shopMenu button{font-size:13.5px;line-height:1.2;padding:6px 8px;min-height:44px;gap:7px}#shopMenu button .e{font-size:20px}}
#shopChip{position:fixed;left:12px;bottom:calc(var(--sb,10px) + var(--ctl-h,120px) + var(--gap,10px));z-index:32;display:none;align-items:center;gap:7px;padding:6px 7px 6px 12px;border-radius:14px;background:rgba(20,24,32,.88);color:#fff;font:600 14px system-ui,sans-serif;box-shadow:0 3px 10px rgba(0,0,0,.4)}
#shopChip span{max-width:34vw;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#shopChip button{font:600 14px system-ui,sans-serif;min-height:40px;min-width:44px;padding:0 12px;border:0;border-radius:10px;background:#3b4453;color:#fff;touch-action:manipulation}
@media(max-width:600px){#shopChip span{display:none}#shopChip{padding:6px 7px}}`; document.head.appendChild(css);
const box=document.createElement('div'); box.id='shopMenu'; const chip=document.createElement('div'); chip.id='shopChip'; document.body.append(box,chip);
for(const e of [box,chip]) for(const n of ['pointerdown','touchstart','wheel']) e.addEventListener(n,ev=>ev.stopPropagation(),{passive:true});
const MN={on:false,cells:[],i:0,back:null,keys:{}};
const hexs=c=>'#'+c.toString(16).padStart(6,'0');
function show(title,list,back){ box.textContent=''; const hd=document.createElement('div'); hd.className='hd'; const b=document.createElement('b'); b.textContent=title; hd.append(b); const x=document.createElement('button'); x.textContent=back?'Back':'Never mind'; x.onclick=()=>{ back?back():cancel(); }; hd.append(x);
  const g=document.createElement('div'); g.className='gr'; MN.cells=list.map((o,i)=>{ const e=document.createElement('button'); if(o.dot!=null){ const d=document.createElement('i'); d.style.background=hexs(o.dot); e.append(d); } else if(o.e){ const s=document.createElement('span'); s.className='e'; s.textContent=o.e; e.append(s); } e.append(document.createTextNode(o.t)); e.onclick=()=>{ MN.i=i; o.f(); }; g.append(e); return e; }); MN.cells.push(x); box.append(hd,g); box.style.display='block'; box.scrollTop=0; MN.on=true; mark(0); }
function mark(i){ MN.i=clamp(i,0,MN.cells.length-1); MN.cells.forEach((e,k)=>e.classList.toggle('on',k===MN.i)); const e=MN.cells[MN.i]; if(e&&e.scrollIntoView) e.scrollIntoView({block:'nearest'}); }
function menu(on){ if(!on){ box.style.display='none'; MN.on=false; return; } const L=C.MENU[X.shop]; show('What would you like?',L.map(m=>({t:m.n,e:m.i,f:()=>choose(m)}))); }
function choose(m){ X.my.tap=.9; const again=()=>menu(true);
  if(m.ask==='size') show(m.n+': what size?',C.SIZES.map((t,i)=>({t,e:m.i,f:()=>order(C.make(X.shop,m.id,{size:i}))})),again);
  else if(m.ask==='flavor') flavor(m,[]); else order(C.make(X.shop,m.id)); }
function flavor(m,got){ show(m.n+': '+(m.scoops>1?(got.length?'and the second scoop?':'first scoop?'):'which flavor?'),C.FLAVORS.map((f,i)=>({t:f.n,dot:f.c,f:()=>{ X.my.tap=.6; const g=got.concat(i); if(g.length<m.scoops) flavor(m,g); else order(C.make(X.shop,m.id,{flav:g})); }})),()=>got.length?flavor(m,[]):menu(true)); }
function order(it){ menu(false); const my=X.my; X.tk.push({who:'me',it}); my.it=it; my.st='made'; my.tap=1.1; X.line.leave('me'); X.cash.with=null; X.cash.linger=2; snd('beep',X.G.reg[0],X.G.cv); say(X.cash,'One '+C.label(it)+', '+pick(['coming right up!','you got it!','no problem!']),'me'); dirty=true; }
function cancel(){ menu(false); if(!X) return; X.my.st=''; X.my.no=6; X.cash.with=null; X.line.leave('me'); say(X.cash,'No problem, take your time.','me'); }
/* steering, gas and brake move round the menu while your feet stay put; Enter takes it */
function keysTick(){ const H=window.CTRL&&CTRL.held; if(!H) return; const cols=(()=>{ const y=MN.cells[0]&&MN.cells[0].offsetTop; let n=0; for(const e of MN.cells.slice(0,-1)) if(e.offsetTop===y) n++; return Math.max(1,n); })();
  for(const [k,d] of [['steerL',-1],['steerR',1],['gas',-cols],['brake',cols]]){ const h=H(k); if(h&&!MN.keys[k]) mark(MN.i+d); MN.keys[k]=h; } }
function mine(dt,me,rec){ const G=X.G, my=X.my, q=X.P.uv(me.x,me.y), u=q[0], v=q[1]; X.me={u,v,eye:me.eye,hdg:me.hdg}; if(my.no>0) my.no-=dt;
  const lane=Math.abs(u-G.reg[0])<.95&&v>G.cv-(X.line.length>1?4.4:2.3)&&v<G.cv+.1, near=lane&&v>G.cv-1.75; let hud='', btn=null;
  if(my.st==='menu'){ keysTick(); X.cash.with='me'; return {hud:'',buttons:[]}; }
  if(my.st==='made') return {hud:'Your '+C.label(my.it)+' is being made. Wait at the pick-up end.'};
  if(my.st==='ready'){ const at=G.pick[my.spot], d=hyp(at[0]-u,at[1]-v), k={t:'Pick up',go:true,f:take}; return d<1.6?{hud:'Your '+C.label(my.it)+' is ready.',buttons:[k]}:{hud:'Your '+C.label(my.it)+' is ready at the pick-up end.'}; }
  const inL=X.line.pos('me')>=0;
  if(lane&&!inL&&!HOLD.it&&!(my.no>0)){ X.line.join('me'); my.t=0; my.hi=false; } else if(inL&&!lane){ my.t+=dt; if(my.t>1.1){ X.line.leave('me'); if(X.cash.with==='me') X.cash.with=null; } } else my.t=0;
  if(HOLD.it&&near) return {hud:'One at a time: finish your '+HOLD.it.m.n.toLowerCase()+' first.'};
  const i=X.line.pos('me'); if(i<0) return near&&my.no>0?{hud:'',buttons:[{t:'Order',go:true,f:()=>{ my.no=0; }}]}:null;
  if(i>0||X.cash.with&&X.cash.with!=='me') return {hud:i>0?'In line: '+i+(i===1?' person':' people')+' ahead of you.':'You\'re next.'};
  if(near&&X.cash.rig){ X.cash.with='me'; if(!my.hi){ my.hi=true; say(X.cash,pick(HI),'me'); } return {hud:'',buttons:[{t:'Order',go:true,f:startOrder}]}; }
  return {hud:'Step up to the counter to order.'}; }
function startOrder(){ if(!X||X.my.st) return false; X.my.st='menu'; MN.keys={steerL:true,steerR:true,gas:true,brake:true}; menu(true); return true; }
function take(){ if(!X||X.my.st!=='ready') return false; const s=X.my.spot; if(X.bar.rig){ X.bar.tl=null; } clearSpot(s); HOLD.set(X.my.it); X.my={st:'',t:0,no:4}; snd('cup',X.G.pick[0][0],X.G.cv); dirty=true; return true; }

/* ====================================================================================================================
   what you carry */
const HOLD={it:null,mesh:null,fp:null,sip:0,cab:null,cup:null,
  set(it){ this.it=it; this.sip=0; this.re=true; this.cab=null; if(!it) clearAll(); chipDraw(); dirty=true; }};
const freeMesh=m=>{ if(m){ if(m.parent) m.parent.remove(m); m.traverse(o=>{ if(o.geometry) o.geometry.dispose(); }); } };
function clearAll(){ freeMesh(HOLD.mesh); freeMesh(HOLD.cup); HOLD.mesh=HOLD.cup=null; HOLD.cab=null; if(HOLD.fp) HOLD.fp.group.visible=false; }
const eats=it=>it.hold!=='cup';
function chipDraw(){ const it=HOLD.it; chip.style.display=it&&mode==='walk'?'flex':'none'; if(!it) return; const k=it.m.i+it.m.n; if(chip.dataset.k===k) return; chip.dataset.k=k; chip.textContent=''; const s=document.createElement('span'); s.textContent=it.m.i+' '+it.m.n; const b=(t,f,l)=>{ const e=document.createElement('button'); e.textContent=t; e.setAttribute('aria-label',l||t); e.onclick=()=>{ e.blur(); f(); }; return e; }; chip.append(s,b(eats(it)?'Eat':'Sip',sip),b('🗑',toss,'Throw away')); }
function sip(){ const it=HOLD.it; if(!it||HOLD.sip>0) return false; if(mode!=='walk'&&mode!=='car') return false; HOLD.sip=mode==='car'?.7:1.7; HOLD.took=false; dirty=true; return true; }
function toss(){ if(!HOLD.it) return false; const n=HOLD.it.m.n.toLowerCase(); HOLD.set(null); if(typeof toast==='function') toast('Threw away your '+n+'.',1800); return true; }
function sipTick(dt){ if(!(HOLD.sip>0)) return false; HOLD.sip-=dt; if(!HOLD.took&&HOLD.sip<.75){ HOLD.took=true; const it=HOLD.it; it.left=Math.max(0,it.left-1/(it.hold==='cup'?6+it.size*2:5)); HOLD.re=true; const P=window.PLAY; if(P&&P.noise) try{ eats(it)?P.noise(.12,.1,1900,1):P.noise(.32,.07,2600,2); }catch(e){} }
  if(HOLD.sip<=0){ HOLD.sip=0; if(HOLD.it.left<.02){ const n=HOLD.it.m.n.toLowerCase(); HOLD.set(null); if(typeof toast==='function') toast('That was the last of your '+n+'.',2200); } } return true; }
/* 0 at rest, 1 at your mouth */
const sipK=()=>HOLD.sip>0?ease(Math.min((1.7-HOLD.sip)/.5,HOLD.sip/.45)):0;
const mark13=(g,near)=>g.traverse(o=>{ if(!o.isMesh) return; o.frustumCulled=false; o.renderOrder=/clear|glass/.test(o.name)?14:13; if(near){ o.onBeforeRender=WALK.nearOn; o.onAfterRender=WALK.nearOff; } });
function handMesh(){ if(HOLD.re||!HOLD.mesh){ freeMesh(HOLD.mesh); HOLD.mesh=SHOPFIT.item(HOLD.it); mark13(HOLD.mesh,true); HOLD.re=false; } return HOLD.mesh; }
let lastSt='';
function carryTick(dt){ const it=HOLD.it; if(!it){ if(HOLD.fp&&HOLD.fp.group.visible){ HOLD.fp.group.visible=false; return true; } return false; }
  chipDraw(); let mv=sipTick(dt); if(!HOLD.it) return true;
  if(mode==='car') return inCar()||mv; if(mode!=='walk'){ if(HOLD.fp) HOLD.fp.group.visible=false; if(HOLD.mesh) HOLD.mesh.visible=false; return mv; }
  if(HOLD.cup){ freeMesh(HOLD.cup); HOLD.cup=null; } HOLD.cab=null;
  const W=WALK.state, who=WALK.person, m=handMesh(), U=m.userData, k=sipK(), a=k*tilt(it), wet=W.medium==='swim', busy=window.PLAY&&PLAY.busy&&PLAY.busy(), body=who.visible, bob=Math.min(1,Math.abs(W.gv||0)/1.6), t=performance.now()/1000;
  const st=(body?'b':'f')+(wet||busy?'x':''); if(st!==lastSt){ lastSt=st; mv=true; }
  if(wet||busy){ m.visible=false; if(HOLD.fp) HOLD.fp.group.visible=false; return mv; }
  if(body){ if(HOLD.fp) HOLD.fp.group.visible=false; const J=who.userData, h=J&&J.fig?1.78*J.fig.scale.x*(J.met?J.met.h/1.78:1):1.75, d=U.top-U.gy;
    const at=[mix(.25,.02,k),mix(h*.585+.012*bob*Math.sin((W.phase||0)*2),h*.925-.085-Math.cos(a)*d,k),mix(-.31,-.15-Math.sin(a)*d,k)], al=[0,Math.cos(a),Math.sin(a)], g=PEOPLE.arm(who,'R',{at,along:al,r:U.r}); if(m.parent!==who) who.add(m); m.visible=!!g; if(g) setHeld(m,g,al); return mv; }
  /* first person: your own arm at the camera */
  if(!HOLD.fp){ HOLD.fp=PEOPLE.fpArms(); HOLD.fp.group.renderOrder=13; scene.add(HOLD.fp.group); HOLD.fp.L.show(false); mv=true; }
  const G=HOLD.fp.group, sc=who.scale.x, w=(W.phase||0), d=U.top-U.gy; G.visible=true; G.position.copy(camera.position); G.quaternion.copy(camera.quaternion); G.scale.setScalar(sc); G.updateMatrixWorld(true);
  const at=[mix(.115+.006*bob*Math.sin(w),.01,k),mix(-.155+.008*bob*Math.cos(w*2)+.0015*Math.sin(t*1.6),-.115-Math.cos(a)*d,k),mix(-.43,-.17-Math.sin(a)*d,k)], al=[mix(-.05,0,k),Math.cos(a),Math.sin(a)];
  HOLD.fp.L.set([-.3,-.95,.15]); const g=HOLD.fp.R.grip(at,al,[-1,0,-.35],[.42,-.62,-.05],U.r,PEOPLE.cupFold(U.r)); HOLD.fp.rig.traverse(o=>{ if(o.isMesh&&o.onBeforeRender!==WALK.nearOn){ o.onBeforeRender=WALK.nearOn; o.onAfterRender=WALK.nearOff; } if(o.isMesh) o.renderOrder=12; });
  if(m.parent!==G) G.add(m); m.visible=!!g; if(g) setHeld(m,g,al); return mv; }

/* ---------- in the car ---------- the cup holders of each cabin, [x, z, how far the cup sinks] in the cabin's metres (js/enh/cockpit.js),
   measured from above; the height is found by feeling down. Most wells are only painted, so the cup is let down through the panel; the
   Model Y's and Raptor's are real. A car that isn't here has none in reach: you keep hold of it. */
const XPH=[[.056,-.2,.045],[-.056,-.2,.045]], EXH=[[0,-.464,.045],[0,-.364,.045]], EPH=[[.055,-.255,.045],[.055,-.17,.045]];
const HOLDERS={ explorer:EXH, explorerxlt:EXH, explorerphoto:EPH, golfcart:EPH, raptor:[[.072,-.208,-.02],[-.078,-.208,-.02]], escalade:[[.092,-.5,.035],[.091,-.405,.035]],
  navi23:[[.064,-.105,.045],[-.064,-.105,.045]], modely:[[.046,-.1,0],[-.046,-.1,0]], modelx:[[.07,-.235,.03],[-.07,-.225,.03]], expedition:XPH, snowplow:XPH };
const meshes=G=>{ let n=0; G.traverse(o=>{ if(o.isMesh&&o.parent&&o.parent.name!=='shopCup') n++; }); return n; };
let told=null;
function inCar(){ if(HOLD.fp) HOLD.fp.group.visible=false; if(HOLD.mesh) HOLD.mesh.visible=false; const K=window.COCKPIT, cab=K&&K.cab; if(!cab||!cab.G) return false; hookTap();
  if(cab===HOLD.cab&&!HOLD.re){ if(!HOLD.cup||(HOLD.tk=(HOLD.tk||0)+1)%30) return false; const k=meshes(cab.G); if(k===HOLD.mn) return false; }   /* the cabin's own file came in: feel for the holder again */
 
  const first=cab!==HOLD.cab; HOLD.cab=cab; HOLD.re=false; freeMesh(HOLD.cup); HOLD.cup=null; const L=C.fits(HOLD.it)&&HOLDERS[cab.key], n=HOLD.it.m.n.toLowerCase();
  if(L){ const [x,z]=L[0], y=well(cab,x,z)-L[0][2]; HOLD.mn=meshes(cab.G); const m=HOLD.cup=SHOPFIT.item(HOLD.it); m.position.set(x,y,z); m.rotation.y=.5; m.name='shopCup'; m.traverse(o=>{ if(o.isMesh){ o.renderOrder=/clear/.test(o.name)?6:4; } }); cab.G.add(m); }
  if(first&&told!==HOLD.it){ told=HOLD.it; if(typeof toast==='function') toast(L?'Your '+n+' is in the cup holder.':C.fits(HOLD.it)?'No cup holder in here: you keep hold of your '+n+'.':'You keep hold of your '+n+'.',2600); }
  dirty=true; return true; }
/* the floor of the holder: the highest thing under the cup's middle */
function well(cab,x,z){ cab.G.updateWorldMatrix(true,true); const o=cab.G.localToWorld(new THREE.Vector3(x,1.25,z)), b=cab.G.localToWorld(new THREE.Vector3(x,0,z)), R=new THREE.Raycaster(o,b.sub(o).normalize()), h=R.intersectObject(cab.G,true).find(q=>q.object.visible&&q.object.name!=='shopCup'); return h?cab.G.worldToLocal(h.point.clone()).y+.002:.6; }

/* ---------- plugged in ---------- */
PLAY.register({
  step(dt,rec,me){ const c=window.INTERIOR&&INTERIOR.cur(), P=c&&c.P; if(X&&(!P||X.P!==P)) close(); if(!X&&P&&P.shop&&P.shop.root&&window.PEOPLE&&PEOPLE.act) open(P);
    if(!X) return null; if(!me||!rec||rec.key!==X.P.rec.key){ X.me=null; if(X.my.st==='menu') cancel(); return null; } return mine(dt,me,rec); },
  act(){ if(!X) return false; if(MN.on){ const e=MN.cells[MN.i]; if(e) e.click(); return true; } if(X.my.st==='ready'&&X.me&&hyp(X.G.pick[X.my.spot][0]-X.me.u,X.G.pick[X.my.spot][1]-X.me.v)<1.6) return take(); if(X.cash&&X.cash.with==='me'&&!X.my.st) return startOrder(); return false; },
  locked:()=>!!X&&X.my.st==='menu',
  drop:close, leave:close,
  blocks(rec,a,b){ if(!X||rec.key!==X.P.rec.key) return false; const r=rec, uv=q=>X.P.uv((q[1]-r.cx)*r.kx,(q[0]-r.cy)*r.ky), p=uv(a), q=uv(b); for(const o of X.ppl){ if(!o.rig||o.staff||o.v<1.4||o.ghost) continue; const d1=hyp(o.u-q[0],o.v-q[1]); if(d1<.42&&d1<hyp(o.u-p[0],o.v-p[1])) return 'Excuse me: walk round them'; } return false; }});
FRAME_HOOKS.push(function shopFrame(dt){ let mv=false; dt=Math.min(dt||.016,.05); if(X&&mode==='walk') try{ mv=tick(dt); }catch(e){ console.warn('shop',e); } try{ mv=carryTick(dt)||mv; }catch(e){ console.warn('carry',e); } return mv; });
const pm=window.onModeChange; window.onModeChange=(m,was)=>{ if(pm) pm(m,was); chip.dataset.k=''; chipDraw(); if(HOLD.it&&m!=='walk'&&HOLD.sip>0) HOLD.sip=0; if(m==='car') told=null; };
/* tap the cup in the holder: a sip */
function hookTap(){ const K=window.COCKPIT; if(!K||!K.tapKey||K.tapKey.shop) return; const f=K.tapKey, g=function(e){ try{ if(HOLD.cup&&K.cab&&mode==='car'&&e&&e.clientX!=null){ const r=new THREE.Raycaster(), cam=K.cab.cam; cam.updateMatrixWorld(); r.setFromCamera(new THREE.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),cam); if(r.intersectObject(HOLD.cup,true).length){ sip(); return true; } } }catch(err){} return f.apply(this,arguments); }; g.shop=true; K.tapKey=g; }
window.SHOPS={at:(x,y,d)=>{ if(!X) return false; const q=X.P.uv(x,y); return X.ppl.some(p=>p.rig&&!p.staff&&hyp(p.u-q[0],p.v-q[1])<d); },
  holding:()=>HOLD.it, give:it=>HOLD.set(it), sip, toss, state:()=>X, HOLD, HOLDERS, hookTap, well};
})();
