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
test('sliding, garage and red school doors: real corners, meeting in the middle, inside their opening',()=>{ const a=game(), sound=q=>q.p.every(p=>p.every(Number.isFinite))&&q.n.every(Number.isFinite)&&Number.isFinite(q.k), xs=(L,f)=>{ const v=L.filter(f).flatMap(q=>q.p.map(p=>p[0])); return [Math.min(...v),Math.max(...v)]; };
  for(const W of [1.8,2.1]) for(const far of [false,true]){ const g=a.made({k:'slide',st:0,c:'#dfe2e4',tc:'#dfe2e4',m:'#c3c8cc',lit:1,W,sl:1.06,sr:0},far); A.ok(g.trim.concat(g.leaf).every(sound));
    const [l0,l1]=xs(g.leaf,q=>q.i===1), [r0,r1]=xs(g.leaf,q=>q.i===-1), pair=[[l0,l1],[r0,r1]].sort((p,q)=>p[0]-q[0]);
    A.ok(pair[0][0]>=-W/2-.01&&pair[1][1]<=W/2+.01,'leaf outside its opening'); A.ok(Math.abs(pair[0][1])<.02&&Math.abs(pair[1][0])<.02,'leaves do not meet'); }
  for(let st=0;st<3;st++) for(const win of [false,true]) for(const W of [2.4,4.9]){ const F={k:'gar',st,win,W,H:2.15,c:'#cfc8b8',tc:'#ffffff'}, n=a.made(F,false), f=a.made(F,true); A.ok(n.trim.concat(n.leaf,f.trim,f.leaf).every(sound));
    for(const q of n.leaf) for(const p of q.p) A.ok(Math.abs(p[0])<=W/2+.001&&p[1]>=-.001&&p[1]<=2.151); A.ok(f.leaf.length<n.leaf.length); }
  for(const hw of [1,1.4]){ const g=a.made({k:'glass',st:0,c:'#8a1f26',tc:'#8a1f26',m:'#c3c8cc',lit:0,hw},false); A.ok(g.trim.concat(g.leaf).every(sound)); const [x0,x1]=xs(g.leaf,()=>true); A.ok(x0<-hw+.05&&x0>=-hw-.01&&x1>hw-.05&&x1<=hw+.01); } });
