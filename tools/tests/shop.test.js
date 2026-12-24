/* js/enh/shopcore.js: the menus, how things are made, the line and the way between the tables */
const test=require('node:test'), assert=require('node:assert'), {page,load}=require('./load.js');
const C=load(page(),'js/enh/shopcore.js').SHOPCORE;

test('everything on both menus can be ordered, named and made',()=>{
  for(const shop of ['coffee','ice']) for(const m of C.MENU[shop]){ const it=C.make(shop,m.id,{flav:[3,1],size:2}), r=C.recipe(it);
    assert.ok(C.label(it).length>3); assert.equal(it.flav.length,m.scoops||0); assert.ok(r.length>1); assert.equal(r[r.length-1][0],'pick');
    const t=r.reduce((a,s)=>a+s[1],0); assert.ok(t>2&&t<12,m.id+' takes '+t+' s'); }
});
test('the staff call out what you asked for',()=>{
  assert.equal(C.label(C.make('coffee','latte',{size:0})),'small latte');
  assert.equal(C.label(C.make('ice','cone2',{flav:[0,1]})),'double cone, vanilla and chocolate');
  assert.equal(C.label(C.make('ice','cone2',{flav:[2,2]})),'double cone, strawberry');
  assert.equal(C.label(C.make('ice','shake',{flav:[1]})),'chocolate milkshake');
});
test('cups fit a cup holder; cones and bags do not',()=>{
  assert.ok(C.fits(C.make('coffee','latte'))); assert.ok(C.fits(C.make('ice','cup1'))); assert.ok(C.fits(C.make('ice','shake')));
  assert.ok(!C.fits(C.make('ice','cone1'))); assert.ok(!C.fits(C.make('coffee','muffin'))); assert.ok(!C.fits(null));
});
test('an unknown thing is not an order, and odd answers are tidied',()=>{
  assert.equal(C.make('coffee','soup'),null); assert.equal(C.make('coffee','latte',{size:9}).size,2); assert.deepEqual([...C.make('ice','cone2',{flav:[99]}).flav],[99%16,99%16]);
});
test('what you finish leaves its cup or wrapper, a cone nothing; it never keeps you from buying',()=>{ const cup=C.make('coffee','latte'), mu=C.make('coffee','muffin'), cone=C.make('ice','cone1'); assert.ok(C.spend(cup)&&C.spend(mu)&&!C.spend(cone)); assert.equal(C.label(cup),'empty cup'); assert.equal(C.label(mu),'wrapper');
  const z=C.thaw(JSON.parse(JSON.stringify(C.freeze(cup)))); assert.ok(z.trash&&z.left===0); assert.equal(C.thaw(Object.assign(C.freeze(C.make('coffee','latte')),{l:0})),null);
  assert.equal(C.room([cup,cup,cup,cup],C.make('coffee','latte')),''); assert.equal(C.room([cup,mu],C.make('ice','cone1')),''); const a=C.make('coffee','latte'), c2=C.make('ice','cone1'); assert.equal(C.tidy([cup,cup,cup,cup,a]).length,4); const t=C.tidy([cup,mu,c2]); assert.equal(t.length,2); assert.ok(t.includes(c2)); assert.equal(C.inCar([cup,a],1,true).holders[0],a); });
test('first come, first served',()=>{ const L=C.newLine(); L.join('a'); L.join('you'); L.join('b'); L.join('you');
  assert.equal(L.length,3); assert.equal(L.pos('you'),1); L.leave('a'); assert.equal(L.first(),'you'); assert.equal(L.leave('zz'),false); });
/* a 6 x 6 m room, a wall across the middle with a gap at the right */
const wall=(u,v)=>!(v>2.8&&v<3.2&&u<5);
test('people walk round things, never through them',()=>{ const g=C.grid(0,0,6,6,.25,wall), p=C.path(g,[1,1],[1,5]);
  assert.ok(p.length>=3); assert.deepEqual([...p[0]],[1,1]); assert.deepEqual([...p[p.length-1]],[1,5]);
  for(let i=1;i<p.length;i++) for(let t=0;t<=1;t+=.02){ const u=p[i-1][0]+(p[i][0]-p[i-1][0])*t, v=p[i-1][1]+(p[i][1]-p[i-1][1])*t; assert.ok(wall(u,v),'through the wall at '+u+','+v); } });
