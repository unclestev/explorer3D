/* js/enh/bizcolors.js: which names are a chain's, and that its sign can be read */
const test=require('node:test'), assert=require('node:assert'), {page,load}=require('./load.js');
const B=load(page(),'js/enh/bizcolors.js').BIZCOLORS;
const k=(n,t)=>{ const c=B.of(n,t); return c&&c.k; };
test('a chain is found however its name is written',()=>{
  assert.equal(k("McDonald's",'fast_food'),'mcdonalds'); assert.equal(k('McDonald’s','fast_food'),'mcdonalds'); assert.equal(k('Dunkin’ Donuts','cafe'),'dunkin donuts');
  assert.equal(k('Jewel-Osco','grocery'),'jewel osco'); assert.equal(k('Shell','gas'),'shell'); assert.equal(k('CHASE Bank','bank'),'chase bank'); assert.equal(k('Chick-fil-A','fast_food'),'chick fil a');
  assert.equal(k('Holiday Inn Express & Suites Yorkville','hotel'),'holiday inn express'); assert.equal(k('Starbucks'),'starbucks'); assert.equal(k('AT&T','books'),'at t'); });
test('somebody else with a similar name is not',()=>{ for(const [n,t] of [['Shell Lake Inn','hotel'],['Shell Lake Diner','restaurant'],['Marathon Pizza','restaurant'],['Chase Dental','medical'],['Target Archery',null],['Sonic Nails',null],['Ace Tattoo','salon'],['Subways of Rome','restaurant'],["Foxy's Ice Cream",'icecream'],['',null]]) assert.equal(B.of(n,t),null,n); });
const lum=h=>{ const c=[1,3,5].map(i=>parseInt(h.substr(i,2),16)/255).map(v=>v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)); return .2126*c[0]+.7152*c[1]+.0722*c[2]; };
test('every sign can be read, and every line is whole',()=>{ const seen=new Set(); for(const c of B.ALL){ assert.match(c.bg,/^#[0-9a-f]{6}$/); assert.match(c.ink,/^#[0-9a-f]{6}$/); assert.ok(c.main>=0&&c.acc>=0,c.k); assert.equal(B.norm(c.k),c.k); assert.ok(!seen.has(c.k),c.k+' twice'); seen.add(c.k);
    const a=lum(c.bg), b=lum(c.ink), r=(Math.max(a,b)+.05)/(Math.min(a,b)+.05); assert.ok(r>=3,c.k+' '+r.toFixed(2)); } });
