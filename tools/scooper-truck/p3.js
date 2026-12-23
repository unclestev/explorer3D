const X0=7.75,Y0=.44,Y1=1.98;
const rim=(y,o=0)=>{const t=(y-Y0)/(Y1-Y0),xf=9.9-.6*Math.pow(max(0,t),1.35)-o,zr=1.27-.05*t-o,zf=1.27-.2*Math.pow(max(0,t),1.2)-o,r=.14,P=[];
 for(const x of[X0,8.3,8.85])P.push([x,y,lerp(zr,zf,(x-X0)/(xf-X0))]);const K=6;
 for(let i=0;i<=K;i++){const a=i/K*PI/2;P.push([xf-r+r*sin(a),y,zf-r+r*cos(a)])}for(let i=0;i<=K;i++){const a=i/K*PI/2;P.push([xf-r+r*cos(a),y,-zf+r-r*sin(a)])}
 for(const x of[8.85,8.3,X0])P.push([x,y,-lerp(zr,zf,(x-X0)/(xf-X0))]);return P};
const skin=(b,A,D,c)=>{const n=(P,Q,i)=>{const a=P[max(0,i-1)],e=P[min(P.length-1,i+1)],u=Q[i];return norm(cross([e[0]-a[0],0,e[2]-a[2]],[u[0]-P[i][0],u[1]-P[i][1],u[2]-P[i][2]]).map(v=>-v))};
 for(let i=0;i<A.length-1;i++)b.quad(A[i],A[i+1],D[i+1],D[i],c,null,[n(A,D,i),n(A,D,i+1),n(A,D,i+1),n(A,D,i)])};
