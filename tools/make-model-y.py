# Older generator for a Model Y. It no longer produces the shipped models/model-y.glb: the player car is the
# Sketchfab model prepared by tools/prep-model-y-sketchfab.py ("2021 Tesla Model Y" by tonielpro520, CC BY 4.0,
# modified). Do not point this script at models/model-y.glb unless you mean to replace that file.
# Usage: python tools/make-model-y.py models/model-y-generated.glb
#
# Originally built the owner's 2023 Tesla Model Y Long Range AWD (Pearl White, 20" black Induction wheels,
# white interior).
#
# 2026-12-12 rebuild: the car is plain modelled geometry (no photo pieces pasted on). Sizes are the published ones
# (Tesla owner's manual, 2020-2024 Model Y, "Dimensions": length 4751, width 1921 without mirrors / 2129 with,
# height 1624, wheelbase 2890, front overhang 875, rear overhang 986, ground clearance 172, track 1636 mm). The side
# outline (roof, hood, windshield, hatch, front and rear faces, window line) was traced from the side-view drawing on
# that same manual page (760x229 px; front of the car at column 292, back at 748 = 4.751 m, ground at row 173,
# roof at row 14 = 1.624 m). tools/model-view.html?ref=<that drawing's URL> draws the model over it to check.
# Shapes the drawing can't give (plan view, cross sections, lamps) follow the owner's photos in tools/photos/.
# No logos, badges or lettering (CLAUDE.md §2).
#
# Units metres, front +z, ground y = 0, car centre at the origin (half way along its length). The game's model loader
# (js/game.js loadModel) wants: wheels as nodes named Wheel_* with their centre at the node origin; lamp meshes on their own
# with materials named Headlight / Taillight (it lights them, and pushes them 3.5 cm out from the car's end, so they're
# built 3.5 cm in); glass and trim materials named Glass / Trim (drawn over the paint without flicker).
import sys, json, struct, math
import numpy as np
from scipy.interpolate import PchipInterpolator as Pchip

L = 4.751; ZF, ZR = L/2, -L/2                  # front and rear bumper
WB = 2.890; ZA_F = ZF-.875; ZA_R = ZA_F-WB      # axles: 875 mm front overhang, 986 mm rear
TRACK = 1.636; TYRE_R = .356; TYRE_W = .255     # 255/40R20 on 20" wheels
HW = 1.921/2                                    # half the body width (no mirrors)
def Z(xf): return ZF-xf                         # xf: metres back from the front bumper (the drawing's axis)

# ---------- side outline traced from the manual's drawing: (xf, height) ----------
# front edge of the silhouette from the bumper over the hood and up the windshield to the roof
TOP_F = [(0, .735), (.02, .746), (.05, .766), (.083, .786), (.125, .807), (.167, .827), (.208, .848), (.26, .868), (.30, .889),
         (.354, .909), (.406, .93), (.458, .95), (.52, .97), (.604, .991), (.677, 1.011), (.75, 1.032), (.823, 1.052), (.906, 1.072),
         (.99, 1.093), (1.115, 1.113), (1.209, 1.134), (1.24, 1.154), (1.28, 1.175), (1.344, 1.215), (1.417, 1.256), (1.50, 1.297),
         (1.573, 1.338), (1.657, 1.379), (1.75, 1.42), (1.844, 1.461), (1.948, 1.501), (2.073, 1.542), (2.146, 1.563), (2.24, 1.583),
         (2.365, 1.604), (2.594, 1.624)]
# back edge: roof down the hatch glass to the spoiler lip, then the hatch face and bumper
TOP_R = [(2.938, 1.624), (3.199, 1.604), (3.355, 1.583), (3.48, 1.563), (3.595, 1.542), (3.688, 1.522), (3.793, 1.501), (3.876, 1.481),
         (3.949, 1.461), (4.022, 1.44), (4.095, 1.42), (4.168, 1.40), (4.23, 1.379), (4.293, 1.358), (4.355, 1.338), (4.407, 1.318),
         (4.47, 1.297), (4.522, 1.277), (4.605, 1.256), (4.66, 1.246), (4.695, 1.236),
         (4.712, 1.10), (4.722, .98), (4.733, .86), (4.744, .78), (4.751, .70)]
BOT = [(0, .44), (.02, .37), (.05, .31), (.125, .214), (.28, .176), (.6, .172), (4.2, .18), (4.32, .214), (4.41, .235), (4.55, .276),
       (4.62, .296), (4.70, .33), (4.74, .38), (4.751, .44)]
# the bottom of the side windows (glass base), rising toward the back
BELT_W = [(1.33, 1.06), (1.52, 1.081), (1.79, 1.112), (2.05, 1.127), (2.32, 1.144), (2.58, 1.162), (2.85, 1.177), (3.11, 1.192),
          (3.38, 1.213), (3.65, 1.236), (4.10, 1.236), (4.60, 1.232)]   # the window's bottom edge (owner's side photo, 2026-12-12)

def curve(pts):
    xs = [Z(p[0]) for p in pts][::-1]; ys = [p[1] for p in pts][::-1]
    return Pchip(xs, ys)
_top = curve(TOP_F+TOP_R); _bot = curve(BOT)
def top(z): return float(_top(min(ZF, max(ZR, z))))
def bot(z): return float(_bot(min(ZF, max(ZR, z))))
XF_COWL = 1.24                                  # windshield base at the centreline (the kink in the drawing's outline)
def crown(z):                                   # how much lower the hood / deck edge is than its centre
    xf = max(0., ZF-z)
    if xf < XF_COWL: return .012+.05*(xf/XF_COWL)**1.5
    return .062
_belt = Pchip([Z(p[0]) for p in BELT_W][::-1], [p[1] for p in BELT_W][::-1])
def belt(z):                                    # glass base / shoulder line along the side
    xf = ZF-z
    if xf <= 1.33:                              # ahead of the A pillar: the hood's edge, eased into the window line
        hood = top(z)-crown(z)
        if xf <= 1.24: return hood
        t = (xf-1.24)/.09; return hood+(1.058-hood)*t*t*(3-2*t)
    if xf >= 4.60: return min(top(z)-.004, 1.232)
    return float(_belt(z))

def hw(z):                                       # plan view: half width at the widest point of the section
    xf, xr = ZF-z, z-ZR
    h = HW-.010*math.exp(-((z+.10)/.85)**2)      # a slight waist at the doors
    h += .004*math.exp(-((z-ZA_R)/.45)**2)       # rear haunch over the back wheel
    if xf < .64: u = min(1, 1-xf/.64); h *= (1-u**2.3)**(1/2.3)        # rounded nose
    if xr < .52: u = min(1, 1-xr/.52); h *= (1-u**2.7)**(1/2.7)        # rounded tail corners (owner's rear photos)
    return max(h, 1e-4)
def ease(a, b, t): t = min(1, max(0, t)); return a+(b-a)*t*t*(3-2*t)
def expo(z):                                     # section shape: hood / tail boxier, cabin flanks a little rounder
    xf = ZF-z; k = ease(1, 0, (xf-1.0)/.4)+ease(0, 1, (xf-4.25)/.3)
    kr = ease(0, 1, (xf-4.0)/.5)                  # the tail: rounder, the shoulders rolling in over the lights
    return ease(3.4, 4.2, k)-.7*kr, ease(2.6, 3.0, k)-.25*kr  # nu (upper side), mu (upper top)
GB = .885                                        # the glass base sits at 88.5% of the half width (the shoulder below it)

def section(z):
    yb = bot(z); yt0 = top(z); bl = min(belt(z), yt0); h = hw(z); nu, mu = expo(z)
    yw = min(max(.60, yb+.35*(yt0-yb)), yb+.55*(yt0-yb))           # height of the widest point
    phi = math.acos(GB**(nu/2)); frac = math.sin(phi)**(2/mu)      # at x = GB*h the upper curve is frac of the way up
    yt = min(yt0, yw+(bl-yw)/frac) if bl < yt0-.002 else yt0
    return dict(z=z, yb=yb, yt=yt, ytop=yt0, belt=bl, hw=h, nu=nu, mu=mu, yw=yw, frac=frac)
