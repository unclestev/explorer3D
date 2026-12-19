#!/usr/bin/env python3
"""Builds models/bass-boat.glb, the boat (js/game.js boatG).
   python -I tools/make-bass-boat.py path/to/bass_boat.glb        (needs numpy, Pillow, scipy, fast_simplification)
   python -I tools/make-bass-boat.py path/to/bass_boat.glb helm   the seat view's own file, models/bass-boat-helm.glb
The helm file (js/enh/cockpit.js boatCab) is not thinned, its near-black pictures are lifted so the deck and seats read,
it is already turned to the cockpit's way round (bow to -z) and the steering wheel is its own node, "Spin".

Source: "Bass Boat" by BoatUS Foundation, CC BY 4.0,
https://sketchfab.com/3d-models/bass-boat-147d601e20514b2a877cbf99005c4000 (the built file is a modified copy).
Changes: registration numbers and sticker removed, everything under the waterline cut off (the game draws the water
under the 3D layer), thinned, only the colour pictures kept and shrunk to 1024 px. Real size, bow to +z, y = 0 at
the water."""
import io, json, os, struct, sys
import numpy as np
from PIL import Image
import fast_simplification as fs

SRC = sys.argv[1]
HELM = 'helm' in sys.argv[2:]
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'models', 'bass-boat-helm.glb' if HELM else 'bass-boat.glb')
SCALE, ZMID, WATER = .85, .75, -.45     # to metres; middle of the hull; waterline (both in the file's units)
KEEP = .45                              # share of the triangles kept

b = open(SRC, 'rb').read()
n = struct.unpack_from('<I', b, 12)[0]
j = json.loads(b[20:20 + n]); BIN = b[28 + n:]

def acc(i):
    a = j['accessors'][i]; bv = j['bufferViews'][a['bufferView']]
    dt = np.dtype({5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}[a['componentType']])
    k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
    off = bv.get('byteOffset', 0) + a.get('byteOffset', 0); sz = dt.itemsize * k; st = bv.get('byteStride', sz)
    raw = np.frombuffer(BIN, np.uint8, st * (a['count'] - 1) + sz, off)
    raw = raw[(np.arange(a['count'])[:, None] * st + np.arange(sz)).ravel()]
    return np.frombuffer(raw.tobytes(), dt).reshape(a['count'], k)

def local(nd):
    if 'matrix' in nd: return np.array(nd['matrix'], float).reshape(4, 4).T
    x, y, z, w = nd.get('rotation', [0, 0, 0, 1])
    R = np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
    M = np.eye(4); M[:3, :3] = R * np.array(nd.get('scale', [1, 1, 1])); M[:3, 3] = nd.get('translation', [0, 0, 0]); return M

parts = {}                                   # material index -> list of (P, N, UV, F)
def walk(i, T):
    nd = j['nodes'][i]; M = T @ local(nd)
    if 'mesh' in nd:
        W = np.eye(4) if 'skin' in nd else M              # a rigged mesh is already in place (glTF ignores its node)
        for p in j['meshes'][nd['mesh']]['primitives']:
            if j['materials'][p['material']]['name'].startswith('Registration'): continue
            at = p['attributes']
            P = acc(at['POSITION']).astype(float) @ W[:3, :3].T + W[:3, 3]
            N = acc(at['NORMAL']).astype(float) @ np.linalg.inv(W[:3, :3])
            F = acc(p['indices']).ravel().astype(np.int64).reshape(-1, 3)
            if np.linalg.det(W[:3, :3]) < 0: F = F[:, ::-1]
            parts.setdefault(p['material'], []).append((P, N, acc(at['TEXCOORD_0']).astype(float), F))
    for c in nd.get('children', []): walk(c, M)
for r in j['scenes'][j.get('scene', 0)]['nodes']: walk(r, np.eye(4))

