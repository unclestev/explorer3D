/* Worn roads (js/enh/roadwear.js): what is placed, where, and that it is always in the same place. */
const test=require('node:test'), A=require('assert'), {page,loadFast,read}=require('./load');
const LNG=-88.446, LAT=41.66, KX=111320*Math.cos(LAT*Math.PI/180), at=(x,y)=>[LNG+x/KX,LAT+y/111320];
const road=(cls,y,p)=>({type:'Feature',properties:Object.assign({class:cls},p),geometry:{type:'LineString',coordinates:[at(-400,y),at(-130,y),at(150,y),at(400,y)]}});
/* one page for all the tests (drawing the strips takes a moment); each build starts it afresh at a place, on a level, with its own roads */
const out={}, ticks=[], jobs={}, inits=[], src={'roads-smooth':{_data:{}}}, layers=[{id:'tx-asph-road_minor'},{id:'building'}];
const map={getSource:i=>src[i],addSource:i=>src[i]={setData:d=>out[i]=d},getLayer:i=>layers.find(l=>l.id===i),addLayer:l=>layers.push(l),getStyle:()=>({layers}),addImage(){},setPaintProperty(i,k,v){ out[i+k]=v; },setLayoutProperty(i,k,v){ out[i+k]=v; }};
const S={lng:LNG,lat:LAT}, LV={ql:2}, SCALE={on:f=>SCALE.f=f}, c=page({map,S,Q3:(l,m,h)=>[l,m,h][LV.ql],dirty:false,flying:()=>false,meters:()=>0,SCALE,SMOOTH:{on:true,keys:'a'},CORNERS:{list:[]},ImageData:class{ constructor(a,b){ this.data=typeof a==="number"?new Uint8ClampedArray(a*b*4):a; } },Math,Float32Array,
  YD:{onReady:f=>inits.push(f),onTick:(ms,f)=>ticks.push(f),safe:(n,f)=>f(),mz:m=>m,mzE:e=>e,job:(n,g)=>{ jobs[n]=g(); },cancel(){},EMPTY:{type:'FeatureCollection',features:[]}}});
Object.defineProperty(c,'QL',{get:()=>LV.ql});
c.document.createElement=()=>({getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})})});
loadFast(c,'js/enh/roadwear.js','map,S,Q3,Math,Float32Array'); inits.forEach(f=>f());
function build(features,{x=0,ql=2,corners=[]}={}){ src['roads-smooth']._data={features}; LV.ql=ql; S.lng=at(x,0)[0]; c.CORNERS.list=corners; delete jobs['road wear']; out['road-wear']={features:[]}; SCALE.f();
  ticks.forEach(f=>f()); if(jobs['road wear']) for(const _ of jobs['road wear']); return {fs:out['road-wear'].features}; }
const of=(r,t)=>r.fs.filter(f=>f.properties.t===t), pts=f=>f.geometry.type==='Polygon'?f.geometry.coordinates[0]:f.geometry.coordinates, X=p=>(p[0]-LNG)*KX, Y=p=>(p[1]-LAT)*111320;
const marks=r=>r.fs.filter(f=>/crack|patch|hole/.test(f.properties.t));

test('cracks and patches lie in the same place wherever you come from',()=>{ const key=r=>marks(r).map(f=>pts(f)[0]).filter(p=>Math.abs(X(p))<100).map(p=>X(p).toFixed(2)+','+Y(p).toFixed(2)).sort();
  const a=key(build([road('minor',0)])), b=key(build([road('minor',0)],{x:60})); A.ok(a.length>3,String(a.length)); A.deepStrictEqual(a,b); });
test('everything stays on the road',()=>{ for(const [cls,half] of [['minor',4],['secondary',5],['motorway',7]]) for(const f of build([road(cls,0)]).fs) for(const p of pts(f)) A.ok(Math.abs(Y(p))<=half+.01,cls+' '+f.properties.t+' '+Y(p)); });
test('side streets are worn the most, highways the least',()=>{ const n=cls=>{ let s=0; for(let i=-9;i<=9;i++) s+=marks(build([road(cls,i*12)])).length; return s; }; const a=n('minor'), b=n('primary'), c=n('motorway'); A.ok(a>b&&b>c&&c>0,[a,b,c].join()); });
test('white edge lines on bigger roads only; the left one is yellow on a one-way carriageway',()=>{ A.strictEqual(of(build([road('minor',0)]),'edge').length,0);
  A.strictEqual(of(build([road('primary',0)]),'edge').map(f=>f.properties.y).join(),'0,0'); const e=of(build([road('motorway',0,{oneway:1})]),'edge'); A.strictEqual(e.length,2);
  for(const f of e) A.strictEqual(f.properties.y,Y(pts(f)[0])>0?1:0); });                      // drawn west to east: left is north
