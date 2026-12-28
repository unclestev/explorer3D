/* Shops where you take things off the shelves yourself: gas stations and convenience stores first, then the other stores (owner 2026-12-23,
   docs/open-businesses-plan.md phase 5). This file lays out what is special about them: the register by the door with the cashier behind it, the coffee bar, the soda
   fountain, the slush machine, the roller grill and the donut case. Shelves and coolers are js/enh/interiors.js's own (aisles), which tells
   put() what stands where. It also makes the packages you hold (js/enh/goods.js's, with a back) and the shopping basket.
   Who works there and how you buy is js/enh/storelife.js. No brands, no prices.
   window.SHOPSHELF = {plan, good, basket, PIECE} */
(()=>{
'use strict';
const TAU=Math.PI*2, KT=SHOPFIT.kit, A=SHOPFIT.PIECE, {ST,DK,BLK,WH,CHR,F_at,hash,wallStand,done}=KT;
const dim=(c,k)=>new THREE.Color(c).multiplyScalar(k).getHex();

/* ---------- the machines ---------- each stands on the floor, its front to +z */
const cab=(p,w,d,col,top)=>{ p.box('gloss',BLK,0,.05,-.02,w,.1,d-.06).box('gloss',col,0,.47,0,w,.76,d-.02,.008).box('gloss',top,0,.88,.005,w+.03,.05,d+.03,.012); const n=Math.max(1,Math.round(w/.6)); for(let i=0;i<n;i++) p.box('gloss',dim(col,.92),(i-(n-1)/2)*w/n,.47,d/2-.004,w/n-.03,.7,.012,.004).box('steel',CHR,(i-(n-1)/2)*w/n,.76,d/2+.012,.14,.014,.014,.004); };
/* small things in front of a counter, where you wait: four rows, their fronts to +z */
const candyRack=(p,cx,cw,z,y0)=>{ for(let k=0;k<4;k++){ const y=y0+k*.17; p.box('steel',CHR,cx,y,z+.075,cw,.012,.13,.003).box('steel',CHR,cx,y+.03,z+.14,cw,.03,.006); for(let i=0;i<Math.floor(cw/.075);i++){ const c=[0x7a3a24,0xe0902a,0x3a9a6a,0x4a8ac0,0xc23b4e][(i+k*2)%5]; for(let r=0;r<2;r++) p.box('gloss',r?dim(c,.85):c,cx-cw/2+.045+i*.075,y+.025+r*.016,z+.075,.055,.014,.1,.004); } } for(const s of [-1,1]) p.box('steel',CHR,cx+s*cw/2,y0+.27,z+.075,.012,.66,.14,.003); };
/* small pictures drawn once and kept: the station's screen, the card reader, number labels (plain words and numbers, no names or logos) */
const TXC={}, ctex=(key,w,h,draw)=>TXC[key]||(TXC[key]=(()=>{ const c=document.createElement('canvas'); c.width=w; c.height=h; draw(c.getContext('2d'),w,h); const t=new THREE.CanvasTexture(c); t.anisotropy=8; return t; })());
const SCREEN=()=>ctex('screen',512,420,(x,w,h)=>{ x.fillStyle='#eef1f8'; x.fillRect(0,0,w,h); const L=w*.62;
  x.fillStyle='#2f62b8'; x.fillRect(14,34,L,40); x.fillStyle='#fff'; x.font='bold 20px Arial'; x.textAlign='center'; x.fillText('Tap to enter your reward ID',14+L/2,61);
  x.fillStyle='#3a74c8'; x.fillRect(14,84,L,112); x.fillStyle='rgba(255,255,255,.18)'; for(const y of [100,150]) x.fillRect(14,y,L,22); x.fillStyle='#e8c24a'; for(let i=0;i<9;i++){ x.beginPath(); x.arc(30+i*52,92+(i*37%90),6,0,7); x.fill(); }
  x.fillStyle='#fff'; x.font='bold 26px Arial'; x.fillText('EARN POINTS',14+L/2,128); x.font='17px Arial'; x.fillText('on your purchases',14+L/2,150); x.font='bold 18px Arial'; x.fillText('Make every trip count!',14+L/2,184);
  x.fillStyle='#2f62b8'; x.fillRect(14,208,L,28); x.fillStyle='#fff'; x.font='15px Arial'; x.fillText('Search or key in item',14+L/2,228);
  [['#9aa7c0','Electronic'],['#9aa7c0','Price check'],['#b02a4a','Apply for a card']].forEach((q,i)=>{ x.fillStyle=q[0]; x.fillRect(14+i*(L/3),244,L/3-6,60); x.fillStyle='#fff'; x.font='12px Arial'; x.fillText(q[1],14+i*(L/3)+(L/3-6)/2,292); });
  x.fillStyle='#6a7488'; x.font='12px Arial'; ['Assistance','Language','Volume'].forEach((t,i)=>{ x.beginPath(); x.arc(40+i*70,330,8,0,7); x.fillStyle='#2f62b8'; x.fill(); x.fillStyle='#4a5568'; x.fillText(t,40+i*70,358); });
  x.fillStyle='#222'; x.font='bold 24px Arial'; x.fillText('0.00 lb',w*.52,366);
  x.fillStyle='#d6dce8'; x.fillRect(w*.67,34,w*.31,330); x.fillStyle='#e9dfc9'; x.fillRect(w*.67,34,w*.31,330); x.fillStyle='#8a5a38'; x.beginPath(); x.ellipse(w*.82,170,62,52,0,0,7); x.fill(); for(let i=0;i<30;i++){ x.fillStyle=['#2a3a8a','#4a2a7a','#c0405a','#36479a'][i%4]; x.beginPath(); x.arc(w*.82-44+(i*29%88),136+(i*47%68),11,0,7); x.fill(); } x.fillStyle='#4f9a45'; x.beginPath(); x.ellipse(w*.78,118,26,13,.5,0,7); x.fill(); });
const READER=()=>ctex('reader',160,200,(x,w,h)=>{ x.fillStyle='#14151a'; x.fillRect(0,0,w,h); x.fillStyle='#3a6fd0'; x.fillRect(10,10,w-20,78); x.fillStyle='#fff'; x.font='bold 20px Arial'; x.textAlign='center'; x.fillText('Insert or tap',w/2,44); x.fillText('your card',w/2,70);
  const K=['1','2','3','4','5','6','7','8','9','*','0','#']; for(let i=0;i<12;i++){ const cx=22+(i%3)*58, cy=108+Math.floor(i/3)*22; x.fillStyle='#2a2c32'; x.fillRect(cx-16,cy-8,32,17); x.fillStyle='#d0d4da'; x.font='12px Arial'; x.fillText(K[i],cx,cy+5); } });
const LABEL=t=>ctex('lab'+t,128,64,(x,w,h)=>{ x.fillStyle='#f6f6f4'; x.fillRect(0,0,w,h); x.strokeStyle='#c8c8c4'; x.lineWidth=3; x.strokeRect(2,2,w-4,h-4); x.fillStyle='#111'; x.font='bold 40px Arial'; x.textAlign='center'; x.fillText(t,w/2,46); });
const STRIP=()=>ctex('strip',512,48,(x,w,h)=>{ x.fillStyle='#b4b8bc'; x.fillRect(0,0,w,h); x.fillStyle='#222'; x.font='bold 24px Arial'; x.fillText('COINS',70,32); x.fillText('NOTES',w-175,32); x.fillStyle='#222'; x.fillRect(36,12,22,22); x.fillRect(w-215,10,26,26); });
const PIECE={
  /* a checkout lane of a big store, x along it (+x = where you come from): belt, scanner, the bagging end; the cashier stands behind, at -z */
  lane(p,w,rx,col,top,acc,o){ const z=.6, D=.62, L=w/2; p.box('gloss',BLK,0,.05,z,w-.06,.1,D-.08).box('gloss',col,0,.48,z,w,.76,D,.012).box('gloss',acc,0,.76,z+D/2+.002,w,.09,.008,.002).box('steel',ST,0,.885,z,w+.02,.05,D+.03,.01);
    p.box('gloss',BLK,(L+rx+.2)/2,.912,z,L-rx-.26,.012,D-.16,.004); for(const s of [-1,1]) p.box('steel',CHR,(L+rx+.2)/2,.925,z+s*(D/2-.05),L-rx-.24,.03,.02,.005);
    p.box('gloss',0x16181a,rx,.914,z,.3,.01,.3,.004).box('glow',0xc8202a,rx,.921,z,.2,.003,.012); for(let i=0;i<7;i++) p.cyl('steel',CHR,-L+.2+i*.075,.915,z,.012,D-.2,{rx:Math.PI/2,s:8});
    /* paper bags on a rack at the end */ p.box('steel',CHR,-L+.16,.6,z-D/2-.12,.3,.02,.2,.004); for(let i=0;i<5;i++) p.box('paint',i%2?0xe9ecec:0xf4f6f6,-L+.16,.75,z-D/2-.05-i*.028,.24,.3,.02,.002);   /* thin white plastic bags, as in his photos */
    if(o.candy) candyRack(p,L-.5,.86,z+D/2,.16); p.box('gloss',col,.1,.5,-.62,w-.3,1,.05,.008).box('gloss',top,.1,1.01,-.62,w-.26,.03,.09,.008);
    /* the light on its post: lit when somebody works here */ p.cyl('steel',CHR,-L+.1,1.5,z-D/2+.06,.018,1.3,{s:12}).box(o.open?'glow':'gloss',o.open?0xfff4d8:0x6a6e74,-L+.1,2.2,z-D/2+.06,.2,.2,.2,.03).box('gloss',acc,-L+.1,2.32,z-D/2+.06,.22,.04,.22,.01).box('gloss',acc,-L+.1,2.08,z-D/2+.06,.22,.04,.22,.01); },
  /* a self-checkout station (owner's photos of a Meijer, 2026-12-27): grey cabinet with a stainless top, a black scanner with a green glow, the tall screen on its mast, the card reader on an arm, the receipt printer, and to one side the bagging counter with plastic bags hanging on a rack and full ones standing on it; a green light on a post at the end. x along the station, z toward the shopper. Screens show colour only: no names, no logos. */
  selfco(p,o){ const GR=0x8d9196, GL=0x39d86a, bag=(x,y,z,s)=>{ p.box('paint',0xf2efe4,x,y+.15*s,z,.24*s,.3*s,.15*s,.05).box('paint',0xe4e0d2,x,y+.31*s,z,.2*s,.02,.1*s,.004); for(const k of [-1,1]) p.box('paint',0xeef0f0,x+k*.06*s,y+.34*s,z,.014,.07*s,.01,.003); p.box('paint',0xeef0f0,x,y+.375*s,z,.13*s,.014,.01,.003); };
    p.box('gloss',GR,-.42,.5,0,.62,1,.6,.02).pic(STRIP(),-.42,.66,.312,.58,.055,false).box('gloss',0x0d0e10,-.56,.5,.31,.16,.14,.01,.003).box('gloss',0x0d0e10,-.3,.5,.31,.2,.14,.01,.003).box('gloss',BLK,-.42,.2,.305,.54,.3,.01,.003).pic(LABEL(o.no||'S-101'),-.18,1.02,.312,.2,.1,false).box('gloss',0x0d0e10,-.42,.4,.31,.2,.025,.01,.003).pic(ctex('coup',96,24,(x,w,h)=>{ x.fillStyle='#e8e8e6'; x.fillRect(0,0,w,h); x.fillStyle='#222'; x.font='bold 15px Arial'; x.textAlign='center'; x.fillText('COUPON',w/2,18); }),-.42,.43,.314,.1,.025,false).box('gloss',0x0e0f10,-.55,.2,.31,.2,.11,.006,.002).box('gloss',0x0e0f10,-.3,.2,.31,.2,.11,.006,.002).box('gloss',0xc9ccd0,-.42,.4,.305,.5,.012,.01,.002);
    p.box('steel',ST,-.42,1.015,0,.66,.05,.64,.01).box('gloss',0x2a2c30,-1.12,.45,0,.74,.9,.62,.02).box('steel',ST,-1.12,.915,0,.78,.04,.66,.008).box('glow',0xd6ecf6,-1.12,.5,.315,.6,.62,.004).box('gloss',0xc8d0d4,-1.12,.5,.318,.62,.012,.004).box('gloss',0xc8d0d4,-1.12,.3,.318,.62,.012,.004).box('steel',0xdadde0,-.42,1.1,.09,.22,.1,.008,.002).box('gloss',0x101214,-.42,1.045,.04,.34,.012,.24,.004).box('glow',GL,-.42,1.05,-.1,.36,.005,.012).box('glow',GL,-.42,1.05,.18,.36,.005,.012);
    p.box('gloss',0x1a1c1f,-.42,1.3,-.2,.54,.5,.18,.03).box('glow',GL,-.42,1.56,-.1,.5,.012,.012).box('gloss',0x25272b,-.42,1.3,-.1,.46,.42,.012,.01);
    p.cyl('steel',0x2a2c2f,-.42,1.7,-.3,.03,.3,{s:10}).box('steel',CHR,-.42,1.97,-.31,.6,.52,.03,.012).box('gloss',0x16181a,-.42,1.97,-.285,.57,.49,.03,.012).pic(SCREEN(),-.42,1.97,-.268,.5,.4,true).box('gloss',0x0a0a0c,-.42,2.2,-.268,.012,.012,.004,.003).box('paint',0xf2f2f0,-.62,2.3,-.28,.07,.035,.004);   /* his photo: the camera dot above the screen and a small barcode label */
    p.cyl('gloss',0x1b1c1e,-.08,1.11,.13,.028,.2,{s:10}).box('gloss',0x24262a,-.08,1.26,.13,.2,.1,.16,.02).pic(READER(),-.08,1.26,.213,.16,.2,false);
    p.box('steel',ST,.08,1.03,-.2,.36,.03,.34,.01).box('gloss',0x1c1d20,.08,1.14,-.2,.26,.22,.22,.02).box('gloss',0x0e0f10,.08,1.2,-.09,.2,.02,.005);
    p.box('gloss',0x050506,-.5,1.045,.1,.22,.01,.2).box('steel',CHR,-.5,1.043,.1,.3,.004,.28); for(const k of [0,1,2]) p.box('steel',0xdadde0,-.12,1.045,-.25+k*.2,.2,.012,.05,.02);   /* the bag-slot hole in the scale plate and the three raised ledges */
    for(const x of [-.3,-.18]) p.box('glow',GL,x,.5,.32,.03,.03,.004,.002);
    p.cyl('gloss',BLK,.6,.9,0,.44,.03,{s:28}).tor('gloss',0x101113,.6,.92,0,.44,.012,Math.PI/2,0,0); for(let i=0;i<9;i++){ const a=i/9*6.28; bag(.6+.3*Math.cos(a),.92,.3*Math.sin(a),.5+.12*((i*7)%3)); }   /* his photo: a round black turntable with bags bunched on it */
    p.box('gloss',0x24262a,.6,.44,0,.9,.88,.56,.02).box('gloss',0x0e0f10,.6,.885,0,.88,.012,.52,.003).box('steel',ST,.6,.45,.285,.9,.84,.01).box('steel',ST,.6,.5,.3,.85,.012,.012,.002);
    p.cyl('steel',CHR,.98,1.05,-.2,.012,.5,{s:8}).tor('steel',CHR,.98,1.3,-.2,.09,.008,Math.PI/2,0,0); for(let i=0;i<4;i++) p.box('paint',i%2?0xe9ecec:0xf4f6f6,.98+(i-1.5)*.028,1.18,-.2,.2,.18,.012,.002);
    for(let i=0;i<5;i++) for(let r=0;r<2;r++) p.box('paint',[0xe8782a,0x5ab04a,0xd8d84a,0x3a7ac8,0xeeeeee][(i+r*2)%5],-1.32+i*.1,.36+r*.2,.32,.06,.14,.05,.012);
    if(o.hc&&o.cam){ p.cyl('gloss',0xdddddd,-.2,o.hc-.12,0,.012,.24,{s:8}).sph('gloss',0xeeeeee,-.2,o.hc-.26,0,.1).sph('gloss',0x16181a,-.2,o.hc-.3,0,.07); }   /* the security dome on a stem over the checkouts */
    p.cyl('steel',0x33363a,-1.4,1.25,-.25,.022,2.5,{s:10}).box('glow',o.open?GL:0xd23a30,-1.4,2.58,-.25,.1,.2,.1,.03).box('gloss',BLK,-1.4,2.7,-.25,.11,.03,.11).box('paint',0xf3f4f6,-1.4,2.95,-.25,.5,.42,.04,.01).box('paint',0x2a5a9a,-1.4,3.12,-.25,.5,.1,.045,.01).pic(LABEL(String(o.no||'S-101').replace('S-','')),-1.4,2.9,-.225,.34,.24,false).pic(LABEL(String(o.no||'S-101').replace('S-','')),-1.4,2.9,-.275,.34,.24,false,Math.PI);
    /* his photo: a black slatted wall behind the stations, with chip and candy racks in front of it */
    if(o.rack){ p.box('gloss',0x1b1c1f,-.3,1.25,-.95,3.2,2.5,.05,.005); for(let i=0;i<40;i++) p.box('gloss',0x2c2e32,-1.85+i*.08,1.25,-.92,.03,2.4,.02); p.box('steel',0x8d9196,-.3,.06,-.7,2.6,.12,.5,.01);
      for(let r=0;r<4;r++){ p.box('steel',0xb8bcc0,-.3,.4+r*.42,-.7,2.6,.02,.42); for(let k=0;k<13;k++) p.box('paint',[0xd8b04a,0xc0392b,0x2f62b8,0xe8e4da,0x3f8a4a,0x7a3a8a][(k+r*2)%6],-1.45+k*.2,.52+r*.42,-.7,.17,.22,.1,.01); } } },
  /* a shelf unit against the wall with a few of each thing set out on it (js/enh/shopwares.js); glass = a lit cabinet */
  display(p,w,items,wood,acc,o){ const h=1.86, dep=.46, T=[.44,.9,1.36], WR=window.SHOPWARES; p.box('wood',wood,0,h/2,-dep/2+.012,w,h,.024,.003).box('wood',dim(wood,.85),0,.2,0,w,.4,dep,.006).box('gloss',acc,0,h-.03,dep/2-.02,w,.06,.03,.004); for(const s of [-1,1]) p.box('wood',wood,s*(w/2-.012),h/2,0,.024,h,dep,.004); p.box('wood',wood,0,h-.012,0,w,.024,dep,.004);
    T.forEach((y,k)=>{ p.box(o.glass?'gloss':'wood',o.glass?0xf4f0e8:wood,0,y-.012,.01,w-.05,.024,dep-.04,.003).box('glow',0xfff2d8,0,Math.min(h-.03,y+.42),dep/2-.06,w-.12,.008,.02); if(!WR) return;
      /* side by side, each as wide as it is, two deep where they are small */ const L=[], room=w-.12, D=items.map(m=>{ const U={}; WR.draw(SHOPFIT.Fit().at(0,0,0,0),{m,hold:m.hold,left:1},U); return [m,U.w||.16,U.d||.16]; }); let used=0; for(let i=k*2;L.length<12;i++){ const e=D[i%D.length], need=e[1]+(o.glass?.1:.07); if(used+need>room) break; used+=need; L.push([e,need]); }
      const gap=(room-used)/Math.max(1,L.length); let x=-room/2; for(const [e,need] of L){ x+=(need+gap)/2; const deep=e[2]<.17&&!o.glass; for(const z of deep?[.1,-.09]:[.02]) WR.draw(F_at(p,x,y,z),{m:e[0],hold:e[0].hold,left:1},{}); x+=(need+gap)/2; } });
    if(o.glass) p.box('glass',0xe6f2f4,0,1.14,dep/2-.006,w-.05,1.4,.008); },
  /* flowers in zinc buckets on a stepped bench, its front to +z */
  flowers(p,w,items,wood,rows){ const WR=window.SHOPWARES; for(let r=0;r<rows;r++){ const y=.12+r*.24, z=.3*(rows/2-r-.5); p.box('wood',wood,0,y-.015,z,w,.03,.29,.004); for(const s of [-1,1]) p.box('wood',dim(wood,.8),s*(w/2-.05),y/2-.02,z,.05,Math.max(.02,y-.04),.24,.003); const n=Math.floor(w/.3); for(let i=0;i<n;i++){ const x=(i-(n-1)/2)*w/n, m=items[(i+r*2)%items.length]; p.cyl('steel',0xb4babd,x,y+.12,z,.075,.24,{r2:.1,s:18,open:true}).cyl('gloss',0x3a4438,x,y+.17,z,.08,.004,{s:16}).tor('steel',0xc8ced0,x,y+.24,z,.1,.004,Math.PI/2); if(WR) WR.draw(F_at(p,x,y+.06,z),{m,hold:'bag',left:1},{}); } } },
  coffee(p,w,col,top,acc){ cab(p,w,.62,col,top); const Y=.905; A.brewer(F_at(p,-w/2+.36,Y,-.04)); if(w>2.2) A.brewer(F_at(p,-w/2+.92,Y,-.04)); const x0=-w/2+(w>2.2?1.34:.82); [0xc4612a,0x3a2a22,0x4a7a5a].slice(0,w>2?3:2).forEach((c,i)=>A.airpot(F_at(p,x0+i*.19,Y,-.06),c));
    A.cups(F_at(p,w/2-.62,Y,-.14),4,WH); A.napkins(F_at(p,w/2-.14,Y,.12)); for(let i=0;i<4;i++) p.cyl('gloss',i%2?WH:0x2a2a2c,w/2-.62+i*.1,Y+.03,.1,.043,.05,{s:14}); p.box('gloss',BLK,w/2-.17,Y+.05,-.14,.2,.1,.14,.01); for(let i=0;i<3;i++) p.box('gloss',[0xf0d8a0,0xf4f0e8,0xc86a7a][i],w/2-.23+i*.06,Y+.105,-.14,.045,.03,.1,.004);
    /* a lit sign board over it: colors only */ p.box('gloss',acc,0,1.98,-.24,w,.3,.05,.01).box('glow',0xfff0d4,0,1.98,-.212,w-.12,.18,.004).box('gloss',0x3a2114,0,1.98,-.208,.13,.1,.004,.02).box('gloss',0x3a2114,.085,1.985,-.208,.05,.05,.004,.02).box('steel',CHR,0,1.8,-.27,.04,.4,.02); },
  /* three barrels turning */
  slush(p,w,col,top){ cab(p,w,.6,col,top); const c=[0xd8283a,0x2a7ad8,0x4ab04a], n=3, s=w/n-.03; p.box('steel',ST,0,.98,-.08,w-.08,.15,.36,.01).box('gloss',0x3a3d40,0,.92,.16,w-.1,.025,.18,.006);
    for(let i=0;i<n;i++){ const x=(i-1)*(s+.02); p.cyl('gloss',c[i],x,1.2,-.04,s*.43,.3,{rx:Math.PI/2,s:24}).cyl('clear',0xeaf4f8,x,1.2,-.03,s*.48,.36,{rx:Math.PI/2,s:24}).cyl('gloss',WH,x,1.2,-.22,s*.49,.05,{rx:Math.PI/2,s:24}).box('gloss',WH,x,1.44,-.06,s,.06,.4,.012); for(let j=0;j<5;j++){ const a=j/5*TAU; p.box('gloss',dim(c[i],1.25),x+Math.cos(a)*s*.33,1.2+Math.sin(a)*s*.33,.114,.03,.03,.012,.004,0,0,a); }
      p.box('gloss',BLK,x,1.03,.15,.05,.09,.09,.01).box('gloss',c[i],x,1.09,.19,.04,.012,.1,.004,.5); } for(let i=0;i<8;i++) p.cyl('gloss',col,w/2-.08,.91+i*.014,.22,.042,.012,{r2:.03,s:14}); },
  /* hot dogs turning on steel rollers behind a glass guard */
  grill(p,w,col,top){ cab(p,w,.62,col,top); p.box('steel',ST,0,.96,-.02,w-.1,.11,.46,.008); for(let i=0;i<10;i++){ const z=-.2+i*.04, y=1.02+.004*i*-1; p.cyl('steel',CHR,0,y,z,.0135,w-.16,{rz:Math.PI/2,s:12}); if(i%2===0&&i<9) for(let k=0;k<Math.floor((w-.25)/.17);k++){ if(hash(i,k)<.18) continue; const x=-w/2+.2+k*.17, taq=i>5; p.cyl('gloss',taq?0xc98a3c:hash(k,i)>.5?0xb5522e:0xa04424,x,y+.022,z+.02,.0135,.13,{rz:Math.PI/2,s:12}); if(!taq) for(const e of [-1,1]) p.sph('gloss',0xa84a28,x+e*.065,y+.022,z+.02,.0135); } }
    for(const s of [-1,1]) p.box('steel',CHR,s*(w/2-.06),1.16,.0,.014,.36,.4,.004); p.box('glass',0xe6f2f4,0,1.2,.2,w-.12,.26,.008,0,-.35).box('steel',ST,0,1.35,-.04,w-.08,.03,.42,.006).box('glow',0xffc27a,0,1.332,-.04,w-.2,.006,.08);
    for(let i=0;i<Math.floor((w-.2)/.13);i++) p.box('gloss',0xe0b878,-w/2+.16+i*.13,1.39,-.04,.11,.05,.17,.02); for(const [x,c] of [[w/2-.1,0xc8322a],[w/2-.17,0xe9b82f]]) p.cyl('gloss',c,x,.97,.25,.024,.12,{s:14}).cyl('gloss',c,x,1.05,.25,.01,.04,{r2:.004,s:10}); },
  /* the register: a counter with the cashier's space and a wall of small things behind. d = +1 / -1: which way along it people line up */
  till(p,w,d,rx,col,top,acc,HC,o){ o=o||{}; const z=.6, D=.66; p.box('gloss',BLK,0,.05,z-.02,w,.1,D-.08).box('gloss',col,0,.5,z,w,.8,D-.04,.008).box('gloss',acc,0,.8,z+D/2-.014,w,.1,.014,.003).box('gloss',top,0,.945,z,w+.02,.05,D+.03,.012);
    for(const s of [-1,1]) p.box('gloss',col,s*(w/2-.02),.5,-.42,.04,1,1.36,.006).box('gloss',top,s*(w/2-.02),1.01,-.42,.07,.03,1.36,.008);
    /* behind: a paneled wall with folded bags and boxes, or shelves of batteries, chargers, cards and lighters in plain colors */
    if(o.plain){ p.box('wood',o.wood,0,1.1,-1.07,w-.1,2.1,.04,.004).box('gloss',acc,0,2.02,-1.04,w-.1,.1,.012,.003); for(const [k,y] of [[0,.95],[1,1.4]]){ p.box('wood',dim(o.wood,.8),0,y,-.95,w-.4,.03,.22,.004); for(let i=0;i<Math.floor((w-.6)/.2);i++){ const x=-(w-.6)/2+.1+i*.2, h=.16+.1*hash(i,k+3); p.box('paint',(i+k)%3?0xc9a77a:acc,x,y+.015+h/2,-.95,.14,h,.09,.003); if((i+k)%3) p.tor('paint',0xb79562,x,y+.015+h,-.905,.025,.003,0,0,0,Math.PI); } } }
    else p.box('gloss',0x3a3d42,0,1.1,-1.07,w-.1,2.1,.04,.004); if(!o.plain) for(let k=0;k<6;k++){ const y=.5+k*.29; p.box('steel',CHR,0,y,-.98,w-.12,.016,.2,.003); const n=Math.floor((w-.2)/.1); for(let i=0;i<n;i++){ const h=.1+.1*hash(i>>1,k), c=[0xe8c030,0x2a5aa8,0xd8283a,0xf0f0ec,0x3ab04a,0x2f3338,0xe07a2a][Math.floor(hash(i>>1,k+7)*7)%7]; p.box('gloss',c,(i-(n-1)/2)*.1,y+.01+h/2,-.97,.082,h,.1,.004).box('gloss',dim(c,.6),(i-(n-1)/2)*.1,y+.01+h*.55,-.919,.06,h*.25,.003); } }
    p.box('gloss',DK,0,.24,-.92,w-.1,.44,.34,.008);
    /* on the counter: the card reader, a rack of candy on its front, a case of tickets, a jar for change at a gas station */ A.reader(F_at(p,rx,.97,z+.18)); if(o.tickets) A.tips(F_at(p,rx+d*.24,.97,z+.24));
    const cx=-d*(w/2-.55), cw=.86; if(o.candy) candyRack(p,cx,cw,z+D/2,.2);
    if(o.tickets&&w>2.3) p.box('clear',0xe6eef0,-d*(w/2-.2),1.12,z+.12,.3,.3,.16,.006); if(o.tickets&&w>2.3) for(let i=0;i<4;i++) for(let k=0;k<3;k++) p.box('gloss',[0xe8c030,0xd8283a,0x3ab04a,0x8a4ab0,0x2a7ad8][(i+k*2)%5],-d*(w/2-.2)-.105+i*.07,1.02+k*.09,z+.12,.055,.075,.01);
    /* the band over it with its lights */ const y=Math.min(HC-.2,2.55); p.box('gloss',acc,0,y,z+.12,w,.28,.06,.008).box('gloss',WH,0,y-.16,z+.12,w,.03,.075,.004); for(const s of [-1,1]) p.box('gloss',acc,s*(w/2-.03),y,-.45,.05,.28,1.1,.006); for(const s of [-.3,.3]) p.box('glow',0xfff6e2,s*w,y-.18,z-.1,w*.3,.01,.12); }
};

/* ---------- the plan ---------- null = no room for a register: the plain layout stands. big = a supermarket or a store its size: checkout
   lanes across the front instead of a register at the wall (G.big says whether they fitted) */
function plan(P,R,L,HC,prof,big){ if(P.u1-P.u0<4.4||P.D<5.5) return null; const F=KT.start(), mk=(a0,b0,a1,b1,s)=>P.mark(Math.max(P.u0,a0),Math.max(P.v0,b0),Math.min(P.u1,a1),Math.min(P.v1,b1),s), BR=L.brand||null;
  const acc=BR?BR.main:KT.pick([0xb8322a,0x2a5a9a,0x2f7a4a,0xd8782a],R), col=KT.pick([0xe8e4da,0x6a6e74,0xb08a62],R), top=KT.pick([0x35332f,0xe8e3d8,0x8f8a82],R), wood=KT.pick([0x8a5a38,0xa9754a,0x6b452b,0xc49a6a],R), wide=P.u1-P.u0, gas=prof.id==='gas';
  const has=k=>prof.menu.filter(m=>m.at===k), candy=has('candy').length>0;
  const G={prof,pal:BR?[BR.main,BR.acc]:null,apron:prof.noApron?null:acc,hat:null,cv:1e9,a:0,b:0,F,seats:[],st:{},takes:[],staff:[],solo:true,lineMax:3,acc,shirt:acc,wood}, none=()=>{};
  const loc=(q,x,z)=>[q.u+x*Math.cos(q.turn)+z*Math.sin(q.turn),q.v+x*Math.sin(q.turn)-z*Math.cos(q.turn)];
  const zone=(q,x0,z0,x1,z1,s)=>{ const e=loc(q,x0,z0), f=loc(q,x1,z1); mk(Math.min(e[0],f[0]),Math.min(e[1],f[1]),Math.max(e[0],f[0]),Math.max(e[1],f[1]),s); }, block=(q,x0,z0,x1,z1)=>{ const e=loc(q,x0,z0), f=loc(q,x1,z1); P.block(Math.min(e[0],f[0]),Math.min(e[1],f[1]),Math.max(e[0],f[0]),Math.max(e[1],f[1])); };
  G.put=(k,a,b,at)=>G.takes.push({k,a,b,at});
  let q=null, w=0, d=1, rx=0;
  if(big&&P.D>14&&wide>14){ const PIT=3, S=[]; for(let u=P.u0+.8;u+PIT<=P.u1-.8;){ if(P.free(u,2.1,u+PIT,6)){ S.push(u); u+=PIT; } else u+=P.c; } S.sort((a,b)=>Math.abs(a+PIT/2)-Math.abs(b+PIT/2));
    const T=S.slice(0,Math.min(8,Math.max(2,Math.floor(wide/8)))); if(T.length){ w=2.5; rx=-.1; T.forEach((u,i)=>{ const l={u:u+.75,v:4.25,turn:Math.PI/2}; PIECE.lane(F.at(l.u,l.v,0,l.turn),w,rx,col,top,acc,{candy,open:!i}); { const s=loc(l,rx-.42,.42); A.register(F.at(s[0],s[1],.91,l.turn+Math.PI),acc); }
        zone(l,-w/2-.1,-.7,w/2+.1,1.1,2); zone(l,-w/2-.1,1.12,w/2+.1,2.2,3); block(l,-w/2,.29,w/2,.91); block(l,-w/2+.25,-.65,w/2-.05,-.59); if(!i) q=l; }); G.big=true; G.front=7.7; zone(q,w/2,1.12,w/2+1.9,2.3,3);
      /* the self-checkout sections: the next free slots along the front, stations side by side, their fronts to the shoppers; on the far side of the staffed lanes */
      const rest=S.filter(u=>!T.includes(u)).slice(0,Math.min(12,Math.max(0,Math.floor(wide/6)))); rest.forEach((u,i)=>{ const l={u:u+.75,v:4.25,turn:Math.PI/2}; PIECE.selfco(F.at(l.u,l.v,0,l.turn),{open:i%3!==1,no:'S-'+(101+i),hc:HC,cam:i%2===0,rack:i===0}); zone(l,-1.55,-.5,1.25,.5,2); zone(l,-1.55,.52,1.25,1.5,3); block(l,-1.5,-.4,1.15,.4); }); } }
  if(!q){ for(const [l,k] of [[3,2.2],[2.5,2.2],[2.1,2.2]]) if(!q&&wide>k+2.2){ w=l; q=wallStand(P,F,P.D+.6,mk,l,k,2.7,none); } if(!q) return null;
    d=Math.sign(Math.sin(q.turn)); rx=d*.12; PIECE.till(F.at(q.u,q.v,0,q.turn),w,d,rx,col,top,acc,HC,{plain:prof.till==='plain',wood,candy,tickets:gas}); { const s=loc(q,rx-d*(w>2.3?.95:.72),.42); A.register(F.at(s[0],s[1],.97,q.turn+Math.PI+d*.6),acc); } }   /* to one side, so you and the cashier see each other */
  const C0=(x,z,y)=>loc(q,x,z).concat(y==null?[]:[y]), Y=G.big?.922:.972;
  G.reg=C0(rx,.93); G.cashAt=C0(rx,G.big?-.05:-.12); G.pile=[0,1,2,3,4,5,6,7].map(i=>C0(d*(.42+(i%4)*.2)*Math.min(1,w/2.6),(G.big?.48:.42)+(i>>2)*.24,Y)); G.bagAt=C0(rx-d*(G.big?.75:.42),.62,Y);
  /* the line: along the counter and on into the room */
  G.queue=[0,1,2,3].map(i=>C0(rx+d*i*.85,G.big?1.6:1.72)); if(!G.big){ const e=C0(-d*w/2,1.1), f=C0(rx+d*3,2.15); mk(Math.min(e[0],f[0]),Math.min(e[1],f[1]),Math.max(e[0],f[0]),Math.min(P.D-1.6,Math.max(e[1],f[1])),3); }
  if(candy){ const s=G.big?1:-d; G.put('candy',C0(s*(w/2-.12),1.12),C0(s*(w/2-.98),1.12),C0(s*(w/2-.55),1.75)); }
  /* what stands along the side walls: the machines of a gas station, the coffee first; elsewhere what is set out on a display */
  const stand=(k,len,dep,pv,f)=>{ const s=wallStand(P,F,P.D+.15,mk,len,dep,pv,f); if(!s) return null; const z=dep/2, a=loc(s,-len/2+.1,z), b=loc(s,len/2-.1,z), at=loc(s,0,z+.5), e=loc(s,-len/2,z), g=loc(s,len/2,z+.8); mk(Math.min(e[0],g[0]),Math.min(e[1],g[1]),Math.max(e[0],g[0]),Math.max(e[1],g[1]),3); G.put(k,a,b,at); return s; };
  const FP=window.SHOPFAST&&SHOPFAST.PIECE, m=P.D*.5;
  if(gas){ stand('coffee',2.6,.66,m,p=>PIECE.coffee(p,2.56,col,top,acc))||stand('coffee',1.9,.66,m,p=>PIECE.coffee(p,1.86,col,top,acc));
    if(FP) stand('fountain',1.36,.66,m+1,p=>FP.fountain(p,acc,top)); stand('grill',1.2,.66,m-1,p=>PIECE.grill(p,1.16,col,top)); stand('slush',1.1,.64,m+2,p=>PIECE.slush(p,1.06,col,top)); stand('bakery',1.0,.76,m,p=>A.pastry(p,.96,0xa57a50)); }
  const D=has('case'); if(D.length){ const n=G.big?3:P.D>9?2:1; let k=0; for(let i=0;i<n;i++){ const pv=3+i*(G.big?6:2.6), f=l=>p=>PIECE.display(p,l,D.slice(i%D.length).concat(D.slice(0,i%D.length)),wood,acc,{glass:prof.glass}); if(stand('case',1.9,.48,pv,f(1.86))||stand('case',1.3,.48,pv,f(1.26))) k++; } G.cases=k; }
  if(G.big){ const l=loc(q,-(w/2+.42),.6); A.bin(F.at(l[0],l[1],0,q.turn+Math.PI),0x6a6e74); P.block(l[0]-.23,l[1]-.23,l[0]+.23,l[1]+.23); const s=loc(q,-(w/2+.42),1.4); G.bin=[s[0],s[1],l[0],l[1]]; }
  else { const s=wallStand(P,F,P.D+.6,mk,.5,.5,1.2,p=>A.bin(p,0x6a6e74)); if(s) G.bin=[s.u+(s.s==='l'?.62:-.62),s.v,s.u,s.v]; }
  P.snug=P.c>.4?.4:.27;   /* the coolers and shelves that follow may stand against a wall that runs a little askew */
  P.shop=G; return G; }

/* ---------- in the hand ---------- */
/* a package off the shelf, whole. The label faces you */
function good(it){ const m=it.m, g=new THREE.Group(), U=g.userData; U.item=it;
  if(m.g&&window.GOODS&&GOODS.has(m.g)){ const o=GOODS.one(m.g), k=m.k||1, me=new THREE.Mesh(o.g.clone().scale(k,k,k),GOODS.heldMat()), h=o.h*k; me.renderOrder=5; me.name='shop-goods'; g.add(me); U.r=Math.min(.05,Math.max(.018,Math.min(o.w,o.d)*k/2)); U.gy=h*(h>.2?.42:.5); U.top=h+.004; U.w=o.w*k; U.d=o.d*k; U.h=h; return g; }
  const F=SHOPFIT.Fit(), p=F.at(0,0,0,0), c=m.food; if(window.SHOPWARES&&SHOPWARES.draw(p,it,U)){ done(F,g); return g; }
  if(m.wrap==='can'){ U.r=.029; U.gy=.075; U.top=.158; U.w=U.d=.058; U.h=.157; p.cyl('steel',CHR,0,.004,0,.024,.008,{r2:.028,s:24}).cyl('gloss',c,0,.076,0,.0285,.136,{s:26}).cyl('gloss',m.col,0,.085,0,.0288,.05,{s:26}).cyl('gloss',WH,0,.117,0,.0288,.005,{s:26}).cyl('steel',CHR,0,.149,0,.0285,.01,{r2:.025,s:24}).box('steel',0xaeb4b8,0,.1555,-.006,.012,.002,.02,.001); }
  else if(m.wrap==='bar'){ const L=Math.max(.25,it.left); U.r=.016; U.gy=.05; U.top=.15*L+.01; U.w=.042; U.d=.018; U.h=.15; p.box('gloss',c,0,.068,0,.04,.12,.016,.006).box('gloss',0xf6ecd0,0,.07,.0083,.026,.075,.001).box('gloss',dim(c,.6),0,.07,.0088,.018,.05,.001).box('gloss',dim(c,1.15),0,.004,0,.044,.012,.002); if(it.left>.95) p.box('gloss',dim(c,1.15),0,.134,0,.044,.012,.002); else p.box('gloss',0x4a2616,0,.12+.03*L,0,.033,.05*L,.012,.003); }
  else if(m.wrap==='gum'){ U.r=.014; U.gy=.036; U.top=.076; U.w=.03; U.d=.014; U.h=.075; p.box('gloss',c,0,.036,0,.028,.072,.012,.002).box('gloss',WH,0,.04,.0063,.02,.034,.001).box('steel',0xdfe3e6,0,.073,0,.025,.006,.009,.001); }
  else { U.r=.014; U.gy=.03; U.top=.066; U.w=.06; U.d=.02; U.h=.064; p.box('steel',0xdfe4e8,0,.032,0,.058,.062,.018,.006).box('gloss',c,0,.032,.0094,.044,.044,.001,.0004).cyl('gloss',WH,0,.032,.0102,.013,.001,{rx:Math.PI/2,s:20}); }
  done(F,g); return g; }
/* a hand basket, what you took standing in it */
function basket(its){ const g=new THREE.Group(), F=SHOPFIT.Fit(), p=F.at(0,0,0,0), U=g.userData, w=.4, d=.27, h=.2, c=(its.find(i=>i.pal)||{pal:[0xb8322a]}).pal[0]; U.r=.013; U.gy=.36; U.top=.24; U.hang=true; U.its=its;
  p.box('gloss',c,0,.006,0,w-.05,.012,d-.05,.004).box('gloss',c,0,h,d/2,w,.022,.014,.005).box('gloss',c,0,h,-d/2,w,.022,.014,.005); for(const s of [-1,1]) p.box('gloss',c,s*w/2,h,0,.014,.022,d,.005);
  for(const y of [.05,.1,.15]){ const k=.93+.07*y/h; for(const s of [-1,1]) p.box('gloss',c,0,y,s*d/2*k,w*k,.012,.006).box('gloss',c,s*w/2*k,y,0,.006,.012,d*k); }
  for(let i=0;i<=8;i++) for(const s of [-1,1]) p.box('gloss',c,(i/8-.5)*w*.95,h/2,s*d/2*.965,.008,h,.006,0,s*.05); for(let i=0;i<=5;i++) for(const s of [-1,1]) p.box('gloss',c,s*w/2*.965,h/2,(i/5-.5)*d*.93,.006,h,.008,0,0,0,-s*.07);
  for(const s of [-1,1]) p.cyl('steel',CHR,s*(w/2-.045),.28,0,.004,.17,{s:8,rz:s*.55}); p.cyl('gloss',DK,0,.36,0,.0125,.22,{s:12,rz:Math.PI/2});
  done(F,g); its.slice(0,8).forEach((it,i)=>{ const m=SHOPFIT.item(it), M=m.userData, k=Math.min(1,.17/(M.w||.1),.24/(M.h||M.top||.1)); m.scale.setScalar(k); m.position.set((i%4-1.5)*.088,.012,i<4?-.055:.055); m.rotation.y=(hash(i,3)-.5)*.5; g.add(m); }); return g; }
window.SHOPSHELF={plan,good,basket,PIECE};
})();
