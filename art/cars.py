"""The cars. Usage: python art/cars.py [banger trolley bathtub icecream roadster shark evader]"""
import sys
from kit import *

SIDE = -0.62  # The near side of the car, where its wheels are.

def wheel(name, r, half, hub, size, lugs=22, rim_r=0.6, tread=0.018):
    """One wheel, axle along Y, tread cut into the tyre."""
    reset(sun=2.6, sky=1.15)
    tyre = melt(0.02, disc((0, 0, 0), r - tread * 0.4, half, 0.05), ring((0, 0, 0), r * 0.82, half * 0.98, squash=1.0))
    tyre = cut(tyre, disc((0, 0, 0), r * rim_r, 1, 0.005), ring((0, -half, 0), r * 0.74, 0.006))
    carcass = both(tyre, disc((0, 0, 0), r, half * 1.04, min(half * .45, .09)))
    def treaded(x, y, z):
        a = np.arctan2(z, x); d = length(x, z)
        groove = np.maximum(np.abs(((a * lugs / 6.2832 + np.sign(y) * y * 4) % 1) - 0.5) - 0.16, (r - tread) - d)
        return np.maximum(carcass(x, y, z), -np.maximum(groove * 0.06, -(d - (r - tread))))
    solid('tyre', treaded, (-r, -half - .03, -r), (r, half + .03, r), rubber(), 0.0055 if r < 0.5 else 0.008)
    hub(r * rim_r, half)
    shoot(name, size, size, samples=128)

def steel_rim(colour, holes=8, cap='#c9ccd0'):
    def make(r, h):
        dish = lambda x, y, z: np.maximum(length(x, z) - r, np.abs(y + h * 0.35 - 0.05 * np.cos(length(x, z) / r * 4.2)) - 0.012)
        cuts = [disc((r * 0.68 * math.cos(a), 0, r * 0.68 * math.sin(a)), r * 0.13, 1, 0.004) for a in np.arange(holes) * 6.2832 / holes]
        solid('dish', melt(0.01, cut(dish, *cuts), ring((0, -h * 0.72, 0), r * 0.97, 0.016)), (-r - .03, -h - .05, -r - .03), (r + .03, h, r + .03), paint('rim', colour, 0.55, 0.45, -0.3), 0.005)
        solid('cap', ball((0, -h * 0.5, 0), (r * 0.34, 0.055, r * 0.34)), (-r * .4, -h, -r * .4), (r * .4, 0, r * .4), steel(cap), 0.004)
        solid('dark', disc((0, h * 0.3, 0), r * 0.99, 0.01, 0.004), (-r, 0, -r), (r, h, r), plain('dark', '#0c0b0c', 0.9), 0.008)
    return make

def layers(name, w, h, split, arches=()):
    """Splits a car at the driver's seat, so the driver can sit between the two pictures.
    Arches (x, z, radius) are cleared in the front picture, so the wheels show through."""
    def clear(img):
        a = np.array(img).astype(float); H, W = a.shape[:2]
        x = (np.arange(W) + .5 - W / 2) / DENSITY; z = (H / 2 - np.arange(H) - .5) / DENSITY
        for cx, cz, r in arches:
            d = np.hypot(x[None] - cx, z[:, None] - cz); a[..., 3] *= np.clip((d - r) * DENSITY + .5, 0, 1)
        return Image.fromarray(a.astype(np.uint8))
    shoot(f'{name}-back', w, h, (0, SIDE, 0), clip=(split, 60))
    shoot(f'{name}-body', w, h, (0, SIDE, 0), clip=(-59, split), post=clear)

def lamp(x, z, r, y=SIDE + 0.02, colour='#fff2cf', aim=(0.12, 0)):
    solid('lampring', ring((x, y, z), r, 0.016), (x - r - .03, y - .05, z - r - .03), (x + r + .03, y + .05, z + r + .03), chrome(), 0.004)
    solid('lamp', ball((x, y + .01, z), (r, 0.045, r)), (x - r, y - .06, z - r), (x + r, y + .06, z + r), glow(colour, 0.6), 0.005)

