/* Reverse lights (owner 2026-12-13: "we should have reverse lights for all cars in the appropriate spot").
   While you're in reverse (the shifter's R, or rolling backwards with the keys / touch) with the car switched on, a white
   lamp lights at each of the car's own reversing lamps, and after dark a soft white pool lights the ground behind it.
   Where the lamps are:
     3D models, in the model's own metres (x out from the middle, y up, z forward; mirrored for the other side) and lamp
     size, measured from each .glb: Model Y the inner part of each tail lamp (on the hatch); Javelin its own white backup
     lamps (material Backup); 70's Muscle Car the inner end of each tail lamp; Expedition the lower inner part of each corner
     lamp; snow plow beside each tail lamp.
     Photo cars, as fractions of the rear photo (y from the bottom): Explorer the clear inner part of each L-shaped tail
     lamp; Navigator the lower part of each corner lamp.
   The tractor and the snowmobile have no reversing lamps. window.REVLIGHTS = { on } */
(()=>{ try{
const MODEL={ explorer:[.70,.97,-2.43,.08,.05], explorerxlt:[.74,1.0,-2.42,.09,.06], explorerxltv2:[.74,1.0,-2.42,.09,.06], suv3:[.86,.80,-2.41,.09,.05], raptor:[.90,1.04,-2.91,.09,.07], escalade:[.70,.625,-2.57,.20,.04], timemachine:[.305,.715,-2.015,.05,.12], modely:[.45,1.045,-2.30,.12,.06], modelx:[.45,1.06,-2.45,.12,.05], javelin3d2:[.405,.645,-2.46,.14,.08], muscle70:[.44,.72,-2.43,.10,.08],
              expedition:[.78,1.17,-2.66,.12,.10], snowplow:[.84,.82,-3.51,.14,.12], garbagetruck:[1.0,1.45,-4.79,.10,.10], garbage:[.76,1.25,-4.37,.10,.10], garbage2:[.91,.95,-2.79,.09,.06], aviator:[.58,.61,-2.52,.14,.03], navi19:[.59,1.135,-2.56,.24,.035], navi23:[.62,1.085,-2.745,.13,.04] };
const PHOTO_AT={ explorerphoto:[[.107,.353],[.893,.353]], navigator:[[.059,.267],[.941,.267]] };
const R=window.REVLIGHTS={ on:false };
const tex=(()=>{ const c=document.createElement('canvas'); c.width=c.height=64; const x=c.getContext('2d'), g=x.createRadialGradient(32,32,1,32,32,32);
  g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(.35,'rgba(255,255,255,.75)'); g.addColorStop(1,'rgba(255,255,255,0)'); x.fillStyle=g; x.fillRect(0,0,64,64); return new THREE.CanvasTexture(c); })();
const poolTex=(()=>{ const c=document.createElement('canvas'); c.width=64; c.height=128; const x=c.getContext('2d'), im=x.createImageData(64,128), d=im.data;
  for(let j=0;j<128;j++) for(let i=0;i<64;i++){ const u=(i+.5)/64-.5, v=(j+.5)/128;            // v 0 = at the bumper, 1 = 5 m back
    const a=Math.max(0,1-v)**1.6*Math.exp(-Math.pow(u/(.22+.22*v),2))*Math.min(1,v*6), k=(j*64+i)*4; d[k]=255; d[k+1]=250; d[k+2]=240; d[k+3]=Math.round(a*150); }
  x.putImageData(im,0,0); return new THREE.CanvasTexture(c); })();
const L={host:null,key:null,items:[],pool:null};
function mat(){ return new THREE.MeshBasicMaterial({map:tex,color:0xfff4e4,transparent:true,depthTest:false,depthWrite:false,blending:THREE.AdditiveBlending,opacity:0}); }
function clear(){ for(const o of L.items){ if(o.parent) o.parent.remove(o); o.geometry.dispose(); o.material.dispose(); } L.items=[];
  if(L.pool){ if(L.pool.parent) L.pool.parent.remove(L.pool); L.pool.geometry.dispose(); L.pool.material.dispose(); L.pool=null; } L.host=null; L.key=null; }
function rearOf(md){ try{ car.updateMatrixWorld(true); const bb=new THREE.Box3().setFromObject(md.g);   // how far back the car's tail is, in the car group's frame (+z is back)
  return Math.max(car.worldToLocal(bb.max.clone()).z,car.worldToLocal(bb.min.clone()).z); }catch(e){ return 2.4; } }
function build(){
  const key=typeof CARKEY==='string'?CARKEY:'', c=typeof CARS==='object'&&CARS[key]; if(!c) return;
  const md=typeof MODELS==='object'&&MODELS[key];
  let host=null, back=2.4;
  if(MODEL[key]&&md&&md.g){ host=md.g; if(L.host===host) return; clear();
    const p=MODEL[key];
    for(const sd of [1,-1]){ const s=new THREE.Mesh(new THREE.PlaneGeometry(p[3],p[4]),mat()); s.position.set(sd*p[0],p[1],p[2]); s.rotation.y=Math.PI; s.renderOrder=12; host.add(s); L.items.push(s); }
    back=rearOf(md); }
  else if(PHOTO_AT[key]&&typeof PHOTO==='object'&&PHOTO.mesh&&PHOTO.key===key){ host=PHOTO.mesh; if(L.host===host) return; clear();
    host.geometry.computeBoundingBox(); const bb=host.geometry.boundingBox, W=bb.max.x-bb.min.x, H=bb.max.y-bb.min.y;
    for(const [fx,fy] of PHOTO_AT[key]){ const q=new THREE.Mesh(new THREE.PlaneGeometry(W*.095,W*.075),mat()); q.position.set(bb.min.x+fx*W,bb.min.y+fy*H,.03); q.renderOrder=12; host.add(q); L.items.push(q); } }
  else return;
  L.host=host; L.key=key;
  // the pool on the ground behind the car (after dark): 3.2 m wide, 5 m long, from the bumper back; in the car group (forward is -z)
  const pool=new THREE.Mesh(new THREE.PlaneGeometry(3.2,5),new THREE.MeshBasicMaterial({map:poolTex,transparent:true,depthWrite:false,opacity:0}));
  pool.rotation.x=-Math.PI/2; pool.position.set(0,.06,back+2.5); pool.visible=false; car.add(pool); L.pool=pool;   /* the texture's top (brightest) edge lies at the bumper */
}
const reversing=()=>mode==='car'&&!(window.IGN&&(IGN.state==='off'||IGN.state==='stop'))&&(S.sel==='R'||(!S.sel&&(S.v||0)<-.2));
FRAME_HOOKS.push(function revLights(){
  try{ if(L.key!==CARKEY||!L.host||!L.host.parent) build(); }catch(e){ return false; }
  const on=reversing(), night=typeof tailOff!=='undefined'&&tailOff.color.r>.7;
  const op=on?1:0, pop=on&&night?.75:0; let ch=false;
  for(const o of L.items) if(o.material.opacity!==op){ o.material.opacity=op; ch=true; }
  if(L.pool&&(L.pool.material.opacity!==pop)){ L.pool.material.opacity=pop; L.pool.visible=pop>0; ch=true; }
  R.on=on; return ch; });
{ const prev=window.onCarChange; window.onCarChange=k=>{ if(prev) prev(k); clear(); }; }
}catch(e){ console.warn('reverse lights',e); } })();
