/* The Explorer ST's dash, center console and steering wheel (owner 2026-12-28: "make the ST the same picture that is inside"), our own shapes measured off his photo:
   a soft pad with a hood over the cluster, a wide pod with a vent either side of the standing screen, a vent at each end, a band of open-pore wood that dips into the center
   stack, two ringed knobs, the climate panel with its silver bar, silver legs down to a tray with the gear dial and two cup holders, a stitched armrest, a glovebox.
   No maker's badge: the wheel carries the game's own "ST". One design for both places: seen through the car's open doors (js/enh/fordparts.js) and from the seat, where
   js/enh/cockpit.js adds what is alive (`live`: start button, hazard, climate keys, gear letters).
   In the cabin's own metres: x to the right, y up from the ground, z toward the back.
   window.STDASH = {shape(mat), wheel(mat), live(G,kit), dial, cups} */
(()=>{
'use strict';
const V3=THREE.Vector3, ss=(a,b,x)=>{ const t=Math.max(0,Math.min(1,(x-a)/(b-a))); return t*t*(3-2*t); }, lerp=(a,b,t)=>a+(b-a)*t;
const K=()=>FORDPARTS.kit, W=.80, WX=-.50;                         /* half the dash's width; the wheel's middle */
const dial=[-.056,-.555], cups=[[.064,-.590],[.064,-.500]];
function sheet(nu,nv,f){ const P=[], I=[]; for(let j=0;j<=nv;j++) for(let i=0;i<=nu;i++) P.push(...f(i/nu,j/nv)); for(let j=0;j<nv;j++) for(let i=0;i<nu;i++){ const a=j*(nu+1)+i, c=a+nu+1; I.push(a,c,a+1,a+1,c,c+1); } const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setIndex(I); g.computeVertexNormals(); return g; }
/* a smooth line through [y, z] points */
const through=(P,t)=>{ const n=P.length-1, k=Math.min(n-1,Math.floor(t*n)), u=t*n-k, a=P[Math.max(0,k-1)], b=P[k], c=P[k+1], d=P[Math.min(n,k+2)], f=i=>.5*((2*b[i])+(c[i]-a[i])*u+(2*a[i]-5*b[i]+4*c[i]-d[i])*u*u+(3*b[i]-a[i]-3*c[i]+d[i])*u*u*u); return [f(0),f(1)]; };
const zf=x=>-.955+.065*ss(.48,.80,Math.abs(x)), hood=x=>.040*ss(.36,.02,Math.abs(x-WX)), dip=x=>ss(.38,.15,Math.abs(x));
const woodT=x=>1.082-.030*dip(x), woodB=x=>1.047-.052*dip(x)+.010*ss(.55,.80,Math.abs(x));
function pad(x){ const z=zf(x), h=hood(x), r=ss(.262,.222,Math.abs(x-WX)), A=[[1.120,-1.46],[1.180,-1.32],[1.203+h*.6,-1.17],[1.208+h,-1.05],[1.200+h,z-.030],[1.182+h*.6,z-.006],[1.160,z+.004],[1.135,z+.006],[1.112,z+.004],[1.094,z],[1.080,z-.008]],
  B=[[1.120,-1.46],[1.180,-1.32],[1.203+h*.6,-1.17],[1.208+h,-1.05],[1.204+h,z-.012],[1.184+h,z+.004],[1.176+h*.9,z-.024],[1.150,-1.050],[1.062,-1.048],[1.066,z-.030],[1.076,z-.008]]; return A.map((a,i)=>[lerp(a[0],B[i][0],r),lerp(a[1],B[i][1],r)]); }
function low(x){ const z=zf(x), y=woodB(x); return [[y+.004,z-.008],[y-.004,z+.010],[y-.022,z+.022],[Math.min(y-.05,.965),z+.022],[.88,z+.008],[.78,z-.020],[.70,z-.055],[.665,z-.10],[.655,z-.22]]; }
/* the lower dash's face at a height */
const face=(x,y)=>{ const L=low(x); let b=L[3][1]; for(let i=0;i<=60;i++){ const q=through(L,i/60); if(q[0]<=y){ b=q[1]; break; } } return b; };
const line=(g,P,r,m,closed,n)=>K().add(g,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map(p=>new V3(...p)),!!closed,'catmullrom',.08),n||P.length*10,r,6,!!closed),m);
/* points round a shape with rounded corners */
function round(P,r,k){ const out=[], n=P.length; k=k||5; for(let i=0;i<n;i++){ const a=P[(i+n-1)%n], b=P[i], c=P[(i+1)%n], la=Math.hypot(a[0]-b[0],a[1]-b[1]), lc=Math.hypot(c[0]-b[0],c[1]-b[1]), R=Array.isArray(r)?r[i]:r, q=Math.min(R,la*.45,lc*.45), s=[lerp(b[0],a[0],q/la),lerp(b[1],a[1],q/la)], e=[lerp(b[0],c[0],q/lc),lerp(b[1],c[1],q/lc)]; for(let j=0;j<=k;j++){ const t=j/k, u=1-t; out.push([u*u*s[0]+2*u*t*b[0]+t*t*e[0],u*u*s[1]+2*u*t*b[1]+t*t*e[1]]); } } return out; }
/* a vent: dark throat, bright thin frame, four slats and a tab. P its outline, x0 / x1 where the slats run */
function vent(g,mat,P,r,x0,x1,tab,n,fr){ n=n||4; fr=fr||'satin'; const {add,at,slab}=K(), y=P.map(p=>p[1]), y0=Math.min(...y), y1=Math.max(...y), R=round(P,r); at(add(g,slab(P,r,.003,0),mat('dark')),0,0,.0005);
  line(g,R.map(p=>[p[0],p[1],.0065]),fr==='chrome'?.0036:.0026,mat(fr),true,150); line(g,R.map(p=>[p[0],p[1],.0025]),.0036,mat('dark'),true,150);
  const wide=yy=>{ let a=9, b=-9; for(let i=0;i<R.length;i++){ const p=R[i], q=R[(i+1)%R.length]; if((p[1]-yy)*(q[1]-yy)<=0&&p[1]!==q[1]){ const x=lerp(p[0],q[0],(yy-p[1])/(q[1]-p[1])); a=Math.min(a,x); b=Math.max(b,x); } } return [Math.max(a+.004,x0),Math.min(b-.004,x1)]; };
  for(let i=0;i<n;i++){ const yy=lerp(y0+.013,y1-.012,i/(n-1)), [a,b]=wide(yy); if(b-a>.02) at(add(g,new THREE.BoxGeometry(b-a,.0045,.016),mat('slat')),(a+b)/2,yy,.0035,.30); }
  at(add(g,slab([[-.017,-.0055],[.017,-.0055],[.017,.0055],[-.017,.0055]],.003,.007,.002),mat('satin')),tab,(y0+y1)/2+.002,.009); }
