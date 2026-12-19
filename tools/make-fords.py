#!/usr/bin/env python3
"""Builds the three Ford models from Sketchfab downloads, which are not in the repo.

  xlt     models/explorer-xlt.glb   "2020 Ford Explorer XLT" by blarg, CC BY 4.0
          https://sketchfab.com/3d-models/2020-ford-explorer-xlt-ba986f9f9c44426ca7d5e91831b2c98d
  st      models/explorer-st.glb    "Ford Explorer ST" by David_Holiday, CC BY 4.0
          https://sketchfab.com/3d-models/ford-explorer-st-a47d2d8c83b44d348329dba8f92d1adc
  raptor  models/raptor.glb         "2024 Ford F-150 Raptor R" by VTX, CC BY-NC-SA 4.0 (non-commercial, share alike;
          the built file is a modified copy under the same licence)
          https://sketchfab.com/3d-models/2024-ford-f-150-raptor-r-9fbd01c5acfb45e7a7bbdf4c8e2c4aa8

  python3 tools/make-fords.py xlt|st|raptor path/to/unzipped/scene.gltf out.glb
  python3 tools/make-fords.py xltcab        ... models/explorer-xlt-cabin.glb, the XLT's interior for the seat view

Same conventions as tools/make-aviator.py (metres, front +z, ground y 0, driver +x, Wheel_* nodes, "Spin",
MirrorL/R/C, attributes quantized). Badges, lettering and number plates are left out; textures become flat colours.
Needs numpy, scipy, Pillow and fast_simplification."""
import json, os, re, struct, sys
import numpy as np
import fast_simplification as fs
from PIL import Image

CAR, SRC, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
CAB = CAR == 'xltcab'                       # the XLT's own interior, for the view from the seat
if CAB: CAR = 'xlt'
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


LENGTH = {'xlt': 5.05, 'st': 5.05, 'raptor': 5.91}[CAR]
PAINT = {'xlt': [.095, .10, .108], 'st': [.045, .062, .09], 'raptor': [.06, .072, .09]}[CAR]

def lin(c): return np.power(np.clip(c, 0, 1), 2.2)
def texture(mat):
    t = mat.get('pbrMetallicRoughness', {}).get('baseColorTexture')
    if not t: return None
    img = g['images'][g['textures'][t['index']]['source']]['uri']
    return np.asarray(Image.open(os.path.join(DIR, img)).convert('RGB'), float) / 255

def short(n):
    return re.sub(r'_(?=[0-9a-f]*[a-f])[0-9a-f]{6,8}(?![0-9]).*$', '', n.replace('2020_Ford_Explorer_ST_', ''))

parts, SRCLOOK = {}, {}                          # material -> [(P, N, I)]
def walk(i, T, chain):
    nd = g['nodes'][i]; M = T @ local(nd); chain = chain + [nd.get('name', '')]
    if 'mesh' in nd:
        for p in g['meshes'][nd['mesh']]['primitives']:
            at = p['attributes']; P = acc(at['POSITION']).astype(float); N = acc(at['NORMAL']).astype(float)
            I = acc(p['indices']).ravel().astype(np.int64).reshape(-1, 3)
            P = P @ M[:3, :3].T + M[:3, 3]
            N = N @ np.linalg.inv(M[:3, :3]); N /= np.maximum(np.linalg.norm(N, axis=1)[:, None], 1e-9)
            if np.linalg.det(M[:3, :3]) < 0: I = I[:, ::-1]
            mat = g['materials'][p['material']]; name = short(mat['name'])
            tex = texture(mat); pb = mat.get('pbrMetallicRoughness', {})
            if name not in SRCLOOK:
                c = lin(np.array(pb.get('baseColorFactor', [1, 1, 1, 1])[:3]))
                if tex is not None: c = c * lin(np.median(tex.reshape(-1, 3), 0))
                SRCLOOK[name] = (c.tolist(), min(.6, pb.get('metallicFactor', .2) or .2), .55, 1)
            if CAR == 'raptor' and name == 'Light' and tex is not None:       # the lamps share one picture: sort by its colour
                uv = acc(at['TEXCOORD_0']).astype(float)[I].mean(1) % 1
                h, w = tex.shape[:2]; col = tex[(uv[:, 1] * h).astype(int) % h, (uv[:, 0] * w).astype(int) % w]
                r, gr, b = col.T
                red = (r > .35) & (gr < .25) & (b < .25); amber = (r > .35) & (gr >= .25) & (gr < .62) & (b < .3)
                for nm, m in (('LampRed', red), ('LampAmber', amber), ('LampClear', ~red & ~amber)):
                    if m.any(): parts.setdefault(nm, []).append((P, N, I[m]))
                continue
            parts.setdefault(name, []).append((P, N, I))
    for c in nd.get('children', []): walk(c, M, chain)
