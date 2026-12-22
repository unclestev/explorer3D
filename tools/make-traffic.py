#!/usr/bin/env python3
"""Light traffic copies of the driveable 3D cars (models/traffic/), made from the car files in models/.
   python -I tools/make-traffic.py [key ...]        (needs numpy, Pillow; `cryptography` for the Model X)
Writes <key>.glb (near, about 16k triangles) and <key>-far.glb (about 5k), and pictures of both in tools/_ref/traffic/.
The Model X source is licensed, so its copies are then packed:  node tools/pack-model.js models/traffic/modelx*.glb
Steps: 1. read the car, body and four wheels apart.  2. keep only what can be seen from outside (glass counts as
solid, so the whole interior goes).  3. thin with one mesh per part and a material on each triangle, holding every
open edge and colour boundary (thinning each material on its own tore holes in the downloaded cars).
Licences follow the source car (js/enh/credits.js): these are modified copies of the same models."""
import sys, os, re, json, struct, gzip, heapq, math
import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'models', 'traffic')
PICS = os.path.join(ROOT, 'tools', '_ref', 'traffic')
CARS = {'explorer': 'explorer-st.glb', 'explorerxlt': 'explorer-xlt.glb', 'raptor': 'raptor.glb', 'escalade': 'escalade.glb', 'navi19': 'navigator-2019.glb',
        'navi23': 'navigator-2023.glb', 'aviator': 'aviator.glb', 'javelin3d2': 'javelin-amx-v3.glb', 'muscle70': 'muscle-70s.glb',
        'modely': 'model-y.glb', 'modelx': 'model-x.bin', 'expedition': 'expedition.glb', 'snowplow': 'snowplow.glb',
        'garbage': 'garbage.glb', 'garbage2': 'garbage2.glb'}
NEAR = (16000, 1100)        # triangles: whole car, each wheel
FAR = (5000, 260)

# ---------------------------------------------------------------- reading
def load(path):
    b = open(path, 'rb').read()
    if path.endswith('.bin'):
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM
        key = re.search(r"PACKKEY='([0-9a-f]{64})'", open(os.path.join(ROOT, 'js', 'game.js'), encoding='utf8').read()).group(1)
        b = gzip.decompress(AESGCM(bytes.fromhex(key)).decrypt(b[:12], b[12:], None))
    n = struct.unpack_from('<I', b, 12)[0]
    j = json.loads(b[20:20 + n]); o = 20 + n
    return j, b[o + 8:o + 8 + struct.unpack_from('<I', b, o)[0]]

def acc(j, bn, i):
    a = j['accessors'][i]; bv = j['bufferViews'][a['bufferView']]
    dt = {5120: 'i1', 5121: 'u1', 5122: '<i2', 5123: '<u2', 5125: '<u4', 5126: '<f4'}[a['componentType']]
    k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
    off = bv.get('byteOffset', 0) + a.get('byteOffset', 0); sz = np.dtype(dt).itemsize * k; st = bv.get('byteStride', sz)
    raw = np.frombuffer(bn, np.uint8, st * (a['count'] - 1) + sz, off)
    if st != sz: raw = raw[(np.arange(a['count'])[:, None] * st + np.arange(sz)).ravel()]
    return np.frombuffer(raw.tobytes(), dt).reshape(a['count'], k)

