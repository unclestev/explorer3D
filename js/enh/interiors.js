/* Business interiors (owner 2026-12-03: "make building interiors have color and features appropriate for the business type
   when you enter"; plan: docs/interiors-plan.md). Which business a building is comes from the map's own business points
   (OpenMapTiles `poi` class / subclass / name), so it works anywhere the map covers; js/enh/buildings.js puts the points that
   stand in a footprint on its walk-in record as `rec.biz` (ROOFS.bizOf, filled by walk.js when the room is built). No real brand colours, logos or lettering (brand colours deferred).
   Phase 1 (this file now): the business type and its look — floor, walls, ceiling and ceiling height — which js/enh/walk.js
   roomLook paints with its own canvas textures. Furniture (counters, tables, aisles…) comes in later phases.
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
  bar:{fam:'dining',label:'Bar',HC:[2.8,3.6,.4],
    floors:[['planks','#5a3a24'],['planks','#3f2a1c'],['concrete','#8c8680']],
    walls:[WAIN('#8a3a2c','#3a2417'),WAIN('#2f4a3a','#3a2417'),DRY('#6b4a35'),DRY('#4a4f57')],
    ceils:[['deck','#2a2826'],DRY('#3a3632')]},
  /* Aisles */
  grocery:{fam:'aisles',label:'Grocery',HC:[3.4,5,1],
    floors:[['vct','#ffffff','spk'],['vct','#efe4cc','spk'],['concrete','#d0d0cc']],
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
  laundry:{fam:'counter',label:'Laundromat',HC:[2.7,3.4,.5],
    floors:[['vct','#ffffff','spk'],['ctile','#c9c6bf']],walls:[DRY('#eaf1f6'),DRY('#f3efe2')],ceils:[DROP]},
  /* Rows */
  worship:{fam:'rows',label:'Place of worship',HC:[4,8,.8],
    floors:[['carpet','#7a2f33'],['carpet','#3e4f73'],['planks','#9a6a42']],walls:[DRY('#f2ece0'),DRY('#ece6da'),WAIN('#f2ece0','#7a5a3c')],ceils:[DRY('#f7f4ee'),['deck','#c9b89c']]},
  cinema:{fam:'rows',label:'Cinema',HC:[3.4,5,.8],
    floors:[['carpet','#3a2a4a'],['carpet','#5a2228']],walls:[DRY('#3a3240'),DRY('#4a2a2e')],ceils:[['deck','#1e1c22']]},
  library:{fam:'rows',label:'Library',HC:[3,4.2,.6],
    floors:[['carpet','#5f6b77'],['carpet','#6b5f52']],walls:[DRY('#efe9de'),DRY('#e2e6e8')],ceils:[DROP]},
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
  office:{fam:'open',label:'Office',HC:[2.8,3.2,.5],
    floors:[['ctile','#9aa0a6'],['ctile','#7b8794'],['ctile','#a39d92'],['ctile','#6a6e73']],walls:[DRY('#f4f3f0'),DRY('#e6e8ea'),DRY('#eee9df')],ceils:[DROP]}
};

/* OpenMapTiles poi class and subclass -> type. Subclass is checked first (it's the more exact one), then class. */
const SUB={
  restaurant:'restaurant',food_court:'restaurant',fast_food:'fast_food',cafe:'cafe',coffee:'cafe',ice_cream:'cafe',bakery:'cafe',confectionery:'cafe',pastry:'cafe',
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
  community_centre:'civic',townhall:'civic',courthouse:'civic',fire_station:'civic',police:'civic',social_facility:'civic',public_building:'civic',museum:'civic',
  hotel:'hotel',motel:'hotel',hostel:'hotel',guest_house:'hotel',
  car_repair:'auto',car_wash:'auto',tyres:'auto',
  office:'office',company:'office',government:'office'
};
const CLS={restaurant:'restaurant',fast_food:'fast_food',cafe:'cafe',ice_cream:'cafe',bakery:'cafe',bar:'bar',beer:'bar',
  grocery:'grocery',alcohol_shop:'grocery',pharmacy:'pharmacy',hardware:'hardware',books:'books',music:'books',electronics:'books',mobile_phone:'books',
  clothing_store:'clothing',department_store:'clothing',shoe_shop:'clothing',jewelry:'jewelry',optician:'jewelry',furniture:'furniture',florist:'florist',
  bicycle:'bicycle',car:'car',bank:'bank',insurance:'bank',real_estate:'bank',travel_agent:'bank',post:'post',
  doctors:'medical',dentist:'medical',clinic:'medical',hospital:'medical',veterinary:'medical',hairdresser:'salon',beauty:'salon',laundry:'laundry',
  place_of_worship:'worship',cinema:'cinema',theatre:'cinema',library:'library',fitness_centre:'gym',gym:'gym',
  childcare:'childcare',kindergarten:'childcare',community_centre:'civic',town_hall:'civic',courthouse:'civic',fire_station:'civic',police:'civic',social_facility:'civic',
  lodging:'hotel',hotel:'hotel',motel:'hotel',fuel:'grocery',yoga:'gym',museum:'civic',car_repair:'auto',car_wash:'auto',office:'office',shop:'shop'};
