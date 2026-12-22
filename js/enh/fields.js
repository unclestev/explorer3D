/* Sports fields (owner 2026-12-15: "plot proper football and baseball and soccer fields where they belong at parks and schools...
   and outdoor basketball hoops, if that can be determined"). It can: OpenStreetMap maps them (leisure=pitch with sport=…), read
   from Overpass anywhere in the world. Nothing is invented: a school or park with no mapped pitch gets none.
   - football: 120 x 53 1/3 yd scaled into the mapped area, mown stripes, end zones, yard lines, numbers, goalposts
   - soccer: the mapped area's own size, halfway line, centre circle, both boxes, goals
   - baseball / softball: the home-plate corner read off the mapped fan, grass, dirt infield, bases, mound, foul lines, backstop
   - basketball: court, keys, three-point arcs and hoops (two on a full court, one on a half court; courts side by side when
     the mapped area is wide)
   Paint is one flat `fill` layer (it drapes like the roads); posts, hoops and fences are one fill-extrusion layer.
   window.FIELDS = {list(), reload()} */
(()=>{
'use strict';
const {safe,onReady,onTick}=YD;
const hyp=Math.hypot, EMPTY={type:'FeatureCollection',features:[]};
const RAD=2500, WHITE='#f4f6f0', G1='#4f9440', G2='#5ea54b', DIRT='#b5825a', POLE='#8d949b', YEL='#f2c618';
const SPORTS=/american_football|soccer|baseball|softball|basketball/;
let list=[], at=null, busy=false, retryT=0, paint=[], solid=[], dirty2=false;

/* ---------- a field's own frame: u along it, v across, metres from its middle ---------- */
function frame(lng,lat,ux,uy){ const kx=111320*Math.cos(lat*Math.PI/180), ky=111320;
  const ll=(u,v)=>[+(lng+(u*ux-v*uy)/kx).toFixed(7), +(lat+(u*uy+v*ux)/ky).toFixed(7)];
  return {ll,ang:Math.atan2(uy,ux)}; }
function shape(F,lift){
  const add=(arr,pts,p)=>{ const r=pts.map(q=>F.ll(q[0],q[1])); r.push(r[0]); arr.push({type:'Feature',properties:p,geometry:{type:'Polygon',coordinates:[r]}}); };
  const S={
    poly:(pts,c,o)=>add(paint,pts,{c,o:o+(lift?lift(o):0)}),
    rect:(u0,v0,u1,v1,c,o)=>S.poly([[u0,v0],[u1,v0],[u1,v1],[u0,v1]],c,o),
    line:(a,b,w,c,o)=>{ const L=hyp(b[0]-a[0],b[1]-a[1]); if(L<.01) return; const nx=-(b[1]-a[1])/L*w/2, ny=(b[0]-a[0])/L*w/2; S.poly([[a[0]+nx,a[1]+ny],[b[0]+nx,b[1]+ny],[b[0]-nx,b[1]-ny],[a[0]-nx,a[1]-ny]],c||WHITE,o||6); },
    box:(u0,v0,u1,v1,w,c,o)=>{ S.line([u0,v0],[u1,v0],w,c,o); S.line([u1,v0],[u1,v1],w,c,o); S.line([u1,v1],[u0,v1],w,c,o); S.line([u0,v1],[u0,v0],w,c,o); },
    arc:(cu,cv,r,a0,a1,w,c,o)=>{ const n=Math.max(8,Math.ceil(Math.abs(a1-a0)*r/1.5)); let p=null; for(let i=0;i<=n;i++){ const t=a0+(a1-a0)*i/n, q=[cu+Math.cos(t)*r,cv+Math.sin(t)*r]; if(p) S.line(p,q,w,c,o); p=q; } },
    disc:(cu,cv,r,c,o,n)=>{ const p=[]; for(let i=0;i<(n||20);i++){ const t=i/(n||20)*Math.PI*2; p.push([cu+Math.cos(t)*r,cv+Math.sin(t)*r]); } S.poly(p,c,o); },
    /* upright things: a block from height b to h */
    up:(u0,v0,u1,v1,b,h,c)=>add(solid,[[u0,v0],[u1,v0],[u1,v1],[u0,v1]],{c,b,h}),
    post:(u,v,r,b,h,c)=>S.up(u-r,v-r,u+r,v+r,b,h,c),
    bar:(a,b,w,z0,z1,c)=>{ const L=hyp(b[0]-a[0],b[1]-a[1])||1, nx=-(b[1]-a[1])/L*w/2, ny=(b[0]-a[0])/L*w/2; add(solid,[[a[0]+nx,a[1]+ny],[b[0]+nx,b[1]+ny],[b[0]-nx,b[1]-ny],[a[0]-nx,a[1]-ny]],{c,b:z0,h:z1}); },
    /* an outfield fence: dropped later where a soccer or football field shares the grass */
    fence:(a,b)=>{ for(let i=0;i<4;i++){ const q=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]; S.bar(q(i/4),q((i+1)/4),.12,0,1.3,'#2f5d46'); solid[solid.length-1].properties.fence=1; } } };
  return S; }

/* ---------- the four games ---------- */
const DIG={'0':'111101101101111','1':'010110010010111','2':'111001111100111','3':'111001111001111','4':'101101111001001','5':'111100111001111'};
function football(S,L,W){
  const s=Math.min(L/109.73,W/48.77), l=109.73*s/2, w=48.77*s/2, yd=.9144*s, goal=l-10*yd;
  S.rect(-l-3*s,-w-3*s,l+3*s,w+3*s,G1,1);
  for(let i=0;i<20;i+=2) S.rect(-goal+i*5*yd,-w,-goal+(i+1)*5*yd,w,G2,2);
  for(const e of [-1,1]) S.rect(Math.min(e*goal,e*l),-w,Math.max(e*goal,e*l),w,'#2f5f8f',3);
  S.box(-l,-w,l,w,.3*s);
  for(let i=0;i<=20;i++){ const u=-goal+i*5*yd; S.line([u,-w],[u,w],(i===0||i===20)?.3:.14); }
  for(let i=1;i<100;i++){ if(i%5===0) continue; const u=-goal+i*yd; for(const v of [-w/3.3,w/3.3,-w+.6,w-.6]) S.line([u,v-.3*s],[u,v+.3*s],.1); }
  const px=.4*s;                                                             /* the yard numbers, 10 to 50 and back, read from each sideline */
  for(let i=2;i<=18;i+=2){ const u=-goal+i*5*yd, txt=String((i<=10?i:20-i)*5);
    for(const side of [-1,1]) for(let k=0;k<2;k++){ const g=DIG[txt[k]]; if(!g) continue;
      for(let row=0;row<5;row++) for(let col=0;col<3;col++){ if(g[row*3+col]!=='1') continue; const x=((k===0?-4:1)+col)*px, y=(2.5-row)*px, cu=u-side*(x+px/2), cv=side*(w*.66)-side*(y-px/2); S.rect(cu-px/2,cv-px/2,cu+px/2,cv+px/2,WHITE,7); } } }
  for(const e of [-1,1]){ const u=e*(l+.2), hw=2.82*Math.max(.75,s), p=.11;                /* goalposts on the end lines */
    S.post(u+e*1.2,0,.14,0,3.05,YEL); S.bar([u,0],[u+e*1.2,0],.18,2.92,3.1,YEL); S.bar([u,-hw],[u,hw],.16,2.98,3.14,YEL);
    for(const v of [-hw,hw]) S.post(u,v,p,3.05,3.05+9*Math.max(.7,s),YEL); } }
function soccer(S,L,W){
  const l=L/2-1, w=W/2-1, k=Math.min(1,W/68);
  S.rect(-L/2,-W/2,L/2,W/2,G1,1);
  const n=Math.max(6,Math.round(L/9)); for(let i=0;i<n;i+=2) S.rect(-l+i*2*l/n,-w,-l+(i+1)*2*l/n,w,G2,2);
  S.box(-l,-w,l,w,.14); S.line([0,-w],[0,w],.14); S.arc(0,0,Math.min(9.15*k,w*.45),0,Math.PI*2,.14); S.disc(0,0,.25,WHITE,7,8);
  const gw=Math.max(3.6,Math.min(7.32,W*.12))/2, gh=gw>3?2.44:2;
  for(const e of [-1,1]){
    S.box(e*l,-20.16*k,e*(l-16.5*k),20.16*k,.14); S.box(e*l,-9.16*k,e*(l-5.5*k),9.16*k,.14); S.disc(e*(l-11*k),0,.2,WHITE,7,8);
    for(const v of [-gw,gw]){ S.post(e*l,v,.08,0,gh,WHITE); S.post(e*(l+1.4),v,.05,0,gh*.7,'#c9ced3'); S.bar([e*l,v],[e*(l+1.4),v],.05,gh*.7,gh*.75,'#c9ced3'); }
    S.bar([e*l,-gw],[e*l,gw],.14,gh,gh+.12,WHITE); S.bar([e*(l+1.4),-gw],[e*(l+1.4),gw],.05,gh*.7,gh*.75,'#c9ced3');
    for(let v=-gw+.6;v<gw-.3;v+=.6) S.post(e*(l+1.4),v,.02,0,gh*.7,'#c9ced3'); } }
/* u runs from home plate to second base: the foul lines are at 45 degrees either side */
function diamond(S,R,soft){
  const base=soft?18.3:Math.max(18.3,Math.min(27.4,R*.32)), c=Math.SQRT1_2, P=(r,a)=>[r*Math.cos(a),r*Math.sin(a)];
  const fan=(r,col,o,back)=>{ const pts=[[-(back||0),0]]; for(let i=0;i<=16;i++) pts.push(P(r,-Math.PI/4+Math.PI/2*i/16)); S.poly(pts,col,o); };
  fan(R,DIRT,1,3); fan(R-3.5,G1,2);
  const md=base*.707, rin=base*1.06; { const pts=[[0,0]]; const t0=Math.PI/4; pts.push(P(base*1.35,-t0)); for(let i=0;i<=14;i++){ const a=-Math.PI/2+Math.PI*i/14; pts.push([md+rin*Math.cos(a),rin*Math.sin(a)]); } pts.push(P(base*1.35,t0)); S.poly(pts,DIRT,3); }
  const b1=[base*c,-base*c], b2=[base*1.414,0], b3=[base*c,base*c], k=1.6;
  if(!soft) S.poly([[k*1.4,0],[b1[0],b1[1]+k],[b2[0]-k*1.4,0],[b3[0],b3[1]-k]],G2,4);
  S.disc(0,0,4,DIRT,4); S.disc(md,0,soft?2.4:2.7,DIRT,5); S.line([md,-.3],[md,.3],.18);
  for(const a of [-Math.PI/4,Math.PI/4]) S.line([0,0],P(R,a),.12);
  for(const b of [b1,b2,b3]) S.poly([[b[0]-.3,b[1]],[b[0],b[1]-.3],[b[0]+.3,b[1]],[b[0],b[1]+.3]],WHITE,7);
  S.poly([[-.25,-.22],[.05,-.22],[.3,0],[.05,.22],[-.25,.22]],WHITE,7);
  for(const s of [-1,1]) S.box(-.9,s*.45,.9,s*1.65,.08);
  /* the backstop behind home, and a low outfield fence */
  const br=Math.max(5,base*.35), N=8; let prev=null;
  for(let i=0;i<=N;i++){ const a=Math.PI*.62+Math.PI*.76*i/N, q=P(br,a); S.post(q[0],q[1],.07,0,5,POLE); if(prev) for(const z of [.9,2,3.1,4.2,4.9]) S.bar(prev,q,.05,z,z+.07,POLE); if(prev) S.bar(prev,q,.08,0,.45,'#2f5d46'); prev=q; }
  prev=null; const nf=Math.max(12,Math.round(R/4));
  for(let i=0;i<=nf;i++){ const q=P(R,-Math.PI/4+Math.PI/2*i/nf); if(prev) S.fence(prev,q); prev=q; }
  for(const a of [-Math.PI/4,Math.PI/4]){ const q=P(R,a); S.post(q[0],q[1],.09,0,6,YEL); } }
/* one hoop at u=end facing back toward the middle (e: +1 / -1 = which end) */
function hoop(S,u,v,e){
  S.post(u+e*.7,v,.09,0,3.3,POLE); S.bar([u+e*.7,v],[u-e*.3,v],.12,3.1,3.25,POLE);
  S.up(u-e*.3-.04,v-.9,u-e*.3+.04,v+.9,2.95,4,'#eef1f4'); S.up(u-e*.3-.06,v-.3,u-e*.3+.06,v+.3,3.05,3.1,'#d9541a');
  const r=.23, c=u-e*.62; for(let i=0;i<8;i++){ const a=i*Math.PI/4, b=(i+1)*Math.PI/4; S.bar([c+Math.cos(a)*r,v+Math.sin(a)*r],[c+Math.cos(b)*r,v+Math.sin(b)*r],.05,3.02,3.07,'#e8571a'); } }
function halfMarks(S,u,e,v,cw,len){                      /* the markings at the end at u, court running toward -e */
  const hw=Math.min(2.45,cw*.22), ft=Math.min(5.8,len*.75), hx=u-e*1.6, r=Math.min(6,cw/2-.5,len-2.2);
  S.rect(Math.min(u,u-e*ft),v-hw,Math.max(u,u-e*ft),v+hw,'#a8483c',3); S.box(Math.min(u,u-e*ft),v-hw,Math.max(u,u-e*ft),v+hw,.1);
  S.arc(u-e*ft,v,Math.min(1.8,hw),e>0?Math.PI/2:-Math.PI/2,e>0?Math.PI*1.5:Math.PI/2,.1);
  if(r>2.5){ S.line([u,v-r],[hx,v-r],.1); S.line([u,v+r],[hx,v+r],.1); S.arc(hx,v,r,e>0?Math.PI/2:-Math.PI/2,e>0?Math.PI*1.5:Math.PI/2,.1); }
  hoop(S,u,v,e); }
function basketball(S,L,W,hoops){
  const full=L>=18&&W>=9&&hoops!==1, n=full?Math.max(1,Math.floor((W+1)/16.5)):Math.max(1,Math.min(3,Math.floor(W/12)));
  S.rect(-L/2,-W/2,L/2,W/2,'#5b6370',1);
  const cw=Math.min(15.24,W/n-1), cl=Math.min(28.65,L-(full?2:1));
  for(let i=0;i<n;i++){ const v=-W/2+(i+.5)*W/n;
    S.rect(-cl/2,v-cw/2,cl/2,v+cw/2,'#3f6f8f',2); S.box(-cl/2,v-cw/2,cl/2,v+cw/2,.1);
    if(full){ S.line([0,v-cw/2],[0,v+cw/2],.1); S.arc(0,v,1.8,0,Math.PI*2,.1); halfMarks(S,cl/2,1,v,cw,cl/2); halfMarks(S,-cl/2,-1,v,cw,cl/2); }
    else halfMarks(S,cl/2,1,v,cw,cl); } }

/* ---------- reading the map ---------- */
const hull=P=>{ const s=P.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]), cr=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]), half=l=>{ const h=[]; for(const p of l){ while(h.length>1&&cr(h[h.length-2],h[h.length-1],p)<=0) h.pop(); h.push(p); } h.pop(); return h; }; return half(s).concat(half(s.reverse())); };
function box(P){ const H=hull(P); let best=null;                              /* the smallest rectangle round it; u = its long side */
  for(let i=0;i<H.length;i++){ const a=H[i], b=H[(i+1)%H.length], L=hyp(b[0]-a[0],b[1]-a[1]); if(L<.5) continue; let ux=(b[0]-a[0])/L, uy=(b[1]-a[1])/L;
    let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9; for(const q of H){ const u=q[0]*ux+q[1]*uy, v=-q[0]*uy+q[1]*ux; u0=Math.min(u0,u); u1=Math.max(u1,u); v0=Math.min(v0,v); v1=Math.max(v1,v); }
    const A=(u1-u0)*(v1-v0); if(!best||A<best.A){ const cu=(u0+u1)/2, cv=(v0+v1)/2; best={A,ux,uy,x:cu*ux-cv*uy,y:cu*uy+cv*ux,L:u1-u0,W:v1-v0}; } }
  if(best&&best.W>best.L){ const {ux,uy,L,W}=best; best.ux=-uy; best.uy=ux; best.L=W; best.W=L; }
  return best; }
