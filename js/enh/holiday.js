/* Christmas lights and yard uplights (owner 2026-12-18).
   Season: Thanksgiving (4th Thursday of November) through January 15. ⚙️ View → Holiday lights (ydXmas): Off, Some,
   Typical (default), Lots = about 30 / 45 / 70 % of houses, and each street leans up or down from that.
   A decorated house has some of: big bulbs along the eaves and up the gables facing the street, small bulbs round the
   street-side windows, alternating red and green round the garage doors, front door and porch (white on a white-only
   house), a lit front-yard evergreen. Colours per house: all white, all colours, red and green, or white and colours mixed.
   The parkway trees (js/enh/parktrees.js) get strings wound up the trunk and round the branches; on about 1 street in 6
   every tree wears the same design. Some houses and trees have ground uplights all year: red and green in season, warm
   white the rest of the time.
   Everything is seeded from the house or tree, so it never changes. Lights are points and beams in the car layer (map
   shapes are dimmed at night), drawn only after dark; the building blockers (js/enh/traffic.js OCC) hide the ones behind
   a house. ?xmas=1 / ?xmas=0 forces the season on or off for testing. */
(()=>{
'use strict';
const {safe,onReady,onTick}=YD;
const RATE={off:0,some:.3,typical:.45,lots:.7};
let level='typical'; try{ const v=localStorage.getItem('ydXmas'); if(v in RATE) level=v; }catch(e){}
const FORCE=new URLSearchParams(location.search).get('xmas');
function inSeason(d){ d=d||new Date(); if(FORCE==='1') return true; if(FORCE==='0') return false;
  const m=d.getMonth(), day=d.getDate(); if(m===11) return true; if(m===0) return day<=15; if(m!==10) return false;
  const first=new Date(d.getFullYear(),10,1).getDay(), thanks=1+((4-first+7)%7)+21; return day>=thanks; }

const WHITE='#ffdf9e', RED='#ff2b22', GREEN='#1fe05c', BLUE='#3d7dff', AMBER='#ff9a1e', PINK='#ff4fb0';
const MULTI=[RED,GREEN,BLUE,AMBER,PINK];
const RGB={}; for(const c of [WHITE,RED,GREEN,BLUE,AMBER,PINK]) RGB[c]=[1,3,5].map(i=>parseInt(c.substr(i,2),16)/255);
const nk=s=>{ let h=2166136261; for(const ch of String(s)) h=Math.imul(h^ch.charCodeAt(0),16777619); return h>>>0; };
const rnd=(a,b)=>hash(a|0,b|0);                                   // game.js hash(): 0..1
const cyc=cols=>i=>cols[i%cols.length];

/* ---------- which street, and how it leans ---------- */
function streetAt(lng,lat){ const N=(typeof roadGeo==='object'&&roadGeo.names)||[]; if(!N.length) return '';
  const kx=111320*Math.cos(roadGeo.lat*Math.PI/180), x=(lng-roadGeo.lng)*kx, y=(lat-roadGeo.lat)*111320; let best='', bd=60;
  for(const s of N){ const dx=s[2]-s[0], dy=s[3]-s[1], L2=dx*dx+dy*dy||1, t=Math.max(0,Math.min(1,((x-s[0])*dx+(y-s[1])*dy)/L2)), d=Math.hypot(s[0]+t*dx-x,s[1]+t*dy-y); if(d<bd){ bd=d; best=s[4]; } }
  return best; }
/* tree designs: what winds up the trunk, what goes round the branches */
const TREE=[
  {trunk:cyc([WHITE]),limb:cyc([WHITE])},
  {trunk:cyc([GREEN]),limb:cyc([RED])},
  {trunk:cyc([WHITE]),limb:cyc([RED])},
  {trunk:cyc([GREEN]),limb:cyc([WHITE])},
  {trunk:cyc([RED]),limb:cyc([GREEN])},
  {trunk:cyc([RED,WHITE]),limb:cyc([GREEN,WHITE])},
  {trunk:cyc([WHITE]),limb:cyc(MULTI)},
  {trunk:cyc(MULTI),limb:cyc(MULTI)},
  {trunk:cyc([BLUE]),limb:cyc([WHITE])}];
/* a unified street: everyone there wears one design */
function unified(street){ if(!street) return null; const k=nk(street); return rnd(k,31)<.17?Math.floor(rnd(k,33)*7):null; }
const streetLean=street=>street?.6+rnd(nk(street),21)*.8:1;

/* ---------- point lists ---------- */
function bag(){ return {big:[],small:[],beam:[],n:{big:0,small:0}}; }
const put=(a,x,y,z,c,k)=>{ const q=RGB[c]; k=k==null?1:k; a.push(x,y,z,q[0]*k,q[1]*k,q[2]*k); };
/* bulbs every `step` m along a straight run; i carries the colour count on from run to run */
function string(a,p,q,step,col,i,test){ const L=Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2]), n=Math.max(1,Math.round(L/step));
  for(let k=0;k<=n;k++){ const t=k/n, x=p[0]+(q[0]-p[0])*t, y=p[1]+(q[1]-p[1])*t; if(test&&!test(x,y)) continue; put(a,x,y,p[2]+(q[2]-p[2])*t,col(i),1); i++; } return i; }
