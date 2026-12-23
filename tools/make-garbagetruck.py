# Builds models/garbagetruck.glb: an original municipal refuse truck (owner 2026-12-21, with a screenshot of a green and
# cream garbage truck: "put that garbage truck ... in the game"). Cab-over cream cab, a tall green packer body with a cream
# lower band and red/white reflective tape, two green lift arches over the cab, a front hopper tray with yellow/black
# bumper blocks, a tandem rear axle. Built from boxes, tubes and lathed parts; no lettering, logos or badges (CLAUDE.md
# section 2): the screenshot's company name and icon are left out. Usage: python3 tools/make-garbagetruck.py models/garbagetruck.glb
# Conventions as tools/make-snowplow.py and the game's loader (js/game.js loadModel): metres, front +z, ground y 0,
# wheels are nodes named Wheel_*; lamps use materials Headlight / Taillight.
import sys, json, struct, math
import numpy as np

ZA_F, ZA_R, ZA_R2 = 2.55, -1.30, -2.65          # front axle and the two rear axles (tandem)
TRACK_F, TRACK_R = 2.04, 1.84
TYRE_R = .53
HW = 1.22                                        # half width of the cab / body (2.44 m)

class Mesh:
    def __init__(s, name): s.name = name; s.P = []; s.prims = {}
    def v(s, p): s.P.append(tuple(float(c) for c in p)); return len(s.P)-1
    def tri(s, mat, a, b, c): s.prims.setdefault(mat, []).extend((a, b, c))
    def quad(s, mat, a, b, c, d): s.tri(mat, a, b, c); s.tri(mat, a, c, d)

def box(m, mat, c, s, both=False):               # axis box: centre c, size s; both: also the mirror image in x
    for sx in ((1, -1) if both else (1,)):
        cx, cy, cz = c[0]*sx, c[1], c[2]; hx, hy, hz = s[0]/2, s[1]/2, s[2]/2
        V = [m.v((cx+dx*hx, cy+dy*hy, cz+dz*hz)) for dx in (-1, 1) for dy in (-1, 1) for dz in (-1, 1)]
        i = lambda dx, dy, dz: V[(dx > 0)*4+(dy > 0)*2+(dz > 0)]
        for f in (((-1,-1,-1),(-1,-1,1),(-1,1,1),(-1,1,-1)), ((1,-1,-1),(1,1,-1),(1,1,1),(1,-1,1)),
                  ((-1,-1,-1),(1,-1,-1),(1,-1,1),(-1,-1,1)), ((-1,1,-1),(-1,1,1),(1,1,1),(1,1,-1)),
                  ((-1,-1,-1),(-1,1,-1),(1,1,-1),(1,-1,-1)), ((-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1))):
            m.quad(mat, *[i(*p) for p in f])
def slab(m, mat, pts, t):                        # a flat 4-corner panel (pts in order) given thickness t along its normal
    P = np.array(pts, float); n = np.cross(P[1]-P[0], P[3]-P[0]); n /= np.linalg.norm(n) or 1
    A = [m.v(p+n*t/2) for p in P]; B = [m.v(p-n*t/2) for p in P]
    m.quad(mat, *A); m.quad(mat, B[3], B[2], B[1], B[0])
    for k in range(4): j = (k+1) % 4; m.quad(mat, A[k], B[k], B[j], A[j])
def cyl(m, mat, a, b, r, n=18, caps=True):      # cylinder from point a to point b
    a, b = np.array(a, float), np.array(b, float); d = b-a; d /= np.linalg.norm(d)
    u = np.cross(d, [0, 1, 0] if abs(d[1]) < .9 else [1, 0, 0]); u /= np.linalg.norm(u); w = np.cross(d, u)
    ring = lambda c: [m.v(c+r*(math.cos(k/n*2*math.pi)*u+math.sin(k/n*2*math.pi)*w)) for k in range(n)]
    A, B = ring(a), ring(b)
    for k in range(n): j = (k+1) % n; m.quad(mat, A[k], A[j], B[j], B[k])
    if caps:
        ca, cb = m.v(a), m.v(b)
        for k in range(n): j = (k+1) % n; m.tri(mat, ca, A[j], A[k]); m.tri(mat, cb, B[k], B[j])

def prism(m, mat, outline, d, t):                                # a flat outline (3D points in a plane) extruded +-t/2 along d
    d = np.asarray(d, float)*t/2; A = [m.v(p+d) for p in outline]; B = [m.v(p-d) for p in outline]; n = len(outline)
    for k in range(1, n-1): m.tri(mat, A[0], A[k], A[k+1]); m.tri(mat, B[0], B[k+1], B[k])
    for k in range(n): j = (k+1) % n; m.quad(mat, A[k], B[k], B[j], A[j])
