#!/usr/bin/env python3
"""Tesla Model X from the owner's supplied FBX (8.1 M triangles, one blank material, right-hand drive).
   python -I tools/make-model-x.py path/to/Format1.FBX models
Writes model-x.glb (outside, for the chase view) and model-x-cabin.glb (seen from the driver's seat).
Then ALWAYS: node tools/pack-model.js models/model-x.glb models/model-x-cabin.glb  (the licence forbids offering the files
themselves; only the packed .bin goes in git).
Scaled to real size, mirrored to left-hand drive, badges and logos left out, materials given by part name,
decimated with fast-simplification (pip install fast-simplification). Metres, front +z, +x = the car's left."""
import sys,re,json,struct,zlib,os
import numpy as np, fast_simplification

def load(path):
    f=open(path,'rb').read()
    big=struct.unpack_from('<I',f,23)[0]>=7500; H='<QQQ' if big else '<III'; hs=struct.calcsize(H)
    def prop(p):
        t=chr(f[p]); p+=1
        if t in 'YCIFDL':
            fm={'Y':'<h','C':'<?','I':'<i','F':'<f','D':'<d','L':'<q'}[t]; return struct.unpack_from(fm,f,p)[0],p+struct.calcsize(fm)
        if t in 'SR': n=struct.unpack_from('<I',f,p)[0]; return f[p+4:p+4+n],p+4+n
        n,enc,cl=struct.unpack_from('<III',f,p); p+=12; raw=f[p:p+cl]
        if enc: raw=zlib.decompress(raw)
        return np.frombuffer(raw,{'f':'<f4','d':'<f8','l':'<i8','i':'<i4','b':'u1'}[t]),p+cl
    def node(p):
        end,n,_=struct.unpack_from(H,f,p); p+=hs; ln=f[p]; p+=1; name=f[p:p+ln].decode(); p+=ln
        if end==0: return None,p
        props=[]
        for _i in range(n): v,p=prop(p); props.append(v)
        kids=[]
        while p<end:
            k,p=node(p)
            if k is None: break
            kids.append(k)
        return (name,props,kids),end
    p=27; top={}
    while p<len(f)-200:
        k,p=node(p)
        if k is None: break
        top[k[0]]=k
    return top

def child(n,name): return next((k for k in n[2] if k[0]==name),None)
def p70(n):
    pp=child(n,'Properties70'); return {k[1][0].decode():k[1][4:] for k in pp[2]} if pp else {}
def rot(d):
    x,y,z=np.radians(d); c,s=np.cos,np.sin
    X=np.array([[1,0,0],[0,c(x),-s(x)],[0,s(x),c(x)]]); Y=np.array([[c(y),0,s(y)],[0,1,0],[-s(y),0,c(y)]]); Z=np.array([[c(z),-s(z),0],[s(z),c(z),0],[0,0,1]])
    return Z@Y@X
def M4(R=np.eye(3),t=(0,0,0)):
    m=np.eye(4); m[:3,:3]=R; m[:3,3]=t; return m
def vec(p,k,d): return np.array([float(q) for q in p[k]]) if k in p else np.array(d,float)

SCALE=1.41/1000     # file units to metres: the wheelbase comes out at the real 2.96 m, length 5.03 m

