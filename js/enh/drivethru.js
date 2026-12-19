/* Drive-through openings and car wash signs at Delta Sonic (owner 2026-12-18: "for the areas where the road goes to the
   building it should have openings to pull in when driving the car"; "there should be an obvious sign or signs directing to
   the car wash entrance").
   From the lot's buildings and drives (js/enh/dslights.js): wherever a mapped drive meets or crosses a building's outline there
   is an opening. js/enh/buildings.js cuts it out of the outside walls (notch) and puts no door or window over it (blocks);
   the car may drive in and out through it (gate, js/game.js) and the room is shown round it (js/enh/walk.js). A one-way
   building passage says which end of a wash tunnel is the entrance (washDir, js/enh/carwash.js). Signs stand along the drive
   that leads there, over the entrance and the exit, and over the other openings (canvas boards in the car layer). */
(()=>{
'use strict';
const {safe,onTick}=YD;
const MLAT=111320, TALL=3.8, WIDE=4.2;
const D={list:[],ver:0,sig:'',signs:[],g:null};

const segPt=(x,y,a,b)=>{ const dx=b[0]-a[0], dy=b[1]-a[1], L=dx*dx+dy*dy||1, t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/L)); return [a[0]+t*dx,a[1]+t*dy]; };
const inP=(p,x,y)=>{ let c=false; for(let i=0,j=p.length-1;i<p.length;j=i++){ const a=p[i],b=p[j]; if(((a[1]>y)!==(b[1]>y))&&(x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])) c=!c; } return c; };
const area=p=>{ let s=0; for(let i=0;i<p.length;i++){ const a=p[i], b=p[(i+1)%p.length]; s+=a[0]*b[1]-b[0]*a[1]; } return s/2; };
/* nearest spot on an outline: {d, x, y, i, ux, uy (along the edge), nx, ny (outward)} */
function nearest(p,x,y){ const ccw=area(p)>0?1:-1; let best=null;
  for(let i=0;i<p.length;i++){ const a=p[i], b=p[(i+1)%p.length], L=Math.hypot(b[0]-a[0],b[1]-a[1]); if(L<.01) continue; const q=segPt(x,y,a,b), d=Math.hypot(q[0]-x,q[1]-y);
    if(!best||d<best.d){ const ux=(b[0]-a[0])/L, uy=(b[1]-a[1])/L; best={d,x:q[0],y:q[1],i,ux,uy,nx:uy*ccw,ny:-ux*ccw}; } }
  return best; }
function cross(a,b,c,d){ const rx=b[0]-a[0], ry=b[1]-a[1], sx=d[0]-c[0], sy=d[1]-c[1], den=rx*sy-ry*sx; if(Math.abs(den)<1e-9) return null;
  const t=((c[0]-a[0])*sy-(c[1]-a[1])*sx)/den, u=((c[0]-a[0])*ry-(c[1]-a[1])*rx)/den; return t>=0&&t<=1&&u>=0&&u<=1?[a[0]+rx*t,a[1]+ry*t]:null; }

/* ---------- finding the openings of one lot ---------- */
function analyse(s){
  const blds=(s.blds||[]).filter(b=>b.t.building!=='roof'&&b.p.some(q=>(s.lots||[]).some(l=>inP(l,q[0],q[1])))), out=[];
  for(const b of blds){ const p=b.p.slice(0,-1), ops=[];
    const add=(x,y)=>{ const n=nearest(p,x,y); if(!n||ops.some(o=>Math.hypot(o.x-n.x,o.y-n.y)<3.5)) return; ops.push(n); };
    for(const r of s.roads){ const l=r.p, pass=r.t.tunnel==='building_passage';
      for(const e of [0,l.length-1]){ const n=nearest(p,l[e][0],l[e][1]); if(n&&n.d<(pass?4:2)) add(l[e][0],l[e][1]); }
      for(let i=0;i+1<l.length;i++) for(let j=0;j<p.length;j++){ const c=cross(l[i],l[i+1],p[j],p[(j+1)%p.length]); if(c) add(c[0],c[1]); } }
    if(ops.length) out.push({p,ops,wash:false}); }
  /* wash passages: a one-way drive through a building */
  const washes=[]; for(const r of s.roads){ if(r.t.tunnel!=='building_passage') continue; const l=r.t.oneway==='-1'?r.p.slice().reverse():r.p, a=l[0], z=l[l.length-1];
    const b=out.find(b=>nearest(b.p,a[0],a[1]).d<4&&nearest(b.p,z[0],z[1]).d<4); if(!b) continue; b.wash=true; washes.push({b,a,z,line:l}); }
  const roofs=(s.blds||[]).filter(b=>b.t.building==='roof').map(b=>b.p);          /* the pump canopy: drive under it */
  return {s,blds:out,washes,roofs}; }

