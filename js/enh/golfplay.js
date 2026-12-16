/* Playing golf (owner 2026-12-15: "when you get there you can check in at the proshop and then get a golf cart to golf the
   course? club selection should be available... the game could keep score for you"). The courses come from js/enh/golf.js.
   - Near a course's clubhouse (or its first tee when none is mapped) a Check in button appears. A round is only scored once you
     check in. You get a golf cart (built here, original) on the first tee; your own vehicle waits and comes back afterwards.
   - At your ball, ADDRESS IT (Enter or the button): steer aims, gas / brake changes club, hold SHOOT and let go on the green
     mark of the meter. Water costs a stroke and a drop, out of bounds a stroke and a replay. 10 strokes picks the ball up.
   - The same shot engine runs the driving range games (js/enh/golfrange.js).
   window.GOLF = {input, act, start(session), end(), state, clubs, simulate, cartModel} */
(()=>{
'use strict';
const {safe,onReady,onTick}=YD;
const hyp=Math.hypot, clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), RAD=Math.PI/180;
/* name, total distance in metres with a full swing off grass (flight + roll), share that rolls, flight height, spread in degrees */
const CLUBS=[['Driver',235,.13,.13,3],['3 wood',212,.11,.13,2.8],['5 wood',194,.09,.14,2.6],['4 iron',176,.08,.14,2.2],['5 iron',164,.07,.15,2],['6 iron',152,.07,.16,1.9],
  ['7 iron',140,.06,.17,1.8],['8 iron',128,.05,.18,1.7],['9 iron',115,.04,.2,1.6],['Pitching wedge',100,.03,.22,1.5],['Sand wedge',70,.02,.26,1.6],['Putter',0,1,0,.5]].map(c=>({name:c[0],d:c[1],roll:c[2],high:c[3],spread:c[4]}));
const PUTTER=CLUBS.length-1;
const lieFactor=(lie,i)=>lie==='bunker'?(i===10?.9:.55):lie==='rough'?(i===0?.68:.84):lie==='ground'?(i===0?.75:.86):lie==='fairway'&&i===0?.95:1;
const ywd=m=>Math.round(m*1.09361), ft=m=>Math.round(m*3.28084);

/* ---------- the panel ---------- */
const css=document.createElement('style');
css.textContent=`#golfHud{position:fixed;left:50%;top:calc(var(--st,8px) + 4px);transform:translateX(-50%);z-index:32;display:none;width:max-content;max-width:min(62vw,520px);font:600 14px/1.45 system-ui,sans-serif;color:#f8fafc;background:rgba(15,23,42,.86);border-radius:12px;padding:7px 14px;text-align:center;white-space:pre-line;pointer-events:none}
#golfBar{position:fixed;left:0;right:0;bottom:calc(var(--sb,10px) + var(--ctl-h,120px) + var(--gap,10px));z-index:33;display:flex;flex-direction:column;align-items:center;gap:8px;pointer-events:none}
#golfBar .row{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;max-width:96vw}
#golfBar button{pointer-events:auto;font:600 15px system-ui,sans-serif;padding:11px 16px;border-radius:12px;border:0;background:rgba(20,24,32,.88);color:#fff;box-shadow:0 3px 10px rgba(0,0,0,.4);touch-action:none;user-select:none;-webkit-user-select:none}
#golfBar button.go{background:#15803d}
#golfMeter{display:none;position:relative;width:min(260px,64vw);height:16px;border-radius:8px;background:rgba(15,23,42,.85);overflow:hidden;box-shadow:0 0 0 2px rgba(255,255,255,.35)}
#golfMeter i{position:absolute;left:0;top:0;bottom:0;width:0;background:#f59e0b}
#golfMeter b{position:absolute;top:0;bottom:0;width:4%;background:#22c55e}
#golfBar #golfHud{position:static;transform:none;max-width:92vw;font-size:13px;line-height:1.35;padding:5px 12px}
#golfCard{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:60;display:none;max-width:96vw;max-height:86vh;overflow:auto;background:#f8fafc;color:#0f172a;border-radius:14px;padding:14px 16px;font:13px/1.3 system-ui,sans-serif;box-shadow:0 12px 40px rgba(0,0,0,.5)}
#golfCard h3{margin:0 0 8px;font-size:16px}
#golfCard table{border-collapse:collapse;margin:0 0 8px}
#golfCard td,#golfCard th{border:1px solid #cbd5e1;padding:3px 6px;text-align:center;min-width:20px}
#golfCard button{font:600 14px system-ui,sans-serif;padding:9px 16px;border-radius:10px;border:0;background:#15803d;color:#fff}`;
document.head.appendChild(css);
const el=(tag,id)=>{ const e=document.createElement(tag); if(id) e.id=id; return e; };
const hud=el('div','golfHud'), bar=el('div','golfBar'), meterEl=el('div','golfMeter'), fill=el('i'), mark=el('b'), row=el('div'), card=el('div','golfCard');
row.className='row'; meterEl.append(fill,mark); bar.append(meterEl,row); document.body.append(hud,bar,card);
const narrow=window.matchMedia('(max-width:600px)'), seat=()=>{ if(narrow.matches) bar.prepend(hud); else document.body.appendChild(hud); };
narrow.addEventListener('change',seat); seat();
let barSig='', hudText='', touchHeld=false, acts={};
function buttons(list){ const sig=list.map(b=>b.t+(b.hold?'~':'')).join('|'); acts=list; if(sig===barSig) return; barSig=sig; row.textContent='';
  list.forEach((b,i)=>{ const e=el('button'); e.textContent=b.t; if(b.go) e.className='go';
    e.addEventListener('pointerdown',v=>{ v.preventDefault(); v.stopPropagation(); if(b.hold){ touchHeld=true; try{ e.setPointerCapture(v.pointerId); }catch(err){} } });
    if(b.hold){ const up=()=>{ touchHeld=false; }; for(const n of ['pointerup','pointercancel','lostpointercapture']) e.addEventListener(n,up); }
    e.addEventListener('click',v=>{ v.stopPropagation(); e.blur(); const a=acts[i]; if(a&&!a.hold&&a.f) safe('golf button',a.f); });
    row.appendChild(e); }); }
function say(t){ if(t===hudText) return; hudText=t; hud.textContent=t; hud.style.display=t?'block':'none'; }
function meter(p,m){ meterEl.style.display=p==null?'none':'block'; if(p==null) return; fill.style.width=(p*100).toFixed(1)+'%'; mark.style.left=(clamp(m,.02,.98)*100-2)+'%'; }
const sfx=n=>safe('golf sound',()=>window.PLAY&&PLAY.sfx&&n(PLAY.sfx));

/* ---------- where the ball and your aim show on the map ---------- */
const EMPTY={type:'FeatureCollection',features:[]};
let shown='';
function marks(S_){
  if(!styleReady) return;
  if(!map.getSource('gaim')){ map.addSource('gaim',{type:'geojson',data:EMPTY});
    map.addLayer({id:'gaim-fill',type:'fill',source:'gaim',filter:['==',['geometry-type'],'Polygon'],paint:{'fill-color':['get','c'],'fill-opacity':['get','a']}});
    map.addLayer({id:'gaim-line',type:'line',source:'gaim',filter:['==',['geometry-type'],'LineString'],paint:{'line-color':'#ffffff','line-width':2,'line-dasharray':[2,2],'line-opacity':.85}});
    map.addLayer({id:'gaim-dot',type:'circle',source:'gaim',filter:['==',['geometry-type'],'Point'],paint:{'circle-radius':['get','r'],'circle-color':['get','c'],'circle-stroke-color':'#111827','circle-stroke-width':1.5,'circle-pitch-alignment':'map'}}); shown=''; }
  const F=[], G=S_;
  if(G){ const ll=p=>G.frame.ll(p[0],p[1]);
    const ring=(c,r,col,a)=>{ const q=Array.from({length:25},(_,i)=>ll([c[0]+Math.cos(i*Math.PI/12)*r,c[1]+Math.sin(i*Math.PI/12)*r])); F.push({type:'Feature',properties:{c:col,a},geometry:{type:'Polygon',coordinates:[q]}}); };
    for(const t of G.targets||[]){ ring(t.p,t.r,t.c||'#f8fafc',.55); ring(t.p,t.r*.66,'#2563eb',.6); ring(t.p,t.r*.33,'#dc2626',.7); }
    if(G.phase==='aim'||G.phase==='charge'){ const to=G.preview; F.push({type:'Feature',properties:{},geometry:{type:'LineString',coordinates:[ll(G.ball),ll(to)]}}); ring(to,G.club===PUTTER?.25:Math.max(2,hyp(to[0]-G.ball[0],to[1]-G.ball[1])*.035),'#facc15',.45); }
    if(G.phase!=='fly') F.push({type:'Feature',properties:{r:4,c:'#ffffff'},geometry:{type:'Point',coordinates:ll(G.ball)}}); }
  const sig=JSON.stringify(F); if(sig!==shown){ shown=sig; map.getSource('gaim').setData({type:'FeatureCollection',features:F}); if(typeof dirty!=='undefined') dirty=true; } }

/* ---------- the ball in the air (car layer) ---------- */
let ball3=null, shade3=null;
function ballMesh(){ if(ball3) return; ball3=new THREE.Mesh(new THREE.SphereGeometry(1,12,8),new THREE.MeshBasicMaterial({color:0xffffff,depthTest:false}));
  shade3=new THREE.Mesh(new THREE.CircleGeometry(1,12),new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:.35,depthTest:false})); shade3.rotation.x=-Math.PI/2;
  ball3.renderOrder=20; shade3.renderOrder=19; scene.add(ball3,shade3); }
