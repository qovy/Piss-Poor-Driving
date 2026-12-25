"""Modelling and rendering helpers for the game's pictures.

Everything is modelled in code as signed distance fields, turned into meshes and
path traced with Blender's Python package (`pip install bpy scikit-image pillow`).
Only the finished pictures ship with the game.

Axes: X right, Y away from the camera, Z up, in metres. The camera looks along +Y,
tilted down by PITCH, without perspective, to match the game's side view.
"""
import tempfile, math, os
import bpy, numpy as np
from PIL import Image
from skimage.measure import marching_cubes

PITCH = math.radians(8)
BIG = bool(os.environ.get('BIG'))  # Large car parts for the garage picture, kept out of the game's folder.
DENSITY = 230 if BIG else 100  # Pixels per metre in the finished sprites.
BIG_OUT = os.path.join(tempfile.gettempdir(), 'ppd-big')
OUT = BIG_OUT if os.environ.get('BIG') else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'art')
QUICK = os.environ.get('QUICK') == '1'

# ---------- signed distance fields: functions of open X, Y, Z grids ----------
def length(*a): return np.sqrt(sum(v * v for v in a))
def box(c, h, r=0.02):
    def f(x, y, z):
        q = [np.abs(v - o) - (s - r) for v, o, s in zip((x, y, z), c, h)]
        m = np.maximum(np.maximum(q[0], q[1]), q[2])
        return length(*[np.maximum(v, 0) for v in q]) + np.minimum(m, 0) - r
    return f
def ball(c, r):
    r = (r,) * 3 if np.isscalar(r) else r
    def f(x, y, z):
        p = [(v - o) / s for v, o, s in zip((x, y, z), c, r)]
        k = length(*p)
        return (k - 1) * min(r)
    return f
def rod(a, b, r, r2=None):
    a, b = np.array(a, float), np.array(b, float); d = b - a; r2 = r if r2 is None else r2
    def f(x, y, z):
        p = (x - a[0], y - a[1], z - a[2])
        t = np.clip(sum(v * w for v, w in zip(p, d)) / max(1e-9, d @ d), 0, 1)
        return length(*[v - w * t for v, w in zip(p, d)]) - (r + (r2 - r) * t)
    return f
def path(points, r): return join(*[rod(a, b, r) for a, b in zip(points, points[1:])])
def disc(c, radius, half, r=0.02, axis=1):
    def f(x, y, z):
        p = [x - c[0], y - c[1], z - c[2]]; w = p.pop(axis)
        a, b = length(*p) - radius + r, np.abs(w) - half + r
        return length(np.maximum(a, 0), np.maximum(b, 0)) + np.minimum(np.maximum(a, b), 0) - r
    return f
def ring(c, radius, r, axis=1, squash=1):
    def f(x, y, z):
        p = [x - c[0], y - c[1], z - c[2]]; w = p.pop(axis)
        return length(length(*p) - radius, w / squash) - r
    return f
def smooth_outline(pts, n=10, tension=0.5):
    """Closed Catmull-Rom curve. A point given as (x, z, 1) stays a sharp corner."""
    out = []; k = len(pts)
    for i in range(k):
        p0, p1, p2, p3 = (np.array(pts[(i + o) % k][:2], float) for o in (-1, 0, 1, 2))
        m1 = (p2 - p0) * tension if len(pts[i]) < 3 else (p2 - p1) * tension
        m2 = (p3 - p1) * tension if len(pts[(i + 1) % k]) < 3 else (p2 - p1) * tension
        for t in np.linspace(0, 1, n, endpoint=False):
            out.append((2*t**3 - 3*t**2 + 1) * p1 + (t**3 - 2*t**2 + t) * m1 + (3*t**2 - 2*t**3) * p2 + (t**3 - t**2) * m2)
    return np.array(out)