body, glass, trim, lamps, blade = Mesh('Body'), Mesh('Glass'), Mesh('Trim'), Mesh('Lamps'), Mesh('Plow')


body, glass, trim, lamps = Mesh('Body'), Mesh('Glass'), Mesh('Trim'), Mesh('Lamps')
LEN_B = -4.75                                       # back of the packer body
# ---------- chassis ----------
box(trim, 'Frame', (.42, .80, -.35), (.13, .28, 9.2), both=True)                       # frame rails
box(trim, 'Frame', (0, .62, -4.85), (2.3, .18, .18))                                   # rear bumper bar
# ---------- cab: cab-over, cream, a tall flat windshield, a dark lower grille panel ----------
CB, CT, CF, CR = .78, 2.72, 3.62, 2.05                                                 # cab bottom, top, front, rear (z)
box(body, 'Green', (0, (CB+CT)/2, (CF+CR)/2), (2*HW, CT-CB, CF-CR))
box(body, 'Cream', (0, CT+.04, (CF+CR)/2+.05), (2*HW-.1, .08, CF-CR-.1))
box(body, 'Cream', (0, 2.62, CF+.004), (2*HW, .2, .02))                                 # cream band over the windshield
for sx in (1, -1): box(body, 'Cream', (sx*(HW+.006), 2.62, (CF+CR)/2), (.012, .2, CF-CR))   # and along the top of the doors               # roof cap
box(trim, 'Grille', (0, 1.28, CF+.012), (2.0, .5, .03))                                # dark grille panel
for k in range(5): box(trim, 'Chrome', (0, 1.08+k*.1, CF+.03), (1.9, .018, .018))      # grille slats
box(trim, 'Frame', (0, .80, CF+.06), (2.44, .20, .14))                                 # front valance
box(glass, 'Glass', (0, 2.07, CF+.006), (2.1, .96, .02))                               # windshield
box(body, 'Cream', (0, 2.07, CF+.002), (2.2, 1.06, .01))
for sx in (1, -1):
    box(glass, 'Glass', (sx*(HW+.004), 2.05, CF-.62), (.02, .86, .92))                 # door windows
    box(glass, 'Glass', (sx*(HW+.004), 2.05, CR+.28), (.02, .86, .34))
    box(trim, 'Frame', (sx*(HW+.008), 1.62, CF-.62), (.012, .02, .96))                 # belt line
    box(trim, 'Frame', (sx*(HW+.008), 1.25, CF-.62), (.012, .96, .012))                # door seam
    box(trim, 'Chrome', (sx*(HW+.02), 1.50, CF-.14), (.03, .03, .14))                  # door handle
    box(trim, 'Step', (sx*(HW+.05), .62, CF-.6), (.22, .05, .5))                       # step
    box(trim, 'Step', (sx*(HW+.05), .98, CF-.6), (.22, .05, .5))
    box(trim, 'Frame', (sx*(HW+.34), 2.20, CF-.12), (.07, .56, .16))                   # mirror arm and head
    box(trim, 'MirrorGlass', (sx*(HW+.36), 2.14, CF-.05), (.03, .50, .18))
    box(trim, 'Frame', (sx*(HW+.20), 2.30, CF-.04), (.34, .04, .04))
    box(lamps, 'Headlight', (sx*.82, .96, CF+.09), (.34, .20, .05))                    # headlights low in the bumper valance
    box(lamps, 'Lens', (sx*.82, .96, CF+.12), (.30, .16, .02))
    box(lamps, 'Amber', (sx*1.04, 1.30, CF+.03), (.16, .08, .03))                      # turn signals
    box(lamps, 'Amber', (sx*(HW+.012), 1.0, CF-.2), (.012, .08, .16))                  # side marker