/* ---------- matching against the game's own outlines and walls ---------- */
const toLL=(s,x,y)=>[s.lng+x/s.kx,s.lat+y/MLAT];
function near(lng,lat){ return D.list.find(L=>Math.abs(lng-L.s.lng)*L.s.kx<400&&Math.abs(lat-L.s.lat)*MLAT<400); }
/* is a wall piece (middle at lng/lat, half as long as `half`, bottom at b metres) over an opening? */
function blocks(lng,lat,half,b){ if(b>=TALL) return false; const L=near(lng,lat); if(!L) return false; const x=(lng-L.s.lng)*L.s.kx, y=(lat-L.s.lat)*MLAT;
  for(const bl of L.blds) if(!bl.wash) for(const o of bl.ops){ const dx=x-o.x, dy=y-o.y; if(Math.abs(dx*o.ux+dy*o.uy)<WIDE/2+half&&Math.abs(dx*o.nx+dy*o.ny)<2) return true; }
  return false; }
/* the outline (lng/lat, closed) with a recess at each opening, for the walls below the header; null when it has none */
function notch(ring){ const L=near(ring[0][0],ring[0][1]); if(!L) return null; const s=L.s, p=ring.slice(0,-1).map(q=>[(q[0]-s.lng)*s.kx,(q[1]-s.lat)*MLAT]), per={};
  let any=false; const ccw=area(p)>0?1:-1;
  for(const bl of L.blds) if(!bl.wash) for(const o of bl.ops){ const n=nearest(p,o.x,o.y); if(!n||n.d>3||Math.abs(n.ux*o.ux+n.uy*o.uy)<.8) continue;
    const a=p[n.i], b=p[(n.i+1)%p.length], E=Math.hypot(b[0]-a[0],b[1]-a[1]); if(E<3) continue;
    const w=Math.min(WIDE,E-.6), c=Math.max(w/2+.3,Math.min(E-w/2-.3,(n.x-a[0])*n.ux+(n.y-a[1])*n.uy));
    let deep=60; const mx=a[0]+n.ux*c, my=a[1]+n.uy*c; for(let j=0;j<p.length;j++){ if(j===n.i) continue; const q=cross([mx,my],[mx-n.nx*60,my-n.ny*60],p[j],p[(j+1)%p.length]); if(q) deep=Math.min(deep,Math.hypot(q[0]-mx,q[1]-my)); }
    (per[n.i]=per[n.i]||[]).push({s0:c-w/2,s1:c+w/2,d:Math.min(7,deep*.4),n}); any=true; }
  if(!any) return null; const out=[];
  for(let i=0;i<p.length;i++){ const a=p[i]; out.push(a); let t=0;
    for(const g of (per[i]||[]).sort((x,y)=>x.s0-y.s0)){ const s0=Math.max(g.s0,t+.1); if(g.s1-s0<2) continue; const {ux,uy}=g.n, nx=uy*ccw, ny=-ux*ccw, at=(u,d)=>[a[0]+ux*u-nx*d,a[1]+uy*u-ny*d];
      out.push(at(s0,0),at(s0,g.d),at(g.s1,g.d),at(g.s1,0)); t=g.s1; } }
  const r=out.map(q=>toLL(s,q[0],q[1])); r.push(r[0]); return r; }

