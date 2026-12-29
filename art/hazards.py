"""Things on the road that want you to fail. Sizes match src/config/tuning.ts and src/physics/Hazards.ts."""
import sys
from nature import *
from props import prop, wood, upright, cloth_, MOON, SNOW, Y, K
import props
COLD = dict(sun=3.6, warm=False)

def planks():
    for name, moon in (('plank', False), ('plank-steel', True)):
        reset(**(MOON if moon else {})); m = paint('steel', '#8b8f94', .25, .4, 0, .8) if moon else wood('#7d6549')
        f = lambda x, y, z: box((0, .5, 0), (.405, 1.75, .055), .015)(x, y, z); solid('plank', bumpy(f, .25, .008 if not moon else .001), (-.44, -1.3, -.08), (.44, 2.3, .08), m, .012)
        solid('nails', join(*[ball((x, y, .055), .02) for x in (-.33, .33) for y in (-1.0, 1.9)], *[ball((x, -1.25, 0), .018) for x in (-.3, .3)]), (-.4, -1.3, -.03), (.4, 2.1, .09), chrome() if moon else steel('#5a4636'), .006); shoot(name, .9, .62, (0, .5, 0), samples=96)
    for name, moon in (('rail', False), ('rail-steel', True)):
        reset(**(MOON if moon else {})); c = steel('#9a9ea3') if moon else plain('rope', '#a58a5c', .9, 0, .5, 30); sag = lambda x: .1 * (x / .42) ** 2
        xs = np.linspace(-.42, .42, 9); solid('rope', bumpy(join(*[path([(x, 0, z + sag(x)) for x in xs], .02) for z in (.78, .42)]), .04, .006), (-.45, -.05, .35), (.45, .05, .95), c, .006)
        solid('post', bumpy(rod((-.42, 0, -.05), (-.42, 0, .95), .035), .1, .005), (-.5, -.06, -.06), (-.3, .06, 1.0), steel('#8b8f94') if moon else upright('#5f4a35'), .007); shoot(name, .96, 1.1, (0, 0, .48), samples=96)
def seesaw():
    reset(); solid('board', bumpy(box((0, .4, 0), (3.6, 1.2, .065), .015), .35, .008), (-3.65, -.85, -.09), (3.65, 1.65, .09), wood('#a07c50'), .017)
    P = paint('stripe', '#b3221a', .45, .5, -1); solid('stripes', join(*[box((s * 3.35, .4, 0), (.24, 1.21, .07), .012) for s in (-1, 1)]), (-3.65, -.85, -.1), (3.65, 1.65, .1), P, .014); solid('bolts', join(*[ball((x, -.8, 0), .03) for x in (-2.6, -1.3, 0, 1.3, 2.6)]), (-2.7, -.86, -.05), (2.7, -.75, .05), chrome(), .007); shoot('seesaw', 7.4, .6, (0, .4, 0), samples=96)
    reset(); A = lambda y: join(rod((-.34, y, 0), (0, y, .74), .045), rod((.34, y, 0), (0, y, .74), .045), rod((-.2, y, .3), (.2, y, .3), .03)); solid('frame', join(A(-.6), A(1.3), rod((0, -.75, .74), (0, 1.5, .74), .055)), (-.45, -.85, -.1), (.45, 1.6, .85), paint('frame', '#c8921a', .5, .7, .3, .5), .012); shoot('seesaw-foot', 1.0, 1.0, (0, 0, .4), samples=96)
