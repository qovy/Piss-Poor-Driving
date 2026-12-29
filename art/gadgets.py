"""What stands on, and is built into, the roads of worlds.py. Usage: python art/gadgets.py [names]
Sizes match `hazards` in src/config/tuning.ts: spring 2.4 m, booster 8 m (four tiles), vent 5 m, loop radius 3.2 m, domino 0.24 x 1.5 m."""
import sys, zlib
from worlds import *

ALL = {}
ROOF = lambda: mood(['#2a2040', '#5a4068', '#ffb080', '#b08ac0', '#5a5a9e'], 1.5, 4.2, '#ffc79a', (58, -40))  # Dusk, but near a lamp.
def thing(w, h, light, low=.1, samples=64, middle=False):
    """Registers a picture w x h metres. It stands on its bottom edge, or is centred."""
    def reg(f):
        def make():
            light(); f(np.random.default_rng(zlib.crc32(f.__name__.encode())))
            shoot(key, w, h, (0, 0, 0) if middle else (0, 0, (h / 2 - low) / math.cos(PITCH)), samples=samples)
        key = f.__name__.replace('_', '-'); ALL[key] = make; return f
    return reg
gloss = lambda c, r=.25: Mat('gloss', c, r, 0, Coat_Weight=1).m
matt = lambda c, r=.8: plain('matt', c, r, 0, .3)
def turned(points, c, mat, lo, hi, vox=.014): solid('turned', wrapped(lathe(points, c)), lo, hi, mat, vox)

# ---------- springs: flush with the road, 2.4 m wide ----------
@thing(3.0, 1.0, ROOF, .4)
def spring_rooftops(rng):
    solid('mat', box((0, .3, 0), (1.05, 1.3, .02), .01), (-1.1, -1.1, -.05), (1.1, 1.7, .05), matt('#3a3a48', .5), .012)
    solid('pad', lambda x, y, z: np.maximum(np.maximum(box((0, .3, .02), (1.32, 1.6, .07), .05)(x, y, z), 1.02 - np.maximum(np.abs(x), np.abs(y - .3) - .28)), -1), (-1.4, -1.4, -.1), (1.4, 2, .15), gloss('#1f6fd0'), .014)
    tubes('legs', [beam((x, -1.2, 0), (x, -1.2, -.34), .035) for x in (-1.15, 0, 1.15)] + [beam((-1.2, -1.2, -.3), (1.2, -1.2, -.3), .03)], steel())
@thing(3.0, 1.5, SEA, .75)
def spring_seabed(rng):
    m = Mat('jelly', '#ff7ad0', .12, 0, Transmission_Weight=.35, Coat_Weight=1, Emission_Color=linear('#ff5ac0'), Emission_Strength=.35)
    solid('bell', lambda x, y, z: np.maximum(ball((0, .3, -.12), (1.25, 1.2, .3))(x, y, z) + .02 * np.cos(np.arctan2(y - .3, x) * 14), -.26 - z), (-1.4, -1.1, -.4), (1.4, 1.7, .3), m.m, .016)
    solid('spots', join(*[ball((x, y, .12 - .1 * x * x), (.13, .13, .05)) for x in (-.75, -.35, .1, .5, .85) for y in (-.35, .2)]), (-1.2, -.7, -.1), (1.2, .6, .25), glow('#ffe0ff', 1.6), .012)
    tubes('arms', [beam((x + .05 * math.sin(k * 1.9 + x * 5), -.4, -.2 - k * .09), (x + .05 * math.sin((k + 1) * 1.9 + x * 5), -.4, -.29 - k * .09), .035 - k * .005) for x in np.linspace(-1, 1, 11) for k in range(5)], m.m)
@thing(3.0, .9, INDOORS, .35)
def spring_kitchen(rng):
    solid('plate', box((0, .3, -.2), (1.4, 1.4, .05), .04), (-1.5, -1.2, -.3), (1.5, 1.8, -.1), china('#f2f4f6'), .014)
    m = Mat('jelly', '#e0142e', .05, 0, Transmission_Weight=.45, Coat_Weight=1, Emission_Color=linear('#d01030'), Emission_Strength=.25).m
    solid('jelly', lambda x, y, z: box((0, .3, -.06), (1.16, 1.05, .12), .08)(x, y, z) + .016 * np.cos(x * 24) * (z < .02), (-1.25, -.9, -.2), (1.25, 1.5, .15), m, .013)
@thing(3.0, 1.1, FAIR, .55)
def spring_funfair(rng):
    c = [gloss(k, .35) for k in ('#e8342a', '#ffd23c', '#1f8fe0')]
    for i, x in enumerate(np.linspace(-1.05, 1.05, 7)): solid('tube', rod((x, -.95, -.13), (x, 1.5, -.13), .19), (x - .2, -1.2, -.35), (x + .2, 1.75, .1), c[i % 3], .014)
    solid('skirt', rod((-1.12, -1.05, -.33), (1.12, -1.05, -.33), .17), (-1.35, -1.3, -.55), (1.35, -.8, -.1), c[2], .014)

