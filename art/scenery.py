"""Skies and distant scenery. Each layer is 2048 x 510 pixels and repeats sideways."""
import sys
from nature import *
PW, PH = 2048, 510

def layer(name, px_per_m, top, haze=None, strength=0.0, pitch=5, samples=40, **k):
    """top = height of the picture's upper edge. haze fades the land towards the sky's colour, more with height."""
    w, h = PW / px_per_m, PH / px_per_m; pitch = math.radians(pitch)
    def post(img):
        a = np.array(img).astype(float); rows = np.where((a[..., 3] > 250).all(1))[0]
        if haze:
            c = np.array([int(haze[i:i + 2], 16) for i in (1, 3, 5)]); first = np.where(a[..., 3].any(1))[0][0]; t = np.clip((np.arange(PH) - first) / max(1, PH - first), 0, 1)[:, None, None]; f = strength * (1.12 - .45 * t); a[..., :3] = a[..., :3] * (1 - f) + c * f
        if len(rows):  # Below the land, carry its last colours straight down.
            last = np.array([np.where(a[:, x, 3] > 250)[0].max() for x in range(PW)]); base = np.array([a[max(0, q - 14):q - 2, x, :3].mean(0) for x, q in enumerate(last)])
            base = base * 0 + np.percentile(base, 55, axis=0); hole = np.arange(PH)[:, None] > last[None] - 2; a[hole, :3] = np.broadcast_to(base[None], (PH, PW, 3))[hole]; a[rows[0]:, :, 3] = 255
        return Image.fromarray(a.clip(0, 255).astype(np.uint8))
    shoot(name, w, h, (w / 2, 0, (top - h / 2) / math.cos(pitch)), px_per_m, pitch=pitch, samples=samples, quality=82, post=post, **k)

def scatter(protos, spots, rng, w, size=(.75, 1.25), tilt=0.0):
    """Linked copies of plant models at (x, y, z), repeated past both ends."""
    for parts in protos:
        for o in parts: o.location.z -= 1e5
    for x, y, z in spots:
        parts = protos[rng.integers(len(protos))]; s = rng.uniform(*size); r = rng.uniform(0, 6.28); sq = rng.uniform(.9, 1.15)
        for off in (-w, 0, w):
            if -w * .04 < x + off < w * 1.04:
                for o in parts:
                    c = bpy.data.objects.new('copy', o.data); c.location = (x + off, y, z); c.scale = (s, s, s * sq); c.rotation_euler = (0, 0, r); bpy.context.scene.collection.objects.link(c)
def height_at(h, w, d, y0): return lambda x, y: h[(np.asarray(x) / w * h.shape[0]).astype(int) % h.shape[0], np.clip(((np.asarray(y) - y0) / d * h.shape[1]).astype(int), 0, h.shape[1] - 1)]

# ---------- sky ----------
def sky(name, stops, sun=None, extra=None):
    W, H = 1600, 800; y = np.linspace(0, 1, H)[:, None]; x = np.linspace(0, 1, W)[None]; P = np.array([p for p, _ in stops]); C = np.array([[int(c[i:i + 2], 16) for i in (1, 3, 5)] for _, c in stops], float)
    img = np.stack([np.interp(y[:, 0], P, C[:, i]) for i in range(3)], -1)[:, None].repeat(W, 1)
    if sun:
        sx, sy, c, r = sun; d = np.hypot((x - sx) * 2, y - sy); g = np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)], float); k = (.55 * np.exp(-d / r) + .45 * np.exp(-(d / (r * .35)) ** 1.3))[..., None].clip(0, 1); img = img * (1 - k) + g * k
    if extra: img = extra(img, x, y)
    img += np.random.default_rng(1).normal(0, .9, img.shape); os.makedirs(OUT, exist_ok=True); Image.fromarray(img.clip(0, 255).astype(np.uint8)).save(os.path.join(OUT, name + '.webp'), quality=88, method=6); print('made', name)
def cirrus(img, x, y):
    n = bands(1600, 800, 31, 14, 6, .7).T; from scipy.ndimage import gaussian_filter1d; n = gaussian_filter1d(n, 60, axis=1); n /= n.std(); k = np.clip(n * .3 + .1, 0, 1) ** 1.6 * np.exp(-((y - .2) / .2) ** 2) * .4; return img * (1 - k[..., None]) + 252 * k[..., None]
