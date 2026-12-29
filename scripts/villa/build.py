"""The Ark villa: modelled, furnished, lit and written to a file by this one script.

    blender -b --factory-startup --python-exit-code 1 --python scripts/villa/build.py -- public/models/villa.glb
    ... -- --look picture.png [--cam x,y,z,tx,ty,tz,angle] [--open]     a rendered picture instead of the file

Made with Blender 4.5. Everything is in metres, the way the page sees it: x to the right, y up, z toward the visitor.
Blender works out the light of every room once and stores it in one grey picture, a tile per group of lamps
(TILES). The page then only multiplies each tile by how far that room's light is up (src/scripts/gl/house.ts)."""
import json, math, os, struct, sys, time
import numpy as np

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
opt = lambda name, default=None: ARGS[ARGS.index(name) + 1] if name in ARGS else default
RNG = np.random.default_rng(7)

# ---------------------------------------------------------------- materials
# colour, roughness, metal, pattern (drawn by the page), which lamps make it glow, how strongly
PLAIN, PLASTER, TILE, DECK, GRAIN, ROCK, GRASS, PAVER, GRAVEL, LEAF, SOLAR, OAK, WEAVE = range(13)
GLOW = {'': 0, 'living': 1, 'bedroom': 2, 'kitchen': 3, 'garden': 4, 'pool': 5}
MATS = {
    'white': ('#efece6', .86, 0, PLASTER), 'soffit': ('#a8764c', .6, 0, OAK), 'rock': ('#7f766b', .92, 0, ROCK),
    'tile': ('#b8b0a4', .7, 0, TILE), 'coping': ('#d8d2c8', .6, 0, PLAIN), 'deck': ('#94683f', .75, 0, DECK),
    'paver': ('#9d988f', .85, 0, PAVER), 'lawn': ('#40602c', 1, 0, GRASS), 'soil': ('#5d5246', 1, 0, GRAVEL),
    'gravel': ('#a29b90', 1, 0, GRAVEL), 'hedge': ('#35532a', .95, 0, LEAF), 'agave': ('#5f8067', .7, 0, PLAIN),
    'reed': ('#a89a62', .9, 0, PLAIN), 'wood': ('#a56e43', .6, 0, GRAIN), 'walnut': ('#5f3f29', .5, 0, GRAIN),
    'oak': ('#b99368', .5, 0, OAK), 'dark': ('#23262a', .42, .5, PLAIN), 'steel': ('#c9ccd0', .3, .9, PLAIN),
    'stone': ('#edeae4', .3, 0, PLAIN), 'linen': ('#e6e0d5', .95, 0, WEAVE), 'cloth': ('#b9b2a6', .95, 0, WEAVE),
    'coal': ('#43474d', .95, 0, WEAVE), 'blue': ('#2a6fc4', .9, 0, WEAVE), 'clay': ('#b8683f', .9, 0, WEAVE),
    'rug': ('#d3c9b8', 1, 0, WEAVE), 'rug2': ('#8b97a8', 1, 0, WEAVE), 'panel': ('#7a5236', .55, 0, GRAIN),
    'black': ('#0d0f12', .25, 0, PLAIN), 'solar': ('#0e1a30', .2, .3, SOLAR), 'paint': ('#dfe3e8', .28, .35, PLAIN),
    'carglass': ('#0a0d12', .08, .1, PLAIN), 'rubber': ('#101113', .9, 0, PLAIN), 'art': ('#3d6f8f', .8, 0, PLAIN),
    'screen': ('#bcd9ff', .3, 0, PLAIN, 'living', .75), 'lampL': ('#ffe3c0', .5, 0, PLAIN, 'living', 3.4), 'lampB': ('#ffdfb8', .5, 0, PLAIN, 'bedroom', 3.4),
    'lampK': ('#ffecd2', .5, 0, PLAIN, 'kitchen', 3.4), 'lampG': ('#ffe3c0', .5, 0, PLAIN, 'garden', 3.4),
}
NAMES = list(MATS)
srgb = lambda h: [((c / 255 + .055) / 1.055) ** 2.4 if c > 10 else c / 255 / 12.92 for c in bytes.fromhex(h[1:])]

# ---------------------------------------------------------------- shapes
# A chart is a piece of surface that gets its own patch of the light picture. Thin things have none: they borrow the light
# of the floor under them.
verts, tris, charts, solids, floors, later = {}, {}, [], [], [], []
PIVOT = {'gate_l': (2.45, 0, 7.9), 'gate_r': (7.95, 0, 7.9), 'fan': (-1.35, 4.06, -4.92)}
SIDES = {  # normal, across, up
    '+x': ((1, 0, 0), (0, 0, -1), (0, 1, 0)), '-x': ((-1, 0, 0), (0, 0, 1), (0, 1, 0)), '+y': ((0, 1, 0), (1, 0, 0), (0, 0, -1)),
    '-y': ((0, -1, 0), (1, 0, 0), (0, 0, 1)), '+z': ((0, 0, 1), (1, 0, 0), (0, 1, 0)), '-z': ((0, 0, -1), (-1, 0, 0), (0, 1, 0)),
}
SIDES = {k: tuple(np.array(a, float) for a in v) for k, v in SIDES.items()}


def vert(g, p, n, mat, chart, u, v):
    verts.setdefault(g, []).append((*p, *n, NAMES.index(mat), chart, u, v))
    return len(verts[g]) - 1


def tri(g, a, b, c, bake=True): tris.setdefault(g, []).append((a, b, c, bake))


def chart(w, h, weight=1.0):
    charts.append((w, h, weight))
    return len(charts) - 1


def box(x0, x1, y0, y1, z0, z1, mat, r=0.0, g='base', skip='', weight=1.0, turn=None, thin=False):
    """A block. r rounds its edges, turn=(yaw, pitch, about) places it at an angle, thin borrows the floor's light."""
    solids.append(dict(lo=np.array([x0, y0, z0]), hi=np.array([x1, y1, z1]), mat=mat, r=r, g=g, skip=skip, weight=weight, turn=turn, thin=thin))


def hidden(s, name):
    """A side nobody can ever see: against the ground, or inside another block."""
    if name in s['skip'] or (name == '-y' and s['lo'][1] <= .001): return True
    if s['turn'] or s['g'] in PIVOT: return False
    n, u, v = SIDES[name]
    c, h = (s['lo'] + s['hi']) / 2, (s['hi'] - s['lo']) / 2
    t = np.linspace(-.97, .97, 7)
    a, b = np.meshgrid(t, t)
    p = c + n * (np.abs(n) @ h + .004) + a[..., None] * u * (np.abs(u) @ h) + b[..., None] * v * (np.abs(v) @ h)
    covered = np.zeros(a.shape, bool)
    for o in solids:
        if o is s or o['g'] != s['g'] or o['turn'] or o['thin']: continue
        covered |= np.all((p > o['lo'] - 1e-4) & (p < o['hi'] + 1e-4), axis=-1)
    return covered.all()