def sec_pt(S, phi):                              # phi -pi/2 (bottom) .. pi/2 (top), right half
    if phi >= 0:
        c, s = math.cos(phi), math.sin(phi); x = S['hw']*c**(2/S['nu']); y = S['yw']+(S['yt']-S['yw'])*s**(2/S['mu'])
        t = (y-S['yw'])/max(1e-6, S['yt']-S['yw']); x *= 1-.03*t*t                  # a little tumblehome toward the shoulder
    else:
        c, s = math.cos(phi), -math.sin(phi); x = S['hw']*c**(2/5.); y = S['yw']-(S['yw']-S['yb'])*s**(2/5.)
        t = (S['yw']-y)/max(1e-6, S['yw']-S['yb']); x *= 1-.045*t*t                  # tucked under at the sills
    return x, y
def gbase(S):                                    # where the glass (or the hips) meets the body: one exact point per section
    pg = math.acos(GB**(S['nu']/2)); return pg, sec_pt(S, pg)
def halfwidth(z, y):                             # body half width at height y (for putting lamps and trim on the surface)
    S = section(z)
    if y > S['yt'] or y < S['yb']: return -1
    lo, hi = (0, math.pi/2) if y >= S['yw'] else (-math.pi/2, 0)
    for _ in range(40):
        m = (lo+hi)/2; _, ym = sec_pt(S, m)
        if ym < y: lo = m
        else: hi = m
    return sec_pt(S, (lo+hi)/2)[0]

# ---------- mesh helpers ----------
class Mesh:
    def __init__(s, name): s.name = name; s.P = []; s.prims = {}
    def v(s, p): s.P.append(tuple(float(c) for c in p)); return len(s.P)-1
    def tri(s, mat, a, b, c): s.prims.setdefault(mat, []).extend((a, b, c))
    def quad(s, mat, a, b, c, d): s.tri(mat, a, b, c); s.tri(mat, a, c, d)
def mirror_grid(m, G, matf):                     # G[i][j] right-half points; adds the mirrored left half, faces by matf(i,j)
    ni, nj = len(G), len(G[0])
    R = [[m.v(p) for p in row] for row in G]
    Lf = [[m.v((-p[0], p[1], p[2])) for p in row] for row in G]
    for i in range(ni-1):
        for j in range(nj-1):
            mt = matf(i, j)
            if mt is None: continue
            a, b, c, d = R[i][j], R[i+1][j], R[i][j+1], R[i+1][j+1]
            m.tri(mt, a, c, b); m.tri(mt, b, c, d)
            a, b, c, d = Lf[i][j], Lf[i+1][j], Lf[i][j+1], Lf[i+1][j+1]
            m.tri(mt, a, b, c); m.tri(mt, b, d, c)
    return R, Lf
def box(m, mat, c, s, both=False):               # an axis-aligned box: centre c, size s; both = also its mirror in x
    for sg in ((1, -1) if both else (1,)):
        cx, cy, cz = sg*c[0], c[1], c[2]; hx, hy, hz = s[0]/2, s[1]/2, s[2]/2
        P = [m.v((cx+dx*hx, cy+dy*hy, cz+dz*hz)) for dx in (-1, 1) for dy in (-1, 1) for dz in (-1, 1)]
        for a, b, c_, d in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)):
            m.quad(mat, P[a], P[b], P[c_], P[d])
def tube(m, mat, path, prof, cap=True):          # sweep a closed (u, v) profile along a path of (point, side, up) frames
    rings = []
    for (p, sd, up) in path:
        rings.append([m.v(np.array(p)+np.array(sd)*u+np.array(up)*v) for u, v in prof])
    n = len(prof)
    for i in range(len(rings)-1):
        for k in range(n):
            k2 = (k+1) % n; m.quad(mat, rings[i][k], rings[i+1][k], rings[i+1][k2], rings[i][k2])
    if cap:
        for r, fl in ((rings[0], 1), (rings[-1], -1)):
            for k in range(1, n-1):
                if fl > 0: m.tri(mat, r[0], r[k+1], r[k])
                else: m.tri(mat, r[0], r[k], r[k+1])

# ---------- greenhouse range ----------
XF_WS = XF_COWL; XF_RG = 4.62                    # windshield base (centre) and the rear glass base at the spoiler
ZG1, ZG0 = Z(XF_WS), Z(XF_RG)
def gpt(z, u):                                   # u 0 = glass base at the belt, .5 = top of the side glass, 1 = roof centre
    S = section(z); xf = ZF-z
    pg, (x0, y0) = gbase(S)
    H = max(0., S['ytop']-y0); r = min(.15, .55*H); rw = max(x0-.36*(H-r), .55*x0)
    if u <= .5: q = u/.5; pc = (x0+(rw-x0)*q, y0+(H-r)*q)                # side glass: a straight line leaning in
    else: a = (u-.5)/.5*math.pi/2; pc = (rw*math.cos(a)**(2/4.4), y0+(H-r)+r*math.sin(a)**(2/3.4))   # crown across the roof: flat on top, curving tightly at the edge (2026-12-12)
    w = ease(0, 1, (xf-3.35)/.55)
    if w <= 0: return [pc[0], pc[1], z]
    # behind the side windows: the hips. The body's own side carries on smoothly over the shoulder and up to the roof
    # (a curve leaving the belt along the body's slope), so there's no ledge where the glass meets the paint
    xa, ya = sec_pt(S, pg-.01); xb, yb_ = sec_pt(S, pg+.01)
    tx, ty = xb-xa, yb_-ya; tl = math.hypot(tx, ty) or 1; tx, ty = tx/tl, ty/tl
    k = .55*H/max(ty, .3)
    P0, P1, P2, P3 = (x0, y0), (x0+tx*k, y0+ty*k), (.55*x0, S['ytop']), (0., S['ytop'])
    q = u; b = ((1-q)**3, 3*(1-q)**2*q, 3*(1-q)*q*q, q**3)
    ph = (sum(bb*P[0] for bb, P in zip(b, (P0, P1, P2, P3))), sum(bb*P[1] for bb, P in zip(b, (P0, P1, P2, P3))))
    return [pc[0]+(ph[0]-pc[0])*w, pc[1]+(ph[1]-pc[1])*w, z]

# ---------- body ----------
NZ, NP = 190, 48
t = np.linspace(0, 1, NZ)
zs = ZR+(ZF-ZR)*((.5-.5*np.cos(np.pi*t))*.6+t*.4)
ZOPEN = (ZG0, Z(1.42))                           # the body is open under the greenhouse between these (rear glass base .. cowl)
zs = np.array(sorted(set(np.round(np.concatenate([zs, ZOPEN, [Z(x) for x in np.linspace(4.66, 4.75, 16)], [Z(x) for x in np.linspace(.002, .06, 8)]]), 6))))
SECS = [section(float(z)) for z in zs]
NL, NM, NT_ = 22, 14, 12                         # angles: lower half, side up to the glass base, glass base to the top
JG = NL+NM-1                                     # row index of the glass base
def phis_of(S):
    pg = gbase(S)[0]
    return np.concatenate([np.linspace(-math.pi/2, 0, NL, endpoint=False), np.linspace(0, pg, NM), np.linspace(pg, math.pi/2, NT_+1)[1:]])
body = Mesh('Body')
G = np.array([[[*sec_pt(S, float(ph)), S['z']] for ph in phis_of(S)] for S in SECS])
# wheel arches: push the body in to a dark wheel well around each wheel (radius RA in the side view)
RA = .425; XW = .70
well = np.zeros(G.shape[:2], bool)
for za in (ZA_F, ZA_R):
    dz, dy = G[:, :, 2]-za, G[:, :, 1]-TYRE_R; d = np.hypot(dz, dy)
    k = (d < RA) & (G[:, :, 0] > XW-.001)
    edge = k.copy(); inner = np.zeros_like(k)                 # inside vertices with an outside neighbour become the arch edge
    inner[1:-1, 1:-1] = k[1:-1, 1:-1] & k[:-2, 1:-1] & k[2:, 1:-1] & k[1:-1, :-2] & k[1:-1, 2:]
    inner |= k & (dy < -.03)                                  # below the axle the opening runs out under the car: no lip there
    edge &= ~inner
    sc = np.where(edge, RA/np.maximum(d, 1e-6), 1.)
    G[:, :, 2] = np.where(edge, za+dz*sc, G[:, :, 2]); G[:, :, 1] = np.where(edge, TYRE_R+dy*sc, G[:, :, 1])
    G[:, :, 0] = np.where(inner, XW, G[:, :, 0]); well |= inner