function place3(p,h){ ballMesh(); const G=P, ll=G.frame.ll(p[0],p[1]);
  const mm=78271.517*Math.cos(S.lat*RAD)/Math.pow(2,S.zoom), dx=(ll[0]-S.lng)*111320*Math.cos(S.lat*RAD), dy=(ll[1]-S.lat)*111320, b=S.camB*RAD;
  const x=(dx*Math.cos(b)-dy*Math.sin(b))/mm, z=-(dx*Math.sin(b)+dy*Math.cos(b))/mm;
  ball3.position.set(x,(h+.1)/mm,z); ball3.scale.setScalar(.13/mm); shade3.position.set(x,.03/mm,z); shade3.scale.setScalar(.14/mm);
  ball3.visible=shade3.visible=true; }
const hide3=()=>{ if(ball3) ball3.visible=shade3.visible=false; };

/* ---------- the shot engine ----------
   A session: {frame, ball:[x,y], pin:[x,y]|null, lie(x,y), out(x,y), targets, stroke(result), hud(), buttons(), teeClubs} */
let P=null;
const D=()=>({x:Math.sin(P.hdg*RAD),y:Math.cos(P.hdg*RAD)});
const bearing=(a,b)=>(Math.atan2(b[0]-a[0],b[1]-a[1])/RAD+360)%360;
const toPin=()=>P.pin?hyp(P.pin[0]-P.ball[0],P.pin[1]-P.ball[1]):null;
/* how far a full swing of this club goes from here */
function reach(i){ const lie=P.lie(P.ball[0],P.ball[1]); if(i===PUTTER){ const d=toPin(); return d==null?20:clamp(d*1.6,3,35); } return CLUBS[i].d*lieFactor(lie,i); }
function pickClub(){ const lie=P.lie(P.ball[0],P.ball[1]), d=toPin(); if(lie==='green') return PUTTER; if(d==null) return 0;
  for(let i=PUTTER-1;i>=0;i--){ if(i===0&&lie!=='tee') continue; if(CLUBS[i].d*lieFactor(lie,i)>=d) return i; }
  return lie==='tee'?0:1; }