test('no way there is no path; a chair is reached from the free spot beside it',()=>{
  assert.equal(C.path(C.grid(0,0,6,6,.25,(u,v)=>v<2.8||v>3.2),[1,1],[1,5]),null);
  const p=C.path(C.grid(0,0,6,6,.25,(u,v)=>Math.hypot(u-3,v-3)>.6),[1,1],[3,3]); assert.deepEqual([...p[p.length-1]],[3,3]); });
/* several things at once (owner 2026-12-23) */
const M=(s,i,o)=>C.make(s,i,o), kinds=L=>Array.from(C.things(L),t=>t.k+t.its.length).join();
test('two hands: a cup, a carrier, a bag, a cone',()=>{ const cup=M('coffee','latte'), bun=M('coffee','muffin'), cone=M('ice','cone1');
  assert.equal(kinds([cup]),'one1'); assert.equal(kinds([cup,cup]),'carrier2'); assert.equal(kinds([cup,bun]),'one1,one1'); assert.equal(kinds([bun,bun,cup]),'one1,bag2'); assert.equal(kinds([cup,cup,cup,bun,bun]),'carrier3,bag2');
  assert.equal(C.room([],cup),''); assert.equal(C.room([cup,cup,cup],cup),''); assert.ok(C.room([cup,cup,cup,cup],cup)); assert.ok(C.room([cone],cone)); assert.ok(C.room([cup,bun],cone)); assert.equal(C.room([cup],cone),''); assert.ok(C.room(Array(8).fill(bun),bun)); });
test('in the car: holders first, then the seat, and nothing is lost',()=>{ const cup=()=>M('coffee','latte'), L=[cup(),cup(),cup(),M('coffee','cookie')];
  for(const [n,seat,h,c,b,k] of [[2,true,2,1,1,0],[0,true,0,3,1,0],[2,false,2,0,0,2],[0,false,0,0,0,4],[4,true,3,0,1,0]]){ const q=C.inCar(L,n,seat); assert.deepEqual([q.holders.length,q.carrier.length,q.bag.length,q.kept.length],[h,c,b,k]); }
  assert.equal(C.inCar([M('ice','cone1')],2,true).kept.length,1); });
test('what you carry comes back after a reload, and nonsense does not',()=>{ const it=M('ice','cone2',{flav:[3,1]}); it.left=.4; it.pal=[0x123456,0xffffff]; const b=C.thaw(JSON.parse(JSON.stringify(C.freeze(it))));
  assert.equal(C.label(b),C.label(it)); assert.equal(b.left,.4); assert.deepEqual([...b.pal],it.pal); for(const x of [null,3,{},{s:'coffee',i:'soup',l:1},{s:'zoo',i:'latte',l:1},{s:'coffee',i:'latte',l:0}]) assert.equal(C.thaw(x),null); });
const NAMES={donut:'Dunkin\'',bakery:'Panera Bread',pizza:'Little Caesars',sub:'Subway',mexican:'Fast Burrito',asian:'Panda Express',chicken:'KFC',burger:'McDonald\'s'};
test('every profile is whole: a type, a menu, three boards that show the whole menu, something to say',()=>{ for(const k in C.PROFILES){ const p=C.PROFILES[k]; assert.ok(p.types.length&&p.layout&&p.hi.length); assert.ok(!p.match||p.types[0]!=='fast_food'||C.profileOf('fast_food',NAMES[k])===p,k); if(p.types[0]!=='fast_food'&&!p.flow) assert.equal(C.profileOf(p.types[0]),p); if(p.flow==='service'||p.flow==='shelf'&&k!=='gas') continue;   /* no menu boards: it is all on the shelves (shopshelf.test.js) */ assert.equal(p.boards.length,3);
    for(const m of p.menu){ assert.ok(p.boards.some(b=>typeof b[1]==='function'&&b[1](m,p.menu.indexOf(m))),k+' '+m.id); assert.ok(['cup','bowl','cone','bag','box'].concat(p.flow?'glass':[]).includes(m.hold)); if(m.set) for(const i of m.set) assert.ok(p.menu.some(q=>q.id===i&&!q.set),k+' '+i); else assert.ok(C.recipe(C.make(k,m.id)).length>1,k+' '+m.id); } } assert.equal(C.profileOf('carwash').id,'washer'); assert.equal(C.profileOf('parking'),null); });