def clip(P, N, UV, F):
    """cut off what is under the waterline, splitting the triangles that cross it"""
    V = np.c_[P, N, UV]; y = V[:, 1] - WATER; up = (y >= 0)[F]; c = up.sum(1)
    out = [F[c == 3]]; extra = []; base = len(V)
    for tri in F[(c == 1) | (c == 2)]:
        poly = []
        for a, b_ in zip(tri, np.roll(tri, -1)):
            if y[a] >= 0: poly.append(a)
            if (y[a] >= 0) != (y[b_] >= 0):
                t = y[a] / (y[a] - y[b_]); poly.append(base + len(extra)); extra.append(V[a] + t * (V[b_] - V[a]))
        out.append(np.array([[poly[0], poly[k], poly[k + 1]] for k in range(1, len(poly) - 1)]))
    if extra: V = np.vstack([V, extra])
    F = np.vstack(out); used, F = np.unique(F, return_inverse=True)
    V = V[used]; return V[:, :3], V[:, 3:6], V[:, 6:], F.reshape(-1, 3)

def thin(P, N, UV, F):
    _, _, col = fs.simplify(P.astype(np.float32), F.astype(np.int64), 1 - KEEP, return_collapses=True)
    V, G, to = fs.replay_simplification(P.astype(np.float32), F.astype(np.int64), col)
    first = np.zeros(len(V), np.int64); first[to[::-1]] = np.arange(len(P))[::-1]
    return V.astype(float), N[first], UV[first], G.astype(np.int64)

out = {'asset': {'version': '2.0', 'generator': 'tools/make-bass-boat.py',
                 'extras': j['asset']['extras']},
       'scene': 0, 'scenes': [{'nodes': []}], 'nodes': [], 'meshes': [], 'materials': [], 'textures': [], 'images': [],
       'accessors': [], 'bufferViews': [], 'buffers': [{}]}
bin_ = bytearray()
def view(data, target=None):
    while len(bin_) % 4: bin_.append(0)
    v = {'buffer': 0, 'byteOffset': len(bin_), 'byteLength': len(data)}
    if target: v['target'] = target
    bin_.extend(data); out['bufferViews'].append(v); return len(out['bufferViews']) - 1
def add(a, typ, ct, target):
    d = {'bufferView': view(a.tobytes(), target), 'componentType': ct, 'count': a.size if typ == 'SCALAR' else len(a), 'type': typ}
    if typ == 'VEC3': d['min'] = a.min(0).tolist(); d['max'] = a.max(0).tolist()
    out['accessors'].append(d); return len(out['accessors']) - 1

def split_wheel(P, F):
    """the steering wheel's triangles: the connected pieces standing aft of the driver's console"""
    from scipy.sparse import coo_matrix
    from scipy.sparse.csgraph import connected_components
    Q = (P - [0, WATER, ZMID]) * SCALE
    inv = np.unique(np.round(Q / .002).astype(np.int64), axis=0, return_inverse=True)[1].ravel(); G = inv[F]; k = inv.max() + 1
    lab = connected_components(coo_matrix((np.ones(len(G) * 2), (np.r_[G[:, 0], G[:, 1]], np.r_[G[:, 1], G[:, 2]])), shape=(k, k)), directed=False)[1]
    fl = lab[G[:, 0]]; wheel = np.zeros(len(F), bool)
    for c in np.unique(fl):
        V = Q[F[fl == c]].reshape(-1, 3); lo, hi = V.min(0), V.max(0)
        if lo[2] < -.5 and lo[0] > -.96 and hi[0] < -.38 and lo[1] > .44 and hi[1] < 1.01 and lo[2] + hi[2] < -1.06: wheel |= fl == c
    return wheel

def emit(name, P, N, UV, F, mat, parent=None, off=0):
    k = len(out['meshes']); P = P - off
    out['meshes'].append({'primitives': [{'material': mat, 'indices': add(F.astype('<u4'), 'SCALAR', 5125, 34963), 'attributes': {
        'POSITION': add(P.astype('<f4'), 'VEC3', 5126, 34962), 'NORMAL': add(N.astype('<f4'), 'VEC3', 5126, 34962),
        'TEXCOORD_0': add(UV.astype('<f4'), 'VEC2', 5126, 34962)}}]})
    out['nodes'].append({'mesh': k, 'name': name})
    (out['nodes'][parent].setdefault('children', []) if parent is not None else out['scenes'][0]['nodes']).append(len(out['nodes']) - 1)

