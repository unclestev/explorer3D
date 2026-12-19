#!/usr/bin/env python3
"""Builds models/raptor-cabin.glb, the F-150 Raptor R's view from the seat, with the artwork of the download kept
(button symbols, gear letters, red stitching, speaker mesh, carbon weave) and no triangles thrown away.

  python3 tools/make-raptor-cabin.py path/to/unzipped/scene.gltf models/raptor-cabin.glb

Source: "2024 Ford F-150 Raptor R" by VTX, CC BY-NC-SA 4.0 (the built file is a modified copy under the same licence).
Same place and size as models/raptor.glb (tools/make-fords.py). Badges and maker's lettering are painted out of the
pictures; the near-black is lifted a little so the shapes can be seen. Needs numpy, scipy and Pillow."""
import io, json, os, struct, sys
import numpy as np
from PIL import Image
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

SRC, OUT = sys.argv[1], sys.argv[2]
g = json.load(open(SRC)); DIR = os.path.dirname(SRC)
BIN = open(os.path.join(DIR, g['buffers'][0]['uri']), 'rb').read()
CT = {5126: '<f4', 5123: '<u2', 5125: '<u4', 5121: 'u1'}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}

def acc(i):
    a = g['accessors'][i]; bv = g['bufferViews'][a['bufferView']]; dt = np.dtype(CT[a['componentType']]); n = NC[a['type']]
    off = bv.get('byteOffset', 0) + a.get('byteOffset', 0); stride = bv.get('byteStride', 0) or n * dt.itemsize
    b = np.frombuffer(BIN, np.uint8, (a['count'] - 1) * stride + n * dt.itemsize, off)
    ix = (np.arange(a['count'])[:, None] * stride + np.arange(n * dt.itemsize)).ravel()
    return np.frombuffer(b[ix].tobytes(), dt).reshape(a['count'], n)

def local(nd):
    if 'matrix' in nd: return np.array(nd['matrix'], float).reshape(4, 4).T
    M = np.eye(4); x, y, z, w = nd.get('rotation', [0, 0, 0, 1])
    R = np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
    M[:3, :3] = R * np.array(nd.get('scale', [1, 1, 1])); M[:3, 3] = nd.get('translation', [0, 0, 0]); return M

parts = {}                                   # material name -> [P, N, UV, I]
def walk(i, T):
    nd = g['nodes'][i]; M = T @ local(nd)
    if 'mesh' in nd:
        for p in g['meshes'][nd['mesh']]['primitives']:
            at = p['attributes']; P = acc(at['POSITION']).astype(float) @ M[:3, :3].T + M[:3, 3]
            N = acc(at['NORMAL']).astype(float) @ np.linalg.inv(M[:3, :3]); N /= np.maximum(np.linalg.norm(N, axis=1)[:, None], 1e-9)
            UV = acc(at['TEXCOORD_0']).astype(float) if 'TEXCOORD_0' in at else np.zeros((len(P), 2))
            I = acc(p['indices']).ravel().astype(np.int64).reshape(-1, 3)
            if np.linalg.det(M[:3, :3]) < 0: I = I[:, ::-1]
            parts.setdefault(g['materials'][p['material']]['name'], []).append((P, N, UV, I))
    for c in nd.get('children', []): walk(c, M)
for r in g['scenes'][0]['nodes']: walk(r, np.eye(4))

def join(lst):
    off, out = 0, [[], [], [], []]
    for P, N, UV, I in lst:
        for o, v in zip(out, (P, N, UV, I + off)): o.append(v)
        off += len(P)
    return [np.vstack(v) for v in out]
mats = {m['name']: m for m in g['materials']}
parts = {k: join(v) for k, v in parts.items()}

# the same scale and place as the outside model
allP = np.vstack([v[0] for v in parts.values()]); lo, hi = allP.min(0), allP.max(0)
SCALE = 5.91 / (hi[2] - lo[2])
paint = parts['RaptorPaaint'][0]; cx = (paint[:, 0].min() + paint[:, 0].max()) / 2
for v in parts.values():
    v[0] = (v[0] - [cx, lo[1], (lo[2] + hi[2]) / 2]) * SCALE

