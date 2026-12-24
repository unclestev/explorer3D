/* What stands on a shop's shelves (owner 2026-12-22: "for grocery stores, can we enhance the visual of the products on the shelf?"): cereal
   boxes, cans, jars, bottles, jugs, bags, cartons, fruit in crates, books, folded clothes… each with its own shape and printed label, several of
   the same side by side as in a real store, with price-tag strips along the shelf edge. Only plain words on the labels (OATS, SOUP): no brand
   names, colours or look-alikes, and no prices.
   A shelf is filled a bay (1.2 m) at a time from about fifty ready-made bays. Close to you a bay is real shapes; farther off it is a flat
   picture of that same bay (taken once, from the shapes themselves), so a supermarket with thousands of bays costs little.
   js/enh/interiors.js asks for bays (Kit row / crate) by aisle: CAT. window.GOODS = {CAT, SIGN, pick, crate, mesh, signs, BAYS, tick} */
(()=>{
'use strict';
const TAU=Math.PI*2, D0=.42, YB=-.045, YT=.355, W0=1.2;
const rng=s=>()=>{ s=(s+0x6D2B79F5)|0; let t=Math.imul(s^(s>>>15),1|s); t=(t+Math.imul(t^(t>>>7),61|t))^t; return ((t^(t>>>14))>>>0)/4294967296; };
const hash=(a,b,c)=>{ let h=(a*374761393+b*668265263+c*2147483647)|0; h=Math.imul(h^(h>>>13),1274126177); return (h^(h>>>16))>>>0; };

/* ---------- the labels: 9 x 9 on one sheet ---------- */
/* little pictures, drawn round (0, 0) about 1 across */
const dot=(x,X,Y,r,c)=>{ x.fillStyle=c; x.beginPath(); x.arc(X,Y,r,0,TAU); x.fill(); }, ell=(x,X,Y,a,b,t,c)=>{ x.fillStyle=c; x.beginPath(); x.ellipse(X,Y,a,b,t,0,TAU); x.fill(); };
const PIC={
  bowl(x,c){ for(let i=0;i<16;i++) dot(x,-.34+(i%8)*.095,-.06-((i*7)%5)*.035-(i>7?.07:0),.062,i%3?c:'#fff3d0'); x.fillStyle='#fff'; x.beginPath(); x.arc(0,-.02,.46,0,Math.PI); x.fill(); x.fillStyle='rgba(0,0,0,.14)'; x.beginPath(); x.arc(0,-.02,.46,.1,1.2); x.lineTo(0,-.02); x.fill(); },
  fruit(x,c){ dot(x,-.17,.1,.27,c); dot(x,.2,.13,.25,c); dot(x,.02,-.14,.26,c); for(const [a,b] of [[-.25,0],[.13,.04],[-.06,-.24]]) dot(x,a,b,.06,'rgba(255,255,255,.55)'); ell(x,.14,-.42,.17,.07,-.6,'#4a8a3a'); },
  leaf(x,c){ for(const t of [-.7,0,.7]){ x.save(); x.rotate(t); ell(x,0,-.2,.13,.32,0,c); x.strokeStyle='rgba(255,255,255,.5)'; x.lineWidth=.025; x.beginPath(); x.moveTo(0,.1); x.lineTo(0,-.45); x.stroke(); x.restore(); } },
  grain(x,c){ x.strokeStyle=c; x.lineWidth=.04; for(const s of [-.18,0,.18]){ x.beginPath(); x.moveTo(s*.4,.45); x.quadraticCurveTo(s,.1,s*1.5,-.4); x.stroke(); for(let i=0;i<5;i++) for(const q of [-1,1]) ell(x,s*(1+i*.12)+q*.06,-.36+i*.12,.045,.085,q*.6,c); } },
  pasta(x,c){ x.strokeStyle=c; x.lineWidth=.055; for(let i=0;i<7;i++){ x.beginPath(); x.ellipse((i-3)*.05,(i%3)*.05-.05,.4-i*.03,.2+i*.02,i*.5,0,TAU); x.stroke(); } dot(x,.05,-.02,.13,'#c0392b'); },
  drop(x,c){ x.fillStyle=c; x.beginPath(); x.moveTo(0,-.45); x.bezierCurveTo(.5,.1,.32,.44,0,.44); x.bezierCurveTo(-.32,.44,-.5,.1,0,-.45); x.fill(); ell(x,-.1,.16,.05,.13,.4,'rgba(255,255,255,.6)'); },
  chips(x,c){ for(let i=0;i<8;i++) ell(x,Math.cos(i*2.4)*.27,Math.sin(i*2.4)*.23,.2,.13,i,i%2?c:'#f6d98a'); },
  round(x,c){ for(const [a,b] of [[-.2,.1],[.2,.12],[0,-.16]]){ dot(x,a,b,.24,c); for(let i=0;i<6;i++) dot(x,a+Math.cos(i*1.9)*.13,b+Math.sin(i*1.9)*.13,.034,'rgba(70,35,15,.75)'); } },
  bubbles(x,c){ for(let i=0;i<11;i++){ const r=.05+((i*5)%7)*.018; x.strokeStyle=c; x.lineWidth=.03; x.beginPath(); x.arc(Math.cos(i*2.4)*.05*i*.8,Math.sin(i*2.4)*.05*i*.8,r,0,TAU); x.stroke(); } },
  paw(x,c){ ell(x,0,.16,.24,.19,0,c); for(const a of [-.28,-.1,.1,.28]) ell(x,a,-.14-(Math.abs(a)<.2?.1:0),.075,.11,a,c); },
  star(x,c){ x.fillStyle=c; x.beginPath(); for(let i=0;i<20;i++){ const r=i%2?.32:.48, t=i/20*TAU; x.lineTo(Math.cos(t)*r,Math.sin(t)*r); } x.fill(); dot(x,0,0,.2,'rgba(255,255,255,.85)'); },
  cow(x,c){ ell(x,-.2,-.1,.2,.14,.3,c); ell(x,.2,.12,.17,.13,-.4,c); ell(x,.16,-.24,.1,.08,0,c); ell(x,-.14,.26,.13,.08,.2,c); },
  pizza(x,c){ dot(x,0,0,.46,'#d8a050'); dot(x,0,0,.39,'#c0402a'); dot(x,0,0,.36,'#f0d080'); for(let i=0;i<7;i++) dot(x,Math.cos(i*2.4)*.24,Math.sin(i*2.4)*.24,.07,c); },
  tool(x,c){ x.save(); x.rotate(.7); x.fillStyle=c; x.fillRect(-.05,-.2,.1,.62); x.fillRect(-.2,-.4,.4,.2); x.restore(); },
  grape(x,c){ x.strokeStyle='#5a4a20'; x.lineWidth=.045; x.beginPath(); x.moveTo(0,-.2); x.quadraticCurveTo(0,-.38,.12,-.44); x.stroke(); ell(x,-.14,-.33,.14,.08,.4,'#5a8a3a'); [[-.2,-.12],[0,-.14],[.2,-.12],[-.1,.06],[.1,.06],[-.2,.02],[.2,.02],[0,.22],[0,.38]].forEach(q=>{ dot(x,q[0],q[1],.115,c); dot(x,q[0]-.035,q[1]-.035,.028,'rgba(255,255,255,.55)'); }); },
  robot(x,c){ x.fillStyle=c; x.fillRect(-.22,-.36,.44,.3); x.fillRect(-.27,-.02,.54,.32); x.fillRect(-.42,.0,.11,.26); x.fillRect(.31,.0,.11,.26); x.fillRect(-.2,.32,.14,.15); x.fillRect(.06,.32,.14,.15); x.fillRect(-.02,-.46,.04,.1); dot(x,0,-.47,.045,'#e8482a'); for(const a of [-.1,.1]){ dot(x,a,-.23,.065,'#fff'); dot(x,a,-.23,.03,'#20303a'); } x.fillStyle='#20303a'; x.fillRect(-.11,-.13,.22,.03); x.fillRect(-.14,.06,.28,.14); for(let i=0;i<3;i++) dot(x,-.08+i*.08,.13,.028,['#e8482a','#f0c030','#4ab06a'][i]); },
  jigsaw(x,c){ const C=[c,'#e8b23a','#4a9a5a','#3f7ab8']; for(let i=0;i<4;i++){ const X=(i%2)*.4-.4, Y=(i>>1)*.4-.4; x.fillStyle=C[i]; x.fillRect(X+.008,Y+.008,.384,.384); } dot(x,0,-.2,.085,C[0]); dot(x,.2,0,.085,C[1]); dot(x,-.2,0,.085,C[2]); dot(x,0,.2,.085,C[3]); },
  plug(x,c){ x.strokeStyle=c; x.lineWidth=.055; x.lineCap='round'; x.beginPath(); x.moveTo(0,-.06); x.bezierCurveTo(-.55,.1,-.3,.5,.02,.3); x.bezierCurveTo(.3,.12,.42,.26,.3,.44); x.stroke(); x.fillStyle=c; x.fillRect(-.12,-.3,.24,.24); x.fillRect(-.07,-.45,.035,.15); x.fillRect(.035,-.45,.035,.15); },
  phones(x,c){ x.strokeStyle=c; x.lineWidth=.08; x.beginPath(); x.arc(0,.04,.34,Math.PI,TAU); x.stroke(); for(const e of [-1,1]){ ell(x,e*.33,.16,.11,.2,0,c); ell(x,e*.3,.16,.045,.13,0,'rgba(255,255,255,.35)'); } },
  blade(x,c){ x.strokeStyle='rgba(255,255,255,.35)'; x.lineWidth=.03; for(const r of [.42,.3]){ x.beginPath(); x.arc(0,.4,r,Math.PI*1.2,Math.PI*1.8); x.stroke(); } x.save(); x.translate(0,.4); x.rotate(-.55); x.fillStyle=c; x.fillRect(-.03,-.86,.06,.8); x.fillRect(-.075,-.6,.15,.12); x.restore(); },
  wave(x,c){ x.fillStyle=c; for(let k=0;k<3;k++){ x.beginPath(); x.moveTo(-.5,-.2+k*.24); x.bezierCurveTo(-.2,-.45+k*.24,.2,.05+k*.24,.5,-.2+k*.24); x.lineTo(.5,-.1+k*.24); x.bezierCurveTo(.2,.15+k*.24,-.2,-.35+k*.24,-.5,-.1+k*.24); x.fill(); } }
};
/* a label: [word, ground, band, ink, picture, its colour, layout] (layout 0 band over the picture, 1 band in the middle, 2 picture on top, slanted band) */
const ART={
  hoops:['HOOPS','#e8b23a','#7a3a8a','#fff','bowl','#d88a2a',0],flakes:['FLAKES','#3f8fb8','#f6f0dc','#1f4a66','bowl','#e0a040',2],oats:['OATS','#e9dcc0','#8a4a2a','#fff','grain','#a8722a',0],bran:['BRAN','#6a3f7a','#f0d060','#4a2458','grain','#f0d890',1],berry:['BERRY CRUNCH','#c8d8ec','#a83a5a','#fff','fruit','#5a4ab0',0],
  soup:['SOUP','#f2ead6','#b8502e','#fff','bowl','#c8702a',1],beans:['BEANS','#3f6f4a','#f0e6c8','#2a4a30','round','#a8623a',1],corn:['CORN','#f0cc50','#3a7a48','#fff','grain','#e8a820',0],peas:['PEAS','#cfe0b0','#3f7a3a','#fff','leaf','#5a9a40',0],tomato:['TOMATO','#f4ecdc','#a8322a','#fff','fruit','#c83a2a',2],peaches:['PEACHES','#5a90b0','#f6e2c0','#b0602a','fruit','#f0a050',1],
  sauce:['PASTA SAUCE','#f2e2b8','#7a2a22','#fff','fruit','#c23a2a',0],salsa:['SALSA','#2f6a4a','#e8b040','#3a2a10','fruit','#d8452a',1],jam:['JAM','#f6eef0','#8a2a5a','#fff','fruit','#a02a4a',2],peanut:['PEANUT','#c8843a','#f6ead0','#6a3a1a','round','#d8a860',1],
  pasta:['PASTA','#2f5a8a','#f4ecd8','#2f5a8a','pasta','#f0cc70',1],mac:['MACARONI','#e88a30','#fdf4dc','#a04a18','pasta','#f8d860',0],rice:['RICE','#f2efe6','#3a7a7a','#fff','grain','#c8a860',2],
  chips:['CHIPS','#d8b030','#8a2f2a','#fff','chips','#e8b850',1],ripple:['RIPPLES','#3a7a9a','#f0e8d0','#24506a','chips','#f0c060',0],pretzel:['PRETZELS','#6a4028','#f0d8a8','#4a2a18','pasta','#c8803a',1],popcorn:['POPCORN','#f0ece0','#b04a6a','#fff','star','#f0cc60',0],nacho:['NACHOS','#b84a26','#f4d060','#6a2410','chips','#e8982a',2],
  crackers:['CRACKERS','#c0503a','#f8ecd0','#8a2a1a','round','#e8c080',1],cookies:['COOKIES','#4a6aa0','#f4e4c4','#2a4474','round','#c88a4a',2],granola:['GRANOLA','#7a9a4a','#fbf4dc','#4a6426','grain','#b07a30',0],
  cola:['COLA','#4a2a5a','#e0a848','#38204a','bubbles','#f0d8a0',1],lime:['LEMON LIME','#8ac04a','#f6f8dc','#3a7a2a','fruit','#d8e048',1],orange:['ORANGE','#e8822a','#fff4dc','#b0561a','fruit','#f8b040',1],juice:['JUICE','#f8f0d8','#d8782a','#fff','fruit','#f09a30',2],water:['WATER','#a8d4ea','#2a6a9a','#fff','wave','#f0faff',1],
  flour:['FLOUR','#f4efe2','#a8503a','#fff','grain','#c89a50',2],sugar:['SUGAR','#f6f4f0','#c06a8a','#fff','star','#e8a8b8',1],spice:['SPICE','#e8dcc0','#4a6a3a','#fff','leaf','#7a8a3a',0],oil:['OLIVE OIL','#d8cc78','#4a5a24','#fff','drop','#8a9a2a',2],
  suds:['LAUNDRY','#2a7a9a','#f0b840','#1a4a66','bubbles','#e8f8ff',1],bleach:['CLEANER','#f0f4f4','#3a8a7a','#fff','bubbles','#5ab0a0',0],dish:['DISH SOAP','#7ac0a0','#f6fbf0','#2a7a5a','drop','#3a9a7a',1],towels:['PAPER TOWELS','#eaf0f4','#4a7ab0','#fff','wave','#9ac0e0',1],tissue:['SOFT TISSUE','#dcd0ea','#7a5aa0','#fff','wave','#f4ecfa',0],
  kibble:['DOG FOOD','#8a3a2a','#f0d8a0','#5a2014','paw','#f0d8a0',2],catfood:['CAT FOOD','#5a7a9a','#f4ecd8','#34506a','paw','#f4ecd8',1],shampoo:['SHAMPOO','#c890b8','#fbf0f6','#7a3a68','drop','#f8dcec',1],lotion:['LOTION','#f2e8dc','#a88a6a','#fff','leaf','#c0a47a',1],vitamin:['VITAMINS','#f0a030','#3a5a3a','#fff','star','#fbe08a',1],paste:['TOOTHPASTE','#f4f8fa','#2a7ab0','#fff','wave','#5ab8d0',1],bandage:['FIRST AID','#f6f2ea','#3a8a6a','#fff','star','#5aa888',1],
  milk:['MILK','#f6f8fa','#3a6ab0','#fff','cow','#3a4450',2],choco:['CHOCOLATE','#6a4430','#f0dcc0','#4a2a1a','cow','#f0dcc0',2],yogurt:['YOGURT','#f8f0f2','#b85a88','#fff','fruit','#c04a6a',1],butter:['BUTTER','#f6e08a','#3a6a9a','#fff','star','#fbf2c0',1],cheese:['CHEESE','#f0b040','#8a3a20','#fff','round','#f8d870',1],eggs:['EGGS','#c8b8a0','#5a7a4a','#fff','round','#f0e2cc',1],
  pizza:['PIZZA','#2a3a4a','#d8a030','#2a1a10','pizza','#a8302a',0],peasF:['FROZEN PEAS','#2a7a6a','#e8f4e8','#1a5a4a','leaf','#8ac860',2],icecream:['ICE CREAM','#f4dce4','#8a4a5a','#fff','round','#b07a5a',2],bread:['BREAD','#e8c890','#7a4a24','#fff','grain','#b0783a',1],
  paint:['PAINT','#f0f0ec','#3a6a8a','#fff','drop','#d8602a',1],screws:['SCREWS','#d8a030','#2a2a2c','#fff','tool','#4a4a4c',0],drill:['POWER TOOL','#2a4a5a','#e07a2a','#fff','tool','#f0c040',0],bulbs:['BULBS','#f4f0d8','#c8962a','#fff','star','#f8e070',2],glue:['GLUE','#c84a2a','#f8f0dc','#7a2414','drop','#f8e0a0',1],
  book1:['','#2f4a6a','#d8b060','#f4ead0','star','#d8b060',3],book2:['','#8a2f2a','#f0e0c0','#f0e0c0','leaf','#e8c890',3],book3:['','#e8dcc0','#3f5f4a','#3f5f4a','wave','#5a8a9a',3],game:['GAME','#1f2a3a','#5ab0a0','#fff','star','#e07a4a',2],gift:['','#b85a6a','#f4e0c0','#fff','star','#f4e0c0',3],
  wineR:['RED WINE','#efe6d2','#7a1f2c','#fff','grape','#7a1f3a',0],wineW:['WHITE WINE','#f4f0dc','#6a7a30','#fff','grape','#b8bc48',0],whisky:['WHISKEY','#e8d8b4','#2f241c','#f0d8a0','grain','#a86a22',1],vodka:['VODKA','#e8eef2','#2a4a7a','#fff','star','#8ab0d8',0],beer:['LAGER','#2f5a3a','#e8c050','#2a3a20','grain','#f0d878',0],
  motor:['MOTOR OIL','#2a2c30','#e8a020','#20180a','drop','#f0b830',0],washer:['WASHER FLUID','#e8f4fc','#1a5aa0','#fff','wave','#3a90d0',0],wiper:['WIPER BLADE','#1f2a36','#d8dce0','#b02a20','blade','#e8e8e8',4],
  robot:['ROBOT','#2a6ab0','#f0c030','#2a2a40','robot','#d8dee4',0],puzzle:['PUZZLE','#f2ece0','#6a3a8a','#fff','jigsaw','#d8502a',2],cable:['CHARGER','#f4f6f8','#2a8a9a','#fff','plug','#34383e',0],headph:['HEADPHONES','#30343c','#e8e8ea','#20242a','phones','#60c0d0',0]
};
const NAMES=Object.keys(ART), GRID=9, CELL={}; NAMES.forEach((n,i)=>CELL[n]=i);
const BLANK=GRID*GRID-1, TAGS=GRID*GRID-2;                  /* a white square (plain colours), and the strip of price tags */
/* wrap: how much of the label's width faces you (a can's words must not run round its sides) */
function drawArt(x,a,w,h,wrap){ const [word,bg,band,ink,pic,pc,ly]=a; x.fillStyle=bg; x.fillRect(0,0,w,h);
  const g=x.createLinearGradient(0,0,0,h); g.addColorStop(0,'rgba(255,255,255,.22)'); g.addColorStop(.5,'rgba(255,255,255,0)'); g.addColorStop(1,'rgba(0,0,0,.2)'); x.fillStyle=g; x.fillRect(0,0,w,h);
  const at=(cx,cy,s)=>{ x.save(); x.translate(cx,cy); x.scale(s,s); PIC[pic](x,pc); x.restore(); };
  const bandAt=(y,bh,tilt)=>{ x.save(); x.translate(w/2,y); x.rotate(tilt||0); x.fillStyle='rgba(0,0,0,.18)'; x.fillRect(-w,-bh/2+h*.012,2*w,bh); x.fillStyle=band; x.fillRect(-w,-bh/2,2*w,bh);
    if(word){ x.fillStyle=ink; x.textAlign='center'; x.textBaseline='middle'; const L=word.split(' '), n=L.length; let fs=bh*(n>1?.46:.72); x.font='900 '+fs+'px Arial, sans-serif'; const mw=Math.max(...L.map(s=>x.measureText(s).width)); if(mw>w*wrap) fs*=w*wrap/mw; x.font='900 '+fs+'px Arial, sans-serif'; L.forEach((s,i)=>x.fillText(s,0,(i-(n-1)/2)*fs*1.02)); } x.restore(); };
  const m=Math.min(w,h);
  if(ly===4){ at(w/2,h*.17,m*.86); x.fillStyle=band; x.fillRect(w*.12,h*.33,w*.76,h*.6); x.save(); x.translate(w/2,h*.63); x.rotate(-Math.PI/2); x.fillStyle=ink; x.textAlign='center'; x.textBaseline='middle'; let fs=w*.52; x.font='900 '+fs+'px Arial, sans-serif'; const mw=x.measureText(word).width; if(mw>h*.55){ fs*=h*.55/mw; x.font='900 '+fs+'px Arial, sans-serif'; } x.fillText(word,0,0); x.restore(); return; }
  if(ly===0){ at(w/2,h*.64,m*.62); bandAt(h*.2,h*.23); } else if(ly===1){ at(w/2,h*.24,Math.min(w*.62,h*.38)); bandAt(h*.56,h*.26); x.fillStyle=pc; x.globalAlpha=.5; x.fillRect(0,h*.86,w,h*.05); x.globalAlpha=1; }
  else if(ly===2){ at(w/2,h*.36,Math.min(w*.8,h*.54)); bandAt(h*.77,h*.23,-.1); } else { at(w/2,h*.4,m*.56); x.fillStyle=band; x.fillRect(w*.14,h*.74,w*.72,h*.035); x.fillRect(w*.26,h*.82,w*.48,h*.025); x.strokeStyle=band; x.lineWidth=m*.02; x.strokeRect(w*.06,h*.05,w*.88,h*.9); }
  x.fillStyle=ink; x.globalAlpha=.4; for(let i=0;i<3;i++) x.fillRect(w*.08,h*(.93+i*.02),w*(.3-i*.06),h*.008); x.globalAlpha=1; }
let SHEET=null;
const small=()=>{ try{ return QL===0||matchMedia('(pointer:coarse)').matches; }catch(e){ return false; } };
function sheet(){ if(SHEET) return SHEET; const s=small()?112:224, c=document.createElement('canvas'); c.width=c.height=s*GRID; const x=c.getContext('2d'); x.fillStyle='#fff'; x.fillRect(0,0,c.width,c.height);
  const cell=(i,f)=>{ x.save(); x.translate((i%GRID)*s,(i/GRID|0)*s); x.beginPath(); x.rect(0,0,s,s); x.clip(); f(); x.restore(); };
  NAMES.forEach((n,i)=>cell(i,()=>{ const q=ASPECT[n]||1; x.scale(s/(100*q),s/100); drawArt(x,ART[n],100*q,100,ROUND[n]||.88); }));
  /* price tags: a clear strip with a white ticket every 0.2 m: a bar code and lines, no price */
  cell(TAGS,()=>{ x.fillStyle='#c9cdd0'; x.fillRect(0,0,s,s); x.fillStyle='#aab0b4'; x.fillRect(0,s*.88,s,s*.12); for(let i=0;i<6;i++){ const X=s*(i/6+.03), w=s*.1; x.fillStyle=i===2?'#f4e08a':'#fbfbf8'; x.fillRect(X,s*.1,w,s*.76); x.fillStyle='#33383c'; for(let b=0;b<7;b++) x.fillRect(X+w*(.1+b*.075),s*.5,w*(b%3?.03:.05),s*.26); x.fillRect(X+w*.1,s*.2,w*.72,s*.1); x.fillRect(X+w*.68,s*.52,w*.2,s*.2); } });
  SHEET=new THREE.CanvasTexture(c); SHEET.anisotropy=small()?2:8; return SHEET; }

/* ---------- shapes: joined into one piece per bay; colours carry the soft shading ---------- */
function Pen(){ const p=[], n=[], t=[], c=[]; const Z={p,n,t,c};
  const uv=(i,u,v)=>{ const e=.012; return [((i%GRID)+e+u*(1-2*e))/GRID,1-((i/GRID|0)+1-e-v*(1-2*e))/GRID]; };
  Z.v=(P,Nn,cell,u,v,col,k)=>{ p.push(P[0],P[1],P[2]); n.push(Nn[0],Nn[1],Nn[2]); const q=uv(cell,u,v); t.push(q[0],q[1]); c.push(col[0]*k,col[1]*k,col[2]*k); };
  /* four corners counter-clockwise from the lower left, one shade below and one above */
  Z.quad=(A,B,C,D,Nn,cell,col,k0,k1,u0,u1)=>{ u0=u0||0; u1=u1==null?1:u1; const a=[A,u0,0,k0], b=[B,u1,0,k0], d=[C,u1,1,k1], e=[D,u0,1,k1]; for(const q of [a,b,d,a,d,e]) Z.v(q[0],Nn,cell,q[1],q[2],col,q[3]); };
  Z.geo=()=>{ const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(p,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(t,2)); g.setAttribute('color',new THREE.Float32BufferAttribute(c,3)); return g; };
  return Z; }
const WHITE=[1,1,1], rgb=h=>[(h>>16&255)/255,(h>>8&255)/255,(h&255)/255];
const avg=s=>{ const h=parseInt(s.slice(1),16); return rgb(h); };
/* a box, its printed face to the front; x, y = middle of its foot, z = its front */
function box(Z,x,y,z,w,h,d,art,side,tw){ const c=CELL[art], S=side||avg(ART[art][1]), a=tw||0, ca=Math.cos(a), sa=Math.sin(a), T=(X,Y,Q)=>[x+X*ca+Q*sa,y+Y,z-X*sa+Q*ca], w2=w/2;
  Z.quad(T(-w2,0,0),T(w2,0,0),T(w2,h,0),T(-w2,h,0),[sa,0,ca],c,WHITE,.84,1); Z.quad(T(w2,0,0),T(w2,0,-d),T(w2,h,-d),T(w2,h,0),[ca,0,-sa],BLANK,S,.5,.72); Z.quad(T(-w2,0,-d),T(-w2,0,0),T(-w2,h,0),T(-w2,h,-d),[-ca,0,sa],BLANK,S,.5,.72);
  Z.quad(T(-w2,h,0),T(w2,h,0),T(w2,h,-d),T(-w2,h,-d),[0,1,0],BLANK,S,1.05,.8); }
/* something round: rings [radius, height, colour or null for the label] from the foot up; only the half you can see */
function turned(Z,x,y,z,rings,art,sx,seg){ if(Z.mid==null) Z.mid=z-rings.R; const c=art?CELL[art]:BLANK, M=seg||6; sx=sx||1; const lab=rings.filter(r=>!r[2]).map(r=>r[1]), l0=Math.min(...lab), l1=Math.max(...lab)||1;
  for(let i=0;i+1<rings.length;i++){ const A=rings[i], B=rings[i+1], isL=!A[2]&&!B[2], col=isL?WHITE:rgb(A[2]||B[2]); const sl=(A[0]-B[0])/(Math.hypot(A[0]-B[0],B[1]-A[1])||1);
    for(let k=0;k<M;k++){ const t0=(k/M-.5)*Math.PI, t1=((k+1)/M-.5)*Math.PI, P=(r,t)=>[x+Math.sin(t)*r[0]*sx,y+r[1],z-rings.R+Math.cos(t)*r[0]], Nn=t=>[Math.sin(t)*.95,sl,Math.cos(t)*.95], K=t=>.5+.52*Math.cos(t-.25);
      const V=(r,t,u)=>{ Z.v(P(r,t),Nn(t),isL?c:BLANK,u,isL?(r[1]-l0)/(l1-l0||1):.5,col,K(t)); }; const u0=k/M, u1=(k+1)/M; V(A,t0,u0); V(A,t1,u1); V(B,t1,u1); V(A,t0,u0); V(B,t1,u1); V(B,t0,u0); } }
  const T=rings[rings.length-1]; if(T[0]>.004){ const col=T[2]?rgb(T[2]):[.8,.82,.84]; for(let k=0;k<8;k++){ const a=k/8*TAU, b=(k+1)/8*TAU, q=[0,1,0]; Z.v([x,y+T[1],z-rings.R],q,BLANK,.5,.5,col,1); Z.v([x+Math.sin(a)*T[0]*sx,y+T[1],z-rings.R+Math.cos(a)*T[0]],q,BLANK,.5,.5,col,.86); Z.v([x+Math.sin(b)*T[0]*sx,y+T[1],z-rings.R+Math.cos(b)*T[0]],q,BLANK,.5,.5,col,.86); } } }
const R_=(R,a)=>{ a.R=R; return a; };
const can=(r,h)=>R_(r,[[r*.95,0,0xb8bec2],[r,.006,0xc8ced2],[r,.007,null],[r,h-.008,null],[r,h-.007,0xd0d6da],[r*.93,h,0xc4cace]]);
const jar=(r,h,lid)=>R_(r,[[r*.94,0,null],[r,.02,null],[r,h*.74,null],[r*.8,h*.84,lid],[r*.84,h*.85,lid],[r*.84,h,lid]]);
const bottle=(r,h,cap,neck)=>R_(r,[[r*.9,0,neck],[r,.03,neck],[r,h*.2,null],[r,h*.6,null],[r*.93,h*.66,neck],[r*.36,h*.9,neck],[r*.36,h*.91,cap],[r*.36,h,cap]]);
const tub=(r,h,lid)=>R_(r,[[r*.84,0,null],[r*.98,h*.86,null],[r*1.04,h*.87,lid],[r*1.04,h,lid]]);
const roll=(r,h)=>R_(r,[[r,0,null],[r,h,null]]);
/* a filled bag: a pillow, pinched at the top and foot */
function bag(Z,x,y,z,w,h,d,art,lean){ const c=CELL[art], NX=4, NY=5, S=avg(ART[art][1]); const P=(i,j)=>{ const u=i/NX*2-1, v=j/NY, b=Math.pow(Math.sin(Math.PI*(.06+v*.88)),.55)*Math.sqrt(Math.max(0,1-u*u*.92)); return [x+u*w/2*(.94+.06*Math.cos(v*5)),y+v*h,z-d/2+b*d/2-(lean||0)*v+Math.sin(i*2.1+j*1.7+x*30)*.004]; };
  for(let j=0;j<NY;j++) for(let i=0;i<NX;i++){ const q=[[i,j],[i+1,j],[i+1,j+1],[i,j],[i+1,j+1],[i,j+1]]; for(const [a,b] of q){ const u=a/NX*2-1, v=b/NY-.5; Z.v(P(a,b),[u*.75,v*.9,.8],c,a/NX,b/NY,WHITE,.98-.3*u*u-.3*Math.max(0,-v)*2+.12*Math.sin(a*2.3+b*3.1)*.5); } }
  Z.quad(P(NX,0),[x+w/2,y,z-d],[x+w/2,y+h,z-d*.6],P(NX,NY),[1,0,0],BLANK,S,.4,.5); Z.quad([x-w/2,y,z-d],P(0,0),P(0,NY),[x-w/2,y+h,z-d*.6],[-1,0,0],BLANK,S,.4,.5); }
/* a carton with a folded top; a jug with a handle on its side */
function carton(Z,x,y,z,w,h,d,art){ const b=h*.8; box(Z,x,y,z,w,b,d,art); const S=avg(ART[art][2]), w2=w/2; Z.quad([x-w2,y+b,z],[x+w2,y+b,z],[x+w2,y+h*.96,z-d/2],[x-w2,y+h*.96,z-d/2],[0,.7,.7],BLANK,S,1,.86); Z.quad([x-w2,y+h*.95,z-d/2],[x+w2,y+h*.95,z-d/2],[x+w2,y+h,z-d/2],[x-w2,y+h,z-d/2],[0,0,1],BLANK,S,.8,1); turned(Z,x,y+h*.84,z-.004,R_(.014,[[.014,0,0xf0f0ec],[.014,.022,0xf0f0ec]]),null,1,4); }
function jug(Z,x,y,z,w,h,d,art,cap,body){ const c=rgb(body); turned(Z,x,y,z,R_(d/2,[[d*.46,0,body],[d*.5,.02,body],[d*.5,h*.18,null],[d*.5,h*.62,null],[d*.42,h*.72,body],[d*.16,h*.88,body],[d*.19,h*.885,cap],[d*.19,h,cap]]),art,w/d,8);
  const hx=x+w*.3; Z.quad([hx-.012,y+h*.6,z-d*.3],[hx+.014,y+h*.6,z-d*.3],[hx-.02,y+h*.86,z-d*.4],[hx-.045,y+h*.86,z-d*.4],[.2,.3,.9],BLANK,c,.7,1); }
/* a heap of round fruit; k: how much taller or longer than round, stem: a green top */
function ball(Z,x,y,z,r,col,sx,sy,sz,q){ const NA=7, NB=3, c=rgb(col), P=(i,j)=>{ const t=i/NA*TAU+q, f=-.5+j/NB*(Math.PI/2+.5), cf=Math.cos(f); return [[Math.sin(t)*cf,Math.sin(f),Math.cos(t)*cf]]; };
  for(let j=0;j<NB;j++) for(let i=0;i<NA;i++) for(const [a,b] of j===NB-1?[[i,j],[i+1,j],[i,j+1]]:[[i,j],[i+1,j],[i+1,j+1],[i,j],[i+1,j+1],[i,j+1]]){ const m=P(a,b)[0], hi=Math.max(0,m[1]*.8+m[2]*.3-m[0]*.25); Z.v([x+m[0]*r*sx,y+m[1]*r*sy,z+m[2]*r*sz],m,BLANK,.5,.5,c,.42+.66*hi); } }

/* ---------- the bays ---------- */
/* a product: how wide it stands, how tall, how many on top of each other, and how to make it at (pen, x, y, z, random) */
const PR={};
const pr=(k,w,h,st,f,asp)=>{ PR[k]={w,h,st,f}; ASPECT[k.replace(/_.*/,'')]=asp||w/h; }; const ASPECT={}, ROUND={};
const bx=(k,w,h,d,st)=>pr(k,w,h,st||1,(Z,x,y,z,R)=>box(Z,x,y,z,w,h,d,k,null,(R()-.5)*.07));
const tn=(k,r,h,mk,st,sx)=>{ ROUND[k]=.52; pr(k,2*r*(sx||1),h,st||1,(Z,x,y,z)=>turned(Z,x,y,z,mk,k,sx),Math.PI*r*(sx||1)/h/labH(mk,h)); };
/* the part of its height the label covers */
const labH=(mk,h)=>{ const y=mk.filter(q=>!q[2]).map(q=>q[1]); return (Math.max(...y)-Math.min(...y))/h; };
const BAGS={}, bg=(k,w,h,d,lean)=>{ BAGS[k]=[w,h,d]; ROUND[k]=.7; pr(k,w,h,1,(Z,x,y,z,R)=>bag(Z,x+(R()-.5)*.01,y,z,w,h*(.97+R()*.05),d,k,lean==null?.05:lean)); };
for(const k of ['hoops','flakes','oats','bran','berry']) bx(k,.195,.29,.075);
for(const k of ['soup','beans','corn','peas','tomato']) tn(k,.038,.112,can(.038,.112),3); tn('peaches',.05,.118,can(.05,.118),2);
tn('sauce',.042,.17,jar(.042,.17,0xc8a040)); tn('salsa',.045,.135,jar(.045,.135,0x2a2a2a),2); tn('jam',.036,.115,jar(.036,.115,0xe8e4da),2); tn('peanut',.044,.145,jar(.044,.145,0xb0402a),2);
bx('pasta',.085,.25,.05); bx('mac',.09,.185,.04); bg('rice',.17,.24,.09);
for(const k of ['chips','ripple','nacho']) bg(k,.225,.31,.13); bg('pretzel',.18,.28,.1); bg('popcorn',.19,.3,.12);
bx('crackers',.145,.2,.06); bx('cookies',.2,.15,.07,2); bx('granola',.15,.16,.05,2);
ROUND.suds=ROUND.bleach=ROUND.milk=.56; tn('cola',.053,.31,bottle(.053,.31,0xe0a848,0x3a1c16)); tn('lime',.053,.31,bottle(.053,.31,0xf0f0ea,0x5aa04a)); tn('orange',.053,.31,bottle(.053,.31,0x2a6a9a,0xe88a30)); tn('juice',.055,.27,bottle(.055,.27,0x3a8a4a,0xe8a040)); tn('water',.036,.215,bottle(.036,.215,0x2a7ab8,0xc4e2f0));
bg('flour',.16,.25,.11,0); bg('sugar',.14,.22,.1,0); tn('spice',.024,.105,jar(.024,.105,0xb83a2a),2); tn('oil',.036,.28,bottle(.036,.28,0x2a2a22,0x9a9a30));
pr('suds',.2,.29,1,(Z,x,y,z)=>jug(Z,x,y,z,.19,.285,.12,'suds',0xf0b840,0x2a7a9a),1.7); pr('bleach',.15,.29,1,(Z,x,y,z)=>jug(Z,x,y,z,.145,.285,.11,'bleach',0x3a8a7a,0xf0f4f4),1.3); tn('dish',.034,.22,bottle(.034,.22,0xf4f4f0,0x7ac0a0),1,1.3);
tn('towels',.062,.28,roll(.062,.28)); bx('tissue',.23,.12,.12,2); bg('kibble',.32,.33,.14,.03); tn('catfood',.043,.06,can(.043,.06),4);
tn('shampoo',.034,.21,bottle(.034,.21,0xf8f0f6,0xc890b8),1,1.2); tn('lotion',.036,.19,jar(.036,.19,0xb09070),1,1.2); tn('vitamin',.031,.11,jar(.031,.11,0xf4f4f0),2); bx('paste',.2,.05,.045,4); bx('bandage',.13,.09,.05,3);
pr('milk',.16,.27,1,(Z,x,y,z)=>jug(Z,x,y,z,.15,.265,.15,'milk',0x3a6ab0,0xf4f6f8),1.4); pr('choco',.097,.25,1,(Z,x,y,z)=>carton(Z,x,y,z,.093,.25,.093,'choco'),.46); pr('juice_c',.097,.25,1,(Z,x,y,z)=>carton(Z,x,y,z,.093,.25,.093,'juice'),.6); ASPECT.juice=.6;
tn('yogurt',.04,.085,tub(.04,.085,0xf4f4f0),3); bx('butter',.12,.065,.07,4); bx('cheese',.15,.1,.05,3); bx('eggs',.29,.07,.1,4); bx('pizza',.27,.27,.045); bg('peasF',.18,.22,.06,.03); tn('icecream',.06,.12,tub(.06,.12,0x8a4a5a),2); bg('bread',.13,.16,.24,0);
tn('paint',.085,.19,can(.085,.19)); bx('screws',.12,.08,.09,3); bx('drill',.33,.26,.14); bx('bulbs',.12,.11,.07,3); tn('glue',.03,.2,bottle(.03,.2,0x2a2a2c,0xd8d0c0));
for(const k of ['book1','book2','book3']) pr(k,.165,.235,1,(Z,x,y,z,R)=>box(Z,x,y,z,.155,.235,.03,k,[.94,.91,.84],(R()-.5)*.12)); bx('game',.135,.19,.02); bx('gift',.17,.14,.14,2);
/* oil and washer jugs: a rounded-square body (front half, as turned() makes); the neck, cap and handle are whole and are added once (PR[k].add), so a held jug has one of each */
function slab(Z,x,y,z,w,d,rings,art,body){ const M=8, c=CELL[art], zc=z-d/2, sq=v=>Math.sign(v)*Math.pow(Math.abs(v),.55); if(Z.mid==null) Z.mid=zc; const lab=rings.filter(r=>r[2]).map(r=>r[1]), l0=Math.min(...lab), l1=Math.max(...lab), col=rgb(body);
  const P=(r,t)=>[x+sq(Math.sin(t))*r[0]*w/2,y+r[1],zc+sq(Math.cos(t))*r[0]*d/2];
  for(let i=0;i+1<rings.length;i++){ const A=rings[i], B=rings[i+1], isL=A[2]&&B[2], sl=(A[0]-B[0])*w/2/(Math.hypot((A[0]-B[0])*w/2,B[1]-A[1])||1), up=Math.sqrt(1-sl*sl);
    for(let k=0;k<M;k++){ const t0=(k/M-.5)*Math.PI, t1=((k+1)/M-.5)*Math.PI, V=(r,t,u)=>Z.v(P(r,t),[Math.sin(t)*up,sl,Math.cos(t)*up],isL?c:BLANK,u,isL?(r[1]-l0)/(l1-l0):.5,isL?WHITE:col,.56+.46*Math.cos(t-.25)); const u0=(sq(Math.sin(t0))+1)/2, u1=(sq(Math.sin(t1))+1)/2; V(A,t0,u0); V(A,t1,u1); V(B,t1,u1); V(A,t0,u0); V(B,t1,u1); V(B,t0,u0); } }
  const T=rings[rings.length-1]; for(let k=0;k<M;k++){ const a=P(T,(k/M-.5)*Math.PI), b=P(T,((k+1)/M-.5)*Math.PI); for(const q of [[x,y+T[1],zc],a,b]) Z.v(q,[0,1,0],BLANK,.5,.5,col,.95); } }
/* a round bar through points (all the way round), with closed ends */
function rod(Z,pts,r,hex){ const col=rgb(hex), N=7, V=(a,b)=>new THREE.Vector3(a,b,0), ring=pts.map((p,i)=>{ const q=pts[Math.min(i+1,pts.length-1)], o=pts[Math.max(i-1,0)], T=new THREE.Vector3(q[0]-o[0],q[1]-o[1],q[2]-o[2]).normalize(), S=new THREE.Vector3(0,0,1).cross(T); if(S.lengthSq()<1e-6) S.set(1,0,0); S.normalize(); const U=T.clone().cross(S); return [...Array(N).keys()].map(k=>{ const a=k/N*TAU, n=S.clone().multiplyScalar(Math.cos(a)).addScaledVector(U,Math.sin(a)); return {p:[p[0]+n.x*r,p[1]+n.y*r,p[2]+n.z*r],n:[n.x,n.y,n.z]}; }); });
  const put=q=>Z.v(q.p,q.n,BLANK,.5,.5,col,.66+.34*Math.max(0,q.n[1]*.6+q.n[2]*.7+.3));
  for(let i=0;i+1<pts.length;i++) for(let k=0;k<N;k++){ const A=ring[i][k], B=ring[i][(k+1)%N], C=ring[i+1][(k+1)%N], D=ring[i+1][k]; for(const q of [A,B,C,A,C,D]) put(q); }
  for(const i of [0,pts.length-1]) for(let k=0;k<N;k++){ const up=[0,i?1:-1,0]; for(const q of i?[ring[i][k],ring[i][(k+1)%N]]:[ring[i][(k+1)%N],ring[i][k]]) Z.v(q.p,up,BLANK,.5,.5,col,.9); Z.v(pts[i],up,BLANK,.5,.5,col,.9); } }
/* one with parts that are added whole: add(pen, x, y, z of its middle) */
const whole=(k,w,h,asp,half,add)=>{ pr(k,w,h,1,(Z,x,y,z,R)=>{ const d=half(Z,x,y,z,R); add(Z,x,y,z-d/2); },asp); PR[k].half=half; PR[k].add=add; };
/* bottles: a finer half than tn()'s, the label between the two label rings */
const bt=(k,r,h,rings)=>{ ROUND[k]=.52; pr(k,2*r,h,1,(Z,x,y,z)=>turned(Z,x,y,z,R_(r,rings),k,1,8),Math.PI*r/h/labH(rings,h)); };
const wine=(r,h,glass,cap,liq)=>[[r*.9,0,glass],[r,.008,glass],[r,.052,glass],[r,.053,null],[r,.15,null],[r,.151,glass],[r,h*.6,glass],[r*.82,h*.68,glass],[r*.45,h*.745,liq],[r*.37,h*.8,liq],[r*.37,h*.85,liq],[r*.4,h*.851,cap],[r*.4,h*.985,cap],[r*.36,h,cap]];
bt('wineR',.037,.30,wine(.037,.30,0x24331f,0x7a1f2c,0x2a2a1c)); bt('wineW',.037,.30,wine(.037,.30,0x93a044,0xc8a83a,0xaab256));
bt('whisky',.042,.26,[[.037,0,0x8a4a12],[.042,.012,0xa8621c],[.042,.045,0xa8621c],[.042,.046,null],[.042,.14,null],[.042,.141,0xa8621c],[.042,.175,0xb87028],[.033,.195,0xc07a30],[.016,.208,0xb87028],[.015,.232,0xa86820],[.019,.233,0x2f241c],[.019,.26,0x2f241c]]);
bt('vodka',.04,.28,[[.036,0,0xa8c4d0],[.04,.008,0xd0e2ea],[.04,.05,0xd0e2ea],[.04,.051,null],[.04,.165,null],[.04,.166,0xd0e2ea],[.04,.2,0xd8e8f0],[.034,.218,0xd8e8f0],[.017,.232,0xd0e2ea],[.0145,.25,0xc4dae4],[.017,.251,0xc8ccd0],[.017,.28,0xc8ccd0]]);
/* a six-pack: a card carrier, the bottles' necks and caps above it, a handle up the middle */
whole('beer',.2,.19,.2/.125,(Z,x,y,z)=>{ box(Z,x,y,z,.2,.125,.14,'beer'); return .14; },(Z,x,y,z)=>{ for(const i of [-1,0,1]) for(const j of [-1,1]){ const X=x+i*.063, Z0=z+j*.038; rod(Z,[[X,y+.11,Z0],[X,y+.135,Z0],[X,y+.15,Z0]],.02,0x5a3210); rod(Z,[[X,y+.148,Z0],[X,y+.168,Z0]],.0125,0x6a3c14); rod(Z,[[X,y+.166,Z0],[X,y+.176,Z0]],.0145,0xd8b048); }
  const g=0x2f5a3a; for(const e of [-1,1]) rod(Z,[[x+e*.094,y+.12,z],[x+e*.094,y+.165,z],[x+e*.07,y+.187,z]],.0045,g); rod(Z,[[x-.074,y+.186,z],[x+.074,y+.186,z]],.0055,g); });
ROUND.motor=ROUND.washer=.56;
whole('motor',.13,.24,.62,(Z,x,y,z)=>{ slab(Z,x,y,z,.13,.08,[[.9,0],[1,.012],[1,.035],[1,.036,1],[1,.15,1],[1,.151],[1,.172],[.9,.19],[.72,.198]],'motor',0x33353a); return .08; },(Z,x,y,z)=>{ rod(Z,[[x+.032,y+.19,z],[x+.035,y+.218,z]],.0155,0x33353a); rod(Z,[[x+.035,y+.216,z],[x+.035,y+.24,z]],.0195,0xe8a020);
  rod(Z,[[x+.006,y+.194,z],[x-.002,y+.222,z],[x-.014,y+.229,z],[x-.038,y+.224,z],[x-.048,y+.21,z],[x-.048,y+.188,z]],.009,0x33353a); });
whole('washer',.16,.29,.72,(Z,x,y,z)=>{ slab(Z,x,y,z,.16,.12,[[.9,0],[1,.016],[1,.045],[1,.046,1],[1,.18,1],[1,.181],[1,.2],[.86,.23],[.56,.246]],'washer',0x2a78c8); return .12; },(Z,x,y,z)=>{ rod(Z,[[x+.022,y+.238,z],[x+.024,y+.268,z]],.022,0x2a78c8); rod(Z,[[x+.024,y+.266,z],[x+.024,y+.29,z]],.027,0xf0f4f4);
  rod(Z,[[x-.012,y+.24,z],[x-.02,y+.268,z],[x-.034,y+.276,z],[x-.056,y+.268,z],[x-.064,y+.248,z],[x-.062,y+.214,z]],.011,0x2a78c8); });
bx('wiper',.06,.32,.03); bx('robot',.2,.26,.11); bx('puzzle',.26,.18,.05); bx('cable',.09,.15,.03,2); bx('headph',.17,.21,.08);
/* a row of book backs, a pile of folded clothes, a mug: not one label each, so made whole */
const SP=[0x7a2a2a,0x2f4a6a,0xd8ccb0,0x3f5f4a,0x6a5a3a,0x2b2b2e,0xb88a3a,0x5a3a5a,0xa85a3a,0x4a7a8a];
const spines=(Z,R,x0,x1)=>{ let x=x0; while(x<x1-.02){ const w=.016+R()*.03, h=.2+R()*.095, c=rgb(SP[R()*SP.length|0]), g=rgb(R()<.6?0xd8b468:0xf0ead8), z=-.02-R()*.025, t=R()<.05?.012:0;
    if(R()<.03){ x+=.05; continue; } const q=(a,b,y0,y1,zz,cc,k0,k1)=>Z.quad([a,y0,zz],[b,y0,zz],[b+t,y1,zz],[a+t,y1,zz],[0,0,1],BLANK,cc,k0,k1);
    q(x,x+w*.5,0,h,z,c,.62,.95); q(x+w*.5,x+w-.0015,0,h,z,c,.72,.8); q(x+.002,x+w-.004,h*.78,h*.8,z+.001,g,.9,.9); q(x+.002,x+w-.004,h*.13,h*.15,z+.001,g,.8,.8); if(w>.025) q(x+w*.3,x+w*.62,h*.34,h*.68,z+.001,g,.75,.85);
    Z.quad([x,h,z],[x+w-.002,h,z],[x+w-.002,h,z-.16],[x,h,z-.16],[0,1,0],BLANK,[.93,.9,.82],1,.7); x+=w; } };
const folded=(Z,R,pal)=>{ for(let s=0;s<4;s++){ const cx=-.45+s*.3, n=3+(R()*4|0), c0=pal[R()*pal.length|0]; for(let i=0;i<n;i++){ const c=rgb(i%3===2?pal[R()*pal.length|0]:c0), y=i*.042, w=.125-R()*.006, zf=-.03-R()*.012, h=.04;
      const st=5; for(let k=0;k<st;k++){ const a0=k/st*Math.PI, a1=(k+1)/st*Math.PI, P=(sx,a)=>[cx+sx*w,y+h/2-Math.cos(a)*h/2,zf-.02+Math.sin(a)*.02]; Z.quad(P(-1,a0),P(1,a0),P(1,a1),P(-1,a1),[0,-Math.cos(a0+.3),Math.sin(a0+.3)],BLANK,c,.35+.62*Math.sin(a0*.5+.25),.35+.62*Math.sin(a1*.5+.25)); }
      if(i===n-1){ Z.quad([cx-w,y+h,zf-.02],[cx+w,y+h,zf-.02],[cx+w,y+h,zf-.34],[cx-w,y+h,zf-.34],[0,1,0],BLANK,c,1,.8); Z.quad([cx-.045,y+h+.002,zf-.03],[cx+.045,y+h+.002,zf-.03],[cx+.03,y+h+.002,zf-.1],[cx-.03,y+h+.002,zf-.1],[0,1,0],BLANK,c,.55,.7); }
      for(const e of [-1,1]) Z.quad([cx+e*w,y,e>0?zf-.02:zf-.34],[cx+e*w,y,e>0?zf-.34:zf-.02],[cx+e*w,y+h,e>0?zf-.34:zf-.02],[cx+e*w,y+h,e>0?zf-.02:zf-.34],[e,0,0],BLANK,c,.45,.6); } } };
const wares=(Z,R)=>{ for(let s=0;s<3;s++){ const x0=-.6+s*.4, kind=s%3, c=(R(),[0x4a7a8a,0xb85a3a,0xe8e0cc][kind]);   /* what you take is what stood there (shopcore.js) */ for(let i=0;i<4;i++) for(let q=0;q<2;q++){ const x=x0+.05+i*.1, z=-.03-q*.13;
      if(kind===0){ turned(Z,x,0,z,R_(.04,[[.034,0,c],[.04,.01,c],[.04,.1,c]]),null,1,6); Z.quad([x+.036,.03,z-.04],[x+.056,.03,z-.04],[x+.056,.08,z-.04],[x+.036,.08,z-.04],[0,0,1],BLANK,rgb(c),.6,.8); }
      else if(kind===1){ if(i%2||q) continue; turned(Z,x+.05,0,z,R_(.075,[[.03,0,c],[.075,.08,c],[.05,.19,c],[.028,.24,c],[.036,.27,c]]),null,1,8); }
      else turned(Z,x,0,z,R_(.036,[[.036,0,0xf0e6d4],[.036,.12,c],[.036,.125,0xd8d0c0],[.034,.13,0xd8d0c0]]),null,1,6); } } };
const BAYS=[], ID={};
const back=(Z,L,y1)=>Z.quad([-L/2,0,-D0+.01],[L/2,0,-D0+.01],[L/2,y1,-D0+.01],[-L/2,y1,-D0+.01],[0,0,1],BLANK,[.42,.42,.43],.6,.35);
const lip=(Z,L)=>Z.quad([-L/2,YB,0],[L/2,YB,0],[L/2,0,0],[-L/2,0,0],[0,0,1],TAGS,WHITE,.95,1);
const bay=(name,make,o)=>{ ID[name]=BAYS.length; BAYS.push(Object.assign({name,make,L:W0,top:.28},o)); };
/* a bay of labelled goods: the listed products share it evenly, each filling its stretch with facings, now and then one sold */
const row=(name,list)=>bay(name,(Z,R)=>{ const S=W0/list.length; list.forEach((k,i)=>{ const p=PR[k], n=Math.max(1,Math.floor((S+.004)/(p.w+.004))), g=S/n, st=Math.min(p.st,Math.floor(.335/p.h)||1);
    for(let j=0;j<n;j++){ const x=-W0/2+i*S+(j+.5)*g, gone=n>2&&R()<.05, m=gone?0:st>1&&R()<.14?st-1:st; if(!m) continue; const z=-.014-(R()<.12?.05:R()*.012); for(let q=0;q<m;q++) p.f(Z,x,q*p.h,z,R); } }); back(Z,W0,.34); lip(Z,W0); },
  {top:Math.max(...list.map(k=>PR[k].h*(Math.min(PR[k].st,Math.floor(.335/PR[k].h)||1))))*.92,items:list});
row('cerealA',['hoops','flakes','oats']); row('cerealB',['bran','berry']); row('breakfast',['granola','oats','bread']);
row('soupA',['soup','tomato','beans','corn']); row('soupB',['peas','corn','peaches','soup']); row('sauce',['sauce','salsa','sauce']); row('spreads',['jam','peanut','jam','peanut']); row('pasta',['pasta','mac','rice']);
row('chipsA',['chips','ripple']); row('chipsB',['nacho','pretzel','popcorn']); row('cookies',['crackers','cookies','granola']);
row('soda',['cola','lime','orange']); row('juice',['juice','cola','juice']); row('water',['water','water','lime']);
row('baking',['flour','sugar','flour']); row('spices',['spice','spice','oil']); row('oils',['oil','salsa','oil']);
row('laundry',['suds','bleach']); row('clean',['dish','bleach','dish']); row('paper',['towels','tissue']);
row('petA',['kibble','kibble','kibble']); row('petB',['catfood','kibble','catfood']);
row('beauty',['shampoo','lotion','shampoo','lotion']); row('health',['vitamin','bandage','vitamin','paste']); row('care',['paste','bandage','lotion']);
row('milk',['milk','milk','choco']); row('cartons',['juice_c','choco','juice_c']); row('dairy',['yogurt','butter','cheese','yogurt']); row('eggs',['eggs','cheese']); row('frozen',['pizza','peasF']); row('ice',['icecream','icecream','peasF']);
row('paints',['paint','paint','paint']); row('boxesH',['screws','bulbs','screws']); row('tools',['drill','screws','glue']); row('gifts',['gift','game','gift']);
bay('booksA',(Z,R)=>{ spines(Z,R,-.6,.6); back(Z,W0,.34); lip(Z,W0); },{top:.24}); row('booksB',['book1','book2','book3']); row('games',['game','game','game','game']);
bay('booksC',(Z,R)=>{ spines(Z,R,-.6,.12); for(let i=0;i<3;i++) PR['book'+(1+i)].f(Z,.21+i*.16,0,-.03,R); back(Z,W0,.34); lip(Z,W0); },{top:.24});
bay('foldA',(Z,R)=>{ folded(Z,R,[0x2a3a5a,0xe8e2d6,0x8a3a3a,0x6a7a8a,0x2b2b2e]); back(Z,W0,.34); },{top:.2,plain:true}); bay('foldB',(Z,R)=>{ folded(Z,R,[0xc8b090,0x3a5a4a,0xf0ece4,0xb8684a,0x5a4a6a]); back(Z,W0,.34); },{top:.2,plain:true});
bay('wares',(Z,R)=>{ wares(Z,R); back(Z,W0,.34); lip(Z,W0); },{top:.14});
/* crates of fruit and vegetables: .56 m wide, .55 deep, a slatted wooden front, heaped */
const CL=.56, CD=.55;
const crateBay=(name,cols,r,o)=>bay(name,(Z,R)=>{ o=o||{}; const W=rgb(0xb08850), h=.11, z1=-CD;
    for(let i=0;i<2;i++) Z.quad([-CL/2,i*.057,0],[CL/2,i*.057,0],[CL/2,i*.057+.05,0],[-CL/2,i*.057+.05,0],[0,0,1],BLANK,W,.72,.98); Z.quad([-CL/2,0,-.004],[CL/2,0,-.004],[CL/2,h,-.004],[-CL/2,h,-.004],[0,0,1],BLANK,W,.25,.25);
    for(const e of [-1,1]) Z.quad([e*CL/2,0,e>0?0:z1],[e*CL/2,0,e>0?z1:0],[e*CL/2,h,e>0?z1:0],[e*CL/2,h,e>0?0:z1],[e,0,0],BLANK,W,.6,.85); Z.quad([-CL/2,h*.8,0],[CL/2,h*.8,0],[CL/2,h*.8,z1],[-CL/2,h*.8,z1],[0,1,0],BLANK,rgb(cols[0]),.3,.3);
    const sx=o.sx||1, sy=o.sy||1, sz=o.sz||1, dx=r*2*sx*.92, dz=r*2*sz*.9; for(let L=0;L<2;L++){ const mx=CL/2-r*sx*1.08-L*dx*.7, mz=CD/2-r*sz*1.12-L*dz*.6, nx=Math.max(1,Math.round(2*mx/dx)), nz=Math.max(1,Math.round(2*mz/dz));
      for(let j=0;j<=nz;j++) for(let i=0;i<=nx;i++){ const u=(i/nx*2-1)*mx+(R()-.5)*r*.4, w=(j/nz*2-1)*mz+(R()-.5)*r*.4, hu=1-Math.pow(Math.abs(u)/(CL/2),2)*.5-Math.pow(Math.abs(w)/(CD/2),2)*.35; ball(Z,u,h*.86+L*r*sy*1.25+hu*r*sy*.55,-CD/2+w,r*(.92+R()*.14),cols[R()*cols.length|0],sx,sy,sz,R()*6); } } },{L:CL,D:CD,top:o&&o.top||.2,crate:true});
crateBay('apples',[0xb02a26,0xc23a2c,0xa82430],.04); crateBay('greens',[0x8ab83a,0x9ac048,0x7aa838],.04); crateBay('oranges',[0xf0902a,0xe88420],.041); crateBay('lemons',[0xf2d23a,0xf0c830],.034,{sx:1.25}); crateBay('tomatoes',[0xd0382a,0xc83024],.036,{sy:.82});
crateBay('lettuce',[0x6a9a3a,0x7aae48,0x5a8a34],.078,{sy:.72,top:.22}); crateBay('potatoes',[0xb48a58,0xa87e4e,0xc09868],.04,{sx:1.35,sy:.8}); crateBay('peppers',[0xd8402a,0xf0b828,0x4a8a3a],.043,{sy:1.1});
/* drink, car, toy and phone shops (after the rest: a bay's number is its place in the pictures) */
row('wineA',['wineR','wineW','wineR']); row('wineB',['wineW','wineR']); row('spirits',['whisky','vodka','whisky','vodka']); row('beer',['beer','beer']); row('auto1',['motor','washer']); row('auto2',['wiper','motor','bulbs']); row('toys1',['robot','puzzle']); row('toys2',['puzzle','game','robot']); row('tech',['cable','headph','cable']);
const CRATES=['apples','greens','oranges','lemons','tomatoes','lettuce','potatoes','peppers'].map(k=>ID[k]);

/* which bays an aisle holds: lo = the bottom shelf (big things), hi = the others; and the words on the sign over it */
const CAT={ breakfast:{lo:['cerealA','cerealB'],hi:['cerealB','cerealA','breakfast','spreads']}, canned:{lo:['soupB','pasta'],hi:['soupA','soupB','sauce','pasta']}, snacks:{lo:['chipsA','chipsB'],hi:['chipsB','cookies','chipsA','cookies']}, drinks:{lo:['soda','water'],hi:['soda','juice','water']},
  baking:{lo:['baking','paper'],hi:['spices','oils','baking','spreads']}, household:{lo:['paper','laundry'],hi:['laundry','clean','paper']}, pets:{lo:['petA'],hi:['petB','petA']}, health:{lo:['beauty','paper'],hi:['health','care','beauty']},
  cooler:{lo:['milk'],hi:['cartons','dairy','eggs','milk']}, freezer:{lo:['frozen'],hi:['frozen','ice']}, hardware:{lo:['paints','tools'],hi:['boxesH','tools','paints','boxesH']}, books:{lo:['booksA'],hi:['booksA','booksC','booksB']}, media:{lo:['games','booksA'],hi:['games','booksB','booksA']},
  folded:{lo:['foldA'],hi:['foldB','foldA']}, holiday:{lo:['gifts','wares'],hi:['wares','gifts','wares','gifts']}, gifts:{lo:['gifts','wares'],hi:['wares','gifts','booksB','wares']},
  wine:{lo:['wineA'],hi:['wineA','wineB']}, spirits:{lo:['beer'],hi:['spirits','wineB','spirits']}, beer:{lo:['beer'],hi:['beer']}, auto:{lo:['auto1'],hi:['auto2','auto1','auto2']}, toys:{lo:['toys1'],hi:['toys2','toys1']}, tech:{lo:['toys2','tech'],hi:['tech','games']} };
const SIGN={breakfast:['CEREAL','SPREADS'],canned:['SOUP','PASTA'],snacks:['CHIPS','COOKIES'],drinks:['SODA','WATER'],baking:['BAKING','SPICES'],household:['PAPER','LAUNDRY'],pets:['PET','FOOD'],health:['HEALTH','BEAUTY'],hardware:['PAINT','TOOLS'],wine:['WINE',''],spirits:['SPIRITS',''],beer:['BEER',''],auto:['CAR','CARE'],books:['BOOKS','CARDS'],toys:['TOYS','GAMES'],tech:['PHONES','AUDIO'],gifts:['GIFTS',''],clothes:['CLOTHES'],folded:['CLOTHES',''],holiday:['HOLIDAY','SEASONAL'],rx:['PHARMACY'],fresh:['FRUIT & VEG'],cooler:['DAIRY','DELI'],freezer:['FROZEN','FOODS'],cold:['DRINKS','COLD']};
/* the bay for shelf `lev` (0 = lowest) at bay `n` of a run: neighbours in pairs hold the same, as stores do */
function pick(cat,lev,n,seed){ const C=CAT[cat]||CAT.gifts, a=lev?C.hi:C.lo; return ID[a[(hash(n>>1,lev,seed|0)%997+lev)%a.length]]; }
const crate=k=>CRATES[k%CRATES.length];

/* ---------- the two ways a bay is drawn ---------- */
const GEO=[]; function geo(i){ if(GEO[i]) return GEO[i]; const Z=Pen(); BAYS[i].make(Z,rng(7001+i*131)); return GEO[i]=Z.geo(); }
const AC=6, AR=Math.ceil(BAYS.length/AC), FR=.7;      /* the pictures: 6 across; each cell's lower .7 is the front, the rest the view from above */
let SHOT=null;
function shots(){ if(SHOT) return SHOT; const px=small()?1024:2048, rt=new THREE.WebGLRenderTarget(px,px,{minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:true}); rt.texture.anisotropy=small()?2:8;
  const sc=new THREE.Scene(), m=new THREE.MeshBasicMaterial({map:sheet(),vertexColors:true,side:THREE.DoubleSide}), cam=new THREE.OrthographicCamera(0,AC,AR,0,-5,5), shut=[];
  BAYS.forEach((b,i)=>{ const cx=i%AC+.5, cy=i/AC|0, w=1/b.L, h=FR/(YT-YB), d=(1-FR)/(b.D||D0), f=new THREE.Mesh(geo(i),m); f.scale.set(w,h,.5); f.position.set(cx,cy-YB*h,0); sc.add(f);
    const t=new THREE.Mesh(geo(i),m); t.rotation.x=Math.PI/2; t.scale.set(w,.5,d); t.position.set(cx,cy+FR,-1); sc.add(t); shut.push(f,t); });
  /* seen from above, a bay's front (z = 0) is at the foot of its strip */
  const o=renderer.getRenderTarget(), ac=renderer.autoClear, col=new THREE.Color(); renderer.getClearColor(col); const al=renderer.getClearAlpha();
  renderer.setRenderTarget(rt); renderer.setClearColor(0x4a4a48,0); renderer.autoClear=true; renderer.render(sc,cam); renderer.setRenderTarget(o); renderer.setClearColor(col,al); renderer.autoClear=ac; m.dispose(); return SHOT=rt; }
let NEARM=null, FARM=null;
function mats(){ if(NEARM) return [NEARM,FARM];
  /* a little of their own light, in their own colours, so a shelf in the shade is still colourful */
  const lit=m=>{ const cell=m===FARM; m.onBeforeCompile=s=>{ s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','totalEmissiveRadiance*=diffuseColor.rgb;');
      if(cell) s.vertexShader='attribute vec2 aBay;\n'+s.vertexShader.replace('#include <uv_vertex>','vUv=(vec2(mod(aBay.x,'+AC.toFixed(1)+'),floor(aBay.x/'+AC.toFixed(1)+'+.001))+uv)/vec2('+AC.toFixed(1)+','+AR.toFixed(1)+');').replace('#include <begin_vertex>','#include <begin_vertex>\n if(position.y>.9) transformed.y=aBay.y;'); }; m.customProgramCacheKey=()=>'ydGoods'+(cell?'F':'N'); };
  NEARM=new THREE.MeshLambertMaterial({map:sheet(),vertexColors:true,emissive:0x5a5a5a}); FARM=new THREE.MeshLambertMaterial({map:shots().texture,alphaTest:.5,emissive:0x5a5a5a}); lit(NEARM); lit(FARM); return [NEARM,FARM]; }
/* the flat stand-in: front and top, one unit wide, tall and deep */
function flat(){ const e=.01, g=new THREE.BufferGeometry(), P=[], T=[], Q=[]; const q=(a,b,c,d,n,v0,v1)=>{ for(const [p,u,v] of [[a,0,0],[b,1,0],[c,1,1],[a,0,0],[c,1,1],[d,0,1]]){ P.push(...p); Q.push(...n); T.push(e+u*(1-2*e),v0+.004+v*(v1-v0-.008)); } };
  q([-.5,YB,-.012],[.5,YB,-.012],[.5,YT,-.012],[-.5,YT,-.012],[0,0,1],0,FR); q([-.5,1,-.012],[.5,1,-.012],[.5,1,-1],[-.5,1,-1],[0,1,0],FR,1);
  g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setAttribute('normal',new THREE.Float32BufferAttribute(Q,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(T,2)); return g; }

/* everything on one room's shelves. list: [{b: bay, x, y, z (room metres, z south), t: turn, sx, sy, sz}] */
let CUR=null;
const reach=()=>{ try{ return QL===0?3.2:QL===1?6:9; }catch(e){ return 6; } };
function mesh(g,list){ drop(); if(!list.length) return []; const M=mats(), n=list.length, far=new THREE.InstancedMesh(flat(),M[1],n), ids=new Float32Array(n*2), m=new THREE.Matrix4(), q=new THREE.Quaternion(), Y=new THREE.Vector3(0,1,0), p=new THREE.Vector3(), s=new THREE.Vector3();
  const NM=new Float32Array(n*16), FM=new Float32Array(n*16), per=new Map();
  list.forEach((o,i)=>{ const b=BAYS[o.b]; q.setFromAxisAngle(Y,o.t); p.set(o.x,o.y,o.z); s.set(o.sx||1,o.sy||1,o.sz||1); m.compose(p,q,s); m.toArray(NM,i*16); s.x*=b.L; s.z*=b.D||D0; m.compose(p,q,s); m.toArray(FM,i*16); if(!per.has(o.b)) per.set(o.b,[]); per.get(o.b).push(i); });
  far.geometry.setAttribute('aBay',new THREE.InstancedBufferAttribute(ids,2)); far.frustumCulled=false; far.renderOrder=1; g.add(far);
  const near=new Map(); for(const [b,l] of per){ const im=new THREE.InstancedMesh(geo(b),M[0],Math.min(l.length,160)); im.frustumCulled=false; im.renderOrder=1; im.count=0; im.visible=false; g.add(im); near.set(b,im); }
  list.forEach((o,i)=>{ ids[i*2]=o.b; ids[i*2+1]=BAYS[o.b].top; }); far.instanceMatrix.array.set(FM);
  CUR={list,far,near,NM,FM,at:null,was:new Set(),up:false,lo:1e9,hi:-1}; far.onAfterRender=()=>{ if(CUR&&CUR.far===far){ CUR.up=true; CUR.lo=1e9; CUR.hi=-1; } };   /* up: all of it is on the graphics chip */ return M; }
/* near bays as shapes, the rest as pictures (their tops lie at the goods' own height: aBay.y) */
function sort(x,z){ const C=CUR, r=reach(), r2=r*r; C.at=[x,z,r]; const fa=C.far.instanceMatrix.array, was=C.was, now=new Set();
  for(const im of C.near.values()) im.count=0;
  for(let i=0;i<C.list.length;i++){ const o=C.list[i], dx=o.x-x, dz=o.z-z; if(dx*dx+dz*dz>=r2) continue; const im=C.near.get(o.b); if(im.count>=im.instanceMatrix.count) continue; im.instanceMatrix.array.set(C.NM.subarray(i*16,i*16+16),im.count*16); im.count++; now.add(i); }
  /* the pictures stay where they are; only those that change places with a shape are touched (a big store has 30,000) */
  const put=(i,on)=>{ if(on) fa.set(C.FM.subarray(i*16,i*16+16),i*16); else fa.fill(0,i*16,i*16+15); C.lo=Math.min(C.lo,i); C.hi=Math.max(C.hi,i); }; for(const i of was) if(!now.has(i)) put(i,true); for(const i of now) if(!was.has(i)) put(i,false);
  C.was=now; const A=C.far.instanceMatrix; if(C.hi>=0){ if(C.up){ A.updateRange.offset=C.lo*16; A.updateRange.count=(C.hi-C.lo+1)*16; } A.needsUpdate=true; } for(const im of C.near.values()){ im.visible=im.count>0; im.instanceMatrix.needsUpdate=true; } }
function tick(x,z){ if(!CUR) return false; const a=CUR.at; if(a&&a[2]===reach()&&Math.hypot(a[0]-x,a[1]-z)<.8) return false; sort(x,z); return true; }
function drop(){ if(!CUR) return; CUR.far.dispose(); for(const im of CUR.near.values()) im.dispose(); CUR=null; }

/* ---------- the signs hanging over the aisles: a number and two words, both sides. list: [{x, y, z, t, no, cat}] ---------- */
function signs(g,list,hex){ if(!list.length) return null; const n=Math.min(96,list.length), RW=n>64?24:n>32?16:8, c=document.createElement('canvas'); c.width=1024; c.height=RW*128; const x=c.getContext('2d'), P=[], T=[], Q=[];
  list.slice(0,n).forEach((o,i)=>{ const X=(i%4)*256, Y=(i>>2)*128; x.fillStyle=hex; x.fillRect(X,Y,256,128); if(o.no==null){ x.fillStyle='#fff'; x.textAlign='center'; x.textBaseline='middle'; x.font='bold 46px Arial, sans-serif'; x.fillText((SIGN[o.cat]||[''])[0],X+128,Y+66,236); } else { x.fillStyle='rgba(255,255,255,.95)'; x.fillRect(X+8,Y+8,76,112); x.fillStyle=hex; x.textAlign='center'; x.textBaseline='middle'; x.font='900 78px Arial, sans-serif'; x.fillText(o.no,X+46,Y+68,70);
    x.fillStyle='#fff'; x.textAlign='left'; x.font='bold 38px Arial, sans-serif'; (SIGN[o.cat]||['GROCERY','']).forEach((w,k,A)=>x.fillText(w,X+94,A[1]?Y+42+k*46:Y+66,154)); }
    const ca=Math.cos(o.t), sa=Math.sin(o.t), w=.62, h=.31, u0=(i%4)/4, v1=1-(i>>2)/RW, e=.002; for(const f of [1,-1]){ const p=(a,b)=>[o.x+a*w*f*ca+sa*.012*f,o.y+b*h,o.z-a*w*f*sa+ca*.012*f];
      for(const [a,b] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){ P.push(...p(a,b)); Q.push(sa*f,0,ca*f); T.push(u0+(a+1)/8*(1-e)+e/8,v1-1/RW+(b+1)/(2*RW)); } } });
  const G=new THREE.BufferGeometry(), t=new THREE.CanvasTexture(c); t.anisotropy=8; G.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); G.setAttribute('normal',new THREE.Float32BufferAttribute(Q,3)); G.setAttribute('uv',new THREE.Float32BufferAttribute(T,2));
  const m=new THREE.MeshLambertMaterial({map:t,emissiveMap:t,emissive:0x6a6a6a}), me=new THREE.Mesh(G,m); me.frustumCulled=false; me.renderOrder=1; g.add(me); m.addEventListener('dispose',()=>t.dispose()); return m; }

/* made ready before the first shop, in small steps (finish.js runs them one at a time): the labels, the shapes a few at a time, then the pictures */
const prep=[sheet]; for(let i=0;i<BAYS.length;i+=8) prep.push(()=>{ for(let j=i;j<Math.min(i+8,BAYS.length);j++) geo(j); }); prep.push(mats);
/* one package by itself, to hold (js/enh/shopshelf.js): what stands on the shelf is only its front half, so here it gets its back too. The middle of its foot is at 0 */
const ONE={}; function one(k){ if(ONE[k]) return ONE[k]; const Z=Pen(), B=BAGS[k]; if(B){ /* a pillow, upright, without the sides that hide the gap behind it on the shelf */ bag(Z,0,0,0,B[0],B[1],B[2],k,0); Z.p.length-=36; Z.n.length-=36; Z.c.length-=36; Z.t.length-=24; } else (PR[k].half||PR[k].f)(Z,0,0,0,()=>.5); const n=Z.p.length; let x0=9,x1=-9,y1=0,z0=9; for(let i=0;i<n;i+=3){ x0=Math.min(x0,Z.p[i]); x1=Math.max(x1,Z.p[i]); y1=Math.max(y1,Z.p[i+1]); z0=Math.min(z0,Z.p[i+2]); }
  const cx=(x0+x1)/2, half=!B&&(ROUND[k]===.52||ROUND[k]===.56), cz=B?-B[2]/2:half?Z.mid:z0/2; for(let i=0;i<n;i+=3){ Z.p[i]-=cx; Z.p[i+2]-=cz; } for(let i=0;i<n;i+=3){ Z.p.push(-Z.p[i],Z.p[i+1],-Z.p[i+2]); Z.n.push(-Z.n[i],Z.n[i+1],-Z.n[i+2]); Z.c.push(Z.c[i],Z.c[i+1],Z.c[i+2]); } Z.t.push(...Z.t.slice(0));
  if(PR[k].add){ const m=Z.p.length; PR[k].add(Z,-cx,0,0); for(let i=m;i<Z.p.length;i+=3){ x0=Math.min(x0,Z.p[i]+cx); x1=Math.max(x1,Z.p[i]+cx); y1=Math.max(y1,Z.p[i+1]); } }
  return ONE[k]={g:Z.geo(),w:x1-x0,h:y1,d:B?B[2]:half?-2*Z.mid:-z0}; }
let HELD=null; const heldMat=()=>{ if(!HELD){ HELD=new THREE.MeshLambertMaterial({map:sheet(),vertexColors:true,color:0xb6b6b6,emissive:0x545454,side:THREE.DoubleSide}); HELD.onBeforeCompile=s=>{ s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>','totalEmissiveRadiance*=diffuseColor.rgb;'); }; HELD.customProgramCacheKey=()=>'ydGoodsH'; } return HELD; };
window.GOODS={one,heldMat,has:k=>!!PR[k],prep,CAT,SIGN,pick,crate,mesh,signs,tick,drop,BAYS,ID,D0,W0,CL,CD,geo,cur:()=>CUR,stats:()=>CUR&&{bays:CUR.list.length,far:CUR.list.length-CUR.was.size,near:[...CUR.near.values()].reduce((a,m)=>a+m.count,0),kinds:[...CUR.near.values()].filter(m=>m.count).length,tris:[...CUR.near].reduce((a,[b,m])=>a+m.count*geo(b).attributes.position.count/3,0)|0}};
})();