def country_sky(): sky('country-sky', [(0, '#3f78b4'), (.3, '#7eaad0'), (.55, '#bcd0d8'), (.72, '#e9d9ba'), (1, '#efcfa0')], (.72, .62, '#fff0cc', .28), cirrus)
def snow_sky(): sky('snow-sky', [(0, '#5a7ea8'), (.35, '#92aeca'), (.6, '#c3d0de'), (.75, '#ebe2df'), (1, '#f3dcc8')], (.28, .6, '#fff3e2', .3), cirrus)
def moon_sky():
    # Stars, and the Earth: a small path-traced globe with clouds.
    reset(sun=5, warm=False, night=True); bpy.context.scene.world.node_tree.nodes['Background'].inputs[1].default_value = .02
    m = Mat('earth', '#123a6b', .35); land_ = m.ramp(m.noise(1.35, 12, .62), (.5, 0.0), (.525, 1.0)); lat = m.math('ABSOLUTE', m.axis(2)); col = m.mix(land_, m.ramp(m.noise(2, 3), (.3, '#061c44'), (.7, '#0f3f7a')), m.ramp(m.math('ADD', m.noise(3, 8), m.math('MULTIPLY', lat, .25)), (.4, '#2f4a1c'), (.6, '#8a7444'), (.8, '#5d6a3a')))
    cl = m.ramp(m.noise(2.1, 12, .68, distort=1.1), (.5, 0.0), (.68, 1.0)); ice = m.ramp(lat, (.82, 0.0), (.9, 1.0)); m.set(Base_Color=m.mix(m.math('MAXIMUM', cl, ice), col, '#f4f6f8'), Roughness=m.math('MULTIPLY_ADD', m.math('MAXIMUM', land_, cl), .6, .3))
    v, f = icosphere(5); o = mesh('earth', v, f, m.m, True); o.rotation_euler = (.3, .4, .5); globe = shoot('earth-tmp', 2.3, 2.3, density=110, pitch=0, samples=64); os.remove(os.path.join(OUT, 'earth-tmp.webp'))
    def extra(img, x, y):
        rng = np.random.default_rng(2); H, W = img.shape[:2]
        for i in range(1500):
            b = rng.pareto(2.2) * 26 + 24; px, py = rng.integers(1, W - 1), rng.integers(1, H - 1); c = np.array([1, 1, 1]) + rng.normal(0, .09, 3); img[py, px] += min(255, b) * c
            if b > 95: img[py - 1:py + 2, px - 1:px + 2] += min(150, b) * .28 * c
        g = np.array(globe).astype(float); s = g.shape[0]; X, Y = int(W * .7), int(H * .13); yy, xx = np.mgrid[0:H, 0:W]; d = np.hypot(xx - X - s / 2, yy - Y - s / 2) - s / 2.3; img += (np.exp(-np.clip(d, 0, None) / 16) * 46)[..., None] * np.array([.35, .6, 1]); a = g[..., 3:] / 255; img[Y:Y + s, X:X + s] = img[Y:Y + s, X:X + s] * (1 - a) + g[..., :3] * a; return img
    sky('moon-sky', [(0, '#030306'), (1, '#0a0a10')], None, extra)

def clouds():
    """Cumulus: lumpy shapes filled with real scattering fog."""
    reset(sun=6, sky=.9, warm=False); s = bpy.context.scene; s.cycles.volume_bounces = 10; s.cycles.max_bounces = 12; s.cycles.volume_step_rate = 2; rng = np.random.default_rng(12); w = PW / 20
    m = bpy.data.materials.new('fog'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); v = t.nodes.new('ShaderNodeVolumePrincipled'); v.inputs['Density'].default_value = 1.1; v.inputs['Anisotropy'].default_value = .35; v.inputs['Color'].default_value = (1, 1, 1, 1); o = t.nodes.new('ShaderNodeOutputMaterial'); t.links.new(v.outputs[0], o.inputs['Volume'])
    for i in range(10):
        cx = (i + rng.uniform(.2, .8)) * w / 10; cz = rng.uniform(4, 21); l = rng.uniform(2.2, 5.2) * (.6 + cz / 30); balls = []
        for _ in range(int(16 + l * 6)):
            u = rng.normal(0, .42); u = max(-1, min(1, u)); r = l * .34 * (1.1 - abs(u)) * rng.uniform(.55, 1.1); balls.append(((u * l, rng.normal(0, l * .16), rng.uniform(.0, .55) * l * .5 * (1 - abs(u))), max(.25, r)))
        f = bumpy(bumpy(bumpy(lambda x, y, z, b=balls: np.maximum(melt(.25, *[ball(c, r) for c, r in b])(x, y, z), -z - .1 * l + .25 * np.sin(x * .8)), .9, .3, i), .4, .16, i + 50), .17, .09, i + 90)
        for off in (-w, 0, w):
            if -6 < cx + off < w + 6: solid('cloud', f, (-l * 1.5, -l * .8, -l * .35), (l * 1.5, l * .8, l * .95), m, l / 34, off=(cx + off, 0, cz))
    layer('clouds', 20, 25.5, None, pitch=0, samples=48)

# ---------- countryside ----------
def rocky(snowline=None, green=None):
    m = Mat('mountain', '#6d675e', .95); n4 = m.noise(.9, 9, .7); up = m.node('SeparateXYZ', 2, Vector=m.node('NewGeometry', 'Normal')); c = m.ramp(n4, (.3, '#3f3b36'), (.7, '#8d8578'))
    if green: c = m.mix(m.ramp(m.math('ADD', up, m.math('MULTIPLY', n4, .35)), (.72, 0.0), (.95, 1.0)), c, green)
    if snowline is not None: c = m.mix(m.ramp(m.math('ADD', m.math('MULTIPLY', up, 1.0), m.math('ADD', m.math('MULTIPLY', n4, .35), m.math('MULTIPLY', m.math('SUBTRACT', m.axis(2), snowline), .09))), (.8, 0.0), (.9, 1.0)), c, '#f3f6fb')
    m.set(Base_Color=c); return m.bump(n4, .6, .2).m