# ---------- things that push ----------
@thing(2.0, .5, FAIR, .2)
def boost(rng):
    """One tile of the booster: a belt with lit arrows."""
    solid('belt', box((0, .3, -.02), (1.2, 1.35, .04), .005), (-1.02, -1.1, -.08), (1.02, 1.7, .04), matt('#1c1b22', .5), .012); arrow = []
    for x in (-.5, .5): arrow += [slab([(x - .3, -.5), (x + .02, -.0), (x - .3, .5), (x - .02, .5), (x + .3, 0), (x - .02, -.5)], .01, .002)]
    f = join(*arrow); solid('arrows', lambda x, y, z: f(x, z - .03, (y - .3) * .52), (-1, -.7, .0), (1, 1.35, .06), glow('#ffb52e', 4), .012)
    tubes('rails', [beam((-1.3, y, .03), (1.3, y, .03), .055) for y in (-1.1, 1.7)], gloss('#d8332a')); pts = [(x, -1.17, -.04) for x in np.arange(-.9, 1, .2)]; bulbs(pts, .035)
@thing(5.4, 1.1, ROOF, .5)
def vent_rooftops(rng):
    """A roof fan the size of a bad idea, let into the deck."""
    solid('well', cut(box((0, .3, -.03), (2.6, 1.5, .07), .02), box((0, .3, 0), (2.4, 1.3, .2), .02)), (-2.7, -1.3, -.15), (2.7, 1.9, .1), plain('zinc', '#a8acb4', .4, .8, .6), .016)
    cubes('dark', [(-2.4, 2.4, -1.0, 1.6, -.3, -.12)], matt('#08080c')); st = steel('#c4c8d0')
    for x in (-1.2, 1.2):
        solid('blades', join(*[turn(box((x, .3, -.06), (1.05, .15, .012), .005), a, 2, (x, .3, 0)) for a in np.arange(3) * 1.047]), (x - 1.15, -.9, -.12), (x + 1.15, 1.5, 0), plain('blade', '#8c929c', .35, .9, .4), .014); solid('hub', ball((x, .3, -.04), (.2, .2, .08)), (x - .25, 0, -.15), (x + .25, .6, .08), gloss('#d8332a'), .012)
    tubes('grille', [beam((x, -1.0, .02), (x, 1.6, .02), .018) for x in np.arange(-2.3, 2.4, .23)] + [beam((-2.4, y, .02), (2.4, y, .02), .018) for y in (-.5, .3, 1.1)], st)
    cubes('stripe', [(x, x + .16, -1.32, -1.2, -.09, .05) for x in np.arange(-2.5, 2.4, .32)], gloss('#ffc22e'))
@thing(5.4, 2.2, SEA, .5)
def vent_seabed(rng):
    m = Mat('crust', '#4a3f3a', .95); m.set(Base_Color=m.ramp(m.noise(7, 7), (.35, '#241f22'), (.55, '#6a5348'), (.7, '#c8743a'))); hot = glow('#ff9a3c', 5); parts, mouths = [], []
    for x in np.linspace(-2.2, 2.2, 8):
        y, h, r = rng.uniform(.9, 1.7), rng.uniform(.35, .95), rng.uniform(.17, .27); parts.append(rod((x, y, -.3), (x, y, h), r * 1.7, r)); mouths.append((x, y, h, r))
    solid('chimneys', bumpy(cut(join(*parts), *[disc((x, y, h + .1), r * .72, .3, .02, 2) for x, y, h, r in mouths]), .16, .05, 4), (-2.7, .3, -.3), (2.7, 2.3, 1.3), m.m, .02)
    solid('lava', join(*[disc((x, y, h - .12), r * .75, .05, .02, 2) for x, y, h, r in mouths]), (-2.6, .5, 0), (2.6, 2.1, 1.1), hot, .02)
    solid('cracks', bumpy(join(*[box((x, -.3 + .2 * math.sin(x * 4), .0), (.24, .035, .02), .01) for x in np.arange(-2.2, 2.4, .5)]), .15, .03), (-2.6, -.8, -.05), (2.6, .2, .06), hot, .014)

