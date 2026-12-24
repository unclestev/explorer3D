/* A round of golf: check-in, the cart, the score (owner 2026-12-15). The shot engine is js/enh/golfplay.js, the courses
   js/enh/golf.js. Scores only happen after you check in (free drive stays score-free).
   window.GOLFROUND = {begin(course,holes), quit(), state} */
(()=>{
'use strict';
const {safe,onTick}=YD;
const hyp=Math.hypot, MAXS=10;
let R=null, offered=null;

/* where you check in: the mapped clubhouse, else beside the first tee */
function desk(C){ return C.shop?C.shop.door:C.house[0]||C.holes[0].tee; }
function lieIn(C,x,y){
  const A=C.A, hit=a=>a.some(r=>GOLFMAP.inRing(r,x,y));
  if(hit(A.bunker)) return 'bunker';
  if(hit(A.green)) return 'green';
  if(C.holes.some(h=>!h.green&&hyp(x-h.pin[0],y-h.pin[1])<9)) return 'green';
  if(hit(A.water)) return 'water';
  if(hit(A.tee)) return 'tee';
  if(hit(A.fairway)) return 'fairway';
  return A.rough.length&&hit(A.rough)?'rough':A.fairway.length?'rough':'ground'; }
const outside=(C,x,y)=>C.edge.length>0&&!GOLFMAP.inEdge(C.edge,x,y)&&GOLFMAP.edgeDist(C.edge,x,y)>30;
const par=()=>R.holes.reduce((a,h,i)=>a+(R.score[i]?h.par:0),0);
const total=()=>R.score.reduce((a,s)=>a+(s||0),0);
const rel=n=>n===0?'even':n>0?'+'+n:String(n);
const NAME={'-3':'Albatross','-2':'Eagle','-1':'Birdie','0':'Par','1':'Bogey','2':'Double bogey','3':'Triple bogey'};

function cartTo(C,x,y,hdg){ const ll=C.F.ll(x,y); S.lng=ll[0]; S.lat=ll[1]; S.hdg=hdg; S.camB=hdg; S.v=0; S.steer=0; }
function begin(C,count){
  if(!C||!C.holes.length) return; if(R) quit();
  const pk=mode==='walk'&&window.WALK&&WALK.parkedAt&&WALK.parkedAt.lat!=null?WALK.parkedAt:null;     /* on foot: your vehicle is where you parked it, not where you stand */
  const prev={car:CARKEY,lat:pk?pk.lat:S.lat,lng:pk?pk.lng:S.lng,hdg:pk?pk.hdg:S.hdg,cockpit:!!(window.COCKPIT&&COCKPIT.on&&mode==='car')};
  if(window.AUTO&&AUTO.on) AUTO.takeover();
  if(mode!=='car'){ setMode('car'); car.position.set(0,0,0); }       /* on foot the parked car sits off to one side: the vehicle you drive is always at the middle (walk.js getIn does the same) */
  setCar('golfcart');
  if(window.IGN) IGN.set('on');                              /* the cart has no key and makes no start-up sound */
  const holes=C.holes.slice(0,count||C.holes.length);
  R={C,holes,i:0,strokes:0,score:[],prev,done:false};
  tee(0,true);
  toast('⛳ Welcome to '+C.name+'. Your cart is on the tee: stop by your ball and address it',4500); }
/* put the ball on hole i's tee; the cart comes along at the start, later you drive there yourself */
function tee(i,bring){
  R.i=i; R.strokes=0; const h=R.holes[i], C=R.C, hdg=GOLF.bearing(h.tee,h.line[1]);
  if(bring){ const a=hdg*Math.PI/180; cartTo(C,h.tee[0]-Math.sin(a)*7+Math.cos(a)*3,h.tee[1]-Math.cos(a)*7-Math.sin(a)*3,hdg); }
  const s={frame:C.F,ball:h.tee.slice(),pin:h.pin,hdg,
    lie:(x,y)=>hyp(x-h.tee[0],y-h.tee[1])<2.5?'tee':lieIn(C,x,y),
    hud:()=>'⛳ Hole '+h.n+' · par '+h.par+' · '+GOLF.ywd(h.metres)+' yd · stroke '+(R.strokes+1)+(R.score.length?'\nRound '+total()+' ('+rel(total()-par())+')':''),
    again:()=>hyp(s.ball[0]-h.pin[0],s.ball[1]-h.pin[1])<22,                       /* on and around the green you stay over the ball */
    stroke:r=>stroke(s,h,r),
    buttons:()=>{ const b=[{t:'Scorecard',f:showCard},{t:'Quit round',f:quit}];
      if(R.strokes) b.unshift({t:'Pick up',f:()=>finishHole(MAXS)});
      else if(Math.abs(S.v)<1&&hyp(...C.F.xy(S.lat,S.lng).map((v,k)=>v-h.tee[k]))>30) b.unshift({t:'Cart to the tee',f:()=>{ if(mode!=='car') WALK.toggle(); tee(R.i,true); }});
      return b; }};
  GOLF.start(s); }
function stroke(s,h,r){
  R.strokes++; { const st=GOLF.state(); if(window.SPORTS&&st&&st.club===0&&!r.water&&!r.holed) SPORTS.golfDrive(GOLF.ywd(r.total)); }
  if(r.holed) return finishHole(R.strokes);
  if(r.water){ R.strokes++; let k=r.total; while(k>0){ k-=2; const x=r.from[0]+r.dx*k, y=r.from[1]+r.dy*k; if(s.lie(x,y)!=='water'){ s.ball=[x,y]; break; } } toast('💧 In the water: one stroke penalty, drop behind it',2800); }
  else if(outside(R.C,r.end[0],r.end[1])){ R.strokes++; toast('Out of bounds: one stroke penalty, play it again',2800); }
  else { s.ball=r.end.slice(); const d=hyp(s.ball[0]-h.pin[0],s.ball[1]-h.pin[1]);
    toast(GOLF.ywd(r.total)<12?'Rolled '+Math.round(r.total*3.281)+' ft · '+Math.round(d*3.281)+' ft left':GOLF.ywd(r.total)+' yd · '+s.lie(s.ball[0],s.ball[1])+' · '+GOLF.ywd(d)+' yd to the pin',2600); }
  if(R.strokes>=MAXS) finishHole(MAXS); }
function finishHole(n){
  const h=R.holes[R.i]; R.score[R.i]=n; if(window.SPORTS) SPORTS.golfHole(h.par,n);
  toast(n===1?'🏆 HOLE IN ONE!':n>=MAXS?'Picked up: '+MAXS+' on hole '+h.n:'⛳ '+(NAME[n-h.par]||rel(n-h.par))+' · '+n+' on hole '+h.n,3400);
  if(R.i+1<R.holes.length){ tee(R.i+1,false); toast('Next: hole '+R.holes[R.i].n+' tee. Drive there',2600); }
  else finishRound(); }
function finishRound(){
  R.done=true; GOLF.end(); if(window.SPORTS) SPORTS.golfRound(R.C.name,R.holes.length,total(),par());
  const C=R.C, key='ydGolfBest:'+C.id+':'+R.holes.length; let best=null; try{ best=+localStorage.getItem(key)||null; if(!best||total()<best) localStorage.setItem(key,String(total())); }catch(e){}
  showCard(best&&total()>=best?'Your best here: '+best:'Your best round here yet'); }
function table(from){ const hs=R.holes.slice(from,from+9); if(!hs.length) return '';
  const tr=(n,f,sum)=>'<tr><th>'+n+'</th>'+hs.map((h,k)=>'<td>'+f(h,from+k)+'</td>').join('')+'<th>'+sum+'</th></tr>';
  return '<table>'+tr('Hole',h=>h.n,from?'In':'Out')+tr('Yards',h=>GOLF.ywd(h.metres),GOLF.ywd(hs.reduce((a,h)=>a+h.metres,0)))+tr('Par',h=>h.par,hs.reduce((a,h)=>a+h.par,0))
    +tr('You',(h,i)=>R.score[i]||'',hs.reduce((a,h,k)=>a+(R.score[from+k]||0),0)||'')+'</table>'; }
function showCard(note){
  const card=GOLF.card, name=document.createElement('h3'); name.textContent=R.C.name+(R.C.estimated?' (layout estimated)':'');
  card.innerHTML=table(0)+table(9); card.prepend(name);
  const sum=document.createElement('p'); sum.textContent=(R.score.length?'Total '+total()+' ('+rel(total()-par())+')':'No holes finished yet')+(typeof note==='string'?' · '+note:''); card.append(sum);
  const ok=document.createElement('button'); ok.textContent=R.done?'Finish':'Close'; ok.addEventListener('click',()=>{ card.style.display='none'; if(R&&R.done) quit(); }); card.append(ok);
  card.style.display='block'; }
/* back to your own vehicle, where you left it */
function quit(){
  if(!R) return; const p=R.prev; R=null; GOLF.card.style.display='none'; GOLF.end();
  if(mode!=='car'){ setMode('car'); car.position.set(0,0,0); }       /* this was why your own car was invisible after a round: it was still drawn where the walk had parked it */
  setCar(p.car); S.lat=p.lat; S.lng=p.lng; S.hdg=p.hdg; S.camB=p.hdg; S.v=0; dirty=true;
  if(window.IGN) IGN.set('on');                              /* your vehicle comes back running, not switched off by the walk */
  if(p.cockpit&&window.COCKPIT&&!COCKPIT.on) safe('cockpit back',()=>COCKPIT.toggle());
  PHOTO.front=false;
  toast('Thanks for playing. Your vehicle is where you left it',2600); }

/* ---------- the check-in offer ---------- */
function offer(){
  if(R){ if(CARKEY!=='golfcart'){ R=null; GOLF.card.style.display='none'; GOLF.end(); } return; }   /* another vehicle picked: the round is over */
  if(GOLF.state()||window.GOLFRANGE&&GOLFRANGE.offering()) return;
  let at=null, inDesk=false;
  if((mode==='car'||mode==='walk')&&window.GOLFMAP) for(const C of GOLFMAP.courses()){ if(!C.holes.length) continue;
    const q=C.F.xy(S.lat,S.lng), d=desk(C), t=C.holes[0].tee, dd=hyp(q[0]-d[0],q[1]-d[1]), sh=C.shop, indoor=!!(sh&&sh.rec);   /* a real building with rooms: the desk is inside */
    const inside=indoor&&mode==='walk'&&GOLFMAP.inRing(sh.P,q[0],q[1]);
    if(dd<230&&!C.hinted&&!R){ C.hinted=true; toast('⛳ '+C.name+' pro shop ahead: look for the big green PRO SHOP sign on the roof'+(indoor?'. Park, get out and walk in to the desk':''),5500); }
    if(indoor&&mode==='car'&&dd<30&&Math.abs(S.v)<3&&!C.hinted2&&!R){ C.hinted2=true; toast('🚶 Get out (F or the walker button) and walk in to the check-in desk',4500); }
    if(inside||(!indoor&&Math.abs(S.v)<6&&dd<45)||(Math.abs(S.v)<6&&hyp(q[0]-t[0],q[1]-t[1])<30)){ at=C; inDesk=inside; break; } }
  if(at){ offered=at; const n=at.holes.length, desk1=inDesk&&proAt();
    if(desk1){ GOLF.buttons([]); GOLF.say(desk1.my.st||desk1.mw.seat?'':'⛳ '+at.name+' · PRO SHOP\n'+(near1(desk1)?n+' holes':'Talk to the golf pro at the desk to check in')); return; }   /* somebody works here: you ask at the desk (js/enh/servicelife.js) */
    GOLF.say('⛳ '+at.name+' · PRO SHOP\n'+n+' holes · par '+at.holes.reduce((a,h)=>a+h.par,0)+(at.estimated?' · layout estimated':''));
    const b=[{t:(inDesk?'Check in at the desk · ':'Check in · ')+n+' holes (Enter)',go:true,enter:true,f:()=>begin(at)}];
    if(n>9) b.push({t:'Front 9',f:()=>begin(at,9)});
    GOLF.buttons(b); }
  else if(offered){ offered=null; GOLF.say(''); GOLF.buttons([]); } }
const proAt=()=>{ const X=window.SERVICELIFE&&SERVICELIFE.state(); const q=X&&X.shop==='proshop'&&X.G.posts.find(p=>p.k==='window'&&p.man&&p.man.rig); return q?{me:X.me,my:X.my,mw:X.mw,at:q.spot}:null; }, near1=X=>!!X.me&&hyp(X.me.u-X.at[0],X.me.v-X.at[1])<1.4;
onTick(500,function golfDesk(){ safe('golf desk',offer); });
window.GOLFROUND={begin,quit,here:n=>{ if(offered&&!R&&mode==='walk') begin(offered,n<18&&offered.holes.length>9?n:0); },lieIn,state:()=>R,offering:()=>!!offered};
})();
