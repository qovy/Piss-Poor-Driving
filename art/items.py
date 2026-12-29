"""Pick-ups, pedals, and pictures put together from the finished sprites: shop cards and app icons."""
import json, sys
from nature import *
HERE = os.path.dirname(os.path.abspath(__file__)); ICONS = os.path.join(HERE, '..', 'public', 'icons')
def load(n, folder=OUT): return Image.open(os.path.join(folder, n + '.webp')).convert('RGBA')

def fuel():
    """A dented jerrycan."""
    reset(); red = paint('red', '#a81c12', .22, .35, -.55); line = smooth_outline([(-.36, -.46), (.34, -.46), (.38, -.4), (.38, .22), (.2, .42), (-.3, .42), (-.38, .34), (-.38, -.4)], 6)
    X = lambda x, y, z: np.minimum(np.abs(x * .78 - z * .6 - .0), np.abs(x * .78 + z * .6 + .0)) - .026; inner = poly2(np.array(line) * .74)
    f = lambda x, y, z: np.maximum(slab(line, .15, .05)(x, y, z), -np.maximum(np.maximum(-X(x, y, z), inner(x, z)), .128 - np.abs(y)))
    solid('can', bumpy(f, .25, .004), (-.45, -.2, -.5), (.45, .2, .5), red, .007); solid('seam', slab(np.array(line) * 1.03, .012, .008), (-.45, -.05, -.5), (.45, .05, .5), red, .006)
    solid('handles', join(*[path([(-.24, y, .4), (-.24, y, .52), (.08, y, .52), (.08, y, .4)], .017) for y in (-.08, 0, .08)]), (-.3, -.12, .36), (.14, .12, .56), red, .005); solid('cap', turn(join(rod((.27, 0, .34), (.36, 0, .45), .05), rod((.34, 0, .43), (.39, 0, .49), .062)), 0), (.18, -.09, .26), (.48, .09, .57), steel('#a8a9ab'), .005)
    text('FUEL', .23, (0, -.152, -.02), plain('ink', '#e9e2d0', .5), .003, .56); shoot('fuel', 1.1, 1.2, samples=128)
def coin():
    reset(sun=3.4); gold = plain('gold', '#d79a22', .24, 1.0, .25, 9); r = .29
    f = lambda x, y, z: np.maximum(disc((0, 0, 0), r, .045, .012)(x, y, z), -np.maximum(length(x, z) - r * .84, .03 - np.abs(y)))
    reed = lambda x, y, z: f(x, y, z) + .004 * np.cos(np.arctan2(z, x) * 60) * (length(x, z) > r - .02); solid('coin', reed, (-.31, -.07, -.31), (.31, .07, .31), gold, .0035)
    a = .75; sp = cut(join(rod((-.13, -.03, 0), (.13, -.03, 0), .022), disc((.15, -.03, 0), .06, .022, .008), disc((-.15, -.03, 0), .05, .022, .008)), box((.2, -.03, .008), (.055, .1, .024), .004), disc((-.15, -.03, 0), .026, .1, .004)); solid('spanner', turn(sp, a), (-.24, -.07, -.24), (.24, 0, .24), gold, .0035); shoot('coin', .72, .72, samples=128, pitch=.02)