/* where home plate is on a mapped baseball fan: the corner the rest of the outline sits within about 90 degrees of */
function homeCorner(P){ let best=null;
  for(let i=0;i<P.length;i++){ const h=P[i]; const A=[]; let R=0; for(const q of P){ const d=hyp(q[0]-h[0],q[1]-h[1]); if(d<6) continue; A.push(Math.atan2(q[1]-h[1],q[0]-h[0])); R=Math.max(R,d); }
    if(A.length<2) continue; A.sort((a,b)=>a-b); let gap=A[0]+Math.PI*2-A[A.length-1], after=0; for(let k=1;k<A.length;k++) if(A[k]-A[k-1]>gap){ gap=A[k]-A[k-1]; after=k; }
    const span=Math.PI*2-gap, mid=A[after]+span/2; if(span<1.2||span>2.15) continue;
    const off=Math.abs(Math.atan2(Math.sin(mid-.5),Math.cos(mid-.5))), sc=Math.abs(span-Math.PI/2)+off*.12;   /* a square field: the usual one faces east-north-east */
    if(!best||sc<best.sc) best={sc,h,mid,R}; }
  return best; }
function draw(e){
  const tags=e.tags||{}, sport=tags.sport||''; if(!SPORTS.test(sport)||tags.indoor==='yes'||tags.building) return;
  const kind=/american_football/.test(sport)?'football':/soccer/.test(sport)?'soccer':/baseball|softball/.test(sport)?'ball':'hoops', soft=/softball/.test(sport);
  const g=e.geometry||(e.type==='node'?null:undefined); if(g===undefined) return;
  const lat0=g?g[0].lat:e.lat, lng0=g?g[0].lon:e.lon, kx=111320*Math.cos(lat0*Math.PI/180), ky=111320;
  const P=g?g.map(q=>[(q.lon-lng0)*kx,(q.lat-lat0)*ky]):null;
  if(P&&P.length>2&&hyp(P[0][0]-P[P.length-1][0],P[0][1]-P[P.length-1][1])<.1) P.pop();
  const sh=(x,y,ux,uy)=>shape(frame(lng0+x/kx,lat0+y/ky,ux,uy),kind==='ball'?o=>o>=3?20:0:kind==='hoops'?null:()=>10);
  if(kind==='ball'){
    let h=[0,0], a=Math.PI/4, R=soft?55:70;
    const hc=P&&P.length>=3?homeCorner(P):null;
    if(hc){ h=hc.h; a=hc.mid; R=hc.R; }
    else if(P&&P.length>=3){ const b=box(P); if(!b) return; R=Math.min(b.L,b.W)*.85; h=[b.x-Math.cos(a)*R*.5,b.y-Math.sin(a)*R*.5]; }
    else h=[-Math.cos(a)*R*.45,-Math.sin(a)*R*.45];
    if(R<15) return; diamond(sh(h[0],h[1],Math.cos(a),Math.sin(a)),Math.min(130,R),soft||R<55); return; }
  const b=P&&P.length>=3?box(P):null;
  if(!b){ if(kind==='hoops') basketball(sh(0,0,0,1),11,11,1); return; }   /* a single mapped point: only a hoop is small enough to place from it */
  if(b.L<8||b.W<5) return;
  const S=sh(b.x,b.y,b.ux,b.uy);
  if(kind==='football') football(S,b.L,b.W);
  else if(kind==='soccer') soccer(S,b.L,b.W);
  else basketball(S,b.L,b.W,+tags.hoops||0); }

