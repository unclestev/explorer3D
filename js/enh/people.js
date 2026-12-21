/* The person: Microsoft Rocketbox Male_Adult_06 (MIT), a rigged adult in a red shirt, jeans and sneakers.
   Shared by walking, golf, bowling and the first-person arms in basketball and darts. Metres, front = -z, feet on y = 0.
   The source model faces +z, so it is turned half a circle. Height and build scale the same mesh; the clothes are
   painted on, so Appearance changes height and build. Store greeters use Female_Adult_01 on the same skeleton
   (spec.model = 'female'). If a model cannot load, the earlier jointed figure stands in. Students stay the lighter
   school figures. PEOPLE.build(spec) makes another person; PEOPLE.pose / wave / golf / bowl drive the joints. */
(()=>{
'use strict';
const BASE=1.78, MODEL_H=1.831, ANKLE0=.102, HIP0=.895;
const THIGH=.45, SHIN=.40, ANKLE=.08, HIP=ANKLE+THIGH+SHIN, HIPX=.10;
const UARM=.30, FARM=.25, SPINE=.30, CHEST=.22, NECKL=.13, SHOX=.20, HEADR=.108;
const HAIR=['buzz','short','medium','tied','bald'];
const SKIN=[0xf3d2b5,0xe0b08a,0xc98f6a,0xa8714f,0x7d4e32,0x4e3123];
const HAIRC=[0x1a120e,0x3b2a1e,0x6b4428,0xa67c45,0xd7c4a3,0xb7bcc4];
const TOPS=[0x6f7780,0x243044,0x1d4e89,0x2f6b4f,0x8e2f2f,0xe7e2d8,0x1c1e22,0xc4552a];
const PANTS=[0x2c3a52,0x1e2430,0x3e4a38,0x6a5640,0x2a2a2a,0xcbb892];
const SHOES=[0xe8e6e1,0x1c1e22,0x6e3b2a,0x243e6e,0xb23a34];
const SKIN0=0xc5906e, TOP0=0xad3735, PANTS0=0x1c2430, SHOES0=0x2a2c30, HAIR0=0x3a2a22;
const DEFAULT={skin:SKIN0,hair:HAIR0,hairStyle:'short',top:TOP0,pants:PANTS0,shoes:SHOES0,height:BASE,build:1};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const hex=v=>{ const n=typeof v==='string'?parseInt(v,16):v|0; return (n>=0&&n<=0xffffff)?n:0; };
function sanitize(o){
  o=o||{};
  const d=Object.assign({},DEFAULT);
  d.skin=hex(o.skin!=null?o.skin:d.skin); d.hair=hex(o.hair!=null?o.hair:d.hair);
  d.top=hex(o.top!=null?o.top:d.top); d.pants=hex(o.pants!=null?o.pants:d.pants); d.shoes=hex(o.shoes!=null?o.shoes:d.shoes);
  d.hairStyle=HAIR.indexOf(o.hairStyle)>=0?o.hairStyle:d.hairStyle;
  d.height=clamp(+o.height||d.height,1.52,1.98); d.build=clamp(+o.build||d.build,.84,1.16);
  if(o.cap!=null) d.cap=hex(o.cap);
  if(o.model==='female') d.model='female';
  return d;
}
let LOOK=sanitize(DEFAULT);
try{ const s=JSON.parse(localStorage.getItem('ydPerson')||'null'); if(s) LOOK=sanitize(Object.assign({},DEFAULT,s)); }catch(e){}
function save(){ try{ const {height,build}=LOOK; localStorage.setItem('ydPerson',JSON.stringify({height,build})); }catch(e){} }

let WEAVE=null;
function weave(){
  if(WEAVE) return WEAVE;
  const c=document.createElement('canvas'); c.width=64; c.height=64; const g=c.getContext('2d'), img=g.createImageData(64,64);
  for(let y=0;y<64;y++) for(let x=0;x<64;x++){ const i=(y*64+x)*4, thread=(x%4===0||y%4===0)?-14:0, n=((x*13+y*7)%7)-3, v=236+thread+n;
    img.data[i]=img.data[i+1]=img.data[i+2]=v; img.data[i+3]=255; }
  g.putImageData(img,0,0); WEAVE=new THREE.CanvasTexture(c); WEAVE.wrapS=WEAVE.wrapT=THREE.RepeatWrapping; WEAVE.repeat.set(2.4,3.2); return WEAVE;
}
function lambert(col,own,trans,map){ const c=new THREE.Color(col), m=new THREE.MeshLambertMaterial({color:c,emissive:c.clone().multiplyScalar(.16),transparent:!!trans,opacity:1});
  if(map) m.map=map; if(own) m.userData.own=1; return m; }
function paint(m,col){ m.color.setHex(col); m.emissive.copy(m.color).multiplyScalar(.16); }
const PM={};
function playerMats(){
  if(!PM.skin){ const t=1, W=weave(); PM.skin=lambert(SKIN0,0,t); PM.hair=lambert(HAIR0,0,t); PM.top=lambert(TOP0,0,t,W); PM.pants=lambert(PANTS0,0,t,W); PM.shoes=lambert(SHOES0,0,t);
    PM.sole=lambert(0x3a3a3a,0,t); PM.belt=lambert(0x2a241c,0,t); PM.white=lambert(0xf4f1ea,0,t); PM.iris=lambert(0x3e2a1c,0,t); PM.pupil=lambert(0x0c0c0c,0,t); PM.lip=lambert(0x8a5344,0,t);
    PM.cuff=lambert(TOP0,0,t,W); PM.waist=lambert(PANTS0,0,t,W);
    PM.skate=lambert(0x1a1c20,0,t); PM.steel=lambert(0xc9ced4,0,t); PM.wood=lambert(0x8a6a3d,0,t); PM.tape=lambert(0x15171a,0,t); }
  return PM;
}
function matsOf(spec,player){
  if(player) return playerMats();
  const W=weave(), m={skin:lambert(spec.skin,1),hair:lambert(spec.hair,1),top:lambert(spec.top,1,0,W),pants:lambert(spec.pants,1,0,W),shoes:lambert(spec.shoes,1),
    sole:lambert(0x3a3a3a,1),belt:lambert(0x2a241c,1),white:lambert(0xf4f1ea,1),iris:lambert(0x3e2a1c,1),pupil:lambert(0x0c0c0c,1),lip:lambert(new THREE.Color(spec.skin).multiplyScalar(.62).getHex(),1),
    cuff:lambert(spec.top,1,0,W),waist:lambert(spec.pants,1,0,W)};
  return m;
}

function boneMesh(rt,rb,len,mat,seg){ const o=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,len,seg||12),mat); o.position.y=-len/2; o.castShadow=false; return o; }
function ball(r,mat,seg){ return new THREE.Mesh(new THREE.SphereGeometry(r,seg||14,seg||12),mat); }
function box(w,h,d,mat){ return new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat); }

function addHead(head,M,spec){
  const skull=ball(HEADR,M.skin,22); skull.scale.set(.9,1.16,.96); skull.position.y=-.01; head.add(skull);
  const eye=(s)=>{ const g=new THREE.Group(); g.position.set(s*.032,.008,-.1);
    const w=ball(.011,M.white,12); w.scale.set(1.25,.72,.38); g.add(w);
    const ir=ball(.0065,M.iris,10); ir.position.z=-.006; g.add(ir);
    const p=ball(.0032,M.pupil,8); p.position.z=-.009; g.add(p);
    const lid=ball(.013,M.skin,10); lid.scale.set(1.2,.35,.4); lid.position.set(0,.007,-.002); g.add(lid); head.add(g); };
  eye(-1); eye(1);
  const brow=(s)=>{ const b=ball(.016,M.hair,8); b.scale.set(1.6,.32,.35); b.position.set(s*.032,.028,-.102); b.rotation.z=s*-.12; head.add(b); };
  brow(-1); brow(1);
  const nose=ball(.015,M.skin,12); nose.scale.set(.72,1.35,.8); nose.position.set(0,-.016,-.112); head.add(nose);
  const mouth=ball(.018,M.lip,10); mouth.scale.set(1.2,.32,.32); mouth.position.set(0,-.055,-.108); head.add(mouth);
  for(const s of [-1,1]){ const e=ball(.024,M.skin,12); e.scale.set(.35,.95,.5); e.position.set(s*.096,-.012,0); head.add(e); }
  const style=spec.hairStyle||'short';
  if(style!=='bald'){
    const crown=new THREE.Mesh(new THREE.SphereGeometry(HEADR+.006,20,14,0,Math.PI*2,0,Math.PI*(style==='buzz'?.36:.42)),M.hair);
    crown.scale.set(.94,1.18,1.0); crown.position.set(0,-.002,.006); crown.rotation.x=style==='buzz'?.02:.08; head.add(crown);
    if(style!=='buzz'){
      const back=ball(.07,M.hair,12); back.scale.set(1.05,.9,.55); back.position.set(0,-.01,.055); head.add(back);
      for(const s of [-1,1]){ const side=ball(.03,M.hair,10); side.scale.set(.45,1,.7); side.position.set(s*.082,-.01,.02); head.add(side); }
    }
    if(style==='medium'||style==='tied'){ const nape=ball(.06,M.hair,12); nape.scale.set(1,1.1,.55); nape.position.set(0,-.045,.055); head.add(nape); }
    if(style==='tied'){ const tail=ball(.032,M.hair,10); tail.scale.set(.7,1.6,.7); tail.position.set(0,-.11,.08); head.add(tail);
      const band=new THREE.Mesh(new THREE.TorusGeometry(.018,.006,6,10),M.hair); band.rotation.x=Math.PI/2; band.position.set(0,-.055,.072); head.add(band); }
  }
  if(spec.cap!=null){ const cm=lambert(spec.cap,!M.skin.userData||M.skin.userData.own); const crown=new THREE.Mesh(new THREE.SphereGeometry(.118,16,10,0,Math.PI*2,0,Math.PI*.5),cm);
    crown.scale.set(1,.85,1.05); crown.position.y=.04; head.add(crown); const brim=box(.19,.01,.085,cm); brim.position.set(0,.018,-.105); head.add(brim); }
}

