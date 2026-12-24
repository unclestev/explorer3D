/* Airports (owner 2026-12-04: "do we currently have the airports displaying with proper runways and lights that match each airport?").
   The map style draws a runway as one thin pale line. This module draws each airport from the same map data (OpenMapTiles
   `aeroway`: runway lines with their "15/33" ref, named taxiways, aprons — so it works at any airport the map covers):
   - each runway at its real length (the pieces the tiles cut it into are put back together) and a width by its length class (FAA
     sizes: 18 / 23 / 30 / 45 m), or the width / surface / lit tags of OpenStreetMap when its Overpass servers answer (cached);
   - FAA-style markings by length: designation numbers (and L / R / C) at each end, a dashed centreline, edge lines; from 1,500 m
     threshold bars and aiming-point bars; a grass strip is a mowed green strip with nothing painted;
   - taxiways as strips with a yellow centreline, aprons as concrete;
   - at night (car layer, like the porch lights in js/enh/buildings.js): white runway edge lights, amber in the last 600 m of an
     instrument-length runway, green / red lights across each end, blue taxiway edge lights, and a rotating white-green beacon.
   No real airport names, logos or signs. window.AIRPORTS = {state, rebuild()} */
(()=>{
'use strict';
const {safe,onTick}=YD;
const FILL='apt-fill', NUM='apt-num', SRC='apt', SRCN='apt-n';
const COL={rwy:'#44464b',twy:'#505358',apron:'#8d8f93',grass:'#86a35a',mark:'#f4f4ef',yel:'#e6bc12'};
const A={at:null,sig:'',rws:[],tws:[],aps:[],hps:[],lights:null,osm:[],mem:[],nav:[],appr:[],enrAt:null,enrBusy:false,enrRetry:0,built:0,n:0};
try{ const m=JSON.parse(localStorage.getItem('ydAptRw')||'[]'); if(Array.isArray(m)) A.mem=m.filter(q=>q&&q.A&&q.B); }catch(e){}                 // the full runways seen on earlier visits
let K=[111320,111320], O=[0,0];
const toM=q=>[(q[0]-O[0])*K[0],(q[1]-O[1])*K[1]], toLL=p=>[+(O[0]+p[0]/K[0]).toFixed(7),+(O[1]+p[1]/K[1]).toFixed(7)];
const hyp=Math.hypot, rad=d=>d*Math.PI/180;
const WIDTHS=L=>L>=2400?45:L>=1500?30:L>=1000?23:18;                 // FAA-size runway widths (m) by length
const TWY_W=L=>L>=2000?23:L>=1200?15:11;                             // taxiway widths by the airport's longest runway

/* ---------- gathering: the map's aeroway features near you, in metres from O ---------- */
function gather(){
  let fs=[]; try{ fs=map.querySourceFeatures(bSrc,{sourceLayer:'aeroway'}); }catch(e){ return null; }
  if(!fs.length) return null;
  let zmax=-1; for(const f of fs){ const z=f.tile?f.tile.z:0; if(z>zmax) zmax=z; }          // only the most detailed tiles: the parents repeat the same lines, simplified
  const R=6000, near=c=>Math.abs(c[0]-S.lng)*K[0]<R&&Math.abs(c[1]-S.lat)*K[1]<R;
  const segs=[], twy=[], aprons=[], helis=[], fields=[], seen=new Set();
  for(const f of fs){ const p=f.properties||{}, g=f.geometry; if(!g) continue;
    /* runways use every zoom (the coarser tiles are cut less often, and a runway is straight so the copies agree): the true ends; everything else only the most detailed tiles */
    if(p.class!=='runway'&&(f.tile?f.tile.z:0)!==zmax) continue;
    const lines=g.type==='LineString'?[g.coordinates]:g.type==='MultiLineString'?g.coordinates:[];
    if(p.class==='runway'){ for(const l of lines) for(let i=0;i+1<l.length;i++){ if(!near(l[i])&&!near(l[i+1])) continue; segs.push({ref:p.ref||'',a:toM(l[i]),b:toM(l[i+1])}); } }
    else if(p.class==='taxiway'||p.class==='taxilane'){ for(const l of lines){ if(!l.some(near)) continue; const k=l.length+':'+l[0][0].toFixed(6)+','+l[0][1].toFixed(6)+','+l[l.length-1][0].toFixed(6); if(seen.has(k)) continue; seen.add(k); twy.push({ref:p.ref||'',pts:l.map(toM)}); } }
    else if(p.class==='apron'&&(g.type==='Polygon'||g.type==='MultiPolygon')){ const pls=g.type==='Polygon'?[g.coordinates]:g.coordinates; for(const pl of pls){ const r=pl[0]; if(!r||r.length<4||!near(r[0])) continue; const k='a'+r.length+':'+r[0][0].toFixed(6)+','+r[0][1].toFixed(6); if(seen.has(k)) continue; seen.add(k); aprons.push(r.map(toM)); } }
    else if(p.class==='aerodrome'&&(g.type==='Polygon'||g.type==='MultiPolygon')){ for(const pl of g.type==='Polygon'?[g.coordinates]:g.coordinates) fields.push(pl[0].map(toM)); }
    else if(p.class==='helipad'){ const c=g.type==='Point'?g.coordinates:g.type==='Polygon'?g.coordinates[0][0]:null; if(c&&near(c)){ const k='h'+c[0].toFixed(6)+','+c[1].toFixed(6); if(!seen.has(k)){ seen.add(k); helis.push({c:toM(c),ref:p.ref||''}); } } } }
  return {segs,twy,aprons,helis,fields};
}
/* a runway is one straight line however the tiles cut it: group the pieces that share a ref and touch, take the two farthest points */
function mergeRunways(segs){
  const by=new Map(); for(const s of segs){ (by.get(s.ref)||by.set(s.ref,[]).get(s.ref)).push(s); }
  const sd=(p,a,b)=>{ const dx=b[0]-a[0], dy=b[1]-a[1], L2=dx*dx+dy*dy||1e-9, t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/L2)); return hyp(a[0]+dx*t-p[0],a[1]+dy*t-p[1]); };
  const close=(s,t)=>Math.min(sd(s.a,t.a,t.b),sd(s.b,t.a,t.b),sd(t.a,s.a,s.b),sd(t.b,s.a,s.b))<40;
  const out=[];
  for(const [ref,L] of by){ const par=L.map((_,i)=>i), find=i=>par[i]===i?i:(par[i]=find(par[i]));
    for(let i=0;i<L.length;i++) for(let j=i+1;j<L.length;j++) if(find(i)!==find(j)&&close(L[i],L[j])) par[find(i)]=find(j);
    const gr=new Map(); L.forEach((s,i)=>{ const r=find(i); (gr.get(r)||gr.set(r,[]).get(r)).push(s); });
    for(const G of gr.values()){ const pts=[]; for(const s of G) pts.push(s.a,s.b); let best=0, A0=pts[0], B0=pts[1]||pts[0];
      for(let i=0;i<pts.length;i++) for(let j=i+1;j<pts.length;j++){ const d=hyp(pts[i][0]-pts[j][0],pts[i][1]-pts[j][1]); if(d>best){ best=d; A0=pts[i]; B0=pts[j]; } }
      if(best>=120) out.push({ref,A:A0,B:B0,L:best}); } }
  return out; }