/* a string wound round a limb (a polyline), `turns` times a metre at radius r */
function wrap(a,pts,r,turns,step,col,i){ let ph=0;
  for(let s=1;s<pts.length;s++){ const p=pts[s-1], q=pts[s], dx=q[0]-p[0], dy=q[1]-p[1], dz=q[2]-p[2], L=Math.hypot(dx,dy,dz)||1;
    let ux=-dy, uy=dx, uz=0; const ul=Math.hypot(ux,uy); if(ul<1e-3){ ux=1; uy=0; } else { ux/=ul; uy/=ul; }
    const vx=(dy*uz-dz*uy)/L, vy=(dz*ux-dx*uz)/L, vz=(dx*uy-dy*ux)/L;
    const circ=Math.hypot(6.283*r*turns,1), n=Math.max(1,Math.round(L*circ/step));
    for(let k=0;k<n;k++){ const t=k/n, a2=ph+t*L*turns*6.283, c=Math.cos(a2)*r, sn=Math.sin(a2)*r;
      put(a,p[0]+dx*t+ux*c+vx*sn,p[1]+dy*t+uy*c+vy*sn,p[2]+dz*t+vz*sn,col(i),1); i++; }
    ph+=L*turns*6.283; }
  return i; }
/* one uplight: a lamp on the ground and a fan of light going up, facing (nx,ny) */
function uplight(B,x,y,nx,ny,top,c){ B.beam.push({x,y,tx:-ny,ty:nx,top,c}); put(B.big,x,y,.18,c,1); }

/* ---------- a house ---------- */
function houseSpec(b){
  const seed=(Math.floor(b.cx*1e5)^Math.floor(b.cy*1e5))>>>0;
  const d=(b.doors||[])[0]||(b.garages||[])[0]; if(!d) return null;
  const mid=d.x0!=null?[(d.x0+d.x1)/2,(d.y0+d.y1)/2]:[0,0];
  const street=streetAt(b.cx+(mid[0]+d.nx*12)/b.kx,b.cy+(mid[1]+d.ny*12)/b.ky);
  const scheme=(r=>r<.34?'white':r<.64?'multi':r<.84?'rg':'mix')(rnd(seed,203));
  return {seed,street,scheme,fn:[d.nx,d.ny],
    lit:rnd(seed,201)<RATE[level]*streetLean(street),
    up:rnd(seed,231)<.14,                                          /* landscape uplights: all year */
    evergreen:rnd(seed,241)<.4};
}
/* where the front-yard evergreen stands: out from a front corner, clear of the garage and the door */
function evergreenAt(b,sp){
  const d=(b.doors||[])[0]; if(!d) return null; const tx=-d.ny, ty=d.nx, mx=(d.x0+d.x1)/2, my=(d.y0+d.y1)/2;
  for(const off of (rnd(sp.seed,243)<.5?[3.2,-3.2,4.6,-4.6]:[-3.2,3.2,-4.6,4.6])){
    const x=mx+tx*off+d.nx*1.9, y=my+ty*off+d.ny*1.9;
    const hit=(b.garages||[]).some(g=>{ const gx=(g.x0+g.x1)/2, gy=(g.y0+g.y1)/2, w=Math.hypot(g.x1-g.x0,g.y1-g.y0)/2+1.2, al=(x-gx)*g.nx+(y-gy)*g.ny; return al>-1&&al<14&&Math.abs((x-gx)*g.ny-(y-gy)*g.nx)<w; });
    if(!hit&&!inOutline(b.p,x,y)) return {x,y,h:1.7+rnd(sp.seed,245)*1.1,r:.6+rnd(sp.seed,247)*.25};
  }
  return null;
}
function inOutline(p,x,y){ let c=false; for(let i=0,j=p.length-1;i<p.length;j=i++){ const xi=p[i][0],yi=p[i][1],xj=p[j][0],yj=p[j][1]; if(((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi)+xi)) c=!c; } return c; }

