/* Bars and pubs (owner 2026-12-23, docs/open-businesses-plan.md phase 3: "update all restaurants, bars, and pubs to be operational"):
   the bar with its foot rail, taps and stools, the back bar (lit shelves of bottles in front of a mirror, bottle coolers, the hatch to the
   kitchen), glasses hanging over it, screens, high-tops, booths and tables, the glasses and the plates. js/enh/shopfit.js calls plan() for a
   profile whose layout is 'bar' (SHOPCORE.PROFILES: bar, pub, sports, taproom, wine, lounge) and lends its tools (SHOPFIT.kit).
   js/enh/barlife.js brings the people. Labels, tap handles and screens are made up: no brands, no lettering, no team colors.
   window.SHOPBAR = {plan, glass, plate, bite, tool, served, tv, PIECE, juke, boardT} */
(()=>{
'use strict';
const TAU=Math.PI*2, C=window.SHOPCORE, K=SHOPFIT.kit, {hash,tex,ST,DK,BLK,WH,CHR,KRAFT}=K, A=SHOPFIT.PIECE, F_at=K.F_at;
const css=c=>'#'+c.toString(16).padStart(6,'0'), dim=(c,k)=>new THREE.Color(c).multiplyScalar(k).getHex(), BRASS=0xc79a48;

/* ---------- pictures ---------- */
/* the menu: chalk on a dark board */
const boardT=(prof,i)=>tex('bar|'+prof.id+'|'+i,640,440,(x,w,h)=>{ const [head,on]=prof.boards[i], L=prof.menu.filter(on), st=Math.min(56,(h-112)/L.length); x.fillStyle='#1e2322'; x.fillRect(0,0,w,h);
  for(let k=0;k<200;k++){ x.fillStyle='rgba(235,240,235,'+(.008+hash(k,4)*.02)+')'; x.beginPath(); x.ellipse(hash(k,1)*w,hash(k,2)*h,30+hash(k,3)*80,8+hash(k,5)*16,-.4,0,TAU); x.fill(); }
  x.textAlign='center'; x.textBaseline='middle'; x.fillStyle='#f0c87a'; x.font='700 48px Georgia, serif'; x.fillText(head,w/2,48,w-50); x.strokeStyle='#f0c87a'; x.lineWidth=3; x.beginPath(); x.moveTo(w/2-120,82); x.quadraticCurveTo(w/2,92,w/2+120,82); x.stroke();
  x.fillStyle='#eef0ea'; x.font='500 '+Math.min(44,st*.8|0)+'px Georgia, serif'; L.forEach((m,k)=>x.fillText(m.n,w/2,106+st*(k+.5),w-60)); });
/* the game on the screens: two made-up teams on grass, seen from the side. js/enh/barlife.js moves it on (tv(t)) */
let TV=null;
function tvT(){ if(!TV){ const t=tex('bartv',320,180,()=>{}); t.minFilter=THREE.LinearFilter; t.generateMipmaps=false; TV={t,x:t.image.getContext('2d')}; tv(3); } return TV.t; }
function tv(s){ if(!TV) return; const x=TV.x, W=320, H=180, pan=60*Math.sin(s*.21)+34*Math.sin(s*.47), px=u=>W/2+(u-pan)*1.15, ball=[pan+50*Math.sin(s*.9),62+50*(.5+.5*Math.sin(s*.63+1))];
  x.fillStyle='#39414c'; x.fillRect(0,0,W,46); for(let i=0;i<150;i++){ x.fillStyle=['#b9a08c','#8c6f62','#c8c2b8','#5a6a88','#a85a50'][i%5]; const u=((i*37-pan*.8)%340+340)%340-10; x.fillRect(u,6+(i*13)%36,4,5); }
  for(let i=-7;i<8;i++){ x.fillStyle=i&1?'#3f8a45':'#479650'; const a=px(i*44), b=px(i*44+44); x.beginPath(); x.moveTo(W/2+(a-W/2)*.8,46); x.lineTo(W/2+(b-W/2)*.8,46); x.lineTo(W/2+(b-W/2)*1.25,H); x.lineTo(W/2+(a-W/2)*1.25,H); x.fill(); }
  const at=(u,v)=>[W/2+(px(u)-W/2)*(.8+.45*(v-46)/(H-46)),v]; x.strokeStyle='rgba(255,255,255,.75)'; x.lineWidth=2; x.beginPath(); x.moveTo(...at(0,46)); x.lineTo(...at(0,H)); x.stroke(); const c=at(0,108); x.beginPath(); x.ellipse(c[0],c[1],50,24,0,0,TAU); x.stroke();
  const L=[]; for(let i=0;i<12;i++){ const tm=i%2, u=((i*53)%240-120)*.9+ball[0]*.35+14*Math.sin(s*(.5+.07*i)+i), v=60+((i*29)%100)+9*Math.sin(s*.6+i*2); L.push([u,v,tm]); } L.sort((a,b)=>a[1]-b[1]);
  for(const [u,v,tm] of L){ const p=at(u,v), k=.7+.6*(v-46)/134, r=Math.sin(s*9+u)*3*k; x.fillStyle='rgba(0,0,0,.25)'; x.beginPath(); x.ellipse(p[0],p[1],6*k,2*k,0,0,TAU); x.fill(); x.strokeStyle='#e8c8a8'; x.lineWidth=2*k; x.beginPath(); x.moveTo(p[0],p[1]-8*k); x.lineTo(p[0]+r,p[1]); x.moveTo(p[0],p[1]-8*k); x.lineTo(p[0]-r,p[1]); x.stroke(); x.fillStyle=tm?'#f0b428':'#3a56b8'; x.fillRect(p[0]-3*k,p[1]-16*k,6*k,9*k); x.fillStyle='#8a6044'; x.beginPath(); x.arc(p[0],p[1]-19*k,2.7*k,0,TAU); x.fill(); }
  const b=at(ball[0],ball[1]); x.fillStyle='#fff'; x.beginPath(); x.arc(b[0],b[1]-3-5*Math.abs(Math.sin(s*2.2)),2.6,0,TAU); x.fill();
  x.fillStyle='rgba(16,20,28,.85)'; x.fillRect(12,10,86,20); x.fillStyle='#3a56b8'; x.fillRect(12,10,8,20); x.fillStyle='#f0b428'; x.fillRect(90,10,8,20); x.fillStyle='#fff'; x.font='700 14px system-ui, sans-serif'; x.textAlign='center'; x.textBaseline='middle'; x.fillText('2 - 1',55,21); TV.t.needsUpdate=true; }
/* what hangs on the walls: old-looking prints without words */
const printT=(k,c)=>tex('barpr'+k+'|'+c,256,320,(x,w,h)=>{ x.fillStyle=['#e8d9b8','#d8c49a','#e6dfcf'][k%3]; x.fillRect(0,0,w,h); x.strokeStyle='#5a4028'; x.lineWidth=5; x.strokeRect(12,12,w-24,h-24); const I=css(c); x.fillStyle=I; x.strokeStyle=I; x.lineWidth=7; x.lineCap='round'; x.lineJoin='round'; const X=w/2, Y=h/2;
  if(k%4===0){ /* a mug */ x.fillRect(X-52,Y-40,92,112); x.beginPath(); x.arc(X+46,Y+14,30,-1.4,1.4); x.stroke(); x.fillStyle='#fffaf0'; for(let i=0;i<5;i++){ x.beginPath(); x.arc(X-48+i*22,Y-44-(i%2)*8,20,0,TAU); x.fill(); } }
  else if(k%4===1){ /* hops */ for(let r=0;r<6;r++) for(let i=0;i<=2-Math.abs(r-1.5)*.6;i++){ x.beginPath(); x.ellipse(X-24+i*24+(r%2)*10,Y-54+r*22,17,20,0,0,TAU); x.fillStyle=r%2?I:css(dim(c,1.35)); x.fill(); } x.beginPath(); x.moveTo(X,Y-74); x.quadraticCurveTo(X+14,Y-110,X+50,Y-112); x.stroke(); }
  else if(k%4===2){ /* a barrel */ x.beginPath(); x.moveTo(X-44,Y-76); x.quadraticCurveTo(X-82,Y,X-44,Y+76); x.lineTo(X+44,Y+76); x.quadraticCurveTo(X+82,Y,X+44,Y-76); x.closePath(); x.fill(); x.strokeStyle='#e8d9b8'; x.lineWidth=6; for(const y of [-46,46]){ x.beginPath(); x.moveTo(X-60,Y+y); x.lineTo(X+60,Y+y); x.stroke(); } }
  else { /* a wine glass and a bottle */ x.fillRect(X-62,Y-20,40,104); x.fillRect(X-50,Y-78,16,60); x.beginPath(); x.moveTo(X+8,Y-40); x.quadraticCurveTo(X+10,Y+26,X+38,Y+26); x.quadraticCurveTo(X+66,Y+26,X+68,Y-40); x.closePath(); x.fill(); x.fillRect(X+35,Y+20,6,58); x.fillRect(X+14,Y+76,48,7); } });

/* ---------- glasses ---------- profiles [radius, height] of the inside, from the bottom; f = the foot */
const G_={ pint:{h:.148,r:[[.029,.008],[.034,.05],[.041,.148]]}, weizen:{h:.2,r:[[.026,.012],[.025,.045],[.036,.13],[.034,.2]]}, high:{h:.15,r:[[.03,.01],[.033,.15]]}, rocks:{h:.088,r:[[.036,.014],[.041,.088]]}, taster:{h:.092,r:[[.021,.007],[.026,.092]]}, mug:{h:.095,r:[[.036,.006],[.04,.095]]},
  wine:{h:.205,f:.085,r:[[.004,.088],[.032,.105],[.04,.135],[.036,.17],[.031,.205]]}, flute:{h:.215,f:.085,r:[[.003,.088],[.02,.115],[.0255,.16],[.023,.215]]}, martini:{h:.17,f:.095,r:[[.002,.097],[.054,.17]]}, coupe:{h:.155,f:.09,r:[[.004,.092],[.036,.102],[.048,.125],[.049,.155]]} };
const rAt=(R,y)=>{ for(let i=1;i<R.length;i++) if(y<=R[i][1]) return R[i-1][0]+(R[i][0]-R[i-1][0])*Math.max(0,(y-R[i-1][1])/(R[i][1]-R[i-1][1])); return R[R.length-1][0]; };
/* one glass, filled to left (1 = as served) */
function pour(p,k,col,left,m){ const g=G_[k], R=g.r, y0=R[0][1], fill=g.f?({wine:.5,flute:.85,martini:.86,coupe:.8}[k]):({rocks:.5,weizen:.93}[k]||.93), y1=y0+(g.h-y0)*fill*Math.max(0,left), t=.0014; m=m||{};
  if(left>.02){ const fo=m.foam?Math.min(.034,(m.foam>1?.026:.015)*(.35+.65*left)):0, yb=Math.max(y0+.002,y1-fo), P=[[0,y0],[Math.max(.001,rAt(R,y0)-t),y0]]; for(const q of R) if(q[1]>y0&&q[1]<yb) P.push([q[0]-t,q[1]]); P.push([rAt(R,yb)-t,yb],[0,yb]); p.lathe('gloss',col,0,0,0,P,24); if(fo) p.lathe('gloss',m.foam>1&&m.id==='stout'?0xe6d2ae:0xfff6e2,0,0,0,[[0,yb],[rAt(R,yb)-t,yb],[rAt(R,y1)-t,y1+.001],[rAt(R,y1)*.7,y1+.006],[0,y1+.007]],24);
    if(m.ice) for(let i=0;i<(k==='rocks'?2:5);i++){ const s=k==='rocks'?.026:.018, r=Math.max(.004,rAt(R,y1)-s*.75); p.box('clear',0xf4fbff,(hash(i,1)-.5)*r*1.5,y1-s*.28+hash(i,2)*.004,(hash(i,3)-.5)*r*1.5,s,s,s,.003,hash(i,4)*.6,i*1.3,.2); }
    if(m.mint) for(let i=0;i<5;i++) p.sph('gloss',i%2?0x4f9a3c:0x6cb84e,Math.cos(i*1.3)*.014,y1+.008+hash(i,2)*.012,Math.sin(i*1.3)*.014,.011,[1.3,.4,.8],i); }
  const rim=R[R.length-1], yt=left>.02?y1:y0, O=[[rAt(R,yt),yt]].concat(R.filter(q=>q[1]>yt+.001).map(q=>q.slice()));   /* the glass shows above the drink; where the drink is, it has the drink's color */ if(g.f){ p.lathe('clear',0xeef6f8,0,0,0,[[0,.002],[k==='flute'?.03:.036,.002],[k==='flute'?.03:.036,.004],[.006,.009],[.0034,.02],[.0034,g.f],[R[0][0]+.002,y0-.002]],28).lathe('clear',0xeef6f8,0,0,0,O,28); }
  else { p.lathe('clear',0xeef6f8,0,0,0,[[0,.001],[R[0][0],.001],[R[0][0],y0]],28).lathe('clear',0xeef6f8,0,0,0,O,28); }
  p.tor('clear',0xffffff,0,g.h,0,rim[0],.0011,Math.PI/2);
  if(m.fruit!=null&&left>.1){ if(k==='martini') for(const i of [-1,0,1]) p.sph('gloss',m.fruit,.012+i*.014,y1+.004+i*.006,0,.0075).cyl('steel',CHR,.012,y1+.004,0,.0011,.09,{rz:-1.15,s:6}); else p.cyl('gloss',m.fruit,rim[0]*.96,g.h+.006,0,.019,.004,{rx:Math.PI/2,ry:.5,s:16}).cyl('gloss',0xf4f0c4,rim[0]*.96,g.h+.006,0,.0155,.0046,{rx:Math.PI/2,ry:.5,s:16}); }
  if(k==='coupe'&&left>.5) for(let i=0;i<26;i++){ const a=i*TAU/26; p.box('gloss',0xffffff,Math.cos(a)*rim[0],g.h,Math.sin(a)*rim[0],.004,.003,.004,0,a,i); } }
/* a glass in the hand or on the bar: SHOPFIT.item calls it for what is served here */
function glass(p,it,U){ const m=it.m, k=m.glass, g=G_[k]||G_.pint;
  if(k==='flight'){ /* four small ones on a paddle */ U.r=.012; U.gy=.012; U.top=.1; U.half=.19; p.box('wood',0x8a5a34,0,.009,0,.4,.018,.1,.006).box('wood',0x8a5a34,.23,.009,0,.09,.018,.036,.006); [0xecc25a,0xe08a24,0x9a4418,0x1c100b].forEach((c,i)=>pour(F_at(p,-.135+i*.088,.018,0),'taster',c,Math.max(0,Math.min(1,it.left*4-(3-i))),{foam:1})); return; }
  if(k==='mug'){ p.lathe('gloss',0xf4f1ea,0,0,0,[[0,0],[.036,0],[.04,.01],[.04,.095],[.036,.095],[.035,.012],[0,.01]],24).tor('gloss',0xf4f1ea,.045,.05,0,.026,.0055); if(it.left>.02) p.cyl('gloss',m.col,0,.01+.075*it.left/2,0,.0345,.075*it.left,{s:22}); }
  else pour(p,k,m.col,it.left,m);
  U.r=g.f?(k==='wine'?.035:.022):Math.max(.03,rAt(g.r,g.h*.5)); U.gy=g.f?g.f+(g.h-g.f)*(k==='martini'||k==='coupe'?.05:.3):g.h*.48; if(k==='martini'||k==='coupe'){ U.r=.012; U.gy=g.f*.7; } U.top=g.h; }

/* ---------- food on the table ---------- it lies in a paper-lined basket, on a board or in a bowl; n = how much is left of it */
const paper=(p,w,d,c)=>{ for(let i=0;i<18;i++){ const a=i*TAU/18; p.box('paint',i%2?0xf6efe0:c,Math.cos(a)*w*.47,.036,Math.sin(a)*d*.47,.05,.03,.002,0,.35,Math.PI/2-a); } p.cyl('paint',0xf6efe0,0,.012,0,w*.41,.004,{s:26}); };
const basket=(p,c)=>{ p.lathe('gloss',c,0,0,0,[[0,.002],[.095,.002],[.125,.04],[.128,.04],[.13,.044],[.122,.044],[.092,.007],[0,.007]],28); paper(p,.24,.24,dim(c,1.1)); };
const pot=(p,x,z,c)=>p.cyl('steel',CHR,x,.028,z,.02,.03,{r2:.025,s:16}).cyl('gloss',c,x,.04,z,.0225,.004,{s:16});
const bun=(p,x,y,z,r,meat)=>{ p.cyl('gloss',0xd39a50,x,y+r*.2,z,r*.94,r*.4,{r2:r,s:20}).cyl('gloss',0x6fa844,x,y+r*.44,z,r*1.08,r*.07,{s:9}).cyl('gloss',meat||0x5a2f1c,x,y+r*.6,z,r*1.02,r*.28,{s:18}).box('gloss',0xf2b632,x,y+r*.77,z,r*1.72,r*.06,r*1.72,0,0,.5).cyl('gloss',0xd2402e,x,y+r*.84,z,r*.8,r*.08,{s:16}).geo('gloss',0xc98a40,K.sphG(r*1.03,16),x,y+r*.86,z,0,0,0,[1,.74,1]); for(let i=0;i<9;i++){ const a=i*2.4, q=r*.7*Math.sqrt(hash(i,2)); p.sph('gloss',0xf6e6c0,x+Math.cos(a)*q,y+r*(.86+.74*Math.sqrt(1-(q/r)**2)),z+Math.sin(a)*q,.0026,[1.4,.6,1],a); } };
const stick=(p,i,c,w,L,R)=>{ const a=hash(i,1)*TAU, q=R*Math.sqrt(hash(i,2)); p.box('gloss',i%3?c:dim(c,.86),Math.cos(a)*q,.022+hash(i,3)*.03+(1-q/R)*.018,Math.sin(a)*q,w,w,L,w*.2,(hash(i,4)-.5)*.5,hash(i,5)*TAU); };
function plate(it,U){ const g=new THREE.Group(), F=SHOPFIT.Fit(), p=F.at(0,0,0,0), m=it.m, c=m.food, L=Math.max(0,it.left), pal=it.pal, bc=pal?dim(pal[0],.75):0x7a1f1a, k=m.plate, cnt=n=>Math.ceil(n*L); U=g.userData; U.half=.125; U.r=.012; U.gy=.02; U.top=.05; U.plate=true; U.item=it; if(window.SHOPDINE&&SHOPDINE.dish(p,it,U)) return K.done(F,g);
  if(k==='board'){ p.box('wood',0x9a6a3e,0,.009,0,.32,.018,.2,.008); for(let i=0;i<cnt(7);i++) p.box('gloss',[0xf0cf70,0xf4ead0,0xe0913a][i%3],-.11+(i%4)*.045,.032,-.055+(i>>2)*.055,.034,.026,.034,.003,0,i*.4); for(let i=0;i<cnt(10);i++) p.sph('gloss',i%2?0x5a2a4a:0x6f3558,.09+(hash(i,1)-.5)*.05,.028+hash(i,2)*.02,-.045+(hash(i,3)-.5)*.05,.0105); for(let i=0;i<cnt(8);i++) p.cyl('gloss',0xd9b070,.03+i*.014,.034,.06,.021,.004,{rx:Math.PI/2-.5,ry:1.57,s:14}); for(let i=0;i<cnt(5);i++) p.cyl('gloss',0xa83a34,-.09+i*.022,.024+i*.001,.062,.02,.003,{s:14}); }
  else if(k==='bowl'){ p.lathe('gloss',0x3a3f42,0,0,0,[[0,.002],[.035,.002],[.062,.035],[.058,.036],[.032,.007],[0,.007]],24); for(let i=0;i<cnt(26);i++){ const a=i*2.4, q=.042*Math.sqrt(hash(i,1)); p.sph('gloss',[c,0x3a2a3a,0xc8955a,0xb07a44][i%4],Math.cos(a)*q,.026+hash(i,2)*.012,Math.sin(a)*q,.0095,[1.25,.9,.9],a); } }
  else { basket(p,bc); const fr=n=>{ for(let i=0;i<cnt(n);i++) stick(p,i,0xf0c45a,.0085,.075,.075); };
    if(k==='burger'||k==='fish'||k==='fries'||k==='sliders') { if(k!=='sliders') fr(k==='fries'?64:30); pot(p,-.07,.05,0xc8322a); }
    if(k==='burger'&&L>.04&&!it.up) bun(p,.035,.026,-.02,.048*(.55+.45*L)); if(k==='sliders') for(let i=0;i<cnt(3)-(it.up?1:0);i++) bun(p,[-.045,.05,.0][i],.016,[-.03,-.02,.05][i],.03);
    if(k==='fish') for(let i=0;i<cnt(3);i++) p.sph('gloss',i%2?c:dim(c,.9),-.03+i*.035,.062+i*.004,-.015+i*.012,.05,[1.25,.36,.5],.5+i*.25);
    if(k==='wings'){ for(let i=0;i<cnt(9);i++){ const a=i*2.4, q=i?.052+.012*(i%2):0; p.sph('gloss',i%2?c:dim(c,.8),Math.cos(a)*q,.034+(i%3)*.012,Math.sin(a)*q,.024,[1.45,.75,.85],a).cyl('gloss',0xeedcc0,Math.cos(a)*q+Math.cos(a+1)*.033,.036+(i%3)*.012,Math.sin(a)*q-Math.sin(a+1)*.033,.0045,.02,{rz:1.4,ry:a+1,s:8}); } pot(p,.075,.06,0xf4f0e4); for(let i=0;i<3;i++) p.box('gloss',i%2?0xe07a2a:0x8ab84e,-.085,.045+i*.008,.03+i*.012,.012,.01,.07,.003,.1,.3); }
    if(k==='sticks'){ for(let i=0;i<cnt(7);i++) p.cyl('gloss',i%2?c:dim(c,.88),-.05+(i%4)*.03,.028+(i>>2)*.024,-.01+(i>>2)*.01,.0125,.085,{rx:Math.PI/2,ry:.25*(i%3),s:12}); pot(p,.07,.05,0xb5321f); }
    if(k==='nachos'){ for(let i=0;i<cnt(34);i++){ const a=i*2.4, q=.08*Math.sqrt(hash(i,1)); p.cyl('gloss',i%3?c:dim(c,.88),Math.cos(a)*q,.024+hash(i,2)*.045*(1-q/.1),Math.sin(a)*q,.027,.0028,{s:3,rx:(hash(i,3)-.5)*1.1,ry:i,rz:(hash(i,4)-.5)*.9}); } for(let i=0;i<cnt(16);i++){ const a=i*1.9, q=.06*Math.sqrt(hash(i,5)); p.sph('gloss',[0xf2a93a,0xf2a93a,0x5a9a3c,0xd2402e][i%4],Math.cos(a)*q,.062-q*.25,Math.sin(a)*q,i%4<2?.016:.006,[1.3,.3,1],a); } if(L>.5) p.sph('gloss',0xfbfaf4,.0,.07,0,.018,[1.1,.6,1]); }
    if(k==='pretzel'&&L>.04){ const y=.03, n=Math.ceil(26*L), at=t=>{ const a=t*TAU; return [.062*Math.sin(a)+.026*Math.sin(2*a+.0)*(t>.0?1:1),.05*-Math.cos(a)+.022*Math.cos(2*a)]; }; for(let i=0;i<n;i++){ const q=at(i/26); p.sph('gloss',i%5?c:dim(c,1.12),q[0],y+(i%9===0?.006:0),q[1],.0155,[1.15,.9,1.15]); } for(let i=0;i<Math.ceil(6*L);i++) p.sph('gloss',c,-.022+i*.009,y+.006,-.012+i*.009,.012); for(let i=0;i<Math.ceil(34*L);i++){ const q=at(i/34*L); p.box('gloss',0xffffff,q[0]+(hash(i,1)-.5)*.014,y+.0135,q[1]+(hash(i,2)-.5)*.014,.003,.003,.003,0,i); } pot(p,.082,.055,0xe9b82f); } }
  return K.done(F,g); }
/* what is between your fingers on its way to your mouth */
function bite(it){ const g=new THREE.Group(), F=SHOPFIT.Fit(), p=F.at(0,0,0,0), m=it.m, k=m.plate, c=m.food, U=g.userData; U.r=.012; U.gy=.02; U.top=.045; if(window.SHOPDINE&&SHOPDINE.bite(p,it,U)) return K.done(F,g); if(k==='burger'||k==='sliders'){ const r=k==='burger'?.045*(.6+.4*it.left):.03; bun(p,0,0,0,r); U.r=r*.95; U.gy=r*.7; U.top=r*1.3; }
  else if(k==='wings') p.sph('gloss',c,0,.03,0,.022,[.8,1.4,.8]).cyl('gloss',0xeedcc0,0,.0,0,.0045,.03,{s:8}); else if(k==='nachos') p.cyl('gloss',c,0,.025,0,.028,.003,{s:3,rx:Math.PI/2}).sph('gloss',0xf2a93a,0,.028,.004,.012,[1,1,.35]); else if(k==='board'||k==='bowl') p.sph('gloss',c,0,.03,0,.013); else if(k==='fish') p.sph('gloss',c,0,.028,0,.024,[.8,1.3,.6]); else if(k==='sticks') p.cyl('gloss',c,0,.03,0,.0125,.07,{s:12}); else if(k==='pretzel') p.cyl('gloss',c,0,.028,0,.014,.05,{s:12}); else p.box('gloss',c,0,.035,0,.0085,.075,.0085,.002);
  return K.done(F,g); }

/* ---------- furniture and equipment ---------- */
const LIQ=[0xb8691f,0x8a4214,0xe9efe8,0xd9a030,0x3f6b3a,0xf2efe2,0x5a1a22,0xc4761c,0x2f5a7a,0xe2c35a];
const bottle=(p,x,y,z,i,k)=>{ const c=LIQ[(i*7+k*3)%LIQ.length], h=.17+hash(i,k)*.05, r=.027+hash(k,i)*.009, sq=(i+k)%4===0, cap=[BLK,0xb8923a,0x8a1f1a,CHR][(i+k*2)%4], lab=[0xf0e6cc,0x2a2a2c,0xc8a45a,0xf6f2ea,0x6a1f1c][(i*3+k)%5];
  if(sq) p.box('gloss',c,x,y+h/2,z,r*2,h,r*1.7,.006).box('paint',lab,x,y+h*.42,z,r*2.03,h*.42,r*1.74,.004); else p.cyl('gloss',c,x,y+h/2,z,r,h,{s:12}).cyl('paint',lab,x,y+h*.42,z,r*1.025,h*.4,{s:12}); p.cyl('gloss',c,x,y+h+.018,z,r*.95,.036,{r2:.011,s:12}).cyl('gloss',c,x,y+h+.055,z,.0105,.045,{s:8}).cyl('gloss',cap,x,y+h+.085,z,.0125,.024,{s:8}); };
const PIECE={
  /* taps on a wall plate or a tower: spouts and handles toward whoever pours. n of them, .1 apart */
  taps(p,n,wall,col){ const w=n*.1+.08; if(wall) p.box('steel',ST,0,.34,-.02,w,.2,.02,.006); else { p.cyl('steel',CHR,-w*.32,.16,0,.036,.32,{s:18}).cyl('steel',CHR,w*.32,.16,0,.036,.32,{s:18}).cyl('steel',CHR,0,.34,0,.05,w,{rz:Math.PI/2,s:20}); for(const s of [-1,1]) p.sph('steel',CHR,s*w/2,.34,0,.05,[.5,1,1]); }
    for(let i=0;i<n;i++){ const x=(i-(n-1)/2)*.1, c=[0xc8322a,0x2f6a3f,0x24446a,0xe0a52a,0x1c1c1e,0xe9e2d0,0x8a5a34,0xb3591c][(i+(col||0))%8]; p.cyl('steel',CHR,x,.345,.055,.012,.07,{rx:Math.PI/2,s:10}).cyl('steel',CHR,x,.3,.09,.0085,.08,{s:10,rx:.12}).cyl('steel',CHR,x,.375,.07,.008,.05,{s:8}).cyl('gloss',c,x,.475,.072,.012,.16,{r2:.019,s:12,rx:.06}).sph('gloss',i%2?BRASS:c,x,.562,.077,.0195); }
    p.box('steel',0x8d9296,0,.012,.1,w,.024,.16,.005); for(let i=0;i<Math.floor(w/.02);i++) p.box('gloss',0x3a3d40,-w/2+.012+i*.02,.0246,.1,.006,.002,.13); },
  /* a stool with a padded top: a footring, a turned or steel base */
  stool(p,uph,wood,h,kind){ p.cyl('gloss',uph,0,h-.01,0,.185,.06,{r2:.175,s:26}).sph('gloss',uph,0,h+.012,0,.176,[1,.16,1]).tor('steel',kind?BRASS:CHR,0,h-.034,0,.186,.008,Math.PI/2); if(kind){ for(let i=0;i<4;i++){ const a=i*TAU/4+.785; p.cyl('wood',wood,Math.cos(a)*.145,h/2-.02,Math.sin(a)*.145,.019,h-.05,{r2:.016,s:8,rz:Math.cos(a)*.1,rx:-Math.sin(a)*.1}); } p.tor('steel',BRASS,0,.27,0,.176,.009,Math.PI/2); } else p.cyl('steel',CHR,0,h/2,0,.028,h-.06,{s:14}).cyl('steel',CHR,0,.018,0,.2,.03,{r2:.07,s:26}).tor('steel',CHR,0,.27,0,.16,.01,Math.PI/2).cyl('steel',CHR,0,.27,0,.007,.32,{rz:Math.PI/2,s:8}).cyl('steel',CHR,0,.27,0,.007,.32,{rx:Math.PI/2,s:8}); },
  /* a lit cooler full of bottles under the back bar */
  cooler(p,w){ p.box('gloss',BLK,0,.45,-.03,w,.86,.5,.008).box('glow',0xdfeeff,0,.5,.2215,w-.1,.66,.002); const n=Math.max(2,Math.floor((w-.14)/.068)); for(let k=0;k<2;k++){ const y=.19+k*.33; p.box('steel',CHR,0,y,.245,w-.09,.008,.05); for(let i=0;i<n;i++){ const x=(i-(n-1)/2)*.068, c=[0x6a3a14,0x2f6a34,0x6a3a14,0xd9c27a,0x8fb0b8][Math.floor((i+k*2)/3)%5]; p.cyl('gloss',c,x,y+.075,.247,.0235,.14,{s:10}).cyl('gloss',c,x,y+.18,.247,.021,.07,{r2:.0095,s:10}).cyl('gloss',[0xe8e2d0,0xc8322a,0xe0a52a][(i>>1)%3],x,y+.222,.247,.0115,.014,{s:8}).cyl('paint',[0xf4ecd6,0xb3281f,0x24446a][Math.floor((i+k)/3)%3],x,y+.07,.247,.0242,.06,{s:10}); } }
    p.box('glass',0xe8f4fa,0,.5,.285,w-.06,.72,.006); for(const s of [-1,1]) p.box('steel',DK,s*(w/2-.02),.48,.285,.04,.8,.02,.004); p.box('steel',DK,0,.875,.285,w,.03,.02).box('steel',DK,0,.09,.285,w,.05,.02).box('steel',CHR,w/2-.05,.52,.31,.014,.3,.014,.004); },
  /* the lit shelves of bottles in front of a mirror, w wide, from the back bar's top up */
  shelves(p,w,wood,rows,seed,glow){ const H=rows*.31+.1; p.box('steel',0xaebbc0,0,H/2,-.135,w-.06,H,.008).box('wood',wood,0,H+.05,-.04,w+.06,.1,.24,.01).box('wood',wood,0,H+.115,-.03,w+.12,.03,.3,.01); for(const s of [-1,1]) p.box('wood',wood,s*(w/2-.03),H/2,-.05,.07,H,.18,.008).box('wood',wood,s*(w/2-.03),.04,-.045,.09,.08,.2,.006); p.box('glow',glow||0xffe2b0,0,H-.012,-.02,w-.16,.008,.04);
    for(let r=0;r<rows;r++){ const y=r*.31+(r?.03:.0); if(r) p.box('glass',0xdcebee,0,y-.008,-.055,w-.13,.014,.15).box('glow',glow||0xffe2b0,0,y-.012,-.13,w-.16,.006,.006); const n=Math.floor((w-.2)/.078); for(let i=0;i<n;i++) if(hash(i+seed,r+5)>.06) bottle(p,(i-(n-1)/2)*.078,y,-.06+(hash(i,r)-.5)*.02,i+seed,r); } },
  /* bottles lying in a rack */
  rack(p,w,h,wood){ p.box('wood',wood,0,h/2,-.13,w,h,.02).box('wood',wood,0,h/2,0,.02,h,.28); for(const s of [-1,1]) p.box('wood',wood,s*(w/2-.01),h/2,0,.02,h,.28).box('wood',wood,0,h/2+s*(h/2-.01),0,w,.02,.28); const n=Math.floor((w-.04)/.105), m=Math.floor((h-.04)/.105); for(let i=0;i<n;i++) for(let j=0;j<m;j++){ const x=(i-(n-1)/2)*.105, y=.075+j*.105, c=[0x20301c,0x2a1418,0x3a4a20][(i+j*2)%3]; p.box('wood',wood,x,y-.05,0,.1,.008,.26); if(hash(i,j+9)<.12) continue; p.cyl('gloss',c,x,y-.008,-.03,.037,.2,{rx:Math.PI/2,s:12}).cyl('gloss',c,x,y-.008,.1,.037,.05,{rx:Math.PI/2,r2:.014,s:12}).cyl('gloss',[0x6a1f1c,0xb8923a,BLK][(i+j)%3],x,y-.008,.145,.0145,.055,{rx:Math.PI/2,s:10}); } },
  /* a hatch to the kitchen: a lit opening in the wall, a steel shelf, a warm lamp, a rail of slips */
  hatch(p,w){ p.box('steel',ST,0,1.42,-.27,w,.86,.03,.004).box('gloss',0x6a5a48,0,1.42,-.25,w-.12,.7,.008).box('glow',0xc9a878,0,1.6,-.245,w-.16,.28,.004).box('steel',0x8a9094,0,1.3,-.244,w-.16,.14,.006).box('steel',CHR,0,1.04,-.12,w,.022,.34,.004); for(let i=0;i<2;i++){ const x=(i-.5)*w*.4; p.cyl('steel',BRASS,x,1.72,-.1,.09,.08,{r2:.03,s:18}).cyl('glow',0xffb860,x,1.678,-.1,.075,.006,{s:18}).cyl('steel',DK,x,1.8,-.1,.006,.12,{s:6}); } for(let i=0;i<4;i++) p.box('paint',0xfffdf4,-w*.34+i*w*.2,1.79-hash(i,1)*.02,-.236,.06,.12,.002,0,0,0,(hash(i,2)-.5)*.1); },
  screen(p,w,y,tilt){ const h=w*9/16; p.box('gloss',BLK,0,y,.05,w+.03,h+.03,.045,.008,tilt).pic(tvT(),0,y-.024*Math.sin(tilt),.05+.024,w,h,true,tilt).box('steel',DK,0,y,.012,.2,.2,.05); },
  coaster:(p,x,y,z,c)=>p.cyl('paint',c,x,y+.0012,z,.047,.0024,{s:22}).cyl('paint',0xf4ecd8,x,y+.0025,z,.038,.0008,{s:20}),
  caddy(p){ p.box('gloss',BLK,0,.05,0,.24,.1,.13,.01); for(let i=0;i<3;i++) p.box('gloss',[0xe8842a,0x7fb23a,0xb01f2a][i],-.075+i*.075,.1,.02,.06,.012,.07,.003); for(let i=0;i<8;i++) p.cyl('gloss',i%2?0x1c1c1e:0xc8322a,-.09+(i%4)*.012,.15,-.045+(i>>2)*.01,.0022,.14,{s:5,rz:(i-4)*.03}); },
  shaker:p=>p.cyl('steel',CHR,0,.07,0,.034,.14,{r2:.043,s:18}).cyl('steel',CHR,0,.165,0,.043,.05,{r2:.028,s:18}).cyl('steel',CHR,0,.2,0,.02,.03,{r2:.017,s:14}),
  barrel(p,wood){ p.lathe('wood',wood,0,0,0,[[0,0],[.25,0],[.3,.2],[.32,.45],[.3,.7],[.25,.9],[0,.9]],26); for(const [y,r] of [[.09,.276],[.27,.312],[.63,.312],[.81,.276]]) p.cyl('steel',0x4a4a4a,0,y,0,r,.045,{s:26}); },
  tray(p){ p.cyl('gloss',0x1c1c1e,0,.006,0,.17,.01,{s:30}).tor('gloss',0x2c2c2e,0,.012,0,.17,.007,Math.PI/2); }
};
/* what the bartender works with, in the hand: a bottle (a pourer on it), a wine bottle, the shaker, a cloth */
function tool(k,n){ const g=new THREE.Group(), F=SHOPFIT.Fit(), p=F.at(0,0,0,0), U=g.userData; U.r=.031; if(k==='shaker'){ PIECE.shaker(p); U.gy=.11; U.top=.22; U.r=.036; } else if(k==='cloth'){ p.box('paint',0xf2f0ea,0,0,0,.075,.1,.012,.005,.2,0,.1).box('paint',0xe4e0d6,.012,-.055,.008,.06,.08,.01,.004,-.15,.3,-.2); U.gy=0; U.top=.05; U.r=.012; }
  else if(/^wine/.test(k)){ const c=k==='winer'?0x20301c:0x8a9a4a; p.cyl('gloss',c,0,.1,0,.037,.2,{s:18}).cyl('gloss',c,0,.222,0,.037,.045,{r2:.0145,s:18}).cyl('gloss',c,0,.27,0,.0145,.06,{s:12}).cyl('paint',0xf2ead6,0,.095,0,.0377,.09,{s:18}); U.gy=.1; U.top=.3; } else { bottle(p,0,0,0,(n||0)%7,1); U.gy=.1; U.top=.28; } return K.done(F,g); }
/* a serving tray with glasses and plates on it, on one hand */
function served(its){ const g=new THREE.Group(), F=SHOPFIT.Fit(), p=F.at(0,0,0,0), U=g.userData; U.r=.012; U.gy=.004; U.top=.02; U.half=.15; PIECE.tray(p); K.done(F,g); its.forEach((it,i)=>{ const m=SHOPFIT.item(it), a=i*TAU/Math.max(2,its.length)+.6, r=its.length>1?.085:0; m.position.set(Math.cos(a)*r,.012,Math.sin(a)*r); if(m.userData.plate) m.scale.setScalar(.8); g.add(m); }); return g; }

/* ====================================================================================================================
   the plan: see SHOPFIT.plan. G.stools and G.seats: places to sit, each with the spot its glass stands on (t); G.st: what the bartender uses */
const TOP=1.08;
function plan(P,R,L,HC,H,prof){
  const D=P.D, BR=L.brand||null, k=prof.look, W0=P.u1-P.u0; if(W0<2.4||D<4) return null;
  const mk=(a0,b0,a1,b1,s)=>P.mark(Math.max(P.u0,a0),Math.max(P.v0,b0),Math.min(P.u1,a1),Math.min(P.v1,b1),s), pk=a=>K.pick(a,R);
  const fr=K.frame(P,R,HC,H,{wide:9.4,min:3.4,deep:2.62,tiny:2.3}); if(!fr) return null; const {a,b,cv,back,gap,tiny}=fr, W=b-a;
  const F=K.start(), flip=R()<.5, X=t=>flip?b-t:a+t, wood=pk(k.woods), uph=BR?BR.main:pk(k.uph), acc=BR?BR.main:uph, top=dim(wood,.72), glow=k.glow?pk(k.glow):0xffdca0, turned=prof.id==='pub'||prof.id==='bar'&&R()<.5;
  const G={bar:true,prof,pal:BR?[BR.main,BR.acc]:null,shirt:BR?BR.main:null,hat:null,apron:prof.apron,cv,back,a,b,W,F,acc,wood,tiny,seats:[],stools:[],st:{},art:[],tvs:[],lane:(cv+.78+back-.62)/2+.02,hot:[]};
  const S=G.st, sFront=cv+(tiny?1.06:1.12), sBack=back-(tiny?.94:1.0), face=(u,v,y,s)=>({at:[u,s>0?sBack:sFront],to:[u,v],y,s});

  /* ---- the bar ---- a paneled front, a foot rail, a thick top; the last metre is the service end, where the server and food to go come */
  const svc=W>4.2?1.05:.8, bm=(a+b)/2; { const p=F.at(bm,cv+.35,0,0);
    p.box('gloss',BLK,0,.05,-.02,W,.1,.5).box('wood',wood,0,.56,.0,W,.94,.5).box('wood',top,0,TOP-.03,.08,W+.02,.06,.68,.022).box('wood',top,0,TOP-.085,.27,W,.05,.3,.012).box('steel',ST,0,.9,-.33,W,.03,.3,.004).box('steel',0x8d9296,0,.45,-.33,W,.86,.24,.004);
    const n=Math.max(2,Math.round(W/.62)); for(let i=0;i<n;i++){ const x=-W/2+(i+.5)*W/n, w=W/n; p.box('wood',dim(wood,.82),x,.56,.253,w-.1,.68,.012,.003).box('wood',dim(wood,1.12),x,.56,.262,w-.2,.54,.012,.005).box('wood',wood,x-w/2,.56,.264,.06,.94,.026,.006); } p.box('wood',dim(wood,.9),0,.17,.262,W,.12,.03,.006);
    p.cyl('steel',BRASS,0,.2,.43,.021,W-.06,{rz:Math.PI/2,s:14}); for(let i=0,m=Math.max(2,Math.round(W/1.3));i<m;i++) p.cyl('steel',BRASS,-W/2+.12+i*(W-.24)/(m-1),.17,.35,.012,.19,{rx:Math.PI/2-.2,s:8}); 
    p.box('gloss',0x1c1c1e,0,TOP+.004,-.2,W-.1,.008,.09,.002); }
  /* stools, a coaster in front of each */
  const s0=.42, s1=W-svc-.3, sn=Math.max(1,Math.min(12,Math.floor((s1-s0)/.66)+1)), sd=sn>1?Math.min(.8,(s1-s0)/(sn-1)):0; let tapT=null;
  for(let i=0;i<sn;i++){ const u=X(s0+i*sd), v=cv-.36; PIECE.stool(F.at(u,v,0,0),uph,wood,.76,turned); PIECE.coaster(F.at(u+.13,cv+.14,TOP,0),0,0,0,acc); P.block(u-.16,v-.16,u+.16,v+.16); G.stools.push({u,v,d:[0,1],t:[u,cv+.14,TOP],h:.785,foot:.19,by:null,bar:true,out:[u,cv-.88]}); }
  const su=X(W-svc/2); { const p=F.at(su,cv+.35,TOP,0); p.box('gloss',0x1c1c1e,0,.005,.04,svc-.3,.01,.34,.003); for(let i=0;i<60;i++) p.cyl('gloss',0x2c2c2e,((i%12)-5.5)*(svc-.34)/12,.011,-.09+Math.floor(i/12)*.06,.006,.004,{s:6}); PIECE.caddy(F_at(p,flip?-.0:.0,0,-.22)); for(const s of [-1,1]) p.cyl('steel',BRASS,-s*0+((flip?1:-1)*(svc/2-.08)),.1,.1*s+.12,.009,.2,{s:8}).tor('steel',BRASS,(flip?1:-1)*(svc/2-.08),.2,.12,.1,.009,0,Math.PI/2,0,Math.PI); }
  S.serv=face(su,cv+.36,TOP,-1); G.serv=[su,cv+.25]; G.servAt=[su,cv-.62]; G.reg=[su,cv]; G.pickAt=[su,cv-.6]; G.pick=[[su,cv+.25]]; S.reg=S.pick=S.serv;
  /* the tower stands between two stools */
  if(k.taps&&!k.wallTaps){ const i=Math.floor(sn*.55), t=sn>1?s0+(i-.5)*sd:W*.5; tapT=Math.max(.5,t); const n=Math.min(k.taps,W>5?6:4); PIECE.taps(F.at(X(tapT),cv+.42,TOP,Math.PI),n,false,3); S.tap=face(X(tapT),cv+.52,1.2,-1); S.tap.at[1]=cv+1.0; }
  /* ice, the well and the soda gun under the bar */
  { const u=X(Math.min(W-svc-.2,(tapT||W*.5)+(W>4?1.1:.75))), p=F.at(u,cv+.68,.915,0); p.box('gloss',0x3a3d40,0,.002,0,.44,.004,.24); for(let i=0;i<40;i++) p.box('clear',0xe9f5fb,(hash(i,1)-.5)*.4,.008+hash(i,2)*.012,(hash(i,3)-.5)*.2,.026,.022,.026,.004,hash(i,4),i); PIECE.shaker(F_at(p,.32,0,0)); for(let i=0;i<4;i++) bottle(F_at(p,-.3-i*.075,-.08,0),0,0,0,i+3,2); S.well=face(u,cv+.66,1.02,-1); }

  /* ---- the back bar ---- */
  let ba=a+.03, bb=b-.03; if(gap&&gap[1]>a&&gap[0]<b){ if(gap[0]-a>b-gap[1]) bb=gap[0]-.16; else ba=gap[1]+.16; }
  const bw=bb-ba, bz=back-.31, inv=(ba>a+.1)!==flip, U=t=>inv?bb-t:ba+t, hw=bw>3?.9:.62, food=prof.menu.some(m=>m.way==='pass'), mid=bw-hw, tw=k.wallTaps?Math.min(1.25,mid*.45):0, rw=k.wine&&mid>2.4?1.0:0;
  { const p=F.at((ba+bb)/2,bz,0,0); p.box('gloss',BLK,0,.05,-.02,bw,.1,.5).box('wood',top,0,.93,0,bw,.05,.62,.012).box('wood',wood,0,1.62,-.297,bw,1.36,.012); }
  { const n=Math.max(1,Math.round(mid/.72)); for(let i=0;i<n;i++){ const u=U((i+.5)*mid/n), p=F.at(u,bz,0,0); if(i%3===2) p.box('wood',wood,0,.49,-.01,mid/n,.82,.56,.004).box('wood',dim(wood,1.12),0,.49,.274,mid/n-.08,.7,.014,.005).box('steel',BRASS,mid/n/2-.09,.52,.29,.014,.14,.014,.004); else PIECE.cooler(p,mid/n-.01); } }
  { const u=U(bw-hw/2), p=F.at(u,bz,0,0); p.box('steel',ST,0,.49,-.01,hw,.82,.56,.004); PIECE.hatch(p,hw-.04); S.pass=face(u,bz+.05,1.08,1); G.hatch=[u,bz]; }
  if(tw){ const u=U(mid-tw/2-.05), p=F.at(u,bz-.06,.955,0); F.at(u,back-.02,0,0).box('tile',WH,0,1.5,0,tw,1.0,.02); PIECE.taps(F_at(p,0,0,-.1),Math.floor((tw-.1)/.1),true,1); S.tap=face(u,back-.38,1.25,1); S.tap.at[1]=back-.88; }
  if(rw){ const u=U(mid-rw/2-.04); PIECE.rack(F.at(u,bz-.1,.955,0),rw,.98,wood); S.wine=face(u,bz-.05,1.2,1); }
  { const w0=mid-(tw?tw+.08:0)-(rw?rw+.08:0), rows=HC>2.95?3:2; if(w0>.7){ const parts=w0>3.1?(w0>5?3:2):1, w=w0/parts; for(let i=0;i<parts;i++) PIECE.shelves(F.at(U((i+.5)*w),back-.17,.955,0),w-.06,wood,rows,i*17+(R()*40|0),k.glow?glow:0); G.shelfTop=.955+rows*.31+.23; S.spirits=face(U(w*.5+(parts>1?w:0)),back-.2,1.3,1); }
    /* the till, and clean glasses standing upside down on a mat */
    { const p=F.at(U(Math.min(mid-.3,.3)),bz+.08,.955,0); A.register(F_at(p,0,0,0),acc); } const gu=U(Math.min(w0-.35,Math.max(.75,w0*.5))), q=F.at(gu,bz+.13,.955,0); q.box('gloss',0x1c1c1e,0,.004,0,.5,.008,.22,.002); for(let i=0;i<12;i++){ const x=((i%6)-2.5)*.08, z=(i<6?-.045:.045); q.cyl('clear',0xeef6f8,x,.078,z,.038,.14,{r2:.029,s:14}); } S.glass=face(gu,bz+.13,1.06,1); }
  for(const q of ['glass','spirits','wine','pass','tap','well']) if(!S[q]) S[q]=q==='tap'?S.spirits||S.well:q==='spirits'||q==='glass'?S.well:S.spirits||S.well; S.cups=S.glass; S.reg=S.serv;
  /* over it: menu boards and screens, side by side */
  { const y0=Math.max(G.shelfTop||1.95,1.95), room=HC-y0-.04, h=Math.min(.62,Math.max(.42,room)), y=Math.min(HC-h/2-.04,y0+h/2+.02+Math.max(0,room-h)*.6), bwid=h*640/440, tvw=h*16/9, tn=k.tvs?Math.min(k.tvs>3?3:2,Math.max(1,Math.floor((bw-bwid*3)/(tvw+.1)))):0, list=[]; const nb=bw>bwid*3+.3?3:Math.max(1,Math.floor(bw/(bwid+.08))); for(let i=0;i<nb;i++) list.push('b'+i); for(let i=0;i<tn&&bw>nb*(bwid+.08)+(i+1)*(tvw+.1);i++) list.splice(1+i*2,0,'t'); let tot=list.reduce((n,q)=>n+(q==='t'?tvw:bwid)+.08,-.08), x=(ba+bb)/2-tot/2;
    for(const q of list){ const w=q==='t'?tvw:bwid, p=F.at(x+w/2,back-.03,0,0); if(q==='t'){ PIECE.screen(p,w-.04,y,.1); G.tvs.push([x+w/2,back,y]); } else p.box('wood',wood,0,y,.02,w,h,.035,.006).pic(boardT(prof,+q[1]),0,y,.0385,w-.05,h-.05,true); x+=w+.08; } }
  /* glasses hanging over the bar in a wooden rack */
  if(HC>2.55) for(const e of W>4.6?[0,1]:[0]){ const w=W>4.6?(W-.4)*.27:Math.max(.8,W*.4), y=Math.min(HC-.32,2.36), u=X(e?W-.2-w/2:.2+w/2), p=F.at(u,cv+.48,0,0); p.box('wood',top,0,y,0,w,.045,.46,.008); for(const s of [-1,1]) for(const z of [-.18,.18]) p.cyl('steel',BRASS,s*(w/2-.1),(HC+y)/2,z,.009,HC-y,{s:8}); const n=Math.floor((w-.2)/.105); for(let i=0;i<n;i++) for(const z of [-.13,0,.13]){ if(hash(i,z*50|0)<.1) continue; const x=(i-(n-1)/2)*.105; p.cyl('clear',0xf2f8fa,x,y-.03,z,.034,.004,{s:14}).cyl('clear',0xf2f8fa,x,y-.075,z,.0035,.09,{s:6}).lathe('clear',0xf2f8fa,x,y-.215,z,[[.031,0],[.038,.04],[.034,.075],[.004,.098]],14); } }
  const shade=k.glow?glow:pk([0x2f4a3a,0x7a2420,0xb8923a,0x26282b]); if(HC>2.5) for(let i=0,n=Math.max(2,Math.round(W/1.35));i<n;i++) A.pendant(F.at(a+(i+.5)*W/n,cv-.05,HC-(HC>2.9?.62:.42),0),HC>2.9?.62:.42,shade,k.glow?glow:0xffd48a);
  if(k.glow) F.at(bm,cv+.1,0,0).box('glow',glow,0,.985,.02,W-.1,.012,.012);
  for(const [u,s] of [[a,-1],[b,1]]){ const c=P.cell(u+s*.35,cv+1.2); if(c>=0&&P.st[c]) F.at(u,(cv+back)/2+.05,0,0).box('wood',wood,0,.54,0,.07,1.08,back-cv-.1).box('wood',top,0,TOP,0,.14,.04,back-cv-.1,.01); }
  P.block(a-.02,cv,b+.02,back+.05); mk(a-.1,cv-.02,b+.1,back+.1,2);

  /* ---- room to sit down and to walk in ---- */
  mk(a,cv-1.5,b,cv-.02,3); mk(-.55,.1,.55,cv-1,3); G.queue=[0,1,2,3].map(i=>[su,cv-.62-i*.86]); G.wait=[G.servAt];
  if(window.DARTS) DARTS.reserve(P,cv-1.2);

  /* ---- the room ---- */
  const seat=(u,v,du,dv,tu,tv,ty,h,o)=>G.seats.push(Object.assign({u,v,d:[du,dv],t:[tu,tv,ty],h,by:null},o)), stand=(len,dep,pv,f)=>K.wallStand(P,F,cv,mk,len,dep,pv,f), B=SHOPFAST.PIECE;
  if(prof.id==='taproom'||prof.id==='pub') for(let i=0;i<2;i++) stand(.68,.68,i?1.4:cv-2.2,p=>{ PIECE.barrel(p,wood); if(i) p.cyl('gloss',0x3a2a1e,0,.93,0,.1,.06,{s:18}); });
  if(k.wine) stand(1.5,.34,cv-2.4,p=>PIECE.rack(p,1.4,1.7,wood));
  if(prof.id==='bar'||prof.id==='sports') stand(.95,.62,cv-2.4,p=>juke(p,acc,glow));
  const small=(p,c)=>{ p.cyl('gloss',c,0,.022,0,.032,.044,{s:14}).cyl('glow',0xffc46a,0,.047,0,.024,.006,{s:12}); };
  const tableTop=(p,w,d,h,round)=>{ if(round) p.cyl('wood',top,0,h-.02,0,w/2,.04,{s:32}); else p.box('wood',top,0,h-.02,0,w,.04,d,.01); p.cyl('steel',DK,0,h/2,0,.035,h-.05,{s:14}).cyl('steel',DK,0,.02,0,.24,.03,{r2:.08,s:24}); };
  let nt=0; const booth=(s,v)=>{ const dep=1.2, len=1.86; for(let i=0;i<8;i++){ const u0=s==='l'?P.u0+.2+i*.25:P.u1-.2-dep-i*.25; if(!P.free(u0,v,u0+dep,v+len)) continue; if(!P.touch(u0,v,u0+dep,v+len,s,.3)) return false; const cu=u0+dep/2, c=v+len/2, u=cu+(s==='l'?.12:-.12);
      tableTop(F.at(cu+(s==='l'?-.02:.02),c,0,0),dep-.08,.7,.75); for(const e of [-1,1]){ B.bench(F.at(cu,c+e*.63,0,e>0?0:Math.PI),dep,uph,wood); seat(u,c+e*.6,0,-e,u,c,.75,.485,{out:[cu+(s==='l'?1:-1)*(dep/2+.4),c+e*.6]}); } small(F.at(cu+(s==='l'?-.42:.42),c,.75,0),acc); mk(u0-.05,v-.05,u0+dep+.05,v+len+.05,2); P.block(u0,v,u0+dep,v+len); if(HC<4.2) A.pendant(F.at(cu,c,HC-.75,0),.75,shade,0xffcf80); nt++; return true; } return false; };
  for(const s of R()<.5?['l','r']:['r','l']){ let n=0; for(let v=.8;v+1.86<cv-1.6&&n<4;v+=.2) if(booth(s,v)){ v+=1.72; n++; } }
  /* high-tops and low tables, in turn */
  const high=(cu,c)=>{ if(!P.free(cu-.95,c-.6,cu+.95,c+.6,.3)) return false; tableTop(F.at(cu,c,0,0),.68,.68,1.05,true); for(const e of [-1,1]){ PIECE.stool(F.at(cu+e*.58,c,0,0),uph,wood,.76,turned); seat(cu+e*.58,c,-e,0,cu,c,1.05,.785,{foot:.24}); } small(F.at(cu,c+.2,1.05,0),acc); mk(cu-.95,c-.55,cu+.95,c+.55,2); P.block(cu-.34,c-.34,cu+.34,c+.34); nt++; return true; };
  const low=(cu,c)=>{ if(!P.free(cu-1.0,c-.72,cu+1.0,c+.72,.32)) return false; tableTop(F.at(cu,c,0,0),.76,.76,.75); for(const e of [-1,1]){ A.chair(F.at(cu+e*.64,c,0,Math.atan2(-e,0)),wood); seat(cu+e*.64,c,-e,0,cu,c,.75,.468); } small(F.at(cu,c+.22,.75,0),acc); mk(cu-1.0,c-.62,cu+1.0,c+.62,2); P.block(cu-.38,c-.38,cu+.38,c+.38); if(HC<4) A.pendant(F.at(cu,c,HC-.7,0),.7,shade,0xffcf80); nt++; return true; };
  let j=0; H.spread(P,1.1,cv-1.4,2.15,1.6,12,(u,v)=>(j++%3===2?low:high)(u,v)); if(nt<2) H.spread(P,.8,cv-1.3,2.05,1.4,4,high);
  /* on the walls: screens in a sports bar, prints elsewhere */
  let ts=Math.max(0,(k.tvs||0)-G.tvs.length); K.onWalls(P,F,cv,9,(p,i)=>{ if(ts>0&&(i%2===0||k.tvs>4)&&HC>2.4){ ts--; PIECE.screen(p,1.15,Math.min(HC-.42,2.12),.1); return; } const h=.74; p.box('wood',top,0,1.72,0,h*.8+.07,h+.07,.03,.005).pic(printT(i,acc),0,1.72,.017,h*.8,h,false); });
  return P.shop=G; }
/* a jukebox: arched, lit, its little cards plain */
function juke(p,c,glow){ p.box('wood',0x4a2a18,0,.62,0,.86,1.24,.5,.02).cyl('wood',0x4a2a18,0,1.2,0,.43,.5,{rx:Math.PI/2,s:32}).cyl('glow',glow===0xffdca0?0xffa53a:glow,0,1.2,.03,.38,.45,{rx:Math.PI/2,s:32}).cyl('gloss',c,0,1.2,.04,.335,.45,{rx:Math.PI/2,s:32}).cyl('gloss',0xf4ead0,0,1.2,.05,.29,.45,{rx:Math.PI/2,s:32}).box('gloss',BLK,0,.84,.255,.7,.22,.02,.006); for(let i=0;i<14;i++) p.box('paint',i%3?0xfdf6e2:0xf2d28a,-.28+(i%7)*.093,.875-(i>6?.085:0),.268,.08,.06,.003); for(const s of [-1,1]) p.box('glow',s>0?0xff6a4a:0x4ac8e0,s*.37,.62,.256,.045,1.1,.012); for(let i=0;i<8;i++) p.box('steel',CHR,0,.16+i*.062,.256,.62,.022,.014,.004); p.cyl('gloss',BLK,0,1.2,.278,.15,.006,{rx:Math.PI/2,s:30}).cyl('gloss',c,0,1.2,.282,.05,.006,{rx:Math.PI/2,s:20}); }
window.SHOPBAR={plan,glass,plate,bite,tool,served,tv,PIECE,juke,boardT};
})();
