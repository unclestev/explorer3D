/* Snowmobile (owner 2026-11-29: "lets create a snowmobile that is accessible when it is snowing and give it a realistic
   cockpit view. it should drive like a snowmobile").
   - Offered only in the snow: the 🛷 Snowmobile button in ⚙️ Car shows while it's snowing (the real weather or ⚙️ Weather)
     or snow lies on the ground (js/enh/snowcover.js), and game.js pickSled() checks again. Once you're on it, it stays
     until you pick another vehicle (no automatic switching); it is never saved as the car to start in.
   - The sled: an original modern trail sled built here in code (no brand, no lettering): red hood and side panels with
     black lower body and a white flash, short smoked windshield, handlebar with hand guards, long black seat, aluminium
     tunnel and running boards, two skis on spindles and shocks, the rubber track with its lugs and idler wheels, a snow
     flap, LED headlights and a tail-light bar. Registered in game.js MODELS like a loaded .glb (front +z, turned 180°), so
     it shows, lights up and signals like the model cars.
   - Every frame on it: the skis steer, the track and idlers turn with the distance, and the sled leans INTO the turn (the
     rider's weight) instead of rolling out like a car; it throws a rooster tail of snow when you get on the throttle.
   - Driving (js/game.js, js/enh/feel.js), cockpit (js/enh/cockpit.js 'sled') and sound (js/enh/sound.js 'sled') live with
     the other vehicles.
   window.SLED = {model(key), snowy()} */
