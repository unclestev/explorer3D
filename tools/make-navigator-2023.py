#!/usr/bin/env python3
"""The 2023 Lincoln Navigator: the owner's supplied model outside, a new cabin inside.
   python -I tools/make-navigator-2023.py "path/to/Lincoln Navigator 2022.glb" models/navigator-2023.glb
The download's blocky cabin is dropped and rebuilt here from reference photos of the 2023 car (shapes only, no photo
pixels): dash, wood band, piano-key row, climate face, console, door cards, three rows of seats and the steering wheel.
The outside is "Lincoln Navigator 2023" by mvp.blend on Sketchfab, CC BY-SA 4.0
(https://sketchfab.com/3d-models/lincoln-navigator-2023-8f72b01824884c67bc9cfdf2d4dfe82b);
the file this writes is a modified version and is shared under the same licence.
No badges or lettering. Metres, front +z, +x = the car's left (the driver), ground at y 0."""
import sys,os,json,struct,importlib.util
import numpy as np

here=os.path.dirname(os.path.abspath(__file__))
spec=importlib.util.spec_from_file_location('nv19',os.path.join(here,'make-navigator-2019.py'))
nv=importlib.util.module_from_spec(spec); spec.loader.exec_module(nv)

# new cabin materials (linear colour, metallic, roughness, alpha); the game recolours them by name
nv.MATS.update({
 'NvLeather':((.012,.011,.011),0,.55,1),'NvCognac':((.115,.040,.014),0,.5,1),'NvSoft':((.008,.008,.009),0,.7,1),
 'NvWood':((.080,.028,.008),.1,.25,1),'NvPiano':((.004,.004,.005),.3,.08,1),'NvSatin':((.45,.46,.48),.9,.3,1),
 'NvCarpet':((.006,.006,.006),0,.95,1),'NvHeadliner':((.030,.028,.026),0,.9,1),'NvStitch':((.18,.14,.10),0,.6,1),
 'Seam':((.003,.003,.003),0,.9,1)})

# ---------------------------------------------------------------- the source file
def load(path):
    f=open(path,'rb').read(); n=struct.unpack_from('<I',f,12)[0]; j=json.loads(f[20:20+n]); B=f[28+n:]
    T={5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}
    def acc(i):
        a=j['accessors'][i]; bv=j['bufferViews'][a['bufferView']]; dt=np.dtype(T[a['componentType']]); k={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]
        off=bv.get('byteOffset',0)+a.get('byteOffset',0); st=bv.get('byteStride',0) or dt.itemsize*k
        raw=np.frombuffer(B,'u1',(a['count']-1)*st+dt.itemsize*k,off)
        return raw[np.arange(a['count'])[:,None]*st+np.arange(dt.itemsize*k)].reshape(-1).view(dt).reshape(a['count'],k).copy()
    def local(nd):
        if 'matrix' in nd: return np.array(nd['matrix']).reshape(4,4).T
        x,y,z,w=nd.get('rotation',[0,0,0,1]); M=np.eye(4)
        R=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
        M[:3,:3]=R*np.array(nd.get('scale',[1,1,1])); M[:3,3]=nd.get('translation',[0,0,0]); return M
    out={}
    def walk(i,P):
        nd=j['nodes'][i]; M=P@local(nd)
        if 'mesh' in nd:
            for p in j['meshes'][nd['mesh']]['primitives']:
                V=acc(p['attributes']['POSITION']).astype(float)@M[:3,:3].T+M[:3,3]
                F=acc(p['indices']).astype(np.int64).reshape(-1,3) if 'indices' in p else np.arange(len(V)).reshape(-1,3)
                if np.linalg.det(M[:3,:3])<0: F=F[:,::-1]
                V=np.c_[-(V[:,0]+.035),V[:,1],-V[:,2]]                 # the file faces -z and sits 3.5 cm off centre
                out.setdefault(j['materials'][p['material']]['name'],[]).append((V,F))
        for c in nd.get('children',[]): walk(c,P@local(nd))
    for r in j['scenes'][j.get('scene',0)]['nodes']: walk(r,np.eye(4))
    res={}
    for k,v in out.items():
        o=0; Fs=[]
        for V,F in v: Fs.append(F+o); o+=len(V)
        res[k]=nv.weld(np.concatenate([V for V,F in v]),np.concatenate(Fs))
    return res

