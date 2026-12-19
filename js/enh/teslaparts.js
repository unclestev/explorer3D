/* The Teslas' moving parts and light show (owner 2026-12-15: "all doors able to open including x wing and frunk and charge port
   to both teslas and add a lightshow option … accessed by the phone"). Worked from the phone's Tesla app (js/enh/phone.js).
   - Model X: its doors and liftgate come from the file as their own pieces on hinges (tools/make-model-x.py, Hinge_fl … Hinge_trunk);
     the rear falcon wings get a second joint here so the lower half folds as they rise.
   - Model Y: the body is one mesh, so its doors, hatch and charge flap are cut out of it along the panel lines (cut below).
   Moving off shuts everything and ends the show. The outside car only: the cockpit view draws its own cabin.
   window.TESLA = { flip(part), is(part), all(open), show(on), get playing, NAMES } */
(()=>{
'use strict';
const PARTS=['frunk','fl','fr','rl','rr','trunk','port'];
const NAMES={frunk:'Front trunk',fl:'Driver door',fr:'Passenger door',rl:'Left rear door',rr:'Right rear door',trunk:'Trunk',port:'Charge port'};
const doors={};
const ph=()=>window.PHONE;
const is=k=>k==='frunk'?!!(ph()&&ph().frunk):k==='trunk'?!!(ph()&&ph().trunk):!!doors[k];
function set(k,v){ if(k==='frunk'){ if(ph()) ph().frunk=v; } else if(k==='trunk'){ if(ph()) ph().trunk=v; } else doors[k]=v; }
const tesla=()=>typeof CARKEY==='string'&&isTesla(CARKEY);

/* ---------- cutting a panel out of a mesh: clip every triangle against its outline, seen from the side (z, y) ---------- */
// keeps the part of a polygon with a*z+b*y+c >= 0, and returns the rest too
function split(poly,a,b,c){ const inn=[], out=[];
  for(let i=0;i<poly.length;i++){ const p=poly[i], q=poly[(i+1)%poly.length], dp=a*p[2]+b*p[1]+c, dq=a*q[2]+b*q[1]+c;
    (dp>=0?inn:out).push(p);
    if((dp>=0)!==(dq>=0)){ const t=dp/(dp-dq), m=p.map((v,k)=>v+(q[k]-v)*t); inn.push(m); out.push(m); } }
  return [inn,out]; }
function edges(outline){ const pts=outline.map(p=>new THREE.Vector2(p[0],p[1]));
  return THREE.ShapeUtils.triangulateShape(pts,[]).map(tri=>{ let [a,b,c]=tri.map(i=>outline[i]);
    if((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])<0) [b,c]=[c,b];
    return [[a,b],[b,c],[c,a]].map(([p,q])=>{ const dz=q[0]-p[0], dy=q[1]-p[1]; return [-dy,dz,dy*p[0]-dz*p[1]]; }); }); }
/* mesh: cut in place. regions: {key, outline [[z,y]…], test(x) which side of the car}; off: where the mesh's own zero is in the car.
   Returns {key: geometry of what was cut out}, in the mesh's own coordinates. */
function cut(mesh,regions,off){
  const g=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry, names=Object.keys(g.attributes), sizes=names.map(n=>g.attributes[n].itemSize);
  const order=['position',...names.filter(n=>n!=='position')], size=order.map(n=>g.attributes[n].itemSize), get=['getX','getY','getZ','getW'];
  const R=regions.map(r=>{ const zs=r.outline.map(p=>p[0]), ys=r.outline.map(p=>p[1]); return {r,E:edges(r.outline),z0:Math.min(...zs),z1:Math.max(...zs),y0:Math.min(...ys),y1:Math.max(...ys),got:[]}; });
  const keep=[], N=g.attributes.position.count, o=[off.x,off.y,off.z]; let hit=false;
  const push=(list,poly)=>{ for(let i=1;i+1<poly.length;i++) for(const v of [poly[0],poly[i],poly[i+1]]){ list.push(v[0]-o[0],v[1]-o[1],v[2]-o[2]); for(let k=3;k<v.length;k++) list.push(v[k]); } };
  for(let i=0;i<N;i+=3){
    const tri=[0,1,2].map(j=>{ const v=[]; order.forEach((n,a)=>{ const at=g.attributes[n]; for(let k=0;k<size[a];k++) v.push(at[get[k]](i+j)+(n==='position'?o[k]:0)); }); return v; });
    const x=(tri[0][0]+tri[1][0]+tri[2][0])/3, z=tri.map(v=>v[2]), y=tri.map(v=>v[1]);
    let rest=[tri];
    for(const q of R){ if(!q.r.test(x)||Math.max(...z)<q.z0||Math.min(...z)>q.z1||Math.max(...y)<q.y0||Math.min(...y)>q.y1) continue;
      for(const E of q.E){ const left=[];
        for(let cur of rest){ for(const e of E){ const [inn,out]=split(cur,...e); if(out.length>2) left.push(out); cur=inn; if(cur.length<3) break; }
          if(cur.length>2){ push(q.got,cur); hit=true; } }
        rest=left; } }
    for(const p of rest) push(keep,p); }
  const build=list=>{ const n=size.reduce((s,v)=>s+v,0), count=list.length/n, out=new THREE.BufferGeometry(); let at=0;
    order.forEach((name,a)=>{ const arr=new Float32Array(count*size[a]); for(let i=0;i<count;i++) for(let k=0;k<size[a];k++) arr[i*size[a]+k]=list[i*n+at+k]; at+=size[a];
      out.setAttribute(name,new THREE.BufferAttribute(arr,size[a])); });
    out.computeBoundingBox(); out.computeBoundingSphere(); return out; };
  const made={}; if(!hit) return made;
  mesh.geometry=build(keep); for(const q of R) if(q.got.length) made[q.r.key]=build(q.got); return made; }

/* ---------- rigs ---------- */
const std=(c,r)=>new THREE.MeshStandardMaterial({color:c,roughness:r==null?.9:r,metalness:0,side:THREE.DoubleSide});
function box(parent,mat,w,h,d,x,y,z){ const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat); m.position.set(x,y,z); parent.add(m); return m; }
function pivotAt(root,x,y,z){ const p=new THREE.Group(); p.position.set(x,y,z); root.add(p); return p; }
function hang(pivot,mesh){ mesh.position.sub(pivot.position); pivot.add(mesh); }   // mesh.position in car coordinates
// the charge socket seen when the flap is open, with its little light
// It sits just under the flap's own surface and is only drawn while the flap is open.
function socket(root,flap,y,z){ const at=new THREE.Box3(); for(const m of flap.pivot.children){ m.geometry.computeBoundingBox(); at.union(m.geometry.boundingBox.clone().translate(m.position).translate(flap.pivot.position)); }
  if(at.isEmpty()) return null; const g=new THREE.Group(); g.position.set(at.min.x-.01,y,z); g.visible=false; root.add(g);
  box(g,std(0x08090a),.005,.1,.12,0,0,0);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(.028,.007,8,20),new THREE.MeshBasicMaterial({color:0x22ff77,toneMapped:false})); ring.rotation.y=Math.PI/2; ring.position.x=.008; g.add(ring);
  const pose=flap.pose; flap.pose=t=>{ pose(t); g.visible=t>.02; }; return g; }
