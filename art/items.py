"""Pick-ups, pedals, and pictures put together from the finished sprites: shop cards and app icons."""
import json, sys
from nature import *
HERE = os.path.dirname(os.path.abspath(__file__)); ICONS = os.path.join(HERE, '..', 'public', 'icons')
def load(n): return Image.open(os.path.join(OUT, n + '.webp')).convert('RGBA')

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

SPOTS = {  # wheel x and y, wheel radius, seat x and y: the same numbers as src/config/tuning.ts
    'banger': (-.98, 1.02, -.52, -.2, .12, True), 'trolley': (-.74, .76, -.5, -.2, .1, False), 'bathtub': (-1.08, 1.1, -.62, -.25, .04, False), 'icecream': (-1.02, 1.04, -.5, -.05, .7, True)}
def assembled(car, size=6.0, face='head'):
    """The whole car with its driver, chassis in the middle."""
    r, f, wy, sx, sy, under = SPOTS[car]; b = Image.new('RGBA', (int(size * 100),) * 2)
    def put(n, x, y): i = load(n); b.alpha_composite(i, (round(size * 50 + x * 100 - i.width / 2), round(size * 50 - y * 100 - i.height / 2)))
    put(car + '-back', 0, 0); put('torso', sx, sy + .26); put(face, sx, sy + .82); put('helmet', sx, sy + .82); wheels = [(car + '-rear', r, wy), (car + '-front', f, wy)]
    if under: [put(*w) for w in wheels]
    put(car + '-body', 0, 0)
    if not under: [put(*w) for w in wheels]
    return b
def cards():
    for c in SPOTS:
        a = assembled(c); a = a.crop(a.getbbox()); k = min(340 / a.width, 190 / a.height); a = a.resize((round(a.width * k), round(a.height * k)), Image.LANCZOS); b = Image.new('RGBA', (360, 200)); b.alpha_composite(a, ((360 - a.width) // 2, 198 - a.height)); b.save(os.path.join(OUT, f'card-{c}.webp'), quality=84, method=6)
    for t in ('country', 'snow', 'moon'): scene(t, 720, 400).resize((360, 200), Image.LANCZOS).convert('RGB').save(os.path.join(OUT, f'card-{t}.webp'), quality=82, method=6)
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
    for n in sys.argv[1:] or ['fuel', 'coin', 'pedals', 'cards', 'icons', 'index']: globals()[n]()
