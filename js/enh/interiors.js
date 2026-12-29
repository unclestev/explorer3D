/* Business interiors (owner 2026-12-03: "make building interiors have color and features appropriate for the business type
   when you enter"; plan: docs/interiors-plan.md). Which business a building is comes from the map's own business points
   (OpenMapTiles `poi` class / subclass / name), so it works anywhere the map covers; js/enh/buildings.js puts the points that
   stand in a footprint on its walk-in record as `rec.biz` (ROOFS.bizOf, filled by walk.js when the room is built). A known chain brings its own colors (js/enh/bizcolors.js, owner 2026-12-23); never logos or lettering.
   Phase 1 (this file now): the business type and its look — floor, walls, ceiling and ceiling height — which js/enh/walk.js
   roomLook paints with its own canvas textures. Furniture (counters, tables, aisles…) comes in later phases.
   Surfaces: js/enh/finish.js (what each part is made of). Goods on shelves: js/enh/goods.js (K.row, K.bay).
   window.INTERIOR = {type(rec), look(rec, R), TYPES} */
(()=>{
'use strict';

/* a look: floors / walls / ceils are lists to pick one from (seeded per building in walk.js);
   each entry is [texture, tint, a, b] with walk.js texture names (planks, carpet, ctile, vct, concrete, drywall, stipple, block,
   metal, deck, rubber, wains); 'drop' = the dropped tile ceiling. HC = [lowest, highest, metres below the roof] */
const DRY=c=>['drywall',c], WAIN=(up,lo)=>['wains','#ffffff',up,lo], DROP=['drop'];
const T={
  /* Dining */
  restaurant:{fam:'dining',label:'Restaurant',HC:[2.8,3.6,.5],
    floors:[['planks','#9a6a42'],['planks','#6e4a30'],['ctile','#8a5a44'],['ctile','#b9a58a']],
    walls:[WAIN('#efe2c8','#6b4a35'),WAIN('#e8d8c0','#7a2e2a'),WAIN('#dfe5d6','#40553f'),DRY('#e6cfa8'),DRY('#d9b99b')],
    ceils:[DROP,['deck','#3a3734'],DRY('#efe7d8')]},
  fast_food:{fam:'dining',label:'Fast food',HC:[2.8,3.4,.5],
    floors:[['ctile','#b0412e'],['ctile','#c9c2b6'],['vct','#ffffff','chk'],['ctile','#8f8a83']],
    walls:[DRY('#f2e6c9'),DRY('#e9eef0'),WAIN('#f4efe4','#c2402c'),WAIN('#f1f1ee','#2f5f8a'),WAIN('#f3ecd9','#d69a1f')],
    ceils:[DROP]},
  cafe:{fam:'dining',label:'Café',HC:[2.8,3.6,.5],
    floors:[['planks','#b98a5c'],['planks','#7a5236'],['ctile','#d8d2c6'],['concrete','#bdb8ae']],
    walls:[DRY('#efe6d6'),DRY('#d9cbb4'),WAIN('#f3ede2','#5b4636'),DRY('#c9d3c2'),['block','#ffffff','#e8e2d6','#e8e2d6']],
    ceils:[DROP,['deck','#2f2d2b'],DRY('#f4efe6')]},
  /* ice cream parlour (owner 2026-12-11): pastel walls with a pink or mint wainscot, a checkerboard or soft floor, a dipping cabinet of
     flavour tubs under glass with cones, a register and menu boards, a striped awning over the counter, small round tables and
     pastel booths. No brand colours or lettering. */
  icecream:{fam:'dining',label:'Ice cream shop',HC:[2.8,3.4,.5],
    floors:[['vct','#ffffff','chk'],['ctile','#f6e9ee'],['planks','#d9c3a0'],['vct','#f4f0e6','chk']],
    walls:[WAIN('#fdeef2','#f0a8bf'),WAIN('#eefaf6','#8fd0bf'),WAIN('#fff6dc','#e8a3b8'),WAIN('#f1f6fd','#9cc3ea'),DRY('#fde6ee')],
    ceils:[DROP,DRY('#fff8f2')]},
  bar:{fam:'dining',label:'Bar',HC:[2.8,3.6,.4],
    floors:[['planks','#5a3a24'],['planks','#3f2a1c'],['concrete','#8c8680']],
    walls:[WAIN('#8a3a2c','#3a2417'),WAIN('#2f4a3a','#3a2417'),DRY('#6b4a35'),DRY('#4a4f57')],
    ceils:[['deck','#2a2826'],DRY('#3a3632')]},
  /* Aisles */
  grocery:{fam:'aisles',label:'Grocery',HC:[3.4,5,1],
    floors:[['vct','#ffffff','spk']],   /* white tile (owner 2026-12-12) */
    walls:[DRY('#eef0ea'),DRY('#e6e8e2'),DRY('#f2eee2')],ceils:[DROP,['deck','#dcdcdc']]},
  pharmacy:{fam:'aisles',label:'Pharmacy',HC:[3,4.2,.8],
    floors:[['vct','#ffffff','spk'],['vct','#e8eef2','spk']],walls:[DRY('#f4f5f6'),DRY('#e6eef4')],ceils:[DROP]},
  hardware:{fam:'aisles',label:'Hardware',HC:[3.6,6,1],
    floors:[['concrete','#cfcfca'],['concrete','#bdbab2']],walls:[['metal','#cfd3d6'],DRY('#e8e6e0')],ceils:[['deck','#d8d8d8']]},
  books:{fam:'aisles',label:'Books & media',HC:[2.8,3.6,.5],
    floors:[['carpet','#7d6b5a'],['carpet','#5f6b77'],['planks','#a77d54']],walls:[DRY('#ece4d4'),DRY('#dfe3e6')],ceils:[DROP]},
  /* Showroom */
  clothing:{fam:'showroom',label:'Clothing',HC:[3,4,.6],
    floors:[['planks','#c9b08a'],['ctile','#e4e0d8'],['concrete','#c8c4bc']],walls:[DRY('#f6f5f2'),DRY('#ece7df'),DRY('#e3e6ea')],ceils:[DROP,DRY('#f7f6f2')]},
  jewelry:{fam:'showroom',label:'Jewellery & optician',HC:[2.8,3.4,.5],
    floors:[['carpet','#5a5f6e'],['carpet','#6e5a5a'],['ctile','#e6e2da']],walls:[DRY('#efe9df'),DRY('#e6e2ee')],ceils:[DRY('#f7f6f2')]},
  furniture:{fam:'showroom',label:'Furniture',HC:[3.2,4.5,.8],
    floors:[['carpet','#b8ad9b'],['planks','#b08a60'],['concrete','#c8c4bc']],walls:[DRY('#f1ece2'),DRY('#e5e0d6')],ceils:[DROP,['deck','#e0e0e0']]},
  florist:{fam:'showroom',label:'Florist',HC:[2.8,3.4,.5],
    floors:[['concrete','#bfbab0'],['ctile','#d8cfc0']],walls:[DRY('#eef2e8'),DRY('#f4efe6')],ceils:[DROP]},
  bicycle:{fam:'showroom',label:'Bike shop',HC:[3,4,.6],
    floors:[['concrete','#bdbab2'],['rubber','#4a4a4a']],walls:[DRY('#eceae4'),['block','#ffffff','#e6e6e2','#e6e6e2']],ceils:[['deck','#dcdcdc']]},
  car:{fam:'showroom',label:'Car dealer',HC:[4,6,1],
    floors:[['ctile','#e8e6e2'],['ctile','#cfd2d6'],['ctile','#9a9ea3']],walls:[DRY('#f4f4f2'),DRY('#e8ebee')],ceils:[DRY('#f7f7f5'),DROP]},
  shop:{fam:'showroom',label:'Shop',HC:[2.8,3.6,.5],
    floors:[['vct','#ffffff','chk'],['vct','#efe4cc','spk'],['concrete','#d0d0cc'],['planks','#dcc7a6']],
    walls:[DRY('#f3f1ec'),DRY('#e3e5e6'),DRY('#ece2cf'),DRY('#dbe6ef')],ceils:[DROP]},
  /* Service counter */
  bank:{fam:'counter',label:'Bank',HC:[3,4.2,.6],
    floors:[['carpet','#5f6b77'],['carpet','#6e675c'],['ctile','#d8d2c6']],walls:[WAIN('#efeae0','#6b5a48'),DRY('#e8e4da'),DRY('#dfe4e8')],ceils:[DROP]},
  post:{fam:'counter',label:'Post office',HC:[3,4,.6],
    floors:[['vct','#ffffff','spk'],['ctile','#b8b4ac']],walls:[DRY('#eef0f2'),DRY('#e9e6df')],ceils:[DROP]},
  medical:{fam:'counter',label:'Clinic',HC:[2.7,3.2,.5],
    floors:[['vct','#ffffff','spk'],['vct','#e8eef2','spk'],['planks','#c4ad8c']],walls:[DRY('#f2f4f5'),DRY('#e4eef0'),DRY('#eef0e6')],ceils:[DROP]},
  salon:{fam:'counter',label:'Salon',HC:[2.7,3.4,.5],
    floors:[['ctile','#2f2f31'],['ctile','#e8e4de'],['planks','#b89c7c']],walls:[DRY('#f4efea'),DRY('#e9dfe4'),DRY('#dfe7e4')],ceils:[DROP,DRY('#f7f6f2')]},
  barber:{fam:'counter',label:'Barber shop',HC:[2.7,3.3,.5],
    floors:[['vct','#ffffff','chk'],['ctile','#2f2f31'],['planks','#6e4a30']],walls:[WAIN('#efe7d6','#2f4a3a'),WAIN('#e9e4da','#6b2a2a'),WAIN('#ece4d2','#27384f'),DRY('#e6dccb')],ceils:[DROP]},
  gas:{fam:'aisles',label:'Gas station',HC:[2.8,3.2,.5],
    floors:[['vct','#ffffff','chk'],['vct','#e6e6e2','spk'],['ctile','#b9b6ae']],walls:[WAIN('#f3efe4','#8a2f2f'),WAIN('#eef0f2','#2f4f7a'),DRY('#f4f3ec')],ceils:[DROP]},
  carwash:{fam:'carwash',label:'Car wash',HC:[4.2,5.2,.5],
    floors:[['concrete','#a9aaa8'],['concrete','#9ea1a3']],walls:[['block','#ffffff','#dfe6ea','#7f9db5'],['block','#ffffff','#e6ece8','#6a8f84']],ceils:[['deck','#cfd3d6']]},
  proshop:{fam:'counter',label:'Golf pro shop',HC:[3,4.2,.8],
    floors:[['planks','#a77d54'],['carpet','#3f5f4a'],['ctile','#d8d2c4']],walls:[WAIN('#f1ece0','#1f5f3f'),WAIN('#eceae0','#14532d')],ceils:[DROP]},
  laundry:{fam:'counter',label:'Laundromat',HC:[2.7,3.4,.5],
    floors:[['vct','#ffffff','spk'],['ctile','#c9c6bf']],walls:[DRY('#eaf1f6'),DRY('#f3efe2')],ceils:[DROP]},
  /* Rows */
  worship:{fam:'rows',label:'Place of worship',HC:[4,8,.8],
    floors:[['carpet','#7a2f33'],['carpet','#3e4f73'],['planks','#9a6a42']],walls:[DRY('#f2ece0'),DRY('#ece6da'),WAIN('#f2ece0','#7a5a3c')],ceils:[DRY('#f7f4ee'),['deck','#c9b89c']]},
  cinema:{fam:'rows',label:'Cinema',HC:[3.4,5,.8],
    floors:[['carpet','#3a2a4a'],['carpet','#5a2228']],walls:[DRY('#3a3240'),DRY('#4a2a2e')],ceils:[['deck','#1e1c22']]},
  library:{fam:'rows',label:'Library',HC:[3,4.2,.6],
    floors:[['carpet','#5f6b77'],['carpet','#6b5f52']],walls:[DRY('#efe9de'),DRY('#e2e6e8')],ceils:[DROP]},
  bowling:{fam:'bowling',label:'Bowling alley',HC:[3.6,5,1],
    floors:[['carpet','#2c2350'],['carpet','#1f2c55'],['carpet','#43224a']],walls:[DRY('#2a2f4a'),DRY('#3a2440'),DRY('#23384a')],ceils:[['deck','#1b1a22']]},
  /* Open floor */
  gym:{fam:'open',label:'Fitness',HC:[3.2,5,.8],
    floors:[['rubber','#3a3a3a'],['rubber','#2e3440']],walls:[DRY('#e9eaec'),DRY('#30343a'),['block','#ffffff','#e6e6e2','#4a4f57']],ceils:[['deck','#2a2a2a'],['deck','#d8d8d8']]},
  childcare:{fam:'open',label:'Childcare',HC:[2.6,3.2,.5],
    floors:[['vct','#ffffff','chk'],['carpet','#5b88b5'],['vct','#f2e6c0','spk']],walls:[WAIN('#fbf4dc','#7fb0d8'),WAIN('#f6f6ee','#9cc98a'),DRY('#fde9c8')],ceils:[DROP]},
  civic:{fam:'open',label:'Civic',HC:[3,4.2,.6],
    floors:[['vct','#ffffff','spk'],['ctile','#b8b4ac'],['carpet','#6e675c']],walls:[['block','#ffffff','#efeae0','#b8a88c'],DRY('#ece8de')],ceils:[DROP]},
  hotel:{fam:'open',label:'Hotel lobby',HC:[3,4.5,.6],
    floors:[['ctile','#d8cfc0'],['carpet','#6a5a4a'],['planks','#8a6040']],walls:[WAIN('#efe6d6','#5a4434'),DRY('#e6dccb')],ceils:[DRY('#f6f2ea'),DROP]},
  auto:{fam:'open',label:'Auto service',HC:[4,5.5,.6],
    floors:[['concrete','#c4c2bc'],['concrete','#9a9890']],walls:[['block','#ffffff','#e8e8e4','#9aa0a6'],['metal','#d8d0bf']],ceils:[['deck','#dcdcdc']]},
  /* a school's classroom wings (only Traughber's, js/enh/traughber.js: real school map points keep the plain school rooms) */
  schoolrooms:{fam:'open',label:'School',HC:[3,3.4,.4],
    floors:[['vct','#ffffff','spk'],['vct','#ffffff','chk']],walls:[['block','#ffffff','#efe7cf','#c8b58d'],['block','#ffffff','#e9eef0','#7f9db5']],ceils:[DROP]},
  office:{fam:'open',label:'Office',HC:[2.8,3.2,.5],
    floors:[['ctile','#9aa0a6'],['ctile','#7b8794'],['ctile','#a39d92'],['ctile','#6a6e73']],walls:[DRY('#f4f3f0'),DRY('#e6e8ea'),DRY('#eee9df')],ceils:[DROP]}
};

/* OpenMapTiles poi class and subclass -> type. Subclass is checked first (it's the more exact one), then class. */
const SUB={
  carwash:'carwash',proshop:'proshop',restaurant:'restaurant',food_court:'restaurant',fast_food:'fast_food',cafe:'cafe',coffee:'cafe',ice_cream:'icecream',gelato:'icecream',frozen_yogurt:'icecream',bakery:'cafe',confectionery:'cafe',pastry:'cafe',
  bar:'bar',pub:'bar',biergarten:'bar',nightclub:'bar',
  supermarket:'grocery',grocery:'grocery',convenience:'grocery',greengrocer:'grocery',butcher:'grocery',deli:'grocery',alcohol:'grocery',beverages:'grocery',wine:'grocery',variety_store:'grocery',general:'grocery',fuel:'grocery',pet:'grocery',wholesale:'grocery',marketplace:'grocery',
  pharmacy:'pharmacy',chemist:'pharmacy',
  hardware:'hardware',doityourself:'hardware',trade:'hardware',garden_centre:'hardware',paint:'hardware',car_parts:'hardware',
  books:'books',music:'books',electronics:'books',mobile_phone:'books',computer:'books',video_games:'books',stationery:'books',gift:'books',toys:'books',games:'books',musical_instrument:'books',copyshop:'books',antiques:'books',
  clothes:'clothing',shoes:'clothing',fashion:'clothing',boutique:'clothing',department_store:'clothing',sports:'clothing',outdoor:'clothing',bag:'clothing',second_hand:'clothing',charity:'clothing',
  jewelry:'jewelry',optician:'jewelry',watches:'jewelry',cosmetics:'jewelry',perfumery:'jewelry',
  furniture:'furniture',interior_decoration:'furniture',bed:'furniture',kitchen:'furniture',carpet:'furniture',appliance:'furniture',
  florist:'florist',bicycle:'bicycle',car:'car',motorcycle:'car',
  bank:'bank',insurance:'bank',estate_agent:'bank',travel_agency:'bank',money_lender:'bank',bureau_de_change:'bank',
  post_office:'post',
  doctors:'medical',dentist:'medical',clinic:'medical',veterinary:'medical',hospital:'medical',physiotherapist:'medical',
  hairdresser:'salon',beauty:'salon',massage:'salon',tattoo:'salon',
  laundry:'laundry',dry_cleaning:'laundry',
  place_of_worship:'worship',cinema:'cinema',theatre:'cinema',library:'library',
  fitness_centre:'gym',sports_centre:'gym',yoga:'gym',
  childcare:'childcare',kindergarten:'childcare',
  bowling_alley:'bowling',
  community_centre:'civic',townhall:'civic',courthouse:'civic',fire_station:'civic',police:'civic',social_facility:'civic',public_building:'civic',museum:'civic',
  hotel:'hotel',motel:'hotel',hostel:'hotel',guest_house:'hotel',
  car_repair:'auto',car_wash:'auto',tyres:'auto',
  office:'office',company:'office',government:'office',schoolrooms:'schoolrooms'
};
const CLS={carwash:'carwash',bowling_alley:'bowling',barber:'barber',restaurant:'restaurant',fast_food:'fast_food',cafe:'cafe',ice_cream:'icecream',bakery:'cafe',bar:'bar',beer:'bar',
  grocery:'grocery',alcohol_shop:'grocery',pharmacy:'pharmacy',hardware:'hardware',books:'books',music:'books',electronics:'books',mobile_phone:'books',
  clothing_store:'clothing',department_store:'clothing',shoe_shop:'clothing',jewelry:'jewelry',optician:'jewelry',furniture:'furniture',florist:'florist',
  bicycle:'bicycle',car:'car',bank:'bank',insurance:'bank',real_estate:'bank',travel_agent:'bank',post:'post',
  doctors:'medical',dentist:'medical',clinic:'medical',hospital:'medical',veterinary:'medical',hairdresser:'salon',beauty:'salon',laundry:'laundry',
  place_of_worship:'worship',cinema:'cinema',theatre:'cinema',library:'library',fitness_centre:'gym',gym:'gym',
  childcare:'childcare',kindergarten:'childcare',community_centre:'civic',town_hall:'civic',courthouse:'civic',fire_station:'civic',police:'civic',social_facility:'civic',
  lodging:'hotel',hotel:'hotel',motel:'hotel',fuel:'grocery',yoga:'gym',museum:'civic',car_repair:'auto',car_wash:'auto',office:'office',shop:'shop'};
/* points that stand in or by a building but aren't what it is */
const NOT=new Set(['charging_station','atm','vending_machine','parking','bicycle_parking','post_box','telephone','artwork','board','information','bench','shelter','toilets','fountain']);
/* the shop's own name or kind refines the type: a barber is a salon of its own look, a fuel point is a gas station (not a grocery) */
const typeOf=b=>{ if(!b||NOT.has(b.sub)) return null; const t=SUB[b.sub]||CLS[b.cls]||null;
  if(t==='salon'&&/barber/i.test(b.name||'')) return 'barber';
  if(t==='restaurant'&&window.SHOPCORE&&SHOPCORE.quick(b.name)) return 'fast_food';   /* you order at the counter there */
  if(t==='grocery'&&(b.sub==='fuel'||b.cls==='fuel')) return 'gas';
  return t; };

/* the business a walk-in record is: of the points in it, the one nearest the door you came in by (or are standing at)
   — except in a big building (over 2500 m2), where a supermarket, hardware, department or furniture store is the building and
   the sushi bar or dry cleaner points inside it are only counters in it (the Yorkville Jewel-Osco has three). */
const ANCHOR=new Set(['grocery','hardware','clothing','furniture','car']);
function pick(rec,at){ const L=((rec&&rec.biz)||[]).filter(b=>typeOf(b)); if(!L.length) return null;
  const A=(rec&&rec.area)||0, an=A>2500?L.filter(b=>ANCHOR.has(typeOf(b))):[], C=an.length?an:L; let best=null, bd=1e9;
  for(const b of C){ const d=at?Math.hypot(b.x-at[0],b.y-at[1]):0; if(d<bd){ bd=d; best=b; } } return best; }
function type(rec,at){ const b=pick(rec,at); if(!b) return null; const t=typeOf(b); return {type:t,fam:T[t].fam,label:T[t].label,name:b.name||'',cls:b.cls,sub:b.sub}; }
// the look for walk.js roomLook: one floor, wall and ceiling, picked with the building's own seeded random R
function look(rec,R,at){ const ty=type(rec,at); if(!ty) return null; const D=T[ty.type], pk=a=>a[Math.floor(R()*a.length)%a.length], H=(rec&&rec.h)||3;
  const o={type:ty.type,fam:ty.fam,label:ty.label,name:ty.name,sub:ty.sub,cls:ty.cls,floor:pk(D.floors),wall:pk(D.walls),ceil:pk(D.ceils),HC:Math.max(D.HC[0],Math.min(D.HC[1],H-D.HC[2]))};
  /* a known chain: its color as the wainscot where the room has painted walls you see up close, and on counters, seats and aprons (brandUp) */
  const b=window.BIZCOLORS&&BIZCOLORS.of(ty.name,ty.type); if(b){ o.brand=b; if(/^(dining|counter)$/.test(ty.fam)||ty.type==='gas'||ty.type==='gym') o.wall=WAIN(ty.type==='bar'?'#d8cdbb':'#f3eee4',hex6(b.main)); }
  return o; }
const hex6=n=>'#'+n.toString(16).padStart(6,'0');
/* the chain's colors on a set's parts: main on the first, second color on the other */
const brandUp=(S,b,main,acc)=>{ if(!b) return S; for(const [l,c] of [[main,b.main],[acc,b.acc]]) for(const k of (l||'').split(' ')) if(S[k]&&S[k].color) S[k].color.setHex(c); return S; };

/* ===================================================================================================================
   Phase 2: furniture (owner 2026-12-03). Everything is laid out in the frame of the door you came in by: u runs across the
   room (to your right as you walk in), v runs in from the door. The room's outline is cut into 0.25 m cells; a cell knows
   whether it's inside, how far it is from the nearest wall, and whether something already stands there. Each piece is put
   where all its cells are free, so it works on any outline (L-shapes, angled walls), and the way in from every door is kept
   clear. Picks are seeded from the building, so a room is laid out the same on every visit; repeated parts match (one chair
   style, one table finish per room). Each prop type is one InstancedMesh per material: a busy restaurant is ~15 draw calls.
   ⚙️ A/V → Furnishings (ydFurnish) turns it off: plain rooms as in phase 1. */
const furnishOn=()=>{ try{ return localStorage.getItem('ydFurnish')!=='off'; }catch(e){ return true; } };
const seedOf=k=>{ let h=2166136261; k=String(k); for(let i=0;i<k.length;i++){ h^=k.charCodeAt(i); h=Math.imul(h,16777619); } return h>>>0; };
const prng=s=>()=>{ s=(s+0x6D2B79F5)|0; let t=Math.imul(s^(s>>>15),1|s); t=(t+Math.imul(t^(t>>>7),61|t))^t; return ((t^(t>>>14))>>>0)/4294967296; };
const pk=(a,R)=>a[Math.floor(R()*a.length)%a.length];
const inPoly=(p,x,y)=>{ let c=false; for(let i=0,j=p.length-1;i<p.length;j=i++){ const a=p[i],b=p[j]; if(((a[1]>y)!==(b[1]>y))&&(x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])) c=!c; } return c; };
const segD=(x,y,a,b)=>{ const dx=b[0]-a[0], dy=b[1]-a[1], L2=dx*dx+dy*dy||1e-9, t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/L2)); return Math.hypot(a[0]+dx*t-x,a[1]+dy*t-y); };

/* the plan of one room */
function Plan(rec,at){
  const p=rec.p, ds=rec.planDoors||rec.doors||[];
  let d=null, bd=1e9; for(const q of ds){ const mx=(q.x0+q.x1)/2, my=(q.y0+q.y1)/2, dd=at?Math.hypot(mx-at[0],my-at[1]):0; if(dd<bd){ bd=dd; d=q; } }
  let O, F;
  if(d){ O=[(d.x0+d.x1)/2,(d.y0+d.y1)/2]; F=[-d.nx,-d.ny]; }
  else { let bi=0, bl=0; for(let i=0;i<p.length;i++){ const a=p[i], b=p[(i+1)%p.length], L=Math.hypot(b[0]-a[0],b[1]-a[1]); if(L>bl){ bl=L; bi=i; } }
    const a=p[bi], b=p[(bi+1)%p.length], ux=(b[0]-a[0])/bl, uy=(b[1]-a[1])/bl; O=[(a[0]+b[0])/2,(a[1]+b[1])/2]; F=[-uy,ux]; if(!inPoly(p,O[0]+F[0]*.5,O[1]+F[1]*.5)) F=[uy,-ux]; }
  const Rt=[F[1],-F[0]];
  const P={rec,O,F,Rt,obs:[],door:d};
  P.xy=(u,v)=>[O[0]+Rt[0]*u+F[0]*v, O[1]+Rt[1]*u+F[1]*v];
  P.uv=(x,y)=>{ const dx=x-O[0], dy=y-O[1]; return [dx*Rt[0]+dy*Rt[1], dx*F[0]+dy*F[1]]; };
  const q=p.map(a=>P.uv(a[0],a[1])); P.q=q;
  let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9; for(const a of q){ u0=Math.min(u0,a[0]); u1=Math.max(u1,a[0]); v0=Math.min(v0,a[1]); v1=Math.max(v1,a[1]); }
  const c=((rec.area||(u1-u0)*(v1-v0))>700)?.5:.25,   /* big rooms: half-metre cells (four times fewer to check) */
    nu=Math.ceil((u1-u0)/c), nv=Math.ceil((v1-v0)/c);
  Object.assign(P,{u0,u1,v0,v1,c,nu,nv,D:v1});
  P.st=new Uint8Array(nu*nv); P.dw=new Float32Array(nu*nv);   /* st: 0 outside, 1 free, 2 taken, 3 kept clear, 4 back of house */
  /* inside: filled row by row between the outline's crossings; distance to the nearest wall: two sweeps over the cells
     (a chamfer distance), so the cost doesn't grow with how many corners the outline has */
  for(let j=0;j<nv;j++){ const v=v0+(j+.5)*c, xs=[];
    for(let e=0;e<q.length;e++){ const a=q[e], b=q[(e+1)%q.length]; if((a[1]>v)!==(b[1]>v)) xs.push(a[0]+(v-a[1])*(b[0]-a[0])/(b[1]-a[1])); }
    xs.sort((x,y)=>x-y); for(let t=0;t+1<xs.length;t+=2){ const i0=Math.max(0,Math.ceil((xs[t]-u0)/c-.5)), i1=Math.min(nu-1,Math.floor((xs[t+1]-u0)/c-.5)); for(let i=i0;i<=i1;i++) P.st[j*nu+i]=1; } }
  { const D=P.dw, d1=c, d2=c*Math.SQRT2; for(let k=0;k<nu*nv;k++) D[k]=P.st[k]?1e9:0;
    for(let j=0;j<nv;j++) for(let i=0;i<nu;i++){ const k=j*nu+i; if(!D[k]) continue; let m=D[k];
      m=Math.min(m,i>0?D[k-1]+d1:c/2, j>0?D[k-nu]+d1:c/2, i>0&&j>0?D[k-nu-1]+d2:c/2, i<nu-1&&j>0?D[k-nu+1]+d2:c/2); if(i===0||j===0) m=Math.min(m,c/2); D[k]=m; }
    for(let j=nv-1;j>=0;j--) for(let i=nu-1;i>=0;i--){ const k=j*nu+i; if(!D[k]) continue; let m=D[k];
      m=Math.min(m,i<nu-1?D[k+1]+d1:c/2, j<nv-1?D[k+nu]+d1:c/2, i<nu-1&&j<nv-1?D[k+nu+1]+d2:c/2, i>0&&j<nv-1?D[k+nu-1]+d2:c/2); D[k]=m; }
    for(let k=0;k<nu*nv;k++) if(P.st[k]){ D[k]=Math.max(0,D[k]-c/2); if(D[k]<.18){ P.st[k]=0; D[k]=0; } } }   /* the outer 0.2 m is the room's wall (walk.js TH2) */
  P.cell=(u,v)=>{ const i=Math.floor((u-u0)/c), j=Math.floor((v-v0)/c); return (i<0||j<0||i>=nu||j>=nv)?-1:j*nu+i; };
  // every cell of a rectangle: f(k) for each; false stops
  P.each=(a0,b0,a1,b1,f)=>{ const i0=Math.max(0,Math.floor((a0-u0)/c)), i1=Math.min(nu-1,Math.floor((a1-u0-1e-6)/c)), j0=Math.max(0,Math.floor((b0-v0)/c)), j1=Math.min(nv-1,Math.floor((b1-v0-1e-6)/c));
    if(a0<u0-1e-6||b0<v0-1e-6||a1>u1+1e-6||b1>v1+1e-6) return false;
    for(let j=j0;j<=j1;j++) for(let i=i0;i<=i1;i++) if(f(j*nu+i)===false) return false; return true; };
  // is the rectangle free (state `want`, default 1) and at least `wd` m from every wall?
  P.free=(a0,b0,a1,b1,wd,want)=>P.each(a0,b0,a1,b1,k=>P.st[k]===(want||1)&&P.dw[k]>=(wd||0));
  P.mark=(a0,b0,a1,b1,s)=>{ P.each(a0,b0,a1,b1,k=>{ if(P.st[k]) P.st[k]=s||2; }); };
  /* things you can't walk through: rectangles {c: centre, h: half sizes along / across, a: angle from u toward v} */
  P.block=(a0,b0,a1,b1)=>P.obs.push({c:[(a0+a1)/2,(b0+b1)/2],h:[Math.abs(a1-a0)/2,Math.abs(b1-b0)/2],a:0});
  P.blockR=(cu,cv,len,dep,a)=>P.obs.push({c:[cu,cv],h:[len/2,dep/2],a});
  /* a turned rectangle (len along angle a, dep across it): sample points every 0.2 m; free = every point's cell is free */
  P.pts=(cu,cv,len,dep,a,ins)=>{ const ca=Math.cos(a), sa=Math.sin(a), o=[], e=ins||.05; for(let x=-len/2+e;x<=len/2-e+.001;x+=.2) for(let y=-dep/2+e;y<=dep/2-e+.001;y+=.2) o.push([cu+ca*x-sa*y,cv+sa*x+ca*y]); if(!o.length) o.push([cu,cv]); return o; };
  /* inset by half a cell: a piece against a wall shares cells with the wall itself */
  P.freeR=(cu,cv,len,dep,a,want,ins)=>P.pts(cu,cv,len,dep,a,ins||c/2).every(q=>{ const k=P.cell(q[0],q[1]); return k>=0&&P.st[k]===(want||1); });
  P.markR=(cu,cv,len,dep,a,st)=>{ for(const q of P.pts(cu,cv,len+.3,dep+.3,a)){ const k=P.cell(q[0],q[1]); if(k>=0&&P.st[k]) P.st[k]=st||2; } };
  // does the wall run next to this rectangle on side s ('l','r','f','b')? (for pieces that stand against a wall)
  P.touch=(a0,b0,a1,b1,s,gap)=>{ const g=gap||.3; let hit=false, n=0;
    const test=(u,v)=>{ n++; const k=P.cell(u,v); if(k<0||!P.st[k]) hit=true; };
    if(s==='l'||s==='r'){ const u=s==='l'?a0-g:a1+g; for(let v=b0+.1;v<b1;v+=.3) test(u,v); }
    else { const v=s==='f'?b0-g:b1+g; for(let u=a0+.1;u<a1;u+=.3) test(u,v); }
    return hit; };
  // keep clear: a walkway in from every door
  for(const q2 of ds){ const mx=(q2.x0+q2.x1)/2, my=(q2.y0+q2.y1)/2, w=Math.hypot(q2.x1-q2.x0,q2.y1-q2.y0)/2+.5, du=P.uv(mx,my), n2=[-q2.nx*Rt[0]-q2.ny*Rt[1],-q2.nx*F[0]-q2.ny*F[1]];
    for(let s=0;s<2.2;s+=.2){ const cu=du[0]+n2[0]*s, cv=du[1]+n2[1]*s, a=Math.abs(n2[0])>.7; P.mark(cu-(a?.2:w),cv-(a?w:.2),cu+(a?.2:w),cv+(a?w:.2),3); } }
  for(const g of rec.garages||[]){ const mx=(g.x0+g.x1)/2, my=(g.y0+g.y1)/2, du=P.uv(mx,my); P.mark(du[0]-2,du[1]-2,du[0]+2,du[1]+2,3); }
  /* the food and home sides follow the towers' signs (owner 2026-12-24: FRESH on one side, HOME on the other, "switch the home stuff with the home section"): FRESH is the first tower across the front, HOME the last */
  if(rec.ents&&rec.ents.length>1&&rec.vparts){ const sp=e=>P.uv(e.E.a[0]+e.E.ux*e.sm,e.E.a[1]+e.E.uy*e.sm)[0], en=rec.ents; P.freshLeft=sp(en[en.length-1])<sp(en[0])?1:0; }
  /* a Meijer's towers (js/enh/stores.js; owner 2026-12-24: "don't have the shelves go through the doors and make their space"): the tower room and a lobby 5 m deep behind its inner doors stay clear */
  for(const v of rec.vparts||[]){ const E=v.E, pt=(t,o)=>P.uv(E.a[0]+E.ux*t+E.nx*o,E.a[1]+E.uy*t+E.ny*o), cs=[pt(v.c-v.TW,v.TD),pt(v.c+v.TW,v.TD),pt(v.c-v.TW,-5),pt(v.c+v.TW,-5)];
    P.mark(Math.min(...cs.map(q=>q[0])),Math.min(...cs.map(q=>q[1])),Math.max(...cs.map(q=>q[0])),Math.max(...cs.map(q=>q[1])),3); }
  return P;
}

/* a shirt on its hanger, one unit wide, high and deep, its front to v: sloping shoulders, short sleeves, soft edges */
function garment(){ const s=new THREE.Shape(); s.moveTo(-.13,.5); s.quadraticCurveTo(0,.4,.13,.5); s.quadraticCurveTo(.3,.48,.38,.4); s.lineTo(.5,.1); s.lineTo(.37,.05); s.lineTo(.34,.2); s.quadraticCurveTo(.31,-.1,.36,-.49); s.quadraticCurveTo(0,-.52,-.36,-.49); s.quadraticCurveTo(-.31,-.1,-.34,.2); s.lineTo(-.37,.05); s.lineTo(-.5,.1); s.lineTo(-.38,.4); s.quadraticCurveTo(-.3,.48,-.13,.5);
  const g=new THREE.ExtrudeGeometry(s,{depth:.5,bevelEnabled:true,bevelThickness:.25,bevelSize:.02,bevelOffset:-.02,bevelSegments:1,curveSegments:3}); g.translate(0,0,-.25); return g; }