const along=P=>{const L=[0];for(let i=1;i<P.length;i++)L.push(L[i-1]+hypot(P[i][0]-P[i-1][0],P[i][2]-P[i-1][2]));return{len:L[L.length-1],at:d=>{let i=1;while(i<L.length-1&&L[i]<d)i++;const k=(d-L[i-1])/(L[i]-L[i-1]);return P[i].map((v,j)=>lerp(P[i-1][j],v,k))}}};
const bucket=make(b=>{const H=12,ys=[...Array(H+1)].map((_,i)=>Y0+(Y1-Y0)*i/H),IN='#3a3d3a';
 for(let i=0;i<H;i++){skin(b,rim(ys[i]),rim(ys[i+1]),G);skin(b,rim(ys[i],.05),rim(ys[i+1],.05),IN)}
 skin(b,rim(Y1),rim(Y1+.012,.05),G2);
 b.rbox(X0-.07,X0+.02,Y0-.06,Y1+.02,-1.27,1.27,G,.02);b.box(X0+.02,X0+.04,Y0,Y1-.02,-1.18,1.18,IN);
 for(const s of[-1,1]){b.box(X0-.09,X0+.05,Y0,Y1,min(s*1.24,s*1.29),max(s*1.24,s*1.29),G2);for(let i=0;i<9;i++)b.cyl([X0-.02,.58+i*.165,s*1.285],[X0-.02,.58+i*.165,s*1.305],.02,ST,6)}
 const fl=rim(Y0+.02,.05);for(let i=1;i<fl.length-1;i++)b.tri(fl[0],fl[i],fl[i+1],DK);
 skin(b,rim(Y0,-.05),rim(Y0+.045,-.05),'#8d9490');skin(b,rim(Y0+.045,-.05),rim(Y0+.05,0),'#8d9490');skin(b,rim(Y0-.12,.12).map(p=>[p[0],p[1],p[2]]),rim(Y0,-.05),G2);skin(b,rim(Y0-.24,.34),rim(Y0-.12,.12),DK);
 const sk=along(rim(Y0-.03,.09));for(let d=.03;d<sk.len;d+=.045){const p=sk.at(d),k=.11+.05*rnd(),m=[(p[0]-8.7)*.03,(p[2])*.03];b.tri([p[0]-.012,p[1],p[2]-.012],[p[0]+.012,p[1],p[2]+.012],[p[0]-m[0],p[1]-k,p[2]-m[1]],'#2c2f2f')}
 const tp=(y,h)=>{const A=along(rim(y,-.006)),D=along(rim(y+h,-.006)),N=26;for(let i=0;i<N;i++){const f=(Q,k)=>Q.at(Q.len*k/N);for(let j=0;j<2;j++)b.quad(f(A,i+j/2),f(A,i+j/2+.5),f(D,i+j/2+.5),f(D,i+j/2),i%2?WH:RD)}};tp(.93,.085);
 const lo=y=>rim(Y1,.01).map(p=>[p[0],y,p[2]]),hi=rim(Y1,.2).map(p=>[p[0],Y1+.27,p[2]]),A=along(rim(Y1,.01)),D=along(hi),a0=1.02,mix=(k,h)=>{const p=A.at(A.len*k),q=D.at(D.len*k);return p.map((v,j)=>lerp(v,q[j],h))};
 const k0=a0/A.len,bar=(h0,h1)=>{for(let i=0;i<60;i++){const u=lerp(k0,.985,i/60),v=lerp(k0,.985,(i+1)/60);b.quad(mix(u,h0),mix(v,h0),mix(v,h1),mix(u,h1),'#2c2f2f')}};bar(0,.14);bar(.86,1);
 for(let i=0;i<=64;i++){const u=lerp(k0,.975,i/64),w=.0042;b.quad(mix(u,.12),mix(u+w,.12),mix(u+w+.007,.88),mix(u+.007,.88),'#2c2f2f')}
 const zs=(x,y)=>{const P=rim(y);return lerp(P[0][2],P[3][2],(x-X0)/(P[3][0]-X0))},GP='#575b58',cx=[[7.93,1.62],[7.93,1.98],[8.8,1.98],[8.8,1.62],[8.68,1.5],[8.05,1.5]].map(([x,y])=>[x,y,zs(x,y)+.018]);
 for(let i=1;i<5;i++)b.tri(cx[0],cx[i],cx[i+1],GP);for(let i=0;i<6;i++)b.quad(cx[i],cx[(i+1)%6],[cx[(i+1)%6][0],cx[(i+1)%6][1],cx[(i+1)%6][2]-.03],[cx[i][0],cx[i][1],cx[i][2]-.03],GP);
 const bow=h=>[7.93+.16*h*h,8.8+.06*h,1.98+.33*sin(h*1.5),1.235-.34*(1-cos(h*1.35))];for(let i=0;i<8;i++){const p=bow(i/8),q=bow((i+1)/8);b.quad([p[0],p[2],p[3]],[p[1],p[2],p[3]],[q[1],q[2],q[3]],[q[0],q[2],q[3]],i<1?GP:'#2c2f2f')}
 const art=(pt,N,M)=>{const[u0,v0,u1,v1]=LOGOG;for(let i=0;i<N;i++)for(let j=0;j<M;j++){const q=(e,h)=>[lerp(u0,u1,e/N),lerp(v1,v0,h/M)];b.quad(pt(i/N,j/M),pt((i+1)/N,j/M),pt((i+1)/N,(j+1)/M),pt(i/N,(j+1)/M),[1,1,1],[q(i,j),q(i+1,j),q(i+1,j+1),q(i,j+1)])}};
 const xf=y=>max(...rim(y,-.016).map(p=>p[0]));art((e,h)=>{const y=1.12+h*.62;return[xf(y),y,.8-1.6*e]},1,6);
 for(const s of[-1,1])art((e,h)=>{const x=s>0?7.95+.86*e:9.05-.86*e,y=1.08+h*.34;return[x,y,s*(zs(x,y)+.022)]},2,1);
 for(const s of[-1,1]){b.box(xf(.62)-.03,xf(.62)+.004,.56,.69,s*.93-.09,s*.93+.09,DK).box(xf(.62),xf(.62)+.012,.58,.67,s*.93-.07,s*.93+.07,WH);
  b.rbox(6.8,8.6,.3,.5,min(s*1.31,s*1.47),max(s*1.31,s*1.47),G,.02);b.box(8.6,8.63,.29,.51,min(s*1.3,s*1.48),max(s*1.3,s*1.48),ST);b.box(7.5,8.45,.5,.53,min(s*1.27,s*1.45),max(s*1.27,s*1.45),ST)}
 b.rbox(7.36,7.66,.34,.56,-1.25,1.2,DK,.02).box(6.95,7.7,.36,.5,-.75,-.6,DK).box(6.95,7.7,.36,.5,.55,.7,DK);b.box(7.62,7.7,.56,1.5,-.5,-.4,DK).box(7.62,7.7,.56,1.5,.3,.4,DK);
},'worn');
const JX=7.51, ARM=1.3, PY=1.5;
const rail=make(b=>{b.rbox(-.17,.17,-.14,.2,-.17,.17,DK,.03);for(const s of[-1,1])b.ext([[-.15,.15],[.15,.15],[.09,PY-.38],[-.09,PY-.38]].map(q=>q),s*.09-.02,s*.09+.02,YE);b.rbox(-.05,.05,.2,PY-.45,-.05,.05,DK,.01).tube([[-.12,.2,.1],[-.15,.6,.13],[-.1,1.0,.1]],.018,DK,5,6)},'claw');
const rod=make(b=>b.cyl([0,0,0],[0,0,1],.07,'#dfe3e3',16),'chrome');
const mast=make(b=>{b.M('chrome').cyl([0,-.55,0],[0,-.06,0],.045,'#dfe3e3',12).M('claw').rbox(-.13,.13,-.1,.1,-.1,.1,DK,.03)},'claw');
const armM=make(b=>{b.m=mul(b.m,RY(-PI/2));const D=.62-PY,P=[[0,0,.2],[.2,.03,.24],[.42,-.06,.27],[.64,-.34,.27],[.84,-.66,.26],[1.02,D+.05,.22],[ARM,D+.02,.17]];
 for(const s of[-1,1])b.path(P,.2,s*.1-.022,s*.1+.022,YE,6);b.path(P.map(q=>[q[0],q[1],q[2]*.72]),.15,-.085,.085,YE,6);
 b.cyl([0,0,-.17],[0,0,.17],.13,ST,20).cyl([0,0,-.19],[0,0,.19],.06,DK,12).cyl([.64,-.34,-.13],[.64,-.34,.13],.05,ST,12).cyl([ARM,D,-.15],[ARM,D,.15],.075,ST,16);
 b.cyl([.1,.17,0],[.42,.13,0],.05,DK,12);b.M('chrome').cyl([.42,.13,0],[.68,-.16,0],.026,'#dfe3e3',10).M('claw');
 for(const o of[.13,.155])b.tube([[0,.14,o],[.4,.12,o+.02],[.72,-.3,o+.02],[.95,D+.18,o],[ARM,D+.12,o]],.016,DK,6,6)},'claw');