# roof beacon bar (amber)
box(trim, 'Frame', (0, CT+.13, CF-.38), (.9, .08, .22))
for sx in (-.3, 0, .3): box(lamps, 'Amber', (sx, CT+.21, CF-.38), (.24, .10, .2))
box(trim, 'Frame', (0, CT+.095, CF-.65), (.6, .03, .06))
# ---------- packer body: green, tall, with a cream lower band ----------
BT, BB = 3.45, 1.0                                                                     # top and bottom
zf, zr = 1.90, LEN_B
box(body, 'Green', (0, (BT+BB)/2, (zf+zr)/2), (2*HW+.04, BT-BB, zf-zr))
box(body, 'Green', (0, BT+.03, (zf+zr)/2), (2*HW, .06, zf-zr-.06))                      # roof cap
for sx in (1, -1):
    box(body, 'Cream', (sx*(HW+.024), 1.55, (zf+zr)/2+.1), (.012, 1.05, zf-zr-.5))      # cream lower band (as in the screenshot, a wedge-shaped band)
    for k in range(int((zf-zr-.4)/.34)):                                                # red / white reflective tape along the lower edge
        z = zr+.35+k*.34
        box(body, 'Reflect' if k % 2 == 0 else 'ReflectW', (sx*(HW+.03), 1.07, z+.17), (.012, .12, .34))
    for k in range(6): box(trim, 'GreenRib', (sx*(HW+.03), 2.75, zr+.7+k*.95), (.012, 1.35, .05))   # panel ribs
    box(lamps, 'Amber', (sx*(HW+.02), 2.0, zr+.4), (.012, .08, .16))                  # rear side markers
box(body, 'Green', (0, 1.75, zr-.01), (2*HW, 1.55, .04))                                # tailgate
box(trim, 'Frame', (0, 1.02, zr-.14), (2*HW, .12, .30))                                  # lip of the hopper opening
box(trim, 'GreenDark', (0, 1.30, zr-.08), (2*HW-.2, .55, .14))                          # packer opening
for sx in (1, -1):
    box(lamps, 'Taillight', (sx*.95, 2.35, zr-.035), (.26, .54, .04))
    box(lamps, 'Amber', (sx*.95, 2.0, zr-.04), (.24, .1, .04))
    box(lamps, 'Reflect', (sx*.95, 1.0, zr-.2), (.2, .1, .02))
    box(trim, 'Flap', (sx*(HW-.1)+(-.0), .52, -3.95), (.04, .5, .5))
box(trim, 'Plate', (0, .70, zr-.06), (.46, .22, .02))
# ---------- lift arms: one tall hoop each side of the cab, in the plane of the truck's side (as in the screenshot) ----------
AZ, AR, AY, AH, AX = 2.95, 1.05, 1.6, 1.85, 1.42                                         # hoop centre z, half-length, foot height, rise, x
def side_arch(sx, n=30, t=.10, mat='Green'):
    pts = [np.array((sx*AX, AY+AH*math.sin(math.pi*k/n), AZ+AR*math.cos(math.pi*k/n))) for k in range(n+1)]
    for a, b in zip(pts[:-1], pts[1:]): cyl(body, mat, a, b, t, 10, caps=False)
    for a in pts[1:-1]: cyl(body, mat, a-np.array((.001, 0, 0)), a+np.array((.001, 0, 0)), t*1.02, 10, caps=True)   # round the joints
    cyl(body, mat, (sx*AX, AY, AZ+AR), (sx*AX, 1.1, AZ+AR), t, 10); cyl(body, mat, (sx*AX, AY, AZ-AR), (sx*AX, 1.3, AZ-AR), t, 10)                 # the legs down to the frame
