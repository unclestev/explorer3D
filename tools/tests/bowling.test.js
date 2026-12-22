/* Bowling scores, pins and lanes: tools/test-bowling.js (prints a table when run by itself). */
const test=require('node:test'), A=require('assert'), {spawnSync}=require('child_process'), path=require('path');
test('bowling',()=>{ const r=spawnSync(process.execPath,[path.join(__dirname,'..','test-bowling.js')],{encoding:'utf8'}); A.strictEqual(r.status,0,r.stdout); });