/* ---------- driving in and out (js/game.js collision, after the wash lane) ---------- */
function gate(lat,lng,nLat,nLng,ahead){ const L=near(lng,lat); if(!L) return null; const s=L.s, xy=(la,ln)=>[(ln-s.lng)*s.kx,(la-s.lat)*MLAT];
  const c=xy(lat,lng), a=xy(ahead[1],ahead[0]);
  if(L.roofs.some(p=>inP(p,a[0],a[1])||inP(p,c[0],c[1]))) return 'pass';
  for(const bl of L.blds){ if(bl.wash) continue; const cIn=inP(bl.p,c[0],c[1]), aIn=inP(bl.p,a[0],a[1]), na=nearest(bl.p,a[0],a[1]);
    if(!cIn&&!aIn&&na.d>.8) continue;
    const door=bl.ops.some(o=>{ for(const q of [a,c]){ const dx=q[0]-o.x, dy=q[1]-o.y; if(Math.abs(dx*o.ux+dy*o.uy)<WIDE/2+.2&&Math.abs(dx*o.nx+dy*o.ny)<7) return true; } return false; });
    if(door) return 'pass';
    if(cIn&&aIn&&na.d>.8) return 'pass';
    return cIn||aIn?'wall':null; }
  return null; }

/* the direction along a wash site's long axis that the mapped one-way passage drives: +1, -1 or 0 (not mapped) */
function washDir(w){ for(const L of D.list) for(const q of L.washes){ const m=toLL(L.s,(q.a[0]+q.z[0])/2,(q.a[1]+q.z[1])/2);
    if(Math.hypot((m[0]-w.rec.cx-w.o.cx/w.rec.kx)*L.s.kx,(m[1]-w.rec.cy-w.o.cy/w.rec.ky)*MLAT)>40) continue;
    const d=(q.z[0]-q.a[0])*w.o.ux+(q.z[1]-q.a[1])*w.o.uy; if(Math.abs(d)>5) return d>0?1:-1; }
  return 0; }

/* the wash lane and its two doorways (js/enh/carwash.js works them out from the outline) moved sideways onto the mapped
   passage, so they sit where the drive is drawn */
function alignWash(){ if(!window.WASH) return;
  for(const w of WASH.state.sites){ if(w.kind!=='tunnel'||w.mapped===D.ver||!w.doors) continue; const r=w.rec, o=w.o;
    for(const L of D.list) for(const q of L.washes){ const m=toLL(L.s,(q.a[0]+q.z[0])/2,(q.a[1]+q.z[1])/2), x=(m[0]-r.cx)*r.kx-o.cx, y=(m[1]-r.cy)*r.ky-o.cy;
      if(Math.hypot(x,y)>40) continue; const off=-x*o.uy+y*o.ux; w.mapped=D.ver; const dir=washDir(w); if(dir&&dir!==w.e0){ w.e0=dir; WASH.rewall(); }   /* the equipment is laid out from the entrance end */
       if(Math.abs(off)<.3||Math.abs(off)>8) continue;
      o.cx-=o.uy*off; o.cy+=o.ux*off;
      for(const g of w.doors){ const gw=Math.hypot(g.x1-g.x0,g.y1-g.y0), n=nearest(r.p,(g.x0+g.x1)/2-o.uy*off,(g.y0+g.y1)/2+o.ux*off); if(!n) continue;
        const a=r.p[n.i], b=r.p[(n.i+1)%r.p.length], E=Math.hypot(b[0]-a[0],b[1]-a[1]), wd=Math.min(gw,E-.8), c=Math.max(wd/2+.4,Math.min(E-wd/2-.4,(n.x-a[0])*n.ux+(n.y-a[1])*n.uy));
        Object.assign(g,{ei:n.i,s0:c-wd/2,s1:c+wd/2,x0:a[0]+n.ux*(c-wd/2),y0:a[1]+n.uy*(c-wd/2),x1:a[0]+n.ux*(c+wd/2),y1:a[1]+n.uy*(c+wd/2),nx:n.nx,ny:n.ny}); }
      WASH.rewall();
      if(window.WALK&&WALK.redrawInside&&WALK.inside&&WALK.inside.rec===r) WALK.redrawInside(); } } }

