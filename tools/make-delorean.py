#!/usr/bin/env python3
"""Builds models/delorean.glb (the time machine) from the Sketchfab download, which is not in the repo.

  "1985 DeLorean DMC-12 Time Machine BTTF" by Ddiaz Design, CC BY-NC-SA 4.0
  https://sketchfab.com/3d-models/1985-delorean-dmc-12-time-machine-bttf-c6d865257d344523be373f543323ae18
  The built file is a modified copy under the same licence (non-commercial, share alike).

  python3 tools/make-delorean.py path/to/1985_delorean_dmc-12_time_machine_bttf.glb models/delorean.glb

What changes: node transforms baked in and scaled to the real 4.27 m (front +z, ground y 0); the maker's badges and
lettering left out; the duplicate un-lit copies of the dash and lamp lenses dropped (the lit copies are kept); the four
wheels become Wheel_* nodes (calipers stay on the body); the steering wheel becomes the node "Spin";
the doors become DoorL / DoorR, hinged at the roof; lamp lenses split
into front (LampF) and rear (LampR); heavy parts simplified; attributes quantized (KHR_mesh_quantization).
Needs numpy and fast_simplification."""
import json, struct, sys
import numpy as np
import fast_simplification as fs

SRC, OUT = sys.argv[1], sys.argv[2]
raw = open(SRC, 'rb').read()
L = struct.unpack('<I', raw[12:16])[0]
g = json.loads(raw[20:20 + L]); BIN = raw[20 + L + 8:]
CT = {5126: '<f4', 5123: '<u2', 5125: '<u4', 5121: 'u1', 5122: '<i2', 5120: 'i1'}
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

SCALE = 100 * 4.27 / 4.42                       # file units are centimetres; the download is 3.5 % long
parts = []                                      # (node index, material name, P, N, UV, I)

def walk(i, T):
    nd = g['nodes'][i]; M = T @ local(nd)
    if 'mesh' in nd:
        for p in g['meshes'][nd['mesh']]['primitives']:
            at = p['attributes']; P = acc(at['POSITION']).astype(float); N = acc(at['NORMAL']).astype(float)
            UV = acc(at['TEXCOORD_0']).astype(float) if 'TEXCOORD_0' in at else np.zeros((len(P), 2))
            I = acc(p['indices']).ravel().astype(np.int64).reshape(-1, 3)
            P = (P @ M[:3, :3].T + M[:3, 3]) * SCALE
            N = N @ np.linalg.inv(M[:3, :3]); N /= np.maximum(np.linalg.norm(N, axis=1)[:, None], 1e-9)
            if np.linalg.det(M[:3, :3]) < 0: I = I[:, ::-1]
            parts.append((i, g['materials'][p['material']]['name'], P, N, UV, I))
    for c in nd.get('children', []): walk(c, M)

for r in g['scenes'][0]['nodes']: walk(r, np.eye(4))
ymin = min(p[2][:, 1].min() for p in parts)
for p in parts: p[2][:, 1] -= ymin

def short(n): return n.replace('map2BTTF_TimeMachine1_1985', 'Lit_').replace('TimeBTTF_TimeMachine1_1985', '').replace('_Material1', '')

# new material name -> source material name
MATOF, GROUPS, WHEELS = {}, {}, {}
def add(group, mat, src, P, N, UV, I):
    MATOF[mat] = src
    GROUPS.setdefault((group, mat), []).append((P, N, UV, I))

def take(I, mask, P, N, UV):
    I = I[mask]; used, inv = np.unique(I, return_inverse=True)
    return P[used], N[used], UV[used], inv.reshape(-1, 3)

