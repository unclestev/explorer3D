# Prepares the player Model Y (models/model-y.glb) from the Sketchfab download
# "2021 Tesla Model Y" by tonielpro520, licensed under CC BY 4.0:
#   https://sketchfab.com/3d-models/2021-tesla-model-y-59e2ead369984b1a85c800ff6cf6789d
#   https://creativecommons.org/licenses/by/4.0/
# The original download (~30 MB) is not in this repo.
#
# v2 (2026-12-13). The source meshes are triangle soup with custom split normals. v1 welded,
# separated and decimated them (paint at 0.28), then rebuilt normals from the reduced geometry,
# which dented the panels along door seams. v2 reads the real normals before welding and writes
# them back, keeps paint at full detail (PAINT_RATIO 1.0), and transfers the source normals onto
# the decimated Trim and TrimGloss (no shade-smooth on those body meshes). Tesla badges, wheel-cap
# logos and tyre-sidewall lettering are still removed, and the tiny embossed T on both fender
# repeater housings is flattened.
# The white mirror caps are included here: the same triangles tools/fix-model-y-mirrors.py moves
# from TrimGloss into Paint (section 4b below). That script finds the second Paint primitive and
# refuses to run again, so leave it in the repo. The interior is split into InteriorSeat,
# InteriorDash, InteriorSteering and a 12-triangle InteriorScreen. Those names avoid glass, trim,
# head, tail, paint and photo so js/game.js and js/enh/vehicles.js do not reclassify them.
# Layout for js/game.js loadModel: metres, front +z, ground y=0, length centred, one node per
# wheel (Wheel_FL/FR/RL/RR) with the wheel centre at the node origin, and the Headlight / Taillight
# meshes 3.5 cm inward so the game's lamp push puts them back. The body stays one Paint material
# (object Body) so splitFrunk can lift the hood. tools/make-model-y.py is the older generator and
# does not produce the shipped file.
# Rerun with headless Blender 4.2 (numpy comes with Blender):
#   blender -b --python tools/prep-model-y-sketchfab.py -- /path/to/2021_tesla_model_y.glb models/model-y.glb
# Optional environment overrides: PAINT_RATIO (default 1.0), TRIM_RATIO (0.25), GLOSS_RATIO (0.35).
# Then bump the model's ?v= on the modely entry in js/game.js (CARS).
import bpy, bmesh, math, sys, os, numpy as np
from mathutils import Vector
_args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
SRC = _args[0] if len(_args) > 0 else '/home/box/Downloads/2021_tesla_model_y.glb'
OUT = _args[1] if len(_args) > 1 else os.environ.get('OUT', 'models/model-y.glb')
PAINT_R=float(os.environ.get('PAINT_RATIO','1.0')); TRIM_R=float(os.environ.get('TRIM_RATIO','0.25')); GLOSS_R=float(os.environ.get('GLOSS_RATIO','0.35'))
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
# 0b. Tesla "T" embossed on both fender repeater housings (Object_75 = driver side +x, Object_67 = -x; found in the source by ray casts / clay renders,
# about 2.6 x 2.5 cm, relief well under a millimetre, centred y -1.111, z 0.876). Flatten that patch onto a robust plane fit of its own surface.
import numpy as _np
for _n,_sx in (('Object_75',1),('Object_67',-1)):
    _me=O[_n].data; _co=_np.empty(len(_me.vertices)*3); _me.vertices.foreach_get('co',_co); _co=_co.reshape(-1,3)
    _r=_np.sqrt(((_co[:,1]+1.111)/0.0185)**2+((_co[:,2]-0.8755)/0.0195)**2); _in=(_r<=1.0)&(_sx*_co[:,0]>0.8)
    _ring=(_r>1.0)&(_r<1.45)&(_sx*_co[:,0]>0.8); _fit=_in|_ring
    _A=_np.c_[_np.ones(len(_co)),_co[:,1],_co[:,2]]; _m=_fit.copy()
    for _i in range(8):
        _c=_np.linalg.lstsq(_A[_m],_co[_m,0],rcond=None)[0]; _res=_co[:,0]-_A@_c; _m=_fit&(_np.abs(_res)<max(0.0002,2*_np.std(_res[_m])))
    print('LOGO',_n,'verts in patch',int(_in.sum()),'max relief mm',round(float(_np.abs(_res[_in]).max())*1000,2),'plane',_c.round(4))
    _co[_in,0]=_A[_in]@_c; _me.vertices.foreach_set('co',_co.ravel()); _me.update()
