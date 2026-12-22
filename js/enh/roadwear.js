/* Worn roads (owner 2026-12-22: "is there anything we can do to make the roads look more realistic?"). Two parts, both flat map layers, so they
   follow the hills and go under snow like the roads themselves:
   1. A picture of a strip of road for each kind of street, laid over its colour by the tx-asph-* layers (textures.js). The map stretches a
      line pattern across the whole width of a road and repeats it along the road at the same scale, so one picture holds the grain, the two
      smooth tracks the tyres wear in each lane and the oil strip between them. Nothing in it may stand out, or you would see it come round
      again every 32 m or so, and nothing may mark the road's edge, or it draws a line across every junction.
   2. The things that do stand out, placed one by one near you: tar-sealed cracks, patches, manhole covers, dirt along the edges (it stops at junctions), and white edge lines on the bigger
      roads (source `road-wear`, layers rw-*). Where they lie comes from the ground position alone, so a crack is always in the same place.
      Side streets have the most, highways the least. The map doesn't know where real ones are.
   Not on Graphics Low, nor with ⚙️ Asphalt roads off. Off with localStorage ydRoadWear=0. window.ROADWEAR = {on, look, n, ms, apply(asphalt)} */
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
const LONG=512, TALL=128;                                         // each map tile keeps its own copy: twice this size took 77 MB
function strip(k,seed){
  const pm=TALL/k.w, D=new Float32Array(LONG*TALL);   // lighter (+) or darker (-)
  /* smooth noise that meets itself at the ends: n cells along, m across */
  const noise=(n,m,s)=>(x,y)=>{ const u=x/LONG*n, v=y/TALL*m, i=Math.floor(u), j=Math.floor(v), a=u-i, b=v-j, f=a*a*(3-2*a), g=b*b*(3-2*b), h=(p,q)=>hash((p%n+n)%n,q,s); return (h(i,j)*(1-f)+h(i+1,j)*f)*(1-g)+(h(i,j+1)*(1-f)+h(i+1,j+1)*f)*g-.5; };
  const big=noise(9,3,seed), mid=noise(40,11,seed+1), fine=noise(256,64,seed+2), wob=noise(7,1,seed+3), drip=noise(60,20,seed+5);
  const bell=(d,s)=>Math.exp(-d*d/(2*s*s));
  for(let x=0;x<LONG;x++){ const wander=wob(x,0)*.35;
    for(let y=0;y<TALL;y++){ const i=y*LONG+x, m=(y+.5)/pm-k.w/2, am=Math.abs(m);
      let d=big(x,y)*.13*k.wear+mid(x,y)*.10+fine(x,y)*.13+(hash(x,y,seed+6)-.5)*.17;     // blotches, then stones
      for(const t of k.tracks) d-=.11*bell(am-t+wander*Math.sign(m),.24);           // polished and rubbered
      for(const o of k.oil) d-=.10*bell(am-o+wander*Math.sign(m),.3)*(.75+1.6*Math.max(-.4,drip(x,y)));
      if(k.tracks.length) d+=.05*k.wear*bell(am,.45);                                // the untouched crown
      if(k.seam){ const q=Math.abs(m+wob(x,0)*.05); if(q<.045) d-=.13*(drip(x,y)>-.2?1:.3); }
      D[i]=d; } }
  const c=document.createElement('canvas'); c.width=LONG; c.height=TALL; const g=c.getContext('2d'), im=g.createImageData(LONG,TALL), o=im.data;
  for(let i=0;i<D.length;i++){ const d=D[i]+.045, j=i*4, v=d>0?196:8; o[j]=o[j+1]=v; o[j+2]=v-4; o[j+3]=255*Math.min(.6,Math.abs(d)); }   // +.045: sun-bleached a little, as the old grain did
  return im;
}
/* painted lines: chipped and scuffed */
function paint(rgb,seed){ const W=512, H=16, d=new Uint8ClampedArray(W*H*4); for(let x=0;x<W;x++) for(let y=0;y<H;y++){ const i=(y*W+x)*4, p=hash(x>>4,y>>2,seed), q=hash(x>>2,y>>1,seed+1), e=y<1||y>H-2;
    const a=p<.025?.4:q<.07?.55:.9-.16*hash(x>>5,3,seed); d[i]=rgb[0]; d[i+1]=rgb[1]; d[i+2]=rgb[2]; d[i+3]=255*a*(e?.7:1); } return new ImageData(d,W,H); }