/* the tiles cut a runway wherever a tile isn't loaded yet, so what's found varies with the view: keep the longest extent seen for each
   (same ref, on the same line), so its ends — and the bars and numbers placed from them — settle instead of wandering */
const norm=r=>String(r||'').replace(/\s+/g,'').toUpperCase();
const lineDist=(p,a,b)=>{ const dx=b[0]-a[0], dy=b[1]-a[1], L=hyp(dx,dy)||1; return Math.abs((p[0]-a[0])*dy-(p[1]-a[1])*dx)/L; };
function remember(rws){ const out=[];
  for(const r of rws){ let hit=null;
    for(const c of A.mem){ if(norm(c.ref)!==norm(r.ref)) continue; const a=toM(c.A), b=toM(c.B); if(lineDist(r.A,a,b)<25&&lineDist(r.B,a,b)<25&&Math.min(hyp(r.A[0]-a[0],r.A[1]-a[1]),hyp(r.A[0]-b[0],r.A[1]-b[1]),hyp((r.A[0]+r.B[0])/2-(a[0]+b[0])/2,(r.A[1]+r.B[1])/2-(a[1]+b[1])/2))<r.L+hyp(b[0]-a[0],b[1]-a[1])){ hit=c; break; } }
    if(!hit) A.mem.push(hit={ref:r.ref,A:toLL(r.A),B:toLL(r.B)});
    /* and the ends OpenStreetMap gives for it: from outside the fence only the nearest map tile is loaded, a stub of the runway (no approach lights then) */
    const pts=[r.A,r.B,toM(hit.A),toM(hit.B)]; for(const w of A.osm) if(norm(w.ref)===norm(r.ref)&&w.pts&&w.pts.length>1){ const q=[w.pts[0],w.pts[w.pts.length-1]].map(toM); if(q.every(p=>lineDist(p,r.A,r.B)<Math.max(25,hyp(p[0]-r.A[0],p[1]-r.A[1])*.03))) pts.push(...q); } let best=0, p0=pts[0], p1=pts[1];
    for(let i=0;i<pts.length;i++) for(let j=i+1;j<pts.length;j++){ const d=hyp(pts[i][0]-pts[j][0],pts[i][1]-pts[j][1]); if(d>best){ best=d; p0=pts[i]; p1=pts[j]; } }
    hit.A=toLL(p0); hit.B=toLL(p1); out.push({ref:r.ref,A:p0,B:p1,L:best}); }
  try{ const v=JSON.stringify(A.mem.slice(-60)); if(v!==A.memS){ A.memS=v; localStorage.setItem('ydAptRw',v); } }catch(e){}
  return out; }