def raise_box(s):
    lo, hi, g, mat, r = s['lo'], s['hi'], s['g'], s['mat'], s['r']
    c, h = (lo + hi) / 2, (hi - lo) / 2
    r = min(r, *(h * .98))
    keep = [k for k in SIDES if not hidden(s, k)]
    off = np.array(PIVOT.get(g, (0, 0, 0)))
    if s['turn']:
        yaw, pitch, about = s['turn']
        cy, sy, cp, sp = math.cos(yaw), math.sin(yaw), math.cos(pitch), math.sin(pitch)
        M = np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cp, -sp], [0, sp, cp]])
        about = np.array(about, float)
        place, face = (lambda p: M @ (p - about) + about - off), (lambda n: M @ n)
    else: place, face = (lambda p: p - off), (lambda n: n)
    lit = floor_light(c[0], lo[1] + .02, c[2], g) if s['thin'] else None
    corner = {}
    for k in keep:
        n, u, v = SIDES[k]
        hu, hv, hn = np.abs(u) @ h, np.abs(v) @ h, np.abs(n) @ h
        ch = lit or (chart(2 * hu, 2 * hv, s['weight']), 0, 0)
        ids = []
        for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
            side = lambda axis, sign: next(q for q in SIDES if np.allclose(SIDES[q][0], axis * sign))
            iu, iv = (r if side(u, a) in keep else 0), (r if side(v, b) in keep else 0)
            p = c + n * hn + u * a * (hu - iu) + v * b * (hv - iv)
            uv = (ch[1], ch[2]) if lit else ((a + 1) / 2, (b + 1) / 2)
            i = vert(g, place(p), face(n), mat, ch[0], *uv)
            ids.append(i)
            corner[k, tuple(np.sign(n + u * a + v * b).astype(int))] = (i, p, uv, ch[0])
        tri(g, ids[0], ids[1], ids[2], not lit); tri(g, ids[0], ids[2], ids[3], not lit)
        if k == '+y' and not s['turn'] and not lit and g in ('base', 'roof'): floors.append((lo[0], hi[0], lo[2], hi[2], hi[1], ch[0], g))
    if r <= 0: return
    # The rounded edges: a narrow face between two sides, whose shading runs from one side to the other.
    order = list(SIDES)
    for i, A in enumerate(order):
        for B in order[i + 1:]:
            if A[1] == B[1] or A not in keep or B not in keep: continue
            nA, nB = SIDES[A][0], SIDES[B][0]
            d = np.abs(np.cross(nA, nB))
            ends = [tuple((nA + nB + d * e).astype(int)) for e in (-1, 1)]
            a0, a1 = (corner[A, e] for e in ends)
            b0, b1 = (corner[B, e] for e in ends)
            v0, v1 = (vert(g, place(q[1]), face(nB), mat, a[3], *a[2]) for q, a in ((b0, a0), (b1, a1)))
            up = np.dot(np.cross(a1[1] - a0[1], b0[1] - a0[1]), nA + nB) > 0
            for t in ((a0[0], a1[0], v1), (a0[0], v1, v0)): tri(g, *(t if up else t[::-1]), False)
    for e in np.ndindex(2, 2, 2):
        e = tuple(int(x) * 2 - 1 for x in e)
        three = [k for k in ('+x' if e[0] > 0 else '-x', '+y' if e[1] > 0 else '-y', '+z' if e[2] > 0 else '-z')]
        if any(k not in keep for k in three): continue
        a, b, q = (corner[k, e] for k in three)
        v1, v2 = (vert(g, place(o[1]), face(SIDES[k][0]), mat, a[3], *a[2]) for o, k in ((b, three[1]), (q, three[2])))
        up = np.dot(np.cross(b[1] - a[1], q[1] - a[1]), np.array(e)) > 0
        tri(g, *((a[0], v1, v2) if up else (a[0], v2, v1)), False)


def top(mat, x0, x1, z0, z1, y=0.0, g='base', weight=1.0):
    """A piece of ground: only its upper side."""
    ch = chart(x1 - x0, z1 - z0, weight)
    ids = [vert(g, p, (0, 1, 0), mat, ch, *uv) for p, uv in (((x0, y, z1), (0, 0)), ((x1, y, z1), (1, 0)), ((x1, y, z0), (1, 1)), ((x0, y, z0), (0, 1)))]
    tri(g, *ids[:3]); tri(g, ids[0], ids[2], ids[3])
    floors.append((x0, x1, z0, z1, y, ch, g))


def floor_light(x, y, z, g='base'):
    """Where in the light picture the floor below a point is. What stands on the roof, or comes off with it, looks there."""
    part = 'roof' if g in ('roof', 'fan') else 'base'
    under = [f for f in floors if f[6] == part and f[0] <= x <= f[1] and f[2] <= z <= f[3] and f[4] <= y + .05]
    if not under: return ([f for f in floors if f[6] == part][0][5], .5, .5)
    x0, x1, z0, z1, _, ch, _ = max(under, key=lambda f: f[4])
    return ch, (x - x0) / (x1 - x0), (z1 - z) / (z1 - z0)


def sheet(P, mat, g='base', size=None, bake=True, closed=False, pick=None):
    """A smooth skin over a grid of points P[i][j]. pick(i, j) may name another material for one of its squares."""
    P = np.asarray(P, float)
    m, n = P.shape[:2]
    if closed: Q = np.concatenate([P[:, -2:-1], P, P[:, 1:2]], 1); dj = (Q[:, 2:] - Q[:, :-2])
    else: dj = np.gradient(P, axis=1)
    N = np.cross(np.gradient(P, axis=0), dj)
    N /= np.maximum(np.linalg.norm(N, axis=2, keepdims=True), 1e-9)
    du, dv = np.linalg.norm(np.diff(P, axis=0), axis=2).sum(0).max(), np.linalg.norm(np.diff(P, axis=1), axis=2).sum(1).max()
    ch = chart(*(size or (du, dv))) if bake else None
    made = {}
    def at(i, j, mt):
        if (i, j, mt) not in made:
            where = (ch, i / (m - 1), j / (n - 1)) if bake else floor_light(*P[i, j])
            made[i, j, mt] = vert(g, P[i, j], N[i, j], mt, *where)
        return made[i, j, mt]
    for i in range(m - 1):
        for j in range(n - 1):
            mt = (pick and pick(i, j)) or mat
            a, b, c, d = at(i, j, mt), at(i + 1, j, mt), at(i + 1, j + 1, mt), at(i, j + 1, mt)
            tri(g, a, b, c, bake); tri(g, a, c, d, bake)


def drum(*a, **k): later.append((turned, a, k))  # made once the floors are there to borrow light from


def turned(x, y0, y1, z, r, mat, g='base', sides=16, r2=None, cap=True, thin=True, axis='y'):
    """A cylinder or cone, standing (axis y) or lying along x. Without `thin` it gets its own light."""
    r2 = r if r2 is None else r2
    t = np.linspace(0, 2 * math.pi, sides + 1)
    turn = {'y': lambda a, h, q: (x + q * math.cos(a), h, z - q * math.sin(a)), 'x': lambda a, h, q: (h, y0 + q * math.sin(a), z - q * math.cos(a))}[axis]
    lo, hi = (y0, y1) if axis == 'y' else (x, y1)
    ring = lambda h, q: [turn(a, h, q) for a in t]
    # Right under itself the floor is in its shadow: it borrows from just in front.
    lit = floor_light(x if axis == 'y' else (x + y1) / 2, (y0 if axis == 'y' else y0 - r) + .02, z + 1.5 * r + .06, g)
    side = chart(2 * math.pi * max(r, r2), abs(hi - lo)) if not thin else None
    rows = []
    for k, (h, q) in enumerate(((lo, r), (hi, r2))):
        rows.append([vert(g, p, turn_normal(axis, a), mat, *((side, i / sides, k) if side is not None else lit)) for i, (p, a) in enumerate(zip(ring(h, q), t))])
    for i in range(sides):
        a, b, c, d = rows[0][i], rows[0][i + 1], rows[1][i + 1], rows[1][i]
        tri(g, a, b, c, not thin); tri(g, a, c, d, not thin)
    for h, q, s in ((hi, r2, 1), (lo, r, -1)) if cap and axis != 'y' else ((hi, r2, 1),) if cap else ():
        n = (0, s, 0) if axis == 'y' else (s, 0, 0)
        ch = chart(2 * q, 2 * q) if not thin else None
        where = lambda a: (ch, .5 + .5 * math.cos(a), .5 + .5 * math.sin(a)) if ch is not None else lit
        mid = vert(g, turn(0, h, 0), n, mat, *((ch, .5, .5) if ch is not None else lit))
        rim = [vert(g, p, n, mat, *where(a)) for p, a in zip(ring(h, q), t)]
        for i in range(sides): tri(g, *((mid, rim[i], rim[i + 1]) if s > 0 else (mid, rim[i + 1], rim[i])), not thin)


def turn_normal(axis, a): return (math.cos(a), 0, -math.sin(a)) if axis == 'y' else (0, math.sin(a), -math.cos(a))


def pillow(x, y, z, w, h, d, mat, yaw=0.0, pitch=0.0):
    """A cushion: a plump square, light from the floor below it."""
    a, b = np.meshgrid(np.linspace(-1, 1, 7), np.linspace(-1, 1, 7), indexing='ij')
    puff = (1 - a ** 4) ** .5 * (1 - b ** 4) ** .5
    c, s, cp, sp = math.cos(yaw), math.sin(yaw), math.cos(pitch), math.sin(pitch)
    for side in (1, -1):
        X, Y, Z = a * w / 2 * (1 - .06 * b * b), b * h / 2 * (1 - .06 * a * a), side * d / 2 * puff
        Y, Z = Y * cp - Z * sp, Y * sp + Z * cp
        P = np.stack([x + X * c + Z * s, y + Y, z - X * s + Z * c], -1)
        later.append((sheet, (P if side > 0 else P[::-1], mat), dict(bake=False)))


