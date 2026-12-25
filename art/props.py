"""Roadside scenery, each standing at z = 0. Usage: python art/props.py [names]"""
import sys, zlib
from nature import *

def prop(w, h, **scene):
    """Registers a prop: its picture is w x h metres, standing on the bottom edge."""
    def reg(f):
        def make():
            reset(**scene); f(np.random.default_rng(zlib.crc32(f.__name__.encode())))
            low = .1  # A little below ground, so roots and grass are not cut off.
            def soften(img):  # Lets things on the near bank melt into it.
                a = np.array(img).astype(float); n = len(a); a[..., 3] *= np.clip((n - np.arange(n)) / (n * .2), 0, 1)[:, None]; return Image.fromarray(a.astype(np.uint8))
            shoot(f.__name__.replace('_', '-'), w, h, (0, 0, (h / 2 - low) / math.cos(PITCH)), post=soften if f.__name__.startswith('fg_') else None)
        make.key = f.__name__.replace('_', '-'); ALL[make.key] = make; return f
    return reg
ALL = {}
SNOW = dict(sun=3.2, sky=.8, warm=False)
wood = lambda c='#8a7660': grain(c)
def grain(c):
    m = Mat('wood', c, .85); n = m.node('TexNoise', Vector=m.node('VectorMath', p_operation='MULTIPLY', i0=m.pos(), i1=(3, 22, 22)), Scale=1.6, Detail=8, Roughness=.7, Distortion=.4)
    m.set(Base_Color=m.ramp(n, (.3, tuple_hex(c, .35)), (.5, c), (.72, tuple_hex(c, 1.3)))); return m.bump(n, .6, .01).m
def upright(c):
    m = Mat('post', c, .85); n = m.node('TexNoise', Vector=m.node('VectorMath', p_operation='MULTIPLY', i0=m.pos(), i1=(22, 22, 3)), Scale=1.6, Detail=8, Roughness=.7, Distortion=.4)
    m.set(Base_Color=m.ramp(n, (.3, tuple_hex(c, .35)), (.5, c), (.72, tuple_hex(c, 1.3)))); return m.bump(n, .6, .01).m
def tuft(rng, x=0, n=260, spread=.3, h=.35, kind='dry'): blades('tuft', np.stack([rng.normal(x, spread, n), rng.normal(0, .15, n), np.zeros(n)], -1), rng, h, .014, leaf_mat('grass', *GRASS[kind]))

for i, k in enumerate(('orange', 'red', 'gold')):
    def f(rng, k=k, i=i): tree((5, 12, 21)[i], 5.4, AUTUMN[k], 6000 if QUICK else 38000, .068, loose=.015); tuft(rng, 0, 300, .4)
    f.__name__ = 'tree_' + k; prop(5.8, 5.8)(f)
@prop(2.6, 1.6)
def bush(rng):
    segs = []; pts = []
    for _ in range(60):
        a = rng.uniform(0, 3.14); d = np.array([math.cos(a) * .95, rng.normal(0, .35), math.sin(a) * .9 + .25]); p = np.array([rng.normal(0, .3), 0, 0]); q = p + d * rng.uniform(.6, 1.05); segs.append((p, q, .012, .004)); pts += [p + (q - p) * t for t in np.linspace(.35, 1, 8)]
    tubes('twigs', segs, bark()); pts = np.array(pts); at = pts[rng.integers(0, len(pts), 11000)] + rng.normal(0, .09, (11000, 3)); at[:, 2] = np.abs(at[:, 2]) * .95; leaves('leaves', at, rng, .036, leaf_mat('leaf', *AUTUMN['green'])); tuft(rng, 0, 500, .7, .3)
@prop(2.0, 1.7)
def hay(rng):
    m = Mat('hay', '#b8964a', .95); m.set(Base_Color=m.ramp(m.noise(18, 8, .7), (.3, '#6b4f1e'), (.5, '#b08b3e'), (.7, '#dcc07a'))); solid('bale', lambda x, y, z: disc((0, .1, .74), .74, .55, .08)(x, y, z) + .012 * np.sin(length(x, z - .74) * 75 + np.arctan2(z - .74, x)), (-.8, -.6, -.05), (.8, .8, 1.55), m.m, .011)
    a = rng.uniform(0, 6.283, 9000); r = np.sqrt(rng.uniform(0, 1, 9000)) * .75; p = np.stack([r * np.cos(a), np.full(9000, -.45), .74 + r * np.sin(a)], -1); blades('straw', p, rng, .12, .006, leaf_mat('straw', '#7a5c24', '#b8964a', '#e2c98a'), lean=.9, up=(0, -.5, .2))
    q = np.stack([.75 * np.cos(a), rng.uniform(-.45, .6, 9000), .74 + .75 * np.sin(a)], -1); blades('straw', q, rng, .09, .006, leaf_mat('straw', '#7a5c24', '#b8964a', '#e2c98a'), lean=.9); tuft(rng, 0, 500, .6, .22)
@prop(4.0, 1.6)
def fence(rng):
    for x in (-1.55, 0, 1.5): solid('post', bumpy(turn(box((x, 0, .55), (.055, .05, .68), .012), rng.normal(0, .05), about=(x, 0, 0)), .1, .006, int(x * 7 + 20)), (x - .2, -.1, -.15), (x + .2, .1, 1.3), upright('#7d6c58'), .009)
    for z, a in ((.95, .012), (.6, -.03), (.26, .02)): solid('rail', bumpy(turn(box((0, -.065, z), (1.9, .018, .062), .008), a, about=(0, 0, z)), .3, .008, int(z * 30)), (-2, -.12, z - .15), (2, 0, z + .15), wood('#8a7862'), .009)
    for x in (-1.5, -.6, .4, 1.4): tuft(rng, x, 220, .3, .42)