// the tags of the OpenStreetMap runway that is this one: the same ref and the middle within 700 m
function enrFor(r){ const m=[(r.A[0]+r.B[0])/2,(r.A[1]+r.B[1])/2]; let best=null, bd=700;
  for(const w of A.osm){ if(norm(w.ref)!==norm(r.ref)||!w.c) continue; const c=toM(w.c), d=hyp(c[0]-m[0],c[1]-m[1]); if(d<bd){ bd=d; best=w; } } return best||{}; }
// runways OpenStreetMap has that the tiles don't (a grass strip): any whose line isn't already one of ours
function extraRunways(rws){ const out=[];
  for(const w of A.osm){ if(!w.pts||w.pts.length<2) continue; const pts=w.pts.map(toM); let best=0, p0=pts[0], p1=pts[pts.length-1];
    for(let i=0;i<pts.length;i++) for(let j=i+1;j<pts.length;j++){ const d=hyp(pts[i][0]-pts[j][0],pts[i][1]-pts[j][1]); if(d>best){ best=d; p0=pts[i]; p1=pts[j]; } }
    if(best<120) continue;
    if(rws.some(r=>lineDist(p0,r.A,r.B)<25&&lineDist(p1,r.A,r.B)<25)) continue;
    if(out.some(r=>lineDist(p0,r.A,r.B)<25&&lineDist(p1,r.A,r.B)<25)) continue;
    out.push({ref:w.ref||'',A:p0,B:p1,L:best,osm:true}); }
  return out; }

/* ---------- geometry helpers ---------- */
const feat=(pts,c,kind)=>{ const r=pts.map(toLL); r.push(r[0]); return {type:'Feature',properties:{c,k:kind||''},geometry:{type:'Polygon',coordinates:[r]}}; };
// a polyline as a strip w metres wide: a quad per piece (a little long, so neighbours overlap) and a disc at every bend
function strip(pts,w,c,kind,out){ const h=w/2;
  for(let i=0;i+1<pts.length;i++){ const a=pts[i], b=pts[i+1], L=hyp(b[0]-a[0],b[1]-a[1]); if(L<.05) continue; const u=[(b[0]-a[0])/L,(b[1]-a[1])/L], n=[-u[1],u[0]], e=.15;
    out.push(feat([[a[0]-u[0]*e+n[0]*h,a[1]-u[1]*e+n[1]*h],[b[0]+u[0]*e+n[0]*h,b[1]+u[1]*e+n[1]*h],[b[0]+u[0]*e-n[0]*h,b[1]+u[1]*e-n[1]*h],[a[0]-u[0]*e-n[0]*h,a[1]-u[1]*e-n[1]*h]],c,kind)); }
  if(w>2) for(let i=1;i+1<pts.length;i++){ const d=[]; for(let k=0;k<10;k++){ const t=k/10*Math.PI*2; d.push([pts[i][0]+Math.cos(t)*h,pts[i][1]+Math.sin(t)*h]); } out.push(feat(d,c,kind)); } }

