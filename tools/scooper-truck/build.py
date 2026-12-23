#!/usr/bin/env python3
"""Builds models/garbagetruck.glb (the Scooper garbage truck) and models/garbagecart.glb (its curb cart).
The shapes are the owner's own: the truck and cart code from his "Garbage truck route" game (p1-p4.js), run in a headless
browser, which hands back the triangles and the picture atlas; this script lays them out for Yorkville Driver
(front +z, metres, origin mid-wheelbase, Wheel_* nodes) and writes the .glb files.  usage: build.py [outdir]  (needs playwright)"""
import json, base64, struct, sys, os, numpy as np
from playwright.sync_api import sync_playwright
here = os.path.dirname(os.path.abspath(__file__)); out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(here, '..', '..', 'models')
src = ''.join(open(os.path.join(here, f'p{i}.js')).read() + '\n' for i in (1, 2, 3, 4))
with sync_playwright() as p:
    b = p.chromium.launch(args=['--no-sandbox']); pg = b.new_page(); pg.set_content('<body></body>'); pg.add_script_tag(content='{' + src + '}')
    R = pg.evaluate('window.RESULT'); b.close()
SHIFT = 1.15                                           # put the origin mid-wheelbase (artifact x -> game z)
MAT = {  # artifact material -> (name, colour factor, metallic, roughness); every one multiplies the vertex colours and the atlas picture
 'flat': ('Flat', 0, 1.0), 'paint': ('Body', 0, .5), 'worn': ('Worn', 0, .7), 'claw': ('Claw', 0, .6), 'plastic': ('Plastic', 0, .8),
 'chrome': ('Chrome', .9, .15), 'pic': ('Print', 0, .9), 'glassy': ('Headlight', .3, .1)}
K = 2.4                                                # the game lit it ~2.9 x and tone-mapped it; ours is lit once, so the colours get the same lift
def aces(x): x = x * K; return np.clip((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0, 1)
def vert(b64, off=(0, 0, 0), tint=None, ident=False):
    a = np.frombuffer(base64.b64decode(b64), '<f4').reshape(-1, 11).copy()
    P, N = a[:, 0:3].copy(), a[:, 3:6].copy()
    f = lambda v: np.stack([-v[:, 2], v[:, 1], v[:, 0]], 1)    # artifact (x forward, z right) -> game (z forward, x left)
    if not ident: P = f(P); N = f(N); P[:, 2] -= off[2]
    T = P.reshape(-1, 3, 3); gn = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]).repeat(3, 0)   # the winding's own normal: a smooth normal that points the other way (the game flips these toward the eye) is turned round
    N = np.where(((N * gn).sum(1) < 0)[:, None], -N, N)
    C = a[:, 6:9].copy()
    if tint is not None: w = (C > .99).all(1); C[w] = np.array(tint, 'f4')   # the white plastic takes the paint colour; the dark and printed parts stay
    return P.astype('<f4'), N.astype('<f4'), aces(C).astype('<f4'), a[:, 9:11].astype('<f4')
