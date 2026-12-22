/* Where the grass really is in a parking lot, from the satellite photo (owner 2026-12-22: "is there anything more you can do when
   deriving what should be pavement and grass in parking lots?", then "yes" to the photos). The map has a lot's outline but seldom its
   islands; js/enh/parking.js guessed them from the ends of the rows. In the photo (Esri World Imagery, the same as the driveway colours and
   under the same switch, ⚙️ Map → Driveways and lots from photos) planting is brown to green and pavement is grey, summer and winter:
   - for each lot within NEAR m, nearest first, one at a time, a worker (its own thread: no frame waits for it) loads the photo at .15-.22 m
     a pixel, keeps what is coloured like planting inside the outline, closes gaps under a tree's shade, drops what is as thin as an arrow
     or as small as a car, and answers with outlines;
   - parking.js then uses those as the lot's islands instead of its guesses (LOTPHOTO.of(id): polygons in [lng,lat]; [] = seen, no
     planting), rounds and trims them like any other (js/enh/lotshape.js) and keeps the stalls off them;
   - no photo, a placeholder picture, or a lot that looks mostly planted (the photo is older than the lot): null, the guesses stay.
   Answers are kept on this device (localStorage ydLotPh, the last KEEP lots), so a lot is looked at once.
   window.LOTPHOTO = {of(id), near(lots), detect} */
