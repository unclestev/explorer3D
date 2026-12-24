/* A counter in a corner of a bigger room (owner 2026-12-23: bowling alleys and school cafeterias), and the pro shop's and the car wash's own staff */
const test=require('node:test'), assert=require('node:assert/strict'), {page,load,read}=require('./load.js');
const c=page({YD:{safe:(n,f)=>f(),onTick(){},onReady(){}},FRAME_HOOKS:[],S:{lat:0,lng:0},QL:1}); load(c,'js/enh/shopcore.js','js/enh/interiors.js'); const C=c.SHOPCORE, I=c.INTERIOR;
const room=(w,d)=>({p:[[-w/2,0],[w/2,0],[w/2,d],[-w/2,d]],doors:[{ei:0,s0:w/2-1,s1:w/2+1,x0:-1,y0:0,x1:1,y1:0,nx:0,ny:-1}],kx:1,ky:1,cx:0,cy:0,key:'r',area:w*d});
const opt=o=>Object.assign({F:[0,1],to:[0,0],k:'t',ok:()=>true},o);
test('the corner has its back on a wall, lies inside the room, off the door, with a way to the door',()=>{ for(const [w,d] of [[30,30],[14,20],[60,25]]){ const s=I.nookSpot(room(w,d),opt()); assert.ok(s,w+'x'+d);
  for(const q of s.ring) assert.ok(Math.abs(q[0])<=w/2+.3&&q[1]>-.3&&q[1]<=d+.3,q.join()); const bx=s.O[0]+s.N[0]*s.d, by=s.O[1]+s.N[1]*s.d; assert.ok(Math.min(w/2-Math.abs(bx),by,d-by)<.8,'its back is '+[bx,by].join()); assert.ok(s.way.length>1);
  const e=s.way[s.way.length-1]; assert.ok(Math.hypot(e[0],e[1])<2,'the way ends at '+e.join()); } });
test('it keeps off floor that is taken (the lanes), and there is none where nothing is free',()=>{ const s=I.nookSpot(room(30,30),opt({ok:(x,y)=>y<14})); assert.ok(s); for(const q of s.ring) assert.ok(q[1]<14.6,q.join()); assert.equal(I.nookSpot(room(30,30),opt({ok:()=>false})),null); assert.equal(I.nookSpot(room(4,4),opt()),null); });
test('each place has its own staff and things',()=>{ for(const [t,id] of [['bowling','bowl'],['cafeteria','school'],['proshop','proshop'],['carwash','washer']]) assert.equal(C.profileOf(t,'','').id,id);
  assert.ok(C.PROFILES.bowl.menu.find(m=>m.id==='bshoes').dry); let s=1; const R=()=>(s=s*16807%2147483647)/2147483647; for(let i=0;i<200;i++) for(const l of C.meal('bowl',R)) assert.notEqual(l.m.id,'bshoes','nobody eats shoes'); });
test('checking in with the golf pro starts the round',()=>{ const runs=C.PROFILES.proshop.does.filter(d=>d.run).map(d=>d.run); assert.deepEqual([...runs].sort(),[18,9]); assert.match(read('js/enh/servicelife.js'),/GOLFROUND\.here\(s\.run\)/); assert.match(read('js/enh/golfround.js'),/here:n=>/); });