def banger():
    reset()
    top = smooth_outline([(-1.5, .02), (-1.53, .27), (-1.42, .4), (-1.05, .445), (-.74, .43), (-.66, .33, 1), (.27, .33, 1), (.36, .45), (.7, .47), (1.12, .4), (1.44, .24), (1.55, .05), (1.52, -.2), (1.3, -.3, 1), (-1.3, -.3, 1)])
    W, F = (-.98, -.52), (1.02, -.52)
    narrow = lambda x: 1 - 0.13 * np.clip((x - .55) / 1.0, 0, 1) ** 1.6 - 0.08 * np.clip((-x - .9) / .6, 0, 1) ** 2
    wing = lambda c: both(disc((c[0], 0, c[1] + .04), .6, .66, .1), box((c[0], 0, .1), (.75, .8, .44)))
    shape = melt(.09, slab(top, .6, .1, taper=narrow), wing(W), wing(F))
    wells = [disc((c[0], s * .55, c[1]), .5, .26, .03) for c in (W, F) for s in (-1, 1)]
    cockpit = box((-.2, 0, .5), (.5, .5, .56), .1)
    door = smooth_outline([(-.42, .34, 1), (.24, .34, 1), (.27, .05), (.2, -.17), (-.32, -.17), (-.42, .05)]); door2 = poly2(door)
    seam = lambda x, y, z: np.maximum(np.abs(door2(x, z)) - .008, .54 - np.abs(y))
    lid = lambda x, y, z: np.maximum(np.maximum(np.abs(x - .4 - .05 * z) - .007, .1 - z), -1)
    crease = lambda x, y, z: np.maximum(np.abs(z - .12) - .006, .56 - np.abs(y))
    body = cut(shape, *wells, cockpit, seam, lid)
    zones = lambda x, y, z: ((door2(x, z) < -.008) & (np.abs(y) > .5)).astype(int)
    solid('body', body, (-1.65, -.75, -.42), (1.65, .75, .55), [paint('teal', '#1f7f7c', .5, .75), paint('orange', '#c8651b', .42, .7)], .009, zones)
    # Rolled arch lips.
    for c in (W, F):
        lip = both(ring((c[0], -.655, c[1]), .505, .017), box((c[0], -.65, .12), (.7, .2, .5)))
        solid('lip', lip, (c[0] - .6, -.72, -.4), (c[0] + .6, -.6, .1), steel('#5c5a58'), .006)
    solid('sill', box((0.02, -.6, -.3), (.42, .05, .045), .02), (-.5, -.7, -.4), (.5, -.5, -.2), plain('sill', '#1b1a1c', .6), .008)
    solid('floor', box((0, 0, -.3), (1.25, .5, .09), .03), (-1.3, -.55, -.42), (1.3, .55, -.18), plain('under', '#141314', .8), .015)
    # Seat with ribs.
    seat = melt(.04, box((-.55, 0, .33), (.085, .44, .36), .07), box((-.24, 0, .0), (.33, .44, .09), .06))
    ribs = lambda x, y, z: seat(x, y, z) + .008 * np.cos(z * 62) * (z > .1)
    solid('seat', ribs, (-.75, -.5, -.15), (.15, .5, .75), leather('#7a4526'), .008)
    # Windscreen, steering wheel, mirror.
    fr = [(.46, .44), (.2, .94)]
    for y in (-.5, .5): solid('post', rod((.46, y, .42), (.2, y, .95), .017), (.15, y - .03, .4), (.5, y + .03, 1), chrome(), .005)
    solid('rail', join(rod((.2, -.5, .95), (.2, .5, .95), .017), rod((.46, -.5, .43), (.46, .5, .43), .014)), (.15, -.55, .38), (.5, .55, 1), chrome(), .006)
    solid('pane', turn(box((.33, 0, .69), (.004, .5, .29), .003), .48, about=(.33, 0, .69)), (.1, -.5, .4), (.55, .5, 1), glass(), .0045)
    w = turn(ring((.17, -.12, .5), .17, .014, axis=0), -.5, about=(.17, -.12, .5))
    solid('wheel', join(w, rod((.17, -.12, .5), (.42, -.12, .34), .018), turn(join(rod((.17, -.28, .5), (.17, .04, .5), .009), rod((.17, -.12, .5), (.17, -.12, .34),   .009)), -.5, about=(.17, -.12, .5))), (0, -.35, .25), (.5, .1, .75), plain('bakelite', '#17120f', .3), .005)
    solid('mirror', melt(.01, rod((.38, -.6, .5), (.36, -.72, .58), .009), disc((.36, -.74, .62), .06, .02, .01, 0)), (.25, -.83, .45), (.45, -.55, .72), chrome(), .005)
    # Lights, bumpers, exhaust, handle.
    lamp(1.31, .17, .1, -.6)
    solid('tail', box((-1.49, -.55, .16), (.035, .06, .075), .02), (-1.56, -.65, .05), (-1.42, -.45, .26), glow('#b01810', .25), .005)
    solid('bump', join(rod((1.56, -.62, -.16), (1.62, .5, -.16), .05), rod((1.4, -.6, -.16), (1.57, -.6, -.16), .03)), (1.35, -.75, -.25), (1.72, .6, -.08), chrome(), .008)
    solid('bump2', turn(join(rod((-1.6, -.62, -.13), (-1.6, .5, -.13), .05), rod((-1.62, -.62, -.13), (-1.3, -.64, -.13), .035)), .16, about=(-1.4, 0, -.13)), (-1.75, -.75, -.3), (-1.2, .6, 0), chrome(), .008)
    solid('pipe', cut(rod((-1.74, -.42, -.29), (-1.1, -.42, -.27), .04), rod((-1.8, -.42, -.29), (-1.6, -.42, -.29), .03)), (-1.8, -.5, -.36), (-1.05, -.35, -.2), steel('#54463c'), .005)
    solid('handle', rod((-.33, -.63, .2), (-.19, -.63, .2), .014), (-.4, -.68, .15), (-.1, -.58, .25), chrome(), .004)
    # Duct tape holding the rear panel on.
    tape = plain('tape', '#9da0a2', .38, .35, .3, 30)
    for a, l, out in ((.35, .27, 0), (-.6, .2, .012)):
        o = turn(box((-1.08, -.655 - out, .24), (l, .012, .045), .004), a, about=(-1.08, 0, .24)); solid('tape', o, (-1.45, -.69, -.05), (-.7, -.63, .5), tape, .005)
    # The duck.
    y = -.15
    solid('duck', bumpy(melt(.03, ball((1.02, y, .5), (.13, .085, .075)), ball((1.1, y, .62), .066), ball((.9, y, .55), (.05, .04, .04))), .05, .001), (.8, y - .1, .4), (1.2, y + .1, .72), Mat('duck', '#f2b90c', .35, 0, Subsurface_Weight=.3, Subsurface_Radius=(.03, .02, .005)).m, .005)
    solid('beak', ball((1.18, y, .61), (.045, .035, .016)), (1.1, y - .05, .58), (1.25, y + .05, .64), Mat('beak', '#d9560b', .4).m, .003)
    solid('eye', ball((1.125, y - .058, .64), .012), (1.1, y - .08, .62), (1.15, y - .04, .66), Mat('eye', '#080808', .1).m, .002)
    layers('banger', 3.6, 2.2, -.25, [(*W, .492), (*F, .492)])
    wheel('banger-rear', .43, .1, steel_rim('#a3281d', 8), 1.04)
    wheel('banger-front', .43, .1, steel_rim('#d5cdbb', 10), 1.04)

