"""The road with its cut-away soil, and the near bank, as strips that repeat every 24 m.

The picture is LONG metres wide. In it, y = 0 (the wheels' path) sits TOP metres below the top edge."""
import sys
from nature import *
LONG, TOP, DEEP = 24.0, .85, 5.9
BACK, FRONT = 2.4, -1.45  # Road edges in depth: they show .33 m above and .2 m below the wheel line.
DENS = 2048 / LONG

THEMES = {
    'country': dict(scene={}, soil=('#5a3d28', '#7a5233', '#4b3323', '#33241b', '#1d1512'), dust='#8f6f4e', grass='dry'),
    'snow': dict(scene=dict(warm=False, sun=3.0, sky=.75), soil=('#5d5a5c', '#4a4442', '#3d3735', '#2b2828', '#191819'), dust='#c9d3de', grass='snow'),
    'desert': dict(scene=dict(sun=5.2), soil=('#b5733f', '#a45a31', '#8a4526', '#5f2f1c', '#331b13'), dust='#d0a06a', grass=None),
    'volcano': dict(scene=dict(sun=3.0, sky=.6), soil=('#3d3230', '#2f2625', '#241c1c', '#1a1414', '#0f0b0b'), dust='#4a3f3c', grass=None),
    'moon': dict(scene=dict(sun=6.5, warm=False, night=True), soil=('#6a6864', '#5a5854', '#494845', '#343331', '#1d1c1c'), dust='#77756f', grass=None),
}
def every(f, xs):
    for x in xs:
        for o in (-LONG, 0, LONG):
            if -2 < x + o < LONG + 2: f(x + o)

