/* Roadside detail near the car and asphalt-coloured roads (owner 2026-11-20: "I'm seeing very little road in front of me…
   partially because there is nothing on the side of the roads… add features near the car… a change that can be toggled
   that changes the roads to look more like a road (dark/black) vs the map tile colors").

   Roadside: built from the road centre lines (game.js roadGeo) within a few hundred metres of the car, rebuilt every
   ~80 m driven, drawn as real-size 3D map shapes (fill-extrusions), so buildings in front hide them properly:
     - out of town (no building within ~45 m): wooden utility poles with a cross-arm on one side of the road every
       ~48 m, wires between them, and now and then a tree a few metres back from the road;
     - in town: street lights (arm over the road, lamp lit after dark), sidewalks along both sides, a mailbox at the
       curb in front of each house on residential streets, fire hydrants now and then.
   Placement is a best guess from the map (it doesn't know where real poles stand); positions are measured along each
   road line from its own start, so they stay put between rebuilds. Nothing is placed on another road, in a building
   or right at an intersection. Fewer and closer on Low graphics.

   Asphalt roads (⚙️ Asphalt roads, ydAsphalt, on by default): every road dark grey asphalt by class with concrete-grey
   edges (curbs / shoulders) instead of the map's white/yellow/orange; the asphalt grain overlay is toned down to match.
   Off = the map's own colours, exactly as before. */