/* ---------- one runway: surface, markings, numbers, light positions ---------- */
function parseRef(ref){ const m=/^\s*(\d{1,2})\s*([LRC]?)\s*\/\s*(\d{1,2})\s*([LRC]?)\s*$/i.exec(ref||''); return m?{n1:+m[1],s1:m[2].toUpperCase(),n2:+m[3],s2:m[4].toUpperCase()}:null; }
const angDiff=(a,b)=>Math.abs(((a-b)%360+540)%360-180);
function runway(r,fills,nums){
  const dx=r.B[0]-r.A[0], dy=r.B[1]-r.A[1], L=r.L, u=[dx/L,dy/L], n=[-u[1],u[0]], enr=enrFor(r);
  const W=+enr.width>3?+enr.width:WIDTHS(L), paved=!/grass|dirt|unpaved|ground|gravel|sand|earth|turf|clay/i.test(enr.surface||''), lit=enr.lit==='no'?false:paved;
  const at=(s,o)=>[r.A[0]+u[0]*s+n[0]*o,r.A[1]+u[1]*s+n[1]*o], rect=(s0,s1,o0,o1)=>[at(s0,o0),at(s1,o0),at(s1,o1),at(s0,o1)];
  const h=W/2, mk=(s0,s1,o0,o1)=>fills.push(feat(rect(s0,s1,o0,o1),COL.mark,'m'));
  fills.push(feat(rect(0,L,-h,h),paved?COL.rwy:COL.grass,'r'));
  const info={ref:r.ref,A:r.A,B:r.B,L,W,u,n,lit,paved,inst:L>=1500};
  if(paved){
    // edge lines (a metre in), a dashed centreline (a stripe, a gap, centred on the runway), threshold bars, aiming-point bars
    const ed=Math.max(.9,W*.03), tl=L>=1500?36:18;
    mk(0,L,h-ed-.3,h-ed); mk(0,L,-h+ed,-h+ed+.3);
    const stripe=L>=1500?36:24, gap=L>=1500?24:16, lead=(L>=1500?66:30)+4;               // keep clear of the numbers and bars
    for(let s=lead;s+stripe<=L-lead+.5;s+=stripe+gap) mk(s,s+stripe,-.45,.45);
    if(L>=1500){ const cnt=Math.max(4,2*Math.round(W/7.2)), usable=W-5.4, pitch=usable/(cnt-1);
      for(const end of [0,1]) for(let i=0;i<cnt;i++){ const o=-usable/2+i*pitch; if(Math.abs(o)<1.2) continue; const sA=end?L-6-30:6, sB=end?L-6:6+30; mk(sA,sB,o-.9,o+.9); }
      const aim=L>=2400?[305,365]:[240,300];
      for(const end of [0,1]) for(const sg of [-1,1]){ const ap=end?[L-aim[1],L-aim[0]]:aim; mk(ap[0],ap[1],sg*(W>=30?6.7:4.4)-1.5,sg*(W>=30?6.7:4.4)+1.5); } }
    // designation numbers, one at each end, upright for a pilot landing that way
    const pr=parseRef(r.ref);
    if(pr){ const brg=((Math.atan2(u[0],u[1])*180/Math.PI)%360+360)%360, aFirst=angDiff(pr.n1*10,brg)<=angDiff(pr.n2*10,brg), hgt=L>=1500?12:9, inset=(L>=1500?46:22)+hgt/2;
      const put=(s,num,suf,rot)=>nums.push({type:'Feature',properties:{t:(num<10?'0':'')+num+(suf?'\n'+suf:''),rot:Math.round(rot),h:hgt},geometry:{type:'Point',coordinates:toLL(at(s,0))}});
      put(inset,aFirst?pr.n1:pr.n2,aFirst?pr.s1:pr.s2,brg); put(L-inset,aFirst?pr.n2:pr.n1,aFirst?pr.s2:pr.s1,brg+180); } }
  return info; }

/* ---------- building: fills + numbers + lights ---------- */
function build(){
  const d=gather(); if(!d){ clear(); return; }
  let rws=remember(mergeRunways(d.segs)); rws=rws.concat(extraRunways(rws)); if(!rws.length&&!d.twy.length&&!d.aprons.length){ clear(); return; }
  const fills=[], nums=[];
  for(const a of d.aprons) fills.push(feat(a.slice(0,-1),COL.apron,'a'));
  const maxL=rws.reduce((m,r)=>Math.max(m,r.L),0), tw=TWY_W(maxL), tinfo=[];
  for(const t of d.twy){ strip(t.pts,tw,COL.twy,'t',fills); tinfo.push({pts:t.pts,w:tw,ref:t.ref}); }
  for(const t of d.twy) strip(t.pts,.3,COL.yel,'y',fills);                                // the yellow centreline
  const infos=rws.map(r=>runway(r,fills,nums));                                           // runways last: they cover where a taxiway crosses
  const AF=window.AIRFIELD, pl=AF?safe('apt signs',()=>AF.plan(infos,tinfo)):null; A.plan=pl; if(pl) for(const q of pl.lines) fills.push(feat(q,COL.yel,'h'));     // hold lines and signs (js/enh/airfield.js)
  const all=fills;
  safe('apt layers',()=>layers());
  safe('apt data',()=>{ map.getSource(SRC).setData({type:'FeatureCollection',features:all}); map.getSource(SRCN).setData({type:'FeatureCollection',features:nums}); });
  A.rws=infos; A.tws=tinfo; A.aps=d.aprons; A.hps=d.helis; A.n=all.length; A.built++;
  safe('apt lights',()=>makeLights(infos,tinfo,d.aprons));
  if(AF) safe('apt field',()=>{ const o0=O.slice(), k0=K.slice(); AF.take({toM:q=>[(q[0]-o0[0])*k0[0],(q[1]-o0[1])*k0[1]],aps:d.aprons,tws:tinfo,fields:d.fields,where:(Math.round(S.lat*20)/20)+','+(Math.round(S.lng*20)/20)});
    A.ps=null; furniture(); });
  safe('apt enrich',()=>enrich(infos));
}
/* the signs and lamp posts within reach; again when the roads near you are known (no post on a road) */
function furniture(){ const AF=window.AIRFIELD; if(!AF||!A.n) return; const here=toM([S.lng,S.lat]), nr=q=>hyp(q.p[0]-here[0],q.p[1]-here[1])<2200, posts=A.appr.filter(nr).filter(q=>{ const l=toLL(q.p); return clearOfRoad(l[0],l[1]); }), k=posts.length+'|'+A.built; if(k===A.ps) return; A.ps=k;
  AF.show({signs:A.plan?A.plan.signs.filter(nr):[],posts:posts.map(q=>({p:q.p,z:q.z,w:q.box?.45:0}))},toLL); }
