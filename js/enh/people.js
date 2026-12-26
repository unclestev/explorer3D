/* The person: Microsoft Rocketbox Male_Adult_06 (MIT), a rigged adult in a red shirt, jeans and sneakers.
   Shared by walking, golf, bowling and the first-person arms in basketball and darts. Metres, front = -z, feet on y = 0.
   The source model faces +z, so it is turned half a circle. Height and build scale the same mesh; js/enh/player.js repaints
   the skin, hair and clothes and adds hair shapes, hats and glasses for the player's own choices. Store greeters use Female_Adult_01 on the same skeleton
   (spec.model = 'female'). If a model cannot load, the earlier jointed figure stands in. Students stay the lighter
   school figures. PEOPLE.build(spec) makes another person; PEOPLE.pose / wave / golf / bowl drive the joints. */
(()=>{
'use strict';
const BASE=1.78, MODEL_H=1.831, ANKLE0=.102, HIP0=.895;
const THIGH=.45, SHIN=.40, ANKLE=.08, HIP=ANKLE+THIGH+SHIN, HIPX=.10;
const UARM=.30, FARM=.25, SPINE=.30, CHEST=.22, NECKL=.13, SHOX=.20, HEADR=.108;
const SKIN0=0xc5906e, TOP0=0xad3735, PANTS0=0x1c2430, SHOES0=0x2a2c30, HAIR0=0x3a2a22;
/* null = as the model comes */
const DEFAULT={skin:null,hair:null,hairStyle:'curly',beard:'none',beardC:null,hat:'none',hatC:0x243044,glasses:'none',glassesC:0x17181b,topK:'shirt',legK:'jeans',patch:'none',top:null,pants:null,shoes:null,height:BASE,build:1};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const COLS=['skin','hair','beardC','hatC','glassesC','top','pants','shoes'], KINDS=['hairStyle','beard','hat','glasses','topK','legK','patch'];
function sanitize(o){
  o=o||{}; const d=Object.assign({},DEFAULT);
  for(const k of COLS){ const v=o[k]; if(v===null) d[k]=DEFAULT[k]; else if(Number.isInteger(v)&&v>=0&&v<=0xffffff) d[k]=v; }
  for(const k of KINDS) if(typeof o[k]==='string'&&(!window.PLAYER||PLAYER.LIST[k].some(a=>a[0]===o[k]))) d[k]=o[k];
  d.height=clamp(+o.height||d.height,1.52,1.98); d.build=clamp(+o.build||d.build,.84,1.16);
  if(o.model==='female') d.model='female';
  return d;
}
/* ydPerson: before v 2 it held height and build only (or colours the person of that day could not show), so only those are read from an old one */
function fromSaved(s){ if(!s||typeof s!=='object') return sanitize(null); return sanitize(s.v===2?s:{height:s.height,build:s.build}); }
let LOOK=sanitize(DEFAULT);
try{ LOOK=fromSaved(JSON.parse(localStorage.getItem('ydPerson')||'null')); }catch(e){}
function save(){ try{ localStorage.setItem('ydPerson',JSON.stringify(Object.assign({v:2},LOOK))); }catch(e){} }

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
const PM={}, own=(c,d)=>c==null?d:c;
function tint(){ paint(PM.skin,own(LOOK.skin,SKIN0)); paint(PM.hair,own(LOOK.hair,HAIR0)); paint(PM.top,own(LOOK.top,TOP0)); paint(PM.cuff,own(LOOK.top,TOP0)); paint(PM.pants,own(LOOK.pants,PANTS0)); paint(PM.waist,own(LOOK.pants,PANTS0)); paint(PM.shoes,own(LOOK.shoes,SHOES0)); }
function playerMats(){
  if(!PM.skin){ const t=1, W=weave(); PM.skin=lambert(SKIN0,0,t); PM.hair=lambert(HAIR0,0,t); PM.top=lambert(TOP0,0,t,W); PM.pants=lambert(PANTS0,0,t,W); PM.shoes=lambert(SHOES0,0,t);
    PM.sole=lambert(0x3a3a3a,0,t); PM.belt=lambert(0x2a241c,0,t); PM.white=lambert(0xf4f1ea,0,t); PM.iris=lambert(0x3e2a1c,0,t); PM.pupil=lambert(0x0c0c0c,0,t); PM.lip=lambert(0x8a5344,0,t);
    PM.cuff=lambert(TOP0,0,t,W); PM.waist=lambert(PANTS0,0,t,W);
    PM.skate=lambert(0x1a1c20,0,t); PM.steel=lambert(0xc9ced4,0,t); PM.wood=lambert(0x8a6a3d,0,t); PM.tape=lambert(0x15171a,0,t); tint(); }
  return PM;
}
function matsOf(spec,player){
  if(player) return playerMats();
  spec=Object.assign({},spec,{skin:own(spec.skin,SKIN0),hair:own(spec.hair,HAIR0),top:own(spec.top,TOP0),pants:own(spec.pants,PANTS0),shoes:own(spec.shoes,SHOES0)});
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
  const style={curly:'medium',swept:'short',crop:'buzz',afro:'medium',long:'medium',bun:'tied'}[spec.hairStyle]||spec.hairStyle||'short';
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
  if(spec.hat&&spec.hat!=='none'){ const cm=lambert(spec.hatC,!M.skin.userData||M.skin.userData.own); const crown=new THREE.Mesh(new THREE.SphereGeometry(.118,16,10,0,Math.PI*2,0,Math.PI*.5),cm);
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
const MALE={key:'male', url:PERSON_DIR+'male-adult-06.glb?v=2', h:1.831, ankle:.102, hip:.895};
const FEMALE={key:'female', url:PERSON_DIR+'female-adult-01.glb?v=2', h:1.739, ankle:.100, hip:.923};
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
/* ---------- standing, walking and running (the numbers come from js/enh/gait.js) ----------
   Standing is the walk at speed 0, so a stop settles into it instead of jumping to another pose. */
const mixN=(a,b,t)=>a+(b-a)*t, _q=()=>new THREE.Quaternion(), PH0=Math.PI*.62;
function bodyOf(J){                                        /* this model's own leg and foot sizes, in the figure's units */
  if(J.gm) return J.gm;
  J.fig.updateWorldMatrix(true,true);
  const at=b=>J.fig.worldToLocal(worldOf(b)), h=at(J.hipL), k=at(J.kneeL), a=at(J.ankleL), fq=_q().copy(figQ(J)).invert();
  const e=at(J.elL), s=at(J.shL), w=at(J.handL);
  return J.gm={leg:h.distanceTo(k)+k.distanceTo(a), ay:a.y, hx:Math.abs(h.x), hy:h.y, heel:.05, ball:.13, sz:1, up:s.distanceTo(e), fore:e.distanceTo(w),
    footL:fq.clone().multiply(J.ankleL.getWorldQuaternion(_q())), footR:fq.clone().multiply(J.ankleR.getWorldQuaternion(_q()))};
}
function figQ(J){ return J.fig.getWorldQuaternion(_q()); }
/* the sole as flat as in the file, then tipped: toes up + */
function footTo(J,side,pitch){
  const foot=J['ankle'+side], q=figQ(J).multiply(_q().setFromAxisAngle(new THREE.Vector3(1,0,0),pitch)).multiply(J.gm['foot'+side]);
  foot.quaternion.copy(foot.parent.getWorldQuaternion(_q()).invert().multiply(q)); foot.updateWorldMatrix(false,true);
}
function shiftHips(J,x,y,z){
  const p=J.fig.worldToLocal(worldOf(J.pelvis)); p.x+=x; p.y+=y; p.z+=z;
  J.pelvis.position.copy(J.pelvis.parent.worldToLocal(J.fig.localToWorld(p))); J.pelvis.updateWorldMatrix(true,true);
}
/* an arm from angles: swing ahead (+) or back, out from the body, elbow bend, and how far the forearm turns in across you */
function armSwing(J,side,a){
  const sx=side==='L'?-1:1, G=J.gm, S=J.fig.worldToLocal(worldOf(J['sh'+side])), t=a.swing, f=a.swing+a.flex;
  const U=new THREE.Vector3(sx*Math.sin(a.out),-Math.cos(a.out)*Math.cos(t),-Math.cos(a.out)*Math.sin(t));
  const F=new THREE.Vector3(sx*(Math.sin(a.out)*.55-Math.sin(a.turn)),-Math.cos(f),-Math.sin(f)).normalize();
  const E=S.clone().addScaledVector(U,G.up), H=E.clone().addScaledVector(F,G.fore), q=figQ(J);
  /* the palm faces the body, a little to the back when the arm hangs; the hand carries the forearm's line on, slightly bent in */
  const N=new THREE.Vector3(-sx,-.12,.28).addScaledVector(F,0).applyQuaternion(q), D=F.clone().add(new THREE.Vector3(-sx*.10,0,-.06)).applyQuaternion(q);
  if(!setHand(J,side,D,N,J.fig.localToWorld(H),J.fig.localToWorld(E))) armToSkin(J,side,H.x,H.y,H.z,[E.x,E.y,E.z]);
}
function legsTo(J,g){ const G=J.gm;
  for(const side of ['L','R']){ const f=g[side], h=J.fig.worldToLocal(worldOf(J['hip'+side]));
    const pole=[h.x*1.15,(h.y+f.y)/2+f.pitch*0,Math.min(h.z,f.z)-1.2];      /* knees ahead */
    ik2(J['hip'+side],J['knee'+side],J['ankle'+side],figWorld(J.fig,f.x,f.y,f.z),figWorld(J.fig,pole[0],pole[1],pole[2]));
    footTo(J,side,f.pitch); } }
/* st.v: how fast the ground goes by (m/s, minus = backward). A caller without it gives amp and run, as before; cycle = metres a cycle if he turns the phase himself */
function speedOf(st){ return st.gv!=null?st.gv:st.amp<.02||!st.amp?0:(1.35+4*(st.run||0))*Math.min(1,st.amp/.35); }
function gaitSkin(J,st){
  resetSkin(J); const G=bodyOf(J); G.sz=J.fig.scale.z;
  const g=GAIT.at(speedOf(st),st.phase==null?PH0:st.phase,G,st), h=g.hip;
  const yaw=figAxis(J.fig,0,1,0), pit=figAxis(J.fig,1,0,0), rol=figAxis(J.fig,0,0,1), bank=st.bank||0;
  if(h.x||h.y) shiftHips(J,h.x,h.y,0);
  addWorldRot(J.pelvis,yaw,h.yaw); addWorldRot(J.pelvis,rol,h.roll);
  addWorldRot(J.spine,rol,-h.roll*1.3-bank); addWorldRot(J.spine1,yaw,(g.twist-h.yaw)*.5); addWorldRot(J.spine2,yaw,(g.twist-h.yaw)*.5);
  addWorldRot(J.spine,pit,-g.lean*.5); addWorldRot(J.spine2,pit,-g.lean*.5);
  addWorldRot(J.neck,yaw,-g.twist*.9); addWorldRot(J.neck,pit,g.lean*.7); addWorldRot(J.neck,rol,h.roll*.3+bank*.6);
  legsTo(J,g); armSwing(J,'L',g.armL); armSwing(J,'R',g.armR);
  relax(J,'L',g.curl); relax(J,'R',g.curl);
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
  relax(J,'L',.35); relax(J,'R',.35);
}
const STILL={gv:0,phase:PH0};
function standSkin(J){ gaitSkin(J,STILL); placeWrist(J); }
/* part of the way from the pose the figure is in now to the one fn sets */
function blendTo(J,t,fn){
  const q=J.rest.map(b=>b.quaternion.clone()), p=J.pelvis.position.clone(); fn();
  J.rest.forEach((b,i)=>{ b.quaternion.slerp(q[i],1-t); }); J.pelvis.position.lerp(p,1-t); J.fig.updateWorldMatrix(true,true);
}
function poseSkin(J,st){
  st=st||{}; const med=st.medium, air=st.air||0;
  if(med==='swim') return swimSkin(J,st);
  if(med==='ice') return skateSkin(J,st);
  if(air>.12) jumpSkin(J,st);
  else { gaitSkin(J,st); if(air>.002) blendTo(J,air/.12,()=>jumpSkin(J,st)); }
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
/* Skating. st: v speed (m/s), phase (one turn = a push with each leg), sk 0..1 how hard he is striding, edge -1..1 the carve (+ = right), stop 0..1 a
   hockey stop, side -1..1 where the blade is (backhand .. forehand), wind 0..1 the stick drawn back, swing the time left of a shot (.36 s). */
function skateSkin(J,st){
  resetSkin(J); if(J.skates) for(const s of J.skates) s.visible=true;
  const TAU=Math.PI*2, k=mk(J), sp=Math.abs(st.v||0), v=Math.min(1,sp/8), amp=(st.sk||0)*(.55+.45*v), stop=st.stop||0, edge=st.edge||0, bank=edge*Math.min(1,sp/5)*.34, ph=(st.phase||0)/TAU, back=(st.v||0)<-.3;
  const side=st.side==null?.35:st.side, wind=st.wind||0, sw=(st.swing||0)>0?1-st.swing/.36:-1, yaw=-stop*1.05, A=ank(J)+.045, ease=t=>{ t=t<0?0:t>1?1:t; return t*t*(3-2*t); };
  J.fig.rotation.set(0,yaw,-bank); J.fig.updateWorldMatrix(true,true);
  /* each leg: a long push out to the side and back on the edge, then in under him again just off the ice */
  const leg=[-1,1].map(s=>{ const p=((ph+(s>0?.5:0))%1+1)%1, e=(.5-.5*Math.cos(TAU*Math.pow(p,.85)))*amp, up=p>.5?Math.sin((p-.5)*TAU)*amp:0, outer=edge*s<0?Math.min(1,Math.abs(edge)*v*1.5):0;
    return {s,e,x:s*(.10+.05*(1-amp)+.05*stop+.27*e)-s*outer*up*.24,z:(back?-1:1)*(-.05+.40*e)-outer*up*.18+s*.07*(1-amp)*(1-stop),y:.075*up,out:s*(.18+.55*e)*(1-stop)}; });
  const sway=(leg[1].e-leg[0].e)*-.085, low=.115+.07*v+.09*stop+.03*Math.abs(bank)+.05*wind;
  shiftHips(J,sway,-low*k,.05*v+.05*stop);
  const pit=figAxis(J.fig,1,0,0), up=figAxis(J.fig,0,1,0), rol=figAxis(J.fig,0,0,1), tw=(sw>=0?-.55*Math.sin(Math.min(1,sw*1.15)*Math.PI)*-1:0)-wind*.55;
  addWorldRot(J.pelvis,pit,-.20-.10*v); addWorldRot(J.pelvis,rol,sway*-.8);
  addWorldRot(J.spine,pit,-.12-.10*v); addWorldRot(J.spine2,pit,-.12-.08*v); addWorldRot(J.spine1,up,tw*.5-yaw*.45); addWorldRot(J.spine2,up,tw*.5-yaw*.45); addWorldRot(J.spine,rol,bank*.35);
  addWorldRot(J.neck,pit,.38+.22*v); addWorldRot(J.neck,up,-tw*.8);
  J.fig.updateWorldMatrix(true,true);
  const sb=Math.sin(bank), cb=Math.cos(bank);
  for(const l of leg){ const n=l.s<0?'L':'R', y=(A*k+l.y+l.x*k*sb)/cb; legToSkin(J,n,l.x*k,y,l.z*k,0,[l.x*k*1.15+l.s*.05,y+.3,l.z*k-.6]); footTo(J,n,l.y*-3.2); addWorldRot(J['ankle'+n],figAxis(J.fig,0,1,0),-l.out); }
  if(J.stick){ J.stick.visible=true; const root=J.root||J.fig.parent||J.fig, u=unitOf(J), W=(x,y,z)=>root.localToWorld(new THREE.Vector3(x,y,z)), mixP=(a,b,t)=>a.map((q,i)=>q+(b[i]-q)*t);
    /* the blade on the ice ahead; drawn back for a big shot; through the puck and up to where the shot went */
    const ice=[.12+.42*side+.075*Math.tanh((side+.15)*5),.035,-1.08], drawn=[.95,.30+.55*wind,.30], thru=[-.30,.50+.45*(st.swingQ||0),-1.10]; let b=mixP(ice,drawn,ease(wind));
    if(sw>=0){ const q=st.swingQ||0, from=q>.5?mixP(ice,[.95,.30+1.1*(q-.5),.30],ease((q-.5)*2)):[.62,.05,-.55]; b=sw<.32?mixP(from,[.40,.035,-1.08],ease(sw/.32)):sw<.72?mixP([.40,.035,-1.08],thru,ease((sw-.32)/.4)):mixP(thru,ice,ease((sw-.72)/.28)); }
    J.fig.updateWorldMatrix(true,true);
    const blade=W(b[0],b[1],b[2]), lift=Math.max(0,b[1]-.1), grip=W(-.02+.20*side*(1-wind)-.12*wind,(1.00-.10*v-.06*stop)*k+.12*lift,(-.34-.05*v)*k), dir=blade.clone().sub(grip).normalize(), top=blade.clone().addScaledVector(dir,-1.40*u);
    const across=figAxis(J.fig,1,0,0), a=shaftHand(J,'L',top.clone().addScaledVector(dir,.07*u),dir,across,figWorld(J.fig,-.60*k,.95*k,.10),.014), from=a?gripPoint(a,.014).addScaledVector(dir,-.07*u):top;
    shaftHand(J,'R',from.clone().addScaledVector(dir,.36*u),dir,across.clone().negate(),figWorld(J.fig,.65*k,.85*k,.15),.012);
    stickAt(J,J.stick,from,dir);
    /* the blade lies flat along the ice, its toe pointing the way the shaft leans */
    const Y=dir.clone().negate(), F=W(0,0,-1).sub(W(0,0,0)); F.y=0; const T=dir.clone(); T.y=0; T.normalize().addScaledVector(F.normalize(),.5).normalize(); const Z=T.clone().addScaledVector(Y,-T.dot(Y)).normalize().negate(), X=new THREE.Vector3().crossVectors(Y,Z);
    J.wrR.updateWorldMatrix(true,false); J.stick.quaternion.copy(J.wrR.getWorldQuaternion(_q()).invert()).multiply(_q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X,Y,Z)));
    const bl=J.stick.children[1]; if(bl) bl.rotation.x=-Math.acos(Math.max(-1,Math.min(1,-Z.dot(T)))); }
  else { relax(J,'L',.6); relax(J,'R',.6); }
}
/* put a stick or club (built hanging down -y from its top) along a line, wherever the wrist it hangs on happens to be */
function stickAt(J,stick,top,dir){
  const par=stick.parent; par.updateWorldMatrix(true,false);
  const pw=new THREE.Quaternion(); par.getWorldQuaternion(pw); const ps=new THREE.Vector3(); par.getWorldScale(ps);
  stick.position.copy(par.worldToLocal(top.clone()));
  stick.quaternion.copy(pw.invert()).multiply(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,-1,0),dir));
  const u=unitOf(J); stick.scale.set(u/ps.x,u/ps.y,u/ps.z);      /* built in metres; the scene is not */
}
function waveSkin(J,t,w){
  standSkin(J); w=clamp(w||0,0,1);
  const yaw=figAxis(J.fig,0,1,0);
  addWorldRot(J.spine2,yaw,Math.sin(t*.8)*.05*(1-w*.4));
  const k=mk(J);
  const x=(.28+.12*w)*k, y=(.80+.78*w)*k, z=(-.06-.04*w)*k;
  armToSkin(J,'R',x,y,z,[.55*k,1.15*k,-.05*k]);
  if(w>.5){ /* the palm toward whoever is coming in, fingers up, swinging from the elbow */
    const s=Math.sin((t||0)*7)*.35*w, h=setHand(J,'R',figAxis(J.fig,s,1,0),figAxis(J.fig,0,0,-1),figWorld(J.fig,x+s*.12,y,z),figWorld(J.fig,.55*k,1.15*k,-.05*k));
    if(h) fingersOut(h,null,0,.18,.6); }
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
  J.fig.updateWorldMatrix(true,true);
  /* arms and club swing in a plane tilted toward the ball; the wrists cock, so the club turns further than the arms */
  const down=new THREE.Vector3(0,-.90,-.43).normalize(), side=new THREE.Vector3(1,0,0);
  const at=a=>down.clone().multiplyScalar(Math.cos(a)).addScaledVector(side,-Math.sin(a));
  const arm=clamp(phi*.92,-2.3,2.3), club=clamp(phi*1.55,-4.0,3.8);
  const mid=worldOf(J.shL).add(worldOf(J.shR)).multiplyScalar(.5); J.fig.worldToLocal(mid);
  const top=mid.clone().addScaledVector(at(arm),.48*k); top.z-=.02+.08*Math.min(1,Math.abs(phi));
  const sdir=new THREE.Vector3(0,-.82,-.57).multiplyScalar(Math.cos(club)).addScaledVector(side,-Math.sin(club)).normalize();
  const T=figWorld(J.fig,top.x,top.y,top.z), S=figAxis(J.fig,sdir.x,sdir.y,sdir.z).normalize(), across=figAxis(J.fig,1,0,0);
  const lp=figWorld(J.fig,-.55*k,.9*k,.1*k), rp=figWorld(J.fig,.55*k,.9*k,.1*k);
  const u=unitOf(J), a=shaftHand(J,'L',T,S,across,lp,.016), g=a?gripPoint(a,.016):T;
  shaftHand(J,'R',g.clone().addScaledVector(S,.085*u),S,across.clone().negate(),rp,.016);
  placeWrist(J);
  if(J.club) stickAt(J,J.club,g.clone().addScaledVector(S,-.04*u),S);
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
  const R=.109, rp=[.5,y2+.2,.4];
  armToSkin(J,'R',.10,y2,-f2,rp);
  J.fig.updateWorldMatrix(true,true);
  /* the palm faces the way the ball will go: forward when the arm hangs, up when it points ahead */
  const d=worldOf(J.handR).sub(worldOf(J.elR)).normalize(); J.fig.updateWorldMatrix(true,false);
  const x=figAxis(J.fig,1,0,0).normalize(), N=new THREE.Vector3().crossVectors(x,d).normalize();
  const h=setHand(J,'R',d,N,worldOf(J.handR),figWorld(J.fig,rp[0],rp[1],rp[2]));
  const c=h?worldOf(J.handR).addScaledVector(h.F,.55*h.len).addScaledVector(h.N,(R+PALM_T)*h.u):worldOf(J.handR);
  if(h) fingersOut(h,c,R,0,.7);
  /* the other hand steadies the ball in the stance, then goes out for balance */
  if(bal<.3&&th>-.2&&th<1.3){
    ballHand(J,'L',c,R,figAxis(J.fig,-1,-.2,.15),figAxis(J.fig,.2,.3,-1),figWorld(J.fig,-.55,hip+.1,.15));
  } else { armToSkin(J,'L',-.28-.30*bal, hip+.15+bal*.3, -.12-(1-bal)*.12); relax(J,'L',.3); }
  placeWrist(J);
  J.fig.updateWorldMatrix(true,true);
  const hand=c.clone(); J.root.worldToLocal(hand);
  return [hand.x,hand.y,-hand.z];
}

let _boot=null;
function bootGeo(){                                          /* a hockey skate's boot from the side, big enough to cover the shoe */
  if(_boot) return _boot; const q=new THREE.Shape(); q.moveTo(-.088,-.092); q.lineTo(.185,-.092); q.quadraticCurveTo(.218,-.088,.212,-.055); q.quadraticCurveTo(.195,-.022,.125,-.006); q.quadraticCurveTo(.070,.010,.058,.085); q.lineTo(-.060,.105); q.quadraticCurveTo(-.066,.02,-.090,-.03); q.closePath();
  const g=new THREE.ExtrudeGeometry(q,{depth:.080,bevelEnabled:true,bevelThickness:.018,bevelSize:.012,bevelSegments:3,curveSegments:6}); g.translate(0,0,-.040); g.rotateY(-Math.PI/2); return _boot=g; }
function addGear(J,player){
  const M=player?playerMats():{skate:lambert(0x1a1c20,1),steel:lambert(0xc9ced4,1),wood:lambert(0x8a6a3d,1),tape:lambert(0x15171a,1)};
  J.skates=[];
  for(const foot of [J.ankleL,J.ankleR]){
    const sk=new THREE.Group(); sk.visible=false; foot.add(sk); J.skates.push(sk);
    /* +y up and +z to the toe, whatever way this skeleton's own foot axes run */
    const toe=foot===J.ankleL?J.toeL:J.toeR; if(toe){ foot.updateWorldMatrix(true,false); toe.updateWorldMatrix(true,false); const z=worldOf(toe).sub(worldOf(foot)); z.y=0; z.normalize(); const y=new THREE.Vector3(0,1,0), x=new THREE.Vector3().crossVectors(y,z);
      sk.quaternion.copy(foot.getWorldQuaternion(_q()).invert()).multiply(_q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z))); }
    sk.add(new THREE.Mesh(bootGeo(),M.skate));
    const hold=box(.022,.032,.23,M.white||(M.white=lambert(0xf4f1ea,1))); hold.position.set(0,-.118,.055); sk.add(hold);
    const bl=box(.006,.020,.30,M.steel); bl.position.set(0,-.137,.06); sk.add(bl);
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
  const s=spec.height/met.h, b=spec.build||1, look=met===MALE&&spec.model!=='female'&&window.PLAYER;
  fig.scale.set(b*s,s,b*s);
  const bones=findBones(model);
  const J=Object.assign({fig,model,orient,skinned:true,root:null,spec,met},bones);
  storeRest(J);
  if(look) try{ PLAYER.dress(J,spec,opt.order); }catch(e){ console.warn('player look',e); }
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
  if(pick&&pick.wait&&!opt.player){ fig=new THREE.Group(); fig.name='personFig'; fig.userData={fig,skinned:false,waiting:true,spec}; }
  else fig=pick&&!pick.wait?buildSkin(spec,opt,pick.src,pick.met):buildFig(spec,opt);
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
const lookKey=o=>JSON.stringify(COLS.concat(KINDS,['height','build']).map(k=>o[k]));
function setLook(partial){
  const next=sanitize(Object.assign({},LOOK,partial||{}));
  const geo=next.height!==LOOK.height||next.build!==LOOK.build, changed=lookKey(next)!==lookKey(LOOK);
  LOOK=next; save(); playerMats(); tint();
  if(changed&&playerRoot){ const vis=playerRoot.visible, sc=playerRoot.scale.clone(), pos=playerRoot.position.clone(), rot=playerRoot.rotation.clone();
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
  /* yours first, the other one after it, so a slow connection isn't shared between the two */
  const girl=sanitize(LOOK).model==='female', get=(m,wait)=>wait?wait.then(()=>loadOne(m.url)):loadOne(m.url), first=girl?get(FEMALE):get(MALE), gone=first.catch(()=>{});
  const male=(girl?get(MALE,gone):first).then(sc=>{ SRC=sc; remountAll(); emit(true); }).catch(e=>{ FAILED=true; console.warn('person model',e); remountAll(); });
  const female=(girl?first:get(FEMALE,gone)).then(sc=>{ SRC_F=sc; remountAll(); emit(true); }).catch(e=>{ FAILED_F=true; console.warn('greeter model',e); remountAll(); });
  LOAD=Promise.all([male,female]);
  return LOAD;
}
startLoad();

function eye(){ return 1.65*(LOOK.height/MODEL_H); }
/* First-person arms for basketball and darts: the same character, head hidden, hands driven to the eye-frame targets. */
/* Turn a hand: fingers along F, palm facing N (world, any length), wrist as near `wrist` as the arm reaches. */
function setHand(J,side,F,N,wrist,pole){
  const H=handBones(J,side); if(!H) return null;
  N=N.clone().normalize(); F=F.clone().addScaledVector(N,-F.dot(N)).normalize();
  /* both frames are built right-handed (a mirrored one is no rotation at all and squashes the hand); A is the thumb side */
  const B=new THREE.Vector3().crossVectors(N,F), A=B.clone().multiplyScalar(H.flip);
  const q=basisQ(F,B,N).multiply(basisQ(H.F,new THREE.Vector3().crossVectors(H.N,H.F),H.N).invert());
  const sh=side==='L'?J.shL:J.shR, el=side==='L'?J.elL:J.elR;
  ik2(sh,el,H.hand,wrist,pole);
  /* the forearm takes most of the turn of the wrist, so the skin there doesn't wring */
  const axis=worldOf(H.hand).sub(worldOf(el)).normalize(), now=new THREE.Quaternion(); H.hand.getWorldQuaternion(now);
  const d=q.clone().multiply(now.invert()); let tw=2*Math.atan2(d.x*axis.x+d.y*axis.y+d.z*axis.z,d.w); tw=Math.atan2(Math.sin(tw),Math.cos(tw));
  addWorldRot(el,axis,tw*.65);
  const pq=new THREE.Quaternion(); H.hand.parent.getWorldQuaternion(pq); H.hand.quaternion.copy(pq.invert().multiply(q)); H.hand.updateWorldMatrix(true,true);
  const s=new THREE.Vector3(); H.hand.getWorldScale(s);
  return {H,F,N,A,len:H.len*s.x,u:H.u};
}
const spreadDir=(h,t)=>h.F.clone().multiplyScalar(Math.cos(t)).addScaledVector(h.A,Math.sin(t));
function fingersOut(h,c,r,curl,fan){
  for(let i=1;i<5;i++) bendFinger(h.H,i,spreadDir(h,FAN[i]*fan),h.N,c,r,curl);
  bendFinger(h.H,0,h.A.clone().addScaledVector(h.F,.7).addScaledVector(h.N,.25).normalize(),h.N,c,r,Array.isArray(curl)?curl.map(v=>v*.6):curl*.6);
}
/* a hand on a ball: palm on the side facing `from` (world, from the ball's middle), fingers toward `finger` */
function ballHand(J,side,c,r,from,finger,pole){
  const n=from.clone().normalize(), N=n.clone().negate(), s=new THREE.Vector3(); J['hand'+side].getWorldScale(s);
  const H=handBones(J,side); if(!H) return;
  const F=finger.clone().addScaledVector(n,-finger.dot(n)).normalize();
  const wrist=c.clone().addScaledVector(n,(r+PALM_T)*H.u).addScaledVector(F,-.55*H.len*s.x);
  const h=setHand(J,side,F,N,wrist,pole); if(h) fingersOut(h,c,r,0,1);
}
/* a hand round a shaft: `at` on its centre line, the thumb toward `along`, the palm facing `palm` */
function shaftHand(J,side,at,along,palm,pole,r,fold){
  const H=handBones(J,side); if(!H) return;
  const s=along.clone().normalize(), N=palm.clone().addScaledVector(s,-palm.dot(s)).normalize(), F=new THREE.Vector3().crossVectors(s,N).multiplyScalar(H.flip);
  const k=new THREE.Vector3(); H.hand.getWorldScale(k);
  const wrist=at.clone().addScaledVector(N,-(r+.014)*H.u).addScaledVector(F,-.9*H.len*k.x);
  const h=setHand(J,side,F,N,wrist,pole); if(!h) return;
  for(let i=1;i<5;i++) bendFinger(H,i,h.F,h.N,null,0,fold||[1.05,1.45,1.1]);
  if(fold) bendFinger(H,0,h.N.clone().addScaledVector(h.A,.5).addScaledVector(h.F,.2+Math.max(0,.038-r)*22).normalize(),h.F,null,0,[.05,.4,.45]);      /* round a cup: the thumb goes round the near side */
  else bendFinger(H,0,h.A.clone().addScaledVector(h.F,.5).normalize(),h.N,null,0,[.35,.55,.5]);
  return h;
}
/* where the middle of a shaft held by this hand really is (an arm that can't quite reach leaves it short) */
function gripPoint(h,r){ return worldOf(h.H.hand).addScaledVector(h.N,(r+.014)*h.u).addScaledVector(h.F,.9*h.len); }
/* fingertip toward a point: each joint in turn swings the tip onto it */
function reachTip(chain,target,turns){
  for(let n=0;n<turns;n++) for(let k=2;k>=0;k--){ const b=chain[k], p=worldOf(b), tip=worldOf(chain[3]);
    const q=new THREE.Quaternion().setFromUnitVectors(tip.sub(p).normalize(),target.clone().sub(p).normalize());
    q.slerp(new THREE.Quaternion(),.5); const axis=new THREE.Vector3(q.x,q.y,q.z), a=2*Math.asin(Math.min(1,axis.length())); if(a>1e-4) addWorldRot(b,axis,a); }
}
/* a hand that isn't holding anything: fingers a little folded, as they rest */
function relax(J,side,curl){
  const H=handBones(J,side); if(!H) return;
  /* the fingers only depend on the hand they are on, so each amount of curl is worked out once (at two neighbours, and mixed) */
  const at=curl*8, i0=Math.floor(at), P=relaxed(J,H,i0), Q=relaxed(J,H,i0+1); let n=0;
  for(let i=1;i<5;i++) for(let j=0;j<3;j++,n++) H.fingers[i][j].quaternion.copy(P[n]).slerp(Q[n],at-i0);
  H.hand.updateWorldMatrix(false,true);
}
function relaxed(J,H,step){
  const c=H.folds=H.folds||{}; if(c[step]) return c[step]; const curl=step/8;
  for(let i=1;i<5;i++) for(let j=0;j<3;j++) H.fingers[i][j].quaternion.copy(H.fingers[i][j].userData.rq);
  H.hand.updateWorldMatrix(true,true);
  const q=new THREE.Quaternion(); H.hand.getWorldQuaternion(q);
  const F=H.F.clone().applyQuaternion(q), N=H.N.clone().applyQuaternion(q);
  for(let i=1;i<5;i++){ const b=H.fingers[i]; const d=worldOf(b[1]).sub(worldOf(b[0])).normalize(); bendFinger(H,i,d,N,null,0,curl*(.8+i*.08)); }
  const out=[]; for(let i=1;i<5;i++) for(let j=0;j<3;j++) out.push(H.fingers[i][j].quaternion.clone()); return c[step]=out;
}
function fingerBones(model,side){
  const out=[], pre='Bip01_'+side+'_Finger', pre2=pre.replace(/_/g,' ');
  if(model) model.traverse(o=>{ if(o.isBone&&(o.name.indexOf(pre)===0||o.name.indexOf(pre2)===0)) out.push(o); });
  return out;
}
function curlFingers(bones,amount){
  for(const b of bones){ if(!b.userData.rq) b.userData.rq=b.quaternion.clone(); b.quaternion.copy(b.userData.rq); b.rotateX(amount||0); }
}
/* ---------- first-person hands ----------
   A hand is posed from its own bones, not from guessed axes. F = wrist to middle knuckle, A = toward the thumb side,
   N = out of the palm, all in the hand bone's frame at rest. The palm is laid on the ball first, then each finger joint
   bends just far enough for the next one to sit on the surface, so nothing goes inside the ball or floats off it. */
const PALM_T=.029;                                          /* bone to skin, metres: palm */
const FINGER_T=[.012,.010,.008], THUMB_T=[.022,.013,.010];  /* and at the end of each of the three joints */
const FAN=[0,.34,.06,-.20,-.46];                            /* spread of index..little finger, toward the thumb is + */
const BEND=[1.35,1.6,1.25];                                 /* the most each joint folds from the one before */
/* world units per metre where this figure is drawn: the game scales rooms and the street, so a metre is not 1 there */
function unitOf(J){ J.fig.updateWorldMatrix(true,false); const s=new THREE.Vector3(); J.fig.getWorldScale(s); return s.x/J.fig.scale.x; }
function handBones(J,side){
  const key='grip'+side; if(J[key]){ J[key].u=unitOf(J); return J[key]; }
  const hand=side==='L'?J.handL:J.handR, f=[];
  for(let i=0;i<5;i++){
    const c=['', '1', '2'].map(k=>boneOf(J.model,'Bip01_'+side+'_Finger'+i+k)); if(c.some(b=>!b)) return null;
    const tip=new THREE.Object3D(); tip.position.copy(c[2].position).multiplyScalar(.9); c[2].add(tip); c.push(tip); f.push(c);
  }
  hand.updateWorldMatrix(true,true);
  const F=f[2][0].position.clone().normalize();
  const A=f[1][0].position.clone().sub(f[4][0].position); A.addScaledVector(F,-A.dot(F)).normalize();
  const N=new THREE.Vector3().crossVectors(F,A); const flip=hand.worldToLocal(worldOf(f[0][2])).dot(N)<0?-1:1; N.multiplyScalar(flip);
  return J[key]={hand,fingers:f,F,A,N,flip,len:f[2][0].position.length(),u:unitOf(J)};
}
function basisQ(x,y,z){ return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z)); }
/* turn `from` toward `to`, by no more than max radians */
function limitDir(from,to,max){ const a=from.angleTo(to); if(a<=max) return to;
  return from.clone().applyQuaternion(new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(from,to),max/a)); }