@prop(2.6, 3.0)
def scarecrow(rng):
    solid('pole', join(rod((0, .05, -.1), (0, .05, 2.1), .04), rod((-.95, .05, 1.62), (.95, .05, 1.6), .032)), (-1.05, -.05, -.1), (1.05, .15, 2.2), upright('#6d5842'), .009)
    m = Mat('denim', '#3d5068', .95); m.set(Base_Color=m.mix(m.ramp(m.noise(7, 7), (.4, 0.0), (.7, .8)), '#41566f', '#6a6353')); m.bump(m.noise(120, 2), .4, .003)
    coat = lambda x, y, z: bumpy(melt(.09, slab(smooth_outline([(-.26, 1.7), (.26, 1.7), (.33, 1.2), (.42, .62), (-.4, .6), (-.32, 1.2)]), .13, .06), rod((-.2, 0, 1.62), (-.86, 0, 1.52), .1, .085), rod((.2, 0, 1.62), (.86, 0, 1.5), .1, .085)), .11, .018, 3)(x, y, z) + .01 * np.sin(x * 38 + z * 5) * (z < 1.3)
    solid('coat', coat, (-1, -.25, .5), (1, .25, 1.85), m.m, .01); solid('patch', box((.12, -.17, 1.05), (.09, .012, .08), .01), (0, -.2, .9), (.25, -.12, 1.2), cloth_('#8a4a1e'), .006)
    sack = Mat('sack', '#a98d60', .95); w = sack.math('MULTIPLY', sack.node('TexWave', 1, Vector=sack.pos(), Scale=30), sack.node('TexWave', 1, p_bands_direction='Z', Vector=sack.pos(), Scale=30)); sack.set(Base_Color=sack.mix(sack.noise(8, 6), '#7d6640', '#c4a878')); sack.bump(w, .5, .006)
    solid('head', bumpy(melt(.04, ball((0, 0, 2.02), (.2, .18, .23)), ball((0, 0, 1.78), (.09, .09, .06))), .09, .012, 5), (-.3, -.25, 1.7), (.3, .25, 2.3), sack.m, .009)
    solid('tie', ring((0, 0, 1.8), .092, .016, axis=2), (-.13, -.13, 1.76), (.13, .13, 1.84), grain('#6b5232'), .006); ink = plain('thread', '#120e0b', .8)
    X = [rod((e - .035, -.185, 2.08 + s * .035), (e + .035, -.185, 2.08 - s * .035), .008) for e in (-.075, .085) for s in (-1, 1)]; mouth = path([(-.1 + i * .04, -.18 + .1 * (i / 2.5 - 1) ** 2 * .2, 1.92 + .022 * (i % 2)) for i in range(6)], .007)
    solid('face', join(*X, mouth), (-.15, -.22, 1.85), (.15, -.12, 2.15), ink, .004)
    hat = plain('hat', '#3a2a1c', .95, 0, .4); solid('hat', bumpy(melt(.03, turn(disc((0, 0, 2.18), .36, .018, .012, 2), .07, about=(0, 0, 2.18)), rod((0, 0, 2.2), (.02, 0, 2.4), .19, .14)), .15, .012, 8), (-.45, -.4, 2.05), (.45, .4, 2.6), hat, .009)
    st = leaf_mat('straw', '#7a5c24', '#b8964a', '#e2c98a')
    for x, d in ((-.92, -1), (.92, 1)): blades('straw', np.stack([np.full(130, x), rng.normal(0, .04, 130), rng.normal(1.52, .04, 130)], -1), rng, .28, .009, st, lean=.35, up=(d, 0, -.2))
    blades('straw', np.stack([rng.uniform(-.36, .36, 260), rng.normal(0, .06, 260), np.full(260, .63)], -1), rng, .25, .009, st, lean=.3, up=(0, 0, -1)); tuft(rng)
def cloth_(c): m = Mat('cloth', c, .95); return m.bump(m.noise(90, 3), .4, .003).m
@prop(4.8, 3.0)
def caravan(rng):
    line = smooth_outline([(-1.95, .5, 1), (-2.0, 1.2), (-1.93, 2.1), (-1.6, 2.42), (0, 2.5), (1.35, 2.42), (1.72, 2.05), (1.85, 1.1), (1.85, .5, 1)]); c = [paint('cream', '#dcd2bb', .5, .9, .45), paint('stripe', '#b4632c', .5, .7, .45)]
    ribs = lambda x, y, z: slab(line, .95, .1)(x, y, z) + .004 * np.sin(z * 55) * (np.abs(z - .85) < .3); wheelhole = disc((-.3, -.9, .42), .42, .3, .02); win = [box((-1.15, -.95, 1.6), (.45, .05, .3), .05), box((1.25, -.95, 1.62), (.27, .05, .27), .05)]; door = poly2([(.2, .6), (.2, 2.15), (.85, 2.15), (.85, .6)])
    solid('shell', cut(ribs, wheelhole, *win, lambda x, y, z: np.maximum(np.abs(door(x, z)) - .009, .9 - np.abs(y))), (-2.1, -1.0, .4), (1.95, 1.0, 2.6), c, .015, lambda x, y, z: ((z > 1.02) & (z < 1.18)).astype(int))
    solid('glass', join(*[box((a, -.915, b), (w, .01, h), .01) for a, b, w, h in ((-1.15, 1.6, .46, .31), (1.25, 1.62, .28, .28))]), (-1.7, -.95, 1.2), (1.6, -.88, 2), Mat('pane', '#1d2a30', .05, 0, Coat_Weight=1.0).m, .012); solid('frames', join(*[cut(box((a, -.955, b), (w + .03, .015, h + .03), .02), box((a, -.95, b), (w - .02, .1, h - .02), .02)) for a, b, w, h in ((-1.15, 1.6, .46, .31), (1.25, 1.62, .28, .28))]), (-1.7, -1, 1.2), (1.6, -.9, 2), chrome(), .01)
    solid('curtain', lambda x, y, z: np.maximum(np.maximum(np.abs(y + .895 + .012 * np.sin(x * 70)) - .006, np.abs(z - 1.6) - .28), np.abs(np.abs(x + 1.15) - .33) - .11), (-1.65, -.95, 1.3), (-.65, -.85, 1.95), cloth_('#8c2f22'), .009)
    solid('tyre', cut(disc((-.3, -.82, .34), .35, .1, .05), disc((-.3, -.92, .34), .2, .05, .01)), (-.7, -.95, -.05), (.1, -.7, .75), rubber(), .01); solid('hub', ball((-.3, -.88, .34), (.19, .05, .19)), (-.55, -.98, .1), (-.1, -.8, .6), paint('rim', '#c9c2b0', .7, .6, 0), .008)
    solid('tow', join(rod((1.8, -.4, .5), (2.25, 0, .48), .035), rod((1.8, .4, .5), (2.25, 0, .48), .035), rod((2.15, 0, .05), (2.15, 0, .6), .025), box((-1.0, 0, .47), (.9, .8, .05), .01), box((1.0, 0, .47), (.85, .8, .05), .01)), (-2, -.9, 0), (2.35, .9, .7), steel('#4a4540'), .014); solid('handle', rod((.77, -.98, 1.35), (.77, -.98, 1.47), .013), (.7, -1.02, 1.3), (.85, -.92, 1.52), chrome(), .005)
    solid('patch', turn(box((-.9, -.6, 2.49), (.32, .25, .01), .005), .02, about=(-.9, 0, 2.49)), (-1.3, -.9, 2.42), (-.5, -.3, 2.56), steel('#7f8285'), .012); solid('bricks', join(*[box((1.5, -.8, .06 + i * .12), (.12, .06, .053), .008) for i in range(4)]), (1.3, -.95, -.02), (1.7, -.7, .55), plain('brick', '#8a4329', .95), .009)
    for x in (-1.7, -.9, .3, 1.1, 1.8):  sod('grass', x - .45, x + .45, -1.0, -.7, rng, 500, .4, leaf_mat('g', *GRASS['dry']))
