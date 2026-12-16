/* Realistic Oswego, Yorkville and Sugar Grove water towers, modelled on the owner's photos.
   - Oswego: wide white "onion" tank on a plain white column, with the Village of Oswego logo
     (cattails, small "Village Of", navy "Oswego", blue swoosh) twice around the tank, and a railed antenna platform and mast on top.
   - Yorkville: round white tank on a tall slim column that flares at the ground, two thin red bands
     with red "YORKVILLE" between them twice around the tank, and the red Yorkville Foxes fox head centred between the two names.
   - Sugar Grove: white egg-shaped tank (widest above the middle, tapering into a short flared neck) on a slim column,
     topped by a ring of cell antennas and a tall mast. Twice around the tank: navy small-caps serif "SUGAR GROVE"
     (light-blue edge) and a group of four green trees standing on their shadows.
   Towers are still map fill-extrusions (so buildings, terrain and fog hide them correctly): the outline is a stack of
   rings following each tower's real profile, and the lettering is painted onto the rings as thin coloured wedges,
   sampled from an unrolled picture of the tank that's drawn once in code. Only towers within 3 km of the car
   (2 km in battery saver) get the lettering; farther ones keep the shape in plain white.
   Towers in other towns keep the generic shape from game.js. Hook: game.js towerFC() calls window.TOWER_SHAPE(t). */
