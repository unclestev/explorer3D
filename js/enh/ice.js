/* Frozen water (owner 2026-11-24: "when walking and you come across water you should start swimming if the temp is above
   freezing; at or below freezing the water should appear as ice and you should start ice skating with hockey skates").
   ICE.frozen is true when the real temperature (js/enh/atmos.js AT.temp, deg F) is 32 or below. While it is, every water
   polygon is covered by a pale ice layer ('ice-fill': just under the roads and above the satellite photo; plus 'ice-tex' cracks and 'ice-way' for streams, so it shows in
   either view) and js/enh/walk.js lets you skate on it instead of swim in it. The ripple texture is switched off under it.
   For testing: ?temp=20 (or any number) pretends it is that many degrees F. */
(()=>{
'use strict';
const {safe,onReady,onTick}=YD;
const q=new URLSearchParams(location.search), FORCE=q.get('temp')!=null&&isFinite(+q.get('temp'))?+q.get('temp'):null;
const ICE={frozen:false,get temp(){ return FORCE!=null?FORCE:(YD.AT&&YD.AT.temp!=null?YD.AT.temp:null); }};
const LAYER='ice-fill', LAYERS=['ice-fill','ice-tex','ice-way','ice-way-river'];
/* ice by kind of water (owner 2026-12-11): lakes and ponds freeze to clear bluish ice with long cracks, the sea to whiter plates
   with dark seams, rivers to rough grey-white slabs, pools to a pale cyan skin; streams, canals and ditches freeze as lines. The
   water colour underneath (roads.js) shows a little through the ice (opacity .93) so deep water reads darker than shallows. */
const ICE_COL=['match',['get','class'],'ocean','#dce9f1','pond','#bcd6dd','river','#c9d6dc','swimming_pool','#c3e8f2','dock','#c9d6dc','#b3d2e5'];
const ICE_TEX=['match',['get','class'],'ocean','tx-ice-sea','river','tx-ice-river','tx-ice'];
function beforeId(){ const all=map.getStyle().layers; const r=all.find(l=>l['source-layer']==='transportation'||l.source==='roads-smooth'); return r&&map.getLayer(r.id)?r.id:undefined; }
const LY=spec=>window.LAKES&&LAKES.layer?LAKES.layer(spec):spec;   /* rounded shorelines (js/enh/lakes.js) */
function ensure(){
  if(map.getLayer(LAYER)) return true;
  if(!map.getSource(bSrc)) return false;
  const b=beforeId(), nt=['!=',['get','brunnel'],'tunnel'];
  map.addLayer(LY({id:'ice-fill',type:'fill',source:bSrc,'source-layer':'water',minzoom:10,layout:{visibility:'none'},filter:nt,
    paint:{'fill-color':ICE_COL,'fill-opacity':.93,'fill-outline-color':'#f4fafe'}}),b);
  safe('ice-tex',()=>map.addLayer(LY({id:'ice-tex',type:'fill',source:bSrc,'source-layer':'water',minzoom:13,layout:{visibility:'none'},filter:nt,
    paint:{'fill-pattern':ICE_TEX,'fill-opacity':.9}}),b));
  /* a zoom interpolation must be the top of an expression, so rivers and the other waterways are one layer each */
  const way=(id,src,filter,col)=>safe(id,()=>{ const w=map.getPaintProperty(src,'line-width'); if(!w) return;
    map.addLayer({id,type:'line',source:bSrc,'source-layer':'waterway',minzoom:12,layout:{visibility:'none','line-cap':'round','line-join':'round'},filter,
      paint:{'line-color':col,'line-opacity':.95,'line-width':w}},b); });
  way('ice-way','waterway_other',['all',nt,['!=',['get','class'],'river']],'#d7e4ec');
  way('ice-way-river','waterway_river',['all',nt,['==',['get','class'],'river']],'#c9d6dc');
  return true;
}
// satellite.js puts its photo just under the roads too: it calls this afterwards so the ice stays on top of the photo
ICE.raise=()=>safe('ice raise',()=>{ for(const id of LAYERS) if(map.getLayer(id)) map.moveLayer(id,beforeId()); });
function apply(){
  const f=ICE.temp!=null&&ICE.temp<=32;
  if(f===ICE.frozen&&map.getLayer(LAYER)) return;
  ICE.frozen=f;
  if(!f&&!map.getLayer(LAYER)) return;
  if(!ensure()) return;
  for(const id of LAYERS) if(map.getLayer(id)) map.setLayoutProperty(id,'visibility',f?'visible':'none');
  if(map.getLayer('tx-water')) map.setLayoutProperty('tx-water','visibility',f?'none':(POWER?'none':'visible'));   // ripples: not on ice (and still off in battery saver)
  if(typeof dirty!=='undefined') dirty=true;
}
onReady(function ice(){ safe('ice',apply); });
onTick(3000,function iceTick(){ safe('ice',apply); });
window.ICE=ICE;
})();