function shape(mat){ const {add,at,slab}=K(), g=new THREE.Group(); g.name='StDash';
  add(g,sheet(110,64,(u,v)=>{ const x=lerp(-W,W,u), q=through(pad(x),v); return [x,q[0],q[1]]; }),mat('soft'));
  const band=(s,a,b)=>{ add(g,sheet(60,6,(u,v)=>{ const x=s*lerp(a,b,u), y=lerp(woodT(x)+.004,woodB(x)-.002,v); return [x,y,zf(x)-.004+.006*Math.sin(Math.PI*v)]; }),mat('soft'));
    line(g,Array.from({length:30},(_,i)=>{ const x=s*lerp(a,b,i/29); return [x,woodB(x)+.001,zf(x)+.006]; }),.0018,mat('satin'));
    add(g,sheet(60,40,(u,v)=>{ const x=s*lerp(a-.02,b,u), q=through(low(x),v); return [x,q[0],q[1]]; }),mat('hard')); }; band(1,.135,W); band(-1,.135,W);
  /* the footwells: closed all round, so no road shows */
  at(add(g,new THREE.BoxGeometry(1.70,.80,.02),mat('dark')),0,.76,-1.24); at(add(g,new THREE.BoxGeometry(1.66,.02,.80),mat('carpet')),0,.415,-.92); for(const s of [-1,1]){ at(add(g,new THREE.BoxGeometry(.03,.72,.40),mat('hard')),s*.822,.74,-1.12); at(add(g,sheet(1,8,(u,v)=>[lerp(.14,.80,u)*s,lerp(.42,.62,v*v),-.95-.27*v]),mat('carpet')),0,0,0); }
  for(const [x,w,h] of [[-.555,.075,.045],[-.420,.045,.095]]) at(add(g,slab([[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]],.008,.012,.004),mat('hard')),x,.575,-1.06,-.55);
  /* the seam along the pad's edge on the passenger's side, and over the hood */
  line(g,Array.from({length:26},(_,i)=>{ const x=lerp(.29,.60,i/25); return [x,1.183,zf(x)-.0045]; }),.0011,mat('dark'));
  /* the pod behind the screen with its two vents */
  at(add(g,slab([[-.285,1.142],[-.245,1.192],[.245,1.192],[.285,1.142],[.250,1.074],[.150,1.064],[-.150,1.064],[-.250,1.074]],.030,.075,.010),mat('soft')),0,0,-1.005);
  for(const s of [-1,1]){ const o=new THREE.Group(); at(o,0,0,-.929); g.add(o); vent(o,mat,[[s*.104,1.084],[s*.226,1.088],[s*.232,1.176],[s*.104,1.176]],[.016,.016,.016,.016],s>0?.118:-.222,s>0?.222:-.118,s*.165,5,'chrome'); at(add(o,new THREE.BoxGeometry(.004,.045,.004),mat('slat')),s*.111,1.132,.004); }
  for(const s of [-1,1]){ const o=new THREE.Group(); at(o,s*.685,0,zf(.685)+.012,0,-s*.20); g.add(o); at(add(o,slab([[-s*.112,1.196],[s*.094,1.200],[s*.112,1.150],[s*.085,1.070],[-s*.075,1.062],[-s*.118,1.120]],.026,.075,.010),mat('soft')),0,0,-.067); const q=new THREE.Group(); at(q,0,0,.009); o.add(q); vent(q,mat,[[-.106,1.182],[.106,1.186],[.106,1.088],[-.106,1.084]],[.030,.030,.030,.030],-.074,.078,0,6,'chrome'); { const w=new THREE.Group(); at(w,-s*.090,1.134,.004); q.add(w); at(add(w,new THREE.CylinderGeometry(.013,.013,.046,24),mat('hard')),0,0,.004); for(let i=0;i<7;i++) at(add(w,new THREE.BoxGeometry(.0022,.040,.002),mat('dark')),(i-3)*.0036,0,.0165); } }
  /* the stack: a panel with rounded lower corners under the screen, a groove round its face */
  const st=new THREE.Group(); at(st,0,.940,-.918,-.06); g.add(st); const O=[[-.158,.092],[.158,.092],[.152,-.045],[.122,-.098],[-.122,-.098],[-.152,-.045]]; at(add(st,slab(O,.030,.10,.012),mat('hard')),0,0,-.090);
  line(st,round([[-.140,.070],[.140,.070],[.136,-.042],[.110,-.082],[-.110,-.082],[-.136,-.042]],.022).map(p=>[p[0],p[1],.0095]),.0013,mat('dark'),true,160);
  at(add(st,slab([[-.126,-.004],[.126,-.004],[.122,-.040],[.106,-.070],[-.106,-.070],[-.122,-.040]],.012,.004,.0015),mat('gloss')),0,0,.0095);
  for(const s of [-1,1]){ const k=new THREE.Group(); at(k,s*.098,.044,.010); st.add(k); at(add(k,new THREE.CylinderGeometry(.0205,.0215,.016,40),mat('gloss')),0,0,.008,Math.PI/2); add(k,new THREE.TorusGeometry(.0195,.0030,10,44),mat('chrome')).position.z=.0165; at(add(k,new THREE.CylinderGeometry(.0150,.0155,.004,36),mat('dark')),0,0,.0165,Math.PI/2); }
  at(add(st,slab([[-.066,-.004],[.066,-.004],[.066,.004],[-.066,.004]],.003,.006,.002),mat('satin')),0,.033,.010);
  /* under it: an open shelf, a silver leg either side */
  at(add(g,new THREE.BoxGeometry(.236,.012,.16),mat('hard')),0,.826,-.975); at(add(g,new THREE.BoxGeometry(.236,.13,.02),mat('dark')),0,.770,-1.02); at(add(g,new THREE.BoxGeometry(.230,.004,.006),mat('satin')),0,.829,-.893);
  for(const s of [-1,1]){ add(g,sheet(1,16,(u,v)=>{ const y=lerp(.86,.60,v); return [s*.126,y,lerp(-1.03,-.895+.16*v*v,u)]; }),mat('hard')); at(add(g,new THREE.BoxGeometry(.012,.20,.02),mat('hard')),s*.130,.79,-.90,.08);
    const P=[[s*.1335,.822,-.884],[s*.1335,.755,-.868],[s*.1335,.705,-.820],[s*.1335,.690,-.740],[s*.1335,.682,-.600],[s*.1335,.678,-.445]]; const c=new THREE.CatmullRomCurve3(P.map(p=>new V3(...p))); add(g,sheet(10,50,(u,v)=>{ const p=c.getPoint(v), t=c.getTangent(v), a=u*Math.PI*2; return [p.x+Math.cos(a)*.0075,p.y+Math.sin(a)*.011*Math.abs(t.z)+0,p.z-Math.sin(a)*.011*Math.abs(t.y)]; }),mat('satin')); }
  /* console: sides, tray, bin lid, dial, cup holders */
  const T=z=>.690-(z+.80)*.030; for(const s of [-1,1]) add(g,sheet(1,1,(u,v)=>{ const z=lerp(-.98,.17,v); return [s*.132,lerp(.44,z<-.3?.69:.70,u),z]; }),mat('hard'));
  add(g,sheet(1,1,(u,v)=>{ const z=lerp(-1.0,-.40,v); return [lerp(-.128,.128,u),T(z),z]; }),mat('hard')); const lay=(x,z)=>{ const o=new THREE.Group(); at(o,x,T(z)+.001,z,-Math.PI/2+.03); g.add(o); return o; };
  { const o=lay(0,-.755); add(o,slab([[-.112,-.055],[.112,-.055],[.112,.055],[-.112,.055]],.010,.006,.002),mat('soft')); at(add(o,slab([[-.036,-.004],[.036,-.004],[.036,.004],[-.036,.004]],.003,.003,.001),mat('satin')),0,-.042,.006); }
  { const o=lay(0,-.548); add(o,slab([[-.118,-.110],[.118,-.110],[.118,.110],[-.118,.110]],.014,.006,.002,{p:[[.018,-.094],[.110,-.094],[.110,.094],[.018,.094]],r:.038}),mat('tray')); at(add(o,slab([[.014,-.098],[.114,-.098],[.114,.098],[.014,.098]],.040,.0015,0),mat('dark')),0,0,0); }
  for(const [x,z] of cups){ const o=lay(x,z); at(add(o,new THREE.TorusGeometry(.0385,.0026,8,44),mat('hard')),0,0,.005); add(o,new THREE.CircleGeometry(.037,36),mat('dark')).position.z=.0022; }
  { const o=lay(...dial); at(add(o,new THREE.CylinderGeometry(.036,.040,.012,44),mat('gloss')),0,0,.010,Math.PI/2); at(add(o,new THREE.CylinderGeometry(.0305,.0325,.026,44),mat('satin')),0,0,.028,Math.PI/2); add(o,new THREE.TorusGeometry(.0305,.0024,10,48),mat('chrome')).position.z=.041; at(add(o,new THREE.CylinderGeometry(.0275,.0285,.004,40),mat('gloss')),0,0,.041,Math.PI/2); for(let i=0;i<28;i++){ const a=i/28*Math.PI*2; at(add(o,new THREE.BoxGeometry(.0016,.003,.016),mat('dark')),Math.cos(a)*.0319,Math.sin(a)*.0319,.027,0,0,a-Math.PI/2); }
    at(add(o,slab([[-.021,-.009],[.021,-.009],[.021,.009],[-.021,.009]],.004,.008,.002),mat('gloss')),0,-.066,.004); }
  /* the armrest: a fat stitched pad */
  { const n=4.5, e=2/n, sg=(c,k)=>Math.sign(c)*Math.pow(Math.abs(c),k), a=.140, b=.045, l=.245, y0=.760, z0=-.085; const S=(u,v)=>{ const t=u*Math.PI*2, p=(v-.5)*Math.PI, c=Math.pow(Math.cos(p),.22); return [sg(Math.cos(t),e)*a*c,y0+sg(Math.sin(t),e*1.25)*b*Math.pow(Math.cos(p),.45)+.006*Math.sin(t),z0+sg(Math.sin(p),.62)*l]; }; add(g,sheet(56,40,S),mat('leather'),'Seat');
    at(add(g,new THREE.BoxGeometry(.262,.27,.46),mat('hard')),0,.585,-.085); const Y=(x,z)=>y0+b+.006-.0005-.010*Math.pow(Math.abs(x)/a,6)-.012*Math.pow(Math.abs(z-z0)/l,8);
    const D=[]; for(const s of [-1,1]) for(const o of [.092,.098]) for(let z=z0-.215;z<z0+.21;z+=.0092) D.push([s*o,z]); const Q=[]; for(const [x,z] of D){ const y=Y(x,z)+.0010, w=.0009, L=.0058; Q.push(x-w,y,z,x-w,y,z+L,x+w,y,z+L,x-w,y,z,x+w,y,z+L,x+w,y,z); } const q=new THREE.BufferGeometry(); q.setAttribute('position',new THREE.Float32BufferAttribute(Q,3)); q.computeVertexNormals(); add(g,q,mat('thread'),'Thread'); }
  /* the glovebox door and its pull */
  { const P=round([[.200,.925],[.690,.950],[.660,.735],[.185,.715]],[.030,.045,.05,.03],6); line(g,P.map(p=>[p[0],p[1],face(p[0],p[1])+.0008]),.0016,mat('dark'),true,220); const o=new THREE.Group(); at(o,.300,.880,face(.300,.880)+.0005,-.14); g.add(o);
    add(o,slab([[-.050,-.016],[.030,-.016],[.052,.014],[-.050,.014]],.006,.004,.001),mat('dark')); at(add(o,slab([[-.046,-.012],[.012,-.012],[.026,.010],[-.046,.010]],.004,.006,.002),mat('hard')),0,0,.003); }
  at(add(g,slab([[-.022,-.024],[.022,-.024],[.022,.024],[-.022,.024]],.006,.005,.002),mat('gloss')),-.715,.965,face(-.715,.965)+.001);   /* light switch, left of the wheel */
  return g; }
