/* Concrete or asphalt driveways from the satellite photo (owner 2026-11-29: "sample from the satellite photos, but make an
   option in the settings that can be disabled").
   The map tiles only say paved / unpaved, and OpenStreetMap tags the surface on under 1% of driveways (83 of 14,523 round
   Yorkville), so the colour is read off the Esri World Imagery photo (the same photos as ⚙️ Satellite view):
   - js/enh/buildings.js asks DSURF.get(points, key) for each garage pad it draws: three spots on the pad, 2.5-6 m out
     from the doors, in [lng,lat]. The answer is 'c' (concrete), 'a' (asphalt) or null (not known yet / can't tell, drawn
     as asphalt like before);
   - each spot averages ~1.3 m of photo (a 3 x 3 pixel patch at zoom 18, ~0.45 m a pixel round Chicago). Green-looking or
     strongly coloured patches (lawn, trees, a car) don't count; the brightness of the rest decides: light grey = concrete,
     dark = asphalt, in between (shade) = can't tell;
   - photo tiles are fetched one or two at a time, at most 24 kept in memory, ~15 KB each; answers are kept on this device
     (localStorage ydDrv, last 4000 driveways) so a restart doesn't fetch again;
   - new answers are handed back in batches (ROOFS.redo) so only those houses are rebuilt.
   ⚙️ Map → Driveways and lots from photos (ydDriveSat, on by default). Off: no photo downloads at all, every pad asphalt, lot islands guessed.
   The Esri credit shows behind ⓘ while this is on. */
