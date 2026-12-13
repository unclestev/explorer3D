
# Preview stills of a glTF car, with Headlight / Taillight meshes pushed 3.5 cm out the way
# js/game.js loadModel does. Written for the Sketchfab Model Y from tools/prep-model-y-sketchfab.py
# (source: "2021 Tesla Model Y" by tonielpro520, CC BY 4.0; the original download is not in this repo).
# v2 keeps the source normals (paint at full detail) and already includes the white mirror caps,
# so tools/fix-model-y-mirrors.py finds its Paint primitive and refuses to run again.
# Needs headless Blender 4.2, Cycles on the CPU:
#   blender -b --python tools/render-model-y-sketchfab.py -- models/model-y.glb /tmp/modely- front34,side,rear34 900
# Writes <prefix>front34.png, <prefix>side.png, <prefix>rear34.png (and any other named view).
import bpy, sys, math
from mathutils import Vector
argv=sys.argv[sys.argv.index('--')+1:]
src, outpre = argv[0], argv[1]
views = argv[2].split(',') if len(argv)>2 else ['front34','side','rear34']
res = int(argv[3]) if len(argv)>3 else 900
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
sc=bpy.context.scene
for o in bpy.data.objects:
    if o.type=='MESH' and any(m and m.name in ('Headlight','Taillight') for m in o.data.materials):
        cy=sum((o.matrix_world@v.co).y for v in o.data.vertices)/len(o.data.vertices)
        o.location.y += 0.035*(1 if cy>0 else -1)   # same push as game.js loadModel
sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=48; sc.cycles.use_denoising=True
sc.render.resolution_x=res; sc.render.resolution_y=int(res*0.6)
sc.view_settings.view_transform='Standard'
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True
bg=w.node_tree.nodes['Background']; bg.inputs[0].default_value=(0.75,0.82,0.9,1); bg.inputs[1].default_value=1.0
# ground
bpy.ops.mesh.primitive_plane_add(size=40); g=bpy.context.object
gm=bpy.data.materials.new('ground'); gm.use_nodes=True; gm.node_tree.nodes['Principled BSDF'].inputs[0].default_value=(0.35,0.36,0.35,1); g.data.materials.append(gm)
sun=bpy.data.lights.new('sun','SUN'); sun.energy=3.5; so=bpy.data.objects.new('sun',sun); sc.collection.objects.link(so); so.rotation_euler=(math.radians(40),math.radians(15),math.radians(30))
cam=bpy.data.cameras.new('c'); cam.lens=50; co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co
# front is -Y in blender
P={'front34':(-5.2,-6.8,2.2),'side':(-9.5,0,1.4),'rear34':(5.2,6.8,2.4),'front':(0,-9,1.2),'rear':(0,9,1.3),'top':(0,0.01,11),'wheel':(-3.2,-2.6,0.6),'rearclose':(1.2,4.2,1.4),'frontclose':(-1.0,-4.4,1.3),'cpillar':(2.8,2.9,1.7)}
T={'cpillar':(0.7,1.3,1.25),'wheel':(-0.8,-1.48,0.38),'rearclose':(0,2.2,0.95),'frontclose':(0,-2.2,0.75)}
for v in views:
    co.location=Vector(P[v]); tgt=Vector(T.get(v,(0,0,0.75)))
    d=tgt-co.location; co.rotation_euler=d.to_track_quat('-Z','Y').to_euler()
    cam.lens = 70 if v in ('wheel','rearclose','frontclose','cpillar') else 50
    sc.render.filepath=outpre+v+'.png'; bpy.ops.render.render(write_still=True)
