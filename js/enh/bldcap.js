/* Building draw distance (offered 2026-11; built 2026-11-29). The map's own 3D buildings ('building-3d' and the roof
   caps on them) were drawn from every map tile in view, out to zoom-11 tiles 10+ km toward the horizon: in the Chicago
   Loop on High that was ~6.5 million triangles a frame for buildings, a few pixels each far off. Map tiles whose nearest
   edge is farther than CAP() metres from the car are now skipped for those two layers only (roads, ground and water still
   draw). Tiles near the car are zoom 14, ~1.8 km across, so in practice buildings reach a little past the cap.
   Measured (Chicago Loop, High, 4 km): building triangles 6.5 M -> 3.3 M a frame; Grant Park looking at the skyline:
   the towers ~2 km off still show at every level.
   Not while hang gliding (js/enh/glidelod.js handles buildings from up there). Wraps map.painter.renderLayer (MapLibre
   3.6 internal, the one the benchmark wraps too): recheck after a MapLibre upgrade. */
(()=>{
'use strict';
const {safe,onReady}=YD;
const LAYERS=new Set(['building-3d','roof-cap']);
const CAP=()=>[1500,2500,4000][gfx('bld')];                                 // metres, by graphics level (Low / Medium / High)
const DEG=Math.PI/180;
const BC={on:true,cap:CAP,kept:0,cut:0};
function wrap(){ const p=map.painter; if(!p||p.__bldCap||typeof p.renderLayer!=='function') return; p.__bldCap=true;
  const inner=p.renderLayer;
  p.renderLayer=function(painter,sc,layer,coords){
    if(BC.on&&coords&&coords.length&&layer&&LAYERS.has(layer.id)&&!flying()){
      try{ const mx=(S.lng+180)/360, my=(1-Math.log(Math.tan(S.lat*DEG)+1/Math.cos(S.lat*DEG))/Math.PI)/2, lim=CAP()/(40075016.7*Math.cos(S.lat*DEG)), out=[];
        for(const id of coords){ const c=id.canonical, n=Math.pow(2,c.z), dx=Math.max(c.x/n-mx,0,mx-(c.x+1)/n), dy=Math.max(c.y/n-my,0,my-(c.y+1)/n);
          if(Math.hypot(dx,dy)<=lim) out.push(id); }
        BC.kept=out.length; BC.cut=coords.length-out.length; coords=out;
      }catch(e){}
      if(!coords.length) return;
    }
    return inner.apply(this,[painter,sc,layer,coords].concat([].slice.call(arguments,4))); }; }
onReady(function bldCap(){ safe('building cap',wrap); });
window.BLDCAP=BC;
})();
