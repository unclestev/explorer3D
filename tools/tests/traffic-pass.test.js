/* Traffic going round your parked vehicle: a gentle S out of the lane and back, no stop when the way is clear, and it never touches you. */
const test=require('node:test'), A=require('assert'), {town,run}=require('./town');
/* you stand in the lane of a street `at` metres along a block; every pass a car makes is followed frame by frame */
function passes(seed,park){ const c=town({seed}), T=c.TRAFFIC.state, W=[]; const seg=T.segs.find(s=>s.a.deg===4&&s.b.deg===4&&s.cls!=='minor');
  const x=seg.a.x+seg.ux*70+seg.uy*seg.off, y=seg.a.y+seg.uy*70-seg.ux*seg.off, h=Math.atan2(seg.ux,seg.uy); run(c,'S').lng=x/run(c,'MLNG'); run(c,'S').lat=y/run(c,'MLAT'); run(c,'S').hdg=h*180/Math.PI; if(park) c.IGN={state:'off'};
  const cur=new Map(); let hit=0;
  for(let i=0;i<20*130;i++){ c.clock.t+=50; c.TRAFFIC.frame(.05); for(const a of T.agents){ if(!a.path||a.fade<.9){ cur.delete(a); continue; }
      const dx=a.px-x, dy=a.py-y, f=dx*Math.sin(h)+dy*Math.cos(h), l=dx*Math.cos(h)-dy*Math.sin(h); if(Math.abs(f)<4.6&&Math.abs(l)<1.75) hit++;
      let w=cur.get(a); if(a.pass&&!w){ w={from:-f,stop:false,q:0,turn:0,hd:a.hd,max:0}; cur.set(a,w); W.push(w); }
      if(w){ let d=a.hd-w.hd; d=Math.abs(Math.atan2(Math.sin(d),Math.cos(d))); w.hd=a.hd; w.turn=Math.max(w.turn,d/.05); w.q=Math.max(w.q,Math.abs(a.q)); w.max=Math.max(w.max,Math.abs(a.lat)); if(a.v<.5) w.stop=true; if(!a.pass&&!a.lat){ w.done=true; cur.delete(a); } } } }
  return {W,hit}; }
test('a parked car is passed early, gently and without a touch',()=>{ let n=0, early=0; for(const seed of [5,11,23]){ const r=passes(seed,true); A.strictEqual(r.hit,0,'touched you'); for(const w of r.W){ n++; A.ok(w.q<=.61); if(w.from>30&&!w.stop){ early++; A.ok(w.q<.3,'pointed out '+w.q.toFixed(2)); } } }
  if(process.env.SHOW) console.log(n,early); A.ok(n>=3,'only '+n+' passes'); A.ok(early>=n*.4,early+' of '+n+' were early'); });
test('pulling out from a stop close behind still clears you',()=>{ for(const seed of [5,11]){ const r=passes(seed,false); A.strictEqual(r.hit,0,'touched you'); } });