def road(name, gully=False):
    """gully = the same soil with no road on top, for the ravines under bridges."""
    t = THEMES[name]; reset(**t['scene']); rng = np.random.default_rng(11); snow, moon, desert, hot = (name == k for k in ('snow', 'moon', 'desert', 'volcano'))
    # Surface: a gently worn height map.
    nx, ny = 2400, 380; h = bands(nx, ny, 5, 3, 4) * .008 + bands(nx, ny, 6, 60, 4, .7) * (.006 if not moon else .012)
    Y = np.linspace(FRONT, BACK, ny)[None]; tracks = np.exp(-((Y - .0) / .22) ** 2) + np.exp(-((Y - 1.35) / .22) ** 2); h = h - tracks * (.03 if snow or moon else .008)
    edge = bands(nx, 8, 8, 9, 6, .72)[:, :1] * .06; h = h - np.clip((FRONT + .1 + edge - Y) / .1, 0, 1) ** 2 * .06
    m = Mat('road', '#4a494a', .85); n4 = looped(m, LONG); y = m.axis(1)
    track = m.math('MAXIMUM', *[m.math('SUBTRACT', 1.0, m.math('MULTIPLY', m.math('ABSOLUTE', m.math('SUBTRACT', y, c)), 3.2)) for c in (0.0, 1.35)])
    big, grit = n4(.5, 6), n4(26, 4, .75)
    if snow:
        ice = m.ramp(m.math('ADD', m.math('MULTIPLY', m.math('MAXIMUM', track, 0.0), .42), n4(.9, 7, .7)), (.56, 0.0), (.74, 1.0))
        m.set(Base_Color=m.mix(ice, '#dfe8f2', '#4f6a80'), Roughness=m.math('MULTIPLY_ADD', ice, -.55, .7), Coat_Weight=m.math('MULTIPLY', ice, .9), Subsurface_Weight=.2, Subsurface_Radius=(.05, .08, .12)); m.bump(m.math('ADD', n4(8, 7, .7), m.math('MULTIPLY', grit, .4)), .35, .03)
    elif moon:
        m.set(Base_Color=m.mix(m.math('MULTIPLY', m.math('MAXIMUM', track, 0.0), .75), m.ramp(big, (.3, '#55534f'), (.7, '#6f6d67')), '#383734'), Roughness=.95); m.bump(m.math('ADD', n4(6, 9, .75), grit), .8, .03)
    else:
        tar = m.mix(m.ramp(grit, (.35, 0.0), (.7, 1.0)), '#343336', '#7d7a76'); tar = m.mix(m.math('MULTIPLY', m.ramp(big, (.4, 0.0), (.65, 1.0)), .45), tar, '#8d8374'); tar = m.mix(m.math('MULTIPLY', m.math('MAXIMUM', track, 0.0), .4), tar, '#2c2b2e')
        crack = m.ramp(m.math('ABSOLUTE', m.math('SUBTRACT', n4(.8, 9, .62), .5)), (.0, 1.0), (.006, 0.0)); tar = m.mix(crack, tar, '#111012')
        # Worn dashes down the middle and a solid line at the far edge.
        dash = m.math('MULTIPLY', m.math('LESS_THAN', m.math('ABSOLUTE', m.math('SUBTRACT', y, .72)), .085), m.math('LESS_THAN', m.math('FRACT', m.math('MULTIPLY', m.math('ADD', m.axis(0), 48.0), 1 / 3)), .5)); far = m.math('LESS_THAN', m.math('ABSOLUTE', m.math('SUBTRACT', y, 2.12)), .06); near = m.math('LESS_THAN', m.math('ABSOLUTE', m.math('SUBTRACT', y, -1.15)), .05)
        wear = m.ramp(n4(5, 8, .75), (.4, 1.0), (.6, 0.15)); tar = m.mix(m.math('MULTIPLY', m.math('MAXIMUM', dash, m.math('MAXIMUM', far, near)), wear), tar, '#d9d2bd')
        if desert:  # Sand blown across, deepest away from the wheel tracks.
            drift = m.ramp(m.math('SUBTRACT', m.math('ADD', n4(.55, 7, .68), m.math('MULTIPLY', m.math('ABSOLUTE', m.math('SUBTRACT', y, .6)), .07)), m.math('MULTIPLY', m.math('MAXIMUM', track, 0.0), .05)), (.5, 0.0), (.6, 1.0)); tar = m.mix(drift, tar, m.mix(grit, '#a87242', '#d9ab72'))
        m.set(Base_Color=tar, Roughness=.82)
        if hot:
            lit = m.math('MULTIPLY', m.ramp(m.math('ABSOLUTE', m.math('SUBTRACT', n4(.5, 5, .55), .5)), (0.0, 1.0), (.011, 0.0)), m.ramp(n4(.3, 3), (.45, 0.0), (.58, 1.0))); m.set(Base_Color=m.mix(.55, tar, '#1f1a1b'), Emission_Color=m.ramp(lit, (0.0, '#a01800'), (.6, '#ff5200'), (1.0, '#ffb000')), Emission_Strength=m.math('MULTIPLY', lit, 2.4))
        m.bump(m.math('SUBTRACT', grit, m.math('MULTIPLY', crack, 2.0)), .55, .012)
    if gully:
        h = h + bands(nx, ny, 31, 9, 4) * .05; m.m = snow_mat() if snow else sand_mat(2) if desert else lava_mat(.7, .03, 7, noise=lambda q: looped(q, LONG)) if hot else stone('#6f6d66' if moon else '#5f4a33')
    land('road', h, LONG, BACK - FRONT, m.m, FRONT)
    # The cut face: strata, stones and grit, as a height map standing upright.
    nx, nz = 2400, 640; H = 6.2; Z = -np.arange(nz) * H / nz; wob = bands(nx, 64, 9, 2, 5)[:, :1]; e = bands(nx, nz, 10, 5, 7, .62) * .075 + bands(nx, nz, 12, 90, 3, .8) * .012
    slabby = np.clip((-.17 + .015 * edge - Z[None]) / .02, 0, 1); e = e * (.35 + .65 * slabby) + slabby * .07
    k = 230 if not moon else 150; X = np.arange(nx) * LONG / nx
    for _ in range(k):  # Embedded stones.
        cx, cz, r = rng.uniform(0, LONG), rng.uniform(-5.8, -.35), rng.uniform(.03, .16) ** 1.0 * rng.uniform(.5, 1.2); dx = np.abs(X - cx); dx = np.minimum(dx, LONG - dx); i = np.where(dx < r * 1.7)[0]; j = np.where(np.abs(Z - cz) < r * 1.1)[0]
        if len(j): d = (dx[i][:, None] / (r * rng.uniform(1, 1.6))) ** 2 + ((Z[j][None] - cz) / r) ** 2; e[np.ix_(i, j)] -= np.sqrt(np.clip(1 - d, 0, None)) * r * .75
    kk = np.arange(-300, nx + 301); E = e[kk % nx]; XX, ZZ = np.meshgrid(kk * LONG / nx, Z, indexing='ij'); v = np.stack([XX, FRONT + E, ZZ], -1).reshape(-1, 3); a, b = XX.shape; i = np.arange(a * b).reshape(a, b)
    s = Mat('soil', '#5a3d28', .95); n4 = looped(s, LONG); depth = s.math('ADD', s.math('MULTIPLY', s.axis(2), -1 / 6.0), s.math('MULTIPLY_ADD', n4(.35, 5), .22, -.11)); c = t['soil']; col = s.ramp(depth, (.0, c[0]), (.12, c[1]), (.34, c[2]), (.6, c[3]), (.86, c[4]))
    fine = n4(14, 8, .75); col = s.mix(s.math('MULTIPLY', s.ramp(fine, (.35, 1.0), (.55, 0.0)), .65), col, '#120d0a'); out = s.node('MapRange', Value=y_out(s), From_Min=FRONT + .04, From_Max=FRONT - .07, To_Min=0.0, To_Max=1.0)
    col = s.mix(s.math('MULTIPLY', out, .28), col, s.mix(n4(3, 3), '#6b655c' if not moon else '#5e5d59', '#a89c8a' if not moon else '#8d8b86'))
    tarmac = s.math('GREATER_THAN', s.axis(2), s.math('MULTIPLY_ADD', n4(3, 5), .05, -.2)); col = s.mix(tarmac, col, {'country': '#29282a' if not gully else '#5a3d28', 'snow': '#b9cbdc', 'moon': '#7d7b75', 'desert': '#3a3634' if not gully else '#a86a3a', 'volcano': '#1c1818'}[name]); s.set(Base_Color=col)
    if hot:  # Veins of lava, brighter further down.
        vein = s.math('MULTIPLY', s.math('MULTIPLY', s.ramp(s.math('ABSOLUTE', s.math('SUBTRACT', n4(.55, 5, .55), .5)), (0.0, 1.0), (.014, 0.0)), s.ramp(n4(.3, 3), (.4, 0.0), (.55, 1.0))), s.ramp(depth, (.1, 0.0), (.4, 1.0))); s.set(Emission_Color=s.ramp(vein, (0.0, '#a01800'), (.6, '#ff5200'), (1.0, '#ffb000')), Emission_Strength=s.math('MULTIPLY', vein, 2.4))
    s.bump(fine, .8, .03)
    mesh('cut', v, np.stack([i[:-1, 1:], i[1:, 1:], i[1:, :-1], i[:-1, :-1]], -1).reshape(-1, 4), s.m, smooth=True)
    # Roots, and what earlier drivers left behind.
    if name == 'country':
        segs = []
        def root(x):
            p = np.array([x, FRONT - .02, -.2]); d = np.array([rng.normal(0, .5), 0, -1.]); r = rng.uniform(.008, .022)
            for _ in range(rng.integers(6, 14)): d += [rng.normal(0, .4), 0, rng.normal(-.05, .1)]; d /= np.linalg.norm(d); q = p + d * .11 + [0, rng.normal(0, .012), 0]; segs.append((p.copy(), q, r, r * .9)); p = q; r *= .9
        state = rng.bit_generator.state
        for x in rng.uniform(0, LONG, 60):
            state = rng.bit_generator.state
            for o in (-LONG, 0, LONG): rng.bit_generator.state = state; root(x + o)
        tubes('roots', segs, bark('#6b4c34'))
    junk = [bone, boot, teapot, horseshoe, spanner, bottle]; rng.shuffle(junk)
    for i, f in enumerate(junk):
        x, z, a = (i + rng.uniform(.25, .75)) * LONG / len(junk), rng.uniform(-2.6, -1.1), rng.uniform(-.7, .7)
        def put(xx, f=f, z=z, a=a):
            for o in f(): o.location = (xx, FRONT - .02, z); o.rotation_euler = (0, a, 0)
        every(put, [x])
    # Edges: grass or snow hanging over the cut, and a verge behind the road.
    if name == 'country':
        g = leaf_mat('grass', *GRASS['dry']); fill = QUICK and 9000 or 30000
        x = rng.uniform(0, LONG, fill); sel = bands(nx, 8, 14, 7, 4)[(x / LONG * nx).astype(int) % nx, 0] > -.25; x = x[sel]
        def rep(v): return np.concatenate([v + [o, 0, 0] for o in (-LONG, 0, LONG)])
        def grow(nm, pts, seed, *a, **k):
            for o in (-LONG, 0, LONG): blades(nm, pts + [o, 0, 0], np.random.default_rng(seed), *a, **k)
        grow('hang', np.stack([x, np.full(len(x), FRONT - .05) - rng.uniform(0, .05, len(x)), rng.normal(-.21, .03, len(x))], -1), 1, .3, .014, g, lean=.3, bend=1.1, up=(0, -.5, -.55))
        if gully:
            q = fill * 2; grow('floor', np.stack([rng.uniform(0, LONG, q), rng.uniform(FRONT, BACK, q), np.full(q, -.02)], -1), 9, .2, .015, g, lean=.6)
        n = fill * 2; x = rng.uniform(0, LONG, n); y = BACK + rng.uniform(0, 1.2, n) ** 1.3; clump = bands(nx, 8, 15, 10, 4)[(x / LONG * nx).astype(int) % nx, 0]; grow('verge', np.stack([x, y, np.full(n, -.02)], -1), 2, .26, .016, g, lean=.45)
        x2 = x[clump > .45]; grow('tufts', np.stack([x2, np.full(len(x2), BACK + .1) + rng.uniform(0, .3, len(x2)), np.zeros(len(x2))], -1), 3, .42, .016, g, lean=.4)
        land('back', bands(600, 60, 3, 6, 4) * .02, LONG, 2.2, stone('#5a4a30'), BACK - .05)
    else:
        q = bands(1200, 120, 3, 4, 5) * .07; yy = np.linspace(0, 1, 120)[None]; rise = np.sin(np.clip(yy * 2.2, 0, 1) * 1.57); q = rise * (q + (.24 if snow else .16)) - .02; edge_ = lambda c: snow_mat() if snow else sand_mat(2) if desert else lava_mat(.8, .02, 5, noise=lambda q: looped(q, LONG)) if hot else stone(c); land('back', q, LONG, 2.6, edge_('#8a8880'), BACK - .12); mesh('under', [(-3, BACK - .4, -.05), (LONG + 3, BACK - .4, -.05), (LONG + 3, BACK + 1.5, -.05), (-3, BACK + 1.5, -.05)], [(0, 1, 2, 3)], edge_('#6a6863'))
        if desert:
            g = leaf_mat('scrub', '#8a7438', '#b59a58', '#d8c48a'); c = rng.uniform(0, LONG, 26); x = (c[rng.integers(0, 26, 2600)] + rng.normal(0, .09, 2600)); pts = np.stack([x, BACK + .55 + rng.normal(0, .06, 2600), np.full(2600, .1)], -1)
            for o in (-LONG, 0, LONG): blades('scrub', pts + [o, 0, 0], np.random.default_rng(4), .32, .012, g, lean=.7)
        if snow:
            prof = bands(1200, 8, 16, 14, 5, .6)[:, 0]
            lip = lambda x, y, z: length((y - FRONT + .02) / 1.3, np.maximum(np.abs(z + .02) - .02, 0)) - np.interp((x % LONG), np.linspace(0, LONG, 1200), .085 + .035 * prof)
            solid('lip', lip, (-1, FRONT - .25, -.25), (LONG + 1, FRONT + .2, .16), snow_mat(), .022)
            I = Mat('ice', '#bcd6e8', .08, 0, Transmission_Weight=.6, IOR=1.31, Coat_Weight=1.0).m; segs = []
            for x in rng.uniform(0, LONG, 150):
                l = rng.uniform(.08, .45) * rng.uniform(.4, 1); r = .012 + l * .05
                for o in (-LONG, 0, LONG): segs += [((x + o, FRONT - .1, -.1), (x + o, FRONT - .1, -.1 - l * .6), r, r * .55), ((x + o, FRONT - .1, -.1 - l * .6), (x + o, FRONT - .1, -.1 - l), r * .55, .001)]
            tubes('icicles', segs, I)
    hgt = TOP + DEEP; shoot(f'{name}-gully' if gully else f'{name}-ground', LONG, hgt, (LONG / 2, 0, (TOP - hgt / 2) / math.cos(PITCH)), DENS, samples=64, quality=84)