function buildFig(spec,opt){
  opt=opt||{}; const M=matsOf(spec,!!opt.player), bld=spec.build||1;
  const fig=new THREE.Group(); fig.name='personFig'; fig.scale.set(bld,spec.height/BASE,bld);
  const pelvis=new THREE.Group(); pelvis.position.y=HIP; fig.add(pelvis);
  const lathe=(pts,mat,flat,seg)=>{ const g=new THREE.LatheGeometry(pts.map(p=>new THREE.Vector2(p[0],p[1])),seg||22); const o=new THREE.Mesh(g,mat); o.scale.z=flat||.7; return o; };
  pelvis.add(lathe([[.12,-.14],[.145,-.06],[.15,.02],[.138,.08],[.118,.11]],M.pants,.72));
  const seat=ball(.09,M.pants,14); seat.scale.set(1.35,.7,.85); seat.position.set(0,-.06,0); pelvis.add(seat);
  const spine=new THREE.Group(); spine.position.y=.04; pelvis.add(spine);
  const chest=new THREE.Group(); chest.position.y=SPINE; spine.add(chest);
  const shirt=lathe([[.188,-.46],[.186,-.42],[.168,-.28],[.15,-.12],[.148,.02],[.162,.1],[.178,.15],[.15,.19],[.08,.22],[.056,.24]],M.top,.76,24);
  chest.add(shirt);
  const collar=new THREE.Mesh(new THREE.TorusGeometry(.052,.011,8,18),M.cuff); collar.rotation.x=Math.PI/2; collar.position.y=CHEST-.045; chest.add(collar);
  const neck=new THREE.Group(); neck.position.y=CHEST-.03; chest.add(neck);
  const nk=boneMesh(.042,.038,NECKL+.02,M.skin,14); nk.position.y=(NECKL+.02)/2; neck.add(nk);
  const head=new THREE.Group(); head.position.y=NECKL+.01; neck.add(head);
  addHead(head,M,spec);

  const limb=(side)=>{
    const hip=new THREE.Group(); hip.position.set(side*HIPX,0,0); pelvis.add(hip);
    const thigh=boneMesh(.078,.062,THIGH+.06,M.pants,16); thigh.position.y=-(THIGH+.06)/2+.03; hip.add(thigh);
    const knee=new THREE.Group(); knee.position.y=-THIGH; hip.add(knee);
    const shin=boneMesh(.062,.05,SHIN+.07,M.pants,16); shin.position.y=-SHIN/2-.01; knee.add(shin);
    const ankle=new THREE.Group(); ankle.position.y=-SHIN; knee.add(ankle);
    const shoe=new THREE.Group(); ankle.add(shoe);
    const sole=box(.1,.016,.26,M.sole); sole.position.set(0,-ANKLE+.01,-.055); shoe.add(sole);
    const heel=ball(.042,M.shoes,12); heel.scale.set(1.05,.7,1.15); heel.position.set(0,-ANKLE+.038,.04); shoe.add(heel);
    const upper=ball(.048,M.shoes,14); upper.scale.set(1,.62,1.7); upper.position.set(0,-ANKLE+.04,-.05); shoe.add(upper);
    const toe=ball(.04,M.shoes,12); toe.scale.set(1.05,.55,1.15); toe.position.set(0,-ANKLE+.032,-.145); shoe.add(toe);
    return {hip,knee,ankle,shoe};
  };
  const L=limb(-1), R=limb(1);

  const arm=(side)=>{
    const sh=new THREE.Group(); sh.position.set(side*.195,.11,0); chest.add(sh);
    const cap=ball(.05,M.top,12); cap.scale.set(1.35,.42,1.05); cap.position.set(-side*.025,.015,0); sh.add(cap);
    const sleeve=boneMesh(.056,.045,UARM+.05,M.top,16); sleeve.position.y=-(UARM+.05)/2+.02; sh.add(sleeve);
    const el=new THREE.Group(); el.position.y=-UARM; sh.add(el);
    const fore=boneMesh(.046,.036,FARM+.03,M.top,16); fore.position.y=-(FARM+.03)/2+.015; el.add(fore);
    const wr=new THREE.Group(); wr.position.y=-FARM; el.add(wr);
    const cuff=new THREE.Mesh(new THREE.CylinderGeometry(.04,.038,.028,14),M.cuff); cuff.position.y=-.006; wr.add(cuff);
    const palm=ball(.034,M.skin,12); palm.scale.set(1.05,1.15,.48); palm.position.set(0,-.038,0); wr.add(palm);
    const fin=new THREE.Group(); fin.position.set(0,-.07,.002); wr.add(fin);
    for(let i=0;i<4;i++){ const f=new THREE.Mesh(new THREE.CylinderGeometry(.007,.006,.052,8),M.skin); f.position.set((i-1.5)*.015,-.024,0); fin.add(f); }
    const th=new THREE.Mesh(new THREE.CylinderGeometry(.008,.007,.042,8),M.skin); th.position.set(-side*.036,-.028,.008); th.rotation.z=side*.7; wr.add(th);
    sh.rotation.z=side*.08; el.rotation.x=.18; fin.rotation.x=.3;
    return {sh,el,wr,fin};
  };
  const AL=arm(-1), AR=arm(1);

  let skates=null, stick=null;
  if(opt.gear){
    skates=[];
    for(const ankle of [L.ankle,R.ankle]){
      const sk=new THREE.Group(); sk.visible=false; ankle.add(sk); skates.push(sk);
      const cuff=box(.11,.12,.14,PM.skate); cuff.position.set(0,-.02,0); sk.add(cuff);
      const hold=box(.028,.06,.24,PM.skate); hold.position.set(0,-.12,-.02); sk.add(hold);
      const bl=box(.01,.022,.32,PM.steel); bl.position.set(0,-.16,-.03); sk.add(bl);
    }
    stick=new THREE.Group(); stick.visible=false; AR.wr.add(stick);
    const shaft=boneMesh(.012,.012,1.35,PM.wood,6); shaft.position.y=-.7; stick.add(shaft);
    const blade=box(.02,.045,.28,PM.tape); blade.position.set(0,-1.4,-.08); blade.rotation.x=-.5; stick.add(blade);
  }
  const J={fig,pelvis,spine,chest,neck,head,up:chest,
    hipL:L.hip,kneeL:L.knee,ankleL:L.ankle,shoeL:L.shoe,hipR:R.hip,kneeR:R.knee,ankleR:R.ankle,shoeR:R.shoe,
    shL:AL.sh,elL:AL.el,wrL:AL.wr,finL:AL.fin,shR:AR.sh,elR:AR.el,wrR:AR.wr,finR:AR.fin,
    skates,stick};
  fig.userData=J;
  if(opt.order) fig.traverse(o=>{ if(o.isMesh) o.renderOrder=opt.order; });
  return fig;
}

const JOINTS=['pelvis','spine','chest','neck','head','hipL','kneeL','ankleL','hipR','kneeR','ankleR','shL','elL','wrL','shR','elR','wrR','finL','finR'];
function resetProc(J){
  J.fig.rotation.set(0,0,0); J.fig.position.set(0,0,0); J.pelvis.position.y=HIP;
  J.pelvis.rotation.set(0,0,0);
  for(const k of JOINTS) if(J[k]) J[k].rotation.set(0,0,0);
  J.shL.rotation.z=-.12; J.shR.rotation.z=.12; J.elL.rotation.x=J.elR.rotation.x=.22; J.finL.rotation.x=J.finR.rotation.x=.4;
  if(J.shoeL){ J.shoeL.visible=true; J.shoeR.visible=true; }
  if(J.skates) for(const s of J.skates) s.visible=false;
  if(J.stick) J.stick.visible=false;
}
function curl(J,a){ if(J.finL) J.finL.rotation.x=J.finR.rotation.x=a; }

/* ---------- hinges: the foot or hand is a target, the knee and elbow bend on their one axis ---------- */
const _v=()=>new THREE.Vector3();
function toLocal(parent,fig,p){ fig.updateWorldMatrix(true,false); parent.updateWorldMatrix(true,false);
  const w=p.clone(); fig.localToWorld(w); return parent.worldToLocal(w); }
function aimLimb(obj,dir,hinge){
  const y=dir.clone().normalize().negate(), x=hinge.clone();
  x.addScaledVector(y,-x.dot(y)); if(x.lengthSq()<1e-8) x.set(1,0,0); x.normalize();
  const z=_v().crossVectors(x,y).normalize(); x.crossVectors(y,z).normalize();
  obj.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));
}
function hingeTo(upper,lower,L1,L2,target,pole){
  const S=upper.position;
  const toT=target.clone().sub(S); let dist=toT.length();
  const max=(L1+L2)*.995, min=Math.abs(L1-L2)+.02;
  if(dist>max) toT.multiplyScalar(max/dist); else if(dist<min) toT.multiplyScalar(min/(dist||1e-4));
  dist=toT.length(); const T=S.clone().add(toT), dir=toT.clone().normalize();
  const poleDir=pole.clone().sub(S);
  let axis=_v().crossVectors(dir,poleDir); if(axis.lengthSq()<1e-8) axis.set(1,0,0); axis.normalize();
  const bendDir=_v().crossVectors(axis,dir).normalize();
  const cosA=clamp((L1*L1+dist*dist-L2*L2)/(2*L1*dist),-1,1), ang=Math.acos(cosA);
  const E=S.clone().addScaledVector(dir,Math.cos(ang)*L1).addScaledVector(bendDir,Math.sin(ang)*L1);
  aimLimb(upper,E.clone().sub(S),axis);
  const fore=T.clone().sub(E).normalize().applyQuaternion(upper.quaternion.clone().invert());
  lower.rotation.set(Math.atan2(-fore.z,-fore.y),0,0);
  return T;
}
function legToProc(J,side,target,toe){
  const hip=side==='L'?J.hipL:J.hipR, knee=side==='L'?J.kneeL:J.kneeR, ankle=side==='L'?J.ankleL:J.ankleR;
  const pole=hip.position.clone().add(new THREE.Vector3(side==='L'?-.15:.15,-.2,.9));
  hingeTo(hip,knee,THIGH,SHIN,target,pole);
  J.fig.updateWorldMatrix(true,true);
  const parentQ=new THREE.Quaternion(), figQ=new THREE.Quaternion();
  knee.getWorldQuaternion(parentQ); J.fig.getWorldQuaternion(figQ);
  const want=figQ.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(toe||0,0,0)));
  ankle.quaternion.copy(parentQ.invert()).multiply(want);
}
function armToProc(sh,el,wr,target){
  const side=sh.position.x<0?-1:1;
  const pole=sh.position.clone().add(new THREE.Vector3(side*.5,-.4,.25));
  hingeTo(sh,el,UARM,FARM,target,pole);
  wr.rotation.set(.15,side*.25,0);
}

function footStep(phase,stride,lift){
  let p=phase%(Math.PI*2); if(p<0) p+=Math.PI*2;
  const stance=Math.PI*1.08;
  if(p<stance){ const t=p/stance, z=-stride*(1-2*t), toe=t<.14?(1-t/.14)*.45:t>.78?((t-.78)/.22)*.55:0; return {z,y:0,toe}; }
  const t=(p-stance)/(Math.PI*2-stance);
  return {z:stride*(1-2*t), y:Math.sin(t*Math.PI)*lift, toe:t<.55?.25:-.1};
}