for sx in (1, -1): side_arch(sx)
cyl(body, 'Green', (-AX, AY+AH, AZ), (AX, AY+AH, AZ), .07, 10)                         # cross beam over the cab roof joining the two hoops
box(body, 'GreenDark', (0, AY+AH-.12, AZ+.2), (2*AX-.1, .05, 1.5))                      # a curved cab-roof canopy piece, as in the picture
for sx in (1, -1): cyl(body, 'GreenDark', (sx*AX, 1.1, AZ+AR), (sx*1.35, 1.0, 3.92), .08, 10)   # arm from each hoop's front leg to the tray
# ---------- grabber claw (as in the photo: the arms end in a yellow and black clamp with two prongs that hold the cart) ----------
for sx in (1, -1): cyl(body, 'GreenDark', (sx*1.35, 1.0, 3.92), (sx*.62, 2.0, 4.3), .075, 10)                  # arm from each side up to the clamp
box(body, 'GreenDark', (0, 2.0, 4.3), (1.3, .16, .16))                                                    # cross bar
box(trim, 'Yellow', (0, 2.0, 4.42), (.9, .34, .24)); box(trim, 'Hazard', (-.2, 2.0, 4.42), (.06, .35, .25)); box(trim, 'Hazard', (.2, 2.0, 4.42), (.06, .35, .25))
for sx in (1, -1): box(body, 'Hose', (sx*.4, 1.98, 4.75), (.09, .22, .6)); box(body, 'Hose', (sx*.4, 1.86, 5.0), (.09, .5, .09))   # the two prongs
# ---------- front hopper tray in the lifting arms: an open box with a lip, green, with reflective tape ----------
HZ0, HZ1, HY0, HY1 = 3.92, 5.1, .66, 1.6
box(body, 'GreenDark', (0, HY0+.04, (HZ0+HZ1)/2), (2.7, .08, HZ1-HZ0))                  # floor
box(body, 'Hose', (0, HY0+.1, (HZ0+HZ1)/2), (2.55, .04, HZ1-HZ0-.2))                    # black inside, as in the screenshot
box(body, 'Hose', (0, (HY0+HY1)/2, HZ1-.07), (2.55, HY1-HY0-.05, .03))
for sx in (1, -1): box(body, 'Hose', (sx*1.28, (HY0+HY1)/2, (HZ0+HZ1)/2), (.03, HY1-HY0-.05, HZ1-HZ0-.2))
box(body, 'Green', (0, (HY0+HY1)/2, HZ1), (2.7, HY1-HY0, .08))                          # front wall
for sx in (1, -1): box(body, 'Green', (sx*1.35, (HY0+HY1)/2, (HZ0+HZ1)/2), (.08, HY1-HY0, HZ1-HZ0))
box(body, 'Green', (0, (HY0+HY1)/2+.4, HZ0), (2.7, HY1-HY0+.5, .08))                   # back wall (shorter, towards the cab)
box(body, 'Hose', (0, HY1+.7, HZ0-.12), (2.7, 1.6, .05))                                # the dark flap standing up behind the tub, as in the screenshot
box(trim, 'GreenDark', (0, HY1+.02, HZ1), (2.74, .06, .12))                             # front lip
for k in range(9): box(body, 'Reflect' if k % 2 == 0 else 'ReflectW', (-1.2+k*.3+.15, HY0+.28, HZ1+.045), (.3, .14, .01))
for x in (-.85, -.28, .28, .85): box(trim, 'Yellow', (x, .62, CF+.17), (.5, .22, .22))   # yellow / black bumper blocks across the cab front
for x in (-.56, 0, .56): box(trim, 'Hazard', (x, .62, CF+.17), (.06, .23, .23))
for sx in (1, -1):                                                                       # green lower door with a rising cream wedge, as in the reference trucks
    prism(body, 'Green', [np.array((sx*(HW+.02), y, z)) for y, z in ((CB, CF-.02), (1.5, CF-.02), (1.5, CR+.02), (CB, CR+.02))], (1, 0, 0), .012)
    prism(body, 'Cream', [np.array((sx*(HW+.03), y, z)) for y, z in ((CB+.02, CF-.06), (1.38, CF-.06), (CB+.02, CF-1.1))], (1, 0, 0), .012)
for sx in (1, -1):                                                                       # dark green lower cab band and a cream wedge on the body, as in the screenshot
    box(body, 'Green', (sx*(HW+.012), .98, (CF+CR)/2), (.012, .36, CF-CR))
    prism(body, 'Cream', [np.array((sx*(HW+.03), y, z)) for y, z in ((1.1, zf-.1), (2.0, zf-.1), (2.0, zr+4.3), (3.3, zr+1.5), (3.3, zr+.1), (1.1, zr+.1))], (1, 0, 0), .01)   # cream at the REAR, rising to the top, as in the screenshot
# details from the screenshot: red extinguisher, hose arm, grey gas tank, a driver in a hi-vis vest, tray bumper blocks
cyl(trim, 'Red', (-HW-.09, 1.25, 1.55), (-HW-.09, 1.72, 1.55), .075, 14)
box(trim, 'Frame', (-HW-.09, 1.78, 1.55), (.06, .06, .06))
cyl(trim, 'Hose', (-HW-.12, 2.7, 1.8), (-HW-.55, 1.2, 2.55), .055, 10)
cyl(trim, 'Tank', (-1.0, .82, .9), (1.0, .82, .9), .36, 24)
box(body, 'Vest', (-.6, 1.62, CF-.95), (.44, .52, .26)); box(body, 'Skin', (-.6, 2.02, CF-.95), (.2, .22, .2)); box(body, 'GreenDark', (-.6, 2.17, CF-.95), (.24, .07, .26))
for sx in (1, -1): box(trim, 'Yellow', (sx*1.2, .58, HZ1+.2), (.42, .22, .26)); box(trim, 'Hazard', (sx*1.2, .58, HZ1+.2), (.05, .23, .27))
# ---------- tank, exhaust and fuel ----------
cyl(trim, 'Frame', (-1.22, .62, 0.2), (-1.22, .62, -.9), .30, 18)                        # fuel tank
cyl(trim, 'Chrome', (1.28, 1.2, CR-.1), (1.28, 3.2, CR-.1), .06, 12)                      # exhaust stack up the cab's back corner
# ---------- wheel arches (black flares over every axle) ----------
for za in (ZA_F, ZA_R, ZA_R2):
    for sx in (1, -1):
        box(trim, 'Flare', (sx*(HW-.02), TYRE_R*2+.04, za), (.24 if za == ZA_F else .3, .09, 1.35))
        box(trim, 'Flap', (sx*(HW-.12), .34, za-.72), (.05, .4, .4))