const plate=make(b=>{const j=JX-BX;b.rbox(j-.16,.1,-.09,.09,-.6,-.48,YE,.025).rbox(j-.17,j+.17,-.12,.12,-.62,-.46,YE,.03);
 for(const y of[-.15,-.02,.11])b.cyl([0,y,-.52],[0,y+.045,-.52],.21,y===-.02?YE:DK,26);b.cyl([0,-.19,-.52],[0,.2,-.52],.07,ST,16);
 b.rbox(-.4,.4,-.1,.1,-.48,-.41,DK,.02);for(const s of[-1,1])b.rbox(s*.38-.07,s*.38+.07,-.13,.13,-.5,-.38,DK,.02).cyl([s*.4,-.15,-.41],[s*.4,.15,-.41],.045,ST,14);b.box(-.24,.24,-.085,.085,-.41,-.38,'#2c2f2f')},'claw');
const FC=[[.0,0],[.03,.1],[.045,.3],[.035,.5],[.0,.68],[-.03,.75]];
/* the claws as on the owner's photo of the real thing (2026-12-23): a broad yellow bar, curved, with a black rubber pad let into the face that grips the cart, yellow tips, grey pins */
const finger2=make(b=>{b.m=mul(b.m,RX(PI/2));b.path(FC,.07,-.085,.085,YE,6);
 for(const k of[-1,1])b.path([[.033+k*.046,.12],[.045+k*.046,.3],[.035+k*.046,.5],[.02+k*.046,.6]],.03,-.068,.068,DK,4);
 b.path([[-.005,-.03],[.03,.1]],.09,-.09,.09,DK);
 b.path([[.004,.7],[-.03,.77],[-.075,.8]],.07,-.085,.085,YE,3);for(const y of[-.045,.045])b.cyl([-.03,.72,y],[.03,.725,y],.016,ST,8)},'claw');
