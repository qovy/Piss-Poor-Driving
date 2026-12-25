"""Plants, rocks and land made from seeded random numbers."""
from kit import *

# ---------- land ----------
def bands(nx, ny, seed, first, count, gain=.5, ridged=False):
    """Layered noise that repeats in both directions. first = waves across X in the largest layer."""
    rng = np.random.default_rng(seed); out = np.zeros((nx, ny)); amp = 1.0; prev = 1.0
    fx, fy = np.fft.fftfreq(nx, 1 / nx)[:, None], np.fft.fftfreq(ny, 1 / ny)[None] * (nx / ny)
    f = np.hypot(fx, fy)
    for o in range(count):
        c = first * 2 ** o
        n = np.fft.ifft2(np.fft.fft2(rng.normal(size=(nx, ny))) * np.exp(-((f - c) / (c * .35)) ** 2)).real; n /= n.std() * 2.2
        if ridged: n = (1 - np.abs(n)).clip(0) ** 2; out += amp * n * prev; prev = np.clip(n * 1.6, 0, 1)
        else: out += amp * n
        amp *= gain
    return out
def land(name, h, w, d, mat, y0=0.0, repeat=1, z=0.0):
    """A height map as ground: w metres across X (repeating), d deep from y0."""
    nx, ny = h.shape; k = np.arange(-nx * repeat // 4, nx + nx * repeat // 4 + 1)
    H = h[k % nx]; X, Y = np.meshgrid(k * w / nx, y0 + np.arange(ny) * d / ny, indexing='ij')
    v = np.stack([X, Y, H + z], -1).reshape(-1, 3); a, b = X.shape; i = np.arange(a * b).reshape(a, b)
    return mesh(name, v, np.stack([i[:-1, :-1], i[1:, :-1], i[1:, 1:], i[:-1, 1:]], -1).reshape(-1, 4), mat, smooth=True)
def looped(m, w):
    """Shader coordinates that repeat every w metres along X, for use with 4D noise."""
    a = m.math('MULTIPLY', m.axis(0), 6.28319 / w); r = w / 6.28319
    v = m.node('CombineXYZ', X=m.math('MULTIPLY', m.math('SINE', a), r), Y=m.math('MULTIPLY', m.math('COSINE', a), r), Z=m.axis(1))
    return lambda scale, detail=6, rough=.6: m.node('TexNoise', p_noise_dimensions='4D', Vector=v, W=m.axis(2), Scale=scale, Detail=detail, Roughness=rough)

# ---------- plants ----------
def blades(name, roots, rng, height, width, mat, lean=.5, bend=.6, segs=3, up=(0, 0, 1)):
    """Grass: curved tapering strips growing from the given points."""
    n = len(roots); roots = np.asarray(roots, float); h = height * rng.uniform(.5, 1.15, n)[:, None]; a = rng.uniform(0, 6.283, n)
    side = np.stack([np.cos(a), np.sin(a) * .5, 0 * a], -1); d = rng.normal(0, lean, (n, 3)); d[:, 2] = 0
    v = []
    for k in range(segs + 1):
        t = k / segs; c = roots + np.array(up) * h * (t - bend * .35 * t * t) + d * h * (t * t); s = side * width * (1 - t) ** .7 * .5
        v += [c - s, c + s]
    v = np.stack(v, 1); b = np.arange(n)[:, None] * (2 * segs + 2)
    f = np.concatenate([b + np.array([2 * k, 2 * k + 1, 2 * k + 3, 2 * k + 2]) for k in range(segs)])
    return mesh(name, v.reshape(-1, 3), f, mat, smooth=True)
def leaf_mat(name, *colours, shine=.45, through=.35, scale=9):
    m = Mat(name, colours[0], shine); cell = m.node('TexWhiteNoise', 0, p_noise_dimensions='3D', Vector=m.node('VectorMath', p_operation='SNAP', i0=m.pos(), i1=(.09, .09, .09)))
    v = m.math('ADD', m.math('MULTIPLY', cell, .45), m.math('MULTIPLY', m.noise(1.1, 3), .55)); stops = [(.22 + .56 * i / max(1, len(colours) - 1), c) for i, c in enumerate(colours)]
    c = m.ramp(v, *stops); m.set(Base_Color=c)
    t = m.node('BsdfTranslucent', Color=c); mixer = m.t.nodes.new('ShaderNodeMixShader'); mixer.inputs[0].default_value = through
    m.t.links.new(m.b.outputs[0], mixer.inputs[1]); m.t.links.new(t, mixer.inputs[2]); m.t.links.new(mixer.outputs[0], m.t.nodes['Material Output'].inputs[0]); return m.m
def leaves(name, at, rng, size, mat, flat=.5):
    """Small folded leaves, turned at random but mostly facing up."""
    n = len(at); s = size * rng.uniform(.6, 1.25, n)[:, None]; u = rng.normal(size=(n, 3)); u /= np.linalg.norm(u, axis=1)[:, None]
    nrm = rng.normal(size=(n, 3)) * (1 - flat) + np.array([0, -.35, 1]) * flat; w = np.cross(nrm, u); w /= np.linalg.norm(w, axis=1)[:, None] + 1e-9
    at = np.asarray(at); fold = np.cross(u, w) * .18
    v = np.stack([at - u * s, at - u * s * .1 + w * s * .52 + fold * s, at + u * s, at - u * s * .1 - w * s * .52 + fold * s], 1)
    b = np.arange(n)[:, None] * 4; return mesh(name, v.reshape(-1, 3), np.concatenate([b + [0, 1, 2], b + [0, 2, 3]]), mat)
def tubes(name, segs, mat, k=7):
    """Branches: a list of (start, end, start radius, end radius)."""
    a = np.array([s[0] for s in segs]); b = np.array([s[1] for s in segs]); r0 = np.array([s[2] for s in segs]); r1 = np.array([s[3] for s in segs])
    d = b - a; d /= np.linalg.norm(d, axis=1)[:, None] + 1e-9; h = np.where(np.abs(d[:, 2:]) > .9, [[1., 0, 0]], [[0, 0, 1.]]); u = np.cross(d, h); u /= np.linalg.norm(u, axis=1)[:, None]; w = np.cross(d, u)
    t = np.arange(k) * 6.28319 / k; c = np.cos(t)[None, :, None] * u[:, None] + np.sin(t)[None, :, None] * w[:, None]
    v = np.concatenate([a[:, None] + c * r0[:, None, None], (b + d * r1[:, None] * .5)[:, None] + c * r1[:, None, None]], 1); i = np.arange(k); j = (i + 1) % k; q = np.stack([i, j, j + k, i + k], -1)
    return mesh(name, v.reshape(-1, 3), (np.arange(len(a))[:, None, None] * 2 * k + q).reshape(-1, 4), mat, smooth=True)
def bark(c='#4a3a2c'):
    m = Mat('bark', c, .9); n = m.node('TexNoise', Vector=m.node('VectorMath', p_operation='MULTIPLY', i0=m.pos(), i1=(9, 9, 2)), Scale=2.2, Detail=8, Roughness=.7)
    m.set(Base_Color=m.ramp(n, (.35, '#1d150f'), (.55, c), (.75, '#8a7a62'))); return m.bump(n, .9, .03).m
def tree(seed, height, colours, count=15000, leaf=.075, bare=.36, spread=1.0, loose=0.0):
    """A broadleaf tree standing at the origin."""
    rng = np.random.default_rng(seed); segs, tips = [], []
    def grow(p, d, l, r, depth):
        n = 3
        for k in range(n):
            d = d + rng.normal(0, .13, 3) + np.array([0, 0, .05]); d /= np.linalg.norm(d); q = p + d * l / n; segs.append((p, q, r * (1 - .28 * k / n), r * (1 - .28 * (k + 1) / n))); p = q
            if depth >= 2: tips.append(p)
            if depth < 5 and (k > 0 or depth > 0):
                for _ in range(2 if depth < 3 else 1):
                    side = rng.normal(size=3); side -= side @ d * d; side /= np.linalg.norm(side); b = d * rng.uniform(.35, .75) + side * spread * rng.uniform(.7, 1); b[2] += .12; grow(p, b / np.linalg.norm(b), l * rng.uniform(.58, .74), r * .46, depth + 1)
        if depth < 5: grow(p, d, l * .74, r * .58, depth + 1)
    grow(np.zeros(3), np.array([rng.normal(0, .04), 0, 1.]), height * bare, height * .03, 0)
    s = height / max(q[1][2] for q in segs) * .95; segs = [(a * s, b * s, r * s, t * s) for a, b, r, t in segs]; tips = np.array(tips) * s
    if height > 20 or QUICK: segs = [q for q in segs if q[2] > height * .0012]
    trunk = tubes('trunk', segs, bark()); at = tips[rng.integers(0, len(tips), count)] + rng.normal(0, height * .035, (count, 3)); at = at[at[:, 2] > height * bare * .72]
    top = [trunk, leaves('leaves', at, rng, leaf, leaf_mat('leaf', *colours))]
    if loose: g = np.stack([rng.normal(0, 1.1, int(count * loose)), rng.normal(0, .6, int(count * loose)), rng.uniform(.0, .05, int(count * loose))], -1); top.append(leaves('fallen', g, rng, leaf, leaf_mat('fallen', *colours), .9))
    return top
AUTUMN = {'orange': ('#7a2c08', '#b8500f', '#d97a1c', '#e8a53a'), 'red': ('#4d0f0a', '#8a1d10', '#b8391a', '#d3672e'), 'gold': ('#8a5a0c', '#c08a16', '#dcb032', '#ead070'), 'green': ('#26330f', '#43541a', '#66752a', '#97993f')}
def snow_mat():
    m = Mat('snow', '#eef3fb', .6, 0, Subsurface_Weight=.4, Subsurface_Radius=(.06, .09, .14), Subsurface_Scale=.5); m.set(Base_Color=m.mix(m.noise(3, 5), '#dfe8f5', '#f8fafd')); return m.bump(m.math('ADD', m.noise(14, 6), m.math('MULTIPLY', m.noise(140, 2), .25)), .35, .03).m
def pine(seed, height, snow=.6, tiers=15, dense=1.0):
    """A spruce with drooping branches, needles and snow lying on them."""
    rng = np.random.default_rng(seed); segs = [((0, 0, 0), (0, 0, height), height * .022, .004)]; at, cap = [], []
    for i in range(tiers):
        t = i / tiers; z = height * (.13 + .85 * t); l = height * .27 * (1 - t) ** .85 + .05; n = int(6 + 6 * (1 - t)); a0 = rng.uniform(0, 6.28)
        for k in range(n):
            a = a0 + k * 6.283 / n + rng.normal(0, .14); r = l * rng.uniform(.8, 1.12); d = np.array([math.cos(a), math.sin(a), 0]); p0 = np.array([0, 0, z]); last = p0; m = 5
            for j in range(1, m + 1):
                u = j / m; p = p0 + d * r * u + np.array([0, 0, r * (.12 * u - .5 * u * u)]); segs.append((last, p, .012 * height / 5 * (1 - u * .7), .01 * height / 5 * (1 - u * .8))); q = int(46 * dense); w = rng.uniform(0, 1, q)[:, None]
                side = np.array([-d[1], d[0], 0]); wide = r * .28 * (1.05 - u); at.append(last + (p - last) * w + side * rng.normal(0, wide * .55, q)[:, None] + rng.normal(0, .018 * height / 5, (q, 3)) - np.array([0, 0, 1]) * rng.uniform(0, .05 * height / 5, q)[:, None])
                if rng.random() < snow * 1.4: cap.append((last * .4 + p * .6 + np.array([0, 0, .035 * height / 5]), r * .115 * (1.2 - u * .5) * g_(rng), a))
                last = p
    tubes('wood', segs, bark('#4d3b2d')); at = np.concatenate(at); u = np.stack([at[:, 0], at[:, 1], -.25 * np.hypot(at[:, 0], at[:, 1])], -1) + rng.normal(0, .35, at.shape) * height * .05
    n = len(at); u /= np.linalg.norm(u, axis=1)[:, None] + 1e-9; w = np.cross(u, rng.normal(size=(n, 3))); w /= np.linalg.norm(w, axis=1)[:, None]; s = .068 * height / 5 * rng.uniform(.7, 1.3, n)[:, None]
    v = np.stack([at - u * s - w * s * .12, at - u * s + w * s * .12, at + u * s], 1); made = [mesh('needles', v.reshape(-1, 3), np.arange(n * 3).reshape(-1, 3), leaf_mat('needle', '#0f2118', '#1c3a28', '#2f5238', through=.15))]
    if cap:
        g = np.random.default_rng(seed + 1); U = []; F = []; base = 0; import skimage  # Flattened lumps, squashed along the branch.
        ico = icosphere(2)
        for c, r, a in cap:
            q = ico[0] * [1.5, .8, .38] * r * (1 + g.normal(0, .07, len(ico[0])))[:, None]; q = np.stack([q[:, 0] * math.cos(a) - q[:, 1] * math.sin(a), q[:, 0] * math.sin(a) + q[:, 1] * math.cos(a), q[:, 2] - .3 * q[:, 0]], -1); U.append(q + c); F.append(ico[1] + base); base += len(q)
        made.append(mesh('caps', np.concatenate(U), np.concatenate(F), snow_mat(), smooth=True))
    return made
def g_(rng): return rng.uniform(.6, 1.25)
def icosphere(n):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=n + 1, radius=1); o = bpy.context.object; me = o.data
    v = np.array([p.co[:] for p in me.vertices]); f = np.array([p.vertices[:] for p in me.polygons]); bpy.data.objects.remove(o); return v, f
