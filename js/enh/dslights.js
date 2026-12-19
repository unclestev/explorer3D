/* Delta Sonic's holiday landscaping (owner 2026-12-18: "they should be all around the entire delta sonic property including
   the store and gas pump area, and include a bunch along the main road in front"). Where: a car wash point named or branded
   Delta Sonic (js/enh/carwash.js). One Overpass question gets the lot (the commercial / retail land use round it), its
   buildings and canopies, and the roads; cached as ydDs1:. Trees and bushes go round the edge of the lot, round every building
   and the pump canopy, and a row along the main road in front, never on a road, drive or building. js/enh/parktrees.js
   draws them and js/enh/holiday.js wraps them in dark blue. Seeded by position, so always the same. */
(()=>{
'use strict';
const {safe,onTick}=YD;
const MLAT=111320, sites=new Map();                       /* key -> {busy, retry, trees, bushes, lots, lat, lng, kx} */
const nk=s=>{ let h=2166136261; for(const ch of String(s)) h=Math.imul(h^ch.charCodeAt(0),16777619); return h>>>0; };
const inP=(p,x,y)=>{ let c=false; for(let i=0,j=p.length-1;i<p.length;j=i++){ const a=p[i],b=p[j]; if(((a[1]>y)!==(b[1]>y))&&(x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])) c=!c; } return c; };
const segD=(x,y,a,b)=>{ const dx=b[0]-a[0], dy=b[1]-a[1], L=dx*dx+dy*dy||1, t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/L)); return Math.hypot(a[0]+t*dx-x,a[1]+t*dy-y); };
const lineD=(p,x,y)=>{ let d=1e9; for(let i=0;i+1<p.length;i++) d=Math.min(d,segD(x,y,p[i],p[i+1])); return d; };
const MAIN=/^(trunk|primary|secondary|tertiary)$/;
const halfWidth=t=>MAIN.test(t.highway)?(+t.lanes||4)*1.8:t.highway==='service'?3:4;

function layout(S0,els,pts){
  const xy=q=>[(q.lon-S0.lng)*S0.kx,(q.lat-S0.lat)*MLAT], lots=[], blds=[], roads=[], shapes=[];
  for(const e of els){ const t=e.tags||{}; if(!e.geometry) continue; const p=e.geometry.map(xy);
    if(t.building){ blds.push(p); shapes.push({p,t}); } else if(t.highway){ if(!/^(footway|path|cycleway|steps)$/.test(t.highway)) roads.push({p,t}); }
    else if(/^(commercial|retail)$/.test(t.landuse)) lots.push(p); }
  let mine=lots.filter(p=>pts.some(q=>inP(p,q[0],q[1])));
  if(!mine.length) mine=pts.map(q=>Array.from({length:17},(_,i)=>[q[0]+Math.cos(i/16*6.283)*55,q[1]+Math.sin(i/16*6.283)*55]));   /* lot not mapped */
  const onLot=(x,y)=>mine.some(p=>inP(p,x,y)), lotD=(x,y)=>Math.min(...mine.map(p=>onLot(x,y)?0:lineD(p.concat([p[0]]),x,y)));
  const trees=[], bushes=[], taken=[];
  const put=(list,x,y,gap,extra)=>{
    if(blds.some(p=>inP(p,x,y)||lineD(p,x,y)<1.2)) return;
    if(roads.some(r=>lineD(r.p,x,y)<halfWidth(r.t)+(list===trees?.8:.3))) return;
    if(taken.some(q=>Math.hypot(q[0]-x,q[1]-y)<Math.min(gap,q[2]))) return;
    taken.push([x,y,gap]); const lng=S0.lng+x/S0.kx, lat=S0.lat+y/MLAT, seed=nk(lng.toFixed(5)+','+lat.toFixed(5));
    list.push(list===trees?{lng,lat,seed,street:'',kind:'maple',blue:true}:{lng,lat,h:.8+(seed%100)/160,r:.55,blue:true}); };
  /* points every `step` m along a ring or line, `off` m to the side `side` picks */
  const along=(p,step,off,side,fn)=>{ let carry=step/2; for(let i=0;i+1<p.length;i++){ const a=p[i], b=p[i+1], dx=b[0]-a[0], dy=b[1]-a[1], L=Math.hypot(dx,dy); if(L<.01) continue;
      for(;carry<L;carry+=step){ const x=a[0]+dx*carry/L, y=a[1]+dy*carry/L, s=side(x,y,-dy/L,dx/L); if(s) fn(x-dy/L*off*s,y+dx/L*off*s); }
      carry-=L; } };
  /* 1: the main road in front, two rows of trees and a hedge on the lot's side of it */
  const toward=(x,y,nx,ny)=>{ if(lotD(x,y)>55) return 0; const a=lotD(x+nx*12,y+ny*12), b=lotD(x-nx*12,y-ny*12); return a<b?1:b<a?-1:0; };
  for(const r of roads){ if(!MAIN.test(r.t.highway)) continue; const hw=halfWidth(r.t);
    along(r.p,16,hw+4,toward,(x,y)=>put(trees,x,y,6)); along(r.p,3.5,hw+1.2,toward,(x,y)=>put(bushes,x,y,1.4)); }
  /* 2: all round the edge of the lot */
  const inward=(x,y,nx,ny)=>onLot(x+nx*1.5,y+ny*1.5)?1:-1;
  for(const p of mine){ const ring=p.concat([p[0]]); along(ring,8,2.6,inward,(x,y)=>{ if(!roads.some(r=>MAIN.test(r.t.highway)&&lineD(r.p,x,y)<halfWidth(r.t)+16)) put(trees,x,y,5); }); along(ring,2.6,1,inward,(x,y)=>put(bushes,x,y,1.8)); }
  /* 3: round the store, the wash and the pump canopy */
  for(const p of blds){ if(!p.some(q=>onLot(q[0],q[1]))) continue; const out=(x,y,nx,ny)=>inP(p,x+nx*.8,y+ny*.8)?-1:1;
    along(p,10,4.5,out,(x,y)=>{ if(onLot(x,y)) put(trees,x,y,5); }); along(p,3,1.8,out,(x,y)=>{ if(onLot(x,y)) put(bushes,x,y,2); }); }
  S0.trees=trees; S0.bushes=bushes; S0.lots=mine; S0.blds=shapes; S0.roads=roads; }