def hedge(x0, x1, z0, z1, h):
    """Clipped leaves: a block whose skin is a little uneven."""
    long_x = x1 - x0 > z1 - z0
    L, W = (x1 - x0, z1 - z0) if long_x else (z1 - z0, x1 - x0)
    n = max(4, round(L / .42))
    prof = [(-.5, 0), (-.5, .3), (-.5, .62), (-.47, .9), (-.3, 1), (0, 1.01), (.3, 1), (.47, .9), (.5, .62), (.5, .3), (.5, 0)]
    P = np.zeros((n + 1, len(prof), 3))
    for i in range(n + 1):
        end = .86 if i in (0, n) else 1
        for j, (a, b) in enumerate(prof):
            k = RNG.uniform(-.045, .045, 3)
            t, q, y = i / n * L + k[0], a * W * end + k[1], max(0, b * h * (.97 if end < 1 else 1) + (k[2] if b else 0))
            P[i, j] = (x0 + t, y, (z0 + z1) / 2 - q) if long_x else ((x0 + x1) / 2 + q, y, z0 + t)
    sheet(P, 'hedge')
    for i, flip in ((0, False), (n, True)):  # the two ends
        ring = P[i] if flip else P[i][::-1]
        ch = chart(W, h)
        c = ring.mean(0)
        nrm = np.array((1, 0, 0) if long_x else (0, 0, 1), float) * (1 if flip else -1)
        mid = vert('base', c, nrm, 'hedge', ch, .5, .5)
        ids = [vert('base', p, nrm, 'hedge', ch, k / (len(ring) - 1), min(1, p[1] / h)) for k, p in enumerate(ring)]
        for k in range(len(ids) - 1): tri('base', mid, ids[k], ids[k + 1])


def reeds(x, z, y=0.0, n=16, h=.75, spread=.16):
    """A clump of dry grass."""
    def make():
        for _ in range(n):
            a, q, H = RNG.uniform(0, 2 * math.pi), spread * RNG.uniform(.1, 1) ** .5, h * RNG.uniform(.65, 1.1)
            lean, w = H * RNG.uniform(.25, .7), .016
            dx, dz = math.cos(a), math.sin(a)
            side = np.array((-dz, 0, dx)) * w
            base = np.array((x + dx * q, y, z + dz * q))
            P = [base + np.array((dx * lean * t * t, H * t * (1 - .18 * t), dz * lean * t * t)) for t in (0, .55, 1)]
            nrm = np.array((dx, .9, dz)) / 1.68
            lit = floor_light(x, y + .02, z)
            i = [vert('base', p, nrm, 'reed', *lit) for p in (P[0] - side, P[0] + side, P[1] - side * .8, P[1] + side * .8, P[2])]
            for t in ((i[0], i[1], i[3]), (i[0], i[3], i[2]), (i[2], i[3], i[4])): tri('base', *t, False)
    later.append((make, (), {}))


def agave(x, z, y=0.0, r=.42, n=16):
    """A rosette of thick pointed leaves."""
    def make():
        lit = floor_light(x, y + .02, z)
        for k in range(n):
            a = k * 2.399 + RNG.uniform(-.1, .1)
            rise = .25 + .95 * k / n
            L, w = r * RNG.uniform(.85, 1.1), r * .17
            d, side = np.array((math.cos(a) * math.cos(rise), math.sin(rise), math.sin(a) * math.cos(rise))), np.array((-math.sin(a), 0, math.cos(a)))
            n0 = np.cross(side, d); n0 *= np.sign(n0[1]) or 1
            b = np.array((x, y + .04, z))
            pts = [b - side * w * .5, b + side * w * .5, b + d * L * .5 - side * w, b + d * L * .5 + side * w, b + d * L + np.array((0, .05, 0))]
            i = [vert('base', p, n0, 'agave', *lit) for p in pts]
            for t in ((i[0], i[1], i[3]), (i[0], i[3], i[2]), (i[2], i[3], i[4])): tri('base', *t, False)
    later.append((make, (), {}))


# ---------------------------------------------------------------- lamps
lamps = []  # group, kind, position, aim, power, size, cone


def spot(group, x, y, z, power=1.0, cone=78, aim=(0, -1, 0), size=.05): lamps.append((group, 'SPOT', (x, y, z), aim, power, size, cone))
def bulb(group, x, y, z, power=1.0, size=.07): lamps.append((group, 'POINT', (x, y, z), None, power, size, 0))
def strip(group, x, y, z, w, d, power=1.0, aim=(0, -1, 0)): lamps.append((group, 'AREA', (x, y, z), aim, power, (w, d), 0))


def bollard(x, z, y=0.0):
    box(x - .035, x + .035, y, y + .36, z - .035, z + .035, 'dark', thin=True)
    box(x - .035, x + .035, y + .36, y + .42, z - .035, z + .035, 'lampG', thin=True)
    box(x - .045, x + .045, y + .42, y + .44, z - .045, z + .045, 'dark', thin=True)
    bulb('garden', x, y + .4, z, .5, .04)


# ---------------------------------------------------------------- the villa
F, C = .34, 3.34          # floor and ceiling of the long glass wing
UF, UC = 3.88, 6.76       # floor and ceiling of the bedroom, up over the carport


def plot():
    top('lawn', -10.3, -9, -8, 7.8); top('lawn', -9, 1.3, 5.6, 7.8); top('lawn', 8.7, 10.3, -8, 7.8, weight=.8)
    top('lawn', -9, 8.7, -8, -6.7, weight=.4)
    top('soil', 1.3, 2.3, .9, 7.8); top('paver', 1.3, 2.3, -6.5, -1.3); top('paver', 2.3, 8.7, -6.5, 9.4)
    # The terrace, a step up, around the pool.
    box(-9, 1.3, 0, .3, -1.5, 1.6, 'tile', .012); box(-9, -8.1, 0, .3, 1.6, 5.6, 'tile', .012)
    box(-1.3, 1.3, 0, .3, 1.6, 5.6, 'deck', .012); box(-8.1, -1.3, 0, .3, 5.2, 5.6, 'tile', .012)
    box(-8.1, -1.3, 0, .33, 1.6, 1.9, 'coping', .015); box(-8.1, -1.3, 0, .33, 4.9, 5.2, 'coping', .015)
    box(-8.1, -7.8, 0, .33, 1.9, 4.9, 'coping', .015); box(-1.6, -1.3, 0, .33, 1.9, 4.9, 'coping', .015)
    box(1.3, 1.8, 0, .2, -1.3, .9, 'tile', .012); box(1.8, 2.3, 0, .1, -1.3, .9, 'tile', .012)
    box(-9, 1.3, .1, .13, 5.6, 5.612, 'lampG', thin=True); strip('garden', -3.85, .1, 5.66, 10, .03, .5, (0, -.6, 1))
    # Low walls, hedges, the gate posts.
    box(-10.5, 10.5, 0, 2, -8.2, -8, 'white', .015, weight=.5); box(-10.5, -10.3, 0, 1.9, -8, 8, 'white', .015, weight=.7)
    box(10.3, 10.5, 0, 1.9, -8, 8, 'white', .015, weight=.7)
    box(-10.5, 2, 0, .95, 7.8, 8, 'white', .015); box(8.4, 10.5, 0, .95, 7.8, 8, 'white', .015)
    for x in (2, 8):
        box(x, x + .4, 0, 1.95, 7.7, 8.1, 'rock', .015); box(x + .06, x + .34, 1.95, 2.02, 7.76, 8.04, 'lampG', thin=True)
        box(x - .02, x + .42, 2.02, 2.08, 7.68, 8.12, 'dark', thin=True); bulb('garden', x + .2, 2.0, 7.55, 1.1); bulb('garden', x + .2, 2.0, 8.25, 1.1)
    hedge(-10.1, 1.1, 7.15, 7.72, 1.12); hedge(-10.26, -9.7, -7.6, 6.9, 1.55); hedge(9.7, 10.26, -7.6, 7.2, 1.5)
    for z in (1.5, 2.5, 3.5, 4.5, 5.5, 6.5): reeds(1.62, z, h=.7); reeds(1.98, z + .48, h=.55, n=12)
    for x, z in ((-9.35, 6.55), (-9.4, 5.0), (.75, 6.5), (9.2, 3.4), (9.25, 6.2), (9.2, .4)): agave(x, z)
    for x, z in ((-7.1, 6.6), (-4.2, 6.6), (-1.3, 6.6), (2.42, 2.6), (2.42, 5.0), (8.62, 5.4), (8.62, 2.6), (8.62, -.4)): bollard(x, z)
    for z in (-4.6, -1.4, 1.8, 5.0): spot('garden', -9.55, .1, z, .8, 95, (-.5, 1, 0))
    for z in (-3.6, 1.2, 4.6): spot('garden', 9.55, .1, z, .8, 95, (.5, 1, 0))
    # Two sunbeds by the water, a low table between them.
    for z in (2.55, 4.15):
        box(-.95, 1.0, .46, .52, z - .33, z + .33, 'walnut', .01); box(-.93, .3, .52, .62, z - .31, z + .31, 'linen', .03)
        box(-.01, .61, .52, .62, z - .72, z, 'linen', .03, turn=(-math.pi / 2, .6, (.3, .54, z)))
        for x in (-.85, .8):
            for d in (-.27, .27): box(x - .03, x + .03, .3, .46, z + d - .03, z + d + .03, 'walnut', thin=True)
        pillow(.72, .96, z, .42, .26, .13, 'blue', -math.pi / 2, -.95)
    drum(-.1, .3, .62, 3.35, .2, 'stone')
    # Under the roof's edge: a table for six and a low sofa.
    x, z = -6.35, -.2
    box(x - 1.2, x + 1.2, 1.0, 1.05, z - .48, z + .48, 'walnut', .012)
    for a in (-1, 1): box(x + a * .8 - .05, x + a * .8 + .05, .3, 1.0, z - .3, z + .3, 'dark', thin=True)
    for a in (-.78, 0, .78):
        for s in (-1, 1): chair(x + a, .3, z + s * .72, 0 if s < 0 else math.pi)
    for a in (-.5, .1, .6): drum(x + a, 1.05, 1.05 + .1 + .06 * abs(a), z, .05, 'steel', sides=10, r2=.07)
    box(-3.5, -1.3, .36, .56, -.95, -.15, 'walnut', .015); box(-3.5, -1.3, .56, .74, -.95, -.17, 'linen', .05); box(-3.5, -1.3, .74, 1.12, -1.02, -.8, 'linen', .06)
    for k, m in enumerate(('blue', 'cloth', 'clay')): pillow(-3.15 + k * .75, .95, -.68, .46, .42, .16, m, .05, .22)
    box(-3.0, -1.8, .42, .5, .25, .85, 'stone', .015); box(-2.6, -2.2, .3, .42, .4, .7, 'dark', thin=True)
    # Planters beside the door.
    for x in (-.55, 1.02): box(x - .2, x + .2, .3, .78, -1.12, -.72, 'coping', .015); reeds(x, -.92, .74, 18, .62, .13)