/* ---------- 2. what stands out, near you ---------- */
const HALF={minor:4,tertiary:5,secondary:5,primary:6,trunk:6,motorway:7};
const LOTS={minor:1,tertiary:.7,secondary:.55,primary:.4,trunk:.35,motorway:.2};   // how many cracks and patches
const EDGE={secondary:4.55,primary:5.4,trunk:5.4,motorway:6.2};                    // white edge line, metres from the centre
function* build(){
  const src=map.getSource('roads-smooth'), fs=src&&src._data&&src._data.features; if(!fs||!map.getSource(SRC)){ RW.at=null; return; }
  const t0=performance.now(), lng0=S.lng, lat0=S.lat, kx=111320*Math.cos(lat0*Math.PI/180), ky=111320, R=Q3(0,150,230), out=[], J=(window.CORNERS&&CORNERS.list||[]).map(o=>[(o.at[0]-lng0)*kx,(o.at[1]-lat0)*ky,o.x]);
  const back=(x,y)=>[lng0+x/kx,lat0+y/ky], put=(t,type,c,p)=>out.push({type:'Feature',properties:Object.assign({t},p),geometry:{type,coordinates:c}});
  const CX=1.2e-4, CY=9e-5; let n=0;                                               // about 10 m squares of ground, one chance each
  for(const f of fs){ if(++n%200===0) yield; const p=f.properties||{}, half=HALF[p.class]; if(!half||p.brunnel==='tunnel'||+p.ramp===1) continue;
    const c=f.geometry.coordinates; if(f.geometry.type!=='LineString') continue;
    const lots=LOTS[p.class], one=!!+p.oneway, eo=p.brunnel==='bridge'?0:EDGE[p.class];
    let run=[], cell='', walk=[];                                                  // run: the stretch of road edge being drawn; walk: samples in this square
    const endRun=()=>{ if(run.length>1) for(const s of [1,-1]){ const side=o=>run.map(q=>back(q[0]+q[3]*o*s,q[1]-q[2]*o*s)); put('dust','LineString',side(half-.22)); if(eo) put('edge','LineString',side(eo),{y:one&&s<0?1:0}); } run=[]; };
    const flush=()=>{ if(walk.length>3&&p.brunnel!=='bridge') place(walk,half,lots,p.class); walk=[]; };
    for(let i=1;i<c.length;i++){ const ax=(c[i-1][0]-lng0)*kx, ay=(c[i-1][1]-lat0)*ky, bx=(c[i][0]-lng0)*kx, by=(c[i][1]-lat0)*ky, L=Math.hypot(bx-ax,by-ay); if(L<.05) continue;
      if(Math.min(ax,bx)>R||Math.max(ax,bx)<-R||Math.min(ay,by)>R||Math.max(ay,by)<-R){ endRun(); flush(); continue; }
      const ux=(bx-ax)/L, uy=(by-ay)/L, m=Math.max(1,Math.round(L));
      for(let q=0;q<=m;q++){ if(++n%4000===0) yield; const x=ax+(bx-ax)*q/m, y=ay+(by-ay)*q/m; if(Math.hypot(x,y)>R){ endRun(); flush(); continue; }
        let near=false; for(const o of J){ const dx=x-o[0], dy=y-o[1], r=o[2]; if(Math.abs(dx)<r&&Math.abs(dy)<r&&dx*dx+dy*dy<r*r){ near=true; break; } }
        if(near){ endRun(); flush(); continue; }                                   // nothing across a junction
        const e=run[run.length-1]; if(!e||q===m||Math.hypot(x-e[0],y-e[1])>4) run.push([x,y,ux,uy]);
        const g0=Math.floor((lng0+x/kx)/CX), g1=Math.floor((lat0+y/ky)/CY), g=g0+','+g1; if(g!==cell){ flush(); cell=g; } walk.push([x,y,ux,uy,g0,g1]); } }
    endRun(); flush(); }
  function place(w,half,lots,cls){ const [x,y,ux,uy,a,b]=w[w.length>>1]; lots*=.35+1.1*hash(Math.floor(a/45),Math.floor(b/45),9);   // some neighbourhoods were repaved lately (about 450 m squares)
    const r=k=>hash(a,b,k), W=half-.35, at=(s,o)=>back(x+ux*s+uy*o,y+uy*s-ux*o), roll=r(1),
      drift=(k,q)=>{ const i=Math.floor(q), f=q-i, g=f*f*(3-2*f); return hash(a,b,k+i)*(1-g)+hash(a,b,k+i+1)*g-.5; };   // wanders smoothly, -.5 to .5
    if(r(2)<.62*lots){ const P=[], slant=(r(3)-.5)*1.6, full=r(4)<.55, lo=full?-W:(r(5)<.5?-W:0), hi=full?W:lo+W; let j=0;     // a crack across the road, sealed with tar
      for(let o=lo;o<=hi+.01;o+=.45) P.push(at(slant*o/half+(hash(a,b,20+j)-.5)*.13+drift(60,j++/3)*.8,Math.min(o,hi))); put('crack','LineString',P,{w:.035+.035*r(6)}); }
    if(r(7)<.36*lots){ const o0=(r(8)-.5)*1.5*W, len=3+5*r(9), P=[]; let j=0; for(let s=-len/2;s<=len/2;s+=.4) P.push(at(s,Math.max(-W,Math.min(W,o0+(hash(a,b,100+j)-.5)*.07+drift(140,j++/5)*.7)))); put('crack','LineString',P,{w:.03+.035*r(10)}); }
    if(roll<.12*lots){ const l=1+2.6*r(11), wd=.6+1.1*r(12), o=(r(13)-.5)*2*(W-wd), dark=r(14)<.65?1:0, Q=[at(-l,o-wd),at(l,o-wd),at(l,o+wd),at(-l,o+wd)]; Q.push(Q[0]); put('patch','Polygon',[Q],{d:dark}); }   // a patch, newer (black) or older (grey)
    else if(cls==='minor'?roll>.94:cls==='tertiary'&&roll>.96){ const o=(r(15)<.5?-1:1)*half*.42, P=[]; for(let q=0;q<=20;q++) P.push(at(Math.cos(q*Math.PI/10)*.36,o+Math.sin(q*Math.PI/10)*.36)); put('hole','Polygon',[P]); } }
  map.getSource(SRC).setData({type:'FeatureCollection',features:out}); RW.n=out.length; RW.ms=performance.now()-t0; dirty=true;
}

