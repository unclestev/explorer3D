/* js/enh/lotphoto.js: planting in a parking lot from a satellite picture. Run: node --test tools/tests/lotphoto.test.js */
'use strict';
const test=require('node:test'), A=require('node:assert');
globalThis.window=globalThis; globalThis.localStorage={getItem:()=>null,setItem(){}}; require('../../js/enh/lotphoto.js'); const {detect}=globalThis.LOTPHOTO;
const M=.22, W=400, H=300, ASPH=[105,101,106], GRASS=[84,78,60], LAWN=[90,110,60];
function pic(shapes,bg=ASPH){ const d=new Uint8ClampedArray(W*H*4); let s=7; for(let y=0;y<H;y++) for(let x=0;x<W;x++){ let c=bg; for(const f of shapes){ const q=f(x*M,y*M); if(q) c=q; } s=(s*16807)%2147483647; const n=(s%21)-10; for(let i=0;i<3;i++) d[(y*W+x)*4+i]=c[i]+n; d[(y*W+x)*4+3]=255; } return d; }
const box=(x0,y0,x1,y1,c)=>(x,y)=>x>=x0&&x<=x1&&y>=y0&&y<=y1?c:null, full=new Uint8Array(W*H).fill(1), run=(s,bg,L=full)=>detect(pic(s,bg),W,H,M,L);
const bb=r=>[Math.min(...r.map(p=>p[0])),Math.min(...r.map(p=>p[1])),Math.max(...r.map(p=>p[0])),Math.max(...r.map(p=>p[1]))].map(v=>v*M);
test('an island comes out where it is, winter brown or summer green',()=>{ for(const c of [GRASS,LAWN]){ const p=run([box(20,20,32,25,c)]); A.strictEqual(p.length,1); bb(p[0][0]).forEach((v,i)=>A.ok(Math.abs(v-[20,20,32,25][i])<.8,v+' '+i)); A.ok(p[0][0].length<30); } });
test('paint, cars, concrete and shade are not planting',()=>{ const p=run([box(10,10,10.3,16,[200,170,60]),box(20,10,22,14.5,[170,40,40]),box(30,10,32,14.5,[90,100,150]),box(40,10,41.8,14,[120,105,75]),box(10,40,40,60,[180,176,168]),box(50,30,60,50,[40,39,44])]); A.strictEqual(p.length,0); });
test('a tree\'s shade across an island does not split it',()=>{ const p=run([box(20,20,40,26,GRASS),box(29,20,29.8,26,[45,44,48])]); A.strictEqual(p.length,1); });
test('planting all round a lot keeps the lot as a hole',()=>{ const p=run([(x,y)=>x<6||y<6||x>82||y>60?GRASS:null]); A.strictEqual(p.length,1); A.strictEqual(p[0].length,2); });
test('only inside the lot',()=>{ const L=new Uint8Array(W*H); for(let y=0;y<H;y++) for(let x=0;x<200;x++) L[y*W+x]=1; const p=run([box(10,10,20,16,GRASS),box(60,10,70,16,GRASS)],ASPH,L); A.strictEqual(p.length,1); A.ok(bb(p[0][0])[2]<25); });
test('a picture that is mostly field is not this lot',()=>A.strictEqual(run([],GRASS),null));
