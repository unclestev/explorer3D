/* Window glass (owner 2026-12-21: windows "just look like white squares … some kind of window effect and window treatments").
   Every window js/enh/buildings.js places is one flat pane here, drawn by a small shader in the map's own 3D scene, so walls,
   porches and trees cover it properly, all of them in a single draw call. Behind the glass: blinds, curtains, roller shades,
   sheers, shutters or nothing (one kind and colour per house, each window pulled a little differently), and a make-believe room
   worked out per pixel from where you stand (walls, ceiling, floor; shop displays, ceiling lights), not the real rooms walk.js
   builds. On the glass: the sky, a tree line and the sun reflected, stronger at a slant. After dark the lit ones glow.
   Battery: plain dark glass with the same treatments, no room. If the shader can't run, buildings.js draws plain glass instead.
   A pane: {a:[lng,lat], z:[lng,lat], n:[nx,ny], b, h (m), kind, s (0-1 per window), hs (0-1 per building), lit, t, drop, grid, tc, c} */
(()=>{
'use strict';
const {onReady,safe}=YD;
const KIND={house:0,shop:1,office:2,school:3}, TREAT={none:0,blinds:1,curtains:2,shade:3,sheer:4,shutters:5};
const W={ok:false,n:0,list:[],hidden:null,dirty:false,o:null}; let P=null, vb=null, ib=null, loc=null, count=0;

/* what hangs in a building's windows: the same kind and colour throughout, pulled differently from window to window */
const DRAPE=['#d9d0c0','#b9b2a4','#8f9aa6','#7d8b78','#a98f7c','#c9b7a0','#6f7f93','#8a5f56','#e7e1d5'], SLAT=['#f3f1ea','#f3f1ea','#e6dfd0','#8a6a4a','#c7ccd0'], SHADE=['#ece5d6','#d8cdb8','#bfc4c4','#a9a08f'];
const pick=(a,x)=>a[Math.min(a.length-1,Math.floor(x*a.length))];
function look(seed,kind){ const x=hash(seed,131), y=hash(seed,137), hs=hash(seed,139);
  if(kind==='office') return {t:TREAT.blinds,c:pick(['#e9e7e0','#d3d6d6','#c9c2b2'],y),hs,grid:0};
  if(kind==='school') return {t:y<.7?TREAT.blinds:TREAT.shade,c:pick(['#dcd8cc','#c4c8c8'],x),hs,grid:3};
  if(kind==='shop') return {t:0,c:'#ffffff',hs,grid:0};
  const t=x<.36?TREAT.blinds:x<.68?TREAT.curtains:x<.8?TREAT.shade:x<.9?TREAT.sheer:TREAT.shutters;
  return {t,c:t===TREAT.curtains?pick(DRAPE,y):t===TREAT.shade?pick(SHADE,y):t===TREAT.blinds?pick(SLAT,y):'#f6f4ee',hs,grid:hs<.4?1:hs<.72?0:2}; }
/* one window's own pull: 0 open .. 1 covered */
function pull(L,seed,k){ const r=hash(seed,k*7+3), q=hash(seed,k*7+5);
  if(L.t===TREAT.curtains) return r<.12?.95:.3+q*.35; if(L.t===TREAT.blinds) return r<.45?1:r<.6?.12:.3+q*.5;
  if(L.t===TREAT.shade) return .15+q*.6; if(L.t===TREAT.shutters) return r<.7?1:.55; return 1; }

const VS=`ATT vec3 aP; ATT vec4 aU; ATT vec2 aN; ATT vec4 aK; ATT vec4 aS; ATT vec3 aT; ATT vec3 aC;
uniform mat4 uM; uniform vec3 uEye;
VOUT vec3 vP; VOUT vec4 vU; VOUT vec2 vN; VOUT vec4 vK; VOUT vec4 vS; VOUT vec3 vT; VOUT vec3 vC;
void main(){ vP=aP; vU=aU; vN=aN; vK=aK; vS=aS; vT=aT; vC=aC;
  vec3 e=uEye-aP; gl_Position=uM*vec4(aP+e*.0006,1.); }`;                          /* a hair toward the eye: never fights with its own frame far off */
const FS=`precision highp float;
uniform vec3 uEye,uLP,uLC,uSky,uHor,uSun; uniform float uLI,uK,uGl,uLow;
VIN vec3 vP; VIN vec4 vU; VIN vec2 vN; VIN vec4 vK; VIN vec4 vS; VIN vec3 vT; VIN vec3 vC;
float h1(float x){ return fract(sin(x*91.17+7.3)*43758.55); }
float cov(float d,float hw,float px){ return clamp((hw-abs(d))/px+.5,0.,1.)*min(1.,2.*hw/px); }
float ns(float x){ float i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(h1(i),h1(i+1.),f); }
/* the map's own light on a wall facing n, so frames here match the ones buildings.js draws */
vec3 lit(vec3 c){ c+=.03; float v=dot(c,vec3(.2126,.7152,.0722)), d=clamp(dot(vec3(vN.x,-vN.y,0.),uLP),0.,1.);
  d=mix(1.-uLI,max(1.-v+uLI,1.),d); return clamp(c*d*uLC,mix(vec3(0.),vec3(.3),1.-uLC),vec3(1.)); }
void main(){
  vec2 p=vU.xy, S=vU.zw, px=max(fwidth(p),vec2(1e-4)); float kind=floor(vK.x+.5), sd=vK.y, on=vK.z*smoothstep(.3,.6,uK), tr=floor(vK.w+.5), hs=vS.x, drop=vS.y, grid=floor(vS.z+.5);
  vec2 n=normalize(vN); vec3 V=normalize(vP-uEye); vec3 d=vec3(dot(V.xy,vec2(-n.y,n.x)),V.z,max(.02,-dot(V.xy,n)));
  float day=1.-uK, cell=0.;
  if(kind==2.){ cell=floor(p.x/1.5); sd=h1(sd*57.+cell); drop=sd<.25?1.:sd<.55?.12:h1(sd*9.)*.7; if(h1(sd*31.)<.25) on*=.12; }
  if(kind==3.) drop=sd<.3?.9:sd<.6?.1:.45;
  /* the room */
  vec3 warm=kind==0.?vec3(1.,.80,.50):vec3(1.,.93,.78), c;
  if(uLow>.5) c=mix(vec3(.10,.13,.16)*(.35+.65*day),warm*.85,on);
  else {
    float D=kind==0.?4.2:kind==1.?9.:7., yf=kind==1.?-.3:-.9, yc=S.y+(kind==0.?.4:.3), m=kind==0.?1.1+hs:kind==1.?1.:30.;
    float tx=(d.x>0.?S.x+m-p.x:-m-p.x)/(abs(d.x)<1e-4?1e-4:d.x), ty=(d.y>0.?yc-p.y:yf-p.y)/(abs(d.y)<1e-4?1e-4:d.y), tz=D/d.z, t=min(tz,min(tx,ty));
    vec3 q=vec3(p,0.)+d*t; float z=q.z/D, glow=0.;
    vec3 wall=kind==0.?mix(vec3(.80,.74,.64),vec3(.62,.68,.72),hs):vec3(.80,.80,.77);
    if(t==ty){ if(d.y>0.){ c=vec3(.88); if(kind>0.){ vec2 g=abs(fract(vec2(q.x/2.4,q.z/2.2))-.5); glow=(1.-smoothstep(.22,.25,g.x))*(1.-smoothstep(.10,.13,g.y)); } }
      else c=kind==0.?mix(vec3(.45,.31,.20),vec3(.55,.50,.44),step(.5,h1(hs*13.))):vec3(.55,.54,.51); }
    else { c=wall; if(t==tz){
        if(kind==0.){ float dx=q.x-S.x*(.1+.9*sd); if(sd<.5){ if(abs(dx)<.45&&q.y<1.25) c*=.38; } else if(abs(dx)<.5&&abs(q.y-.75)<.33) c=mix(vec3(.25,.33,.40),vec3(.60,.42,.28),h1(sd*7.)); }   /* a doorway, or a picture */
        else if(kind==1.){ float r=floor(q.y/.45), s=floor(q.x/.32+r*3.7); if(q.y<2.1&&fract(q.y/.45)<.75) c=mix(vec3(.5),vec3(h1(s+r*17.),h1(s*3.1+r),h1(s*7.7+r*5.)),.55)*.85; else c*=.8; } } }
    float dl=mix(.68,.16,sqrt(z))*day*mix(.55,1.,uLC.g);                     /* daylight falls off into the room */
    vec3 a=c*dl; if(kind>0.) a+=glow*vec3(.75,.78,.75)*day*step(.35,vK.z)*.8;
    vec3 b=c*warm*(kind==0.?1.75-.6*z:1.3-.45*z)+glow*vec3(.6,.55,.45);
    c=mix(a+c*vec3(.015,.02,.035)*uK,b,on);
    if(kind==1.){ vec2 w=(vec3(p,0.)+d*(.7/d.z)).xy; float i=floor(w.x/.85), k=h1(i+hs*50.), top=.25+k*.75; vec3 g=vec3(h1(i*2.3+1.),h1(i*5.1+2.),h1(i*3.7+3.))*.55+.2;   /* things on show just inside */
      if(k>.3&&w.y<top&&abs(fract(w.x/.85)-.5)<.2+.2*h1(i*9.)) c=mix(g*(.5*day+.03),g*warm*1.05,on); }
  }
  /* what hangs in the window */
  float a=0.; vec3 tc=vC; float X=kind==2.?p.x-cell*1.5:p.x, wd=kind==2.?1.5:S.x, yT=S.y-p.y, len=S.y*drop, bl=0.;
  if(tr==1.){ float pitch=kind==0.?.052:.045, f=fract(p.y/pitch), soft=clamp(px.y/pitch*1.6,0.,1.); a=clamp((len-yT)/px.y+.5,0.,1.)*mix(mix(.99,.55,smoothstep(.80,.95,f)),.93,soft); tc*=mix(.68+.4*f,.88,soft); tc*=1.-.25*cov(yT-len+.02,.018,px.y); bl=.95; }
  else if(tr==2.){ float e=min(X,wd-X), w=wd*.5*drop*(1.+.05*sin(p.y*5.+sd*20.)), fo=.5+.5*sin(e*46.+sd*9.+.5*sin(p.y*3.)), soft=clamp(px.x*9.,0.,1.); float cu=clamp((w-e)/px.x+.5,0.,1.);
    if(hs>.45){ a=.42; tc=vec3(.93,.92,.88)*(.86+.14*sin(X*70.)*(1.-clamp(px.x*20.,0.,1.))); } a=mix(a,1.,cu); tc=mix(tc,vC*mix(.62+.42*fo,.84,soft),cu); if(hs<.25&&yT<.24){ a=1.; tc=vC*(.70+.2*fo); } bl=.95; }
  else if(tr==3.){ a=clamp((len-yT)/px.y+.5,0.,1.); tc*=.95-.12*cov(yT-len+.03,.012,px.y); bl=1.05; }
  else if(tr==4.){ a=.68+.14*sin(X*62.+sd*9.)*(1.-clamp(px.x*16.,0.,1.)); bl=1.1; }
  else if(tr==5.){ float pn=abs(fract(X/(wd*.5))-.5)*wd*.5, st=1.-clamp((wd*.25-.05-pn)/px.x+.5,0.,1.), f=fract(p.y/.085), soft=clamp(px.y/.05,0.,1.), in5=clamp((len-(S.y-yT))/px.y+.5,0.,1.);
    a=in5*max(st,mix(mix(1.,.35,smoothstep(.72,.9,f)),.86,soft)); tc*=mix(mix(.7+.35*f,.9,soft),.97,st); bl=.8; }
  vec3 hang=mix(lit(tc)*mix(1.12,.55,uK)*(.76+.24*smoothstep(0.,.35,yT)),mix(tc,vec3(1.),.35)*vec3(1.,.84,.56)*bl*1.15,on); if(uK>.3) hang=mix(hang,hang*mix(1.,.45,uK),1.-on);
  c=mix(c,hang,a);
  /* the frame's shadow on what is behind the glass */
  float sh=smoothstep(0.,.16,yT)*.35+.65; sh*=.8+.2*smoothstep(0.,.10,min(X,wd-X)); c*=mix(sh,1.,on*.7);
  c*=vec3(.95,.97,.97);
  /* reflections: each pane sits a hair differently, as real glass does */
  vec3 N=normalize(vec3(n+(vec2(h1(sd*3.),h1(sd*5.))-.5)*.05,(h1(sd*11.)-.5)*.035)), R=reflect(V,N); float F=.09+.10*day+.75*pow(1.-clamp(d.z,0.,1.),4.);
  float az=atan(R.x,R.y)*9., tl=.035+.09*ns(az)+.03*ns(az*5.); vec3 sky=mix(uHor,uSky,smoothstep(0.,.5,R.z));
  if(uLow<.5) sky=mix(sky,uHor,.35*smoothstep(.45,.8,ns(az*.6+R.z*7.))*smoothstep(.05,.3,R.z));
  vec3 env=mix(mix(vec3(.24,.28,.20),vec3(.17,.21,.16),smoothstep(-.25,tl,R.z))*(.12+.88*day),sky,smoothstep(tl-.012,tl+.012,R.z));
  c=mix(c,env,clamp(F,0.,.85)*mix(1.,.5,on));
  c+=vec3(1.,.93,.78)*uGl*(pow(max(dot(R,uSun),0.),500.)*1.2+pow(max(dot(R,uSun),0.),40.)*.10);
  /* frame bars on the glass */
  float b=0.; float ex=min(p.x,S.x-p.x), ey=min(p.y,S.y-p.y);
  if(kind==0.){ b=max(cov(ex,.035,px.x),cov(ey,.035,px.y));
    if(grid<3.) b=max(b,cov(p.y-S.y*.5,.022,px.y));                               /* the meeting rail */
    if(grid==1.) b=max(b,cov(p.x-S.x*.5,.013,px.x)); if(grid==2.){ float gx=S.x/3., gy=S.y/4.; b=max(b,max(cov((fract(p.x/gx+.5)-.5)*gx,.010,px.x),cov((fract(p.y/gy+.5)-.5)*gy,.010,px.y))); } }
  else if(kind==3.){ b=max(max(cov(ex,.03,px.x),cov(ey,.03,px.y)),max(cov(p.x-S.x*.5,.035,px.x),cov(p.y-S.y*.7,.035,px.y))); }
  else if(kind==2.) b=max(cov(min(X,1.5-X),.03,px.x),cov(ey,.03,px.y));
  c=mix(c,lit(vT),b);
  OUT=vec4(clamp(c,0.,1.),1.); }`;

const N=23, hex=h=>[1,3,5].map(i=>parseInt(h.substr(i,2),16)/255);
function program(gl,vs,fs){ const two=typeof WebGL2RenderingContext!=='undefined'&&gl instanceof WebGL2RenderingContext; if(!two&&!gl.getExtension('OES_standard_derivatives')) return null;
  const make=(type,src,v)=>{ const s=gl.createShader(type), head=two?'#version 300 es\n'+(v?'#define ATT in\n#define VOUT out\n':'#define VIN in\nprecision highp float;\nout vec4 oC;\n#define OUT oC\n'):(v?'#define ATT attribute\n#define VOUT varying\n':'#extension GL_OES_standard_derivatives : enable\n#define VIN varying\n#define OUT gl_FragColor\n');
    gl.shaderSource(s,head+src); gl.compileShader(s); if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)&&!gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const p=gl.createProgram(); gl.attachShader(p,make(gl.VERTEX_SHADER,vs||VS,true)); gl.attachShader(p,make(gl.FRAGMENT_SHADER,fs||FS,false)); gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); return p; }

/* the panes as triangles, in metres from the first one's place */
function fill(gl){ W.dirty=false; const L=W.hidden?W.list.filter(q=>!W.hidden.has(q.bk)):W.list, M=maplibregl.MercatorCoordinate, n=Math.min(L.length,16000); count=0; W.n=n; if(!n) return;
  const o=M.fromLngLat(L[0].a), mu=o.meterInMercatorCoordinateUnits(); W.o=[o.x,o.y,mu];
  const v=new Float32Array(n*4*N), ix=new Uint16Array(n*6); let k=0;
  for(let i=0;i<n;i++){ const q=L[i], A=M.fromLngLat(q.a), Z=M.fromLngLat(q.z), ax=(A.x-o.x)/mu, ay=(o.y-A.y)/mu, zx=(Z.x-o.x)/mu, zy=(o.y-Z.y)/mu, w=Math.hypot(zx-ax,zy-ay), h=q.h-q.b, e=q.e||0, tc=hex(q.tc), c=hex(q.c);
    for(let j=0;j<4;j++){ const r=j===1||j===2, u=j>1; v.set([r?zx:ax,r?zy:ay,(u?q.h:q.b)+e, r?w:0,u?h:0,w,h, q.n[0],q.n[1], q.kind,q.s,q.lit,q.t, q.hs,q.drop,q.grid,0, tc[0],tc[1],tc[2], c[0],c[1],c[2]],k); k+=N; }
    const b=i*4; ix.set([b,b+1,b+2,b,b+2,b+3],i*6); }
  gl.bindBuffer(gl.ARRAY_BUFFER,vb); gl.bufferData(gl.ARRAY_BUFFER,v,gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ix,gl.STATIC_DRAW); count=n*6; }

const ATTR=[['aP',3],['aU',4],['aN',2],['aK',4],['aS',4],['aT',3],['aC',3]], UNI=['uM','uEye','uLP','uLC','uLI','uK','uGl','uLow','uSky','uHor','uSun'];
/* where the eye is: the point every line of sight in this matrix runs through */
function eye(m){ const r=i=>[m[i],m[i+4],m[i+8],-m[i+12]], A=r(0), B=r(1), C=r(3), det=(a,b,c)=>a[0]*(b[1]*c[2]-b[2]*c[1])-a[1]*(b[0]*c[2]-b[2]*c[0])+a[2]*(b[0]*c[1]-b[1]*c[0]), D=det(A,B,C);
  return [0,1,2].map(i=>{ const s=R=>{ const q=R.slice(0,3); q[i]=R[3]; return q; }; return det(s(A),s(B),s(C))/D; }); }
function css(c,f){ const m=/^#([0-9a-f]{6})$/i.exec(c||''); if(m) return hex('#'+m[1]); const r=/(\d+)\D+(\d+)\D+(\d+)/.exec(c||''); return r?[r[1]/255,r[2]/255,r[3]/255]:f; }
/* the light, the sky and the sun as they are now (js/enh/doorfit.js uses the same) */
function light(gl,loc){  const L=map.style.light.properties, lp=L.get('position'), lc=L.get('color'), A=YD.AT||{}, k=A.k||0, sp=A.sun, al=sp?sp.alt*Math.PI/180:1, az=sp?sp.az*Math.PI/180:0;
  gl.uniform3f(loc.uLP,lp.x,lp.y,lp.z); gl.uniform3f(loc.uLC,lc.r,lc.g,lc.b); gl.uniform1f(loc.uLI,L.get('intensity')); gl.uniform1f(loc.uK,k); gl.uniform1f(loc.uLow,POWER?1:0);
  gl.uniform3fv(loc.uSky,css(A.sky,[.48,.72,.92])); gl.uniform3fv(loc.uHor,css(A.hor,[.92,.95,.98]));
  gl.uniform3f(loc.uSun,Math.sin(az)*Math.cos(al),Math.cos(az)*Math.cos(al),Math.sin(al)); gl.uniform1f(loc.uGl,al>0?Math.max(0,1-1.4*(A.cloud||0))*Math.min(1,al*12):0); }
function draw(gl){ if(W.dirty) fill(gl); if(!count) return; const T=map.transform, ws=T.worldSize, [ox,oy,mu]=W.o, m=T.projMatrix, sx=mu*ws, M=new Float64Array(16);
  for(let i=0;i<4;i++){ M[i]=m[i]*sx; M[i+4]=-m[i+4]*sx; M[i+8]=m[i+8]; M[i+12]=m[i]*ox*ws+m[i+4]*oy*ws+m[i+12]; }
  gl.useProgram(P); gl.uniformMatrix4fv(loc.uM,false,new Float32Array(M)); gl.uniform3fv(loc.uEye,eye(M)); light(gl,loc);
  gl.bindBuffer(gl.ARRAY_BUFFER,vb); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib); let o=0; for(const [n,c] of ATTR){ const a=loc[n]; if(a>=0){ gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a,c,gl.FLOAT,false,N*4,o); } o+=c*4; }
  gl.disable(gl.CULL_FACE); gl.disable(gl.BLEND); gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0);
  for(const [n] of ATTR) if(loc[n]>=0) gl.disableVertexAttribArray(loc[n]); }

