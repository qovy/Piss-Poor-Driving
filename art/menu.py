"""The garage behind the menus, and the objects the menu is made of. Usage: python art/menu.py [names]"""
import sys
from worlds import *
import mathutils  # Comes with bpy, so only after it.

ALL = {}
gloss = lambda c, r=.22: Mat('gloss', c, r, 0, Coat_Weight=1).m
gold = lambda: plain('gold', '#ffc63f', .24, 1, .1)
ink = lambda c='#f7efdc': plain('ink', c, .5)

def lamp(at, look, energy, size, colour=(1, 1, 1)):
    l = bpy.data.lights.new('lamp', 'AREA'); l.energy = energy; l.size = size; l.color = colour
    o = bpy.data.objects.new('lamp', l); bpy.context.scene.collection.objects.link(o); o.location = at
    o.rotation_euler = (mathutils.Vector(look) - mathutils.Vector(at)).to_track_quat('-Z', 'Y').to_euler(); return o

def garage():
    """A clean, dark workshop with honeycomb lights over a polished floor. The car stands in the middle."""
    reset(sun=0, sky=.05, warm=False, night=True); s = bpy.context.scene
    floor = Mat('floor', '#23262b', .2); n = floor.noise(.9, 8, .65); floor.set(Base_Color=floor.ramp(n, (.3, '#17191d'), (.72, '#2f3339')), Roughness=floor.math('MULTIPLY_ADD', n, .34, .03)); floor.bump(floor.noise(3, 4), .04, .01)
    mesh('floor', [(-20, -14, 0), (20, -14, 0), (20, 5, 0), (-20, 5, 0)], [(0, 1, 2, 3)], floor.m)
    X = np.linspace(-14, 14, 2400); y = 5 + .07 * (np.abs(((X * 1.6) % 2) - 1) > .55); v = np.concatenate([np.stack([X, y, np.full_like(X, z)], -1) for z in (0, 9)]); i = np.arange(len(X) - 1); k = len(X)
    mesh('wall', v, np.stack([i, i + 1, i + 1 + k, i + k], -1), plain('wall', '#2f343b', .5, .3, .3, 2))
    mesh('ceiling', [(-20, -14, 6.4), (-20, 5, 6.4), (20, 5, 6.4), (20, -14, 6.4)], [(0, 1, 2, 3)], plain('ceiling', '#101215', .8))
    # Honeycomb lights, flat under the ceiling.
    edges, r = {}, 1.12
    for q in range(-7, 8):
        for w in range(-3, 4):
            cx, cy = q * r * 1.5, .6 + w * r * math.sqrt(3) + (q % 2) * r * math.sqrt(3) / 2
            if abs(cx) > 10.5 or not -4.6 < cy < 4.2: continue
            c = [(round(cx + r * math.cos(a * math.pi / 3), 3), round(cy + r * math.sin(a * math.pi / 3), 3)) for a in range(6)]
            for a, b in zip(c, c[1:] + c[:1]): edges[tuple(sorted((a, b)))] = 1
    tubes('comb', [beam((*a, 6.3), (*b, 6.3), .032) for a, b in edges], glow('#dcebff', 13))
    # Along the back: a bench with drawers, a tyre rack, a road sign, and one duck.
    dark = plain('steel', '#2c3137', .35, .7, .25); red = paint('red', '#b0211a', .04, .08, -1)
    solid('chest', join(box((5.6, 4.2, .82), (1.5, .55, .74), .05)), (4, 3.5, 0), (7.2, 4.9, 1.7), red, .02); solid('top', box((5.6, 4.2, 1.6), (1.58, .6, .045), .02), (3.9, 3.5, 1.5), (7.3, 4.9, 1.7), dark, .016)
    solid('pulls', join(*[box((5.6 + sx * .74, 3.63, z), (.58, .02, .022), .01) for sx in (-1, 1) for z in (.32, .66, 1.0, 1.32)]), (4, 3.55, .2), (7.2, 3.72, 1.5), chrome(), .012)
    solid('gaps', join(*[box((5.6, 3.645, z), (1.44, .008, .007), .003) for z in (.5, .84, 1.17)], box((5.6, 3.645, .82), (.008, .008, .7), .003)), (4, 3.6, .05), (7.2, 3.7, 1.6), plain('gap', '#120404', .8), .008)
    solid('duck', move(melt(.05, ball((0, 0, 0), (.3, .19, .19)), ball((.2, 0, .27), .155), rod((-.24, 0, .06), (-.38, 0, .17), .06, .02)), (4.7, 4, 1.83)), (4.2, 3.7, 1.6), (5.2, 4.3, 2.4), Mat('duck', '#f0b000', .25, 0, Coat_Weight=.8).m, .012); solid('beak', ball((5.08, 4, 2.08), (.09, .07, .03)), (4.95, 3.85, 2), (5.25, 4.15, 2.16), Mat('beak', '#d8560c', .3).m, .008)
    t = rubber(); solid('tyres', join(*[ring((-6.6 + .84 * c, 4.2, .62 + 1.08 * q), .3, .15, axis=1) for c in range(4) for q in range(2)]), (-7.2, 3.8, .1), (-3.5, 4.6, 2.3), t, .022)
    solid('rack', join(*[rod((-7.1, y_, z), (-3.55, y_, z), .03) for z in (.17, 1.25) for y_ in (4.0, 4.4)], *[rod((x, y_, 0), (x, y_, 2.4), .035) for x in (-7.1, -3.55) for y_ in (4.0, 4.4)]), (-7.2, 3.9, 0), (-3.4, 4.5, 2.5), dark, .018)
    solid('cones', join(*[join(rod((x, y_, .02), (x, y_, .72), .22, .04), box((x, y_, .03), (.27, .27, .03), .01)) for x, y_ in ((8.3, 3.6), (8.95, 4.1))]), (7.9, 3.2, 0), (9.4, 4.5, .85), Mat('cone', '#f2560e', .45).m, .015)
    # Warm strips up the wall frame the bay.
    for x in (-8.6, -2.5, 2.5, 8.6): tubes('strip', [beam((x, 4.86, .5), (x, 4.86, 5.4), .035)], glow('#ff8a24', 6))
    solid('kerb', box((0, 4.9, .09), (14, .08, .09), .02), (-14, 4.7, 0), (14, 5, .2), dark, .04)
    lamp((0, -2.5, 6.1), (0, 1.5, 0), 420, 6, (.86, .93, 1)); lamp((0, 1.2, 6.1), (0, 5, 2.4), 260, 3, (.8, .9, 1)); lamp((-6, 1.5, 6), (-5.4, 4.6, 1), 300, 2, (.9, .95, 1)); lamp((6, 1.5, 6), (6, 4.6, 1), 220, 2, (.9, .95, 1))
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); s.collection.objects.link(cam); s.camera = cam
    cam.data.lens = 27; cam.location = (0, -9.6, 1.75); cam.rotation_euler = (math.radians(90.5), 0, 0)
    q = .5 if QUICK else 1; s.render.resolution_x, s.render.resolution_y = int(1920 * q), int(1080 * q); s.cycles.samples = 40 if QUICK else 110; s.view_settings.exposure = .3; s.render.film_transparent = False
    tmp = os.path.join(bpy.app.tempdir, 'garage.png'); s.render.filepath = tmp; bpy.ops.render.render(write_still=True)
    Image.open(tmp).convert('RGB').save(os.path.join(OUT, 'garage.webp'), quality=78, method=6); print('garage', os.path.getsize(os.path.join(OUT, 'garage.webp')) // 1024, 'KB')
ALL['garage'] = garage

def item(size=1.5, at=(0, 0, 0)):
    """Something for the menu, shot in a small studio: a soft key, and a hard rim so it stands off the dark."""
    def wrap(f):
        def make():
            reset(sun=3.2, sky=.95, warm=False); f(); lamp((-3, 2.5, 3), (0, 0, 0), 260, 1.2, (1, .86, .66)); lamp((3.4, 2, -.5), (0, 0, 0), 120, 1, (.6, .8, 1))
            shoot('menu-' + f.__name__, size, size, at, 210 / size, pitch=.16, samples=128, quality=82)
        ALL[f.__name__] = make; return f
    return wrap

@item()
def upgrades():
    st = plain('steel', '#c9ced4', .24, 1, .12); a = -.78
    jaw = cut(disc((0, 0, .46), .25, .075, .03), turn(box((0, 0, .66), (.115, .3, .24), .02), .26, 1, (0, 0, .46))); eye = cut(disc((0, 0, -.5), .19, .075, .03), disc((0, 0, -.5), .1, .4, .005))
    solid('spanner', turn(melt(.05, jaw, slab([(-.085, -.36), (.085, -.36), (.075, .3), (-.075, .3)], .055, .03), eye), a), (-.75, -.12, -.75), (.75, .12, .75), st, .007)
    red = gloss('#d3261c'); b = .78; solid('grip', turn(rod((0, -.16, -.62), (0, -.16, -.12), .125, .115), b), (-.75, -.32, -.75), (.75, 0, .75), red, .007)
    solid('ribs', turn(join(*[ring((0, -.16, z), .121, .012, 2) for z in (-.5, -.42, -.34, -.26)]), b), (-.75, -.32, -.75), (.75, 0, .75), plain('black', '#1b1c1f', .5), .006); solid('shaft', turn(join(rod((0, -.16, -.12), (0, -.16, .58), .045), box((0, -.16, .62), (.075, .022, .06), .01)), b), (-.75, -.32, -.75), (.75, 0, .75), chrome(), .006)
@item(1.72, (.06, 0, .06))
def customise():
    g = lambda f: turn(f, .3); solid('can', g(melt(.03, rod((0, 0, -.5), (0, 0, .2), .24), rod((0, 0, .2), (0, 0, .28), .235, .15))), (-.6, -.3, -.8), (.6, .3, .6), gloss('#7a34c9'), .008)
    solid('rims', g(join(ring((0, 0, -.72), .225, .022, 2), ring((0, 0, .245), .2, .022, 2), rod((0, 0, .36), (0, 0, .44), .1))), (-.6, -.3, -.85), (.6, .3, .65), chrome(), .006)
    solid('band', g(both(rod((0, 0, -.5), (0, 0, .2), .246), box((0, -.3, -.24), (.5, .3, .17), .01))), (-.6, -.4, -.6), (.6, 0, .4), ink('#ffc22e'), .006); solid('cap', g(join(rod((0, 0, .44), (0, 0, .56), .085), box((-.0, -.08, .53), (.02, .02, .02), .005))), (-.4, -.2, .2), (.2, .2, .75), gloss('#f2f0ea'), .005)
    rng = np.random.default_rng(4); solid('mist', join(*[ball((.12 + d * .55 + 0, rng.normal(0, .05), .5 + rng.normal(0, .05 + .16 * d)), .014 + .035 * rng.random()) for d in rng.random(46)]), (0, -.3, -.05), (.76, .3, 1.0), gloss('#a45cf5'), .007)
@item(1.5)
def cars():
    solid('ring', ring((-.3, 0, .36), .24, .026), (-.6, -.05, .06), (0, .05, .66), chrome(), .006); g = lambda f: turn(f, .5, 1, (-.2, 0, .14)); c = plain('nickel', '#d9dcdf', .2, 1, .1)
    solid('blade', g(cut(melt(.02, box((-.2, 0, -.42), (.062, .026, .36), .01), slab([(-.14, -.3), (-.08, -.36), (-.11, -.42), (-.07, -.5), (-.1, -.56), (-.07, -.64), (-.14, -.72)], .026, .008)), box((-.2, -.03, -.42), (.018, .014, .3), .004))), (-.7, -.08, -.75), (.7, .08, .3), c, .005)
    solid('head', g(cut(slab(smooth_outline([(-.38, -.06), (-.02, -.06), (.02, .1), (-.06, .26), (-.34, .26), (-.42, .1)], 6), .06, .04), disc((-.2, 0, .2), .045, .3, .005))), (-.7, -.12, -.2), (.4, .12, .5), gloss('#17191d'), .006)
    f = lambda q: turn(q, -.42, 1, (.2, 0, .1)); solid('fob', f(slab(smooth_outline([(.02, -.5), (.42, -.5), (.47, -.1), (.36, .16), (.08, .16), (-.03, -.1)], 8), .1, .07, -.1)), (-.4, -.25, -.75), (.8, .05, .45), gloss('#d3261c'), .007)
    solid('keys', f(join(*[box((.22, -.2, z), (.11, .02, .055), .03) for z in (-.02, -.18, -.34)])), (-.4, -.26, -.75), (.8, -.1, .45), ink(), .005); solid('loop', path([(-.2, 0, .14), (-.02, -.05, .3), (.2, -.1, .2), (.26, -.1, .12)], .018), (-.3, -.15, .05), (.35, .05, .35), chrome(), .005)
@item(1.3, (.02, 0, .0))
def driver():
    shape = melt(.1, ball((-.03, 0, .08), (.5, .4, .46)), box((.14, 0, -.24), (.36, .27, .16), .12)); hole = box((.42, 0, .06), (.42, .6, .15), .08)
    solid('helmet', cut(shape, hole, box((0, 0, -.72), (1, 1, .3), .02), k=.02), (-.6, -.45, -.45), (.62, .45, .58), gloss('#d3261c'), .008); inner = lambda x, y, z: shape(x, y, z) + .02
    solid('visor', both(inner, box((.42, 0, .06), (.44, .6, .17), .08)), (-.1, -.45, -.15), (.62, .45, .28), Mat('visor', '#0c1420', .04, .3, Coat_Weight=1).m, .007)
    band = lambda lo, hi: cut(both(lambda x, y, z: shape(x, y, z) - .006, lambda x, y, z: np.maximum(lo - np.abs(y), np.abs(y) - hi)), hole, box((0, 0, -.72), (1, 1, .3), .02)); solid('stripe', band(-1, .1), (-.6, -.12, -.45), (.62, .12, .6), ink('#f6f3ea'), .007)
    solid('hinge', disc((.0, -.385, .06), .06, .03, .01), (-.1, -.45, -.05), (.1, -.33, .15), chrome(), .005); solid('trim', both(lambda x, y, z: np.abs(shape(x, y, z)) - .016, lambda x, y, z: np.abs(z + .42) - .03), (-.6, -.45, -.48), (.6, .45, -.36), plain('rubber', '#17181b', .7), .007)
@item(1.56, (0, 0, .02))
def maps():
    solid('post', rod((0, .05, -.72), (0, .05, .7), .05), (-.1, -.05, -.8), (.1, .15, .78), steel('#b9bdc2'), .007); g = gloss('#14633f'); w = ink('#f4f1e8')
    for name, pts, z, words in (('one', [(-.6, -.15), (.42, -.15), (.62, 0), (.42, .15), (-.6, .15)], .42, 'NOWHERE'), ('two', [(.56, -.15), (-.36, -.15), (-.6, 0), (-.36, .15), (.56, .15)], .04, 'ALSO NO'), ('three', [(-.5, -.13), (.36, -.13), (.54, 0), (.36, .13), (-.5, .13)], -.31, 'HERE')):
        p = np.array(pts) + (0, z); m = gloss('#e8a11c') if name == 'three' else g; q = ink('#17181a') if name == 'three' else w
        solid(name, slab(p, .03, .015, -.03), (-.75, -.1, z - .2), (.75, .05, z + .2), m, .006); e = (p - (0, z)) * .9 + (0, z); solid('line', both(lambda x, y, zz, e=e: np.abs(poly2(e)(x, zz)) - .011, lambda x, y, zz: np.abs(y + .062) - .008), (-.75, -.08, z - .2), (.75, -.05, z + .2), q, .005); text(words, .17, ((-.05 if name != 'two' else .04), -.066, z), q, .006, .72)
@item(1.5, (0, 0, .02))
def jobs():
    g = gold(); cup = lathe([(0, -.1), (.12, -.08), (.26, .08), (.33, .3), (.35, .6), (.31, .6), (.29, .32), (.22, .12), (0, 0)], (0, 0, 0)); solid('cup', wrapped(cup), (-.42, -.42, -.15), (.42, .42, .66), g, .008); solid('rim', ring((0, 0, .6), .335, .022, 2), (-.4, -.4, .55), (.4, .4, .65), g, .006)
    solid('handles', join(*[path([(s * .31, 0, .5), (s * .46, 0, .52), (s * .55, 0, .4), (s * .5, 0, .24), (s * .36, 0, .13), (s * .22, 0, .08)], .032) for s in (-1, 1)]), (-.65, -.08, 0), (.65, .08, .62), g, .006)
    solid('stem', wrapped(lathe([(0, -.38), (.16, -.38), (.07, -.26), (.05, -.16), (.1, -.06), (0, -.06)], (0, 0, 0))), (-.25, -.25, -.42), (.25, .25, 0), g, .006); solid('base', join(box((0, 0, -.52), (.27, .27, .13), .02), box((0, 0, -.66), (.34, .34, .045), .02)), (-.4, -.4, -.75), (.4, .4, -.35), gloss('#191b1f'), .007); solid('plate', box((0, -.28, -.52), (.17, .012, .07), .005), (-.2, -.3, -.62), (.2, -.26, -.42), g, .005)
    s = [(math.sin(a * math.pi / 5) * (.15 if a % 2 == 0 else .065), .3 + math.cos(a * math.pi / 5) * (.15 if a % 2 == 0 else .065)) for a in range(10)]; solid('star', slab(s, .03, .01, -.315), (-.2, -.37, .1), (.2, -.27, .48), ink('#fff3cf'), .005)
@item(1.6, (0, 0, .0))
def chase():
    solid('bar', box((0, 0, -.16), (.72, .22, .07), .04), (-.8, -.3, -.3), (.8, .3, 0), gloss('#1a1c20'), .009); solid('feet', join(*[box((x, 0, -.28), (.09, .16, .07), .02) for x in (-.5, .5)]), (-.7, -.25, -.4), (.7, .25, -.15), steel('#8d9196'), .008)
    for x, c in ((-.42, '#ff2418'), (.42, '#1f62ff')): solid('lens', box((x, 0, .06), (.29, .2, .16), .08), (x - .34, -.3, -.15), (x + .34, .3, .3), Mat('lens', c, .08, 0, Emission_Color=linear(c), Emission_Strength=.35, Coat_Weight=1).m, .008); solid('core', rod((x - .16, -.1, .05), (x + .16, -.1, .05), .04), (x - .3, -.2, -.05), (x + .3, 0, .15), glow(c, 9), .008)
    solid('mid', box((0, 0, .03), (.12, .17, .13), .03), (-.2, -.25, -.15), (.2, .25, .2), chrome(), .007)
@item(1.5)
def dare():
    solid('card', box((0, 0, -.05), (.52, .07, .52), .04), (-.6, -.1, -.65), (.6, .1, .55), gloss('#f4f0e6', .4), .008); solid('head', box((0, -.005, .33), (.53, .085, .17), .04), (-.6, -.12, .1), (.6, .12, .55), gloss('#d3261c'), .008)
    solid('rings', join(*[ring((x, -.01, .5), .085, .024, 0) for x in (-.27, .27)]), (-.4, -.15, .38), (.4, .12, .64), chrome(), .006); text('TODAY', .2, (0, -.1, .3), ink(), .006, .74); text('?!', .62, (0, -.085, -.18), ink('#1a1b1e'), .012, .8)
@item(1.5)
def nitro():
    g = lambda f: turn(f, -.42); solid('tank', g(melt(.05, rod((0, 0, -.42), (0, 0, .16), .24), ball((0, 0, .2), .235))), (-.7, -.3, -.8), (.7, .3, .7), gloss('#1d5fd0'), .008); solid('valve', g(join(rod((0, 0, .4), (0, 0, .54), .075), rod((-.13, 0, .56), (.13, 0, .56), .04), rod((0, 0, .54), (0, 0, .64), .04))), (-.3, -.12, .1), (.7, .12, .8), chrome(), .006)
    solid('band', g(both(rod((0, 0, -.42), (0, 0, .16), .247), box((0, -.3, -.12), (.5, .3, .15), .01))), (-.7, -.4, -.7), (.7, 0, .5), ink(), .006); solid('bolt', g(slab([(.05, .02), (-.1, -.16), (-.01, -.16), (-.05, -.29), (.1, -.09), (.01, -.09)], .03, .008, -.245)), (-.5, -.32, -.6), (.5, -.2, .4), gloss('#ff7a14'), .005); solid('hoop', g(ring((0, 0, -.34), .25, .022, 2)), (-.7, -.4, -.8), (.7, .4, .5), chrome(), .006)
@item(1.5)
def airTime():
    solid('watch', disc((0, 0, -.06), .4, .09, .05), (-.5, -.12, -.5), (.5, .12, .4), chrome(), .008); solid('face', disc((0, -.075, -.06), .33, .02, .005), (-.4, -.11, -.45), (.4, -.04, .35), ink('#f8f5ec'), .006); solid('knob', join(rod((0, 0, .32), (0, 0, .5), .05), rod((-.0, 0, .47), (0, 0, .55), .1), turn(rod((0, 0, .38), (0, 0, .46), .05), .7, 1, (0, 0, -.06))), (-.45, -.12, .15), (.45, .12, .6), chrome(), .006)
    solid('hand', join(rod((0, -.105, -.06), (.13, -.105, .14), .016), ball((0, -.105, -.06), .034)), (-.1, -.15, -.15), (.2, -.08, .2), gloss('#d3261c'), .004); solid('ticks', join(*[turn(box((0, -.098, .21), (.012, .006, .035), .003), a * math.pi / 6, 1, (0, 0, -.06)) for a in range(12)]), (-.4, -.12, -.4), (.4, -.08, .3), ink('#22252a'), .004)
    for s in (-1, 1): solid('wing', join(*[rod((s * .38, .05, .02 - .1 * j), (s * (.72 - .09 * j), .05, .24 - .15 * j), .06, .035) for j in range(4)]), (min(s * .3, s * .8), -.05, -.5), (max(s * .3, s * .8), .15, .32), Mat('wing', '#f3f6fa', .5).m, .007)
@item(1.5, (0, 0, .02))
def coinBonus():
    g = gold(); rng = np.random.default_rng(2)
    for k, (x, y, n) in enumerate(((-.28, .1, 7), (.3, .12, 5), (.04, -.22, 3))): solid('pile', join(*[disc((x + rng.normal(0, .015), y + rng.normal(0, .015), -.6 + .105 * j), .26, .046, .015, 2) for j in range(n)]), (x - .35, y - .35, -.7), (x + .35, y + .35, .25), g, .008)
    c = turn(cut(disc((.04, -.2, .02), .29, .05, .015), cut(disc((.04, -.26, .02), .235, .035, .005), box((.04, -.26, .02), (.05, .1, .14), .01), box((.04, -.26, .02), (.14, .1, .05), .01))), .3, 0, (.04, -.2, .02)); solid('coin', c, (-.3, -.45, -.35), (.4, .05, .4), g, .006)
@item(1.5)
def armour():
    y0, y1 = -.22, .26; hoop = lambda y: [(-.55, y, -.5), (-.5, y, .02), (-.28, y, .42), (.28, y, .42), (.5, y, .02), (.55, y, -.5)]
    solid('cage', join(path(hoop(y0), .042), path(hoop(y1), .042), *[rod((x, y0, z), (x, y1, z), .036) for x, z in ((-.5, .02), (-.28, .42), (.28, .42), (.5, .02))], rod((-.5, y1, .02), (.28, y1, .42), .03), rod((.5, y1, .02), (-.28, y1, .42), .03), rod((-.54, y0, -.3), (.54, y0, -.3), .03)), (-.65, -.3, -.6), (.65, .35, .5), gloss('#f08a14'), .008)
    solid('feet', join(*[box((x, y, -.53), (.1, .1, .025), .01) for x in (-.55, .55) for y in (y0, y1)]), (-.7, -.35, -.58), (.7, .4, -.48), steel('#a9adb2'), .007); solid('pads', join(*[rod((s * .53, y0, -.22), (s * .5, y0, 0), .062) for s in (-1, 1)], rod((-.16, y0, .42), (.16, y0, .42), .062)), (-.62, -.3, -.3), (.62, -.14, .5), plain('pad', '#1b1c1f', .7), .007)
if __name__ == '__main__':
    for n in sys.argv[1:] or ALL: ALL[n]()