def garage():
    """The workshop behind the shop screens: an empty bay on the left for the car."""
    reset(sun=0, sky=.16, warm=False); w, h = 16.0, 8.0
    floor = Mat('floor', '#6d6a66', .45); n = floor.noise(.6, 9, .65); stain = floor.ramp(floor.noise(.35, 6, .6), (.5, 0.0), (.62, .75)); floor.set(Base_Color=floor.mix(stain, floor.ramp(n, (.3, '#4b4947'), (.7, '#7d7a75')), '#1d1b1a'), Roughness=floor.math('MULTIPLY_ADD', n, .5, .12)); floor.bump(n, .15, .02)
    mesh('floor', [(-14, -12, 0), (14, -12, 0), (14, 4, 0), (-14, 4, 0)], [(0, 1, 2, 3)], floor.m)
    X = np.linspace(-12, 12, 1600); y = 4 + .05 * np.abs(((X * 3.2) % 2) - 1); v = np.concatenate([np.stack([X, y, np.full_like(X, z)], -1) for z in (0, 8.5)]); i = np.arange(len(X) - 1); k = len(X)
    mesh('wall', v, np.stack([i, i + 1, i + 1 + k, i + k], -1), paint('wall', '#4d5a58', .75, .75, 1.6, .5))
    solid('peg', box((3.6, 3.86, 3.7), (3.3, .05, 1.35), .02), (.2, 3.7, 2.2), (7, 4, 5.2), wood('#8a6a45') if 'wood' in globals() else plain('peg', '#7d6244', .8, 0, .4), .04)
    st = steel('#9a9da0'); hang = []
    for j, x in enumerate(np.arange(.8, 6.6, .52)): L = .95 - .05 * j; hang += [rod((x, 3.74, 4.6), (x, 3.74, 4.6 - L), .035), cut(disc((x, 3.74, 4.65), .12, .03, .01), box((x, 3.74, 4.78), (.045, .1, .1), .004)), ring((x, 3.74, 4.55 - L), .085, .03)]
    solid('spanners', join(*hang), (.5, 3.6, 2.9), (6.8, 3.85, 4.9), st, .014)
    solid('bench', join(box((3.6, 3.2, 1.75), (3.5, .75, .07), .02), *[box((x, 2.6, .85), (.07, .07, .86), .01) for x in (.25, 3.6, 6.95)], box((3.6, 3.2, .5), (3.4, .7, .04), .01)), (0, 2.3, 0), (7.3, 4, 1.9), wood_('#6a4a2e'), .025)
    solid('box', join(box((1.2, 3.1, 2.06), (.55, .3, .24), .04), path([(.95, 3.1, 2.3), (.95, 3.1, 2.42), (1.45, 3.1, 2.42), (1.45, 3.1, 2.3)], .025)), (.5, 2.7, 1.8), (1.9, 3.5, 2.5), paint('red', '#8f1d14', .45, .3, 1.9), .012)
    solid('cans', join(*[disc((x, 3.2, 1.82 + q), .17, q, .02, axis=2) for x, q in ((2.4, .24), (2.85, .18), (5.6, .27))]), (2, 2.9, 1.8), (6, 3.5, 2.5), paint('can', '#c98b1d', .5, .3, 1.8, .4), .012)
    t = rubber(); tyres = [ring((x, 3.0, z), .5, .19, axis=2, squash=1.0) for x, z in ((-7.2, .22), (-7.16, .62), (-7.24, 1.02), (-6.05, .22))]; solid('tyres', join(*tyres), (-8, 2.2, 0), (-5.2, 3.8, 1.3), t, .025)
    solid('lift', join(box((-3.4, 1.4, .07), (3.1, .1, .07), .02), box((-3.4, -1.4, .07), (3.1, .1, .07), .02)), (-6.7, -1.7, 0), (-.1, 1.7, .2), paint('yellow', '#c8921a', .6, .7, .3), .02)
    def lamp(x, y, z, e, size, c=(1, .82, .6)): l = bpy.data.lights.new('lamp', 'AREA'); l.energy = e; l.size = size; l.color = c; o = bpy.data.objects.new('lamp', l); o.location = (x, y, z); bpy.context.scene.collection.objects.link(o)
    lamp(-3.4, -.5, 7.4, 1150, 2.4); lamp(3.8, 1.2, 6.8, 520, 1.6); lamp(-9, -5, 6, 160, 4, (.55, .72, 1))
    shoot('garage', w, h, (0, 0, 2.3), 100, pitch=.2, samples=160, quality=80)
