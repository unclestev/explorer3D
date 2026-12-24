/* One clean line between pavement and grass in and around parking lots (owner 2026-12-22: "make sure that these always render
   cleanly so there are not unexpected shapes mixed in... aren't the corners of those typically rounded?").
   js/enh/parking.js hands over everything it knows in local metres; this answers, per square tile, with the pavement, the grass
   inside the lot and the curb, all three cut from ONE line, so they can't disagree. How: every cell of a .5 m grid holds its
   distance to that line (exact distances to the real edges, so straight edges stay straight), and the line is then
   - closed by OUT m: a strip of grass between a lot and a road (or two lots) narrower than 2 x OUT is paved, not left as a sliver;
   - joined: pavement slivers under 1.6 m between two grass areas become grass (back-to-back islands are one island);
   - opened by ISL m: grass narrower than 2 x ISL is paved over, and every grass corner that is left is an arc of ISL m.
   Tiles work with PAD m around them, more than any step reaches, so neighbours agree at the seam.
   Pure geometry, no map: tools/tests/lotshape.test.js. */
(()=>{
'use strict';
const H=.5, T=64, PAD=7, OUT=2.25, JOIN=.8, ISL=.8, ROWS=1.8, REACH=6, FAR=7;
const NC=T/H+1, NP=PAD/H, N=NC+2*NP;                               // cells across the tile (one shared with the next), the margin, all
function field(v){ return new Float32Array(N*N).fill(v); }
/* lowers F to (distance to segment a-b) - half, for the cells within `far` of it */
function seg(F,ox,oy,ax,ay,bx,by,half,far){ const m=half+far, dx=bx-ax, dy=by-ay, L2=dx*dx+dy*dy||1e-9;
  const i0=Math.max(0,Math.ceil((Math.min(ax,bx)-m-ox)/H)), i1=Math.min(N-1,Math.floor((Math.max(ax,bx)+m-ox)/H)), j0=Math.max(0,Math.ceil((Math.min(ay,by)-m-oy)/H)), j1=Math.min(N-1,Math.floor((Math.max(ay,by)+m-oy)/H));
  for(let j=j0;j<=j1;j++){ const y=oy+j*H-ay; for(let i=i0;i<=i1;i++){ const x=ox+i*H-ax; let t=(x*dx+y*dy)/L2; t=t<0?0:t>1?1:t;
      const ex=x-dx*t, ey=y-dy*t, e=ex*ex+ey*ey, k=j*N+i, q=F[k]+half; if(q<=0||e>q*q*1.00001) continue; const d=Math.sqrt(e)-half; if(d<F[k]) F[k]=d; } } }   /* most cells already have something nearer: no root for those */
/* lowers F to the signed distance to a ring (negative inside); r.rings: that ring with its holes */
const D=field(FAR);
function ring(F,ox,oy,r){ let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9; for(const [x,y] of r){ if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; }
  const W=(N-1)*H; if(x1<ox-FAR||x0>ox+W+FAR||y1<oy-FAR||y0>oy+W+FAR) return;
  const b=v=>Math.max(0,Math.min(N-1,v)), i0=b(Math.floor((x0-FAR-ox)/H)), i1=b(Math.ceil((x1+FAR-ox)/H)), j0=b(Math.floor((y0-FAR-oy)/H)), j1=b(Math.ceil((y1+FAR-oy)/H));   // only the cells round it: a tile has a hundred stalls
  for(let j=j0;j<=j1;j++) D.fill(FAR,j*N+i0,j*N+i1+1);
  const rs=r.rings||[r];
  for(const r of rs) for(let i=0,j=r.length-1;i<r.length;j=i++) if(r[i][0]!==r[j][0]||r[i][1]!==r[j][1]) seg(D,ox,oy,r[j][0],r[j][1],r[i][0],r[i][1],0,FAR);
  for(let j=j0;j<=j1;j++){ const y=oy+j*H, xs=[]; if(y>=y0&&y<=y1) for(const r of rs) for(let i=0,k=r.length-1;i<r.length;k=i++) if((r[i][1]>y)!==(r[k][1]>y)) xs.push((r[k][0]-r[i][0])*(y-r[i][1])/(r[k][1]-r[i][1])+r[i][0]);
    xs.sort((a,b)=>a-b);
    for(let q=0;q+1<xs.length;q+=2) for(let i=Math.max(0,Math.ceil((xs[q]-ox)/H));i<=Math.min(N-1,Math.floor((xs[q+1]-ox)/H));i++) D[j*N+i]*=-1; }
  for(let j=j0;j<=j1;j++) for(let k=j*N+i0;k<=j*N+i1;k++) if(D[k]<F[k]) F[k]=D[k]; }
/* the line F=0 as short pieces [x0,y0,x1,y1] in cells, the inside (negative) on the left */
function pieces(F,i0,j0,i1,j1,out){
  for(let j=j0;j<j1;j++){ let k=j*N+i0, a=0, d=0, b=F[k], e=F[k+N];
    for(let i=i0;i<i1;i++){ k++; a=b; d=e; b=F[k]; e=F[k+N]; const m=(a<0?1:0)|(b<0?2:0)|(e<0?4:0)|(d<0?8:0); if(m===0||m===15) continue;
      const sx=i+a/(a-b), ey=j+b/(b-e), ux=i+d/(d-e), wy=j+a/(a-d), i2=i+1, j2=j+1;          // where the line crosses the cell's four sides: below (sx,j), right (i2,ey), above (ux,j2), left (i,wy)
      switch(m){ case 1:out.push(sx,j,i,wy);break; case 2:out.push(i2,ey,sx,j);break; case 3:out.push(i2,ey,i,wy);break; case 4:out.push(ux,j2,i2,ey);break; case 6:out.push(ux,j2,sx,j);break; case 7:out.push(ux,j2,i,wy);break;
        case 8:out.push(i,wy,ux,j2);break; case 9:out.push(sx,j,ux,j2);break; case 11:out.push(i2,ey,ux,j2);break; case 12:out.push(i,wy,i2,ey);break; case 13:out.push(sx,j,i2,ey);break; case 14:out.push(i,wy,sx,j);break;
        case 5: if(a+b+d+e<0) out.push(sx,j,i2,ey,ux,j2,i,wy); else out.push(sx,j,i,wy,ux,j2,i2,ey); break;
        case 10: if(a+b+d+e<0) out.push(i,wy,sx,j,i2,ey,ux,j2); else out.push(i2,ey,sx,j,i,wy,ux,j2); break; } } }
  return out; }
/* F again as true distances to its own zero line (up to `far`), sign kept */
function redist(F,far){ const q=pieces(F,0,0,N-1,N-1,[]), D=field(far); for(let i=0;i<q.length;i+=4) seg(D,0,0,q[i]*H,q[i+1]*H,q[i+2]*H,q[i+3]*H,0,far);
  for(let k=0;k<N*N;k++) if(F[k]<0) D[k]=-D[k]; return D; }
/* pieces chained into lines: closed ones repeat their first point */
function chain(q){ const key=(x,y)=>Math.round(x*4096)*1048576+Math.round(y*4096), at=new Map(), n=q.length/4, used=new Uint8Array(n), ends=new Set();
  for(let i=0;i<n;i++){ const k=key(q[i*4],q[i*4+1]); const l=at.get(k); if(l) l.push(i); else at.set(k,[i]); ends.add(key(q[i*4+2],q[i*4+3])); }
  const out=[], go=i=>{ const l=[[q[i*4],q[i*4+1]]]; for(;;){ used[i]=1; const x=q[i*4+2], y=q[i*4+3]; l.push([x,y]); const nx=(at.get(key(x,y))||[]).find(o=>!used[o]); if(nx===undefined) break; i=nx; } out.push(l); };
  for(let i=0;i<n;i++) if(!used[i]&&!ends.has(key(q[i*4],q[i*4+1]))) go(i);        // open ones from their start
  for(let i=0;i<n;i++) if(!used[i]) go(i);
  return out; }
function thin(l,tol){ if(l.length<4) return l; const keep=new Uint8Array(l.length); keep[0]=keep[l.length-1]=1; const st=[];
  const closed=l[0][0]===l[l.length-1][0]&&l[0][1]===l[l.length-1][1];
  if(closed){ let f=0,fd=-1; for(let i=1;i<l.length-1;i++){ const d=Math.hypot(l[i][0]-l[0][0],l[i][1]-l[0][1]); if(d>fd){ fd=d; f=i; } } keep[f]=1; st.push([0,f],[f,l.length-1]); } else st.push([0,l.length-1]);
  while(st.length){ const [a,b]=st.pop(), dx=l[b][0]-l[a][0], dy=l[b][1]-l[a][1], L=Math.hypot(dx,dy)||1e-9; let m=-1,md=tol;
    for(let i=a+1;i<b;i++){ const d=Math.abs((l[i][0]-l[a][0])*dy-(l[i][1]-l[a][1])*dx)/L; if(d>md){ md=d; m=i; } } if(m>0){ keep[m]=1; st.push([a,m],[m,b]); } }
  return l.filter((_,i)=>keep[i]); }
const area=r=>{ let a=0; for(let i=1;i<r.length;i++) a+=r[i-1][0]*r[i][1]-r[i][0]*r[i-1][1]; return a/2; };
const inR=(r,x,y)=>{ let c=false; for(let i=0,j=r.length-1;i<r.length;j=i++) if((r[i][1]>y)!==(r[j][1]>y)&&x<(r[j][0]-r[i][0])*(y-r[i][1])/(r[j][1]-r[i][1])+r[i][0]) c=!c; return c; };
/* the part of the tile where F<0 as polygons [[outer,...holes],...] in metres */
function polys(F,ox,oy,min){ const G=F.slice(), lo=NP, hi=NP+NC-1;
  for(let j=lo;j<=hi;j++) for(let i=lo;i<=hi;i++){ const k=j*N+i; if(G[k]<0&&G[k]>-1e-3) G[k]=-1e-3; }
  const edge=(k,q)=>{ G[k]=G[q]<0?-15*G[q]:1; };                      // closes the shapes 3 cm past the tile's edge: no gap at the seam, and nothing reaches into the neighbour's grass
  for(let i=lo;i<=hi;i++){ edge((lo-1)*N+i,lo*N+i); edge((hi+1)*N+i,hi*N+i); edge(i*N+lo-1,i*N+lo); edge(i*N+hi+1,i*N+hi); }
  for(const j of [lo-1,hi+1]) for(const i of [lo-1,hi+1]) G[j*N+i]=1;
  const rs=chain(pieces(G,lo-1,lo-1,hi+1,hi+1,[])).map(l=>thin(l.map(p=>[ox+p[0]*H,oy+p[1]*H]),.03)).filter(l=>l.length>3), outs=[], holes=[];
  for(const r of rs){ const a=area(r); if(a>min) outs.push({a,p:[r]}); else if(a<-.05) holes.push(r); }
  outs.sort((x,y)=>x.a-y.a);
  for(const h of holes){ const x=(h[0][0]+h[1][0])/2, y=(h[0][1]+h[1][1])/2, o=outs.find(v=>inR(v.p[0],x,y)); if(o) o.p.push(h); }
  return outs.map(o=>o.p); }
/* one tile with its corner at (tx,ty). g = {paved: rings (lots, extra asphalt, stalls), stalls: rings no grass may cover, green: rings
   that should be grass, roads: [{a,b,half}]}, all near this tile. A generator: the caller spreads it over frames. */
function* tile(tx,ty,g){ const ox=tx-PAD, oy=ty-PAD, n2=N*N;
  const A=field(FAR); for(const r of g.paved) ring(A,ox,oy,r); yield;
  const R=field(FAR); for(const s of g.roads) seg(R,ox,oy,s.a[0],s.a[1],s.b[0],s.b[1],s.half,FAR);
  let near=false; for(let k=0;k<n2;k++) if(A[k]<1){ near=true; break; } if(!near) return null; yield;
  // the grass outside: thin strips go
  let F=field(0); for(let k=0;k<n2;k++) F[k]=OUT-Math.min(A[k],R[k]);
  F=redist(F,5); for(let k=0;k<n2;k++) F[k]=Math.min(F[k]-OUT,Math.max(-Math.min(A[k],R[k]),REACH-A[k])); yield;
  // the grass inside: islands, kept off the stalls and the lanes
  if(g.green.length){ let I=field(FAR); const K=field(FAR); for(const r of g.green) ring(I,ox,oy,r);
    for(let k=0;k<n2;k++) I[k]-=ROWS; I=redist(I,4); for(let k=0;k<n2;k++) I[k]+=ROWS; yield;      // the islands of two rows that end a little apart: one shape without a waist
    for(const r of g.stalls) ring(K,ox,oy,r);
    for(let k=0;k<n2;k++){ const v=Math.max(I[k],-R[k],-K[k]); if(v<F[k]) F[k]=v; } yield; }
  for(let k=0;k<n2;k++) F[k]-=JOIN; F=redist(F,3.5); yield;
  for(let k=0;k<n2;k++) F[k]+=JOIN+ISL; F=redist(F,3.5); yield;
  const V=field(0), W=field(0); for(let k=0;k<n2;k++){ F[k]-=ISL; V[k]=Math.max(-F[k],A[k]-REACH-.2); W[k]=Math.max(F[k],A[k]); }
  const curbs=[]; let q=pieces(F,NP,NP,NP+NC-1,NP+NC-1,[]), w=[];
  for(let i=0;i<q.length;i+=4){ const k=Math.round((q[i+1]+q[i+3])/2)*N+Math.round((q[i]+q[i+2])/2); if(A[k]<REACH&&R[k]>-.7) w.push(q[i],q[i+1],q[i+2],q[i+3]); }
  for(const l of chain(w)) if(l.length>2) curbs.push(thin(l.map(p=>[ox+p[0]*H,oy+p[1]*H]),.03));
  return {pave:polys(V,ox,oy,.3),grass:polys(W,ox,oy,.6),curbs}; }
/* rows of stalls that lie back to back share their lines (owner 2026-12-22: "adjoining parking spaces should line up"). runs = straight
   aisles {a,b,len}; those that run side by side (within 10 degrees, lo to hi metres apart, and overlapping) become one group with one
   direction U and one set of lines, every sw metres along U, centred on the group's longest aisle: s.U and s.w0 (a line's place on U). */
function align(runs,sw,lo,hi){ const dir=s=>[(s.b[0]-s.a[0])/s.len,(s.b[1]-s.a[1])/s.len], left=new Set([...runs].sort((p,q)=>q.len-p.len)), dot=(p,q)=>p[0]*q[0]+p[1]*q[1];
  const beside=(s,o)=>{ const d=dir(s), m=[(o.a[0]+o.b[0])/2-s.a[0],(o.a[1]+o.b[1])/2-s.a[1]], q=p=>dot([p[0]-s.a[0],p[1]-s.a[1]],d), u0=Math.min(q(o.a),q(o.b)), u1=Math.max(q(o.a),q(o.b)), c0=Math.max(0,u0), c1=Math.min(s.len,u1); if(c1-c0<sw) return false;
    const e=dir(o), k=dot(e,d), t=((c0+c1)/2-q(o.a))/k, x=o.a[0]+e[0]*t-s.a[0], y=o.a[1]+e[1]*t-s.a[1], off=Math.abs(x*d[1]-y*d[0]); return off>lo&&off<hi; };   // how far apart in the middle of the stretch they share
  for(const s of left){ left.delete(s); const g=[s], d0=dir(s); let X=0,Y=0;
    for(let i=0;i<g.length;i++) for(const o of left) if(Math.abs(dot(dir(o),d0))>.985&&beside(g[i],o)){ left.delete(o); g.push(o); }
    for(const o of g){ const d=dir(o), f=dot(d,d0)<0?-o.len:o.len; X+=d[0]*f; Y+=d[1]*f; } const L=Math.hypot(X,Y), U=[X/L,Y/L];
    const w0=dot([(s.a[0]+s.b[0])/2,(s.a[1]+s.b[1])/2],U)-Math.floor((s.len-2)/sw)*sw/2; for(const o of g){ o.U=U; o.w0=w0; } } }
(typeof window==='object'?window:globalThis).LOTSHAPE={tile,align,T,PAD,ISL,OUT};
})();
