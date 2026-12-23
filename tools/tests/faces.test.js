/* Faces for everybody who isn't you (js/enh/faces.js): people differ, stay the same person, and nothing of a face goes somewhere silly. */
const test=require('node:test'), A=require('assert'), {page,load}=require('./load');
const F=load(page({}),'js/enh/faces.js').FACES;
const someone=(R,opt)=>{ const p=a=>a[Math.floor(R()*a.length)], fem=R()<.5, o={fem,h:1.6+R()*.2,skin:p([0xf0c9a8,0xe2b48c,0xc68c62,0xa06a44,0x7a4c30]),hair:p([0x2a1c14,0x4a3020,0x7a5230,0x1a1614]),top:1,jeans:2}; o.face=F.roll(R,o,opt); return o; };

test('the same person comes back with the same face',()=>{ const o={fem:false,h:1.8,skin:0xe2b48c,hair:0x2a1c14}; A.deepStrictEqual(F.roll(F.rng(5),o,{}),F.roll(F.rng(5),o,{})); });

test('a full shop has no two people alike',()=>{ const R=F.rng(11); for(let shop=0;shop<60;shop++){ const here=[]; for(let i=0;i<8;i++) here.push(F.meet(()=>someone(R,{staff:i<2}),here));
  for(let i=0;i<8;i++) for(let j=0;j<i;j++) A.ok(F.like(here[i],here[j])<.8,`shop ${shop}: ${i} and ${j}`); } });

test('every hair style and beard turns up, for men and for women',()=>{ const R=F.rng(3), seen={m:new Set(),f:new Set()}, beards=new Set(); for(let i=0;i<3000;i++){ const o=someone(R,{}); seen[o.fem?'f':'m'].add(o.face.style); beards.add(o.face.beard); if(o.fem) A.strictEqual(o.face.beard,'none'); }
  A.strictEqual(seen.m.size,F.MEN.length); A.strictEqual(seen.f.size,F.WOMEN.length); A.strictEqual(beards.size,6); });

test('students are young: no beards, bald heads, gray hair or hats',()=>{ const R=F.rng(9); for(let i=0;i<2000;i++){ const f=someone(R,{young:true}).face; A.ok(f.beard==='none'&&f.style!=='bald'&&f.gray==null&&f.hat==='none'); } });

test('a face changes by millimetres, and the top of the head and the collar not at all',()=>{ const R=F.rng(21);
  for(let i=0;i<200;i++){ const o=someone(R,{}), s=o.face.shape, e=o.fem?[-.0294,1.6121]:[-.094,1.686];
    for(const z of [.05,.1,-.2]){ const p=[.03,e[0],e[1]+z]; A.deepStrictEqual([...F.warp(s,o.fem,p)],p); }
    for(let z=-.12;z<.04;z+=.01) for(let x=-.07;x<.071;x+=.01){ const p=[x,e[0]-.03,e[1]+z], q=F.warp(s,o.fem,p); A.ok(Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2])<.02); } } });
