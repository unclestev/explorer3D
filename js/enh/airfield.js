/* What stands on an airport besides its pavement (owner 2026-12-23: "airports: hangars, terminals, taxiway signs and approach lights").
   js/enh/airports.js draws runways, taxiways and aprons and hands them over; this module says
   - kind(lng,lat,area): which buildings there are hangars or terminals: what OpenStreetMap says, else every building on the airport's own
     ground beside an apron or a taxiway is a hangar. js/enh/buildings.js gives them metal walls and calls dress() for the big sliding doors
     on the side the planes come from, or the glass front and canopy of a terminal;
   - plan(): the hold lines painted where a taxiway meets a runway, and the signs beside the taxiways: white on red with the runway's
     numbers at the hold line, yellow on black = the taxiway you are on, black on yellow with an arrow = the one that goes off there;
   - als(), papi(): the approach lights before a long runway and the four lights beside it that show a pilot the right height.
   Signs carry only runway numbers and taxiway letters, never a name. The signs and lamp posts are one mesh in the car layer.
   window.AIRFIELD = {kind, dress, take, tags, plan, als, papi, near, state} (tests: tools/tests/airfield.test.js) */
(()=>{
'use strict';
const {safe}=YD, hyp=Math.hypot;
const F={fields:[],pave:[],tw:[],tags:[],toM:null,at:'',sig:'',signs:[],posts:[],mesh:null,o:[0,0],n:0};
const inP=(p,x,y)=>{ let c=false; for(let i=0,j=p.length-1;i<p.length;j=i++){ const a=p[i],b=p[j]; if(((a[1]>y)!==(b[1]>y))&&(x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])) c=!c; } return c; };
const segD=(x,y,a,b)=>{ const dx=b[0]-a[0], dy=b[1]-a[1], L=dx*dx+dy*dy||1e-9, t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/L)); return hyp(a[0]+dx*t-x,a[1]+dy*t-y); };
const polyD=(p,x,y)=>{ if(inP(p,x,y)) return 0; let d=1e9; for(let i=0,j=p.length-1;i<p.length;j=i++) d=Math.min(d,segD(x,y,p[j],p[i])); return d; };
/* how far it is to pavement planes use (aprons and taxiways), metres */
function near(x,y,max){ let d=max||1e9; for(const a of F.pave){ if(x<a.b[0]-d||x>a.b[2]+d||y<a.b[1]-d||y>a.b[3]+d) continue; d=Math.min(d,polyD(a.p,x,y)); if(!d) return 0; }
  for(const t of F.tw) for(let i=0;i+1<t.pts.length;i++) d=Math.min(d,Math.max(0,segD(x,y,t.pts[i],t.pts[i+1])-t.w/2)); return d; }

/* ---------- which building is what ---------- */
const memo=new Map();
function kind(lng,lat,A){ if(!F.toM||A<80) return null; const k=lng.toFixed(6)+','+lat.toFixed(6); if(memo.has(k)) return memo.get(k);
  const c=F.toM([lng,lat]), r=Math.sqrt(A); let out=null, bd=Math.max(12,r*.45);
  for(const t of F.tags){ const q=F.toM(t.c), d=hyp(q[0]-c[0],q[1]-c[1]); if(d<bd){ bd=d; out=t.k; } }
  if(!out&&F.fields.some(p=>inP(p,c[0],c[1]))&&near(c[0],c[1],40+r)<40+r) out='hangar';
  memo.set(k,out); return out; }
/* airports.js has drawn an airport (metres round its own origin; toM: from lng, lat) */
function take(o){ F.toM=o.toM; F.fields=o.fields||[]; F.tw=o.tws||[]; F.pave=(o.aps||[]).map(p=>{ let b=[1e9,1e9,-1e9,-1e9]; for(const q of p) b=[Math.min(b[0],q[0]),Math.min(b[1],q[1]),Math.max(b[2],q[0]),Math.max(b[3],q[1])]; return {p,b}; }); memo.clear();
  const sig=o.where+'|'+F.fields.length+'|'+F.pave.length+'|'+F.tw.length+'|'+F.tags.length;
  if(sig!==F.sig){ F.sig=sig; if((F.fields.length||F.tags.length)&&window.ROOFS&&ROOFS.redo) safe('airport buildings',()=>{ if(ROOFS.walls&&ROOFS.walls.cache){ ROOFS.walls.cache.clear(); ROOFS.walls.sig=''; } ROOFS.redo(); }); } }