/* a bunch of flower heads from above and all round, one unit wide, high and deep (one colour; its leaves are the caller's) */
function posy(){ const p=[], n=[], t=[], N=17, H=new THREE.SphereGeometry(1,7,4).toNonIndexed(), hp=H.attributes.position, hn=H.attributes.normal, hu=H.attributes.uv; for(let i=0;i<N;i++){ const y=1-(i+.5)/N*1.05, r=Math.sqrt(Math.max(0,1-y*y)), a=i*2.39996, s=.115+.02*(i%3), c=[Math.cos(a)*r*.38,y*.72-.3+.04*(i%2),Math.sin(a)*r*.38]; for(let k=0;k<hp.count;k++){ p.push(c[0]+hp.getX(k)*s,c[1]+hp.getY(k)*s*.8,c[2]+hp.getZ(k)*s); n.push(hn.getX(k),hn.getY(k),hn.getZ(k)); t.push(hu.getX(k),hu.getY(k)); } }
  const g=new THREE.BufferGeometry(); for(const [k,a,s] of [['position',p,3],['normal',n,3],['uv',t,2]]) g.setAttribute(k,new THREE.Float32BufferAttribute(a,s)); return g; }
/* the kit: boxes and cylinders, gathered per material, drawn as one InstancedMesh each */
function Kit(P,R){
  const lists=new Map(), K={mats:[],glow:[],ims:[],shared:[]};
  const yaw=Math.atan2(P.Rt[1],P.Rt[0]), q0=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),yaw);
  K.mat=(hex,emi,kind)=>{ const m=window.FINISH?FINISH.mat(hex,emi,kind):new THREE.MeshLambertMaterial({color:hex,emissive:emi==null?0x1a1a1a:emi}); K.mats.push(m); return m; };   /* what it is made of: js/enh/finish.js (skin() names the finish of a set's parts) */
  /* a bay of goods (js/enh/goods.js) with its front edge at (u, v), its shelf at y, facing (nu, nv); sx, sy, sz stretch it */
  const bays=[], hang=[]; K.bay=(b,u,v,y,nu,nv,sx,sy,sz)=>bays.push({b,u,v,y,t:Math.atan2(nu,-nv),sx,sy,sz});
  /* a shelf len long, its front edge centred on (u, v), filled from aisle cat; lev = which shelf (0 the lowest), n0 = its place in the run, dep = how deep */
  K.row=(cat,lev,n0,u,v,y,nu,nv,len,dep,hi)=>{ if(!window.GOODS) return; const n=Math.max(1,Math.round(len/GOODS.W0)), l=len/n, tu=-nv, tv=nu;
    for(let i=0;i<n;i++){ const o=(i+.5)*l-len/2; K.bay(GOODS.pick(cat,lev,n0+i,K.seed),u+tu*o,v+tv*o,y,nu,nv,l/GOODS.W0,Math.min(1,(hi||.4)/.37),dep/GOODS.D0); } };
  K.sign=(u,v,y,no,cat,t)=>hang.push({u,v,y,no,cat,t}); K.seed=seedOf(P.rec.key+'|goods')%1000003;
  K.glowMat=(hex,map)=>{ const m=new THREE.MeshBasicMaterial({color:hex,map:map||null}); K.glow.push(m); return m; };
  K.lit=(k,i)=>window.FINISH?K.glowMat(0xffffff,FINISH[k](i)):K.glowMat(k==='mirror'?0xb8c4cc:k==='menu'?0xfff3e0:0x2a3a4a);   /* a till's screen, a menu board, a mirror */
  const add=(geo,m,u,v,y,su,sy,sv,turn,col,tilt)=>{ const k=geo+'|'+m.uuid; if(!lists.has(k)) lists.set(k,{geo,m,a:[]}); lists.get(k).a.push([u,v,y,su,sy,sv,turn||0,col,tilt||0]); };
  /* centre (u, v, y), size across / up / in; turn: turned within the floor (radians, from u toward v); col: this one's own colour
     (all the goods on the shelves are one material with a colour each: one draw call) */
  K.box=(m,u,v,y,su,sy,sv,turn,col)=>add('box',m,u,v,y,su,sy,sv,turn,col);
  K.disc=(m,u,v,y,r,t,turn)=>add('cyl',m,u,v,y,r*2,t,r*2,turn,null,Math.PI/2);   // a wheel standing up, its face across the piece
  K.garm=(m,u,v,y,su,sy,sv,turn,col)=>add('garm',m,u,v,y,su,sy,sv,turn,col);   /* a garment on a hanger, facing v */
  /* a bucket's bunch at (u, v), its middle at y */ K.posy=(m,u,v,y,r,h,col)=>{ add('posy',m,u,v,y,r*2,h,r*2,(u*7+v*3)%6,col); add('cyl',m,u,v,y-h*.42,r*1.3,h*.35,r*1.3,0,0x4f7a3c); };
  K.cyl=(m,u,v,y,r,h,col)=>add('cyl',m,u,v,y,r*2,h,r*2,0,col);
  const dyn=[]; K.dyn=(u,v,fn)=>dyn.push({u,v,fn});   /* a piece with parts that move: it gets its own group, placed and turned like the instanced ones */
  /* a piece of wall in the room's own wall material (its texture runs in metres, like the outer walls, so a wainscot lines up):
     both faces of a wall t thick along v = const from u0 to u1, y0 to y1, and the end caps */
  const WP=[], WU=[];
  const face=(a,b,y0,y1,s0,s1)=>{ const A=P.xy(a[0],a[1]), B=P.xy(b[0],b[1]); WP.push(A[0],y0,-A[1], B[0],y0,-B[1], B[0],y1,-B[1], A[0],y0,-A[1], B[0],y1,-B[1], A[0],y1,-A[1]); WU.push(s0,y0,s1,y0,s1,y1,s0,y0,s1,y1,s0,y1); };
  K.wall=(u0,u1,v,y0,y1,t)=>{ const h=(t||.12)/2; face([u0,v-h],[u1,v-h],y0,y1,u0,u1); face([u1,v+h],[u0,v+h],y0,y1,u1,u0);
    face([u0,v+h],[u0,v-h],y0,y1,0,t||.12); face([u1,v-h],[u1,v+h],y0,y1,0,t||.12); };
  // the same between any two points a, b ([u, v]): exam-room dividers and the like
  K.seg=(a,b,y0,y1,t)=>{ t=t||.12; const L=Math.hypot(b[0]-a[0],b[1]-a[1])||1e-6, du=(b[0]-a[0])/L, dv=(b[1]-a[1])/L, nu=-dv*t/2, nv=du*t/2;
    face([a[0]+nu,a[1]+nv],[b[0]+nu,b[1]+nv],y0,y1,0,L); face([b[0]-nu,b[1]-nv],[a[0]-nu,a[1]-nv],y0,y1,L,0);
    face([a[0]-nu,a[1]-nv],[a[0]+nu,a[1]+nv],y0,y1,0,t); face([b[0]+nu,b[1]+nv],[b[0]-nu,b[1]-nv],y0,y1,0,t); };
  K.build=(g,wallM)=>{ if(WP.length&&wallM){ const wg=new THREE.BufferGeometry(); wg.setAttribute('position',new THREE.Float32BufferAttribute(WP,3)); wg.setAttribute('uv',new THREE.Float32BufferAttribute(WU,2)); wg.computeVertexNormals();
      const wm=new THREE.Mesh(wg,wallM); wm.frustumCulled=false; wm.renderOrder=1; g.add(wm); }
    const G={box:new THREE.BoxGeometry(1,1,1),cyl:new THREE.CylinderGeometry(.5,.5,1,14)}; const uses=k=>[...lists.values()].some(L=>L.geo===k); if(uses('garm')) G.garm=garment(); if(uses('posy')) G.posy=posy(); for(const k in G) G[k].setAttribute('aCyl',new THREE.Float32BufferAttribute(new Float32Array(G[k].attributes.position.count).fill(k==='cyl'?1:0),1));   /* the finish shader asks which it is */
    const M=new THREE.Matrix4(), S=new THREE.Vector3(), Pv=new THREE.Vector3(), Q=new THREE.Quaternion(), Y=new THREE.Vector3(0,1,0);
    let n=0;
    for(const L of lists.values()){ const im=new THREE.InstancedMesh(G[L.geo],L.m,L.a.length);
      const XA=new THREE.Vector3(1,0,0), Cc=new THREE.Color(), hasC=L.a.some(e=>e[7]!=null);
      L.a.forEach((e,i)=>{ const xy=P.xy(e[0],e[1]); Pv.set(xy[0],e[2],-xy[1]); S.set(e[3],e[4],e[5]); Q.copy(q0); if(e[6]) Q.multiply(new THREE.Quaternion().setFromAxisAngle(Y,e[6])); if(e[8]) Q.multiply(new THREE.Quaternion().setFromAxisAngle(XA,e[8])); M.compose(Pv,Q,S); im.setMatrixAt(i,M);
        if(hasC){ Cc.setHex(e[7]==null?0xffffff:e[7]); im.setColorAt(i,Cc); } });
      im.instanceMatrix.needsUpdate=true; if(im.instanceColor) im.instanceColor.needsUpdate=true; im.frustumCulled=false; im.renderOrder=1; g.add(im); K.ims.push(im); n++; }
    for(const d of dyn){ const xy=P.xy(d.u,d.v), gr=new THREE.Group(); gr.position.set(xy[0],0,-xy[1]); gr.rotation.y=yaw; g.add(gr); try{ d.fn(gr); }catch(e){} }
    if(window.GOODS){ const at=o=>{ const xy=P.xy(o.u,o.v); return Object.assign({},o,{x:xy[0],z:-xy[1],t:yaw+(o.t||0)}); }; K.shared=GOODS.mesh(g,bays.map(at)); if(hang.length){ const nos=[...new Set(hang.map(o=>o.no))].filter(n=>n!=null).sort((x,y)=>x-y); for(const o of hang) if(o.no!=null) o.no=nos.indexOf(o.no)+1; const m=GOODS.signs(g,hang.map(at),K.signHex||'#2f5a4a'); if(m) K.mats.push(m); } }
    if(window.FINISH&&FINISH.rich()&&!K.noShade){ const im=FINISH.shadows(P.obs.filter(o=>o.h[0]>.12&&o.h[1]>.03).map(o=>{ const xy=P.xy(o.c[0],o.c[1]); return new THREE.Matrix4().compose(new THREE.Vector3(xy[0],.026,-xy[1]),new THREE.Quaternion().setFromAxisAngle(Y,yaw+o.a),new THREE.Vector3(o.h[0]*2+.44,1,o.h[1]*2+.44)); })); if(im){ g.add(im); K.ims.push(im); } }
    return n; };
  return K;
}

/* ---- pieces (sizes in metres; u across, v in, y up) ---- */
// a chair at (u, v) facing direction f: 0 = +v (away from the door), 1 = -v, 2 = +u, 3 = -u
function chair(K,S,u,v,f){ const fu=[0,0,1,-1][f], fv=[1,-1,0,0][f], side=f>1;
  K.box(S.seat,u,v,.45,.44,.05,.44); K.box(S.seat,u-fu*.2,v-fv*.2,.7,side?.05:.44,.46,side?.44:.05);
  for(const a of [-.18,.18]) for(const b of [-.18,.18]) K.box(S.leg,u+a,v+b,.215,.035,.43,.035); return seatAt(u,v,fu,fv); }
/* a place to sit: d = which way you face, t = what is in front of you (u, v, how high), out = where you stand up */
const seatAt=(u,v,du,dv,h,o)=>Object.assign({u,v,d:[du,dv],h:h||.475,t:[u+du*.6,v+dv*.6,.62],out:[u+du*.72,v+dv*.72],by:null},o);
function stool(K,S,u,v,h){ K.cyl(S.seat,u,v,h,.19,.06); K.cyl(S.leg,u,v,h/2,.03,h); K.cyl(S.leg,u,v,.01,.2,.02); K.cyl(S.leg,u,v,h*.38,.17,.02); }
function table(K,S,u,v,su,sv,h,round){ h=h||.75;
  if(round){ K.cyl(S.top,u,v,h-.02,su/2,.04); } else K.box(S.top,u,v,h-.02,su,.04,sv);
  K.cyl(S.leg,u,v,h/2,.045,h-.04); K.cyl(S.leg,u,v,.015,.28,.03); }
function pendant(K,S,u,v,HC,drop){ const y=HC-(drop||.9); K.cyl(S.leg,u,v,(HC+y)/2,.006,HC-y); K.cyl(S.shade,u,v,y,.2,.18); K.cyl(S.bulb,u,v,y-.1,.12,.02); }

/* a partition wall across the room at v = vp, from wall to wall, with a doorway near one end; the far side becomes back of house */
function partition(K,S,P,vp,HC,gapSide){ const segs=[], q=P.q;
  const xs=[]; for(let i=0;i<q.length;i++){ const a=q[i], b=q[(i+1)%q.length]; if((a[1]>vp)!==(b[1]>vp)) xs.push(a[0]+(vp-a[1])*(b[0]-a[0])/(b[1]-a[1])); }
  xs.sort((a,b)=>a-b); for(let i=0;i+1<xs.length;i+=2) segs.push([xs[i],xs[i+1]]);
  let gap=null;
  for(const [a,b] of segs){ if(b-a<1.5) continue;
    const g0=gap?null:(gapSide>0?b-1.9:a+.9), g1=g0==null?null:g0+1;
    if(g0!=null) gap=[g0,g1];
    const parts=g0==null?[[a,b]]:[[a,g0],[g1,b]];
    for(const [s0,s1] of parts) if(s1-s0>.05){ K.wall(s0,s1,vp,0,HC); P.block(s0,vp-.08,s1,vp+.08); }
    if(g0!=null){ K.wall(g0,g1,vp,2.15,HC); K.box(S.trim,g0-.03,vp,1.07,.06,2.15,.16); K.box(S.trim,g1+.03,vp,1.07,.06,2.15,.16); } }
  // cells: the wall itself taken, everything beyond it back of house, a walkway either side of the doorway
  for(let j=0;j<P.nv;j++) for(let i=0;i<P.nu;i++){ const k=j*P.nu+i, v=P.v0+(j+.5)*P.c; if(!P.st[k]) continue; if(v>vp-.1&&v<vp+.1) P.st[k]=2; else if(v>=vp+.1&&P.st[k]===1) P.st[k]=4; }
  if(gap){ P.mark(gap[0]-.1,vp-1.4,gap[1]+.1,vp-.1,3); P.each(gap[0]-.1,vp+.1,gap[1]+.1,vp+1.3,k=>{ if(P.st[k]) P.st[k]=3; }); }
  return gap; }

/* the kitchen behind a partition: steel counters along it and the back wall, a range under a hood, a reach-in fridge, a dish sink */
function kitchen(K,S,P,vp,R){ const st=4, rows=[];
  // along the partition (behind it), then along the far wall: steps of 1.2 m
  for(let u=P.u0+.2;u<P.u1-.2;u+=1.25){ if(P.free(u,vp+.15,u+1.2,vp+.85,0,st)) rows.push([u,vp+.15,'p']); }
  let n=0, rangeDone=false, fridge=false;
  for(const [u,v] of rows){ const piece=!rangeDone&&n===1?'range':!fridge&&n===3?'fridge':'counter'; n++;
    if(piece==='range'){ rangeDone=true; K.box(S.dark,u+.6,v+.35,.45,1.2,.9,.7); K.box(S.steel,u+.6,v+.35,.92,1.2,.04,.7); K.box(S.steel,u+.6,v+.45,2.25,1.4,.5,1.0); }
    else if(piece==='fridge'){ fridge=true; K.box(S.steel,u+.6,v+.38,1.0,1.1,2,.75); K.box(S.dark,u+.6,v+.76,1.1,.02,1.7,.01); }
    else { K.box(S.steel,u+.6,v+.35,.45,1.2,.9,.7); K.box(S.steelD,u+.6,v+.35,.12,1.15,.04,.66); }
    P.mark(u,v,u+1.2,v+.75,2); P.block(u,v,u+1.2,v+.75); }
  // a prep island down the middle if the kitchen is deep enough
  const mid=(vp+P.D)/2+.4; let isl=0, run=false;
  if(mid-vp>2.4) for(let u=P.u0+.8;u<P.u1-1.6&&isl<3;u+=run?1.4:.25){ run=P.free(u,mid-.55,u+1.4,mid+.55,.9,st)||(run&&P.free(u,mid-.55,u+1.4,mid+.55,.9,st));
    if(!run){ if(isl) break; continue; } K.box(S.steel,u+.7,mid,.45,1.4,.9,.8); K.box(S.steelD,u+.7,mid,.12,1.36,.04,.76); P.mark(u,mid-.45,u+1.4,mid+.45,2); P.block(u,mid-.4,u+1.4,mid+.4); isl++; }
  // along the far wall: a dish sink and shelving
  for(let u=P.u0+.2;u<P.u1-.2;u+=1.3){ for(let v=P.D-.3;v>vp+1;v-=.25){ if(P.free(u,v-.7,u+1.2,v,0,st)&&P.touch(u,v-.7,u+1.2,v,'b')){ const sink=R()<.3;
        K.box(S.steel,u+.6,v-.35,.45,1.2,.9,.7); if(sink) K.box(S.dark,u+.6,v-.35,.88,.6,.04,.45); else { K.box(S.steelD,u+.6,v-.2,1.5,1.2,.03,.4); K.box(S.steelD,u+.6,v-.2,1.85,1.2,.03,.4); }
        P.mark(u,v-.7,u+1.2,v,2); P.block(u,v-.7,u+1.2,v); break; } } } }

/* booths against a wall: two benches facing across a table, the whole set against the side walls (l, r) or the front wall (f,
   under the windows, as in most fast-food places); benches run across the wall's line */
function booth(K,S,P,u,v,along){ /* along: 'v' = benches face each other along v (side walls), 'u' = along u (front wall) */
  if(along==='v'){ const cu=u+.62; for(const [bv,back] of [[v+.27,v+.03],[v+1.63,v+1.87]]){ K.box(S.uph,cu,bv,.24,1.2,.48,.5); K.box(S.uph,cu,bv,.46,1.16,.08,.48); K.box(S.uph,cu,back,.8,1.2,.62,.08); }
    K.box(S.top,cu,v+.95,.74,.95,.04,.7); K.box(S.leg,cu,v+.95,.36,.08,.72,.08); P.block(u,v,u+1.25,v+1.9); }
  else { const cv=v+.62; for(const [bu,back] of [[u+.27,u+.03],[u+1.63,u+1.87]]){ K.box(S.uph,bu,cv,.24,.5,.48,1.2); K.box(S.uph,bu,cv,.46,.48,.08,1.16); K.box(S.uph,back,cv,.8,.08,.62,1.2); }
    K.box(S.top,u+.95,cv,.74,.7,.04,.95); K.box(S.leg,u+.95,cv,.36,.08,.72,.08); P.block(u,v,u+1.9,v+1.25); } }
function booths(K,S,P,vA,vB,max){ let n=0;
  for(const side of ['l','r']){ for(let v=vA;v+1.9<=vB&&n<max;v+=.25){
    for(let u=side==='l'?P.u0+.05:P.u1-1.3;side==='l'?u<P.u0+3:u>P.u1-4.2;u+=side==='l'?.25:-.25){
      if(!P.free(u,v,u+1.25,v+1.9)||!P.touch(u,v,u+1.25,v+1.9,side,.3)) continue;
      booth(K,S,P,u,v,'v'); P.mark(u-.1,v-.05,u+1.35,v+1.95,2); n++; v+=1.9; break; } } }
  // the front wall, either side of the way in
  for(let u=P.u0+.1;u+1.9<=P.u1-.1&&n<max;u+=.25){
    for(let v=Math.max(P.v0,.05);v<1.6;v+=.25){ if(!P.free(u,v,u+1.9,v+1.25)||!P.touch(u,v,u+1.9,v+1.25,'f',.3)) continue;
      booth(K,S,P,u,v,'u'); P.mark(u-.05,v-.1,u+1.95,v+1.35,2); n++; u+=1.9; break; } }
  return n; }

/* free-standing tables with chairs: 4-tops (2.1 x 2.1 m with chairs) and 2-tops, in rows, a walkway between */
function tables(K,S,P,vA,vB,opt){ if(opt.four!==false){ const n=tables1(K,S,P,vA,vB,Object.assign({},opt,{four:true})); return n+tables1(K,S,P,vA,vB,Object.assign({},opt,{four:false})); } return tables1(K,S,P,vA,vB,opt); }
function tables1(K,S,P,vA,vB,opt){ const big=opt.four!==false, sz=big?2.1:1.9, su=big?2.1:1.1;
  /* spread evenly (spread, below): a huge room gets well-spaced tables, not hundreds of them */
  return spread(P,vA,vB,su+.5,sz+.5,big?36:24,(cu,cv)=>{ if(!P.free(cu-su/2-.25,cv-sz/2-.25,cu+su/2+.25,cv+sz/2+.25,.3)) return false;
    if(big){ table(K,S,cu,cv,.9,.9,opt.h,opt.round); const c4=[chair(K,S,cu,cv-.72,0),chair(K,S,cu,cv+.72,1),chair(K,S,cu-.72,cv,2),chair(K,S,cu+.72,cv,3)]; if(opt.use) for(const c of c4){ c.out=[c.u-c.d[0]*.16+c.d[1]*.6,c.v-c.d[1]*.16+c.d[0]*.6]; c.t=[cu,cv,opt.h]; P.sv.posts.push({k:opt.use,seat:c,to:[cu,cv]}); } }
    else { table(K,S,cu,cv,.7,.7,opt.h,opt.round); chair(K,S,cu,cv-.6,0); chair(K,S,cu,cv+.6,1); }
    if(opt.pend) pendant(K,S,cu,cv,opt.HC);
    P.mark(cu-su/2-.2,cv-sz/2-.2,cu+su/2+.2,cv+sz/2+.2,2); P.block(cu-.45,cv-.45,cu+.45,cv+.45); return true; }); }

/* high-tops with stools (bars, cafés): a tall round table and two or three stools */
function highTops(K,S,P,vA,vB,max){ let n=0;
  for(let v=vA;v+1.5<=vB&&n<max;v+=P.c) for(let u=P.u0+.3;u+1.5<=P.u1-.3&&n<max;u+=P.c){
    if(!P.free(u-.3,v-.3,u+1.8,v+1.8,.35)) continue; const cu=u+.75, cv=v+.75;
    table(K,S,cu,cv,.7,.7,1.05,true); stool(K,S,cu-.55,cv,.76); stool(K,S,cu+.55,cv,.76);
    P.mark(u-.15,v-.15,u+1.65,v+1.65,2); P.block(cu-.35,cv-.35,cu+.35,cv+.35); n++; u+=1.9; }
  return n; }

/* a long counter across the room at v (front face toward the door) from a to b: registers, a pastry case, menu panels over it */
function serviceCounter(K,S,P,a,b,v,HC,opt){
  K.box(S.front,(a+b)/2,v+.35,.5,b-a,1,.7); K.box(S.top,(a+b)/2,v+.35,1.03,b-a+.04,.05,.74); P.block(a,v,b,v+.7); P.mark(a,v,b,v+.7,2);
  for(let u=a+.8,i=0;u<b-.5&&i<(opt.reg||3);u+=1.6,i++){ K.box(S.dark,u,v+.3,1.18,.32,.24,.28); K.box(S.screen,u,v+.22,1.42,.3,.2,.03); }
  if(opt.cas){ const cu=b-1.1; K.box(S.glass,cu,v+.35,1.25,1.4,.42,.66); K.box(S.case,cu,v+.35,1.06,1.36,.04,.6);
    if(S.food) for(let i=0;i<7;i++) for(let j=0;j<3;j++) K.cyl(S.food,cu-.57+i*.19,v+.17+j*.17,1.105,.052+((i+j)%3)*.008,.05,[0xc88a48,0xe0b070,0x7a4a2a,0xd8a0a0][(i+(j>>1))%4]); }
  if(opt.menu){ const y=Math.min(HC-.35,2.45), w=Math.min(1.5,(b-a-.4)/3); for(let i=0;i<3;i++){ const u=(a+b)/2+(i-1)*(w+.15); K.box(S.menu[i%S.menu.length],u,P.vp-.08,y,w,.7,.02); } }
}

/* a bar counter along a side wall (length along v) with stools on the room side, and a back bar against the wall behind it */
function barCounter(K,S,P,vA,vB){
  for(const side of ['l','r']){ for(let u=side==='l'?P.u0+.1:P.u1-2.4;side==='l'?u<P.u0+2:u>P.u1-4;u+=side==='l'?.25:-.25){
    const L=Math.min(vB-vA,9); if(L<3) return false;
    if(!P.free(u,vA,u+2.3,vA+L)||!P.touch(u,vA,u+2.3,vA+L,side,.3)) continue;
    const wallU=side==='l'?u+.3:u+2.0, barU=side==='l'?u+1.35:u+.95, stoolU=side==='l'?u+2.0:u+.3;
    K.box(S.dark,wallU,vA+L/2,.45,.5,.9,L); for(const y of [1.35,1.75]) K.box(S.top,wallU+(side==='l'?-.1:.1),vA+L/2,y,.25,.03,L-.2);
    const cols=[S.b1,S.b2,S.b3]; for(let v=vA+.3;v<vA+L-.3;v+=.14) for(const y of [1.46,1.86]) K.box(cols[Math.floor((v*7+y*3)%3)],wallU+(side==='l'?-.12:.12),v,y,.07,.22,.07);
    K.box(S.front,barU,vA+L/2,.52,.55,1.04,L); K.box(S.top,barU,vA+L/2,1.07,.7,.05,L+.1);
    for(let v=vA+.5;v<vA+L-.3;v+=.65) stool(K,S,stoolU,v,.76);
    P.mark(u,vA,u+2.3,vA+L,2); P.block(Math.min(wallU,barU)-.3,vA,Math.max(wallU,barU)+.3,vA+L); return true; } }
  return false; }

/* materials for a dining room: chosen once per building so repeated parts match */
function diningSet(K,R,ty,wallHex){
  const wood=pk([0x6e4a30,0x8a5a36,0x3f2a1c,0xa77d54,0x2b2b2b],R), seat=ty==='fast_food'?pk([0xc23a2b,0x2f5f8a,0xd69a1f,0x3f7f4a,0x7a7a7a],R):pk([0x3f2a1c,0x5a3a24,0x2b2b2b,0x6e4a30],R);
  const uph=pk([0x7a2e2a,0x2f4a3a,0x5a2a3a,0x3a3a46,0x8a5a2a],R), front=ty==='fast_food'?pk([0xb0412e,0x2f5f8a,0x3a3a3a,0xd69a1f],R):pk([0x4a3424,0x2e2a26,0x6b4a35],R);
  const S={top:K.mat(ty==='fast_food'?pk([0xe8e2d6,0xd8c8a8,0x9a9a9a],R):wood,0x141210), seat:K.mat(seat,0x151515), leg:K.mat(0x2a2a2a,0x0c0c0c), uph:K.mat(uph,0x140c0c),
    front:K.mat(front,0x140f0c), dark:K.mat(0x2a2a2c,0x0a0a0a), steel:K.mat(0x8e959c,0x101214), steelD:K.mat(0x60666c,0x0a0b0c), trim:K.mat(0xf2f0ea,0x303030),
    glass:K.mat(0xbfd8e0,0x40505a), case:K.glowMat(0xf4e2c0), screen:K.lit('screen'),
    shade:K.mat(pk([0x1e1e1e,0x8a5a2a,0x2f4a3a,0xd8d0c0],R),0x0a0a0a), bulb:K.glowMat(0xfff1cc),
    menu:(pk([1,2,3],R),pk([1,2,3],R),[0,1,2].map(i=>K.lit('menu',K.seed+(i===1?1:0)))),
    b1:K.glowMat(0x6a8a3a), b2:K.glowMat(0x8a5a2a), b3:K.glowMat(0xc8c0a8)};
  S.food=K.mat(0xffffff,0x1a1410); clear(S.glass,.28);
  return finish(S,{[ty==='fast_food'?'laminate':'wood']:'top front',[ty==='fast_food'?'plastic':ty==='bar'?'leather':'wood']:'seat',metal:'leg steel steelD shade',leather:'uph',plastic:'dark',paint:'trim',smooth:'glass',cloth:'food'}); }

/* ---- ice cream parlour ---- */
const SCOOPS=[0xf4b6c8,0xf6ecd2,0x6b4429,0x9fdcc4,0xf2a65a,0xb596d8,0xf7e07a,0xe86a6a,0xffffff,0x8c5a3a,0xa8d8f0,0x7fbf6a];
/* one palette per room (so repeated parts match): pastel seats, booths, counter front and lamp shades */
function iceSet(K,S,R){
  const seat=pk([0xf2a0b8,0x9fd8c8,0x9cc8f0,0xf6d98a],R), uph=pk([0xe88aa4,0x8fcfc0,0xf0c060,0x9cc0ea],R), front=pk([0xf6b4c6,0xa8dccf,0xf2e6c8,0xb4d2f2],R);
  S.pink=K.mat(front,0x1a1214); S.whiteM=K.mat(0xf8f4ee,0x2a2a2a);
  S.seat=K.mat(seat,0x151515); S.uph=K.mat(uph,0x140c0c); S.front=S.pink; S.top=K.mat(0xf6f1e8,0x202020); S.shade=K.mat(front,0x1a1214);
  S.awnP=K.mat(front,0x70606a); S.awnW=K.mat(0xf8f4ee,0x8a8a8a); S.menu=[K.lit('menu',2),K.lit('menu',0)];   /* the awning's underside and the menu boards stay bright */
  finish(S,{laminate:'pink whiteM front',plastic:'seat',leather:'uph',stone:'top',cloth:'awnP awnW'});
  S.tub=K.mat(0xffffff,0x2a2a2a); S.cone=K.mat(0xd9a85a,0x1a1408);
  S.glassT=K.mat(0xd8f0f6,0x203038); S.glassT.transparent=true; S.glassT.opacity=.28; S.glassT.depthWrite=false; }
/* the scooping counter: customer side has the dipping cabinet (flavour tubs under glass), the service side a counter at 1 m with
   the register, a stand of cones and the striped awning above; behind it, the soft-serve machines and a freezer on a steel counter */
function iceCounter(K,S,P,a,b,v,front,HC,R){
  const mid=(a+b)/2, w=b-a;
  K.box(S.front,mid,v+.225,.4,w,.8,.45); K.box(S.front,mid,v+.575,.5,w,1,.25); K.box(S.top,mid,v+.575,1.015,w+.04,.04,.29); K.box(S.steel,mid,v+.225,.82,w-.1,.04,.4);
  const n=Math.max(2,Math.floor((w-.5)/.42)), u0=mid-(n-1)*.21;
  for(let i=0;i<n;i++){ const u=u0+i*.42, col=SCOOPS[Math.floor(R()*SCOOPS.length)];
    K.cyl(S.tub,u,v+.225,.92,.17,.2,col); K.cyl(S.tub,u,v+.225,1.05,.13,.1,col); }
  K.box(S.glassT,mid,v+.01,1.07,w-.1,.5,.015); K.box(S.glassT,mid,v+.225,1.32,w-.1,.015,.45);
  for(const e of [a+.05,b-.05]) for(const vv of [v+.01,v+.44]) K.box(S.steel,e,vv,1.07,.03,.5,.03);
  const ru=b-.7; K.box(S.dark,ru,v+.58,1.18,.34,.26,.26); K.box(S.screen,ru,v+.5,1.4,.3,.2,.03);
  const cu=a+.45; K.box(S.steel,cu,v+.58,1.07,.3,.08,.2); for(let i=0;i<3;i++) for(let j=0;j<2;j++) K.cyl(S.cone,cu+(i-1)*.1,v+.58+(j-.5)*.09,1.18,.04,.2);
  // the striped awning over the counter: slats and a valance, alternating
  const step=.36, k=Math.max(2,Math.floor(w/step)), au=mid-(k-1)*step/2, y=Math.min(HC-.45,2.4);
  for(let i=0;i<k;i++){ const m=i%2?S.awnW:S.awnP, u=au+i*step; K.box(m,u,v+.05,y,step,.05,1.3); K.box(m,u,v-.6,y-.13,step,.28,.04); }
  P.block(a,v,b,v+.7); P.mark(a,v,b,v+.7,2);
  // back of house: a steel counter on the far wall with two soft-serve machines, and a glass-door freezer at one end
  const bv=front-.45; if(front-(v+.7)>=1.2){
    K.box(S.steel,mid,bv,.45,w,.9,.6); K.box(S.steelD,mid,bv,.92,w,.04,.62);
    for(const mu of [mid+w*.18,mid+w*.18+.7]){ if(mu>b-.3) continue; K.box(S.steel,mu,bv,1.3,.5,.75,.5); K.cyl(S.tub,mu,bv-.1,1.78,.08,.18,0xf6ecd2); }
    K.box(S.steel,a+.5,bv,1,.9,2,.6); K.box(S.case,a+.5,bv-.31,1.05,.7,1.6,.02);
    P.mark(a,v+.7,b,front-.05,4); }
  P.mark(a-.3,v-1.2,b+.3,v,3);
}

