/* Crowd: the people nearest you in a school are drawn with the person model (js/enh/people.js) in their own colours; everyone else stays the
   light figure walk.js makes. Trial (owner 2026-12-21). A figure's look (sex, height, skin, hair, shirt, jeans) is the light figure's own, so
   nobody changes colour as you walk up. */
(function(){
'use strict';
const MAX=()=>[4,10,16][gfx('ppl')], FAR=22;   /* how many full people at once, and how near (m) */
const rgb=h=>[(h>>16)&255,(h>>8)&255,h&255];
const lum=(r,g,b)=>.3*r+.59*g+.11*b;
function canvasOf(img){ const c=document.createElement('canvas'); c.width=c.height=512; const x=c.getContext('2d'); x.drawImage(img,0,0,512,512); return [c,x]; }
function hueSat(r,g,b){ const hi=Math.max(r,g,b), lo=Math.min(r,g,b), d=hi-lo; if(!d) return [0,0,hi/255];
  let h=hi===r?((g-b)/d)%6:hi===g?(b-r)/d+2:(r-g)/d+4; h*=60; if(h<0) h+=360; return [h,d/hi,hi/255]; }
/* where things are on each model's pictures, in a 512 square */
const JEANS={male:[[0,0,155,226],[372,0,512,226]], female:[[0,286,170,500],[346,286,512,500]]};
const inBox=(x,y,b)=>x>=b[0]&&x<b[2]&&y>=b[1]&&y<b[3];
const oval=(x,y,cx,cy,rx,ry)=>{ const q=Math.hypot((x-cx)/rx,(y-cy)/ry); return q<.9?1:q>1.1?0:(1.1-q)/.2; };
const face=(x,y)=>Math.max(oval(x,y,256,185,128,135), oval(x,y,256,325,165,105), oval(x,y,124,190,28,45), oval(x,y,388,190,28,45));
/* what on each picture is jeans, shirt, skin or hair: worked out once for each model (slow), then every person is one quick pass */
const BASE={};
function layersOf(part,fem,img){ const key=(fem?'f':'m')+part; if(BASE[key]) return BASE[key];
  const [c,x]=canvasOf(img), im=x.getImageData(0,0,512,512), d=im.data, J=JEANS[fem?'female':'male'], skinBase=fem?[212,166,146]:[196,146,120];
  const layer=(of,pick,ratio)=>{ const at=[], w=[], l=[]; let sum=0;
    for(let y=0;y<512;y++) for(let X=0;X<512;X++){ const i=(y*512+X)*4, v=pick(X,y,d[i],d[i+1],d[i+2]); if(v>0){ const m=lum(d[i],d[i+1],d[i+2]); at.push(i); w.push(v); l.push(m); sum+=m; } }
    const avg=at.length?sum/at.length:1; return {of,ratio,base:skinBase,at:Int32Array.from(at),w:Float32Array.from(w),l:Float32Array.from(l,m=>of==='hair'?Math.min(1.6,m/avg):m/avg)}; };   /* light streaks in a ponytail stay near the hair's own colour */
  const inJ=(X,y)=>J.some(q=>inBox(X,y,q));
  let L;
  if(part==='body') L=[
    layer('jeans',(X,y,r,g,b)=>inJ(X,y)&&r+g+b>24?1:0),
    layer('top',(X,y,r,g,b)=>{ if(inJ(X,y)) return 0; const [h,s,v]=hueSat(r,g,b); return v>.12&&(fem?(h>320||h<9)&&s>.22:(h>340||h<13)&&s>.6)?1:0; }),
    layer('skin',(X,y,r,g,b)=>{ const [h,s,v]=hueSat(r,g,b); return h>=14&&h<40&&s>.18&&s<.7&&v>.3?1:0; },true)];
  else if(part==='head') L=[
    layer('skin',(X,y,r,g,b)=>r+g+b>60?face(X,y):0,true),
    layer('hair',(X,y,r,g,b)=>{ if(r+g+b<30) return 0; if(y>=300) return fem&&X>240&&!face(X,y)?1:0; return 1-face(X,y); })];
  else L=[layer('hair',()=>1)];
  return BASE[key]={data:d,layers:L}; }
function recolor(B,o){ const out=new Uint8ClampedArray(B.data), src=B.data;
  for(const L of B.layers){ const t=rgb(o[L.of]), at=L.at, w=L.w, l=L.l;
    for(let c=0;c<3;c++){ const to=t[c], k=to/L.base[c];
      for(let n=0;n<at.length;n++){ const i=at[n]+c; out[i]+=((L.ratio?src[i]*k:to*l[n])-out[i])*w[n]; } } }
  return out; }
function dressAs(rig,fem,o){ const mats=[];
  rig.traverse(m=>{ if(!m.isMesh) return; for(const mt of Array.isArray(m.material)?m.material:[m.material]){ const src=mt.map; if(!src||!src.image) continue;
    const part=/opacity/i.test(mt.name)?'hair':/head/i.test(mt.name)?'head':'body', B=layersOf(part,fem,src.image);
    const c=document.createElement('canvas'); c.width=c.height=512; c.getContext('2d').putImageData(new ImageData(recolor(B,o),512,512),0,0);
    const t=new THREE.CanvasTexture(c); t.flipY=src.flipY; t.wrapS=src.wrapS; t.wrapT=src.wrapT; t.encoding=THREE.LinearEncoding; mt.map=t;
    if(mt.emissive){ mt.emissive.setHex(0x3a3a3a); mt.emissiveMap=t; } mt.needsUpdate=true; mats.push(mt); } });
  return mats; }
function make(o){ const P=window.PEOPLE, rig=P&&P.extra&&P.extra(o.fem,o.h); if(!rig) return null;
  rig.rotation.y=Math.PI;                                  /* the light figures face +z, the model -z */
  rig.userData.crowd={mats:dressAs(rig,o.fem,o),pose:''}; return rig; }
function free(rig){ const C=rig.userData.crowd; if(rig.parent) rig.parent.remove(rig);
  for(const m of C?C.mats:[]){ const at=lights?lights.indexOf(m):-1; if(at>=0) lights.splice(at,1); if(m.map) m.map.dispose(); m.dispose(); }
  rig.traverse(o=>{ if(o.isSkinnedMesh&&o.skeleton.boneTexture) o.skeleton.boneTexture.dispose(); }); }
const lightUp=(f,on)=>{ const U=f.userData; U.F.visible=!on; if(U.full) U.full.visible=on; };
let clock=0, chosen=[], turn=0, lights=null;   /* lights: the room's own list of what its switches dim (walk.js ROOM.dimM) */
/* called every room tick while students are shown */
function tick(grp,dt,dim){ lights=dim||null; const figs=grp.children; let changed=false; clock-=dt;
  if(clock<=0){ clock=.4; const me=grp.worldToLocal(new THREE.Vector3()), dist=f=>Math.hypot(f.position.x-me.x,f.position.z-me.z);
    const next=figs.map(f=>[dist(f),f]).filter(a=>a[0]<FAR).sort((a,b)=>a[0]-b[0]).slice(0,MAX()).map(a=>a[1]);
    for(const f of chosen) if(next.indexOf(f)<0&&f.userData.full){ lightUp(f,false); changed=true; }
    chosen=next;
    const kept=figs.filter(f=>f.userData.full&&chosen.indexOf(f)<0); while(kept.length&&kept.length>MAX()){ const f=kept.pop(); free(f.userData.full); f.userData.full=null; } }
  let built=false, moved=0; turn++;                        /* posing costs about 1.5 ms each: at most four a tick */
  for(const f of chosen){ const U=f.userData;
    if(!U.full){ if(built) continue; const rig=make(U.look); if(!rig) continue; built=true;
      if(lights&&lights.length) for(const m of rig.userData.crowd.mats){ m.emissiveIntensity=lights[0].emissiveIntensity; lights.push(m); } U.full=rig; f.add(rig); changed=true; }
    if(!U.full.visible||U.F.visible){ lightUp(f,true); changed=true; }
    const C=U.full.userData.crowd;
    if(U.walk!=null){ const n=chosen.indexOf(f); if(C.pose!=='walk'||(moved<4&&(chosen.length<=4||(n+turn)%3===0))){ window.PEOPLE.pose(U.full,{phase:U.walk,gv:1.1,cycle:1.14}); C.pose='walk'; moved++; } changed=true; }
    else { const want=U.sit?'sit':'stand'; if(C.pose!==want){ if(U.sit) window.PEOPLE.sit(U.full,.46); else window.PEOPLE.pose(U.full,{amp:0}); C.pose=want; changed=true; } } }
  if(changed&&typeof dirty!=='undefined') dirty=true; }
function drop(grp){ for(const f of grp.children){ const U=f.userData; if(U.full){ free(U.full); U.full=null; } } chosen=[]; clock=0; }
window.CROWD={tick,drop,make,free,state:()=>({full:chosen.filter(f=>f.userData.full).length,near:chosen.length})};
})();
