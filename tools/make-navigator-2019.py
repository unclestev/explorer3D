#!/usr/bin/env python3
"""The 2019 Lincoln Navigator, outside and cabin in one file, from the Sketchfab download
"2019 Lincoln Navigator" by David_Holiday (https://skfb.ly/onW9v), CC BY 4.0.
   python -I tools/make-navigator-2019.py path/to/2019_lincoln_navigator.glb models/navigator-2019.glb
Changes made: scaled to real size (5.33 m), repainted silver, edge lines, badges, tail lettering and number plates
removed, materials renamed and recoloured for the game, wheels / steering wheel / mirror glass split into their own
nodes, normals rebuilt. Metres, front +z, +x = the car's left, ground at y 0."""
import sys,json,struct,os
import numpy as np

LEN_RAW,MID=4433.09,np.array([975.65,0,-2216.5])    # the file's own units: length, and the middle of the car

def load(path):
    f=open(path,'rb').read(); n=struct.unpack_from('<I',f,12)[0]; j=json.loads(f[20:20+n]); B=f[28+n:]
    def acc(i):
        a=j['accessors'][i]; bv=j['bufferViews'][a['bufferView']]
        dt=np.dtype({5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}[a['componentType']]); nc={'SCALAR':1,'VEC2':2,'VEC3':3}[a['type']]
        off=bv.get('byteOffset',0)+a.get('byteOffset',0); st=bv.get('byteStride',0) or dt.itemsize*nc
        raw=np.frombuffer(B,'u1',(a['count']-1)*st+dt.itemsize*nc,off)
        return raw[np.arange(a['count'])[:,None]*st+np.arange(dt.itemsize*nc)].reshape(-1).view(dt).reshape(a['count'],nc).copy()
    W={}
    def walk(i,M):
        nd=j['nodes'][i]; M=M@(np.array(nd['matrix']).reshape(4,4).T if 'matrix' in nd else np.eye(4)); W[i]=M
        for c in nd.get('children',[]): walk(c,M)
    for r in j['scenes'][0]['nodes']: walk(r,np.eye(4))
    out={}
    for i,nd in enumerate(j['nodes']):
        if 'mesh' not in nd: continue
        for p in j['meshes'][nd['mesh']]['primitives']:
            if p.get('mode',4)!=4: continue                          # the SketchUp edge lines are left out
            V=acc(p['attributes']['POSITION']).astype(float)@W[i][:3,:3].T+W[i][:3,3]
            F=acc(p['indices']).astype(np.int64).reshape(-1,3) if 'indices' in p else np.arange(len(V)).reshape(-1,3)
            out.setdefault(j['materials'][p['material']]['name'],[]).append(((V-MID)*(5.33/LEN_RAW),F))
    for k,v in out.items():
        o=0; Fs=[]
        for V,F in v: Fs.append(F+o); o+=len(V)
        out[k]=weld(np.concatenate([V for V,F in v]),np.concatenate(Fs))
    return out

def weld(V,F):
    q=np.round(V/2e-4).astype(np.int64); _,first,inv=np.unique(q,axis=0,return_index=True,return_inverse=True)
    F=inv.ravel()[F]; F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2])]
    return V[first],F

def pieces(V,F):
    """connected pieces: a list of face index arrays"""
    par=np.arange(len(V))
    while True:
        m=par[F].min(1); new=par.copy()
        for k in range(3): np.minimum.at(new,par[F[:,k]],m)
        while True:
            n2=new[new]
            if (n2==new).all(): break
            new=n2
        if (new==par).all(): break
        par=new
    lab=par[F[:,0]]; order=np.argsort(lab,kind='stable')
    return np.split(order,np.nonzero(np.diff(lab[order]))[0]+1)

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
    return V[u[:,0]].astype('f4'),N.astype('f4'),inv.reshape(-1,3)