/* the roof's eaves and gable edges, from the slices the map draws (js/enh/buildings.js) */
function roofLights(b,sp,col,A){
  const rings=[]; for(const f of b.roof||[]){ const q=f.properties; if(!q.rf) continue;
    let r=f.geometry.coordinates[0].slice(0,-1).map(v=>[(v[0]-b.cx)*b.kx,(v[1]-b.cy)*b.ky]); let s=0;
    for(let i=0,j=r.length-1;i<r.length;j=i++) s+=(r[j][0]+r[i][0])*(r[i][1]-r[j][1]); if(s<0) r=r.reverse();   /* counter-clockwise */
    rings.push({r,b:q._b!==undefined?q._b:q.b}); }
  if(!rings.length) return false;
  const base=Math.min(...rings.map(o=>o.b)), eaves=rings.filter(o=>o.b<base+.02);
  const covered=(own,x,y,list)=>list.some(o=>o!==own&&inOutline(o.r,x,y));
  let i=0; const [fx,fy]=sp.fn;
  for(const e of eaves){ const r=e.r;
    for(let k=0;k<r.length;k++){ const p=r[k], q=r[(k+1)%r.length], dx=q[0]-p[0], dy=q[1]-p[1], L=Math.hypot(dx,dy); if(L<.5) continue;
      const nx=dy/L, ny=-dx/L; if(nx*fx+ny*fy<-.35) continue;                      /* the back of the house is left dark */
      i=string(A,[p[0]+nx*.09,p[1]+ny*.09,base-.04],[q[0]+nx*.09,q[1]+ny*.09,base-.04],.38,col,i,(x,y)=>!covered(e,x,y,eaves)); } }
  /* up the gables (and hips): each corner of a slice joined to the matching corner of the slice above */
  const levels=[...new Set(rings.map(o=>+o.b.toFixed(2)))].sort((a,c)=>a-c);
  for(let l=0;l+1<levels.length;l++){ const lo=rings.filter(o=>o.r.length===4&&Math.abs(o.b-levels[l])<.006), hi=rings.filter(o=>o.r.length===4&&Math.abs(o.b-levels[l+1])<.006), same=rings.filter(o=>Math.abs(o.b-levels[l])<.006);
    for(const e of lo) for(const p of e.r){ let n=null, bd=1.8; for(const h of hi) for(const q of h.r){ const d=Math.hypot(q[0]-p[0],q[1]-p[1]); if(d<bd){ bd=d; n=q; } }
      if(!n||p[0]*fx+p[1]*fy<0||covered(e,p[0],p[1],same)) continue;
      i=string(A,[p[0]+fx*.08,p[1]+fy*.08,levels[l]],[n[0]+fx*.08,n[1]+fy*.08,levels[l+1]],.4,col,i); } }
  return true;
}
function houseLights(b,sp,season){
  const B=bag(), seed=sp.seed, [fx,fy]=sp.fn;
  if(sp.up){                                                       /* uplights along the front, red and green at Christmas */
    let n=0; const p=b.p;
    for(let i=0;i<p.length&&n<5;i++){ const a=p[i], c=p[(i+1)%p.length], dx=c[0]-a[0], dy=c[1]-a[1], L=Math.hypot(dx,dy); if(L<2.4) continue;
      const nx=dy/L, ny=-dx/L; if(nx*fx+ny*fy<.7) continue;
      const m=L>7?2:1;
      for(let k=0;k<m&&n<5;k++){ const t=(k+.5)/m, x=a[0]+dx*t+nx*.55, y=a[1]+dy*t+ny*.55;
        if((b.garages||[]).some(g=>Math.hypot(x-(g.x0+g.x1)/2,y-(g.y0+g.y1)/2)<Math.hypot(g.x1-g.x0,g.y1-g.y0)/2+.8)) continue;
        uplight(B,x,y,nx,ny,Math.min(5.5,b.h-.2),season?(n%2?GREEN:RED):WHITE); n++; } } }
  if(!season||!sp.lit) return B;
  const sc=sp.scheme, one=c=>cyc([c]), alt=cyc([RED,GREEN]);
  const roofC=sc==='white'?one(WHITE):sc==='multi'?cyc(MULTI):sc==='rg'?alt:rnd(seed,205)<.5?one(WHITE):cyc(MULTI);
  const winC=sc==='white'?one(WHITE):sc==='multi'?(rnd(seed,207)<.5?cyc(MULTI):one(WHITE)):sc==='rg'?one(rnd(seed,207)<.5?GREEN:RED):one([WHITE,RED,GREEN][Math.floor(rnd(seed,207)*3)]);
  const trimC=sc==='white'?one(WHITE):alt;
  if(rnd(seed,211)<.92) roofLights(b,sp,roofC,B.big);
  if(rnd(seed,213)<.6){ let i=0;
    for(const w of b.win||[]){ const a=b.p[w.ei], c=b.p[(w.ei+1)%b.p.length]; if(!a||!c) continue; const dx=c[0]-a[0], dy=c[1]-a[1], L=Math.hypot(dx,dy)||1, ux=dx/L, uy=dy/L, nx=uy, ny=-ux;
      if(nx*fx+ny*fy<.7) continue;
      const at=(s,z)=>[a[0]+ux*s+nx*.13,a[1]+uy*s+ny*.13,z], s0=w.s0-.08, s1=w.s1+.08, z0=w.b-.08, z1=w.h+.08;
      i=string(B.small,at(s0,z0),at(s1,z0),.2,winC,i); i=string(B.small,at(s1,z0),at(s1,z1),.2,winC,i); i=string(B.small,at(s1,z1),at(s0,z1),.2,winC,i); i=string(B.small,at(s0,z1),at(s0,z0),.2,winC,i); } }
  if(rnd(seed,215)<.75){ let i=0;                                  /* garage doors, front door and porch: red and green in turn */
    for(const g of b.garages||[]){ const L=Math.hypot(g.x1-g.x0,g.y1-g.y0)||1, ux=(g.x1-g.x0)/L, uy=(g.y1-g.y0)/L, at=(s,z)=>[g.x0+ux*s+g.nx*.16,g.y0+uy*s+g.ny*.16,z];
      i=string(B.big,at(-.14,.1),at(-.14,2.3),.3,trimC,i); i=string(B.big,at(-.14,2.3),at(L+.14,2.3),.3,trimC,i); i=string(B.big,at(L+.14,2.3),at(L+.14,.1),.3,trimC,i); }
    for(const d of (b.doors||[]).slice(0,1)){ const L=Math.hypot(d.x1-d.x0,d.y1-d.y0)||1, ux=(d.x1-d.x0)/L, uy=(d.y1-d.y0)/L, at=(s,z,o)=>[d.x0+ux*s+d.nx*o,d.y0+uy*s+d.ny*o,z];
      if(d.porch){ const h=L/2, w=1.55;
        i=string(B.big,at(h-w,2.68,1.86),at(h+w,2.68,1.86),.26,trimC,i);
        for(const z of [-1,1]){ i=wrap(B.small,[at(h+z*(w-.22),.25,1.58),at(h+z*(w-.22),2.55,1.58)],.11,2.2,.14,trimC,i); i=string(B.big,at(h+z*w,2.68,1.86),at(h+z*w,2.68,.1),.3,trimC,i); } }
      i=string(B.small,at(-.14,.1,.13),at(-.14,2.45,.13),.18,trimC,i); i=string(B.small,at(-.14,2.45,.13),at(L+.14,2.45,.13),.18,trimC,i); i=string(B.small,at(L+.14,2.45,.13),at(L+.14,.1,.13),.18,trimC,i); } }
  return B;
}
/* the lit evergreen: a spiral of small bulbs down the cone */
function evergreenLights(B,s,sp){
  const col=sp.scheme==='white'?cyc([WHITE]):sp.scheme==='rg'?cyc([RED,GREEN]):cyc(MULTI), turns=6, n=Math.round(s.h*55);
  for(let k=0;k<n;k++){ const t=k/n, a=t*turns*6.283, r=s.r*(1-t*.85)+.07, z=.3+(s.h-.3)*t; put(B.small,s.x+Math.cos(a)*r,s.y+Math.sin(a)*r,z,col(k),1); }
  put(B.big,s.x,s.y,s.h+.08,WHITE,1);
}
/* draped: one string laid round the outside of the branches, climbing from the lowest limbs to the top in loose loops,
   hanging a little between the places where it rests on them */
