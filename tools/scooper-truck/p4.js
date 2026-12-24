/* assemble: every instance = [builder, matrix]; returns {groups:{name:{mats:{mat:Float32Array}}}} in the artifact's coordinates */
const inst=(bd,M)=>{const out={};for(const[mat,d]of Object.entries(bd.p)){const a=new Float32Array(d.length);for(let i=0;i<d.length;i+=11){const p=ap(M,d[i],d[i+1],d[i+2]);const n=norm([M[0]*d[i+3]+M[4]*d[i+4]+M[8]*d[i+5],M[1]*d[i+3]+M[5]*d[i+4]+M[9]*d[i+5],M[2]*d[i+3]+M[6]*d[i+4]+M[10]*d[i+5]]);a.set(p,i);a.set(n,i+3);for(let k=6;k<11;k++)a[i+k]=d[i+k]}out[mat]=a}return out};
const cat=list=>{const o={};for(const m of list)for(const[k,a]of Object.entries(m)){(o[k]=o[k]||[]).push(a)}for(const k in o){const L=o[k].reduce((s,a)=>s+a.length,0),r=new Float32Array(L);let q=0;for(const a of o[k]){r.set(a,q);q+=a.length}o[k]=r}return o};
/* the stowed pose: claws flat, arms down. Every moving part is exported on its own, in its own frame, with the matrix it has at rest;
   js/enh/garbage.js moves them with the same maths as the owner's game */
const FLAT=PI/2,NEAR=1.78,SHUT=-.06,PYY=PY;
/* jjcodesnow 2026-12-23: "make the arches more towards the truck": the arches are squeezed toward the cab by KX and the bucket and claws move back with them (DX) */
const KX=1,DX=6.95-(3.8+3.15*KX),AM=mul(T(3.8,0,0),S(KX,1,1),T(-3.8,0,0));
const gm=mul(T(BX-DX,.62,NEAR));
const statics=[inst(body,I())];
for(const s of[-1,1])statics.push(inst(beacon,mul(T(4.3,3.12,s*.9))));
const ramM=s=>{const q=[3.8+(3.5-3.8)*KX,1.9],dx=q[0]-1,dy=q[1]-1.2,L=hypot(dx,dy);return mul(T(1,1.2,s*1.5),RZ(atan2(dy,dx)),S(L,1,1))};
/* stowed: the fingers lie flat along the bucket's side, one each side of the hub, as on the owner's photo (see FOLD in js/enh/garbage.js) */
const fm=s=>mul(gm,T(s*.1+.15,0,-.3),RY(s*FLAT),S(s,1,s<0?.8:.6));   /* and shorter, so they stay within the bucket's side (jjcodesnow: "not coming off the truck, on the bucket when flat") */
const JXX=JX-DX;
const parts={arms:[inst(arms,AM),I()],bucket:[inst(bucket,mul(T(-DX,0,0),T(0,.2,0),S(1,.85,1),T(0,-.2,0))),I()],ramL:[inst(ram,I()),ramM(-1)],ramR:[inst(ram,I()),ramM(1)],
 plate:[inst(plate,I()),gm],fingerL:[inst(finger2,I()),fm(-1)],fingerR:[inst(finger2,I()),fm(1)],bandL:[inst(bandM,I()),fm(-1)],bandR:[inst(bandM,I()),fm(1)],
 rail:[inst(rail,I()),T(JXX,.45,NEAR-.5-ARM)],rod:[inst(rod,I()),mul(T(JXX,.45,-1.1),S(1,1,max(.05,NEAR-.5-ARM+1.1)))],mast:[inst(mast,I()),T(JXX,PYY,NEAR-.5-ARM)],armM:[inst(armM,I()),T(JXX,PYY,NEAR-.5-ARM)]};
const wheels=[['Wheel_FL',3.95,1.04],['Wheel_FR',3.95,-1.04],['Wheel_RL',-1.65,.98],['Wheel_RR',-1.65,-.98],['Wheel_RL2',-.28,.98],['Wheel_RR2',-.28,-.98]];
const can={body:cat([inst(canMesh,I()),inst(canParts,I())]),lid:inst(lidMesh,I())};
const enc=a=>{let s='';const u=new Uint8Array(a.buffer);for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(s)};
const pack=o=>Object.fromEntries(Object.entries(o).map(([k,a])=>[k,enc(a)]));
window.RESULT={truck:pack(cat(statics)),parts:Object.fromEntries(Object.entries(parts).map(([k,[d,m]])=>[k,{d:pack(d),m}])),glass:pack(inst(glass,I())),wheel:pack(inst(wheel,I())),can:{body:pack(can.body),lid:pack(can.lid)},wheels,atlas:atlas.toDataURL('image/png')};