def components(P, I):
    key = np.unique(np.round(P / .0015).astype(np.int64), axis=0, return_inverse=True)[1].ravel()
    par = np.arange(key.max() + 1)
    def f(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    T = key[I]
    for a, b, c in T:
        ra, rb, rc = f(a), f(b), f(c); par[rb] = ra; par[f(rc)] = ra
    return np.array([f(a) for a in T[:, 0]])

for node, src, P, N, UV, I in parts:
    n = short(src)
    if n.startswith('BadgeA'): continue                       # maker's badges and lettering
    if n in ('InteriorA', 'LightA'): continue                 # un-lit duplicates of the lit copies
    if n == 'Lit_Grille1ADetails': continue
    if n.startswith('_Wheel'):
        c = (P.min(0) + P.max(0)) / 2
        name = 'Wheel_' + ('F' if c[2] > 0 else 'R') + ('L' if c[0] > 0 else 'R')
        WHEELS[name] = c; add(name, 'Wheel', src, P - c, N, UV, I); continue
    if n == 'Lit_LightEmissiveA':
        front = P[I].mean(1)[:, 2] > 0
        add('body', 'LampF', src, *take(I, front, P, N, UV)); add('body', 'LampR', src, *take(I, ~front, P, N, UV)); continue
    name = {'paint_2': 'TrimDark', 'Paint': 'Steel', 'Window': 'Glass', 'light_glass': 'LensClear', 'red_glas': 'LensRed',
            'orange_glass': 'LensAmber', 'Lit_InteriorA': 'DashLit'}.get(n, n.lstrip('_'))
    add('body', name, src, P, N, UV, I)

def join(lst):
    off = 0; Ps, Ns, Us, Is = [], [], [], []
    for P, N, UV, I in lst:
        Ps.append(P); Ns.append(N); Us.append(UV); Is.append(I + off); off += len(P)
    return np.vstack(Ps), np.vstack(Ns), np.vstack(Us), np.vstack(Is)

# the steering wheel: the loose pieces of the cabin that lie in a thin disc round the column
STEER_C = None
def split_steering():
    global STEER_C
    lst = []
    keys = [k for k in GROUPS if k[0] == 'body' and k[1] in ('DashLit', 'TexturedA', 'Coloured')]
    found = []
    for k in keys:
        P, N, UV, I = join(GROUPS[k]); lab = components(P, I)
        cen = P[I].mean(1); mask = np.zeros(len(I), bool)
        for l in np.unique(lab):
            t = lab == l; q = P[I[t].ravel()]; lo, hi = q.min(0), q.max(0); size = hi - lo; c = (lo + hi) / 2
            if .28 < size[0] < .42 and .2 < size[1] < .42 and c[0] > .2 and .55 < c[1] < .95 and .0 < c[2] < .65:
                found.append((k, c, size))
        lst.append((k, P, N, UV, I, lab))
    if not found: print('steering wheel rim not found: no Spin node'); return
    k0, c, size = max(found, key=lambda f: f[2][0]); STEER_C = c
    r = size[0] / 2
    tilt = np.arctan2(.08, size[1])
    for k, P, N, UV, I, lab in lst:
        mask = np.zeros(len(I), bool)
        for l in np.unique(lab):
            t = lab == l; q = P[I[t].ravel()] - c
            if np.all(np.linalg.norm(q[:, :2], axis=1) < r * 1.08) and np.all(np.abs(q[:, 2]) < .12): mask |= t
        if not mask.any(): continue
        GROUPS[k] = [take(I, ~mask, P, N, UV)]
        sp = take(I, mask, P, N, UV)
        add('Spin', k[1], MATOF[k[1]], sp[0] - c, sp[1], sp[2], sp[3])
    print('steering wheel at', np.round(c, 3), 'radius', round(r, 3))
split_steering()

# the gull-wing doors: every loose piece that lies wholly in a door's space (skin, glass, frame, mirror, card, lamps)
# goes into the node "DoorL" (+x) or "DoorR", whose origin is the hinge line along the roof
HINGE = {'DoorL': np.array([.15, 1.10, 0]), 'DoorR': np.array([-.15, 1.10, 0])}
def split_doors():
    count = dict.fromkeys(HINGE, 0)
    for k in [k for k in GROUPS if k[0] == 'body' and k[1] != 'EngineA']:
        P, N, UV, I = join(GROUPS[k]); lab = components(P, I)
        masks = {n: np.zeros(len(I), bool) for n in HINGE}
        for l in np.unique(lab):
            t = lab == l; q = P[I[t].ravel()]; lo, hi = q.min(0), q.max(0)
            if lo[2] < -.73 or hi[2] > .73 or hi[1] < .3: continue
            if lo[0] > .12 and hi[0] > .68: masks['DoorL'] |= t
            elif hi[0] < -.12 and lo[0] < -.68: masks['DoorR'] |= t
        rest = ~(masks['DoorL'] | masks['DoorR'])
        if rest.all(): continue
        GROUPS[k] = [take(I, rest, P, N, UV)]
        for n, m in masks.items():
            if not m.any(): continue
            d = take(I, m, P, N, UV); count[n] += int(m.sum())
            add(n, k[1], MATOF[k[1]], d[0] - HINGE[n], d[1], d[2], d[3])
    print('door triangles', count)
split_doors()

def decimate(P, N, UV, I, keep):
    key = np.round(np.hstack([P / .0004, UV * 4096])).astype(np.int64)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True); inv = inv.ravel()
    P, N, UV, I = P[first], N[first], UV[first], inv[I]
    I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])]
    if keep >= 1: return P, N, UV, I
    _, _, col = fs.simplify(P.astype(np.float32), I.astype(np.int32), 1 - keep, agg=3, return_collapses=True)
    p2, f2, m = fs.replay_simplification(P.astype(np.float32), I.astype(np.int32), col)
    rep = np.zeros(len(p2), np.int64); best = np.full(len(p2), np.inf)
    d = np.linalg.norm(P - p2[m], axis=1)
    for i in np.argsort(-d): rep[m[i]] = i                    # the original vertex nearest each new one gives its normal and UV
    return p2.astype(float), N[rep], UV[rep], f2.astype(np.int64)

