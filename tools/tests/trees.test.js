/* Trees (js/enh/trees.js): each one always the same, sound shapes in every season, limbs that grow out of the trunk, and Christmas strings (js/enh/holiday.js) that lie on them. */
const test=require('node:test'), A=require('assert'), {page,load}=require('./load');
const game=()=>{ const c=page({hash:(a,b)=>{ let h=(a*374761393+b*668265263)|0; h=Math.imul(h^(h>>>13),1274126177); return ((h^(h>>>16))>>>0)/4294967296; },map:{on(){},getLayer:()=>null},FRAME_HOOKS:[],URLSearchParams,SCALE:{on(){}}}); c.YD={onReady(){},onTick(){},safe:(n,f)=>f(),job(){}}; load(c,'js/enh/trees.js'); c.TREES.state.season='bare'; return c; };
const fin=a=>Array.from(a).every(Number.isFinite), SEASONS=['summer','fall','bare'];
test('every kind, season and distance is a sound shape, lighter the farther it is',()=>{ const T=game().TREES;
  for(const k of T.KINDS) for(let v=0;v<T.NV;v++) for(const s of SEASONS){ const n=T.shape(k,v,s,0), m=T.shape(k,v,s,1);
    for(const M of [n,m]){ A.ok(M.I.length&&M.I.length%3===0&&fin(M.V),k+s); const c=M.V.length/N(M); A.ok(Number.isInteger(c)&&Array.from(M.I).every(i=>i<c),k+s+' index'); }
    A.ok(m.I.length<n.I.length*.6,k+s+' middle distance is not lighter'); A.ok(n.I.length/3<3200,k+s+' too heavy'); } });
const N=M=>{ const top=Math.max(...M.I)+1; return M.V.length/top; };
test('a tree keeps its shape, and its limbs start at the trunk',()=>{ const a=game().TREES, b=game().TREES;
  for(const kind of ['maple','oak','birch']) for(let i=0;i<40;i++){ const t={lng:-88.4,lat:41.6,seed:i*7919+3,kind,H:7}, K=a.skeleton({...t}); A.strictEqual(JSON.stringify(K),JSON.stringify(b.skeleton({...t})));
    A.ok(K.H>5&&K.H<9.5&&K.fork>0&&K.fork<K.H,kind); const trunk=K.limbs[0].p.concat(K.limbs[1].p);
    for(const L of K.limbs){ A.strictEqual(L.p.length,L.r.length); A.ok(L.p.every(fin)&&fin(L.r)&&L.r.every(r=>r>0)); }
    for(const L of K.limbs.slice(2)){ const p=L.p[0]; let d=9; for(let j=1;j<trunk.length;j++) for(let f=0;f<=1;f+=.05) d=Math.min(d,Math.hypot(...[0,1,2].map(n=>trunk[j-1][n]+(trunk[j][n]-trunk[j-1][n])*f-p[n]))); A.ok(d<.25,kind+' limb off the trunk by '+d); } } });
test('a draped Christmas string climbs, and touches the branches it hangs from',()=>{ const c=game(), H=load(c,'js/enh/holiday.js').HOLIDAY;
  for(const kind of ['maple','oak','birch']) for(let i=0;i<40;i++){ const t={seed:i*104729+11,kind,H:7.4}; t.sk=c.TREES.skeleton(t); const P=H.garland(t), all=t.sk.limbs.concat(t.sk.twigs); A.ok(P.length>=6&&P.every(fin),kind+' string of '+P.length);
    A.ok(P[P.length-1][2]>P[0][2]+1.5,'does not climb');
    for(const p of P.slice(0,-1)){ let d=9; for(const L of all) for(let j=1;j<L.p.length;j++){ const u=L.p[j-1], w=L.p[j], e=[0,1,2].map(n=>w[n]-u[n]), f=Math.max(0,Math.min(1,e.reduce((s,x,n)=>s+x*(p[n]-u[n]),0)/(e.reduce((s,x)=>s+x*x,0)||1))); d=Math.min(d,Math.hypot(...[0,1,2].map(n=>u[n]+e[n]*f-p[n]))); } A.ok(d<.1,'hangs in the air by '+d); } } });
