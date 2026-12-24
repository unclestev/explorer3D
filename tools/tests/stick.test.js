/* The touch thumbstick (js/enh/stick.js): what a push of the thumb means in a car and on foot */
const test=require('node:test'), assert=require('node:assert/strict'), {page,load}=require('./load.js');
const c=page({document:{getElementById:()=>null}}); load(c,'js/enh/stick.js'); const K=c.STICK;
const push=(deg,m)=>K.shape(Math.sin(deg*Math.PI/180)*50*m,-Math.cos(deg*Math.PI/180)*50*m,50);
test('driving: up is gas, down is brake, sideways steers, the middle is dead',()=>{ const at=(d,m)=>K.drive(push(d,m)); assert.equal(at(0,1).gas,1); assert.ok(Math.abs(at(0,1).st)<1e-9); assert.equal(at(180,1).gas,-1); assert.equal(at(90,1).st,1); assert.ok(Math.abs(at(90,1).gas)<1e-9); assert.equal(at(270,1).st,-1); assert.ok(Math.abs(at(40,.1).gas)+Math.abs(at(40,.1).st)<1e-9); });
test('full gas and a real turn fit together; a slightly crooked thumb still drives straight',()=>{ const q=K.drive(push(45,1)); assert.ok(q.gas>.98&&q.st>.7,JSON.stringify(q)); assert.equal(Math.abs(K.drive(push(6,1)).st),0); assert.ok(K.drive(push(90,.4)).st<.3,'gentle near the middle'); });
test('on foot: a little push walks, all the way out runs',()=>{ assert.equal(K.pace(.1),0); assert.ok(K.pace(.4)>.05&&K.pace(.4)<=.55); assert.ok(K.pace(1)>=.85); for(let m=.2;m<1;m+=.05) assert.ok(K.pace(m+.05)>=K.pace(m)); });
/* walk.js and T.walk together: body and look change so that the camera only moves by the drift */
function run(deg,fp,secs,look){ let h=0,l=look||0,g=0; for(let t=0;t<secs;t+=1/60){ const r=K.foot(push(deg,1),l,fp,1/60); h+=r.turn; l=l-r.turn+r.drift; g=r.gas; } return {h,cam:h+l,g}; }
test('chase view: you turn and go where you push, the camera stays put going ahead or back',()=>{ let r=run(0,false,1,40); assert.ok(Math.abs(r.h-40)<1&&Math.abs(r.cam-40)<1e-6&&r.g>=.85); r=run(180,false,1); assert.ok(Math.abs(Math.abs(r.h)-180)<2&&Math.abs(r.cam)<1&&r.g>=.85); r=run(90,false,1); assert.ok(r.h>90&&r.cam>40&&r.cam<80,JSON.stringify(r)); });
test('first person: backwards is a step back, still looking ahead',()=>{ const r=run(180,true,1); assert.ok(Math.abs(r.h)<1&&r.g<0&&Math.abs(r.cam)<1); });