def poly2(points):
    """2D distance to a polygon in the X-Z plane."""
    P = np.asarray(points, float)
    def f(x, z):
        x, z = np.broadcast_arrays(x, z); best = np.full(x.shape, 1e9, np.float32); inside = np.zeros(x.shape, bool)
        for a, b in zip(P, np.roll(P, -1, 0)):
            e = b - a; w0, w1 = x - a[0], z - a[1]
            t = np.clip((w0 * e[0] + w1 * e[1]) / max(1e-12, e @ e), 0, 1)
            best = np.minimum(best, (w0 - e[0] * t) ** 2 + (w1 - e[1] * t) ** 2)
            c = ((a[1] <= z) != (b[1] <= z)) & (x < (b[0] - a[0]) * (z - a[1]) / ((b[1] - a[1]) or 1e-12) + a[0])
            inside ^= c
        return np.where(inside, -np.sqrt(best), np.sqrt(best))
    return f
def slab(points, half, r=0.05, y=0.0, taper=None):
    """An outline in X-Z given thickness along Y with rounded edges."""
    g = poly2(points)
    def f(X, Y, Z):
        d = g(X, Z); h = half if taper is None else half * taper(X)
        a, b = d + r, np.abs(Y - y) - h + r
        return length(np.maximum(a, 0), np.maximum(b, 0)) + np.minimum(np.maximum(a, b), 0) - r
    return f
def join(*fs):
    def f(*p):
        d = fs[0](*p)
        for g in fs[1:]: d = np.minimum(d, g(*p))
        return d
    return f
def melt(k, *fs):
    def f(*p):
        d = fs[0](*p)
        for g in fs[1:]:
            e = g(*p); h = np.clip(0.5 + 0.5 * (e - d) / k, 0, 1); d = e + (d - e) * h - k * h * (1 - h)
        return d
    return f
def cut(a, *bs, k=0.0):
    def f(*p):
        d = a(*p)
        for b in bs:
            e = -b(*p)
            if k: h = np.clip(0.5 - 0.5 * (d - e) / k, 0, 1); d = d + (e - d) * h + k * h * (1 - h)
            else: d = np.maximum(d, e)
        return d
    return f
def both(*fs): return lambda *p: -join(*[(lambda g: lambda *q: -g(*q))(g) for g in fs])(*p)
def shell(a, t): return lambda *p: np.abs(a(*p)) - t
def move(a, o): return lambda x, y, z: a(x - o[0], y - o[1], z - o[2])
def turn(a, angle, axis=1, about=(0, 0, 0)):
    """Rotates, seen from the camera, anticlockwise for axis 1."""
    c, s = math.cos(angle), math.sin(angle); i, j = {0: (1, 2), 1: (0, 2), 2: (0, 1)}[axis]
    def f(*p):
        p = [v - o for v, o in zip(p, about)]; u, v = p[i], p[j]
        p[i], p[j] = u * c + v * s, v * c - u * s
        return a(*[v + o for v, o in zip(p, about)])
    return f
def bumpy(a, size, amp, seed=0):
    rng = np.random.default_rng(seed); W = rng.normal(size=(10, 3)) / size; P = rng.uniform(0, 6.28, 10)
    return lambda x, y, z: a(x, y, z) + amp * sum(np.sin(x * w[0] + y * w[1] + z * w[2] + q) for w, q in zip(W, P)) / 4

# ---------- meshes ----------
def solid(name, f, lo, hi, mat, voxel=0.01, zones=None, off=(0, 0, 0)):
    """Meshes a distance field. zones(x, y, z) picks a material number per face."""
    if QUICK: voxel *= 1.5
    ax = [np.arange(a - 2 * voxel, b + 2 * voxel, voxel, dtype=np.float32) for a, b in zip(lo, hi)]
    g = np.meshgrid(*ax, indexing='ij', sparse=True)
    vol = np.broadcast_to(f(*g), tuple(len(a) for a in ax)).astype(np.float32).copy()
    for i in range(3):
        s = [slice(None)] * 3
        for e in (0, -1): s[i] = e; vol[tuple(s)] = np.maximum(vol[tuple(s)], voxel)
    v, t, _, _ = marching_cubes(vol, 0.0, spacing=(voxel,) * 3)
    v += [a[0] for a in ax]; v += np.array(off)
    return mesh(name, v, t, mat, smooth=True, pick=None if zones is None else zones(*(v[t].mean(1).T)))
