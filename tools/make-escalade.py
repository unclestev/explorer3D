#!/usr/bin/env python3
"""Builds the 2021 Cadillac Escalade from the Sketchfab download, which is not in the repo.

  "2021 Cadillac Escalade" by David_Holiday, CC BY 4.0
  https://sketchfab.com/3d-models/2021-cadillac-escalade-8330bdf5cbaf4e25a9031990ca8621de

  python3 tools/make-escalade.py out   path/to/2021_cadillac_escalade.glb models/escalade.glb
  python3 tools/make-escalade.py cabin path/to/2021_cadillac_escalade.glb models/escalade-cabin.glb

Same conventions as tools/make-fords.py (metres, front +z, ground y 0, driver +x, Wheel_* nodes, "Spin", MirrorL/R/C,
attributes quantized). Crests, lettering and number plates are left out. The cabin's parts are sorted, whole pieces at a
time (so every colour edge is one of the model's own), into named finishes; cockpit.js escMat gives each its colour and grain.
Needs numpy, scipy and fast_simplification."""
import json, struct, sys
import numpy as np
import fast_simplification as fs

MODE, SRC, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
CAB = MODE == 'cabin'
b=open(SRC,'rb').read(); L=struct.unpack('<I',b[12:16])[0]; g=json.loads(b[20:20+L]); BIN=b[28+L:]
CT={5126:'<f4',5123:'<u2',5125:'<u4',5121:'u1'}; NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}
def acc(i):
    a=g['accessors'][i];bv=g['bufferViews'][a['bufferView']];dt=np.dtype(CT[a['componentType']]);n=NC[a['type']]
    off=bv.get('byteOffset',0)+a.get('byteOffset',0);st=bv.get('byteStride',0) or n*dt.itemsize
    r=np.frombuffer(BIN,np.uint8,(a['count']-1)*st+n*dt.itemsize,off)
    idx=(np.arange(a['count'])[:,None]*st+np.arange(n*dt.itemsize)).ravel()
    return np.frombuffer(r[idx].tobytes(),dt).reshape(a['count'],n)
def local(nd):
    if 'matrix' in nd: return np.array(nd['matrix'],float).reshape(4,4).T
    M=np.eye(4);x,y,z,w=nd.get('rotation',[0,0,0,1])
    R=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
    M[:3,:3]=R*np.array(nd.get('scale',[1,1,1]));M[:3,3]=nd.get('translation',[0,0,0]);return M
parts={};modes={}
def walk(i,T):
    nd=g['nodes'][i];M=T@local(nd)
    if 'mesh' in nd:
        for p in g['meshes'][nd['mesh']]['primitives']:
            name=g['materials'][p['material']]['name'];modes[p.get('mode',4)]=modes.get(p.get('mode',4),0)+1
            if p.get('mode',4)!=4 or name.startswith('edge_color'): continue
            P=acc(p['attributes']['POSITION']).astype(float)@M[:3,:3].T+M[:3,3]
            N=acc(p['attributes']['NORMAL']).astype(float)@np.linalg.inv(M[:3,:3]);N/=np.maximum(np.linalg.norm(N,axis=1)[:,None],1e-9)
            I=acc(p['indices']).ravel().astype(np.int64).reshape(-1,3)
            if np.linalg.det(M[:3,:3])<0: I=I[:,::-1]
            parts.setdefault(name,[]).append((P,N,I))
    for c in nd.get('children',[]): walk(c,M)
for r in g['scenes'][0]['nodes']: walk(r,np.eye(4))
def join(l):
    off=0;Ps=[];Ns=[];Is=[]
    for P,N,I in l: Ps.append(P);Ns.append(N);Is.append(I+off);off+=len(P)
    return [np.vstack(Ps),np.vstack(Ns),np.vstack(Is)]
parts={k:join(v) for k,v in parts.items()}
allP=np.vstack([v[0] for v in parts.values()]);lo,hi=allP.min(0),allP.max(0)
paint=parts['Radiant_Silver_Metallic'][0];cx=(paint[:,0].min()+paint[:,0].max())/2
for v in parts.values():
    v[0]=(v[0]-[cx,lo[1],(lo[2]+hi[2])/2])*.0254

def take(P, N, I, mask):
    u, inv = np.unique(I[mask], return_inverse=True); return P[u], N[u], inv.reshape(-1, 3)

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