/* the wheel, in its own plane, facing +z: thick rim, flat-topped pad, two key pods, a silver U with wood at the bottom */
function wheel(mat){ const {add,at,slab}=K(), g=new THREE.Group(), R=.186, e=a=>{ const s=Math.sin(a); return s<-.8?R*(1-.035*ss(-.8,-1,s)):R; };
  add(g,sheet(90,18,(u,v)=>{ const a=u*Math.PI*2, b=v*Math.PI*2, c=Math.cos(a), grip=.0008+.0028*Math.pow(Math.abs(c),2)*ss(-.65,.5,Math.sin(a)), r=.0172+grip, q=e(a)+Math.cos(b)*r; return [c*q,Math.sin(a)*q,Math.sin(b)*r*1.12]; }),mat('leather'),'Rim');
  for(const d of [52,128,217,323]){ const a=d*Math.PI/180, o=new THREE.Group(); at(o,Math.cos(a)*e(a),Math.sin(a)*e(a),0,0,0,a); g.add(o); const t=add(o,new THREE.TorusGeometry(.0196,.0007,6,30),mat('dark')); t.rotation.x=Math.PI/2; t.scale.z=1; }
  at(add(g,slab([[-.088,.048],[.088,.048],[.104,.008],[.084,-.058],[.052,-.092],[-.052,-.092],[-.084,-.058],[-.104,.008]],[.020,.020,.016,.022,.020,.020,.022,.016],.034,.014),mat('hard'),'Pad'),0,0,-.014);
  for(const s of [-1,1]){ const P=l=>s>0?l:l.map(p=>[-p[0],p[1]]); at(add(g,slab(P([[.070,.040],[.150,.026],[.176,.010],[.172,-.034],[.140,-.046],[.070,-.050]]),.014,.022,.008),mat('hard')),0,0,-.018); at(add(g,slab(P([[.104,.030],[.148,.022],[.158,.008],[.154,-.030],[.106,-.030]]),.010,.005,.002),mat('gloss')),0,0,.005);
    for(const [x,y,w,h] of [[.118,.010,.016,.024],[.132,.010,.008,.026],[.146,.006,.012,.022],[.117,-.020,.014,.010],[.132,-.020,.012,.010],[.146,-.020,.011,.010]]) at(add(g,slab([[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]],.003,.005,.0015),mat('key')),s*x,y,.0095);
    line(g,[[s*.170,-.036,.004],[s*.140,-.049,.006],[s*.098,-.054,.008],[s*.074,-.076,.008],[s*.060,-.098,.007]],.0028,mat('satin'),false,40);
    add(g,sheet(8,20,(u,v)=>{ const a=u*Math.PI*2, y=lerp(-.092,-R+.010,v), x=lerp(.0605,.050,v); return [s*(x+Math.cos(a)*.0062),y,.002+Math.sin(a)*.0052+.004*v]; }),mat('satin')); }
  { const bd=new THREE.Group(); bd.position.set(0,-.004,.0205); g.add(bd); const ring=add(bd,new THREE.TorusGeometry(.0185,.0030,10,48),mat('satin'),'Badge'); ring.scale.set(1.62,1,.55);   /* the game's own badge (owner 2026-12-28): a satin-ringed deep blue oval with the game's own "ST"; never the maker's F or name (that pairing is the maker's logo) */
    const c=document.createElement('canvas'); c.width=256; c.height=160; const x=c.getContext('2d'), gr=x.createRadialGradient(128,70,10,128,80,140); gr.addColorStop(0,'#1d4fa8'); gr.addColorStop(1,'#0b2250'); x.fillStyle=gr; x.beginPath(); x.ellipse(128,80,124,76,0,0,7); x.fill(); x.fillStyle='#eef2f7'; x.font='700 78px Arial,system-ui,sans-serif'; x.textAlign='center'; x.textBaseline='middle'; x.fillText('ST',128,86);
    const f=new THREE.Mesh(new THREE.PlaneGeometry(.0592,.0366),new THREE.MeshStandardMaterial({map:new THREE.CanvasTexture(c),roughness:.35,metalness:.25,transparent:true,alphaTest:.05})); f.userData.added=true; f.position.z=-.0004; bd.add(f); }
  at(add(g,slab([[-.051,-.166],[.051,-.166],[.053,-.140],[-.053,-.140]],.004,.006,.002),mat('soft')),0,.001,-.002); at(add(g,slab([[-.056,-.172],[.056,-.172],[.054,-.160],[-.054,-.160]],.004,.007,.0025),mat('satin')),0,-.002,.001); return g; }