# ---------- wheels: singles in front, duals at the back ----------
def wheel_mesh(name, outward, dual):
    m = Mesh(name); RIM = .29; TW = .30
    def lathe(mat, prof, n=36):
        idx = [[m.v((outward*px, pr*math.cos(i/n*2*math.pi), pr*math.sin(i/n*2*math.pi))) for px, pr in prof] for i in range(n+1)]
        for i in range(n):
            for j in range(len(prof)-1):
                a_, b_, c_, d_ = idx[i][j], idx[i+1][j], idx[i][j+1], idx[i+1][j+1]
                if outward > 0: m.tri(mat, a_, b_, c_); m.tri(mat, b_, d_, c_)
                else: m.tri(mat, a_, c_, b_); m.tri(mat, b_, c_, d_)
    def tyre(x0):
        w = TW/2
        lathe('Tyre', [(x0-w*.9, RIM), (x0-w, RIM+.04), (x0-w*.97, TYRE_R-.05), (x0-w*.8, TYRE_R-.01), (x0-w*.5, TYRE_R), (x0+w*.5, TYRE_R), (x0+w*.8, TYRE_R-.01), (x0+w*.97, TYRE_R-.05), (x0+w, RIM+.04), (x0+w*.9, RIM)])
        for k in range(18):                                                            # tread blocks
            a = k/18*2*math.pi
            for s in (-1, 1):
                c = np.array((outward*(x0+s*w*.45), (TYRE_R+.006)*math.cos(a), (TYRE_R+.006)*math.sin(a)))
                t = np.array((0, -math.sin(a), math.cos(a))); n = np.array((0, math.cos(a), math.sin(a)))
                ax = np.array((outward*1., 0, 0))
                P = [c+ax*dx*.055+t*dt*.06 for dx, dt in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
                Q = [m.v(p) for p in P]; R2 = [m.v(p-n*.02) for p in P]
                if outward > 0: m.quad('Tyre', *Q)
                else: m.quad('Tyre', Q[3], Q[2], Q[1], Q[0])
                for q in range(4): r = (q+1) % 4; m.quad('Tyre', Q[q], R2[q], R2[r], Q[r]) if outward > 0 else m.quad('Tyre', Q[r], R2[r], R2[q], Q[q])
    xo = .16 if dual else 0.
    tyre(xo);
    if dual: tyre(xo-.33)
    face = xo+.13
    lathe('Rim', [(face, RIM), (face-.01, RIM-.02), (face-.03, .22), (face-.03, .15), (face-.01, .12), (face, .10), (face+.01, .0)])
    for k in range(5):                                                                 # hand holes
        a = k/5*2*math.pi+.3; cy, cz = .185*math.cos(a), .185*math.sin(a)
        prof = [(face-.028, .034), (face-.026, .0)]
        idx = [[m.v((outward*px, cy+pr*math.cos(i/12*2*math.pi), cz+pr*math.sin(i/12*2*math.pi))) for px, pr in prof] for i in range(13)]
        for i in range(12):
            a_, b_, c_ = idx[i][0], idx[i+1][0], idx[i][1]
            if outward > 0: m.tri('Hole', a_, b_, c_)
            else: m.tri('Hole', a_, c_, b_)
    for k in range(10):                                                                # lug nuts
        a = k/10*2*math.pi; cy, cz = .09*math.cos(a), .09*math.sin(a)
        prof = [(face+.004, .012), (face+.03, .012), (face+.032, .0)]
        idx = [[m.v((outward*px, cy+pr*math.cos(i/6*2*math.pi), cz+pr*math.sin(i/6*2*math.pi))) for px, pr in prof] for i in range(7)]
        for i in range(6):
            for j in range(len(prof)-1):
                a_, b_, c_, d_ = idx[i][j], idx[i+1][j], idx[i][j+1], idx[i+1][j+1]
                if outward > 0: m.tri('Lug', a_, b_, c_); m.tri('Lug', b_, d_, c_)
                else: m.tri('Lug', a_, c_, b_); m.tri('Lug', b_, c_, d_)
    lathe('Hub', [(face+.01, .06), (face+.07, .05), (face+.08, .0)], 18)
    return m

MATS = {
 'Green':   dict(c=[.012, .06, .032, 1], m=.05, r=.55),
 'GreenDark': dict(c=[.004, .022, .011, 1], m=.05, r=.6),
 'GreenRib': dict(c=[.008, .075, .026, 1], m=.15, r=.5),
 'Cream':   dict(c=[.80, .70, .40, 1], m=.05, r=.55),
 'Glass':   dict(c=[.06, .08, .09, 1], m=.6, r=.08),
 'Frame':   dict(c=[.014, .014, .016, 1], m=.3, r=.6),
 'Grille':  dict(c=[.010, .010, .012, 1], m=.4, r=.4),
 'Chrome':  dict(c=[.50, .52, .55, 1], m=1, r=.18),
 'Step':    dict(c=[.35, .36, .38, 1], m=.9, r=.4),
 'MirrorGlass': dict(c=[.25, .28, .32, 1], m=.9, r=.05),
 'Reflect': dict(c=[.60, .03, .03, 1], m=.1, r=.3),
 'ReflectW': dict(c=[.85, .85, .85, 1], m=.1, r=.3),
 'Plate':   dict(c=[.80, .80, .78, 1], m=.1, r=.5),
 'Yellow':  dict(c=[.80, .55, .02, 1], m=.1, r=.5),
 'Hazard':  dict(c=[.012, .012, .013, 1], m=0, r=.8),
 'Flap':    dict(c=[.012, .012, .013, 1], m=0, r=.9),
 'Headlight': dict(c=[.14, .145, .15, 1], m=.7, r=.1),
 'Lens':    dict(c=[.06, .065, .07, 1], m=.6, r=.06),
 'Taillight': dict(c=[.25, .02, .02, 1], m=.2, r=.2),
 'Amber':   dict(c=[.60, .26, .02, 1], m=.2, r=.2),
 'Red':     dict(c=[.55, .02, .02, 1], m=.1, r=.4),
 'Hose':    dict(c=[.02, .02, .022, 1], m=0, r=.7),
 'Tank':    dict(c=[.45, .47, .5, 1], m=.8, r=.35),
 'Vest':    dict(c=[.55, .8, .05, 1], m=0, r=.7),
 'Skin':    dict(c=[.7, .48, .34, 1], m=0, r=.7),
 'Tyre':    dict(c=[.022, .022, .024, 1], m=0, r=.88),
 'Rim':     dict(c=[.88, .82, .62, 1], m=.2, r=.35),
 'Flare':   dict(c=[.016, .016, .018, 1], m=0, r=.8),
 'Hole':    dict(c=[.02, .02, .02, 1], m=0, r=.8),
 'Lug':     dict(c=[.60, .61, .63, 1], m=1, r=.25),
 'Hub':     dict(c=[.75, .77, .80, 1], m=1, r=.15),
}
# ---------- lettering (the owner's own SCOOPER design from his screenshot, 2026-12-21: "I made it"): drawn here into a small
# texture atlas and laid on the truck as thin decal quads: the logo on the cream wedge (dark green) and on the hopper (cream),
# the fleet number on the cab doors and the small natural-gas line under the wedge logo ----------
import io
from PIL import Image, ImageDraw, ImageFont
FONT = '/usr/share/fonts/truetype/google-fonts/Poppins-Bold.ttf'
def can_icon(d, x, y, h, col):                                   # a tilted-lid wheelie bin: lid, handle, body with a slight taper
    w = h*.62
    d.polygon([(x+w*.18, y+h*.28), (x+w*.82, y+h*.28), (x+w*.74, y+h), (x+w*.26, y+h)], fill=col)
    d.polygon([(x+w*.06, y+h*.16), (x+w*.82, y+h*.04), (x+w*.88, y+h*.22), (x+w*.12, y+h*.32)], fill=col)
    d.rectangle([x+w*.28, y-h*.0, x+w*.5, y+h*.07], fill=col)
def logo(img, y0, col):                                          # icon + SCOOPER in a 1024 x 256 strip
    d = ImageDraw.Draw(img); f = ImageFont.truetype(FONT, 150)
    can_icon(d, 60, y0+50, 150, col); d.text((260, y0+128), 'SCOOPER', font=f, fill=col, anchor='lm')
ATL = Image.new('RGBA', (1024, 896), (0, 0, 0, 0))
logo(ATL, 0, (22, 66, 40, 255)); logo(ATL, 256, (238, 226, 190, 255))
dd = ImageDraw.Draw(ATL); dd.text((128, 640), '27', font=ImageFont.truetype(FONT, 210), fill=(22, 66, 40, 255), anchor='mm')
dd.text((512, 832), 'Powered by Natural Gas', font=ImageFont.truetype(FONT, 70), fill=(22, 66, 40, 255), anchor='mm')
import random as _r
_g = _r.Random(27)
for _ in range(330):                                             # rust and dirt speckles, drawn into the free corner of the atlas
    x = _g.randint(262, 1018); y = _g.randint(518, 762); r = _g.choice((1, 1, 1, 2, 2, 3))
    col = _g.choice(((176, 100, 44, 150), (160, 90, 40, 130), (205, 150, 80, 110), (95, 70, 50, 90)))
    dd.ellipse([x-r, y-r*_g.choice((1, 1, 2)), x+r, y+r*_g.choice((1, 2, 3))], fill=col)
buf = io.BytesIO(); ATL.save(buf, 'PNG'); PNG = buf.getvalue()
DEC = {'P': [], 'UV': [], 'I': []}
def decal(c, right, up, w, h, rect, flip=False):                 # a quad centred c, width along `right`, height along y; rect = atlas (x0, y0, x1, y1) in pixels
    n = len(DEC['P']); r = np.array(right, float); u = np.array((0, 1, 0), float); c = np.array(c, float)
    for sx, sy in ((-1, 1), (1, 1), (1, -1), (-1, -1)): DEC['P'].append(tuple(c + r*sx*w/2 + u*sy*h/2))
    x0, y0, x1, y1 = rect; DEC['UV'] += [(x0/1024, y0/896), (x1/1024, y0/896), (x1/1024, y1/896), (x0/1024, y1/896)]
    DEC['I'] += [n, n+1, n+2, n, n+2, n+3] if not flip else [n, n+2, n+1, n, n+3, n+2]
for sx in (1, -1):                                               # right = the viewer's right when looking at that side from outside
    rt = (0, 0, -sx)
    decal((sx*(HW+.06), 2.5, zr+1.45), rt, None, 1.65, .41, (0, 0, 1024, 256), flip=(sx < 0))
    decal((sx*(HW+.06), 1.85, zr+1.45), rt, None, 1.25, .16, (0, 768, 1024, 896), flip=(sx < 0))
    decal((sx*(HW+.04), 1.36, 3.02), rt, None, .26, .26, (0, 512, 256, 768), flip=(sx < 0))
decal((0, 1.52, HZ1+.05), (1, 0, 0), None, 1.7, .425, (0, 256, 1024, 512))
_g2 = _r.Random(5)
def rust(c, right, w, h):                                        # a weathered patch laid over a panel
    x0 = _g2.randint(262, 1024-260); y0 = _g2.randint(518, 770-96)
    decal(c, right, None, w, h, (x0, y0, x0+250, y0+90))
for sx in (1, -1):
    for z, y, w, h in ((-1.0, 2.2, 2.2, .9), (-3.0, 2.6, 1.6, .8), (-4.2, 1.3, 1.4, .6), (1.8, 2.9, 1.4, .6), (.2, 1.1, 1.4, .5)):
        rust((sx*(HW+.045), y, z), (0, 0, -sx), w, h)
rust((0, 1.0, HZ1+.06), (1, 0, 0), 2.4, .8)
rust((0, 1.3, HZ1+.062), (1, 0, 0), 1.8, .5)
matnames = list(MATS)
J = dict(asset=dict(version='2.0', generator='explorer3d tools/make-garbagetruck.py'), scene=0, scenes=[dict(nodes=[0])],
         nodes=[dict(name='Garbage_Truck', children=[])], meshes=[], accessors=[], bufferViews=[], buffers=[],
         materials=[dict(name=k, pbrMetallicRoughness=dict(baseColorFactor=v['c'], metallicFactor=v['m'], roughnessFactor=v['r']), doubleSided=True) for k, v in MATS.items()])
BIN = bytearray()
def add(arr, ctype, typ, target):
    global BIN
    while len(BIN) % 4: BIN.append(0)
    off = len(BIN); b = arr.tobytes(); BIN += b
    J['bufferViews'].append(dict(buffer=0, byteOffset=off, byteLength=len(b), target=target))
    a = dict(bufferView=len(J['bufferViews'])-1, componentType=ctype, count=len(arr), type=typ)
    if typ == 'VEC3': a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
    J['accessors'].append(a); return len(J['accessors'])-1
def flat(m):                                      # boxy parts look right with flat shading: un-share vertices per triangle
    P2, prims2 = [], {}
    for mat, I in m.prims.items():
        for k in I: P2.append(m.P[k]); prims2.setdefault(mat, []).append(len(P2)-1)
    m.P, m.prims = P2, prims2
def normals(P, prims):
    N = np.zeros_like(P)
    for I in prims.values():
        T = np.array(I).reshape(-1, 3); a, b, c = P[T[:, 0]], P[T[:, 1]], P[T[:, 2]]
        n = np.cross(b-a, c-a)
        for k in range(3): np.add.at(N, T[:, k], n)
    l = np.linalg.norm(N, axis=1, keepdims=True); l[l == 0] = 1; return (N/l).astype('<f4')
def put(m, translation=None, parent=0):
    P = np.array(m.P, dtype='<f4'); N = normals(P, m.prims)
    pa = add(P, 5126, 'VEC3', 34962); na = add(N, 5126, 'VEC3', 34962)
    prims = []
    for mat, I in m.prims.items():
        big = len(P) > 65535
        ia = add(np.array(I, dtype='<u4' if big else '<u2'), 5125 if big else 5123, 'SCALAR', 34963)
        prims.append(dict(attributes=dict(POSITION=pa, NORMAL=na), indices=ia, material=matnames.index(mat)))
    J['meshes'].append(dict(name=m.name, primitives=prims))
    node = dict(name=m.name, mesh=len(J['meshes'])-1)
    if translation: node['translation'] = list(translation)
    J['nodes'].append(node); J['nodes'][parent].setdefault('children', []).append(len(J['nodes'])-1); return len(J['nodes'])-1
for m in (body, glass, trim, lamps):
    flat(m); put(m)
# decal mesh with the atlas as its texture
J['samplers'] = [dict(magFilter=9729, minFilter=9987, wrapS=33071, wrapT=33071)]
while len(BIN) % 4: BIN.append(0)
_o = len(BIN); BIN += PNG
J['bufferViews'].append(dict(buffer=0, byteOffset=_o, byteLength=len(PNG))); J['images'] = [dict(bufferView=len(J['bufferViews'])-1, mimeType='image/png')]
J['textures'] = [dict(sampler=0, source=0)]
J['materials'].append(dict(name='Decal', pbrMetallicRoughness=dict(baseColorFactor=[1, 1, 1, 1], baseColorTexture=dict(index=0), metallicFactor=0, roughnessFactor=.6), alphaMode='BLEND', doubleSided=True))
_P = np.array(DEC['P'], dtype='<f4'); _UV = np.array(DEC['UV'], dtype='<f4'); _N = np.zeros_like(_P)
_T = np.array(DEC['I']).reshape(-1, 3)
for t in _T:
    nn = np.cross(_P[t[1]]-_P[t[0]], _P[t[2]]-_P[t[0]]); nn /= np.linalg.norm(nn) or 1
    for k in t: _N[k] = nn
_pa = add(_P, 5126, 'VEC3', 34962); _na = add(_N, 5126, 'VEC3', 34962); _ua = add(_UV, 5126, 'VEC2', 34962); _ia = add(np.array(DEC['I'], dtype='<u2'), 5123, 'SCALAR', 34963)
J['meshes'].append(dict(name='Decals', primitives=[dict(attributes=dict(POSITION=_pa, NORMAL=_na, TEXCOORD_0=_ua), indices=_ia, material=len(J['materials'])-1)]))
J['nodes'].append(dict(name='Decals', mesh=len(J['meshes'])-1)); J['nodes'][0]['children'].append(len(J['nodes'])-1)
for name, x, za, dual in (('Wheel_FL', TRACK_F/2, ZA_F, False), ('Wheel_FR', -TRACK_F/2, ZA_F, False),
                          ('Wheel_RL', TRACK_R/2, ZA_R, True), ('Wheel_RR', -TRACK_R/2, ZA_R, True),
                          ('Wheel_RL2', TRACK_R/2, ZA_R2, True), ('Wheel_RR2', -TRACK_R/2, ZA_R2, True)):
    put(wheel_mesh(name, 1 if x > 0 else -1, dual), translation=(x, TYRE_R, za))
while len(BIN) % 4: BIN.append(0)
J['buffers'] = [dict(byteLength=len(BIN))]
js = json.dumps(J, separators=(',', ':')).encode()
while len(js) % 4: js += b' '
out = sys.argv[1] if len(sys.argv) > 1 else 'models/garbagetruck.glb'
with open(out, 'wb') as f:
    f.write(struct.pack('<III', 0x46546C67, 2, 12+8+len(js)+8+len(BIN)))
    f.write(struct.pack('<II', len(js), 0x4E4F534A)); f.write(js)
    f.write(struct.pack('<II', len(BIN), 0x004E4942)); f.write(BIN)
print(out, len(BIN)//1024, 'KB')
