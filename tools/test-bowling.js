/* node tools/test-bowling.js — scoring, pin action and lane fitting of js/enh/bowlingcore.js, without the game */
const fs=require('fs'), vm=require('vm'), path=require('path');
const win=global.window={}; vm.runInThisContext(fs.readFileSync(path.join(__dirname,'..','js','enh','bowlingcore.js'),'utf8'));
const B=win.BOWLCORE; let fail=0;
const ok=(c,m)=>{ if(!c){ fail++; console.log('FAIL',m); } };
ok(B.sheet(Array(12).fill(10)).total===300,'perfect game');
ok(B.sheet(Array(21).fill(5)).total===150,'all spares');
ok(B.sheet(Array(20).fill(0)).done,'gutter game done');
ok(B.sheet([10,3,4]).total===24,'strike bonus');
ok(B.sheet(Array(18).fill(0).concat([10,3])).fresh===false,'10th: after X then 3, same rack');
ok(B.sheet(Array(18).fill(0).concat([7,3])).fresh===true,'10th: after spare, new rack');

const rnd=(s=>()=>(s=(s*16807)%2147483647)/2147483647)(7);
function rate(o,n){ let pins=0,strikes=0; for(let i=0;i<n;i++){ const S=B.simulate(Object.assign({},o,{x0:o.x0+(rnd()-.5)*.03,aim:o.aim+(rnd()-.5)*.004,speed:o.speed+(rnd()-.5)*.3}));
    const d=S.pins.filter(p=>p.down).length; pins+=d; if(d===10) strikes++; } return {avg:+(pins/n).toFixed(2),strike:+(strikes/n).toFixed(2)}; }
/* aim straight at x=target at the head pin from x0 */
const line=(x0,t)=>Math.atan((t-x0)/B.DIM.LEN);
for(const [n,x0,t,hook,sp] of [['head on',0,0,0,7],['pocket straight',.3,.08,0,7],['pocket from right',.42,.08,0,7],['hook',.3,.36,-.55,7],['edge 10 pin',0,.46,0,7],['slow pocket',.3,.08,0,5]])
  console.log(n.padEnd(20),JSON.stringify(rate({x0,aim:line(x0,t),hook,speed:sp},200)));
ok(rate({x0:0,aim:0,hook:0,speed:7},100).avg>6,'head on knocks plenty');
ok(B.simulate({x0:.5,aim:.05,speed:7}).pins.every(p=>!p.down),'gutter ball scores nothing');

const rect=(w,d,a)=>[[0,0],[w,0],[w,d],[0,d]].map(([x,y])=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)]);
for(const [w,d,want] of [[40,35,0],[100,40,54],[20,30,8],[16,26,0],[10,14,0],[30,60,0]]){
  const p=rect(w,d,.3), t=Date.now(), L=B.layout(p,[],want);
  console.log(w+'x'+d+' want '+want+' ->',L?L.n+' lanes, scale '+L.s+', approach '+L.appr+', behind '+L.behind.toFixed(1):'none',(Date.now()-t)+' ms'); }
process.exit(fail?1:0);