def take(part, mask):
    P, N, UV, I = part; u, inv = np.unique(I[mask], return_inverse=True)
    return [P[u], N[u], UV[u], inv.reshape(-1, 3)]

def pieces(P, I):
    """(label per triangle, {label: (lo, hi)}); triangles that share a place are one piece"""
    key = np.unique(np.round(P / .002).astype(np.int64), axis=0, return_inverse=True)[1].ravel(); n = key.max() + 1
    T = key[I]; e = np.vstack([T[:, [0, 1]], T[:, [1, 2]]])
    lab = connected_components(coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n)), directed=False)[1][T[:, 0]]
    order = np.argsort(lab, kind='stable'); ls, start = np.unique(lab[order], return_index=True); Q = P[I[order]]
    mn = np.minimum.reduceat(Q.min(1), start); mx = np.maximum.reduceat(Q.max(1), start)
    return lab, {l: (a, b) for l, a, b in zip(ls.tolist(), mn, mx)}

KEEP = ['Int_T', 'Leather_Int', 'costuras', 'Metal_Int', 'INT_Plastic', 'RaptorINT_cloth', 'Cabin_C', 'Caarbon', 'RaptorPaaint',
        'Raptorcaalb', 'RaptorMAT', 'Dashb', 'mirror']
C = np.array([.457, 1.430, .924]); R, DEPTH = .204, .145            # the steering wheel (as make-fords finds it)
groups = {}
def add(group, mat, data):
    if len(data[3]): groups.setdefault((group, mat), []).append(data)
for name in KEEP:
    part = parts[name]; lab, bx = pieces(part[0], part[3])
    if name == 'mirror':
        for l, (a, b) in bx.items():
            c = (a + b) / 2; add('MirrorC' if abs(c[0]) < .2 else 'MirrorL' if c[0] > 0 else 'MirrorR', name, take(part, lab == l))
        continue
    spin = [l for l, (a, b) in bx.items() if a[0] > C[0] - R * 1.08 and b[0] < C[0] + R * 1.08 and a[1] > C[1] - R * 1.08
            and b[1] < C[1] + R * 1.08 and a[2] > C[2] - DEPTH and b[2] < C[2] + DEPTH] if name != 'RaptorPaaint' else []
    m = np.isin(lab, spin)
    if m.any():
        s = take(part, m); s[0] = s[0] - C; add('Spin', name, s)
    add('body', 'Paint' if name == 'RaptorPaaint' else name, take(part, ~m))

# ---- the pictures
def picture(mat, which):
    t = mats[mat].get('pbrMetallicRoughness', {}).get('baseColorTexture') if which == 'colour' else mats[mat].get('normalTexture')
    if not t: return None
    return g['images'][g['textures'][t['index']]['source']]['uri']
ATLAS = [(0, .80, .49, .99), (.31, .62, .49, .75), (.91, .71, .99, .78)]      # the oval and the two "R" badges
def prepare(uri, which):
    im = Image.open(os.path.join(DIR, uri)).convert('RGB'); a = np.asarray(im).astype(float); h, w = a.shape[:2]
    if which == 'colour':
        def blank(x0, y0, x1, y1, fill): a[int(y0*h):int(y1*h), int(x0*w):int(x1*w)] = fill
        if uri.endswith(('Leather_Int_baseColor.png', 'Int_T_baseColor.png')):
            for x0, y0, x1, y1 in ATLAS: blank(x0, y0, x1, y1, 16)
        if uri.endswith('Cabin_C_baseColor.png'):
            blank(.385, .05, .475, .58, np.median(a[int(.05*h):int(.58*h), int(.385*w):int(.40*w)].reshape(-1, 3), 0))
        a = np.where(a.max(2, keepdims=True) < 46, 34 + a * .5, a)          # near black -> dark grey
    b = io.BytesIO(); Image.fromarray(a.astype(np.uint8)).save(b, 'PNG' if which == 'bumps' else 'JPEG', **({} if which == 'bumps' else {'quality': 92}))
    return b.getvalue(), 'image/png' if which == 'bumps' else 'image/jpeg'

