#!/usr/bin/env python3
"""Gives models/explorer-xlt.glb ("2020 Ford Explorer XLT" by blarg, CC BY 4.0) doors and a trunk lid that open.
   git show origin/main:models/explorer-xlt.glb > /tmp/xlt.glb && python3 tools/make-xlt-doors.py /tmp/xlt.glb        (numpy, scipy)
No shape is changed: every triangle of the body goes to the body, a door or the lid (new index lists over the same vertices).
The painted skin is one piece with real panel gaps, so its faces are grown outward from each panel and meet in the gaps;
everything else goes by where the loose part sits. The two trunk buttons come from models/three-row-suv.glb (our own).
Nodes: body, Door_fl/fr/rl/rr and Gate (origin on the hinge), and in the lid Btn_out, Btn_close, Btn_lock (js/enh/threerow.js)."""
import json, os, struct, sys, importlib.util
import numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sp = importlib.util.spec_from_file_location('mt', os.path.join(ROOT, 'tools', 'make-traffic.py')); mt = importlib.util.module_from_spec(sp); sp.loader.exec_module(mt)
j, bn = mt.load(sys.argv[1]); out = bytearray(bn)
assert not any(n['name'] == 'Gate' for n in j['nodes']), 'this file already has its doors: start from the plain one'
HINGE = {'Door_fl': (.90, 0, 1.055), 'Door_fr': (-.90, 0, 1.055), 'Door_rl': (.90, 0, -.10), 'Door_rr': (-.90, 0, -.10), 'Gate': (0, 1.70, -1.87)}
node = next(n for n in j['nodes'] if n['name'] == 'body_mesh'); M = mt.local(node)

def side(q0, q1, front, rear):
    s = 'l' if (q0[0] + q1[0]) > 0 else 'r'; return ('Door_f' if front else 'Door_r') + s
def panel(lo, hi):
    """which moving part a piece of the painted skin with this box belongs to"""
    if hi[2] < -2.2 and lo[1] > .7 and hi[1] < 1.34 and max(abs(lo[0]), abs(hi[0])) < .74 and hi[0] - lo[0] > .3: return 'Gate'
    if hi[2] < -1.84 and lo[1] > 1.6 and max(abs(lo[0]), abs(hi[0])) < .68: return 'Gate'
    if min(abs(lo[0]), abs(hi[0])) > .69 and lo[0] * hi[0] > 0:
        if lo[2] > -.14 and hi[2] < 1.08 and hi[1] < 1.27: return side(lo, hi, 1, 0)
        if lo[2] > -1.27 and hi[2] < -.07: return side(lo, hi, 0, 1)
    return 'body'
def loose(name, lo, hi, nz):
    """the same for a loose part that is not paint"""
    if re_door.get(name) and min(abs(lo[0]), abs(hi[0])) > .6: return side(lo, hi, name.endswith('FrontDoor'), name.endswith('RearDoor')) if lo[2] > -1.3 else 'body'
    if name == 'Dark_Trunk': return 'Gate'
    if name in ('Headlight_lamp', 'Taillight', 'Reflector', 'LampCover', 'Carpet', 'Steel'): return 'body'
    if hi[2] < -1.82 and lo[1] > .72 and max(abs(lo[0]), abs(hi[0])) < .735 and hi[1] < 1.72 and (hi[0] - lo[0] > .9 or max(abs(lo[0]), abs(hi[0])) < .6): return 'Gate'
    if min(abs(lo[0]), abs(hi[0])) > .67 and lo[0] * hi[0] > 0 and lo[1] > .3:
        if lo[2] > -.14 and hi[2] < 1.08: return side(lo, hi, 1, 0)
        if lo[2] > -1.27 and hi[2] < -.06: return side(lo, hi, 0, 1)
    return 'body'
re_door = {k: 1 for k in ('Dark_FrontDoor', 'Steel_FrontDoor', 'Dark_RearDoor', 'Steel_RearDoor')}