DROP=('rgba171717ff.005','intdfs','woo','speaker_grill','script_rt_dials','seatbelt')   # the old cabin
WHEEL=('tiresidewall','tiretread','rotor_01','black1717171.012','black1717171.013','black1717171.014','black1717171.015',
       'chrome.010','chrome.011','chrome.012','chrome.013')

def outside(k,c):
    """game material for a connected piece of an exterior source material (None: leave out)"""
    front=c[2]>1.7; rear=c[2]<-1.7
    if k.startswith('White Car') or k.startswith('vehicle_generic_smallspecmap'): return 'Paint'
    if k.startswith('chrome.014') or k.startswith('Clean chrome'): return 'Chrome'
    if k.startswith('vehicle_generic_glasswindows'): return 'Glass'
    if k.startswith('glass_red_tail'): return 'LensRed' if rear else 'LampCover'
    if k.startswith(('headlight glass','glass_light','glass.')): return 'LensRed' if rear and c[1]<1.4 else 'LampCover'
    if k.startswith('rgbab60000ff_lite'): return 'Taillight'
    if k.startswith('rgbab60000ff'): return 'Taillight' if rear else 'Lens'
    if k.startswith('veh_lights'): return 'Headlight' if front else 'Taillight' if rear else 'Lens'
    if k.startswith(('amber_plastic','ref.')): return 'Reflector' if rear else 'Lens'
    if k.startswith('black1717171.017'): return 'NvHeadliner' if c[1]>1.6 else 'NvCarpet'
    if k.startswith(('black_dark','black1717171','rgba171717ff')): return 'BlackPlastic'
    return 'Under'

# ---------------------------------------------------------------- building blocks for the cabin
CAB={}
def add(mat,V,F,to=None):
    (CAB if to is None else to).setdefault(mat,[]).append((np.asarray(V,float),np.asarray(F,int)))
def rot(ax,a):
    c,s=np.cos(a),np.sin(a)
    return np.array({'x':[[1,0,0],[0,c,-s],[0,s,c]],'y':[[c,0,s],[0,1,0],[-s,0,c]],'z':[[c,-s,0],[s,c,0],[0,0,1]]}[ax])
def sbox(mat,c,size,round_=.35,R=None,taper=1.0,to=None,n=18,m=11):
    """a soft box (superellipsoid): round_ 0.1 nearly square .. 1 an ellipsoid. taper scales the width at the top."""
    u=np.linspace(-np.pi,np.pi,n+1); v=np.linspace(-np.pi/2,np.pi/2,m)
    p=lambda t,e:np.sign(t)*np.abs(t)**e
    U,W=np.meshgrid(u,v); e=max(round_,.08)
    X=p(np.cos(W),e)*p(np.cos(U),e); Y=p(np.sin(W),e); Z=p(np.cos(W),e)*p(np.sin(U),e)
    X=X*(1+(taper-1)*(Y+1)/2)
    V=np.stack([X*size[0]/2,Y*size[1]/2,Z*size[2]/2],-1).reshape(-1,3)
    if R is not None: V=V@R.T
    V=V+np.array(c,float); F=[]
    for j in range(m-1):
        for i in range(n):
            a=j*(n+1)+i; F+= [(a,a+n+1,a+1),(a+1,a+n+1,a+n+2)]
    add(mat,V,F,to)