def rollers():
    r = .27; reset(); end = Mat('rings', '#b58a55', .8); d = end.math('SQRT', end.math('ADD', end.math('POWER', end.axis(0), 2.0), end.math('POWER', end.axis(2), 2.0))); wob = end.math('ADD', d, end.math('MULTIPLY', end.noise(5, 4), .03)); ring_ = end.math('FRACT', end.math('MULTIPLY', wob, 30.0)); c = end.mix(end.ramp(ring_, (.6, 0.0), (.95, .75)), '#c59b64', '#6b4526'); c = end.mix(end.ramp(d, (.215, 0.0), (.235, 1.0)), c, '#3a281b'); end.set(Base_Color=c); end.bump(end.noise(18, 6, .7), .5, .01)
    solid('log', bumpy(disc((0, 0, 0), r, .9, .015), .12, .012, 4), (-.32, -.95, -.32), (.32, .95, .32), end.m, .01); shoot('log', .64, .64, (0, -.5, 0), samples=96, pitch=.03)
    reset(**COLD); solid('ball', bumpy(bumpy(ball((0, 0, 0), .265), .18, .025, 2), .07, .012, 3), (-.31,) * 3, (.31,) * 3, snow_mat(), .008); solid('grit', join(*[ball(tuple(.255 * v / np.linalg.norm(v)), .02) for v in np.random.default_rng(4).normal(0, 1, (14, 3)) * [1, 1, 1]]), (-.3,) * 3, (.3,) * 3, stone('#4a4d55'), .007); shoot('snowball', .64, .64, samples=96)
    reset(**MOON); solid('tank', join(disc((0, 0, 0), r, .8, .06)), (-.3, -.85, -.3), (.3, .85, .3), paint('tank', '#b8bcc0', .2, .5, -.3, .6), .009); solid('valve', join(ring((0, -.82, 0), .15, .02), rod((-.15, -.82, 0), (.15, -.82, 0), .018), rod((0, -.82, -.15), (0, -.82, .15), .018), disc((0, -.82, 0), .045, .05, .01)), (-.2, -.9, -.2), (.2, -.75, .2), paint('valve', '#b3221a', .2, .2, 0), .006); shoot('canister', .64, .64, (0, -.5, 0), samples=96, pitch=.03)
    reset(sun=5.2); props.weed(np.random.default_rng(5), .25, 0, 210, .75); shoot('tumble', .64, .64, samples=96)
    reset(**props.HOT); solid('ball', bumpy(bumpy(ball((0, 0, 0), .26), .16, .03, 5), .06, .01, 6), (-.31,) * 3, (.31,) * 3, lava_mat(3, .16, 11), .008); shoot('lavaball', .64, .64, samples=96)
def crates():
    s = .345
    for name, moon in (('crate', False), ('crate-moon', True)):
        reset(**(MOON if moon else {})); edge = [box((0, -s, z), (s, .02, .05), .006) for z in (-s + .05, s - .05)] + [box((x, -s, 0), (.05, .022, s), .006) for x in (-s + .05, s - .05)]
        if moon: solid('case', join(box((0, 0, 0), (s, s, s), .03), *edge, *[box((x, -s - .01, .02), (.05, .03, .07), .008) for x in (-.14, .14)]), (-.38,) * 3, (.38,) * 3, paint('case', '#a9adb2', .15, .4, -.3, .7), .008); text('SNACKS', .13, (0, -s - .025, -.17), plain('ink', '#b3221a', .5), .003)
        else:
            gaps = lambda x, y, z: .012 - np.abs(((z + s) % .138) - .069 + .069 * 0) ; solid('case', bumpy(cut(box((0, 0, 0), (s - .01, s - .01, s - .01), .01), *[box((0, -s, z), (s, .03, .006), .001) for z in (-.17, 0, .17)]), .25, .006), (-.37,) * 3, (.37,) * 3, wood('#a37c4c'), .008)
            solid('frame', bumpy(join(*edge, turn(box((0, -s, 0), (.42, .018, .045), .005), .785)), .2, .004), (-.37, -.38, -.37), (.37, -.3, .37), wood('#8a653b'), .007); text('FRAGILE', .11, (0, -s - .024, .0), plain('ink', '#2a1710', .8), .002)
        shoot(name, .78, .78, (0, 0, 0), samples=96)
def rocks():
    for name, k, scene, c, snow in (('rock-road', 21, {}, '#c98a52', False), ('rock-snow', 22, COLD, '#3a3f4a', True), ('rock-moon', 23, MOON, '#d8b98a', False), ('rock-desert', 24, dict(sun=5.2), '#6b2f1c', False), ('rock-lava', 25, dict(sun=4.6, sky=.8), '#cbbcae', False)):
        reset(**scene); t = .25; w = t * 2.1  # As tall as the physics shape is at 0.25 m.
        for i, (x, y, q) in enumerate(((0, 0, 1), (.1, -.6, .8), (-.15, .7, .9))): rock('rock', (x, y, .02), (w * 1.02 * q, .5, t * 1.02 * q), stone(c, 0, snow), k + i, .009)
        shoot(name, 1.24, .56, (0, 0, .12), samples=128)