def weld(P, F, d=5): u, inv = np.unique(np.round(P, d), axis=0, return_inverse=True); return u, inv.ravel()[F]
def pairs(G):
    e = np.sort(np.r_[G[:, [0, 1]], G[:, [1, 2]], G[:, [2, 0]]], 1); t = np.tile(np.arange(len(G)), 3); o = np.lexsort((e[:, 1], e[:, 0])); e = e[o]; t = t[o]
    s = (e[1:] == e[:-1]).all(1); return t[:-1][s], t[1:][s]
def boxes(u, G, l, n):
    lo = np.full((n, 3), 9.); hi = -lo
    for c in range(3): np.minimum.at(lo, l, u[G[:, c]]); np.maximum.at(hi, l, u[G[:, c]])
    return lo, hi

def skin(P, F):
    u, G = weld(P, F); a, b, c = u[G[:, 0]], u[G[:, 1]], u[G[:, 2]]; N = np.cross(b - a, c - a); A = np.linalg.norm(N, axis=1); N /= np.maximum(A, 1e-15)[:, None]
    i, k = pairs(G); ok = (N[i] * N[k]).sum(1) > np.cos(np.radians(22)); ok |= (N[i] * N[k]).sum(1) < -np.cos(np.radians(22))
    n, l = connected_components(coo_matrix((np.ones(ok.sum()), (i[ok], k[ok])), (len(G),) * 2)); ar = np.bincount(l, A / 2, n); lo, hi = boxes(u, G, l, n)
    lab = np.full(len(G), '', object)
    for t in np.nonzero(ar > .04)[0]: lab[l == t] = panel(lo[t], hi[t])
    nb = np.r_[i, k]; to = np.r_[k, i]                                                   # grow into the small faces: seams, handles
    while (lab == '').any():
        m = (lab[nb] != '') & (lab[to] == '')
        if not m.any(): break
        lab[to[m]] = lab[nb[m]]
    C = u[G]; far = np.abs(C[:, :, 0]).max(1); lab[(lab == 'Gate') & (C[:, :, 1].max(1) < 1.4) & ((far > .728) | (C[:, :, 1].min(1) < .728) | (C[:, :, 2].min(1) < -2.41) & (np.abs(N[:, 2]) < .6) & (far > .64) & (C[:, :, 1].max(1) < .9))] = 'body'      # the lid ends at its own edge
    n, l = connected_components(coo_matrix((np.ones(len(i)), (i, k)), (len(G),) * 2)); lo, hi = boxes(u, G, l, n)
    for t in range(n):                                                                    # loose little pieces (door handles, antenna)
        m = l == t
        if (lab[m] == '').any(): lab[m] = loose('Paint', lo[t], hi[t], 0)
    return lab
def parts(name, P, F):
    u, G = weld(P, F, 4); n, l = connected_components(coo_matrix((np.ones(len(G) * 2), (np.r_[G[:, 0], G[:, 1]], np.r_[G[:, 1], G[:, 2]])), (len(u),) * 2)); f = l[G[:, 0]]
    lo, hi = boxes(u, G, f, n); have = np.bincount(f, minlength=n) > 0
    where = np.array([loose(name, lo[t], hi[t], 0) if have[t] else 'body' for t in range(n)], object); lab = where[f]
    if name == 'Privacy':                                                                 # the back glass shares a piece with the quarter glass
        T = P[F]; n_ = np.abs(np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0])); lab[(lab == 'body') & (T[:, :, 2].max(1) < -1.75) & ((n_[:, 2] > n_[:, 0]) | (np.ptp(T[:, :, 0], axis=1) > .4))] = 'Gate'
    return lab

def view(raw, target=None):
    while len(out) % 4: out.append(0)
    v = {'buffer': 0, 'byteOffset': len(out), 'byteLength': len(raw)}
    if target: v['target'] = target
    out.extend(raw); j['bufferViews'].append(v); return len(j['bufferViews']) - 1
def index(F):
    big = F.max() > 65535; raw = F.astype('<u4' if big else '<u2').tobytes()
    j['accessors'].append({'bufferView': view(raw, 34963), 'componentType': 5125 if big else 5123, 'count': int(F.size), 'type': 'SCALAR'}); return len(j['accessors']) - 1

