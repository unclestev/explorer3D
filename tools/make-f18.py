"""Build models/f18.glb from the Sketchfab download "F18" by manilov.ap (CC BY 4.0).
   https://sketchfab.com/3d-models/f18-1078f49726f34447ba5ec116b6ee50d0
   usage: python tools/make-f18.py <download.glb>
   Output: metres, nose +z, right wing -x (glTF), y up, origin under the middle of the aircraft at wheel height 0.
   The 55 parts are merged by colour into a few meshes; the download has no landing gear, so one is built here
   (nodes "gear*", hidden by the game once airborne)."""
import sys,json,struct
import numpy as np
sys.path.insert(0,__file__.rsplit('make-f18.py',1)[0] or '.')
from glbtool import GLB
LENGTH=17.07      # F/A-18C
NOSE_Z,MAIN_Z=3.9,-1.6
BELLY_N,BELLY_M=1.35,1.3     # where the struts meet the fuselage
g=GLB(sys.argv[1]); j=g.j
def mat(n):
  if 'matrix' in n: return np.array(n['matrix'],float).reshape(4,4).T
  return np.eye(4)
parts=[]      # (material index, positions, triangles, pilot?)
def walk(i,M,pilot):
  n=j['nodes'][i]; M=M@mat(n); pilot=pilot or str(n.get('name','')).startswith('Pilot')
  if 'mesh' in n:
    for p in j['meshes'][n['mesh']]['primitives']:
      P=g.acc(p['attributes']['POSITION']).astype(float); P=P@M[:3,:3].T+M[:3,3]
      I=g.acc(p['indices']).astype(int).reshape(-1,3) if 'indices' in p else np.arange(len(P)).reshape(-1,3)
      if np.linalg.det(M[:3,:3])<0: I=I[:,::-1]
      parts.append((p.get('material',0),P,I,pilot))
  for c in n.get('children',[]): walk(c,M,pilot)
for r in j['scenes'][j.get('scene',0)]['nodes']: walk(r,np.eye(4),False)
if __name__=='__main__' and '--probe' in sys.argv:
  A=np.vstack([p[1] for p in parts if not p[3]]); P=np.vstack([p[1] for p in parts if p[3]])
  print('plane',A.min(0),A.max(0)); print('pilot',P.min(0),P.max(0))
  for m,P,I,pl in parts:
    if not pl: c=j['materials'][m]; print(c['name'],c['pbrMetallicRoughness'].get('baseColorFactor'),P.min(0).round(),P.max(0).round())