def parts_of(path):
    T=load(path); ids={o[1][0]:o for o in T['Objects'][2]}
    nm=lambda o:o[1][1].split(b'\0')[0].decode('utf8','replace')
    up,geo={},{}
    for c in T['Connections'][2]:
        a,b=c[1][1],c[1][2]
        if a in ids and b in ids:
            if ids[a][0]=='Model' and ids[b][0]=='Model': up[a]=b
            if ids[a][0]=='Geometry': geo[b]=a
    def world(i):
        p=p70(ids[i])
        L=M4(t=vec(p,'Lcl Translation',[0,0,0]))@M4(rot(vec(p,'PreRotation',[0,0,0])))@M4(rot(vec(p,'Lcl Rotation',[0,0,0])))@M4(np.diag(vec(p,'Lcl Scaling',[1,1,1])))
        return world(up[i])@L if i in up else L
    parts={}
    for i,o in ids.items():
        if o[0]!='Model' or i not in geo: continue
        g=ids[geo[i]]; V=child(g,'Vertices')[1][0].reshape(-1,3); idx=child(g,'PolygonVertexIndex')[1][0].astype(np.int64)
        end=idx<0; idx=np.where(end,-idx-1,idx)
        starts=np.r_[0,np.nonzero(end)[0][:-1]+1]; ln=np.diff(np.r_[starts,len(idx)]); tris=[]
        for n in np.unique(ln):
            if n<3: continue
            P=idx[starts[ln==n][:,None]+np.arange(n)]
            for k in range(1,n-1): tris.append(P[:,[0,k,k+1]])
        F=np.concatenate(tris)
        W=world(i)@M4(t=vec(p70(o),'GeometricTranslation',[0,0,0]))
        Vw=V@W[:3,:3].T+W[:3,3]
        if np.linalg.det(W[:3,:3])<0: F=F[:,::-1]
        # turn so the nose is +z, then mirror x (the file is right-hand drive), which flips the winding
        Vg=np.c_[-Vw[:,2],Vw[:,1],-Vw[:,0]]*SCALE; F=F[:,::-1]
        name=nm(o); k=name; j=2
        while k in parts: k=f'{name}#{j}'; j+=1
        parts[k]=[Vg,F]
    A=np.concatenate([p[0] for p in parts.values()]); lo,hi=A.min(0),A.max(0)
    h=parts['Hood'][0]; x0=(h[:,0].min()+h[:,0].max())/2                      # the car's centre line (the file sits 5 cm off it)
    for p in parts.values(): p[0]=p[0]-np.array([x0,lo[1],(lo[2]+hi[2])/2])
    return parts

DROP=r'Controller|Logo|Badge_|Rim_Badge|Main_Screen_Glass'
WHEEL=r'Plane01[2-5]|Cylinder0(0[6-9]|1[0-7])|Rim_Nut|Gengon|Brake_Disc'
GLASS=r'windscreen|backglass|bck_fixedglass|Door_Glass_(FL|FR|RL|RR|Roof)|Door_FixedGlass|topsmllglass|frontdoorsmllglass'
def material(n):
    """material name for a part"""
    if re.match(r'Plane01[2-5]',n): return 'Tyre'
    if re.match(r'Brake_Caliper',n): return 'Caliper'
    if re.match(r'Brake_Disc|Gengon',n): return 'Disc'
    if re.match(r'Cylinder|Rim_',n): return 'TrimRim'
    if re.match(r'frntlightglass|Fog_light_Glass',n): return 'LampGlass'
    if re.match(GLASS,n): return 'Glass'
    if re.match(r'Mirror_glass',n): return 'MirrorGlass'
    if re.match(r'lightfrnot',n): return 'Headlight'
    if re.match(r'headlightcup|Object001',n): return 'TrimChrome'
    if re.match(r'TaleLight_BlackLight|Tale_BlackLight|Light_|talelightcup|LightCup|Plane00[68]',n): return 'Taillight'
    if re.match(r'Plane004',n): return 'TrimSmokeRed'
    if re.match(r'body|Hood|Boot_Door|Door_(FL|FR|RL|RR)$|Door_(RL|RR)#|Buffer_|RearBuffermain|Side_Arm|Mirror_Top',n): return 'Paint'
    if re.match(r'doorhandle|Door_Handle|frontbadge',n): return 'TrimChrome'
    if re.match(r'ChamferBox|Plane0(0[2]|16|2[3-6]|3[5-9]|4[0-2])',n): return 'InteriorSeat'
    if re.match(r'Steer',n): return 'InteriorSteering'
    if re.match(r'Dashboard_Main',n): return 'InteriorScreen'
    if re.match(r'Dashboard_Vent',n): return 'InteriorVent'
    if re.match(r'Dashboard',n): return 'InteriorDash'
    if re.match(r'Floor_Interior',n): return 'InteriorFloor'
    if re.match(r'Interior_Door|Door_Interior|Box|RearMirror',n): return 'InteriorTrim'
    return 'TrimBlack'