test('an order in a few words',()=>{ const a=M('coffee','latte',{size:0}), b=M('coffee','cookie'); assert.equal(C.say([a]),'small latte'); assert.equal(C.say([a,b]),'small latte and cookie'); assert.equal(C.say([a,a]),'two orders of small latte'); assert.equal(C.say([a,a,b]),'3 things'); });
test('making a big order: every thing once, the baked ones together, each job ending at the pick-up',()=>{ const L=[M('coffee','latte'),M('coffee','cookie'),M('coffee','iced'),M('coffee','muffin')], J=C.jobs(L); assert.equal(J.length,3); assert.equal(Array.from(J).flatMap(j=>[...j.its]).length,4); for(const j of J) assert.equal(j.steps[j.steps.length-1][0],'pick'); assert.equal(J[0].steps.length,C.recipe(L[0]).length); assert.equal(J[1].steps.length,2); });
test('a fast food place sells what its name says',()=>{ for(const k in NAMES) assert.equal(C.profileOf('fast_food',NAMES[k]).id,k,NAMES[k]); assert.equal(C.profileOf('fast_food','').id,'burger'); assert.equal(C.profileOf('fast_food','Dairy Queen').layout,'fast'); assert.ok(C.quick('Chick-fil-A')); assert.ok(!C.quick('Buffalo Wild Wings')); });
test('a combo is three things, its drink the size you say; pizzas stack three high',()=>{ const L=C.order('burger','c1',{size:2}); assert.equal(L.map(i=>i.id).join(),'cheese,fries,cola'); assert.equal(L[2].size,2); assert.equal(C.things(L).length,2); assert.equal(C.roomFor([],L),'');
  const p=()=>C.make('pizza','ppie'); assert.equal(C.roomFor([],[p(),p(),p()]),''); assert.ok(C.roomFor([p(),p(),p()],[p()])); assert.ok(C.roomFor([p()],C.order('pizza','c1'))); const car=C.inCar([p()].concat(L),2,true); assert.equal(car.box.length,1); assert.equal(car.bag.length,2); assert.equal(C.thaw(JSON.parse(JSON.stringify(C.freeze(p())))).hold,'box'); });
test('what customers order fits the place: one thing in a coffee shop, a meal where there are trays',()=>{ let n=0; const R=()=>(n=(n*16807+11)%2147483647)/2147483647; for(let i=0;i<60;i++) for(const k in C.PROFILES) for(const s of [true,false]){ const L=C.meal(k,R,s); assert.ok(L.length&&L.every(x=>x&&x.m),k); if(C.PROFILES[k].flow==='table') assert.ok(L.length===2&&!L[0].m.plate&&L[1].m.plate&&!L[1].m.cat,k); else if(C.PROFILES[k].flow==='bar') assert.ok(L.length<3&&L[0].m.glass); else if(!C.PROFILES[k].tray) assert.equal(L.length,1); else if(!s) assert.ok(C.things(L).length===1); } });

