/* Traffic: simple AI cars on the real road network around you.
   - Roads come from the map tiles already loaded (no extra downloads). One-way streets are respected.
   - Drivers keep to the right: on two-way roads they drive in the right-hand half, in the middle of their lane. One-way roads
     with a painted lane line have two lanes: a car picks one and stays in it, never on the line (laned() below).
   - They follow the road shape, choose turns at real intersections (mostly straight on), slow for turns, keep a gap
     to the car ahead (and to you), stop at stop signs, and stop for red lights (same light cycle the signs show).
   - Drawn in the car layer; a car is hidden while a building stands between it and the camera.
   Battery saver: fewer cars and fewer checks. Toggle in Settings (saved on this device). */
(()=>{
'use strict';
const {safe,onReady,onTick}=YD;

const CLASS_SPEED={motorway:65,trunk:55,primary:45,secondary:40,tertiary:35,minor:30};   // mph: the same typical limits the speed sign shows when a road has none posted (signs.js)
const CLASS_WIDTH={motorway:14,trunk:12,primary:12,secondary:10,tertiary:10,minor:8};    // metres, same as roads.js
const TWO={motorway:1,trunk:1,primary:1,secondary:1};                                    // one-way roads of these kinds have a dashed line down the middle (roads.js mk-lane): two lanes
const PAINT=[0xf1f3f5,0x1f2328,0xaab2bb,0x6b7280,0xb91c1c,0x1d4ed8,0x1e3a8a,0x14532d,0xd6c7a1,0x7c2d12,0x0f766e];
const T={on:true,nodes:null,grid:null,segs:[],builtAt:null,builtT:0,tilesDirty:true,agents:[],group:null,parts:null,moved:false};
try{ T.on=localStorage.getItem('ydTraffic')!=='0'; }catch(e){}
/* Traffic follows the time of day on the game's clock (AT.now: real time, or ?hour=): busiest at the morning and evening rush, thin in the small hours, lighter at weekends; the old count is the rush-hour peak. ydTrafficTime=0 turns it off. */
const BUSY_HR=[.2,.15,.12,.12,.2,.4,.7,1,1,.8,.7,.75,.85,.8,.75,.85,1,1,.85,.7,.55,.45,.35,.28];
function busy(){ try{ if(localStorage.getItem('ydTrafficTime')==='0') return 1; const d=window.AT&&AT.now?AT.now():new Date(), h=d.getHours(), we=d.getDay()%6===0; let f=BUSY_HR[h]; if(we) f=Math.min(f,.4+f*.3); return f; }catch(e){ return 1; } }
let busyF=1, busyT=0;
const DENS={light:.5,normal:1,busy:1.8};                           // ⚙️ Driving > Traffic (ydTrafLvl): on top of what the graphics level allows and the time of day
try{ T.lvl=localStorage.getItem('ydTrafLvl')||'normal'; }catch(e){} if(!DENS[T.lvl]) T.lvl='normal';
const MAXCARS=()=>{ const now=performance.now(); if(now-busyT>5000){ busyT=now; busyF=busy(); } const n=[5,12,20][gfx('traf')]*(DENS[T.lvl]||1); return Math.max(2,Math.round(n*busyF)); };
const mph2w=m=>m/2.237*SPEEDUP;                                   // mph on the speedo -> world metres per second
const BB=()=>6*SPEEDUP, ACCF=()=>4.2*SPEEDUP;                     // planning braking / acceleration, world m/s^2 (SPEEDUP can change: cockpit real speed)

/* ---------- road graph from the vector tiles ---------- */
// vertices shared by two roads (intersections) or two tiles (tile seams) are merged when within 0.9 m
const build=()=>YD.drain(buildJob());                              /* at once (the benchmark) */
function* buildJob(){
  T.tilesDirty=false; const at=[S.lng,S.lat]; let nf=0;
  const nodes=[], grid=new Map(), segs=[], seen=new Set();
  const cell=(x,y)=>Math.floor(x)+','+Math.floor(y);
  const node=(x,y)=>{ const cx=Math.floor(x), cy=Math.floor(y);
    for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++){ const a=grid.get((cx+i)+','+(cy+j)); if(a) for(const n of a) if(Math.abs(n.x-x)<.9&&Math.abs(n.y-y)<.9) return n; }
    const n={x,y,out:[],deg:0,sig:null,stop:false,id:nodes.length}; nodes.push(n); const k=cell(x,y); let a=grid.get(k); if(!a) grid.set(k,a=[]); a.push(n); return n; };
  let feats=[]; try{ feats=map.querySourceFeatures(bSrc,{sourceLayer:'transportation'}); }catch(e){ return false; }
  /* only the most detailed copy of each road (owner 2026-11-30: "cars appear to be driving next to the roads sometimes, especially
     around curves... and the cars frequently just get smaller and vanish"): the loaded tiles include less detailed parents of
     the ones in view, where a winding street is a few long straight chords (130-240 m pieces measured 50-70 m off the drawn
     road). Both copies went into the graph, so cars drove the chords beside the road, and a chord's end that joins nothing
     looked like the road ending: the car shrank away. A tile is left out wherever one of its children is loaded, as
     js/enh/smooth.js does for the drawn roads. */
  { const key=f=>{ const t=f.tile||{z:f._z,x:f._x,y:f._y}; return t&&t.z!=null?t:null; }, kid=new Set();
    for(const f of feats){ const t=key(f); if(t) for(let z=t.z-1,x=t.x>>1,y=t.y>>1;z>=0;z--,x>>=1,y>>=1) kid.add(z+'/'+x+'/'+y); }
    yield; if(kid.size) feats=feats.filter(f=>{ const t=key(f); return !t||!kid.has(t.z+'/'+t.x+'/'+t.y); }); }
  const cx=at[0]*MLNG, cy=at[1]*MLAT, R=1600; yield;
  for(const f of feats){ if(++nf%40===0) yield;
    const p=f.properties||{}, cls=p.class; if(!CLASS_SPEED[cls]) continue;
    const g=f.geometry, lines=!g?[]:g.type==='LineString'?[g.coordinates]:g.type==='MultiLineString'?g.coordinates:[];
    const ow=+p.oneway||0, ramp=+p.ramp===1, w=ramp?6:CLASS_WIDTH[cls], mph=ramp?35:CLASS_SPEED[cls];
    for(const ln of lines){ let prev=null;
      for(const c of ln){ const x=c[0]*MLNG, y=c[1]*MLAT;
        if(Math.abs(x-cx)>R||Math.abs(y-cy)>R){ prev=null; continue; }
        const n=node(x,y);
        if(prev&&prev!==n){
          const key=prev.id<n.id?prev.id+'-'+n.id:n.id+'-'+prev.id;
          if(!seen.has(key)){ seen.add(key); prev.deg++; n.deg++;
            const add=(a,b)=>{ const dx=b.x-a.x, dy=b.y-a.y, L=Math.hypot(dx,dy); if(L<.3) return;
              const s={a,b,len:L,ux:dx/L,uy:dy/L,off:ramp&&ow?0:cls==='minor'?w*.3:w/4,two:!!(ow&&!ramp&&TWO[cls]),v:mph2w(mph),mph,est:mph,cls,stop:false,sig:null}; if(p.brunnel) s.lv=p.brunnel; a.out.push(s); segs.push(s); };
            if(ow>=0) add(prev,n); if(ow<=0) add(n,prev); } }
        prev=n; } } }
  yield; yield* joinCrossings(nodes,grid,segs); yield; yield* joinDeadEnds(nodes,grid,segs); yield; yield* tightHalves(segs); yield;
  T.nodes=nodes; T.grid=grid; T.segs=segs; T.builtAt=at; T.builtT=performance.now();
  markControls(); resnap(); return segs.length>0;
}
/* two streets that cross on the level but share no point in the (simplified) tiles, joined where they cross (2026-12-21: cars from the two
   drove straight through each other there, 25 places round one spot in Oswego). Bridges, tunnels and motorways are left alone. Within 2 m
   of an end the crossing uses that end's point. A point that lies on another road's line joins it too, and where that leaves two copies of
   one piece (overlapping tile edges made tiny loops: cars went in, swung round and met the car behind) one is dropped. */
function* joinCrossings(nodes,grid,segs){
  const C=60, cells=new Map(), E=new Map(); let n=0;
  for(const s of segs){ if(s.lv||s.cls==='motorway') continue; const k=s.a.id<s.b.id?s.a.id+'-'+s.b.id:s.b.id+'-'+s.a.id; let e=E.get(k); if(e){ e.all.push(s); continue; }
    e={s,all:[s],cuts:[]}; E.set(k,e); const x0=Math.floor(Math.min(s.a.x,s.b.x)/C), x1=Math.floor(Math.max(s.a.x,s.b.x)/C), y0=Math.floor(Math.min(s.a.y,s.b.y)/C), y1=Math.floor(Math.max(s.a.y,s.b.y)/C);
    for(let i=x0;i<=x1;i++) for(let j=y0;j<=y1;j++){ const c=i+','+j, L=cells.get(c); if(L) L.push(e); else cells.set(c,[e]); }
    if(++n%200===0) yield; }
  const done=new Set(); let found=0;
  for(const L of cells.values()){ if(++n%12===0) yield;
    for(let i=0;i<L.length;i++) for(let j=i+1;j<L.length;j++){ const s=L[i].s, t=L[j].s; if(s.a===t.a||s.a===t.b||s.b===t.a||s.b===t.b) continue;
      const d=s.ux*t.uy-s.uy*t.ux; if(Math.abs(d)<.26) continue;                      // under 15 degrees: running alongside
      const rx=t.a.x-s.a.x, ry=t.a.y-s.a.y, u=(rx*t.uy-ry*t.ux)/d, v=(rx*s.uy-ry*s.ux)/d; if(u<0||v<0||u>s.len||v>t.len) continue;
      const key=s.a.id+'-'+s.b.id+'x'+t.a.id+'-'+t.b.id; if(done.has(key)) continue; done.add(key);
      const su=u<2?s.a:s.len-u<2?s.b:null, sv=v<2?t.a:t.len-v<2?t.b:null; if(su&&sv) continue;
      let m=su||sv; if(!m){ const x=s.a.x+s.ux*u, y=s.a.y+s.uy*u; m={x,y,out:[],deg:0,sig:null,stop:false,id:nodes.length}; nodes.push(m); const k=Math.floor(x)+','+Math.floor(y), a=grid.get(k); if(a) a.push(m); else grid.set(k,[m]); }
      if(!su) L[i].cuts.push([u,m]); if(!sv) L[j].cuts.push([v,m]); found++; } }
  yield;
  { const flat=new Set(); for(const e of E.values()){ flat.add(e.s.a); flat.add(e.s.b); } let q=0;
    for(const m of flat){ if(++q%250===0) yield; for(const e of cells.get(Math.floor(m.x/C)+','+Math.floor(m.y/C))||[]){ const s=e.s; if(s.a===m||s.b===m) continue;
      const dx=m.x-s.a.x, dy=m.y-s.a.y, u=dx*s.ux+dy*s.uy; if(u<.5||u>s.len-.5||Math.abs(dx*s.uy-dy*s.ux)>.8) continue; e.cuts.push([u,m]); found++; } } }
  if(!found) return 0; const gone=new Set(), have=new Set(); for(const e of E.values()) if(!e.cuts.length) for(const o of e.all) have.add(o.a.id+'>'+o.b.id);
  for(const e of E.values()){ if(!e.cuts.length) continue; e.cuts.sort((p,q)=>p[0]-q[0]);
    const ch=[e.s.a]; for(const [,m] of e.cuts) if(!ch.includes(m)&&m!==e.s.b) ch.push(m); ch.push(e.s.b);
    for(const o of e.all){ gone.add(o); o.a.out=o.a.out.filter(q=>q!==o); const c=o.a===e.s.a?ch:ch.slice().reverse();
      for(let i=1;i<c.length;i++){ const a=c[i-1], b=c[i], hk=a.id+'>'+b.id; if(have.has(hk)) continue; have.add(hk); const dx=b.x-a.x, dy=b.y-a.y, len=Math.hypot(dx,dy)||1e-6, s={a,b,len,ux:dx/len,uy:dy/len,off:o.off,two:o.two,v:o.v,mph:o.mph,est:o.est,cls:o.cls,stop:false,sig:null}; a.out.push(s); segs.push(s); } } }
  let w=0; for(const s of segs) if(!gone.has(s)) segs[w++]=s; segs.length=w;
  for(const m of nodes) m.deg=0; const und=new Set(); for(const s of segs){ const k=s.a.id<s.b.id?s.a.id+'-'+s.b.id:s.b.id+'-'+s.a.id; if(und.has(k)) continue; und.add(k); s.a.deg++; s.b.deg++; }
  return found; }
/* side streets that end on another road's line, joined to it (owner 2026-12-01: "they frequently run into an intersection and then
   just turn around and go back the way they came"): the tiles are simplified, so a side street's last point often lands on the
   main road's line where the main road has no point of its own. The two never shared a node, the side street looked like a dead
   end, and cars on it drove to the junction and turned round (nextSeg's cul-de-sac U-turn). Of 147 dead ends round Heartland Dr,
   80 were within 3 m of another road. A way's dead end that lies within 4 m of another road's piece (not running alongside it)
   now joins it: within 1 m the main piece is split at the end itself, farther it is split under the end and a short link joins
   them, in the directions the way allows. Real cul-de-sacs (nothing within 4 m) are left alone. */
function* joinDeadEnds(nodes,grid,segs){
  const lenOf=(s)=>{ const dx=s.b.x-s.a.x, dy=s.b.y-s.a.y, L=Math.hypot(dx,dy)||1e-6; s.len=L; s.ux=dx/L; s.uy=dy/L; };
  const mk=(a,b,t)=>{ const s={a,b,len:0,ux:0,uy:0,off:t.off,two:t.two,v:t.v,mph:t.mph,est:t.est,cls:t.cls,stop:false,sig:null}; lenOf(s); a.out.push(s); segs.push(s); return s; };
  const drop=(s)=>{ const i=segs.indexOf(s); if(i>=0) segs.splice(i,1); const j=s.a.out.indexOf(s); if(j>=0) s.a.out.splice(j,1); };
  const nodeAt=(x,y)=>{ const n={x,y,out:[],deg:0,sig:null,stop:false,id:nodes.length}; nodes.push(n); const k=Math.floor(x)+','+Math.floor(y); let a=grid.get(k); if(!a) grid.set(k,a=[]); a.push(n); return n; };
  const ends=nodes.filter(n=>n.deg===1); let joined=0, ne=0;
  for(const n of ends){ if(++ne%6===0) yield;
    const own=n.out[0]||segs.find(x=>x.b===n); if(!own) continue;
    const inc=segs.find(x=>x.b===n), hasOut=n.out.length>0, hasIn=!!inc;
    const ox=n.out[0]?n.out[0].ux:-inc.ux, oy=n.out[0]?n.out[0].uy:-inc.uy;          // which way the street runs from its end
    let best=null, bd=4;
    for(const s of segs){ if(s.a===n||s.b===n) continue;
      if(Math.abs(s.a.x-n.x)>s.len+6&&Math.abs(s.b.x-n.x)>s.len+6) continue;
      const dx=n.x-s.a.x, dy=n.y-s.a.y, t=Math.max(0,Math.min(s.len,dx*s.ux+dy*s.uy)), d=Math.hypot(dx-s.ux*t,dy-s.uy*t);
      if(d>=bd||(Math.abs(ox*s.ux+oy*s.uy)>.9&&d>=1)) continue;                      // not running alongside it (right on it, in line: the same road carrying on)
      bd=d; best={s,t}; }
    if(!best) continue;
    const {s,t}=best, A=s.a, B=s.b; let m=null;
    if(t<2||s.len-t<2){ m=t<s.len/2?A:B; if(m===n) continue; }                       // at its end: join that node
    else{
      const twin=segs.find(x=>x.a===B&&x.b===A), px=A.x+s.ux*t, py=A.y+s.uy*t;
      m=bd<1?n:nodeAt(px,py);
      if(bd<1){ n.x=px; n.y=py; for(const x of segs) if(x.a===n||x.b===n) lenOf(x); }   // within a metre: the end sits on the road
      const pieces=[[s,A,B]]; if(twin) pieces.push([twin,B,A]);
      for(const [o,from,to] of pieces){ drop(o); mk(from,m,o); mk(m,to,o); }
      m.deg+=2; }
    if(m!==n){                                                                       // link the end to the node on the road
      const tmpl=own; if(hasIn) mk(n,m,tmpl); if(hasOut) mk(m,n,tmpl); m.deg++; n.deg++; }
    joined++; }
  return joined; }
/* a divided road whose halves run close together has no room for an inner lane: it lay in the middle of the whole road, 1 m from the oncoming
   one (jjcodesnow 2026-12-26: "they are still in the middle"). There everybody keeps to the outer lane. */
function* tightHalves(segs){ const C=80, cells=new Map(), one=segs.filter(s=>s.two); let n=0;
  const box=(s,m,f)=>{ for(let i=Math.floor((Math.min(s.a.x,s.b.x)-m)/C);i<=Math.floor((Math.max(s.a.x,s.b.x)+m)/C);i++) for(let j=Math.floor((Math.min(s.a.y,s.b.y)-m)/C);j<=Math.floor((Math.max(s.a.y,s.b.y)+m)/C);j++) f(i+','+j); };
  for(const s of one){ box(s,0,k=>{ const L=cells.get(k); if(L) L.push(s); else cells.set(k,[s]); }); if(++n%200===0) yield; }
  for(const s of one){ if(++n%60===0) yield; const room=2*s.off+5, near=new Set(); box(s,room,k=>{ for(const o of cells.get(k)||[]) if(o.ux*s.ux+o.uy*s.uy<-.8) near.add(o); });
    const N=Math.max(2,Math.ceil(s.len/25));
    for(const o of near){ for(let i=0;i<=N&&s.two;i++){ const x=s.a.x+s.ux*s.len*i/N-o.a.x, y=s.a.y+s.uy*s.len*i/N-o.a.y, u=x*o.ux+y*o.uy; if(u>-2&&u<o.len+2&&Math.abs(x*o.uy-y*o.ux)<room) s.two=false; } if(!s.two) break; } } }
/* after a rebuild every car carries on along the NEW roads (owner 2026-11-30): it kept the old pieces it was given and drove
   them out, and a piece from a rough tile (a long chord across a bend) took it beside the road for up to ~300 m, then ended
   where nothing joins it (it shrank away). Each car is moved onto the nearest new piece going its way (lane line within 20 m);
   the position eases over (drive() softens it), so a car that was off the road slides back onto it. None found: it keeps
   its old way (rare: a road that really changed). */
function resnap(){ if(!T.agents.length||!T.segs.length) return;
  for(const a of T.agents){ if(!a.path||!a.path.length) continue;
    const hx=Math.sin(a.hd), hy=Math.cos(a.hd), sd=SIDE(); let best=null, bd=20, bt=0;
    for(const g of T.segs) for(const s of g.two?[g,inner(g)]:[g]){ if(s.ux*hx+s.uy*hy<.6) continue;
      const mx=(s.a.x+s.b.x)/2, my=(s.a.y+s.b.y)/2; if(Math.abs(mx-a.px)>s.len/2+25||Math.abs(my-a.py)>s.len/2+25) continue;
      const o=s.off*sd, lx=s.a.x+s.uy*o, ly=s.a.y-s.ux*o, t=Math.max(0,Math.min(s.len,(a.px-lx)*s.ux+(a.py-ly)*s.uy)), d=Math.hypot(lx+s.ux*t-a.px,ly+s.uy*t-a.py);
      if(d<bd){ bd=d; best=s; bt=t; } }
    if(best&&best!==a.path[0]){ a.path=[best]; a.s=bt; a.prev=null; a.stopDone=null; a.yN=null; a.inN=null; a.jn=null; a.jHeld=null; a.nar=1e9; } } }
/* the east-west scale changed (js/scale.js): the streets and cars stay where they are, in the new metres */
function newScale(r){ if(YD.cancel('traffic roads')) T.tilesDirty=true; for(const k in HALFC) delete HALFC[k];
  const g=new Map(); for(const n of T.nodes||[]){ n.x*=r; const k=Math.floor(n.x)+','+Math.floor(n.y), a=g.get(k); if(a) a.push(n); else g.set(k,[n]); } if(T.nodes) T.grid=g;
  for(const q of T.agents){ const s=q.path&&q.path[0]; if(s) q.s*=(Math.hypot(s.b.x-s.a.x,s.b.y-s.a.y)||1e-6)/s.len; }   /* as far along its street as it was: one waiting at a corner stood in the crossing */
  for(const s of T.segs||[]){ const dx=s.b.x-s.a.x, dy=s.b.y-s.a.y, L=Math.hypot(dx,dy)||1e-6; s.len=L; s.ux=dx/L; s.uy=dy/L; s._cn=s._jw=null; if(s._in) s._in._cn=s._in._jw=null; }
  for(const c of T.controls||[]) c.x*=r; for(const a of T.agents){ if(a.px!=null) a.px*=r; a.pass=null; }
  if(OCC.o) OCC.o[0]*=r; OCC.job=null; OCC.dirty=true; }
SCALE.on(newScale);
function nearNode(x,y,r){ if(!T.grid) return null; const cx=Math.floor(x), cy=Math.floor(y), k=Math.ceil(r); let best=null, bd=r;
  for(let i=-k;i<=k;i++) for(let j=-k;j<=k;j++){ const a=T.grid.get((cx+i)+','+(cy+j)); if(a) for(const n of a){ const d=Math.hypot(n.x-x,n.y-y); if(d<bd){ bd=d; best=n; } } }
  return best; }
/* stop signs and traffic lights, per approach (owner 2026-12-01: "stop signs in weird places and sometimes facing the wrong way... how are
   you determining where to put them?"). signs.js reads OpenStreetMap's stop / signal points (they sit on the approach road a few metres
   before a junction, or on the junction itself), and each is matched to the road graph here:
   - a point on a road piece belongs to the junction it leads to (walking on through bends, up to 45 m, in whichever direction gets there
     first): that approach gets the control, at its own stop line. A point on a junction node itself: a stop there goes to the minor
     approaches (or every approach where the roads are alike), a signal to every approach. A signal within 18 m of other junctions
     (a divided road) lights all of them.
   - each controlled approach has its own sign, standing 2 m beyond the road's drawn edge on the driver's right, 6 m short of the
     junction (signals: on the far right corner), facing back along the approach toward the oncoming driver (fx, fy);
   - lights: the two crossing axes get opposite phases (axis by compass direction, flipped per ~60 m cell like the old icons), and the
     phase belongs to the approach, not the junction, so cross traffic no longer stops and goes together;
   - points that match no junction (a stop at a parking-lot exit, a crosswalk signal) go back to signs.js's old placement (T.unmatched).
   Cars read s.stop / s.sig on the approach piece; signs read T.controls. */
const RANK={motorway:6,trunk:5,primary:4,secondary:3,tertiary:2,minor:1};
const HALFLAYER={motorway:'road_motorway',trunk:'road_trunk_primary',primary:'road_trunk_primary',secondary:'road_secondary_tertiary',tertiary:'road_secondary_tertiary',minor:'road_minor'}, HALFC={};
function halfOf(cls){ if(cls in HALFC) return HALFC[cls]; let h=null;                       // the road as drawn (style width at zoom 24, real metres)
  try{ const e=map.getPaintProperty(HALFLAYER[cls]||'road_minor','line-width'); if(Array.isArray(e)) for(let i=3;i+1<e.length;i+=2) if(e[i]===24) h=e[i+1]*40075016.7*Math.cos(S.lat*Math.PI/180)/(512*Math.pow(2,24))/2; }catch(_){}
  if(!(h>1)) h=(CLASS_WIDTH[cls]||8)/2; return HALFC[cls]=h; }
function toJunction(s,t,max){ let d=s.len-t, cur=s;                                      // on piece s, t m along it: the junction ahead, and the piece that arrives at it
  for(let hops=0;hops<12;hops++){ const b=cur.b; if(b.deg>=3) return {J:b,last:cur,d}; if(d>max) return null;
    const nx=b.out.find(o=>Math.hypot(o.b.x-cur.a.x,o.b.y-cur.a.y)>.9); if(!nx) return null; cur=nx; d+=cur.len; }
  return null; }
function markControls(){
  const OX=YD.OX; if(!OX||!T.segs.length) return;
  postedLimits(OX);
  const sd=SIDE(), ctl=[], un={stops:[],sigs:[]}, done=new Set(), sigJ=new Map();
  for(const n of T.nodes){ n.sig=null; n.stop=false; n.inn=[]; } for(const s of T.segs){ s.stop=false; s.sig=null; s.b.inn.push(s); }
  const J=T.nodes.filter(n=>n.deg>=3);
  const jNear=(x,y,r)=>J.filter(n=>Math.abs(n.x-x)<=r&&Math.abs(n.y-y)<=r&&Math.hypot(n.x-x,n.y-y)<=r);
  const onRoad=(x,y)=>{ let best=null, bd=6; for(const s of T.segs){ if(Math.abs((s.a.x+s.b.x)/2-x)>s.len/2+8||Math.abs((s.a.y+s.b.y)/2-y)>s.len/2+8) continue;
      const dx=x-s.a.x, dy=y-s.a.y, t=Math.max(0,Math.min(s.len,dx*s.ux+dy*s.uy)), d=Math.hypot(dx-s.ux*t,dy-s.uy*t); if(d<bd){ bd=d; best={s,t}; } } return best; };
  const approach=(x,y)=>{ const r=onRoad(x,y); if(!r) return null; const {s,t}=r, twin=s.b.out.find(o=>o.b===s.a), A=toJunction(s,t,45), B=twin?toJunction(twin,s.len-t,45):null;
    return A&&B?(A.d<=B.d?A:B):(A||B); };
  const base=(n)=>hash(Math.round(n.x/60),Math.round(n.y/60))<.5?0:1;
  const phOf=(last,n)=>{ let th=Math.atan2(last.ux,last.uy)*180/Math.PI; th=((th%180)+180)%180; return (Math.floor((th+45)/90)%2)^base(n); };
  const add=(k,last,n,ph)=>{ const key=k+last.a.id+'>'+last.b.id; if(done.has(key)) return; done.add(key);
    const u=[last.ux,last.uy], right=[last.uy*sd,-last.ux*sd], half=halfOf(last.cls); let x,y;
    if(k==='stop'){ const dl=Math.min(6,last.len*.5); x=last.b.x-u[0]*dl+right[0]*(half+2); y=last.b.y-u[1]*dl+right[1]*(half+2); last.stop=true; }
    else { let ch=3; for(const o of n.out) ch=Math.max(ch,halfOf(o.cls)); x=n.x+u[0]*(ch+1.5)+right[0]*(half+2); y=n.y+u[1]*(ch+1.5)+right[1]*(half+2); last.sig={ph}; }
    ctl.push({k,x,y,fx:-u[0],fy:-u[1],ph:k==='sig'?ph:0,seg:last}); };
  for(const o of OX.stops||[]){
    const at=jNear(o.x,o.y,3.5)[0];
    if(at){ const A=at.inn.filter(s=>s.len>2); let mx=0; for(const s of at.out.concat(A)) mx=Math.max(mx,RANK[s.cls]||1);
      const minor=A.filter(s=>(RANK[s.cls]||1)<mx); for(const s of (minor.length?minor:A)) add('stop',s,at); continue; }
    const m=approach(o.x,o.y); if(m) add('stop',m.last,m.J); else un.stops.push(o); }
  for(const o of OX.sigs||[]){
    const js=new Set(jNear(o.x,o.y,18)), m=approach(o.x,o.y); if(m) js.add(m.J);
    if(!js.size){ un.sigs.push(o); continue; }
    for(const n of js) sigJ.set(n.id,n); }
  for(const n of sigJ.values()) for(const s of n.inn) if(s.len>2) add('sig',s,n,phOf(s,n));
  T.controls=ctl; T.unmatched=un; T.oxAt=OX.at; if(window.ENH) ENH.signsDirty=true;
}
// drive the posted limit (owner 2026-11-21: "make the traffic cars go the speed limit"): each road piece takes the
// limit of the OpenStreetMap way it lies on (the one your speed sign reads), else the typical limit for its class
function postedLimits(OX){ const W=OX.speeds||[];
  const pd=(pts,x,y)=>{ let b=1e9; for(let i=1;i<pts.length;i++){ const ax=pts[i-1][0], ay=pts[i-1][1], dx=pts[i][0]-ax, dy=pts[i][1]-ay, L=dx*dx+dy*dy||1, t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/L)); b=Math.min(b,Math.hypot(x-ax-dx*t,y-ay-dy*t)); } return b; };
  for(const s of T.segs){ const x=(s.a.x+s.b.x)/2, y=(s.a.y+s.b.y)/2; let best=9, mph=null;
    for(const w of W){ if(x<w.bb[0]-10||x>w.bb[2]+10||y<w.bb[1]-10||y>w.bb[3]+10) continue; const d=pd(w.pts,x,y); if(d<best){ best=d; mph=w.mph; } }
    const m=mph||s.est; if(m!==s.mph){ s.mph=m; s.v=mph2w(m); } } }
