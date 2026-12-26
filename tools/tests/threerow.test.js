/* the three-row SUV's trunk and doors: which one you stand at, opening, closing, driving off (js/enh/threerow.js) */
const test=require('node:test'), assert=require('node:assert'), {page,load,run}=require('./load.js');
function game(){ const part=()=>({rotation:{x:0,y:0},position:{z:0}}), N={}; for(const n of ['Gate','Btn_out','Btn_close','Btn_lock','Door_fl','Door_fr','Door_rl','Door_rr']) N[n]=part();
  const c=page({YD:{safe:(n,f)=>f(),onReady:f=>f(),onTick:()=>{}},FRAME_HOOKS:[],CARKEY:'suv3',mode:'walk',dirty:false,MLNG:83000,MLAT:111000,MODELS:{suv3:{g:{getObjectByName:n=>N[n]}}},S:{lat:41.6,lng:-88.4,v:0}});
  c.WALK={parkedAt:{mode:'car',lat:41.6,lng:-88.4,hdg:0}}; load(c,'js/enh/threerow.js'); c.N=N;
  /* stand r metres to the right and f metres ahead of the parked car */
  c.stand=(r,f)=>{ const h=c.WALK.parkedAt.hdg*Math.PI/180; c.S.lng=-88.4+(r*Math.cos(h)+f*Math.sin(h))/c.MLNG; c.S.lat=41.6+(-r*Math.sin(h)+f*Math.cos(h))/c.MLAT; };
  c.go=s=>{ for(let i=0;i<s*20;i++) c.FRAME_HOOKS[0](.05); }; return c; }
test('the button works what you stand at, whichever way the car faces',()=>{ for(const hdg of [0,90,217]){ const c=game(); c.WALK.parkedAt.hdg=hdg;
  for(const [r,f,k] of [[0,-3.2,'trunk'],[-1.4,.5,'fl'],[1.4,.5,'fr'],[-1.4,-.7,'rl'],[1.4,-.7,'rr'],[0,3.5,null],[6,0,null],[0,-8,null]]){ c.stand(r,f); assert.equal(c.THREEROW.target(),k,hdg+' '+r+','+f); } } });
test('the trunk goes up over head height and down again',()=>{ const c=game(); c.stand(0,-3.2); assert.ok(c.THREEROW.press()); c.go(1); assert.ok(c.N.Gate.rotation.x>.2&&c.N.Gate.rotation.x<1.7); c.go(2); assert.ok(Math.abs(c.N.Gate.rotation.x-1.775)<1e-6);
  c.THREEROW.press(); c.go(3); assert.equal(c.N.Gate.rotation.x,0); assert.equal(c.N.Btn_close.position.z===0||Math.abs(c.N.Btn_close.position.z)<1e-6,true); });
test('left and right doors swing outward',()=>{ const c=game(); c.stand(-1.4,-.7); c.THREEROW.press(); c.stand(1.4,.5); c.THREEROW.press(); c.go(2); assert.ok(c.N.Door_rl.rotation.y<-1); assert.ok(c.N.Door_fr.rotation.y>1); assert.equal(c.N.Door_fl.rotation.y,0); });
test('driving off shuts everything, and it never opens while moving',()=>{ const c=game(); c.stand(0,-3.2); c.THREEROW.press(); c.go(3); c.mode='car'; c.S.v=5; c.go(3); assert.equal(c.N.Gate.rotation.x,0); assert.equal(c.THREEROW.press(),false); c.S.v=0; assert.equal(c.THREEROW.target(),'trunk'); });
test('locking flashes the lamps twice, then they go back',()=>{ const c=game(); let n=0, on=false; c.THREEROW.lock(); for(let i=0;i<40;i++){ c.FRAME_HOOKS[0](.05); if(c.THREEROW.wink&&!on) n++; on=c.THREEROW.wink; } assert.equal(n,2); assert.equal(on,false); });
test('other cars have no such button',()=>{ const c=game(); c.CARKEY='navi19'; c.stand(0,-3.2); assert.equal(c.THREEROW.target(),null); });
test('the Explorer XLT opens too, and changing cars shuts the one you leave',()=>{ const c=game(); c.stand(0,-3.2); c.THREEROW.press(); c.go(3); const old=c.N.Gate, N2={Gate:{rotation:{x:0,y:0}}}; c.MODELS.explorerxlt={g:{getObjectByName:n=>N2[n]}};
  c.CARKEY='explorerxlt'; c.go(.1); assert.equal(old.rotation.x,0); assert.equal(c.THREEROW.is('trunk'),false); assert.equal(c.THREEROW.target(),'trunk'); c.THREEROW.press(); c.go(3); assert.ok(Math.abs(N2.Gate.rotation.x-1.5)<1e-6); });