(()=>{
'use strict';
const {onReady,onTick,safe,mz}=YD;
const LSg=(k,d)=>{ try{ const v=localStorage.getItem(k); return v==null?d:v; }catch(e){ return d; } };
const RS={asphalt:LSg('ydAsphalt','1')!=='0', at:null, geoT:0, n:0, k:-1, orig:{}};
const hash=(a,b)=>{ let h=Math.imul((a*73856093)^(b*19349663),0x5bd1e995); h^=h>>>13; h=Math.imul(h,0x5bd1e995); return ((h^(h>>>15))>>>0)/4294967296; };
const strHash=s=>{ let h=2166136261; for(let i=0;i<(s||'').length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,16777619); } return (h>>>0)/4294967296; };

/* ---------- asphalt colours ---------- */
const ROADRE=/^(road|bridge)_/, SKIP=/rail|hatching|transit|arrow|path|pedestrian|area|pier|ferry/;
/* road_service_track is the style's layer for service roads (parking aisles, driveways, alleys) AND farm tracks: it gets the asphalt colour
   for service roads only, so lots and driveways read like the streets (they were left the map's white) */
function roadLayers(){ return map.getStyle().layers.filter(l=>(l['source-layer']==='transportation'||l.source==='roads-smooth')&&l.type==='line'&&ROADRE.test(l.id)&&!SKIP.test(l.id)&&(!/track/.test(l.id)||/service_track/.test(l.id))); }
function asphaltColour(id){ if(/_casing$/.test(id)) return /motorway|trunk/.test(id)&&!/^road_trunk/.test(id)?'#8a8b86':'#a8a79f';   // concrete shoulder / curb
  return /motorway/.test(id)?'#606265':/trunk|primary/.test(id)?'#646669':/secondary|tertiary/.test(id)?'#67696c':'#6a6c6f'; }   /* a clear gray (owner 2026-12-28); '#6a6c6f' is also the lots' and corners': roadwear.js lotPic, textures.js, corners.js */
function applyAsphalt(){ if(!map.isStyleLoaded||!map.getStyle()) return;
  for(const l of roadLayers()){ const id=l.id;
    if(!(id in RS.orig)) RS.orig[id]=map.getPaintProperty(id,'line-color');
    safe('asphalt',()=>map.setPaintProperty(id,'line-color',RS.asphalt?(/track/.test(id)?['match',['get','class'],'track',RS.orig[id],asphaltColour(id)]:asphaltColour(id)):RS.orig[id])); }
  for(const l of map.getStyle().layers) if(/^tx-asph-/.test(l.id)) safe('asphalt grain',()=>map.setPaintProperty(l.id,'line-opacity',RS.asphalt?(window.ROADWEAR&&ROADWEAR.on?1:.22):.45));
  safe('road wear',()=>{ if(window.ROADWEAR&&ROADWEAR.on) ROADWEAR.apply(RS.asphalt); });
  safe('lots',()=>{ if(window.TXLOT) TXLOT.apply(); });
  safe('walk tones',walkTones);
  if(window.CORNERS&&CORNERS.paint) CORNERS.paint();
  dirty=true; }
function setAsphalt(v){ RS.asphalt=v; try{ localStorage.setItem('ydAsphalt',v?'1':'0'); }catch(e){} applyAsphalt(); showBtn(); }
function showBtn(){ const b=document.getElementById('asphaltBtn'); if(b) b.classList.toggle('on',RS.asphalt); }
{ const b=document.getElementById('asphaltBtn'); if(b) b.addEventListener('click',e=>{ e.stopPropagation(); setAsphalt(!RS.asphalt); }); showBtn(); }

/* ---------- roadside objects ---------- */
// a rectangle (metres: centre, along-direction unit vector, length, width) as a lng/lat ring
function rect(L,cx,cy,ux,uy,len,wid){ const vx=-uy, vy=ux, a=len/2, b=wid/2, P=[[-a,-b],[a,-b],[a,b],[-a,b],[-a,-b]];
  return [P.map(([s,t])=>L(cx+ux*s+vx*t,cy+uy*s+vy*t))]; }
function octa(L,cx,cy,r){ const p=[]; for(let i=0;i<=8;i++){ const a=i/8*Math.PI*2; p.push(L(cx+Math.cos(a)*r,cy+Math.sin(a)*r)); } return [p]; }
const F=(coords,props)=>({type:'Feature',properties:props,geometry:{type:'Polygon',coordinates:coords}});
const Line=(pts,props)=>({type:'Feature',properties:props,geometry:{type:'LineString',coordinates:pts}});


/* ---------- sidewalks ----------
   One continuous strip per street side (the pieces of a street are chained end to end and the corners mitred, so there are no
   gaps at bends or between segments), with a slab joint every SLAB metres and a slightly different tone on some slabs.
   Joints and tones are keyed to the distance along the street, so they stay put when the strip is rebuilt as you drive. */
const SLAB=1.6, WALKW=1.6;
/* Round the corners of a sidewalk strip the way smooth.js rounds the road it runs beside (owner 2026-12-11: "where sidewalks follow a curved
   road the sidewalk should follow the curve"): the tile data stores a bend as a few straight pieces, so the strip was a run of
   straight pieces with mitred corners while the road beside it was drawn as a smooth curve. Each inner corner becomes a quadratic bend
   from at most half-way along the piece before to half-way along the piece after, and no more than DEV m inside the corner (the
   same rule and the same DEV as smooth.js). P is [[x,y]...] in metres; the two ends stay where they are. */
function roundWalk(P){
  if(P.length<3) return P;
  const DEV=1.8, out=[P[0]];
  for(let i=1;i<P.length-1;i++){
    const ax=P[i][0]-P[i-1][0], ay=P[i][1]-P[i-1][1], bx=P[i+1][0]-P[i][0], by=P[i+1][1]-P[i][1], la=Math.hypot(ax,ay), lb=Math.hypot(bx,by);
    if(la<1e-3||lb<1e-3){ out.push(P[i]); continue; }
    const turn=Math.acos(Math.max(-1,Math.min(1,(ax*bx+ay*by)/(la*lb))));
    if(turn<.01||turn>Math.PI*.97){ out.push(P[i]); continue; }
    const d=Math.min(.5*la,.5*lb,2*DEV/Math.max(1e-6,Math.sin(turn/2)));
    const x0=P[i][0]-ax/la*d, y0=P[i][1]-ay/la*d, x2=P[i][0]+bx/lb*d, y2=P[i][1]+by/lb*d, n=Math.max(2,Math.min(10,Math.ceil(turn/(6*Math.PI/180))+1));
    for(let k=0;k<=n;k++){ const t=k/n, u=1-t; out.push([u*u*x0+2*u*t*P[i][0]+t*t*x2, u*u*y0+2*u*t*P[i][1]+t*t*y2]); } }
  out.push(P[P.length-1]); return out;
}
function* sidewalks(WK,L,ox,oy,out,mapped){
  const by=new Map(); for(const w of WK){ let a=by.get(w.lid); if(!a) by.set(w.lid,a=[]); a.push(w); }
  const jointR=Q3(120,170,220), slabR=Q3(60,90,120);
  for(const [lid,arr] of by){ arr.sort((a,b)=>a.along-b.along);
    for(const sd of [-1,1]){
    // pieces of this street side that already have a mapped sidewalk beside them are left to the map's own footway
    const mine=arr.filter(w=>!mapped(w.x1+w.ux*w.len/2+w.nx*sd*w.o,w.y1+w.uy*w.len/2+w.ny*sd*w.o));
    // chains: neighbours that share an end point and don't turn sharply
    const chains=[]; let cur=null;
    for(const w of mine){ const p=cur&&cur[cur.length-1];
      if(p&&Math.hypot(p.x2-w.x1,p.y2-w.y1)<1.2&&p.ux*w.ux+p.uy*w.uy>.2) cur.push(w); else chains.push(cur=[w]); }
    for(const ch of chains){ yield;
      // offset polyline with mitred corners
      const pts=[]; const n=ch.length;
      const vtx=(w,x,y,nbx,nby)=>{ let mx=w.nx*sd+(nbx==null?0:nbx*sd), my=w.ny*sd+(nby==null?0:nby*sd); const ml=Math.hypot(mx,my)||1; mx/=ml; my/=ml;
        const d=Math.max(.45,mx*w.nx*sd+my*w.ny*sd), k=Math.min(2.2,1/d); return [x+mx*w.o*k,y+my*w.o*k]; };
      pts.push(vtx(ch[0],ch[0].x1,ch[0].y1));
      for(let i=1;i<n;i++) pts.push(vtx(ch[i],ch[i].x1,ch[i].y1,ch[i-1].nx,ch[i-1].ny));
      pts.push(vtx(ch[n-1],ch[n-1].x2,ch[n-1].y2));
      const rp=roundWalk(pts);
      out.push(Line(rp.map(q=>L(q[0],q[1])),{k:'walk'}));
      /* slabs: joint lines across the strip, and tone variation on some slabs. Measured along the rounded strip, from the start of the
         chain (its `along` is stable), so joints still stay put when the strip is rebuilt as you drive */
      const joints=[], lighter=[], darker=[], hw=WALKW/2+.05, cum=[0];
      for(let i=1;i<rp.length;i++) cum.push(cum[i-1]+Math.hypot(rp[i][0]-rp[i-1][0],rp[i][1]-rp[i-1][1]));
      const total=cum[cum.length-1], a0=ch[0].along; let sg=1;
      const at=t=>{ t=Math.max(0,Math.min(total,t)); while(sg<cum.length-1&&cum[sg]<t) sg++; while(sg>1&&cum[sg-1]>=t) sg--;
        const A=rp[sg-1], B=rp[sg], dx=B[0]-A[0], dy=B[1]-A[1], dl=Math.hypot(dx,dy)||1, f=(t-cum[sg-1])/((cum[sg]-cum[sg-1])||1); return [A[0]+dx*f,A[1]+dy*f,dx/dl,dy/dl]; };
      for(let d=Math.ceil(a0/SLAB)*SLAB; d<a0+total; d+=SLAB){ const [cx,cy,ux,uy]=at(d-a0), nx=uy, ny=-ux;
        const dd=Math.hypot(cx-ox,cy-oy); if(dd>jointR) continue;
        joints.push([L(cx-nx*hw,cy-ny*hw),L(cx+nx*hw,cy+ny*hw)]);
        if(dd<slabR){ const idx=Math.round(d/SLAB), h=hash(idx,lid*7+sd), q=at(d-a0-SLAB);   // the slab behind this joint
          if(h<.28) lighter.push([L(q[0],q[1]),L(cx,cy)]); else if(h>.78) darker.push([L(q[0],q[1]),L(cx,cy)]); } }
      if(joints.length) out.push({type:'Feature',properties:{k:'wjoint'},geometry:{type:'MultiLineString',coordinates:joints}});
      if(lighter.length) out.push({type:'Feature',properties:{k:'wslab',t:1},geometry:{type:'MultiLineString',coordinates:lighter}});
      if(darker.length) out.push({type:'Feature',properties:{k:'wslab',t:2},geometry:{type:'MultiLineString',coordinates:darker}});
    } } }
}
const WALK_C=()=>RS.asphalt?'#b4b3ac':'#cfcdc6';
function walkTones(){
  if(map.getLayer('rs-walk')) map.setPaintProperty('rs-walk','line-color',WALK_C());
  for(const id of ['rs-fw','rs-mwalk']) if(map.getLayer(id)) map.setPaintProperty(id,'line-color',WALK_C());
  const jc=RS.asphalt?'#7c7b76':'#9a978f';
  if(map.getLayer('rs-wslab')) map.setPaintProperty('rs-wslab','line-color',RS.asphalt?['match',['get','t'],1,'#c3c2bb','#a2a19b']:['match',['get','t'],1,'#dddbd4','#bebcb5']);
  for(const id of ['rs-wjoint','rs-fwj','rs-mwj']) if(map.getLayer(id)) map.setPaintProperty(id,'line-color',jc);
}

// the map's own sidewalks (footways) as a test: is a point within 6 m of one? Local metres, 25 m grid.
function* mappedWalks(G0,ox,oy,R,kx,C){
  /* the mapped footways come from the map tiles themselves: the style's road layers (road_path_pedestrian too) are drawn from the
     smoothed copy 'roads-smooth' a moment after load (js/enh/smooth.js), which holds no footways, so asking that layer's source
     found none and every street got a generated sidewalk beside the mapped one: two, or one double wide (owner 2026-11-30) */
  const FG=new Map(), src=(typeof bSrc==='string'&&map.getSource(bSrc))?bSrc:'openmaptiles'; if(!map.getSource(src)) return ()=>false;
  const put=(a,b)=>{ const n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/C)+1;
    for(let j=0;j<=n;j++){ const k=Math.floor((a[0]+(b[0]-a[0])*j/n)/C)+','+Math.floor((a[1]+(b[1]-a[1])*j/n)/C); let c=FG.get(k); if(!c) FG.set(k,c=[]); c.push([a,b]); } };
  try{
    let nf=0; for(const f of map.querySourceFeatures(src,{sourceLayer:'transportation',filter:['all',['==',['get','class'],'path'],['==',['get','subclass'],'footway']]})){ if(++nf%40===0) yield;
      const g=f.geometry, lines=g.type==='LineString'?[g.coordinates]:g.type==='MultiLineString'?g.coordinates:[];
      for(const ln of lines){ const P=ln.map(q=>[(q[0]-G0.lng)*kx,(q[1]-G0.lat)*111320]);
        for(let i=1;i<P.length;i++){ if(Math.abs(P[i][0]-ox)>R+80||Math.abs(P[i][1]-oy)>R+80) continue; put(P[i-1],P[i]); } } }
  }catch(e){}
  const fn=(x,y)=>{ for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++) for(const [a,b] of FG.get((Math.floor(x/C)+i)+','+(Math.floor(y/C)+j))||[]){
      const dx=b[0]-a[0], dy=b[1]-a[1], L2=dx*dx+dy*dy||1, t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/L2));
      if(Math.hypot(a[0]+t*dx-x,a[1]+t*dy-y)<6) return true; } return false; };
  return fn;
}

