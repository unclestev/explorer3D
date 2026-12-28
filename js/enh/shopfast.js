/* Fast food places you can order in (owner 2026-12-23, docs/open-businesses-plan.md phase 2: "update all restaurants … to be operational"):
   the counter with its tills, the lit menu boards over it, the kitchen line behind it that you can see (fryers, grill, wok, pizza oven,
   the table where it is put together, the drink machine), booths and tables, and the food itself. js/enh/shopfit.js calls plan() for a
   profile whose layout is 'fast' (SHOPCORE.PROFILES: burger, chicken, pizza, mexican, sub, asian) and lends its tools (SHOPFIT.kit).
   The cook works at G.hot; whoever makes your order takes it from the warmer. A known chain brings its colors, never its logo, lettering or
   the look of its real rooms or packaging.
   window.SHOPFAST = {plan, shape, pizza, slice, boxes, tray, PIECE} */
(()=>{
'use strict';
const TAU=Math.PI*2, C=window.SHOPCORE, K=SHOPFIT.kit, {hash,tex,ST,DK,BLK,WH,CHR,KRAFT}=K, A=SHOPFIT.PIECE, F_at=K.F_at;
const css=c=>'#'+c.toString(16).padStart(6,'0'), FOIL=0xf3efe6;
const dim=(c,k)=>new THREE.Color(c).multiplyScalar(k).getHex();

/* ---------- the menu boards: lit panels, the heading on the place's color, a little picture before each line ---------- */
function boardT(prof,i,col){ return tex('fast|'+prof.id+'|'+i+'|'+col,768,440,(x,w,h)=>{ const [head,on]=prof.boards[i], L=prof.menu.filter(on), c=new THREE.Color(col), dark=c.r*.3+c.g*.59+c.b*.11<.55;
  x.fillStyle='#faf6ee'; x.fillRect(0,0,w,h); x.fillStyle=css(col); x.fillRect(0,0,w,74); x.fillStyle=dark?'#ffffff':'#1d1a18'; x.textAlign='center'; x.textBaseline='middle'; x.font='800 40px system-ui, sans-serif'; x.fillText(head,w/2,40,w-40);
  const two=L.length>6, n=two?Math.ceil(L.length/2):L.length, st=Math.min(66,(h-96)/n), cw=two?w/2:w; x.textAlign='left';
  L.forEach((m,k)=>{ const X=(two?Math.floor(k/n)*cw:w*.12)+26, Y=88+st*(k%n+.5); x.fillStyle='#ffffff'; x.beginPath(); x.arc(X+24,Y,Math.min(28,st*.46),0,TAU); x.fill(); x.font=Math.min(40,st*.66|0)+'px system-ui, sans-serif'; x.textAlign='center'; x.fillStyle='#2a2422'; x.fillText(m.i,X+24,Y+2); x.textAlign='left'; x.font='600 '+Math.min(38,st*.6|0)+'px system-ui, sans-serif'; x.fillText(m.n,X+62,Y+1,cw-(two?96:150)); }); }); }
const posterT=(prof,k,col)=>tex('fposter|'+prof.id+'|'+k+'|'+col,256,320,(x,w,h)=>{ const L=prof.menu.filter(m=>!m.set), m=L[(k*3+1)%L.length], g=x.createRadialGradient(w/2,h*.45,10,w/2,h*.45,h*.7); g.addColorStop(0,'#fff6e0'); g.addColorStop(1,css(col)); x.fillStyle=g; x.fillRect(0,0,w,h); x.textAlign='center'; x.textBaseline='middle'; x.fillStyle='#2a2422'; x.font='150px system-ui, sans-serif'; x.fillText(m.i,w/2,h*.44); x.fillStyle='rgba(255,252,244,.95)'; x.fillRect(0,h-62,w,62); x.fillStyle='#2a2422'; x.font='700 28px system-ui, sans-serif'; x.fillText(m.n,w/2,h-30,w-24); });

/* ---------- the pieces ---------- each stands on the floor with its back to z = -.31 and its front, +z, to whoever works there */
const legs=(p,w,c)=>{ for(const s of [-1,1]) for(const z of [-.24,.22]) p.cyl('steel',CHR,s*(w/2-.05),.06,z,.02,.12,{s:10}); p.box('steel',c||ST,0,.5,-.01,w-.01,.76,.58,.006); };
const PIECE={
  /* a deep fryer: a vat with two baskets, handles out */
  /* a popcorn machine: a lit glass case full of popcorn with the kettle hanging in it, on a cabinet */
  popper(p,w){ const W=w-.06; p.box('steel',ST,0,.47,0,w-.01,.86,.6,.006).box('steel',CHR,0,.92,0,w,.04,.63,.006).box('gloss',0xa8242a,0,1.0,0,W,.12,.5,.01).box('gloss',0xa8242a,0,1.72,0,W,.14,.5,.012).box('gloss',0xffe9b0,0,1.645,0,W-.08,.01,.42); for(const x of [-1,1]) for(const z of [-1,1]) p.box('steel',CHR,x*(W/2-.015),1.36,z*.235,.025,.6,.025,.003);
    p.box('clear',0xe9f5fb,0,1.36,.245,W-.05,.58,.006).box('gloss',0xf2dc98,0,1.1,0,W-.07,.1,.42,.02); for(let i=0;i<90;i++) p.sph('gloss',i%4?0xf6e6b0:0xfffaf0,(hash(i,1)-.5)*(W-.1),1.15+hash(i,2)*.07,(hash(i,3)-.5)*.4,.019,[1.2,.9,1],i);
    p.cyl('steel',CHR,.0,1.46,0,.11,.13,{r2:.13,s:20}).cyl('steel',DK,0,1.6,0,.012,.12,{s:8}).box('steel',CHR,W*.3,1.24,.15,.16,.05,.1,.01); },
  fryer(p,w){ legs(p,w); p.box('steel',0x8f959a,0,.9,.02,w-.01,.04,.62,.006).box('steel',ST,0,1.08,-.29,w-.01,.36,.04,.006).box('gloss',0xb9801f,0,.923,.03,w-.12,.006,.4); const n=w>.6?2:1;
    for(let i=0;i<n;i++) for(const s of [-1,1]){ const x=(n>1?(i-.5)*w*.46:0)+s*w/n*.2, y=s>0?.97:.94; p.box('steel',0x9ba1a6,x,y,-.02,w/n*.34,.1,.28,.004).cyl('gloss',BLK,x,y+.09,.28,.011,.2,{s:8,rx:1.15}); for(let j=0;j<16;j++) p.box('gloss',j%3?0xe9b64c:0xd99a34,x+(hash(j,i)-.5)*w/n*.3,y+.05+hash(j,3)*.02,-.02+(hash(i+3,j)-.5)*.24,.009,.009,.06,0,hash(j,5)-.5,j,hash(j,7)-.5); }
    p.box('gloss',BLK,0,.74,.285,w-.1,.09,.012,.004); for(let i=0;i<3;i++) p.box('glow',[0x7be08a,0xffb04a,0xff6a4a][i],-w/2+.12+i*.06,.74,.293,.025,.02,.004); },
  /* a flat grill with burgers on it, a splash back, knobs along the front */
  grill(p,w,meat){ legs(p,w); p.box('steel',0x3b3d40,0,.905,.0,w-.01,.05,.6,.006).box('steel',CHR,0,1.05,-.29,w-.01,.28,.03,.004); for(const s of [-1,1]) p.box('steel',CHR,s*(w/2-.012),.98,-.05,.014,.12,.46,.003); const n=Math.max(2,Math.floor(w/.17));
    for(let i=0;i<n;i++) for(let k=0;k<3;k++){ const x=(i-(n-1)/2)*.155, z=-.17+k*.15; p.cyl('gloss',meat||(hash(i,k)>.5?0x6b3a22:0x8a4a30),x,.94,z,.052,.016,{s:14}); if(!meat&&(i+k)%3===0) p.box('gloss',0xf2b632,x,.951,z,.085,.004,.085,.001,0,i); }
    for(let i=0;i<4;i++) p.cyl('gloss',BLK,(i-1.5)*w*.2,.78,.29,.022,.03,{rx:Math.PI/2,s:14}); },
  /* two woks over a flame */
  wok(p,w){ legs(p,w,0x8d9398); p.box('steel',0x5a5e62,0,.88,0,w-.01,.05,.6,.006).box('steel',CHR,0,1.1,-.29,w-.01,.4,.03,.004); for(const s of w>.7?[-1,1]:[0]){ const x=s*w*.24; p.cyl('glow',0xff8a2a,x,.915,.02,.1,.014,{s:18}).lathe('steel',0x3a3c3f,x,.92,.02,[[.04,0],[.12,.03],[.185,.1],[.19,.105],[.175,.1],[.11,.045],[0,.03]],24).cyl('wood',0x8a5a38,x,1.06,.29,.013,.22,{rx:1.2,s:8}); for(let j=0;j<18;j++) p.box('gloss',[0xd9681e,0x5a8a3a,0xe8c98a,0x8a3a22][j%4],x+(hash(j,1)-.5)*.2,.975+hash(j,2)*.015,.02+(hash(j,3)-.5)*.2,.03,.014,.022,.003,hash(j,4),j); p.cyl('steel',CHR,x,1.25,-.27,.01,.14,{s:8}); } },
  /* a two-deck pizza oven, glowing inside, a pizza on the ledge */
  oven(p,w){ p.box('steel',ST,0,.98,-.02,w,1.2,.6,.012); for(const s of [-1,1]) for(const z of [-.24,.2]) p.cyl('steel',DK,s*(w/2-.07),.19,z,.025,.38,{s:10}); for(const y of [.75,1.24]){ p.box('gloss',BLK,0,y,.283,w-.16,.24,.012,.004).box('glow',0xff9a3c,0,y-.02,.291,w-.24,.12,.004).box('steel',CHR,0,y+.15,.315,w-.2,.018,.02,.004); for(let i=0;i<3;i++) p.cyl('gloss',BLK,w/2-.05,y-.06+i*.06,.29,.015,.02,{rx:Math.PI/2,s:12}); }
    p.box('steel',CHR,0,.6,.35,w-.1,.012,.16,.003).box('steel',0x8d9296,0,1.62,-.02,w-.06,.08,.5,.01); },
  /* the table where it is put together: pans of toppings in a rail, a board, sauces, wrap */
  make(p,w,kind){ legs(p,w); p.box('steel',ST,0,.9,0,w-.01,.04,.62,.008).box('wood',0xe3c9a0,0,.93,.18,w-.06,.022,.22,.004); PIECE.pans(F_at(p,0,.93,-.14),w-.08,kind);
    p.cyl('gloss',0xc8322a,w/2-.09,1.03,.0,.026,.13,{s:14}).cyl('gloss',0xc8322a,w/2-.09,1.11,.0,.01,.04,{r2:.004,s:10}).cyl('gloss',0xe9b82f,w/2-.16,1.03,.0,.026,.13,{s:14}).cyl('gloss',0xe9b82f,w/2-.16,1.11,.0,.01,.04,{r2:.004,s:10}); },
  /* a rail of steel pans, n of them, with what goes on this kind of food */
  pans(p,w,kind){ const T={burger:[0x5f9a3c,0xd2402e,0xf2ead8,0x6f9a44,0xf2b632],chicken:[0x5f9a3c,0xf2ead8,0x6f9a44,0xd2402e],pizza:[0xf2e2b0,0xb8321f,0x4a8a3a,0xd9b98a,0x3a2a2a,0xc4574a],mexican:[0x7a4426,0xd9a45c,0x5f9a3c,0xd2402e,0xf2c75c,0xf6f2ea,0x3a241c,0x7a9a44],sub:[0xe8c8a4,0xc4574a,0x5f9a3c,0xd2402e,0xf2e2a0,0x6f9a44,0xb892b0,0xf2b632],asian:[0xd9681e,0x5a7a34,0xd9a850,0xf3ead6,0xc4432a,0x8a4a2a],school:[0xf0b83a,0xd0913f,0x5f9a3c,0xe8c8a4,0xf2b632,0xd2402e]}[kind]||[0x5f9a3c,0xd2402e];
    const n=Math.max(2,Math.round(w/.19)), d=w/n; p.box('steel',CHR,0,.02,0,w,.045,.3,.004); for(let i=0;i<n;i++){ const x=-w/2+d*(i+.5), c=T[i%T.length]; p.box('gloss',0x44484c,x,.043,0,d-.02,.003,.26).box('gloss',c,x,.046,0,d-.035,.012,.24,.004); for(let j=0;j<14;j++) p.box('gloss',j%3?c:dim(c,.8),x+(hash(j,i)-.5)*(d-.06),.056+hash(j,9)*.012,(hash(i,j)-.5)*.2,.034,.012,.024,.003,hash(j,4)-.5,j); if(i%2) p.cyl('steel',CHR,x+d*.2,.1,.09,.005,.17,{s:6,rx:.6}); } },
  /* rental shoes in their pigeonholes, a pair in each */
  shoes(p,w,col){ const n=Math.max(3,Math.floor((w-.04)/.21)), s=(w-.04)/n, WR=window.SHOPWARES; p.box('wood',0x8a5f3e,0,1.0,-.27,w,2,.03,.004).box('gloss',dim(col,.8),0,.17,0,w,.34,.5,.006); for(let i=0;i<=n;i++) p.box('wood',0xa9754a,-w/2+.02+i*s,1.17,-.1,.018,1.66,.36,.002); for(let k=0;k<=7;k++) p.box('wood',0xa9754a,0,.36+k*.235,-.1,w,.016,.36,.002);
    if(WR) for(let k=0;k<7;k++) for(let i=0;i<n;i++) if(hash(i,k+2)>.16) WR.draw(F_at(p,-w/2+.02+(i+.5)*s,.37+k*.235,-.08),{m:{id:'bshoes',wrap:'shoes',food:(i+k)%2?0xc8322a:0xe8e2d6,col:0x1f3f8a,hold:'bag'},hold:'bag',left:1},{}); },
  /* the warmer: two lit shelves of wrapped food and fries */
  warmer(p,w,kind,col){ legs(p,w); p.box('steel',ST,0,.9,0,w-.01,.04,.62,.008); for(const y of [1.12,1.42]) p.box('steel',CHR,0,y,-.06,w-.02,.014,.44,.003).box('glow',0xffb765,0,y+.232,-.02,w-.1,.01,.05); for(const s of [-1,1]) p.box('steel',ST,s*(w/2-.012),1.3,-.06,.02,.78,.46,.004); p.box('steel',ST,0,1.69,-.06,w,.04,.48,.006);
    const n=Math.max(2,Math.floor((w-.06)/.13)), U={}; for(let k=0;k<3;k++){ const y=[.92,1.128,1.428][k]; for(let i=0;i<n;i++) for(let r=0;r<2;r++){ const q=F_at(p,(i-(n-1)/2)*.125,y,.06-r*.14); if(k===0||kind==='chicken'&&k===1) fries(q,1,col,0xf0c45a); else if((i+k)%4===3) boxOf(q,col); else wrapped(q,(i+r)%2?FOIL:0xf2dca8,col); } } },
  /* the drink machine: a lit front, nozzles, cups in two stacks */
  drinks(p,w,col){ legs(p,w,0x3a3d40); p.box('steel',ST,0,.9,0,w-.01,.04,.62,.008).box('gloss',DK,0,1.22,-.12,w-.04,.6,.36,.02).box('glow',0xf4f8ff,0,1.42,.063,w-.12,.15,.006).box('gloss',col,0,1.31,.066,w-.12,.035,.01,.003).box('steel',0x8d9296,0,.935,.08,w-.1,.03,.24,.006); const n=Math.max(3,Math.floor(w/.13)), c=[0x5a2c16,0xa8d060,0xf3e08a,0xc87a34,0xe05a7a,0xf0a030];
    for(let i=0;i<n;i++){ const x=(i-(n-1)/2)*((w-.16)/n); p.box('gloss',BLK,x,1.2,.11,.045,.11,.1,.012).cyl('steel',CHR,x,1.13,.12,.009,.04,{s:8}).box('gloss',c[i%6],x,1.42,.069,(w-.16)/n-.02,.09,.004,.003); } for(let i=0;i<2;i++) for(let k=0;k<9;k++) p.cyl('gloss',col,w/2-.08-i*.1,1.56+k*.012,-.12,.042,.011,{r2:.03,s:14}); },
  shaker(p,w,col){ legs(p,w); p.box('steel',ST,0,.9,0,w-.01,.04,.62,.008); A.soft(F_at(p,0,.92,-.03),col); },
  toaster(p,w){ legs(p,w); p.box('steel',ST,0,.9,0,w-.01,.04,.62,.008).box('steel',CHR,0,1.13,-.04,w-.1,.36,.42,.015).box('gloss',BLK,0,1.17,.175,w-.18,.17,.01,.004).box('glow',0xff7a30,0,1.2,.181,w-.26,.012,.004).box('glow',0xff7a30,0,1.13,.181,w-.26,.012,.004).box('steel',CHR,0,1.05,.2,w-.2,.016,.02,.004); },
  /* the hood over the hot things, with its lights */
  hood(p,w,y){ p.box('steel',ST,0,y,-.02,w,.2,.74,.01).box('steel',0x7d8286,0,y-.105,-.02,w-.08,.01,.64).box('steel',ST,0,y+.32,-.16,w*.5,.46,.3,.01); for(const s of [-1,1]) p.box('glow',0xfff3d6,s*w*.24,y-.113,.1,.22,.008,.1); },
  /* pizzas by the slice, warm behind glass on the counter; or a line of pans behind a sneeze guard. Both w long, on the counter's top */
  slices(p,w,col){ p.box('gloss',col,0,.03,0,w,.06,.52,.008).box('steel',CHR,0,.5,-.02,w,.05,.48,.008).box('glow',0xffc987,0,.47,0,w-.1,.008,.06).box('glass',0xe6f2f4,0,.27,.245,w,.42,.008); for(const s of [-1,1]) p.box('glass',0xe6f2f4,s*(w/2-.005),.27,0,.008,.42,.48).box('steel',CHR,s*(w/2-.01),.27,.24,.016,.42,.016); const n=Math.max(1,Math.floor(w/.42)); for(const [y,o] of [[.07,0],[.28,1]]){ if(o) p.box('steel',CHR,0,y-.006,0,w-.02,.008,.44); for(let i=0;i<n;i++) pizza(F_at(p,(i-(n-1)/2)*(w/n),y,0),.18,[0xb8321f,0xf2c75c,0x4a8a3a][(i+o)%3],1-((i*3+o*2)%5)/8); } },
  line(p,w,kind){ PIECE.pans(F_at(p,0,.0,-.14),w-.04,kind); p.box('wood',0xe3c9a0,0,.012,-.0,w-.04,.02,.02).box('glass',0xe6f4f7,0,.24,.17,w-.03,.36,.008,0,-.42).box('glass',0xe6f4f7,0,.41,-.02,w-.03,.008,.26); for(const s of [-1,1]) p.box('steel',CHR,s*(w/2-.012),.2,-.1,.018,.42,.018).box('steel',CHR,s*(w/2-.012),.24,.17,.018,.36,.018,0,-.42).box('steel',CHR,s*(w/2-.012),.41,-.02,.018,.016,.28); p.box('glow',0xfff0cf,0,.4,-.05,w-.12,.008,.03); },
  /* trays, cups and lids for people who stay: the soda fountain in the dining room */
  fountain(p,col,top){ p.box('gloss',col,0,.44,0,1.25,.84,.58,.012).box('gloss',top,0,.88,0,1.3,.04,.62,.01); PIECE.nozzles(F_at(p,-.2,.9,-.04),.72,col); for(let i=0;i<3;i++) for(let k=0;k<8;k++) p.cyl('gloss',i?WH:0x2a2a2c,.3+i*.12,.91+k*.013,-.12,.045,.011,{s:14}); A.napkins(F_at(p,.42,.9,.12)); },
  nozzles(p,w,col){ p.box('gloss',DK,0,.33,-.06,w,.62,.4,.02).box('glow',0xf4f8ff,0,.53,.143,w-.08,.15,.006).box('gloss',col,0,.42,.146,w-.08,.03,.01,.003).box('steel',0x8d9296,0,.03,.12,w-.04,.04,.28,.006); for(let i=0;i<5;i++){ const x=(i-2)*(w-.12)/5; p.box('gloss',BLK,x,.33,.18,.045,.1,.09,.012).box('gloss',[0x5a2c16,0xa8d060,0xf3e08a,0xc87a34,0xe05a7a][i],x,.53,.148,(w-.12)/5-.02,.09,.004,.003); } },
  /* a molded chair and a bench of a booth: front = the way you face */
  chair(p,col,leg){ p.box('gloss',col,0,.45,.0,.42,.03,.4,.014).box('gloss',col,0,.72,-.2,.41,.34,.028,.013,-.12).box('gloss',col,0,.53,-.185,.3,.16,.02,.008,-.1); for(const x of [-1,1]) for(const z of [-1,1]) p.cyl('steel',leg,x*.17,.22,z*.155,.012,.45,{s:8,rz:x*.06,rx:-z*.06}); },
  bench(p,w,col,wood){ p.box('wood',wood,0,.19,-.04,w,.38,.44,.008).box('gloss',col,0,.43,.0,w,.11,.5,.03).box('wood',wood,0,.68,-.285,w,1.0,.05,.01).box('gloss',col,0,.8,-.225,w-.03,.56,.09,.035,-.06); for(let i=1;i<3;i++) p.box('gloss',dim(col,.72),-w/2+i*w/3,.8,-.177,.006,.5,.01,.002,-.06); }
};
/* ---------- the food ---------- */
function wrapped(p,c,col){ p.box('paint',c,0,.03,0,.098,.056,.098,.02).box('paint',c,0,.061,0,.05,.012,.05,.004,0,.6).box('paint',col,0,.031,.0,.1,.012,.1,.004); }
function boxOf(p,col){ p.box('paint',col,0,.035,0,.11,.07,.11,.005).box('paint',0xffffff,0,.072,0,.104,.004,.104,.001); }
function fries(p,left,col,c){ p.box('paint',col,0,.04,0,.078,.08,.034,.006).box('paint',0xffffff,0,.052,.0176,.05,.03,.001); const n=Math.ceil(20*left); for(let i=0;i<n;i++) p.box('gloss',i%3?c:dim(c,.88),(hash(i,1)-.5)*.062,.082+hash(i,2)*.026,(hash(i,3)-.5)*.022,.0085,.075,.0085,.001,(hash(i,4)-.5)*.3,0,(hash(i,5)-.5)*.4); }
function pizza(p,r,c,part){ const n=Math.max(1,Math.round(8*part)); for(let i=0;i<n;i++) slice(p,r,c,i*TAU/8+.4); }
/* one slice lying flat, its point at the origin, a = which way */
const WEDGE=new Map(), wedge=(r,h)=>{ const k=r.toFixed(3)+h; let g=WEDGE.get(k); if(!g) WEDGE.set(k,g=new THREE.CylinderGeometry(r,r,h,5,1,false,-.375,.75)); return g; };
function slice(p,r,c,a){ p.geo('gloss',0xdba75a,wedge(r,.012),0,.007,0,0,a,0).geo('gloss',c===0x4a8a3a?0xe8d08a:0xf2c75c,wedge(r*.88,.004),0,.0145,0,0,a,0); for(let i=-1;i<=1;i++) p.sph('gloss',0xc98a40,Math.sin(a+i*.24)*r*.95,.014,Math.cos(a+i*.24)*r*.95,.0145,[1.5*r/.18,.9,1],a+i*.24);
  if(c!==0xf2c75c) for(const [q,t] of [[.42,.05],[.68,-.2],[.7,.22]]) p.cyl('gloss',c,Math.sin(a+t)*r*q,.018,Math.cos(a+t)*r*q,.017*r/.18,.004,{s:12}); }
/* the thing in your hand: true when it knows this shape. Stands on its base like the rest (SHOPFIT.item) */
function shape(p,it,U){ const m=it.m, c=m.food; let L=Math.max(.0,it.left);
  const pal=it.pal, col=pal?pal[0]:0xc8402e, s=.55+.45*L, k=m.shape; U.r=.042; U.gy=.05; U.top=.1;
  if(k==='burger'||k==='burger2'){ /* half out of its wrapper */ const two=k==='burger2'; p.box('paint',FOIL,0,.034,0,.1,.066,.062,.012).box('paint',col,0,.03,0,.101,.014,.063,.004); for(const z of [-1,1]) p.box('paint',dim(FOIL,.95),0,.068,z*.031,.088,.02,.003,.001,z*.25);
    if(L>.04){ const y=.05+.03*s, R=.044*s+.004; p.geo('gloss',0xd39a50,SHOPFIT.kit.sphG(R,14),0,y,-.013,Math.PI/2,0,0,[1,.36,1]).geo('gloss',0xc98c44,SHOPFIT.kit.sphG(R,14),0,y,.016,Math.PI/2,0,0,[1,.3,1]).cyl('gloss',m.id==='chick'?0xc98436:0x5a2f1c,0,y,.001,R*.99,.009,{rx:Math.PI/2,s:16}).cyl('gloss',0xf2b632,0,y,-.005,R*1.02,.003,{rx:Math.PI/2,s:4}).cyl('gloss',0x6fa844,0,y,.0075,R*1.05,.003,{rx:Math.PI/2,s:9}); if(two) p.cyl('gloss',0x5a2f1c,0,y,.0125,R*.99,.008,{rx:Math.PI/2,s:16}); U.top=y+R; } return true; }
  if(k==='popcorn'){ const B=m.id==='bigpop'?1.28:1, h=.105*B; U.gy=h*.45; U.top=h+.03; U.r=.04*B; const n=16; for(let i=0;i<n;i++){ const a=i/n*TAU; p.box('paint',i%2?0xffffff:col,Math.sin(a)*.0405*B,h/2,Math.cos(a)*.0405*B,.0172*B,h,.002,0,0,a); } p.cyl('paint',0xffffff,0,.003,0,.04*B,.006,{s:16});
    const t=.03+(h-.03)*L; p.cyl('gloss',0xf2dc98,0,t-.006,0,.039*B,.006,{s:16}); for(let i=0;i<34;i++){ const a=i*2.4, r=.036*B*Math.sqrt(hash(i,1)); p.sph('gloss',i%4?c:0xfffaf0,Math.sin(a)*r,t+hash(i,2)*.02*L+(1-r/(.04*B))*.012*L,Math.cos(a)*r,.0072,[1.2,.9,1],i); } return true; }
  if(k==='fries'){ U.gy=.045; U.top=.115; U.r=.036; fries(p,L,col,c); return true; }
  if(k==='nuggets'){ U.gy=.035; U.top=.09; U.r=.046; p.cyl('paint',col,0,.035,0,.036,.07,{r2:.05,s:22,open:true}).cyl('paint',0xffffff,0,.005,0,.036,.01,{s:22}).tor('paint',0xffffff,0,.07,0,.05,.0018,Math.PI/2); const n=Math.ceil(8*L); for(let i=0;i<n;i++) p.sph('gloss',i%2?c:dim(c,.86),(hash(i,1)-.5)*.055,.06+hash(i,2)*.026,(hash(i,3)-.5)*.055,.0185,[1.25,.72,1],i*1.3); return true; }
  if(k==='taco'){ U.gy=.035; U.top=.085; U.r=.03; p.box('paint',FOIL,0,.02,0,.11,.04,.042,.012); if(L>.04) for(const z of [-1,1]) p.geo('gloss',0xe9bc5c,wedgeHalf(),0,.03,z*.012,Math.PI/2+z*.12,0,0,[s,1,s]); if(L>.04) for(let i=0;i<14*s;i++) p.box('gloss',[c,0x6fa844,0xd2402e,0xf2c75c][i%4],(hash(i,1)-.5)*.095*s,.074*s+hash(i,2)*.01,(hash(i,3)-.5)*.016,.015,.009,.012,.002,0,i); return true; }
  if(k==='burrito'||k==='roll'||k==='dog'){ const h=k==='burrito'?.15:.11, R=k==='burrito'?.029:.022; U.r=R+.004; U.gy=h*.38; U.top=h*.45+h*.55*L; p.cyl(k==='burrito'?'steel':'paint',k==='burrito'?0xdfe3e6:FOIL,0,h*.27,0,R*.9,h*.54,{r2:R+.003,s:18}).cyl('paint',col,0,h*.3,0,R*1.03,h*.1,{r2:R*1.06,s:18}); if(L>.04){ const t=h*.55*L; p.cyl('gloss',k==='dog'?0xd9a55a:c,0,h*.45+t/2,0,R,t,{s:18}).sph('gloss',k==='dog'?0xb5522e:c,0,h*.45+t,0,R*.96,[1,k==='roll'?.6:.4,1]); if(k==='dog') p.cyl('gloss',0xb5522e,0,h*.47+t/2,.012,R*.66,t+.012,{s:12}).cyl('gloss',0xe9b82f,0,h*.47+t/2,.027,.003,t,{s:6}); } return true; }
  if(k==='sub'){ U.r=.036; U.gy=.05; U.top=.07+.1*L; p.box('paint',FOIL,0,.045,0,.074,.09,.062,.02).box('paint',col,0,.04,0,.0755,.02,.0635,.006); if(L>.04){ const t=.1*L, y=.07+t/2; p.box('gloss',0xcf9a52,0,y,-.017,.064,t,.03,.013).box('gloss',0xd9a860,0,y,.018,.064,t,.028,.013).box('gloss',c,0,y+.002,.0,.068,t,.012,.003).box('gloss',0x6fa844,0,y+.003,.007,.071,t,.004,.001).box('gloss',0xd2402e,0,y+.002,-.006,.069,t,.004,.001); } return true; }
  if(k==='slice'){ if(m.hold==='box') L=1;                                                     /* out of a box: always a whole slice */ /* on a paper plate folded up, point first */ U.r=.02; U.gy=.035; U.top=.04+.13*L; p.box('paint',FOIL,0,.045,-.01,.1,.09,.004,.001); if(L>.04) slice(tilted(p,.045+.125*L,.0),.15*s,c,0); return true; }
  if(k==='ricebox'){ U.r=.04; U.gy=.045; U.top=.1; p.geo('paint',0xfbf8f2,boxTaper(),0,.045,0).box('paint',col,0,.04,.0445,.05,.03,.001); if(L>.04) for(let i=0;i<20*L+3;i++) p.box('gloss',[c,dim(c,.8),0xf3ead6,0x5a8a3a][i%4],(hash(i,1)-.5)*.066,.084+hash(i,2)*.014*L,(hash(i,3)-.5)*.066,.02,.012,.016,.003,hash(i,4),i); for(const s2 of [-1,1]) p.cyl('wood',0xd9b98a,.018+s2*.006,.12,-.01,.0022,.13,{s:6,rz:-.35,rx:-.2}); return true; }
  if(k==='donut'){ U.r=.03; U.gy=.03; U.top=.095; p.box('paint',FOIL,0,.026,0,.085,.052,.03,.008); if(L>.04){ const a=TAU*Math.max(.3,L), y=.058; p.tor('gloss',0xcf9a5a,0,y,-.004,.027,.0155,0,0,Math.PI/2-a/2+Math.PI,a).tor('gloss',c,0,y,.003,.027,.0135,0,0,Math.PI/2-a/2+Math.PI,a); } return true; }
  return false; }
const wedgeHalf=()=>{ let g=WEDGE.get('taco'); if(!g){ g=new THREE.CylinderGeometry(.052,.052,.005,16,1,false,Math.PI/2,Math.PI); WEDGE.set('taco',g); } return g; };
const boxTaper=()=>{ let g=WEDGE.get('tb'); if(!g){ g=new THREE.CylinderGeometry(.066,.05,.09,4,1).toNonIndexed(); g.rotateY(Math.PI/4); g.computeVertexNormals(); WEDGE.set('tb',g); } return g; };
/* a pen turned so that what lies flat stands up with its far end at the bottom, point up at height y */
const tilted=(p,y,z)=>{ const q=F_at(p,0,y,z); q.B.multiply(new THREE.Matrix4().makeRotationX(Math.PI/2)); return q; };
/* pizzas in their boxes, one on the other. Held flat by an edge (flat) */
function boxes(its){ const g=new THREE.Group(), F=SHOPFIT.Fit(), p=F.at(0,0,0,0), U=g.userData, pal=(its.find(i=>i.pal)||{}).pal, col=pal?pal[0]:0xb8321f, w=.36, h=.045; U.flat=true; U.r=.014; U.gy=.022; U.top=h*its.length; U.half=w/2; U.its=its;
  its.forEach((it,i)=>{ const y=h*i; p.box('paint',0xe9dcc3,0,y+h/2,0,w,h-.002,w,.002).box('paint',col,0,y+h*.5,w/2+.0004,w*.7,h*.45,.001).box('paint',col,0,y+h*.5,-w/2-.0004,w*.7,h*.45,.001).box('paint',0xb7a27e,0,y+h-.001,0,w-.004,.0012,w-.004); }); const y=h*its.length; p.tor('paint',col,0,y+.0004,0,.11,.004,Math.PI/2).tor('paint',col,0,y+.0004,0,.085,.002,Math.PI/2);
  return K.done(F,g); }
/* a tray with a meal on it. its = what is on it; the empty ones stay as they are. pal: its colors when nothing is on it; bare: the meal without a tray;
   on: only these are still there, the others leave their place empty */
function tray(its,pal0,bare,on){ const g=new THREE.Group(), F=SHOPFIT.Fit(), p=F.at(0,0,0,0), pal=(its.find(i=>i.pal)||{}).pal||pal0, U=g.userData, w=.42, d=.31; U.tray=true; U.half=w/2; U.r=.012; U.gy=.012; U.top=.02;
  if(!bare){ p.box('gloss',pal?dim(pal[0],.55):0x4a3a34,0,.006,0,w,.01,d,.004); for(const s of [-1,1]) p.box('gloss',pal?dim(pal[0],.6):0x54433c,s*(w/2-.006),.012,0,.012,.018,d,.005).box('gloss',pal?dim(pal[0],.6):0x54433c,0,.012,s*(d/2-.006),w,.018,.012,.005); p.box('paint',0xfaf6ec,0,.0116,0,w-.06,.001,d-.06); K.done(F,g); }
  const bx=its.filter(i=>i.hold==='box'), cups=its.filter(C.fits), eat=its.filter(i=>!C.fits(i)&&i.hold!=='box'), put=(m,x,z,r)=>{ m.position.set(x,y,z); m.rotation.y=r||0; g.add(m); }; let y=bare?0:.0125;
  const there=it=>!on||on.includes(it), bl=bx.filter(there); if(bl.length){ const b=boxes(bl); b.userData.it=bl[0]; put(b,0,0); y+=b.userData.top; }                          /* pizzas flat, the rest stands on them */
  eat.forEach((it,i)=>{ if(!there(it)) return; const few=eat.length<3; put(SHOPFIT.item(it),few?-.1+i*.11:-.15+.09*(i>>1),few?(i%2?-.055:.045):i%2?-.065:.055,.4-i*.7); }); cups.forEach((it,i)=>there(it)&&put(SHOPFIT.item(it),i<3?.145:.05,i<3?-.085+i*.088:-.1)); return g; }

/* ====================================================================================================================
   the plan: see SHOPFIT.plan. Stations (G.st): reg, pick, then what SHOPCORE's fast food recipes name */
/* what stands along the back wall for each kind, from the drink machine on: [station, piece, width, may be left out (highest first)] */
const LINE={ cinema:[['drink','drinks',.9],['pop','popper',1.05],['heat','warmer',.8],['make','make',.7,1]],
  bowl:[['drink','drinks',.8],['shoes','shoes',1.15],['make','make',.9],['heat','warmer',.75],['fry','fryer',.6,2],['grill','grill',.8,1]],
  school:[['drink','drinks',.9],['heat','warmer',.8],['oven','oven',1.05],['prep','make',.9,1]],
  burger:[['drink','drinks',.8],['shake','shaker',.55,2],['make','make',1],['heat','warmer',.75],['fry','fryer',.8,1],['grill','grill',.95]],
  chicken:[['drink','drinks',.8],['make','make',.9],['heat','warmer',.9],['fry','fryer',.85],['grill','fryer',.6,1]],
  pizza:[['drink','drinks',.8],['make','make',.9],['oven','oven',1.05],['prep','make',1,1]],
  mexican:[['drink','drinks',.8],['heat','warmer',.7],['prep','make',.8,2],['grill','grill',.95],['fry','fryer',.5,1]],
  sub:[['drink','drinks',.8],['toast','toaster',.65],['heat','warmer',.6,1],['prep','make',1]],
  asian:[['drink','drinks',.8],['heat','warmer',.65],['wok','wok',.95],['wok2','wok',.6,1],['prep','make',.7,2]]};
function plan(P,R,L,HC,H,prof){
  const D=P.D, BR=L.brand||null, kind=prof.id; if(P.u1-P.u0<2.4||D<4) return null;
  const mk=(a0,b0,a1,b1,s)=>P.mark(Math.max(P.u0,a0),Math.max(P.v0,b0),Math.min(P.u1,a1),Math.min(P.v1,b1),s), pk=a=>K.pick(a,R);
  const fr=K.frame(P,R,HC,H,{wide:P.u1-P.u0<10.6?10:8.6,min:3.9,deep:2.95,tiny:2.2}); if(!fr) return null; const {a,b,cv,back,gap,tiny}=fr, W=b-a;
  const F=K.start(), flip=R()<.5, X=t=>flip?b-t:a+t;
  const acc=BR?BR.main:pk({burger:[0xc23a2b,0xd69a1f,0x2f5f8a],chicken:[0xc23a2b,0xd07a1f],pizza:[0xb5321f,0x2f6a3f],mexican:[0xc8641f,0x2f7a6a,0xa83a5a],sub:[0x3f7f4a,0xd69a1f],asian:[0xb5281f,0x2a2a2c],cinema:[0xa8242a,0x2a3a6a,0x6a1f3a],bowl:[0x1f3f8a,0xa5162c,0x5a2a86],school:[0x2f5f8a,0x3a6a4a,0x8a2a2a]}[kind]), acc2=BR?BR.acc:pk([0xf2ead8,0xe9c46a,0x3a3a3c]);
  const wood=pk([0xb58a5e,0x8a5f3e,0xd2b48c]), top=pk([0xe9e4da,0x4a4a4c,0xcfc6b6]), front=pk(['wood','tile','gloss']);
  const G={prof,solo:tiny,pal:[acc,acc2],shirt:acc===0x1a1a1a?acc2:acc,hat:acc,apron:prof.apron,cv,back,a,b,W,F,acc,wood,seats:[],st:{},art:[],lane:back-1.38,hot:[]};
  const S=G.st, sFront=cv+(tiny?1.06:1.1), sBack=back-(tiny?1.0:.98), face=(u,v,y,s)=>({at:[u,s>0?sBack:sFront],to:[u,v],y,s});

  /* ---- the front counter ---- the serving line or slice case at one end, the tills, the pick-up at the other */
  const seg=(t0,t1)=>{ const w=t1-t0; if(w<.03) return; const p=F.at(X((t0+t1)/2),cv+.35,0,0); p.box('gloss',BLK,0,.05,-.02,w,.1,.6).box(front,front==='wood'?wood:front==='tile'?WH:dim(acc,.92),0,.53,-.005,w,.86,.65,.004).box('gloss',acc,0,.86,.325,w,.1,.012).box('gloss',top,0,.985,0,w,.05,.74,.012); if(front!=='gloss') p.box('gloss',acc2,0,.79,.325,w,.02,.012); };
  seg(0,W); const lined=/^(mexican|sub|asian|pizza|school)$/.test(kind), cw=!lined||W<3.6?0:Math.max(1.2,Math.min(3,W-2.7-(W>6.5?.6:0)));
  if(cw){ const u=X(.1+cw/2); if(kind==='pizza'){ PIECE.slices(F.at(u,cv+.36,1.01,0),cw,acc); S.case=face(u,cv+.4,1.1,-1); } else { PIECE.line(F.at(u,cv+.36,1.01,0),cw,kind); S.make=face(u,cv+.45,1.06,-1); } }
  let reg=cw?cw+.62:tiny?.6:.75; const pickT=W-(tiny?.4:.55), ru=X(reg);
  const till=(t)=>{ const u=X(t); A.register(F.at(u+(flip?-.1:.1),cv+.42,1.01,Math.PI),acc); A.reader(F.at(u+(flip?.17:-.17),cv+.16,1.01,0)); }; till(reg); if(!tiny) for(let t=reg+1.15,n=0;t<pickT-1.05&&n<2;t+=1.15,n++) till(t);
  S.reg=face(ru,cv+.42,1.2,-1); const pu=X(pickT);
  { const p=F.at(pu,cv+.35,1.01,0); p.box('steel',CHR,0,.005,.1,tiny?.55:.8,.01,.4,.003).cyl('steel',CHR,tiny?.3:.42,.13,-.14,.007,.26,{s:8}).box('gloss',acc,tiny?.3:.42,.29,-.14,.25,.11,.012,.006).pic(tex('pickupf|'+acc,256,104,(x,w,h)=>{ x.fillStyle=css(acc); x.fillRect(0,0,w,h); const c=new THREE.Color(acc); x.fillStyle=c.r*.3+c.g*.59+c.b*.11<.55?'#fff':'#1d1a18'; x.textAlign='center'; x.textBaseline='middle'; x.font='800 46px system-ui, sans-serif'; x.fillText('PICK UP',w/2,h/2+2); }),tiny?.3:.42,.29,-.133,.24,.1,true); }
  S.pick=face(pu,cv+.25,1.05,-1); G.pick=[-.2,.02,.24].map(d=>[pu+d,cv+.22]);
  /* trays and bags stacked by the tills */
  { const t=(reg+pickT)/2+(tiny?0:.0), p=F.at(X(pickT-(tiny?.42:.72)),cv+.42,1.01,0); if(pickT-reg>1.5){ for(let i=0;i<9;i++) p.box('gloss',dim(acc,i%2?.55:.6),0,.007+i*.011,0,.4,.009,.3,.003); } }

  /* ---- the kitchen line ---- */
  let ba=a+.03, bb=b-.03; if(gap&&gap[1]>a&&gap[0]<b){ if(gap[0]-a>b-gap[1]) bb=gap[0]-.16; else ba=gap[1]+.16; }
  const bw=bb-ba, bz=back-.32, inv=ba>a+.1!==flip, U=t=>inv?ba+t:bb-t;         /* from the pick-up's end */
  let line=LINE[kind].map(q=>q.slice()); if(S.make) line=line.filter(q=>q[0]!=='make'); if(tiny) line=line.filter(q=>/^(drink|make|heat|oven|toast|pop|shoes)$/.test(q[0]));
  const sum=()=>line.reduce((n,q)=>n+q[2],0); for(let k=3;k>0;k--) if(sum()>bw) line=line.filter(q=>q[3]!==k); { const n=sum(); if(n>bw) line.forEach(q=>{ q[2]*=bw/n; }); else { const spare=bw-n, g=line.filter(q=>/make|drink|grill|prep/.test(q[0])); g.forEach(q=>{ q[2]+=Math.min(.7,spare/g.length); }); } }
  { const left=bw-sum(); let t=0, h0=null, h1=0; F.at((ba+bb)/2,back-.015,0,0).box('tile',0xffffff,0,1.4,0,bw,2.0,.02);
    const hoods=[]; line.forEach(([k,piece,w],i)=>{ const u=U(t+w/2), p=F.at(u,bz,0,0); if(piece==='make') PIECE.make(p,w-.02,kind); else if(piece==='warmer') PIECE.warmer(p,w-.02,kind,acc); else if(piece==='drinks'||piece==='shaker'||piece==='shoes') PIECE[piece](p,w-.02,acc); else if(piece==='grill') PIECE.grill(p,w-.02,kind==='mexican'?0xb8743c:0); else PIECE[piece](p,w-.02);
      S[k]=face(u,bz,k==='oven'?1.2:k==='drink'?1.1:1.0,1); if(/fryer|grill|wok|oven/.test(piece)){ if(h0==null) h0=t; h1=t+w; } t+=w; if(piece==='make'||piece==='drinks'){ /* a shelf of boxes and cups */ p.box('steel',CHR,0,1.78,-.16,w-.08,.016,.3,.003); for(let j=0,n=Math.floor((w-.2)/.17);j<n;j++) for(let q=0;q<2+(j*7+i)%3;q++) p.box('paint',(j+i)%2?KRAFT:acc,-w/2+.18+j*.17,1.815+q*.062,-.16,.14,.058,.2,.003); } });
    if(left>.35){ const p=F.at(U(t+left/2),bz,0,0); p.box('steel',ST,0,.5,-.01,left-.03,.8,.58,.006).box('steel',CHR,0,.915,0,left-.02,.03,.62,.006); if(left>.6) A.sink(F_at(p,0,.935,.02)); }
    if(h0!=null) PIECE.hood(F.at(U((h0+h1)/2),bz+.02,0,0),h1-h0+.08,Math.min(HC-.3,2.12)); }
  for(const k of ['heat','fry','grill','oven','toast','shake','wok','wok2','prep','make','drink','cups','pop','shoes']) if(!S[k]) S[k]=S.make&&k!=='make'?S.make:S.heat||S.drink; if(!S.case) S.case=S.oven&&kind==='pizza'?S.oven:S.heat;
  G.hot=tiny?[]:prof.hot.filter(k=>line.some(q=>q[0]===k));

  /* ---- the lit boards over the tills, hung from the ceiling ---- */
  { const n=W>7.4?4:3, w=Math.min(1.7,(W-.3)/n), h=w*440/768, y=Math.max(2.02+h/2,Math.min(HC-h/2-.05,2.12+h/2)); for(let i=0;i<n;i++){ const p=F.at((a+b)/2+(i-(n-1)/2)*(w+.03),cv+.72,0,0); p.box('gloss',BLK,0,y,0,w+.02,h+.05,.05,.006).pic(i<3?boardT(prof,i,acc):posterWide(prof,acc),0,y,.028,w-.02,h,true); for(const s of [-1,1]) if(HC-y-h/2>.05) p.cyl('steel',DK,s*w*.36,(HC+y+h/2)/2,0,.008,HC-y-h/2,{s:6}); } }
  /* an open end is closed by a wall, so the kitchen is a room of its own */
  for(const [u,s] of [[a,-1],[b,1]]){ const k=P.cell(u+s*.35,cv+1.2); if(k>=0&&P.st[k]){ F.at(u,(cv+.7+back)/2,0,0).box('tile',WH,0,HC/2,0,.09,HC,back-cv-.7).box('gloss',acc,0,HC/2,(back-cv-.7)/2+.004,.12,HC,.03,.004); F.at(u,cv+.36,0,0).box(front==='wood'?'wood':'gloss',front==='wood'?wood:dim(acc,.92),0,.5,0,.05,1.0,.72,.006); } }
  P.block(a-.05,cv,b+.05,back+.05); mk(a-.12,cv-.02,b+.12,back+.1,2);

  /* ---- room to line up, to wait, and to walk in ---- */
  mk(a,cv-1.35,b,cv-.02,3); mk(ru-.6,cv-4.1,ru+.6,cv,3); mk(-.55,.1,.55,cv-1,3);
  G.queue=[0,1,2,3].map(i=>[ru,cv-.62-i*.86]); G.lineMax=tiny?2:4; G.wait=[]; for(const d of [-.5,.35,-1.25]){ const u=pu+(flip?-d:d); if(u>a+.3&&u<b-.3&&Math.abs(u-ru)>.75) G.wait.push([u,cv-1.02]); } if(!G.wait.length) G.wait.push([pu,cv-1.0]);
  G.reg=[ru,cv]; G.pickAt=[pu,cv-.6];

  /* ---- the dining room ---- */
  const stand=(len,dep,pv,f)=>K.wallStand(P,F,cv,mk,len,dep,pv,f), leg=0x3a3c40;
  if(cv>4&&!P.nook) stand(1.35,.62,cv-1.9,p=>PIECE.fountain(p,acc,top));
  const can=!!(window.BINCAN&&H&&H.K&&H.K.dyn);
  const bin=stand(.62,.56,2.0,p=>{ if(can) return; p.box('gloss',acc,0,.55,0,.6,1.1,.54,.014).box('gloss',BLK,0,.86,.272,.4,.2,.008,.006).box('gloss',WH,0,.7,.274,.4,.05,.006); for(let i=0;i<6;i++) p.box('gloss',dim(acc,.58),0,1.106+i*.011,0,.42,.009,.31,.003); }); if(bin&&can) H.K.dyn(bin.u,bin.v,gr=>BINCAN.make(gr,H.K,bin.u,bin.v)); if(bin) G.bin=[bin.u+(bin.s==='l'?.66:-.66),bin.v,bin.u,bin.v];
  const seat=(u,v,du,dv,tu,tv,ty,h)=>G.seats.push({u,v,d:[du,dv],t:[tu,tv,ty],h,by:null}), chair=pk([acc,acc2,0x3a3a3c]), pad=acc;
  let nt=0; const tableTop=(p,w,d)=>{ p.box('gloss',top,0,.735,0,w,.03,d,.01).box('gloss',acc,0,.733,0,w+.006,.016,d+.006,.006).cyl('steel',leg,0,.36,0,.035,.7,{s:14}).cyl('steel',leg,0,.02,0,.21,.025,{r2:.1,s:24}); };
  /* booths along the side walls: two benches facing each other across a table */
  const booth=(s,v)=>{ const dep=1.2, len=1.86; for(let i=0;i<8;i++){ const u0=s==='l'?P.u0+.2+i*.25:P.u1-.2-dep-i*.25; if(!P.free(u0,v,u0+dep,v+len)) continue; if(!P.touch(u0,v,u0+dep,v+len,s,.3)) return false; const cu=u0+dep/2, c=v+len/2, su=cu+(s==='l'?.12:-.12);
      tableTop(F.at(cu+(s==='l'?-.02:.02),c,0,0),dep-.08,.7); for(const e of [-1,1]){ PIECE.bench(F.at(cu,c+e*.63,0,e>0?0:Math.PI),dep,pad,wood); seat(su,c+e*.6,0,-e,su,c,.75,.485); G.seats[G.seats.length-1].out=[cu+(s==='l'?1.0:-1.0)*(dep/2+.4),c+e*.6]; } if(nt%2) A.napkins(F.at(cu+(s==='l'?-.42:.42),c,.75,0)); mk(u0-.05,v-.05,u0+dep+.05,v+len+.05,2); P.block(u0,v,u0+dep,v+len); if(HC<4.2) A.pendant(F.at(cu,c,HC-.75,0),.75,acc2===0xf2ead8?acc:acc2,0xffe3ad); nt++; return true; } return false; };
  for(const s of R()<.5?['l','r']:['r','l']){ let k=0; for(let v=.8;v+1.86<cv-1.4&&k<6;v+=.2) if(booth(s,v)){ v+=1.72; k++; } }
  const tb=(cu,c)=>{ if(!P.free(cu-1.0,c-.72,cu+1.0,c+.72,.32)) return false; tableTop(F.at(cu,c,0,0),.7,.72); for(const e of [-1,1]){ PIECE.chair(F.at(cu+e*.6,c,0,Math.atan2(-e,0)),chair,leg); seat(cu+e*.6,c,-e,0,cu,c,.75,.468); } mk(cu-1.0,c-.62,cu+1.0,c+.62,2); P.block(cu-.35,c-.36,cu+.35,c+.36); nt++; return true; };
  H.spread(P,1.1,cv-1.25,2.1,1.6,12,tb); if(nt<2) H.spread(P,.8,cv-1.2,2.05,1.45,4,tb);
  if(kind!=='cinema'&&!P.nook) K.onWalls(P,F,cv,6,(p,k)=>{ p.box('gloss',BLK,0,1.72,0,.68,.84,.025,.004).pic(posterT(prof,k,acc),0,1.72,.014,.64,.8,false); });
  return P.shop=G; }
/* the fourth board: the food in a row */
const posterWide=(prof,col)=>tex('fwide|'+prof.id+'|'+col,768,440,(x,w,h)=>{ const g=x.createLinearGradient(0,0,0,h); g.addColorStop(0,css(col)); g.addColorStop(1,css(dim(col,.6))); x.fillStyle=g; x.fillRect(0,0,w,h); x.fillStyle='rgba(255,246,224,.92)'; x.beginPath(); x.ellipse(w/2,h*.55,w*.42,h*.34,0,0,TAU); x.fill(); x.textAlign='center'; x.textBaseline='middle'; x.fillStyle='#2a2422'; const L=[...new Set(prof.menu.filter(m=>!m.set).map(m=>m.i))].slice(0,3); x.font='150px system-ui, sans-serif'; L.forEach((e,i)=>x.fillText(e,w/2+(i-(L.length-1)/2)*185,h*.55)); });
window.SHOPFAST={plan,shape,pizza,slice,boxes,tray,PIECE};
})();
