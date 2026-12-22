/* Walls and the whole car (owner 2026-12-21, "start phase 3"). game.js used to check only the middle of the nose against buildings and threw
   the car straight back off any wall, so its corners and sides went through walls and a light brush was a full stop. With ⚙️ Realistic
   driving on, game.js now asks WALLS.touch first, each time the car moves:
   - the car's outline (nose, tail, corners, doors) against the footprints near it (cockpit.js blocksNear: map data, never the screen), and
     the footprints' own corners against the car's sides;
   - a glancing touch slides: the car is moved out of the wall, loses the speed that went into it, and its nose is eased round to run along it;
   - square on (more than ~50 degrees), or wedged between two walls: null-slide, game.js stops it and bounces it as before.
   A point that was already inside before the move is left alone, so you can always drive out. The openings of garages, car washes and
   drive-throughs rule instead of the walls (game.js asks this only when none of them does). No scores, just feel. */
(()=>{
'use strict';
const HW=.95;                                                     // half the car's width, metres (mirrors fold)
/* a footprint feature in metres, one entry per building: the map packs hundreds of buildings into one feature */
function local(f){ if(f._wl) return f._wl; const g=f.geometry, pls=!g?[]:g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[], out=[];
  const kx=111320*Math.cos(S.lat*Math.PI/180);
  for(const pl of pls){ const o=pl[0]&&pl[0][0]; if(!o||pl[0].length<4) continue; const bb=[1e9,1e9,-1e9,-1e9];
    const P=[pl.map(r=>r.map(p=>{ const x=(p[0]-o[0])*kx, y=(p[1]-o[1])*111320; if(x<bb[0])bb[0]=x; if(x>bb[2])bb[2]=x; if(y<bb[1])bb[1]=y; if(y>bb[3])bb[3]=y; return [x,y]; }))];
    out.push({P,o,kx,bb}); }
  return f._wl=out; }
const inP=(P,x,y)=>P.some(pl=>inPoly(x,y,pl));
/* the nearest wall of a footprint to a point inside it: how deep, and the way out */
function wayOut(P,x,y){ let d=1e9, nx=0, ny=0;
  for(const pl of P){ const r=pl[0]; if(!r) continue; for(let i=1;i<r.length;i++){ const ax=r[i-1][0], ay=r[i-1][1], dx=r[i][0]-ax, dy=r[i][1]-ay, L=dx*dx+dy*dy; if(L<1e-6) continue;
      const t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/L)), qx=ax+dx*t-x, qy=ay+dy*t-y, q=Math.hypot(qx,qy); if(q<d&&q>1e-6){ d=q; nx=qx/q; ny=qy/q; } } }
  return d<1e8?{d,nx,ny}:null; }
/* oLng,oLat -> nLng,nLat: the move; h: the way the car goes (radians); L: half its length; v: speed. Returns null (no wall), or
   {stop:true} (square on), or {lng,lat: moved clear, v, turn: degrees, into: 0..1 how squarely} */
function touch(oLng,oLat,nLng,nLat,h,L,v,dt){
  const fs=bldNear(nLng,nLat); if(!fs.length) return null;
  const sh=Math.sin(h), ch=Math.cos(h), sg=v<0?-1:1, tx=sh*sg, ty=ch*sg, kx=111320*Math.cos(nLat*Math.PI/180);
  const pts=[[0,L],[-HW,L-.15],[HW,L-.15],[-HW,0],[HW,0],[-HW,-L+.15],[HW,-L+.15],[0,-L]], cand=[];
  for(const f of fs) for(const W of local(f)){ const cx=(nLng-W.o[0])*W.kx, cy=(nLat-W.o[1])*111320; if(cx<W.bb[0]-L-1||cx>W.bb[2]+L+1||cy<W.bb[1]-L-1||cy>W.bb[3]+L+1) continue;
    const ox=(oLng-W.o[0])*W.kx, oy=(oLat-W.o[1])*111320; if(inP(W.P,ox,oy)) return null;                 // inside one already: game.js decides
    cand.push({W,cx,cy,ox,oy}); }
  if(!cand.length) return null;
  let mx=0, my=0, into=0, hitAny=false, nX=0, nY=0;
  for(let it=0;it<4;it++){ let best=null;
    for(const c of cand){ const X=c.cx+mx, Y=c.cy+my, P=c.W.P;
      for(const [l,f] of pts){ const px=X+ch*l+sh*f, py=Y-sh*l+ch*f; if(!inP(P,px,py)) continue;
        if(inP(P,c.ox+ch*l+sh*f,c.oy-sh*l+ch*f)) continue;
        const w=wayOut(P,px,py); if(w&&(!best||w.d>best.d)) best=w; }
      for(const pl of P) for(const r of pl[0]||[]){ const dx=r[0]-X, dy=r[1]-Y, f=dx*sh+dy*ch, l=dx*ch-dy*sh; if(Math.abs(f)>=L-.1||Math.abs(l)>=HW) continue;   /* a building's corner in the car's side */
        const qx=r[0]-c.ox, qy=r[1]-c.oy; if(Math.abs(qx*sh+qy*ch)<L-.1&&Math.abs(qx*ch-qy*sh)<HW) continue;
        const s=l>0?-1:1, d=HW-Math.abs(l), e=L-Math.abs(f); const w=e<d&&f*sg>0?{d:e,nx:-tx,ny:-ty}:{d,nx:ch*s,ny:-sh*s}; if(!best||w.d>best.d) best=w; } }
    if(!best) break; hitAny=true;
    const k=-(tx*best.nx+ty*best.ny); if(k>.77) return {stop:true,into:k}; if(it===3) return {stop:true,into:1};
    if(k>into){ into=k; nX=best.nx; nY=best.ny; }
    mx+=best.nx*(best.d+.02); my+=best.ny*(best.d+.02); }
  if(!hitAny) return null;
  let turn=0; if(into>.01){ const ax=tx+nX*into, ay=ty+nY*into; turn=Math.atan2(ax,ay)-Math.atan2(tx,ty); turn=Math.atan2(Math.sin(turn),Math.cos(turn))*Math.min(1,dt*7)*180/Math.PI; }
  return {lng:nLng+mx/kx,lat:nLat+my/111320,v:v*Math.sqrt(Math.max(.05,1-into*into))*Math.exp(-dt*(.5+1.5*into)),turn,into}; }
window.WALLS={touch:(...a)=>{ try{ return touch(...a); }catch(e){ if(!touch.err){ touch.err=1; console.warn('walls',e); } return null; } }};
})();
