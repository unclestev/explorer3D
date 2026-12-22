/* Saving: full storage (js/store.js), last spot (savepos.js), backup and restore (comfort.js). */
const test=require('node:test'), A=require('assert'), {page,load,run}=require('./load');
const quiet={warn(){},log(){}};

test('a full storage gives up saved map lookups, not progress',()=>{ const c=load(page({console:quiet}),'js/store.js'); c.Storage.limit=1000;
  c.localStorage.setItem('ydPark:1','x'.repeat(900)); c.localStorage.setItem('ydProg','p'.repeat(500));
  A.strictEqual(c.localStorage.getItem('ydProg').length,500); A.strictEqual(c.localStorage.getItem('ydPark:1'),null); });

test('when it still does not fit you are told once and the caller finds out',()=>{ const c=load(page({console:quiet}),'js/store.js'); c.Storage.limit=100;
  for(let i=0;i<3;i++) A.throws(()=>c.localStorage.setItem('ydProg','p'.repeat(500))); A.strictEqual(c.toasts.length,1); });

test('settings and progress are never treated as map lookups',()=>{ const c=load(page({}),'js/store.js');
  for(const k of ['ydProg','ydPos','ydCar','ydQual','ydTraffic','ydTrafLvl','ydSat','ydXmas','ydStores']) A.ok(!c.STORE.isCache(k),k); });

const spot=(extra)=>load(page(Object.assign({mode:'car',S:{lat:41.65,lng:-88.44,hdg:-10}},extra)),'js/store.js','js/enh/savepos.js');
test('the last spot is saved, and never a broken one',()=>{ const c=spot(); c.SAVEPOS.save(true); const p=JSON.parse(c.localStorage.getItem('ydPos')); A.deepStrictEqual([p.lat,p.lng,p.hdg],[41.65,-88.44,350]);
  c.S.lat=NaN; c.SAVEPOS.save(true); A.strictEqual(JSON.parse(c.localStorage.getItem('ydPos')).lat,41.65); });
test('on foot, the parked car is what is remembered',()=>{ const c=spot({mode:'walk',WALK:{parkedAt:{lat:41.7,lng:-88.5,hdg:90}}}); c.SAVEPOS.save(true); A.strictEqual(JSON.parse(c.localStorage.getItem('ydPos')).lat,41.7); });

const comfort=()=>load(page({console:quiet}),'js/store.js','js/enh/comfort.js');
test('a backup comes back the same, without map lookups or the YouTube key',()=>{ const c=comfort(), L=c.localStorage;
  L.setItem('ydProg','{"a":1}'); L.setItem('ydCar','xlt'); L.setItem('ydPark:9','big'); L.setItem('ydTubeKey','secret'); L.setItem('other','keep');
  const b=JSON.stringify(c.COMFORT.dump()); A.ok(!/secret|big/.test(b)); L.setItem('ydCar','changed'); L.setItem('ydNew','1');
  A.ok(c.COMFORT.restore(c.COMFORT.check(JSON.parse(b)))); A.strictEqual(L.getItem('ydCar'),'xlt'); A.strictEqual(L.getItem('ydNew'),null); A.strictEqual(L.getItem('other'),'keep'); });
test('a file that is not a backup is refused',()=>{ const c=comfort(); for(const o of [null,{},{game:'Other',backup:1,data:{ydA:'1'}},{game:'Yorkville Driver',backup:1,data:{evil:'1'}},{game:'Yorkville Driver',backup:1,data:{ydCar:5}}]) A.strictEqual(c.COMFORT.check(o),null); });
test('a backup that does not fit leaves everything as it was',()=>{ const c=comfort(), L=c.localStorage; L.setItem('ydCar','mine'); c.Storage.limit=200; A.strictEqual(c.COMFORT.restore({ydProg:'x'.repeat(900)}),false); A.strictEqual(L.getItem('ydCar'),'mine'); });