// which meshes of a car may be cut (not the wheels, the cabin, or anything already on a hinge)
function meshes(root,skip){ const out=[]; root.traverse(o=>{ if(!o.isMesh) return; for(let p=o;p&&p!==root;p=p.parent) if(skip.test(p.name||'')) return; out.push(o); }); return out; }
function cutInto(root,list,regions,rig){
  for(const mesh of list){ const made=cut(mesh,regions,mesh.position);
    for(const r of regions){ const g=made[r.key]; if(!g) continue; const part=rig[r.key];
      const m=new THREE.Mesh(g,mesh.material); m.position.copy(mesh.position); hang(part.pivot,m);
      if(r.lining&&/paint/i.test(mesh.material.name||'')){ const l=new THREE.Mesh(g,part.lining); l.position.copy(m.position); l.position.x-=r.lining*.035; part.pivot.add(l); } } } }

const PORT=(z0,z1)=>[[z0,.985],[z1,.985],[z1,1.095],[z0,1.095]];
function rigX(root){
  const rig={}, H=n=>root.getObjectByName(n);
  for(const s of ['l','r']){ const sg=s==='l'?1:-1;
    const f=H('Hinge_f'+s); if(f) rig['f'+s]={pivot:f,time:1.4,pose:t=>{ f.rotation.y=-sg*1.1*t; }};
    const r=H('Hinge_r'+s); if(!r) continue;
    // falcon wing: the lower half hangs from a second joint and folds as the roof half lifts
    const low=pivotAt(r,sg*.95-r.position.x,1.12-r.position.y,0), band={key:'low',outline:[[-2,0],[.5,0],[.5,1.12],[-2,1.12]],test:()=>true};
    for(const mesh of r.children.slice()){ if(!mesh.isMesh) continue; const off=new THREE.Vector3().copy(r.position).add(mesh.position), made=cut(mesh,[band],off);
      if(made.low){ const m=new THREE.Mesh(made.low,mesh.material); m.position.copy(mesh.position).sub(low.position); low.add(m); } }
    rig['r'+s]={pivot:r,time:2.8,pose:t=>{ r.rotation.z=sg*1.3*t; low.rotation.z=-sg*.75*Math.min(1,t*1.4); }}; }
  const tr=H('Hinge_trunk'); if(tr) rig.trunk={pivot:tr,time:2,pose:t=>{ tr.rotation.x=1.1*t; }};
  const hood=H('HoodPivot'); if(hood) rig.frunk={pivot:hood,time:1.2,pose:t=>{ hood.rotation.x=-1.0*t; }};
  const port=pivotAt(root,.9,1.04,-1.97); rig.port={pivot:port,time:.8,pose:t=>{ port.rotation.y=-1.3*t; }};
  cutInto(root,meshes(root,/^(Wheel|Hinge|HoodPivot)/),[{key:'port',outline:PORT(-2.11,-1.97),test:x=>x>.7}],rig);
  const dark=std(0x101113);
  box(root,dark,1.7,.04,2.9,0,.36,-.35); box(root,dark,1.2,.05,.7,0,.66,1.9);
  socket(root,rig.port,1.04,-2.04);
  return rig; }