// the map's own sidewalks / footways: the style draws them as a white dashed line (the "spaced out sections of cement");
// draw them as one continuous strip of concrete instead, with a slab joint every SLAB metres (a very short dash is a joint).
// The road layers come from js/enh/smooth.js a little later, so this is retried from the tick until they exist.
function footways(){
  const pp=map.getLayer('road_path_pedestrian'); if(!pp) return;
  // smooth.js moves the style's road layers onto the 'roads-smooth' geojson source a moment after load: wait for that
  const so=map.getSource(pp.source); if(!so||so.type!=='geojson') return;
  safe('footways',()=>{
    for(const id of ['rs-fw','rs-fwj']) if(map.getLayer(id)&&map.getLayer(id).source!==pp.source) map.removeLayer(id);
    const SUB=['match',['get','subclass'],['footway','cycleway','pedestrian'],true,false];
    const walkF=['all',['match',['geometry-type'],['LineString','MultiLineString'],true,false],['==',['get','class'],'path'],SUB,['match',['get','brunnel'],['bridge','tunnel'],false,true]];
    if(!map.getLayer('rs-fw')) map.addLayer({id:'rs-fw',type:'line',source:pp.source,filter:walkF,minzoom:15,layout:{'line-cap':'butt','line-join':'round'},
      paint:{'line-color':WALK_C(),'line-width':mz(WALKW+.1,1)}},'road_path_pedestrian');
    if(!map.getLayer('rs-fwj')) map.addLayer({id:'rs-fwj',type:'line',source:pp.source,filter:walkF,minzoom:17,layout:{'line-cap':'butt','line-join':'round'},
      paint:{'line-color':RS.asphalt?'#7c7b76':'#9a978f','line-width':mz(WALKW+.1,1),'line-opacity':.8,'line-dasharray':[.05,SLAB/(WALKW+.1)-.05]}},'road_path_pedestrian');
    // trails keep the old dashed look; mapped sidewalks no longer get it
    const old=map.getFilter('road_path_pedestrian'); if(!JSON.stringify(old).includes('"cycleway"')) map.setFilter('road_path_pedestrian',['all',old,['!',walkF]]);
    RS.fw=true; walkTones(); });
}