def rock(name, c, r, mat, seed=0, voxel=.012):
    """A weathered boulder: a ball chopped by random planes, then roughened."""
    rng = np.random.default_rng(seed); r = np.array((r,) * 3 if np.isscalar(r) else r, float); N = rng.normal(size=(16, 3)); N /= np.linalg.norm(N, axis=1)[:, None]; D = rng.uniform(.68, .95, 16)
    def f(x, y, z):
        p = [(v - o) / s for v, o, s in zip((x, y, z), c, r)]; d = length(*p) - 1
        for n, k in zip(N, D): d = np.maximum(d, p[0] * n[0] + p[1] * n[1] + p[2] * n[2] - k)
        return d * r.min()
    return solid(name, bumpy(bumpy(f, r.min() * .35, r.min() * .05, seed), r.min() * .1, r.min() * .014, seed + 1), np.array(c) - r * 1.1, np.array(c) + r * 1.1, mat, voxel)
def stone(c='#7d766b', moss=0.0, snow=False, dust=False):
    m = Mat('stone', c, .85); n = m.noise(7, 9, .68); col = m.ramp(n, (.3, tuple_hex(c, .45)), (.52, c), (.72, tuple_hex(c, 1.45)))
    up = m.node('SeparateXYZ', 2, Vector=m.node('NewGeometry', 'Normal'))
    if moss: col = m.mix(m.math('MULTIPLY', m.ramp(m.math('ADD', up, m.math('MULTIPLY', m.noise(5, 5), .8)), (.75, 0.0), (1.1, 1.0)), moss), col, '#4d5a1e')
    if snow: col = m.mix(m.ramp(m.math('ADD', up, m.math('MULTIPLY', m.noise(8, 5), .35)), (.72, 0.0), (.8, 1.0)), col, '#f2f6fc')
    m.set(Base_Color=col); return m.bump(m.math('ADD', n, m.math('MULTIPLY', m.noise(40, 5), .3)), .7, .03).m
