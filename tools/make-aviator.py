#!/usr/bin/env python3
"""Builds models/aviator.glb (the 2020 Lincoln Aviator) from the Sketchfab download, which is not in the repo.

  "3D_Lincoln_Aviator_2020_model" by MattDoesBlender, CC BY-NC-SA 4.0
  https://sketchfab.com/3d-models/3d-lincoln-aviator-2020-model-1e6ea063436946b69d2cb456fd35a2b9
  The built file is a modified copy under the same licence (non-commercial, share alike).

  python3 tools/make-aviator.py path/to/unzipped/scene.gltf models/aviator.glb
  python3 tools/make-aviator.py path/to/unzipped/scene.gltf models/aviator-cabin.glb cab     (the view from the seat)

What changes: node transforms baked in and scaled to the real 5.06 m (front +z, ground y 0, driver +x); the maker's
badges and lettering left out; the four wheels become Wheel_* nodes; the steering wheel becomes the node "Spin"; the door mirrors' glass becomes MirrorL / MirrorR / MirrorC;
glass split into windows (Glass) and lamp covers (LampCover); parts simplified; attributes quantized.
Needs numpy and fast_simplification."""
import json, os, struct, sys
import numpy as np
import fast_simplification as fs

SRC, OUT = sys.argv[1], sys.argv[2]
CAB = 'cab' in sys.argv[3:]             # "cab": models/aviator-cabin.glb, the view from the seat, with far more of the detail kept
g = json.load(open(SRC))
BIN = open(os.path.join(os.path.dirname(SRC), g['buffers'][0]['uri']), 'rb').read()
CT = {5126: '<f4', 5123: '<u2', 5125: '<u4', 5121: 'u1'}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}

def acc(i):
    a = g['accessors'][i]; bv = g['bufferViews'][a['bufferView']]; dt = np.dtype(CT[a['componentType']]); n = NC[a['type']]
    off = bv.get('byteOffset', 0) + a.get('byteOffset', 0); stride = bv.get('byteStride', 0) or n * dt.itemsize
    b = np.frombuffer(BIN, np.uint8, (a['count'] - 1) * stride + n * dt.itemsize, off)
    idx = (np.arange(a['count'])[:, None] * stride + np.arange(n * dt.itemsize)).ravel()
    return np.frombuffer(b[idx].tobytes(), dt).reshape(a['count'], n)

def local(nd):
    if 'matrix' in nd: return np.array(nd['matrix'], float).reshape(4, 4).T
    M = np.eye(4); x, y, z, w = nd.get('rotation', [0, 0, 0, 1])
    R = np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
    M[:3, :3] = R * np.array(nd.get('scale', [1, 1, 1])); M[:3, 3] = nd.get('translation', [0, 0, 0]); return M

parts = {}                                      # material name -> [(P, N, I)]
def walk(i, T):
    nd = g['nodes'][i]; M = T @ local(nd)
    if 'mesh' in nd:
        for p in g['meshes'][nd['mesh']]['primitives']:
            at = p['attributes']; P = acc(at['POSITION']).astype(float); N = acc(at['NORMAL']).astype(float)
            I = acc(p['indices']).ravel().astype(np.int64).reshape(-1, 3)
            P = P @ M[:3, :3].T + M[:3, 3]
            N = N @ np.linalg.inv(M[:3, :3]); N /= np.maximum(np.linalg.norm(N, axis=1)[:, None], 1e-9)
            if np.linalg.det(M[:3, :3]) < 0: I = I[:, ::-1]
            parts.setdefault(g['materials'][p['material']]['name'], []).append((P, N, I))
    for c in nd.get('children', []): walk(c, M)
for r in g['scenes'][0]['nodes']: walk(r, np.eye(4))

def join(lst):
    off = 0; Ps, Ns, Is = [], [], []
    for P, N, I in lst:
        Ps.append(P); Ns.append(N); Is.append(I + off); off += len(P)
    return np.vstack(Ps), np.vstack(Ns), np.vstack(Is)
parts = {k: join(v) for k, v in parts.items()}

allP = np.vstack([v[0] for v in parts.values()])
lo, hi = allP.min(0), allP.max(0)
axis = int(np.argmax(hi - lo))                  # the long axis; tail lamps mark the back
assert axis == 2, 'expected the length along z, got axis %d' % axis
flip = 1 if parts['glass_red'][0][:, 2].mean() < (lo[2] + hi[2]) / 2 else -1
SCALE = 5.063 / (hi[2] - lo[2])
for P, N, I in parts.values():
    P[:, 0] -= (lo[0] + hi[0]) / 2; P[:, 2] -= (lo[2] + hi[2]) / 2; P[:, 1] -= lo[1]
    P *= SCALE; P[:, [0, 2]] *= flip; N[:, [0, 2]] *= flip