function* build(){
  const TR=window.TREES&&TREES.ok?[]:null;
  if(typeof roadGeo!=='object') return;
  if(!roadGeo.segs||meters(roadGeo.lat,roadGeo.lng,S.lat,S.lng)>300||performance.now()-roadGeo.t>8000) rebuildRoadGeo();
  const segs=roadGeo.segs, G0={lng:roadGeo.lng,lat:roadGeo.lat,t:roadGeo.t}, at0=[S.lng,S.lat]; let ny0=0;   /* this run's own origin: the game may read its roads again before the run ends */ if(!segs||!segs.length) return;
  const R=Q3(150,220,280), kx=111320*Math.cos(G0.lat*Math.PI/180), ox=(S.lng-G0.lng)*kx, oy=(S.lat-G0.lat)*111320;
  const L=(x,y)=>[G0.lng+x/kx,G0.lat+y/111320];
  // grids: road pieces (to keep clear of other roads) and building footprints (local metres)
  const C=25, SG=new Map(), put=(M,x,y,o)=>{ const k=Math.floor(x/C)+','+Math.floor(y/C); let a=M.get(k); if(!a) M.set(k,a=[]); a.push(o); };
  const segD=s=>{ const dx=s[2]-s[0], dy=s[3]-s[1], L2=dx*dx+dy*dy||1, t=Math.max(0,Math.min(1,((ox-s[0])*dx+(oy-s[1])*dy)/L2)); return Math.hypot(s[0]+t*dx-ox,s[1]+t*dy-oy); };
  const near=segs.filter(s=>segD(s)<R+60);                        // by distance to the line itself: a long straight road passing by has both ends far away
  for(const s of near){ const n=Math.ceil(Math.hypot(s[2]-s[0],s[3]-s[1])/C)+1; const seen=new Set();
    for(let i=0;i<=n;i++){ const x=s[0]+(s[2]-s[0])*i/n, y=s[1]+(s[3]-s[1])*i/n, k=Math.floor(x/C)+','+Math.floor(y/C); if(!seen.has(k)){ seen.add(k); put(SG,x,y,s); } } }
  yield; const BG=new Map(), cents=[];
  try{ for(const f of map.querySourceFeatures(bSrc,{sourceLayer:'building'})){ yield; const g=f.geometry; const parts=g&&(g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[]); if(!parts) continue;
      for(const pl of parts){ if(++ny0%60===0) yield; const ring=(pl[0]||[]).map(q=>[(q[0]-G0.lng)*kx,(q[1]-G0.lat)*111320]); if(ring.length<4) continue;
        let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9,cx=0,cy=0; for(const q of ring){ x0=Math.min(x0,q[0]); x1=Math.max(x1,q[0]); y0=Math.min(y0,q[1]); y1=Math.max(y1,q[1]); cx+=q[0]; cy+=q[1]; }
        if(x1<ox-R-60||x0>ox+R+60||y1<oy-R-60||y0>oy+R+60) continue;
        const b={ring,bb:[x0,y0,x1,y1],cx:cx/ring.length,cy:cy/ring.length,a:(x1-x0)*(y1-y0)}; cents.push(b);
        for(let i=Math.floor((x0-2)/C);i<=Math.floor((x1+2)/C);i++) for(let j=Math.floor((y0-2)/C);j<=Math.floor((y1+2)/C);j++){ const k=i+','+j; let a=BG.get(k); if(!a) BG.set(k,a=[]); a.push(b); } } } }catch(e){}
  const inRing=(x,y,r)=>{ let c=false; for(let i=0,j=r.length-1;i<r.length;j=i++){ const xi=r[i][0],yi=r[i][1],xj=r[j][0],yj=r[j][1]; if(((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi)+xi)) c=!c; } return c; };
  const inBuilding=(x,y,pad)=>{ for(const b of BG.get(Math.floor(x/C)+','+Math.floor(y/C))||[]){ if(x<b.bb[0]-pad||x>b.bb[2]+pad||y<b.bb[1]-pad||y>b.bb[3]+pad) continue; if(inRing(x,y,b.ring)) return true; if(pad>0&&x>b.bb[0]&&x<b.bb[2]&&y>b.bb[1]&&y<b.bb[3]) return true; } return false; };
  const town=(x,y)=>{ for(let i=-2;i<=2;i++) for(let j=-2;j<=2;j++) for(const b of BG.get((Math.floor(x/C)+i)+','+(Math.floor(y/C)+j))||[]) if(Math.hypot(b.cx-x,b.cy-y)<45) return true; return false; };
  const onRoad=(x,y,self,m)=>{ for(const s of SG.get(Math.floor(x/C)+','+Math.floor(y/C))||[]){ if(s===self||s[6]==='path'||s[8]===self[8]&&Math.abs(s[7]-self[7])<60) continue;   // sidewalks / footpaths: fine to stand on
      const dx=s[2]-s[0], dy=s[3]-s[1], L2=dx*dx+dy*dy||1, t=Math.max(0,Math.min(1,((x-s[0])*dx+(y-s[1])*dy)/L2)); if(Math.hypot(s[0]+t*dx-x,s[1]+t*dy-y)<s[4]+m) return true; } return false; };
  // owner 2026-11-21 (issue #4): "objects are showing in the middle of the road (hydrants, street signs, street lights)":
  // last check against every drivable road's drawn edge (game.js roadClear), the same test trees and signs get
  const clear=(x,y,g)=>{ if(typeof roadClear!=='function') return true; const q=L(x,y); return roadClear(q[0],q[1])>=g; };
  const ok=(x,y,self,m,pad)=>Math.hypot(x-ox,y-oy)<R&&!onRoad(x,y,self,m)&&!inBuilding(x,y,pad==null?1:pad)&&clear(x,y,Math.min(m,.6));

  const out=[], obs=[], poles=new Map(), mailFor=new Set(), WK=[], SPOTS=[];
  for(const s of near){ if(++ny0%4===0) yield; const [x1,y1,x2,y2,half,name,cls,along,lid]=s; if(/motorway|track|path|service/.test(cls)) continue;
    const len=Math.hypot(x2-x1,y2-y1); if(len<.5) continue; const ux=(x2-x1)/len, uy=(y2-y1)/len, nx=uy, ny=-ux;   // n = right of travel
    const mid=[(x1+x2)/2,(y1+y2)/2], inTown=town(mid[0],mid[1]), side=strHash(name||cls)<.5?1:-1;
    // positions every `step` metres along the line, measured from the line's start (stable between rebuilds)
    const each=(step,phase,fn)=>{ for(let d=Math.ceil((along-phase)/step)*step+phase;d<along+len;d+=step){ const t=d-along; fn(x1+ux*t,y1+uy*t,d); } };
    if(!inTown){
      // utility poles + wires on one side
      each(48,0,(px,py,d)=>{ const x=px+nx*side*(half+3.2), y=py+ny*side*(half+3.2); if(!ok(x,y,s,2.5)) return;
        out.push(F(rect(L,x,y,ux,uy,.32,.32),{k:'pole',b:0,h:10.2,c:'#5b4634'}));
        out.push(F(rect(L,x,y,nx,ny,2.4,.14),{k:'pole',b:9.3,h:9.45,c:'#5b4634'}));
        for(const q of [-1,1]) out.push(F(rect(L,x+nx*q*1.05,y+ny*q*1.05,ux,uy,.1,.1),{k:'ins',b:9.45,h:9.62,c:'#6f7d86'}));
        const key=lid+':'+side, prev=poles.get(key);
        if(prev&&d-prev.d<60){ for(const q of [-1,1]){ const ax=prev.x+nx*q*1.05, ay=prev.y+ny*q*1.05, bx=x+nx*q*1.05, by=y+ny*q*1.05, wl=Math.hypot(bx-ax,by-ay);
            if(wl>1) out.push(F(rect(L,(ax+bx)/2,(ay+by)/2,(bx-ax)/wl,(by-ay)/wl,wl,.035),{k:'wire',b:9.55,h:9.59,c:'#1c1c1c'})); } }
        poles.set(key,{x,y,d}); });
      // a tree now and then, back from the road
      if(gfx('tree')>0) each(26,13,(px,py,d)=>{ const h0=hash(lid,Math.round(d)); if(h0>.28) return; const sd=h0<.14?1:-1, off=half+5+hash(Math.round(d),lid)*7;
        const x=px+nx*sd*off, y=py+ny*sd*off; if(!ok(x,y,s,3)) return; const q=L(x,y);
        if(typeof roadClear==='function'&&roadClear(q[0],q[1])<2.5) return;   // clear of every street's drawn edge too
        if(TR) TR.push(TREES.tree(q[0],q[1],hash(lid+1,Math.round(d)),.95)); else treeFeats(q[0],q[1],hash(lid+1,Math.round(d)),.95,Math.hypot(x-ox,y-oy)<TREE_NEAR(),out); });   // game.js: round trunk, limbs, leafy crown
    } else {
      // street lights: one side, arm out over the road, lamp lit after dark
      const big=/trunk|primary|secondary/.test(cls), stepL=big?38:52;
      each(stepL,7,(px,py,d)=>{ const sd=big&&Math.floor(d/stepL)%2?-side:side, x=px+nx*sd*(half+1.1), y=py+ny*sd*(half+1.1); if(!ok(x,y,s,1.2,0)) return;
        out.push(F(rect(L,x,y,ux,uy,.22,.22),{k:'lpole',b:0,h:8.2,c:'#6d7278'})); obs.push([x,y,.16]);
        const ax=x-nx*sd*1.1, ay=y-ny*sd*1.1; out.push(F(rect(L,ax,ay,nx,ny,2.2,.12),{k:'lpole',b:7.9,h:8.05,c:'#6d7278'}));
        out.push(F(rect(L,x-nx*sd*2.1,y-ny*sd*2.1,nx,ny,.7,.32),{k:'lamp',b:7.75,h:7.95,c:'#d7dade'})); });
      // sidewalks both sides (a concrete strip a little back from the curb), drawn under the roads so crossings stay clear
      if(Math.hypot(mid[0]-ox,mid[1]-oy)<R+40+len/2) WK.push({lid,along,len,x1,y1,x2,y2,ux,uy,nx,ny,o:half+2.2});   // chained into continuous strips after the loop
      /* right-of-way trees (js/enh/parktrees.js): in the grass between curb and sidewalk, in front of houses, one spacing per
         street, clear of corners and of other streets and driveways */
      if(/minor|tertiary/.test(cls)){ const gap=11+Math.floor(strHash((name||cls)+'t')*5);
        for(const sd of [-1,1]) each(gap,sd>0?5:5+gap/2,(px,py)=>{ const x=px+nx*sd*(half+.8), y=py+ny*sd*(half+.8);
          if(!cents.some(b=>b.a<700&&Math.abs((b.cx-px)*ux+(b.cy-py)*uy)<10&&((b.cx-px)*nx+(b.cy-py)*ny)*sd>half+2&&((b.cx-px)*nx+(b.cy-py)*ny)*sd<half+32)) return;   /* a house behind it */
          if(!ok(x,y,s,.4,2)) return;
          for(const o of near){ if(o===s||/path|track/.test(o[6])) continue; const dx=o[2]-o[0], dy=o[3]-o[1], L2=dx*dx+dy*dy||1, l=Math.sqrt(L2); if(Math.abs((dx*ux+dy*uy)/l)>.85&&o[6]!=='service') continue;
            const t=Math.max(0,Math.min(1,((x-o[0])*dx+(y-o[1])*dy)/L2)); if(Math.hypot(o[0]+t*dx-x,o[1]+t*dy-y)<(o[6]==='service'?3:o[4]+6)) return; }
          const q=L(x,y); SPOTS.push({lng:q[0],lat:q[1]}); }); }
      // fire hydrants now and then
      each(85,31,(px,py,d)=>{ const sd=hash(lid,Math.round(d))<.5?1:-1, x=px+nx*sd*(half+.9), y=py+ny*sd*(half+.9); if(!ok(x,y,s,.8,0)) return;
        out.push(F(octa(L,x,y,.17),{k:'hyd',b:0,h:.75,c:'#c62828'})); obs.push([x,y,.2]); out.push(F(octa(L,x,y,.11),{k:'hyd',b:.75,h:.85,c:'#c62828'})); });
      // mailboxes at the curb in front of houses on residential streets
      if(/minor|tertiary/.test(cls)) for(const b of cents){ if(mailFor.has(b)||b.a>600) continue;
        const t=(b.cx-x1)*ux+(b.cy-y1)*uy; if(t<0||t>len) continue; const dn=(b.cx-x1)*nx+(b.cy-y1)*ny; if(Math.abs(dn)>half+35||Math.abs(dn)<half+3) continue;
        const sd=Math.sign(dn), x=x1+ux*t+nx*sd*(half+.7), y=y1+uy*t+ny*sd*(half+.7); if(!ok(x,y,s,.6)) continue; mailFor.add(b);
        out.push(F(rect(L,x,y,ux,uy,.1,.1),{k:'mail',b:0,h:1.02,c:'#3a2f26'})); obs.push([x,y,.25]);
        out.push(F(rect(L,x,y,nx,ny,.48,.2),{k:'mail',b:1.0,h:1.22,c:['#202326','#2b3a55','#5a5d61','#7a2321'][Math.floor(hash(b.cx|0,b.cy|0)*4)]}));
        /* wheeled garbage carts at the curb (owner 2026-12-21, screenshot of green carts with yellow and black lids): about 55%
           of houses had one, and about 40% of those both (a black lid for the trash, a yellow one for recycling), side by
           side a little along the street from the mailbox. Real 3D carts from carts.js (his own model), wheels toward the house. Seeded per house. 2026-12-23 (jjcodesnow, "make all the houses have one"): every house with a mailbox spot has one now, 40% of them two. */
        { const hs=hash((b.cx*7|0)+3,(b.cy*7|0)-5); if(true){ const two=hs<.4, step=1.15, sg=hash(b.cx|0,b.cy|0)<.5?1:-1, lids=two?['#1b1c1e','#e6d594']:[hash(b.cy|0,b.cx|0)<.25?'#e6d594':'#1b1c1e'];
          lids.forEach((lc,i)=>{ const along=2.4*sg+i*step*sg, cx2=x+ux*along, cy2=y+uy*along; if(!ok(cx2,cy2,s,.7,0)) return;
            if(window.CARTS){ const p=L(cx2,cy2); CARTS.add({lng:p[0],lat:p[1],hd:Math.atan2(nx*sd,ny*sd),lid:lc==='#e6d594'?'y':'b'}); }
            obs.push([cx2,cy2,.38]); }); } } }
    } }
  try{ const mw=yield* mappedWalks(G0,ox,oy,R,kx,C); yield* sidewalks(WK,L,ox,oy,out,mw); yield;
    /* the mapped footways that are sidewalks along a street (owner 2026-11-30: the sidewalk along the street runs through a
       driveway, a walkway from the driveway to the house doesn't): the tiles don't say which is which, so a piece counts as a
       sidewalk when it runs alongside a drivable street (within ~25 degrees) between its edge and 9 m out. Those pieces are
       copied as 'mwalk' lines, drawn over the driveway pads (js/enh/buildings.js padLayer); the map's own footway layers,
       front walks included, stay under them. */
    /* from the drawn copy (js/enh/smooth.js 'roads-smooth': each footway once, joined across tile edges, the same line rs-fw
       draws), as continuous runs: built from the raw tiles, the overlapping tile edges gave the same sidewalk twice and every
       short piece restarted its slab joints, so they showed doubled and skewed (owner 2026-11-30: "double sidewalks again") */
    const sm=map.getSource('roads-smooth'), smd=sm&&sm._data&&sm._data.features||[];
    const along=(a,b)=>{ const dx=b[0]-a[0], dy=b[1]-a[1], len=Math.hypot(dx,dy); if(len<.3) return null; const mx=(a[0]+b[0])/2, my=(a[1]+b[1])/2;
      if(Math.hypot(mx-ox,my-oy)>R) return false; const ux=dx/len, uy=dy/len;
      for(const s of near){ const cls=s[6]||''; if(/motorway|track|path|service/.test(cls)) continue;
        const sx=s[2]-s[0], sy=s[3]-s[1], L2=sx*sx+sy*sy||1, sl=Math.sqrt(L2), t=Math.max(0,Math.min(1,((mx-s[0])*sx+(my-s[1])*sy)/L2)), d=Math.hypot(s[0]+t*sx-mx,s[1]+t*sy-my);
        if(d>s[4]-1&&d<s[4]+9&&Math.abs((ux*sx+uy*sy)/sl)>.9) return true; }
      return false; };
    for(const f of smd){ if(++ny0%150===0) yield; const p=f.properties||{}; if(p.class!=='path'||!/^(footway|pedestrian|cycleway)$/.test(p.subclass||'')) continue;
      const g=f.geometry, lines=g.type==='LineString'?[g.coordinates]:g.type==='MultiLineString'?g.coordinates:[];
      for(const ln of lines){ const P=ln.map(q=>[(q[0]-G0.lng)*kx,(q[1]-G0.lat)*111320]); let run=null;
        for(let i=1;i<P.length;i++){ const ok=along(P[i-1],P[i]);
          if(ok===null){ continue; }
          if(ok){ if(!run) run=[P[i-1]]; run.push(P[i]); } else if(run){ out.push(Line(run.map(q=>L(q[0],q[1])),{k:'mwalk'})); run=null; } }
        if(run&&run.length>1) out.push(Line(run.map(q=>L(q[0],q[1])),{k:'mwalk'})); } } }catch(e){ console.warn('[sidewalks]',e); }
  yield;
  RS.n=out.length; RS.obs=obs.map(([x,y,r])=>{ const q=L(x,y); return [q[0]*MLNG,q[1]*MLAT,r]; });   // street lights, hydrants and mailboxes, for the parking sensors (m)
  if(TR) TREES.set('road',TR); const src=map.getSource('roadside'); if(src) src.setData({type:'FeatureCollection',features:out});
  RS.at=at0; RS.geoT=G0.t; dirty=true;
  if(window.PARKWAY) safe('parkway spots',()=>PARKWAY.offer(SPOTS));
}