function tags(list){ F.tags=list||[]; memo.clear(); }

/* ---------- the walls (called by js/enh/buildings.js facades; g: its own drawing tools) ---------- */
const DOORC=['#c9ced2','#b4bcc3','#d9d6cb','#9fb0bd'], TRIMC=['#2f5d8a','#7a2f2a','#3c5b46','#4a4f55'];
/* the sliding doors along a wall L m long of a building h m tall: [{a,b,h}]; w: how deep the building is. A long narrow row of small hangars gets one door per plane */
function bays(L,h,w){ const row=w<22&&L>w*1.8, one=row?13.5:30, n=Math.max(1,Math.round(L/one)), st=L/n, dw=Math.min(st-(row?1.4:3),row?12.4:26), top=Math.max(2.6,Math.min(h-.55,row?4.3:8.5)); if(dw<5) return [];
  return Array.from({length:n},(_,i)=>({a:(i+.5)*st-dw/2,b:(i+.5)*st+dw/2,h:top})); }
function side(E,c,toM){ const m=toM([E.a[0]+E.ux*E.L/2,E.a[1]+E.uy*E.L/2]), nx=E.nx, ny=E.ny; let best=1e9; for(const o of [6,16,30,45]) best=Math.min(best,near(m[0]+nx*o,m[1]+ny*o,60)+o*.25); return best; }
function dress(k,g){ const {P,edges,front,put,pane,entrance,accent,hash,seed,kx,ky,area,wins}=g, at=q=>F.toM([P.cx+q[0]/kx,P.cy+q[1]/ky]);
  const L=edges.filter(E=>E.L>=7).map(E=>({E,d:side(E,null,at)})).sort((a,b)=>a.d-b.d), tr=TRIMC[Math.floor(hash(seed,121)*4)], dc=DOORC[Math.floor(hash(seed,122)*4)];
  if(!L.length) return false; const air=L[0].E, open=L.filter(q=>q.d<34).map(q=>q.E); if(!open.length) open.push(air);
  if(k==='hangar'){ const big=Math.max(...edges.map(E=>E.L)), deep=area/big, used=new Set();
    /* the doors go on the long side of a row, else on the wall that faces the apron and the one across from it only when planes get there too */
    const row=deep<22&&big>deep*1.8, W=open.filter(E=>!row||E.L>big*.5); if(!W.length) W.push(air);
    for(const E of W.slice(0,row?8:3)){ for(const b of bays(E.L,P.h,deep)){ used.add(E); const n=Math.max(2,Math.round((b.b-b.a)/3.2)), w=(b.b-b.a)/n;
        put(E,b.a-.3,b.b+.3,.0,.34,b.h,b.h+.32,tr);                                              /* the track the leaves hang from */
        for(let i=0;i<n;i++){ const s=b.a+i*w, o=i%2?.1:.2; put(E,s+.02,s+w-.02,-.02,o,.04,b.h,i%2?dc:g.shade(dc,.94)); put(E,s+w*.12,s+w*.88,o,o+.025,b.h*.66,b.h*.66+.7,g.glass,hash(seed,130+i)<.5?1:0);
          put(E,s+.02,s+.09,o,o+.04,.04,b.h,g.shade(dc,.78)); }
        put(E,b.a-.22,b.a-.02,0,.26,0,b.h,tr); put(E,b.b+.02,b.b+.22,0,.26,0,b.h,tr);
        accent(E,Math.max(.6,b.a-.7),Math.min(P.h-.4,b.h),{dn:2,bw:.2,bh:.12,pool:5,po:2.2,ws:[.8,1.5]}); } }
    const D=[front].concat(edges.slice().sort((a,b)=>b.L-a.L)).find(E=>!used.has(E)&&E.L>=4); if(D) entrance(D,Math.min(D.L-1.5,Math.max(1.5,D.L*.3))); else entrance(air,1.1); return true; }
  /* a terminal: glass from the floor up on the side of the planes and the side of the road, a deep canopy on posts over each way in */
  for(const E of new Set([front,air])){ if(E.L<5) continue; const a=.9, b=E.L-.9, top=Math.min(P.h-.7,6.4), two=top>4.2;
    if(!pane(E,a,b,.25,two?3:top,.035,'office',500+E.ei,1,'#3b4048')) put(E,a,b,-.04,.03,.25,two?3:top,g.glass,1); wins.push({ei:E.ei,s0:+(a+E.off).toFixed(2),s1:+(b+E.off).toFixed(2),b:.25,h:two?3:top});
    if(two){ if(!pane(E,a,b,3.45,top,.035,'office',540+E.ei,1,'#3b4048')) put(E,a,b,-.04,.03,3.45,top,g.glass,1); }
    for(let s=a;s<=b+.01;s+=(b-a)/Math.max(1,Math.round((b-a)/2.4))) put(E,s-.05,s+.05,.03,.1,.25,top,'#c4c9ce');
    const n=Math.max(1,Math.round(E.L/30)); for(let i=0;i<n;i++){ const m=(i+.5)*E.L/n, w=Math.min(6,E.L/2-1); entrance(E,m); put(E,m-w,m+w,.02,E===front?4.6:2.4,3.02,3.36,'#dfe2e4'); put(E,m-w,m+w,E===front?4.6:2.4,(E===front?4.6:2.4)+.06,2.98,3.42,tr);
      if(E===front) for(const s of [m-w+.4,m+w-.4]) put(E,s-.11,s+.11,4.1,4.32,0,3.02,'#8d949b'); }
    accent(E,1,2.8,{dn:3,pool:4,po:1.8}); accent(E,E.L-1,2.8,{dn:3,pool:4,po:1.8}); }
  return true; }