/* Model Y panel outlines, read off the side view (z forward, y up, metres) */
const Y_FRONT=[[.95,.32],[.95,1.06],[.81,1.185],[.32,1.478],[0,1.542],[-.27,1.548],[-.234,1.096],[-.234,.32]];
const Y_REAR=[[-.234,.32],[-.234,1.096],[-.27,1.548],[-.70,1.53],[-1.17,1.435],[-1.615,1.325],[-1.46,1.224],[-1.295,1.155],[-1.305,1.04],[-1.24,.83],[-1.11,.69],[-.995,.48],[-.96,.32]];
const Y_HATCH=[[-.98,1.75],[-2.7,1.75],[-2.7,.80],[-2.02,.80],[-1.86,1.02],[-1.02,1.47]];
// the front trunk lid: the hood's upper faces between the fenders, from the windshield's foot to the nose, on a hinge at the cowl
function frunkY(root){
  const o=root.getObjectByName('Body'); if(!(o&&o.isMesh&&o.geometry&&o.geometry.index)) return null;
  const g=o.geometry, P=g.attributes.position, I=g.index.array, keep=[], lid=[], A=new THREE.Vector3(), B=new THREE.Vector3(), C=new THREE.Vector3(), n=new THREE.Vector3();
  for(let i=0;i<I.length;i+=3){ A.fromBufferAttribute(P,I[i]); B.fromBufferAttribute(P,I[i+1]); C.fromBufferAttribute(P,I[i+2]);
    const x=(A.x+B.x+C.x)/3, y=(A.y+B.y+C.y)/3, z=(A.z+B.z+C.z)/3; n.subVectors(B,A).cross(C.clone().sub(A)).normalize();
    (Math.abs(x)<.64&&z>1.08&&z<2.34&&y>.8&&n.y>.2?lid:keep).push(I[i],I[i+1],I[i+2]); }
  if(lid.length<300) return null;
  const big=P.count>65535, ix=a=>new THREE.BufferAttribute(big?new Uint32Array(a):new Uint16Array(a),1); g.setIndex(ix(keep));
  const lg=new THREE.BufferGeometry(); for(const k in g.attributes) lg.setAttribute(k,g.attributes[k]); lg.setIndex(ix(lid));
  const mat=o.material.clone(); mat.side=THREE.DoubleSide; const pivot=pivotAt(root,0,1.1,1.08); hang(pivot,new THREE.Mesh(lg,mat));
  const dark=std(0x0b0c0d); box(root,dark,1.1,.05,1.05,0,.66,1.65); for(const sx of [-.55,.55]) box(root,dark,.03,.2,1,sx,.76,1.62);
  return pivot; }
