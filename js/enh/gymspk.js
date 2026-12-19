/* Gym speakers (owner 2026-12-19: "put the speakers in the spots at Traughber junior high in the gym"): original models, no
   brand lettering. `GYMSPK.make(kind, rm, o)` returns a THREE.Group that faces +z (the way the sound goes):
   'hung' = a cream-white box with a dark grille on a pipe from the trusses (o.cable = pipe length, metres),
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
function make(kind,rm,o){ o=o||{}; const g=new THREE.Group(), shell=rm('spkcream',0xd4d1c3,0x2a2924), grille=rm('spkcloth',0x4c4a43,0x0c0c0a), trim=rm('spktrim',0x0b0c0e,0x010101);
  if(kind==='sub'){ const W=.62,H=.7,D=.7;
    g.add(B(W,H,D,shell,0,0,0)); g.add(B(W-.06,H-.08,.012,grille,0,0,D/2+.004));
    g.add(C(.065,.065,.02,trim,.19,-.25,D/2+.008,16));                 /* the bass port */
    for(const x of [-W/2+.02,W/2-.02]) g.add(B(.03,H,.03,trim,x,0,D/2-.02));                /* wood-and-steel corner trim: black strips down the front corners */
    for(const x of [-.24,.24]) for(const z of [-.27,.27]) g.add(B(.07,.04,.07,trim,x,-H/2-.02,z));        /* feet */
    g.userData.h=H; return g; }
  /* the hung cabinet, after the owner's photo of Traughber's gym (2026-12-19): a near-square box painted cream-white, a flat dark
     grey cloth grille filling the front with a thin cream border and one small dark hole low on it, hung by a short pipe and a
     plate from the steel truss, nodded down toward the floor. No woofer, horn or lettering showing. */
  const W=.46,H=.5,D=.34, y0=0, cream=rm('spkcream',0xd4d1c3,0x2a2924), cloth=rm('spkcloth',0x4c4a43,0x0c0c0a), dark=rm('spkhole',0x0e0e0d,0x020202);
  g.add(B(W,H,D,cream,0,y0,0));
  g.add(B(W-.07,H-.07,.012,cloth,0,y0,D/2+.004));                                       /* the grille, set in a 3.5 cm cream border */
  g.add(C(.012,.012,.006,dark,-.12,y0-.14,D/2+.012,10));                                 /* the small dark hole low on the grille */
  const cl=Math.max(.2,o.cable||1.5), pipe=rm('spkpipe',0xcfccbd,0x24231f);
  g.add(B(.2,.02,.2,pipe,0,y0+H/2+.01,0));                                               /* the mounting plate on top */
  const p=new THREE.Mesh(new THREE.CylinderGeometry(.018,.018,cl,8),pipe); p.position.set(0,y0+H/2+.02+cl/2,0); g.add(p);
  const h2=new THREE.Mesh(new THREE.CylinderGeometry(.03,.03,.05,8),pipe); h2.position.set(0,y0+H/2+.045,0); g.add(h2);
  g.userData.h=H; return g; }
window.GYMSPK={make};
}catch(e){ console.warn('gym speakers',e); } })();