def body_mat(i, j):
    zc = (zs[i]+zs[i+1])/2
    if well[i:i+2, j:j+2].any(): return 'Trim'
    # under the greenhouse the body stays open above the glass base row (the greenhouse starts on that same row, so
    # there's no gap) and the cabin shows through the glass; kept as the cowl under the windshield's base
    if ZOPEN[0] < zc < ZOPEN[1] and j >= JG: return None
    if ZG1-.01 < zc <= ZOPEN[1]+.001 and j >= JG-1 and G[i:i+2, j:j+2, 0].max() < .60: return 'Trim'   # the black cowl under the windshield's foot (not out by the pillar)
    if j < 8: return 'Trim'                                              # underside
    return 'Paint'
mirror_grid(body, G.tolist(), body_mat)

# ---------- greenhouse: windshield, side glass, glass roof, rear glass; painted A and C pillars and a thin roof rail ----------
gh = Mesh('Glasshouse')
def ggrid(u0, u1, z0f, z1f, nz, nu, mat):
    Gg = [[gpt(z0f(u)+(z1f(u)-z0f(u))*i/nz, u) for u in np.linspace(u0, u1, nu+1)] for i in range(nz+1)]
    mirror_grid(gh, Gg, mat if callable(mat) else (lambda i, j: mat))
# The side of the greenhouse (2026-12-12), traced from the owner's photos. A side photo (camera fitted to this model from
# seven points, ~5 px rms: nearly straight from the side, 12.8 m away) gives the window opening, the B pillar and the
# divider, and the roof rail as (xf, height) tables; the front 3/4 photo gives the windshield's side edge. Owner: "the
# windows… come down a little lower on the door… shaped differently and go further towards the trunk… the white pillar
# from this angle is thinner as it goes from front to back"; earlier: "the pillar should flow cleanly from the front
# quarter panel up along the windshield… wider".
WIN_BOT = [(1.52, 1.081), (1.79, 1.112), (2.05, 1.127), (2.32, 1.144), (2.58, 1.162), (2.85, 1.177), (3.11, 1.192), (3.38, 1.213),
           (3.65, 1.249), (3.81, 1.309), (3.96, 1.363)]                  # the glass's lower edge, rising into a sharp tip at the back
WIN_TOP = [(1.52, 1.081), (1.68, 1.236), (1.78, 1.343), (1.91, 1.425), (2.05, 1.47), (2.31, 1.507), (2.58, 1.522), (2.85, 1.527),
           (3.12, 1.521), (3.38, 1.494), (3.67, 1.444), (3.84, 1.399), (3.96, 1.363)]   # front: the door glass's front edge
RAIL_TOP = [(2.32, 1.583), (2.59, 1.598), (2.86, 1.603), (3.14, 1.598), (3.43, 1.565), (3.73, 1.509), (3.88, 1.457), (3.97, 1.395)]
WS_EDGE = [(1.30, 1.072), (1.42, 1.16), (1.55, 1.25), (1.68, 1.34), (1.82, 1.42), (1.96, 1.48), (2.12, 1.53), (2.30, 1.57)]   # windshield's side edge
XB0, XB1, XQ0, XQ1 = 2.57, 2.71, 3.48, 3.52       # the black B pillar, and the thin black divider before the rear quarter glass
XWIN0, XWIN1 = WIN_BOT[0][0], WIN_BOT[-1][0]
XF_HDR = 2.10                                    # windshield top edge (the header) on the centreline
URAIL = .565                                     # where the roof's top surface starts ahead of / behind the rail table
def tab(T, xf): return float(np.interp(xf, [t[0] for t in T], [t[1] for t in T]))
def u_at_y(z, y):                                # where up the greenhouse (u) it reaches height y
    lo, hi = 0., 1.
    if gpt(z, lo)[1] >= y: return 0.
    if gpt(z, hi)[1] <= y: return 1.
    for _ in range(36):
        m = (lo+hi)/2
        if gpt(z, m)[1] < y: lo = m
        else: hi = m
    return (lo+hi)/2
def side_breaks(z):                              # u of each boundary up this section of the greenhouse
    xf = ZF-z; ur = gpt(z, URAIL)[1]
    w = ease(0, 1, (xf-2.12)/.2)*(1-ease(0, 1, (xf-3.90)/.07))           # the rail table, eased in behind the A pillar
    yrt = ur+(tab(RAIL_TOP, xf)-ur)*w if 2.12 < xf < 3.97 else ur
    ucs = max(u_at_y(z, yrt), .02)                                       # top of the rail: the roof's top surface starts here
    inwin = XWIN0 < xf < XWIN1
    ub = u_at_y(z, tab(WIN_BOT, xf)) if inwin else 0.
    ut = min(max(u_at_y(z, tab(WIN_TOP, xf)), ub), ucs) if inwin else ub
    uw = min(max(u_at_y(z, tab(WS_EDGE, xf)), ut), ucs) if xf < 2.30 else ucs
    return ub, ut, uw, ucs
def glass_mat(xf):                               # front door glass lighter (the cabin shows through, as in the photo)
    if XB0 <= xf < XB1 or XQ0 <= xf < XQ1: return 'Roof'
    return 'SideGlass' if xf < XB0 else 'SideGlassRear'
_zr = [ZG0+(ZG1-ZG0)*k/190 for k in range(191)]+[Z(x) for x in (XB0, XB1, XQ0, XQ1, XWIN0, XWIN1, 2.30)]
ZS = sorted(set(round(z, 6) for z in _zr if ZG0 <= z <= ZG1))
BRK = [side_breaks(z) for z in ZS]
def seg(k0, k1, n, matf):                         # one band up the side, between two of the breaks, along the whole greenhouse
    Gs = [[gpt(z, u) for u in np.linspace(b[k0] if k0 >= 0 else 0., b[k1], n+1)] for z, b in zip(ZS, BRK)]
    mirror_grid(gh, Gs, lambda i, j: matf(ZF-(ZS[i]+ZS[i+1])/2))
seg(-1, 0, 2, lambda xf: 'Paint')                                   # below the glass where its edge rises at the back
seg(0, 1, 10, lambda xf: glass_mat(xf) if XWIN0 <= xf < XWIN1 else 'Paint')   # the side windows
seg(1, 2, 6, lambda xf: 'Paint')                                    # A pillar, roof rail, C pillar
seg(2, 3, 8, lambda xf: 'Glass')                                    # the windshield's sides
UCS = {z: b[3] for z, b in zip(ZS, BRK)}
# across the top: rear glass, the black glass roof, windshield (see-through only in front of the front header)
_xg = Pchip([2.6, 3.3, 3.9, 4.35, 4.62], [.80, .70, .655, .62, .575])
def XG(xf): return 9. if xf < 2.6 else float(_xg(min(xf, 4.62)))     # half width of the glass: the rear glass is much
NU = 16                                                               # narrower than the body (broad white hips beside it)
def u_at_x(z, x, lo=URAIL):                                           # where across the top the surface is x out from the middle
    hi = 1.
    if gpt(z, lo)[0] <= x: return lo
    for _ in range(30):
        m = (lo+hi)/2
        if gpt(z, m)[0] > x: lo = m
        else: hi = m
    return (lo+hi)/2
ZT = ZS
UG = [u_at_x(z, XG(ZF-z), UCS[z]) for z in ZT]
TP = [[gpt(z, u) for u in np.linspace(UCS[z], ug, 5)] for z, ug in zip(ZT, UG)]          # painted hips beside the rear glass
TG = [[gpt(z, u) for u in np.linspace(ug, 1, NU+1)] for z, ug in zip(ZT, UG)]          # the glass, its edge exactly at XG
mirror_grid(gh, TP, lambda i, j: 'Paint')
mirror_grid(gh, TG, lambda i, j: 'Glass' if ZF-(ZT[i]+ZT[i+1])/2 < XF_HDR else 'Roof')
def third_brake(m, xf=3.98, hx=.13, hz=.018):   # the high-mounted brake light: a slim red bar at the top of the hatch glass
    P = []
    for xs in (-hx, hx):
        for dz in (-hz, hz):
            z = Z(xf)+dz; u = u_at_x(z, abs(xs)); q = gpt(z, u); P.append(m.v((xs, q[1]+.006, z)))
    m.quad('Reflector', P[0], P[1], P[3], P[2])