function rigY(root){
  const rig={}, dark=std(0x17181a), regions=[];
  const hood=frunkY(root); if(hood) rig.frunk={pivot:hood,time:1.2,pose:t=>{ hood.rotation.x=-1.05*t; }};
  for(const s of ['l','r']){ const sg=s==='l'?1:-1, test=x=>x*sg>.52;
    for(const [k,outline,z] of [['f'+s,Y_FRONT,.93],['r'+s,Y_REAR,-.25]]){ const p=pivotAt(root,sg*.9,.7,z);
      rig[k]={pivot:p,lining:dark,time:1.4,pose:t=>{ p.rotation.y=-sg*1.05*t; }}; regions.push({key:k,outline,test,lining:sg}); } }
  const hatch=pivotAt(root,0,1.56,-.99); rig.trunk={pivot:hatch,time:2,pose:t=>{ hatch.rotation.x=1.1*t; }};
  regions.push({key:'trunk',outline:Y_HATCH,test:x=>Math.abs(x)<.64});
  const port=pivotAt(root,.9,1.04,-1.87); rig.port={pivot:port,time:.8,pose:t=>{ port.rotation.y=-1.3*t; }};
  regions.push({key:'port',outline:PORT(-2.01,-1.87),test:x=>x>.7});
  cutInto(root,meshes(root,/^(Wheel|Cabin)/).filter(m=>m.parent!==hood),regions,rig);
  box(root,std(0x101113),1.6,.04,2.7,0,.34,-.2);
  socket(root,rig.port,1.04,-1.94);
  return rig; }

const RIGS={};
function rigFor(key){
  const md=typeof MODELS!=='undefined'&&MODELS[key]; if(!md||!isTesla(key)) return null;
  let r=RIGS[key]; if(r&&r.md===md) return r;
  const root=md.g.children[0]; let parts={};
  try{ parts=key==='modelx'?rigX(root):rigY(root); }catch(e){ console.warn('Tesla parts',e); }
  r=RIGS[key]={md,root,parts,t:{},lamps:null}; return r; }

/* ---------- light show ---------- */
let SHOW=null;
const BPM=120, BEAT=60/BPM, LENGTH=48*BEAT*2;   // 48 s
function glow(){ const c=document.createElement('canvas'); c.width=c.height=64; const x=c.getContext('2d'), g=x.createRadialGradient(32,32,2,32,32,32);
  g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(.25,'rgba(255,255,255,.75)'); g.addColorStop(1,'rgba(255,255,255,0)'); x.fillStyle=g; x.fillRect(0,0,64,64); return new THREE.CanvasTexture(c); }
