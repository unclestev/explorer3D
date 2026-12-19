#!/usr/bin/env python3
"""Builds models/tractor.glb, the tractor seen from outside (js/game.js tractorG).
   python -I tools/make-tractor.py "path/to/john deere r8.glb"        (needs numpy)

Source: "John Deere R8" by socolouy, CC BY 4.0,
https://sketchfab.com/3d-models/john-deere-r8-0a516a5a856d45219041d8c8a690e0fe (the built file is a modified copy).
Changes: the scenery round the tractor removed, the turned front wheels set straight, maker's lettering and logo
removed, patterned surfaces made plain colour. Real size, front to +z, y = 0 at the ground. Nodes Wheel_RL / RR and
Steer_FL / FR (each with its fender and a Wheel_F. inside), every one with its origin at the hub."""
import json, os, re, struct, sys
import numpy as np

SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'models', 'tractor.glb')
# the file's parts that carry the maker's name, the leaping deer or the model numbers (all stand proud of the paint)
LOGO = re.compile(r'^(JOHN_DEERE|Logo_John_Deere.*|_8R.*|_410.*)$|/group_0/group_2[45](/|$)')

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

# ---------------------------------------------------------------- read the tractor's group, sorted into pieces
pieces = []                              # (piece name, material index, P, N, F)
def walk(i, T, path):
    nd = j['nodes'][i]; M = T @ local(nd); path = path + [nd.get('name', '')]
    s = '/'.join(path)
    if 'mesh' in nd and 'group_0' in path and not LOGO.search(s) and not any(LOGO.match(p) for p in path):
        piece = ('wheel' if 'wiel' in s else 'fender' if 'voorspatbord' in s else 'body')
        if piece != 'body':              # which one: by the wheel's (or fender's) own node
            piece += ':' + [p for p in path if 'wiel' in p or 'voorspatbord' in p][0]
        for p in j['meshes'][nd['mesh']]['primitives']:
            P = acc(p['attributes']['POSITION']).astype(float) @ M[:3, :3].T + M[:3, 3]
            N = acc(p['attributes']['NORMAL']).astype(float) @ np.linalg.inv(M[:3, :3])
            N /= np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]
            F = acc(p['indices']).ravel().astype(np.int64).reshape(-1, 3)
            if np.linalg.det(M[:3, :3]) < 0: F = F[:, ::-1]
            pieces.append((piece, p.get('material', 0), P, N, F))
    for c in nd.get('children', []): walk(c, M, path)
for r in j['scenes'][0]['nodes']: walk(r, np.eye(4), [])

# the file faces -x: turn it to face +z, ground at 0, middle of the machine at the origin
allP = np.vstack([p[2] for p in pieces]); lo, hi = allP.min(0), allP.max(0)
R = np.array([[0, 0, 1], [0, 1, 0], [-1, 0, 0]], float)
mid = np.array([(lo[0] + hi[0]) / 2, lo[1], 0])
pieces = [[k, m, (P - mid) @ R.T, N @ R.T, F] for k, m, P, N, F in pieces]
zc = [np.vstack([p[2] for p in pieces if p[0] == k]) for k in sorted({p[0] for p in pieces}) if k.startswith('wheel') and 'achter' in k]
xmid = np.mean([(v[:, 0].min() + v[:, 0].max()) / 2 for v in zc])       # centre line: between the rear wheels
for p in pieces: p[2] = p[2] - [xmid, 0, 0]

# ---------------------------------------------------------------- wheels: hub, and the front pair set straight
TYRE = max({p[1] for p in pieces if p[0].startswith('wheel')},          # the material with the widest reach on a wheel
           key=lambda m: np.ptp(np.vstack([p[2] for p in pieces if p[0].startswith('wheel') and p[1] == m])[:, 1]))
def tyre(k): return np.vstack([p[2] for p in pieces if p[0] == k and p[1] == TYRE])
def turn(a): return np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]])

nodes = {}                               # node name -> (hub, [piece keys])
for k in sorted({p[0] for p in pieces if p[0].startswith('wheel')}):
    T = tyre(k); hub = (T.min(0) + T.max(0)) / 2
    w, v = np.linalg.eigh(np.cov((T[:, [0, 2]] - hub[[0, 2]]).T))
    ax = v[:, 0]                          # the axle: the direction the tyre is thinnest in
    if ax[0] < 0: ax = -ax
    front = 'achter' not in k
    side = 'L' if hub[0] > 0 else 'R'
    keys = [k]
    if front:
        Q = turn(np.arctan2(ax[1], ax[0]))   # brings the axle back onto x
        fen = [f for f in {p[0] for p in pieces if p[0].startswith('fender')}
               if (np.vstack([p[2] for p in pieces if p[0] == f]).mean(0)[0] > 0) == (hub[0] > 0)]
        for p in pieces:
            if p[0] == k or p[0] in fen: p[2] = (p[2] - hub) @ Q.T + hub; p[3] = p[3] @ Q.T
        keys += fen
        T = tyre(k); hub = (T.min(0) + T.max(0)) / 2
    nodes[('F' if front else 'R') + side] = (hub, keys)

