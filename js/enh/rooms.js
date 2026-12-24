/* Multiplayer (owner 2026-12-23: "off by default, but can be turned on ... a popup if someone else joins, even if you are not in
   multiplayer mode"): private rooms, joined with a code or a link. This file is the line to the server (rooms/README.md), the
   ⚙️ Friends tab and the pop-up; js/enh/friends.js draws the others.
   - Off until you switch it on. A refresh keeps you in the room (sessionStorage 'ydMpIn'); opening the game anew starts off.
   - What friends get: nickname, look, vehicle, where you are. Nothing is sent while you are alone in the room, and nothing is kept.
   - In a room everybody moves at real speed (game.js setSpeedScale, walk.js worldK).
   - The pop-up: with multiplayer off, the game listens to the rooms you have been in ('ydRooms', the last 3); it sends nothing.
     Never been in a room, or "Tell me" off: no contact with the server at all.
   window.MULTI = {on, code, players, enter(code), leave(), goTo(id), track(), clean(code)} */
(()=>{
'use strict';
const LIVE='wss://explorer3d-rooms.sfailla.workers.dev';                                             /* the server's address, wss://…; empty = not online yet, and the Friends tab stays hidden */
const LOCAL=/^(localhost|127\.0\.0\.1)$/.test(location.hostname), SERVER=LOCAL?'ws://localhost:8787':LIVE;
const ABC='ABCDEFGHJKLMNPQRSTUVWXYZ23456789', $=id=>document.getElementById(id), rad=d=>d*Math.PI/180;
const ls=(k,v)=>{ try{ if(v===undefined) return localStorage.getItem(k); if(v===null) localStorage.removeItem(k); else localStorage.setItem(k,v); }catch(e){} return null; };
const ss=(k,v)=>{ try{ if(v===undefined) return sessionStorage.getItem(k); if(v===null) sessionStorage.removeItem(k); else sessionStorage.setItem(k,v); }catch(e){} return null; };
const rnd=n=>{ const a=crypto.getRandomValues(new Uint8Array(n)); return Array.from(a,q=>ABC[q%32]).join(''); };
/* what somebody typed or pasted -> a code, or null (a whole link works too) */
function clean(s){ s=String(s||''); const m=/#room=([\w-]+)/.exec(s); s=(m?m[1]:s).toUpperCase().replace(/[^A-Z0-9]/g,''); return s.length===8&&[...s].every(c=>ABC.includes(c))?s:null; }
const pretty=c=>c.slice(0,4)+'-'+c.slice(4);

/* ---------- where a friend is, between the messages ----------
   Messages come unevenly, so they are shown a moment late: there is nearly always one before and one after. Each carries the sender's own
   clock; the quickest ones tell how far that clock is from ours. Past the last message the friend carries on for a moment, then stands. */
function track(){ const L=[]; let off=null, gap=120, lastAt=0, lag=0, seen=0;
  const turn=(a,b,k)=>a+(((b-a)%360+540)%360-180)*k;
  return {
    add(p,now){ const d=now-p[0]; if(L.length&&p[0]<=L[L.length-1][0]){ if(L[L.length-1][0]-p[0]<5000) return; L.length=0; off=null; }      /* late: skip it; a new clock (they reloaded): begin again */
      off=off===null||d<off?d:off+(d-off)*.003; if(L.length){ const g=p[0]-L[L.length-1][0]; if(g<1500) gap+=(g-gap)*.2; } L.push(p); if(L.length>12) L.shift(); lastAt=now; },
    age:now=>now-lastAt, last:()=>L[L.length-1]||null,
    at(now){ if(!L.length) return null; const want=Math.max(150,Math.min(700,gap*1.6)), most=(now-seen)*.12; lag=!seen||now-seen>1000?want:lag+Math.max(-most,Math.min(most,want-lag)); seen=now;      /* the delay itself changes gently, or they would twitch */
      const t=now-off-lag; let i=L.length-1; while(i>0&&L[i][0]>t) i--;
      const a=L[i], b=L[i+1], o=p=>({lat:p[1],lng:p[2],hdg:p[3],v:p[4],steer:p[5],mode:p[6],floor:p[7]});
      if(t<=a[0]) return o(a);
      if(b){ const far=Math.hypot((b[1]-a[1])*111320,(b[2]-a[2])*111320*Math.cos(rad(a[1]))); if(far>80&&far/((b[0]-a[0])/1000)>120) return o(b);      /* they jumped (teleport): no sliding across the map */
        const k=(t-a[0])/(b[0]-a[0]), q=o(k<.5?a:b); q.lat=a[1]+(b[1]-a[1])*k; q.lng=a[2]+(b[2]-a[2])*k; q.hdg=turn(a[3],b[3],k); q.v=a[4]+(b[4]-a[4])*k; q.steer=a[5]+(b[5]-a[5])*k; return q; }
      const q=o(a), s=Math.min(.5,(t-a[0])/1000), c=q.mode===0||q.mode===2?1:0, m=q.v*s*c, h=rad(q.hdg); q.lat+=Math.cos(h)*m/111320; q.lng+=Math.sin(h)*m/(111320*Math.cos(rad(q.lat))); if(t-a[0]>700) q.v=0; return q; } }; }

const P=new Map();                                          /* id -> {id, n, car, col, look, park, away, tr} */
const M=window.MULTI={get on(){ return !!code; },get code(){ return code; },get state(){ return state; },get id(){ return id; },nudge:()=>{ lastT=0; lastS=''; pump.h=0; },players:P,SERVER,enter,leave,goTo,track,clean,settings:open};
let code=null, state='off', sock=null, tries=0, timer=0, me='', heard=0, lastS='', lastT=0, why='', id=0;
if(!SERVER||typeof WebSocket==='undefined'){ hideTab(); return; }
function hideTab(){ const g=document.querySelector('#settings .setGrp[data-tab="Friends"]'), b=document.querySelector('#setTabs button[data-tab="Friends"]'); if(b){ if(b.classList.contains('on')&&b.parentNode.firstChild!==b) b.parentNode.firstChild.click(); b.remove(); } if(g) g.remove(); }
const say=(m,ms)=>{ if(typeof toast==='function') toast(m,ms||2600); };
const far=m=>{ const mi=m/1609.344; return mi<.1?Math.round(m*3.281/50)*50+' ft':(mi<10?mi.toFixed(1):Math.round(mi))+' mi'; };
const MODE={car:0,tractor:0,walk:1,boat:2,glider:3,jet:4};

/* ---------- what I send ---------- */
let nick=ls('ydMpName')||''; if(!nick) nick='Driver '+(10+crypto.getRandomValues(new Uint8Array(1))[0]%90);
function hello(){ const K=window.PEOPLE&&PEOPLE.look?PEOPLE.look():{}, o=window.RIDE&&RIDE.on&&RIDE.own, w=o||mode==='walk'&&window.WALK&&WALK.parkedAt, r6=v=>Math.round(v*1e6)/1e6;
  return JSON.stringify({t:'h',n:nick,car:o?o.key:typeof CARKEY==='string'?CARKEY:'explorer',col:o?o.col:CARSPEC.paint,away:document.hidden,
    look:{fem:K.model==='female',h:K.height,skin:K.skin,hair:K.hair,top:K.top,jeans:K.pants,st:K.hairStyle,beard:K.beard,hat:K.hat,hatC:K.hatC,gl:K.glasses},
    park:w&&isFinite(w.lat)&&isFinite(w.lng)?[r6(w.lat),r6(w.lng),Math.round(w.hdg||0)]:null}); }
let floor=0, floorT=0;
function myFloor(now){ if(now-floorT<300) return floor; floorT=now; const f=mode==='walk'&&window.WALK&&WALK.spot&&WALK.spot(); return floor=f&&f.in?(f.lvl?2:1):0; }
function where(now){ const md=MODE[mode]===undefined?0:MODE[mode], r=(v,n)=>Math.round(v*n)/n; if(window.RIDE&&RIDE.on) return [r(S.lat,1e7),r(S.lng,1e7),r(((S.hdg%360)+360)%360,10),RIDE.seat,0,5,RIDE.of]; return [r(S.lat,1e7),r(S.lng,1e7),r(((S.hdg%360)+360)%360,10),r(md===1?0:S.v||0,100),r(Math.max(-1,Math.min(1,S.steer||0)),100),md,myFloor(now)]; }
/* how often: 10 a second with a friend near, less from further off, hardly ever while standing still, never when alone */
function every(now){ if(window.RIDE&&RIDE.on) return 1000; let d=1e9; for(const p of P.values()){ const q=p.tr.last(); if(q) d=Math.min(d,dist(q[1],q[2])); else d=0; } return d<500?95:d<2000?240:950; }
const dist=(la,ln)=>Math.hypot((la-S.lat)*111320,(ln-S.lng)*111320*Math.cos(rad(S.lat)));
function pump(){ if(!sock||sock.readyState!==1||!id||typeof S==='undefined') return; const now=performance.now();
  if(now-pump.h>700||!me){ pump.h=now; const h=hello(); if(h!==me){ me=h; sock.send(h); lastT=0; } }
  if(!P.size||document.hidden&&lastT) return;      /* away: only the last place, for somebody who has just come in */
  const w=where(now), k=w.join(), still=k===lastS; if(now-lastT<(still?4000:every(now))) return;
  sock.send(JSON.stringify({t:'s',p:[Math.round(now),...w]})); lastS=k; lastT=now; }
pump.h=0;
document.addEventListener('visibilitychange',()=>{ pump.h=0; pump(); });

/* ---------- the line ---------- */
function url(c,as){ let k=ss('ydMpKey'); if(!k){ k=rnd(24); ss('ydMpKey',k); } return SERVER+'/r/'+c+'?as='+as+(as==='play'?'&key='+k:''); }
function connect(){ clearTimeout(timer); if(!code) return; const c=code; let s; state='wait'; show();
  try{ s=sock=new WebSocket(url(c,'play')); }catch(e){ return again(); }
  id=0; me=''; heard=performance.now();
  s.onmessage=e=>{ if(s!==sock) return; heard=performance.now(); if(e.data==='q') return; let m; try{ m=JSON.parse(e.data); }catch(_){ return; } take(m,heard); };
  s.onclose=e=>{ if(s!==sock) return; sock=null; id=0; if(e.code===4001){ stop('You joined this room from another window'); return; } if(e.code===4003){ stop('That room is full'); return; }
    again(); }; }
function again(){ state='lost'; tries++; for(const p of P.values()) p.gone=p.gone||performance.now(); show(); timer=setTimeout(connect,Math.min(30000,1500*Math.pow(1.7,tries))*(.8+Math.random()*.4)); }
function take(m,now){
  if(m.t==='you'){ id=m.id; tries=0; state='on'; for(const p of P.values()) p.gone=p.gone||now; pump(); show(); }
  else if(m.t==='h'){ let p=P.get(m.id); const isNew=!p||p.n!==m.n; if(!p||p.n!==m.n) P.set(m.id,p={id:m.id,tr:track()}); Object.assign(p,{n:m.n,car:m.car,col:m.col,look:m.look||{},park:m.park,away:m.away,gone:0}); lastT=0;
    if(isNew) say('👋 '+m.n+(now-joinedAt<2500?' is here':' joined')); show(); }
  else if(m.t==='s'){ const p=P.get(m.id); if(p&&Array.isArray(m.p)&&m.p.length===8&&m.p.every(Number.isFinite)) { p.tr.add(m.p,now); crumb(p,m.p); } }
  else if(m.t==='bye'){ const p=P.get(m.id); if(p) p.gone=now; show(); } }
/* gone for a few seconds: a dropped line that came back is not worth a message */
setInterval(()=>{ const now=performance.now(); let ch=false;
  for(const [k,p] of P) if(p.gone&&now-p.gone>(sock&&state==='on'?5000:20000)){ P.delete(k); ch=true; if(code&&state==='on') say('👋 '+p.n+' left'); } if(ch) show();
  if(sock&&sock.readyState===1&&now-heard>60000){ const s=sock; sock=null; id=0; try{ s.close(); }catch(e){} again(); } if($('settings').classList.contains('on')) list(); },1000);
setInterval(()=>{ if(code) pump(); },45);
setInterval(()=>{ for(const s of [sock,...W.values()]) if(s&&s.readyState===1) s.send('p'); },25000);
let joinedAt=0;
function enter(c){ c=clean(c); if(!c) return false; ls('ydMpName',nick); if(code===c) return true; if(code) hangUp(); code=c; why=''; tries=0; joinedAt=performance.now(); ss('ydMpIn',c); keep(c); speed(); listen(); connect(); return true; }
function hangUp(){ clearTimeout(timer); const s=sock; sock=null; id=0; P.clear(); if(s) try{ s.close(1000); }catch(e){} }
function leave(){ if(!code) return; hangUp(); code=null; state='off'; ss('ydMpIn',null); speed(); listen(); show(); }
function stop(t){ leave(); why=t; say(t,4000); show(); }
function speed(){ try{ const C=window.COCKPIT; setSpeedScale(C&&C.on&&C.real?1:3); }catch(e){} }

/* ---------- the rooms you know, and the pop-up ---------- */
const W=new Map(), told={};                                 /* code -> its listening line; name -> when it was announced */
function rooms(){ try{ const a=JSON.parse(ls('ydRooms')||'[]'); return Array.isArray(a)?a.filter(c=>clean(c)===c).slice(0,3):[]; }catch(e){ return []; } }
function keep(c){ ls('ydRooms',JSON.stringify([c,...rooms().filter(q=>q!==c)].slice(0,3))); }
const tell=()=>ls('ydMpTell')!=='0';
function listen(){ const want=!code&&tell()?rooms():[]; for(const [c,s] of W) if(!want.includes(c)){ W.delete(c); if(s) try{ s.close(1000); }catch(e){} } for(const c of want) if(!W.has(c)) ear(c,0); if(code) card(null); }
function ear(c,n){ let s; try{ s=new WebSocket(url(c,'watch')); }catch(e){ return; } W.set(c,s);
  s.onopen=()=>{ s.up=performance.now(); };
  s.onmessage=e=>{ if(W.get(c)!==s||e.data==='q') return; let m; try{ m=JSON.parse(e.data); }catch(_){ return; } const L=m.t==='on'&&Array.isArray(m.names)?m.names:m.t==='join'?[m.n]:[]; const now=Date.now(), fresh=L.filter(q=>typeof q==='string'&&!(now-(told[c+q]||0)<(m.t==='on'?600000:60000)));
    for(const q of L) told[c+q]=now; if(fresh.length&&!(card.o&&card.o.ask)) card({c,names:card.o&&card.o.c===c&&card.o.names?[...new Set([...card.o.names,...fresh])]:fresh}); };
  s.onclose=()=>{ if(W.get(c)!==s) return; W.set(c,null); const k=s.up&&performance.now()-s.up>60000?0:n+1; setTimeout(()=>{ if(W.has(c)&&!W.get(c)) ear(c,k); },Math.min(300000,4000*Math.pow(2,k))*(.8+Math.random()*.4)); }; }
let cardT=0; const box=document.createElement('div'); box.id='mpCard'; box.setAttribute('role','status'); document.body.appendChild(box);
function card(o){ clearTimeout(cardT); box.textContent=''; box.classList.toggle('on',!!o); card.o=o; if(!o) return;
  const t=document.createElement('b'), n=o.names||[]; t.textContent=o.ask?'Join this private room?':'👋 '+(n.length>1?n.slice(0,-1).join(', ')+' and '+n[n.length-1]+' are online':n[0]+' is online');
  const s=document.createElement('small'); s.textContent=o.ask?'Friends in it will see your nickname ('+nick+'), your vehicle and where you drive':'Joining shows them where you drive'; box.append(t,s);
  const row=document.createElement('div'); box.append(row); const B=(x,f,k)=>{ const b=document.createElement('button'); b.textContent=x; if(k) b.className='go'; b.addEventListener('click',e=>{ e.stopPropagation(); card(null); f&&f(); }); row.append(b); };
  B('Not now'); B('Join',()=>enter(o.c),true); if(!o.ask) cardT=setTimeout(()=>card(null),20000); }

/* ---------- to a friend ----------
   A friend who drives leaves a trail; you land on it 10 to 40 m behind them, where a car can certainly stand (a parking lot too). No trail yet,
   or they are on foot: the nearest street, as with any teleport. */
function crumb(p,q){ if(q[6]!==0){ return; } const T=p.path||(p.path=[]), l=T[T.length-1], d=l?away(l,q):9; if(d>60) T.length=0; if(d>3){ T.push([q[1],q[2]]); if(T.length>14) T.shift(); } }
const away=(l,q)=>Math.hypot((q[1]-l[0])*111320,(q[2]-l[1])*111320*Math.cos(rad(q[1])));
function behind(p,q){ if(q[6]!==0||!p.path) return null; for(let i=p.path.length-1;i>0;i--){ const d=away(p.path[i],q); if(d>=10&&d<=40){ const c=p.path[i], n=p.path[i+1]||[q[1],q[2]]; return {lat:c[0],lng:c[1],hdg:(Math.atan2((n[1]-c[1])*Math.cos(rad(c[0])),n[0]-c[0])*180/Math.PI+360)%360}; } } return null; }
function goTo(i){ const p=P.get(i), q=p&&p.tr.last(); if(!q){ say('No word from '+(p?p.n:'them')+' yet'); return; } const x=$('setX'); if(x) x.click(); if(q[6]>2&&q[6]!==5) say(p.n+' is in the air: going to the road below',2500);
  const to=q[7]>0&&p.park?p.park:[q[1],q[2]], b=behind(p,q); YD.teleport(b?Object.assign(b,{name:'Near '+p.n}):{lat:to[0],lng:to[1],name:'Near '+p.n,back:16}); }

/* ---------- ⚙️ Friends, and the button that shows you are in a room ---------- */
const chip=document.createElement('button'); chip.id='mpBtn'; chip.title='Friends in your room'; chip.setAttribute('aria-label','Friends in your room'); chip.style.display='none'; { const z=$('zoom'), g=$('gear'); if(z) z.insertBefore(chip,g&&g.parentNode===z?g:null); }
chip.addEventListener('click',e=>{ e.stopPropagation(); open(); });
function open(){ if(!$('settings').classList.contains('on')) $('gear').click(); const b=document.querySelector('#setTabs button[data-tab="Friends"]'); if(b) b.click(); }
function show(){ const n=P.size; chip.style.display=code?'':'none'; chip.textContent='👥'; chip.dataset.n=state==='on'?String(n+1):'…'; $('mpOn').classList.toggle('on',!!code); $('mpOn').setAttribute('aria-pressed',code?'true':'false');
  $('mpStat').textContent=!code?(why?why+' · off':'Off · drive with up to 4 friends in a private room'):state==='on'?(n?n+(n>1?' friends':' friend')+' here':'You are the first one here · send friends the link')+' · everybody moves at real speed':state==='wait'?'Connecting…':'No connection · trying again';
  for(const r of document.querySelectorAll('.mpIn')) r.style.display=code?'':'none'; for(const r of document.querySelectorAll('.mpOut')) r.style.display=code?'none':''; $('mpCode').textContent=code?pretty(code):''; const last=rooms()[0]; $('mpLast').textContent=last?'Switching on opens your last room, '+pretty(last):'Switching on makes a new room';
  $('mpTell').classList.toggle('on',tell()); list(true); dirty=true; }
function list(force){ const L=$('mpList'); if(!L||!code) return; const now=performance.now();
  if(force||L.childElementCount!==P.size){ L.textContent=''; for(const p of P.values()){ const r=document.createElement('div'); r.className='mpP'; const a=document.createElement('span'), b=document.createElement('button'); b.textContent='Go to'; b.addEventListener('click',e=>{ e.stopPropagation(); goTo(p.id); }); r.append(a,b); r.dataset.id=p.id; L.append(r); } }
  for(const r of L.children){ const p=P.get(+r.dataset.id); if(!p) continue; const q=p.tr.last(), c=(typeof CARS!=='undefined'&&CARS[p.car]||{}).name||'car', d=q?dist(q[1],q[2]):0;
    r.firstChild.textContent=p.n+' · '+(p.gone?'connection lost':p.away?'away':q&&q[6]===1?'on foot':q&&q[6]===2?'in the boat':q&&q[6]===5?'riding along':q&&q[6]>2?'flying':c)+(q?' · '+(d<30?'next to you':far(d)):''); } }
const nm=$('mpName'); nm.value=nick; nm.addEventListener('change',()=>{ const v=nm.value.replace(/\s+/g,' ').trim().slice(0,16); if(v){ nick=v; ls('ydMpName',v); me=''; } nm.value=nick; });
const fresh=()=>enter(rnd(8));
$('mpOn').addEventListener('click',e=>{ e.stopPropagation(); if(code) leave(); else { const L=rooms(); if(L[0]) enter(L[0]); else fresh(); } });
$('mpNew').addEventListener('click',e=>{ e.stopPropagation(); fresh(); say('New room · the old code no longer reaches you here',3000); });
$('mpLink').addEventListener('click',async e=>{ e.stopPropagation(); if(!code) return; const u=location.origin+location.pathname+'#room='+code; try{ if(navigator.share&&matchMedia('(pointer:coarse)').matches) await navigator.share({title:'Yorkville Driver',text:'Drive with me',url:u}); else { await navigator.clipboard.writeText(u); say('Link copied · send it only to friends',3000); } }catch(_){ if(_&&_.name!=='AbortError') say('Couldn’t copy. The code is '+pretty(code),5000); } });
const jn=()=>{ const i=$('mpJoinQ'), c=clean(i.value); if(!c){ say('A room code has 8 letters and numbers'); return; } i.value=''; i.blur(); enter(c); };
$('mpJoin').addEventListener('click',e=>{ e.stopPropagation(); jn(); }); $('mpJoinQ').addEventListener('change',()=>{ if(clean($('mpJoinQ').value)) jn(); });
$('mpTell').addEventListener('click',e=>{ e.stopPropagation(); ls('ydMpTell',tell()?'0':'1'); listen(); show(); });
$('mpForget').addEventListener('click',e=>{ e.stopPropagation(); ls('ydRooms',code?JSON.stringify([code]):null); listen(); show(); say('Old rooms forgotten'); });

/* start: a refresh keeps you in; a link asks first */
{ const m=clean((/#room=[\w-]+/.exec(location.hash)||[''])[0]), was=clean(ss('ydMpIn')); if(/#room=/.test(location.hash)) try{ history.replaceState(null,'',location.pathname+location.search); }catch(e){}
  if(was) enter(was); else setTimeout(listen,6000); if(m&&m!==was) card({c:m,ask:true}); else if(!m&&/#room=/.test(location.hash)) say('That room link is not complete',4000); show(); }
addEventListener('hashchange',()=>{ const m=clean(location.hash); if(!m) return; try{ history.replaceState(null,'',location.pathname+location.search); }catch(e){} if(m!==code) card({c:m,ask:true}); });
})();