print('size', np.round((hi - lo) * SCALE, 3))

def take(P, N, I, mask):
    used, inv = np.unique(I[mask], return_inverse=True)
    return P[used], N[used], inv.reshape(-1, 3)

def components(P, I, tol=.002):
    """a label per triangle: pieces that share a place are one piece"""
    key = np.unique(np.round(P / tol).astype(np.int64), axis=0, return_inverse=True)[1].ravel()
    par = list(range(int(key.max()) + 1))
    def f(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    for a, b, c in key[I].tolist():
        ra = f(a); par[f(b)] = ra; par[f(c)] = ra
    return np.array([f(a) for a in key[I][:, 0].tolist()])

def boxes(P, I):
    """(label per triangle, {label: (lo, hi)})"""
    lab = components(P, I); order = np.argsort(lab, kind='stable'); ls, start = np.unique(lab[order], return_index=True)
    T = P[I[order]]
    mn = np.minimum.reduceat(T.min(1), start); mx = np.maximum.reduceat(T.max(1), start)
    return lab, {l: (a, b) for l, a, b in zip(ls.tolist(), mn, mx)}

# ---- wheels
P, N, I = parts['tire']
WHEELS = {}
for sx, nx in ((1, 'L'), (-1, 'R')):
    for sz, nz in ((1, 'F'), (-1, 'R')):
        q = P[(P[:, 0] * sx > .5) & (P[:, 2] * sz > .5)]
        WHEELS['Wheel_' + nz + nx] = ((q.min(0) + q.max(0)) / 2, (q.max(0) - q.min(0)))
print('wheels', {k: (np.round(c, 3).tolist(), np.round(s, 3).tolist()) for k, (c, s) in WHEELS.items()})

GROUPS = {}                                     # (node, material) -> [(P, N, I)]
def add(group, mat, data):
    if len(data[2]): GROUPS.setdefault((group, mat), []).append(data)

WHEELMATS = {'tire', 'rimB', 'rimDark', 'chrome', 'chrome_brushed_brakedisc'}
for name, (P, N, I) in parts.items():
    rest = np.ones(len(I), bool)
    if name in WHEELMATS:
        for wn, (c, s) in WHEELS.items():
            r = s[1] / 2
            d = np.hypot(P[:, 1] - c[1], P[:, 2] - c[2])
            inside = (d < r * 1.01) & (np.abs(P[:, 0] - c[0]) < s[0] / 2 + .04)
            m = inside[I].all(1) & rest
            if m.any():
                Pw, Nw, Iw = take(P, N, I, m); add(wn, name, (Pw - c, Nw, Iw)); rest &= ~m
    if rest.any(): parts[name] = take(P, N, I, rest); add('body', name, parts[name])

# ---- the steering wheel: the loose pieces of the cabin that lie round the column on the driver's side
CABIN = ('leatherA', 'leatherB', 'interiorA', 'interiorB', 'plastic_int', 'plasticGlossy', 'plasticblack', 'chrome', 'wood', 'black', 'metal_def')
def split_steering():
    found, cache = [], {}
    for mat in CABIN:
        k = ('body', mat)
        if k not in GROUPS: continue
        P, N, I = join(GROUPS[k]); lab, bx = boxes(P, I); cache[k] = (P, N, I, lab, bx)
        for l, (a, b) in bx.items():
            size = b - a; c = (a + b) / 2
            if .33 < size[0] < .43 and .24 < size[1] < .43 and .2 < c[0] < .6 and .8 < c[1] < 1.25 and 0 < c[2] < 1.0: found.append((size[0], c, size, mat))
    if not found: print('steering wheel rim not found: no Spin node'); return None
    _, c, size, mat = max(found, key=lambda f: f[0])
    r = size[0] / 2; depth = size[2] / 2 + .04
    for k, (P, N, I, lab, bx) in cache.items():
        take_l = [l for l, (a, b) in bx.items()
                  if a[0] > c[0] - r * 1.08 and b[0] < c[0] + r * 1.08 and a[1] > c[1] - r * 1.08 and b[1] < c[1] + r * 1.08
                  and a[2] > c[2] - depth and b[2] < c[2] + depth]
        m = np.isin(lab, take_l)
        if not m.any(): continue
        sp = take(P, N, I, m); GROUPS[k] = [take(P, N, I, ~m)]
        add('Spin', k[1], (sp[0] - c, sp[1], sp[2]))
    print('steering wheel at', np.round(c, 3), 'size', np.round(size, 3), 'rim', mat)
    return c
STEER_C = split_steering()

# ---- glass: what is up at window height is a window, the rest (lamps) a cover
def split_glass():
    for mat in ('glass_clear', 'glass_dark', 'glass_darkB'):
        k = ('body', mat)
        if k not in GROUPS: continue
        P, N, I = join(GROUPS.pop(k)); lab, bx = boxes(P, I)
        win = [l for l, (a, b) in bx.items() if (a[1] + b[1]) / 2 > 1.1 and -2.45 < (a[2] + b[2]) / 2 < 1.6]
        m = np.isin(lab, win)
        add('body', 'Glass' if mat != 'glass_darkB' else 'Privacy', take(P, N, I, m)) if m.any() else None
        if (~m).any(): add('body', 'LampCover', take(P, N, I, ~m))
split_glass()

# ---- the maker's marks: the star in the grille and the lettering across the tail
def drop(mat, inside):
    k = ('body', mat)
    if k not in GROUPS: return
    P, N, I = join(GROUPS.pop(k)); lab, bx = boxes(P, I)
    gone = [l for l, (a, b) in bx.items() if inside(a, b)]
    m = np.isin(lab, gone)
    print('badge pieces left out of', mat, len(gone), 'triangles', int(m.sum()))
    add('body', mat, take(P, N, I, ~m))
for mat in ('chrome', 'plasticGlossy'):
    drop(mat, lambda a, b: a[0] > -.06 and b[0] < .06 and a[1] > .72 and b[1] < .96 and a[2] > 2.44)
drop('chrome', lambda a, b: a[0] > -.46 and b[0] < .46 and a[1] > 1.155 and b[1] < 1.215 and b[2] < -2.38 and b[0] - a[0] < .08)

def rename(old, new, where=lambda c: np.ones(len(c), bool)):
    k = ('body', old)
    if k not in GROUPS: return
    P, N, I = join(GROUPS.pop(k)); m = where(P[I].mean(1))
    if m.any(): add('body', new, take(P, N, I, m))
    if (~m).any(): add('body', old, take(P, N, I, ~m))
# the door mirrors' glass gets its own nodes, so the seat view can show the live reflection on it
def split_mirrors():
    P, N, I = join(GROUPS.pop(('body', 'reflect'))); lab, bx = boxes(P, I)
    for node_name, sign in (('MirrorL', 1), ('MirrorR', -1)):
        ids = [l for l, (a, b) in bx.items() if (a[0] + b[0]) / 2 * sign > .98 and a[1] > 1.15 and b[1] < 1.4 and .5 < a[2] and b[2] < .85 and b[1] - a[1] > .1]
        m = np.isin(lab, ids); add(node_name, 'reflect', take(P, N, I, m))
        print(node_name, 'glass triangles', int(m.sum()))
        P, N, I = take(P, N, I, ~m); lab = lab[~m]
    lab, bx = boxes(P, I)                       # and the inside mirror's glass
    ids = [l for l, (a, b) in bx.items() if abs((a[0] + b[0]) / 2) < .08 and 1.47 < (a[1] + b[1]) / 2 < 1.6 and 0 < (a[2] + b[2]) / 2 < .9 and b[0] - a[0] > .15]
    m = np.isin(lab, ids); add('MirrorC', 'reflect', take(P, N, I, m))
    print('MirrorC glass triangles', int(m.sum()))
    add('body', 'reflect', take(P, N, I, ~m))
split_mirrors()
rename('carpaint', 'Paint')
rename('glass_red', 'Taillight', lambda c: (c[:, 2] < -1.9) & (c[:, 1] > .8))
rename('glass_red_illum', 'Taillight')

def decimate(P, N, I, keep, agg):
    key = np.round(np.hstack([P / .0004, N * 12])).astype(np.int64)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
    weld, wfirst, winv = np.unique(np.round(P[first] / .0004).astype(np.int64), axis=0, return_index=True, return_inverse=True)
    W = P[first][wfirst]; WI = winv.ravel()[inv[I]]                 # welded by place only, so seams do not open
    WI = WI[(WI[:, 0] != WI[:, 1]) & (WI[:, 1] != WI[:, 2]) & (WI[:, 0] != WI[:, 2])]
    if keep < 1:
        _, _, col = fs.simplify(W.astype(np.float32), WI.astype(np.int32), 1 - keep, agg=agg, return_collapses=True)
        p2, f2, _ = fs.replay_simplification(W.astype(np.float32), WI.astype(np.int32), col)
        W, WI = p2.astype(float), f2.astype(np.int64)
    return corners(W, WI, P, N, I)

def corners(W, WI, P, N, I):
    """normals for the simplified mesh: each corner takes the source normal of the nearest source point whose normal
    agrees with the new face, so creases stay sharp"""
    from scipy.spatial import cKDTree
    tree = cKDTree(P)
    fn = np.cross(W[WI[:, 1]] - W[WI[:, 0]], W[WI[:, 2]] - W[WI[:, 0]]); fn /= np.maximum(np.linalg.norm(fn, axis=1)[:, None], 1e-12)
    K = min(12, len(P))
    near = tree.query(W, k=K)[1].reshape(len(W), K)
    cand = N[near[WI]]                                              # (faces, 3, K, 3)
    agree = (cand * fn[:, None, None, :]).sum(-1) > .5
    pick = np.where(agree.any(2), agree.argmax(2), 0)
    cn = np.take_along_axis(cand, pick[:, :, None, None], 2)[:, :, 0]
    cn[~agree.any(2)] = np.broadcast_to(fn[:, None], cn.shape)[~agree.any(2)]
    key = np.hstack([WI.reshape(-1, 1), np.round(cn.reshape(-1, 3) * 24).astype(np.int64)])
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    return W[WI.ravel()[first]], cn.reshape(-1, 3)[first], inv.ravel().reshape(-1, 3)

KEEP = {'Paint': .3, 'tire': .035, 'reflect': .06, 'plasticblack': .09, 'glass_clear': .1, 'Glass': .1, 'LampCover': .1, 'Privacy': .2,
        'plasticGlossy': .12, 'chrome': .35, 'leatherB': .16, 'rimB': .14, 'rimDark': .2, 'metal_def': .06, 'plastic_int': .14,
        'glass_orange': .06, 'glass_red': .12, 'Taillight': .2, 'leatherA': .2, 'interiorA': .25, 'interiorB': .25,
        'chrome_brushed_brakedisc': .06, 'black': .2, 'glass_lens': .2, 'metal_dark': .3}

# name -> (linear colour, metalness, roughness, opacity)
LOOK = {'Paint': ([.72, .73, .74], .3, .34, 1), 'Glass': ([.03, .04, .05], 0, .05, .26), 'Privacy': ([.0, .0, .0], 0, .05, .72),
        'LampCover': ([.5, .55, .6], 0, .05, .22), 'glass_lens': ([.45, .47, .5], 0, .05, .45), 'Taillight': ([.35, .01, .01], .1, .2, 1),
        'glass_red': ([.3, 0, 0], .1, .2, 1), 'glass_orange': ([.55, .2, 0], .1, .25, 1), 'chrome': ([.55, .56, .58], .9, .22, 1),
        'reflect': ([.3, .31, .33], .85, .2, 1), 'plasticGlossy': ([.012, .012, .014], .2, .15, 1), 'plasticblack': ([.018, .018, .02], 0, .6, 1),
        'tire': ([.012, .012, .013], 0, .9, 1), 'rimB': ([.45, .46, .48], .8, .3, 1), 'rimDark': ([.05, .05, .055], .7, .35, 1),
        'black': ([.002, .002, .002], 0, .8, 1), 'leatherB': ([.3, .12, .045], 0, .55, 1), 'wood': ([.06, .03, .015], .1, .3, 1)}

out = {'asset': {'version': '2.0', 'generator': 'tools/make-aviator.py', 'copyright': 'MattDoesBlender, CC BY-NC-SA 4.0 (modified)'},
       'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'],
       'scene': 0, 'scenes': [{'nodes': []}], 'nodes': [], 'meshes': [], 'materials': [], 'accessors': [], 'bufferViews': []}