def chair(x, y, z, yaw):
    """A dining chair, its back away from the table."""
    c, s = math.cos(yaw), math.sin(yaw)
    turn = (yaw, 0, (x, y, z))
    box(x - .21, x + .21, y + .42, y + .47, z - .2, z + .2, 'cloth', .02, turn=turn)
    box(x - .21, x + .21, y + .55, y + .86, z - .22, z - .18, 'cloth', .02, turn=turn)
    for a in (-.19, .19):
        for b in (-.18, .18):
            box(x + a * c + b * s - .015, x + a * c + b * s + .015, y, y + (.86 if b < 0 else .43), z - a * s + b * c - .015, z - a * s + b * c + .015, 'dark', thin=True)


def wing():
    """The long glass wing: kitchen on the left, living room on the right."""
    box(-8.6, -3.9, 0, F, -6.5, -1.5, 'oak', weight=1.25); box(-3.9, 1.15, 0, F, -6.5, -1.5, 'oak', weight=1.25)
    box(-8.6, 1.3, 0, C, -6.7, -6.5, 'white'); box(1.15, 1.3, 0, C, -6.5, -1.5, 'white')
    box(1.3, 1.34, 0, 3.44, -6.5, -1.46, 'wood', weight=.6)
    box(-8.95, -8.6, 0, 4.2, -7, 1, 'rock', .02); box(-3.96, -3.8, F, C, -6.5, -3.5, 'white', .012)
    # Tall glass in thin dark frames, and a tall wooden door.
    frame(-8.6, -.25, F, C, -1.5, 5)
    box(-.25, 1.15, F, C, -1.6, -1.48, 'walnut'); box(-.1, .98, F, 3.2, -1.48, -1.44, 'wood', .008)
    box(.8, .84, 1.0, 2.5, -1.41, -1.38, 'steel', thin=True); box(-.25, -.17, F, C, -1.48, -1.42, 'dark')
    spot('garden', .44, 3.28, -1.05, .8, 70)
    # Kitchen: a wall of tall cupboards, light under the shelves, an island with three stools.
    box(-8.45, -4.1, F, F + .9, -6.5, -5.88, 'panel', .012); box(-8.47, -4.08, F + .9, F + .94, -6.5, -5.86, 'stone', .008)
    box(-8.45, -7.05, F + .94, 2.95, -6.5, -5.9, 'panel', .012); box(-5.05, -4.1, F + .94, 2.95, -6.5, -5.9, 'dark', .012)
    box(-7.05, -5.05, 2.05, 2.95, -6.5, -6.12, 'panel', .012); box(-7.0, -5.1, 2.035, 2.05, -6.3, -6.26, 'lampK', thin=True)
    box(-4.95, -4.2, 1.5, 2.1, -5.9, -5.89, 'black', thin=True); box(-6.5, -5.9, F + .94, F + .95, -6.35, -5.98, 'black', thin=True)
    strip('kitchen', -6.05, 2.0, -6.28, 1.9, .05, .28)
    box(-7.4, -4.9, F, F + .86, -4.45, -3.6, 'panel', .012); box(-7.5, -4.8, F + .86, F + .92, -4.55, -3.4, 'stone', .012)
    box(-7.5, -7.44, F, F + .86, -4.55, -3.4, 'stone', .008); box(-4.86, -4.8, F, F + .86, -4.55, -3.4, 'stone', .008)
    for x in (-6.95, -6.15, -5.35):
        drum(x, F + .62, F + .68, -3.0, .19, 'clay', r2=.17); drum(x, F, F + .62, -3.0, .025, 'dark', sides=8, cap=False); drum(x, F, F + .02, -3.0, .17, 'dark')
        drum(x, 2.3, 2.42, -4.0, .15, 'lampK', r2=.09); drum(x, 2.42, C, -4.0, .008, 'dark', sides=5, cap=False); bulb('kitchen', x, 2.2, -4.0, .55)
    drum(-5.4, F + .92, F + 1.0, -4.1, .16, 'coping', r2=.2)
    for a in range(5): pillow(-5.4 + .07 * math.cos(a * 1.3), F + 1.02, -4.1 + .07 * math.sin(a * 1.3), .09, .09, .09, 'clay')
    for x in (-8.0, -6.8, -5.6, -4.5):
        for z in (-5.3, -2.3): spot('kitchen', x, C - .03, z, .75)
    # Living room: a panelled wall with the screen, a corner sofa, the stair up to the bedroom.
    box(-3.4, .05, F, C - .1, -6.5, -6.4, 'panel', weight=1.2); box(-3.0, -.4, F + .18, F + .5, -6.4, -5.98, 'walnut', .012)
    box(-2.55, -.85, 1.25, 2.22, -6.4, -6.34, 'black', .006); box(-2.52, -.88, 1.28, 2.19, -6.34, -6.335, 'screen', thin=True)
    strip('living', -1.7, C - .12, -6.3, 3.3, .04, 1.6, (0, -1, -.4)); box(-3.35, 0, C - .1, C - .08, -6.42, -6.38, 'lampL', thin=True)
    strip('living', -1.7, 1.75, -6.3, 1.6, .9, .25, (0, 0, 1))
    top('rug', -3.45, -.15, -4.95, -2.2, F + .015)
    box(-3.4, -.5, F + .06, F + .3, -2.95, -2.05, 'coal', .05); box(-3.4, -.5, F + .3, F + .48, -2.95, -2.2, 'coal', .06); box(-3.4, -.5, F + .3, F + .8, -2.3, -2.0, 'coal', .07)
    box(-3.4, -2.5, F + .06, F + .3, -4.4, -2.95, 'coal', .05); box(-3.4, -2.52, F + .3, F + .48, -4.38, -2.95, 'coal', .06)
    for k, (dx, m) in enumerate(((0, 'linen'), (.55, 'clay'), (1.7, 'blue'), (2.2, 'linen'))): pillow(-3.05 + dx, F + .72, -2.5, .48, .42, .17, m, math.pi, .25)
    drum(-1.55, F + .3, F + .35, -3.95, .5, 'walnut', sides=26, thin=False); drum(-1.55, F, F + .3, -3.95, .12, 'dark', sides=12)
    drum(-.95, F + .42, F + .46, -4.35, .28, 'stone', sides=22, thin=False); drum(-.95, F, F + .42, -4.35, .05, 'dark', sides=10)
    drum(-3.45, F, F + .03, -5.55, .17, 'dark'); drum(-3.45, F, F + 1.5, -5.55, .014, 'dark', sides=6, cap=False)
    drum(-3.45, F + 1.45, F + 1.8, -5.55, .2, 'lampL', r2=.15); bulb('living', -3.45, F + 1.4, -5.45, 1.5, .1)
    for x in (-3.0, -1.6, -.4):
        for z in (-5.2, -3.6, -2.2): spot('living', x, C - .03, z, .8)
    for k in range(15):  # the stair
        y, z = F + (k + 1) * (UF - F) / 16, -2.0 - k * .285
        if y < C + .5: box(.12, 1.15, y - .06, y, z - .3, z, 'wood', .008, weight=.8)
    box(.86, .9, 1.55, 2.35, -1.75, -1.62, 'art', thin=True)
    # The roof: a thin slab reaching far out over the terrace, wood on its underside.
    R = 'roof'
    box(-9.15, 1.3, C, C + .3, -6.95, .75, 'white', .02, R); box(-8.6, 1.3, C - .03, C, -1.42, .6, 'soffit', g=R)
    top('gravel', -8.95, 1.3, -6.75, .55, C + .305, R, .4)
    for a in ((-9.1, 1.3, -6.9, -6.78), (-9.1, 1.3, .58, .7), (-9.1, -8.98, -6.78, .58)): box(a[0], a[1], C + .3, C + .42, a[2], a[3], 'white', .01, R, weight=.5)
    for x in (-7.8, -6.1, -4.4, -2.7, -1.0):
        box(x - .06, x + .06, C - .04, C - .03, -.5, -.38, 'lampG', g=R, thin=True); spot('garden', x, C - .06, -.44, 1.5, 88)
    for i in range(4):
        for j in range(2):
            x, z = -7.0 + i * 1.12, -5.3 + j * 1.75
            box(x - .52, x + .52, C + .62, C + .66, z - .82, z + .82, 'solar', g=R, turn=(0, .24, (x, C + .62, z)))
    box(-1.9, -.8, C + .38, C + 1.12, -5.45, -4.95, 'stone', .03, R)
    for x in (-1.75, -.95): box(x - .05, x + .05, C + .3, C + .38, -5.4, -5.0, 'dark', g=R, thin=True)
    drum(-7.9, C + .3, 8.1, -6.3, .04, 'steel', R, 8)
    for k in range(3): box(-7.99, -7.81, 6.95, 7.95, -6.14, -6.08, 'stone', g=R, thin=True, turn=(k * 2.094 + .5, 0, (-7.9, 7, -6.3)))
    drum(-7.86, 5.9, -7.78, -6.3, .3, 'stone', R, 18, .34, axis='x')