/* ---------- Rocketbox model ---------- */
const PERSON_DIR=(/\/tools\//.test(location.pathname)?'../':'')+'models/person/';
const MALE={key:'male', url:PERSON_DIR+'male-adult-06.glb?v=1', h:1.831, ankle:.102, hip:.895};
const FEMALE={key:'female', url:PERSON_DIR+'female-adult-01.glb?v=1', h:1.739, ankle:.100, hip:.923};
const MODEL_URL=MALE.url;
let SRC=null, SRC_F=null, LOAD=null, FAILED=false, FAILED_F=false;
const live=[];
function boneOf(root,name){ return root.getObjectByName(name)||root.getObjectByName(name.replace(/_/g,' '))||null; }
function findBones(root){
  const n=s=>boneOf(root,'Bip01_'+s);
  return {
    pelvis:n('Pelvis'), spine:n('Spine'), spine1:n('Spine1'), spine2:n('Spine2'), neck:n('Neck'), head:n('Head'),
    hipL:n('L_Thigh'), kneeL:n('L_Calf'), ankleL:n('L_Foot'), toeL:n('L_Toe0'),
    hipR:n('R_Thigh'), kneeR:n('R_Calf'), ankleR:n('R_Foot'), toeR:n('R_Toe0'),
    shL:n('L_UpperArm'), elL:n('L_Forearm'), handL:n('L_Hand'), finL:n('L_Finger1'),
    shR:n('R_UpperArm'), elR:n('R_Forearm'), handR:n('R_Hand'), finR:n('R_Finger1')
  };
}
function cloneSkinned(source){
  const clone=source.clone(true);
  const srcNodes=[], dstNodes=[];
  source.traverse(o=>srcNodes.push(o));
  clone.traverse(o=>dstNodes.push(o));
  for(let i=0;i<srcNodes.length;i++){
    if(!srcNodes[i].isSkinnedMesh) continue;
    const src=srcNodes[i], dst=dstNodes[i];
    const bones=src.skeleton.bones.map(b=>dstNodes[srcNodes.indexOf(b)]);
    dst.bind(new THREE.Skeleton(bones, src.skeleton.boneInverses), src.bindMatrix);
    dst.frustumCulled=false;
  }
  return clone;
}
function dress(mesh,player,order){
  const src=mesh.material, list=Array.isArray(src)?src:[src];
  const out=list.map(m=>{
    const c=m.clone(); c.userData.own=1;
    if(c.map){ c.map.encoding=THREE.LinearEncoding; }
    const hair=/opacity/i.test(c.name||'');
    if(hair){ c.transparent=true; c.alphaTest=.38; c.side=THREE.DoubleSide; c.depthWrite=true; }
    if(player){ c.transparent=true; c.opacity=1; }
    c.needsUpdate=true; return c;
  });
  mesh.material=Array.isArray(src)?out:out[0];
  mesh.frustumCulled=false; mesh.castShadow=false;
  if(order) mesh.renderOrder=order;
}
function storeRest(J){
  J.rest=[];
  J.model.traverse(o=>{ if(o.isBone){ o.userData.rq=o.quaternion.clone(); o.userData.rp=o.position.clone(); J.rest.push(o); } });
}
function resetSkin(J){
  J.fig.rotation.set(0,0,0); J.fig.position.set(0,0,0);
  for(const b of J.rest){ b.quaternion.copy(b.userData.rq); b.position.copy(b.userData.rp); }
  if(J.skates) for(const s of J.skates) s.visible=false;
  if(J.stick) J.stick.visible=false;
  J.fig.updateWorldMatrix(true,true);
}
function worldOf(o){ const p=new THREE.Vector3(); o.getWorldPosition(p); return p; }
function figWorld(fig,x,y,z){ const p=new THREE.Vector3(x,y,z); fig.localToWorld(p); return p; }
function aimChild(bone,child,targetW){
  bone.updateWorldMatrix(true,false); child.updateWorldMatrix(true,false);
  const bp=worldOf(bone), cp=worldOf(child);
  const cur=cp.sub(bp), want=targetW.clone().sub(bp);
  if(cur.lengthSq()<1e-10||want.lengthSq()<1e-10) return;
  cur.normalize(); want.normalize();
  const q=new THREE.Quaternion().setFromUnitVectors(cur,want);
  const wq=new THREE.Quaternion(); bone.getWorldQuaternion(wq);
  const nq=q.multiply(wq);
  const pq=new THREE.Quaternion(); if(bone.parent) bone.parent.getWorldQuaternion(pq);
  bone.quaternion.copy(pq.invert().multiply(nq));
  bone.updateMatrixWorld(true);
}
function ik2(upper,lower,end,targetW,poleW){
  upper.updateWorldMatrix(true,true);
  const S=worldOf(upper), E=worldOf(lower), H=worldOf(end);
  const L1=S.distanceTo(E), L2=E.distanceTo(H);
  const toT=targetW.clone().sub(S); let dist=toT.length();
  const max=(L1+L2)*.995, min=Math.abs(L1-L2)+.02;
  if(dist>max) toT.multiplyScalar(max/dist); else if(dist<min) toT.multiplyScalar(min/(dist||1e-4));
  dist=toT.length(); const dir=toT.clone().normalize();
  const poleDir=poleW.clone().sub(S);
  let axis=new THREE.Vector3().crossVectors(dir,poleDir); if(axis.lengthSq()<1e-8) axis.set(1,0,0); axis.normalize();
  const bendDir=new THREE.Vector3().crossVectors(axis,dir).normalize();
  const cosA=clamp((L1*L1+dist*dist-L2*L2)/(2*L1*dist),-1,1), ang=Math.acos(cosA);
  const E2=S.clone().addScaledVector(dir,Math.cos(ang)*L1).addScaledVector(bendDir,Math.sin(ang)*L1);
  aimChild(upper,lower,E2);
  aimChild(lower,end,S.clone().add(toT));
}
function addWorldRot(bone,axis,ang){
  if(!bone||!ang) return;
  const q=new THREE.Quaternion().setFromAxisAngle(axis.clone().normalize(),ang);
  const wq=new THREE.Quaternion(); bone.getWorldQuaternion(wq);
  const pq=new THREE.Quaternion(); if(bone.parent) bone.parent.getWorldQuaternion(pq);
  bone.quaternion.copy(pq.invert().multiply(q.multiply(wq)));
  bone.updateMatrixWorld(true);
}
function figAxis(fig,x,y,z){ const q=new THREE.Quaternion(); fig.getWorldQuaternion(q); return new THREE.Vector3(x,y,z).applyQuaternion(q); }
function levelFoot(J,side,toe){
  const foot=side==='L'?J.ankleL:J.ankleR;
  const axis=figAxis(J.fig,1,0,0);
  addWorldRot(foot,axis,toe||0);
}
function legToSkin(J,side,x,y,z,toe,pole){
  const hip=side==='L'?J.hipL:J.hipR, knee=side==='L'?J.kneeL:J.kneeR, ankle=side==='L'?J.ankleL:J.ankleR;
  const target=figWorld(J.fig,x,y,z);
  const p=pole||[x+(side==='L'?-.08:.08), y+.25, z-.45];
  ik2(hip,knee,ankle,target,figWorld(J.fig,p[0],p[1],p[2]));
  levelFoot(J,side,toe);
}
function rootToFig(J,x,y,z){
  const root=J.root||J.fig.parent||J.fig;
  root.updateWorldMatrix(true,false); J.fig.updateWorldMatrix(true,false);
  const w=new THREE.Vector3(x,y,z); root.localToWorld(w); return J.fig.worldToLocal(w);
}
function armRoot(J,side,x,y,z,pole){
  const t=rootToFig(J,x,y,z), p=pole?rootToFig(J,pole[0],pole[1],pole[2]):null;
  armToSkin(J,side,t.x,t.y,t.z,p&&[p.x,p.y,p.z]);
}
function legRoot(J,side,x,y,z,toe,pole){
  const t=rootToFig(J,x,y,z), p=pole?rootToFig(J,pole[0],pole[1],pole[2]):null;
  legToSkin(J,side,t.x,t.y,t.z,toe,p&&[p.x,p.y,p.z]);
}
function armToSkin(J,side,x,y,z,pole){
  const sh=side==='L'?J.shL:J.shR, el=side==='L'?J.elL:J.elR, hand=side==='L'?J.handL:J.handR;
  const target=figWorld(J.fig,x,y,z);
  const p=pole||[x+(side==='L'?-.35:.35), y-.15, z+.25];
  ik2(sh,el,hand,target,figWorld(J.fig,p[0],p[1],p[2]));
}
function placeWrist(J){
  if(!J.wrR||!J.handR||!J.finR) return;
  J.handR.updateWorldMatrix(true,false); J.finR.updateWorldMatrix(true,false);
  const hp=worldOf(J.handR), fp=worldOf(J.finR);
  const dir=fp.sub(hp); if(dir.lengthSq()<1e-8) return;
  dir.normalize();
  const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,-1,0),dir);
  const pq=new THREE.Quaternion(); J.handR.getWorldQuaternion(pq);
  J.wrR.quaternion.copy(pq.invert().multiply(q));
  J.wrR.position.set(0,0,0);
}
function mk(J){ return (J.met&&J.met.h||MODEL_H)/MODEL_H; }
function ank(J){ return J.met&&J.met.ankle!=null?J.met.ankle:ANKLE0; }
function hangArms(J){
  const k=mk(J);
  armToSkin(J,'L',-.20*k,.88*k,-.05*k,[-.42*k,1.04*k,.12*k]);
  armToSkin(J,'R',.20*k,.88*k,-.05*k,[.42*k,1.04*k,.12*k]);
}
function walkArms(J,ph,amp,run){
  const k=mk(J), a=Math.min(1,(amp||0)/.35), fwd=Math.cos(ph||0), r=run||0;
  const swing=(.17+.07*r)*a, y=(.90+.10*r)*k, out=(.25+.01*r)*k;
  const yL=y+(.04*r)*Math.max(0,-fwd)*k, yR=y+(.04*r)*Math.max(0,fwd)*k;
  armToSkin(J,'L',-out, yL, (.02+swing*fwd)*k, [-.27*k,(1.02+.06*r)*k,(.20+.02*r)*k]);
  armToSkin(J,'R', out, yR, (.02-swing*fwd)*k, [ .27*k,(1.02+.06*r)*k,(.20+.02*r)*k]);
}
function jumpSkin(J,st){
  resetSkin(J);
  const k=mk(J), ay=ank(J), air=Math.min(1,(st.air||0)/.35);
  const pit=figAxis(J.fig,1,0,0);
  addWorldRot(J.spine2,pit,-.06-.08*air);
  J.fig.updateWorldMatrix(true,true);
  legToSkin(J,'L',-.12*k, ay+.06+.12*air, .02*k, .2);
  legToSkin(J,'R', .12*k, ay+.06+.12*air, .04*k, .18);
  armToSkin(J,'L',-.22*k,(1.28+.10*air)*k,-.20*k,[-.40*k,1.30*k,.02*k]);
  armToSkin(J,'R', .22*k,(1.28+.10*air)*k,-.20*k,[ .40*k,1.30*k,.02*k]);
  placeWrist(J);
}
function standSkin(J){ resetSkin(J); hangArms(J); placeWrist(J); }
function poseSkin(J,st){
  st=st||{}; const med=st.medium, amp=st.amp||0, run=st.run||0, ph=st.phase||0;
  if(med==='swim') return swimSkin(J,st);
  if(med==='ice') return skateSkin(J,st);
  if((st.air||0)>.02) return jumpSkin(J,st);
  if(amp<.02){ standSkin(J); return; }
  resetSkin(J);
  const stride=(.32+.26*run)*Math.min(1,amp/.35), lift=(.07+.16*run)*Math.min(1,amp/.3);
  const bob=(.012+.04*run)*Math.min(1,amp/.3);
  J.fig.position.y=Math.cos(ph*2)*bob;
  const yaw=figAxis(J.fig,0,1,0), pit=figAxis(J.fig,1,0,0);
  addWorldRot(J.pelvis,yaw,-Math.sin(ph)*(.07+.04*run));
  addWorldRot(J.spine,yaw,Math.sin(ph)*(.08+.05*run));
  addWorldRot(J.spine2,pit,-(.04+.14*run));
  addWorldRot(J.neck,pit,(.04+.14*run)*.6);
  const Lf=footStep(ph,stride,lift), Rf=footStep(ph+Math.PI,stride,lift);
  J.fig.updateWorldMatrix(true,true);
  const k=mk(J), ay=ank(J);
  legToSkin(J,'L',-.12*k,ay+Lf.y,Lf.z,Lf.toe);
  legToSkin(J,'R',.12*k,ay+Rf.y,Rf.z,Rf.toe);
  walkArms(J,ph,amp,run);
  placeWrist(J);
}
function swimSkin(J,st){
  resetSkin(J); const ph=st.phase||0, amp=Math.min(1,.35+(st.amp||0)*1.2), k=mk(J);
  J.fig.rotation.x=-1.28; J.fig.position.set(0,.02,.55);
  J.fig.updateWorldMatrix(true,true);
  const kick=Math.sin(ph*2)*.07*amp;
  legRoot(J,'L',-.11*k, .20*k+kick, .58*k, .15, [-.13*k,.34*k,.22*k]);
  legRoot(J,'R', .11*k, .20*k-kick, .58*k, .15, [ .13*k,.34*k,.22*k]);
  const stroke=(side,phase)=>{
    const sideX=side==='L'?-1:1;
    let u=phase%(Math.PI*2); if(u<0) u+=Math.PI*2; u/=Math.PI*2;
    let x,y,z,pole;
    if(u<.55){ const t=u/.55;
      x=sideX*(.15-.03*t)*k; y=(.16-.04*t)*k; z=(-.78+.98*t)*k;
      pole=[sideX*.22*k, (.28-.06*t)*k, (-.42+.55*t)*k];
    } else { const t=(u-.55)/.45, arc=Math.sin(t*Math.PI);
      x=sideX*(.16+.22*arc)*k; y=(.12+.38*arc)*k; z=(.20-.98*t)*k;
      pole=[sideX*(.28+.12*arc)*k, (.30+.22*arc)*k, (.10-.50*t)*k];
    }
    armRoot(J,side,x,y,z,pole);
  };
  stroke('L',ph); stroke('R',ph+Math.PI);
  placeWrist(J);
}
function skateSkin(J,st){
  resetSkin(J); if(J.skates) for(const s of J.skates) s.visible=true;
  const v=Math.min(1,Math.abs(st.v||0)/7), stride=Math.min(1,.15+(st.push||0)*.9+v*.5);
  const sw=Math.sin((st.phase||0)*.55), cw=Math.cos((st.phase||0)*.55);
  J.fig.position.y=-.16-.05*v;
  const pit=figAxis(J.fig,1,0,0);
  addWorldRot(J.spine2,pit,-.35-.2*v);
  J.fig.updateWorldMatrix(true,true);
  const k=mk(J), ay=ank(J);
  legToSkin(J,'L',-.14*k,ay, -.08+sw*.22*stride, .05);
  legToSkin(J,'R',.14*k,ay, -.08-sw*.22*stride, .05);
  armToSkin(J,'L',-.28*k,.95*k,-.18*k+sw*.08*stride);
  armToSkin(J,'R',.22*k,.92*k,-.22*k-sw*.06*stride);
  placeWrist(J);
  if(J.stick){ J.stick.visible=true;
    const sweep=(st.swing||0)>0?Math.sin((1-(st.swing||0)/.32)*Math.PI):0;
    J.fig.updateWorldMatrix(true,false);
    const hand=worldOf(J.wrR), blade=figWorld(J.fig,.12+sweep*.4,.02,-.85+sweep*.3);
    const dir=blade.sub(hand); if(dir.lengthSq()>1e-6){ dir.normalize();
      const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,-1,0),dir);
      const pw=new THREE.Quaternion(); J.wrR.getWorldQuaternion(pw); J.stick.quaternion.copy(pw.invert()).multiply(q); } }
}
function waveSkin(J,t,w){
  standSkin(J); w=clamp(w||0,0,1);
  const yaw=figAxis(J.fig,0,1,0);
  addWorldRot(J.spine2,yaw,Math.sin(t*.8)*.05*(1-w*.4));
  const k=mk(J);
  const x=(.28+.12*w)*k, y=(.80+.78*w)*k, z=(-.06-.04*w)*k;
  armToSkin(J,'R',x,y,z,[.55*k,1.15*k,-.05*k]);
  if(w>.2){ const hand=J.handR; addWorldRot(hand,figAxis(J.fig,0,0,1),Math.sin((t||0)*7)*.55*w); }
  placeWrist(J);
}
function golfSkin(J,phi){
  resetSkin(J); phi=phi||0;
  const back=Math.max(0,-phi), thru=Math.max(0,phi);
  const pit=figAxis(J.fig,1,0,0), yaw=figAxis(J.fig,0,1,0);
  addWorldRot(J.pelvis,yaw,-phi*.22); addWorldRot(J.pelvis,pit,-.08);
  addWorldRot(J.spine,pit,-.18); addWorldRot(J.spine2,pit,-.28); addWorldRot(J.spine2,yaw,-phi*.45);
  addWorldRot(J.neck,pit,.32); addWorldRot(J.head,yaw,phi*.25);
  J.fig.updateWorldMatrix(true,true);
  const k=mk(J), ay=ank(J);
  legToSkin(J,'L',-.14*k,ay,-.02,.08);
  legToSkin(J,'R',.14*k,ay,.02,.06);
  const gy=Math.min(1.62*k,(.86+back*.40+thru*.42)*k), gz=(-.36+back*.22-thru*.06)*k, gx=(.03+back*.14-thru*.18)*k;
  armToSkin(J,'L',gx-.035,gy+.03,gz,[gx-.28,gy-.28,gz+.08]);
  armToSkin(J,'R',gx,gy,gz,[gx+.22,gy-.32,gz+.10]);
  placeWrist(J);
}
function bowlSkin(J,o){
  resetSkin(J); o=o||{};
  const hip=o.hip!=null?o.hip:.93, lean=o.lean||0;
  J.fig.position.y=hip-.93;
  const pit=figAxis(J.fig,1,0,0);
  addWorldRot(J.spine,pit,-lean*.35); addWorldRot(J.spine2,pit,-lean); addWorldRot(J.neck,pit,lean*.35);
  J.fig.updateWorldMatrix(true,true);
  const plant=(ft,side)=>{ const y=(ft&&ft[1])||0; legToSkin(J,side,(ft&&ft[0])||0,ank(J)+y,-((ft&&ft[2])||0), y>.03?.3:.04); };
  plant(o.lf,'L'); plant(o.rf,'R');
  const th=o.swing||0, bend=o.bend||0, k=1-bend*.55;
  const f1=.08+Math.sin(th*k)*UARM, f2=f1+Math.sin(th+bend*.85)*FARM;
  const y1=hip+.52-Math.cos(th*k)*UARM, y2=y1-Math.cos(th+bend*.85)*FARM;
  const bal=o.bal||0;
  armToSkin(J,'R',.08,y2,-f2);
  armToSkin(J,'L',-.28-.18*bal, hip+.15+bal*.2, -.12-(1-bal)*.12);
  placeWrist(J);
  J.fig.updateWorldMatrix(true,true);
  const hand=worldOf(J.handR); J.root.worldToLocal(hand);
  return [hand.x,hand.y,-hand.z];
}