function light(ph){ const t=(Date.now()/1000)%30, a=t<12?'g':t<15?'y':'r', b=t<15?'r':t<27?'g':'y'; return ph===0?a:b; }

/* ---------- cars ---------- */
/* the lane a car picks (owner's game, 2026-12-26: "make the cars be in the lane that they pick, don't make up in the middle"): one-way roads
   had every car on the dashed line. A piece of a two-lane one-way road (s.two) is its outer lane; inner(s) is the same piece seen from the
   inner lane: everything is read through to s (stop, light, limit), only `off` and what is remembered per lane are its own. A car's path
   holds the piece of the lane it is in. It keeps that lane; coming in from a turn it takes the near one, from straight on its favourite. */
const inner=s=>s._in||(s._in=Object.assign(Object.create(s),{off:-s.off,inr:true,_cn:null,_cs:0,_cc:null,_jw:null,_jws:0}));
const turnOf=(p,s)=>Math.atan2(p.ux*s.uy-p.uy*s.ux,p.ux*s.ux+p.uy*s.uy)*SIDE();       // + = toward the inner side (left, where they keep right)
const laned=(s,p,like)=>{ if(!s.two) return s; const t=p?turnOf(p,s):0; return (Math.abs(t)>.6?t>0:p&&p.two?p.inr:like)?inner(s):s; };
// vehicle designs live in js/enh/vehicles.js
function makeParts(){ return YD.VEH.mats(); }
function carMesh(){ const g=YD.VEH.build(shadow.material); g.visible=false; T.group.add(g); return g; }
let ids=0;
function place(a,seg,s){ a.like=Math.random()<.45; seg=laned(seg,null,a.like); a.mg=false; a.nar=1e9; a.hold=0; a.path=[seg]; a.prev=null; a.s=s; a.v=seg.v; a.stopDone=null; a.waitT=0; a.yN=null; a.yT=0; a.lat=0; a.q=0; a.k=EASY; a.pass=null; a.stuck=0; a.arr=0; a.jT=0; a.jHeld=null; a.inN=null; a.jn=null; if(!a.id) a.id=++ids;
  const p=pos(a); a.px=p[0]; a.py=p[1]; a.hd=Math.atan2(p[2],p[3]); a.fade=0; }