third_brake(gh)

# ---------- things on the surface: lamps, seams, handles ----------
def zfront(x, y, lo=1.6):
    hi = ZF+.01
    if halfwidth(lo, y) < abs(x): return None
    for _ in range(36):
        m = (lo+hi)/2
        if halfwidth(m, y) >= abs(x): lo = m
        else: hi = m
    return lo
def zrear(x, y, hi=-1.70):
    lo = ZR-.01
    if halfwidth(hi, y) < abs(x): return None
    for _ in range(36):
        m = (lo+hi)/2
        if halfwidth(m, y) >= abs(x): hi = m
        else: lo = m
    return hi
def surf_normal(x, y, z, sgn, e=.004):
    gy = -(halfwidth(z, y+e)-halfwidth(z, y-e))/(2*e); gz = -(halfwidth(z+e, y)-halfwidth(z-e, y))/(2*e)
    if not all(map(math.isfinite, (gy, gz))) or abs(gy) > 50 or abs(gz) > 50: return (0, 0, sgn)
    l = math.sqrt(1+gy*gy+gz*gz); return (1/l, gy/l, gz/l)
def patch(m, mat, f, nu, nv, push=.004, zfn=zfront, sgn=1, shift=0., both=True):
    # a surface patch: f(u,v) -> (x,y); z found on the body's front (sgn 1) or rear (sgn -1); pushed `push` out along the
    # body's surface normal (so the parts that wrap round a corner onto the side stand off the paint too)
    pts = []
    for i in range(nu+1):
        row = []
        for j in range(nv+1):
            x, y = f(i/nu, j/nv); z = zfn(x, y)
            if z is None: z = (1.3 if sgn > 0 else -1.3)
            n = surf_normal(x, y, z, sgn); row.append((x+n[0]*push, y+n[1]*push, z+n[2]*push+shift))
        pts.append(row)
    for side in ((1, -1) if both else (1,)):
        idx = [[m.v((side*p[0], p[1], p[2])) for p in row] for row in pts]
        for i in range(nu):
            for j in range(nv):
                a, b, c, d = idx[i][j], idx[i+1][j], idx[i][j+1], idx[i+1][j+1]
                if (side*sgn) > 0: m.tri(mat, a, b, c); m.tri(mat, b, d, c)
                else: m.tri(mat, a, c, b); m.tri(mat, b, c, d)
def wmax(y, z): return max(halfwidth(z, y), .1)
# ---------- lamps that wrap round the car's corners (owner's photos, 2026-12-12: a tail light and a front 3/4 view) ----------
# A lamp is laid out along a path round the corner of the body at one height (side -> corner -> rear face, or front face
# -> corner -> side): u runs along the path, and each (u, height) is found on the body by moving in or out across it.
def sub(f, u0, u1, v0, v1): return lambda a, b: f(u0+(u1-u0)*a, v0+(v1-v0)*b)
def disc(f, uc, vc, ru, rv): return lambda a, b: f(uc+ru*b*math.cos(2*math.pi*a), vc+rv*b*math.sin(2*math.pi*a))
class Wrap:
    def __init__(s, pts):                         # pts: (x, z) round the corner at the lamp's height, right half
        P = np.array(pts); d = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]
        s.P, s.u, s.len = P, d/d[-1], d[-1]
    def at(s, u):
        x = np.interp(u, s.u, s.P[:, 0]); z = np.interp(u, s.u, s.P[:, 1]); e = 1e-3
        x2 = np.interp(min(1, u+e), s.u, s.P[:, 0])-np.interp(max(0, u-e), s.u, s.P[:, 0])
        z2 = np.interp(min(1, u+e), s.u, s.P[:, 1])-np.interp(max(0, u-e), s.u, s.P[:, 1]); l = math.hypot(x2, z2) or 1
        return x, z, x2/l, z2/l
    def surf(s, u, y, out):                       # the body's surface at (u, y); out: which side of the path is outside
        x, z, tx, tz = s.at(u); nx, nz = out*-tz, out*tx
        inside = lambda d: halfwidth(z+nz*d, y) >= abs(x+nx*d)
        lo, hi = -.2, .2
        if not inside(lo): return (x, y, z)
        for _ in range(32):
            m = (lo+hi)/2
            if inside(m): lo = m
            else: hi = m
        return (x+nx*lo, y, z+nz*lo)
