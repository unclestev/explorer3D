/* js/enh/shopcore.js: the menus, how things are made, the line and the way between the tables */
const test=require('node:test'), assert=require('node:assert'), {page,load}=require('./load.js');
const C=load(page(),'js/enh/shopcore.js').SHOPCORE;

test('everything on both menus can be ordered, named and made',()=>{
  for(const shop of ['coffee','ice']) for(const m of C.MENU[shop]){ const it=C.make(shop,m.id,{flav:[3,1],size:2}), r=C.recipe(it);
    assert.ok(C.label(it).length>3); assert.equal(it.flav.length,m.scoops||0); assert.ok(r.length>1); assert.equal(r[r.length-1][0],'pick');
    const t=r.reduce((a,s)=>a+s[1],0); assert.ok(t>2&&t<12,m.id+' takes '+t+' s'); }
});
test('the staff call out what you asked for',()=>{
  assert.equal(C.label(C.make('coffee','latte',{size:0})),'small latte');
  assert.equal(C.label(C.make('ice','cone2',{flav:[0,1]})),'double cone, vanilla and chocolate');
  assert.equal(C.label(C.make('ice','cone2',{flav:[2,2]})),'double cone, strawberry');
  assert.equal(C.label(C.make('ice','shake',{flav:[1]})),'chocolate milkshake');
});
test('cups fit a cup holder; cones and bags do not',()=>{
  assert.ok(C.fits(C.make('coffee','latte'))); assert.ok(C.fits(C.make('ice','cup1'))); assert.ok(C.fits(C.make('ice','shake')));
  assert.ok(!C.fits(C.make('ice','cone1'))); assert.ok(!C.fits(C.make('coffee','muffin'))); assert.ok(!C.fits(null));
});
test('an unknown thing is not an order, and odd answers are tidied',()=>{
  assert.equal(C.make('coffee','soup'),null); assert.equal(C.make('coffee','latte',{size:9}).size,2); assert.deepEqual([...C.make('ice','cone2',{flav:[99]}).flav],[99%16,99%16]);
});
test('first come, first served',()=>{ const L=C.newLine(); L.join('a'); L.join('you'); L.join('b'); L.join('you');
  assert.equal(L.length,3); assert.equal(L.pos('you'),1); L.leave('a'); assert.equal(L.first(),'you'); assert.equal(L.leave('zz'),false); });
/* a 6 x 6 m room, a wall across the middle with a gap at the right */
const wall=(u,v)=>!(v>2.8&&v<3.2&&u<5);
test('people walk round things, never through them',()=>{ const g=C.grid(0,0,6,6,.25,wall), p=C.path(g,[1,1],[1,5]);
  assert.ok(p.length>=3); assert.deepEqual([...p[0]],[1,1]); assert.deepEqual([...p[p.length-1]],[1,5]);
  for(let i=1;i<p.length;i++) for(let t=0;t<=1;t+=.02){ const u=p[i-1][0]+(p[i][0]-p[i-1][0])*t, v=p[i-1][1]+(p[i][1]-p[i-1][1])*t; assert.ok(wall(u,v),'through the wall at '+u+','+v); } });
test('no way there is no path; a chair is reached from the free spot beside it',()=>{
  assert.equal(C.path(C.grid(0,0,6,6,.25,(u,v)=>v<2.8||v>3.2),[1,1],[1,5]),null);
  const p=C.path(C.grid(0,0,6,6,.25,(u,v)=>Math.hypot(u-3,v-3)>.6),[1,1],[3,3]); assert.deepEqual([...p[p.length-1]],[3,3]); });