function drape(a,t,col){
  const limbs=t.sk.limbs.slice(2), lo=t.sk.fork+.25, hi=t.sk.H-.35, TAU=6.283;
  const arms=limbs.map(l=>{ const e=l.p[l.p.length-1]; return {a:Math.atan2(e[1],e[0]),r:Math.hypot(e[0],e[1])}; });
  const reach=arms.reduce((m,l)=>Math.max(m,l.r),0), loops=3+rnd(t.seed,321)*1.5, a0=rnd(t.seed,323)*TAU;
  const at=u=>{ const g=a0+u*loops*TAU;                              /* u 0..1 from the bottom loop to the top */
    let near=0, w=0; for(const l of arms){ const k=Math.pow(Math.max(0,Math.cos(g-l.a)),4)+.05; near+=l.r*k; w+=k; }
    const r=(.55*reach+.45*near/w)*(1-.78*u)+.12, sag=Math.abs(Math.sin(u*loops*Math.PI*5))*.2*(1-u*.6);
    return [Math.cos(g)*r,Math.sin(g)*r,lo+(hi-lo)*u-sag]; };
  let p=at(0), i=0; const N=Math.round(loops*40);
  for(let k=1;k<=N;k++){ const q=at(k/N), L=Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2]); if(L<.17&&k<N) continue;
    const n=Math.max(1,Math.round(L/.17)); for(let j=0;j<n;j++){ const u=j/n; put(a,p[0]+(q[0]-p[0])*u,p[1]+(q[1]-p[1])*u,p[2]+(q[2]-p[2])*u,col(i),1); i++; } p=q; }
}
/* a parkway tree: strings up the trunk and round the branches, and sometimes an uplight at its foot */
/* Delta Sonic overdoes it in blue (owner 2026-12-18): every tree and bush on their lots */
function blueTree(t){ const B=bag(), limbs=t.sk.limbs, one=cyc([BLUE]);
  wrap(B.small,limbs[0].p,.21,5,.09,one,0); for(let n=1;n<limbs.length;n++) wrap(B.small,limbs[n].p,.11,4,.1,one,0); drape(B.small,t,one); return B; }