# ---------- the loop ----------
def ring_track(y0, y1, near):
    R = 3.2; a = np.linspace(0, 2 * np.pi, 97); at = lambda r, y: [(r * math.sin(t), y, -r * math.cos(t)) for t in a]; seg = lambda p, r: [beam(p[i], p[i + 1], r) for i in range(len(p) - 1)]
    red, white = gloss('#e02a26'), paint('white', '#f4ecdf', .3, .2, -9)
    tubes('rails', seg(at(R + .07, y0), .075) + ([] if near else seg(at(R + .07, y1), .075)), red)
    if near: return bulbs([(R * 1.055 * math.sin(t), y0 - .04, -R * 1.055 * math.cos(t)) for t in a[::3]], .05)
    t = np.linspace(0, 2 * np.pi, 49)[:-1]; pos = lambda r, k, y: (r * math.sin(k), y, -r * math.cos(k))
    tubes('ties', [beam(pos(R + .1, k, y0), pos(R + .1, k, y1), .05) for k in t], white)
    tubes('truss', [beam(pos(R + .12, k, y1), pos(R + .62, k + .065, y1), .035) for k in t] + [beam(pos(R + .62, k - .065, y1), pos(R + .12, k, y1), .035) for k in t] + seg(at(R + .62, y1), .055), white)
@thing(8.2, 8.2, FAIR, middle=True)
def loop_back(rng): ring_track(-.9, 1.5, False)
@thing(7.0, 7.0, FAIR, middle=True)
def loop_front(rng): ring_track(-1.1, 0, True)

# ---------- dominoes, seen on edge ----------
@thing(.4, 1.7, INDOORS, middle=True)
def domino(rng):
    solid('ivory', box((0, .1, 0), (.12, .4, .75), .035), (-.14, -.35, -.8), (.14, .55, .8), china('#f4ead2'), .008); solid('ebony', box((.045, .1, 0), (.078, .404, .753), .035), (-.05, -.35, -.8), (.14, .55, .8), gloss('#1a1416'), .008)
    solid('pins', join(*[ball((-.04, -.3, z), .03) for z in (-.45, 0, .45)]), (-.1, -.35, -.5), (.02, -.25, .5), plain('brass', '#d8a838', .25, 1), .005)
@thing(.36, .18, INDOORS, middle=True, samples=48)
def chip_ivory(rng): solid('bit', bumpy(slab([(-.12, -.04), (.1, -.05), (.13, .03), (-.06, .05)], .03, .006), .1, .01), (-.16, -.05, -.07), (.16, .05, .07), china('#f4ead2'), .004)

# ---------- up on the roofs ----------
@thing(3.4, 5.6, ROOF)
def water_tower(rng):
    w = upright('#7a4a34'); planks = lambda x, y, z: wrapped(lathe([(0, 1.9), (1.32, 1.9), (1.32, 4.15), (0, 4.15)], (0, .6, 0)))(x, y, z) + .02 * (np.abs(np.sin(np.arctan2(y - .6, x) * 14)) < .14)
    solid('tank', planks, (-1.4, -.8, 1.8), (1.4, 2, 4.3), w, .02); solid('hoops', join(*[ring((0, .6, z), 1.33, .028, axis=2) for z in (2.2, 2.9, 3.6)]), (-1.4, -.8, 2.1), (1.4, 2, 3.7), steel('#5a5560'), .014)
    turned([(0, 4.12), (1.5, 4.12), (1.5, 4.2), (0, 5.2)], (0, .6, 0), plain('hat', '#4a4456', .6, .6, .6), (-1.6, -1, 4), (1.6, 2.2, 5.3), .02)
    tubes('legs', [beam((x, y, -.1), (x * .85, .6 + (y - .6) * .85, 1.95), .06) for x in (-1.05, 1.05) for y in (-.3, 1.5)] + [beam((-1.03, -.28, .4), (.95, -.2, 1.6), .025), beam((1.03, -.28, .4), (-.95, -.2, 1.6), .025), beam((-1.1, -.25, 1.9), (1.1, -.25, 1.9), .07)], steel('#4a4650'))
@thing(2.4, 2.0, ROOF)
def cooler(rng):
    m = plain('case', '#a8a4a8', .5, .5, .7); solid('case', cut(box((0, .3, .85), (1.05, .5, .68), .04), *[disc((x, -.2, .9), .4, .06, .01) for x in (-.5, .5)]), (-1.1, -.3, .1), (1.1, .9, 1.6), m, .014)
    solid('fans', join(*[turn(box((x, -.16, .9), (.37, .015, .07), .01), a, 1, (x, 0, .9)) for x in (-.5, .5) for a in (.3, 1.35, 2.4)]), (-1, -.2, .4), (1, -.1, 1.4), matt('#25242c'), .01)
    tubes('cage', [beam((x + r * math.cos(a), -.22, .9 + r * math.sin(a)), (x + r * math.cos(a + .27), -.22, .9 + r * math.sin(a + .27)), .012) for x in (-.5, .5) for r in (.12, .22, .32, .41) for a in np.arange(24) * .262], steel()); cubes('feet', [(x, x + .16, -.1, .7, -.1, .2) for x in (-.9, .74)], matt('#2a2832'))