test('nothing is drawn across a junction or in a tunnel; on Graphics Low only what the car bounces over',()=>{ const r=build([road('primary',0)],{corners:[{at:at(20,0),x:15}]}); A.strictEqual(of(r,'edge').length,4);
  for(const f of r.fs.filter(f=>/edge|dust/.test(f.properties.t))) for(const p of pts(f)) A.ok(Math.abs(X(p)-20)>14.5);
  A.strictEqual(build([road('minor',0,{brunnel:'tunnel'})]).fs.length,0); const low=build([road('minor',0)],{ql:0}).fs; A.ok(low.length>3&&low.every(f=>/crack|patch|hole/.test(f.properties.t))); });
test('asphalt roads off: the plain grain and no wear, back on again after',()=>{ build([road('minor',0)]); const W=c.ROADWEAR; A.strictEqual(out['tx-asph-road_minorline-pattern'],'rw-minor');
  W.apply(false); A.strictEqual(out['tx-asph-road_minorline-pattern'],'tx-asphalt'); A.strictEqual(out['rw-crackvisibility'],'none'); W.apply(true); A.strictEqual(out['rw-crackvisibility'],'visible'); });
test('the game loads it after the smoothed roads and corners it reads',()=>{ const h=read('index.html'); A.ok(h.indexOf('corners.js')<h.indexOf('roadwear.js')&&h.indexOf('smooth.js')<h.indexOf('roadwear.js')); });
const lots=(open,b=[-180,-90,180,90])=>{ c.PARKING={state:{polys:[{b}]},open}; }, full=r=>of(r,'skin').filter(f=>f.properties.o==null), span=(f,g)=>[Math.min(...pts(f).map(g)),Math.max(...pts(f).map(g))];
const over=f=>{ const x=pts(f).filter(p=>Math.abs(Y(p))>2.35).map(X); return [Math.min(...x),Math.max(...x)]; };      // where it covers a curb (the road at 0 m)
const close=(a,b,m)=>a.forEach((v,i)=>A.ok(Math.abs(v-b[i])<.12,(m||'')+' '+a.map(q=>q.toFixed(2))+' not '+b));
test('a lane through a lot gets the lot\'s own asphalt over it and its curbs, as far as the lot goes; other driveways keep their curbs',()=>{ const [a,b]=[at(-30,-20),at(40,20)], lot=[a[0],a[1],b[0],b[1]]; lots((x,y)=>x>lot[0]&&x<lot[2]&&y>lot[1]&&y<lot[3],lot);
  for(const ql of [0,2]){ const r=full(build([road('service',0),road('service',60)],{ql})); A.strictEqual(r.length,1); close(over(r[0]),[-30,40]); close(span(r[0],Y),[-2.42,2.42]); }
  delete c.PARKING; });
test('a lane along a lot loses only the curb on the lot\'s side',()=>{ const e=at(0,62.4)[1]; lots((x,y)=>y>e);   // the lane runs at 60 m, the lot starts at the outside of its curb
  const r=full(build([road('service',60)])); A.strictEqual(r.length,1); close(span(r[0],Y),[57.75,62.42]); delete c.PARKING; });
test('every stretch of a lane has its curb, or is open to the lot: the cover starts where the lot opens',()=>{ const o=at(-17.3,0)[0], o2=at(21.9,0)[0], e=at(0,0)[1]; lots((x,y)=>y>e&&x>o&&x<o2);
  const r=full(build([road('service',0)])).filter(f=>span(f,Y)[1]>2.3); A.strictEqual(r.length,1); close(over(r[0]),[-17.3,21.9]); delete c.PARKING; });
test('where the lot\'s curb curves away from a lane the cover follows it: the curb keeps its width, with no square tip',()=>{ const edge=x=>x<0?2.325:2.325+.8-Math.sqrt(Math.max(0,.64-x*x));   // a corner of .8 m radius starting at x = 0, then open
  lots((x,y)=>{ const u=X([x,y]), v=Y([x,y]); return v<2.325&&v>-2.325||v>0&&(u>.8||v<edge(u)); }); const r=full(build([road('service',0)])).filter(f=>span(f,Y)[1]>2.3); A.strictEqual(r.length,1); let n=0;
  for(const p of pts(r[0])){ const u=X(p), v=Y(p); if(v<2||u<-3||u>3) continue; n++; const inner=edge(Math.min(u,.8))-.075; A.ok(v<=Math.max(2.251,Math.min(2.421,inner+.02)),u.toFixed(2)+' '+v.toFixed(2)); if(u<.8) A.ok(Math.min(2.4,inner)-v<.05,'tip at '+u.toFixed(2)+' '+v.toFixed(2)); } A.ok(n>8,String(n)); delete c.PARKING; });