def trolley():
    reset()
    wire = chrome(); lo, hi = -.2, .5
    # The basket: walls that lean out, as rows of welded wire.
    left = lambda z: -.8 - .3 * (z - lo) / .7; right = lambda z: .8 + .34 * (z - lo) / .7; wide = lambda z: .34 + .1 * (z - lo) / .7
    rods = []
    for s_ in (-1, 1):
        for k in np.linspace(0, 1, 17):
            a = (left(lo) + (right(lo) - left(lo)) * k, s_ * wide(lo), lo); b = (left(hi) + (right(hi) - left(hi)) * k, s_ * wide(hi), hi); rods.append(rod(a, b, .0075))
        for z in np.linspace(lo, hi, 6): rods.append(rod((left(z), s_ * wide(z), z), (right(z), s_ * wide(z), z), .013 if z in (lo, hi) else .0075))
    for end in (left, right):
        for k in np.linspace(-1, 1, 9): rods.append(rod((end(lo), k * wide(lo), lo), (end(hi), k * wide(hi), hi), .0075))
        for z in np.linspace(lo, hi, 6): rods.append(rod((end(z), -wide(z), z), (end(z), wide(z), z), .013 if z in (lo, hi) else .0075))
    for x in np.linspace(-.8, .8, 14): rods.append(rod((x, -.34, lo), (x, .34, lo), .0075))
    solid('basket', join(*rods), (-1.2, -.5, -.25), (1.2, .5, .55), wire, .008)
    # Frame, castor forks, handle.
    f = [rod((-.86, s_ * .34, -.24), (.82, s_ * .34, -.24), .028) for s_ in (-1, 1)] + [rod((x, -.34, -.24), (x, .34, -.24), .022) for x in (-.8, 0, .78)]
    f += [rod((x, s_ * .42 - .06, -.24), (x, s_ * .42 - .06, -.34), .03) for x in (-.74, .76) for s_ in (-1, 1)] + [rod((-1.08, s_ * .42, .5), (-1.32, s_ * .42, .72), .02) for s_ in (-1, 1)]
    solid('frame', join(*f), (-1.4, -.6, -.4), (1.2, .6, .8), steel('#a7adb3'), .008)
    solid('grip', rod((-1.32, -.42, .72), (-1.32, .42, .72), .036), (-1.4, -.5, .6), (-1.2, .5, .8), plain('grip', '#c33d17', .35), .008)
    sign_ = solid('advert', box((.36, -.455, .15), (.27, .008, .13), .006), (0, -.5, 0), (.7, -.42, .3), plain('advert', '#e2b51c', .4), .006)
    text('AISLE 9', .15, (.36, -.468, .15), plain('ink', '#141414', .5))
    # Shopping: baguette, melon, cereal, milk.
    crust = Mat('crust', '#b8742c', .7); crust.set(Base_Color=crust.ramp(crust.noise(16, 6), (.35, '#7c4214'), (.65, '#d59a4c'))); y = .12
    loaf = turn(ball((.62, y, .55), (.075, .07, .42)), -.35, about=(.62, y, .55)); cuts = [turn(box((.56 + .03 * i, y - .07, .4 + i * .13), (.06, .03, .012), .008), .7, about=(.56 + .03 * i, y - .07, .4 + i * .13)) for i in range(4)]
    solid('loaf', cut(loaf, *cuts, k=.01), (.3, y - .1, .1), (.95, y + .1, 1), crust.m, .007)
    m = Mat('melon', '#2f5f22', .35); m.set(Base_Color=m.ramp(m.node('TexWave', 1, Vector=m.pos(), Scale=5, Distortion=4, Detail=2, Detail_Scale=2), (.35, '#173d14'), (.7, '#7fa04a')))
    solid('melon', ball((.3, .1, .04), (.23, .2, .19)), (0, -.15, -.2), (.6, .4, .3), m.m, .01)
    solid('cereal', turn(box((.86, .1, .28), (.07, .12, .2), .004), -.12, about=(.86, .1, .1)), (.7, -.1, 0), (1.05, .3, .6), plain('card', '#b3261b', .6), .008)
    solid('blanket', bumpy(box((-.35, 0, -.1), (.4, .33, .09), .05), .09, .012), (-.85, -.4, -.25), (.15, .4, .1), plain('blanket', '#4a5a6e', .95, 0, .4), .01)
    # Leaf blower, and the belts that hold it on.
    y = -.32
    solid('blower', melt(.04, rod((-1.0, y, -.03), (-.68, y, -.03), .125), ball((-.62, y, -.02), (.14, .1, .13))), (-1.2, y - .2, -.25), (-.4, y + .2, .2), paint('red', '#a8231a', .25, .5, -.2), .008)
    solid('nozzle', cut(rod((-1.55, y, -.06), (-1.05, y, -.03), .085, .06), rod((-1.7, y, -.07), (-1.3, y, -.04), .065)), (-1.65, y - .1, -.2), (-1, y + .1, .1), plain('nozzle', '#1b1b1d', .5), .006)
    solid('belts', join(*[cut(disc((x, y, -.03), .138, .022, .004, 0), disc((x, y, -.03), .12, .1, .004, 0)) for x in (-.95, -.72)]), (-1.05, y - .16, -.2), (-.65, y + .16, .14), leather('#3b2416'), .006)
    solid('screw', join(*[disc((-.62, y - .1, -.02), .055, .02, .005)]), (-.7, y - .15, -.1), (-.5, y, .06), steel('#b5b8bb'), .005)
    layers('trolley', 3.4, 2.4, -.2)
    def castor(r, h):
        solid('hub', cut(disc((0, 0, 0), r, h * .7, .01), *[disc((r * .6 * math.cos(a), 0, r * .6 * math.sin(a)), r * .2, 1, .004) for a in np.arange(5) * 1.2566]), (-r, -h, -r), (r, h, r), paint('yellow', '#c9571a', .2, .4, -.2), .004)
        solid('nut', ball((0, -h * .75, 0), (.035, .02, .035)), (-.05, -h * 1.2, -.05), (.05, 0, .05), chrome(), .003)
    for n in ('rear', 'front'): wheel(f'trolley-{n}', .3, .06, castor, .76, 26, .66, .01)

