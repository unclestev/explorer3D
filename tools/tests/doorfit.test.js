/* Doors (js/enh/doorfit.js): one design and trim per building, always the same after a reload, every design turns up, and each is a sound shape. */
const test=require('node:test'), A=require('assert'), {page,load}=require('./load');
const game=()=>{ const c=page({hash:(a,b)=>{ let h=(a*374761393+b*668265263)|0; h=Math.imul(h^(h>>>13),1274126177); return ((h^(h>>>16))>>>0)/4294967296; },map:{on(){},getLayer:()=>null}}); c.YD={onReady(){},safe:(n,f)=>f()}; return load(c,'js/enh/doorfit.js').DOORFIT; };
const kinds=[{house:1,c:'#6b2f2a',tc:'#f1efe9',step:.17},{house:1,c:'#5a4632',tc:'#f1efe9',side:1},{steel:true},{steel:false,lit:true}];
test('a building keeps its door, and every design turns up',()=>{ const a=game(), b=game(), seen={};
  for(let s=1;s<3000;s+=7) for(const o of kinds){ const F=a.of(s,o); A.deepStrictEqual({...F},{...b.of(s,o)}); seen[F.k+F.st]=1; seen[F.k+'trim'+F.tr]=1; A.match(F.c,/^#[0-9a-f]{6}$/); }
  for(const k of ['house0','house1','house2','house3','house4','glass0','glass1','steel0','steel1','housetrim0','housetrim1','housetrim2']) A.ok(seen[k],k+' missing'); });
test('every design has real corners, stays in its opening and the far one is much lighter',()=>{ const a=game();
  for(const o of kinds) for(let st=0;st<(o.house?5:2);st++) for(let tr=0;tr<(o.house?3:1);tr++){ const F=Object.assign({},a.of(5,o),{st,tr}), n=a.made(F,false), f=a.made(F,true);
    for(const q of n.trim.concat(n.leaf,f.trim,f.leaf)) A.ok(q.p.every(p=>p.every(Number.isFinite))&&q.n.every(Number.isFinite)&&Number.isFinite(q.k));
    for(const q of n.leaf) for(const p of q.p) A.ok(Math.abs(p[0])<=.88&&p[1]>=0&&p[1]<=2.13&&p[2]>0&&p[2]<.3,F.k+st+' '+p);
    A.ok(f.trim.length+f.leaf.length<(n.trim.length+n.leaf.length)*.6,F.k+st); } });
