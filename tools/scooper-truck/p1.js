const PI=Math.PI,{sin,cos,abs,min,max,hypot,atan2,sqrt,random}=Math;
const clamp=(v,a,b)=>min(b,max(a,v)),lerp=(a,b,t)=>a+(b-a)*t;
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const I=()=>[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1];
const mul=(...ms)=>ms.reduce((a,b)=>{const o=new Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)o[c*4+r]=a[r]*b[c*4]+a[4+r]*b[c*4+1]+a[8+r]*b[c*4+2]+a[12+r]*b[c*4+3];return o});
const T=(x,y,z)=>[1,0,0,0,0,1,0,0,0,0,1,0,x,y,z,1],S=(x,y,z)=>[x,0,0,0,0,y,0,0,0,0,z,0,0,0,0,1];
const RX=a=>[1,0,0,0,0,cos(a),sin(a),0,0,-sin(a),cos(a),0,0,0,0,1],RY=a=>[cos(a),0,-sin(a),0,0,1,0,0,sin(a),0,cos(a),0,0,0,0,1],RZ=a=>[cos(a),sin(a),0,0,-sin(a),cos(a),0,0,0,0,1,0,0,0,0,1];
const ap=(m,x,y,z)=>[m[0]*x+m[4]*y+m[8]*z+m[12],m[1]*x+m[5]*y+m[9]*z+m[13],m[2]*x+m[6]*y+m[10]*z+m[14]];
const norm=v=>{const l=hypot(...v)||1;return v.map(a=>a/l)},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const hex=h=>[1,3,5].map(i=>(parseInt(h.slice(i,i+2),16)/255)**2.2);
const W=[.003,.006];
const MATS={flat:{t:'atlas',q:[.04,0,0,0]},paint:{t:'atlas',q:[.46,.85,0,0]},worn:{t:'atlas',q:[.3,1.25,0,0]},claw:{t:'atlas',q:[.4,.42,0,0]},plastic:{t:'atlas',q:[.2,.38,0,0]},chrome:{t:'atlas',q:[.9,.1,0,0]},pic:{t:'atlas',q:[.05,0,0,0]},glassy:{t:'atlas',q:[.85,0,0,0]}};
const MATTE=new Set(['#1b1f1f','#2c2f2f','#191b1b','#3a3d3a','#d7f03a','#c58a62']);
const spline=(p,n)=>{const o=[];for(let i=0;i<p.length-1;i++)for(let k=0;k<n;k++){const a=p[max(0,i-1)],b=p[i],c=p[i+1],d=p[min(p.length-1,i+2)],q=k/n;o.push(b.map((_,j)=>.5*(2*b[j]+(c[j]-a[j])*q+(2*a[j]-5*b[j]+4*c[j]-d[j])*q*q+(3*b[j]-a[j]-3*c[j]+d[j])*q*q*q)))}o.push(p[p.length-1]);return o};
class B{
 constructor(m='flat'){this.p={};this.m=I();this.mat=m}
 M(m){this.mat=m;return this}
 tri(a,b,c,col,uv,ns){let mt=this.mat;if(typeof col=='string'){if((mt=='paint'||mt=='worn'||mt=='claw')&&MATTE.has(col))mt='flat';col=hex(col)}
  const fl=norm(cross([b[0]-a[0],b[1]-a[1],b[2]-a[2]],[c[0]-a[0],c[1]-a[1],c[2]-a[2]]));
  const m=this.m,d=this.p[mt]||(this.p[mt]=[]),nn=ns||[fl,fl,fl];
  [a,b,c].forEach((p,i)=>{const n=nn[i],w=norm([m[0]*n[0]+m[4]*n[1]+m[8]*n[2],m[1]*n[0]+m[5]*n[1]+m[9]*n[2],m[2]*n[0]+m[6]*n[1]+m[10]*n[2]]);d.push(...ap(m,...p),...w,...col,...(uv?uv[i]:W))});return this}
 quad(a,b,c,d,col,uv,ns){this.tri(a,b,c,col,uv&&[uv[0],uv[1],uv[2]],ns&&[ns[0],ns[1],ns[2]]);return this.tri(a,c,d,col,uv&&[uv[0],uv[2],uv[3]],ns&&[ns[0],ns[2],ns[3]])}
 fr(b,t,c){const p=r=>[[r[0],r[4],r[2]],[r[1],r[4],r[2]],[r[1],r[4],r[3]],[r[0],r[4],r[3]]],l=p(b),u=p(t);
  this.quad(...l,c);this.quad(...u,c);for(let i=0;i<4;i++)this.quad(l[i],l[(i+1)%4],u[(i+1)%4],u[i],c);return this}
 box(x0,x1,y0,y1,z0,z1,c){return this.fr([x0,x1,z0,z1,y0],[x0,x1,z0,z1,y1],c)}
 rbox(x0,x1,y0,y1,z0,z1,c,r=.05){const lo=[x0,y0,z0],hi=[x1,y1,z1],N=4,g=(ax,s,i,j)=>{const u=(ax+1)%3,v=(ax+2)%3,P=[0,0,0],n=[0,0,0],f=k=>k==0?[0,-1]:k==1?[0,-.5]:k==N-1?[1,.5]:[1,1];
   const e=[[0,-1],[0,0],[1,0],[1,1]],a=e[i],b=e[j];P[ax]=s?hi[ax]:lo[ax];n[ax]=s?1:-1;
   for(const[q,k]of[[u,a],[v,b]]){P[q]=(k[0]?hi[q]:lo[q])+(k[1]?0:(k[0]?-r:r));if(k[1]){n[q]=k[1]}}
   if(a[1]||b[1]){P[ax]+=(s?-1:1)*r*.3;for(const[q,k]of[[u,a],[v,b]])if(k[1])P[q]-=k[1]*r*.3*0}return[P,norm(n)]};
  for(let ax=0;ax<3;ax++)for(const s of[0,1])for(let i=0;i<3;i++)for(let j=0;j<3;j++){const q=[g(ax,s,i,j),g(ax,s,i+1,j),g(ax,s,i+1,j+1),g(ax,s,i,j+1)];this.quad(...q.map(k=>k[0]),c,null,q.map(k=>k[1]))}return this}
 ext(p,z0,z1,c){for(let i=1;i<p.length-1;i++){this.tri([...p[0],z0],[...p[i],z0],[...p[i+1],z0],c);this.tri([...p[0],z1],[...p[i],z1],[...p[i+1],z1],c)}
  p.forEach((a,i)=>{const b=p[(i+1)%p.length];this.quad([...a,z0],[...b,z0],[...b,z1],[...a,z1],c)});return this}
 path(p,th,z0,z1,c,sm=0){if(sm)p=spline(p.map(q=>[q[0],q[1],q[2]||th]),sm);const o=p.map((q,i)=>{const a=p[max(0,i-1)],b=p[min(p.length-1,i+1)],l=hypot(b[0]-a[0],b[1]-a[1]),t=(q[2]||th)/2;return[-(b[1]-a[1])/l*t,(b[0]-a[0])/l*t]});
  const e=(i,s)=>[p[i][0]+s*o[i][0],p[i][1]+s*o[i][1]],nn=(i,s)=>norm([s*o[i][0],s*o[i][1],0]);
  for(let i=0;i<p.length-1;i++){for(const z of[z0,z1])this.quad([...e(i,1),z],[...e(i+1,1),z],[...e(i+1,-1),z],[...e(i,-1),z],c);
   for(const s of[-1,1])this.quad([...e(i,s),z0],[...e(i+1,s),z0],[...e(i+1,s),z1],[...e(i,s),z1],c,null,[nn(i,s),nn(i+1,s),nn(i+1,s),nn(i,s)])}
  for(const i of[0,p.length-1])this.quad([...e(i,1),z0],[...e(i,-1),z0],[...e(i,-1),z1],[...e(i,1),z1],c);return this}
 cyl(a,b,r,c,n=16,r2=r){const w=norm([b[0]-a[0],b[1]-a[1],b[2]-a[2]]),u=norm(cross(w,abs(w[1])>.9?[1,0,0]:[0,1,0])),v=cross(w,u);
  const dir=i=>{const t=i/n*2*PI;return[0,1,2].map(j=>u[j]*cos(t)+v[j]*sin(t))},q=(o,R,d)=>o.map((k,j)=>k+d[j]*R);
  for(let i=0;i<n;i++){const d=dir(i),e=dir(i+1);this.quad(q(a,r,d),q(a,r,e),q(b,r2,e),q(b,r2,d),c,null,[d,e,e,d]);if(r)this.tri(a,q(a,r,d),q(a,r,e),c);if(r2)this.tri(b,q(b,r2,d),q(b,r2,e),c)}return this}
 loft(L,c,cap=0){const K=5,ringOf=([y,h,z0,z1,q])=>{const o=[];for(const[sx,cz,a0]of[[1,z1-q,0],[-1,z1-q,.5],[-1,z0+q,1],[1,z0+q,1.5]])for(let i=0;i<=K;i++){const a=(a0+i/K/2)*PI;o.push([sx*(h-q)+q*cos(a),y,cz+q*sin(a),cos(a),sin(a)])}return o};
  const Rs=L.map(ringOf),N=Rs[0].length,P=v=>v.slice(0,3);for(let i=0;i<Rs.length-1;i++)for(let k=0;k<N;k++){const A=Rs[i],D=Rs[i+1],e=(k+1)%N,g=j=>{const a=A[j],d=D[j],out=(d[0]-a[0])*a[3]+(d[2]-a[2])*a[4],h=d[1]-a[1];return norm([a[3]*h,-out,a[4]*h])};this.quad(P(A[k]),P(A[e]),P(D[e]),P(D[k]),c,null,[g(k),g(e),g(e),g(k)])}
  if(cap){const t=Rs[Rs.length-1];for(let k=1;k<N-1;k++)this.tri(P(t[0]),P(t[k]),P(t[k+1]),c)}return this}
 tube(p,r,c,k=5,n=7){p=spline(p,k);for(let i=0;i<p.length-1;i++)this.cyl(p[i],p[i+1],r,c,n);return this}
 lathe(p,c,n=28){for(let k=0;k<p.length-1;k++){const[r0,z0]=p[k],[r1,z1]=p[k+1],l=hypot(z1-z0,r1-r0),nr=(z1-z0)/l,nz=-(r1-r0)/l;for(let i=0;i<n;i++){const A=i/n*2*PI,E=(i+1)/n*2*PI,f=(r,z,a)=>[r*cos(a),r*sin(a),z],g=a=>[nr*cos(a),nr*sin(a),nz];this.quad(f(r0,z0,A),f(r0,z0,E),f(r1,z1,E),f(r1,z1,A),c,null,[g(A),g(E),g(E),g(A)])}}return this}
 ball(x,y,z,rx,ry,rz,c,n=12,jit=0){n=max(n,10);const h=n>>1,j=[];for(let i=0;i<=h;i++){j[i]=[];for(let k=0;k<n;k++)j[i][k]=1+(rnd()-.5)*jit}
  const q=(i,k)=>{const a=i/h*PI,t=k/n*2*PI,f=(i%h?j[i][k%n]:1);return[x+rx*f*sin(a)*cos(t),y+ry*f*cos(a),z+rz*f*sin(a)*sin(t)]},g=(i,k)=>{const a=i/h*PI,t=k/n*2*PI;return norm([sin(a)*cos(t)/rx,cos(a)/ry,sin(a)*sin(t)/rz])};
  for(let i=0;i<h;i++)for(let k=0;k<n;k++){const s=[[i,k],[i+1,k],[i+1,k+1],[i,k+1]];if(jit)this.quad(...s.map(e=>q(...e)),c);else this.quad(...s.map(e=>q(...e)),c,null,s.map(e=>g(...e)))}return this}
 poly(p,z,c){for(let i=1;i<p.length-1;i++)this.tri([...p[0],z],[...p[i],z],[...p[i+1],z],c);return this}
 decal(x0,x1,y0,y1,z,r,c=[1,1,1]){const[u0,v0,u1,v1]=z>0||r.f?r:[r[2],r[1],r[0],r[3]];return this.quad([x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z],c,[[u0,v1],[u1,v1],[u1,v0],[u0,v0]])}
}
const make=(f,m)=>{const b=new B(m);f(b);return b};
const G='#0d4037',G2='#0a332c',CR='#ecdca4',YE='#eeb010',DK='#1b1f1f',ST='#6d7472',RD='#c01d16',WH='#ecece4';
const cvs=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);return c};
const atlas=cvs(2048,1024,x=>{const F='"Avenir Next Condensed","Arial Narrow",Arial,sans-serif';x.fillStyle='#fff';x.fillRect(0,0,20,20);
  const R=(X,Y,w,h,c)=>{x.fillStyle=c;x.fillRect(X,Y,w,h)},tx=(t,X,Y,s,c,m)=>{x.fillStyle=c;x.font=`italic 900 ${s}px ${F}`;x.textAlign='center';x.textBaseline='middle';x.fillText(t,X,Y,m)};
  const mark=(X,Y,s,c,l)=>{x.save();x.translate(X,Y);x.scale(s,s);x.fillStyle=c;x.beginPath();x.moveTo(-46,-30);x.lineTo(46,-30);x.lineTo(36,70);x.lineTo(-36,70);x.fill();x.fillStyle=l;x.rotate(-.42);x.fillRect(-62,-66,112,17);x.fillRect(-20,-78,28,12);x.restore()};
  R(0,32,512,512,CR);mark(256,190,1.75,G,YE);tx('SCOOPER',256,410,142,G,480);R(40,486,432,12,YE);
  R(512,32,1000,400,G);mark(650,240,1.45,CR,YE);tx('SCOOPER',1105,232,190,CR,700);
  R(1536,32,512,256,G);tx('Powered by',1730,105,56,WH,300);tx('Natural Gas',1790,190,96,WH,470);
  R(1536,300,128,128,G);x.fillStyle=CR;x.beginPath();x.arc(1600,364,54,0,7);x.fill();tx('27',1598,366,66,G);
  R(1700,300,128,128,WH);R(1700,300,128,40,RD);tx('WARNING',1764,321,24,WH,110);for(let i=0;i<5;i++)R(1712,354+i*13,60+i*37%44,5,'#333');
  mark(1945,375,.62,'#fff','#fff');tx('SCOOPER',1945,446,46,'#fff',190)});
const UV=(x,y,w,h)=>[x/2048,y/1024,(x+w)/2048,(y+h)/1024],LOGO=UV(4,36,504,504),LOGOG=UV(516,36,992,392),GAS=UV(1540,36,504,248),NUM=UV(1540,304,120,120),WARN=UV(1702,302,124,124),CAN=UV(1846,312,198,160);
const tape=(b,x0,x1,y,z,n)=>{for(let i=0;i<n;i++){const a=lerp(x0,x1,i/n),c=lerp(x0,x1,(i+1)/n);b.box(a,c,y,y+.08,z-.006,z+.006,i%2?WH:RD)}};
const BX=8.12;
