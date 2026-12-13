# Checks that a car model's add-on parts sit on its body: for every vertex of the lamps, trim, plates, mirrors and
# spoiler, the distance to the nearest point of the painted / glass shell. Lamp meshes are moved 3.5 cm out from the
# car's end first, as js/game.js loadModel does. Usage: python tools/check-model-fit.py models/model-y.glb [max_cm]
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glbtool import GLB
from scipy.spatial import cKDTree
REACH = ('Mirrors', 'Spoiler')                      # parts that stand out on purpose (mirror caps, the spoiler's lip): only check that they touch the body
g = GLB(sys.argv[1]); lim = float(sys.argv[2]) if len(sys.argv) > 2 else 1.5
shell, parts = [], {}
for m in g.j['meshes']:
    for p in m['primitives']:
        P = g.acc(p['attributes']['POSITION']); I = g.acc(p['indices']).reshape(-1, 3); mat = g.j['materials'][p['material']]['name']
        if m['name'] in ('Body', 'Glasshouse'):
            T = P[I]; n = 6                                         # sample each triangle densely
            w = np.array([(a/n, b/n) for a in range(n+1) for b in range(n+1-a)])
            shell.append((T[:, None, 0]*(1-w[:, 0]-w[:, 1])[None, :, None]+T[:, None, 1]*w[None, :, 0, None]+T[:, None, 2]*w[None, :, 1, None]).reshape(-1, 3))
        elif m['name'] not in ('Cabin',) and not m['name'].startswith('Wheel'):
            Q = P[np.unique(I)].copy()
            if any(k in mat.lower() for k in ('tail', 'head')): Q[:, 2] += np.sign(Q[:, 2].mean())*.035
            parts.setdefault(m['name'] if m['name'] in REACH else m['name']+'/'+mat, []).append(Q)
tree = cKDTree(np.concatenate(shell))
bad = 0
for k, L in parts.items():
    Q = np.concatenate(L); d, _ = tree.query(Q); far = d > lim/100
    if k in REACH:
        print('%-34s %6d pts   nearest %4.1f cm   %s' % (k, len(Q), d.min()*100, 'touches' if d.min() < lim/100 else 'FLOATS')); bad += d.min() >= lim/100; continue
    print('%-34s %6d pts   max %5.1f cm   median %4.1f cm   %s' % (k, len(Q), d.max()*100, np.median(d)*100, ('%d over %.1f cm, e.g. %s' % (far.sum(), lim, np.round(Q[far][0], 3))) if far.any() else 'ok'))
    bad += far.any()
    if far.any():                                   # where: the worst spots, grouped to 10 cm
        cl = {}
        for q, dd in zip(Q[far], d[far]): kk = tuple(np.round(q*[1, 1, 1]/.1)*.1); cl[kk] = max(cl.get(kk, 0), dd)
        print('      worst at (x, y, z):', ', '.join('(%.1f, %.1f, %.1f) %.0f cm' % (*kk, v*100) for kk, v in sorted(cl.items(), key=lambda a: -a[1])[:6]))
print('ALL ON THE BODY' if not bad else '%d part(s) stand off the body' % bad)