def frame(x0, x1, y0, y1, z, n):
    """A wall of glass: thin dark bars, one sheet per bay."""
    box(x0, x1, y0, y0 + .05, z - .05, z + .05, 'dark', weight=.7); box(x0, x1, y1 - .07, y1, z - .05, z + .05, 'dark', weight=.7)
    for k in range(n + 1):
        x = x0 + .025 + (x1 - x0 - .05) * k / n
        box(x - .025, x + .025, y0 + .05, y1 - .07, z - .05, z + .05, 'dark', weight=.7)
        if k < n: pane((x + .025, y0 + .05, z), (x + (x1 - x0 - .05) / n - .025, y1 - .07, z))


def pane(a, b):
    ids = [vert('glass', p, (0, 0, 1), 'black', 0, 0, 0) for p in ((a[0], a[1], a[2]), (b[0], a[1], a[2]), (b[0], b[1], a[2]), (a[0], b[1], a[2]))]
    tri('glass', *ids[:3], False); tri('glass', ids[0], ids[2], ids[3], False)


def upper():
    """The bedroom: a white box over the carport, open to the front behind a deep frame."""
    box(1.3, 8.7, 3.46, 3.86, -6.9, 1.1, 'white', .02); box(1.4, 8.6, 3.44, 3.46, -6.4, 1.0, 'soffit')
    box(1.6, 8.4, 3.86, UF, -6.6, -.1, 'oak', weight=1.25); box(1.6, 8.4, 3.86, UF, -.1, 1.02, 'deck')
    box(1.3, 1.6, 3.86, UC, -6.9, 1.1, 'white', .02); box(8.4, 8.7, 3.86, UC, -6.9, 1.1, 'white', .02); box(1.6, 8.4, 3.86, UC, -6.9, -6.6, 'white')
    frame(1.6, 8.4, UF, UC, -.1, 4)
    pane((1.6, UF, 1.0), (5.75, 4.85, 1.0)); box(1.6, 5.75, 4.85, 4.89, .97, 1.03, 'dark')
    for k in range(20): x = 5.8 + k * .135; box(x, x + .055, UF, UC, .78, .92, 'wood', weight=.8)
    box(1.62, 8.38, UC - .02, UC, .9, .94, 'lampB', g='roof', thin=True); strip('bedroom', 5, UC - .05, .85, 6.6, .05, 1.0, (0, -1, -.25))
    # The bed under a wide wooden headboard, a lamp on each side.
    box(2.0, 6.8, UF, 5.1, -6.6, -6.5, 'panel', weight=1.2); strip('bedroom', 4.4, 5.14, -6.52, 4.7, .05, 1.2, (0, 1, -.1)); box(2.05, 6.75, 5.1, 5.115, -6.58, -6.52, 'lampB', thin=True)
    box(3.3, 5.5, UF + .08, UF + .3, -6.45, -4.2, 'walnut', .02); box(3.36, 5.44, UF + .3, UF + .54, -6.42, -4.26, 'linen', .07)
    box(3.3, 5.5, UF + .4, UF + .6, -5.55, -4.2, 'rug2', .06)
    for x in (3.88, 4.92): pillow(x, UF + .74, -6.15, .8, .5, .2, 'linen', 0, -.55); pillow(x, UF + .72, -5.88, .55, .36, .16, 'blue', 0, -.6)
    for x in (2.75, 6.05):
        box(x - .28, x + .28, UF + .12, UF + .46, -6.45, -6.02, 'walnut', .015); drum(x, UF + .46, UF + .62, -6.25, .03, 'dark', sides=8, cap=False)
        drum(x, UF + .62, UF + .88, -6.25, .13, 'lampB', r2=.1); bulb('bedroom', x, UF + 1.0, -6.1, 1.3, .08)
    top('rug', 2.5, 6.3, -5.0, -2.9, UF + .015); box(3.6, 5.2, UF + .3, UF + .44, -3.95, -3.5, 'cloth', .04)
    for x in (3.7, 5.1): box(x - .03, x + .03, UF, UF + .3, -3.9, -3.55, 'dark', thin=True)
    # A wall of wardrobes, an armchair by the window.
    for k in range(5): z = -6.55 + k * .86; box(7.72, 8.4, UF, 6.5, z, z + .85, 'stone', .01); box(7.7, 7.72, UF + 1.0, UF + 1.5, z + .76, z + .79, 'steel', thin=True)
    t = (-.65, 0, (2.75, UF, -1.45))
    box(2.4, 3.1, UF + .16, UF + .42, -1.8, -1.1, 'clay', .06, turn=t); box(2.4, 3.1, UF + .42, UF + .85, -1.24, -1.08, 'clay', .06, turn=t)
    for a in (2.32, 3.06): box(a, a + .12, UF + .16, UF + .6, -1.8, -1.1, 'clay', .04, turn=t)
    drum(3.75, UF + .44, UF + .47, -1.3, .24, 'stone', thin=False); drum(3.75, UF, UF + .44, -1.3, .03, 'dark', sides=8)
    for x in (2.6, 4.4, 6.4):
        for z in (-4.6, -1.6): spot('bedroom', x, UC - .03, z, .8)
    box(1.3, 8.7, UC, UC + .36, -6.9, 1.1, 'white', .02, 'roof'); top('gravel', 1.5, 8.5, -6.7, .9, UC + .365, 'roof', .4)
    for a in ((1.35, 8.65, -6.85, -6.73), (1.35, 8.65, .93, 1.05), (1.35, 1.47, -6.73, .93), (8.53, 8.65, -6.73, .93)): box(a[0], a[1], UC + .36, UC + .48, a[2], a[3], 'white', .01, 'roof', weight=.5)
    # Below it the carport, wooden slats on its back wall.
    box(1.3, 8.7, 0, 3.46, -6.9, -6.5, 'white', weight=.7); box(8.4, 8.7, 0, 3.46, -6.5, -2.4, 'white', .02)
    for k in range(46): x = 1.5 + k * .15; box(x, x + .085, .06, 3.4, -6.5, -6.43, 'wood', weight=.7)
    for x in (2.6, 4.2, 5.8, 7.4): box(x - .05, x + .05, 3.43, 3.44, -5.75, -5.65, 'lampG', thin=True); spot('garden', x, 3.4, -5.9, 1.3, 80, (0, -1, -.28))
    for x in (3.1, 5.0, 6.9): box(x - .06, x + .06, 3.43, 3.44, -.06, .06, 'lampG', thin=True); spot('garden', x, 3.4, 0, 1.2, 88)
    car(4.95, -2.55)


