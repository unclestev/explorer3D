#!/usr/bin/env python3
"""The three-row SUV (an original design, drawn in code in tools/three-row-suv.html) as models/three-row-suv.glb.
   python3 tools/make-three-row.py        (needs numpy and playwright with a Chrome or Chromium; CHROME=path if it isn't found)
Nodes: Body, Wheel_FL/FR/RL/RR, Door_fl/fr/rl/rr (origin at the hinge), Gate (origin at the roof hinge) and under it the
buttons Btn_out (above the plate), Btn_close and Btn_lock (in the lid). js/enh/threerow.js moves them."""
import json, os, struct, base64
import numpy as np
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHROME = os.environ.get('CHROME') or next((p for p in ('/usr/bin/google-chrome', '/usr/bin/chromium') if os.path.exists(p)), None)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-sandbox'])
    g = b.new_page(); g.add_init_script('self.HOLD=1;self.KEEP=1')
    g.goto('file://' + os.path.join(ROOT, 'tools', 'three-row-suv.html'))
    grab = """()=>suv.groups.filter(g=>g.name).map(g=>{const
      f=new Float32Array(g.v.length+g.g.length);f.set(g.v);f.set(g.g,g.v.length);const u=new Uint8Array(f.buffer);let s='';
      for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return{name:g.name,o:g.o,d:btoa(s)}})"""
    groups = g.evaluate(grab)
    png = base64.b64decode(g.evaluate("suv.tc.toDataURL('image/png')").split(',')[1])
    b.close()

out = bytearray(); views = []; accs = []; mats = []; matix = {}; meshes = []; nodes = []
def view(raw, target=None, stride=None):
    while len(out) % 4: out.append(0)
    v = {'buffer': 0, 'byteOffset': len(out), 'byteLength': len(raw)}
    if target: v['target'] = target
    if stride: v['byteStride'] = stride
    out.extend(raw); views.append(v); return len(views) - 1

def material(k, c, s):
    """name and finish for a kind + colour; the names decide how the game lights a part (game.js loadModel, make-traffic.py)"""
    lin = [round(float(x), 4) for x in c]; r, g_, b_ = lin
    red = r > 4 * max(g_, .001) and r > .2
    if k == 0: n, m, ro = 'Paint', .55, .34
    elif k == 5: n, m, ro = ('Privacy' if r < .006 else 'Glass'), .1, .06
    elif k == 6: n, m, ro = 'Headlight', .1, .2
    elif k == 4: n, m, ro = 'Screen', 0, .4
    elif k == 3 and red: n, m, ro = 'Taillight', .1, .25
    elif k == 3: n, m, ro = 'Lamp', 0, .5
    elif k == 1: n, m, ro = 'Cabin_%02x%02x%02x' % tuple(int(255 * x ** (1 / 2.2)) for x in lin), (.7 if s > .6 else 0), .8 - .4 * s
    else: n, m, ro = 'Dark_%02x%02x%02x' % tuple(int(255 * x ** (1 / 2.2)) for x in lin), (.85 if s >= .85 and r > .3 else .35 if s >= .7 else 0), .85 - .6 * s
    if n in matix: return matix[n]
    q = {'name': n, 'doubleSided': True, 'pbrMetallicRoughness': {'baseColorFactor': lin + [1], 'metallicFactor': m, 'roughnessFactor': round(ro, 3)}}
    if k == 5:
        q['alphaMode'] = 'BLEND'; q['pbrMetallicRoughness']['baseColorFactor'] = ([.012, .015, .018, .8] if n == 'Privacy' else [.03, .04, .045, .4])
    if k == 4:
        q['pbrMetallicRoughness']['baseColorFactor'] = [1, 1, 1, 1]; q['pbrMetallicRoughness']['baseColorTexture'] = {'index': 0}
        q['emissiveTexture'] = {'index': 0}; q['emissiveFactor'] = [.45, .45, .45]
    if k == 3 and n == 'Lamp': q['emissiveFactor'] = [.6, .6, .55]
    mats.append(q); matix[n] = len(mats) - 1; return matix[n]