/* bends (owner 2026-11-23: "make the computer controlled vehicles adhere to the new curved roads so they turn smoothly
   around curves"): the road is drawn with every corner rounded (js/enh/smooth.js: a quadratic bend from d before the
   corner to d after it, d = half of each piece at most and the bend no more than DEV inside the corner). A car takes the
   same bend in its own lane: the lane lines of the two pieces meet at X, and the car follows the curve from its lane
   point d before the corner, through X, to its lane point d after it, so it joins the straight lane exactly at both
   ends. Turns at intersections (onto another road) get a wider bend, like a real turn. */
const DEV=1.8, MIN_TURN=.6*Math.PI/180, LAT=4;                   // DEV as in smooth.js; LAT: lateral grip for bend speeds, m/s^2
const SIDE=()=>typeof driveSide==='function'?driveSide():1;
function corner(s1,s2){
  if(!s2) return null; const sd=SIDE();
  if(s1._cn===s2&&s1._cs===sd) return s1._cc;
  let r=null;
  const c=Math.max(-1,Math.min(1,s1.ux*s2.ux+s1.uy*s2.uy)), cr=s1.ux*s2.uy-s1.uy*s2.ux, th=Math.acos(c);
  if(th>MIN_TURN&&th<Math.PI*.97&&Math.hypot(s1.b.x-s2.a.x,s1.b.y-s2.a.y)<1.5){
    const sn=Math.sin(th/2), turn=s1.b.deg>=3&&c<.9;
    const d=Math.min(.5*s1.len,.5*s2.len,turn?Math.max(10,2*DEV/sn):2*DEV/sn);
    const o1=s1.off*sd, o2=s2.off*sd, Cx=s1.b.x, Cy=s1.b.y;
    const n1x=s1.uy, n1y=-s1.ux, n2x=s2.uy, n2y=-s2.ux;           // right-hand normals
    let a1=null;                                                  // where the two lane lines cross, along piece 1 from its lane point at the corner
    if(Math.abs(o1-o2)<.01) a1=o1*cr/(1+c);
    else if(Math.abs(cr)>.1){ const rx=n2x*o2-n1x*o1, ry=n2y*o2-n1y*o1; a1=(rx*s2.uy-ry*s2.ux)/cr; }
    if(a1!=null&&d>.25){
      const Xx=Cx+n1x*o1+s1.ux*a1, Xy=Cy+n1y*o1+s1.uy*a1;
      const P0=[Cx-s1.ux*d+n1x*o1, Cy-s1.uy*d+n1y*o1], P2=[Cx+s2.ux*d+n2x*o2, Cy+s2.uy*d+n2y*o2];
      const e1=(Xx-P0[0])*s1.ux+(Xy-P0[1])*s1.uy, e2=(P2[0]-Xx)*s2.ux+(P2[1]-Xy)*s2.uy;
      if(e1>.3&&e2>.3){                                           // both legs still point the way the car goes
        // tightest radius (at the middle of the bend), for the speed through it
        const bx=P2[0]-P0[0], by=P2[1]-P0[1], qx=2*(P0[0]-2*Xx+P2[0]), qy=2*(P0[1]-2*Xy+P2[1]);
        const k=Math.abs(bx*qy-by*qx)/Math.pow(Math.hypot(bx,by)||1e-6,3), R=k>1e-6?1/k:1e6;
        r={d,P0,X:[Xx,Xy],P2,R,cap:SPEEDUP*Math.sqrt(LAT*R),turn};
      } } }
  s1._cn=s2; s1._cs=sd; s1._cc=r; return r;
}
// where the car is in its lane, and which way it points: [x, y, dirx, diry, m] (m: how far it moves per metre of road)
function pos(a){ const s=a.path[0], sd=SIDE();
  let cc=null, q=0;
  const nx=a.path[1]; if(nx){ const k=corner(s,nx); if(k&&a.s>s.len-k.d){ cc=k; q=(a.s-(s.len-k.d))/(2*k.d); } }
  if(!cc&&a.prev){ const k=corner(a.prev,s); if(k&&a.s<k.d){ cc=k; q=(k.d+a.s)/(2*k.d); } }
  if(cc){ const t=Math.max(0,Math.min(1,q)), u=1-t, P0=cc.P0, X=cc.X, P2=cc.P2;
    const x=u*u*P0[0]+2*u*t*X[0]+t*t*P2[0], y=u*u*P0[1]+2*u*t*X[1]+t*t*P2[1];
    const dx=2*(u*(X[0]-P0[0])+t*(P2[0]-X[0])), dy=2*(u*(X[1]-P0[1])+t*(P2[1]-X[1])), L=Math.hypot(dx,dy)||1e-6;
    return [x,y,dx/L,dy/L,Math.max(.2,L/(2*cc.d))]; }
  const cx=s.a.x+s.ux*a.s, cy=s.a.y+s.uy*a.s, o=s.off*sd; return [cx+s.uy*o, cy-s.ux*o, s.ux, s.uy, 1]; }   // its lane: the right-hand half (normal (uy,-ux)), or the left where they drive on the left