def car(x, z):
    """An electric car, nose to the gate: one skin drawn over ribs, darker where the glass is."""
    L, n = 4.55, 27
    s = np.linspace(-1, 1, n)
    lerp = lambda t, k, v: np.interp(t, k, v)
    roof = lerp(s, [-1, -.93, -.72, -.5, -.2, .1, .34, .62, .86, 1], [.78, 1.0, 1.33, 1.49, 1.53, 1.47, 1.2, .98, .88, .62])
    belt = lerp(s, [-1, -.9, -.4, .3, .8, 1], [.76, .95, .97, .94, .84, .6])
    half = lerp(s, [-1, -.9, -.6, .5, .85, 1], [.74, .86, .94, .94, .86, .68])
    low = lerp(s, [-1, -.85, .85, 1], [.42, .27, .25, .36])
    P = np.zeros((n, 17, 3))
    for i in range(n):
        cab = max(0., (roof[i] - belt[i]) / .55)
        rib = [(.55, low[i]), (.93, low[i] + .03), (1.0, .5), (.99, (belt[i] + .5) / 2), (.95, belt[i]), (.95 - .13 * cab, belt[i] + (roof[i] - belt[i]) * .55), (.95 - .27 * cab, belt[i] + (roof[i] - belt[i]) * .9), (.45, roof[i])]
        row = [(-a, b) for a, b in rib] + [(0, roof[i] + .015)] + rib[::-1]
        P[i] = [(x + a * half[i], b, z + s[i] * L / 2) for a, b in row]
    glass = lambda i, j: 'carglass' if (j in (4, 5, 10, 11) and 5 <= i <= 17 and i not in (10,)) or (6 <= j <= 9 and (18 <= i <= 21 or 2 <= i <= 4)) else 'rubber' if j in (0, 15) else None
    sheet(P, 'paint', pick=glass)
    for end, order in ((0, 1), (n - 1, -1)):  # nose and tail
        ring = P[end][::order]
        ch, nrm = chart(1.5, .5), (0, 0, -order)
        mid = vert('base', ring.mean(0), nrm, 'paint', ch, .5, .5)
        ids = [vert('base', p, nrm, 'paint', ch, k / 16, .5) for k, p in enumerate(ring)]
        for k in range(16): tri('base', mid, ids[k + 1], ids[k])
    box(x - .62, x + .62, .66, .69, z + L / 2 - .03, z + L / 2 + .012, 'lampG', thin=True)
    for dz in (-1.38, 1.4):
        for sx in (-1, 1):
            a, b = sorted((x + sx * .7, x + sx * .955))
            drum(a, .34, b, z + dz, .345, 'rubber', axis='x', sides=20)
            c, d = sorted((x + sx * .94, x + sx * .963))
            drum(c, .34, d, z + dz, .215, 'steel', axis='x', sides=14)


def gates():
    for g, sign in (('gate_l', 1), ('gate_r', -1)):
        px, _, pz = PIVOT[g]
        span = lambda a, b: sorted((px + sign * a, px + sign * b))
        for a, b, y0, y1 in ((0, 2.72, .08, .15), (0, 2.72, 1.68, 1.75), (0, .06, .15, 1.68), (2.66, 2.72, .15, 1.68)):
            box(*span(a, b), y0, y1, pz - .03, pz + .03, 'dark', g=g, weight=.8)
        for k in range(20): box(*span(.115 + k * .1275, .115 + k * .1275 + .078), .15, 1.68, pz - .018, pz + .018, 'wood', g=g, weight=.7)


def fan():
    x, y, z = PIVOT['fan']
    for k in range(5):
        a = k * 2 * math.pi / 5
        box(x + .02, x + .27, y - .05, y + .05, z + .02, z + .03, 'coal', g='fan', thin=True, turn=(0, 0, (x, y, z)))
        solids[-1]['spin'] = a


def water():
    i = [vert('water', p, (0, 1, 0), 'black', 0, 0, 0) for p in ((-7.8, .2, 4.9), (-1.6, .2, 4.9), (-1.6, .2, 1.9), (-7.8, .2, 1.9))]
    tri('water', *i[:3], False); tri('water', i[0], i[2], i[3], False)
    lamps.append(('pool', 'AREA', (-4.7, .22, 3.4), (0, 1, 0), 1.0, (6.1, 2.9), 0))


def assemble():
    chart(.1, .1)  # patch 0: glass and water, which need none
    plot(); wing(); upper(); gates(); fan(); water()
    for s in sorted(solids, key=lambda s: s['thin']):  # floors first: thin things look their light up there
        before = len(verts.get(s['g'], []))
        raise_box(s)
        if 'spin' in s:  # one blade of the fan, turned about the axle
            c, q = math.cos(s['spin']), math.sin(s['spin'])
            for i in range(before, len(verts['fan'])):
                v = verts['fan'][i]
                verts['fan'][i] = (v[0] * c - v[1] * q, v[0] * q + v[1] * c, v[2], v[3] * c - v[4] * q, v[3] * q + v[4] * c, *v[5:])
    for make, a, k in later: make(*a, **k)


# ---------------------------------------------------------------- the light picture
TILES = ['living', 'bedroom', 'kitchen', 'garden', 'pool', 'closed', 'open']  # the last two: the night sky, with the roof on and off
PAD = 1


def pack(size):
    """Lay every chart on one square: the tallest first, each as low as it will go."""
    lo, hi, best = 4.0, 60.0, None
    for _ in range(12):
        d = (lo + hi) / 2
        dims = [(max(2, math.ceil(w * d * k) + 1), max(2, math.ceil(h * d * k) + 1)) for w, h, k in charts]
        got = place(dims, size)
        if got: best, lo = (d, got), d
        else: hi = d
    d, spots = best
    print(f'light picture: {len(charts)} patches, {d:.1f} dots per metre, {100 * sum(s[2] * s[3] for s in spots) / size ** 2:.0f}% used')
    return np.array(spots, float)


def place(dims, size):
    order = sorted(range(len(dims)), key=lambda i: -min(dims[i]) * 1000 - max(dims[i]))
    sky, spots = [(0, 0, size)], [None] * len(dims)  # the skyline: x, height, width
    for i in order:
        w, h = max(dims[i]), min(dims[i])
        turned = dims[i][0] < dims[i][1]
        W, H, best = w + 2 * PAD, h + 2 * PAD, None
        for k, (x, _, _) in enumerate(sky):
            if x + W > size: break
            y, left, j = 0, W, k
            while left > 0: y, left, j = max(y, sky[j][1]), left - sky[j][2], j + 1
            if y + H <= size and (best is None or y < best[0]): best = (y, x)
        if best is None: return None
        y, x = best
        new, end = [], x + W
        for a, b, c in sky:
            if a + c <= x or a >= end: new.append((a, b, c)); continue
            if a < x: new.append((a, b, x - a))
            if a + c > end: new.append((end, b, a + c - end))
        new.append((x, y + H, W))
        sky = sorted(new)
        spots[i] = (x + PAD, y + PAD, w, h, turned)
    return spots


def arrays(spots, size):
    """Everything as plain arrays. uv: where the page reads the light; full: the same patch to its very edge, for painting."""
    out = {}
    for g, v in verts.items():
        a = np.array(v, float)
        c = a[:, 7].astype(int)
        u, w = a[:, 8], a[:, 9]
        s = spots[c]
        u, w = np.where(s[:, 4] > 0, w, u), np.where(s[:, 4] > 0, u, w)
        uv = np.stack([s[:, 0] + .5 + u * (s[:, 2] - 1), s[:, 1] + .5 + w * (s[:, 3] - 1)], 1) / size
        full = np.stack([s[:, 0] + u * s[:, 2], s[:, 1] + w * s[:, 3]], 1) / size
        t = np.array(tris[g], int)
        out[g] = dict(pos=a[:, :3], nor=a[:, 3:6] / np.linalg.norm(a[:, 3:6], axis=1, keepdims=True), mat=a[:, 6].astype(int), uv=uv, full=full, tri=t[:, :3], bake=t[:, 3] > 0)
    return out


# ---------------------------------------------------------------- Blender
def blender():
    import bpy
    from mathutils import Vector
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    p = bpy.context.preferences.addons['cycles'].preferences
    p.compute_device_type = 'METAL' if sys.platform == 'darwin' else 'NONE'
    p.get_devices()
    for d in p.devices: d.use = True if d.type != 'CPU' else False
    sc = bpy.context.scene
    sc.render.engine, sc.cycles.device = 'CYCLES', 'GPU' if any(d.use for d in p.devices) else 'CPU'
    sc.world = bpy.data.worlds.new('sky')
    sc.world.use_nodes = True
    return bpy, sc, lambda v: Vector((v[0], -v[2], v[1]))


