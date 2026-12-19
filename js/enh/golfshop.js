/* The golf pro shop, inside (owner 2026-12-17: "the proshop sign ... should sit on top of the building and can you have the
   checkin have a desk in that building where you check in?"). js/enh/golf.js picks the building (a mapped clubhouse, or the
   best building by the parking lot) and draws the roof sign; this module works on that building's walk-in record
   (ROOFS.doorsNear(), like js/enh/schools.js): it furnishes the rooms as a golf pro shop (interiors.js type `proshop`: the
   check-in desk by the door, club bags, shirts, a putting mat), makes sure the door on the parking-lot side is a real door,
   and moves the sign's canopy to it. js/enh/golfround.js offers Check in when you stand inside, by the desk.
   A clubhouse golf.js had to build itself (nothing mapped near the lot) has no rooms: you check in at its door. */
(()=>{
'use strict';
const {safe,onTick}=YD;
const hyp=Math.hypot, DOOR=2.2;
let DK=9.6e8;
function inP(p,x,y){ let c=false; for(let i=0,j=p.length-1;i<p.length;j=i++){ const a=p[i],b=p[j]; if(((a[1]>y)!==(b[1]>y))&&(x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])) c=!c; } return c; }
const edge=(p,i)=>{ const a=p[i], b=p[(i+1)%p.length], L=hyp(b[0]-a[0],b[1]-a[1])||1e-6, ux=(b[0]-a[0])/L, uy=(b[1]-a[1])/L; return {a,L,ux,uy,nx:uy,ny:-ux}; };
const doorAt=(p,i,s0,s1,dk)=>{ const e=edge(p,i); return {ei:i,s0,s1,x0:e.a[0]+e.ux*s0,y0:e.a[1]+e.uy*s0,x1:e.a[0]+e.ux*s1,y1:e.a[1]+e.uy*s1,nx:e.nx,ny:e.ny,dk}; };
const mid=d=>[(d.x0+d.x1)/2,(d.y0+d.y1)/2];
function match(C,list){ const c=GOLFMAP.centre(C.shop.P), ll=C.F.ll(c[0],c[1]); let best=null, bs=-1;
  for(const r of list){ if(r.parent||r.gym||!r.p) continue; const x=(ll[0]-r.cx)*r.kx, y=(ll[1]-r.cy)*r.ky, hit=inP(r.p,x,y), sc=(hit?1e6:0)+(r.area||0)-(hit?0:1e5*hyp(x,y));
    if((hit||hyp(x,y)<9)&&sc>bs){ bs=sc; best=r; } }
  return best; }
function apply(list){
  if(!window.GOLFMAP) return;
  for(const C of GOLFMAP.courses()){ const sh=C.shop; if(!sh||sh.kind!=='mapped') continue;
    const r=match(C,list); if(!r) continue;
    if(!r.furnish) r.furnish='proshop';
    if(r.furnish!=='proshop') continue;
    const L=sh.lot?C.F.ll(sh.lot[0],sh.lot[1]):C.F.ll(sh.door[0],sh.door[1]), tg=[(L[0]-r.cx)*r.kx,(L[1]-r.cy)*r.ky];
    let d=null, bd=1e9; for(const q of r.doors||[]){ if(q.shared||q.golf===false) continue; const m=mid(q), k=hyp(m[0]-tg[0],m[1]-tg[1]); if(k<bd){ bd=k; d=q; } }
    /* the wall that faces the lot, in case none of the building's doors does */
    let ei=0, ed=1e9; for(let i=0;i<r.p.length;i++){ const e=edge(r.p,i); if(e.L<5) continue; const k=hyp(e.a[0]+e.ux*e.L/2-tg[0],e.a[1]+e.uy*e.L/2-tg[1]); if(k<ed){ ed=k; ei=i; } }
    if(!d||bd>ed+22){ const old=(r.doors||[]).find(q=>q.golf); if(old) d=old; else{ const e=edge(r.p,ei), c=e.L/2; d=doorAt(r.p,ei,c-DOOR/2,c+DOOR/2,DK++); d.golf=true; d.made=true; (r.doors=r.doors||[]).push(d); } }
    const m=mid(d), ll=[r.cx+m[0]/r.kx,r.cy+m[1]/r.ky], xy=C.F.xy(ll[1],ll[0]), e=edge(r.p,d.ei);
    const sig=xy.map(v=>v.toFixed(1)).join(',')+'|'+(r.h||0);
    sh.rec=r.key; if(sh.sig!==sig){ sh.sig=sig; sh.door=xy; sh.nrm=[d.nx,d.ny]; sh.wall=e.L; if(r.h>0) sh.h=r.h; GOLFMAP.redraw(); } } }
if(window.ROOFS&&ROOFS.doorsNear){ const prev=ROOFS.doorsNear; ROOFS.doorsNear=()=>{ const l=prev(); safe('golf shop',()=>apply(l)); return l; }; }
onTick(2000,function golfShop(){ if(window.ROOFS&&ROOFS.doorsNear&&window.GOLFMAP&&GOLFMAP.courses().some(c=>c.shop&&c.shop.kind==='mapped')) safe('golf shop',()=>ROOFS.doorsNear()); });
window.GOLFSHOP={apply};
})();