@thing(3.8, 2.4, ROOF)
def laundry(rng):
    tubes('line', [beam((x, .2, -.1), (x, .2, 2.1), .035) for x in (-1.75, 1.75)] + [beam((a, .2, 2.02 - .16 * (1 - (a / 1.75) ** 2)), (a + .175, .2, 2.02 - .16 * (1 - ((a + .175) / 1.75) ** 2)), .01) for a in np.arange(-1.75, 1.74, .175)], steel('#8a8a92'))
    fold = lambda f, p: lambda x, y, z: f(x, y + .05 * np.sin(x * 13 + p) * np.clip(1.9 - z, 0, 1), z)
    solid('sheet', fold(slab([(-1.55, .85), (-.75, .8), (-.72, 1.9), (-1.52, 1.93)], .012, .008, .2), 0), (-1.65, 0, .7), (-.6, .4, 2), cloth_('#e6dcd2'), .012)
    solid('shirt', fold(slab([(-.5, 1.0), (.1, 1.0), (.08, 1.55), (.3, 1.4), (.38, 1.58), (.05, 1.86), (-.45, 1.86), (-.78, 1.58), (-.7, 1.4), (-.48, 1.55)], .015, .008, .2), 1), (-.85, 0, .9), (.45, .4, 1.95), cloth_('#3a8ad0'), .011)
    solid('pants', fold(slab([(.55, 1.88), (1.3, 1.9), (1.36, 1.5), (1.05, 1.42), (.93, 1.6), (.8, 1.42), (.5, 1.48)], .02, .01, .2), 2), (.4, 0, 1.3), (1.5, .4, 2), cloth_('#e84a5a'), .01); solid('hearts', join(*[ball((x, .16, z), (.05, .03, .05)) for x, z in ((.7, 1.7), (.95, 1.75), (1.18, 1.66))]), (.6, .08, 1.6), (1.3, .24, 1.85), cloth_('#fff0f0'), .01)
@thing(2.0, 2.6, ROOF)
def dish(rng):
    f = lambda x, y, z: np.maximum(np.abs(length(x, y - 1.0, z) - 1.35) - .02, length(x, z) - .85)
    solid('bowl', turn(move(f, (0, .55, 1.6)), .5, 0, (0, .3, 1.6)), (-1, -1.2, .5), (1, 1.6, 2.6), plain('dish', '#c6c2c8', .4, .2, .6), .016); tubes('stand', [beam((0, .4, -.1), (0, .4, 1.5), .07), beam((0, .2, 1.6), (0, -.7, 1.95), .025), beam((-.5, .4, 0), (0, .4, .7), .035), beam((.5, .4, 0), (0, .4, .7), .035)], steel('#77757e')); solid('horn', ball((0, -.72, 1.97), .09), (-.1, -.85, 1.85), (.1, -.6, 2.1), glow('#ff4a3a', 2), .01)
@thing(2.0, 2.4, ROOF)
def chimney(rng):
    solid('stack', box((0, .3, .75), (.72, .4, .9), .01), (-.8, -.2, -.1), (.8, .8, 1.7), brick(), .016); cop = plain('stone', '#b8a898', .8); cubes('cap', [(-.82, .82, -.2, .8, 1.6, 1.75), (-.78, .78, -.16, .76, 1.4, 1.47)], cop)
    for x in (-.4, .4): turned([(.13, 1.7), (.2, 1.7), (.16, 2.1), (.21, 2.15), (.21, 2.2), (.12, 2.2)], (x, .3, 0), plain('pot', '#c8683a', .8), (x - .25, 0, 1.68), (x + .25, .6, 2.25), .01)
    solid('pigeon', melt(.03, ball((0, .1, 1.88), (.14, .08, .09)), ball((.13, .1, 2.0), .055), rod((-.1, .1, 1.88), (-.27, .1, 1.83), .035, .02)), (-.35, 0, 1.75), (.25, .2, 2.1), matt('#8a90a4'), .007)
@thing(3.0, 1.7, ROOF)
def skylight(rng):
    solid('glass', slab([(-1.3, .25), (1.3, .25), (0, 1.35)], .7, .01, .3), (-1.4, -.5, .2), (1.4, 1.1, 1.4), glow('#ffcf7a', 1.6), .02); fr = matt('#2c2a34'); cubes('kerb', [(-1.42, 1.42, -.5, 1.1, -.1, .27)], fr)
    tubes('bars', [beam((x, -.42, .25), (0, -.42, 1.38), .035) for x in np.linspace(-1.33, 1.33, 6)] + [beam((-1.33 * k, -.43, 1.38 - 1.13 * k), (1.33 * k, -.43, 1.38 - 1.13 * k), .03) for k in (.35, .68, 1)], fr)

