/* The street network traffic drives on, and the metres scale (js/scale.js) changing under it. */
const test=require('node:test'), A=require('assert'), {town,drive,overlap,run}=require('./town');
test('the streets join up into one network',()=>{ const T=town().TRAFFIC.state; A.strictEqual(T.nodes.length,25); A.strictEqual(T.segs.length,80); A.strictEqual(T.nodes.filter(n=>n.deg===4).length,9); });

test('a scale change leaves the streets and cars where they are',()=>{ const c=town({sigs:[[0,0]]}); drive(c,20); const T=c.TRAFFIC.state, m=run(c,'MLNG');
  const ll=o=>o.map(x=>x/run(c,'MLNG')), xs=()=>[T.nodes.map(n=>n.x),T.agents.filter(a=>a.path).map(a=>a.px),T.controls.map(q=>q.x)].map(ll), a=xs(); run(c,'SCALE.fit(43.2)'); A.notStrictEqual(run(c,'MLNG'),m); const b=xs();
  a.forEach((l,i)=>l.forEach((v,j)=>A.ok(Math.abs(v-b[i][j])<1e-9)));
  for(const s of T.segs){ A.ok(Math.abs(Math.hypot(s.b.x-s.a.x,s.b.y-s.a.y)-s.len)<1e-6); A.ok(T.grid.get(Math.floor(s.a.x)+','+Math.floor(s.a.y)).includes(s.a)); }
  let hits=0; drive(c,40,L=>{ for(let i=0;i<L.length;i++) for(let j=i+1;j<L.length;j++) if(overlap(L[i],L[j])) hits++; }); A.strictEqual(hits,0); });

test('a block is the same length in Oslo as in Yorkville',()=>{ for(const lat of [41.64,59.91,-33.87]) { const L=town({lat}).TRAFFIC.state.segs; A.strictEqual(L.length,80); for(const s of L) A.ok(Math.abs(s.len-140)<1.2,lat+': '+s.len.toFixed(1)); } });