def mountains(name, seed, amp, snowline, green, haze, strength, first=3, top=12.2):
    reset(sun=5); w = PW / 30; nx, ny = 1500, 700; d = 32.0; y = np.linspace(0, 1, ny)[None]; h = bands(nx, ny, seed, first, 8, .5, True) * amp * np.sin(np.clip(y * 1.35, 0, 1) * 1.57) ** 1.2 - 1.0
    land('range', h, w, d, rocky(snowline, green), 0); layer(name, 30, top, haze, strength, pitch=4, samples=32)
def country_1(): mountains('country-1', 41, 3.7, None, '#66704a', '#a9bccb', .5)
def broadleaf(kinds, height, count, leaf): return [tree(60 + i, height, AUTUMN[k], count, leaf, bare=.24) for i, k in enumerate(kinds)]
def fields(cols):
    m = Mat('fields', '#8a8a45', .95); v = m.node('TexVoronoi', 1, p_feature='F1', Vector=m.node('VectorMath', p_operation='MULTIPLY', i0=m.pos(), i1=(1, .55, 0)), Scale=.021, Randomness=.85); g = m.node('SeparateXYZ', 0, Vector=v); c = m.ramp(g, *[(.1 + .8 * i / (len(cols) - 1), k) for i, k in enumerate(cols)])
    rows = m.node('TexWave', 1, Vector=m.node('VectorMath', p_operation='MULTIPLY', i0=m.pos(), i1=(1, .35, 0)), Scale=.35, Distortion=.6); c = m.mix(m.math('MULTIPLY', rows, .16), c, '#3f3a1c'); m.set(Base_Color=m.mix(m.math('MULTIPLY', m.noise(.06, 8, .7), .5), c, '#6a6a35')); return m.m
def windmill(x, y, z, s=1.0):
    o = [solid('tower', lambda a, b, c: np.maximum(length(a, b) - (3.2 - c * .1), np.abs(c - 7) - 7) * .95, (-3.5, -3.5, -.5), (3.5, 3.5, 14.5), plain('render', '#cfc4ad', .9, 0, .3, .8), .2), solid('cap', ball((0, 0, 14), (2.1, 2.4, 2)), (-2.4, -2.6, 12.5), (2.4, 2.6, 16.5), plain('cap', '#4a3a30', .8), .15)]
    arms = [rod((0, -2.9, 14), (12 * math.cos(a), -2.9, 14 + 12 * math.sin(a)), .22, .12) for a in np.arange(4) * 1.5708 + .45]; lat = [turn(box((6.8, -2.9, 14.75), (4.6, .06, .75), .02), a, about=(0, 0, 14)) for a in np.arange(4) * 1.5708 + .45]; o.append(solid('sails', join(*arms), (-13, -3.4, 1), (13, -2.4, 27), upright_dark(), .12)); o.append(solid('cloths', cut(join(*lat[:3]), *[]), (-13, -3.4, 1), (13, -2.4, 27), plain('canvas', '#b9ab8e', .9), .12))
    for q in o: q.location = (x, y, z); q.scale = (s,) * 3
def upright_dark(): return plain('beam', '#3a2e26', .9)
def country_2():
    reset(sun=5); w = PW / 4.2; d = 520.0; nx, ny = 1400, 700; y = np.linspace(0, 1, ny)[None]; h = bands(nx, ny, 52, 2, 5, .4) * 9 + np.sin(y * 1.57) * 34; land('fields', h, w, d, fields(['#8f8a3e', '#b79a55', '#6a7434', '#c7ad6b', '#7f6a3c', '#9a9448', '#5d6b30']), 0); at = height_at(h, w, d, 0); rng = np.random.default_rng(4)
    protos = broadleaf(('orange', 'gold', 'green', 'red', 'green'), 9, 1500, .55); spots = []
    for _ in range(26):  # Hedgerows and copses.
        x, y0, a = rng.uniform(0, w), rng.uniform(10, d * .97), rng.choice([rng.normal(0, .12), rng.normal(1.3, .2)]); l = rng.uniform(40, 130)
        for t in np.arange(0, l, 5.2): spots.append((x + math.cos(a) * t + rng.normal(0, .8), y0 + math.sin(a) * t))
    for _ in range(9):
        x, y0, r = rng.uniform(0, w), rng.uniform(60, d * .96), rng.uniform(12, 34); spots += [(x + rng.normal(0, r), y0 + rng.normal(0, r * .7)) for _ in range(int(r * 2.4))]
    spots = [(x % w, y, float(at(x % w, y)) - .4) for x, y in spots if 4 < y < d - 6]; scatter(protos, spots, rng, w, (.55, 1.1)); windmill(110, 420, float(at(110, 420)) - 1); windmill(372, 300, float(at(372, 300)) - 1, .9); layer('country-2', 4.2, 112, '#c3c6bb', .2, pitch=6)