body = bytearray()

def view(data, target, stride=None):
    while len(body) % 4: body.append(0)
    bv = {'buffer': 0, 'byteOffset': len(body), 'byteLength': len(data), 'target': target}
    if stride: bv['byteStride'] = stride
    body.extend(data); out['bufferViews'].append(bv); return len(out['bufferViews']) - 1

def accessor(arr, ct, norm=False, minmax=False):
    data = np.hstack([arr, np.zeros((len(arr), 1), arr.dtype)])
    a = {'bufferView': view(data.tobytes(), 34962, data.dtype.itemsize * 4), 'componentType': ct, 'count': len(arr), 'type': 'VEC3'}
    if norm: a['normalized'] = True
    if minmax: a['min'] = [int(v) for v in arr.min(0)]; a['max'] = [int(v) for v in arr.max(0)]
    out['accessors'].append(a); return len(out['accessors']) - 1

matmap = {}
def material(name):
    if name in matmap: return matmap[name]
    if name in LOOK: col, met, rough, op = LOOK[name]
    else:
        pb = next(m for m in g['materials'] if m['name'] == name).get('pbrMetallicRoughness', {})
        col = pb.get('baseColorFactor', [1, 1, 1, 1])[:3]; met, rough, op = .2, .55, 1
    m = {'name': name, 'doubleSided': True, 'pbrMetallicRoughness': {'baseColorFactor': list(col) + [op], 'metallicFactor': met, 'roughnessFactor': rough}}
    if op < 1: m['alphaMode'] = 'BLEND'
    out['materials'].append(m); matmap[name] = len(out['materials']) - 1
    return matmap[name]

