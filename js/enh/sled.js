/* Snowmobile (owner 2026-11-29: "lets create a snowmobile that is accessible when it is snowing and give it a realistic
   cockpit view. it should drive like a snowmobile").
   - Offered only in the snow: the 🛷 Snowmobile button in ⚙️ Car shows while it's snowing (the real weather or ⚙️ Weather)
     or snow lies on the ground (js/enh/snowcover.js), and game.js pickSled() checks again. Once you're on it, it stays
     until you pick another vehicle (no automatic switching); it is never saved as the car to start in.
   - The sled: an original modern trail sled built here in code (no brand, no lettering), after the owner's photos of a lime-green
     and black trail sled (2026-12-03): a faceted lofted hood, lime green over a black lower fairing, with angular black and grey
     slashes on the sides; a tall smoked windshield framed in black; a gauge pod with a screen; handlebar with a green pad,
     hand guards and a coiled red kill-switch cord; long black seat with green side covers and a green grab loop; dark
     ribbed running boards edged in green; black skis with green loops on spindles; black A-arms and orange coil-over
     shocks; the rubber track with its lugs and idler wheels, green slide rails, a snow flap, LED headlights and a tail-light bar. Registered in game.js MODELS like a loaded .glb (front +z, turned 180°), so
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
const T={}, lerp=(a,b,t)=>a+(b-a)*t;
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

/* a grid surface from a function (u, v in 0..1) -> [x, y, z], with UVs */
function grid(nu,nv,fn){ const pos=[],uv=[],idx=[];
  for(let j=0;j<=nv;j++) for(let i=0;i<=nu;i++){ const p=fn(i/nu,j/nv); pos.push(p[0],p[1],p[2]); uv.push(i/nu,j/nv); }
  for(let j=0;j<nv;j++) for(let i=0;i<nu;i++){ const a=j*(nu+1)+i, b=a+1, c=a+nu+1, d=c+1; idx.push(a,b,d,a,d,c); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2)); g.setIndex(idx); g.computeVertexNormals(); return g; }
// a tube along points
function tube(g,pts,r,mat,closed){ const c=new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p)),!!closed,'catmullrom',.3);
  const m=new THREE.Mesh(new THREE.TubeGeometry(c,Math.max(10,pts.length*9),r,8,!!closed),mat); g.add(m); return m; }
// a coil spring round the line a -> b
function coil(g,a,b,r,wire,turns,mat){ const A=new THREE.Vector3(...a), B=new THREE.Vector3(...b), ax=B.clone().sub(A), dir=ax.clone().normalize(), ref=Math.abs(dir.y)<.9?new THREE.Vector3(0,1,0):new THREE.Vector3(1,0,0),
    u=new THREE.Vector3().crossVectors(dir,ref).normalize(), v=new THREE.Vector3().crossVectors(dir,u).normalize(), pts=[], n=turns*10;
  for(let i=0;i<=n;i++){ const t=i/n, th=t*turns*Math.PI*2; pts.push(A.clone().addScaledVector(ax,t).addScaledVector(u,Math.cos(th)*r).addScaledVector(v,Math.sin(th)*r).toArray()); }
  return tube(g,pts,wire,mat); }
/* the hood and body as a faceted loft (owner 2026-12-03, photos of a modern trail sled: an angular hood, the green sides over a black
   lower fairing): sections along the sled, each an octagon [bottom, lower side, shoulder, top flat] — flat-shaded quads between them */
const RING=s=>[[s.wb,s.yb],[s.wl,s.ym],[s.w*.97,s.ys],[s.tw,s.yt],[-s.tw,s.yt],[-s.w*.97,s.ys],[-s.wl,s.ym],[-s.wb,s.yb]];
function loft(st,sel,mat){ const pos=[], R=st.map(RING);
  for(let k=0;k<st.length-1;k++) for(let i=0;i<8;i++){ if(!sel(i)) continue; const j=(i+1)%8, a=R[k][i], b=R[k][j], c=R[k+1][j], d=R[k+1][i], z0=st[k].z, z1=st[k+1].z;
    pos.push(a[0],a[1],z0, b[0],b[1],z0, c[0],c[1],z1,  a[0],a[1],z0, c[0],c[1],z1, d[0],d[1],z1); }
  const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); geo.computeVertexNormals(); return new THREE.Mesh(geo,mat); }
function capEnd(st,mat,front){ const s=st[front?st.length-1:0], r=RING(s), cy=(s.yb+s.yt)/2, pos=[];
  for(let i=0;i<8;i++){ const j=(i+1)%8; if(front) pos.push(0,cy,s.z, r[i][0],r[i][1],s.z, r[j][0],r[j][1],s.z); else pos.push(0,cy,s.z, r[j][0],r[j][1],s.z, r[i][0],r[i][1],s.z); }
  const geo=new THREE.BufferGeometry(); geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); geo.computeVertexNormals(); return new THREE.Mesh(geo,mat); }