/* ---------- hold lines and signs (plain geometry, metres) ---------- */
const HOLD=r=>r.L>=1500?60:r.L>=1000?46:38;                          /* from the runway's middle line (FAA: 125 to 250 ft) */
const two=n=>(n<10?'0':'')+n;
/* the runway's numbers as you read them facing it from side sg (+1: on the +n side): the end to your left comes first */
function rwText(r,sg){ const m=/^\s*(\d{1,2})\s*([LRC]?)\s*\/\s*(\d{1,2})\s*([LRC]?)\s*$/i.exec(r.ref||''); if(!m) return ''; const brg=(Math.atan2(r.u[0],r.u[1])*180/Math.PI+360)%360, df=(a,b)=>Math.abs(((a-b)%360+540)%360-180), p=[+m[1]+m[2].toUpperCase(),+m[3]+m[4].toUpperCase()];
  const nA=df(+m[1]*10,brg)<=df(+m[3]*10,brg)?p[0]:p[1], nB=nA===p[0]?p[1]:p[0];      /* nA is painted at end A: you land there heading along u */
  /* standing on the +n side (left of u) and looking at the runway, end A is on your right */
  return sg>0?nB+'-'+nA:nA+'-'+nB; }
function plan(rws,tws){ const lines=[], signs=[], holds=[];
  for(const t of tws) for(const r of rws){ if(!r.paved) continue; const H=Math.max(HOLD(r),r.W/2+12), so=q=>[(q[0]-r.A[0])*r.u[0]+(q[1]-r.A[1])*r.u[1],(q[0]-r.A[0])*r.n[0]+(q[1]-r.A[1])*r.n[1]];
    for(let i=0;i+1<t.pts.length;i++){ const a=t.pts[i], b=t.pts[i+1], A=so(a), B=so(b), L=hyp(b[0]-a[0],b[1]-a[1]); if(L<.5) continue;
      for(const sg of [1,-1]){ const x=A[1]*sg-H, y=B[1]*sg-H; if((x>0)===(y>0)) continue; const f=x/(x-y), s=A[0]+(B[0]-A[0])*f; if(s<-30||s>r.L+30) continue;
        const steep=Math.abs(B[1]-A[1])/L; if(steep<.45) continue;                                      /* it runs along the runway, not to it */
        const p=[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f]; if(holds.some(h=>hyp(h.p[0]-p[0],h.p[1]-p[1])<18)) continue;
        const d=y<0?[(b[0]-a[0])/L,(b[1]-a[1])/L]:[(a[0]-b[0])/L,(a[1]-b[1])/L]; holds.push({p,d,t,r,sg}); } } }
  for(const h of holds){ const {p,d}=h, n=[-d[1],d[0]], w=h.t.w/2, bar=(o,s0,s1)=>lines.push([[p[0]+d[0]*o+n[0]*s0,p[1]+d[1]*o+n[1]*s0],[p[0]+d[0]*(o+.3)+n[0]*s0,p[1]+d[1]*(o+.3)+n[1]*s0],[p[0]+d[0]*(o+.3)+n[0]*s1,p[1]+d[1]*(o+.3)+n[1]*s1],[p[0]+d[0]*o+n[0]*s1,p[1]+d[1]*o+n[1]*s1]]);
    bar(-1.8,-w,w); bar(-1.2,-w,w); for(let s=-w;s<w-.3;s+=1.8) for(const o of [-.6,0]) bar(o,s,Math.min(w,s+.9));   /* two solid lines on the side you wait, two broken ones toward the runway */
    const x=rwText(h.r,h.sg); if(!x) continue; for(const sd of [1,-1]){ const q=[p[0]+n[0]*sd*(w+4)-d[0]*.9,p[1]+n[1]*sd*(w+4)-d[1]*.9]; signs.push({p:q,d,pan:(h.t.ref?sd>0?[['loc',h.t.ref],['red',x]]:[['red',x],['loc',h.t.ref]]:[['red',x]])}); } }
  /* where a taxiway with another name goes off: a sign on the left, 24 m before it */
  const off=(q,m)=>rws.every(r=>{ const s=(q[0]-r.A[0])*r.u[0]+(q[1]-r.A[1])*r.u[1], o=Math.abs((q[0]-r.A[0])*r.n[0]+(q[1]-r.A[1])*r.n[1]); return s<-m||s>r.L+m||o>r.W/2+m; });
  const seen=[]; for(const t of tws){ if(!t.ref) continue; for(const o of tws){ if(!o.ref||o.ref===t.ref) continue; const ends=[o.pts[0],o.pts[o.pts.length-1]];
      for(const J of ends){ let hit=null; for(let i=0;i+1<t.pts.length;i++) if(segD(J[0],J[1],t.pts[i],t.pts[i+1])<2.5){ const a=t.pts[i], b=t.pts[i+1], L=hyp(b[0]-a[0],b[1]-a[1]); if(L>1) hit={a,b,L}; }
        if(!hit||!off(J,30)||seen.some(z=>z.a===t.ref&&z.b===o.ref&&hyp(z.p[0]-J[0],z.p[1]-J[1])<30)) continue; seen.push({a:t.ref,b:o.ref,p:J});
        const e=J===ends[0]?o.pts[1]:o.pts[o.pts.length-2], v=[e[0]-J[0],e[1]-J[1]], vl=hyp(v[0],v[1])||1;
        for(const dr of [1,-1]){ const d=[(hit.b[0]-hit.a[0])/hit.L*dr,(hit.b[1]-hit.a[1])/hit.L*dr], n=[-d[1],d[0]], c=(d[0]*v[1]-d[1]*v[0])/vl, fw=(d[0]*v[0]+d[1]*v[1])/vl; if(Math.abs(c)<.25) continue;
          const back=[J[0]-d[0]*24,J[1]-d[1]*24]; if(!tws.some(q=>{ for(let i=0;i+1<q.pts.length;i++) if(q.ref===t.ref&&segD(back[0],back[1],q.pts[i],q.pts[i+1])<4) return true; return false; })) continue;   /* the taxiway comes from there */
          const q=[back[0]+n[0]*(t.w/2+4),back[1]+n[1]*(t.w/2+4)]; if(!off(q,20)||tws.some(z=>{ for(let i=0;i+1<z.pts.length;i++) if(segD(q[0],q[1],z.pts[i],z.pts[i+1])<z.w/2+2) return true; return false; })||signs.some(z=>hyp(z.p[0]-q[0],z.p[1]-q[1])<9)) continue;
          const left=c>0, ar=left?(fw>.5?'↖':fw<-.5?'↙':'←'):(fw>.5?'↗':fw<-.5?'↘':'→'); signs.push({p:q,d,pan:left?[['dir',ar+o.ref],['loc',t.ref]]:[['loc',t.ref],['dir',o.ref+ar]]}); } } } }
  return {lines,signs,holds}; }