# ---------- down on the seabed ----------
def reef_prop(key, w, h, kind, colours, n, size):
    def f(rng):
        for i in range(n): coral(rng, rng.uniform(-w * .28, w * .28), rng.uniform(0, .8), -.05, size * rng.uniform(.7, 1.1), kind, colours[i % len(colours)])
    f.__name__ = key; thing(w, h, SEA)(f)
@thing(2.6, 4.2, SEA)
def kelp_tall(rng):
    for x in (-.6, 0, .55): kelp(rng, x, rng.uniform(0, .6), -.1, rng.uniform(2.8, 3.9), 3)
@thing(3.0, 2.0, SEA)
def chest(rng):
    solid('box', box((0, .4, .42), (.95, .55, .45), .03), (-1, -.2, -.1), (1, 1, .9), grain('#6a4226'), .014); lid = lambda x, y, z: np.maximum(length(y - .95, (z - 1.05)) - .58, np.maximum(np.abs(x) - .95, .95 - .2 * (y - .95) - z))
    solid('lid', turn(lid, -.55, 0, (0, .95, .9)), (-1, -.2, .5), (1, 2.2, 2), grain('#7a4c2a'), .016); solid('iron', join(*[box((x, .4, .42), (.06, .58, .47), .01) for x in (-.7, .7)], box((0, -.17, .72), (.12, .03, .14), .02)), (-1, -.25, -.1), (1, 1.05, .95), plain('brass', '#c89a3a', .35, 1, .6), .012)
    p = np.stack([rng.normal(0, .5, 260).clip(-.85, .85), rng.uniform(0, .8, 260), .86 + rng.uniform(0, .2, 260)], -1); solid('gold', bumpy(ball((0, .4, .8), (.85, .5, .28)), .09, .05), (-.9, -.15, .8), (.9, .95, 1.15), plain('gold', '#ffc22e', .2, 1), .012); bulbs(p[:8] + [0, -.2, .12], .05, '#ff4a8a', 1.5); bulbs(p[8:14] + [0, -.2, .12], .045, '#4affd0', 1.5)
@thing(2.4, 2.6, SEA)
def anchor(rng):
    a = .22; t = lambda f: turn(f, a, 1, (0, .3, .2)); arc = [(.85 * math.sin(k), .3, .95 - .85 * math.cos(k)) for k in np.linspace(-1.35, 1.35, 16)]
    solid('anchor', bumpy(t(join(rod((0, .3, .1), (0, .3, 1.95), .08, .06), ring((0, .3, 2.1), .15, .04), rod((-.5, .3, 1.7), (.5, .3, 1.7), .055), path(arc, .075), *[ball((s * .84, .3, .85), (.17, .1, .15)) for s in (-1, 1)])), .15, .02), (-1.3, .1, -.15), (1.4, .55, 2.5), plain('iron', '#7a5a48', .8, .4, .9), .013)
    coral(rng, -.6, .1, -.05, .35, 0, '#ff9a3c'); coral(rng, .75, .0, -.05, .3, 1, '#c04ae0')
@thing(2.4, 2.3, SEA)
def clam(rng):
    rib = lambda s: lambda x, y, z: np.maximum(np.abs(length(x, (y - .4) * 1.2, z * 1.5 * s) - .95 - .06 * np.cos(np.arctan2(x, 1.2 - y) * 11)) - .05, -s * z)
    sh = Mat('shell', '#c8a8e8', .3, 0, Coat_Weight=.6).m; solid('lower', move(rib(-1), (0, 0, .62)), (-1.15, -.6, -.1), (1.15, 1.4, .68), sh, .016); solid('upper', turn(move(rib(1), (0, 0, .62)), -.55, 0, (0, 1.2, .62)), (-1.15, -.9, .4), (1.15, 1.6, 2), sh, .016)
    solid('mantle', bumpy(ball((0, .4, .62), (.86, .65, .12)), .15, .04), (-1, -.4, .4), (1, 1.2, .85), Mat('mantle', '#1fc0b8', .2, 0, Coat_Weight=1).m, .016); solid('pearl', ball((0, -.0, .83), .2), (-.25, -.25, .6), (.25, .25, 1.1), Mat('pearl', '#fff4ee', .08, .1, Coat_Weight=1).m, .01)
@thing(2.2, 2.6, SEA)
def diver_sign(rng):
    tubes('post', [beam((0, .1, -.1), (0, .1, 1.5), .06)], upright('#6a5138')); solid('board', turn(bumpy(box((0, 0, 1.75), (.95, .05, .5), .02), .3, .02), .06, 1, (0, 0, 1.75)), (-1.1, -.12, 1.1), (1.1, .12, 2.4), grain('#a8845a'), .013); ink = plain('ink', '#1c1410', .8)
    text('NO', .34, (0, -.08, 1.95), ink, .004); text('PARKING', .36, (0, -.08, 1.55), ink, .004, 1.6)
