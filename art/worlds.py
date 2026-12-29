"""Four places that are nothing like the countryside: rooftops, a seabed, a kitchen worktop and a rollercoaster.
Usage: python art/worlds.py [rooftops_sky rooftops_1 ... funfair_ground, or gadget names]"""
import sys
from scenery import *
from props import grain, upright, cloth_
from PIL import ImageFilter
LONG, TOP, DEEP = 24.0, .85, 5.9          # The same strip sizes as ground.py.
BACK, FRONT = 2.4, -1.45

def mood(stops, sky, sun, colour, angle=(48, -38)):
    """Daylight of another kind: colours of the sky from straight down to straight up."""
    reset(sun=sun); bg = bpy.context.scene.world.node_tree.nodes; e = next(n for n in bg if n.type == 'VALTORGB').color_ramp.elements
    for k, c in zip(e, stops): k.color = linear(c)
    bg['Background'].inputs[1].default_value = sky; o = bpy.data.objects['sun']; o.data.color = linear(colour)[:3]; o.rotation_euler = (math.radians(angle[0]), 0, math.radians(angle[1]))
DUSK = lambda: mood(['#15101f', '#3a2540', '#ff9a5c', '#8a5a9a', '#2b2a5e'], .8, 2.2, '#ffb27a', (62, -52))
SEA = lambda: mood(['#06262e', '#0d4a55', '#4fc0c4', '#5fd6d8', '#b8fff2'], .75, 2.6, '#c8fff0', (22, -20))
INDOORS = lambda: mood(['#4a3a2c', '#8a7258', '#fff0d8', '#f2e4cf', '#fff8ea'], .75, 3.2, '#fff0d2', (52, 34))
FAIR = lambda: mood(['#4a2a3c', '#a8607a', '#ffd0a8', '#ffb0b8', '#8a9ae0'], .85, 3.4, '#ffd9a6', (56, -44))

def cubes(name, boxes, mat):
    """Many plain boxes in one mesh: (x0, x1, y0, y1, z0, z1) each."""
    b = np.array(boxes, float); c = np.array([[i, j, k] for i in (0, 1) for j in (0, 1) for k in (0, 1)]); v = np.stack([np.stack([np.where(q[0], b[:, 1], b[:, 0]), np.where(q[1], b[:, 3], b[:, 2]), np.where(q[2], b[:, 5], b[:, 4])], -1) for q in c], 1)
    f = np.array([[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]); return mesh(name, v.reshape(-1, 3), (np.arange(len(b))[:, None, None] * 8 + f).reshape(-1, 4), mat)
def beam(a, b, r, r2=None): return (np.array(a, float), np.array(b, float), r, r if r2 is None else r2)
def again(objs, w):
    """Shows the same things one picture-width to either side, so the join cannot be seen."""
    for o in objs:
        if o.name.split('.')[0] in ('deck', 'sand', 'cut', 'bank', 'top', 'far', 'ground'): continue  # land() already runs past the ends.
        for d in (-w, w): c = bpy.data.objects.new('copy', o.data); c.location = (o.location.x + d, o.location.y, o.location.z); c.scale = o.scale; c.rotation_euler = o.rotation_euler; bpy.context.scene.collection.objects.link(c)
def things(): return [o for o in bpy.context.scene.collection.objects if o.type in ('MESH', 'FONT', 'CURVE')]
def rows(rng, w, lo, hi):
    """Cuts a width into pieces that fit it exactly."""
    c = rng.uniform(lo, hi, int(w / ((lo + hi) / 2))); c *= w / c.sum(); x = np.concatenate([[0], np.cumsum(c)]); return list(zip(x[:-1], x[1:]))
def blurred(name, r):
    """Out of focus, joined at the ends. For things far behind a very small car."""
    f = os.path.join(OUT, name + '.webp'); i = Image.open(f).convert('RGBA'); a = np.array(i).astype(float); a[..., :3] *= a[..., 3:] / 255; p = 64
    a = np.concatenate([a[:, -p:], a, a[:, :p]], 1); full = (np.array(i)[..., 3] > 250).all(1); low = a[-1:].repeat(p, 0); a = np.concatenate([a, low], 0)
    b = np.array(Image.fromarray(a.clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r))).astype(float)[:-p, p:-p]; b[..., :3] /= np.maximum(b[..., 3:], 1) / 255
    if full.any(): b[min(len(b) - 1, int(np.argmax(full)) + int(r * 3)):, :, 3] = 255
    Image.fromarray(b.clip(0, 255).astype(np.uint8)).save(f, quality=84, method=6)
def strip(name, height=TOP + DEEP, top=TOP, fade=None, density=2048 / LONG):
    def post(i):
        if not fade: return i
        a = np.array(i).astype(float); c = np.array([int(fade[k:k + 2], 16) for k in (1, 3, 5)]); k = np.clip((np.arange(len(a)) / len(a) - .55) / .45, 0, 1)[:, None, None] ** 1.4; a[..., :3] = a[..., :3] * (1 - k) + c * k; return Image.fromarray(a.clip(0, 255).astype(np.uint8))
    again(things(), LONG); shoot(name, LONG, height, (LONG / 2, 0, (top - height / 2) / math.cos(PITCH)), density, samples=72, quality=84, post=post)

# ---------- rooftops at dusk ----------
def facade(base, lit, px, pz, share=.45, dark='#1a1c2a', frame=.3):
    """A wall of windows, some with somebody home."""
    m = Mat('facade', base, .8); s = lambda i, p: m.math('DIVIDE', m.axis(i), p); fx, fz = m.math('FRACT', s(0, px)), m.math('FRACT', s(2, pz)); inside = lambda f, a: m.math('MULTIPLY', m.math('GREATER_THAN', f, a), m.math('LESS_THAN', f, 1 - a)); win = m.math('MULTIPLY', inside(fx, frame * .7), inside(fz, frame * .7))
    front = m.math('GREATER_THAN', m.math('MULTIPLY', m.node('SeparateXYZ', 1, Vector=m.node('NewGeometry', 'Normal')), -1.0), .5); win = m.math('MULTIPLY', win, front); cell = m.node('TexWhiteNoise', 0, p_noise_dimensions='2D', Vector=m.node('CombineXYZ', X=m.math('FLOOR', s(0, px)), Y=m.math('FLOOR', s(2, pz)))); on = m.math('MULTIPLY', win, m.math('LESS_THAN', cell, share))
    wall = m.mix(m.ramp(m.noise(.6, 7, .7), (.35, 0.0), (.7, .5)), base, tuple(v * .5 for v in linear(base)[:3]) + (1,)); col = m.ramp(m.math('FRACT', m.math('MULTIPLY', cell, 17.0)), (0.0, lit), (.6, '#ffd89a'), (.85, '#ff9a5a'), (1.0, '#9ad8ff')); return m.set(Base_Color=m.mix(win, wall, dark), Roughness=m.math('MULTIPLY_ADD', win, -.6, .85), Emission_Color=col, Emission_Strength=m.math('MULTIPLY', on, 1.7)).m
def skyline(name, seed, ppm, rows_, tall, top, haze, k, bits=True, wide=(5, 13), pitch=(1.2, 1.7), base=0):
    DUSK(); rng = np.random.default_rng(seed); w = PW / ppm; mats = [facade(c, '#ffc46a', pitch[0] * q, pitch[1] * q, s) for c, q, s in (('#5a4660', 1, .4), ('#7a4a48', 1.15, .5), ('#3d4468', .9, .35), ('#8a6a58', 1.05, .4))]; dark = plain('roof', '#241f30', .9); metal = steel('#8a7a8a'); red = glow('#ff3a2a', 5)
    for r in range(rows_):
        for i, (a, b) in enumerate(rows(rng, w, *wide)):
            h = rng.uniform(*tall) * (1 + r * .28); y = r * 9.0; cubes('tower', [(a + .15, b - .15, y, y + 6, base - 40, h)], mats[rng.integers(4)]); m = (a + b) / 2; s = b - a
            cubes('cap', [(a, b, y - .15, y + 6, h, h + .35)], dark)
            if not bits: continue
            q = rng.integers(6)
            if q == 0:  # Water tower.
                t = min(1.4, s * .2); solid('tank', join(disc((m, y + 2, h + 2.2 + t * .9), t, t * .9, .05, 2), wrapped(lathe([(t * 1.12, 0), (.05, t * .9)], (m, y + 2, h + 2.2 + t * 1.8)))), (m - t * 1.3, y + 2 - t * 1.3, h + .8), (m + t * 1.3, y + 2 + t * 1.3, h + 3 + t * 3), wood_('#6a4632'), .09); tubes('legs', [beam((m + d * t * .8, y + 2 + e * t * .8, h), (m + d * t * .6, y + 2 + e * t * .6, h + 2.6), .16) for d in (-1, 1) for e in (-1, 1)], metal)
            elif q == 1: tubes('mast', [beam((m, y + 2, h), (m, y + 2, h + 4.5), .1, .03), beam((m - .8, y + 2, h + 3), (m + .8, y + 2, h + 3), .05)], metal); solid('lamp', ball((m, y + 2, h + 4.6), .17), (m - .2, y + 1.8, h + 4.4), (m + .2, y + 2.2, h + 4.8), red, .06)
            elif q == 2: cubes('hut', [(m - s * .22, m + s * .12, y + 1, y + 4, h, h + 1.9), (m + s * .2, m + s * .34, y + 1, y + 3, h, h + 1)], mats[rng.integers(4)])
            elif q == 3 and s > 6:
                c = ('#ff2f8a', '#22e0ff', '#ffb52e', '#6cff5a')[rng.integers(4)]; words = ('HOTEL', 'EAT', 'LOANS', 'OPEN', 'BAIL', 'PAWN', 'TAXI', 'NOPE')[rng.integers(8)]; tubes('stand', [beam((m + d * s * .26, y + 1, h), (m + d * s * .26, y + 1, h + 1), .07) for d in (-1, 1)], metal); text(words, 2.3, (m, y + .6, h + 1.8), glow(c, 6), .05, s * .8)
    cubes('street', [(-w, 2 * w, -14, -2, base - 40, base - .5)], dark); layer(name, ppm, top, haze, k, pitch=3, samples=32)