def pieces(P, I):
    lab = components(P, I)
    for l in np.unique(lab):
        m = lab == l; T = P[I[m]]; a, b = T.min((0, 1)), T.max((0, 1))
        yield m, a, b, (a + b) / 2, b - a

# ---- wheels
tyre = parts['Tires'][0]
WHEELS = {}
for sx, nx in ((1, 'L'), (-1, 'R')):
    for sz, nz in ((1, 'F'), (-1, 'R')):
        q = tyre[(tyre[:, 0] * sx > .55) & (tyre[:, 2] * sz > .8) & (tyre[:, 1] < 1.0)]
        c = (q.min(0) + q.max(0)) / 2
        WHEELS['Wheel_' + nz + nx] = (c, c[1], (q.max(0) - q.min(0))[0])
print('wheels', {k: (np.round(c, 3).tolist(), round(float(r), 3)) for k, (c, r, w) in WHEELS.items()})

# ---- the steering wheel: the rim is the big ring behind the screens; its tilt is the plane through it
RIM = np.array([.441, 1.337, .639])
P, N, I = parts['Misc_Interior']
rim = max((p for p in pieces(P, I) if np.abs(p[3] - RIM).max() < .06), key=lambda p: p[4][0])
Q = np.unique(P[I[rim[0]]].reshape(-1, 3).round(4), axis=0); ev = np.linalg.eigh(np.cov((Q - Q.mean(0)).T))[1]
axis = ev[:, 0] * np.sign(-ev[2, 0]); C = (rim[1] + rim[2]) / 2
print('steering wheel at', C.round(3), 'size', rim[4].round(3), 'tilt', round(float(np.degrees(np.arctan2(abs(axis[1]), abs(axis[2])))), 1))

GROUPS = {}
def add(group, mat, data):
    if len(data[2]): GROUPS.setdefault((group, mat), []).append(data)

OUTSIDE = {'Radiant_Silver_Metallic': 'Paint', 'Chrome_Bright.001': 'Chrome', 'Chrome_Bright_004': 'Rim', 'Chrome_Dark': 'RimDark',
    'galvano_chrome': 'Rim', 'WHL_Dark_Android1_001': 'RimDark', 'Paint_Black_Gloss_003': 'Gloss', 'spare_rim': 'RimDark', 'Tires': 'tire',
    'Metal_Rotor_Txt.001': 'Metal', 'Metal_Steel_Cast.001': 'Metal', 'Metal_Steel_Stainless': 'Metal', 'Paint_Galvano_Silver.001': 'Silver',
    'Plastic_Black_Smooth.001': 'BlackPlastic', 'paint_Black.001': 'BlackPlastic', 'Paint_Black_Gloss.002': 'Gloss', 'Misc_Blackout.001': 'BlackPlastic',
    'Misc_Primer.002': 'BlackPlastic', 'Rubber_Black.001': 'Rubber', 'combined_texture_maps.002': 'Silver', 'Plastic_Smoked.001': 'Gloss',
    'Headlight_Glass': 'LampCover', 'Tailights_Long': 'Taillight', 'Brakelight_Glass': 'Taillight', 'Brakelight_Reflector': 'Reflector',
    'Glass_Red_Tint': 'Reflector', 'Glass_Red_Tint.001': 'Reflector', '0021_DarkRed': 'Reflector', 'Glass_Amber.001': 'Amber',
    'headlight_metal.001': 'Headlight_lamp', 'LED_Light_Pipe.002': 'Headlight_lamp', 'lights.001': 'Headlight_lamp',
    'front_lamps_etched.001': 'Headlight_lamp', 'Material.002': 'Amber', 'Windows_Glass_1': 'Glass',
    'Misc_Interior': 'Seat', 'Misc_Interior.001': 'Lining', 'wood': 'Lining', 'wood.001': 'Lining', 'Fabric_Black_Speaker_Mesh': 'Lining',
    'BACK_SCREEN_MAIN_MENU': 'ScreenBlack', 'FRONT_OLED_SCREEN': 'ScreenBlack', 'Screens': 'ScreenBlack', 'front_hvac': 'ScreenBlack', 'REAR_HVAC': 'ScreenBlack'}