# name: (linear colour, metallic, roughness, alpha)
MATS={'Paint':((.33,.008,.015),.55,.3,1),'Glass':((.012,.016,.02),.2,.06,.76),'LampGlass':((.6,.65,.7),.1,.05,.28),
 'Tyre':((.006,.006,.007),0,.95,1),'TrimRim':((.05,.052,.058),.8,.35,1),'Disc':((.3,.3,.32),.9,.4,1),'Caliper':((.03,.03,.032),.4,.5,1),
 'Headlight':((.85,.87,.9),.2,.2,1),'TrimChrome':((.55,.57,.6),.9,.2,1),'Taillight':((.28,.006,.004),0,.25,1),'TrimSmokeRed':((.05,.004,.004),.2,.15,1),
 'TrimBlack':((.008,.008,.009),.1,.55,1),'MirrorGlass':((.5,.55,.6),1,.05,1),
 'InteriorSeat':((.74,.72,.67),0,.55,1),'InteriorSteering':((.008,.008,.009),0,.55,1),'InteriorScreen':((.004,.004,.005),.2,.15,1),
 'InteriorVent':((.02,.02,.022),.4,.4,1),'InteriorDash':((.018,.017,.017),0,.75,1),'InteriorFloor':((.01,.01,.011),0,.95,1),'InteriorTrim':((.025,.025,.027),0,.65,1)}

def weld(V,F):
    q=np.round(V/2e-5).astype(np.int64); _,first,inv=np.unique(q,axis=0,return_index=True,return_inverse=True)
    F=inv.ravel()[F]; F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2])]
    return V[first],F
def decimate(V,F,target,coarse=.02,agg=5):
    V,F=weld(V,F)
    for _i in range(3):
        if len(F)<=target*1.15: break
        v,f=fast_simplification.simplify(V.astype('f4'),F.astype('i4'),target_reduction=min(.995,1-target/len(F)),agg=agg)
        V,F=np.asarray(v,float),np.asarray(f,np.int64)
    # parts made of thousands of tiny shells (wipers, calipers) stop early: merge points on a grid until they give way
    cell=.003
    while len(F)>max(target*2.5,600) and cell<coarse:
        q=np.floor(V/cell).astype(np.int64); _,inv=np.unique(q,axis=0,return_inverse=True); inv=inv.ravel(); n=inv.max()+1
        V=np.stack([np.bincount(inv,V[:,k],n) for k in range(3)],1)/np.bincount(inv,minlength=n)[:,None]; F=inv[F]
        F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2])]
        _,first=np.unique(np.sort(F,axis=1),axis=0,return_index=True); F=F[first]; cell*=1.5
    return V,F

def cluster(V,F,cell):
    """merge points on a grid: for thin tubes (the steering wheel), which the simplifier tears into long spikes"""
    q=np.floor(V/cell).astype(np.int64); _,inv=np.unique(q,axis=0,return_inverse=True); inv=inv.ravel(); n=inv.max()+1
    P=np.stack([np.bincount(inv,V[:,k],n) for k in range(3)],1)/np.bincount(inv,minlength=n)[:,None]; G=inv[F]
    G=G[(G[:,0]!=G[:,1])&(G[:,1]!=G[:,2])&(G[:,0]!=G[:,2])]; _,first=np.unique(np.sort(G,axis=1),axis=0,return_index=True)
    return P,G[first]

def normals(V,F,crease=42):
    """smooth normals that keep hard edges: corners far from their vertex's average get their own vertex"""
    fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); un=fn/np.maximum(np.linalg.norm(fn,axis=1,keepdims=True),1e-15)
    vn=np.zeros_like(V)
    for k in range(3): np.add.at(vn,F[:,k],fn)
    vn/=np.maximum(np.linalg.norm(vn,axis=1,keepdims=True),1e-15)
    corner=F.ravel(); cn=np.repeat(un,3,axis=0); hard=(vn[corner]*cn).sum(1)<np.cos(np.radians(crease))
    key=np.c_[corner,np.where(hard[:,None],np.round(cn*2),9)].astype(np.int64)
    u,inv=np.unique(key,axis=0,return_inverse=True); inv=inv.ravel()
    N=np.zeros((len(u),3)); np.add.at(N,inv,np.repeat(fn,3,axis=0))
    N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-15)
    return V[u[:,0]].astype('f4'),N.astype('f4'),inv.reshape(-1,3).astype('u4')