def tube(mat,pts,r,closed=False,to=None,sides=8):
    P=np.array(pts,float); n=len(P); V=[]; prev=None
    for i in range(n):
        t=P[(i+1)%n if closed else min(i+1,n-1)]-P[(i-1)%n if closed else max(i-1,0)]; t/=np.linalg.norm(t)
        a=prev if prev is not None else np.cross(t,[0,1,0] if abs(t[1])<.9 else [1,0,0])
        a=a-t*(a@t); a/=np.linalg.norm(a); b=np.cross(t,a); prev=a
        for k in range(sides):
            q=2*np.pi*k/sides; V.append(P[i]+r*(a*np.cos(q)+b*np.sin(q)))
    F=[]
    for i in range(n if closed else n-1):
        j=(i+1)%n
        for k in range(sides):
            A=i*sides+k; B=i*sides+(k+1)%sides; C=j*sides+k; D=j*sides+(k+1)%sides; F+=[(A,B,C),(B,D,C)]
    add(mat,V,F,to)
def sweep(mat,prof,x0,x1,nx=2,zoff=None,to=None):
    """a [z,y] profile carried across the car from x0 to x1; zoff(x) bends it"""
    xs=np.linspace(x0,x1,nx); n=len(prof); V=[]
    for x in xs:
        dz=zoff(x) if zoff else 0
        V+=[(x,y,z+dz) for z,y in prof]
    F=[]
    for i in range(nx-1):
        for k in range(n-1):
            a=i*n+k; F+=[(a,a+n,a+1),(a+1,a+n,a+n+1)]
    add(mat,V,F,to)