@prop(1.0, 1.1)
def cone(rng):
    m = paint('cone', '#d8480e', .0, .9, 0); w = plain('band', '#e8e6de', .4, 0, .5); body = lambda x, y, z: np.maximum(length(x, y) - (.21 - .2 * z), np.abs(z - .42) - .4) * .97
    solid('cone', turn(melt(.02, body, box((0, 0, .03), (.3, .3, .03), .02)), -.05), (-.4, -.4, -.06), (.4, .4, .95), [m, w], .006, lambda x, y, z: (((z > .3) & (z < .45)) | ((z > .56) & (z < .66))).astype(int)); tuft(rng, .2, 60, .15, .16)
@prop(2.6, 7.4)
def pole(rng):
    solid('pole', bumpy(rod((0, 0, -.2), (.03, 0, 7.0), .13, .09), .2, .006), (-.25, -.25, -.1), (.25, .25, 7.2), upright('#5f4e3d'), .016); arms = [turn(box((0, -.13, z), (l, .045, .055), .01), .02, about=(0, 0, z)) for z, l in ((6.6, 1.1), (6.05, .8))]; solid('arms', join(*arms), (-1.2, -.2, 5.9), (1.2, -.05, 6.75), wood('#6d5a46'), .011)
    solid('pots', join(*[f for z, xs in ((6.7, (-.95, -.45, .5, 1.0)), (6.15, (-.68, .7))) for x in xs for f in (rod((x, -.13, z), (x, -.13, z + .12), .05, .035), ball((x, -.13, z + .16), .042))]), (-1.1, -.2, 6.1), (1.15, -.05, 6.95), Mat('pot', '#5f8a7d', .1, 0, Coat_Weight=1).m, .008); solid('box', disc((.22, -.12, 5.35), .17, .28, .03, 2), (0, -.35, 5), (.45, .1, 5.7), paint('tin', '#75797a', .5, .3, 5), .01); tuft(rng, 0, 260, .28, .4)
def sign(name, lines, face, ink, tilt, post='#6f7275', snow=False):
    def f(rng):
        solid('post', cut(rod((0, 0, -.1), (0, 0, 2.3), .036), *[disc((0, 0, z), .008, 1, .001) for z in np.arange(.2, 2.3, .15)]), (-.08, -.08, -.1), (.08, .08, 2.35), paint('post', post, .75, .6, 0, .7), .006); o = bpy.context.scene.collection.objects
        before = set(o); plate = cut(box((0, -.06, 1.85), (1.02, .012, .52), .01)); r = lambda x, y, z: np.maximum(np.maximum(np.abs(length(np.maximum(np.abs(x) - .85, 0), np.maximum(np.abs(z - 1.85) - .35, 0)) + np.minimum(np.maximum(np.abs(x) - .85, np.abs(z - 1.85) - .35), 0) - .1) - .016, -.09 - y), y + .068)
        rounded = lambda x, y, z: np.maximum(plate(x, y, z), length(np.maximum(np.abs(x) - .86, 0), np.maximum(np.abs(z - 1.85) - .36, 0)) - .16); solid('plate', bumpy(rounded, .5, .005, len(lines[0])), (-1.05, -.12, 1.3), (1.05, 0, 2.4), paint('face', face, .55, .55, 1.2), .008)
        P = paint('ink', ink, .35, .2, 1.2); solid('edge', r, (-1.05, -.1, 1.3), (1.05, -.05, 2.4), P, .007); size = min(.42, .8 / len(lines))
        for i, t in enumerate(lines): text(t, size, (0, -.083, 1.85 + ((len(lines) - 1) / 2 - i) * size * .98), P, .003, 1.72)
        solid('bolts', join(*[ball((0, -.08, z), .022) for z in (1.42, 2.28)]), (-.03, -.11, 1.38), (.03, -.05, 2.32), chrome(), .005)
        bpy.context.view_layer.update(); e = bpy.data.objects.new('tilt', None); o.link(e); e.location = (0, 0, 1.4); bpy.context.view_layer.update()
        for b in list(set(o) - before - {e}): b.parent = e; b.matrix_parent_inverse = e.matrix_world.inverted()
        e.rotation_euler = (0, tilt, 0)
        if snow: bpy.context.view_layer.update(); solid('snow', bumpy(ball((0, -.03, 2.38), (.75, .06, .05)), .1, .01, 4), (-.9, -.12, 2.3), (.9, .1, 2.47), snow_mat(), .008).rotation_euler = (0, 0, 0)
        elif 'moon' not in name and name not in ('sign_gravity', 'sign_air', 'sign_floor', 'sign_smoke', 'sign_exit'): tuft(rng, 0, 260, .3, .38)
    f.__name__ = name; prop(2.4, 2.7)(f)