/* the dining layouts: restaurant, fast food, café, bar */
function dining(K,P,R,L,HC){
  const ty=L.type, S=brandUp(diningSet(K,R,ty,L.wallHex),L.brand,ty==='fast_food'?'front uph seat':'uph','shade'), A=P.rec.area||((P.u1-P.u0)*P.D), D=P.D;
  /* cafés, ice cream shops and fast food are fitted out by js/enh/shopfit.js and shopfast.js (owner 2026-12-21, 2026-12-23); a room too small for that keeps the plain layout below */
  if(window.SHOPFIT&&SHOPCORE.profileOf(ty,L.name)){ const s=SHOPFIT.plan(P,R,L,HC,{partition,kitchen,spread,K,S}); if(s) return s.seats.length; }
  const wantKitchen=(ty==='restaurant'&&D>=11&&A>=110)||(ty==='fast_food'&&D>=9&&A>=80)||(ty==='cafe'&&D>=14&&A>=180)||(ty==='bar'&&D>=16&&A>=220);
  const k=Math.max(3.5,Math.min(7,D*(ty==='fast_food'?.38:.3))); let vp=null, gap=null;
  if(wantKitchen&&D-k>=6){ vp=D-k; P.vp=vp; gap=partition(K,S,P,vp,HC,R()<.5?1:-1); kitchen(K,S,P,vp,R); }
  const front=vp==null?D:vp;
  if(ty==='icecream'){
    iceSet(K,S,R);
    let a=P.u0+.6, b=P.u1-.6; const mid=(a+b)/2, w=Math.min(b-a,6.5); a=mid-w/2; b=mid+w/2;
    /* where the back wall really is behind the counter: a slanted or stepped room is shallower than its deepest point (D) */
    const backAt=u=>{ for(let v=P.v1-.1;v>0;v-=P.c){ const k=P.cell(u,v); if(k>=0&&P.st[k]) return v+P.c/2; } return 0; };
    let bk=P.v1; for(let u=a;u<=b+.01;u+=.5) bk=Math.min(bk,backAt(u)); const frontI=Math.min(front,bk), cv=frontI-2.15;
    if(w>2.4&&cv>2.4){ P.vp=frontI; iceCounter(K,S,P,a,b,cv,frontI,HC,R);
      { const y=Math.min(HC-.35,2.45), mw=Math.min(1.5,(b-a-.4)/3); for(let i=0;i<3;i++){ const u=mid+(i-1)*(mw+.15); K.box(S.menu[i%S.menu.length],u,frontI-.08,y,mw,.7,.02); } } }
    const nb=booths(K,S,P,.05,cv-1.2,4), n=tables(K,S,P,1.2,cv-1.2,{four:false,round:true,h:.72,pend:true,HC});
    return n+nb+highTops(K,S,P,1.2,cv-1.2,1); }
  if(ty==='fast_food'||ty==='cafe'){
    // the order counter in front of the kitchen (or along the back wall), a queue space in front of it
    const cv=front-1.65; let a=P.u0+.6, b=P.u1-.6; if(gap){ if(gap[0]-P.u0>P.u1-gap[1]) b=Math.min(b,gap[0]-.4); else a=Math.max(a,gap[1]+.4); }
    const mid=(a+b)/2, w=Math.min(b-a,ty==='cafe'?5:7); a=mid-w/2; b=mid+w/2;
    if(w>2.4&&cv>3){ if(vp==null) P.vp=front; serviceCounter(K,S,P,a,b,cv,HC,{reg:ty==='cafe'?1:3,cas:ty==='cafe'||R()<.3,menu:true}); P.mark(a,cv+.7,b,front-.05,4); P.mark(a-.3,cv-1.2,b+.3,cv,3); }
    const nb=ty==='fast_food'?booths(K,S,P,.05,front-1,8):0;
    const n=tables(K,S,P,1.2,front-1,{four:ty==='fast_food'?R()<.6:false,round:ty==='cafe',h:.75,pend:ty==='cafe',HC});
    if(ty==='cafe') highTops(K,S,P,1.2,front-1,2);
    return n+nb; }
  if(ty==='bar'){ barCounter(K,S,P,1.4,front-.3); if(window.DARTS) DARTS.reserve(P,vp==null?null:front); booths(K,S,P,1.2,front-.3,4); return highTops(K,S,P,1.6,front-.6,8)+tables(K,S,P,1.6,front-.6,{four:true,h:.75,pend:true,HC}); }
  // restaurant: a host stand by the door, booths along the walls, tables with pendants
  { const hu=(P.u0+P.u1)/2>0?2.1:-2.1; if(P.free(hu-.35,1.2,hu+.35,1.7)){ K.box(S.front,hu,1.45,.6,.6,1.2,.45); K.box(S.top,hu,1.45,1.22,.66,.04,.5); P.mark(hu-.4,1.1,hu+.4,1.8,2); P.block(hu-.3,1.22,hu+.3,1.68); } }
  booths(K,S,P,2,front-.4,12);
  return tables(K,S,P,2,front-.4,{four:R()<.7,round:false,h:.75,pend:true,HC}); }

/* ===================================================================================================================
   Phase 3 (owner 2026-12-03): shops with aisles (grocery, convenience and gas-station shops, pharmacy, hardware, books and
   electronics) and showrooms (clothing, jewellery and opticians, furniture, florist, bikes, general shops, car dealers).
   Wall pieces follow every wall at its own angle (alongWalls); the goods on the shelves are coloured blocks, all one material
   with a colour each, so a whole supermarket's shelves are one draw call. No brand colours, logos or lettering. */
const CLOTH=[0x1f2a44,0x3a3a3a,0xe8e2d6,0x8a2a2a,0x2f5f4a,0xb8a888,0x6a7a8a,0xd8c0a0,0x4a3a5a,0xc8c8c8];
const FLOWERS=[0xe03a5a,0xf0c030,0xf0f0f0,0xd060a0,0xf08030,0x9060c0,0xe85050];
const pc=(R,a)=>a[Math.floor(R()*a.length)%a.length];
/* every wall of the room, cut into pieces len long and dep deep, standing against it; cb(cu, cv, angle, along) for each free
   spot, where along(t, o) gives the point t along the piece and o in from the wall. which: 'all', 'nofront' (not the wall
   you came in through), 'back' (walls facing you), 'sides'. */
function alongWalls(P,len,dep,which,cb,max,step,keep){ const q=P.q, n=q.length, sh=P.snug?Math.max(0,(P.snug-P.c/2)/2):0; let cnt=0;   /* P.snug: how far its back may reach into the wall's cells; its front may touch nothing */
  const order=[...Array(n).keys()].sort((x,y)=>Math.hypot(q[(y+1)%n][0]-q[y][0],q[(y+1)%n][1]-q[y][1])-Math.hypot(q[(x+1)%n][0]-q[x][0],q[(x+1)%n][1]-q[x][1]));   /* the longest walls first */
  for(const i of order){ const a=q[i], b=q[(i+1)%n], L=Math.hypot(b[0]-a[0],b[1]-a[1]); if(L<len+.3) continue;
    const eu=(b[0]-a[0])/L, ev=(b[1]-a[1])/L; let nu=-ev, nv=eu; if(!inPoly(q,(a[0]+b[0])/2+nu*.3,(a[1]+b[1])/2+nv*.3)){ nu=-nu; nv=-nv; }
    if(which==='nofront'&&nv>.7) continue; if(which==='back'&&nv>-.7) continue; if(which==='sides'&&Math.abs(nu)<.7) continue;
    let ang=Math.atan2(ev,eu);
    /* the room's walls are 0.2 m thick inside the outline (walk.js TH2): pieces stand against their inner face */
    for(let t=.45+len/2;t<=L-.45-len/2&&(!max||cnt<max);t+=step||len){ const cu=a[0]+eu*t+nu*(dep/2+.22), cv=a[1]+ev*t+nv*(dep/2+.22);
      if((keep&&!keep(cu,cv))||!(P.snug?P.freeR(cu+nu*sh,cv+nv*sh,len,dep-2*sh,ang,P.zone||1,Math.min(P.c/2,dep/2-sh-.01)):P.freeR(cu,cv,len,dep,ang,P.zone||1,P.c>.4?.3:0))) continue;   /* half-metre cells: the row along a square wall counts as wall, so look just past it */   /* P.zone 4: placing behind a counter or partition */
      const along=(tt,o)=>[cu+eu*tt+nu*(o-dep/2),cv+ev*tt+nv*(o-dep/2)];
      cb(cu,cv,ang,along,{nu,nv}); P.markR(cu,cv,len,dep,ang,2); P.blockR(cu,cv,len,dep,ang); cnt++; } }
  return cnt; }
/* wall shelving: a back panel, ends, shelves and goods, len long, dep deep, h high; pal = the aisle its goods come from (GOODS.CAT) */
function wallShelf(K,S,R,cu,cv,ang,along,len,dep,h,pal){ const lv=[]; for(let y=.12;y<h-.25;y+=h>2?.5:.42) lv.push(y);
  const bk=along(0,.02); K.box(S.shelf,bk[0],bk[1],h/2,len,h,.04,ang);
  const f0=along(0,dep), f1=along(0,dep+1), nu=f1[0]-f0[0], nv=f1[1]-f0[1], n0=Math.floor(R()*900)*2, gap=(lv[1]||.5)-lv[0]-.05;
  lv.forEach((y,i)=>{ const sc=along(0,dep/2); K.box(S.shelf,sc[0],sc[1],y,len,.03,dep,ang); K.row(pal,i,n0,f0[0],f0[1],y+.016,nu,nv,len-.04,dep-.05,gap); });
  for(const e of [-1,1]){ const s=along(e*(len/2-.012),dep/2); K.box(S.shelf,s[0],s[1],h/2,.024,h,dep,ang); } }
/* a cooler or freezer against a wall, len long: lit inside, glass doors with handles, goods on its shelves (cat; null = an empty case) */
function cooler(K,S,a,al,len,dep,cat,n0){ const b=(m,t,o,y,su,sy,sv)=>{ const q=al(t,o); K.box(m,q[0],q[1],y,su,sy,sv,a); }, f0=al(0,dep), f1=al(0,dep+1), nu=f1[0]-f0[0], nv=f1[1]-f0[1], h=len/2;
  b(S.cool,0,.03,1.05,len,2.1,.06); b(S.cool,0,dep/2,2.0,len,.2,dep); b(S.cool,0,dep/2,.09,len,.18,dep); for(const e of [-1,1]) b(S.cool,e*(h-.02),dep/2,1.05,.04,2.1,dep);
  b(S.coolIn,0,.07,1.05,len-.1,1.7,.02); b(S.coolIn,0,dep+.003,2.0,len-.12,.12,.01);
  if(cat) [.2,.62,1.04,1.46].forEach((y,i)=>{ const q=al(0,dep-.14); b(S.shelf,0,dep/2-.05,y,len-.08,.02,dep-.22); K.row(cat,i,n0,q[0],q[1],y+.012,nu,nv,len-.1,.46,.37); });
  const n=Math.max(1,Math.round(len/.8)), w=len/n; for(let i=0;i<=n;i++) b(S.dark,Math.max(-h+.02,Math.min(h-.02,-h+i*w)),dep,1.04,.045,1.72,.035);
  for(let i=0;i<n;i++){ const t=-h+(i+.5)*w; b(S.pane,t,dep,1.04,w-.05,1.68,.012); b(S.leg,t+w/2-.07,dep+.035,1.1,.02,.5,.02); } }
/* a gondola down the room (along v): double-sided shelves with goods, end caps */
function gondola(K,S,R,cu,v0,v1,h,pal,w,aisle){ w=w||1.2; const L=v1-v0, cv=(v0+v1)/2, cat=sd=>typeof pal==='function'?pal(cu+sd*(w+(aisle||2))/2):pal, n0=Math.floor(R()*900)*2, st=h>2?.55:.42;
  K.box(S.base,cu,cv,.06,w,.12,L); K.box(S.shelf,cu,cv,h/2,.05,h,L);
  for(let y=.14,i=0;y<h-.2;y+=st,i++){ K.box(S.shelf,cu,cv,y,w,.03,L); for(const sd of [-1,1]) K.row(cat(sd),i,n0+(sd>0?40:0),cu+sd*w/2,cv,y+.016,sd,0,L-.04,w/2-.07,st-.05); }
  /* the ends: a low display of one thing */
  for(const e of [-1,1]){ const v=e<0?v0:v1, c=cat(e), eh=Math.min(h,1.5); K.box(S.shelf,cu,v,eh/2,w,eh,.03); K.box(S.base,cu,v+e*.15,.06,w*.84,.12,.3); for(let y=.14,i=0;y<eh-.3;y+=.42,i++){ if(i) K.box(S.shelf,cu,v+e*.15,y,w*.84,.025,.3); K.row(c,1,n0+90+(e>0?4:0),cu,v+e*.3,y+.014,0,e,w*.82,.27,.37); } } }
/* gondolas in rows across the middle of [vA, vB]: aisle wide aisles between them, cut by a cross aisle every ~12 m */
function gondolas(K,S,P,R,vA,vB,o){ let n=0; const w=o.w||1.2, aisle=o.aisle||2;
  /* fit: start the rows where the most shelf stands (a small shop with counters along its walls) */
  let e0=o.edge||2.2; if(o.fit){ const ok=(u,v)=>P.free(u-.6,v,u+w+.6,v+P.c,.5), T=new Map(), len=u=>{ const k=Math.round(u*100); if(T.has(k)) return T.get(k); let s=0, r=0; for(let v=vA;v+P.c<=vB+P.c;v+=P.c){ if(v+P.c<=vB&&ok(u,v)) r+=P.c; else { if(r>=2.4) s+=r; r=0; } } T.set(k,s); return s; };
    let best=0; for(let e=1.5;e<1.5+w+aisle;e+=.15){ let s=0; for(let u=P.u0+e;u+w<=P.u1-1.5;u+=w+aisle) s+=len(u); if(s>best+.3){ best=s; e0=e; } } }
  if(o.at) o.at(e0); const cols=[]; for(let u=P.u0+e0;u+w<=P.u1-(o.fit?1.5:o.edge||2.2);u+=w+aisle) cols.push(u);
  cols.sort((a,b)=>Math.abs(a+w/2)-Math.abs(b+w/2));                 /* outward from the way in, so a capped store fills round the door */
  for(const u of cols){ if(n>=(o.max||99)) break;
    let run=null, hung=false; const flush=v1=>{ if(run!=null&&v1-run>=2.4){ gondola(K,S,R,u+w/2,run,v1,o.h,o.pal,w,aisle); if(o.put) o.put(u,w,run,v1); if(o.sign&&!hung){ hung=true; o.sign(u+w+aisle/2,run); } P.mark(u,run-.3,u+w,v1+.3,2); P.block(u,run-.3,u+w,v1+.3); n++; } run=null; };
    for(let v=vA;v<=vB;v+=P.c){ const ok=v+P.c<=vB&&P.free(u-.6,v,u+w+.6,v+P.c,.5); if(ok&&run==null) run=v; if(run!=null&&(!ok||v-run>=(o.run||12))){ flush(v); if(ok) v+=o.gap||2; } } flush(vB); }
  return n; }
/* A round black trash can, as in his photo (2026-12-27): a plain drum, a domed lid with a round opening in the top, a rivet on the side. r .26 m, .9 m tall. */
function trashCan(K,S,u,v){ if(window.BINCAN&&K.dyn){ K.dyn(u,v,gr=>BINCAN.make(gr,K,u,v)); return; }   /* the domed push-door can with its moving flap and lid: js/enh/bincan.js */
   const bm=K.mat(0x17181a,0x040404), lm=K.mat(0x1d1e20,0x050505), hole=K.mat(0x020202,0x000000), sc=K.mat(0x34353a,0x080808);
  K.cyl(bm,u,v,.46,.3,.92); K.cyl(lm,u,v,.025,.305,.05); K.cyl(sc,u,v,.1,.302,.08); K.cyl(lm,u,v,.905,.322,.07);   /* his photo: matte black drum, a lower band, scuffs low down, a thick rim ring round the top */
  for(let k=0;k<12;k++){ const t=k/12, r=.31*Math.cos(t*1.3); K.cyl(lm,u,v,.94+k*.011,Math.max(.1,r),.012); }   /* the lid is a dome: twelve thin discs, each smaller than the one below */
  K.box(hole,u,v+.15,1.03,.26,.06,.17); K.box(K.mat(0xaeb1b5,0x202224),u,v+.302,.82,.022,.03,.03); K.box(K.mat(0x2b2c30,0x070708),u,v+.299,.5,.012,.8,.012); }   /* the opening on the lid, a rivet below the rim, the faint seam */
/* A shopping cart: a blue frame, a wire basket (rails, no solid sides, so you see through it), a grey bumper at the front and a handle at the back, four small wheels. ax 0 = its length along u, 1 = along v; n of them nested in a row, each one 25 cm further in, as at a store door; only the first shows the whole basket. */
function carts(K,P,u,v,ax,n){ const fm=K.mat(0x1d3d90,0x050a1c), gm=K.mat(0x7e8388,0x1c1e20), wm=K.mat(0x17181a,0x060606), L=.98, Wd=.58;
  const B=(x,z,y,sx,sy,sz,m)=>K.box(m||fm,ax?u+z:u+x,ax?v+x:v+z,y,ax?sz:sx,sy,ax?sx:sz);
  for(let i=0;i<n;i++){ const o=i*.26, y0=i*.012;
    for(const s of [-1,1]){ B(o,s*Wd/2,.2+y0,L*1.1,.014,.014); for(const y of [.52,.62,.72,.82]) B(o,s*(Wd/2),y+y0,L*.94,.012,.012); B(o,s*(Wd/2),.94+y0,L*.96,.02,.02); for(let k=0;k<7;k++) B(o-L*.45+k*.15,s*(Wd/2),.73+y0,.012,.42,.012); }
    for(let k=0;k<7;k++) B(o-L*.5+k*.17,0,.2+y0,.014,.014,Wd);   /* the lower tray */
    for(let k=0;k<5;k++) B(o-L*.4+k*.2,0,.52+y0,.012,.012,Wd);                     /* the basket floor */
    for(const y of [.62,.72,.82]) B(o+L*.47,0,y+y0,.012,.012,Wd); B(o+L*.47,0,.94+y0,.02,.02,Wd);
    for(let k=0;k<5;k++) B(o+L*.47,-Wd/2+.06+k*(Wd-.12)/4,.73+y0,.012,.42,.012);
    for(const y of [.64,.78,.9]) B(o-L*.47,0,y+y0,.012,.012,Wd); for(let k=0;k<5;k++) B(o-L*.47,-Wd/2+.06+k*(Wd-.12)/4,.77+y0,.012,.34,.012);   /* the back, where the child seat folds */
    B(o-L*.53,0,1.06+y0,.03,.03,Wd+.02); for(const s of [-1,1]){ B(o-L*.5,s*(Wd/2-.01),1.0+y0,.03,.16,.03); }
    for(const sx of [-1,1]) for(const sz of [-1,1]) B(o+sx*L*.47,sz*(Wd/2),.94+y0,.075,.06,.075,gm);   /* grey plastic corners on the rim */
    B(o+L*.52,0,.2+y0,.05,.08,Wd-.06,gm); B(o+L*.52,0,.86+y0,.05,.1,Wd-.1,gm);
    for(const sx of [-1,1]) for(const sz of [-1,1]) K.cyl(wm,ax?u+sz*(Wd/2-.06):u+o+sx*L*.42,ax?v+o+sx*L*.42:v+sz*(Wd/2-.06),.06+y0,.04,.08); }
  const a=L/2+.1, b=(n-1)*.26+L/2+.1, w=Wd/2+.1; P.mark(ax?u-w:u-a,ax?v-a:v-w,ax?u+w:u+b,ax?v+b:v+w,2); P.block(ax?u-w:u-a,ax?v-a:v-w,ax?u+w:u+b,ax?v+b:v+w); }
/* checkout lanes across the front: belt counter, register, a lane light */
function checkouts(K,S,P,R,v,max){ let n=0;
  for(let u=P.u0+1;u+2.2<=P.u1-1&&n<max;u+=P.c){ if(!P.free(u,v,u+2.2,v+2.2)) continue;
    K.box(S.front,u+.45,v+1.1,.45,.8,.9,2.1); K.box(S.dark,u+.45,v+1.1,.91,.6,.02,1.9); K.box(S.dark,u+.45,v+.3,1.1,.35,.3,.3); K.box(S.screen,u+.45,v+.38,1.32,.3,.2,.03);
    K.cyl(S.leg,u+.1,v+2,1.05,.03,2.1); K.box(S.screen,u+.1,v+2,2.15,.25,.25,.08);
    P.mark(u,v,u+.9,v+2.2,2); P.mark(u+.9,v,u+2.2,v+2.2,3); P.block(u+.05,v,u+.85,v+2.15); n++; u+=2.2; }
  return n; }
/* a sales counter (cash wrap) beside the way in: counter, register */
function cashWrap(K,S,P,len){ len=len||2.4;
  for(const side of [1,-1]) for(let du=1.6;du<5;du+=.25){ const u=side*du-(side<0?len:0); for(let v=1.2;v<4;v+=P.c){
    if(v+1.35>(P.deskMax||1e9)||!P.free(u-.3,v-.4,u+len+.3,v+1.2)) continue;
    K.box(S.front,u+len/2,v+.4,.5,len,1,.75); K.box(S.top,u+len/2,v+.4,1.02,len+.06,.04,.8); K.box(S.dark,u+len*.3,v+.35,1.17,.32,.24,.28); K.box(S.screen,u+len*.3,v+.27,1.4,.3,.2,.03);
    P.mark(u-.2,v-.2,u+len+.2,v+1.1,2); P.block(u,v+.02,u+len,v+.78); return {at:[u+len*.7,v+1.13],reg:[u+len*.7,v-.42],to:[u+len*.7,v+.4],side}; } }
  return false; }
/* the desk of a place that serves you: beside the door, a shorter one where that does not fit, else at the back of a small room */
function wrapOr(K,S,P,len){ const w=cashWrap(K,S,P,len)||cashWrap(K,S,P,1.4); if(w) return w; const L2=1.3;
  for(let v=Math.min(4,P.D-1.6,(P.deskMax||1e9)-1.35);v>1.2;v-=.25) for(let k=0;k<20;k++){ const u=(k%2?-1:1)*k*.125-L2/2; if(!P.free(u-.1,v-.5,u+L2+.1,v+1.25)) continue;
    K.box(S.front,u+L2/2,v+.4,.5,L2,1,.6); K.box(S.top,u+L2/2,v+.4,1.02,L2+.06,.04,.66); K.box(S.dark,u+L2*.25,v+.35,1.17,.3,.24,.26); K.box(S.screen,u+L2*.25,v+.27,1.4,.28,.2,.03);
    P.mark(u,v-.5,u+L2,v+1.2,2); P.block(u,v+.08,u+L2,v+.72); return {at:[u+L2*.7,v+1.05],reg:[u+L2*.7,v-.4],to:[u+L2*.7,v+.4],side:u+L2/2>0?1:-1}; }
  return false; }
function storeSet(K,R,ty){
  const wood=ty==='books'?pc(R,[0x6e4a30,0x8a5a36,0xa77d54]):null;
  const S={shelf:K.mat(wood||pc(R,[0xd8d8d4,0xe8e6e0,0xbfc3c7]),0x181818), base:K.mat(0x3a3a3c,0x0c0c0c), goods:(()=>{ const m=K.mat(0xd2d2d2,0x080808); m.map=goodsTex(); return m; })(),
    front:K.mat(pc(R,[0x3a3a3c,0x6e6a64,0xd8d4cc,0x2f4a5a]),0x121212), top:K.mat(pc(R,[0xe8e4dc,0x2a2a2a,0xb8a888]),0x141414),
    dark:K.mat(0x2a2a2c,0x0a0a0a), leg:K.mat(0x3a3a3a,0x0c0c0c), screen:K.lit('screen'),
    cool:K.mat(0xeeeeec,0x2a2a2a), coolIn:K.glowMat(0xe8f4fa), rack:K.mat(hardwareRack(R),0x101010),
    cloth:K.mat(0xffffff,0x0a0a0a), glass:K.mat(0xbfd8e0,0x40505a), caseIn:K.glowMat(0xf6f2e8), uph:K.mat(pc(R,[0x6a6e74,0x8a7a64,0x3a4a5a,0x7a5a4a,0xb8b0a0]),0x141414),
    wood:K.mat(pc(R,[0x6e4a30,0x8a5a36,0xa77d54,0x3f2a1c]),0x141210), rug:K.mat(pc(R,[0x8a7a64,0x5a4a6a,0x6a7a6a,0xc8b8a0]),0x101010), shade:K.mat(0xf2ece0,0x3a3630),
    seat:K.mat(pc(R,[0x2b2b2b,0x5a3a24,0x6a6e74]),0x141414), top2:K.mat(pc(R,[0x6e4a30,0xe8e2d6]),0x141210), bucket:K.mat(0x3a4a3a,0x0c0c0c), flower:K.mat(0xffffff,0x101010),
    bike:K.mat(0xffffff,0x0c0c0c), tyre:K.mat(0x1a1a1a,0x060606), pane:K.mat(0xd8ecf4,0x20282c) };
  clear(S.glass,.3); clear(S.pane,.14);
  return finish(S,{[wood?'wood':'paint']:'shelf',paint:'base cool rack',laminate:'front',stone:'top',plastic:'dark',metal:'leg bucket',garment:'cloth',cloth:'uph shade',leather:'seat',wood:'wood top2',carpet:'rug',rubber:'tyre',leaf:'flower',smooth:'glass pane bike'}); }
const finish=(S,by)=>window.FINISH?FINISH.skin(S,by):S;
const clear=(m,o)=>{ m.transparent=true; m.opacity=o; m.depthWrite=false; return m; };
const hardwareRack=R=>pc(R,[0x3a5a8a,0x5a5f66,0x2f6a5a]);
/* the goods' faces: a row of narrow packages of different shades with label bands, greyscale so each block's own colour tints it
   (made once, shared by every store) */
let GTEX=null;
function goodsTex(){ if(GTEX) return GTEX; const c=document.createElement('canvas'); c.width=128; c.height=64; const x=c.getContext('2d'), R=prng(77);
  x.fillStyle='#fff'; x.fillRect(0,0,128,64);
  for(let px=0;px<128;){ const w=8+Math.floor(R()*10), g=150+Math.floor(R()*105); x.fillStyle='rgb('+g+','+g+','+g+')'; x.fillRect(px,0,w,64);
    const lb=200+Math.floor(R()*55); x.fillStyle='rgb('+lb+','+lb+','+lb+')'; x.fillRect(px+1,18+Math.floor(R()*14),w-2,10+Math.floor(R()*8));
    x.fillStyle='rgba(0,0,0,.35)'; x.fillRect(px+w-1,0,1,64); px+=w; }
  x.fillStyle='rgba(0,0,0,.25)'; x.fillRect(0,0,128,3);
  GTEX=new THREE.CanvasTexture(c); GTEX.anisotropy=4; return GTEX; }

/* a gas station shop: a coffee bar, a roller grill, a slush machine and a lottery / tobacco case along the side walls */
function gasBar(K,S,P,R){
  const cup=K.mat(0xf4f2ec,0x2a2a2a), brown=K.mat(0x8a4a2a,0x1a0e08), bun=K.mat(0xe0b878,0x201810), steel=K.mat(0x8e959c,0x101214,'metal'), glassC=[K.mat(0xd8283a,0x300a10),K.mat(0x2a7ad8,0x0a1830),K.mat(0x3ab04a,0x0a2010)], redM=K.mat(0xb02a2a,0x180808);
  const keepSide=(cu,cv)=>cv>2.6;
  alongWalls(P,2.4,.7,'sides',(cu,cv,a,al)=>{ const c=al(0,.35); K.box(S.front,c[0],c[1],.42,2.4,.84,.6,a); K.box(S.top,c[0],c[1],.86,2.44,.04,.64,a);
      for(const t of [-.8,-.2,.4]){ const d=al(t,.3); K.box(S.dark,d[0],d[1],1.12,.3,.5,.32,a); K.box(steel,d[0],d[1],.9,.3,.04,.32,a); const n=al(t,.46); K.cyl(S.screen?S.glass:S.glass,n[0],n[1],.95,.012,.04); }
      for(const t of [.85,1.0]){ const q=al(t,.3); K.cyl(cup,q[0],q[1],.99,.04,.2); K.cyl(cup,q[0],q[1],1.12,.045,.06); }
      const u=al(-1.05,.3); K.box(S.dark,u[0],u[1],.98,.32,.2,.4,a); },1,null,keepSide);
  alongWalls(P,1.2,.6,'sides',(cu,cv,a,al)=>{ const c=al(0,.3); K.box(steel,c[0],c[1],.42,1.1,.84,.5,a); K.box(S.dark,c[0],c[1],.88,1.14,.06,.54,a);
      for(let i=0;i<5;i++){ const d=al(-.45+i*.22,.3); K.box(i%2?brown:redM,d[0],d[1],.95,.14,.05,.34,a); K.box(bun,d[0],d[1],.99,.16,.04,.36,a); }
      const g=al(0,.3); K.box(S.glass,g[0],g[1],1.12,1.1,.3,.02,a); },1,null,keepSide);
  alongWalls(P,1.2,.6,'sides',(cu,cv,a,al)=>{ const c=al(0,.3); K.box(S.dark,c[0],c[1],.5,1.1,1,.55,a);
      for(let i=0;i<3;i++){ const d=al(-.36+i*.36,.32); K.cyl(glassC[i],d[0],d[1],1.22,.15,.45); K.cyl(S.dark,d[0],d[1],1.5,.16,.05); } },1,null,keepSide);
  alongWalls(P,1.8,.5,'sides',(cu,cv,a,al)=>{ const b=al(0,.25); K.box(S.dark,b[0],b[1],1.0,1.8,2.0,.4,a);
      for(let y=.55;y<1.9;y+=.38) for(let t=-.82;t<.85;t+=.2){ const d=al(t,.45); K.box(S.goods,d[0],d[1],y,.17,.3,.03,a,pc(R,[0xd8283a,0xf0f0f0,0x2a5aa8,0xe8c030,0x3a3a3a,0x3ab04a])); } },1,null,(cu,cv)=>cv>2.6);
}
/* a store you can buy from (js/enh/shopshelf.js): its register, staff places and displays, or null. Meijer and Walmart have their own room (stores.js) */
function sells(P,R,L,HC,A,K){ if(!window.SHOPSHELF||!window.SHOPCORE) return null; const f=SHOPCORE.profileOf(L.type,L.name,L.sub); return f&&f.flow==='shelf'?SHOPSHELF.plan(P,R,L,HC,f,A>=900,K):null; }
/* one clothes rack centred at u, v, if there is room for it */
function rack(K,S,P,R,own,u,v,round){ const su=round?1.2:1.8, sv=round?1.2:.9; if(!P.free(u-su/2-.5,v-sv/2-.5,u+su/2+.5,v+sv/2+.5,.6)) return false;
  if(round) roundRack(K,S,R,u,v,CLOTH); else straightRack(K,S,R,u,v,CLOTH); P.mark(u-su/2-.3,v-sv/2-.3,u+su/2+.3,v+sv/2+.3,2); P.block(u-su/2,v-sv/2,u+su/2,v+sv/2);
  if(own) for(const [y,s] of [[v-sv/2,-.6],[v+sv/2,.6]]) own.put('racks',[u-su/2+.1,y],[u+su/2-.1,y],[u,y+s]); return true; }