function addGear(J,player){
  const M=player?playerMats():{skate:lambert(0x1a1c20,1),steel:lambert(0xc9ced4,1),wood:lambert(0x8a6a3d,1),tape:lambert(0x15171a,1)};
  J.skates=[];
  for(const foot of [J.ankleL,J.ankleR]){
    const sk=new THREE.Group(); sk.visible=false; foot.add(sk); J.skates.push(sk);
    const cuff=box(.11,.12,.14,M.skate); cuff.position.set(0,.02,.04); sk.add(cuff);
    const hold=box(.028,.06,.24,M.skate); hold.position.set(0,-.06,.08); sk.add(hold);
    const bl=box(.01,.022,.32,M.steel); bl.position.set(0,-.10,.08); sk.add(bl);
  }
  J.wrR=new THREE.Group(); J.handR.add(J.wrR);
  J.stick=new THREE.Group(); J.stick.visible=false; J.wrR.add(J.stick);
  const shaft=boneMesh(.012,.012,1.35,M.wood,6); shaft.position.y=-.7; J.stick.add(shaft);
  const blade=box(.02,.045,.28,M.tape); blade.position.set(0,-1.4,-.08); blade.rotation.x=-.5; J.stick.add(blade);
  placeWrist(J);
}
function buildSkin(spec,opt,src,met){
  opt=opt||{}; spec=sanitize(spec); met=met||MALE;
  const fig=new THREE.Group(); fig.name='personFig';
  const orient=new THREE.Group(); orient.rotation.y=Math.PI; fig.add(orient);
  const model=cloneSkinned(src);
  orient.add(model);
  model.traverse(o=>{ if(o.isMesh) dress(o,!!opt.player,opt.order); });
  const s=spec.height/met.h, b=spec.build||1;
  fig.scale.set(b*s,s,b*s);
  const bones=findBones(model);
  const J=Object.assign({fig,model,orient,skinned:true,root:null,spec,met},bones);
  storeRest(J);
  if(opt.gear) addGear(J,!!opt.player);
  else { J.wrR=new THREE.Group(); if(J.handR) J.handR.add(J.wrR); placeWrist(J); }
  fig.userData=J;
  standSkin(J);
  return fig;
}