Y, W_, K, R, G, B = '#d9a514', '#e2dfd4', '#17171a', '#a82a1c', '#1f6b45', '#23508a'
sign('sign_slow', ['TOO LATE', 'TO SLOW DOWN'], Y, K, .03); sign('sign_hill', ['HILL', '(ANOTHER ONE)'], W_, K, -.05); sign('sign_brakes', ['BRAKES?', 'NEVER MET THEM'], R, W_, .06); sign('sign_help', ['HELP: 90 KM', 'BACK THERE'], G, W_, -.02); sign('sign_hope', ['NOW LEAVING', 'DIGNITY'], B, W_, .04); sign('sign_duck', ['DUCK XING'], Y, K, -.07)
sign('sign_ice', ['SLIPPERY', 'WHEN EXISTING'], Y, K, .04, snow=True); sign('sign_cold', ['MOUNT NOPE', 'TOLD YOU'], R, W_, -.03, snow=True); sign('sign_grit', ['GRIT AHEAD', '(EMOTIONAL)'], W_, K, .03, snow=True)
sign('sign_gravity', ['GRAVITY', 'OUT OF ORDER'], Y, K, -.06); sign('sign_air', ['NO AIR', 'NO REFUNDS'], W_, K, .03); sign('sign_help_moon', ['PETROL', '384,400 KM'], G, W_, .05)

for i, s in enumerate((3, 8)):
    def f(rng, s=s): pine(s, 5.6, dense=.4 if QUICK else 1.5); solid('drift', bumpy(ball((0, 0, -.12), (.8, .5, .28)), .3, .03, 2), (-1, -.7, -.12), (1, .7, .3), snow_mat(), .014)
    f.__name__ = 'pine' + ('' if i == 0 else '_2'); prop(3.8, 6.1, **SNOW)(f)
@prop(2.2, 2.7, **SNOW)
def snowman(rng):
    s = snow_mat(); solid('snow', bumpy(melt(.06, ball((0, 0, .5), .6), ball((.03, 0, 1.28), .42), ball((.07, 0, 1.9), .3), ball((0, 0, -.05), (.95, .6, .16))), .16, .012, 3), (-1, -.7, -.1), (1, .7, 2.3), s, .014)
    solid('coal', join(*[ball(p, .035) for p in ((.12, -.27, 1.98), (.28, -.2, 1.98), (.06, -.4, 1.42), (.06, -.42, 1.26), (.07, -.4, 1.1))], *[ball((.1 + i * .045, -.285 + i * .012, 1.76 - .02 * math.sin(i * .8 + .4)), .018) for i in range(5)]), (-.05, -.5, 1), (.4, -.1, 2.1), plain('coal', '#0e0e10', .6), .006)
    m = Mat('carrot', '#d2600f', .5); solid('nose', rod((.24, -.26, 1.88), (.5, -.42, 1.86), .04, .008), (.15, -.5, 1.8), (.55, -.2, 1.95), m.m, .005); tubes('arms', [((-.35, 0, 1.38), (-.75, -.05, 1.62), .018, .014), ((-.75, -.05, 1.62), (-.95, -.05, 1.6), .012, .006), ((-.75, -.05, 1.62), (-.86, -.05, 1.82), .012, .006), ((.4, 0, 1.36), (.85, -.05, 1.2), .018, .013), ((.85, -.05, 1.2), (1.0, -.05, 1.24), .012, .006), ((.85, -.05, 1.2), (.98, -.05, 1.08), .012, .006)], bark())
    k = cloth_('#8c1f1a'); solid('scarf', melt(.02, ring((.05, 0, 1.6), .27, .06, axis=2), box((.2, -.33, 1.38), (.06, .03, .2), .025)), (-.35, -.42, 1.12), (.45, .4, 1.7), k, .009); solid('bucket', lambda x, y, z: np.maximum(length(x - .07, y) - (.24 - (z - 2.1) * .2), np.abs(z - 2.27) - .17) * .95, (-.25, -.3, 2.05), (.4, .3, 2.5), paint('zinc', '#8b9196', .5, .2, 2, .8), .009)
@prop(3.4, 1.9, **SNOW)
def igloo(rng):
    m = Mat('block', '#e6eef8', .5, 0, Subsurface_Weight=.4, Subsurface_Radius=(.06, .1, .16)); m.bump(m.noise(9, 6), .4, .03)
    def f(x, y, z):
        r = length(x + .25, y, z); a = np.arctan2(y, x + .25); e = np.arcsin(np.clip(z / (r + 1e-6), -1, 1)); row = np.floor(e * 6.2); g = np.minimum(np.abs(((e * 6.2) % 1) - .5), 9); v = np.abs(((a * 3.0 + row * .5) % 1) - .5)
        dome = r - 1.22 + .035 * (g > .455) + .035 * (v > .475); porch = np.maximum(rod((.6, -.25, .25), (1.45, -.3, .25), .5)(x, y, z), x - 1.42)
        return np.maximum(np.minimum(dome, porch), -rod((.7, -.25, .22), (1.7, -.32, .22), .34)(x, y, z))
    solid('igloo', f, (-1.55, -1.4, -.08), (1.6, 1.3, 1.35), m.m, .014); solid('drift', bumpy(ball((0, -.2, -.1), (1.6, 1.3, .2)), .3, .03, 5), (-1.7, -1.6, -.1), (1.7, 1.2, .2), snow_mat(), .02); solid('mat', box((1.52, -.75, .1), (.2, .25, .01), .005), (1.3, -1, .05), (1.7, -.4, .15), cloth_('#7a4a26'), .01)
@prop(3.2, 7.4, **SNOW)
def ski_lift(rng):
    g = paint('green', '#3d5a50', .5, .3, 0, .5); solid('mast', join(rod((0, .1, -.1), (0, .1, 6.9), .13, .09), box((0, .1, 6.85), (1.3, .06, .06), .02), *[disc((x, .02, 6.95), .11, .03, .01) for x in (-1.15, -.95, .95, 1.15)]), (-1.4, -.1, -.1), (1.4, .3, 7.1), g, .016); solid('cable', join(*[rod((x - .5, -.02, 7.06), (x + .5, -.02, 7.06), .012) for x in (-1.05, 1.05)]), (-1.6, -.05, 7), (1.6, .02, 7.12), steel('#3a3c40'), .007)
    for x in (-1.05, 1.05): solid('chair', join(path([(x, -.02, 7.0), (x + .06, -.02, 6.2), (x - .22, -.02, 5.6), (x - .22, -.02, 5.05), (x + .2, -.02, 5.05)], .02), box((x, 0, 5.08), (.22, .3, .02), .01), box((x - .22, 0, 5.32), (.02, .3, .18), .01)), (x - .4, -.4, 4.95), (x + .4, .4, 7.1), paint('seat', '#a83a1c', .4, .2, 5), .01)
    solid('drift', bumpy(ball((0, 0, -.1), (.7, .5, .3)), .3, .03, 2), (-.9, -.7, -.12), (.9, .7, .3), snow_mat(), .014); solid('cap', bumpy(ball((0, .1, 6.96), (1.0, .07, .05)), .2, .01), (-1.1, 0, 6.88), (1.1, .2, 7.05), snow_mat(), .01)