tris = 0; by = {}
for q in groups: by.setdefault(q['name'], []).append(q)
for name, parts in by.items():
    V = np.concatenate([np.frombuffer(base64.b64decode(q['d']), '<f4').reshape(-1, 3, 13) for q in parts]).astype('f8')
    P = V[:, :, :3]; N = V[:, :, 3:6]
    face = np.cross(P[:, 1] - P[:, 0], P[:, 2] - P[:, 0]); keep = (face ** 2).sum(1) > 1e-16
    V, face, N = V[keep], face[keep], N[keep]
    turn = (face * N.sum(1)).sum(1) < 0; V[turn] = V[turn][:, [0, 2, 1]]                  # winding follows the normals
    key = np.round(np.c_[V[:, 0, 9], V[:, 0, 6:9] * 2000, np.round(V[:, 0, 10], 1)], 1)
    groups_, ix = np.unique(key, axis=0, return_inverse=True); ix = ix.ravel(); prims = {}
    for i, k in enumerate(groups_):
        sel = V[ix == i]; prims.setdefault(material(int(k[0]), sel[0, 0, 6:9], sel[0, 0, 10]), []).append(sel)
    pl = []
    for m, sel in prims.items():
        v = np.concatenate(sel).reshape(-1, 13); tex = mats[m]['name'] == 'Screen'
        pos = v[:, :3].astype('<f4'); nor = np.clip(np.round(v[:, 3:6] * 127), -127, 127).astype('i1'); uv = v[:, 11:13].astype('<f4')
        w = np.c_[np.round(pos, 5), nor, uv if tex else uv * 0]; _, first, inv = np.unique(w, axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
        pos, nor, uv = pos[first], nor[first], uv[first]; tris += len(inv) // 3
        def add(raw, ct, n, typ, tgt, stride=None, **kw):
            accs.append({'bufferView': view(raw, tgt, stride), 'componentType': ct, 'count': n, 'type': typ, **kw}); return len(accs) - 1
        at = {'POSITION': add(pos.tobytes(), 5126, len(pos), 'VEC3', 34962, min=pos.min(0).tolist(), max=pos.max(0).tolist()),
              'NORMAL': add(np.c_[nor, np.zeros(len(nor), 'i1')].astype('i1').tobytes(), 5120, len(nor), 'VEC3', 34962, 4, normalized=True)}
        if tex: at['TEXCOORD_0'] = add(uv.tobytes(), 5126, len(uv), 'VEC2', 34962)
        big = len(pos) > 65535
        pl.append({'attributes': at, 'indices': add(inv.astype('<u4' if big else '<u2').tobytes(), 5125 if big else 5123, len(inv), 'SCALAR', 34963), 'material': m})
    meshes.append({'name': name, 'primitives': pl}); nodes.append({'name': name, 'mesh': len(meshes) - 1, 'translation': parts[0]['o']})
at = {n['name']: i for i, n in enumerate(nodes)}; kids = [at[n] for n in ('Btn_out', 'Btn_close', 'Btn_lock')]
for i in kids: del nodes[i]['translation']                                                 # they share the lid's hinge
nodes[at['Gate']]['children'] = kids
img = view(png)
while len(out) % 4: out.append(0)
j = {'asset': {'version': '2.0', 'generator': 'tools/make-three-row.py'}, 'scene': 0, 'scenes': [{'nodes': [i for i in range(len(nodes)) if i not in kids]}],
     'nodes': nodes, 'meshes': meshes, 'materials': mats, 'accessors': accs, 'bufferViews': views, 'buffers': [{'byteLength': len(out)}],
     'images': [{'bufferView': img, 'mimeType': 'image/png'}], 'samplers': [{'magFilter': 9729, 'minFilter': 9987}], 'textures': [{'source': 0, 'sampler': 0}],
     'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization']}
js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
f = os.path.join(ROOT, 'models', 'three-row-suv.glb')
open(f, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(out)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(out), 0x004E4942) + bytes(out))
print(f, os.path.getsize(f) // 1024, 'KB', tris, 'triangles', [m['name'] for m in mats], [n['name'] for n in nodes])