def wrap_patch(m, mat, W, out, F, nu, nv, push=.004, shift=0.):
    G = np.array([[W.surf(*F(i/nu, j/nv), out) for j in range(nv+1)] for i in range(nu+1)])
    Gu = np.gradient(G, axis=0); Gv = np.gradient(G, axis=1); N = np.cross(Gu, Gv)
    N /= np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-9)
    c = G.mean(axis=(0, 1)); flip = 1 if (N[nu//2, nv//2]*np.array([G[nu//2, nv//2][0], 0, G[nu//2, nv//2][2]-(c[2]-math.copysign(1, c[2])*.5)])).sum() > 0 else -1
    Q = G+N*flip*push; Q[:, :, 2] += shift
    for side in (1, -1):
        idx = [[m.v((side*q[0], q[1], q[2])) for q in row] for row in Q]
        for a in range(nu):
            for b in range(nv):
                A, B, C, D = idx[a][b], idx[a+1][b], idx[a][b+1], idx[a+1][b+1]
                if side*flip > 0: m.tri(mat, A, B, C); m.tri(mat, B, D, C)
                else: m.tri(mat, A, C, B); m.tri(mat, B, C, D)
lamps = Mesh('LampLenses')        # Trim* names: the game draws them over the paint without flicker. The lit parts (Headlight /
heads = Mesh('Headlights')        # Taillight) are built 3.5 cm in along the car: the game pushes those meshes out to the
tails = Mesh('Taillights')        # surface (js/game.js loadModel)
hous = Mesh('HeadlightHousings')
# headlights and the frunk lid's shut lines, traced on the owner's front 3/4 photo (2026-12-12): the outlines below are
# pixel positions on that 405 x 285 photo (the photo itself is not in the repo), projected onto the body through the
# photo's camera, fitted to this model from six matched points (PCAM: position, yaw, pitch, roll, focal length in px).
# The lamp: a blunt front end low by the lid's front corner, a long straight top edge rising to a sharp tip ~72 cm back,
# the bottom edge curving under it (deepest in the middle, ~10 cm); inside, a chrome band along the top, three lamp
# units and the LED line along the bottom. The lid's edge runs just above the lamp with paint between, then on from the
# lamp's tip to the windshield's corner.
PCAM = (1.5105, 1.465, 2.9524, -.7158, -.368, -.0205, 301.32); PW, PH = 405, 285
_pc = np.array(PCAM[:3]); _yw, _pt, _rl, _pf = PCAM[3:]
_fw = np.array([math.sin(_yw)*math.cos(_pt), math.sin(_pt), -math.cos(_yw)*math.cos(_pt)])
_rt = np.cross(_fw, [0, 1, 0]); _rt /= np.linalg.norm(_rt); _up = np.cross(_rt, _fw)
_rt, _up = _rt*math.cos(_rl)+_up*math.sin(_rl), -_rt*math.sin(_rl)+_up*math.cos(_rl)
_BP = np.array(body.P); _BT = np.concatenate([np.array(I).reshape(-1, 3) for I in body.prims.values()])
_BT = _BT[(_BP[_BT][:, :, 2].min(1) > .9) & (_BP[_BT][:, :, 0].max(1) > 0)]; _BTr = _BP[_BT]
_v0, _e1, _e2 = _BTr[:, 0], _BTr[:, 1]-_BTr[:, 0], _BTr[:, 2]-_BTr[:, 0]
def photo_hit(u, v):                                # the body point seen at photo pixel (u, v)
    d = _fw+(u-PW/2)/_pf*_rt-(v-PH/2)/_pf*_up; d /= np.linalg.norm(d)
    h = np.cross(d, _e2); a = (_e1*h).sum(1); ok = np.abs(a) > 1e-12; fa = np.where(ok, 1/np.where(ok, a, 1), 0)
    s_ = _pc-_v0; uu = fa*(s_*h).sum(1); q = np.cross(s_, _e1); vv = fa*(q@d); t = fa*(_e2*q).sum(1)
    good = ok & (uu >= 0) & (vv >= 0) & (uu+vv <= 1) & (t > 1e-4)
    return _pc+d*t[good].min() if good.any() else None
def resample(P, n):
    P = np.array(P, float); d = np.r_[0, np.cumsum(np.hypot(*np.diff(P, axis=0).T))]; t = np.linspace(0, d[-1], n)
    return np.c_[np.interp(t, d, P[:, 0]), np.interp(t, d, P[:, 1])]
def photo_patch(m, mat, F, nu, nv, push=.004, shift=0.):   # F(a, b) -> photo pixel; the patch lies on the body there, both sides
    G = np.array([[photo_hit(*F(i/nu, j/nv)) for j in range(nv+1)] for i in range(nu+1)])
    N = np.cross(np.gradient(G, axis=0), np.gradient(G, axis=1)); N /= np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-9)
    N *= np.sign(((_pc-G)*N).sum(2, keepdims=True))   # facing the photo's camera = outward
    Q = G+N*push; Q[:, :, 2] += shift
    for side in (1, -1):
        idx = [[m.v((side*q[0], q[1], q[2])) for q in row] for row in Q]
        for a in range(nu):
            for b in range(nv):
                A_, B, C, D = idx[a][b], idx[a+1][b], idx[a][b+1], idx[a+1][b+1]
                m.tri(mat, A_, B, C); m.tri(mat, B, D, C)
HL_TOP = [(157, 171), (160, 168), (165, 164), (172, 160), (180, 156), (190, 153), (200, 150), (210, 147), (220, 144), (230, 141), (240, 138), (248, 134), (252, 131), (256, 130)]
HL_BOT = [(157, 171), (163, 173), (170, 175), (178, 176), (185, 175.5), (195, 174), (205, 173), (215, 171), (225, 168), (232, 165), (238, 162), (242, 158), (246, 153), (250, 148), (253, 143), (255, 138), (256, 130)]
_HT, _HB = resample(HL_TOP, 61), resample(HL_BOT, 61)
def hpx(a, b):                                       # photo pixel at (a along the lamp, b from its top edge to its bottom)
    a = min(1, max(0, a)); k = a*60; i = min(59, int(k)); f = k-i
    t = _HT[i]*(1-f)+_HT[i+1]*f; bt = _HB[i]*(1-f)+_HB[i+1]*f; return tuple(t+(bt-t)*b)
def hsub(a0, a1, b0, b1): return lambda a, b: hpx(a0+(a1-a0)*a, b0+(b1-b0)*b)
def pdisc(cx, cy, r): return lambda a, b: (cx+r*b*math.cos(2*math.pi*a), cy+r*b*math.sin(2*math.pi*a))
photo_patch(hous, 'Trim', hsub(0, 1, -.14, 1.12), 48, 5, push=.0035)                        # thin black surround
photo_patch(lamps, 'TrimLens', hsub(0, 1, 0, 1), 48, 5, push=.005)                           # dark lens
photo_patch(lamps, 'TrimChrome', hsub(.30, .97, .10, .40), 30, 2, push=.0062)                # chrome band along the top
for c in ((192, 161), (211, 157), (229, 152)):                                               # the row of lamp units
    photo_patch(lamps, 'TrimChrome', pdisc(*c, 4.2), 12, 2, push=.0066)
    photo_patch(heads, 'Headlight', pdisc(*c, 2.8), 12, 2, push=.0072, shift=-.035)
photo_patch(heads, 'Headlight', hsub(.03, .74, .80, .93), 40, 1, push=.0068, shift=-.035)   # LED line along the bottom
def photo_line(m, mat, pts, hw=.45, n=60, push=.003):   # a thin line on the body along photo pixels (hw: half width, px)
    P = resample(pts, n); d = np.gradient(P, axis=0); d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9); nrm = np.c_[-d[:, 1], d[:, 0]]
    photo_patch(m, mat, lambda a, b: tuple(P[min(n-1, int(round(a*(n-1))))]+nrm[min(n-1, int(round(a*(n-1))))]*hw*(2*b-1)), n-1, 1, push=push)
# tail lights: from a pointed tip on the side, round the rear corner onto the hatch to a rounded end inboard. The hatch's
# shut line splits it near the corner. Side part: smoked lens over a red lower section; hatch part: smoked red with a
# bright C-shaped light guide, open toward the corner; red light along the top and round the inboard end
YT = 1.03
_xc = halfwidth(Z(4.66), YT)
WT = Wrap([(halfwidth(z, YT), z) for z in np.linspace(Z(4.34), Z(4.66), 26)]
          +[(x, zrear(x, YT, hi=Z(4.3))) for x in np.linspace(_xc-.004, .44, 30)])
UG = float(WT.u[np.argmin(np.abs(WT.P[:, 0]-.72)+(WT.P[:, 1] > Z(4.66))*9)])    # where the hatch's shut line (x = .72) crosses
def tailw(u, v):
    top_ = 1.062+.046*math.sin(math.pi/2*min(1, u/.28))-.014*max(0, u-.6)
    low = 1.056-.105*math.sin(math.pi/2*min(1, u/.45))+.04*max(0, (u-.82)/.18)**1.5
    tip = max(0, (u-.93)/.07); mid = (top_+low)/2; h = (top_-low)/2*(1-tip**2)**.5
    return u, mid+(v*2-1)*h
WTO = 1
wrap_patch(lamps, 'TrimSmokeRed', WT, WTO, tailw, 44, 5, push=.004)
wrap_patch(tails, 'Taillight', WT, WTO, sub(tailw, .03, UG-.01, 0, .40), 18, 2, push=.0062, shift=.035)      # red lower section, side part
wrap_patch(tails, 'Taillight', WT, WTO, sub(tailw, .05, 1, .86, 1), 40, 1, push=.006, shift=.035)            # red along the top
wrap_patch(tails, 'Taillight', WT, WTO, sub(tailw, .90, 1, 0, .86), 4, 3, push=.006, shift=.035)             # round the inboard end
wrap_patch(lamps, 'TrimGuide', WT, WTO, sub(tailw, UG+.04, .90, .62, .67), 20, 1, push=.0058)                # the C light guide: top,
wrap_patch(lamps, 'TrimGuide', WT, WTO, sub(tailw, UG+.04, .90, .30, .35), 20, 1, push=.0058)                # bottom,
wrap_patch(lamps, 'TrimGuide', WT, WTO, sub(tailw, .885, .905, .30, .67), 2, 3, push=.0058)                    # and its closed end
wrap_patch(lamps, 'TrimClear', WT, WTO, sub(tailw, UG+.07, .30+UG*.5, .40, .56), 4, 1, push=.0056)          # reversing light
wrap_patch(lamps, 'Trim', WT, WTO, sub(tailw, UG-.003, UG+.003, -.05, 1.05), 1, 6, push=.0066)               # the hatch's shut line
# seams and black details drawn on the surface (Trim)
trim = Mesh('Details')
# the frunk lid: its front edge across the nose (from the middle, x 0 at photo x ~96), up past the lamp's front end,
# along the lamp's top edge ~4 px above it, then from the lamp's tip back to the windshield's corner
photo_line(trim, 'Trim', [(96, 157.6), (110, 159.6), (125, 161.2), (140, 162.4), (150, 163), (156, 163)], n=24)
photo_line(trim, 'Trim', [(156, 163)]+[(x, y-4.2) for x, y in HL_TOP[3:]]+[(259, 125.5), (266, 119), (275, 111), (285, 102), (293, 95), (299, 91)], n=70)
def strip(pts, w):
    def f(u, v):
        n = len(pts)-1; k = min(n-1, int(u*n)); q = u*n-k; x = pts[k][0]+(pts[k+1][0]-pts[k][0])*q; y = pts[k][1]+(pts[k+1][1]-pts[k][1])*q
        dx, dy = pts[k+1][0]-pts[k][0], pts[k+1][1]-pts[k][1]; l = math.hypot(dx, dy) or 1
        return x+(-dy/l)*(v-.5)*w, y+(dx/l)*(v-.5)*w
    return f
