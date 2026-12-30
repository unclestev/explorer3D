#!/usr/bin/env python3
"""Builds the Explorer XLT v2 seat-view cabin from the same Sketchfab download as the original XLT.

  "2020 Ford Explorer XLT" by blarg, CC BY 4.0
  https://sketchfab.com/3d-models/2020-ford-explorer-xlt-ba986f9f9c44426ca7d5e91831b2c98d

  python tools/make-xlt-cabin-v2.py path/to/scene.gltf models/explorer-xlt-v2-cabin.glb

The original cabin (tools/make-fords.py xltcab -> models/explorer-xlt-cabin.glb) is left alone.
Same conventions: metres, front +z, ground y 0, driver +x, "Spin", MirrorL/R/C, quantized attributes.
Interior parts stay at the download's own density and normals. The download's wheel is kept at full
detail on Spin, with its satin spoke inserts; the oval on the hub is left out.
Needs numpy."""
import json, os, re, struct, sys
import numpy as np

SRC, OUT = sys.argv[1], sys.argv[2]
g = json.load(open(SRC))
DIR = os.path.dirname(SRC)
BIN = open(os.path.join(DIR, g['buffers'][0]['uri']), 'rb').read()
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

def short(n):
    return re.sub(r'_(?=[0-9a-f]*[a-f])[0-9a-f]{6,8}(?![0-9]).*$', '', n)

parts = {}
def walk(i, T):
    nd = g['nodes'][i]; M = T @ local(nd)
    if 'mesh' in nd:
        for p in g['meshes'][nd['mesh']]['primitives']:
            at = p['attributes']; P = acc(at['POSITION']).astype(float); N = acc(at['NORMAL']).astype(float)
            I = acc(p['indices']).ravel().astype(np.int64).reshape(-1, 3)
            P = P @ M[:3, :3].T + M[:3, 3]
            N = N @ np.linalg.inv(M[:3, :3]); N /= np.maximum(np.linalg.norm(N, axis=1)[:, None], 1e-9)
            if np.linalg.det(M[:3, :3]) < 0: I = I[:, ::-1]
            parts.setdefault(short(g['materials'][p['material']]['name']), []).append((P, N, I))
    for c in nd.get('children', []): walk(c, M)
for r in g['scenes'][0]['nodes']: walk(r, np.eye(4))

def join(lst):
    off = 0; Ps, Ns, Is = [], [], []
    for P, N, I in lst:
        Ps.append(P); Ns.append(N); Is.append(I + off); off += len(P)
    return np.vstack(Ps), np.vstack(Ns), np.vstack(Is)

parts = {k: join(v) for k, v in parts.items()}
def used(P, N, I):
    u, inv = np.unique(I, return_inverse=True); return P[u], N[u], inv.reshape(-1, 3)
parts = {k: used(*v) for k, v in parts.items()}

allP = np.vstack([v[0] for v in parts.values()]); lo, hi = allP.min(0), allP.max(0)
SCALE = 5.05 / (hi[2] - lo[2])
for P, N, I in parts.values():
    P[:, 2] -= (lo[2] + hi[2]) / 2; P[:, 1] -= lo[1]
cx = (parts['Base_Roof'][0][:, 0].min() + parts['Base_Roof'][0][:, 0].max()) / 2
for P, N, I in parts.values():
    P[:, 0] -= cx; P *= SCALE
print('size', np.round((hi - lo) * SCALE, 3), 'centre x', round(float(cx), 4))

def take(P, N, I, mask):
    used, inv = np.unique(I[mask], return_inverse=True)
    return P[used], N[used], inv.reshape(-1, 3)