const need=()=>{ const d=toPin(); return clamp(d==null?.85:d/reach(P.club),.08,.96); };
function preview(){ const d=D(), L=reach(P.club)*need(); P.preview=[P.ball[0]+d.x*L,P.ball[1]+d.y*L]; }
function newShot(){ P.club=pickClub(); P.hdg=P.pin?bearing(P.ball,P.pin):P.hdg; preview(); }

/* the whole shot worked out at once: where it flies, where it rolls, and what happens. seed stands in for a shaky hand. */
function simulate(power,seed){
  const C=CLUBS[P.club], lie=P.lie(P.ball[0],P.ball[1]), putt=P.club===PUTTER;
  const rnd=k=>{ const v=Math.sin(seed*12.9898+k*78.233)*43758.5453; return (v-Math.floor(v))*2-1; };
  const over=Math.max(0,power-.93), spread=C.spread*(lie==='rough'?1.7:lie==='bunker'?1.5:1)+over*90;
  const h=(P.hdg+rnd(1)*spread)*RAD, dx=Math.sin(h), dy=Math.cos(h), total=reach(P.club)*power*(1+rnd(2)*(putt?.015:.035));
  const at=s=>[P.ball[0]+dx*s,P.ball[1]+dy*s];
  let carry=putt?0:total*(1-C.roll), roll=total-carry;
  if(carry){ const on=P.lie(...at(carry)); if(on==='water') return {from:P.ball.slice(),carry,roll:0,dx,dy,high:carry*C.high,end:at(carry),water:true,total:carry};
    roll*=on==='green'?.5:on==='bunker'?0:on==='rough'?.3:on==='ground'?.45:1; }
  /* roll in half-metre steps: cup, water, sand */
  let s=carry, holed=false, water=false;
  for(const end=carry+roll; s<end; ){ const n=Math.min(end,s+(putt?.1:.5)), p=at(n), on=P.lie(p[0],p[1]);
    if(P.pin&&YD.psd(P.pin[0],P.pin[1],...at(s),p[0],p[1])[0]<(putt?.22:.35)&&end-n<(putt?2.5:5)){ s=n; holed=true; break; }
    s=n; if(on==='water'){ water=true; break; } if(on==='bunker'&&!putt) break; }
  if(P.pin&&!holed&&!water&&hyp(at(s)[0]-P.pin[0],at(s)[1]-P.pin[1])<(putt?.3:.35)) holed=true;
  return {from:P.ball.slice(),carry,roll:s-carry,dx,dy,high:carry*C.high,end:holed?P.pin.slice():at(s),holed,water,total:s}; }

