/* Things beside the street (js/enh/roadside.js), built on a made-up street with houses along it. 2026-12-23: a bracket closed the houses' loop too early,
   so the first town street stopped the whole job and the live game had no sidewalks, street lights, hydrants, mailboxes or carts. */
const test=require('node:test'), assert=require('node:assert'), {page,load}=require('./load.js');
const LAT=41.65, LNG=-88.44, KX=111320*Math.cos(LAT*Math.PI/180), at=(x,y)=>[LNG+x/KX,LAT+y/111320];
function street(houses){ const got={}, carts=[], quiet=()=>{}, src={setData:d=>{ got.fc=d; },_data:{features:[]}};
  const c=page({console:Object.assign({},console,{warn:(...a)=>{ throw new Error(a.join(' ')); }}),S:{lat:LAT,lng:LNG},bSrc:'b',POWER:false,dirty:false,MLNG:KX,MLAT:111320,
    meters:()=>0,rebuildRoadGeo:quiet,Q3:(a,b)=>b,gfx:()=>1,roadClear:()=>9,TREE_NEAR:()=>0,treeFeats:quiet,flying:()=>false,SCALE:{on:quiet},CARTS:{add:o=>carts.push(o)},
    roadGeo:{lng:LNG,lat:LAT,t:0,segs:[[-100,0,100,0,4,'Main','minor',0,1]]},
    YD:{onReady:quiet,onTick:quiet,safe:(n,f)=>f(),mz:()=>1,job:quiet,drain:g=>{ let r; while(!(r=g.next()).done); return r.value; }},
    map:{getSource:()=>src,getLayer:()=>null,getStyle:()=>null,
      querySourceFeatures:()=>houses.map(([x,y])=>({geometry:{type:'Polygon',coordinates:[[[x-6,y-5],[x+6,y-5],[x+6,y+5],[x-6,y+5],[x-6,y-5]].map(q=>at(...q))]}}))}});
  load(c,'js/enh/roadside.js'); c.ROADSIDE.build(); const n={}; for(const f of got.fc.features) n[f.properties.k]=(n[f.properties.k]||0)+1; return {n,carts}; }
const HOUSES=[-75,-50,-25,0,25,50,75].flatMap(x=>[[x,20],[x,-20]]);
test('a street with houses gets everything beside it',()=>{ const {n}=street(HOUSES); for(const k of ['walk','lpole','lamp','hyd','mail']) assert.ok(n[k]>0,'no '+k+': '+JSON.stringify(n)); });
test('every house has its mailbox and one or two carts, on its own side of the street',()=>{ const {n,carts}=street(HOUSES);
  assert.equal(n.mail,HOUSES.length*2,'a post and a box each'); assert.ok(carts.length>=HOUSES.length&&carts.length<=HOUSES.length*2,'carts: '+carts.length);
  for(const s of [1,-1]) assert.ok(carts.filter(o=>(o.lat-LAT)*s>0).length>=HOUSES.length/2); });
test('a road without houses has no mailbox and no carts',()=>{ const {n,carts}=street([]); assert.ok(!n.mail); assert.equal(carts.length,0); });