/* one finger: each joint in turn. With a ball (c, r) the joint's end goes onto it; without, it folds by `curl`. */
function bendFinger(H,i,dir,palmW,c,r,curl){
  const chain=H.fingers[i], thick=i?FINGER_T:THUMB_T; let prev=dir.clone();
  for(let k=0;k<3;k++){
    const bone=chain[k], child=chain[k+1], p=worldOf(bone), L=p.distanceTo(worldOf(child));
    let v;
    if(c){
      const n=p.clone().sub(c), d=n.length(); n.divideScalar(d);
      const t=prev.clone().addScaledVector(n,-prev.dot(n)).normalize();
      const rho=(r+thick[k])*H.u, sin=clamp((d*d+L*L-rho*rho)/(2*d*L),-1,1);
      v=t.multiplyScalar(Math.sqrt(1-sin*sin)).addScaledVector(n,-sin);
      if(k||i) v=limitDir(prev,v,i?BEND[k]:.9);
    } else {
      const bend=palmW.clone().addScaledVector(prev,-palmW.dot(prev)).normalize();
      const a=Array.isArray(curl)?curl[k]:curl;
      v=prev.clone().multiplyScalar(Math.cos(a)).addScaledVector(bend,Math.sin(a));
    }
    aimChild(bone,child,p.addScaledVector(v,L));
    prev=v;
  }
}
function fpArms(){
  const group=new THREE.Group(); group.name='fpArms';
  const rig=build(LOOK,{player:true}); group.add(rig);
  const state={L:{hide:false,curl:0},R:{hide:false,curl:0}};
  let whole=false;
  /* chase view: the same figure, head and legs too, standing where your eyes are. Called before the hands each frame. */
  function body(on,o){
    const was=whole; whole=!!on; if(was&&!whole&&ready()) resetSkin(rig.userData);      /* back to first person: stand the figure straight again */
    seat(); if(!whole||!ready()) return;
    const K=rig.userData; o=o||{};
    resetSkin(K); rig.position.set(0,0,0); group.updateWorldMatrix(true,true); rig.updateWorldMatrix(true,true);
    const p=worldOf(K.head); group.worldToLocal(p); rig.position.set(-p.x,-p.y-.02,-p.z); group.updateWorldMatrix(true,true);
    const k=mk(K), G=bodyOf(K), dip=o.dip||0; G.sz=K.fig.scale.z;
    const g=GAIT.at(o.v!=null?o.v:speedOf({amp:o.amp}),o.phase||0,G), still=1-g.q;
    K.fig.position.y=-dip; K.fig.updateWorldMatrix(true,true);
    const pit=figAxis(K.fig,1,0,0); addWorldRot(K.spine2,pit,-Math.max(0,dip)*.8);
    /* the feet stay on the floor as the hips drop; a shooter's right foot a little ahead */
    const floor=Math.min(0,dip)*-.5+Math.max(0,dip)/K.fig.scale.y;
    if(g.hip.y||g.hip.x) shiftHips(K,g.hip.x,g.hip.y,0);
    g.L.y+=floor; g.R.y+=floor; g.L.z+=.03*still; g.R.z-=.08*still; g.L.x=mixN(g.L.x,-.13*k,still); g.R.x=mixN(g.R.x,.13*k,still); legsTo(K,g);
    armToSkin(K,'L',-.24*k,.86*k,-.04*k); relax(K,'L',.35);
    armToSkin(K,'R',.24*k,.86*k,-.04*k); relax(K,'R',.35);
    rig.updateWorldMatrix(true,true);
  }
  function seat(){
    const J=rig.userData; if(!J||!J.fig) return;
    if(J.skinned&&J.spec&&lookKey(J.spec)!==lookKey(LOOK)){
      const vis=rig.visible; mount(rig,LOOK,{player:true}); rig.visible=vis;
    }
    const K=rig.userData; if(!K||!K.fig) return;
    rig.rotation.set(0,0,0);
    if(whole){ rig.traverse(o=>{ if(!o.isMesh) return; o.frustumCulled=false; o.renderOrder=12; o.visible=true; }); if(K.head) K.head.scale.setScalar(1); return; }
    rig.position.set(0,0,0);
    group.updateWorldMatrix(true,true); rig.updateWorldMatrix(true,true);
    if(K.head){ const p=new THREE.Vector3(); K.head.getWorldPosition(p); group.worldToLocal(p); rig.position.set(-p.x,-p.y-.02,-p.z); K.head.scale.setScalar(.001); }
    else rig.position.y=-eye();
    rig.traverse(o=>{ if(!o.isMesh) return; o.frustumCulled=false; o.renderOrder=3;
      const nm=((o.name||'')+' '+(o.material&&o.material.name||'')).toLowerCase();
      o.visible=!/head|hair|opacity_2|opacity_3/.test(nm); });
  }
  function ready(){ const J=rig.userData; return !!(J&&J.skinned&&J.shL&&J.handL&&J.shR&&J.handR); }
  function worldDir(v){ group.updateWorldMatrix(true,false); return new THREE.Vector3(v[0],v[1],v[2]).transformDirection(group.matrixWorld).normalize(); }
  function worldPt(v){ group.updateWorldMatrix(true,false); return group.localToWorld(new THREE.Vector3(v[0],v[1],v[2])); }
  function setHandWorld(hand,wq){ const pq=new THREE.Quaternion(); if(hand.parent) hand.parent.getWorldQuaternion(pq); hand.quaternion.copy(pq.invert().multiply(wq)); hand.updateWorldMatrix(true,true); }
  function restArm(J,side){
    const top=side==='L'?J.shL:J.shR;
    top.traverse(o=>{ if(o.isBone&&o.userData.rq) o.quaternion.copy(o.userData.rq); });
  }
  /* Put a hand somewhere: fingers along `finger`, palm facing `palm`. `at` is where the wrist goes, or (with a ball) where
     the middle of the palm goes. */
  function place(side,finger,palm,pole,ball,at,curl){
    if(!ready()){ seat(); return; }
    seat();
    const J=rig.userData; restArm(J,side); rig.updateWorldMatrix(true,true);
    let c=null, wrist;
    if(ball){ c=worldPt(ball.c); ballHand(J,side,c,ball.r,worldDir([-palm[0],-palm[1],-palm[2]]),worldDir(finger),worldPt(pole)); }
    else { const h=setHand(J,side,worldDir(finger),worldDir(palm),worldPt(at),worldPt(pole)); if(h) fingersOut(h,null,0,curl,.5); }
    rig.updateWorldMatrix(true,true);
  }
  /* a dart between thumb and first finger, pointing ahead; `at` is where its barrel is */
  function pinch(at,pole){
    if(!ready()){ seat(); return; }
    seat();
    const J=rig.userData; restArm(J,'R'); rig.updateWorldMatrix(true,true);
    const F=worldDir([-.10,.80,-.60]), N=worldDir([-1,-.10,-.10]), want=worldPt(at), pl=worldPt(pole);
    const u=unitOf(J); let wrist=want.clone().addScaledVector(F,-.11*u), h=null;
    for(let pass=0;pass<3;pass++){
      restArm(J,'R'); rig.updateWorldMatrix(true,true);
      h=setHand(J,'R',F,N,wrist,pl); if(!h) return;
      const H=h.H; [[2,[.85,.9,.6]],[3,[1.1,1.2,.8]],[4,[1.3,1.35,.9]]].forEach(f=>bendFinger(H,f[0],spreadDir(h,FAN[f[0]]*.4),h.N,null,0,f[1]));
      bendFinger(H,1,spreadDir(h,.15),h.N,null,0,[.75,.8,.45]);
      bendFinger(H,0,h.A.clone().addScaledVector(h.F,.9).addScaledVector(h.N,.6).normalize(),h.N,null,0,.15);
      const tip=worldOf(H.fingers[1][3]); reachTip(H.fingers[0],tip.clone().addScaledVector(h.N,.004*u),8);
      const mid=tip.add(worldOf(H.fingers[0][3])).multiplyScalar(.5);
      wrist.add(want.clone().sub(mid));
    }
    rig.updateWorldMatrix(true,true);
  }
  /* a cup, a cone: held round, `at` on its middle line, `along` up it. Gives back where the middle of the hold really is (eye frame) */
  function grip(side,at,along,palm,pole,r,fold){
    if(!ready()){ seat(); return null; }
    seat(); const J=rig.userData; restArm(J,side); rig.updateWorldMatrix(true,true);
    const h=shaftHand(J,side,worldPt(at),worldDir(along),worldDir(palm),worldPt(pole),r,fold); if(!h) return null;
    const p=group.worldToLocal(gripPoint(h,r)); return [p.x,p.y,p.z];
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
    if(J.head) J.head.scale.setScalar(whole?1:.001);
    rig.updateWorldMatrix(true,true);
  }
  function hand(side){
    const fingers={rotation:{}};
    Object.defineProperty(fingers.rotation,'x',{get(){ return state[side].curl; },set(v){ state[side].curl=v; if(ready()) curlFingers(fingerBones(rig.userData.model,side),state[side].hide?-.2:v); }});
    return {fingers,set(wrist,rot,pole){ aim(side,wrist,rot||[0,0,0],pole); },
      /* hold a ball: `from` points from the ball's middle to the palm, `finger` is where the fingers head */
      hold(center,radius,from,finger,pole){ const l=Math.hypot(from[0],from[1],from[2]), n=[from[0]/l,from[1]/l,from[2]/l];
        const palm=[center[0]+n[0]*(radius+PALM_T),center[1]+n[1]*(radius+PALM_T),center[2]+n[2]*(radius+PALM_T)];
        place(side,finger,[-n[0],-n[1],-n[2]],pole,{c:center,r:radius},palm,0); },
      /* an empty hand: wrist position, finger and palm directions, how far the fingers fold */
      pose(wrist,finger,palm,pole,curl){ place(side,finger,palm,pole,null,wrist,curl==null?.25:curl); },
      pinch(at,pole){ pinch(at,pole); },
      grip(at,along,palm,pole,r,fold){ return grip(side,at,along,palm,pole,r,fold); },
      show(v){ state[side].hide=!v; }};
  }
  function drop(){ const i=listeners.indexOf(seat); if(i>=0) listeners.splice(i,1); dispose(rig); }
  seat();
  listeners.push(seat);
  return {group,R:hand('R'),L:hand('L'),rig,drop,body};
}
function dispose(root){ const i=live.indexOf(root); if(i>=0) live.splice(i,1); dropFig(root); }