out = {'asset': {'version': '2.0', 'generator': 'tools/make-raptor-cabin.py', 'copyright': 'VTX, CC BY-NC-SA 4.0 (modified)'},
       'scene': 0, 'scenes': [{'nodes': []}], 'nodes': [], 'meshes': [], 'materials': [], 'accessors': [], 'bufferViews': [],
       'images': [], 'textures': [], 'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}]}
body = bytearray()
def view(data, target=None):
    while len(body) % 4: body.append(0)
    bv = {'buffer': 0, 'byteOffset': len(body), 'byteLength': len(data)}
    if target: bv['target'] = target
    body.extend(data); out['bufferViews'].append(bv); return len(out['bufferViews']) - 1
def accessor(arr, ct, kind, target=34962, minmax=False):
    a = {'bufferView': view(arr.tobytes(), target), 'componentType': ct, 'count': len(arr), 'type': kind}
    if minmax: a['min'] = [float(v) for v in arr.min(0)]; a['max'] = [float(v) for v in arr.max(0)]
    out['accessors'].append(a); return len(out['accessors']) - 1
texids = {}
def texture(uri, which):
    if (uri, which) not in texids:
        data, mime = prepare(uri, which)
        out['images'].append({'bufferView': view(data), 'mimeType': mime}); out['textures'].append({'source': len(out['images']) - 1, 'sampler': 0})
        texids[(uri, which)] = len(out['textures']) - 1
    return texids[(uri, which)]
matids = {}
def material(name):
    if name in matids: return matids[name]
    src = mats.get(name, mats.get('RaptorPaaint')); pb = src.get('pbrMetallicRoughness', {})
    col = list(pb.get('baseColorFactor', [1, 1, 1, 1]))[:3]
    m = {'name': name, 'doubleSided': True, 'pbrMetallicRoughness': {'metallicFactor': min(.25, pb.get('metallicFactor') or 0),
         'roughnessFactor': max(.3, pb.get('roughnessFactor', .5))}}
    uri = picture(name, 'colour') if name in mats else None
    if uri:
        m['pbrMetallicRoughness']['baseColorTexture'] = {'index': texture(uri, 'colour')}
        col = [max(.55, v) for v in col]                                   # tinted nearly black in the file: the symbols vanished
    else:
        col = {'Paint': col, 'mirror': [.3, .31, .33], 'RaptorMAT': [.03, .03, .032], 'Raptorcaalb': [.02, .02, .022]}.get(name, col)
    bumps = picture(name, 'bumps') if name in mats else None
    if bumps: m['normalTexture'] = {'index': texture(bumps, 'bumps')}
    m['pbrMetallicRoughness']['baseColorFactor'] = col + [1]
    out['materials'].append(m); matids[name] = len(out['materials']) - 1
    return matids[name]

tris, tree = 0, {}
for (grp, mat), lst in groups.items(): tree.setdefault(grp, {})[mat] = join(lst)
for grp, ms in tree.items():
    prims = []
    for mat, (P, N, UV, I) in ms.items():
        at = {'POSITION': accessor(P.astype('<f4'), 5126, 'VEC3', minmax=True), 'NORMAL': accessor(N.astype('<f4'), 5126, 'VEC3'),
              'TEXCOORD_0': accessor(UV.astype('<f4'), 5126, 'VEC2')}
        prims.append({'attributes': at, 'indices': accessor(I.ravel().astype('<u4')[:, None], 5125, 'SCALAR', 34963), 'material': material(mat)})
        tris += len(I)
    out['meshes'].append({'name': grp, 'primitives': prims})
    node = {'name': grp, 'mesh': len(out['meshes']) - 1}
    if grp == 'Spin': node['translation'] = C.tolist()
    out['nodes'].append(node); out['scenes'][0]['nodes'].append(len(out['nodes']) - 1)
while len(body) % 4: body.append(0)
out['buffers'] = [{'byteLength': len(body)}]
js = json.dumps(out, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
with open(OUT, 'wb') as f:
    f.write(b'glTF' + struct.pack('<II', 2, 28 + len(js) + len(body)) + struct.pack('<I', len(js)) + b'JSON' + js
            + struct.pack('<I', len(body)) + b'BIN\x00' + bytes(body))
print(f'{OUT}: {tris} triangles, {(28 + len(js) + len(body)) / 1e6:.1f} MB,', sorted(k for k, _ in tree.items()))