def node(name, mats, translation):
    all_p = np.vstack([v[0] for v in mats.values()]); lo, hi = all_p.min(0), all_p.max(0)
    centre = (lo + hi) / 2; s = (hi - lo).max() / 2 / 32767         # one quantization box per node
    prims = []
    for mat, (P, N, I) in mats.items():
        q = np.round((P - centre) / s).astype('<i2'); nq = np.round(np.clip(N, -1, 1) * 127).astype('i1')
        at = {'POSITION': accessor(q, 5122, minmax=True), 'NORMAL': accessor(nq, 5120, norm=True)}
        small = len(P) < 65535
        idx = I.ravel().astype('<u2' if small else '<u4')
        out['accessors'].append({'bufferView': view(idx.tobytes(), 34963), 'componentType': 5123 if small else 5125, 'count': len(idx), 'type': 'SCALAR'})
        prims.append({'attributes': at, 'indices': len(out['accessors']) - 1, 'material': material(mat)})
    out['meshes'].append({'name': name, 'primitives': prims})
    out['nodes'].append({'name': name + '_mesh', 'mesh': len(out['meshes']) - 1, 'translation': centre.tolist(), 'scale': [s] * 3})
    out['nodes'].append({'name': name, 'translation': [float(v) for v in translation], 'children': [len(out['nodes']) - 1]})
    out['scenes'][0]['nodes'].append(len(out['nodes']) - 1)