def local(n):
    if 'matrix' in n: return np.array(n['matrix']).reshape(4, 4).T
    x, y, z, w = n.get('rotation', [0, 0, 0, 1])
    R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                  [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                  [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
    M = np.eye(4); M[:3, :3] = R * np.array(n.get('scale', [1, 1, 1])); M[:3, 3] = n.get('translation', [0, 0, 0])
    return M

def material(m):
    """(class, linear colour), or None for a clear cover that only hides what is behind it"""
    n = m.get('name', ''); pb = m.get('pbrMetallicRoughness', {})
    col = tuple(round(c, 3) for c in pb.get('baseColorFactor', [1, 1, 1, 1])[:3])
    if 'baseColorTexture' in pb and re.search(r'tyre|tire', n, re.I): col = (.012, .012, .013)      # textured rubber
    if re.search(r'lampcover|^lens$|lensclear|glass_lens', n, re.I): return None
    if re.search(r'^paint$', n, re.I): return ('paint', col)
    if re.search(r'tail|redlens|lensred|glass_red', n, re.I): return ('tail', col)
    if re.search(r'head.*(light|lamp)|^headlight|^lampf', n, re.I): return ('head', col)
    if re.search(r'glass|privacy', n, re.I): return ('glass', (.02, .03, .045))
    if pb.get('metallicFactor', 1) >= .5 or re.search(r'chrome|lug|rotor', n, re.I): return ('shiny', col)
    return ('matte', col)

def read(path):
    """{'body' or wheel name: (P, F, mat index per face)}, the materials, wheel centres, paint metal/rough"""
    j, bn = load(path)
    mats, parts, centres, paint = [], {}, {}, (.3, .4)
    def walk(i, M, part):
        nonlocal paint
        n = j['nodes'][i]; M = M @ local(n); nm = n.get('name', '')
        if part == 'body' and re.match('wheel', nm, re.I) and not re.search('well|arch|house|steer', nm, re.I) and abs(M[0, 3]) > .2:
            part = nm; centres[part] = M[:3, 3].copy()
        if re.match('cabintrim', nm, re.I): return          # shown from the driver's seat only
        if 'mesh' in n:
            for pr in j['meshes'][n['mesh']]['primitives']:
                m = j['materials'][pr['material']]; k = material(m)
                if k is None: continue
                if k[0] == 'paint':
                    pb = m.get('pbrMetallicRoughness', {}); paint = (pb.get('metallicFactor', 1), pb.get('roughnessFactor', 1))
                if k not in mats: mats.append(k)
                P = acc(j, bn, pr['attributes']['POSITION']).astype(float) @ M[:3, :3].T + M[:3, 3]
                # thin layers closer than the thinning grid would merge and blotch: stand the paint just off what lies
                # under it, and lamps and stripes just off the paint
                lift = .03 if re.search('stripe', m.get('name', ''), re.I) else .018 if k[0] in ('tail', 'head') else .008 if k[0] == 'paint' else 0
                if lift:
                    nr = acc(j, bn, pr['attributes']['NORMAL']).astype(float) @ np.linalg.inv(M[:3, :3])
                    nr[(nr * (P - np.c_[0 * P[:, 0], 0 * P[:, 0] + .7, P[:, 2] * .7])).sum(1) < 0] *= -1   # some face inward
                    P = P + lift * nr / np.maximum(np.linalg.norm(nr, axis=1), 1e-12)[:, None]
                F = (acc(j, bn, pr['indices']).ravel() if 'indices' in pr else np.arange(len(P))).astype(np.int64).reshape(-1, 3)
                if np.linalg.det(M[:3, :3]) < 0: F = F[:, ::-1]
                e = parts.setdefault(part, [[], [], [], 0])
                e[0].append(P); e[1].append(F + e[3]); e[2].append(np.full(len(F), mats.index(k))); e[3] += len(P)
        for c in n.get('children', []): walk(c, M, part)
    for r in j['scenes'][j.get('scene', 0)]['nodes']: walk(r, np.eye(4), 'body')
    return {k: (np.vstack(v[0]), np.vstack(v[1]), np.concatenate(v[2])) for k, v in parts.items()}, mats, centres, paint

# ---------------------------------------------------------------- what can be seen
def weld(P, F, M, cell):
    """merge vertices in the same cell (at their mean), drop triangles that close up and doubles"""
    _, inv = np.unique(np.round(P / cell).astype(np.int64), axis=0, return_inverse=True); inv = inv.ravel()
    V = np.zeros((inv.max() + 1, 3)); cnt = np.bincount(inv)
    for a in range(3): V[:, a] = np.bincount(inv, P[:, a]) / cnt
    G = inv[F]; ok = (G[:, 0] != G[:, 1]) & (G[:, 1] != G[:, 2]) & (G[:, 0] != G[:, 2]); G, M = G[ok], M[ok]
    _, first = np.unique(np.sort(G, axis=1), axis=0, return_index=True)
    return V, G[first], M[first]

def visible(P, F, elevations, step=.011):
    """True for each triangle seen from at least one of the camera directions"""
    T = P[F]; area = np.linalg.norm(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]), axis=1) / 2
    k = np.clip(np.ceil(area / (.0065 ** 2)).astype(int), 4, 6000)
    tri = np.repeat(np.arange(len(F)), k); rng = np.random.default_rng(1)
    u, v = rng.random(len(tri)), rng.random(len(tri)); flip = u + v > 1; u[flip], v[flip] = 1 - u[flip], 1 - v[flip]
    X = T[tri, 0] + u[:, None] * (T[tri, 1] - T[tri, 0]) + v[:, None] * (T[tri, 2] - T[tri, 0])
    X = X.astype(np.float32)
    hits = np.zeros(len(F), np.int64)
    for el, count in elevations:
        for i in range(count):
            az = 2 * math.pi * (i + .37) / count; e = math.radians(el)
            d = np.array([math.cos(e) * math.sin(az), math.sin(e), math.cos(e) * math.cos(az)], np.float32)
            r = np.cross([0, 1, 0], d).astype(np.float32); r /= np.linalg.norm(r); up = np.cross(d, r).astype(np.float32)
            px = ((X @ r) / step).astype(np.int32); py = ((X @ up) / step).astype(np.int32); z = X @ d
            px -= px.min(); py -= py.min(); w = int(px.max()) + 1
            pix = py * w + px
            buf = np.full(w * (int(py.max()) + 1), -1e9, np.float32); np.maximum.at(buf, pix, z)
            seen = z >= buf[pix] - .014
            hits += np.bincount(tri[seen], minlength=len(F))
    return hits >= 3