def bathtub():
    reset(); global SIDE; SIDE = -.62
    enamel = Mat('enamel', '#e9e6dd', .12, 0, Coat_Weight=1.0, Coat_Roughness=.03); low = enamel.node('MapRange', Value=enamel.axis(2), From_Min=-.4, From_Max=.35, To_Min=1.0, To_Max=0.0)
    chips = enamel.ramp(enamel.math('ADD', enamel.noise(5, 9, .7), enamel.math('MULTIPLY', low, .13)), (.7, 0.0), (.72, 1.0)); grime = enamel.math('MULTIPLY', enamel.ramp(enamel.math('ADD', enamel.noise(9, 8, .7), enamel.math('MULTIPLY', low, .4)), (.6, 0.0), (1.0, 1.0)), .75)
    enamel.set(Base_Color=enamel.mix(grime, enamel.mix(chips, '#e9e6dd', '#2a1a12'), '#6d5842'), Roughness=enamel.math('MULTIPLY_ADD', enamel.math('MAXIMUM', chips, grime), .6, .12))
    out = smooth_outline([(-1.5, .3), (-1.36, -.08), (-1.0, -.34), (-.3, -.38), (.6, -.38), (1.02, -.33), (1.28, -.05), (1.36, .3)])
    def plan(half, x0, x1):  # Rounded ends seen from above.
        m, l = (x0 + x1) / 2, (x1 - x0) / 2
        return lambda x: half * np.sqrt(np.clip(1 - np.clip((np.abs(x - m) - l * .45) / (l * .55), 0, 1) ** 2.2, .02, 1))
    P = plan(1, -1.52, 1.4); g = poly2(out)
    def tub(x, y, z):
        lean = .46 + .13 * np.clip((z + .38) / .68, 0, 1); d = np.maximum(g(x, z), 0); d = g(x, z)
        a, b = d + .16, np.abs(y) - lean * P(x) + .16
        return np.maximum(length(np.maximum(a, 0), np.maximum(b, 0)) + np.minimum(np.maximum(a, b), 0) - .16, z - .29)
    solid('tub', cut(tub, lambda x, y, z: np.maximum(tub(x, y, z) + .045, -z - .3), box((0, 0, .8), (3, 3, .51))), (-1.6, -.7, -.45), (1.5, .7, .36), enamel.m, .011)
    rim = lambda x, y, z: length(np.maximum(np.abs(length(np.maximum(np.abs(x + .065) - .86, 0), y * 1.0) - .6) - .02, 0), z - .3) - .042
    solid('rim', rim, (-1.65, -.75, .2), (1.55, .75, .4), enamel.m, .01)
    # Water, foam, a tap and a shower.
    solid('water', both(lambda x, y, z: tub(x, y, z) + .03, box((0, 0, .1), (2, 2, .1), .01)), (-1.5, -.65, 0), (1.4, .65, .22), Mat('water', '#7fa9ad', .05, 0, Coat_Weight=1.0).m, .014)
    rng = np.random.default_rng(3); foam = Mat('foam', '#ffffff', .55, 0, Subsurface_Weight=.6, Subsurface_Radius=(.08, .09, .1)); foam.bump(foam.node('TexVoronoi', Vector=foam.pos(), Scale=26), .9, .03)
    b = [ball((x, rng.uniform(-.45, .45), .25 + rng.uniform(0, .05)), rng.uniform(.07, .15)) for x in list(rng.uniform(-1.35, -.55, 26)) + list(rng.uniform(.3, 1.12, 30))]
    b += [ball((x, -.56, .33 + rng.uniform(-.02, .03)), rng.uniform(.05, .1)) for x in (-1.2, -1.1, -.98, .62, .72)] + [ball((.66, -.64, .2), .06), ball((.68, -.63, .1), .04)]
    solid('foam', bumpy(melt(.03, *b), .04, .006, 2), (-1.5, -.75, .0), (1.3, .6, .55), foam.m, .012)
    brass = plain('brass', '#c79a3b', .22, 1.0, .35)
    solid('tap', join(path([(1.3, 0, .28), (1.3, 0, .55), (1.26, 0, .64), (1.16, 0, .67), (1.05, 0, .63), (1.03, 0, .55)], .036), rod((1.3, -.13, .42), (1.3, .13, .42), .022), *[ring((1.3, s_ * .15, .42), .045, .014) for s_ in (-1, 1)]), (.95, -.25, .2), (1.4, .25, .75), brass, .007)
    solid('shower', join(path([(-1.3, .1, .2), (-1.3, .1, 1.2), (-1.26, .1, 1.34), (-1.14, .1, 1.41), (-1.02, .1, 1.38)], .023), lambda x, y, z: np.maximum(length(x + .98, y - .1) - .13 + (z - 1.24) * .75, np.abs(z - 1.29) - .06)), (-1.4, -.1, .1), (-.8, .3, 1.5), brass, .007)
    # Monster truck undercarriage.
    red = paint('frame', '#8f1f16', .3, .8, -.7)
    fr = [rod((-.95, s_ * .36, -.42), (.95, s_ * .36, -.42), .045) for s_ in (-1, 1)] + [rod((x, -.55, -.62), (x, .55, -.62), .06) for x in (-1.08, 1.1)] + [ball((x, 0, -.62), (.14, .13, .14)) for x in (-1.08, 1.1)]
    fr += [rod((x, s_ * .4, -.62), (x * .5, s_ * .38, -.42), .032) for x in (-1.08, 1.1) for s_ in (-1, 1)]
    solid('frame', join(*fr), (-1.3, -.6, -.8), (1.3, .6, -.3), red, .012)
    layers('bathtub', 3.6, 3.2, -.2)
    def rim_(r, h):
        gold = paint('gold', '#b8862b', .3, .8, -.4, .7)
        solid('dish', cut(disc((0, 0, 0), r, h * .55, .03), disc((0, -h * .6, 0), r * .86, h * .5, .04), *[disc((r * .62 * math.cos(a), 0, r * .62 * math.sin(a)), r * .17, 1, .01) for a in np.arange(6) * 1.0472]), (-r, -h, -r), (r, h, r), gold, .007)
        solid('hub', melt(.02, disc((0, -h * .4, 0), r * .26, h * .5, .02), *[ball((r * .36 * math.cos(a), -h * .18, r * .36 * math.sin(a)), .022) for a in np.arange(6) * 1.0472 + .5]), (-r, -h * 1.1, -r), (r, h, r), steel('#b9bcc0'), .006)
        solid('dark', disc((0, h * .4, 0), r * .98, .01, .004), (-r, 0, -r), (r, h, r), plain('dark', '#0c0b0c', .9), .01)
    for n in ('rear', 'front'): wheel(f'bathtub-{n}', .66, .22, rim_, 1.5, 16, .47, .07)

