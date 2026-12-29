"""The cars. Usage: python art/cars.py [banger trolley bathtub icecream roadster shark evader cruiser]"""
import fcntl, json, sys
from kit import *

SIDE = -0.62  # The near side of the car, where its wheels are.

def wheel(name, r, half, hub, size, lugs=22, rim_r=0.6, tread=0.018, wall=None):
    """One wheel, axle along Y, tread cut into the tyre."""
    reset(sun=2.6, sky=1.15)
    tyre = melt(0.02, disc((0, 0, 0), r - tread * 0.4, half, 0.05), ring((0, 0, 0), r * 0.82, half * 0.98, squash=1.0))
    tyre = cut(tyre, disc((0, 0, 0), r * rim_r, 1, 0.005), ring((0, -half, 0), r * 0.74, 0.006))
    carcass = both(tyre, disc((0, 0, 0), r, half * 1.04, min(half * .45, .09)))
    def treaded(x, y, z):
        a = np.arctan2(z, x); d = length(x, z)
        groove = np.maximum(np.abs(((a * lugs / 6.2832 + np.sign(y) * y * 4) % 1) - 0.5) - 0.16, (r - tread) - d)
        return np.maximum(carcass(x, y, z), -np.maximum(groove * 0.06, -(d - (r - tread))))
    band = (lambda x, y, z: ((np.abs(length(x, z) - r * wall[1]) < r * wall[2]) & (y < 0)).astype(int)) if wall else None
    solid('tyre', treaded, (-r, -half - .03, -r), (r, half + .03, r), [rubber(), plain('wall', wall[0], .8, 0, .4)] if wall else rubber(), 0.0055 if r < 0.5 else 0.008, band)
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

HERE = os.path.dirname(os.path.abspath(__file__)); PARTS = os.path.join(HERE, '..', 'src', 'config', 'parts.json')
def split_off(part, names, region):
    """Moves faces of the named objects (None = all of them) inside a region of x, y, z into objects of their own."""
    for o in [o for o in bpy.data.objects if o.type == 'MESH' and not o.name.startswith(('part-', 'bare', 'top-'))]:
        if names and o.name.split('.')[0] not in names: continue
        if not region: o.name = f'part-{part}-{o.name}'; continue
        me = o.data; v = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', v); v = v.reshape(-1, 3)
        k = len(me.polygons[0].vertices); f = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', f); f = f.reshape(-1, k); m = np.empty(len(f), np.int32); me.polygons.foreach_get('material_index', m)
        inside = region(*v[f].mean(1).T)
        if not inside.any(): continue
        mats = list(me.materials); was = o.name; bpy.data.objects.remove(o)
        for name, keep in ((f'part-{part}-{was}', inside), (was, ~inside)):
            if keep.any(): used, g = np.unique(f[keep], return_inverse=True); mesh(name, v[used], g.reshape(-1, k), mats, smooth=True, pick=m[keep])
def bare(x0, x1, z0, z1, half=.33):
    """What is behind a bumper: a beam, a radiator, regret."""
    m, l, d = (x0 + x1) / 2, abs(x1 - x0) / 2, 1 if x1 > x0 else -1; q = (z0 + z1) / 2; t = (z1 - z0) / 2; lo, hi = min(x0, x1) - .04, max(x0, x1) + .04
    solid('bare', box((m - d * l * .3, 0, q), (l * .7, half, t), .02), (lo, -half - .02, z0 - .02), (hi, half + .02, z1 + .02), matt('#111112'), .008)
    solid('bare', join(rod((m + d * l * .4, -half - .02, q), (m + d * l * .4, half + .02, q), min(.04, t * .4)), *[rod((m - d * l, s_ * half * .8, q), (m + d * l * .4, s_ * half * .8, q), .028) for s_ in (-1, 1)]), (lo, -half - .12, z0 - .06), (hi, half + .12, z1 + .06), steel('#6f6a63'), .007)
    solid('bare', join(*[box((m - d * l * .3, -half - .012, z), (l * .62, .008, .006), .002) for z in np.arange(z0 + .03, z1 - .01, .028)]), (lo, -half - .04, z0), (hi, -half + .02, z1), steel('#4b4a48'), .004)
def layers(name, w, h, split, arches=(), parts={}):
    """Splits a car at the driver's seat, so the driver can sit between the two pictures.
    Arches (x, z, radius) are cleared in the front picture, so the wheels show through."""
    def clear(img, x0=0, z0=0):
        a = np.array(img).astype(float); H, W = a.shape[:2]
        x = x0 + (np.arange(W) + .5 - W / 2) / DENSITY; z = z0 + (H / 2 - np.arange(H) - .5) / DENSITY
        a[..., 3][a[..., 3] < 10] = 0  # Specks.
        for cx, cz, r in arches:
            d = np.hypot(x[None] - cx, z[:, None] - cz); a[..., 3] *= np.clip((d - r) * DENSITY + .5, 0, 1)
        return Image.fromarray(a.astype(np.uint8))
    for part, picks in parts.items():
        for names, region in picks: split_off(part, names, region)
    drawn = [o for o in bpy.data.objects if o.type in ('MESH', 'FONT', 'CURVE') and not o.name.startswith('top-')]; of = lambda o, part: o.name.startswith(f'part-{part}-')
    for o in drawn: o.hide_render = o.name.startswith('part-')
    shoot(f'{name}-back', w, h, (0, SIDE, 0), clip=(split, 60))
    shoot(f'{name}-body', w, h, (0, SIDE, 0), clip=(-59, split), post=clear)
    # Each part alone, minus whatever the car hides of it, so it fits back on exactly.
    where = {}
    for part in parts:
        v = np.concatenate([np.array([o.matrix_world @ q.co for q in o.data.vertices]) for o in drawn if of(o, part)]); up = v[:, 2] * math.cos(PITCH) + (v[:, 1] - SIDE) * math.sin(PITCH)
        x, y = [round(float(a.min() + a.max()) / 2, 2) for a in (v[:, 0], up)]; pw, ph = [round(float(a.max() - a.min()) + .05, 2) for a in (v[:, 0], up)]
        for o in drawn: o.hide_render = o.name.startswith('part-') and not of(o, part); o.is_holdout = not of(o, part)
        shoot(f'{name}-part-{part}', pw, ph, (x, SIDE, y / math.cos(PITCH)), post=lambda i: clear(i, x, y)); where[part] = [x, y, pw, ph]
    for o in drawn: o.is_holdout = False
    with open(PARTS, 'r+') as f:  # Several cars may be rendering at once.
        fcntl.flock(f, fcntl.LOCK_EX); known = json.load(f); known[name] = where; f.seek(0); f.truncate(); json.dump(dict(sorted(known.items())), f, indent=1); f.write('\n')

def lamp(x, z, r, y=SIDE + 0.02, colour='#fff2cf', aim=(0.12, 0)):
    solid('lampring', ring((x, y, z), r, 0.016), (x - r - .03, y - .05, z - r - .03), (x + r + .03, y + .05, z + r + .03), chrome(), 0.004)
    solid('lamp', ball((x, y + .01, z), (r, 0.045, r)), (x - r, y - .06, z - r), (x + r, y + .06, z + r), glow(colour, 0.6), 0.005)

def studio_car():
    """Daylight plus a long soft light, for a clean streak along the bodywork."""
    reset(sun=3.6, sky=.95)
    l = bpy.data.lights.new('strip', 'AREA'); l.shape = 'RECTANGLE'; l.size, l.size_y = 7.0, .5; l.energy = 95
    o = bpy.data.objects.new('strip', l); bpy.context.scene.collection.objects.link(o); o.location = (0, -5, 2.6); o.rotation_euler = (math.radians(64), 0, 0); o.visible_camera = False
def cloth_like(c): return plain('canvas', c, .95, 0, .3, 40)
def banger():
    studio_car()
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
    # A suitcase that has given up on the boot, a grille, trim and vents.
    case = lambda f: turn(f, .06, about=(-1.12, 0, .56)); solid('case', case(join(box((-1.12, .05, .575), (.27, .34, .125), .035), rod((-1.2, -.31, .72), (-1.04, -.31, .72), .014))), (-1.5, -.4, .38), (-.75, .45, .78), leather('#7a4a24'), .006)
    solid('straps', case(join(*[box((-1.12 + k, .05, .575), (.022, .346, .131), .03) for k in (-.15, .15)], box((-1.12, -.295, .6), (.03, .008, .022), .004))), (-1.5, -.4, .38), (-.75, .45, .78), plain('strap', '#2a1a10', .6), .005)
    solid('trim', join(rod((-.52, -.612, .24), (-1.38, -.585, .24), .01), rod((.32, -.612, .24), (1.1, -.6, .235), .01), *[rod((.44 + i * .07, -.612, .12), (.44 + i * .07, -.612, .19), .011) for i in range(4)]), (-1.45, -.64, .08), (1.2, -.55, .27), chrome(), .005)
    solid('grille', join(*[rod((1.5 - .012 * i, -.36, .07 - i * .055), (1.5 - .012 * i + .03, .36, .07 - i * .055), .013) for i in range(4)]), (1.4, -.4, -.14), (1.62, .4, .12), chrome(), .005)
    solid('fog', ball((1.5, -.64, -.06), (.05, .05, .055)), (1.43, -.71, -.13), (1.57, -.57, .01), glow('#ffd36a', .8), .004)
    layers('banger', 3.8, 2.4, -.25, [(*W, .492), (*F, .492)], {'front': [({'bump', 'fog'}, None)], 'rear': [({'bump2'}, None)], 'case': [({'case', 'straps'}, None)]})
    wheel('banger-rear', .43, .1, steel_rim('#a3281d', 8), 1.04)
    wheel('banger-front', .43, .1, steel_rim('#d5cdbb', 10), 1.04, wall=('#b9b09c', .75, .07))