@prop(4.0, 1.6, **SNOW)
def fence_snow(rng):
    for x in (-1.55, 0, 1.5): solid('post', bumpy(turn(box((x, 0, .55), (.055, .05, .68), .012), rng.normal(0, .05), about=(x, 0, 0)), .1, .006, int(x * 7 + 20)), (x - .2, -.1, -.15), (x + .2, .1, 1.3), upright('#6d6052'), .009)
    for z, a in ((.95, .012), (.55, -.03)):
        solid('rail', bumpy(turn(box((0, -.065, z), (1.9, .018, .062), .008), a, about=(0, 0, z)), .3, .008, int(z * 30)), (-2, -.12, z - .15), (2, 0, z + .15), wood('#75685a'), .009); solid('snow', bumpy(turn(box((0, -.065, z + .085), (1.85, .035, .032), .03), a, about=(0, 0, z)), .12, .014, 3), (-2, -.14, z - .02), (2, .02, z + .2), snow_mat(), .01)
    solid('drift', bumpy(ball((0, 0, -.12), (2.1, .5, .3)), .35, .05, 6), (-2, -.7, -.12), (2, .7, .4), snow_mat(), .016)

MOON = dict(sun=6.5, sky=1.0, warm=False, night=True)
regolith = lambda: stone('#77756f')
def dust(rng, w=1.2, seed=1): solid('dust', bumpy(ball((0, 0, -.12), (w, .5, .2)), .25, .02, seed), (-w - .1, -.7, -.12), (w + .1, .7, .15), regolith(), .016)
@prop(2.8, 1.9, **MOON)
def crater_rock(rng): rock('big', (-.1, 0, .55), (1.0, .7, .8), regolith(), 4, .016); rock('small', (.85, -.4, .15), (.35, .3, .28), regolith(), 9, .01); dust(rng, 1.3)
@prop(1.8, 1.3, **MOON)
def moon_rock(rng): rock('big', (.1, 0, .3), (.62, .5, .5), regolith(), 14, .012); rock('small', (-.6, -.3, .1), (.22, .2, .18), regolith(), 19, .008); dust(rng, .85, 3)
@prop(2.0, 3.0, **MOON)
def moon_flag(rng):
    solid('pole', join(rod((-.75, 0, -.1), (-.75, 0, 2.75), .02), rod((-.75, 0, 2.72), (.75, 0, 2.7), .014)), (-.85, -.05, -.1), (.85, .05, 2.85), chrome(), .007); wave = lambda x: .06 * np.sin(x * 6) + .03 * np.sin(x * 13 + 1)
    f = lambda x, y, z: np.maximum(np.maximum(np.abs(y - wave(x) * np.clip((2.75 - z), .1, 1)) - .012, np.abs(x) - .73), np.abs(z - 2.28) - .42) * .8; solid('flag', f, (-.76, -.2, 1.8), (.76, .2, 2.75), cloth_('#c46a14'), .009)
    ink = cloth_('#17151a'); [text(t, .27, (.02, -.13, z), ink, .003, 1.2).__setattr__('visible_shadow', False) for t, z in (('WE GOT', 2.42), ('LOST', 2.12))]; dust(rng, .6)
@prop(3.0, 2.1, **MOON)
def rover(rng):
    foil = plain('foil', '#c99a3a', .3, 1.0, .3, 8); w = paint('white', '#d6d6d2', .0, .5, 0); solid('deck', join(box((0, 0, .85), (.95, .5, .11), .03), box((.3, 0, 1.0), (.3, .3, .08), .03)), (-1.05, -.6, .7), (1.05, .6, 1.15), w, .012); solid('belly', bumpy(box((0, 0, .68), (.75, .42, .1), .03), .08, .014), (-.9, -.5, .5), (.9, .5, .85), foil, .011)
    cell = Mat('cells', '#0d1830', .1, 0, Coat_Weight=1.0); solid('panel', turn(box((-.45, 0, 1.2), (.75, .55, .015), .006), .2, about=(-.45, 0, 1.2)), (-1.3, -.6, 1), (.4, .6, 1.45), cell.m, .011)
    solid('mast', join(rod((.7, 0, 1), (.72, 0, 1.55), .03), box((.76, 0, 1.63), (.16, .13, .08), .02)), (.5, -.2, .9), (1, .2, 1.75), w, .009); solid('eyes', join(*[disc((.74 + s * .09, -.14, 1.63), .045, .015, .005) for s in (-1, 1)]), (.55, -.17, 1.5), (.95, -.1, 1.75), Mat('lens', '#0a0a10', .03, 0, Coat_Weight=1).m, .004)
    for x in (-.85, 0, .85): solid('wheel', cut(disc((x, -.55, .3), .3, .11, .03), *[disc((x + .17 * math.cos(a), -.55, .3 + .17 * math.sin(a)), .06, .3, .01) for a in np.arange(5) * 1.2566]), (x - .33, -.7, -.03), (x + .33, -.4, .63), steel('#8a8c90'), .009); solid('arm', rod((x, -.45, .3), (x * .7, -.4, .75), .03), (min(x, x * .7) - .06, -.55, .25), (max(x, x * .7) + .06, -.3, .85), w, .01)
    dust(rng, 1.35)
