/* The player's look (js/enh/player.js, js/enh/people.js): old saves keep working, and a damaged one can't break the figure. */
const test=require('node:test'), A=require('assert'), {page,load}=require('./load');
/* the 3D library, just enough for the files to start */
const any=()=>new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>0:k==='prototype'?t.prototype:any(),construct:()=>any(),apply:()=>any(),set:()=>true});
const start=save=>{ const c=page({THREE:any(),scene:any(),renderer:any()}), make=c.document.createElement; c.document.createElement=t=>Object.assign(make(t),{getContext:()=>any()}); if(save!=null) c.localStorage.setItem('ydPerson',save); return load(c,'js/enh/gait.js','js/enh/outfit.js','js/enh/player.js','js/enh/people.js'); };
const plain=o=>JSON.parse(JSON.stringify(o));

test('a new player gets the model as it comes',()=>{ const P=start().PEOPLE; A.deepStrictEqual(plain(P.look()),plain(P.DEFAULT)); });

test('an old save keeps its height and build, and nothing else of it is read',()=>{ const P=start('{"height":1.7,"build":1.1,"skin":123,"top":456}').PEOPLE, L=P.look();
  A.strictEqual(L.height,1.7); A.strictEqual(L.build,1.1); A.strictEqual(L.skin,null); A.strictEqual(L.top,null); });

test('a new look comes back after a reload',()=>{ const c=start(); c.PEOPLE.set({hairStyle:'afro',hair:0x15100d,hat:'cap',glasses:'round',beard:'full',skin:0x4e3123});
  const s=c.localStorage.getItem('ydPerson'); A.ok(s,'saved'); A.deepStrictEqual(plain(start(s).PEOPLE.look()),plain(c.PEOPLE.look())); });

test('damaged saves fall back instead of failing',()=>{
  for(const s of ['{oops','null','7','"x"','[]','{"v":2,"hat":"crown","hairStyle":9,"skin":"red","height":"tall","build":null}']){ const c=start(s), L=c.PLAYER.norm(c.PEOPLE.look());
    A.strictEqual(L.hat,'none',s); A.ok(L.height>1&&L.height<2.5,s); A.ok(L.build>.5&&L.build<2,s); A.ok(L.skin==null||Number.isFinite(L.skin),s); A.ok(c.PLAYER.LIST.hairStyle.some(a=>a[0]===L.hairStyle),s); } });

test('every choice is a real choice: names are unique and colors are colors',()=>{ const {LIST,COLORS}=start().PLAYER;
  for(const k in LIST){ const ids=LIST[k].map(a=>a[0]); A.strictEqual(new Set(ids).size,ids.length,k); }
  for(const k in COLORS) for(const v of COLORS[k]) A.ok(Number.isInteger(v)&&v>=0&&v<=0xffffff,k); });

test('an outfit is chosen with one tap, saved, and every one of them is a real choice',()=>{ const c=start(); A.ok(c.OUTFIT.SETS.length>3);
  for(const [name,o] of c.OUTFIT.SETS){ c.PEOPLE.set(o); const L=c.PEOPLE.look(); for(const k of Object.keys(o)) A.strictEqual(L[k],o[k],name+' '+k); A.strictEqual(c.OUTFIT.on(L),name!=='As made'); const back=start(c.localStorage.getItem('ydPerson')).PEOPLE.look(); A.strictEqual(back.topK,o.topK); A.strictEqual(back.legK,o.legK); } });
test('a look saved before there were outfits keeps the shirt and jeans',()=>{ const L=start('{"v":2,"top":1922441,"legK":"kilt"}').PEOPLE.look(); A.strictEqual(L.topK,'shirt'); A.strictEqual(L.legK,'jeans'); A.strictEqual(L.top,1922441); });
test('a hoodie badge is saved, and only a real one',()=>{ const c=start(); c.PEOPLE.set({topK:'hoodie',patch:'bolt'}); A.strictEqual(start(c.localStorage.getItem('ydPerson')).PEOPLE.look().patch,'bolt'); A.strictEqual(start('{"v":2,"patch":"brand"}').PEOPLE.look().patch,'none'); });