function stand(J){ resetProc(J); J.kneeL.rotation.x=J.kneeR.rotation.x=-.06; J.hipL.rotation.x=J.hipR.rotation.x=.04; J.ankleL.rotation.x=J.ankleR.rotation.x=.02; }
function poseProc(root,st){
  const J=root.userData; if(!J||!J.fig) return;
  st=st||{}; const med=st.medium, amp=st.amp||0, run=st.run||0, ph=st.phase||0;
  if(med==='swim') return swimProc(J,st);
  if(med==='ice') return skateProc(J,st);
  if((st.air||0)>.02){ resetProc(J); J.kneeL.rotation.x=J.kneeR.rotation.x=-.7; J.hipL.rotation.x=J.hipR.rotation.x=.35; J.shL.rotation.x=J.shR.rotation.x=-1.15; J.elL.rotation.x=J.elR.rotation.x=.55; return; }
  if(amp<.02){ stand(J); return; }
  resetProc(J);
  const stride=(.32+.26*run)*Math.min(1,amp/.35), lift=(.07+.16*run)*Math.min(1,amp/.3);
  const bob=(.012+.04*run)*Math.min(1,amp/.3);
  J.pelvis.position.y=HIP+Math.cos(ph*2)*bob;
  J.pelvis.rotation.y=-Math.sin(ph)*(.07+.04*run);
  J.pelvis.rotation.z=Math.cos(ph)*.04;
  J.spine.rotation.y=Math.sin(ph)*(.1+.06*run);
  J.chest.rotation.x=-(.04+.16*run);
  J.chest.rotation.y=Math.sin(ph)*.05;
  J.neck.rotation.x=-J.chest.rotation.x*.7;
  J.neck.rotation.y=-J.spine.rotation.y*.55;
  J.head.rotation.y=-J.pelvis.rotation.y*.35;
  const Lf=footStep(ph,stride,lift), Rf=footStep(ph+Math.PI,stride,lift);
  J.fig.updateWorldMatrix(true,false);
  legToProc(J,'L',toLocal(J.pelvis,J.fig,new THREE.Vector3(-HIPX,Lf.y+ANKLE,Lf.z)),Lf.toe);
  legToProc(J,'R',toLocal(J.pelvis,J.fig,new THREE.Vector3(HIPX,Rf.y+ANKLE,Rf.z)),Rf.toe);
  const fwd=Math.cos(ph), arm=(.40+.28*run)*Math.min(1,amp/.3);
  J.shL.rotation.x=fwd*arm; J.shR.rotation.x=-fwd*arm;
  J.shL.rotation.z=-.04; J.shR.rotation.z=.04;
  const el=.18+run*.28;
  J.elL.rotation.x=el+Math.max(0,fwd)*.08*run; J.elR.rotation.x=el+Math.max(0,-fwd)*.08*run;
  J.wrL.rotation.x=.08; J.wrR.rotation.x=.08;
  curl(J,.35+run*.2);
}
function swimProc(J,st){
  resetProc(J); const ph=st.phase||0, k=Math.min(1,.35+(st.amp||0)*1.2);
  J.fig.rotation.x=-1.28; J.fig.position.set(0,.02,.55);
  J.chest.rotation.x=.08;
  const crawl=(p)=>{ let u=p%(Math.PI*2); if(u<0) u+=Math.PI*2; return u; };
  const arm=(sh,el,p)=>{ const u=crawl(p)/(Math.PI*2); if(u<.55){ const t=u/.55; sh.rotation.x=-1.35+t*2.2; sh.rotation.z=sh===J.shL?.12:-.12; el.rotation.x=.2+t*.45; } else { const t=(u-.55)/.45; sh.rotation.x=.85-t*2.2; sh.rotation.z=sh===J.shL?.7:-.7; el.rotation.x=1.15-.5*t; } };
  arm(J.shL,J.elL,ph); arm(J.shR,J.elR,ph+Math.PI);
  J.wrL.rotation.x=.4; J.wrR.rotation.x=.4;
  J.hipL.rotation.x=Math.sin(ph*2)*.35*k; J.hipR.rotation.x=-Math.sin(ph*2)*.35*k;
  J.kneeL.rotation.x=J.kneeR.rotation.x=-.15;
  J.ankleL.rotation.x=-.6; J.ankleR.rotation.x=-.6;
  curl(J,.5);
}
function skateProc(J,st){
  resetProc(J); if(J.skates){ J.shoeL.visible=J.shoeR.visible=false; for(const s of J.skates) s.visible=true; }
  const v=Math.min(1,Math.abs(st.v||0)/7), stride=Math.min(1,.15+(st.push||0)*.9+v*.5);
  const sw=Math.sin((st.phase||0)*.55), cw=Math.cos((st.phase||0)*.55);
  J.pelvis.position.y=HIP-.16-.05*v;
  J.hipL.rotation.x=-.15+sw*.4*stride; J.hipR.rotation.x=-.15-sw*.4*stride;
  J.kneeL.rotation.x=-.7-.25*v-.35*Math.max(0,cw)*stride; J.kneeR.rotation.x=-.7-.25*v-.35*Math.max(0,-cw)*stride;
  J.hipL.rotation.z=.08+Math.max(0,-sw)*.35*stride; J.hipR.rotation.z=-.08-Math.max(0,sw)*.35*stride;
  J.ankleL.rotation.x=-(J.hipL.rotation.x+J.kneeL.rotation.x)+.15;
  J.ankleR.rotation.x=-(J.hipR.rotation.x+J.kneeR.rotation.x)+.15;
  J.chest.rotation.x=(st.v||0)<-.4?-.08:-.35-.25*v;
  J.neck.rotation.x=-J.chest.rotation.x*.5;
  J.shL.rotation.x=-.55+sw*.25*stride; J.shR.rotation.x=-.85-sw*.15*stride;
  J.elL.rotation.x=1.0; J.elR.rotation.x=.85; curl(J,.55);
  if(J.stick){ J.stick.visible=true;
    const sweep=(st.swing||0)>0?Math.sin((1-(st.swing||0)/.32)*Math.PI):0;
    J.chest.rotation.y=-sweep*.7; J.shR.rotation.x-=sweep*.6;
    J.fig.updateWorldMatrix(true,false);
    const hand=new THREE.Vector3(), blade=new THREE.Vector3(.12+sweep*.4,.02,-.85+sweep*.3);
    J.wrR.getWorldPosition(hand); J.fig.localToWorld(blade);
    const dir=blade.sub(hand); if(dir.lengthSq()>1e-6){ dir.normalize();
      const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,-1,0),dir);
      const pw=new THREE.Quaternion(); J.wrR.getWorldQuaternion(pw); J.stick.quaternion.copy(pw.invert()).multiply(q); } }
}
function waveProc(root,t,w){
  const J=root.userData; if(!J) return; stand(J); w=clamp(w||0,0,1);
  J.chest.rotation.y=Math.sin(t*.8)*.05*(1-w*.4);
  J.neck.rotation.y=-J.chest.rotation.y;
  J.shR.rotation.x=.3*w; J.shR.rotation.z=2.05*w;
  J.elR.rotation.x=.3+1.25*w; J.wrR.rotation.z=Math.sin((t||0)*7)*.7*w; J.wrR.rotation.x=.15*w;
  J.shL.rotation.x=.05; curl(J,.3+.2*w);
}
function golfProc(root,phi){
  const J=root.userData; if(!J) return; resetProc(J); phi=phi||0;
  const back=Math.max(0,-phi), thru=Math.max(0,phi);
  J.pelvis.rotation.y=-phi*.24; J.pelvis.rotation.x=-.1;
  J.spine.rotation.x=-.22; J.chest.rotation.x=-.42; J.chest.rotation.y=-phi*.55;
  J.neck.rotation.x=.4; J.neck.rotation.y=phi*.4; J.head.rotation.x=.06;
  J.hipL.rotation.set(.22,0,.08); J.hipR.rotation.set(.24,0,-.06);
  J.kneeL.rotation.x=-.48; J.kneeR.rotation.x=-.46;
  J.ankleL.rotation.x=.26; J.ankleR.rotation.x=.2;
  const gy=.78+back*.42+thru*.5, gz=-.38+back*.7+thru*.15, gx=.02+back*.12-thru*.28;
  J.fig.updateWorldMatrix(true,false);
  const grip=toLocal(J.chest,J.fig,new THREE.Vector3(gx,gy,gz));
  armToProc(J.shL,J.elL,J.wrL,grip.clone().add(new THREE.Vector3(-.04,.05,.02)));
  armToProc(J.shR,J.elR,J.wrR,grip);
  curl(J,1.05);
}
function bowlProc(root,o){
  const J=root.userData; if(!J) return [0,1,0]; o=o||{};
  resetProc(J);
  const hip=o.hip!=null?o.hip:HIP, lean=o.lean||0;
  J.pelvis.position.y=hip; J.spine.rotation.x=-lean*.3; J.chest.rotation.x=-lean; J.neck.rotation.x=lean*.4;
  const plant=(ft,side)=>{ const y=(ft&&ft[1])||0; J.fig.updateWorldMatrix(true,false);
    legToProc(J,side,toLocal(J.pelvis,J.fig,new THREE.Vector3((ft&&ft[0])||0,y+ANKLE,-((ft&&ft[2])||0))), y>.03?.3:.04); };
  plant(o.lf,'L'); plant(o.rf,'R');
  const th=o.swing||0, bend=o.bend||0, k=1-bend*.55;
  const f1=.08+Math.sin(th*k)*UARM, f2=f1+Math.sin(th+bend*.85)*FARM;
  const y1=hip+.52-Math.cos(th*k)*UARM, y2=y1-Math.cos(th+bend*.85)*FARM;
  const bal=o.bal||0;
  J.fig.updateWorldMatrix(true,false);
  armToProc(J.shR,J.elR,J.wrR,toLocal(J.chest,J.fig,new THREE.Vector3(SHOX*.35,y2,-f2)));
  armToProc(J.shL,J.elL,J.wrL,toLocal(J.chest,J.fig,new THREE.Vector3(-SHOX-.22*bal, hip+.2+bal*.25, -.12-(1-bal)*.15)));
  curl(J,.85);
  J.fig.updateWorldMatrix(true,true);
  const hand=new THREE.Vector3(0,-.05,-.03); J.wrR.localToWorld(hand); root.worldToLocal(hand);
  return [hand.x,hand.y,-hand.z];
}