/* giving way to you (owner 2026-11-23: "make the cars yield to the user driver as they approach stop sign intersections
   or no sign intersections"): at an intersection without traffic lights, a car holds short while you are in the
   intersection, coming toward it on a crossing road (or from ahead when it is turning across your way) and would get
   there before it or soon after, or are waiting at it facing in. If you sit still at the edge it waves you on for a few
   seconds, then goes. A car too close to stop already is committed and carries on. */
function yieldTo(a,s,nx,dist,px,py,ph,pv){
  const n=s.b, wx=n.x-px, wy=n.y-py, D=Math.hypot(wx,wy); if(D>70) return false;
  const hx=Math.sin(ph), hy=Math.cos(ph), close=pv*(hx*wx+hy*wy)/(D||1);          // how fast you are closing on it
  const par=hx*s.ux+hy*s.uy;
  if(par>.8) return false;                                                         // same way as the car: behind it or ahead of it (the gap keeping handles that)
  if(par<-.8){ const tc=nx?(s.ux*nx.uy-s.uy*nx.ux)*SIDE():0; if(!(tc>.3)) return false; }   // oncoming: only when the car turns across your lane
  if(D<7.5) return Math.abs(pv)>.3?true:a.yT<4;                        // in the middle of it
  const facing=(hx*wx+hy*wy)/(D||1)>.7;
  if(close>.5){ const tp=D/close, ta=dist/Math.max(a.v,.5); return tp<9&&tp<ta+4; }
  if(D<16&&facing&&Math.abs(pv)<.5) return a.yT<3;                                 // waiting at it: after you
  return false;
}
function spawn(a,minD,maxD){
  const px=S.lng*MLNG, py=S.lat*MLAT;
  for(let tries=0;tries<40;tries++){
    const s=T.segs[Math.floor(Math.random()*T.segs.length)]; if(!s) return false;
    if(busyF>=.85&&(s.cls==='service'||s.cls==='minor')&&Math.random()<.5) continue;   /* rush hour: more cars on the main roads */
    const d=Math.hypot((s.a.x+s.b.x)/2-px,(s.a.y+s.b.y)/2-py); if(d<minD||d>maxD) continue;
    if(T.agents.some(o=>o!==a&&o.path&&Math.hypot(o.px-s.a.x,o.py-s.a.y)<25)) continue;
    place(a,s,Math.random()*s.len); a.f=1; if(T.agents.some(o=>o!==a&&o.path&&Math.hypot(o.px-a.px,o.py-a.py)<16)){ a.path=null; continue; } return true; }   // right on the limit
  return false;
}
const stub=o=>{ if(o._st!==undefined) return o._st; let L=o.len, c=o; for(let i=0;i<8&&L<35;i++){ const n=c.b.out.filter(q=>q.b!==c.a); if(c.b.deg>=3||n.length>1) return o._st=false; if(!n.length) return o._st=true; c=n[0]; L+=c.len; } return o._st=false; };   // runs dead within 35 m
function nextSeg(seg,like){ const n=nextRoad(seg); return n&&laned(n,seg,like); }
function nextRoad(seg){
  let n=seg.b; if(n.out===undefined||!T.nodes||T.nodes[n.id]!==n){ n=nearNode(seg.b.x,seg.b.y,1.2); if(!n) return null; }   // graph was rebuilt
  let outs=n.out.filter(o=>Math.hypot(o.b.x-seg.a.x,o.b.y-seg.a.y)>.9);                          // no U-turns...
  if(!outs.length) outs=bridge(n,seg);                                                            // a tile seam the merge missed: carry on along the road just across it
  if(!outs.length){ const back=n.out.find(o=>Math.hypot(o.b.x-seg.a.x,o.b.y-seg.a.y)<=.9);       // a dead end on a two-way road (a cul-de-sac): turn round (owner 2026-11-30: cars shrank away right in front of you)
    if(back) return back; }
  if(!outs.length) return null;                                                                   // ...a one-way dead end / edge of the loaded map ends the trip
  if(outs.length>1){ const real=outs.filter(o=>!stub(o)); if(real.length) outs=real; }   // not into a dead-end stub a few metres long: cars dived in and swung round into the one behind (2026-12-21)
  if(seg.two&&outs.length>1){ const T=outs.map(o=>turnOf(seg,o)), s0=T.reduce((x,y)=>Math.abs(y)<Math.abs(x)?y:x), to=Math.abs(s0)>.7?(seg.inr?Math.max(...T):Math.min(...T)):s0;   // from the inner lane nobody turns off across the outer one, nor the other way round
    const ok=outs.filter((o,i)=>seg.inr?T[i]>to-.05:T[i]<to+.05); if(ok.length) outs=ok; }
  const w=outs.map(o=>{ const c=o.ux*seg.ux+o.uy*seg.uy; return c>.87?5:c>-.2?1:.15; });         // mostly straight on
  let r=Math.random()*w.reduce((x,y)=>x+y,0); for(let i=0;i<outs.length;i++){ r-=w[i]; if(r<=0) return outs[i]; } return outs[0];
}
function bridge(n,seg){ const out=[], cx=Math.floor(n.x), cy=Math.floor(n.y);
  for(let i=-4;i<=4;i++) for(let j=-4;j<=4;j++){ const a=T.grid&&T.grid.get((cx+i)+','+(cy+j)); if(a) for(const m of a){ if(m===n||Math.hypot(m.x-n.x,m.y-n.y)>4) continue;
    for(const o of m.out) if(o.ux*seg.ux+o.uy*seg.uy>.7) out.push(o); } }
  return out; }