def solid(bpy, name, d, only=None, look=False):
    """One group of the villa as a Blender object, coloured by its palette."""
    off = np.array(PIVOT.get(name, (0, 0, 0)))
    t = d['tri'] if only is None else d['tri'][only]
    pos = d['pos'] + off
    me = bpy.data.meshes.new(name)
    me.from_pydata([(x, -z, y) for x, y, z in pos], [], [tuple(map(int, f)) for f in t])
    lay = me.uv_layers.new(name='light')
    idx = np.zeros(len(me.loops), int); me.loops.foreach_get('vertex_index', idx)
    lay.data.foreach_set('uv', d['full'][idx].astype('f4').ravel())
    colours = np.array([srgb(MATS[m][0]) + [1] for m in NAMES])
    col = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT')
    col.data.foreach_set('color', colours[d['mat']].astype('f4').ravel())
    if look:
        nor = [(x, -z, y) for x, y, z in d['nor']]
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.normals_split_custom_set_from_vertices(nor)
        for key, k in (('rough', 1), ('metal', 2)):
            at = me.attributes.new(key, 'FLOAT', 'POINT'); at.data.foreach_set('value', np.array([MATS[m][k] for m in NAMES], 'f4')[d['mat']])
        at = me.attributes.new('glow', 'FLOAT', 'POINT'); at.data.foreach_set('value', np.array([(MATS[m] + (0, 0, 0))[5] if len(MATS[m]) > 5 else 0 for m in NAMES], 'f4')[d['mat']])
    me.update()
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o


def light(bpy, sc, to, spec, watts):
    group, kind, pos, aim, power, size, cone = spec
    li = bpy.data.lights.new(group, kind)
    li.energy = power * watts
    if kind == 'AREA': li.shape, li.size, li.size_y = 'RECTANGLE', size[0], size[1]
    else: li.shadow_soft_size = size
    if kind == 'SPOT': li.spot_size, li.spot_blend = math.radians(cone), .55
    o = bpy.data.objects.new(group, li)
    o.location = to(pos)
    if aim is not None:
        # Long lamps keep their length along x whichever way they face.
        z = -to(aim).normalized()
        import mathutils
        x = mathutils.Vector((1, 0, 0)) if abs(z.x) < .99 else mathutils.Vector((0, 1, 0))
        y = z.cross(x).normalized()
        o.rotation_euler = mathutils.Matrix((y.cross(z), y, z)).transposed().to_euler()
    sc.collection.objects.link(o)
    return o


WATTS = {'POINT': 28, 'SPOT': 60, 'AREA': 40}
TINT = {'living': (1, .66, .36), 'bedroom': (1, .62, .32), 'kitchen': (1, .74, .46), 'garden': (1, .66, .36), 'pool': (.06, .62, 1)}


def look(path):
    """A picture of the villa as Blender sees it, to judge the shapes."""
    bpy, sc, to = blender()
    d = arrays(np.array([(1, 1, 2, 2, 0)] * len(charts), float), 64)
    mats = {}
    for name in ('solid', 'glass', 'water'):
        m = mats[name] = bpy.data.materials.new(name); m.use_nodes = True
        nt = m.node_tree; b = nt.nodes['Principled BSDF']
        if name == 'solid':
            for key, slot in (('col', 'Base Color'), ('rough', 'Roughness'), ('metal', 'Metallic')):
                a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = key
                nt.links.new(a.outputs['Color' if key == 'col' else 'Fac'], b.inputs[slot])
                if key == 'col': nt.links.new(a.outputs['Color'], b.inputs['Emission Color'])
            a = nt.nodes.new('ShaderNodeAttribute'); a.attribute_name = 'glow'; nt.links.new(a.outputs['Fac'], b.inputs['Emission Strength'])
        elif name == 'glass':
            mix, tr, gl = nt.nodes.new('ShaderNodeMixShader'), nt.nodes.new('ShaderNodeBsdfTransparent'), nt.nodes.new('ShaderNodeBsdfGlossy')
            mix.inputs[0].default_value, gl.inputs['Roughness'].default_value = .1, .02
            nt.links.new(tr.outputs[0], mix.inputs[1]); nt.links.new(gl.outputs[0], mix.inputs[2]); nt.links.new(mix.outputs[0], nt.nodes['Material Output'].inputs[0])
        else:
            b.inputs['Base Color'].default_value = (.01, .16, .25, 1); b.inputs['Roughness'].default_value = .04
            b.inputs['Emission Color'].default_value = (.03, .45, .7, 1); b.inputs['Emission Strength'].default_value = .7
    for g in d:
        if '--open' in ARGS and g in ('roof', 'fan'): continue
        solid(bpy, g, d[g], look=True).data.materials.append(mats[g if g in mats else 'solid'])
    for spec in lamps: light(bpy, sc, to, spec, WATTS[spec[1]]).data.color = TINT[spec[0]]
    sun = bpy.data.lights.new('moon', 'SUN'); sun.energy, sun.color, sun.angle = .5, (.7, .8, 1), .01
    o = bpy.data.objects.new('moon', sun); o.rotation_euler = to((22, -30, -18)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
    sc.world.node_tree.nodes['Background'].inputs[0].default_value = (.018, .026, .05, 1)
    bpy.ops.mesh.primitive_plane_add(size=300, location=(0, 0, -.02))
    sand = bpy.data.materials.new('sand'); sand.use_nodes = True; sand.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.34, .28, .21, 1)
    bpy.context.object.data.materials.append(sand)
    x, y, z, tx, ty, tz, angle = map(float, opt('--cam', '-9,7,29,-1,3,-1,34').split(','))
    cam = bpy.data.cameras.new('cam'); cam.sensor_fit, cam.angle_y = 'VERTICAL', math.radians(angle)
    o = bpy.data.objects.new('cam', cam); o.location = to((x, y, z)); o.rotation_euler = (to((tx, ty, tz)) - to((x, y, z))).to_track_quat('-Z', 'Y').to_euler()
    sc.collection.objects.link(o); sc.camera = o
    w, h = map(int, opt('--size', '1280x800').split('x'))
    sc.render.resolution_x, sc.render.resolution_y, sc.cycles.samples, sc.cycles.use_denoising = w, h, int(opt('--samples', '96')), True
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.exposure = float(opt('--exposure', '0'))
    sc.render.filepath = os.path.abspath(path)
    bpy.ops.render.render(write_still=True)


def bake(d, size, samples):
    """The light of each group of lamps on every surface, one after the other, as Blender's path tracer finds it."""
    bpy, sc, to = blender()
    img = bpy.data.images.new('light', size, size, alpha=False, float_buffer=True)
    img.colorspace_settings.name = 'Non-Color'
    m = bpy.data.materials.new('plain'); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out, dif, col, tex = (nt.nodes.new(k) for k in ('ShaderNodeOutputMaterial', 'ShaderNodeBsdfDiffuse', 'ShaderNodeAttribute', 'ShaderNodeTexImage'))
    col.attribute_name, tex.image, nt.nodes.active = 'col', img, tex
    nt.links.new(col.outputs['Color'], dif.inputs['Color']); nt.links.new(dif.outputs[0], out.inputs[0])
    def whole(name, groups):
        parts = [solid(bpy, g, d[g], d[g]['bake']) for g in groups]
        for o in bpy.data.objects: o.select_set(o in parts)
        bpy.context.view_layer.objects.active = parts[0]
        bpy.ops.object.join()
        o = parts[0]; o.name = name; o.data.materials.append(m)
        return o
    walls = ['base', 'gate_l', 'gate_r']
    closed, opened = whole('closed', walls + ['roof']), whole('open', walls)
    # Thin things cast shadows but take none. Lamps and grass do neither: they would shut their own light in.
    loose = np.array([len(MATS[n]) > 4 or n in ('reed', 'agave') for n in NAMES])
    b = d['base']; o = solid(bpy, 'thin', b, ~b['bake'] & ~loose[b['mat'][b['tri'][:, 0]]]); o.data.materials.append(m)
    lights = [light(bpy, sc, to, spec, WATTS[spec[1]]) for spec in lamps]
    sky = sc.world.node_tree.nodes['Background']; sky.inputs[0].default_value = (1, 1, 1, 1)
    sc.cycles.use_adaptive_sampling, sc.cycles.max_bounces, sc.cycles.diffuse_bounces = False, 6, 5
    sc.cycles.sample_clamp_indirect = 8
    got = []
    for tile in TILES:
        t = time.time()
        here = opened if tile == 'open' else closed
        for x in (closed, opened): x.hide_render = x is not here; x.select_set(x is here)
        bpy.context.view_layer.objects.active = here
        for x in lights: x.hide_render = x.name.split('.')[0] != tile
        sky.inputs[1].default_value = 1 if tile in ('closed', 'open') else 0
        sc.cycles.samples = samples
        bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=3, margin_type='EXTEND', use_clear=True)
        a = np.empty(size * size * 4, 'f4'); img.pixels.foreach_get(a)
        got.append(a.reshape(size, size, 4)[..., :3].mean(-1))
        print(f'  {tile}: {time.time() - t:.1f} s, up to {got[-1].max():.2f}')
    return got