# ---------------------------------------------------------------- dash
DX,EYE_X=.86,.47
def dash():
    bow=lambda x:.05*(x/DX)**2*-1                                       # the ends come back a little toward the doors
    sweep('NvSoft',[(1.27,1.285),(1.05,1.292),(.88,1.288),(.80,1.278),(.765,1.260),(.755,1.232),(.765,1.218)],-DX,DX,33,bow)   # top pad
    sweep('NvStitch',[(.803,1.2795),(.797,1.2793)],-DX,DX,33,bow)
    sweep('NvWood',[(.765,1.218),(.748,1.205),(.742,1.150),(.750,1.138)],-DX,DX,33,bow)                    # the wide wood band
    sweep('Chrome',[(.750,1.138),(.732,1.132),(.734,1.122),(.752,1.118)],-DX,DX,33,bow)
    sweep('NvCognac',[(.752,1.118),(.728,1.100),(.722,1.030),(.738,.975),(.770,.950)],-DX,DX,33,bow)      # leather knee roll
    sweep('NvSoft',[(.770,.950),(.800,.900),(.870,.720),(.960,.640),(1.20,.60)],-DX,DX,33,bow)             # lower face
    for s in (1,-1):                                                                                       # end caps at the doors
        V=[(s*DX,y,z+bow(DX)) for z,y in [(1.27,1.285),(.755,1.24),(.722,1.03),(.87,.72),(1.20,.60)]]
        add('NvSoft',V,[(0,1,2),(0,2,3),(0,3,4)])
    # instrument hood over the cluster
    xs=np.linspace(-.19,.19,17); V=[]
    for x in xs:
        h=1.325+.022*np.cos(x/.19*np.pi/2)
        V+=[(EYE_X+x,1.29,.86),(EYE_X+x,h,.77),(EYE_X+x,h-.006,.712),(EYE_X+x,h-.016,.727)]
    F=[]
    for i in range(16):
        for k in range(3): a=i*4+k; F+=[(a,a+4,a+1),(a+1,a+4,a+5)]
    add('NvSoft',V,F)
    sbox('NvPiano',(EYE_X,1.277,.745),(.33,.125,.02),.2)                                                  # the cluster's surround
    sbox('NvPiano',(0,1.375,.752),(.325,.195,.022),.14); sbox('Chrome',(0,1.375,.758),(.335,.205,.012),.14)   # centre screen body
    sbox('NvPiano',(0,1.285,.80),(.09,.05,.05),.4)                                                        # its foot
    # centre stack: piano-black surround, two vents with satin blades and tabs, hazard key between them
    sbox('NvPiano',(0,1.200,.745),(.43,.135,.05),.18); tube('Chrome',[(-.21,1.262,.718),(.21,1.262,.718),(.215,1.14,.718),(-.215,1.14,.718)],.006,True)
    for cx in (-.118,.118):
        for y in (1.232,1.210,1.188,1.166): tube('NvSatin',[(cx-.082,y,.715),(cx+.082,y,.715)],.0028,sides=6)
        sbox('Chrome',(cx,1.197,.706),(.034,.02,.018),.3)
    sbox('NvPiano',(0,1.200,.715),(.032,.10,.016),.3)
    # outer vents at both ends, chrome-framed, with a roller beside each
    for s in (1,-1):
        cx=s*.73; z=.722+bow(cx)
        sbox('NvPiano',(cx,1.178,z+.012),(.17,.082,.04),.3)
        tube('Chrome',[(cx-.085,1.217,z-.008),(cx+.085,1.217,z-.008),(cx+.085,1.139,z-.008),(cx-.085,1.139,z-.008)],.005,True)
        for y in (1.198,1.178,1.158): tube('NvSatin',[(cx-.072,y,z-.01),(cx+.072,y,z-.01)],.0026,sides=6)
        sbox('Chrome',(cx,1.178,z-.017),(.03,.018,.016),.3)
    # ledge under the vents for the piano keys (the keys themselves are the game's: they light)
    sbox('NvPiano',(0,1.098,.715),(.34,.052,.04),.25); tube('Chrome',[(-.19,1.128,.695),(.19,1.128,.695)],.0045)
    tube('Chrome',[(-.19,1.068,.695),(.19,1.068,.695)],.0045)
    # start button bezel
    sbox('NvPiano',(.20,1.178,.722),(.05,.05,.02),1.0); tube('Chrome',[(.20+.022*np.cos(a),1.178+.022*np.sin(a),.71) for a in np.linspace(0,2*np.pi,28,endpoint=False)],.0035,True)
    # light and window switch panel low on the driver's side
    sbox('NvPiano',(.68,1.00,.700),(.13,.06,.03),.3)
    for i in range(3): sbox('NvSatin',(.645+i*.036,1.00,.682),(.024,.02,.008),.4)
    # pedals
    sbox('NvSatin',(.39,.66,.88),(.11,.06,.03),.3,rot('x',-.5)); sbox('NvSatin',(.55,.62,.90),(.055,.15,.025),.3,rot('x',-.55))