/* ---------- approach lights: [{p,z,c}] and the flashers in the order they flash; end 0: before A, 1: before B ---------- */
function als(r,end){ const u=end?r.u:[-r.u[0],-r.u[1]], o=end?r.B:r.A, at=(s,w)=>[o[0]+u[0]*s+r.n[0]*w,o[1]+u[1]*s+r.n[1]*w], L=[], fl=[];
  for(let i=1;i<=7;i++) for(const w of [-1.5,-.75,0,.75,1.5]) L.push({p:at(i*61,w),z:.35,c:0xfff2d0}); for(const sd of [-1,1]) for(const w of [6,7,8,9,10]) L.push({p:at(305,sd*w),z:.35,c:0xfff2d0});
  for(let i=8;i<=12;i++) fl.push({p:at(i*61,0),z:.45,c:0xeaf2ff}); return {lights:L,flash:fl.reverse()}; }
/* beside the runway on the landing pilot's left, 300 m in. From the ground you are far below the glide path: all four are red */
function papi(r,end){ if(r.L<900) return []; const s=Math.min(300,r.L*.22), at=(q,w)=>[r.A[0]+r.u[0]*q+r.n[0]*w,r.A[1]+r.u[1]*q+r.n[1]*w], sg=end?-1:1; return [0,1,2,3].map(i=>({p:at(end?r.L-s:s,sg*(r.W/2+15+i*7)),z:.7,c:0xff2a20})); }