// side graphic: angular dark and grey slashes (no lettering, no logo), on a transparent canvas
function decalTex(){ if(T.decal) return T.decal; const c=document.createElement('canvas'); c.width=512; c.height=200; const x=c.getContext('2d');
  x.fillStyle='#0c0d0e'; x.beginPath(); x.moveTo(0,200); x.lineTo(210,0); x.lineTo(330,0); x.lineTo(150,200); x.fill();
  x.fillStyle='#2a2d31'; x.beginPath(); x.moveTo(190,200); x.lineTo(380,0); x.lineTo(430,0); x.lineTo(240,200); x.fill();
  x.fillStyle='#0c0d0e'; x.beginPath(); x.moveTo(280,200); x.lineTo(460,18); x.lineTo(512,18); x.lineTo(512,200); x.fill();
  x.fillStyle='#4a4e54'; x.beginPath(); x.moveTo(250,200); x.lineTo(395,56); x.lineTo(410,56); x.lineTo(265,200); x.fill();
  const t=new THREE.CanvasTexture(c); t.anisotropy=4; return T.decal=t; }
// the windshield's own texture: a black frame all round (thicker along the top), the rest smoked, a faint glare
function shieldTex(){ if(T.shield) return T.shield; const c=document.createElement('canvas'); c.width=256; c.height=160; const x=c.getContext('2d');
  x.fillStyle='rgba(18,24,30,.97)'; x.fillRect(0,0,256,160); x.clearRect(14,18,228,114);
  const g=x.createLinearGradient(0,18,256,132); g.addColorStop(0,'rgba(60,76,92,.42)'); g.addColorStop(.5,'rgba(34,44,54,.5)'); g.addColorStop(1,'rgba(52,66,80,.4)'); x.fillStyle=g; x.fillRect(14,18,228,114);
  x.fillStyle='rgba(255,255,255,.10)'; x.beginPath(); x.moveTo(40,132); x.lineTo(110,18); x.lineTo(150,18); x.lineTo(80,132); x.fill();
  const t=new THREE.CanvasTexture(c); t.anisotropy=4; return T.shield=t; }
// the gauge's screen: a dark display with a speed readout, a rev arc and a trip line (a still picture: the cockpit's own screen is the live one)
function screenTex(){ if(T.screen) return T.screen; const c=document.createElement('canvas'); c.width=256; c.height=128; const x=c.getContext('2d');
  x.fillStyle='#04080c'; x.fillRect(0,0,256,128); for(let i=0;i<24;i++){ x.fillStyle=i<10?'#6fd0ff':'#10222e'; x.fillRect(12+i*10,18-i*.3,7,8+i*.5); }
  x.fillStyle='#e8f6ff'; x.font='600 62px system-ui,Arial'; x.textAlign='right'; x.fillText('0',150,96); x.font='500 16px system-ui,Arial'; x.fillStyle='#7fa9c4'; x.textAlign='left'; x.fillText('MPH',158,96);
  const t=new THREE.CanvasTexture(c); return T.screen=t; }

