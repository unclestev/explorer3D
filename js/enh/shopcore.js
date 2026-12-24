/* Businesses you can buy from, the part without any 3D. Each kind is a profile (PROFILES): how it is laid out, its menu and boards, what
   its staff wear and say. js/enh/shopfit.js builds the room, js/enh/shops.js brings the people, js/enh/carry.js is what you carry.
   Coffee shops and ice cream shops were first (owner 2026-12-21: "enhance the coffee shops and ice cream shops …
   employees and customers … order a coffee or ice cream"): what is on the menu, how each thing is made, who is next in line, and
   how people find their way between the tables. tools/tests/shop.test.js checks it.
   No prices: the owner wants money left out for now. Several things per order, in bags and drink carriers (owner 2026-12-23).
   window.SHOPCORE = {FLAVORS, MENU, PROFILES, profileOf, make, thaw, freeze, label, say, fits, recipe, random, things, room, inCar, newLine, grid, path} */
(()=>{
'use strict';
/* the tubs in the dipping cabinet, in this order; c = the ice cream, b = what is mixed in */
const FLAVORS=[['Vanilla',0xf6ecd0],['Chocolate',0x6a412a],['Strawberry',0xf2a3b6,0xc9405a],['Mint chip',0xa9e0c4,0x3a241a],['Cookies & cream',0xe9e4dc,0x2c2624],['Cookie dough',0xecd3a4,0x6b452c],
  ['Butter pecan',0xe8c88f,0x8a5a30],['Black cherry',0xe08fa6,0x6a1c30],['Birthday cake',0xf8e3ec,0x5aa8e0],['Salted caramel',0xd9a05c],['Coffee',0xb88f68],['Pistachio',0xc3d39a,0x7a8a4a],
  ['Rocky road',0x7a5038,0xf4ece0],['Orange sherbet',0xf6a95e],['Blue moon',0x7cc4ea],['Raspberry',0xe0527e]].map(a=>({n:a[0],c:a[1],b:a[2]==null?null:a[2]}));

/* hold: what it is served in. cup = a drink with a lid (hot or cold); cone, bowl = ice cream; bag = something baked.
   ask: what the cashier still needs to know. col = the drink's colour */
const MENU={
  coffee:[
    {id:'drip',n:'House coffee',i:'☕',hold:'cup',hot:1,ask:'size',col:0x3a2114,way:'brew'},
    {id:'latte',n:'Latte',i:'☕',hold:'cup',hot:1,ask:'size',col:0xc29468,way:'milk'},
    {id:'capp',n:'Cappuccino',i:'☕',hold:'cup',hot:1,ask:'size',col:0xd0a87c,way:'milk'},
    {id:'mocha',n:'Mocha',i:'☕',hold:'cup',hot:1,ask:'size',col:0x7a4c30,way:'milk'},
    {id:'cocoa',n:'Hot chocolate',i:'🍫',hold:'cup',hot:1,ask:'size',col:0x6a3f28,way:'steam'},
    {id:'tea',n:'Hot tea',i:'🍵',hold:'cup',hot:1,ask:'size',col:0xa8662c,way:'water'},
    {id:'iced',n:'Iced coffee',i:'🧊',hold:'cup',ask:'size',col:0x6b4026,way:'ice'},
    {id:'cold',n:'Cold brew',i:'🧊',hold:'cup',ask:'size',col:0x2c1810,way:'ice'},
    {id:'blend',n:'Blended mocha',i:'🥤',hold:'cup',ask:'size',col:0xa87a56,top:'cream',way:'blend'},
    {id:'crois',n:'Croissant',i:'🥐',hold:'bag',food:0xd39a4c,way:'case'},
    {id:'muffin',n:'Blueberry muffin',i:'🧁',hold:'bag',food:0xc98f55,way:'case'},
    {id:'cookie',n:'Cookie',i:'🍪',hold:'bag',food:0xb57a42,way:'case'}],
  ice:[
    {id:'cone1',n:'Single cone',i:'🍦',hold:'cone',scoops:1,ask:'flavor',way:'scoop'},
    {id:'cone2',n:'Double cone',i:'🍦',hold:'cone',scoops:2,ask:'flavor',way:'scoop'},
    {id:'waffle',n:'Waffle cone',i:'🍦',hold:'cone',scoops:2,big:1,ask:'flavor',way:'scoop'},
    {id:'cup1',n:'Cup, one scoop',i:'🍨',hold:'bowl',scoops:1,ask:'flavor',way:'scoop'},
    {id:'cup2',n:'Cup, two scoops',i:'🍨',hold:'bowl',scoops:2,ask:'flavor',way:'scoop'},
    {id:'sundae',n:'Hot fudge sundae',i:'🍨',hold:'bowl',scoops:2,ask:'flavor',fudge:1,way:'sundae'},
    {id:'swirl',n:'Soft serve cone',i:'🍦',hold:'cone',swirl:1,way:'swirl'},
    {id:'shake',n:'Milkshake',i:'🥤',hold:'cup',scoops:1,ask:'flavor',top:'cream',way:'shake'},
    {id:'float',n:'Root beer float',i:'🥤',hold:'cup',col:0x5a2c16,top:'foam',way:'float'}]};
/* fast food (owner 2026-12-23, docs/open-businesses-plan.md phase 2). hold box = a pizza, flat in its box; shape = what the food looks like
   (js/enh/shopfast.js); set = a combo, these things in one tap (the last is the drink, which asks for the size). Plain names only */
const soda=(id,n,i,col)=>({id,n,i,hold:'cup',ask:'size',col,way:'soda'}), food=(id,n,i,shape,way,food)=>({id,n,i,hold:'bag',shape,way,food}), combo=(id,n,i,set)=>({id,n,i,hold:'bag',set});
const SODA=[soda('cola','Cola','🥤',0x2a120a),soda('lime','Lemon-lime soda','🥤',0xdfe9c8),soda('lemon','Lemonade','🍋',0xf3e08a),soda('itea','Iced tea','🧋',0x9a5424)];
Object.assign(MENU,{
  burger:[combo('c1','Cheeseburger combo','🍔',['cheese','fries','cola']),combo('c2','Chicken sandwich combo','🍗',['chick','fries','cola']),
    food('cheese','Cheeseburger','🍔','burger','burger',0xf0b030),food('double','Double cheeseburger','🍔','burger2','burger',0xf0b030),food('chick','Chicken sandwich','🥪','burger','burger',0xd9954a),food('dog','Hot dog','🌭','dog','burger',0xb5522e),
    food('fries','Fries','🍟','fries','fried',0xf0c45a),food('rings','Onion rings','🧅','rings','fried',0xd9a04a),food('nug','Chicken nuggets','🍗','nuggets','fried',0xd0913f),
    {id:'vshake',n:'Vanilla shake',i:'🥤',hold:'cup',ask:'size',col:0xf6ecd0,top:'cream',way:'fshake'},{id:'cshake',n:'Chocolate shake',i:'🥤',hold:'cup',ask:'size',col:0x7a4e34,top:'cream',way:'fshake'}].concat(SODA),
  chicken:[combo('c1','Tenders combo','🍗',['tend','fries','cola']),combo('c2','Chicken sandwich combo','🥪',['chick','fries','cola']),
    food('fried','Fried chicken','🍗','nuggets','fried',0xb9742e),food('tend','Chicken tenders','🍗','nuggets','fried',0xcf9040),food('wings','Hot wings','🌶️','nuggets','fried',0xb8431f),food('chick','Chicken sandwich','🥪','burger','burger',0xd9954a),
    food('fries','Fries','🍟','fries','fried',0xf0c45a),food('bisc','Biscuit','🫓','roll','fried',0xe0b87a),food('corn','Corn on the cob','🌽','roll','fried',0xf2cf4a)].concat(SODA),
  pizza:[combo('c1','Slice combo','🍕',['pslice','sticks','cola']),food('cslice','Cheese slice','🍕','slice','slice',0xf2c75c),food('pslice','Pepperoni slice','🍕','slice','slice',0xb8321f),
    {id:'cpie',n:'Cheese pizza',i:'🍕',hold:'box',shape:'slice',food:0xf2c75c,way:'pie'},{id:'ppie',n:'Pepperoni pizza',i:'🍕',hold:'box',shape:'slice',food:0xb8321f,way:'pie'},{id:'vpie',n:'Veggie pizza',i:'🍕',hold:'box',shape:'slice',food:0x4a8a3a,way:'pie'},
    food('sticks','Breadsticks','🥖','fries','slice',0xdcae66),food('wings','Hot wings','🌶️','nuggets','slice',0xb8431f)].concat(SODA),
  mexican:[combo('c1','Taco combo','🌮',['btaco','chips','cola']),combo('c2','Burrito combo','🌯',['burr','chips','cola']),food('btaco','Beef taco','🌮','taco','line',0x7a4426),food('ctaco','Chicken taco','🌮','taco','line',0xd9a45c),
    food('burr','Burrito','🌯','burrito','line',0xe6cfa2),food('ques','Quesadilla','🫓','slice','line',0xf0c060),food('rbowl','Rice bowl','🍚','ricebox','line',0xa8522c),food('chips','Chips and salsa','🥣','fries','quick',0xe8c25a)].concat(SODA),
  sub:[combo('c1','Turkey sub combo','🥪',['turkey','chips','cola']),food('ital','Italian sub','🥪','sub','toast',0xc4574a),food('turkey','Turkey sub','🥪','sub','line',0xe8c8a4),food('ball','Meatball sub','🥪','sub','toast',0x8a3a22),food('veg','Veggie sub','🥬','sub','line',0x6fa04a),
    food('chips','Potato chips','🥔','fries','quick',0xf0d070),food('cookie','Cookie','🍪','roll','quick',0xb57a42)].concat(SODA),
  asian:[combo('c1','Orange chicken combo','🥡',['orange','eggr','cola']),food('orange','Orange chicken','🥡','ricebox','line',0xd9681e),food('beef','Beef and broccoli','🥡','ricebox','line',0x5a7a34),food('mein','Chow mein','🍜','ricebox','line',0xd9a850),food('rice','Fried rice','🍚','ricebox','line',0xead29a),
    food('eggr','Egg rolls','🥟','fries','quick',0xc98a3c),food('dump','Dumplings','🥟','nuggets','quick',0xead9b8)].concat(SODA)});
{ const c=id=>MENU.coffee.find(m=>m.id===id), dn=(id,n,col)=>({id,n,i:'🍩',hold:'bag',shape:'donut',food:col,way:'case'}), bagel=food('bagel','Bagel','🥯','donut','case',0xd9a860);
  MENU.donut=['drip','latte','capp','cocoa','tea','iced','cold','blend'].map(c).concat([dn('glaze','Glazed donut',0xe8c08a),dn('choc','Chocolate donut',0x5a3220),dn('pink','Sprinkle donut',0xf2a0b8),bagel,food('egg','Egg and cheese sandwich','🥪','burger','case',0xf2c040),c('muffin')]);
  MENU.bakery=['drip','latte','cocoa','tea','iced','cold'].map(c).concat([food('tsand','Turkey sandwich','🥪','sub','case',0xe8c8a4),food('csand','Grilled cheese','🥪','sub','case',0xf0b84a),bagel,c('crois'),c('muffin'),c('cookie')]); }
/* bars and pubs (owner 2026-12-23, plan phase 3). hold glass = it stays in the bar (js/enh/carry.js never gets one: nobody drives off with a
   beer); glass = which glass (js/enh/shopbar.js); a cup or bag with here set is served in a glass or on a plate, else it is to go.
   soft = no alcohol. plate = how the food looks when you eat it there */
const drink=(id,n,i,glass,col,way,o)=>Object.assign({id,n,i,hold:'glass',glass,col,way},o), soft=(id,n,i,col,o)=>Object.assign({id,n,i,hold:'cup',glass:'high',col,way:'gun',soft:1},o), grub=(id,n,i,shape,plate,food)=>({id,n,i,hold:'bag',shape,plate,food,way:'pass'});
const BARS={
  lager:drink('lager','Lager','🍺','pint',0xe9b233,'tap',{foam:1}), ale:drink('ale','Amber ale','🍺','pint',0xb3591c,'tap',{foam:1}), ipa:drink('ipa','IPA','🍺','pint',0xd98a24,'tap',{foam:1}), stout:drink('stout','Stout','🍺','pint',0x1c100b,'tap',{foam:2}),
  wheat:drink('wheat','Wheat beer','🍺','weizen',0xecc25a,'tap',{foam:2}), cider:drink('cider','Hard cider','🍏','pint',0xe6bd58,'tap'), flight:drink('flight','Beer flight','🍻','flight',0xd98a24,'tap'),
  red:drink('red','Red wine','🍷','wine',0x5a1022,'wine'), white:drink('white','White wine','🥂','wine',0xeadf9a,'wine'), rose:drink('rose','Rosé','🍷','wine',0xeea191,'wine'), bubbly:drink('bubbly','Sparkling wine','🥂','flute',0xf0dc94,'wine'),
  marg:drink('marg','Margarita','🍸','coupe',0xd6df8c,'shake',{fruit:0x7fb23a}), oldf:drink('oldf','Old fashioned','🥃','rocks',0xb8601c,'stir',{ice:1,fruit:0xe8842a}), mart:drink('mart','Martini','🍸','martini',0xe9efe4,'shake',{fruit:0x7a8f3a}),
  mojito:drink('mojito','Mojito','🍹','high',0xdcebc4,'shake',{ice:1,mint:1}), gt:drink('gt','Gin and tonic','🍸','high',0xeaf4f4,'stir',{ice:1,fruit:0x7fb23a}), whisk:drink('whisk','Whiskey','🥃','rocks',0xb8691f,'neat'),
  cola:soft('cola','Cola','🥤',0x2a120a,{ice:1}), rootb:soft('rootb','Root beer','🥤',0x3a1a0c,{ice:1}), lemon:soft('lemon','Lemonade','🍋',0xf3e08a,{ice:1}), ging:soft('ging','Ginger beer','🫚',0xe8d49a,{ice:1}), virgin:soft('virgin','Mojito, no alcohol','🍹',0xdcebc4,{ice:1,mint:1}), water:soft('water','Ice water','💧',0xe4f0f4,{ice:1}),
  burger:grub('burger','Bar burger','🍔','burger','burger',0xf0b030), wings:grub('wings','Hot wings','🍗','nuggets','wings',0xb8431f), bbq:grub('bbq','Barbecue wings','🍗','nuggets','wings',0x6e2c14), fries:grub('fries','Basket of fries','🍟','fries','fries',0xf0c45a), nachos:grub('nachos','Nachos','🧀','fries','nachos',0xe8c25a),
  pretz:grub('pretz','Soft pretzel','🥨','roll','pretzel',0xa9602a), mozz:grub('mozz','Mozzarella sticks','🧀','fries','sticks',0xd99a48), fish:grub('fish','Fish and chips','🐟','nuggets','fish',0xd9a040), slid:grub('slid','Three sliders','🍔','burger','sliders',0xf0b030), cheese:grub('cheese','Cheese board','🧀','ricebox','board',0xf0cf70), olives:grub('olives','Olives and nuts','🫒','ricebox','bowl',0x7a8f3a)};
const barMenu=s=>s.split(' ').map(k=>BARS[k]);
/* A profile: types = the business types (js/enh/interiors.js) it runs; layout = which room js/enh/shopfit.js builds; boards = the three menu
   boards, each a heading and either the things on it or 'flavors'; colors: apron and hat (null = the shop's own accent), shirt; straw.
   match = names that make it this kind (the first that fits; none = the usual one of its type), tray = people who stay get a tray, hot = where the cook works.
   A new kind of business is a menu, a profile here and, if it looks different, a layout there. */
const PROFILES={
  coffee:{types:['cafe'],layout:'coffee',menu:MENU.coffee,shirt:0x26282c,apron:null,straw:0x2f6b4f,
    boards:[['HOT',m=>m.hot],['COLD',m=>m.hold==='cup'&&!m.hot],['FROM THE OVEN',m=>m.hold==='bag']]},
  ice:{types:['icecream'],layout:'ice',menu:MENU.ice,shirt:0xf2f0ec,apron:0xd9587c,straw:0xe05a7a,
    boards:[['CONES & CUPS',(m,i)=>i<5],['FLAVORS','flavors'],['TREATS',(m,i)=>i>=5]]},
  donut:{types:['fast_food'],layout:'coffee',menu:MENU.donut,shirt:0x26282c,apron:null,straw:0xef6a1f,match:/dunkin|dou?gh?nut|krispy|horton|coffee|starbucks|bagel|espresso|\bcafe\b/,
    boards:[['HOT',m=>m.hot],['COLD',m=>m.hold==='cup'&&!m.hot],['BAKED TODAY',m=>m.hold==='bag']]},
  bakery:{types:['fast_food'],layout:'coffee',menu:MENU.bakery,shirt:0x26282c,apron:null,straw:0x2f6b4f,match:/panera|baker|bread|pretzel|auntie|\bcosi\b/,
    boards:[['HOT',m=>m.hot],['COLD',m=>m.hold==='cup'&&!m.hot],['FROM THE OVEN',m=>m.hold==='bag']]}};
const FAST=(id,match,main,hot,o)=>{ PROFILES[id]=Object.assign({types:['fast_food'],layout:'fast',menu:MENU[id],shirt:null,apron:0x26282c,straw:0xd8322a,tray:true,match,hot,
  boards:[['COMBOS & '+main[0],m=>m.set||main[1].includes(m.id)],[main[2],m=>!m.set&&m.hold!=='cup'&&!main[1].includes(m.id)],['DRINKS',m=>m.hold==='cup']]},o); };
/* the kinds of ice cream place a map calls fast food */
PROFILES.ice.match=/baskin|cold stone|ice cream|creamery|custard|frozen yogurt|gelato|oberweis/;
FAST('pizza',/pizz|caesars|domino|papa john|papa murph|rosati|sbarro/,['SLICES',['cslice','pslice'],'PIZZAS & SIDES'],['prep']);
FAST('sub',/subway|jimmy john|jersey mike|firehouse|potbelly|quizno|schlotz|\bsubs?\b|hoagie|\bdeli\b|sandwich/,['SUBS',['ital','turkey','ball','veg'],'SIDES'],['prep']);
FAST('mexican',/taco|burrit|chipotle|qdoba|mexic|taqueria|taquiza|cantina|salsa|^(el|la|los|las) /,['TACOS & BURRITOS',['btaco','ctaco','burr'],'MORE'],['grill']);
FAST('asian',/panda|china|chinese|\bwok|thai|\bpho\b|sushi|asian|teriyaki|noodle|hibachi|ramen|bento|dragon|hunan|szechuan/,['PLATES',['orange','beef','mein','rice'],'SIDES'],['wok','wok2']);
FAST('chicken',/\bkfc\b|kentucky|popeyes|chick|wing|canes|churchs|zaxby|bojangles/,['CHICKEN',['fried','tend','wings','chick'],'SIDES'],['fry','grill']);
FAST('burger',null,['BURGERS',['cheese','double','chick','dog'],'SIDES'],['grill','fry']);
/* a bar: flow bar = you sit down and the bartender comes to you (js/enh/barlife.js). look: what the room is like (js/enh/shopbar.js) */
const BAR=(id,match,list,look,o)=>{ const menu=MENU[id]=barMenu(list); PROFILES[id]=Object.assign({types:['bar'],layout:'bar',flow:'bar',menu,match,look,shirt:0x1f2023,apron:0x2b211b,straw:0x1c1c1e,
  boards:[[look.wine?'WINE':look.taps?'ON TAP':'COCKTAILS',m=>look.wine?m.way==='wine':look.taps?m.way==='tap':/shake|stir|neat/.test(m.way)],['DRINKS',m=>m.hold!=='bag'&&!(look.wine?m.way==='wine':look.taps?m.way==='tap':/shake|stir|neat/.test(m.way))],['FROM THE KITCHEN',m=>m.hold==='bag']],
  hi:['Hey there! What are you drinking?','Hi! What can I get you?','Welcome in! What will it be?']},o); };
BAR('wine',/\bwine|\bvine|vino|winery|vineyard|\bcork|cellar|tasting/,'red white rose bubbly cola lemon water cheese olives pretz',{wine:1,woods:[0x7a5236,0xa57a50],uph:[0x5a1f2a,0x3a3f34]});
BAR('taproom',/brew|tap ?(house|room)|\btaps?\b|\bales?\b|\bbeers?\b|\bhops?\b|biergarten/,'lager ale ipa stout wheat cider flight red white rootb lemon water pretz burger wings cheese',{taps:10,wallTaps:1,woods:[0xb07c4a,0x8a5a34],uph:[0x3a3a3c,0x5a3a22],tvs:1});
BAR('sports',/sport|stadium|champ|wild wings|end ?zone|goal|overtime|bleacher|penalty|dugout|arena|billiard|\bpool\b/,'lager ale ipa wheat red white marg gt cola rootb lemon water wings bbq burger nachos mozz fries slid',{taps:6,tvs:6,woods:[0x5a3a24,0x3a2a20],uph:[0x8a2420,0x1f3f66]});
BAR('pub',/\bpub\b|irish|celtic|shamrock|public house|\bo[a-z]*(brien|malley|neil|connor|toole|shea|hara)|gastropub|\binn\b|\barms\b/,'lager ale stout cider whisk red white cola ging water fish burger pretz fries mozz',{taps:6,woods:[0x4a2a18,0x5a3018],uph:[0x1f4a34,0x5a1f1c],tvs:1,pub:1});
BAR('lounge',/lounge|cocktail|martini|speakeasy|night ?club|\bclub\b/,'marg oldf mart mojito gt whisk lager red white bubbly cola virgin water slid fries olives cheese',{taps:0,woods:[0x2e2220,0x3a2c28],uph:[0x3a2f56,0x1f4a4c,0x5a2430],glow:[0x7a5cff,0x2fc4d8,0xff5c8a]});
BAR('bar',null,'lager ale ipa stout red white marg oldf gt whisk cola lemon water burger wings fries nachos pretz',{taps:6,tvs:3,woods:[0x5a3620,0x6e4426,0x40281a],uph:[0x6a1f1c,0x2a2a2c,0x2f4a3a]});
/* sit-down restaurants (owner 2026-12-23, plan phase 4): flow table = a host seats you, a server takes the order, a cook makes it
   (js/enh/dinelife.js); layout dine = js/enh/shopdine.js. plate = how the dish looks on the table, shape = to go, fire = where the cook makes it,
   side = what lies next to it, cat = start or sweet (none = a main dish) */
const dish=(id,n,i,shape,plate,food,fire,o)=>Object.assign({id,n,i,hold:'bag',shape,plate,food,fire,way:'cook'},o), pie=(id,n,food)=>dish(id,n,'🍕','slice','pizza',food,'oven',{hold:'box'}), hot=(id,n,i,col)=>({id,n,i,hold:'cup',glass:'mug',hot:1,col,way:'gun',soft:1}), S1={cat:'start'}, S2={cat:'sweet'};
const DINE=Object.assign({},BARS,{
  coffee:hot('coffee','Coffee','☕',0x2e1a10), tea:hot('tea','Hot tea','🍵',0xa8662c), gtea:hot('gtea','Green tea','🍵',0xb8b85a), itea:soft('itea','Iced tea','🧋',0x9a5424,{ice:1}), oj:soft('oj','Orange juice','🍊',0xf2a02a), horch:soft('horch','Horchata','🥛',0xeadfc8,{ice:1}), lassi:soft('lassi','Mango lassi','🥭',0xf2b84a),
  sirl:dish('sirl','Sirloin steak','🥩','clam','steak',0x5e2e1c,'grill',{side:['mash','green']}), ribeye:dish('ribeye','Ribeye steak','🥩','clam','steak',0x6a3420,'grill',{side:['potato','green']}), ribs:dish('ribs','Rack of ribs','🍖','clam','ribs',0x6e2414,'grill',{side:['fries','slaw']}), roast:dish('roast','Roast chicken','🍗','clam','chicken',0xb9762e,'oven',{side:['mash','green']}), fchick:dish('fchick','Fried chicken dinner','🍗','clam','chicken',0xc9843a,'fry',{side:['mash','corn']}),
  salmon:dish('salmon','Grilled salmon','🐟','clam','fillet',0xe8865a,'grill',{side:['rice','green']}), shrimp:dish('shrimp','Shrimp plate','🍤','clam','shrimp',0xe8945a,'fry',{side:['fries','slaw']}), meatl:dish('meatl','Meatloaf','🍽️','clam','slabs',0x7a4428,'oven',{side:['mash','green']}),
  club:dish('club','Club sandwich','🥪','sub','sand',0xe8c8a4,'prep',{side:['fries']}), melt:dish('melt','Patty melt','🥪','sub','sand',0x6a3a22,'grill',{side:['fries']}), pulled:dish('pulled','Pulled pork sandwich','🥪','burger','sand',0x8a4a2a,'prep',{side:['slaw']}), cburger:dish('cburger','Cheeseburger','🍔','burger','burger',0xf0b030,'grill'),
  spag:dish('spag','Spaghetti and meatballs','🍝','clam','pasta',0xc23a22,'range',{ball:1}), alfr:dish('alfr','Fettuccine Alfredo','🍝','clam','pasta',0xeed99e,'range'), lasag:dish('lasag','Lasagna','🍝','clam','brick',0xc4472a,'oven'), mpie:pie('mpie','Margherita pizza',0xf2c75c), ppie:pie('ppie','Pepperoni pizza',0xb8321f), vpie:pie('vpie','Veggie pizza',0x4a8a3a),
  caes:dish('caes','Caesar salad','🥗','clam','salad',0xf4ead0,'prep'), house:dish('house','House salad','🥗','clam','salad',0xd2402e,'prep',S1), gsal:dish('gsal','Greek salad','🥗','clam','salad',0x3a2a3a,'prep'), soup:dish('soup','Soup of the day','🥣','ricebox','soup',0xd98a3a,'range',S1), tort:dish('tort','Tortilla soup','🥣','ricebox','soup',0xb8431f,'range',S1), miso:dish('miso','Miso soup','🥣','ricebox','soup',0xc9a060,'range',S1),
  garlic:dish('garlic','Garlic bread','🥖','roll','bread',0xe0b060,'oven',S1), pcake:dish('pcake','Stack of pancakes','🥞','clam','pancakes',0xd9a050,'grill'), waffle:dish('waffle','Waffle with berries','🧇','clam','waffle',0xcf8f3e,'grill'), eggs:dish('eggs','Eggs and bacon','🍳','clam','eggs',0xf2b020,'grill',{side:['hash']}), omel:dish('omel','Ham and cheese omelet','🍳','clam','omelet',0xf0c850,'grill',{side:['hash']}), ftoast:dish('ftoast','French toast','🍞','clam','slabs',0xd09a4e,'grill',{syrup:1}),
  tacos:dish('tacos','Three tacos','🌮','taco','tacos',0x7a4426,'grill'), enchi:dish('enchi','Enchiladas','🌯','clam','enchi',0xb8391f,'oven',{side:['rice','beans']}), fajita:dish('fajita','Chicken fajitas','🥘','clam','sizzle',0xd9a45c,'grill'), burr:dish('burr','Burrito','🌯','burrito','burritop',0xe6cfa2,'grill',{side:['rice','beans']}), quesa:dish('quesa','Quesadilla','🫓','slice','quesa',0xf0c060,'grill'), chips:dish('chips','Chips and salsa','🥣','fries','chips',0xe8c25a,'fry',S1), churro:dish('churro','Churros','🥨','fries','sticks',0xb8733a,'fry',S2),
  ramen:dish('ramen','Ramen','🍜','ricebox','noodles',0xd9a850,'wok'), padth:dish('padth','Pad thai','🍜','ricebox','stir',0xd98a3a,'wok',{noodle:1}), frice:dish('frice','Fried rice','🍚','ricebox','stir',0xead29a,'wok'), orang:dish('orang','Orange chicken','🥡','ricebox','stir',0xd9681e,'wok',{side:['rice']}), beefb:dish('beefb','Beef and broccoli','🥡','ricebox','stir',0x5a7a34,'wok',{side:['rice']}), sushi:dish('sushi','Sushi rolls','🍣','clam','sushi',0xe8744a,'prep'), dump:dish('dump','Dumplings','🥟','nuggets','dumplings',0xead9b8,'wok',S1), eggr:dish('eggr','Egg rolls','🥟','fries','sticks',0xc98a3c,'fry',S1),
  brisk:dish('brisk','Brisket plate','🍖','clam','slabs',0x4a2216,'oven',{side:['slaw','beans']}), mac:dish('mac','Mac and cheese','🧀','ricebox','mac',0xf2b22e,'oven',S1), cornb:dish('cornb','Cornbread','🍞','roll','bread',0xe8b84a,'oven',S1),
  tikka:dish('tikka','Chicken tikka masala','🍛','ricebox','curry',0xd9661e,'range'), saag:dish('saag','Spinach and cheese curry','🍛','ricebox','curry',0x3f6a2a,'range'), dal:dish('dal','Yellow lentils','🍛','ricebox','curry',0xe0a030,'range'), biry:dish('biry','Vegetable biryani','🍚','ricebox','stir',0xe8b84a,'range'), tand:dish('tand','Tandoori chicken','🍗','clam','chicken',0xc2411e,'oven',{side:['rice','slaw']}), naan:dish('naan','Naan bread','🫓','roll','naan',0xecd3a0,'oven',S1), samo:dish('samo','Samosas','🥟','nuggets','samosa',0xd09448,'fry',S1),
  gyro:dish('gyro','Gyro','🥙','burrito','gyro',0x7a4a2c,'grill',{side:['fries']}), kebab:dish('kebab','Chicken kebabs','🍢','clam','kebab',0xc9883a,'grill',{side:['rice','slaw']}), mous:dish('mous','Moussaka','🍽️','clam','brick',0xd9a050,'oven'), hummus:dish('hummus','Hummus and pita','🫓','ricebox','hummus',0xe6cf9c,'prep',S1), bakl:dish('bakl','Baklava','🍯','nuggets','baklava',0xc98a3a,'prep',S2),
  cheesec:dish('cheesec','Cheesecake','🍰','clam','cake',0xf6e6b8,'prep',{cat:'sweet',top:0xc4263a}), apple:dish('apple','Apple pie','🥧','clam','cake',0xd09a4e,'prep',{cat:'sweet',crust:1}), choc:dish('choc','Chocolate cake','🍰','clam','cake',0x4a2616,'prep',{cat:'sweet',top:0x2e160c}), tira:dish('tira','Tiramisu','🍰','clam','cake',0xecd9b0,'prep',{cat:'sweet',top:0x5a3420})});
const TABLE=(id,match,list,look,o)=>{ const menu=MENU[id]=list.split(' ').map(k=>DINE[k]); PROFILES[id]=Object.assign({types:['restaurant'],layout:'dine',flow:'table',menu,match,look,shirt:0x1f2023,apron:0x2b211b,straw:0x1c1c1e,
  boards:[['TO DRINK',m=>!m.plate],['MAIN DISHES',m=>m.plate&&!m.cat],['STARTERS & SWEETS',m=>!!m.cat]],
  hi:['Hi there! What can I get you?','Hello! Are you ready to order?','Hi, welcome! What would you like today?']},o); };
/* line = the kitchen, most needed first: [station, what stands there (js/enh/shopdine.js), width] */
TABLE('indian',/\bindia|curry|tandoor|masala|bombay|biryani|punjab|himalay|nepal/,'lassi tea cola water lager white tikka saag dal biry tand naan samo',{style:'indian',woods:[0x5a2e1a,0x6e3a20],uph:[0x7a1f3a,0x1f5a5a],line:[['range','range',.95],['oven','oven',1.0],['prep','make',.9],['fry','fryer',.5]],pans:'asian'});
TABLE('greek',/greek|gyro|mediterran|keba?b|kabob|falafel|athen|zorba|leban|\bpita\b|olympi/,'coffee cola lemon water red white gyro kebab mous gsal hummus fries bakl',{style:'greek',woods:[0xc9a474,0xe6dccb],uph:[0x1f5a9a,0x2f7ab8],line:[['grill','grill',.95],['prep','make',.95],['oven','oven',1.0],['fry','fryer',.5]],pans:'mexican'});
TABLE('noodle',/china|chinese|\bwok|thai|\bpho\b|sushi|asian|japan|hibachi|ramen|teriyaki|noodle|dragon|hunan|szechuan|mandarin|peking|bamboo|korea|viet|saigon|tokyo|bento|panda|lotus|kitchen of siam/,'gtea cola water lager white ramen padth frice orang beefb sushi miso dump eggr',{style:'asian',woods:[0x3a1f16,0x5a2a1c],uph:[0x8a1f1c,0x26282b],line:[['wok','wok',.95],['prep','make',.9],['fry','fryer',.5],['range','range',.7]],pans:'asian'});
TABLE('italian',/\bital|pizz|pasta|trattoria|ristorante|osteria|olive garden|rosati|giordano|malnati|napoli|\broma\b|sicil|tuscan|\bbella\b|parma|\bvilla\b|\bvitos?\b|\bginos?\b|luigi|\bmarios?\b|carrabba|maggiano|\bnonna/,'cola lemon itea water red white lager spag alfr lasag mpie ppie vpie caes soup garlic tira',{style:'italian',woods:[0x7a4a2a,0x5a3420],uph:[0x7a1f1c,0x2f5a3a],line:[['oven','oven',1.05],['range','range',.95],['prep','make',1]],pans:'pizza'});
TABLE('cantina',/mexic|taco|cantina|taquer|burrit|azteca|jalisco|salsa|margarita|tequila|agave|fajita|churro|^(el|la|los|las) /,'horch cola lemon water lager marg tacos enchi fajita burr quesa chips tort churro',{style:'mexican',woods:[0x9a5a2c,0xb0703a],uph:[0xb8431f,0x2f7a6a,0xc8861f],line:[['grill','grill',1],['prep','make',1],['oven','oven',.95],['fry','fryer',.5],['range','range',.7]],pans:'mexican'});
TABLE('smoke',/\bbbq|barb[eq]|smoke|\bribs?\b|brisket|\bpit\b|dickey/,'cola itea lemon water lager ale brisk ribs pulled fchick bbq mac cornb apple',{style:'smoke',woods:[0x8a5a34,0x6a4426],uph:[0x3a3a3c,0x7a2a1c],line:[['oven','oven',1.05],['grill','grill',.95],['prep','make',.9],['fry','fryer',.5]],pans:'burger'});
TABLE('diner',/diner|pancake|waffle|breakfast|brunch|\begg|omelet|\bihop\b|dennys|bob evans|cracker barrel|cafe|coffee|sunrise|skillet|griddle|family rest|steak n shake|southern belle/,'coffee tea oj cola water pcake waffle eggs omel ftoast cburger club melt soup fries apple',{style:'diner',woods:[0xb0b4b8,0xc9b08a],uph:[0xb5281f,0x2a8a8a],line:[['grill','grill',1.1],['prep','make',.95],['fry','fryer',.5],['range','range',.7]],pans:'burger'},{apron:0xf2f0ea});
TABLE('steakh',/steak|chop ?house|\bprime\b|outback|longhorn|roadhouse|seafood|lobster|oyster|\bfish|supper club/,'itea cola water red white lager oldf sirl ribeye ribs salmon shrimp roast caes soup cheesec',{style:'steak',woods:[0x3a2418,0x4a2e1c],uph:[0x5a1f1c,0x3a2a22],line:[['grill','grill',1.2],['oven','oven',1],['prep','make',.9],['range','range',.8],['fry','fryer',.5]],pans:'burger'});
TABLE('family',null,'cola itea lemon water coffee lager red cburger club roast sirl salmon spag caes wings mozz soup fries choc',{style:'family',woods:[0x8a5a34,0x6e4426,0xa57a50],uph:[0x6a1f1c,0x2f4a3a,0x3a4a66],line:[['grill','grill',1.1],['fry','fryer',.55],['prep','make',.95],['oven','oven',1],['range','range',.8]],pans:'burger'});
/* shops where you take things off the shelves yourself and pay at the register (owner 2026-12-23, plan phase 5): flow shelf = js/enh/storelife.js,
   layout shelf = js/enh/shopshelf.js. at = where it is kept (a machine there, or an aisle of js/enh/goods.js); g = the package on the shelf
   (goods.js), k = its size next to that one; wrap = a package drawn in shopshelf.js; seal = a closed drink: it can go in a bag; dry = nothing you'd eat
   on the spot */
const shelf=(at,g,n,i,o)=>Object.assign({id:g,n,i,hold:'bag',at,g,way:'shelf'},o), D1={hold:'cup',seal:1}, X1={dry:1}, self=(at,id,n,i,col,o)=>Object.assign({id,n,i,hold:'cup',ask:'size',at,col,way:'shelf'},o), fresh=(at,id,n,i,shape,food)=>({id,n,i,hold:'bag',at,shape,food,way:'shelf'});
MENU.gas=[self('coffee','gcof','Coffee','☕',0x3a2114,{hot:1}),self('coffee','gdark','Dark roast coffee','☕',0x24130a,{hot:1}),self('coffee','gdecaf','Decaf coffee','☕',0x4a2c1a,{hot:1}),self('coffee','gcapp','Cappuccino','☕',0xd0a87c,{hot:1}),self('coffee','gcocoa','Hot chocolate','🍫',0x6a3f28,{hot:1}),
  self('fountain','fcola','Fountain cola','🥤',0x2a120a),self('fountain','flime','Fountain lemon-lime','🥤',0xdfe9c8),self('fountain','flemon','Fountain lemonade','🍋',0xf3e08a),self('fountain','ftea','Fountain iced tea','🧋',0x9a5424),
  self('slush','sred','Cherry slush','🍒',0xd8283a),self('slush','sblue','Blue raspberry slush','🧊',0x2a7ad8),self('slush','sgreen','Green apple slush','🍏',0x4ab04a),
  fresh('grill','hdog','Hot dog','🌭','dog',0xb5522e),fresh('grill','taqui','Taquito','🌯','roll',0xc98a3c),fresh('grill','bburr','Breakfast burrito','🌯','burrito',0xe6cfa2),
  fresh('bakery','glaze','Glazed donut','🍩','donut',0xe8c08a),fresh('bakery','choc','Chocolate donut','🍩','donut',0x5a3220),fresh('bakery','pink','Sprinkle donut','🍩','donut',0xf2a0b8),fresh('bakery','roll','Cinnamon roll','🥐','roll',0xb5722e),
  {id:'cbar',n:'Chocolate bar',i:'🍫',hold:'bag',at:'candy',wrap:'bar',food:0x7a3a24,way:'shelf'},{id:'nbar',n:'Peanut bar',i:'🥜',hold:'bag',at:'candy',wrap:'bar',food:0xe0902a,way:'shelf'},{id:'gum',n:'Pack of gum',i:'🍬',hold:'bag',at:'candy',wrap:'gum',food:0x3a9a6a,way:'shelf'},{id:'mints',n:'Tin of mints',i:'🍬',hold:'bag',at:'candy',wrap:'tin',food:0x4a8ac0,way:'shelf'},
  shelf('snacks','chips','Potato chips','🥔'),shelf('snacks','ripple','Ridged chips','🥔'),shelf('snacks','nacho','Nacho chips','🌮'),shelf('snacks','pretzel','Pretzels','🥨'),shelf('snacks','popcorn','Popcorn','🍿'),shelf('snacks','cookies','Cookies','🍪'),shelf('snacks','crackers','Crackers','🍘'),shelf('snacks','granola','Granola bars','🌾'),
  shelf('drinks','water','Bottled water','💧',Object.assign({col:0xc4e2f0},D1)),shelf('drinks','cola','Bottled cola','🥤',Object.assign({col:0x3a1c16,k:.68},D1)),shelf('drinks','lime','Bottled lemon-lime','🥤',Object.assign({col:0x5aa04a,k:.68},D1)),shelf('drinks','orange','Orange soda','🍊',Object.assign({col:0xe88a30,k:.68},D1)),shelf('drinks','juice','Bottled juice','🧃',Object.assign({col:0xe8a040,k:.72},D1)),
  {id:'energy',n:'Energy drink',i:'⚡',hold:'cup',seal:1,at:'drinks',wrap:'can',col:0x8ac040,food:0x23262c,way:'shelf'},{id:'canc',n:'Canned coffee',i:'☕',hold:'cup',seal:1,at:'drinks',wrap:'can',col:0xc29468,food:0x7a4c30,way:'shelf'},
  shelf('cooler','choco','Chocolate milk','🥛',Object.assign({col:0x6a4430,k:.72},D1)),shelf('cooler','milk','Jug of milk','🥛',X1),shelf('cooler','yogurt','Yogurt','🍓'),shelf('cooler','cheese','Cheese','🧀'),shelf('cooler','butter','Butter','🧈',X1),shelf('cooler','eggs','Eggs','🥚',X1),
  shelf('freezer','icecream','Tub of ice cream','🍨'),shelf('freezer','pizza','Frozen pizza','🍕',X1),shelf('freezer','peasF','Frozen peas','🫛',X1),
  shelf('canned','soup','Can of soup','🥫',X1),shelf('canned','beans','Can of beans','🥫',X1),shelf('canned','corn','Can of corn','🌽',X1),shelf('canned','sauce','Pasta sauce','🍅',X1),shelf('canned','pasta','Pasta','🍝',X1),shelf('canned','mac','Macaroni','🧀',X1),
  shelf('breakfast','hoops','Cereal hoops','🥣'),shelf('breakfast','flakes','Cereal flakes','🥣'),shelf('breakfast','oats','Oats','🌾',X1),shelf('breakfast','bread','Loaf of bread','🍞'),shelf('breakfast','peanut','Peanut butter','🥜',X1),shelf('breakfast','jam','Jam','🍓',X1),
  shelf('household','towels','Paper towels','🧻',X1),shelf('household','tissue','Tissues','🧻',X1),shelf('household','dish','Dish soap','🧴',X1),shelf('household','suds','Laundry soap','🧺',X1),shelf('household','bleach','Cleaner','🧽',X1)];
PROFILES.gas={types:['gas'],layout:'shelf',flow:'shelf',menu:MENU.gas,shirt:0x2c3038,apron:null,straw:0xd8322a,hi:['Hi there!','Hello! Let me know if you need anything.','Hi, welcome in!'],
  boards:[['DRINKS',m=>m.hold==='cup'],['HOT & FRESH',m=>/grill|bakery/.test(m.at)],['ON THE SHELVES',m=>m.hold!=='cup'&&!/grill|bakery/.test(m.at)]]};
/* the other stores (plan phase 5, part 2). types / subs / match = which businesses (the map's subclass first, then the name, else the one with neither);
   aisle = what the shelves in the middle hold, wall = those along the walls, cold = the coolers (0 = none), all aisles of js/enh/goods.js;
   at:'case' = set out on a display (js/enh/shopshelf.js) and drawn by js/enh/shopwares.js; till = what is behind the cashier */
const from=(...L)=>MENU.gas.filter(m=>L.includes(m.at)&&m.ask!=='size'), ware=(at,id,n,i,wrap,food,o)=>Object.assign({id,n,i,hold:'bag',at,wrap,food,dry:1,way:'shelf'},o), fruit=(id,n,i,food,o)=>ware('produce',id,n,i,'fruit',food,Object.assign({f:id,dry:0},o));
const HEALTH=[shelf('health','vitamin','Vitamins','💊',X1),shelf('health','bandage','Bandages','🩹',X1),shelf('health','paste','Toothpaste','🪥',X1),shelf('health','shampoo','Shampoo','🧴',X1),shelf('health','lotion','Lotion','🧴',X1)], BAKING=[shelf('baking','flour','Flour','🌾',X1),shelf('baking','sugar','Sugar','🍚',X1),shelf('baking','spice','Spices','🌿',X1),shelf('baking','oil','Olive oil','🫒',X1)],
  PETS=[shelf('pets','kibble','Dog food','🐶',X1),shelf('pets','catfood','Cat food','🐱',X1)], GAME=(at,n)=>shelf(at,'game',n||'Board game','🎲',X1), TOYS=[shelf('toys','robot','Toy robot','🤖',X1),shelf('toys','puzzle','Puzzle','🧩',X1)], GIFT=[shelf('gifts','gift','Gift box','🎁',X1),ware('gifts','mug','Mug','☕','mug',0x4a7a8a),ware('gifts','vase','Vase','🏺','vase',0xb85a3a),ware('gifts','candle','Candle','🕯️','candle',0xe8e0cc)],
  BOOKS=[shelf('books','book1','Novel','📘',X1),shelf('books','book2','Mystery','📕',X1),shelf('books','book3','Travel book','📗',X1)], WINE=[shelf('wine','wineR','Red wine','🍷',X1),shelf('wine','wineW','White wine','🍾',X1)], BEER=shelf('beer','beer','Six-pack of lager','🍺',X1);
const STORE=(id,types,menu,o)=>{ MENU[id]=menu; const seen=new Set(); PROFILES[id]=Object.assign({types,layout:'shelf',flow:'shelf',menu:menu.filter(m=>!seen.has(m.id)&&seen.add(m.id)),shirt:0x2c3038,apron:null,straw:0xd8322a,cold:0,hi:['Hi there!','Hello! Let me know if you need anything.','Hi, welcome in!'],boards:[]},o); };
STORE('liquor',['grocery'],[...WINE,shelf('spirits','whisky','Whiskey','🥃',X1),shelf('spirits','vodka','Vodka','🍸',X1),BEER,...from('snacks','drinks','candy')],{subs:/^(alcohol|wine|beverages)$/,match:/liquor|\bwines?\b|spirits|\bbeer\b|bottle shop|binnys/,aisle:['wine','spirits','wine','snacks'],wall:'spirits',cold:['beer','beer','drinks'],hi:['Hi there!','Hello! Looking for something special?','Hi, welcome in!']});
STORE('pets',['grocery'],[...PETS,ware('case','pball','Dog ball','🎾','ball',0xc8d840,{col:0xf4f4ee}),ware('case','pbear','Squeaky bear','🧸','teddy',0xa87848)],{subs:/^pet$/,match:/\bpets?\b|petco|petsmart|petland/,aisle:['pets'],wall:'pets',hi:['Hi! Is it for a dog or a cat?','Hello! Bring your pup next time!','Hi, welcome in!']});
STORE('market',['grocery'],[fruit('apple','Apple','🍎',0xb8302a),fruit('orange','Orange','🍊',0xf0902a),fruit('tomato','Tomato','🍅',0xd0382a),fruit('pepper','Bell pepper','🫑',0xd8402a),fruit('lemon','Lemon','🍋',0xf2d23a,X1),fruit('lettuce','Head of lettuce','🥬',0x7aae48,X1),fruit('potato','Potato','🥔',0xb48a58,X1),
  ...from('cooler','freezer','drinks','snacks','canned','breakfast','household','candy'),...BAKING,...PETS,...HEALTH],{few:['snacks','canned','household','baking','health','breakfast','pets','drinks'],cold:['cooler','drinks','cooler','freezer','drinks'],staff:'stock',hi:['Hi! Did you find everything?','Hello! How are you today?','Hi there! Find everything okay?']});
STORE('pharmacy',['pharmacy'],[...HEALTH,...from('snacks','drinks','household','candy')],{aisle:['health','household','snacks','health','drinks'],wall:'health',staff:'rx',hi:['Hi! Let me know if you need help.','Hello! Did you find everything?','Hi, welcome in!']});
STORE('auto',['hardware'],[shelf('auto','motor','Motor oil','🛢️',X1),shelf('auto','washer','Washer fluid','🧴',X1),shelf('auto','wiper','Wiper blade','🌧️',X1),shelf('auto','bulbs','Headlight bulb','💡',X1),ware('case','abat','Car battery','🔋','battery',0x24282c,{col:0xb8322a}),ware('case','aflash','Flashlight','🔦','flash',0xe0b020),...from('candy')],{subs:/^car_parts$/,match:/auto ?parts|autozone|oreilly|advance auto|\bnapa\b|carquest/,aisle:['auto'],wall:'auto',hi:['Hi! What are you working on?','Hello! What do you drive?','Hi there! Need a hand finding something?']});
STORE('hardware',['hardware'],[shelf('hardware','paint','Can of paint','🎨',X1),shelf('hardware','screws','Box of screws','🔩',X1),shelf('hardware','drill','Power drill','🛠️',X1),shelf('hardware','bulbs','Light bulbs','💡',X1),shelf('hardware','glue','Wood glue','🧴',X1),ware('case','hammer','Hammer','🔨','hammer',0xb8322a),ware('case','tape','Tape measure','📏','tape',0xe8b820),ware('case','driver','Screwdriver','🪛','driver',0xd8602a),ware('case','flash','Flashlight','🔦','flash',0x2a2e34),...from('candy')],
  {aisle:['hardware'],wall:'hardware',staff:'stock',hi:['Hi! What are you working on?','Hello! Need a hand finding something?','Hi there! Fixing something up?']});
STORE('tech',['books'],[shelf('tech','cable','Phone charger','🔌',X1),shelf('tech','headph','Headphones','🎧',X1),GAME('tech','Video game'),...TOYS.map(m=>Object.assign({},m,{at:'tech'})),ware('case','twatch','Smart watch','⌚','watch',0x2a2e34),ware('case','tcar','Model car','🏎️','toycar',0x2a6ac0),ware('case','tlamp','Desk lamp','💡','lamp',0x3a4a5a)],{subs:/^(electronics|video_games|mobile_phone|computer|music|musical_instrument)$/,match:/gamestop|gaming|best buy|wireless|t-?mobile|verizon|electronic|computer|video game/,aisle:['tech','tech','toys'],wall:'tech',staff:'stock',hi:['Hi! Looking for anything in particular?','Hello! Shout if you want to try something.','Hi, welcome in!']});
STORE('toys',['books'],[...TOYS,GAME('toys'),...GIFT,ware('case','teddy','Teddy bear','🧸','teddy',0xa87848),ware('case','ball','Ball','🏐','ball',0xd8483a,{col:0x3a7ac0}),ware('case','toycar','Toy car','🚗','toycar',0x2a6ac0)],{subs:/^(toys|games|gift|antiques|stationery)$/,match:/\btoys?\b|\bgifts?\b|hallmark|\bgames?\b|hobby/,aisle:['toys','toys','gifts'],wall:'toys',hi:['Hi! Is it a present?','Hello! Have a look around.','Hi, welcome in!']});
STORE('books',['books'],[...BOOKS,GAME('books'),ware('case','bmug','Mug','☕','mug',0x4a7a8a),ware('case','bcandle','Candle','🕯️','candle',0xe8e0cc)],{aisle:['books'],wall:'books',noApron:1,hi:['Hi! Looking for a good read?','Hello! Take your time.','Hi, welcome in!']});
STORE('clothing',['clothing'],[ware('folded','shirt','T-shirt','👕','shirt',0x2a3a5a),ware('folded','hoodie','Hoodie','🧥','hoodie',0x6a7a8a),ware('folded','jeans','Jeans','👖','jeans',0x3a5078),ware('folded','scarf','Scarf','🧣','scarf',0x8a3a3a,{col:0xe8e2d6}),ware('folded','socks','Socks','🧦','socks',0xe8e2d6,{col:0x8a3a3a}),ware('case','cap','Baseball cap','🧢','cap',0x2f5a8a),ware('case','shoes','Sneakers','👟','shoes',0xf0efea,{col:0x3a5a8a}),ware('case','shades','Sunglasses','🕶️','glasses',0x1c1c1e)],{noApron:1,till:'plain',staff:'stock',hi:['Hi! Let me know if you need a size.','Hello! The fitting rooms are at the back.','Hi, welcome in!']});
STORE('optician',['jewelry'],[ware('case','glasses','Glasses','👓','glasses',0x5a3a24),ware('case','shades','Sunglasses','🕶️','glasses',0x1c1c1e)],{subs:/^optician$/,match:/optic|eyewear|\beyes?\b|vision|glasses/,noApron:1,till:'plain',glass:1,shirt:0xf2f3f4,hi:['Hello! Looking for new frames?','Hi! Try on any pair you like.','Welcome! Take your time.']});
STORE('jewelry',['jewelry'],[ware('case','ring','Ring','💍','ring',0xe0b050),ware('case','neck','Necklace','📿','neck',0xe0b050),ware('case','watch','Watch','⌚','watch',0xc8ccd0),ware('case','glasses','Glasses','👓','glasses',0x5a3a24)],{noApron:1,till:'plain',glass:1,shirt:0x1f2023,hi:['Hello! May I show you something?','Hi! Is it a special occasion?','Welcome! Take your time.']});
STORE('florist',['florist'],[ware('flowers','rose','Roses','🌹','bouquet',0xc02a3a,{f:'rose'}),ware('flowers','tulip','Tulips','🌷','bouquet',0xe87a9a,{f:'tulip'}),ware('flowers','daisy','Daisies','🌼','bouquet',0xf6f4ec,{f:'daisy'}),ware('flowers','sun','Sunflowers','🌻','bouquet',0xf0b828,{f:'sun'}),ware('case','fern','Fern','🪴','plant',0x4a8a3a,{f:'fern',col:0xb8684a}),ware('case','orchid','Orchid','🪻','plant',0xe8e4da,{f:'orchid'}),ware('case','cactus','Cactus','🌵','plant',0x5a8a4a,{f:'cactus',col:0xb8684a}),ware('case','fvase','Vase','🏺','vase',0x7ab0b8)],{till:'plain',shirt:0x3a4a3a,hi:['Hi! Who are the flowers for?','Hello! Everything is fresh today.','Hi, welcome in!']});
STORE('bicycle',['bicycle'],[ware('case','helmet','Bike helmet','🚴','helmet',0x2a6ac0),ware('case','bell','Bike bell','🔔','bell',0xc8ccd0),ware('case','bidon','Water bottle','🚰','bidon',0x3aa0c8)],{till:'plain',hi:['Hi! Do you ride a lot?','Hello! Looking for some gear?','Hi, welcome in!']});
STORE('furniture',['furniture'],[ware('case','lamp','Table lamp','💡','lamp',0x4a7a8a),ware('case','cushion','Cushion','🛋️','cushion',0xc88a3a),ware('case','frame','Picture frame','🖼️','frame',0x6e4a30),ware('case','hvase','Vase','🏺','vase',0xb85a3a),ware('case','hcandle','Candle','🕯️','candle',0xe8e0cc)],{noApron:1,till:'plain',hi:['Hi! Try any sofa you like.','Hello! Furnishing a new place?','Hi, welcome in!']});
STORE('shop',['shop'],[...GIFT,GAME('gifts'),...BOOKS.map(m=>Object.assign({},m,{at:'gifts'})),ware('case','steddy','Teddy bear','🧸','teddy',0xa87848),ware('case','scap','Baseball cap','🧢','cap',0x2f5a8a),...from('candy')],{wall:'gifts'});
/* the big stores that sell everything (owner 2026-12-23, phase 5 part 3): dept = the departments from one side wall to the other, food first; js/enh/interiors.js lays them out, with clothes in the middle and a pharmacy counter at the back */
STORE('super',['grocery'],[...PROFILES.market.menu,...WINE,BEER,...PROFILES.hardware.menu.filter(m=>m.at==='hardware'),...PROFILES.auto.menu.filter(m=>m.at==='auto'&&m.id!=='bulbs'),...PROFILES.tech.menu.filter(m=>m.at==='tech'&&m.id!=='game'&&!TOYS.some(t=>t.id===m.id)),...TOYS,GAME('toys'),Object.assign(GAME('tech','Video game'),{id:'vgame'}),...BOOKS,...GIFT,...PROFILES.clothing.menu.filter(m=>m.at==='folded'),
  ware('case','teddy','Teddy bear','🧸','teddy',0xa87848),ware('case','cap','Baseball cap','🧢','cap',0x2f5a8a),ware('case','shoes','Sneakers','👟','shoes',0xf0efea,{col:0x3a5a8a}),ware('case','lamp','Table lamp','💡','lamp',0x4a7a8a),ware('case','cushion','Cushion','🛋️','cushion',0xc88a3a),ware('case','flash','Flashlight','🔦','flash',0x2a2e34)],
  {match:/\bmeijer|wal-?mart|super ?center|hypermarket/,dept:['canned','breakfast','snacks','baking','drinks','wine','snacks','household','household','pets','health','health','books','toys','toys','tech','tech','hardware','hardware','auto'],few:['snacks','canned','household','drinks','health','breakfast','toys'],cold:['cooler','drinks','freezer','cooler','beer','freezer'],staff:'stock',shirt:null,hi:['Hi! Did you find everything?','Hello! How are you today?','Hi there! Find everything okay?']});
/* places where somebody does something for you (owner 2026-12-23, plan phase 6; js/enh/servicelife.js runs them, js/enh/interiors.js `serve` says where).
   does = what you can ask for: T = how long it takes (s), say = what they tell you meanwhile, end = at the end, gives = something from `menu` to take along,
   ask = pick first (style, color, beard; what js/enh/player.js has), look = the choice is put on your player.
   who = who does it, desk = who meets you first (none = go straight to a free chair or window), wear = their shirt when no chain color is known.
   {it} = your pick, {car} = your car. No money (owner) */
const SERVE=(id,types,menu,does,o)=>{ MENU[id]=menu; PROFILES[id]=Object.assign({types,layout:'serve',flow:'service',menu,does,shirt:null,wear:0x2c3038,apron:null,straw:0xd8322a,boards:[],who:'clerk',desk:null,hi:['Hi there! How can I help?','Hello! What can we do for you today?','Hi, welcome in!'],next:['Come on over, I\'m ready for you!','You\'re next. Right this way!']},o); };
const job=(id,n,i,T,say,end,o)=>Object.assign({id,n,i,T,say,end},o), PARCEL=ware('gives','parcel','Package','📦','parcel',0xc09a6a), PAPERS=(id,n,food)=>ware('gives',id,n,'📁','papers',food), SHAMPOO=Object.assign(shelf('health','shampoo','Shampoo','🧴',X1),{});
const CUT=job('cut','Haircut','✂️',15,['{it}? Good choice. Sit back.','Chin down a little, please.','Just evening out the sides.'],'There you go! How do you like it?',{ask:'style',look:'hairStyle'}), TINT=job('tint','Hair color','🎨',16,['This shade will look great on you.','Let that sit for a moment.','And a quick rinse.'],'All done. That color suits you!',{ask:'color',look:'hair'});
SERVE('salon',['salon'],[SHAMPOO],[CUT,TINT,job('dry','Wash and blow-dry','💨',12,['Is the water warm enough?','You have great hair.'],'There, nice and fresh!',{gives:'shampoo'})],{who:'stylist',desk:'receptionist',wear:0x1f2023,apron:0x2a2a2d,hi:['Hi! Are you here for a haircut?','Hello! What are we doing today?','Welcome! New look today?']});
SERVE('barber',['barber'],[SHAMPOO],[CUT,job('shave','Beard trim','🧔',13,['{it}, you got it.','Hold still for me.','Just the edges now.'],'Sharp! Take a look.',{ask:'beard',look:'beard'}),TINT],{who:'barber',wear:0x2a3038,apron:0x1c1c1e,hi:['Hey there! Take any free chair.','How\'s it going? Have a seat.','Hi! What are we doing today?']});
SERVE('nails',['salon'],[ware('gives','lotion2','Hand cream','🧴','candle',0xf2d8e0)],[job('mani','Manicure','💅',14,['Relax your hands for me.','That color is popular this week.','Almost dry.'],'All done. They look lovely!'),job('hands','Hand massage','🤲',12,['Tell me if that\'s too much.','You\'ve been driving a lot, haven\'t you?'],'There, much better.',{gives:'lotion2'})],{subs:/^beauty$/,match:/\bnails?\b|beauty|\blash|\bbrow|\bwax|\bspa\b|\btan(ning)?\b/,who:'nail artist',desk:'receptionist',wear:0xf0c8d4,hi:['Hi! Pick a color you like!','Hello! Do you have an appointment?']});
SERVE('massage',['salon'],[ware('gives','oil','Candle','🕯️','candle',0xe8e0cc)],[job('back','Shoulder massage','💆',15,['Take a deep breath.','You\'re tight right here.','Let your shoulders drop.'],'All done. Drink some water today.')],{subs:/^massage$/,match:/massage/,who:'massage therapist',desk:'receptionist',wear:0xe4ece6,hi:['Hello! Welcome. Come and relax.']});
SERVE('ink',['salon'],[ware('gives','balm','Skin balm','🫙','candle',0x3a4a42)],[job('tat','Small tattoo','🖋️',16,['Hold still, this only tickles.','Halfway there.','Just the shading now.'],'Done! Keep it covered today.',{gives:'balm'}),job('idea','Look at designs','📖',9,['This one is from last week.','I can draw anything you like.'],'Think it over. Come back any time.')],{subs:/^tattoo$/,match:/tattoo|\bink\b|piercing/,who:'artist',wear:0x1a1a1c,hi:['Hey! Got an idea in mind?']});
SERVE('bank',['bank'],[PAPERS('forms','Folder of papers',0x2a5a9a),ware('gives','pen','Pocket mug','☕','mug',0x2a5a8a)],[job('ask','Ask about your account','💬',9,['Let me pull that up.','Everything looks good here.'],'You\'re all set. Anything else?'),job('open','Open an account','📝',13,['I\'ll need one signature here.','And one more on this page.','Perfect, that\'s everything.'],'Welcome! Here are your papers.',{gives:'forms'}),job('box','Visit your safe deposit box','🔑',11,['Let me check your name on the list.','One moment, I\'ll get the key.'],'It\'s locked up safe again.')],{who:'teller',wear:0x2a3a5a,hi:['Good morning! How can I help you?','Hello! What can I do for you today?','Hi! I can help you right here.']});
SERVE('agency',['bank'],[PAPERS('plan','Folder of papers',0x8a3a3a),ware('gives','agmug','Mug','☕','mug',0x2a5a8a)],[job('car','Ask about car insurance','🚗',12,['So, a {car}. Nice!','Any accidents? No? Good.','You\'re well covered.'],'Here is your folder. Drive safe!',{gives:'plan'}),job('talk','Ask for advice','💬',10,['That\'s a good question.','Most people start small.'],'Call me any time.'),job('trip','Plan something new','🗺️',10,['Let me show you a few ideas.','This one is my favorite.'],'Think it over, no rush.',{gives:'plan'})],{subs:/^(insurance|estate_agent|real_estate|travel_agen(cy|t)|money_lender)$/,match:/insurance|state farm|allstate|farmers|realty|real estate|remax|travel|h&?r ?block|tax/,who:'agent',desk:'receptionist',wear:0x3a4a6a,hi:['Hi! Who are you here to see?','Hello! Come on in, take a seat.']});
SERVE('clinic',['medical'],[shelf('health','vitamin','Vitamins','💊',X1),shelf('health','bandage','Bandages','🩹',X1)],[job('check','Checkup','🩺',15,['Take a deep breath in, and out.','Your heart sounds good.','Look up at the light for me.'],'You\'re in great shape. See you next year!',{gives:'vitamin'}),job('sore','I have a sore throat','🤒',12,['Open wide. Say ah.','A little red, nothing serious.'],'Tea and rest. You\'ll be fine in a few days.'),job('cutb','I have a small cut','🩹',11,['Let me clean that up.','This won\'t hurt.'],'All patched up!',{gives:'bandage'})],{who:'doctor',desk:'receptionist',wear:0xf2f5f6,front:0x3a8a92,hi:['Hello! Do you have an appointment?','Hi! Let me check you in.'],next:['The doctor will see you now!','Come on back, please!']});
SERVE('dentist',['medical'],[shelf('health','paste','Toothpaste','🪥',X1)],[job('clean','Teeth cleaning','🦷',15,['Open wide, please.','You\'re doing great.','Do you floss every day?'],'Sparkling! Here is some toothpaste.',{gives:'paste'}),job('look','Checkup','🔍',11,['Let\'s have a look.','No cavities!'],'Perfect teeth. Keep it up!')],{subs:/^dentist$/,match:/dent(al|ist)|orthodont/,who:'dentist',desk:'receptionist',wear:0xf2f5f6,front:0x4a7ab0,hi:['Hi! Here for a cleaning?','Hello! Let me check you in.'],next:['The dentist is ready for you!']});
SERVE('vet',['medical'],[shelf('pets','kibble','Dog food','🐶',X1),shelf('pets','catfood','Cat food','🐱',X1)],[job('dog','Ask about a dog','🐶',11,['How old is your dog?','Lots of walks, that\'s the secret.'],'Try this food. Dogs love it.',{gives:'kibble'}),job('cat','Ask about a cat','🐱',11,['Does your cat go outside?','Sleeping all day is normal.'],'Try this one. Even picky cats eat it.',{gives:'catfood'})],{subs:/^veterinary$/,match:/\bvet\b|veterinar|animal/,who:'vet',desk:'receptionist',wear:0x3a8a7a,hi:['Hi! Who is your furry friend?','Hello! Dog or cat today?'],next:['The vet is ready for you!']});
SERVE('post',['post'],[PARCEL,PAPERS('stamps','Sheet of stamps',0xe8e2d0)],[job('get','Pick up a package','📦',9,['Let me look in the back.','Here it is. Careful, it\'s bulky.'],'There you go!',{gives:'parcel'}),job('stamps','Get stamps','✉️',7,['Flags or flowers?'],'Here are your stamps.',{gives:'stamps'}),job('mail','Mail a letter','📬',8,['Let me weigh that.','It will be there in two days.'],'It\'s on its way!')],{who:'clerk',wear:0x4a6a9a,hi:['Hi! Sending something today?','Next, please! Hello there.','Hello! What can I do for you?']});
SERVE('laundry',['laundry'],[ware('gives','clean','Clean laundry','🧺','linen',0x6a9ac8),shelf('household','suds','Laundry soap','🧺',X1)],[job('soap','Get laundry soap','🧴',4,['Sure, this one smells great.'],'There you go!',{gives:'suds'}),job('fold','Have it washed and folded','🧺',12,['We had a load just finish.','Let me fold that up for you.'],'All folded!',{gives:'clean'}),job('how','How do the machines work?','❓',7,['Clothes in a washer first, on the island.','Then into a dryer along the wall.'],'That\'s all there is to it.')],{who:'attendant',wear:0x4a7a9a,hi:['Hi! Washers are free over there.','Hello! Need any help?']});
SERVE('cleaners',['laundry'],[ware('gives','press','Pressed shirts','👔','linen',0xf0f2f4)],[job('pick','Pick up your cleaning','👔',10,['What name is it under?','Here it is, on the rack.'],'Fresh and pressed!',{gives:'press'}),job('drop','Drop something off','🧥',8,['Any stains I should know about?'],'It will be ready tomorrow.')],{subs:/^dry_cleaning$/,match:/clean(ers|ing)|\blaundered/,who:'clerk',wear:0x3a5a7a,hi:['Hi! Dropping off or picking up?','Hello! What\'s the name?']});
SERVE('garage',['auto'],[shelf('auto','motor','Motor oil','🛢️',X1),shelf('auto','wiper','Wiper blade','🌧️',X1)],[job('oil','Oil change','🛢️',22,['We\'re draining the old oil now.','New filter is going in.'],'Your {car} is ready! Here is a bottle to top it up.',{gives:'motor'}),job('tires','Check the tires','🛞',18,['Rotating the tires now.','Setting the pressure.'],'Your {car} is ready. The tires look good!'),job('wash','Inspect it and wash it','🧽',20,['Brakes look good.','Giving it a wash now.'],'Your {car} is ready, and it\'s clean!',{wash:1})],{who:'mechanic',desk:'service writer',wear:0x2a3a52,hi:['Hi! What does your car need?','Hey! Car trouble?','Hello! Which one is yours?']});
SERVE('office',['office'],[PAPERS('report','Folder of papers',0x3a6a4a),ware('gives','omug','Mug','☕','mug',0x3a5a7a)],[job('meet','I\'m here for a meeting','🤝',14,['Thanks for coming in.','Let me show you the numbers.','I think we can do that.'],'Great meeting! Here is a copy.',{gives:'report'}),job('job','I\'m here for an interview','💼',13,['Tell me about yourself.','Why do you want to work here?','Good answer!'],'We\'ll be in touch!'),job('tour','What do you do here?','💬',9,['Mostly meetings, honestly.','And a lot of email.'],'Come by any time.')],{who:'manager',desk:'receptionist',wear:0x5a6a7a,mix:1,hi:['Hi! Who are you here to see?','Hello! Do you have an appointment?','Welcome! How can I help?'],next:['Come on in, have a seat!']});
const HI=['Hi there! What can I get for you?','Hello! What would you like?','Hi! What are you having today?'];
for(const k in PROFILES){ const p=PROFILES[k]; p.id=k; if(!p.hi) p.hi=HI; }
/* the profile for a business: its type, then its name ("Taco Bell" is Mexican, a name that says nothing sells burgers) */
const plain=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f\u2019'`.]/g,'').toLowerCase();
const profileOf=(type,name,sub)=>{ const L=Object.values(PROFILES), n=plain(name), S=L.filter(p=>/^(shelf|service)$/.test(p.flow)&&p.types.includes(type));   /* stores and services: what the map says, then the name, then the plain one */
   if(type==='fast_food') return n&&L.find(p=>p.match&&!p.flow&&p.match.test(n))||PROFILES.burger;
  if(type==='restaurant') return sub==='food_court'?null:n&&L.find(p=>p.match&&p.flow==='table'&&p.match.test(n))||PROFILES.family;
  if(type==='grocery'&&sub==='convenience') return PROFILES.gas; if(sub==='cosmetics') return null;   /* no goods of their own yet */
  if(S.length) return S.find(p=>p.subs&&p.subs.test(sub||''))||n&&S.find(p=>p.match&&p.match.test(n))||S.find(p=>!p.match)||null;
  if(type==='bar') return n&&L.find(p=>p.match&&p.flow==='bar'&&p.match.test(n))||PROFILES[{pub:'pub',biergarten:'taproom',nightclub:'lounge'}[sub]||'bar']; return L.find(p=>p.types.includes(type))||null; };
/* quick places the map calls a restaurant: you order at a counter there */
const quick=name=>/^(mcdonalds|burger king|wendys|taco bell|kfc|subway|arbys|popeyes|chick-?fil-?a|chipotle|culvers|sonic drive|dairy queen|jimmy johns|jersey mikes|firehouse subs|portillos|panera|five guys|raising canes|wingstop|little caesars|panda express|white castle|hardees|qdoba|dunkin|noodles (and|&) co|potbelly|fast burrito|dominos|papa johns|papa murphys|taco johns|del taco)\b/.test(plain(name));
const SIZES=['Small','Medium','Large'];
const find=(shop,id)=>PROFILES[shop]&&PROFILES[shop].menu.find(m=>m.id===id);
/* a finished order: {shop, id, hold, size 0-2, flav: [index …], left: how much is left, 1 .. 0} */
function make(shop,id,o){ const m=find(shop,id); if(!m||m.set) return null; o=o||{};
  const size=m.ask==='size'?Math.max(0,Math.min(2,o.size==null?1:o.size|0)):1, n=m.scoops||0, F=(o.flav||[]).slice(0,n).map(f=>((f|0)%FLAVORS.length+FLAVORS.length)%FLAVORS.length);
  while(F.length<n) F.push(F.length?F[0]:0);
  return {shop,id,m,hold:m.hold,size,flav:F,left:1,here:m.hold==='glass'}; }
/* to keep in the browser, and back; pal = the shop's colors on the cup or bag, [main, second] */
const freeze=it=>({s:it.shop,i:it.id,z:it.size,f:it.flav,l:+it.left.toFixed(3),p:it.pal||null,u:it.un?1:0,x:it.trash?1:0});
const thaw=o=>{ const it=o&&typeof o==='object'?make(o.s,o.i,{size:o.z,flav:Array.isArray(o.f)?o.f:[]}):null; if(!it||!(o.l>0||o.x===1)||it.hold==='glass') return null; if(o.x===1) it.trash=true; it.left=it.trash?0:Math.min(1,+o.l); if(o.u===1) it.un=true; if(Array.isArray(o.p)&&o.p.length===2&&o.p.every(c=>c>=0&&c<=0xffffff)) it.pal=o.p.map(Number); return it; };
/* everything one line of the menu puts in your order: a combo is several things */
const order=(shop,id,o)=>{ const m=find(shop,id); return !m?[]:(m.set||[id]).map(i=>make(shop,i,o)); };
/* what the staff call out: "medium latte", "double cone, vanilla and chocolate" */
/* eaten or drunk up: the cup or wrapper stays in your hand until you throw it out (owner 2026-12-23). A cone is eaten with everything */
function spend(it){ it.left=0; if(it.hold==='cone'||it.hold==='glass') return false; it.trash=true; return true; }
const empty=it=>{ const m=it.m; return m.wrap==='can'?'empty can':m.seal?'empty bottle':it.hold==='cup'||it.hold==='bowl'?'empty cup':it.hold==='box'?'empty box':m.g?'empty package':'wrapper'; };
function label(it){ if(it.trash) return empty(it); const m=it.m, n=m.n.charAt(0).toLowerCase()+m.n.slice(1);
  if(m.ask==='size') return SIZES[it.size].toLowerCase()+' '+n;
  if(it.flav.length){ const f=it.flav.map(i=>FLAVORS[i].n.toLowerCase()), two=f.length>1&&f[1]!==f[0]; if(m.id==='shake') return f[0]+' '+n; return n+', '+f[0]+(two?' and '+f[1]:''); }
  return n; }
/* cups, and ice cream served in a cup, stand in a cup holder; a cone or a bag doesn't */
const fits=it=>!!it&&(it.hold==='cup'||it.hold==='bowl');
/* an order in a few words: "medium latte", "latte and cookie", "4 things" */
const say=L=>L.length===1?label(L[0]):L.length===2?(label(L[0])===label(L[1])?'two orders of '+label(L[0]):label(L[0])+' and '+label(L[1])):L.length+' things';

/* ---------- carrying ---------- two hands. A drink or a cone is held by itself; two to four drinks stand in a carrier; two or more baked
   things share a bag. things() is what your hands hold, the one you'd eat or drink from first: {k:'one'|'carrier'|'bag', its} */
/* un = taken off the shelf, not paid for yet: in a shopping basket when there are several; till = it lies on the counter, not in your hands */
const sealed=i=>!!(i.m&&i.m.seal), group=i=>sealed(i)?'bag':fits(i)?'cup':i.hold;
const MAX={glass:2,cup:4,bag:8,cone:1,box:3};
function things(L){ L=L.filter(i=>!i.till); const cone=L.filter(i=>i.hold==='cone'), cups=L.filter(i=>group(i)==='cup'), all=L.filter(i=>group(i)==='bag'), bag=all.filter(i=>!i.un), un=all.filter(i=>i.un), T=cone.map(i=>({k:'one',its:[i]})), box=L.filter(i=>i.hold==='box');
  if(box.length) T.push({k:'box',its:box}); if(cups.length) T.push({k:cups.length>1?'carrier':'one',its:cups}); if(bag.length) T.push({k:bag.length>1?'bag':'one',its:bag}); if(un.length) T.push({k:un.length>1?'basket':'one',its:un});
  return T.sort((a,b)=>(a.k!=='one')-(b.k!=='one')); }
/* the same for several at once (a combo) */
const roomFor=(L,its)=>{ const H=L.slice(); for(const it of its){ const no=room(H,it); if(no) return no; H.push(it); } return ''; };
/* '' when there is room for one more thing, else what to tell you */
function room(L,it){ L=L.filter(i=>!i.trash);   /* what is empty never keeps you from buying: tidy() */
  const kind=group(it), n=L.filter(i=>group(i)===kind).length;
  if(n>=MAX[kind]) return kind==='glass'?'Two drinks at a time':kind==='cup'?'A carrier holds four':kind==='cone'?'One cone at a time':kind==='box'?'Three pizzas is all you can carry':'The bag is full';
  return things(L.concat(it)).length>2?'You only have two hands':''; }
/* more than two hands hold: the empties go, the oldest first */
function tidy(L){ L=L.slice(); const over=()=>things(L).length>2||things(L).some(t=>t.its.length>MAX[group(t.its[0])]); while(over()){ const i=L.findIndex(q=>q.trash); if(i<0) break; L.splice(i,1); } return L; }
/* where it goes in a car with n cup holders: the drinks in the holders, the rest of them in a carrier and the food in its bag on the seat;
   without a seat for it, or a cone, you keep hold of it */
function inCar(L,n,seat){ const cups=L.filter(fits).sort((a,b)=>!!a.trash-!!b.trash), holders=cups.slice(0,n), over=cups.slice(n), rest=over.filter(i=>!sealed(i)), food=L.filter(i=>i.hold==='bag').concat(over.filter(sealed)), box=L.filter(i=>i.hold==='box');
  return {holders,carrier:seat?rest:[],bag:seat?food:[],box:seat?box:[],kept:L.filter(i=>i.hold==='cone').concat(seat?[]:rest.concat(food,box))}; }

/* how it's made: [station, seconds, sound] in order. Stations are places behind the counter (js/enh/shopfit.js) */
const WAYS={
  brew:()=>[['cups',.9],['brew',2.4,'pour']], milk:()=>[['cups',.9],['grind',1.4,'grind'],['esp',2.8,'pour'],['steam',2.2,'steam']], steam:()=>[['cups',.9],['steam',2.6,'steam']],
  water:()=>[['cups',.9],['water',2.2,'pour']], ice:()=>[['cups',.9],['ice',1.3,'ice'],['cold',2,'pour']], blend:()=>[['cups',.9],['ice',1.2,'ice'],['blend',2.8,'blend']], case:()=>[['case',2.2,'paper']],
  scoop:it=>[[it.hold==='cone'?'cones':'cups',.9]].concat(it.flav.map(f=>['tub'+f,2.1,'scoop'])),
  sundae:it=>[['cups',.9]].concat(it.flav.map(f=>['tub'+f,2,'scoop']),[['tops',2,'pour']]),
  swirl:()=>[['cones',.9],['soft',2.8,'soft']], shake:it=>[['tub'+it.flav[0],2,'scoop'],['shake',2.8,'blend'],['cups',.9]], float:()=>[['cups',.9],['tub0',1.8,'scoop'],['cold',1.8,'pour']],
  /* fast food: the cook keeps the warmer full, whoever makes your order takes it from there */
  burger:()=>[['heat',1,'paper'],['make',2.2,'paper']], fried:()=>[['heat',1.6,'paper']], slice:()=>[['case',1.7,'paper']], pie:()=>[['oven',1.7],['make',1.8,'paper']], line:()=>[['make',3,'paper']], toast:()=>[['toast',1.6],['make',2.6,'paper']], quick:()=>[['heat',1.1,'paper']],
  /* the bar: a clean glass, then whatever goes in it; food comes from the kitchen through the hatch */
  tap:()=>[['glass',.8,'clink'],['tap',3.2,'pour']], wine:()=>[['glass',.8,'clink'],['wine',2.2,'pour']], shake:()=>[['glass',.7,'clink'],['spirits',1.3,'pour'],['well',2.4,'shake']], stir:()=>[['glass',.7,'clink'],['spirits',1.4,'pour'],['well',1.5,'ice']], neat:()=>[['glass',.7,'clink'],['spirits',1.7,'pour']],
  cook:it=>[[it.m.fire||'prep',3.4,/grill|fry|wok|range/.test(it.m.fire)?'sizzle':'paper']],
  shelf:()=>[['reg',.8,'beep']],
  gun:()=>[['glass',.7,'clink'],['well',2,'ice']], pass:()=>[['pass',1.4,'paper']],
  soda:()=>[['drink',2.1,'ice']], fshake:()=>[['shake',2.7,'soft']] };
const recipe=it=>WAYS[it.m.way](it).concat([['pick',.8,'cup']]);
/* how an order gets made: a drink at a time, everything baked in one go; after the first thing only the main step, so six things take
   well under a minute: [{its, steps}] */
function jobs(L){ const food=L.filter(i=>i.hold==='bag'), out=L.filter(i=>i.hold!=='bag').map(i=>[i]); if(food.length) out.push(food);
  return out.map((its,k)=>{ let s=recipe(its[0]);
    if(its.length>1){ const all=its.flatMap(i=>recipe(i).slice(0,-1)), one=all.filter((q,i)=>all.findIndex(r=>r[0]===q[0])===i), l=s[s.length-1]; if(one.length>1) return {its,quick:k>0,steps:one.map(q=>k?[q[0],q[1]*.7,q[2]]:q).concat([l])}; }   /* a bag of several things: once to every place they come from */
    if(!k) return {its,steps:s}; const m=s.slice(0,-1).reduce((a,b)=>b[1]>a[1]?b:a), l=s[s.length-1]; return {its,quick:true,steps:[[m[0],m[1]*.6,m[2]],[l[0],l[1]*.65,l[2]]]}; }); }
/* what a customer feels like having */
function random(shop,R){ const L=PROFILES[shop].menu.filter(m=>!m.set), m=L[Math.floor(R()*L.length)%L.length]; return make(shop,m.id,{size:Math.floor(R()*3),flav:[Math.floor(R()*FLAVORS.length),Math.floor(R()*FLAVORS.length)]}); }

/* what a customer orders: one thing, or where there are trays a meal (stay), else something to take along */
function meal(shop,R,stay){ const p=PROFILES[shop]; if(p.flow==='table'){ const pk=f=>{ const a=p.menu.filter(f); return make(shop,a[Math.floor(R()*a.length)%a.length].id); }, L=[pk(R()<.7?m=>m.soft:m=>!m.plate),pk(m=>m.plate&&!m.cat)]; return L; }
  if(p.flow==='bar'){ const pk=f=>{ const a=p.menu.filter(f); return make(shop,a[Math.floor(R()*a.length)%a.length].id); }, L=[pk(R()<.78?m=>m.hold==='glass':m=>m.soft)]; if(R()<.3) L.push(pk(m=>m.hold==='bag')); return L; } if(!p.tray) return [random(shop,R)]; const pk=a=>a[Math.floor(R()*a.length)%a.length], F=p.menu.filter(m=>m.hold==='bag'&&!m.set), sz=()=>({size:Math.floor(R()*3)}), sets=p.menu.filter(m=>m.set);
  const box=p.menu.filter(m=>m.hold==='box'); if(!stay) return box.length&&R()<.6?[make(shop,pk(box).id)]:R()<.6?[make(shop,pk(F).id),make(shop,pk(F).id)]:[random(shop,R)]; if(R()<.4) return order(shop,pk(sets).id,sz());
  return [make(shop,pk(F.filter(m=>!/^(fried|quick)$/.test(m.way)||m.shape==='nuggets')).id),make(shop,pk(p.menu.filter(m=>m.hold==='cup')).id,sz())]; }

/* ---------- the line ---------- first come, first served, you included */
function newLine(){ const q=[]; return {q,
  front(id){ this.leave(id); q.unshift(id); },   /* served before the others: he stands at the register, they don't */
  join(id){ if(!q.includes(id)) q.push(id); return q.indexOf(id); }, leave(id){ const i=q.indexOf(id); if(i>=0) q.splice(i,1); return i>=0; }, pos:id=>q.indexOf(id), get length(){ return q.length; }, first:()=>q[0]}; }

/* ---------- finding the way ---------- a grid of c-metre squares; ok[k] 1 = you can stand there */
function grid(u0,v0,u1,v1,c,test){ const w=Math.max(1,Math.ceil((u1-u0)/c)), h=Math.max(1,Math.ceil((v1-v0)/c)), ok=new Uint8Array(w*h);
  for(let j=0;j<h;j++) for(let i=0;i<w;i++) ok[j*w+i]=test(u0+(i+.5)*c,v0+(j+.5)*c)?1:0;
  return {u0,v0,c,w,h,ok}; }
/* what stands in the room taken out of the grid, one piece at a time (a supermarket has hundreds), m more on every side */
function carve(g,obs,m){ for(const o of obs){ const c=Math.cos(o.a), s=Math.sin(o.a), a=o.h[0]+m, b=o.h[1]+m, eu=Math.abs(a*c)+Math.abs(b*s), ev=Math.abs(a*s)+Math.abs(b*c), at=(q,o0,n)=>Math.max(0,Math.min(n,Math.floor((q-o0)/g.c)));
    for(let j=at(o.c[1]-ev,g.v0,g.h);j<at(o.c[1]+ev,g.v0,g.h)+1&&j<g.h;j++) for(let i=at(o.c[0]-eu,g.u0,g.w);i<at(o.c[0]+eu,g.u0,g.w)+1&&i<g.w;i++){ const x=g.u0+(i+.5)*g.c-o.c[0], y=g.v0+(j+.5)*g.c-o.c[1]; if(Math.abs(x*c+y*s)<a&&Math.abs(-x*s+y*c)<b) g.ok[j*g.w+i]=0; } } return g; }
const cellOf=(g,p)=>{ const i=Math.floor((p[0]-g.u0)/g.c), j=Math.floor((p[1]-g.v0)/g.c); return i<0||j<0||i>=g.w||j>=g.h?-1:j*g.w+i; };
const midOf=(g,k)=>[g.u0+(k%g.w+.5)*g.c,g.v0+(Math.floor(k/g.w)+.5)*g.c];
function nearest(g,p){ const k0=cellOf(g,p); if(k0>=0&&g.ok[k0]) return k0; let best=-1, bd=1e9;
  for(let k=0;k<g.ok.length;k++) if(g.ok[k]){ const m=midOf(g,k), d=(m[0]-p[0])**2+(m[1]-p[1])**2; if(d<bd){ bd=d; best=k; } } return best; }
function sees(g,a,b){ const L=Math.hypot(b[0]-a[0],b[1]-a[1]), n=Math.ceil(L/(g.c*.4)); for(let i=0;i<=n;i++){ const t=n?i/n:0, k=cellOf(g,[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]); if(k<0||!g.ok[k]) return false; } return true; }
/* the way from a to b as a few points, both ends included; null when there is none. Ends that stand in something (a chair) start at the nearest free square */
function path(g,a,b){ const s=nearest(g,a), e=nearest(g,b); if(s<0||e<0) return null;
  const W=g.w, N=W*g.h, G=new Float32Array(N).fill(1e9), from=new Int32Array(N).fill(-1), done=new Uint8Array(N), ei=e%W, ej=Math.floor(e/W), heap=[], F=new Float32Array(N);
  const push=k=>{ let i=heap.push(k)-1; while(i>0){ const p=(i-1)>>1; if(F[heap[p]]<=F[heap[i]]) break; const t=heap[p]; heap[p]=heap[i]; heap[i]=t; i=p; } };
  const pop=()=>{ const r=heap[0], l=heap.pop(); if(heap.length){ heap[0]=l; let i=0; for(;;){ let c=i*2+1; if(c>=heap.length) break; if(c+1<heap.length&&F[heap[c+1]]<F[heap[c]]) c++; if(F[heap[i]]<=F[heap[c]]) break; const t=heap[c]; heap[c]=heap[i]; heap[i]=t; i=c; } } return r; };
  G[s]=0; F[s]=0; push(s);
  while(heap.length){ const k=pop(); if(done[k]) continue; done[k]=1; if(k===e) break; const i=k%W, j=(k-i)/W;
    for(let dj=-1;dj<=1;dj++) for(let di=-1;di<=1;di++){ if(!di&&!dj) continue; const x=i+di, y=j+dj; if(x<0||y<0||x>=W||y>=g.h) continue; const q=y*W+x; if(done[q]||!g.ok[q]) continue;
      if(di&&dj&&(!g.ok[j*W+x]||!g.ok[y*W+i])) continue;                          /* no squeezing past a corner */
      const c=G[k]+(di&&dj?1.4142:1); if(c<G[q]){ G[q]=c; from[q]=k; F[q]=c+Math.hypot(x-ei,y-ej); push(q); } } }
  if(!done[e]) return null;
  const P=[]; for(let k=e;k>=0;k=from[k]) P.push(midOf(g,k)); P.reverse();
  const out=[a], last=P.length-1; let i=0; if(last<0) return [a,b];
  if(cellOf(g,a)!==s) out.push(P[0]);
  while(i<last){ let j=Math.min(last,i+70); while(j>i+1&&!sees(g,P[i],P[j])) j--; out.push(P[j]); i=j; }
  if(cellOf(g,b)===e&&out.length>1) out[out.length-1]=b; else out.push(b);
  return out; }

/* every square you can get to from p: 1 */
function reach(g,p){ const s=nearest(g,p), W=g.w, r=new Uint8Array(W*g.h), q=[s]; if(s<0) return r; r[s]=1; while(q.length){ const k=q.pop(), i=k%W; for(const n of [i?k-1:-1,i<W-1?k+1:-1,k-W,k+W]) if(n>=0&&n<r.length&&g.ok[n]&&!r[n]){ r[n]=1; q.push(n); } } return r; }
const reaches=(g,r,p)=>{ const k=nearest(g,p); return k>=0&&!!r[k]; };

window.SHOPCORE={FLAVORS,MENU,PROFILES,profileOf,quick,SIZES,make,order,meal,roomFor,freeze,thaw,label,say,fits,things,room,tidy,spend,empty,inCar,recipe,jobs,random,newLine,grid,carve,path,reach,reaches};
})();
