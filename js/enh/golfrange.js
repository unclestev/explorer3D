/* Driving range games (owner 2026-12-15: "would be cool to have golf places like top golf be modeled out with golf bays and
   playable games"). Venues are the map's own: golf=driving_range areas, and places mapped by name as entertainment golf
   centres. The bays, targets, games and names here are original: no company's logo or branding. The bays stand where you
   start playing, facing into the range (or the way you face); shots use js/enh/golfplay.js.
   window.GOLFRANGE = {venues(), play(venue,game), stop(), offering()} */
(()=>{
'use strict';
const {safe,onTick}=YD;
const hyp=Math.hypot, EMPTY={type:'FeatureCollection',features:[]};
let venues=[], at=null, busy=false, retryT=0, offered=null, G=null, bays=null;

function load(){
  if(busy||Date.now()<retryT||typeof ovFetch!=='function'||!styleReady) return;
  if(at&&hyp((S.lat-at[0])*111320,(S.lng-at[1])*111320*Math.cos(S.lat*Math.PI/180))<2000) return;
  const ck='ydRange1:'+S.lat.toFixed(2)+','+S.lng.toFixed(2), here=[S.lat,S.lng];
  try{ const c=JSON.parse(localStorage.getItem(ck)||'null'); if(c){ venues=c; at=here; return; } }catch(e){}
  if(window.GOLFMAP&&GOLFMAP.busy()) return;                                  /* the course goes first */
  busy=true;
  ovFetch(`[out:json][timeout:25];(way[golf=driving_range](around:4000,${S.lat},${S.lng});nwr[name~"^Top ?golf",i](around:4000,${S.lat},${S.lng}););out tags geom qt;`)
    .then(j=>{ venues=(j.elements||[]).map(e=>{ const g=e.geometry||[], t=e.tags||{};
        return {id:e.type[0]+e.id,range:t.golf==='driving_range',name:t.golf==='driving_range'?(t.name||'Driving range'):'Golf bays',
          ring:g.map(q=>[+q.lat.toFixed(6),+q.lon.toFixed(6)]),p:g.length?null:e.lat!=null?[e.lat,e.lon]:e.bounds?[(e.bounds.minlat+e.bounds.maxlat)/2,(e.bounds.minlon+e.bounds.maxlon)/2]:null}; }).filter(v=>v.ring.length>2||v.p);
      at=here; try{ const old=Object.keys(localStorage).filter(k=>k.startsWith('ydRange1:')); if(old.length>8) old.forEach(k=>localStorage.removeItem(k)); localStorage.setItem(ck,JSON.stringify(venues)); }catch(e){} })
    .catch(e=>{ console.warn('[golfrange]',e&&e.message||e); retryT=Date.now()+60000; }).finally(()=>{ busy=false; }); }

/* metres from you to the venue (0 inside it) */
function near(v){ const F=GOLFMAP.frame(S.lat,S.lng);
  if(v.ring.length<3){ const q=F.xy(v.p[0],v.p[1]); return Math.max(0,hyp(q[0],q[1])-60); }
  const R=v.ring.map(q=>F.xy(q[0],q[1])); if(GOLFMAP.inRing(R,0,0)) return 0;
  let best=1e9; for(let i=1;i<R.length;i++) best=Math.min(best,YD.psd(0,0,R[i-1][0],R[i-1][1],R[i][0],R[i][1])[0]); return best; }

/* ---------- the bays: a row of open stalls facing the targets ---------- */
function drawBays(F,o,hdg){
  const a=hdg*Math.PI/180, fx=Math.sin(a), fy=Math.cos(a), P=(r,f)=>F.ll(o[0]+fy*r+fx*f,o[1]-fx*r+fy*f), list=[];
  const block=(r0,r1,f0,f1,b,h,c)=>list.push({type:'Feature',properties:{c,b,h},geometry:{type:'Polygon',coordinates:[[P(r0,f0),P(r1,f0),P(r1,f1),P(r0,f1),P(r0,f0)]]}});
  for(let i=-5;i<=5;i++){ const c=i*3.6;
    if(i<5){ block(c+1.9,c+3.55,-2.6,.6,0,.06,i%2?'#2f7a48':'#357f4d'); }
    block(c+1.74,c+1.86,-2.6,.2,0,1.05,'#5b6470'); }
  /* open-topped: a roof would hide you from the camera behind */
  block(-16.3,19.9,-3.45,-3.25,0,.55,'#374151'); block(-16.3,19.9,-3.45,-3.25,.55,.68,'#22c55e');
  bays=list; put(); }
function put(){
  if(!styleReady) return;
  if(!map.getSource('gbay')){ map.addSource('gbay',{type:'geojson',data:EMPTY,maxzoom:20,tolerance:0,buffer:8});
    map.addLayer({id:'gbay',type:'fill-extrusion',source:'gbay',minzoom:15,paint:{'fill-extrusion-color':['get','c'],'fill-extrusion-base':['get','b'],'fill-extrusion-height':['get','h']}},map.getLayer('hn-big')?'hn-big':undefined); }
  map.getSource('gbay').setData({type:'FeatureCollection',features:bays||[]}); if(typeof dirty!=='undefined') dirty=true; }

/* ---------- the games ---------- */
const GAMES={
  rings:{label:'Target rings',balls:10,about:'Land on a target: farther targets score more'},
  close:{label:'Closest to the flag',balls:8,about:'A new flag each ball: the nearer, the more points'},
  long:{label:'Long drive',balls:6,about:'Distance counts only between the white lines'}};
function play(v,key){
  stop(); if(mode!=='walk'){ WALK.toggle(); if(mode!=='walk') return; }
  const F=GOLFMAP.frame(S.lat,S.lng), o=[0,0];
  let hdg=S.hdg;
  if(v.range&&v.ring.length>2){ const c=GOLFMAP.centre(v.ring.map(q=>F.xy(q[0],q[1]))); if(hyp(c[0],c[1])>20) hdg=GOLF.bearing(o,c); }
  const a=hdg*Math.PI/180, fx=Math.sin(a), fy=Math.cos(a), at2=(r,f)=>[fy*r+fx*f,-fx*r+fy*f], game=GAMES[key];
  G={v,key,game,F,o,hdg,ball:0,score:0,last:''};
  drawBays(F,o,hdg);
  const rings=()=>[[-9,35,6,10],[14,70,8,20],[-18,110,10,35],[12,150,11,50],[-4,195,13,80]].map(t=>({p:at2(t[0],t[1]),r:t[2],pts:t[3]}));
  const flag=n=>{ const h=Math.sin(n*91.7+v.id.length)*43758.5, k=h-Math.floor(h), h2=Math.sin(n*17.3)*9631.2, j=h2-Math.floor(h2); return {p:at2((j-.5)*30,45+k*135),r:9,c:'#fde047'}; };
  const lines=()=>Array.from({length:22},(_,i)=>[-22,22].map(r=>({p:at2(r,40+i*12),r:.9,c:'#ffffff'}))).flat();
  const s={frame:F,ball:at2(0,1),pin:null,hdg,
    targets:key==='rings'?rings():key==='close'?[flag(0)]:lines(),
    lie:(x,y)=>'tee', again:()=>false,
    hud:()=>'🎯 '+game.label+' · ball '+Math.min(G.ball+1,game.balls)+' of '+game.balls+' · '+(key==='long'?'best '+G.score+' yd':G.score+' points')+(G.last?'\n'+G.last:'\n'+game.about),
    stroke:r=>stroke(s,r,flag),
    buttons:()=>[{t:'Leave the range',f:stop}]};
  if(key==='close') s.pin=s.targets[0].p;
  GOLF.start(s); GOLF.address(); }
function stroke(s,r,flag){
  const game=G.game, e=r.end, dx=e[0]-G.o[0], dy=e[1]-G.o[1], a=G.hdg*Math.PI/180, fwd=dx*Math.sin(a)+dy*Math.cos(a), side=dx*Math.cos(a)-dy*Math.sin(a);
  if(G.key==='rings'){ let pts=0; for(const t of s.targets){ const d=hyp(e[0]-t.p[0],e[1]-t.p[1]); if(d<t.r) pts=Math.max(pts,t.pts*(d<t.r/3?3:d<t.r*2/3?2:1)); } G.score+=pts; G.last=pts?'On target: +'+pts:'Missed the targets ('+GOLF.ywd(r.total)+' yd)'; }
  else if(G.key==='close'){ const d=hyp(e[0]-s.pin[0],e[1]-s.pin[1]), pts=Math.max(0,Math.round(100-d*4)); G.score+=pts; G.last=Math.round(d*3.281)+' ft from the flag: +'+pts; }
  else { const ok=Math.abs(side)<22&&fwd>0, y=ok?GOLF.ywd(fwd):0; G.score=Math.max(G.score,y); G.last=ok?y+' yd':'Outside the lines'; }
  G.ball++; toast(G.last,2000); s.ball=[G.o[0]+Math.sin(a),G.o[1]+Math.cos(a)];
  if(G.ball>=game.balls) return finish();
  if(G.key==='close'){ s.targets=[flag(G.ball)]; s.pin=s.targets[0].p; }
  setTimeout(()=>safe('range',()=>{ if(G&&GOLF.state()===s) GOLF.address(); }),50); }
function finish(){
  const key='ydRangeBest:'+G.key, unit=G.key==='long'?' yd':' points'; if(window.SPORTS) SPORTS.range(G.key,G.score); let best=0; try{ best=+localStorage.getItem(key)||0; if(G.score>best) localStorage.setItem(key,String(G.score)); }catch(e){}
  const card=GOLF.card, h=document.createElement('h3'), p=document.createElement('p'), ok=document.createElement('button');
  h.textContent=G.game.label; p.textContent=G.score+unit+(G.score>best?' · a new best':' · your best: '+best+unit); ok.textContent='Close';
  ok.addEventListener('click',()=>{ card.style.display='none'; }); card.textContent=''; card.append(h,p,ok); card.style.display='block';
  stop(); }
function stop(){ const was=!!G; G=null; if(was) GOLF.end(); if(bays){ bays=null; put(); } }

function offer(){
  if(G){ if(!GOLF.state()||mode!=='walk'&&mode!=='car') stop(); return; }
  if(GOLF.state()||window.GOLFROUND&&(GOLFROUND.state()||GOLFROUND.offering())) return;
  let v=null; if((mode==='car'||mode==='walk')&&Math.abs(S.v)<2) v=venues.find(x=>near(x)<25)||null;
  if(v){ offered=v; GOLF.say('🎯 '+v.name+'\nPick a game. You play from where you stand'+(v.range?'':', facing the way you face now'));
    GOLF.buttons(Object.keys(GAMES).map((k,i)=>({t:GAMES[k].label+(i?'':' (Enter)'),go:!i,enter:!i,f:()=>{ offered=null; play(v,k); }}))); }
  else if(offered){ offered=null; GOLF.say(''); GOLF.buttons([]); } }
onTick(5000,function rangeLoad(){ if(typeof mode!=='undefined'&&mode!=='glider') safe('range load',load); });
onTick(500,function rangeDesk(){ safe('range desk',offer); });
window.GOLFRANGE={venues:()=>venues,setVenues:v=>{ venues=v; at=[S.lat,S.lng]; },play,stop,offering:()=>!!offered,state:()=>G};
})();