wood_ = lambda c: grain(c)
def rooftops_sky():
    def extra(img, x, y):
        rng = np.random.default_rng(4); H, W = img.shape[:2]
        for _ in range(420): b = min(200, rng.pareto(2.4) * 28 + 20); py = int(rng.uniform(0, .5) ** 1.3 * H) + 1; px = rng.integers(1, W - 1); img[py, px] += b * (1 - py / H * 1.8)
        d = np.hypot((x - .74) * 2, y - .2); moon = np.clip((.062 - d) * 420, 0, 1)[..., None]; n = bands(1600, 800, 9, 26, 5, .7).T[..., None]; img = img + (np.exp(-np.clip(d - .06, 0, None) / .08) * 46)[..., None] * np.array([1, .82, .8]); return cirrus(img * (1 - moon) + (np.array([250, 226, 200]) - np.clip(n, -.4, 1) * 26) * moon, x, y * 1.0 - .22) * .98
    sky('rooftops-sky', [(0, '#171642'), (.25, '#3a2a6a'), (.45, '#8a4688'), (.6, '#e07a78'), (.72, '#ffb070'), (1, '#ffd08a')], (.3, .72, '#ffe0a0', .22), extra)
def rooftops_1(): skyline('rooftops-1', 3, 9, 3, (12, 27), 48, '#c06a86', .55, False, (5, 14))
def rooftops_2(): skyline('rooftops-2', 5, 13, 2, (11, 24), 33, '#7a4478', .35, True, (6, 14))
def rooftops_3(): skyline('rooftops-3', 8, 19, 2, (6, 14), 21.5, '#4a2c5e', .22, True, (6, 12), base=-3)
def rooftops_4(): skyline('rooftops-4', 12, 30, 1, (3, 8.5), 12.5, '#2a1c42', .12, True, (6, 11), (1.0, 1.5), base=-4)
def brick(c1='#7a3f33', c2='#542a26', mortar='#8a7a70'):
    m = Mat('brick', c1, .9); b = m.node('TexBrick', 0, Vector=m.node('CombineXYZ', X=m.axis(0), Y=m.axis(2)), Color1=linear(c1), Color2=linear(c2), Mortar=linear(mortar), Scale=1.0, Brick_Width=.3, Row_Height=.1, Mortar_Size=.012); n = looped(m, LONG)
    grime = m.math('MULTIPLY', m.ramp(n(.7, 8, .7), (.4, 0.0), (.7, 1.0)), .6); m.set(Base_Color=m.mix(grime, b, '#2a1c20')); return m.bump(m.math('ADD', m.math('MULTIPLY', b, 1.0), n(30, 3)), .5, .012).m
def wall_bits(z_rows, seed, top):
    """Windows with lives behind them, pipes, coolers and one cat."""
    rng = np.random.default_rng(seed); frame = plain('frame', '#d8cdbb', .6); pane = [glow('#ffc46a', 1.5), glow('#ffd9a0', 1.1), Mat('pane', '#141a2c', .05, 0, Coat_Weight=1).m, glow('#8ac8ff', .8)]; iron = plain('iron', '#1d1c24', .6, .6); y = FRONT
    sill, glassy, bars, curtains, blind = [], {k: [] for k in range(4)}, [], [], []
    for r, z in enumerate(z_rows):
        for i in range(8):
            x = 1.5 + i * 3 + .0; k = rng.integers(4); glassy[k].append((x - .5, x + .5, y + .02, y + .1, z - .75, z + .75)); sill += [(x - .68, x + .68, y - .14, y + .1, z - .9, z - .76), (x - .64, x + .64, y - .07, y + .1, z + .76, z + .94), (x - .58, x - .48, y - .05, y + .1, z - .76, z + .78), (x + .48, x + .58, y - .05, y + .1, z - .76, z + .78), (x - .5, x + .5, y - .03, y + .1, z - .04, z + .04)]
            q = rng.integers(7)
            if k != 2 and q < 4: curtains += [(x - .5, x - .22, y - .01, y + .03, z - .75, z + .75), (x + .26, x + .5, y - .01, y + .03, z - .75, z + .75)]
            elif q == 4: blind.append((x - .5, x + .5, y - .012, y + .03, z + .1, z + .75))
            if q == 5: solid('cooler', cut(box((x, y - .2, z - .5), (.36, .24, .24), .03), *[box((x, y - .45, z - .5 + d), (.3, .03, .012), .004) for d in np.linspace(-.16, .16, 6)]), (x - .4, y - .5, z - .78), (x + .4, y + .05, z - .24), plain('cooler', '#b8b4b0', .5, .3), .014)
            if q == 6 or q == 1:
                solid('pot', box((x, y - .12, z - .66), (.42, .1, .09), .02), (x - .46, y - .26, z - .78), (x + .46, y, z - .54), plain('pot', '#a8502e', .8), .014); p = np.stack([rng.uniform(x - .38, x + .38, 500), rng.normal(y - .12, .05, 500), np.full(500, z - .6)], -1); blades('leaf', p, rng, .34, .03, leaf_mat('g', '#2c4a1c', '#55752a', '#8a9a3c')); leaves('bloom', p[:90] + rng.normal(0, .05, (90, 3)) + [0, -.04, .26], rng, .045, leaf_mat('bl', '#d2306a', '#f07a9a'))
    cubes('stonework', sill, frame); cubes('cloth', curtains, plain('curtain', '#b8506a', .9)); cubes('blinds', blind, plain('blind', '#e2d6bc', .8))
    for k, b in glassy.items():
        if b: cubes('panes', b, pane[k])
    for x in (3.0, 12.0, 18.0): tubes('pipes', [beam((x, y - .1, top), (x, y - .1, -30), .07)] + [beam((x, y - .1, z), (x, y - .1, z - .12), .1) for z in np.arange(top - .6, -13, -1.5)], iron)
    return iron
def rooftops_ground():
    DUSK(); rng = np.random.default_rng(2); nx, ny = 1800, 200; m = Mat('felt', '#3a3742', .9); n = looped(m, LONG); seam = m.math('LESS_THAN', m.math('ABSOLUTE', m.math('SUBTRACT', m.math('FRACT', m.math('DIVIDE', m.axis(0), 2.0)), .5)), .012); grit = n(28, 4, .75)
    m.set(Base_Color=m.mix(seam, m.mix(m.ramp(n(.8, 7, .7), (.42, 0.0), (.62, .7)), m.mix(grit, '#2c2a35', '#6a6470'), '#8a7a78'), '#141319')); m.bump(grit, .6, .015); land('deck', bands(nx, ny, 5, 3, 4) * .006, LONG, BACK - FRONT, m.m, FRONT)
    cop = plain('coping', '#c8b8a4', .75, 0, .5, 6); cubes('coping', [(i * 1.5 + .012, i * 1.5 + 1.488, FRONT - .12, FRONT + .06, -.24, .0) for i in range(16)], cop); cubes('back', [(i * 1.5 + .012, i * 1.5 + 1.488, BACK - .1, BACK + .25, .22, .36) for i in range(16)], cop); cubes('parapet', [(0, LONG, BACK, BACK + .15, -.1, .24)], brick())
    cubes('wall', [(0, LONG, FRONT, FRONT + .3, -30, -.2)], brick()); cubes('band', [(0, LONG, FRONT - .06, FRONT, -.62, -.5), (0, LONG, FRONT - .03, FRONT, -3.06, -2.94)], cop); iron = wall_bits((-1.7, -4.3), 7, -.24)
    tubes('escape', [beam((x, FRONT - .55, -2.9), (x, FRONT - .55, -2.2), .02) for x in np.arange(6.4, 11.2, .16)] + [beam((6.4, FRONT - .55, -2.2), (11.1, FRONT - .55, -2.2), .035), beam((11.0, FRONT - .3, -2.9), (8.2, FRONT - .3, -5.9), .05), beam((11.4, FRONT - .3, -2.9), (8.6, FRONT - .3, -5.9), .05)] + [beam((11.0 - k * .28, FRONT - .3, -2.95 - k * .3), (11.4 - k * .28, FRONT - .3, -2.95 - k * .3), .03) for k in range(10)], iron); cubes('landing', [(6.3, 11.2, FRONT - .6, FRONT, -2.96, -2.9)], iron)
    text('NO LIFT', .55, (21.0, FRONT - .08, -2.98 + 2.3 - .02), glow('#ff2f8a', 5), .02, 1.7) if False else None; text('ROOMS', .5, (15.0, FRONT - .12, -3.02), glow('#22e0ff', 4), .02, 2.2)
    solid('cat', melt(.03, ball((19.9, FRONT - .1, -.0 - .02 + .02 - 3.0 + .2), (.16, .08, .1)), ball((20.06, FRONT - .12, -2.66), .075), rod((19.76, FRONT - .1, -2.8), (19.62, FRONT - .12, -3.1), .025, .018), rod((20.03, FRONT - .12, -2.62), (20.01, FRONT - .12, -2.54), .025, .004), rod((20.1, FRONT - .12, -2.62), (20.12, FRONT - .12, -2.54), .025, .004)), (19.5, FRONT - .3, -3.2), (20.3, FRONT + .1, -2.5), plain('cat', '#15131a', .7), .012); strip('rooftops-ground')
