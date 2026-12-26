/* Every car picks a lane and stays in it: never on the painted line down the middle of a one-way road, and at the limit when nothing is in the way. */
const test=require('node:test'), A=require('assert'), {town,drive,overlap}=require('./town');
/* a highway (two one-way roads), and a divided street that becomes an ordinary two-way one at both ends and crosses a side street */
const ys=n=>{ const o=[]; for(let y=-900;y<=900;y+=n) o.push(y); return o; }, Y=ys(150), X=420;
const roads=k=>{ const W=(e,w)=>k>0?[e,w]:[w,e], [n,s]=W(X+25,X), [N,Z]=W(-435,-460);                 // northbound on the right of southbound (the left where they drive on the left)
  return [['motorway',Y.map(y=>[n,y]),{oneway:1}],['motorway',Y.map(y=>[s,y]).reverse(),{oneway:1}],
    ['primary',[[-448,-700],[-448,-420],[-448,-280]]],['primary',[[-448,280],[-448,420],[-448,700]]],['primary',[[-448,-280],[N,-230],[N,0],[N,230],[-448,280]],{oneway:1}],['primary',[[-448,280],[Z,230],[Z,0],[Z,-230],[-448,-280]],{oneway:1}],
    ['minor',[[-280,0],[-435,0],[-460,0],[-620,0]]]]; };
const across=a=>{ const s=a.path[0]; return (a.px-s.a.x)*s.uy-(a.py-s.a.y)*s.ux; };                 // metres right of the road's middle line
for(const side of [1,-1]) test('one-way roads: in a lane, at the limit, '+(side>0?'right':'left')+'-hand traffic',()=>{
  let mid=0, on=0, both=[0,0], fast=0, free=0, hits=0, swap=0, hop=0, merges=0;
  for(const seed of [5,11,23,41,57,83]){ const c=town({seed,roads:roads(side),side}), was=new Map();
    drive(c,150,L=>{ for(let i=0;i<L.length;i++){ const a=L[i], s=a.path[0], o=was.get(a), hw=s.cls==='motorway'; for(let j=i+1;j<L.length;j++) if((s.two||L[j].path[0].two||a.mg||L[j].mg)&&overlap(a,L[j])) hits++;
        if(a.mg) merges++;
        if(s.two&&!a.mg&&!a.lat&&a.s>20&&s.len-a.s>20){ on++; const x=across(a); if(Math.abs(x)<2.2) mid++; both[x>0?1:0]++;
          if(o&&o.s===s&&o.x&&Math.sign(o.x)!==Math.sign(x)) swap++; was.set(a,{s,x,px:a.px,py:a.py}); }
        else was.set(a,{s,x:0,px:a.px,py:a.py});
        if(o&&o.id===undefined){ const dx=a.px-o.px, dy=a.py-o.py, l=Math.abs(dx*Math.cos(a.hd)-dy*Math.sin(a.hd)); if(l>1.2&&Math.hypot(dx,dy)<8) hop++; }
        if(hw){ free++; if(a.v>.95*s.v) fast++; } } }); }
  if(process.env.SHOW) console.log({mid,on,both,fast,free,hits,swap,hop,merges});
  A.ok(on>3000,'too little seen: '+on); A.strictEqual(mid,0,'in the middle'); A.strictEqual(swap,0,'changed lanes for no reason'); A.strictEqual(hits,0,'cars overlapped');
  A.ok(Math.min(...both)>on*.15,'only one lane used'); A.ok(fast>free*.9,'highway at the limit only '+(fast/free).toFixed(2)); A.ok(merges>0,'nobody merged'); A.ok(hop===0,'hopped sideways '+hop); });
/* halves `gap` m apart: nobody within a car's width of the middle between them, whichever lane */
test('a divided road with its halves close together: nobody drives down the middle of it',()=>{ const {run}=require('./town');
  for(const [gap,lanes] of [[6,1],[8,1],[10,1],[14,2],[25,2]]){ const X=1000, c=town({seed:17,roads:[['primary',Y.map(y=>[X+gap/2,y]),{oneway:1}],['primary',Y.map(y=>[X-gap/2,y]).reverse(),{oneway:1}]]}), o=c.at(X,0);
    run(c,'S').lng=o.x/run(c,'MLNG'); run(c,'S').lat=o.y/run(c,'MLAT'); c.TRAFFIC.buildGraph(); const seen=new Set(); let least=99;
    drive(c,40,L=>L.forEach(a=>{ if(Math.abs(a.px-o.x)>40||a.lat) return; const x=(a.px-o.x)*Math.sign(Math.cos(a.hd)); least=Math.min(least,x); seen.add(x.toFixed(1)); }));
    A.ok(least>=3.9,gap+' m apart: '+least.toFixed(1)+' m from the middle'); A.strictEqual(seen.size,lanes,gap+' m apart: '+[...seen]); } });
