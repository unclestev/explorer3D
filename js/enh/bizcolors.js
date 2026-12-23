/* Colors of businesses people know (owner 2026-12-23: "leverage brand colors where known"): the wall sign, the walls, the counter, seats,
   aprons, cups and bags take the chain's colors. Colors only: no logos, no brand lettering or sign shapes, no copied rooms (CLAUDE.md
   section 2). The values are close by eye, not official. A name that isn't here keeps the dark sign and the room's own colors.
   Each line: names (as they start, small letters, no punctuation) | sign | its letters | main color inside | second color
   A group says what kind of business it has to be, so "Shell Lake Inn" isn't a gas station: f food, g gas and convenience, b bank, s store,
   x anything else. tools/tests/bizcolors.test.js checks that every sign can be read.
   window.BIZCOLORS = {of(name, type), norm, ALL} */
(()=>{
'use strict';
const D={
f:`mcdonalds|da291c|ffc72c|da291c|ffc72c
burger king|b3260e|f5ebdc|b3260e|f08a24
wendys|c8152f|ffffff|c8152f|f3efe6
taco bell|702082|ffffff|702082|b58ad0
kfc,kentucky fried chicken|c8102e|ffffff|c8102e|f3efe6
subway|00693c|ffd100|00693c|ffc600
arbys|c4161c|ffffff|c4161c|5a3a24
popeyes|c94a0c|ffffff|c94a0c|6b1f3a
chick fil a|d0042d|ffffff|d0042d|f3efe6
chipotle|451400|ffffff|451400|a83a24
culvers|00529b|ffffff|00529b|f3efe6
sonic drive in,sonic|285780|ffffff|285780|e40046
dairy queen,dq,dq grill|d8232f|ffffff|d8232f|1a75bb
jimmy johns|1a1a1a|ffffff|1a1a1a|c8102e
jersey mikes|134a7c|ffffff|134a7c|d8303a
firehouse subs|b5121b|ffffff|b5121b|f2b632
portillos|b5121b|ffffff|b5121b|f2b632
panera,panera bread|4c6b2f|ffffff|4c6b2f|d9a441
five guys|c8102e|ffffff|c8102e|f3efe6
raising canes|c8102e|ffffff|c8102e|f2c230
wingstop|006938|ffffff|006938|f3efe6
buffalo wild wings,bdubs|ffc600|1a1a1a|e0a800|1a1a1a
little caesars|f26a1b|1a1a1a|e8641a|1a1a1a
dominos|006491|ffffff|006491|d8232f
pizza hut|c8102e|ffffff|c8102e|2a2a2a
papa johns|2d5d2a|ffffff|2d5d2a|c8102e
jets pizza|c8102e|ffffff|c8102e|1a1a1a
rosatis|b5121b|ffffff|b5121b|1f6b3a
starbucks|00704a|ffffff|00704a|d4c6a4
dunkin,dunkin donuts|ffffff|d1127c|ef6a1f|d1127c
tim hortons|b5121b|ffffff|b5121b|6b4423
krispy kreme|00653b|ffffff|00653b|c8102e
baskin robbins|ffffff|c9006b|e0609c|2c7ac0
cold stone,cold stone creamery|a6192e|ffffff|a6192e|d9b26a
applebees|b5121b|ffffff|b5121b|1f6b3a
chilis|c4231a|ffffff|c4231a|2f7a3f
olive garden|5c6f2b|ffffff|5c6f2b|7a2e3a
texas roadhouse|b5121b|ffffff|b5121b|f2c230
outback,outback steakhouse|a6192e|ffffff|a6192e|3f5a34
red lobster|b5121b|ffffff|b5121b|24476b
dennys|ffd100|a80f1d|e0b400|b5121b
ihop|0067b1|ffffff|0067b1|c8102e
cracker barrel|e8a917|3b2414|6b4423|e8a917
bob evans|b5121b|ffffff|b5121b|f3efe6
panda express|c4231f|ffffff|c4231f|1a1a1a
steak n shake|1a1a1a|ffffff|1a1a1a|c8102e
white castle|0057b8|ffffff|0057b8|f08a24
hardees|c8102e|ffffff|c8102e|ffc72c
long john silvers|005eb8|ffd23c|005eb8|ffc72c
auntie annes|003da5|ffffff|2f6ac0|f2c230`,
g:`shell|fbce07|b81015|e0b400|c8102e
bp|006f3c|ffffff|006f3c|f2d230
speedway|c8202a|ffffff|c8202a|f3efe6
caseys|b5121b|ffffff|b5121b|f2b632
mobil,exxon,exxonmobil|0047ba|ffffff|0047ba|d8232f
marathon|004b93|ffffff|004b93|d8232f
citgo|1a4fa0|ffffff|1a4fa0|d8232f
7 eleven|006b51|ffffff|006b51|f08a24
circle k|c4231a|ffffff|c4231a|f08a24
phillips 66|b5121b|ffffff|b5121b|1a1a1a
quiktrip,qt|b5121b|ffffff|b5121b|f3efe6
wawa|b5121b|ffffff|b5121b|f2c230`,
b:`chase,chase bank|0f68ad|ffffff|0f68ad|f3efe6
bank of america|012169|ffffff|012169|d8232f
wells fargo|c21a25|ffd75a|c21a25|f2c230
pnc,pnc bank|414e58|ffffff|414e58|f08025
us bank|0c2074|ffffff|0c2074|d8232f
bmo,bmo harris,bmo harris bank|0067a8|ffffff|0067a8|d8232f
fifth third,fifth third bank|1c4f8c|ffffff|1c4f8c|2f8a4a
state farm|c4061c|ffffff|c4061c|f3efe6
allstate|0033a0|ffffff|0033a0|f3efe6
h r block|0d7a32|ffffff|0d7a32|1a1a1a`,
s:`meijer|ffffff|c0102a|1d3c8f|d8232f
walmart|0053e2|ffffff|0053e2|ffc220
target|c00000|ffffff|c00000|f3efe6
aldi|0a1f66|ffffff|0a1f66|f08025
jewel osco,jewel|c4002a|ffffff|c4002a|f3efe6
walgreens|c4152f|ffffff|c4152f|1c4f8c
cvs,cvs pharmacy|c00000|ffffff|c00000|f3efe6
menards|00693c|ffffff|00693c|f2c230
home depot,the home depot|d85402|ffffff|e8600a|2a2a2a
lowes|004990|ffffff|004990|f3efe6
ace hardware,ace|c40026|ffffff|c40026|2a2a2a
costco,costco wholesale|ffffff|c4152f|c4152f|005daa
sams club|0067a0|ffffff|0067a0|78b43c
best buy|0046be|ffffff|0046be|ffe600
dollar tree|00753a|ffffff|00753a|f3efe6
dollar general|ffd100|1a1a1a|e0b400|1a1a1a
family dollar|c4152f|ffffff|c4152f|f08025
petsmart|0057b8|ffffff|0057b8|d8232f
petco|00205b|ffffff|00205b|d8232f
five below|0057b8|ffffff|0057b8|ffd100
tj maxx,t j maxx|b5121b|ffffff|b5121b|f3efe6
marshalls|003f87|ffffff|003f87|f3efe6
ross,ross dress for less|0050a8|ffffff|0050a8|f3efe6
staples,office depot|c00000|ffffff|c00000|f3efe6
autozone|c4231a|ffffff|c4231a|f08025
oreilly auto parts,o reilly auto parts|00753a|ffffff|00753a|c8102e
advance auto parts|b5121b|ffffff|b5121b|1a1a1a
napa,napa auto parts|00539b|ffd23c|00539b|ffcb05
verizon,verizon wireless|c4040b|ffffff|c4040b|1a1a1a
t mobile|d10069|ffffff|d10069|f3efe6
at t,at t store|0057b8|ffffff|0057b8|f08025`,
x:`planet fitness|5c2d91|ffe92e|5c2d91|f2dc1a
great clips|c4202c|ffffff|c4202c|1a1a1a
sport clips|b5121b|ffffff|b5121b|1a1a1a
holiday inn express|00467f|ffffff|00467f|4f9a3f
holiday inn|00573a|ffffff|00573a|4f9a3f
hampton,hampton inn|0a3f78|ffffff|0a3f78|c8102e
super 8|ffd100|a80f1d|e0b400|b5121b
united states postal service,us post office,usps|004b87|ffffff|004b87|d8232f
the ups store,ups store|351c15|ffb500|351c15|ffb500
fedex,fedex office|4d148c|ffffff|4d148c|f26a1b
jiffy lube|b5121b|ffffff|b5121b|1a1a1a
discount tire|b5121b|ffffff|b5121b|1a1a1a
midas|ffd100|1a1a1a|e0b400|1a1a1a`};
/* which business types (js/enh/interiors.js) a group may be */
const FITS={f:['restaurant','fast_food','cafe','icecream','bar'], g:['gas','grocery'], b:['bank','office'],
  s:['grocery','pharmacy','hardware','books','clothing','jewelry','furniture','shop','auto'], x:['gym','salon','barber','hotel','post','auto','office','books','bank','shop']};
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f\u2019'`.®™]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const ALL=[]; const num=h=>parseInt(h,16);
for(const g of Object.keys(D)) for(const l of D[g].split('\n')){ const [n,bg,ink,main,acc]=l.split('|'); for(const k of n.split(',')) ALL.push({k,g,bg:'#'+bg,ink:'#'+ink,main:num(main),acc:num(acc)}); }
ALL.sort((a,b)=>b.k.length-a.k.length);                              /* the longest name first: Holiday Inn Express before Holiday Inn */
const seen=new Map();
/* {k, bg, ink (sign, as #rrggbb), main, acc (numbers)} or null. type: the business type if it is known.
   After the chain's name only a place, a number or what it is may follow ("Chase Bank", "Shell 1204"), not another business's name. */
const TAIL=/^( (\d+|store|bank|pharmacy|gas|station|fuel|food|mart|shop|cafe|coffee|donuts?|pizza|restaurant|express|supercenter|neighborhood|market|grill|chill|bakery|bread|sandwich(es)?|subs?|ice|cream|yorkville|oswego|aurora|montgomery|plano|sugar|grove|plainfield|naperville|sandwich|illinois|il|north|south|east|west|of|and|atm|branch|general|stores?|convenience|chicken|kitchen|burgers?|fries|louisiana|mexican|bar|frozen|custard|butterburgers|inn|suites?|hotel|by|hilton|optical|wireless|authorized|retailer|tire|auto|parts|service|center|company|superstore|garden))*$/;
function of(name,type){ const key=name+'|'+(type||''); if(seen.has(key)) return seen.get(key); const n=norm(name); let r=null;
  for(const c of ALL) if((n===c.k||n.startsWith(c.k+' ')&&TAIL.test(n.slice(c.k.length)))&&(!type||FITS[c.g].includes(type))){ r=c; break; }
  if(seen.size>600) seen.clear(); seen.set(key,r); return r; }
window.BIZCOLORS={of,norm,ALL};
})();