# ---------------------------------------------------------------- thinning
def simplify(V, F, M, target):
    """quadric edge collapse, one mesh with a material per triangle; open edges and material boundaries are held"""
    if len(F) <= target: return V, F, M
    T = V[F]; n = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); L = np.linalg.norm(n, axis=1); n = n / np.maximum(L, 1e-12)[:, None]
    def quad(nr, p, w):
        pl = np.hstack([nr, -(nr * p).sum(1)[:, None]])
        return pl[:, [0, 0, 0, 0, 1, 1, 1, 2, 2, 3]] * pl[:, [0, 1, 2, 3, 1, 2, 3, 2, 3, 3]] * w[:, None]
    Q = np.zeros((len(V), 10)); fq = quad(n, T[:, 0], L / 2 + 1e-7)
    for c in range(3): np.add.at(Q, F[:, c], fq)
    E = np.sort(np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), axis=1); ef = np.tile(np.arange(len(F)), 3)
    ue, inv, cnt = np.unique(E, axis=0, return_inverse=True, return_counts=True); inv = inv.ravel()
    lo = np.full(len(ue), 1 << 30); hi = np.full(len(ue), -1); np.minimum.at(lo, inv, M[ef]); np.maximum.at(hi, inv, M[ef])
    hold = ((cnt == 1) | (lo != hi))[inv]                                 # an entry per (edge, face)
    a, b, f = E[hold, 0], E[hold, 1], ef[hold]
    ed = V[b] - V[a]; el = np.linalg.norm(ed, axis=1)
    side = np.cross(ed, n[f]); side /= np.maximum(np.linalg.norm(side, axis=1), 1e-12)[:, None]
    bq = quad(side, V[a], el * el * 3)
    np.add.at(Q, a, bq); np.add.at(Q, b, bq)
    P = [tuple(p) for p in V.tolist()]; Q = Q.tolist(); faces = F.tolist(); alive = [True] * len(faces)
    vf = [set() for _ in P]
    for i, t in enumerate(faces):
        for v in t: vf[v].add(i)
    ver = [0] * len(P); heap = []
    def err(q, p):
        x, y, z = p
        return (q[0] * x * x + 2 * q[1] * x * y + 2 * q[2] * x * z + 2 * q[3] * x + q[4] * y * y + 2 * q[5] * y * z + 2 * q[6] * y
                + q[7] * z * z + 2 * q[8] * z + q[9])
    def push(a, b):
        q = [x + y for x, y in zip(Q[a], Q[b])]; pa, pb = P[a], P[b]
        mid = ((pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2, (pa[2] + pb[2]) / 2)
        c, p = min((err(q, p), p) for p in (pa, pb, mid))
        length = (pa[0] - pb[0]) ** 2 + (pa[1] - pb[1]) ** 2 + (pa[2] - pb[2]) ** 2
        heapq.heappush(heap, (c + 1e-7 * length, a, b, ver[a], ver[b], p))
    for a, b in ue.tolist(): push(a, b)
    def normal(p, q, r):
        ux, uy, uz = q[0] - p[0], q[1] - p[1], q[2] - p[2]; vx, vy, vz = r[0] - p[0], r[1] - p[1], r[2] - p[2]
        return (uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx)
    left = len(faces)
    while left > target and heap:
        cost, a, b, va, vb, p = heapq.heappop(heap)
        if ver[a] != va or ver[b] != vb: continue
        gone = vf[a] & vf[b]; bad = False
        for v in (a, b):
            for i in vf[v] - gone:
                t = faces[i]; old = normal(P[t[0]], P[t[1]], P[t[2]])
                new = normal(*[p if x == a or x == b else P[x] for x in t])
                dot = old[0] * new[0] + old[1] * new[1] + old[2] * new[2]
                if dot <= 0 or dot * dot < .04 * sum(x * x for x in old) * sum(x * x for x in new): bad = True; break
            if bad: break
        if bad: continue
        P[a] = p; Q[a] = [x + y for x, y in zip(Q[a], Q[b])]
        for i in gone:
            alive[i] = False; left -= 1
            for v in faces[i]:
                if v != a and v != b: vf[v].discard(i)
        for i in vf[b] - gone:
            faces[i] = [a if x == b else x for x in faces[i]]; vf[a].add(i)
        vf[a] -= gone; vf[b] = set(); ver[a] += 1; ver[b] += 1
        around = {x for i in vf[a] for x in faces[i]} - {a}
        for x in around: push(a, x)
    keep = np.array([i for i in range(len(faces)) if alive[i]])
    G = np.array(faces)[keep]; used, inv = np.unique(G, return_inverse=True)
    return np.array(P)[used], inv.reshape(-1, 3), M[keep]

def drop_crumbs(V, F, M, mats, size):
    """leave out loose pieces smaller than `size` (screws, clips); lamps stay"""
    par = list(range(len(V)))
    def find(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    for a, b, c in F.tolist():
        r = find(a); par[find(b)] = r; par[find(c)] = r
    lab = np.array([find(a) for a in F[:, 0].tolist()])
    lo = np.full((len(V), 3), 1e9); hi = -lo.copy()
    for c in range(3): np.minimum.at(lo, lab, V[F[:, c]]); np.maximum.at(hi, lab, V[F[:, c]])
    lamp = np.array([mats[m][0] in ('tail', 'head') for m in M])
    ok = lamp | (np.linalg.norm(hi - lo, axis=1)[lab] >= size)
    return V, F[ok], M[ok]

# ---------------------------------------------------------------- writing
def corners(V, F):
    """flat-ish normals with creases kept: average the faces at a vertex that lie within 45 degrees"""
    T = V[F]; fn = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); area = np.linalg.norm(fn, axis=1)
    unit = (fn / np.maximum(area, 1e-12)[:, None]).tolist(); fl = fn.tolist()
    at = [[] for _ in V]
    for i, t in enumerate(F.tolist()):
        for v in t: at[v].append(i)
    out = np.zeros((len(F), 3, 3))
    for i, t in enumerate(F.tolist()):
        u = unit[i]
        for c, v in enumerate(t):
            x = y = z = 0.
            for k in at[v]:
                w = unit[k]
                if u[0] * w[0] + u[1] * w[1] + u[2] * w[2] > .7: x += fl[k][0]; y += fl[k][1]; z += fl[k][2]
            d = math.sqrt(x * x + y * y + z * z) or 1.
            out[i, c] = (x / d, y / d, z / d)
    return out

def write(path, parts, mats, centres, paint):
    j = {'asset': {'version': '2.0', 'generator': 'tools/make-traffic.py'}, 'scene': 0, 'scenes': [{'nodes': []}], 'nodes': [],
         'meshes': [], 'materials': [], 'accessors': [], 'bufferViews': [], 'buffers': [{}]}
    names = {'paint': 'Paint', 'glass': 'Glass', 'tail': 'Taillight', 'head': 'Headlight', 'shiny': 'Shiny', 'matte': 'Matte'}
    for i, (cls, col) in enumerate(mats):
        metal, rough = paint if cls == 'paint' else (.85, .3) if cls == 'shiny' else (.05, .7)
        j['materials'].append({'name': names[cls] + ('_%d' % i if cls != 'paint' else ''), 'doubleSided': True,
                               'pbrMetallicRoughness': {'baseColorFactor': [*col, 1], 'metallicFactor': metal, 'roughnessFactor': rough}})
    blob = bytearray()
    def add(arr, ct, typ, target, bounds=False):
        while len(blob) % 4: blob.append(0)
        data = arr.tobytes()
        j['bufferViews'].append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(data), 'target': target}); blob.extend(data)
        a = {'bufferView': len(j['bufferViews']) - 1, 'componentType': ct, 'type': typ, 'count': len(arr)}
        if bounds: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
        j['accessors'].append(a); return len(j['accessors']) - 1
    for name, (V, F, M) in parts.items():
        N = corners(V, F); c = centres.get(name, np.zeros(3)); prims = []
        for m in sorted(set(M.tolist())):
            sel = M == m
            rows = np.hstack([(V[F[sel]] - c).reshape(-1, 3), N[sel].reshape(-1, 3)]).astype(np.float32)
            rows = np.round(rows * [512, 512, 512, 32, 32, 32]) / np.float32([512, 512, 512, 32, 32, 32])      # 2 mm, coarse normals: packs far smaller
            u, inv = np.unique(rows.astype(np.float32), axis=0, return_inverse=True); inv = inv.ravel()
            assert len(u) < 65536
            prims.append({'attributes': {'POSITION': add(u[:, :3].copy(), 5126, 'VEC3', 34962, True),
                                         'NORMAL': add(u[:, 3:].copy(), 5126, 'VEC3', 34962)},
                          'indices': add(inv.ravel().astype(np.uint16), 5123, 'SCALAR', 34963), 'material': m})
        j['meshes'].append({'name': name, 'primitives': prims})
        node = {'name': name, 'mesh': len(j['meshes']) - 1}
        if name in centres: node['translation'] = c.tolist()
        j['scenes'][0]['nodes'].append(len(j['nodes'])); j['nodes'].append(node)
    while len(blob) % 4: blob.append(0)
    j['buffers'][0]['byteLength'] = len(blob)
    js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    with open(path, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(js) + len(blob)) + struct.pack('<I4s', len(js), b'JSON') + js
                + struct.pack('<I4s', len(blob), b'BIN\0') + bytes(blob))