# name: (linear colour, metallic, roughness, alpha)
MATS={'Paint':((.50,.52,.55),.62,.28,1),                     # silver (Lincoln's "Silver Radiance" look)
 'Chrome':((.55,.57,.60),.9,.18,1),'Grille':((.20,.21,.23),.8,.3,1),'Matte':((.006,.006,.007),.1,.6,1),
 'BlackPlastic':((.012,.012,.013),.1,.5,1),'Under':((.008,.008,.008),.1,.8,1),'Tyre':((.006,.006,.007),0,.95,1),
 'Glass':((.012,.016,.022),.2,.06,.55),'LampCover':((.55,.60,.66),.1,.05,.22),'LensRed':((.16,.004,.003),.1,.08,.45),
 'Headlight':((.80,.83,.88),.2,.2,1),'Lens':((.55,.58,.62),.5,.15,1),'LampHousing':((.03,.03,.033),.6,.3,1),
 'Taillight':((.28,.006,.004),0,.25,1),'Reflector':((.14,.004,.003),.2,.2,1),
 'InteriorMain':((.022,.021,.021),0,.6,1),'InteriorDash':((.040,.037,.035),0,.7,1),'InteriorWood':((.085,.032,.010),.1,.3,1),
 'InteriorMetal':((.42,.43,.45),.8,.3,1),'InteriorSteering':((.014,.013,.013),0,.5,1),'InteriorScreen':((.003,.003,.004),.2,.12,1),
 'MirrorGlass':((.5,.55,.6),1,.05,1)}

def short(k): return k.replace('2019_Lincoln_Navigator_','')

def material(src,c,lo,hi):
    """material name for one connected piece of a source material; None: leave it out"""
    k=short(src); front=c[2]>1.9; rear=c[2]<-2.0
    if k=='material': return None                                                             # number plates
    if k.startswith('Matte__FF808080') and abs(c[0])<.02 and c[2]>2.4 and hi[0]-lo[0]<.1: return None   # grille emblem
    if k=='Chrome' and c[2]<-2.45 and 1.22<c[1]<1.28 and abs(c[0])<.45 and hi[0]-lo[0]<.07: return None    # tail lettering
    if abs(c[0]-.459)<.02 and 1.24<c[1]<1.32 and .49<c[2]<.55 and hi[0]-lo[0]<.03 and k in('Chrome','BlackPlastic'): return None   # steering wheel emblem
    if k.startswith('White_Platinum'): return 'Paint'
    if k=='Tyres': return 'Tyre'
    if k.startswith('12a__'): return 'Glass'
    if k=='HeadLights_Glass': return 'LensRed' if rear else 'LampCover'
    if k.startswith('Color_A0') or k.startswith('1red'):
        if rear: return 'Reflector' if c[1]<.8 else 'Taillight'
        return 'InteriorMain'
    if k.startswith('lights8826541') or k=='Color_M02': return 'Headlight' if front else 'Lens'
    if k=='Lights':
        if rear and c[1]>1.65: return 'Taillight'                                             # the high brake light
        return 'Headlight' if front and abs(c[0])<1 else 'Lens'
    if k.startswith('lightss9737') or k=='SideMirrors': return 'Lens'
    if k=='Color_M08': return 'LampHousing'
    if k=='Chrome': return 'Chrome'
    if k.startswith('Matte__FF808080'): return 'Grille'
    if k.startswith('Matte__FF000000'): return 'Matte'
    if k=='BlackPlastic': return 'BlackPlastic'
    if k=='UnderCarriage' or k.startswith('16546'): return 'Under'
    if k=='Interior': return 'InteriorDash' if c[2]>.55 else 'InteriorMain'
    if k=='WoodOrnament': return 'InteriorWood'
    if k=='Screen': return 'InteriorScreen'
    if k.startswith('unggg') or k.startswith('girile') or k.startswith('whit83'): return 'InteriorMetal'
    if k.startswith('wheel21884'): return 'Chrome'
    return 'InteriorMain'

# the steering wheel: its middle, and its axis toward the driver (tipped 21 degrees)
SC=np.array([.459,1.292,.545]); TILT=np.radians(21); SN=np.array([0,np.sin(TILT),-np.cos(TILT)])