def crest(a, b, c, s):
    """the crests front and rear, the lettering beside them, the plate and the wheel caps"""
    if abs(c[0]) < .17 and .955 < c[1] < 1.14 and c[2] > 2.6 and s[0] < .3: return True
    if abs(c[0]) < .17 and 1.29 < c[1] < 1.42 and c[2] < -2.5 and s[0] < .3: return True
    for wc, R, w in WHEELS.values():
        if np.hypot(c[1] - wc[1], c[2] - wc[2]) < .05 and abs(c[0]) > abs(wc[0]) and max(s[1], s[2]) < .12: return True
    return False

wood_parts = {k: parts.pop(k) for k in ('wood', 'wood.001')} if CAB else {}
dropped = 0
for name, (P, N, I) in parts.items():
    if name == 'material' or name.startswith('Graphics_') or name == 'alpha_badges.002': dropped += len(I); continue
    keep = np.ones(len(I), bool); spin = np.zeros(len(I), bool); mirror = None
    if name == 'mirrors.002':
        for m, a, b, c, s in pieces(P, I):
            add('MirrorC' if abs(c[0]) < .3 else 'MirrorL' if c[0] > 0 else 'MirrorR', 'mirror', take(P, N, I, m))
        continue
    for m, a, b, c, s in pieces(P, I):
        if crest(a, b, c, s): keep &= ~m; dropped += int(m.sum()); continue
        r = .205
        if a[0] > C[0] - r and b[0] < C[0] + r and a[1] > C[1] - r and b[1] < C[1] + r and a[2] > C[2] - .13 and b[2] < C[2] + .13:
            if CAB and name not in ('Misc_Interior', 'Misc_Interior.001') and abs(c[0] - C[0]) < .06 and abs(c[1] - C[1]) < .045 and s[0] < .1:
                keep &= ~m; dropped += int(m.sum()); continue                      # the crest on the hub
            spin |= m
    if name not in OUTSIDE: raise SystemExit('unsorted material ' + name)
    if not CAB and name.startswith('Misc_Interior'):         # the file uses its cabin colour on grille backing and mouldings too
        for m, a, b, c, s in pieces(P, I):
            if a[2] > 1.7 or b[2] < -2.3 or b[1] < .62: keep &= ~m; add('body', 'BlackPlastic', take(P, N, I, m))
    for wn, (wc, R, w) in WHEELS.items():
        d = np.hypot(P[:, 1] - wc[1], P[:, 2] - wc[2]); inside = (d < R * 1.04) & (np.abs(P[:, 0] - wc[0]) < .24)
        wm = np.zeros(len(I), bool)
        for m, a, b, c, s in pieces(P, I):
            if inside[I[m]].all(): wm |= m
        wm &= keep
        if wm.any(): q = take(P, N, I, wm); add(wn, OUTSIDE[name], (q[0] - wc, q[1], q[2])); keep &= ~wm
    if (spin & keep).any(): q = take(P, N, I, spin & keep); add('Spin', OUTSIDE[name], (q[0] - C, q[1], q[2])); keep &= ~spin
    if keep.any(): add('body', OUTSIDE[name], take(P, N, I, keep))
print('left out:', dropped, 'triangles (crests, lettering, plate)')

def join_all(key):
    return join(GROUPS.pop(key))

def cut(P, N, I, x0):
    """split the triangles that cross the plane x = x0, so the edge there is a straight line"""
    P, N = list(P), list(N); out = []; made = {}
    def mid(i, j):
        k = (min(i, j), max(i, j))
        if k not in made:
            t = (x0 - P[i][0]) / (P[j][0] - P[i][0]); made[k] = len(P)
            P.append(P[i] + (P[j] - P[i]) * t); n = N[i] + (N[j] - N[i]) * t; N.append(n / max(np.linalg.norm(n), 1e-9))
        return made[k]
    for tri in I:
        side = [P[v][0] > x0 for v in tri]
        if all(side) or not any(side): out.append(list(tri)); continue
        k = [s != side[(q + 1) % 3] and s != side[(q + 2) % 3] for q, s in enumerate(side)].index(True)
        a, b, c = tri[k], tri[(k + 1) % 3], tri[(k + 2) % 3]; ab, ac = mid(a, b), mid(a, c)
        out += [[a, ab, ac], [ab, b, c], [ab, c, ac]]
    return np.array(P), np.array(N), np.array(out, I.dtype)