@prop(3.4, 3.6, **MOON)
def lander(rng):
    foil = plain('foil', '#c4882a', .28, 1.0, .35, 7); s = plain('panel', '#b9b9bd', .4, .5, .5, 5); octo = lambda r, h, z0: (lambda x, y, z: np.maximum(np.maximum(np.maximum(np.abs(x), np.abs(y)), (np.abs(x) + np.abs(y)) * .7071) - r, np.abs(z - z0) - h)); solid('base', bumpy(bumpy(octo(1.0, .32, 1.2), .12, .018, 1), .05, .006, 2), (-1.1, -1.1, .8), (1.1, 1.1, 1.6), foil, .014)
    solid('cabin', melt(.05, box((0, 0, 2.05), (.62, .6, .45), .12), box((.25, -.1, 2.6), (.3, .3, .16), .08), disc((-.45, -.35, 1.95), .35, .3, .08)), (-.95, -.8, 1.5), (.85, .7, 2.85), s, .013); solid('window', slab([(-.02, 2.1), (.35, 2.1), (.2, 2.38)], .63, .01), (-.1, -.66, 2.05), (.4, -.55, 2.45), Mat('glass', '#0c1016', .04, 0, Coat_Weight=1).m, .007)
    legs = [f for a in (.5, 2.64, 3.9, 5.5) for c, q in ((math.cos(a), math.sin(a)),) for f in (rod((c * .9, q * .9, 1.35), (c * 1.5, q * 1.4, .1), .035), rod((c * .85, q * .85, .95), (c * 1.35, q * 1.25, .4), .022), disc((c * 1.5, q * 1.4, .05), .19, .03, .015, 2))]; solid('legs', join(*legs, rod((.45, 0, 2.7), (.6, 0, 3.15), .014), ball((.6, 0, 3.2), .05)), (-1.8, -1.6, -.02), (1.8, 1.6, 3.3), foil, .013); solid('bell', lambda x, y, z: np.maximum(np.abs(length(x, y) - (.42 - (z - .5) * .6)) - .015, np.abs(z - .7) - .2) * .8, (-.55, -.55, .45), (.55, .55, .95), steel('#4a4a4e'), .011); dust(rng, 1.6)
@prop(1.1, 1.0)
def milestone(rng):
    f = bumpy(both(slab(smooth_outline([(-.38, -.2, 1), (-.38, .5), (-.25, .76), (0, .84), (.25, .76), (.38, .5), (.38, -.2, 1)]), .14, .04)), .12, .008, 3); solid('stone', f, (-.45, -.2, -.1), (.45, .2, .9), stone('#b3aa98', .8), .008); tuft(rng, -.35, 90, .12, .2); tuft(rng, .35, 90, .12, .2)
@prop(1.8, 3.0)
def flag(rng):
    solid('pole', rod((-.65, 0, -.1), (-.65, 0, 2.8), .026), (-.72, -.05, -.1), (-.6, .05, 2.86), upright('#b8a98c'), .007); wave = lambda x: .07 * np.sin(x * 5.5 + 1)
    f = lambda x, y, z: np.maximum(np.maximum(np.maximum(np.abs(y - wave(x)) - .011, np.abs(x - .02) - .66), np.abs(z - 2.36 + .04 * np.sin(x * 4)) - .38), .16 - np.abs(z - 2.36) * .45 + (x - .68)) * .8; solid('flag', f, (-.68, -.15, 1.85), (.75, .15, 2.85), cloth_('#a3201a'), .008); text('BEST', .42, (-.05, -.1, 2.36), cloth_('#ece4d2'), .003, 1.0).visible_shadow = False
# ---------- things on the near verge ----------
@prop(1.6, 1.0)
def fg_grass(rng): sod('grass', -.6, .6, -.2, .2, rng, 900, .8, leaf_mat('g', *GRASS['dry']), width=.02, lean=.35)
@prop(1.5, .9)
def fg_rock(rng): rock('rock', (0, 0, .25), (.62, .45, .45), stone('#7d766b', .9), 6, .01); sod('grass', -.7, .7, -.5, -.35, rng, 200, .28, leaf_mat('g', *GRASS['dry']))
@prop(1.1, .8)
def fg_mushrooms(rng):
    for x, s, y in ((-.18, 1, 0), (.2, .7, -.1), (.02, .5, -.2)):
        solid('stem', bumpy(rod((x, y, -.05), (x, y, .33 * s), .05 * s, .035 * s), .05, .004), (x - .1, y - .1, -.06), (x + .1, y + .1, .4), Mat('stem', '#d9ccb0', .7, 0, Subsurface_Weight=.4).m, .005); m = Mat('cap', '#a31b10', .25, 0, Coat_Weight=.6, Subsurface_Weight=.2); dots = m.node('TexVoronoi', Vector=m.pos(), Scale=17 / s); m.set(Base_Color=m.mix(m.ramp(dots, (.24, 1.0), (.3, 0.0)), '#a31b10', '#eadfc8'))
        solid('cap', lambda x_, y_, z, x=x, y=y, s=s: np.maximum(ball((x, y, .3 * s), (.21 * s, .21 * s, .16 * s))(x_, y_, z), .3 * s - z), (x - .25, y - .25, .2 * s), (x + .25, y + .25, .5), m.m, .006)
    sod('grass', -.45, .45, -.3, .1, rng, 160, .22, leaf_mat('g', *GRASS['lush']))
@prop(1.5, .8)
def fg_tyre(rng): lost_tyre(); sod('grass', -.6, .6, -.6, .3, rng, 350, .35, leaf_mat('g', *GRASS['dry']))
@prop(1.5, .8, **MOON)
def fg_moontyre(rng): lost_tyre(); dust(rng, .6)
def lost_tyre(): solid('tyre', turn(cut(ring((0, 0, .15), .42, .16, axis=2, squash=.85), *[box((.58 * math.cos(a), .58 * math.sin(a), .15), (.03, .03, .2), .005) for a in np.arange(20) * .314]), .3, 0, (0, 0, .15)), (-.7, -.7, -.15), (.7, .7, .55), rubber(), .01)
@prop(2.4, .8, **SNOW)
def fg_drift(rng): solid('drift', bumpy(melt(.2, ball((-.35, 0, 0), (.8, .5, .42)), ball((.5, 0, -.02), (.7, .5, .3))), .3, .03, 4), (-1.2, -.6, -.1), (1.2, .6, .55), snow_mat(), .013)
@prop(1.0, 1.8, **SNOW)
def fg_ski(rng):
    for x, a, c in ((-.12, .13, '#a3261a'), (.14, -.18, '#c08014')): solid('ski', turn(box((x, 0, .75), (.05, .012, .85), .01), a, about=(x, 0, 0)), (-.5, -.05, -.1), (.55, .05, 1.65), plain('ski', c, .2, 0, .3, Coat_Weight=.8), .007)
    solid('drift', bumpy(ball((0, 0, -.05), (.45, .3, .22)), .2, .02, 2), (-.5, -.4, -.1), (.5, .4, .25), snow_mat(), .01)