class Out:
    def __init__(s): s.j={'asset':{'version':'2.0','generator':'tools/make-navigator-2019.py','copyright':'"2019 Lincoln Navigator" (https://skfb.ly/onW9v) by David_Holiday, CC BY 4.0 (http://creativecommons.org/licenses/by/4.0/), modified'},
        'scene':0,'scenes':[{'nodes':[]}],'nodes':[],'meshes':[],'materials':[],'accessors':[],'bufferViews':[],'buffers':[{}]}; s.B=bytearray(); s.mats={}; s.tris=0
    def acc(s,a,ct,typ,target):
        off=len(s.B); s.B+=a.tobytes()
        while len(s.B)%4: s.B.append(0)
        s.j['bufferViews'].append({'buffer':0,'byteOffset':off,'byteLength':a.nbytes,'target':target})
        d={'bufferView':len(s.j['bufferViews'])-1,'componentType':ct,'count':a.size if typ=='SCALAR' else len(a),'type':typ}
        if typ=='VEC3' and ct==5126: d['min']=a.min(0).tolist(); d['max']=a.max(0).tolist()
        if ct==5120: d['normalized']=True; d['count']=len(a)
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
        """prims: {material: [(V,F),...]}, one primitive per material"""
        out=[]
        for m,lst in prims.items():
            off=0; Vs=[]; Fs=[]
            for V,F in lst: Vs.append(V); Fs.append(F+off); off+=len(V)
            P,N,I=normals(np.concatenate(Vs),np.concatenate(Fs)); s.tris+=len(I)
            I=I.astype('u2') if len(P)<65536 else I.astype('u4')
            out.append({'attributes':{'POSITION':s.acc(P,5126,'VEC3',34962),'NORMAL':s.acc(N,5126,'VEC3',34962)},
                        'indices':s.acc(I,5123 if I.dtype.itemsize==2 else 5125,'SCALAR',34963),'material':s.mat(m)})
        s.j['meshes'].append({'name':name,'primitives':out}); i=s.node(name,parent,t); s.j['nodes'][i]['mesh']=len(s.j['meshes'])-1; return i
    def save(s,path):
        s.j['buffers'][0]['byteLength']=len(s.B); js=json.dumps(s.j,separators=(',',':')).encode(); js+=b' '*(-len(js)%4)
        open(path,'wb').write(struct.pack('<III',0x46546C67,2,28+len(js)+len(s.B))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(s.B),0x004E4942)+bytes(s.B))
        print(path,f'{s.tris} tris, {os.path.getsize(path)/1e6:.2f} MB')

def sub(V,F):
    u,inv=np.unique(F,return_inverse=True); return V[u],inv.reshape(-1,3)