def icecream():
    reset(); W, F = (-1.02, -.5), (1.04, -.5)
    line = smooth_outline([(-1.52, -.3, 1), (-1.55, .5), (-1.53, .84), (-1.36, .98), (-.4, 1.0), (.55, .99), (.8, .92), (1.02, .62), (1.16, .34, 1), (1.42, .26), (1.6, .1), (1.62, -.3, 1)])
    round_ = lambda x: 1 - .1 * np.clip((x - 1.0) / .62, 0, 1) ** 2
    wells = [disc((c[0], s_ * .55, c[1]), .5, .28, .03) for c in (W, F) for s_ in (-1, 1)]
    hatch = box((-.63, -.7, .43), (.62, .2, .23), .05); glassy = [(.66, .84), (.74, .84), (1.08, .36), (.66, .36)]
    window = slab(glassy, .9, .03); screen = lambda x, y, z: np.maximum(np.maximum(np.abs((x - 1.06) * .8 + (z - .36) * .55 + .0) - .03, np.abs(y) - .46), np.abs(z - .62) - .2)
    door = poly2([(.6, .9), (.78, .9), (1.2, .32), (1.12, .05), (.6, -.2)])
    seam = lambda x, y, z: np.maximum(np.abs(door(x, z)) - .007, .55 - np.abs(y)); roofhole = box((-.05, 0, 1), (.33, .34, .3), .05)
    ridge = lambda x, y, z: np.maximum(np.abs(z - .12) - .008, .59 - np.abs(y))
    solid('van', cut(slab(line, .64, .09, taper=round_), *wells, hatch, window, seam, roofhole, ridge), (-1.65, -.72, -.4), (1.75, .72, 1.08),
          [paint('cream', '#e6dcc4', .47, .7), paint('pink', '#c65f7c', .42, .85)], .011, lambda x, y, z: (z < .12).astype(int))
    solid('inside', slab(np.array(line) * [.95, .94], .5, .05), (-1.6, -.55, -.35), (1.7, .55, 1), plain('inside', '#1d1a1e', .7), .02)
    solid('panes', slab(glassy, .585, .01), (.5, -.62, .3), (1.2, .62, .95), Mat('window', '#20343c', .05, 0, Coat_Weight=1.0).m, .01)
    for c in (W, F): solid('lip', both(ring((c[0], -.645, c[1]), .505, .017), box((c[0], -.65, .12), (.7, .2, .5))), (c[0] - .6, -.7, -.4), (c[0] + .6, -.6, .1), steel('#5c5a58'), .006)
    # Counter, tubs of ice cream, awning.
    solid('counter', box((-.63, -.7, .2), (.66, .09, .016), .01), (-1.35, -.82, .15), (.1, -.58, .24), steel('#b9bcc0'), .007)
    cone = Mat('cone', '#c98a45', .7); cone.bump(cone.node('TexBrick', 1, Vector=cone.pos(), Scale=14), .8, .02); scoops = ['#e9a3b4', '#a9cf9a', '#f3e6c8', '#6b3d24', '#e8c25b']
    for i, c in enumerate(scoops):
        x = -1.1 + i * .235
        solid('cup', rod((x, -.62, .22), (x, -.62, .33), .02, .055), (x - .1, -.72, .18), (x + .1, -.5, .4), cone.m, .005)
        solid('scoop', bumpy(ball((x, -.62, .4), .068), .03, .006, i), (x - .1, -.72, .3), (x + .1, -.5, .5), Mat('scoop', c, .6, 0, Subsurface_Weight=.3, Subsurface_Radius=(.03, .02, .02)).m, .005)
    n = 12; x0, x1 = -1.3, .04
    awn = lambda x, y, z: np.maximum(np.maximum(np.abs(z - (.74 + (y + .63) * .55)) - .012, np.abs(y + .77) - .15), np.abs(x - (x0 + x1) / 2) - (x1 - x0) / 2)
    drop = lambda x, y, z: np.maximum(np.abs(y + .92) - .008, np.maximum(np.abs(x - (x0 + x1) / 2) - (x1 - x0) / 2, np.maximum(z - .59, (.53 - .035 * np.abs(np.sin((x - x0) / (x1 - x0) * n * np.pi))) - z)))
    solid('awning', join(awn, drop), (-1.4, -.96, .45), (.12, -.55, .8), [plain('white', '#e8e2d4', .85), plain('green', '#1d6b5f', .85)], .006, lambda x, y, z: (np.floor((x - x0) / (x1 - x0) * n) % 2).astype(int))
    text('MELTDOWN', .25, (-.28, -.655, -.02), plain('lettering', '#f3ead6', .4), .003, .95)
    solid('rimhatch', join(*[rod((a, b_, 1.0), (c, d, 1.0), .03) for a, b_, c, d in ((-.38, -.38, .28, -.38), (-.38, .38, .28, .38), (-.38, -.38, -.38, .38), (.28, -.38, .28, .38))]), (-.45, -.45, .92), (.35, .45, 1.06), chrome(), .008)
    # The cone on the roof.
    big = lambda x, y, z: np.maximum(length(x + .98, y) - (.09 + (z - .98) * .3), np.abs(z - 1.2) - .22) * .9
    solid('bigcone', big, (-1.3, -.3, .95), (-.6, .3, 1.45), cone.m, .009)
    solid('swirl', lambda x, y, z: (length(x + .98 + .02 * np.sin(z * 24), y + .02 * np.cos(z * 24)) - (np.clip(.29 - (z - 1.42) * .48, .0, 1)) * (.86 + .14 * np.abs(np.sin((z * 24 + np.arctan2(y, x + .98)) / 2)))) * .7 + 0 * np.maximum(0, 1.38 - z) + np.maximum(0, 1.38 - z), (-1.35, -.4, 1.35), (-.6, .4, 2.05), Mat('softserve', '#f4e4d0', .45, 0, Subsurface_Weight=.5, Subsurface_Radius=(.05, .04, .03)).m, .009)
    solid('flake', turn(box((-.8, -.12, 1.68), (.035, .035, .2), .012), -.5, about=(-.8, -.12, 1.68)), (-1.05, -.25, 1.4), (-.5, .05, 1.95), plain('flake', '#3d2114', .7, 0, .5, 40), .006)
    solid('cherry', ball((-.98, 0, 2.02), .07), (-1.1, -.1, 1.92), (-.88, .1, 2.12), Mat('cherry', '#8f0d14', .12, 0, Coat_Weight=1).m, .006)
    lamp(1.47, .08, .095, -.585); solid('tail', box((-1.54, -.56, .02), (.03, .05, .09), .02), (-1.6, -.65, -.1), (-1.45, -.45, .15), glow('#b01810', .25), .006)
    solid('bump', join(rod((1.66, -.6, -.2), (1.7, .5, -.2), .055), rod((1.52, -.62, -.2), (1.67, -.6, -.2), .04), rod((-1.62, -.6, -.2), (-1.62, .5, -.2), .055), rod((-1.62, -.6, -.2), (-1.48, -.62, -.2), .04)), (-1.75, -.72, -.32), (1.8, .6, -.1), chrome(), .01)
    solid('sill', box((.02, -.6, -.3), (.44, .05, .045), .02), (-.5, -.7, -.4), (.55, -.5, -.2), plain('sill', '#1b1a1c', .6), .01)
    layers('icecream', 4, 4.4, -.2, [(*W, .49), (*F, .49)])
    for n_ in ('rear', 'front'): wheel(f'icecream-{n_}', .42, .11, steel_rim('#c65f7c', 6, '#e6dcc4'), 1.02)