function pose(root,st){
  const J=root.userData; if(!J||!J.fig) return;
  J.last={kind:'pose',st:st||{}};
  if(J.waiting) return;
  if(J.skinned) return poseSkin(J,st);
  return poseProc(root,st);
}
function wave(root,t,w){
  const J=root.userData; if(!J||!J.fig) return;
  J.last={kind:'wave',t,w};
  if(J.waiting) return;
  if(J.skinned) return waveSkin(J,t,w);
  return waveProc(root,t,w);
}
function golf(root,phi){
  const J=root.userData; if(!J||!J.fig) return;
  J.last={kind:'golf',phi};
  if(J.waiting) return;
  if(J.skinned) return golfSkin(J,phi);
  return golfProc(root,phi);
}
function bowl(root,o){
  const J=root.userData; if(!J||!J.fig) return [0,1,0];
  J.last={kind:'bowl',o:o||{}};
  if(J.waiting) return [0,1,0];
  if(J.skinned) return bowlSkin(J,o);
  return bowlProc(root,o);
}
function replay(root){
  const L=root.userData&&root.userData.last; if(!L){ pose(root,{amp:0}); return; }
  if(L.kind==='wave') wave(root,L.t,L.w);
  else if(L.kind==='golf') golf(root,L.phi);
  else if(L.kind==='bowl') bowl(root,L.o);
  else pose(root,L.st);
}

let playerRoot=null;
function dropFig(root){
  const fig=root.userData&&root.userData.fig; if(!fig) return; root.remove(fig);
  fig.traverse(o=>{
    if(o.geometry&&!o.isSkinnedMesh) o.geometry.dispose();
    if(o.material){ const ms=Array.isArray(o.material)?o.material:[o.material]; for(const m of ms) if(m.userData&&m.userData.own) m.dispose(); }
  });
}
function pickSrc(spec){
  if(spec.model==='female'){
    if(SRC_F) return {src:SRC_F, met:FEMALE};
    if(!FAILED_F) return {wait:true};
    if(SRC&&!FAILED) return {src:SRC, met:MALE};
    return null;
  }
  if(SRC&&!FAILED) return {src:SRC, met:MALE};
  return null;
}
function mount(root,spec,opt){
  spec=sanitize(spec); opt=opt||{};
  const last=root.userData&&root.userData.last;
  dropFig(root);
  const pick=pickSrc(spec);
  let fig;
  if(pick&&pick.wait){ fig=new THREE.Group(); fig.name='personFig'; fig.userData={fig,skinned:false,waiting:true,spec}; }
  else fig=pick?buildSkin(spec,opt,pick.src,pick.met):buildFig(spec,opt);
  root.add(fig);
  const J=fig.userData; J.root=root; J.spec=spec; J.opt=opt; root.userData=J; J.last=last;
  J.gender=(pick&&pick.met)?pick.met.key:(spec.model==='female'?'female':'male');
  if(live.indexOf(root)<0) live.push(root);
  if(J.waiting) return root;
  if(J.skinned) replay(root); else resetProc(J);
  return root;
}
function build(spec,opt){ return mount(new THREE.Group(),spec,opt); }
function attach(root){ playerRoot=root; return mount(root,LOOK,{player:true,gear:true}); }

const listeners=[];
function emit(geo){ for(const fn of listeners){ try{ fn(LOOK,geo); }catch(e){ console.warn('people',e); } } }
function remountAll(){
  for(const root of live.slice()){
    const J=root.userData; if(!J) continue;
    const spec=root===playerRoot?LOOK:(J.spec||LOOK);
    const opt=J.opt||{};
    const vis=root.visible, sc=root.scale.clone(), pos=root.position.clone(), rot=root.rotation.clone();
    mount(root,spec,opt);
    root.visible=vis; root.scale.copy(sc); root.position.copy(pos); root.rotation.copy(rot);
  }
}
function setLook(partial){
  const next=sanitize(Object.assign({},LOOK,partial||{}));
  const geo=next.height!==LOOK.height||next.build!==LOOK.build;
  LOOK=next; save(); playerMats();
  if(geo&&playerRoot){ const vis=playerRoot.visible, sc=playerRoot.scale.clone(), pos=playerRoot.position.clone(), rot=playerRoot.rotation.clone();
    mount(playerRoot,LOOK,{player:true,gear:true}); playerRoot.visible=vis; playerRoot.scale.copy(sc); playerRoot.position.copy(pos); playerRoot.rotation.copy(rot); }
  emit(geo); return LOOK;
}

function loaderReady(){
  if(typeof THREE.GLTFLoader==='function') return Promise.resolve();
  if(window.gltfReady) return gltfReady();
  return new Promise((res,rej)=>{ const s=document.createElement('script'); s.src='js/lib/GLTFLoader.js?v=1';
    s.onload=()=>typeof THREE.GLTFLoader==='function'?res():rej(new Error('GLTFLoader')); s.onerror=rej; document.head.appendChild(s); });
}
function prepSource(scene){
  scene.traverse(o=>{ if(o.isMesh){ o.frustumCulled=false; const ms=Array.isArray(o.material)?o.material:[o.material];
    for(const m of ms){ if(m.map) m.map.encoding=THREE.LinearEncoding; if(/opacity/i.test(m.name||'')){ m.transparent=true; m.alphaTest=.38; m.side=THREE.DoubleSide; } } } });
  scene.updateMatrixWorld(true);
  return scene;
}
function loadOne(url){
  return loaderReady().then(()=>new Promise((res,rej)=>{
    const go=window.loadGLB||((u,done,fail)=>new THREE.GLTFLoader().load(u,done,undefined,fail));
    go(url,gl=>res(prepSource(gl.scene)),rej);
  }));
}
function startLoad(){
  if(LOAD) return LOAD;
  const male=loadOne(MALE.url).then(sc=>{ SRC=sc; remountAll(); emit(true); }).catch(e=>{ FAILED=true; console.warn('person model',e); remountAll(); });
  const female=loadOne(FEMALE.url).then(sc=>{ SRC_F=sc; remountAll(); emit(true); }).catch(e=>{ FAILED_F=true; console.warn('greeter model',e); remountAll(); });
  LOAD=Promise.all([male,female]);
  return LOAD;
}
startLoad();

/* ---------- ⚙️ View → Appearance ---------- */
const panel=document.createElement('div');
panel.style.cssText='position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:60;display:none;width:min(94vw,380px);max-height:min(86vh,640px);overflow:auto;box-sizing:border-box;background:rgba(15,23,42,.97);color:#f8fafc;border-radius:14px;padding:12px 12px 16px;font:14px system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.5)';
document.body.appendChild(panel);
for(const t of ['pointerdown','click','touchstart','wheel']) panel.addEventListener(t,e=>e.stopPropagation(),{passive:true});
function feetIn(m){ const inches=Math.round(m*39.3701), ft=Math.floor(inches/12), inn=inches%12; return ft+'′'+inn+'″'; }
function drawPanel(){
  panel.textContent='';
  const h=document.createElement('div'); h.style.cssText='font-weight:700;font-size:16px;margin-bottom:8px'; h.textContent='Person'; panel.appendChild(h);
  const note=document.createElement('div'); note.style.cssText='opacity:.8;margin-bottom:8px'; note.textContent='The same person walks, golfs and bowls. Height and build are saved on this device. The shirt, jeans and shoes are part of this person.'; panel.appendChild(note);
  const lab=(t)=>{ const e=document.createElement('div'); e.style.cssText='font-weight:600;margin-top:4px'; e.textContent=t; panel.appendChild(e); };
  const step=(title,key,d,min,max,text)=>{ lab(title); const row=document.createElement('div'); row.style.cssText='display:flex;align-items:center;gap:8px;margin:4px 0 10px';
    const mk=(s,dd)=>{ const b=document.createElement('button'); b.type='button'; b.textContent=s; b.style.cssText='width:40px;height:36px;border:0;border-radius:9px;background:rgba(255,255,255,.14);color:#fff;font:700 18px system-ui;cursor:pointer';
      b.addEventListener('click',()=>{ setLook({[key]:clamp(+(LOOK[key]+dd).toFixed(3),min,max)}); drawPanel(); }); return b; };
    const n=document.createElement('b'); n.textContent=text(); n.style.cssText='min-width:72px;text-align:center';
    row.append(mk('−',-d),n,mk('+',d)); panel.appendChild(row); };
  step('Height', 'height', .02, 1.52, 1.98, ()=>feetIn(LOOK.height)+'  ·  '+LOOK.height.toFixed(2)+' m');
  step('Build', 'build', .06, .84, 1.16, ()=>LOOK.build<.94?'Slim':LOOK.build>1.06?'Broad':'Average');
  const resetB=document.createElement('button'); resetB.type='button'; resetB.textContent='Reset'; resetB.style.cssText='margin-top:4px;padding:8px 12px;border:0;border-radius:9px;background:rgba(255,255,255,.12);color:#fff;font:600 14px system-ui;cursor:pointer';
  resetB.addEventListener('click',()=>{ setLook(DEFAULT); drawPanel(); });
  const close=document.createElement('button'); close.type='button'; close.textContent='Done'; close.style.cssText='margin:4px 0 0 8px;padding:8px 14px;border:0;border-radius:9px;background:#e7eef8;color:#102033;font:700 14px system-ui;cursor:pointer';
  close.addEventListener('click',()=>{ panel.style.display='none'; });
  panel.append(resetB,close);
}
function openPanel(){ drawPanel(); panel.style.display='block'; }
const personBtn=document.getElementById('personBtn');
if(personBtn) personBtn.addEventListener('click',e=>{ e.stopPropagation(); openPanel(); });

function eye(){ return 1.65*(LOOK.height/MODEL_H); }
/* First-person arms for basketball and darts: the same character, head hidden, hands driven to the eye-frame targets. */
function fingerBones(model,side){
  const out=[], pre='Bip01_'+side+'_Finger', pre2=pre.replace(/_/g,' ');
  if(model) model.traverse(o=>{ if(o.isBone&&(o.name.indexOf(pre)===0||o.name.indexOf(pre2)===0)) out.push(o); });
  return out;
}
function curlFingers(bones,amount){
  for(const b of bones){ if(!b.userData.rq) b.userData.rq=b.quaternion.clone(); b.quaternion.copy(b.userData.rq); b.rotateX(amount||0); }
}
/* Basketball grip: fingers spread and curled toward the palm. The two hands bend opposite ways.
   The model already has three joints on every finger and the thumb, so those joints do the wrapping. */
