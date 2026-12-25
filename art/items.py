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
def pedals():
    for key, word, w in (('gas', 'GO', 1.3), ('brake', 'WHOA', 1.5)):
        reset(sun=3.4); pad = box((0, 0, 0), (w / 2, .07, .56), .06); ribs = lambda x, y, z: np.maximum(pad(x, y, z), -np.maximum(np.maximum(np.abs(((z + .02) % .11) - .055) - .017, y + .052), np.maximum(np.abs(x) - w / 2 + .1, np.maximum(np.abs(z) - .46, .2 - np.abs(z)))))
        solid('pad', ribs, (-w / 2, -.08, -.57), (w / 2, .08, .57), rubber(), .007); solid('frame', cut(box((0, .02, 0), (w / 2 + .055, .07, .615), .07), box((0, 0, 0), (w / 2 + .005, .3, .565), .06)), (-w / 2 - .07, -.07, -.63), (w / 2 + .07, .1, .63), chrome(), .008)
        text(word, .4, (0, -.075, -.01), plain('ink', '#e9e4d6', .5, 0, .35), .012, w * .84); shoot('pedal-' + key, w + .2, 1.36, density=200, pitch=.02, samples=128)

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
SPOTS = {  # wheel x and y, wheel radius, seat x and y: the same numbers as src/config/tuning.ts
    'banger': (-.98, 1.02, -.52, -.2, .12, True), 'trolley': (-.74, .76, -.5, -.2, .1, False), 'bathtub': (-1.08, 1.1, -.62, -.25, .04, False), 'icecream': (-1.02, 1.04, -.5, -.05, .7, True)}
def assembled(car, size=6.0, face='head', scale=100, folder=OUT):
    """The whole car with its driver, chassis in the middle."""
    r, f, wy, sx, sy, under = SPOTS[car]; b = Image.new('RGBA', (int(size * scale),) * 2)
    def put(n, x, y): i = load(n, folder); b.alpha_composite(i, (round((size / 2 + x) * scale - i.width / 2), round((size / 2 - y) * scale - i.height / 2)))
    put(car + '-back', 0, 0); put('torso', sx, sy + .26); put(face, sx, sy + .82); put('helmet', sx, sy + .82); wheels = [(car + '-rear', r, wy), (car + '-front', f, wy)]
    if under: [put(*w) for w in wheels]
    put(car + '-body', 0, 0)
    if not under: [put(*w) for w in wheels]
    return b
def cards():
    for c in SPOTS:
        a = assembled(c); a = a.crop(a.getbbox()); k = min(340 / a.width, 190 / a.height); a = a.resize((round(a.width * k), round(a.height * k)), Image.LANCZOS); b = Image.new('RGBA', (360, 200)); b.alpha_composite(a, ((360 - a.width) // 2, 198 - a.height)); b.save(os.path.join(OUT, f'card-{c}.webp'), quality=84, method=6)
    for t in ('country', 'snow', 'moon'): scene(t, 720, 400).resize((360, 200), Image.LANCZOS).convert('RGB').save(os.path.join(OUT, f'card-{t}.webp'), quality=82, method=6)
def bigs():
    """Each car, driver aboard, large and to the same scale, for the garage. Uses the parts made with BIG=1."""
    k = 230
    for c in SPOTS:
        a = assembled(c, scale=k, folder=BIG_OUT); l, t, r, f = a.getbbox(); w, h = round(3.9 * k), round(3.2 * k); b = Image.new('RGBA', (w, h)); b.paste(a.crop((l, t, r, f)), ((w - r + l) // 2, h - f + t)); b.save(os.path.join(OUT, f'big-{c}.webp'), quality=84, method=6)
def scene(t, W, H, ground=.76, zoom=.6, shift=300):
    """A still of a map, stacked the way the game does it."""
    s = load(t + '-sky'); k = max(W / s.width, H / s.height); s = s.resize((round(s.width * k), round(s.height * k)), Image.LANCZOS); b = Image.new('RGBA', (W, H)); b.paste(s, ((W - s.width) // 2, 0))
    for n, bottom, high in [(('clouds'), .5, .46)] * (t != 'moon') + [(f'{t}-{i + 1}', *q) for i, q in enumerate(((.7, .42), (.74, .4), (.82, .42), (.88, .38)))]: l = load(n); q = high * H / l.height; l = l.resize((round(l.width * q), round(l.height * q)), Image.LANCZOS); two = Image.new('RGBA', (l.width * 2, l.height)); two.paste(l, (0, 0)); two.paste(l, (l.width, 0)); l = two.crop((shift, 0, shift + W, l.height)); b.alpha_composite(l, (0, max(0, round(bottom * H) - l.height)))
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
    for n in sys.argv[1:] or ['fuel', 'coin', 'pedals', 'garage', 'logo', 'cards', 'bigs', 'icons', 'index']: globals()[n]()