def components(P, I, tol=.002):
    key = np.unique(np.round(P / tol).astype(np.int64), axis=0, return_inverse=True)[1].ravel()
    par = list(range(int(key.max()) + 1))
    def f(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    for a, b, c in key[I].tolist():
        ra = f(a); par[f(b)] = ra; par[f(c)] = ra
    return np.array([f(a) for a in key[I][:, 0].tolist()])

def boxes(P, I):
    lab = components(P, I); order = np.argsort(lab, kind='stable'); ls, start = np.unique(lab[order], return_index=True)
    T = P[I[order]]
    mn = np.minimum.reduceat(T.min(1), start); mx = np.maximum.reduceat(T.max(1), start)
    return lab, {l: (a, b) for l, a, b in zip(ls.tolist(), mn, mx)}

GROUPS = {}
def add(group, mat, data):
    if len(data[2]): GROUPS.setdefault((group, mat), []).append(data)

def piece(P, I, test):
    lab, bx = boxes(P, I)
    return np.isin(lab, [l for l, (a, b) in bx.items() if test(a, b, b - a, (a + b) / 2)])

def cut(P, N, I, x0, ax=0):
    """split triangles that cross the plane axis=x0 so a colour change there is a straight line"""
    P, N = list(P), list(N); out = []; made = {}
    def mid(i, j):
        k = (min(i, j), max(i, j))
        if k not in made:
            t = (x0 - P[i][ax]) / (P[j][ax] - P[i][ax]); made[k] = len(P)
            P.append(P[i] + (P[j] - P[i]) * t); n = N[i] + (N[j] - N[i]) * t; N.append(n / max(np.linalg.norm(n), 1e-9))
        return made[k]
    for tri in I:
        side = [P[v][ax] > x0 for v in tri]
        if all(side) or not any(side): out.append(list(tri)); continue
        k = [s != side[(q + 1) % 3] and s != side[(q + 2) % 3] for q, s in enumerate(side)].index(True)
        a, b, c = tri[k], tri[(k + 1) % 3], tri[(k + 2) % 3]; ab, ac = mid(a, b), mid(a, c)
        out += [[a, ab, ac], [ab, b, c], [ab, c, ac]]
    return np.array(P), np.array(N), np.array(out, I.dtype)

# cabin materials only: the outside body, glass, lamps and road wheels stay out of the seat view
KEEP_MATS = {
    'Trim', 'Interior_Matte_brown', 'Carpet', 'Trim_FrontDoor', 'Trim_RearDoor', 'Trim_Roof',
    'Steel', 'Steel_FrontDoor', 'Steel_RearDoor', 'Steel_Roof', 'Mirror',
    'Base_Nocolor_Frontdoor', 'Base_Nocolor_RearDoor',
}
for name, data in parts.items():
    if name in KEEP_MATS: add('body', name, data)

WHEEL_C = np.array([.50, 1.04, .80])
wheel_box = lambda a, b, s, c: a[0] > .26 and b[0] < .74 and a[1] > .81 and b[1] < 1.27 and a[2] > .66 and b[2] < .93

def extract_wheel():
    """the download wheel becomes Spin: leather pieces, satin spoke inserts, no oval"""
    n = 0
    for mat, finish, kept in (
        ('Interior_Matte_brown', 'XlWheel', True),
        ('Base_Nocolor', 'XlMetal', False),
        ('Steel', 'XlMetal', True),
        ('Trim', 'XlWheel', True),
    ):
        if ('body', mat) in GROUPS:
            P, N, I = join(GROUPS.pop(('body', mat)))
        elif mat in parts:
            P, N, I = parts[mat]
        else:
            continue
        lab, bx = boxes(P, I)
        gone = [l for l, (a, b) in bx.items() if wheel_box(a, b, b - a, (a + b) / 2)]
        m = np.isin(lab, gone); n += int(m.sum())
        if m.any():
            sp = take(P, N, I, m)
            add('Spin', finish, (sp[0] - WHEEL_C, sp[1], sp[2]))
        if kept and (~m).any():
            add('body', mat, take(P, N, I, ~m))
    print('wheel kept', n, 'triangles; oval left out')

extract_wheel()

# seats: keep every triangle, then split the saddle inserts on straight cuts (same places as the original cabin)
P, N, I = join(GROUPS.pop(('body', 'Trim')))
seat = piece(P, I, lambda a, b, s, m: s[1] > .9 and s[0] > .45 and a[1] < .5)
rest = take(P, N, I, ~seat)
P, N, I = take(P, N, I, seat)
for sx, half in [(sx, half) for sx in (-.47, -.30, .30, .47) for half in (-.105, .105)]:
    P, N, I = cut(P, N, I, sx + half)
for y0 in (.55, 1.22): P, N, I = cut(P, N, I, y0, 1)
c = P[I].mean(1)
cx = np.where(np.abs(c[:, 0]) > .3, np.sign(c[:, 0]) * .47, np.sign(c[:, 0]) * .30)
saddle = (np.abs(c[:, 0] - cx) < .105) & (c[:, 1] > .55) & (c[:, 1] < 1.22)
add('body', 'XlSaddle', take(P, N, I, saddle)); add('body', 'XlLeather', take(P, N, I, ~saddle))

def split(mat, fn):
    P, N, I = join(GROUPS.pop(('body', mat))); left = np.ones(len(I), bool)
    for key, m in fn(P, N, I):
        m = m & left; left &= ~m
        if m.any(): add('body', key, take(P, N, I, m))
    if left.any(): add('body', mat, take(P, N, I, left))

C = lambda P, I: P[I].mean(1)
add('body', 'Trim', rest)
split('Trim', lambda P, N, I: [
    ('XlMetal', piece(P, I, lambda a, b, s, m: b[1] < .52)),
    ('XlSoft', (C(P, I)[:, 2] > .9) & (C(P, I)[:, 1] < 1.27)),
    ('XlHead', (C(P, I)[:, 1] > 1.16) & (np.abs(C(P, I)[:, 0]) > .55)),
    ('XlSoft', np.ones(len(I), bool))])

P, N, I = join(GROUPS.pop(('body', 'Interior_Matte_brown')))
P, N, I = cut(P, N, I, .72, 1)
left = np.ones(len(I), bool)
for mat, m in [
    ('XlSoft', piece(P, I, lambda a, b, s, m: .3 < m[0] < .7 and b[2] > 1.2)),
    ('XlPiano', piece(P, I, lambda a, b, s, m: (abs(m[0]) < .1 and s[0] < .45 and b[1] < .98))),
    ('XlWood', piece(P, I, lambda a, b, s, m: m[0] < -.3 and m[2] > .95 and s[1] < .1)),
    ('XlMetal', piece(P, I, lambda a, b, s, m: m[1] > .93 and m[2] > .95 and s[0] < .2)),
    ('XlSaddle', C(P, I)[:, 1] > .72),
    ('XlDoor', np.ones(len(I), bool)),
]:
    m = m & left; left &= ~m
    if m.any(): add('body', mat, take(P, N, I, m))

for m in ('Trim_FrontDoor', 'Trim_RearDoor'):
    split(m, lambda P, N, I: [('XlPiano', piece(P, I, lambda a, b, s, m: b[1] > 1.6)), ('XlDoor', np.ones(len(I), bool))])
for m in ('Trim_Roof',):
    if ('body', m) in GROUPS:
        P, N, I = join(GROUPS.pop(('body', m))); add('body', 'XlHead', (P, N, I))
if ('body', 'Steel') in GROUPS:
    P, N, I = join(GROUPS.pop(('body', 'Steel'))); c = C(P, I)
    inside = (np.abs(c[:, 0]) < .90) & (c[:, 1] > .35) & (c[:, 1] < 1.74) & (c[:, 2] > -1.35) & (c[:, 2] < 1.25)
    if inside.any():
        add('body', 'Steel', take(P, N, I, inside))
        split('Steel', lambda P, N, I: [('XlHead', C(P, I)[:, 1] > 1.2), ('XlDoor', np.ones(len(I), bool))])
for m in ('Steel_FrontDoor', 'Steel_RearDoor', 'Steel_Roof'):
    if ('body', m) in GROUPS:
        P, N, I = join(GROUPS.pop(('body', m))); add('body', 'XlMetal', (P, N, I))
if ('body', 'Carpet') in GROUPS:
    P, N, I = join(GROUPS.pop(('body', 'Carpet'))); add('body', 'XlCarpet', (P, N, I))
for m in ('Base_Nocolor_Frontdoor', 'Base_Nocolor_RearDoor'):
    if ('body', m) in GROUPS:
        P, N, I = join(GROUPS.pop(('body', m))); add('body', 'XlDoor', (P, N, I))

# mirrors
if ('body', 'Mirror') in GROUPS:
    P, N, I = join(GROUPS.pop(('body', 'Mirror'))); c = C(P, I)
    add('MirrorL', 'mirror', take(P, N, I, c[:, 0] > .85))
    add('MirrorR', 'mirror', take(P, N, I, c[:, 0] < -.85))
    add('MirrorC', 'mirror', take(P, N, I, (np.abs(c[:, 0]) <= .85) & (c[:, 1] > 1.4)))
    left = (np.abs(c[:, 0]) <= .85) & (c[:, 1] <= 1.4)
    if left.any(): add('body', 'XlScreen', take(P, N, I, left))

# drop leftover source names
for k in [k for k in list(GROUPS) if not (k[1].startswith('Xl') or k[1] in ('Paint', 'mirror'))]:
    print('left out leftover', k, 'groups')
    GROUPS.pop(k)

def keep_full(P, N, I):
    """weld identical corners and keep the file's own normals"""
    _, first, inv = np.unique(np.round(np.hstack([P / .0001, N * 100])).astype(np.int64), axis=0, return_index=True, return_inverse=True)
    I = inv.ravel()[I]; I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])]
    used, back = np.unique(I, return_inverse=True)
    return P[first][used], N[first][used], back.reshape(-1, 3)

