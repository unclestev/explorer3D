/* Long background work in steps (js/enh/core.js job / pump) */
'use strict';
const test=require('node:test'), A=require('node:assert'), {page,load,run}=require('./load');
const core=()=>{ const c=load(page({SCALE:{on(){},lat:41},mpp:()=>1}),'js/enh/core.js'); return run(c,'YD'); };
const steps=(log,n,k)=>function*(){ for(let i=0;i<k;i++){ log.push(n); yield; } };
test('work that goes first overtakes what is half done, which then carries on where it was',()=>{ const Y=core(), log=[]; Y.job('lots',steps(log,'lots',4)); Y.jobs.get('lots').next(); Y.job('trees',steps(log,'trees',1)); Y.job('roofs',steps(log,'roofs',3),false,true);
  A.deepStrictEqual([...Y.jobs.keys()],['roofs','lots','trees']); Y.pump(5); A.deepStrictEqual(log,['lots','roofs','roofs','roofs','lots','lots','lots','trees']); A.strictEqual(Y.jobs.size,0); });
test('started again while it runs, a job is left alone unless it should begin afresh',()=>{ const Y=core(), log=[]; A.ok(Y.job('roofs',steps(log,'old',2),false,true)); A.ok(!Y.job('roofs',steps(log,'new',1),false,true)); A.ok(Y.job('roofs',steps(log,'new',1),true,true)); Y.pump(5); A.deepStrictEqual(log,['new']); });
