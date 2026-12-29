"""The bag of the Tasufra apps: a tasufra is the leather bag people of the desert travel with.

    blender -b --factory-startup --python-exit-code 1 --python scripts/tasufra/build.py -- <folder> [--samples 160] [--width 1800]

Made with Blender 4.5. Writes two pictures with a transparent ground and the same frame: back.png (the far side and the
inside) and front.png (the near side with its fringes). The page puts three phones between them.
One unit is the width of a phone. x to the right, y away from the visitor, z up. Nothing in it comes from anyone else.
"""
import argparse, math, random, sys
import bpy
import numpy as np

args = argparse.ArgumentParser()
args.add_argument('folder')
args.add_argument('--samples', type=int, default=160)
args.add_argument('--width', type=int, default=1800)
args = args.parse_args(sys.argv[sys.argv.index('--') + 1:])
rng = random.Random(7)

W, H, D = 3.62, 1.24, 1.05          # the opening's width, the height, the opening's depth
FRAME = (4.4, 2.06)                # what the pictures show, in units
MID, TILT = 0.50, math.radians(12) # the height in the middle of the picture; how far from above it is seen

for o in list(bpy.data.objects): bpy.data.objects.remove(o)


# ---------------------------------------------------------------- the painted leather
def painted(px=560):
    """Colour and depth of the near side. Patterns of the desert: rows of triangles, lozenges inside lozenges, zigzags."""
    w, h = int(5.2 * px), int(H * px)
    x, z = np.meshgrid((np.arange(w) + .5) / px - 2.6, (np.arange(h) + .5) / px)
    red, dark, ochre, cream, green = (np.array(c) for c in ((.215, .036, .018), (.030, .011, .008), (.46, .185, .035), (.60, .45, .26), (.022, .072, .046)))
    colour, depth = np.ones((h, w, 3)) * red, np.zeros((h, w))

    def lay(mask, c, d=0.0):
        m = np.clip(mask * px * .8 + .5, 0, 1)
        colour[:] = colour * (1 - m[..., None]) + c * m[..., None]
        depth[:] = depth * (1 - m) + d * m

    line = lambda at, r: r - np.abs(z - at)
    band = lambda lo, hi: np.minimum(z - lo, hi - z)
    cell = lambda size, off=0: np.abs(((x / size + off) % 1) - .5) * size      # 0 in the middle of each cell

    # the wide band: lozenges, one inside the other, and small ones between them
    lay(band(.27, .91), dark, -.25)
    mid, step = .59, .62
    big = lambda r: (r - (cell(step, .5) * (.62 / step) + np.abs(z - mid))) * .7
    for r, c, d in ((.305, ochre, .2), (.272, red, .5), (.215, cream, .2), (.198, green, .55), (.135, ochre, .2), (.115, red, .5), (.05, cream, .3)): lay(big(r), c, d)
    small = lambda r: (r - (cell(step) + np.abs(np.abs(z - mid) - .235))) * .7
    for r, c in ((.075, cream), (.052, red)): lay(small(r), c, .3)
    dot = lambda size, off, at, r: r - np.hypot(cell(size, off), z - at)
    lay(dot(step, 0, mid, .034), ochre, .4)

    # two rows of triangles, above and below, between double lines
    for lo, hi, up in ((.945, 1.065, 1), (.115, .235, -1)):
        lay(band(lo, hi), cream, .1)
        tip = (z - lo) if up > 0 else (hi - z)
        lay(np.minimum(((hi - lo) - tip) * .5 - cell(.124, .5), tip - .004) * .9, dark, .35)
        lay(np.minimum(((hi - lo) - tip) * .5 - .026 - cell(.124, .5), tip - .016) * .9, red, .45)
    for at in (.925, 1.085, .095, .255): lay(line(at, .0085), ochre, -.5)
    # a zigzag under the edge
    lay(.0095 - np.abs(z - 1.135 - (cell(.09) - .0225) * .8) * .75, ochre, -.4)
    for at in (.05,): lay(line(at, .006), dark, -.8)

    # worn by the road: paint gone in places, darker towards the seams
    def noise(size, seed):
        r = np.random.default_rng(seed); gh, gw = int(h / px / size) + 3, int(w / px / size) + 3; g = r.random((gh, gw))
        gx, gz = (x + 2.6) / size, z / size; ix, iz = gx.astype(int), gz.astype(int); fx, fz = gx - ix, gz - iz
        fx, fz = fx * fx * (3 - 2 * fx), fz * fz * (3 - 2 * fz)
        return (g[iz, ix] * (1 - fx) + g[iz, ix + 1] * fx) * (1 - fz) + (g[iz + 1, ix] * (1 - fx) + g[iz + 1, ix + 1] * fx) * fz
    worn = noise(.4, 1) * .5 + noise(.11, 2) * .3 + noise(.03, 3) * .2
    rub = np.clip((worn - .50) * 2.4, 0, .34)[..., None]
    colour[:] = colour * (1 - rub) + np.array((.17, .062, .03)) * rub
    seams = .72 + .28 * np.clip(np.minimum(z, 1.6 - z) / .22, 0, 1)
    colour *= ((.70 + .34 * noise(.7, 4) + .20 * noise(.05, 5) + .16 * noise(.014, 6)) * seams)[..., None]
    return colour, depth