(()=>{
'use strict';
const {safe,onReady,onTick}=YD;
const WHITE='#f2f4f6', RAIL='#9aa3ad', DEG=Math.PI/180;

// ---------- geometry helpers (metres around the tower -> lng/lat) ----------
function kx(t){ return 111320*Math.cos(t.lat*DEG); }
function circle(t,r,n){ const k=kx(t), ring=[]; for(let i=0;i<=n;i++){ const a=(i%n)/n*2*Math.PI; ring.push([t.lng+Math.cos(a)*r/k,t.lat+Math.sin(a)*r/111320]); } return ring; }
function wedge(t,r,a0,a1,st){ const k=kx(t), ring=[[t.lng,t.lat]], n=Math.max(1,Math.ceil((a1-a0)/((st||5)*DEG)));
  for(let i=0;i<=n;i++){ const a=a0+(a1-a0)*i/n; ring.push([t.lng+Math.cos(a)*r/k,t.lat+Math.sin(a)*r/111320]); }
  ring.push([t.lng,t.lat]); return [ring]; }
const F=(geom,b,h,c)=>({type:'Feature',properties:{k:'tw',b:+b.toFixed(2),h:+h.toFixed(2),c},geometry:{type:'Polygon',coordinates:geom}});
const segs=r=>Math.max(16,Math.min(40,Math.round(r*3.2)));

// Yorkville Foxes fox head (redrawn from the owner's close-up photo of the tank, 2026-10-04).
// Design units: x -44..44 (×1.08 when drawn) (0 = centre line), y 0 (ear tips) .. 142 (chin), y down. Symmetric; the right half is listed.
function drawFox(x,lw){
  x.save(); x.scale(1.08,1);                 // drawn a touch wider than the units below
  const R='#c8202a'; x.fillStyle=R; x.strokeStyle=R; x.lineWidth=lw; x.lineJoin='round'; x.lineCap='round';
  const half=[                               // outline from the dip between the ears round the right side to the chin
    ['Q',6.5,44.5,9,41],                      // rounded dip between the ears
    ['C',15,28,24.5,10,32,0],                  // long inner edge of the ear up to the tip (ears lean out)
    ['C',34,14,33,38,31,55],                 // outer edge of the ear
    ['C',33,59,35.5,63,37,67],['L',40.5,70.5],['L',38,73.5],['L',41,77.5],['L',39.5,82],   // wavy fur down the side of the head
    ['L',32,83],                             // the step in at the cheek
    ['Q',29,90,30,97],['Q',33,101,38,104],   // and out again round the lower cheek
    ['L',40,109],['L',36,112],['L',40,117],['L',31,120],['L',34,124.5],['L',24,121.5],   // jaw tufts
    ['C',23.5,134,12.5,142,0,142]];          // half-circle chin
  const pts=s=>{ const a=[]; for(let i=1;i<s.length;i+=2) a.push([s[i],s[i+1]]); return a; };
  const op=s=>s[0]==='C'?'bezierCurveTo':s[0]==='Q'?'quadraticCurveTo':'lineTo';
  x.beginPath(); x.moveTo(0,44.5);
  for(const s of half) x[op(s)](...pts(s).flat());
  const ends=[[0,44.5]]; for(const s of half){ const p=pts(s); ends.push(p[p.length-1]); }
  for(let i=half.length-1;i>=0;i--){ const p=pts(half[i]), st=ends[i];          // mirrored back up the left side
    x[op(half[i])](...p.slice(0,-1).reverse().map(q=>[-q[0],q[1]]).flat(),-st[0],st[1]); }
  x.closePath(); x.stroke();
  for(const m of [1,-1]){ const X=v=>v*m;
    // inner ear: a long red leaf along the ear, pointed at the top, blunt and slanted at the bottom
    x.beginPath(); x.moveTo(X(30.4),7); x.bezierCurveTo(X(25.6),14,X(18.4),26,X(13.8),38);
    x.quadraticCurveTo(X(12.8),45.5,X(17.5),48.5); x.lineTo(X(24),51); x.quadraticCurveTo(X(28),52.5,X(28.8),47.5);
    x.bezierCurveTo(X(30.6),36,X(31.2),18,X(30.4),7); x.fill();
    // eye: plump oval tilted with its top outward
    x.beginPath(); x.ellipse(X(10.6),87.5,3.3,6.3,X(.48),0,7); x.fill();
    x.beginPath();
    x.moveTo(X(11.7),65); x.lineTo(X(11.9),75.5);                                   // brow mark above the eye
    x.moveTo(X(15.6),95); x.lineTo(X(13.2),98.5);                                     // tick under the eye
    x.moveTo(X(5.4),78); x.bezierCurveTo(X(4.4),87,X(4),97,X(4.4),106.5);           // muzzle line, eye to nose
    x.moveTo(X(25),95.5); x.bezierCurveTo(X(24),101.5,X(15.5),103.5,X(11),106.5);        // cheek line curving in…
    x.bezierCurveTo(X(8.2),108.5,X(7.2),111.5,X(7.2),116.5);                                // …down beside the nose…
    x.bezierCurveTo(X(7.2),122.5,X(4.2),127,X(0),127);                                      // …joining its twin in a U under it
    x.stroke();
  }
  x.beginPath(); x.ellipse(0,117,3.6,5.2,0,0,7); x.fill();                        // nose: tall oval inside the U
  x.restore();
}

// ---------- North Aurora and Aurora towers (owner's / jjcodesnow's photos, 2026-12-12) ----------
// One builder for a "spheroid" tank on a column: column radius colR up to colH, then the tank (H tall, widest R at `wide` m above its base),
// a band of lettering bz..bz+bh above the tank base, a rail and mast(s) on top. Logos are drawn by hand in code (no photo pixels are used).
function mkTank(o){
  const colH=o.colH, top=colH+o.H, z0=colH+o.bz, z1=z0+o.bh;
  const fk=o.flh?o.flh/2.4:1, fm=o.fl?o.fl/1.9:1;
  const r=z=>{ if(z<.8*fk) return o.colR+1.9*fm; if(z<2.4*fk) return o.colR+1.9*fm*Math.pow(1-(z-.8*fk)/(1.6*fk),2)+.15; if(z<colH) return o.colR;
    const t=z-colH; if(t<o.wide){ const u=t/o.wide; return o.colR+(o.R-o.colR)*(1-Math.pow(1-u,1.8)); }
    const u=Math.min(1,(t-o.wide)/(o.H-o.wide)); const dp=o.dp||2.3; return o.R*Math.pow(Math.max(0,1-Math.pow(u,dp)),1/dp); };
  return {r,top,light:top+(o.mast?9.4:1.2),
    rings:[[0,.8*fk,.8*fk],[.8*fk,2.4*fk,.4*fk],[2.4*fk,colH,colH-2.4*fk],[colH,z0,.5],[z1,top,.4]],
    band:{z0,z1,rowH:o.rowH||.28,M:o.M,Rref:o.Rref,copies:o.copies,pal:o.pal,draw:o.draw},
    extras(t,f){ f.push(F([circle(t,2.9,24),circle(t,2.7,24).reverse()],top-.7,top+.4,RAIL)); f.push(F([circle(t,.6,10)],top-.5,top+.9,RAIL));
      const masts=o.mast===2?[[-1.6,.6,9],[1.4,-.5,7]]:[[1.2,.3,8]];
      for(const [dx,dy,h] of masts){ const k=kx(t), cx=t.lng+dx/k, cy=t.lat+dy/111320;
        f.push(F([[[cx-.12/k,cy-.12/111320],[cx+.12/k,cy-.12/111320],[cx+.12/k,cy+.12/111320],[cx-.12/k,cy+.12/111320],[cx-.12/k,cy-.12/111320]]],top+.4,top+h,'#d9dde2')); } }
  };
}
function drawAurora(x,W,Hm,cx){                      /* green half-sunburst over "AURORA" and two wavy lines, all in green */
  const B=D.aurS.band, Z=z=>Hm-(z-B.z0), G='#1e7d5a', cy=Z(B.z0+5.2), R=3.5;
  x.fillStyle=G; x.beginPath(); x.arc(cx,cy,R,Math.PI,2*Math.PI); x.closePath(); x.fill();
  x.save(); x.globalCompositeOperation='destination-out'; x.fillStyle='#000'; const rays=[[-72,.8],[-48,.96],[-24,.8],[0,1],[24,.8],[48,.96],[72,.8]];   /* white spikes of the sun */
  for(const [d,l] of rays){ const a=(d-90)*DEG, w=.19; x.beginPath(); x.moveTo(cx,cy+.15);
    x.lineTo(cx+Math.cos(a-w)*R*.3,cy+Math.sin(a-w)*R*.3); x.lineTo(cx+Math.cos(a)*R*l,cy+Math.sin(a)*R*l); x.lineTo(cx+Math.cos(a+w)*R*.3,cy+Math.sin(a+w)*R*.3); x.closePath(); x.fill(); }
  x.restore();
  x.fillStyle=G; x.textAlign='center'; x.textBaseline='alphabetic';
  x.save(); x.translate(cx,Z(B.z0+2.6)); x.font='600 100px Georgia, "Times New Roman", serif'; const w=x.measureText('AURORA').width; x.scale(9.4/w,2.3/72); x.fillText('AURORA',0,0); x.restore();
  x.strokeStyle=G; x.lineWidth=.2; x.lineCap='round';
  for(const dz of [1.6,1.1]){ x.beginPath(); for(let i=0;i<=40;i++){ const u=i/40; const px=cx-4.5+9*u, pz=Z(B.z0+dz)+Math.sin(u*Math.PI*4)*.13; i?x.lineTo(px,pz):x.moveTo(px,pz); } x.stroke(); }
}
function drawNorthAurora(x,W,Hm,cx){                 /* round emblem (bridge, furrowed field, waves), then VILLAGE OF / NORTH / AURORA */
  const B=D.naur.band, Z=z=>Hm-(z-B.z0), NAVY='#14274e', BLUE='#1f78c8', ex=cx-6.3, cy=Z(B.z0+4.5), R=3.0;
  x.strokeStyle=NAVY; x.lineWidth=.38; x.beginPath(); x.arc(ex,cy,R,Math.PI,2*Math.PI); x.stroke();                    /* the arch of the dome */
  x.fillStyle=NAVY; x.fillRect(ex-R,cy-.9,2*R,.9);                                                                   /* the bridge deck */
  x.fillStyle='#f2f4f6'; for(let i=0;i<5;i++){ const bx=ex-R+.35+i*(2*R-.7)/5+.55; x.beginPath(); x.arc(bx,cy,.42,Math.PI,2*Math.PI); x.lineTo(bx+.42,cy); x.lineTo(bx-.42,cy); x.fill(); }
  x.fillStyle=NAVY; x.beginPath(); x.arc(ex,cy,R-.05,0,Math.PI); x.closePath(); x.fill();                                /* field: lower half-disc */
  x.strokeStyle='#f2f4f6'; x.lineWidth=.2; for(const k of [-2.3,-1.4,-.5,.5,1.4,2.3]){ x.beginPath(); x.moveTo(ex+k*.15,cy+.45); x.lineTo(ex+k*1.1,cy+R-.4); x.stroke(); }   /* furrows */
  x.strokeStyle=BLUE; x.lineWidth=.22; x.lineCap='round';
  for(const dz of [-.55,-1.0]) { x.beginPath(); for(let i=0;i<=30;i++){ const u=i/30, px=ex-1.9+3.8*u, pz=cy+R+.45-dz*0+Math.sin(u*Math.PI*3)*.13+(dz===-1.0?.45:0); i?x.lineTo(px,pz):x.moveTo(px,pz); } x.stroke(); }
  const T=(txt,col,left,zb,wm,hm,font,sp)=>{ x.fillStyle=col; x.textAlign='left'; x.textBaseline='alphabetic'; x.save(); x.translate(left,Z(B.z0+zb)); x.font=font; if('letterSpacing' in x) x.letterSpacing=sp||'0px'; const w=x.measureText(txt).width; x.scale(wm/w,hm/72); x.fillText(txt,0,0); if('letterSpacing' in x) x.letterSpacing='0px'; x.restore(); };
  const L=cx-3.4;
  T('VILLAGE OF',NAVY,L,7.85,8.6,1.45,'700 100px Arial, Helvetica, sans-serif','14px');
  T('NORTH',BLUE,L,5.5,8.6,1.9,'700 100px Arial, Helvetica, sans-serif');
  T('AURORA',NAVY,L,3.2,9.4,1.9,'700 100px Arial, Helvetica, sans-serif');
  T('Crossroads on the Fox',NAVY,L,2.1,9.4,.5,'italic 400 100px Arial, Helvetica, sans-serif');
}

function drawPlainfield(x,W,Hm,cx){                 /* one line of spaced red capitals, PLAINFIELD, across the widest part of the tank */
  const B=D.plain.band, Z=z=>Hm-(z-B.z0); x.fillStyle='#b3262c'; x.textAlign='center'; x.textBaseline='alphabetic';
  x.save(); x.translate(cx,Z(B.z0+2.45)); x.font='500 100px Georgia, "Times New Roman", serif'; x.letterSpacing='34px'; const w=x.measureText('PLAINFIELD').width; x.letterSpacing='0px';
  x.scale(15/w,1.9/70); x.letterSpacing='34px'; x.fillText('PLAINFIELD',0,0); x.letterSpacing='0px'; x.restore();
}

function napLogo(x,cx,cy,S,col){                    /* the square city badge: tulip-like tree, small town, two waves (redrawn in code) */
  const u=S/100, X=v=>cx+(v-50)*u, Y=v=>cy+(v-50)*u, rr=9*u, x0=X(0), y0=Y(0);
  x.fillStyle=col; x.beginPath(); x.moveTo(x0+rr,y0); x.lineTo(x0+S-rr,y0); x.quadraticCurveTo(x0+S,y0,x0+S,y0+rr); x.lineTo(x0+S,y0+S-rr); x.quadraticCurveTo(x0+S,y0+S,x0+S-rr,y0+S);
  x.lineTo(x0+rr,y0+S); x.quadraticCurveTo(x0,y0+S,x0,y0+S-rr); x.lineTo(x0,y0+rr); x.quadraticCurveTo(x0,y0,x0+rr,y0); x.fill();
  x.save(); x.globalCompositeOperation='destination-out'; x.fillStyle='#000'; x.strokeStyle='#000'; x.lineCap='round';
  const el=(a,b,rx,ry,rot)=>{ x.beginPath(); x.ellipse(X(a),Y(b),rx*u,ry*u,rot,0,7); x.fill(); };
  el(50,30,11,19,0); el(32,40,7,16,-.62); el(68,40,7,16,.62); el(20,15,3.2,3.2,0); el(31,9,2.6,2.6,0);   /* leaves and seeds */
  x.lineWidth=6*u; x.beginPath(); x.moveTo(X(50),Y(80)); x.lineTo(X(50),Y(52)); x.stroke();                                 /* trunk */
  x.lineWidth=3.2*u; x.beginPath(); x.moveTo(X(50),Y(60)); x.lineTo(X(38),Y(50)); x.moveTo(X(50),Y(60)); x.lineTo(X(62),Y(50)); x.stroke();
  x.fillRect(X(13),Y(70),26*u,9*u); x.fillRect(X(61),Y(68),26*u,11*u); x.fillRect(X(70),Y(56),9*u,13*u);                    /* low buildings and the little tower */
  x.beginPath(); x.moveTo(X(68.5),Y(56)); x.lineTo(X(74.5),Y(49)); x.lineTo(X(80.5),Y(56)); x.fill();
  x.lineWidth=2.5*u; for(const yy of [86,93]){ x.beginPath(); for(let i=0;i<=24;i++){ const q=i/24, px=X(13+74*q), pz=Y(yy+Math.sin(q*Math.PI*4)*2); i?x.lineTo(px,pz):x.moveTo(px,pz); } x.stroke(); }   /* waves */
  x.restore();
}
function napText(x,left,z,wm,hm){                    /* "Naperville" in a bold serif, navy */
  x.textAlign='left'; x.textBaseline='alphabetic'; x.save(); x.translate(left,z); x.font='700 100px Georgia, "Times New Roman", serif';
  const w=x.measureText('Naperville').width; x.scale(wm/w,hm/72); x.fillText('Naperville',0,0); x.restore();
}
/* three looks (owner's photos): napA = onion tank, badge above the name; napB = saucer tank on a fluted column, badge left of the name; napC = egg tank on a slim flared column */
function drawNapA(x,W,Hm,cx){ const Z=z=>Hm-z; x.fillStyle='#1c2f5e'; napLogo(x,cx,Z(6.5),5.2,'#1c2f5e'); napText(x,cx-7.7,Z(2.3),15.4,2.3); }
function drawNapB(x,W,Hm,cx){ const Z=z=>Hm-z; x.fillStyle='#1e4a86'; napLogo(x,cx-8.8+2.6,Z(2.9),5.2,'#1e4a86'); napText(x,cx-8.8+6.0,Z(1.5),11.6,2.8); }
function drawNapC(x,W,Hm,cx){ const Z=z=>Hm-z; x.fillStyle='#1e4a86'; napLogo(x,cx-7.1+2,Z(2.5),4.0,'#1e4a86'); napText(x,cx-7.1+4.7,Z(1.6),9.6,1.9); }

function drawMont(x,W,Hm,cx){                       /* small wave badge at the left, then "Montgomery" in blue capitals-and-lowercase serif */
  const Z=z=>Hm-z, x0=cx-13.6, bw=8.4, bh=2.8, yt=Z(2.9), r=.35;
  x.fillStyle='#9cc3e6'; x.beginPath(); x.moveTo(x0+r,yt); x.lineTo(x0+bw-r,yt); x.quadraticCurveTo(x0+bw,yt,x0+bw,yt+r); x.lineTo(x0+bw,yt+bh-r); x.quadraticCurveTo(x0+bw,yt+bh,x0+bw-r,yt+bh);
  x.lineTo(x0+r,yt+bh); x.quadraticCurveTo(x0,yt+bh,x0,yt+bh-r); x.lineTo(x0,yt+r); x.quadraticCurveTo(x0,yt,x0+r,yt); x.fill();
  x.fillStyle='#1f3f8f'; x.beginPath(); x.moveTo(x0,yt+bh); x.lineTo(x0,yt+bh*.66); for(const [a,b] of [[.08,.5],[.16,.72],[.26,.42],[.36,.66],[.47,.38],[.58,.62],[.7,.36],[.82,.58],[.92,.4],[1,.5]]) x.lineTo(x0+bw*a,yt+bh*b); x.lineTo(x0+bw,yt+bh); x.closePath(); x.fill();
  x.textAlign='left'; x.textBaseline='alphabetic'; x.save(); x.translate(x0+bw+.8,Z(1.6)); x.font='500 100px Georgia, "Times New Roman", serif'; x.letterSpacing='5px';
  const w=x.measureText('Montgomery').width; x.scale(16.6/w,2.1/70); x.fillText('Montgomery',0,0); x.letterSpacing='0px'; x.restore();
}

const YK2_PROF=[[26.0,1.900],[26.3,2.050],[26.6,2.231],[26.9,2.473],[27.2,2.774],[27.5,3.128],[27.8,3.529],[28.1,3.966],[28.4,4.429],[28.7,4.907],[29.0,5.389],[29.3,5.867],[29.6,6.333],[29.9,6.779],[30.2,7.202],[30.5,7.596],[30.8,7.957],[31.1,8.285],[31.4,8.577],[31.7,8.835],[32.0,9.058],[32.3,9.249],[32.6,9.412],[32.9,9.550],[33.2,9.664],[33.5,9.757],[33.8,9.833],[34.1,9.892],[34.4,9.936],[34.7,9.966],[35.0,9.985],[35.3,9.992],[35.6,9.988],[35.9,9.975],[36.2,9.951],[36.5,9.917],[36.8,9.872],[37.1,9.816],[37.4,9.748],[37.7,9.667],[38.0,9.572],[38.3,9.460],[38.6,9.330],[38.9,9.179],[39.2,9.006],[39.5,8.808],[39.8,8.582],[40.1,8.324],[40.4,8.031],[40.7,7.700],[41.0,7.326],[41.3,6.906],[41.6,6.435],[41.9,5.908],[42.2,5.320],[42.5,4.666],[42.8,3.941]];   /* the photo's bowl outline, measured row by row and smoothed with a spline (max 0.18 m off the measured points) */
const YK2_FOX={w:1074,h:792,g:[[13,38,9,50,12,54,14,67,22,81,116,197,116,202,113,205,83,220,39,251,12,278,0,296,7,301,17,301,31,306,41,305,45,308,60,310,64,313,94,320,102,325,101,329,84,346,78,349,76,354,54,378,36,406,23,432,19,446,21,448,36,448,41,445,142,445,146,448,162,448,165,451,138,482,126,501,108,540,96,576,92,605,89,609,87,634,84,638,86,648,111,635,117,629,153,608,202,585,214,582,217,588,215,603,212,607,212,625,215,629,217,649,227,672,239,684,255,662,300,617,328,598,338,595,376,633,399,647,423,655,436,655,444,661,444,670,441,674,439,686,439,709,441,710,469,682,489,667,542,638,562,634,566,631,596,629,600,626,637,629,661,638,689,663,707,694,714,717,724,737,737,755,755,773,779,786,808,791,812,788,823,788,838,783,858,773,873,763,898,740,899,718,905,710,914,685,916,657,913,636,936,615,958,614,977,606,990,597,1016,571,1042,558,1058,541,1066,525,1073,504,1073,493,1067,484,1038,470,1003,463,967,435,919,384,914,370,923,364,923,360,884,301,817,234,743,184,693,159,668,151,630,112,625,110,593,80,530,34,485,9,466,2,438,0,426,2,408,14,399,27,393,42,391,55,388,59,386,87,383,90,280,50,236,38,219,36,215,33,176,29,171,26,64,24,28,29,19,32],[741,546,757,529,774,527,816,541,876,571,883,578,883,590,873,621,866,627,848,634,807,596,769,572,742,559,739,556]],k:[[161,117,163,124,250,207,247,211,232,213,232,217,248,223,263,235,259,240,245,248,246,252,257,252,261,250,300,250,345,257,345,253,308,235,306,232,308,230,368,232,368,229,360,223,321,202,273,183,256,178,249,179,244,177,240,173,244,168,255,161,252,155,241,148,190,125,180,123,170,118],[35,50,34,59,44,76,118,164,148,208,145,213,107,230,82,245,64,259,41,282,41,286,44,288,66,293,118,310,140,319,149,325,115,345,94,364,69,396,59,413,57,423,158,426,197,433,204,438,173,476,141,527,120,578,116,592,115,609,148,589,182,572,223,556,243,552,245,556,236,585,234,601,236,636,239,642,243,643,260,624,278,609,324,580,375,559,405,554,406,556,372,572,360,581,360,586,369,599,395,622,412,630,435,636,467,636,471,634,473,638,466,651,466,657,469,658,486,646,507,635,554,619,584,614,630,614,655,619,681,632,700,650,712,667,743,727,764,751,787,764,796,766,823,766,847,756,879,730,880,716,893,695,899,677,899,651,895,650,875,673,868,676,866,674,870,658,868,651,864,651,849,661,820,630,793,607,760,585,730,570,722,568,716,563,718,547,729,529,755,508,768,506,808,516,853,536,899,561,903,565,902,593,893,615,893,618,897,619,912,609,930,591,943,571,961,567,963,570,951,597,957,598,968,593,985,579,1008,547,1021,547,1031,542,1044,526,1051,506,1050,497,1045,493,994,478,942,433,904,395,879,365,880,362,893,356,887,342,853,297,814,258,777,229,741,206,695,183,655,167,623,135,569,89,509,47,475,29,452,22,437,22,422,34,415,47,410,64,408,86,410,123,408,126,352,100,299,79,238,60,194,50,149,45,145,43,118,42,66,43,63,45,46,46],[856,675,845,697,835,709,828,712,818,706,814,698,820,691,833,687,852,673],[892,669,894,671,893,680,887,692,876,704,870,703,866,698,881,685,888,672],[631,592,639,588,668,588,692,595,705,602,729,626,778,694,803,720,817,728,831,732,839,732,842,730,847,730,848,732,840,738,823,745,798,745,785,739,769,724,731,661,707,629,697,619,682,608,668,601,647,595,635,595],[1042,504,1039,514,1033,519,1026,521,1011,519,998,514,996,511,999,508,1014,508,1037,502],[108,92,113,88,152,89,221,98,288,115,341,135,405,167,476,212,487,222,485,226,476,231,476,234,479,236,505,236,542,240,565,245,576,244,576,241,537,207,478,166,480,163,491,161,539,163,595,173,659,192,705,213,759,246,798,279,823,305,850,344,852,352,842,370,854,374,904,422,986,491,984,495,968,500,936,485,937,490,982,536,978,540,961,547,943,548,923,545,897,535,850,511,823,500,776,487,740,482,702,484,665,492,629,505,596,522,593,517,600,500,600,491,583,502,569,499,526,496,467,496,433,499,401,506,368,517,357,523,354,522,362,515,384,503,431,487,470,479,487,479,490,477,525,474,526,469,509,452,500,447,496,443,497,441,533,421,576,409,604,407,612,404,683,404,691,407,720,409,757,419,759,413,754,404,756,402,763,402,795,411,838,429,843,429,837,422,811,406,771,387,725,374,700,360,662,345,632,337,591,330,568,330,568,334,604,345,610,351,625,376,621,380,565,385,522,395,492,405,463,417,436,431,432,435,434,441,456,452,458,455,454,458,416,458,381,463,350,473,306,496,305,491,309,483,321,468,343,446,373,421,373,418,362,419,312,439,271,462,246,481,223,503,221,501,221,495,226,475,238,444,255,415,271,398,271,391,258,386,233,381,178,380,153,382,153,378,174,361,204,343,236,329,258,322,292,315,328,311,384,311,384,307,341,299,307,297,257,298,203,307,159,285,121,270,119,266,130,257,166,240,178,240,206,251,210,251,212,246,195,212,171,175,109,97],[503,77,505,75,547,101,561,112,591,145,588,148,580,148,551,140,536,118]],r:[[110,92,110,96,117,108,152,149,181,189,212,246,212,250,207,252,179,241,165,241,125,261,122,264,123,270,158,284,202,306,211,306,239,299,271,296,316,296,359,301,396,309,398,311,395,313,367,311,311,313,254,324,227,333,203,344,173,362,157,375,158,380,196,378,232,380,266,388,274,393,254,417,240,441,228,471,223,498,230,497,261,469,296,447,326,432,369,416,380,415,339,449,320,469,310,482,308,492,314,492,352,472,389,461,418,457,454,456,455,452,452,449,430,440,429,437,437,430,494,404,546,388,587,381,619,379,622,376,619,366,604,346,579,337,564,334,561,332,564,329,589,329,609,332,661,344,699,359,724,373,756,381,777,389,820,411,855,434,863,443,898,461,923,478,932,480,966,499,978,497,984,493,982,487,926,441,853,374,842,374,839,371,850,354,849,343,835,321,803,284,774,258,747,238,708,215,679,201,630,183,568,168,540,164,490,162,482,165,484,171,500,180,561,226,579,245,573,247,519,238,475,236,471,233,482,227,485,221,474,211,411,171,339,135,258,107,206,96,150,90,112,90],[157,116,169,117,172,115,213,124,277,147,295,156,302,162,300,164,282,166,278,169,279,173,303,179,330,189,374,210,411,233,431,251,428,252,397,245,370,244,370,248,391,263,409,281,408,284,380,275,313,260,264,255,240,255,238,253,261,238,261,233,249,224,228,215,230,212,246,210,246,203,171,132],[511,81,510,85,532,112,550,139,580,147,586,147,588,145,586,138,562,113,524,85]],wh:[[889,679,886,679,870,696,871,702,877,702,881,698,889,684],[852,678,849,677,834,688,817,696,818,703,827,710,835,707,847,691],[648,591,648,594,665,598,680,605,694,615,710,631,730,657,767,718,779,733,790,740,802,744,817,744,838,737,838,733,827,733,809,726,793,713,768,683,726,624,708,606,697,599,681,593,661,590],[1039,506,1035,504,1025,508,1005,511,1005,515,1013,518,1031,518,1036,515],[978,538,977,531,918,473,869,445,838,430,798,414,761,404,758,405,758,410,764,420,761,423,753,419,725,412,692,407,657,405,604,407,551,417,517,430,500,441,500,445,513,454,526,467,531,475,529,477,480,480,454,484,413,494,380,507,380,510,385,510,414,501,460,494,533,494,584,499,603,487,605,490,596,517,600,518,625,505,670,489,699,482,739,480,771,484,825,499,852,510,903,536,927,544,951,546,964,544],[185,119,185,122,224,138,258,157,261,161,244,170,245,175,269,180,311,196,351,216,368,227,375,234,371,236,339,231,313,232,314,236,356,257,360,261,359,263,328,256,302,253,284,253,284,257,327,262,405,282,406,278,396,267,365,244,386,243,389,245,412,247,419,250,427,249,427,246,417,237,374,210,314,183,275,171,282,166,299,163,299,159,295,156,239,132,196,120]]};
/* The Yorkville fox (side view, mouth open): shapes traced from the owner's picture (2026-12-15), as polygons in the picture's own pixels (1074 x 792 around the fox):
   g = grey edge, k = black, r = red, wh = white, painted in that order, each list even-odd (holes). Only coordinates are kept, no picture pixels. */
function drawFoxSide(x,cx,zc,hm,Z){
  const s=hm/YK2_FOX.h, w=YK2_FOX.w*s;
  x.save(); x.translate(cx-w/2,Z(zc)-hm/2); x.scale(s,s);
  for(const [L,c] of [[YK2_FOX.g,'#a9adb2'],[YK2_FOX.k,'#17191c'],[YK2_FOX.r,'#c8202a'],[YK2_FOX.wh,'#f2f4f6']]){
    x.globalCompositeOperation=c==='#f2f4f6'?'destination-out':'source-over';       /* white = the tank's own white (palette 0 only comes from an empty cell) */
    x.fillStyle=c; x.beginPath();
    for(const a of L){ x.moveTo(a[0],a[1]); for(let i=2;i<a.length;i+=2) x.lineTo(a[i],a[i+1]); x.closePath(); }
    x.fill('evenodd'); }
  x.restore(); }
const YK_PROF=[[24.6,2.03],[25.45,2.12],[26.18,2.41],[26.91,3.02],[27.64,3.9],[28.36,4.77],[29.09,5.64],[29.82,6.48],[30.55,7.37],[31.28,8.26],[32.01,8.96],[32.74,9.4],[33.47,9.74],[34.2,9.88],[34.93,9.96],[35.66,10.0],[36.39,9.93],[37.12,9.74],[37.85,9.46],[38.58,9.01],[39.31,8.36],[40.04,7.43],[40.77,6.19],[40.92,5.87],[41.07,5.56],[41.21,5.11],[41.36,4.69],[41.5,4.16],[41.65,3.61],[41.8,2.99],[42.0,2.4]];
const OSW2_PROF=[[19.14,2.65],[19.87,2.95],[20.59,3.3],[21.31,3.95],[22.03,4.71],[22.75,5.47],[23.48,6.23],[24.2,7.0],[24.92,7.8],[25.64,8.6],[26.36,9.4],[27.08,10.16],[27.81,10.81],[28.53,11.28],[29.25,11.64],[29.97,11.86],[30.7,11.97],[31.5,12.0],[32.2,11.97],[32.86,11.91],[33.58,11.73],[34.31,11.41],[35.03,11.01],[35.75,10.45],[36.47,9.75],[37.19,8.74],[37.92,6.9],[38.3,5.6],[38.64,4.1],[39.0,2.5]];
const OSW_PROF=[[19.9,2.4],[20.15,2.68],[20.5,3.15],[21.19,3.75],[22.01,4.55],[22.83,5.45],[23.66,6.5],[24.48,7.6],[25.3,8.75],[26.12,9.85],[26.95,10.7],[27.77,11.3],[29.41,11.9],[31.06,12.0],[32.7,11.9],[34.35,11.5],[35.17,10.9],[35.99,10.0],[36.81,8.45],[37.64,5.1],[37.9,3.6]];
function profR(P,z){ if(z<=P[0][0]) return P[0][1]; if(z>=P[P.length-1][0]) return P[P.length-1][1];   /* Catmull-Rom through traced (z, r) points */
  for(let i=1;i<P.length;i++) if(z<P[i][0]){ const a=P[Math.max(0,i-2)][1], b=P[i-1][1], c=P[i][1], d=P[Math.min(P.length-1,i+1)][1], u=(z-P[i-1][0])/(P[i][0]-P[i-1][0]);
    return .5*(2*b+(c-a)*u+(2*a-5*b+4*c-d)*u*u+(3*b-a-3*c+d)*u*u*u); } return 0; }
function drawOswego(x,Hm,cx){                       /* Village of Oswego logo, traced from the owner's photo (coordinates only, no photo pixels):
     across the tank as angles from the tank's outline in the photo (x here = angle x Rref), up it in metres at 28.42 px/m, mapped onto the traced tank (30.4 px/m) by Z. */
  const Z=z=>Hm-((38.13-.9349*(37.9-z))-25.2), NAVY='#20263a', BLUE='#2b84c6', GREEN='#3f9a48', TEAL='#2c8a74', TAN='#cfae7a';
  const word=(s,font,left,right,base,top,ref)=>{ x.save(); x.font=font; const m=x.measureText(s), mr=x.measureText(ref), asc=mr.actualBoundingBoxAscent||70, l0=m.actualBoundingBoxLeft||0, w=(m.actualBoundingBoxRight||m.width)+l0;
    x.translate(left,base); x.scale((right-left)/w,(base-top)/asc); x.textAlign='left'; x.textBaseline='alphabetic'; x.fillText(s,l0,0); x.restore(); };
  /* the river (traced outline): starts at a point by the O's foot, runs down to the right just under the letters, steps down in a hook under "e"/"g", then sweeps up to a point past the "o" */
  const R=[[-10.77,27.04],[-10.14,26.83],[-7.61,26.66],[-7.25,26.55],[-6.87,26.55],[-5.68,26.38],[-5.36,26.27],[-5.08,26.27],[-4.87,26.17],[-4.35,26.09],[-4.13,25.95],[-3.8,25.92],[-3.35,25.74],[-2.89,25.71],[-2.67,25.53],[-1.53,25.43],[-1.25,25.32],[0.27,25.29],[0.47,25.14],[0.47,25.0],[0.38,24.9],[0.38,24.58],[0.55,24.41],[0.82,24.27],[2.83,24.02],[3.53,24.02],[4.62,24.19],[5.06,24.19],[5.82,24.34],[6.14,24.48],[6.66,24.58],[7.23,24.9],[7.62,24.97],[8.74,25.85],[8.94,25.92],[9.28,26.27],[10.4,26.62],[10.4,26.69],[10.14,26.73],[10.25,26.94],[9.9,26.94],[8.27,26.34],[7.19,25.71],[6.89,25.64],[6.45,25.39],[5.98,25.29],[5.65,25.04],[4.57,24.79],[3.12,24.69],[2.74,24.72],[2.56,24.9],[2.54,25.07],[2.69,25.29],[2.79,25.67],[2.61,25.99],[2.24,26.09],[1.7,26.13],[1.28,26.06],[0.02,26.06],[-0.08,26.13],[-1.47,26.17],[-2.99,26.55],[-4.97,26.83],[-5.15,26.94],[-5.79,27.04],[-6.87,27.08],[-8.92,27.29],[-9.37,27.29],[-9.47,27.22],[-9.75,27.29]];
  x.fillStyle=BLUE; x.beginPath(); R.forEach((p,i)=>i?x.lineTo(cx+p[0],Z(p[1])):x.moveTo(cx+p[0],Z(p[1]))); x.closePath(); x.fill();
  /* three pale cattail heads over the O's top-left, leaning right, thin stems down to the O's foot */
  x.strokeStyle=TAN; x.lineCap='round'; x.lineWidth=.12;
  const tails=[[-11.07,32.25,.5,.17,.15],[-9.62,32.85,.72,.19,.56],[-9.0,32.62,.62,.19,.9]];
  for(const [hx,hz,,,rot] of tails){ x.beginPath(); x.moveTo(cx-10.95,Z(27.3)); x.quadraticCurveTo(cx-10.95+(hx+10.95)*.15,Z(30),cx+hx-Math.sin(rot)*.5,Z(hz-Math.cos(rot)*.5)); x.stroke(); }
  x.fillStyle=TAN; for(const [hx,hz,l,w,rot] of tails){ x.save(); x.translate(cx+hx,Z(hz)); x.rotate(rot); x.beginPath(); x.ellipse(0,0,w,l,0,0,7); x.fill();
    x.beginPath(); x.moveTo(-.04,-l+.05); x.lineTo(0,-l-.35); x.lineTo(.04,-l+.05); x.fill(); x.restore(); }
  /* green blades up and to the left of the O's foot, and the teal arrow leaf inside the O */
  x.fillStyle=GREEN; const blade=(bx,bz,tx,tz,w)=>{ x.beginPath(); x.moveTo(cx+bx-w,Z(bz)); x.quadraticCurveTo(cx+(bx+tx)/2-w*.6,Z((bz+tz)/2),cx+tx,Z(tz)); x.quadraticCurveTo(cx+(bx+tx)/2+w*.6,Z((bz+tz)/2),cx+bx+w,Z(bz)); x.closePath(); x.fill(); };
  blade(-10.9,27.2,-12.35,30.95,.2); blade(-10.85,27.2,-11.75,29.4,.18); blade(-10.75,27.2,-11.2,28.3,.16); blade(-10.6,27.2,-10.3,28.0,.12);
  x.fillStyle=TEAL; x.beginPath(); x.moveTo(cx-10.35,Z(27.3)); x.lineTo(cx-10.3,Z(29.2)); x.lineTo(cx-10.55,Z(29.0)); x.lineTo(cx-10.07,Z(30.0)); x.lineTo(cx-9.75,Z(28.95)); x.lineTo(cx-9.98,Z(29.15)); x.lineTo(cx-10.0,Z(27.3)); x.closePath(); x.fill();
  /* the name: "Oswego" in a plain serif (O 4.45 m tall, x-height 2.8 m), "Village Of" in a light sans above "swe" */
  x.fillStyle=NAVY;
  const SERIF='400 100px "Times New Roman", Times, "Liberation Serif", Georgia, serif', SANS='400 100px Optima, Candara, "Segoe UI", Arial, sans-serif';
  word('O',SERIF,-11.07+cx,-6.66+cx,Z(27.3),Z(31.8),'O');
  word('swego',SERIF,-6.13+cx,10.8+cx,Z(27.3),Z(30.05),'swe');
  word('Village Of',SANS,-6.17+cx,0.13+cx,Z(30.97),Z(32.09),'V');
}
// ---------- the designs (heights in metres from the ground; measured off the photos) ----------
const D={
  york:{
    // Traced from the owner's photo (2026-12-14, 34.25 px/m, tank 20 m across): rounded crown, widest 10 m at 35.7 m, the bowl curving
    // in to a 4.1 m column at 24.6 m, two hoop rings and a hatch on the column under the bowl, and a tall cone flaring out to 6.7 m at
    // the ground from 7 m up. Two thin red bands with red "YORKVILLE" between them twice round the tank, the fox head between the names.
    r(z){ if(z<6.96) return 2.03+1.32*Math.pow((6.96-z)/6.96,1.3); if(z<24.6) return 2.03; return profR(YK_PROF,z); },
    top:42.0, light:43.3, smooth:true, widest:35.66, bowl:24.6,
    rings:[[0,6.96,.3],[6.96,24.6,17.64],[24.6,33.65,.4],[38.44,42,.3]],
    band:{z0:33.65,z1:38.44,rowH:.12,M:960,P:32,Rref:9.9,copies:2,
      pal:['#f2f4f6','#c8202a'],
      draw(x,W,Hm,cx){                                            // x: canvas scaled to metres; y = 0 at the top of the band
        const Z=z=>Hm-(z-33.65); x.fillStyle='#c8202a';
        x.fillRect(0,Z(38.44),W,.5); x.fillRect(0,Z(34.17),W,.52);   // the two red bands, all the way round (photo: .5 m each)
        x.save(); x.font='500 100px Arial, Helvetica, sans-serif'; const m=x.measureText('YORKVILLE'), asc=x.measureText('Y').actualBoundingBoxAscent||72,
          l0=m.actualBoundingBoxLeft||0, w=(m.actualBoundingBoxRight||m.width)+l0;
        x.translate(cx-8.2,Z(34.7)); x.scale(16.4/w,2.77/asc); x.textAlign='left'; x.textBaseline='alphabetic'; x.fillText('YORKVILLE',l0,0); x.restore(); }},
    // the Yorkville Foxes fox head, centred between the two YORKVILLEs (front and back), filling the space between the bands
    decal:{x:'mid',z0:33.97,z1:37.45,cell:.033,color:'#c8202a',units:[96,142],draw:drawFox},
    extras(t,f){
      const k=kx(t), P=(dx,dy)=>[t.lng+dx/k,t.lat+dy/111320], box=(dx,dy,hx,hy,z0,z1,c)=>f.push(F([[P(dx-hx,dy-hy),P(dx+hx,dy-hy),P(dx+hx,dy+hy),P(dx-hx,dy+hy),P(dx-hx,dy-hy)]],z0,z1,c));
      const cyl=(dx,dy,r,z0,z1,c)=>{ const q={lng:t.lng+dx/k,lat:t.lat+dy/111320}; f.push(F([circle(q,r,16)],z0,z1,c)); }, W2='#eef0f2', DK='#4f555c';
      /* roof vent like the photo: a two-tier mushroom cap just off centre */
      cyl(.4,0,.42,41.95,42.35,W2); cyl(.4,0,.62,42.35,42.45,W2); cyl(.4,0,.44,42.45,42.7,W2); cyl(.4,0,.6,42.7,42.8,W2); cyl(.4,0,.25,42.8,42.9,W2);
      box(-.3,0,.3,.2,41.95,42.2,DK);                                                     /* dark box beside it */
      box(-.33,.05,.03,.03,42.2,43.1,DK); box(-.33,.05,.1,.1,43.1,43.3,'#c0262d');         /* red light on a thin post (the beacon) */
      box(-.12,.15,.05,.05,41.95,42.6,W2);                                                /* white pipe */
      box(-2.2,0,.04,.04,41.6,43.6,DK); box(-2.2,.1,.07,.04,42.3,42.9,'#cfd5dc'); box(-2.2,-.1,.07,.04,42.5,43.0,'#cfd5dc');   /* antenna mast at the left */
      box(2.2,0,.04,.04,41.6,42.8,W2); box(2.45,.15,.04,.04,41.5,42.7,W2);                /* two short white posts at the right */
      /* under the bowl, as in the photo: two hoop rings round the column on little arms, a square hatch between them */
      for(const z of [24.8,23.46]){ f.push(F([circle(t,2.27,40),circle(t,2.2,40).reverse()],z-.05,z+.05,W2));
        for(let i=0;i<8;i++){ const a=i/8*2*Math.PI+.3; box(Math.cos(a)*2.12,Math.sin(a)*2.12,.03,.03,z-.04,z+.03,W2); } }
      box(0,-2.05,.33,.04,23.75,24.4,'#dfe2e6');
      f.push(F([circle(t,2.07,40),circle(t,2.0,40).reverse()],6.9,7.0,'#e4e7ea')); }   /* seam where the base cone starts */
  },
  york2:{
    // Yorkville's tower beside the high school's football field, traced from the owner's close-up photo (2026-12-15; tank 20 m across): a squashed egg,
    // broad crown, widest 10 m at 35.7 m, tapering to a plain 3.8 m column; two red bands each with a thin black line on its inside and black
    // "YORKVILLE" between them (no fox), a cell-antenna frame on the crown. Smooth like the others.
    r(z){ if(z<6.96) return 1.9+1.32*Math.pow((6.96-z)/6.96,1.3); if(z<26.0) return 1.9;
      return profR(YK2_PROF,z); },                                                                                                  /* bowl outline measured off the photo, row by row */
    top:42.9, light:46.6, smooth:true, widest:35.66, bowl:26.0,
    rings:[[0,6.96,.3],[6.96,26.0,19.04],[26.0,31.8,.4],[39.6,42.9,.3]],
    band:{z0:31.8,z1:39.6,rowH:.06,M:1920,P:64,Rref:9.9,copies:2,
      pal:['#f2f4f6','#c8202a','#17191c','#a9adb2'],
      draw(x,W,Hm,cx){                                            // y = 0 at the top of the band
        const Z=z=>Hm-(z-31.8);
        x.fillStyle='#c8202a'; x.fillRect(0,Z(39.58),W,.63); x.fillRect(0,Z(32.5),W,.6);     /* the two red bands, all the way round */
        x.fillStyle='#17191c'; x.fillRect(0,Z(38.8),W,.16); x.fillRect(0,Z(32.78),W,.16);      /* the thin black line on the inside of each */
        x.save(); x.font='700 100px Arial, Helvetica, sans-serif'; const m=x.measureText('YORKVILLE'), asc=x.measureText('Y').actualBoundingBoxAscent||72,
          l0=m.actualBoundingBoxLeft||0, w=(m.actualBoundingBoxRight||m.width)+l0;
        x.fillStyle='#17191c'; x.translate(cx-9.25,Z(34.2)); x.scale(18.5/w,2.9/asc); x.textAlign='left'; x.textBaseline='alphabetic'; x.fillText('YORKVILLE',l0,0); x.restore();
        drawFoxSide(x,cx+15.55,35.85,5.3,Z); }},   /* the fox sits midway between this copy's word and the next one's */
    extras(t,f){
      const k=kx(t), P=(dx,dy)=>[t.lng+dx/k,t.lat+dy/111320], box=(dx,dy,hx,hy,z0,z1,c)=>f.push(F([[P(dx-hx,dy-hy),P(dx+hx,dy-hy),P(dx+hx,dy+hy),P(dx-hx,dy+hy),P(dx-hx,dy-hy)]],z0,z1,c));
      const LG='#cfd5dc', MG='#9aa0a6', DK='#4f555c';
      /* the antenna frame on the crown, as in the photo: a low ring, a cross-beam, and panels of different heights along it */
      f.push(F([circle(t,4.3,40),circle(t,4.18,40).reverse()],42.5,43.0,MG));
      box(0,0,4.9,.07,44.25,44.4,MG); box(0,0,4.5,.06,43.5,43.6,MG);
      box(-4.4,0,.45,.17,42.9,46.5,LG); box(-2.6,0,.34,.16,43.2,45.8,LG); box(-.6,0,.3,.14,43.4,45.2,LG); box(.35,.1,.22,.12,43.4,44.9,MG);
      box(1.2,.05,.48,.22,43.3,45.6,LG); box(2.9,0,.2,.1,43.3,44.5,LG); box(4.4,0,.5,.17,42.9,46.5,LG); box(4.95,.1,.14,.1,43.1,44.3,MG);
      for(const x of [-4.4,-2.6,1.2,4.4]) box(x,0,.05,.05,42.4,44.3,MG);                                  /* posts under the beam */
      box(-1.6,.25,.04,.04,44.4,46.2,DK); box(-1.6,.25,.1,.1,46.2,46.45,'#c0262d');                         /* red light on a thin post (the beacon) */
      f.push(F([circle(t,1.95,40),circle(t,1.88,40).reverse()],25.9,26.0,'#e4e7ea'));                      /* seam where the bowl meets the column */
      f.push(F([circle(t,1.95,40),circle(t,1.88,40).reverse()],6.9,7.0,'#e4e7ea')); }                      /* seam where the base cone starts */
  },
  sg:{
    // egg tank (19 m wide, widest ~7 m below the top) tapering into a short flared neck on a slim column; ~45 m to the
    // tank top, antenna mast to ~57 m. Measured off the owner's two photos (tank : column width about 4 : 1).
    r(z){ if(z<1) return 3.0; if(z<26) return 2.25; if(z<28.6) return 2.25+(z-26)/2.6*.55;
      if(z<37.7){ const t=(37.7-z)/9.1; return 2.8+6.7*Math.pow(Math.max(0,1-t*t),.8); }
      const t=Math.min(1,(z-37.7)/7.3); return 9.5*Math.sqrt(Math.max(0,1-t*t)); },
    top:45, light:57.3,
    rings:[[0,1,1],[1,26,25],[26,28.6,.65],[28.6,35.5,.45],[42.5,45,.4]],
    band:{z0:35.5,z1:42.5,rowH:7/24,M:480,Rref:9.0,copies:2,
      pal:['#f2f4f6','#1c2a6b','#8098c8','#1f5a3a','#2f8a52','#4aa268','#4a5d98'],
      draw(x,W,Hm,cx){
        const Z=z=>Hm-(z-35.5);
        // ---- "SUGAR GROVE": small caps, big S and G, navy with a light-blue edge ----
        const parts=[['S',1],['UGAR',0],[' ',0],['G',1],['ROVE',0]], FONT='700 100px Georgia, "Times New Roman", serif';
        x.font=FONT; const asc=x.measureText('H').actualBoundingBoxAscent||70, sc=[2.1/asc,2.8/asc];
        let nat=0; for(const [s,b] of parts) nat+=x.measureText(s).width*sc[b]+(s===' '?0:.12);
        const fx=16/nat, x0=cx-14.1, base=Z(37.4);
        for(const [col,dx,dy] of [['#8098c8',-.2,.16],['#1c2a6b',0,0]]){
          x.fillStyle=col; let px=x0+dx;
          for(const [s,b] of parts){ x.save(); x.translate(px,base+dy); x.scale(sc[b]*fx,sc[b]); x.font=FONT; x.textBaseline='alphabetic'; x.fillText(s,0,0); x.restore();
            px+=(x.measureText(s).width*sc[b]+(s===' '?0:.12))*fx; } }
        // ---- the trees, to the right of the name: four trees on a common ground line, each with a shadow ----
        const tx=cx+3.7, g=Z(37.0);
        const blob=(cxm,cz,rx,ry,col)=>{ x.fillStyle=col; for(const [ox,oz,f] of [[0,0,1],[-.55,-.25,.7],[.55,-.2,.72],[-.3,.45,.66],[.35,.45,.62],[0,-.5,.6]]){
          x.beginPath(); x.ellipse(tx+cxm+ox*rx,Z(cz+oz*ry),rx*f,ry*f,0,0,7); x.fill(); } };
        const trunk=(cxm,top)=>{ x.strokeStyle='#1f5a3a'; x.lineCap='round'; x.lineWidth=.26;
          x.beginPath(); x.moveTo(tx+cxm,g); x.lineTo(tx+cxm,Z(top)); x.stroke(); x.lineWidth=.16;
          x.beginPath(); x.moveTo(tx+cxm,Z(top-.3)); x.lineTo(tx+cxm-.45,Z(top+.35)); x.moveTo(tx+cxm,Z(top-.4)); x.lineTo(tx+cxm+.5,Z(top+.3)); x.stroke(); };
        const shadow=(a,b)=>{ x.strokeStyle='#1f5a3a'; x.lineWidth=.22; x.beginPath(); x.moveTo(tx+a,g+.05); x.lineTo(tx+b,g+.3); x.stroke(); };
        const T=[[.8,39.3,.75,1.25,'#4aa268',38.4],[2.3,40.1,1.15,1.45,'#1f5a3a',39.0],[6.8,40.3,1.25,1.15,'#4aa268',39.4],[4.4,40.7,1.7,1.55,'#2f8a52',39.4]];
        for(const t of T){ shadow(t[0]-.3,t[0]-1.6); trunk(t[0],t[5]); }
        for(const t of T) blob(t[0],t[1],t[2],t[3],t[4]);
        for(const t of T) trunk(t[0],t[5]-.6);                     // trunk base stays visible under the canopy
      }},
    extras(t,f){
      f.push(F([circle(t,3.7,24),circle(t,3.45,24).reverse()],44.4,45.4,RAIL));      // antenna platform rail
      for(let i=0;i<9;i++){ const a=i/9*2*Math.PI, k=kx(t), cx=t.lng+Math.cos(a)*3.3/k, cy=t.lat+Math.sin(a)*3.3/111320;   // panel antennas
        const ux=Math.cos(a), uy=Math.sin(a), vx=-uy, vy=ux, P=(u,v)=>[cx+(ux*u+vx*v)/k,cy+(uy*u+vy*v)/111320];
        f.push(F([[P(-.18,-.3),P(.18,-.3),P(.18,.3),P(-.18,.3),P(-.18,-.3)]],45.2,48.6,'#cfd5dc')); }
      f.push(F([circle(t,2.2,16),circle(t,2.0,16).reverse()],47.4,47.8,RAIL));     // antenna frame
      f.push(F([circle(t,.35,8)],44.8,57,RAIL));                                      // mast
      f.push(F([circle(t,1.3,12),circle(t,1.1,12).reverse()],53.6,54.0,RAIL));
      for(let i=0;i<3;i++){ const a=i/3*2*Math.PI+.4, k=kx(t), cx=t.lng+Math.cos(a)*1.2/k, cy=t.lat+Math.sin(a)*1.2/111320;
        f.push(F([[[cx-.12/k,cy-.12/111320],[cx+.12/k,cy-.12/111320],[cx+.12/k,cy+.12/111320],[cx-.12/k,cy+.12/111320],[cx-.12/k,cy-.12/111320]]],53.8,56.2,'#cfd5dc')); } }
  },
  osw:{
    // Tank outline traced from the owner's photo (2026-12-14): radius at each height, 30.4 px/m (the tank 24 m across), crown at
    // 37.9 m with a broad flat top, widest 12 m at ~31 m, tapering and curving in under the bowl straight onto a 4.8 m column at 19.9 m.
    r(z){ if(z<0.9) return 3.6; if(z<1.5) return 3.0; if(z<19.9) return 2.4;
      const P=OSW_PROF; if(z>=P[P.length-1][0]) return P[P.length-1][1];
      for(let i=1;i<P.length;i++) if(z<P[i][0]){ const a=P[Math.max(0,i-2)][1], b=P[i-1][1], c=P[i][1], d=P[Math.min(P.length-1,i+1)][1], u=(z-P[i-1][0])/(P[i][0]-P[i-1][0]);   /* smooth (Catmull-Rom) through the traced points */
        return .5*(2*b+(c-a)*u+(2*a-5*b+4*c-d)*u*u+(3*b-a-3*c+d)*u*u*u); } return 0; },
    top:37.9, light:46.3, smooth:true, widest:31.06, bowl:19.9,
    rings:[[0,.9,.9],[.9,1.5,.6],[1.5,19.9,18.4],[19.9,20.5,.15],[20.5,25.2,.4],[35.4,36.6,.3],[36.6,37.9,.2]],
    band:{z0:25.2,z1:35.4,rowH:.12,M:960,P:32,Rref:11.4,copies:2,
      pal:['#f2f4f6','#20263a','#2b84c6','#3f9a48','#2c8a74','#cfae7a'],
      draw(x,W,Hm,cx){ drawOswego(x,Hm,cx); }},
    extras(t,f){                                                                        /* the platform on the flat crown, as in the photo */
      const k=kx(t), P=(dx,dy)=>[t.lng+dx/k,t.lat+dy/111320], box=(dx,dy,hx,hy,z0,z1,c)=>f.push(F([[P(dx-hx,dy-hy),P(dx+hx,dy-hy),P(dx+hx,dy+hy),P(dx-hx,dy+hy),P(dx-hx,dy-hy)]],z0,z1,c));
      const RW='#e3e6e9', DK='#4f555c';
      f.push(F([circle(t,3.7,32)],37.8,37.95,WHITE));                                  /* deck */
      f.push(F([circle(t,3.35,36),circle(t,3.22,36).reverse()],37.95,38.12,RW));      /* toe board */
      f.push(F([circle(t,3.35,36),circle(t,3.24,36).reverse()],38.5,38.58,RW));       /* mid rail */
      f.push(F([circle(t,3.37,36),circle(t,3.22,36).reverse()],38.95,39.05,RW));      /* top rail */
      for(let i=0;i<36;i++){ const a=i/36*2*Math.PI; box(Math.cos(a)*3.3,Math.sin(a)*3.3,.04,.04,37.95,39.05,RW); }   /* white posts */
      box(.36,.3,.07,.07,37.95,46.0,DK);                                               /* tall dark mast, just right of centre */
      box(.36,.3,.13,.13,46.0,46.25,'#c0262d');                                        /* red light on it (the beacon) */
      box(-1.3,1.4,.04,.04,37.95,39.6,DK); box(-1.3,1.4,.16,.07,39.6,40.0,'#a8262c');  /* small red box on a post */
      box(-3.05,.4,.04,.04,37.95,39.9,DK);                                             /* short pole at the left end */
      for(const [dx,dy,h] of [[1.6,.9,42.2],[2.0,.5,41.6],[2.35,1.2,42.6],[2.7,.2,41.2],[2.95,-.5,41.9]]) box(dx,dy,.03,.03,37.95,h,DK);   /* thin whip antennas on the right */
      box(-2.5,.8,.22,.2,37.95,38.35,DK);                                              /* dark boxes at the base of the rail */
      for(const dx of [1.7,2.1,2.5,2.85]) box(dx,-1.3,.16,.12,37.95,38.25,DK);
      f.push(F([circle(t,.5,10)],37.9,38.6,RW));                                                                                /* hatch */
      /* where the column meets the bowl, as in the photo: one big hoop rail round the neck and two smaller hoops round the pole below it (owner: no other rings) */
      f.push(F([circle(t,3.5,40),circle(t,3.41,40).reverse()],20.22,20.32,RW));
      for(let i=0;i<10;i++){ const a=i/10*2*Math.PI+.2; box(Math.cos(a)*(2.4+3.45)/2,Math.sin(a)*(2.4+3.45)/2,.035,.035,20.22,20.3,RW); }   /* little arms holding the hoop */
      for(const z of [18.55,17.35]){ f.push(F([circle(t,2.68,32),circle(t,2.6,32).reverse()],z-.05,z+.05,RW));   /* two smaller hoop rings round the pole below the big one */
        for(let i=0;i<8;i++){ const a=i/8*2*Math.PI+.4; box(Math.cos(a)*2.53,Math.sin(a)*2.53,.03,.03,z-.04,z+.03,RW); } }}
  },
  osw2:{
    // Oswego's tower off Orchard Road, traced from the owner's photo (2026-12-15, 27.7 px/m, tank 24 m across): a taller egg-shaped bowl
    // (widest 12 m at 32.5 m) tapering into a 5.1 m column at 19 m, two hoop rings near the top of the column, and the column flaring
    // out into a cone at the foot (8.6 m across at the ground, from 8.3 m up). Same village logo as the other Oswego tower, at the
    // photo's size (65 % of it), twice round the tank; a rectangular railed platform on the flat crown.
    r(z){ if(z<8.3) return 2.56+(4.3-2.56)*Math.pow((8.3-z)/8.3,1.15); if(z<19.14) return 2.56; return profR(OSW2_PROF,z); },
    top:39.0, light:40.9, smooth:true, widest:31.5, bowl:19.14,
    rings:[[0,8.3,.3],[8.3,19.14,10.84],[19.14,29.0,.4],[35.4,39.0,.3]],
    band:{z0:29.0,z1:35.4,rowH:.12,M:960,P:32,Rref:11.4,copies:2,
      pal:['#f2f4f6','#20263a','#2b84c6','#3f9a48','#2c8a74','#cfae7a'],
      draw(x,W,Hm,cx){ x.save(); x.translate(cx-.25,Hm-(31.06-29.0)); x.scale(.67,.74); x.translate(-cx,-7.18); drawOswego(x,10.2,cx);   /* photo: letters ~13 % taller than a plain 65 % copy */ x.restore(); }},
    extras(t,f){                                                                        /* rectangular railed platform on the crown, as in the photo */
      const k=kx(t), P=(dx,dy)=>[t.lng+dx/k,t.lat+dy/111320], box=(dx,dy,hx,hy,z0,z1,c)=>f.push(F([[P(dx-hx,dy-hy),P(dx+hx,dy-hy),P(dx+hx,dy+hy),P(dx-hx,dy+hy),P(dx-hx,dy-hy)]],z0,z1,c));
      const RW='#e3e6e9', DK='#4f555c', HX=3.05, HY=1.8, T=39.0;
      box(0,0,HX+.1,HY+.1,T-.15,T+.05,'#f2f4f6');                                      /* deck */
      for(const [z0,z1] of [[T+.05,T+.2],[T+.5,T+.58],[T+.92,T+1.02]]){                /* toe board, mid and top rail, all four sides */
        box(0,HY,HX,.05,z0,z1,RW); box(0,-HY,HX,.05,z0,z1,RW); box(HX,0,.05,HY,z0,z1,RW); box(-HX,0,.05,HY,z0,z1,RW); }
      for(let i=0;i<=8;i++){ const x0=-HX+i*2*HX/8; box(x0,HY,.04,.04,T,T+1.02,RW); box(x0,-HY,.04,.04,T,T+1.02,RW); }
      for(let i=1;i<4;i++){ const y0=-HY+i*2*HY/4; box(HX,y0,.04,.04,T,T+1.02,RW); box(-HX,y0,.04,.04,T,T+1.02,RW); }
      box(-1.8,.6,.32,.32,T,T+.55,DK);                                                  /* small dark dish / light housing */
      box(-.1,.2,.035,.035,T,T+1.8,DK); box(-.1,.2,.11,.11,T+1.8,T+1.95,'#c0262d');     /* thin mast with the red beacon */
      f.push(F([circle(t,.5,10)],T,T+.6,RW));                                           /* hatch */
      for(const z of [18.6,17.16]){ f.push(F([circle(t,2.82,40),circle(t,2.74,40).reverse()],z-.05,z+.05,RW));   /* two hoop rings round the column */
        for(let i=0;i<8;i++){ const a=i/8*2*Math.PI+.3; box(Math.cos(a)*2.66,Math.sin(a)*2.66,.03,.03,z-.04,z+.03,RW); } }
      f.push(F([circle(t,2.62,40),circle(t,2.54,40).reverse()],8.25,8.35,'#e4e7ea')); } /* seam where the foot starts to flare */
  },
  naur:mkTank({colR:3.5,colH:22,H:16,R:11.5,wide:9.3,bz:5.4,bh:9.4,rowH:.2,M:520,Rref:11.2,copies:3,pal:['#f2f4f6','#14274e','#1f78c8'],mast:1,draw:drawNorthAurora}),
  napA:(()=>{ const d=mkTank({colR:3.2,colH:20,H:17,R:11,wide:9,dp:2.4,bz:5.8,bh:10,rowH:.2,M:520,Rref:10.8,copies:2,pal:['#f2f4f6','#1c2f5e'],mast:1,draw:drawNapA}), base=d.extras;
    d.extras=(t,f)=>{ base(t,f); let zr=d.top; while(zr>20&&d.r(zr)<6.2) zr-=.25; f.push(F([circle(t,6.3,32),circle(t,6.15,32).reverse()],zr,zr+1.1,RAIL)); }; return d; })(),
  napB:(()=>{ const d=mkTank({colR:6,colH:18,H:13.4,R:11,wide:3,bz:4.5,bh:5.8,rowH:.2,M:520,Rref:11,copies:2,pal:['#f2f4f6','#1e4a86'],mast:1,draw:drawNapB});
    d.r=z=>{ if(z<.8) return 7.2; if(z<2.2) return 6+1.2*Math.pow(1-(z-.8)/1.4,2); if(z<18) return 6; const t=z-18;
      if(t<3.6) return 6+5*(1-Math.pow(1-t/3.6,1.6)); if(t<10.6) return 11; return 11-8*((t-10.6)/2.8); }; return d; })(),
  napC:mkTank({colR:2.2,colH:24,H:17,R:10,wide:8.5,dp:2.1,fl:3.4,flh:8,bz:5.5,bh:5,rowH:.2,M:520,Rref:9.8,copies:2,pal:['#f2f4f6','#1e4a86'],mast:1,draw:drawNapC}),
  mont:mkTank({colR:2.6,colH:23,H:16,R:10,wide:7.6,dp:2.4,fl:3.2,flh:7,bz:7.2,bh:5.6,rowH:.2,M:520,Rref:9.8,copies:2,pal:['#f2f4f6','#1f3f8f','#9cc3e6'],mast:2,draw:drawMont}),
  plain:mkTank({colR:2.0,colH:24,H:14,R:10,wide:8,dp:2.7,bz:4.4,bh:5.2,rowH:.2,M:520,Rref:9.8,copies:2,pal:['#f2f4f6','#b3262c'],mast:2,draw:drawPlainfield}),
  aurS:mkTank({colR:2.7,colH:11.5,H:16,R:11,wide:10,bz:4.6,bh:9,M:520,Rref:10.8,copies:3,pal:['#f2f4f6','#1e7d5a'],mast:2,draw:drawAurora}),
  aurT:mkTank({colR:2.7,colH:24,H:16,R:11,wide:10,bz:4.6,bh:9,M:520,Rref:10.8,copies:3,pal:['#f2f4f6','#1e7d5a'],mast:2,draw:drawAurora})
};

// ---------- unrolled tank picture -> grid of colour runs (built once per design) ----------
function hexRGB(h){ const n=parseInt(h.slice(1),16); return [n>>16&255,n>>8&255,n&255]; }
function bandRuns(d,kk){
  kk=kk||1; const B=d.band, ck='runs'+kk; if(B[ck]) return B[ck];
  const rowH=B.rowH*kk, M=Math.round(B.M/kk), P=(B.P||20)/kk, circ=2*Math.PI*B.Rref, Hm=B.z1-B.z0, W=Math.ceil(circ*P), H=Math.ceil(Hm*P);
  const c=document.createElement('canvas'); c.width=W; c.height=H; const x=c.getContext('2d');
  x.scale(P,P);
  for(let i=0;i<B.copies;i++) for(const sh of [-circ,0,circ]){ x.save(); B.draw(x,circ,Hm,circ*(i+.5)/B.copies+sh); x.restore(); }   // wrap round the seam
  const px=x.getImageData(0,0,W,H).data, pal=B.pal.map(hexRGB), rows=Math.round(Hm/rowH), runs=[];
  for(let row=0;row<rows;row++){                                  // row 0 = lowest ring
    const y0=Math.floor(H-(row+1)*H/rows), y1=Math.max(y0+1,Math.floor(H-row*H/rows)), line=[];
    for(let j=0;j<M;j++){
      const x0=Math.floor(j*W/M), x1=Math.max(x0+1,Math.floor((j+1)*W/M));
      let r=0,g=0,b=0,a=0,n=0;
      for(let yy=y0;yy<y1;yy++) for(let xx=x0;xx<x1;xx++){ const o=(yy*W+xx)*4, al=px[o+3]/255; r+=px[o]*al; g+=px[o+1]*al; b+=px[o+2]*al; a+=al; n++; }
      let ci=0;
      if(a/n>.42){ let best=1e9; for(let p=1;p<pal.length;p++){ const q=pal[p], e=(r/a-q[0])**2+(g/a-q[1])**2+(b/a-q[2])**2; if(e<best){ best=e; ci=p; } } }
      line.push(ci);
    }
    const rr=[]; let s=0; for(let j=1;j<=M;j++) if(j===M||line[j]!==line[s]){ rr.push([line[s],s,j]); s=j; }
    if(rr.length>1&&rr[0][0]===rr[rr.length-1][0]){ const l=rr.pop(); rr[0]=[l[0],l[1]-M,rr[0][2]]; }   // join across the seam
    runs.push(rr);
  }
  return (B[ck]=runs);
}


// ---------- decals: a small picture (the Yorkville fox) at a finer grid than the band, laid 3 cm proud of the tank ----------
// Sampled once into cells, merged into rectangles (same columns in consecutive rows), never across a band row so each
// rectangle can sit on its own band ring. Each rectangle becomes a thin curved shell, not a wedge from the centre.
function decalRects(d){
  const C=d.decal; if(C.rects) return C.rects;
  const [uw,uh]=C.units, k=(C.z1-C.z0)/uh, cols=Math.ceil(uw*k/C.cell), rows=Math.round((C.z1-C.z0)/C.cell), P=8;
  const c=document.createElement('canvas'); c.width=cols*P; c.height=rows*P; const x=c.getContext('2d');
  x.scale(P/C.cell*k,P/C.cell*k); x.translate(uw/2,0); C.draw(x,2);
  const px=x.getImageData(0,0,c.width,c.height).data, on=[];
  for(let r=0;r<rows;r++){ const line=[]; for(let j=0;j<cols;j++){ let a=0; for(let yy=r*P;yy<(r+1)*P;yy++) for(let xx=j*P;xx<(j+1)*P;xx++) a+=px[(yy*c.width+xx)*4+3]; line.push(a/(P*P*255)>.4); } on.push(line); }
  const B=d.band, bandRow=z=>Math.floor((z-B.z0)/B.rowH+1e-6), rects=[]; let open=new Map();
  for(let r=0;r<rows;r++){                                         // r = 0 at the top
    const zt=C.z1-r*C.cell, zb=zt-C.cell, br=bandRow(zb+C.cell/2), runs=[];
    for(let j=0;j<cols;){ if(!on[r][j]){ j++; continue; } let e=j; while(e<cols&&on[r][e]) e++; runs.push([j,e]); j=e; }
    const next=new Map();
    for(const [j0,j1] of runs){ const key=j0+','+j1, o=open.get(key);
      if(o&&o.br===br){ o.zb=zb; next.set(key,o); } else { const n={j0,j1,zt,zb,br}; rects.push(n); next.set(key,n); } }
    open=next;
  }
  return (C.rects={rects,cols,w:cols*C.cell});
}
function shell(t,ri,ro,a0,a1,st){ const k=kx(t), n=Math.max(1,Math.ceil((a1-a0)/((st||4)*DEG))), ring=[];
  for(let i=0;i<=n;i++){ const a=a0+(a1-a0)*i/n; ring.push([t.lng+Math.cos(a)*ro/k,t.lat+Math.sin(a)*ro/111320]); }
  for(let i=n;i>=0;i--){ const a=a0+(a1-a0)*i/n; ring.push([t.lng+Math.cos(a)*ri/k,t.lat+Math.sin(a)*ri/111320]); }
  ring.push(ring[0]); return [ring]; }
function decal(t,d,rot,f){
  const C=d.decal, B=d.band, R=decalRects(d), circ=2*Math.PI*B.Rref;
  for(let i=0;i<B.copies;i++){
    const cx=C.x==='mid'?circ/(2*B.copies):C.x;                       // 'mid' = halfway between neighbouring copies of the name
    const a0=rot+(circ*(i+.5)/B.copies+cx-R.w/2)/B.Rref;             // same angle convention as the band: x / Rref
    for(const q of R.rects){ const r=d.r(B.z0+(q.br+.5)*B.rowH);    // the band ring this rectangle sits on
      f.push(F(shell(t,r-.3,r+.03,a0+q.j0*C.cell/B.Rref,a0+q.j1*C.cell/B.Rref),q.zb,q.zt,C.color)); } }
}

// ---------- which design a tower gets ----------
// Real village/city limits of Oswego, Yorkville and Sugar Grove (OpenStreetMap, via the same Overpass servers game.js uses).
// Until they arrive (or if they can't be fetched) rough boxes stand in.
const LIMITS={orch:null,osw:null,york:null,sg:null,naur:null,aur:null,plain:null,nap:null,mont:null,tried:0,busy:false};
const haveLimits=()=>!!(LIMITS.osw||LIMITS.york||LIMITS.sg||LIMITS.naur||LIMITS.aur||LIMITS.plain||LIMITS.nap||LIMITS.mont);
function loadLimits(ep=0){
  if(LIMITS.busy||haveLimits()||typeof OVERPASS==='undefined') return; LIMITS.busy=true; LIMITS.tried=Date.now();
  const q='[out:json][timeout:25];rel["boundary"="administrative"]["admin_level"="8"]["name"~"^(Oswego|Yorkville|United City of Yorkville|Sugar Grove|Village of Sugar Grove|Aurora|City of Aurora|North Aurora|Village of North Aurora|Plainfield|Village of Plainfield|Naperville|City of Naperville|Montgomery|Village of Montgomery)$"](41.45,-88.75,41.95,-87.95);out geom;way["highway"]["name"="Orchard Road"](41.60,-88.45,41.80,-88.30);out geom;';
  ovFetch(q)
    .then(j=>{ const orch=[]; for(const el of j.elements||[]) if(el.type==='way'&&el.geometry) for(let i=1;i<el.geometry.length;i++){ const a=el.geometry[i-1], b=el.geometry[i]; orch.push([a.lon,a.lat,b.lon,b.lat]); }
      if(orch.length) LIMITS.orch=orch;
      for(const el of j.elements||[]){ if(el.type!=='relation') continue; const nm=((el.tags||{}).name||'').toLowerCase(), key=/oswego/.test(nm)?'osw':/yorkville/.test(nm)?'york':/sugar grove/.test(nm)?'sg':/montgomery/.test(nm)?'mont':/naperville/.test(nm)?'nap':/plainfield/.test(nm)?'plain':/north aurora/.test(nm)?'naur':/aurora/.test(nm)?'aur':null;
        if(!key) continue; const edges=[];
        for(const m of el.members||[]) if(m.type==='way'&&m.geometry&&(m.role==='outer'||m.role==='inner'||!m.role))
          for(let i=1;i<m.geometry.length;i++){ const a=m.geometry[i-1], b=m.geometry[i]; edges.push([a.lon,a.lat,b.lon,b.lat]); }
        if(edges.length>2) LIMITS[key]=edges; }
      cache.clear(); shown='-'; refresh(); })
    .catch(e=>{ console.warn('town limits',e); })
    .finally(()=>{ LIMITS.busy=false; });
}
function nearLine(lng,lat,edges){ const kx_=111320*Math.cos(lat*Math.PI/180); let best=1e9;   /* metres to the nearest segment */
  for(const [x1,y1,x2,y2] of edges){ const ax=(x1-lng)*kx_, ay=(y1-lat)*111320, bx=(x2-lng)*kx_, by=(y2-lat)*111320, dx=bx-ax, dy=by-ay, L=dx*dx+dy*dy||1e-9, u=Math.max(0,Math.min(1,-(ax*dx+ay*dy)/L));
    best=Math.min(best,Math.hypot(ax+u*dx,ay+u*dy)); } return best; }
function inside(lng,lat,edges){ let c=false; for(const e of edges){ const [x1,y1,x2,y2]=e;
  if((y1>lat)!==(y2>lat)&&lng<(x2-x1)*(lat-y1)/(y2-y1)+x1) c=!c; } return c; }
/* Aurora's towers: the short squat one near Parkside at Countryside (Scott Lane, west of Eola Rd, south of Butterfield Rd; a best-guess spot,
   not surveyed), a taller version of the same tank for every other tower in Aurora (owner / jjcodesnow 2026-12-12) */
const PARKSIDE={lat:41.7893,lng:-88.2640};
function auroraKind(t){ return meters(t.lat,t.lng,PARKSIDE.lat,PARKSIDE.lng)<1500?'aurS':'aurT'; }
/* Naperville has three looks (owner's three photos); each tower is given one of them, always the same one */
function napKind(t){ const h=hash(t.id||(t.lng+','+t.lat)); return h<.34?'napA':h<.67?'napB':'napC'; }
/* Oswego's Orchard tower (Well 11, off Tuscany Trail, west of Orchard Road, north of the Dunkin' at 3300 Orchard Rd; owner 2026-12-15: "off of Orchard Road
   passed the Dunkin on the other side a little far down"). A best-guess spot from public addresses, not surveyed: the mapped tower nearest it
   (within 1.5 km) gets the Orchard look whatever town it falls in; if none is mapped there, one is added at the spot */
const ORCH={lat:41.6990,lng:-88.3850,r:1500};
function orchId(){ if(typeof towers==='undefined') return null; let best=null, bd=ORCH.r;
  for(const q of towers){ if(q.std||q.cell||q.yhs) continue; const m=meters(q.lat,q.lng,ORCH.lat,ORCH.lng); if(m<bd){ bd=m; best=q.id||(q.lng+','+q.lat); } } return best; }
function addOrch(){ if(typeof towers==='undefined'||typeof towerAt==='undefined'||!towerAt||orchId()) return;
  if(meters(towerAt[1],towerAt[0],ORCH.lat,ORCH.lng)>15000) return;              /* only once the towers round here have been asked for */
  towers.push({lng:ORCH.lng,lat:ORCH.lat,name:'Oswego Orchard water tower',cls:'water tower',id:'osw-orchard',op:'Village of Oswego',raw:'Oswego',city:'Oswego'});
  cache.clear(); if(typeof drawTowers==='function') drawTowers(); }
const cache=new Map();
/* Yorkville's tower beside the high school's football field (owner 2026-12-15: "put that water tower in downtown Yorkville at the football field by the
   Yorkville high school, don't put it in the field, put it next to the field"). The field is found from the map (an American-football pitch, or
   a stadium, within 900 m of the school at 797 Game Farm Rd; Overpass, cached as ydYhs1). The tower stands 30 m outside the pitch's long edge, on the
   side away from the school, in line with the middle of the field. No field found -> no tower (nothing is guessed). */
const YHS={lat:41.6523,lng:-88.4505,r:900,gap:30};
let yhsPos=null, yhsBusy=false, yhsTried=0;
try{ const c=JSON.parse(localStorage.getItem('ydYhs1')||'null'); if(c&&isFinite(c.lat)&&isFinite(c.lng)) yhsPos=c; }catch(e){}
function loadYhs(){
  if(yhsPos||yhsBusy||typeof OVERPASS==='undefined'||Date.now()-yhsTried<120000) return; yhsBusy=true; yhsTried=Date.now();
  const q='[out:json][timeout:25];(way["leisure"="pitch"]["sport"~"football"](around:'+YHS.r+','+YHS.lat+','+YHS.lng+');way["leisure"="stadium"](around:'+YHS.r+','+YHS.lat+','+YHS.lng+'););out geom;';
  ovFetch(q).then(j=>{ let best=null, bs=1e9;
      for(const el of j.elements||[]){ let g=el.geometry; if(!g||g.length<4) continue; if(g[0].lon===g[g.length-1].lon&&g[0].lat===g[g.length-1].lat) g=g.slice(0,-1);   /* closed way: drop the repeated first point */ const tg=el.tags||{}, am=/american_football/.test(tg.sport||'');
        let cx=0,cy=0; for(const p of g){ cx+=p.lon; cy+=p.lat; } cx/=g.length; cy/=g.length;
        const sc=meters(cy,cx,YHS.lat,YHS.lng)-(am?400:0)+(tg.leisure==='stadium'?200:0); if(sc<bs){ bs=sc; best={g,cx,cy}; } }
      if(!best) return;
      const k=111320*Math.cos(best.cy*Math.PI/180), pts=best.g.map(p=>[(p.lon-best.cx)*k,(p.lat-best.cy)*111320]);
      let sxx=0,syy=0,sxy=0; for(const [x,y] of pts){ sxx+=x*x; syy+=y*y; sxy+=x*y; }
      const th=.5*Math.atan2(2*sxy,sxx-syy), ux=Math.cos(th), uy=Math.sin(th), vx=-uy, vy=ux;      /* long axis u, short axis v */
      let lo=1e9,hi=-1e9; for(const [x,y] of pts){ const d=x*vx+y*vy; lo=Math.min(lo,d); hi=Math.max(hi,d); }
      const sd=((YHS.lng-best.cx)*k*vx+(YHS.lat-best.cy)*111320*vy)>0?-1:1, dd=sd>0?hi+YHS.gap:lo-YHS.gap;      /* the side away from the school */
      const px=vx*dd, py=vy*dd;
      yhsPos={lat:best.cy+py/111320,lng:best.cx+px/k};
      try{ localStorage.setItem('ydYhs1',JSON.stringify(yhsPos)); }catch(e){}
      cache.clear(); shown='-'; refresh(); })
    .catch(e=>{ console.warn('yhs tower',e); }).finally(()=>{ yhsBusy=false; });
}
function addYhs(){ if(typeof towers==='undefined'||typeof towerAt==='undefined'||!towerAt) return;
  if(meters(towerAt[1],towerAt[0],YHS.lat,YHS.lng)>15000) return;
  if(!yhsPos){ loadYhs(); return; }
  if(towers.some(q=>q.yhs)) return;
  towers.push({lng:yhsPos.lng,lat:yhsPos.lat,name:'Yorkville water tower (high school)',cls:'water tower',id:'yvl-yhs',op:'City of Yorkville',raw:'Yorkville',city:'Yorkville',yhs:true});
  cache.clear(); if(typeof drawTowers==='function') drawTowers(); }
function kind(t){
  if(t.std) return 'std';
  if(t.yhs) return 'york2';
  if(t.cell) return 'cell';
  const id=t.id||(t.lng+','+t.lat); if(cache.has(id)) return cache.get(id);
  let k=null;
  if(meters(t.lat,t.lng,ORCH.lat,ORCH.lng)<ORCH.r&&orchId()===id) return 'osw2';   /* not cached: the nearest can change as towers arrive */
  if(LIMITS.osw&&inside(t.lng,t.lat,LIMITS.osw)) k='osw';
  else if(LIMITS.york&&inside(t.lng,t.lat,LIMITS.york)) k='york';
  else if(LIMITS.sg&&inside(t.lng,t.lat,LIMITS.sg)) k='sg';
  else if(LIMITS.naur&&inside(t.lng,t.lat,LIMITS.naur)) k='naur';
  else if(LIMITS.aur&&inside(t.lng,t.lat,LIMITS.aur)) k=auroraKind(t);
  else if(LIMITS.plain&&inside(t.lng,t.lat,LIMITS.plain)) k='plain';
  else if(LIMITS.nap&&inside(t.lng,t.lat,LIMITS.nap)) k=napKind(t);
  else if(LIMITS.mont&&inside(t.lng,t.lat,LIMITS.mont)) k='mont';
  else{ const s=((t.raw||'')+' '+(t.op||'')+' '+(t.city||'')+' '+(t.name||'')).toLowerCase();
    if(/oswego/.test(s)) k='osw'; else if(/yorkville/.test(s)) k='york'; else if(/sugar ?grove/.test(s)) k='sg'; else if(/plainfield/.test(s)) k='plain'; else if(/naperville/.test(s)) k=napKind(t); else if(/montgomery/.test(s)) k='mont'; else if(/north aurora/.test(s)) k='naur'; else if(/\baurora\b/.test(s)) k=auroraKind(t);
    else if(!haveLimits()&&!/montgomery|plano|aurora|naperville|plainfield|sandwich|millbrook|newark|bristol|elburn|big rock|north aurora/.test(s)){
      if(t.lat>41.735&&t.lat<41.81&&t.lng>-88.52&&t.lng<-88.40) k='sg';
      else if(t.lat>41.62&&t.lat<41.74&&t.lng>-88.42&&t.lng<-88.26) k='osw';
      else if(t.lat>41.57&&t.lat<41.73&&t.lng>-88.56&&t.lng<=-88.42) k='york'; } }
  /* Oswego's tower off Orchard Road has its own look (owner's photo 2026-12-15): an Oswego tower within 600 m of Orchard Road */
  if(k==='osw'&&LIMITS.orch&&nearLine(t.lng,t.lat,LIMITS.orch)<600) k='osw2';
  if(haveLimits()) cache.set(id,k);                    // final once the real limits are known
  return k;
}
function hash(s){ let h=2166136261; for(const ch of String(s)) h=Math.imul(h^ch.charCodeAt(0),16777619); return (h>>>0)/4294967296; }
const near=t=>meters(t.lat,t.lng,S.lat,S.lng)<(POWER?2000:3000);
/* owner 2026-12-15: "make all the water towers… I can see clear and the words are clear": farther out (to 8 km, 5 on Low) a tower still gets its lettering and bands, at half the fineness (`seen`); only the nearest ones get the finest build */
const seen=t=>meters(t.lat,t.lng,S.lat,S.lng)<(POWER?5000:8000);


/* ---------- the new Yorkville south standpipe (owner 2026-12-12, city rendering): a plain white tube with a shallow dome, two thin red
   vertical stripes with "YORKVILLE" running down between them, 138 ft (42 m). One extra tower, added to the list at the site the city bought
   east of Wing Road on IL 126 (a best guess from addresses, not surveyed); the other towers are untouched. ---------- */
const STD={lng:-88.4152,lat:41.6232,r:9.5,h:42,rot:200*DEG};            // 42 m tall and about 19 m across, as stocky as the rendering
const GLY={Y:['10001','10001','01010','00100','00100','00100','00100'],O:['01110','10001','10001','10001','10001','10001','01110'],R:['11110','10001','10001','11110','10100','10010','10001'],
  K:['10001','10010','10100','11000','10100','10010','10001'],V:['10001','10001','10001','10001','10001','01010','00100'],I:['11111','00100','00100','00100','00100','00100','11111'],
  L:['10000','10000','10000','10000','10000','10000','11111'],E:['11111','10000','10000','11110','10000','10000','11111']};
const WORD='YORKVILLE', CH=.34, CV=.42, ZB=14;       // letter cell: .26 m across, .38 m down
function stdColour(z,a,detail){                          // colour of the tank wall at height z, angle a
  for(const f of [STD.rot,STD.rot+Math.PI]){ let d=a-f; d=Math.atan2(Math.sin(d),Math.cos(d)); const x=d*STD.r;     // metres to the right of this face's centre line
    if(z>2&&z<STD.h-.8&&Math.abs(Math.abs(x)-3.1)<.5) return '#c8202a';                                          // the two red stripes
    if(detail&&Math.abs(x)<1.3&&z>=ZB&&z<ZB+61*CV){ const i=Math.floor((z-ZB)/CV), li=8-Math.floor(i/7), j=i%7;
      if(j<5){ const g=GLY[WORD[li]], c=4-j, xi=Math.floor(x/CH+3.5), r=6-xi;                                       // the letter, turned a quarter turn clockwise
        if(xi>=0&&xi<7&&g[r]&&g[r][c]==='1') return '#26262a'; } } }
  return WHITE; }
function standpipe(t){
  const f=[], r=STD.r, detail=near(t), N=Math.ceil(2*Math.PI*r/CH), dA=2*Math.PI/N;
  const row=(z0,z1,rr,fine)=>{ if(!detail&&!fine){ f.push(F([circle(t,rr,48)],z0,z1,WHITE)); return; }
    let run=0, col=stdColour((z0+z1)/2,.5*dA,detail);
    for(let c=1;c<=N;c++){ const cc=c<N?stdColour((z0+z1)/2,(c+.5)*dA,detail):null; if(cc===col) continue;
      if(col===WHITE&&run===0&&c===N) f.push(F([circle(t,rr,48)],z0,z1,WHITE)); else f.push(F(wedge(t,rr,run*dA,c*dA),z0,z1,col)); col=cc; run=c; } };
  f.push(F([circle(t,r+.5,48)],0,1.2,'#b9bfc6')); f.push(F([circle(t,r+.25,48)],1.2,2,WHITE));                          // foundation and the slight flare at the foot
  for(let z=2;z<ZB-1e-6;z+=1.4) row(z,Math.min(ZB,z+1.4),r,false);
  if(detail) for(let i=0;i<61;i++) row(ZB+i*CV,ZB+(i+1)*CV,r,true);
  for(let z=ZB+61*CV;z<STD.h-.6;z+=1.4) row(z,Math.min(STD.h-.6,z+1.4),r,false);
  f.push(F([circle(t,r+.3,48)],STD.h-.6,STD.h,'#c4cad1'));                                                            // the rim under the dome
  for(let k=0;k<6;k++){ const z0=STD.h+k*.55, rr=(r+.1)*Math.sqrt(Math.max(.02,1-Math.pow((k+.5)*.55/3.4,2))); f.push(F([circle(t,rr,48)],z0,z0+.55,'#e9ecef')); }   // shallow dome
  f.push(F([circle(t,.7,8)],STD.h+3.3,STD.h+4.2,'#9aa3ad'));                                                          // roof vent
  return f; }

/* ---------- cell phone tower on Minkler Road (owner's photo IMG_4464, 2026-12-15: "on Minkler road before you pass Hunt club… in the field on the
   right when you're going straight past Orchard"): the FCC antenna-structure registration at 3925 Minkler Rd (41.663806,-88.377917, 76.2 m overall,
   Crown Castle / STC Two) — one extra entry in the tower list, like the Yorkville standpipe. A three-legged galvanised lattice tower traced from the
   photo at 20 px/m (taken from the straight top section, 28 px = 1.4 m across, and the 76.2 m overall height): faces 6.33 m wide at the ground
   narrowing 7.65 cm a metre to 1.42 m at 64.2 m, straight from there to 74.2 m; three antenna rings (44-47 m, 7.9 m across; 53.2-55.5 m and
   70.2-72 m, ~5.3 m across), a lightning rod and the beacon at the top, a fenced gravel compound with an equipment shelter at the foot. ---------- */
const CELL={lng:-88.377917,lat:41.663806,h:76.2,rot:17*DEG};
const STEEL='#a3a9b0', STEEL2='#8d939a', ANT='#cfd2d5', RADIO='#5d6368';
const cellW=z=>z<64.2?6.33-.0765*z:1.42;                               // face width (m) at height z
function cellTower(t){
  const f=[], k=kx(t), detail=near(t), ca=Math.cos(CELL.rot), sa=Math.sin(CELL.rot);
  const P=(x,y)=>[t.lng+(x*ca-y*sa)/k, t.lat+(x*sa+y*ca)/111320];
  const box=(x0,y0,x1,y1,b,h,c)=>f.push(F([[P(x0,y0),P(x1,y0),P(x1,y1),P(x0,y1),P(x0,y0)]],b,h,c));
  const sq=(x,y,r,b,h,c)=>box(x-r,y-r,x+r,y+r,b,h,c);
  const bar=(ax,ay,bx,by,th,b,h,c)=>{ const dx=bx-ax, dy=by-ay, L=Math.hypot(dx,dy)||1e-6, nx=-dy/L*th/2, ny=dx/L*th/2;     /* a thin bar from a to b, th thick */
    f.push(F([[P(ax+nx,ay+ny),P(bx+nx,by+ny),P(bx-nx,by-ny),P(ax-nx,ay-ny),P(ax+nx,ay+ny)]],b,h,c)); };
  const corner=(i,z)=>{ const R=cellW(z)/Math.sqrt(3), a=(90+120*i)*DEG; return [Math.cos(a)*R, Math.sin(a)*R]; };
  const onFace=(i,u,z)=>{ const A=corner(i,z), B=corner((i+1)%3,z); return [A[0]+(B[0]-A[0])*u, A[1]+(B[1]-A[1])*u]; };
  /* the compound: gravel, chain-link posts and rails, gate, shelter and cabinets, the three leg piers */
  box(-8,-8,8,8,0,.06,'#a8a397');
  for(let i=0;i<=8;i++){ const q=-8+i*2; for(const [x,y] of [[q,-8],[q,8],[-8,q],[8,q]]) if(!(y===-8&&x>-1.6&&x<1.6)) sq(x,y,.04,0,2.2,'#9ba1a7'); }
  for(const [ax,ay,bx,by] of [[-8,8,8,8],[-8,-8,-8,8],[8,-8,8,8],[-8,-8,-1.6,-8],[1.6,-8,8,-8]]){ bar(ax,ay,bx,by,.05,2.1,2.16,'#9ba1a7'); bar(ax,ay,bx,by,.05,1.05,1.1,'#9ba1a7'); }
  box(-6.8,3.2,-3,6.4,.06,2.9,'#c9c2b4'); box(-7,3,-2.8,6.6,2.9,3.05,'#7f858b');                    // equipment shelter and its roof
  box(3.2,4.6,4.6,5.4,.06,1.8,'#c4c8cc'); box(5,4.6,6.4,5.4,.06,1.8,'#c4c8cc');                     // carrier cabinets
  bar(-3,4.8,0,1.6,.45,2.6,2.85,'#7a8087');                                                         // cable bridge to the tower
  for(let i=0;i<3;i++){ const [x,y]=corner(i,0); sq(x,y,.45,0,.45,'#b5b0a6'); }
  /* legs: three angle-steel legs in 1 m pieces (2 m far off) leaning in as the faces narrow */
  const LS=detail?1:2;
  for(let z=0;z<74.2-1e-6;z+=LS){ const z1=Math.min(74.2,z+LS), w=.11+.05*(1-z/74.2);
    for(let i=0;i<3;i++){ const [x,y]=corner(i,(z+z1)/2); sq(x,y,w,z,z1,STEEL); } }
  /* panels: a horizontal strut on each face, and close up an X brace (each diagonal built from short steps, too small to see from the road) */
  let z=0; const ZT=74.2;
  while(z<ZT-.3){ const H=Math.min(ZT-z,Math.max(1.4,Math.min(5.5,cellW(z)*.85))), z1=z+H;
    for(let i=0;i<3;i++){ const A=corner(i,z), B=corner((i+1)%3,z); bar(A[0],A[1],B[0],B[1],.09,z,z+.12,STEEL); }
    if(detail){ const n=Math.max(4,Math.ceil(H/.3));
      for(let i=0;i<3;i++) for(const dir of [0,1]) for(let s=0;s<n;s++){
        const za=z+H*s/n, zb=z+H*(s+1)/n, ua=dir?1-s/n:s/n, ub=dir?1-(s+1)/n:(s+1)/n, a=onFace(i,ua,za), b=onFace(i,ub,zb);
        bar(a[0],a[1],b[0],b[1],.07,za,zb+.02,STEEL2); } }
    z=z1; }
  for(let i=0;i<3;i++){ const A=corner(i,ZT), B=corner((i+1)%3,ZT); bar(A[0],A[1],B[0],B[1],.12,ZT-.15,ZT,STEEL); }
  /* antenna rings: a triangular frame on stand-offs, panel antennas round it, radios behind them */
  const ring=(z0,z1,R,per)=>{ const cz=(z0+z1)/2, Cn=[0,1,2].map(i=>{ const a=(90+120*i)*DEG; return [Math.cos(a)*R,Math.sin(a)*R]; });
    for(let i=0;i<3;i++){ const A=Cn[i], B=Cn[(i+1)%3], L=corner(i,cz);
      for(const zz of [z0+.25,z1-.35]) bar(A[0],A[1],B[0],B[1],.1,zz,zz+.1,STEEL);
      bar(L[0],L[1],A[0],A[1],.1,z0+.25,z0+.35,STEEL); bar(L[0],L[1],A[0],A[1],.1,z1-.35,z1-.25,STEEL);
      const dx=B[0]-A[0], dy=B[1]-A[1], len=Math.hypot(dx,dy), ox=dy/len, oy=-dx/len;                   // outward from this face
      for(let j=0;j<per;j++){ const u=(j+.5)/per, x=A[0]+dx*u+ox*.14, y=A[1]+dy*u+oy*.14, tx=dx/len*.16, ty=dy/len*.16, hz=(j%2?.25:0);
        f.push(F([[P(x-tx-ox*.06,y-ty-oy*.06),P(x+tx-ox*.06,y+ty-oy*.06),P(x+tx+ox*.06,y+ty+oy*.06),P(x-tx+ox*.06,y-ty+oy*.06),P(x-tx-ox*.06,y-ty-oy*.06)]],z0+hz,z1-(.25-hz),ANT));
        if(detail) sq(x-ox*.28,y-oy*.28,.13,cz-.45,cz+.05,RADIO); } } };
  ring(44,47,4.75,5); ring(53.2,55.5,3.15,4); ring(70.2,72,3.3,4);                                   /* frame sizes so each ring is as wide as in the photo (7.9 / 5.2 / 5.4 m) */
  /* the top: lightning rod and the beacon (the flashing light is the shared tower beacon) */
  sq(0,0,.05,ZT,CELL.h-.35,STEEL); sq(0,0,.16,CELL.h-.35,CELL.h,'#a3372c');
  return f; }
function addCell(){ if(typeof towers==='undefined'||towers.some(q=>q.cell)) return; towers.push({lng:CELL.lng,lat:CELL.lat,name:'Cell tower',cls:'cell tower',id:'cell-minkler',op:'Crown Castle',raw:'',city:'Oswego',cell:true}); if(typeof drawTowers==='function') drawTowers(); }

function shape(t){
  if(t.std) return standpipe(t);
  if(t.cell) return cellTower(t);
  const k=kind(t); if(!k) return null;
  const d=D[k], f=[], B=d.band, detail=seen(t), nr=near(t), kk=nr?1:2, rowH=B.rowH*kk, MM=Math.round(B.M/kk);
  /* d.smooth (Oswego, owner 2026-12-14: "not have the lines all over the water tower… smooth like the picture"): close up, the tank is
     built from many thin rings (.12 m where the outline curves) with 120 sides, and the lettering's wedges are cut finer, so the steps
     and flat faces that read as lines are too small to see */
  const fine=!!(d.smooth&&nr), SG=r=>fine?Math.max(Math.round(14*r),48,segs(r)):segs(r);   /* ~14 sides a metre of radius (168 at the widest): narrower flat faces, so no vertical shading bands */
  /* below the widest point each ring is carried up to that point (hidden inside the wider rings above), so looking up from the road
     you see the next ring's wall in each step instead of the open underside of a ring */
  const zW=fine?d.widest:0, up=(z0,z1)=>fine&&z1<=zW+1e-6&&z0>=d.bowl?zW:z1;
  const ring=(z0,z1)=>{ const r=d.r((z0+z1)/2); if(r>.15) f.push(F([circle(t,r,SG(r))],z0,up(z0,z1),WHITE)); };
  /* lettering rows are pie slices: carried up only two rows (not to the widest point), or their cut sides would show as long flaps */
  const upB=(z0,z1)=>fine&&z1<=zW+1e-6?Math.min(zW,z1+B.rowH):z1;
  /* where the outline is nearly flat (crown, shoulders, neck) a .12 m ring still steps out a long way: there the rings get thinner
     so each step is under ~4 cm (owner 2026-12-15: "make the water tower smooth don't have it have the lines") */
  const stepAt=(z,st)=>{ if(!fine||st>.13) return st; const dr=Math.abs(d.r(z+.05)-d.r(z-.05))/.1; return Math.max(.03,Math.min(st,.04/Math.max(dr,1e-3))); };
  for(const [z0,z1,dz] of d.rings){ const st0=fine&&dz<1?Math.min(dz,.12):dz; for(let z=z0;z<z1-1e-6;){ const st=stepAt(z,st0), ze=Math.min(z1,z+st); ring(z,ze); z=ze; } }
  if(!detail){ for(let z=B.z0;z<B.z1-1e-6;z+=.7) ring(z,Math.min(B.z1,z+.7)); }
  else{
    const runs=bandRuns(d,kk), rot=hash(t.id||t.lng)*2*Math.PI, dA=2*Math.PI/MM;
    runs.forEach((rr,i)=>{ const z0=B.z0+i*rowH, z1=i===runs.length-1?Math.max(B.z1,z0+rowH):z0+rowH, r=d.r((z0+z1)/2);   /* the top row reaches the band's top, or a sliver of sky showed as a line */
      if(fine&&z1<=zW+1e-6&&rr.length>1){       /* below the widest point: a white core carried up, and the lettering as a .6 m-deep skin round it (no pie slices: their cut sides showed as flaps from below) */
        f.push(F([circle(t,r-.6,SG(r))],z0,up(z0,z1),WHITE));
        for(const [ci,j0,j1] of rr) f.push(F(shell(t,r-.6,r,rot+j0*dA,rot+j1*dA,2),z0,upB(z0,z1),B.pal[ci]));
        return; }
      if(rr.length===1){ f.push(F([circle(t,r,SG(r))],z0,upB(z0,z1),B.pal[rr[0][0]])); return; }
      for(const [ci,j0,j1] of rr) f.push(F(wedge(t,r,rot+j0*dA,rot+j1*dA,fine?2:5),z0,upB(z0,z1),B.pal[ci])); });
    if(d.decal&&nr) decal(t,d,rot,f);
  }
  d.extras(t,f);
  return f;
}

window.TOWER_SHAPE=t=>safe('tower shape',()=>shape(t))||null;
const lightAt=t=>{ if(t.std) return STD.h+4.4; if(t.cell) return CELL.h; const k=kind(t); return k?D[k].light:52.7; };     // generic tower (game.js): finial top at 52.5 m

let shown='';
function addStd(){ if(typeof towers==='undefined'||towers.some(q=>q.std)) return; towers.push({lng:STD.lng,lat:STD.lat,name:'Yorkville water tower (new)',cls:'water tower',id:'yvl-south-std',op:'City of Yorkville',raw:'Yorkville',city:'Yorkville',std:true}); if(typeof drawTowers==='function') drawTowers(); }
function refresh(){ if(typeof towers==='undefined'||typeof drawTowers!=='function') return; addStd(); addCell(); addOrch(); addYhs();
  const key=towers.filter(t=>kind(t)&&seen(t)).map(t=>t.id+kind(t)+(near(t)?'n':'s')).join(',');   // redraw only when the set of close towers changes
  if(key!==shown){ shown=key; drawTowers(); } }

/* ---------- obstruction beacons on top of every water tower ----------
   Drawn as small glowing dots in a layer over the map (so night darkening doesn't dim them), placed each time the
   map draws using the map's own camera, so they sit exactly on the tank tops in the car and the glider.
   Daylight: brief white strobe. When it gets dark (same darkness the sky and headlights use): slow red flash.
   A dot is hidden when a building stands in front of it. Only towers within 12 km get one. */
const layer=document.createElement('div'); layer.id='beacons';
const fogEl=document.getElementById('fog'); (fogEl&&fogEl.parentNode?fogEl.parentNode.insertBefore(layer,fogEl):document.body.appendChild(layer));   // above the night tint, under fog
const B={list:[],night:null,occT:0};
function syncBeacons(){
  if(typeof towers==='undefined') return;
  const want=towers.filter(t=>meters(t.lat,t.lng,S.lat,S.lng)<12000);
  const ids=new Set(want.map(t=>t.id));
  B.list=B.list.filter(b=>{ if(ids.has(b.t.id)) return true; b.el.remove(); return false; });
  for(const t of want) if(!B.list.find(b=>b.t.id===t.id)){
    const el=document.createElement('i'); el.className='bcn'; el.style.animationDelay=(-hash(t.id)*3).toFixed(2)+'s';
    layer.appendChild(el); B.list.push({t,el,h:0,occ:false}); }
  for(const b of B.list) b.h=lightAt(b.t);
  const night=!!(YD.AT&&YD.AT.k>.45);
  if(night!==B.night){ B.night=night; layer.classList.toggle('night',night); }
}
function screenPt(b){
  const T=map.transform, ll=new maplibregl.LngLat(b.t.lng,b.t.lat), mc=T.locationCoordinate(ll), ter=map.terrain;
  const z=ter?ter.getElevationForLngLatZoom(ll,T.tileZoom)+b.h:b.h, M=ter&&T.pixelMatrix3D?T.pixelMatrix3D:T.pixelMatrix;
  const x=mc.x*T.worldSize, y=mc.y*T.worldSize;
  const w=M[3]*x+M[7]*y+M[11]*z+M[15]; if(w<=0) return null;      // behind the camera
  return [(M[0]*x+M[4]*y+M[8]*z+M[12])/w,(M[1]*x+M[5]*y+M[9]*z+M[13])/w];
}
const OCC=['building-3d','rebuilt-3d','wall-3d','wall-pat'];
/* is a building between the camera and this light? (owner 2026-11-21: "the water tower red lights shine through the
   buildings"). The old check asked the screen what was drawn at the dot — any building there, in front of the tower or
   behind it — and with 3D terrain on it didn't check at all. Now: walk the sight line from the camera toward the light
   through the buildings near you (the same map data the cockpit uses) and see whether one stands taller than the line. */
function blocked(b){ const T=map.transform, cp=T.getCameraPosition?T.getCameraPosition():null; if(!cp||typeof geoBlocks!=='function') return false;
  const ter=typeof terrainOn!=='undefined'&&terrainOn, ground=(lng,lat)=>{ if(!ter) return 0; try{ return (map.queryTerrainElevation([lng,lat])||0)+(T.elevation||0); }catch(e){ return 0; } };
  const kx=111320*Math.cos(cp.lngLat.lat*Math.PI/180), dx=(b.t.lng-cp.lngLat.lng)*kx, dy=(b.t.lat-cp.lngLat.lat)*111320, D=Math.hypot(dx,dy)||1, ux=dx/D, uy=dy/D;
  const top=ground(b.t.lng,b.t.lat)+b.h-2.5, a0=cp.altitude;   // -2.5 m: the glow is a few metres across, so its lower edge counts
  for(let s=4;s<Math.min(D-15,420);s+=4){ const lng=cp.lngLat.lng+ux*s/kx, lat=cp.lngLat.lat+uy*s/111320, line=a0+(top-a0)*s/D;
    for(const f of geoBlocks(lng,lat)){ const pr=f.properties||{}, h=(+(pr.render_height??pr.height??6)||6)+1.5;   // +1.5: the pitched roof on top
      if(line<h+ground(lng,lat)&&contains(f.geometry,lng,lat)) return true; } }
  return false; }
/* and where reading the screen is cheap (flat map, chase view): is a building drawn at the dot that stands nearer than the
   tower? That catches buildings at any distance, past the ones the sight-line walk looks at */
function blockedScreen(b,p){ if(typeof QGEO==='function'&&QGEO()) return false; const T=map.transform, cp=T.getCameraPosition?T.getCameraPosition():null; if(!cp) return false;
  const ids=OCC.filter(id=>map.getLayer(id)); if(!ids.length) return false;
  let fs=[]; try{ fs=map.queryRenderedFeatures([[p[0]-2,p[1]-2],[p[0]+2,p[1]+2]],{layers:ids}); }catch(e){ return false; }
  const kx=111320*Math.cos(cp.lngLat.lat*Math.PI/180), D=Math.hypot((b.t.lng-cp.lngLat.lng)*kx,(b.t.lat-cp.lngLat.lat)*111320);
  for(const f of fs){ const g=f.geometry; if(!g) continue; const rings=g.type==='Polygon'?[g.coordinates[0]]:g.type==='MultiPolygon'?g.coordinates.map(c=>c[0]):[];
    for(const r of rings) for(const q of r||[]) if(Math.hypot((q[0]-cp.lngLat.lng)*kx,(q[1]-cp.lngLat.lat)*111320)<D-30) return true; }
  return false; }
function placeBeacons(){
  if(!B.list.length) return;
  const W=innerWidth, H=innerHeight, now=performance.now(), occ=now-B.occT>(POWER?900:450);
  if(occ) B.occT=now;
  for(const b of B.list){
    let p=null; try{ p=screenPt(b); }catch(e){}
    if(!p||p[0]<-20||p[0]>W+20||p[1]<-20||p[1]>H+20){ if(b.el.style.display!=='none') b.el.style.display='none'; continue; }
    if(occ){ try{ b.occ=blocked(b)||blockedScreen(b,p); }catch(e){ b.occ=false; } }
    if(b.occ){ if(b.el.style.display!=='none') b.el.style.display='none'; continue; }
    const d=meters(b.t.lat,b.t.lng,S.lat,S.lng), sc=Math.max(.45,Math.min(1.3,700/Math.max(d,1)));   // a bit smaller with distance
    if(b.el.style.display==='none') b.el.style.display='';
    b.el.style.transform='translate3d('+p[0].toFixed(1)+'px,'+p[1].toFixed(1)+'px,0) scale('+sc.toFixed(2)+')';
  }
}

onReady(function towerLooks(){ shown='-'; refresh(); loadLimits(); syncBeacons(); map.on('render',()=>safe('beacons',placeBeacons)); });
onTick(3000,function towerDetail(){ refresh(); if(!haveLimits()&&!LIMITS.busy&&Date.now()-LIMITS.tried>120000) loadLimits(); });
onTick(1000,function beaconList(){ syncBeacons(); });
})();
