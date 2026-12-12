/* Photo-matched houses (owner 2026-12-12: "make 315 Prairieview Dr. Oswego look like the first photo, and 317 the same as the
   second picture"). A few real houses get their own look instead of the seeded one: wall colour and texture, roof colour, garage
   doors, trim, the entry, shrubs and driveway colour, all taken from the owner's photos.
   Which building is which: (1) the map's own address tags (addr:housenumber 315 / 317 on Prairieview Dr, via Overpass) when they
   exist; (2) otherwise the Census geocoder's point for the address (on the street's centreline, so a house on the WEST side
   (owner) within +-13 m along the street and 5-45 m back from it). Not checked against the real map yet.
   window.HOMES.spec(cx,cy,areaM2,kx,ky) -> the spec or null; buildings.js asks for it in buildWalls / roofFor / facades. */
(function(){ 'use strict';
const YDS=window.YD||{}, safe=YDS.safe||((n,f)=>{ try{ return f(); }catch(e){ console.warn(n,e); } });
const AX=(()=>{ const kx=111320*Math.cos(41.6635*Math.PI/180), dx=(-88.356014603-(-88.356079439))*kx, dy=(41.663613482-41.663383725)*111320, L=Math.hypot(dx,dy); return {kx,ux:dx/L,uy:dy/L}; })();
/* each house: where the Census put it, and its look. ws: garage door widths left to right as you face the house from the street. */
const LIST=[
 { n:'315', lng:-88.356079439, lat:41.663383725, side:'west',
   wall:'#cdc6ba', brick:true, roof:'#85796a', trim:'#9d968a', frame:'#5c5a57', door:'#26272b', pad:'#bcb9b1',
   gar:{ws:[2.7,4.9],col:'#a39c8e',side:'left'}, entry:'arch', shrubs:[['#4a2a33',-3.4,-1.5,1.7],['#3f2a31',1.7,4.0,2.0],['#3d4a35',-5.3,-3.6,.9]] },
 { n:'317', lng:-88.356014603, lat:41.663613482, side:'west',
   wall:'#d3b88e', upper:'#e0d9c0', brick:true, roof:'#7e786f', trim:'#f3f1ec', frame:'#f3f1ec', door:'#7a3b2e', pad:'#3b3e43',
   gar:{ws:[4.9,2.7],col:'#f1efe9',side:'right'}, entry:'arch2', shrubs:[['#34553a',-6.4,-4.4,1.2],['#3b5d3e',1.7,3.2,1.2],['#b9b4a6',-6.6,-4.3,.55]] }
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

/* ---- 315's back yard (owner's photos, 2026-12-12): rear chimney column, wooden deck with rail, stairs and an umbrella, a trampoline in
   its net, a tan privacy fence, a few thin trees, and the farm field behind. Built in the house's own frame (u to the right as you
   walk in the front door, v toward the back) from the building's outline, so it follows however the house really sits. Flat things
   (the field and its crop rows) are one fill layer, the rest one fill-extrusion layer; both off with ydYard=0. */
const YARD={key:null,feats:null,fld:null};
function yardOff(){ try{ return localStorage.getItem('ydYard')==='0'; }catch(e){ return false; } }
function yardBuild(r){
  const ds=r.doors||[], g0=(r.garages||[])[0]; let d=ds[0]; if(g0&&ds.length>1){ let bs=-9; for(const x of ds){ const sc=x.nx*g0.nx+x.ny*g0.ny; if(sc>bs){ bs=sc; d=x; } } }
  if(!d) return null;
  const O=[(d.x0+d.x1)/2,(d.y0+d.y1)/2], b=[d.nx*-1,d.ny*-1], rt=[b[1],-b[0]];
  let D=0,u0=1e9,u1=-1e9; for(const q of r.p){ const dx=q[0]-O[0], dy=q[1]-O[1]; D=Math.max(D,dx*b[0]+dy*b[1]); const u=dx*rt[0]+dy*rt[1]; u0=Math.min(u0,u); u1=Math.max(u1,u); }
  const W=(u,v)=>{ const x=O[0]+rt[0]*u+b[0]*v, y=O[1]+rt[1]*u+b[1]*v; return [r.cx+x/r.kx,r.cy+y/r.ky]; };
  const poly=pts=>({type:'Polygon',coordinates:[pts.concat([pts[0]])]});
  const rectP=(a0,v0,a1,v1)=>poly([W(a0,v0),W(a1,v0),W(a1,v1),W(a0,v1)]);
  const circ=(cu,cv,rad,n)=>{ const o=[]; n=n||14; for(let i=0;i<n;i++){ const a=i/n*Math.PI*2; o.push(W(cu+Math.cos(a)*rad,cv+Math.sin(a)*rad)); } return poly(o); };
  const ring=(cu,cv,r0,r1,n)=>{ const o=[],i2=[]; n=n||16; for(let i=0;i<=n;i++){ const a=i/n*Math.PI*2; o.push(W(cu+Math.cos(a)*r0,cv+Math.sin(a)*r0)); } for(let i=n;i>=0;i--){ const a=i/n*Math.PI*2; i2.push(W(cu+Math.cos(a)*r1,cv+Math.sin(a)*r1)); } return {type:'Polygon',coordinates:[o,i2]}; };
  const F=[], add=(geo,c,b0,h)=>F.push({type:'Feature',properties:{c,b:b0,h},geometry:geo});
  const V=D+.04, uc=Math.min(u1-1.6,3.4);
  add(rectP(uc-1.1,D-.1,uc+1.1,D+.95),'#c9bfa6',0,10.4); add(rectP(uc-1.2,D+.7,uc+1.2,D+1.0),'#b4a98f',9.6,10.4);                       /* chimney: tall beige column and a cap */
  add(rectP(uc-.25,D+.35,uc+.25,D+.8),'#5d5a55',10.4,11.0);                                                                              /* flue */
  const du0=uc-5.4, du1=uc-.9, dv=3.2;
  if((r.h||0)>=6.5){ const win=(a0,a1,y0,y1,c)=>add(rectP(a0,D-.02,a1,D+.05),c||'#46586a',y0,y1), frm=(a0,a1,y0,y1)=>add(rectP(a0,D+.03,a1,D+.08),'#f1efe8',y0,y1);   /* rear windows */
    for(const cu of [uc-1.9,uc-3.3]){ frm(cu-.4,cu+.4,3.1,6.4); win(cu-.34,cu+.34,3.15,6.15); frm(cu-.3,cu+.3,6.4,6.75); win(cu-.2,cu+.2,6.2,6.65); }          /* two tall arched windows right of the chimney */
    win(uc-6.4,uc-4.6,5.6,6.8); frm(uc-6.5,uc-6.4,5.55,6.85); frm(uc-4.6,uc-4.5,5.55,6.85); frm(uc-6.5,uc-4.5,6.8,6.9);                                             /* upstairs three-pane */
    win(uc-8.4,uc-7.5,5.6,6.7); win(uc-2.0,uc-1.0,1.4,2.2,'#3b4a58'); win(du0+.6,du0+1.9,.95,2.9);                                                              /* more windows, the sliding door onto the deck */
    frm(uc+1.4,uc+2.2,.4,1.1); }
  add(rectP(du0,D,du1,D+dv),'#a99274',0,.85);                                                                                            /* deck */
  for(const [a0,v0,a1,v1] of [[du0,D+dv-.07,du1,D+dv],[du0,D,du0+.07,D+dv],[du1-.07,D+1.4,du1,D+dv]]){ add(rectP(a0,v0,a1,v1),'#b6a083',.85,1.0); }   /* rail top */
  for(let uu=du0+.2;uu<du1;uu+=.45) add(rectP(uu,D+dv-.06,uu+.05,D+dv),'#cfc4ae',.85,1.8);
  for(let vv=D+.3;vv<D+dv;vv+=.45){ add(rectP(du0,vv,du0+.05,vv+.05),'#cfc4ae',.85,1.8); }
  for(let j=0;j<4;j++) add(rectP(du1,D+.2,du1+.3*(j+1),D+1.3),'#a99274',0,.85-.2*(j+1)+.2);                                        /* stairs down at the right end */
  add(rectP(du0+1.5,D+1.2,du0+1.55,D+1.25),'#4a4440',.85,3.1); add(circ(du0+1.52,D+1.22,1.4,10),'#8b6b3e',3.0,3.2);                      /* umbrella */
  add(circ(du0+2.2,D+dv+.9,1.9,10),'#55703a',0,1.0); add(circ(du0+3.2,D+dv+1.1,1.4,10),'#628044',0,.8);                                   /* the green bush in front of the deck */
  const tu=du0-3.2, tv=D+3.6;                                                                                                            /* trampoline: black bed on a frame, enclosure net */
  add(circ(tu,tv,1.7,16),'#26272a',.55,.85); add(ring(tu,tv,1.75,1.67,16),'#3d433d',.85,2.5); add(circ(tu,tv,1.8,16),'#1d1e20',0,.5);
  const fu=Math.max(u1,uc)+6;                                                                                                            /* the tan privacy fence along the right side of the yard */
  add(rectP(fu,D+2,fu+.1,D+46),'#c9ad84',0,1.85);
  for(const [uu,vv,hh] of [[fu-14,D+24,7.5],[fu-12,D+20.5,6.5],[fu-9.5,D+19,6.8],[fu-2.5,D+17,8.2],[fu-4.5,D+15,7.6]]){                  /* thin trees */
    add(circ(uu,vv,.15,6),'#6b5a45',0,hh*.62); add(circ(uu,vv,2.3,10),'#8fae62',hh*.5,hh*.9); add(circ(uu,vv,1.6,8),'#a1bf72',hh*.9,hh*1.12); }
  const fl=[]; fl.push({type:'Feature',properties:{c:'#7aa54a'},geometry:rectP(u0-60,D+40,u1+90,D+190)});                              /* the farm field */
  for(let vv=D+42;vv<D+188;vv+=2.4) fl.push({type:'Feature',properties:{c:'#5f8f3a'},geometry:rectP(u0-60,vv,u1+90,vv+.7)});
  return {F,fl}; }
function yardLayers(){ safe('yard layers',()=>{
  if(!map.getSource('home-yard')) map.addSource('home-yard',{type:'geojson',data:YARD.feats||{type:'FeatureCollection',features:[]}});
  if(!map.getSource('home-field')) map.addSource('home-field',{type:'geojson',data:YARD.fld||{type:'FeatureCollection',features:[]}});
  let before; try{ const l=map.getStyle().layers.find(l=>l.type==='line'&&(l['source-layer']==='transportation'||l.source==='roads-smooth')); before=l&&l.id; }catch(e){}
  if(!map.getLayer('home-field')) map.addLayer({id:'home-field',type:'fill',source:'home-field',minzoom:14,paint:{'fill-color':['get','c'],'fill-opacity':1}},before||undefined);
  if(!map.getLayer('home-yard')) map.addLayer({id:'home-yard',type:'fill-extrusion',source:'home-yard',minzoom:15,paint:{'fill-extrusion-color':['get','c'],'fill-extrusion-base':['get','b'],'fill-extrusion-height':['get','h'],'fill-extrusion-vertical-gradient':false,'fill-extrusion-opacity':1}},map.getLayer('wall-3d')?'wall-3d':undefined); }); }
function yardTick(){ if(yardOff()||typeof map==='undefined'||!map||!map.getSource||!window.ROOFS||!ROOFS.state||!ROOFS.state.reg) return;
  let r=null; for(const x of ROOFS.state.reg){ if(!x.house||!x.kx||!x.p) continue; const sp=spec(x.cx,x.cy,x.area||0,x.kx,x.ky); if(sp&&sp.n==='315'){ r=x; break; } }
  if(!r){ if(YARD.key){ YARD.key=null; for(const k of ['home-yard','home-field']){ const s=map.getSource(k); if(s) s.setData({type:'FeatureCollection',features:[]}); } } return; }
  if(YARD.key===r.key) return; const y=yardBuild(r); if(!y) return; YARD.key=r.key; YARD.feats={type:'FeatureCollection',features:y.F}; YARD.fld={type:'FeatureCollection',features:y.fl};
  yardLayers(); const a=map.getSource('home-yard'), b=map.getSource('home-field'); if(a) a.setData(YARD.feats); if(b) b.setData(YARD.fld); }
H.yard=YARD;
try{ (YDS.onTick||function(){})(1500,function yardT(){ try{ yardTick(); }catch(e){ console.warn('yard',e); } }); }catch(e){}
try{ (YDS.onTick||function(){})(3000,function homesTick(){ load(); }); }catch(e){}
})();
