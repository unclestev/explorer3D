/* Bumps you can feel (js/enh/bumps.js): what is on the road makes the car bounce, small things a little, big ones a lot. */
const test=require('node:test'), A=require('assert'), {page,load,read}=require('./load');
const LAT=41.66, LNG=-88.446, KX=111320*Math.cos(LAT*Math.PI/180), at=(x,y)=>[LNG+x/KX,LAT+y/111320];
const S={lng:LNG,lat:LAT,hdg:90}, RW={look:true,marks:[]}, c=page({S,ROADWEAR:RW}); load(c,'js/enh/bumps.js'); const B=c.BUMPS;
const crack=(x,w,big)=>({properties:{t:'crack',w,big},geometry:{type:'LineString',coordinates:[at(x,-4),at(x+.2,0),at(x,4)]}});
const cover=(x,y)=>({properties:{t:'hole'},geometry:{type:'Polygon',coordinates:[Array.from({length:21},(_,q)=>at(x+Math.cos(q*Math.PI/10)*.36,y+Math.sin(q*Math.PI/10)*.36))]}});
/* drive east from 0 m at v (speedometer m/s), the ground going by `up` times as fast; the highest the body gets, how often it swings up, how long it moves */
function drive(marks,{v=13,up=3,fps=60,m=60,lane=0,then=3}={}){ RW.marks=marks.slice(); B.reset(); let x=0, t=0, top=0, low=0, n=0, was=0, last=0, tilt=0, thud=0; const end=m/(v*up)+then;
  while(t<end){ const q=x<m?v:0; x+=q*up/fps; [S.lng,S.lat]=at(x,lane); B.frame(1/fps,q||v); t+=1/fps; top=Math.max(top,B.z); low=Math.min(low,B.z); tilt=Math.max(tilt,Math.abs(B.p),Math.abs(B.r)); thud=Math.max(thud,B.thud); if(was<=.002&&B.z>.002) n++; was=B.z; if(B.live) last=t; }
  return {top,low,n,last,tilt,thud}; }
const far=crack(500,.05);
test('small things bounce the car a little, a big crack a lot',()=>{ const thin=drive([far,crack(30,.05)]).top, lid=drive([far,cover(30,.9)]).top, big=drive([far,crack(30,.19,1)]).top, none=drive([far]).top;
  A.strictEqual(none,0); A.ok(thin>.004&&thin<.03,'crack '+thin); A.ok(lid>.02&&lid<.06,'cover '+lid); A.ok(big>.09&&big<.2,'big '+big); A.ok(big>2*lid&&lid>thin,[thin,lid,big].join()); });
test('it bounces more than once, settles in about two seconds, and never sinks into the road',()=>{ const r=drive([far,crack(30,.19,1)]); A.ok(r.n>=2&&r.n<=6,'swings '+r.n); A.ok(r.last<3.2,'still moving at '+r.last); A.ok(r.low>-.16); });
test('the same at 30 and 120 frames a second, at real and at triple speed: nothing is skipped',()=>{ for(const o of [{fps:30},{fps:120},{up:1},{v:30},{v:3}]) for(const k of [crack(30,.19,1),cover(30,.9)]) A.ok(drive([far,k],o).top>.007,JSON.stringify(o)); });
test('a drain cover counts when it goes under the car, not when it is in the other lane',()=>{ A.ok(drive([far,cover(30,.3)]).top>.01); A.strictEqual(drive([far,cover(30,3)]).top,0); });
test('slow is gentler; a jump across the map is not a bump',()=>{ A.ok(drive([far,crack(30,.19,1)],{v:2}).top<.6*drive([far,crack(30,.19,1)]).top); RW.marks=[far,crack(30,.19,1)]; B.reset(); [S.lng,S.lat]=at(0,0); B.frame(.016,10); [S.lng,S.lat]=at(60,0); B.frame(.016,10); A.strictEqual(B.live,false); });
test('train tracks: both axles over both rails, a good bounce',()=>{ RW.marks=[far]; B.reset(); let x=0, thuds=0, top=0; for(let i=0;i<200;i++){ x+=.2; [S.lng,S.lat]=at(x,0); if(i===5) B.rails(6); B.frame(1/60,4); if(B.thud>.1) thuds++; top=Math.max(top,B.z); } A.strictEqual(thuds,4); A.ok(top>.03&&top<.2,String(top)); });
test('loaded before the driving feel that uses it',()=>{ const h=read('index.html'); A.ok(h.indexOf('bumps.js')>0&&h.indexOf('bumps.js')<h.indexOf('js/enh/feel.js')); });
test('on the car itself: it lifts over a big crack, keeps its speed, and stays still with Reduced motion or Realistic driving off',()=>{ const ride=(calm,real)=>{ const S2={lng:LNG,lat:LAT,hdg:90,v:13,land:'',bx:0,by:0,bz:0}, hooks=[];
    const d=page({S:S2,REAL:real,CALM:calm,mode:'car',CARSPEC:{},onRoad:true,POWER:false,shake:0,hash:()=>.5,wxGrip:()=>1,spawn(){},FRAME_HOOKS:hooks,ROADWEAR:{look:true,marks:[far,crack(30,.19,1)]},treePts:[],SPEEDUP:3,EXAG:1,MLNG:1,MLAT:1}); load(d,'js/enh/bumps.js','js/enh/feel.js');
    let x=0, top=0, moving=false; for(let i=0;i<180;i++){ x+=13*3/60; [S2.lng,S2.lat]=at(x,0); if(hooks[0](1/60)) moving=true; top=Math.max(top,S2.by); } A.strictEqual(S2.v,13); return [top,moving]; };
  const [up,mv]=ride(false,true); A.ok(up>.08&&mv,String(up)); A.deepStrictEqual(ride(true,true),[0,false]); A.deepStrictEqual(ride(false,false),[0,false]); });
if(process.env.SHOW) for(const [n,k] of Object.entries({thin:crack(30,.04),wide:crack(30,.07),cover:cover(30,.9),big:crack(30,.19,1)})) for(const v of [4,13,27]) for(const up of [1,3]){ const r=drive([far,k],{v,up}); console.log(n,Math.round(v*2.237)+'mph','x'+up,'up '+(r.top*100).toFixed(1)+'cm','down '+(r.low*100).toFixed(1),'tilt '+(r.tilt*57.3).toFixed(1)+'deg','swings '+r.n,'thud '+r.thud.toFixed(2)); }