def mesh(name, v, f, mat, smooth=False, pick=None):
    me = bpy.data.meshes.new(name); v = np.asarray(v, np.float32); f = np.asarray(f, np.int32); k = f.shape[1]
    me.vertices.add(len(v)); me.vertices.foreach_set('co', v.ravel())
    me.loops.add(f.size); me.loops.foreach_set('vertex_index', f.ravel())
    me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(0, f.size, k, dtype=np.int32))
    for m in (mat if isinstance(mat, (list, tuple)) else [mat]): me.materials.append(m)
    if pick is not None: me.polygons.foreach_set('material_index', np.asarray(pick, np.int32))
    me.update(calc_edges=True); me.validate()
    if smooth: me.shade_smooth()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    return o
def text(body, size, loc, mat, depth=0.004, width=None, squash=1):
    c = bpy.data.curves.new('text', 'FONT'); c.body = body; c.size = size; c.align_x = c.align_y = 'CENTER'; c.extrude = depth; c.offset = size * 0.022
    c.materials.append(mat); o = bpy.data.objects.new('text', c); bpy.context.scene.collection.objects.link(o)
    o.rotation_euler = (math.pi / 2, 0, 0); o.location = loc; bpy.context.view_layer.update()
    if width and o.dimensions.x > width: o.scale.x = width / o.dimensions.x
    return o

# ---------- materials ----------
def linear(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c) + (1,)
class Mat:
    """Thin wrapper to build node materials in a few words."""
    def __init__(self, name, colour='#808080', rough=0.5, metal=0.0, **more):
        self.m = bpy.data.materials.new(name); self.m.use_nodes = True; self.t = self.m.node_tree
        self.b = self.t.nodes['Principled BSDF']
        self.set(**{'Base Color': linear(colour) if isinstance(colour, str) else colour, 'Roughness': rough, 'Metallic': metal}, **more)
    def set(self, **kw):
        for k, v in kw.items(): self.link(v, self.b.inputs[k.replace('_', ' ')])
        return self
    def link(self, v, socket):
        if isinstance(v, bpy.types.NodeSocket): self.t.links.new(v, socket)
        elif isinstance(v, str): socket.default_value = linear(v)
        else: socket.default_value = v
    def node(self, kind, out=0, **inputs):
        n = self.t.nodes.new('ShaderNode' + kind)
        for k, v in inputs.items():
            if k.startswith('p_'): setattr(n, k[2:], v)
        for k, v in inputs.items():
            if not k.startswith('p_'): self.link(v, n.inputs[int(k[1:]) if k[1:].isdigit() and k[0] == 'i' else k.replace('_', ' ')])
        return n.outputs[out]
    def math(self, op, a, b=0.0, c=0.0): return self.node('Math', p_operation=op, i0=a, i1=b, i2=c)
    def pos(self): return self.node('NewGeometry', 'Position')
    def axis(self, i): return self.node('SeparateXYZ', i, Vector=self.pos())
    def noise(self, scale, detail=5, rough=0.6, at=None, distort=0.0):
        return self.node('TexNoise', Vector=at or self.pos(), Scale=scale, Detail=detail, Roughness=rough, Distortion=distort)
    def ramp(self, v, *stops):
        n = self.t.nodes.new('ShaderNodeValToRGB'); e = n.color_ramp.elements
        while len(e) < len(stops): e.new(0.5)
        for s, (p, c) in zip(e, stops): s.position = p; s.color = linear(c) if isinstance(c, str) else (c, c, c, 1)
        self.t.links.new(v, n.inputs[0]); return n.outputs[0]
    def mix(self, k, a, b, mode='MIX'):
        n = self.t.nodes.new('ShaderNodeMix'); n.data_type = 'RGBA'; n.blend_type = mode
        self.link(k, n.inputs[0]); self.link(a, n.inputs[6]); self.link(b, n.inputs[7]); return n.outputs[2]
    def bump(self, h, strength=0.3, distance=0.01):
        self.link(self.node('Bump', Height=h, Strength=strength, Distance=distance), self.b.inputs['Normal']); return self