if CAB:                                 # road wheels, glass and lamps are not seen from the seat
    for k in [k for k in GROUPS if k[0].startswith('Wheel') or k[1] in ('Glass', 'Privacy', 'LampCover', 'glass_lens', 'Taillight', 'glass_red', 'glass_orange', 'black', 'tire')]: GROUPS.pop(k)
    KEEP = {'Paint': .08, 'leatherA': .7, 'leatherB': .42, 'interiorA': .7, 'interiorB': .7, 'plastic_int': .32, 'plasticblack': .16,
            'plasticGlossy': .12, 'chrome': .14, 'reflect': .02, 'metal_def': .1, 'metal_dark': .5, 'rimB': .08, 'rimDark': .1}
tree, before, after = {}, 0, 0
for (grp, mat), lst in GROUPS.items():
    P, N, I = join(lst)
    if not len(I): continue
    before += len(I)
    n0 = len(I)
    P, N, I = decimate(P, N, I, 1 if grp.startswith('Mirror') or CAB and grp == 'Spin' else KEEP.get(mat, 1), 1 if CAB and mat in ('leatherA', 'leatherB', 'interiorA', 'interiorB') or not CAB and mat in ('Paint', 'chrome') else 4)
    after += len(I)
    print('  %-10s %-24s %7d -> %6d' % (grp, mat, n0, len(I)))
    tree.setdefault(grp, {})[mat] = (P, N, I)
for grp, mats in tree.items():
    node(grp, mats, WHEELS[grp][0] if grp in WHEELS else STEER_C if grp == 'Spin' else (0, 0, 0))

while len(body) % 4: body.append(0)
out['buffers'] = [{'byteLength': len(body)}]
js = json.dumps(out, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
with open(OUT, 'wb') as f:
    f.write(b'glTF' + struct.pack('<II', 2, 28 + len(js) + len(body)))
    f.write(struct.pack('<I', len(js)) + b'JSON' + js)
    f.write(struct.pack('<I', len(body)) + b'BIN\x00' + bytes(body))
print(f'{OUT}: {before} -> {after} triangles, {(28 + len(js) + len(body)) / 1e6:.1f} MB')
