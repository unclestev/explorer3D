
# Prepares the player Model Y (models/model-y.glb) from the Sketchfab download
# "2021 Tesla Model Y" by tonielpro520, licensed under CC BY 4.0:
#   https://sketchfab.com/3d-models/2021-tesla-model-y-59e2ead369984b1a85c800ff6cf6789d
#   https://creativecommons.org/licenses/by/4.0/
# The original download (~30 MB) is not in this repo. This script decimates it, paints it
# Pearl White with dark wheels, removes the Tesla badges, wheel-cap logos and tyre-sidewall
# lettering, and lays the result out the way js/game.js loadModel expects: metres, front +z,
# ground y=0, centred on length, one node per wheel (Wheel_FL/FR/RL/RR) with the wheel centre
# at the node origin, and the Headlight / Taillight meshes built 3.5 cm inward so the game's
# 3.5 cm lamp push puts them back. tools/make-model-y.py is the older generator and does not
# produce the shipped file.
# Rerun with headless Blender 4.2 (numpy comes with Blender):
#   blender -b --python tools/prep-model-y-sketchfab.py -- /path/to/2021_tesla_model_y.glb models/model-y.glb
# Then bump the model's ?v= on the modely entry in js/game.js (CARS).
import bpy, bmesh, math, sys, numpy as np
from mathutils import Vector
_args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
SRC = _args[0] if len(_args) > 0 else '/home/box/Downloads/2021_tesla_model_y.glb'
OUT = _args[1] if len(_args) > 1 else 'models/model-y.glb'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
O=bpy.data.objects
# flatten hierarchy, apply transforms
for o in list(O):
    if o.type=='MESH':
        mw=o.matrix_world.copy(); o.parent=None; o.matrix_world=mw
for o in list(O):
    if o.type!='MESH': bpy.data.objects.remove(o)
for o in O:
    o.data=o.data.copy() if o.data.users>1 else o.data
    o.data.transform(o.matrix_world); o.matrix_world.identity()
# 1. badges: front/rear T logos (only chrome object)
bpy.data.objects.remove(O['Object_2'])
# merge soup vertices
for o in O:
    bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=2e-5); bm.to_mesh(o.data); bm.free()
WX=0.7735; WC={'FL':(1,-1.469,0.3995),'FR':(-1,-1.469,0.3995),'RL':(1,1.4245,0.3995),'RR':(-1,1.4245,0.3995)}
cand=['Object_80','Object_13','Object_21','Object_23','Object_25','Object_6','Object_4','Object_5']+['Object_%d'%i for i in (12,14,17,19,20,22,24,26)]
wparts={k:[] for k in WC}
def sel_none():
    for o in bpy.context.selected_objects: o.select_set(False)
for n in cand:
    o=O[n]
    for k,(sx,wy,wz) in WC.items():
        me=o.data; any_=False
        for p in me.polygons:
            c=p.center; s= (math.copysign(1,c.x)==sx) and abs(abs(c.x)-WX)<0.17 and math.hypot(c.y-wy,c.z-wz)<0.415
            p.select=s; any_|=s
        if not any_: continue
        sel_none(); bpy.context.view_layer.objects.active=o; o.select_set(True)
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_mode(type='FACE'); bpy.ops.object.mode_set(mode='OBJECT')
        for p in me.polygons:
            c=p.center; p.select=(math.copysign(1,c.x)==sx) and abs(abs(c.x)-WX)<0.17 and math.hypot(c.y-wy,c.z-wz)<0.415
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.separate(type='SELECTED'); bpy.ops.object.mode_set(mode='OBJECT')
        new=[x for x in bpy.context.selected_objects if x!=o][0]; new.name='W_'+k+'_'+n; wparts[k].append(new)
    if len(o.data.polygons)==0: bpy.data.objects.remove(o)
# 2. materials
def mk(name,col,met=0.0,rough=0.5,alpha=1.0):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*col,1); b.inputs['Metallic'].default_value=met; b.inputs['Roughness'].default_value=rough
    if alpha<1: b.inputs['Alpha'].default_value=alpha; m.surface_render_method='BLENDED'
    return m