(()=>{
'use strict';
const KEY='snowmobile';
const btn=document.querySelector('#carPick [data-car="snowmobile"]');

/* ---------- the model (glTF convention: metres, front +z, x to the sled's left, ground y 0) ---------- */
const T={};
function M(o,name){ const m=new THREE.MeshStandardMaterial(Object.assign({roughness:.6,metalness:0},o)); m.name=name||''; try{ m.envMap=envTex(); m.envMapIntensity=1; }catch(e){} return m; }
function box(g,w,h,d,mat,x,y,z){ const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat); m.position.set(x,y,z); g.add(m); return m; }
function cyl(g,r1,r2,h,mat,seg){ const m=new THREE.Mesh(new THREE.CylinderGeometry(r1,r2,h,seg||12),mat); g.add(m); return m; }
// a rod from a to b
function rod(g,a,b,r,mat){ const A=new THREE.Vector3(...a), B=new THREE.Vector3(...b), d=B.clone().sub(A), m=cyl(g,r,r,d.length(),mat,8);
  m.position.copy(A).addScaledVector(d,.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize()); return m; }
// a side profile (points [z, y]) extruded across the sled, w wide, centred on x; taper(z) scales the width along the length
function profile(pts,w,mat,x,taper){ const s=new THREE.Shape(); pts.forEach((p,i)=>i?s.lineTo(p[0],p[1]):s.moveTo(p[0],p[1]));
  const g=new THREE.ExtrudeGeometry(s,{depth:w,bevelEnabled:true,bevelThickness:.02,bevelSize:.02,bevelSegments:2,curveSegments:8});
  g.translate(0,0,-w/2); g.rotateY(-Math.PI/2);                       // shape x -> sled z, extrusion -> sled x
  if(taper){ const p=g.attributes.position; for(let i=0;i<p.count;i++) p.setX(i,p.getX(i)*taper(p.getZ(i),p.getY(i))); g.computeVertexNormals(); }
  const m=new THREE.Mesh(g,mat); m.position.x=x||0; return m; }
function trackTex(){ if(T.track) return T.track; const c=document.createElement('canvas'); c.width=32; c.height=128; const x=c.getContext('2d');
  x.fillStyle='#161616'; x.fillRect(0,0,32,128); for(let i=0;i<8;i++){ x.fillStyle='#2b2b2b'; x.fillRect(0,i*16,32,6); x.fillStyle='#0b0b0b'; x.fillRect(0,i*16+6,32,2); }
  const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(1,4); return T.track=t; }

function build(){
  const paint=M({color:CARS[KEY].paint,roughness:.28,metalness:.15},'paint'), black=M({color:0x141516,roughness:.55},'trim'),
    gloss=M({color:0x0c0c0d,roughness:.25,metalness:.1},'trim'), white=M({color:0xeceeee,roughness:.35},'stripe'),
    alu=M({color:0xb9bec4,roughness:.35,metalness:.85},'alu'), rubber=M({color:0x111111,roughness:.92},'rubber'),
    seatM=M({color:0x18181a,roughness:.75},'seat'), ski=M({color:0x1b1c1e,roughness:.45},'ski'),
    head=M({color:0xe8eef5,emissive:0xfff8ea,emissiveIntensity:.35,roughness:.2},'head'),
    tail=M({color:0x4a0604,emissive:0xff1008,emissiveIntensity:.05,roughness:.3},'tail'),
    glass=new THREE.MeshStandardMaterial({color:0x2a3038,roughness:.05,metalness:.3,transparent:true,opacity:.45,side:THREE.DoubleSide,depthWrite:false});
  glass.name='glass';
  const g=new THREE.Group(), lean=new THREE.Group(); g.add(lean); g.rotation.y=Math.PI; g.visible=false;
  // track (under the tunnel) with idler wheels, then the tunnel, running boards, snow flap and rear bumper
  const trk=profile([[-1.46,.03],[.0,.03],[.3,.24],[.24,.33],[-1.4,.33],[-1.5,.2]],.36,new THREE.MeshStandardMaterial({map:trackTex(),roughness:.9}),0);   // the track kicks up at the front
  lean.add(trk);
  const idl=[]; for(const z of [-1.38,.18]) for(const x of [-.13,.13]){ const w=cyl(lean,.1,.1,.06,alu,16); w.rotation.z=Math.PI/2; w.position.set(x,.12,z); idl.push(w); }
  box(lean,.5,.06,1.95,alu,0,.38,-.6);                                 // tunnel top
  for(const s of [-1,1]){ box(lean,.02,.16,1.9,alu,s*.25,.3,-.6);      // tunnel sides
    box(lean,.15,.025,1.05,alu,s*.33,.33,-.25);                         // running boards
    for(let i=0;i<6;i++) box(lean,.11,.03,.03,black,s*.33,.335,-.7+i*.17); }   // traction cleats
  box(lean,.48,.26,.012,rubber,0,.22,-1.62);                           // snow flap
  rod(lean,[-.27,.5,-1.55],[.27,.5,-1.55],.016,black); rod(lean,[-.27,.5,-1.55],[-.26,.42,-1.4],.016,black); rod(lean,[.27,.5,-1.55],[.26,.42,-1.4],.016,black);   // grab bar
  // seat with the tail-light bar at its back, and the fuel tank ahead of it
  lean.add(profile([[-1.17,.63],[-.06,.63],[-.03,.7],[-.1,.79],[-.6,.81],[-1.1,.8],[-1.18,.74]],.38,seatM,0,(z,y)=>1-.18*Math.max(0,(y-.74)/.07)));   // seat, rounded on top
  lean.add(profile([[-1.2,.5],[-.04,.5],[-.04,.63],[-1.2,.63]],.42,black,0));
  box(lean,.34,.04,.04,tail,0,.64,-1.2);
  const tank=profile([[-.02,.6],[.2,.6],[.24,.85],[-.02,.86]],.36,paint,0); lean.add(tank);
  cyl(lean,.035,.035,.03,black,14).position.set(0,.88,.06);            // fuel cap
  // belly pan, side panels (black below, red above with a white flash), hood with the headlights
  lean.add(profile([[.12,.14],[1.02,.2],[1.18,.34],[1.08,.44],[.12,.46]],.62,black,0,(z)=>1-.35*Math.max(0,(z-.5)/.7)));   // belly pan + front bumper
  lean.add(profile([[.1,.44],[1.08,.44],[1.0,.62],[.25,.78],[.1,.78]],.74,paint,0,(z)=>1-.4*Math.max(0,(z-.3)/.8)));      // side panels
  for(const s of [-1,1]){ const st=profile([[.3,.56],[.85,.5],[.8,.54],[.32,.62]],.004,white,s*.37,null); st.rotation.y=s*.08; lean.add(st); }
  lean.add(profile([[.18,.78],[1.02,.62],[1.12,.66],[1.06,.76],[.6,.93],[.24,.98]],.62,paint,0,(z,y)=>(1-.45*Math.max(0,(z-.3)/.8))*(1-.25*Math.max(0,(y-.7)/.25))));   // hood
  for(const s of [-1,1]){ const h=box(lean,.12,.035,.02,head,s*.13,.7,1.1); h.rotation.x=-.35; h.rotation.y=s*.25; }
  for(let i=0;i<4;i++) box(lean,.28,.006,.03,gloss,0,.83-i*.035,.55+i*.09);   // hood vents
  // windshield, handlebar on its riser with hand guards and grips, gauge pod
  { const geo=new THREE.PlaneGeometry(.66,.42,8,4), p=geo.attributes.position; for(let i=0;i<p.count;i++){ const x=p.getX(i), y=p.getY(i)+.21; p.setXYZ(i,x*(1-.15*y/.42),.93+y*.92,.36-y*.4+.06*(1-(x/.33)*(x/.33))); } geo.computeVertexNormals();
    const ws=new THREE.Mesh(geo,glass); ws.renderOrder=3; lean.add(ws); }
  box(lean,.22,.09,.1,gloss,0,.98,.4);
  rod(lean,[0,.86,.3],[0,1.06,.2],.025,black);
  const bars=new THREE.Group(); bars.position.set(0,1.06,.2); lean.add(bars);
  rod(bars,[-.4,.03,-.06],[.4,.03,-.06],.013,alu);
  for(const s of [-1,1]){ const gp=cyl(bars,.018,.018,.13,rubber,10); gp.rotation.z=Math.PI/2; gp.position.set(s*.33,.03,-.06);
    const hg=profile([[-.12,0],[.08,-.02],[.1,.08],[-.08,.1]],.02,black,s*.4); bars.add(hg); }
  // skis on spindles, with the A-arms and shocks
  const skis=[];
  for(const s of [-1,1]){ const pv=new THREE.Group(); pv.position.set(s*.53,0,.62); lean.add(pv);
    pv.add(profile([[-.62,.02],[.82,.02],[.98,.12],[1.02,.24],[.96,.26],[.86,.1],[-.6,.06]],.14,ski,0));
    box(pv,.03,.04,1.2,alu,0,.01,.05);                                  // carbide runner keel
    rod(pv,[0,.06,0],[0,.24,0],.025,black); skis.push(pv);
    rod(lean,[s*.53,.24,.62],[s*.22,.38,.45],.014,black); rod(lean,[s*.53,.2,.62],[s*.22,.28,.78],.014,black);   // A-arms
    const sh=rod(lean,[s*.5,.25,.6],[s*.26,.6,.55],.03,M({color:0xd8a419,roughness:.4,metalness:.4})); sh.name='shock'; }
  const mats=new Set(); g.traverse(o=>{ if(o.isMesh) (Array.isArray(o.material)?o.material:[o.material]).forEach(m=>mats.add(m)); });
  return {g,lean,skis,idl,trk,mats:[...mats],tail,head};
}
function model(key){
  if(key!==KEY||MODELS[KEY]) return;
  try{ const b=build(); body.add(b.g);
    MODELS[KEY]={g:b.g,wheels:[],r:.1,tail:b.tail,head:b.head,mats:b.mats,photos:[],tailPhoto:false,lit:-1,sled:b}; dirty=true;
  }catch(e){ console.warn('snowmobile model',e); }
}

/* ---------- every frame on the sled: skis, track, lean, rooster tail ---------- */
let roost=0;
FRAME_HOOKS.push(function sledFrame(dt){
  const md=MODELS[KEY]; if(!md||!md.sled||CARKEY!==KEY||mode!=='car') return false;
  const b=md.sled, st=S.steer||0, d=S.dist||0;
  for(const s of b.skis) s.rotation.y=-st;                            // the g group is turned 180°, as for the model cars' wheels
  for(const w of b.idl) w.rotation.x=d/.1;
  b.trk.material.map.offset.y=(d/1.72*4)%1;
  // the rider leans into the turn: undo the car's roll-out and lean the other way, more with speed
  b.lean.rotation.z=(S.roll||0)*1.9;
  roost-=dt||.016;
  const F=window.FEEL&&FEEL.surf, snow=F&&F.dust&&/snow|ice/i.test(F.name);
  if(roost<=0&&snow&&(S.gas||0)>.45&&Math.abs(S.v||0)>1.5&&typeof spawn==='function'){ roost=POWER?.14:.07; spawn(0,(S.gas||0)>.8?2:1,1,0xf6f9fc); }
  return Math.abs(S.v||0)>.05||Math.abs(st)>1e-3;
});

/* ---------- the ⚙️ Car button: only in the snow ---------- */
let told=false;
function showBtn(){ if(!btn) return; const on=snowy()||!!CARSPEC.sled; btn.style.display=on?'':'none';
  if(on&&!told&&!CARSPEC.sled&&snowy()&&(mode==='car'||mode==='tractor')){ told=true; toast('🛷 It\'s snowy — the snowmobile is out: ⚙️ Vehicle → Snowmobile',3600); } }
showBtn(); setInterval(showBtn,2000);
window.SLED={model,snowy:()=>snowy()};
if(CARSPEC.sled) model(KEY);
})();