# ---------------------------------------------------------------- write
out = {'asset': {'version': '2.0', 'generator': 'tools/make-tractor.py', 'extras': {
           'title': 'John Deere R8 (modified)', 'author': 'socolouy', 'license': 'CC-BY-4.0',
           'source': 'https://sketchfab.com/3d-models/john-deere-r8-0a516a5a856d45219041d8c8a690e0fe'}},
       'scene': 0, 'scenes': [{'nodes': []}], 'nodes': [], 'meshes': [], 'materials': [],
       'accessors': [], 'bufferViews': [], 'buffers': [{}]}
bin_ = bytearray()
def add(a, typ, ct, target):
    while len(bin_) % 4: bin_.append(0)
    out['bufferViews'].append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': a.nbytes, 'target': target}); bin_.extend(a.tobytes())
    d = {'bufferView': len(out['bufferViews']) - 1, 'componentType': ct, 'count': a.size if typ == 'SCALAR' else len(a), 'type': typ}
    if typ == 'VEC3': d['min'] = a.min(0).tolist(); d['max'] = a.max(0).tolist()
    out['accessors'].append(d); return len(out['accessors']) - 1

matmap = {}
def material(i):
    src = j['materials'][i]; pb = src.get('pbrMetallicRoughness', {})
    col = pb.get('baseColorFactor', [1, 1, 1, 1])
    if 'baseColorTexture' in pb: col = [.03, .03, .03, col[3]]   # patterned plates and mats: plain dark
    col = tuple(round(c, 3) for c in col)
    clear = col[3] < .99
    if (col, clear) not in matmap:
        m = {'name': 'm%d' % len(out['materials']), 'doubleSided': True,
             'pbrMetallicRoughness': {'baseColorFactor': list(col), 'metallicFactor': .1, 'roughnessFactor': .6}}
        if clear: m['alphaMode'] = 'BLEND'
        matmap[col, clear] = len(out['materials']); out['materials'].append(m)
    return matmap[col, clear]

total = 0
def mesh(keys, hub):
    global total
    by = {}
    for k, m, P, N, F in pieces:
        if k in keys: by.setdefault(material(m), []).append((P - hub, N, F))
    prims = []
    for m, lst in by.items():
        off = np.cumsum([0] + [len(x[0]) for x in lst])
        P = np.vstack([x[0] for x in lst]); N = np.vstack([x[1] for x in lst]); F = np.vstack([x[2] + o for x, o in zip(lst, off)])
        key = np.c_[np.round(P / .001), np.round(N * 30)].astype(np.int64)     # join corners that are the same
        _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
        P, N, F = P[first], N[first], inv.ravel()[F]
        F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
        total += len(F)
        r, g, bl = out['materials'][m]['pbrMetallicRoughness']['baseColorFactor'][:3]
        if r > .5 and g < .15 and bl < .15: P = P + .004 * N      # red stripes lie flush on the white boards: stand them off
        prims.append({'material': m, 'indices': add(F.astype('<u4').ravel(), 'SCALAR', 5125, 34963), 'attributes': {
            'POSITION': add(P.astype('<f4'), 'VEC3', 5126, 34962), 'NORMAL': add(N.astype('<f4'), 'VEC3', 5126, 34962)}})
    out['meshes'].append({'primitives': prims}); return len(out['meshes']) - 1

def node(d): out['nodes'].append(d); return len(out['nodes']) - 1
top = out['scenes'][0]['nodes']
top.append(node({'name': 'Body', 'mesh': mesh({'body'}, np.zeros(3))}))
for name, (hub, keys) in sorted(nodes.items()):
    wheel = [k for k in keys if k.startswith('wheel')]
    if name[0] == 'R':
        top.append(node({'name': 'Wheel_' + name, 'translation': hub.tolist(), 'mesh': mesh(wheel, hub)}))
    else:
        kids = [node({'name': 'Wheel_' + name, 'mesh': mesh(wheel, hub)})]
        fen = [k for k in keys if k.startswith('fender')]
        if fen: kids.append(node({'name': 'Fender_' + name, 'mesh': mesh(fen, hub)}))
        top.append(node({'name': 'Steer_' + name, 'translation': hub.tolist(), 'children': kids}))

while len(bin_) % 4: bin_.append(0)
out['buffers'][0]['byteLength'] = len(bin_)
js = json.dumps(out, separators=(',', ':')).encode()
js += b' ' * (-len(js) % 4)
open(OUT, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(bin_)) + struct.pack('<II', len(js), 0x4E4F534A) + js
                      + struct.pack('<II', len(bin_), 0x004E4942) + bytes(bin_))
P = np.vstack([p[2] for p in pieces])
print(OUT, total, 'triangles', os.path.getsize(OUT), 'bytes;', len(out['materials']), 'materials')
print('box', P.min(0).round(2), P.max(0).round(2))
for k, (h, keys) in sorted(nodes.items()): print(k, h.round(2), 'r', round(float(np.ptp(tyre(keys[0])[:, 1]) / 2), 2), len(keys))