def rooftops_bank():
    DUSK(); cubes('wall', [(0, LONG, FRONT, FRONT + .3, -30, 20)], brick()); wall_bits((-1.05, -3.65), 19, 10); cubes('band', [(0, LONG, FRONT - .04, FRONT, -2.4, -2.28)], plain('coping', '#c8b8a4', .75, 0, .5, 6)); strip('rooftops-bank', DEEP, 0, '#120d1c')

# ---------- the seabed ----------
def tint(name, colour, k):
    f = os.path.join(OUT, name + '.webp'); a = np.array(Image.open(f).convert('RGBA')).astype(float); c = np.array([int(colour[i:i + 2], 16) for i in (1, 3, 5)]); a[..., :3] = a[..., :3] * (1 - k) + (a[..., :3] * c / 150) * k; Image.fromarray(a.clip(0, 255).astype(np.uint8)).save(f, quality=84, method=6)
CORALS = ('#ff5a6e', '#ff9a3c', '#c04ae0', '#ffd24a', '#ff7ac0', '#58e0b0')
def coral(rng, x, y, z, s, kind, colour):
    """Branches, a fan, a brain or a sponge."""
    m = plain('coral', colour, .6, 0, .35, 9 / s, Subsurface_Weight=.15); segs = []
    if kind == 0:
        def grow(p, d, l, r, n):
            q = p + d * l; segs.append((p, q, r, r * .8))
            if n: [grow(q, (v := d + rng.normal(0, .5, 3) * [1, .6, .6] + [0, 0, .25]) / np.linalg.norm(v), l * .82, r * .78, n - 1) for _ in range(2 + (rng.random() < .35))]
        for _ in range(3): grow(np.array([x + rng.normal(0, .1) * s, y, z - .05]), np.array([rng.normal(0, .35), 0, 1.]), .34 * s, .075 * s, 4)
        tubes('coral', segs, m)
    elif kind == 1:
        for a in np.linspace(-1.1, 1.1, 17): segs += [beam((x + s * r * math.sin(a), y + .05 * math.sin(a * 7 + r * 4), z + s * r * math.cos(a)), (x + s * (r + .1) * math.sin(a + .02), y, z + s * (r + .1) * math.cos(a + .02)), .018 * s) for r in np.arange(.1, 1.1, .1)]
        for r in np.arange(.2, 1.15, .09): segs += [beam((x + s * r * math.sin(a), y, z + s * r * math.cos(a)), (x + s * r * math.sin(a + .14), y, z + s * r * math.cos(a + .14)), .011 * s) for a in np.arange(-1.1, 1.0, .13)]
        tubes('fan', segs, m, 5)
    elif kind == 2: solid('brain', lambda X, Y_, Z: ball((x, y, z + .2 * s), (.6 * s, .5 * s, .45 * s))(X, Y_, Z) + .03 * s * np.sin(X / s * 19 + 2.4 * np.sin(Z / s * 11 + Y_ / s * 5)) , (x - .7 * s, y - .6 * s, z - .3 * s), (x + .7 * s, y + .6 * s, z + .75 * s), m, .028 * s)
    else: solid('sponge', join(*[cut(rod((x + d * s, y + e * s, z - .1), (x + d * s * 1.5, y + e * s, z + h * s), .1 * s, .15 * s), rod((x + d * s * 1.3, y + e * s, z + h * s * .6), (x + d * s * 1.55, y + e * s, z + h * s * 1.2), .06 * s, .11 * s)) for d, e, h in ((-.24, 0, .7), (0, .1, 1.0), (.22, -.05, .55), (.05, -.16, .4))]), (x - .7 * s, y - .5 * s, z - .2), (x + .7 * s, y + .5 * s, z + 1.25 * s), m, .03 * s)
def kelp(rng, x, y, z, h, n=3, colour=('#1c4a22', '#3f7a2c', '#8a9a34')):
    pts = []; segs = []
    for _ in range(n):
        ph, a = rng.uniform(0, 6.28), rng.uniform(.1, .25); f = lambda t: np.array([x + rx + a * h * .3 * math.sin(t * 5 + ph) * t, y, z + t * h]); rx = rng.normal(0, .08 * h ** .5); q = [f(t) for t in np.linspace(0, 1, 14)]; segs += [beam(u, v, .014 * h ** .7) for u, v in zip(q, q[1:])]; pts += [u for u in q[1:] for _ in range(4)]
    m = leaf_mat('kelp', *colour); tubes('stem', segs, m, 5); pts = np.array(pts); blades('frond', pts, rng, .2 * h ** .8, .045 * h ** .7, m, lean=.8, up=(0, 0, .55))
def reef(name, seed, ppm, amp, top, haze, k, plants, corals, rocks, d=60, rise=3.0, extra=None, size=1.0):
    SEA(); rng = np.random.default_rng(seed); w = PW / ppm; nx, ny = 1100, 160; h = bands(nx, ny, seed, 3, 5, .55) * amp + np.linspace(0, 1, ny)[None] ** 1.5 * rise; land('floor', h, w, d, sand_mat(.5)); at = height_at(h, w, d, 0)
    for i in range(rocks): x, y = rng.uniform(0, w), rng.uniform(1, d * .7); r = rng.uniform(.8, 3.4) * size; rock('rock', (x, y, at(x, y) + r * .2), (r * 1.2, r, r * rng.uniform(.8, 1.7)), stone('#4f6a64', .5), i + seed, r * .07)
    for i in range(corals): x, y = rng.uniform(0, w), rng.uniform(.5, d * .4); coral(rng, x, y, at(x, y), rng.uniform(.9, 2.1) * size, i % 4, CORALS[rng.integers(6)])
    for i in range(plants): x, y = rng.uniform(0, w), rng.uniform(.5, d * .5); kelp(rng, x, y, at(x, y), rng.uniform(2.5, 7) * size)
    if extra: extra(rng, w, at)
    again(things(), w); layer(name, ppm, top, haze, k, samples=28)
def seabed_sky():
    def extra(img, x, y):
        rng = np.random.default_rng(6); rays = np.zeros(img.shape[:2])
        for _ in range(26): a = rng.uniform(-.25, 1.25); w = rng.uniform(.006, .035); c = a + (y * .34) * (a - .5 + .25); rays += np.exp(-((x - c) / (w * (1 + y * 2.4))) ** 2) * rng.uniform(.3, 1)
        n = np.abs(bands(1600, 800, 4, 20, 4, .6).T); img += (np.clip(rays, 0, 2) * np.clip(1 - y * 1.25, 0, 1) ** 1.2 * 52)[..., None] * np.array([.7, 1, .95]); return img + (np.exp(-y / .05) * (1 - np.clip(n * 1.5, 0, 1)) * 110)[..., None]
    sky('seabed-sky', [(0, '#8ff0e0'), (.12, '#3fc4c8'), (.4, '#1787a0'), (.7, '#0c5577'), (1, '#083a5a')], (.55, -.02, '#e6fff4', .3), extra)
def whale(rng, w, at):
    x, y, z = w * .3, 30, 21; m = plain('whale', '#3f6a7a', .5, 0, .4, .5); solid('whale', melt(1.2, ball((x, y, z), (8.5, 2.6, 2.6)), rod((x - 6, y, z), (x - 14, y, z + 2.2), 1.5, .5), slab([(x - 13, z + 2), (x - 17, z + 4.6), (x - 15, z + 1.6), (x - 17, z + .4)], 2.6, .3, y), turn(ball((x + 2, y - 3.2, z - 2.4), (2.4, .4, .9)), .5, about=(x + 2, 0, z - 2.4))), (x - 18, y - 5, z - 4.5), (x + 9.5, y + 4, z + 6), m, .2)
def wreck(rng, w, at):
    x, y = w * .58, 9; z = float(at(x, y)) - 1.2; planks = grain('#4d4a3a'); R = lambda f: turn(f, .2, about=(x, 0, z)); hull = lambda X, Y_, Z: np.maximum(np.maximum(poly2(smooth_outline([(x - 11, z + 7.5, 1), (x - 9.5, z), (x + 7, z - 1), (x + 12.5, z + 7, 1), (x + 4, z + 5), (x - 5, z + 5)]))(X, Z), np.abs(Y_ - y) - 2.6 * (1 - np.clip((X - x - 3) / 10, 0, 1) ** 2)), -(poly2([(x + .5, z + .4), (x + 3.6, z + 1), (x + 2.6, z + 4), (x + 1.1, z + 3.2)])(X, Z)))
    solid('hull', R(lambda X, Y_, Z: hull(X, Y_, Z) + .06 * (np.abs((Z * 1.5) % 1 - .5) > .44)), (x - 14, y - 3.4, z - 4), (x + 14, y + 3.4, z + 12), planks, .1); T = lambda p: (x + (p[0]) * math.cos(.2) - p[1] * math.sin(.2), y, z + p[0] * math.sin(.2) + p[1] * math.cos(.2)); tubes('masts', [beam(T((-3, 4)), T((-3, 17)), .32, .16), beam(T((-7, 12)), T((1, 12.6)), .14), beam(T((4.5, 4)), T((5.4, 11)), .28, .2), beam(T((12, 7)), T((17, 9)), .24, .08)] + [beam(T((-3, 16.5)), T((-10, 7)), .04), beam(T((-3, 16.5)), T((11, 7)), .04)], planks)
    mm = Mat('sail', '#a8a88a', .9, 0, Alpha=.95).m; solid('sail', R(lambda X, Y_, Z: np.maximum(np.maximum(np.abs(Y_ - y + .5 - .5 * np.sin((X - x) * .7)) - .06, np.maximum(np.abs(X - x + 3) - 3.4, np.abs(Z - z - 9.6) - 2.6)), (z + 7.6 + .9 * np.sin(X * 2.1) + .5 * np.sin(X * 5.3)) - Z)), (x - 10, y - 2, z + 5), (x + 3, y + 1, z + 14), mm, .1)