function inRing(r,x,y){ let c=false; for(let i=0,j=r.length-1;i<r.length;j=i++){ const a=r[i],b=r[j]; if((a.lat>y)!==(b.lat>y)&&x<(b.lon-a.lon)*(y-a.lat)/(b.lat-a.lat)+a.lon) c=!c; } return c; }
function build(els){ paint=[]; solid=[]; list=els; for(const e of els) safe('field',()=>draw(e));
  const R=els.filter(e=>e.geometry&&/soccer|american_football/.test((e.tags||{}).sport||''));
  solid=solid.filter(f=>{ if(!f.properties.fence) return true; const g=f.geometry.coordinates[0], x=(g[0][0]+g[2][0])/2, y=(g[0][1]+g[2][1])/2; return !R.some(e=>inRing(e.geometry,x,y)); });
  dirty2=true; put(); }
/* above the ground textures and driveway lines, under the streets (the same place as buildings.js drive pads) */
function put(){
  if(typeof map==='undefined'||!styleReady) return;
  if(!map.getSource('fld')){
    const L=map.getStyle().layers; let k=-1; L.forEach((l,n)=>{ if(/^(tx-asph-)?road_service_track$|^rw-skin/.test(l.id)) k=n; });
    const first=L.findIndex(l=>l.source==='roads-smooth'||(l.type==='line'&&l['source-layer']==='transportation'));
    const before=k>=0&&L[k+1]?L[k+1].id:first>=0?L[first].id:undefined;
    map.addSource('fld',{type:'geojson',data:EMPTY,maxzoom:20,tolerance:0,buffer:8});
    map.addSource('fldu',{type:'geojson',data:EMPTY,maxzoom:20,tolerance:0,buffer:8});
    map.addLayer({id:'fld-paint',type:'fill',source:'fld',minzoom:13,layout:{'fill-sort-key':['get','o']},paint:{'fill-color':['get','c'],'fill-antialias':false}},before);
    map.addLayer({id:'fld-up',type:'fill-extrusion',source:'fldu',minzoom:15,paint:{'fill-extrusion-color':['get','c'],'fill-extrusion-base':['get','b'],'fill-extrusion-height':['get','h'],'fill-extrusion-vertical-gradient':false}},map.getLayer('hn-big')?'hn-big':undefined);
    dirty2=true; }
  if(dirty2){ map.getSource('fld').setData({type:'FeatureCollection',features:paint}); map.getSource('fldu').setData({type:'FeatureCollection',features:solid}); dirty2=false; if(typeof dirty!=='undefined') dirty=true; } }

