# Paints the rear of the Model Y's door-mirror housings white (owner 2026-12-12: "make them white").
# models/model-y.glb (the Sketchfab mesh, PR #122) has each mirror as a white front cap (in Body / Paint) and a glossy
# black housing (in TrimGloss) that also forms the stalk and the strip along the cap's base. Seen from behind, the whole
# housing round the glass was black; on the real car the white cap wraps round the dark glass as a rim. This moves the
# housing's triangles above the base strip and out past the stalk (|x| > XMIN, y > YMIN, the mirror's own pieces only)
# into a second primitive drawn in Paint; the glass (MirrorGlass), the base strip and the stalk stay as they were.
# Already applied in the v2 shipped file (2026-12-13): tools/prep-model-y-sketchfab.py bakes the same move in at
# build time, so TrimGloss already has a Paint primitive and this script refuses to run on it. Kept so an older
# glb can still be patched. Run once: python tools/fix-model-y-mirrors.py models/model-y.glb   (it refuses to run twice)
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glbtool import GLB
XMIN, YMIN = .86, 1.105                     # outboard of the stalk, above the black base strip
f = sys.argv[1] if len(sys.argv) > 1 else 'models/model-y.glb'
g = GLB(f); j = g.j
paint = [i for i, m in enumerate(j['materials']) if m['name'] == 'Paint'][0]
mesh = [m for m in j['meshes'] if m['name'] == 'TrimGloss'][0]
if len(mesh['primitives']) > 1: sys.exit('already done: TrimGloss has a Paint part')
p = mesh['primitives'][0]
P = g.acc(p['attributes']['POSITION']); I = g.acc(p['indices']).reshape(-1, 3); C = P[I].mean(1)
box = (np.abs(C[:, 0]) > .74) & (C[:, 1] > 1.06) & (C[:, 1] < 1.22) & (C[:, 2] > .55) & (C[:, 2] < .95)   # the mirrors
sel = box & (np.abs(C[:, 0]) > XMIN) & (C[:, 1] > YMIN)
print('mirror housing triangles', box.sum(), '-> white', sel.sum())
p['indices'] = g.add(I[~sel].astype('u4'), 34963)
mesh['primitives'].append(dict(attributes=dict(p['attributes']), indices=g.add(I[sel].astype('u4'), 34963), material=paint))
g.save(f); print('saved', f)