def ruins(rng, w, at):
    m = stone('#8a9a8a', .6)
    for i, x in enumerate((w * .08, w * .14, w * .2, w * .27, w * .8, w * .87)): y = 7; z = float(at(x, y)) - .4; h = (6, 4.2, 6.4, 2.4, 5.2, 1.6)[i]; solid('column', bumpy(lambda X, Y_, Z: np.minimum(np.maximum(length(X - x, Y_ - y) - .62 + .05 * np.cos(np.arctan2(Y_ - y, X - x) * 12), np.abs(Z - z - h / 2) - h / 2 - .1 * np.sin(X * 4)), box((x, y, z + .2), (.95, .95, .25), .08)(X, Y_, Z)), .5, .04, i), (x - 1.1, y - 1.1, z - .3), (x + 1.1, y + 1.1, z + h + .4), m, .06)
    x, y = w * .17, 7; z = float(at(x, y)) + 5.7; solid('lintel', turn(box((x, y, z + .3), (w * .045 + .8, 1, .42), .08), .05, about=(x, 0, z)), (x - w * .06 - 1.2, y - 1.2, z - .6), (x + w * .06 + 1.2, y + 1.2, z + 1.4), m, .08); solid('head', bumpy(melt(.15, ball((w * .5, 5, float(at(w * .5, 5)) + 1.1), (1.0, 1.0, 1.3)), box((w * .5, 5, float(at(w * .5, 5)) - .3), (1.3, 1, .5), .2), ball((w * .5 + .1, 4.0, float(at(w * .5, 5)) + 1.1), (.2, .25, .35))), .3, .03), (w * .5 - 1.6, 3.4, -4), (w * .5 + 1.6, 6.4, 9), m, .06)
def seabed_1(): reef('seabed-1', 21, 15, 2.6, 30, '#1a7a94', .72, 0, 0, 26, 90, 6, whale, 2.2)
def seabed_2(): reef('seabed-2', 24, 20, 1.3, 23, '#14687e', .5, 16, 8, 12, 60, 2.5, wreck, 1.6)
def seabed_3(): reef('seabed-3', 27, 28, .7, 13.5, '#0f566c', .3, 26, 26, 12, 40, 1.8, ruins, 1.1)
def seabed_4(): reef('seabed-4', 29, 38, .35, 7.5, '#0b4256', .14, 40, 50, 14, 26, 1.2, None, .8)
def seabed_ground():
    SEA(); rng = np.random.default_rng(8); nx, ny = 2000, 260; X = np.arange(nx)[:, None] * LONG / nx; Y_ = np.linspace(FRONT, BACK, ny)[None]; h = bands(nx, ny, 5, 3, 4) * .012 + .013 * np.sin(X * 2 * np.pi * 3 + 2.2 * np.sin(Y_ * 2.1) + bands(nx, ny, 6, 4, 3)); land('sand', h, LONG, BACK - FRONT, sand_mat(1.4), FRONT)
    nz = 500; H = 6.2; e = bands(nx, nz, 10, 5, 7, .62) * .08 + bands(nx, nz, 12, 90, 3, .8) * .012; v_ = land('cut', e, LONG, H, None_sand(), 0); v_.rotation_euler = (math.radians(90), 0, 0); v_.location = (0, FRONT, -H + .02)
    for i in range(26): x, z, r = rng.uniform(0, LONG), rng.uniform(-5.4, -.6), rng.uniform(.1, .42); rock('rock', (x, FRONT - .02, z), (r * 1.3, r * .5, r), stone('#5f7a72', .4), i, max(.012, r * .07))
    shell_ = plain('shell', '#f0d8c0', .4, 0, .4, 20)
    for i in range(22):
        x, z, r = rng.uniform(0, LONG), rng.uniform(-4.5, -.4), rng.uniform(.07, .15); a = rng.uniform(0, 6.28)
        solid('shell', turn(lambda X_, Y2, Z: np.maximum(ball((x, FRONT - .06, z), (r, r * .4, r))(X_, Y2, Z) + r * .06 * np.cos(np.arctan2(X_ - x, Z - z + r) * 22), z - r * .8 - Z), a, about=(x, 0, z)), (x - r * 1.4, FRONT - .2, z - r * 1.4), (x + r * 1.4, FRONT + .04, z + r * 1.4), shell_, .01)
    for i, x in enumerate(np.arange(.6, LONG, 1.25)): coral(rng, x + rng.uniform(-.3, .3), FRONT - .08, -.28, rng.uniform(.16, .3), int(rng.integers(4)), CORALS[rng.integers(6)])
    for x in np.arange(.4, LONG, 1.1): coral(rng, x + rng.uniform(-.3, .3), BACK + .3, .02, rng.uniform(.25, .55), int(rng.integers(4)), CORALS[rng.integers(6)])
    for x in np.arange(.9, LONG, 1.7): kelp(rng, x, BACK + .5, 0, rng.uniform(.5, .9), 3)
    strip('seabed-ground', fade='#0a3140'); tint('seabed-ground', '#7ad0c8', .5)
def None_sand():
    m = Mat('strata', '#b09a70', .95); n = looped(m, LONG); d = m.math('ADD', m.math('MULTIPLY', m.axis(2), -1 / 6.0), m.math('MULTIPLY_ADD', n(.35, 5), .25, -.12)); c = m.ramp(d, (.0, '#d8c294'), (.14, '#b89a6c'), (.36, '#6f7f6c'), (.62, '#3a5a5a'), (.9, '#17383f')); fine = n(14, 8, .75); m.set(Base_Color=m.mix(m.math('MULTIPLY', m.ramp(fine, (.35, 1.0), (.55, 0.0)), .5), c, '#132a2c')); return m.bump(fine, .7, .03).m
def seabed_bank():
    SEA(); rng = np.random.default_rng(5); nx, ny = 1400, 240; d = 5.0; h = bands(nx, ny, 21, 4, 6, .55) * .12 + np.linspace(-d, 0, ny)[None] * .55; land('bank', h, LONG, d, sand_mat(1.2), -d); at = lambda x, y: h[int(x / LONG * nx) % nx, int(np.clip((y + d) / d * ny, 0, ny - 1))]
    for i in range(20): x, y, r = rng.uniform(0, LONG), rng.uniform(-3.4, -.6), rng.uniform(.12, .4); rock('rock', (x, y, at(x, y) + r * .2), (r * 1.3, r, r * .8), stone('#5f7a72', .5), i, max(.014, r * .07))
    for i in range(34): x, y = rng.uniform(0, LONG), rng.uniform(-3.2, -.4); coral(rng, x, y, at(x, y), rng.uniform(.3, .75), i % 4, CORALS[rng.integers(6)])
    for i in range(18): x, y = rng.uniform(0, LONG), rng.uniform(-3, -.3); kelp(rng, x, y, at(x, y), rng.uniform(.6, 1.3))
    strip('seabed-bank', 2.6, .3, '#0a2c3a'); tint('seabed-bank', '#7ad0c8', .5)

# ---------- a kitchen worktop, for a car the size of a mouse ----------
def lathe(points, c, half=None):
    """Something turned on a wheel: (radius, height) pairs from the bottom to the top, at c."""
    p = np.array(points, float); g = poly2(np.concatenate([p, [[-.5, p[-1, 1]], [-.5, p[0, 1]]]])); return lambda x, y, z: g(length(x - c[0], y - c[1]), z - c[2])
def wrapped(f): return lambda x, y, z: f(*np.broadcast_arrays(x, y, z))
def pot(name, points, c, mat, vox, handle=None):
    r = max(q[0] for q in points); top = max(q[1] for q in points); f = wrapped(lathe(smooth_outline(points) if False else points, c)); parts = [f]
    if handle: parts.append(ring((c[0] + handle[0], c[1], c[2] + handle[1]), handle[2], handle[3]))
    solid(name, melt(vox * 2, *parts), (c[0] - r - .2, c[1] - r - .2, c[2] - .2), (c[0] + r + .3 + (handle[2] * 1.4 if handle else 0), c[1] + r + .2, c[2] + top + .2), mat, vox)