function load(){ if(busy||typeof ovFetch!=='function'||typeof S==='undefined'||Date.now()<retryT) return;
  const cell=S.lat.toFixed(2)+','+S.lng.toFixed(2), ck='ydFld1:'+cell; at=[S.lat,S.lng];
  let cached=null; try{ cached=JSON.parse(localStorage.getItem(ck)||'null'); }catch(e){}
  if(cached){ build(cached); return; }
  busy=true;
  const q=`[out:json][timeout:25];(way[leisure=pitch][sport~"american_football|soccer|baseball|softball|basketball"](around:${RAD},${S.lat},${S.lng});node[leisure=pitch][sport~"baseball|softball|basketball"](around:${RAD},${S.lat},${S.lng}););out tags geom qt;`;
  ovFetch(q).then(j=>{ const els=(j.elements||[]).map(e=>({type:e.type,lat:e.lat,lon:e.lon,tags:e.tags,geometry:e.geometry}));
      try{ const old=Object.keys(localStorage).filter(k=>k.startsWith('ydFld1:')); if(old.length>8) old.forEach(k=>localStorage.removeItem(k)); localStorage.setItem(ck,JSON.stringify(els)); }catch(e){} build(els); })
    .catch(e=>{ console.warn('[fields]',e&&e.message||e); at=null; retryT=Date.now()+60000; })
    .finally(()=>{ busy=false; }); }

window.FIELDS={list:()=>list,reload:()=>{ at=null; retryT=0; load(); }};
onReady(function fields(){ setTimeout(load,4000); });
onTick(4000,function fieldTick(){ if(!styleReady) return; if(!at||hyp((S.lat-at[0])*111320,(S.lng-at[1])*111320*Math.cos(S.lat*Math.PI/180))>1200) safe('fields load',load); else put(); });
})();