function turnCap(s1,s2){ const c=s1.ux*s2.ux+s1.uy*s2.uy; return c>.95?1e9:c>.7?mph2w(30):c>.2?mph2w(20):mph2w(13); }

/* You on foot (owner 2026-12-21, code review: cars drove straight through you): a car stops short of you if you're in its lane, or
   will have walked into it by the time it arrives. Looks along the lane it will really take, bends and turns included.
   Returns the fastest it may go now. */
function laneAt(a,d){ let i=0, s=a.s+d; while(i<a.path.length-1&&s>a.path[i].len){ s-=a.path[i].len; i++; }
  return pos(i?{path:a.path.slice(i,i+2),prev:a.path[i-1],s}:{path:a.path,prev:a.prev,s}); }
function forWalker(a,px,py,pv,ph,B,mine,rr,tm){                    /* rr, tm: your moving car instead, across or in its lane (its radius, and how far ahead to guess) */
  const R=Math.min(90,a.v*a.v/(2*B)+14+mine), RR=rr?rr*rr:2.1*2.1, stop=rr?5.5:3.2; if(Math.hypot(px-a.px,py-a.py)>R+6) return 1e9;
  const vx=Math.sin(ph)*pv, vy=Math.cos(ph)*pv;
  for(let d=0;d<=R;d+=1.5){ const p=laneAt(a,d), dx=px-p[0], dy=py-p[1], t=Math.min(rr?tm:1.2,d/Math.max(a.v,2)), ex=dx+vx*t, ey=dy+vy*t;
    if(dx*dx+dy*dy<RR||ex*ex+ey*ey<RR) return Math.sqrt(2*B*Math.max(0,d-stop-mine)); }
  return 1e9; }

/* Right of way between the cars themselves (owner 2026-12-21, "start phase 3"; before this they ignored each other at crossings). At each
   intersection every car knows its way through it (jWay: its lane line in, round and out). Two ways that never come within 2.3 m don't
   matter to each other. Otherwise: whoever is in the intersection finishes; a stop sign gives way to a road without one; at an all-way stop
   the first to stop goes first; with no signs the bigger road goes, then the road that carries on over the one that ends there, then the car
   from the right (left where they drive on the left); a car turning across gives way to one coming straight at it, on a green light too.
   Only a car that would really be there in time holds anyone up, and after ~8 s at the line a car goes when the intersection is empty,
   so nobody is stuck for good. a.jn: the intersections ahead, nearest first [{n, s: piece in, nx: piece out, d: metres to it}] (as far as it
   takes to stop; the map often splits one crossing into two nodes a few metres apart, so ways are compared up to 16 m from node to node);
   a.inN: the one it is in. */
function nextJn(a){ const out=[]; let d=a.path[0].len-a.s; for(let i=0;i<a.path.length-1;i++){ const s=a.path[i]; if(i) d+=s.len; if(d>110) break;
    if(s.b.deg>=3) out.push({n:s.b,s,nx:a.path[i+1],d}); } return out; }
function jWay(s,nx){ const sd=SIDE(); let m=s._jw; if(!m||s._jws!==sd){ m=s._jw=new Map(); s._jws=sd; } let w=m.get(nx); if(w) return w;
  w=[]; for(let u=Math.max(0,s.len-9);u<s.len;u+=1.5) w.push(pos({path:[s,nx],prev:null,s:u}));
  for(let u=0;u<Math.min(nx.len,14);u+=1.5) w.push(pos({path:[nx],prev:s,s:u}));
  w.x=new Map(); m.set(nx,w); return w; }
function cross(A,B){ let r=A.x.get(B); if(r===undefined){ r=A.some(p=>B.some(q=>(p[0]-q[0])**2+(p[1]-q[1])**2<5.3)); A.x.set(B,r); B.x.set(A,r); } return r; }
const goesOn=s=>s.b.out.some(o=>o.ux*s.ux+o.uy*s.uy>.87);                       // the road carries on straight over the intersection
const turnsAcross=j=>(j.s.ux*j.nx.uy-j.s.uy*j.nx.ux)*SIDE()>.4;                   // a left turn (right where they drive on the left)
const stopAt=j=>!!(j.s.stop||j.n.stop);
function hasWay(o,k,a,j){                                                        // does o (at k) go before a (at j)?
  const face=j.s.ux*k.s.ux+j.s.uy*k.s.uy, sg=j.s.sig||j.n.sig, so=k.s.sig||k.n.sig;
  if(sg||so){ if(so&&light(so.ph)==='r') return false; return face<-.7&&turnsAcross(j)&&!turnsAcross(k); }
  const as=stopAt(j), os=stopAt(k);
  if(as!==os) return as;
  if(as){ if(!o.arr) return false; return !a.arr||o.arr<a.arr||(o.arr===a.arr&&o.id<a.id); }
  if(face<-.7) return turnsAcross(j)&&!turnsAcross(k);
  const ra=RANK[j.s.cls]||0, ro=RANK[k.s.cls]||0; if(ra!==ro) return ro>ra;
  const ta=goesOn(j.s), to=goesOn(k.s); if(ta!==to) return to;
  return (j.s.ux*k.s.uy-j.s.uy*k.s.ux)*SIDE()>0; }                                // it comes from the right
const near16=(p,q)=>Math.abs(p.x-q.x)<16&&Math.abs(p.y-q.y)<16, other=(s,t)=>s!==t&&s.ux*t.ux+s.uy*t.uy<.8;   // coming in from another road (behind me on mine: the gap keeping)
function heldUp(a,j){                                                            // someone goes first here
  const w=jWay(j.s,j.nx), B=BB(), far=j.d+13, tc=a.v<2?Math.sqrt(2*far/ACCF()):far/a.v;
  for(const o of T.agents){ if(o===a||!o.path) continue;
    const q=o.inN; if(q&&near16(q.n,j.n)&&other(q.s,j.s)&&cross(w,jWay(q.s,q.nx))&&!(o.v<.3&&a.jT>15)) return true;
    if(!o.jn) continue; const late=q=>q.jT>8+(q.id%5);
    if(late(a)){ for(const k of o.jn) if(near16(k.n,j.n)&&other(k.s,j.s)&&!(k.s.sig&&light(k.s.sig.ph)==='r')&&cross(w,jWay(k.s,k.nx))&&      // tired of waiting, but not blind:
        (o.v>2*SPEEDUP&&k.d/o.v<tc+.3||k.d<10&&a.jT<26&&late(o)&&o.id<a.id)) return true; continue; }                                         // someone is nearly there, or two set off at once
    for(const k of o.jn){ if(!near16(k.n,j.n)||!other(k.s,j.s)||!hasWay(o,k,a,j)||!cross(w,jWay(k.s,k.nx))) continue;
      if(stopAt(k)&&o.arr&&k===o.jn[0]) return true;                              // stopped before me: after you
      if(o.v<1&&k.d>9) continue;                                                  // standing in a queue further back
      if(k.d/Math.max(o.v,2*SPEEDUP)<tc+.8) return true; } }
  return false; }

/* Things standing in the lane (owner 2026-12-21): your vehicle, parked while you walk or just stopped, at whatever angle, and a car that has
   pulled out round it (a.lat: metres off its lane line toward the middle of the road; a.pass: what it is going round).
   A driver who can see your vehicle is parked (you got out, the engine is off, or it has stood there a while and not for a light or a stop
   sign) and that nobody is coming moves over early, without stopping; otherwise the car stops short of it, waits its turn, then goes round.
   Moving over is a gentle S (owner 2026-12-22: "more gradually/naturally so it isn't such a sudden turn"): a.q is how much the car points out
   of its lane (sideways metres per metre driven) and only changes by a.k per metre, as a steered car's does. EASY is that bend with room to
   spare (a 45 m radius); a car that starts close to the thing takes as tight a one as it needs, down to TIGHT, and slower. */
const EASY=.022, TIGHT=.2, SLOPE=.6;
/* one step of `ds` metres toward `want` metres off the lane line */
function shift(a,want,ds){ const e=want-a.lat, k=a.k||EASY; if(Math.abs(e)<.03&&Math.abs(a.q)<.03){ a.lat=want; a.q=0; return; }
  const t=Math.sign(e)*Math.min(SLOPE,Math.sqrt(1.8*k*Math.abs(e))), d=k*ds; a.q+=Math.max(-d,Math.min(d,t-a.q)); a.lat+=a.q*ds; }
/* the bend that gets a car `off` metres over within `L` metres of road */
const bendFor=(off,L)=>Math.max(EASY,Math.min(TIGHT,4.4*Math.abs(off)/Math.pow(Math.max(3,L),2)));
let still=[], stoodT=0;
/* is your standing vehicle parked there, as far as another driver can tell? b is met `d` metres on along a's way */
function parked(a,d){ if(mode==='walk'||window.IGN&&IGN.state==='off') return true; if(stoodT<6) return false;
  let r=-a.s; for(const s of a.path){ r+=s.len; if(r>d+45) break; if(r>d-5&&s.b.deg>=3&&(s.stop||s.b.stop||s.sig||s.b.sig)) return false; } return true; }   // waiting at a light or a stop sign: queue behind it
function standing(px,py,ph,pv){ const out=[], add=(x,y,h,mine)=>out.push({x,y,s:Math.sin(h),c:Math.cos(h),L:mode==='tractor'?2.7:2.5,W:1.05,mine});
  if(mode==='walk'){ const P=window.WALK&&WALK.parkedAt; if(P&&P.mode&&isFinite(P.lat)&&P.lat) add(P.lng*MLNG,P.lat*MLAT,rad(P.hdg),true); }
  else if((mode==='car'||mode==='tractor')&&Math.abs(pv)<.5) add(px,py,ph,true);
  for(const o of T.agents) if(o.path&&!o.mg&&Math.abs(o.lat||0)>.8){ const u=o.mesh.userData; out.push({x:o.px,y:o.py,s:Math.sin(o.hd),c:Math.cos(o.hd),L:(u.len||4.8)/2,W:(u.wid||1.8)/2,o}); }
  return out; }