def smooth(a, spots):
    """Take the grain out of the light: each dot becomes a mean of the neighbours that are nearly as bright. Every patch on its own."""
    out = a.copy()
    for x, y, w, h, _ in spots.astype(int):
        p = a[y:y + h, x:x + w]
        q = np.pad(p, 2, 'edge')
        total, weight = np.zeros_like(p), np.zeros_like(p)
        for i in range(-2, 3):
            for j in range(-2, 3):
                n = q[2 + i:2 + i + h, 2 + j:2 + j + w]
                k = np.exp(-(i * i + j * j) / 4 - ((np.sqrt(n) - np.sqrt(p)) / (.03 + .06 * np.sqrt(p))) ** 2)
                total += n * k; weight += k
        out[y:y + h, x:x + w] = total / weight
        for k in range(PAD, 0, -1):  # the edge again, all around, so a compressed picture doesn't bleed
            x0, x1, y0, y1 = x - PAD + k - 1, x + w + PAD - k, y - PAD + k - 1, y + h + PAD - k
            if min(x0, y0) < 0 or max(x1, y1) >= a.shape[0]: continue
            out[y0, x0 + 1:x1], out[y1, x0 + 1:x1] = out[y0 + 1, x0 + 1:x1], out[y1 - 1, x0 + 1:x1]
            out[y0:y1 + 1, x0], out[y0:y1 + 1, x1] = out[y0:y1 + 1, x0 + 1], out[y0:y1 + 1, x1 - 1]
    return out


def picture(got, spots, size, quality):
    """All tiles in one grey picture, two across. Square roots keep the steps fine in the dark. Returns it with each tile's scale."""
    import bpy, tempfile
    used = np.zeros((size, size), bool)
    for x, y, w, h, _ in spots.astype(int): used[y:y + h, x:x + w] = True
    rows = (len(got) + 1) // 2
    sheet_, ranges = np.zeros((rows * size, 2 * size), 'f4'), []
    for i, a in enumerate(got):
        a = smooth(a, spots)
        top_ = 1.0 if TILES[i] in ('closed', 'open') else float(np.percentile(a[used], 99.6))
        ranges.append(round(top_, 4))
        r, c = i // 2, i % 2
        sheet_[(rows - 1 - r) * size:(rows - r) * size, c * size:(c + 1) * size] = np.sqrt(np.clip(a / top_, 0, 1))
    img = bpy.data.images.new('sheet', 2 * size, rows * size, alpha=False, float_buffer=True)
    img.colorspace_settings.name = 'Non-Color'
    img.pixels.foreach_set(np.repeat(sheet_[..., None], 4, -1).astype('f4').ravel()); img.update()
    sc = bpy.context.scene
    sc.view_settings.view_transform, sc.display_settings.display_device = 'Raw', 'sRGB'
    sc.render.image_settings.file_format, sc.render.image_settings.color_mode, sc.render.image_settings.quality = 'WEBP', 'RGB', quality
    path = os.path.join(tempfile.mkdtemp(), 'light.webp')
    img.save_render(path, scene=sc)
    if opt('--keep'): np.save(opt('--keep'), sheet_)
    return open(path, 'rb').read(), ranges


def write(path, d, webp, ranges, size):
    """A .glb: whole millimetres for places, small whole numbers for the rest."""
    parts, views, accessors, meshes, nodes = [], [], [], [], []
    def view(raw):
        raw += b'\0' * (-len(raw) % 4)
        views.append(dict(buffer=0, byteOffset=sum(map(len, parts)), byteLength=len(raw))); parts.append(raw)
        return len(views) - 1
    def accessor(a, kind, comp, **more):
        accessors.append(dict(bufferView=view(a.tobytes()), componentType=comp, count=len(a), type=kind, **more))
        return len(accessors) - 1
    wide = lambda a: np.concatenate([a, np.zeros((len(a), 1), a.dtype)], 1)
    for g in ('base', 'roof', 'gate_l', 'gate_r', 'fan', 'glass', 'water'):
        q = d[g]
        # Corners in the order the triangles use them: neighbours stay neighbours, which packs better.
        order, back = np.unique(q['tri'].ravel(), return_index=True); order = order[np.argsort(back)]
        new = np.zeros(len(q['pos']), int); new[order] = np.arange(len(order))
        pos = np.round(q['pos'][order] * 1000).astype('<i2')
        at = dict(POSITION=accessor(wide(pos), 'VEC3', 5122, min=pos.min(0).tolist(), max=pos.max(0).tolist()),
                  NORMAL=accessor(wide(np.round(q['nor'][order] * 127).astype('i1')), 'VEC3', 5120, normalized=True))
        views[accessors[at['POSITION']]['bufferView']]['byteStride'], views[accessors[at['NORMAL']]['bufferView']]['byteStride'] = 8, 4
        if g not in ('glass', 'water'):
            uv = q['uv'][order]
            at['TEXCOORD_0'] = accessor(np.round(np.stack([uv[:, 0], 1 - uv[:, 1]], 1) * 65535).astype('<u2'), 'VEC2', 5123, normalized=True)
            at['_MAT'] = accessor(np.pad(q['mat'][order][:, None], ((0, 0), (0, 3))).astype('u1'), 'VEC4', 5121)
        faces = accessor(new[q['tri']].ravel().astype('<u2' if len(order) < 65536 else '<u4'), 'SCALAR', 5123 if len(order) < 65536 else 5125)
        meshes.append(dict(name=g, primitives=[dict(attributes=at, indices=faces)]))
        nodes.append(dict(name=g, mesh=len(meshes) - 1, scale=[.001] * 3, translation=list(PIVOT.get(g, (0, 0, 0)))))
    pic = view(webp)
    palette = [[*[round(c, 4) for c in srgb(m[0])], m[1], m[2], m[3], GLOW[m[4]] if len(m) > 4 else 0, m[5] if len(m) > 5 else 0] for m in MATS.values()]
    extras = dict(light=dict(view=pic, size=size, tiles=TILES, range=ranges), palette=palette, mast=[-7.9, 8.1, -6.3],
                  zones=dict(living=[-3.9, F, -6.5, 1.3, C, -1.5], kitchen=[-8.6, F, -6.5, -3.9, C, -1.5], bedroom=[1.3, 3.46, -6.9, 8.7, UC, 1.1],
                             courtyard=[-10.3, 0, -8, 10.3, .4, 7.8], gate=[1.8, 0, 4.7, 8.6, 2.1, 8.4]),
                  spots=dict(living=[-1.55, 1.1, -3.95], bedroom=[4.4, UF + 1.1, -3.6], kitchen=[-6.15, 1.75, -4.0], courtyard=[-4.7, .5, 3.4], gate=[5.2, 1.3, 7.9]))
    raw = b''.join(parts)
    doc = dict(asset=dict(version='2.0', generator='scripts/villa/build.py'), extensionsUsed=['KHR_mesh_quantization'], extensionsRequired=['KHR_mesh_quantization'],
               scene=0, scenes=[dict(nodes=list(range(len(nodes))), extras=extras)], nodes=nodes, meshes=meshes, accessors=accessors, bufferViews=views, buffers=[dict(byteLength=len(raw))])
    text = json.dumps(doc, separators=(',', ':')).encode(); text += b' ' * (-len(text) % 4)
    with open(path, 'wb') as f:
        f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(text) + len(raw)) + struct.pack('<II', len(text), 0x4E4F534A) + text + struct.pack('<II', len(raw), 0x004E4942) + raw)
    print(f'{path}: {os.path.getsize(path) / 1000:.0f} KB, of it {len(webp) / 1000:.0f} KB light')


def main():
    t = time.time()
    assemble()
    print('villa:', sum(map(len, tris.values())), 'triangles,', sum(map(len, verts.values())), 'corners,', len(charts), 'patches,', len(lamps), 'lamps,', f'{time.time() - t:.1f} s')
    if '--look' in ARGS: return look(opt('--look'))
    size = int(opt('--tile', '1024'))
    spots = pack(size)
    d = arrays(spots, size)
    got = bake(d, size, int(opt('--samples', '512')))
    webp, ranges = picture(got, spots, size, int(opt('--quality', '80')))
    write(ARGS[0], d, webp, ranges, size)
    print(f'done in {time.time() - t:.0f} s')


main()