def y_out(m): return m.axis(1)

iron = lambda: plain('iron', '#5a3a26', .8, .6, .5)
def bone(): m = plain('bone', '#d9c9a5', .6, 0, .4); return [solid('bone', melt(.03, rod((-.22, 0, 0), (.22, 0, 0), .035), *[ball((s * .25, 0, q * .045), .055) for s in (-1, 1) for q in (-1, 1)]), (-.35, -.1, -.12), (.35, .1, .12), m, .008)]
def boot(): return [solid('boot', cut(melt(.05, rod((0, 0, .26), (0, 0, 0), .085), ball((.11, 0, -.03), (.17, .075, .07))), rod((0, 0, .4), (0, 0, .15), .07)), (-.15, -.12, -.12), (.32, .12, .3), leather('#3d2718'), .008), solid('sole', box((.08, 0, -.1), (.18, .075, .016), .012), (-.15, -.1, -.13), (.3, .1, -.06), rubber(), .008)]
def teapot(): return [solid('pot', melt(.03, ball((0, 0, 0), (.2, .16, .16)), ball((0, 0, .17), .035), rod((-.15, 0, -.02), (-.34, 0, .13), .04, .02), ring((.21, 0, .01), .09, .018)), (-.4, -.2, -.2), (.35, .2, .25), Mat('china', '#3f7f97', .12, 0, Coat_Weight=1.0).m, .008)]
def horseshoe(): return [solid('shoe', cut(ring((0, 0, 0), .15, .035, squash=.6), box((0, 0, -.2), (.09, .1, .12), .02)), (-.22, -.06, -.22), (.22, .06, .22), iron(), .007)]
def spanner(): return [solid('spanner', cut(join(rod((-.2, 0, 0), (.2, 0, 0), .028), disc((.24, 0, 0), .075, .025), disc((-.24, 0, 0), .065, .025)), box((.3, 0, .01), (.06, .1, .03), .004), disc((-.24, 0, 0), .033, .1)), (-.33, -.05, -.1), (.34, .05, .1), iron(), .007)]
def bottle(): return [solid('bottle', melt(.03, rod((-.12, 0, 0), (.08, 0, 0), .06), rod((.1, 0, 0), (.25, 0, 0), .024), ring((.24, 0, 0), .022, .01, axis=0)), (-.22, -.08, -.08), (.3, .08, .08), Mat('bottle', '#1d4a2a', .06, 0, Coat_Weight=1.0).m, .006)]