function clear(){ if(window.AIRFIELD) AIRFIELD.hide(); if(A.n||A.lights){ A.n=0; A.rws=[]; A.tws=[]; for(const id of [SRC,SRCN]){ const s=map.getSource(id); if(s) s.setData({type:'FeatureCollection',features:[]}); } dropLights(); } }

function beforeId(){ const all=map.getStyle().layers; const r=all.find(l=>l['source-layer']==='transportation'||l.source==='roads-smooth'); return r&&map.getLayer(r.id)?r.id:undefined; }
function font(){ let pick=null; for(const l of map.getStyle().layers){ const f=l.layout&&l.layout['text-font']; if(!f) continue; if(!pick) pick=f; if(JSON.stringify(f).includes('Bold')){ pick=f; break; } } return pick||['Noto Sans Bold']; }
function layers(){
  if(map.getSource(SRC)) return;
  map.addSource(SRC,{type:'geojson',data:{type:'FeatureCollection',features:[]},tolerance:0,buffer:16});
  map.addSource(SRCN,{type:'geojson',data:{type:'FeatureCollection',features:[]}});
  const b=beforeId(), k=z=>Math.pow(2,z)/(156543.03*Math.cos(rad(S.lat)))/.72, size=h=>['interpolate',['exponential',2],['zoom'],10,h*k(10),24,h*k(24)];   // pixels per metre of digit height at a zoom
  SCALE.on(()=>{ for(const [id,h] of [[NUM,12],[NUM+'-s',9]]) if(map.getLayer(id)) map.setLayoutProperty(id,'text-size',size(h)); });
  map.addLayer({id:FILL,type:'fill',source:SRC,minzoom:12,paint:{'fill-color':['get','c'],'fill-opacity':1,'fill-antialias':false}},b);
  /* the digits: one layer per height, sized by zoom alone (a size that mixes zoom and a per-feature height drew them ~4x too small) */
  for(const [id,h,flt] of [[NUM,12,['>=',['get','h'],10]],[NUM+'-s',9,['<',['get','h'],10]]])
    map.addLayer({id,type:'symbol',source:SRCN,minzoom:14,filter:flt,layout:{'text-field':['get','t'],'text-font':font(),'text-rotation-alignment':'map','text-pitch-alignment':'map','text-rotate':['get','rot'],
      'text-allow-overlap':true,'text-ignore-placement':true,'text-keep-upright':false,'text-line-height':1.05,
      'text-size':size(h)},paint:{'text-color':COL.mark}},b);
}

