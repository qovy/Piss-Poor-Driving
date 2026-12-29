"""Five of the cars, modelled in full. Usage: python art/remade.py [truck van frank bubble skipper]"""
from dream import *

def lean(o, y, z, d=.06):
    """Tilts lettering to lie on a side that is not upright. y gives how far out the side is at a height."""
    o.rotation_euler.x += math.atan2(y(z - d) - y(z + d), 2 * d)

def screen(a, b, half, frame, tint=.35):
    """A flat windscreen from its foot a to its top b, both x, z, with a frame."""
    mid = ((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2); l = math.hypot(b[0] - a[0], b[1] - a[1]) / 2; lo, hi = (min(a[0], b[0]) - .05, -half - .05, a[1] - .06), (max(a[0], b[0]) + .05, half + .05, b[1] + .05)
    solid('pane', turn(box(mid, (.006, half, l), .003), math.atan2(a[0] - b[0], b[1] - a[1]), about=mid), lo, hi, tinted_glass(tint), .005)
    solid('surround', join(*[rod((a[0], s_ * half, a[1] - .02), (b[0], s_ * half, b[1]), .017) for s_ in (-1, 1)], rod((b[0], -half, b[1]), (b[0], half, b[1]), .017)), lo, hi, frame, .005)
def running_gear(W, F, r, spring='#f0b414', up=.02, half=.5):
    """Axles, arms and springs, for bodies that sit above their wheels."""
    coil = lambda x: path([(x + .06 * math.cos(q), -.46 + .06 * math.sin(q), W[1] + .06 + (up - W[1]) * q / 31) for q in np.linspace(0, 31, 80)], .014); arms = [rod((c[0], y * half, c[1]), (c[0] * .5, y * .34, c[1] + .22), .035) for c in (W, F) for y in (-1, 1)]
    solid('axles', join(*[rod((c[0], -.6, c[1]), (c[0], .6, c[1]), .05) for c in (W, F)], *arms), (W[0] - .1, -.66, W[1] - .08), (F[0] + .1, .66, W[1] + .32), steel('#6f747b'), .008)
    solid('coils', join(coil(W[0]), coil(F[0])), (W[0] - .1, -.56, W[1]), (F[0] + .1, -.36, up + .12), plain('spring', spring, .35), .006); solid('dampers', join(*[rod((c[0], -.46, c[1]), (c[0], -.46, up + .04), .026) for c in (W, F)]), (W[0] - .06, -.52, W[1] - .04), (F[0] + .06, -.4, up + .1), chrome(), .006)

def truck():
    """Mud Mule. Half truck, half rust."""
    studio_car(); W, F, sx, sy = (-1.0, -.56), (1.04, -.56), -.2, .12; green = paint('green', '#4f8a1c', .62, 1.0, -.45); bare_ = paint('door', '#c9b27a', .8, .9, -.4); black = matt()
    top = smooth_outline([(1.58, -.22), (1.58, .08), (1.5, .24), (1.1, .33), (.62, .37), (.5, .38, 1), (-.62, .38, 1), (-.64, .5, 1), (-1.52, .52, 1), (-1.56, .1), (-1.5, -.26), (-1.3, -.34, 1), (1.4, -.34, 1)])
    c = Coach(top, W, F, half=.62, shoulder=.1, high=.6, top=.07, low=.05, nose=.12, tail=.02, r=.06, flares=((.64, .06), (.64, .06)), crown=.03, creases=((.2, .012, .03),), reach=1.7)
    c.cuts += [box((sx + .12, 0, sy + .4), (.5, .48, .4), .06), box((-1.1, 0, .5), (.4, .5, .3), .02), *[box((-1.1 + k * .13, -.66, .3), (.018, .06, .11), .01) for k in range(-3, 4)]]; c.paint([(.42, .6), (.46, .1), (.34, -.3), (-.5, -.3), (-.5, .6)], bare_); c.seam([(.42, .6), (.46, .1), (.34, -.3), (-.5, -.3), (-.5, .6)]); c.lid(.6, 1.44, .1); c.build(green, .47)
    solid('bars', join(*[box((1.56, y, .04), (.03, .012, .1), .005) for y in np.linspace(-.4, .4, 9)], cut(box((1.56, 0, .04), (.04, .46, .13), .02), box((1.6, 0, .04), (.09, .42, .1), .01))), (1.48, -.5, -.12), (1.66, .5, .2), chrome(), .006); lamp(1.42, .1, .09, -.6)
    solid('bumper', join(box((1.7, 0, -.17), (.05, .58, .075), .02), *[box((1.56, y, -.2), (.14, .04, .05), .01) for y in (-.35, .35)]), (1.4, -.62, -.28), (1.8, .62, -.06), steel('#5d5a55'), .008); solid('drum', join(disc((1.76, -.1, -.02), .08, .2, .01), *[disc((1.76, y, -.02), .11, .012, .004) for y in (-.31, .11)]), (1.62, -.36, -.16), (1.9, .16, .12), plain('winch', '#e8a50e', .45), .006)
    solid('cage', join(*[path([(-.56, y, .36), (-.5, y, 1.36), (.12, y, 1.36), (.5, y, .4)], .03) for y in (-.5, .5)], *[rod((x, -.5, 1.36), (x, .5, 1.36), .03) for x in (-.5, .12)], *[rod((-.5, y, 1.3), (-1.4, y, .5), .026) for y in (-.5, .5)]), (-1.46, -.56, .32), (.56, .56, 1.42), paint('cage', '#2b2d2a', .5, .4, .2), .007)
    solid('lamps', join(*[cut(ball((.18, y, 1.45), (.06, .075, .075)), box((.27, y, 1.45), (.05, .2, .2), .01)) for y in (-.36, -.12, .12, .36)]), (.1, -.46, 1.36), (.26, .46, 1.54), plain('yellow', '#e8a50e', .4), .005); solid('bulbs', join(*[disc((.22, y, 1.45), .06, .008, .004, 0) for y in (-.36, -.12, .12, .36)]), (.2, -.46, 1.37), (.25, .46, 1.53), glow('#fff2cf', 2), .005)
    solid('snorkel', join(path([(.56, -.56, .2), (.56, -.56, 1.08), (.6, -.56, 1.2)], .04), rod((.58, -.56, 1.2), (.7, -.56, 1.2), .06)), (.48, -.66, .1), (.8, -.46, 1.3), black, .006)
    # A load of mud, a spade in it, a jerry can, a patch and a snapped number plate.
    solid('mud', bumpy(melt(.1, *[ball((-1.1 + dx, y, .47), (.24, .26, .16)) for dx, y in ((-.22, -.2), (.05, .1), (.22, -.16), (-.1, -.28))]), .09, .03), (-1.52, -.55, .3), (-.66, .42, .76), plain('mud', '#4d3521', .95, 0, .5, 9), .009)
    solid('spade', turn(join(rod((-1.02, -.3, .5), (-1.02, -.3, 1.18), .022), rod((-1.1, -.3, 1.2), (-.94, -.3, 1.2), .022)), .45, about=(-1.02, 0, .5)), (-1.6, -.36, .4), (-.6, -.24, 1.3), plain('ash', '#a8743c', .6), .005)
    solid('can', cut(box((-1.38, -.68, .06), (.14, .06, .18), .03), *[turn(box((-1.38, -.74, .06), (.012, .02, .16), .004), a, about=(-1.38, 0, .06)) for a in (.6, -.6)]), (-1.56, -.78, -.14), (-1.2, -.58, .28), plain('jerry', '#b3281c', .45), .005)
    tape = steel('#a5a8aa'); solid('tape', join(*[turn(box((1.0, c.y(1.0, .12, .004), .16), (.16, .006, .028), .003), a, about=(1.0, 0, .16)) for a in (.7, -.7)]), (.8, -.74, 0), (1.2, -.5, .32), tape, .004); plate('MUD 1', -.98, -.7, .14); solid('tail', box((-1.55, -.5, .2), (.02, .07, .06), .01), (-1.6, -.6, .1), (-1.5, -.4, .3), glow('#c40d0a', .7), .005)
    running_gear(W, F, .47); solid('flaps', join(*[box((x, -.6, -.32), (.02, .13, .14), .01) for x in (-1.56, .42)]), (-1.62, -.76, -.5), (.5, -.44, -.14), black, .007); screen((.56, .38), (.4, .8), .46, black, .25); seat_and_wheel(sx, sy, '#5a3a22')
    layers('truck', 4.2, 3.4, -.25, (), {'spade': [({'spade'}, None)], 'winch': [({'bumper', 'drum'}, None)], 'lamp': [({'lamps', 'bulbs'}, None)]}); tyres('truck', .47, .15, steel_rim('#d8d2c0', 6, '#e8a50e'), 18, .58, .034)

def van():
    """Brain Freeze. A chest freezer with a driving seat on top."""
    studio_car(); W, F, sx, sy = (-1.04, -.52), (1.06, -.52), 0, .72; blue = gloss('blue', '#0f6fc4', .15, .5); white = Mat('white', '#eef3f5', .3, 0, Coat_Weight=.8).m; frost = Mat('frost', '#e6f6ff', .55, 0, Subsurface_Weight=.3).m; black = matt()
    top = smooth_outline([(1.62, -.2), (1.64, .06), (1.5, .36), (1.3, .72), (1.16, .9), (1.0, .95), (-1.4, .95), (-1.54, .84), (-1.56, -.14), (-1.46, -.34, 1), (1.5, -.36, 1)])
    c = Coach(top, W, F, half=.63, shoulder=.3, high=1.0, top=.04, low=.06, nose=.1, tail=.02, r=.1, flares=((.58, .05), (.58, .05)), crown=.02, creases=((.0, .012, .03),), reach=1.75)
    c.paint(lambda x, z: np.abs(z - .02) - .055, white); c.paint([(1.6, .2), (1.24, .74), (.92, .74), (.92, .24)], black, .02); c.paint([(-1.36, .72), (-.62, .72), (-.62, .2), (-1.36, .2)], white, .012); c.seam([(-1.36, .72), (-.62, .72), (-.62, .2), (-1.36, .2)]); c.seam([(.84, 1), (.84, -.2), (1.3, -.2), (1.72, .2), (1.72, 1)])
    # Coach stops its bodies at .66, so this taller one is meshed here.
    arch = lambda q: lambda x, y, z: np.maximum(length(x - q[0], z - q[1]) - .5, .28 - np.abs(y))
    def pick(x, y, z):
        k = np.zeros(np.shape(x), int)
        for f, n, above in c.zones: k = np.where((f(x, z) < 0) & (np.abs(y) > above), n, k)
        return k
    solid('body', cut(c.body, arch(W), arch(F), box((sx + .1, 0, sy + .4), (.5, .47, .4), .08), *c.cuts), (-1.75, -.72, -.42), (1.75, .72, 1.02), [blue, *c.mats], .0072, pick); solid('floor', box((0, 0, -.34), (1.4, .48, .07), .03), (-1.5, -.55, -.45), (1.5, .55, -.2), black, .015)
    solid('window', lambda x, y, z: np.maximum(np.maximum(poly2([(1.56, .24), (1.22, .7), (.95, .7), (.95, .28)])(x, z), np.abs(np.abs(y) - c.wide(x, z) + .012) - .006), .3 - np.abs(y)), (.9, -.68, .2), (1.6, .68, .74), Mat('win', '#8fc4dd', .05, 0, Coat_Weight=1).m, .006)
    # Ice: a crust over the lid with icicles, and a block of it on top beside a very large drink.
    rng = np.random.default_rng(3); drops = [rod((x, -.61, .93), (x, -.63, .93 - l), .045, .004) for x, l in zip(np.arange(-1.45, 1.1, .095), rng.uniform(.08, .32, 40))]
    solid('ice', bumpy(melt(.04, cut(box((-.2, 0, .95), (1.36, .62, .055), .05), box((sx + .1, 0, sy + .4), (.54, .5, .5), .08)), *drops), .12, .012, 2), (-1.62, -.72, .55), (1.24, .7, 1.05), frost, .0075)
    solid('cup', join(rod((-1.14, 0, .98), (-1.14, 0, 1.42), .19, .25), disc((-1.14, 0, 1.45), .27, .03, .015, 2)), (-1.45, -.3, .95), (-.84, .3, 1.5), [Mat('cupred', '#d3222a', .3, 0, Coat_Weight=.6).m, white], .006, lambda x, y, z: ((np.abs(z - 1.2 - .03 * np.sin(np.arctan2(y, x + 1.14) * 3)) < .06) | (z > 1.42)).astype(int)); solid('straw', path([(-1.12, 0, 1.4), (-1.06, 0, 1.76), (-.84, 0, 1.86)], .03), (-1.2, -.06, 1.36), (-.78, .06, 1.92), [white, plain('stripe', '#d3222a', .35)], .0045, lambda x, y, z: (((z + x * .6) / .08) % 1 > .5).astype(int))
    solid('block', join(box((-.66, -.18, 1.09), (.12, .12, .1), .025), turn(box((-.76, .16, 1.08), (.11, .11, .1), .025), .2, 2, (-.76, .16, 1.08))), (-.95, -.34, .96), (-.5, .32, 1.24), Mat('cube', '#bfe9ff', .06, 0, Transmission_Weight=.6, IOR=1.25, Coat_Weight=1).m, .006)
    solid('fan', join(ring((-.99, c.y(-1, .46, .006), .46), .17, .014), *[rod((-.99 - .16 * math.cos(q), c.y(-1, .46, .01), .46 - .16 * math.sin(q)), (-.99 + .16 * math.cos(q), c.y(-1, .46, .01), .46 + .16 * math.sin(q)), .007) for q in np.arange(6) * .5236]), (-1.2, -.72, .24), (-.78, -.55, .68), chrome(), .005); solid('drip', join(rod((1.66, -.18, .2), (1.78, -.18, .2), .035), rod((1.76, -.18, .2), (1.78, -.18, .06), .028), box((1.7, -.18, .28), (.02, .07, .015), .008)), (1.58, -.28, .0), (1.86, -.08, .32), chrome(), .005)
    text('BRAIN', .2, (.14, c.y(.1, .56, .008), .5), white, .003, .8); text('FREEZE', .2, (.14, c.y(.1, .32, .008), .28), white, .003, .8); solid('flake', join(*[rod((-.99 - .09 * math.cos(q), c.y(-1, .46, .025), .46 - .09 * math.sin(q)), (-.99 + .09 * math.cos(q), c.y(-1, .46, .025), .46 + .09 * math.sin(q)), .012) for q in np.arange(3) * 1.0472]), (-1.12, -.74, .34), (-.86, -.55, .58), plain('f', '#7fd2ff', .3), .004)
    lamp(1.52, -.02, .09, -.55); solid('bumper', join(rod((1.7, -.55, -.26), (1.7, .55, -.26), .05), rod((-1.62, -.55, -.26), (-1.62, .55, -.26), .05)), (-1.7, -.62, -.34), (1.78, .62, -.18), chrome(), .007); solid('tail', box((-1.56, -.52, .1), (.02, .06, .12), .01), (-1.6, -.6, -.04), (-1.5, -.4, .24), glow('#c40d0a', .7), .005)
    screen((.6, .98), (.42, 1.34), .46, chrome(), .3); seat_and_wheel(sx, sy, '#1d5f9c'); layers('van', 4.2, 4.2, -.25, (), {'tap': [({'drip'}, None)], 'straw': [({'straw', 'cup'}, None)], 'ice': [({'block'}, None)]}); tyres('van', .44, .13, steel_rim('#e6f0f5', 8, '#0f6fc4'), 26, .66, .014, ('#f2f0ea', .8, .05))

def frank():
    """Fast Frank. Ninety per cent meat, ten per cent speed."""
    studio_car(); W, F, sx, sy = (-1.19, -.44), (1.2, -.44), -.15, .08; bun = plain('bun', '#d58a35', .55, 0, .5, 4, Coat_Weight=.25); crumb = plain('crumb', '#f3dcab', .9); meat = plain('meat', '#a8290f', .2, 0, .4, 5, Coat_Weight=1, Coat_Roughness=.05); mustard = Mat('mustard', '#ffc400', .15, 0, Coat_Weight=1).m
    half_bun = lambda s_: bumpy(cut(melt(.05, rod((-1.34, s_ * .32, .0), (1.34, s_ * .32, .0), .33)), rod((-1.7, 0, .24), (1.7, 0, .24), .285)), .5, .012, 4)
    hole = box((sx + .1, 0, sy + .45), (.5, .43, .55), .1); wells = [disc((q[0], s_ * .66, q[1]), .48, .34, .02) for q in (W, F) for s_ in (-1, 1)]
    solid('body', cut(join(half_bun(-1), half_bun(1), box((0, 0, -.2), (1.4, .4, .1), .05)), hole, *wells), (-1.75, -.72, -.38), (1.75, .72, .4), [bun, crumb], .007, lambda x, y, z: (length(y, z - .24) < .3).astype(int))
    solid('sausage', cut(bumpy(rod((-1.52, 0, .25), (1.6, 0, .25), .25), .5, .008), hole, *[turn(box((x, -.0, .5), (.012, .2, .03), .008), .6, axis=2, about=(x, 0, .5)) for x in (-1.35, -1.15, -.95, .75, .95, 1.15, 1.35)]), (-1.82, -.3, -.04), (1.9, .3, .54), meat, .0065)
    wave = [(x, .11 * math.sin(x * 11), .5 + .012 * math.cos(x * 22)) for x in np.linspace(-1.62, 1.62, 150)]; run = lambda k: [q for q in wave if (q[0] < sx - .44 if k else q[0] > sx + .66)]; solid('mustard', bumpy(join(path(run(1), .048), path(run(0), .048)), .2, .005), (-1.7, -.2, .42), (1.7, .2, .58), mustard, .006); drip = [(.86, .13), (.98, .24), (1.28, .16), (-.86, .2), (-1.02, .1), (-1.36, .2)]
    solid('drips', join(*[rod((x, -.24, .4), (x, -.57, .28 - l), .035, .05) for x, l in drip], *[ball((x, -.6, .27 - l), (.05, .04, .06)) for x, l in drip]), (-1.45, -.68, -.06), (1.4, -.18, .46), mustard, .006)
    rng = np.random.default_rng(5); seeds = [(x, -.32 - .33 * math.sin(a), .0 + .33 * math.cos(a)) for x, a in zip(rng.uniform(-1.4, 1.4, 60), rng.uniform(.35, 1.5, 60)) if min(math.hypot(x - q[0], .0 + .33 * math.cos(a) - q[1]) for q in (W, F)) > .56]; solid('seeds', join(*[turn(ball(q, (.03, .016, .016)), (i % 5) * .5, about=q) for i, q in enumerate(seeds)]), (-1.5, -.7, 0), (1.5, -.35, .38), plain('seed', '#f7e7bd', .5), .0045)
    # Gherkin, onion, a jet where a normal hot dog has nothing, and fins cut from a tray.
    solid('pickle', bumpy(melt(.03, *[turn(ball((x, y, .56), (.17, .1, .06)), .1, about=(x, y, .56)) for x, y in ((1.0, .02), (1.22, -.06))]), .05, .012), (.78, -.22, .46), (1.44, .18, .7), plain('gherkin', '#5a8f1e', .25, 0, .4, 12, Coat_Weight=.8), .006); solid('tip', ball((1.72, 0, .25), (.16, .2, .2)), (1.6, -.24, .0), (1.92, .24, .5), meat, .006)
    solid('jet', join(cut(rod((-1.5, 0, .2), (-1.86, 0, .2), .17, .23), rod((-1.6, 0, .2), (-1.95, 0, .2), .13, .21)), *[ring((x, 0, .2), r, .014, 0) for x, r in ((-1.58, .195), (-1.72, .215))]), (-1.96, -.28, -.06), (-1.44, .28, .48), Mat('jet', '#a9a29a', .25, 1).m, .006); solid('hot', ball((-1.62, 0, .2), (.06, .14, .14)), (-1.7, -.16, .04), (-1.54, .16, .36), glow('#ff7a1c', 3), .006)
    red = gloss('redfin', '#c3161c', .1); solid('fins', join(*[slab([(-1.1, .36), (-1.5, .82), (-1.72, .84), (-1.6, .2)], .02, .01, y=y) for y in (-.3, .3)]), (-1.78, -.34, .16), (-1.04, .34, .9), red, .006); solid('napkin', lambda x, y, z: np.maximum(np.maximum(np.abs(z + .3 + .02 * np.cos(x * 16)) - .05, np.abs(x) - .7), np.abs(y) - .58), (-.74, -.6, -.42), (.74, .6, -.2), [plain('paper', '#f5f1e6', .8), plain('check', '#c3161c', .8)], .0065, lambda x, y, z: ((np.floor(x / .09) + np.floor(z / .045)) % 2 > 0).astype(int))
    lamp(1.4, .0, .07, -.6); running_gear(W, F, .4, '#c3161c', -.1); screen((.5, .42), (.3, .76), .38, chrome(), .3); seat_and_wheel(sx, sy, '#8f1519', wide=.38)
    layers('frank', 4.2, 3.2, -.2, (), {'jet': [({'jet', 'hot'}, None)], 'pickle': [({'pickle'}, None)], 'tip': [({'tip'}, None)]}); tyres('frank', .4, .13, alloy('#ffcf1a', 6, .12, '#c3161c'), 26, .7, .01)

def bubble():
    """Bubble Trouble. Sugar, gloss and a globe of ammunition."""
    studio_car(); W, F, sx, sy = (-1.05, -.58), (1.08, -.58), -.22, .06; pink = gloss('pink', '#f0288c', .1, .3, 1, '#c01878'); mint = Mat('mint', '#3fd8c6', .25, 0, Coat_Weight=1).m; trim = chrome(); gum = ['#ffcf1a', '#3fd8c6', '#e8261c', '#7a4be0', '#ff7ab8', '#f7f3ea', '#ff8a1e']
    top = smooth_outline([(1.46, .0), (1.38, .28), (1.1, .42), (.7, .42), (.44, .32), (0, .28), (-.5, .32), (-.8, .4), (-1.16, .36), (-1.42, .14), (-1.42, -.14), (-1.2, -.32), (1.1, -.34), (1.38, -.2)])
    c = Coach(top, W, F, half=.6, shoulder=.0, high=.5, top=.12, low=.12, nose=.2, tail=.18, r=.15, flares=((.68, .1), (.68, .1)), soft=.2, crown=.06, reach=1.65); c.cuts.append(box((sx + .1, 0, sy + .44), (.48, .42, .48), .14)); c.seam(smooth_outline([(-.44, .5), (-.4, -.1), (-.2, -.26), (.3, -.26), (.44, -.1), (.42, .5)])); c.lid(.68, 1.3, .16); c.paint(lambda x, z: np.abs(z + .02 + .05 * np.cos(x * 2)) - .035, mint); c.build(pink, .6)
    solid('eyes', join(*[cut(ball((1.22, y, .34), (.15, .14, .15)), box((1.4, y, .34), (.08, .3, .3), .02)) for y in (-.4, .4)]), (1.02, -.58, .16), (1.4, .58, .52), trim, .006); solid('glass', join(*[ball((1.27, y, .34), (.09, .12, .12)) for y in (-.4, .4)]), (1.16, -.54, .2), (1.4, .54, .48), glow('#fff4dc', 1.4), .005)
    solid('nose', ball((1.48, 0, .06), (.12, .13, .13)), (1.32, -.18, -.1), (1.64, .18, .22), mint, .005); solid('smile', path([(1.44 - .34 * (y / .4) ** 2, y, -.1 - .06 * math.cos(y * 3.6)) for y in np.linspace(-.46, .46, 14)], .028), (1.0, -.54, -.24), (1.52, .54, .0), trim, .005)
    # The globe: glass over real gumballs, brass-free chrome collar, a coin slot and a chute.
    g = (-1.0, .0, .84); rng = np.random.default_rng(2); balls = []
    for _ in range(4000):
        p = rng.uniform(-.34, .34, 3)
        if np.linalg.norm(p) < .275 and p[2] < .16 and all(np.linalg.norm(p - q) > .135 for q in balls): balls.append(p)
    for i, colour in enumerate(gum):
        own = balls[i::len(gum)]
        if own: solid('gumball', join(*[ball(tuple(np.add(g, p)), .074) for p in own]), (-1.38, -.38, .46), (-.62, .38, 1.2), Mat('gum', colour, .2, 0, Coat_Weight=1).m, .006)
    solid('globe', lambda x, y, z: np.abs(length(x - g[0], y, z - g[2]) - .37) - .006, (-1.4, -.4, .44), (-.6, .4, 1.24), Mat('globe', '#eafcff', .02, 0, Alpha=.16, Coat_Weight=1).m, .007)
    solid('collar', join(disc((-1.0, 0, .46), .27, .05, .02, 2), disc((-1.0, 0, 1.2), .2, .03, .02, 2)), (-1.32, -.3, .38), (-.68, .3, 1.26), trim, .006); solid('lid', join(melt(.03, ball((-1.0, 0, 1.23), (.24, .24, .1)), ball((-1.0, 0, 1.36), .06))), (-1.28, -.28, 1.18), (-.72, .28, 1.46), pink, .006)
    solid('chute', join(box((-1.32, -.5, .1), (.08, .1, .09), .03), ring((-1.32, -.61, .1), .05, .014)), (-1.46, -.66, -.02), (-1.18, -.36, .22), trim, .005); solid('slot', join(ball((-1.32, -.66, .1), (.034, .03, .034))), (-1.38, -.7, .04), (-1.26, -.6, .16), Mat('gum', '#ffcf1a', .2, 0, Coat_Weight=1).m, .004); solid('pop', ball((.86, -.2, .5), (.11, .11, .1)), (.7, -.34, .38), (1.0, -.06, .64), Mat('gum', '#ff9acb', .15, 0, Coat_Weight=1).m, .005)
    lean(text('POP!', .2, (.02, c.y(0, .12, .012), .12), plain('w', '#fff6fb', .4), .003, .5), lambda z: c.y(0, z), .12); running_gear(W, F, .6, '#3fd8c6', -.12); screen((.5, .34), (.34, .66), .38, trim, .3); seat_and_wheel(sx, sy, '#ffffff', wide=.36); pipes(-1.2, -.24, (-.4, -.26), .05, -1.6)
    layers('bubble', 3.9, 3.6, -.25, (), {'lid': [({'lid'}, None)], 'chute': [({'chute', 'slot'}, None)], 'lamp': [({'nose'}, None)]})
    def rim(r, h):
        solid('dish', join(cut(disc((0, -h * .3, 0), r * .98, h * .4, .02), disc((0, -h, 0), r * .86, h * .6, .02)), ring((0, -h * .8, 0), r * .95, .02)), (-r - .03, -h - .04, -r - .03), (r + .03, h, r + .03), trim_(), .006)
        for i in range(6): q = i * 1.0472 + .3; p = (r * .55 * math.cos(q), -h * .55, r * .55 * math.sin(q)); solid('gum', ball(p, (r * .24, .07, r * .24)), tuple(v - r * .3 for v in p), tuple(v + r * .3 for v in p), Mat('gum', gum[i % 5], .15, 0, Coat_Weight=1).m, .005)
        solid('cap', ball((0, -h * .6, 0), (r * .22, .07, r * .22)), (-r * .3, -h - .02, -r * .3), (r * .3, 0, r * .3), Mat('gum', '#f0288c', .15, 0, Coat_Weight=1).m, .005)
    trim_ = chrome; tyres('bubble', .6, .18, rim, 20, .6, .035)

def skipper():
    """Ship Happens. A proper varnished speedboat, some distance from any water."""
    studio_car(); W, F, sx, sy = (-1.12, -.52), (1.16, -.52), -.24, .15; navy = gloss('teal', '#0a6f82', .2, .3); cream = Mat('cream', '#f3ead4', .3, 0, Coat_Weight=.8).m; red = Mat('antifoul', '#a3231a', .4, 0, Coat_Weight=.4).m; brass = plain('brass', '#c8932f', .22, 1, .2)
    def teak():
        m = Mat('teak', '#8a4a1c', .25, 0, Coat_Weight=1, Coat_Roughness=.05); planks = m.math('FRACT', m.math('MULTIPLY', m.axis(1), 11.0)); m.set(Base_Color=m.mix(m.ramp(planks, (.0, 1.0), (.07, 0.0)), m.mix(m.noise(8, 8, .7, distort=1.5), '#6b3210', '#b8692a'), '#efe0c0')); return m.m
    g = poly2(smooth_outline([(1.86, .5, 1), (1.62, .1), (1.2, -.2), (.7, -.32), (-1.4, -.32, 1), (-1.56, .4, 1), (-.4, .38), (.8, .42)])); wide = lambda x, z: (.62 * (1 - np.clip((x - .3) / 1.6, 0, 1) ** 2.3)) * (1 - .55 * np.clip((.28 - z) / .62, 0, 1) ** 1.4) + .012
    hull = lambda x, y, z: np.maximum(g(x, z), (np.abs(y) - wide(x, z)) * .8); wells = [disc((q[0], s_ * .68, q[1]), .54, .3, .02) for q in (W, F) for s_ in (-1, 1)]; hole = box((sx + .1, 0, sy + .42), (.52, .42, .46), .1); laps = [lambda x, y, z, k=k: np.maximum(np.abs(z - k - .05 * np.clip(x, 0, 2) ** 2) - .005, -(hull(x, y, z) + .012)) for k in (.24, .12, 0, -.12)]
    solid('body', cut(hull, hole, *wells, *laps), (-1.62, -.68, -.36), (1.92, .68, .54), [navy, cream, red, teak()], .0068, lambda x, y, z: np.where((g(x, z) > -.03) & (z > .3), 3, np.where(z < -.17 + .06 * np.clip(x, 0, 2) ** 2, 2, np.where(np.abs(z - .3 - .03 * np.clip(x, 0, 2) ** 2) < .035, 1, 0))))
    rail_y = lambda x: -float(wide(np.float64(x), np.float64(.4))) - .008; rail_z = lambda x: .38 + (.05 * max(0, x) ** 1.6); solid('gunwale', join(*[path([(x, s_ * rail_y(x), rail_z(x)) for x in np.linspace(-1.54, 1.8, 26)], .028) for s_ in (-1, 1)]), (-1.6, -.7, .3), (1.88, .7, .58), brass, .006)
    solid('rail', join(*[path([(.96, s_ * .4, .44), (1.02, s_ * .38, .64), (1.5, s_ * .2, .72), (1.72, 0, .74)], .017) for s_ in (-1, 1)], *[rod((1.36, s_ * .26, .44), (1.36, s_ * .26, .7), .014) for s_ in (-1, 1)]), (.92, -.46, .42), (1.78, .46, .78), chrome(), .005)
    solid('ports', join(*[ring((x, -float(wide(np.float64(x), np.float64(.14))) - .004, .14), .07, .018) for x in (.52, .76)]), (.4, -.68, .02), (.9, -.4, .26), brass, .005); solid('glass', join(*[ball((x, -float(wide(np.float64(x), np.float64(.14))) + .01, .14), (.062, .025, .062)) for x in (.52, .76)]), (.4, -.66, .04), (.9, -.4, .24), glow('#9fdcee', .4), .005)
    # Outboard motor, flag, lifebelt, anchor, and one stowaway.
    solid('motor', join(cut(box((-1.6, 0, .7), (.2, .17, .2), .07), box((-1.6, -.17, .74), (.13, .02, .02), .008)), box((-1.62, 0, .52), (.13, .12, .06), .03)), (-1.86, -.22, .42), (-1.34, .22, .94), [matt('#1b1d21'), plain('yellow', '#f39a14', .35)], .006, lambda x, y, z: ((z > .57) & (z < .61)).astype(int)); solid('leg', join(slab([(-1.56, .5), (-1.7, .5), (-1.78, -.06), (-1.66, -.06)], .05, .03), *[turn(box((-1.8, 0, .0), (.012, .035, .14), .01), a, axis=0, about=(0, 0, 0)) for a in (.4, 2.5, 4.6)]), (-1.88, -.18, -.2), (-1.5, .18, .54), steel('#8b9096'), .006)
    solid('pole', rod((-1.12, .1, .38), (-1.2, .1, 1.24), .014), (-1.26, .06, .34), (-1.06, .14, 1.28), brass, .005); solid('flag', lambda x, y, z: np.maximum(poly2([(-1.2, 1.24), (-1.74, 1.06), (-1.17, .9)])(x, z), np.abs(y - .1 - .035 * np.sin(x * 13)) - .008), (-1.78, .0, .86), (-1.14, .2, 1.28), [cloth_like('#f39a14'), cloth_like('#22252a')], .006, lambda x, y, z: (length(x + 1.36, z - 1.07) < .075).astype(int))
    by = -float(wide(np.float64(-.98), np.float64(.12))) - .05; solid('buoy', ring((-.74, by, .12), .17, .052), (-1.0, by - .08, -.14), (-.48, by + .08, .38), [plain('white', '#f4efe2', .5), plain('red', '#d2261c', .5)], .006, lambda x, y, z: (np.abs((np.arctan2(z - .12, x + .74) / 1.5708 + .5) % 1 - .5) < .2).astype(int))
    solid('anchor', join(rod((1.5, -.3, .3), (1.5, -.34, -.02), .02), ring((1.5, -.3, .34), .035, .01), path([(1.5 + .13 * math.sin(q), -.34, .1 - .13 * math.cos(q)) for q in np.linspace(-1.2, 1.2, 9)], .02)), (1.32, -.42, -.08), (1.68, -.24, .42), steel('#4d5156'), .005)
    solid('gull', melt(.03, ball((-.98, -.18, .5), (.14, .08, .085)), ball((-.86, -.18, .62), (.055, .05, .055)), rod((-1.08, -.18, .5), (-1.2, -.18, .52), .035, .01)), (-1.24, -.3, .38), (-.76, -.06, .7), [plain('gull', '#f4f1ea', .7), plain('wing', '#8d949b', .7)], .005, lambda x, y, z: ((x < -.95) & (np.abs(z - .52) < .045)).astype(int)); solid('beak', join(rod((-.81, -.18, .61), (-.74, -.18, .595), .016, .005), ball((-.845, -.228, .635), .011)), (-.88, -.25, .57), (-.72, -.15, .66), plain('beak', '#f39a14', .4), .003)
    side = lambda z: -float(wide(np.float64(0), np.float64(z))); lean(text('UNSINKABLE', .15, (-.0, side(.19) - .016, .19), cream, .002, .72), side, .19); running_gear(W, F, .47, '#f39a14', -.16); screen((.58, .4), (.3, .76), .42, brass, .3); seat_and_wheel(sx, sy, '#f3ead4', wide=.38)
    layers('skipper', 4.2, 3.4, -.2, (), {'flag': [({'flag', 'pole'}, None)], 'buoy': [({'buoy'}, None)], 'rail': [({'rail'}, None)]}); tyres('skipper', .47, .14, alloy('#c8932f', 8, .1, '#a3231a'), 22, .66, .024)

ALL = ('truck', 'van', 'frank', 'bubble', 'skipper')
if __name__ == '__main__':
    for n in sys.argv[1:] or ALL: globals()[n]()