KEEP = {'EngineA': .5, 'DashLit': .65, 'Coloured': .65, 'Wheel': .5, 'GrilleNoAlpha9A': .6, 'TexturedA': .75, 'Grille1ADetails': .6}

out = {'asset': {'version': '2.0', 'generator': 'tools/make-delorean.py', 'copyright': 'Ddiaz Design, CC BY-NC-SA 4.0 (modified)',
                 'extras': g['asset']['extras']},
       'extensionsUsed': ['KHR_mesh_quantization'], 'extensionsRequired': ['KHR_mesh_quantization'],
       'scene': 0, 'scenes': [{'nodes': []}], 'nodes': [], 'meshes': [], 'materials': [], 'textures': [], 'images': [],
       'samplers': [{'magFilter': 9729, 'minFilter': 9987, 'wrapS': 10497, 'wrapT': 10497}], 'accessors': [], 'bufferViews': []}
body = bytearray()

def view(data, target=None, stride=None):
    while len(body) % 4: body.append(0)
    bv = {'buffer': 0, 'byteOffset': len(body), 'byteLength': len(data)}
    if target: bv['target'] = target
    if stride: bv['byteStride'] = stride
    body.extend(data); out['bufferViews'].append(bv); return len(out['bufferViews']) - 1

def accessor(arr, ct, typ, target, norm=False, pad=0, minmax=False):
    n = len(arr)
    data = np.hstack([arr, np.zeros((n, pad), arr.dtype)]) if pad else arr
    a = {'bufferView': view(data.tobytes(), target, data.dtype.itemsize * data.shape[1] if pad else None), 'componentType': ct, 'count': n, 'type': typ}
    if norm: a['normalized'] = True
    if minmax: a['min'] = [int(v) for v in arr.min(0)]; a['max'] = [int(v) for v in arr.max(0)]
    out['accessors'].append(a); return len(out['accessors']) - 1

