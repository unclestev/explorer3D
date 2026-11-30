/* The real sky (owner 2026-11-30: "is there astronomical data that we can leverage… real positioning of the sun and moon
   and stars that would be visible from your location?" → "Yes, build it").
   Everything is worked out on the device from the game's clock (js/enh/atmos.js AT.now, ?hour= fixes it) and the car's
   position in the game — no real GPS, no network:
   - Sun: from the planets' orbits below (the same place atmos.js's sunPos lights the world from); a disc with a glow,
     yellow-white high up, orange-red near the horizon.
   - Moon: a short series of the main lunar terms (good to ~0.2°) with the ~1° parallax for where you stand; its real
     phase (lit fraction) and which side is lit (toward the real sun), faint earthshine on the dark part at night. Drawn a
     2.5x life size (SKY.moonX) — a real-size moon looks smaller on a screen than it does to the eye.
   - Planets: Mercury, Venus, Mars, Jupiter, Saturn from NASA JPL's "Approximate Positions of the Planets" elements
     (Standish, valid 1800-2050), with their real brightness (magnitude from distance and phase).
   - Stars: the 2,068 stars brighter than magnitude 5.2 from the Yale Bright Star Catalogue (data/stars.json), moved from
     J2000 to today (precession), with their real colours (from B-V), dimmer near the horizon (more air), and a twinkle.
   What you can see follows the real conditions: stars come out through twilight (the brightest first, Venus and
   Jupiter before them), a bright moon and town lights hide the faint ones, cloud, fog, rain and snow hide them all
   (the real cloud cover, or your ⚙️ Weather pick). Buildings and the ground hide the sky, because the map is drawn over it.
   Drawn on a canvas under the map (the map is see-through above the horizon), aimed with the car layer's own camera, so
   it lines up in the chase view, the cockpit (looking up included) and the glider. It redraws only when the view moves,
   ~12 times a second while stars twinkle (6 on Graphics Low, which also drops stars fainter than magnitude 4).
   window.SKY = {state, at(date)} — at() gives {sun, moon, planets} alt/az for testing. */