function layers(){
  const IM={minor:0,second:0,main:0,motor:0,link:0,service:0}; let s=300;
  for(const k in IM) map.addImage('rw-'+k,strip(KINDS[k],s+=10),{pixelRatio:1});
  map.addImage('rw-yellow',paint([222,176,52],41)); map.addImage('rw-white',paint([222,223,218],42));
  for(const id of ['mk-dy-l','mk-dy-r']) if(map.getLayer(id)) safe('worn paint',()=>map.setPaintProperty(id,'line-pattern','rw-yellow'));
  if(map.getLayer('mk-cy')) safe('worn paint',()=>{ map.setPaintProperty('mk-cy','line-color','#dcae34'); map.setPaintProperty('mk-cy','line-opacity',.85); });
  if(map.getLayer('mk-lane')) safe('worn paint',()=>{ map.setPaintProperty('mk-lane','line-color','#dedfda'); map.setPaintProperty('mk-lane','line-opacity',.85); });
  map.addSource(SRC,{type:'geojson',data:YD.EMPTY,maxzoom:18,tolerance:.02,buffer:32});
  const before=map.getLayer('mk-dy-l')?'mk-dy-l':map.getLayer('building')?'building':undefined, is=t=>['==',['get','t'],t];
  const add=l=>map.addLayer(Object.assign({source:SRC,minzoom:16},l),before);
  add({id:'rw-dust',type:'line',filter:is('dust'),layout:{'line-join':'round'},paint:{'line-color':'#8b8374','line-opacity':.34,'line-width':mz(.95),'line-blur':mz(.6)}});
  add({id:'rw-patch',type:'fill',filter:is('patch'),paint:{'fill-color':['case',['==',['get','d'],1],'#17181a','#8a8a85'],'fill-opacity':['case',['==',['get','d'],1],.42,.26]}});
  add({id:'rw-patch-rim',type:'line',filter:is('patch'),paint:{'line-color':'#111214','line-opacity':.5,'line-width':mz(.05)}});
  add({id:'rw-crack',type:'line',filter:is('crack'),layout:{'line-join':'round','line-cap':'round'},paint:{'line-color':'#131416','line-opacity':.72,'line-width':YD.mzE(['get','w'])}});
  add({id:'rw-hole',type:'fill',filter:is('hole'),paint:{'fill-color':'#2a2826','fill-opacity':.9}});
  add({id:'rw-hole-rim',type:'line',filter:is('hole'),paint:{'line-color':'#85817a','line-opacity':.75,'line-width':mz(.06)}});
  add({id:'rw-edge',type:'line',filter:is('edge'),layout:{'line-join':'round'},paint:{'line-pattern':['match',['get','y'],1,'rw-yellow','rw-white'],'line-width':mz(.13,.6)}});
  RW.ids=['rw-dust','rw-patch','rw-patch-rim','rw-crack','rw-hole','rw-hole-rim','rw-edge'];
  RW.on=true; if(window.ROADSIDE&&ROADSIDE.paint) ROADSIDE.paint(); else RW.apply(true);          // paint -> apply
}
/* called by ⚙️ Asphalt roads (js/enh/roadside.js): off = the map's own pale roads with the plain grain, as before */
RW.apply=v=>{ RW.look=v; for(const l of map.getStyle().layers) if(/^tx-asph-/.test(l.id)) safe('road strip',()=>map.setPaintProperty(l.id,'line-pattern',v?'rw-'+kindOf(l.id):'tx-asphalt'));
  for(const id of RW.ids) safe('road wear',()=>map.setLayoutProperty(id,'visibility',v?'visible':'none')); };
SCALE.on(()=>{ YD.cancel('road wear'); RW.at=null; });
onReady(function roadWear(){ if(window.SMOOTH&&SMOOTH.on) layers(); });
onTick(600,function roadWearTick(){ if(!RW.on||flying()) return;
  if(RW.q!==QL){ RW.q=QL; RW.at=null; if(QL===0){ YD.cancel('road wear'); map.getSource(SRC).setData(YD.EMPTY); RW.n=0; } } if(QL===0) return;
  const list=window.CORNERS&&CORNERS.list, moved=RW.at?meters(RW.at[1],RW.at[0],S.lat,S.lng):1e9; if(moved<50&&RW.keys===SMOOTH.keys&&RW.list===list) return;
  RW.at=[S.lng,S.lat]; RW.keys=SMOOTH.keys; RW.list=list; job('road wear',build,true); });
})();
