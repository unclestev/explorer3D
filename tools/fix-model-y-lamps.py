# Makes the Model Y's tail and brake lights show (owner 2026-12-13: "the brake lights and tail lights are not working").
# In models/model-y.glb (the Sketchfab mesh, PR #122 / #129) the lamp the game lights (material Taillight, which
# js/game.js loadModel makes glow: a little at night, brightly when braking) sits behind the see-through dark red
# outer lens (material LensRed), so the lamps never looked lit; only the bumper's red reflectors, also Taillight, glowed.
# This: (1) the outer lens of each tail lamp (above 0.7 m) becomes Taillight, so the visible lens is what lights up;
# (2) the bumper reflectors (below 0.7 m) become Reflector, which never glows (real reflectors). Meshes the game lights
# are pushed 3.5 cm out from the car's end when loaded, so the lens is moved 3.5 cm in here to land where it was, and the
# reflectors, which are no longer pushed, are moved 3.5 cm out to land where the game showed them.
# Run once on the shipped file: python tools/fix-model-y-lamps.py models/model-y.glb   (it refuses to run twice)
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from glbtool import GLB
f = sys.argv[1] if len(sys.argv) > 1 else 'models/model-y.glb'
g = GLB(f); j = g.j
if any(m['name'] == 'Reflector' for m in j['materials']): sys.exit('already done: the model has a Reflector material')
mi = {m['name']: i for i, m in enumerate(j['materials'])}
j['materials'].append(dict(name='Reflector', doubleSided=True,
                           pbrMetallicRoughness=dict(baseColorFactor=[.22, .012, .012, 1], metallicFactor=0, roughnessFactor=.35)))
REFL = len(j['materials'])-1; PUSH = .035; YREF = .70
def split(mesh_name, low_mat, high_mat, shift_low, shift_high):
    m = [m for m in j['meshes'] if m['name'] == mesh_name][0]; p = m['primitives'][0]
    P = g.acc(p['attributes']['POSITION']); N = g.acc(p['attributes']['NORMAL']); I = g.acc(p['indices']).reshape(-1, 3)
    low = P[I].mean(1)[:, 1] < YREF; prims = []
    for sel, mat, dz in ((low, low_mat, shift_low), (~low, high_mat, shift_high)):
        if not sel.any(): continue
        Q = P.copy(); Q[:, 2] += dz                       # its own copy of the positions, moved along the car
        at = dict(POSITION=g.add(Q, 34962), NORMAL=g.add(N, 34962))
        prims.append(dict(attributes=at, indices=g.add(I[sel].astype('u4'), 34963), material=mat))
        print(mesh_name, j['materials'][mat]['name'], 'triangles', int(sel.sum()), 'moved %+.3f m along z' % dz)
    m['primitives'] = prims
# the outer lenses: reflector lenses stay LensRed; the lamp lenses become Taillight, built 3.5 cm in (toward +z: the rear is -z)
split('RearLenses', mi['LensRed'], mi['Taillight'], 0., +PUSH)
# the lamp inside: the bumper reflectors become Reflector and move out 3.5 cm (no longer pushed); the rest stays Taillight
split('Taillights', REFL, mi['Taillight'], -PUSH, 0.)
g.save(f); print('saved', f)