def barn(x, y, z, a, red='#7a2a1e', s=1.0, snow=False):
    line = [(-5, 0), (5, 0), (5, 4.4), (0, 8), (-5, 4.4)]; body = lambda X, Y, Z: slab(line, 7.5, .05)(Y, X, Z); m = Mat('boards', red, .9); wv = m.node('TexWave', 1, Vector=m.pos(), Scale=.9); m.set(Base_Color=m.mix(m.noise(.5, 8, .7), m.mix(m.math('MULTIPLY', wv, .3), red, '#2a120d'), '#8d7a68')); roof = lambda X, Y, Z: np.maximum(np.abs(np.abs(Y) * .72 + Z - 8.15) - .16, np.maximum(np.abs(X) - 8, np.abs(Y) - 5.7))
    o = [solid('barn', body, (-8, -5.5, -.2), (8, 5.5, 8.3), m.m, .1), solid('base', box((0, 0, -1.6), (7.9, 7.4 * .67, 1.7), .1), (-8.2, -5.4, -3.4), (8.2, 5.4, .2), stone('#6b6257'), .12), solid('roof', roof, (-8.3, -6, 3.5), (8.3, 6, 8.8), snow_mat() if snow else plain('tin', '#6b625c', .5, .6, .6, .8), .09), solid('door', join(box((1.5, -5.08, 1.9), (1.8, .06, 1.9), .02), *[box((q, -5.08, 3), (.7, .06, .6), .02) for q in (-5, -2.4, 5.6)]), (-6, -5.2, 0), (6.5, -4.9, 4), plain('door', '#2a221d', .8) if not snow else glow('#ffb85a', 1.4), .08)]
    for q in o: q.location = (x, y, z); q.rotation_euler = (0, 0, a); q.scale = (s,) * 3
def grassy(cols, k=.25):
    m = Mat('meadow', cols[0], .95); m.set(Base_Color=m.ramp(m.math('ADD', m.math('MULTIPLY', m.noise(k, 8, .7), .7), m.math('MULTIPLY', m.noise(k * 14, 4, .7), .3)), *[(.32 + .36 * i / (len(cols) - 1), c) for i, c in enumerate(cols)])); return m.bump(m.noise(k * 14, 4, .7), .8, .2).m
def country_3():
    reset(sun=5); w = PW / 11; d = 120.0; nx, ny = 1200, 500; y = np.linspace(0, 1, ny)[None]; h = bands(nx, ny, 61, 2, 5, .4) * 2.6 + y * 13; land('wood', h, w, d, grassy(['#4f4a22', '#857a3a', '#a8954f']), 0); at = height_at(h, w, d, 0); rng = np.random.default_rng(7)
    protos = broadleaf(('orange', 'gold', 'red', 'orange', 'green', 'gold'), 9.5, 3600, .36); spots = [(rng.uniform(0, w), rng.uniform(62, 118)) for _ in range(270)] + [(rng.uniform(0, w), rng.uniform(20, 62)) for _ in range(34)]
    barns = [(30, 44, .15), (112, 50, -.2)]; spots = [(x, y0, float(at(x, y0)) - .3) for x, y0 in spots if all(abs(x - b[0]) > 13 or y0 > b[1] + 9 for b in barns)]; scatter(protos, spots, rng, w, (.7, 1.15))
    for x, y0, a in barns: barn(x, y0, float(at(x, y0)) - .5, a)
    layer('country-3', 11, 40, '#d9c7a2', .13, pitch=7)
def country_4():
    reset(sun=5); w = PW / 34; d = 54.0; nx, ny = 1200, 640; y = np.linspace(-30, 24, ny)[None].clip(0) / 24; h = bands(nx, ny, 71, 2, 5, .45) * .55 + y * 3.4; land('meadow', h, w, d, grassy(['#3f3f18', '#726c2e', '#9c8a45'], .8), -30); at = height_at(h, w, d, -30); rng = np.random.default_rng(9)
    n = 90000 if QUICK else 380000; x, y0 = rng.uniform(-1, w + 1, n), rng.uniform(-30, 24, n); P = np.stack([x, y0, at(x, y0) - .03], -1); blades('grass', P, rng, .5, .035, leaf_mat('g', *GRASS['dry'], scale=2), lean=.4); protos = []
    for i, k in enumerate(('green', 'green', 'orange')):
        r = np.random.default_rng(80 + i); pts = r.normal(0, 1, (2600, 3)) * [.75, .6, .5]; pts[:, 2] = np.abs(pts[:, 2]) + .1; protos.append([leaves('bush', pts, r, .085, leaf_mat('b', *AUTUMN[k])), tubes('twigs', [((0, 0, 0), p * .9, .02, .006) for p in pts[:50]], bark())])
    scatter(protos, [(a, b, float(at(a, b))) for a, b in zip(rng.uniform(0, w, 74), rng.uniform(13, 23.5, 74))], rng, w, (.7, 1.5)); layer('country-4', 34, 10.4, None, pitch=9)