/* points that stand in or by a building but aren't what it is */
const NOT=new Set(['charging_station','atm','vending_machine','parking','bicycle_parking','post_box','telephone','artwork','board','information','bench','shelter','toilets','fountain']);
const typeOf=b=>!b||NOT.has(b.sub)?null:(SUB[b.sub]||CLS[b.cls]||null);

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
  return {type:ty.type,fam:ty.fam,label:ty.label,name:ty.name,floor:pk(D.floors),wall:pk(D.walls),ceil:pk(D.ceils),HC:Math.max(D.HC[0],Math.min(D.HC[1],H-D.HC[2]))}; }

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
  const p=rec.p, ds=rec.doors||[];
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
  const c=((u1-u0)*(v1-v0)>9000)?.5:.25, nu=Math.ceil((u1-u0)/c), nv=Math.ceil((v1-v0)/c);
  Object.assign(P,{u0,u1,v0,v1,c,nu,nv,D:v1});
  P.st=new Uint8Array(nu*nv); P.dw=new Float32Array(nu*nv);   /* st: 0 outside, 1 free, 2 taken, 3 kept clear, 4 back of house */
  for(let j=0;j<nv;j++) for(let i=0;i<nu;i++){ const u=u0+(i+.5)*c, v=v0+(j+.5)*c, k=j*nu+i;
    if(!inPoly(q,u,v)) continue; let m=1e9; for(let e=0;e<q.length;e++){ const dd=segD(u,v,q[e],q[(e+1)%q.length]); if(dd<m) m=dd; } P.st[k]=1; P.dw[k]=m; }
  P.cell=(u,v)=>{ const i=Math.floor((u-u0)/c), j=Math.floor((v-v0)/c); return (i<0||j<0||i>=nu||j>=nv)?-1:j*nu+i; };
  // every cell of a rectangle: f(k) for each; false stops
  P.each=(a0,b0,a1,b1,f)=>{ const i0=Math.max(0,Math.floor((a0-u0)/c)), i1=Math.min(nu-1,Math.floor((a1-u0-1e-6)/c)), j0=Math.max(0,Math.floor((b0-v0)/c)), j1=Math.min(nv-1,Math.floor((b1-v0-1e-6)/c));
    if(a0<u0-1e-6||b0<v0-1e-6||a1>u1+1e-6||b1>v1+1e-6) return false;
    for(let j=j0;j<=j1;j++) for(let i=i0;i<=i1;i++) if(f(j*nu+i)===false) return false; return true; };
  // is the rectangle free (state `want`, default 1) and at least `wd` m from every wall?
  P.free=(a0,b0,a1,b1,wd,want)=>P.each(a0,b0,a1,b1,k=>P.st[k]===(want||1)&&P.dw[k]>=(wd||0));
  P.mark=(a0,b0,a1,b1,s)=>{ P.each(a0,b0,a1,b1,k=>{ if(P.st[k]) P.st[k]=s||2; }); };
  P.block=(a0,b0,a1,b1)=>P.obs.push([Math.min(a0,a1),Math.min(b0,b1),Math.max(a0,a1),Math.max(b0,b1)]);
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
  return P;
}

