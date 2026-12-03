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

window.INTERIOR={type,look,pick,TYPES:T,SUB,CLS};
})();