M={'Paint':mk('Paint',(0.72,0.73,0.73),0,0.3),
   'Glass':mk('Glass',(0.01,0.012,0.016),0.5,0.05,0.62),
   'Roof':mk('Roof',(0.01,0.012,0.016),0.5,0.05),
   'Trim':mk('Trim',(0.018,0.018,0.02),0.1,0.55),
   'TrimGloss':mk('TrimGloss',(0.012,0.012,0.014),0.3,0.15),
   'MirrorGlass':mk('MirrorGlass',(0.3,0.31,0.33),0.9,0.1),
   'Headlight':mk('Headlight',(0.55,0.58,0.62),0.3,0.15),
   'LampChrome':mk('LampChrome',(0.45,0.46,0.48),0.9,0.2),
   'LampHousing':mk('LampHousing',(0.02,0.02,0.022),0.3,0.3),
   'Taillight':mk('Taillight',(0.42,0.015,0.015),0.2,0.2),
   'LensRed':mk('LensRed',(0.1,0.0,0.0),0.3,0.05,0.4),
   'InteriorSeat':mk('InteriorSeat',(0.62,0.6,0.55),0,0.6),
   'Rim':mk('Rim',(0.032,0.033,0.037),0.3,0.45),
   'Caliper':mk('Caliper',(0.06,0.06,0.065),0.3,0.5),
   'Disc':mk('Disc',(0.2,0.2,0.21),0.8,0.4)}
