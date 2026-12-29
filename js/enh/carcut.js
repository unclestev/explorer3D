/* Cuts a panel (a trunk lid, a tailgate, a door) out of a car's one-piece body, in the browser and only when somebody first opens it, so a closed car is exactly its own file
   and nothing more is downloaded (owner 2026-12-28: "make the button flip trunk on all the Ford cars, and the Lincoln cars"). Used by js/enh/fordparts.js.
   A panel is an outline seen square on (convex, in the car's own metres) and how deep it goes behind the outer skin. Triangles across the outline are cut at it, so the edge is clean.
   window.CARCUT = {solids(root), skin(list,view), cut(list,view,outline,depth,skin,also), inside(outline,a,b)} */
(()=>{
'use strict';
/* views: a, b = the axes of the outline, d = into the car (sign s: +1 when deeper = bigger) */
const VIEW={rear:{a:0,b:1,d:2,s:1},left:{a:2,b:1,d:0,s:-1},right:{a:2,b:1,d:0,s:1}};
const GRID=.02;
/* every body mesh with its corners in the car's own metres; wheels and the steering wheel stay out of it */
function solids(root){ root.updateMatrixWorld(true); const inv=root.matrixWorld.clone().invert(), L=[]; root.traverse(o=>{ if(!o.isMesh||o.userData.added) return; for(let p=o;p&&p!==root;p=p.parent) if(/^(wheel_|spin|mirror[lrc]|door_|gate|btn|cabintrim|stalk)/i.test(p.name||'')) return;
    const g=o.geometry, P=g.attributes.position, M=new THREE.Matrix4().multiplyMatrices(inv,o.matrixWorld), e=M.elements, n=P.count, A=new Float32Array(n*3);
    for(let i=0;i<n;i++){ const x=P.getX(i), y=P.getY(i), z=P.getZ(i); A[i*3]=e[0]*x+e[4]*y+e[8]*z+e[12]; A[i*3+1]=e[1]*x+e[5]*y+e[9]*z+e[13]; A[i*3+2]=e[2]*x+e[6]*y+e[10]*z+e[14]; }
    L.push({o,A,N:new THREE.Matrix3().getNormalMatrix(M)}); }); return L; }
/* how far out the outermost surface is, on a grid of 2 cm: at(a,b) */
function skin(L,view,box){ const V=VIEW[view], [a0,a1,b0,b1]=box, na=Math.ceil((a1-a0)/GRID)+1, nb=Math.ceil((b1-b0)/GRID)+1, Z=new Float32Array(na*nb).fill(9);
  for(const {o,A} of L){ const I=o.geometry.index, n=I?I.count:A.length/3; for(let t=0;t<n;t+=3){ const i=(I?I.getX(t):t)*3, j=(I?I.getX(t+1):t+1)*3, k=(I?I.getX(t+2):t+2)*3;
      const d=Math.min(A[i+V.d]*V.s,A[j+V.d]*V.s,A[k+V.d]*V.s); if(d>box[4]) continue;
      const ax=(A[i+V.a]-a0)/GRID, ay=(A[i+V.b]-b0)/GRID, bx=(A[j+V.a]-a0)/GRID, by=(A[j+V.b]-b0)/GRID, cx=(A[k+V.a]-a0)/GRID, cy=(A[k+V.b]-b0)/GRID, D=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay);
      const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5)), x1=Math.min(na-1,Math.floor(Math.max(ax,bx,cx)+.5)), y0=Math.max(0,Math.ceil(Math.min(ay,by,cy)-.5)), y1=Math.min(nb-1,Math.floor(Math.max(ay,by,cy)+.5)); if(x1<x0||y1<y0) continue;
      for(let y=y0;y<=y1;y++) for(let x=x0;x<=x1;x++){ let v=(A[i+V.d]+A[j+V.d]+A[k+V.d])/3; if(Math.abs(D)>1e-3){ const s=((x-ax)*(cy-ay)-(cx-ax)*(y-ay))/D, u=((bx-ax)*(y-ay)-(x-ax)*(by-ay))/D; if(s<-.3||u<-.3||s+u>1.3) continue; v=A[i+V.d]+(A[j+V.d]-A[i+V.d])*Math.max(0,Math.min(1,s))+(A[k+V.d]-A[i+V.d])*Math.max(0,Math.min(1,u)); }
        v*=V.s; const q=y*na+x; if(v<Z[q]) Z[q]=v; } } }
  /* holes take the nearest neighbour's depth */
  for(let r=0;r<12;r++){ let left=0; const C=Z.slice(); for(let y=0;y<nb;y++) for(let x=0;x<na;x++){ const q=y*na+x; if(C[q]<9) continue; let m=9; for(const [p,w] of [[1,0],[-1,0],[0,1],[0,-1]]){ const X=x+p, Y=y+w; if(X>=0&&Y>=0&&X<na&&Y<nb) m=Math.min(m,C[Y*na+X]); } if(m<9) Z[q]=m; else left++; } if(!left) break; }
  const at=(a,b)=>{ const x=Math.max(0,Math.min(na-1,Math.round((a-a0)/GRID))), y=Math.max(0,Math.min(nb-1,Math.round((b-b0)/GRID))); return Z[y*na+x]*V.s; }; return at; }