def image(name, rgb, data=False):
    h, w = rgb.shape[:2]
    im = bpy.data.images.new(name, w, h, float_buffer=True, is_data=True)
    px = np.ones((h, w, 4), np.float32); px[..., :3] = rgb if rgb.ndim == 3 else rgb[..., None]
    im.pixels.foreach_set(px.ravel()); im.pack()
    return im


def leather(name, colour=(.2, .07, .035), tex=None, rough=.52, grain=.5, sheen=.15):
    m = bpy.data.materials.new(name); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links
    b = n['Principled BSDF']; b.inputs['Roughness'].default_value = rough
    b.inputs['Sheen Weight'].default_value = sheen; b.inputs['Specular IOR Level'].default_value = .42
    co = n.new('ShaderNodeTexCoord')
    vor = n.new('ShaderNodeTexVoronoi'); vor.feature = 'DISTANCE_TO_EDGE'; vor.inputs['Scale'].default_value = 46
    noi = n.new('ShaderNodeTexNoise'); noi.inputs['Scale'].default_value = 9; noi.inputs['Detail'].default_value = 9
    l.new(co.outputs['Object'], vor.inputs['Vector']); l.new(co.outputs['Object'], noi.inputs['Vector'])
    add = n.new('ShaderNodeMath'); add.operation = 'MULTIPLY_ADD'; add.inputs[1].default_value = 1.2
    l.new(vor.outputs['Distance'], add.inputs[0]); l.new(noi.outputs['Fac'], add.inputs[2])
    bump = n.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = grain; bump.inputs['Distance'].default_value = .012
    l.new(add.outputs[0], bump.inputs['Height']); l.new(bump.outputs[0], b.inputs['Normal'])
    if tex:
        uv = n.new('ShaderNodeUVMap')
        t = n.new('ShaderNodeTexImage'); t.image = tex[0]; t.interpolation = 'Cubic'; l.new(uv.outputs[0], t.inputs[0]); l.new(t.outputs[0], b.inputs['Base Color'])
        d = n.new('ShaderNodeTexImage'); d.image = tex[1]; d.interpolation = 'Cubic'; l.new(uv.outputs[0], d.inputs[0])
        cut = n.new('ShaderNodeBump'); cut.inputs['Strength'].default_value = .8; cut.inputs['Distance'].default_value = .016
        l.new(d.outputs[0], cut.inputs['Height']); l.new(cut.outputs[0], bump.inputs['Normal'])
    else:
        ramp = n.new('ShaderNodeMix'); ramp.data_type = 'RGBA'
        ramp.inputs['A'].default_value = (*[c * .62 for c in colour], 1); ramp.inputs['B'].default_value = (*[c * 1.35 for c in colour], 1)
        l.new(noi.outputs['Fac'], ramp.inputs['Factor']); l.new(ramp.outputs['Result'], b.inputs['Base Color'])
    return m


# ---------------------------------------------------------------- the shape
def wave(u, v, seed):
    """Soft folds, so that the leather hangs like leather."""
    return (.030 * math.sin(3.1 * u + seed) * math.sin(2.2 * v + seed * 2) + .018 * math.sin(7.3 * u + 1.7 * seed + 2 * v) * (.3 + .7 * v)
            + .010 * math.sin(15 * u + 5 * v + seed))