china = lambda c: Mat('china', c, .12, 0, Coat_Weight=1).m
def mug(x, y, s, colour, words=None): pot('mug', [(.0, 0), (1.55, 0), (1.7, .15), (1.75, 4.0), (1.62, 4.05), (1.55, .4), (0, .35)] if False else [(1.5, 0), (1.7, .2), (1.75, 4.0), (1.6, 4.0), (1.5, .5), (0, .4)], (x, y, 0), china(colour), .07 * s, (1.95, 2.1, 1.0, .24)); (text(words, .8, (x, y - 1.78, 2.1), plain('w', '#f7f3e8', .4), .01, 2.4) if words else None)
def jar(x, y, h, r, fill, label):
    pot('jar', [(r * .92, 0), (r, .2), (r, h * .86), (r * .8, h * .94), (r * .8, h)], (x, y, 0), plain('fill', fill, .7, 0, .5, 3, Coat_Weight=1), .08); pot('lid', [(r * .86, 0), (r * .9, .1), (r * .9, h * .12), (r * .8, h * .15)], (x, y, h), plain('lid', '#b98a4a', .5), .07); cubes('label', [(x - r * .62, x + r * .62, y - r - .05, y - r + .3, h * .3, h * .62)], plain('paper', '#f2ead6', .8)); text(label, h * .13, (x, y - r - .08, h * .46), plain('ink', '#33251c', .7), .005, r * 1.05)
def worktop(w, y0=-14, z=0.0, c='#d8c7a8'):
    m = Mat('worktop', c, .3, 0, Coat_Weight=.4); n = looped(m, w); m.set(Base_Color=m.mix(m.ramp(n(.25, 9, .7), (.4, 0.0), (.65, 1.0)), c, tuple(v * .72 for v in linear(c)[:3]) + (1,))); land('worktop', np.full((8, 8), z), w, 40, m.m, y0); cubes('front', [(-w, 2 * w, y0, y0 + .5, z - 40, z)], m.m)
def bottle(x, y, h, r, colour, cap, words): pot('bottle', [(r * .9, 0), (r, .3), (r, h * .55), (r * .8, h * .68), (r * .3, h * .82), (r * .28, h * .92)], (x, y, 0), Mat('sauce', colour, .15, 0, Coat_Weight=1).m, .08); pot('cap', [(r * .36, 0), (r * .36, h * .1), (r * .14, h * .2)], (x, y, h * .9), plain('cap', cap, .4), .06); cubes('label', [(x - r * .7, x + r * .7, y - r - .05, y - r + .3, h * .16, h * .46)], plain('paper', '#f7f0dc', .8)); text(words, h * .085, (x, y - r - .08, h * .31), plain('ink', '#a51d14', .6), .005, r * 1.2)
def fruit(x, y, r, colour, stalk=True, squash=.92): solid('fruit', lambda X, Y_, Z: ball((x, y, r * squash), (r, r, r * squash))(X, Y_, Z) + r * .16 * np.exp(-(length(X - x, Y_ - y) / (r * .3)) ** 2) * (Z > r), (x - r * 1.1, y - r * 1.1, -.1), (x + r * 1.1, y + r * 1.1, r * 2), plain('fruit', colour, .25, 0, .4, 1.5, Coat_Weight=.7), r * .05); (tubes('stalk', [beam((x, y, r * 1.6), (x + r * .12, y, r * 2.25), r * .05)], plain('stalk', '#4a3318', .8)) if stalk else None)
def kitchen_layer(name, ppm, top, haze, k, blur, build):
    INDOORS(); w = PW / ppm; build(np.random.default_rng(ppm), w); again([o for o in things() if o.name.split('.')[0] not in ('front',)], w); worktop(w); layer(name, ppm, top, haze, k, pitch=4, samples=28); blurred(name, blur)
def kitchen_sky():
    INDOORS(); m = Mat('tiles', '#e6ede6', .15, 0, Coat_Weight=1); b = m.node('TexBrick', 0, Vector=m.node('CombineXYZ', X=m.axis(0), Y=m.axis(2)), Color1=linear('#dfe9df'), Color2=linear('#c9dcd2'), Mortar=linear('#a59f92'), Scale=1.0, Brick_Width=2.0, Row_Height=1.0, Mortar_Size=.05); m.set(Base_Color=b); m.bump(b, .5, .05); cubes('wall', [(-20, 20, 1, 2, -10, 10)], m.m)
    white = plain('paint', '#f7f2e6', .5); cubes('window', [(1.0, 1.5, .6, 1.4, -1.5, 6), (7.5, 8.0, .6, 1.4, -1.5, 6), (1, 8, .6, 1.4, -1.8, -1.3), (4.35, 4.65, .7, 1.4, -1.5, 6), (1.3, 7.7, .7, 1.4, 2.2, 2.45), (.6, 8.4, -.2, 1.4, -2.0, -1.75)], white); cubes('day', [(1.4, 7.6, .9, .98, -1.4, 6)], glow('#cfeaff', 1.5)); cubes('trees', [(1.4, 7.6, .85, .9, -1.4, .1)], glow('#8fc06a', .9))
    for x, c in ((-6.6, '#d9803c'), (-5.0, '#8a9aa0'), (-3.6, '#d9803c'), (-2.2, '#3a3d42')): solid('pan', join(disc((x, .5, 1.2), .75, .16, .06), rod((x, .5, 1.8), (x, .5, 3.6), .08)), (x - .9, .2, .3), (x + .9, .8, 3.8), Mat('pan', c, .25, .9).m, .04)
    tubes('rack', [beam((-8, .5, 3.6), (-1.2, .5, 3.6), .07)], steel('#5a5a5e')); shoot('kitchen-sky', 16, 8, (0, 0, 1), 100, pitch=0, samples=32, post=lambda i: i.filter(ImageFilter.GaussianBlur(7)).convert('RGB'))
def kitchen_1():
    def build(rng, w):
        steel_ = Mat('chrome', '#c9ced2', .2, 1).m; red = Mat('red', '#c8281e', .15, 0, Coat_Weight=1).m
        x = 20; solid('toaster', join(cut(box((x, 0, 9), (12, 5, 8), 2.6), box((x, -1, 17), (8.5, .8, 3), .3), box((x, 2, 17), (8.5, .8, 3), .3)), box((x + 12.4, 0, 9), (.8, 1.4, .7), .3)), (x - 13, -6, 0), (x + 14, 6, 18), red, .35); solid('toast', box((x, -1, 17.5), (7.4, .6, 4), 1.4), (x - 8, -2, 13), (x + 8, 0, 22), plain('toast', '#b9793a', .9, 0, .5, .5), .25)
        x = 62; pot('kettle', [(8, 0), (9.5, 1), (8.6, 10), (6, 16), (5, 17)], (x, 0, 0), steel_, .35, (10, 9, 5.4, .9)); solid('spout', rod((x - 7, 0, 8), (x - 12, 0, 14), 2, 1), (x - 14, -3, 5), (x - 4, 3, 16), steel_, .3); solid('knob', ball((x, 0, 18.4), 1.5), (x - 2, -2, 16), (x + 2, 2, 20.5), matt_(), .2)
        x = 104; solid('mixer', melt(1.5, box((x, 0, 1.6), (12, 5, 1.4), 1), box((x - 8, 0, 9), (3, 3.4, 8), 1.6), rod((x - 8, 0, 19), (x + 8, 0, 19), 4.2, 3.4)), (x - 14, -7, 0), (x + 13, 7, 24), Mat('mint', '#8fcfb8', .15, 0, Coat_Weight=1).m, .4); pot('bowl', [(3.5, 0), (6, 3), (6.8, 9), (6.4, 9)], (x + 6, 0, 3), steel_, .35)
        x = 143; solid('breadbin', box((x, 0, 7), (13, 6, 7), 3), (x - 14, -7, 0), (x + 14, 7, 15), Mat('cream', '#e8dcb8', .25, 0, Coat_Weight=.6).m, .4); text('BREAD?', 5, (x, -6.1, 7.4), plain('ink', '#4a3a2c', .6), .05, 18)
    kitchen_layer('kitchen-1', 12, 30, '#efe4d0', .2, 5, build)
def matt_(): return plain('matt', '#1c1b1c', .6)
def kitchen_2():
    def build(rng, w):
        jar(8, 0, 13, 4.2, '#e6c98a', 'PASTA'); jar(18, 1, 11, 3.8, '#6b3f20', 'COFFEE'); jar(27, 0, 9.5, 3.6, '#f2ece0', 'SUGAR'); jar(36, 1.5, 8.5, 3.4, '#8a5a34', 'DUST')
        pot('bowl', [(4, 0), (5, .4), (9, 5), (8.6, 5.2)], (53, 2, 0), china('#2f6f9a'), .22)
        for dx, dy, z, c in ((-3.5, 0, 4.4, '#d9641c'), (3.4, 0, 4.6, '#c4261c'), (0, -1.5, 5.0, '#7a9a24'), (0, 2.5, 7.4, '#d9641c')): solid('fruit', ball((53 + dx, 2 + dy, z + 1.2), 3), (49 + dx, -2 + dy, z - 2), (57 + dx, 6 + dy, z + 4.6), plain('fruit', c, .3, 0, .4, .8, Coat_Weight=.6), .2)
        solid('banana', join(*[turn(rod((53 + 5 * math.cos(a) - 1, 1 + i, 9 + 4.4 * math.sin(a)), (53 + 5 * math.cos(a + .3) - 1, 1 + i, 9 + 4.4 * math.sin(a + .3)), .95), 0) for i in (-.6, 1.0) for a in np.arange(.5, 2.4, .3)]), (45, -1.5, 8), (60, 4, 15), plain('banana', '#e8c02a', .4, 0, .3, 1.5), .2)
        pot('utensils', [(3.6, 0), (4, .3), (4, 9), (3.6, 9)], (76, 0, 0), china('#e6dcc8'), .2)
        for a, k in ((-.35, 0), (-.1, 1), (.14, 0), (.36, 2)): p = (76, 0, 3); d = (math.sin(a), 0, math.cos(a)); e = tuple(p[i] + d[i] * 14 for i in range(3)); solid('spoon', melt(.5, rod(p, e, .42), ball(e, (1.7, .6, 2.4)) if k != 1 else box(e, (1.6, .25, 2.6), .2)), (p[0] - 9, -2, 2), (p[0] + 9, 2, 21), grain('#a8743c') if k != 2 else steel(), .2)
        solid('box', box((93, 0, 8.5), (5.5, 2, 8.5), .15), (87, -2.4, -.2), (99, 2.4, 17.4), Mat('cereal', '#e8571c', .5, 0).m, .16); text('SOGGY', 3.6, (93, -2.15, 12.6), plain('w', '#fff3d2', .5), .03, 9.6); text('LOOPS', 3.6, (93, -2.15, 9), plain('w', '#ffd21c', .5), .03, 9.6); solid('hoops', join(*[ring((93 + dx, -2.1, 4 + dz), 1.1, .42) for dx, dz in ((-2.6, 0), (0, .7), (2.6, -.2), (-1.3, -1.6), (1.4, -1.5))]), (88, -3, .8), (98, -1.6, 7), plain('hoop', '#d8a04a', .7), .11)
    kitchen_layer('kitchen-2', 20, 21, '#eadcc6', .12, 3.2, build)
