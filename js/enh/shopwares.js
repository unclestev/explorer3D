/* The things off the shelves that are not a printed package: folded clothes, a cap, shoes, flowers and plants, fruit, tools, a car battery,
   small gifts, sports and home things. Each at its real size, standing on y = 0, centred, its front to +z, made with the pen of
   js/enh/shopfit.js (Fit); the same shapes stand on a shelf and are held in the hand. No brands, logos or lettering.
   draw(p, it, U) makes it.m.wrap (false = not one of these). it.m.food = its main colour, it.m.col = the second, it.m.f = which one.
   U: r = how thick it is where the hand closes, gy = how high the hand holds it, top, w, d, h; flat = lies on the open hand.
   window.SHOPWARES = {KINDS, draw} */
(()=>{
'use strict';
const TAU=Math.PI*2, PI=Math.PI, H=PI/2;
const WH=0xf4f1ea, BLK=0x1b1c1e, CHR=0xd8dde0, DK=0x34363a, TAN=0xc8a272, GRN=0x4a8a3a, GOLD=0xd8b04a;
const dim=(c,k)=>{ const q=new THREE.Color(c).multiplyScalar(k); q.r=Math.min(1,q.r); q.g=Math.min(1,q.g); q.b=Math.min(1,q.b); return q.getHex(); };
const mix=(a,b,t)=>new THREE.Color(a).lerp(new THREE.Color(b),t).getHex();
const hash=(a,b)=>{ let h=(a*374761393+b*668265263)|0; h=Math.imul(h^(h>>>13),1274126177); return ((h^(h>>>16))>>>0)/4294967296; };

/* ---------- shapes (each made once) ---------- */
const GEO=new Map(), memo=(k,f)=>{ let g=GEO.get(k); if(!g) GEO.set(k,g=f()); return g; };
/* a skin over a grid of points: at(i, j) with i = 0..n (round or across), j = 0..m; two = seen from both sides */
function skin(n,m,at,two){ const P=[], I=[]; for(let j=0;j<=m;j++) for(let i=0;i<=n;i++) P.push(...at(i,j));
  for(let j=0;j<m;j++) for(let i=0;i<n;i++){ const a=j*(n+1)+i, b=a+1, c=a+n+2, d=a+n+1; I.push(a,b,c,a,c,d); }
  if(two){ const o=P.length/3; P.push(...P.slice(0)); for(let k=0,K=I.length;k<K;k+=3) I.push(o+I[k],o+I[k+2],o+I[k+1]); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.setIndex(I); g.computeVertexNormals();
  /* where a skin closes on itself the two edges share their shading */
  const A=g.attributes.position.array, N=g.attributes.normal.array, seen=new Map(), key=v=>(two&&v>=P.length/6?'b':'f')+Math.round(A[v*3]*1e4)+','+Math.round(A[v*3+1]*1e4)+','+Math.round(A[v*3+2]*1e4);
  for(let v=0;v<P.length/3;v++){ const k=key(v); let s=seen.get(k); if(!s) seen.set(k,s=[0,0,0,[]]); for(let a=0;a<3;a++) s[a]+=N[v*3+a]; s[3].push(v); }
  for(const s of seen.values()){ const L=Math.hypot(s[0],s[1],s[2])||1; for(const v of s[3]) for(let a=0;a<3;a++) N[v*3+a]=s[a]/L; }
  return g; }
/* an ellipsoid with true normals; from, to = how much of it, foot (-H) to crown (H) */
const egg=(a,b,c,n,m,from,to)=>memo('e'+[a,b,c,n,m,from,to].join(),()=>{ const f0=from==null?-H:from, f1=to==null?H:to; const g=skin(n,m,(i,j)=>{ const t=i/n*TAU, f=f0+(f1-f0)*j/m, cf=Math.cos(f); return [-Math.cos(t)*cf*a,Math.sin(f)*b,Math.sin(t)*cf*c]; });
  const P=g.attributes.position, N=g.attributes.normal; for(let i=0;i<P.count;i++){ const x=P.getX(i)/(a*a), y=P.getY(i)/(b*b), z=P.getZ(i)/(c*c), L=Math.hypot(x,y,z)||1; N.setXYZ(i,x/L,y/L,z/L); } return g; });
/* a round bar through points, its thickness rad(t) along the way (t = 0..1), closed at both ends */
const tube=(k,pts,rad,s)=>memo('t'+k,()=>{ const L=pts.map(q=>new THREE.Vector3(...q)), n=L.length-1, S=s||6, F=[]; let U=null;
  for(let i=0;i<=n;i++){ const T=L[Math.min(i+1,n)].clone().sub(L[Math.max(i-1,0)]).normalize(); if(!U){ U=new THREE.Vector3(0,0,1); if(Math.abs(T.z)>.9) U.set(1,0,0); } U.addScaledVector(T,-U.dot(T)).normalize(); F.push([U.clone(),T.clone().cross(U)]); }
  const R=i=>typeof rad==='function'?rad(i/n):rad;
  return skin(S,n+2,(i,j)=>{ const q=Math.max(0,Math.min(n,j-1)), a=i/S*TAU, r=j===0||j===n+2?0:R(q), P=L[q], [u,v]=F[q]; return [P.x+(u.x*Math.cos(a)+v.x*Math.sin(a))*r,P.y+(u.y*Math.cos(a)+v.y*Math.sin(a))*r,P.z+(u.z*Math.cos(a)+v.z*Math.sin(a))*r]; }); });
/* turned on a lathe, with its profile's bumps: P = [[r, y]...], f(angle, j) scales the radius */
const turn=(k,P,s,f)=>memo('l'+k,()=>skin(s,P.length-1,(i,j)=>{ const a=i/s*TAU, r=P[j][0]*(f?f(a,j):1); return [Math.sin(a)*r,P[j][1],Math.cos(a)*r]; }));
/* a soft slab, w across, d deep, h thick, corners r: folded cloth, a cushion pad. Its foot is at 0 */
const pad=(w,d,h,r,dome)=>memo('p'+[w,d,h,r,dome].join(),()=>{ const e=Math.min(h/2,r*.8), rows=[[e,0,1],[e*.3,h*.14,0],[0,h*.4,0],[0,h*.62,0],[e*.3,h*.86,0],[e,h,0],[Math.min(w,d)*.3,h+(dome||0),0],[Math.min(w,d)*.3,h+(dome||0),1]], C=3, N=4*(C+1);
  return skin(N,rows.length+1,(i,j)=>{ const q=rows[Math.max(0,Math.min(rows.length-1,j-1))], W=w/2-q[0], D=d/2-q[0], cr=Math.max(.004,r-q[0]), k=i%N, c=Math.floor(k/(C+1)), a=(c+(k%(C+1))/C)*H, sx=c===0||c===3?1:-1, sz=c<2?1:-1;
    if(j===0) return [0,0,0]; if(j===rows.length+1) return [0,h+(dome||0),0];
    return [sx*(W-cr)+Math.cos(a)*cr,q[1],sz*(D-cr)+Math.sin(a)*cr].map((v,n)=>n===0?-v:v); }); });
/* a flat cut-out: outline [[x, y]...], t thick (toward +z), edges rounded by b; hole = an outline cut from its middle */
const cut=(k,pts,t,b,hole)=>memo('c'+k,()=>{ const path=(P,s)=>{ s.moveTo(P[0][0],P[0][1]); for(let i=1;i<P.length;i++) s.lineTo(P[i][0],P[i][1]); return s; }, s=path(pts,new THREE.Shape()); if(hole) s.holes.push(path(hole,new THREE.Path()));
  const g=new THREE.ExtrudeGeometry(s,{depth:t,bevelEnabled:!!b,bevelThickness:b||0,bevelSize:b||0,bevelOffset:-(b||0),bevelSegments:1,curveSegments:1}); return g; });
const ring=(n,rx,ry,cx,cy,a0,a1)=>{ const L=[], A=a0==null?0:a0, B=a1==null?TAU:a1, N=a1==null?n:n+1; for(let i=0;i<N;i++){ const a=A+(B-A)*i/n; L.push([(cx||0)+Math.cos(a)*rx,(cy||0)+Math.sin(a)*ry]); } return L; };
/* a leaf or petal along +y from 0: len long, wid at its widest, curling `bend` toward +z; seen from both sides */
const blade=(len,wid,bend,m,tip)=>memo('b'+[len,wid,bend,m,tip].join(),()=>skin(2,m||5,(i,j)=>{ const v=j/(m||5), w=wid*Math.pow(Math.sin(PI*(.1+v*.9*(tip?1:.88))),.75)*(j===(m||5)&&tip?0:1); return [(i-1)*w/2,v*len,bend*v*v+(i===1?0:wid*.14*Math.sin(PI*v))]; },true));

/* a thin ring lying flat (rx = 0) or standing, lighter than the pen's own */
const hoop=(p,k,col,x,y,z,R,r,rx,ry,rz)=>p.geo(k,col,memo('h'+R+','+r,()=>new THREE.TorusGeometry(R,r,4,18)),x,y,z,rx,ry,rz);
/* a ring of n pointed petals round 0, lying flat: from r0 out to r1, lifted by up at the tips */
const petals=(n,r0,r1,w,up,turn)=>memo('pt'+[n,r0,r1,w,up,turn].join(),()=>{ const P=[], put=(a,b,c)=>{ P.push(...a,...b,...c,...a,...c,...b); }; for(let k=0;k<n;k++){ const a=(k+turn)/n*TAU, at=(r,t,y)=>[Math.sin(a)*r+Math.cos(a)*t,y,Math.cos(a)*r-Math.sin(a)*t], m=(r0+r1)*.55; put(at(r0,0,0),at(m,w/2,up*.4),at(r1,0,up)); put(at(r0,0,0),at(r1,0,up),at(m,-w/2,up*.4)); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(P,3)); g.computeVertexNormals(); return g; });

/* ---------- the things ---------- each fn(p, c, d, f, U): c = main colour, d = second, f = which one */
const size=(U,r,gy,w,h,d)=>{ U.r=r; U.gy=gy; U.w=w; U.h=h; U.d=d; U.top=h+.004; };
const lie=(U,w,h,d)=>{ U.flat=true; U.r=.09; U.gy=.012; U.w=w; U.h=h; U.d=d; U.top=h+.004; };
/* a flat shape laid on the cloth: outline in [x, back] */
const lay=(p,k,col,pts,y,t,b)=>p.geo('paint',col,cut(k,pts,t,b||0),0,y,0,-H);
const line=(p,col,x,y,z,w,d,a)=>p.box('paint',col,x,y,z,w,.0016,d,0,0,a||0);
const MAKE={
  shirt(p,c,d,f,U){ const Y=.034; p.geo('paint',c,pad(.26,.30,Y,.018,.003),0,0,0);
    p.geo('paint',dim(c,.6),egg(.043,.002,.03,14,3),0,Y+.0025,-.112);
    for(const s of [-1,1]){ const F=[[s*.002,.092],[s*.012,.142],[s*.052,.14],[s*.075,.098],[s*.04,.08]]; lay(p,'col'+s,d,s>0?F:F.slice().reverse(),Y+.002,.006,.0015); line(p,dim(c,.8),s*.092,Y+.0034,.005,.0028,.27); }
    p.box('paint',mix(c,0xffffff,.1),0,Y+.0028,.04,.026,.003,.206,.001); for(let i=0;i<4;i++) p.cyl('gloss',d,0,Y+.006,-.045+i*.052,.006,.004,{s:10});
    p.box('paint',dim(c,.93),.054,Y+.003,-.022,.058,.003,.062,.001); line(p,dim(c,.7),.054,Y+.0048,-.05,.058,.0025);
    lie(U,.26,.044,.30); },
  hoodie(p,c,d,f,U){ const Y=.048; p.geo('paint',c,pad(.27,.30,Y,.028,.004),0,0,0);
    /* the hood, folded down over the back: an arch with its opening */
    const O=[[-.09,.142],[-.094,.085],[-.072,.035],[-.035,.006],[0,-.004],[.035,.006],[.072,.035],[.094,.085],[.09,.142]]; lay(p,'hood',dim(c,.92),O,Y+.001,.012,.005);
    lay(p,'hoodin',dim(c,.55),[[-.05,.144],[-.052,.095],[-.032,.058],[0,.044],[.032,.058],[.052,.095],[.05,.144]],Y+.0188,.0015);
    for(const s of [-1,1]){ p.geo('paint',d,tube('cord'+s,[[s*.026,Y+.022,-.058],[s*.03,Y+.022,-.02],[s*.028,Y+.012,.01],[s*.034,Y+.008,.045]],.0032,5),0,0,0); p.cyl('steel',CHR,s*.0345,Y+.008,.049,.0042,.014,{rx:H,s:8}); line(p,dim(c,.78),s*.1,Y+.0045,-.004,.0028,.26); }
    lay(p,'kanga',dim(c,.9),[[-.086,-.14],[.086,-.14],[.086,-.105],[.055,-.056],[-.055,-.056],[-.086,-.105]],Y+.0025,.005,.0018);
    lie(U,.27,.072,.30); },
  jeans(p,c,d,f,U){ const Y=.046; p.geo('paint',c,pad(.25,.30,Y,.02,.003),0,0,0); const st=TAN;
    p.box('paint',dim(c,.82),0,Y+.003,-.122,.236,.005,.036,.002); for(const x of [-.085,0,.085]) p.box('paint',dim(c,1.12),x,Y+.0065,-.122,.012,.004,.044,.001);
    for(const z of [-.137,-.108]) line(p,st,0,Y+.0062,z,.228,.0016);
    for(const s of [-1,1]){ const x=s*.058, P=[[x-.039,.066],[x+.039,.066],[x+.038,.004],[x,-.022],[x-.038,.004]]; lay(p,'pkt'+s,dim(c,1.08),P.slice().reverse(),Y+.002,.0035,.001);
      for(let i=0;i<5;i++){ const a=P[i], b=P[(i+1)%5], L=Math.hypot(b[0]-a[0],b[1]-a[1]); line(p,st,(a[0]+b[0])/2*.997,Y+.0068,-(a[1]+b[1])/2,L*.9,.0016,Math.atan2(b[1]-a[1],b[0]-a[0])); } }
    line(p,st,0,Y+.0035,.0,.0016,.23); line(p,dim(c,.62),0,Y+.0036,.092,.236,.0035); p.cyl('steel',0xb88a50,.03,Y+.008,-.122,.0065,.004,{s:10});
    lie(U,.25,.058,.30); },
  scarf(p,c,d,f,U){ /* knit, folded twice, a fringe at the front */
    for(let i=0;i<3;i++){ p.geo('paint',i===1?dim(c,.9):c,pad(.17,.26,.018,.012,.001),(i===1?.006:0),i*.017,-.018); }
    for(const z of [-.11,-.088,.05,.072]) p.box('paint',d,0,.0532,z,.1715,.0024,.012);
    for(const z of [-.11,-.088,.05,.072]) for(const s of [-1,1]) p.box('paint',d,s*.0852,.043,z,.002,.019,.012);
    for(let i=0;i<12;i++){ const x=-.074+i*.0135; for(const y of [.008,.043]) p.cyl('paint',i%2?c:d,x,y,.128,.003,.045,{rx:H+(y>.02?.12:-.1),rz:(hash(i,y*100|0)-.5)*.25,s:3}); }
    lie(U,.17,.056,.30); },
  socks(p,c,d,f,U){ /* a pair side by side, a paper band round both */
    const O=[[-.037,.14],[.037,.14],[.04,.132],[.038,-.04],[.044,-.062],[.058,-.082],[.064,-.104],[.061,-.124],[.05,-.138],[.033,-.146],[.016,-.144],[.002,-.134],[-.03,-.092],[-.039,-.068],[-.04,-.04],[-.04,.132]];
    for(const s of [-1,1]){ const x=s*.065, P=O.map(q=>[x+s*q[0],q[1]]), R=s>0?P:P.slice().reverse(); lay(p,'sock'+s,c,R,.006,.02,.006);
      p.box('paint',d,x,.0185,-.118,.078,.027,.042,.008); for(let i=0;i<7;i++) p.box('paint',dim(d,.75),x-.03+i*.01,.0325,-.118,.0025,.0015,.038);
      const T=[[.062,-.108],[.061,-.124],[.05,-.138],[.033,-.146],[.016,-.144],[.002,-.134],[-.008,-.122],[.012,-.11],[.038,-.104]].map(q=>[x+s*q[0],q[1]]); lay(p,'toe'+s,d,s>0?T:T.slice().reverse(),.031,.0025);
      line(p,d,x,.0325,-.075,.079,.008); line(p,d,x,.0325,-.059,.079,.004); }
    p.box('paint',0xefe4cc,0,.018,.025,.228,.036,.062,.004).box('gloss',c,0,.0365,.025,.06,.0015,.034);
    lie(U,.26,.04,.29); },
  cap(p,c,d,f,U){ const R=.088;
    p.geo('paint',c,memo('capd',()=>skin(18,7,(i,j)=>{ const a=i/18*TAU, v=j/7*H, r=Math.pow(Math.cos(v),.7); return [Math.sin(a)*R*r,.006+Math.pow(Math.sin(v),.9)*.098,-Math.cos(a)*R*1.08*r]; })),0,0,0);
    p.geo('paint',dim(c,.5),memo('capin',()=>skin(18,2,(i,j)=>{ const a=i/18*TAU, r=1-j*.45; return [Math.sin(a)*R*.99*r,.006+j*.012,Math.cos(a)*R*1.07*r]; })),0,0,0);
    for(let k=0;k<6;k++){ const a=k/6*TAU+TAU/12, P=[]; for(let j=0;j<=6;j++){ const v=j/6*H, r=Math.pow(Math.cos(v),.7); P.push([Math.sin(a)*R*r*1.004,.006+Math.pow(Math.sin(v),.9)*.0985,Math.cos(a)*R*1.084*r]); } p.geo('paint',dim(c,.78),tube('capseam'+k,P,.0011,4),0,0,0); }
    p.geo('paint',d,egg(.012,.007,.012,10,4),0,.105,0);
    /* the brim: a curved tongue out of the front, its sides dipping */
    const brim=(dy,up)=>(i,j)=>{ const u=i/10*2-1, v=j/4, a=u*1.05, x0=Math.sin(a)*R, z0=Math.cos(a)*R*1.07, z1=z0+(.082*Math.sqrt(Math.max(0,1-u*u*.82)))*v; const X=up?i:10-i, uu=up?u:(X/10*2-1), aa=uu*1.05; return [Math.sin(aa)*R*(1+v*.1),.0285-.022*uu*uu-.004*v+dy,Math.cos(aa)*R*1.07+(.082*Math.sqrt(Math.max(0,1-uu*uu*.82)))*v]; };
    p.geo('paint',d,memo('brimT',()=>skin(10,4,brim(.0045,true))),0,0,0).geo('paint',dim(d,.8),memo('brimB',()=>skin(10,4,brim(0,false))),0,0,0);
    const edge=[]; for(let i=0;i<=12;i++){ const u=i/12*2-1, a=u*1.05; edge.push([Math.sin(a)*R*1.1,.0267-.022*u*u-.0019,Math.cos(a)*R*1.07+.082*Math.sqrt(Math.max(0,1-u*u*.82))]); } p.geo('paint',dim(d,.9),tube('brimE',edge,.0028,5),0,0,0);
    /* the gap and strap at the back */
    p.geo('paint',dim(c,.35),cut('capgap',ring(10,.03,.028,0,0,0,PI),.002),0,.008,-R*1.08-.0005,-.1,PI).box('gloss',d,0,.012,-R*1.078,.062,.008,.005,.001);
    size(U,.03,.05,.18,.112,.27); },
  shoes(p,c,d,f,U){ const zs=[-.135,-.122,-.09,-.05,-.01,.035,.075,.11,.133,.14], W=[.022,.037,.042,.041,.042,.047,.049,.043,.028,.008], Ht=[.074,.092,.09,.082,.082,.066,.053,.046,.04,.032];
    const lift=j=>Math.max(0,zs[j]-.075)*.14;
    const sole=memo('sole',()=>skin(8,11,(i,j)=>{ const q=Math.max(0,Math.min(9,j-1)), a=i/8*TAU, k=j===0||j===11?0:1, x=Math.sign(Math.cos(a))*Math.pow(Math.abs(Math.cos(a)),.5), y=Math.sign(Math.sin(a))*Math.pow(Math.abs(Math.sin(a)),.5); return [-x*(W[q]+.004)*k,.014+lift(q)+y*.014*k,zs[q]*1.02]; }));
    const upper=memo('upper',()=>skin(8,11,(i,j)=>{ const q=Math.max(0,Math.min(9,j-1)), a=i/8*PI, k=j===0||j===11?0:1, x=Math.sign(Math.cos(a))*Math.pow(Math.abs(Math.cos(a)),.75); return [x*W[q]*k,.024+lift(q)+Math.pow(Math.sin(a),.7)*(Ht[q]-.024)*k,zs[q]]; }));
    for(const s of [-1,1]){ const x=s*.062, P=(k,col,g,X,Y,Z,rx,ry,rz)=>p.geo(k,col,g,x+X,Y,Z,rx,ry,rz);
      P('paint',c,upper,0,0,0); P('gloss',WH,sole,0,0,0); 
      /* the opening, its padded collar, the tongue */
      P('paint',dim(c,.32),egg(.028,.004,.043,10,3),0,.0885,-.082,.1); P('paint',d,memo('collar',()=>tube('collar',ring(10,.03,.045).map(q=>[q[0],0,q[1]]).concat([[.03,0,0]]),.0058,4)),0,.0875,-.082,.1);
      p.box('paint',mix(c,0xffffff,.25),x,.078,-.02,.036,.008,.062,0,.3);
      for(let i=0;i<3;i++){ const z=-.02+i*.029, y=[.084,.0745,.0635][i]; P('gloss',WH,memo('lace',()=>tube('lace',[[-.027,-.012,0],[-.014,.001,0],[.014,.001,0],[.027,-.012,0]],.0027,4)),0,y,z,0,i%2?.22:-.22); }
      for(const e of [-1,1]){ P('gloss',WH,memo('bow'+e,()=>tube('bow'+e,[[0,0,0],[e*.013,.009,.002],[e*.025,.002,.008],[0,0,0]],.0023,3)),0,.087,-.027); if(e===s) P('paint',d,tube('stripe'+s+e,[[e*.0425,.036,-.095],[e*.0425,.048,-.05],[e*.044,.056,.0],[e*.0475,.043,.05]],.0032,3),0,0,0); }
      P('paint',d,egg(.017,.011,.006,8,3),0,.076,-.1325); }
    size(U,.045,.05,.23,.098,.29); },
  bouquet(p,c,d,f,U){ const sun=f==='sun', daisy=f==='daisy', paper=sun?0xc8a878:d, tie=sun?0x9a4a2a:0xb83a5a;
    p.geo('paint',paper,memo('wrap',()=>skin(14,3,(i,j)=>{ const a=i/14*TAU, v=j/3, r=.016+v*.072+v*v*.012; return [Math.sin(a)*r,v*(.2+.032*v*(-Math.cos(a))+.009*v*Math.cos(a*5)),Math.cos(a)*r]; },true)),0,0,0);
    p.geo('paint',mix(paper,0xffffff,.45),memo('wrap2',()=>skin(6,1,(i,j)=>{ const a=-1.1+i/6*2.2, r=j?.069:.043; return [Math.sin(a)*(r+.0025),j?.138-Math.abs(a)*.02:.072,Math.cos(a)*(r+.0025)]; },true)),0,0,0);
    p.lathe('gloss',tie,0,0,0,[[.0455,.091],[.0505,.095],[.0485,.099]],18).geo('gloss',tie,egg(.012,.008,.006,6,4),0,.095,.052);
    for(const s of [-1,1]) p.geo('gloss',tie,tube('rib'+s,[[0,.095,.052],[s*.012,.08,.054],[s*.02,.052,.047]],.0035,3),0,0,0);
    const spots=sun?[[0,.36,.01],[-.066,.32,.028],[.068,.314,-.012],[.004,.3,-.062],[.012,.284,.07]]:daisy||f==='tulip'?[[0,.368,.0],[-.058,.342,.026],[.06,.336,.02],[-.04,.334,-.048],[.046,.348,-.04],[.002,.314,.064]]:[[0,.372,.0],[-.058,.338,.03],[.06,.332,.018],[-.022,.334,-.052],[.024,.306,.062]];
    spots.forEach((q,i)=>{ const [x,y,z]=q, rx=Math.atan2(z,.1)*.9+(sun||daisy?.5:0), rz=-Math.atan2(x,.11)*.9;
      p.geo('paint',0x4a7a34,tube('stem'+f+i,[[x*.08,.05,z*.08],[x*.45,.19,z*.45],[x*.85,y-.04,z*.85],[x,y,z]],.0032,3),0,0,0);
      const G=(k,col,g)=>p.geo(k,col,g,x,y,z,rx,0,rz);
      if(f==='rose'){ const col=i%3===2?mix(c,0xffffff,.25):c;
        G('paint',col,memo('r1',()=>skin(8,3,(a,j)=>{ const t=a/8*TAU, R=[.004,.026,.028,.033][j]; return [Math.sin(t)*R,[-.016,-.005,.012,.023+.004*Math.cos(t*4)][j],Math.cos(t)*R]; },true)));
        G('paint',dim(col,.8),memo('r2',()=>skin(7,1,(a,j)=>{ const t=a/7*TAU+.4, R=[.019,.02][j]*(1+.14*Math.cos(t*3)); return [Math.sin(t)*R,[-.002,.03][j],Math.cos(t)*R]; },true)));
        G('paint',mix(col,0xffffff,.1),egg(.012,.03,.012,6,4)); }
      else if(f==='tulip'){ const col=[c,c,mix(c,0xf6d030,.6),mix(c,0xffffff,.4)][i%4];
        G('gloss',col,memo('tu',()=>skin(8,4,(a,j)=>{ const t=a/8*TAU, v=j/4, R=Math.sin(PI*(.04+v*.78))*.026; return [Math.sin(t)*R,-.014+v*.056+(j===4?.012*Math.cos(t*3):0),Math.cos(t)*R]; },true))); }
      else if(daisy){ G('paint',c,petals(12,.006,.034,.012,.002,0)); G('gloss',0xf0b820,egg(.0105,.0075,.0105,7,4)); }
      else { G('paint',c,petals(13,.016,.052,.018,-.004,0)); G('paint',dim(c,.88),petals(13,.016,.046,.018,.004,.5)); G('gloss',0x3f2410,egg(.022,.011,.022,8,3)); }
    });
    for(let i=0;i<5;i++){ const a=i/5*TAU+.3; p.geo('paint',i%2?0x3f7a30:0x54903a,blade(sun?.12:.1,sun?.052:.032,.035,3,true),Math.sin(a)*.03,sun?.18:.19,Math.cos(a)*.03,.38,a); }
    size(U,.05,.085,.2,sun?.42:.4,.2); },
  plant(p,c,d,f,U){ const pot=d;
    p.lathe('gloss',pot,0,0,0,[[0,0],[.05,0],[.053,.006],[.068,.096],[.074,.098],[.075,.116],[.066,.118],[.064,.106],[0,.104]],16).geo('paint',0x3a2a1c,egg(.064,.01,.064,10,3,0),0,.103,0);
    let h=.32;
    if(f==='fern'){ for(let i=0;i<19;i++){ const a=i*2.4, k=i/19, len=.15+.06*hash(i,3), up=.16*(1-k*.2)+k*.04, out=.035+k*.14, col=i%3?c:mix(c,0xd0e070,.3);
        p.geo('paint',col,memo('frond'+i,()=>skin(2,7,(x,j)=>{ const v=j/7, w=.022*Math.sin(PI*(.08+v*.92))*(j%2?1:.45)*(j===7?0:1), r=.012+out*v, y=.104+up*Math.sin(v*PI*(.45+k*.4)); const s=Math.sin(a), q=Math.cos(a), e=(x-1)*w; return [s*r+q*e,y+(x===1?.004:0),q*r-s*e]; },true)),0,0,0); } h=.28; }
    else if(f==='orchid'){ for(let i=0;i<4;i++) p.geo('gloss',i%2?0x3a6a2c:0x477a34,blade(.12,.055,-.045,6,true),0,.105,0,.95,i*H+.5+(i>1?.3:0));
      p.cyl('paint',0x9a7a4a,-.008,.24,-.012,.0028,.28,{s:6}).geo('paint',0x5a7a34,tube('orch',[[0,.1,0],[-.006,.24,-.006],[0,.34,.0],[.028,.382,.012],[.07,.375,.02],[.104,.34,.022]],.003,4),0,0,0);
      [[-.004,.318,.018],[.024,.358,.026],[.058,.366,.034],[.088,.338,.036],[.108,.3,.03]].forEach((q,i)=>{ const [x,y,z]=q;
        for(let k=0;k<5;k++){ const side=k===1||k===4; p.geo('paint',c,blade(side?.031:.028,side?.029:.017,.005,3),x,y,z,0,0,k*TAU/5); }
        p.geo('gloss',0xb02a7a,egg(.0065,.009,.006,6,3),x,y-.006,z+.006); }); h=.4; }
    else { const rib=(a,j)=>1+.09*Math.cos(a*11)*(j>0&&j<7?1:0);
      p.geo('paint',c,turn('cact',[[0,.1],[.032,.104],[.042,.15],[.042,.215],[.037,.255],[.026,.278],[.012,.29],[0,.293]],33,rib),0,0,0);
      for(const [s,y0,len] of [[1,.165,.065],[-1,.2,.045]]){ p.geo('paint',mix(c,0xffffff,.06),tube('arm'+s,[[s*.03,y0,0],[s*.056,y0+.004,0],[s*.07,y0+.018,0],[s*.072,y0+len*.6,0],[s*.072,y0+len,0],[s*.072,y0+len+.012,0]],t=>t>.95?.01:.0185,7),0,0,0); }
      for(let k=0;k<11;k++) for(let j=0;j<2;j++){ const a=k/11*TAU, y=.14+j*.075+(k%2)*.03, r=.0445; p.box('gloss',0xf0e8c0,Math.sin(a)*r,y,Math.cos(a)*r,.0022,.0022,.009,0,0,a); }
      for(let k=0;k<7;k++) p.geo('paint',0xe8588a,blade(.022,.012,-.006,3,true),0,.29,0,.9,k/7*TAU); p.geo('gloss',0xf6d040,egg(.006,.006,.006,8,4),0,.296,0); h=.31; }
    size(U,.062,.065,f==='orchid'?.24:.26,h,f==='cactus'?.15:.24); },
  fruit(p,c,d,f,U){ const stem=(x,y,z,h,rz,rx)=>p.cyl('paint',0x5a3f20,x,y+h/2,z,.0022,h,{r2:.003,s:7,rz:rz||0,rx:rx||0});
    const L=(k,col,P,s,fn)=>p.geo('gloss',col,turn(k,P,s||22,fn),0,0,0);
    if(f==='orange'){ L('orange',c,[[0,.002],[.016,0],[.031,.008],[.039,.024],[.041,.04],[.038,.057],[.028,.072],[.014,.08],[0,.079]]); p.geo('paint',0x5a7a2a,egg(.006,.003,.006,8,3),0,.0795,0); size(U,.038,.04,.082,.082,.082); }
    else if(f==='lemon'){ p.geo('gloss',c,turn('lemon',[[0,-.048],[.006,-.045],[.009,-.039],[.022,-.03],[.031,-.014],[.033,.002],[.029,.019],[.019,.033],[.008,.04],[.006,.047],[0,.049]],22),0,.033,0,0,0,H); p.geo('paint',0x6a7a2a,egg(.003,.005,.005,7,3),.048,.033,0); size(U,.03,.033,.097,.066,.066); }
    else if(f==='tomato'){ L('tomato',c,[[0,.004],[.018,0],[.034,.008],[.041,.024],[.041,.038],[.034,.052],[.02,.061],[.008,.06],[0,.056]],24,(a,j)=>1+.025*Math.cos(a*6)*(j>3?1:0));
      for(let k=0;k<6;k++) p.geo('paint',0x3f7a2c,blade(.026,.009,.004,3,true),0,.058,0,H-.12,k/6*TAU); stem(0,.056,0,.016,.2); size(U,.038,.032,.084,.072,.084); }
    else if(f==='pepper'){ L('pepper',c,[[0,.008],[.014,0],[.027,.002],[.036,.018],[.038,.04],[.041,.066],[.038,.081],[.026,.089],[.011,.083],[0,.078]],32,(a,j)=>1+.11*Math.pow(Math.abs(Math.cos(a*2)),.6)*(j>0&&j<9?1:0)-.05);
      p.geo('paint',0x4a7a2a,egg(.015,.006,.015,10,4),0,.08,0).geo('paint',0x55862e,tube('pstem',[[0,.078,0],[0,.095,0],[.006,.106,0],[.015,.11,0]],t=>.0055-t*.0015,8),0,0,0); size(U,.038,.042,.086,.115,.086); }
    else if(f==='lettuce'){ p.geo('paint',mix(c,0xf0f4c0,.35),turn('head',[[0,.004],[.035,.008],[.058,.032],[.064,.06],[.058,.085],[.042,.104],[.022,.114],[0,.112]],22,(a,j)=>1+.06*Math.sin(a*7+j*2.3)+.04*Math.sin(a*11-j*1.7)),0,0,0);
      for(let k=0;k<9;k++){ const a=k*TAU/9*(k<5?1.8:1)+k*.13, out=k<5?.082:.07, tall=k<5?.072+.014*hash(k,1):.105; p.geo('paint',k<5?c:mix(c,0xd8e890,.3),memo('lf'+k,()=>skin(8,4,(i,j)=>{ const u=i/8*2-1, v=j/4, t=a+u*.72*Math.sin(PI*(.18+v*.64)), r=.012+out*Math.pow(v,.55)+.006*Math.sin(u*9+k)*v; return [Math.sin(t)*r,tall*v*v*(1-.22*u*u)+.006*Math.sin(u*13+k)*v*v+.012*v,Math.cos(t)*r]; },true)),0,0,0); }
      size(U,.06,.05,.19,.12,.19); }
    else if(f==='potato'){ p.geo('paint',c,memo('spud',()=>skin(18,10,(i,j)=>{ const t=i/18*TAU, v=-H+j/10*PI, cf=Math.cos(v), k=1+.07*Math.sin(t*2+v*3)+.05*Math.sin(t*3-v*2+1); return [-Math.cos(t)*cf*.052*k,.031+Math.sin(v)*.031*(1+.04*Math.sin(t*3+2)*cf),Math.sin(t)*cf*.035*k]; })),0,0,0);
      for(const [x,y,z] of [[.012,.047,.028],[-.028,.028,.033],[.033,.022,.026],[-.01,.058,-.012],[.02,.03,-.035],[-.035,.045,-.017]]) p.geo('paint',dim(c,.6),egg(.004,.0028,.004,7,3),x,y,z); size(U,.031,.031,.11,.064,.072); }
    else if(f==='banana'){ for(let k=0;k<3;k++){ const zz=(k-1)*.03, P=[]; for(let i=0;i<=12;i++){ const t=i/12, x=-.085+t*.175; P.push([x,.0145+.062*Math.pow(t-.55,2)*1.9+Math.abs(k-1)*.002,zz*Math.min(1,t*2.6)+(k-1)*.004]); }
        p.geo('gloss',k===1?c:mix(c,0xc8a020,.18),tube('ban'+k,P,t=>.0035+.0135*Math.pow(Math.sin(PI*Math.min(.97,Math.max(.05,t*.9+.05))),.65),6),0,0,0);
        p.geo('paint',0x3a2a14,egg(.006,.0045,.0045,7,3),P[12][0],P[12][1],P[12][2]); }
      p.geo('paint',0x8a8a2a,tube('bstem',[[-.072,.042,0],[-.09,.052,0],[-.102,.062,0]],.0085,8),0,0,0).geo('paint',0x4a3a18,egg(.006,.008,.008,8,3),-.103,.063,0); size(U,.02,.035,.2,.072,.092); }
    else { L('apple',c,[[0,.011],[.012,.002],[.025,0],[.036,.014],[.042,.038],[.042,.054],[.035,.069],[.022,.076],[.009,.071],[0,.066]]); stem(.001,.065,0,.024,-.25); p.geo('paint',d,blade(.032,.018,.004,4,true),.004,.08,0,.25,0,-1.15); size(U,.038,.038,.084,.092,.084); } },
  hammer(p,c,d,f,U){ p.geo('wood',0xc89a62,turn('haft',[[0,0],[.016,0],[.019,.008],[.018,.05],[.0135,.11],[.012,.2],[.0135,.29],[.012,.31],[0,.31]],14),0,0,0);
    p.lathe('paint',c,0,.008,0,[[.0196,0],[.019,.03],[.0172,.062],[.0148,.085]],14);
    const y=.296; p.box('steel',d,0,y,0,.042,.036,.03,.007).cyl('steel',d,.034,y,0,.0125,.03,{rz:H,s:16}).cyl('steel',CHR,.058,y,0,.016,.022,{rz:H,s:16});
    /* the claw: two curved tines */
    for(const s of [-1,1]) p.geo('steel',d,tube('claw'+s,[[-.012,y+.002,s*.005],[-.036,y+.003,s*.006],[-.056,y-.005,s*.0075],[-.07,y-.02,s*.009],[-.077,y-.036,s*.01]],t=>.0085*(1-t*.75),8),0,0,0);
    p.box('steel',CHR,0,y+.02,0,.011,.005,.016,.001);
    size(U,.017,.085,.155,.32,.034); },
  tape(p,c,d,f,U){ const prof=[[-.031,.008],[-.036,.018],[-.038,.032],[-.0375,.044],[-.034,.056],[-.027,.065],[-.017,.071],[-.004,.073],[.01,.0715],[.022,.067],[.031,.058],[.036,.048],[.0375,.035],[.0375,.012],[.035,.005],[.029,.002],[-.02,.002],[-.027,.004]];
    p.geo('gloss',c,cut('tapecase',prof,.028,.005),0,0,-.014).geo('paint',BLK,cut('tapeband',prof,.01,.002,prof.map(q=>[q[0]*.82,.037+(q[1]-.037)*.82])),0,0,-.005,0,0,0,[1.045,1.02,1]);
    for(const s of [-1,1]){ p.cyl('gloss',d,-.002,.038,s*.019,.022,.002,{rx:H,s:24}).cyl('steel',CHR,-.002,.038,s*.0203,.006,.0015,{rx:H,s:14}); }
    p.box('gloss',BLK,.012,.0725,0,.022,.008,.016,.003).box('steel',0xf0d040,.043,.0065,0,.018,.0016,.019).box('steel',CHR,.0525,.006,0,.0025,.012,.022,.0006).box('steel',DK,-.006,.044,-.0215,.016,.05,.0025,.001);
    size(U,.024,.036,.092,.077,.044); },
  driver(p,c,d,f,U){ p.geo('gloss',c,turn('grip',[[0,0],[.012,0],[.016,.006],[.016,.018],[.0125,.024],[.0155,.034],[.0165,.07],[.0145,.092],[.01,.1],[.0125,.106],[.0125,.112],[0,.112]],24,(a,j)=>j>5&&j<8?1-.11*Math.pow(Math.max(0,Math.cos(a*6)),2):1),0,0,0);
    p.lathe('paint',d,0,.036,0,[[.0168,0],[.0174,.03],[.0163,.046]],18).cyl('steel',CHR,0,.12,0,.0075,.018,{r2:.0055,s:14}).cyl('steel',CHR,0,.175,0,.0036,.096,{s:10}).box('steel',CHR,0,.228,0,.0075,.014,.0022,.0006).box('steel',dim(CHR,.85),0,.2375,0,.0066,.007,.0012);
    size(U,.016,.06,.035,.242,.035); },
  flash(p,c,d,f,U){ p.lathe('steel',dim(c,1),0,0,0,[[0,0],[.018,0],[.0215,.004],[.0215,.026],[.019,.03],[.019,.112],[.021,.12],[.031,.142],[.0325,.146],[.0325,.172],[.03,.175],[.026,.175]],22);
    p.lathe('paint',BLK,0,0,0,Array.from({length:13},(_,i)=>[i%2?.0206:.0188,.044+i*.0042]),20); hoop(p,'steel',CHR,0,.17,0,.0285,.0028,H); p.cyl('steel',CHR,0,.167,0,.027,.004,{s:24}).geo('glow',0xfff6d8,egg(.011,.006,.011,12,3,0),0,.1685,0).cyl('clear',0xeaf4f8,0,.174,0,.027,.002,{s:24});
    p.box('gloss',d,0,.102,.0195,.012,.022,.006,.0025); size(U,.019,.07,.066,.176,.066); },
  battery(p,c,d,f,U){ const W=.24, D=.17;
    p.box('gloss',c,0,.079,0,W,.158,D,.008).box('gloss',c,0,.009,0,W+.008,.018,D+.008,.003).box('gloss',dim(c,1.35),0,.163,0,W+.004,.018,D+.004,.004);
    for(let i=0;i<5;i++) for(const s of [-1,1]) p.box('gloss',dim(c,1.15),-.092+i*.046,.083,s*(D/2+.001),.006,.128,.004);
    for(const s of [-1,1]) p.box('paint',d,0,.09,s*(D/2+.0035),.15,.064,.002).box('paint',WH,0,.09,s*(D/2+.005),.11,.008,.0012);
    for(let i=0;i<6;i++) p.cyl('gloss',dim(c,1.7),-.0625+i*.025,.175,-.022,.0095,.007,{s:14});
    for(const [s,col] of [[-1,0x2a5ab0],[1,0xc82a24]]){ const x=s*.086, z=.042; p.cyl('gloss',col,x,.175,z,.019,.008,{s:18}).cyl('steel',0xa8aeb4,x,.188,z,.0095,.02,{r2:.008,s:14}).box('gloss',WH,x,.1735,z+.027,.014,.001,.004); if(s>0) p.box('gloss',WH,x,.1736,z+.027,.004,.001,.014); }
    /* the strap, from end to end over the top */
    for(const s of [-1,1]) p.box('gloss',BLK,s*.11,.175,-.02,.012,.01,.028); p.geo('gloss',BLK,tube('strap',[[-.11,.178,-.02],[-.102,.198,-.02],[-.082,.209,-.02],[0,.212,-.02],[.082,.209,-.02],[.102,.198,-.02],[.11,.178,-.02]],.0055,6),0,0,0);
    size(U,.0055,.212,.248,.218,.178); U.hang=true; },
  mug(p,c,d,f,U){ p.lathe('gloss',c,0,0,0,[[0,0],[.034,0],[.0395,.005],[.0415,.02],[.0415,.092],[.04,.095],[.0372,.0948],[.0365,.09],[.036,.014],[.031,.01],[0,.01]],26).lathe('gloss',d,0,0,0,[[.0418,.062],[.0418,.076]],26);
    p.geo('gloss',c,tube('ear',[[.039,.079,0],[.055,.079,0],[.066,.068,0],[.068,.05,0],[.061,.032,0],[.05,.024,0],[.039,.022,0]],.0062,9),0,0,0); size(U,.042,.048,.11,.095,.084); },
  vase(p,c,d,f,U){ p.lathe('gloss',c,0,0,0,[[0,0],[.038,0],[.045,.006],[.062,.04],[.068,.075],[.06,.112],[.04,.145],[.027,.175],[.026,.2],[.034,.228],[.039,.238],[.035,.24],[.03,.232],[.022,.2],[.022,.17]],28).geo('paint',dim(c,.35),egg(.0222,.002,.0222,16,2),0,.171,0);
    p.lathe('gloss',d,0,0,0,[[.0668,.064],[.0686,.075],[.0662,.09]],28).lathe('gloss',d,0,0,0,[[.0622,.108],[.0605,.116]],28); size(U,.03,.19,.14,.24,.14); },
  lipstick(p,c,d,f,U){ p.box('gloss',d,0,.021,0,.021,.042,.021,.004).cyl('steel',GOLD,0,.05,0,.0085,.018,{s:18}).cyl('gloss',c,0,.066,0,.0066,.016,{s:16}).sph('gloss',c,0,.074,0,.0066,[1,.9,1]); size(U,.012,.02,.021,.08,.021); },
  perfume(p,c,d,f,U){ p.box('clear',c,0,.034,0,.052,.068,.026,.006).box('gloss',c,0,.027,0,.042,.044,.017,.003).cyl('steel',CHR,0,.073,0,.009,.012,{s:16}).box('gloss',d,0,.09,0,.022,.026,.022,.004); size(U,.018,.035,.052,.104,.026); },
  candle(p,c,d,f,U){ p.cyl('gloss',c,0,.043,0,.038,.072,{s:28}).cyl('paint',dim(c,1.08),0,.0795,0,.03,.001,{s:24}).cyl('paint',0x2a2420,0,.0855,0,.0011,.012,{s:6,rz:.15});
    p.lathe('clear',0xf0f6f8,0,0,0,[[0,.001],[.037,0],[.042,.006],[.042,.092],[.0395,.098]],28).tor('gloss',0xe8f0f2,0,.098,0,.0397,.0022,H).cyl('glass',0xe8f4f6,0,.004,0,.04,.007,{s:28});
    p.lathe('paint',d,0,0,0,[[.0426,.028],[.0426,.064]],28).lathe('paint',GOLD,0,0,0,[[.0429,.033],[.0429,.0355]],28).lathe('paint',GOLD,0,0,0,[[.0429,.0565],[.0429,.059]],28); size(U,.042,.05,.086,.1,.086); },
  teddy(p,c,d,f,U){ const E=(col,a,b,cc,x,y,z,n,m,rx,ry,rz)=>p.geo('paint',col,egg(a,b,cc,n||8,m||5),x,y,z,rx,ry,rz);
    E(c,.062,.074,.055,0,.085,-.008,10,7); E(d,.038,.048,.012,0,.082,.042,8,4);
    E(c,.058,.052,.05,0,.188,0,10,7); E(d,.029,.022,.024,0,.174,.044,9,5); E(BLK,.01,.007,.007,0,.183,.067,6,4);
    p.box('paint',BLK,0,.17,.0675,.0022,.014,.002).box('paint',BLK,0,.1625,.0665,.016,.0022,.002,0,.2);
    for(const s of [-1,1]){ E(BLK,.0065,.0075,.005,s*.022,.197,.0455,6,4); E(WH,.0018,.0018,.0012,s*.0205,.1995,.0502,4,2);
      E(c,.024,.024,.014,s*.043,.23,-.004,8,5); E(d,.0135,.0135,.005,s*.043,.229,.009,7,3);
      E(c,.024,.052,.025,s*.066,.098,.014,8,5,-.42,0,s*.42); E(d,.016,.016,.008,s*.084,.063,.036,6,3,-.42,0,s*.42);
      E(c,.03,.03,.064,s*.046,.031,.05,8,5,0,s*.33); E(c,.031,.034,.022,s*.063,.035,.102,9,5,0,s*.33); E(d,.022,.025,.006,s*.0695,.035,.122,8,3,0,s*.33); }
    size(U,.055,.09,.22,.254,.19); },
  ball(p,c,d,f,U){ const R=.09; for(let k=0;k<8;k++) p.geo('gloss',k%2?d:k%4?c:mix(c,0xf6c830,1),memo('gore'+k,()=>skin(4,10,(i,j)=>{ const t=(k+i/4)/8*TAU, v=-H+j/10*PI; return [Math.sin(t)*Math.cos(v)*R,.0018+R+Math.sin(v)*R,Math.cos(t)*Math.cos(v)*R]; })),0,0,0);
    for(const s of [-1,1]) p.geo('gloss',WH,egg(.021,.004,.021,14,3),0,R+.0018+s*.0878,0); size(U,.05,.09,.18,.18,.18); },
  toycar(p,c,d,f,U){ const body=[[-.088,.022],[-.09,.052],[-.082,.063],[-.052,.066],[-.035,.094],[-.022,.1],[.022,.1],[.034,.094],[.054,.067],[.082,.058],[.09,.048],[.089,.022]];
    p.geo('gloss',c,cut('carbody',body,.066,.006),0,0,-.033);
    const win=[[-.042,.067],[-.028,.089],[-.006,.09],[-.006,.067]], win2=[[.004,.067],[.004,.09],[.025,.089],[.042,.067]];
    for(const s of [-1,1]){ p.geo('gloss',0x28465a,cut('win1',win,.002),0,0,s*.0392-.001).geo('gloss',0x28465a,cut('win2',win2,.002),0,0,s*.0392-.001).box('steel',CHR,.0,.057,s*.0395,.014,.004,.002);
      for(const x of [-.054,.054]){ p.cyl('paint',BLK,x,.022,s*.041,.022,.018,{rx:H,s:16}).cyl('steel',CHR,x,.022,s*.0505,.011,.003,{rx:H,s:10}).cyl('gloss',d,x,.022,s*.0523,.004,.002,{rx:H,s:6}); } }
    p.box('gloss',0x28465a,.0465,.0825,0,.002,.03,.056,0,0,0,.65).box('gloss',0x28465a,-.046,.082,0,.002,.028,.056,0,0,0,-.56);
    for(const s of [-1,1]) p.box('glow',0xfff2b0,.0955,.046,s*.022,.003,.009,.014).box('gloss',0xc8201c,-.0955,.048,s*.024,.003,.008,.012);
    p.box('steel',CHR,.093,.029,0,.008,.01,.07).box('steel',CHR,-.093,.029,0,.008,.01,.07); size(U,.038,.055,.2,.101,.105); },
  ring(p,c,d,f,U){ const W=.058;
    p.box('paint',c,0,.018,0,W,.036,W,.006).box('paint',0xf2ecdf,0,.036,0,W-.01,.004,W-.01,.001).box('paint',0xd8d0c0,0,.0386,.002,.03,.0012,.006);
    hoop(p,'steel',GOLD,0,.047,.002,.0105,.0022); p.cyl('steel',GOLD,0,.058,.002,.0028,.004,{r2:.005,s:8}).cyl('glass',0xeaf8ff,0,.0628,.002,.0052,.0055,{r2:.0028,s:8}).cyl('glow',0xdcefff,0,.0625,.002,.0036,.005,{r2:.0012,s:8});
    /* the lid, open on its hinge at the back */
    const a=-.3, hy=.037, hz=-.029, at=(y,z)=>[hy+y*Math.cos(a)-z*Math.sin(a),hz+y*Math.sin(a)+z*Math.cos(a)];
    let q=at(.029,-.007); p.box('paint',c,0,q[0],q[1],W,.058,.014,.005,a); q=at(.029,.001); p.box('paint',mix(c,0xffffff,.55),0,q[0],q[1],W-.012,.046,.002,.001,a);
    p.cyl('steel',GOLD,0,.037,hz,.0022,W-.016,{rz:H,s:8}).box('steel',GOLD,0,.031,W/2+.001,.008,.008,.002,.001); size(U,.029,.022,.058,.092,.074); },
  neck(p,c,d,f,U){ const a=-.16, at=(y,z)=>[y*Math.cos(a)-z*Math.sin(a)+.01,y*Math.sin(a)+z*Math.cos(a)];
    let q=at(.085,0); p.box('paint',d,0,q[0],q[1],.11,.17,.008,.003,a).box('paint',dim(d,.75),0,.006,-.012,.11,.012,.07,.003);
    p.geo('paint',dim(d,.75),cut('easel',[[0,0],[.045,0],[0,.1]],.006),.003,.01,-.012,0,H);
    for(const s of [-1,1]){ p.cyl('paint',dim(d,.55),s*.036,at(.152,.005)[0],at(.152,.005)[1],.003,.002,{rx:H+a,s:8});
      const P=[[.036,.152],[.034,.12],[.027,.09],[.016,.07],[0,.061]].map(v=>{ const w=at(v[1],.0065); return [s*v[0],w[0],w[1]]; }); p.geo('steel',c,tube('chain'+s,P,.0016,6),0,0,0); }
    q=at(.056,.007); p.tor('steel',c,0,q[0],q[1],.0045,.0012,a); q=at(.042,.009); p.geo('gloss',0x2a7ab8,egg(.0085,.011,.005,10,6),0,q[0],q[1],a).tor('steel',c,0,q[0],q[1],.0095,.0016,a);
    size(U,.02,.05,.11,.182,.075); },
  watch(p,c,d,f,U){ /* round a small cushion lying across */
    p.geo('paint',d,turn('wcush',[[0,-.045],[.018,-.044],[.027,-.036],[.029,0],[.027,.036],[.018,.044],[0,.045]],20),0,.0326,0,0,0,H);
    p.geo('paint',c,memo('wstrap',()=>skin(30,4,(i,j)=>{ const t=i/30*TAU, e=[[-.011,.0298],[-.011,.0322],[0,.0326],[.011,.0322],[.011,.0298]][j]; return [e[0],.0326+Math.cos(t)*e[1],Math.sin(t)*e[1]]; },true)),0,0,0);
    const a=.55, at=r=>[.0326+Math.cos(a)*r,Math.sin(a)*r], P=(k,col,r,rad,h,s)=>{ const q=at(r); p.cyl(k,col,0,q[0],q[1],rad,h,{rx:a,s:s||28}); };
    P('steel',CHR,.0358,.0215,.008); P('steel',GOLD,.0402,.0205,.0018); P('gloss',0xf6f4ee,.0412,.0182,.001);
    for(let k=0;k<12;k++){ const t=k/12*TAU, x=Math.sin(t)*.0152, z=-Math.cos(t)*.0152, q=at(.0419); p.box('gloss',BLK,x,q[0]-Math.sin(a)*z,q[1]+Math.cos(a)*z,.0014,.0006,.0034,0,a,-t); }
    { const q=at(.0424); p.box('gloss',BLK,0,q[0]+Math.sin(a)*.0055,q[1]-Math.cos(a)*.0055,.0016,.0006,.012,0,a).box('gloss',BLK,.004,q[0],q[1],.0095,.0006,.0018,0,a); }
    { const q=at(.0358); p.cyl('steel',CHR,.0232,q[0],q[1],.0032,.005,{rz:H,s:10}); }
    size(U,.029,.035,.092,.078,.066); },
  glasses(p,c,d,f,U){ const O=(rx,ry,n)=>{ const L=[]; for(let i=0;i<n;i++){ const a=i/n*TAU, x=Math.cos(a), y=Math.sin(a); L.push([Math.sign(x)*Math.pow(Math.abs(x),.75)*rx,Math.sign(y)*Math.pow(Math.abs(y),.75)*ry*(y<0?1.08:1)]); } return L; };
    for(const s of [-1,1]){ const x=s*.036, y=.027;
      p.geo('gloss',d,cut('lens',O(.029,.022,20),.0025),x,y,-.00125).geo('gloss',c,cut('rim',O(.0325,.0255,20),.0045,.0008,O(.028,.021,20)),x,y,-.0022);
      p.box('gloss',c,s*.069,.04,-.003,.008,.009,.008,.002);
      p.geo('gloss',c,tube('temple'+s,[[s*.07,.04,-.004],[s*.072,.04,-.03],[s*.072,.038,-.08],[s*.07,.032,-.11],[s*.068,.016,-.128],[s*.066,.004,-.136]],t=>.0026+(t>.7?.001:0),7),0,0,0);
      p.geo('clear',0xdfeaf0,egg(.004,.007,.0025,8,4),s*.01,.022,-.007,0,s*.5); }
    p.geo('gloss',c,tube('bridge',[[-.008,.036,0],[-.004,.0405,.001],[0,.0418,.0012],[.004,.0405,.001],[.008,.036,0]],.0024,7),0,0,0); size(U,.012,.035,.148,.054,.14); },
  helmet(p,c,d,f,U){ const R=(t,v)=>{ const r=Math.pow(Math.max(0,Math.cos(v)),.75), x=Math.sin(t), z=Math.cos(t); return [x*.105*r,.028+Math.sin(v)*.108-(z<0?.016*-z*(1-v/H):0)-.012*Math.abs(x)*(1-v/H),z*(z>0?.128:.142)*r]; };
    p.geo('gloss',c,memo('helm',()=>skin(28,8,(i,j)=>R(i/28*TAU,j/8*H))),0,0,0);
    p.geo('paint',BLK,memo('helmrim',()=>skin(28,2,(i,j)=>{ const q=R(i/28*TAU,0), k=[1.012,1.02,.93][j]; return [q[0]*k,q[1]+[.012,-.004,-.006][j],q[2]*k]; })),0,0,0);
    p.geo('paint',dim(c,.3),memo('helmin',()=>skin(20,3,(i,j)=>{ const t=-i/20*TAU, q=R(t,j/3*H*.96); return [q[0]*.93,.022+(q[1]-.022)*.86,q[2]*.93]; })),0,0,0);
    /* vents: long dark slots lying on the shell */
    const slot=(t0,t1,v0,v1,k,w)=>p.geo('paint',BLK,memo('vent'+k,()=>{ const P=[]; for(let i=0;i<=7;i++){ const u=i/7, q=R(t0+(t1-t0)*u,v0+(v1-v0)*Math.sin(u*PI)); P.push([q[0]*1.008,q[1]+.001,q[2]*1.008]); } return tube('vt'+k,P,t=>w*Math.sin(PI*(.12+t*.76)),4); }),0,0,0);
    for(const s of [-1,1]){ slot(s*.32,s*2.82,.92,1.14,'a'+s,.0075); slot(s*.66,s*1.5,.42,.6,'b'+s,.007); slot(s*1.68,s*2.5,.42,.6,'c'+s,.007); }
    for(let k=0;k<3;k++){ const P=[]; for(let i=0;i<=8;i++){ const v=.3+i/8*(H*2-.6), q=R(v<H?0:PI,v<H?v:PI-v); P.push([(k-1)*.026,q[1]-Math.abs(k-1)*.006+.0012,q[2]*(1-Math.abs(k-1)*.03)]); } if(k===1) p.geo('gloss',d,tube('stripeh',P,.0042,6),0,0,0); }
    size(U,.02,.05,.22,.14,.28); },
  bell(p,c,d,f,U){ p.cyl('paint',BLK,0,.008,0,.016,.016,{s:18}).tor('steel',CHR,0,.008,-.012,.0125,.0042,H).box('paint',BLK,0,.008,-.0245,.012,.016,.006,.002).cyl('steel',CHR,0,.02,0,.006,.01,{s:12});
    p.lathe('steel',c,0,0,0,[[.029,.018],[.0345,.022],[.0345,.03],[.031,.043],[.022,.052],[.011,.0565],[0,.0578]],28).lathe('paint',dim(c,.4),0,0,0,[[0,.04],[.027,.022],[.029,.018]],28).tor('steel',CHR,0,.022,0,.0346,.0016,H);
    p.cyl('steel',d,0,.0595,0,.006,.005,{r2:.0045,s:12}).box('steel',d,.0004,.0605,0,.0075,.001,.0016);
    p.geo('steel',d,tube('lever',[[.012,.016,-.006],[.03,.015,.004],[.04,.015,.016],[.044,.015,.028]],.0028,7),0,0,0).geo('paint',BLK,egg(.0075,.0045,.0095,10,5),.045,.015,.031,0,.4); size(U,.012,.01,.088,.062,.07); },
  bidon(p,c,d,f,U){ p.lathe('gloss',c,0,0,0,[[0,.004],[.028,0],[.035,.004],[.037,.016],[.037,.07],[.0325,.098],[.0315,.118],[.037,.146],[.037,.19],[.033,.208],[.025,.214]],28).lathe('gloss',d,0,0,0,[[.0373,.158],[.0373,.178]],28).lathe('gloss',d,0,0,0,[[.0373,.038],[.0373,.046]],28);
    p.cyl('gloss',d,0,.224,0,.027,.022,{s:26}).cyl('gloss',d,0,.239,0,.026,.01,{r2:.015,s:26}).cyl('gloss',WH,0,.25,0,.0095,.014,{r2:.008,s:16}).cyl('gloss',d,0,.261,0,.0068,.009,{s:14});
    for(let i=0;i<20;i++){ const a=i/20*TAU; p.box('gloss',dim(d,.8),Math.sin(a)*.027,.224,Math.cos(a)*.027,.0022,.02,.0018,0,0,a); } size(U,.033,.11,.075,.266,.075); },
  lamp(p,c,d,f,U){ p.lathe('gloss',c,0,0,0,[[0,0],[.066,0],[.07,.006],[.064,.018],[.042,.028],[.052,.06],[.056,.095],[.045,.135],[.022,.16],[.012,.17],[.012,.18]],22).cyl('steel',GOLD,0,.22,0,.0055,.09,{s:10}); hoop(p,'steel',GOLD,0,.172,0,.0125,.003,H);
    p.geo('glow',0xfff0c8,egg(.022,.03,.022,10,6),0,.275,0).cyl('steel',GOLD,0,.247,0,.012,.02,{s:12});
    p.lathe('paint',d,0,0,0,[[.115,.225],[.072,.372]],28).lathe('glow',mix(d,0xfff0c8,.55),0,0,0,[[.0705,.371],[.1135,.226]],28);
    hoop(p,'paint',dim(d,.72),0,.225,0,.115,.0032,H); hoop(p,'paint',dim(d,.72),0,.372,0,.072,.0028,H); for(let k=0;k<3;k++) p.cyl('steel',GOLD,Math.sin(k*TAU/3)*.035,.366,Math.cos(k*TAU/3)*.035,.0016,.072,{rz:H,ry:k*TAU/3+H,s:6});
    p.cyl('steel',GOLD,0,.335,0,.0022,.066,{s:6}).geo('steel',GOLD,egg(.008,.01,.008,10,6),0,.376,0); size(U,.02,.21,.236,.386,.236); },
  cushion(p,c,d,f,U){ const W=.36, Ht=.34, T=.055, cy=Ht/2+.005;
    const P=(u,v,s)=>[u*W/2*(1-.07*(1-v*v)),cy+v*Ht/2*(1-.07*(1-u*u)),s*(.004+T*Math.pow(Math.max(0,(1-u*u*u*u)*(1-v*v*v*v)),.55))];
    const G=(n)=>Math.sin((n/13*2-1)*H);
    p.geo('paint',c,memo('cush1',()=>skin(13,13,(i,j)=>P(G(i),G(j),1))),0,0,0).geo('paint',c,memo('cush2',()=>skin(13,13,(i,j)=>P(-G(i),G(j),-1))),0,0,0);
    const E=[]; for(const [a,b] of [[0,0],[1,0],[2,0],[3,0]]){ for(let i=0;i<8;i++){ const t=i/8*2-1; E.push(a===0?[t,-1]:a===1?[1,t]:a===2?[-t,1]:[-1,-t]); } } E.push([-1,-1]);
    p.geo('paint',d,memo('pipe',()=>tube('pipe',E.map(q=>P(q[0],q[1],0)),.0052,4)),0,0,0);
    for(const s of [-1,1]) p.geo('paint',d,egg(.017,.017,.007,12,5),0,cy,s*(T+.003));
    size(U,.05,.17,.36,.33,.12); },
  frame(p,c,d,f,U){ const W=.2, Ht=.16, a=-.13, at=(y,z)=>[y*Math.cos(a)-z*Math.sin(a)+.0064,y*Math.sin(a)+z*Math.cos(a)];
    const R=(w,h)=>[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]];
    const C=(k,col,pts,z,t,b,fin,hole)=>{ const q=at(Ht/2,z); p.geo(fin||'paint',col,cut(k,pts,t,b,hole),0,q[0],q[1],a); };
    C('fr',c,R(W,Ht),-.006,.016,.004,'gloss',R(W-.032,Ht-.032).reverse()); C('frin',d,R(W-.03,Ht-.03),.002,.006,0,'gloss',R(W-.042,Ht-.042).reverse());
    C('frback',dim(c,.55),R(W-.012,Ht-.012),-.008,.006,0);
    C('sky',0xa8d4f0,R(W-.034,Ht-.034),-.002,.001,0); C('sun',0xf8d850,ring(16,.014,.014,.035,.028),-.001,.001,0);
    C('hill1',0x8ab070,[[-.083,-.063],[-.083,-.008],[-.045,.024],[-.012,.0],[.02,-.022],[.05,-.063]],-.001,.0016,0);
    C('hill2',0x4f8a4a,[[-.04,-.063],[.01,-.02],[.046,.004],[.083,-.024],[.083,-.063]],-.001,.0024,0);
    C('water',0x4a90c0,[[-.083,-.063],[-.083,-.04],[-.03,-.036],[.02,-.046],[.083,-.04],[.083,-.063]],-.001,.0032,0);
    { const q=at(.066,-.031); p.box('paint',dim(c,.55),0,q[0]-.002,q[1]-.006,.045,.135,.006,.002,.24); } size(U,.012,.06,.2,.162,.075); }
};

/* a taped box with a label, a folder with papers in it, folded wash with a ribbon (js/enh/servicelife.js) */
Object.assign(MAKE,{
  parcel(p,c,d,f,U){ const W=.3, Ht=.2, D=.22; p.box('paint',c,0,Ht/2,0,W,Ht,D,.004).box('gloss',d,0,Ht/2,0,.05,Ht+.002,D+.002,.004); for(const s of [-1,1]) p.box('paint',dim(c,.82),s*.0868,Ht+.0008,0,.122,.0012,.0016);
    p.box('paint',WH,-.088,.115,D/2+.0008,.1,.075,.0012); for(let i=0;i<3;i++) p.box('paint',DK,-.1,.135-i*.014,D/2+.0017,.055-i*.01,.004,.0008); for(let i=0;i<11;i++) p.box('paint',DK,-.128+i*.0078,.089,D/2+.0017,hash(i,5)>.5?.0042:.0022,.013,.0008); size(U,.05,.1,W,Ht,D); },
  /* three golf balls in their box with a window, and a golf glove: a flat hand with a strap */
  sleeve(p,c,d,f,U){ const W=.14, Ht=.046; p.box('paint',c,0,.0012,0,W,.0024,Ht,.001).box('paint',c,0,Ht/2,-Ht/2,W,Ht,.002,.001).box('paint',c,0,Ht,-.012,W,.002,.022,.001).box('paint',c,0,.006,Ht/2,W,.012,.002,.001); for(const s of [-1,1]) p.box('paint',c,s*W/2,Ht/2,0,.002,Ht,Ht,.001).box('paint',d,s*(W/2+.0012),Ht/2,0,.0006,.012,Ht-.01,.0002); for(let i=-1;i<2;i++){ p.sph('gloss',WH,i*.0445,.0235,.001,.0212); for(let k=0;k<9;k++) p.sph('paint',0xdcdcd6,i*.0445+Math.sin(k*2.4)*.0125*Math.sqrt(k/9),.0235+Math.cos(k*2.4)*.0125*Math.sqrt(k/9),.0195,.0018); } size(U,.024,.024,W,Ht,Ht); },
  glove(p,c,d,f,U){ const y=.011; p.box('paint',c,0,y,.02,.082,.02,.09,.01).box('paint',dim(c,.94),0,y,.078,.066,.022,.04,.009).box('gloss',d,.006,y+.0115,.074,.05,.003,.022,.001); for(const [x,l,a] of [[-.031,.056,.1],[-.0105,.068,.03],[.0105,.066,-.03],[.031,.052,-.1]]) p.box('paint',c,x-a*.03,y,-.024-l/2,.0185,.017,l,.008,0,a); p.box('paint',c,-.054,y,.005,.02,.017,.062,.008,0,.62); for(let i=0;i<3;i++) p.box('paint',dim(c,.8),-.018+i*.018,y+.0101,.005,.002,.0008,.026,.0003); size(U,.012,.012,.12,.024,.19); },
  /* a folded leaflet: a color band, a picture, a heading and lines of print; and a child's drawing */
  leaflet(p,c,d,f,U){ const W=.1, Ht=.21; for(let i=0;i<3;i++) p.box('paint',i===1?0xe8e6e0:WH,.0015*(i-1),Ht/2,-.002+i*.0016,W,Ht-i*.002,.0011); const z=.0021; p.box('paint',c,0,Ht-.032,z,W-.002,.055,.0006).box('paint',WH,0,Ht-.03,z+.0006,.066,.009,.0004).box('paint',WH,0,Ht-.043,z+.0006,.044,.004,.0004).box('paint',0x9ec4dc,0,.115,z,.08,.058,.0005).box('paint',0x7a9a5c,0,.096,z+.0005,.08,.02,.0004).cyl('paint',0xf0c94a,.022,.13,z+.0006,.007,.0004,{rx:Math.PI/2,s:14}); for(let i=0;i<6;i++) p.box('paint',0x8a8f96,i===5?-.014:0,.074-i*.0095,z,i===5?.05:.078,.0026,.0004); size(U,.012,.09,W,Ht,.01); },
  art(p,c,d,f,U){ const W=.28, Ht=.21, z=.0014, b=(col,x,y,w,h,rz)=>p.box('paint',col,x,y,z,w,h,.0006,0,0,0,rz||0); p.box('paint',0xfbfaf4,0,Ht/2,0,W,Ht,.0014); for(let i=0;i<14;i++) b(0x4a9a48,-.125+i*.0192,.021+(i%3)*.003,.006,.026,.2*((i%3)-1)); b(0xd0453a,-.055,.064,.09,.056); for(const s of [-1,1]) b(0x7a4a2a,-.055+s*.027,.106,.074,.007,-s*.62); b(0x3a5a9a,-.055,.052,.018,.03); b(0x8ac0e0,-.082,.073,.018,.018); p.cyl('paint',c,.095,.168,z,.02,.0006,{rx:Math.PI/2,s:18}); for(let i=0;i<8;i++){ const a=i*Math.PI/4; b(c,.095+Math.cos(a)*.031,.168+Math.sin(a)*.031,.014,.003,a); }
    for(const [x,h,col] of [[.045,.05,0x3a6ab0],[.078,.036,0xc05a9a]]){ b(0x2c2c30,x,.035+h/2,.003,h); b(col,x,.035+h*.62,.014,h*.42); b(0x2c2c30,x,.035+h*.7,.03,.003); p.cyl('paint',0xe8b48a,x,.042+h,z,.009,.0006,{rx:Math.PI/2,s:14}); } size(U,.012,.09,W,Ht,.01); },
  papers(p,c,d,f,U){ const W=.23, Ht=.31; p.box('paint',c,0,Ht/2,-.006,W,Ht,.003,.002).box('paint',dim(c,1.12),0,Ht/2-.012,.006,W,Ht-.024,.003,.002).box('paint',c,.06,Ht+.005,-.006,.07,.014,.003,.001); for(let i=0;i<3;i++) p.box('paint',WH,.003*(i-1),Ht/2-.004+i*.0015,-.003+i*.003,W-.02,Ht-.02,.0016); p.box('paint',WH,0,.2,.0082,.1,.045,.001).box('paint',DK,0,.205,.0089,.07,.004,.0008); size(U,.012,.25,W,Ht,.02); },
  linen(p,c,d,f,U){ const L=[c,WH,mix(c,0xffffff,.45),dim(c,.72)]; L.forEach((k,i)=>{ const y=.024+i*.044, w=.23-.008*hash(i,3), z=.18-.01*hash(i,4); p.box('paint',k,.004*(hash(i,7)-.5),y,0,w,.04,z,.016).box('paint',dim(k,.86),0,y-.004,z/2-.0045,w-.03,.003,.01); }); p.box('gloss',d,0,.09,0,.022,.182,.186,.004); size(U,.05,.09,.23,.18,.18); } });

/* each kind's usual colours (food, col); f = its variants, by = their own colours */
const K=(food,col,f,by)=>({food,col,f,by});
const KINDS={ sleeve:K(0x1f6b43,0xf4f1ea), glove:K(0xf4f4f0,0x2b2e34), leaflet:K(0x3a6a8a,0xf4f1ea), art:K(0xf0b820,0x3a6ab0), lipstick:K(0xb8263a,0x1f2023), perfume:K(0xf0b8a0,0x24262a), parcel:K(0xc09a6a,0xd8c49a), papers:K(0x2a5a9a,0xf4f1ea), linen:K(0x6a9ac8,0xd8b04a), shirt:K(0x6a9ac8,0xf4f1ea), hoodie:K(0x8a8e96,0xf4f1ea), jeans:K(0x3a5a8a,0x2a4468), scarf:K(0xb8322a,0xf0e2c4), socks:K(0xe8e4da,0x2a5a9a), cap:K(0x2a3a5a,0xb8322a), shoes:K(0x4a4e56,0xe07a2a),
  bouquet:K(0xc4263a,0xe8dcc4,['rose','tulip','daisy','sun'],{rose:[0xc4263a,0xe8dcc4],tulip:[0xd8406a,0xcfe0ee],daisy:[0xf6f4ee,0xe8c8d4],sun:[0xf6b81c,0xc8a878]}),
  plant:K(0x4a8a3a,0xb5623c,['fern','orchid','cactus'],{fern:[0x4a8a3a,0xb5623c],orchid:[0xd86ab8,0xe8e4da],cactus:[0x4f8a58,0xc86a44]}),
  fruit:K(0xc22e28,0x4a8a32,['apple','orange','lemon','tomato','pepper','lettuce','potato','banana'],{apple:[0xb8262a,0x4a8a32],orange:[0xf08a1c,0x4a8a32],lemon:[0xf4d22c,0x4a8a32],tomato:[0xd0342a,0x4a8a32],pepper:[0x3f8a34,0x4a8a32],lettuce:[0x72a83a,0x4a8a32],potato:[0xb89058,0x4a8a32],banana:[0xf2cc34,0x4a8a32]}),
  hammer:K(0xc8382a,0x8a9096), tape:K(0xf0b820,0x2a2b2e), driver:K(0xc8302a,0x1b1c1e), flash:K(0x3a4048,0xe07a2a), battery:K(0x26282c,0x2a6ab0), mug:K(0x2a6a9a,0xf4f1ea), vase:K(0x3a7a8a,0xf0e6d0), candle:K(0xf2e4c8,0x5a7a62), teddy:K(0xa8743e,0xe4c690), ball:K(0xd8342a,0x2a6ac0), toycar:K(0xd0302a,0xf0c030),
  ring:K(0x6a1f34,0xd8b04a), neck:K(0xd8b04a,0x2f3044), watch:K(0x5a3620,0xe8e0d0), glasses:K(0x22242a,0x34485a), helmet:K(0xd8402a,0xf4f1ea), bell:K(0xc8cdd2,0x8a9096), bidon:K(0x2a7ac0,0x26282c), lamp:K(0x3a6a7a,0xf0e2c0), cushion:K(0xc8704a,0xf0e2c4), frame:K(0x8a5a34,0xd8b04a) };
function draw(p,it,U){ const m=it&&it.m, w=m&&m.wrap; if(!w||!Object.prototype.hasOwnProperty.call(MAKE,w)) return false;
  const k=KINDS[w], f=k.f?(k.f.includes(m.f)?m.f:k.f[0]):null, own=f&&k.by[f];
  MAKE[w](p,m.food!=null?m.food:own?own[0]:k.food,m.col!=null?m.col:own?own[1]:k.col,f,U); return true; }
window.SHOPWARES={KINDS,draw};
})();