# rear: the hatch's shut line (straight down through the tail lights, big round corners into a low bottom edge),
# the plate recess, red reflectors on the diffuser
HP = [(.72, 1.09), (.72, .76)]+[(.58+.14*math.cos(a), .74-.14*math.sin(a)) for a in np.linspace(0, math.pi/2, 7)]+[(.30, .60), (0, .60)]
patch(trim, 'Trim', strip(HP, .006), 40, 1, push=.0045, zfn=zrear, sgn=-1)
plate = Mesh('Plate')
patch(plate, 'Plate', lambda u, v: (.155*(2*u-1), .69+.152*v), 8, 2, push=.007, zfn=zrear, sgn=-1, both=False)
patch(trim, 'Trim', lambda u, v: (.170*(2*u-1), .675+.182*v), 8, 2, push=.005, zfn=zrear, sgn=-1, both=False)
# between the tail lights (owner's rear photos): the hatch's upper panel overhangs the lower one, a dark shadow line
# joining the lights' inboard tips across the hatch, dipping a little in the middle; the rear camera above the plate;
# small plate lamps either side of it. (The real car's emblem and lettering are left off: no brand marks.)
patch(trim, 'Trim', strip([(0, .992), (.20, .995), (.36, 1.003), (.455, 1.016)], .007), 24, 1, push=.004, zfn=zrear, sgn=-1)
patch(trim, 'Trim', strip([(0, 1.000), (.20, 1.003), (.36, 1.011), (.455, 1.024)], .003), 24, 1, push=.0045, zfn=zrear, sgn=-1)   # its sharp top edge
patch(trim, 'Trim', disc(lambda u, v: (u, v), 0, .878, .021, .021), 12, 2, push=.006, zfn=zrear, sgn=-1, both=False)   # rear camera
patch(plate, 'TrimClear', disc(lambda u, v: (u, v), 0, .878, .008, .008), 10, 1, push=.0075, zfn=zrear, sgn=-1, both=False)   # its lens
for px in (-.11, .11):
    patch(plate, 'TrimClear', lambda u, v, px=px: (px-.022+.044*u, .862+.008*v), 3, 1, push=.0075, zfn=zrear, sgn=-1, both=False)   # plate lamps
patch(trim, 'Trim', lambda u, v: (.80*u, .295+.115*v+.035*u**6*v), 24, 3, push=.0035, zfn=lambda x, y: zrear(x, y, hi=Z(4.35)), sgn=-1)   # black diffuser across the bumper's foot
patch(plate, 'Reflector', strip([(.56, .385), (.80, .385)], .018), 6, 1, push=.006, zfn=zrear, sgn=-1)
# front: the frunk lid's shut line, the wide lower intake, corner fog-light slots, the front plate
patch(trim, 'Trim', lambda u, v: (.58*u, .30+.075*v-.02*u**4), 12, 2, push=.003, zfn=zfront)
patch(trim, 'Trim', strip([(.74, .40), (.82, .415), (.87, .46)], .022), 6, 1, push=.003, zfn=zfront)
patch(plate, 'Plate', lambda u, v: (.155*(2*u-1), .43+.152*v), 8, 2, push=.007, zfn=zfront, both=False)
patch(trim, 'Trim', lambda u, v: (.170*(2*u-1), .415+.182*v), 8, 2, push=.005, zfn=zfront, both=False)

def y_on_top(x, z):                              # height of the body's upper surface at (x, z)
    S = section(z); lo, hi = 0., math.pi/2
    for _ in range(40):
        m = (lo+hi)/2; xm, _ = sec_pt(S, m)
        if xm > abs(x): lo = m
        else: hi = m
    return sec_pt(S, (lo+hi)/2)[1]
def top_line(m, mat, pts, w=.0035, n=24, push=.003):   # a thin line on the top surface through (x, xf) points, both sides
    P = []
    for k in range(n+1):
        q = k/n*(len(pts)-1); i = min(int(q), len(pts)-2); f = q-i
        x = pts[i][0]+(pts[i+1][0]-pts[i][0])*f; z = Z(pts[i][1]+(pts[i+1][1]-pts[i][1])*f); P.append((x, z))
    for side in (1, -1):
        ids = []
        for k, (x, z) in enumerate(P):
            j = min(k, n-1); dx = P[j+1][0]-P[j][0]; dz = P[j+1][1]-P[j][1]; l = math.hypot(dx, dz) or 1
            for s_ in (-.5, .5):
                xx, zz = x+(-dz/l)*s_*w, z+(dx/l)*s_*w; ids.append(m.v((side*xx, y_on_top(xx, zz)+push, zz)))
        for k in range(n):
            a, b, c, d = ids[2*k], ids[2*k+1], ids[2*k+3], ids[2*k+2]
            if side > 0: m.quad(mat, a, d, c, b)
            else: m.quad(mat, a, b, c, d)
# sides: door shut lines, flush door handles, the fender camera, arch cladding, rocker
def side_patch(m, mat, f, nu, nv, push=.003):
    for side in (1, -1):
        idx = []
        for i in range(nu+1):
            row = []
            for j in range(nv+1):
                z, y = f(i/nu, j/nv); x = max(halfwidth(z, max(y, bot(z)+.012)), .3)+push
                row.append(m.v((side*x, y, z)))
            idx.append(row)
        for i in range(nu):
            for j in range(nv):
                a, b, c, d = idx[i][j], idx[i+1][j], idx[i][j+1], idx[i+1][j+1]
                if side > 0: m.tri(mat, a, c, b); m.tri(mat, b, c, d)
                else: m.tri(mat, a, b, c); m.tri(mat, b, d, c)
def vline(z0, z1, y0, y1, w=.006):
    return lambda u, v: (z0+(z1-z0)*u+(v-.5)*w, y0+(y1-y0)*u)
for zz in ((Z(1.43), Z(1.45), .31, 1.05), (Z(2.60), Z(2.64), .31, 1.10), (Z(3.62), Z(3.46), 1.18, .80)):   # front door front edge, B pillar, rear door back edge
    side_patch(trim, 'Trim', vline(*zz), 10, 1)
side_patch(trim, 'Trim', lambda u, v: (ZA_R+math.cos(math.radians(68-58*u))*(RA+.075+(v-.5)*.006), TYRE_R+math.sin(math.radians(68-58*u))*(RA+.075+(v-.5)*.006)), 12, 1)   # rear door edge round the arch
for zc in (Z(2.47), Z(3.48)):                                         # flush handles (black), where the side photo has them
    side_patch(trim, 'Trim', lambda u, v, zc=zc: (zc+.17*u, 1.012+.022*(v-.5)), 8, 1, push=.004)
for za in (ZA_F, ZA_R):                                               # matte black arch cladding (owner's wheel photo)
    side_patch(trim, 'Trim', lambda u, v, za=za: (za+math.cos(math.radians(-4+188*u))*(RA+.004+.05*v), TYRE_R+math.sin(math.radians(-4+188*u))*(RA+.004+.05*v)), 40, 2, push=.005)
side_patch(trim, 'Trim', lambda u, v: (ZA_F-RA-.03+((ZA_R+RA+.03)-(ZA_F-RA-.03))*u, .20+.085*v), 30, 2, push=.004)   # black rocker
# side cameras (with the turn repeaters) on the front fenders just behind the wheel arches: a slim glossy black slanted
# shape, ~9 x 3.5 cm, its back end higher (owner 2026-12-12: "add the side camera black to the sides behind the wheels")
side_patch(trim, 'TrimCam', lambda u, v: (Z(1.18)-.092*u, .80+.02*u+(.024+.012*u)*v), 8, 2, push=.006)   # where the side photo has it