for r in g['scenes'][0]['nodes']: walk(r, np.eye(4), [])
def join(lst):
    off = 0; Ps, Ns, Is = [], [], []
    for P, N, I in lst:
        Ps.append(P); Ns.append(N); Is.append(I + off); off += len(P)
    return np.vstack(Ps), np.vstack(Ns), np.vstack(Is)
parts = {k: join(v) for k, v in parts.items()}
def used(P, N, I):
    u, inv = np.unique(I, return_inverse=True); return P[u], N[u], inv.reshape(-1, 3)
parts = {k: used(*v) for k, v in parts.items()}


allP = np.vstack([v[0] for v in parts.values()])
lo, hi = allP.min(0), allP.max(0)
SCALE = LENGTH / (hi[2] - lo[2])
for P, N, I in parts.values():
    P[:, 2] -= (lo[2] + hi[2]) / 2; P[:, 1] -= lo[1]
# centre across the car on the widest painted part (a mirror or aerial on one side would push the middle off)
paintname = {'xlt': 'Base_Roof', 'st': 'Chocofur_Free_Car_02_Exterior_01', 'raptor': 'RaptorPaaint'}[CAR]
cx = (parts[paintname][0][:, 0].min() + parts[paintname][0][:, 0].max()) / 2
for P, N, I in parts.values():
    P[:, 0] -= cx; P *= SCALE
print('size', np.round((hi - lo) * SCALE, 3), 'centre x', round(float(cx), 4))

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
tyre = next(k for k in parts if k == {'xlt': 'Rubber', 'st': 'wire_080080080', 'raptor': 'tire'}[CAR])
hub = {'xlt': 'material', 'st': 'Logos_wire_155000000', 'raptor': 'tire'}[CAR]
P = parts[hub][0]
WHEELS = {}
for sx, nx in ((1, 'L'), (-1, 'R')):
    for sz, nz in ((1, 'F'), (-1, 'R')):
        q = P[(P[:, 0] * sx > .55) & (P[:, 2] * sz > .8) & (P[:, 1] < 1.0)]
        c = (q.min(0) + q.max(0)) / 2
        R = c[1]                                  # the tyre stands on the ground
        WHEELS['Wheel_' + nz + nx] = (c, R, (q.max(0) - q.min(0))[0])
for a in ('F', 'R'):      # the two sides are alike; take the left one's measure for both
    c, R, w = WHEELS['Wheel_' + a + 'L']; WHEELS['Wheel_' + a + 'R'] = (c * [-1, 1, 1], R, w)
print('wheels', {k: (np.round(c, 3).tolist(), round(float(r), 3)) for k, (c, r, w) in WHEELS.items()})

GROUPS = {}
def add(group, mat, data):
    if len(data[2]): GROUPS.setdefault((group, mat), []).append(data)

for name, (P, N, I) in parts.items():
    lab, bx = boxes(P, I)
    taken = np.zeros(len(I), bool)
    for wn, (c, R, w) in WHEELS.items():
        d = np.hypot(P[:, 1] - c[1], P[:, 2] - c[2])
        inside = (d < R * 1.04) & (np.abs(P[:, 0] - c[0]) < .24)
        bad = set(lab[~inside[I].all(1)].tolist())
        m = ~np.isin(lab, list(bad)) & ~taken
        if m.any(): Pw, Nw, Iw = take(P, N, I, m); add(wn, name, (Pw - c, Nw, Iw)); taken |= m
    if (~taken).any(): add('body', name, take(P, N, I, ~taken))

def move(old, new, group='body', where=None):
    """rename a material (or part of it, by triangle centres) in one group"""
    k = (group, old)
    if k not in GROUPS: return
    P, N, I = join(GROUPS.pop(k)); m = np.ones(len(I), bool) if where is None else where(P[I].mean(1))
    if m.any() and new: add(group, new, take(P, N, I, m))
    if (~m).any(): add(group, old, take(P, N, I, ~m))