def trolley():
    studio_car()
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
    # A flag for safety, a torch for a headlight, and something to steer with.
    solid('pole', rod((-1.02, .3, .4), (-1.16, .3, 1.42), .011), (-1.25, .25, .3), (-.95, .35, 1.46), plain('pole', '#e9e4d6', .4), .004)
    solid('flag', lambda x, y, z: np.maximum(poly2([(-1.16, 1.4), (-1.115, 1.1), (-1.56, 1.2)])(x, z), np.abs(y - .3 - .025 * np.sin(x * 16)) - .01), (-1.6, .24, 1.05), (-1.08, .36, 1.45), plain('flag', '#e8590c', .7), .005)
    solid('torch', join(rod((.95, -.42, .56), (1.14, -.42, .56), .042), rod((1.14, -.42, .56), (1.23, -.42, .56), .045, .07)), (.88, -.52, .46), (1.28, -.32, .66), plain('torch', '#17305c', .35), .005); solid('beam', disc((1.235, -.42, .56), .06, .008, .003, 0), (1.21, -.5, .48), (1.26, -.34, .64), glow('#fff2c0', 2), .004)
    solid('tape', join(*[ring((x, -.42, .545), .05, .012, axis=0) for x in (.99, 1.07)]), (.94, -.5, .46), (1.12, -.34, .62), plain('tape', '#9da0a2', .4, .35), .004)
    c = (.28, -.12, .44); solid('steer', join(turn(join(ring(c, .14, .016, axis=0), rod((c[0], c[1] - .14, c[2]), (c[0], c[1] + .14, c[2]), .011)), -.45, about=c), rod(c, (.5, -.12, .2), .018)), (.05, -.32, .15), (.55, .08, .66), plain('grip', '#1a1a1c', .4), .005)
    layers('trolley', 3.4, 3.0, -.2, (), {'torch': [({'torch', 'beam', 'tape'}, None)], 'flag': [({'pole', 'flag'}, None)], 'nozzle': [({'nozzle'}, None)]})
    def castor(r, h):
        solid('hub', cut(disc((0, 0, 0), r, h * .7, .01), *[disc((r * .6 * math.cos(a), 0, r * .6 * math.sin(a)), r * .2, 1, .004) for a in np.arange(5) * 1.2566]), (-r, -h, -r), (r, h, r), paint('yellow', '#c9571a', .2, .4, -.2), .004)
        solid('nut', ball((0, -h * .75, 0), (.035, .02, .035)), (-.05, -h * 1.2, -.05), (.05, 0, .05), chrome(), .003)
    for n in ('rear', 'front'): wheel(f'trolley-{n}', .3, .06, castor, .76, 26, .66, .01)

def bathtub():
    studio_car(); global SIDE; SIDE = -.62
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
    # Claw feet on coil springs, pipes, lamps and a brass wheel.
    spring = [(x + .062 * math.cos(q), s_ * .5 + .062 * math.sin(q), -.6 + q * .0088) for x in (0,) for s_ in (-1,) for q in np.linspace(0, 40, 170)]
    for x in (-.62, .64): solid('coil', path([(x + a, b, c_) for a, b, c_ in spring], .014), (x - .1, -.6, -.66), (x + .1, -.4, -.2), paint('yellow', '#d99a12', .1, .3, -.8), .006); solid('damper', rod((x, -.5, -.62), (x, -.5, -.2), .03), (x - .05, -.56, -.67), (x + .05, -.44, -.15), steel(), .006)
    for x, d in ((-.5, -1), (.5, 1)): solid('claw', melt(.03, rod((x, -.52, -.3), (x + d * .07, -.6, -.42), .06, .04), *[ball((x + d * .1 + k * .04, -.63, -.47), (.032, .035, .04)) for k in (-1, 0, 1)]), (x - .2, -.7, -.54), (x + .24, -.42, -.2), brass, .006)
    solid('stack', join(*[cut(join(rod((-1.0 - k * .13, .42, -.1), (-1.0 - k * .13, .42, .86 + k * .08), .045), rod((-1.0 - k * .13, .42, .86 + k * .08), (-1.08 - k * .13, .42, .96 + k * .08), .045)), rod((-1.05 - k * .13, .42, .92 + k * .08), (-1.12 - k * .13, .42, 1.01 + k * .08), .034)) for k in range(2)]), (-1.35, .32, -.2), (-.9, .52, 1.15), chrome(), .007)
    solid('lampcase', join(cut(ball((1.42, -.3, .2), (.1, .1, .1)), box((1.55, -.3, .2), (.08, .2, .2), .01)), rod((1.36, -.3, .2), (1.26, -.3, .16), .02)), (1.2, -.42, .08), (1.55, -.18, .32), brass, .006); solid('lamp', ball((1.46, -.3, .2), (.04, .085, .085)), (1.4, -.4, .1), (1.52, -.2, .3), glow('#fff2cf', 1.4), .005)
    c = (.2, -.12, .42); solid('steer', join(turn(join(ring(c, .14, .018, axis=0), *[rod((c[0], c[1] - .19 * math.cos(q), c[2] - .19 * math.sin(q)), (c[0], c[1] + .19 * math.cos(q), c[2] + .19 * math.sin(q)), .011) for q in np.arange(4) * .7854]), -.4, about=c), rod(c, (.46, -.12, .2), .02)), (-.05, -.36, .1), (.5, .12, .7), brass, .005)
    layers('bathtub', 3.8, 3.4, -.2, (), {'lamp': [({'lampcase', 'lamp'}, None)], 'shower': [({'shower'}, None)], 'tap': [({'tap'}, None)]})
    def rim_(r, h):
        gold = paint('gold', '#b8862b', .3, .8, -.4, .7)
        solid('dish', cut(disc((0, 0, 0), r, h * .55, .03), disc((0, -h * .6, 0), r * .86, h * .5, .04), *[disc((r * .62 * math.cos(a), 0, r * .62 * math.sin(a)), r * .17, 1, .01) for a in np.arange(6) * 1.0472]), (-r, -h, -r), (r, h, r), gold, .007)
        solid('hub', melt(.02, disc((0, -h * .4, 0), r * .26, h * .5, .02), *[ball((r * .36 * math.cos(a), -h * .18, r * .36 * math.sin(a)), .022) for a in np.arange(6) * 1.0472 + .5]), (-r, -h * 1.1, -r), (r, h, r), steel('#b9bcc0'), .006)
        solid('dark', disc((0, h * .4, 0), r * .98, .01, .004), (-r, 0, -r), (r, h, r), plain('dark', '#0c0b0c', .9), .01)
    for n in ('rear', 'front'): wheel(f'bathtub-{n}', .66, .22, rim_, 1.5, 16, .47, .07)

def icecream():
    studio_car(); W, F = (-1.02, -.5), (1.04, -.5)
    line = smooth_outline([(-1.52, -.3, 1), (-1.55, .5), (-1.53, .84), (-1.36, .98), (-.4, 1.0), (.55, .99), (.8, .92), (1.02, .62), (1.16, .34, 1), (1.42, .26), (1.6, .1), (1.62, -.3, 1)])
    round_ = lambda x: 1 - .1 * np.clip((x - 1.0) / .62, 0, 1) ** 2
    wells = [disc((c[0], s_ * .55, c[1]), .5, .28, .03) for c in (W, F) for s_ in (-1, 1)]
    hatch = box((-.63, -.7, .43), (.62, .2, .23), .05); glassy = [(.66, .84), (.74, .84), (1.08, .36), (.66, .36)]
    window = slab(glassy, .9, .03); screen = lambda x, y, z: np.maximum(np.maximum(np.abs((x - 1.06) * .8 + (z - .36) * .55 + .0) - .03, np.abs(y) - .46), np.abs(z - .62) - .2)
    door = poly2([(.6, .9), (.78, .9), (1.2, .32), (1.12, .05), (.6, -.2)])
    seam = lambda x, y, z: np.maximum(np.abs(door(x, z)) - .007, .55 - np.abs(y)); roofhole = box((-.05, 0, 1), (.33, .34, .3), .05)
    ridge = lambda x, y, z: np.maximum(np.abs(z + .23) - .008, .59 - np.abs(y))
    solid('van', cut(slab(line, .64, .09, taper=round_), *wells, hatch, window, seam, roofhole, ridge), (-1.65, -.72, -.4), (1.75, .72, 1.08),
          [paint('cream', '#e6dcc4', .47, .7), paint('pink', '#c65f7c', .42, .85)], .011, lambda x, y, z: (z < .12 - .1 * np.clip(np.sin(x * 9) * .6 + np.sin(x * 21 + 1) * .5, 0, 1) ** .7).astype(int))  # The cream is winning.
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
    text('MELTDOWN', .25, (-.28, -.655, -.02), plain('lettering', '#4a1626', .4), .003, .95)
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
    # Fairy lights, chrome, a mirror, a menu nobody can read and a better headlight.
    line_ = [(x, -.665, .9 - .035 * math.sin((x + 1.45) / .36 * math.pi) ** 2) for x in np.linspace(-1.45, .6, 60)]; solid('wire', path(line_, .007), (-1.5, -.7, .82), (.65, -.63, .94), matt(), .004)
    for i, k in enumerate(range(3, 60, 6)): q = line_[k]; solid('bulb', ball((q[0], q[1] - .02, q[2] - .035), (.024, .024, .032)), (q[0] - .04, q[1] - .06, q[2] - .08), (q[0] + .04, q[1] + .02, q[2] + .01), glow(('#ff5b6e', '#ffd34d', '#5fd0ff', '#7fe08a')[i % 4], 1.8), .004)
    solid('mirror', melt(.012, rod((1.06, -.62, .4), (1.12, -.74, .44), .012), box((1.13, -.77, .52), (.035, .03, .1), .02)), (1.0, -.84, .36), (1.22, -.56, .66), chrome(), .005)
    solid('menu', box((.33, -.655, .42), (.13, .012, .2), .008), (.18, -.68, .2), (.48, -.63, .64), plain('board', '#17231d', .8), .005); text('MENU', .085, (.33, -.67, .54), plain('chalk', '#e8e6dc', .9), .002); solid('chalk', join(*[rod((.25, -.668, .46 - i * .055), (.25 + w, -.668, .46 - i * .055), .007) for i, w in enumerate((.15, .11, .16, .08, .13))]), (.22, -.69, .2), (.45, -.65, .5), plain('chalk', '#e8e6dc', .9), .004)
    solid('bezel', cut(ball((1.47, -.6, .08), (.125, .06, .125)), ball((1.48, -.66, .08), (.1, .06, .1))), (1.32, -.7, -.07), (1.62, -.52, .23), chrome(), .005); solid('handle', rod((.66, -.66, .14), (.76, -.66, .14), .015), (.6, -.7, .1), (.82, -.62, .18), chrome(), .004)
    layers('icecream', 4, 4.4, -.2, [(*W, .49), (*F, .49)], {'front': [({'bump'}, lambda x, y, z: x > 0)], 'rear': [({'bump'}, lambda x, y, z: x < 0)], 'cone': [({'bigcone', 'swirl', 'flake', 'cherry'}, None)]})
    for n_ in ('rear', 'front'): wheel(f'icecream-{n_}', .42, .11, steel_rim('#c65f7c', 6, '#e6dcc4'), 1.02, wall=('#e8e2d2', .76, .09))