# the climate face's slope: the game's live panel sits on it (cockpit.js SPECS.navi23.climate)
CLIM_C=np.array([0,.985,.648]); CLIM_TILT=np.radians(52)                # face tipped back from vertical
def stack_and_console():
    R=rot('x',CLIM_TILT)
    sbox('NvPiano',CLIM_C+R@[0,0,.022],(.345,.175,.04),.15,R)
    tube('Chrome',[CLIM_C+R@p for p in ([-.172,.088,0],[.172,.088,0],[.172,-.088,0],[-.172,-.088,0])],.006,True)
    for x,y,r in ((-.128,.045,.022),(.128,.045,.022),(0,.002,.022)):                                       # volume, tune, menu knobs
        o=CLIM_C+R@[x,y,0]
        for k,(rr,d) in enumerate(((r,.010),(r*.8,.022))):
            tube('Chrome' if k==0 else 'NvSatin',[o+R@[rr*.62*np.cos(a),rr*.62*np.sin(a),-d*.6] for a in np.linspace(0,2*np.pi,24,endpoint=False)],rr*.38,True)
        sbox('NvPiano',o+R@[0,0,-.022],(r*1.1,r*1.1,.008),1.0,R)
    # the console between the seats
    for s in (1,-1):
        sweep('NvCognac',[(.60,.90),(.56,.915),(-.36,.915),(-.40,.88)],s*.155,s*.185,2)
        sbox('NvCognac',(s*.172,.68,.12),(.028,.46,1.00),.18)
        tube('Chrome',[(s*.156,.917,.57),(s*.156,.917,-.36)],.0055)
    sbox('NvSoft',(0,.66,.12),(.32,.44,1.00),.15)
    sbox('NvPiano',(0,.893,.20),(.31,.03,.78),.15)
    for x in (-.069,.069): sbox('NvWood',(x,.912,.36),(.132,.012,.33),.12); tube('NvSatin',[(x*.12,.919,.21),(x*.12,.919,.51)],.0022)
    for x in (-.064,.064):                                                                                 # cup holders
        sbox('Matte',(x,.908,.105),(.092,.008,.092),1.0)
        tube('Chrome',[(x+.046*np.cos(a),.913,.105+.046*np.sin(a)) for a in np.linspace(0,2*np.pi,30,endpoint=False)],.0042,True)
    sbox('NvLeather',(-.077,.955,-.19),(.146,.075,.40),.3); sbox('NvLeather',(.077,.955,-.19),(.146,.075,.40),.3)   # split armrest
    for x in (-.035,.035): tube('NvStitch',[(x,.993,-.02),(x,.993,-.36)],.0014,sides=5)
    sbox('NvPiano',(0,.70,-.385),(.22,.16,.03),.25)                                                        # rear vents
    for x in (-.05,.05): sbox('NvSatin',(x,.72,-.405),(.07,.05,.012),.3)
    # floor tunnel forward of the console, under the climate face
    sbox('NvSoft',(0,.70,.68),(.30,.46,.30),.25)

# ---------------------------------------------------------------- doors
def door(s,z0,z1,front):
    X=s*.868; zc=(z0+z1)/2; L=z1-z0
    sbox('NvSoft',(X+s*.012,.90,zc),(.035,.74,L),.14)
    sbox('NvSoft',(X-s*.012,1.228,zc),(.05,.07,L*.98),.5)                                                  # top roll
    sbox('NvWood',(X-s*.014,1.163,zc),(.022,.058,L*.95),.3); tube('Chrome',[(X-s*.028,1.131,z0+.04),(X-s*.028,1.131,z1-.04)],.0045)
    sbox('NvCognac',(X-s*.012,1.055,zc),(.035,.13,L*.92),.35)
    sbox('NvLeather',(X-s*.055,.925,zc-L*.06),(.105,.052,L*.66),.4)                                         # armrest
    sbox('NvPiano',(X-s*.058,.955,zc+L*.13),(.075,.016,.17),.35)
    for i in range(4 if front else 2): sbox('Chrome',(X-s*.058,.968,zc+L*.19-i*.034),(.030,.008,.022),.4)   # window switches
    tube('Chrome',[(X-s*.03,1.07,zc+L*.30),(X-s*.05,1.075,zc+L*.22),(X-s*.03,1.07,zc+L*.14)],.011)          # handle
    y,z,r=.70,(z1-.19 if front else z0+L*.62),.105                                                          # speaker
    sbox('NvSatin',(X-s*.010,y,z),(.016,r*2,r*2),1.0)
    for k in (.35,.62,.88): tube('Matte',[(X-s*.02,y+r*k*np.sin(a),z+r*k*np.cos(a)) for a in np.linspace(0,2*np.pi,30,endpoint=False)],.004,True,sides=5)
    sbox('NvSoft',(X-s*.02,.60,zc-L*.14),(.04,.16,L*.55),.35)                                               # map pocket