/* ---------- the mesh: signs, lamp posts, all in one draw ---------- */
const COLS={red:['#b3161c','#fff',null],loc:['#16171a','#f5c518','#f5c518'],dir:['#f2c21a','#111',null]}, SW=1024, RH=64, PX=RH/.9;      /* a sign's face is .9 m tall */
function atlas(list){ const c=document.createElement('canvas'), x=c.getContext('2d'); x.font='800 46px Arial, sans-serif'; const keys=new Map(); let cx=0, cy=1; const put=[];
  for(const s of list){ const k=JSON.stringify(s.pan); if(keys.has(k)) continue; const ws=s.pan.map(p=>Math.ceil(x.measureText(p[1]).width)+30), W=Math.min(SW,ws.reduce((a,b)=>a+b,0)); if(cx+W>SW){ cx=0; cy++; } const e={x:cx,y:cy*RH,W,ws,pan:s.pan}; cx+=W+4; keys.set(k,e); put.push(e); }
  let H=64; while(H<(cy+1)*RH) H*=2; if(H>2048) H=2048; c.width=SW; c.height=H; x.font='800 46px Arial, sans-serif'; x.textAlign='center'; x.textBaseline='middle';
  ['#25282c','#d8752a','#e8e8e4','#3a3f45'].forEach((q,i)=>{ x.fillStyle=q; x.fillRect(i*16,0,16,16); });                 /* plain colors for the boxes: frame, posts, lamp, sign back */
  for(const e of put){ let a=e.x; e.pan.forEach((p,i)=>{ const q=COLS[p[0]]; x.fillStyle=q[0]; x.fillRect(a,e.y,e.ws[i],RH); if(q[2]){ x.strokeStyle=q[2]; x.lineWidth=4; x.strokeRect(a+5,e.y+5,e.ws[i]-10,RH-10); } x.fillStyle=q[1]; x.fillText(p[1],a+e.ws[i]/2,e.y+RH/2+3); a+=e.ws[i]; }); }
  return {c,H,keys}; }