function blueBush(s){ const B=bag(), n=Math.round(s.h*150), one=cyc([BLUE]);
  for(let k=0;k<n;k++){ const t=k/n, a=t*9*6.283, r=s.r*(1-t*.8)+.08, z=.15+(s.h-.15)*t; put(B.small,Math.cos(a)*r,Math.sin(a)*r,z,one(k),1); }
  return B; }
const DS={spots:[],sites:'',trees:[],bushes:[]};
/* where their lots are (the car wash lookup, js/enh/carwash.js), and the landscaping: bushes along the walls, trees outside them */
function deltaSonic(){
  const raw=(window.WASH&&WASH.state.raw)||[];
  const near=raw.filter(w=>/delta\s*sonic/i.test((w.name||'')+' '+(w.brand||''))&&Math.hypot((w.lng-S.lng)*MLNG,(w.lat-S.lat)*MLAT)<350);
  DS.spots=near; if(!near.length||!window.ROOFS||!ROOFS.doorsNear||!window.PARKWAY) return;
  const recs=ROOFS.doorsNear().filter(r=>r.p&&r.kx&&!r.house&&near.some(w=>Math.hypot((r.cx-w.lng)*MLNG,(r.cy-w.lat)*MLAT)<60));
  const sig=near.map(w=>w.lat).join()+'|'+recs.map(r=>r.key).sort().join(); if(sig===DS.sites) return; DS.sites=sig;
  const trees=[], bushes=[], used=new Set();
  const free=(lng,lat,gap)=>{ const k=Math.round(lng*MLNG/gap)+','+Math.round(lat*MLAT/gap)+','+gap; if(used.has(k)) return false;
    if(bldClear(lng,lat)<.8||roadClear(lng,lat)<1) return false;
    for(const r of recs){ const x=(lng-r.cx)*r.kx, y=(lat-r.cy)*r.ky; if((r.garages||[]).some(g=>Math.abs((x-(g.x0+g.x1)/2)*g.ny-(y-(g.y0+g.y1)/2)*g.nx)<3)) return false; }
    used.add(k); return true; };
  const around=(r,step,off,fn)=>{ let p=r.p, a2=0; for(let i=0,j=p.length-1;i<p.length;j=i++) a2+=(p[j][0]+p[i][0])*(p[i][1]-p[j][1]); if(a2<0) p=p.slice().reverse();
    for(let i=0;i<p.length;i++){ const a=p[i], b=p[(i+1)%p.length], dx=b[0]-a[0], dy=b[1]-a[1], L=Math.hypot(dx,dy); if(L<1) continue;
      const n=Math.max(1,Math.round(L/step)); for(let k=0;k<n;k++){ const t=(k+.5)/n; fn(r.cx+(a[0]+dx*t+dy/L*off)/r.kx,r.cy+(a[1]+dy*t-dx/L*off)/r.ky); } } };
  for(const r of recs){
    around(r,1.8,1.3,(lng,lat)=>{ if(free(lng,lat,1.4)) bushes.push({lng,lat,h:.9+rnd(Math.round(lng*1e6),7)*.5,r:.55,blue:true}); });
    around(r,8,5,(lng,lat)=>{ if(free(lng,lat,6)) trees.push({lng,lat,seed:nk(lng.toFixed(5)+lat.toFixed(5)),street:'',kind:'maple',blue:true}); }); }
  if(!recs.length) for(const w of near) for(let i=0;i<10;i++){ const a=i*.628, lng=w.lng+Math.cos(a)*14/MLNG, lat=w.lat+Math.sin(a)*14/MLAT;
    if(free(lng,lat,4)) trees.push({lng,lat,seed:nk('ds'+i+w.lat),street:'',kind:'maple',blue:true}); }
  DS.trees=trees; DS.bushes=bushes; PARKWAY.setExtra(trees,bushes);
}
const onLot=(lng,lat)=>DS.spots.some(w=>Math.hypot((lng-w.lng)*MLNG,(lat-w.lat)*MLAT)<70);
function treeLights(t,house,season){
  const B=bag(), seed=t.seed, uni=unified(t.street);
  const lit=season&&level!=='off'&&(uni!=null||(house?house.lit&&rnd(seed,301)<.65:rnd(seed,303)<RATE[level]*.45));
  if(rnd(nk(t.street),41)<.1||rnd(seed,305)<.05){ const c=season?(rnd(seed,307)<.5?RED:GREEN):WHITE, a=rnd(seed,309)*6.283;
    uplight(B,Math.cos(a)*.7,Math.sin(a)*.7,-Math.cos(a),-Math.sin(a),3.8,c); }
  if(!lit) return B;
  let d=uni; if(d==null){ d=house&&house.scheme==='white'?0:house&&house.scheme==='multi'&&rnd(seed,311)<.6?7:Math.floor(rnd(seed,313)*TREE.length); }
  const D=TREE[d], limbs=t.sk.limbs, trunkOnly=uni==null&&rnd(seed,315)<.18;
  /* two ways of doing the branches: wound tight along each one, or draped round the outside (a unified street all the same) */
  const draped=uni!=null?rnd(nk(t.street),35)<.5:rnd(seed,317)<.4;
  wrap(B.small,limbs[0].p,.21,3.2,.13,D.trunk,0);
  if(!trunkOnly&&draped) drape(B.small,t,D.limb);
  else if(!trunkOnly){ let i=0; for(let n=1;n<limbs.length;n++) i=wrap(B.small,limbs[n].p,.1,2,.17,D.limb,i); }
  return B;
}