# ---------------------------------------------------------------- seats
def seat(x,zb,w=.54,head=True,cap=.52):
    """zb: where the backrest meets the cushion"""
    lean=np.radians(-14); R=rot('x',lean); base=np.array([x,.90,zb])
    P=lambda dx,h,d=0: base+R@np.array([dx,h,d])
    # cushion with side bolsters and a stitched centre
    sbox('NvLeather',(x,.835,zb+cap/2-.02),(w*.74,.13,cap),.3)
    for s in (1,-1):
        sbox('NvLeather',(x+s*w*.40,.868,zb+cap/2-.02),(w*.21,.125,cap*.97),.5)
        tube('NvStitch',[(x+s*w*.20,.902,zb+.06),(x+s*w*.20,.902,zb+cap-.09)],.0016,sides=5)
        tube('Seam',[(x+s*w*.295,.905,zb+.05),(x+s*w*.295,.900,zb+cap-.07)],.0032,sides=5)
    for k in range(3): tube('Seam',[(x-w*.29,.9005,zb+.15+k*.12),(x+w*.29,.9005,zb+.15+k*.12)],.0022,sides=5)
    sbox('NvLeather',(x,.815,zb+cap-.03),(w*.94,.115,.11),.55)                                              # front roll
    sbox('NvSoft',(x,.64,zb+cap*.42),(w*.80,.27,cap*.75),.2)                                                # pedestal
    for s in (1,-1): sbox('NvSatin',(x+s*w*.415,.73,zb+cap*.45),(.022,.05,cap*.55),.4)
    # backrest: shell, centre pads in channels, bolsters, shoulders
    sbox('NvLeather',P(0,.29,-.075),(w*.80,.60,.10),.28,R)
    for k in range(4): sbox('NvLeather',P(0,.085+k*.103,-.012),(w*.54,.105,.062),.42,R,n=20,m=10)
    sbox('NvLeather',P(0,.53,-.008),(w*.70,.14,.075),.45,R)
    for s in (1,-1):
        sbox('NvLeather',P(s*w*.355,.27,.000),(w*.19,.52,.125),.5,R,taper=.8)
        sbox('NvLeather',P(s*w*.315,.54,-.025),(w*.25,.17,.11),.6,R)
        tube('NvStitch',[P(s*w*.268,h,.030) for h in (.05,.20,.35,.47)],.0016,sides=5)
    if head:
        for s in (1,-1): tube('Chrome',[P(s*.055,.56,-.06),P(s*.055,.66,-.055)],.008)
        sbox('NvLeather',P(0,.715,-.045),(.27,.17,.115),.45,R,taper=.86)
        sbox('NvLeather',P(0,.71,.012),(.19,.12,.045),.6,R)
        tube('NvStitch',[P(dx,h,.036) for dx,h in ((-.085,.66),(-.08,.755),(0,.77),(.08,.755),(.085,.66))],.0015,sides=5)
    # seat-back map pocket
    sbox('NvSoft',P(0,.20,-.135),(w*.55,.24,.02),.3,R)

def seats():
    seat(.47,-.28); seat(-.47,-.28); seat(.47,-1.18,.52); seat(-.47,-1.18,.52)
    for x,hd in ((.40,True),(0,True),(-.40,True)): seat(x,-2.08,.40,hd,.44)

TRIM={}
def trim():                                                             # pillar and roof linings: the cockpit shows them, the outside car hides them
    n=dict(CAB); CAB.clear()
    for s in (1,-1):
        tube('NvHeadliner',[(s*.855,1.27,1.19),(s*.80,1.50,.86),(s*.725,1.755,.46)],.048)                  # A pillar
        sbox('NvHeadliner',(s*.865,1.52,-.18),(.06,.54,.13),.3); sbox('NvHeadliner',(s*.865,1.52,-1.24),(.06,.54,.13),.3)
        tube('NvHeadliner',[(s*.73,1.765,.46),(s*.76,1.775,-.6),(s*.76,1.775,-2.3)],.05)                   # roof rails
    tube('NvHeadliner',[(-.73,1.775,.45),(0,1.790,.46),(.73,1.775,.45)],.045)                              # header
    sweep('NvHeadliner',[(.45,1.815),(-.3,1.845),(-1.4,1.840),(-2.35,1.800)],-.76,.76,2)
    TRIM.update(CAB); CAB.clear(); CAB.update(n)