def drop(mats, inside, note):
    """leave out whole pieces (by their box) of the named materials"""
    n = 0
    for mat in mats:
        k = ('body', mat)
        if k not in GROUPS: continue
        P, N, I = join(GROUPS.pop(k)); lab, bx = boxes(P, I)
        gone = [l for l, (a, b) in bx.items() if inside(a, b)]
        m = np.isin(lab, gone); n += int(m.sum())
        if (~m).any(): add('body', mat, take(P, N, I, ~m))
    print('left out:', note, n, 'triangles')

names = lambda rx: [m for (grp, m) in list(GROUPS) if grp == 'body' and re.search(rx, m)]
rear = lambda c: c[:, 2] < -1.2
front = lambda c: c[:, 2] > 1.2
if CAR == 'xlt':
    for m in names(r'^(Logo|LicensePlate)$'): GROUPS.pop(('body', m))
    for grp, m in list(GROUPS):
        if re.match(r'Base_(FrontDoor|RearDoor|Hood|Bumper|RearFender|Roof|Trunk)$', m): move(m, 'Paint', grp)
        elif m == 'Logo': GROUPS.pop((grp, m))
    for m in names(r'^Base_Nocolor'): move(m, 'BlackPlastic')
    for m in ('Glass_Roof', 'Glass_FrontDoor'): move(m, 'Glass')
    for m in names(r'^Glass_Tint'): move(m, 'Privacy')
    move('Glass', 'LampCover', where=lambda c: (c[:, 1] < 1.45) & (c[:, 2] < -1.9))
    move('Glass_Bumper', 'LampCover'); move('Headlight', 'Headlight_lamp'); move('Headlight_2', 'Headlight_lamp')
    move('Backlight', 'Taillight'); move('Backlight2', 'Reflector'); move('Radiator', 'BlackPlastic')
elif CAR == 'st':
    for m in names(r'Logos_wire_019'): GROUPS.pop(('body', m))
    letters = lambda a, b: max(b - a) < .2 and ((a[2] > 2.0 and a[1] > .93 and abs(a[0]) < .6 and b[1] - a[1] < .07)        # along the hood's edge
                                                or (a[2] > 2.2 and .7 < a[1] < .95 and .2 < abs(a[0]) < .6 and max(b - a) < .09)   # "ST" in the grille
                                                or (b[2] < -2.2 and .6 < a[1] < 1.0 and .25 < abs(a[0]) < .75 and max(b - a) < .09))  # "ST" on the tailgate
    drop(names(r'^(Logos_wire|wire_1151|wire_1741)'), letters, 'lettering')
    oval = lambda a, b: abs(a[0] + b[0]) / 2 < .06 and b[0] - a[0] < .24 and b[1] - a[1] < .11 and (
        (.86 < (a[1] + b[1]) / 2 < .98 and b[2] > 2.35) or (1.21 < (a[1] + b[1]) / 2 < 1.33 and a[2] < -2.3))
    drop(names(r'^Logos_wire'), oval, 'ovals')
    backing = lambda a, b: abs(a[0] + b[0]) / 2 < .03 and b[0] - a[0] < .3 and .86 < (a[1] + b[1]) / 2 < .96 and b[1] - a[1] < .16 and b[2] > 2.3
    embossed = lambda a, b: b[2] < -2.25 and 1.1 < (a[1] + b[1]) / 2 < 1.25 and b[0] - a[0] < .14 and b[1] - a[1] < .09 and abs(a[0] + b[0]) / 2 < .45
    drop(names(r'^wire_0800'), lambda a, b: backing(a, b) or embossed(a, b), 'oval backing and tailgate letters')
    for m in names(r'^Chocofur_Free_Car_02_Exte'): move(m, 'Paint')
    for m in names(r'^Chocofur_Free_Car_02_Glass_02'):
        move(m, 'Taillight', where=rear); move(m, 'LampCover')
    for m in names(r'^Chocofur_Free_Car_02_Glass_0[13]'):
        move(m, 'Privacy', where=lambda c: (c[:, 2] < -.45) & (c[:, 1] < 1.6)); move(m, 'Glass')
    move('wire_110012012', 'Reflector'); move('wire_188075000', 'Amber'); move('wire_174174174', 'Headlight_lamp')