/* bars and pubs (owner 2026-12-23, plan phase 3) */
const BARS=['bar','pub','sports','taproom','wine','lounge'];
test('a bar is the kind its name says',()=>{ const is=(n,k,sub)=>assert.equal(C.profileOf('bar',n,sub).id,k,n); is('Rowdys','bar'); is('Law Office Pub & Music Hall','pub'); is("O'Malley's",'pub'); is('Pour Sports','sports'); is('Millhurst Ale House','taproom'); is("Cooper's Hawk Winery",'wine'); is('Blue Lounge','lounge'); is('','bar'); is('','pub','pub'); is('','taproom','biergarten'); is('McKee Lanes','bar'); assert.equal(C.profileOf('fast_food','Pub Burger').flow,undefined); });
test('a drink in a glass never leaves the bar: not in your hands, not in the car, not after a reload',()=>{ for(const k of BARS) for(const m of C.PROFILES[k].menu){ const it=C.make(k,m.id), z=JSON.parse(JSON.stringify(C.freeze(it))); if(m.hold==='glass'){ assert.equal(C.thaw(z),null,m.id); assert.equal(C.things([it]).length,0); const q=C.inCar([it],2,true); assert.equal(q.holders.length+q.carrier.length+q.bag.length+q.box.length+q.kept.length,0); } else assert.equal(C.thaw(z).id,m.id); } });
test('only soft drinks and food can go, and every bar has some of each',()=>{ const soft=['cola','rootb','lemon','ging','virgin','water']; for(const k of BARS){ const M=C.PROFILES[k].menu; assert.ok(M.every(Boolean),k); for(const m of M) if(m.hold==='cup') assert.ok(soft.includes(m.id)&&m.soft&&m.glass,k+' '+m.id); assert.ok(M.some(m=>m.soft)&&M.some(m=>m.plate)&&M.some(m=>m.hold==='glass'),k); } });

/* sit-down restaurants (owner 2026-12-23, plan phase 4) */
const TABLES=['family','diner','italian','cantina','noodle','steakh','smoke','indian','greek'];
test('a restaurant is the kind its name says, and one without a clue is a family restaurant',()=>{ const is=(n,k)=>assert.equal(C.profileOf('restaurant',n,'').id,k,n); is('Rosati\'s Pizza','italian'); is('El Mariachi','cantina'); is('Los Tres Amigos','cantina'); is('Golden Dragon','noodle'); is('Thai Basil','noodle'); is('Texas Roadhouse','steakh'); is('Red Lobster','steakh'); is('Smokey\'s BBQ','smoke'); is('Taste of India','indian'); is('Athens Gyros','greek'); is('IHOP','diner'); is('Buffalo Wild Wings','family'); is('Applebee\'s','family'); is('Tracy\'s Bistro','family'); is('','family'); assert.equal(C.profileOf('restaurant','Food Court','food_court').id,'burger'); assert.equal(C.profileOf('fast_food','Sonic').flow,undefined); });
test('every restaurant dish has a place where it is cooked and a look on the plate',()=>{ for(const k of TABLES){ const p=C.PROFILES[k], fire=p.look.line.map(l=>l[0]); assert.equal(p.flow,'table'); assert.ok(p.menu.every(Boolean),k); assert.ok(p.menu.some(m=>m.soft)&&p.menu.some(m=>m.hot||m.soft)&&p.menu.filter(m=>m.plate&&!m.cat).length>=5,k); assert.equal(new Set(p.menu.map(m=>m.id)).size,p.menu.length,k); for(const m of p.menu) if(m.fire) assert.ok(/^(grill|oven|range|prep|fry|wok)$/.test(m.fire),k+' '+m.id); assert.ok(fire.length>=3); } });
test('at a restaurant beer and wine stay there; food and soft drinks can go',()=>{ for(const k of TABLES) for(const m of C.PROFILES[k].menu){ const it=C.make(k,m.id); if(m.hold==='glass') assert.equal(C.thaw(JSON.parse(JSON.stringify(C.freeze(it)))),null); else { assert.ok(m.soft||m.plate,m.id); assert.equal(C.roomFor([],[it]),''); assert.equal(C.thaw(JSON.parse(JSON.stringify(C.freeze(it)))).id,m.id); } } });
test('chopsticks only at the noodle restaurant, a steak knife only at the steakhouse, fork, spoon and knife everywhere else',()=>{ for(const k in C.PROFILES){ const l=C.PROFILES[k].look; if(C.PROFILES[k].layout==='dine') assert.equal(l.cut||'fork',k==='noodle'?'sticks':k==='steakh'?'steak':'fork',k); } });