function load(S0,pts){
  if(S0.busy||S0.trees||typeof ovFetch!=='function'||Date.now()<S0.retry) return;
  const ck='ydDs1:'+S0.lat.toFixed(3)+','+S0.lng.toFixed(3), use=els=>layout(S0,els,pts.map(w=>[(w.lng-S0.lng)*S0.kx,(w.lat-S0.lat)*MLAT]));
  try{ const c=JSON.parse(localStorage.getItem(ck)||'null'); if(c){ use(c); return; } }catch(e){ console.warn('ds lot',e); }
  S0.busy=true; const at=`(around:220,${S0.lat.toFixed(5)},${S0.lng.toFixed(5)})`;
  ovFetch(`[out:json][timeout:25];(way["landuse"~"^(commercial|retail)$"]${at};way["building"]${at};way["highway"]${at};);out tags geom;`)
    .then(j=>{ const els=(j&&j.elements)||[]; try{ localStorage.setItem(ck,JSON.stringify(els)); }catch(e){} S0.busy=false; safe('ds layout',()=>use(els)); })
    .catch(()=>{ S0.busy=false; S0.retry=Date.now()+60000; }); }

let sig='';
const D={trees:[],bushes:[],ver:0,sites:()=>[...sites.values()],
  onLot:(lng,lat)=>[...sites.values()].some(s=>s.lots&&s.lots.some(p=>inP(p,(lng-s.lng)*s.kx,(lat-s.lat)*MLAT)))};
onTick(1000,function deltaSonicLot(){ if(typeof S==='undefined'||!window.WASH||!window.PARKWAY) return;
  const near=WASH.state.raw.filter(w=>/delta\s*sonic/i.test((w.name||'')+' '+(w.brand||''))&&Math.hypot((w.lng-S.lng)*MLNG,(w.lat-S.lat)*MLAT)<600);
  const groups=[]; for(const w of near){ const g=groups.find(g=>Math.hypot((w.lng-g[0].lng)*MLNG,(w.lat-g[0].lat)*MLAT)<250); if(g) g.push(w); else groups.push([w]); }
  const now=[]; for(const g of groups){ const key=g[0].lat.toFixed(3)+','+g[0].lng.toFixed(3); let s=sites.get(key);
    if(!s){ s={lat:g[0].lat,lng:g[0].lng,kx:MLAT*Math.cos(g[0].lat*Math.PI/180),retry:0}; sites.set(key,s); }
    load(s,g); if(s.trees) now.push(key); }
  const k=now.join(';'); if(k===sig) return; sig=k;
  D.trees=now.flatMap(n=>sites.get(n).trees); D.bushes=now.flatMap(n=>sites.get(n).bushes); D.ver++;
  PARKWAY.setExtra(D.trees,D.bushes); });
window.DSLIGHTS=D;
})();