/* what is alive, from the seat. k = cockpit.js's own helpers */
function live(G,k){ const {M,mesh,canvasTex,CK,parts,hazKey,CLIM,climKey,SIGC}=k, lit=parts.lit=parts.lit||[], glow=o=>{ const m=new THREE.MeshBasicMaterial(Object.assign({toneMapped:false},o)); lit.push({m,c:m.color.clone()}); return m; }, inv=()=>new THREE.MeshBasicMaterial({visible:false,transparent:true});
  const lab=(par,w,h,W2,H2,draw,x,y,z,o)=>{ const T=canvasTex(W2,H2); draw(T.x,W2,H2); const m=mesh(new THREE.PlaneGeometry(w,h),glow(Object.assign({map:T.t,transparent:true},o)),par,false,false); m.position.set(x,y,z); m.renderOrder=3; return {T,m}; };
  /* from the seat only: the cowl between the dash and the hood, and the corners at the foot of the windshield pillars */
  { const c=[[1.140,-1.23],[1.196,-1.33],[1.200,-1.50],[1.170,-1.85]], dk=M({color:0x0c0c0e,roughness:.8}), t=M({color:0x1b1b1e,roughness:.7}); mesh(sheet(24,24,(u,v)=>{ const x=lerp(-.88,.88,u), q=through(c,v); return [x,q[0]+.022*(1-Math.pow(Math.abs(x)/.88,2))*Math.min(1,v*3),q[1]]; }),dk,G,false,false);
    for(const s of [-1,1]) mesh(K().slab([[-.060,-.020],[.050,-.020],[.050,.085],[.010,.085],[-.050,.020]].map(p=>[s*p[0],p[1]]),.016,.26,.012),t,G,false,false).position.set(s*.805,1.180,-1.22); }
  const mid=x=>{ x.textAlign='center'; x.textBaseline='middle'; };
  /* start button, on the wood beside the stack */
  { const x=-.222, y=(woodT(x)+woodB(x))/2, o=new THREE.Group(); o.position.set(x,y,zf(x)+.004); o.rotation.x=-.12; G.add(o); const d=mesh(new THREE.CylinderGeometry(.0175,.0185,.008,40),M({color:0x0a0a0c,roughness:.2,metalness:.2}),o,false,false); d.rotation.x=Math.PI/2; d.scale.x=1.15; const r=mesh(new THREE.TorusGeometry(.0178,.0018,8,44),M({color:0xc9ced4,metalness:.8,roughness:.25,env:1.4}),o,false,false); r.position.z=.004; r.scale.x=1.15;
    const T=canvasTex(128,128), c=T.x; mid(c); c.fillStyle='#dfe2e6'; c.font='700 21px system-ui,Arial'; c.fillText('ENGINE',64,40); c.fillText('START',64,66); c.font='600 17px system-ui,Arial'; c.fillText('STOP',64,92); mesh(new THREE.PlaneGeometry(.034,.034),new THREE.MeshBasicMaterial({map:T.t,transparent:true}),o,false,false).position.z=.0052; const q=mesh(new THREE.BoxGeometry(.06,.05,.02),inv(),o,false,false); CK.startKeys.push(q); }
  const st=new THREE.Group(); st.position.set(0,.940,-.918); st.rotation.x=-.06; G.add(st);
  { const a=lab(st,.110,.0183,768,128,(c,w,h)=>{ mid(c); c.fillStyle='#c4c8ce'; c.font='600 44px system-ui,Arial'; c.fillText('\u23ee',150,66); c.fillText('\u23ed',618,66); c.strokeStyle='#e0303a'; c.lineWidth=9; c.lineJoin='round'; c.beginPath(); c.moveTo(384,22); c.lineTo(430,102); c.lineTo(338,102); c.closePath(); c.stroke(); },0,.0500,.0112); void a; hazKey(st,0,.0500,.012,.034,.022); }
  for(const s of [-1,1]) lab(st,.026,.026,96,96,c=>{ mid(c); c.fillStyle='#dfe4ea'; c.font='600 22px system-ui,Arial'; c.fillText(s<0?'\u23fb VOL':'TUNE',48,50); },s*.098,.044,.0290);
  { const p=mesh(new THREE.BoxGeometry(.052,.052,.03),inv(),st,false,false); p.position.set(-.098,.044,.015); CK.powerKeys.push(p); const q=mesh(new THREE.BoxGeometry(.052,.052,.03),inv(),st,false,false); q.position.set(.098,.044,.015); q.userData.tap=()=>{ if(window.MUSIC) MUSIC.open(); return 'music'; }; CK.climKeys.push(q); }
  /* the climate panel: two rows of keys, the fan along the silver bar, warmer / cooler at the ends */
  const KY=[['front','MAX \u25bd',170,8,130,60],['rear','REAR \u25ad',312,8,130,60],['ac','A/C',454,8,116,60],['recirc','\u27f2',582,8,116,60],['maxac','MAX A/C',710,8,144,60],['auto','AUTO',206,170,120,56],['heatL','\u2668 L',338,170,104,56],['off','OFF',454,170,116,56],['heatR','\u2668 R',582,170,104,56],['fan-','\u2212',18,96,130,60],['fan+','+',876,96,130,60],['tempL+','\u25b2',34,8,110,64],['tempL-','\u25bc',54,170,100,56],['tempR+','\u25b2',880,8,110,64],['tempR-','\u25bc',870,170,100,56]];
  const T=canvasTex(1024,240,true), m=new THREE.MeshBasicMaterial({map:T.t,toneMapped:false,transparent:true}), pl=mesh(new THREE.PlaneGeometry(.246,.0577),m,st,false,false); pl.position.set(0,-.0355,.0142); pl.renderOrder=3;
  const draw=()=>{ const c=T.x, on=CLIM.fan>0, L={front:CLIM.front,rear:CLIM.rear,ac:on&&CLIM.ac,recirc:CLIM.recirc,maxac:CLIM.maxac,auto:on&&CLIM.auto,off:!on,heatL:CLIM.heatL>0,heatR:CLIM.heatR>0}; c.clearRect(0,0,1024,240); mid(c);
    const g=c.createLinearGradient(0,100,0,152); g.addColorStop(0,'#eef1f4'); g.addColorStop(.45,'#b9bec5'); g.addColorStop(1,'#6d7279'); c.fillStyle=g; c.fillRect(150,104,724,44); c.fillStyle='#23262b'; c.font='600 30px system-ui,Arial'; for(let i=0;i<7;i++){ c.fillStyle=i<CLIM.fan?'#1f6fd0':'#8b9098'; c.fillRect(346+i*48,120,38,12); } c.fillStyle='#23262b'; c.fillText(CLIM.temp+'\u00b0',222,127); c.fillText(CLIM.temp+'\u00b0',800,127);
    for(const [id,t,x,y,w,h] of KY){ const hot=id.startsWith('temp'); c.fillStyle=hot?(id.endsWith('+')?'#ff5a4a':'#58a6ff'):'#d3d7dc'; c.font=(hot||id.startsWith('fan')?'700 40px':'600 27px')+' system-ui,Arial'; c.fillText(t,x+w/2,y+h/2+2); if(id in L){ c.fillStyle=L[id]?'#ffb22e':'#34373c'; c.fillRect(x+w*.32,y+h-6,w*.36,5); } } T.t.needsUpdate=true; };
  parts.clim={T,m,grp:pl,w:1024,h:240,draw}; parts.dimClim=true; draw(); pl.userData.tap=uv=>{ const X=uv.x*1024, Y=(1-uv.y)*240; let b=null, d=70; for(const [id,,x,y,w,h] of KY){ const q=Math.hypot(Math.max(x-X,0,X-x-w),Math.max(y-Y,0,Y-y-h)); if(q<d){ d=q; b=id; } } if(b) climKey(b); return b; }; CK.climKeys.push(pl);
  /* gear letters on the tray in front of the dial, a lit ring round it, the marks on top */
  const lay=(x,z)=>{ const o=new THREE.Group(); o.position.set(x,.690-(z+.80)*.030+.001,z); o.rotation.x=-Math.PI/2+.03; G.add(o); return o; };
  { const P=canvasTex(512,64), o=lay(dial[0],dial[1]-.062), q=mesh(new THREE.PlaneGeometry(.100,.0135),new THREE.MeshBasicMaterial({map:P.t,toneMapped:false}),o,false,false); q.position.z=.0072; parts.prnd={T:P,lux:true,bright:true,cur:null,m:q.material}; }
  { const o=lay(...dial); mesh(new THREE.TorusGeometry(.0365,.0012,8,48),glow({color:0x6db6ff}),o,false,false).position.z=.0165; lab(o,.052,.052,160,160,c=>{ mid(c); c.fillStyle='#e4e8ee'; c.font='700 25px system-ui,Arial'; ['P','R','N','D','S'].forEach((t,i)=>{ const a=(-150+i*30)*Math.PI/180; c.fillText(t,80+Math.cos(a)*56,80+Math.sin(a)*56); }); c.fillStyle='#9aa0a8'; c.font='600 20px system-ui,Arial'; c.fillText('MODE',80,92); },0,0,.0435); }
  return {}; }
window.STDASH={shape,wheel,live,dial,cups};
})();