/* ---------- Overpass (best effort): real width / surface / lit tags, remembered ---------- */
function enrich(infos){
  if(A.enrBusy||!infos.length||Date.now()<A.enrRetry||typeof ovFetch!=='function') return;
  const lat=S.lat, lng=S.lng, key=(Math.round(lat*20)/20)+','+(Math.round(lng*20)/20);
  if(A.enrAt===key) return;
  try{ const st=JSON.parse(localStorage.getItem('ydApt3')||'null'); if(st&&st.key===key&&Array.isArray(st.list)){ A.enrAt=key; applyEnr(st.list,st.tags); return; } }catch(e){}
  A.enrBusy=true; try{ localStorage.removeItem('ydApt2'); }catch(e){} const at=lat.toFixed(5)+','+lng.toFixed(5);
  ovFetch('[out:json][timeout:25];way["aeroway"="runway"](around:5000,'+at+');out tags geom;(nwr["aeroway"~"^(hangar|terminal)$"](around:4000,'+at+');way["building"~"^(hangar|terminal)$"](around:4000,'+at+');nwr["aeroway"="navigationaid"]["navigationaid"~"als|papi|vasi"](around:5000,'+at+'););out tags center;')
    .then(j=>{ const els=(j&&j.elements)||[], tg=[]; for(const e of els){ const t=e.tags||{}, c=e.center||e; if(t.aeroway==='runway'||c.lat==null) continue; const k=t.aeroway==='navigationaid'?(/als/.test(t.navigationaid)?'als':'papi'):/hangar/.test(t.aeroway||t.building)?'hangar':'terminal'; tg.push({k,c:[+c.lon.toFixed(6),+c.lat.toFixed(6)]}); }
      const list=els.filter(e=>(e.tags||{}).aeroway==='runway').map(e=>{ const g=(e.geometry||[]).map(q=>[+q.lon.toFixed(6),+q.lat.toFixed(6)]), t=e.tags||{}, mid=g.length?g[Math.floor(g.length/2)]:null;
        return {ref:t.ref||'',width:parseFloat(t.width)||0,surface:t.surface||'',lit:t.lit||'',c:mid,pts:g.length>2?[g[0],g[g.length-1]]:g}; });
      A.enrAt=key; try{ localStorage.setItem('ydApt2',JSON.stringify({key,list,tags:tg})); }catch(e){} applyEnr(list,tg); })
    .catch(e=>{ A.enrRetry=Date.now()+180000; })
    .finally(()=>{ A.enrBusy=false; });
}
function applyEnr(list,tg){ let more=false; tg=tg||[]; if(window.AIRFIELD&&tg.length){ AIRFIELD.tags(tg.filter(t=>t.k==='hangar'||t.k==='terminal')); A.nav=tg.filter(t=>t.k==='als'||t.k==='papi'); more=true; } const have=new Set(A.osm.map(w=>norm(w.ref)+'@'+(w.c?w.c[0].toFixed(3)+','+w.c[1].toFixed(3):''))); let ch=false;
  for(const w of list){ const k=norm(w.ref)+'@'+(w.c?w.c[0].toFixed(3)+','+w.c[1].toFixed(3):''); if(have.has(k)) continue; have.add(k); A.osm.push(w); ch=true; }
  if(ch||more){ A.sig=''; A.at=null; } }                                                     // build again with the new tags

/* ---------- night lights (car layer, one draw call per kind) ---------- */
const NL={rw:null,tw:null,bc:null,tower:null,o:null,on:false,bcT:0,bcG:false,beacon:null,pos:null};
function glowTex(){ if(NL.tex) return NL.tex; const c=document.createElement('canvas'); c.width=c.height=64; const x=c.getContext('2d'), g=x.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(.14,'rgba(255,255,255,.92)'); g.addColorStop(.4,'rgba(255,255,255,.3)'); g.addColorStop(1,'rgba(255,255,255,0)'); x.fillStyle=g; x.fillRect(0,0,64,64); return NL.tex=new THREE.CanvasTexture(c); }
function pointsObj(){ const o=new THREE.Points(new THREE.BufferGeometry(),new THREE.PointsMaterial({map:glowTex(),vertexColors:true,size:1,sizeAttenuation:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,color:0xffffff}));
  o.frustumCulled=false; o.renderOrder=5; o.visible=false; scene.add(o); return o; }