class Out:
    def __init__(s): s.j={'asset':{'version':'2.0','generator':'tools/make-model-x.py'},'scene':0,'scenes':[{'nodes':[]}],'nodes':[],'meshes':[],'materials':[],'accessors':[],'bufferViews':[],'buffers':[{}]}; s.B=bytearray(); s.mats={}; s.tris=0
    def acc(s,a,ct,typ,target):
        off=len(s.B); s.B+=a.tobytes()
        while len(s.B)%4: s.B.append(0)
        s.j['bufferViews'].append({'buffer':0,'byteOffset':off,'byteLength':a.nbytes,'target':target})
        d={'bufferView':len(s.j['bufferViews'])-1,'componentType':ct,'count':a.size if typ=='SCALAR' else len(a),'type':typ}
        if typ=='VEC3': d['min']=a.min(0).tolist(); d['max']=a.max(0).tolist()
        s.j['accessors'].append(d); return len(s.j['accessors'])-1
    def mat(s,n):
        if n not in s.mats:
            c,m,r,a=MATS[n]; d={'name':n,'doubleSided':True,'pbrMetallicRoughness':{'baseColorFactor':[*c,a],'metallicFactor':m,'roughnessFactor':r}}
            if a<1: d['alphaMode']='BLEND'
            s.mats[n]=len(s.j['materials']); s.j['materials'].append(d)
        return s.mats[n]
    def node(s,name,parent=None,t=None,q=None):
        d={'name':name}
        if t is not None: d['translation']=[float(x) for x in t]
        if q is not None: d['rotation']=[float(x) for x in q]
        s.j['nodes'].append(d); i=len(s.j['nodes'])-1
        if parent is None: s.j['scenes'][0]['nodes'].append(i)
        else: s.j['nodes'][parent].setdefault('children',[]).append(i)
        return i
    def mesh(s,name,prims,parent=None,t=None):
        """prims: {material: [(V,F),...]} merged into one primitive per material"""
        out=[]
        for m,lst in prims.items():
            off=0; Vs=[]; Fs=[]
            for V,F in lst: Vs.append(V); Fs.append(F+off); off+=len(V)
            V,F=np.concatenate(Vs),np.concatenate(Fs)
            if t is not None: V=V-np.asarray(t)
            P,N,I=normals(V,F); s.tris+=len(I)
            out.append({'attributes':{'POSITION':s.acc(P,5126,'VEC3',34962),'NORMAL':s.acc(N,5126,'VEC3',34962)},'indices':s.acc(I,5125,'SCALAR',34963),'material':s.mat(m)})
        s.j['meshes'].append({'name':name,'primitives':out}); i=s.node(name,parent,t); s.j['nodes'][i]['mesh']=len(s.j['meshes'])-1; return i
    def save(s,path):
        s.j['buffers'][0]['byteLength']=len(s.B); js=json.dumps(s.j,separators=(',',':')).encode(); js+=b' '*(-len(js)%4)
        open(path,'wb').write(struct.pack('<III',0x46546C67,2,28+len(js)+len(s.B))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(s.B),0x004E4942)+bytes(s.B))
        print(path,f'{s.tris} tris, {os.path.getsize(path)/1e6:.2f} MB')

def area(V,F): return np.linalg.norm(np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]),axis=1).sum()/2
def budget(parts,names,total,lo=40):
    """share a triangle budget by surface area (small detailed parts get a little more per m2)"""
    w={n:max(area(*parts[n]),1e-6)**.65 for n in names}; W=sum(w.values())
    return {n:int(max(lo,min(len(parts[n][1]),total*w[n]/W))) for n in names}

def add(d,m,VF): d.setdefault(m,[]).append(VF)

def wheel_of(V):
    c=(V.min(0)+V.max(0))/2; return ('F' if c[2]>0 else 'R')+('L' if c[0]>0 else 'R')

def tyre(V,seg=48):
    """the file's tread is 650,000 triangles that will not decimate: turn a plain tyre of the same size"""
    c=(V.min(0)+V.max(0))/2; d=V-c; r=np.hypot(d[:,1],d[:,2]); ro,ri=r.max(),r.min(); w=(V[:,0].max()-V[:,0].min())/2
    h=ro-ri
    prof=[(ri,-w*.78),(ri+h*.45,-w),(ro-h*.12,-w*.94),(ro,-w*.72),(ro,-w*.3),(ro-.006,-w*.27),(ro,-w*.24),(ro,w*.24),(ro-.006,w*.27),(ro,w*.3),(ro,w*.72),(ro-h*.12,w*.94),(ri+h*.45,w),(ri,w*.78)]
    a=np.linspace(0,2*np.pi,seg,endpoint=False); n=len(prof)
    P=np.array([[c[0]+x,c[1]+rr*np.sin(t),c[2]+rr*np.cos(t)] for t in a for rr,x in prof])
    F=[]
    for i in range(seg):
        for k in range(n-1):
            p0,p1,q0,q1=i*n+k,i*n+k+1,((i+1)%seg)*n+k,((i+1)%seg)*n+k+1
            F+=[(p0,q0,p1),(p1,q0,q1)]
    return P,np.array(F,np.int64)