def alloy(colour, n, spread=.0, caliper='#c0261c'):
    """A big thin-spoked wheel with the brake showing through."""
    def make(r, h):
        a = np.arange(n) * 6.2832 / n + .3; at = lambda q, k, y: (r * k * math.cos(q), y, r * k * math.sin(q))
        spokes = [rod(at(q + s * spread * .35, .12, -h * .6), at(q + s * spread, .95, -h * .82), .026, .017) for q in a for s in ((-1, 1) if spread else (0,))]
        solid('rim', melt(.012, ring((0, -h * .85, 0), r * .96, .017), disc((0, -h * .62, 0), r * .2, .02, .01), *spokes), (-r - .03, -h - .04, -r - .03), (r + .03, 0, r + .03), Mat('rim', colour, .22, .9, Coat_Weight=.6).m, .0045)
        solid('rotor', cut(disc((0, -h * .1, 0), r * .74, .012, .004), *[disc((r * k * math.cos(q + k * 4), -h * .1, r * k * math.sin(q + k * 4)), .009, 1, .002) for q in np.arange(12) * .5236 for k in (.45, .6)]), (-r, -h, -r), (r, h, r), steel('#8d9094'), .004)
        solid('caliper', both(disc((0, -h * .15, 0), r * .82, .035, .01), box((r * .62, -h * .15, r * .3), (r * .26, .1, r * .34), .03)), (0, -h, -r * .2), (r, h, r), Mat('caliper', caliper, .3, 0, Coat_Weight=1).m, .004)
        solid('dark', disc((0, h * .3, 0), r * .99, .01, .004), (-r, 0, -r), (r, h, r), plain('dark', '#0c0b0c', .9), .008)
    return make
def gloss(name, colour, metal=.25):
    """Fresh paint. Nobody has crashed this one yet."""
    m = Mat(name, colour, .42, metal, Coat_Weight=.45, Coat_Roughness=.1, Specular_IOR_Level=.25); low = m.ramp(m.math('ADD', m.noise(9, 7, .7), m.node('MapRange', Value=m.axis(2), From_Min=-.35, From_Max=.1, To_Min=.32, To_Max=0.0)), (.68, 0.0), (1.0, .55))
    return m.set(Base_Color=m.mix(low, colour, '#5a4c3d')).m
def cabin(sx, sy, hide, screen, rake=.95, y=-.12):
    """Seat, steering wheel and a low windscreen, placed around the driver's seat."""
    o = lambda x, z: (sx + x, y, sy + z)
    seat = melt(.04, box((sx - .33, 0, sy + .24), (.075, .44, .33), .07), box((sx - .04, 0, sy - .1), (.33, .44, .08), .06)); solid('seat', lambda x, y_, z: seat(x, y_, z) + .007 * np.cos(z * 70) * (z > sy), (sx - .5, -.5, sy - .25), (sx + .35, .5, sy + .65), leather(hide), .008)
    c = o(.37, .38); solid('wheel', turn(join(ring(c, .155, .015, axis=0), rod((c[0], y - .15, c[2]), (c[0], y + .15, c[2]), .01), rod(c, (c[0], y, c[2] - .15), .01)), -.45, about=c), (c[0] - .2, -.35, c[2] - .25), (c[0] + .2, .1, c[2] + .25), plain('grip', '#141314', .5), .005)
    solid('column', rod(c, (c[0] + .3, y, c[2] - .2), .018), (c[0] - .1, y - .05, c[2] - .3), (c[0] + .4, y + .05, c[2] + .1), plain('column', '#1a191a', .5), .006)
    x, z, l = screen; top = (x - l * math.sin(rake), z + l * math.cos(rake)); mid = ((x + top[0]) / 2, 0, (z + top[1]) / 2)
    solid('screen', turn(box(mid, (.005, .5, l / 2), .003), -rake, about=mid), (top[0] - .1, -.52, z - .1), (x + .1, .52, top[1] + .1), glass(), .0045)
    solid('frame', join(*[rod((x, s * .51, z), (top[0], s * .51, top[1]), .014) for s in (-1, 1)], rod((top[0], -.51, top[1]), (top[0], .51, top[1]), .012)), (top[0] - .06, -.56, z - .06), (x + .06, .56, top[1] + .06), plain('trim', '#161517', .35), .005)
