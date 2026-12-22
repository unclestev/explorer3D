/* Window treatments (js/enh/windows.js): one kind and colour per building, always the same after a reload, a sensible mix over a town. */
const test=require('node:test'), A=require('assert'), {page,load}=require('./load');
const game=()=>{ const c=page({hash:(a,b)=>{ let h=(a*374761393+b*668265263)|0; h=Math.imul(h^(h>>>13),1274126177); return ((h^(h>>>16))>>>0)/4294967296; },map:{on(){},getLayer:()=>null}}); c.YD={onReady(){},safe:(n,f)=>f()}; return load(c,'js/enh/windows.js').WINDOWS; };
test('a building keeps its treatment, windows stay between open and shut, and every kind turns up',()=>{ const a=game(), b=game(), seen={};
  for(let s=1;s<4000;s+=7) for(const k of ['house','office','school','shop']){ const L=a.look(s,k); A.deepStrictEqual({...L},{...b.look(s,k)}); A.match(L.c,/^#[0-9a-f]{6}$/); if(k==='house') seen[L.t]=(seen[L.t]||0)+1; for(let i=0;i<5;i++){ const p=a.pull(L,s,i); A.ok(p>=0&&p<=1); } }
  for(const t of ['blinds','curtains','shade','sheer','shutters']) A.ok(seen[a.TREAT[t]]>15,t+' missing'); });
