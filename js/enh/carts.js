/* Curb carts (owner 2026-12-23): the wheeled garbage cart from his own "Garbage truck route" game, as a real 3D model
   (models/garbagecart.glb black lid, models/garbagecart-y.glb cream lid; tools/scooper-truck/build.py). roadside.js hands over
   the places beside the houses with CARTS.add({lng,lat,hd,lid}); this draws the nearest ones in the car layer.
   hd = the compass heading (radians) the cart's back, the wheel side, points to: toward the house. */
(function(){
  'use strict';
  const MAX=28, RANGE=90, FILE={b:'models/garbagecart.glb?v=2', y:'models/garbagecart-y.glb?v=2'};
  const C={ list:new Map(), ok:false, shown:0 }; window.CARTS=C;
  let G=null, TPL={}, LIVE=new Map(), t0=0;
  C.add=function(c){ const k=(c.lng*1e5|0)+'_'+(c.lat*1e5|0); if(!C.list.has(k)) C.list.set(k,{k,lng:c.lng,lat:c.lat,hd:c.hd,lid:c.lid==='y'?'y':'b'}); };
  /* js/enh/garbage.js (the Scooper's claws) picks carts up: c.held hides one here, c.empty marks one already emptied, and tpl() hands out the loaded model (its lid is a node called Lid) */
  C.tpl=function(kind){ const t=TPL[kind]; return t&&typeof t==='object'?t:null; };
  const rad=d=>d*Math.PI/180;
  function load(kind){
    if(TPL[kind]) return; TPL[kind]='loading';
    const go=()=>loadGLB(FILE[kind],gl=>{ TPL[kind]=gl.scene; C.ok=true; },e=>{ TPL[kind]='fail'; console.warn('curb cart model',e); });
    (window.gltfReady?gltfReady():Promise.reject()).then(()=>{ try{ go(); }catch(e){ TPL[kind]='fail'; } },()=>{ TPL[kind]='fail'; });
  }
  function frame(dt){
    if(typeof scene==='undefined'||typeof S==='undefined') return false;
    if(!G){ G=new THREE.Group(); G.visible=false; scene.add(G); }
    const on=!!C.list.size&&!(typeof flying==='function'&&flying());
    if(!on){ if(G.visible){ G.visible=false; return true; } return false; }
    load('b'); load('y');
    const px=S.lng*MLNG, py=S.lat*MLAT, m=mpp(S.lat,S.zoom), b=rad(S.camB), sb=Math.sin(b), cb=Math.cos(b);
    const near=[]; for(const c of C.list.values()){ const dx=c.lng*MLNG-px, dy=c.lat*MLAT-py, d=Math.hypot(dx,dy); if(d<RANGE&&!c.held) near.push([d,c,dx,dy]); }
    near.sort((a,z)=>a[0]-z[0]); near.length=Math.min(near.length,MAX);
    const want=new Set(near.map(n=>n[1].k));
    for(const [k,o] of LIVE) if(!want.has(k)){ G.remove(o); LIVE.delete(k); }
    let e0=null; if(map.terrain){ try{ e0=map.queryTerrainElevation([S.lng,S.lat]); }catch(e){} }
    for(const [d,c,dx,dy] of near){
      let o=LIVE.get(c.k); if(!o){ const T=TPL[c.lid]; if(!T||typeof T!=='object') continue; o=T.clone(true); LIVE.set(c.k,o); G.add(o); }
      let y=0; if(e0!=null){ try{ const e=map.queryTerrainElevation([c.lng,c.lat]); if(e!=null) y=(e-e0)/m; }catch(e){} }
      const f=dx*sb+dy*cb, r=dx*cb-dy*sb;
      o.position.set(r/m,y,-f/m); o.scale.setScalar(1/m); o.rotation.y=-(c.hd-b);
    }
    G.visible=LIVE.size>0; C.shown=LIVE.size; return true;
  }
  (window.YD&&YD.onReady?YD.onReady:fn=>fn())(function(){ try{ FRAME_HOOKS.push(frame); }catch(e){ console.warn('carts',e); } });
})();