def kitchen_3():
    def build(rng, w):
        mug(6, 0, 1, '#2f7a6a', 'NO.2 DAD'); mug(12, 2, 1, '#c8402c'); bottle(19.5, 0, 9.5, 1.7, '#b3170f', '#f2ece0', 'KETCHUP'); bottle(24, 1, 8.2, 1.5, '#d9a90e', '#d9a90e', 'MUSTARD'); fruit(31, 0, 2.1, '#c8201a'); fruit(35.4, 1, 2.0, '#d2481c')
        solid('milk', join(box((43, 0, 3.6), (2.1, 2.1, 3.6), .1), slab([(40.9, 7.1), (45.1, 7.1), (43.2, 9.1), (43.2, 9.7), (42.8, 9.7), (42.8, 9.1)], 2.1, .08)), (40.6, -2.4, -.1), (45.4, 2.4, 10), plain('carton', '#f4f6f8', .5), .08); text('MILK', 1.6, (43, -2.15, 4.8), plain('b', '#1f5fae', .5), .02, 3.4); text('PROBABLY', .7, (43, -2.15, 3.3), plain('b', '#1f5fae', .5), .02, 3.4)
        for i, x in enumerate((50.5, 54.6)): pot('shaker', [(1.2, 0), (1.3, .2), (1.0, 3.6), (1.05, 4.2), (.6, 4.7)], (x, 0, 0), Mat('sh', ('#e8eef0', '#2e2a28')[i], .08, 0, Coat_Weight=1).m, .06); text('SP'[i], 1.2, (x, -1.25, 1.9), plain('l', ('#33251c', '#f2ead6')[i], .5), .01)
        solid('butter', box((62, 0, 1.3), (3, 1.6, .95), .15), (58.5, -2, .2), (65.5, 2, 2.6), plain('butter', '#f2d56a', .4, 0, .1), .07); solid('dish', box((62, 0, .2), (4, 2.3, .18), .15), (57.5, -2.6, -.1), (66.5, 2.6, .5), china('#dfe8ec'), .07)
    kitchen_layer('kitchen-3', 30, 13.5, '#e6d4b8', .06, 1.5, build)
def kitchen_4():
    def build(rng, w):
        tubes('fork', [beam((3, 0, .25), (9, .3, .3), .16, .24)] + [beam((9, d, .3), (10.6, d, .34), .07) for d in (-.3, -.1, .1, .3)], steel('#c9ced2'))
        for i, (x, z) in enumerate(((14, 0), (15.1, 0), (14.55, 1.02), (18.4, 0))): solid('sugar', bumpy(box((x, 0, z + .5), (.48, .48, .48), .08), .06, .02, i), (x - .6, -.6, z - .1), (x + .6, .6, z + 1.1), plain('sugar', '#fbf8f0', .7, 0, .1, 12), .035)
        for x, r in ((23, .95), (25.1, .85), (27.2, .9)): fruit(x, 0, r, '#cf2417', False); leaves('leaf', np.random.default_rng(1).normal(0, .16, (40, 3)) * [1, 1, .2] + [x, 0, r * 1.75], rng, .3, leaf_mat('g', '#2f5a1c', '#5a8a2c'))
        solid('egg', ball((33, 0, 1.25), (.95, .95, 1.25)), (32, -1, -.1), (34, 1, 2.6), plain('egg', '#d9a878', .5, 0, .15, 6), .05); pot('eggcup', [(.7, 0), (.75, .1), (.3, .4), (.9, 1.1), (.8, 1.1)], (33, 0, -.1), china('#3a7fae'), .045)
        solid('garlic', lambda X, Y_, Z: ball((38, 0, .75), (.9, .9, .8))(X, Y_, Z) + .06 * np.cos(np.arctan2(Y_, X - 38) * 8) * (Z < 1.4), (37, -1, -.1), (39, 1, 1.9), plain('garlic', '#efe6d8', .6), .05); tubes('sprout', [beam((38, 0, 1.4), (38.1, 0, 2.2), .16, .08)], plain('g', '#e2d6bc', .7))
        solid('biscuits', join(*[bumpy(disc((44 + (i % 2) * .15, 0, .2 + i * .36), 1.2, .17, .08, 2), .2, .02, i) for i in range(5)]), (42.6, -1.5, -.05), (45.6, 1.5, 2.1), plain('biscuit', '#b9803c', .9, 0, .5, 5), .045); solid('crumbs', join(*[ball((rng.uniform(1, 50), rng.uniform(-1.5, 1), .06), rng.uniform(.05, .13)) for _ in range(50)]), (0, -2, -.05), (51, 1.3, .3), plain('crumb', '#a8743c', .9), .05)
    kitchen_layer('kitchen-4', 40, 7.0, None, 0, .5, build)
def kitchen_ground():
    INDOORS(); board = Mat('butcher', '#b98248', .3, 0, Coat_Weight=.35); n = looped(board, LONG); strip_ = board.math('FLOOR', board.math('MULTIPLY', board.axis(1), 2.4)); cell = board.node('TexWhiteNoise', 0, p_noise_dimensions='2D', Vector=board.node('CombineXYZ', X=board.math('FLOOR', board.math('ADD', board.math('DIVIDE', board.axis(0), 3.0), board.math('MULTIPLY', strip_, .5))), Y=strip_)); g = board.node('TexNoise', Vector=board.node('VectorMath', p_operation='MULTIPLY', i0=board.pos(), i1=(1.5, 14, 14)), Scale=1.6, Detail=8, Roughness=.7)
    board.set(Base_Color=board.mix(board.math('MULTIPLY', cell, .7), board.ramp(g, (.3, '#7a4a20'), (.5, '#b8803f'), (.72, '#d9a866')), '#8a5226')); board.bump(g, .15, .01); land('top', np.zeros((8, 8)), LONG, BACK - FRONT, board.m, FRONT); solid('edge', box((LONG / 2, FRONT + .2, -.42), (LONG, .28, .42), .09), (-.5, FRONT - .12, -.9), (LONG + .5, FRONT + .3, .02), board.m, .035); land('far', np.full((8, 8), -.002), LONG, 5, board.m, BACK)
    doors((-.95, -5.9), 0); strip('kitchen-ground')
def doors(z, seed):
    """Cupboards, seen from the height of the worktop's edge."""
    body = Mat('cupboard', '#3f7f7a', .35, 0, Coat_Weight=.4).m; dark = plain('dark', '#14201f', .9); brass = plain('brass', '#c8932f', .22, 1, .2); y = FRONT + .1; cubes('carcass', [(0, LONG, y + .1, y + .4, -30, 20)], dark)
    for i in range(4):
        a, b = i * 6 + .06, i * 6 + 5.94; m = (a + b) / 2
        if seed == 0:  # A drawer, then the top of a door.
            for lo, hi in ((-2.9, -1.1), (-9, -3.05)): solid('front', cut(box((m, y, (lo + hi) / 2), ((b - a) / 2, .1, (hi - lo) / 2), .04), box((m, y - .12, (lo + hi) / 2), ((b - a) / 2 - .38, .06, (hi - lo) / 2 - .34), .03)), (a - .02, y - .14, max(lo, -6.4) - .02), (b + .02, y + .12, hi + .02), body, .035)
            solid('handle', join(rod((m - .9, y - .34, -2.0), (m + .9, y - .34, -2.0), .07), *[rod((m + d, y - .34, -2.0), (m + d, y - .05, -2.0), .055) for d in (-.75, .75)]), (m - 1.05, y - .45, -2.15), (m + 1.05, y, -1.85), brass, .02); solid('knob', ball((b - .6 if i % 2 == 0 else a + .6, y - .25, -4.4), .17), (a, y - .45, -4.6), (b, y, -4.2), brass, .025)
        else: solid('front', cut(box((m, y, 0), ((b - a) / 2, .1, 9), .04), box((m, y - .12, 0), ((b - a) / 2 - .38, .06, 8.7), .03)), (a - .02, y - .14, -6.4), (b + .02, y + .12, .5), body, .035)
    if seed == 0:
        cubes('towel', [(13.6, 15.4, y - .42, y - .36, -5.6, -1.95)], cloth_('#d8503c')); cubes('towelline', [(13.6, 15.4, y - .43, y - .35, z_, z_ + .12) for z_ in (-5.2, -4.9)], cloth_('#f2ead6')); cubes('note', [(3.6, 5.0, y - .13, y - .11, -5.0, -3.8)], plain('note', '#ffe27a', .8)); text('MICE?', .4, (4.3, y - .14, -4.4), plain('ink', '#2a2a55', .7), .003, 1.1)