@thing(3.2, 1.1, SEA, low=.15)
def fg_coral(rng):
    for x, c in ((-1.1, '#ff5a6e'), (-.3, '#c04ae0'), (.5, '#ff9a3c'), (1.15, '#58e0b0')): coral(rng, x, 0, -.1, rng.uniform(.3, .5), rng.integers(3), c)
@thing(3.0, 1.6, SEA, low=.15)
def fg_kelp(rng):
    for x in np.linspace(-1.1, 1.1, 6): kelp(rng, x, rng.uniform(-.2, .2), -.2, rng.uniform(.6, 1.3), 2)

# ---------- on the worktop ----------
@thing(3.6, 3.4, INDOORS)
def mug_big(rng):
    f = wrapped(lathe([(0, .0), (1.1, 0), (1.2, .12), (1.2, 2.8), (1.08, 2.8), (1.06, .3), (0, .3)], (-.25, .9, 0))); solid('mug', join(f, path([(.9, .9, 2.35), (1.35, .9, 2.4), (1.62, .9, 1.95), (1.6, .9, 1.25), (1.3, .9, .8), (.92, .9, .8)], .12)), (-1.5, -.4, -.05), (1.8, 2.2, 2.9), china('#e8483a'), .022)
    t = text("WORLD'S OKAYEST", .3, (-.25, -.42, 1.65), plain('ink', '#fff4e4', .5), .01, 1.75); text('DRIVER', .42, (-.25, -.42, 1.2), plain('ink', '#fff4e4', .5), .01, 1.4)
@thing(1.8, 3.0, INDOORS)
def shaker(rng):
    turned([(0, 0), (.62, 0), (.68, .1), (.5, 2.1), (0, 2.1)], (0, .6, 0), Mat('salt', '#dfe8ec', .06, 0, Transmission_Weight=.3, Coat_Weight=1).m, (-.75, -.15, -.05), (.75, 1.35, 2.2), .016)
    turned([(0, 2.05), (.55, 2.05), (.55, 2.3), (.4, 2.62), (0, 2.72)], (0, .6, 0), chrome(), (-.6, 0, 2), (.6, 1.2, 2.8), .014); text('REGRET', .3, (0, -.08, 1.0), plain('ink', '#25303a', .6), .01, .95)
@thing(3.2, 2.0, INDOORS)
def lemons(rng):
    peel = lambda c: (lambda m: m.bump(m.noise(26, 3), .5, .012).m)(Mat('peel', c, .35, 0, Coat_Weight=.4)); shape = lambda x, y, z, s, a: turn(melt(.1, ball((x, y, z), (s, s * .8, s * .78)), rod((x - s * 1.12, y, z), (x + s * 1.12, y, z), s * .16)), a, 1, (x, y, z))
    solid('lemon', shape(-.55, .7, .66, .82, .2), (-1.65, -.1, -.2), (.6, 1.6, 1.7), peel('#ffd21e'), .017); solid('lime', shape(.85, .4, .48, .58, -.35), (.0, -.2, -.1), (1.6, 1.1, 1.2), peel('#7ac22e'), .014)
@thing(2.4, 4.4, INDOORS)
def utensils(rng):
    turned([(0, 0), (.75, 0), (.85, .15), (.8, 1.7), (.7, 1.7), (.7, .3), (0, .3)], (0, .7, 0), china('#2a7a8a'), (-.95, -.25, -.05), (.95, 1.65, 1.8), .018); w = upright('#c89a5c')
    solid('spoon', join(rod((-.2, .7, .4), (-.55, .7, 3.1), .06), ball((-.63, .7, 3.55), (.27, .08, .42))), (-1, .5, .3), (.1, .9, 4.1), w, .014); solid('turner', join(rod((.15, .8, .4), (.5, .8, 2.9), .055), turn(cut(box((.6, .8, 3.45), (.32, .03, .5), .03), *[box((.6 + d, .8, 3.45), (.035, .2, .33), .01) for d in (-.16, 0, .16)]), .14, 1, (.6, .8, 3.45))), (-.1, .6, .3), (1.2, 1, 4.2), matt('#25242a', .5), .014)
    solid('whisk', join(rod((0, .5, .4), (0, .5, 2.4), .07), *[path([(.34 * math.sin(k) * math.sin(a), .5 + .34 * math.sin(k) * math.cos(a), 3.2 - .82 * math.cos(k)) for k in np.linspace(.1, 3.1, 12)], .024) for a in np.arange(4) * .785]), (-.4, .1, .3), (.4, .9, 4.1), chrome(), .012)
