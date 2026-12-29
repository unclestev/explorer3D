/* Rounded street corners (owner 2026-12-21: "should the road intersections have a more rounded effect? it looks a little unnatural with sharp
   90 degree corners"). The map draws every road as a straight strip, so where two meet the asphalt and curbs made square corners. Near you
   each corner gets the curve a real curb has: a piece of asphalt between the two road edges and an arc that touches both, with the curb round it.
   - Worked out from the lines as drawn (js/enh/smooth.js 'roads-smooth') and their drawn widths, so it meets the road edges exactly.
   - Radius about 18 ft between side streets, 25 ft at bigger roads, 31 ft at main roads; smaller where the next junction or a bend is too
     close for it (divided roads, offset side streets), none under 5 ft.
   - Streets only: driveways, parking aisles, ramps, motorways, bridges and tunnels keep their edges.
   Drawn over the sidewalks and under the roads, in the roads' own colours and grain. Rebuilt in slices as you drive (YD.job). */
(()=>{
'use strict';
const {onReady,onTick,safe,job}=YD, SRC='corners', K={minor:'m',tertiary:'s',secondary:'s',primary:'p',trunk:'p'}, RANK={m:0,s:1,p:2};
const LAY={m:'road_minor',s:'road_secondary_tertiary',p:'road_trunk_primary'}, RAD={m:5.5,s:7.6,p:9.5}, IDS=['rc-walk','rc-curb','rc-gut','rc-asph','rc-grain'];
const C={at:null,keys:'',busy:false,n:0,ms:0,list:[],feats:[],rs:null}; window.CORNERS=C;
/* half a road's drawn width, metres (its style width at zoom 24) */
function half(id){ const e=map.getLayer(id)&&map.getPaintProperty(id,'line-width'); if(!Array.isArray(e)) return 0; const i=e.indexOf(24,3); return i<0?0:e[i+1]*40075016.7*Math.cos(S.lat*Math.PI/180)/(512*2**24)/2; }
const lines=f=>{ const g=f.geometry; return !g?[]:g.type==='LineString'?[g.coordinates]:g.type==='MultiLineString'?g.coordinates:[]; };
/* a point on a line `s` metres along; past the end it runs straight on */
function along(l,s){ let i=1; while(i<l.d.length-1&&l.d[i]<s) i++; const A=l.P[i-1], B=l.P[i], t=(s-l.d[i-1])/((l.d[i]-l.d[i-1])||1); return [A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t]; }
function* build(){
  const src=map.getSource('roads-smooth'), fs=src&&src._data&&src._data.features; if(!fs||!map.getSource(SRC)){ C.at=null; return; }
  const t0=performance.now(), lng0=S.lng, lat0=S.lat, kx=111320*Math.cos(lat0*Math.PI/180), R=Q3(150,220,280), W={}, E={};
  for(const k in LAY){ W[k]=half(LAY[k]); E[k]=half(LAY[k]+'_casing')||W[k]+.7; } if(!(W.m>1)){ C.at=null; return; }
  /* the streets near you, metres from here */
  const LS=[], G=new Map(), CELL=20; let n=0;
  for(const f of fs){ if(++n%300===0) yield; const p=f.properties||{}, k=K[p.class]; if(!k||p.brunnel||+p.ramp===1) continue;
    for(const c of lines(f)){ let near=false; const P=[], d=[0]; for(const q of c){ const x=(q[0]-lng0)*kx, y=(q[1]-lat0)*111320, e=P[P.length-1]; if(e&&Math.hypot(x-e[0],y-e[1])<.02) continue; if(e) d.push(d[d.length-1]+Math.hypot(x-e[0],y-e[1])); P.push([x,y]);
        if(!near&&(Math.abs(x)<R&&Math.abs(y)<R||e&&segD(0,0,e[0],e[1],x,y)[0]<R)) near=true; }
      if(!near||P.length<2) continue; const l={P,d,k,L:d[d.length-1],j:[],i:LS.length}; LS.push(l);
      for(let i=1;i<P.length;i++){ const A=P[i-1], B=P[i]; if(segD(0,0,A[0],A[1],B[0],B[1])[0]>R+40) continue; const m=Math.ceil((d[i]-d[i-1])/CELL*2)+1, seen=new Set(); for(let q=0;q<=m;q++){ const key=Math.floor((A[0]+(B[0]-A[0])*q/m)/CELL)+','+Math.floor((A[1]+(B[1]-A[1])*q/m)/CELL); if(seen.has(key)) continue; seen.add(key); let a=G.get(key); if(!a) G.set(key,a=[]); a.push([l,i]); } } } }
  /* where they meet: every line end, and every place two of them cross */
  const J=[], JG=new Map(), spot=(x,y)=>{ if(Math.hypot(x,y)>R) return; const a=Math.floor(x/4), b=Math.floor(y/4); for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++) for(const o of JG.get((a+i)+','+(b+j))||[]) if(Math.hypot(o.x-x,o.y-y)<2.5) return; const o={x,y,arms:[]}, key=a+','+b; J.push(o); let g=JG.get(key); if(!g) JG.set(key,g=[]); g.push(o); };
  n=0; for(const a of G.values()){ if(++n%60===0) yield; for(let i=0;i<a.length;i++) for(let j=i+1;j<a.length;j++){ const [l,p]=a[i], [m,q]=a[j]; if(l===m) continue; const A=l.P[p-1], B=l.P[p], D=m.P[q-1], F=m.P[q], rx=B[0]-A[0], ry=B[1]-A[1], sx=F[0]-D[0], sy=F[1]-D[1], den=rx*sy-ry*sx; if(Math.abs(den)<1e-6) continue;
      const t=((D[0]-A[0])*sy-(D[1]-A[1])*sx)/den, u=((D[0]-A[0])*ry-(D[1]-A[1])*rx)/den; if(t>=0&&t<=1&&u>=0&&u<=1) spot(A[0]+rx*t,A[1]+ry*t); } }
  for(const l of LS){ spot(...l.P[0]); spot(...l.P[l.P.length-1]); } yield;
  /* the arms leaving each one */
  n=0; for(const o of J){ if(++n%25===0) yield; const best=new Map(); for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++) for(const [l,p] of G.get((Math.floor(o.x/CELL)+i)+','+(Math.floor(o.y/CELL)+j))||[]){ const A=l.P[p-1], B=l.P[p], [dd,t]=segD(o.x,o.y,A[0],A[1],B[0],B[1]); if(dd<2.5){ const b=best.get(l); if(!b||dd<b.dd) best.set(l,{dd,s:l.d[p-1]+t*(l.d[p]-l.d[p-1])}); } }
    for(const [l,b] of best) for(const dir of [1,-1]){ const room=dir>0?l.L-b.s:b.s; if(room<3) continue; const A=along(l,b.s), B=along(l,b.s+dir*Math.min(12,room)), h=Math.hypot(B[0]-A[0],B[1]-A[1]); if(h<2) continue;
        const a={l,s:b.s,dir,room,A,u:[(B[0]-A[0])/h,(B[1]-A[1])/h]}; a.g=Math.atan2(a.u[1],a.u[0]); const same=o.arms.findIndex(q=>q.u[0]*a.u[0]+q.u[1]*a.u[1]>.966); if(same<0) o.arms.push(a); else if(RANK[l.k]>RANK[o.arms[same].l.k]) o.arms[same]=a; }
    o.arms.sort((a,b)=>a.g-b.g); o.real=o.arms.length>2||o.arms.length===2&&o.arms[0].u[0]*o.arms[1].u[0]+o.arms[0].u[1]*o.arms[1].u[1]>-.8; if(o.real) for(const [l,b] of best) l.j.push(b.s); }
  const back=(x,y)=>[lng0+x/kx,lat0+y/111320], out=[], list=[]; n=0;
  for(const o of J){ if(++n%25===0) yield; if(!o.real) continue; const N=o.arms.length;
    for(const a of o.arms){ let r=a.room+(a.l.j.some(s=>Math.abs(s-(a.dir>0?a.l.L:0))<3)?0:15); for(const s of a.l.j){ const q=(s-a.s)*a.dir; if(q>3&&q<r) r=q; } a.free=r*.48; }
    for(let i=0;i<N;i++){ const a=o.arms[i], b=o.arms[(i+1)%N]; let th=b.g-a.g; if(th<=0) th+=2*Math.PI; if(th<.6||th>2.62) continue;      // 35 to 150 degrees between them
      const sn=Math.sin(th), cs=Math.cos(th), wa=W[a.l.k], wb=W[b.l.k], k=RANK[a.l.k]<RANK[b.l.k]?a.l.k:b.l.k, big=RANK[a.l.k]>RANK[b.l.k]?a.l.k:b.l.k;
      const q=((b.A[0]-a.A[0])*b.u[1]-(b.A[1]-a.A[1])*b.u[0])/sn, X=[a.A[0]+a.u[0]*q,a.A[1]+a.u[1]*q]; if(Math.hypot(X[0]-o.x,X[1]-o.y)>5) continue;   // where the two centre lines meet
      let r=Math.min(RAD[big]*Math.min(1,th/1.2),(a.free*sn-wb-wa*cs)/(1+cs),(b.free*sn-wa-wb*cs)/(1+cs)), ta, tb, ok=false;
      for(let g=0;g<4&&r>=1.5;g++,r*=.7){ ta=(wb+r+(wa+r)*cs)/sn; tb=(wa+r+(wb+r)*cs)/sn; if(ta<.3||tb<.3) break;
        const off=(v,t)=>{ const Q=along(v.l,v.s+v.dir*(t+(X[0]-v.A[0])*v.u[0]+(X[1]-v.A[1])*v.u[1])); return Math.abs((Q[0]-X[0])*v.u[1]-(Q[1]-X[1])*v.u[0]); }; if(off(a,ta)<.4&&off(b,tb)<.4){ ok=true; break; } }   // both roads still straight that far out
      if(!ok) continue;
      const O=[X[0]+a.u[0]*ta-a.u[1]*(wa+r),X[1]+a.u[1]*ta+a.u[0]*(wa+r)], e=Math.min(r*.8,(E[a.l.k]-wa+E[b.l.k]-wb)/2);   // the arc's middle, and the curb's width
      const gut=(E[a.l.k]-wa+E[b.l.k]-wb)/2>.35&&r>.8; const ring=rr=>{ const g0=Math.atan2(-a.u[0],a.u[1]), sw=-(Math.PI-th), m=Math.max(4,Math.ceil(Math.abs(sw)/.16)), P=[back(X[0],X[1])]; for(let z=0;z<=m;z++){ const g=g0+sw*z/m; P.push(back(O[0]+Math.cos(g)*rr,O[1]+Math.sin(g)*rr)); } P.push(P[0]); return [P]; };
      out.push({type:'Feature',properties:{t:0,k},geometry:{type:'Polygon',coordinates:ring(r-e)}},...(gut?[{type:'Feature',properties:{t:3,k},geometry:{type:'Polygon',coordinates:ring(r-.3)}}]:[]),{type:'Feature',properties:{t:1,k},geometry:{type:'Polygon',coordinates:ring(r)}}); list.push({at:back(X[0],X[1]),mid:back(O[0],O[1]),r,th,k:a.l.k+b.l.k,arms:N,kx,x:Math.hypot(X[0]-O[0],X[1]-O[1]),u:[(X[0]-O[0]),(X[1]-O[1])],ua:a.u,ub:b.u,wa,wb}); } }
  C.feats=out; C.list=list; C.n=list.length; C.rs=null; map.getSource(SRC).setData({type:'FeatureCollection',features:out}); C.ms=performance.now()-t0; dirty=true;
  /* something was put down before its corner was known: place those again (they ask clear() below) */
  const inC=(x,y)=>C.near(x/MLNG,y/MLAT).c<0, RS=window.ROADSIDE&&ROADSIDE.state;
  if(RS&&RS.obs&&RS.obs.some(q=>inC(q[0],q[1]))) RS.at=null; if((window.SIGN_PTS||[]).some(q=>inC(q.x,q.y))) YD.ENH.signsDirty=true;
}
/* how far a spot is from the nearest corner's curb (negative: on its asphalt), and which way is off it; game.js roadClear / offRoad ask */
C.near=(lng,lat)=>{ let c=99, dx=0, dy=0; for(const o of C.list){ const y=(lat-o.mid[1])*111320; if(Math.abs(y)>30) continue; const x=(lng-o.mid[0])*o.kx, d=Math.hypot(x,y); if(d>o.x+1||d<.01) continue;
    if((x*o.u[0]+y*o.u[1])/(d*o.x)<Math.sin(o.th/2)) continue; if(o.r-d<c){ c=o.r-d; dx=-x/d; dy=-y/d; } } return {c,dx,dy}; };