function aisles(K,P,R,L,HC){ const ty=L.type, S=brandUp(storeSet(K,R,ty),L.brand,'front'), A=P.rec.area||((P.u1-P.u0)*P.D);
  /* a shop you can buy from: its register, coffee bar and so on come from js/enh/shopshelf.js, which also keeps where everything is (own.put) */
  const own=sells(P,R,L,HC,A,K), prof=own&&own.prof, big=!!own&&own.big, small=A<450||!!own&&!big, gas=!!prof&&prof.id==='gas';
  const w=ty==='hardware'?1.4:1.2, aisle=ty==='hardware'?2.6:small?1.5:2.1, food=prof?!!prof.cold||gas:ty==='grocery'||ty==='gas';
  /* what each aisle sells: both sides of an aisle hold the same kind of thing, and the sign over it says which */
  const ORDER=prof&&(prof.aisle||!big&&prof.few)?prof.aisle||prof.few:own&&!big?['snacks','canned','snacks','household','drinks','breakfast']:small?['snacks','canned','drinks','household','breakfast']:['breakfast','canned','snacks','baking','drinks','household','pets','health'], off=K.seed%ORDER.length;
  const bin={u:P.u0}, noOf=u=>Math.max(0,Math.floor((u-bin.u)/(w+aisle))), left=P.freshLeft!=null?P.freshLeft:K.seed%2, dept=big&&prof.dept||null, dHi=Math.min(P.u1,Math.max(P.u0,-65)+130), dLo=Math.max(P.u0,dHi-130), nA=Math.max(1,Math.floor((P.u1-P.u0)/(w+aisle))),   /* left: the side the fresh food is on; dLo to dHi: the departments, near the door you came in by even when the store runs on for another 100 m */
    catOf=dept?u=>{ const m=bin.u+(noOf(u)+.5)*(w+aisle), k=Math.max(0,Math.min(.999,(left?m-P.u0:P.u1-m)/Math.max(1,P.u1-P.u0)));   /* owner 2026-12-24: all the food on the fresh side, all the home things on the other, every aisle filled: k = how far from the fresh end */
      return k<.5?FOODL[Math.floor(k*2*FOODL.length)]:HOMEL[Math.floor((k-.5)*2*HOMEL.length)]; }:u=>ORDER[(noOf(u)+off)%ORDER.length], FOOD=dept?/canned|breakfast|snacks|baking|drinks|wine/:/canned|breakfast|snacks|baking|drinks|wine|household/, FOODL=dept?dept.filter(q=>/canned|breakfast|snacks|baking|drinks|wine/.test(q)):[], HOMEL=dept?dept.filter(q=>!/canned|breakfast|snacks|baking|drinks|wine/.test(q)):[], wallAt=u=>dept?catOf(u):wallCat;
  const pal=food||prof&&prof.aisle?catOf:ty==='pharmacy'?'health':ty==='hardware'?'hardware':/^(electronics|video_games|mobile_phone|computer|music)$/.test(L.sub||'')?'media':/^(gift|toys|games|antiques)$/.test(L.sub||'')?'gifts':'books', wallCat=prof&&prof.wall?prof.wall:food?(small?'snacks':'household'):pal;
  if(dept) K.signHex='#1c4b8c';   /* his photo (2026-12-25): blue aisle signs hung high under the roof */
  const sy=dept?Math.min(HC-.8,4.6):Math.min(HC-.45,2.9), hangSign=(u,v,c)=>{ const y=sy; K.sign(u,v,y,null,c); for(const s of [-.5,.5]) K.cyl(S.leg,u+s,v,(HC+y+.31)/2,.008,HC-y-.31); }; if(own) own.rk=0;
  const ws=[], wallSign=(al,cat,nn)=>{ if(!dept||HC<3.2||ws.length>=30) return; const p=al(0,.35); if(ws.some(o=>o.c===cat&&Math.hypot(o.u-p[0],o.v-p[1])<9)) return; ws.push({c:cat,u:p[0],v:p[1]}); K.sign(p[0],p[1],Math.min(HC-.35,2.85),null,cat,Math.abs(nn.nu)>Math.abs(nn.nv)?Math.PI/2:0); };   /* the same sign over the shelves along the walls: what each stretch of wall sells */
  let front=small||own?1:checkouts(K,S,P,R,2.4,Math.max(2,Math.min(12,Math.floor((P.u1-P.u0)/6))));
  if((small||!front)&&!own) cashWrap(K,S,P,ty==='pharmacy'?2.4:2);
  const vA=big?own.front:small?2.2:(front?5.6:3);
  /* a few wide walkways with no shelves (owner 2026-12-28: "make a few walkways without shelves"): straight back from each door and up the middle between them, one across the store halfway. walkOf(half width) = their strips; a strip half a metre wide takes out one row of shelves, which leaves about 4.9 m */
  const WALKS=dept?[...new Set((own.doorsU&&own.doorsU.length>1?[...own.doorsU,(own.doorsU[0]+own.doorsU[1])/2]:[0]).map(u=>Math.round(u*10)/10))]:[], vMid=dept?vA+(P.D-2.6-vA)*.5:0;
  const walkOf=(h,hv)=>{ const st=(a,b,c,d)=>P.each(Math.max(P.u0,a),Math.max(P.v0,b),Math.min(P.u1,c),Math.min(P.v1,d),k=>{ if(P.st[k]===1) P.st[k]=3; }); for(const u of WALKS) st(u-h,vA,u+h,P.D-2.6); if(dept) st(P.u0+2.2,vMid-hv,P.u1-2.2,vMid+hv); }; if(dept) walkOf(.5,1.7);
  // back wall: coolers (food and gas-station shops) or tall shelving; pharmacy: shelving and a counter in front of it
  if(food){ let k=0; alongWalls(P,2.4,.85,'back',(cu,cv,a,al,nn)=>{ if(dept&&!FOOD.test(catOf(cu))){ const q=catOf(cu); wallShelf(K,S,R,cu,cv,a,al,2.4,.6,2.2,q); wallSign(al,q,nn); own.put(q,al(-1.1,.6),al(1.1,.6),al(0,1.2)); return; }
    const c=prof?(prof.cold||['drinks','drinks','cooler','drinks','freezer'])[k%(prof.cold||[1,2,3,4,5]).length]:ty==='gas'?'drinks':(k+K.seed)%7>4?'freezer':'cooler'; cooler(K,S,a,al,2.4,.85,c,k*2); wallSign(al,c,nn); if(own) own.put(c==='drinks'?'cold':c,al(-1.1,.85),al(1.1,.85),al(0,1.45)); k++; },own&&!big?8:0,own&&!big?.25:0); }
  else alongWalls(P,2.4,.6,'back',(cu,cv,a,al)=>{ wallShelf(K,S,R,cu,cv,a,al,2.4,.6,ty==='hardware'?2.6:2,wallCat); if(own) own.put(wallCat,al(-1.1,.6),al(1.1,.6),al(0,1.2)); });
  if(ty==='pharmacy'||dept){ const hs=dept?[...Array(nA).keys()].map(i=>P.u0+(i+.5)*(w+aisle)).filter(u=>catOf(u)==='health'):[0], m=hs.length?(hs[0]+hs[hs.length-1])/2-2.4*(dept?1:0):0; const wide=dept&&hs.length?Math.max(3,(hs[hs.length-1]-hs[0])/2):3;
    /* a big store's back wall is seldom straight: from the back of the room to the first place with room for the counter and somebody behind it */
    const deep=u=>{ if(!dept) return P.D-2.6; for(let v=P.D-2;v>P.D*.4;v-=P.c) if(P.free(u-.2,v-.3,u+5,v+1.8)) return v; return P.D; };
    for(let u=m-wide;u<=m+wide;u+=P.c){ const v=deep(u); if(P.free(u-.2,v,u+5,v+.9)){ K.box(S.front,u+2.4,v+.4,.55,4.8,1.1,.75); K.box(S.top,u+2.4,v+.4,1.12,4.86,.04,.8); P.mark(u,v-.1,u+4.8,v+1,2); P.block(u,v,u+4.8,v+.8);
    /* the pharmacist, behind the counter */ if(dept){ P.mark(u-.6,v-1.8,u+5.4,v-.1,3); if(HC>3) hangSign(u+2.4,v-.2,'rx'); } if(own) own.staff.push({job:'rx',at:[u+1.7,v+1.18],to:[u+1.7,v+.4],say:['Hi! Do you have a question about something?','Hello! I\'ll be right with you.','Hi there! Feeling all right?']}); break; } } }
  if(ty==='gas'&&!own) gasBar(K,S,P,R);
  // side walls: shelving (coolers along one side in a supermarket too)
  alongWalls(P,2.4,.6,'sides',(cu,cv,a,al,nn)=>{ const q=wallAt(cu); wallShelf(K,S,R,cu,cv,a,al,2.4,.6,ty==='hardware'?2.6:ty==='books'?2.1:1.9,q); wallSign(al,q,nn); if(own) own.put(q,al(-1.1,.6),al(1.1,.6),al(0,1.2)); });
  /* fruit and vegetables: low wooden tables heaped with crates. A supermarket keeps a front corner for them, before the aisles are laid out */
  let pn=0; const produce=(ua,ub,vb,max)=>{ let i=0; for(let v=vA;v<vb&&i<max;v+=P.c) for(let u=ua;u+2<ub&&i<max;u+=P.c){ if(!P.free(u-.9,v-.9,u+2.7,v+2.1,1)) continue;
    K.box(S.wood,u+.9,v+.6,.32,1.66,.64,1.06); K.box(S.wood,u+.9,v+.6,.665,1.8,.05,1.2);
    if(window.GOODS) for(let t=0;t<6;t++){ const e=t<3?-1:1; K.bay(GOODS.crate(pn*3+t),u+.9+((t%3)-1)*.585,v+.6+e*.585,.69,0,e); }   /* six crates, three a side */
    P.mark(u-.6,v-.6,u+2.4,v+1.8,2); P.block(u,v,u+1.8,v+1.2); if(own){ own.put('produce',[u+.1,v],[u+1.7,v],[u+.9,v-.6]); own.put('produce',[u+.1,v+1.2],[u+1.7,v+1.2],[u+.9,v+1.8]); } i++; pn++; u+=3; } };
  if(prof&&prof.id==='market'&&small) produce(P.u0+1.4,P.u1-1.4,P.D*.6,A>160?3:1);
  if(ty==='grocery'&&!small){ const wd=Math.min(dept?16:12,(P.u1-P.u0)*.3), pL=dept?dLo:P.u0, pR=dept?dHi:P.u1; if(wd>4.5) produce(left?pL+1.4:pR-1.4-wd,left?pL+1.4+wd:pR-1.4,Math.min(vA+9.5,P.D*.5),dept?20:12); }
  /* clothes on racks in the middle, as you come past the checkouts */
  if(dept){ const W=(dHi-dLo)*.15, vB=Math.min(vA+26,P.D*.5); let i=0; S.cloth=K.mat(0xffffff,0x0a0a0a,'garment'); for(let v=vA+1.6;v<vB;v+=2.8,i++) for(let u=-W,j=0;u<=W&&own.rk<36;u+=3,j++) if(rack(K,S,P,R,own,u,v,(i+j)%2===0)) own.rk++;
    if(own.rk&&HC>3) hangSign(0,vA+.2,'clothes'); if(pn&&HC>3) hangSign(left?dLo+7:dHi-7,vA-.4,'fresh'); }
  // the middle: gondolas
  const h=ty==='hardware'?2.6:ty==='books'?1.6:ty==='grocery'&&!small?1.9:1.5;
  if(ty==='hardware'){ S.shelf=S.rack; }
  let n=gondolas(K,S,P,R,dept&&own.doorsU?own.base+1.6:vA,P.D-2.6,{h,pal,w,aisle:dept?1.85:aisle,run:dept?24:12,gap:dept?1.7:2,fit:!!own,at:e=>{ bin.u=P.u0+e-aisle-w/2; },   /* count the aisles from where they really are */
    put:own&&((u,w,a,b)=>{ for(const s of [-1,1]){ const x=u+w/2+s*w/2; own.put(catOf(x+s*aisle/2),[x,a],[x,b],[x+s*.6,(a+b)/2]); } }),edge:small?1.6:2.4,max:dept?380:A>4000?(ty==='hardware'?60:90):60,
    sign:ty==='grocery'&&!small&&HC>3?(u,v)=>{ const y=sy; K.sign(u,v+.6,y,noOf(u)+1,catOf(u)); for(const s of [-.5,.5]) K.cyl(S.leg,u+s,v+.6,(HC+y+.31)/2,.008,HC-y-.31); }:null});
  if(dept) walkOf(1.7,1.7);   /* and nothing else on them either */
  /* what he photographed at the front of a Meijer (2026-12-27): rows of blue carts nested at the doors' sides, and round black trash cans beside the self-checkouts */
  if(dept){ let nc=0; for(let u=P.u0+8;u<P.u1-6&&nc<6;u+=17){ const v=vA-1.0; if((!own.doorsU||own.doorsU.every(e=>Math.abs(u+.6-e)>5))&&P.free(u-.7,v-.5,u+2.0,v+.5,.3,own.doorsU?3:1)){ carts(K,P,u+.5,v,0,4); nc++; } }
    let nt=0; for(let u=P.u0+3;u<P.u1-2&&nt<14;u+=22) for(let d=0;d<8;d++){ const uu=u+(d%2?1:-1)*(d>>1)*.9; if((!own.doorsU||own.doorsU.every(e=>Math.abs(uu-e)>3.5))&&P.free(uu-.4,vA-1.6,uu+.4,vA-.8,.3,own.doorsU?3:1)){ trashCan(K,S,uu,vA-1.2); P.mark(uu-.33,vA-1.53,uu+.33,vA-.87,2); P.block(uu-.3,vA-1.5,uu+.3,vA-.9); nt++; break; } } }
  /* concrete columns (his photo): square, pale grey, in the aisles on a grid; each is blocked off so nobody walks through one */
  if(dept){ const cm=K.mat(0xc4c4bf,0x2c2c2a,'drywall'), cb=K.mat(0x8f918f,0x1c1c1c); let nc=0; for(let v=vA+7,vi=0;v<P.D-4&&nc<90;v+=14,vi++) for(let k=(vi%2)*2;k<nA&&nc<90;k+=4){ const u=bin.u+(k+.5)*(w+aisle); if(u<P.u0+2||u>P.u1-2||!P.free(u-.5,v-.5,u+.5,v+.5,.3)) continue;
      K.box(cm,u,v,HC/2,.62,HC,.62); K.box(cb,u,v,.45,.7,.9,.7); P.mark(u-.4,v-.4,u+.4,v+.4,2); P.block(u-.33,v-.33,u+.33,v+.33); nc++; } }
  /* open floor left over: more of the same */
  if(ty==='grocery'&&!small) produce(P.u0+2,P.u1-2,P.D-3,14);
  if(ty==='books'){ for(let i=0,v=vA;i<3&&v<P.D-4;v+=P.c){ const u=-.6; if(P.free(u-.5,v-.5,u+1.7,v+1.4,.8)){ K.box(S.wood,u+.6,v+.45,.4,1.2,.8,.9); for(const e of [-1,1]) K.row(typeof pal==='function'?pal(0):pal,1,i*4+(e>0?2:0),u+.6,v+.45+e*.44,.8,0,e,1.16,.42); P.mark(u-.3,v-.3,u+1.5,v+1.2,2); P.block(u,v,u+1.2,v+.9); if(own) for(const [y,s] of [[v,-.6],[v+.9,.6]]) own.put(typeof pal==='function'?pal(0):pal,[u+.05,y],[u+1.15,y],[u+.6,y+s]); i++; v+=3; } } }
  return n; }

/* floor pieces spread evenly over the free floor between vA and vB: a grid du x dv (stretched in a big room so `max` pieces
   cover it all instead of crowding the front), alternate rows staggered; fn(u, v, i, j) places one centred there and says
   whether it did */
function spread(P,vA,vB,du,dv,max,fn,want){ let fa=0; for(let k=0;k<P.st.length;k++) if(P.st[k]===(want||1)){ const v=P.v0+(Math.floor(k/P.nu)+.5)*P.c; if(v>=vA&&v<=vB) fa+=P.c*P.c; }
  const N=Math.min(max,fa/(du*dv)); if(N<1) return 0; const f=Math.max(1,Math.sqrt(fa/(N*du*dv))), su=du*f, sv=dv*f; let n=0;
  for(let v=vA+dv/2,j=0;v<=vB-dv/2+.01&&n<max;v+=sv,j++) for(let u=P.u0+su/2+(j%2?su/4:0),i=0;u<P.u1-du/2&&n<max;u+=su,i++) if(fn(u,v,i,j)) n++;
  return n; }
/* a clothes rack: round (garments all round a ring) or straight (a bar with garments along it) */
function roundRack(K,S,R,cu,cv,pal){ K.cyl(S.leg,cu,cv,.7,.025,1.35); K.cyl(S.leg,cu,cv,.015,.3,.03); const c0=pc(R,pal), c1=pc(R,pal);
  for(let i=0;i<24;i++){ const t=i/24*Math.PI*2; K.garm(S.cloth,cu+Math.cos(t)*.44,cv+Math.sin(t)*.44,.93,.46,.74+(i%6>3?.05:0),.045,t,i%6<4?c0:c1); }   /* on a ring on top */ for(let i=0;i<12;i++){ const t=(i+.5)/12*Math.PI*2; K.box(S.leg,cu+Math.cos(t)*.44,cv+Math.sin(t)*.44,1.33,.235,.022,.022,t+Math.PI/2); } for(const t of [0,Math.PI/2]) K.box(S.leg,cu,cv,1.33,.88,.018,.018,t); }
function straightRack(K,S,R,cu,cv,pal){ for(const du of [-.75,.75]){ K.cyl(S.leg,cu+du,cv,.75,.02,1.5); K.box(S.leg,cu+du,cv,.02,.05,.03,.5); } K.box(S.leg,cu,cv,1.48,1.55,.03,.03);
  const c0=pc(R,pal), c1=pc(R,pal), c2=pc(R,pal); for(let u=-.68,i=0;u<.7;u+=.09,i++) K.garm(S.cloth,cu+u,cv,1.07,.48,.76+(i%5>2?.05:0),.045,Math.PI/2,i<5?c0:i<11?c1:c2); }
function sofaSet(K,S,cu,cv){ K.box(S.rug,cu,cv,.006,3,.012,2.4); K.box(S.uph,cu,cv-.75,.25,2.1,.42,.9); K.box(S.uph,cu,cv-1.12,.6,2.1,.5,.2); for(const s of [-1,1]) K.box(S.uph,cu+s*1,cv-.75,.42,.15,.4,.9);
  K.box(S.wood,cu,cv+.2,.4,1.1,.05,.6); for(const a of [-.48,.48]) for(const b of [-.24,.24]) K.box(S.wood,cu+a,cv+.2+b,.2,.04,.38,.04);
  K.cyl(S.leg,cu+1.35,cv-.9,.8,.015,1.6); K.cyl(S.shade,cu+1.35,cv-.9,1.55,.18,.25); K.cyl(S.leg,cu+1.35,cv-.9,.01,.15,.02); }
function bedSet(K,S,cu,cv){ K.box(S.wood,cu,cv,.2,1.7,.4,2.15); K.box(S.cloth,cu,cv+.05,.48,1.6,.18,2.0,0,0xe8e4dc); K.box(S.wood,cu,cv-1.1,.65,1.75,1.1,.08); for(const s of [-.4,.4]) K.box(S.cloth,cu+s,cv-.8,.6,.6,.12,.35,0,0xf4f2ee);
  for(const s of [-1.25,1.25]){ K.box(S.wood,cu+s,cv-.85,.3,.5,.6,.45); K.cyl(S.shade,cu+s,cv-.85,.75,.12,.22); } }
function diningVignette(K,S,cu,cv){ K.box(S.rug,cu,cv,.006,2.8,.012,2.4); table(K,{top:S.top2,leg:S.leg},cu,cv,1.6,.9,.75,false);
  const C={seat:S.seat,leg:S.leg}; chair(K,C,cu-.45,cv-.7,0); chair(K,C,cu+.45,cv-.7,0); chair(K,C,cu-.45,cv+.7,1); chair(K,C,cu+.45,cv+.7,1); }
function bike(K,S,R,cu,cv,col){ for(const du of [-.53,.53]){ K.disc(S.tyre,cu+du,cv,.34,.34,.035); K.disc(S.bike,cu+du,cv,.34,.27,.04,0); }
  K.box(S.bike,cu,cv,.72,.95,.035,.035,0,col); K.box(S.bike,cu+.12,cv,.52,.035,.42,.035,0,col); K.box(S.bike,cu-.25,cv,.52,.5,.035,.035,0,col);
  K.box(S.dark,cu-.3,cv,.98,.24,.05,.1); K.box(S.dark,cu+.45,cv,1.0,.04,.04,.5); K.cyl(S.leg,cu+.45,cv,.86,.015,.26); }

function showroom(K,P,R,L,HC,g){ const ty=L.type, S=brandUp(storeSet(K,R,ty),L.brand,'front'), A=P.rec.area||((P.u1-P.u0)*P.D);
  if(ty==='car') return dealer(K,S,P,R,HC,g,L);
  const own=sells(P,R,L,HC,A,K), put=(k,a,b,at)=>{ if(own) own.put(k,a,b,at); }, vF=own&&own.big?own.front:0, round4=(k,u0,v0,u1,v1)=>{ const m=(u0+u1)/2; put(k,[u0+.1,v0],[u1-.1,v0],[m,v0-.6]); put(k,[u0+.1,v1],[u1-.1,v1],[m,v1+.6]); };   /* from in front and from behind */
  if(!own) cashWrap(K,S,P,ty==='jewelry'?1.8:2.4);
  let n=0;
  if(ty==='clothing'){
    // fitting rooms against the back wall: cubicles with side panels and a curtain
    alongWalls(P,1.25,1.4,'back',(cu,cv,a,al)=>{ for(const t of [-.6,.6]){ const q=al(t,.7); K.box(S.front,q[0],q[1],1.05,.05,2.1,1.4,a); } const c=al(0,1.38); K.box(S.cloth,c[0],c[1],1.08,1.15,1.9,.03,a,pc(R,[0x5a2a3a,0x2f3f5a,0xb8a888,0x3a4a3a])); },4);
    alongWalls(P,2.4,.5,'sides',(cu,cv,a,al)=>{ wallShelf(K,S,R,cu,cv,a,al,2.4,.5,2,'folded'); put('folded',al(-1.1,.5),al(1.1,.5),al(0,1.1)); });
    n=spread(P,vF||2.4,P.D-1.6,2.9,2.7,70,(u,v,i,j)=>{ return rack(K,S,P,R,own,u,v,(i+j)%2===0); });
    return n; }
  if(ty==='jewelry'){
    const caseAt=(cu,cv,a,len)=>{ K.box(S.front,cu,cv,.42,len,.84,.55,a); K.box(S.caseIn,cu,cv,.86,len-.06,.03,.5,a); K.box(S.glass,cu,cv,1.0,len,.26,.56,a);
      /* velvet pads with rings and bracelets under the glass */
      const ca=Math.cos(a), sa=Math.sin(a), gold=0xe0b050, silver=0xd8dee4; for(let t=-len/2+.22,i=0;t<len/2-.1;t+=.3,i++) for(const o of [-.12,.12]){ const x=cu+ca*t-sa*o, y=cv+sa*t+ca*o; K.box(S.cloth,x,y,.89,.22,.03,.17,a,i%2?0x2a2f4a:0x4a2030); for(let q=-1;q<2;q++) K.cyl(S.bike,x+ca*q*.06,y+sa*q*.06,.912,q?.013:.024,.012,(i+q)%2?gold:silver); } };
    alongWalls(P,1.8,.56,'nofront',(cu,cv,a,al)=>{ caseAt(cu,cv,a,1.8); put('case',al(-.8,.56),al(.8,.56),al(0,1.15)); });
    for(let v=vF||3;v<P.D-2.5;v+=P.c) for(let u=-2.5;u<2;u+=P.c){ if(P.free(u-1,v-1,u+2.8,v+1.6,1)){ caseAt(u+.9,v+.28,0,1.8); P.mark(u-.4,v-.4,u+2.2,v+1,2); P.block(u,v,u+1.8,v+.56); round4('case',u,v,u+1.8,v+.56); n++; v+=2.6; break; } }
    return n; }
  if(ty==='furniture'){
    const kinds=[sofaSet,bedSet,diningVignette];
    n=spread(P,vF||2.4,P.D-1,4.4,4.2,20,(u,v)=>{ if(!P.free(u-1.9,v-1.8,u+1.9,v+1.8,.5)) return false;
      pc(R,kinds)(K,S,u,v); P.mark(u-2,v-1.9,u+2,v+1.9,2); P.block(u-1.3,v-1.3,u+1.3,v+1.3); return true; });
    return n; }
  if(ty==='florist'){ const FL=own&&window.SHOPWARES?own.prof.menu.filter(m=>m.at==='flowers'):null; let nf=0;
    alongWalls(P,2.2,.8,'back',(cu,cv,a,al)=>{ cooler(K,S,a,al,2.2,.8,null,0); put('flowers',al(-1,.8),al(1,.8),al(0,1.4));
      for(let t=-.8;t<=.85;t+=.4) for(const y of [.35,.95]){ const q=al(t,.5); K.cyl(S.bucket,q[0],q[1],y,.13,.28); K.posy(S.flower,q[0],q[1],y+.31,.19,.36,pc(R,FLOWERS)); } });
    n=spread(P,vF||2.4,P.D-1.8,2.5,2.1,10,(cu,cv)=>{ const u=cu-.7, v=cv-.5; if(!P.free(u-.4,v-.4,u+1.8,v+1.4,.6)) return false; round4('flowers',u,v,u+1.4,v+1);
      /* real bunches in buckets, the nearest stands only: they are made of many small parts */ if(FL&&nf<4){ nf++; SHOPSHELF.PIECE.flowers(own.F.at(u+.7,v+.5,0,0),1.4,FL.slice(nf%FL.length).concat(FL.slice(0,nf%FL.length)),own.wood,3); P.mark(u-.3,v-.3,u+1.7,v+1.3,2); P.block(u,v,u+1.4,v+1); return true; }
      for(let st=0;st<3;st++){ K.box(S.wood,u+.7,v+.2+st*.35,.15+st*.25,1.4,.3+st*.5,.32); for(let t=0;t<4;t++){ const bu=u+.2+t*.33, bv=v+.2+st*.35, y=.3+st*.5; K.cyl(S.bucket,bu,bv,y+.12,.12,.24); K.posy(S.flower,bu,bv,y+.39,.17,.32,pc(R,FLOWERS)); } }
      P.mark(u-.3,v-.3,u+1.7,v+1.3,2); P.block(u,v,u+1.4,v+1); return true; });
    return n; }
  if(ty==='bicycle'){
    const cols=[0xc23a2b,0x2f5f8a,0x2b2b2b,0xe8e2d6,0x3f7f4a,0xd8702a,0x6a7a8a];
    n=spread(P,vF||2.4,P.D-1.5,2.3,1.0,36,(u,v)=>{ if(!P.free(u-.95,v-.35,u+.95,v+.35,.4)) return false; bike(K,S,R,u,v,pc(R,cols)); P.mark(u-.95,v-.3,u+.95,v+.3,2); P.block(u-.85,v-.15,u+.85,v+.15); return true; });
    alongWalls(P,2.4,.6,'back',(cu,cv,a,al)=>{ const b=al(0,.3); K.box(S.wood,b[0],b[1],.45,2.4,.9,.6,a); },2);
    return n; }
  // a general shop: shelving round the walls, display tables, a gondola or two
  alongWalls(P,2.4,.5,'nofront',(cu,cv,a,al)=>{ wallShelf(K,S,R,cu,cv,a,al,2.4,.5,1.9,'gifts'); put('gifts',al(-1.1,.5),al(1.1,.5),al(0,1.1)); });
  n+=spread(P,vF||2.6,P.D-1.8,3.2,3,8,(cu,cv,i,j)=>{ const u=cu-.7, v=cv-.4; if(!P.free(u-.7,v-.7,u+2.1,v+1.5,.8)) return false;
    K.box(S.wood,u+.7,v+.4,.38,1.4,.76,.8); for(const e of [-1,1]) K.row('gifts',1,(i+j*5)*4+(e>0?2:0),u+.7,v+.4+e*.39,.76,0,e,1.3,.37);
    P.mark(u-.4,v-.4,u+1.8,v+1.2,2); P.block(u,v,u+1.4,v+.8); round4('gifts',u,v,u+1.4,v+.8); return true; });
  return n; }

/* a car dealer: the game's own original traffic designs (js/enh/vehicles.js), seeded colours, angled on the showroom floor;
   sales desks along the side walls, a reception counter by the door */
function dealer(K,S,P,R,HC,g,L){ const V=window.YD&&YD.VEH; let n=0;
  const SD=Object.assign({steelD:S.leg,white:S.cloth||S.top},S), sv=P.sv={posts:[],wait:[],type:[],lifts:[],desk:wrapOr(K,S,P,2.4),q:null}; let nd=0; for(let v=2.2;v<Math.min(P.D-2,9)&&nd<2;v+=.5) for(const s of [-1,1]) for(let u=1.6;u<Math.min(9,P.u1)&&nd<2;u+=.5) if(talkDesk(K,SD,P,s*u,v)){ nd++; break; }
  alongWalls(P,1.6,.8,'sides',(cu,cv,a,al,nr)=>{ const d=al(0,.4); K.box(S.top,d[0],d[1],.74,1.6,.04,.8,a); K.box(S.front,d[0],d[1],.36,1.5,.72,.05,a); const m=al(0,.2); K.box(S.screen,m[0],m[1],1.02,.5,.32,.03,a);
    const c=al(0,1.25); chair(K,{seat:S.seat,leg:S.leg},c[0],c[1],nr.nu>0?3:2); P.mark(c[0]-.4,c[1]-.4,c[0]+.4,c[1]+.4,2); },6,4.5,(cu,cv)=>P.u1-P.u0>9.5||cv>P.D*.6);   /* a narrow room: only at the back, or they shut off the way past the sales desks */
  waitChairs(K,S,P,(cu,cv)=>cv<4.5,1); const done=()=>{ serve(K,SD,P,L); return n; };
  if(!V||!V.show) return done();
  const cars=CUR_CARS, inRoom=o=>{ if(o.isMesh){ o.frustumCulled=false; o.renderOrder=1; } };
  n+=spread(P,2.6,P.D-.8,4.6,7.2,5,(cu,cv)=>{ if(!P.free(cu-1.8,cv-3.2,cu+1.8,cv+3.2,.6)) return false;
    const key=pc(R,V.SHOW.filter(k=>!/garbage|tractor|plow/.test(k))), col=pc(R,V.REAL[key].colors), turn=(R()-.5)*.9;
    const car=safe0(()=>V.show(key,col,inRoom)); if(!car) return false;
    const xy=P.xy(cu,cv); car.position.set(xy[0],0,-xy[1]); car.rotation.y=Math.atan2(P.Rt[1],P.Rt[0])+turn; car.traverse(inRoom);
    g.add(car); cars.push(car); P.mark(cu-1.7,cv-3.1,cu+1.7,cv+3.1,2); P.blockR(cu,cv,5.2,2.2,Math.PI/2+turn); const nm=safe0(()=>CARS[key].name); sv.posts.push({k:'look',spot:[cu-2.05,cv-.4],to:[cu,cv],y:1.0,txt:nm?nm+'. Somebody at the desk can tell you more.':null}); return true; });
  return done(); }
const safe0=f=>{ try{ return f(); }catch(e){ console.warn('[interiors]',e&&e.message||e); return null; } };
let CUR_CARS=[];

/* ===================================================================================================================
   Phase 4 (owner 2026-12-03): service counters — banks (and insurance, estate agents, travel agents), post offices, clinics
   (doctors, dentists, vets), salons (hair, beauty, massage, tattoo) and laundromats / dry cleaners. */
// the stretches of the room's inside along the line v = const: [[u0, u1], …]
function lineSegs(P,v){ const q=P.q, xs=[]; for(let i=0;i<q.length;i++){ const a=q[i], b=q[(i+1)%q.length]; if((a[1]>v)!==(b[1]>v)) xs.push(a[0]+(v-a[1])*(b[0]-a[0])/(b[1]-a[1])); }
  xs.sort((a,b)=>a-b); const o=[]; for(let i=0;i+1<xs.length;i+=2) o.push([xs[i],xs[i+1]]); return o; }
// how far in the room goes along u = const from v (the first wall met)
function vSpan(P,u,v){ let w=v; while(true){ const k=P.cell(u,w+P.c); if(k<0||!P.st[k]) return w; w+=P.c; if(w>P.v1) return w; } }
/* a waiting area: chairs against the walls (not the front), four to a 2.2 m piece, only where keep(cu, cv) */
function waitChairs(K,S,P,keep,max){ return alongWalls(P,2.2,.62,'nofront',(cu,cv,a,al,nr)=>{ const f=Math.abs(nr.nv)>=Math.abs(nr.nu)?(nr.nv>0?0:1):(nr.nu>0?2:3);
    for(let t=-.78;t<.8;t+=.52){ const c=al(t,.32), s=chair(K,S,c[0],c[1],f); s.out=al(t,1.02); if(P.sv) P.sv.wait.push(s); } },max,null,keep); }
/* queue posts with belts: a lane from the counter at v back toward the door, centred on u */
function queueLane(K,S,P,u,v,len){ for(const du of [-.5,.5]){ for(let t=0;t<=len+.01;t+=1.2){ K.cyl(S.leg,u+du,v-t,.48,.028,.96); K.cyl(S.leg,u+du,v-t,.01,.15,.02); }
    K.box(S.belt,u+du,v-len/2,.9,.02,.05,len); P.blockR(u+du,v-len/2,len,.1,Math.PI/2); }
  P.mark(u-.6,v-len-.1,u+.6,v,2); }
/* a counter across the whole room at v (tellers, post office, dry cleaner): a gap at one end for staff, optional glass above;
   behind it becomes back of house. Returns the gap. */
function tellerLine(K,S,P,v,HC,glass,gapSide,R){ let gap=null, st=0; const V=P.sv;
  for(const [a,b] of lineSegs(P,v)){ if(b-a<2.5) continue; const g0=gap?null:(gapSide>0?b-1.2:a+.2), g1=g0==null?null:g0+1; if(g0!=null) gap=[g0,g1];
    for(const [s0,s1] of g0==null?[[a,b]]:[[a,g0],[g1,b]]) if(s1-s0>.1){ const m=(s0+s1)/2, L=s1-s0;
      K.box(S.front,m,v,.53,L,1.06,.7); K.box(S.top,m,v,1.08,L+.02,.04,.76); P.block(s0,v-.35,s1,v+.35);
      if(glass){ K.box(S.glass,m,v+.1,1.6,L,.95,.02); for(let u=s0;u<=s1+.01;u+=1.8) K.box(S.leg,Math.min(u,s1-.02),v+.1,1.6,.04,.95,.05); }
      for(let u=s0+.9;u<s1-.5;u+=1.8){ K.box(S.dark,u,v+.15,1.2,.42,.26,.3); K.box(S.screen,u,v+.05,1.38,.4,.25,.02); st++; if(V) V.posts.push({k:'window',spot:[u+.46,v-.68],at:[u+.46,v+.74],to:[u+.46,v]}); } } }
  for(let j=0;j<P.nv;j++) for(let i=0;i<P.nu;i++){ const k=j*P.nu+i, vv=P.v0+(j+.5)*P.c; if(!P.st[k]) continue; if(vv>v-.4&&vv<v+.4) P.st[k]=2; else if(vv>=v+.4&&P.st[k]===1) P.st[k]=4; }
  if(gap) P.each(gap[0]-.1,v-1.2,gap[1]+.1,v+1.2,k=>{ if(P.st[k]) P.st[k]=3; });
  return {gap,st}; }
/* two desks back to back with a low screen between, a chair at each (open-plan offices behind a counter) */
function deskPod(K,S,u,v,P){ for(const sd of [-1,1]){ K.box(S.top,u,v+sd*.38,.74,1.5,.04,.7); K.box(S.front,u,v+sd*.7,.37,1.45,.72,.04); K.box(S.screen,u,v+sd*.15,1.0,.5,.32,.03); const s=chair(K,S,u,v+sd*1.08,sd>0?1:0); if(P&&P.sv) P.sv.type.push({job:'type',seat:s,to:[u,v+sd*.3]}); }
  K.box(S.uph,u,v,1.0,1.5,.5,.04); }
/* a desk you sit down at: the adviser behind it, two chairs in front (banks, agents, offices) */
function talkDesk(K,S,P,u,v){ if(!P.free(u-1,v-1.3,u+1,v+1.3,.6)) return false; K.box(S.top,u,v,.74,1.6,.04,.76); K.box(S.front,u,v-.3,.37,1.5,.72,.04); for(const s2 of [-1,1]) K.box(S.front,u+s2*.76,v,.37,.04,.72,.7);
  K.box(S.dark,u+.5,v+.12,.77,.22,.02,.16); K.box(S.screen,u+.5,v+.12,1.0,.5,.32,.03); K.box(S.dark,u+.5,v+.105,1.0,.52,.34,.02); K.cyl(S.steelD,u-.6,v+.2,.81,.04,.1); K.box(S.white,u-.2,v+.05,.767,.21,.012,.3);
  const w=chair(K,S,u,v+.8,1), a=chair(K,S,u-.38,v-.78,0), b=chair(K,S,u+.38,v-.78,0); a.out=[u-.38,v-1.5]; b.out=[u+.38,v-1.5]; a.t=b.t=[u,v,.77];
  P.sv.posts.push({k:'desk',seat:a,staff:w,at:[w.u,w.v],to:[u-.2,v+.1]}); P.mark(u-1,v-1.3,u+1,v+1.3,2); P.block(u-.8,v-.38,u+.8,v+.38); return true; }
/* a desk against a wall with a monitor, the worker's chair facing it, guest chairs across (banks, offices) */
function wallDesk(K,S,al,a,nr,guests){ const f=Math.abs(nr.nv)>=Math.abs(nr.nu)?(nr.nv>0?1:0):(nr.nu>0?3:2), g=[1,0,3,2][f];
  const d=al(0,.4); K.box(S.top,d[0],d[1],.74,1.5,.04,.75,a); K.box(S.front,d[0],d[1],.37,1.45,.72,.05,a); const m=al(0,.18); K.box(S.screen,m[0],m[1],1.0,.5,.32,.03,a);
  const c=al(0,1.05); chair(K,S,c[0],c[1],f); }
function serviceSet(K,R,ty){
  const glass=K.mat(0xcfe0e8,0x2a3a40); glass.transparent=true; glass.opacity=.3; glass.depthWrite=false;
  const pb=K.mat(0xb89a5a,0x1a160c); pb.map=poboxTex();
  const S={front:K.mat(pc(R,[0x6b4a35,0x3a3a3c,0xd8d4cc,0x2f4a5a,0x8a7a64]),0x121212), top:K.mat(pc(R,[0xe8e4dc,0x2a2a2a,0xb8a888,0x6e4a30]),0x141414),
    dark:K.mat(0x2a2a2c,0x0a0a0a), leg:K.mat(0x3a3a3a,0x0c0c0c), seat:K.mat(pc(R,[0x2f3f5a,0x5a3a3a,0x3a4a3a,0x2b2b2b,0x6a6e74]),0x141414),
    screen:K.lit('screen'), glass, trim:K.mat(0xf2f0ea,0x303030), steel:K.mat(0x8e959c,0x101214), steelD:K.mat(0x60666c,0x0a0b0c),
    white:K.mat(0xeeeeec,0x2a2a2a), mirror:K.lit('mirror'), uph:K.mat(pc(R,[0x3a5a6a,0x5a6a7a,0x2b2b2b,0x7a3a4a]),0x141414),
    wood:K.mat(pc(R,[0x6e4a30,0x8a5a36,0xa77d54]),0x141210), belt:K.mat(pc(R,[0x1f2a44,0x7a1b1b,0x2b2b2b]),0x0c0c0c), pobox:pb,
    door:K.mat(0x1e2226,0x08090a), cloth:K.mat(0xffffff,0x0a0a0a), base:K.mat(0x3a3a3c,0x0c0c0c), goods:K.mat(0xffffff,0x0a0a0a), shelf:K.mat(0xd8d8d4,0x181818)};
  return finish(S,{wood:'wood',laminate:'front',stone:'top',plastic:'dark',metal:'leg steel steelD pobox',cloth:'seat uph belt',garment:'cloth',ceramic:'white',paint:'trim door base shelf',smooth:'glass'}); }