def tuple_hex(c, k):
    r = [min(255, int(int(c.lstrip('#')[i:i + 2], 16) * k)) for i in (0, 2, 4)]; return '#%02x%02x%02x' % tuple(r)
def sod(name, x0, x1, y0, y1, rng, n, height, mat, z=0.0, width=.012, **kw):
    r = np.stack([rng.uniform(x0, x1, n), rng.uniform(y0, y1, n), np.full(n, z) if np.isscalar(z) else z], -1); return blades(name, r, rng, height, width, mat, **kw)
GRASS = {'dry': ('#4a4a1c', '#7d7a2e', '#a8954a', '#cdb46c'), 'lush': ('#26380f', '#40561a', '#667a2a', '#93994a'), 'snow': ('#8d99a6', '#c5ced9', '#e8eef6')}

# ---------- desert and volcano ----------
SAND, ASH = '#c48d55', '#37302f'
def sand_mat(k=1.0):
    """Dry sand with wind ripples."""
    m = Mat('sand', SAND, .95); n = m.noise(.5 * k, 7, .65); m.set(Base_Color=m.ramp(n, (.3, '#9c6636'), (.52, SAND), (.72, '#dcb07a'))); wave = m.node('TexWave', 1, Vector=m.pos(), Scale=1.1 * k, Distortion=5.0, Detail=3.0)
    return m.bump(m.math('ADD', m.math('MULTIPLY', wave, .5), m.noise(40 * k, 4, .7)), .35, .03 / k).m