function hit(power){
  const R=simulate(power,(performance.now()%100000)/97);
  R.tc=R.carry?1.1+R.carry/80:0; R.tr=R.roll>0?Math.min(3,.5+R.roll/9):0; R.t=0; R.stance=[S.lat,S.lng]; window.GOLF.hidden=true;
  P.shot=R; P.phase='fly'; sfx(f=>P.club===PUTTER?f.bounce(.5):f.dart()); }
function flying(dt){
  const R=P.shot; R.t+=dt; let s, h=0;
  if(R.t<R.tc){ const u=R.t/R.tc; s=R.carry*u; h=4*u*(1-u)*R.high*.6; }
  else{ const u=R.tr?clamp((R.t-R.tc)/R.tr,0,1):1; s=R.carry+R.roll*(1-(1-u)*(1-u)); if(!R.down&&R.tc){ R.down=true; sfx(f=>R.water?f.swish():f.bounce(.8)); } }
  const p=[R.from[0]+R.dx*s,R.from[1]+R.dy*s], end=R.t>=R.tc+R.tr;
  /* the eye follows the ball from a few metres behind */
  const ll=P.frame.ll(p[0]-R.dx*5,p[1]-R.dy*5); S.lng=ll[0]; S.lat=ll[1]; S.hdg=P.hdg;
  place3(end&&R.holed?P.pin:p,end?0:h);
  if(R.t>=R.tc+R.tr+1.4) rest(); }
function rest(){
  const R=P.shot; hide3(); S.lat=R.stance[0]; S.lng=R.stance[1]; window.GOLF.hidden=false;
  P.phase='drive'; P.shot=null; if(R.holed) sfx(f=>f.rim(1));
  P.stroke(R);                                                     /* the session moves the ball, scores it, or ends */
  if(P&&P.phase==='drive'&&P.again()) stand(); }