let TEX=null;
// the lamps the show plays, in car coordinates: group, side (+1 = left), position, colour, size
function lampsFor(key,r){
  const C=CARS[key], S_=C.sig, list=[]; TEX=TEX||glow();
  const add=(g,x,y,z,color,size)=>{ for(const s of x?[1,-1]:[0]){ const m=new THREE.Sprite(new THREE.SpriteMaterial({map:TEX,color,blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,opacity:0}));
    m.position.set(s*x,y,z); m.scale.set(size*1.5,size*1.5,1); r.root.add(m); list.push({g,s,m}); } };
  add('head',C.lamp,key==='modelx'?.86:.90,C.front+.1,0xeaf4ff,.75);
  add('turnF',S_.front[0],S_.front[1]-.12,S_.front[2]+.14,0xffa21f,.45);
  add('fog',.66,.45,C.front+.08,0xeaf4ff,.4);
  add('side',S_.side[0]+.06,S_.side[1],S_.side[2],0xffa21f,.3);
  add('tail',C.lamp,1.04,-(C.front+.1),0xff2a18,.65);
  add('turnR',S_.rear[0],S_.rear[1]-.14,S_.rear[2]-.1,0xffa21f,.4);
  add('bar',0,1.08,-(C.front+.1),0xff2a18,.55);
  return list; }
// which lamps are lit (0 to 1) at time t. The whole car never flashes faster than twice a second.
function lit(L,t){
  const beat=t/BEAT, b=Math.floor(beat), e=Math.floor(beat*2), f=beat-b, hit=Math.max(0,1-f*1.6), s=Math.floor(t/8);
  const side=L.s===0?null:L.s>0?0:1, ring=['head','fog','turnF','side','turnR','tail','bar'].indexOf(L.g);
  if(s===0) return L.g==='head'||L.g==='tail'?(side===b%2?1:0):0;
  if(s===1){ const n=e%10, at=n<7?n:12-n; return ring===at?1:ring===at-1?.35:0; }
  if(s===2) return /turn|side/.test(L.g)?(side===b%2?1:0):hit;
  if(s===3) return L.g==='head'||L.g==='fog'?(side===e%2?1:0):L.g==='tail'||L.g==='bar'?.5+.5*Math.sin(t*6):side===b%2?1:0;
  if(s===4) return (ring+e)%3===0?1:0;
  return t>LENGTH-1?0:b%2?0:hit; }
// which parts are open at time t
function opened(t){
  const s=Math.floor(t/8), a=Math.floor(t/(BEAT*4))%2;
  return {fl:s===2||s===3&&!a||s===4, fr:s===2||s===3&&!!a||s===4, rl:s===3||s===4, rr:s===3||s===4, frunk:s===4, trunk:s===4, port:s>=1&&s<5&&(s!==1||!a)}; }
// a short tune of the game's own, made on the spot: kick, bass and a plucked arpeggio
function tune(){
  if(window.SOUND&&!SOUND.on) return null;
  try{ let c=window.SOUND&&SOUND.state.ctx; if(!c){ const AC=window.AudioContext||window.webkitAudioContext; if(!AC) return null; c=tune.ctx=tune.ctx||new AC(); }
    c.resume().catch(()=>{}); const out=c.createGain(); out.gain.value=.5; out.connect(c.destination); const t0=c.currentTime+.05;
    const note=(at,freq,len,vol,type,to)=>{ const o=c.createOscillator(), g=c.createGain(); o.type=type; o.frequency.setValueAtTime(freq,at); if(to) o.frequency.exponentialRampToValueAtTime(to,at+len);
      g.gain.setValueAtTime(vol,at); g.gain.exponentialRampToValueAtTime(.001,at+len); o.connect(g); g.connect(out); o.start(at); o.stop(at+len+.02); };
    const roots=[110,87.31,130.81,98], steps=[1,1.5,2,2.4,3,2.4,2,1.5];
    for(let b=0;b<96;b++){ const at=t0+b*BEAT, root=roots[Math.floor(b/8)%4];
      note(at,150,.22,.5,'sine',45);
      if(b>=8) note(at+BEAT/2,root/2,BEAT*.45,.16,'triangle');
      if(b>=16) for(let k=0;k<2;k++) note(at+k*BEAT/2,root*2*steps[(b*2+k)%8],BEAT*.42,.07,'square'); }
    return out; }catch(e){ console.warn('light show sound',e); return null; } }