# 1. badges: front/rear T logos (only chrome object)
bpy.data.objects.remove(O['Object_2'])
# merge soup vertices
# NOTE (root cause of the v1 dents): Blender 4.x stores custom normals encoded relative to each corner's automatic normal, so any topology change
# (weld, separate, decimate) silently re-interprets them and garbles the shading. So: read the real normal vectors first, weld, write them back.
print('SRC custom normals:',sum(1 for o in O if o.data.has_custom_normals),'of',len(O))
for o in O:
    me=o.data; n0=[tuple(c.vector) for c in me.corner_normals]
    bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=2e-5); bm.to_mesh(me); bm.free()
    if len(me.loops)==len(n0): me.normals_split_custom_set(n0)
    else: print('WELD changed loop count, normals not restored',o.name,len(n0),len(me.loops))
REFME={o.name:o.data.copy() for o in O if o.type=='MESH'}
print('SRC custom normals:',sum(1 for o in O if o.data.has_custom_normals),'of',len(O))
def sel_none():
    for o in bpy.context.selected_objects: o.select_set(False)
# 1b. fender-repeater housings (Object_67 / Object_75, Carro_Plastico_Brilho): the source has a Tesla "T" embossed there by custom normals
# (the geometry is flat). Drop the custom normals on these two and shade by angle so the logo's shading disappears; the reference mesh used
# for the later normal transfer is refreshed from the cleaned mesh.
for n in ('Object_67','Object_75'):
    o=O[n]; sel_none(); o.select_set(True); bpy.context.view_layer.objects.active=o
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.customdata_custom_splitnormals_clear(); bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(35)); REFME[n]=o.data.copy(); print('REPEATER normals cleaned',n,o.data.has_custom_normals)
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
   'InteriorDash':mk('InteriorDash',(0.012,0.012,0.014),0.0,0.55),'InteriorSteering':mk('InteriorSteering',(0.006,0.006,0.007),0.0,0.45),'InteriorScreen':mk('InteriorScreen',(0.003,0.003,0.004),0.2,0.08),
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
def xfer_normals(o,refme):
    ro=bpy.data.objects.new('REFTMP',refme); bpy.context.scene.collection.objects.link(ro)
    md=o.modifiers.new('dt','DATA_TRANSFER'); md.object=ro; md.use_loop_data=True; md.data_types_loops={'CUSTOM_NORMAL'}; md.loop_mapping='POLYINTERP_NEAREST'
    bpy.context.view_layer.objects.active=o; bpy.ops.object.modifier_apply(modifier='dt')
    bpy.data.objects.remove(ro)
def dec(o,ratio):
    if len(o.data.polygons)<250 or ratio>=1.0: return
    md=o.modifiers.new('d','DECIMATE'); md.ratio=ratio; md.use_collapse_triangulate=True
    bpy.context.view_layer.objects.active=o; bpy.ops.object.modifier_apply(modifier='d')
    if o.name in REFME: xfer_normals(o,REFME[o.name])
for o in list(O):
    m=o.material_slots[0].material.name
    if o.name in wheelobjs: r={'Tyre':0.22,'Rim':0.22}.get(m,0.15)
    else: r={'InteriorSeat':1.0,'Paint':PAINT_R,'Glass':0.3,'Taillight':0.2,'Headlight':0.3,'TrimGloss':GLOSS_R,'Trim':TRIM_R}.get(m,0.18)
    dec(o,r)