# ---------- snow ----------
def snow_1(): mountains('snow-1', 47, 6.6, 1.5, None, '#b4c4da', .4, top=15)
def pines(h, n, dense, tiers): return [pine(90 + i, h, .62, tiers, dense) for i in range(n)]
def snow_2():
    reset(sun=3.4, sky=.8, warm=False); w = PW / 5; d = 420.0; nx, ny = 1200, 600; y = np.linspace(0, 1, ny)[None]; h = bands(nx, ny, 55, 2, 5, .42) * 9 + np.sin(y * 1.57) * 30; land('snow', h, w, d, snow_mat(), 0); at = height_at(h, w, d, 0); rng = np.random.default_rng(5); dens = bands(nx, ny, 56, 3, 4) + .12
    x, y0 = rng.uniform(0, w, 5200), rng.uniform(5, d - 4, 5200); k = dens[(x / w * nx).astype(int) % nx, (y0 / d * ny).astype(int)] > .32; scatter(pines(11, 3, .16, 8), [(a, b, float(at(a, b)) - .3) for a, b in zip(x[k][:1500], y0[k][:1500])], rng, w, (.6, 1.2)); layer('snow-2', 5, 94, '#c3d0e2', .32, pitch=6)
def snow_3():
    reset(sun=3.4, sky=.8, warm=False); w = PW / 13; d = 100.0; nx, ny = 1200, 450; y = np.linspace(0, 1, ny)[None]; h = bands(nx, ny, 62, 2, 5, .42) * 2.4 + y * 10; land('snow', h, w, d, snow_mat(), 0); at = height_at(h, w, d, 0); rng = np.random.default_rng(8); huts = [(36, 34, .2), (104, 42, -.25)]
    spots = [(rng.uniform(0, w), rng.uniform(48, 98)) for _ in range(230)] + [(rng.uniform(0, w), rng.uniform(14, 48)) for _ in range(34)]; scatter(pines(9.5, 4, .5, 12), [(a, b, float(at(a, b)) - .2) for a, b in spots if all(abs(a - q[0]) > 9 or b > q[1] + 8 for q in huts)], rng, w, (.6, 1.2))
    for x, y0, a in huts: barn(x, y0, float(at(x, y0)) - .4, a, '#5a3a26', .72, True)
    layer('snow-3', 13, 33, '#d3dbe8', .12, pitch=7)
def snow_4():
    reset(sun=3.4, sky=.8, warm=False); w = PW / 34; d = 54.0; nx, ny = 1500, 900; y = np.linspace(-30, 24, ny)[None].clip(0) / 24; b = bands(nx, ny, 72, 3, 6, .45); h = np.abs(b) * 1.0 + bands(nx, ny, 73, 60, 3) * .02 + y * 3.4; land('snow', h, w, d, snow_mat(), -30); at = height_at(h, w, d, -30); rng = np.random.default_rng(3)
    scatter([[rock('r', (0, 0, .1), (.8, .6, .5), stone('#646a76', 0, True), i, .035)] for i in range(4)], [(a, c, float(at(a, c)) - .1) for a, c in zip(rng.uniform(0, w, 44), rng.uniform(-28, 23, 44))], rng, w, (.4, 1.4)); layer('snow-4', 34, 9, None, pitch=9)

# ---------- moon ----------
def craters(h, w, d, rng, n, lo, hi, deep=.32):
    nx, ny = h.shape; X = np.arange(nx) * w / nx; Y = np.arange(ny) * d / ny
    for _ in range(n):
        cx, cy, r = rng.uniform(0, w), rng.uniform(0, d), lo * (hi / lo) ** (rng.random() ** 2.2); dx = np.abs(X - cx); dx = np.minimum(dx, w - dx); i, j = np.where(dx < r * 2.2)[0], np.where(np.abs(Y - cy) < r * 2.2)[0]
        if len(i) and len(j): q = np.hypot(dx[i][:, None], Y[j][None] - cy) / r; h[np.ix_(i, j)] += r * (np.where(q < 1, (q ** 2.2 - 1) * deep, 0) + np.where(q < 1, .13 * q ** 8, .13 * np.exp(-(q - 1) * 3.2)))
    return h
def lunar(name, seed, ppm, d, amp, rise, top, n, pitch, extra=None, dim=0.0, ridged=False, y0=0.0):
    reset(sun=6.5, warm=False, night=True); w = PW / ppm; nx, ny = 1700, 800; rng = np.random.default_rng(seed); y = np.linspace(0, 1, ny)[None]; h = bands(nx, ny, seed, 3, 7, .45, ridged) * amp * np.clip(y * 2.6 + .1, 0, 1) + rise * np.sin((y * d + y0).clip(0) / (d + y0) * 1.57); craters(h, w, d, rng, n, w / 260, w / 14)
    m = Mat('moon', '#77756f', .95); a = m.noise(6 / w * 8, 9, .65); m.set(Base_Color=m.ramp(a, (.3, '#55534f'), (.7, '#8f8c85'))); m.bump(m.noise(60 / w * 8, 6, .7), .5, w / 900); land('moon', h, w, d, m.m, y0); at = height_at(h, w, d, y0)
    if extra: extra(at, w, d, rng)
    layer(name, ppm, top, '#050507', dim, pitch=pitch)
def boulders(n, lo, hi, y0=0):
    def f(at, w, d, rng): scatter([[rock('r', (0, 0, .2), (.8, .7, .6), stone('#77756f'), i, .05)] for i in range(5)], [(a, b, float(at(a, b))) for a, b in zip(rng.uniform(0, w, n), rng.uniform(1, d - 1, n) + y0)], rng, w, (lo, hi))
    return f