class G:
    def __init__(s):
        s.J = dict(asset=dict(version='2.0', generator='explorer3d tools/scooper-truck/build.py'), scene=0, scenes=[dict(nodes=[0])], nodes=[dict(name='Root', children=[])],
                   meshes=[], accessors=[], bufferViews=[], buffers=[], materials=[], samplers=[dict(magFilter=9729, minFilter=9987, wrapS=33071, wrapT=33071)], textures=[dict(sampler=0, source=0)], images=[])
        s.B = bytearray(); s.mi = {}
    def add(s, arr, ct, typ, tg=34962):
        while len(s.B) % 4: s.B.append(0)
        o = len(s.B); d = arr.tobytes(); s.B += d
        s.J['bufferViews'].append(dict(buffer=0, byteOffset=o, byteLength=len(d), target=tg))
        a = dict(bufferView=len(s.J['bufferViews']) - 1, componentType=ct, count=len(arr), type=typ)
        if typ == 'VEC3' and arr.shape[1] == 3 and ct == 5126: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
        s.J['accessors'].append(a); return len(s.J['accessors']) - 1
    def png(s, data):
        while len(s.B) % 4: s.B.append(0)
        o = len(s.B); s.B += data; s.J['bufferViews'].append(dict(buffer=0, byteOffset=o, byteLength=len(data)))
        s.J['images'].append(dict(bufferView=len(s.J['bufferViews']) - 1, mimeType='image/png'))
    def mat(s, key):
        if key in s.mi: return s.mi[key]
        if key == 'Glass': m = dict(name='Glass', pbrMetallicRoughness=dict(baseColorFactor=[.35, .45, .5, .22], metallicFactor=.3, roughnessFactor=.05), alphaMode='BLEND', doubleSided=True)
        else:
            n, me, ro = MAT[key]
            m = dict(name=n, pbrMetallicRoughness=dict(baseColorTexture=dict(index=0), baseColorFactor=[1, 1, 1, 1], metallicFactor=me, roughnessFactor=ro), doubleSided=True)
        s.J['materials'].append(m); s.mi[key] = len(s.J['materials']) - 1; return s.mi[key]
    def mesh(s, name, parts, translation=None, matrix=None):
        prims = []
        for key, (P, N, C, UV) in parts.items():
            rows = np.concatenate([P, N, C, UV], 1)                       # share identical vertices (the smooth round parts), the rest stay as they are
            u, inv = np.unique(rows, axis=0, return_inverse=True); inv = inv.reshape(-1).astype('<u4')
            P, N, C, UV = (np.ascontiguousarray(u[:, a:b]) for a, b in ((0, 3), (3, 6), (6, 9), (9, 11)))
            C16 = np.zeros((len(C), 4), '<u2'); C16[:, :3] = np.clip(C * 65535 + .5, 0, 65535); C16[:, 3] = 65535       # colours and picture coordinates as 16-bit
            UV16 = np.clip(UV * 65535 + .5, 0, 65535).astype('<u2')
            ia = s.add(inv, 5125, 'SCALAR', 34963); ca = s.add(C16, 5123, 'VEC4'); ua = s.add(UV16, 5123, 'VEC2')
            s.J['accessors'][ca]['normalized'] = True; s.J['accessors'][ua]['normalized'] = True
            prims.append(dict(attributes=dict(POSITION=s.add(P.astype('<f4'), 5126, 'VEC3'), NORMAL=s.add(N.astype('<f4'), 5126, 'VEC3'), COLOR_0=ca, TEXCOORD_0=ua), indices=ia, material=s.mat(key)))
        s.J['meshes'].append(dict(name=name, primitives=prims)); nd = dict(name=name, mesh=len(s.J['meshes']) - 1)
        if translation: nd['translation'] = [float(v) for v in translation]
        if matrix is not None: nd['matrix'] = [float(v) for v in matrix]
        s.J['nodes'].append(nd); s.J['nodes'][0]['children'].append(len(s.J['nodes']) - 1)
    def write(s, path):
        while len(s.B) % 4: s.B.append(0)
        s.J['buffers'] = [dict(byteLength=len(s.B))]; js = json.dumps(s.J, separators=(',', ':')).encode()
        while len(js) % 4: js += b' '
        with open(path, 'wb') as f:
            f.write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(s.B))); f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js); f.write(struct.pack('<II', len(s.B), 0x004E4942)); f.write(bytes(s.B))
        print(path, len(s.B) // 1024, 'KB')
import io; from PIL import Image
_im = np.array(Image.open(io.BytesIO(base64.b64decode(R['atlas'].split(',', 1)[1]))).convert('RGBA')).astype('f4') / 255
_lin = np.where(_im[..., :3] <= .04045, _im[..., :3] / 12.92, ((_im[..., :3] + .055) / 1.055) ** 2.4)
_lin = np.clip(aces(_lin) / aces(np.float32(1)), 0, 1); _srgb = np.where(_lin <= .0031308, _lin * 12.92, 1.055 * _lin ** (1 / 2.4) - .055)
_buf = io.BytesIO(); Image.fromarray((np.dstack([_srgb, _im[..., 3]]) * 255 + .5).astype('u1'), 'RGBA').save(_buf, 'PNG'); atlas = _buf.getvalue()
def shifted(parts):   # move the artifact's origin: game z = artifact x - SHIFT
    return {k: (P + np.array([0, 0, -SHIFT], '<f4'), N, C, UV) for k, (P, N, C, UV) in parts.items()}
g = G(); g.png(atlas)
g.mesh('Truck', shifted({k: vert(v) for k, v in R['truck'].items()}))
g.mesh('Windows', shifted({'Glass': vert(R['glass']['glassy'])}))
_S = np.array([[0, 0, -1, 0], [0, 1, 0, 0], [1, 0, 0, -SHIFT], [0, 0, 0, 1]], float)    # artifact point -> game point
def game_matrix(m):   # a matrix in the artifact's frame (column-major) -> the same move in the game's frame (column-major)
    M = np.array(m, float).reshape(4, 4).T
    Rinv = np.eye(4); Rinv[:3, :3] = _S[:3, :3].T      # these meshes hold rotated but NOT shifted vertices (q = R p), so the node is S M R^-1: world = R M p + shift
    return (_S @ M @ Rinv).T.flatten()
for name, nm in (('arms', 'Arms'), ('bucket', 'Bucket'), ('ramL', 'RamL'), ('ramR', 'RamR'), ('plate', 'ClawPlate'), ('fingerL', 'FingerL'), ('fingerR', 'FingerR'),
                 ('bandL', 'BandL'), ('bandR', 'BandR'), ('rail', 'ClawRail'), ('rod', 'ClawRod'), ('mast', 'ClawMast'), ('armM', 'ClawArm')):
    pt = R['parts'][name]
    g.mesh(nm, {k: vert(v) for k, v in pt['d'].items()}, matrix=game_matrix(pt['m']))
for name, ax, az in R['wheels']:
    g.mesh(name, {k: vert(v) for k, v in R['wheel'].items()}, translation=(-az, .5, ax - SHIFT))
g.write(os.path.join(out, 'garbagetruck.glb'))
def lin(h): return [(int(h[i:i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5)]
for name, lid in (('garbagecart.glb', '#1b1c1e'), ('garbagecart-y.glb', '#e6d594')):   # the cart as in his game (back, with the wheels, = +z); green body, black or cream lid
    c = G(); c.png(atlas)
    body = vert(R['can']['body']['plastic'], tint=lin('#1d4a30'), ident=True); lidv = vert(R['can']['lid']['plastic'], tint=lin(lid), ident=True)
    c.mesh('Cart', {'plastic': body})
    c.mesh('Lid', {'plastic': lidv}, translation=(0, 1.045, .33))      # hinged at the back edge: js/enh/garbage.js and carts.js turn it about x
    for k in ('flat', 'pic'):
        if k in R['can']['body']: c.mesh('Cart_' + k, {k: vert(R['can']['body'][k], ident=True)})
    c.write(os.path.join(out, name))