/* the sidewalks turn the corner in a curve too: where a sidewalk beside each street (js/enh/roadside.js: the game's or the map's) meets
   the other at a corner, a piece of concrete rounds the inside of it. Each one is measured where it lies; mapped walks already curved are left alone */
function* walks(){
  const RS=ROADSIDE.state, at=RS.at, list=C.list, src=map.getSource('roadside'), fs=src&&src._data&&src._data.features||[], out=[]; if(!list.length){ C.rs=at; return; }
  const [lng0,lat0]=list[0].mid, kx=list[0].kx, G=new Map(), put=(k,s)=>{ let a=G.get(k); if(!a) G.set(k,a=[]); a.push(s); }; let n=0;
  for(const f of fs){ if(++n%400===0) yield; if(!/^m?walk$/.test(f.properties.k)) continue; const P=f.geometry.coordinates.map(q=>[(q[0]-lng0)*kx,(q[1]-lat0)*111320]);
    for(let i=1;i<P.length;i++){ const A=P[i-1], B=P[i], m=Math.ceil(Math.hypot(B[0]-A[0],B[1]-A[1])/8)+1; if(++n%200===0) yield; let last=''; for(let q=0;q<=m;q++){ const k=Math.floor((A[0]+(B[0]-A[0])*q/m)/16)+','+Math.floor((A[1]+(B[1]-A[1])*q/m)/16); if(k!==last) put(last=k,[A,B]); } } }
  const has=(x,y)=>{ const a=Math.floor(x/16), b=Math.floor(y/16); for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++) for(const [A,B] of G.get((a+i)+','+(b+j))||[]) if(segD(x,y,A[0],A[1],B[0],B[1])[0]<.6) return true; return false; };
  n=0; for(const o of list){ if(++n%15===0) yield; const X=[(o.at[0]-lng0)*kx,(o.at[1]-lat0)*111320], a=o.ua, b=o.ub, sn=Math.sin(o.th), cs=Math.cos(o.th), off=(u,s,w)=>{ const x=X[0]+u[0]*15, y=X[1]+u[1]*15, nx=-u[1]*s, ny=u[0]*s; let q=0;      // the walk on that side of a street, 15 m out: metres from its centre line
      const d=w+4; for(const c of [[0,0],[1,0],[0,1],[-1,0],[0,-1]]) for(const [A,B] of G.get((Math.floor((x+nx*d)/16)+c[0])+','+(Math.floor((y+ny*d)/16)+c[1]))||[]){ const ex=B[0]-A[0], ey=B[1]-A[1], l=Math.hypot(ex,ey), den=nx*ey-ny*ex; if(l<.01||Math.abs(ex*u[0]+ey*u[1])<.97*l||Math.abs(den)<1e-6) continue; const h=((A[0]-x)*ey-(A[1]-y)*ex)/den, v=((A[0]-x)*ny-(A[1]-y)*nx)/den; if(v>=-.01&&v<=1.01&&h>w+1&&h<w+9&&(!q||h<q)) q=h; } return q; };
    const oa=off(a,1,o.wa), ob=oa&&off(b,-1,o.wb); if(!ob) continue; const wa=oa+.8, wb=ob+.8, r=Math.max(1.8,o.r-(oa-o.wa+ob-o.wb)/2-.8);
    const T=(p,q)=>[X[0]+a[0]*p-a[1]*q,X[1]+a[1]*p+a[0]*q], e=(wb+wa*cs)/sn, ta=(wb+r+(wa+r)*cs)/sn, tb=(wa+r+(wb+r)*cs)/sn, Ka=T(ta,oa), Kb=[X[0]+b[0]*tb+b[1]*ob,X[1]+b[1]*tb-b[0]*ob], Kc=T((ob+oa*cs)/sn,oa); if(!has(...Ka)||!has(...Kb)||!has(...Kc)) continue;
    const O=T(ta,wa+r), I=T(e-.1,wa-.1), g0=Math.atan2(-a[0],a[1]), sw=-(Math.PI-o.th), back=p=>[lng0+p[0]/kx,lat0+p[1]/111320], P=[back(I)]; for(let z=0;z<=6;z++){ const g=g0+sw*z/6; P.push(back([O[0]+Math.cos(g)*r,O[1]+Math.sin(g)*r])); } P.push(P[0]);
    out.push({type:'Feature',properties:{t:2},geometry:{type:'Polygon',coordinates:[P]}}); }
  if(list!==C.list) return; map.getSource(SRC).setData({type:'FeatureCollection',features:C.feats.concat(out)}); C.rs=at; C.walks=out.length; dirty=true;
}
function segD(x,y,ax,ay,bx,by){ const dx=bx-ax, dy=by-ay, L=dx*dx+dy*dy, t=L?Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/L)):0; return [Math.hypot(ax+t*dx-x,ay+t*dy-y),t]; }
/* the roads' own colours (asphalt or the map's), grain on or off with theirs */
const plain=(v,d)=>typeof v==='string'?v:Array.isArray(v)?[...v].reverse().find(x=>typeof x==='string'&&/^(#|rgb|hsl)/.test(x))||d:d;
function paint(){ if(!map.getLayer('rc-curb')) return; const col=(suf,d)=>['match',['get','k'],'s',plain(map.getPaintProperty(LAY.s+suf,'line-color'),d),'p',plain(map.getPaintProperty(LAY.p+suf,'line-color'),d),plain(map.getPaintProperty(LAY.m+suf,'line-color'),d)];
  safe('corner colours',()=>{ map.setLayoutProperty('rc-gut','visibility',!window.ROADSIDE||ROADSIDE.state.asphalt?'visible':'none'); map.setPaintProperty('rc-asph','fill-color',col('','#6a6c6f')); map.setPaintProperty('rc-curb','fill-color',col('_casing','#9a9a94')); });
  if(map.getLayer('rs-walk')) safe('corner walks',()=>map.setPaintProperty('rc-walk','fill-color',map.getPaintProperty('rs-walk','line-color')));
  const g='tx-asph-road_minor'; if(map.getLayer('rc-grain')&&map.getLayer(g)) safe('corner grain',()=>{ const w=window.ROADWEAR&&ROADWEAR.on&&ROADWEAR.look; map.setPaintProperty('rc-grain','fill-pattern',w?'rw-corner':'tx-asphalt'); map.setPaintProperty('rc-grain','fill-opacity',map.getPaintProperty(g,'line-opacity')); map.setLayoutProperty('rc-grain','visibility',map.getLayoutProperty(g,'visibility')||'visible'); }); }
C.paint=paint;
SCALE.on(()=>{ YD.cancel('street corners'); C.at=null; });          // the roads are resized (js/scale.js)
function layers(){ if(!map.getLayer('road_minor')||map.getSource(SRC)) return !!map.getSource(SRC); map.addSource(SRC,{type:'geojson',data:YD.EMPTY,maxzoom:19,tolerance:.05});
  const before=map.getLayer('road_link')?'road_link':'road_minor', add=(id,t,p)=>map.addLayer({id,type:'fill',source:SRC,minzoom:15,filter:['==',['get','t'],t],paint:Object.assign({'fill-antialias':false},p)},before);
  add('rc-walk',2,{'fill-color':'#b4b3ac'}); add('rc-curb',0,{'fill-color':'#9a9a94'}); add('rc-gut',3,{'fill-color':'#807f79'}); add('rc-asph',1,{'fill-color':'#6a6c6f'}); if(map.hasImage('tx-asphalt')) add('rc-grain',1,{'fill-pattern':'tx-asphalt','fill-opacity':.22}); paint(); return true; }
/* over the sidewalks (buildings.js lifts those after us), under the streets */
function order(){ const L=map.getStyle().layers.map(l=>l.id), top=Math.max(...['rs-walk','rs-wjoint','rs-mwj','rs-fwj','road_path_pedestrian'].map(i=>L.indexOf(i))), me=L.indexOf('rc-walk'), b=L.indexOf('road_link')>=0?'road_link':'road_minor';
  if(me<top||me>L.indexOf(b)) for(const i of IDS) if(map.getLayer(i)) map.moveLayer(i,b); }
let tick=0;
onReady(function corners(){ if(window.SMOOTH&&SMOOTH.on) layers(); });
onTick(500,function cornersTick(){ if(flying()||!(window.SMOOTH&&SMOOTH.on)||!layers()) return; if(++tick%10===1||C.p!==POWER){ C.p=POWER; safe('corner order',order); paint(); }
  const RS=window.ROADSIDE&&ROADSIDE.state; if(C.n&&RS&&RS.at&&RS.at!==C.rs&&!YD.jobs.has('street corners')) job('corner walks',walks);
  const moved=C.at?meters(C.at[1],C.at[0],S.lat,S.lng):1e9; if(moved<Q3(70,60,60)&&C.keys===SMOOTH.keys&&C.q===QL) return; C.at=[S.lng,S.lat]; C.keys=SMOOTH.keys; C.q=QL; job('street corners',build); });
})();
