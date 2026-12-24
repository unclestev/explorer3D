/* Garbage route (owner jjcodesnow 2026-12-23: "make it so I can actually collect the garbage with the claws and dump it in the
   bucket ... when the bucket gets full, lift up the bucket and dump over the top"). The work of the Scooper truck from his own
   "Garbage truck route" game, ported with the same maths: the claw reaches to a curb cart (carts.js), grips it, lifts it up and over
   to empty it into the bucket; with the bucket full, the big arms lift it over the cab and tip it.
   It is a mode the player turns on himself (🗑 button or CTRL 'trashMode'), only in the Scooper truck; nothing changes in free drive
   and the truck drives and looks as before while it is off. No scores, no fail states.
   The truck's moving parts are separate nodes in models/garbagetruck.glb (tools/scooper-truck/build.py): Arms, Bucket, RamL/R,
   ClawPlate, FingerL/R, BandL/R, ClawRail, ClawRod, ClawMast, ClawArm. Maths below is in the OWNER'S frame (x forward, y up,
   z to the right, origin = his truck's origin) and every matrix is turned into the model's frame by SM (game = (-z, y, x-1.15)).
   Not tried in the real game with real streets; the state machines follow his game line by line. */
(function(){
  'use strict';
  const CAP=4, OPEN=.62, FLAT=Math.PI/2, SHUT=-.06, NEAR=1.78, KX=1, DX=6.95-(3.8+3.15*KX), BX=8.12-DX, JX=7.51-DX, ARM=1.3, PY=1.5, AP=[3.8,2.05], FP=[3.8+3.15*KX,.72];   /* the arches are squeezed toward the truck (tools/scooper-truck/p4.js) */
  const SWING=[0,.015,.05,.13,.38,.76,1.17,1.58,1.99,2.42,2.8], UPS=2, DOWNS=1.45, OVER=1.15, SHIFT=1.15;
  const BAGS=['#2f3a40','#e8e4d8','#5a7d3a','#c9a24a','#7a4a2a','#3a5a8a','#b04a3a','#6a6a6a'];
  const G={ active:false, load:0, emptied:0, ready:false }; window.GARBAGE=G;
  const A={ s:'stow', r:NEAR, tr:NEAR, dx:0, claw:FLAT, L:0, tL:0, cart:null, pick:null, yaw:0, w:0, end:-9, spit:0, moved:false };
  const B={ s:'down', a:0, sp:0, w:0 };
  G.arm=A; G.big=B;
  const rad=d=>d*Math.PI/180, clamp=(v,a,b)=>Math.min(b,Math.max(a,v)), lerp=(a,b,t)=>a+(b-a)*t;
  const step=(a,b,x)=>{ const t=clamp((x-a)/(b-a),0,1); return t*t*(3-2*t); };
  const toward=(v,t,d)=>v<t?Math.min(v+d,t):Math.max(v-d,t);
  const wrap=a=>{ while(a>Math.PI) a-=2*Math.PI; while(a<-Math.PI) a+=2*Math.PI; return a; };
  let md=null, nodes=null, rig=null, held=null, pile=null, bitsG=null, bits=[], time=0, last=0, msg='', msgT=0, UI=null, SM=null, RI=null;

  /* ---------- matrices (the owner's frame) ---------- */
  const M4=()=>new THREE.Matrix4(), T=(x,y,z)=>M4().makeTranslation(x,y,z), RX=a=>M4().makeRotationX(a), RY=a=>M4().makeRotationY(a), RZ=a=>M4().makeRotationZ(a), SC=(x,y,z)=>M4().makeScale(x,y,z);
  const mul=(...ms)=>ms.reduce((a,b)=>a.clone().multiply(b));
  const ap=(m,x,y,z)=>new THREE.Vector3(x,y,z).applyMatrix4(m);
  const toGame=m=>SM.clone().multiply(m).multiply(RI);   /* the node meshes hold rotated, unshifted vertices (q = R p): world = S M R^-1 q */
  function swing(){
    const n=SWING.length-1, q=Math.min(n-1e-6,A.L*n), i=Math.floor(q), k=q-i, v=j=>SWING[clamp(j,0,n)], p0=v(i-1), p1=v(i), p2=v(i+1), p3=v(i+2);
    return { f:Math.max(0,.5*(2*p1+(p2-p0)*k+(2*p0-5*p1+4*p2-p3)*k*k+(3*p1-p0-3*p2+p3)*k*k*k)), sz:lerp(A.r-.5-ARM,OVER,step(0,.62,A.L)), py:PY+.2*step(0,.3,A.L) };
  }
  function grip(){ const w=swing(), a=ARM+.5, d=.62-PY; return [w.sz+a*Math.cos(w.f)-d*Math.sin(w.f), PY+.2*step(0,.3,A.L)+a*Math.sin(w.f)+d*Math.cos(w.f), w.f]; }
  function bucketM(){
    const a=B.a*2.02, n=step(.5,1,B.a)*2.7, c=Math.cos(a), s=Math.sin(a), x=FP[0]-AP[0], y=FP[1]-AP[1];
    return { arms:mul(T(AP[0],AP[1],0),RZ(a),T(-AP[0],-AP[1],0)), b:mul(T(AP[0]+x*c-y*s,AP[1]+x*s+y*c,0),RZ(n),T(-FP[0],-FP[1],0)) };
  }
  function heldM(bm){ const g=grip(); return mul(bm,T(BX+A.dx,g[1],g[0]),RX(-g[2]),T(0,-.62,0),RY(-A.yaw)); }

  /* ---------- where things are, relative to the truck ---------- */
  function local(c){ const dx=(c.lng-S.lng)*MLNG, dy=(c.lat-S.lat)*MLAT, h=rad(S.hdg), sh=Math.sin(h), ch=Math.cos(h); return [dx*sh+dy*ch+SHIFT, dx*ch-dy*sh]; }   /* [forward from the model's origin + 1.15 = his x, right = his z] */
  function world(ax,az){ const f=ax-SHIFT, h=rad(S.hdg), sh=Math.sin(h), ch=Math.cos(h); return { lng:S.lng+(f*sh+az*ch)/MLNG, lat:S.lat+(f*ch-az*sh)/MLAT }; }
  function inReach(){
    if(!window.CARTS) return null; let best=null, bd=9;
    for(const c of CARTS.list.values()){ if(c.held||c.empty) continue; const l=local(c), d=Math.abs(l[0]-BX); if(d<.9&&l[1]>1.6&&l[1]<5.2&&d<bd){ best=c; bd=d; } }
    return best;
  }
  const say=(m)=>{ msg=m; msgT=2.6; };

  /* ---------- the buttons ---------- */
  const here=()=>typeof CARKEY!=='undefined'&&CARKEY==='garbagetruck'&&typeof mode!=='undefined'&&mode==='car';
  const busy=()=>A.s!=='stow'||B.s!=='down';
  G.toggle=function(){
    if(!here()) return say('Choose the Scooper truck first');
    if(G.active&&busy()) return say('Finish what the arms are doing first');
    G.active=!G.active; say(G.active?'Garbage route on':'Garbage route off'); refreshUI();
  };
  G.grab=function(){
    if(!G.active||A.s!=='stow'||B.s!=='down') return;
    if(Math.abs(S.v)>1.2) return say('Stop the truck first');
    if(G.load>=CAP) return say('The bucket is full. Tap Bucket to dump it');
    const c=inReach(); S.v=0; A.cart=null; A.pick=c;
    if(c){ const l=local(c); A.dx=l[0]-BX; A.tr=l[1]; } else { A.dx=0; A.tr=3; say('No cart there. Line one up with the glowing spot'); }
    A.s='reach';
  };
  G.lift=function(){ if(!G.active) return; if(A.s==='held'){ A.tL=1; A.moved=true; } else if(A.s==='stow') say('Grab a cart first'); };
  G.lower=function(){ if(G.active&&A.s==='held'){ A.tL=0; A.moved=true; } };
  G.liftLower=function(){ if(A.s==='held'&&A.tL===1&&A.L>0.02) G.lower(); else G.lift(); };
  G.bucket=function(){
    if(!G.active) return; if(A.s!=='stow') return say('Put the cart down first'); if(B.s!=='down') return;
    S.v=0; B.s='up';
  };

  /* ---------- the rig: nodes, the pile in the bucket, the flying bits ---------- */
  const NAMES={ arms:'Arms', bucket:'Bucket', ramL:'RamL', ramR:'RamR', plate:'ClawPlate', fingerL:'FingerL', fingerR:'FingerR', bandL:'BandL', bandR:'BandR', rail:'ClawRail', rod:'ClawRod', mast:'ClawMast', armM:'ClawArm' };
  function setup(){
    const M=typeof MODELS!=='undefined'&&MODELS.garbagetruck; if(!M||!M.g||!window.THREE) return false;
    if(M===md&&nodes) return true;
    md=M; const root=M.g.children[0]; if(!root) return false;
    nodes={}; for(const k in NAMES){ const n=root.getObjectByName(NAMES[k]); if(!n) return false; n.matrixAutoUpdate=false; nodes[k]=n; }
    SM=new THREE.Matrix4().set(0,0,-1,0, 0,1,0,0, 1,0,0,-SHIFT, 0,0,0,1); RI=new THREE.Matrix4().set(0,0,1,0, 0,1,0,0, -1,0,0,0, 0,0,0,1);
    rig=root;
    pile=new THREE.Mesh(new THREE.BoxGeometry(1,1,1).translate(0,.5,0), new THREE.MeshLambertMaterial({color:0x4a463d})); pile.matrixAutoUpdate=false; pile.visible=false; root.add(pile);
    bitsG=new THREE.Group(); root.add(bitsG);
    const geo=new THREE.BoxGeometry(1,1,1);
    for(let i=0;i<56;i++){ const m=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({color:BAGS[i%8]})); m.visible=false; bitsG.add(m); bits.push({m,on:false}); }
    G.ready=true; return true;
  }
  const BITSIZE=()=>.12+Math.random()*.1;
  function spill(m,n,kind,spread,push){
    for(let i=0;i<n;i++){ const b=bits.find(q=>!q.on); if(!b) return; const sp=spread(), p=ap(m,sp[0],sp[1],sp[2]);
      Object.assign(b,{on:true,k:kind,p,v:new THREE.Vector3((Math.random()-.5)*.8,-Math.random()*1.2,(Math.random()-.5)*.8-(push||0)),r:Math.random()*6,w:(Math.random()-.5)*8,s:BITSIZE(),box:Math.random()<.3});
      b.m.material.color.set(BAGS[Math.random()*8|0]); b.m.scale.set(b.s*(b.box?1.3:1),b.s*(b.box?.8:1),b.s); b.m.visible=true; }
  }
  function dropHeld(){   /* put the cart down where the claw has it: now, or when the car changes */
    if(!A.cart) return; const c=A.cart, p=ap(heldM(bucketM().b),0,0,0), w=world(p.x,p.z);
    c.lng=w.lng; c.lat=w.lat; c.hd=rad(S.hdg)+Math.PI/2+A.yaw; c.held=false; A.cart=null; if(held){ rig.remove(held); held=null; }
  }
  G.reset=function(){ if(held&&A.cart) dropHeld(); Object.assign(A,{s:'stow',r:NEAR,tr:NEAR,dx:0,claw:FLAT,L:0,tL:0,cart:null,pick:null,spit:0}); Object.assign(B,{s:'down',a:0,sp:0}); G.load=0; for(const b of bits){ b.on=false; b.m.visible=false; } };

  /* ---------- the state machines, from his game ---------- */
  function update(dt){
    time+=dt;
    if(A.s==='reach'){ A.r=toward(A.r,A.tr,2.7*dt); A.claw=toward(A.claw,OPEN,3.2*dt); if(A.r===A.tr&&A.claw===OPEN) A.s='clamp'; }
    else if(A.s==='clamp'){
      A.claw=toward(A.claw,SHUT,3.6*dt);
      if(A.claw===SHUT){
        if(A.pick){ const c=A.pick, tpl=CARTS.tpl(c.lid);
          if(!tpl){ A.s='release'; say('The cart is still loading'); }
          else { A.cart=c; c.held=true; const h=rad(S.hdg); A.yaw=wrap((c.hd-h)-Math.PI/2); A.s='held'; A.L=A.tL=0; A.moved=false;
            held=tpl.clone(true); held.matrixAutoUpdate=false; rig.add(held); held.userData.lid=held.getObjectByName('Lid'); held.userData.lv=0; held.userData.la=0; }
        } else A.s='release';
      }
    }
    else if(A.s==='held'){
      if(A.L!==A.tL){ const f=Math.min(1,.3+Math.min(Math.abs(A.L-A.tL),Math.abs(A.L-(1-A.tL)))*7); A.L=toward(A.L,A.tL,f*dt/(A.tL?UPS:DOWNS)+.0004); }
      A.yaw=toward(A.yaw,0,1.5*dt);
      if(A.L>.86&&!A.cart.empty){ A.cart.empty=true; A.spit=7; A.w=0; }
      if(A.spit>0){ A.w-=dt; if(A.w<=0){ A.w=.09; A.spit--; spill(heldM(bucketM().b),1,'b',()=>[(Math.random()-.5)*.3,.95,(Math.random()-.5)*.3],.5);
        if(!A.spit){ G.load++; G.emptied++; say(G.load>=CAP?'Bucket is full. Tap Bucket':'Emptied: '+G.emptied); } } }
      if(A.moved&&A.tL===0&&A.L===0){ dropHeld(); A.s='release'; }
    }
    else if(A.s==='release'){ A.claw=toward(A.claw,OPEN,3.2*dt); if(A.claw===OPEN) A.s='retract'; }
    else if(A.s==='retract'){ A.r=toward(A.r,NEAR,2.3*dt); if(A.r<A.tr-.35||A.r<2.4) A.claw=toward(A.claw,FLAT,3*dt); A.dx=toward(A.dx,0,dt); if(A.r===NEAR&&A.claw===FLAT&&A.dx===0){ A.s='stow'; A.end=time; } }
    /* the lid of the held cart swings on its hinge as the cart tips, with a little bounce */
    if(held&&held.userData.lid){ const u=held.userData, tilt=grip()[2], target=Math.max(0,tilt-1.25)*1.25+(A.spit>0?.35:0);
      u.lv+=((target-u.la)*70-u.lv*7)*dt; u.la+=u.lv*dt; if(u.la<0){ u.la=0; u.lv*=-.25; } u.lid.rotation.x=u.la; }
    /* the big arms */
    if(B.s==='up'){ B.a=Math.min(1,B.a+dt/3.1); if(B.a>.97&&G.load&&!B.sp){ B.sp=26; B.w=0; } if(B.a===1&&!(B.sp>0)){ B.s='hold'; B.w=.7; } }
    if(B.sp>0){ B.w-=dt; if(B.w<=0){ B.w=.035; B.sp--; spill(bucketM().b,1,'h',()=>[8.1-DX+Math.random()*1.1,1.8,(Math.random()-.5)*1.9],0); if(!B.sp){ B.sp=-1; G.load=0; say('Dumped'); } } }
    if(B.s==='hold'){ B.w-=dt; if(B.w<=0){ B.s='dn'; B.sp=0; } }
    if(B.s==='dn'){ B.a=Math.max(0,B.a-dt/2.8); if(B.a===0) B.s='down'; }
    for(const b of bits){ if(!b.on) continue; b.v.y-=9.8*dt; b.p.addScaledVector(b.v,dt); b.r+=b.w*dt;
      if(b.k==='b'&&b.p.y<2&&b.p.y>.3&&Math.abs(b.p.z)>1) b.v.z*=.5;
      if(b.p.y<(b.k==='b'?.6+G.load*.2:2.3)){ b.on=false; b.m.visible=false; } }
    msgT-=dt;
  }

  /* ---------- put it all on the nodes ---------- */
  function place(){
    const bm=bucketM(), g=grip(), gm=mul(bm.b,T(BX+A.dx,g[1],g[0]),RX(-g[2])), set=(k,m)=>{ nodes[k].matrix.copy(toGame(m)); nodes[k].matrixWorldNeedsUpdate=true; };
    set('arms',bm.arms); set('bucket',bm.b);
    const q=ap(mul(T(AP[0],AP[1],0),RZ(B.a*2.02),T(-AP[0],-AP[1],0)),3.8+(3.5-3.8)*KX,1.9,0), dx=q.x-1, dy=q.y-1.2, L=Math.hypot(dx,dy);
    set('ramL',mul(T(1,1.2,-1.5),RZ(Math.atan2(dy,dx)),SC(L,1,1))); set('ramR',mul(T(1,1.2,1.5),RZ(Math.atan2(dy,dx)),SC(L,1,1)));
    set('plate',gm);
    const fold=step(.8,FLAT,A.claw), tight=A.claw<.12&&!!(A.cart||A.pick)&&A.s!=='stow', slack=Math.max(.06,Math.min(1,(A.claw-SHUT)/.6));
    for(const s of [-1,1]){ const fm=mul(gm,T(s*(.4-.3*fold)+.15*fold,0,-.42+.12*fold),RY(s*A.claw),SC(s,1,1-(s<0?.2:.4)*fold)), n=s<0?'L':'R'; set('finger'+n,fm); set('band'+n,mul(fm,SC(slack,1,1))); nodes['band'+n].visible=!tight; }
    const w=swing(), jx=JX+A.dx, mast=mul(bm.b,T(jx,w.py,w.sz));
    set('rail',mul(bm.b,T(jx,.45,w.sz))); set('rod',mul(bm.b,T(jx,.45,-1.1),SC(1,1,Math.max(.05,w.sz+1.1)))); set('mast',mast); set('armM',mul(mast,RX(-w.f)));
    if(held&&A.cart){ held.matrix.copy(SM.clone().multiply(heldM(bm.b))); held.matrixWorldNeedsUpdate=true; }
    const fill=B.sp>0?G.load*B.sp/26:G.load;
    if(fill>0){ pile.visible=true; pile.matrix.copy(SM.clone().multiply(mul(bm.b,T(8.35-DX,.5,0),SC(1.05,.12+.55*fill/CAP,2.1)))); pile.matrixWorldNeedsUpdate=true; } else pile.visible=false;
    for(const b of bits){ if(!b.on) continue; b.m.position.set(-b.p.z,b.p.y,b.p.x-SHIFT); b.m.rotation.set(b.r*.7,b.r,0); }
  }

  /* ---------- the buttons on the screen ---------- */
  function build(){
    const css=document.createElement('style');
    css.textContent='#gcBox{position:absolute;left:var(--gap,10px);bottom:calc(var(--gap,10px) + 222px);z-index:31;display:none;flex-direction:column;gap:6px;align-items:flex-start;max-width:min(70vw,420px)}'+
      '#gcBox.on{display:flex}#gcBox .r{display:flex;gap:6px;flex-wrap:wrap}#gcBox button{height:40px;padding:0 12px;border:0;border-radius:12px;background:rgba(20,26,38,.86);color:#fff;font:700 14px system-ui;box-shadow:0 2px 8px rgba(0,0,0,.35);touch-action:none}'+
      '#gcBox button:active{background:#2563eb}#gcBox button.go{background:#16a34a}#gcBox button.dim{opacity:.45}#gcBox .h{color:#fff;font:600 12px system-ui;text-shadow:0 1px 3px #000;background:rgba(20,26,38,.55);padding:4px 8px;border-radius:8px}';
    document.head.appendChild(css);
    UI=document.createElement('div'); UI.id='gcBox';
    UI.innerHTML='<div class="r"><button id="gcMode" aria-label="Garbage route on or off">🗑 Route</button></div><div class="r" id="gcAct" style="display:none"><button id="gcGrab">Grab</button><button id="gcLift">Lift</button><button id="gcLower">Lower</button><button id="gcBkt">Bucket</button></div><div class="h" id="gcHint" style="display:none"></div>';
    document.body.appendChild(UI);
    UI.addEventListener('pointerdown',e=>e.stopPropagation());
    const on=(id,f)=>{ const b=document.getElementById(id); b.addEventListener('pointerdown',e=>{ e.stopPropagation(); e.preventDefault(); f(); }); b.addEventListener('click',e=>{ e.stopPropagation(); if(e.detail===0) f(); }); };
    on('gcMode',G.toggle); on('gcGrab',G.grab); on('gcLift',G.lift); on('gcLower',G.lower); on('gcBkt',G.bucket);
    setInterval(refreshUI,200);
  }
  function refreshUI(){
    if(!UI) return; const h=here(); UI.classList.toggle('on',h); if(!h) return;
    const mb=document.getElementById('gcMode'); mb.textContent=G.active?'🗑 Route: on':'🗑 Route'; mb.style.background=G.active?'#16a34a':'';
    document.getElementById('gcAct').style.display=G.active?'flex':'none';
    const near=G.active&&!busy()&&inReach(), q=id=>document.getElementById(id);
    let hint='', go='';
    if(G.active){
      if(msgT>0&&msg) hint=msg;
      else if(A.s==='held'){ if(A.cart&&A.cart.empty&&A.spit<=0){ go='gcLower'; hint='Empty. Tap Lower'; } else if(A.L===0&&A.tL===0){ go='gcLift'; hint='Got it. Tap Lift'; } else hint=A.tL?'Up it goes':'Down it comes'; }
      else if(B.s!=='down') hint='Dumping over the top';
      else if(G.load>=CAP){ go='gcBkt'; hint='Bucket is full. Tap Bucket'; }
      else if(near){ go='gcGrab'; hint=Math.abs(S.v)>1.2?'Stop here':'Lined up. Tap Grab'; }
      else if(!busy()) hint='Drive up so a cart is on your right, level with the claws';
    }
    const he=q('gcHint'); if(he.textContent!==hint){ he.textContent=hint; he.style.display=hint?'':'none'; }
    for(const id of ['gcGrab','gcLift','gcLower','gcBkt']) q(id).className=id===go?'go':'';
  }

  /* ---------- every frame ---------- */
  let wasRest=true;
  function frame(){
    if(typeof S==='undefined'||!window.THREE||typeof MODELS==='undefined') return false;
    const now=performance.now(), dt=Math.min(.05,(now-last)/1000||0); last=now;
    if(!here()){ if(!(G.active||busy()||G.load)) return false; G.active=false; if(setup()){ G.reset(); place(); } wasRest=true; return true; }
    if(!setup()) return false;
    if(!G.active&&!busy()&&wasRest) return false;
    if(busy()) S.v=0;   /* the arms are out: the truck stays put */
    update(dt); place(); wasRest=!G.active&&!busy()&&!G.load&&!bits.some(b=>b.on); return true;
  }

  /* Cockpit view (jjcodesnow 2026-12-23: "let me see the bucket, the cans dumping and the arches on the side"): the Expedition seat sits
     behind the Scooper's real cab, so the truck's own body (node Truck + Windows) would be a wall in front of you. Seen from the seat only the
     bucket, arches, rams and claws are drawn, where they always are, and the cabin goes over them. G.seeOut() tells game.js placePhoto to keep the model. */
  let ckHid=false;
  G.seeOut=()=>here()&&!!window.COCKPIT&&!!COCKPIT.on;
  function seat(){
    const M=typeof MODELS!=='undefined'&&MODELS.garbagetruck; const root=M&&M.g&&M.g.children[0]; if(!root) return false;
    const want=G.seeOut(); if(want===ckHid) return false; ckHid=want;
    for(const n of ['Truck','Windows']){ const o=root.getObjectByName(n); if(o) o.visible=!want; }
    return true;
  }
  (window.YD&&YD.onReady?YD.onReady:fn=>fn())(function(){
    try{ build(); FRAME_HOOKS.push(frame); FRAME_HOOKS.push(seat);
      const prev=window.onCarChange; window.onCarChange=function(){ try{ if(!here()&&setup()) G.reset(); G.active=G.active&&here(); }catch(e){} if(typeof prev==='function') return prev.apply(this,arguments); };
    }catch(e){ console.warn('garbage route',e); }
  });
})();