def alloy(colour, n, spread=.0, caliper='#c0261c', nuts=False):
    """A big thin-spoked wheel with the brake showing through."""
    def make(r, h):
        a = np.arange(n) * 6.2832 / n + .3; at = lambda q, k, y: (r * k * math.cos(q), y, r * k * math.sin(q))
        spokes = [rod(at(q + s * spread * .35, .12, -h * .6), at(q + s * spread, .95, -h * .82), .026, .017) for q in a for s in ((-1, 1) if spread else (0,))]
        solid('rim', melt(.012, ring((0, -h * .85, 0), r * .96, .017), disc((0, -h * .62, 0), r * .2, .02, .01), *spokes), (-r - .03, -h - .04, -r - .03), (r + .03, 0, r + .03), Mat('rim', colour, .22, .9, Coat_Weight=.6).m, .0045)
        if nuts:
            solid('nuts', join(*[rod((r * .13 * math.cos(q), -h * .6, r * .13 * math.sin(q)), (r * .13 * math.cos(q), -h * .86, r * .13 * math.sin(q)), r * .032) for q in np.arange(5) * 1.2566]), (-r * .25, -h, -r * .25), (r * .25, 0, r * .25), chrome(), .0025)
            solid('cap', disc((0, -h * .74, 0), r * .07, h * .14, .004), (-r * .2, -h, -r * .2), (r * .2, 0, r * .2), Mat('cap', '#8f1519', .2, .3, Coat_Weight=1).m, .003); solid('lip', ring((0, -h * .93, 0), r * .985, .006), (-r * 1.05, -h * 1.1, -r * 1.05), (r * 1.05, 0, r * 1.05), steel('#8d9196'), .004)
        solid('rotor', cut(disc((0, -h * .1, 0), r * .74, .012, .004), *[disc((r * k * math.cos(q + k * 4), -h * .1, r * k * math.sin(q + k * 4)), .009, 1, .002) for q in np.arange(12) * .5236 for k in (.45, .6)]), (-r, -h, -r), (r, h, r), steel('#8d9094'), .004)
        solid('caliper', both(disc((0, -h * .15, 0), r * .82, .035, .01), box((r * .62, -h * .15, r * .3), (r * .26, .1, r * .34), .03)), (0, -h, -r * .2), (r, h, r), Mat('caliper', caliper, .3, 0, Coat_Weight=1).m, .004)
        solid('dark', disc((0, h * .3, 0), r * .99, .01, .004), (-r, 0, -r), (r, h, r), plain('dark', '#0c0b0c', .9), .008)
    return make
def gloss(name, colour, metal=.35, dirt=.45, coat=1.0, flip=None):
    """Car paint: crisp reflections on the sides, calmer on top, where the flat view would turn them into glare."""
    base = colour; m = Mat(name, colour, .38, metal, Coat_Roughness=.03); up = m.node('MapRange', Value=m.node('SeparateXYZ', 2, Vector=m.node('NewGeometry', 'Normal')), From_Min=.35, From_Max=.95, To_Min=coat, To_Max=.08)
    low = m.ramp(m.math('ADD', m.noise(9, 7, .7), m.node('MapRange', Value=m.axis(2), From_Min=-.5, From_Max=-.05, To_Min=.34, To_Max=0.0)), (.7, 0.0), (1.0, dirt))
    if flip: colour = m.mix(m.node('MapRange', Value=m.node('SeparateXYZ', 2, Vector=m.node('NewGeometry', 'Normal')), From_Min=-.15, From_Max=.75), colour, flip)
    flake = m.ramp(m.noise(260, 2), (.3, 0.0), (.8, .22)); dark = tuple(v * .5 for v in linear(base)[:3]) + (1,)
    return m.set(Base_Color=m.mix(low, m.mix(flake, colour, dark), '#5a4c3d'), Coat_Weight=up, Specular_IOR_Level=m.math('MULTIPLY', up, .5), Roughness=m.math('MULTIPLY_ADD', m.math('SUBTRACT', 1.0, up), .4, .3)).m
matt = lambda c='#151517': plain('matt', c, .75)
tinted_glass = lambda a=.62: Mat('tint', '#0b1216', .03, 0, Alpha=a, Coat_Weight=1).m
def seat_and_wheel(sx, sy, hide, y=-.12, tall=True, rim=.38, wide=.42):
    """Bucket seat with a headrest, steering wheel and column, placed around the driver."""
    seat = melt(.04, box((sx - .3, 0, sy + .2), (.07, wide, .32), .06), box((sx - .03, 0, sy - .1), (.32, wide, .08), .06), *([box((sx - .33, 0, sy + .56), (.05, .15, .08), .04)] if tall else []))
    solid('seat', lambda x, y_, z: seat(x, y_, z) + .006 * np.cos(z * 80) * (z > sy), (sx - .5, -.5, sy - .25), (sx + .35, .5, sy + .7), leather(hide), .008)
    c = (sx + .37, y, sy + rim); solid('wheel', turn(join(ring(c, .15, .016, axis=0), rod((c[0], y - .15, c[2]), (c[0], y + .15, c[2]), .011), rod(c, (c[0], y, c[2] - .15), .011)), -.45, about=c), (c[0] - .2, -.35, c[2] - .25), (c[0] + .2, .1, c[2] + .25), plain('grip', '#141314', .5), .005)
    solid('column', rod(c, (c[0] + .3, y, c[2] - .2), .02), (c[0] - .1, y - .05, c[2] - .3), (c[0] + .4, y + .05, c[2] + .1), plain('column', '#1a191a', .5), .006)