def chips():
    reset(); solid('chip', bumpy(slab([(-.17, -.03), (.12, -.045), (.18, .0), (.05, .04), (-.14, .045)], .02, .006), .08, .006), (-.2, -.05, -.07), (.2, .05, .07), wood('#b08a58'), .004); shoot('chip', .4, .16, samples=64)
    reset(**COLD); solid('lump', bumpy(ball((0, 0, 0), (.07, .06, .055)), .06, .014), (-.1,) * 3, (.1,) * 3, snow_mat(), .004); shoot('chip-snow', .2, .16, samples=64)
    reset(**MOON); solid('bit', bumpy(slab([(-.12, -.04), (.1, -.05), (.13, .03), (-.06, .05)], .008, .003), .1, .01), (-.16, -.05, -.07), (.16, .05, .07), steel('#a9adb2'), .004); shoot('chip-moon', .34, .16, samples=64)
    reset(**props.HOT); solid('bit', bumpy(ball((0, 0, 0), (.1, .05, .05)), .06, .014), (-.14, -.08, -.08), (.14, .08, .08), lava_mat(9, .08, 9), .004); shoot('chip-lava', .26, .16, samples=64)
    reset(sun=5.2); tubes('twig', [((-.15, 0, -.03), (0, 0, .01), .008, .007), ((0, 0, .01), (.15, 0, -.01), .007, .004), ((0, 0, .01), (.08, 0, .05), .006, .003)], bark('#a5804a')); shoot('chip-twig', .36, .16, samples=64)

