/* Riding along in a friend's car (js/enh/ride.js): who gets which seat */
const test=require('node:test'), assert=require('node:assert/strict'), {page,load}=require('./load.js');
const c=page({location:{hostname:'example.org',search:'',hash:''}}); load(c,'js/enh/ride.js'); const R=c.RIDE.rules;
test('the next one in gets the front passenger seat, then the back seats, until it is full',()=>{ const L=[]; for(let id=2;id<=5;id++){ const s=R.free(L,1,'escalade',id); assert.equal(s,id-1); L.push({id,of:1,seat:s}); } assert.equal(R.free(L,1,'escalade',6),0); });
test('a seat somebody left is taken first; people in another car do not count',()=>{ assert.equal(R.free([{id:2,of:1,seat:2},{id:3,of:4,seat:1}],1,'modely',5),1); });
test('vehicles with fewer seats: two in the time machine and the garbage truck, nobody beside you on the tractor',()=>{ for(const k of ['timemachine','garbage','golfcart']){ assert.equal(R.free([],1,k,2),1); assert.equal(R.free([{id:2,of:1,seat:1}],1,k,3),0); } assert.equal(R.free([],1,'tractor',2),0); });
test('two in one seat at the same moment: exactly one of them moves on',()=>{ const L=[{id:2,of:1,seat:1},{id:3,of:1,seat:1}], b=[2,3].map(id=>R.bumped(L,1,1,id)); assert.deepEqual(b,[false,true]); assert.equal(R.free(L,1,'raptor',3),2); });
test('no two seats are in one place, the passenger sits opposite the driver, the back is behind',()=>{ const e=[-.42,1.5,-.1], P=[0,1,2,3,4].map(s=>R.spot(e,s)); assert.ok(Math.abs(P[1][0]-.84)<1e-9); for(let i=0;i<5;i++) for(let j=0;j<i;j++) assert.ok(Math.hypot(P[i][0]-P[j][0],P[i][2]-P[j][2])>.4); for(const s of [2,3,4]) assert.ok(P[s][2]>.7); });
test('nothing to do with multiplayer off: no riding, nothing in the way',()=>{ assert.equal(c.RIDE.on,false); assert.equal(c.RIDE.near(),null); });