def paint(name, colour, rust=0.45, mud=0.5, floor=-0.35, metal=0.0):
    """Old car paint: clear coat, sun fade, rust creeping up and road dirt."""
    m = Mat(name, colour, 0.35, metal, Coat_Weight=0.8, Coat_Roughness=0.06)
    up = m.node('MapRange', Value=m.node('SeparateXYZ', 2, Vector=m.node('NewGeometry', 'Normal')), From_Min=.4, From_Max=.95, To_Min=1.0, To_Max=.15)  # Less glare on top.
    base = m.mix(m.ramp(m.noise(3.0, 3), (0.35, 0.0), (0.75, 0.5)), colour, '#d8d8cc'); base = m.mix(0.35, colour, base)
    low = m.node('MapRange', Value=m.axis(2), From_Min=floor, From_Max=floor + 0.75, To_Min=1.0, To_Max=0.0)
    r = m.ramp(m.math('ADD', m.noise(6.5, 9, 0.72), m.math('MULTIPLY', low, 0.17)), (0.79 - rust * 0.25, 0.0), (0.815 - rust * 0.25, 1.0))
    rusty = m.mix(m.noise(40, 6), '#3a1a0e', '#a2511f')
    d = m.math('MULTIPLY', m.ramp(m.math('ADD', m.noise(11, 8, 0.7), m.math('MULTIPLY', low, 0.42)), (0.62, 0.0), (0.92, 1.0)), mud)
    m.set(Base_Color=m.mix(d, m.mix(r, base, rusty), '#6d5842'), Roughness=m.math('MAXIMUM', m.math('MULTIPLY', r, 0.9), m.math('MULTIPLY_ADD', d, 0.7, 0.32)),
          Coat_Weight=m.math('MULTIPLY', m.math('SUBTRACT', 0.8, m.math('MAXIMUM', r, d)), up), Specular_IOR_Level=m.math('MULTIPLY', up, .5))
    return m.bump(m.math('ADD', m.math('MULTIPLY', r, m.noise(70, 4)), m.math('MULTIPLY', m.noise(1.8, 2), 1.2)), 0.35, 0.012).m
def plain(name, colour, rough=0.5, metal=0.0, wear=0.25, scale=14, **more):
    """A material with uneven colour and shine, as nothing real is uniform."""
    m = Mat(name, colour, rough, metal, **more); n = m.noise(scale, 7, 0.65)
    dark = tuple(v * 0.45 for v in linear(colour)[:3]) + (1,)
    m.set(Base_Color=m.mix(m.math('MULTIPLY', m.ramp(n, (0.4, 0.0), (0.75, 1.0)), wear * 2), colour, dark), Roughness=m.math('ADD', rough - 0.1, m.math('MULTIPLY', n, 0.2)))
    return m.bump(n, 0.15, 0.006).m
chrome = lambda: plain('chrome', '#d8dadc', 0.16, 1.0, 0.15)
steel = lambda c='#8a8d92': plain('steel', c, 0.38, 1.0, 0.4)
rubber = lambda: plain('rubber', '#1d1c1e', 0.75, 0, 0.2, 30)
glass = lambda: Mat('glass', '#dfeef0', 0.03, 0, Transmission_Weight=0.92, IOR=1.2, Alpha=0.45).m
glow = lambda c, s=2.0: Mat('glow', c, 0.2, 0, Emission_Color=linear(c), Emission_Strength=s, Coat_Weight=1.0).m
def leather(c='#6b3d22'): return plain('leather', c, 0.45, 0, 0.35, 22)