/* ---------- standing over the ball ---------- */
function spot(){ const d=D(); return P.frame.ll(P.ball[0]-d.x*.35-d.y*.75, P.ball[1]-d.y*.35+d.x*.75); }
function stand(){ newShot(); P.phase='aim'; P.g=0; const ll=spot(); S.lng=ll[0]; S.lat=ll[1]; S.hdg=P.hdg; S.v=0; }
const ballDist=()=>{ const q=P.frame.xy(S.lat,S.lng); return hyp(q[0]-P.ball[0],q[1]-P.ball[1]); };
const inReach=()=>ballDist()<(mode==='car'?16:9);
function address(){
  if(!P||P.phase!=='drive') return false;
  if(!inReach()) return false;
  if(mode==='car'){ if(Math.abs(S.v)>1.4){ toast('Stop the cart first',1600); return true; } WALK.toggle(); }
  if(mode!=='walk') return false;
  stand(); return true; }
function stepBack(){ if(P&&(P.phase==='aim'||P.phase==='charge')) P.phase='drive'; }
function changeClub(k){ if(!P||P.phase!=='aim') return; P.club=(P.club+k+CLUBS.length)%CLUBS.length; preview(); }

/* steering aims and gas / brake change club while you stand over the ball (js/game.js calls this every frame) */
function input(st,gas,dt){
  if(!P||P.phase==='drive') return null;
  if(P.phase==='aim'){ if(Math.abs(st)>.04){ P.hdg=(P.hdg+st*Math.abs(st)*(P.club===PUTTER?18:40)*dt+360)%360; preview(); }
    const g=gas>.45?1:gas<-.45?-1:0; if(g&&g!==P.g) changeClub(g>0?-1:1); P.g=g; }
  return [0,0]; }

let last=0, wasHeld=false;
FRAME_HOOKS.push(function golfFrame(){
  const now=performance.now(), dt=Math.min(.25,(now-last)/1000||.016); last=now;   /* real time, so a slow phone's meter and flight keep their pace */
  if(!P){ return false; }
  if(mode!=='walk'&&P.phase!=='drive'){ if(P.phase==='fly') rest(); if(P) P.phase='drive'; hide3(); }
  if(window.COCKPIT&&COCKPIT.on&&mode==='car'){ COCKPIT.toggle(); toast('The golf cart is driven from behind',1800); }
  const held=!!((window.CTRL&&CTRL.held('shoot'))||touchHeld), down=held&&!wasHeld, up=!held&&wasHeld; wasHeld=held;
  if(!P) return false;
  if(P.phase==='aim'){ if(down){ P.phase='charge'; P.t0=now; } const ll=spot(); S.lng=ll[0]; S.lat=ll[1]; S.hdg=P.hdg; S.v=0; }
  if(P.phase==='charge'){ const k=((now-P.t0)/1000/1.25)%2; P.power=k<1?k:2-k; S.hdg=P.hdg; if(up) hit(Math.max(.04,P.power)); }
  if(P&&P.phase==='fly') flying(dt);
  panel();
  return !!P&&P.phase!=='drive'; });

function panel(){
  if(!P) return;
  const b=[], lie=P.lie(P.ball[0],P.ball[1]), C=CLUBS[P.club]; let t=P.hud();
  if(P.phase==='drive'){
    if(inReach()) b.push({t:'⛳ Address the ball (Enter)',f:address,go:true});
    else t+='\nYour ball: '+ywd(ballDist())+' yd away'+(mode==='walk'?'':' · drive up to it'); }
  else if(P.phase==='aim'||P.phase==='charge'){
    const d=toPin(), far=P.club===PUTTER?ft(reach(P.club))+' ft':ywd(reach(P.club))+' yd';
    t+='\n'+C.name+' (up to '+far+') · '+lie+(d==null?'':' · pin '+(lie==='green'?ft(d)+' ft':ywd(d)+' yd'))+'\nSteer to aim · gas / brake change club · let go on the green mark';
    b.push({t:'◀ Longer',f:()=>changeClub(-1)},{t:'🏌️ Hold to swing (Space)',hold:true,go:true},{t:'Shorter ▶',f:()=>changeClub(1)},{t:'Step back',f:stepBack}); }
  if(P.phase!=='fly') for(const x of P.buttons()) b.push(x);
  say(t); buttons(b); meter(P.phase==='charge'?P.power:null,need()); marks(P); }