@thing(1.9, 2.4, INDOORS)
def egg(rng):
    turned([(0, 0), (.55, 0), (.5, .12), (.2, .3), (.2, .5), (.6, .85), (.66, 1.2), (.56, 1.2), (.4, .85), (0, .7)], (0, .6, 0), china('#4a90d8'), (-.75, -.15, -.05), (.75, 1.35, 1.3), .015)
    solid('egg', lambda x, y, z: length(x * (1 + .16 * (z - 1.35)), (y - .6) * (1 + .16 * (z - 1.35)), (z - 1.4) * .78) - .56, (-.7, -.1, .6), (.7, 1.3, 2.25), Mat('shell', '#e8b48a', .5).m, .014); ink = plain('ink', '#2a1a14', .7)
    solid('face', join(ball((-.17, .02, 1.62), (.055, .05, .075)), ball((.17, .02, 1.62), (.055, .05, .075)), path([(-.16, .02, 1.3), (-.05, .0, 1.38), (.05, .0, 1.38), (.16, .02, 1.3)], .02)), (-.3, -.08, 1.2), (.3, .15, 1.75), ink, .008)
@thing(3.2, 3.5, INDOORS)
def toaster(rng):
    solid('case', cut(box((0, .8, 1.05), (1.35, .75, .85), .3), *[box((0, y, 1.9), (1.0, .11, .3), .02) for y in (.55, 1.05)]), (-1.45, 0, .1), (1.45, 1.65, 2), chrome(), .02); cubes('base', [(-1.25, 1.25, .1, 1.5, -.05, .25)], matt('#201f24'))
    bread = lambda y, z: slab([(-.82, z), (.82, z), (.86, z + .6), (.7, z + .85), (.3, z + .92), (-.3, z + .92), (-.7, z + .85), (-.86, z + .6)], .08, .04, y); m = Mat('toast', '#c8813a', .9); m.set(Base_Color=m.ramp(m.noise(6, 6), (.35, '#8a4a1c'), (.6, '#d8964a')))
    solid('bread', bumpy(join(bread(.55, 1.75), bread(1.05, 1.95)), .1, .012), (-1, .4, 1.6), (1, 1.2, 3), m.m, .016); solid('lever', box((1.42, .8, 1.3), (.12, .16, .06), .03), (1.25, .6, 1.2), (1.6, 1, 1.4), matt('#201f24'), .01); solid('dial', disc((-.8, .03, .6), .13, .05, .02), (-1, -.1, .4), (-.6, .15, .8), matt('#201f24'), .01)
@thing(2.6, 1.7, INDOORS)
def garlic(rng):
    lob = lambda x, y, z: length(x + .3, y - .5, (z - .48) * np.where(z > .48, .8, 1.05)) - .52 - .05 * np.cos(np.arctan2(y - .5, x + .3) * 7); solid('bulb', melt(.12, lob, rod((-.3, .5, .9), (-.22, .5, 1.2), .1, .05)), (-1, -.2, -.1), (.4, 1.2, 1.25), Mat('garlic', '#f2e8e4', .5).m, .014)
    solid('clove', turn(ball((.75, .1, .2), (.38, .2, .2)), .15, 1, (.75, .1, .2)), (.2, -.2, -.1), (1.25, .4, .5), Mat('clove', '#d8b0c0', .45).m, .011)

# ---------- at the fair ----------
@thing(3.0, 3.6, FAIR)
def ticket_booth(rng):
    solid('hut', cut(box((0, .8, 1.15), (1.0, .7, 1.2), .02), box((0, .05, 1.48), (.62, .3, .33), .06)), (-1.1, 0, -.1), (1.1, 1.6, 2.45), stripes('#d8332a', '#f7ecd6', 5), .016); solid('dark', box((0, .5, 1.6), (.6, .1, .43), .02), (-.7, .35, 1.1), (.7, .65, 2.1), matt('#1a1218'), .02)
    turned([(0, 2.35), (1.45, 2.35), (1.45, 2.45), (.5, 2.95), (0, 3.25)], (0, .8, 0), gloss('#1f8fe0'), (-1.5, -.7, 2.3), (1.5, 2.3, 3.3), .02); cubes('shelf', [(-.75, .75, -.15, .15, 1.08, 1.16)], grain('#8a5a34')); solid('sign', box((0, .04, 2.03), (.85, .05, .16), .03), (-.9, -.05, 1.8), (.9, .15, 2.3), matt('#2a1a20'), .012)
    text('TICKETS', .26, (0, -.03, 2.03), glow('#ffdc8a', 4), .01, 1.4); bulbs([(1.47 * math.sin(a), .8 - 1.47 * math.cos(a), 2.4) for a in np.linspace(-1.4, 1.4, 15)], .045)