def supercar(name, outline, W, F, r, colours, zones, cuts, seat, hide, screen, rims, half=.62, wings=0, rake=.95):
    """What the fast ones share: a low body, open top, arches, sills and pipes. Anything already modelled is drawn with it."""
    narrow = lambda x: 1 - .16 * np.clip((x - .8) / .9, 0, 1) ** 1.8 - .06 * np.clip((-x - 1) / .6, 0, 1) ** 2
    shape = slab(outline, half, .07, taper=narrow)
    if wings: shape = melt(.08, shape, *[both(disc((c[0], 0, c[1] + wings), .57, half + .03, .1), box((c[0], 0, .1), (.72, .8, .42))) for c in (W, F)])
    wells = [disc((c[0], s * .55, c[1]), r + .065, .26, .03) for c in (W, F) for s in (-1, 1)]; sx, sy = seat
    solid('body', cut(shape, *wells, box((sx + .06, 0, sy + .42), (.46, .48, .5), .09), *cuts), (-1.85, -.75, -.5), (1.9, .75, .62), colours, .0065, zones)
    for c in (W, F): solid('lip', both(ring((c[0], -half - .02, c[1]), r + .078, .014), box((c[0], -half, .06), (.7, .2, .5))), (c[0] - .6, -half - .08, -.4), (c[0] + .6, -half + .05, .14), plain('lip', '#141315', .4), .006)
    solid('floor', box((0, 0, -.36), (1.25, .5, .09), .03), (-1.3, -.55, -.5), (1.3, .55, -.24), plain('under', '#141314', .8), .015)
    solid('sill', box((.02, -half + .01, -.44), (.5, .06, .025), .012), (-.55, -.74, -.5), (.6, -.5, -.38), plain('sill', '#161517', .35), .007)
    solid('pipe', join(*[cut(rod((-1.74, y, -.16), (-1.3, y, -.16), .045), rod((-1.8, y, -.16), (-1.6, y, -.16), .034)) for y in (-.46, -.34)]), (-1.82, -.54, -.24), (-1.25, -.26, -.08), steel('#8b7f78'), .005)
    cabin(sx, sy, hide, screen, rake)
    solid('mirror', melt(.01, rod((sx + .55, -.55, sy + .34), (sx + .52, -.7, sy + .42), .011), ball((sx + .5, -.71, sy + .45), (.075, .03, .035))), (sx + .35, -.8, sy + .28), (sx + .65, -.5, sy + .54), colours[0], .005)
    layers(name, 4, 3.4, -.25, [(*W, r + .058), (*F, r + .058)])
    for n, rim in zip(('rear', 'front'), rims): wheel(f'{name}-{n}', r, .11, rim, .98 if r < .425 else 1.0, 26, .74, .01)

def roadster():
    """All curves, all red, bought instead of a hobby."""
    reset(); W, F = (-1.0, -.5), (1.04, -.5)
    top = smooth_outline([(1.66, -.04), (1.5, .1), (1.05, .19), (.55, .23), (.32, .31, 1), (.26, .27, 1), (-.7, .3, 1), (-.78, .4), (-1.05, .38), (-1.45, .24), (-1.62, .06), (-1.54, -.24), (-1.48, -.34, 1), (-1.3, -.43, 1), (1.3, -.43, 1), (1.6, -.3)])
    door = poly2(smooth_outline([(-.42, .32, 1), (.3, .32, 1), (.38, .0), (.3, -.2), (-.3, -.2), (-.42, .02)])); vent = poly2([(-.46, .16), (-.3, .1), (-.36, -.08), (-.44, -.04)])
    cuts = [lambda x, y, z: np.maximum(np.abs(door(x, z)) - .007, .55 - np.abs(y)), lambda x, y, z: np.maximum(np.maximum(np.abs(x - .5 - .1 * z) - .006, .12 - z), -1)]
    # Golf clubs. For meetings.
    lean = lambda f: turn(f, -.43, about=(-1.11, 0, .54))
    solid('bag', lean(join(cut(box((-1.11, .1, .54), (.15, .15, .29), .07), box((-1.11, .1, .86), (.12, .12, .1), .05)), box((-.95, .1, .46), (.05, .11, .13), .035))), (-1.6, -.15, .1), (-.6, .35, 1.05), plain('bag', '#1e4a35', .6), .006)
    solid('trim', lean(join(box((-1.11, .1, .8), (.16, .16, .03), .02), box((-1.11, .1, .34), (.16, .16, .02), .015))), (-1.6, -.15, .1), (-.6, .35, 1.05), leather('#8a5228'), .006)
    for i, (dx, dz) in enumerate(((-.16, .3), (.0, .36), (-.3, .2), (-.08, .2))): solid('club', melt(.02, rod((-1.22, .02 + i * .05, .76), (-1.24 + dx, .02 + i * .05, .82 + dz), .012), turn(ball((-1.2 + dx, .01 + i * .05, .85 + dz), (.09, .035, .045)), .3, about=(-1.2 + dx, 0, .85 + dz))), (-1.8, -.05, .7), (-1.0, .3, 1.35), plain('wood', ('#5a2a12', '#c9ccd0', '#c9ccd0', '#2a2a2c')[i], .25, .5), .004)
    lamp(1.4, .06, .085, -.52); solid('tail', join(*[disc((-1.56, y, .06), .045, .02, .01, 0) for y in (-.5, -.38)]), (-1.64, -.58, 0), (-1.5, -.3, .13), glow('#b01810', .3), .005)
    solid('trim', join(rod((.95, -.655, .02), (.5, -.655, .02), .009), rod((-.32, -.65, .14), (-.18, -.65, .14), .013)), (-.4, -.7, -.02), (1, -.6, .18), chrome(), .004); solid('bump', rod((1.63, -.46, -.17), (1.63, .46, -.17), .035), (1.55, -.55, -.24), (1.72, .55, -.1), chrome(), .006)
    supercar('roadster', top, W, F, .42, [gloss('red', '#b3070c')], None, cuts, (-.3, .04), '#b07a48', (.36, .29, .42), [alloy('#d4d6da', 5, .14)] * 2, wings=.13)