def point(u, v, side):
    """u from -1 to 1 along the bag, v from 0 (seam) to 1 (edge), side -1 near, 1 far."""
    z, r = v * H, .42
    half = W / 2 + .07 * math.sin(math.pi * min(v * 1.15, 1)) - (r - math.sqrt(max(r * r - (r - z) ** 2, 0)) if z < r else 0)
    full = (.06 + .94 * min(v / .55, 1) ** .55) * (1 - .10 * max(v - .6, 0) / .4)
    a = u * math.pi / 2
    x = half * math.copysign(abs(math.sin(a)) ** .80, u)
    y = side * D / 2 * full * abs(math.cos(a)) ** .62
    y += side * wave(u * 2, v * 2, 1.3 if side < 0 else 4.1) * full * math.cos(a) ** .5 if abs(u) < 1 else 0
    if side < 0: z -= .055 * v * v * math.cos(a) + .012 * v * v * math.sin(u * 8)
    else: z += .05 * v * v * math.cos(a)
    return x, y, z


def mesh(name, verts, faces, mat, uvs=None, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.materials.append(mat)
    if uvs:
        layer = me.uv_layers.new()
        for loop in me.loops: layer.data[loop.index].uv = uvs[loop.vertex_index]
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob); return ob


def panel(name, side, mat, nu=260, nv=90):
    verts, uvs = [], []
    arc = [0.0]                                            # the pattern follows the leather round the sides
    for i in range(1, nu + 1):
        a, b = point(-1 + 2 * (i - 1) / nu, .75, side), point(-1 + 2 * i / nu, .75, side); arc.append(arc[-1] + math.dist(a, b))
    for j in range(nv + 1):
        for i in range(nu + 1):
            verts.append(point(-1 + 2 * i / nu, j / nv, side)); uvs.append(((arc[i] - arc[-1] / 2 + 2.6) / 5.2, j / nv))
    faces = [(j * (nu + 1) + i, j * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i + 1, (j + 1) * (nu + 1) + i) for j in range(nv) for i in range(nu)]
    ob = mesh(name, verts, faces, mat, uvs)
    so = ob.modifiers.new('thick', 'SOLIDIFY'); so.thickness = .035; so.offset = 0
    return ob


def tube(name, points, radius, mat):
    cu = bpy.data.curves.new(name, 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = radius; cu.bevel_resolution = 5; cu.use_fill_caps = True
    sp = cu.splines.new('POLY'); sp.points.add(len(points) - 1)
    for p, q in zip(sp.points, points): p.co = (*q, 1)
    cu.materials.append(mat); ob = bpy.data.objects.new(name, cu); bpy.context.collection.objects.link(ob); return ob


def strip(name, at, length, width, lean, mat, curl):
    """One strip of a fringe, hanging from `at`."""
    verts, n = [], 9
    for i in range(n + 1):
        t = i / n; x = at[0] + lean * t * t * length + curl * math.sin(t * 3) * .02; y = at[1] - .02 * math.sin(t * 2.6 + curl); z = at[2] - length * t
        w = width * (1 - .25 * t) / 2; turn = curl * t * .9
        verts += [(x - w * math.cos(turn), y - w * math.sin(turn), z), (x + w * math.cos(turn), y + w * math.sin(turn), z)]
    ob = mesh(name, verts, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(n)], mat)
    so = ob.modifiers.new('thick', 'SOLIDIFY'); so.thickness = .012
    return ob


colour, depth = painted()
near = leather('near', tex=(image('colour', colour), image('depth', depth * .5 + .5)))
inside = leather('inside', (.15, .062, .03), rough=.75, grain=.5)
rim = leather('rim', (.115, .034, .02), rough=.45)
thread = leather('thread', (.72, .55, .33), rough=.7, grain=.1)
hides = [leather(f'hide{i}', c, rough=.6) for i, c in enumerate(((.20, .036, .018), (.36, .15, .04), (.055, .02, .013), (.13, .045, .022), (.20, .036, .018), (.028, .075, .048)))]

back = [panel('far', 1, inside)]
front = [panel('near', -1, near)]
lip = lambda side, n=220: [point(-1 + 2 * i / n, 1, side) for i in range(n + 1)]
back.append(tube('far edge', lip(1), .036, rim))
front.append(tube('near edge', lip(-1), .040, rim))