def wood_(c): return plain('wood', c, .8, 0, .5, 6)
def logo():
    """The name on a road sign that has had a hard life."""
    reset(sun=3.8); W, H = 3.0, .98; face = paint('face', '#1d5a3a', .42, .45, -.62)
    r = lambda k: lambda x, z: length(np.maximum(np.abs(x) - W + .2 + k, 0), np.maximum(np.abs(z) - H + .2 + k, 0)) + np.minimum(np.maximum(np.abs(x) - W + .2 + k, np.abs(z) - H + .2 + k), 0) - .2
    holes = [disc(p, .055, 1, .001) for p in ((-2.45, 0, -.5), (2.42, 0, -.28))]
    solid('plate', bumpy(cut(lambda x, y, z: np.maximum(r(0)(x, z), np.abs(y) - .03), *holes), .6, .012, 5), (-3.1, -.12, -1.1), (3.1, .12, 1.1), face, .014)
    ink = plain('ink', '#ece8dc', .4, 0, .3, 6); solid('edge', lambda x, y, z: np.maximum(np.abs(r(.1)(x, z)) - .028, np.abs(y + .05) - .02), (-3.1, -.09, -1.1), (3.1, 0, 1.1), ink, .012)
    text('PISS POOR', .92, (0, -.075, .42), ink, .012, 4.9); text('DRIVING', .92, (0, -.075, -.42), ink, .012, 4.1)
    solid('bolts', join(*[ball((x, -.06, z), .05) for x in (-1.9, 1.9) for z in (-.76, .76)]), (-2, -.15, -.9), (2, 0, .9), chrome(), .008)
    solid('duck', move(melt(.05, ball((0, 0, 0), (.3, .19, .19)), ball((.2, 0, .27), .155), rod((-.24, 0, .06), (-.38, 0, .17), .06, .02)), (2.35, -.06, 1.13)), (1.8, -.4, .9), (2.9, .3, 1.7), Mat('duck', '#f0b000', .25, 0, Coat_Weight=.8).m, .01); solid('beak', ball((2.73, -.06, 1.38), (.09, .07, .03)), (2.6, -.2, 1.3), (2.9, .1, 1.46), Mat('beak', '#d8560c', .3).m, .007); solid('eye', ball((2.62, -.19, 1.45), .025), (2.55, -.25, 1.4), (2.7, -.1, 1.5), Mat('eye', '#080808', .05).m, .004)
    shoot('logo', 6.4, 2.75, (0, 0, .28), 110, pitch=.06, samples=128)
def studio(): reset(sun=3.4, sky=1.1, warm=False)
def dial():
    """The empty face of a dashboard dial; the game draws the scale and needle on top."""
    studio(); solid('rim', melt(.01, ring((0, 0, 0), .53, .045), ring((0, .02, 0), .56, .04)), (-.62, -.07, -.62), (.62, .08, .62), chrome(), .006); solid('face', disc((0, .05, 0), .52, .03, .01), (-.54, 0, -.54), (.54, .1, .54), plain('face', '#101113', .55, 0, .2, 9), .008); solid('hub', disc((0, .0, 0), .06, .03, .015), (-.1, -.05, -.1), (.1, .05, .1), plain('hub', '#2a2b2e', .4), .005); shoot('dial', 1.24, 1.24, density=210, pitch=.02, samples=128)
def part_engine():
    studio(); iron = plain('iron', '#6d7276', .45, .8, .4); solid('block', join(box((0, 0, 0), (.42, .3, .26), .03), box((0, 0, -.32), (.34, .24, .1), .04), *[box((x, -.3, -.02), (.03, .03, .22), .01) for x in (-.3, -.1, .1, .3)]), (-.5, -.4, -.5), (.5, .4, .3), iron, .009); solid('head', join(box((0, 0, .33), (.4, .22, .07), .03), *[rod((x, 0, .4), (x, 0, .45), .035) for x in (-.27, -.09, .09, .27)]), (-.45, -.27, .22), (.45, .27, .5), paint('red', '#b3221a', .25, .3, .2), .007)
    solid('pipes', join(*[path([(x, -.28, .16), (x + .02, -.44, .12), (x + .1, -.46, -.05), (.42, -.44, -.14)], .042) for x in (-.3, -.1, .1, .3)], rod((.3, -.44, -.14), (.62, -.44, -.18), .055)), (-.4, -.56, -.3), (.68, -.2, .25), steel('#a8876a'), .008); solid('pulley', join(*[cut(disc((x, -.36 if x < -.45 else -.1, z), r, .035, .01), ring((x, -.14, z), r, .02)) for x, z, r in ((-.55, -.12, .19), (-.52, .24, .1))]), (-.8, -.45, -.4), (-.35, .0, .4), steel(), .007)
    solid('filter', disc((.08, 0, .58), .25, .07, .02, axis=2), (-.2, -.28, .48), (.36, .28, .68), chrome(), .007); shoot('part-engine', 1.5, 1.3, (-.03, 0, .1), 150, pitch=.18, samples=128)