/* post-office boxes: rows of small doors with key holes (one texture, the wall piece's own size) */
let PBT=null;
function poboxTex(){ if(PBT) return PBT; const c=document.createElement('canvas'); c.width=128; c.height=128; const x=c.getContext('2d');
  x.fillStyle='#d8c08a'; x.fillRect(0,0,128,128); for(let j=0;j<8;j++) for(let i=0;i<6;i++){ const X=i*21+2, Y=j*16+1; x.fillStyle='#c4a868'; x.fillRect(X,Y,19,14); x.strokeStyle='rgba(0,0,0,.45)'; x.strokeRect(X+.5,Y+.5,18,13); x.fillStyle='#3a2a10'; x.fillRect(X+14,Y+6,2,2); x.fillStyle='rgba(255,255,255,.35)'; x.fillRect(X+2,Y+2,8,3); }
  PBT=new THREE.CanvasTexture(c); PBT.wrapS=PBT.wrapT=THREE.RepeatWrapping; PBT.repeat.set(3,2); return PBT; }

/* an exam bed with its head at one end; you sit on its side, facing n, the doctor in front of you */
function examBed(K,S,P,u,v,n,a){ K.box(S.white,u,v,.35,1.85,.7,.72,a); K.box(S.uph,u,v,.76,1.85,.1,.72,a); K.box(S.cloth,u-Math.cos(a)*.1,v-Math.sin(a)*.1,.82,1.4,.01,.62,a,0xf4f4f0); K.box(S.uph,u+Math.cos(a)*.75,v+Math.sin(a)*.75,.92,.4,.12,.72,a);
  if(P.sv) P.sv.posts.push({k:'exam',seat:seatAt(u+n.nu*.14,v+n.nv*.14,n.nu,n.nv,.83,{foot:.36,out:[u+n.nu*.95+Math.cos(a)*.5,v+n.nv*.95+Math.sin(a)*.5]}),at:[u+n.nu*.88,v+n.nv*.88],to:[u,v]}); }
/* exam / treatment rooms behind a partition: a corridor along it, rooms off the corridor with a door each */
function examRooms(K,S,P,vp,HC,R,kind){ const vr=vp+1.5; let n=0;
  for(const [a,b] of lineSegs(P,vr)){ const cnt=Math.floor((b-a)/3.1); if(cnt<1) continue; const W=(b-a)/cnt;
    for(let i=0;i<cnt;i++){ const ua=a+i*W, ub=ua+W, d0=ua+.35, d1=d0+.9;
      K.wall(ua,d0,vr,0,HC); K.wall(d1,ub,vr,0,HC); K.wall(d0,d1,vr,2.15,HC); K.box(S.trim,d0-.03,vr,1.07,.06,2.15,.16); K.box(S.trim,d1+.03,vr,1.07,.06,2.15,.16);
      P.block(ua,vr-.08,d0,vr+.08); P.block(d1,vr-.08,ub,vr+.08);
      if(i<cnt-1){ const ve=vSpan(P,ub,vr); if(ve-vr>.5){ K.seg([ub,vr],[ub,ve],0,HC); P.blockR(ub,(vr+ve)/2,ve-vr,.12,Math.PI/2); } }
      const cu=(ua+ub)/2, ve=vSpan(P,cu,vr), dd=ve-vr; if(dd<2.4) continue; n++;
      // the counter with a sink along the far wall, a stool, a chair by the door
      K.box(S.white,cu,ve-.33,.45,W-.7,.9,.6); K.box(S.top,cu,ve-.33,.92,W-.66,.04,.64); K.cyl(S.steelD,cu+W*.2,ve-.35,.95,.17,.05); P.block(cu-(W-.7)/2,ve-.63,cu+(W-.7)/2,ve-.03);
      K.cyl(S.seat,cu-W*.33,ve-.95,.55,.2,.06); K.cyl(S.leg,cu-W*.33,ve-.95,.28,.03,.5);
      chair(K,S,ub-.45,vr+.5,3);
      const tu=cu+W*.12, tv=vr+Math.min(dd-1.2,dd*.5), V=P.sv;
      if(kind==='dentist'){ K.cyl(S.leg,tu,tv,.25,.18,.45); K.box(S.uph,tu,tv-.28,.55,.6,.14,.7); K.box(S.uph,tu,tv+.12,.34,.5,.42,.1); K.box(S.steelD,tu,tv+.3,.12,.44,.04,.34); K.box(S.uph,tu,tv-.62,.88,.56,.66,.14); K.box(S.uph,tu,tv-.63,1.28,.28,.18,.1); if(V) V.posts.push({k:'teeth',seat:seatAt(tu,tv-.3,0,1,.62,{foot:.14,out:[tu-.7,tv+.6]}),at:[tu-.62,tv-.18],to:[tu,tv-.3]}); K.cyl(S.leg,tu+.6,tv-.6,1.1,.03,2.1); K.box(S.white,tu+.3,tv-.45,2.05,.6,.08,.08); K.box(S.white,tu,tv-.45,1.95,.3,.12,.2);
        P.block(tu-.35,tv-.9,tu+.35,tv+.85); }
      else if(kind==='veterinary'){ K.box(S.steel,tu,tv,.45,.7,.9,1.2); K.box(S.steelD,tu,tv,.92,.74,.03,1.24); P.block(tu-.35,tv-.6,tu+.35,tv+.6); if(V) V.posts.push({k:'window',spot:[tu-.75,tv],at:[tu+.68,tv],to:[tu,tv]}); }
      else { examBed(K,S,P,tu,tv,{nu:-1,nv:0},-Math.PI/2); P.block(tu-.36,tv-.93,tu+.36,tv+.93); } } }
  return n; }

/* a car wash tunnel (js/enh/carwash.js decides where the lane runs): a conveyor in the floor, then arches and brushes in the order the
   ride plays them — pre-soak, foam, top and wrap brushes, rinse, triple foam, dryers — with coloured light bars over each, and the
   entrance and exit signals. The stage positions match WASH.STAGES (fractions of the ride from just inside the door to the exit). */
function carwashRoom(K,P,R,L,HC){ const site=P.rec&&P.rec.wash; if(!site) return 0;
  if(site.kind==='bay'){ const o=site.o, slot=o.L/site.bayN, a=P.uv(o.cx,o.cy), b=P.uv(o.cx-o.uy,o.cy+o.ux), ang=Math.atan2(b[1]-a[1],b[0]-a[0]);
    const wall=K.mat(0xc9ced2,0x20242a), box=K.mat(0xc8242a,0x300808), dark=K.mat(0x2a2a2c,0x0a0a0a), glow=K.glowMat(0x5aa8ff);
    const at=(u,v)=>P.uv(o.cx+o.ux*u-o.uy*v, o.cy+o.uy*u+o.ux*v);
    for(let n=0;n<site.bayN;n++){ const u=(n+.5)*slot-o.L/2;
      if(n){ const c=at(u-slot/2,0); K.box(wall,c[0],c[1],1.2,o.Wd-2.4,2.4,.12,ang); }
      const g=at(u,0); K.box(dark,g[0],g[1],.012,2.2,.024,.3,ang);
      const m=at(u-slot/2+.25,0); K.box(box,m[0],m[1],1.35,.5,.7,.22,ang); K.box(glow,m[0],m[1],1.85,.34,.16,.26,ang); K.cyl(dark,m[0],m[1],.55,.035,1.1); }
    return 1; }
  const o=site.o, e=site.e0||1, ux=o.ux*e, uy=o.uy*e, T0=2, SP=Math.max(8,o.L-5.2);
  const at=(t,w)=>P.uv(o.cx+(t-o.L/2)*ux+w*(-uy), o.cy+(t-o.L/2)*uy+w*ux), fr=f=>T0+f*SP;
  const a0=at(0,0), a1=at(1,0), ang=Math.atan2(a1[1]-a0[1],a1[0]-a0[0]), angX=ang+Math.PI/2;
  const steel=K.mat(0x8e959c,0x101214,'metal'), steelD=K.mat(0x60666c,0x0a0b0c,'metal'), dark=K.mat(0x2a2a2c,0x0a0a0a), grate=K.mat(0x3a3d40,0x0a0a0a,'metal'), cloth=K.mat(0xffffff,0x1a1a1a,'cloth');
  const gl={blue:K.glowMat(0x5aa8ff),pink:K.glowMat(0xff6ac0),yellow:K.glowMat(0xffd23a),teal:K.glowMat(0x4ad8e8),violet:K.glowMat(0xb48aff),white:K.glowMat(0xf2f6ff),green:K.glowMat(0x3cff7a),red:K.glowMat(0xff3a3a)};
  const hh=Math.min(HC-.5,3.3);
  /* the conveyor: two rails, the roller between them, and a drain trench */
  for(const w of [-.82,.82]){ const c=at(o.L/2,w); K.box(steel,c[0],c[1],.07,o.L-1.2,.14,.28,ang); }
  { const c=at(o.L/2,0); K.box(grate,c[0],c[1],.015,o.L-1.2,.03,1.2,ang); K.box(dark,c[0],c[1],.02,o.L-1.2,.04,.2,ang); }
  const arch=(t,m,w,h)=>{ w=w||1.95; h=h||hh-.3; for(const sd of [-1,1]){ const p=at(t,sd*w); K.box(steel,p[0],p[1],h/2,.24,h,.24,ang); } const c=at(t,0); K.box(m,c[0],c[1],h,2*w+.24,.3,.3,angX); return c; };
  const bar=(t,m)=>{ for(const sd of [-1,1]){ const p=at(t,sd*2.4); K.box(m,p[0],p[1],hh+.55,.14,.1,2.4,ang); } };
  /* 1 pre-soak: blue nozzle arch, low side sprayers */
  { const t=fr(.04); arch(t,steelD,1.95); for(let w=-1.6;w<=1.61;w+=.4){ const p=at(t,w); K.box(gl.blue,p[0],p[1],hh-.45,.1,.12,.1,0); } for(const sd of [-1,1]){ const p=at(t,sd*1.55); K.cyl(steelD,p[0],p[1],.4,.05,.8); } bar(t,gl.blue); }
  /* 2 foam arch */
  { const t=fr(.17); const c=arch(t,K.mat(0xd8d8e0,0x303038),2.0); const p=at(t,0); K.box(gl.pink,p[0],p[1],hh-.2,3.6,.1,.4,angX); bar(t,gl.pink); }
  /* 3 brushes: the top curtain, then pairs of wrap brushes and low wheel brushes */
  { const t=fr(.31); arch(t,steelD,1.95); const cols=[0x3a7ad8,0xf0c030,0x3a7ad8,0xf0c030]; for(let w=-1.6,i=0;w<=1.61;w+=.2,i++){ const p=at(t,w); K.box(cloth,p[0],p[1],hh-.95,.16,1.3,.2,0,cols[i%4]); } bar(t,gl.yellow); }
  for(const f of [.40,.47]){ const t=fr(f); for(const sd of [-1,1]){ const p=at(t,sd*1.45); K.cyl(steel,p[0],p[1],1.0,.06,2.0); }   /* the spinning brushes on these posts: js/enh/washfx.js */ bar(t,gl.yellow); }
  /* 4 rinse */
  { const t=fr(.58); arch(t,steel,1.95); for(let w=-1.7;w<=1.71;w+=.34){ const p=at(t,w); K.box(gl.teal,p[0],p[1],hh-.4,.08,.14,.08,0); } bar(t,gl.teal); }
  /* 5 triple foam shine: three coloured glowing tubes */
  { const t=fr(.72); arch(t,steelD,2.0); for(const [d,m] of [[-.4,gl.pink],[0,gl.blue],[.4,gl.yellow]]){ const p=at(t+d,0); K.box(m,p[0],p[1],hh-.18,3.7,.14,.14,angX); } bar(t,gl.violet); }
  /* 6 dryers: a side blower each side and one overhead */
  { const t=fr(.85); for(const sd of [-1,1]){ const p=at(t,sd*1.8); K.box(steelD,p[0],p[1],1.1,1.0,2.2,1.4,ang); const q=at(t-.62,sd*1.45); K.box(dark,q[0],q[1],1.0,.1,1.5,.9,ang); }
    const c=at(t+1.2,0); K.box(steelD,c[0],c[1],hh-.15,3.4,.7,1.2,angX); const v=at(t+1.2,0); K.box(dark,v[0],v[1],hh-.52,3.0,.05,.9,angX); bar(t,gl.white); }
  /* signals: a red stop lamp at the entrance, a green go lamp at the exit */
  { const p=at(.6,-2.3); K.box(steelD,p[0],p[1],1.5,.2,3,.2,ang); K.box(gl.red,p[0],p[1],2.7,.3,.5,.3,ang); const q=at(o.L-1.4,-2.3); K.box(steelD,q[0],q[1],1.5,.2,3,.2,ang); K.box(gl.green,q[0],q[1],2.7,.3,.5,.3,ang); }
  /* a service rail along one wall: pipes and a control cabinet */
  { const c=at(fr(.5),-2.9); K.box(steelD,c[0],c[1],1.0,.5,2.0,1.0,ang); K.box(gl.blue,c[0],c[1]+0,1.9,.1,.1,.1,0); const pp=at(o.L/2,-3.15); K.box(steel,pp[0],pp[1],2.2,o.L-4,.12,.12,ang); }
  /* where the building is wider than its lane: a desk with somebody behind it (owner 2026-12-23), the lane and what stands along it kept clear */
  { const m=at(o.L/2,0); P.markR(m[0],m[1],o.L+4,7.2,ang,2); for(const g of P.rec.garages||[]){ const x=P.uv((g.x0+g.x1)/2,(g.y0+g.y1)/2); P.markR(x[0],x[1],5,5,ang,2); }
    const S=serviceSet(K,R,'auto'), d=wrapOr(K,S,P,2.4); if(d){ P.sv={posts:[],wait:[],type:[],lifts:[],desk:d,q:null}; waitChairs(K,S,P,(cu,cv)=>cv<8&&Math.abs(cu-d.at[0])<9,1); serve(K,S,P,L); } }
  return 1; }
function services(K,P,R,L,HC){ const ty=L.type, S=brandUp(serviceSet(K,R,ty),L.brand,'front uph'), D=P.D, sub=L.sub||'';
  if(ty==='proshop'){                                                /* the golf pro shop (js/enh/golfshop.js): the check-in desk by the door, bags, shirts, a putting mat */
    P.sv={posts:[],wait:[],type:[],lifts:[],desk:cashWrap(K,S,P,3.2)||wrapOr(K,S,P,1.8),q:null};
    const bag=()=>pc(R,[0x1f6b43,0x1d3557,0x7a1b1b,0x2b2b2b]), turf=K.mat(0x2f7d3a,0x0a1a0c,'carpet');
    alongWalls(P,2.4,.5,'sides',(cu,cv,a,al)=>{ for(const t of [-.8,-.27,.27,.8]){ const c=al(t,.3); K.cyl(S.dark,c[0],c[1],.5,.15,1,bag()); for(const q of [-.05,0,.05]) K.cyl(S.steel,c[0]+q,c[1],1.2,.012,.4); } },7,2,(cu,cv)=>cv>3.4);
    alongWalls(P,2.4,.5,'back',(cu,cv,a,al)=>wallShelf(K,S,R,cu,cv,a,al,2.4,.5,2,'folded'),5);
    spread(P,3.8,D-1.5,4.5,3.4,1,(u,v)=>{ if(!P.free(u-1.5,v-.9,u+1.5,v+.9,.6)) return false; K.box(turf,u,v,.03,3,.06,1.7); K.cyl(S.dark,u+1,v,.065,.06,.02); K.cyl(S.white,u+1,v,.75,.008,1.5); K.box(K.mat(0xc8242a,0x300808),u+1.18,v,1.4,.34,.2,.01); P.mark(u-1.5,v-.9,u+1.5,v+.9,2); P.block(u-1.4,v-.8,u+1.4,v+.8); return true; });
    /* shirts on round racks, and tables of folded shirts with boxes of balls on them, across the rest of the floor */
    spread(P,3.6,D-1,3.6,3.2,14,(u,v,i,j)=>{ if(!P.free(u-1.1,v-1,u+1.1,v+1,.6)) return false; const c4=[0xf4f4f0,0x1f6b43,0x1d3557,0xc8242a,0x7ab0d0];
      if((i+j)%2){ roundRack(K,S,R,u,v,c4); P.mark(u-.8,v-.8,u+.8,v+.8,2); P.block(u-.6,v-.6,u+.6,v+.6); return true; }
      K.box(S.wood,u,v,.4,1.5,.8,.8); K.box(S.top,u,v,.815,1.56,.03,.86); for(let k=0;k<3;k++){ const c=pc(R,c4); for(let z=0;z<4;z++) K.box(S.cloth,u-.5+k*.3,v+.16,.85+z*.034,.25,.03,.3,(z%2?.03:-.02),c); }
      for(let z=0;z<3;z++) for(let k=0;k<3-z;k++) K.box(S.cloth,u+.38+(k+z/2)*.15-.15+.05,v-.12,.855+z*.052,.14,.05,.05,0,0x1f6b43); for(let k=0;k<3;k++) K.box(S.cloth,u-.5+k*.3,v-.2,.845,.13,.025,.2,0,k%2?0xf4f4f0:0x2b2e34);
      P.mark(u-.95,v-.6,u+.95,v+.6,2); P.block(u-.78,v-.43,u+.78,v+.43); return true; });
    serve(K,S,P,L); return 1; }
  const V=P.sv={posts:[],wait:[],type:[],lifts:[],desk:null,q:null}, done=()=>{ serve(K,S,P,L); return 1; };
  /* an insurance, real estate or travel agent: no tellers, desks you sit down at */
  if(ty==='bank'&&/insurance|estate|travel|lender/.test(sub+' '+(L.cls||''))){ V.desk=wrapOr(K,S,P,1.8); waitChairs(K,S,P,(cu,cv)=>cv<4.2,1);
    spread(P,2.4,D-.6,3,3.4,5,(u,v)=>talkDesk(K,S,P,u,v)); alongWalls(P,1.4,.4,'nofront',(cu,cv,a,al)=>{ const c=al(0,.2); K.box(S.wood,c[0],c[1],.45,1.3,.9,.38,a); K.box(S.top,c[0],c[1],.92,1.34,.03,.4,a); },3); return done(); }
  if(ty==='bank'||ty==='post'){
    const vt=D>=9?Math.min(D-3.4,Math.max(4.5,Math.min(D*.6,11))):null; let tl=null;   /* the lobby is at most ~11 m deep */
    if(vt!=null){ tl=tellerLine(K,S,P,vt,HC,ty==='bank',R()<.5?1:-1,R);
      // behind the counter: desks along the far wall (and a vault door in a bank)
      P.zone=4;
      if(ty==='bank') alongWalls(P,2,.3,'back',(cu,cv,a,al)=>{ const c=al(0,.08); K.disc(S.steel,c[0],c[1],1.1,.95,.18,a); K.disc(S.steelD,c[0],c[1],1.1,.25,.3,a); },1);
      alongWalls(P,1.6,1.4,'nofront',(cu,cv,a,al,nr)=>wallDesk(K,S,al,a,nr),6,2.4,(cu,cv)=>cv>vt+.8);
      P.zone=0;
      if(ty==='bank') spread(P,vt+2.2,D-1.6,3.4,3.6,12,(u,v)=>{ if(!P.free(u-1.1,v-1.5,u+1.1,v+1.5,.8,4)) return false; deskPod(K,S,u,v); P.mark(u-1,v-1.4,u+1,v+1.4,2); P.block(u-.8,v-.75,u+.8,v+.75); return true; },4);
      const qu=tl.gap?(tl.gap[0]>0?-1.5:1.5):0; if(P.free(qu-.7,vt-4,qu+.7,vt-1.5)) queueLane(K,S,P,qu,vt-1.6,2.4); V.q=[qu,vt-1.75]; }
    if(ty==='post'){ alongWalls(P,2.4,.3,'sides',(cu,cv,a,al)=>{ const c=al(0,.12); K.box(S.pobox,c[0],c[1],1.25,2.4,1.7,.22,a); },3,null,(cu,cv)=>vt==null||cv<vt-1);
      spread(P,2,(vt||D)-1.5,3,3,2,(u,v)=>{ if(!P.free(u-.8,v-.6,u+.8,v+.6,.6)) return false; table(K,{top:S.top,leg:S.leg},u,v,1.2,.6,1.05,false); P.mark(u-.8,v-.5,u+.8,v+.5,2); P.block(u-.6,v-.3,u+.6,v+.3); return true; }); }
    else spread(P,2,(vt||D)-(vt?1.9:.4),3,3,2,(u,v)=>V.q&&Math.abs(u-V.q[0])<2?false:talkDesk(K,S,P,u,v));
    waitChairs(K,S,P,(cu,cv)=>cv<(vt||D)-1.2,ty==='bank'?2:1);
    // lobby seating: two armchairs and a low table
    if(ty==='bank') spread(P,3,(vt||D)-2,4.5,4,3,(u,v)=>{ if(!P.free(u-1.3,v-.9,u+1.3,v+.9,.8)) return false;
      for(const s2 of [-1,1]){ K.box(S.uph,u+s2*.75,v,.24,.75,.42,.75); K.box(S.uph,u+s2*.75,v+.32,.6,.75,.45,.12); for(const s3 of [-1,1]) K.box(S.uph,u+s2*.75+s3*.33,v,.48,.1,.22,.75); }
      K.box(S.top,u,v,.42,.6,.04,.6); K.cyl(S.leg,u,v,.2,.04,.4); P.mark(u-1.3,v-.8,u+1.3,v+.8,2); P.block(u-1.15,v-.4,u+1.15,v+.45); return true; });
    if(vt==null) V.desk=wrapOr(K,S,P,2.4);
    return done(); }
  if(ty==='medical'){
    let vp=null; if(D>=8.4) P.deskMax=vp=Math.max(3.8,Math.min(D-4.6,D*.45));
    V.desk=wrapOr(K,S,P,2.4); V.deep=true;                                       // the reception desk, on the near side of the wall
    if(vp!=null){ P.vp=vp; partition(K,S,P,vp,HC,R()<.5?1:-1); examRooms(K,S,P,vp,HC,R,sub||L.cls||''); }
    else alongWalls(P,2.1,1.7,'back',(cu,cv,a,al,nr)=>examBed(K,S,P,al(0,.45)[0],al(0,.45)[1],nr,a),1);
    waitChairs(K,S,P,(cu,cv)=>cv<(vp||D)-.8,8);
    spread(P,2.2,(vp||D)-1,2.8,1.8,4,(u,v)=>{ if(!P.free(u-1.2,v-.5,u+1.2,v+.5,.8)) return false; for(let t=-.78;t<.8;t+=.52) V.wait.push(chair(K,S,u+t,v,1)); P.mark(u-1.1,v-.4,u+1.1,v+.4,2); P.block(u-1.05,v-.3,u+1.05,v+.3); return true; });
    return done(); }
  if(ty==='barber'||ty==='salon'){
    const nm=L.name||'', barber=ty==='barber', nails=!barber&&(sub==='beauty'||/nail|beauty|spa|lash|wax|skin|brow|tan/i.test(nm)), massage=sub==='massage', tattoo=sub==='tattoo';
    const lea=K.mat(0xffffff,0x161616,'leather'), leaC=pc(R,barber?[0x1a1a1c,0x5a1a1a,0x2a2018,0x1f3a2a]:[0x2a2a2c,0xe8b8c8,0xf4f0ea,0x7a6a8a,0x3a3a3c]);
    const red=K.mat(0xc8242a,0x300808), blue=K.mat(0x2a46a8,0x0a1030), wht=K.mat(0xf6f4f0,0x2a2a2a), bulb=K.glowMat(0xfff0d0), gold=K.mat(0xc8a050,0x2a2008), pink=K.mat(0xf0c8d4,0x2a1a20), tray=K.mat(0xffffff,0x161616);
    const bottle=()=>pc(R,[0xd8283a,0x2a7ad8,0xf4f0ea,0x3a9a5a,0xe8c040,0x3a3a3c]);
    V.desk=(/^(beauty|massage|tattoo)$/.test(sub)?wrapOr:cashWrap)(K,S,P,1.8);
    waitChairs(K,S,P,(cu,cv)=>cv<3.6,barber?2:1);
    if(massage||tattoo){   /* a treatment bed or two behind a curtain-less partition: bed, a stool, a counter with supplies */
      spread(P,3.4,D-1.2,3,2.6,4,(u,v)=>{ if(!P.free(u-1,v-1.1,u+1,v+1.1,.8)) return false; K.box(S.white,u,v,.34,.72,.68,1.85); K.box(tattoo?S.dark:S.uph,u,v,.72,.72,.1,1.85); if(!tattoo) K.box(S.cloth,u,v+.1,.78,.62,.01,1.4,0,0xf4f4f0); stool(K,S,u+(tattoo?.7:.8),v+(tattoo?0:.75),.5);
        V.posts.push({k:tattoo?'ink':'rub',seat:seatAt(u-.06,v,-1,0,.8,{foot:.34,out:[u-.95,v+.45]}),at:tattoo?[u+.7,v]:[u+.52,v],staff:tattoo?seatAt(u+.7,v,-1,0,.54,{foot:.18}):null,to:[u,v]});
        P.mark(u-.9,v-1.1,u+.9,v+1.1,2); P.block(u-.4,v-.95,u+.4,v+.95); return true; });
      alongWalls(P,1.6,.6,'sides',(cu,cv,a,al)=>{ const c=al(0,.3); K.box(S.front,c[0],c[1],.45,1.6,.9,.55,a); K.box(S.top,c[0],c[1],.92,1.64,.04,.58,a); for(const t of [-.5,0,.5]){ const b=al(t,.3); K.cyl(S.cloth,b[0],b[1],1.02,.04,.14,bottle()); } },3,1.7,(cu,cv)=>cv>3);
      return done(); }
    /* a chair in front of a mirror (h = its middle, w x t its size); js/enh/servicelife.js makes the mirror real while you sit there */
    const cutAt=(al,o,h,w,t)=>{ const s=al(0,o), q=al(0,0), n=[(s[0]-q[0])/o,(s[1]-q[1])/o], m=al(0,.8); P.blockR(m[0],m[1],.8,.7,Math.atan2(n[0],-n[1]));   /* nobody walks between you and the mirror */ V.posts.push({k:'hair',seat:seatAt(s[0],s[1],-n[0],-n[1],.6,{foot:.17,t:[...al(0,.3),.9],out:al(.72,o+.35)}),at:al(.05,o+.6),to:s,glass:{c:al(0,.072),n,y:h,w,h:t}}); };
    if(barber){
      /* chairs facing long mirrors along the side walls: a wood counter with clippers and bottles, a leather hydraulic chair, a foot rest */
      alongWalls(P,1.6,1.9,'sides',(cu,cv,a,al)=>{
        const f=al(0,.03); K.box(S.wood,f[0],f[1],1.45,1.55,1.35,.05,a); const m=al(0,.06); K.box(S.mirror,m[0],m[1],1.45,1.4,1.2,.02,a);
        const c=al(0,.3); K.box(S.wood,c[0],c[1],.43,1.5,.86,.5,a); K.box(S.top,c[0],c[1],.88,1.56,.04,.56,a);
        for(const t of [-.55,-.3,.55]){ const b=al(t,.3); K.cyl(S.cloth,b[0],b[1],1.0,.035,.18,bottle()); }
        const j=al(.15,.3); K.cyl(S.glass,j[0],j[1],.99,.07,.16); const cl=al(.35,.3); K.box(S.dark,cl[0],cl[1],.91,.18,.04,.08,a);
        const ch=al(0,1.25); K.cyl(S.steelD,ch[0],ch[1],.03,.32,.06); K.cyl(S.steel,ch[0],ch[1],.26,.06,.4);
        K.box(lea,ch[0],ch[1],.52,.6,.14,.6,a,leaC); const bk=al(0,1.55); K.box(lea,bk[0],bk[1],.88,.58,.62,.12,a,leaC); const hd=al(0,1.58); K.box(lea,hd[0],hd[1],1.28,.28,.2,.1,a,leaC);
        for(const t of [-.35,.35]){ const ar=al(t,1.28); K.box(lea,ar[0],ar[1],.7,.08,.08,.5,a,leaC); }
        const fr=al(0,.72); K.box(S.steelD,fr[0],fr[1],.14,.42,.04,.22,a); const fs=al(0,.84); K.box(S.steel,fs[0],fs[1],.07,.36,.14,.06,a); cutAt(al,1.25,1.45,1.4,1.2); },10,1.75,(cu,cv)=>cv>3.2);
      /* the barber pole by the window: red, white and blue bands in a glass tube on a chrome cap and base */
      alongWalls(P,.7,.5,'sides',(cu,cv,a,al)=>{ const c=al(0,.25); K.cyl(S.steel,c[0],c[1],1.2,.05,.04); K.cyl(S.steel,c[0],c[1],2.0,.05,.04); const cs=[red,wht,blue,wht];
        for(let i=0;i<8;i++) K.cyl(cs[i%4],c[0],c[1],1.2+.1*i+.05,.085,.1); K.cyl(S.glass,c[0],c[1],1.6,.1,.8); },1,null,(cu,cv)=>cv<3&&cv>1.2);
      /* the back: a sink with a leather shave chair, towel shelf, and a shelf of tonics */
      alongWalls(P,1.4,1.5,'back',(cu,cv,a,al)=>{ const b=al(0,.3); K.box(S.wood,b[0],b[1],.45,1.3,.9,.55,a); K.box(S.top,b[0],b[1],.92,1.34,.04,.58,a); const w=al(0,.36); K.cyl(S.white,w[0],w[1],.95,.22,.06);
        const sc=al(0,1.1); K.box(lea,sc[0],sc[1],.5,.6,.14,.7,a,leaC); const bk=al(0,.8); K.box(lea,bk[0],bk[1],.82,.58,.5,.12,a,leaC); },2);
      alongWalls(P,2,.4,'back',(cu,cv,a,al)=>{ const b=al(0,.05); K.box(S.wood,b[0],b[1],1.7,2,.04,.4,a); for(let y of [1.4,1.8,2.2]) { const sh=al(0,.2); K.box(S.wood,sh[0],sh[1],y,1.9,.03,.3,a); for(let t=-.85;t<.9;t+=.17){ const g=al(t,.2); K.cyl(S.cloth,g[0],g[1],y+.1,.035,.17,bottle()); } } },1);
      return done(); }
    /* hair and beauty salons: lit vanity mirrors with chairs (nail salons: manicure tables and a row of spa pedicure chairs instead of shampoo bowls) */
    alongWalls(P,1.5,1.7,'sides',(cu,cv,a,al)=>{
      const f=al(0,.03); K.box(S.wood,f[0],f[1],1.5,1.35,1.2,.03,a); const m=al(0,.06); K.box(S.mirror,m[0],m[1],1.5,1.2,1.05,.02,a);
      for(const t of [-.58,-.29,0,.29,.58]){ const b=al(t,.08); K.box(bulb,b[0],b[1],2.05,.07,.07,.04,a); }
      for(const t of [-.58,.58]){ const b=al(t,.08); for(const y of [1.2,1.5,1.8]) K.box(bulb,b[0],b[1],y,.05,.07,.04,a); }
      const c=al(0,.27); K.box(S.front,c[0],c[1],.42,1.4,.84,.5,a); K.box(S.top,c[0],c[1],.86,1.45,.04,.54,a);
      for(const t of [-.4,-.1,.4]){ const b=al(t,.3); K.cyl(S.cloth,b[0],b[1],.98,.035,.15,bottle()); }
      const ch=al(0,1.2); K.cyl(S.steelD,ch[0],ch[1],.03,.28,.06); K.cyl(S.steel,ch[0],ch[1],.25,.05,.4); K.box(lea,ch[0],ch[1],.52,.56,.12,.56,a,leaC); const bk=al(0,1.5); K.box(lea,bk[0],bk[1],.86,.52,.6,.09,a,leaC);
      const fr=al(0,.86); K.box(S.steelD,fr[0],fr[1],.14,.4,.03,.18,a); if(!nails) cutAt(al,1.2,1.5,1.2,1.05); },nails?4:10,1.75,(cu,cv)=>cv>3);
    if(nails){
      alongWalls(P,1.3,1.7,'back',(cu,cv,a,al)=>{ const c=al(0,.28); K.box(lea,c[0],c[1],.5,.62,.16,.6,a,leaC); const bk=al(0,.14); K.box(lea,bk[0],bk[1],.9,.6,.8,.14,a,leaC);
        const bs=al(0,1.2); K.cyl(S.white,bs[0],bs[1],.15,.28,.2); K.cyl(S.glass,bs[0],bs[1],.28,.24,.06); const st=al(0,1.55); K.box(S.steelD,st[0],st[1],.08,.3,.16,.18,a); },5);
      spread(P,4,D-1.6,2.6,2.2,6,(u,v)=>{ if(!P.free(u-.9,v-1,u+.9,v+1,.8)) return false; K.box(tray,u,v,.74,1.1,.04,.6); for(const dx of [-.5,.5]) K.box(S.white,u+dx,v,.37,.04,.72,.56); K.box(S.white,u,v,.4,1.0,.03,.04);
        K.cyl(S.steelD,u+.4,v+.1,.8,.015,.12); K.cyl(S.steelD,u+.4,v+.1,.9,.08,.1); const me=chair(K,S,u,v-.7,0), w=chair(K,S,u,v+.7,1); me.out=[u-.1,v-1.4]; me.t=[u,v,.77]; V.posts.push({k:'nails',seat:me,staff:w,at:[w.u,w.v],to:[u,v]}); P.mark(u-.8,v-.9,u+.8,v+.9,2); P.block(u-.6,v-.35,u+.6,v+.35); return true; });
    } else {
      /* wash basins along the back: basin cabinet, bowl, a chair reclined back to it */
      alongWalls(P,1.1,1.5,'back',(cu,cv,a,al)=>{ const b=al(0,.3); K.box(S.dark,b[0],b[1],.42,1.05,.84,.6,a); const w=al(0,.36); K.cyl(S.white,w[0],w[1],.86,.24,.06); K.cyl(S.steel,w[0],w[1]+.0,1.0,.015,.25);
        const s2=al(0,1.05); K.box(lea,s2[0],s2[1],.5,.55,.14,.6,a,leaC); const bk=al(0,.72); K.box(lea,bk[0],bk[1],.78,.55,.45,.12,a,leaC); },4);
      /* a pair of hood dryers and a colour cart */
      spread(P,4,D-1.6,3,2.4,2,(u,v)=>{ if(!P.free(u-.8,v-.8,u+.8,v+.8,.8)) return false; K.cyl(S.steelD,u,v,.04,.3,.08); K.cyl(S.steel,u,v,.35,.05,.6); K.box(lea,u,v,.55,.55,.12,.55,0,leaC); K.box(lea,u,v+.3,.9,.55,.6,.1,0,leaC); K.cyl(S.white,u,v-.05,1.55,.3,.3);
        P.mark(u-.7,v-.7,u+.7,v+.7,2); P.block(u-.4,v-.4,u+.4,v+.4); return true; });
    }
    /* products for sale: shelves of bottles along a side wall */
    alongWalls(P,2,.4,'sides',(cu,cv,a,al)=>{ const b=al(0,.05); K.box(S.white,b[0],b[1],1.0,2,2,.04,a); for(const y of [.5,.9,1.3,1.7]){ const sh=al(0,.2); K.box(S.white,sh[0],sh[1],y,1.9,.03,.3,a); for(let t=-.85;t<.9;t+=.16){ const g=al(t,.2); K.cyl(S.cloth,g[0],g[1],y+.1,.035,.16,bottle()); } } },1,null,(cu,cv)=>cv<D-2);
    return done(); }
  if(ty==='laundry'){
    if(sub==='dry_cleaning'){ const vt=Math.max(3.2,Math.min(D-2.5,D*.4)); tellerLine(K,S,P,vt,HC,false,1,R);
      let nr=0; for(let v=vt+1.3;v<D-.8&&nr<12;v+=1.4) for(const [a,b] of lineSegs(P,v)) for(let u=a+1;u+1.6<b-.4&&nr<12;u+=2){ if(!P.free(u-.9,v-.3,u+.9,v+.3,.3,4)) continue; nr++; straightRack(K,S,R,u,v,[0xf2f2f0,0xe8eef2,0xdcdcd8]); P.mark(u-.9,v-.3,u+.9,v+.3,2); P.block(u-.8,v-.25,u+.8,v+.25); }
      return done(); }
    // dryers stacked two high along the walls, washers back to back in islands, folding tables
    alongWalls(P,1.5,.8,'nofront',(cu,cv,a,al)=>{ for(const t of [-.37,.37]) for(const y of [.43,1.3]){ const c=al(t,.38); K.box(S.white,c[0],c[1],y,.72,.85,.76,a); const d=al(t,.77); K.disc(S.door,d[0],d[1],y,.24,.04,a); if(y>1) V.posts.push({k:'dry',spot:al(t,1.3),to:al(t,.8),y}); } },14,null,(cu,cv)=>cv>1.8);
    spread(P,2.2,D-1.4,5,4.4,8,(u,v)=>{ if(!P.free(u-2.4,v-1.6,u+2.4,v+1.6,.9)) return false;
      for(let t=-1.8;t<=1.81;t+=.72) for(const sd of [-1,1]){ K.box(S.white,u+t,v+sd*.38,.48,.7,.95,.72); K.disc(S.door,u+t,v+sd*.75,.55,.2,.04); K.box(S.dark,u+t,v+sd*.1,1.0,.68,.12,.16); V.posts.push({k:'wash',spot:[u+t,v+sd*1.25],to:[u+t,v+sd*.78],y:.55}); }
      P.mark(u-2.3,v-1.5,u+2.3,v+1.5,2); P.block(u-2.2,v-.75,u+2.2,v+.75); return true; });
    spread(P,2.2,D-1.4,3,2.4,3,(u,v)=>{ if(!P.free(u-1,v-.6,u+1,v+.6,.8)) return false; K.box(S.top,u,v,.88,1.8,.05,.8); K.box(S.leg,u,v,.43,1.7,.86,.06); [0xf0f2f4,0x6a9ac8,0xe8d8c0].forEach((c,i)=>K.box(S.cloth,u+.55,v+.05,.93+i*.045,.27,.04,.22,0,c)); if(!V.desk) V.desk={at:[u,v+.68],reg:[u,v-.75],to:[u,v],side:u<0?-1:1,fold:1}; P.mark(u-1,v-.5,u+1,v+.5,2); P.block(u-.9,v-.4,u+.9,v+.4); return true; });
    waitChairs(K,S,P,(cu,cv)=>cv<4,1); if(!V.desk) V.desk=wrapOr(K,S,P,1.4);
    return done(); }
  return 0; }