/* the outline's sides as half planes; it must turn one way all round */
function planes(O){ let s=0; for(let i=0;i<O.length;i++){ const p=O[i], q=O[(i+1)%O.length]; s+=p[0]*q[1]-q[0]*p[1]; } const w=s>0?1:-1; return O.map((p,i)=>{ const q=O[(i+1)%O.length], l=Math.hypot(q[0]-p[0],q[1]-p[1])||1, na=-(q[1]-p[1])/l*w, nb=(q[0]-p[0])/l*w; return [na,nb,-(na*p[0]+nb*p[1])]; }); }
const inside=(O,a,b)=>planes(O).every(h=>h[0]*a+h[1]*b+h[2]>=0);
/* takes the panel out. deep(a,b,skin depth) = the limit on that side. Returns one group of meshes; what is cut at the edge is put back into the body */
function cut(L,view,O,deep,at,also){ const V=VIEW[view], H=planes(O), g=new THREE.Group(), a0=Math.min(...O.map(p=>p[0])), a1=Math.max(...O.map(p=>p[0])), b0=Math.min(...O.map(p=>p[1])), b1=Math.max(...O.map(p=>p[1])), far=Math.max(...O.map(p=>deep(p[0],p[1],at(p[0],p[1])*V.s)))+.35;
  const fresh=[];
  for(const m of L){ const {o,A}=m, G=o.geometry, I=G.index, n=I?I.count:A.length/3, keep=[], IN=[], OUT=[], nr=G.attributes.normal, uv=G.attributes.uv; let hit=0;
    const vert=i=>{ const v=[A[i*3],A[i*3+1],A[i*3+2],0,0,0,0,0]; if(nr){ T.set(nr.getX(i),nr.getY(i),nr.getZ(i)).applyMatrix3(m.N).normalize(); v[3]=T.x; v[4]=T.y; v[5]=T.z; } if(uv){ v[6]=uv.getX(i); v[7]=uv.getY(i); } return v; }, fan=(P,to)=>{ for(let q=2;q<P.length;q++) to.push(P[0],P[q-1],P[q]); };
    const room=v=>{ const r=deep(v[V.a],v[V.b],at(v[V.a],v[V.b])*V.s)-v[V.d]*V.s; return also?Math.min(r,also(v[V.a],v[V.b])):r; };   /* > 0: not too far in; also(a,b) > 0: a curved edge, such as a wheel arch */
    for(let t=0;t<n;t+=3){ const i=I?I.getX(t):t, j=I?I.getX(t+1):t+1, k=I?I.getX(t+2):t+2, x=A[i*3+V.a], y=A[j*3+V.a], z=A[k*3+V.a], p=A[i*3+V.b], q=A[j*3+V.b], w=A[k*3+V.b];
      if(Math.max(x,y,z)<a0||Math.min(x,y,z)>a1||Math.max(p,q,w)<b0||Math.min(p,q,w)>b1||Math.min(A[i*3+V.d]*V.s,A[j*3+V.d]*V.s,A[k*3+V.d]*V.s)>far){ keep.push(i,j,k); continue; }
      let P=[vert(i),vert(j),vert(k)]; const rest=[]; for(let hi=0;hi<=H.length;hi++){ const h=H[hi], D=h?P.map(v=>h[0]*v[V.a]+h[1]*v[V.b]+h[2]):P.map(room), i2=[], o2=[]; if(D.every(d=>d>=-1e-6)) continue; if(D.every(d=>d<=1e-6)){ rest.push(P); P=[]; break; }
        for(let e=0;e<P.length;e++){ const f=(e+1)%P.length, u=P[e], v=P[f], du=D[e], dv=D[f]; (du>=0?i2:o2).push(u); if(du>=0!==dv>=0){ const s=du/(du-dv), c=u.map((r,z)=>r+(v[z]-r)*s); i2.push(c); o2.push(c); } } if(o2.length>2) rest.push(o2); P=i2; if(P.length<3){ P=[]; break; } }
      if(!P.length){ keep.push(i,j,k); continue; } hit++; fan(P,IN); for(const r of rest) fan(r,OUT); }
    if(!hit) continue; const make=(P,name)=>{ const N=P.length, a=new Float32Array(N*3), b=new Float32Array(N*3), c=uv&&new Float32Array(N*2); P.forEach((v,q)=>{ a.set(v.slice(0,3),q*3); b.set(v.slice(3,6),q*3); if(c) c.set(v.slice(6),q*2); }); const B=new THREE.BufferGeometry(); B.setAttribute('position',new THREE.BufferAttribute(a,3)); if(nr) B.setAttribute('normal',new THREE.BufferAttribute(b,3)); else B.computeVertexNormals(); if(c) B.setAttribute('uv',new THREE.BufferAttribute(c,2)); const e=new THREE.Mesh(B,o.material); e.name=name+(o.name||''); return e; };
    g.add(make(IN,'cut_')); const B=G.clone(); B.setIndex(A.length/3>65535?new THREE.BufferAttribute(new Uint32Array(keep),1):new THREE.BufferAttribute(new Uint16Array(keep),1)); o.geometry=B;
    if(OUT.length){ const e=make(OUT,'edge_'); L.root.add(e); (L.edges=L.edges||[]).push(e); fresh.push({o:e,A:e.geometry.attributes.position.array,N:new THREE.Matrix3()}); } }
  L.push(...fresh);   /* the next panel may need a piece of them */
  return g; }
const T=new THREE.Vector3();
window.CARCUT={solids,skin,cut,inside,planes};
})();