imgmap, matmap = {}, {}
def texture(ti):
    if ti not in imgmap:
        im = g['images'][g['textures'][ti]['source']]; bv = g['bufferViews'][im['bufferView']]
        data = BIN[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']]
        out['images'].append({'bufferView': view(data), 'mimeType': im['mimeType']})
        out['textures'].append({'sampler': 0, 'source': len(out['images']) - 1}); imgmap[ti] = len(out['textures']) - 1
    return imgmap[ti]

# colour factor, metalness, roughness, alpha mode (None keeps the source's)
LOOK = {'Steel': (None, .85, .36, 'OPAQUE'), 'TrimDark': ([.045, .045, .05, 1], .2, .55, 'OPAQUE'), 'Wheel': (None, .5, .45, 'OPAQUE'),
        'Glass': ([.02, .03, .04, .22], 0, .05, 'BLEND'), 'LensClear': ([.6, .65, .7, .25], 0, .05, 'BLEND'),
        'LensRed': ([.5, 0, 0, .35], 0, .1, 'BLEND'), 'LensAmber': ([.6, .25, 0, .35], 0, .1, 'BLEND'),
        'LampF': (None, .1, .25, 'OPAQUE'), 'LampR': (None, .1, .25, 'OPAQUE'), 'DashLit': (None, 0, .6, 'OPAQUE')}

def material(name):
    if name in matmap: return matmap[name]
    s = next(m for m in g['materials'] if m['name'] == MATOF[name]); pb = s.get('pbrMetallicRoughness', {})
    col, met, rough, alpha = LOOK.get(name, (None, .2, .55, None))
    m = {'name': name, 'doubleSided': True, 'pbrMetallicRoughness': {'metallicFactor': met, 'roughnessFactor': rough}}
    f = col or pb.get('baseColorFactor')
    if f: m['pbrMetallicRoughness']['baseColorFactor'] = f
    if 'baseColorTexture' in pb: m['pbrMetallicRoughness']['baseColorTexture'] = {'index': texture(pb['baseColorTexture']['index'])}
    mode = alpha or s.get('alphaMode', 'OPAQUE')
    if mode == 'BLEND' and not alpha: m['alphaMode'] = 'MASK'; m['alphaCutoff'] = .4      # cut-outs: no sorting trouble
    elif mode != 'OPAQUE': m['alphaMode'] = mode
    if 'emissiveTexture' in s:
        m['emissiveTexture'] = {'index': texture(s['emissiveTexture']['index'])}; m['emissiveFactor'] = [1, 1, 1]
    out['materials'].append(m); matmap[name] = len(out['materials']) - 1
    return matmap[name]

def node(name, mats, translation):
    # one quantization box per node: the node's scale and translation undo it
    all_p = np.vstack([v[0] for v in mats.values()]); lo, hi = all_p.min(0), all_p.max(0)
    centre = (lo + hi) / 2; s = (hi - lo).max() / 2 / 32767
    prims = []
    for mat, (P, N, UV, I) in mats.items():
        q = np.round((P - centre) / s).astype('<i2'); nq = np.round(np.clip(N, -1, 1) * 127).astype('i1')
        at = {'POSITION': accessor(q, 5122, 'VEC3', 34962, pad=1, minmax=True), 'NORMAL': accessor(nq, 5120, 'VEC3', 34962, norm=True, pad=1)}
        if UV.min() >= 0 and UV.max() <= 1: at['TEXCOORD_0'] = accessor(np.round(UV * 65535).astype('<u2'), 5123, 'VEC2', 34962, norm=True)
        else: at['TEXCOORD_0'] = accessor(UV.astype('<f4'), 5126, 'VEC2', 34962)
        small = len(P) < 65535
        idx = I.ravel().astype('<u2' if small else '<u4')
        a = {'bufferView': view(idx.tobytes(), 34963), 'componentType': 5123 if small else 5125, 'count': len(idx), 'type': 'SCALAR'}
        out['accessors'].append(a)
        prims.append({'attributes': at, 'indices': len(out['accessors']) - 1, 'material': material(mat)})
    out['meshes'].append({'name': name, 'primitives': prims})
    child = {'name': name + '_mesh', 'mesh': len(out['meshes']) - 1, 'translation': centre.tolist(), 'scale': [s] * 3}
    out['nodes'].append(child); ci = len(out['nodes']) - 1
    out['nodes'].append({'name': name, 'translation': [float(v) for v in translation], 'children': [ci]})
    out['scenes'][0]['nodes'].append(len(out['nodes']) - 1)

tree, before, after = {}, 0, 0
for (grp, mat), lst in GROUPS.items():
    P, N, UV, I = join(lst)
    if not len(I): continue
    before += len(I)
    P, N, UV, I = decimate(P, N, UV, I, KEEP.get(mat, 1))
    after += len(I)
    tree.setdefault(grp, {})[mat] = (P, N, UV, I)
for grp, mats in tree.items():
    node(grp, mats, WHEELS.get(grp, STEER_C if grp == 'Spin' else HINGE.get(grp, (0, 0, 0))))

while len(body) % 4: body.append(0)
out['buffers'] = [{'byteLength': len(body)}]
js = json.dumps(out, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
with open(OUT, 'wb') as f:
    f.write(b'glTF' + struct.pack('<II', 2, 28 + len(js) + len(body)))
    f.write(struct.pack('<I', len(js)) + b'JSON' + js)
    f.write(struct.pack('<I', len(body)) + b'BIN\x00' + bytes(body))
print(f'{OUT}: {before} -> {after} triangles, {(28 + len(js) + len(body)) / 1e6:.1f} MB; wheels', {k: np.round(v, 3).tolist() for k, v in WHEELS.items()})
