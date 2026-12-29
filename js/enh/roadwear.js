/* Worn roads (owner 2026-12-22: "is there anything we can do to make the roads look more realistic?"). Two parts, both flat map layers, so they
   follow the hills and go under snow like the roads themselves:
   1. A picture of a strip of road for each kind of street, laid over its colour by the tx-asph-* layers (textures.js). The map stretches a
      line pattern across the whole width of a road and repeats it along the road at the same scale, so one picture holds the grain, the two
      smooth tracks the tyres wear in each lane and the oil strip between them. Nothing in it may stand out, or you would see it come round
      again every few metres, and nothing may mark the road's edge, or it draws a line across every junction.
   2. The things that do stand out, placed one by one near you: tar-sealed cracks, patches, manhole covers, dirt along the edges (it stops at junctions), and white edge lines on the bigger
      roads (source `road-wear`, layers rw-*). Where they lie comes from the ground position alone, so a crack is always in the same place.
      Side streets have the most, highways the least. The map doesn't know where real ones are.
   3. One finish where surfaces meet (owner 2026-12-22: "the parking spaces don't blend in with the aisle … make sure that the roads and lots
      blend together … also, can we do this with sidewalks and curbs and grass?"). Lots carry the same asphalt as the service roads (picture
      rw-lot, textures.js TXLOT). A lane through a lot is a service road with curbs of its own: `rw-skin` lays the lot's own asphalt over
      it (the same fill pattern, so its stones run on without a seam), and over its curb on each side where the lot goes on beside it. Sidewalks and curbs get concrete pictures whose edges are ragged, so grass creeps over
      them, and a soft strip of soil (rw-soil-*) lies under them where they meet the grass.
   Not on Graphics Low (but for the lanes in lots and the stones on the streets, textures.js setVisible, and what the car bounces over: cracks, patches, covers), nor with ⚙️ Asphalt roads off. Off with localStorage ydRoadWear=0. window.ROADWEAR = {on, look, n, ms, apply(asphalt)} */
