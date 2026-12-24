/* Shared helpers for the optional enhancement modules (js/enh/*.js).
   Each module is its own IIFE that pulls what it needs from window.YD, registers work with onReady / onTick,
   and wraps everything so a failed data source or style change can't stop the game. js/enh/boot.js starts them. */
window.YD=(()=>{
'use strict';
const ENH={};
const EMPTY={type:'FeatureCollection',features:[]};
let PXM=1/mpp(SCALE.lat,20);                                     // screen px per metre at zoom 20, for the latitude band you are in (js/scale.js)
const MZ=new Map();                                              // every size handed out, so the layers can be resized when that band changes
// width/offset in real metres -> zoom-scaled pixels (optional minimum pixel size)
// metres -> pixels at every zoom; the cockpit's camera sits at zoom 22.5–24 (eye height), so the scale runs to 24 —
// stopping at 22 drew every road and marking narrower than life from the driver's seat
function mz(m,min){ min=min||0; const f=v=>Math.sign(m)*Math.max(min,Math.abs(v)), e=['interpolate',['exponential',2],['zoom'],14,f(m*PXM/64),24,f(m*PXM*16)]; MZ.set(JSON.stringify(e),()=>mz(m,min)); return e; }
function mzE(e){ const x=['interpolate',['exponential',2],['zoom'],14,['*',e,PXM/64],24,['*',e,PXM*16]]; MZ.set(JSON.stringify(x),()=>mzE(e)); return x; }
SCALE.on(()=>{ PXM=1/mpp(SCALE.lat,20); let L=[]; try{ L=map.getStyle().layers; }catch(e){}      // roads stay their real width in metres
  for(const l of L) if(l.type==='line') for(const p of ['line-width','line-offset','line-blur','line-gap-width']){ const v=l.paint&&l.paint[p], f=Array.isArray(v)&&MZ.get(JSON.stringify(v)); if(f) safe('resize '+l.id,()=>map.setPaintProperty(l.id,p,f())); } });
function safe(name,fn){ try{ return fn(); }catch(e){ console.warn('['+name+']',e&&e.message||e); } }
const UNDER='building';                                          // our ground layers sit just below the buildings
function addUnder(l){ if(!map.getLayer(l.id)) map.addLayer(l,map.getLayer(UNDER)?UNDER:undefined); }
function srcName(){ return (typeof bSrc==='string'&&map.getSource(bSrc))?bSrc:'openmaptiles'; }
function img(w,h,draw){ const c=document.createElement('canvas'); c.width=w; c.height=h; const x=c.getContext('2d'); draw(x,w,h); return x.getImageData(0,0,w,h); }
function addImg(id,data,opt){ if(!map.hasImage(id)) map.addImage(id,data,opt||{}); }
const inits=[], ticks=[];
function onReady(fn){ inits.push(fn); }
function onTick(ms,fn){ ticks.push({ms,fn,t:0}); }
/* Long background work in small steps: job(name,make) starts a generator (function*) that yields every few ms of work; js/enh/boot.js runs
   it a slice at a time between frames, so it never holds up a frame for 100+ ms. One job per name: started again while it runs, it is left
   alone (returns false), or begun afresh with again=true. A job must only publish its result at its end, so cancel(name) is always safe.
   drain(gen) runs one to its end at once (start-up). jobStat: the longest single step of each job, for the benchmark. */
const jobs=new Map(), jobStat={};
/* first = goes ahead of whatever is waiting or half done (the buildings round you: they waited 25 s behind the parking lines) */
function job(name,make,again,first){ if(jobs.has(name)&&!again) return false; const rest=first?[...jobs].filter(j=>j[0]!==name):null; if(rest) jobs.clear(); jobs.set(name,make()); if(rest) for(const [n,g] of rest) jobs.set(n,g); return true; }
function cancel(name){ return jobs.delete(name); }
function drain(g){ let r; do r=g.next(); while(!r.done); return r.value; }
function pump(ms){ const t0=performance.now(); let t=t0;
  while(jobs.size&&t-t0<ms){ const [name,g]=jobs.entries().next().value; let r;
    try{ r=g.next(); }catch(e){ console.warn('['+name+']',e); r={done:true}; }
    if(r.done&&jobs.get(name)===g) jobs.delete(name);
    const n=performance.now(), d=n-t, s=jobStat[name]||(jobStat[name]={max:0,n15:0,sum:0}); t=n; s.sum+=d; if(d>s.max) s.max=d; if(d>15) s.n15++; } }

/* ---------- shared geometry helpers (local metres: x = lng*MLNG, y = lat*MLAT) ---------- */
function psd(px,py,ax,ay,bx,by){ const dx=bx-ax,dy=by-ay,L=dx*dx+dy*dy; let t=L?((px-ax)*dx+(py-ay)*dy)/L:0; t=t<0?0:t>1?1:t; return [Math.hypot(px-ax-t*dx,py-ay-t*dy),t]; }
function polyDist(pts,x,y){ let b=1e18; for(let i=1;i<pts.length;i++){ const d=psd(x,y,pts[i-1][0],pts[i-1][1],pts[i][0],pts[i][1])[0]; if(d<b) b=d; } return b; }
// crossing point of two segments [ax,ay,bx,by,...], allowing ~2 m of slack at the ends (T-junctions); ignores near-parallel pairs
function segX(s,t){ const x1=s[0],y1=s[1],x2=s[2],y2=s[3],x3=t[0],y3=t[1],x4=t[2],y4=t[3];
  const L1=Math.hypot(x2-x1,y2-y1)||1, L2=Math.hypot(x4-x3,y4-y3)||1, d=(x2-x1)*(y4-y3)-(y2-y1)*(x4-x3);
  if(Math.abs(d)/(L1*L2)<.42) return null;                       // under ~25 degrees: a name change, not a crossing
  const u=((x3-x1)*(y4-y3)-(y3-y1)*(x4-x3))/d, v=((x3-x1)*(y2-y1)-(y3-y1)*(x2-x1))/d, e1=2/L1, e2=2/L2;
  return (u>=-e1&&u<=1+e1&&v>=-e2&&v<=1+e2)?[x1+u*(x2-x1),y1+u*(y2-y1)]:null; }
const ABBR=[[/\bStreet\b/g,'St'],[/\bAvenue\b/g,'Ave'],[/\bRoad\b/g,'Rd'],[/\bDrive\b/g,'Dr'],[/\bLane\b/g,'Ln'],[/\bCourt\b/g,'Ct'],
  [/\bBoulevard\b/g,'Blvd'],[/\bParkway\b/g,'Pkwy'],[/\bPlace\b/g,'Pl'],[/\bCircle\b/g,'Cir'],[/\bHighway\b/g,'Hwy'],[/\bTrail\b/g,'Trl'],
  [/\bTerrace\b/g,'Ter'],[/^North\b/,'N'],[/^South\b/,'S'],[/^East\b/,'E'],[/^West\b/,'W']];
const abbr=s=>ABBR.reduce((a,[r,t])=>a.replace(r,t),String(s));

// sign artwork, drawn once (128 px of image ~ 3.2 m, a little oversized for readability)
function post(x,w,h,top){ x.fillStyle='#8b949e'; x.fillRect(w/2-2,top,4,h-top); x.fillStyle='#5f6771'; x.fillRect(w/2+1,top,1,h-top); }
function octa(x,cx,cy,r){ x.beginPath(); for(let i=0;i<8;i++){ const a=Math.PI/8+i*Math.PI/4; x.lineTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r); } x.closePath(); }
function rrect(x,a,b,w,h,r){ x.beginPath(); x.moveTo(a+r,b); x.arcTo(a+w,b,a+w,b+h,r); x.arcTo(a+w,b+h,a,b+h,r); x.arcTo(a,b+h,a,b,r); x.arcTo(a,b,a+w,b,r); x.closePath(); }
const ISZ=['interpolate',['linear'],['zoom'],15,.2,17,.3,19.3,.47,22,1.2];   // floor on size so far signs stay legible
const BILL={'icon-anchor':'bottom','icon-pitch-alignment':'viewport','icon-rotation-alignment':'viewport','icon-allow-overlap':true,'icon-ignore-placement':true,'symbol-z-order':'viewport-y'};

return {ENH,EMPTY,get PXM(){ return PXM; },UNDER,mz,mzE,safe,addUnder,srcName,img,addImg,onReady,onTick,job,jobs,jobStat,cancel,drain,pump,inits,ticks,psd,polyDist,segX,abbr,post,octa,rrect,ISZ,BILL};
})();