const boxAt=(b,x,y,r)=>{ const dx=x-b.x, dy=y-b.y; return Math.hypot(Math.max(0,Math.abs(dx*b.s+dy*b.c)-b.L),Math.max(0,Math.abs(dx*b.c-dy*b.s)-b.W))<r; };
const offLane=(p,lat)=>{ const k=lat*SIDE(); return [p[0]-p[3]*k,p[1]+p[2]*k]; };
function forThings(a,dt,B,mine){ let best=1e9; const R=Math.min(80,a.v*a.v/(2*B)+18+mine); let seen=false;
  if(a.pass){ const b=a.pass.b, n=still.find(q=>q.mine), f=n?(n.x-a.px)*Math.sin(a.hd)+(n.y-a.py)*Math.cos(a.hd):-1e9;
    if(!n||Math.hypot(n.x-b.x,n.y-b.y)>1.5||f<-(b.L+mine+4.5)) a.pass=null; }
  const lat=a.pass?a.pass.off:0;
  for(const b of still){ if(b.o===a||Math.hypot(b.x-a.px,b.y-a.py)>R+8) continue;
    if(b.o&&(b.s*Math.sin(a.hd)+b.c*Math.cos(a.hd))>.5) continue;                  // going my way: the gap keeping has it
    for(let d=1.5;d<=R;d+=1.5){ const p=laneAt(a,d), q=offLane(p,lat); if(!boxAt(b,q[0],q[1],1.2)) continue;
      const P=b.mine&&!a.pass&&parked(a,d); if(P&&goRound(a,b,p,d,mine)) break;       // way clear: over it goes, no need to stop
      best=Math.min(best,Math.sqrt(2*B*Math.max(0,d-(P?14:b.mine?11:9)-mine)));                 // room left to pull out in
      if(b.mine&&d<17+mine&&a.v<1&&!a.pass){ seen=true; a.stuck=(a.stuck||0)+dt; if(a.stuck>4) goRound(a,b,p,d,mine); }
      break; } }
  if(!seen) a.stuck=0; return best; }
function goRound(a,b,p,d,mine){ const go=off=>{ a.pass={b,off}; a.stuck=0; a.k=bendFor(off-a.lat,d-1.4-mine); return true; };
  const nx=-p[3]*SIDE(), ny=p[2]*SIDE(); let lo=1e9, hi=-1e9;       // how much of the lane it takes, measured toward the middle of the road
  for(const f of [-b.L,b.L]) for(const w of [-b.W,b.W]){ const x=b.x+b.s*f+b.c*w-p[0], y=b.y+b.c*f-b.s*w-p[1], l=x*nx+y*ny; lo=Math.min(lo,l); hi=Math.max(hi,l); }
  const past=hi+1.6, outer=lo-1.6; if(outer>-1.3) return go(outer);   // just a little to the side
  if(a.path[0].inr) return false;                                                        // no room on the far side of the inner lane
  if(past>4.6) return false;                                                            // right across the road: wait
  const hx=Math.sin(a.hd), hy=Math.cos(a.hd), T1=(d+22)/Math.max(a.v,mph2w(10));     // how long it will be out there
  for(const o of T.agents){ if(o===a||!o.path) continue; const dx=o.px-a.px, dy=o.py-a.py, f=dx*hx+dy*hy, l=dx*nx+dy*ny;
    if(f>-6&&f<d+22+Math.max(8,o.v*T1)&&l>past-3.4&&l<past+4&&Math.sin(o.hd)*hx+Math.cos(o.hd)*hy<.5) return false;
    if(a.path[0].two&&f>-22&&f<d+12&&l>1.6&&l<past+4) return false; }   // someone is coming
  return go(past); }

function drive(a,dt,px,py,pv,ph){ const B=BB(), ACC=ACCF();
  // plan the road ahead far enough to brake for anything on it
  const LA=Math.max(60,a.v*a.v/(2*B)+40);
  let ahead=a.path[0].len-a.s; for(let i=1;i<a.path.length;i++) ahead+=a.path[i].len;
  while(ahead<LA){ const n=nextSeg(a.path[a.path.length-1],a.like); if(!n) break; a.path.push(n); ahead+=n.len; }
  const seg=a.path[0]; let allow=seg.v*a.f; a.endIn=1e9;
  let dist=seg.len-a.s;
  if(a.prev){ const k=corner(a.prev,seg); if(k&&a.s<k.d) allow=Math.min(allow,k.cap); }     // still in the bend just taken
  let held=false, stopAhead=false; a.nar=a.mg?0:1e9;
  for(let i=0;i<a.path.length;i++){
    const s=a.path[i], nx=a.path[i+1], end=s.b;
    if(nx){ const k=corner(s,nx), cap=Math.min(k?(k.turn?Math.min(k.cap,turnCap(s,nx)):k.cap):turnCap(s,nx),nx.v*a.f);
      allow=Math.min(allow,Math.sqrt(cap*cap+2*B*Math.max(0,dist-(k?k.d:3)))); }
    if(nx&&a.nar>dist&&s.two&&!nx.two) a.nar=dist;                    // its two lanes become one here
    else if(!nx) a.endIn=dist;                                               // road ends (edge of the loaded map, dead end): no stopping in the lane (owner 2026-11-21) — it drives on and fades away, then turns up elsewhere
    const stopSign=(s.stop||end.stop)&&a.stopDone!==end, sg=s.sig||end.sig;
    // give way to you at an intersection without lights, if it can still stop short of it
    if(!sg&&end.deg>=3&&!held&&dist<70){
      const atLine=dist<9&&a.v<1, canStop=a.yN===end||dist-6>a.v*a.v/(2*B*2);     // already slowing for you here: keep at it
      if((atLine||canStop)&&yieldTo(a,s,nx,dist,px,py,ph,pv)){ held=true;
        allow=Math.min(allow,Math.sqrt(2*B*1.5*Math.max(0,dist-7.5)));
        if(a.yN!==end){ a.yN=end; a.yT=0; } if(atLine) a.yT+=dt; } }
    // and to the other cars
    const j=end.deg>=3&&nx&&!held&&a.jn?a.jn.find(q=>q.s===s&&q.nx===nx):null;
    if(j){ const line=j===a.jn[0]&&dist<10&&a.v<1; j.d=dist;
      if(line&&!a.arr) a.arr=performance.now();
      const canStop=a.jHeld===end||line||dist-6>a.v*a.v/(2*B*1.8);
      if(canStop&&!(sg&&light(sg.ph)==='r')&&heldUp(a,j)){ held=true; a.jHeld=end; if(line) a.jT+=dt;
        allow=Math.min(allow,Math.sqrt(2*B*Math.max(0,dist-7.5))); }
      else if(a.jHeld===end) a.jHeld=null; }
    if(stopSign){ allow=Math.min(allow,Math.sqrt(2*B*Math.max(0,dist-7)));
      const first=!stopAhead; stopAhead=true;                          // the first stop ahead, even when the last pieces before it are only a few metres long: such a car never finished its stop and stood there for good (2026-12-21)
      if(first&&dist<10&&a.v<1&&!held){ a.waitT+=dt; if(a.waitT>1.3){ a.stopDone=end; a.waitT=0; } } }
    if(sg){ const st=light(sg.ph); if(st==='r'||(st==='y'&&dist>a.v*a.v/(2*B)+4)) allow=Math.min(allow,Math.sqrt(2*B*Math.max(0,dist-7)));  }
    dist+=nx?nx.len:0; if(!nx||dist>LA) break;
  }
  // keep a gap to anyone ahead in the same lane (other cars and you)
  const [x,y,hx,hy,mv]=pos(a);
  const long=b=>b&&b.mesh&&b.mesh.userData.len?(b.mesh.userData.len-4.8)/2:0, mine=long(a);   // trucks need the room their length takes
  const gap=(ox,oy,ohx,ohy,ov,theirs,wide=3.2)=>{ const dx=ox-x, dy=oy-y, fd=dx*hx+dy*hy, lat=Math.abs(dx*hy-dy*hx);
    if(fd>0&&fd<70&&lat<wide&&(ohx*hx+ohy*hy)>.5) allow=Math.min(allow,Math.sqrt(Math.max(0,ov*ov*.8+2*B*Math.max(0,fd-11-mine-(theirs||0))))); };
  for(const o of T.agents) if(o!==a&&o.path) gap(o.px,o.py,Math.sin(o.hd),Math.cos(o.hd),o.v,long(o),a.nar<70&&o.nar<70?8:3.2);   // where two lanes become one, whoever is behind drops in behind
  let brk=1.6;
  const ob=forThings(a,dt,B,mine); if(ob<allow){ allow=ob; brk=2.2; }
  if(a.pass||!a.mg&&Math.abs(a.lat)>.4) allow=Math.min(allow,Math.max(a.v-.7*B*dt,Math.min(mph2w(20),SPEEDUP*Math.sqrt(2/(a.k||EASY)))));   // eases off to about 20 mph, slower in a tight squeeze
  if(mode==='walk'){ if(!(window.WALK&&WALK.inside&&WALK.inside.rec)){ const w=forWalker(a,px,py,pv,ph,B,mine); if(w<allow){ allow=w; brk=3; } } }   // brakes hard for a person
  else if(Math.abs(pv)>=.5&&(mode==='car'||mode==='tractor')){ gap(px,py,Math.sin(ph),Math.cos(ph),Math.max(0,pv));
    const par=Math.sin(ph)*hx+Math.cos(ph)*hy; if(par<.6){ const w=forWalker(a,px,py,pv,ph,B,mine,2.5,par<-.6?0:.5); if(w<allow){ allow=w; brk=3; } } }   // you pulling out in front of it, or coming at it in its lane
  if(a.hold>0){ a.hold-=dt; allow=0; }                             // just been in a bump with you (js/enh/feel.js): stay put a moment
  a.v=a.v<allow?Math.min(allow,a.v+ACC*dt):Math.max(allow,a.v-B*brk*dt); if(a.v<.05&&allow<.3) a.v=0;
  if(a.inN){ a.inN.d-=a.v*dt; if(a.inN.d<-(9+mine)) a.inN=null; }
  a.s+=a.v*dt/mv;                                                  // in a bend the lane is a little shorter/longer than the road it rounds
  while(a.path.length&&a.s>a.path[0].len){ a.s-=a.path[0].len; a.prev=a.path.shift(); const nw=a.path[0], od=a.prev;
    if(nw&&!a.pass&&nw.off!==od.off&&nw.ux*od.ux+nw.uy*od.uy>.7&&!corner(od,nw)){ a.lat+=nw.off-od.off; if(Math.abs(a.lat)>.05) a.mg=true; }   // the lane lies elsewhere on this piece (two lanes to one, a wider road): drift over to it, no sideways hop
    if(a.prev.b.deg>=3&&a.path[0]){ a.inN={n:a.prev.b,s:a.prev,nx:a.path[0],d:0}; a.arr=0; a.jT=0; a.jHeld=null; } }
  if(!a.path.length) return false;
  if(a.yN&&a.prev&&a.prev.b===a.yN){ a.yN=null; a.yT=0; }          // through the intersection it gave way at
  if(a.pass) a.mg=false; else if(a.mg&&!a.lat&&!a.q) a.mg=false;
  if(!a.pass) a.k=a.mg?Math.min(EASY,Math.max(.0012,1.5/Math.pow(Math.max(3,a.v/SPEEDUP),2))):EASY; if(a.pass||a.lat||a.q) shift(a,a.pass?a.pass.off:0,a.v*dt);          // back into its lane as gently as it left
  const p=pos(a), k=Math.min(1,dt*14); if(a.lat){ const q=offLane(p,a.lat); p[0]=q[0]; p[1]=q[1]; } a.px+=(p[0]-a.px)*k; a.py+=(p[1]-a.py)*k;          // the lane is continuous now; this only softens a corner too tight to round
  const th=Math.atan2(p[2],p[3])-Math.atan(a.q||0)*SIDE(); let dh=th-a.hd; dh=Math.atan2(Math.sin(dh),Math.cos(dh)); a.hd+=dh*Math.min(1,dt*12);
  return true;
}