function build(){
  const GREEN=CARS[KEY].paint;
  const paint=M({color:GREEN,roughness:.3,metalness:.12,side:THREE.DoubleSide},'paint'), black=M({color:0x111214,roughness:.55,side:THREE.DoubleSide},'trim'),
    gloss=M({color:0x0b0c0d,roughness:.25,metalness:.1},'trim'),
    alu=M({color:0xb9bec4,roughness:.35,metalness:.85},'alu'), dmetal=M({color:0x33363a,roughness:.5,metalness:.7},'dmetal'), rubber=M({color:0x111111,roughness:.92},'rubber'),
    seatM=M({color:0x151618,roughness:.8},'seat'), ski=M({color:0x17181a,roughness:.45},'ski'),
    orange=M({color:0xe8851a,roughness:.4,metalness:.5},'coil'), redM=M({color:0xc81818,roughness:.5},'cord'),
    head=M({color:0xe8eef5,emissive:0xfff8ea,emissiveIntensity:.5,roughness:.2},'head'),
    tail=M({color:0x4a0604,emissive:0xff1008,emissiveIntensity:.05,roughness:.3},'tail'),
    shield=new THREE.MeshStandardMaterial({map:shieldTex(),roughness:.08,metalness:.25,transparent:true,side:THREE.DoubleSide,depthWrite:false}),
    decal=new THREE.MeshBasicMaterial({map:decalTex(),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),
    screen=new THREE.MeshBasicMaterial({map:screenTex()});
  shield.name='glass'; decal.name='decal';
  const g=new THREE.Group(), lean=new THREE.Group(); g.add(lean); g.rotation.y=Math.PI; g.visible=false;
  // ---- track under the tunnel with idler wheels and slide rails, then the tunnel, running boards, snow flap
  const trk=profile([[-1.46,.03],[.0,.03],[.3,.24],[.24,.33],[-1.4,.33],[-1.5,.2]],.36,new THREE.MeshStandardMaterial({map:trackTex(),roughness:.9}),0);
  lean.add(trk);
  const idl=[]; for(const z of [-1.38,.18]) for(const x of [-.13,.13]){ const w=cyl(lean,.1,.1,.06,dmetal,16); w.rotation.z=Math.PI/2; w.position.set(x,.12,z); idl.push(w); }
  for(const s of [-1,1]) box(lean,.03,.03,1.5,paint,s*.12,.075,-.7);                 // the slide rails, green, just inside the track
  box(lean,.46,.06,1.78,dmetal,0,.38,-.55);                                          // tunnel top
  for(const s of [-1,1]){ box(lean,.02,.17,1.78,dmetal,s*.23,.3,-.55);               // tunnel sides
    box(lean,.17,.025,1.05,dmetal,s*.335,.33,-.25);                                  // running boards, dark ribbed metal
    box(lean,.022,.04,1.06,paint,s*.425,.335,-.25);                                  // their green edge
    for(let i=0;i<7;i++) box(lean,.12,.03,.03,black,s*.335,.34,-.74+i*.16); }        // traction cleats
  box(lean,.46,.3,.014,rubber,0,.2,-1.52);                                           // snow flap
  // ---- seat (black, stepped up at the back), the green side covers, the tail-light bar, a green grab handle
  lean.add(profile([[-1.34,.66],[-.1,.64],[-.06,.7],[-.12,.78],[-.6,.79],[-1.0,.83],[-1.22,.86],[-1.36,.8],[-1.36,.7]],.38,seatM,0,(z,y)=>1-.12*Math.max(0,(y-.74)/.1)));
  for(const s of [-.07,.07]) box(lean,.012,.008,.95,gloss,s,.8,-.55);               // stitch lines along the top
  for(const s of [-1,1]){ const sc=profile([[-1.46,.44],[-.1,.44],[-.05,.6],[-.1,.7],[-.7,.74],[-1.2,.77],[-1.4,.72],[-1.48,.6]],.022,paint,s*.215,null); lean.add(sc); }
  box(lean,.34,.045,.04,tail,0,.72,-1.4);
  tube(lean,[[.24,.74,-1.2],[.25,.84,-1.42],[.2,.86,-1.56],[-.2,.86,-1.56],[-.25,.84,-1.42],[-.24,.74,-1.2]],.017,paint);   // the grab handle: a short green loop at the tail
  // ---- hood and body: green above, black below (the lofted sections)
  const ST=[{z:-.16,w:.30,wl:.28,wb:.25,yb:.46,ym:.56,ys:.70,yt:.80,tw:.13},{z:-.06,w:.36,wl:.30,wb:.26,yb:.36,ym:.50,ys:.78,yt:.96,tw:.16},
    {z:.18,w:.40,wl:.31,wb:.27,yb:.30,ym:.48,ys:.76,yt:.98,tw:.20},{z:.45,w:.42,wl:.30,wb:.26,yb:.27,ym:.46,ys:.72,yt:.93,tw:.22},
    {z:.72,w:.40,wl:.27,wb:.22,yb:.25,ym:.44,ys:.66,yt:.82,tw:.21},{z:.95,w:.33,wl:.22,wb:.18,yb:.26,ym:.43,ys:.60,yt:.72,tw:.15},
    {z:1.10,w:.22,wl:.16,wb:.13,yb:.30,ym:.43,ys:.55,yt:.62,tw:.08},{z:1.2,w:.1,wl:.08,wb:.06,yb:.36,ym:.44,ys:.5,yt:.55,tw:.03}];
  lean.add(loft(ST,i=>i>=1&&i<=5,paint)); lean.add(loft(ST,i=>i===0||i>=6,black)); lean.add(capEnd(ST,black,true));
  cyl(lean,.035,.035,.03,black,14).position.set(0,.81,-.1);                          // fuel cap
  // black face at the nose with LED headlights, and slim LED bars along the shoulders
  { const face=box(lean,.16,.12,.02,gloss,0,.46,1.205); box(lean,.11,.022,.014,head,0,.51,1.218); box(lean,.07,.016,.014,head,0,.455,1.218);
    for(const s of [-1,1]){ const l=box(lean,.2,.022,.022,head,s*.15,.585,1.04); l.rotation.y=-s*.55; l.rotation.z=s*.1; } }
  // vents: black louvres either side of the hood's top, side graphic (angular slashes)
  for(const s of [-1,1]) for(let i=0;i<4;i++){ const v=box(lean,.1,.012,.03,gloss,s*.14,.935-i*.028,.52+i*.09); v.rotation.z=-s*.12; }
  for(const s of [-1,1]){ const d=new THREE.Mesh(new THREE.PlaneGeometry(.66,.26),decal); d.position.set(s*.412,.6,.33); d.rotation.y=s*Math.PI/2; d.rotation.z=0; lean.add(d); }
  // front bumper: a black tube loop under the nose, with its two struts back to the chassis
  tube(lean,[[-.21,.33,.95],[-.15,.28,1.2],[.15,.28,1.2],[.21,.33,.95]],.017,black);
  for(const s of [-1,1]) rod(lean,[s*.21,.33,.95],[s*.17,.34,.72],.014,black);
  // ---- windshield: tall, bowed forward, framed in black; the gauge pod and its screen behind it
  { const geo=grid(14,8,(u,v)=>{ const s=u*2-1, hw=lerp(.38,.31,v); return [s*hw,.94+v*.47,.4-.29*v+.055*(1-s*s)*(1-.35*v)]; });
    const ws=new THREE.Mesh(geo,shield); ws.renderOrder=3; lean.add(ws);
    for(const s of [-1,1]) tube(lean,[[s*.38,.94,.4],[s*.31,1.41,.11]],.009,black); }   // the two edge struts
  { const pod=box(lean,.24,.12,.07,gloss,0,1.03,.2); pod.rotation.x=.55; const sc=new THREE.Mesh(new THREE.PlaneGeometry(.2,.095),screen); sc.position.set(0,1.045,.165); sc.lookAt(new THREE.Vector3(0,1.5,-.9)); lean.add(sc); }
  // ---- handlebar on its riser: black bar, green pad, grips, big hand guards, the brake lever, the red kill-switch cord
  rod(lean,[0,.9,.3],[0,1.1,.2],.028,black);
  const bars=new THREE.Group(); bars.position.set(0,1.1,.17); lean.add(bars);
  tube(bars,[[-.42,.03,-.05],[-.22,.01,-.02],[0,0,0],[.22,.01,-.02],[.42,.03,-.05]],.014,black);
  box(bars,.2,.07,.07,paint,0,.025,-.005);                                           // the green bar pad
  for(const s of [-1,1]){ const gp=cyl(bars,.02,.02,.14,rubber,10); gp.rotation.z=Math.PI/2; gp.position.set(s*.35,.025,-.05);
    const hg=box(bars,.03,.08,.16,black,s*.44,.04,.03); hg.rotation.y=-s*.2;         // the hand guard: a forward shell round the grip
    const hl=box(bars,.045,.018,.14,black,s*.435,.085,.03); hl.rotation.y=-s*.2;
    box(bars,.05,.045,.06,black,s*.27,.03,-.02); }                                     // switch housings
  rod(bars,[-.3,.05,-.07],[-.4,.055,-.13],.01,alu);
  coil(lean,[.28,1.1,.17],[.14,.98,.24],.013,.0035,6,redM);                          // the kill-switch lanyard, coiled
  // ---- front suspension: black A-arms, an orange coil-over each side, the spindle and the ski with its green loop
  const skis=[];
  for(const s of [-1,1]){ const pv=new THREE.Group(); pv.position.set(s*.53,0,.62); lean.add(pv);
    pv.add(profile([[-.62,.02],[.82,.02],[.98,.1],[1.04,.22],[.99,.235],[.9,.1],[-.6,.05]],.1,ski,0));
    box(pv,.03,.04,1.2,alu,0,.01,.05);                                                // carbide runner keel
    rod(pv,[0,.06,0],[0,.26,0],.025,black);
    tube(pv,[[0,.25,.9],[0,.42,.99],[0,.54,.88],[0,.5,.7],[0,.33,.62]],.0125,paint);   // the green ski loop
    skis.push(pv);
    rod(lean,[s*.53,.26,.62],[s*.2,.3,.45],.014,black); rod(lean,[s*.53,.22,.62],[s*.2,.27,.8],.014,black);   // lower A-arm
    rod(lean,[s*.5,.34,.62],[s*.26,.5,.5],.012,black);                                // upper arm
    const sh=rod(lean,[s*.5,.27,.6],[s*.41,.66,.55],.016,dmetal); sh.name='shock';
    coil(lean,[s*.495,.3,.6],[s*.415,.62,.555],.034,.0075,6,orange); }
  const mats=new Set(); g.traverse(o=>{ if(o.isMesh) (Array.isArray(o.material)?o.material:[o.material]).forEach(m=>mats.add(m)); });
  return {g,lean,skis,idl,trk,bars,mats:[...mats],tail,head};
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
  if(b.bars) b.bars.rotation.y=-st*1.1;                                // the handlebar turns with the skis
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