elif CAR == 'raptor':
    for m in ('Logo', 'Logo_D'): drop([m], lambda a, b: True, m)
    move('RaptorPaaint', 'Paint')
    move('LampRed', 'Taillight', where=rear)
    move('LampRed', 'Amber', where=front)                       # the grille and bumper markers are amber
    # the maker's name across the grille and tailgate (separate flat letters), and the small badges low on the tailgate
    lettering = lambda a, b: max(abs(a[2]), abs(b[2])) > 2.82 and b[2] - a[2] < .08 and b[0] - a[0] < .34 and b[1] - a[1] < .12 and (
        (1.02 < (a[1] + b[1]) / 2 < 1.18 and abs(a[0] + b[0]) / 2 < .6) or (a[2] < 0 and .98 < (a[1] + b[1]) / 2 < 1.12 and abs(a[0] + b[0]) / 2 < .85))
    drop(names(r'.'), lettering, 'lettering')
    move('LampAmber', 'Amber')
    move('LampClear', 'Headlight_lamp', where=front); move('LampClear', 'ReverseLens')
    move('Raptordummy_material_3_024', 'Amber'); move('Light_glass', 'LampCover'); move('Window', 'Privacy', where=lambda c: c[:, 2] < -.35); move('Window', 'Glass')
    move('Dashb', 'ScreenBlack')

# ---- the XLT's ovals are part of the grille and tailgate meshes: cut by place, and a plain grille bar closes the gap in front
def cut(inside, note):
    n = 0
    for k in [k for k in GROUPS if k[0] == 'body' and k[1] not in ('Paint', 'Glass', 'Privacy')]:
        P, N, I = join(GROUPS.pop(k)); c = P[I].mean(1); m = inside(c); n += int(m.sum())
        if (~m).any(): add('body', k[1], take(P, N, I, ~m))
    print('left out:', note, n, 'triangles')

def box(x, y, z):
    P, N, I = [], [], []
    lo, hi = np.array([x[0], y[0], z[0]]), np.array([x[1], y[1], z[1]])
    for ax in range(3):
        for side in (0, 1):
            u, v = (ax + 1) % 3, (ax + 2) % 3; n = np.zeros(3); n[ax] = 1 if side else -1; base = len(P)
            for a, b in ((0, 0), (1, 0), (1, 1), (0, 1)):
                q = lo.copy(); q[ax] = (hi if side else lo)[ax]; q[u] = (hi if a else lo)[u]; q[v] = (hi if b else lo)[v]; P.append(q); N.append(n)
            I += [[base, base + 1, base + 2], [base, base + 2, base + 3]] if side else [[base, base + 2, base + 1], [base, base + 3, base + 2]]
    return np.array(P), np.array(N), np.array(I)

if CAR == 'xlt':
    front_oval = lambda c: ((c[:, 0] / .15) ** 2 + ((c[:, 1] - .93) / .075) ** 2 < 1) & (c[:, 2] > 2.25)
    zs = [c[:, 2].max() for k, v in GROUPS.items() if k == ('body', 'Steel_Bumper') for P, N, I in v for c in [P[I].mean(1)[front_oval(P[I].mean(1))]] if len(c)]
    cut(front_oval, 'front oval')
    if zs: add('body', 'Steel_Bumper', box((-.2, .2), (.895, .965), (max(zs) - .07, max(zs) - .025)))
    cut(lambda c: ((c[:, 0] / .11) ** 2 + ((c[:, 1] - 1.28) / .06) ** 2 < 1) & (c[:, 2] < -2.36), 'rear oval')

if CAR == 'raptor':                                  # the name is also pressed into the grille and tailgate: a plain band over each
    for z in ((2.855, 2.93), (-2.925, -2.855)):
        add('body', 'BlackPlastic', box((-.6, .6), (1.022, 1.18), z))

# ---- the steering wheel (the Raptor's own cabin is the view from the seat)
def split_steering():
    found, cache = [], {}
    for grp, mat in list(GROUPS):
        if grp != 'body': continue
        P, N, I = join(GROUPS[(grp, mat)]); lab, bx = boxes(P, I); cache[(grp, mat)] = (P, N, I, lab, bx)
        for l, (a, b) in bx.items():
            size = b - a; c = (a + b) / 2
            if .34 < size[0] < .45 and .2 < size[1] < .45 and .2 < c[0] < .65 and 1.0 < c[1] < 1.6 and -.2 < c[2] < 1.2: found.append((size[0], c, size, mat))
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
STEER_C = split_steering() if CAR == 'raptor' else None