/* s: {signs, posts:[{p,h}], boxes:[{p,u}]} in metres; toLL: back to lng, lat */
function show(s,toLL){ if(typeof THREE==='undefined'||typeof scene==='undefined') return; hide(); if(!s.signs.length&&!s.posts.length) return;
  const T=atlas(s.signs), tex=new THREE.CanvasTexture(T.c); tex.anisotropy=4; const pos=[], uv=[], base=[S.lng*MLNG,S.lat*MLAT], e0=terrainOn?(map.transform.elevation||0):0, flat=i=>[(i*16+8)/SW,1-8/T.H];
  const G=p=>{ const ll=toLL(p); let el=0; if(terrainOn){ try{ el=(map.queryTerrainElevation(ll)||0)+e0; }catch(e){} } return [ll[0]*MLNG-base[0],el,-(ll[1]*MLAT-base[1])]; };
  const quad=(a,b,c,d,U)=>{ for(const i of [0,1,2,0,2,3]){ pos.push(...[a,b,c,d][i]); uv.push(...(U.length===4?U[i]:U)); } };
  /* a box round o: half sizes along r (sideways), up from y0 to y1, half depth along f */
  const box=(o,r,f,hw,y0,y1,hd,col)=>{ const V=(a,y,b)=>[o[0]+r[0]*a+f[0]*b,o[1]+y,o[2]+r[1]*a+f[1]*b], U=flat(col), q=[[-hw,hd],[hw,hd],[hw,-hd],[-hw,-hd]]; for(let i=0;i<4;i++){ const a=q[i], b=q[(i+1)%4]; quad(V(a[0],y0,a[1]),V(b[0],y0,b[1]),V(b[0],y1,b[1]),V(a[0],y1,a[1]),U); } quad(V(-hw,y1,hd),V(hw,y1,hd),V(hw,y1,-hd),V(-hw,y1,-hd),U); };
  for(const g of s.signs){ const e=T.keys.get(JSON.stringify(g.pan)), hw=e.W/PX/2, o=G(g.p), d=g.d, r=[d[1],d[0]], f=[-d[0],d[1]], y=.35, V=(a,h,b)=>[o[0]+r[0]*a+f[0]*b,o[1]+h,o[2]+r[1]*a+f[1]*b];      /* f: toward whoever reads it; r: their right. z runs south */
    box(o,r,f,hw+.06,y-.06,y+.96,.12,0); for(const a of [-hw*.7,hw*.7]) box([o[0]+r[0]*a,o[1],o[2]+r[1]*a],r,f,.05,0,y,.05,1);
    const u0=e.x/SW, u1=(e.x+e.W)/SW, v0=1-(e.y+RH)/T.H, v1=1-e.y/T.H; quad(V(-hw,y,.13),V(hw,y,.13),V(hw,y+.9,.13),V(-hw,y+.9,.13),[[u0,v0],[u1,v0],[u1,v1],[u0,v1]]); }
  for(const q of s.posts){ const o=G(q.p); box(o,[1,0],[0,1],.04,0,q.z-.08,.04,1); box(o,[1,0],[0,1],q.w||.12,q.z-.1,q.z+.08,q.w||.12,q.w?1:2); }
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  F.mesh=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide})); F.mesh.frustumCulled=false; F.o=base; F.n=s.signs.length; F.dirty=true; scene.add(F.mesh); }
function hide(){ if(!F.mesh) return; scene.remove(F.mesh); F.mesh.geometry.dispose(); F.mesh.material.map.dispose(); F.mesh.material.dispose(); F.mesh=null; F.n=0; }
FRAME_HOOKS.push(function airfieldSigns(){ const m=F.mesh; if(!m) return false; const on=!flying()&&!(window.WALK&&WALK.inside&&WALK.inside.rec); let ch=!!F.dirty; F.dirty=false; if(m.visible!==on){ m.visible=on; ch=true; } if(!on) return ch;
  const s=mpp(S.lat,S.zoom), b=S.camB*Math.PI/180, sb=Math.sin(b), cb=Math.cos(b), e=terrainOn?(map.transform.elevation||0):0, dx=F.o[0]-S.lng*MLNG, dy=F.o[1]-S.lat*MLAT; if(hyp(dx,dy)>6000){ m.visible=false; return true; }
  m.position.set((dx*cb-dy*sb)/s,-e/s,-(dx*sb+dy*cb)/s); m.rotation.set(0,b,0); m.scale.setScalar(1/s); const n=window.YD&&YD.AT?YD.AT.k:0, v=1-.25*Math.min(1,Math.max(0,n)); m.material.color.setRGB(v,v,v); return ch; });
if(typeof SCALE!=='undefined') SCALE.on(r=>{ F.o[0]*=r; });
window.AIRFIELD={kind,dress,take,tags,plan,als,papi,near,bays,rwText,show,hide,state:F};
})();