SHELL={'body':28000,'Boot_Door':22000,'Buffer_F':24000,'RearBuffermain':24000,'Door_RL':16000,'Door_RR':16000,'Buffer_R':14000,'outerblackguard':20000}
def hinge(n,V):
    """which opening panel a part belongs to (the file's own L / R names are swapped by the mirroring: go by position)"""
    s='l' if V[:,0].mean()>0 else 'r'
    if re.match(r'Door_F[LR]$|Door_Glass_F[LR]|Door_Glass_Frame_F|Door_FixedGlass_F|Interior_Door_F|doorhandle00|Mirror_(Top|glass)_F',n): return 'f'+s
    if re.match(r'Door_R[LR]$|Door_Glass_R[LR]$|Door_Glass_Frame_R|Door_Glass_Roof_R|Door_Handle_R|Door_Interior_R',n): return 'r'+s
    if re.match(r'Boot_Door|backglass|Spoiler|Light_$|Light_RCR|Tale_BlackLight|Plane004|Plane008$',n): return 'trunk'
    return None

def exterior(parts,path):
    skip=DROP+r'|Box0|Steer|Dashboard_Vent|Dashboard_Main|Floor_Interior|Gengon|Rim_Nut'
    names=[n for n in parts if not re.search(skip,n)]
    wheels=[n for n in names if re.match(WHEEL,n)]; body=[n for n in names if n not in wheels]
    inside=[n for n in body if material(n)=='InteriorSeat' or re.match(r'Dashboard$|Door_Interior|Interior_Door',n)]
    T=budget(parts,[n for n in body if n not in inside],105000,60); T.update(budget(parts,inside,9000,30))
    for n in('Buffer_F','Buffer_R','RearBuffermain','Boot_Door','body','Hood'): T[n]=max(T[n],min(len(parts[n][1]),14000))
    # the panels are thin solids: shrunk hard, their edges tear (door gaps, wheel arches), so they keep far more and go gently
    shell=[n for n in body if re.match(r'Buffer_|RearBuffermain|Boot_Door|body$|Hood|Door_(FL|FR|RL|RR)|outerblackguard|SideSkirt',n) and material(n) in('Paint','TrimBlack')]
    for n in shell: T[n]=max(T[n],min(len(parts[n][1]),SHELL.get(n,12000)))
    for n in body:
        if re.match(r'Door_Interior|Interior_Door',n): T[n]=3500
    for n in wheels: T[n]={'Tyre':2200,'TrimRim':2600,'Disc':300}.get(material(n),300)
    o=Out(); B={}; hood={}; W={}; H={}
    for n in names:
        m=material(n); V,F=tyre(parts[n][0]) if m=='Tyre' else decimate(*parts[n],T[n],agg=1 if n in shell else 5)
        if m in('Headlight','Taillight'):   # game.js pushes lamp meshes 3.5 cm out from the car's end: build them that much in
            V=V-np.array([0,0,np.sign((V[:,2].min()+V[:,2].max())/2)*.035])
        if n in wheels: add(W.setdefault(wheel_of(parts[n][0]),{}),m,(V,F))
        elif n=='Hood': add(hood,m,(V,F))
        elif hinge(n,parts[n][0]): add(H.setdefault(hinge(n,parts[n][0]),{}),m,(V,F))
        else: add(B,m,(V,F))
    lamps={k:B.pop(k) for k in('Headlight','Taillight') if k in B}
    o.mesh('Body',B)
    for k,v in lamps.items():
        for end in(1,-1):
            lst=[(V,F) for V,F in v if np.sign(V[:,2].mean())==end]
            if lst: o.mesh(k+('F' if end>0 else 'R'),{k:lst})
    V=parts['Hood'][0]; pivot=(0,float(V[:,1].max()-.01),float(V[:,2].min()+.02))
    p=o.node('HoodPivot',t=pivot); h=o.mesh('Hood',hood,p,t=pivot); del o.j['nodes'][h]['translation']
    # the doors and liftgate hang on their own hinges (js/enh/teslaparts.js turns them)
    for k,v in sorted(H.items()):
        sg=1 if k[-1]=='l' else -1
        if k=='trunk': pivot=(0,1.6,-1.49)
        elif k[0]=='r': pivot=(sg*.14,1.68,-.85)
        else:
            d=next(parts[n][0] for n in names if re.match(r'Door_F[LR]$',n) and np.sign(parts[n][0][:,0].mean())==sg)
            front=d[d[:,2]>d[:,2].max()-.05]; pivot=(float(front[:,0].mean()),.7,float(d[:,2].max()-.02))
        p=o.node('Hinge_'+k,t=pivot)
        for mm,lst in v.items():
            h=o.mesh(('Taillight ' if mm=='Taillight' else '')+k+' '+mm,{mm:lst},p,t=pivot); del o.j['nodes'][h]['translation']
    for k,v in W.items():
        t_=np.concatenate([V for V,F in v['Tyre']]); c=(t_.min(0)+t_.max(0))/2
        o.mesh('Wheel_'+k,v,t=c)
    o.save(path)

