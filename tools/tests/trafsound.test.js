/* The other cars' engines follow how each one drives (js/enh/trafsound.js). */
const test=require('node:test'), A=require('assert'), {page,load,run}=require('./load');
function game(){ const c=page({FRAME_HOOKS:[],Q3:(l,m,h)=>h,SPEEDUP:3,mode:'car',S:{lng:0,lat:0,hdg:0,v:0,camB:0},MLNG:1,MLAT:1,rad:d=>d*Math.PI/180,flying:()=>false,CARS:{modely:{sound:'tesla'},garbage:{sound:'jd68'},raptor:{sound:'sc52'}},CARKEY:'explorer',CARSPEC:{sound:'ecoboost30'}});
  load(c,'js/enh/sound.js','js/enh/trafsound.js'); return c; }
/* pull away to 45 mph, hold it, brake to a stop, wait */
function trip(c,k){ const E=c.SOUND.ENG[k], q={}, out=[]; let v=0; for(let i=0;i<30*22;i++){ const t=i/30; if(t>2&&t<9) v=Math.min(20.1,v+4.2/30); else if(t>14) v=Math.max(0,v-5/30); c.TRAFSOUND.engine(E,q,v,1/30); out.push({t,v,rpm:q.rpm,load:q.load,gear:q.gear}); } return out; }
const at=(o,t)=>o[Math.round(t*30)];
test('a car pulls, shifts, settles, goes quiet braking and idles',()=>{ const c=game(); for(const k of ['explorerst','ecoboost30','amc401','sc52','l87','jd68']){ const o=trip(c,k), E=c.SOUND.ENG[k];
    A.ok(Math.abs(at(o,1.5).rpm-E.idle)<60,k+' idles'); A.ok(at(o,4).load>.6,k+' pulls: '+at(o,4).load); A.ok(at(o,4).rpm>E.idle*1.6,k+' revs'); A.ok(at(o,13).load<.35&&at(o,13).load>.05,k+' settles'); A.ok(at(o,15.5).load<.03,k+' lifts off to brake'); A.ok(at(o,21).rpm<E.idle*1.1,k+' idles again');
    for(const p of o) A.ok(p.rpm<=(E.redline||E.rated)+1&&p.rpm>=E.idle*.9,k+' '+p.rpm);
    if(E.gears){ let n=0, dn=0; for(let i=1;i<o.length;i++){ if(o[i].gear>o[i-1].gear) n++; if(o[i].gear<o[i-1].gear) dn++; } A.ok(n>=2,k+' changes up'); A.ok(n<=E.gears.length,k+' hunts: '+n); A.strictEqual(at(o,21).gear,0); } } });
test('each model has its own engine, the near ones are heard, on their own side',()=>{ const c=game(), car=(key,px,py,v,hd)=>({path:[1],fade:1,px,py,v:v*3,hd:hd||0,mesh:{userData:{real:{key}}}});
  c.TRAFFIC={state:{on:true,agents:[car('modely',10,0,10),car('garbage',-12,5,8),car('raptor',0,20,15,Math.PI),car('raptor',0,300,15),car('modely',40,30,9)]}};
  const L=c.TRAFSOUND.heard(.033); A.deepStrictEqual(Array.from(L,x=>x.k),['tesla','jd68','sc52']); A.ok(L[0].pan>.5&&L[1].pan<-.5); A.ok(L[2].dop>1.02,'coming at you: higher'); A.ok(Math.abs(L[2].v-15)<1e-6,'real speed');
  const l=L.map(c.TRAFSOUND.loud); A.ok(l[1]>l[2]*.5&&l.every(x=>x>0&&x<.3),String(l)); });