/* who works here and where you are looked after, handed to js/enh/servicelife.js (P.shop). A place without a desk or window of its own gets by with what it has */
function serve(K,S,P,L){ const V=P.sv, prof=window.SHOPCORE&&window.SHOPFIT&&SHOPCORE.profileOf(L.type,L.name,(L.sub||'')+(L.sub?'':L.cls||'')); if(!prof||prof.flow!=='service'||!V) return; if(!V.desk&&!V.posts.length&&!(V.desk=wrapOr(K,S,P,1.4))) return;
  /* the clerk at the desk does the work where nobody else can */
  if(V.desk&&!V.posts.some(p=>!/^(wash|dry|run|bike|bench|mat|pew|read|look)$/.test(p.k))){ V.posts.push(Object.assign({k:'window',spot:V.desk.reg},V.desk)); V.desk=null; } else if(V.desk&&V.both){ V.posts.unshift(Object.assign({k:'window',spot:V.desk.reg},V.desk)); V.desk=null; } else if(!prof.desk) V.desk=null;
  const d=V.desk; const clear=(u,v)=>P.obs.every(o=>{ const x=u-o.c[0], y=v-o.c[1], c=Math.cos(o.a||0), s=Math.sin(o.a||0); return Math.abs(x*c+y*s)>o.h[0]+.5||Math.abs(y*c-x*s)>o.h[1]+.5; });   /* room to stand in front of it */
  let bin=[]; for(const w of ['sides','all']) if(!bin.length) alongWalls(P,.5,.5,w,(cu,cv,a,al)=>{ const c=al(0,.3), s=al(0,1.0); trashCan(K,S,c[0],c[1]); bin.push(s[0],s[1],c[0],c[1]); },1,null,(cu,cv)=>cv>1&&cv<Math.max(5,P.D*.4)&&(Math.min(cu-P.u0,P.u1-cu)<Math.min(cv,P.D-cv)?clear(cu-Math.sign(cu)*.75,cv):clear(cu,cv<P.D/2?cv+.75:cv-.75)));
  /* a wide room: it stands free, not far from the door */
  for(let k=0;k<200&&(!bin.length||Math.abs(bin[2])>9);k++){ const u=(k%2?-1:1)*(1.5+(k>>1)%10*.4), v=.9+Math.floor(k/20)*.3; if(P.free(u-.35,v-.35,u+.35,v+.35,.5)){ trashCan(K,S,u,v); P.mark(u-.31,v-.31,u+.31,v+.31,2); P.block(u-.27,v-.27,u+.27,v+.27); bin=[u-Math.sign(u)*.75,v,u,v]; } }
  const b=L.brand, lit=b&&prof.apron==null&&!prof.front, q=d?[0,1,2,3].map(i=>[d.reg[0]-d.side*.85*i,d.reg[1]-(i?.05:0)]):V.q?[0,1,2,3].map(i=>[V.q[0],V.q[1]-.8*i]):null;
  P.shop={prof,F:SHOPFIT.Fit(),cv:1e9,a:0,b:0,reg:d?d.reg:q?q[0]:[0,2],desk:d,queue:q,posts:V.posts,wait:V.wait,type:V.type,lifts:V.lifts,deep:!!V.deep,bin:bin.length?bin:null,shirt:lit?b.main:prof.wear,acc:b?b.acc:null,pal:b?[b.main,b.acc]:null}; }

/* ===================================================================================================================
   Phase 5 (owner 2026-12-03): rows (places of worship, cinema lobbies, libraries) and open floors (gyms, childcare,
   community centres / town halls / museums, hotel lobbies, auto repair, offices). */
const TOYS=[0xe04a3a,0xf0c030,0x3a8ad0,0x4ab060,0xf08030,0x9060c0];
function plant(K,S,u,v,big){ const h=big?1.4:.9; K.cyl(S.pot,u,v,.2,.22,.4); K.cyl(S.leaf,u,v,.4+h*.35,big?.42:.3,h*.5); K.cyl(S.leaf,u,v,.4+h*.75,big?.3:.2,h*.4); }
function lounge(K,S,P,u,v){ if(!P.free(u-1.3,v-.9,u+1.3,v+.9,.8)) return false; if(P.sv) for(const s2 of [-.75,.75]) P.sv.wait.push(seatAt(u+s2,v-.02,0,-1,.46,{out:[u+s2,v-.8]}));
  for(const s2 of [-1,1]){ K.box(S.uph,u+s2*.75,v,.24,.75,.42,.75); K.box(S.uph,u+s2*.75,v+.32,.6,.75,.45,.12); for(const s3 of [-1,1]) K.box(S.uph,u+s2*.75+s3*.33,v,.48,.1,.22,.75); }
  K.box(S.top,u,v,.42,.6,.04,.6); K.cyl(S.leg,u,v,.2,.04,.4); P.mark(u-1.3,v-.8,u+1.3,v+.8,2); P.block(u-1.15,v-.4,u+1.15,v+.45); return true; }
/* a pew facing +v (toward the front of a church): seat, back on the door side, end panels */
function pew(K,S,u0,u1,v){ const L=u1-u0, m=(u0+u1)/2; K.box(S.pew,m,v,.44,L,.05,.42); K.box(S.pew,m,v-.22,.72,L,.55,.05); for(const e of [u0+.03,u1-.03]) K.box(S.pew,e,v-.02,.48,.06,.96,.5); K.box(S.pew,m,v+.3,.85,L,.04,.12); }
function openSet(K,R,ty){ const S=serviceSet(K,R,ty);
  Object.assign(S,{pew:K.mat(pc(R,[0x6e4a30,0x8a5a36,0x4a3424,0xa77d54]),0x141210), pot:K.mat(pc(R,[0xd8d4cc,0x3a3a3a,0xb06a40]),0x101010), leaf:K.mat(pc(R,[0x3f6f3a,0x4a7a40,0x2f5a32]),0x0a1408),
    rubber:K.mat(0x2a2a2c,0x08080a), metal:K.mat(0x9aa0a6,0x141618), mat:K.mat(pc(R,[0x2f4a6a,0x6a2a2a,0x2a5a4a]),0x0c0c0c), toy:K.mat(0xffffff,0x0c0c0c),
    poster:(pc(R,[0,1,2]),K.lit('poster',K.seed)), red:K.mat(pc(R,[0xb0302a,0x2f4a8a,0x3a3a3a]),0x140808)}); return finish(S,{wood:'pew',ceramic:'pot',leaf:'leaf',rubber:'rubber mat',metal:'metal',plastic:'toy',paint:'red'}); }

/* Traughber's classrooms and halls (owner 2026-12-04: "finish up Traughber"): classrooms along the outer walls, nearest the way you came in
   first (up to 70), each 8.4 m wide and 9 m deep (6.5 where the wing is narrower) with its side walls, a corridor wall with a door gap, a
   whiteboard on one side wall, three rows of four student desks with chairs facing it, and a teacher's desk; lockers along the corridor
   side of every classroom wall; the floor left between the rooms is the hallway. Only where a corridor of free floor is left behind a room,
   so a wing is never walled off, and never over the doorways in (the plan keeps them clear). */
/* classrooms are only kept where every bit of free floor can still be walked to from a door: a 0.3 m flood fill round the
   classroom walls, desks and gym walls; a room next to a cut-off pocket is dropped (and the check run again) */
function openUp(P,rooms,W){
  const c=.3, nu=Math.ceil((P.u1-P.u0)/c), nv=Math.ceil((P.v1-P.v0)/c), HW=W/2, m=.18;
  const base=new Uint8Array(nu*nv); for(let j=0;j<nv;j++){ const v=P.v0+(j+.5)*c, xs=[], q=P.q;
    for(let e=0;e<q.length;e++){ const a=q[e], b=q[(e+1)%q.length]; if((a[1]>v)!==(b[1]>v)) xs.push(a[0]+(v-a[1])*(b[0]-a[0])/(b[1]-a[1])); }
    xs.sort((x,y)=>x-y); for(let t=0;t+1<xs.length;t+=2) for(let i=Math.max(0,Math.ceil((xs[t]-P.u0)/c-.5));i<nu&&P.u0+(i+.5)*c<=xs[t+1];i++) base[j*nu+i]=1; }
  const rect=(g,cu,cv,len,dep,a)=>{ const ca=Math.cos(a), sa=Math.sin(a), hl=len/2+m, hd=dep/2+m, ex=Math.abs(ca)*hl+Math.abs(sa)*hd, ey=Math.abs(sa)*hl+Math.abs(ca)*hd;
    for(let j=Math.max(0,Math.floor((cv-ey-P.v0)/c));j<=Math.min(nv-1,Math.floor((cv+ey-P.v0)/c));j++) for(let i=Math.max(0,Math.floor((cu-ex-P.u0)/c));i<=Math.min(nu-1,Math.floor((cu+ex-P.u0)/c));i++){
      const du=P.u0+(i+.5)*c-cu, dv=P.v0+(j+.5)*c-cv; if(Math.abs(du*ca+dv*sa)<hl&&Math.abs(-du*sa+dv*ca)<hd) g[j*nu+i]=0; } };
  const seg=(g,a,b)=>rect(g,(a[0]+b[0])/2,(a[1]+b[1])/2,Math.hypot(b[0]-a[0],b[1]-a[1]),.14,Math.atan2(b[1]-a[1],b[0]-a[0]));
  const seeds=[]; for(const d of (P.rec.planDoors||[]).concat(P.rec.doors||[])){ const q=P.uv((d.x0+d.x1)/2-d.nx*.8,(d.y0+d.y1)/2-d.ny*.8); seeds.push(q); }
  const GZ=P.rec.gymZone;
  if(GZ){ for(let z=0;z<4;z++){ const a=GZ.ring[z], b=GZ.ring[(z+1)%4], L=Math.hypot(b[0]-a[0],b[1]-a[1]), ux=(b[0]-a[0])/L, uy=(b[1]-a[1])/L;
      let t=0; const at=s=>P.uv(a[0]+ux*s,a[1]+uy*s); for(const w of (P.rec.lvl===1?[]:GZ.ways.filter(w=>w.ei===z)).sort((x,y)=>x.s0-y.s0)){ if(w.s0>t) seg(base,at(t),at(w.s0)); t=w.s1; } if(L>t) seg(base,at(t),at(L)); } }
  const flood=g=>{ const seen=new Uint8Array(nu*nv), st=[]; const push=k=>{ if(g[k]&&!seen[k]){ seen[k]=1; st.push(k); } };
    for(const [u,v] of seeds){ const i=Math.floor((u-P.u0)/c), j=Math.floor((v-P.v0)/c); if(i>=0&&j>=0&&i<nu&&j<nv) push(j*nu+i); }
    while(st.length){ const k=st.pop(), i=k%nu; if(i>0) push(k-1); if(i<nu-1) push(k+1); if(k>=nu) push(k-nu); if(k<nu*(nv-1)) push(k+nu); } return seen; };
  const open0=flood(base);                                                    // what you could reach in the bare building
  for(let pass=0;pass<8&&rooms.length;pass++){ const g=base.slice();
    for(const r of rooms){ const Dd=r.D+.22, pt=(s,o)=>[r.a[0]+r.eu*(r.t+s)+r.nu*o,r.a[1]+r.ev*(r.t+s)+r.nv*o], gc=r.gc;
      seg(g,pt(-HW,.2),pt(-HW,Dd)); seg(g,pt(HW,.2),pt(HW,Dd)); seg(g,pt(-HW,Dd),pt(gc-.55,Dd)); seg(g,pt(gc+.55,Dd),pt(HW,Dd));
      for(let rw=0;rw<(r.D>=9?3:2);rw++){ const q=pt(.6,2.4+rw*1.9); rect(g,q[0],q[1],4.6,.9,r.ang); }
      for(const [s0,s1] of [[-HW+.3,gc-.9],[gc+.9,HW-.3]]) if(s1-s0>=1.2){ const q=pt((s0+s1)/2,Dd+.3); rect(g,q[0],q[1],s1-s0,.5,r.ang); } }
    const got=flood(g), lost=[]; for(let k=0;k<g.length;k++) if(g[k]&&open0[k]&&!got[k]) lost.push(k);
    if(lost.length<=4) return;
    const bad=new Set(); for(const k of lost){ const u=P.u0+(k%nu+.5)*c, v=P.v0+(Math.floor(k/nu)+.5)*c;
      for(const r of rooms){ const du=u-r.cu, dv=v-r.cv; if(Math.abs(du*r.eu+dv*r.ev)<HW+.8&&Math.abs(du*r.nu+dv*r.nv)<r.D/2+1.2) bad.add(r); } }
    if(!bad.size) return;
    /* drop half of the offenders at a time, the ones farthest from the door first: most of them only need one neighbour gone */
    const drop=[...bad].sort((x,y)=>y.d-x.d).slice(0,Math.max(1,Math.ceil(bad.size/3)));
    for(const r of drop) rooms.splice(rooms.indexOf(r),1); } }
function schoolFloor(K,S,P,R,HC){
  const hyp=Math.hypot, wb=K.mat(0xf4f4f0,0x30302e,'smooth');
  const q=P.q, n=q.length, W=8.4, cand=[], rooms=[], lk=K.mat(pc(R,[0x2f5f8a,0x8a2a2a,0x3a6a4a,0x6a6e74]),0x101214,'paint');
  for(let i=0;i<n;i++){ const a=q[i], b=q[(i+1)%n], Le=hyp(b[0]-a[0],b[1]-a[1]); if(Le<W+1) continue;
    const eu=(b[0]-a[0])/Le, ev=(b[1]-a[1])/Le; let nu=-ev, nv=eu; if(!inPoly(q,(a[0]+b[0])/2+nu*.3,(a[1]+b[1])/2+nv*.3)){ nu=-nu; nv=-nv; }
    for(let t=.45+W/2;t<=Le-.45-W/2;t+=W){ const c=[a[0]+eu*t,a[1]+ev*t]; cand.push({a,eu,ev,nu,nv,t,ang:Math.atan2(ev,eu),d:hyp(c[0],c[1])}); } }
  cand.sort((x,y)=>x.d-y.d);
  /* the school's gym (js/enh/schools.js): nothing of the school's goes in it, and the hall in front of its double doors stays clear */
  const GZ=P.rec.gymZone; let gymUV=null;
  if(GZ){ gymUV=GZ.ring.map(q=>P.uv(q[0],q[1]));
    for(let j=P.v0+P.c/2;j<P.v1;j+=P.c) for(let i=P.u0+P.c/2;i<P.u1;i+=P.c){ if(!inPoly(gymUV,i,j)) continue; const k=P.cell(i,j); if(k>=0&&P.st[k]) P.st[k]=2; }
    for(let z=0;z<4;z++){ const a=gymUV[z], b=gymUV[(z+1)%4], mu=(a[0]+b[0])/2, mv=(a[1]+b[1])/2; P.markR(mu,mv,hyp(b[0]-a[0],b[1]-a[1]),.6,Math.atan2(b[1]-a[1],b[0]-a[0]),2); }
    for(const w of GZ.ways){ const m=P.uv((w.x0+w.x1)/2,(w.y0+w.y1)/2), e=P.uv((w.x0+w.x1)/2+w.nx*1.8,(w.y0+w.y1)/2+w.ny*1.8); if(!w.ext) P.markR(e[0],e[1],hyp(e[0]-m[0],e[1]-m[1])*2,4.2,Math.atan2(e[1]-m[1],e[0]-m[0]),3); } }
  if((P.rec.area||0)>1500){ let bs=null, bd=1e9;                                                             // the stairwell: the same place on both floors (js/enh/walk.js, LVL)
    for(let u=P.u0+3;u<P.u1-3;u+=2) for(let v=P.v0+3;v<P.v1-3;v+=2){ const d=hyp(u,v-16); if(d<bd&&P.freeR(u,v,3.4,5.2,0)&&P.freeR(u,v-4,3.4,2.4,0)){ bd=d; bs=[u,v]; } }
    if(bs){ const [cu,cv]=bs, up=P.rec.lvl===1; P.stair={u:cu,v:cv-1.7}; P.markR(cu,cv,3.4,5.2,0,2); P.blockR(cu-1.15,cv,.14,4.8,0); P.blockR(cu+1.15,cv,.14,4.8,0);
      const yel=K.mat(0xe0b020,0x40340a);
      if(!up){ for(let i=0;i<9;i++){ const h=(i+1)*.26; K.box(S.top,cu,cv-2.0+i*.5+.25,h/2,2.1,h,.5); K.box(S.steel,cu-1.1,cv-2.0+i*.5+.25,h+.45,.06,.9,.5); K.box(S.steel,cu+1.1,cv-2.0+i*.5+.25,h+.45,.06,.9,.5); }
        K.box(S.dark,cu,cv+2.3,1.9,2.4,2.0,.4); }                                                   // up to the ceiling: the flight ends in the dark of the floor above
      else { K.box(S.dark,cu,cv,.02,2.1,.03,4.5); for(const sg of [-1,1]) K.box(S.steel,cu+sg*1.1,cv,.5,.06,1.0,4.5); K.box(S.steel,cu,cv+2.28,.5,2.2,1.0,.06); }   // a rail round the way down
      K.box(yel,cu,cv-2.55,.016,2.2,.02,.16); } }
  /* the cafeteria (owner 2026-12-23): its corner is taken before the classrooms are, not far from the way in, with the hall kept open in front of it */
  if((P.rec.area||0)>1500&&P.rec.lvl!==1&&window.SHOPFIT) safe0(()=>{ const s=nookSpot(P.rec,{F:P.F,front:2,noway:true,w:[12,10.5,9,7.5],d:[12,10.5,9],ok:(x,y)=>{ const u=P.uv(x,y), k=P.cell(u[0],u[1]); return k>=0&&P.st[k]===1; },to:P.xy(0,16)}); if(!s) return;
    const a=P.uv(s.O[0],s.O[1]), b=P.uv(s.O[0]+s.N[0],s.O[1]+s.N[1]), n=[b[0]-a[0],b[1]-a[1]], t=Math.atan2(-n[0],n[1]); P.markR(a[0]+n[0]*s.d/2,a[1]+n[1]*s.d/2,s.w,s.d,t,2); P.markR(a[0]-n[0]*1.1,a[1]-n[1]*1.1,s.w,1.6,t,3); P.cafe=s; });
  for(const c of cand){ if(rooms.length>=70) break;
    for(const D of [9,6.5]){ const cu=c.a[0]+c.eu*c.t+c.nu*(D/2+.22), cv=c.a[1]+c.ev*c.t+c.nv*(D/2+.22);
      if(!P.freeR(cu,cv,W-.1,D,c.ang)) continue;
      const k=P.cell(cu+c.nu*(D/2+1.5),cv+c.nv*(D/2+1.5)); if(k<0||P.st[k]!==1) continue;                      // 1.5 m of free floor beyond it: a corridor is left
      P.markR(cu,cv,W-.3,D-.3,c.ang,5); rooms.push(Object.assign({D,cu,cv,gc:(R()-.5)*2.4},c)); break; } }
  safe0(()=>openUp(P,rooms,W));                                              // no classroom may cut a part of the school off
  const seen=new Set(), HW=W/2;
  const wall=(p0,p1)=>{ const key=[p0,p1].map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).sort().join('|'); if(seen.has(key)) return; seen.add(key);
    K.seg(p0,p1,0,HC,.14); const m=[(p0[0]+p1[0])/2,(p0[1]+p1[1])/2]; P.blockR(m[0],m[1],hyp(p1[0]-p0[0],p1[1]-p0[1]),.2,Math.atan2(p1[1]-p0[1],p1[0]-p0[0])); };
  const stu={seats:[],teach:[],rooms:[],groups:[]}, xv2=(u,v)=>[P.Rt[0]*u+P.F[0]*v, P.Rt[1]*u+P.F[1]*v];   /* where students can sit, stand and walk (walk.js students()) */
  for(const r of rooms){ const ki=stu.rooms.length, Dd=r.D+.22, pt=(s,o)=>[r.a[0]+r.eu*(r.t+s)+r.nu*o,r.a[1]+r.ev*(r.t+s)+r.nv*o], put=(m,s,o,y,su,sy,sv,col,turn)=>{ const p=pt(s,o); K.box(m,p[0],p[1],y,su,sy,sv,r.ang+(turn||0),col); };
    wall(pt(-HW,.2),pt(-HW,Dd)); wall(pt(HW,.2),pt(HW,Dd));
    const gc=r.gc;                                                                                             // the door, a little off the middle
    wall(pt(-HW,Dd),pt(gc-.55,Dd)); wall(pt(gc+.55,Dd),pt(HW,Dd)); K.seg(pt(gc-.55,Dd),pt(gc+.55,Dd),2.15,HC,.14);
    for(const sg of [-1,1]) put(S.trim,gc+sg*.57,Dd,1.07,.05,2.15,.18);                                       // the door frame
    put(wb,-HW+.1,Dd/2,1.5,.05,1.1,3.2,0,Math.PI/2); put(S.front,-HW+1.5,Dd*.3,.37,.8,.74,1.5);         // whiteboard on a side wall, teacher's desk
    { const tc=pt(-HW+.95,Dd*.5), tx=P.xy(tc[0],tc[1]), te=xv2(r.eu,r.ev); stu.teach.push({x:tx[0],y:tx[1],fx:te[0],fy:te[1]}); }
    /* the hall spot in front of this room's door; a student walks seat -> aisle -> gap between desks -> front aisle -> door -> here (walk.js students()) */
    const hA=pt(gc,Dd+1.8), hOk=inPoly(q,hA[0],hA[1]), hW=P.xy(hA[0],hA[1]), pvv=xv2(r.nu,r.nv), dirU=xv2(r.eu,r.ev); stu.rooms.push({A:hOk?hW:null,pv:pvv,du:dirU});
    const rowsN=r.D>=9?3:2;
    for(let rw=0;rw<rowsN;rw++){ const o=2.4+rw*1.9; P.blockR(pt(.6,o)[0],pt(.6,o)[1],4.6,.9,r.ang);
      for(let j=0;j<4;j++){ const s=-HW+2.7+j*1.5;
        put(S.top,s,o,.74,.5,.04,.9); put(S.leg,s,o-.38,.37,.05,.72,.05); put(S.leg,s,o+.38,.37,.05,.72,.05);   // a desk
        { const c=pt(s+.5,o), x=P.xy(c[0],c[1]), e=xv2(-r.eu,-r.ev), oF=2.4+(rowsN-1)*1.9+.95, wp=[c,pt(s+.5,o+.95),pt(s+.95,o+.95),pt(s+.95,oF),pt(gc,oF),hA].map(a=>P.xy(a[0],a[1])); stu.seats.push({x:x[0],y:x[1],fx:e[0],fy:e[1],room:ki,path:hOk?wp:null}); }
        put(S.seat,s+.5,o,.44,.4,.05,.4); put(S.seat,s+.7,o,.7,.05,.4,.4); put(S.leg,s+.5,o,.22,.05,.44,.05); } }   // its chair, facing the board
    // lockers on the corridor side of the wall either side of the door, where the floor there is free
    for(const [s0,s1] of [[-HW+.3,gc-.9],[gc+.9,HW-.3]]){ const len=s1-s0; if(len<1.2) continue; const sm=(s0+s1)/2, c=pt(sm,Dd+.3);
      if(!P.freeR(c[0],c[1],len,.5,r.ang)) continue; put(lk,sm,Dd+.3,.95,len,1.9,.45); P.blockR(c[0],c[1],len,.5,r.ang);
      for(let t2=s0+.45;t2<s1-.1;t2+=.45) put(S.dark,t2,Dd+.54,.95,.02,1.8,.01); } }
  /* hall lights (owner 2026-12-20, his photo of Traughber's hall: long white strip lights mounted along the tops of the walls on both sides of
     the hall, throwing light down the block walls). Kept in P.rec.hallLites as {x,y,dx,dy,wx,wy} in room metres (dx,dy along the wall; wx,wy
     toward the wall); walk.js hallStrips() draws them and troffers() leaves the middle of a hall dark. P.rec.classRings = each classroom's outline,
     where the ordinary ceiling lights stay. */
  const xyv=(u,v)=>[P.Rt[0]*u+P.F[0]*v, P.Rt[1]*u+P.F[1]*v], hl=[], rings=[];
  for(const r of rooms){ const Dd=r.D+.22, HW2=W/2, pt=(s,o)=>[r.a[0]+r.eu*(r.t+s)+r.nu*o,r.a[1]+r.ev*(r.t+s)+r.nv*o];
    rings.push([[-HW2,.2],[HW2,.2],[HW2,Dd],[-HW2,Dd]].map(([s,o])=>{ const c=pt(s,o); return P.xy(c[0],c[1]); }));
    for(const s of [-2.1,2.1]){ const c=pt(s,Dd+.20); if(!inPoly(q,c[0],c[1])||!inPoly(q,pt(s-.6,Dd+.20)[0],pt(s-.6,Dd+.20)[1])||!inPoly(q,pt(s+.6,Dd+.20)[0],pt(s+.6,Dd+.20)[1])) continue;
      const e=xyv(r.eu,r.ev), w=xyv(-r.nu,-r.nv), x=P.xy(c[0],c[1]); hl.push({x:x[0],y:x[1],dx:e[0],dy:e[1],wx:w[0],wy:w[1]}); } }
  /* rooms whose hall spots lie on one straight, clear stretch of corridor trade students at the bell */
  { const R2=stu.rooms, gs=[]; R2.forEach((m,i)=>{ if(!m.A) return; m.i=i;
      let g=gs.find(g=>{ const f=R2[g[0]]; return Math.abs(f.du[0]*m.du[0]+f.du[1]*m.du[1])>.98&&f.pv[0]*m.pv[0]+f.pv[1]*m.pv[1]>.9&&Math.abs((m.A[0]-f.A[0])*f.pv[0]+(m.A[1]-f.A[1])*f.pv[1])<.5; });
      if(g) g.push(i); else gs.push([i]); });
    for(const g of gs){ const f=R2[g[0]], tt=i=>(R2[i].A[0]-f.A[0])*f.du[0]+(R2[i].A[1]-f.A[1])*f.du[1]; g.sort((a2,b2)=>tt(a2)-tt(b2)); let run=[g[0]];
      const clear=(a2,b2)=>{ const A=R2[a2].A, B=R2[b2].A, L=Math.hypot(B[0]-A[0],B[1]-A[1]); for(let d=0;d<=L;d+=.8){ const k=L?d/L:0, c=P.uv(A[0]+(B[0]-A[0])*k,A[1]+(B[1]-A[1])*k); if(!inPoly(q,c[0],c[1])) return false; } return true; };
      for(let z=1;z<g.length;z++){ if(clear(g[z-1],g[z])) run.push(g[z]); else{ if(run.length>1) stu.groups.push(run); run=[g[z]]; } }
      if(run.length>1) stu.groups.push(run); } }
  // lockers along any outer wall that no classroom took (a strip light over every other bay)
  let bay=0;
  alongWalls(P,2.4,.45,'all',(cu,cv,a,al)=>{ const c=al(0,.22); K.box(lk,c[0],c[1],.95,2.4,1.9,.45,a);
    for(let t=-1.05;t<1.1;t+=.3){ const sm=al(t,.46); K.box(S.dark,sm[0],sm[1],.95,.02,1.8,.01,a); }
    if((bay++)%2===0){ const l=al(0,.35), e=xyv(Math.cos(a),Math.sin(a)), l0=al(0,.22), w=[l0[0]-l[0],l0[1]-l[1]], wl=Math.hypot(w[0],w[1])||1, wv=xyv(w[0]/wl,w[1]/wl), x=P.xy(l[0],l[1]); hl.push({x:x[0],y:x[1],dx:e[0],dy:e[1],wx:wv[0],wy:wv[1]}); } },40);
  if(P.cafe){ rings.push(P.cafe.ring); const C=window.SHOPCORE, s=P.cafe, g=C.carve(C.grid(P.u0,P.v0,P.u1,P.v1,.4,(u,v)=>{ const k=P.cell(u,v); return k>=0&&(P.st[k]===1||P.st[k]===3); }),P.obs,.25); s.way=(C.path(g,P.uv(s.O[0]-s.N[0]*.8,s.O[1]-s.N[1]*.8),[0,.8])||[]).map(z=>P.xy(z[0],z[1])); }   /* how the others get there from the front door */
  P.rec.hallLites=hl; P.rec.classRings=rings; P.rec.stu=stu;
  return rooms.length; }