def main(src,dst):
    P=load(src)
    tv,tf=P['Tyres']; tyres=[]
    for p in pieces(tv,tf):
        X=tv[tf[p]].reshape(-1,3); a,b=X.min(0),X.max(0); tyres.append(((a+b)/2,a,b,(b[1]-a[1])/2))
    body={}; wheels={}; steer={}; mirrors={}; lamps={}; stalk={}
    for name,(V,F) in P.items():
        for p in pieces(V,F):
            G=F[p]; X=V[G]; pts=X.reshape(-1,3); lo,hi=pts.min(0),pts.max(0); c=(lo+hi)/2
            m=material(name,c,lo,hi)
            if m is None: continue
            # part of a road wheel: everything inside a tyre's cylinder
            w=None
            for tc,ta,tb,r in tyres:
                if lo[0]>ta[0]-.04 and hi[0]<tb[0]+.04 and np.hypot(pts[:,1]-tc[1],pts[:,2]-tc[2]).max()<r*1.005: w=(tc,r)
            if w:
                tc,r=w
                if m!='Tyre' and hi[0]-lo[0]<.03 and len(p)<900 and np.hypot(pts[:,1]-tc[1],pts[:,2]-tc[2]).max()<.04: continue   # wheel-cap emblem
                k=('F' if tc[2]>0 else 'R')+('L' if tc[0]>0 else 'R')
                wheels.setdefault(k,(tc,{}))[1].setdefault(m,[]).append(sub(V,G)); continue
            d=pts-SC; ax=(d@SN).reshape(-1,3); rad=np.linalg.norm(d-np.outer(d@SN,SN),axis=1).reshape(-1,3)
            st=(rad<.207).all(1)&(ax>-.04).all(1)&(ax<.06).all(1)                              # the steering wheel turns
            mid=X.mean(1); nz=np.cross(X[:,1]-X[:,0],X[:,2]-X[:,0]); nz=nz[:,2]/np.maximum(np.linalg.norm(nz,axis=1),1e-15)
            # the door mirrors' glass: the file's big grey panes in the back of each housing
            door=(np.abs(mid[:,0])>.9)&(mid[:,1]>1.29)&(mid[:,1]<1.47)&(mid[:,2]>.66)&(mid[:,2]<.78)&(np.abs(nz)>.85) if name.endswith('env_6_spec') else np.zeros(len(G),bool)
            if st.any():
                steer.setdefault('InteriorWood' if m=='InteriorWood' else 'InteriorMetal' if m in('Chrome','InteriorMetal') else 'InteriorSteering',[]).append(sub(V,G[st]))
            if door.any():
                for s,side in((1,'MirrorL'),(-1,'MirrorR')):
                    q=door&(np.sign(mid[:,0])==s)
                    if q.any(): mirrors.setdefault(side,[]).append(sub(V,G[q]))
            # the driver's left stalk, on its own so the cockpit can swing it with the turn signals
            lev=((X[:,:,0]>.545)&(X[:,:,0]<.68)&(X[:,:,1]>1.245)&(X[:,:,1]<1.33)&(X[:,:,2]>.63)&(X[:,:,2]<.705)).all(1)&~st
            if lev.any(): stalk.setdefault(m,[]).append(sub(V,G[lev]))
            rest=G[~(st|door|lev)]
            if not len(rest): continue
            v,f=sub(V,rest)
            if m in('Headlight','Taillight'):   # game.js pushes lamp meshes 3.5 cm out from the car's end: build them that much in
                end=1 if c[2]>0 else -1; v=v-np.array([0,0,end*.035]); lamps.setdefault((m,end),[]).append((v,f))
            else: body.setdefault(m,[]).append((v,f))
    o=Out(); o.mesh('Body',body)
    for (m,end),lst in sorted(lamps.items()): o.mesh(m+('F' if end>0 else 'R'),{m:lst})
    # the steering wheel: its own node at its middle, +z along the column toward the driver
    q=np.r_[np.cross([0,0,1],SN),1+SN[2]]; q/=np.linalg.norm(q); x,y,z,s=q
    R=np.array([[1-2*(y*y+z*z),2*(x*y-z*s),2*(x*z+y*s)],[2*(x*y+z*s),1-2*(x*x+z*z),2*(y*z-x*s)],[2*(x*z-y*s),2*(y*z+x*s),1-2*(x*x+y*y)]])
    pn=o.node('SteeringWheel',t=SC,q=q); o.mesh('Spin',{m:[((v-SC)@R,f) for v,f in l] for m,l in steer.items()},pn)
    o.mesh('StalkL',stalk)
    for side,lst in sorted(mirrors.items()):                                                  # 2 mm proud of the housing, for the live picture
        o.mesh(side,{'MirrorGlass':[(v-np.array([0,0,.002]),f) for v,f in lst]})
    for k,(tc,prims) in sorted(wheels.items()):
        o.mesh('Wheel_'+k,{m:[(v-tc,f) for v,f in l] for m,l in prims.items()},t=tc); print('Wheel',k,np.round(tc,3))
    o.save(dst)

if __name__=='__main__': main(sys.argv[1],sys.argv[2])