function show(on){
  if(on){ if(SHOW||!tesla()) return false; const r=rigFor(CARKEY); if(!r) return false;
    if(!r.lamps) r.lamps=lampsFor(CARKEY,r);
    // from outside and up close: the chase camera moves in and circles the car; your view comes back afterwards
    const cockpit=!!(window.COCKPIT&&COCKPIT.on&&mode==='car'); if(cockpit) COCKPIT.toggle(false);
    SHOW={key:CARKEY,r,t0:performance.now(),was:PARTS.map(is),out:tune(),cockpit,zoom:zoomOff,yaw:LOOK.yaw};
    if(mode==='car') zoomOff=2; dirty=true; return true; }
  if(!SHOW) return false; const {r,was,out,cockpit,zoom,yaw}=SHOW; SHOW=null;
  zoomOff=zoom; LOOK.yaw=yaw; if(mode==='car') S.camB=((S.hdg+yaw)%360+360)%360; if(cockpit) COCKPIT.toggle(true);
  if(out) try{ out.disconnect(); }catch(e){}
  for(const L of r.lamps) L.m.material.opacity=0;
  PARTS.forEach((k,i)=>set(k,was[i])); r.md.lit=-1; dirty=true; return true; }

/* ---------- per frame ---------- */
let last=performance.now();
function step(now){ requestAnimationFrame(step);
  const dt=Math.min(.1,(now-last)/1000); last=now;
  if(!tesla()){ if(SHOW) show(false); return; }
  const r=rigFor(CARKEY); if(!r) return;
  if(Math.abs(S.v||0)>1.5){ if(SHOW) show(false); for(const k of PARTS) if(is(k)) set(k,false); }
  if(SHOW){ const t=(now-SHOW.t0)/1000;
    if(SHOW.key!==CARKEY||t>=LENGTH) show(false);
    else { const o=opened(t); for(const k of PARTS) set(k,!!o[k]);
      for(const L of r.lamps) L.m.material.opacity=lit(L,t);
      if(mode==='car'){ LOOK.yaw=((150+t*360/LENGTH)%360+540)%360-180; S.camB=((S.hdg+LOOK.yaw)%360+360)%360; }
      const md=r.md, on=g=>lit({g,s:1},t); if(md.head) md.head.emissiveIntensity=.2+1.8*on('head'); if(md.tail) md.tail.emissiveIntensity=.1+2*on('tail');
      dirty=true; } }
  for(const k of PARTS){ const p=r.parts[k]; if(!p) continue; const want=is(k)?1:0; let t=r.t[k]||0; if(t===want) continue;
    t+=Math.sign(want-t)*Math.min(dt/p.time,Math.abs(want-t)); r.t[k]=t; p.pose(t*t*(3-2*t)); dirty=true; } }
requestAnimationFrame(step);

window.TESLA={ NAMES, is, show,
  flip(k){ set(k,!is(k)); dirty=true; return is(k); },
  all(v){ for(const k of PARTS) set(k,!!v); dirty=true; },
  get playing(){ return !!SHOW; }, rig:k=>rigFor(k) };
})();
