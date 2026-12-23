/* Crowd: the people nearest you in a school are drawn with the person model (js/enh/people.js) in their own colours; everyone else stays the
   light figure walk.js makes. Trial (owner 2026-12-21). A figure's look (sex, height, skin, hair, shirt, jeans) is the light figure's own, so
   nobody changes colour as you walk up. Their face, hair style, beard, glasses, hat and build are their own (js/enh/faces.js). */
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
/* the back of her neck, below the hair (0 hair .. 1 skin) */
const nape=y=>{ const t=Math.max(0,Math.min(1,(y-196)/34)); return t*t*(3-2*t); }, skinAt=(x,y,fem)=>fem&&y<300?Math.max(y<150?oval(x,y,256,185,113,118):face(x,y)*(y<185?Math.max(oval(x,y,256,185,113,118),(y-150)/35):1),nape(y)):face(x,y);      /* her hairline a little lower than the pulled-back hair in the photo */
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
  else if(part==='head'){ if(fem) for(let y=48;y<106;y++) for(let X=0;X<512;X++) if(X<50||X>462){ const i=(y*512+X)*4, q=(y*512+(X<50?54+(X*7)%22:458-((511-X)*7)%22))*4; if(lum(d[i],d[i+1],d[i+2])<95) for(let c=0;c<3;c++) d[i+c]=d[q+c]; }   /* the black band of her tail: hair, for the styles without one */
    L=[
    layer('skin',(X,y,r,g,b)=>r+g+b>60&&skinAt(X,y,fem)>0?1:0,true),
    layer('hair',(X,y,r,g,b)=>{ if(r+g+b<30) return 0; if(y>=300) return fem&&X>240&&!face(X,y)?1:0; return 1-skinAt(X,y,fem); })]; }
  else L=[layer('hair',(X,y)=>fem&&X>370&&y>440?0:1)];                       /* not her eyelashes */
  return BASE[key]={data:d,layers:L}; }
function recolor(B,o){ const out=new Uint8ClampedArray(B.data), src=B.data;
  for(const L of B.layers){ if(o[L.of]==null) continue; const t=rgb(o[L.of]), at=L.at, w=L.w, l=L.l;
    for(let c=0;c<3;c++){ const to=t[c], k=to/L.base[c];
      for(let n=0;n<at.length;n++){ const i=at[n]+c; out[i]+=((L.ratio?src[i]*k:to*l[n])-out[i])*w[n]; } } }
  return out; }
/* eyes and lips, on a head of 512 */
function features(d,fem,f){ const dot=(cx,cy,r,fn)=>{ for(let y=cy-r|0;y<=cy+r;y++) for(let x=cx-r|0;x<=cx+r;x++){ const q=Math.hypot(x-cx,y-cy)/r; if(q<=1) fn((y*512+x)*4,q); } };
  const e=rgb(f.eye); dot(134.5,477,10,(i,q)=>{ if(q<.36) return; const l=lum(d[i],d[i+1],d[i+2])/105, w=Math.min(1,(1-q)*4); for(let c=0;c<3;c++) d[i+c]+=(e[c]*Math.min(1.5,l)-d[i+c])*w; });
  if(f.lips!=null){ const t=rgb(f.lips); for(let y=196;y<222;y++) for(let x=226;x<286;x++){ const i=(y*512+x)*4, w=oval(x,y,256,208.5,26,9.5)*.62*Math.max(0,Math.min(1,(d[i]-d[i+1]-52)/26)); if(!w) continue; const l=lum(d[i],d[i+1],d[i+2])/135; for(let c=0;c<3;c++) d[i+c]+=(t[c]*l-d[i+c])*w; } } }
const headArgs=o=>[{skin:o.skin,hair:o.face.gray==null?o.hair:o.face.gray,hairStyle:o.face.style,beard:o.face.beard,beardC:null},true,q=>features(q,false,o.face)];
function paint(part,fem,o,src){ const f=o.face; let d; if(part==='head'&&!fem&&f&&window.PLAYER&&PLAYER.headPaint){ d=o.paint; if(d){ o.paint=null; return d; } return PLAYER.headPaint(src,...headArgs(o)); }
  if(part==='hair'&&!fem&&f&&window.PLAYER&&PLAYER.hairPaint) return PLAYER.hairPaint(src,o,true);
  d=recolor(layersOf(part,fem,src.image),o); if(part==='head'&&f) features(d,fem,f);
  const c=document.createElement('canvas'); c.width=c.height=512; c.getContext('2d').putImageData(new ImageData(d,512,512),0,0); const t=new THREE.CanvasTexture(c); t.flipY=src.flipY; t.wrapS=src.wrapS; t.wrapT=src.wrapT; t.encoding=THREE.LinearEncoding; return t; }