/* ---------- gathering everything near you ---------- */
const H={cache:new Map(),key:'',o:null,dirty:false,n:0,houses:0,litHouses:0,trees:0,pending:false};
function ground(lng,lat,e0){ if(!terrainOn) return 0; try{ return (map.queryTerrainElevation([lng,lat])||0)+e0; }catch(e){ return 0; } }
function build(){
  const recs=(window.ROOFS&&ROOFS.st0?ROOFS.st0():[]).filter(b=>b.house&&b.p&&b.kx);
  const season=inSeason()&&level!=='off', trees=window.PARKWAY?PARKWAY.trees:[];
  const names=(typeof roadGeo==='object'&&roadGeo.names)?roadGeo.names.length>0:false;
  const t0=performance.now(), big=[[],[]], small=[[],[]], beams=[], shrubs=[], houses=[];
  const ox=S.lng*MLNG, oy=S.lat*MLAT, e0=terrainOn?(map.transform.elevation||0):0, thin=POWER?2:1;
  H.pending=false; let nLit=0;
  const add=(B,lng,lat,kx,ky)=>{ const X=lng*MLNG-ox, Z=lat*MLAT-oy, sx=MLNG/(kx||MLNG), sy=MLAT/(ky||MLAT), el=ground(lng,lat,e0);
    for(const [src,dst,step] of [[B.big,big,thin],[B.small,small,thin]]) for(let i=0;i<src.length;i+=6*step){ dst[0].push(X+src[i]*sx,src[i+2]+el,-(Z+src[i+1]*sy)); dst[1].push(src[i+3],src[i+4],src[i+5]); }
    for(const q of B.beam) beams.push({x:X+q.x*sx,y:Z+q.y*sy,tx:q.tx,ty:q.ty,top:q.top,el,c:q.c}); };
  for(const b of recs){
    const roofN=(b.roof||[]).length, key='h'+b.key+'|'+roofN+'|'+(b.win||[]).length+'|'+season+level+(names?1:0);
    let C=H.cache.get(key);
    if(!C){ if(performance.now()-t0>7){ H.pending=true; continue; }
      const sp=houseSpec(b); C={sp,B:null,ev:null};
      if(sp){ C.B=houseLights(b,sp,season); if(sp.evergreen){ C.ev=evergreenAt(b,sp); if(C.ev&&season&&sp.lit) evergreenLights(C.B,C.ev,sp); } }
      H.cache.set(key,C); }
    if(!C.sp) continue;
    houses.push({lng:b.cx,lat:b.cy,sp:C.sp}); if(season&&C.sp.lit) nLit++;
    add(C.B,b.cx,b.cy,b.kx,b.ky);
    if(C.ev) shrubs.push({lng:b.cx+C.ev.x/b.kx,lat:b.cy+C.ev.y/b.ky,h:C.ev.h,r:C.ev.r});
  }
  if(window.PARKWAY) PARKWAY.setShrubs(shrubs);
  if(season) for(const s of DS.bushes){ if(Math.hypot((s.lng-S.lng)*MLNG,(s.lat-S.lat)*MLAT)>(POWER?150:260)) continue;
    const key='d'+s.lng+','+s.lat; let C=H.cache.get(key); if(!C){ C=blueBush(s); H.cache.set(key,C); } add(C,s.lng,s.lat,MLNG,MLAT); }
  let nT=0;
  for(const t of trees){
    const d=Math.hypot((t.lng-S.lng)*MLNG,(t.lat-S.lat)*MLAT); if(d>(POWER?150:260)) continue;
    let near=null, bd=28; for(const h of houses){ const q=Math.hypot((h.lng-t.lng)*MLNG,(h.lat-t.lat)*MLAT); if(q<bd){ bd=q; near=h.sp; } }
    const blue=season&&(t.blue||onLot(t.lng,t.lat));
    const key='t'+t.seed+'|'+(near?near.seed+(near.lit?'y':'n'):'-')+'|'+season+level+(blue?'b':'');
    let C=H.cache.get(key);
    if(!C){ if(performance.now()-t0>11){ H.pending=true; continue; } C=blue?blueTree(t):treeLights(t,near,season); H.cache.set(key,C); }
    if(C.small.length) nT++;
    add(C,t.lng,t.lat,MLNG,MLAT);
  }
  if(H.cache.size>3000) H.cache.clear();
  show(big,small,beams); H.o=[ox,oy]; H.houses=houses.length; H.litHouses=nLit; H.trees=nT; H.n=big[0].length/3+small[0].length/3+beams.length; H.dirty=true;
}