def cabin():
    trim()
    dash(); stack_and_console(); seats()
    for s in (1,-1): door(s,-.14,.76,True); door(s,-1.22,-.22,False)
    sbox('NvCarpet',(0,.50,-.55),(1.72,.05,3.0),.1)                                                        # floor mats
    for s in (1,-1): sbox('NvHeadliner',(s*.30,1.795,.33),(.16,.022,.24),.35)                              # sun visors
    sbox('NvPiano',(0,1.775,.27),(.17,.03,.20),.4)                                                         # overhead console
    for s in (1,-1): sbox('Lens',(s*.045,1.760,.29),(.045,.008,.028),.6)

def mirror_body():                                                      # the inside mirror's housing and stem
    sbox('NvPiano',(-.02,1.60,.665),(.235,.088,.035),.3); tube('NvPiano',[(-.02,1.64,.675),(-.01,1.73,.60)],.012)

# ---------------------------------------------------------------- steering wheel (its own frame: +z along the column to the driver)
SC=np.array([.47,1.215,.52]); TILT=np.radians(22)
def wheel():
    W={}; t=np.linspace(0,2*np.pi,72,endpoint=False)
    tube('InteriorSteering',[(.186*np.cos(a),.182*np.sin(a),0) for a in t],.0185,True,W,12)
    for r,z in ((.1680,.006),(.2045,.006)): tube('Seam',[(r*np.cos(a),r*.98*np.sin(a),z) for a in t],.0012,True,W,5)
    sbox('InteriorSteering',(0,-.012,.004),(.165,.128,.055),.4,taper=1.08,to=W)                             # hub pad
    tube('NvSatin',[(.078*np.cos(a),-.012+.060*np.sin(a),.024) for a in t[::3]],.0022,True,W,6)
    for s in (1,-1):
        sbox('InteriorSteering',(s*.125,-.010,-.004),(.11,.066,.028),.35,to=W)                              # spoke
        sbox('NvPiano',(s*.118,.000,.014),(.066,.046,.014),.3,to=W)                                         # button pod
        for i in (-1,1):
            for j in (-1,1): sbox('NvSatin',(s*.118+i*.015,.000+j*.011,.022),(.022,.015,.006),.35,to=W,n=14,m=8)
        tube('Chrome',[(s*.078,-.040,.010),(s*.120,-.043,.008),(s*.176,-.046,.000)],.0055,to=W)
        sbox('InteriorSteering',(s*.038,-.118,-.008),(.026,.11,.022),.4,rot('z',s*.16),to=W)                # lower spoke, a U
        tube('Chrome',[(s*.022,-.072,.006),(s*.030,-.120,.004),(s*.040,-.168,.000)],.0045,to=W)
    sbox('NvWood',(0,-.135,-.006),(.05,.062,.016),.35,to=W)
    sbox('NvSoft',(0,0,-.075),(.10,.10,.11),.6,to=W)                                                        # column boss behind the hub
    return W

