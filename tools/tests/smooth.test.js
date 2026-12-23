/* js/enh/smooth.js joinEnds: a road that ends on another one ends exactly on its line. Run: node --test tools/tests/smooth.test.js */
'use strict';
const test=require('node:test'), A=require('node:assert'), vm=require('node:vm'), {read}=require('./load');
const c={window:{},YD:{onReady(){},onTick(){},safe:(n,f)=>f()},localStorage:{getItem:()=>null},Map,Set,Math}; vm.runInNewContext(read('js/enh/smooth.js'),c); const {joinEnds}=c.window.SMOOTH;
const LAT=41.66, LNG=-88.44, KX=111320*Math.cos(LAT*Math.PI/180), at=p=>[LNG+p[0]/KX,LAT+p[1]/111320], M=p=>[(p[0]-LNG)*KX,(p[1]-LAT)*111320];
/* raw: as in the tile, drawn: after its bends were rounded (the same if left out) */
const line=(raw,drawn,p)=>({p:Object.assign({class:'service'},p),raw:raw.map(at),c:(drawn||raw).map(at)});
const run=l=>{ for(const _ of joinEnds(l,LAT)); return l.map(o=>o.c.map(M)); }, near=(p,q)=>A.ok(Math.hypot(p[0]-q[0],p[1]-q[1])<.02,p+' not '+q);
const lane=()=>line([[0,-50],[0,50]]);
test('an end past the lane is cut off where it crosses it, so its round end stays inside the curb',()=>{ const [,b]=run([lane(),line([[-60,3],[.7,3]])]); A.strictEqual(b.length,2); near(b[1],[0,3]); near(b[0],[-60,3]); });
test('an end short of the lane goes on to it, either end of the line',()=>{ const [,b]=run([lane(),line([[-.6,3],[-60,3]])]); near(b[0],[0,3]); near(b[1],[-60,3]); });
test('both ends of a lane between two others',()=>{ const [,,b]=run([lane(),line([[40,-50],[40,50]]),line([[-.5,3],[20,4],[40.6,3]])]); A.strictEqual(b.length,3); A.ok(Math.abs(b[0][0])<.02&&Math.abs(b[2][0]-40)<.02); near(b[1],[20,4]); });
test('the lane\'s bend was rounded away from the end: it follows',()=>{ const [,b]=run([line([[0,-50],[0,0],[50,0]],[[0,-50],[0,-6],[1.8,-1.8],[6,0],[50,0]]),line([[-40,40],[0,0]])]); near(b[1],[1.8,-1.8]); });
test('ends that meet in one point, ends that stop well short, bridges over a lane and paths are left alone',()=>{ const l=[lane(),line([[0,50],[0,90]]),line([[-60,9],[-3,9]]),line([[-60,3],[.7,3]],null,{brunnel:'bridge'}),line([[-60,3],[.7,3]],null,{class:'path'})], was=l.map(o=>o.c); run(l); l.forEach((o,i)=>A.strictEqual(o.c,was[i])); });
test('the lane itself doesn\'t move',()=>{ const l=[lane(),line([[-60,3],[.7,3]])], was=l[0].c; run(l); A.strictEqual(l[0].c,was); });