# tyre: keep texture, paint out sidewall lettering
tyre=bpy.data.materials['Carro_Pneu']; tyre.name='Tyre'
img=[n.image for n in tyre.node_tree.nodes if n.type=='TEX_IMAGE'][0]
W,H=img.size; px=np.array(img.pixels[:],dtype=np.float32).reshape(H,W,4)
x0,x1=int(W*0.388),int(W*0.618); y0,y1=int(H*0.20),int(H*0.795)   # tread strip (image rows are bottom-up but strip is centred)
base=np.median(px[:H//2,:W//8].reshape(-1,4),axis=0)
mask=np.ones((H,W),bool); mask[y0:y1,x0:x1]=False
px[mask]=base; img.pixels[:]=px.ravel(); img.scale(512,512); img.name='tyre'; img.file_format='JPEG'
MAP={'Carro_Pintura':'Paint','Carro_Vidros2':'Glass','Carro_Plastico_Brilho_1':'Roof','Carro_Plastico':'Trim','Carro_Metal_Preto':'Trim',
     'Carro_Plastico_Brilho':'TrimGloss','Carro_Espelhos':'MirrorGlass','Carro_Metal_Farol':'Headlight','Carro_Metal_Farol_1':'LampChrome',
     'Carro_Metal_Lanterna_Traseira':'LampHousing','Carro_Metal_Vermelho':'Taillight','Carro_Metal_Vermelho_1':'Taillight',
     'Carro_Metal_Vermelho_2':'Taillight','Carro_Metal_Vermelho_3':'Taillight','Carro_Vidro_Vermelho2':'LensRed','Carro_Interno':'InteriorSeat',
     'Carro_Freio':'Caliper','Carro_Freio_Disco':'Disc'}
wheelobjs=set(x.name for v in wparts.values() for x in v)
for o in O:
    for i,s in enumerate(o.material_slots):
        nm=s.material.name
        if nm=='Carro_Metal_Preto' and o.name in wheelobjs: s.material=M['Rim']
        elif nm in MAP: s.material=M[MAP[nm]]
# 3. decimate per object
def dec(o,ratio):
    if len(o.data.polygons)<250: return
    md=o.modifiers.new('d','DECIMATE'); md.ratio=ratio; md.use_collapse_triangulate=True
    bpy.context.view_layer.objects.active=o; bpy.ops.object.modifier_apply(modifier='d')
for o in list(O):
    m=o.material_slots[0].material.name
    if o.name in wheelobjs: r={'Tyre':0.22,'Rim':0.22}.get(m,0.15)
    else: r={'InteriorSeat':1.0,'Paint':0.28,'Glass':0.3,'Taillight':0.2,'Headlight':0.3,'TrimGloss':0.25,'Trim':0.14}.get(m,0.18)
    dec(o,r)
# 4. wheel centre-cap logo: delete the cap faces (with the raised T) and put a plain flat disc there
capobjs=[]
for k,lst in wparts.items():
    sx,wy,wz=WC[k]
    for o in lst:
        if o.material_slots[0].material.name!='Rim': continue
        bm=bmesh.new(); bm.from_mesh(o.data)
        dl=[f for f in bm.faces if all(math.hypot(v.co.y-wy,v.co.z-wz)<0.05 and abs(v.co.x)>0.85 for v in f.verts)]
        bmesh.ops.delete(bm,geom=dl,context='FACES'); bm.to_mesh(o.data); bm.free(); print('CAPDEL',k,o.name,len(dl))
    me=bpy.data.meshes.new('cap'+k); bm=bmesh.new()
    vs=[bm.verts.new((sx*0.8905,wy+0.054*math.cos(a*2*math.pi/32),wz+0.054*math.sin(a*2*math.pi/32))) for a in range(32)]
    f=bm.faces.new(vs if sx<0 else vs[::-1]); bm.to_mesh(me); bm.free()
    co=bpy.data.objects.new('W_'+k+'_cap',me); bpy.context.scene.collection.objects.link(co); me.materials.append(M['Rim']); wparts[k].append(co)
# 5. join: wheels
def join(objs,name):
    sel_none(); objs=[o for o in objs if o.name in O]
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active=objs[0]
    if len(objs)>1: bpy.ops.object.join()
    o=bpy.context.view_layer.objects.active; o.name=name; o.data.name=name; return o
SX,SY,SZ=1.921/1.872,4.751/4.7638,1.624/1.6546
SW=(SY+SZ)/2
wheels={}
for k,lst in wparts.items():
    sx,wy,wz=WC[k]; o=join(lst,'Wheel_'+k)
    o.data.transform(__import__('mathutils').Matrix.Translation((-sx*WX,-wy,-wz)))
    o.data.transform(__import__('mathutils').Matrix.Scale(SW,4))
    o.location=(sx*WX*SX,wy*SY,wz*SZ); wheels[k]=o
# body groups by material
groups={}
for o in list(O):
    if o.name.startswith('Wheel_'): continue
    groups.setdefault(o.material_slots[0].material.name,[]).append(o)
NAMES={'Paint':'Body','Glass':'Glasshouse','Roof':'Roof','Trim':'Trim','TrimGloss':'TrimGloss','MirrorGlass':'MirrorGlass','Headlight':'Headlights',
       'LampChrome':'LampChrome','LampHousing':'LampHousings','Taillight':'Taillights','LensRed':'TaillightLenses_','InteriorSeat':'Cabin','Caliper':'Calipers','Disc':'Discs'}
body=[]
for m,lst in groups.items():
    o=join(lst,NAMES.get(m,m).replace('TaillightLenses_','RearLenses'))
    o.data.transform(__import__('mathutils').Matrix.Diagonal((SX,SY,SZ,1)))
    if m=='Headlight': o.data.transform(__import__('mathutils').Matrix.Translation((0,0.035,0)))
    if m=='Taillight': o.data.transform(__import__('mathutils').Matrix.Translation((0,-0.035,0)))
    body.append(o)
for o in O:
    sel_none(); o.select_set(True); bpy.context.view_layer.objects.active=o
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40))
    for md in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=md.name)
for o in O:
    if o.type=='MESH' and not any(s.material and s.material.name=='Tyre' for s in o.material_slots):
        while o.data.uv_layers: o.data.uv_layers.remove(o.data.uv_layers[0])
    for a in [a.name for a in o.data.color_attributes]: o.data.color_attributes.remove(o.data.color_attributes[a])
root=bpy.data.objects.new('Tesla_Model_Y_2021_tonielpro520',None); bpy.context.scene.collection.objects.link(root)
for o in list(O):
    if o is not root: o.parent=root
tot=0
for o in O:
    if o.type=='MESH':
        t=sum(len(p.vertices)-2 for p in o.data.polygons); tot+=t
        print('OUT',o.name,t,[s.material.name for s in o.material_slots],tuple(round(x,3) for x in o.location))
print('TOTAL',tot)
bpy.ops.export_scene.gltf(filepath=OUT,export_format='GLB',export_yup=True,export_apply=True,export_image_format='JPEG',export_jpeg_quality=85,
    export_draco_mesh_compression_enable=False,export_cameras=False,export_lights=False,export_extras=False,export_tangents=False,export_animations=False)