function rowsAndOpen(K,P,R,L,HC,g){ const ty=L.type, S=openSet(K,R,ty), D=P.D, sub=L.sub||'', A=P.rec.area||((P.u1-P.u0)*D); let n=0;
  const SV=desk=>P.sv={posts:[],wait:[],type:[],lifts:[],desk:desk||null,q:null,both:true};
  /* somebody who stands in the room to talk to: as near (u, v) as there is room */
  const host=(u,v)=>{ for(let r=0;r<6;r+=.4) for(let i=0;i<(r?12:1);i++){ const a=i*Math.PI/6, x=u+Math.cos(a)*r, y=v+Math.sin(a)*r; if(P.free(x-.7,y-1.1,x+.7,y+.4,.2)){ P.sv.posts.push({k:'talk',at:[x+.15,y],to:[x-.15,y-1],spot:[x-.15,y-.95]}); P.mark(x-.4,y-1.1,x+.5,y+.3,3); return true; } } return false; };
  if(ty==='worship'){ SV();
    // the front: a platform across the far wall with a lectern and a table (a cross on the wall for a Christian church)
    const pv=D-Math.min(4,Math.max(2.5,D*.18)); let platW=0;
    for(const [a,b] of lineSegs(P,pv+.3)){ const w=Math.min(b-a-1,Math.max(4,(b-a)*.6)); if(w<3) continue; const m=(a+b)/2; platW=w; const top=vSpan(P,m,pv);
      K.box(S.pew,m,(pv+top)/2,.2,w,.4,top-pv); P.mark(m-w/2,pv,m+w/2,top,2); P.block(m-w/2,pv,m+w/2,top);
      K.box(S.front,m-w*.3,pv+1,.95,.6,1.1,.5); K.box(S.top,m+.6,pv+1.4,.85,1.8,.05,.8); K.box(S.cloth,m+.6,pv+1.4,.62,1.7,.45,.7,0,0xf2eee4);
      if(sub==='christian'||!sub){ K.box(S.pew,m,top-.25,2.5,.16,2,.08); K.box(S.pew,m,top-.25,2.9,1.1,.16,.08); }
      break; }
    // pews in two blocks with an aisle up the middle (from the door), side aisles along the walls
    for(let v=3;v<pv-(P.D<8?1.4:2.1);v+=1.0) for(const [a,b] of lineSegs(P,v)){ for(const [s0,s1] of [[a+1,-.8],[.8,b-1]]){ const L2=Math.min(6.5,s1-s0); if(L2<1.5) continue; const u0=s0<0?s1-L2:s0, u1=u0+L2;
        if(!P.free(u0,v-.3,u1,v+.35)) continue; pew(K,S,u0,u1,v); { const e=s0<0?u1:u0, s=s0<0?-1:1; for(const t of [.42,1.12]) if(t<L2-.3) P.sv.posts.push({k:'pew',seat:seatAt(e+s*t,v,0,1,.465,{out:[e-s*.42,v]}),to:[0,pv+1]}); } P.mark(u0,v-.3,u1,v+.35,2); P.block(u0,v-.27,u1,v+.32); n++; } }
    host(.3,pv-.5); serve(K,S,P,L); return n; }
  if(ty==='cinema'){
    if(window.SHOPFIT&&window.SHOPFAST){ const S2=diningSet(K,R,'fast_food',L.wallHex), s=SHOPFIT.plan(P,R,L,HC,{partition,kitchen,spread,K,S:S2}); if(s){ alongWalls(P,1,.06,'sides',(cu,cv,a,al)=>{ const c=al(0,.03), b=al(0,.012); K.box(S.dark,b[0],b[1],1.6,.83,1.18,.02,a); K.box(S.poster,c[0],c[1],1.6,.75,1.1,.02,a); },10,2.5,(cu,cv)=>cv<s.cv-.6); return s.seats.length; } }
    const cv0=Math.max(3,Math.min(D-1.6,D*.6)); P.vp=cv0+.78;            /* the menu panels stand on the counter's back edge */
    serviceCounter(K,{front:S.front,top:S.top,dark:S.dark,screen:S.screen,glass:S.glass,case:K.glowMat(0xf4e2a0),menu:[K.lit('menu',1),K.lit('menu',0)]},P,-3,3,cv0,HC,{reg:3,cas:true,menu:true});
    alongWalls(P,1,.06,'sides',(cu,cv,a,al)=>{ const c=al(0,.03); K.box(S.poster,c[0],c[1],1.6,.75,1.1,.02,a); },10,2.5);
    spread(P,2,D-3,4.5,4,4,(u,v)=>lounge(K,S,P,u,v));
    return 1; }
  if(ty==='library'){
    const V=SV(wrapOr(K,S,P,3)); let nl=0; const mid=Math.max(4,D*.45);
    n+=gondolas(K,{base:S.dark,shelf:S.pew},P,R,mid,D-1.6,{h:1.9,pal:'books',w:1,aisle:1.6,edge:1.6,max:30,put:(u,w,a,b)=>{ if(nl++%3===0&&b-a>1) V.posts.push({k:'look',spot:[u+w+.8,a+.75],to:[u+w/2,a+.75],y:1.3}); }});
    alongWalls(P,2.4,.4,'nofront',(cu,cv,a,al)=>wallShelf(K,{shelf:S.pew},R,cu,cv,a,al,2.4,.4,2,'books'),12);
    n+=tables1(K,{top:S.pew,leg:S.leg,seat:S.seat},P,3,mid-.5,{four:true,h:.75,use:'read'});
    spread(P,2.5,mid-1,5,4,2,(u,v)=>lounge(K,S,P,u,v));
    serve(K,S,P,L); return n; }
  if(ty==='gym'){
    const V=SV(wrapOr(K,S,P,2)); host(-1.6,D*.35);
    // a mirror wall at the back, cardio machines in rows facing it, free weights along a side, mats
    alongWalls(P,2,.05,'back',(cu,cv,a,al)=>{ const c=al(0,.03); K.box(S.mirror,c[0],c[1],1.4,1.95,2,.02,a); },12);
    alongWalls(P,2.2,1.2,'sides',(cu,cv,a,al)=>{ const r=al(0,.3); K.box(S.dark,r[0],r[1],.45,2,.08,.5,a); for(let t=-.85;t<.9;t+=.24) for(const y of [.25,.6]){ const d=al(t,.3); K.cyl(S.metal,d[0],d[1],y+.12,.07,.18); } },6,null,(cu,cv)=>cv>D*.45);
    n+=spread(P,2.2,D*.55,1.5,2.6,24,(u,v,i,j)=>{ if(!P.free(u-.55,v-1.1,u+.55,v+1.1,.5)) return false;
      if((i+j)%3){ K.box(S.rubber,u,v,.09,.78,.13,1.76); K.box(S.dark,u,v-.06,.165,.52,.03,1.6); K.box(S.metal,u,v-.87,.13,.6,.09,.05); K.box(S.rubber,u,v+.68,.2,.7,.16,.4);   /* a treadmill: deck, belt, motor cover, posts, side rails, screen */
        for(const s2 of [-.36,.36]){ K.box(S.metal,u+s2,v-.06,.17,.09,.03,1.55); K.box(S.metal,u+s2,v+.74,.72,.05,1.05,.07); K.box(S.rubber,u+s2,v+.48,1.0,.04,.05,.55); } K.box(S.rubber,u,v+.74,1.2,.76,.2,.1); K.box(S.screen,u,v+.7,1.36,.5,.28,.04); K.box(S.metal,u,v+.5,1.02,.68,.035,.035);
        V.posts.push({k:'run',on:[u,v-.1],y:.18,spot:[u,v-1.3],to:[u,v+3]}); }
      else { K.box(S.metal,u,v-.62,.05,.5,.05,.07); K.box(S.metal,u,v+.62,.05,.5,.05,.07); K.box(S.metal,u,v,.13,.07,.08,1.24); K.disc(S.dark,u,v+.42,.38,.27,.09); K.disc(S.metal,u,v+.42,.38,.1,.11); K.box(S.metal,u,v-.2,.45,.05,.6,.06); K.box(S.rubber,u,v-.2,.78,.2,.07,.27);   /* a bike */
        K.box(S.metal,u,v+.2,.62,.05,.95,.06); K.box(S.rubber,u,v+.2,1.08,.46,.035,.04); for(const s2 of [-.2,.2]) K.box(S.rubber,u+s2,v+.12,1.1,.035,.035,.2); K.box(S.screen,u,v+.27,1.24,.26,.18,.03); K.box(S.metal,u,v+.1,.3,.36,.03,.03);
        V.posts.push({k:'bike',seat:seatAt(u,v-.2,0,1,.8,{out:[u,v-1.3],foot:.22}),to:[u,v+3]}); }
      P.mark(u-.55,v-1,u+.55,v+1,2); P.block(u-.4,v-.9,u+.4,v+.9); return true; });
    let nb=0; n+=spread(P,D*.55,D-1.2,3,3,10,(u,v)=>{ if(!P.free(u-1.4,v-1.2,u+1.4,v+1.2,.6)) return false; K.box(S.mat,u,v,.01,2.6,.02,2.2);
      if(nb++%2){ for(const a of [-.6,.6]) for(const b of [-.5,.5]) K.box(S.metal,u+a,v+b,1.1,.06,2.2,.06); K.box(S.metal,u,v,1.5,1.9,.05,.05); for(const s2 of [-.85,.85]) K.disc(S.dark,u+s2,v,1.5,.22,.06); }
      else { K.box(S.uph,u,v,.42,.3,.08,1.2); for(const b of [-.45,.45]){ K.box(S.metal,u,v+b,.2,.07,.38,.06); K.box(S.metal,u,v+b,.02,.5,.04,.07); } K.box(S.metal,u,v,.35,.06,.05,.9); for(const s2 of [-.5,.5]){ K.cyl(S.dark,u+s2,v-.3,.08,.075,.09); K.cyl(S.metal,u+s2,v-.3,.08,.02,.2); } V.posts.push({k:'bench',seat:seatAt(u,v-.3,0,1,.46,{out:[u,v-1.05]}),to:[u,v+3]}); }
      P.mark(u-1.3,v-1.1,u+1.3,v+1.1,2); P.block(u-.7,v-.6,u+.7,v+.6); return true; });
    let nm=0; const mats=(u,v)=>{ if(nm>3||!P.free(u-.6,v-1.05,u+.6,v+1.05,.3)) return; nm++; K.box(S.mat,u,v,.012,.62,.02,1.8); V.posts.push({k:'mat',on:[u,v-.2],y:.02,spot:[u,v-1],to:[u,v+3]}); P.mark(u-.4,v-1,u+.4,v+1,3); }; for(let v=D-1.6;v>D*.4;v-=.5) for(let u=P.u0+1;u<P.u1-.9;u+=.5) mats(u,v);
    serve(K,S,P,L); return n; }
  if(ty==='childcare'){ SV(wrapOr(K,S,P,1.6)); waitChairs(K,S,P,(cu,cv)=>cv<4.5,1); host(-1.3,D*.45);
    alongWalls(P,2.4,.4,'nofront',(cu,cv,a,al)=>{ for(let t=-1;t<1.05;t+=.4) for(const y of [.25,.65,1.05]){ const c=al(t,.2); K.box(S.toy,c[0],c[1],y,.36,.36,.38,a,pc(R,TOYS)); } },8);
    n+=spread(P,2.2,D-1.4,2.6,2.6,10,(u,v)=>{ if(!P.free(u-1,v-1,u+1,v+1,.6)) return false; K.cyl(S.toy,u,v,.5,.5,.04,pc(R,TOYS)); K.cyl(S.leg,u,v,.25,.04,.48);
      for(let k=0;k<4;k++){ const t=k*Math.PI/2+.4, cu=u+Math.cos(t)*.72, cv=v+Math.sin(t)*.72; K.box(S.toy,cu,cv,.3,.3,.04,.3,t,pc(R,TOYS)); for(const a of [-.11,.11]) for(const b of [-.11,.11]) K.cyl(S.leg,cu+Math.cos(t)*a-Math.sin(t)*b,cv+Math.sin(t)*a+Math.cos(t)*b,.145,.012,.29); K.box(S.toy,cu+Math.cos(t)*.14,cv+Math.sin(t)*.14,.45,.04,.3,.3,t,pc(R,TOYS)); }
      P.mark(u-.95,v-.95,u+.95,v+.95,2); P.block(u-.5,v-.5,u+.5,v+.5); return true; });
    spread(P,2.2,D-1.4,4,4,2,(u,v)=>{ if(!P.free(u-1.5,v-1.5,u+1.5,v+1.5,.6)) return false; K.box(S.toy,u,v,.01,2.8,.02,2.8,0,pc(R,TOYS)); P.mark(u-1.4,v-1.4,u+1.4,v+1.4,2); return true; });
    serve(K,S,P,L); return n; }
  if(ty==='hotel'){
    const fd=Math.min(D-1.6,Math.max(3.5,D*.55)); serviceCounter(K,S,P,-2.4,2.4,fd,HC,{reg:2}); P.mark(-2.4,fd+.7,2.4,fd+1.6,4); { const V=SV(); for(const u of [-1.1,.5]) V.posts.push({k:'window',spot:[u,fd-.45],at:[u,fd+1.05],to:[u,fd+.35]}); P.mark(-2.2,fd-1.2,.6,fd-.05,3); }
    { const bv=Math.min(D-.3,fd+2.1), h=Math.min(HC-.25,2.5); if(bv>fd+1.5){ K.box(S.pew,0,bv,h/2,5,h,.08); P.block(-2.5,bv-.05,2.5,bv+.05); P.mark(-2.5,bv-.1,2.5,bv+.1,2); for(let i=0;i<5;i++) K.box(S.dark,-2+i,bv-.045,h/2,.012,h-.1,.01); K.box(S.pew,1.3,bv-.16,1.05,1.7,.05,.24); K.box(S.pew,1.3,bv-.16,1.45,1.7,.05,.24);   /* wood wall behind the desk: clocks, keys and a plant */
        for(let i=0;i<8;i++) K.box(S.white,.62+i*.19,bv-.14,1.55,.13,.16,.12,0); for(let i=0;i<6;i++) K.box(S.metal,.66+i*.25,bv-.14,1.12,.03,.08,.02); for(const x of [-1.9,-1.1,-.3]){ K.disc(S.dark,x,bv-.05,1.75,.21,.03); K.disc(S.white,x,bv-.068,1.75,.185,.012); K.box(S.dark,x+.035,bv-.08,1.75+.03,.012,.1,.008,0); K.box(S.dark,x-.05,bv-.08,1.75,.1,.012,.008,0); } } }
    n+=spread(P,2.4,fd-1.2,4.2,3.8,6,(u,v)=>Math.abs(u)<1.9&&P.u1>4.6?lounge(K,S,P,u<0?-2.6:2.6,v):lounge(K,S,P,u,v));   /* clear from the door to the desk */
    for(const s2 of [-1,1]) if(P.free(s2*1.4-.4,1,s2*1.4+.4,1.8)){ plant(K,S,s2*1.6,1.4,true); P.block(s2*1.6-.3,1.1,s2*1.6+.3,1.7); }
    if(P.free(3,1.5,4,3)){ K.box(S.metal,3.5,2.2,.25,.6,.06,1); K.cyl(S.metal,3.2,2.2,1.05,.02,1.6); K.cyl(S.metal,3.8,2.2,1.05,.02,1.6); K.box(S.metal,3.5,2.2,1.85,.66,.04,.04); P.block(3.1,1.7,3.9,2.7); }
    serve(K,S,P,L); return n+1; }
  if(ty==='auto'){ const V=P.sv={posts:[],wait:[],type:[],lifts:[],desk:wrapOr(K,S,P,2),q:null};
    const benches=()=>alongWalls(P,2,.7,'nofront',(cu,cv,a,al)=>{ const b=al(0,.35); K.box(S.red,b[0],b[1],.5,2,1,.6,a); K.box(S.metal,b[0],b[1],1.02,2.04,.04,.66,a); },6);
    const VH=window.YD&&YD.VEH;                                               /* the first lift is kept free for your car (js/enh/servicelife.js) */
    const liftAt=(u,v,pad)=>{ if(!P.free(u-2,v-3.3,u+2,v+3.3,typeof pad==='number'?pad:.6)) return false;
      for(const s2 of [-1.45,1.45]){ K.box(S.red,u+s2,v,1.5,.3,3,.3); K.box(S.dark,u+s2,v,.03,.6,.06,.6); K.box(S.metal,u+s2*.75,v-1,1.2,.9,.08,.12); K.box(S.metal,u+s2*.75,v+1,1.2,.9,.08,.12); }
      if(VH&&VH.show&&V.lifts.length){ const key=pc(R,VH.SHOW), inRoom=o=>{ if(o.isMesh){ o.frustumCulled=false; o.renderOrder=1; } }, car=safe0(()=>VH.show(key,pc(R,VH.REAL[key].colors),inRoom)); if(car){ const xy=P.xy(u,v); car.position.set(xy[0],1.25,-xy[1]); car.rotation.y=Math.atan2(P.Rt[1],P.Rt[0]); car.traverse(inRoom); g.add(car); CUR_CARS.push(car); } }
      P.mark(u-1.9,v-3.2,u+1.9,v+3.2,2); P.block(u-1.65,v-.2,u-1.25,v+.2); P.block(u+1.25,v-.2,u+1.65,v+.2); V.lifts.push([u,v]); V.posts.push({k:'lift',lift:[u,v],spot:[u+(u>0?-1.8:1.8),v-1.3],at:[u+(u>0?-1.42:1.42),v-1.45],to:[u+(u>0?-.8:.8),v-1.45]}); return true; };
    n+=spread(P,3,D-1,4.6,7.2,4,(u,v)=>liftAt(u,v)); for(let v=D-3.6;v>4.4&&!V.lifts.length;v-=.25) for(let u=P.u0+2.2;u<P.u1-2.1;u+=.25) if(liftAt(u,v,.05)) break;   /* a small shop has one */
    benches(); waitChairs(K,S,P,(cu,cv)=>cv<4.5,1);
    spread(P,2,D-1,2,2,6,(u,v)=>{ if(!P.free(u-.5,v-.5,u+.5,v+.5,.4)) return false; for(let k=0;k<4;k++) K.cyl(S.dark,u,v,.12+k*.23,.33,.22); P.mark(u-.4,v-.4,u+.4,v+.4,2); P.block(u-.35,v-.35,u+.35,v+.35); return true; });
    serve(K,S,P,L); return n; }
  if(ty==='schoolrooms') return schoolFloor(K,S,P,R,HC);
  if(ty==='office'){ const V=P.sv={posts:[],wait:[],type:[],lifts:[],desk:wrapOr(K,S,P,2.4),q:null,deep:true}; waitChairs(K,S,P,(cu,cv)=>cv<4.2,1);
    let vp=null; if(D>=11&&A>=150){ vp=D-4.6; P.vp=vp; partition(K,S,P,vp,HC,R()<.5?1:-1);
      const segs=lineSegs(P,vp+2.3); if(segs.length){ const [a,b]=segs[0], m=(a+b)/2, L2=Math.min(5,b-a-2.4); if(L2>1.8&&P.free(m-L2/2-.8,vp+1.3,m+L2/2+.8,vp+3.3,.3,4)){ K.box(S.pew,m,vp+2.3,.74,L2,.05,1.2); K.box(S.leg,m,vp+2.3,.37,L2*.6,.72,.4);
        let k=0; for(let t=-L2/2+.4;t<L2/2-.2;t+=.8){ const a2=chair(K,S,m+t,vp+1.35,0), b2=chair(K,S,m+t,vp+3.25,1); a2.out=[m+t,vp+.75]; a2.t=[m+t,vp+2,.77]; if(k++%2===0) V.posts.push({k:'desk',seat:a2,staff:b2,at:[b2.u,b2.v],to:[m+t,vp+2.5]}); } P.block(m-L2/2,vp+1.7,m+L2/2,vp+2.9); } } }
    if(!V.posts.length) for(let v=Math.min(D-2.2,6);v>2.6&&!V.posts.length;v-=.5) for(let u=P.u0+1.4;u<P.u1-1.2;u+=.5) if(talkDesk(K,S,P,u,v)) break;   /* no meeting room: one desk to sit down at */
    n+=spread(P,2.4,(vp||D)-1,3.2,3.4,16,(u,v)=>{ if(!P.free(u-1,v-1.4,u+1,v+1.4,.6)) return false; deskPod(K,S,u,v,P); P.mark(u-1,v-1.4,u+1,v+1.4,2); P.block(u-.8,v-.75,u+.8,v+.75); return true; });
    for(const s2 of [-1,1]) if(P.free(s2*2.2-.3,1,s2*2.2+.3,1.6)) plant(K,S,s2*2.2,1.3,true);
    serve(K,S,P,L); return n; }
  // civic: a counter, folding tables in rows; a museum: plinths and framed pictures
  if(sub==='museum'){ const V=SV(wrapOr(K,S,P,1.6)), OLD=['A letter from the first settlers, 1834.','The old mill by the river, about 1880.','Main Street in the snow, 1912.','A school class with its teacher, 1905.','The first car in town, 1908.','The bridge the year it opened.','A farm family at harvest time, 1921.','The depot, when trains still stopped here.'], THING=['A milk can from a farm nearby.','An oil lamp, still working.','A clay jug, found while digging a well.','A bell from the old schoolhouse.','A pocket watch that stopped in 1919.','A hand plane that built half the town.'], gold=K.mat(0xc09a4a,0x201808,'metal'), clay=K.mat(0x9a5a3a,0x140a06), THING3=[
      (u,v)=>{ K.cyl(S.metal,u,v,1.14,.13,.26); K.cyl(S.metal,u,v,1.3,.085,.08); K.cyl(S.metal,u,v,1.36,.105,.04); for(const s of [-1,1]) K.box(S.metal,u+s*.14,v,1.22,.03,.08,.025); },
      (u,v)=>{ K.cyl(gold,u,v,1.03,.09,.05); K.cyl(gold,u,v,1.11,.06,.11); K.cyl(S.dark,u,v,1.18,.045,.03); K.cyl(S.glass,u,v,1.32,.05,.26); },
      (u,v)=>{ K.cyl(clay,u,v,1.05,.1,.1); K.cyl(clay,u,v,1.16,.135,.13); K.cyl(clay,u,v,1.26,.09,.08); K.cyl(clay,u,v,1.34,.05,.09); K.box(clay,u+.13,v,1.26,.12,.025,.03); K.box(clay,u+.18,v,1.2,.025,.14,.03); },
      (u,v)=>{ K.box(S.pew,u,v,1.02,.36,.04,.16); for(const s of [-1,1]) K.box(S.pew,u+s*.16,v,1.2,.03,.36,.05); K.box(S.pew,u,v,1.39,.36,.03,.05); K.cyl(gold,u,v,1.15,.115,.04); K.cyl(gold,u,v,1.21,.09,.09); K.cyl(gold,u,v,1.29,.065,.08); K.cyl(S.dark,u,v,1.1,.018,.06); },
      (u,v)=>{ K.box(S.uph,u,v+.03,1.1,.26,.2,.1); K.disc(gold,u,v-.035,1.12,.08,.024); K.disc(S.white,u,v-.05,1.12,.068,.008); K.box(S.dark,u,v-.056,1.14,.006,.045,.004); K.box(S.dark,u+.016,v-.056,1.12,.036,.006,.004); K.disc(gold,u,v-.035,1.215,.02,.012); },
      (u,v)=>{ K.box(S.pew,u,v,1.05,.4,.08,.11); K.box(S.metal,u,v,1.005,.41,.012,.115); K.box(S.metal,u+.02,v,1.13,.012,.12,.06); K.cyl(S.pew,u-.13,v,1.13,.028,.09); K.box(S.pew,u+.13,v,1.14,.05,.12,.035); }]; let np=0, ex=0;
    alongWalls(P,1.4,.05,'nofront',(cu,cv,a,al)=>{ const c=al(0,.03), s=al(0,1.25); if(np%2===0) V.posts.push({k:'look',spot:s,to:c,y:1.55,txt:OLD[(np>>1)%OLD.length]}); np++; K.box(S.dark,c[0],c[1],1.55,1.1,.85,.04,a); K.box(S.poster,c[0],c[1],1.55,.95,.7,.05,a); },16,2.6);
    n=spread(P,2.5,D-1.5,3.5,3.5,12,(u,v)=>{ if(!P.free(u-.6,v-.6,u+.6,v+.6,.8)) return false; V.posts.push({k:'look',spot:[u,v-.95],to:[u,v],y:1.2,txt:THING[ex++%THING.length]}); K.box(S.white,u,v,.5,.6,1,.6); K.box(S.glass,u,v,1.3,.56,.6,.56); THING3[(ex-1)%6](u,v); K.box(S.dark,u,v-.305,.82,.3,.12,.01); K.box(S.white,u,v-.312,.82,.27,.09,.006); P.block(u-.35,v-.35,u+.35,v+.35); P.mark(u-.5,v-.5,u+.5,v+.5,2); return true; }); serve(K,S,P,L); return n; }
  const V=SV(wrapOr(K,S,P,2.4));
  n+=spread(P,3,D-1.5,3.2,2.6,14,(u,v)=>{ if(!P.free(u-1.2,v-.9,u+1.2,v+.9,.6)) return false; K.box(S.white,u,v,.74,1.8,.04,.75); for(const s2 of [-.8,.8]) K.box(S.leg,u+s2,v,.37,.04,.72,.6);
    for(const t of [-.5,.5]) for(const f of [0,1]){ const c=chair(K,S,u+t,v+(f?.65:-.65),f); c.out=[u+t,v+(f?1.25:-1.25)]; c.t=[u+t,v,.77]; V.wait.push(c); } P.mark(u-1.1,v-.85,u+1.1,v+.85,2); P.block(u-.9,v-.38,u+.9,v+.38); return true; });
  waitChairs(K,S,P,(cu,cv)=>cv<4,2);
  serve(K,S,P,L); return n; }

/* ===================================================================================================================
   Phase 6 (owner 2026-12-03: "make sure there is a door for each business/lot"): strip malls. A building with two or more
   businesses is cut into units, one per business, by walls straight across the storefront halfway between them; each unit
   is its own walk-in record (js/enh/walk.js recsNear swaps the building for its units), so going in, the walls that keep you
   in, the room and its furniture are all that unit's own. js/enh/buildings.js puts an entrance in front of every business.
   Not split: a big store (over 2500 m²) with an anchor in it — the counters inside a supermarket aren't shops of their own. */
const UNITS=new Map();                                    // rec.key -> {sig, list}
/* where a strip's units are: the businesses' places along the storefront axis (origin o, direction u), those closer than
   3 m taken as one, cuts halfway between. js/enh/buildings.js places the doors with the same rule, so every unit has one.
   null: not a strip (fewer than two businesses, or a big store with an anchor in it). */
function unitCuts(biz,area,o,u){ biz=(biz||[]).filter(b=>typeOf(b)); if(biz.length<2||((area||0)>2500&&biz.some(b=>ANCHOR.has(typeOf(b))))) return null;
  const t=q=>(q[0]-o[0])*u[0]+(q[1]-o[1])*u[1], ts=biz.map(b=>t([b.x,b.y])).sort((x,y)=>x-y), keep=[]; for(const x of ts) if(!keep.length||x-keep[keep.length-1]>3) keep.push(x);
  if(keep.length<2) return null; const cuts=[]; for(let i=0;i+1<keep.length;i++) cuts.push((keep[i]+keep[i+1])/2);
  /* a bowling alley in a strip takes a wider slice (room for its lanes), leaving each neighbour at least 3 m past its door */
  const al=biz.find(b=>typeOf(b)==='bowling');
  if(al){ const need=window.BOWLING?BOWLING.widthFor(al.name):15, ta=t([al.x,al.y]); let k=0; for(let i=1;i<keep.length;i++) if(Math.abs(keep[i]-ta)<Math.abs(keep[k]-ta)) k=i;
    if(k>0) cuts[k-1]=Math.min(cuts[k-1],Math.max(keep[k-1]+3,keep[k]-need/2));
    if(k<cuts.length) cuts[k]=Math.max(cuts[k],Math.min(keep[k+1]-3,keep[k]+need/2)); }
  return {ts:keep,cuts,t}; }
// the polygon p cut to lo <= (q - o)·u <= hi (two half-planes, Sutherland–Hodgman)
function slab(p,o,u,lo,hi){ const t=q=>(q[0]-o[0])*u[0]+(q[1]-o[1])*u[1];
  const cut=(poly,keep,lim)=>{ const out=[]; for(let i=0;i<poly.length;i++){ const a=poly[i], b=poly[(i+1)%poly.length], ta=t(a), tb=t(b), ia=keep(ta), ib=keep(tb);
      if(ia) out.push(a); if(ia!==ib){ const f=(lim-ta)/(tb-ta); out.push([a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f]); } } return out; };
  let r=p; if(lo>-1e8) r=cut(r,x=>x>=lo,lo); if(r.length>2&&hi<1e8) r=cut(r,x=>x<=hi,hi);
  const o2=[]; for(const q of r) if(!o2.length||Math.hypot(q[0]-o2[o2.length-1][0],q[1]-o2[o2.length-1][1])>.02) o2.push(q);
  if(o2.length>2&&Math.hypot(o2[0][0]-o2[o2.length-1][0],o2[0][1]-o2[o2.length-1][1])<=.02) o2.pop();
  return o2.length>2?o2:null; }
// a piece of wall from A to B (local metres) on polygon p: {ei, s0, s1} along that edge, or null when it isn't on one
function onEdge(p,A,B){ let best=null;
  for(let i=0;i<p.length;i++){ const a=p[i], b=p[(i+1)%p.length], L=Math.hypot(b[0]-a[0],b[1]-a[1]); if(L<.05) continue; const ux=(b[0]-a[0])/L, uy=(b[1]-a[1])/L;
    const d=q=>Math.abs((q[0]-a[0])*uy-(q[1]-a[1])*ux), s=q=>(q[0]-a[0])*ux+(q[1]-a[1])*uy, e=d(A)+d(B);
    if(e<.3&&(!best||e<best.e)){ const s0=s(A), s1=s(B); if(Math.max(s0,s1)<-.1||Math.min(s0,s1)>L+.1) continue; best={ei:i,s0:Math.max(0,Math.min(s0,s1)),s1:Math.min(L,Math.max(s0,s1)),e}; } }
  return best; }
function areaOf(p){ let a=0; for(let i=0;i<p.length;i++){ const q=p[i], r=p[(i+1)%p.length]; a+=q[0]*r[1]-r[0]*q[1]; } return Math.abs(a)/2; }
function units(rec){
  if(!rec||rec.store||rec.house||rec.parent||!rec.p||!rec.kx||!window.ROOFS||!ROOFS.bizOf||(rec.doors||[]).length<2) return null;
  const alley=!!(window.BOWLING&&BOWLING.isAlley(rec)); if(alley&&!BOWLING.shared(rec)) return null;     /* an alley on its own is all one room */
  const biz=ROOFS.bizOf(rec).filter(b=>typeOf(b)), sig=biz.length+'|'+rec.doors.length+'|'+(rec.win||[]).length+'|'+(alley?1:0);
  const c=UNITS.get(rec.key); if(c&&c.sig===sig) return c.list;
  let list=null;
  const p=rec.p; let a, u;
  if(rec.sf){ a=rec.sf.o; u=rec.sf.u; }                   /* the storefront axis js/enh/buildings.js used for the doors */
  else { const cnt=new Map(); for(const d of rec.doors) cnt.set(d.ei,(cnt.get(d.ei)||0)+1); let fe=rec.doors[0].ei, fc=0; for(const [e,n] of cnt) if(n>fc){ fc=n; fe=e; }
    const A0=p[fe], B0=p[(fe+1)%p.length], L=Math.hypot(B0[0]-A0[0],B0[1]-A0[1])||1; a=A0; u=[(B0[0]-A0[0])/L,(B0[1]-A0[1])/L]; }
  const UC=unitCuts(biz,rec.area,a,u);
  if(UC){ const t=UC.t, cuts=UC.cuts; {
      const bounds=[-1e9].concat(cuts,[1e9]); list=[];
      for(let i=0;i+1<bounds.length;i++){ const lo=bounds[i], hi=bounds[i+1], q=slab(p,a,u,lo,hi); if(!q||areaOf(q)<12) continue;
        const remap=(arr,xy)=>{ const out=[]; for(const d of arr||[]){ const A=xy(d,0), B=xy(d,1), tm=(t(A)+t(B))/2; if(tm<lo+.3||tm>hi-.3) continue; const e=onEdge(q,A,B); if(e) out.push(Object.assign({},d,{ei:e.ei,s0:+e.s0.toFixed(2),s1:+e.s1.toFixed(2)})); } return out; };
        const dxy=(d,k)=>k?[d.x1,d.y1]:[d.x0,d.y0];
        const wxy=(w,k)=>{ const A=p[w.ei], B=p[(w.ei+1)%p.length], LL=Math.hypot(B[0]-A[0],B[1]-A[1])||1, s=k?w.s1:w.s0; return [A[0]+(B[0]-A[0])/LL*s,A[1]+(B[1]-A[1])/LL*s]; };
        // windows may run across a cut: clip each to the unit first
        const wins=[]; for(const w of rec.win||[]){ let A=wxy(w,0), B=wxy(w,1); const tA=t(A), tB=t(B); if(Math.max(tA,tB)<lo||Math.min(tA,tB)>hi) continue;
          const clipT=(P1,P2,tt)=>{ const t1=t(P1), t2=t(P2); if(Math.abs(t2-t1)<1e-6) return P1; const f=(tt-t1)/(t2-t1); return [P1[0]+(P2[0]-P1[0])*f,P1[1]+(P2[1]-P1[1])*f]; };
          if(tA<lo) A=clipT(A,B,lo+.2); else if(tA>hi) A=clipT(A,B,hi-.2); if(t(B)<lo) B=clipT(A,B,lo+.2); else if(t(B)>hi) B=clipT(A,B,hi-.2);
          const e=onEdge(q,A,B); if(e&&e.s1-e.s0>.3) wins.push(Object.assign({},w,{ei:e.ei,s0:+e.s0.toFixed(2),s1:+e.s1.toFixed(2)})); }
        list.push(Object.assign({},rec,{key:rec.key+'#u'+i,p:q,area:areaOf(q),doors:remap(rec.doors,dxy),garages:remap(rec.garages,dxy),win:wins,parent:rec,unit:i,biz:undefined,_bw:undefined,bowlPlan:undefined})); }
      if(list.length<2) list=null;
      /* the alley has to end up with a unit of its own, with a way in; if not, it is walled off inside the whole building */
      if(list&&alley&&!list.some(q=>q.doors.length&&BOWLING.isAlley(q))) list=null; } }
  UNITS.set(rec.key,{sig,list}); if(UNITS.size>300) UNITS.delete(UNITS.keys().next().value);
  return list; }
// is this map point a business we furnish? (js/enh/buildings.js puts an entrance in front of each one in a strip)
const known=b=>!!typeOf(b);

/* ===================================================================================================================
   315 Prairieview Dr, Oswego (owner's photos, 2026-12-12): a house with its own floor plan. Every room is built from boxes
   in the frame of the front door (u to your right, v in), painted per room. Rooms (the owner's word: "get rid of the furniture"):
   sitting room left of the door (olive walls), foyer with runners and a console, dining room right (olive, white wainscot,
   oak chair rail), a two-storey great room behind (white carpet, oak-mantel fireplace, tall blinds, loft with oak balusters),
   the kitchen (oak cabinets, dark counters, white appliances, the island, the hutch by the pantry door), a laundry and a
   half bath at the back left, and the door to the garage. The plan is a best guess from photos: the real walls are unknown. */