def main(src,dst):
    P=load(src)
    tv=np.concatenate([P[k][0] for k in P if k.startswith('tiretread')])
    tyres=[]
    for sx in (-1,1):
        for sz in (-1,1):
            q=tv[(np.sign(tv[:,0])==sx)&(np.sign(tv[:,2])==sz)]; a,b=q.min(0),q.max(0); tyres.append((sx,sz,(a+b)/2))
    body={}; wheels={}; lamps={}; mirrors={}
    for name,(V,F) in P.items():
        if name.startswith(DROP): continue
        if name.startswith('black_dark.014'):                                           # the door mirrors' glass
            for s,side in ((1,'MirrorL'),(-1,'MirrorR')):
                q=F[(np.sign(V[F].mean(1)[:,0])==s)&(np.abs(V[F].mean(1)[:,0])>.95)]
                if len(q): mirrors[side]=nv.sub(V,q)
            continue
        if name.startswith(WHEEL):
            m='Tyre' if name.startswith('tire') else 'Under' if name.startswith('rotor') else 'Chrome' if name.startswith('chrome') else 'BlackPlastic'
            mid=V[F].mean(1)
            for sx,sz,c in tyres:
                q=F[(np.sign(mid[:,0])==sx)&(np.sign(mid[:,2])==sz)]
                if len(q): wheels.setdefault(('F' if sz>0 else 'R')+('L' if sx>0 else 'R'),(c,{}))[1].setdefault(m,[]).append(nv.sub(V,q))
            continue
        for p in nv.pieces(V,F):
            G=F[p]; pts=V[G].reshape(-1,3); lo,hi=pts.min(0),pts.max(0); c=(lo+hi)/2
            # no badges, lettering or plates: small trim pieces on the centre line at the nose and tail
            if name.startswith(('chrome','Clean chrome','vehicle_generic','veh_lights')) and (abs(c[0])<.30 and hi[0]-lo[0]<.34 or abs(c[0])<.50 and hi[0]-lo[0]<.09 and c[2]<0) and abs(c[2])>2.25 and .45<c[1]<1.35:
                print('badge/lettering left out:',name,np.round(c,2),np.round(hi-lo,2)); continue
            m=outside(name,c)
            if m in ('BlackPlastic','Under','NvCarpet','NvHeadliner','Chrome'):   # what is left of the old cabin inside the new one
                t=V[G].mean(1); G=G[~((np.abs(t[:,0])<.80)&(t[:,1]>.55)&(t[:,1]<1.72)&(t[:,2]>-2.25)&(t[:,2]<1.15))]
                if not len(G): continue
            v,f=nv.sub(V,G)
            if m in ('Headlight','Taillight'):                    # game.js pushes lamp meshes 3.5 cm out from the car's end
                end=1 if c[2]>0 else -1; v=v-np.array([0,0,end*.035]); lamps.setdefault((m,end),[]).append((v,f))
            else: body.setdefault(m,[]).append((v,f))
    cabin(); mirror_body()
    for m,l in CAB.items(): body.setdefault(m,[]).extend(l)
    o=nv.Out(); o.j['asset']={'version':'2.0','generator':'tools/make-navigator-2023.py','copyright':'"Lincoln Navigator 2023" (https://sketchfab.com/3d-models/lincoln-navigator-2023-8f72b01824884c67bc9cfdf2d4dfe82b) by mvp.blend, CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/), modified; this file is shared under the same licence'}
    o.mesh('Body',body); o.mesh('CabinTrim',TRIM)
    for (m,end),l in sorted(lamps.items()):
        o.mesh(m+('F' if end>0 else 'R'),{m:l})
        v=np.concatenate([a for a,b in l]); print(m,end,np.round(v.min(0),3),np.round(v.max(0),3))
    q=[0,np.cos(TILT/2),np.sin(TILT/2),0]                 # +z toward the driver, +y up the column face
    st={}                                                               # the turn-signal stalk on the left of the column
    tube('NvPiano',[(.57,1.232,.575),(.64,1.236,.562),(.70,1.243,.548)],.011,to=st); sbox('NvSatin',(.708,1.244,.546),(.028,.022,.022),.6,to=st)
    o.mesh('StalkL',st)
    pn=o.node('SteeringWheel',t=SC,q=q); o.mesh('Spin',wheel(),pn)
    for side,(v,f) in sorted(mirrors.items()):
        o.mesh(side,{'MirrorGlass':[(v-np.array([0,0,.002]),f)]}); print(side,np.round(v.min(0),2),np.round(v.max(0),2))
    for k,(c,prims) in sorted(wheels.items()):
        o.mesh('Wheel_'+k,{m:[(v-c,f) for v,f in l] for m,l in prims.items()},t=c); print('Wheel',k,np.round(c,3))
    o.save(dst)

if __name__=='__main__': main(sys.argv[1],sys.argv[2])