def part_suspension():
    studio(); t = np.linspace(0, 6.5 * 2 * np.pi, 180); z = np.linspace(-.38, .3, 180); solid('coil', path(list(zip(np.cos(t) * .2, np.sin(t) * .2, z)), .036), (-.26, -.26, -.44), (.26, .26, .36), paint('yellow', '#e0a412', .15, .2, -.6), .008); solid('rod', join(rod((0, 0, -.6), (0, 0, .0), .085), rod((0, 0, 0), (0, 0, .5), .035), disc((0, 0, -.42), .25, .025, .01, 2), disc((0, 0, .34), .25, .025, .01, 2)), (-.3, -.3, -.65), (.3, .3, .55), steel('#9a9da2'), .007); solid('eyes', join(*[cut(disc((0, 0, q), .1, .07, .02), disc((0, 0, q), .045, 1, .001)) for q in (-.62, .54)]), (-.13, -.1, -.75), (.13, .1, .66), steel('#5b5e62'), .006)
    for o in bpy.context.scene.collection.objects:
        if o.type == 'MESH': o.rotation_euler = (0, .45, 0)
    shoot('part-suspension', 1.5, 1.3, (0, 0, -.03), 150, pitch=.12, samples=128)
def part_tyres():
    from cars import wheel, steel_rim
    k = shoot; globals()['_'] = k; wheel('part-tyres', .43, .13, steel_rim('#c8ccd0', 8, '#d9d9d4'), 1.02)
SPOTS = {  # wheel x and y, wheel radius, seat x and y: the same numbers as src/config/tuning.ts
    'banger': (-.98, 1.02, -.52, -.2, .12, True), 'trolley': (-.74, .76, -.5, -.2, .1, False), 'bathtub': (-1.08, 1.1, -.62, -.25, .04, False), 'icecream': (-1.02, 1.04, -.5, -.05, .7, True),
    'roadster': (-1, 1.04, -.44, -.3, .04, True), 'shark': (-1.02, 1.06, -.44, -.22, 0, True), 'evader': (-1.17, 1.197, -.36, .24, -.42, True),
    'hotrod': (-1.08, 1.16, -.42, -.42, .02, False), 'jet': (-1.08, 1.14, -.44, -.1, -.02, True), 'monster': (-1.26, 1.28, -.86, -.18, .2, False), 'armoured': (-1.16, 1.2, -.5, .0, .1, False), 'rocket': (-1.18, 1.18, -.5, -.3, .06, False), 'golden': (-1.22, 1.26, -.42, .06, -.12, True),
    'truck': (-1, 1.04, -.56, -.2, .12, False), 'van': (-1.04, 1.06, -.52, 0, .72, False), 'frank': (-1.19, 1.2, -.44, -.15, .08, False), 'bubble': (-1.05, 1.08, -.58, -.22, .06, False), 'skipper': (-1.12, 1.16, -.52, -.24, .15, False)}
LARGE = {'evader': 1.08, 'hotrod': 1.08, 'jet': 1.16, 'monster': 1.2, 'armoured': 1.12, 'rocket': 1.16, 'golden': 1.16, 'van': 1.08, 'frank': 1.08, 'skipper': 1.08}  # `big` in src/render/cars.ts.
PARTS = json.load(open(os.path.join(HERE, '..', 'src', 'config', 'parts.json')))  # Written by cars.py.
TINT = {'skin': (.80, .68, .60), 'hair': (.33, .20, .13), 'cloth': (.70, .13, .11)}  # Roughly the default driver of src/config/looks.ts.
def dressed(name, folder=OUT):
    """A driver part in its default colours. The game does the same for the player's own."""
    a = np.array(load(name, folder)).astype(float); m = np.array(load(name + '-mask', folder))[..., :3] / 255
    for i, k in enumerate(('skin', 'hair', 'cloth')): a[..., :3] *= 1 + m[..., i:i + 1] * (np.array(TINT[k]) - 1)
    return Image.fromarray(a.clip(0, 255).astype(np.uint8))