@prop(1.5, .9, **SNOW)
def fg_snowrock(rng): rock('rock', (0, 0, .25), (.62, .45, .45), stone('#6f7480', 0, True), 6, .01); solid('drift', bumpy(ball((0, -.1, -.05), (.7, .5, .16)), .2, .02, 2), (-.75, -.6, -.1), (.75, .5, .2), snow_mat(), .012)
@prop(1.5, .9, **MOON)
def fg_moonrock(rng): rock('rock', (0, 0, .25), (.62, .45, .45), regolith(), 26, .01); dust(rng, .7)

# ---------- desert ----------
DRY = dict(sun=5.2)
def sandy(w=1.0, seed=1): solid('sand', bumpy(ball((0, 0, -.14), (w, .5, .22)), .3, .02, seed), (-w - .1, -.7, -.14), (w + .1, .7, .15), sand_mat(2), .016)
for i, s in enumerate((3, 5)):
    def f(rng, s=s, i=i): cactus_((4.3, 3.2)[i], s, .012); sandy(.8, s); blades('scrub', np.stack([rng.normal(.3, .3, 260), rng.normal(-.2, .1, 260), np.full(260, .04)], -1), rng, .3, .012, leaf_mat('scrub', '#8a7438', '#b59a58', '#d8c48a'), lean=.7)
    f.__name__ = 'cactus' + ('' if i == 0 else '_2'); prop((3.4, 2.8)[i], (5.0, 3.8)[i], **DRY)(f)
@prop(2.2, 1.8, **DRY)
def prickly(rng):
    pads = [ball((0, 0, .3), (.27, .09, .36)), turn(ball((-.3, .02, .78), (.21, .08, .28)), .5, about=(-.3, 0, .78)), turn(ball((.27, -.02, .82), (.23, .08, .3)), -.45, about=(.27, 0, .82)), turn(ball((.02, .03, .98), (.2, .08, .27)), .05, about=(0, 0, .98)), turn(ball((-.52, 0, 1.16), (.15, .07, .2)), .5, about=(-.52, 0, 1.16)), turn(ball((.5, 0, 1.24), (.16, .07, .22)), -.3, about=(.5, 0, 1.24))]
    m = Mat('pad', '#6d8a44', .6, 0, Subsurface_Weight=.15); dots = m.node('TexVoronoi', Vector=m.pos(), Scale=11); m.set(Base_Color=m.mix(m.ramp(dots, (.1, 1.0), (.16, 0.0)), m.ramp(m.noise(5, 6), (.3, '#46602a'), (.7, '#8ba35c')), '#e8d9a8')); solid('pads', melt(.02, *pads), (-.85, -.2, -.1), (.85, .2, 1.55), m.m, .009)
    fruit = [(-.6, 0, 1.38), (-.45, -.02, 1.4), (.42, 0, 1.48), (.58, -.02, 1.47), (.1, 0, 1.27)]; solid('fruit', join(*[ball(p, (.045, .045, .065)) for p in fruit]), (-.7, -.08, 1.15), (.7, .08, 1.6), Mat('fruit', '#b0204a', .35, 0, Coat_Weight=.4).m, .006); sandy(.8, 3)
@prop(3.0, 2.2, **DRY)
def desert_rock(rng):
    for i, (x, z, r, h) in enumerate(((0, .35, 1.0, .42), (.1, .92, .78, .36), (-.08, 1.38, .92, .28), (.05, 1.72, .4, .22))): rock('r', (x, 0, z), (r, r * .7, h), stone(('#a05a32', '#b86f40', '#93502c', '#c08050')[i]), 40 + i, .014)
    sandy(1.3, 5)
@prop(1.5, 1.4, **DRY)
def tumbleweed(rng): weed(rng, .58, .6); sandy(.6, 7)
def weed(rng, r, z=0.0, n=230, thick=1.0):
    segs = []
    for _ in range(n):
        a = rng.normal(size=3); a /= np.linalg.norm(a); b = np.cross(a, rng.normal(size=3)); b /= np.linalg.norm(b); q = rng.uniform(.6, 1.0) * r; t = np.linspace(0, rng.uniform(.8, 2.4), 9); p = (np.cos(t)[:, None] * a + np.sin(t)[:, None] * b) * q * (1 + .06 * np.sin(t * 7)[:, None]) + [0, 0, z]; segs += [(p[i], p[i + 1], .011 * thick, .009 * thick) for i in range(8)]
    tubes('weed', segs, bark('#a5804a'), 5)
@prop(1.8, 2.9, **DRY)
def gas_pump(rng):
    red = paint('red', '#a8281c', .6, .6, 0); solid('body', join(box((0, 0, 1.0), (.42, .3, .92), .07), box((0, 0, .06), (.55, .42, .08), .03)), (-.6, -.5, -.06), (.6, .5, 2), red, .011); solid('panel', box((0, -.3, 1.45), (.31, .02, .27), .03), (-.35, -.35, 1.1), (.35, -.25, 1.8), paint('white', '#ddd5c2', .4, .5, 1.1), .007); solid('trim', join(*[box((0, -.31, z), (.36, .012, .014), .005) for z in (.35, .45, .55, 1.12, 1.78)]), (-.4, -.35, .3), (.4, -.28, 1.85), chrome(), .006)
    ink = plain('ink', '#191615', .5); text('PRICE:', .13, (0, -.33, 1.6), ink, .002); text('DON\'T ASK', .15, (0, -.33, 1.38), ink, .002, .55); solid('globe', melt(.02, ball((0, 0, 2.3), (.33, .15, .33)), rod((0, 0, 1.9), (0, 0, 2.05), .14)), (-.4, -.22, 1.85), (.4, .22, 2.7), glow('#e8dcb8', .35), .009); text('GAS-ISH', .17, (0, -.165, 2.3), plain('red', '#a8281c', .5), .003, .5)
    solid('hose', path([(.42, 0, 1.55), (.62, -.05, 1.5), (.72, -.05, 1.1), (.66, -.05, .55), (.54, -.05, .5), (.5, -.05, .9), (.46, -.05, 1.25)], .03), (.35, -.12, .4), (.8, .1, 1.65), rubber(), .007); sandy(.75, 9)