BANK, BANK_H = 24.0, 2.6
def bank(name):
    """The slope between the player and the road. Its lower edge fades to one flat colour."""
    t = THEMES[name]; reset(**t['scene']); rng = np.random.default_rng(5); nx, ny = 1500, 260; d = 5.0; slope = .55
    y = np.linspace(-d, 0, ny)[None]; h = bands(nx, ny, 21, 4, 6, .55) * .1 + bands(nx, 8, 22, 3, 3)[:, :1] * .12 + y * slope - np.clip(y + .5, 0, 1) ** 2 * 1.2
    if name in ('moon', 'volcano'):
        X = np.arange(nx) * LONG / nx
        for _ in range(60):
            cx, cy, r = rng.uniform(0, LONG), rng.uniform(-d, -.5), rng.uniform(.08, .45) ** 1.2; dx = np.abs(X - cx); dx = np.minimum(dx, LONG - dx)[:, None]; q = np.hypot(dx, y - cy) / r; h += np.where(q < 1, (q * q - 1) * .3, .0) * r + np.exp(-((q - 1.05) / .18) ** 2) * r * .13
    base = {'country': lambda: stone('#4a3d24'), 'snow': snow_mat, 'moon': lambda: stone('#77756f'), 'desert': lambda: sand_mat(1.6), 'volcano': lambda: lava_mat(.55, .03, 6, noise=lambda q: looped(q, LONG))}[name](); land('bank', h, LONG, d, base, -d)
    if name == 'country':
        n = 40000 if QUICK else 170000; x = rng.uniform(0, LONG, n); yy = -d + rng.uniform(0, d, n); z = h[(x / LONG * nx).astype(int) % nx, np.clip(((yy + d) / d * ny).astype(int), 0, ny - 1)]
        P = np.stack([x, yy, z], -1); tall = bands(nx, ny, 23, 8, 3)[(x / LONG * nx).astype(int) % nx, np.clip(((yy + d) / d * ny).astype(int), 0, ny - 1)] > .1
        for sel, hh, mat, sd in ((tall, .55, leaf_mat('dry', *GRASS['dry']), 1), (~tall, .33, leaf_mat('lush', *GRASS['lush']), 2)):
            for o in (-LONG, 0, LONG): blades('g', P[sel] + [o, 0, 0], np.random.default_rng(sd), hh, .02, mat, lean=.4)
        for col, n in (('#c9b23a', 260), ('#b9402a', 130), ('#e6e0cf', 260)):
            i = rng.integers(0, len(P), n); f = P[i] + np.stack([rng.normal(0, .02, n), -np.ones(n) * .05, rng.uniform(.3, .55, n)], -1)
            for o in (-LONG, 0, LONG): leaves('flowers', np.repeat(f + [o, 0, 0], 6, 0) + np.random.default_rng(3).normal(0, .018, (n * 6, 3)), np.random.default_rng(4), .035, leaf_mat('petal', col, through=.2), .4)
    else:
        for i in range(16):
            x, yy, r = rng.uniform(0, LONG), rng.uniform(-3.4, -.8), rng.uniform(.08, .3); z = h[int(x / LONG * nx), int((yy + d) / d * ny)]; m = stone({'snow': '#6f7480', 'desert': '#a5643a', 'volcano': ASH}.get(name, '#77756f'), 0, name == 'snow'); every(lambda xx: rock('rock', (xx, yy, z + r * .2), (r * 1.3, r, r * .8), m, i, max(.012, r * .06)), [x])
    if name == 'desert':
        n = 9000; c = np.stack([rng.uniform(0, LONG, 60), rng.uniform(-4, -.6, 60)], -1); p = c[rng.integers(0, 60, n)] + rng.normal(0, .1, (n, 2)); x = p[:, 0] % LONG; yy = p[:, 1].clip(-d, 0); P = np.stack([x, yy, h[(x / LONG * nx).astype(int) % nx, np.clip(((yy + d) / d * ny).astype(int), 0, ny - 1)]], -1)
        for o in (-LONG, 0, LONG): blades('scrub', P + [o, 0, 0], np.random.default_rng(6), .42, .016, leaf_mat('scrub', '#8a7438', '#b59a58', '#d8c48a'), lean=.7)
    fade = {'country': (24, 22, 12), 'snow': (118, 137, 165), 'moon': (34, 34, 34), 'desert': (92, 54, 30), 'volcano': (26, 15, 14)}[name]
    def post(img):
        a = np.array(img).astype(float); k = np.clip((np.arange(a.shape[0]) / a.shape[0] - .35) / .62, 0, 1)[:, None, None] ** 1.3; al = a[..., 3:] / 255; a[..., :3] = a[..., :3] * (1 - k) + np.array(fade) * k
        low = np.arange(a.shape[0])[:, None] > a.shape[0] * .6; a[..., 3] = np.where(low, 255, a[..., 3]); return Image.fromarray(a.clip(0, 255).astype(np.uint8))
    shoot(f'{name}-bank', LONG, BANK_H, (LONG / 2, 0, (.75 - BANK_H / 2) / math.cos(PITCH)), DENS, samples=48, quality=80, post=post)

if __name__ == '__main__':
    for n in sys.argv[1:] or [f'{t}-{k}' for t in THEMES for k in ('ground', 'bank')]:
        t, k = n.split('-'); bank(t) if k == 'bank' else road(t, k == 'gully')