# stitches over the near edge
for i in range(1, 68):
    u = -1 + 2 * i / 68; p, q = point(u, 1, -1), point(u, .952, -1)
    if abs(u) > .985: continue
    front.append(tube('stitch', [(p[0] - .012, p[1] + .012, p[2] + .038), (p[0] - .004, p[1] - .040, p[2] + .008), (q[0] + .012, q[1] - .024, q[2] + .004)], .0085, thread))

# the seam and its fringes
n = 136
for i in range(n):
    s = -1 + 2 * (i + .5) / n; x = s * (W / 2 - .02)
    z = min((point(math.copysign(.999, s), v / 60, -1) for v in range(61)), key=lambda p: abs(abs(p[0]) - abs(x)))[2] if abs(x) > W / 2 - .42 else 0
    y = -.05 - .02 * rng.random()
    front.append(strip('fringe', (x, y, z + .03), .30 + .07 * rng.random() - .05 * abs(s), .034, .10 * s + .10 * (rng.random() - .5), rng.choice(hides), rng.uniform(-1, 1)))

# a tassel at each end of the opening
for side in (-1, 1):
    x, y, z = point(side * .999, 1, -1)
    front.append(tube('cord', [(x - side * .01, y - .02, z + .01), (x + side * .06, y - .07, z + .02), (x + side * .095, y - .09, z - .08), (x + side * .10, y - .09, z - .22)], .017, rim))
    front.append(tube('knot', [(x + side * .10, y - .09, z - .20), (x + side * .10, y - .09, z - .29)], .036, thread))
    for k in range(34):
        front.append(strip('tassel', (x + side * .10 + rng.uniform(-.045, .045), y - .09 + rng.uniform(-.05, .05), z - .27), .46 + .1 * rng.random(), .026, rng.uniform(-.10, .10), rng.choice(hides), rng.uniform(-1, 1)))


# ---------------------------------------------------------------- light, camera, pictures
def lamp(at, size, power, tint, aim=(0, 0, .6)):
    li = bpy.data.lights.new('lamp', 'AREA'); li.size = size; li.energy = power; li.color = tint
    ob = bpy.data.objects.new('lamp', li); ob.location = at; bpy.context.collection.objects.link(ob)
    from mathutils import Vector
    ob.rotation_euler = (Vector(aim) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()

lamp((-3.4, -4.2, 4.6), 2.6, 420, (1, .94, .86))
lamp((4.2, -4.5, 2.2), 3.5, 120, (.86, .92, 1))
lamp((0, 3.5, 4.5), 3, 150, (1, .9, .78))
sc = bpy.context.scene
sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True
sc.world.node_tree.nodes['Background'].inputs[0].default_value = (.92, .94, 1, 1); sc.world.node_tree.nodes['Background'].inputs[1].default_value = .42

cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.ortho_scale = FRAME[0]
ob = bpy.data.objects.new('cam', cam); bpy.context.collection.objects.link(ob); sc.camera = ob
ob.location = (0, -10 * math.cos(TILT), MID + 10 * math.sin(TILT)); ob.rotation_euler = (math.pi / 2 - TILT, 0, 0)

sc.render.engine = 'CYCLES'; sc.cycles.samples = args.samples; sc.cycles.use_denoising = True; sc.render.film_transparent = True
prefs = bpy.context.preferences.addons['cycles'].preferences
try:
    prefs.compute_device_type = 'METAL'; prefs.get_devices()
    for d in prefs.devices: d.use = True
    sc.cycles.device = 'GPU'
except TypeError: pass                                     # no graphics chip Blender can use: the processor does it
sc.render.resolution_x = args.width; sc.render.resolution_y = round(args.width * FRAME[1] / FRAME[0])
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .22
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'

for name, shown, hidden in (('back', back, front), ('front', front, back)):
    for o in shown: o.visible_camera = True
    for o in hidden: o.visible_camera = False
    sc.render.filepath = f'{args.folder}/{name}.png'; bpy.ops.render.render(write_still=True)

# where the near edge is lowest, from the top of the picture: the page needs it to place the phones
seen = lambda p: .5 - ((p[2] - MID) * math.cos(TILT) + p[1] * math.sin(TILT)) / FRAME[1]
print('near edge', round(max(seen(p) for p in lip(-1)[20:-20]), 3), 'far edge', round(min(seen(p) for p in lip(1)), 3), 'seam', round(seen(point(0, 0, -1)), 3))