function gripFingers(model,side,curl,spread,only){
  const bones=fingerBones(model,side), bend=side==='R'?1:-1, fan=side==='R'?1:-1; /* curl toward the ball, not away from it */
  const open={1:.42, 2:.12, 3:-.22, 4:-.5};
  const curls=typeof curl==='number'?null:curl, base=typeof curl==='number'?curl:0;
  for(const b of bones){
    if(!b.userData.rq) b.userData.rq=b.quaternion.clone();
    const m=/Finger(\d)(\d*)$/.exec(b.name.replace(/ /g,'_')); if(!m) continue;
    const f=+m[1], joint=m[2]===''?0:+m[2];
    if(only!=null&&f!==only) continue;
    b.quaternion.copy(b.userData.rq);
    const c=curls&&curls[f]!=null?curls[f]:base;
    if(f===0){ /* thumb opens to the side and rests on its edge, not folded across the palm */
      b.rotateZ(fan*(joint? .12: .48)*spread); b.rotateY(bend*(joint? .22: .12)*Math.max(c,.2)); }
    else {
      if(joint===0) b.rotateZ(fan*(open[f]||0)*spread);
      b.rotateY(bend*(joint===0? .42: joint===1? .62: .38)*c);
    }
  }
}
/* Hand skin, so a held ball can be treated as a solid. */
const _skinV=new THREE.Vector3();
function handCache(model,side){
  if(!model) return null;
  const key='hv'+side; if(model.userData[key]) return model.userData[key];
  let mesh=null;
  model.traverse(o=>{ if(!mesh&&o.isSkinnedMesh&&/opacity_1/.test(o.name||'')) mesh=o; });
  if(!mesh) model.traverse(o=>{ if(!mesh&&o.isSkinnedMesh) mesh=o; });
  if(!mesh||!mesh.skeleton) return null;
  const bones=mesh.skeleton.bones, hand=new Set(), fingerOf={};
  bones.forEach((b,i)=>{
    const n=(b.name||'').replace(/ /g,'_');
    if(n==='Bip01_'+side+'_Hand'||n.indexOf('Bip01_'+side+'_Finger')===0){
      hand.add(i); const m=/Finger(\d)/.exec(n); fingerOf[i]=m?+m[1]:-1;
    }
  });
  const si=mesh.geometry.attributes.skinIndex, sw=mesh.geometry.attributes.skinWeight;
  const idx=[], fingers=[[],[],[],[],[]], palm=[], n=mesh.geometry.attributes.position.count;
  for(let i=0;i<n;i++){
    let w=0, best=-1, bw=0;
    for(let k=0;k<4;k++){
      const bi=k===0?si.getX(i):k===1?si.getY(i):k===2?si.getZ(i):si.getW(i);
      const ww=k===0?sw.getX(i):k===1?sw.getY(i):k===2?sw.getZ(i):sw.getW(i);
      if(hand.has(bi)) w+=ww;
      if(ww>bw){ bw=ww; best=bi; }
    }
    if(w<.4) continue;
    idx.push(i);
    const f=fingerOf[best];
    if(f>=0) fingers[f].push(i); else palm.push(i);
  }
  return model.userData[key]={mesh,idx,fingers,palm};
}
function skinClosest(cache,list,group,center){
  if(!cache||!list||!list.length) return {d:1e9,p:[0,0,0]};
  const mesh=cache.mesh; mesh.updateWorldMatrix(true,true);
  for(let i=0;i<mesh.skeleton.bones.length;i++) mesh.skeleton.bones[i].updateWorldMatrix(true,false);
  mesh.skeleton.update();
  group.updateWorldMatrix(true,false);
  const pos=mesh.geometry.attributes.position; let minD=1e9, px=0, py=0, pz=0;
  for(let n=0;n<list.length;n++){
    const i=list[n]; _skinV.fromBufferAttribute(pos,i); mesh.boneTransform(i,_skinV);
    mesh.localToWorld(_skinV); group.worldToLocal(_skinV);
    const d=Math.hypot(_skinV.x-center[0],_skinV.y-center[1],_skinV.z-center[2]);
    if(d<minD){ minD=d; px=_skinV.x; py=_skinV.y; pz=_skinV.z; }
  }
  return {d:minD,p:[px,py,pz]};
}
/* Pull each fingertip onto the ball. center is in the eye frame. */
function cupFingers(model,side,center,radius,group){
  if(!model||!center||!group) return;
  const target=new THREE.Vector3(center[0],center[1],center[2]); group.updateWorldMatrix(true,false); group.localToWorld(target);
  const want=radius+.01, curls={0:.35,1:.2,2:.2,3:.2,4:.2};
  const tipOf=f=>{ let tip=null; const name='Bip01_'+side+'_Finger'+f+'2';
    model.traverse(o=>{ if(o.isBone&&o.name.replace(/ /g,'_')===name) tip=o; }); return tip; };
  for(let f=1;f<=4;f++){
    const tip=tipOf(f); if(!tip) continue;
    let lo=0, hi=1.55;
    for(let i=0;i<8;i++){
      const mid=(lo+hi)/2; curls[f]=mid; gripFingers(model,side,curls,1.45,f);
      tip.updateWorldMatrix(true,false);
      const p=new THREE.Vector3(); tip.getWorldPosition(p);
      if(p.distanceTo(target)>want) lo=mid; else hi=mid;
    }
    curls[f]=(lo+hi)/2; gripFingers(model,side,curls,1.45,f);
  }
  gripFingers(model,side,curls,1.45,0);
  /* the thumb joint already pivots; turn it until the tip sits on the ball */
  let base=null, tip=null;
  model.traverse(o=>{ if(!o.isBone) return; const n=o.name.replace(/ /g,'_');
    if(n==='Bip01_'+side+'_Finger0') base=o; if(n==='Bip01_'+side+'_Finger02') tip=o; });
  if(base&&tip){ const q=base.quaternion.clone(); let best=1e9, bestA=0;
    for(let a=-1.3;a<=1.301;a+=.1){ base.quaternion.copy(q); base.rotateZ(a);
      tip.updateWorldMatrix(true,false); const p=new THREE.Vector3(); tip.getWorldPosition(p);
      const d=Math.abs(p.distanceTo(target)-want); if(d<best){ best=d; bestA=a; } }
    base.quaternion.copy(q); base.rotateZ(bestA); base.updateWorldMatrix(true,true);
  }
}
function fpArms(){
  const group=new THREE.Group(); group.name='fpArms';
  const rig=build(LOOK,{player:true}); group.add(rig);
  const state={L:{hide:false,curl:0},R:{hide:false,curl:0}};
  function seat(){
    const J=rig.userData; if(!J||!J.fig) return;
    if(J.skinned&&J.spec&&(J.spec.height!==LOOK.height||J.spec.build!==LOOK.build)){
      const vis=rig.visible; mount(rig,LOOK,{player:true}); rig.visible=vis;
    }
    const K=rig.userData; if(!K||!K.fig) return;
    rig.position.set(0,0,0); rig.rotation.set(0,0,0);
    group.updateWorldMatrix(true,true); rig.updateWorldMatrix(true,true);
    if(K.head){ const p=new THREE.Vector3(); K.head.getWorldPosition(p); group.worldToLocal(p); rig.position.set(-p.x,-p.y-.02,-p.z); K.head.scale.setScalar(.001); }
    else rig.position.y=-eye();
    rig.traverse(o=>{ if(!o.isMesh) return; o.frustumCulled=false; o.renderOrder=3;
      const nm=((o.name||'')+' '+(o.material&&o.material.name||'')).toLowerCase();
      if(/head|hair|opacity_2|opacity_3/.test(nm)) o.visible=false; });
  }
  function ready(){ const J=rig.userData; return !!(J&&J.skinned&&J.shL&&J.handL&&J.shR&&J.handR); }
  function worldDir(v){ group.updateWorldMatrix(true,false); return new THREE.Vector3(v[0],v[1],v[2]).transformDirection(group.matrixWorld).normalize(); }
  function setHandWorld(hand,wq){ const pq=new THREE.Quaternion(); if(hand.parent) hand.parent.getWorldQuaternion(pq); hand.quaternion.copy(pq.invert().multiply(wq)); hand.updateWorldMatrix(true,true); }
  function rollHand(side,deg){
    const J=rig.userData; if(!ready()||!deg) return;
    const hand=side==='L'?J.handL:J.handR, fin=side==='L'?J.finL:J.finR; if(!hand||!fin) return;
    hand.updateWorldMatrix(true,true); fin.updateWorldMatrix(true,false);
    const hp=new THREE.Vector3(), fp=new THREE.Vector3(); hand.getWorldPosition(hp); fin.getWorldPosition(fp);
    const axis=fp.sub(hp); if(axis.lengthSq()<1e-8) return; axis.normalize();
    const wq=new THREE.Quaternion(); hand.getWorldQuaternion(wq);
    setHandWorld(hand, new THREE.Quaternion().setFromAxisAngle(axis, deg*Math.PI/180).multiply(wq));
  }
  function aimHand(side,finger,palm){
    const J=rig.userData; if(!ready()||!finger||!palm) return;
    const hand=side==='L'?J.handL:J.handR, fin=side==='L'?J.finL:J.finR; if(!hand||!fin) return;
    const fW=worldDir(finger), pW=worldDir(palm);
    hand.updateWorldMatrix(true,true); fin.updateWorldMatrix(true,false);
    const hp=new THREE.Vector3(), fp=new THREE.Vector3(); hand.getWorldPosition(hp); fin.getWorldPosition(fp);
    const curF=fp.sub(hp); if(curF.lengthSq()<1e-8) return; curF.normalize();
    const wq=new THREE.Quaternion(); hand.getWorldQuaternion(wq);
    setHandWorld(hand, new THREE.Quaternion().setFromUnitVectors(curF,fW).multiply(wq));
    hand.getWorldQuaternion(wq);
    const curP=new THREE.Vector3(0,0,side==='R'?1:-1).applyQuaternion(wq); /* the two hands face opposite ways */
    const flat=(v,axis)=>{ const o=v.clone().addScaledVector(axis,-v.dot(axis)); return o.lengthSq()>1e-6?o.normalize():o; };
    const a=flat(curP,fW), b=flat(pW,fW);
    if(a.lengthSq()>.2&&b.lengthSq()>.2){ const ang=Math.atan2(new THREE.Vector3().crossVectors(a,b).dot(fW), a.dot(b));
      hand.getWorldQuaternion(wq); setHandWorld(hand, new THREE.Quaternion().setFromAxisAngle(fW,ang).multiply(wq)); }
    curlFingers(fingerBones(J.model,side), state[side].curl);
  }
  function aim(side,wrist,rot,pole){
    const J=rig.userData; if(!ready()){ seat(); return; }
    seat();
    const S=state[side], hide=S.hide;
    const w=hide?[side==='L'?-.28:.28,-.85,.12]:wrist;
    group.updateWorldMatrix(true,true); rig.updateWorldMatrix(true,true);
    const fig=J.fig, p=new THREE.Vector3(w[0],w[1],w[2]); group.localToWorld(p); fig.worldToLocal(p);
    const poleEye=pole||[side==='L'?-.26:.26,-.58,-.12];
    const pl=new THREE.Vector3(poleEye[0],poleEye[1],poleEye[2]); group.localToWorld(pl); fig.worldToLocal(pl);
    armToSkin(J,side,p.x,p.y,p.z,[pl.x,pl.y,pl.z]);
    const hand=side==='L'?J.handL:J.handR;
    if(hand&&rot&&!hide){ hand.rotateX(rot[0]||0); hand.rotateY(rot[1]||0); hand.rotateZ(rot[2]||0); }
    curlFingers(fingerBones(J.model,side), hide?-.2:S.curl);
    if(J.head) J.head.scale.setScalar(.001);
    rig.updateWorldMatrix(true,true);
  }
  function wristOf(side){
    const J=rig.userData, hand=side==='L'?J.handL:J.handR; if(!hand) return [0,0,0];
    hand.updateWorldMatrix(true,false);
    const p=new THREE.Vector3(); hand.getWorldPosition(p);
    group.updateWorldMatrix(true,false); group.worldToLocal(p);
    return [p.x,p.y,p.z];
  }
  function applyPose(side){
    const S=state[side];
    if(S.aim) aimHand(side,S.aim[0],S.aim[1]);
    if(S.grip) gripFingers(rig.userData.model,side,S.grip[0],S.grip[1]);
  }
  function shiftWrist(side,dx,dy,dz){
    const J=rig.userData; if(!ready()) return;
    const S=state[side], w=wristOf(side);
    const p=new THREE.Vector3(w[0]+dx,w[1]+dy,w[2]+dz); group.updateWorldMatrix(true,false); group.localToWorld(p); J.fig.worldToLocal(p);
    const poleEye=S.pole||[side==='L'?-.26:.26,-.58,-.12];
    const pl=new THREE.Vector3(poleEye[0],poleEye[1],poleEye[2]); group.localToWorld(pl); J.fig.worldToLocal(pl);
    armToSkin(J,side,p.x,p.y,p.z,[pl.x,pl.y,pl.z]);
    applyPose(side);
    rig.updateWorldMatrix(true,true);
  }
  /* Keep every hand vertex outside the ball, then rest the palm and fingers on the surface. */
  function restOn(side,center,radius,out){
    if(!ready()||!center) return;
    const S=state[side], model=rig.userData.model, cache=handCache(model,side); if(!cache) return;
    const skin=.002, spread=(S.grip&&S.grip[1])||.9;
    const away=()=>{
      let ox=out?out[0]:0, oy=out?out[1]:0, oz=out?out[2]:1, ol=Math.hypot(ox,oy,oz);
      if(ol<1e-6){ const P=state[side].palmP||wristOf(side); ox=P[0]-center[0]; oy=P[1]-center[1]; oz=P[2]-center[2]; ol=Math.hypot(ox,oy,oz)||1; }
      return [ox/ol,oy/ol,oz/ol];
    };
    const remember=()=>{ const hand=side==='L'?rig.userData.handL:rig.userData.handR; if(!hand) return;
      hand.updateWorldMatrix(true,false); const p=new THREE.Vector3(); hand.getWorldPosition(p);
      group.updateWorldMatrix(true,false); group.worldToLocal(p); state[side].palmP=[p.x,p.y,p.z]; };
    const seatPalm=()=>{
      for(let step=0;step<10;step++){
        remember();
        const palm=skinClosest(cache,cache.palm.length?cache.palm:cache.idx,group,center);
        const o=away();
        if(palm.d<radius+skin){ const m=radius+skin-palm.d; shiftWrist(side,o[0]*m,o[1]*m,o[2]*m); }
        else if(palm.d>radius+.004){ const m=Math.min(palm.d-radius-skin,.03); if(m>.0005) shiftWrist(side,-o[0]*m,-o[1]*m,-o[2]*m); else break; }
        else break;
      }
    };
    seatPalm();
    const curls={0:.16,1:.08,2:.08,3:.08,4:.08};
    for(let f=0;f<=4;f++){
      const list=cache.fingers[f]; if(!list.length) continue;
      let best=0, bestGap=1e9;
      for(let c=0;c<=.55;c+=.05){
        curls[f]=c; gripFingers(model,side,curls,spread);
        const hit=skinClosest(cache,list,group,center);
        if(hit.d<radius+skin) continue;
        const gap=hit.d-radius; if(gap<bestGap){ bestGap=gap; best=c; }
      }
      curls[f]=best;
    }
    gripFingers(model,side,curls,spread); S.grip=[curls,spread];
    /* thumb turns a little on its side until it rests on the ball, still outside */
    let thumbA=0, base=null; model.traverse(o=>{ if(o.isBone&&o.name.replace(/ /g,'_')==='Bip01_'+side+'_Finger0') base=o; });
    const setThumb=()=>{ if(!base) return; gripFingers(model,side,curls,spread); base.rotateZ(thumbA); base.updateWorldMatrix(true,true); };
    const fitThumb=()=>{
      if(!base||!cache.fingers[0].length) return;
      gripFingers(model,side,curls,spread);
      const q=base.quaternion.clone(); let bestGap=1e9; thumbA=0;
      for(let a=-.55;a<=.551;a+=.05){
        base.quaternion.copy(q); base.rotateZ(a); base.updateWorldMatrix(true,true);
        const hit=skinClosest(cache,cache.fingers[0],group,center);
        if(hit.d<radius+skin) continue;
        const gap=hit.d-radius; if(gap<bestGap){ bestGap=gap; thumbA=a; }
      }
      setThumb();
    };
    fitThumb();
    /* a finger that reaches past the palm must not push the palm off the ball */
    for(let f=1;f<=4;f++){
      const list=cache.fingers[f]; if(!list.length) continue;
      let guard=0;
      while(guard++<8){
        const hit=skinClosest(cache,list,group,center);
        if(hit.d>=radius+skin) break;
        curls[f]=Math.max(0,(curls[f]||0)-.06); gripFingers(model,side,curls,spread); setThumb();
      }
    }
    S.grip=[curls,spread];
    seatPalm();
    fitThumb();
    for(let step=0;step<10;step++){
      remember();
      const hit=skinClosest(cache,cache.idx,group,center);
      if(hit.d>=radius+skin) break;
      const o=away(), m=(radius+skin)-hit.d; shiftWrist(side,o[0]*m,o[1]*m,o[2]*m); setThumb();
    }
    /* bring the palm back to the ball, stopping before any finger enters */
    for(let step=0;step<8;step++){
      remember();
      const palm=skinClosest(cache,cache.palm.length?cache.palm:cache.idx,group,center);
      const all=skinClosest(cache,cache.idx,group,center);
      if(palm.d<=radius+.004||all.d<=radius+skin+.001) break;
      const o=away(), m=Math.min(palm.d-radius-skin, all.d-radius-skin, .02);
      if(m<=.0005) break;
      shiftWrist(side,-o[0]*m,-o[1]*m,-o[2]*m); setThumb();
    }
  }
  function hand(side){
    const fingers={rotation:{}};
    Object.defineProperty(fingers.rotation,'x',{get(){ return state[side].curl; },set(v){ state[side].curl=v; state[side].grip=null; if(ready()) curlFingers(fingerBones(rig.userData.model,side),state[side].hide?-.2:v); }});
    return {fingers,set(wrist,rot,pole){ state[side].pole=pole; aim(side,wrist,rot||[0,0,0],pole); },aim(finger,palm){ state[side].aim=[finger,palm]; aimHand(side,finger,palm); },roll(deg){ rollHand(side,deg); },
      grip(curl,spread){ state[side].grip=[curl,spread]; if(ready()) gripFingers(rig.userData.model, side, curl, spread); },
      cup(center,radius){ if(ready()) cupFingers(rig.userData.model, side, center, radius, group); },
      rest(center,radius,out){ restOn(side,center,radius,out); },
      clear(center){ const cache=ready()?handCache(rig.userData.model,side):null; return cache?skinClosest(cache,cache.idx,group,center):null; },
      palm(){ /* middle of the palm, and the way it faces, in the eye frame */
        const J=rig.userData; if(!ready()) return null;
        const hand=side==='L'?J.handL:J.handR, fin=side==='L'?J.finL:J.finR; if(!hand||!fin) return null;
        hand.updateWorldMatrix(true,false); fin.updateWorldMatrix(true,false);
        const hp=new THREE.Vector3(), fp=new THREE.Vector3(); hand.getWorldPosition(hp); fin.getWorldPosition(fp);
        const wq=new THREE.Quaternion(); hand.getWorldQuaternion(wq);
        const n=new THREE.Vector3(0,0,side==='R'?1:-1).applyQuaternion(wq);
        const c=hp.add(fp).multiplyScalar(.5).addScaledVector(n,.012);
        group.updateWorldMatrix(true,false); group.worldToLocal(c);
        const tip=c.clone().add(new THREE.Vector3()); group.localToWorld(tip); tip.add(n); group.worldToLocal(tip);
        const d=tip.sub(c); if(d.lengthSq()>1e-8) d.normalize();
        return {p:[c.x,c.y,c.z], n:[d.x,d.y,d.z]};
      },
      show(v){ state[side].hide=!v; }};
  }
  function drop(){ const i=listeners.indexOf(seat); if(i>=0) listeners.splice(i,1); dispose(rig); }
  seat();
  listeners.push(seat);
  return {group,R:hand('R'),L:hand('L'),rig,drop};
}
function dispose(root){ const i=live.indexOf(root); if(i>=0) live.splice(i,1); dropFig(root); }

window.PEOPLE={
  look:()=>sanitize(LOOK), set:setLook, build, attach, mount, pose, wave, golf, bowl, eye,
  mat:name=>playerMats()[name]||null, fpArms,
  onChange:fn=>{ listeners.push(fn); },
  open:openPanel, dispose,
  ready:()=>LOAD,
  heights:{hip:HIP0*(LOOK.height/MODEL_H),ankle:ANKLE0*(LOOK.height/MODEL_H),thigh:.40,shin:.40}
};
})();