def moon_1(): lunar('moon-1', 81, 30, 34, 4.2, 1.5, 10.5, 60, 4, dim=.35, ridged=True)
def moon_2(): lunar('moon-2', 82, 12, 110, 4.5, 11, 27, 220, 6, dim=.2)
def moon_3():
    def base(at, w, d, rng):
        boulders(90, .3, 1.6)(at, w, d, rng); shell_ = plain('module', '#b9bab8', .45, .1, .4, .8)
        for x in (32, 108):
            z = float(at(x, 40)) - .4; f = join(both(ball((0, 0, 0), 6), box((0, 0, 4), (9, 9, 4))), rod((5, 0, 1.6), (13, 0, 1.6), 1.5), both(ball((15.5, 0, 0), 3.6), box((15, 0, 4), (9, 9, 4))))
            for o in [solid('dome', f, (-6.5, -6.5, -.3), (19.5, 6.5, 6.5), shell_, .11), solid('lights', join(*[disc((q, -math.sqrt(36 - q * q - 4) - .02, 2), .5, .12, .05) for q in (-2.6, 0, 2.6)], disc((15.5, -3.1, 1.6), .4, .15, .05)), (-4, -6.5, 1), (17, -2.5, 3), glow('#ffc87a', 5), .07), solid('mast', join(rod((9, 0, 2), (9, 0, 9), .12), both(shell(ball((9, 0, 11), 2.0), .08), lambda X, Y, Z: (Z - 10.6) - .4 * (X - 9))), (6.5, -2.5, 1.5), (11.5, 2.5, 13), shell_, .08)]: o.location = (x, 40, z)
    lunar('moon-3', 83, 13, 95, 2.4, 9, 25.5, 260, 7, base, dim=.08)
def moon_4(): lunar('moon-4', 84, 34, 54, .55, 3.2, 9, 420, 9, boulders(200, .15, .8, -30), y0=-30)

# ---------- desert ----------
def desert_sky(): sky('desert-sky', [(0, '#2f7fae'), (.3, '#79b7c4'), (.52, '#c8d3bd'), (.68, '#f3d9a4'), (1, '#f2b877')], (.6, .5, '#fff4d2', .3), cirrus)
def sandstone(k):
    """Bands of rock by height, sand wherever it is flat."""
    m = Mat('strata', '#b06a3c', .95); v = m.node('VectorMath', p_operation='MULTIPLY', i0=m.pos(), i1=(.05 * k, .05 * k, 1.0 * k)); n = m.node('TexNoise', Vector=v, Scale=1.0, Detail=5, Roughness=.6); rough = m.noise(1.5 * k, 8, .7)
    c = m.ramp(n, (.28, '#6e341c'), (.42, '#a5532c'), (.52, '#c97a45'), (.6, '#8c4425'), (.74, '#d9a06a')); up = m.node('SeparateXYZ', 2, Vector=m.node('NewGeometry', 'Normal')); c = m.mix(m.ramp(m.math('ADD', up, m.math('MULTIPLY', rough, .2)), (.86, 0.0), (1.0, 1.0)), c, m.mix(rough, '#a86d3c', '#d7a56b')); m.set(Base_Color=c); return m.bump(rough, .7, .25 / k).m