def kitchen_bank(): INDOORS(); doors(None, 1); strip('kitchen-bank', DEEP, 0, '#0e1a19')

# ---------- a wooden rollercoaster ----------
def stripes(a='#d8332a', b='#f7ecd6', n=6.0, axis=0):
    m = Mat('stripes', a, .8); k = m.math('GREATER_THAN', m.math('FRACT', m.math('MULTIPLY', m.axis(axis), n)), .5); return m.set(Base_Color=m.mix(k, a, b)).m
def bulbs(points, r, colour='#ffdc8a', s=5): pts = np.array(points); v, f = icosphere(1); return mesh('bulbs', (pts[:, None] + v[None] * r).reshape(-1, 3), (np.arange(len(pts))[:, None, None] * len(v) + f).reshape(-1, 3), glow(colour, s), True)
def big_top(x, y, z, r, h, a='#d8332a', b='#f7ecd6'):
    m = Mat('canvas', a, .8); ang = m.math('ARCTAN2', m.math('SUBTRACT', m.axis(1), y), m.math('SUBTRACT', m.axis(0), x)); m.set(Base_Color=m.mix(m.math('GREATER_THAN', m.math('FRACT', m.math('MULTIPLY', ang, 12 / 6.2832)), .5), a, b)); g = lambda X, Y_, Z: length(X - x, Y_ - y)
    prof = lambda Z: np.interp(Z - z, [0, h * .42, h * .44, h * .6, h * .8, h], [r, r, r * 1.08, r * .62, r * .24, .02]); solid('tent', lambda X, Y_, Z: np.maximum((g(X, Y_, Z) - prof(Z)) * .6, np.abs(Z - z - h / 2) - h / 2), (x - r * 1.2, y - r * 1.2, z - .1), (x + r * 1.2, y + r * 1.2, z + h), m.m, r * .045); tubes('pole', [beam((x, y, z + h * .95), (x, y, z + h * 1.2), r * .02)], steel()); cubes('flag', [(x, x + r * .3, y - .02, y + .02, z + h * 1.1, z + h * 1.2)], plain('flag', '#ffcf1a', .8)); bulbs([(x + r * 1.1 * math.cos(q), y + r * 1.1 * math.sin(q), z + h * .44) for q in np.arange(40) * .157], r * .025)
def ferris(x, y, z, r):
    white = plain('white', '#f4e8e0', .5); segs = []; seat = []
    for d in (-.05, .05):
        for q in np.arange(24) * .2618: segs += [beam((x, y + d * r, z), (x + r * math.cos(q), y + d * r, z + r * math.sin(q)), r * .008), beam((x + r * math.cos(q), y + d * r, z + r * math.sin(q)), (x + r * math.cos(q + .2618), y + d * r, z + r * math.sin(q + .2618)), r * .014), beam((x + r * .6 * math.cos(q), y + d * r, z + r * .6 * math.sin(q)), (x + r * .6 * math.cos(q + .2618), y + d * r, z + r * .6 * math.sin(q + .2618)), r * .008)]
        segs += [beam((x, y + d * 3 * r, z), (x + s_ * r * .5, y + d * 4 * r, z - r * 1.15), r * .025) for s_ in (-1, 1)]
    tubes('wheel', segs, white); bulbs([(x + k * r * math.cos(q), y - .07 * r, z + k * r * math.sin(q)) for q in np.arange(72) * .0873 for k in (1.0,)] + [(x + k * r * math.cos(q), y - .07 * r, z + k * r * math.sin(q)) for q in np.arange(12) * .5236 for k in np.arange(.15, 1, .12)], r * .016, '#ffb0e0', 5)
    for i, q in enumerate(np.arange(12) * .5236): cx, cz = x + r * math.cos(q), z + r * math.sin(q) - r * .07; solid('gondola', melt(r * .02, cut(ball((cx, y, cz), (r * .085, r * .07, r * .06)), box((cx, y, cz + r * .06), (r * .2, r * .2, r * .055), .01)), rod((cx, y, cz + r * .055), (cx, y, cz + r * .1), r * .075, r * .01)), (cx - r * .12, y - r * .1, cz - r * .08), (cx + r * .12, y + r * .1, cz + r * .13), Mat('g', ('#ff4a5a', '#ffcf1a', '#38c8d8', '#8a5ae0')[i % 4], .3, 0, Coat_Weight=1).m, r * .012)
def coaster(w, f, y, floor, step, white, r=.09):
    """A line of track on its trestle, seen from far off. f gives the height at x; both ends must meet."""
    xs = np.arange(0, w + step * .5, step); segs = []
    for a, b in zip(xs, xs[1:]):
        for d in (0, 1.2): segs += [beam((a, y + d, f(a)), (b, y + d, f(b)), r * 1.7), beam((a, y + d, floor), (a, y + d, f(a)), r)]
        for z in np.arange(floor, max(f(a), f(b)), step * 1.4):
            for d in (0,): segs += [beam((a, y + d, min(z, f(a))), (b, y + d, min(z, f(b))), r * .7), beam((a, y + d, min(z, f(a))), (b, y + d, min(z + step * 1.4, f(b))), r * .55)]
    tubes('trestle', segs, white, 5)
def ground_(w, c, z=0.0, d=60): m = Mat('grass', c, .95); n = looped(m, w); m.set(Base_Color=m.ramp(n(.3, 8, .7), (.35, tuple_hex(c, .6)), (.6, c), (.8, tuple_hex(c, 1.4)))); land('ground', np.full((8, 8), z), w, d, m.m, -1); cubes('front', [(-w, 2 * w, -1.2, -.8, z - 40, z)], m.m)
def fair(name, ppm, top, haze, k, build, c='#5a6a34'):
    FAIR(); w = PW / ppm; build(np.random.default_rng(int(ppm)), w); again(things(), w); ground_(w, c); layer(name, ppm, top, haze, k, pitch=4, samples=30)
def funfair_sky(): sky('funfair-sky', [(0, '#5a78d0'), (.22, '#9a94e0'), (.42, '#f0a8c8'), (.6, '#ffc0a0'), (.75, '#ffe0a8'), (1, '#fff0c0')], (.66, .6, '#fff6d0', .3), cirrus)
def funfair_1():
    def build(rng, w): ferris(w * .22, 20, 15, 12.5); ferris(w * .74, 34, 9, 7); coaster(w, lambda x: 9 + 6.5 * math.sin(x * 6.2832 / w * 3 + 1) + 2.5 * math.sin(x * 6.2832 / w * 5), 28, 0, 1.7, plain('w', '#f0dcd8', .6), .11); big_top(w * .52, 10, 0, 9, 14, '#8a4ac0', '#ffe6c8'); big_top(w * .9, 12, 0, 7, 11)
    fair('funfair-1', 15, 31.5, '#ffc4b4', .42, build)
def funfair_2():
    def build(rng, w):
        x = w * .16; m = Mat('helter', '#f7ecd6', .5); q = m.math('ADD', m.math('MULTIPLY', m.axis(2), .5), m.math('MULTIPLY', m.math('ARCTAN2', m.math('SUBTRACT', m.axis(1), 8.0), m.math('SUBTRACT', m.axis(0), x)), 1 / 6.2832)); m.set(Base_Color=m.mix(m.math('GREATER_THAN', m.math('FRACT', q), .5), '#e0352a', '#f7ecd6')); solid('helter', join(rod((x, 8, 0), (x, 8, 14), 2.6, 1.5), rod((x, 8, 14.6), (x, 8, 18), 2.3, .05)), (x - 3, 5, 0), (x + 3, 11, 18.2), m.m, .12); tubes('slide', [beam((x + (3.2 - z * .09) * math.cos(z * .95), 8 + (3.2 - z * .09) * math.sin(z * .95), z), (x + (3.2 - (z + .25) * .09) * math.cos((z + .25) * .95), 8 + (3.2 - (z + .25) * .09) * math.sin((z + .25) * .95), z + .25), .5) for z in np.arange(.4, 13.5, .25)], Mat('slide', '#ffcf1a', .25, 0, Coat_Weight=1).m)
        x = w * .44; big_top(x, 8, 0, 6.5, 9.5, '#1f8a9a', '#fff0d0'); x = w * .68; tubes('tower', [beam((x + a, 9 + b, 0), (x + a, 9 + b, 21), .16) for a in (-1, 1) for b in (-1, 1)] + [beam((x - 1, 8, z), (x + 1, 8, z + 1.4), .09) for z in np.arange(0, 20, 1.4)], plain('t', '#7a4ae0', .5)); solid('ring', cut(disc((x, 9, 13), 3.2, .7, .2, 2), disc((x, 9, 13), 1.6, 1, .1, 2)), (x - 3.4, 5.6, 12), (x + 3.4, 12.4, 14), Mat('r', '#ff4a8a', .3, 0, Coat_Weight=1).m, .12); bulbs([(x + a, 7.8, z) for a in (-1, 1) for z in np.arange(.5, 21, .7)], .13, '#8affea'); text('REGRET', 2.0, (x, 7.5, 22.2), glow('#ffcf1a', 4), .1, 7)
        coaster(w, lambda x: 7.5 + 4.6 * math.sin(x * 6.2832 / w * 2 + 3.6) + 2 * math.sin(x * 6.2832 / w * 5 + 1), 16, 0, 1.3, plain('w', '#f7e6dc', .6), .09)
        for q in (.3, .84): tree_ball(rng, w * q, 5, 2.6)
    fair('funfair-2', 21, 24, '#f0a8a0', .24, build)