# ---------------------------------------------------------------- pictures
def picture(parts, mats, az, w=460, h=270):
    a, b = math.radians(az), math.radians(14)
    R = np.array([[1, 0, 0], [0, math.cos(b), -math.sin(b)], [0, math.sin(b), math.cos(b)]]) @ \
        np.array([[math.cos(a), 0, -math.sin(a)], [0, 1, 0], [math.sin(a), 0, math.cos(a)]])
    V = [(P @ R.T, F, M) for P, F, M in parts.values()]
    allv = np.vstack([v for v, _, _ in V]); lo, hi = allv.min(0), allv.max(0)
    W, H = w * 2, h * 2; s = min((W - 30) / (hi[0] - lo[0]), (H - 30) / (hi[1] - lo[1]))
    img = np.full((H, W, 3), .84); Z = np.full((H, W), -1e9)
    L = np.array([.35, .75, .56]); L /= np.linalg.norm(L)
    for P, F, M in V:
        S = np.c_[(P[:, 0] - (lo[0] + hi[0]) / 2) * s + W / 2, H / 2 - (P[:, 1] - (lo[1] + hi[1]) / 2) * s, P[:, 2]]
        T = P[F]; N = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); N /= np.linalg.norm(N, axis=1)[:, None] + 1e-12
        shade = .38 + .62 * np.abs(N @ L)
        for f, l, m in zip(F, shade, M):
            cls, col = mats[m]
            base = np.array([.16, .34, .66]) if cls == 'paint' else np.array([.65, .06, .05]) if cls == 'tail' else \
                np.array([.93, .95, 1.]) if cls == 'head' else np.array([.07, .1, .15]) if cls == 'glass' else np.array(col) ** (1 / 2.2)
            p = S[f]; x0, y0 = np.floor(p[:, :2].min(0)).astype(int); x1, y1 = np.ceil(p[:, :2].max(0)).astype(int)
            x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, W - 1), min(y1, H - 1)
            d = (p[1, 1] - p[2, 1]) * (p[0, 0] - p[2, 0]) + (p[2, 0] - p[1, 0]) * (p[0, 1] - p[2, 1])
            if x1 < x0 or y1 < y0 or abs(d) < 1e-9: continue
            X, Y = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5)
            u = ((p[1, 1] - p[2, 1]) * (X - p[2, 0]) + (p[2, 0] - p[1, 0]) * (Y - p[2, 1])) / d
            v = ((p[2, 1] - p[0, 1]) * (X - p[2, 0]) + (p[0, 0] - p[2, 0]) * (Y - p[2, 1])) / d
            q = 1 - u - v; z = u * p[0, 2] + v * p[1, 2] + q * p[2, 2]
            hit = (u >= -1e-6) & (v >= -1e-6) & (q >= -1e-6) & (z > Z[y0:y1 + 1, x0:x1 + 1])
            Z[y0:y1 + 1, x0:x1 + 1][hit] = z[hit]; img[y0:y1 + 1, x0:x1 + 1][hit] = base * l
    return Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).resize((w, h), Image.LANCZOS)

