/* Gym speakers (owner 2026-12-19: "put the speakers in the spots at Traughber junior high in the gym"): original models, no
   brand lettering. `GYMSPK.make(kind, rm, o)` returns a THREE.Group that faces +z (the way the sound goes):
   'hung' = a black two-way cabinet on two steel cables from the trusses (o.cable = cable length, metres),
   'sub'  = a floor subwoofer. `rm(key, colour, emissive)` hands back a material (walk.js `rmat`). Sizes are real:
   a 15" two-way is about 0.50 x 0.80 x 0.42 m, a single 18" sub about 0.62 x 0.70 x 0.70 m.
   The positions and the sound itself are in walk.js `gymDecor` and js/enh/gymaudio.js. */
(()=>{ try{
const B=(w,h,d,m,x,y,z)=>{ const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m); o.position.set(x||0,y||0,z||0); return o; };
const C=(r0,r1,h,m,x,y,z,seg)=>{ const o=new THREE.Mesh(new THREE.CylinderGeometry(r0,r1,h,seg||20),m); o.rotation.x=Math.PI/2; o.position.set(x||0,y||0,z||0); return o; };
function woofer(g,rm,r,x,y,z){                                         /* a cone driver seen through the grille: rim, dark cone, dust cap */
  g.add(C(r,r,.012,rm('spkrim',0x2c2e33,0x060607),x,y,z+.004,28));
  g.add(C(r*.9,r*.34,.05,rm('spkcone',0x0d0e10,0x020203),x,y,z-.012,28));
  g.add(C(r*.3,r*.3,.02,rm('spkcap',0x1c1d20,0x040405),x,y,z+.012,16)); }
function make(kind,rm,o){ o=o||{}; const g=new THREE.Group(), shell=rm('spkbox',0x15161a,0x030304), grille=rm('spkgrille',0x24262b,0x050506), steel=rm('spksteel',0x7d8187,0x16171a), trim=rm('spktrim',0x0b0c0e,0x010101);
  if(kind==='sub'){ const W=.62,H=.7,D=.7;
    g.add(B(W,H,D,shell,0,0,0)); g.add(B(W-.06,H-.08,.012,grille,0,0,D/2+.004));
    woofer(g,rm,.22,0,.1,D/2+.01);
    g.add(C(.065,.065,.02,trim,.19,-.25,D/2+.008,16));                 /* the bass port */
    for(const x of [-W/2+.02,W/2-.02]) g.add(B(.03,H,.03,trim,x,0,D/2-.02));                /* wood-and-steel corner trim: black strips down the front corners */
    for(const x of [-.24,.24]) for(const z of [-.27,.27]) g.add(B(.07,.04,.07,trim,x,-H/2-.02,z));        /* feet */
    g.userData.h=H; return g; }
  const W=.5,H=.8,D=.42, y0=0;                                         /* hung cabinet, centred on its middle */
  g.add(B(W,H,D,shell,0,y0,0)); g.add(B(W-.05,H-.06,.012,grille,0,y0,D/2+.004));
  woofer(g,rm,.17,0,y0-.14,D/2+.01);
  g.add(B(.22,.16,.05,rm('spkhorn',0x101114,0x020203),0,y0+.24,D/2+.02));                  /* the horn tweeter above the woofer */
  g.add(B(.14,.07,.04,rm('spkhorn2',0x050506,0x010101),0,y0+.24,D/2+.045));
  for(const s of [-1,1]) g.add(B(.03,H,.03,trim,s*(W/2-.02),y0,D/2-.02));                 /* black front edges */
  /* rigging: a steel U-bracket over the top and two cables up to the truss (o.cable), eye bolts at the top */
  g.add(B(W-.04,.03,.04,steel,0,y0+H/2+.04,-.05));
  const cl=Math.max(.3,o.cable||1.5);
  for(const s of [-.17,.17]){ const c=new THREE.Mesh(new THREE.CylinderGeometry(.007,.007,cl,6),steel); c.position.set(s,y0+H/2+.04+cl/2,-.05); g.add(c);
    const e=new THREE.Mesh(new THREE.TorusGeometry(.025,.006,6,12),steel); e.position.set(s,y0+H/2+.06,-.05); g.add(e); }
  g.userData.h=H; return g; }
window.GYMSPK={make};
}catch(e){ console.warn('gym speakers',e); } })();