/* ---------- the openings on the walk-in records, so the room shows them ---------- */
let GK=9300000;
function bind(){ if(!window.ROOFS||!ROOFS.doorsNear||!D.list.length) return;
  for(const r of ROOFS.doorsNear()){ if(!r.p||!r.kx||r.wash||r.thru||r.house) continue; const L=near(r.cx,r.cy); if(!L) continue; const s=L.s, adds=[];
    for(const bl of L.blds){ if(bl.wash) continue; for(const o of bl.ops){ const g=toLL(s,o.x,o.y), x=(g[0]-r.cx)*r.kx, y=(g[1]-r.cy)*r.ky, n=nearest(r.p,x,y);
        if(!n||n.d>3) continue; const a=r.p[n.i], b=r.p[(n.i+1)%r.p.length], E=Math.hypot(b[0]-a[0],b[1]-a[1]); if(E<3) continue;
        const w=Math.min(WIDE,E-.6), c=Math.max(w/2+.3,Math.min(E-w/2-.3,(n.x-a[0])*n.ux+(n.y-a[1])*n.uy)), s0=c-w/2, s1=c+w/2;
        adds.push({ei:n.i,s0,s1,x0:a[0]+n.ux*s0,y0:a[1]+n.uy*s0,x1:a[0]+n.ux*s1,y1:a[1]+n.uy*s1,nx:n.nx,ny:n.ny,gk:GK++,col:'#8e959c',D:12,fixed:true,thru:true}); } }
    if(!adds.length) continue;
    r.garages=(r.garages||[]).concat(adds); r.thru=true;
    r.doors=(r.doors||[]).filter(d=>!adds.some(g=>Math.hypot((d.x0+d.x1-g.x0-g.x1)/2,(d.y0+d.y1-g.y0-g.y1)/2)<3));
    if(window.GARAGE&&GARAGE.state) for(const g of adds) GARAGE.state.o[g.gk]=1; } }
FRAME_HOOKS.push(function thruRoom(){ if(mode!=='car'||!window.WALK||!WALK.setInside||!window.ROOFS||!D.list.length) return false;
  const cur=WALK.inside&&WALK.inside.rec; if(cur&&!cur.thru) return false;
  for(const r of ROOFS.doorsNear()){ if(!r.thru||!r.kx||Math.abs(r.cx-S.lng)*r.kx>120||Math.abs(r.cy-S.lat)*r.ky>120) continue;
    if(cur!==r&&WALK.inRec(r,S.lat,S.lng)){ WALK.setInside(r); return true; } }
  return false; });

/* ---------- signs ---------- */
function board(lines,bg,w){ const c=document.createElement('canvas'), H=128*lines.length+32; c.width=1024; c.height=H; const x=c.getContext('2d');
  x.fillStyle=bg; x.fillRect(0,0,1024,H); x.strokeStyle='#ffffff'; x.lineWidth=14; x.strokeRect(14,14,996,H-28); x.fillStyle='#ffffff'; x.textAlign='center'; x.textBaseline='middle';
  lines.forEach((t,i)=>{ let px=112; do{ x.font='bold '+px+'px Arial, sans-serif'; px-=4; }while(x.measureText(t).width>940&&px>30); x.fillText(t,512,16+128*i+66); });
  const tex=new THREE.CanvasTexture(c); tex.anisotropy=4; return {tex,w,h:w*H/1024}; }
