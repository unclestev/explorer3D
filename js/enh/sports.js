/* Sports results for the 🏆 panel's Stats tab (owner 2026-12-17: "add sporting results such as golf and basketball and
   hockey to the stats area"). The games call SPORTS.* when something happens; progress.js asks SPORTS.html() for the rows.
   Only observes: nothing here changes how a game plays. Saved on this device (localStorage 'ydSports').
   window.SPORTS = {get, golfHole, golfRound, golfDrive, range, hoop, hockey, dart, bowlBall, bowlGame, html, reset} */
(()=>{
'use strict';
const KEY='ydSports';
const blank=()=>({golf:{rounds:0,holes:0,strokes:0,aces:0,albatross:0,eagles:0,birdies:0,pars:0,bogeys:0,worse:0,longest:0,best:null,last:null,range:{}},
  hoops:{shots:0,made:0,threes:0,points:0},hockey:{shots:0,goals:0,shootouts:0,best:0,games:0,wins:0},darts:{games:0,wins:0},bowling:{games:0,best:0,total:0,balls:0,pins:0,strikes:0,spares:0,gutters:0}});
function load(){ const b=blank(); try{ const j=JSON.parse(localStorage.getItem(KEY)||'null'); if(j) for(const k of Object.keys(b)) if(j[k]&&typeof j[k]==='object') Object.assign(b[k],j[k]); }catch(e){} return b; }
let D=load(), t0=0;
function save(now){ if(!now&&Date.now()-t0<2500) return; t0=Date.now(); try{ localStorage.setItem(KEY,JSON.stringify(D)); }catch(e){} }
addEventListener('pagehide',()=>save(true)); document.addEventListener('visibilitychange',()=>{ if(document.hidden) save(true); });
const rel=n=>n===0?'E':n>0?'+'+n:String(n);
const SPORTS={
  get:()=>D,
  /* one hole finished: its par and the strokes you took */
  golfHole(par,n){ const g=D.golf, d=n-par; g.holes++; g.strokes+=n;
    if(n===1) g.aces++; if(d<=-3) g.albatross++; else if(d===-2) g.eagles++; else if(d===-1) g.birdies++; else if(d===0) g.pars++; else if(d===1) g.bogeys++; else g.worse++; save(); },
  golfRound(name,holes,total,par){ const g=D.golf; g.rounds++; g.last={name,holes,total,par,t:Date.now()};
    if(!g.best||holes<g.best.holes||(holes===g.best.holes&&total-par<g.best.total-g.best.par)) g.best={name,holes,total,par}; save(true); },
  golfDrive(yd){ if(yd>D.golf.longest){ D.golf.longest=yd; save(); } },
  range(key,score){ const r=D.golf.range; if(!(score<=(r[key]||0))){ r[key]=score; save(true); } },
  hoop(kind,worth){ const h=D.hoops; if(kind==='shot') h.shots++; else{ h.made++; h.points+=worth||2; if(worth===3) h.threes++; } save(); },
  hockey(kind){ if(kind==='goal') D.hockey.goals++; else D.hockey.shots++; save(); },
  hockeyGame(kind,you,them){ const h=D.hockey; if(kind==='so'){ h.shootouts++; h.best=Math.max(h.best,you); } else{ h.games++; if(you>them) h.wins++; } save(true); },
  dart(win){ D.darts.games++; if(win) D.darts.wins++; save(true); },
  bowlBall(o){ const b=D.bowling; b.balls++; b.pins+=o.pins; if(o.strike) b.strikes++; if(o.spare) b.spares++; if(o.gutter) b.gutters++; save(); },
  bowlGame(score){ const b=D.bowling; b.games++; b.total+=score; if(score>b.best) b.best=score; save(true); },
  reset(){ D=blank(); save(true); },
  html(row,esc){ let h=''; const g=D.golf, b=D.hoops, k=D.hockey, d=D.darts, R=g.range, any=g.holes||g.rounds||Object.keys(R).length;
    h+='<div class="pgSec">Sports</div>';
    if(any){ h+=row('⛳ Golf rounds',g.rounds,g.holes+' holes · '+g.strokes+' strokes'+(g.holes?' · '+(g.strokes/g.holes).toFixed(2)+' a hole':''));
      if(g.best) h+=row('Best round',g.best.total+' ('+rel(g.best.total-g.best.par)+')',esc(g.best.name)+' · '+g.best.holes+' holes');
      h+=row('Hole-in-one · Albatross · Eagle',g.aces+' · '+g.albatross+' · '+g.eagles)+row('Birdie · Par · Bogey · Worse',g.birdies+' · '+g.pars+' · '+g.bogeys+' · '+g.worse);
      if(g.longest) h+=row('Longest drive',g.longest+' yd');
      const rl={rings:'Target rings',close:'Closest to the pin',long:'Long drive'}, rs=Object.keys(R).map(x=>(rl[x]||x)+' '+R[x]+(x==='long'?' yd':'')).join(' · '); if(rs) h+=row('Range bests',rs); }
    else h+='<div class="pgNote">Golf: check in at a pro shop, or play the range. Nothing yet.</div>';
    if(b.shots) h+=row('🏀 Baskets',b.made+' of '+b.shots+' · '+Math.round(100*b.made/b.shots)+'%',b.points+' points · '+b.threes+' threes');
    if(k.shots||k.goals) h+=row('🏒 Hockey',k.goals+' goals',k.shots+' shots'+(k.shots?' · '+Math.round(100*k.goals/k.shots)+'% scored':''));
    if(k.shootouts||k.games) h+=row('Shootouts · 1-on-1',k.shootouts+' · '+k.games,(k.shootouts?'best '+k.best+' of 5':'')+(k.shootouts&&k.games?' · ':'')+(k.games?k.wins+(k.wins===1?' win':' wins'):''));
    if(d.games) h+=row('🎯 Darts',d.wins+' wins',d.games+' games');
    const w=D.bowling;
    if(w.balls) h+=row('🎳 Bowling',w.games+(w.games===1?' game':' games'),w.games?'best '+w.best+' · average '+Math.round(w.total/w.games):'no game finished yet')+row('Strikes · Spares · Gutters',w.strikes+' · '+w.spares+' · '+w.gutters,w.pins+' pins with '+w.balls+' balls');
    if(!b.shots&&!k.shots&&!k.goals&&!d.games&&!w.balls) h+='<div class="pgNote">Basketball (school gyms), hockey (rinks), darts (bars) and bowling add up here too.</div>';
    return h; }
};
window.SPORTS=SPORTS;
})();
