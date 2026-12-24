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
/* Two more map costs for weak machines (owner 2026-12-02, benchmark on an Intel HD Graphics 400: ~2,000 draw calls a frame):
   - far ground tiles (Low / Medium): the chase camera is pitched, so its tile list runs to the horizon: ~22 tiles per source, 16 of them
     more than 4 km out and together a few pixels at the top of the screen (at zoom 20 the 5%-from-top line is ~2.5 km away). The big far
     vector tiles are the costly ones: each is drawn by ~80 style layers. Tiles farther than 1.5 km on Low (3 km on Medium, scaled up
     as you zoom out; no cap on High) are dropped from map.transform.coveringTiles, as the cockpit already does for its own range, so
     they aren't fetched, parsed or drawn. 1500 m measured at 1495x704: 2,323 -> 1,678 draw calls with the rest of cull.js (a 3 km cap
     changed almost nothing: the farthest tile is ~2.3 km). Not in the cockpit (its own range) or the glider.
   - the style's plain background, drawn under everything, is hidden from zoom 13 while the grass base (textures.js tx-base) covers it. */
(()=>{
'use strict';
const {onTick,safe}=YD;
const C={on:true,by:null,n:-1,list:[],st:new Map(),big:new Set()};
try{ C.on=localStorage.getItem('ydCull')!=='0'; }catch(e){}
const NEVER=new Set(['roads-smooth','corners','tx-world','water-smooth']);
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
  const walk=(c,o)=>{ if(!c||c[0]==null) return; if(typeof c[0]==='number'){ if(c[0]<o[0])o[0]=c[0]; if(c[0]>o[2])o[2]=c[0]; if(c[1]<o[1])o[1]=c[1]; if(c[1]>o[3])o[3]=c[1]; } else for(const x of c) walk(x,o); };
  for(const f of fs){ const g=f.geometry; if(!g||!g.coordinates) continue; const o=[1e9,1e9,-1e9,-1e9]; walk(g.coordinates,o); if(o[0]<=o[2]) b.push(o); }
  BB.set(d,b); return b; }
function inView(d,margin){ let v; try{ v=map.getBounds(); }catch(e){ return true; }
  const m=margin/111320, ml=m/Math.max(.2,Math.cos(S.lat*Math.PI/180)), w=v.getWest()-ml, e=v.getEast()+ml, so=v.getSouth()-m, no=v.getNorth()+m;
  for(const o of boxes(d)) if(o[2]>=w&&o[0]<=e&&o[3]>=so&&o[1]<=no) return true; return false; }
function tick(){ if(!C.on||typeof styleReady==='undefined'||!styleReady||!map.style) return; install(); index(); if(!C.by) return;
  for(const s of C.list) try{ const src=map.getSource(s); if(!src) continue; const d=src._data, n=cnt(d), o=C.st.get(s);
    if(n<0) continue;                                              // data by URL: unknown
    let why=null; if(n===0) why='data'; else if(n<=6000&&!inView(d,o?250:400)) why='view';
    if(o){ if(!why) show(s); else o.why=why; } else if(why) hide(s,why); }catch(e){ if(!C.big.has(s)){ C.big.add(s); console.warn('[cull] '+s,e); } } }   /* one bad source is left alone and told once; the others still count (one point without a place in the driven trail had stopped them all) */
const FAR=()=>Q3(1500,3000,0);                                       // metres at zoom 20; 0 = no cap
function capTiles(){ const t=map.transform; if(!t||t.__capWrapped) return; t.__capWrapped=true; const orig=t.coveringTiles;
  t.coveringTiles=function(o){ const r=orig.call(this,o); const f=FAR();
    if(!f||!C.on||!r||r.length<6||flying()||(window.COCKPIT&&COCKPIT.on)) return r;
    const z=map.getZoom(), lim0=Math.max(f,f*Math.pow(2,20-z)), lat=S.lat*Math.PI/180, M=40075016.7*Math.cos(lat), lim=lim0/M,
      mx=(S.lng+180)/360, my=(1-Math.log(Math.tan(lat)+1/Math.cos(lat))/Math.PI)/2, out=[];
    for(const id of r){ const c=id.canonical, n=Math.pow(2,c.z), x0=c.x/n, x1=(c.x+1)/n, y0=c.y/n, y1=(c.y+1)/n;
      if(Math.hypot(Math.max(x0-mx,0,mx-x1),Math.max(y0-my,0,my-y1))<=lim) out.push(id); }
    C.cap=[r.length,out.length]; return out.length?out:r.slice(0,1); }; }
function background(){ if(!SET||!map.getLayer('background')||!map.getLayer('tx-base')) return;
  const want=C.on&&map.getZoom()>=13.2&&map.getLayoutProperty('tx-base','visibility')!=='none'?'none':'visible';
  if(map.getLayoutProperty('background','visibility')!==want) SET.call(map,'background','visibility',want); }
const tick0=tick; tick=function(){ install(); capTiles(); background(); return tick0(); };
onTick(600,()=>safe('cull',tick));
window.CULL={state:C.st,off:()=>{ C.on=false; for(const s of [...C.st.keys()]) show(s); },on:()=>{ C.on=true; },big:C.big};
})();
