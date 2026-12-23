/* assemble: every instance = [builder, matrix]; returns {groups:{name:{mats:{mat:Float32Array}}}} in the artifact's coordinates */
const inst=(bd,M)=>{const out={};for(const[mat,d]of Object.entries(bd.p)){const a=new Float32Array(d.length);for(let i=0;i<d.length;i+=11){const p=ap(M,d[i],d[i+1],d[i+2]);const n=norm([M[0]*d[i+3]+M[4]*d[i+4]+M[8]*d[i+5],M[1]*d[i+3]+M[5]*d[i+4]+M[9]*d[i+5],M[2]*d[i+3]+M[6]*d[i+4]+M[10]*d[i+5]]);a.set(p,i);a.set(n,i+3);for(let k=6;k<11;k++)a[i+k]=d[i+k]}out[mat]=a}return out};
const cat=list=>{const o={};for(const m of list)for(const[k,a]of Object.entries(m)){(o[k]=o[k]||[]).push(a)}for(const k in o){const L=o[k].reduce((s,a)=>s+a.length,0),r=new Float32Array(L);let q=0;for(const a of o[k]){r.set(a,q);q+=a.length}o[k]=r}return o};
const OPEN=.8,SZ=-.24,GZ=1.6,GY=.62,PYY=PY;
const gm=mul(T(BX,GY,GZ));
const statics=[inst(body,I()),inst(arms,I()),inst(bucket,I())];
for(const s of[-1,1])statics.push(inst(beacon,mul(T(4.3,3.12,s*.9))));
{const im=I(),q=[3.5,1.9,0],dx=q[0]-1,dy=q[1]-1.2,L=hypot(dx,dy);for(const s of[-1,1])statics.push(inst(ram,mul(T(1,1.2,s*1.5),RZ(atan2(dy,dx)),S(L,1,1))))}
statics.push(inst(rail,T(JX,.45,SZ)),inst(rod,mul(T(JX,.45,-1.1),S(1,1,max(.05,SZ+1.1)))),inst(mast,T(JX,PYY,SZ)),inst(armM,T(JX,PYY,SZ)),inst(plate,gm));
for(const s of[-1,1]){const fm=mul(gm,T(s*.4,0,-.42),RY(s*OPEN),S(s,1,1));statics.push(inst(finger2,fm),inst(bandM,fm))}
const wheels=[['Wheel_FL',3.95,1.04],['Wheel_FR',3.95,-1.04],['Wheel_RL',-1.65,.98],['Wheel_RR',-1.65,-.98],['Wheel_RL2',-.28,.98],['Wheel_RR2',-.28,-.98]];
const can={body:cat([inst(canMesh,I()),inst(canParts,I())]),lid:inst(lidMesh,T(0,1.045,.33))};
const enc=a=>{let s='';const u=new Uint8Array(a.buffer);for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(s)};
const pack=o=>Object.fromEntries(Object.entries(o).map(([k,a])=>[k,enc(a)]));
window.RESULT={truck:pack(cat(statics)),glass:pack(inst(glass,I())),wheel:pack(inst(wheel,I())),can:{body:pack(can.body),lid:pack(can.lid)},wheels,atlas:atlas.toDataURL('image/png')};