/* put in just over the roofs' layer (buildings.js calls this when it has made that one) */
function layer(before){ if(map.getLayer('win-glass')) return;
  map.addLayer({id:'win-glass',type:'custom',renderingMode:'3d',
    onAdd(m,gl){ try{ P=program(gl); if(!P) return; vb=gl.createBuffer(); ib=gl.createBuffer(); loc={}; for(const [n] of ATTR) loc[n]=gl.getAttribLocation(P,n); for(const n of UNI) loc[n]=gl.getUniformLocation(P,n); W.ok=true; W.dirty=true; }catch(e){ W.ok=false; console.warn('window glass',e); } },
    render(gl){ if(!W.ok) return; try{ draw(gl); }catch(e){ W.ok=false; console.warn('window glass',e); if(window.ROOFS) ROOFS.redo(); } }},before); }
/* the frames round the panes are map data and take a moment to appear: the new panes wait for them (1.5 s at most), or old frames stand there empty */
let next=null, due=0;
function swap(){ if(!next) return; W.list=next; next=null; clearTimeout(due); W.dirty=true; map.triggerRepaint(); }
function set(list){ next=list; clearTimeout(due); if(!list.length) swap(); else due=setTimeout(swap,1500); }
onReady(function windowGlass(){ map.on('sourcedata',e=>{ if(next&&e.sourceId==='roofs'&&e.sourceDataType!=='metadata'&&map.isSourceLoaded('roofs')) swap(); }); });
/* the building you are in shows its real room instead (js/enh/walk.js) */
function hide(keys){ W.hidden=keys&&keys.length?new Set(keys):null; W.dirty=true; map.triggerRepaint(); }
window.WINDOWS={program,eye,light,state:W,layer:b=>safe('window glass',()=>layer(b)),set,hide,look,pull,KIND,TREAT,VS,FS};
})();