# ---------- rear spoiler: the thin black lip across the top of the tailgate (2026-12-12 photos) ----------
def spoiler(m, mat, hx=.60, N=24):
    # a thin wedge sitting on the deck at the top of the tailgate: it follows the deck's curve across the car and the
    # tail's rounded plan (its back edge stands ~3 cm proud of the hatch face at every point across), tapering at the ends
    prof = [(0, -.02), (-.04, -.018), (-.10, -.012), (-.12, .006), (-.115, .02), (-.06, .016), (0, .004)]   # (dz back, dy)
    def at(i, k):
        x = -hx+2*hx*i/N; q = abs(x)/hx; th = (1-q**6)**.5
        zface = zrear(abs(x), 1.20, hi=Z(4.3)) or Z(4.70); zroot = min(zface+.08, ZG0-.004)   # on the deck behind the glass
        ln = (zroot-(zface-.025))/.12                     # the back edge 2.5 cm behind the hatch face
        yd = y_on_top(x, zroot); dz, dy = prof[k]
        return (x, yd+dy*(.45+.55*th), zroot+dz*ln*(.55+.45*th))
    for i in range(N):
        for k in range(len(prof)):
            k2 = (k+1) % len(prof)
            ids = [m.v(p) for p in (at(i, k), at(i+1, k), at(i+1, k2), at(i, k2))]; m.quad(mat, *ids)
    for i, flip in ((0, 1), (N, -1)):
        ring = [m.v(at(i, k)) for k in range(len(prof))]
        for k in range(1, len(prof)-1):
            if flip > 0: m.tri(mat, ring[0], ring[k+1], ring[k])
            else: m.tri(mat, ring[0], ring[k], ring[k+1])
spl = Mesh('Spoiler'); spoiler(spl, 'Trim')

# ---------- door mirrors: painted caps on black arms at the base of the A pillar (2129 mm across them) ----------
mir = Mesh('Mirrors')
def ellipsoid(m, mat, c, r, nu=16, nv=10):
    for side in (1, -1):
        idx = []
        for i in range(nu+1):
            a = i/nu*2*math.pi; row = []
            for j in range(nv+1):
                b = -math.pi/2+j/nv*math.pi; p = (c[0]+r[0]*math.cos(b)*math.cos(a), c[1]+r[1]*math.sin(b), c[2]+r[2]*math.cos(b)*math.sin(a))
                row.append(m.v((side*p[0], p[1], p[2])))
            idx.append(row)
        for i in range(nu):
            for j in range(nv):
                a_, b_, c_, d_ = idx[i][j], idx[i+1][j], idx[i][j+1], idx[i+1][j+1]
                if side > 0: m.tri(mat, a_, c_, b_); m.tri(mat, b_, c_, d_)
                else: m.tri(mat, a_, b_, c_); m.tri(mat, b_, d_, c_)
ZM = Z(1.62)                                      # both photos put the mirror ~14 cm further back than before
ellipsoid(mir, 'Paint', (.975, 1.12, ZM), (.09, .052, .055))
ellipsoid(mir, 'Glass', (.975, 1.12, ZM-.035), (.082, .045, .022))
ellipsoid(mir, 'Trim', (.885, 1.078, ZM+.012), (.095, .03, .045))       # the stalk, from inside the door's top to the cap

# ---------- the cabin, seen through the glass: white seats, black dash, white door tops ----------
# (materials named Interior*: traffic copies of the car leave them out, as their glass is opaque)
cab = Mesh('Cabin')
XIN = .70                                          # inner face of the doors
box(cab, 'InteriorBlack', (0, .36, Z(2.75)), (2*XIN, .04, 3.0))            # floor
box(cab, 'InteriorBlack', (0, .80, Z(1.62)), (2*XIN, .34, .42))           # dash
box(cab, 'InteriorBlack', (0, .99, Z(1.50)), (2*XIN-.06, .06, .35))       # dash top
box(cab, 'InteriorWood', (0, .90, Z(1.84)), (2*XIN-.06, .03, .025))            # the wood strip across the dash
box(cab, 'InteriorBlack', (0, 1.06, Z(1.86)), (.36, .22, .02))            # centre screen
box(cab, 'InteriorScreen', (0, 1.06, Z(1.875)), (.34, .20, .004))
box(cab, 'InteriorBlack', (0, .60, Z(2.30)), (.26, .22, .80))             # centre console
for side_ in (1, -1):                                                  # door panels: white top roll, black below
    box(cab, 'InteriorSeat', (side_*(XIN-.02), belt(Z(2.6))-.05, Z(2.6)), (.05, .07, 2.2))
    box(cab, 'InteriorBlack', (side_*(XIN-.01), .70, Z(2.6)), (.03, .40, 2.2))
def seat(cx, zb, w=.50, back=.62, cushion=.50, hb=.47):            # a seat: cushion, backrest and headrest in white
    box(cab, 'InteriorSeat', (cx, hb, zb+cushion/2), (w, .12, cushion))
    for k in range(6):                                                 # backrest, leaning back 14 degrees
        a = math.radians(14); yy = hb+.06+k*back/6; zz = zb-.04-(k*back/6)*math.tan(a)
        box(cab, 'InteriorSeat', (cx, yy+back/12, zz), (w*(1-.03*k), back/6+.01, .12))
    box(cab, 'InteriorSeat', (cx, hb+.06+back+.10, zb-.04-back*math.tan(math.radians(14))-.02), (w*.55, .16, .09))   # headrest
for sx in (-.37, .37): seat(sx, Z(2.45))                              # front seats
seat(0, Z(3.40), w=1.30, back=.58, cushion=.48, hb=.50)                # rear bench
box(cab, 'InteriorBlack', (0, .70, Z(4.10)), (2*XIN-.1, .02, .9))         # cargo floor
# steering wheel: the driver sits on the car's left, which is +x here (the game turns the model half round)
wheel_c = np.array((.37, .93, Z(2.02))); tilt = math.radians(68)
sd, up = np.array((1., 0, 0)), np.array((0., math.sin(tilt), math.cos(tilt)))
nrm = np.cross(sd, up)
path = []
for a in np.linspace(0, 2*math.pi, 29):
    rad = sd*math.cos(a)+up*math.sin(a); path.append((wheel_c+rad*.185, rad, nrm))
tube(cab, 'InteriorBlack', path, [(.016*math.cos(b), .016*math.sin(b)) for b in np.linspace(0, 2*math.pi, 7)[:-1]], cap=False)
box(cab, 'InteriorBlack', tuple(wheel_c), (.30, .04, .05))

# ---------- wheels: tyre and the black 20" Induction wheel: ten blades that fan out wider toward the rim, swept like a turbine ----------
def wheel_mesh(name, outward):
    m = Mesh(name); RIM = .254
    def lathe(mat, prof, n=48):                 # prof: (x across the tyre, r) points; revolved about the x axis
        idx = []
        for i in range(n+1):
            a = i/n*2*math.pi; idx.append([m.v((outward*px, pr*math.cos(a), pr*math.sin(a))) for px, pr in prof])
        for i in range(n):
            for j in range(len(prof)-1):
                a_, b_, c_, d_ = idx[i][j], idx[i+1][j], idx[i][j+1], idx[i+1][j+1]
                if outward > 0: m.tri(mat, a_, b_, c_); m.tri(mat, b_, d_, c_)
                else: m.tri(mat, a_, c_, b_); m.tri(mat, b_, c_, d_)
    w = TYRE_W/2
    lathe('Tyre', [(-w*.9, RIM), (-w, RIM+.03), (-w*.98, TYRE_R-.035), (-w*.85, TYRE_R-.006), (-w*.5, TYRE_R), (w*.5, TYRE_R), (w*.85, TYRE_R-.006), (w*.98, TYRE_R-.035), (w, RIM+.03), (w*.9, RIM)])
    lathe('Rim', [(w*.9, RIM), (w*.86, RIM-.006), (w*.80, RIM-.012), (w*.30, RIM-.02)])                       # outer lip and barrel
    lathe('Well', [(w*.30, RIM-.02), (-w*.2, .19), (-w*.2, 0.)], 24)                                          # dark inside (brake, hub)
    FACE = w*.80
    for k in range(10):                                                                                        # ten blades
        a0 = k/10*2*math.pi; rows = []
        for q in range(11):
            tq = q/10; rr = .078+(RIM-.016-.078)*tq; a = a0-.26*tq**1.2                                          # swept back toward the rim
            wd = .13+.33*tq                                                                                  # narrow at the hub, wide at the rim
            xo = FACE+.032*(1-tq)**.7                                                                             # dished: the hub stands out
            lead = (outward*(xo+.004), rr*math.cos(a+wd/2), rr*math.sin(a+wd/2))                                 # raised leading edge,
            trail = (outward*(xo-.010-.012*tq), rr*math.cos(a-wd/2), rr*math.sin(a-wd/2))                        # trailing edge set back
            mid = (outward*(xo+.002), rr*math.cos(a+wd*.15), rr*math.sin(a+wd*.15))
            back = (outward*(xo-.030), rr*math.cos(a), rr*math.sin(a))
            rows.append([m.v(lead), m.v(mid), m.v(trail), m.v(back)])
        for q in range(10):
            for j in range(4):
                j2 = (j+1) % 4; a_, b_, c_, d_ = rows[q][j], rows[q+1][j], rows[q][j2], rows[q+1][j2]
                if outward > 0: m.tri('Spoke', a_, c_, b_); m.tri('Spoke', b_, c_, d_)
                else: m.tri('Spoke', a_, b_, c_); m.tri('Spoke', b_, d_, c_)
    lathe('Spoke', [(FACE+.026, .090), (FACE+.036, .080), (FACE+.040, .06), (FACE+.040, 0.)], 32)            # hub
    lathe('Cap', [(FACE+.041, .055), (FACE+.044, .05), (FACE+.046, .03), (FACE+.046, 0.)], 24)                # centre cap
    return m