def tree_ball(rng, x, y, r, c='green'):
    n = 5000 if QUICK else 14000; p = rng.normal(size=(n, 3)); p /= np.linalg.norm(p, axis=1)[:, None]; p *= rng.uniform(.6, 1.0, (n, 1)) ** .4 * r * (1 + .12 * np.sin(p[:, :1] * 7 + p[:, 2:] * 5)); leaves('leaves', p + [x, y, r * 1.5], rng, r * .06, leaf_mat('leaf', *AUTUMN[c])); tubes('trunk', [beam((x, y, 0), (x, y, r * 1.3), r * .12, r * .08)], bark())
STALLS = (('HOT DOGS', '#d8332a'), ('WIN A FISH', '#1f8a9a'), ('CANDY', '#d84a9a'), ('GUESS', '#e0a01a'), ('REFUNDS: NO', '#5a4ac0'))
def stall(x, y, s, words, c):
    cubes('box', [(x - 2.6 * s, x + 2.6 * s, y, y + 2 * s, 0, 1.1 * s), (x - 2.6 * s, x - 2.4 * s, y, y + 2 * s, 0, 3 * s), (x + 2.4 * s, x + 2.6 * s, y, y + 2 * s, 0, 3 * s)], plain('paint', c, .6)); cubes('inside', [(x - 2.5 * s, x + 2.5 * s, y + 1.8 * s, y + 1.9 * s, 0, 3.2 * s)], glow('#ffcf8a', .8)); solid('awning', lambda X, Y_, Z: np.maximum(np.maximum(np.abs(Z - 3.3 * s - (Y_ - y) * .5) - .08 * s, np.abs(X - x) - 2.9 * s), np.abs(Y_ - y - .2 * s) - 1.4 * s), (x - 3 * s, y - 1.4 * s, 2.3 * s), (x + 3 * s, y + 1.8 * s, 4.4 * s), stripes(c, '#fff4dc', 1.1 / s), .06 * s); cubes('sign', [(x - 2.3 * s, x + 2.3 * s, y - .1, y, 3.9 * s, 4.9 * s)], plain('sign', '#fff4dc', .6)); text(words, .75 * s, (x, y - .14, 4.4 * s), plain('ink', c, .5), .02, 4.2 * s); bulbs([(x + a * s, y - .14, z * s) for a in np.arange(-2.3, 2.4, .42) for z in (3.86, 4.94)], .07 * s)
    solid('prizes', join(*[ball((x + d * s, y + 1.2 * s, 1.5 * s + (i % 2) * .5 * s), .32 * s) for i, d in enumerate(np.linspace(-2, 2, 8))]), (x - 2.5 * s, y + .8 * s, 1.1 * s), (x + 2.5 * s, y + 1.6 * s, 2.5 * s), plain('toys', '#f0a0c0', .8, 0, .5, 2), .06 * s)
def lights(w, z, y, sag, n, r=.07):
    pts = []; seg = []
    for i in range(n):
        a, b = i * w / n, (i + 1) * w / n; q = [(a + (b - a) * t, y, z - sag * 4 * t * (1 - t)) for t in np.linspace(0, 1, 15)]; seg += [beam(u, v, .015) for u, v in zip(q, q[1:])]; pts += q[1:-1]; seg.append(beam((a, y, 0), (a, y, z), .07))
    tubes('wires', seg, plain('wire', '#3a2a34', .8)); [bulbs(pts[i::3], r, c, 5) for i, c in enumerate(('#ffdc8a', '#ff8ab0', '#8ae8ff'))]
def funfair_3():
    def build(rng, w):
        for i, (n, c) in enumerate(STALLS): stall((i + .5) * w / 5, 4, 1.25, n, c)
        lights(w, 7.6, 1, 1.3, 5, .1)
        for q in (.2, .6): tree_ball(rng, w * q, 7, 1.9)
    fair('funfair-3', 30, 13, '#e08a90', .12, build, '#6a6a3a')
def funfair_4():
    def build(rng, w):
        cubes('fence', [(x, x + .16, 0, .05, 0, 1.25 + .12 * math.sin(x * 9)) for x in np.arange(0, w - .1, w / round(w / .3))] + [(0, w, .05, .1, z, z + .1) for z in (.35, .95)], plain('white', '#f7ecdc', .7, 0, .5)); lights(w, 4.2, -.4, .7, 6, .06)
        for i in range(5):
            x = (i + .3) * w / 5; c = ('#ff4a5a', '#ffcf1a', '#38c8d8', '#8a5ae0', '#ff8ac0'); pts = [(x + rng.normal(0, .45), .8 + rng.normal(0, .2), 2.7 + rng.normal(0, .4)) for _ in range(6)]; tubes('string', [beam((x, .8, .6), p, .012) for p in pts], plain('s', '#f0e8e0', .8))
            for j, p in enumerate(pts): solid('balloon', melt(.05, ball(p, (.36, .36, .44)), ball((p[0], p[1], p[2] - .46), .05)), tuple(v - .55 for v in p), tuple(v + .55 for v in p), Mat('b', c[(i + j) % 5], .12, 0, Coat_Weight=1, Subsurface_Weight=.2).m, .035)
        blades('grass', np.stack([rng.uniform(0, w, 26000), rng.uniform(-.8, .2, 26000), np.zeros(26000)], -1), rng, .4, .03, leaf_mat('g', *GRASS['lush']), lean=.4)
    fair('funfair-4', 42, 6.6, '#c87a80', .05, build, '#4a5a2c')
def trestle(z0, z1, white, rust):
    segs = []; p = 1.5; ys = (FRONT + .1, BACK - .1)
    for i in range(16):
        x = i * p
        for y in ys: segs.append(beam((x, y, z0), (x, y, z1), .085))
        for k, z in enumerate(np.arange(math.ceil(z1 / p) * p, z0 + .01, p)):
            for y in ys: segs += [beam((x, y, z), (x + p, y, z), .06)] + ([beam((x, y, z), (x + p, y, z + p), .045)] if (i + k) % 2 else [beam((x + p, y, z), (x, y, z + p), .045)])
            segs.append(beam((x, ys[0], z), (x, ys[1], z), .06))
    tubes('trestle', segs, white, 8); solid_bolts = [(s[0][0], ys[0] - .09, s[0][2]) for s in segs if abs(s[0][1] - ys[0]) < .01]; v, f = icosphere(1); q = np.array(sorted(set(solid_bolts))); mesh('bolts', (q[:, None] + v[None] * .028).reshape(-1, 3), (np.arange(len(q))[:, None, None] * len(v) + f).reshape(-1, 3), rust, True)
def peeling(): return paint('white', '#f2e8dc', .42, .35, -9)
def funfair_ground():
    FAIR(); rng = np.random.default_rng(3); planks = grain('#a8703c'); n = 60; p = LONG / n; cubes('deck', [(i * p + .012, i * p + p - .012, FRONT - rng.uniform(0, .1), BACK + rng.uniform(0, .15), -.13, -.02 + rng.uniform(-.008, .008)) for i in range(n)], planks)
    red = Mat('rail', '#c8281e', .3, .2, Coat_Weight=.8).m; steel_ = steel('#a9adb4'); cubes('rails', [(0, LONG, y - .07, y + .07, -.03, .0) for y in (FRONT + .3, BACK - .35)], steel_); cubes('stringer', [(0, LONG, FRONT - .06, FRONT + .08, -.42, -.13), (0, LONG, BACK - .1, BACK + .05, -.42, -.13)], red)
    posts = [(i * 1.5 - .04, i * 1.5 + .04, BACK + .02, BACK + .1, -.1, .62) for i in range(16)]; cubes('posts', posts, peeling()); cubes('handrail', [(0, LONG, BACK, BACK + .12, .58, .66), (0, LONG, BACK + .03, BACK + .09, .25, .31)], peeling()); bulbs([(x, FRONT - .1, -.27) for x in np.arange(.25, LONG, .5)], .05, '#ffdc8a', 5)
    trestle(-.4, -40, peeling(), steel('#6a3a20')); cubes('sign', [(9.4, 12.4, FRONT - .12, FRONT - .04, -1.9, -.85), (19.0, 21.6, FRONT - .12, FRONT - .04, -3.3, -2.5)], plain('sign', '#ffd84a', .6, 0, .5)); text('KEEP ARMS', .42, (10.9, FRONT - .14, -1.17), plain('ink', '#231a1c', .6), .003, 2.6); text('(ATTACHED)', .3, (10.9, FRONT - .14, -1.6), plain('ink', '#231a1c', .6), .003, 2.4); text('BUILT 1911', .36, (20.3, FRONT - .14, -2.9), plain('ink', '#231a1c', .6), .003, 2.3); strip('funfair-ground')
def funfair_bank():
    FAIR(); trestle(6, -40, peeling(), steel('#6a3a20')); strip('funfair-bank', 6.0, 0)

if __name__ == '__main__':
    for n in sys.argv[1:]: globals()[n]()
