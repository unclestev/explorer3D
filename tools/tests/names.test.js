/* Business signs (js/enh/names.js): on the outside of a wall, over the business's own door, never overlapping or hanging past the wall. */
const test=require('node:test'), A=require('assert'), {page,load}=require('./load');
const c=page({YD:{safe:(n,f)=>f(),onReady(){},onTick(){}}}); load(c,'js/enh/names.js'); const {layout,wallsOf}=c.NAMES;
const box=(w,d)=>[[0,0],[w,0],[w,d],[0,d]], door=(s,y)=>({x0:s-.95,x1:s+.95,y0:y,y1:y}), T=n=>({name:n,x:0,y:0,ar:[n.length*.55,n.includes(' ')?n.length*.32:0]});
const near=(a,b,e=.01)=>A.ok(Math.abs(a-b)<e,a+' is not '+b);
test('walls face outward whichever way the outline runs, and pieces in one line are one wall',()=>{ for(const p of [box(20,10),box(20,10).reverse(),[[0,0],[8,0],[20,0],[20,10],[0,10],[0,0]]]){ const W=wallsOf(p); A.strictEqual(W.length,4);
    for(const w of W){ const x=w.a[0]+w.u[0]*w.L/2+w.n[0], y=w.a[1]+w.u[1]*w.L/2+w.n[1]; A.ok(x<0||x>20||y<0||y>10); } } });
test('one business: over its door, and on the other sides too',()=>{ const L=layout({p:box(20,12),h:5,doors:[door(6,0)]},[Object.assign(T('Shoe Shop'),{x:10,y:6})]); A.strictEqual(L.length,4); near(L[0].x,6); near(L[0].y,0); near(L[0].n[1],-1);
  for(const s of L){ A.ok(s.b>=4.2,'over the lamps'); A.ok(s.b+s.H<6.2); A.ok(s.W<=12); } });
test('a strip of shops: one sign each, over its own door, in its own stretch of wall',()=>{ const names=['Nails','Wheatland Title Company','Tropical Smoothie Cafe','Subway'], biz=names.map((n,i)=>Object.assign(T(n),{x:4+i*8,y:6}));
  const L=layout({p:box(32,12),h:5,doors:[3,11,21,29].map(s=>door(s,0))},biz); A.strictEqual(L.length,4); L.sort((a,b)=>a.x-b.x); A.deepStrictEqual(Array.from(L,s=>s.i),[0,1,2,3]);
  L.forEach((s,i)=>{ near(s.y,0); A.ok(s.x-s.W/2>0&&s.x+s.W/2<32); if(i) A.ok(L[i-1].x+L[i-1].W/2<s.x-s.W/2,'overlap'); }); A.ok(L[1].two,'a long name goes on two lines'); });
test('no sign on a wall against another building, and a tall building has it over the lobby',()=>{ const L=layout({p:box(20,12),h:30,doors:[door(10,0)],shut:(x,y)=>x>20},[T('Castle Bank')]); A.strictEqual(L.length,3); A.ok(!L.some(s=>s.n[0]>.5)); near(L[0].b,3.05); });