def normals(P,I):
  """flat-shaded corners, smoothed where faces meet at under 40 degrees"""
  T=P[I]; fn=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]); area=np.linalg.norm(fn,axis=1); keep=area>1e-10
  T,fn,area=T[keep],fn[keep],area[keep]; u=fn/area[:,None]
  V=T.reshape(-1,3); key=np.unique(np.round(V,3),axis=0,return_inverse=True)[1].ravel(); N=np.zeros_like(V)
  at={}
  for c,k in enumerate(key): at.setdefault(int(k),[]).append(c//3)
  for c,k in enumerate(key):
    f=np.array(at[int(k)]); d=u[f]@u[c//3]; f=f[np.abs(d)>.766]; s=(fn[f]*np.sign(u[f]@u[c//3])[:,None]).sum(0); N[c]=s/(np.linalg.norm(s) or 1)
  return V,N

def cyl(a,b,r,n=12):
  a,b=np.array(a,float),np.array(b,float); d=b-a; d/=np.linalg.norm(d)
  u=np.cross(d,[0,0,1] if abs(d[2])<.9 else [1,0,0]); u/=np.linalg.norm(u); v=np.cross(d,u)
  P=[]; I=[]
  for k in range(n):
    t=2*np.pi*k/n; o=r*(np.cos(t)*u+np.sin(t)*v); P+= [a+o,b+o]
  P+=[a,b]
  for k in range(n):
    i,m=2*k,2*((k+1)%n); I+=[[i,m,i+1],[i+1,m,m+1],[2*n,m,i],[2*n+1,i+1,m+1]]
  return np.array(P),np.array(I)

def build(src_colors):
  A=np.vstack([p[1] for p in parts if not p[3]])
  lo,hi=A.min(0),A.max(0); s=LENGTH/(hi[2]-lo[2])
  canopy=[p for p in parts if j['materials'][p[0]]['name']=='VIFS06-FACES'][0][1]
  cx=(canopy[:,0].min()+canopy[:,0].max())/2; cz=(lo[2]+hi[2])/2
  CLEAR=.55     # lowest store above the ground with the gear down
  T=lambda P:(P-[cx,lo[1],cz])*s+[0,CLEAR,0]
  groups={}     # name -> [positions, normals]
  def put(name,P,I):
    V,N=normals(P,I); g_=groups.setdefault(name,[[],[]]); g_[0].append(V); g_[1].append(N)
  for m,P,I,pilot in parts:
    c=j['materials'][m]['pbrMetallicRoughness'].get('baseColorFactor',[1,1,1,1]); nm=j['materials'][m]['name']
    if src_colors: put('c:'+json.dumps([round(v,2) for v in c]),T(P),I); continue
    put(paint(nm,c,pilot),T(P),I)
  if not src_colors: gear(put)
  return groups,T,s,lo,hi,cx

# glTF (linear) colours. Low-visibility greys of a fleet Hornet.
def lin(h): return [((int(h[i:i+2],16)/255)**2.2) for i in (0,2,4)]
PAINT={'ghost':lin('a7adb3'),'gull':lin('8b929a'),'dark':lin('6b7178'),'radome':lin('7e848a'),'metal':lin('55585c'),
       'soot':lin('2a2b2d'),'canopy':lin('6d7f8c'),'suit':lin('5d6344'),'skin':lin('b98a68'),'helmet':lin('d9d9d4'),
       'strut':lin('d8dadb'),'tyre':lin('17181a'),'hub':lin('b9bcbf')}
BY={'metal':(30,31,33),'radome':(1,),'dark':(5,8,7),'gull':(3,10,12,25,26,27,29,32,36,43),'canopy':(6,)}
BY={'VIFS%02d-FACES'%n:k for k,v in BY.items() for n in v}
def paint(name,c,pilot):
  if pilot: return 'suit'
  return BY.get(name,'ghost')

def gear(put):
  """tricycle gear in metres (nose +z): twin nose wheels under the cockpit, single mains under the intakes"""
  def add(name,*shapes):
    for P,I in shapes: put(name,P,I)
  def wheel(x,z,r,w):
    add('gear:tyre',cyl((x-w/2,r,z),(x+w/2,r,z),r,20)); add('gear:hub',cyl((x-w/2-.012,r,z),(x+w/2+.012,r,z),r*.45,14))
  for dx in (-.17,.17): wheel(dx,NOSE_Z,.28,.16)
  add('gear:strut',cyl((-.17,.28,NOSE_Z),(.17,.28,NOSE_Z),.05),cyl((0,.28,NOSE_Z),(0,BELLY_N,NOSE_Z),.085),cyl((0,.75,NOSE_Z),(0,BELLY_N,NOSE_Z-.8),.045))
  for sx in (-1,1):
    x=sx*1.55; wheel(x,MAIN_Z,.39,.26)
    add('gear:strut',cyl((x-sx*.2,.39,MAIN_Z),(x,.39,MAIN_Z),.07),cyl((x-sx*.24,.39,MAIN_Z),(sx*.95,BELLY_M,MAIN_Z+.35),.11),cyl((x-sx*.24,.55,MAIN_Z),(sx*.85,BELLY_M,MAIN_Z-.5),.05))

def write(groups,out,alpha={'canopy':.45}):
  gl={'asset':{'version':'2.0','generator':'tools/make-f18.py',
        'extras':{'title':'F18','author':'manilov.ap (https://sketchfab.com/manilov.ap)','license':'CC-BY-4.0','source':'https://sketchfab.com/3d-models/f18-1078f49726f34447ba5ec116b6ee50d0','modified':'repainted, merged, landing gear added'}},
      'scene':0,'scenes':[{'nodes':[]}],'nodes':[],'meshes':[],'materials':[],'accessors':[],'bufferViews':[],'buffers':[{'byteLength':0}]}
  W=GLB.__new__(GLB); W.j=gl; W.bin=bytearray()
  for name,(Vs,Ns) in groups.items():
    V=np.vstack(Vs); N=np.vstack(Ns)
    # weld identical corners
    K=np.round(np.hstack([V,N]),4); U,first,inv=np.unique(K,axis=0,return_index=True,return_inverse=True)
    if name.startswith('c:'): col=json.loads(name[2:])
    else: col=list(PAINT[name.split(':')[-1]])+[alpha.get(name.split(':')[-1],1.0)]
    m={'name':name,'doubleSided':True,'pbrMetallicRoughness':{'baseColorFactor':[float(v) for v in col],'metallicFactor':0.0,'roughnessFactor':.6}}
    if col[3]<1: m['alphaMode']='BLEND'
    gl['materials'].append(m)
    prim={'attributes':{'POSITION':W.add(V[first],34962),'NORMAL':W.add(N[first],34962)},'indices':W.add(inv.ravel().astype('u4'),34963),'material':len(gl['materials'])-1}
    gl['meshes'].append({'name':name,'primitives':[prim]}); gl['nodes'].append({'name':name,'mesh':len(gl['meshes'])-1}); gl['scenes'][0]['nodes'].append(len(gl['nodes'])-1)
  gl['buffers'][0]['byteLength']=len(W.bin)
  js=json.dumps(gl,separators=(',',':')).encode(); js+=b' '*(-len(js)%4); W.bin+=b'\0'*(-len(W.bin)%4); gl_bin=bytes(W.bin)
  open(out,'wb').write(struct.pack('<III',0x46546C67,2,28+len(js)+len(gl_bin))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(gl_bin),0x004E4942)+gl_bin)

if __name__=='__main__' and '--probe' not in sys.argv:
  src='--src' in sys.argv
  groups=build(src)[0]
  out='tools/_f18_check.glb' if src else 'models/f18.glb'
  write(groups,out)
  V={k:np.vstack(v[0]) for k,v in groups.items()}
  for k,v in V.items(): print(k,len(v)//3,v.min(0).round(2),v.max(0).round(2))
  print(out,len(open(out,'rb').read()))
