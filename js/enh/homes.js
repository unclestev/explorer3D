/* Photo-matched houses (owner 2026-12-12: "make 315 Prairieview Dr. Oswego look like the first photo, and 317 the same as the
   second picture"). A few real houses get their own look instead of the seeded one: wall colour and texture, roof colour, garage
   doors, trim, the entry, shrubs and driveway colour, all taken from the owner's photos.
   Which building is which: (1) the map's own address tags (addr:housenumber 315 / 317 on Prairieview Dr, via Overpass) when they
   exist; (2) otherwise the Census geocoder's point for the address (on the street's centreline, so a house on the WEST side
   (owner) within +-13 m along the street and 5-45 m back from it). Not checked against the real map yet.
   window.HOMES.spec(cx,cy,areaM2,kx,ky) -> the spec or null; buildings.js asks for it in buildWalls / roofFor / facades. */
(function(){ 'use strict';
const YDS=window.YD||{};
const AX=(()=>{ const kx=111320*Math.cos(41.6635*Math.PI/180), dx=(-88.356014603-(-88.356079439))*kx, dy=(41.663613482-41.663383725)*111320, L=Math.hypot(dx,dy); return {kx,ux:dx/L,uy:dy/L}; })();
/* each house: where the Census put it, and its look. ws: garage door widths left to right as you face the house from the street. */
const LIST=[
 { n:'315', lng:-88.356079439, lat:41.663383725, side:'west',
   wall:'#cdc6ba', brick:true, roof:'#85796a', trim:'#9d968a', frame:'#5c5a57', door:'#26272b', pad:'#bcb9b1',
   gar:{ws:[2.7,4.9],col:'#a39c8e',side:'left'}, entry:'arch', shrubs:[['#4a2a33',-3.4,-1.5,1.7],['#3f2a31',1.7,4.0,2.0],['#3d4a35',-5.3,-3.6,.9]] },
 { n:'317', lng:-88.356014603, lat:41.663613482, side:'west',
   wall:'#d3b88e', upper:'#e0d9c0', brick:true, roof:'#7e786f', trim:'#f3f1ec', frame:'#f3f1ec', door:'#7a3b2e', pad:'#3b3e43',
   gar:{ws:[4.9,2.7],col:'#f1efe9',side:'right'}, entry:'arch2', shrubs:[['#34553a',-3.2,-1.6,1.2],['#3b5d3e',1.7,3.2,1.2],['#b9b4a6',-4.8,-1.7,.55]] }
];
const H={list:LIST,found:{},at:null,busy:false,retry:0};
const memo=new Map();                                                 /* building middle -> spec or null */
function target(t){ const f=H.found[t.n]; return f?{lng:f[0],lat:f[1],osm:true}:{lng:t.lng,lat:t.lat,osm:false}; }
function spec(cx,cy,A,kx,ky){
  if(A<90) return null;                                               /* sheds and garages in the yard are not the house */
  const key=cx.toFixed(6)+','+cy.toFixed(6), m=memo.get(key); if(m!==undefined) return m;
  let hit=null;
  for(const t of LIST){ const T=target(t), dx=(cx-T.lng)*kx, dy=(cy-T.lat)*ky;
    if(T.osm){ if(Math.hypot(dx,dy)<9){ hit=t; break; } continue; }
    const a=dx*AX.ux+dy*AX.uy, p=dx*(-AX.uy)+dy*AX.ux;              /* a: along the street (north +), p: metres west of the street's centreline */
    if(Math.abs(a)<13&&p>5&&p<45){ hit=t; break; } }
  memo.set(key,hit); return hit; }
function take(j){ const f={}; for(const e of (j&&j.elements)||[]){ const t=e.tags||{}, n=t['addr:housenumber'], c=e.center||(isFinite(e.lat)?{lat:e.lat,lon:e.lon}:null);
    if(c&&(n==='315'||n==='317')&&/prairie\s?view/i.test(t['addr:street']||'')) f[n]=[c.lon,c.lat]; }
  H.found=f; memo.clear(); try{ if(window.ROOFS&&ROOFS.redo) ROOFS.redo(); }catch(e){} }
async function load(){ if(H.busy||typeof ovFetch!=='function'||Date.now()<H.retry||H.at) return;
  if(typeof S==='undefined'||Math.hypot((S.lng+88.356)*AX.kx,(S.lat-41.6635)*111320)>900) return;   /* only when the car is near them */
  H.busy=true;
  try{ const c=JSON.parse(localStorage.getItem('ydHm1')||'null'); if(c&&c.f){ H.found=c.f; memo.clear(); } }catch(e){}
  try{ const j=await ovFetch('[out:json][timeout:25];nwr["addr:housenumber"~"^(315|317)$"](41.660,-88.360,41.667,-88.352);out center tags;');
    take(j); H.at=1; try{ localStorage.setItem('ydHm1',JSON.stringify({f:H.found})); }catch(e){} }
  catch(e){ console.warn('homes',e); H.retry=Date.now()+180000; }
  finally{ H.busy=false; } }
H.spec=spec; H.load=load; window.HOMES=H;
try{ (YDS.onTick||function(){})(3000,function homesTick(){ load(); }); }catch(e){}
})();