(()=>{
'use strict';
const {onReady,onTick,safe,mz,job}=YD, SRC='road-wear';
let on=true; try{ on=localStorage.getItem('ydRoadWear')!=='0'; }catch(e){}
const RW={on:false,at:null,keys:'',q:-1,list:null,n:0,ms:0}; window.ROADWEAR=RW;
if(!on) return;
const hash=(a,b,c)=>{ let h=Math.imul((a*73856093)^(b*19349663)^((c||0)*83492791),0x5bd1e995); h^=h>>>13; h=Math.imul(h,0x5bd1e995); return ((h^(h>>>15))>>>0)/4294967296; };

/* ---------- 1. the strips ---------- */
/* w: the road's drawn width in metres (roads.js ROAD_W). tracks: metres from the centre where tyres run. oil: the middles of the lanes.
   wear 0..1: how old it looks. seam: the joint down the middle where two passes of the paver met */
const KINDS={
  minor:{w:8,tracks:[1.15,2.75],oil:[1.95],wear:.95,seam:1}, second:{w:10,tracks:[1.55,3.2],oil:[2.4],wear:.75,seam:1},
  main:{w:12,tracks:[1.95,3.65],oil:[2.8],wear:.6,seam:0}, motor:{w:14,tracks:[2.25,3.95],oil:[3.1],wear:.45,seam:0},
  link:{w:6,tracks:[.85],oil:[0],wear:.6,seam:0}, service:{w:4.5,tracks:[],oil:[],wear:.9,seam:0}};
const kindOf=id=>/service/.test(id)?'service':/link/.test(id)?'link':/motorway/.test(id)?'motor':/trunk|primary/.test(id)?'main':/secondary|tertiary/.test(id)?'second':'minor';
const LONG=256, FINE=512, PLAIN=256;                               // each map tile keeps its own copy: 1024 x 256 for all took 77 MB. So a strip is short (it comes round again every half road's width, every whole one on narrow roads) and fine across, 1.5 to 3 cm a pixel, for tiny stones that are still sharp: nothing in it may differ along the road
/* smooth noise in a W x H picture that meets itself at the edges: n cells along, m across */
const noiseIn=(W,H,n,m,s)=>{ const T=new Float64Array(n*m); for(let q=0;q<m;q++) for(let p=0;p<n;p++) T[q*n+p]=hash(p,q,s);   /* the corners once, not four times a pixel */
  return (x,y)=>{ const u=x/W*n, v=y/H*m, i=Math.floor(u), j=Math.floor(v), a=u-i, b=v-j, f=a*a*(3-2*a), g=b*b*(3-2*b), i0=i%n, i1=(i+1)%n, j0=j%m*n, j1=(j+1)%m*n; return (T[j0+i0]*(1-f)+T[j0+i1]*f)*(1-g)+(T[j1+i0]*(1-f)+T[j1+i1]*f)*g-.5; }; };
/* the stones (owner 2026-12-28: "make the roads have rocks on it and make it gray", then "make the rocks not blurry"): chips pressed into the tar, as on a tar-and-chip road. One a cell of `cell` pixels at most, `r0` to `r1` pixels round, broken shapes with a hard edge, a lit side and a dark line of shadow on the other: tiny ones ("make the rocks really tiny"), so the pictures are as fine as the memory allows: under 2 or 3 pixels across a stone is a smear. Most light, some dark, all much alike, so that none is seen coming round again. As light (+) and dark (-); `in` = 1 inside a stone, where the grain under it must not show. It meets itself at the edges */
function stones(W,H,cell,r0,r1,seed){ const D=new Float32Array(W*H), IN=new Float32Array(W*H), F=new Float64Array(15), nx=Math.round(W/cell), ny=Math.round(H/cell);
  for(let j=0;j<ny;j++) for(let i=0;i<nx;i++){ if(hash(i,j,seed)>.86) continue; const h=k=>hash(i,j,seed+k), cx=(i+1.3*h(1))*W/nx, cy=(j+1.3*h(2))*H/ny, r=r0+(r1-r0)*h(3)*h(3), t=h(5), v=t<.66?.2+.22*h(6):t<.9?-.14-.16*h(6):.5, n=Math.ceil(r*1.45+1.6), g=h(7)*6.283; for(let k=0;k<5;k++){ const w=g+k*1.2566+h(8+k)*.5; F[k*3]=Math.cos(w); F[k*3+1]=Math.sin(w); F[k*3+2]=r*(.78+.4*h(13+k)); }   /* five broken faces */
    const far=(r*1.6+2.2)**2, X=Math.floor(cx), Y=Math.floor(cy);
    for(let q=-n;q<=n;q++) for(let p=-n;p<=n;p++){ const dx=X+p+.5-cx, dy=Y+q+.5-cy; if(dx*dx+dy*dy>far) continue; let e=-9, z=-9; for(let k=0;k<15;k+=3){ const c=dx*F[k]+dy*F[k+1]-F[k+2], w=c-.9*(F[k]+F[k+1]); if(c>e) e=c; if(w>z) z=w; }   /* how far outside the stone, and outside its shadow */
      const a=Math.max(0,Math.min(1,.5-e*1.6)), sh=Math.max(0,Math.min(1,.5-z*1.6)), o=((Y+q+H)%H)*W+(X+p+W)%W; if(a>0){ D[o]=D[o]*(1-a)+a*(v-.07*(dx+dy)/r); IN[o]=Math.max(IN[o],a); } else if(sh>0&&!IN[o]) D[o]=Math.min(D[o],-.3*sh); } }
  D.in=IN; return D; }
/* lots: the service road's stones and blotches at the same size (~3 cm a pixel), as a square that repeats both ways, on the asphalt colour */
function lotPic(){ const N=384, im=new ImageData(N,N), o=im.data, big=noiseIn(N,N,5,5,81), mid=noiseIn(N,N,20,20,82), fine=noiseIn(N,N,128,128,83), st=stones(N,N,3,.68,1.32,85);
  for(let y=0;y<N;y++) for(let x=0;x<N;x++){ const q=y*N+x, d=big(x,y)*.09+mid(x,y)*.08+.045+(fine(x,y)*.10+(hash(x,y,84)-.5)*.12)*(1-.7*st.in[q])+st[q], a=Math.min(.75,Math.abs(d)), v=d>0?214:8, j=(y*N+x)*4; o[j]=106*(1-a)+v*a; o[j+1]=108*(1-a)+v*a; o[j+2]=111*(1-a)+(v-4)*a; o[j+3]=255; } return im; }
const plain=(b,m,f,h)=>b*.09+m*.08+f*.12+(h-.5)*.16+.045;
/* the same stones with nothing under them, for the rounded street corners (js/enh/corners.js), which have the street's colour already */
function cornerPic(){ const N=256, im=new ImageData(N,N), o=im.data, st=stones(N,N,3.3,.75,1.45,87); for(let y=0;y<N;y++) for(let x=0;x<N;x++){ const d=st[y*N+x]+(hash(x,y,88)-.5)*.12+.045, j=(y*N+x)*4; o[j]=o[j+1]=d>0?214:8; o[j+2]=d>0?210:4; o[j+3]=255*Math.min(.75,Math.abs(d)); } return im; }
/* concrete, w metres wide: grain, stains, joints every `joint` metres, and edges the grass has crept over */
/* sh: how dark the very edge is, over `rag` metres or so */
function concrete(rgb,W,H,w,joint,rag,seed,sh=.16){ const im=new ImageData(W,H), o=im.data, pm=H/w, big=noiseIn(W,H,8,2,seed), mid=noiseIn(W,H,Math.round(W/12),Math.max(2,Math.round(H/12)),seed+1), e1=noiseIn(W,1,Math.round(W/7),1,seed+2), e2=noiseIn(W,1,Math.round(W/22),1,seed+3), n=joint?Math.round(W/pm/joint):0;
  for(let y=0;y<H;y++) for(let x=0;x<W;x++){ const s=y<H/2?0:311, q=(x+s)%W, edge=(Math.min(y,H-1-y)+.5)/pm, cut=rag*Math.max(0,.55+e1(q,0)*1.3+e2(q,0)*1.5), j=(y*W+x)*4;
    let l=1+big(x,y)*.12+mid(x,y)*.09+(hash(x,y,seed+4)-.5)*.10-sh*Math.exp(-edge/(rag*1.6)); if(n&&x*n%W<n*Math.max(1.5,pm*.03)) l*=.78;
    o[j]=rgb[0]*l; o[j+1]=rgb[1]*l; o[j+2]=rgb[2]*l; o[j+3]=255*Math.max(0,Math.min(1,(edge-cut)*pm+.5)); } return im; }
/* the same grain with nothing under it, for paving that has its own colour (driveways, gas stations): c = concrete, else asphalt */
function grain(c,seed){ const N=128, im=new ImageData(N,N), o=im.data, big=noiseIn(N,N,3,3,seed), mid=noiseIn(N,N,10,10,seed+1), fine=noiseIn(N,N,64,64,seed+2);
  for(let y=0;y<N;y++) for(let x=0;x<N;x++){ const h=hash(x,y,seed+3), d=c?big(x,y)*.14+mid(x,y)*.10+(h-.5)*.12:plain(big(x,y),mid(x,y),fine(x,y),h), j=(y*N+x)*4; o[j]=o[j+1]=o[j+2]=d>0?(c?255:196):8; o[j+3]=255*Math.min(.6,Math.abs(d)); } return im; }
function strip(k,seed){
  const TALL=k.w>7?FINE:PLAIN, pm=TALL/k.w, D=new Float32Array(LONG*TALL);   // lighter (+) or darker (-)
  const noise=(n,m,s)=>noiseIn(LONG,TALL,n,m,s);
  const z=4*TALL/LONG, big=noise(Math.max(1,Math.round(9/z)),3,seed), mid=noise(Math.round(40/z),11,seed+1), fine=noise(LONG/2,TALL/2,seed+2), wob=noise(1,1,seed+3), drip=noise(Math.round(60/z),20,seed+5);
  const st=stones(LONG,TALL,3,.68,1.32,seed+7);
  const bell=(d,s)=>d>3.5*s||d<-3.5*s?0:Math.exp(-d*d/(2*s*s));
  for(let x=0;x<LONG;x++){ const wander=wob(x,0)*.35;
    for(let y=0;y<TALL;y++){ const i=y*LONG+x, m=(y+.5)/pm-k.w/2, am=Math.abs(m);
      let d=k.tracks.length||k.seam?big(x,y)*.13*k.wear+mid(x,y)*.03+(fine(x,y)*.10+(hash(x,y,seed+6)-.5)*.12)*(1-.7*st.in[i]):plain(big(x,y),mid(x,y),fine(x,y),hash(x,y,seed+6))-.045;   // blotches, then stones
      let rub=0; for(const t of k.tracks) rub+=bell(am-t+wander*Math.sign(m),.24); d+=st[i]*(1-.45*Math.min(1,rub))-.08*rub;   // the stones; polished and rubbered where tyres run
      for(const o of k.oil) d-=.10*bell(am-o+wander*Math.sign(m),.3)*(.75+.25*drip(x,y));
      if(k.tracks.length) d+=.05*k.wear*bell(am,.45);                                // the untouched crown
      if(k.seam){ const q=Math.abs(m+wob(x,0)*.05); if(q<.045) d-=.13*(drip(x,y)>-.2?1:.3); }
      D[i]=d; } }
  const c=document.createElement('canvas'); c.width=LONG; c.height=TALL; const g=c.getContext('2d'), im=g.createImageData(LONG,TALL), o=im.data;
  for(let i=0;i<D.length;i++){ const d=D[i]+.045, j=i*4, v=d>0?214:8; o[j]=o[j+1]=v; o[j+2]=v-4; o[j+3]=255*Math.min(.75,Math.abs(d)); }   // +.045: sun-bleached a little, as the old grain did
  return im;
}
/* painted lines: chipped and scuffed */
function paint(rgb,seed){ const W=512, H=16, d=new Uint8ClampedArray(W*H*4); for(let x=0;x<W;x++) for(let y=0;y<H;y++){ const i=(y*W+x)*4, p=hash(x>>4,y>>2,seed), q=hash(x>>2,y>>1,seed+1), e=y<1||y>H-2;
    const a=p<.025?.4:q<.07?.55:.9-.16*hash(x>>5,3,seed); d[i]=rgb[0]; d[i+1]=rgb[1]; d[i+2]=rgb[2]; d[i+3]=255*a*(e?.7:1); } return new ImageData(d,W,H); }

/* ---------- 2. what stands out, near you ---------- */
const LANE=2.25, WIDE=2.42, LOOK=2.45;                            // a lane's half width, with its curb (roads.js), and just past it: metres from the centre line
const segNear=(a,b)=>{ const dx=b[0]-a[0], dy=b[1]-a[1], t=Math.max(0,Math.min(1,-(a[0]*dx+a[1]*dy)/(dx*dx+dy*dy||1))); return Math.hypot(a[0]+dx*t,a[1]+dy*t); };
const HALF={minor:4,tertiary:5,secondary:5,primary:6,trunk:6,motorway:7};
const LOTS={minor:1,tertiary:.7,secondary:.55,primary:.4,trunk:.35,motorway:.2};   // how many cracks and patches
const EDGE={secondary:4.55,primary:5.4,trunk:5.4,motorway:6.2};                    // white edge line, metres from the centre
function* build(){
  const src=map.getSource('roads-smooth'), fs=src&&src._data&&src._data.features; if(!fs||!map.getSource(SRC)){ RW.at=null; return; }
  const t0=performance.now(), lng0=S.lng, lat0=S.lat, kx=111320*Math.cos(lat0*Math.PI/180), ky=111320, R=Q3(110,150,230), low=QL===0, out=[], J=(window.CORNERS&&CORNERS.list||[]).map(o=>[(o.at[0]-lng0)*kx,(o.at[1]-lat0)*ky,o.x]);
  const back=(x,y)=>[lng0+x/kx,lat0+y/ky], put=(t,type,c,p)=>out.push({type:'Feature',properties:Object.assign({t},p),geometry:{type,coordinates:c}});
  const LB=(window.PARKING?PARKING.state.pave||[]:[]).concat(window.PARKING?PARKING.state.polys:[]).map(o=>o.b).filter(b=>(b[0]-lng0)*kx<R&&(b[2]-lng0)*kx>-R&&(b[1]-lat0)*ky<R&&(b[3]-lat0)*ky>-R);   // the lots near you
  const open=(x,y)=>LB.some(b=>x>=b[0]&&x<=b[2]&&y>=b[1]&&y<=b[3])&&PARKING.open(x,y);                  // the lot's pavement (js/enh/lotshape.js), as drawn
  const CX=1.2e-4, CY=9e-5; let n=0;                                               // about 10 m squares of ground, one chance each
  for(const f of fs){ if(++n%200===0) yield; const p=f.properties||{}, half=HALF[p.class]; if(p.class==='service'&&!p.brunnel){ yield* skin(f,p); continue; } if(!half||p.brunnel==='tunnel'||+p.ramp===1) continue;
    const c=f.geometry.coordinates; if(f.geometry.type!=='LineString') continue;
    const lots=LOTS[p.class], one=!!+p.oneway, eo=p.brunnel==='bridge'?0:EDGE[p.class];
    let run=[], cell='', walk=[];                                                  // run: the stretch of road edge being drawn; walk: samples in this square
    const endRun=()=>{ if(run.length>1) for(const s of [1,-1]){ const side=o=>run.map(q=>back(q[0]+q[3]*o*s,q[1]-q[2]*o*s)); if(low) continue; put('dust','LineString',side(half-.22)); if(eo) put('edge','LineString',side(eo),{y:one&&s<0?1:0}); } run=[]; };
    const flush=()=>{ if(walk.length>3&&p.brunnel!=='bridge') place(walk,half,lots,p.class); walk=[]; };
    for(let i=1;i<c.length;i++){ const ax=(c[i-1][0]-lng0)*kx, ay=(c[i-1][1]-lat0)*ky, bx=(c[i][0]-lng0)*kx, by=(c[i][1]-lat0)*ky, L=Math.hypot(bx-ax,by-ay); if(L<.05) continue;
      if(Math.min(ax,bx)>R||Math.max(ax,bx)<-R||Math.min(ay,by)>R||Math.max(ay,by)<-R){ endRun(); flush(); continue; }
      const ux=(bx-ax)/L, uy=(by-ay)/L, m=Math.max(1,Math.round(L));
      for(let q=0;q<=m;q++){ if(++n%1500===0) yield; const x=ax+(bx-ax)*q/m, y=ay+(by-ay)*q/m; if(Math.hypot(x,y)>R){ endRun(); flush(); continue; }
        let near=false; for(const o of J){ const dx=x-o[0], dy=y-o[1], r=o[2]; if(Math.abs(dx)<r&&Math.abs(dy)<r&&dx*dx+dy*dy<r*r){ near=true; break; } }
        if(near){ endRun(); flush(); continue; }                                   // nothing across a junction
        const e=run[run.length-1]; if(!e||q===m||Math.hypot(x-e[0],y-e[1])>4) run.push([x,y,ux,uy]);
        const g0=Math.floor((lng0+x/kx)/CX), g1=Math.floor((lat0+y/ky)/CY), g=g0+','+g1; if(g!==cell){ flush(); cell=g; } walk.push([x,y,ux,uy,g0,g1]); } }
    endRun(); flush(); }
  /* a lane through or along a lot: the lot's asphalt over it. Its curb is covered on the sides where the lot is open to it and nowhere else: the
     lot's own curb runs on the lane's (parking.js LANE), so one simply becomes the other. Where the lane leaves the lots the finish fades out. */
  function* skin(f,p){ if(f.geometry.type!=='LineString'||!LB.length) return; const aisle=p.service==='parking_aisle', P=[], at=[0]; let k=0;
    for(const q of f.geometry.coordinates){ const x=(q[0]-lng0)*kx, y=(q[1]-lat0)*ky, e=P[P.length-1], h=e?Math.hypot(x-e[0],y-e[1]):1; if(h<.01) continue; if(e) at.push(at[at.length-1]+h); P.push([x,y]); }
    if(P.length<2||!P.some((q,i)=>i&&segNear(P[i-1],q)<R)) return; const L=at[at.length-1], N=P.length-1, dir=i=>{ const h=at[i+1]-at[i]; return [(P[i+1][0]-P[i][0])/h,(P[i+1][1]-P[i][1])/h]; };
    const U=P.map((_,i)=>{ if(!i||i===N) return dir(i?N-1:0); const a=dir(i-1), b=dir(i), h=Math.hypot(a[0]+b[0],a[1]+b[1]); if(h<.6) return b; const c=[(a[0]+b[0])/h,(a[1]+b[1])/h]; c.m=2/h; return c; });   // which way it runs at each point; m: how much longer the corner's offset is
    let hint=0; const spot=s=>{ if(at[hint]>s) hint=0; while(hint<N-1&&at[hint+1]<s) hint++; const u=dir(hint), t=s-at[hint]; return [P[hint][0]+u[0]*t,P[hint][1]+u[1]*t,u]; };
    const look=s=>{ const [x,y,u]=spot(s); if(Math.hypot(x,y)>R) return 0; const o=q=>open(...back(x+u[1]*q,y-u[0]*q)), m=(o(LOOK)?1:0)|(o(-LOOK)?2:0); return m||!aisle?m:4; };   // 1: open on the right, 2: on the left, 4: the finish alone
    let run=[], s0=0, m0=look(0); const n=Math.max(1,Math.ceil(L/1.5));
    for(let i=1;i<=n;i++){ if(++k%20===0) yield; const s=L*i/n, m=look(s); if(m===m0) continue; let a=L*(i-1)/n, b=s; for(let q=0;q<5;q++){ const c=(a+b)/2; if(look(c)===m0) a=c; else b=c; } run.push([s0,b,m0]); s0=b; m0=m; }
    run.push([s0,L,m0]); if(!run.some(r=>r[2])) return;
    run.forEach((r,i)=>{ if(!r[2]&&i&&i<run.length-1&&r[1]-r[0]<14) r[2]=4; });                          // a short stretch between two lots keeps the finish
    const turn=aisle?[]:run.slice(1).map(r=>r[0]); run.forEach((r,i)=>{ if(r[2]) return; const w=Math.min(1.3,(r[1]-r[0])/3); if(i) run[i-1][1]=r[0]+=w; if(i<run.length-1) run[i+1][0]=r[1]-=w; });   // turn: where a side opens or closes
    /* how far out the asphalt goes at s on one side. Where the lot's curb leaves the lane's in a curve, up to that curb: it keeps its width */
    const cover=(s,sg,m)=>{ if(aisle) return LANE; if(!turn.some(t=>Math.abs(t-s)<1.35)) return m?WIDE:LANE; const [x,y,u]=spot(s), o=q=>open(...back(x+u[1]*q*sg,y-u[0]*q*sg)); if(o(2.52)) return WIDE; let a=LANE, b=2.52; for(let q=0;q<4;q++){ const c=(a+b)/2; if(o(c)) a=c; else b=c; } return Math.max(LANE,Math.min(WIDE,a-.09)); };
    const lay=(a,b,m,o)=>{ if(b-a<.01) return; const A=[], B=[], put2=(s,x,y,u,e)=>{ const c=u.m||1, w=o<1?LANE:cover(s,1,m&1)*c, v=o<1?LANE:cover(s,-1,m&2)*c; A.push(back(x+u[1]*w+u[0]*e,y-u[0]*w+u[1]*e)); B.push(back(x-u[1]*v+u[0]*e,y+u[0]*v+u[1]*e)); };
      const past=(s,d)=>{ const [x,y,u]=spot(s); return (s<=0||s>=L)&&!aisle&&open(...back(x+u[0]*LOOK*d,y+u[1]*LOOK*d))?WIDE*d:0; };   // it ends in the middle of a lot: over its round end too
      const at2=[]; for(let i=1;i<N;i++) if(at[i]>a+.01&&at[i]<b-.01) at2.push([at[i],i]); if(o===1) for(const t of turn) for(let q=-9;q<=9;q++) if(t+q*.13>a+.01&&t+q*.13<b-.01) at2.push([t+q*.13,0]); at2.sort((p,q)=>p[0]-q[0]);
      put2(a,...spot(a),past(a,-1)); for(const [s,i] of at2) i?put2(s,P[i][0],P[i][1],U[i],0):put2(s,...spot(s),0); put2(b,...spot(b),past(b,1));
      const r=A.concat(B.reverse()); r.push(r[0]); put('skin','Polygon',[r],o<1?{o}:{}); };
    for(let i=0;i<run.length;i++){ const [a,b,m]=run[i]; if(++k%20===0) yield; if(m){ lay(a,b,m,1); continue; } const h=(b-a)/2;
      if(i) for(let q=0;q<5&&q<h;q++) lay(a+q,Math.min(a+q+1,a+h),0,.84-q*.17); if(i<run.length-1) for(let q=0;q<5&&q<h;q++) lay(Math.max(b-q-1,b-h),b-q,0,.84-q*.17); } }
  function place(w,half,lots,cls){ const [x,y,ux,uy,a,b]=w[w.length>>1]; lots*=.35+1.1*hash(Math.floor(a/45),Math.floor(b/45),9);   // some neighbourhoods were repaved lately (about 450 m squares)
    const r=k=>hash(a,b,k), W=half-.35, at=(s,o)=>back(x+ux*s+uy*o,y+uy*s-ux*o), roll=r(1),
      drift=(k,q)=>{ const i=Math.floor(q), f=q-i, g=f*f*(3-2*f); return hash(a,b,k+i)*(1-g)+hash(a,b,k+i+1)*g-.5; };   // wanders smoothly, -.5 to .5
    if(r(2)<.62*lots){ const P=[], slant=(r(3)-.5)*1.6, full=r(4)<.55, lo=full?-W:(r(5)<.5?-W:0), hi=full?W:lo+W; let j=0;     // a crack across the road, sealed with tar
      for(let o=lo;o<=hi+.01;o+=.45) P.push(at(slant*o/half+(hash(a,b,20+j)-.5)*.13+drift(60,j++/3)*.8,Math.min(o,hi))); put('crack','LineString',P,{w:.035+.035*r(6)}); }
    if(r(7)<.36*lots){ const o0=(r(8)-.5)*1.5*W, len=3+5*r(9), P=[]; let j=0; for(let s=-len/2;s<=len/2;s+=.4) P.push(at(s,Math.max(-W,Math.min(W,o0+(hash(a,b,100+j)-.5)*.07+drift(140,j++/5)*.7)))); put('crack','LineString',P,{w:.03+.035*r(10)}); }
    if(r(16)<.03*lots&&cls!=='motorway'&&cls!=='trunk'){ const P=[], sl=(r(17)-.5)*2.4; let j=0; for(let o=-W;o<=W+.01;o+=.4) P.push(at(sl*o/half+(hash(a,b,220+j)-.5)*.42+drift(260,j++/3)*1.1,Math.min(o,W))); put('crack','LineString',P,{w:.15+.08*r(18),big:1});   // a wide broken crack right across, about every 300 m of side street: the car takes a big bounce over it (js/enh/bumps.js)
      for(let q=0;q<3;q++){ const i=2+Math.floor(r(19+q)*(P.length-4)), o=-W+i*.4, s0=sl*o/half+(hash(a,b,220+i)-.5)*.42+drift(260,i/3)*1.1, d=r(22+q)<.5?-1:1; put('crack','LineString',[P[i],at(s0+d*.35,o+.22),at(s0+d*(.6+.5*r(25+q)),o+.1)],{w:.05}); } }
    if(roll<.12*lots){ const l=1+2.6*r(11), wd=.6+1.1*r(12), o=(r(13)-.5)*2*(W-wd), dark=r(14)<.65?1:0, Q=[at(-l,o-wd),at(l,o-wd),at(l,o+wd),at(-l,o+wd)]; Q.push(Q[0]); put('patch','Polygon',[Q],{d:dark}); }   // a patch, newer (black) or older (grey)
    else if(cls==='minor'?roll>.94:cls==='tertiary'&&roll>.96){ const o=(r(15)<.5?-1:1)*half*.42, P=[]; for(let q=0;q<=20;q++) P.push(at(Math.cos(q*Math.PI/10)*.36,o+Math.sin(q*Math.PI/10)*.36)); put('hole','Polygon',[P]); } }
  map.getSource(SRC).setData({type:'FeatureCollection',features:out}); RW.n=out.length; RW.marks=out.filter(f=>/^(crack|patch|hole)$/.test(f.properties.t)); RW.ms=performance.now()-t0; dirty=true;
}

function layers(){
  const IM={minor:0,second:0,main:0,motor:0,link:0,service:0}; let s=300;
  for(const k in IM) map.addImage('rw-'+k,strip(KINDS[k],s+=10),{pixelRatio:1});
  map.addImage('rw-lot',lotPic(),{pixelRatio:1.5}); map.addImage('rw-corner',cornerPic(),{pixelRatio:2});   /* finer than the map's own pixels, for sharp stones */
  map.addImage('rw-walk',concrete([180,179,172],512,64,1.6,0,.035,91),{pixelRatio:1}); map.addImage('rw-curb',concrete([168,167,159],512,128,8.9,3,.02,95),{pixelRatio:1}); map.addImage('rw-slab',concrete([180,179,172],128,128,3.6,0,.0001,99),{pixelRatio:1});
  map.addImage('rw-lcurb',concrete([168,167,159],512,8,.15,1.6,.002,95),{pixelRatio:1});            // a lot's curb: the outer edge of rw-curb, a lane's
  map.addImage('rw-gut',concrete([128,127,121],512,128,8.6,3,.05,103,.55),{pixelRatio:1});          // its dark rim is the curb's shadow
  map.addImage('rw-curbc',concrete([168,167,159],128,128,3.6,0,.0001,107),{pixelRatio:1}); map.addImage('rw-gutc',concrete([128,127,121],128,128,3.6,0,.0001,109),{pixelRatio:1});
  map.addImage('rw-padc',grain(true,111),{pixelRatio:1}); map.addImage('rw-pada',grain(false,115),{pixelRatio:1});
  map.addImage('rw-yellow',paint([222,176,52],41)); map.addImage('rw-white',paint([222,223,218],42));
  for(const id of ['mk-dy-l','mk-dy-r']) if(map.getLayer(id)) safe('worn paint',()=>map.setPaintProperty(id,'line-pattern','rw-yellow'));
  if(map.getLayer('mk-cy')) safe('worn paint',()=>{ map.setPaintProperty('mk-cy','line-color','#dcae34'); map.setPaintProperty('mk-cy','line-opacity',.85); });
  if(map.getLayer('mk-lane')) safe('worn paint',()=>{ map.setPaintProperty('mk-lane','line-color','#dedfda'); map.setPaintProperty('mk-lane','line-opacity',.85); });
  map.addSource(SRC,{type:'geojson',data:YD.EMPTY,maxzoom:18,tolerance:.02,buffer:32});
  const before=map.getLayer('mk-dy-l')?'mk-dy-l':map.getLayer('building')?'building':undefined, is=t=>['==',['get','t'],t];
  const add=l=>map.addLayer(Object.assign({source:SRC,minzoom:16},l),before);
  add({id:'rw-dust',type:'line',filter:is('dust'),layout:{'line-join':'round'},paint:{'line-color':'#8b8374','line-opacity':.34,'line-width':mz(.95),'line-blur':mz(.6)}});
  const two=['match',['get','t'],['patch','hole'],true,false], H=(a,b)=>['case',['==',['get','t'],'hole'],a,b], dark=['==',['get','d'],1];    // patches and manholes share layers: every layer is drawn once more per map tile
  add({id:'rw-patch',type:'fill',filter:two,paint:{'fill-color':H('#2a2826',['case',dark,'#17181a','#8a8a85']),'fill-opacity':H(.9,['case',dark,.42,.26])}});
  add({id:'rw-patch-rim',type:'line',filter:two,paint:{'line-color':H('#85817a','#111214'),'line-opacity':H(.75,.5),'line-width':mz(.055)}});
  add({id:'rw-crack',type:'line',filter:is('crack'),layout:{'line-join':'round','line-cap':'round'},paint:{'line-color':'#131416','line-opacity':.72,'line-width':YD.mzE(['get','w'])}});
  add({id:'rw-edge',type:'line',filter:is('edge'),layout:{'line-join':'round'},paint:{'line-pattern':['match',['get','y'],1,'rw-yellow','rw-white'],'line-width':mz(.13,.6)}});
  const O=['coalesce',['get','o'],1];
  /* lanes in lots: over the service roads, under driveway pads and sidewalks (buildings.js padLayer keeps those above) */
  const L=map.getStyle().layers, sv=L.findIndex(l=>l.id==='tx-asph-road_service_track'), up=sv<0?before:(L[sv+1]||{}).id;
  map.addLayer({id:'rw-skin',type:'fill',source:SRC,minzoom:15,filter:is('skin'),paint:{'fill-pattern':'rw-lot','fill-opacity':O,'fill-antialias':false}},up);
  map.addLayer({id:'rw-skin-snow',type:'fill',source:SRC,minzoom:15,filter:is('skin'),paint:{'fill-color':'#f3f6fa','fill-opacity':0,'fill-antialias':false}},up);   // the snow on the lot (js/enh/snowcover.js snow-ground) lies under the roads: the lanes need their own
  /* soil and thin grass beside the concrete, under every road and sidewalk */
  const first=(L.find(l=>/^(road|tunnel|bridge)_/.test(l.id)&&l.type==='line')||{}).id, soil=(id,l,w)=>map.addLayer(Object.assign({id,type:'line',minzoom:16,layout:{'line-join':'round'},paint:{'line-color':'#4d4a2c','line-opacity':.55,'line-width':w,'line-blur':mz(.55)}},l),first);
  soil('rw-soil-road',{source:'roads-smooth',filter:['match',['get','class'],['minor','tertiary','secondary','primary','trunk','motorway'],['!',['has','brunnel']],false]},YD.mzE(['match',['get','class'],['tertiary','secondary'],12,['primary','trunk'],14,'motorway',16.5,10]));
  /* the gutter: over every curb, under every road, so junctions stay clear */
  const cs=L.map(l=>l.id).filter(i=>/^road_.*_casing$/.test(i)).pop(), ov=(L[L.findIndex(l=>l.id===cs)+1]||{}).id;
  map.addLayer({id:'rw-gutter',type:'line',source:'roads-smooth',minzoom:15,filter:['all',['match',['get','class'],['minor','tertiary','secondary','primary','trunk'],true,false],['!',['has','brunnel']],['!=',['coalesce',['get','ramp'],0],1]],
    layout:{'line-join':'round'},paint:{'line-color':'#807f79','line-width':YD.mzE(['match',['get','class'],['tertiary','secondary'],10.6,['primary','trunk'],12.6,8.6])}},ov);
  /* grain over paving that brings its own colour: driveways, gas stations */
  const DARK=['match',['get','c'],['#62656a','#3b3e43','#4b4e53','#4c4e51','#434548','#3f4144','#6a6c6f'],'rw-pada','rw-padc'];
  RW.pads=()=>{ const l=map.getStyle().layers.map(q=>q.id), after=i=>l[l.indexOf(i)+1], put=(id,src,f,b)=>{ if(!map.getLayer(id)) map.addLayer({id,type:'fill',source:src,minzoom:16,filter:f,paint:{'fill-pattern':DARK,'fill-antialias':false}},b); };
    if(map.getLayer('drive-pads')) put('rw-pad-drive','drive-pads',['has','pad'],map.getLayer('rc-walk')?'rc-walk':map.getLayer('road_link')?'road_link':'road_minor');
    if(map.getLayer('gas-pad')) put('rw-pad-gas','gas-ext',map.getFilter('gas-pad'),after('gas-pad')); };
  RW.walks=()=>soil('rw-soil-fw',{source:'roads-smooth',filter:map.getFilter('rs-fw')},mz(2.6));
  if(map.getSource('roadside')) soil('rw-soil-walk',{source:'roadside',filter:['==',['get','k'],'walk']},mz(2.5));
  RW.ids=['rw-gutter','rw-pad-drive','rw-pad-gas','rw-skin','rw-soil-road','rw-soil-fw','rw-soil-walk','rw-dust','rw-patch','rw-patch-rim','rw-crack','rw-edge'];
  RW.on=true; if(window.ROADSIDE&&ROADSIDE.paint) ROADSIDE.paint(); else RW.apply(true);          // paint -> apply
}
/* called by ⚙️ Asphalt roads (js/enh/roadside.js): off = the map's own pale roads with the plain grain, as before */
RW.apply=v=>{ RW.look=v; for(const l of map.getStyle().layers) if(/^tx-asph-/.test(l.id)) safe('road strip',()=>map.setPaintProperty(l.id,'line-pattern',v?'rw-'+kindOf(l.id):'tx-asphalt'));
  for(const id of RW.ids) safe('road wear',()=>{ if(map.getLayer(id)) map.setLayoutProperty(id,'visibility',v&&(QL>0||/^rw-(skin|gutter|patch|crack)/.test(id))?'visible':'none'); });
  RW.snow=null;                                                      // the tick shows rw-skin-snow again if there is snow
  if(map.getLayer('rw-skin-snow')) safe('road wear',()=>map.setLayoutProperty('rw-skin-snow','visibility','none'));
  const c=v&&QL>0, pic=(id,k,p)=>safe('concrete',()=>{ if(map.getLayer(id)) map.setPaintProperty(id,k,c?p:undefined); });
  for(const id of ['rs-walk','rs-mwalk','rs-fw']) pic(id,'line-pattern','rw-walk');
  for(const id of ['road_service_track_casing','road_minor_casing','road_link_casing','road_secondary_tertiary_casing','road_trunk_primary_casing','road_motorway_casing','road_motorway_link_casing']) pic(id,'line-pattern','rw-curb');
  for(const id of ['pk-curb','pk-gcurb']) pic(id,'line-pattern','rw-lcurb');
  pic('rw-gutter','line-pattern','rw-gut'); pic('rc-gut','fill-pattern','rw-gutc'); pic('rc-curb','fill-pattern','rw-curbc'); pic('glf-path','line-pattern','rw-walk');
  pic('rc-walk','fill-pattern','rw-slab'); pic('rs-wslab','line-opacity',.35); };
SCALE.on(()=>{ YD.cancel('road wear'); RW.at=null; });
onReady(function roadWear(){ if(window.SMOOTH&&SMOOTH.on) layers(); });
onTick(600,function roadWearTick(){ if(!RW.on||flying()) return;
  if(RW.q!==QL){ RW.q=QL; RW.at=null; RW.apply(RW.look); }
  const sg=map.getLayer('snow-ground'), sn=sg&&map.getLayoutProperty('snow-ground','visibility')!=='none'?+map.getPaintProperty('snow-ground','fill-opacity')||0:0;
  if(sn!==RW.snow){ RW.snow=sn; safe('snow on lot lanes',()=>{ map.setPaintProperty('rw-skin-snow','fill-opacity',sn?['*',sn,['coalesce',['get','o'],1]]:0); map.setLayoutProperty('rw-skin-snow','visibility',sn&&RW.look?'visible':'none'); }); }
  if(!RW.fw&&map.getLayer('rs-fw')){ RW.fw=true; safe('soil by the mapped walks',RW.walks); RW.apply(RW.look); }               // the mapped sidewalks' layer comes a little later
  { const k=(map.getLayer('drive-pads')?1:0)+(map.getLayer('gas-pad')?2:0)+(map.getLayer('glf-path')?4:0)+(map.getLayer('pk-curb')?8:0); if(k!==RW.pk){ RW.pk=k; safe('pad grain',RW.pads); RW.apply(RW.look); } }   // these come when there are any
  const list=window.CORNERS&&CORNERS.list, lots=window.PARKING?PARKING.state.polys.length+':'+(PARKING.state.shapeN||0):0, moved=RW.at?meters(RW.at[1],RW.at[0],S.lat,S.lng):1e9; if(moved<50&&RW.keys===SMOOTH.keys&&RW.list===list&&RW.lots===lots) return;
  RW.at=[S.lng,S.lat]; RW.keys=SMOOTH.keys; RW.list=list; RW.lots=lots; job('road wear',build,true); });
})();