function start(session){ end(); P=session; P.phase='drive'; P.club=0; P.preview=P.ball.slice(); panel(); }
function end(){ window.GOLF.hidden=false; P=null; hide3(); say(''); buttons([]); meter(null); marks(null); touchHeld=false; }

/* ---------- the golf cart: your vehicle for the round ---------- */
function cartModel(key){
  if(MODELS[key]) return;
  const g=new THREE.Group(), mats=[], M=(c,o)=>{ const m=new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:.55,metalness:.1},o||{})); mats.push(m); return m; };
  const white=M(0xf2f4f5), green=M(0x1f6b43), black=M(0x17181a,{roughness:.85}), alu=M(0xb9bec4,{metalness:.8,roughness:.35}), tan=M(0xd8c59c),
    head=M(0xe8eef5,{emissive:0xfff6e0,emissiveIntensity:.4}), tail=M(0x6a0a06,{emissive:0xff1008,emissiveIntensity:.05});
  const box=(w,h,d,m,x,y,z)=>{ const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m); o.position.set(x,y,z); g.add(o); return o; };
  const cyl=(r,h,m,x,y,z,p)=>{ const o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,14),m); o.position.set(x,y,z); (p||g).add(o); return o; };
  box(1.16,.14,2.2,white,0,.42,0); box(1.14,.3,.5,white,0,.62,.86); box(1.0,.06,.5,white,0,.8,.82);   /* floor, nose */
  box(1.16,.34,.62,white,0,.62,-.72); box(1.05,.14,.5,tan,0,.86,-.45); box(1.05,.5,.12,tan,0,1.18,-.74);  /* rear body, seat */
  box(1.24,.07,1.55,green,0,1.95,-.12);                                                                  /* roof */
  for(const x of [-.54,.54]){ const a=cyl(.022,1.2,alu,x,1.38,.58); a.rotation.x=-.12; cyl(.022,1.25,alu,x,1.36,-.8); }
  const col=cyl(.025,.55,black,.28,.92,.62); col.rotation.x=-.55; const wh=new THREE.Mesh(new THREE.TorusGeometry(.16,.022,8,20),black); wh.position.set(.28,1.16,.47); wh.rotation.x=1.0; g.add(wh);
  for(const x of [-.25,.25]){ cyl(.13,.8,x<0?green:black,x,1.0,-1.07); for(let i=0;i<4;i++){ const sx=x-.06+i*.04; cyl(.008,.34,alu,sx,1.5,-1.07+(i%2)*.05); box(.05,.035,.03,black,sx,1.68,-1.07+(i%2)*.05); } }
  for(const x of [-.4,.4]){ box(.16,.1,.04,head,x,.64,1.12); box(.14,.09,.04,tail,x,.66,-1.04); }
  const wheels=[];
  for(const [x,z,front] of [[-.55,.78,true],[.55,.78,true],[-.55,-.72,false],[.55,-.72,false]]){ const w=new THREE.Group(); w.position.set(x,.23,z); w.rotation.order='YXZ';
    cyl(.23,.2,black,0,0,0,w).rotation.z=Math.PI/2; cyl(.11,.215,alu,0,0,0,w).rotation.z=Math.PI/2; g.add(w); wheels.push({o:w,front}); }
  g.rotation.y=Math.PI; body.add(g); MODELS[key]={g,wheels,r:.23,tail,head,mats,photos:[],tailPhoto:false,lit:-1}; dirty=true; }

/* Enter (js/enh/controls.js): step up to the ball, or back from it */
function act(){ if(P){ if(P.phase==='drive') return address(); if(P.phase==='aim'){ stepBack(); return true; } return true; }
  const b=acts[0]; if(b&&b.enter){ safe('golf',b.f); return true; } return false; }

window.GOLF={input,act,start,end,address,state:()=>P,clubs:CLUBS,simulate:(p,s)=>simulate(p,s==null?1:s),swing:p=>{ if(P&&P.phase==='aim') hit(p); },
  cartModel,say,buttons,meter,card,bearing,ywd};
})();
