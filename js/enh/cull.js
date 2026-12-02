/* Idle map data sources are switched off (owner 2026-12-02: a benchmark on an entry-level laptop, 2,491 draw calls a frame, 66 of 83 ms
   in the map). Every layer of a data source costs draw calls per frame even when it has nothing to show, and the game has ~20 such
   sources (parking lines, navigation, snow, salt, plow track, stores, thermals, clouds, signs, ...): hiding all the layers of the
   idle ones took a frame from 855 to 675 draw calls (-21%) in Yorkville.
   A GeoJSON source is idle when
   - it holds no features at all (exact; shows again the moment a module sets data), or
   - it holds some, but none lies within ~400 m of the view (a lot 3 km away). The check is on the features' own positions (a box per
     feature, kept per data object), not on loaded tiles: hidden sources load no tiles, so a tile test could never see them return.
     It hides beyond 400 m and shows again inside 250 m, so nothing flickers at the edge; sources of over 6,000 features are left alone.
   Layers are hidden through 'visibility' (the only thing that stops MapLibre processing the source's tiles; a zoom range did not change the
   draw calls). Visibility also belongs to the cockpit, glider, snow, signs, textures and others, so map.setLayoutProperty is wrapped to
   remember the last visibility each of them asked for (WANT); a layer one of them already hides is left alone, and a source comes back
   with what they last asked, never over it. The road source, the ground base and any source slow to ask about
   (> 2 ms) are never touched. Off: localStorage ydCull=0. window.CULL.state shows what is hidden. */
(()=>{
'use strict';
const {onTick,safe}=YD;
const C={on:true,by:null,n:-1,list:[],st:new Map(),big:new Set()};
try{ C.on=localStorage.getItem('ydCull')!=='0'; }catch(e){}
const NEVER=new Set(['roads-smooth','tx-world']);
const cnt=d=>!d?0:typeof d==='string'?-1:d.features?d.features.length:d.type==='Feature'?1:d.type?1:0;
function index(){ const order=map.style&&map.style._order; if(!order||order.length===C.n) return; C.n=order.length; C.by=new Map();
  for(const id of order){ const l=map.getLayer(id); if(l&&l.source){ let a=C.by.get(l.source); if(!a) C.by.set(l.source,a=[]); a.push(id); } }
  C.list=[...C.by.keys()].filter(s=>{ const src=map.getSource(s); return src&&src.type==='geojson'&&!NEVER.has(s); }); }
const WANT=new Map(); let SET=null;                                 // layer -> the visibility other modules last asked for
function install(){ if(SET) return; SET=map.setLayoutProperty;
  map.setLayoutProperty=function(id,name,val,opt){ if(name==='visibility') WANT.set(id,val); return SET.call(this,id,name,val,opt); }; }
function hide(s,why){ const ids=C.by.get(s)||[], rec=[];
  for(const id of ids){ if(!map.getLayer(id)||map.getLayoutProperty(id,'visibility')==='none') continue; rec.push(id); SET.call(map,id,'visibility','none'); }
  C.st.set(s,{why,rec,t:performance.now(),at:[S.lng,S.lat],data:map.getSource(s)._data}); map.triggerRepaint(); }
function show(s){ const o=C.st.get(s); if(!o) return;
  for(const id of o.rec){ if(map.getLayer(id)) SET.call(map,id,'visibility',WANT.get(id)||'visible'); }
  C.st.delete(s); C.seen.set(s,performance.now()); map.triggerRepaint(); }
C.seen=new Map();
const BB=new WeakMap();                                             // data object -> [box per feature]
function boxes(d){ let b=BB.get(d); if(b) return b; b=[]; const fs=d.features||(d.type==='Feature'?[d]:[]);
  const walk=(c,o)=>{ if(typeof c[0]==='number'){ if(c[0]<o[0])o[0]=c[0]; if(c[0]>o[2])o[2]=c[0]; if(c[1]<o[1])o[1]=c[1]; if(c[1]>o[3])o[3]=c[1]; } else for(const x of c) walk(x,o); };
  for(const f of fs){ const g=f.geometry; if(!g||!g.coordinates) continue; const o=[1e9,1e9,-1e9,-1e9]; walk(g.coordinates,o); b.push(o); }
  BB.set(d,b); return b; }
function inView(d,margin){ let v; try{ v=map.getBounds(); }catch(e){ return true; }
  const m=margin/111320, ml=m/Math.max(.2,Math.cos(S.lat*Math.PI/180)), w=v.getWest()-ml, e=v.getEast()+ml, so=v.getSouth()-m, no=v.getNorth()+m;
  for(const o of boxes(d)) if(o[2]>=w&&o[0]<=e&&o[3]>=so&&o[1]<=no) return true; return false; }
function tick(){ if(!C.on||typeof styleReady==='undefined'||!styleReady||!map.style) return; install(); index(); if(!C.by) return;
  for(const s of C.list){ const src=map.getSource(s); if(!src) continue; const d=src._data, n=cnt(d), o=C.st.get(s);
    if(n<0) continue;                                              // data by URL: unknown
    let why=null; if(n===0) why='data'; else if(n<=6000&&!inView(d,o?250:400)) why='view';
    if(o){ if(!why) show(s); else o.why=why; } else if(why) hide(s,why); } }
onTick(600,()=>safe('cull',tick));
window.CULL={state:C.st,off:()=>{ C.on=false; for(const s of [...C.st.keys()]) show(s); },on:()=>{ C.on=true; },big:C.big};
})();
