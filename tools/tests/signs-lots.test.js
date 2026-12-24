/* Parking-lot stop signs (js/enh/signs.js thin): the map has one at nearly every aisle end */
const test=require('node:test'), assert=require('node:assert/strict'), {read}=require('./load.js');
const src=read('js/enh/signs.js'), i=src.indexOf('function thin('), thin=new Function(src.slice(i,src.indexOf('// drop signs a few metres off',i))+';return thin;')();
const street=[{len:300,a:{x:-150,y:0},b:{x:150,y:0}}], lot=[]; for(let i=0;i<6;i++) for(let j=0;j<6;j++) lot.push({id:i*6+j,x:i*20,y:-60-j*15});
test('a lot keeps a few of its stop signs, every exit onto a street keeps its own',()=>{ const exits=[{id:100,x:0,y:-8},{id:101,x:90,y:-8}], k=thin(lot.concat(exits),street); assert.ok(exits.every(e=>k.includes(e))); assert.ok(k.length-2<=4&&k.length>2,k.length+''); });
test('which signs stay does not depend on the order they come in',()=>{ const ids=L=>thin(L,street).map(o=>o.id).sort((a,b)=>a-b).join(); assert.equal(ids(lot),ids(lot.slice().reverse())); });
test('without streets (traffic off) everything counts as a lot; nothing to thin is fine',()=>{ assert.equal(thin([],null).length,0); assert.ok(thin(lot,null).length<=5); });