function setPts(o,list,e0){ const pos=[], col=[], base=[S.lng*MLNG,S.lat*MLAT]; NL.o=base;
  for(const q of list){ let el=0; if(terrainOn){ try{ el=(map.queryTerrainElevation(toLL(q.p))||0)+e0; }catch(e){} }
    const ll=toLL(q.p); pos.push(ll[0]*MLNG-base[0],(q.z||.4)+el,-(ll[1]*MLAT-base[1])); const k=q.c; col.push((k>>16&255)/255,(k>>8&255)/255,(k&255)/255); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  o.geometry.dispose(); o.geometry=g; }
function makeLights(rws,tws,aprons){
  if(typeof THREE==='undefined'||typeof scene==='undefined') return;
  const R=2800, rl=[], tl=[], e0=terrainOn?(map.transform.elevation||0):0, inR=(p,pad)=>rws.some(r=>{ const s=(p[0]-r.A[0])*r.u[0]+(p[1]-r.A[1])*r.u[1], o=(p[0]-r.A[0])*r.n[0]+(p[1]-r.A[1])*r.n[1]; return s>-pad&&s<r.L+pad&&Math.abs(o)<r.W/2+pad; });
  const here=toM([S.lng,S.lat]), nearP=p=>hyp(p[0]-here[0],p[1]-here[1])<R;
  for(const r of rws){ if(!r.lit) continue; const at=(s,o)=>[r.A[0]+r.u[0]*s+r.n[0]*o,r.A[1]+r.u[1]*s+r.n[1]*o], mid=at(r.L/2,0); if(hyp(mid[0]-here[0],mid[1]-here[1])>R+r.L/2) continue;
    const eo=r.W/2+1.5;
    for(let s=0;s<=r.L+.1;s+=60){ const amb=r.inst&&(s<600||s>r.L-600), c=amb?0xffc04a:0xfff6e0; for(const sg of [-1,1]) rl.push({p:at(Math.min(s,r.L),sg*eo),c,z:.5}); }
    for(const end of [0,1]){ const s=end?r.L+.6:-.6, cnt=Math.max(6,Math.round(r.W/3.2)); for(let i=0;i<cnt;i++){ const o=-r.W/2+(i+.5)*r.W/cnt; rl.push({p:at(s,o),c:i%2?0xff2a20:0x25ff58,z:.5}); } } }
  /* approach lights and the four red-white lights beside the runway: where the map has them, else at both ends of a long lit runway */
  A.appr=[]; const fl=[], AF=window.AIRFIELD; if(AF) for(const r of rws){ if(!r.lit||r.L<900) continue; const nav=(k,q)=>A.nav.filter(t=>t.k===k&&(!q||(p=>hyp(p[0]-q[0],p[1]-q[1])<900)(toM(t.c)))).length;
    for(const end of [0,1]){ const e=end?r.B:r.A; if(!nearP(e)) continue; const pp=nav('papi')?nav('papi',e):r.L>=1200, al=nav('als')?nav('als',e):r.inst;
      if(pp) for(const q of AF.papi(r,end)){ rl.push(q); A.appr.push({p:q.p,z:q.z,box:1}); }
      if(al){ const a=AF.als(r,end); for(const q of a.lights.concat(a.flash)) A.appr.push(q); rl.push(...a.lights); a.flash.forEach((q,i)=>fl.push(Object.assign({i},q))); } } }
  for(const t of tws){ const h=t.w/2+.7; let carry=0;
    for(let i=0;i+1<t.pts.length;i++){ const a=t.pts[i], b=t.pts[i+1], L=hyp(b[0]-a[0],b[1]-a[1]); if(L<.1) continue; const u=[(b[0]-a[0])/L,(b[1]-a[1])/L], n=[-u[1],u[0]];
      for(let s=carry;s<=L;s+=25){ const m=[a[0]+u[0]*s,a[1]+u[1]*s]; if(!nearP(m)||inR(m,4)) continue; for(const sg of [-1,1]) tl.push({p:[m[0]+n[0]*h*sg,m[1]+n[1]*h*sg],c:0x4a7cff,z:.35}); carry=s+25-L; } carry=Math.max(0,carry); } }
  if(!NL.rw){ NL.rw=pointsObj(); NL.tw=pointsObj(); NL.bc=pointsObj(); NL.fl=pointsObj(); }
  setPts(NL.fl,fl,e0); NL.fi=fl.map(q=>q.i); NL.ft=0; NL.fk=-1;
  setPts(NL.rw,rl,e0); setPts(NL.tw,tl,e0);
  // the beacon: on a mast beside the apron (or 150 m off the middle of the first runway), alternating white and green
  let bp=null; if(aprons.length){ const a=aprons.reduce((m,r)=>r.length>m.length?r:m,aprons[0]); let cx=0,cy=0; for(const q of a){ cx+=q[0]/a.length; cy+=q[1]/a.length; } bp=[cx,cy]; }
  else if(rws.length){ const r=rws[0]; bp=[(r.A[0]+r.B[0])/2+r.n[0]*150,(r.A[1]+r.B[1])/2+r.n[1]*150]; }
  NL.beacon=bp&&hyp(bp[0]-here[0],bp[1]-here[1])<R+2000?bp:null; NL.bcG=false; NL.bcT=0;
  if(NL.beacon) setPts(NL.bc,[{p:NL.beacon,c:0xffffff,z:14}],e0); else setPts(NL.bc,[],e0);
  if(NL.tower){ scene.remove(NL.tower); NL.tower.geometry.dispose(); NL.tower=null; }
  NL.n=rl.length+tl.length; A.lights={rl:rl.length,tl:tl.length,beacon:!!NL.beacon}; NL.dirty=true; }
function dropLights(){ for(const k of ['rw','tw','bc','fl']) if(NL[k]){ NL[k].geometry.dispose(); NL[k].geometry=new THREE.BufferGeometry(); } NL.n=0; A.lights=null; }
const isNight=()=>{ const a=YD.AT; return !!(a&&a.k>.55); };
FRAME_HOOKS.push(function airportLights(dt){
  if(!NL.rw) return false;
  const want=isNight()&&NL.n>0&&!flying()&&!(window.WALK&&WALK.inside&&WALK.inside.rec);
  let changed=!!NL.dirty; NL.dirty=false;
  if(want!==NL.on){ NL.on=want; for(const k of ['rw','tw','bc','fl']) NL[k].visible=want; changed=true; }
  if(!want) return changed;
  const px=S.lng*MLNG, py=S.lat*MLAT, m=mpp(S.lat,S.zoom), b=rad(S.camB), sb=Math.sin(b), cb=Math.cos(b), e=terrainOn?(map.transform.elevation||0):0, dx=NL.o[0]-px, dy=NL.o[1]-py, per=1/m/Math.tan(rad(camera.fov)/2);
  const sizes={rw:2.7,tw:1.7,bc:7,fl:5};
  for(const k of ['rw','tw','bc','fl']){ const o=NL[k]; o.position.set((dx*cb-dy*sb)/m,-e/m,-(dx*sb+dy*cb)/m); o.rotation.set(0,b,0); o.scale.setScalar(1/m); o.material.size=per*sizes[k]; }
  NL.bcT+=dt||.016; if(NL.bcT>1.2){ NL.bcT=0; NL.bcG=!NL.bcG; const c=NL.bc.geometry.attributes.color; if(c&&c.count){ c.setXYZ(0,NL.bcG?.15:1,1,NL.bcG?.35:1); c.needsUpdate=true; } changed=true; }
  /* the flashers run toward the runway, one after the other, a little over once a second; steady with calm motion on (js/enh/comfort.js) */
  if(NL.fi&&NL.fi.length){ NL.ft=(NL.ft+(dt||.016))%1.3; const k=window.CALM?9:Math.floor(NL.ft/.09); if(k!==NL.fk){ NL.fk=k; const c=NL.fl.geometry.attributes.position; if(c&&c.count){ if(!NL.fy||NL.fy.length!==c.count||NL.fg!==NL.fl.geometry){ NL.fg=NL.fl.geometry; NL.fy=NL.fi.map((_,j)=>c.getY(j)); } NL.fi.forEach((i,j)=>c.setY(j,window.CALM||i===k?NL.fy[j]:-1e7)); c.needsUpdate=true; changed=true; } } }   /* off = out of sight: a black glow would darken the ground */
  return changed; });
/* no lamp post on a road that crosses under the approach */
function clearOfRoad(lng,lat){ const G=typeof roadGeo==='undefined'?null:roadGeo; if(!G||!G.segs) return true; const x=(lng-G.lng)*111320*Math.cos(rad(G.lat)), y=(lat-G.lat)*111320;
  return !G.segs.some(g=>{ const dx=g[2]-g[0], dy=g[3]-g[1], t=Math.max(0,Math.min(1,((x-g[0])*dx+(y-g[1])*dy)/(dx*dx+dy*dy||1))); return hyp(g[0]+dx*t-x,g[1]+dy*t-y)<9; }); }

/* ---------- the tick: look again when new tiles arrive or you've moved on ---------- */
/* has the map loaded more airport data? Counts the features and the tiles they come from (without decoding any geometry) */
function sigNow(){ let fs=[]; try{ fs=map.querySourceFeatures(bSrc,{sourceLayer:'aeroway'}); }catch(e){ return ''; } const t=new Set(); for(const f of fs) if(f.tile) t.add(f.tile.z+'/'+f.tile.x+'/'+f.tile.y); return fs.length+':'+t.size; }
onTick(3000,function airportTick(){
  if(!styleReady) return;
  const moved=A.at?meters(A.at[1],A.at[0],S.lat,S.lng):1e9, sg=sigNow();
  if(sg==='0:0'||sg===''){ if(A.n) { O=[S.lng,S.lat]; K=[111320*Math.cos(rad(S.lat)),111320]; clear(); } A.sig=sg; return; }
  if(sg===A.sig&&moved<1200){ if(A.appr.length&&typeof roadGeo!=='undefined'&&roadGeo.t!==A.rt){ A.rt=roadGeo.t; safe('apt posts',furniture); } return; }
  A.sig=sg; A.at=[S.lng,S.lat]; O=[S.lng,S.lat]; K=[111320*Math.cos(rad(S.lat)),111320]; safe('airports',build); });
SCALE.on(r=>{ if(NL.o) NL.o[0]*=r; });
window.AIRPORTS={state:A,rebuild:()=>{ A.sig=''; A.at=null; },lights:NL};
})();