def used(P, N, UV, F):
    u, F = np.unique(F, return_inverse=True); return P[u], N[u], UV[u], F.reshape(-1, 3)

total = 0
spin, HUB = None, None
for mi, lst in sorted(parts.items()):
    off = np.cumsum([0] + [len(p[0]) for p in lst])
    P, N, UV = (np.vstack([p[a] for p in lst]) for a in range(3))
    F = np.vstack([p[3] + o for p, o in zip(lst, off)])
    P, N, UV, F = clip(P, N, UV, F)
    if not len(F): continue                                  # all under water
    wheel = split_wheel(P, F) if HELM and j['materials'][mi]['name'].startswith('Passanger') else np.zeros(len(F), bool)
    if not HELM: P, N, UV, F = thin(P, N, UV, F); wheel = np.zeros(len(F), bool)
    k = len(out['images'])
    P = (P - [0, WATER, ZMID]) * SCALE
    N = N / np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]
    if HELM: P = P * [-1, 1, -1]; N = N * [-1, 1, -1]
    total += len(F)
    src = j['materials'][mi]
    im = j['images'][j['textures'][src['pbrMetallicRoughness']['baseColorTexture']['index']]['source']]
    bv = j['bufferViews'][im['bufferView']]
    pic = Image.open(io.BytesIO(BIN[bv.get('byteOffset', 0):][:bv['byteLength']])).convert('RGB').resize((1024, 1024), Image.LANCZOS)
    if HELM: pic = pic.point([int(min(255, 14 + 255 * (v / 255) ** .85)) for v in range(256)] * 3)
    jpg = io.BytesIO(); pic.save(jpg, 'JPEG', quality=85)
    out['images'].append({'mimeType': 'image/jpeg', 'bufferView': view(jpg.getvalue())}); out['textures'].append({'source': k})
    out['materials'].append({'name': src['name'].split('.')[0], 'doubleSided': True,
                             'pbrMetallicRoughness': {'baseColorTexture': {'index': k}, 'metallicFactor': .1, 'roughnessFactor': .55}})
    if wheel.any():
        W = used(P, N, UV, F[wheel]); F = F[~wheel]
        if HUB is None:
            lo, hi = W[0].min(0), W[0].max(0); HUB = (lo + hi) / 2; spin = len(out['nodes'])
            out['nodes'].append({'name': 'Spin', 'translation': HUB.tolist()}); out['scenes'][0]['nodes'].append(spin)
            rim = W[0][np.linalg.norm((W[0] - HUB)[:, :2], axis=1) > .22]
            C = rim - rim.mean(0); axis = np.linalg.eigh(C.T @ C)[1][:, 0]
            if axis[2] < 0: axis = -axis
            out['nodes'][spin]['extras'] = {'axis': axis.round(4).tolist()}      # toward the driver
            print('wheel hub', HUB.round(3).tolist(), 'axis', axis.round(3).tolist(), 'size', np.ptp(W[0], axis=0).round(3).tolist(), len(W[3]))
        emit('Wheel', *W, k, spin, HUB)
    if len(F): emit(out['materials'][k]['name'], *used(P, N, UV, F), k)

while len(bin_) % 4: bin_.append(0)
out['buffers'][0]['byteLength'] = len(bin_)
js = json.dumps(out, separators=(',', ':')).encode()
js += b' ' * (-len(js) % 4)
open(OUT, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(bin_)) + struct.pack('<II', len(js), 0x4E4F534A) + js
                      + struct.pack('<II', len(bin_), 0x004E4942) + bytes(bin_))
print(OUT, total, 'triangles', os.path.getsize(OUT), 'bytes')