def lava_mat(scale=1.0, width=.022, power=7.0, base=ASH, noise=None):
    """Black rock with glowing cracks. noise = a noise maker that repeats, for strips."""
    make = noise or (lambda s, d=6, r=.6: m.noise(s, d, r)); m = Mat('lava', base, .9); make = noise(m) if noise else make; n = make(scale, 5, .55); far = m.math('ABSOLUTE', m.math('SUBTRACT', n, .5)); where = m.ramp(make(scale * .45, 3), (.46, 0.0), (.6, 1.0)); k = m.math('MULTIPLY', m.ramp(far, (0.0, 1.0), (width, 0.0)), where)
    grit = make(scale * 9, 7, .7); m.set(Base_Color=m.ramp(grit, (.3, tuple_hex(base, .5)), (.55, base), (.75, tuple_hex(base, 1.7))), Emission_Color=m.ramp(k, (0.0, '#a01800'), (.45, '#ff5200'), (1.0, '#ffb000')), Emission_Strength=m.math('MULTIPLY', k, power * .4))
    return m.bump(m.math('SUBTRACT', grit, m.math('MULTIPLY', k, 1.5)), .9, .04).m
def cactus_(h, seed=0, voxel=.014):
    """A saguaro: ribbed trunk, arms that go out and then up."""
    rng = np.random.default_rng(seed); r = h * .055; ribs = lambda f, x0: (lambda x, y, z: f(x, y, z) + r * .12 * np.cos(np.arctan2(y, x - x0) * 11)); parts = [ribs(rod((0, 0, -.1), (0, 0, h), r, r * .85), 0.0)]
    for s in (-1, 1)[:1 + (seed % 3 != 1)]:
        z, l, up, q = h * rng.uniform(.32, .55), h * rng.uniform(.15, .2), h * rng.uniform(.2, .34), r * .72; parts += [rod((0, 0, z), (s * l, 0, z + .05 * h), q), ribs(rod((s * l, 0, z + .05 * h), (s * l * 1.05, 0, z + up), q, q * .85), s * l)]
    m = Mat('cactus', '#5a7438', .7, 0, Subsurface_Weight=.15); m.set(Base_Color=m.ramp(m.noise(6 / h * 4, 6, .6), (.3, '#33491f'), (.55, '#587238'), (.75, '#8a9a58'))); f = melt(r * .5, *parts); o = [solid('cactus', f, (-h * .32, -r * 1.5, -.12), (h * .32, r * 1.5, h * 1.08), m.m, voxel)]
    pts = []
    for x0, z0, z1 in [(0, .1, h)]:
        a = rng.uniform(np.pi, 2 * np.pi, 900); pts.append(np.stack([x0 + np.cos(a) * r, np.sin(a) * r, rng.uniform(z0, z1, 900)], -1))
    o.append(blades('spines', np.concatenate(pts), rng, h * .022, h * .0016, leaf_mat('spine', '#d9c79a', '#f0e4c0'), lean=.8, up=(0, -.4, .3))); return o
def burnt(seed, h):
    """What is left of a tree."""
    return tree(seed, h, ('#120d0b', '#1d1512'), 60, h * .008, spread=1.1)[:1]