function home315(K,P,R,L,HC){
  const q=P.q; if(P.u1-P.u0<9.5||P.v1<8.2) return 0;
  const col=h=>new THREE.Color(h).getHex(), M=h=>K.mat(new THREE.Color(h).multiplyScalar(.7).getHex(),new THREE.Color(h).multiplyScalar(.22).getHex());
  const S={oak:M('#b9803f',0x2c1c0c),oakD:M('#8f5a2b',0x20140a),dark:M('#1f2a26',0x0a0e0c),white:M('#f3f2ee',0x383836),olive:M('#8c8d6c',0x262618),cream:M('#ddd2b5',0x38342a),
    taupe:M('#a39b82',0x2e2a20),wain:M('#e9e6da',0x34332e),rug:M('#7d8189',0x1c1d20),ceil:M('#f7f6f2',0x3a3a38),carpet:M('#e8e5dc',0x34332f),tan:M('#d3c8b0',0x302c24),
    tile:M('#cfc9bc',0x2e2c28),brown:M('#6d5f4f',0x1c1814),black:M('#16171a',0x08080a),steel:M('#a7acb2',0x2a2c2e),blind:M('#c98a4a',0x3a2410),glass:K.glowMat(col('#dfeaf3')),
    bulb:K.glowMat(col('#fff3d0')),shade:M('#2a2a2d',0x0c0c0e),fire:M('#0c0c0d',0x040404),mirror:K.glowMat(col('#b9b2a0')),rail:M('#c58a4c',0x2c1c0c)};
  finish(S,{wood:'oak oakD rail blind',stone:'dark',carpet:'tan rug carpet',tile:'tile',metal:'steel',plaster:'olive cream taupe wain ceil brown fire white',paint:'black',cloth:'shade'});
  const hyp=Math.hypot, EH=2.62, F0=.22;
  const u0=P.u0+F0, u1=P.u1-F0, vF=F0, v1=P.v1-F0;
  const ds=P.rec.garages||[]; let gu=null; for(const g of ds){ const m=P.uv((g.x0+g.x1)/2,(g.y0+g.y1)/2); gu=gu==null?m[0]:Math.min(gu,m[0]); }
  const uL=Math.max(u0,-5.6), uR=Math.min(u1,5.8), DF=Math.min(5.1,P.v1*.44);
  const FL=-1.6, FR=1.6, KU0=uL+2.5, KU1=0.2, BV=v1-2.6, LV=DF+2.6;
  const rect=(m,a0,b0,a1,b1,y,t)=>K.box(m,(a0+a1)/2,(b0+b1)/2,y,a1-a0,t,b1-b0);
  const blk=(a0,b0,a1,b1)=>P.block(a0,b0,a1,b1);
  /* a wall along u (at v=c, u from a to b) or along v (at u=c): colour A on the low side, B on the high side; gaps = doorways [s,e] */
  const wall=(ax,c,a,b,gaps,cA,cB,y1)=>{ gaps=(gaps||[]).slice().sort((x,y)=>x[0]-y[0]); const segs=[]; let s=a;
    for(const g of gaps){ if(g[0]>s) segs.push([s,g[0]]); s=g[1]; } if(b>s) segs.push([s,b]);
    const one=(s0,s1,yb,yt)=>{ const len=s1-s0, m=(s0+s1)/2, h=yt-yb; if(len<.02||h<.02) return;
      if(ax==='v'){ K.box(cA,m,c-.04,yb+h/2,len,h,.07); K.box(cB,m,c+.04,yb+h/2,len,h,.07); } else { K.box(cA,c-.04,m,yb+h/2,.07,h,len); K.box(cB,c+.04,m,yb+h/2,.07,h,len); } };
    for(const [s0,s1] of segs){ one(s0,s1,0,y1); if(ax==='v') blk(s0,c-.1,s1,c+.1); else blk(c-.1,s0,c+.1,s1); }
    for(const g of gaps){ one(g[0],g[1],2.1,y1);
      for(const e of [g[0],g[1]]){ const sg=e===g[0]?-1:1; if(ax==='v') K.box(S.oak,e+sg*.05,c,1.05,.07,2.1,.2); else K.box(S.oak,c,e+sg*.05,1.05,.2,2.1,.07); }
      if(ax==='v') K.box(S.oak,(g[0]+g[1])/2,c,2.13,g[1]-g[0]+.14,.07,.2); else K.box(S.oak,c,(g[0]+g[1])/2,2.13,.2,.07,g[1]-g[0]+.14); } };
  /* paint on the outer walls (they are drawn in the house's own wall material): a thin skin just inside, with the windows left open */
  const win=P.rec.win||[], pp=P.rec.p;
  const skin=(a,b,ax,c,mat,yt)=>{ const n=Math.max(1,Math.round((b-a)/.5)), st=(b-a)/n;
    for(let i=0;i<n;i++){ const s0=a+i*st, m=s0+st/2, uv=ax==='v'?[m,c]:[c,m], xy=P.xy(uv[0],uv[1]); let bi=-1, bd=1e9;
      for(let e=0;e<pp.length;e++){ const d=segD(xy[0],xy[1],pp[e],pp[(e+1)%pp.length]); if(d<bd){ bd=d; bi=e; } }
      const A=pp[bi], B=pp[(bi+1)%pp.length], eL=hyp(B[0]-A[0],B[1]-A[1])||1, sa=((xy[0]-A[0])*(B[0]-A[0])+(xy[1]-A[1])*(B[1]-A[1]))/eL;
      let w=null; for(const x of win) if(x.ei===bi&&sa>x.s0-.12&&sa<x.s1+.12){ w=x; break; }
      const box=(y0,y1)=>{ if(y1-y0<.03) return; if(ax==='v') K.box(mat,m,c,(y0+y1)/2,st+.01,y1-y0,.03); else K.box(mat,c,m,(y0+y1)/2,.03,y1-y0,st+.01); };
      if(w){ box(0,Math.max(0,w.b)); box(w.h,yt); } else box(0,yt); } };
  /* a window with blinds (a picture of one, in the wall): glow glass, wood blind slats */
  const winP=(ax,c,m,w,h,y0,sign,blind)=>{ const T=.04; const pos=(a,b)=>ax==='v'?[a,b]:[b,a];
    const bx=(mat,a,y,sa,sy,sb)=>{ const p=pos(a,c+sign*sb/2); if(ax==='v') K.box(mat,a,c+sign*.02,y,sa,sy,.03); else K.box(mat,c+sign*.02,a,y,.03,sy,sa); };
    bx(S.glass,m,y0+h/2,w,h,.03); for(let y=y0+h-.06;y>y0+h*(blind||.55);y-=.07) bx(S.blind,m,y,w-.02,.05,.02);
    for(const e of [-1,1]) bx(S.oak,m+e*(w/2+.03),y0+h/2,.06,h+.1,.05); bx(S.oak,m,y0+h+.04,w+.16,.07,.05); bx(S.oak,m,y0-.02,w+.16,.05,.05); };
  const vAt=(u,v,sx,sz,y,m,t)=>K.box(m,u,v,y,sx,t,sz);
  /* ---- upstairs (owner 2026-12-12: "I can't go up the stairs"): a landing over the foyer's front, a rail round the great room's open
     side, three bedrooms. The stair top is here, the foot is downstairs (js/enh/walk.js stairTick swaps the two) ---- */
  if(P.rec.lvl===1){
    P.stair={u:FL+.5,v:DF-.5,ar:[FL+.5,DF+.9]};
    const LD=DF+1.9, bed=(u,v)=>{ K.box(S.oakD,u,v,.22,1.7,.44,2.15); K.box(S.white,u,v+.04,.5,1.6,.2,2.0); K.box(S.cream,u,v-.7,.62,1.5,.08,.5); K.box(S.oakD,u,v-1.08,.7,1.75,.8,.08); K.box(S.oak,u+1.25,v-.85,.27,.5,.54,.45); blk(u-.9,v-1.15,u+1.5,v+1.1); };
    rect(S.tan,uL,vF,uR,v1,.013,.012);
    rect(S.carpet,uL,DF,uR,LD,.016,.012);
    K.box(S.dark,0,(vF+DF)/2,.03,FR-FL-.12,.03,DF-vF-.12); blk(FL+.05,vF,FR-.05,DF-.05);                                                  /* the open stairwell and foyer */
    wall('u',FL,vF,DF,[],S.cream,S.olive,EH); wall('u',FR,vF,DF,[],S.olive,S.cream,EH);
    wall('v',DF,uL,FL,[[uL+.7,uL+1.6]],S.olive,S.cream,EH); wall('v',DF,FR,uR,[[FR+.7,FR+1.6]],S.cream,S.olive,EH);
    wall('v',LD,uL,KU1,[[uL+1.1,uL+2.0]],S.taupe,S.cream,EH); wall('u',KU1,LD,v1,[],S.cream,S.taupe,EH);
    skin(vF,DF,'u',uL,S.olive,EH); skin(uL,FL,'v',vF,S.olive,EH); skin(vF,DF,'u',uR,S.olive,EH); skin(FR,uR,'v',vF,S.olive,EH);
    skin(LD,v1,'u',uL,S.taupe,EH); skin(uL,KU1,'v',v1,S.taupe,EH); skin(DF,LD,'u',uL,S.cream,EH); skin(DF,LD,'u',uR,S.cream,EH);
    skin(KU1,uR,'v',v1,S.cream,EH); skin(LD,v1,'u',uR,S.cream,EH);
    K.box(S.dark,(KU1+uR)/2,(LD+v1)/2,.03,uR-KU1-.3,.03,v1-LD-.3); blk(KU1+.1,LD+.05,uR,v1);                                          /* open to the great room below */
    for(let u=KU1+.2;u<uR;u+=.14) K.box(S.oak,u,LD+.06,.55,.035,1.0,.035); K.box(S.rail,(KU1+uR)/2,LD+.06,1.06,uR-KU1,.06,.09); K.box(S.oak,uR-.05,LD+.06,.55,.09,1.1,.09);
    for(let u=FL+1.1;u<FR;u+=.14) K.box(S.oak,u,DF-.06,.55,.035,1.0,.035); K.box(S.rail,(FL+1.1+FR)/2,DF-.06,1.06,FR-FL-1.1,.06,.09);
    bed((uL+FL)/2+.3,vF+2.4); bed((FR+uR)/2-.2,vF+2.4); bed((uL+KU1)/2,v1-2.3);
    K.box(S.glass,0,vF+.03,1.5,1.5,1.2,.03); K.box(S.cream,0,vF+.035,2.14,1.62,.07,.05); K.box(S.cream,0,vF+.035,.88,1.62,.07,.05); for(const e of [-.78,.78]) K.box(S.cream,e,vF+.035,1.5,.06,1.3,.05);
    return 1; }
  P.stair={u:FL+.5,v:1.9};
  /* ---- floors: carpets and tile laid over the house's hardwood ---- */
  rect(S.tan,uL,vF,FL,DF,.013,.012);                                                     /* sitting room carpet */
  rect(S.carpet,KU1,DF,uR,v1,.013,.012);                                                  /* great room: white berber */
  rect(S.tile,uL,BV,KU0,v1,.013,.012);                                                    /* half bath tile */
  rect(S.brown,uL,DF,KU0,LV,.013,.012);
  rect(S.rug,-.15,1.9,.65,4.3,.016,.012);                                                /* foyer runners, doormat */
  rect(S.rug,-.8,.35,.2,1.0,.016,.012);
  /* ---- soffits (the ceiling over the small rooms; the foyer and great room go up two storeys) ---- */
  const soff=(a0,b0,a1,b1)=>rect(S.ceil,a0,b0,a1,b1,EH+.02,.04);
  soff(uL,vF,FL,DF); soff(FR,vF,uR,DF); soff(uL,DF,KU1,v1); soff(KU1,DF,uR,DF+1.9);
  /* ---- partitions ---- */
  wall('u',FL,vF,DF,[[.3,1.5]],S.olive,S.cream,HC);                                      /* sitting room | foyer */
  wall('u',FR,vF,DF,[[.3,1.5]],S.cream,S.olive,HC);                                      /* foyer | dining room */
  wall('v',DF,uL,FL,[],S.olive,S.taupe,EH);                                              /* sitting room | kitchen side */
  wall('v',DF,FR,uR,[[FR+.5,FR+1.7]],S.olive,S.cream,EH);                                /* dining | great room: a wide doorway */
  wall('u',KU0,LV-2.6,LV,[[LV-2.0,LV-.3]],S.brown,S.taupe,EH);                           /* laundry | kitchen */
  wall('u',KU0,BV,v1,[],S.white,S.taupe,EH);                                             /* bath | kitchen */
  wall('v',BV,uL,KU0,[[uL+.4,uL+1.3]],S.cream,S.white,EH);                               /* the hall to the bath, bath door */
  wall('v',LV,uL,KU0,[],S.brown,S.cream,EH);
  /* ---- paint on the outer walls ---- */
  skin(vF,DF,'u',uL,S.olive,EH); skin(uL,FL,'v',vF,S.olive,EH);                          /* sitting room: left and front */
  skin(vF,DF,'u',uR,S.olive,EH); skin(FR,uR,'v',vF,S.olive,EH);                          /* dining */
  skin(DF,v1,'u',uL,S.taupe,EH); skin(KU0,KU1,'v',v1,S.taupe,EH);                        /* kitchen */
  skin(KU1,uR,'v',v1,S.cream,HC); skin(DF,v1,'u',uR,S.cream,HC);
  /* ---- foyer: console with two lamps, a stair with oak rail up to the loft ---- */
  { const cu=FR-.3, cv=3.2; K.box(S.oakD,cu,cv,.46,.5,.92,1.5); K.box(S.black,cu,cv,.93,.52,.04,1.52); blk(cu-.3,cv-.78,cu+.3,cv+.78);
    for(const dv of [-.55,.55]){ K.cyl(S.black,cu,cv+dv,1.15,.03,.46); K.cyl(S.shade,cu,cv+dv,1.5,.17,.32); K.cyl(S.bulb,cu,cv+dv,1.5,.1,.2); }
    const steps=14, rise=2.7/steps, run=(DF-1.6)/steps;
    for(let i=0;i<steps;i++){ const h=(i+1)*rise, v=1.6+i*run+run/2; K.box(S.oak,FL+.5,v,h/2,.9,h,run); }
    blk(FL,1.55,FL+.95,DF); const lo=1.6, hi=DF;
    for(let i=0;i<steps;i+=1){ const v=1.6+i*run+run/2, h=(i+1)*rise; K.box(S.oak,FL+.97,v,h+.45,.035,.9,.035); }
    K.box(S.rail,FL+.97,(lo+hi)/2,1.95,.07,.07,hi-lo+.2,0,0); }
  /* ---- loft over the front of the great room: a floor strip, oak balusters and handrail ---- */
  { const lu0=KU1+.1, lu1=uR, lv0=DF, lv1=DF+1.9; rect(S.white,lu0,lv0,lu1,lv1,2.68,.06); rect(S.oak,lu0,lv1-.02,lu1,lv1+.03,2.64,.14);
    for(let u=lu0+.12;u<lu1;u+=.14) K.box(S.oak,u,lv1,3.17,.035,.95,.035);
    K.box(S.rail,(lu0+lu1)/2,lv1,3.67,lu1-lu0,.06,.09);
    for(const e of [lu0+.05,lu1-.05]) K.box(S.oak,e,lv1,3.2,.09,1.0,.09); }
  /* ---- great room: fireplace on the back wall, round mirror, two tall windows with wood blinds ---- */
  { const cu=(KU1+uR)/2+.4, bv=v1;
    K.box(S.white,cu,bv-.12,.55,1.9,1.1,.24); K.box(S.fire,cu,bv-.2,.5,1.35,.8,.08); K.box(S.black,cu,bv-.25,.5,1.3,.74,.03);                     /* surround, firebox, screen */
    K.box(S.oak,cu,bv-.16,1.18,2.2,.1,.32); for(const e of [-1.05,1.05]) K.box(S.oak,cu+e,bv-.14,.55,.12,1.1,.28);                                  /* mantel */
    K.disc(S.oakD,cu,bv-.05,2.1,.48,.05); K.disc(S.mirror,cu,bv-.075,2.1,.4,.02);
    winP('v',bv-.03,cu-2.1,.95,2.9,1.2,-1,.6); winP('v',bv-.03,cu+2.1,.95,2.9,1.2,-1,.6);
    for(const d of [-.8,.8]) K.cyl(S.black,cu+d*1.1,bv-.3,1.4,.02,.5); }
  /* ---- kitchen ---- */
  { const ku0=KU0+.05, ku1=KU1, bv=v1; const base=(a,b,v,dep,front)=>{ K.box(S.oak,(a+b)/2,v,.45,b-a,.9,dep); K.box(S.dark,(a+b)/2,v+(front||0),.92,b-a+.03,.04,dep+.04); };
    base(ku0+.05,ku0+.05+1.1,bv-.33,.62); K.box(S.oak,ku0+.6,bv-.33,.35,1.1,.2,.62);
    /* back run: sink + window, dishwasher, range with microwave, fridge */
    const x0=ku0+.05; base(x0,ku1-1.0,bv-.33,.62);
    K.box(S.white,ku0+1.7,bv-.33,.45,.6,.85,.6);                                                                                                  /* dishwasher */
    K.box(S.white,(ku0+ku1)/2+.5,bv-.38,.46,.78,.9,.65); K.box(S.steel,(ku0+ku1)/2+.5,bv-.38,.94,.74,.04,.5); K.box(S.white,(ku0+ku1)/2+.5,bv-.3,1.5,.76,.4,.42);
    K.box(S.white,ku1-.45,bv-.4,.95,.85,1.9,.75); K.box(S.oak,ku1-.45,bv-.4,2.1,.9,.45,.65);                                                       /* fridge, cabinet over it */
    winP('v',bv-.03,ku0+1.2,1.3,1.0,1.1,-1,.8); K.box(S.steel,ku0+1.2,bv-.35,.98,.45,.06,.4);                                                   /* window over the sink, valance, sink */
    K.box(finish({m:M('#7d7b80',0x1c1c1e)},{cloth:'m'}).m,ku0+1.2,bv-.06,2.22,1.5,.3,.05);
    for(const [a,b] of [[ku0+.1,ku0+1.15],[ku0+1.95,(ku0+ku1)/2+.1]]) if(b>a+.4){ K.box(S.oak,(a+b)/2,bv-.2,1.95,b-a,.7,.32); K.box(S.glass,(a+b)/2,bv-.04,1.95,b-a-.12,.55,.02); }
    K.box(S.oak,(ku0+ku1)/2+1.45,bv-.2,1.95,.9,.7,.32);
    blk(ku0,bv-.7,ku1,bv);
    /* island: oak base with drawers, dark top with an oak edge, a vase */
    const iu=(ku0+ku1)/2-.2, iv=bv-3.1; K.box(S.oak,iu,iv,.46,2.5,.92,1.15); K.box(S.dark,iu,iv,.94,2.62,.06,1.25); K.box(S.oakD,iu,iv,.89,2.66,.05,1.29);
    K.cyl(S.tan,iu,iv,1.18,.14,.42); K.cyl(S.brown,iu,iv,1.0,.15,.1); blk(iu-1.35,iv-.7,iu+1.35,iv+.7);
    /* the hutch with glass-door uppers and a dark counter, against the sitting-room wall beside the pantry door */
    const hu=ku0+1.6, hv=DF+.34; K.box(S.oak,hu,hv,.45,1.9,.9,.62); K.box(S.dark,hu,hv,.92,1.94,.04,.66); K.box(S.oak,hu,hv-.1,1.85,1.9,.9,.34);
    for(let i=0;i<4;i++){ K.box(S.glass,hu-.7+i*.47,hv+.07,1.85,.38,.72,.02); K.box(S.oak,hu-.7+i*.47+.235,hv+.08,1.85,.03,.76,.03); }
    K.cyl(S.white,hu,hv,1.08,.16,.14); blk(hu-1.0,hv-.34,hu+1.0,hv+.34);
    wall('v',DF,ku0+2.3,ku0+3.4,[],S.olive,S.taupe,EH); K.box(S.oak,ku0+2.85,DF+.07,1.05,.9,2.1,.06); K.box(S.black,ku0+3.15,DF+.12,1.0,.05,.05,.05);   /* pantry door */
    /* the door to the garage: oak, in the left wall of the alcove between the laundry and the bath */
    K.box(S.oak,uL+.05,(LV+BV)/2,1.05,.06,2.1,.95); K.box(S.black,uL+.1,(LV+BV)/2+.35,1.0,.05,.05,.05); K.box(S.oakD,uL+.06,(LV+BV)/2,2.13,.07,.07,1.1); }
  /* ---- laundry: washer, dryer, oak uppers, a tub ---- */
  { const lv=LV-1.3; K.box(S.white,uL+.4,LV-.6,.45,.7,.9,.7); K.box(S.white,uL+.4,LV-1.4,.45,.7,.9,.7); K.box(S.steel,uL+.07,LV-.6,.48,.04,.5,.5);
    K.box(S.oak,uL+.3,LV-1.0,1.8,.5,.75,1.5); K.box(S.white,uL+1.9,LV-.4,.4,.6,.8,.5); blk(uL,LV-1.8,uL+.8,LV); winP('u',uL+.03,LV-1.3,.8,.9,1.1,1,.9); }
  /* ---- half bath: pedestal sink, toilet, wood-framed mirror, towels, blinds ---- */
  { const bu=uL+1.1, bv2=v1-1.4; K.cyl(S.white,uL+.7,v1-.35,.45,.14,.9); K.cyl(S.white,uL+.7,v1-.35,.92,.3,.1); K.box(S.white,uL+1.45,v1-.45,.4,.4,.8,.7); blk(uL,v1-.8,uL+1.8,v1);
    K.box(S.oakD,uL+.7,v1-.06,1.5,.7,.9,.04); K.box(S.mirror,uL+.7,v1-.09,1.5,.55,.75,.02); K.box(S.steel,uL+1.35,BV+.1,1.2,.5,.05,.05); winP('u',uL+.03,v1-1.3,.7,1.2,1.0,1,.4); }
  /* ---- sitting room, dining: just the room (olive walls, chair rail), no furniture. wainscot in the dining room ---- */
  { for(const [ax,c,a,b,sg] of [['v',vF+.19,FR+.05,uR-.05,1],['u',uR-.19,vF+.05,DF-.05,-1],['v',DF-.19,FR+.05,FR+.5,-1],['v',DF-.19,FR+1.7,uR-.05,-1]]){
      if(ax==='v'){ K.box(S.wain,(a+b)/2,c,.55,b-a,1.1,.03); K.box(S.oak,(a+b)/2,c,1.12,b-a,.06,.06); } else { K.box(S.wain,c,(a+b)/2,.55,.03,1.1,b-a); K.box(S.oak,c,(a+b)/2,1.12,.06,.06,b-a); } } }
  /* ---- the front door seen from inside (owner's photo): a near-black door with a half-round fan window in its top, a tall sidelight each side in cream frames, a big window over it, the stair rising on its left ---- */
  { const dw=P.door?Math.min(1.3,Math.max(.8,hyp(P.door.x1-P.door.x0,P.door.y1-P.door.y0))):.95, hw=dw/2, z=vF+.02, cr=M('#e9e3d2');
    /* the door itself is the real leaf (walk.js door leaf, black for this house): it opens; only its frame, fan window and sidelights are painted */
    { const fr=.3, y0=2.14; K.box(S.black,0,z+.015,y0-.03,fr*2+.08,.05,.02);                                                      /* fan window: a half disc of glass in thin slices, dark spokes fanning out */
      for(let i=0;i<8;i++){ const t=(i+.5)/8, hw2=fr*Math.sqrt(1-t*t); K.box(S.glass,0,z+.02,y0+t*fr,hw2*2,fr/8+.004,.012); }
      for(const a of [-1.0,-.5,0,.5,1.0]){ const x=Math.sin(a)*fr*.78, h=Math.cos(a)*fr*.92; K.box(S.black,x,z+.03,y0+h/2,.012,h,.012); }
      K.box(S.black,0,z+.03,y0+fr*.55,fr*1.3,.014,.012); }
    for(const e of [-1,1]){ const x=e*(hw+.3); K.box(S.glass,x,z,1.25,.3,1.7,.03); K.box(cr,x-.17,z+.005,1.25,.05,1.85,.05); K.box(cr,x+.17,z+.005,1.25,.05,1.85,.05); K.box(cr,x,z+.005,2.15,.4,.06,.05); K.box(cr,x,z+.005,.35,.4,.06,.05); }
    K.box(S.glass,0,z+.02,3.3,1.7,1.0,.03); K.box(cr,0,z+.03,3.82,1.82,.08,.05); K.box(cr,0,z+.03,2.78,1.82,.08,.05); for(const e of [-.89,.89]) K.box(cr,e,z+.03,3.3,.06,1.08,.05); K.box(cr,0,z+.03,3.3,.04,1.0,.04); }
  return 1; }

/* ---- a counter in a corner of a bigger room (owner 2026-12-23: the snack and shoe counter of a bowling alley, a school's cafeteria) ----
   The corner is a room plan of its own, its back on one of the walls and its front open to the rest. o: {k: its name, F: one of the room's directions,
   ok(x,y): may it stand there, to: [x,y] near what, type: the shop profile, front: free floor kept before it (m), w, d: the sizes to try,
   noway: don't look for the way to the door} */
function nookSpot(rec,o){
  const p=rec.p, F=o.F, R=[F[1],-F[0]], c=.5, q=p.map(a=>[a[0]*R[0]+a[1]*R[1],a[0]*F[0]+a[1]*F[1]]), xy=(a,b)=>[R[0]*a+F[0]*b,R[1]*a+F[1]*b];
  let a0=1e9,a1=-1e9,b0=1e9,b1=-1e9; for(const v of q){ a0=Math.min(a0,v[0]); a1=Math.max(a1,v[0]); b0=Math.min(b0,v[1]); b1=Math.max(b1,v[1]); }
  a0-=1; b0-=1; const n=Math.ceil((a1-a0)/c)+2, m=Math.ceil((b1-b0)/c)+2, W=n+1, I=new Int32Array(W*(m+1)), T=new Int32Array(W*(m+1));
  const ds=(rec.doors||[]).concat(rec.garages||[]).map(d=>[(d.x0+d.x1)/2,(d.y0+d.y1)/2]), free=(x,y)=>o.ok(x,y)&&ds.every(d=>Math.hypot(x-d[0],y-d[1])>2.4);
  for(let j=0;j<m;j++) for(let i=0;i<n;i++){ const a=a0+(i+.5)*c, b=b0+(j+.5)*c, g=xy(a,b), t=inPoly(q,a,b)?1:0, k=(j+1)*W+i+1; T[k]=t+T[k-1]+T[k-W]-T[k-W-1]; I[k]=(t&&free(g[0],g[1])?1:0)+I[k-1]+I[k-W]-I[k-W-1]; }
  const sum=(S,i0,j0,i1,j1)=>{ i0=Math.max(0,i0); j0=Math.max(0,j0); i1=Math.min(n,i1); j1=Math.min(m,j1); return i1<=i0||j1<=j0?0:S[j1*W+i1]-S[j0*W+i1]-S[j1*W+i0]+S[j0*W+i0]; }, all=(i0,j0,i1,j1)=>i0>=0&&j0>=0&&i1<=n&&j1<=m&&sum(I,i0,j0,i1,j1)===(i1-i0)*(j1-j0);
  const L=[], to=[o.to[0]*R[0]+o.to[1]*R[1],o.to[0]*F[0]+o.to[1]*F[1]], fr=Math.round((o.front||1.5)/c);
  const Ws=o.w||[9.5,8,6.5,5], Ds=o.d||[9.5,8,7,6]; for(const w of Ws) for(const d of Ds) for(let s=0;s<4;s++){ const up=s<2, wi=Math.round((up?w:d)/c), hi=Math.round((up?d:w)/c); let best=null;   /* s: its back toward +b, -b, +a, -a */
    for(let j=0;j+hi<=m;j++) for(let i=0;i+wi<=n;i++){ if(!all(i,j,i+wi,j+hi)) continue;
      const e=s===0?[i,j+hi+1,i+wi,j+hi+2]:s===1?[i,j-2,i+wi,j-1]:s===2?[i+wi+1,j,i+wi+2,j+hi]:[i-2,j,i-1,j+hi]; if(sum(T,...e)) continue;                                  /* a wall right behind it, all along */
      const f=s===0?[i,j-fr,i+wi,j]:s===1?[i,j+hi,i+wi,j+hi+fr]:s===2?[i-fr,j,i,j+hi]:[i+wi,j,i+wi+fr,j+hi]; if(!all(...f)) continue;
      const u=a0+(i+wi/2)*c, v=b0+(j+hi/2)*c, z=Math.min(w,Ws[0]-1)*2.2+Math.min(d,Ds[0]-1.5)*1.8-Math.hypot(u-to[0],v-to[1])*.35; if(!best||z>best.z) best={z,i,j,s,w,d,wi,hi,u,v}; }
    if(best) L.push(best); }
  L.sort((x,y)=>y.z-x.z); const door=o.door||(rec.doors||[]).map(d=>[(d.x0+d.x1)/2-d.nx*.7,(d.y0+d.y1)/2-d.ny*.7]).sort((x,y)=>Math.hypot(x[0]-o.to[0],x[1]-o.to[1])-Math.hypot(y[0]-o.to[0],y[1]-o.to[1]))[0], C=window.SHOPCORE;
  for(const h of L.slice(0,8)){ const e=h.s===0?[0,1]:h.s===1?[0,-1]:h.s===2?[1,0]:[-1,0], f=[h.u-e[0]*h.d/2,h.v-e[1]*h.d/2], g=C.grid(a0,b0,a0+n*c,b0+m*c,c,(a,b)=>{ if(Math.abs(a-h.u)<h.wi*c/2+.1&&Math.abs(b-h.v)<h.hi*c/2+.1) return false; const z=xy(a,b); return inPoly(q,a,b)&&(o.walk||o.ok)(z[0],z[1]); });
    let way=[]; if(door&&!o.noway){ const t=[door[0]*R[0]+door[1]*R[1],door[0]*F[0]+door[1]*F[1]]; way=C.path(g,[f[0]-e[0]*.8,f[1]-e[1]*.8],t); if(!way) continue; }                    /* you can walk there from the way in */
    const N=xy(e[0],e[1]), X=[N[1],-N[0]], O=xy(f[0],f[1]), at=(u,v)=>[O[0]+X[0]*u+N[0]*v,O[1]+X[1]*u+N[1]*v]; return {O,N,X,w:h.w,d:h.d,ring:[at(-h.w/2,0),at(h.w/2,0),at(h.w/2,h.d),at(-h.w/2,h.d)],way:way.map(z=>xy(z[0],z[1]))}; }
  return null; }
function nook(g,rec,o){
  if(!furnishOn()||!window.SHOPFIT||!window.SHOPCORE) return null; const st=o.spot?{s:o.spot}:rec.nookAt=rec.nookAt&&rec.nookAt.k===o.k?rec.nookAt:{k:o.k,s:nookSpot(rec,o)}, s=st.s; if(!s) return null;
  const d={ei:0,s0:s.w/2-1,s1:s.w/2+1,x0:s.O[0]-s.X[0],y0:s.O[1]-s.X[1],x1:s.O[0]+s.X[0],y1:s.O[1]+s.X[1],nx:-s.N[0],ny:-s.N[1]}, sub=Object.assign({},rec,{p:s.ring,doors:[d],planDoors:null,garages:[],win:[],area:s.w*s.d});
  const P=Plan(sub,null), R=prng(seedOf(rec.key+'|'+o.k)), K=Kit(P,R), L={type:o.type,name:o.name||'',sub:'',brand:null}, S=diningSet(K,R,'fast_food',0xe8e4dc); P.nook=true; if(!SHOPFIT.plan(P,R,L,o.HC,{partition,kitchen,spread,K,S})) return null;
  /* the others come from the real door and go back to it */
  const G=P.shop; G.way=s.way.map(z=>P.uv(z[0],z[1])); const ng=new THREE.Group(), sg=new THREE.Group(); ng.userData.nook=true; g.add(ng); const draws=K.build(ng,o.wallM); sg.position.set(P.O[0],0,-P.O[1]); sg.rotation.y=Math.atan2(P.Rt[1],P.Rt[0]); ng.add(sg); G.root=sg; const shopM=G.F.build(sg);
  if(!CUR||CUR.key!==rec.key){ drop(); CUR={key:rec.key,P,draws,mats:[],cars:[],ims:[]}; } CUR.nook=P; CUR.mats=CUR.mats.concat(K.mats,K.glow,shopM); CUR.ims=CUR.ims.concat(K.ims);
  return {P,ring:s.ring,mats:K.mats.concat(shopM.filter(m=>m.emissive))}; }

/* the room being furnished: kept for the walking test (blocks) and dropped with the room */
let CUR=null;
function build(g,rec,o){
  drop(); if(rec){ rec.hallLites=null; rec.classRings=null; rec.stu=null; } if(!o||!o.look||!furnishOn()) return null;
  const L=Object.assign({},o.look), w=L.wall||[], R=prng(seedOf(rec.key+'|furn'));
  L.wallHex=new THREE.Color((w[0]==='wains'||w[0]==='block')?w[2]:w[1]||'#e8e4dc').getHex();
  if(!['dining','aisles','showroom','counter','rows','open','carwash','home315'].includes(L.fam)) return null;
  if(L.fam==='home315'){ const g0=(rec.garages||[])[0]; if(g0&&rec.doors&&rec.doors.length>1){ let b=null,bs=-9; for(const d of rec.doors){ const sc=d.nx*g0.nx+d.ny*g0.ny; if(sc>bs){ bs=sc; b=d; } } rec.planDoors=[b]; } }
  const P=Plan(rec,L.fam==='home315'?null:o.at), K=Kit(P,R); CUR_CARS=[];
  if(L.fam==='dining') dining(K,P,R,L,o.HC); else if(L.fam==='aisles') aisles(K,P,R,L,o.HC); else if(L.fam==='counter') services(K,P,R,L,o.HC); else if(L.fam==='carwash') carwashRoom(K,P,R,L,o.HC); else if(L.fam==='home315') home315(K,P,R,L,o.HC); else if(L.fam==='rows'||L.fam==='open') rowsAndOpen(K,P,R,L,o.HC,g); else showroom(K,P,R,L,o.HC,g);
  const draws=K.build(g,o.wallM);
  if(P.darts&&window.DARTS) safe0(()=>DARTS.build(g,rec,P,o.HC));   /* the dart board and its throwing line (js/enh/darts.js) */
  let shopM=[]; if(P.shop) safe0(()=>{ const sg=new THREE.Group(); sg.position.set(P.O[0],0,-P.O[1]); sg.rotation.y=Math.atan2(P.Rt[1],P.Rt[0]); g.add(sg); P.shop.root=sg; shopM=P.shop.F.build(sg); });   /* in there: x = u, y = up, z = -v */
  CUR={key:rec.key,P,draws,mats:K.mats.concat(K.glow,shopM),cars:CUR_CARS,ims:K.ims};
  let more=[]; if(P.cafe) safe0(()=>{ const r=nook(g,rec,{spot:P.cafe,k:'cafe',type:'cafeteria',HC:o.HC,wallM:o.wallM}); if(r) more=r.mats; });
  return {mats:K.mats.concat(K.shared||[],shopM.filter(m=>m.emissive),more),draws,obs:P.obs.length}; }
// would a step from a to b ([lat, lng]) walk into a counter, a table, a partition…? (walk.js asks, like the rink's boards)
function blocks(rec,a,b){ if(!CUR||!rec||CUR.key!==rec.key) return false; for(const P of CUR.nook&&CUR.nook!==CUR.P?[CUR.P,CUR.nook]:[CUR.P]) if(hits(P,rec,a,b)) return true; return false; }
function hits(P,rec,a,b){
  const qa=P.uv((a[1]-rec.cx)*rec.kx,(a[0]-rec.cy)*rec.ky), qb=P.uv((b[1]-rec.cx)*rec.kx,(b[0]-rec.cy)*rec.ky), m=.18;
  const inO=(o,q)=>{ const du=q[0]-o.c[0], dv=q[1]-o.c[1], ca=Math.cos(o.a), sa=Math.sin(o.a); return Math.abs(du*ca+dv*sa)<o.h[0]+m&&Math.abs(-du*sa+dv*ca)<o.h[1]+m; };
  for(const o of P.obs){ if(inO(o,qb)&&!inO(o,qa)) return true; }
  return false; }
/* the dealer's cars share the traffic's geometry and materials: taken out before the room's own geometry is thrown away */
function drop(){ if(CUR){ for(const c of CUR.cars||[]) if(c.parent) c.parent.remove(c); for(const m of CUR.mats) m.dispose(); for(const m of CUR.ims||[]) m.dispose(); if(window.GOODS) GOODS.drop(); } CUR=null; }
/* the shelves near you are real shapes, the rest pictures of them (js/enh/goods.js): sorted again as you walk */
if(typeof FRAME_HOOKS!=='undefined') FRAME_HOOKS.push(function shelves(){ if(!CUR||!window.GOODS||!GOODS.cur()) return false; const r=CUR.P.rec; return GOODS.tick((S.lng-r.cx)*r.kx,-(S.lat-r.cy)*r.ky); });

/* how far (m) you are from the foot of this floor's stairs (null if there are none): walk.js changes floors when you step on them */
function stairDist(lat,lng){ if(!CUR||!CUR.P.stair) return null; const P=CUR.P, r=P.rec, q=P.uv((lng-r.cx)*r.kx,(lat-r.cy)*r.ky); return Math.hypot(q[0]-P.stair.u,q[1]-P.stair.v); }
window.INTERIOR={nookSpot,storeLook:n=>({type:'grocery',fam:'aisles',label:'Grocery',name:n||'',brand:n&&window.BIZCOLORS?BIZCOLORS.of(n,'grocery'):null,floor:T.grocery.floors[0],wall:['drywall','#ddd5c0'],ceil:T.grocery.ceils[0]}),homeLook:lvl=>({type:'home315',fam:'home315',label:'House',name:'',floor:['planks','#b98a52'],wall:['drywall','#e6dcc0'],ceil:['stipple','#f7f6f2'],HC:lvl?2.75:4.6}),type,stairDist,look,pick,build,nook,blocks,drop,furnishOn,units,unitCuts,known,typeOf,TYPES:T,SUB,CLS,cur:()=>CUR};
})();