/* another person of their own (js/enh/crowd.js): any height, not tied to ⚙️ Player, null until the model has loaded */
function extra(female,height,o){                       /* o: {gear: skates and a stick, look: his clothes} (the other team, js/enh/rink.js) */
  const src=female?SRC_F:SRC, met=female?FEMALE:MALE; if(!src) return null;
  const root=new THREE.Group(), fig=buildSkin(Object.assign({},o&&o.look,{model:female?'female':'male'}),{gear:!!(o&&o.gear)},src,met), s=height/met.h; fig.scale.set(s,s,s); root.add(fig);
  const J=fig.userData; J.root=root; root.userData=J; standSkin(J); return root;
}
/* sitting on a seat `seat` metres up, feet on the floor, hands in front */
function sit(root,seat){ const J=root.userData; if(!J||!J.skinned) return;
  const s=J.fig.scale.y, k=mk(J), y0=seat-J.met.hip*s; resetSkin(J); J.fig.position.y=y0; J.fig.updateWorldMatrix(true,true);
  const floor=-y0/s+ank(J);
  legToSkin(J,'L',-.11*k,floor,-.40*k,0); legToSkin(J,'R',.11*k,floor,-.40*k,0);
  armToSkin(J,'L',-.13*k,J.met.hip+.16,-.30*k,[-.36*k,J.met.hip+.22,.08]); armToSkin(J,'R',.13*k,J.met.hip+.16,-.30*k,[.36*k,J.met.hip+.22,.08]);
  relax(J,'L',.3); relax(J,'R',.3); placeWrist(J);
}
/* ---------- people who do things (js/enh/shops.js) ----------
   One arm over whatever pose the figure is in. Everything is in the figure's own frame, metres: x right, y up, z minus = ahead.
   a = {at, t: how much of it (0..1), and either r (hold something this thick; along = which way it stands, palm, fold) or finger + palm + curl (a free hand)}.
   With r it gives back where the middle of the hold really is. */