/* a board facing (fx,fy) (metres east, north) with its bottom z metres up; posts when it stands on the ground */
function sign(G,at,fx,fy,z,B,posts){ const g=new THREE.Group(), m=new THREE.MeshBasicMaterial({map:B.tex});
  const face=new THREE.Mesh(new THREE.PlaneGeometry(B.w,B.h),m); face.position.set(0,z+B.h/2,.04); g.add(face);
  const back=new THREE.Mesh(new THREE.PlaneGeometry(B.w,B.h),new THREE.MeshBasicMaterial({color:0x0b2f73})); back.position.set(0,z+B.h/2,-.04); back.rotation.y=Math.PI; g.add(back);
  if(posts) for(const k of [-.35,.35]){ const p=new THREE.Mesh(new THREE.BoxGeometry(.14,z,.08),new THREE.MeshBasicMaterial({color:0x9aa0a6})); p.position.set(B.w*k,z/2,0); g.add(p); }
  g.position.set(at[0],0,-at[1]); g.rotation.y=Math.atan2(fx,-fy); g.traverse(o=>{ o.frustumCulled=false; o.renderOrder=3; }); G.add(g); }
/* a painted frame round an opening, so it reads as a way in from down the drive */
function frame(G,o,col){ const g=new THREE.Group(), m=new THREE.MeshBasicMaterial({color:col});
  for(const [w,h,x,y] of [[.3,TALL,-WIDE/2,TALL/2],[.3,TALL,WIDE/2,TALL/2],[WIDE+.3,.3,0,TALL-.15]]){ const p=new THREE.Mesh(new THREE.BoxGeometry(w,h,.2),m); p.position.set(x,y,0); g.add(p); }
  g.position.set(o.x+o.nx*.1,0,-(o.y+o.ny*.1)); g.rotation.y=Math.atan2(o.nx,-o.ny); g.traverse(c=>{ c.frustumCulled=false; c.renderOrder=2; }); G.add(g); }
const unit=(x,y)=>{ const L=Math.hypot(x,y)||1; return [x/L,y/L]; };
/* the drive leading to a wash entrance, walked backwards from it: points from the door outwards, up to ~130 m */
function approach(s,q){ const pts=[q.a]; let cur=q.a, len=0; const used=new Set();
  while(len<130){ let next=null, bd=-2; const head=pts.length>1?unit(cur[0]-pts[pts.length-2][0],cur[1]-pts[pts.length-2][1]):unit(q.a[0]-q.z[0],q.a[1]-q.z[1]);
    for(const r of s.roads){ if(used.has(r)||r.t.tunnel) continue; const l=r.p, ends=r.t.oneway==='yes'?[l.length-1]:[0,l.length-1];
      for(const e of ends){ if(Math.hypot(l[e][0]-cur[0],l[e][1]-cur[1])>1.5) continue; const line=e?l.slice().reverse():l, u=unit(line[1][0]-cur[0],line[1][1]-cur[1]), d=u[0]*head[0]+u[1]*head[1]+(r.t.oneway==='yes'?1:0); if(d>bd){ bd=d; next={r,line}; } } }
    if(!next) break; used.add(next.r); for(const p of next.line.slice(1)){ len+=Math.hypot(p[0]-cur[0],p[1]-cur[1]); pts.push(p); cur=p; } }
  return pts; }