def assembled(car, size=6.0, driver=True, scale=100, folder=OUT, girl='', hat='helmet', half=None, roof=True):
    """The whole car, chassis in the middle, with or without its driver. half picks what is behind or in front of the driver."""
    r, f, wy, sx, sy, under = SPOTS[car]; b = Image.new('RGBA', (int(size * scale),) * 2)
    def put(n, x, y, i=None): i = i or load(n, folder); b.alpha_composite(i, (round((size / 2 + x) * scale - i.width / 2), round((size / 2 - y) * scale - i.height / 2)))
    roof = roof and car == 'evader'  # The only one that closes.
    if half != 'front':
        put(car + '-back', 0, 0)
        if roof: put(car + '-roof-back', 0, 0)
    if driver: put('', sx, sy + .26, dressed(girl + 'torso')); put('', sx, sy + .82, dressed(girl + 'head')); put(hat, sx, sy + .82)
    if half == 'back': return b
    wheels = [(car + '-rear', r, wy), (car + '-front', f, wy)]
    if under: [put(*w) for w in wheels]
    if roof: put(car + '-roof', 0, 0)
    put(car + '-body', 0, 0)
    for n, (x, y, *_) in PARTS[car].items(): put(f'{car}-part-{n}', x, y)
    if not under: [put(*w) for w in wheels]
    return b