@thing(2.4, 4.2, FAIR)
def balloons(rng):
    c = ('#ff3b4a', '#ffd23c', '#3aa0ff', '#5ad06a', '#c05af0', '#ff8a3c'); strings = []
    for i in range(13):
        x, y, z = rng.normal(0, .42), rng.uniform(-.2, .8), rng.uniform(2.4, 3.6); solid('balloon', lambda X, Y, Z, x=x, y=y, z=z: length(X - x, Y - y, (Z - z) * .84) - .27 - .04 * (Z - z), (x - .35, y - .35, z - .42), (x + .35, y + .35, z + .42), Mat('rubber', c[i % 6], .12, 0, Coat_Weight=1).m, .016); strings.append(beam((x, y, z - .3), (0, .2, 1.0), .007))
    tubes('strings', strings, matt('#f0e8e0')); solid('weight', join(box((0, .2, .3), (.35, .3, .35), .05), rod((0, .2, .5), (0, .2, 1.02), .04)), (-.5, -.2, -.1), (.5, .6, 1.1), gloss('#d8332a'), .014)
@thing(2.8, 2.8, FAIR)
def popcorn(rng):
    r = gloss('#d8332a'); cubes('cart', [(-1.0, 1.0, .0, 1.0, .45, 1.15), (-1.05, 1.05, -.05, 1.05, 2.1, 2.25)], r); cubes('posts', [(x, x + .06, y, y + .06, 1.1, 2.15) for x in (-.98, .92) for y in (0, .92)], plain('brass', '#d8a838', .25, 1)); solid('corn', bumpy(ball((0, .5, 1.15), (.88, .42, .55)), .09, .07), (-1, 0, 1.12), (1, 1, 1.85), Mat('corn', '#ffe49a', .7).m, .014)
    solid('wheels', join(*[join(ring((x, -.12, .38), .36, .035), *[turn(rod((x - .34, -.12, .38), (x + .34, -.12, .38), .016), a, 1, (x, 0, .38)) for a in np.arange(4) * .785]) for x in (-.6, .6)]), (-1.05, -.2, -.05), (1.05, 0, .8), plain('brass', '#d8a838', .3, 1), .011); text('POPCORN', .34, (0, -.02, .8), plain('ink', '#fff0d0', .5), .01, 1.7); text('MOSTLY AIR', .1, (0, -.07, 2.175), plain('ink', '#fff0d0', .5), .005, 1.0)
    bulbs([(x, -.08, 2.28) for x in np.linspace(-1, 1, 11)], .04)
@thing(3.4, 3.6, FAIR)
def little_tent(rng): big_top(0, 1.2, 0, 1.45, 1.9)
@thing(1.4, 4.4, FAIR)
def fair_lamp(rng):
    solid('post', join(rod((0, .2, -.1), (0, .2, 3.4), .07, .05), ball((0, .2, .1), (.2, .2, .2)), rod((-.45, .2, 3.4), (.45, .2, 3.4), .035)), (-.5, -.1, -.1), (.5, .5, 3.5), gloss('#1f5a4a'), .012); bulbs([(-.45, .2, 3.55), (.45, .2, 3.55), (0, .2, 3.75)], .15, '#ffe0a0', 6); f = cloth_('#e8342a'); solid('flag', slab([(.05, 3.0), (.05, 2.2), (.35, 2.4), (.62, 2.2), (.62, 3.0)], .012, .005, .1), (0, 0, 2.1), (.7, .2, 3.1), f, .01)
@thing(2.6, 3.4, FAIR)
def candyfloss(rng):
    for x, z, c in ((-.6, 1.9, '#ff9ad0'), (.05, 2.4, '#9ad8ff'), (.7, 1.95, '#ffd0e8')): solid('floss', bumpy(bumpy(ball((x, .3, z), (.4, .36, .55)), .22, .06, int(x * 9 + 20)), .06, .025), (x - .55, -.2, z - .7), (x + .55, .8, z + .7), Mat('floss', c, 1).m, .015); tubes('stick', [beam((x, .3, 1.0), (x, .3, z), .03)], matt('#f4ead8'))
    cubes('stand', [(-1.1, 1.1, -.05, .7, -.1, 1.05)], stripes('#d84a9a', '#f7ecd6', 5)); text('FLOSS', .4, (0, -.09, .5), plain('ink', '#5a1a40', .5), .01, 1.4)

reef_prop('coral_fan', 2.6, 2.2, 1, CORALS[:2], 3, 1.7); reef_prop('coral_brain', 2.4, 1.4, 2, ('#58e0b0', '#c04ae0'), 3, 1.1); reef_prop('coral_tube', 2.6, 2.0, 3, ('#c04ae0', '#ffd24a'), 4, .95)
if __name__ == '__main__':
    for n in sys.argv[1:] or ALL: ALL[n]()