# ---------- scene and rendering ----------
def reset(sun=4.2, sky=1.0, warm=True, night=False):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.use_denoising = True
    s.cycles.samples = 24 if QUICK else 96; s.cycles.max_bounces = 6; s.cycles.transparent_max_bounces = 24
    s.render.film_transparent = True; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'
    s.view_settings.view_transform = 'AgX'; s.view_settings.look = 'AgX - Medium High Contrast'
    w = bpy.data.worlds.new('sky'); s.world = w; w.use_nodes = True; t = w.node_tree; bg = t.nodes['Background']
    if night: bg.inputs[0].default_value = (0.05, 0.055, 0.08, 1); bg.inputs[1].default_value = sky
    else:
        # Bright sky above, dim warm ground below, soft horizon: gives paint something to reflect.
        co = t.nodes.new('ShaderNodeTexCoord'); sep = t.nodes.new('ShaderNodeSeparateXYZ'); r = t.nodes.new('ShaderNodeValToRGB')
        mr = t.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = -1
        t.links.new(co.outputs['Generated'], sep.inputs[0]); t.links.new(sep.outputs[2], mr.inputs[0]); t.links.new(mr.outputs[0], r.inputs[0]); t.links.new(r.outputs[0], bg.inputs[0])
        e = r.color_ramp.elements; stops = [(0.0, '#4a3c2e'), (0.485, '#6e5b45'), (0.505, '#fff1dc'), (0.6, '#cfe2f2'), (1.0, '#6f9fd0')]
        while len(e) < len(stops): e.new(0.5)
        for k, (p, c) in zip(e, stops): k.position = p; k.color = linear(c)
        bg.inputs[1].default_value = sky
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = sun; l.angle = math.radians(0.6 if night else 2.5); l.color = (1, 0.93, 0.82) if warm else (1, 0.98, 0.96)
    o = bpy.data.objects.new('sun', l); s.collection.objects.link(o); o.rotation_euler = (math.radians(48), 0, math.radians(-38))
    return s
def shoot(name, w, h, at=(0, 0, 0), density=DENSITY, clip=None, pitch=PITCH, samples=None, folder=OUT, quality=86, post=None, lossless=False):
    """Renders w x h metres around a point. clip=(near, far) in Y limits what the camera sees."""
    s = bpy.context.scene; cam = bpy.data.objects.get('cam')
    if not cam: cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); s.collection.objects.link(cam); s.camera = cam
    d = 60.0; cam.data.type = 'ORTHO'; cam.data.ortho_scale = max(w, h); cam.data.sensor_fit = 'AUTO'
    cam.location = (at[0], at[1] - d * math.cos(pitch), at[2] + d * math.sin(pitch)); cam.rotation_euler = (math.pi / 2 - pitch, 0, 0)
    near, far = clip or (-59, 200); cam.data.clip_start = d + (near - at[1]) * math.cos(pitch); cam.data.clip_end = d + (far - at[1]) * math.cos(pitch) if clip else 2000
    s.render.resolution_x, s.render.resolution_y = round(w * density), round(h * density)
    if samples: s.cycles.samples = samples if not QUICK else max(8, samples // 4)
    os.makedirs(folder, exist_ok=True); tmp = os.path.join(bpy.app.tempdir, 'shot.png'); s.render.filepath = tmp; bpy.ops.render.render(write_still=True)
    img = Image.open(tmp).convert('RGBA')
    if post: img = post(img)
    img.save(os.path.join(folder, name + '.webp'), quality=quality, method=6, lossless=lossless); print('made', name, img.size, os.path.getsize(os.path.join(folder, name + '.webp')) // 1024, 'KB')
    return img

PAINTS = {'skin': (1, 0, 0, 1), 'hair': (0, 1, 0, 1), 'cloth': (0, 0, 1, 1)}  # What the player may recolour, by the start of a material's name.
def shoot_mask(name, w, h, density=DENSITY):
    """Call after shoot: the same view with skin red, hair green, cloth blue and the rest black."""
    s = bpy.context.scene
    for m in bpy.data.materials:
        m.node_tree.nodes.clear(); e = m.node_tree.nodes.new('ShaderNodeEmission'); o = m.node_tree.nodes.new('ShaderNodeOutputMaterial'); m.node_tree.links.new(e.outputs[0], o.inputs[0])
        e.inputs[0].default_value = next((c for k, c in PAINTS.items() if m.name.startswith(k)), (0, 0, 0, 1))
    s.view_settings.view_transform = 'Standard'; s.view_settings.look = 'None'; s.cycles.use_denoising = False
    shoot(name + '-mask', w, h, density=density, samples=32, quality=80, post=lambda i: Image.alpha_composite(Image.new('RGBA', i.size, (0, 0, 0, 255)), i).convert('RGB'))