# 3b. interior: Object_7 ('Carro_Interno', ~2k tris, 29 welded parts). Split by part: seats / dash+console+floor / steering wheel.
def split_interior(o):
    mdash,msteer=M['InteriorDash'],M['InteriorSteering']; o.data.materials.append(mdash); o.data.materials.append(msteer); o.data.materials.append(M['InteriorScreen'])
    bm=bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table(); seen=set(); n=[0,0,0]
    for f in bm.faces:
        if f.index in seen: continue
        st=[f]; seen.add(f.index); g=[]
        while st:
            a=st.pop(); g.append(a)
            for e in a.edges:
                for h in e.link_faces:
                    if h.index not in seen: seen.add(h.index); st.append(h)
        vs=[v.co for a in g for v in a.verts]; mn=[min(v[i] for v in vs) for i in range(3)]; mx=[max(v[i] for v in vs) for i in range(3)]
        t=sum(len(a.verts)-2 for a in g); xc=(mn[0]+mx[0])/2
        if mx[1]<-0.28 and mn[2]>0.9 and t<200 and 0.15<xc<0.6: mi=2                       # steering wheel rim, hub, spoke bits
        elif mn[1]>=0.09: mi=0                                                            # rear bench, front seat backs, headrests
        elif mn[1]>-0.4 and mx[2]<=0.9 and t<100 and abs(xc)>0.1: mi=0                    # front seat cushions / bolsters
        else: mi=1                                                                        # dash, console, floor / headliner sheet, column
        for a in g: a.material_index=mi
        n[mi]+=t
    # centre touchscreen (the source dash has none): a thin black slab standing out of the dash top at x=0, tilted 8 deg toward the driver
    # like the real car's tablet (source frame, metres; dash top there is z ~1.13-1.17, measured by ray casts, scripts/dash_profile.py)
    import math as _m
    a=_m.radians(8); vy,vz=-_m.sin(a),_m.cos(a); ny,nz=_m.cos(a),_m.sin(a)     # up-the-screen and out-of-the-screen unit vectors (y, z)
    cy,cz=-0.56,1.19; W,H,T=0.335,0.205,0.012
    ctr=(0.0,cy,cz)
    vs=[]
    for sx in (-1,1):
        for sv in (-1,1):
            for st in (-1,1):
                vs.append(bm.verts.new((ctr[0]+sx*W/2, ctr[1]+sv*H/2*vy+st*T/2*ny, ctr[2]+sv*H/2*vz+st*T/2*nz)))
    def quad(i,j,k,l):
        try: f=bm.faces.new([vs[i],vs[j],vs[k],vs[l]]); f.material_index=3; f.smooth=False
        except ValueError: pass
    quad(0,1,3,2); quad(4,6,7,5); quad(0,4,5,1); quad(2,3,7,6); quad(0,2,6,4); quad(1,5,7,3)
    bmesh.ops.recalc_face_normals(bm,faces=[f for f in bm.faces if f.material_index==3])
    bm.to_mesh(o.data); bm.free(); print('INTERIOR tris seat/dash/steer',n)
for o in list(O):
    if o.name=='Object_7': split_interior(o)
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
# 4b. mirror housings: white rim round the glass (Steven's fix-model-y-mirrors.py rule, applied at build time: TrimGloss -> Paint)
for o in O:
    if o.name=='TrimGloss':
        o.data.materials.append(M['Paint']); k=0
        for p in o.data.polygons:
            c=p.center; gx,gy,gz=c.x,c.z,-c.y        # blender (x, y, z) -> glTF (x, y=z, z=-y)
            box=abs(gx)>.74 and 1.06<gy<1.22 and .55<gz<.95
            if box and abs(gx)>.86 and gy>1.105: p.material_index=1; k+=1
        print('MIRROR housing polys -> Paint',k)
for o in O:
    sel_none(); o.select_set(True); bpy.context.view_layer.objects.active=o
    if o.name=='Cabin':       # 2k-tri block-in: source normals leave it faceted; smooth by angle instead
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.customdata_custom_splitnormals_clear(); bpy.ops.object.mode_set(mode='OBJECT')
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(50)); print('CABIN normals recomputed; custom:',o.data.has_custom_normals)
    elif o.name.startswith('Wheel_') or not o.data.has_custom_normals:
        bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40))
    else:
        o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons)); print('KEEP custom normals',o.name)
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