if CAR == 'raptor':
    P, N, I = join(GROUPS.pop(('body', 'mirror'))); lab, bx = boxes(P, I)
    for l, (a, b) in bx.items():
        c = (a + b) / 2; m = lab == l
        node_name = 'MirrorC' if abs(c[0]) < .2 else 'MirrorL' if c[0] > 0 else 'MirrorR'
        print(node_name, 'glass at', np.round(c, 3), 'size', np.round(b - a, 3))
        add(node_name, 'mirror', take(P, N, I, m))
def cabin():
    """the XLT's seat view: road wheels, lamps and glass left out; the interior sorted into named finishes (the game
    gives each its colour and grain, cockpit.js xlMat); the steering wheel becomes "Spin"; the oval on it is left out"""
    for k in [k for k in GROUPS if k[0] != 'body' or k[1] in ('Glass', 'Privacy', 'LampCover', 'Taillight', 'Reflector', 'Headlight_lamp',
                                                                'Rubber', 'Brake', 'material', 'Steel_Bumper', 'Trim_Bumper')]: GROUPS.pop(k)
    def split(mat, fn):
        """fn(P, N, I) -> {new group or (group, material): triangle mask}"""
        P, N, I = join(GROUPS.pop(('body', mat))); left = np.ones(len(I), bool)
        for key, m in fn(P, N, I):
            m = m & left; left &= ~m
            if m.any(): add(*(key if isinstance(key, tuple) else ('body', key)), take(P, N, I, m))
        if left.any(): add('body', mat, take(P, N, I, left))
    def piece(P, I, test):
        lab, bx = boxes(P, I); return np.isin(lab, [l for l, (a, b) in bx.items() if test(a, b, b - a, (a + b) / 2)])
    wheel_box = lambda a, b, s, c: a[0] > .26 and b[0] < .74 and a[1] > .81 and b[1] < 1.27 and a[2] > .66 and b[2] < .93
    badge = lambda a, b, s, c: abs(c[0] - .5) < .05 and 1.02 < c[1] < 1.09 and .73 < c[2] < .82 and s[0] < .1 and s[1] < .05
    for grp, mat in [k for k in list(GROUPS) if k[1] not in ('Paint', 'Mirror', 'Carpet', 'Trim')]:
        split(mat, lambda P, N, I: [(('Drop', 'x'), piece(P, I, badge)), (('Spin', 'XlWheel'), piece(P, I, wheel_box))] if len(I) else [])
    GROUPS.pop(('Drop', 'x'), None)
    C = lambda P, I: P[I].mean(1)
    split('Paint', lambda P, N, I: [(('Drop', 'x'), C(P, I)[:, 1] > 1.45)])      # the outer roof and pillars: they poked through the lining
    GROUPS.pop(('Drop', 'x'), None)
    def mirrors(P, N, I):
        c = C(P, I)
        return [(('MirrorL', 'mirror'), c[:, 0] > .85), (('MirrorR', 'mirror'), c[:, 0] < -.85),
                (('MirrorC', 'mirror'), c[:, 1] > 1.4), ('XlScreen', c[:, 1] <= 1.4)]
    split('Mirror', mirrors)
    # The seats are thinned as ONE piece and only then coloured. Thinned as two, the saddle inserts and the black leather
    # pulled apart and left ragged dark wedges along every seam.
    def cut(P, N, I, x0, ax=0):
        """split the triangles that cross the plane where axis ax = x0, so a colour change there is a straight line"""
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
    P, N, I = join(GROUPS.pop(('body', 'Trim')))
    seat = piece(P, I, lambda a, b, s, m: s[1] > .9 and s[0] > .45 and a[1] < .5)
    rest = take(P, N, I, ~seat)
    P, N, I = decimate(*take(P, N, I, seat), .3, 4)
    seats = [(sx, half) for sx in (-.47, -.30, .30, .47) for half in (-.105, .105)]
    for sx, half in seats: P, N, I = cut(P, N, I, sx + half)
    for y0 in (.55, 1.22): P, N, I = cut(P, N, I, y0, 1)
    c = P[I].mean(1)
    cx = np.where(np.abs(c[:, 0]) > .3, np.sign(c[:, 0]) * .47, np.sign(c[:, 0]) * .30)
    # chosen by place alone: the quilting is layered, and any test of which way a face points left teeth along the edges
    saddle = (np.abs(c[:, 0] - cx) < .105) & (c[:, 1] > .55) & (c[:, 1] < 1.22)
    add('pre', 'XlSaddle', take(P, N, I, saddle)); add('pre', 'XlLeather', take(P, N, I, ~saddle))    # "pre": already thinned
    def trim(P, N, I):
        c = C(P, I); rail = piece(P, I, lambda a, b, s, m: b[1] < .52)
        return [('XlMetal', rail),
                ('XlSoft', (c[:, 2] > .9) & (c[:, 1] < 1.27)), ('XlHead', (c[:, 1] > 1.16) & (np.abs(c[:, 0]) > .55)), ('XlSoft', np.ones(len(I), bool))]
    add('body', 'Trim', rest); split('Trim', trim)
    def lower(P, N, I):
        c = C(P, I); column = piece(P, I, lambda a, b, s, m: .3 < m[0] < .7 and b[2] > 1.2)
        return [('XlSoft', column), ('XlPiano', piece(P, I, lambda a, b, s, m: (abs(m[0]) < .1 and s[0] < .45 and b[1] < .98))),
                ('XlWood', piece(P, I, lambda a, b, s, m: m[0] < -.3 and m[2] > .95 and s[1] < .1)),
                ('XlMetal', piece(P, I, lambda a, b, s, m: m[1] > .93 and m[2] > .95 and s[0] < .2)),
                ('XlSaddle', c[:, 1] > .72), ('XlDoor', np.ones(len(I), bool))]
    # the brown lower dash and doors: thinned as one, then cut along y = .72 so the colour ends in a straight line
    P, N, I = decimate(*join(GROUPS.pop(('body', 'Interior_Matte_brown'))), .2, 4)
    P, N, I = cut(P, N, I, .72, 1)
    left = np.ones(len(I), bool)
    for mat, m in lower(P, N, I):
        m = m & left; left &= ~m
        if m.any(): add('pre', mat, take(P, N, I, m))
    def door(P, N, I):
        c = C(P, I); frame = piece(P, I, lambda a, b, s, m: b[1] > 1.6)
        return [('XlPiano', frame), ('XlDoor', np.ones(len(I), bool))]                     # one finish: a split by height left a ragged edge
    for m in ('Trim_FrontDoor', 'Trim_RearDoor'): split(m, door)
    for m in ('Trim_Roof', 'Base_Roof'):
        if ('body', m) in GROUPS: move(m, 'XlHead')
    for m in names(r'^Steel(_(FrontDoor|RearDoor|Wheel))?$'):
        if m == 'Steel': split(m, lambda P, N, I: [('XlHead', C(P, I)[:, 1] > 1.2), ('XlDoor', np.ones(len(I), bool))])
        else: move(m, 'XlMetal')
    move('Carpet', 'XlCarpet')
    for m in names(r'^(BlackPlastic|Trim_|Steel_|Paint$)'):
        if m != 'Paint': move(m, 'XlDoor')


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