def sort_cabin():
    """the seat view: road wheels, lamps, glass, outer roof and the far ends of the body left out; the interior sorted
    into finishes a whole piece at a time"""
    for k in [k for k in GROUPS if k[0].startswith('Wheel_') or k[1] in ('tire', 'Rim', 'RimDark', 'Glass', 'LampCover', 'Taillight', 'Reflector', 'Headlight_lamp', 'Amber')]:
        GROUPS.pop(k)
    for P, N, I in wood_parts.values(): add('keep', 'EsWood', (P, N, I))
    inner = {'Seat', 'Lining'}
    for grp, mat in list(GROUPS):
        if grp != 'body': continue
        P, N, I = join_all((grp, mat)); c = P[I].mean(1)
        if mat == 'Paint':                                  # only the hood and lower sides: the roof and pillars poked through the lining
            m = (c[:, 1] < 1.5) & ((c[:, 2] > .9) | (c[:, 1] < 1.3))
            if m.any(): add(grp, mat, take(P, N, I, m))
            continue
        if mat not in inner:
            for m, a, b, c, s in pieces(P, I):
                if a[2] > 1.7 or b[2] < -2.6 or b[1] < .5: continue          # grille, tail and underside
                add('keep', {'Chrome': 'EsMetal', 'Silver': 'EsMetal', 'Metal': 'EsMetal', 'Gloss': 'EsPiano', 'ScreenBlack': 'EsScreen', 'Rubber': 'EsDoor', 'BlackPlastic': 'EsDoor'}[mat], take(P, N, I, m))
            continue
        add(grp, mat, (P, N, I))
    for grp in ('body', 'Spin'):
        for mat in list(inner):
            if (grp, mat) not in GROUPS: continue
            src = GROUPS.pop((grp, mat))
            for P, N, I in src:
                for m, a, b, c, s in pieces(P, I):
                    q = take(P, N, I, m)
                    if grp == 'Spin': add('Spin', 'EsWheel', q); continue
                    add('keep', finish(mat, a, b, c, s), q)
    for k in [k for k in GROUPS if k[0] == 'Spin' and k[1] not in ('EsWheel',)]:
        add('Spin', {'Chrome': 'EsMetal', 'Silver': 'EsMetal', 'Gloss': 'EsPiano'}.get(k[1], 'EsWheel'), join_all(k))
    for k in [k for k in GROUPS if k[0] == 'keep']: GROUPS[('body', k[1])] = GROUPS.pop(k)
    # the three screens the game draws on: the file's own curved glass, as separate meshes
    P, N, I = cut(*parts['BACK_SCREEN_MAIN_MENU'], .212)
    left = P[I].mean(1)[:, 0] > .212
    add('body', 'EsScreen', take(P, N, I, left)); add('ScreenC', 'EsScreen', take(P, N, I, ~left))
    for name, node in (('FRONT_OLED_SCREEN', 'ScreenI'), ('front_hvac', 'ScreenH'), ('Screens', 'ScreenR')):
        add(node, 'EsScreen', tuple(parts[name]))
    # their black copies in the dash are not wanted twice
    if ('body', 'EsScreen') in GROUPS:
        P, N, I = join_all(('body', 'EsScreen'))
        for m, a, b, c, s in pieces(P, I):
            if not (c[2] > .7 and 1.2 < c[1] < 1.5): add('body', 'EsScreen', take(P, N, I, m))

def finish(mat, a, b, c, s):
    ax, y, z = abs(c[0]), c[1], c[2]
    if b[1] < .8: return 'EsCarpet'
    if a[1] > 1.6 and s[2] > .1 and ax < .7 and z > .3: return 'EsHead'                     # the overhead console
    if y > 1.75: return 'EsHead'
    if mat == 'Lining' and z < -1.2 and .8 < y < 1.72 and ax < .7 and s[0] < .7 and s[2] < .7: return 'EsLeather'   # the third row
    if mat == 'Lining': return 'EsHead' if y > 1.55 else 'EsDoor'
    if ax > .7:                                                                              # doors and pillars
        if y > 1.45 and s[1] > .3: return 'EsHead'
        return 'EsLeather' if .9 < y < 1.3 and s[1] < .5 and s[2] > .5 else 'EsDoor'
    if z > .45:                                                                              # dash and the front of the console
        if y > 1.375: return 'EsDash'
        return 'EsLeather' if y > .95 and s[0] > .5 else 'EsDoor'
    if ax < .2: return 'EsLeather' if y > 1.05 else 'EsDoor'                                  # the console between the seats
    return 'EsLeather'                                                                       # the seats, every row