function along(pts,dist){ let left=dist; for(let i=0;i+1<pts.length;i++){ const a=pts[i], b=pts[i+1], L=Math.hypot(b[0]-a[0],b[1]-a[1]); if(left<=L&&L>0){ const k=left/L; return {p:[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k],t:unit(a[0]-b[0],a[1]-b[1])}; } left-=L; } return null; }
function makeSigns(L){ const G=new THREE.Group(), s=L.s, BLUE='#0b3fae';
  for(const q of L.washes){ const bl=q.b, inN=nearest(bl.p,q.a[0],q.a[1]), outN=nearest(bl.p,q.z[0],q.z[1]);
    sign(G,[inN.x+inN.nx*.3,inN.y+inN.ny*.3],inN.nx,inN.ny,TALL,board(['CAR WASH','ENTRANCE ▼'],BLUE,8));
    sign(G,[outN.x+outN.nx*.3,outN.y+outN.ny*.3],outN.nx,outN.ny,TALL,board(['EXIT ONLY'],'#b3261e',6));
    const pts=approach(s,q); let total=0; for(let i=0;i+1<pts.length;i++) total+=Math.hypot(pts[i+1][0]-pts[i][0],pts[i+1][1]-pts[i][1]);
    for(const d of [55,125]){ const k=Math.min(d,total-2), at=along(pts,k); if(!at) continue;   /* two on the way in (owner 2026-12-18: not every few metres), then the one over the door */
      /* t = the way a driver is heading here; the sign stands to their right, facing them; the arrow says which way the drive goes next */
      const ahead=along(pts,Math.max(0,k-18)), t=at.t, u=ahead?unit(ahead.p[0]-at.p[0],ahead.p[1]-at.p[1]):t, turn=t[0]*u[1]-t[1]*u[0];
      const arrow=turn>.3?'◀ CAR WASH':turn<-.3?'CAR WASH ▶':'CAR WASH ▲';
      sign(G,[at.p[0]+t[1]*4.2,at.p[1]-t[0]*4.2],-t[0],-t[1],1.6,board([arrow,'ENTRANCE'],BLUE,4.2),true);
      if(k<d) break; } }
  for(const bl of L.blds) if(!bl.wash) for(const o of bl.ops) frame(G,o,0x1f7a46);   /* not on a wash mouth: it stays clear */
  for(const bl of L.blds){ if(bl.wash) continue; const B=board(['DETAIL CENTER','DRIVE IN'],'#14532d',4.4);
    const o=bl.ops.find(o=>o.ny<0)||bl.ops[0]; sign(G,[o.x+o.nx*.25,o.y+o.ny*.25],o.nx,o.ny,TALL,B); }   /* one per building */
  return G; }

onTick(1000,function driveThru(){ if(typeof S==='undefined'||!window.DSLIGHTS||!DSLIGHTS.sites) return;
  const ready=DSLIGHTS.sites().filter(s=>s.blds), sig=ready.map(s=>s.lat+','+s.lng).join(';');
  if(sig!==D.sig){ D.sig=sig; D.list=ready.map(analyse); D.ver++;
    if(D.g){ scene.remove(D.g); D.g=null; }
    if(D.list.length&&typeof THREE!=='undefined'){ D.g=new THREE.Group(); for(const L of D.list){ const g=safe('wash signs',()=>makeSigns(L)); if(g){ g.userData.s=L.s; D.g.add(g); } } scene.add(D.g); }
    if(window.ROOFS){ ROOFS.walls.cache.clear(); ROOFS.walls.sig=''; ROOFS.redo(null); }
    dirty=true; }
  safe('wash lane',alignWash); bind(); });
FRAME_HOOKS.push(function thruSigns(){ if(!D.g) return false;
  const m=mpp(S.lat,S.zoom), b=rad(S.camB), sb=Math.sin(b), cb=Math.cos(b), e=terrainOn?(map.transform.elevation||0):0;
  for(const g of D.g.children){ const s=g.userData.s, dx=s.lng*MLNG-S.lng*MLNG, dy=s.lat*MLAT-S.lat*MLAT;
    g.visible=mode!=='glider'&&Math.hypot(dx,dy)<700; let y=0; if(terrainOn) try{ y=(map.queryTerrainElevation([s.lng,s.lat])||0); }catch(_){}
    g.position.set((dx*cb-dy*sb)/m,y/m,-(dx*sb+dy*cb)/m); g.rotation.set(0,b,0); g.scale.setScalar(1/m); }
  return false; });

window.DRIVETHRU={get ver(){ return D.ver; },state:D,TALL,
  blocks:(...a)=>{ try{ return blocks(...a); }catch(e){ return false; } },
  notch:r=>{ try{ return notch(r); }catch(e){ console.warn('notch',e); return null; } },
  gate:(...a)=>{ try{ return gate(...a); }catch(e){ console.warn('thru gate',e); return null; } },
  washDir:w=>{ try{ return washDir(w); }catch(e){ return 0; } }};
})();