LOOK = {n: ([.125, .125, .125], 0, .6, 1) for n in
        ('XlLeather', 'XlSaddle', 'XlSoft', 'XlHead', 'XlDoor', 'XlPiano', 'XlMetal', 'XlCarpet', 'XlWheel', 'XlWood', 'XlScreen')}
LOOK['Paint'] = ([.095, .10, .108], .35, .32, 1)
LOOK['mirror'] = ([.3, .31, .33], .85, .15, 1)

out = {'asset': {'version': '2.0', 'generator': 'tools/make-xlt-cabin-v2.py', 'copyright': 'blarg, CC BY 4.0 (modified)'},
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
    col, met, rough, op = LOOK[name]
    m = {'name': name, 'doubleSided': True, 'pbrMetallicRoughness': {'baseColorFactor': list(col) + [op], 'metallicFactor': met, 'roughnessFactor': rough}}
    out['materials'].append(m); matmap[name] = len(out['materials']) - 1
    return matmap[name]

def node(name, mats, translation):
    all_p = np.vstack([v[0] for v in mats.values()]); lo, hi = all_p.min(0), all_p.max(0)
    centre = (lo + hi) / 2; s = max((hi - lo).max() / 2 / 32767, 1e-9)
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

tree, before, after = {}, 0, 0
for (grp, mat), lst in GROUPS.items():
    P, N, I = join(lst)
    if not len(I): continue
    before += len(I)
    P, N, I = keep_full(P, N, I)
    after += len(I)
    print('  %-10s %-16s %6d' % (grp, mat, len(I)))
    tree.setdefault(grp, {})[mat] = (P, N, I)
for grp, mats in tree.items():
    node(grp, mats, WHEEL_C if grp == 'Spin' else (0, 0, 0))

while len(body) % 4: body.append(0)
out['buffers'] = [{'byteLength': len(body)}]
js = json.dumps(out, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
with open(OUT, 'wb') as f:
    f.write(b'glTF' + struct.pack('<II', 2, 28 + len(js) + len(body)))
    f.write(struct.pack('<I', len(js)) + b'JSON' + js)
    f.write(struct.pack('<I', len(body)) + b'BIN\x00' + bytes(body))
print(f'{OUT}: {before} -> {after} triangles, {(28 + len(js) + len(body)) / 1e6:.1f} MB')
