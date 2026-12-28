/* You at a table where you order at the counter (owner 2026-12-23: "the person should be able to sit and eat their food in the restaurant (for
   fast food restaurants where you order in line at the counter)"): fast food, coffee and ice cream. "For here" puts your order on a tray that
   you carry in both hands; at any free table you sit down, it stands in front of you, and you eat and drink from it. What is left comes along
   when you get up; the tray goes on the bin, or stays behind when you walk out (the food is in your bag then).
   What you bought stays in CARRY.list all the time, so a refresh loses nothing. Sitting itself is lent by js/enh/barlife.js, the shop is
   js/enh/shops.js, the tray in your hands js/enh/carry.js, the tray itself SHOPFAST.tray.
   window.SHOPSEAT = {sitting, sit, eat, up} */
(()=>{
'use strict';
const C=window.SHOPCORE, K=window.SHOPS&&SHOPS.kit, B=window.BARLIFE&&BARLIFE.kit; if(!K||!B||!window.CARRY) return;
const {beside,snd,hyp}=K, {kill,low}=B, isFood=i=>!C.fits(i), sameT=(a,b)=>a.t[0]===b.t[0]&&a.t[1]===b.t[1];
let X=null, G=null;
const open=x=>{ X=x; G=x.G; X.mw={me:true,seat:null,on:[],go:[],item:null}; }, sitting=()=>!!(X&&X.mw&&X.mw.seat);
/* the nearest free chair at a table nobody else sits at */
function nearSeat(){ const m=X.me; let b=null, bd=.95; if(m) for(const s of G.seats){ if(s.by||G.seats.some(q=>q!==s&&q.by&&sameT(q,s))) continue; const q=beside(s), d=Math.min(hyp(m.u-s.u,m.v-s.v),hyp(m.u-q[0],m.v-q[1])+.1); if(d<bd){ bd=d; b=s; } } return b; }
/* the trash can of any shop (js/enh/storelife.js asks too): its button when you stand at it with something for it, else which way it is */
const rid=()=>CARRY.tray()||CARRY.trash().length>0, food=()=>CARRY.list.some(i=>!i.trash);
const binOf=x=>x&&x.me&&x.G.bin&&rid()&&hyp(x.me.u-x.G.bin[2],x.me.v-x.G.bin[3])<1.5?{t:CARRY.trash().length?'Throw your trash away':'Put your tray away',go:true,f:()=>CARRY.litter()}:null;
const where=x=>{ if(!x||!x.me||!x.G.bin||!rid()) return ''; const m=x.me, P=x.P, a=Math.sin(m.hdg), c=Math.cos(m.hdg), p=P.xy(m.u,m.v), q=P.xy(x.G.bin[2],x.G.bin[3]), dx=q[0]-p[0], dy=q[1]-p[1], r=dx*c-dy*a, f=dx*a+dy*c;   /* hdg is in radians */ return 'The trash can is '+(Math.abs(r)>Math.abs(f)?(r>0?'to your right.':'to your left.'):f>0?'ahead of you.':'behind you.'); };
/* what stands in front of you: the tray, or the things themselves; not what is in your hand, and a cone never lies down */
function lay(){ const w=X.mw, s=w.seat; kill(w.table); w.table=null; X.dirty=true; if(!s||!w.laid) return; const its=CARRY.list.filter(i=>i!==w.item&&i.hold!=='cone'), bare=!CARRY.tray(); if(bare&&!its.length) return;
  const D=hyp(s.t[0]-s.u,s.t[1]-s.v), f=s.t[2]>.6?Math.max(.38,Math.min(.46,D-.12)):D, m=w.table=SHOPFAST.tray(CARRY.slots().filter(i=>i.hold!=='cone'),G.pal,bare,its); m.position.set(s.u+s.d[0]*f,s.t[2]+.002,-(s.v+s.d[1]*f)); m.rotation.y=Math.atan2(-s.d[0],s.d[1]); m.traverse(o=>{ if(o.isMesh) o.frustumCulled=false; }); X.root.add(m); }
function sit(){ const s=!sitting()&&nearSeat(); if(!s||X.my.st==='menu') return false; X.line.leave('me'); if(X.cash.with==='me') X.cash.with=null; const w=X.mw={me:true,seat:null,on:[],go:[],item:null,out:beside(s),laid:false}; B.use(X); if(!B.sitDown(s)) return false; CARRY.at(it=>eat(it)); if(!CARRY.tray()) CARRY.slots(true); return !!w.seat; }
function up(){ const w=X.mw; if(!w.seat||w.up||w.k<1||w.item) return false; w.up=true; return true; }
/* the next bite or sip: what you ask for, else more of the same, else food before drinks */
const next=f=>{ const w=X.mw, L=CARRY.list.filter(i=>i.left>.03&&(f==null||isFood(i)===f)); return L.includes(w.last)?w.last:L.find(isFood)||L[0]||null; };
function eat(it){ if(!sitting()) return false; const w=X.mw; if(w.k<1||w.up||w.item) return true; it=it&&it.hold?it:next(); if(!it) return true;
  if(!CARRY.taste(it,false,()=>{ w.item=null; if(it.left<.04){ CARRY.finish(it); toast('That was the last of your '+low(it)+'.',2200); } if(X&&X.mw===w) lay(); })) return true; w.last=w.item=it; lay(); return true; }
/* every frame in your seat */
function mine(dt,me,rec){ const w=X.mw, my=X.my; B.seated(dt,me,rec); const on=!!w.seat&&w.k>.45; if(on!==w.laid){ w.laid=on; CARRY.table(on); lay(); if(on&&CARRY.list.length) snd('cup',X.me.u,X.me.v); }
  if(!w.seat){ CARRY.at(null); if(CARRY.tray()&&!food()&&!G.bin){ CARRY.tray(false); CARRY.litter(true); } return null; }
  if(w.k<1) return {hud:'',buttons:[]}; const f=next(true), d=next(false), b=[]; if(f) b.push({t:'Eat '+low(f),i:f.m.i,s:'Eat',it:f,go:true,f:()=>eat(f)}); if(d) b.push({t:'Sip '+low(d),i:d.m.i,s:'Sip',it:d,go:!f,f:()=>eat(d)}); b.push({t:'Get up',i:'🚶',go:!f&&!d,f:up});
  return {hud:my.st==='made'?'Your order is being made.':my.st==='ready'?'Your order is ready at the pick-up end.':'',buttons:b,eat}; }
/* on your feet: r = what the counter has to say */
function near(r){ if(X.my.st==='menu') return r; const has=r&&r.buttons&&r.buttons.some(q=>q.go), b=(r&&r.buttons||[]).slice(), bin=binOf(X), s=nearSeat(); if(bin) b.push(Object.assign(bin,{go:!has})); if(s) b.push({t:'Sit down',go:!has&&!bin,f:sit});
  let hud=r&&r.hud||''; if(!hud&&!b.length) hud=CARRY.tray()&&food()?'Take any free table.':where(X); return hud||b.length?{hud,buttons:b}:r; }
const act=()=>sitting()?X.mw.k<1?true:next()?eat():up()||true:X.me&&(binOf(X)?CARRY.litter():!!nearSeat()&&sit());
/* you walked out with the tray */
function left(){ if(X&&CARRY.tray()){ CARRY.tray(false); CARRY.litter(true); toast(CARRY.list.length?'You left the tray. Your food comes along.':'You left the tray.',2200); } }
function close(){ if(!X) return; const w=X.mw, W=WALK.state; if(w.seat){ w.seat.by=null; w.seat=null; W.sitY=0; W.sit=null; W.posed=true; } CARRY.table(false); CARRY.at(null); CARRY.tray(false); kill(w.table); B.use(null); X=G=null; }
K.flows.seat={open,sitting,mine,near,act,left,close};
window.SHOPSEAT={sitting,bin:binOf,near:(u,v,r)=>!!(X&&X.me&&hyp(X.me.u-u,X.me.v-v)<r),where,sit:()=>!!X&&sit(),eat:it=>eat(it),up:()=>sitting()&&up()};
})();