circle = lambda x, z, r: [(x + r * math.cos(a), z + r * math.sin(a)) for a in np.arange(18) * .34907]
def line(points, w=.035): return [slab([(a[0] - n[0], a[1] - n[1]), (b[0] - n[0], b[1] - n[1]), (b[0] + n[0], b[1] + n[1]), (a[0] + n[0], a[1] + n[1])], .004, .001) for a, b in zip(points, points[1:]) for n in [(lambda d: (-d[1] / np.hypot(*d) * w, d[0] / np.hypot(*d) * w))((b[0] - a[0], b[1] - a[1]))]]
fill = lambda p: slab(p, .004, .001); u = np.linspace(-.36, .36, 40)
SYMBOLS = {
    'whoops': ('SORRY', lambda: [fill([(-.36, -.16)] + [(x, -.05 + .1 * math.cos(x * 26.18)) for x in u] + [(.36, -.16)])]),
    'ditch': ('MIND IT', lambda: line([(-.36, .08), (-.17, .08), (0, -.2), (.17, .08), (.36, .08)], .05)),
    'kicker': ('WHEEE', lambda: [fill([(-.34, -.15), (.12, -.15), (.12, .16)])] + line([(.2, .2), (.33, .1), (.36, -.06)], .022)),
    'steps': ('STAIRS?', lambda: [fill([(-.32, -.18), (-.32, -.08), (-.12, -.08), (-.12, .04), (.08, .04), (.08, .16), (.3, .16), (.3, -.18)])]),
    'bridge': ('PROBABLY', lambda: line([(x, -.14 + 1.1 * x * x) for x in u[::4]], .03) + line([(x, .06 + 1.1 * x * x) for x in u[::4]], .014) + line([(-.33, -.2), (-.33, .24)], .028) + line([(.33, -.2), (.33, .24)], .028)),
    'seesaw': ('WOBBLY', lambda: line([(-.34, -.13), (.34, .15)], .032) + [fill([(-.13, -.2), (.13, -.2), (0, -.02)])]),
    'logs': ('INCOMING', lambda: [fill(circle(-.2, -.1, .12)), fill(circle(.07, -.1, .12)), fill(circle(-.06, .13, .12)), fill(circle(.29, .06, .07))]),
    'crates': ('FRAGILE', lambda: [fill([(x - .1, z - .1), (x + .1, z - .1), (x + .1, z + .1), (x - .1, z + .1)]) for x, z in ((-.22, -.12), (0, -.12), (.22, -.12), (-.11, .1), (.11, .1))]),
    'rocks': ('OUCH', lambda: [fill([(-.32, -.17), (-.27, .0), (-.12, .06), (.02, -.03), (.06, -.17)]), fill([(.1, -.17), (.14, -.05), (.25, -.02), (.34, -.17)]), fill([(0, .1), (.05, .22), (.18, .2), (.2, .08), (.08, .04)])]),
    'gap': ('MIND IT', lambda: [fill([(-.38, .02), (-.13, .02), (-.13, -.2), (-.38, -.2)]), fill([(.13, -.04), (.38, -.04), (.38, -.2), (.13, -.2)])] + line([(-.2, .12), (-.06, .21), (.08, .2), (.2, .09)], .024) + [fill([(.12, .07), (.24, .16), (.26, .0)])]),
    'loop': ('LOOPY', lambda: line([(.24 * math.sin(a), .04 - .22 * math.cos(a)) for a in np.linspace(0, 6.3, 22)], .034) + line([(-.38, -.19), (.38, -.19)], .032)),
    'spring': ('BOING', lambda: line([(-.16, -.2), (.16, -.14), (-.16, -.08), (.16, -.02), (-.16, .04), (.16, .1)], .026) + [fill([(-.14, .14), (.14, .14), (0, .32)])]),
    'boost': ('HOLD ON', lambda: [q for x in (-.24, 0, .24) for q in line([(x - .08, .17), (x + .07, 0), (x - .08, -.17)], .04)]),
    'vent': ('WINDY', lambda: [q for x in (-.2, 0, .2) for q in line([(x + .045 * math.sin(z * 26), z) for z in np.linspace(-.2, .16, 9)], .026)] + [fill([(x - .07, .15), (x + .07, .15), (x, .26)]) for x in (-.2, 0, .2)]),
    'current': ('WHOOSH', lambda: [q for z in (-.13, .02, .17) for q in line([(x, z + .035 * math.sin(x * 20)) for x in np.linspace(-.3 + abs(z - .02) * .7, .2 - abs(z - .02) * .7, 10)], .026)] + [fill([(.2, -.08), (.2, .12), (.36, .02)])]),
    'dominoes': ('OOPS', lambda: [fill([(x - .045, -.2), (x + .045, -.2), (x + .045 + t, .16 - t * .4), (x - .045 + t, .16 - t * .1)]) for x, t in ((-.3, .16), (-.08, .09), (.13, .03), (.32, 0))]),
}
def signs(which=None):
    for i, (k, (word, shape)) in enumerate(SYMBOLS.items()):
        if os.environ.get('SIGN', k) != k: continue
        reset(sun=3.8); a = np.random.default_rng(i).uniform(-.08, .08); d = .62; T = lambda f: turn(f, a, about=(0, 0, 1.75)); at = lambda f: T(move(f, (0, -.084, 1.77)))
        solid('post', rod((0, 0, -.1), (0, 0, 2.2), .034), (-.06, -.06, -.1), (.06, .06, 2.25), paint('post', '#6f7275', .75, .6, 0, .7), .006); dia = lambda s: lambda x, z: (np.abs(x) + np.abs(z - 1.75) - s) * .7071
        plate = lambda x, y, z: np.maximum(dia(d)(x, z) - .03, np.abs(y + .06) - .012); solid('plate', T(bumpy(plate, .4, .005, i)), (-.75, -.12, 1.0), (.75, 0, 2.5), paint('face', '#e0a412', .45, .5, 1.25), .008); ink = plain('ink', '#141312', .5)
        solid('edge', T(lambda x, y, z: np.maximum(np.abs(dia(d - .06)(x, z)) - .013, np.abs(y + .076) - .007)), (-.75, -.1, 1.0), (.75, -.05, 2.5), ink, .006); solid('symbol', at(join(*shape())), (-.5, -.12, 1.4), (.5, -.05, 2.15), ink, .005)
        solid('tag', turn(box((0, -.05, .93), (.45, .01, .13), .008), -a, about=(0, 0, .93)), (-.55, -.09, .7), (.55, 0, 1.15), paint('tag', '#e4e0d4', .5, .5, .85), .007); t = text(word, .2, (0, -.066, .925), ink, .002, .78); t.rotation_euler[1] = a; shoot(f'warn-{k}', 1.5, 2.6, (0, 0, 1.2), samples=128)
if __name__ == '__main__':
    for n in sys.argv[1:] or ['planks', 'seesaw', 'rollers', 'crates', 'rocks', 'chips', 'signs']: globals()[n]()
