/* Laying out the parking lots near the car (js/enh/lotrows.js), and that a worker and the page give the same answer */
'use strict';
const test=require('node:test'), A=require('node:assert'), vm=require('vm'), {read}=require('./load');
const KY=111320, LAT=41.65, LNG=-88.44, KX=KY*Math.cos(LAT*Math.PI/180), at=(x,y)=>[LNG+x/KX,LAT+y/KY], ring=(...p)=>{ const r=p.map(q=>at(q[0],q[1])); r.push(r[0]); return r; }, box=(a,b,c,d)=>ring([a,b],[c,b],[c,d],[a,d]);
const code=read('js/enh/lotshape.js')+'\n'+read('js/enh/lotrows.js');
/* a page: with a pretend worker (kind 'works' / 'breaks' / 'silent') or without any */
function page(kind){ const g={warned:[],timers:[]}; const doc={querySelector:s=>({src:/lotrows/.test(s)?'lotrows':'lotshape'})}, clone=o=>JSON.parse(JSON.stringify(o));
  class Worker{ constructor(){ this.c=vm.createContext({performance,postMessage:m=>g.back=()=>this.onmessage({data:clone(m)}),importScripts:()=>vm.runInContext(read('js/enh/lotshape.js'),this.c)}); vm.runInContext(read('js/enh/lotrows.js'),this.c); }
    postMessage(m){ if(kind==='silent') return; if(kind==='breaks'&&m.d){ g.back=()=>this.onmessage({data:{id:m.id,err:'broken'}}); return; } this.c.onmessage({data:clone(m)}); } terminate(){ g.stopped=true; } }
  const w={}; new Function('window','document','Worker','console','setTimeout','clearTimeout',code)(w,doc,kind?Worker:undefined,{warn:(...a)=>g.warned.push(a.join(' '))},f=>{ g.timers.push(f); return g.timers.length; },()=>{}); return Object.assign(g,{R:w.LOTROWS}); }
const town=o=>Object.assign({org:[LNG,LAT],R:650,smooth:true,HW:{service:2.2,minor:4},roads:[{c:'service',aisle:true,l:[[at(-40,0),at(40,0)]]}],blds:[],lots:[{rings:[box(-45,-15,45,15)],photo:null}],greens:[]},o);
const run=g=>{ let r; do r=g.next(); while(!r.done); return r.value; }, plain=o=>JSON.parse(JSON.stringify(o)), {R}=page();
const local=s=>[(s.lng-LNG)*KX,(s.lat-LAT)*KY];
test('stalls on both sides of an aisle, inside the lot',()=>{ const a=run(R.plan(town())), n=[0,0]; for(const s of a.stalls){ const [x,y]=local(s); A.ok(Math.abs(x)<45&&Math.abs(y)<15); n[y>0?0:1]++; } A.ok(n[0]>20&&n[1]>20,n); A.strictEqual(n[0],n[1]); A.ok(a.pave.length&&a.curbs.length); });
test('no stalls in a building or on a planted island',()=>{ const a=run(R.plan(town({blds:[box(-20,3,0,14)],greens:[box(10,-14,16,-3)]}))); for(const s of a.stalls){ const [x,y]=local(s); A.ok(!(x>-20&&x<0&&y>3)); A.ok(!(x>10&&x<16&&y<-3)); } A.deepStrictEqual(a.greens,[0]); A.ok(a.grass.length); });
test('a lot without an aisle gets rows of its own',()=>A.ok(run(R.plan(town({roads:[]}))).stalls.length>20));
test('nothing known: an empty answer',()=>{ const a=run(R.plan(town({roads:[],lots:[]}))); A.deepStrictEqual([a.lines.length,a.pave.length,a.stalls.length],[0,0,0]); });
test('asked again, the tiles with nothing new are taken as they were, with the same answer',()=>{ const p=page().R, a=run(p.plan(town())), b=run(p.plan(town())); A.strictEqual(a.kept,0); A.ok(b.kept>0); delete a.kept; delete b.kept; A.deepStrictEqual(plain(a),plain(b)); });
test('the worker gives the very same answer as the page',()=>{ const p=page('works'); let got; A.ok(p.R.ask(town(),r=>got=r)); p.back(); A.deepStrictEqual(got,plain(run(page().R.plan(town())))); A.deepStrictEqual(p.warned,[]); });
test('only the last question is answered',()=>{ const p=page('works'), got=[]; p.R.ask(town(),()=>got.push(1)); const old=p.back; p.R.ask(town(),()=>got.push(2)); old(); A.deepStrictEqual(got,[]); p.back(); A.deepStrictEqual(got,[2]); });
test('no worker, a broken one or a silent one: the page is told to do it itself, once',()=>{ A.strictEqual(page().R.ask(town(),()=>{}),false);
  for(const k of ['breaks','silent']){ const p=page(k), got=[]; A.ok(p.R.ask(town(),r=>got.push(r))); if(k==='breaks') p.back(); else p.timers.pop()(); A.deepStrictEqual(got,[null]); A.ok(p.stopped); A.strictEqual(p.R.ask(town(),()=>{}),false); A.strictEqual(p.warned.length,1); } });