/* the kit: boxes and cylinders, gathered per material, drawn as one InstancedMesh each */
function Kit(P,R){
  const lists=new Map(), K={mats:[],glow:[]};
  const yaw=Math.atan2(P.Rt[1],P.Rt[0]), q0=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),yaw);
  K.mat=(hex,emi)=>{ const m=new THREE.MeshLambertMaterial({color:hex,emissive:emi==null?0x1a1a1a:emi}); K.mats.push(m); return m; };
  K.glowMat=hex=>{ const m=new THREE.MeshBasicMaterial({color:hex}); K.glow.push(m); return m; };
  const add=(geo,m,u,v,y,su,sy,sv,turn)=>{ const k=geo+'|'+m.uuid; if(!lists.has(k)) lists.set(k,{geo,m,a:[]}); lists.get(k).a.push([u,v,y,su,sy,sv,turn||0]); };
  K.box=(m,u,v,y,su,sy,sv,turn)=>add('box',m,u,v,y,su,sy,sv,turn);              // centre (u, v, y), size across / up / in
  K.cyl=(m,u,v,y,r,h)=>add('cyl',m,u,v,y,r*2,h,r*2);
  /* a piece of wall in the room's own wall material (its texture runs in metres, like the outer walls, so a wainscot lines up):
     both faces of a wall t thick along v = const from u0 to u1, y0 to y1, and the end caps */
  const WP=[], WU=[];
  const face=(a,b,y0,y1,s0,s1)=>{ const A=P.xy(a[0],a[1]), B=P.xy(b[0],b[1]); WP.push(A[0],y0,-A[1], B[0],y0,-B[1], B[0],y1,-B[1], A[0],y0,-A[1], B[0],y1,-B[1], A[0],y1,-A[1]); WU.push(s0,y0,s1,y0,s1,y1,s0,y0,s1,y1,s0,y1); };
  K.wall=(u0,u1,v,y0,y1,t)=>{ const h=(t||.12)/2; face([u0,v-h],[u1,v-h],y0,y1,u0,u1); face([u1,v+h],[u0,v+h],y0,y1,u1,u0);
    face([u0,v+h],[u0,v-h],y0,y1,0,t||.12); face([u1,v-h],[u1,v+h],y0,y1,0,t||.12); };
  K.build=(g,wallM)=>{ if(WP.length&&wallM){ const wg=new THREE.BufferGeometry(); wg.setAttribute('position',new THREE.Float32BufferAttribute(WP,3)); wg.setAttribute('uv',new THREE.Float32BufferAttribute(WU,2)); wg.computeVertexNormals();
      const wm=new THREE.Mesh(wg,wallM); wm.frustumCulled=false; wm.renderOrder=1; g.add(wm); }
    const G={box:new THREE.BoxGeometry(1,1,1),cyl:new THREE.CylinderGeometry(.5,.5,1,14)}, M=new THREE.Matrix4(), S=new THREE.Vector3(), Pv=new THREE.Vector3(), Q=new THREE.Quaternion(), Y=new THREE.Vector3(0,1,0);
    let n=0;
    for(const L of lists.values()){ const im=new THREE.InstancedMesh(G[L.geo],L.m,L.a.length);
      L.a.forEach((e,i)=>{ const xy=P.xy(e[0],e[1]); Pv.set(xy[0],e[2],-xy[1]); S.set(e[3],e[4],e[5]); Q.copy(q0); if(e[6]) Q.multiply(new THREE.Quaternion().setFromAxisAngle(Y,e[6])); M.compose(Pv,Q,S); im.setMatrixAt(i,M); });
      im.instanceMatrix.needsUpdate=true; im.frustumCulled=false; im.renderOrder=1; g.add(im); n++; }
    return n; };
  return K;
}

/* ---- pieces (sizes in metres; u across, v in, y up) ---- */
// a chair at (u, v) facing direction f: 0 = +v (away from the door), 1 = -v, 2 = +u, 3 = -u
function chair(K,S,u,v,f){ const fu=[0,0,1,-1][f], fv=[1,-1,0,0][f], side=f>1;
  K.box(S.seat,u,v,.45,.44,.05,.44); K.box(S.seat,u-fu*.2,v-fv*.2,.7,side?.05:.44,.46,side?.44:.05);
  for(const a of [-.18,.18]) for(const b of [-.18,.18]) K.box(S.leg,u+a,v+b,.215,.035,.43,.035); }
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
function tables1(K,S,P,vA,vB,opt){ let n=0; const big=opt.four!==false, sz=big?2.1:1.9, su=big?2.1:1.1;
  for(let v=vA;v+sz<=vB;v+=.25){ let rowHit=false;
    for(let u=P.u0+.3;u+su<=P.u1-.3;u+=.25){
      if(!P.free(u-.25,v-.25,u+su+.25,v+sz+.25,.3)) continue;
      const cu=u+su/2, cv=v+sz/2;
      if(big){ table(K,S,cu,cv,.9,.9,opt.h,opt.round); chair(K,S,cu,cv-.72,0); chair(K,S,cu,cv+.72,1); chair(K,S,cu-.72,cv,2); chair(K,S,cu+.72,cv,3); }
      else { table(K,S,cu,cv,.7,.7,opt.h,opt.round); chair(K,S,cu,cv-.6,0); chair(K,S,cu,cv+.6,1); }
      if(opt.pend) pendant(K,S,cu,cv,opt.HC);
      P.mark(u-.2,v-.2,u+su+.2,v+sz+.2,2); P.block(cu-.45,cv-.45,cu+.45,cv+.45); n++; rowHit=true; u+=su+.4; }
    if(rowHit) v+=sz+.5; }
  return n; }