/* ---------- is a building between this car and the camera? ---------- */
function hiddenByBuilding(a,camX,camY,camH){
  // the buildings are already drawn depth-only in the car layer (OCC below), which hides any part of a car or sign behind
  // one exactly: no need to walk the sight line here (owner 2026-11-22: freezes downtown LA — these checks, for every
  // car and every street sign, were ~30 ms a frame among the tall buildings). Still used when the blockers are off
  // (traffic switched off) or the thing is past their reach.
  if(OCC.mesh&&OCC.mesh.visible&&OCC.at&&Math.hypot(a.px-OCC.at[0]*MLNG,a.py-OCC.at[1]*MLAT)<640) return false;
  if(typeof QGEO==='function'&&QGEO()) return hiddenGeo(a,camX,camY,camH);   // terrain on (screen queries stall the GPU) or cockpit (each screen query ~10 ms there: the pitched view covers km of buildings)
  let p; try{ p=map.project([a.px/MLNG,a.py/MLAT]); }catch(e){ return false; }
  if(p.x<-50||p.y<-50||p.x>innerWidth+50||p.y>innerHeight+50) return true;
  const ids=blockIds.filter(id=>map.getLayer(id)); if(!ids.length) return false;
  let fs=[]; try{ fs=map.queryRenderedFeatures([[p.x-3,p.y-3],[p.x+3,p.y+3]],{layers:ids}); }catch(e){ return false; }
  if(!fs.length) return false;
  const dx=camX-a.px, dy=camY-a.py, D=Math.hypot(dx,dy)||1, ux=dx/D, uy=dy/D;
  for(const f of fs){ const pr=f.properties||{}, h=+(pr.render_height??pr.height??pr.h??6)||6;
    const L=Math.min(D,h*D/Math.max(1,camH));                        // how far toward the camera this building can hide things
    for(let t=.12;t<=1.001;t+=.22){ const qx=a.px+ux*L*t, qy=a.py+uy*L*t; if(contains(f.geometry,qx/MLNG,qy/MLAT)) return true; } }
  return false;
}

/* ---------- buildings as depth-only blockers in the car layer (owner 2026-11-21: "sometimes cars very slightly are
   seen through buildings"). The cars are drawn on their own canvas over the map, so the map's buildings can't hide them
   pixel by pixel; the per-car check only hides a car once it's wholly behind one, a quarter-second at a time. These are
   the nearby buildings' footprints and roofs drawn invisibly (depth only) in the car layer, so any part of a car behind
   a building is cut off exactly where the building is. Rebuilt as you drive on; not with 3D terrain on (the car layer's
   ground is flat there). ---------- */
const OCC={mesh:null,at:null,t:0,o:null,dirty:true,ter:null};
function occFeatures(){ const out=[]; const add=(src,sl,hk,bk)=>{ let fs=[]; try{ fs=map.getSource(src)?map.querySourceFeatures(src,sl?{sourceLayer:sl}:{}):[]; }catch(e){} for(const f of fs) out.push([f,hk,bk]); };
  add(bSrc,'building','b','b'); add('rebuilt',null,'h','b'); add('roofs',null,'h','b'); add('inrest',null,'b','b'); add('trj',null,'t','b'); add('decor',null,'tree','b');            // trees, footprints, redrawn buildings, and the houses' pitched roofs (stacked slices)
  return out; }
// built a slice at a time, ~4 ms a frame (owner 2026-11-22: downtown LA froze for ~150 ms each time it rebuilt in one go);
// the old blockers stay up until the new set is finished
function buildOcc(){ OCC.t=performance.now(); OCC.at=[S.lng,S.lat]; OCC.dirty=false; OCC.ter=terrainOn; OCC.job=occJob(); }
function* occJob(){
  const ox=S.lng*MLNG, oy=S.lat*MLAT, RB=700, pos=[], idx=[], seen=new Set(), e0=terrainOn?(map.transform.elevation||0):0; let n=0;
  const ir=window.WALK&&WALK.inside&&WALK.inside.rec;                                               // the building you're inside (js/enh/walk.js): not a blocker
  const pk=window.WALK&&WALK.peek&&WALK.peek.r, recs=[ir,pk].filter(Boolean);                       /* nor the one you look into through an open door: its room's own shell blocks instead */
  const mine=ring=>{ if(!recs.length) return false; let x=0,y=0; const n=ring.length-1; for(let i=0;i<n;i++){ x+=ring[i][0]; y+=ring[i][1]; } const inn=(X,Y)=>recs.some(q=>WALK.inRec(q.parent||q,Y,X)); if(inn(x/n,y/n)) return true;
    /* an L-shaped building's middle can lie outside it (its own blocker then stood across the room): ask about the middle of its biggest triangle */
    if(Math.abs(x/n*MLNG-ox)>150||Math.abs(y/n*MLAT-oy)>150) return false; const Q=ring.slice(0,-1).map(c=>new THREE.Vector2(c[0]*MLNG-ox,c[1]*MLAT-oy)); let best=0, at=null; try{ for(const t of THREE.ShapeUtils.triangulateShape(Q,[])){ const [A,B,C]=t.map(i=>Q[i]), w=Math.abs((B.x-A.x)*(C.y-A.y)-(B.y-A.y)*(C.x-A.x)); if(w>best){ best=w; at=[(A.x+B.x+C.x)/3,(A.y+B.y+C.y)/3]; } } }catch(e){}
    return !!at&&inn((at[0]+ox)/MLNG,(at[1]+oy)/MLAT); };   /* a shop in a strip (js/enh/interiors.js units): the whole building */
  for(const [f,hk] of occFeatures()){ if(++n%40===0) yield; const g=f.geometry; if(!g) continue; const polys=g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[];
    const pr=f.properties||{}; let h,h0;
    if(hk!=='b'&&recs.some(q=>pr.bk===q.key||(q.keys||[]).includes(pr.bk))) continue;   /* a store's entrance pieces count as the store */
    if(hk==='b'){ h=+(pr.render_height??pr.height??6)||6; h0=+(pr.render_min_height??pr.min_height??0)||0; } else { h=+pr.h||0; h0=+pr.b||0; }
    const R=hk==='tree'?150:RB; if(hk==='tree'&&pr.k!=='crown'&&pr.k!=='trunk') continue;   /* trees only near you: there are thousands */
    if(h<=h0) continue;
    for(const pl of polys){ const ring=pl[0]; if(!ring||ring.length<4||(hk!=='h'&&mine(ring))||(hk==='b'&&window.TRJ&&TRJ.skip&&TRJ.skip(ring))) continue;
      const key=hk+ring.length+':'+ring[0][0].toFixed(6)+','+ring[0][1].toFixed(6)+':'+h0; if(seen.has(key)) continue; seen.add(key);   // the same piece from overlapping tiles
      const P=[]; let near=false, cx=0, cy=0; for(let i=0;i<ring.length-1;i++){ const x=ring[i][0]*MLNG-ox, y=ring[i][1]*MLAT-oy; P.push(new THREE.Vector2(x,y)); cx+=ring[i][0]; cy+=ring[i][1]; if(Math.abs(x)<R&&Math.abs(y)<R) near=true; }
      if(!near||P.length<3) continue;
      // 3D terrain: stand it on the ground where the map does (the terrain height at its middle), kept absolute so it stays put as you drive
      let el=0; if(terrainOn){ try{ el=(map.queryTerrainElevation([cx/P.length,cy/P.length])||0)+e0; }catch(e){} }
      const base=pos.length/3;
      for(const q of P){ pos.push(q.x,h0+el,-q.y, q.x,h+el,-q.y); }                              // a floor and a top point per corner
      for(let i=0;i<P.length;i++){ const j=(i+1)%P.length, a=base+2*i, b=base+2*j; idx.push(a,b,a+1, b,b+1,a+1); }   // walls
      let tri=[]; try{ tri=THREE.ShapeUtils.triangulateShape(P,[]); }catch(e){}
      for(const t of tri){ idx.push(base+2*t[0]+1,base+2*t[1]+1,base+2*t[2]+1);                          // top
        if(h0>.5) idx.push(base+2*t[0],base+2*t[1],base+2*t[2]); } } }                                    // underside of eaves and canopies: you look up at them from the driver's seat
  const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); geo.setIndex(idx);
  if(!OCC.mesh){ OCC.mesh=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({colorWrite:false,side:THREE.DoubleSide})); OCC.mesh.renderOrder=-10; OCC.mesh.frustumCulled=false; scene.add(OCC.mesh); }
  else { OCC.mesh.geometry.dispose(); OCC.mesh.geometry=geo; }
  OCC.o=[ox,oy]; }