(()=>{
'use strict';
const KEY='ydLotPh', KEEP=250, NEAR=350, V=2;                    // V: raise it when detect changes, so lots are looked at again
/* d = RGBA of a W x H picture, m = metres a pixel, L = 1 inside the lot. Answers polygons [[outer,...holes],...] in pixels, or null when the
   picture can't be this lot. Whole and self-contained: it is also the worker's source. */
function detect(d,W,H,m,L){
  const N=W*H, I=new Float32Array(N), T=new Float32Array(N);
  const box=(A,r,O)=>{ const k=1/(2*r+1);                             // mean over (2r+1) squared; outside the picture counts as 0
    for(let y=0;y<H;y++){ let s=0; const o=y*W; for(let x=-r;x<W;x++){ if(x+r<W) s+=A[o+x+r]; if(x-r-1>=0) s-=A[o+x-r-1]; if(x>=0) T[o+x]=s*k; } }
    for(let x=0;x<W;x++){ let s=0; for(let y=-r;y<H;y++){ if(y+r<H) s+=T[(y+r)*W+x]; if(y-r-1>=0) s-=T[(y-r-1)*W+x]; if(y>=0) O[y*W+x]=s*k; } } return O; };
  for(let k=0;k<N;k++){ const R=d[k*4], G=d[k*4+1], B=d[k*4+2], mx=Math.max(R,G,B,50); I[k]=(R-G)/mx>.2?0:((R+G)/2-B)/mx; }   // how yellow-green: about 0 on asphalt and concrete, over .16 on grass, mulch and bare trees; red cars and brick are neither
  box(I,Math.max(1,Math.round(.5/m)),I);
  let lot=0; const M=new Float32Array(N), S=new Uint8Array(N); for(let k=0;k<N;k++) if(L[k]){ lot++; if(I[k]>.115) M[k]=1; if(I[k]>.16) S[k]=1; }
  if(!lot) return [];
  const grow=r=>{ box(M,r,M); for(let k=0;k<N;k++) M[k]=M[k]>1e-4?1:0; }, shrink=r=>{ box(M,r,M); for(let k=0;k<N;k++) M[k]=M[k]>.9999?1:0; }, r=Math.max(1,Math.round(.6/m));
  grow(r); shrink(2*r); grow(r);                                       // gaps under 1.2 m close, then anything under 1.2 m wide goes
  const id=new Int32Array(N), st=new Int32Array(N); let n=0, all=0; const min=9/(m*m);
  for(let k0=0;k0<N;k0++){ if(!M[k0]||id[k0]) continue; let q=0, a=0, s=0; const e0=++n; st[q++]=k0; id[k0]=e0; const cells=[];
    while(q){ const k=st[--q], x=k%W; a++; s+=S[k]; cells.push(k); if(x>0&&M[k-1]&&!id[k-1]){ id[k-1]=e0; st[q++]=k-1; } if(x<W-1&&M[k+1]&&!id[k+1]){ id[k+1]=e0; st[q++]=k+1; }
      if(k>=W&&M[k-W]&&!id[k-W]){ id[k-W]=e0; st[q++]=k-W; } if(k<N-W&&M[k+W]&&!id[k+W]){ id[k+W]=e0; st[q++]=k+W; } }
    if(a<min||s<a*.02) for(const k of cells) M[k]=0; else all+=a; }     // under 9 square metres (a car), or nowhere clearly planted
  if(all>lot*.6) return null;
  const F=box(M,Math.max(1,Math.round(.55/m)),new Float32Array(N)), lv=.34;    // a soft edge, taken a little outside the plants: the curb is there
  const out=new Map(), key=(x,y)=>x*16384+y, seg=(a,b)=>{ const k=key(a[2],a[3]); const l=out.get(k); if(l) l.push([a,b]); else out.set(k,[[a,b]]); };
  const f=(x,y)=>x<1||y<1||x>=W-1||y>=H-1?0:F[y*W+x], cr=(x,y,X,Y)=>{ const a=f(x,y), b=f(X,Y), t=(lv-a)/(b-a); return [x+(X-x)*t,y+(Y-y)*t,x+X,y+Y]; };   // [x, y, the grid edge it lies on]
  for(let y=0;y<H-1;y++) for(let x=0;x<W-1;x++){ const a=f(x,y)>lv, b=f(x+1,y)>lv, c=f(x+1,y+1)>lv, e=f(x,y+1)>lv, q=(a?1:0)|(b?2:0)|(c?4:0)|(e?8:0); if(!q||q===15) continue;
    const n0=()=>cr(x,y,x+1,y), e1=()=>cr(x+1,y,x+1,y+1), s2=()=>cr(x,y+1,x+1,y+1), w3=()=>cr(x,y,x,y+1);
    switch(q){ case 1:seg(n0(),w3());break; case 2:seg(e1(),n0());break; case 3:seg(e1(),w3());break; case 4:seg(s2(),e1());break; case 5:seg(n0(),w3());seg(s2(),e1());break; case 6:seg(s2(),n0());break; case 7:seg(s2(),w3());break;
      case 8:seg(w3(),s2());break; case 9:seg(n0(),s2());break; case 10:seg(e1(),n0());seg(w3(),s2());break; case 11:seg(e1(),s2());break; case 12:seg(w3(),e1());break; case 13:seg(n0(),e1());break; case 14:seg(w3(),n0());break; } }
  const rings=[]; for(const l0 of out.values()) while(l0.length){ let s=l0.pop(); const r=[[s[0][0],s[0][1]]], end=key(s[0][2],s[0][3]);
      for(;;){ r.push([s[1][0],s[1][1]]); const k=key(s[1][2],s[1][3]); if(k===end) break; const l=out.get(k); if(!l||!l.length) break; s=l.pop(); } if(r.length>8) rings.push(r); }
  const tol=.2/m, thin=r=>{ const keep=new Uint8Array(r.length), E=r.length-1; let far=0, fd=-1; for(let i=1;i<E;i++){ const q=Math.hypot(r[i][0]-r[0][0],r[i][1]-r[0][1]); if(q>fd){ fd=q; far=i; } } keep[0]=keep[E]=keep[far]=1; const sk=[[0,far],[far,E]];
    while(sk.length){ const [a,b]=sk.pop(), dx=r[b][0]-r[a][0], dy=r[b][1]-r[a][1], D=Math.hypot(dx,dy)||1e-9; let g=-1, gd=tol; for(let i=a+1;i<b;i++){ const q=Math.abs((r[i][0]-r[a][0])*dy-(r[i][1]-r[a][1])*dx)/D; if(q>gd){ gd=q; g=i; } } if(g>0){ keep[g]=1; sk.push([a,g],[g,b]); } }
    return r.filter((_,i)=>keep[i]); };
  const area=r=>{ let a=0; for(let i=1;i<r.length;i++) a+=r[i-1][0]*r[i][1]-r[i][0]*r[i-1][1]; return a/2; }, inR=(r,x,y)=>{ let c=false; for(let i=0,j=r.length-1;i<r.length;j=i++) if((r[i][1]>y)!==(r[j][1]>y)&&x<(r[j][0]-r[i][0])*(y-r[i][1])/(r[j][1]-r[i][1])+r[i][0]) c=!c; return c; };
  const R2=rings.map(r=>({r:thin(r),a:Math.abs(area(r))})).filter(o=>o.r.length>3&&o.a>6/(m*m)).sort((p,q)=>q.a-p.a), P=[];
  for(const o of R2){ const [x,y]=o.r[0], inside=P.filter(p=>inR(p[0],x,y)); const host=inside[inside.length-1]; if(host&&!host.slice(1).some(h=>inR(h,x,y))) host.push(o.r); else P.push([o.r]); }
  return P; }

/* the worker: {id, rings: the lot in [lng,lat], url} -> {id, polys | null, fail} */
function workerMain(){ const xy=(lng,lat,n)=>{ const s=Math.sin(lat*Math.PI/180); return [(lng+180)/360*n*256,(.5-Math.log((1+s)/(1-s))/(4*Math.PI))*n*256]; };
  const busy={}; let q=Promise.resolve();
  async function look(j,Z){ const n=2**Z, R=j.rings.map(r=>r.map(p=>xy(p[0],p[1],n))), lat=j.rings[0][0][1], m=40075016.686*Math.cos(lat*Math.PI/180)/(n*256), pad=Math.ceil(3/m);
    let x0=1e12,y0=1e12,x1=-1e12,y1=-1e12; for(const [x,y] of R[0]){ if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; }
    x0=Math.floor(x0)-pad; y0=Math.floor(y0)-pad; const W=Math.ceil(x1)+pad-x0, H=Math.ceil(y1)+pad-y0; if(W*H>5e6) return Z>17?look(j,Z-1):{polys:null};
    const c=new OffscreenCanvas(W,H), g=c.getContext('2d',{willReadFrequently:true}), list=[]; for(let ty=Math.floor(y0/256);ty*256<y0+H;ty++) for(let tx=Math.floor(x0/256);tx*256<x0+W;tx++) list.push([tx,ty]);
    let bad=0, none=0; const one=async()=>{ for(;;){ const t=list.pop(); if(!t||bad||none) return; try{ const r=await fetch(j.url.replace('{z}',Z).replace('{y}',t[1]).replace('{x}',t[0])); if(!r.ok){ if(r.status===404) none++; else bad++; return; } const b=await r.blob(); if(b.size<3500){ none++; return; }   // "Map data not yet available"
        const i=await createImageBitmap(b); g.drawImage(i,t[0]*256-x0,t[1]*256-y0); i.close(); }catch(e){ bad++; } } };
    await Promise.all([one(),one(),one()]); if(bad) return {fail:1}; if(none) return Z>18?look(j,18):{polys:null};
    const L=new OffscreenCanvas(W,H), lg=L.getContext('2d',{willReadFrequently:true}); lg.fillStyle='#fff'; lg.strokeStyle='#fff'; lg.lineWidth=3/m; lg.lineJoin='round'; lg.beginPath();   // the outline and 1.5 m around it: planting that goes on past the edge isn't cut thin
    for(const r of R){ r.forEach((p,i)=>i?lg.lineTo(p[0]-x0,p[1]-y0):lg.moveTo(p[0]-x0,p[1]-y0)); lg.closePath(); } lg.fill('evenodd'); lg.stroke();
    const a=lg.getImageData(0,0,W,H).data, mask=new Uint8Array(W*H); for(let k=0;k<mask.length;k++) mask[k]=a[k*4+3]>127?1:0;
    const P=detect(g.getImageData(0,0,W,H).data,W,H,m,mask); if(!P) return {polys:null};
    const back=p=>{ const X=(p[0]+x0+.5)/(n*256), Y=(p[1]+y0+.5)/(n*256); return [+(X*360-180).toFixed(6),+(Math.atan(Math.sinh(Math.PI*(1-2*Y)))*180/Math.PI).toFixed(6)]; };
    return {polys:P.map(p=>p.map(r=>r.map(back)))}; }
  self.onmessage=e=>{ q=q.then(()=>look(e.data,19)).catch(()=>({fail:1})).then(r=>self.postMessage(Object.assign({id:e.data.id},r))); }; }

const known=new Map(), asked=new Map(); let W=null, now=null, dead=false, saveT=0, fresh=0;
try{ const o=JSON.parse(localStorage.getItem(KEY)||'null'); if(o&&o.v===V) for(const [k,p] of o.l) known.set(k,p); }catch(e){}
const on=()=>!!(window.DSURF&&DSURF.on);
function save(){ try{ while(known.size>KEEP) known.delete(known.keys().next().value); localStorage.setItem(KEY,JSON.stringify({v:V,l:[...known]})); }catch(e){} }
function start(){ if(W||dead) return W; try{ if(typeof OffscreenCanvas==='undefined') throw 0;
    const u=URL.createObjectURL(new Blob([detect.toString()+'\n('+workerMain.toString()+')()'],{type:'text/javascript'})); W=new Worker(u); URL.revokeObjectURL(u);
    W.onmessage=e=>{ const r=e.data; if(now===r.id) now=null; if(r.fail){ asked.set(r.id,Date.now()+120000); return; } known.set(r.id,r.polys); fresh++; clearTimeout(saveT); saveT=setTimeout(save,4000); };
    W.onerror=()=>{ dead=true; W=null; now=null; }; }catch(e){ dead=true; W=null; } return W; }
/* lots = [{k, rings, d: metres away}]. Asks for the nearest unknown one; answers how many new answers came in since the last time it said so,
   once nothing near is left to ask or a few are in (the lots are laid out again then). */
function near(lots){ if(!on()) return 0; let best=null; for(const l of lots) if(l.d<NEAR&&!known.has(l.k)&&(asked.get(l.k)||0)<Date.now()&&(!best||l.d<best.d)) best=l;
  if(best&&!now&&start()){ now=best.k; asked.set(best.k,Date.now()+120000); W.postMessage({id:best.k,rings:best.rings,url:'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'}); }
  if(fresh&&(!best||fresh>=6||best.d>120&&!near.first)){ near.first=true; const n=fresh; fresh=0; return n; } return 0; }
const of=k=>{ if(!on()) return null; const p=known.get(k); return p===undefined?null:p; };
(typeof window==='object'?window:globalThis).LOTPHOTO={of,near,detect,state:{known,asked}};
})();