test('the lot\'s finish fades out along a lane that leaves it, on the asphalt only, and a short stretch between two lots keeps it',()=>{ const a=at(-60,0)[0], b=at(-10,0)[0], d=at(0,0)[0], f=at(40,0)[0]; lots(x=>x>a&&x<b||x>d&&x<f);
  const r=of(build([road('service',0)]),'skin'), fade=r.filter(q=>q.properties.o!=null); A.strictEqual(full({fs:r}).length,3); A.strictEqual(fade.length,10); for(const q of fade){ close(span(q,Y),[-2.25,2.25]); const [x0,x1]=span(q,X); A.ok(x1<-59.8||x0>39.8,x0+' '+x1); } delete c.PARKING; });
test('a lane that ends in a lot has its round end covered',()=>{ lots(()=>true); const r=full(build([{type:'Feature',properties:{class:'service'},geometry:{type:'LineString',coordinates:[at(-20,0),at(10,0)]}}])); close(span(r[0],X),[-22.42,12.42]); delete c.PARKING; });
test('a parking aisle gets the lot\'s finish on its asphalt; the curb beside it is the lot\'s and stays',()=>{ lots(()=>false); const r=full(build([road('service',60,{service:'parking_aisle'})])); A.strictEqual(r.length,1); close(span(r[0],Y),[57.75,62.25]); delete c.PARKING; });
test('the lot\'s curb runs exactly on a lane\'s own curb',()=>{ const src=read('js/enh/lotrows.js')+read('js/enh/parking.js'), rw=read('js/enh/roadwear.js'), n=(s,k)=>+s.match(new RegExp('\\b'+k+'=([\\d.]+)'))[1], half=2.25, curb=.15;      // roads.js: ROAD_W 4.5, EDGE_W .3 both sides, checked below
  A.strictEqual(n(src,'LANE'),half+curb/2); A.strictEqual((src.match(/'line-width':YD\.mz\(\.15\)/g)||[]).length,2); A.strictEqual(n(rw,'LANE'),half); A.ok(n(rw,'WIDE')>=half+curb&&n(rw,'LOOK')>half+curb); });
test('driveway pads and field paint stay above the lot lanes',()=>{ for(const f of ['js/enh/buildings.js','js/enh/fields.js']) A.ok(read(f).includes('road_service_track$|^rw-skin'),f); });
test('curbs are a real width, and the gutter fits inside them',()=>{ const src=read('js/enh/roads.js'), w=new Function(src.match(/const EDGE_W=.*;/)[0]+src.match(/const ROAD_W=[\s\S]*?\]\];/)[0]+'return {EDGE_W,ROAD_W};')();
  for(const [id,edge] of [['road_minor_casing',.45],['road_secondary_tertiary_casing',.45],['road_service_track_casing',.15],['road_link_casing',.15],['road_motorway_casing',.7],['bridge_street_casing',.7]]) A.strictEqual(w.EDGE_W(id)/2,edge,id);
  const wide=id=>w.ROAD_W.find(([re])=>re.test(id))[1], g=layers.find(l=>l.id==='rw-gutter').paint['line-width'];      // ['match',class,[..],w,[..],w,w]
  for(const [id,at] of [['road_secondary_tertiary',3],['road_trunk_primary',5],['road_minor',6]]) A.ok(Math.abs(g[at]-wide(id)-.6)<1e-9,id); });

test('gray roads with stones: streets, lots and corners share one gray, and phones on Graphics Low see the stones too (2026-12-28)',()=>{ const gray='#6a6c6f', rgb=[1,3,5].map(i=>parseInt(gray.substr(i,2),16));
  for(const f of ['roadside','textures','corners']) A.ok(read('js/enh/'+f+'.js').includes("'"+gray+"'"),f); const w=read('js/enh/roadwear.js'); rgb.forEach((v,i)=>A.ok(w.includes(['o[j]=','o[j+1]=','o[j+2]='][i]+v+'*(1-a)'),'lotPic '+v));
  A.ok(/STONY=.*road_\(minor\|secondary_tertiary\|trunk_primary\)/.test(read('js/enh/textures.js'))); });
