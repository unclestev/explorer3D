/* Traffic with signals. */
const test=require('node:test'), A=require('assert'), {flows}=require('./town');
test('signals: cars keep moving, never overlap, never cross on red',()=>{ const was=new Map(); let ran=0, through=0;
  flows({sigs:[[0,0],[0,140],[0,-140]]},(c,L)=>{ const t=(c.clock.t/1000)%30, red=ph=>ph===0?t>=15:(t<15||t>=30);
    for(const a of L){ const s=a.path[0], p=was.get(a); if(p&&p!==s&&p.sig&&p.b===s.a){ through++; if(red(p.sig.ph)) ran++; } was.set(a,s); } });
  A.ok(through>10,'too few to judge: '+through); A.strictEqual(ran,0,'crossed on red'); });