wheels = [('Wheel_FL', TRACK/2, ZA_F), ('Wheel_FR', -TRACK/2, ZA_F), ('Wheel_RL', TRACK/2, ZA_R), ('Wheel_RR', -TRACK/2, ZA_R)]

# ---------- write the .glb ----------
# colours are linear (the game's loader turns them to sRGB)
MATS = {
 'Paint':      dict(c=[.66, .67, .67, 1], m=0, r=.35),        # Pearl White multi-coat
 'Glass':      dict(c=[.010, .012, .016, .74], m=.5, r=.05),  # windshield: tinted like the roof, the cabin faintly seen
 'SideGlass':  dict(c=[.010, .014, .016, .58], m=.5, r=.05),  # front door glass: the cabin shows through (owner's side photo)
 'SideGlassRear': dict(c=[.008, .010, .012, .86], m=.5, r=.05),   # rear door and quarter glass: darker
 'Roof':       dict(c=[.010, .012, .016, 1], m=.5, r=.05),    # the glass roof and rear glass: the same glass, opaque
 'Trim':       dict(c=[.018, .018, .02, 1], m=.1, r=.55),
 'Headlight':  dict(c=[.55, .58, .62, 1], m=.3, r=.15),     # LED and projector (the game makes them glow)
 'TrimSmokeRed':   dict(c=[.055, .006, .007, 1], m=.5, r=.08),   # the tail lights' smoked red lens
 'TrimGuide':  dict(c=[.62, .60, .60, 1], m=.3, r=.2),      # the light guide (white when off)
 'TrimCam':    dict(c=[.008, .008, .009, 1], m=.6, r=.06),   # side cameras: glossy black
 'TrimLens':  dict(c=[.012, .012, .014, 1], m=.5, r=.08),   # dark lens behind the clear cover
 'TrimChrome': dict(c=[.45, .46, .48, 1], m=.9, r=.2),
 'TrimClear':  dict(c=[.30, .30, .31, 1], m=.4, r=.1),
 'Plate':      dict(c=[.55, .56, .58, 1], m=0, r=.6),
 'Taillight':  dict(c=[.42, .015, .015, 1], m=.2, r=.2),
 'Tyre':       dict(c=[.022, .022, .024, 1], m=0, r=.85),
 'Rim':        dict(c=[.034, .035, .038, 1], m=.3, r=.45),    # satin black Induction wheels
 'Spoke':      dict(c=[.045, .046, .05, 1], m=.3, r=.42),
 'Cap':        dict(c=[.012, .012, .013, 1], m=.3, r=.4),
 'Well':       dict(c=[.004, .004, .0045, 1], m=0, r=.95),
 'Reflector':  dict(c=[.35, .02, .02, 1], m=.1, r=.3),
 'InteriorSeat':       dict(c=[.72, .70, .64, 1], m=0, r=.6),         # white vegan leather
 'InteriorBlack': dict(c=[.016, .016, .018, 1], m=0, r=.7),
 'InteriorWood':       dict(c=[.30, .22, .15, 1], m=0, r=.5),
 'InteriorScreen':     dict(c=[.01, .012, .016, 1], m=.3, r=.15),
}
matnames = list(MATS)
J = dict(asset=dict(version='2.0', generator='explorer3d tools/make-model-y.py'), scene=0, scenes=[dict(nodes=[0])],
         nodes=[dict(name='Tesla_Model_Y_2023', children=[])], meshes=[], accessors=[], bufferViews=[], buffers=[],
         materials=[])
for k, v in MATS.items():
    mt = dict(name=k, pbrMetallicRoughness=dict(baseColorFactor=v['c'], metallicFactor=v['m'], roughnessFactor=v['r']), doubleSided=True)
    if v['c'][3] < 1: mt['alphaMode'] = 'BLEND'
    J['materials'].append(mt)
BIN = bytearray()
def add(arr, ctype, typ, target):
    global BIN
    while len(BIN) % 4: BIN.append(0)
    off = len(BIN); b = arr.tobytes(); BIN += b
    J['bufferViews'].append(dict(buffer=0, byteOffset=off, byteLength=len(b), target=target))
    a = dict(bufferView=len(J['bufferViews'])-1, componentType=ctype, count=len(arr), type=typ)
    if typ == 'VEC3': a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
    J['accessors'].append(a); return len(J['accessors'])-1
def normals(P, prims):
    N = np.zeros_like(P)
    for I in prims.values():
        T = np.array(I).reshape(-1, 3); a, b, c = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]
        n = np.cross(b-a, c-a)
        for k in range(3): np.add.at(N, T[:, k], n)
    l = np.linalg.norm(N, axis=1, keepdims=True); l[l == 0] = 1; return (N/l).astype('<f4')
def put(m, translation=None, parent=0, flat=False):
    P = np.array(m.P, dtype='<f4')
    if flat:                                     # boxes: every triangle its own corners, so edges stay sharp
        prims = {k: list(range(len(v))) for k, v in m.prims.items()}
        P2 = []; pr = {}
        for k, I in m.prims.items():
            pr[k] = list(range(len(P2), len(P2)+len(I))); P2 += [m.P[i] for i in I]
        P = np.array(P2, dtype='<f4'); m.prims = pr
    N = normals(P, m.prims)
    pa = add(P, 5126, 'VEC3', 34962); na = add(N, 5126, 'VEC3', 34962)
    prims = []
    for mat, I in m.prims.items():
        big = len(P) > 65535
        ia = add(np.array(I, dtype='<u4' if big else '<u2'), 5125 if big else 5123, 'SCALAR', 34963)
        prims.append(dict(attributes=dict(POSITION=pa, NORMAL=na), indices=ia, material=matnames.index(mat)))
    J['meshes'].append(dict(name=m.name, primitives=prims))
    node = dict(name=m.name, mesh=len(J['meshes'])-1)
    if translation: node['translation'] = list(translation)
    J['nodes'].append(node); J['nodes'][parent]['children'].append(len(J['nodes'])-1)
for m in (body, gh, heads, hous, tails, lamps, trim, spl, plate, mir):
    if m.prims: put(m)
put(cab, flat=True)
for name, x, za in wheels:
    put(wheel_mesh(name, 1 if x > 0 else -1), translation=(x, TYRE_R, za))
while len(BIN) % 4: BIN.append(0)
J['buffers'] = [dict(byteLength=len(BIN))]
js = json.dumps(J, separators=(',', ':')).encode()
while len(js) % 4: js += b' '
out = sys.argv[1] if len(sys.argv) > 1 else 'models/model-y.glb'
with open(out, 'wb') as f:
    f.write(struct.pack('<III', 0x46546C67, 2, 12+8+len(js)+8+len(BIN)))
    f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js)
    f.write(struct.pack('<II', len(BIN), 0x004E4942)); f.write(BIN)
nv = sum(len(m.P) for m in (body, gh, heads, hous, tails, lamps, trim, plate, mir, cab))
print(out, len(BIN)//1024, 'KB binary,', nv, 'vertices without wheels')