const wantOcc=()=>!!(window.HOLIDAY&&HOLIDAY.wants()||window.HAZE&&HAZE.active());   /* the Christmas lights and the haze need the blockers even with traffic off */
function placeOcc(px,py,m,b){
  if(OCC.job){ const t=performance.now(); try{ while(performance.now()-t<4){ if(OCC.job.next().done){ OCC.job=null; break; } } }catch(e){ console.warn('building blockers',e); OCC.job=null; } }
  if(!((T.on||wantOcc())&&!flying())){ if(OCC.mesh) OCC.mesh.visible=false; return; }
  const moved=OCC.at?meters(OCC.at[1],OCC.at[0],S.lat,S.lng):1e9, age=performance.now()-OCC.t;
  if(!OCC.job&&(moved>180||OCC.ter!==terrainOn||(OCC.dirty&&age>(POWER?6000:3000))||(!OCC.mesh&&age>1500))) safe('building blockers',buildOcc);
  const M=OCC.mesh; if(!M||!OCC.o) return; M.visible=true;
  const dx=OCC.o[0]-px, dy=OCC.o[1]-py, sb=Math.sin(b), cb=Math.cos(b), e=terrainOn?(map.transform.elevation||0):0;
  M.position.set((dx*cb-dy*sb)/m,-e/m,-(dx*sb+dy*cb)/m); M.rotation.set(0,b,0); M.scale.setScalar(1/m); }

/* ---------- per-frame update + placement in the car layer (called from js/game.js) ---------- */
let occT=0;
function frame(dt){
  if(!T.group) return false;
  if(!T.on||flying()||!T.segs.length){ if(!flying()&&wantOcc()) placeOcc(S.lng*MLNG,S.lat*MLAT,mpp(S.lat,S.zoom),rad(S.camB)); else if(OCC.mesh) OCC.mesh.visible=false; if(T.group.visible){ T.group.visible=false; return true; } return false; }
  T.group.visible=true;
  const px=S.lng*MLNG, py=S.lat*MLAT, ph=rad(S.hdg), pv=S.v*SPEEDUP, m=mpp(S.lat,S.zoom), b=rad(S.camB), sb=Math.sin(b), cb=Math.cos(b);
  placeOcc(px,py,m,b);
  // camera ground position and height (same geometry as the game's camera), for the building check
  const H=innerHeight, dist=.5*H/Math.tan(rad(camera.fov)/2)*m, tp=rad(map.getPitch()), CE=window.COCKPIT&&COCKPIT.on&&COCKPIT.eyeWorld;   // cockpit: the camera is at the driver's eye
  const camX=CE?CE.x:px-sb*dist*Math.sin(tp), camY=CE?CE.y:py-cb*dist*Math.sin(tp), camH=CE?CE.h:dist*Math.cos(tp);
  const now=performance.now(), doOcc=now-occT>(POWER?600:250); if(doOcc) occT=now;
  const sc=EXAG/m, night=tailOff.color.r>.7;
  T.parts.tail.color.setHex(night?0xd01c24:0x8a1216); T.parts.head.color.setHex(night?0xfffbe0:0xe8ecf2);
  let any=false; const near=[], DN=Math.max(1,Math.ceil(dt/.05-1e-6));      // a slow frame is driven in slices of 50 ms at most
  while(T.agents.length<MAXCARS()){ const a={mesh:carMesh()}; T.agents.push(a); if(spawn(a,60,420)) a.f=a.mesh.userData.slow; else a.path=null; }
  while(T.agents.length>MAXCARS()){ const a=T.agents.pop(); T.group.remove(a.mesh); }
  for(const a of T.agents) if(a.path&&a.path.length) a.jn=nextJn(a);
  stoodT=mode!=='walk'&&Math.abs(pv)<.5?stoodT+dt:0; still=standing(px,py,ph,pv);
  for(const a of T.agents){
    if(!a.path){ if(!spawn(a,180,420)){ a.mesh.visible=false; continue; }
      T.group.remove(a.mesh); a.mesh=carMesh(); a.fade=0; a.prevHd=null; a.f=a.mesh.userData.slow; }   // a different car each trip
    let going=true; for(let i=0;i<DN&&going;i++) going=drive(a,dt/DN,px,py,pv,ph);
    if(!going||Math.hypot(a.px-px,a.py-py)>560){ a.path=null; a.mesh.visible=false; continue; }
    if(doOcc) a.occ=hiddenByBuilding(a,camX,camY,camH);
    const g=a.mesh; g.visible=!a.occ; if(a.occ) continue;
    const dx=a.px-px, dy=a.py-py, f=dx*sb+dy*cb, r=dx*cb-dy*sb;          // metres ahead / to the right of the camera's view
    if(g.userData.real){ a.d=Math.hypot(dx,dy); near.push(a); }
    a.fade=Math.min(1,(a.fade||0)+dt*2.5); const out=Math.max(0,Math.min(1,(a.endIn-1)/14));   // fading out as its road runs out
    g.position.set(r/m,0,-f/m); g.scale.setScalar(sc*a.fade*out); g.rotation.y=-(a.hd-b);
    // wheels roll with the distance driven; front wheels steer from how fast the car is turning (same bicycle model as yours)
    const u=g.userData, yaw=a.prevHd==null?0:Math.atan2(Math.sin(a.hd-a.prevHd),Math.cos(a.hd-a.prevHd))/Math.max(dt,1e-3); a.prevHd=a.hd;
    u.spin-=a.v/SPEEDUP*dt/u.r; const st=a.v>.5?Math.max(-.55,Math.min(.55,Math.atan(yaw*u.wb/a.v))):u.steer; u.steer+=(st-u.steer)*Math.min(1,dt*6);
    for(const w of u.wheels) w.rotation.x=u.spin; for(const p of u.fronts) p.rotation.y=-u.steer;
    any=true;
  }
  realDetail(near);
  return any;
}
// detail (js/enh/vehicles.js): the near copy only for the nearest few within ~80 m (95 m to switch back, so it doesn't
// flicker at the edge); the rest show their far copy
const NEAR_D=80, FAR_D=95;
function realDetail(near){
  const cap=Q3(2,4,6); near.sort((p,q)=>p.d-q.d); let n=0;
  for(const a of near){ const R=a.mesh.userData.real, want=n<cap&&a.d<(R.show===1?FAR_D:NEAR_D);
    if(YD.VEH.detail(a.mesh,want)) n++; }
  for(const a of T.agents) if(!a.mesh.visible&&a.mesh.userData.real&&a.mesh.userData.real.show===1) YD.VEH.detail(a.mesh,false);   // off-screen / respawning
}

onReady(function trafficInit(){
  T.parts=makeParts(); T.group=new THREE.Group(); scene.add(T.group);
  map.on('sourcedata',e=>{ if(e.sourceId===bSrc&&e.tile){ T.tilesDirty=true; OCC.dirty=true; } else if(e.sourceId==='roofs'||e.sourceId==='rebuilt'||e.sourceId==='decor') OCC.dirty=true; });
});
// rebuild the road graph as you drive into new map tiles
onTick(1500,function trafficGraph(){
  if(!T.on||!T.parts||flying()) return;
  const moved=T.builtAt?meters(T.builtAt[1],T.builtAt[0],S.lat,S.lng):1e9, age=performance.now()-T.builtT;
  if(moved>350||(T.tilesDirty&&age>(POWER?8000:4000))) YD.job('traffic roads',buildJob);
  else if(YD.OX&&YD.OX.at!==T.oxAt&&T.segs.length) safe('traffic signs',markControls);   // new stop/light data: attach it now
});
function setOn(on){ T.on=on; try{ localStorage.setItem('ydTraffic',on?'1':'0'); }catch(e){}
  if(!on){ for(const a of T.agents){ T.group&&T.group.remove(a.mesh); } T.agents.length=0; } else T.builtAt=null;
  paintPick(); dirty=true; }
/* ⚙️ Driving > Traffic: Off, Light, Normal, Busy */
function setLevel(v){ if(v==='off') return setOn(false); if(!DENS[v]) return; T.lvl=v; try{ localStorage.setItem('ydTrafLvl',v); }catch(e){} if(!T.on) setOn(true); else { paintPick(); dirty=true; } }
const tp=document.getElementById('trafficPick'), tb=document.getElementById('trafficBtn');       /* trafficBtn: hidden; voice.js presses it ("traffic off") */
if(tb) tb.addEventListener('click',e=>{ e.stopPropagation(); setOn(!T.on); });
function paintPick(){ if(tb) tb.classList.toggle('on',T.on); if(tp) for(const b of tp.children) b.classList.toggle('on',b.dataset.tl===(T.on?T.lvl:'off')); }
if(tp){ paintPick(); tp.addEventListener('click',e=>{ e.stopPropagation(); const b=e.target.closest('button[data-tl]'); if(b) setLevel(b.dataset.tl); }); }
// the same test from the map data: walk from the car toward the camera; a building footprint on the way that is taller
// than the line of sight there hides it
function hiddenGeo(a,camX,camY,camH){ const dx=camX-a.px, dy=camY-a.py, D=Math.hypot(dx,dy)||1, ux=dx/D, uy=dy/D;
  for(let s=4;s<Math.min(D,260);s+=7){ const qx=a.px+ux*s, qy=a.py+uy*s, lng=qx/MLNG, lat=qy/MLAT, line=1+(camH-1)*s/D;
    for(const f of geoBlocks(lng,lat)){ const pr=f.properties||{}, h=+(pr.render_height??pr.height??6)||6; if(h>line&&contains(f.geometry,lng,lat)) return true; } }
  return false; }
/* the signs and lights as they stand, one per approach ({k,ph,seg,…}), or null while there are none for the current map data: signs.js
   draws these, so anything that judges a light (autopilot.js, progress.js) must read the same ones */
const approaches=()=>T.controls&&YD.OX&&T.oxAt===YD.OX.at?T:null;
window.TRAFFIC={approaches,buildGraph:()=>safe('traffic graph',build),occMesh:()=>OCC.mesh,occRebuild:()=>{ OCC.dirty=true; OCC.job=null; safe('building blockers',buildOcc); },rescale:(r)=>{ for(const sg of T.segs||[]) sg.v*=r; for(const a of T.agents||[]) a.v*=r; },hidden:(o,x,y,h)=>{ try{ return hiddenByBuilding(o,x,y,h); }catch(e){ return false; } }, frame:(dt)=>{ try{ return frame(dt); }catch(e){ console.warn('traffic',e); return false; } }, state:T, setOn, setLevel};
})();