def cards():
    for c in SPOTS:
        a = assembled(c, driver=False); a = a.crop(a.getbbox()); k = min(340 / a.width, 190 / a.height); a = a.resize((round(a.width * k), round(a.height * k)), Image.LANCZOS); b = Image.new('RGBA', (360, 200)); b.alpha_composite(a, ((360 - a.width) // 2, 198 - a.height)); b.save(os.path.join(OUT, f'card-{c}.webp'), quality=84, method=6)
def postcards():
    for t in ('country', 'snow', 'moon', 'desert', 'volcano'): scene(t, 960, 540).resize((640, 360), Image.LANCZOS).convert('RGB').save(os.path.join(OUT, f'card-{t}.webp'), quality=82, method=6)
def bigs():
    """Each car, large, for the garage, in two layers so the game can seat the player's driver in between.
    3.9 x 3.2 metres, chassis in the middle, wheels on the bottom edge. Uses the parts made with BIG=1."""
    k = 230; radius = {'banger': .43, 'trolley': .3, 'bathtub': .66, 'icecream': .42, 'roadster': .42, 'shark': .42, 'evader': .36, 'hotrod': .48, 'jet': .44, 'monster': .82, 'armoured': .54, 'rocket': .5, 'golden': .42, 'truck': .47, 'van': .44, 'frank': .4, 'bubble': .6, 'skipper': .47}
    for c in SPOTS:
        size = LARGE.get(c, 1)
        for half in ('back', 'front'):
            a = assembled(c, scale=k, folder=BIG_OUT, driver=False, half=half, roof=False); low = round((3 - SPOTS[c][2] + radius[c]) * k) + 2; l = round((3 - 1.95 * size) * k)
            a.crop((l, low - round(3.2 * size * k), l + round(3.9 * size * k), low)).save(os.path.join(OUT, f'big-{c}-{half}.webp'), quality=68, method=6)
            if c == 'evader':  # Its roof is separate, so the wardrobe can take it off.
                n = 'evader-roof' + ('-back' if half == 'back' else ''); i = load(n, BIG_OUT); a = Image.new('RGBA', a.size); a.alpha_composite(i, ((a.width - i.width) // 2, (a.height - i.height) // 2))
                a.crop((l, low - round(3.2 * size * k), l + round(3.9 * size * k), low)).save(os.path.join(OUT, f'big-{n}.webp'), quality=68, method=6)
    for n in sorted(os.listdir(BIG_OUT)):  # The driver, closer still.
        if n[:-5].split('-')[0] in ('torso', 'head', 'girl', 'hat', 'helmet', 'upperArm', 'foreArm') and 'panic' not in n: Image.open(os.path.join(BIG_OUT, n)).save(os.path.join(OUT, 'big-' + n), quality=80, method=6)
def scene(t, W, H, ground=.76, zoom=.6, shift=300):
    """A still of a map, stacked the way the game does it."""
    s = load(t + '-sky'); k = max(W / s.width, H / s.height); s = s.resize((round(s.width * k), round(s.height * k)), Image.LANCZOS); b = Image.new('RGBA', (W, H)); b.paste(s, ((W - s.width) // 2, 0))
    for n, bottom, high in [(('clouds'), .5, .46)] * (t not in ('moon', 'volcano', 'desert')) + [(f'{t}-{i + 1}', *q) for i, q in enumerate(((.7, .42), (.74, .4), (.82, .42), (.88, .38)))]: l = load(n); q = high * H / l.height; l = l.resize((round(l.width * q), round(l.height * q)), Image.LANCZOS); two = Image.new('RGBA', (l.width * 2, l.height)); two.paste(l, (0, 0)); two.paste(l, (l.width, 0)); l = two.crop((shift, 0, shift + W, l.height)); b.alpha_composite(l, (0, max(0, round(bottom * H) - l.height)))
    g = load(t + '-ground'); g = g.resize((round(g.width * zoom), round(g.height * zoom)), Image.LANCZOS); y0 = round(ground * H - .85 * 85.3 * zoom); X = np.arange(W)
    for x in range(W): col = g.crop((x + 100, 0, x + 101, g.height)); b.alpha_composite(col, (x, max(0, y0 + round(14 * math.sin(x / W * 5 + 2) * H / 400))))
    return b
def icons():
    b = scene('country', 1024, 1024, .84, 1.5, 200); car = assembled('banger'); 
    for name, size, k in (('icon-512', 512, 1), ('icon-192', 192, 1), ('apple-touch-icon', 180, 1), ('favicon', 48, 1.12), ('icon-maskable-512', 512, .78)):
        c = car.rotate(15, Image.BICUBIC).resize((round(600 * 2.5 * k),) * 2, Image.LANCZOS); i = b.copy(); o = c.width // 2; i.alpha_composite(c.crop((max(0, o - 512), max(0, o - 500), o + 512, o + 524)), (max(0, 512 - o), max(0, 500 - o))); i.convert('RGB').resize((size, size), Image.LANCZOS).save(os.path.join(ICONS, name + '.png'), optimize=True)
def index():
    """Tells the game each picture's size in pixels, and which rows of the scenery are empty or solid."""
    out = {}
    for f in sorted(os.listdir(OUT)):
        n = f[:-5]; i = Image.open(os.path.join(OUT, f)); e = {'w': i.width, 'h': i.height}
        if n == 'clouds' or n[-2:] in ('-1', '-2', '-3', '-4'):
            a = np.array(i.convert('RGBA'))[..., 3]; rows = np.where(a.any(1))[0]; e['top'] = int(rows[0]); full = (a > 250).all(1); k = len(full)
            while k and full[k - 1]: k -= 1
            e['solid'] = k
            if k < i.height: c = np.array(i.convert('RGB'))[-1].mean(0).round().astype(int); e['below'] = '#%02x%02x%02x' % tuple(c)
        out[n] = e
    json.dump(out, open(os.path.join(HERE, '..', 'src', 'render', 'pictures.json'), 'w'), indent=0); print('indexed', len(out), 'pictures', sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT)) // 1024, 'KB')
if __name__ == '__main__':
    for n in sys.argv[1:] or ['fuel', 'coin', 'garage', 'logo', 'dial', 'part_engine', 'part_suspension', 'part_tyres', 'cards', 'postcards', 'bigs', 'icons', 'index']: globals()[n]()