KEEP = {'xlt': {'Paint': .3, 'Trim': .06, 'Rubber': .04, 'Trim_RearFender': .1, 'Trim_Bumper': .14, 'Steel': .06, 'material': .2,
                'BlackPlastic': .12, 'Trim_FrontDoor': .14, 'Trim_RearDoor': .14, 'Trim_Trunk': .18, 'Trim_Roof': .2, 'Trim_Hood': .25,
                'Steel_Bumper': .4, 'Glass': .2, 'Privacy': .2, 'LampCover': .25, 'Interior_Matte_brown': .2, 'Carpet': .4},
        'st': {}, 'raptor': {'tire': .5, 'Exhaust': .35, 'RaptorENG_Plastic': .2, 'Metal_Int': .3, 'RaptorMETAL_ENG': .4}}[CAR]

if CAB: KEEP = {'XlLeather': .16, 'XlSaddle': .5, 'XlSoft': .4, 'XlHead': .7, 'XlDoor': .34, 'XlPiano': .5, 'XlMetal': .4,
                'XlCarpet': .6, 'Paint': .12}
# name -> (linear colour, metalness, roughness, opacity)
LOOK = {'Paint': (PAINT, .35, .32, 1), 'Glass': ([.03, .04, .05], 0, .05, .26), 'Privacy': ([0, 0, 0], 0, .05, .7),
        'LampCover': ([.5, .55, .6], 0, .05, .2), 'Taillight': ([.35, .01, .01], .1, .2, 1), 'Reflector': ([.22, .005, .005], .2, .3, 1),
        'Amber': ([.6, .24, .005], .1, .25, 1), 'LampAmber': ([.6, .24, .005], .1, .25, 1), 'Headlight_lamp': ([.55, .57, .6], .7, .2, 1),
        'ReverseLens': ([.45, .46, .48], .5, .2, 1), 'LampRed': ([.3, .008, .008], .2, .3, 1), 'LampClear': ([.3, .31, .33], .6, .25, 1), 'BlackPlastic': ([.012, .012, .013], 0, .6, 1), 'ScreenBlack': ([.004, .005, .006], .2, .15, 1),
        'mirror': ([.3, .31, .33], .85, .15, 1), 'Rubber': ([.01, .01, .011], 0, .9, 1), 'tire': ([.01, .01, .011], 0, .9, 1)}