sign('sign_hot', ['IT IS A', 'DRY HEAT'], Y, K, .05); sign('sign_water', ['WATER', 'NO.'], B, W_, -.04); sign('sign_mirage', ['LAKE AHEAD', '(IT IS NOT)'], G, W_, .03)
@prop(1.6, .9, **DRY)
def fg_sandrock(rng): rock('rock', (0, 0, .22), (.62, .45, .42), stone('#a5643a'), 61, .01); rock('rock', (.5, -.2, .05), (.22, .2, .16), stone('#a5643a'), 62, .008)
@prop(1.4, 1.0, **DRY)
def fg_scrub(rng): sod('grass', -.45, .45, -.2, .2, rng, 700, .75, leaf_mat('g', '#8a7438', '#b59a58', '#d8c48a'), width=.016, lean=.6)

# ---------- volcano ----------
HOT = dict(sun=3.4, sky=.55)
def ashy(w=1.0, seed=1): solid('ash', bumpy(ball((0, 0, -.14), (w, .5, .22)), .25, .025, seed), (-w - .1, -.7, -.14), (w + .1, .7, .15), stone(ASH), .016)
@prop(3.2, 3.0, **HOT)
def basalt(rng):
    for i in range(17):
        x, y = rng.uniform(-1.1, 1.1), rng.uniform(-.4, .5); h = max(.35, 2.6 - abs(x) * 1.5 + rng.normal(0, .3) - .5 * (y < 0)); a = rng.uniform(0, 1); r = rng.uniform(.17, .23); hexa = lambda X, Y, Z, x=x, y=y, h=h, a=a, r=r: np.maximum(np.maximum.reduce([np.abs((X - x) * math.cos(a + k * 1.0472) + (Y - y) * math.sin(a + k * 1.0472)) for k in range(3)]) - r, np.abs(Z - h / 2) - h / 2 - .02 * np.sin(X * 20)); solid('column', bumpy(hexa, .15, .012, i), (x - r * 1.3, y - r * 1.3, -.05), (x + r * 1.3, y + r * 1.3, h + .06), stone('#4c4446' if i % 3 else '#5d5250'), .015)
    ashy(1.4, 3)
@prop(5.4, 5.2, **HOT)
def burnt_tree(rng): burnt(207, 4.3); ashy(.8, 4)
@prop(2.6, 1.9, **HOT)
def lava_rock(rng): rock('big', (-.1, 0, .5), (.95, .7, .8), lava_mat(1.3, .03, 8), 71, .014); rock('small', (.85, -.35, .12), (.34, .3, .26), lava_mat(2, .03, 8), 72, .01); ashy(1.15, 5)
@prop(2.4, 2.0, **HOT)
def vent(rng):
    cone = lambda x, y, z: np.maximum(np.maximum(length(x, y * 1.3) - (.98 - z * .6), z - 1.05), .24 - length(x, y * 1.3) - (1.05 - z) * .3 + 0 * z) * .8; solid('cone', bumpy(bumpy(cone, .3, .06, 3), .09, .02, 4), (-1.1, -.9, -.1), (1.1, .9, 1.15), lava_mat(1.5, .035, 8), .015); solid('melt', bumpy(ball((0, 0, .98), (.3, .24, .1)), .12, .03, 2), (-.4, -.35, .8), (.4, .35, 1.15), glow('#ff9a18', 2.6), .012)
    solid('drip', bumpy(path([(.05, -.27, 1.05), (.12, -.46, .75), (.08, -.6, .4), (.16, -.72, .08)], .06), .1, .02, 6), (-.1, -.9, -.05), (.35, -.15, 1.2), glow('#ff7a00', 2.4), .01)
@prop(2.6, 1.9, **HOT)
def grill(rng):
    solid('legs', join(*[rod((.18 * s, y, .75), (.45 * s, y * 1.8, 0), .02) for s in (-1, 1) for y in (-.12, .14)], rod((-.38, -.2, .2), (.38, -.2, .2), .014)), (-.5, -.35, -.03), (.5, .35, .8), steel('#8b8d90'), .007); solid('bowl', both(shell(ball((0, 0, 1.0), .44), .02), lambda x, y, z: z - 1.0), (-.5, -.5, .5), (.5, .5, 1.05), paint('enamel', '#8f1d14', .4, .5, .5), .009); solid('coal', bumpy(ball((0, 0, .95), (.4, .4, .07)), .07, .03, 3), (-.45, -.45, .8), (.45, .45, 1.08), glow('#ff7a00', 2.2), .01)
    solid('grate', join(*[rod((x, -.4, 1.05), (x, .4, 1.05), .008) for x in np.arange(-.36, .4, .09)], ring((0, 0, 1.05), .42, .014, axis=2)), (-.46, -.46, 1.02), (.46, .46, 1.08), steel(), .006); solid('sausages', join(*[path([(x - .13, -.3 + .1 * i, 1.1), (x, -.31 + .1 * i, 1.115), (x + .13, -.3 + .1 * i, 1.1)], .035) for i, x in enumerate((-.12, .1, -.05, .14))]), (-.35, -.4, 1.04), (.35, .1, 1.18), plain('sausage', '#7a3318', .35, 0, .5), .006); solid('lid', move(both(shell(ball((0, 0, 0), .45), .02), lambda x, y, z: -z), (.62, .1, .02)), (.1, -.4, -.02), (1.1, .6, .5), paint('enamel', '#8f1d14', .4, .5, -.2), .01); ashy(.8, 8)
sign('sign_floor', ['THE FLOOR', 'IS LAVA'], Y, K, -.05); sign('sign_smoke', ['NO SMOKING', '(MOUNTAIN EXEMPT)'], W_, K, .04); sign('sign_exit', ['WAY OUT', 'ALSO LAVA'], G, W_, -.03)
@prop(1.6, .9, **HOT)
def fg_lavarock(rng): rock('rock', (0, 0, .22), (.62, .45, .44), lava_mat(1.7, .035, 8), 81, .01); rock('rock', (-.52, -.2, .06), (.2, .2, .16), stone(ASH), 82, .008)
@prop(1.4, .9, **HOT)
def fg_ashrock(rng): rock('rock', (.05, 0, .2), (.55, .42, .4), stone('#4c4446'), 84, .01); rock('rock', (-.45, -.2, .06), (.2, .2, .16), stone(ASH), 85, .008)

if __name__ == '__main__':
    for n in sys.argv[1:] or ALL: ALL[n]()
