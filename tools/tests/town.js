/* The real js/enh/traffic.js on a small made-up town (5 x 5 streets), driven for minutes of game time without a screen. */
const A=require('assert'), {page,load,loadFast,run}=require('./load');
function town(o={}){ const lat0=o.lat||41.64, lng0=-88.44, kx=111320*Math.cos(lat0*Math.PI/180), LL=(x,y)=>[lng0+x/kx,lat0+y/111320], feats=[], N=2, D=140;
  const road=(cls,pts,extra)=>feats.push({properties:Object.assign({class:cls},extra),tile:{z:14,x:1,y:1},geometry:{type:'LineString',coordinates:pts.map(p=>LL(...p))}});
  for(let i=-N;i<=N;i++){ const a=[], b=[]; for(let j=-N;j<=N;j++){ a.push([i*D,j*D]); b.push([j*D,i*D]); } road(i?'minor':'secondary',a); road(i?'minor':'tertiary',b); }
  for(const [cls,pts,extra] of o.roads||[]) road(cls,pts,extra);
  const obj=()=>({position:{set(){}},scale:{setScalar(){}},rotation:{set(){}},visible:false,add(){},remove(){},userData:{slow:1,wheels:[],fronts:[],r:.3,wb:2.8,len:4.8,wid:1.9,spin:0,steer:0}});
  let seed=o.seed||5; const M=Object.create(Math); for(const k of Object.getOwnPropertyNames(Math)) M[k]=Math[k]; M.random=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const c=page({Math:M,Date:Object.assign(function(){ return new Date(2026,5,3,8); },{now:()=>c.clock.t}),SPEEDUP:3,POWER:false,EXAG:1,terrainOn:false,mode:'car',bSrc:'b',styleReady:true,
    S:{lat:lat0+70/111320,lng:lng0+70/kx,hdg:0,v:0,camB:0,zoom:19},rad:d=>d*Math.PI/180,mpp:()=>.05,flying:()=>false,gfx:()=>2,Q3:(l,m,h)=>h,hash:(a,b)=>M.abs(M.sin(a*12.9+b*78.2)*43758.5)%1,meters:(a,b,e,d)=>M.hypot((e-a)*111320,(d-b)*kx),driveSide:()=>o.side||1,
    shadow:{material:{}},camera:{fov:60},tailOff:{color:{r:0}},scene:{add(){}},dirty:false,
    THREE:{Group:function(){ return obj(); },Mesh:function(){ return obj(); },MeshBasicMaterial:class{},BufferGeometry:class{ setAttribute(){} setIndex(){} dispose(){} },Float32BufferAttribute:class{}},map:{querySourceFeatures:(s,q)=>q&&q.sourceLayer==='transportation'?feats:[],on(){},getPitch:()=>60,getSource:()=>null,getPaintProperty:()=>null}});
  const ready=[]; c.YD={safe:(n,f)=>f(),onReady:f=>ready.push(f),onTick(){},cancel:()=>false,job(){},drain:g=>{ let r; do r=g.next(); while(!r.done); return r.value; },OX:{at:[0,0],stops:[],sigs:[],speeds:[]},
    VEH:{mats:()=>({tail:{color:{setHex(){}}},head:{color:{setHex(){}}}}),build:obj,detail:()=>false}};
  load(c,'js/scale.js'); run(c,`SCALE.fit(${lat0})`); loadFast(c,'js/enh/traffic.js','Math,Date,THREE,map,YD,S,SPEEDUP,EXAG,POWER,mode,terrainOn,window,performance,rad,mpp,flying,gfx,Q3,hash,meters,driveSide,camera,localStorage'); ready.forEach(f=>f()); const K=run(c,'MLNG');
  c.at=(x,y)=>({id:x+','+y,x:LL(x,y)[0]*K,y:LL(x,y)[1]*111320}); for(const [x,y] of o.sigs||[]) c.YD.OX.sigs.push(c.at(x,y)); for(const [x,y] of o.stops||[]) c.YD.OX.stops.push(c.at(x,y));
  c.TRAFFIC.setLevel('busy'); c.TRAFFIC.buildGraph(); return c; }
/* drive `sec` seconds at 20 frames a second; look() sees every frame */
function drive(c,sec,look){ for(let i=0;i<sec*20;i++){ c.clock.t+=50; c.TRAFFIC.frame(.05); if(look) look(c.TRAFFIC.state.agents.filter(a=>a.path&&a.fade>.9)); } }
const overlap=(a,b)=>{ if(Math.hypot(a.px-b.px,a.py-b.py)>5) return false; for(const f of [-1.4,0,1.4]) for(const g of [-1.4,0,1.4]) if(Math.hypot(a.px+Math.sin(a.hd)*f-b.px-Math.sin(b.hd)*g,a.py+Math.cos(a.hd)*f-b.py-Math.cos(b.hd)*g)<1.7) return true; return false; };

/* 150 s of busy traffic: no two cars overlap, nobody stands for a minute, enough cars and driving to mean something */
function flows(o,also){ const c=town(o); let hits=0, far=0, cars=0, longest=0; const slow=new Map();
  drive(c,150,L=>{ cars=Math.max(cars,L.length); for(let i=0;i<L.length;i++){ const a=L[i]; far+=a.v*.05; const w=a.v<.3?(slow.get(a)||0)+.05:0; slow.set(a,w); longest=Math.max(longest,w); for(let j=i+1;j<L.length;j++) if(overlap(a,L[j])) hits++; } if(also) also(c,L); });
  A.ok(cars>=8,'only '+cars+' cars'); A.strictEqual(hits,0,'cars overlapped'); A.ok(far>5000,'moved only '+far.toFixed(0)+' m'); A.ok(longest<60,'one stood '+longest.toFixed(0)+' s'); }
module.exports={town,drive,overlap,flows,run};