const bandM=make(b=>{b.box(0,.001,0,.001,0,.001,DK)},'flat');
const canHX=y=>.232+(y-.05)*.078;
const canMesh=make(b=>{const c='#ffffff',d='#4a4a4a';
 b.loft([[.05,canHX(.05),-.245,.21,.05],[.60,canHX(.6),-.295,.262,.05],[.675,canHX(.675),-.35,.315,.05],[.965,canHX(.965),-.372,.338,.05]],c);
 b.loft([[.955,.312,-.38,.345,.05],[.965,.336,-.402,.366,.055],[1.035,.342,-.408,.372,.055],[1.04,.32,-.39,.35,.05]],c);
 for(const s of[-1,1]){const p=(z,y,o=.003)=>[s*(canHX(y)+o),y,z],q=(...a)=>b.quad(...a);
  b.tri(p(.02,.605),p(.262,.605),p(.262,.685),d);b.tri(p(.02,.605),p(.262,.685),p(.16,.675),d);b.tri(p(-.295,.605),p(-.17,.605),p(-.30,.655),d);
  q(p(.02,.598,.006),p(.262,.598,.006),p(.262,.608,.006),p(.02,.608,.006),'#ffffff');
  for(let i=0;i<8;i++){const a=PI*.5+i/8*PI*.5,e=PI*.5+(i+1)/8*PI*.5,w=t=>p(.2+.2*cos(t),.15+.215*sin(t));b.tri(p(.2,.06),w(a),w(e),'#262626')}q(p(0,.06),p(.2,.06),p(.2,.15),p(0,.15),'#262626');q(p(.2,.06),p(.212,.06),p(.232,.365),p(.2,.365),'#262626');
  q(p(-.27,.503),p(.25,.503),p(.25,.507),p(-.27,.507),[1.8,1.8,1.8]);
  for(const z of[-.335,-.30,.255,.30])b.box(min(s*.29,s*.322),max(s*.29,s*.322),.83,.96,z-.008,z+.008,c);
  b.ext([[s*.25,.86],[s*.29,.86],[s*.315,1.03],[s*.25,1.03]],.33,.36,c);
  b.fr([s*.27-.018,s*.27+.018,.33,.36,.86],[s*.27-.018,s*.27+.018,.33,.475,1.0],c).box(s*.27-.018,s*.27+.018,.99,1.035,.33,.475,c)}
 b.cyl([-.3,1.015,.465],[.3,1.015,.465],.022,c,14);
 b.box(-.235,.235,.42,.45,-.295,-.27,c)},'plastic');
const canParts=make(b=>{b.M('flat').quad([-.29,1.042,-.36],[.29,1.042,-.36],[.29,1.042,.33],[-.29,1.042,.33],'#0c0e0d').M('plastic');
 b.cyl([-.27,.16,.2],[.27,.16,.2],.014,ST,8);
 for(const s of[-1,1]){b.box(s*.15-.05,s*.15+.05,1.03,1.075,.33,.41,'#17191a');
  const o=b.m;b.m=mul(T(s*.288,.16,.2),RY(s*PI/2));const k='#1d2022';
  b.lathe([[.128,-.032],[.155,-.032],[.16,-.02],[.16,.02],[.155,.032],[.128,.032],[.122,.012]],k,30).lathe([[.125,.004],[0,.004]],'#0e1011',24).lathe([[.125,-.02],[0,-.02]],'#0e1011',24).lathe([[.036,.004],[.034,.034],[0,.036]],k,16);
  for(let i=0;i<6;i++){b.m=mul(T(s*.288,.16,.2),RY(s*PI/2),RZ(i/6*2*PI));b.box(.02,.13,-.009,.009,.004,.026,'#2c3033')}
  for(let i=0;i<32;i++){b.m=mul(T(s*.288,.16,.2),RY(s*PI/2),RZ(i/32*2*PI));b.box(.156,.165,-.008,.008,-.028,.028,k)}b.m=o;
  const y0=.70,y1=.93,z0=-.225,z1=.045,[u0,v0,u1,v1]=CAN,X=y=>s*(canHX(y)+.004),a=s>0?[u1,u0]:[u0,u1];b.M('pic').quad([X(y0),y0,z0],[X(y0),y0,z1],[X(y1),y1,z1],[X(y1),y1,z0],[.8,.82,.82],[[a[0],v1],[a[1],v1],[a[1],v0],[a[0],v0]]);b.M('plastic')}},'plastic');
const lidMesh=make(b=>{const c='#ffffff';b.loft([[0,.338,-.742,.03,.055],[.03,.334,-.738,.026,.055],[.036,.30,-.70,-.01,.05],[.085,.235,-.655,-.13,.05],[.094,.21,-.62,-.17,.05]],c,1);
 for(const s of[-1,1])b.box(s*.22-.05,s*.22+.05,.02,.052,-.75,-.70,c);b.box(-.05,.05,.03,.06,-.02,.05,c)},'plastic');
