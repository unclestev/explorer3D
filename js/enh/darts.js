/* Darts in the bars (owner 2026-12-15: "for business identified as bars include functioning dart boards that can be played
   with accurate throwing motion. the dart boards should have option for game type and keep score").
   js/enh/interiors.js keeps a lane clear on a bar's wall (DARTS.reserve) and hangs the board there (DARTS.build). Regulation:
   bull 1.73 m up, throwing line 2.37 m from the face, 45 cm board with the standard number ring.
   Walk to the line, choose a game (501, 301, Cricket, Around the clock, Count-up; 1-4 players, double out for 501 / 301),
   then aim with the mouse or a finger (or the arrow keys), hold to draw the dart back and let go in the green: early drops
   low, late sails high. The score is on the screen and chalked beside the board.
   The rules are plain functions (DARTS.rules), so they can be checked without the game.
   window.DARTS = {reserve, build, rules, hitAt, state} */
(()=>{
'use strict';

/* ---------- the board's numbers: x right, y up from the bull, metres ---------- */
const ORDER=[20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];
const RB=.00635, ROB=.0159, T0=.099, T1=.107, D0=.162, D1=.170, FACE=.2255;
/* what a dart at (x, y) scores: {n: the number (25 = bull), m: 1/2/3, v: points, label} */
function hitAt(x,y){ const r=Math.hypot(x,y);
  if(r<=RB) return {n:25,m:2,v:50,label:'BULL'};
  if(r<=ROB) return {n:25,m:1,v:25,label:'25'};
  if(r>D1) return {n:0,m:0,v:0,label:'MISS'};
  const a=(Math.atan2(x,y)*180/Math.PI+369)%360, n=ORDER[Math.floor(a/18)], m=r>=T0&&r<=T1?3:r>=D0?2:1;
  return {n,m,v:n*m,label:(m===3?'T':m===2?'D':'')+n}; }

/* ---------- the games ---------- */
const TYPES={x501:'501',x301:'301',cricket:'Cricket',clock:'Around the clock',count:'Count-up'};
const CRICKET=[20,19,18,17,16,15,25];
function newGame(type,players,dblOut){ const x=type==='x501'?501:type==='x301'?301:0;
  return {type,dblOut:!!dblOut&&!!x,turn:0,dart:0,round:1,over:false,winner:null,turnStart:x,msg:'',last:[],
    players:Array.from({length:players},()=>({score:x,marks:{},next:1,darts:0}))}; }
function endTurn(G){ G.dart=0; G.turn=(G.turn+1)%G.players.length; if(G.turn===0) G.round++;
  if(G.type==='count'&&G.round>8){ G.over=true; G.round=8; const best=Math.max(...G.players.map(p=>p.score)); const w=G.players.map((p,i)=>p.score===best?i:-1).filter(i=>i>=0); G.winner=w.length>1?-1:w[0]; }
  G.turnStart=G.players[G.turn].score; }
const closed=(p,n)=>(p.marks[n]||0)>=3;
/* one dart lands: h from hitAt. Changes G; returns G.msg */
function apply(G,h){
  if(G.over) return G.msg;
  if(G.dart===0){ G.last=[]; G.turnStart=G.players[G.turn].score; }
  const P=G.players[G.turn]; G.dart++; P.darts++; G.last.push(h.label); G.msg=h.label==='MISS'?'Missed':h.label+(h.v?' · '+h.v:'');
  let bust=false, won=false;
  if(G.type==='x501'||G.type==='x301'){ const left=P.score-h.v;
    if(left<0||(G.dblOut&&(left===1||(left===0&&h.m!==2)))){ bust=true; P.score=G.turnStart; G.msg='Bust: back to '+P.score; }
    else { P.score=left; if(left===0) won=true; } }
  else if(G.type==='count') P.score+=h.v;
  else if(G.type==='clock'){ const want=P.next; if((want===21&&h.n===25)||h.n===want){ P.next++; G.msg=h.label+' ✓'; if(P.next>21) won=true; } }
  else if(G.type==='cricket'&&CRICKET.includes(h.n)){ for(let k=0;k<h.m;k++){
      if(!closed(P,h.n)){ P.marks[h.n]=(P.marks[h.n]||0)+1; }
      else if(G.players.some(o=>o!==P&&!closed(o,h.n))) P.score+=h.n; }
    if(CRICKET.every(n=>closed(P,n))&&G.players.every(o=>o===P||P.score>=o.score)) won=true; }
  if(won){ if(window.SPORTS) SPORTS.dart(true); G.over=true; G.winner=G.turn; G.msg=(G.players.length>1?'Player '+(G.turn+1)+' wins':'Finished in '+P.darts+' darts'); return G.msg; }
  if(bust||G.dart>=3){ const m=G.msg; endTurn(G); G.msg=m; }
  return G.msg; }
function lines(G){ const many=G.players.length>1, out=[];
  G.players.forEach((p,i)=>{ const who=(many?(i===G.turn&&!G.over?'▶ ':'   ')+'P'+(i+1)+'  ':'');
    if(G.type==='cricket') out.push(who+CRICKET.map(n=>(n===25?'B':n)+['·','/','X','Ⓧ'][Math.min(3,p.marks[n]||0)]).join(' ')+'  = '+p.score);
    else if(G.type==='clock') out.push(who+(p.next>21?'done':'next: '+(p.next===21?'bull':p.next))+'  ('+p.darts+' darts)');
    else out.push(who+(G.type==='count'?p.score+' points':p.score+' left')); });
  return out; }
const title=G=>TYPES[G.type]+(G.dblOut?' · double out':'')+(G.type==='count'?' · round '+G.round+' of 8':'');

/* ====================================================================================================================
   the room */
const inP=(p,x,y)=>{ let c=false; for(let i=0,j=p.length-1;i<p.length;j=i++){ const a=p[i],b=p[j]; if(((a[1]>y)!==(b[1]>y))&&(x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])) c=!c; } return c; };
/* a bare stretch of wall with 3 m of clear floor in front of it (P: the room plan of js/enh/interiors.js); kept clear of furniture */
function reserve(P,front){
  const q=P.q, rec=P.rec; let best=null;
  const wins=(rec.win||[]).map(w=>{ const a=rec.p[w.ei], b=rec.p[(w.ei+1)%rec.p.length], L=Math.hypot(b[0]-a[0],b[1]-a[1])||1, s=(w.s0+w.s1)/2; return {c:P.uv(a[0]+(b[0]-a[0])/L*s,a[1]+(b[1]-a[1])/L*s),h:(w.s1-w.s0)/2}; });
  for(const ok of [[1],[1,3]]){                                   /* first only free floor; then a door's walkway too */
    for(const wide of [1.5,1.05]){
      for(let i=0;i<q.length;i++){ const a=q[i], b=q[(i+1)%q.length], L=Math.hypot(b[0]-a[0],b[1]-a[1]); if(L<wide+.3) continue;
        const eu=(b[0]-a[0])/L, ev=(b[1]-a[1])/L; let nu=-ev, nv=eu; if(!inP(q,(a[0]+b[0])/2+nu*.3,(a[1]+b[1])/2+nv*.3)){ nu=-nu; nv=-nv; }
        for(let t=wide/2+.15;t<=L-wide/2-.15;t+=.25){ const wu=a[0]+eu*t+nu*.22, wv=a[1]+ev*t+nv*.22, mu=wu+nu*1.55, mv=wv+nv*1.55;
          if(mv>(front==null?P.D:front)-.3&&front!=null) continue;
          if(!P.pts(mu,mv,wide,2.9,Math.atan2(ev,eu),P.c/2).every(p=>{ const k=P.cell(p[0],p[1]); return k>=0&&ok.includes(P.st[k]); })) continue;
          if(wins.some(w=>Math.hypot(w.c[0]-wu,w.c[1]-wv)<w.h+.45)) continue;
          const score=Math.hypot(wu,wv)-(Math.abs(t-L/2))*.2; if(!best||score>best.score) best={wu,wv,nu,nv,eu,ev,score,wide}; } }
      if(best) break; }
    if(best) break; }
  if(!best) return null;
  P.markR(best.wu+best.nu*1.55,best.wv+best.nv*1.55,best.wide,2.9,Math.atan2(best.ev,best.eu),3);
  return P.darts=best; }

/* the face of the board, drawn once */
let FTEX=null;
function faceTex(){ if(FTEX) return FTEX; const S=1024, c=document.createElement('canvas'); c.width=c.height=S; const x=c.getContext('2d'), k=S/2/FACE, cx=S/2;
  const disc=(r,col)=>{ x.beginPath(); x.arc(cx,cx,r*k,0,Math.PI*2); x.fillStyle=col; x.fill(); };
  const wedge=(i,r0,r1,col)=>{ const a0=(i*18-9-90)*Math.PI/180, a1=a0+18*Math.PI/180; x.beginPath(); x.arc(cx,cx,r1*k,a0,a1); x.arc(cx,cx,r0*k,a1,a0,true); x.closePath(); x.fillStyle=col; x.fill(); };
  disc(FACE,'#141414');
  ORDER.forEach((n,i)=>{ const dk=i%2===0, single=dk?'#1b1b1b':'#e9dcb4', ring=dk?'#c2262e':'#1f7a3f';
    wedge(i,ROB,T0,single); wedge(i,T0,T1,ring); wedge(i,T1,D0,single); wedge(i,D0,D1,ring); });
  disc(ROB,'#1f7a3f'); disc(RB,'#c2262e');
  x.strokeStyle='#c9ccd0'; x.lineWidth=2.2;
  for(const r of [RB,ROB,T0,T1,D0,D1]){ x.beginPath(); x.arc(cx,cx,r*k,0,Math.PI*2); x.stroke(); }
  for(let i=0;i<20;i++){ const a=(i*18-9)*Math.PI/180; x.beginPath(); x.moveTo(cx+Math.sin(a)*ROB*k,cx-Math.cos(a)*ROB*k); x.lineTo(cx+Math.sin(a)*D1*k,cx-Math.cos(a)*D1*k); x.stroke(); }
  x.fillStyle='#f2f2f2'; x.font='600 54px Arial, Helvetica, sans-serif'; x.textAlign='center'; x.textBaseline='middle';
  ORDER.forEach((n,i)=>{ const a=i*18*Math.PI/180, r=.197*k; x.fillText(String(n),cx+Math.sin(a)*r,cx-Math.cos(a)*r); });
  FTEX=new THREE.CanvasTexture(c); FTEX.anisotropy=8; return FTEX; }

let C=null;                                                    /* the board in the room you're in */
const KEPT=new Map();                                          /* building key -> the game in progress */
const OPT={type:'x501',players:1,dbl:false};
function chalk(){ if(!C) return; const x=C.canvas.getContext('2d'), W=C.canvas.width, H=C.canvas.height;
  x.fillStyle='#1d2b24'; x.fillRect(0,0,W,H); x.strokeStyle='#7a5a36'; x.lineWidth=14; x.strokeRect(7,7,W-14,H-14);
  x.fillStyle='#eef2ea'; x.textAlign='center'; x.textBaseline='alphabetic'; x.font='bold 40px Georgia, serif'; x.fillText('DARTS',W/2,62);
  const G=C.G;
  if(!G){ x.font='26px Georgia, serif'; x.fillText('step up to',W/2,190); x.fillText('the line',W/2,224); }
  else { x.font='24px Georgia, serif'; x.fillText(TYPES[G.type],W/2,100);
    let y=146;
    G.players.forEach((p,i)=>{ x.font='bold 24px Georgia, serif'; x.fillText((i===G.turn&&!G.over?'> ':'')+'Player '+(i+1),W/2,y); y+=34;
      if(G.type==='cricket'){ x.font='20px monospace'; x.fillText(CRICKET.map(n=>['.','/','X','O'][Math.min(3,p.marks[n]||0)]).join(' '),W/2,y); y+=24; x.fillStyle='#9fb0a4'; x.fillText('20 19 18 17 16 15 B',W/2,y,W-30); x.fillStyle='#eef2ea'; y+=30; x.font='bold 30px Georgia'; x.fillText(p.score,W/2,y); y+=40; }
      else { x.font='bold 46px Georgia, serif'; x.fillText(G.type==='clock'?(p.next>21?'done':p.next===21?'bull':p.next):p.score,W/2,y+12); y+=62; } }); }
  C.tex.needsUpdate=true; }

function dartMesh(){ const g=new THREE.Group(), steel=new THREE.MeshLambertMaterial({color:0xc9ced4,emissive:0x3a3e44}), brass=new THREE.MeshLambertMaterial({color:0x8a7a4a,emissive:0x2a2410}),
    black=new THREE.MeshLambertMaterial({color:0x18181a,emissive:0x0a0a0a}), flight=new THREE.MeshBasicMaterial({color:[0xe23b3b,0x2f7de0,0xf0b429,0x2fae60][(C&&C.G?C.G.turn:0)%4],side:THREE.DoubleSide});
  /* the point is at the origin and it flies toward -z */
  const rod=(r0,r1,len,z,m)=>{ const c=new THREE.Mesh(new THREE.CylinderGeometry(r0,r1,len,8),m); c.rotation.x=-Math.PI/2; c.position.z=z+len/2; g.add(c); };
  rod(.0004,.0011,.032,0,steel); rod(.0032,.0036,.05,.032,brass); rod(.0018,.0018,.042,.082,black);
  for(const r of [0,Math.PI/2]){ const f=new THREE.Mesh(new THREE.PlaneGeometry(.034,.046),flight); f.rotation.y=Math.PI/2; const w=new THREE.Group(); w.add(f); w.rotation.z=r; w.position.z=.138; g.add(w); }
  return g; }

function build(g,rec,P,HC){
  drop(); const L=P.darts; if(!L) return;
  const a=P.xy(L.wu,L.wv), b=P.xy(L.wu+L.nu,L.wv+L.nv), nx=b[0]-a[0], ny=b[1]-a[1];       /* into the room, in the building's metres */
  const board=new THREE.Group(); board.position.set(a[0],1.73,-a[1]); board.rotation.y=Math.atan2(nx,-ny); g.add(board);   /* its +z points into the room */
  const wood=new THREE.MeshLambertMaterial({color:0x4a2f1c,emissive:0x180e08}), black=new THREE.MeshLambertMaterial({color:0x0e0e0f,emissive:0x040404});
  const back=new THREE.Mesh(new THREE.BoxGeometry(.62,.62,.02),wood); back.position.z=.01; board.add(back);
  const rim=new THREE.Mesh(new THREE.CylinderGeometry(FACE+.012,FACE+.012,.038,40),black); rim.rotation.x=Math.PI/2; rim.position.z=.039; board.add(rim);
  const face=new THREE.Mesh(new THREE.CircleGeometry(FACE,64),new THREE.MeshBasicMaterial({map:faceTex(),color:0xe8e8e8})); face.position.z=.0595; board.add(face);
  /* a lamp over it, so it reads well in a dim bar */
  const lamp=new THREE.Mesh(new THREE.BoxGeometry(.36,.035,.05),black); lamp.position.set(0,.37,.16); board.add(lamp);
  const bulb=new THREE.Mesh(new THREE.BoxGeometry(.3,.008,.03),new THREE.MeshBasicMaterial({color:0xfff2cc})); bulb.position.set(0,.349,.16); board.add(bulb);
  const canvas=document.createElement('canvas'); canvas.width=300; canvas.height=512; const tex=new THREE.CanvasTexture(canvas); tex.anisotropy=4;
  const side=L.wide>1.3?1:0;
  const slate=new THREE.Mesh(new THREE.PlaneGeometry(side?.42:.34,side?.72:.58),new THREE.MeshBasicMaterial({map:tex})); slate.position.set(side?.55:.49,0,.035); board.add(slate);
  /* the throwing line: a brass strip on the floor, 2.37 m out from the face */
  const oche=new THREE.Mesh(new THREE.BoxGeometry(.75,.02,.05),new THREE.MeshLambertMaterial({color:0xc9a14a,emissive:0x4a3810})); oche.position.set(0,-1.718,.06+2.37+.03); board.add(oche);
  const aim=new THREE.Mesh(new THREE.RingGeometry(.0055,.0085,24),new THREE.MeshBasicMaterial({color:0x35e0ff,depthTest:false,transparent:true})); aim.visible=false; aim.renderOrder=8; board.add(aim);
  const view=new THREE.Group(), A=PLAY.arms(.42); view.add(A.group); view.visible=false; g.add(view);
  const stand=.06+2.37+.06;
  C={key:rec.key,g,board,aim,canvas,tex,view,A,nx,ny,stand:[a[0]+nx*stand,a[1]+ny*stand],hdg:Math.atan2(-nx,-ny),darts:[],hand:null,fly:null,
    mode:'off',st:'ready',t:0,q:0,ax:0,ay:0,sway:0,G:KEPT.get(rec.key)||null,clearT:0};
  board.traverse(o=>{ if(o.isMesh){ o.frustumCulled=false; if(!o.renderOrder) o.renderOrder=1; } }); PLAY.draw(view); chalk(); }
function drop(){ leave(); if(C&&C.A&&C.A.drop) C.A.drop(); C=null; }

/* ---------- the aiming screen ---------- */
const veil=document.createElement('div'); veil.style.cssText='position:fixed;inset:0;z-index:15;display:none;touch-action:none;cursor:crosshair'; document.body.appendChild(veil);
let drag=null;
function pointAim(e){ if(!C||C.mode!=='play'||typeof camera==='undefined') return;   /* (game.js's const: not on window) */
  const touch=e.pointerType==='touch', y=e.clientY-(touch?70:0);                      /* the aim sits above a finger, so you can see it */
  const ray=new THREE.Raycaster(); ray.setFromCamera({x:e.clientX/innerWidth*2-1,y:-(y/innerHeight)*2+1},camera);
  C.board.updateWorldMatrix(true,false);
  const inv=new THREE.Matrix4().copy(C.board.matrixWorld).invert(), o=ray.ray.origin.clone().applyMatrix4(inv), d=ray.ray.origin.clone().add(ray.ray.direction).applyMatrix4(inv).sub(o);
  if(Math.abs(d.z)<1e-9) return; const t=(.0595-o.z)/d.z; if(t<0) return;
  C.ax=PLAY.clamp(o.x+d.x*t,-.26,.26); C.ay=PLAY.clamp(o.y+d.y*t,-.26,.26); }
veil.addEventListener('pointerdown',e=>{ e.preventDefault(); e.stopPropagation(); drag=e.pointerId; try{ veil.setPointerCapture(drag); }catch(err){} pointAim(e); PLAY.setHeld(true); });
veil.addEventListener('pointermove',e=>{ if(e.pointerType!=='touch'||drag===e.pointerId) pointAim(e); });
const lift=e=>{ if(drag!==e.pointerId) return; drag=null; PLAY.setHeld(false); };
veil.addEventListener('pointerup',lift); veil.addEventListener('pointercancel',lift); veil.addEventListener('lostpointercapture',lift);

function clearDarts(){ for(const d of C.darts) C.board.remove(d); C.darts=[]; }
function start(){ if(!C) return; C.G=newGame(OPT.type,OPT.players,OPT.dbl); KEPT.set(C.key,C.G); clearDarts(); chalk(); stepUp(); }
function stepUp(){ if(!C||!C.G) return; C.mode='play'; C.st='ready'; C.t=0; C.ax=0; C.ay=0; C.aim.visible=true; C.view.visible=true; veil.style.display='block';
  const f=window.WALK&&WALK.fpv; if(f){ if(C.fov0==null) C.fov0=f.fov; f.fov=30; } }       /* narrow the view: the board fills more of the screen */
function leave(){ drag=null; veil.style.display='none'; PLAY.setHeld(false);
  if(!C) return; if(C.fov0!=null&&window.WALK&&WALK.fpv){ WALK.fpv.fov=C.fov0; C.fov0=null; if(typeof LOOK!=='undefined') LOOK.pitch=0; }
  C.mode='off'; C.aim.visible=false; C.view.visible=false; if(C.fly){ C.board.remove(C.fly.m); C.fly=null; C.st='ready'; } }

/* ---------- the throw ---------- */
const READY=[.048,-.088,-.42], BACK=[.038,-.055,-.34], FLICK=[.03,-.052,-.48];
function throwDart(q,rand){
  const off=q-.7, err=Math.abs(off)<.045?0:off-Math.sign(off)*.045, R=rand||Math.random, g=()=>(R()+R()+R()-1.5)*.6;
  /* where it will land: your aim, the sway of your hand, a few millimetres of chance, and early / late release */
  const tx=C.ax+C.sway*.0035*Math.sin(C.t*5.1)+g()*.004+Math.abs(err)*g()*.05, ty=C.ay+C.sway*.0035*Math.cos(C.t*3.7)+g()*.004+err*.34;
  C.view.updateMatrix(); C.board.updateMatrix();
  const p0=PLAY.toRoom(C.view,C.pos||FLICK).applyMatrix4(new THREE.Matrix4().copy(C.board.matrix).invert());   /* from your hand, in the board's frame */
  const T=.3, end=new THREE.Vector3(tx,ty,.052), v=end.clone().sub(p0); v.y+=.5*9.81*T*T; v.multiplyScalar(1/T);
  const m=dartMesh(); C.board.add(m); PLAY.draw(m); m.position.copy(p0);
  C.fly={m,p0,v,T,t:0,end,hit:hitAt(tx,ty)}; PLAY.sfx.throwing(); }
function land(){ const F=C.fly; C.fly=null; const wall=Math.hypot(F.end.x,F.end.y)>FACE+.012;
  if(wall) F.m.position.z=.022; else F.m.position.copy(F.end);
  C.darts.push(F.m); PLAY.sfx.dart();
  const G=C.G, turn=G.turn; const msg=apply(G,F.hit); toast('🎯 '+msg,1300); chalk();
  if(G.turn!==turn||G.over||(G.players.length===1&&G.dart===0)) C.clearT=1.6; }

function step(dt,rec,me,io){
  if(!C) return null;
  if(!me||!rec||rec.key!==C.key){ leave(); return null; }
  C.me=me; C.t+=dt;
  if(C.clearT>0){ C.clearT-=dt; if(C.clearT<=0) clearDarts(); }
  const near=Math.hypot(me.x-C.stand[0],me.y-C.stand[1])<1.3;
  if(C.mode!=='play'){
    if(C.mode==='menu'&&!near) C.mode='off';
    if(C.mode==='off'){ if(!near) return null;
      const b=[{t:'🎯 Play darts (Enter)',f:()=>{ C.mode='menu'; }}]; if(C.G&&!C.G.over) b.push({t:'Resume '+TYPES[C.G.type],f:stepUp,go:true});
      return {hud:'🎯 Dart board'+(C.G?'\n'+title(C.G)+': '+lines(C.G).join('  '):''),buttons:b,power:null}; }
    const next=(k)=>()=>{ const K=Object.keys(TYPES); if(k==='type') OPT.type=K[(K.indexOf(OPT.type)+1)%K.length]; else if(k==='players') OPT.players=OPT.players%4+1; else OPT.dbl=!OPT.dbl; };
    const b=[{t:'Game: '+TYPES[OPT.type]+' ⇄',f:next('type')},{t:'Players: '+OPT.players+' ⇄',f:next('players')}];
    if(OPT.type==='x501'||OPT.type==='x301') b.push({t:'Double out: '+(OPT.dbl?'on':'off'),f:next('dbl')});
    b.push({t:'Start',f:start,go:true},{t:'Cancel',f:()=>{ C.mode='off'; }});
    return {hud:'🎯 Choose a game',buttons:b,power:null}; }
  /* at the line: feet planted, eyes on the board */
  const r=rec; S.lng=r.cx+C.stand[0]/r.kx; S.lat=r.cy+C.stand[1]/r.ky; S.hdg=(C.hdg*180/Math.PI+360)%360; LOOK.yaw=0; LOOK.pitch=5.7; /* a touch low, so the board sits above the meter and buttons */
  me.x=C.stand[0]; me.y=C.stand[1]; me.hdg=C.hdg; me.pitch=me.chase?0:-.6*Math.PI/180; PLAY.eye(C.view,me);
  const G=C.G, K=window.CTRL;
  if(K&&K.held){ const sp=.11*dt; C.ax=PLAY.clamp(C.ax+((K.held('steerR')?1:0)-(K.held('steerL')?1:0))*sp,-.26,.26); C.ay=PLAY.clamp(C.ay+((K.held('gas')?1:0)-(K.held('brake')?1:0))*sp,-.26,.26); }
  const busy=C.fly||C.clearT>0||G.over;
  let hand=READY, q=null, snap=0;
  if(C.st==='ready'){ if(io.down&&!busy){ C.st='charge'; C.t=0; } }
  else if(C.st==='charge'){ C.q=PLAY.pingpong(C.t,1.15); q=C.q; const k=PLAY.ease(C.t/.5); hand=PLAY.mix(READY,BACK,k); C.sway=Math.max(.15,1-C.t*1.6)+Math.max(0,C.t-2.2)*.6;   /* steadies, then tires */
    if(io.up){ if(C.t<.2) C.st='ready'; /* a quick tap only aims */ else { C.st='flick'; C.from=hand; C.t=0; } } }
  else if(C.st==='flick'){ const k=C.t/.11; hand=PLAY.mix(C.from,FLICK,PLAY.ease(k)); snap=PLAY.ease(k); q=C.q; C.pos=hand; if(k>=.8){ C.pos=hand; throwDart(C.q); C.st='follow'; C.t=0; } }
  else if(C.st==='follow'){ hand=FLICK; snap=1; if(C.t>.4){ C.st='back'; C.t=0; } }
  else if(C.st==='back'){ const k=PLAY.ease(C.t/.3); hand=PLAY.mix(FLICK,READY,k); snap=1-k; if(C.t>=.3) C.st='ready'; }
  if(C.A.body) C.A.body(!!me.chase,{});
  C.A.L.show(false);
  const elbow=[.22,-.55,-.30], dartAt=[hand[0],hand[1]+.004,hand[2]-.02];
  if(C.A.R.pinch){ if(snap<.6) C.A.R.pinch(dartAt,elbow); else C.A.R.pose([hand[0]+.03,hand[1]-.03,hand[2]-.01],[-.05,.1,-1],[-.2,-1,0],elbow,.3); }
  else C.A.R.set([hand[0]+.012,hand[1]-.05,hand[2]+.015],[-.35-snap*1.05,0,.15]);
  /* the dart in your fingers */
  const holding=(C.st==='ready'||C.st==='charge'||C.st==='flick')&&!busy;
  if(!C.hand){ C.hand=dartMesh(); C.hand.scale.setScalar(.6); C.view.add(C.hand); PLAY.draw(C.hand); }
  C.hand.visible=holding; C.hand.position.set(hand[0],hand[1]+.004,hand[2]-.04); C.hand.rotation.x=.06;
  if(holding){ const col=[0xe23b3b,0x2f7de0,0xf0b429,0x2fae60][G.turn%4]; C.hand.traverse(o=>{ if(o.isMesh&&o.material.isMeshBasicMaterial) o.material.color.setHex(col); }); }
  if(C.fly){ const F=C.fly; F.t=Math.min(F.T,F.t+dt); const t=F.t; F.m.position.set(F.p0.x+F.v.x*t,F.p0.y+F.v.y*t-.5*9.81*t*t,F.p0.z+F.v.z*t);
    F.m.lookAt(F.m.getWorldPosition(new THREE.Vector3()).sub(new THREE.Vector3(F.v.x,F.v.y-9.81*t,F.v.z).applyQuaternion(C.board.getWorldQuaternion(new THREE.Quaternion()))));
    if(t>=F.T) land(); }
  const w=C.st==='charge'?C.sway*.0035:0; C.aim.position.set(C.ax+w*Math.sin(C.t*5.1),C.ay+w*Math.cos(C.t*3.7),.0615); C.aim.visible=!G.over;
  const who=G.players.length>1?'Player '+(G.turn+1)+' · ':'';
  const hud='🎯 '+title(G)+'\n'+lines(G).join('\n')+'\n'+(G.over?(G.winner===-1?'A tie':G.msg):who+'dart '+(G.dart+1)+' of 3'+(G.last.length&&G.dart?' · '+G.last.join(', '):'')+(G.dart===0&&!G.last.length?'\nAim, hold, let go in the green':''));
  const buttons=G.over?[{t:'Play again',f:start,go:true},{t:'Change game',f:()=>{ leave(); C.mode='menu'; }},{t:'Step back',f:leave}]
    :[{t:'🎯 Hold to throw (Space)',hold:true,go:true},{t:'Change game',f:()=>{ leave(); C.mode='menu'; }},{t:'Step back',f:leave}];
  return {hud,buttons,body:!!me.chase&&C.view.visible,power:C.st==='charge'||C.st==='flick'?C.q:null,sweet:.7}; }
function act(){ if(!C||!C.me) return false;
  if(C.mode==='play'){ leave(); return true; }
  if(Math.hypot(C.me.x-C.stand[0],C.me.y-C.stand[1])>=1.3) return false;
  if(C.mode==='menu') start(); else if(C.G&&!C.G.over) stepUp(); else C.mode='menu';
  return true; }
PLAY.register({step,drop,leave,act,locked:()=>!!(C&&C.mode==='play')});
window.DARTS={reserve,build,hitAt,rules:{newGame,apply,lines,TYPES,ORDER,CRICKET},state:()=>C,start,throwAt:(x,y,q)=>{ if(!C||C.mode!=='play') return false; C.ax=x; C.ay=y; C.sway=0; C.view.updateMatrix(); C.pos=FLICK; throwDart(q==null?.7:q,()=>.5); return true; }};
})();