onReady(function roadside(){
  try{
    const ids=map.getStyle().layers.map(l=>l.id), firstRoad=ids.find(id=>/^(road|tunnel|bridge)_/.test(id)&&/casing/.test(id))||ids.find(id=>/^road_/.test(id));
    map.addSource('roadside',{type:'geojson',data:{type:'FeatureCollection',features:[]},maxzoom:19,tolerance:.1});
    map.addLayer({id:'rs-walk',type:'line',source:'roadside',filter:['==',['get','k'],'walk'],minzoom:14,
      layout:{'line-cap':'butt','line-join':'miter','line-miter-limit':3},paint:{'line-color':WALK_C(),'line-width':mz(WALKW,1)}},firstRoad);
    map.addLayer({id:'rs-wslab',type:'line',source:'roadside',filter:['==',['get','k'],'wslab'],minzoom:16,
      layout:{'line-cap':'butt'},paint:{'line-color':'#c3c2bb','line-width':mz(WALKW,1)}},firstRoad);
    map.addLayer({id:'rs-wjoint',type:'line',source:'roadside',filter:['==',['get','k'],'wjoint'],minzoom:16,
      layout:{'line-cap':'butt'},paint:{'line-color':'#7c7b76','line-width':mz(.06,.5),'line-opacity':.85}},firstRoad);
    map.addLayer({id:'rs-mwalk',type:'line',source:'roadside',filter:['==',['get','k'],'mwalk'],minzoom:15,
      layout:{'line-cap':'butt','line-join':'round'},paint:{'line-color':WALK_C(),'line-width':mz(WALKW+.1,1)}},firstRoad);
    map.addLayer({id:'rs-mwj',type:'line',source:'roadside',filter:['==',['get','k'],'mwalk'],minzoom:17,
      layout:{'line-cap':'butt','line-join':'round'},paint:{'line-color':RS.asphalt?'#7c7b76':'#9a978f','line-width':mz(WALKW+.1,1),'line-opacity':.8,'line-dasharray':[.05,SLAB/(WALKW+.1)-.05]}},firstRoad);
    footways();
    const top=map.getLayer('tree-trunk')?'tree-trunk':undefined;
    map.addLayer({id:'rs-3d',type:'fill-extrusion',source:'roadside',filter:['all',['==',['geometry-type'],'Polygon'],['!=',['get','k'],'crown']],minzoom:14,
      paint:{'fill-extrusion-color':['get','c'],'fill-extrusion-height':['get','h'],'fill-extrusion-base':['get','b'],'fill-extrusion-vertical-gradient':false}},top);
    if(typeof addLeafImages==='function') addLeafImages();
    map.addLayer({id:'rs-crown',type:'fill-extrusion',source:'roadside',filter:['==',['get','k'],'crown'],minzoom:14,
      paint:{'fill-extrusion-color':['get','c'],'fill-extrusion-pattern':['coalesce',['get','p'],'lf-386529'],'fill-extrusion-height':['get','h'],'fill-extrusion-base':['get','b']}},top);
  }catch(e){ console.warn('roadside layers',e); }
  applyAsphalt();
});
// rebuild after driving ~80 m (Low: 120 m) or when the road lines were refreshed; never while gliding
onTick(700,function roadsideTick(){
  if(!map.getLayer('rs-fw')||!map.getLayer('rs-fwj')) footways();
  if(!map.getSource('roadside')||flying()) return;
  const moved=RS.at?meters(RS.at[1],RS.at[0],S.lat,S.lng):1e9;
  if(moved>(POWER?120:80)||(roadGeo.t&&roadGeo.t!==RS.geoT&&moved>25)) YD.job('roadside',build);
  // lamps glow after dark
  const k=YD.AT?(YD.AT.k||0):0, lit=k>.5?1:0;
  if(lit!==RS.k&&map.getLayer('rs-3d')){ RS.k=lit; safe('lamps',()=>map.setPaintProperty('rs-3d','fill-extrusion-color',lit?['case',['==',['get','k'],'lamp'],'#ffd58a',['get','c']]:['get','c'])); }
});
SCALE.on(r=>{ for(const o of RS.obs||[]) o[0]*=r; });
window.ROADSIDE={paint:applyAsphalt,build:()=>YD.drain(build()),state:RS,setAsphalt};
})();