def shark():
    """Made of corners. Has a fin."""
    reset(); W, F = (-1.02, -.5), (1.06, -.5)
    top = [(1.7, -.12), (1.64, -.03), (.98, .15), (.5, .25), (.36, .3), (-.68, .32), (-.8, .47), (-1.5, .4), (-1.68, .34), (-1.6, .12), (-1.54, -.32), (-1.3, -.44), (1.32, -.44), (1.68, -.33)]
    scoop = poly2([(-.5, .24), (-.1, .06), (-.2, -.12), (-.46, -.08)]); gills = [poly2([(x, .1), (x + .045, .1), (x - .03, -.14), (x - .075, -.14)]) for x in (.26, .37, .48)]; shut = poly2([(-.06, .3), (.3, .3), (.14, -.22), (-.24, -.22)])
    gill = lambda x, z: np.minimum(np.minimum(gills[0](x, z), gills[1](x, z)), gills[2](x, z))
    side = lambda f, d: (lambda x, y, z: np.maximum(f(x, z), d - np.abs(y)))
    cuts = [side(scoop, .5), side(gill, .57), lambda x, y, z: np.maximum(np.abs(z - .03 + .05 * x) - .009, .58 - np.abs(y))]
    zones = lambda x, y, z: ((scoop(x, z) < .012) | (gill(x, z) < .006) | (z < -.36)).astype(int)
    solid('fin', slab(smooth_outline([(-.92, .42, 1), (-1.2, .66), (-1.52, .92, 1), (-1.46, .66), (-1.5, .4, 1)]), .03, .02), (-1.6, -.05, .35), (-.85, .05, .98), gloss('yellow', '#e3a900', .1), .006)
    # The grin.
    solid('teeth', join(*[rod((1.5 + i * .058, -.55 + i * .014, -.12 - i * .004), (1.515 + i * .058, -.565 + i * .014, -.235), .031, .002) for i in range(4)]), (1.42, -.64, -.32), (1.76, -.4, -.08), plain('teeth', '#efeadc', .3), .003)
    solid('eye', turn(box((1.42, -.555, .0), (.13, .03, .022), .006), .26, about=(1.42, 0, .0)), (1.25, -.62, -.1), (1.6, -.48, .1), glow('#fff6de', 1.4), .004)
    solid('tail', box((-1.6, -.56, .27), (.05, .03, .02), .004), (-1.68, -.62, .22), (-1.5, -.5, .32), glow('#d01508', .8), .004)
    solid('split', box((1.64, 0, -.4), (.13, .5, .014), .006), (1.45, -.56, -.46), (1.82, .56, -.34), plain('matt', '#161618', .9), .007)
    supercar('shark', top, W, F, .42, [gloss('yellow', '#e3a900', .1), plain('carbon', '#121214', .35)], zones, cuts, (-.22, 0), '#1d1c1f', (.46, .26, .46), [alloy('#26272b', 5, .2, '#e3a900')] * 2, rake=1.08)
def evader():
    """A wing, some gold, and a briefcase nobody should ask about."""
    reset(); W, F = (-1.04, -.5), (1.08, -.5)
    top = smooth_outline([(1.72, -.1), (1.5, .04), (1.08, .15), (.6, .19), (.38, .27, 1), (-.62, .32, 1), (-.74, .5), (-1.05, .44), (-1.6, .3), (-1.7, .12), (-1.58, -.24), (-1.5, -.34, 1), (-1.3, -.44, 1), (1.32, -.44, 1), (1.66, -.3)])
    scoop = poly2(smooth_outline([(-.5, .22), (-.16, .12), (.0, -.1), (-.3, -.14), (-.47, -.05)])); sweep = lambda x, z: np.abs(z + .06 - .17 * np.sin((x + .1) * 1.25)) - .024
    cuts = [lambda x, y, z: np.maximum(scoop(x, z), .5 - np.abs(y)), lambda x, y, z: np.maximum(np.maximum(np.abs(x - .34 + .25 * z) - .008, .56 - np.abs(y)), np.abs(z) - .22)]
    gold = lambda: plain('gold', '#d9992b', .2, 1, .15); carbon = plain('carbon', '#141416', .8)
    zones = lambda x, y, z: np.where(scoop(x, z) < .014, 1, np.where((sweep(x, z) < 0) & (np.abs(y) > .4) & (x > .02), 2, np.where(z < -.37, 1, 0)))
    wing = lambda x, z: np.maximum(np.abs(z - .98 - (x + 1.5) * -.16 - .28 * (x + 1.5) ** 2) - .02 * np.clip(1.2 - (x + 1.5) ** 2 * 9, .2, 1), np.abs(x + 1.5) - .27)
    solid('wing', lambda x, y, z: np.maximum(wing(x, z), np.abs(y) - .66), (-1.82, -.7, .88), (-1.18, .7, 1.12), carbon, .006); solid('plate', join(*[slab([(-1.8, 1.1), (-1.22, .99), (-1.24, .9), (-1.76, .95)], .012, .008, y=s * .665) for s in (-1, 1)]), (-1.85, -.7, .8), (-1.15, .7, 1.13), gold(), .006)
    solid('stay', join(*[slab([(-1.36, .3), (-1.22, .34), (-1.44, .98), (-1.56, .98)], .018, .01, y=s * .3) for s in (-1, 1)]), (-1.62, -.34, .26), (-1.15, .34, 1.02), gold(), .006)
    c = (-1.0, -.02, .52); solid('case', join(box(c, (.17, .2, .05), .015), turn(box((-1.14, -.02, .68), (.02, .2, .13), .012), -.2, about=(-1.14, 0, .56))), (-1.3, -.26, .42), (-.78, .22, .86), leather('#3a2216'), .005)
    solid('cash', join(*[turn(box((-1.04 + i * .07, -.08 + (i % 3) * .06, .585 + (i % 2) * .022), (.06, .05, .018), .003), .1 * (i - 2), about=(-1.0, 0, .58)) for i in range(5)], turn(box((-1.2, -.2, .82), (.055, .004, .026), .002), .6, about=(-1.2, 0, .82)), turn(box((-1.34, -.2, .7), (.055, .004, .026), .002), -.4, about=(-1.34, 0, .7))), (-1.45, -.26, .52), (-.72, .15, .92), plain('cash', '#4d8a4a', .7), .004)
    lamp(1.44, .0, .045, -.53); lamp(1.33, .035, .045, -.56); solid('tail', box((-1.64, -.5, .2), (.03, .06, .014), .004), (-1.7, -.6, .16), (-1.58, -.4, .24), glow('#d01508', .8), .004); solid('split', box((1.64, 0, -.39), (.13, .5, .014), .006), (1.45, -.56, -.45), (1.82, .56, -.33), plain('matt', '#161618', .9), .007)
    supercar('evader', top, W, F, .43, [gloss('violet', '#4a1486', .35), carbon, gold()], zones, cuts, (-.18, 0), '#e4ddcf', (.5, .24, .46), [alloy('#d9992b', 10, 0, '#4a1486')] * 2, wings=.1, rake=1.05)

if __name__ == '__main__':
    for n in sys.argv[1:] or ['banger', 'trolley', 'bathtub', 'icecream', 'roadster', 'shark', 'evader']: globals()[n]()