LOOK.update({'Xl' + n: ([v / 8 for v in (1, 1, 1)], 0, .6, 1) for n in ('Leather', 'Saddle', 'Soft', 'Head', 'Door', 'Piano', 'Metal', 'Carpet', 'Wheel', 'Wood', 'Screen')})
if CAR == 'st':
    LOOK.update({'wire_080080080': ([.008, .008, .009], 0, .65, 1), 'Logos_wire_080080080': ([.006, .006, .007], .2, .35, 1),
                 'Logos_wire_155000000': ([.02, .02, .024], .8, .3, 1), 'wire_155000000': ([.35, .01, .01], .2, .4, 1),
                 'wire_187200200': ([.45, .46, .48], .8, .3, 1), 'wire_115115115': ([.2, .2, .22], .7, .35, 1),
                 'Logos_wire_115115115': ([.015, .015, .017], .5, .4, 1), 'wire_127127127': ([.6, .6, .62], .3, .3, 1)})
if CAR == 'xlt':
    LOOK.update({'material': ([.02, .02, .023], .8, .3, 1), 'Steel_Bumper': ([.3, .31, .33], .8, .3, 1),
                 'Trim': ([.012, .012, .013], 0, .7, 1)})
if CAR == 'raptor':
    LOOK.update({'Rim_T': ([.02, .02, .022], .7, .35, 1), 'material': ([.015, .015, .016], .5, .45, 1),
                 'Leather_Int': ([.02, .02, .021], 0, .55, 1), 'costuras': ([.3, .01, .01], 0, .6, 1)})

out = {'asset': {'version': '2.0', 'generator': 'tools/make-fords.py', 'copyright': {'xlt': 'blarg, CC BY 4.0', 'st': 'David_Holiday, CC BY 4.0', 'raptor': 'VTX, CC BY-NC-SA 4.0'}[CAR] + ' (modified)'},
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
    col, met, rough, op = LOOK.get(name) or SRCLOOK[name]
    m = {'name': name.replace('Trim', 'Dark'), 'doubleSided': True, 'pbrMetallicRoughness': {'baseColorFactor': list(col) + [op], 'metallicFactor': met, 'roughnessFactor': rough}}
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

if CAB: cabin()
tree, before, after = {}, 0, 0
for (grp, mat), lst in GROUPS.items():
    P, N, I = join(lst)
    if not len(I): continue
    before += len(I)
    n0 = len(I)
    if CAB and grp == 'Spin': P = P - np.array([.50, 1.04, .80])
    P, N, I = decimate(P, N, I, 1 if grp.startswith('Mirror') or grp == 'pre' else KEEP.get(mat, 1), 1 if mat == 'Paint' else 4)
    after += len(I)
    print('  %-10s %-24s %7d -> %6d' % (grp, mat, n0, len(I)))
    tree.setdefault(grp, {})[mat] = (P, N, I)
for grp, mats in tree.items():
    node(grp, mats, WHEELS[grp][0] if grp in WHEELS else (.50, 1.04, .80) if grp == 'Spin' and CAB else STEER_C if grp == 'Spin' else (0, 0, 0))

while len(body) % 4: body.append(0)
out['buffers'] = [{'byteLength': len(body)}]
js = json.dumps(out, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
with open(OUT, 'wb') as f:
    f.write(b'glTF' + struct.pack('<II', 2, 28 + len(js) + len(body)))
    f.write(struct.pack('<I', len(js)) + b'JSON' + js)
    f.write(struct.pack('<I', len(body)) + b'BIN\x00' + bytes(body))
print(f'{OUT}: {before} -> {after} triangles, {(28 + len(js) + len(body)) / 1e6:.1f} MB')
