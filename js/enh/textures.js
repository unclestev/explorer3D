/* Environment textures, all drawn in code (nothing to download): grass, lawns, forest floor, sand, wetland,
   paved lots, sports fields, cemeteries, water ripples and road asphalt, plus varied building colours.
   Ground textures stay on in battery saver; only road asphalt and water ripples (the costliest) are hidden there. */
(()=>{
'use strict';
const {safe,srcName,addImg,onReady}=YD;

// seeded random so every texture looks the same on every visit
function rng(seed){ let a=seed>>>0; return ()=>{ a=(a+0x6D2B79F5)>>>0; let t=a; t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; }; }
// draw a texture that tiles seamlessly: marks near an edge are repeated on the opposite edge
function tex(id,size,seed,draw){
  const c=document.createElement('canvas'); c.width=c.height=size; const x=c.getContext('2d'), r=rng(seed);
  const wrap=(fn)=>{ for(const dx of [-size,0,size]) for(const dy of [-size,0,size]){ x.save(); x.translate(dx,dy); fn(); x.restore(); } };
  draw(x,size,r,wrap);
  addImg(id,x.getImageData(0,0,size,size),{pixelRatio:1});   // 1 = drawn large enough to read from the chase camera
}
function speckle(x,s,r,wrap,n,colors,rMin,rMax,alpha){
  for(let i=0;i<n;i++){ const px=r()*s, py=r()*s, rad=rMin+r()*(rMax-rMin), col=colors[Math.floor(r()*colors.length)], a=alpha*(.5+r()*.5);
    wrap(()=>{ x.globalAlpha=a; x.fillStyle=col; x.beginPath(); x.arc(px,py,rad,0,6.3); x.fill(); }); }
  x.globalAlpha=1;
}
function blades(x,s,r,wrap,n,colors,len){
  x.lineWidth=2; x.lineCap='round';
  for(let i=0;i<n;i++){ const px=r()*s, py=r()*s, a=-Math.PI/2+(r()-.5)*.9, l=len*(.5+r()), col=colors[Math.floor(r()*colors.length)];
    wrap(()=>{ x.globalAlpha=.85; x.strokeStyle=col; x.beginPath(); x.moveTo(px,py); x.lineTo(px+Math.cos(a)*l,py+Math.sin(a)*l); x.stroke(); }); }
  x.globalAlpha=1;
}
function makeTextures(){
  /* grass and lawns (owner 2026-11-23: "add a grass texture for grassy areas… mowed grass for in front of houses"): from the chase
     camera a 128 px tile spans ~14 m, so single blades (a few cm) vanish; what reads as grass is clumps of slightly different
     greens (blots 4–14 px) over a dense 1 px grain. Lawns add mowing stripes (16 px ≈ 1.8 m) and a few clover/dandelion flecks. */
  tex('tx-grass',128,11,(x,s,r,w)=>{ x.fillStyle='#7aa64c'; x.fillRect(0,0,s,s);
    speckle(x,s,r,w,60,['#628f39','#8fb95c','#6f9a44','#9bbf66'],5,14,.6);
    speckle(x,s,r,w,1100,['#557f32','#97c065','#6a9640','#a7c977','#8a8a4a'],.6,1.4,.75); });
  tex('tx-lawn',128,12,(x,s,r,w)=>{ x.fillStyle='#7cab4d'; x.fillRect(0,0,s,s);
    for(let i=0;i<8;i++){ x.fillStyle=i%2?'rgba(255,255,200,.08)':'rgba(0,40,0,.08)'; x.fillRect(0,i*16,s,16); }   // mowing stripes
    speckle(x,s,r,w,40,['#6c9c40','#8fbd5c','#76a548'],4,10,.5);
    speckle(x,s,r,w,900,['#5d8c35','#9cc768','#6e9f42','#a9d077'],.6,1.3,.75);
    speckle(x,s,r,w,5,['#f2efd6','#e8d45a'],.8,1.2,.8); });                                       // a few clover/dandelions
  tex('tx-wood',128,13,(x,s,r,w)=>{ x.fillStyle='#5c7a3a'; x.fillRect(0,0,s,s);
    speckle(x,s,r,w,70,['#3f5a28','#6d8a45','#7a6a3e','#8a7447'],4,11,.85); speckle(x,s,r,w,160,['#9a8350','#3f5a2a','#b09356'],.8,1.8,.7); });
  tex('tx-sand',128,14,(x,s,r,w)=>{ x.fillStyle='#e6d3a0'; x.fillRect(0,0,s,s);
    speckle(x,s,r,w,500,['#d6c08a','#f2e3bb','#c9b27a','#fff5d6'],.5,1.4,.6); });
  tex('tx-wet',128,15,(x,s,r,w)=>{ x.fillStyle='#7ea46a'; x.fillRect(0,0,s,s);
    for(let i=0;i<10;i++){ const py=r()*s, px=r()*s, l=20+r()*40; w(()=>{ x.globalAlpha=.35; x.strokeStyle='#6aa3c8'; x.lineWidth=2; x.beginPath(); x.moveTo(px,py); x.quadraticCurveTo(px+l/2,py-4,px+l,py); x.stroke(); }); }
    x.globalAlpha=1; blades(x,s,r,w,260,['#5d8a45','#9dbb72','#4e7a3a'],6); });
  tex('tx-paved',128,16,(x,s,r,w)=>{ x.fillStyle='#bdb8ae'; x.fillRect(0,0,s,s);
    speckle(x,s,r,w,700,['#a9a49a','#cfcac0','#9c978d','#d8d3c9'],.4,1.1,.6);
    x.strokeStyle='rgba(80,75,68,.6)'; x.lineWidth=1.5; for(let i=0;i<=2;i++){ x.beginPath(); x.moveTo(0,i*s/2+.5); x.lineTo(s,i*s/2+.5); x.moveTo(i*s/2+.5,0); x.lineTo(i*s/2+.5,s); x.stroke(); }   // slab joints
    speckle(x,s,r,w,4,['#8f8a80'],4,9,.18); });                                                                              // oil stains
  tex('tx-parking',128,21,(x,s,r,w)=>{ x.fillStyle='#62666b'; x.fillRect(0,0,s,s);          // dark asphalt; the stall lines are drawn per lot (js/enh/parking.js)
    speckle(x,s,r,w,520,['#55595e','#70747a','#4a4e53','#7c8085'],.4,1.2,.6);
    speckle(x,s,r,w,3,['#3d4046'],4,9,.22);                                                    // oil stains
  });
  tex('tx-lot',128,22,(x,s,r,w)=>{ x.fillStyle='#6a6c6f'; x.fillRect(0,0,s,s);              // paved lots when ⚙️ Asphalt roads is on: the service-road colour + the road grain, so a lot reads as the same surface as the street
    speckle(x,s,r,w,520,['#5a5d62','#8d8f93','#4c4f54','#a6a8ab'],.6,1.5,.6); speckle(x,s,r,w,3,['#50535a'],4,9,.08); });
  tex('tx-pitch',128,17,(x,s,r,w)=>{ for(let i=0;i<4;i++){ x.fillStyle=i%2?'#62a53f':'#82c25a'; x.fillRect(0,i*s/4,s,s/4); }
    blades(x,s,r,w,200,['#5f9c3d','#95cb6d'],3); });
  tex('tx-cemetery',128,18,(x,s,r,w)=>{ x.fillStyle='#93bd66'; x.fillRect(0,0,s,s); blades(x,s,r,w,220,['#7fac55','#a8cf7c'],3.5);
    for(let row=0;row<4;row++) for(let col=0;col<5;col++){ const px=10+col*25+(row%2)*8, py=14+row*32; x.fillStyle='#8d9199'; x.fillRect(px,py,7,4); x.fillStyle='#b8bcc3'; x.fillRect(px,py,7,1.5); } });
  /* water surfaces (owner 2026-12-11), one tile per kind of water, see WATERTX below. All are transparent so the class colour
     (roads.js WATER_COL) shows through: dark troughs and bright crests for the wave pattern, a few sky glints. */
  const crest=(x,w,px,py,l,col,a,lw,bend)=>w(()=>{ x.globalAlpha=a; x.strokeStyle=col; x.lineWidth=lw; x.beginPath(); x.moveTo(px,py); x.quadraticCurveTo(px+l/2,py-bend,px+l,py); x.stroke(); });
  tex('tx-water',128,19,(x,s,r,w)=>{ x.clearRect(0,0,s,s); x.lineCap='round';                       // lakes and ponds: small ripples, a trough under each crest
    for(let i=0;i<34;i++){ const px=r()*s, py=r()*s, l=8+r()*20; crest(x,w,px,py+2.2,l,'#0b3a66',.20,2.2,2); crest(x,w,px,py,l,r()<.5?'#ffffff':'#cfe8fb',.5,1.2,2.5); }
    speckle(x,s,r,w,26,['#ffffff'],.5,1,.65); x.globalAlpha=1; });
  tex('tx-water-pond',128,29,(x,s,r,w)=>{ x.clearRect(0,0,s,s); x.lineCap='round';                  // ponds: nearly still, duckweed and algae patches, a few glints
    speckle(x,s,r,w,14,['#5f7f2f','#476d2a','#8a8a3a'],4,12,.13);
    for(let i=0;i<9;i++){ const px=r()*s, py=r()*s, l=6+r()*10; crest(x,w,px,py,l,'#ffffff',.4,1,1.2); }
    speckle(x,s,r,w,10,['#ffffff'],.5,1,.55); x.globalAlpha=1; });
  tex('tx-water-sea',128,23,(x,s,r,w)=>{ x.clearRect(0,0,s,s); x.lineCap='round';                  // sea: long swells with dark troughs, a few whitecaps
    for(let i=0;i<9;i++){ const py=(i+r()*.6)*s/9, ph=r()*6.3; for(let k=0;k<2;k++){ x.globalAlpha=k?.35:.16; x.strokeStyle=k?'#d9eefc':'#06294a'; x.lineWidth=k?2:4.5; x.beginPath();
        for(let px=-8;px<=s+8;px+=8){ const yy=py+(k?0:3)+Math.sin(px/s*6.283*2+ph)*4; px<=-8?x.moveTo(px,yy):x.lineTo(px,yy); } x.stroke(); } }
    for(let i=0;i<10;i++){ const px=r()*s, py=r()*s, l=5+r()*9; crest(x,w,px,py,l,'#ffffff',.7,1.8,1.5); }
    x.globalAlpha=1; });
  tex('tx-water-river',128,24,(x,s,r,w)=>{ x.clearRect(0,0,s,s); x.lineCap='round';               // rivers: streaks of current, silt patches
    speckle(x,s,r,w,16,['#6b6a3c','#8a8556','#3d5a4a'],5,13,.16);
    for(let i=0;i<30;i++){ const px=r()*s, py=r()*s, l=14+r()*30; crest(x,w,px,py,l,r()<.6?'#e8f4ee':'#2e4b42',.3,1.3,.8); }
    x.globalAlpha=1; });
  tex('tx-water-pool',64,25,(x,s,r,w)=>{ x.clearRect(0,0,s,s); x.lineCap='round';                  // swimming pools: bright caustic net
    for(let i=0;i<9;i++){ const px=r()*s, py=r()*s, rad=7+r()*8; w(()=>{ x.globalAlpha=.55; x.strokeStyle='#e9fdff'; x.lineWidth=1.5; x.beginPath();
      for(let a=0;a<=6.3;a+=.5){ const rr=rad*(.8+.25*Math.sin(a*3+i)); a?x.lineTo(px+Math.cos(a)*rr,py+Math.sin(a)*rr):x.moveTo(px+rr,py); } x.stroke(); }); }
    x.globalAlpha=1; });
  /* ice: cracks, trapped bubbles and frost over a pale base (colour per kind: ice.js). Lake ice is clearer and cracks in long
     straight fractures; sea ice breaks into plates with ridges; river ice is rough and grey-white. */
  const crack=(x,w,r,px,py,ang,len,col,a,lw,jit)=>w(()=>{ x.globalAlpha=a; x.strokeStyle=col; x.lineWidth=lw; x.beginPath(); x.moveTo(px,py); let cx=px, cy=py, g=ang;
    for(let d=0;d<len;d+=6){ g+=(r()-.5)*jit; cx+=Math.cos(g)*6; cy+=Math.sin(g)*6; x.lineTo(cx,cy); } x.stroke(); });
  tex('tx-ice',128,26,(x,s,r,w)=>{ x.clearRect(0,0,s,s); x.lineCap='round';                          // lakes, ponds, pools
    speckle(x,s,r,w,10,['#ffffff'],6,16,.14); speckle(x,s,r,w,10,['#5d8aa8'],6,16,.12);
    for(let i=0;i<7;i++){ const px=r()*s, py=r()*s, g=r()*6.3; crack(x,w,r,px,py,g,40+r()*60,'#ffffff',.75,1.1,.7); crack(x,w,r,px,py+1,g,40+r()*40,'#486b86',.25,1,.7); }
    speckle(x,s,r,w,70,['#ffffff'],.5,1.5,.6); x.globalAlpha=1; });
  tex('tx-ice-sea',128,27,(x,s,r,w)=>{ x.clearRect(0,0,s,s); x.lineCap='round';                      // sea ice: plates with dark seams and snowy ridges
    speckle(x,s,r,w,14,['#ffffff'],8,22,.22); speckle(x,s,r,w,8,['#8fb2c8'],8,20,.16);
    for(let i=0;i<8;i++){ const px=r()*s, py=r()*s, g=r()*6.3; crack(x,w,r,px,py,g,50+r()*70,'#3f6580',.55,2.2,.5); crack(x,w,r,px,py,g+.04,50+r()*50,'#ffffff',.6,1.4,.5); }
    x.globalAlpha=1; });
  tex('tx-ice-river',128,28,(x,s,r,w)=>{ x.clearRect(0,0,s,s); x.lineCap='round';                    // river ice: rough, broken slabs
    speckle(x,s,r,w,18,['#ffffff','#9db3bf'],5,14,.2);
    for(let i=0;i<12;i++){ const px=r()*s, py=r()*s, g=r()*6.3; crack(x,w,r,px,py,g,20+r()*30,'#56707f',.45,1.4,1.8); }
    speckle(x,s,r,w,90,['#ffffff','#7d95a3'],.5,1.6,.5); x.globalAlpha=1; });
  tex('tx-asphalt',64,20,(x,s,r,w)=>{ x.fillStyle='#6b6e73'; x.fillRect(0,0,s,s);
    speckle(x,s,r,w,420,['#5a5d62','#7d8085','#4c4f54','#8a8d91'],.4,1,.7); speckle(x,s,r,w,3,['#50535a'],3,7,.25); });
}

// which texture goes on which kind of ground (OpenMapTiles classes)
const LANDCOVER=['match',['get','class'],'grass','tx-grass','wood','tx-wood','sand','tx-sand','wetland','tx-wet','none'];
const lotImg=()=>(window.ROADSIDE?ROADSIDE.state.asphalt:(()=>{ try{ return localStorage.getItem('ydAsphalt')!=='0'; }catch(e){ return true; } })())?(window.ROADWEAR&&ROADWEAR.on?'rw-lot':'tx-lot'):'tx-parking';
const LANDUSE=()=>['match',['get','class'],'residential','tx-lawn','parking',lotImg(),['commercial','retail'],'tx-lawn',['industrial','railway','garages'],'tx-paved',
  ['pitch','track','stadium'],'tx-pitch','cemetery','tx-cemetery',['school','college','university','education','kindergarten','hospital','playground','park'],'tx-grass','none'];
const TXLAYERS=[], HEAVY=id=>id==='tx-water'||id.startsWith('tx-asph-');   // hidden in battery saver

function addTextureLayers(){
  const src=srcName(), all=map.getStyle().layers, ids=all.map(l=>l.id);
  const firstRoad=(all.find(l=>l['source-layer']==='transportation')||{}).id;
  const before=firstRoad&&map.getLayer(firstRoad)?firstRoad:undefined;
  // The ground textures go UNDER the style's water fill: the style draws water just before the roads, so textures added
  // before the first road covered any pond or lake inside a park, residential or grass polygon (OSM often has no hole there).
  const belowWater=map.getLayer('water')?'water':before;
  const add=(l,b)=>{ if(map.getLayer(l.id)) return; l.layout=Object.assign({visibility:POWER&&HEAVY(l.id)?'none':'visible'},l.layout||{}); map.addLayer(l,b); TXLAYERS.push(l.id); };
  /* grass under everything (owner 2026-11-30: "what are these white areas around the road supposed to be?"): road verges, medians
     and other ground that no landuse / landcover polygon covers had no ground at all, so the style's paper-white background
     (or, with 3D terrain, the sky behind the map) showed as white bands beside the roads. One world-sized grass fill under every
     other layer, from zoom 13 like the other textures; mapped ground, water, lots and roads draw over it as before. */
  safe('tx-base',()=>{ if(!map.getSource('tx-world')) map.addSource('tx-world',{type:'geojson',data:{type:'Feature',properties:{},geometry:{type:'Polygon',coordinates:[[[-180,-85],[180,-85],[180,85],[-180,85],[-180,-85]]]}}});
    const first=(map.getStyle().layers.find(l=>l.type!=='background')||{}).id;
    add({id:'tx-base',type:'fill',source:'tx-world',minzoom:13,paint:{'fill-pattern':'tx-grass','fill-opacity':1}},first&&map.getLayer(first)?first:undefined); });
  safe('tx-ground',()=>{
    add({id:'tx-landuse',type:'fill',source:src,'source-layer':'landuse',minzoom:13,filter:['!=',LANDUSE(),'none'],paint:{'fill-pattern':LANDUSE(),'fill-opacity':1}},belowWater);
    add({id:'tx-park',type:'fill',source:src,'source-layer':'park',minzoom:13,paint:{'fill-pattern':'tx-grass','fill-opacity':1}},belowWater);
    add({id:'tx-landcover',type:'fill',source:src,'source-layer':'landcover',minzoom:13,filter:['all',['!=',LANDCOVER,'none'],['!=',['get','class'],'sand']],paint:{'fill-pattern':LANDCOVER,'fill-opacity':1}},belowWater);
    // the style itself draws sand above the water (beaches), so the sand texture keeps its old place above it
    add({id:'tx-sand',type:'fill',source:src,'source-layer':'landcover',minzoom:13,filter:['==',['get','class'],'sand'],paint:{'fill-pattern':'tx-sand','fill-opacity':1}},before);
  });
  // ripples just above the water fill, under the shoreline
  safe('tx-water',()=>{ if(!map.getLayer('water')) return;
    const i=ids.indexOf('water'), next=map.getLayer('water-shore')?'water-shore':(ids[i+1]&&map.getLayer(ids[i+1])?ids[i+1]:undefined);
    add({id:'tx-water',type:'fill',source:src,'source-layer':'water',minzoom:13,filter:['!=',['get','brunnel'],'tunnel'],
      paint:{'fill-pattern':['match',['get','class'],'ocean','tx-water-sea','river','tx-water-river','pond','tx-water-pond','swimming_pool','tx-water-pool','tx-water'],'fill-opacity':.6}},next); });
  // asphalt grain on every drivable road, matching the style's own width, drawn right above each road
  safe('tx-asphalt',()=>{
    const cur=map.getStyle().layers.map(l=>l.id);
    all.filter(l=>l['source-layer']==='transportation'&&l.type==='line'&&l.paint&&l.paint['line-width']&&!l.paint['line-dasharray']&&
        !/casing|rail|path|pedestrian|arrow|tunnel|ferry|aeroway|pier|transit|cable|shadow/.test(l.id)&&(!/track/.test(l.id)||/service_track/.test(l.id))&&
        !/^(mk|tx|sg|nav|trail|lu|lc)-/.test(l.id))                    // only the style's own roads, not our markings
      .forEach(l=>{ const i=cur.indexOf(l.id), next=cur[i+1];
        const c={id:'tx-asph-'+l.id,type:'line',source:l.source,'source-layer':l['source-layer'],minzoom:Math.max(l.minzoom||0,14),
          layout:{'line-cap':'butt','line-join':'round'},   /* straight ends: round a road's end the picture is smeared, a streaky patch on every road it joins (owner 2026-12-23) */
          paint:{'line-pattern':'tx-asphalt','line-width':l.paint['line-width'],'line-opacity':.45}};
        if(l.filter) c.filter=/service_track/.test(l.id)?['all',l.filter,['!=',['get','class'],'track']]:l.filter; if(l.maxzoom) c.maxzoom=l.maxzoom;
        add(c,next&&map.getLayer(next)?next:undefined); });
  });
}

// buildings: a mix of siding and brick colours for houses, stone and concrete mid-rise, blue-grey glass towers
function colourBuildings(){
  const H=['coalesce',['get','render_height'],['get','height'],6], n=['%',['abs',['to-number',['id'],0]],8];
  const col=['case',
    ['<=',H,12],['match',n,0,'#e9dcc4',1,'#d7c2a3',2,'#f2eee6',3,'#b9735c',4,'#c9b99f',5,'#a9b4bf',6,'#e3d3b6','#cfc2ae'],
    ['<=',H,30],['match',['%',n,4],0,'#c8c4bc',1,'#b3b8be',2,'#d2c8b5','#bdb7ad'],
    ['match',['%',n,2],0,'#9fb3c6','#8b9fb2']];
  for(const id of ['building-3d','rebuilt-3d']) safe('bcolour',()=>{ if(map.getLayer(id)) map.setPaintProperty(id,'fill-extrusion-color',col); });
}

const STONY=/^tx-asph-road_(minor|secondary_tertiary|trunk_primary)$/;   /* the streets keep their stones on Graphics Low too, or a phone never shows them (owner 2026-12-28) */
function setVisible(saver){ for(const id of TXLAYERS) if(HEAVY(id)) safe('tx-vis',()=>{ if(map.getLayer(id)) map.setLayoutProperty(id,'visibility',saver&&!STONY.test(id)?'none':'visible'); }); }
const prev=window.onPowerChange;
window.onPowerChange=(on)=>{ if(prev) prev(on); setVisible(on); };

// the asphalt switch (js/enh/roadside.js) calls this: lots and parking pads use the road look when on, the old dark-grey stalls texture when off
window.TXLOT={name:lotImg, apply(){ const img=lotImg();
  safe('lot-landuse',()=>{ if(map.getLayer('tx-landuse')) map.setPaintProperty('tx-landuse','fill-pattern',LANDUSE()); });
  for(const id of ['pk-stalls','pk-padtx']) safe('lot-'+id,()=>{ if(map.getLayer(id)) map.setPaintProperty(id,'fill-pattern',img); });
  const on=img!=='tx-parking';
  for(const id of ['pk-base','pk-pad']) safe('lot-'+id,()=>{ if(map.getLayer(id)) map.setPaintProperty(id,'fill-color',on?'#6a6c6f':'#5f6368'); });
  const lane=map.getLayer('road_service_track_casing')&&map.getPaintProperty('road_service_track_casing','line-color'), c=on?'#a8a79f':typeof lane==='string'?lane:'#b9bcc0';   /* as a lane's own curb: they run on into each other */
  for(const id of ['pk-curb','pk-gcurb']) safe('lot-curb',()=>{ if(map.getLayer(id)) map.setPaintProperty(id,'line-color',c); }); }};

/* the style's own ground fills that our opaque textures cover completely (same source layer, same classes): they were drawn
   first and then painted over, every frame and once per terrain tile (~6 ms and ~90k triangles a frame in Yorkville).
   They now stop at zoom 13, where the textures start, so the zoomed-out map still has them. */
const UNDER_TX=['landuse_residential','landcover_grass','landcover_wood','landcover_wetland','park','landuse_pitch','landuse_track','landuse_cemetery','landuse_school','landuse_hospital','landcover_sand'];
function dropCovered(){ for(const id of UNDER_TX){ const l=map.getLayer(id); if(!l) continue;
  safe('under-tx',()=>map.setLayerZoomRange(id,l.minzoom||0,13)); } }

onReady(function textures(){ makeTextures(); addTextureLayers(); colourBuildings(); dropCovered(); });
})();