def decimate(P, N, I, keep, agg):
    if keep >= 1:           # nothing to thin: the file's own corners and normals, exactly (re-guessing them blotched the shine)
        _, first, inv = np.unique(np.round(np.hstack([P / .0001, N * 100])).astype(np.int64), axis=0, return_index=True, return_inverse=True)
        I = inv.ravel()[I]; I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])]
        used, back = np.unique(I, return_inverse=True)
        return P[first][used], N[first][used], back.reshape(-1, 3)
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


K = lambda c, m, r, a=1: (list(c), m, r, a)
LOOK = {'Paint': K((.016, .018, .024), .45, .3), 'Glass': K((.03, .04, .05), 0, .05, .26), 'LampCover': K((.5, .55, .6), 0, .05, .2),
        'Taillight': K((.35, .01, .01), .1, .2), 'Reflector': K((.22, .005, .005), .2, .3), 'Amber': K((.6, .24, .005), .1, .25),
        'Headlight_lamp': K((.55, .57, .6), .7, .2), 'BlackPlastic': K((.012, .012, .013), 0, .6), 'Gloss': K((.006, .006, .007), .3, .15),
        'Chrome': K((.5, .52, .55), .9, .15), 'Silver': K((.42, .43, .46), .85, .25), 'Metal': K((.18, .18, .19), .8, .35), 'Rim': K((.36, .37, .4), .85, .25),
        'RimDark': K((.02, .02, .022), .7, .35), 'tire': K((.01, .01, .011), 0, .9), 'Rubber': K((.01, .01, .011), 0, .9),
        'Seat': K((.09, .025, .01), 0, .55), 'Lining': K((.012, .012, .012), 0, .7), 'ScreenBlack': K((.004, .005, .006), .2, .15),
        'mirror': K((.3, .31, .33), .85, .15)}
LOOK.update({'Es' + n: K((.125, .125, .125), 0, .6) for n in ('Leather', 'Door', 'Dash', 'Head', 'Carpet', 'Piano', 'Metal', 'Wood', 'Wheel', 'Screen')})
KEEP = {} if CAB else {'Paint': 1, 'Seat': .07, 'Lining': .06, 'tire': .12, 'Rim': .12, 'RimDark': .14, 'Chrome': .4, 'Silver': .3,
        'BlackPlastic': .14, 'Gloss': .25, 'Glass': .25, 'Rubber': .2, 'Metal': .2, 'Headlight_lamp': .35, 'Taillight': .5, 'LampCover': .4}
out = {'asset': {'version': '2.0', 'generator': 'tools/make-escalade.py', 'copyright': 'David_Holiday, CC BY 4.0 (modified)'},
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


if CAB: sort_cabin()
tree, before, after = {}, 0, 0
for (grp, mat), lst in GROUPS.items():
    P, N, I = join(lst)
    if not len(I): continue
    before += len(I); n0 = len(I)
    P, N, I = decimate(P, N, I, 1 if grp.startswith(('Mirror', 'Screen')) else KEEP.get(mat, 1), 1 if mat == 'Paint' else 4)
    after += len(I)
    print('  %-10s %-16s %7d -> %6d' % (grp, mat, n0, len(I)))
    tree.setdefault(grp, {})[mat] = (P, N, I)
for grp, mats in tree.items():
    node(grp, mats, WHEELS[grp][0] if grp in WHEELS else C if grp == 'Spin' else (0, 0, 0))

while len(body) % 4: body.append(0)
out['buffers'] = [{'byteLength': len(body)}]
js = json.dumps(out, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4)
with open(OUT, 'wb') as f:
    f.write(b'glTF' + struct.pack('<II', 2, 28 + len(js) + len(body)))
    f.write(struct.pack('<I', len(js)) + b'JSON' + js)
    f.write(struct.pack('<I', len(body)) + b'BIN\x00' + bytes(body))
print(f'{OUT}: {before} -> {after} triangles, {(28 + len(js) + len(body)) / 1e6:.1f} MB')