/* high-tops with stools (bars, cafés): a tall round table and two or three stools */
function highTops(K,S,P,vA,vB,max){ let n=0;
  for(let v=vA;v+1.5<=vB&&n<max;v+=.25) for(let u=P.u0+.3;u+1.5<=P.u1-.3&&n<max;u+=.25){
    if(!P.free(u-.3,v-.3,u+1.8,v+1.8,.35)) continue; const cu=u+.75, cv=v+.75;
    table(K,S,cu,cv,.7,.7,1.05,true); stool(K,S,cu-.55,cv,.76); stool(K,S,cu+.55,cv,.76);
    P.mark(u-.15,v-.15,u+1.65,v+1.65,2); P.block(cu-.35,cv-.35,cu+.35,cv+.35); n++; u+=1.9; }
  return n; }

/* a long counter across the room at v (front face toward the door) from a to b: registers, a pastry case, menu panels over it */
function serviceCounter(K,S,P,a,b,v,HC,opt){
  K.box(S.front,(a+b)/2,v+.35,.5,b-a,1,.7); K.box(S.top,(a+b)/2,v+.35,1.03,b-a+.04,.05,.74); P.block(a,v,b,v+.7); P.mark(a,v,b,v+.7,2);
  for(let u=a+.8,i=0;u<b-.5&&i<(opt.reg||3);u+=1.6,i++){ K.box(S.dark,u,v+.3,1.18,.32,.24,.28); K.box(S.screen,u,v+.22,1.42,.3,.2,.03); }
  if(opt.cas){ const cu=b-1.1; K.box(S.glass,cu,v+.35,1.25,1.4,.42,.66); K.box(S.case,cu,v+.35,1.06,1.36,.04,.6); }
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
  return {top:K.mat(ty==='fast_food'?pk([0xe8e2d6,0xd8c8a8,0x9a9a9a],R):wood,0x141210), seat:K.mat(seat,0x151515), leg:K.mat(0x2a2a2a,0x0c0c0c), uph:K.mat(uph,0x140c0c),
    front:K.mat(front,0x140f0c), dark:K.mat(0x2a2a2c,0x0a0a0a), steel:K.mat(0x8e959c,0x101214), steelD:K.mat(0x60666c,0x0a0b0c), trim:K.mat(0xf2f0ea,0x303030),
    glass:K.mat(0xbfd8e0,0x40505a), case:K.glowMat(0xf4e2c0), screen:K.glowMat(0x2a3a4a),
    shade:K.mat(pk([0x1e1e1e,0x8a5a2a,0x2f4a3a,0xd8d0c0],R),0x0a0a0a), bulb:K.glowMat(0xfff1cc),
    menu:[K.glowMat(pk([0xfff3e0,0x1e1e1e,0x2a3a4a],R)),K.glowMat(pk([0xf4d9a0,0xe6efe8,0xf0e0e0],R))],
    b1:K.glowMat(0x6a8a3a), b2:K.glowMat(0x8a5a2a), b3:K.glowMat(0xc8c0a8)}; }