class Coach:
    """A low, fast body: side view outline, sides that curve in at the top and bottom, flared arches, and painted-on zones."""
    def __init__(self, outline, W, F, half=.62, shoulder=.1, top=.1, high=.6, low=.07, nose=.17, tail=.09, r=.07, flares=((.56, .035), (.55, .025)), soft=.1, crown=.05, creases=(), ends=(.9, 1.05), reach=2.0, squash=1.0):
        self.squash = squash  # The finished model is squeezed by this along its length; arches are widened to stay round.
        self.soft, self.crown, self.creases, self.ends, self.reach = soft, crown, creases, ends, reach
        self.g, self.W, self.F, self.half, self.shoulder, self.top, self.high, self.low, self.nose, self.tail, self.r, self.flares = poly2(outline), W, F, half, shoulder, top, high, low, nose, tail, r, flares
        self.cuts, self.zones, self.mats, self.last = [], [], [], None
    def wide(self, x, z):
        k = 1 - self.nose * np.clip((x - self.ends[0]) / .95, 0, 1) ** 2.2 - self.tail * np.clip((-x - self.ends[1]) / .75, 0, 1) ** 2.2
        for at, out, size in self.creases: k = k + out / self.half * np.exp(-((z - at) / size) ** 2)
        return self.half * k - self.top * np.clip((z - self.shoulder) / (self.high - self.shoulder), 0, 1) ** 1.3 - self.low * np.clip((self.shoulder - .12 - z) / .42, 0, 1) ** 1.7
    def y(self, x, z, out=0.0): return -float(self.wide(np.float64(x), np.float64(z))) - out
    def shell(self, x, y, z, inset=0.0):
        """Distance to the plain body. Every cut asks for it on the same grid, so the last answer is kept."""
        if inset or np.ndim(x) == 0: return self.skin(x, y, z, inset)
        if self.last is None or not (self.last[0] is x and self.last[1] is y and self.last[2] is z): self.last = (x, y, z, self.skin(x, y, z))
        return self.last[3]
    def side(self, x, z):
        """The outline at every point of a grid, looked up from a fine flat table: measuring it each time takes minutes."""
        if np.ndim(x) != 3 or x.shape[1:] != (1, 1): return self.g(x, z)
        lo, step = float(z.min()), .002; t = np.arange(lo, float(z.max()) + 2 * step, step); T = np.asarray(self.g(x[:, 0], t[None, :]))
        k = (z - lo) / step; i = np.minimum(k.astype(int), len(t) - 2); k = k - i; row = np.arange(len(x))[:, None, None]
        return T[row, i] * (1 - k) + T[row, i + 1] * k
    def skin(self, x, y, z, inset=0.0):
        a, b = self.side(x, z + self.crown * (np.abs(y) / self.half) ** 2.4 * np.clip((z + .25) / .35, 0, 1)) + inset + self.r, np.abs(y) - self.wide(x, z) + inset + self.r
        return length(np.maximum(a, 0), np.maximum(b, 0)) + np.minimum(np.maximum(a, b), 0) - self.r
    def body(self, x, y, z):
        d = self.shell(x, y, z)
        for c, (rad, out) in zip((self.W, self.F), self.flares):
            a, b = length((x - c[0]) * self.squash, z - c[1]) - rad + .05, np.abs(y) - self.half - out + .05; e = np.maximum(length(np.maximum(a, 0), np.maximum(b, 0)) + np.minimum(np.maximum(a, b), 0) - .05, self.g(x, z) + .012)
            h = np.clip(.5 + .5 * (e - d) / self.soft, 0, 1); d = e + (d - e) * h - self.soft * h * (1 - h)
        return d
    def paint(self, points, mat, deep=0.0, above=.3):
        """A zone on the sides, sunk in if deep."""
        f = poly2(points) if not callable(points) else points
        if mat not in self.mats: self.mats.append(mat)
        self.zones.append((f, self.mats.index(mat) + 1, above))
        if deep: self.cuts.append(lambda x, y, z: np.maximum(np.maximum(f(x, z), above - np.abs(y)), -(self.shell(x, y, z) + deep)))
    def seam(self, points, w=.0095):
        f, w = poly2(points), max(w, .0085); self.cuts.append(lambda x, y, z: np.maximum(np.abs(f(x, z)) - w, -(self.shell(x, y, z) + .03)))
    def lid(self, x0, x1, edge=.1, w=.009):
        """The gap round a bonnet or boot, cut from above so that it follows the curve."""
        m, l = (x0 + x1) / 2, abs(x1 - x0) / 2
        self.cuts.append(lambda x, y, z: np.maximum(np.maximum(np.abs(np.maximum(np.abs(x - m) - l, np.abs(y) - self.wide(x, z) + edge)) - w, -(self.shell(x, y, z) + .025)), -.02 - z))
    def build(self, colour, r=.42, top=None):
        """top cuts off a second piece, called top-body, that can be shown by itself."""
        arch = lambda c, rad, y, half: lambda x, y_, z: np.maximum(length((x - c[0]) * self.squash, z - c[1]) - rad, np.abs(y_ - y) - half)
        wells = [arch(c, r + .055, s * .58, .3) for c in (self.W, self.F) for s in (-1, 1)]
        def pick(x, y, z):
            k = np.zeros(np.shape(x), int)
            for f, n, above in self.zones: k = np.where((f(x, z) < 0) & (np.abs(y) > above), n, k)
            return k
        shape, mats = cut(self.body, *wells, *self.cuts), [colour, *self.mats]
        solid('body', cut(shape, top) if top else shape, (-self.reach, -.72, -.56), (self.reach + .02, .72, .5 if top else .66), mats, .0062, pick)
        if top: solid('top-body', both(shape, top), (-1.5, -.66, .16), (1.0, .66, .84), mats, .0055, pick)
        solid('floor', box((0, 0, -.38), (1.4, .48, .07), .03), (-1.5, -.55, -.5), (1.5, .55, -.25), matt(), .015)
        for c in (self.W, self.F): solid('liner', both(cut(arch(c, r + .075, 0, .5), arch(c, r + .05, 0, .7)), box((c[0], 0, c[1] + .5), (.7, .6, .45))), (c[0] - .6, -.56, c[1]), (c[0] + .6, .56, c[1] + .6), matt('#0c0c0d'), .012)
def lens(car, x, z, rx, rz, colour='#fff4dc', strength=1.6, sink=.0):
    y = car.y(x, z, -sink); solid('lens', ball((x, y, z), (rx, .03, rz)), (x - rx - .02, y - .05, z - rz - .02), (x + rx + .02, y + .05, z + rz + .02), glow(colour, strength), .004)
def pipes(x, z, ys=(-.48, -.36), r=.045, back=-1.86):
    solid('pipe', join(*[cut(rod((back, y, z), (x, y, z), r), rod((back - .1, y, z), (back + .14, y, z), r * .78)) for y in ys]), (back - .06, min(ys) - .1, z - .1), (x + .05, max(ys) + .1, z + .1), steel('#a39a94'), .005)
def plate(words, x, y, z, w=.3):
    solid('plate', box((x, y, z), (w / 2, .008, .045), .006), (x - w / 2 - .02, y - .02, z - .06), (x + w / 2 + .02, y + .02, z + .06), plain('plate', '#e9e4d0', .5), .005); text(words, .075, (x, y - .012, z), plain('ink', '#15151a', .5), .002, w * .88)