/* ---------- drawing in the car layer ---------- */
const G={big:null,small:null,beam:null,vis:false};
function bulbTex(){ const c=document.createElement('canvas'); c.width=c.height=64; const x=c.getContext('2d'), g=x.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(.3,'rgba(255,255,255,.95)'); g.addColorStop(.45,'rgba(255,255,255,.35)'); g.addColorStop(1,'rgba(255,255,255,0)');
  x.fillStyle=g; x.fillRect(0,0,64,64); return new THREE.CanvasTexture(c); }
function make(){
  const tex=bulbTex(), pts=()=>{ const o=new THREE.Points(new THREE.BufferGeometry(),new THREE.PointsMaterial({map:tex,vertexColors:true,size:1,sizeAttenuation:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,color:0xffffff}));
    o.frustumCulled=false; o.renderOrder=6; o.visible=false; scene.add(o); return o; };
  G.big=pts(); G.small=pts();
  G.beam=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:THREE.DoubleSide,
    /* light only: the colour is added and the canvas stays see-through (plain additive blending made the faint edges opaque black) */
    blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor}));
  G.beam.frustumCulled=false; G.beam.renderOrder=4; G.beam.visible=false; scene.add(G.beam);
}
function show(big,small,beams){
  if(typeof THREE==='undefined'||typeof scene==='undefined') return; if(!G.big) make();
  for(const [o,d] of [[G.big,big],[G.small,small]]){ const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(d[0],3)); g.setAttribute('color',new THREE.Float32BufferAttribute(d[1],3)); o.geometry.dispose(); o.geometry=g; }
  const pos=[], col=[], idx=[], ROWS=5, COLS=[-1,-.5,0,.5,1], CI=[0,.55,1,.55,0];
  for(const q of beams){ const base=pos.length/3, c=RGB[q.c], k=q.c===WHITE?.5:.62;
    for(let r=0;r<=ROWS;r++){ const t=r/ROWS, h=.2+(q.top-.2)*t, w=.18+t*(q.top*.3), f=Math.pow(1-t,1.2)*.95+.04;
      for(let i=0;i<5;i++){ const o=COLS[i]*w, I=CI[i]*f*k; pos.push(q.x+q.tx*o,h+q.el,-(q.y+q.ty*o)); col.push(c[0]*I,c[1]*I,c[2]*I); } }
    for(let r=0;r<ROWS;r++) for(let i=0;i<4;i++){ const a=base+r*5+i; idx.push(a,a+1,a+5,a+1,a+6,a+5); } }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('color',new THREE.Float32BufferAttribute(col,3)); g.setIndex(idx);
  G.beam.geometry.dispose(); G.beam.geometry=g;
}
const dark=()=>!!(YD.AT&&YD.AT.k>.55);
const wants=()=>H.n>0&&dark()&&!flying()&&!(window.WALK&&WALK.inside&&WALK.inside.rec);
FRAME_HOOKS.push(function holidayLights(){
  if(!G.big) return false;
  const want=wants(); let changed=H.dirty; H.dirty=false;
  if(want!==G.vis){ G.vis=want; for(const o of [G.big,G.small,G.beam]) o.visible=want; changed=true; }
  if(!want||!H.o) return changed;
  const m=mpp(S.lat,S.zoom), b=rad(S.camB), sb=Math.sin(b), cb=Math.cos(b), e=terrainOn?(map.transform.elevation||0):0;
  const dx=H.o[0]-S.lng*MLNG, dy=H.o[1]-S.lat*MLAT, t=Math.tan(rad(camera.fov)/2);
  for(const o of [G.big,G.small,G.beam]){ o.position.set((dx*cb-dy*sb)/m,-e/m,-(dx*sb+dy*cb)/m); o.rotation.set(0,b,0); o.scale.setScalar(1/m); }
  G.big.material.size=.42/m/t; G.small.material.size=.26/m/t;
  return changed;
});
let was='';
onTick(800,function holidayTick(){
  if(!window.ROOFS||flying()) return;
  safe('delta sonic',deltaSonic);
  const key=[ROOFS.state.setT||0,window.PARKWAY?PARKWAY.ver:0,inSeason(),level,POWER,dark(),terrainOn,(typeof roadGeo==='object'&&roadGeo.names&&roadGeo.names.length)?1:0].join('|');
  const moved=H.o?Math.hypot(H.o[0]-S.lng*MLNG,H.o[1]-S.lat*MLAT):1e9;
  if(!dark()){ if(key!==was){ was=key; safe('holiday shrubs',build); } return; }
  if(key!==was||H.pending||moved>250){ was=key; safe('holiday lights',build); }
});

/* ⚙️ View → Holiday lights */
onReady(function holidayPick(){
  const pk=document.getElementById('xmasPick'), st=document.getElementById('xmasStat');
  const paint=()=>{ if(pk) for(const b of pk.querySelectorAll('button')) b.classList.toggle('on',b.dataset.xmas===level);
    if(st) st.textContent=(inSeason()?'In season now':'Shows Thanksgiving to January 15')+' · after dark'; };
  if(pk) pk.addEventListener('click',e=>{ e.stopPropagation(); const b=e.target.closest('button[data-xmas]'); if(!b) return; level=b.dataset.xmas; try{ localStorage.setItem('ydXmas',level); }catch(_){} H.cache.clear(); was=''; paint(); });
  paint();
});
window.HOLIDAY={wants,inSeason,state:H,build,get level(){ return level; },setLevel(v){ if(v in RATE){ level=v; H.cache.clear(); was=''; } }};
})();
