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

const spot=(extra)=>load(page(Object.assign({mode:'car',dirty:false,S:{lat:41.65,lng:-88.44,hdg:-10}},extra)),'js/store.js','js/enh/savepos.js');
test('the last spot is saved, and never a broken one',()=>{ const c=spot(); c.SAVEPOS.save(true); const p=JSON.parse(c.localStorage.getItem('ydPos')); A.deepStrictEqual([p.lat,p.lng,p.hdg],[41.65,-88.44,350]);
  c.S.lat=NaN; c.SAVEPOS.save(true); A.strictEqual(JSON.parse(c.localStorage.getItem('ydPos')).lat,41.65); });
/* back where you were after a refresh (owner 2026-12-23) */
const FOOT={lng:-88.4401,lat:41.6502,hdg:200,yaw:5,pit:-10,view:'fp',in:'a,b#u1',biz:1};
test('on foot, both you and the parked car are remembered',()=>{ const c=spot({mode:'walk',WALK:{parkedAt:{lat:41.7,lng:-88.5,hdg:90},spot:()=>Object.assign({},FOOT)}}); c.SAVEPOS.save(true); const p=JSON.parse(c.localStorage.getItem('ydPos'));
  A.deepStrictEqual([p.lat,p.lng,p.hdg],[41.7,-88.5,90]); A.deepStrictEqual(p.foot,FOOT); });
test('a few steps, going inside or changing the view is saved; standing still is not',()=>{ const f=Object.assign({},FOOT); const c=spot({mode:'walk',WALK:{parkedAt:{lat:41.7,lng:-88.5,hdg:90},spot:()=>Object.assign({},f)}}), L=c.localStorage;
  c.SAVEPOS.save(true); L.setItem('ydPos','x'); c.SAVEPOS.save(false); A.strictEqual(L.getItem('ydPos'),'x');
  for(const ch of [{lat:f.lat+1e-5},{view:'chase'},{in:'c,d'},{lvl:1}]){ L.setItem('ydPos','x'); Object.assign(f,ch); c.SAVEPOS.save(false); A.notStrictEqual(L.getItem('ydPos'),'x',JSON.stringify(ch)); } });
test('nothing is saved over your spot while the game is still opening',()=>{ const seen=[]; let go=null; const c=spot({START:{lat:FOOT.lat,lng:FOOT.lng,hdg:200,foot:FOOT,park:{lat:41.7,lng:-88.5,hdg:90}},WALK:{resume:(f,p)=>{ seen.push([f,p]); return true; }},
    document:{readyState:'loading',hidden:false,getElementById:()=>null,addEventListener:(n,f)=>{ if(n==='DOMContentLoaded') go=f; }}});
  c.SAVEPOS.save(true); A.strictEqual(c.localStorage.getItem('ydPos'),null); go(); A.deepStrictEqual(seen,[[FOOT,{lat:41.7,lng:-88.5,hdg:90}]]); c.SAVEPOS.save(true); A.ok(c.localStorage.getItem('ydPos')); });
test('if walking did not load you start in the car, where it was parked',()=>{ const c=spot({START:{lat:FOOT.lat,lng:FOOT.lng,hdg:200,foot:FOOT,park:{lat:41.7,lng:-88.5,hdg:90}}}); A.deepStrictEqual([c.S.lat,c.S.lng,c.S.hdg],[41.7,-88.5,90]); });
const {read}=require('./load'), SRC=read('js/game.js').replace(/\r/g,''), OPEN=SRC.slice(SRC.indexOf('const RAGING_WAVES='),SRC.indexOf('SCALE.fit(START.lat)'));
const start=(keys,type)=>{ const c=page({console:quiet,performance:{now:()=>0,getEntriesByType:()=>[{type}]}}); for(const k in keys) c.localStorage.setItem(k,keys[k]); return JSON.parse(JSON.stringify(run(c,OPEN+';START'))); };
test('opening the game: on foot, in the boat, in the car, and a broken save',()=>{ const car={lng:-88.5,lat:41.7,hdg:90}, pos=o=>({ydPos:JSON.stringify(Object.assign({},car,o))});
  const w=start(pos({foot:FOOT})); A.deepStrictEqual([w.lat,w.lng,w.foot,w.park],[FOOT.lat,FOOT.lng,FOOT,car]);
  A.deepStrictEqual(start(pos({boat:1})),Object.assign({boat:true},car)); A.deepStrictEqual(start(pos({})),Object.assign({boat:false},car));
  const b=start(pos({foot:{lat:null}})); A.ok(!b.foot); A.strictEqual(b.lat,41.7); });
test('Start at = Random place: a refresh stays where you are, opening the game does not',()=>{ const k={ydStart:'random',ydPos:'{"lng":-88.5,"lat":41.7,"hdg":90}'};
  A.strictEqual(start(k,'reload').lat,41.7); A.ok(start(k,'navigate').place); A.strictEqual(start(Object.assign({ydStartOnce:'last'},k),'navigate').lat,41.7); A.ok(start(Object.assign({ydStartOnce:'random'},k),'reload').place); });

const comfort=()=>load(page({console:quiet}),'js/store.js','js/enh/comfort.js');
test('a backup comes back the same, without map lookups or the YouTube key',()=>{ const c=comfort(), L=c.localStorage;
  L.setItem('ydProg','{"a":1}'); L.setItem('ydCar','xlt'); L.setItem('ydPark:9','big'); L.setItem('ydTubeKey','secret'); L.setItem('other','keep');
  const b=JSON.stringify(c.COMFORT.dump()); A.ok(!/secret|big/.test(b)); L.setItem('ydCar','changed'); L.setItem('ydNew','1');
  A.ok(c.COMFORT.restore(c.COMFORT.check(JSON.parse(b)))); A.strictEqual(L.getItem('ydCar'),'xlt'); A.strictEqual(L.getItem('ydNew'),null); A.strictEqual(L.getItem('other'),'keep'); });
test('a file that is not a backup is refused',()=>{ const c=comfort(); for(const o of [null,{},{game:'Other',backup:1,data:{ydA:'1'}},{game:'Yorkville Driver',backup:1,data:{evil:'1'}},{game:'Yorkville Driver',backup:1,data:{ydCar:5}}]) A.strictEqual(c.COMFORT.check(o),null); });
test('a backup that does not fit leaves everything as it was',()=>{ const c=comfort(), L=c.localStorage; L.setItem('ydCar','mine'); c.Storage.limit=200; A.strictEqual(c.COMFORT.restore({ydProg:'x'.repeat(900)}),false); A.strictEqual(L.getItem('ydCar'),'mine'); });
