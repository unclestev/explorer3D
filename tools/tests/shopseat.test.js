/* You at a table in a place where you order at the counter (js/enh/shopseat.js). */
'use strict';
const test=require('node:test'), A=require('node:assert'), {page,load,run}=require('./load');
const seat=(u,v,du,tu)=>({u,v,d:[du,0],t:[tu,v,.75],h:.47,by:null});
function shop(){ const calls=[], obj=()=>({position:{set(){}},rotation:{},traverse(){}}), kit={flows:{},snd(){},hyp:Math.hypot,beside:s=>[s.u,s.v-.6]};
  const c=page({SHOPCORE:{fits:i=>i.hold==='cup'},SHOPS:{kit},toast:t=>calls.push(t),WALK:{state:{}},SHOPFAST:{tray:(all,pal,bare,on)=>{ calls.push(['tray',all.length,on.length,bare]); return obj(); }}});
  let X=null; const CY={list:[],on:false,tray(v){ if(v!==undefined) CY.on=v; return CY.on; },table(v){ CY.tab=v; },at(f){ CY.f=f; },slots:()=>CY.all,finish(i){ i.trash=true; },trash:()=>CY.list.filter(i=>i.trash),litter(){ CY.on=false; CY.list=CY.list.filter(i=>!i.trash); return true; },taste(i,b,then){ CY.then=then; return true; }}; c.CARRY=CY;
  c.BARLIFE={kit:{kill(){},low:i=>i.m.n,use:x=>{ X=x; },sitDown:s=>{ X.mw.seat=s; s.by=X.mw; X.mw.k=0; return true; },seated:()=>{ const w=X.mw; w.k=w.up?0:1; if(w.up){ w.seat.by=null; w.seat=null; } }}};
  load(c,'js/enh/shopseat.js'); const G={pal:[1,2],seats:[seat(0,3,1,.6),seat(1.2,3,-1,.6),seat(5,3,1,5.6)],bin:[9,3,9,4]}, x={G,me:{u:0,v:2.4},my:{st:''},cash:{with:null},line:{leave(){}},root:{add(){}}};
  kit.flows.seat.open(x); return {T:kit.flows.seat,G,x,CY,calls}; }
const it=(n,hold)=>({m:{n},hold,left:1});
test('with a tray: sit down, eat it all, and take the empty tray to the bin',()=>{ const {T,G,x,CY,calls}=shop(), a=it('fries','bag'), b=it('cola','cup'); CY.list=[a,b]; CY.all=[a,b]; CY.on=true;
  A.ok(T.near(null).buttons.some(q=>q.t==='Sit down')); A.ok(T.act()); A.ok(T.sitting()); let r=T.mine(.1); A.strictEqual(JSON.stringify(r.buttons.map(q=>q.t)),'["Eat fries","Sip cola","Get up"]'); A.strictEqual(CY.tab,true);
  T.act(); A.strictEqual(JSON.stringify(calls.at(-1)),'["tray",2,1,false]'); /* the fries are in your hand, their place stays */ a.left=0; CY.then(); A.strictEqual(CY.list.filter(i=>!i.trash).length,1); T.act(); b.left=0; CY.then(); A.strictEqual(CY.trash().length,2);
  T.act(); A.strictEqual(T.mine(.1),null); A.ok(!T.sitting()&&!G.seats[0].by&&CY.on); x.me={u:9,v:3}; A.strictEqual(T.near(null).buttons[0].t,'Throw your trash away'); T.act(); A.strictEqual(CY.on,false); A.strictEqual(CY.list.length,0); });
test('trash in your hand, no tray: the trash can takes it, food stays; away from it you are told where it is',()=>{ const {T,G,x,CY}=shop(); CY.list=[Object.assign(it('cola','cup'),{trash:true,left:0}),it('fries','bag')]; x.P={xy:(u,v)=>[u,v]}; x.me={u:7,v:4,hdg:0};
  A.strictEqual(T.near(null).hud,'The trash can is to your right.'); x.me.hdg=Math.PI/2; A.strictEqual(T.near(null).hud,'The trash can is ahead of you.'); x.me.hdg=-Math.PI/2; A.strictEqual(T.near(null).hud,'The trash can is behind you.'); x.me={u:9,v:3,hdg:0}; A.strictEqual(T.near(null).buttons[0].t,'Throw your trash away'); T.act(); A.strictEqual(CY.list.length,1); A.strictEqual(T.near(null),null); });
test('never at somebody else\'s table, and nothing is lost when you walk out with a tray',()=>{ const {T,G,x,CY}=shop(); CY.all=CY.list=[it('fries','bag')]; CY.on=true; G.seats[1].by={}; A.strictEqual(T.act(),false); x.me={u:5,v:2.4}; A.ok(T.near(null).buttons.length); T.left(); A.strictEqual(CY.on,false); A.strictEqual(CY.list.length,1); });
test('sitting down: every button has its picture, food and drink say what they are about, and a tap can ask for any of them',()=>{ const {T,CY,x}=shop(), a=Object.assign(it('fries','bag'),{m:{n:'fries',i:'F'}}), b=Object.assign(it('cola','cup'),{m:{n:'cola',i:'C'}}); CY.all=CY.list=[a,b]; CY.on=true; T.act(); const r=T.mine(.1);
  A.ok(r.buttons.every(q=>q.i)); A.strictEqual(r.buttons[0].it,a); A.strictEqual(r.buttons[1].it,b); A.ok(r.eat(b)); A.strictEqual(x.mw.item,b); });