def step(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mesas(name, seed, ppm, d, tall, rise, top, first, pitch, haze, strength):
    reset(sun=5.4); w = PW / ppm; nx, ny = 1900, 800; y = np.linspace(0, 1, ny)[None]; b = bands(nx, ny, seed, first, 3, .45); worn = bands(nx, ny, seed + 1, first * 8, 5, .6) * .1; q = b + worn
    h = (step(q, .28, .36) * .5 + step(q, .44, .5) * .32 + step(q, .62, .67) * .3) * tall * step(y, .22, .45) + (step(q, .05, .4) * .16 + bands(nx, ny, seed + 2, first * 2, 5, .5) * .03) * tall * step(y, .02, .16) + rise * np.sin(y * 1.57)
    land('mesas', h, w, d, sandstone(5.5 / tall), 0); layer(name, ppm, top, haze, strength, pitch=pitch, samples=32)
def desert_1(): mesas('desert-1', 131, 30, 34, 5.4, .6, 11.6, 3, 4, '#d9c3a4', .42)
def desert_2(): mesas('desert-2', 142, 12, 110, 9.5, 5, 34, 3, 6, '#e3bf92', .2)
def desert_3():
    reset(sun=5.4); w = PW / 13; d = 100.0; nx, ny = 1300, 500; y = np.linspace(0, 1, ny)[None]; h = bands(nx, ny, 163, 3, 3, .4, True) * 3.4 + bands(nx, ny, 164, 2, 4, .4) * 1.4 + y * 9; land('dunes', h, w, d, sand_mat(.16), 0); at = height_at(h, w, d, 0); rng = np.random.default_rng(17); shacks = [(40, 40, .2), (118, 46, -.3)]
    protos = [cactus_(7.0, i, .07) for i in range(4)]; spots = [(rng.uniform(0, w), rng.uniform(22, 97)) for _ in range(64)]; scatter(protos, [(a, b, float(at(a, b)) - .2) for a, b in spots if all(abs(a - q[0]) > 11 or b > q[1] + 9 for q in shacks)], rng, w, (.55, 1.2))
    scatter([[rock('r', (0, 0, .2), (1, .8, .7), stone('#a05c34'), i, .06)] for i in range(4)], [(a, b, float(at(a, b))) for a, b in zip(rng.uniform(0, w, 50), rng.uniform(8, 96, 50))], rng, w, (.4, 2.0))
    shrub = [leaves('scrub', rng.normal(0, 1, (900, 3)) * [.8, .7, .35] + [0, 0, .4], rng, .12, leaf_mat('scrub', '#5d5c30', '#8f8550', '#b9a872'), .3)]; scatter([shrub], [(a, b, float(at(a, b)) - .1) for a, b in zip(rng.uniform(0, w, 170), rng.uniform(6, 97, 170))], rng, w, (.6, 1.5))
    for x, y0, a in shacks: barn(x, y0, float(at(x, y0)) - .5, a, '#8d8069', .75)
    layer('desert-3', 13, 32, '#ecc793', .1, pitch=7)
def desert_4():
    reset(sun=5.4); w = PW / 34; d = 54.0; nx, ny = 1500, 900; y = np.linspace(-30, 24, ny)[None].clip(0) / 24; h = np.abs(bands(nx, ny, 172, 3, 4, .45)) * .9 * step(np.linspace(-30, 24, ny)[None], -30, -26) + y * 3.2; land('sand', h, w, d, sand_mat(.9), -30); at = height_at(h, w, d, -30); rng = np.random.default_rng(13)
    scatter([[rock('r', (0, 0, .1), (.8, .6, .5), stone('#a05c34'), i, .035)] for i in range(4)], [(a, c, float(at(a, c)) - .1) for a, c in zip(rng.uniform(0, w, 40), rng.uniform(-28, 23, 40))], rng, w, (.3, 1.2)); protos = []
    for i in range(3): r = np.random.default_rng(180 + i); pts = r.normal(0, 1, (1500, 3)) * [.5, .45, .3]; pts[:, 2] = np.abs(pts[:, 2]) + .06; protos.append([leaves('scrub', pts, r, .06, leaf_mat('s', '#5d5c30', '#8f8550', '#b9a872'), .3), tubes('twigs', [((0, 0, 0), p * .95, .014, .004) for p in pts[:60]], bark('#7a6448'))])
    scatter(protos, [(a, c, float(at(a, c)) - .03) for a, c in zip(rng.uniform(0, w, 80), rng.uniform(-26, 23, 80))], rng, w, (.5, 1.4)); scatter([cactus_(2.6, i, .025) for i in range(3)], [(a, c, float(at(a, c)) - .1) for a, c in zip(rng.uniform(0, w, 9), rng.uniform(12, 23, 9))], rng, w, (.6, 1.15)); layer('desert-4', 34, 9.4, None, pitch=9)

# ---------- volcano ----------
def volcano_sky():
    def smoke(img, x, y):
        n = bands(1600, 800, 91, 4, 7, .6).T; from scipy.ndimage import gaussian_filter1d; n = gaussian_filter1d(n, 12, axis=1); n /= n.std(); k = np.clip(.5 + n * .33, 0, 1) * np.exp(-((y - .08) / .2) ** 2); under = np.clip((y - .02) / .3, 0, 1) * np.clip(n * .5 + .2, 0, 1) * np.exp(-((y - .24) / .1) ** 2)
        img = img * (1 - .72 * k[..., None]) + np.array([24., 17, 20]) * .72 * k[..., None]; return img + under[..., None] * np.array([120., 38, 8])
    sky('volcano-sky', [(0, '#1d1519'), (.14, '#4a2626'), (.27, '#9a3d22'), (.4, '#e0742c'), (1, '#f0a24a')], (.4, .36, '#ffc868', .3), smoke)
HOT = dict(sun=3.4, sky=.45)
def volcano_1():
    reset(**HOT); w = PW / 30; nx, ny = 1700, 800; d = 34.0; y = np.linspace(0, 1, ny)[None]; X, Y = np.meshgrid(np.arange(nx) * w / nx, np.arange(ny) * d / ny, indexing='ij'); h = bands(nx, ny, 191, 4, 7, .5, True) * 2.4 * np.sin(np.clip(y * 1.35, 0, 1) * 1.57) - .8; cones = [(26, 22, 9.0, 8.6), (55, 20, 6.5, 6.4)]
    m = Mat('cone', ASH, .95); grit = m.noise(1.2, 9, .7); lit = None
    for cx, cy, r, t in cones:
        q = np.hypot(X - cx, Y - cy); gul = 1 + .12 * np.sin(np.arctan2(Y - cy, X - cx) * 9 + np.sin(q) * .5); c = t * np.clip(1 - q / (r * gul), 0, 1) ** 1.35; c = np.where(q < r * .13, c.max() * .8 - .2, np.minimum(c, c.max() * .84)); h = np.maximum(h, c + h * .12)
        dx, dy = m.math('SUBTRACT', m.axis(0), cx), m.math('SUBTRACT', m.axis(1), cy); a = m.math('ARCTAN2', dy, dx); q_ = m.math('SQRT', m.math('ADD', m.math('MULTIPLY', dx, dx), m.math('MULTIPLY', dy, dy))); n = m.node('TexNoise', Vector=m.node('CombineXYZ', X=m.math('MULTIPLY', a, 2.6), Y=m.math('MULTIPLY', q_, .22), Z=float(cx)), Scale=1.0, Detail=4, Roughness=.55)
        k = m.math('MULTIPLY', m.ramp(m.math('ABSOLUTE', m.math('SUBTRACT', n, .5)), (0.0, 1.0), (.035, 0.0)), m.ramp(m.math('DIVIDE', q_, r), (.1, 1.0), (.75, 0.0))); k = m.math('MAXIMUM', k, m.math('LESS_THAN', q_, r * .125)); lit = k if lit is None else m.math('MAXIMUM', lit, k)
    m.set(Base_Color=m.ramp(grit, (.3, '#1d1718'), (.55, '#40322f'), (.75, '#6b524a')), Emission_Color=m.ramp(lit, (0.0, '#a01800'), (.45, '#ff5200'), (1.0, '#ffb000')), Emission_Strength=m.math('MULTIPLY', lit, 3.6)); m.bump(grit, .7, .2); land('range', h, w, d, m.m, 0); layer('volcano-1', 30, 12.4, '#a4482a', .32, pitch=4, samples=32)
def volcano_2():
    reset(**HOT); w = PW / 12; d = 110.0; nx, ny = 1700, 800; y = np.linspace(0, 1, ny)[None]; h = bands(nx, ny, 192, 4, 7, .5, True) * 6 * np.clip(y * 2 + .15, 0, 1) + 5 * np.sin(y * 1.57); land('ridges', h, w, d, lava_mat(.07, .016, 7, '#3a2d2c'), 0); layer('volcano-2', 12, 30, '#8f3f26', .22, pitch=6, samples=32)
def volcano_3():
    """Black shore, lakes of lava, and the remains of a wood."""
    reset(**HOT); w = PW / 13; d = 100.0; nx, ny = 1400, 560; y = np.linspace(0, 1, ny)[None]; slope = y * 9; b = bands(nx, ny, 193, 3, 6, .5) * 3.0; b = np.maximum(b, -.75) * step(y, 0, .08) + .5 * (1 - step(y, 0, .08)); h = b + slope; land('shore', h, w, d, lava_mat(.16, .012, 6, '#352b2a'), 0); at = height_at(h, w, d, 0); low = height_at(b, w, d, 0); rng = np.random.default_rng(23)
    m = Mat('lake', '#3a0c04', .5); n = m.noise(.35, 7, .6, distort=1.2); m.set(Emission_Color=m.ramp(n, (.36, '#5a0a00'), (.5, '#ff5c00'), (.66, '#ffb83c')), Emission_Strength=m.math('MULTIPLY_ADD', n, 3.2, -.6)); lake = np.broadcast_to(slope - .62 - 6 * (1 - step(y, .01, .06)), (nx, ny)); land('lake', np.array(lake), w, d, m.m, 0)
    dry = lambda n, lo, hi: [(a, c, float(at(a, c)) - .15) for a, c in zip(rng.uniform(0, w, n), rng.uniform(lo, hi, n)) if low(a, c) > -.3]
    scatter([burnt(200 + i, 8.5) for i in range(4)], dry(150, 24, 98), rng, w, (.6, 1.25)); scatter([[rock('r', (0, 0, .5), (1.1, .9, 1.5), lava_mat(.9, .02, 7), i, .07)] for i in range(5)], dry(90, 8, 96), rng, w, (.5, 2.2)); layer('volcano-3', 13, 31, '#b5532b', .1, pitch=7)
def volcano_4():
    reset(**HOT); w = PW / 34; d = 54.0; nx, ny = 1500, 900; y = np.linspace(-30, 24, ny)[None].clip(0) / 24; h = bands(nx, ny, 194, 4, 7, .55, True) * step(np.linspace(-30, 24, ny)[None], -30, -25) + y * 3.1; land('crust', h, w, d, lava_mat(.4, .014, 6), -30); at = height_at(h, w, d, -30); rng = np.random.default_rng(29)
    scatter([[rock('r', (0, 0, .1), (.8, .6, .6), stone('#40383a'), i, .035)] for i in range(4)], [(a, c, float(at(a, c)) - .1) for a, c in zip(rng.uniform(0, w, 90), rng.uniform(-28, 23, 90))], rng, w, (.3, 1.5)); scatter([burnt(210 + i, 3.2) for i in range(3)], [(a, c, float(at(a, c)) - .1) for a, c in zip(rng.uniform(0, w, 20), rng.uniform(8, 23, 20))], rng, w, (.6, 1.2)); layer('volcano-4', 34, 9.4, None, pitch=9)

if __name__ == '__main__':
    for n in sys.argv[1:] or ['clouds'] + [f'{t}_{i}' for t in ('country', 'snow', 'moon', 'desert', 'volcano') for i in ('sky', 1, 2, 3, 4)]: globals()[n.replace('-', '_')]()