const ARMB={};
const cupFold=r=>{ const t=clamp((r-.02)/.018,0,1); return [mixN(.95,.62,t),mixN(1.2,.8,t),mixN(.9,.6,t)]; };   /* the thinner it is, the more the fingers close */
function arm(root,side,a){
  const J=root.userData; if(!J||!J.skinned||!a) return null; const sx=side==='L'?-1:1, t=a.t==null?1:a.t; if(t<=.002) return null;
  root.updateWorldMatrix(true,true); const top=side==='L'?J.shL:J.shR, bones=J['arm'+side]||(J['arm'+side]=(()=>{ const b=[]; top.traverse(o=>{ if(o.isBone) b.push(o); }); return b; })()), was=t<.998?bones.map(b=>b.quaternion.clone()):null;
  for(const b of bones) if(b.userData.rq) b.quaternion.copy(b.userData.rq); top.updateWorldMatrix(true,true);
  const pt=v=>root.localToWorld(new THREE.Vector3(v[0],v[1],v[2])), dir=v=>new THREE.Vector3(v[0],v[1],v[2]).transformDirection(root.matrixWorld);
  const pole=pt(a.pole||[sx*.62,a.at[1]-.42,.12]); let h;
  if(a.r!=null) h=shaftHand(J,side,pt(a.at),dir(a.along||[0,1,0]),dir(a.palm||[-sx,0,-.25]),pole,a.r,a.fold||cupFold(a.r));
  else { h=setHand(J,side,dir(a.finger||[0,-.2,-1]),dir(a.palm||[-sx,-.4,0]),pt(a.at),pole); if(h) fingersOut(h,null,0,a.curl==null?.3:a.curl,.4); }
  if(was){ bones.forEach((b,i)=>{ const q=b.quaternion.clone(); b.quaternion.copy(was[i]).slerp(q,t); }); top.updateWorldMatrix(true,true); }
  if(!h||a.r==null) return null;
  const H=h.H, q=new THREE.Quaternion(); H.hand.getWorldQuaternion(q); h.F=H.F.clone().applyQuaternion(q); h.N=H.N.clone().applyQuaternion(q);
  const p=root.worldToLocal(gripPoint(h,a.r)); return [p.x,p.y,p.z]; }
