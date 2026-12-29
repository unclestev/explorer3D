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
test('other cars have no such button',()=>{ const c=game(); c.CARKEY='javelin3d2'; c.stand(0,-3.2); assert.equal(c.THREEROW.target(),null); });
test('the Explorer XLT opens too, and changing cars shuts the one you leave',()=>{ const c=game(); c.stand(0,-3.2); c.THREEROW.press(); c.go(3); const old=c.N.Gate, N2={Gate:{rotation:{x:0,y:0}}}; c.MODELS.explorerxlt={g:{getObjectByName:n=>N2[n]}};
  c.CARKEY='explorerxlt'; c.go(.1); assert.equal(old.rotation.x,0); assert.equal(c.THREEROW.is('trunk'),false); assert.equal(c.THREEROW.target(),'trunk'); c.THREEROW.press(); c.go(3); assert.ok(Math.abs(N2.Gate.rotation.x-1.5)<1e-6); });
/* the other Fords and Lincolns: cut open the first time (js/enh/fordparts.js, js/enh/carcut.js) */
const THREE_={Vector3:class{}}, vm=require('node:vm');
function parts(){ const c=page({THREE:THREE_,YD:{}}); load(c,'js/enh/carcut.js'); load(c,'js/enh/fordparts.js'); return c; }
test('every 3D Ford and Lincoln has a trunk button, only the Explorer ST gets doors too',()=>{ const F=parts().FORDPARTS; for(const k of ['explorer','navi19','navi23','aviator','expedition','raptor']){ assert.ok(F.has(k),k); assert.equal(F.doors(k),k==='explorer'); } assert.equal(F.has('modely'),false); });
test('every panel outline can be cut (it bulges outward all round, and its button is on it)',()=>{ const c=parts(), F=c.FORDPARTS.SPEC; for(const k in F){ const O=F[k].gate.concat(F[k].gate.slice().reverse().map(q=>[-q[0],q[1]])), all=[O,...Object.values(F[k].doors||{})];
  for(const o of all) for(const p of o) for(const h of c.CARCUT.planes(o)) assert.ok(h[0]*p[0]+h[1]*p[1]+h[2]>-.012,k+' '+p); assert.ok(c.CARCUT.inside(O,0,F[k].out),k); assert.equal(c.CARCUT.inside(O,2,1),false); } });
test('a Ford is cut open once, on the first press; a pickup swings its tailgate down; no doors where there are none',()=>{ const c=game(); let n=0; const N={}; c.CARKEY='raptor'; c.MODELS.raptor={g:{getObjectByName:k=>N[k]}};
  c.FORDPARTS={has:k=>k==='raptor',doors:()=>false,SPEC:{raptor:{up:-1.5,bed:true}},open:(k,md)=>{ n++; N.Gate={rotation:{x:0,y:0}}; return md.fpOpen=true; }};
  c.stand(-1.4,.5); assert.equal(c.THREEROW.target(),null); c.stand(0,-3.2); assert.ok(c.THREEROW.press()); c.go(3); assert.ok(Math.abs(N.Gate.rotation.x+1.5)<1e-6); c.THREEROW.press(); c.go(3); assert.ok(Math.abs(N.Gate.rotation.x)<1e-6); assert.equal(n,1); });
test('the ST dash loads after the parts it is built with, and its cup holders are where your drinks go',()=>{ const fs=require('node:fs'), path=require('node:path'), at=f=>path.join(__dirname,'../..',f), h=fs.readFileSync(at('index.html'),'utf8'); assert.ok(h.indexOf('js/enh/fordparts.js')<h.indexOf('js/enh/stdash.js')&&h.indexOf('js/enh/stdash.js')<h.indexOf('js/enh/boot.js'));
  const c=page({THREE:THREE_,YD:{}}); load(c,'js/enh/stdash.js'); const m=fs.readFileSync(at('js/enh/carry.js'),'utf8').match(/explorer:\[\[([-.\d]+),([-.\d]+),[^\]]*\],\[([-.\d]+),([-.\d]+)/).slice(1).map(Number); assert.equal(JSON.stringify(m),JSON.stringify(c.STDASH.cups.flat())); });
test('the lock shuts the car and keeps it locked until you open something or get in',()=>{ const c=game(), T=c.THREEROW; c.stand(0,-3.2); T.press(); c.go(3); T.lock(); assert.equal(T.locked(),true); c.go(3); assert.equal(T.is('trunk'),false); assert.equal(c.N.Gate.rotation.x,0); assert.equal(T.locked(),true);
  T.press(); assert.equal(T.locked(),false); assert.equal(T.is('trunk'),true); T.lock(); c.go(3); c.mode='car'; c.go(.1); assert.equal(T.locked(),false); });
test('from far away the lock key does nothing',()=>{ const c=game(); c.stand(9,0); c.THREEROW.toggleLock(); assert.equal(c.THREEROW.locked(),false); c.stand(0,-3.2); c.THREEROW.toggleLock(); assert.equal(c.THREEROW.locked(),true); });