(()=>{
'use strict';
const R=Math.PI/180, SUNX=1.25;
const cv=document.createElement('canvas'); cv.id='sky';
cv.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:0';
const mapEl0=document.getElementById('map'); document.body.insertBefore(cv,mapEl0||document.body.firstChild);   // under the map
const ctx=cv.getContext('2d');
(window.CREDITS_EXTRA=window.CREDITS_EXTRA||[]).push('Stars: Yale Bright Star Catalogue, 5th ed. (Hoffleit &amp; Warren), Harvard–Smithsonian CfA','Planets: NASA JPL approximate orbital elements (Standish)');
const SKY={state:{stars:null,lim:6,shown:0,last:0}, at:null, moonX:2.5};   // moonX: drawn this much larger than life (a real-size moon is ~7 px across on a screen)
window.SKY=SKY;

/* ---------- astronomy ---------- */
const jd=t=>t/86400000+2440587.5;
const wrap=a=>((a%360)+360)%360;
const OBL=23.43928*R;
// JPL approximate Keplerian elements: a, e, I, L, long. perihelion, long. node, and their rates per century
const EL={mercury:[[.38709927,.20563593,7.00497902,252.25032350,77.45779628,48.33076593],[.00000037,.00001906,-.00594749,149472.67411175,.16047689,-.12534081]],
  venus:[[.72333566,.00677672,3.39467605,181.97909950,131.60246718,76.67984255],[.00000390,-.00004107,-.00078890,58517.81538729,.00268329,-.27769418]],
  earth:[[1.00000261,.01671123,-.00001531,100.46457166,102.93768193,0],[.00000562,-.00004392,-.01294668,35999.37244981,.32327364,0]],
  mars:[[1.52371034,.09339410,1.84969142,-4.55343205,-23.94362959,49.55953891],[.00001847,.00007882,-.00813131,19140.30268499,.44441088,-.29257343]],
  jupiter:[[5.20288700,.04838624,1.30439695,34.39644051,14.72847983,100.47390909],[-.00011607,-.00013253,-.00183714,3034.74612775,.21252668,.20469106]],
  saturn:[[9.53667594,.05386179,2.48599187,49.95424423,92.59887831,113.66242448],[-.00125060,-.00050991,.00193609,1222.49362201,-.41897216,-.28867794]]};
function helio(k,T){ const [e0,r]=EL[k], a=e0[0]+r[0]*T, e=e0[1]+r[1]*T, I=(e0[2]+r[2]*T)*R, L=e0[3]+r[3]*T, w=e0[4]+r[4]*T, O=(e0[5]+r[5]*T)*R;
  const om=(w-e0[5]-r[5]*T)*R; let M=wrap(L-w); if(M>180) M-=360; M*=R;
  let E=M+e*Math.sin(M); for(let i=0;i<6;i++) E-=(E-e*Math.sin(E)-M)/(1-e*Math.cos(E));
  const x=a*(Math.cos(E)-e), y=a*Math.sqrt(1-e*e)*Math.sin(E), co=Math.cos(om), so=Math.sin(om), cO=Math.cos(O), sO=Math.sin(O), cI=Math.cos(I), sI=Math.sin(I);
  return [(co*cO-so*sO*cI)*x+(-so*cO-co*sO*cI)*y,(co*sO+so*cO*cI)*x+(-so*sO+co*cO*cI)*y,so*sI*x+co*sI*y]; }
// ecliptic vector -> right ascension / declination (degrees)
function eq(v){ const x=v[0], y=v[1]*Math.cos(OBL)-v[2]*Math.sin(OBL), z=v[1]*Math.sin(OBL)+v[2]*Math.cos(OBL), r=Math.hypot(x,y,z);
  return {ra:wrap(Math.atan2(y,x)/R),dec:Math.asin(z/r)/R,r}; }
// equatorial -> unit vector east, north, up at the place; lst: local sidereal time (deg)
function enu(ra,dec,lst,lat){ const H=(lst-ra)*R, d=dec*R, f=lat*R;
  const up=Math.sin(f)*Math.sin(d)+Math.cos(f)*Math.cos(d)*Math.cos(H);
  const east=-Math.cos(d)*Math.sin(H), north=Math.sin(d)*Math.cos(f)-Math.cos(d)*Math.sin(f)*Math.cos(H);
  return [east,north,up]; }
const altOf=v=>Math.asin(Math.max(-1,Math.min(1,v[2])))/R, azOf=v=>wrap(Math.atan2(v[0],v[1])/R);
function moonEq(d){                                              // d: days from J2000; geocentric, the largest terms (Meeus ch. 47), ~0.05°
  const L=218.3164477+13.17639648*d, M=(134.9633964+13.06499295*d)*R, F=(93.2720950+13.22935024*d)*R, D=(297.8501921+12.19074912*d)*R, Ms=(357.5291092+.98560028*d)*R, s=Math.sin;
  const lon=(L+6.289*s(M)+1.274*s(2*D-M)+.658*s(2*D)+.214*s(2*M)-.186*s(Ms)-.114*s(2*F)+.0588*s(2*D-2*M)+.0571*s(2*D-Ms-M)+.0533*s(2*D+M)+.0458*s(2*D-Ms)
    +.0409*s(M-Ms)-.0347*s(D)-.0304*s(M+Ms)+.0153*s(2*D-2*F)-.0125*s(M+2*F)+.011*s(M-2*F))*R;
  const lat=(5.128*s(F)+.281*s(M+F)+.278*s(M-F)+.173*s(2*D-F)+.055*s(2*D-M+F)+.046*s(2*D-M-F)+.033*s(2*D+F)+.017*s(2*M+F))*R, dist=385001-20905*Math.cos(M)-3699*Math.cos(2*D-M)-2956*Math.cos(2*D);
  return Object.assign(eq([Math.cos(lat)*Math.cos(lon),Math.cos(lat)*Math.sin(lon),Math.sin(lat)]),{km:dist}); }
const PMAG={mercury:(r,D,i)=>-.42+5*Math.log10(r*D)+.038*i-.000273*i*i+.000002*i*i*i, venus:(r,D,i)=>-4.40+5*Math.log10(r*D)+.0009*i+.000239*i*i-.00000065*i*i*i,
  mars:(r,D,i)=>-1.52+5*Math.log10(r*D)+.016*i, jupiter:(r,D)=>-9.40+5*Math.log10(r*D), saturn:(r,D)=>-8.88+5*Math.log10(r*D)};
const PCOL={mercury:'#e9e2d4',venus:'#fffbea',mars:'#ffb38a',jupiter:'#fff1dc',saturn:'#f4e3b8'};
function bodies(date,lat,lng){
  const d=jd(date.getTime())-2451545, T=d/36525, lst=wrap(280.46061837+360.98564736629*d+lng);
  const pr=1.396971*T*R, cp=Math.cos(pr), sp=Math.sin(pr), dated=v=>[v[0]*cp-v[1]*sp,v[0]*sp+v[1]*cp,v[2]];   // J2000 -> equinox of date (as the moon, stars and sidereal time)
  const E=helio('earth',T), sun=eq(dated(E.map(x=>-x))), sv=enu(sun.ra,sun.dec,lst,lat);
  const m=moonEq(d); let mv=enu(m.ra,m.dec,lst,lat);
  { const p=Math.asin(6378/m.km), alt=Math.asin(mv[2]), na=alt-p*Math.cos(alt), h=Math.hypot(mv[0],mv[1])||1;   // parallax: lower by ~1° near the horizon
    mv=[mv[0]/h*Math.cos(na),mv[1]/h*Math.cos(na),Math.sin(na)]; }
  const sd=sun.dec*R, md=m.dec*R, dra=(sun.ra-m.ra)*R, psi=Math.acos(Math.sin(sd)*Math.sin(md)+Math.cos(sd)*Math.cos(md)*Math.cos(dra));
  const ph=Math.atan2(sun.r*Math.sin(psi),m.km/149597870.7-sun.r*Math.cos(psi)), lit=(1+Math.cos(ph))/2;   // phase angle, lit fraction
  const planets=[];
  for(const k of ['mercury','venus','mars','jupiter','saturn']){ const P=helio(k,T), g=[P[0]-E[0],P[1]-E[1],P[2]-E[2]], q=eq(dated(g)), r=Math.hypot(...P), D=q.r, rE=Math.hypot(...E);
    const i=Math.acos(Math.max(-1,Math.min(1,(r*r+D*D-rE*rE)/(2*r*D))))/R;
    planets.push({k,v:enu(q.ra,q.dec,lst,lat),mag:PMAG[k](r,D,i),col:PCOL[k]}); }
  return {lst,sun:{v:sv},moon:{v:mv,lit,ph:ph/R},planets};
}
SKY.at=(date,lat,lng)=>{ const b=bodies(date||(YD.AT&&YD.AT.now?YD.AT.now():new Date()),lat!=null?lat:S.lat,lng!=null?lng:S.lng), o=v=>({alt:+altOf(v).toFixed(2),az:+azOf(v).toFixed(2)});
  return {sun:o(b.sun.v),moon:Object.assign(o(b.moon.v),{lit:+b.moon.lit.toFixed(3)}),planets:b.planets.map(p=>Object.assign({k:p.k,mag:+p.mag.toFixed(1)},o(p.v)))}; };

/* ---------- stars ---------- */
let STARS=null;                                                  // [ra, dec, mag, bv] (degrees), precessed to now
fetch('data/stars.json?v=1').then(r=>r.json()).then(j=>{ const s=j.s, out=[], yr=(Date.now()/31557600000+1970)-2000;
  for(let i=0;i<s.length;i+=4){ let ra=s[i]/100, dec=s[i+1]/100; const m=s[i+2]/100, bv=s[i+3]/100;
    const a=ra*R, dd=dec*R; ra+=(.0128125+.0055667*Math.sin(a)*Math.tan(dd))*yr; dec+=.0055667*Math.cos(a)*yr;   // precession from J2000
    out.push({ra,dec,m,col:bvCol(bv),tw:(i*7919%628)/100}); }
  STARS=out; SKY.state.stars=out.length; SKY.state.last=0; }).catch(e=>console.warn('stars',e));
// B-V colour index -> a star's colour as the eye sees it (paler than the true colour)
function bvCol(bv){ const T=[[-.3,[155,176,255]],[0,[202,215,255]],[.3,[248,247,255]],[.6,[255,244,232]],[.9,[255,228,196]],[1.2,[255,210,161]],[1.6,[255,189,111]]];
  let c=T[T.length-1][1]; for(let i=1;i<T.length;i++) if(bv<=T[i][0]){ const [a0,c0]=T[i-1],[a1,c1]=T[i], t=Math.max(0,Math.min(1,(bv-a0)/(a1-a0))); c=c0.map((v,j)=>v+(c1[j]-v)*t); break; }
  return c.map(v=>Math.round(v*.55+255*.45)); }

/* ---------- what you can see ---------- */
// faintest star visible (magnitude): twilight, the moon, town lights, then the weather
function limit(sunAlt,moon){
  const P=[[-2,-1.5],[-6,1.5],[-10,3.6],[-14,4.9],[-18,5.6]]; let L=sunAlt>=-2?-1.5:5.6;
  for(let i=1;i<P.length;i++) if(sunAlt>P[i][0]){ const t=(sunAlt-P[i-1][0])/(P[i][0]-P[i-1][0]); L=P[i-1][1]+(P[i][1]-P[i-1][1])*t; break; }
  if(moon.alt>0) L-=1.3*moon.lit*Math.min(1,moon.alt/20);        // a bright moon washes out the faint stars
  const ld=S.land||'', town=/commercial|retail|industrial/.test(ld)?1.7:/residential|school|university|hospital/.test(ld)?1:/farm|meadow|grass|wood|forest|wetland|scrub|heath|sand|rock|ice/.test(ld)?0:.6;
  L=Math.min(L,5.6-town);                                         // sky glow from town lights
  if(typeof POWER!=='undefined'&&POWER) L=Math.min(L,4);
  return L; }
function weather(){ const A=YD.AT||{}, W=A.wx||{}; const wet=W.type?(W.int||.5):0; return Math.max(A.cloud||0,(W.fog||0)*.9,wet?.95:0); }

/* ---------- projection: the car layer's camera (bearing S.camB along -z), directions at infinity ---------- */
const V=new THREE.Vector4(), PV=new THREE.Matrix4();
function prep(){ camera.updateMatrixWorld(); PV.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse); }
let W=0,H=0,DPR=1, cb=0, sb=1;
function proj(v){ const x=v[0]*cb-v[1]*sb, z=-(v[1]*cb+v[0]*sb);  // east/north/up -> scene (x right, y up, -z ahead)
  V.set(x,v[2],z,0).applyMatrix4(PV); if(V.w<=1e-6) return null;
  return [(V.x/V.w+1)/2*W,(1-V.y/V.w)/2*H]; }
// pixels per degree around a direction (for the sun and moon discs)
function ppd(v,p){ const a=altOf(v)*R, z=azOf(v)*R, q=[Math.cos(a)*Math.sin(z+R*.5/Math.max(.05,Math.cos(a))),Math.cos(a)*Math.cos(z+R*.5/Math.max(.05,Math.cos(a))),Math.sin(a)], p2=proj(q); return p2?Math.hypot(p2[0]-p[0],p2[1]-p[1])*2:0; }
const rgba=(c,a)=>`rgba(${c[0]},${c[1]},${c[2]},${a.toFixed(3)})`;

/* ---------- drawing ---------- */
let B=null, bT=0, starV=[], key='', tw=0;
function draw(now,force){
  const dpr=Math.min(window.devicePixelRatio||1,(typeof POWER!=='undefined'&&POWER)?1:1.5), w=innerWidth, h=innerHeight;
  if(cv.width!==Math.round(w*dpr)||cv.height!==Math.round(h*dpr)){ cv.width=Math.round(w*dpr); cv.height=Math.round(h*dpr); force=true; }
  W=cv.width; H=cv.height; DPR=dpr; const b=(S.camB||0)*R; cb=Math.cos(b); sb=Math.sin(b);
  const date=YD.AT&&YD.AT.now?YD.AT.now():new Date();
  if(!B||now-bT>2000||Math.abs(B.lat-S.lat)+Math.abs(B.lng-S.lng)>.02){   // sun, moon, planets, stars: every 2 s (they creep 0.5° in 2 min)
    B=bodies(date,S.lat,S.lng); B.lat=S.lat; B.lng=S.lng; bT=now;
    starV=STARS?STARS.map(s=>{ const v=enu(s.ra,s.dec,B.lst,S.lat); return v[2]>.02?{v,m:s.m,col:s.col,tw:s.tw}:null; }).filter(Boolean):[]; }
  prep(); const e=PV.elements;
  const sunAlt=altOf(B.sun.v), moon={alt:altOf(B.moon.v),lit:B.moon.lit}, cl=weather(), clear=Math.max(0,1-cl*1.05);
  const L=limit(sunAlt,moon), twinkle=clear>.05&&L>1;
  const k2=[e[0],e[1],e[4],e[5],e[8],e[9],e[10],e[12],e[13],W,H,b].map(x=>x.toFixed(5)).join()+'|'+clear.toFixed(2)+'|'+L.toFixed(2)+'|'+bT;   // the view, the conditions, the positions
  if(!force&&k2===key&&!(twinkle&&now-tw>((typeof POWER!=='undefined'&&POWER)?160:80))) return;
  key=k2; tw=now;
  ctx.clearRect(0,0,W,H);
  const day=Math.max(0,Math.min(1,(sunAlt+6)/12));               // 0 night .. 1 day (for the moon by day)
  // stars and planets
  let shown=0;
  if(clear>.02){ ctx.globalCompositeOperation='lighter';
    const dot=(p,m,col,v,t)=>{ const air=1/Math.max(.08,v[2]), mm=m+.2*(air-1);   // fainter through more air near the horizon
      if(mm>L) return; const f=Math.min(1,.3+.7*(L-mm)/2.2)*clear, sz=Math.max(1.3,Math.min(4.2,1.5+.5*(L-mm)-.15*Math.max(0,1-mm)))*DPR;   /* on a screen a 1-pixel speck vanishes: faint stars still get ~1.5 px */
      const tws=1+(.12+.18*Math.min(1,(air-1)/4))*Math.sin(now/170*(1+t%1.7)+t*9);   // twinkle, stronger low down
      const a=Math.min(1,f*tws); if(a<.03) return;
      if(sz>1.8*DPR){ const g=ctx.createRadialGradient(p[0],p[1],0,p[0],p[1],sz*2.6); g.addColorStop(0,rgba(col,a)); g.addColorStop(.35,rgba(col,a*.55)); g.addColorStop(1,rgba(col,0)); ctx.fillStyle=g; ctx.fillRect(p[0]-sz*2.6,p[1]-sz*2.6,sz*5.2,sz*5.2); }
      else { ctx.fillStyle=rgba(col,a); ctx.fillRect(p[0]-sz/2,p[1]-sz/2,sz,sz); }
      shown++; };
    for(const s of starV){ const p=proj(s.v); if(!p||p[0]<-4||p[1]<-4||p[0]>W+4||p[1]>H+4) continue; dot(p,s.m,s.col,s.v,s.tw); }
    for(const pl of B.planets){ if(pl.v[2]<.02) continue; const p=proj(pl.v); if(!p||p[0]<0||p[1]<0||p[0]>W||p[1]>H) continue;
      dot(p,pl.mag,[...hexRgb(pl.col)],pl.v,0); }
    ctx.globalCompositeOperation='source-over'; }
  SKY.state.shown=shown; SKY.state.lim=+L.toFixed(2); SKY.state.clear=+clear.toFixed(2);
  // the sun: a disc and its glow (behind thin cloud only a glow)
  if(sunAlt>-1.2){ const p=proj(B.sun.v); if(p){ const pd=ppd(B.sun.v,p), r=Math.max(3*DPR,pd*.267*SUNX), lo=Math.max(0,Math.min(1,(8-sunAlt)/9));
    const col=[255,Math.round(250-95*lo),Math.round(232-180*lo)], gl=r*(6+6*(1-cl));
    const g=ctx.createRadialGradient(p[0],p[1],r*.6,p[0],p[1],gl); g.addColorStop(0,rgba(col,.55*(1-.5*cl))); g.addColorStop(.25,rgba(col,.16)); g.addColorStop(1,rgba(col,0));
    ctx.fillStyle=g; ctx.fillRect(p[0]-gl,p[1]-gl,gl*2,gl*2);
    if(cl<.85){ ctx.fillStyle=rgba([255,Math.round(253-70*lo),Math.round(245-150*lo)],1-cl*.9); ctx.beginPath(); ctx.arc(p[0],p[1],r,0,7); ctx.fill(); } } }
  // the moon, lit on the side facing the sun
  if(moon.alt>-1&&clear>.02){ const p=proj(B.moon.v); if(p&&p[0]>-60&&p[1]>-60&&p[0]<W+60&&p[1]<H+60){
    const pd=ppd(B.moon.v,p), r=Math.max(3.5*DPR,pd*.259*SKY.moonX), sv=B.sun.v, mv=B.moon.v, dt=sv[0]*mv[0]+sv[1]*mv[1]+sv[2]*mv[2];
    const t=[sv[0]-mv[0]*dt,sv[1]-mv[1]*dt,sv[2]-mv[2]*dt], tl=Math.hypot(...t)||1, q=[mv[0]+t[0]/tl*.01,mv[1]+t[1]/tl*.01,mv[2]+t[2]/tl*.01], p2=proj(q);
    const ang=p2?Math.atan2(p2[1]-p[1],p2[0]-p[0]):0, lit=B.moon.lit, e=r*(2*lit-1);   // e: the terminator's half-width (+ gibbous, - crescent)
    const a=Math.min(1,clear*(1-.55*day)*(.55+.45*Math.min(1,(moon.alt+1)/6)));
    ctx.save(); ctx.translate(p[0],p[1]); ctx.rotate(ang);
    if(day<.5){ const g=ctx.createRadialGradient(0,0,r,0,0,r*(3+5*lit)); g.addColorStop(0,`rgba(205,215,235,${(.22*lit*a).toFixed(3)})`); g.addColorStop(1,'rgba(205,215,235,0)'); ctx.fillStyle=g; ctx.beginPath(); ctx.arc(0,0,r*(3+5*lit),0,7); ctx.fill();
      ctx.fillStyle=getComputedStyle(document.body).backgroundColor||'#0b1a3a'; ctx.beginPath(); ctx.arc(0,0,r,0,7); ctx.fill();   // the dark part hides the stars behind it
      ctx.fillStyle=`rgba(70,80,100,${(.35*a*(1-day*2)).toFixed(3)})`; ctx.fill(); }   // earthshine on the dark part
    ctx.fillStyle=`rgba(244,242,230,${a.toFixed(3)})`; ctx.beginPath(); ctx.arc(0,0,r,-Math.PI/2,Math.PI/2);
    if(e>=0) ctx.ellipse(0,0,Math.max(.01,e),r,0,Math.PI/2,Math.PI*1.5,false); else ctx.ellipse(0,0,Math.max(.01,-e),r,0,Math.PI/2,-Math.PI/2,true);
    ctx.fill();
    if(r>6*DPR){ ctx.clip(); ctx.rotate(-ang); ctx.fillStyle=`rgba(120,120,125,${(.18*a).toFixed(3)})`;   // the dark seas, on the lit part only, fixed to the moon's face
      for(const [x,y,s] of [[-.25,-.3,.28],[.15,-.35,.22],[.3,.05,.2],[-.05,.2,.25],[-.35,.25,.15]]){ ctx.beginPath(); ctx.arc(x*r,y*r,s*r,0,7); ctx.fill(); } }
    ctx.restore(); } }
}
// for testing: where the sun, moon and planets fall on the screen right now (canvas pixels)
SKY.screen=()=>{ if(!B) return null; prep(); const o=v=>{ const p=proj(v); return {alt:+altOf(v).toFixed(1),az:+azOf(v).toFixed(1),x:p&&Math.round(p[0]),y:p&&Math.round(p[1])}; };
  return {W,H,sun:o(B.sun.v),moon:o(B.moon.v),planets:B.planets.map(q=>Object.assign({k:q.k},o(q.v)))}; };
function hexRgb(h){ const n=parseInt(h.slice(1),16); return [n>>16&255,n>>8&255,n&255]; }
FRAME_HOOKS.push(function sky(){ try{ draw(performance.now(),false); }catch(e){ if(!SKY.err){ SKY.err=1; console.warn('sky',e); } } return false; });
addEventListener('resize',()=>{ key=''; });
})();