function dressAs(rig,fem,o){ const mats=[]; const own=o; if(o.face&&o.face.gray!=null) o=Object.assign({},o,{hair:o.face.gray});
  rig.traverse(m=>{ if(!m.isMesh||m.name==='head_wear') return; for(const mt of Array.isArray(m.material)?m.material:[m.material]){ const src=mt.map; if(!src||!src.image) continue;
    const part=/opacity/i.test(mt.name)?'hair':/head/i.test(mt.name)?'head':'body', t=paint(part,fem,o,src); mt.map=t;
    if(mt.emissive){ mt.emissive.setHex(0x3a3a3a); mt.emissiveMap=t; } mt.needsUpdate=true; mats.push(mt); } });
  own.paint=null; return mats; }
/* somebody's face, and his head painted a little every frame (it takes 50 ms or more): true once make(o) is quick */
let nth=0;
function ready(o,here){ const F=window.FACES; if(!F||!window.PEOPLE||!PEOPLE.headPic) return true;
  if(!o.face){ let i=0; const id=F.hash([o.h,o.skin,o.hair,o.top,o.jeans]); o.face=F.meet(()=>Object.assign({},o,{face:F.roll(F.rng(id+977*i++),o,{young:!!o.young})}),here||[]).face; }
  if(o.fem||o.paint||!window.YD||!window.PLAYER||!PLAYER.headSteps) return true; const src=PEOPLE.headPic(false); if(!src||!src.image) return false;
  if(!o.busy){ o.busy=true; const done=t=>{ o.paint=t; o.busy=false; }; YD.job('face '+(++nth),function*(){ let t=null; try{ t=yield* PLAYER.headSteps(src,...headArgs(o)); } finally{ done(t); } }); }
  return false; }
function make(o){ const P=window.PEOPLE, rig=P&&P.extra&&P.extra(o.fem,o.h); if(!rig) return null;
  rig.rotation.y=Math.PI;                                  /* the light figures face +z, the model -z */
  const F=window.FACES; let own=[]; if(F&&!o.face) o.face=F.roll(F.rng(F.hash([o.h,o.skin,o.hair,o.top,o.jeans])),o,{young:!!o.young});
  if(F) try{ own=F.put(rig.userData,o); }catch(e){ console.warn('face',e); }
  const mats=dressAs(rig,o.fem,o);
  if(own.worn) own.worn.traverse(q=>{ const m=q.isMesh&&q.material; if(!m||mats.indexOf(m)>=0) return; if(!(m.opacity<1)){ m.transparent=false; m.emissive.copy(m.color).multiplyScalar(.227); m.emissiveMap=m.map; } mats.push(m); });      /* lit like the rest of them */
  window.PEOPLE.pose(rig,{amp:0}); rig.userData.crowd={mats,own,pose:''}; return rig; }
function free(rig){ const C=rig.userData.crowd; if(rig.parent) rig.parent.remove(rig);
  for(const m of C?C.mats:[]){ const at=lights?lights.indexOf(m):-1; if(at>=0) lights.splice(at,1); if(m.map&&m.map.image&&m.map.image.width===512) m.map.dispose(); m.dispose(); }      /* 512: their own picture; the strands of long hair are shared */
  for(const g of C&&C.own||[]) g.dispose();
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
    if(!U.full){ if(built) continue; U.look.young=true; if(!ready(U.look,chosen.filter(q=>q!==f).map(q=>q.userData.look))) continue; const rig=make(U.look); if(!rig) continue; built=true;
      if(lights&&lights.length) for(const m of rig.userData.crowd.mats){ m.emissiveIntensity=lights[0].emissiveIntensity; lights.push(m); } U.full=rig; f.add(rig); changed=true; }
    if(!U.full.visible||U.F.visible){ lightUp(f,true); changed=true; }
    const C=U.full.userData.crowd;
    if(U.walk!=null){ const n=chosen.indexOf(f); if(C.pose!=='walk'||(moved<4&&(chosen.length<=4||(n+turn)%3===0))){ window.PEOPLE.pose(U.full,{phase:U.walk,gv:1.1,cycle:1.14}); C.pose='walk'; moved++; } changed=true; }
    else { const want=U.sit?'sit':'stand'; if(C.pose!==want){ if(U.sit) window.PEOPLE.sit(U.full,.46); else window.PEOPLE.pose(U.full,{amp:0}); C.pose=want; changed=true; } } }
  if(changed&&typeof dirty!=='undefined') dirty=true; }
function drop(grp){ for(const f of grp.children){ const U=f.userData; if(U.full){ free(U.full); U.full=null; } } chosen=[]; clock=0; }
window.CROWD={tick,drop,make,ready,free,state:()=>({full:chosen.filter(f=>f.userData.full).length,near:chosen.length})};
})();