(()=>{
'use strict';
const {safe,onReady}=YD;
const TILES='https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const ATTR='Imagery © <a href="https://www.esri.com/">Esri</a>, Maxar, Earthstar Geographics';
const Z=18, MAXT=24, KEY='ydDrv';
let on=true; try{ on=localStorage.getItem('ydDriveSat')!=='0'; }catch(e){}
const known=new Map();                                            // spot id -> 'c' | 'a' | 'u'
try{ const o=JSON.parse(localStorage.getItem(KEY)||'null'); if(o) for(const k in o) known.set(k,o[k]); }catch(e){}
const tiles=new Map(), wait=[], pend=new Map();                   // tiles: 'x,y' -> Promise<ImageData|null>; pend: id -> {pts, keys:Set}
let active=0, done=new Set(), saveT=0, flushT=0;
const FAIL={};
const idOf=p=>p[0].toFixed(5)+','+p[1].toFixed(5);

function tileXY(lng,lat){ const n=2**Z, s=Math.sin(lat*Math.PI/180);
  return [(lng+180)/360*n, (.5-Math.log((1+s)/(1-s))/(4*Math.PI))*n]; }
function tile(x,y){ const k=x+','+y; let t=tiles.get(k);
  if(t){ tiles.delete(k); tiles.set(k,t); return t; }               // most recently used last
  t=(async()=>{ try{ const r=await fetch(TILES.replace('{z}',Z).replace('{y}',y).replace('{x}',x),{mode:'cors'}); if(!r.ok) return null;
      const bm=await createImageBitmap(await r.blob()), c=document.createElement('canvas'); c.width=c.height=256; const g=c.getContext('2d');
      g.drawImage(bm,0,0); if(bm.close) bm.close(); return g.getImageData(0,0,256,256); }catch(e){ return null; } })();
  tiles.set(k,t); while(tiles.size>MAXT) tiles.delete(tiles.keys().next().value);
  return t; }
async function patch(lng,lat){ const [fx,fy]=tileXY(lng,lat), x=Math.floor(fx), y=Math.floor(fy), d=await tile(x,y);
  if(!d){ tiles.delete(x+','+y); return FAIL; }                    /* no photo (offline): ask again next time, remember nothing */
  const px=Math.floor((fx-x)*256), py=Math.floor((fy-y)*256); let r=0,g=0,b=0,n=0;
  for(let j=-1;j<=1;j++) for(let i=-1;i<=1;i++){ const u=px+i, v=py+j; if(u<0||v<0||u>255||v>255) continue; const o=(v*256+u)*4; r+=d.data[o]; g+=d.data[o+1]; b+=d.data[o+2]; n++; }
  return n?[r/n,g/n,b/n]:null; }
/* one spot's colour -> brightness, or null when it isn't bare pavement: green lawn / leaves, brown winter lawn, a red car */
function lum(c){ if(!c||c===FAIL) return null; const [r,g,b]=c, mx=Math.max(r,g,b), mn=Math.min(r,g,b);
  if(g>r+8&&g>b+8) return null; if(mx>0&&(mx-mn)/mx>.25) return null; return .3*r+.59*g+.11*b; }
/* at least two pavement spots; their middle brightness: light grey = concrete, dark = asphalt, in between (shade) = can't tell */
function classify(ls){ const v=ls.filter(x=>x!=null).sort((p,q)=>p-q); if(v.length<2) return 'u';
  const m=v[v.length>>1]; return m>=140?'c':m<=100?'a':'u'; }
/* five spots along a mapped driveway line ([lng,lat] points), between a quarter and nine tenths of the way along */
function along(l){ const d=[0]; for(let i=1;i<l.length;i++) d.push(d[i-1]+Math.hypot((l[i][0]-l[i-1][0])*Math.cos(l[i][1]*Math.PI/180),l[i][1]-l[i-1][1]));
  const T=d[d.length-1]||1, out=[];
  for(const f of [.25,.4,.55,.7,.85]){ const t=f*T; let i=1; while(i<l.length-1&&d[i]<t) i++; const u=(t-d[i-1])/((d[i]-d[i-1])||1);
    out.push([l[i-1][0]+(l[i][0]-l[i-1][0])*u,l[i-1][1]+(l[i][1]-l[i-1][1])*u]); }
  return out; }

async function work(){ if(active>=2||!wait.length) return; active++;
  const id=wait.shift(), job=pend.get(id);
  try{ if(job&&on){ const ls=[]; let fail=false; for(const p of job.pts){ const c=await patch(p[0],p[1]); if(c===FAIL){ fail=true; break; } ls.push(lum(c)); }
      if(!fail) known.set(id,classify(ls)); }
    if(job){ pend.delete(id); if(known.get(id)!=='u') for(const k of job.keys) done.add(k); } }
  catch(e){ pend.delete(id); }
  finally{ active--; queueFlush(); work(); } }
function queueFlush(){ if(flushT) return; flushT=setTimeout(()=>{ flushT=0;
    if(done.size&&window.ROOFS&&ROOFS.redo){ const ks=[...done]; done=new Set(); safe('drive redo',()=>ROOFS.redo(ks)); }
    clearTimeout(saveT); saveT=setTimeout(save,4000); },1500); }
function save(){ try{ let ks=[...known.keys()]; if(ks.length>4000){ for(const k of ks.slice(0,ks.length-4000)) known.delete(k); }
  const o={}; for(const [k,v] of known) o[k]=v; localStorage.setItem(KEY,JSON.stringify(o)); }catch(e){} }

/* buildings.js: pts = three [lng,lat] spots on the pad, key = the building's cache key (redrawn when the answer comes) */
function get(pts,key){ if(!on||!pts||!pts.length) return null; const id=idOf(pts[0]), v=known.get(id);
  if(v) return v==='u'?null:v;
  let job=pend.get(id); if(!job){ job={pts,keys:new Set()}; pend.set(id,job); wait.push(id); } job.keys.add(key);
  work(); work(); return null; }

function credit(){ safe('drive credit',()=>{ const s=map.getSource('drv-credit');
    if(on&&!s) map.addSource('drv-credit',{type:'geojson',data:{type:'FeatureCollection',features:[]},attribution:ATTR});
    else if(!on&&s) map.removeSource('drv-credit'); }); }       // credits.js lists every source's attribution
function showBtn(){ const b=document.getElementById('drvSatBtn'); if(b) b.classList.toggle('on',on); }
function set(v){ on=!!v; try{ localStorage.setItem('ydDriveSat',on?'1':'0'); }catch(e){}
  if(!on){ wait.length=0; pend.clear(); tiles.clear(); }
  showBtn(); credit(); if(window.ROOFS&&ROOFS.redo) safe('drive redo',()=>ROOFS.redo(null)); }
{ const b=document.getElementById('drvSatBtn'); if(b) b.addEventListener('click',e=>{ e.stopPropagation(); set(!on); }); showBtn(); }
onReady(function driveSurf(){ credit(); map.on('styledata',()=>{ if(on&&!map.getSource('drv-credit')) credit(); }); });
window.DSURF={get,set,along,get on(){ return on; },known,_lum:lum,_patch:patch};
})();
