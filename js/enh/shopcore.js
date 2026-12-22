/* Coffee shops and ice cream shops, the part without any 3D (owner 2026-12-21: "enhance the coffee shops and ice cream shops …
   employees and customers … order a coffee or ice cream"): what is on the menu, how each thing is made, who is next in line, and
   how people find their way between the tables. tools/tests/shop.test.js checks it.
   No prices: the owner wants money left out for now, and one thing at a time.
   window.SHOPCORE = {FLAVORS, MENU, make, label, fits, recipe, random, newLine, grid, path} */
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
const SIZES=['Small','Medium','Large'];
const find=(shop,id)=>MENU[shop].find(m=>m.id===id);
/* a finished order: {shop, id, hold, size 0-2, flav: [index …], left: how much is left, 1 .. 0} */
function make(shop,id,o){ const m=find(shop,id); if(!m) return null; o=o||{};
  const size=m.ask==='size'?Math.max(0,Math.min(2,o.size==null?1:o.size|0)):1, n=m.scoops||0, F=(o.flav||[]).slice(0,n).map(f=>((f|0)%FLAVORS.length+FLAVORS.length)%FLAVORS.length);
  while(F.length<n) F.push(F.length?F[0]:0);
  return {shop,id,m,hold:m.hold,size,flav:F,left:1}; }
/* what the staff call out: "medium latte", "double cone, vanilla and chocolate" */
function label(it){ const m=it.m, n=m.n.charAt(0).toLowerCase()+m.n.slice(1);
  if(m.ask==='size') return SIZES[it.size].toLowerCase()+' '+n;
  if(it.flav.length){ const f=it.flav.map(i=>FLAVORS[i].n.toLowerCase()), two=f.length>1&&f[1]!==f[0]; if(m.id==='shake') return f[0]+' '+n; return n+', '+f[0]+(two?' and '+f[1]:''); }
  return n; }
/* cups, and ice cream served in a cup, stand in a cup holder; a cone or a bag doesn't */
const fits=it=>!!it&&(it.hold==='cup'||it.hold==='bowl');

/* how it's made: [station, seconds, sound] in order. Stations are places behind the counter (js/enh/shopfit.js) */
const WAYS={
  brew:()=>[['cups',.9],['brew',2.4,'pour']], milk:()=>[['cups',.9],['grind',1.4,'grind'],['esp',2.8,'pour'],['steam',2.2,'steam']], steam:()=>[['cups',.9],['steam',2.6,'steam']],
  water:()=>[['cups',.9],['water',2.2,'pour']], ice:()=>[['cups',.9],['ice',1.3,'ice'],['cold',2,'pour']], blend:()=>[['cups',.9],['ice',1.2,'ice'],['blend',2.8,'blend']], case:()=>[['case',2.2,'paper']],
  scoop:it=>[[it.hold==='cone'?'cones':'cups',.9]].concat(it.flav.map(f=>['tub'+f,2.1,'scoop'])),
  sundae:it=>[['cups',.9]].concat(it.flav.map(f=>['tub'+f,2,'scoop']),[['tops',2,'pour']]),
  swirl:()=>[['cones',.9],['soft',2.8,'soft']], shake:it=>[['tub'+it.flav[0],2,'scoop'],['shake',2.8,'blend'],['cups',.9]], float:()=>[['cups',.9],['tub0',1.8,'scoop'],['cold',1.8,'pour']] };
const recipe=it=>WAYS[it.m.way](it).concat([['pick',.8,'cup']]);
/* what a customer feels like having */
function random(shop,R){ const L=MENU[shop], m=L[Math.floor(R()*L.length)%L.length]; return make(shop,m.id,{size:Math.floor(R()*3),flav:[Math.floor(R()*FLAVORS.length),Math.floor(R()*FLAVORS.length)]}); }

/* ---------- the line ---------- first come, first served, you included */
function newLine(){ const q=[]; return {q,
  join(id){ if(!q.includes(id)) q.push(id); return q.indexOf(id); }, leave(id){ const i=q.indexOf(id); if(i>=0) q.splice(i,1); return i>=0; }, pos:id=>q.indexOf(id), get length(){ return q.length; }, first:()=>q[0]}; }

/* ---------- finding the way ---------- a grid of c-metre squares; ok[k] 1 = you can stand there */
function grid(u0,v0,u1,v1,c,test){ const w=Math.max(1,Math.ceil((u1-u0)/c)), h=Math.max(1,Math.ceil((v1-v0)/c)), ok=new Uint8Array(w*h);
  for(let j=0;j<h;j++) for(let i=0;i<w;i++) ok[j*w+i]=test(u0+(i+.5)*c,v0+(j+.5)*c)?1:0;
  return {u0,v0,c,w,h,ok}; }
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
  while(i<last){ let j=last; while(j>i+1&&!sees(g,P[i],P[j])) j--; out.push(P[j]); i=j; }
  if(cellOf(g,b)===e&&out.length>1) out[out.length-1]=b; else out.push(b);
  return out; }

window.SHOPCORE={FLAVORS,MENU,SIZES,make,label,fits,recipe,random,newLine,grid,path};
})();