def roadster():
    """All curves, all red, bought instead of a hobby."""
    studio_car(); W, F, sx, sy = (-1.0, -.44), (1.04, -.44), -.3, .04
    top = smooth_outline([(1.86, -.2), (1.78, -.02), (1.52, .1), (1.04, .19), (.62, .23), (.44, .27, 1), (.34, .23), (0, .2), (-.52, .24), (-.72, .33), (-1.02, .34), (-1.42, .24), (-1.7, .1), (-1.76, -.06), (-1.68, -.32), (-1.5, -.52, 1), (1.5, -.52, 1), (1.8, -.4)])
    c = Coach(top, W, F, shoulder=.02, high=.4, top=.13, low=.1, nose=.26, tail=.2, r=.085, crown=.04, flares=((.6, .045), (.57, .03))); black = matt(); trim = chrome()
    c.cuts.append(box((sx + .1, 0, sy + .42), (.52, .47, .52), .1))
    c.seam(smooth_outline([(-.5, .3), (.3, .3), (.42, .02), (.36, -.3), (-.32, -.3), (-.42, -.1)])); c.lid(.58, 1.62, .13)
    c.paint(smooth_outline([(1.95, -.1), (1.72, -.12), (1.66, -.22), (1.76, -.34), (1.95, -.34)]), black, .03, .0); c.paint([(.62, .02), (.5, .02), (.44, -.2), (.54, -.2)], black, .03)
    c.build(gloss('red', '#a80509'))
    # Chrome: grille bars, bumperettes, door handle, waist line, side strake.
    solid('bars', join(*[rod((1.8 - k * .015, -.4, -.16 - k * .05), (1.8 - k * .015, .4, -.16 - k * .05), .009) for k in range(4)], rod((1.83, -.4, -.37), (1.83, .44, -.37), .03)), (1.6, -.5, -.42), (1.95, .5, -.1), trim, .005)
    y = c.y(0, .16, .012); solid('waist', join(path([(x, c.y(x, z, .008), z) for x, z in ((-.48, .235), (-.2, .215), (.1, .205), (.34, .225))], .011), rod((-.36, y - .012, .1), (-.2, y - .012, .1), .014), rod((.6, c.y(.6, -.06, .012), -.06), (1.0 - .0, c.y(.9, -.06, .05), -.03), .01), rod((-.42, c.y(0, -.46, .03), -.46), (.5, c.y(0, -.46, .03), -.46), .016)), (-.6, -.75, -.5), (1.05, -.4, .3), trim, .0045)
    # Round lamps in chrome bowls.
    y = c.y(1.5, .0); solid('bowl', cut(ball((1.5, y + .03, .0), (.105, .09, .105)), ball((1.51, y - .05, .0), (.088, .06, .088))), (1.36, y - .1, -.13), (1.64, y + .15, .13), trim, .005); solid('glass', ball((1.51, y - .015, 0), (.09, .045, .09)), (1.4, y - .08, -.11), (1.62, y + .05, .11), glow('#fff4dc', .9), .004); lens(c, 1.68, -.15, .035, .02, '#ff9a2a', .7)
    y = c.y(-1.62, .0); solid('tail', join(*[ball((-1.6 - .0 * k, y - .0, .06 - k * .1), (.05, .04, .045)) for k in range(2)]), (-1.7, y - .06, -.12), (-1.5, y + .06, .13), glow('#c40d0a', .7), .004)
    pipes(-1.3, -.4, back=-1.88)
    # Windscreen with a proper chrome frame, rear-view mirror, folded roof, door mirror.
    a, b = (.52, .25), (.26, .62); mid = ((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2); solid('pane', turn(box(mid, (.005, .5, .225), .003), .613, about=mid), (.1, -.52, .2), (.65, .52, .7), glass(), .0045)
    solid('frame', join(*[rod((a[0], s_ * .51, a[1] - .02), (b[0], s_ * .49, b[1]), .017) for s_ in (-1, 1)], rod((b[0], -.49, b[1]), (b[0], .49, b[1]), .016)), (.15, -.56, .18), (.6, .56, .68), trim, .005)
    solid('mirror', melt(.012, rod((.36, -.54, .26), (.33, -.68, .33), .011), ball((.31, -.7, .36), (.08, .03, .045))), (.18, -.78, .2), (.45, -.48, .44), trim, .005)
    solid('roof', bumpy(melt(.03, *[rod((-.8 - i * .1, -.42, .36 + .025 * (i % 2)), (-.8 - i * .1, .42, .36 + .025 * (i % 2)), .062) for i in range(3)]), .05, .008), (-1.15, -.52, .24), (-.68, .52, .5), cloth_like('#c9b48c'), .007)
    seat_and_wheel(sx, sy, '#b07a48')
    # Golf clubs. For meetings.
    lean = lambda f: turn(f, .5, about=(-1.24, 0, .5)); solid('bag', lean(join(cut(box((-1.24, .1, .56), (.13, .15, .3), .07), box((-1.24, .1, .88), (.1, .12, .1), .05)), box((-1.1, .1, .5), (.05, .11, .13), .035))), (-1.75, -.15, .15), (-.8, .35, 1.05), plain('bag', '#17402c', .6), .006)
    solid('straps', lean(join(box((-1.24, .1, .83), (.14, .16, .03), .02), box((-1.24, .1, .36), (.14, .16, .02), .015))), (-1.75, -.15, .15), (-.8, .35, 1.05), leather('#8a5228'), .006)
    for i, (dx, dz) in enumerate(((-.16, .3), (.0, .34), (-.28, .2), (-.08, .2))): solid('club', melt(.02, rod((-1.38, .02 + i * .05, .76), (-1.42 + dx, .02 + i * .05, .82 + dz), .012), turn(ball((-1.38 + dx, .01 + i * .05, .85 + dz), (.09, .035, .045)), .3, about=(-1.38 + dx, 0, .85 + dz))), (-1.9, -.05, .7), (-1.15, .3, 1.35), plain('wood', ('#5a2a12', '#c9ccd0', '#c9ccd0', '#2a2a2c')[i], .25, .5), .004)
    bare(1.45, 1.76, -.44, -.17); bare(-1.44, -1.66, -.44, -.16)
    layers('roadster', 4, 3.4, -.25, [(*W, .47), (*F, .47)], {'front': [({'body', 'bars', 'lens'}, lambda x, y, z: (x > 1.42) & (z < -0.115))], 'rear': [({'body'}, lambda x, y, z: (x < -1.4) & (z < -0.1))], 'bag': [({'bag', 'straps', 'club'}, None)]})
    for n in ('rear', 'front'): wheel(f'roadster-{n}', .42, .11, alloy('#d9dbde', 5, .16), .98, 30, .74, .008)

def shark():
    """Made of corners. Has a fin, and opinions."""
    studio_car(); W, F, sx, sy = (-1.02, -.44), (1.06, -.44), -.22, 0
    top = [(1.95, -.24), (1.9, -.12), (1.16, .11), (.66, .235), (.52, .27), (.4, .2), (-.6, .23), (-.72, .47), (-.98, .45), (-1.66, .29), (-1.82, .25), (-1.75, .06), (-1.72, -.2), (-1.5, -.52), (1.6, -.52), (1.9, -.4)]
    c = Coach(top, W, F, shoulder=.0, high=.5, top=.17, low=.12, nose=.24, tail=.14, r=.055, crown=.045, flares=((.56, .05), (.545, .035))); black = matt(); red = plain('gum', '#7d0d10', .5); white = plain('teeth', '#f2eee2', .35)
    c.cuts.append(box((sx + .08, 0, sy + .44), (.47, .46, .52), .05))
    c.paint([(-.5, .13), (-.04, .05), (.1, -.05), (-.08, -.22), (-.48, -.16)], black, .07)
    for x in (.24, .35, .46): c.paint([(x, .08), (x + .05, .08), (x - .02, -.2), (x - .07, -.2)], black, .03)
    c.paint(lambda x, z: z + .42 + .03 * np.clip(x, -1, 1), black, 0, 0); c.seam([(.02, .3), (.5, .3), (.56, .1), (.2, -.33), (-.16, -.33), (.14, -.06)])
    c.lid(.7, 1.72, .13)
    # The grin, painted the way fighter pilots did it.
    mouth = poly2([(2.0, -.2), (1.7, -.13), (1.5, -.12), (1.57, -.22), (1.68, -.36), (2.0, -.38)]); c.paint(mouth, red, 0, 0)
    saw = lambda x: 1 - np.abs(((x / .085) % 1) * 2 - 1); c.paint(lambda x, z: np.maximum(mouth(x, z), np.minimum((-.19 + .13 * np.clip(1.95 - x, 0, .4) * 1.0 - .0) - .085 * saw(x) - z, z - (-.36 + .2 * np.clip(1.75 - x, 0, .3)) - .07 * saw(x + .04))), white, 0, 0)
    c.build(gloss('yellow', '#ffb300', 0, .45, .4))
    y = c.y(1.42, .0); eye = poly2([(1.27, .03), (1.62, -.075), (1.44, -.085), (1.3, -.04)]); solid('eye', lambda x, y_, z: np.maximum(eye(x, z), np.abs(y_ - y - (x - 1.42) * .13) - .03), (1.2, y - .1, -.12), (1.7, y + .1, .06), glow('#fff6de', 1.5), .004); solid('pupil', ball((1.44, y - .028, -.035), (.028, .02, .03)), (1.38, y - .06, -.08), (1.5, y + .02, .02), matt('#050505'), .003)
    solid('fin', slab(smooth_outline([(-.86, .42, 1), (-1.16, .7), (-1.52, .98, 1), (-1.44, .68), (-1.46, .3, 1)]), .035, .025), (-1.62, -.06, .28), (-.8, .06, 1.02), gloss('yellow', '#ffb300', 0, .45, .4), .006)
    # Engine louvres, ducktail, lights, splitter, blade skirts.
    solid('louvre', join(*[turn(box((-1.06 - i * .13, 0, .45 - i * .034), (.055, .34, .01), .004), -.35, about=(-1.06 - i * .13, 0, .45 - i * .034)) for i in range(5)]), (-1.7, -.38, .24), (-.95, .38, .52), black, .006)
    solid('spoiler', join(turn(box((-1.74, 0, .36), (.16, .6, .014), .006), .2, about=(-1.74, 0, .36)), *[box((-1.68, s_ * .4, .31), (.05, .015, .06), .006) for s_ in (-1, 1)]), (-1.95, -.64, .22), (-1.5, .64, .44), black, .006)
    solid('skirt', join(box((.02, -.61, -.51), (.56, .05, .018), .006), box((1.76, 0, -.5), (.15, .48, .014), .005)), (-.6, -.7, -.56), (2.02, .55, -.41), matt('#1c1c1f'), .006)
    y = c.y(-1.72, .16); solid('tail', join(*[box((-1.7, y, .2 - k * .055), (.055, .025, .013), .004) for k in range(3)]), (-1.8, y - .05, .04), (-1.6, y + .05, .25), glow('#e01208', 1.2), .004)
    pipes(-1.4, -.3, (-.2, -.06), .055, -1.85)
    a, b = (.6, .24), (.16, .5); mid = ((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2); solid('pane', turn(box(mid, (.006, .47, .255), .003), 1.037, about=mid), (.05, -.5, .18), (.7, .5, .56), tinted_glass(.35), .0045)
    solid('frame', join(*[rod((a[0], s_ * .48, a[1] - .02), (b[0], s_ * .46, b[1]), .018) for s_ in (-1, 1)], rod((b[0], -.46, b[1]), (b[0], .46, b[1]), .016)), (.08, -.52, .18), (.68, .52, .56), black, .005)
    solid('mirror', melt(.012, rod((.4, -.5, .23), (.36, -.68, .31), .012), box((.33, -.71, .33), (.08, .03, .035), .015)), (.2, -.78, .18), (.48, -.45, .4), black, .005)
    seat_and_wheel(sx, sy, '#1d1c1f'); bare(1.46, 1.8, -.44, -.2)
    layers('shark', 4.1, 3.4, -.25, [(*W, .47), (*F, .47)], {'front': [({'body', 'skirt'}, lambda x, y, z: (x > 1.44) & (z < -0.12))], 'spoiler': [({'spoiler'}, None)], 'fin': [({'fin'}, None)]})
    for n in ('rear', 'front'): wheel(f'shark-{n}', .42, .12, alloy('#1f2023', 5, .22, '#e3a900'), .98, 30, .76, .008)

def evader():
    """A turbocharged family saloon with a wing. The roof lifts off, though not by choice."""
    studio_car(); W, F, sx, sy = (-1.33, -.36), (1.36, -.36), .27, -.36; belt = .2; R = .36; K = .88  # Drawn long, then squeezed to K.
    top = smooth_outline([(2.235, -.34), (2.275, -.2), (2.27, -.03), (2.2, .075), (1.9, .16), (1.5, .215), (1.09, .285), (.83, .44), (.55, .605), (.37, .675), (.11, .712), (-.28, .715), (-.63, .675), (-.87, .585), (-1.09, .45), (-1.29, .345), (-1.5, .325), (-2.08, .31), (-2.19, .22), (-2.215, .0), (-2.21, -.24), (-2.1, -.46), (-1.6, -.5, 1), (1.95, -.5, 1), (2.16, -.45)])
    c = Coach(top, W, F, half=.66, shoulder=.14, high=.7, top=.185, low=.075, nose=.2, tail=.15, r=.09, flares=((.47, .035), (.47, .04)), soft=.12, crown=.06, creases=((.1, .012, .035), (-.31, .01, .05)), ends=(1.28, 1.42), reach=2.32, squash=K)
    black, dark, mesh, trim = matt(), plain('lamp', '#15181b', .2), matt('#0a0a0b'), matt('#1c1c1f')
    paint_ = gloss('midnight', '#3f0660', .5, .2, flip='#26073f'); gold = plain('gold', '#c9973a', .3, .8); y_ = lambda x, z, out=0.0: c.y(x, z, out)
    panes = [smooth_outline(q) for q in ([(0.92, .215, 1), (0.7, .355), (0.47, .5), (0.31, .575), (0.13, .605), (-0.03, .612, 1), (-0.03, .215, 1)], [(-0.1, .215, 1), (-0.1, .612, 1), (-0.43, .6), (-0.69, .54), (-0.9, .43), (-0.9, .215, 1)], [(-0.945, .215, 1), (-0.945, .4, 1), (-1.13, .255, 1), (-1.13, .215, 1)])]
    c.paint(smooth_outline([(1.01, .197, 1), (0.75, .375), (0.5, .527), (0.32, .605), (0.13, .633), (-0.43, .627), (-0.73, .565), (-0.95, .44), (-1.23, .197, 1)]), black, 0, .3)
    for q in panes: c.cuts.append(lambda x, y, z, f=poly2(q): np.maximum(f(x, z), .3 - np.abs(y)))
    c.cuts.append(lambda x, y, z: np.maximum(c.shell(x, y, z) + .05, np.maximum(np.maximum(-.3 - z, .49 - np.minimum(length((x - W[0]) * K, z - W[1]), length((x - F[0]) * K, z - F[1]))), np.maximum(x - .87, -1.03 - x))))  # Hollow, to sit in.
    c.seam([(.97, .3), (.92, -.02), (.79, -.4), (-.065, -.4), (-.065, .3)]); c.seam([(-.07, .3), (-.07, -.4), (-.66, -.4), (-.74, -.12), (-.89, .1), (-.925, .3)])
    c.lid(1.15, 2.08, .12); c.lid(-1.38, -2.1, .1); c.seam([(1.88, -.115), (1.88, -.125), (2.4, -.125), (2.4, -.115)], .004); c.seam([(-1.86, -.08), (-1.86, -.09), (-2.4, -.09), (-2.4, -.08)], .004); c.seam([(-1.63, .15), (-1.52, .15), (-1.52, .235), (-1.63, .235)], .005)
    # Headlamp: tall at the front corner, drawn out to a point over the wheel. Clear tail lamp in a chrome tub. Grille, intercooler.
    front_ = smooth_outline([(2.34, .03, 1), (2.12, .062), (1.88, .105), (1.63, .14, 1), (1.7, .04), (1.81, -.035), (1.96, -.075), (2.13, -.092), (2.34, -.097, 1)]); rear_ = smooth_outline([(-2.32, .235), (-2.06, .245), (-1.87, .235, 1), (-1.89, .13), (-1.96, .055), (-2.1, .03), (-2.32, .03)])
    c.paint(front_, dark, .035); c.paint(rear_, Mat('tub', '#c9ced3', .16, 1).m, .03)
    c.paint([(2.4, .045), (2.22, .05), (2.22, -.06), (2.4, -.06)], mesh, 0, 0); c.paint(smooth_outline([(2.4, -.17), (2.17, -.175), (2.02, -.21), (2.0, -.29), (2.09, -.345), (2.4, -.355)]), mesh, .022, 0)
    c.paint(lambda x, z: z + .465, black, 0, 0); c.paint([(-2.4, -.3), (-2.18, -.3), (-1.98, -.52), (-2.4, -.52)], black, .02, 0)
    c.build(paint_, R, top=lambda x, y, z: np.maximum(belt - z, np.abs(x + .11) - 1.18))
    # ---- The roof and its glass: everything called top- comes off together.
    for q in panes: solid('top-window', lambda x, y, z, f=poly2(q): np.maximum(f(x, z) - .012, np.abs(np.abs(y) - c.wide(x, z) + .024) - .009), (-1.17, -.65, .19), (.99, -.36, .68), tinted_glass(.3), .005)
    dim = Mat('screen', '#27333a', .6, 0, Specular_IOR_Level=0, Alpha=.92).m
    solid('top-screen', lambda x, y, z: np.maximum(np.maximum(np.abs(c.shell(x, y, z)) - .007, np.abs(y) - c.wide(x, z) + .1), np.maximum(np.minimum(np.abs(x - .795 + .25 * y ** 2) - .27, np.abs(x + .96 - .25 * y ** 2) - .28), .3 - z)), (-1.28, -.58, .24), (1.17, .58, .78), dim, .006)
    solid('top-wipers', join(*[rod((1.07, y, .315), (.9, y + .26, .418), .008) for y in (-.42, -.05)]), (.83, -.46, .27), (1.12, .25, .46), black, .004)
    solid('top-gutter', lambda x, y, z: np.maximum(np.maximum(np.abs(c.shell(x, y, z)) - .008, np.abs(np.abs(y) - c.wide(x, z) + .085) - .008), np.maximum(np.abs(x + .1) - .52, .4 - z)), (-.65, -.62, .4), (.45, .62, .8), black, .0045)
    solid('top-aerial', join(rod((-.55, .1, .69), (-.69, .1, .83), .006), ball((-.55, .1, .69), (.035, .02, .018))), (-.75, .05, .64), (-.49, .15, .87), black, .004)
    solid('top-chrome', path([(x, y_(x, belt, .004), belt) for x in np.linspace(.93, -1.17, 16)], .006), (-1.21, -.72, .17), (.97, -.4, .23), steel('#8d9196'), .004)
    # ---- Headlamp insides: two projectors, a chrome corner reflector, an amber strip.
    for x, z, k, lit in ((2.115, -.012, .049, 2.4), (1.98, .014, .044, 2.0)):
        q = y_(x, z, -.022); solid('bowl', ring((x, q - .004, z), k + .004, .007), (x - .08, q - .05, z - .08), (x + .08, q + .06, z + .08), Mat('smoke', '#3a3d42', .15, 1).m, .003); solid('eye', ball((x, q + .004, z), (k * .7, .02, k * .7)), (x - .06, q - .03, z - .06), (x + .06, q + .04, z + .06), glow('#dfeaff', lit), .003)
    solid('corner', join(*[path([(x, y_(x, z, -.018), z), (x + .05, y_(x + .05, z - .012, -.018), z - .012)], .006) for x, z in ((1.75, .088), (1.77, .064), (1.79, .04))]), (1.74, -.72, -.02), (1.92, -.4, .11), steel('#8d9196'), .003)
    smooth_path = [(x, float(np.interp(x, (1.71, 1.76, 1.82, 1.89, 1.97, 2.06, 2.14, 2.2), (.06, .02, -.018, -.043, -.058, -.068, -.074, -.077)))) for x in np.linspace(1.71, 2.2, 22)]
    solid('tick', path([(x, y_(x, z, -.008), z) for x, z in smooth_path], .0085), (1.64, -.72, -.1), (2.24, -.35, .14), glow('#f2f7ff', 2.4), .0035)
    solid('brow', path([(x, y_(x, z, .004), z) for x, z in ((x, .14 - .15 * (x - 1.63) - .045 * (x - 1.63) ** 2) for x in np.linspace(1.63, 2.21, 12))], .014), (1.55, -.74, -.03), (2.25, -.35, .21), black, .0045); lens(c, 1.2, .12, .026, .012, '#ff8a1e', .5, -.004)
    # Clear tail lamps: round red lamps and an indicator sitting in chrome.
    for x, z, k, colour, lit in ((-2.12, .135, .056, '#b80500', .45), (-1.99, .165, .042, '#b80500', .4), (-2.02, .075, .024, '#ff8412', .6)):
        q = y_(x, z, -.02); solid('hoop', ring((x, q - .004, z), k + .007, .008), (x - .1, q - .04, z - .1), (x + .1, q + .04, z + .1), chrome(), .0035); solid('red', ball((x, q + .004, z), (k, .018, k)), (x - .08, q - .03, z - .08), (x + .08, q + .04, z + .08), glow(colour, lit), .0035)
    clear = Mat('cover', '#ffffff', .02, 0, Alpha=.05, Coat_Weight=1, Coat_Roughness=.01).m
    for f, lo, hi in ((poly2(front_), (1.63, -.72, -.12), (2.3, -.3, .19)), (poly2(rear_), (-2.26, -.72, 0), (-1.82, -.3, .28))): solid('cover', lambda x, y, z: np.maximum(np.maximum(f(x, z) + .003, np.abs(c.shell(x, y, z)) - .004), y + .2), lo, hi, clear, .0045)
    q = y_(2.13, -.265, -.012); solid('fogring', ring((2.13, q - .012, -.262), .045, .011), (2.05, q - .05, -.34), (2.21, q + .04, -.18), chrome(), .004); solid('fog', ball((2.13, q, -.262), (.038, .02, .038)), (2.07, q - .04, -.32), (2.19, q + .04, -.2), glow('#fff2cf', .7), .004)
    # Bonnet outlet and pins, handles, rubbing strip, skirt, mirror, splitter, diffuser.
    solid('vent', lambda x, y, z: np.maximum(np.maximum(np.abs(c.shell(x, y, z)) - .007, np.abs(x - 1.48) - .15), np.abs(y) - .3), (1.28, -.34, .1), (1.68, .34, .3), black, .006)
    solid('louvre', lambda x, y, z: np.maximum(np.maximum(np.abs(c.shell(x, y, z)) - .013, np.abs(((x - 1.34) / .07) % 1 - .5) * .07 - .013), np.maximum(np.abs(x - 1.48) - .138, np.abs(y) - .29)), (1.28, -.34, .1), (1.68, .34, .3), paint_, .005)
    solid('pins', join(*[ball((1.98, y, .142), (.022, .022, .014)) for y in (-.3, .3)]), (1.92, -.35, .1), (2.04, .35, .19), chrome(), .004)
    solid('handle', join(*[box((x, y_(x, .13, .014), .13), (.075, .014, .016), .009) for x in (.05, -.76)]), (-.88, -.74, .06), (.17, -.55, .19), paint_, .004); solid('cup', join(*[ball((x, y_(x, .13, -.004), .12), (.06, .008, .03)) for x in (.05, -.76)]), (-.88, -.74, .06), (.17, -.55, .19), black, .004)
    solid('key', disc((.18, y_(.18, .1, .002), .115), .012, .004, .002), (.14, -.74, .08), (.22, -.5, .14), chrome(), .0025)
    solid('strip', box((.02, y_(0, -.1, .006), -.1), (.75, .008, .012), .006), (-.78, -.74, -.14), (.8, -.55, -.06), trim, .004)
    solid('skirt', cut(box((.013, -.68, -.44), (.81, .05, .05), .02), *[box((-.7 + k * .07, -.735, -.435), (.02, .02, .02), .006) for k in range(4)]), (-.9, -.78, -.53), (.92, -.58, -.36), paint_, .0055)
    solid('blade', box((.013, -.705, -.495), (.8, .06, .008), .004), (-.88, -.79, -.52), (.9, -.62, -.47), trim, .005)
    solid('mirror', melt(.014, rod((.79, -.54, .23), (.79, -.66, .26), .018), box((.78, -.71, .285), (.08, .06, .046), .035)), (.65, -.82, .16), (.91, -.47, .37), paint_, .005); solid('repeat', ball((.81, -.77, .28), (.035, .008, .01)), (.75, -.79, .26), (.87, -.75, .3), glow('#ff8a1e', .5), .003)
    carbon = Mat('carbon', '#26282b', .6, 0, Specular_IOR_Level=0).m
    solid('split', join(slab([(2.285, -.485), (2.275, -.465), (2.14, -.458), (1.96, -.47), (1.96, -.498), (2.27, -.502)], .61, .008, taper=lambda x: 1 - .22 * np.clip((x - 1.9) / .4, 0, 1) ** 2), *[box((-2.13, y, -.44), (.07, .01, .05), .004) for y in (-.42, -.28, -.14, 0)]), (-2.25, -.65, -.54), (2.32, .65, -.38), carbon, .006)
    # The wing: two fins and a blade the full width of the boot.
    fin = smooth_outline([(-1.72, .2, 1), (-1.87, .38), (-1.93, .5), (-1.9, .565, 1), (-2.03, .59), (-2.24, .595, 1), (-2.23, .535, 1), (-2.13, .48), (-2.05, .37), (-2.1, .2, 1)])
    solid('fins', join(*[slab(fin, .024, .012, y=s_ * .57) for s_ in (-1, 1)]), (-2.28, -.63, .16), (-1.68, .63, .63), paint_, .006); blade = slab(smooth_outline([(-1.89, .555), (-1.96, .582), (-2.12, .6), (-2.235, .605), (-2.23, .575), (-2.12, .56), (-1.96, .537)]), .56, .012); solid('foil', lambda x, y, z: blade(x, y, z - .03 * (1 - (y / .56) ** 2)), (-2.28, -.6, .5), (-1.84, .6, .68), carbon, .006)
    def skin_y(x, z):  # Where the finished bodywork is, bulges included.
        ys = np.linspace(-.8, -.4, 201); return float(ys[np.argmax(c.body(np.full(201, x), ys, np.full(201, z)) < 0)])
    rivets = [(x, skin_y(x, z), z) for x, z in ((c_[0] + .447 * math.cos(q) / K, c_[1] + .447 * math.sin(q)) for c_ in (W, F) for q in np.radians(np.arange(18, 163, 18)))]
    for n, q in enumerate(rivets): solid('rivet', ball(q, (.011, .008, .011)), tuple(v - .016 for v in q), tuple(v + .016 for v in q), steel('#8d9196'), .0025)
    fly = lambda x, z, l, a: turn(box((x, y_(x, z) - .012, z), (l, .05, .006), .003), a, about=(x, 0, z))
    solid('canard', join(fly(1.95, -.395, .13, -.22), fly(1.93, -.16, .1, -.22)), (1.76, -.76, -.46), (2.12, -.45, -.08), carbon, .004)
    solid('fins_', join(*[path([(x, y_(x, z, -.012), z) for x in (2.04, 2.08)] + [(2.2, y_(2.2, z, -.012), z)], .004) for z in (-.2, -.225, -.3, -.325)]), (2.0, -.72, -.35), (2.24, -.35, -.17), steel('#6d7176'), .003)
    solid('gills', join(*[box((-2.06 + k * .035, skin_y(-2.06 + k * .035, -.2), -.2), (.009, .012, .045), .004) for k in range(3)]), (-2.1, -.7, -.27), (-1.95, -.45, -.13), black, .0035)
    solid('reflector', box((-2.03, y_(-2.03, -.045, .002), -.045), (.06, .008, .012), .005), (-2.12, -.72, -.08), (-1.95, -.45, -.01), glow('#a80b08', .4), .003)
    solid('caprim', ring((-1.575, y_(-1.575, .192, .002), .192), .03, .005), (-1.63, -.72, .14), (-1.52, -.45, .24), steel('#8d9196'), .003)
    solid('jack', join(*[box((x, -.732, -.468), (.02, .004, .008), .003) for x in (-.5, .55)]), (-.55, -.75, -.49), (.6, -.7, -.45), black, .003)
    solid('sill', path([(x, y_(x, -.33, .003), -.33 + .02 * math.cos((x - .05) * 2.2)) for x in np.linspace(-.6, .74, 12)], .0045), (-.66, -.74, -.36), (.8, -.55, -.28), paint_, .0035)
    for i, w in enumerate(('LOOPHOLE', 'OFFSHORE', 'NIL RETURN')): text(w, .034, (-.42, y_(-.42, -.2, .004), -.185 - i * .042), plain('decal', '#d9dade', .5), .0012, .2)
    solid('mesh', join(*[rod((2.2 - k * .008, -.42, .03 - k * .02), (2.262 - k * .001, -.1, .03 - k * .02), .004) for k in range(4)]), (2.1, -.5, -.06), (2.3, .0, .05), steel('#5c6066'), .0035)
    text('0% TAX', .06, (.56, y_(.56, -.24, .004), -.245), gold, .002, .2)
    # Inside: dashboard, seats, undeclared cash on the back seat.
    solid('dash', box((.79, 0, .1), (.13, .48, .09), .05), (.63, -.52, 0), (.95, .52, .22), plain('dash', '#17161a', .8), .008); solid('tub', box((0, 0, -.27), (.72, .52, .03), .02), (-.76, -.56, -.32), (.76, .56, -.22), matt(), .012)
    solid('bench', melt(.05, box((-.58, 0, -.06), (.2, .44, .09), .05), box((-.82, 0, .1), (.055, .44, .2), .05), *[box((-.82, y, .36), (.035, .1, .055), .03) for y in (-.22, .22)]), (-.95, -.5, -.2), (-.28, .5, .46), leather('#6d1116'), .009)
    at = [(-.56 + (k % 3 - 1) * .135, .08 + (k // 3) * .055) for k in range(12)]
    solid('cash', join(*[box((x, -.3, z), (.058, .1, .024), .006) for x, z in at]), (-.83, -.45, .02), (-.28, -.15, .33), plain('cash', '#4d8a4a', .75), .005); solid('bands', join(*[box((x, -.3, z), (.014, .106, .028), .004) for x, z in at]), (-.83, -.45, .02), (-.28, -.15, .33), plain('band', '#e6dcc0', .7), .0045)
    pipes(-1.8, -.43, (-.5, -.37), .042, -2.24); solid('burnt', join(*[ring((-2.2, y, -.43), .042, .006, axis=0) for y in (-.5, -.37)]), (-2.24, -.56, -.5), (-2.16, -.3, -.37), Mat('burnt', '#33479b', .25, 1).m, .003); seat_and_wheel(sx, sy, '#8f1519', rim=.56)
    def only(roof):
        for o in bpy.data.objects:
            if o.type in ('MESH', 'FONT', 'CURVE'): o.hide_render = o.name.startswith('top-') != roof
    def final(x):  # Drawn long: squeezed overall, and the bumpers a little more.
        x = np.where(x > 1.55, 1.55 + (x - 1.55) * .83, x); return np.where(x < -1.5, -1.5 + (x + 1.5) * .83, x) * K
    for o in bpy.data.objects:
        if o.type == 'MESH':
            v = np.empty(len(o.data.vertices) * 3, np.float32); o.data.vertices.foreach_get('co', v); x = v[::3]
            if o.name.split('.')[0] in ('bowl', 'eye', 'hoop', 'red', 'fogring', 'fog', 'pins', 'lens', 'caprim', 'rivet'): m = (x.min() + x.max()) / 2; v[::3] = x - m + final(m)  # Round things stay round.
            else: v[::3] = final(x)
            o.data.vertices.foreach_set('co', v); o.data.update()
        elif o.type in ('FONT', 'CURVE'): o.scale.x *= K; o.location.x *= K
    bare(1.5, 1.76, -.42, -.17); bare(-1.48, -1.68, -.4, -.14)
    only(False); layers('evader', 4.4, 3.2, -.25, [(W[0] * K, W[1], R + .055), (F[0] * K, F[1], R + .055)], {
        'front': [({'body', 'fog', 'fogring', 'fins_', 'canard', 'split'}, lambda x, y, z: (x > 1.46) & (z < -0.12))], 'rear': [({'body', 'gills', 'split'}, lambda x, y, z: (x < -1.4) & (z < -0.085))], 'wing': [({'fins', 'foil'}, None)]})
    only(True); shoot('evader-roof-back', 4.4, 3.2, (0, SIDE, 0), clip=(-.25, 60)); shoot('evader-roof', 4.4, 3.2, (0, SIDE, 0), clip=(-59, -.25))
    for n in ('rear', 'front'): wheel(f'evader-{n}', R, .12, alloy('#0f1012', 6, .15, '#c4161c', nuts=True), .88, 30, .78, .006)

def cruiser():
    """The police car: a saloon that has seen things, mostly from behind."""
    studio_car(); W, F = (-1.12, -.42), (1.14, -.42)
    line = smooth_outline([(-1.78, -.36, 1), (-1.82, -.05), (-1.79, .2), (-1.7, .27), (-1.12, .3), (-.78, .66), (-.55, .73), (.18, .73), (.42, .65), (.86, .3), (1.5, .24), (1.72, .13), (1.8, -.05), (1.78, -.36, 1)])
    round_ = lambda x: 1 - .1 * np.clip((np.abs(x) - 1.2) / .6, 0, 1) ** 2
    def slim(f):  # The cabin leans in above the doors.
        return lambda x, y, z: np.maximum(f(x, y * (1 + .32 * np.clip(z - .27, 0, 1)), z), -9)
    wells = [disc((c[0], s_ * .55, c[1]), .465, .28, .03) for c in (W, F) for s_ in (-1, 1)]
    front = smooth_outline([(.02, .3, 1), (.02, .64, 1), (.2, .64), (.38, .57), (.74, .3, 1)]); rear = smooth_outline([(-.98, .3, 1), (-.72, .59), (-.55, .64), (-.06, .64, 1), (-.06, .3, 1)])
    holes = [lambda x, y, z, f=poly2(q): f(x, z) for q in (front, rear)]
    hollow = slim(slab(np.array(line) * [.9, .93], .52, .05)); inner = lambda x, y, z: np.maximum(hollow(x, y, z), np.maximum(np.abs(x + .1) - .9, .02 - z))
    door = lambda a, b_: (lambda f: lambda x, y, z: np.maximum(np.abs(f(x, z)) - .007, .5 - np.abs(y)))(poly2(smooth_outline([(a, .28, 1), (b_, .28, 1), (b_, -.27), (b_ - .06, -.32), (a + .06, -.32), (a, -.27)])))
    lid = lambda x, y, z: np.maximum(np.minimum(np.abs(x - .92), np.abs(x + 1.2)) - .007, .1 - z); crease = lambda x, y, z: np.maximum(np.abs(z - .13) - .007, .56 - np.abs(y))
    body = cut(slim(melt(.03, slab(line, .64, .09, taper=round_), box((0, 0, -.1), (1.72, .655, .06), .05))), *wells, *holes, inner, door(-.03, .74), door(-.72, -.045), lid, crease)
    zones = lambda x, y, z: (((x > -.72) & (x < .74) & (z < .285)) | (z > .655)).astype(int)
    solid('body', body, (-1.95, -.78, -.42), (1.95, .78, .8), [paint('black', '#090a0d', .2, .32), paint('white', '#dcdcd6', .3, .6)], .009, zones)
    for c in (W, F): solid('lip', both(ring((c[0], -.648, c[1]), .467, .016), box((c[0], -.65, .15), (.7, .2, .5))), (c[0] - .6, -.7, -.42), (c[0] + .6, -.6, .16), steel('#5c5a58'), .006)
    solid('panes', slab(rear, .535, .004), (-1.05, -.56, .25), (0, .56, .7), tinted_glass(.2), .008)
    solid('screens', slim(lambda x, y, z: np.maximum(np.maximum(np.abs(slab(line, .56, .05)(x, y, z)) - .006, .33 - z), np.maximum(np.abs(np.abs(x + .13) - .73) - .2, .02 - np.abs(x + .13)))), (-1.1, -.6, .3), (.9, .6, .72), Mat('screen', '#27333a', .5, 0, Alpha=.9).m, .008)
    solid('inside', both(box((-.1, .1, .3), (.95, .02, .4)), slab(np.array(line) * [.95, .95], .5, .03)), (-1.1, .05, -.05), (.9, .15, .72), plain('inside', '#5a5650', .9), .015)
    solid('dash', box((.62, 0, .27), (.16, .46, .06), .04), (.4, -.5, .18), (.82, .5, .36), plain('dash', '#17161a', .8), .009); solid('seats', melt(.05, box((-.12, -.05, .3), (.07, .4, .28), .06), box((-.7, 0, .24), (.07, .44, .22), .06)), (-.85, -.5, -.02), (0, .5, .62), leather('#3a2c26'), .01)
    # The officer: cap, shades, moustache, expression.
    y = -.4; skin = Mat('skin', '#d99a78', .5, 0, Subsurface_Weight=.25, Subsurface_Radius=(.03, .012, .008)).m; navy = plain('navy', '#1c2740', .85)
    solid('head', melt(.03, ball((.17, y, .43), (.095, .085, .115)), ball((.265, y, .415), (.035, .024, .03)), ball((.2, y, .345), (.06, .06, .045))), (.03, y - .12, .27), (.33, y + .12, .58), skin, .005); solid('ear', ball((.135, y - .083, .42), (.024, .016, .034)), (.09, y - .12, .36), (.18, y - .05, .48), skin, .003)
    solid('coat', melt(.05, box((.07, y, .15), (.13, .16, .14), .07), rod((.1, y - .12, .23), (.38, y - .1, .19), .045)), (-.15, y - .25, -.05), (.48, y + .22, .34), navy, .008)
    solid('cap', melt(.02, ball((.15, y, .545), (.135, .12, .045)), disc((.16, y, .505), .098, .09, .01, 2), box((.275, y, .492), (.05, .07, .007), .006)), (0, y - .15, .46), (.36, y + .15, .61), navy, .005)
    solid('badge', ball((.25, y - .06, .53), (.016, .02, .022)), (.22, y - .1, .49), (.29, y - .02, .57), plain('badge', '#d8a92f', .3, .9), .003)
    solid('shades', join(box((.245, y - .035, .452), (.024, .035, .022), .012), rod((.13, y - .087, .452), (.24, y - .07, .455), .005)), (.1, y - .12, .41), (.29, y + .03, .49), Mat('shades', '#08080a', .08).m, .003)
    solid('tache', melt(.012, ball((.262, y - .03, .378), (.026, .04, .016)), ball((.235, y - .062, .366), (.022, .02, .018))), (.18, y - .11, .32), (.32, y + .03, .42), plain('tache', '#3a2415', .9, 0, .4, 40), .003)
    solid('helm', turn(ring((.43, y, .3), .13, .012, axis=0), -.45, about=(.43, y, .3)), (.28, y - .17, .13), (.58, y + .17, .47), plain('bakelite', '#0f0f10', .3), .004)
    # Lights, grille, bumpers, push bar.
    lamp(1.62, .06, .085, -.56); solid('amber', ball((1.68, -.55, -.08), (.05, .06, .03)), (1.6, -.65, -.14), (1.76, -.45, -.02), glow('#ff8a1e', .5), .004); solid('tail', box((-1.77, -.5, .08), (.035, .08, .075), .02), (-1.84, -.62, -.02), (-1.7, -.4, .18), glow('#b01810', .35), .005)
    solid('grille', join(*[rod((1.76, -.4, .1 - i * .045), (1.77, .4, .1 - i * .045), .012) for i in range(5)]), (1.7, -.45, -.12), (1.82, .45, .14), chrome(), .006)
    solid('bump', join(rod((1.79, -.6, -.24), (1.81, .5, -.24), .06), rod((1.62, -.64, -.24), (1.79, -.6, -.24), .045)), (1.55, -.75, -.33), (1.98, .6, -.15), chrome(), .009)
    solid('push', join(*[path([(1.8, y_, -.36), (1.89, y_, -.3), (1.9, y_, .12), (1.8, y_, .2)], .026) for y_ in (-.42, .0, .42)], *[rod((1.89, -.46, z), (1.89, .46, z), .026) for z in (-.2, .02)]), (1.75, -.5, -.42), (1.96, .5, .25), plain('push', '#17181a', .5, .4), .007)
    solid('bump2', join(rod((-1.86, -.6, -.22), (-1.86, .5, -.22), .055), rod((-1.62, -.64, -.22), (-1.85, -.6, -.22), .042)), (-1.95, -.75, -.32), (-1.55, .6, -.13), chrome(), .009)
    solid('pipe', cut(rod((-1.95, -.45, -.36), (-1.4, -.45, -.36), .036), rod((-2.1, -.45, -.36), (-1.8, -.45, -.36), .026)), (-2, -.5, -.42), (-1.35, -.4, -.3), steel('#54463c'), .005); solid('sill', box((0, -.61, -.33), (.6, .04, .04), .02), (-.65, -.68, -.4), (.65, -.55, -.27), plain('sill', '#1b1a1c', .6), .009)
    solid('handles', join(*[rod((x, -.665, .2), (x + .14, -.665, .2), .014) for x in (-.62, .08)]), (-.7, -.7, .15), (.3, -.62, .25), chrome(), .004); solid('mirror', melt(.012, rod((.66, -.6, .3), (.66, -.7, .33), .013), box((.65, -.73, .37), (.035, .05, .05), .03)), (.56, -.8, .26), (.74, -.55, .45), plain('mirror', '#101216', .3), .005)
    solid('spot', melt(.008, rod((.6, -.56, .42), (.6, -.66, .46), .01), rod((.55, -.68, .48), (.64, -.68, .48), .035, .05)), (.48, -.76, .38), (.72, -.5, .56), chrome(), .004)
    # Dents, rust, a wheel arch that is mostly filler, and the word itself.
    solid('filler', ball((-1.42, -.62, .1), (.17, .03, .09)), (-1.62, -.7, 0), (-1.22, -.58, .2), plain('filler', '#8f8d86', .95), .006); text('POLICE', .27, (.02, -.668, -.05), plain('letters', '#15171c', .4), .003, .95); text('TO SERVE AND REVERSE', .075, (.02, -.668, -.21), plain('letters2', '#15171c', .4), .002, .95)
    # The light bar, the coffee.
    solid('bar', join(box((-.18, 0, .775), (.09, .44, .02), .01), *[rod((-.18, s_ * .3, .7), (-.18, s_ * .3, .78), .02) for s_ in (-1, 1)]), (-.35, -.5, .68), (0, .5, .81), chrome(), .006)
    solid('red', box((-.265, 0, .84), (.085, .42, .055), .03), (-.37, -.46, .77), (-.17, .46, .91), glow('#b80a05', .28), .006); solid('blue', box((-.09, 0, .84), (.085, .42, .055), .03), (-.19, -.46, .77), (.01, .46, .91), glow('#0a2fc4', .28), .006)
    solid('cup', rod((.2, -.2, .74), (.2, -.2, .87), .034, .045), (.12, -.28, .72), (.28, -.12, .9), plain('cup', '#efe9dc', .8), .004); solid('sleeve', rod((.2, -.2, .775), (.2, -.2, .835), .041, .046), (.12, -.28, .76), (.28, -.12, .85), plain('sleeve', '#8a5a34', .9), .004); solid('cap2', disc((.2, -.2, .885), .05, .014, .006, 2), (.12, -.28, .86), (.28, -.12, .92), plain('lid', '#26211e', .5), .004)
    bare(1.62, 1.8, -.34, -.12); bare(-1.6, -1.78, -.34, -.12)
    layers('cruiser', 4.4, 3, 50, [(*W, .457), (*F, .457)], {'front': [({'bump', 'push', 'amber'}, None)], 'rear': [({'bump2'}, None)], 'lights': [({'bar', 'red', 'blue'}, None)]})
    for n_ in ('rear', 'front'): wheel(f'cruiser-{n_}', .42, .11, steel_rim('#17181b', 8, '#c9ccd0'), 1.02)

if __name__ == '__main__':
    for n in sys.argv[1:] or ['banger', 'trolley', 'bathtub', 'icecream', 'roadster', 'shark', 'evader', 'cruiser']: globals()[n]()