prims = {k: [] for k in ['body', *HINGE]}; count = {}; where = {}
for p in j['meshes'][node['mesh']]['primitives']:
    nm = j['materials'][p['material']]['name']; P = mt.acc(j, bn, p['attributes']['POSITION']).astype(float) @ M[:3, :3].T + M[:3, 3]; F = mt.acc(j, bn, p['indices']).reshape(-1, 3).astype(int)
    lab = skin(P, F) if nm == 'Paint' else parts(nm, P, F)
    for k in prims:
        m = lab == k
        if m.any(): prims[k].append({**p, 'indices': index(F[m])}); count[k] = count.get(k, 0) + int(m.sum())
        if m.any() and k == 'Gate': where[nm] = P[F[m]]
assert sum(count.values()) == sum(mt.acc(j, bn, p['indices']).size // 3 for p in j['meshes'][node['mesh']]['primitives'])
j['meshes'][node['mesh']]['primitives'] = prims['body']; roots = j['scenes'][0]['nodes']; at = {}
for k, h in HINGE.items():
    j['meshes'].append({'name': k + '_mesh', 'primitives': prims[k]})
    j['nodes'].append({'name': k + '_mesh', 'mesh': len(j['meshes']) - 1, 'translation': [a - b for a, b in zip(node['translation'], h)], 'scale': node['scale']})
    j['nodes'].append({'name': k, 'translation': list(h), 'children': [len(j['nodes']) - 1]}); at[k] = len(j['nodes']) - 1; roots.append(at[k])

# ---- the buttons: ours, set on the lid's own surfaces found by looking straight at them
def hit(x, y, inner):
    T = np.concatenate(list(where.values())); a, b, c = T[:, 0, :2], T[:, 1, :2], T[:, 2, :2]; q = np.array([x, y]); cr = lambda p, r: p[:, 0] * r[:, 1] - p[:, 1] * r[:, 0]
    d = cr(b - a, c - a); ok = np.abs(d) > 1e-12; d = np.where(ok, d, 1); u = cr(b - q, c - q) / d; v = cr(c - q, a - q) / d; w = 1 - u - v; ok &= (u >= 0) & (v >= 0) & (w >= 0)
    z = (u * T[:, 0, 2] + v * T[:, 1, 2] + w * T[:, 2, 2])[ok]; return float(z.max() if inner else z.min())
s, sb = mt.load(os.path.join(ROOT, 'models', 'three-row-suv.glb')); mats = {}; img = s['images'][0]; bv = s['bufferViews'][img['bufferView']]
j['images'] = [{'bufferView': view(sb[bv['byteOffset']:bv['byteOffset'] + bv['byteLength']]), 'mimeType': 'image/png'}]; j['samplers'] = s['samplers']; j['textures'] = [{'source': 0, 'sampler': 0}]
def mat(i):
    m = s['materials'][i]
    if m['name'] not in mats: j['materials'].append({**m, 'name': 'Btn_' + m['name']}); mats[m['name']] = len(j['materials']) - 1
    return mats[m['name']]
def copy(i):
    a = dict(s['accessors'][i]); b = s['bufferViews'][a['bufferView']]; a['bufferView'] = view(sb[b['byteOffset']:b['byteOffset'] + b['byteLength']], b.get('target'))
    if 'byteStride' in b: j['bufferViews'][a['bufferView']]['byteStride'] = b['byteStride']
    j['accessors'].append(a); return len(j['accessors']) - 1
OUT, LID = (0, 1.158), (-.44, .885)                                                         # above the plate; near the lid's lower edge
S0 = {'Btn_out': (0, -.792, -.348), 'Btn_close': (-.485, -.915, -.195), 'Btn_lock': (-.485, -.915, -.195)}      # where they sit in our own lid
zo = min(hit(x, OUT[1], 0) for x in (-.04, 0, .04)); zi = max(hit(LID[0] + x, LID[1] + y, 1) for x in (-.08, 0, .08) for y in (-.03, .03)); print('button at z', round(zo, 3), 'strip at z', round(zi, 3))
def box(name, c, d, base):
    P = np.array([[x, y, z] for x in (-.5, .5) for y in (-.5, .5) for z in (-.5, .5)]) * d + c; V = []; N = []
    for ax in range(3):
        for sg in (0, 1):
            q = [i for i in range(8) if (i >> (2 - ax) & 1) == sg]; q = [q[0], q[1], q[3], q[0], q[3], q[2]]; n = np.zeros(3); n[ax] = 2 * sg - 1; t = P[q]
            if np.dot(np.cross(t[1] - t[0], t[2] - t[0]), n) < 0: q = [q[i] for i in (0, 2, 1, 3, 5, 4)]
            V += [P[i] for i in q]; N += [n] * 6
    V = np.array(V, '<f4'); N = np.array(N, '<f4'); a = []
    for D, e in ((V, {'min': V.min(0).tolist(), 'max': V.max(0).tolist()}), (N, {})): j['accessors'].append({'bufferView': view(D.tobytes(), 34962), 'componentType': 5126, 'count': len(D), 'type': 'VEC3', **e}); a.append(len(j['accessors']) - 1)
    m = next(i for i, q in enumerate(s['materials']) if q['name'] == base); return {'attributes': {'POSITION': a[0], 'NORMAL': a[1]}, 'material': mat(m)}
TILT = .35; ct, st = np.cos(TILT), np.sin(TILT); RX = np.array([[1, 0, 0], [0, ct, -st], [0, st, ct]]); quat = [float(np.sin(TILT / 2)), 0, 0, float(np.cos(TILT / 2))]      # turned a little down, toward whoever stands under the lid
h = np.array(HINGE['Gate']); L = np.array([*LID, zi]) - h; kids = j['nodes'][at['Gate']]['children']
j['meshes'].append({'name': 'BtnStrip', 'primitives': [box('', L + (0, 0, .008), (.27, .078, .022), 'Dark_0b0b0c'), box('', L + (-.075, 0, .014), (.09, .05, .01), 'Cabin_16181b')]}); j['nodes'].append({'name': 'BtnStrip', 'mesh': len(j['meshes']) - 1, 'rotation': quat, 'translation': (L - RX @ L).tolist()}); kids.append(len(j['nodes']) - 1)
for n in ('Btn_out', 'Btn_close', 'Btn_lock'):
    q = next(m for m in s['meshes'] if m['name'] == n); pr = [{'attributes': {k: copy(i) for k, i in p['attributes'].items()}, 'indices': copy(p['indices']), 'material': mat(p['material'])} for p in q['primitives']]
    j['meshes'].append({'name': n, 'primitives': pr}); goal = np.array([*OUT, zo - .002]) - h if n == 'Btn_out' else L + (.015, 0, .022)
    t = goal - np.array(S0[n]); t = t if n == 'Btn_out' else RX @ (t - L) + L
    j['nodes'].append({'name': n + '_mesh', 'mesh': len(j['meshes']) - 1, 'translation': t.tolist(), **({} if n == 'Btn_out' else {'rotation': quat})}); j['nodes'].append({'name': n, 'children': [len(j['nodes']) - 1]}); kids.append(len(j['nodes']) - 1)
# ---- write, leaving out data nobody points at any more
used = {}
def keep(i):
    if i not in used: used[i] = len(used)
    return used[i]
for m in j['meshes']:
    for p in m['primitives']: p['attributes'] = {k: keep(v) for k, v in p['attributes'].items()}; p.update({'indices': keep(p['indices'])} if 'indices' in p else {})
j['accessors'] = [j['accessors'][i] for i in used]; data = bytearray(); seen = {}; views = []
def move(i):
    if i not in seen:
        v = dict(j['bufferViews'][i]); o = v.get('byteOffset', 0)
        while len(data) % 4: data.append(0)
        v['byteOffset'] = len(data); data.extend(out[o:o + v['byteLength']]); views.append(v); seen[i] = len(views) - 1
    return seen[i]
for a in j['accessors']: a['bufferView'] = move(a['bufferView'])
for a in j['images']: a['bufferView'] = move(a['bufferView'])
while len(data) % 4: data.append(0)
j['bufferViews'] = views; j['buffers'] = [{'byteLength': len(data)}]; js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
f = os.path.join(ROOT, 'models', 'explorer-xlt.glb'); open(f, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(data)) + struct.pack('<II', len(js), 0x4E4F534A) + js + struct.pack('<II', len(data), 0x004E4942) + bytes(data))
print(f, os.path.getsize(f) // 1024, 'KB', count)