/* the dining layouts: restaurant, fast food, café, bar */
function dining(K,P,R,L,HC){
  const ty=L.type, S=diningSet(K,R,ty,L.wallHex), A=P.rec.area||((P.u1-P.u0)*P.D), D=P.D;
  const wantKitchen=(ty==='restaurant'&&D>=11&&A>=110)||(ty==='fast_food'&&D>=9&&A>=80)||(ty==='cafe'&&D>=14&&A>=180)||(ty==='bar'&&D>=16&&A>=220);
  const k=Math.max(3.5,Math.min(7,D*(ty==='fast_food'?.38:.3))); let vp=null, gap=null;
  if(wantKitchen&&D-k>=6){ vp=D-k; P.vp=vp; gap=partition(K,S,P,vp,HC,R()<.5?1:-1); kitchen(K,S,P,vp,R); }
  const front=vp==null?D:vp;
  if(ty==='fast_food'||ty==='cafe'){
    // the order counter in front of the kitchen (or along the back wall), a queue space in front of it
    const cv=front-1.65; let a=P.u0+.6, b=P.u1-.6; if(gap){ if(gap[0]-P.u0>P.u1-gap[1]) b=Math.min(b,gap[0]-.4); else a=Math.max(a,gap[1]+.4); }
    const mid=(a+b)/2, w=Math.min(b-a,ty==='cafe'?5:7); a=mid-w/2; b=mid+w/2;
    if(w>2.4&&cv>3){ if(vp==null) P.vp=front; serviceCounter(K,S,P,a,b,cv,HC,{reg:ty==='cafe'?1:3,cas:ty==='cafe'||R()<.3,menu:true}); P.mark(a,cv+.7,b,front-.05,4); P.mark(a-.3,cv-1.2,b+.3,cv,3); }
    const nb=ty==='fast_food'?booths(K,S,P,.05,front-1,8):0;
    const n=tables(K,S,P,1.2,front-1,{four:ty==='fast_food'?R()<.6:false,round:ty==='cafe',h:.75,pend:ty==='cafe',HC});
    if(ty==='cafe') highTops(K,S,P,1.2,front-1,2);
    return n+nb; }
  if(ty==='bar'){ barCounter(K,S,P,1.4,front-.3); booths(K,S,P,1.2,front-.3,4); return highTops(K,S,P,1.6,front-.6,8)+tables(K,S,P,1.6,front-.6,{four:true,h:.75,pend:true,HC}); }
  // restaurant: a host stand by the door, booths along the walls, tables with pendants
  { const hu=(P.u0+P.u1)/2>0?2.1:-2.1; if(P.free(hu-.35,1.2,hu+.35,1.7)){ K.box(S.front,hu,1.45,.6,.6,1.2,.45); K.box(S.top,hu,1.45,1.22,.66,.04,.5); P.mark(hu-.4,1.1,hu+.4,1.8,2); P.block(hu-.3,1.22,hu+.3,1.68); } }
  booths(K,S,P,2,front-.4,12);
  return tables(K,S,P,2,front-.4,{four:R()<.7,round:false,h:.75,pend:true,HC}); }

/* the room being furnished: kept for the walking test (blocks) and dropped with the room */
let CUR=null;
function build(g,rec,o){
  drop(); if(!o||!o.look||!furnishOn()) return null;
  const L=Object.assign({},o.look), w=L.wall||[], R=prng(seedOf(rec.key+'|furn'));
  L.wallHex=new THREE.Color((w[0]==='wains'||w[0]==='block')?w[2]:w[1]||'#e8e4dc').getHex();
  if(L.fam!=='dining') return null;
  const P=Plan(rec,o.at), K=Kit(P,R);
  dining(K,P,R,L,o.HC);
  const draws=K.build(g,o.wallM);
  CUR={key:rec.key,P,draws,mats:K.mats.concat(K.glow)};
  return {mats:K.mats,draws,obs:P.obs.length}; }
// would a step from a to b ([lat, lng]) walk into a counter, a table, a partition…? (walk.js asks, like the rink's boards)
function blocks(rec,a,b){ if(!CUR||!rec||CUR.key!==rec.key) return false; const P=CUR.P;
  const qa=P.uv((a[1]-rec.cx)*rec.kx,(a[0]-rec.cy)*rec.ky), qb=P.uv((b[1]-rec.cx)*rec.kx,(b[0]-rec.cy)*rec.ky), m=.18;
  for(const o of P.obs){ const ib=qb[0]>o[0]-m&&qb[0]<o[2]+m&&qb[1]>o[1]-m&&qb[1]<o[3]+m; if(!ib) continue;
    const ia=qa[0]>o[0]-m&&qa[0]<o[2]+m&&qa[1]>o[1]-m&&qa[1]<o[3]+m; if(!ia) return true; }
  return false; }
function drop(){ if(CUR) for(const m of CUR.mats) m.dispose(); CUR=null; }

window.INTERIOR={type,look,pick,build,blocks,drop,furnishOn,TYPES:T,SUB,CLS,cur:()=>CUR};
})();