/* the whole figure: walking or standing (gv, phase), sat down by `sit` (0..1) on a seat `seat` metres up, leaning ahead, turned at the
   waist, the head toward look = [left +, up +], then the arms L and R. Gives back where each hand holds its thing: {L, R} */
function act(root,st){
  const J=root.userData; if(!J||!J.skinned) return {}; const s=J.fig.scale.y, k=mk(J), t=st.sit||0;
  gaitSkin(J,{gv:st.gv||0,phase:st.gv?st.phase:PH0});
  if(t>0){ const y0=(st.seat-J.met.hip*s)*t; J.fig.position.y=y0; J.fig.updateWorldMatrix(true,true); const floor=((st.foot||0)*t-y0)/s+ank(J);
    const pd=st.pedal, py=pd==null?0:.085*Math.sin(pd), pz=pd==null?0:.085*Math.cos(pd);   /* on a bike the feet go round */
    legToSkin(J,'L',-.11*k,floor+py/s,(-.40+pz)*k*t,0); legToSkin(J,'R',.11*k,floor-py/s,(-.40-pz)*k*t,0);
    if(!st.L) armToSkin(J,'L',-.14*k,mixN(.86*k,J.met.hip+.12,t),-.30*k*t,[-.36*k,J.met.hip+.22,.08]); if(!st.R) armToSkin(J,'R',.14*k,mixN(.86*k,J.met.hip+.12,t),-.30*k*t,[.36*k,J.met.hip+.22,.08]); }
  const pit=figAxis(J.fig,1,0,0), yaw=figAxis(J.fig,0,1,0);
  if(st.lean){ addWorldRot(J.spine,pit,-st.lean*.55); addWorldRot(J.spine2,pit,-st.lean*.45); }
  if(st.twist){ addWorldRot(J.spine1,yaw,st.twist*.5); addWorldRot(J.spine2,yaw,st.twist*.5); }
  const y=(st.look?st.look[0]:0)-(st.twist||0), p=(st.look?st.look[1]:0)+(st.lean||0)*.8;
  if(y||p){ const ax=pit.clone().applyAxisAngle(yaw,st.look?st.look[0]:0); for(const [b,w] of [[J.neck,.45],[J.head,.55]]){ addWorldRot(b,yaw,y*w); addWorldRot(b,ax,p*w); } }
  const o={L:arm(root,'L',st.L),R:arm(root,'R',st.R)}; placeWrist(J); return o; }

