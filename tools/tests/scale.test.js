/* Distances: js/scale.js, and that every module that uses the metres scale copes when it changes. */
const test=require('node:test'), A=require('assert'), fs=require('fs'), path=require('path'), {page,load,run,read,ROOT}=require('./load');
const game=()=>load(page({}),'js/scale.js');
/* true metres per degree of longitude on the WGS84 earth */
const real=lat=>{ const p=lat*Math.PI/180; return Math.PI/180*6378137*Math.cos(p)/Math.sqrt(1-.00669438*Math.sin(p)**2); };

test('Yorkville keeps exactly its old scale',()=>{ const c=game();
  A.strictEqual(run(c,'MLNG'),111320*Math.cos(41.64*Math.PI/180)); A.strictEqual(run(c,'SCALE.fit(41.70)'),false); });

test('east-west distances are right all over the world',()=>{
  for(const [name,lat,max] of [['Yorkville',41.64,.004],['Quito',-.18,.004],['Miami',25.76,.004],['Tokyo',35.68,.005],['London',51.5,.007],['Oslo',59.91,.01],['Tromso',69.65,.015],['Sydney',-33.87,.005],['Ushuaia',-54.8,.01]]){
    const c=game(); run(c,`SCALE.fit(${lat})`); const e=Math.abs(run(c,'MLNG')/real(lat)-1); A.ok(e<max,`${name} is off by ${(e*100).toFixed(2)}%`); } });

test('driving north, the scale never drifts more than 1% (to 60 degrees)',()=>{ const c=game();
  for(let lat=0;lat<60;lat+=.01){ run(c,`SCALE.fit(${lat})`); A.ok(Math.abs(run(c,'MLNG')/real(lat)-1)<.0105,'at '+lat); } });

test('driving along the edge of a band does not flip back and forth',()=>{ const c=game(); let n=0; run(c,'n=0; SCALE.on(()=>n++)');
  for(let i=0;i<200;i++) run(c,`SCALE.fit(41.89+${i%2?.01:-.01})`); A.ok(run(c,'n')<=1); });

test('listeners get the ratio, positions stay put, one failure does not stop the rest',()=>{ const c=game(); c.console={warn(){}};
  run(c,'lng=-88.4; x=lng*MLNG; SCALE.on(()=>{ throw new Error("x"); }); SCALE.on(r=>x*=r); SCALE.fit(59.9)'); A.ok(Math.abs(run(c,'x/MLNG')+88.4)<1e-9); });

/* A module that keeps x = lng*MLNG between frames must register with SCALE.on. These were read and only use it within one call. */
const SAFE=new Set(['ambience','trafsound','autopilot','challenges','cockpit','drivethru','dslights','feel','carwash','washfx','carts','garbage','threerow'].map(n=>n+'.js'));
test('every module that uses MLNG handles a scale change',()=>{
  for(const f of fs.readdirSync(path.join(ROOT,'js/enh')).filter(f=>f.endsWith('.js'))){ const s=read('js/enh/'+f).replace(/\/\*[\s\S]*?\*\//g,'');
    if(/\bMLNG\b/.test(s)) A.ok(/SCALE\.on\(/.test(s)||SAFE.has(f),`${f} uses MLNG: keep positions as lng/lat, or register with SCALE.on (then see js/scale.js)`); }
  A.ok(!/const [^;\n]*\bMLNG=/.test(read('js/game.js')),'game.js must not fix MLNG again'); });

test('a change waits for a running background job, but not for ever',()=>{ const c=game();
  A.strictEqual(run(c,'SCALE.fit(41.95,true)'),false); A.strictEqual(run(c,'SCALE.fit(41.95,false)'),true); const d=game(); A.strictEqual(run(d,'SCALE.fit(42.10,true)'),true); });
