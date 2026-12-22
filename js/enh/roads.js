/* Road markings, bridges, rivers and creeks. */
(()=>{
'use strict';
const {ENH,EMPTY,PXM,UNDER,mz,mzE,safe,addUnder,srcName,img,addImg,onReady,onTick,psd,polyDist,segX,abbr,post,octa,rrect,ISZ,BILL}=YD;

/* ---------- 1. ROAD MARKINGS, BRIDGES, RIVERS ---------- */
// Real-world road widths. The map style draws roads at a fixed screen width that stops growing past zoom 20, so at
// the chase camera a residential street was only ~1.4 m wide and service roads under 1 m: the ground texture then
// looked as if it had grown over them. Width (m) per road kind, for the road and a slightly wider edge (casing).
// Runs before everything else here, so bridge railings and the asphalt texture pick up these widths.
/* the edge, both sides together (owner 2026-12-22: "what are the grey strips along the sides of the road … way too wide" for curbs; they were
   .7 m a side): streets .15 m of curb and .3 m of gutter (js/enh/roadwear.js rw-gutter) a side, lanes and ramps the curb alone; motorways, bridges
   and tunnels keep a .7 m shoulder */
const EDGE_W=id=>/^(bridge|tunnel)_|motorway_casing/.test(id)?1.4:/service|link/.test(id)?.3:.9;
const ROAD_W=[[/motorway_link|(^|_)link/,6],[/service_track/,4.5],[/path_pedestrian/,2.5],[/secondary_tertiary/,10],
  [/trunk_primary/,12],[/motorway/,14],[/minor|street/,8]];
onReady(function realRoadWidths(){
  for(const l of map.getStyle().layers){
    if(l['source-layer']!=='transportation'||l.type!=='line'||!/^(road|bridge|tunnel)_/.test(l.id)||/rail|hatching|transit|arrow/.test(l.id)) continue;
    const hit=ROAD_W.find(([re])=>re.test(l.id)); if(!hit) continue;
    const casing=/_casing$/.test(l.id), m=hit[1]+(casing?EDGE_W(l.id):0);
    safe('road width',()=>map.setPaintProperty(l.id,'line-width',mz(m,casing?1.5:1)));
  }
});

const SHALLOW_SIDE=1;      // which side of a shoreline line is "inside the water" (+1 / -1): checked by eye in the game
onReady(function roadsAndWater(){
  const src=srcName(), all=map.getStyle().layers, ids=all.map(l=>l.id);
  const after=id=>{ const i=ids.indexOf(id); return i>=0&&i+1<ids.length?ids[i+1]:undefined; };
  // water: deeper blue, visible creeks, a light shoreline
  /* water by kind (owner 2026-12-11: "make all ice and water look more realistic based on the type of body of water"): the tiles'
     `class` says ocean / lake / pond / river / swimming_pool / dock and waterway lines say river / stream /
     canal / drain / ditch. Each kind gets its own colour: the sea deep blue, lakes clear blue, rivers a murkier green-grey, pools
     bright cyan, ditches and drains muddy. A blurred lighter band inside the shoreline fakes the shallows. Rippled textures: textures.js. */
  const WATER_COL=['case',['==',['coalesce',['get','intermittent'],0],1],'#7fa6a4',
    ['match',['get','class'],'ocean','#2b6a98','lake','#3f86b9','pond','#4a8c8a','river','#5a93a6','swimming_pool','#2fc4e0','dock','#5f8da3','#3f86b9']];
  const SHALLOW_COL=['match',['get','class'],'ocean','#4fa0c0','lake','#62aec6','pond','#7fb59a','river','#8bb69a','swimming_pool','#8fe6f2','dock','#85b0b8','#62aec6'];
  const WAY_COL=['match',['get','class'],'river','#4f8ba6','canal','#477f99','stream','#5a9bc2',['ditch','drain'],'#6d8f84','#5a9bc2'];
  safe('water',()=>{ if(map.getLayer('water')) map.setPaintProperty('water','fill-color',WATER_COL); });
  safe('rivers',()=>{ if(map.getLayer('waterway_river')){ map.setPaintProperty('waterway_river','line-color',WAY_COL); map.setPaintProperty('waterway_river','line-width',mz(14,1.5)); } });
  safe('creeks',()=>{ if(map.getLayer('waterway_other')){ map.setPaintProperty('waterway_other','line-color',WAY_COL);
    map.setPaintProperty('waterway_other','line-width',mzE(['match',['get','class'],'canal',8,'stream',3.5,['ditch','drain'],1.5,2.5])); } });
  safe('shore',()=>{ if(map.getLayer('water')&&!map.getLayer('water-shore')) map.addLayer({id:'water-shore',type:'line',source:src,'source-layer':'water',
    paint:{'line-color':'#e0f2fe','line-opacity':.85,'line-width':['interpolate',['linear'],['zoom'],12,.5,18,2.5]}},after('water')); });
  safe('shallows',()=>{ if(map.getLayer('water')&&!map.getLayer('water-shallow')) map.addLayer({id:'water-shallow',type:'line',source:src,'source-layer':'water',minzoom:13,
    layout:{'line-join':'round'},filter:['!=',['get','brunnel'],'tunnel'],
    paint:{'line-color':SHALLOW_COL,'line-opacity':.55,'line-blur':mz(4,2),'line-width':mz(9,3),'line-offset':mz(SHALLOW_SIDE*4.5,1.5)}},map.getLayer('water-shore')?'water-shore':after('water')); });

  // lane and centre lines (US style): double yellow on two-way major roads, dashed yellow on two-way
  // collectors, dashed white lane lines on one-way carriageways. Residential streets stay unmarked, like the real ones.
  safe('markings',()=>{
    const oneway=['coalesce',['get','oneway'],0], two=['==',oneway,0], one=['!=',oneway,0];
    const base=['all',['==',['geometry-type'],'LineString'],['!=',['coalesce',['get','brunnel'],''],'tunnel'],['!=',['coalesce',['get','ramp'],0],1]];
    const cls=l=>['match',['get','class'],l,true,false];
    const L=(id,filter,paint)=>addUnder({id,type:'line',source:src,'source-layer':'transportation',minzoom:15,filter:base.concat([filter[0],filter[1]]),
      layout:{'line-cap':'butt','line-join':'round'},paint:Object.assign({'line-width':mz(.16,.8)},paint)});
    const Y='#f2c230', W='#f8fafc', DASH=[20,60];                 // 3 m dash, 9 m gap at 0.16 m line width
    L('mk-dy-l',[two,cls(['trunk','primary','secondary'])],{'line-color':Y,'line-offset':mz(-.22)});
    L('mk-dy-r',[two,cls(['trunk','primary','secondary'])],{'line-color':Y,'line-offset':mz(.22)});
    L('mk-cy',[two,cls(['tertiary'])],{'line-color':Y,'line-dasharray':DASH});
    L('mk-lane',[one,cls(['motorway','trunk','primary','secondary'])],{'line-color':W,'line-dasharray':DASH});
  });

  // bridges: a soft shadow around the deck and a railing along each edge, sized from the style's own deck width
  safe('bridges',()=>{
    const firstBridge=(all.find(l=>/^bridge_/.test(l.id))||{}).id;
    all.filter(l=>/^bridge_.*_casing$/.test(l.id)&&!/path_pedestrian/.test(l.id)&&l.type==='line'&&l.paint&&l.paint['line-width']).forEach(l=>{
      const c={type:'line',source:l.source,'source-layer':l['source-layer'],minzoom:Math.max(l.minzoom||0,13)};
      if(l.filter) c.filter=l.filter; if(l.maxzoom) c.maxzoom=l.maxzoom;
      if(!map.getLayer(l.id+'-shadow')) map.addLayer(Object.assign({},c,{id:l.id+'-shadow',
        paint:{'line-color':'#0f172a','line-opacity':.35,'line-gap-width':l.paint['line-width'],'line-width':mz(3,2),'line-blur':mz(3,2)}}),firstBridge);
      addUnder(Object.assign({},c,{id:l.id+'-rail',layout:{'line-cap':'butt','line-join':'round'},
        paint:{'line-color':'#475569','line-gap-width':l.paint['line-width'],'line-width':mz(.45,1.2)}}));
    });
  });
});
})();