/* ---------- an apron ----------
   Cut from the figure's own clothes: the part of its surface in front, moved out by a few millimetres and moving with the same bones, so
   it can't stick out or sink in. The picture on it (its outline, pocket, stitches) is laid on flat from the front. */
function apronCut(J){ const key='apron'+(J.met&&J.met.key||J.gender); if(ARMB[key]) return ARMB[key];
  resetSkin(J); const root=J.root, v=new THREE.Vector3(), out=[], k=J.fig.scale.y*mk(J)*MODEL_H, kx=k*J.fig.scale.x/J.fig.scale.y; root.updateWorldMatrix(true,true); root.updateMatrixWorld(true); const inv=root.matrixWorld.clone().invert();
  J.model.traverse(m=>{ if(!m.isSkinnedMesh) return; const nm=(Array.isArray(m.material)?m.material.map(q=>q.name).join(' '):m.material&&m.material.name||'').toLowerCase(); if(/head|hair|opacity/.test(nm)) return;
    const g=m.geometry, n=g.attributes.position.count, P=[], arm=m.skeleton.bones.map(b=>/upperarm|forearm|hand|finger/i.test(b.name)), si=g.attributes.skinIndex, sw=g.attributes.skinWeight, W=[];
    for(let i=0;i<n;i++){ m.boneTransform(i,v); v.applyMatrix4(m.matrixWorld).applyMatrix4(inv); P.push([v.x/kx,v.y/k,v.z/kx]); let w=0; for(const c of ['getX','getY','getZ','getW']) if(arm[si[c](i)]) w+=sw[c](i); W.push(w); }
    const I=g.index?g.index.array:Array.from({length:n},(_,i)=>i), idx=[], map=new Map(), at=i=>{ let q=map.get(i); if(q==null) map.set(i,q=map.size); return q; };
    for(let i=0;i<I.length;i+=3){ const a=I[i],b=I[i+1],c=I[i+2], A=P[a],B=P[b],C=P[c], y=(A[1]+B[1]+C[1])/3; if(y<.44||y>.86||W[a]>.35||W[b]>.35||W[c]>.35||Math.max(Math.abs(A[0]),Math.abs(B[0]),Math.abs(C[0]))>.14) continue;
      const nz=(B[0]-A[0])*(C[1]-A[1])-(B[1]-A[1])*(C[0]-A[0]); if(nz>=0) continue;      /* facing ahead (-z) only */
      idx.push(at(a),at(b),at(c)); }
    if(!idx.length) return; const src=[...map.keys()], G=new THREE.BufferGeometry(), N=g.attributes.normal;
    /* metres of this geometry's own units */
    const e=(()=>{ const a=I[0], b=I[1], p=g.attributes.position, d=Math.hypot(p.getX(a)-p.getX(b),p.getY(a)-p.getY(b),p.getZ(a)-p.getZ(b)), D=Math.hypot(P[a][0]-P[b][0],P[a][1]-P[b][1],P[a][2]-P[b][2])*k; return d/(D||1); })();
    const pos=[],nor=[],uv=[],sI=[],sW=[]; for(const i of src){ const x=N.getX(i),y=N.getY(i),z=N.getZ(i), p=g.attributes.position; pos.push(p.getX(i)+x*.009*e,p.getY(i)+y*.009*e,p.getZ(i)+z*.009*e); nor.push(x,y,z); uv.push(.5-P[i][0]/.28,(P[i][1]-.44)/.42); sI.push(si.getX(i),si.getY(i),si.getZ(i),si.getW(i)); sW.push(sw.getX(i),sw.getY(i),sw.getZ(i),sw.getW(i)); }
    G.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); G.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3)); G.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); G.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(sI,4)); G.setAttribute('skinWeight',new THREE.Float32BufferAttribute(sW,4)); G.setIndex(idx);
    out.push([m.name,G]); });
  return ARMB[key]=out; }
