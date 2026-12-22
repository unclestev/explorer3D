#!/usr/bin/env python3
"""Builds the two garbage trucks (both front loaders) from their Sketchfab downloads.
   python -I tools/make-garbage-trucks.py <volvo download folder> <iedalton download folder>      (needs numpy)
Each folder is the unzipped glTF download (scene.gltf + scene.bin).

  models/garbage.glb, models/garbage-cabin.glb   "Volvo WXLL Heil Front Load Refuse Truck" by Trashbulldogproductions,
      CC BY 4.0, https://sketchfab.com/3d-models/volvo-wxll-heil-front-load-refuse-truck-c999333c40c54b50ac2e33fefc3df62e
  models/garbage2.glb                            "Garbage Truck" by iedalton, CC BY 4.0,
      https://sketchfab.com/3d-models/garbage-truck-abc7705b46bd4e9fa7a245ea15f9d89a

Modified: every maker, hauler and city logo, lettering, banner, sign and number plate removed, pictures made plain
colour, the dumpsters and the ground left out, the drawn outlines of the second truck left out.
Real size, front to +z, y = 0 at the ground. Wheel_ nodes have their origin at the hub. The cabin file is the first
truck's own cab, its origin under the driver's head (nodes Spin = steering wheel, MirrorL / MirrorR); both trucks use
it from the seat (cockpit.js SPECS.garbage)."""
import json, os, re, struct, sys
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def load(d):
    J = json.load(open(os.path.join(d, 'scene.gltf'), encoding='utf8')); B = open(os.path.join(d, 'scene.bin'), 'rb').read()
    def acc(i):
        a = J['accessors'][i]; bv = J['bufferViews'][a['bufferView']]
        dt = np.dtype({5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}[a['componentType']])
        k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}[a['type']]
        off = bv.get('byteOffset', 0) + a.get('byteOffset', 0); sz = dt.itemsize * k; st = bv.get('byteStride', sz)
        raw = np.frombuffer(B, np.uint8, st * (a['count'] - 1) + sz, off)
        raw = raw[(np.arange(a['count'])[:, None] * st + np.arange(sz)).ravel()]
        return np.frombuffer(raw.tobytes(), dt).reshape(a['count'], k)
    def local(n):
        if 'matrix' in n: return np.array(n['matrix'], float).reshape(4, 4).T
        x, y, z, w = n.get('rotation', [0, 0, 0, 1])
        R = np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)],
                      [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
        M = np.eye(4); M[:3, :3] = R * np.array(n.get('scale', [1, 1, 1])); M[:3, 3] = n.get('translation', [0, 0, 0]); return M
    out = []
    world = {}
    def place(i, T):
        world[i] = T @ local(J['nodes'][i])
        for c in J['nodes'][i].get('children', []): place(c, world[i])
    for r in J['scenes'][0]['nodes']: place(r, np.eye(4))
    def walk(i, T, path):
        n = J['nodes'][i]; M = T @ local(n); path = path + [n.get('name', '')]
        if 'mesh' in n:
            for p in J['meshes'][n['mesh']]['primitives']:
                P = acc(p['attributes']['POSITION']).astype(float); N = acc(p['attributes']['NORMAL']).astype(float)
                if 'skin' in n:                                  # posed by bones (the hydraulic rams): apply the pose
                    sk = J['skins'][n['skin']]; ibm = acc(sk['inverseBindMatrices']).astype(float).reshape(-1, 4, 4).transpose(0, 2, 1)
                    Ms = np.stack([world[b] @ ibm[k] for k, b in enumerate(sk['joints'])])
                    jt = acc(p['attributes']['JOINTS_0']).astype(int); wt = acc(p['attributes']['WEIGHTS_0']).astype(float)
                    if acc(p['attributes']['WEIGHTS_0']).dtype.kind == 'u': wt /= np.iinfo(acc(p['attributes']['WEIGHTS_0']).dtype).max
                    V = (Ms[jt] * (wt / wt.sum(1)[:, None])[:, :, None, None]).sum(1)
                    P = np.einsum('nij,nj->ni', V[:, :3, :3], P) + V[:, :3, 3]; N = np.einsum('nij,nj->ni', V[:, :3, :3], N)
                else:
                    P = P @ M[:3, :3].T + M[:3, 3]; N = N @ np.linalg.inv(M[:3, :3])
                N /= np.maximum(np.linalg.norm(N, axis=1), 1e-9)[:, None]
                F = acc(p['indices']).ravel().astype(np.int64).reshape(-1, 3)
                if np.linalg.det(M[:3, :3]) < 0: F = F[:, ::-1]
                out.append(dict(path=path, name=n.get('name', ''), mat=J['materials'][p['material']]['name'], P=P, N=N, F=F))
        for c in n.get('children', []): walk(c, M, path)
    for r in J['scenes'][0]['nodes']: walk(r, np.eye(4), [])
    return out

def comps(P, F):
    """a label per triangle: which loose piece it belongs to"""
    _, inv = np.unique(np.round(P / (np.ptp(P) * 2e-4 + 1e-9)).astype(np.int64), axis=0, return_inverse=True); inv = inv.ravel()
    par = list(range(inv.max() + 1))
    def f(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    for a, b, c in inv[F].tolist():
        r = f(a); par[f(b)] = r; par[f(c)] = r
    return np.array([f(a) for a in inv[F[:, 0]].tolist()])

def pick(p, keep):
    """the piece with only the loose parts keep(lo, hi) says yes to; None if nothing is left"""
    lab = comps(p['P'], p['F']); ok = np.zeros(len(p['F']), bool)
    for l in np.unique(lab):
        V = p['P'][p['F'][lab == l].ravel()]
        if keep(V.min(0), V.max(0)): ok |= lab == l
    return dict(p, F=p['F'][ok]) if ok.any() else None

# name -> (linear colour, metal, rough); the game converts them for its own light
def look(col, metal=.1, rough=.6, alpha=1): return (tuple(col), metal, rough, alpha)

# ---------------------------------------------------------------- writing
def write(path, nodes, mats, credit):
    """nodes: [(name, hub, [(material name, P, N, F)])]"""
    out = {'asset': {'version': '2.0', 'generator': 'tools/make-garbage-trucks.py', 'extras': credit},
           'scene': 0, 'scenes': [{'nodes': []}], 'nodes': [], 'meshes': [], 'materials': [],
           'accessors': [], 'bufferViews': [], 'buffers': [{}]}
    bin_ = bytearray(); used = {}
    def add(a, typ, ct, target):
        while len(bin_) % 4: bin_.append(0)
        out['bufferViews'].append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': a.nbytes, 'target': target}); bin_.extend(a.tobytes())
        d = {'bufferView': len(out['bufferViews']) - 1, 'componentType': ct, 'count': a.size if typ == 'SCALAR' else len(a), 'type': typ}
        if typ == 'VEC3': d['min'] = a.min(0).tolist(); d['max'] = a.max(0).tolist()
        out['accessors'].append(d); return len(out['accessors']) - 1
    def material(n):
        if n not in used:
            col, metal, rough, alpha = mats[n]
            m = {'name': n, 'doubleSided': True,
                 'pbrMetallicRoughness': {'baseColorFactor': [*col, alpha], 'metallicFactor': metal, 'roughnessFactor': rough}}
            if alpha < 1: m['alphaMode'] = 'BLEND'
            used[n] = len(out['materials']); out['materials'].append(m)
        return used[n]
    total = 0
    for name, hub, pieces in nodes:
        by = {}
        for m, P, N, F in pieces: by.setdefault(m, []).append((P - hub, N, F))
        prims = []
        for m, lst in by.items():
            off = np.cumsum([0] + [len(x[0]) for x in lst])
            P = np.vstack([x[0] for x in lst]); N = np.vstack([x[1] for x in lst]); F = np.vstack([x[2] + o for x, o in zip(lst, off)])
            used_v, F = np.unique(F, return_inverse=True); F = F.reshape(-1, 3); P, N = P[used_v], N[used_v]
            key = np.c_[np.round(P / .001), np.round(N * 30)].astype(np.int64)      # join corners that are the same
            _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
            P, N, F = P[first], N[first], inv.ravel()[F]
            F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
            total += len(F)
            prims.append({'material': material(m), 'indices': add(F.astype('<u4').ravel(), 'SCALAR', 5125, 34963), 'attributes': {
                'POSITION': add(P.astype('<f4'), 'VEC3', 5126, 34962), 'NORMAL': add(N.astype('<f4'), 'VEC3', 5126, 34962)}})
        out['meshes'].append({'name': name, 'primitives': prims})
        node = {'name': name, 'mesh': len(out['meshes']) - 1}
        if np.any(hub): node['translation'] = [float(v) for v in hub]
        out['scenes'][0]['nodes'].append(len(out['nodes'])); out['nodes'].append(node)
    while len(bin_) % 4: bin_.append(0)
    out['buffers'][0]['byteLength'] = len(bin_)
    js = json.dumps(out, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
    open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 28 + len(js) + len(bin_)) + struct.pack('<II', len(js), 0x4E4F534A) + js
                           + struct.pack('<II', len(bin_), 0x004E4942) + bytes(bin_))
    V = np.vstack([P for _, _, ps in nodes for _, P, _, F in ps for P in [P[np.unique(F)]]])
    print('%-24s %6d triangles %8d bytes  box %s %s' % (os.path.basename(path), total, os.path.getsize(path), V.min(0).round(2), V.max(0).round(2)))

def move(p, A, off):
    """turn and shift a piece: new = old @ A.T + off"""
    return dict(p, P=p['P'] @ A.T + off, N=p['N'] @ A.T / np.linalg.norm(p['N'] @ A.T, axis=1)[:, None])

def wheel_nodes(wheels):
    """[(pieces of one wheel)] -> Wheel_ nodes named by place (front / middle / rear, left = +x)"""
    hubs = []
    for ps in wheels:
        V = np.vstack([p['P'][np.unique(p['F'])] for p in ps]); hubs.append((V.min(0) + V.max(0)) / 2)
    zs = sorted({round(float(h[2]), 1) for h in hubs}, reverse=True)
    for ps, h in zip(wheels, hubs):
        row = 'FMR'[zs.index(round(float(h[2]), 1))] if len(zs) == 3 else 'FR'[zs.index(round(float(h[2]), 1))]
        yield ('Wheel_' + row + ('L' if h[0] > 0 else 'R'), h, [(p['mat2'], p['P'], p['N'], p['F']) for p in ps])

# ================================================================ truck 1: the Volvo / Heil download
VCREDIT = {'title': 'Volvo WXLL Heil Front Load Refuse Truck (modified, logos removed)', 'author': 'Trashbulldogproductions',
           'license': 'CC-BY-4.0', 'source': 'https://sketchfab.com/3d-models/volvo-wxll-heil-front-load-refuse-truck-c999333c40c54b50ac2e33fefc3df62e'}
TEAL = (.012, .16, .095)
VMATS = {
    'Paint': look(TEAL, .1, .45), 'CabWhite': look((.72, .73, .74), .1, .4), 'Black': look((.018, .018, .019), .1, .6),
    'Tyre': look((.012, .012, .013), 0, .85), 'Hub': look((.42, .43, .45), .7, .4), 'Chrome': look((.55, .57, .6), .85, .3),
    'Grey': look((.14, .14, .14), .1, .6), 'White': look((.7, .7, .7), .1, .5), 'Red': look((.5, .004, .004), .1, .5),
    'Orange': look((.6, .16, .02), .1, .5), 'Brown': look((.16, .06, .012), .1, .7), 'Exhaust': look((.24, .2, .15), .6, .5),
    'Glass': look((.2, .3, .4), .1, .1, .45), 'Headlight': look((.8, .82, .85), .2, .2), 'Taillight': look((.5, .005, .005), .1, .3),
    'Amber': look((.8, .2, .01), .1, .3), 'Mirror': look((.5, .55, .6), 1, .05), 'Mesh': look((.07, .07, .07), .4, .6)}
# the maker's, body builder's and city's marks, their banners, signs and plates
VGONE = re.compile(r'^(Root|Volvo_Logo|SaMo_Logo|SaMo_Cab_Logo|SaMo_Seal|Mudflap_Logo|Mudflap_Logo_2|CNG_Logo|Heil_Logo|Heil_Logo\.001|'
                   r'PSA_Banner_\d|License_Plate|License_Plate\.005|Dumpster_Warning_Signs\.\d+|Warning_Sign_.*|Extinguisher_Label|material)$')
VNAME = {'Paint_Scheme': 'Paint', 'SaMo_Green': 'Paint', 'Material': 'Paint', 'Cab_Body.003': 'CabWhite', 'Chrome.013': 'Chrome',
         'Windshield.001': 'Glass', 'Grill_Texture': 'Black', 'Headlights_Texture': 'Headlight', 'Exhaust_Pipe': 'Exhaust',
         'Material.036': 'Chrome', 'Mirror': 'Mirror', 'Red.010': 'Red', 'Dark_Black': 'Black', 'Blinkers': 'Amber',
         'No_Texture.001': 'White', 'Green': 'Paint', 'Foothill_Transit_Livery': 'Tyre', 'Front_Hubcaps.007': 'Hub',
         'Packer_Screen': 'Mesh', 'Gray': 'Grey', 'White': 'White', 'Steel': 'Chrome', 'Reflective_Stripes': 'Red',
         'Warning_Lights': 'Amber', 'Warning_Lights.001': 'Amber', 'Brake_Lights': 'Taillight', 'Reverse_Lights': 'Headlight',
         'Brown.001': 'Brown'}
VCOL = {'Material.001': 'Paint', 'Material.002': 'Paint', 'Material.003': 'Paint', 'Material.004': 'Paint', 'Material.007': 'Paint',
        'Material.010': 'Paint', 'Material.016': 'Paint', 'Material.014': 'Orange', 'Material.015': 'Orange'}

def volvo_pieces(d):
    out = []
    for p in load(d):
        path = '/'.join(p['path'])
        if re.search(r'Dumpster|/Plane|Lamp', path) or VGONE.match(p['mat']): continue
        m = p['mat']
        mat = VNAME.get(m) or VCOL.get(m) or ('Black' if m.startswith('Black') else 'Chrome')
        q = dict(p, mat2=mat)
        if mat == 'CabWhite':        # the panel behind the grille shows through the slash cut in it: that part goes dark
            T = q['P'][q['F']]
            back = ((T[:, :, 0] < -4.04) & (T[:, :, 1] > -1.14) & (T[:, :, 1] < -.61) & (np.abs(T[:, :, 2]) < .58)).all(1)
            if back.any(): out.append(dict(q, mat2='Black', F=q['F'][back])); q['F'] = q['F'][~back]
        out.append(q)
    return out

def diagonal(lo, hi):        # the maker's slash across the grille
    return hi[0] < -3.9 and lo[1] > -1.45 and hi[1] < -.35 and hi[2] - lo[2] > .8 and hi[1] - lo[1] > .25

def volvo_outside(d):
    pieces = volvo_pieces(d)
    pieces = [q for q in (pick(p, lambda lo, hi: not diagonal(lo, hi)) if p['mat2'] == 'Chrome' else p for p in pieces) if q]
    V = np.vstack([p['P'][np.unique(p['F'])] for p in pieces]); ground = V[:, 1].min(); mid = (V[:, 0].min() + V[:, 0].max()) / 2
    A = np.array([[0, 0, 1], [0, 1, 0], [-1, 0, 0]], float)     # source front is -x, its driver side +z
    off = np.array([0, -ground, mid])
    pieces = [move(p, A, off) for p in pieces]
    body, wheels = [], {}
    for p in pieces:
        axle = [s for s in p['path'] if 'Axle' in s]
        if not axle: body.append((p['mat2'], p['P'], p['N'], p['F'])); continue
        cx = p['P'][p['F']].mean(1)[:, 0]
        for side in (1, -1):
            F = p['F'][(cx * side > 0)]
            F = F[np.abs(p['P'][F][:, :, 0]).min(1) > .55]       # the axle's own shaft stays out
            if len(F): wheels.setdefault((axle[0], side), []).append(dict(p, F=F))
    nodes = [('Body', np.zeros(3), body)] + list(wheel_nodes(list(wheels.values())))
    write(os.path.join(ROOT, 'models', 'garbage.glb'), nodes, VMATS, VCREDIT)

# where the driver's head is, in the source file (x toward the back, y up)
EYE_X, WHEEL_AT = -3.0, np.array([-3.65, -.36, .74])

def volvo_cabin(d):
    pieces = [p for p in volvo_pieces(d) if p['path'][-2:-1] and any(s.startswith('Volvo Chassis') for s in p['path'])
              and p['mat2'] not in ('Glass',)]
    ground = min(p['P'][:, 1].min() for p in volvo_pieces(d))
    def in_cab(lo, hi):
        if diagonal(lo, hi): return False
        if hi[0] > -2.3 or lo[1] < -1.45: return False          # behind the cab, or down on the chassis
        if hi[0] < -3.95 and hi[1] < -.55: return False         # grille, lamps, bumper
        return True
    body, spin, mir = [], [], {'L': [], 'R': []}
    for p in pieces:
        q = pick(p, in_cab)
        if not q: continue
        if q['mat2'] == 'Mirror':
            for side, sg in (('L', 1), ('R', -1)):
                r = pick(q, lambda lo, hi: (lo[2] + hi[2]) * sg > 0)
                if r: mir[side].append(r)
            continue
        def rim(lo, hi):      # the steering wheel's own parts: all within its rim
            return np.all(lo > WHEEL_AT - .2) and np.all(hi < WHEEL_AT + .2) and hi[2] - lo[2] > .25
        w = pick(q, rim)
        if w: spin.append(w)
        rest = pick(q, lambda lo, hi: not rim(lo, hi))
        if rest: body.append(rest)
    A = np.array([[0, 0, 1], [0, 1, 0], [-1, 0, 0]], float); off = np.array([0, -ground, EYE_X])
    tup = lambda p: (p['mat2'], p['P'], p['N'], p['F'])
    body, spin = [move(p, A, off) for p in body], [move(p, A, off) for p in spin]
    mir = {k: [move(p, A, off) for p in v] for k, v in mir.items()}
    V = np.vstack([p['P'][np.unique(p['F'])] for p in spin]); hub = (V.min(0) + V.max(0)) / 2
    w, v = np.linalg.eigh(np.cov((V - hub).T)); n = v[:, 0]
    if n[2] > 0: n = -n                                          # the file's front is +z: the wheel's face points back
    tilt = np.degrees(np.arccos(abs(n[2])))
    nodes = [('Body', np.zeros(3), [tup(p) for p in body]), ('Spin', hub, [tup(p) for p in spin])]
    nodes += [('Mirror' + k, np.zeros(3), [tup(p) for p in ps]) for k, ps in mir.items() if ps]
    write(os.path.join(ROOT, 'models', 'garbage-cabin.glb'), nodes, VMATS, VCREDIT)
    # in the game's cab frame (the file turned 180 degrees)
    print('  cockpit.js wheel: c', (hub * [-1, 1, -1]).round(3), 'r', round(float(np.ptp(V[:, 0]) / 2), 3), 'tilt', round(float(tilt), 1))

# ================================================================ truck 2: iedalton's
ICREDIT = {'title': 'Garbage Truck (modified, lettering removed)', 'author': 'iedalton', 'license': 'CC-BY-4.0',
           'source': 'https://sketchfab.com/3d-models/garbage-truck-abc7705b46bd4e9fa7a245ea15f9d89a'}
IMATS = {
    'Paint': look((.066, .124, .021), .1, .5), 'CabWhite': look((.41, .41, .41), .1, .45), 'Glass': look((.2, .34, .48), .1, .15),
    'Black': look((.008, .008, .008), .1, .6), 'Headlight': look((.86, .83, .36), .1, .3), 'Amber': look((.97, .7, .4), .1, .3),
    'Chrome': look((.147, .169, .184), .5, .45), 'Tyre': look((.006, .006, .006), 0, .85), 'Taillight': look((.6, .005, .005), .1, .3)}
INAME = {'MainBody': 'Paint', 'material': 'CabWhite', 'Material.001': 'Glass', 'Black': 'Black', 'Ligght': 'Headlight',
         'Blinker': 'Amber', 'Silver': 'Chrome', 'tire': 'Tyre', 'tail': 'Taillight'}

def iedalton_outside(d):
    pieces = [dict(p, mat2=INAME[p['mat']], P=p['P'] * .01) for p in load(d) if p['mat'] in INAME]     # drawn in cm; 'Outline' is left out
    letters = lambda lo, hi: lo[1] > 1.66 and hi[1] < 1.8 and lo[2] > .9 and max(-lo[0], hi[0]) < .38    # on the grille
    pieces = [q for q in (pick(p, lambda lo, hi: not letters(lo, hi)) if p['mat'] == 'Silver' else p for p in pieces) if q]
    V = np.vstack([p['P'][np.unique(p['F'])] for p in pieces]); ground = V[:, 1].min(); mid = (V[:, 2].min() + V[:, 2].max()) / 2
    hubs = [(sx * 1.18, 1.2, z) for z in (-.635, -3.89, -5.26) for sx in (1, -1)]       # source metres
    wheels = [[] for _ in hubs]; body = []
    for p in pieces:
        lab = comps(p['P'], p['F']); rest = np.ones(len(p['F']), bool)
        for l in np.unique(lab):
            U = p['P'][p['F'][lab == l].ravel()]; lo, hi = U.min(0), U.max(0)
            for i, h in enumerate(hubs):
                if (lo[1] > h[1] - .63 and hi[1] < h[1] + .63 and lo[2] > h[2] - .63 and hi[2] < h[2] + .63
                        and min(lo[0] * np.sign(h[0]), hi[0] * np.sign(h[0])) > .85):
                    wheels[i].append(dict(p, F=p['F'][lab == l])); rest &= lab != l; break
        if rest.any(): body.append(dict(p, F=p['F'][rest]))
    A = np.eye(3); off = np.array([0, -ground, -mid])
    nodes = [('Body', np.zeros(3), [(p['mat2'], p['P'], p['N'], p['F']) for p in (move(p, A, off) for p in body)])]
    nodes += list(wheel_nodes([[move(p, A, off) for p in ps] for ps in wheels]))
    write(os.path.join(ROOT, 'models', 'garbage2.glb'), nodes, IMATS, ICREDIT)

if __name__ == '__main__':
    volvo_outside(sys.argv[1]); volvo_cabin(sys.argv[1]); iedalton_outside(sys.argv[2])