# ----------------------------------------------------------------
def build(key):
    src, mats, centres, paint = read(os.path.join(ROOT, 'models', CARS[key]))
    seen = {}
    for name, (P, F, M) in src.items():
        P, F, M = weld(P, F, M, .002)
        # the body as a car on the road is seen (never from underneath); a wheel on its own, since it spins and steers
        views = [(-4, 16), (14, 16), (38, 12), (65, 8)] if name == 'body' else [(-30, 10), (0, 16), (35, 10)]
        ok = visible(P, F, views, .011 if name == 'body' else .006)
        if name != 'body':                                  # it spins: keep every angle of a ring that is seen anywhere
            c = P[F].mean(1) - centres[name]; ring = np.round(np.c_[c[:, 0], np.hypot(c[:, 1], c[:, 2])] / .012).astype(int)
            _, inv = np.unique(ring, axis=0, return_inverse=True); inv = inv.ravel()
            ok = (np.bincount(inv, ok) > 0)[inv]
        used, inv = np.unique(F[ok], return_inverse=True)
        seen[name] = (P[used], inv.reshape(-1, 3), M[ok])
    out = {}
    for suffix, (total, wheel), cell, crumbs in (('', NEAR, .009, .05), ('-far', FAR, .022, .13)):
        parts = {}
        wheels = sum(1 for n in seen if n != 'body')
        for name, (P, F, M) in seen.items():
            V, G, Mm = weld(P, F, M, cell if name == 'body' else cell * .7)
            if name == 'body': V, G, Mm = drop_crumbs(V, G, Mm, mats, crumbs)
            parts[name] = simplify(V, G, Mm, total - wheel * wheels if name == 'body' else wheel)
        path = os.path.join(OUT, key + suffix + '.glb')
        write(path, parts, mats, centres, paint)
        out[suffix] = parts
        print('%-14s %7d tris -> %6d  %6.0f KB' % (key + suffix, sum(len(F) for _, F, _ in src.values()),
              sum(len(F) for _, F, _ in parts.values()), os.path.getsize(path) / 1024), flush=True)
    sheet = Image.new('RGB', (1380, 270), 'white')
    for i, (lod, az) in enumerate((('', 35), ('', 215), ('-far', 35))): sheet.paste(picture(out[lod], mats, az), (460 * i, 0))
    d = ImageDraw.Draw(sheet)
    for i, lod in enumerate(('', '', '-far')):
        d.text((460 * i + 8, 6), '%s%s  %d tris' % (key, lod, sum(len(F) for _, F, _ in out[lod].values())), fill=(0, 0, 0))
    sheet.save(os.path.join(PICS, key + '.png'))

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); os.makedirs(PICS, exist_ok=True)
    for k in sys.argv[1:] or CARS: build(k)
