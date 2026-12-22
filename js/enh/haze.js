/* Distance haze and real fog (owner 2026-12-21, "start phase 3"; the review found the horizon was always a hard edge: this MapLibre has no
   sky / fog, map.setSky does nothing). Air you look through takes the colour of the horizon, more the farther you look. It is drawn in the
   car layer, over the map, in three parts, each with the haze for its own distance:
     the ground and sky: one backdrop behind everything, from where each line of sight meets the ground (a clear sky keeps its blue and sun);
     the buildings: traffic.js's invisible blockers (OCC) are painted with it, so a near house stays clear and the street behind it fades;
     the traffic: its paints are mixed toward it (tint).
   How far you see (V, metres): a clear day from the setting; rain and snow shorten it; fog takes it from the weather (real visibility from
   Open-Meteo, or the ⚙️ Weather pick), down to ~100 m. Colour: the horizon's own, day, dusk and night (atmos.js AT.hor).
   ⚙️ View > Distance haze: Off, Light (default), Full. Off, or in the air: atmos.js's flat fog band as before. */
(()=>{
'use strict';
const AT=YD.AT; if(!AT) return;
let lvl='light'; try{ const v=localStorage.getItem('ydHaze'); if(v==='off'||v==='light'||v==='full') lvl=v; }catch(e){}
const V0={light:3300,full:1900};
const U={uM:{value:1},uV:{value:5000},uC:{value:new THREE.Color(0xeaf3fb)},uK:{value:14},uE:{value:4000}};   // metres per unit, sight, colour, how fast the sky clears upward, how deep the sky counts
const HZ=`uniform float uM,uV; uniform vec3 uC; float hz(float d){ return 1.-exp(-pow(d/uV,1.25)); }\n`;
/* the car layer's canvas has premultiplied alpha; written as is (NoBlending), so pieces on top of each other never add up */
const mat=o=>new THREE.ShaderMaterial(Object.assign({uniforms:U,blending:THREE.NoBlending,side:THREE.DoubleSide},o));
const bMat=mat({vertexShader:`varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz-cameraPosition; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader:HZ+`varying vec3 vW; void main(){ float a=hz(length(vW.xz)*uM); gl_FragColor=vec4(uC*a,a); }`});
const inv=new THREE.Matrix4(), rot=new THREE.Matrix4(), bg=new THREE.Mesh(new THREE.PlaneGeometry(2,2),mat({depthWrite:false,uniforms:Object.assign({uI:{value:inv},uR:{value:rot}},U),
  vertexShader:`uniform mat4 uI,uR; varying vec3 vD; void main(){ vec4 p=uI*vec4(position.xy,-1.,1.); vD=mat3(uR)*(p.xyz/p.w); gl_Position=vec4(position.xy,.99999,1.); }`,
  fragmentShader:HZ+`uniform float uK,uE; varying vec3 vD; void main(){ vec3 d=normalize(vD); float g=d.y<-1e-5?cameraPosition.y*uM*length(d.xz)/(-d.y):1e6, a=hz(min(g,uE)); if(d.y>0.) a*=exp(-d.y*uK); gl_FragColor=vec4(uC*a,a); }`}));
bg.frustumCulled=false; bg.renderOrder=-9; bg.visible=false; scene.add(bg);
bg.onBeforeRender=(r,s,c)=>{ inv.copy(c.projectionMatrix).invert(); rot.copy(c.matrixWorld); };
/* the traffic: a paint is mixed toward the haze by how far off it is drawn */
const T0={value:0};
function hook(sh){ Object.assign(sh.uniforms,{uM:U.uM,uV:U.uV,uC:U.uC,uT:T0});
  sh.fragmentShader='uniform float uT;\n'+HZ+sh.fragmentShader.replace('#include <fog_fragment>','#include <fog_fragment>\n gl_FragColor.rgb=mix(gl_FragColor.rgb,uC,uT*hz(uM/gl_FragCoord.w));'); }
const seen=new WeakSet();
function tint(o){ o.traverse(c=>{ for(const m of [].concat(c.material||[])){ if(seen.has(m)) continue; seen.add(m);
  if(m.transparent||m.isShaderMaterial||Object.prototype.hasOwnProperty.call(m,'onBeforeCompile')) continue; m.onBeforeCompile=hook; m.needsUpdate=true; } }); }
let key='', plain=null, tT=0;
/* metres you can see: 1/e of the light gets through */
function sight(){ const W=AT.wx||{}, wet=W.type?Math.min(1.5,W.int||.5):0; let v=V0[lvl]/(1+(W.type==='snow'?1.6:.8)*wet)/(1+.35*(AT.cloud||0));
  if(W.fog>0) v=Math.min(v,60+2600*Math.pow(1-Math.min(1,W.fog),2)); return v; }
function indoors(){ return !!window.INDOORS||!!(window.WALK&&WALK.inside&&WALK.inside.rec); }
const active=()=>lvl!=='off'&&!flying()&&!indoors()&&!(POWER&&sight()>1500);   /* Battery graphics: only when it is foggy (a clear day's haze costs ~3 ms a frame on a UHD 620) */
FRAME_HOOKS.push(function haze(){
  const on=active(), O=window.TRAFFIC&&TRAFFIC.occMesh(); let ch=false; if(bg.visible!==on){ bg.visible=on; T0.value=on?1:0; ch=true; if(AT.apply) AT.apply(); }
  if(O){ if(O.material!==bMat) plain=O.material; const w=on?bMat:plain; if(w&&O.material!==w){ O.material=w; ch=true; } }
  if(!on) return ch;
  const now=performance.now(); if(now-tT>1000&&window.TRAFFIC&&TRAFFIC.state.group){ tT=now; tint(TRAFFIC.state.group); }   /* each second: the detailed models arrive after their car */
  const v=sight(), k=v.toFixed(0)+(AT.hor||''); U.uM.value=mpp(S.lat,S.zoom);
  if(k!==key){ key=k; ch=true; U.uV.value=v; if(AT.hor) U.uC.value.set(AT.hor); U.uK.value=v<600?3:v<1800?7:14; U.uE.value=v<1000?v*4:4000; }
  return ch; });
/* the mirrors and the reversing camera draw the car layer over a backdrop of their own */
function hold(h){ bMat.colorWrite=!h; bg.visible=!h&&active(); }
/* ⚙️ View > Distance haze */
const pk=document.getElementById('hazePick');
function paint(){ if(pk) for(const b of pk.children) b.classList.toggle('on',b.dataset.h===lvl); }
function set(v){ if(v!=='off'&&!V0[v]) return; lvl=v; try{ localStorage.setItem('ydHaze',v); }catch(e){} key=''; AT.lastKey=null; if(AT.apply) AT.apply(); paint(); dirty=true; }
if(pk) pk.addEventListener('click',e=>{ e.stopPropagation(); const b=e.target.closest('button[data-h]'); if(b) set(b.dataset.h); });
paint();
window.HAZE={set,active,sight,tint,hold,get level(){ return lvl; },mesh:bg};
})();