function apron(root,mat){ const J=root.userData; if(!J||!J.skinned) return []; J.root=root; const made=[], cut=apronCut(J);
  const all=[]; J.model.traverse(m=>{ if(m.isSkinnedMesh) all.push(m); });
  for(const [nm,G] of cut){ const m=all.find(q=>q.name===nm); if(!m) continue; const a=new THREE.SkinnedMesh(G,mat); a.name='apron'; a.position.copy(m.position); a.quaternion.copy(m.quaternion); a.scale.copy(m.scale); a.bind(m.skeleton,m.bindMatrix); a.frustumCulled=false; m.parent.add(a); made.push(a); }
  return made; }
window.PEOPLE={
  headPic:female=>{ let t=null; const s=female?SRC_F:SRC; if(s) s.traverse(m=>{ if(m.isMesh&&!Array.isArray(m.material)&&/head/i.test(m.material.name)) t=m.material.map; }); return t; },      /* the painted head, null until the model has loaded */
  extra, sit, act, arm, apron, cupFold,
  look:()=>sanitize(LOOK), set:setLook, build, attach, mount, pose, wave, golf, bowl, eye,
  mat:name=>playerMats()[name]||null, fpArms,
  onChange:fn=>{ listeners.push(fn); },
  open:()=>window.PLAYER&&PLAYER.open(), dispose, DEFAULT, fromSaved,
  ready:()=>LOAD,
  heights:{hip:HIP0*(LOOK.height/MODEL_H),ankle:ANKLE0*(LOOK.height/MODEL_H),thigh:.40,shin:.40}
};
})();