def cabin(parts,path):
    skip=DROP+'|'+WHEEL+r'|Brake_|Wiper|LightCup|Tale|Light_|talelight|lightfrnot|headlightcup|Object001|frntlight|Fog|frnt|Plane00[13468]|RearBuffer|Buffer_R|Spoiler'
    names=[n for n in parts if not re.search(skip,n) and not re.match(GLASS,n)]
    weight={'InteriorSeat':60000,'InteriorDash':30000,'InteriorSteering':22000,'InteriorTrim':30000,'Paint':34000,'TrimBlack':22000}
    groups={}
    for n in names: groups.setdefault(material(n),[]).append(n)
    T={}
    for m,g in groups.items(): T.update(budget(parts,g,weight.get(m,5000),60))
    o=Out(); B={}
    # the steering wheel turns: its own node, at its middle, tipped to the column (the thinnest direction of its points)
    steer=[n for n in names if re.match(r'Steer',n)]
    S=np.concatenate([parts[n][0] for n in steer]); c=(S.min(0)+S.max(0))/2
    w,vec_=np.linalg.eigh(np.cov((parts['Steer'][0]-c).T)); axis=vec_[:,0]
    if axis[2]>0: axis=-axis                     # toward the driver
    q=np.r_[np.cross([0,0,1],axis),1+axis[2]]; q/=np.linalg.norm(q)
    x,y,z,s=q; R=np.array([[1-2*(y*y+z*z),2*(x*y-z*s),2*(x*z+y*s)],[2*(x*y+z*s),1-2*(x*x+z*z),2*(y*z-x*s)],[2*(x*z-y*s),2*(y*z+x*s),1-2*(x*x+y*y)]])
    SW={}; glassM={}
    for n in names:
        V,F=cluster(*parts[n],.0055) if n in steer else cluster(*parts[n],.004) if n.startswith('Mirror_') else decimate(*parts[n],T[n],.0045); m=material(n)     # seen from arm's length: only a fine grid, or thin rims turn to spikes
        if n in steer: add(SW,m,((V-c)@R,F))
        elif m=='MirrorGlass': glassM['MirrorL' if V[:,0].mean()>0 else 'MirrorR']=(V-np.array([0,0,.012]),F)     # just proud of its housing
        else: add(B,m,(V,F))
    o.mesh('Cabin',B)
    p=o.node('SteeringWheel',t=c,q=q); o.mesh('Spin',SW,p)
    for k,v in glassM.items(): o.mesh(k,{'MirrorGlass':[v]})
    o.save(path)
    # numbers the cockpit needs
    for n in ['Main_Screen_Glass','windscreen','Steer','Dashboard','RearMirror','Hood','Mirror_glass_FL','Door_Glass_FL']:
        V=parts[n][0]; print(f'  {n:18s}',np.round(V.min(0),3).tolist(),np.round(V.max(0),3).tolist())
    V=parts['Main_Screen_Glass'][0]; print('  screen verts',np.round(np.unique(np.round(V,3),axis=0),3).tolist())
    print('  wheel centre',np.round(c,3).tolist(),'axis',np.round(axis,3).tolist())
    V=parts['windscreen'][0]
    for x0 in (0,.6):
        s=V[np.abs(V[:,0]-V[:,0].mean()-x0)<.04]
        for k in (s[:,2].argmax(),s[:,2].argmin()): print('  ws x',x0,np.round(s[k],3).tolist())

if __name__=='__main__':
    parts=parts_of(sys.argv[1]); os.makedirs(sys.argv[2],exist_ok=True)
    exterior(parts,os.path.join(sys.argv[2],'model-x.glb'))
    cabin(parts,os.path.join(sys.argv[2],'model-x-cabin.glb'))
