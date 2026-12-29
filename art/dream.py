"""The six dearest cars. Usage: python art/dream.py [hotrod jet monster armoured rocket golden]"""
from cars import *

def flames(points, tongues):
    """Painted flames along a side: a front edge with tongues licking backwards. Each is x, z, length, height."""
    fs = [poly2(smooth_outline([(x, z + h), (x - l * .5, z + h * .75), (x - l, z + h * .1, 1), (x - l * .45, z - h * .1), (x, z - h, 1)])) for x, z, l, h in tongues]; base = poly2(points)
    def f(x, z):
        d = base(x, z)
        for g in fs: d = np.minimum(d, g(x, z))
        return d
    return f
def dish(c, r, half=.1, axis=1): return cut(disc(c, r, half, .02, axis), disc((c[0], c[1] - half, c[2]), r * .8, half * .8, .02, axis))
def chrome_rim(n, colour='#c3c8cf', core='#d8dadc'):
    """Deep, polished, with n fat spokes."""
    def make(r, h):
        a = np.arange(n) * 6.2832 / n + .2; at = lambda q, k, y: (r * k * math.cos(q), y, r * k * math.sin(q))
        solid('rim', melt(.02, ring((0, -h * .85, 0), r * .95, .024), *[rod(at(q, .15, -h * .3), at(q, .95, -h * .7), r * .16, r * .1) for q in a]), (-r - .04, -h - .06, -r - .04), (r + .04, .05, r + .04), Mat('rim', colour, .16, 1).m, .005)
        solid('cap', join(ball((0, -h * .55, 0), (r * .26, .07, r * .26)), *[ball(at(q, .42, -h * .52), (.016, .02, .016)) for q in a + .3]), (-r * .5, -h - .02, -r * .5), (r * .5, 0, r * .5), Mat('core', core, .14, 1).m, .0035)
        solid('dark', disc((0, h * .3, 0), r * .99, .01, .004), (-r, 0, -r), (r, h, r), plain('dark', '#0c0b0c', .9), .008)
    return make
def tyres(car, r, half, hub, lugs=26, rim_r=.7, tread=.01, wall=None):
    for n in ('rear', 'front'): wheel(f'{car}-{n}', r, half, hub, 2 * r + .16, lugs, rim_r, tread, wall)

def hotrod():
    """Past Due. All engine, no bonnet, repainted instead of repaid."""
    studio_car(); W, F, sx, sy = (-1.08, -.42), (1.16, -.42), -.42, .02; flame = [Mat('fire', '#ff8a0c', .3, 0, Coat_Weight=1).m, Mat('fire2', '#ffd21c', .3, 0, Coat_Weight=1).m]; black = gloss('gloss', '#0b0b0f', .2, .25)
    top = smooth_outline([(.36, -.34, 1), (.4, .16), (.32, .3, 1), (.2, .3), (-.16, .26), (-.62, .3), (-.86, .46), (-1.22, .42), (-1.5, .2), (-1.62, -.1), (-1.5, -.34, 1)])
    g = poly2(top); wide = lambda x: .46 + .06 * np.clip((.4 - x) / 1.2, 0, 1) - .16 * np.clip((-x - 1.0) / .7, 0, 1) ** 2
    def tub(x, y, z): a, b = g(x, z) + .09, np.abs(y) - wide(x) + .09 + .1 * np.clip((z - .1) / .4, 0, 1) ** 2; return length(np.maximum(a, 0), np.maximum(b, 0)) + np.minimum(np.maximum(a, b), 0) - .09
    f1 = flames([(.5, .4), (.24, .4), (.2, -.4), (.5, -.4)], [(.26, .16, .8, .11), (.26, -.02, 1.15, .09), (.26, -.18, .75, .08)]); f2 = flames([(.5, .4), (.34, .4), (.32, -.4), (.5, -.4)], [(.33, .16, .55, .06), (.33, -.02, .85, .05), (.33, -.18, .5, .045)])
    seam = lambda pts: (lambda q: lambda x, y, z: np.maximum(np.abs(q(x, z)) - .009, -(tub(x, y, z) + .025)))(poly2(pts))
    solid('body', cut(tub, box((sx + .12, 0, sy + .42), (.42, .36, .5), .08), seam([(-.7, .5), (-.7, -.2), (-.1, -.2), (-.1, .5)]), seam([(-.93, .5), (-.93, .32), (-1.7, .1), (-1.7, .5)])), (-1.7, -.6, -.4), (.46, .6, .54), [black, *flame], .006, lambda x, y, z: np.where((f2(x, z) < 0) & (np.abs(y) > .25), 2, np.where((f1(x, z) < 0) & (np.abs(y) > .25), 1, 0)))
    red = Mat('frame', '#a3140f', .3, .1, Coat_Weight=1).m
    solid('frame', join(*[path([(-1.75, y, -.24), (-1.3, y, -.38), (1.0, y, -.4), (1.62, y, -.3)], .045) for y in (-.4, .4)], *[rod((x, -.62, -.42), (x, .62, -.42), .05) for x in (W[0], F[0])]), (-1.85, -.68, -.5), (1.72, .68, -.15), red, .007)
    solid('links', join(rod((.35, -.5, -.36), (1.16, -.55, -.42), .022), rod((-.3, -.5, -.36), (-1.08, -.55, -.42), .022), *[rod((x, -.5, -.42), (x + d, -.4, .06), .03) for x, d in ((1.16, -.08), (-1.08, .12))]), (-1.2, -.62, -.5), (1.25, -.35, .12), chrome(), .005)
    # The engine, all of it, out in the open.
    solid('block', join(box((.86, 0, -.14), (.36, .2, .2), .03), *[turn(box((.86, s_ * .23, .1), (.36, .1, .1), .02), -s_ * .6, axis=0, about=(.86, s_ * .2, .1)) for s_ in (-1, 1)]), (.45, -.42, -.38), (1.28, .42, .26), plain('iron', '#b5382a', .45, .2), .007)
    solid('covers', join(*[turn(cut(box((.86, s_ * .28, .22), (.35, .08, .035), .02), *[box((.86, s_ * .28 + k * .035, .26), (.3, .008, .02), .004) for k in (-1, 0, 1)]), -s_ * .6, axis=0, about=(.86, s_ * .26, .2)) for s_ in (-1, 1)]), (.46, -.44, .1), (1.26, .44, .34), chrome(), .005)
    solid('blower', cut(box((.86, 0, .42), (.3, .15, .12), .04), *[box((.6 + k * .065, s_ * .16, .42), (.012, .03, .1), .006) for k in range(9) for s_ in (-1, 1)]), (.5, -.2, .27), (1.2, .2, .56), Mat('blower', '#c9ced4', .22, 1).m, .005)
    solid('scoop', cut(melt(.05, box((.82, 0, .62), (.2, .17, .08), .05), box((.95, 0, .68), (.1, .17, .09), .04)), box((1.08, 0, .67), (.1, .14, .06), .03)), (.55, -.22, .5), (1.12, .22, .82), Mat('scoop', '#ff8a0c', .3, 0, Coat_Weight=1).m, .005)
    solid('belt', cut(box((1.2, 0, .2), (.03, .1, .34), .09), box((1.2, 0, .2), (.05, .07, .3), .07)), (1.14, -.14, -.18), (1.26, .14, .58), rubber(), .005); solid('pulleys', join(*[disc((1.21, 0, z), .1, .035, .01, 0) for z in (-.04, .44)]), (1.14, -.14, -.18), (1.28, .14, .58), chrome(), .005)
    solid('headers', join(*[path([(.62 + k * .16, -.34, .1), (.58 + k * .16, -.5, .02), (.44 + k * .1, -.56, -.2), (.2, -.57, -.3 + k * .012)], .035) for k in range(4)], rod((.25, -.57, -.29), (-1.5, -.57, -.27), .055), cut(rod((-1.4, -.57, -.27), (-1.72, -.57, -.22), .055, .075), rod((-1.5, -.57, -.27), (-1.9, -.57, -.2), .05, .06))), (-1.8, -.68, -.38), (1.25, -.28, .16), chrome(), .0055)
    # Grille shell, bug-eyed lamps, a coffin-shaped bill box in the boot.
    grille = slab(smooth_outline([(1.36, -.34, 1), (1.4, .2), (1.36, .33), (1.28, .33), (1.24, .2), (1.24, -.34, 1)]), .27, .05); solid('grille', cut(grille, box((1.4, 0, 0), (.09, .2, .26), .06)), (1.18, -.32, -.4), (1.46, .32, .4), chrome(), .0055)
    solid('bars', join(*[rod((1.35, y, -.28), (1.36, y, .24), .009) for y in np.linspace(-.18, .18, 9)]), (1.3, -.24, -.32), (1.42, .24, .3), chrome(), .004); solid('core', box((1.3, 0, 0), (.02, .22, .28), .01), (1.26, -.25, -.3), (1.34, .25, .3), matt(), .008)
    solid('bowl', melt(.02, rod((1.2, -.3, -.02), (1.36, -.5, .06), .022), cut(ball((1.4, -.52, .08), (.15, .1, .1)), box((1.56, -.52, .08), (.08, .2, .2), .01))), (1.15, -.66, -.1), (1.56, -.26, .22), chrome(), .005); solid('glass', disc((1.475, -.52, .08), .085, .012, .008, 0), (1.44, -.64, -.02), (1.52, -.4, .18), glow('#fff2cf', 1.6), .004)
    a, b = (.34, .28), (.16, .62); mid = ((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2); solid('pane', turn(box(mid, (.005, .4, .18), .003), .49, about=mid), (.05, -.44, .25), (.45, .44, .66), glass(), .0045); solid('surround', join(*[rod((a[0], s_ * .41, a[1]), (b[0], s_ * .41, b[1]), .015) for s_ in (-1, 1)], rod((b[0], -.41, b[1]), (b[0], .41, b[1]), .015)), (.08, -.45, .24), (.42, .45, .66), chrome(), .005)
    solid('bills', join(*[turn(box((-1.17 + (k % 2) * .03, -.02, .46 + k * .028), (.2, .24, .011), .003), (k % 3 - 1) * .05, about=(-1.17, 0, .5)) for k in range(7)]), (-1.45, -.32, .38), (-.88, .3, .72), plain('bills', '#ece4cf', .85), .005); text('FINAL NOTICE', .07, (-1.17, -.275, .52), plain('stamp', '#b3130e', .6), .002, .34)
    solid('tail', join(ball((-1.6, -.32, .05), (.04, .05, .09)), ball((-1.58, -.32, .05), (.03, .06, .1))), (-1.7, -.42, -.08), (-1.5, -.22, .18), glow('#d01208', .9), .004); seat_and_wheel(sx, sy, '#8e1b16', tall=False, wide=.34)
    layers('hotrod', 4.2, 3.2, -.2, (), {'scoop': [({'scoop'}, None)], 'grille': [({'grille', 'bars'}, None)], 'bills': [({'bills', 'text'}, lambda x, y, z: z > .4)]})
    tyres('hotrod', .48, .13, chrome_rim(5), 28, .64, .01, ('#ece8dc', .78, .055))

def jet():
    """Jet Lag. Surplus. Cannot fly, has not been told."""
    studio_car(); W, F, sx, sy = (-1.08, -.44), (1.14, -.44), -.1, -.02; grey = gloss('grey', '#5e6b78', .35, .35, .5); dark = matt('#22262b'); y0 = -.42
    r = lambda x: np.interp(x, (-1.78, -1.5, -.8, .2, .9, 1.5, 1.86, 2.02), (.27, .33, .37, .36, .32, .21, .1, .015)); zc = lambda x: np.interp(x, (-1.78, .5, 2.02), (.05, -.02, -.12))
    hull = lambda x, y, z: (np.sqrt((y / 1.25) ** 2 + (z - zc(x)) ** 2) - r(x)) * .8 + 9 * (np.abs(x - .12) > 1.905) * (np.abs(x - .12) - 1.905)
    shape = melt(.09, hull, box((-.15, 0, -.24), (1.42, .5, .1), .07), slab(smooth_outline([(-.25, .3), (-.62, .52), (-1.1, .42), (-1.6, .22), (-1.6, .1), (-.25, .1)]), .16, .1))
    arch = [disc((*c[:1], s_ * .62, c[1]), .5, .34, .01) for c in (W, F) for s_ in (-1, 1)]
    stripe = poly2([(.62, .6), (.78, .6), (.5, -.6), (.34, -.6)]); stripe2 = poly2([(.86, .6), (.92, .6), (.64, -.6), (.58, -.6)]); nose = lambda x: x > 1.62
    seams = [lambda x, y, z, at=at: np.maximum(np.abs(x - at) - .006, -(shape(x, y, z) + .014)) for at in (-1.35, -.92, .56, 1.0, 1.36)]
    solid('body', cut(shape, box((sx + .1, 0, sy + .46), (.5, .33, .52), .1), *arch, *seams, ball((-1.85, 0, .05), (.2, .27, .23))), (-1.85, -.62, -.4), (2.06, .62, .56), [grey, plain('orange', '#e2521a', .4), plain('white', '#e8e6dd', .45), dark], .0065, lambda x, y, z: np.where(nose(x), 3, np.where(stripe(x, z) < 0, 1, np.where(stripe2(x, z) < 0, 2, 0))))
    # Intakes, burner, afterglow.
    solid('intake', cut(box((.12, -.5, .02), (.42, .13, .17), .06), box((.5, -.5, .02), (.14, .1, .135), .05), turn(box((.62, -.5, .1), (.12, .3, .4), .01), -.35, about=(.62, 0, 0))), (-.34, -.68, -.18), (.6, -.34, .22), grey, .006); solid('fan', box((.34, -.5, .02), (.02, .1, .13), .02), (.3, -.62, -.14), (.38, -.38, .18), dark, .006)
    petals = [turn(box((-1.88, 0, .05 + .235), (.12, .062, .012), .008), a, axis=0, about=(0, 0, .05)) for a in np.arange(12) * .5236]
    solid('nozzle', join(*petals, ring((-1.76, 0, .05), .25, .03, axis=0)), (-2.04, -.3, -.24), (-1.7, .3, .34), Mat('burnt', '#6b5a50', .3, 1).m, .005); solid('glowing', ball((-1.78, 0, .05), (.09, .2, .2)), (-1.9, -.22, -.17), (-1.68, .22, .27), glow('#ff7a1c', 3), .006)
    fin = lambda y: slab([(-1.0, .3), (-1.42, .98), (-1.7, .98), (-1.62, .22)], .022, .012, y=y); tip = poly2([(-1.2, .82), (-1.2, 1.1), (-1.9, 1.1), (-1.9, .82)])
    solid('fins', join(fin(-.27), fin(.27)), (-1.75, -.32, .18), (-.95, .32, 1.02), [grey, plain('orange', '#e2521a', .4)], .006, lambda x, y, z: (tip(x, z) < 0).astype(int))
    solid('winglet', join(slab([(-.45, -.1), (-.98, -.13), (-.98, -.09), (-.45, -.06)], .78, .012, taper=lambda x: 1 - .3 * np.clip((x + .98) / .53, 0, 1)), *[rod((-.62, s_ * .8, -.1), (-.98, s_ * .8, -.1), .03, .018) for s_ in (-1, 1)]), (-1.05, -.86, -.2), (-.4, .86, 0), grey, .006)
    # A fighter's screen, warning labels, a pitot tube, a landing light.
    solid('canopy', lambda x, y, z: np.maximum(np.maximum(np.abs(length((x - .3) / 1.5, y / 1.05, (z - .2) / 1.25) - .29) - .008, .23 - z), .28 - x), (.24, -.36, .2), (.8, .36, .6), tinted_glass(.42), .005)
    solid('hoop', lambda x, y, z: np.maximum(np.maximum(np.abs(length((x - .3) / 1.5, y / 1.05, (z - .2) / 1.25) - .29) - .02, .2 - z), np.abs(x - .29) - .018), (.24, -.38, .18), (.34, .38, .6), dark, .005)
    solid('pitot', rod((1.98, 0, -.12), (2.18, 0, -.13), .012, .006), (1.95, -.03, -.16), (2.2, .03, -.09), steel(), .003)
    lamp(1.44, -.13, .06, -.27); text('DO NOT PUSH', .065, (-.62, -.49, .09), plain('w', '#f0ede2', .5), .002, .36); text('404', .2, (-1.36, -.31, .55), plain('w2', '#f0ede2', .5), .002, .26); text('NO STEP. NO REALLY', .04, (-.72, -.83, -.05), plain('w3', '#f0ede2', .5), .002, .3)
    solid('star', slab([(-.0 + .1 * k * math.cos(q) + -.9, .02 + .1 * k * math.sin(q)) for i in range(10) for k, q in ((1 if i % 2 == 0 else .42, math.pi / 2 + i * math.pi / 5),)], .02, .004, y=-.465), (-1.02, -.5, -.1), (-.78, -.44, .14), plain('w4', '#f0ede2', .5), .004)
    solid('missile', join(rod((-.52, -.68, -.24), (.42, -.68, -.24), .055), rod((.42, -.68, -.24), (.6, -.68, -.24), .055, .008), *[turn(box((-.46, -.68, -.24), (.07, .008, .13), .004), a, axis=0, about=(0, -.68, -.24)) for a in (.8, 2.36)]), (-.6, -.84, -.4), (.64, -.52, -.08), plain('white', '#e8e6dd', .4), .005); solid('band', rod((.2, -.68, -.24), (.27, -.68, -.24), .058), (.1, -.76, -.32), (.36, -.6, -.16), plain('orange', '#e2521a', .4), .004)
    seat_and_wheel(sx, sy, '#3c4230', wide=.28); layers('jet', 4.6, 3.2, -.2, [(*W, .49), (*F, .49)], {'fins': [({'fins'}, None), ({'text'}, lambda x, y, z: z > .4)], 'missile': [({'missile', 'band'}, None)], 'nozzle': [({'nozzle'}, None)]})
    tyres('jet', .44, .12, alloy('#8e969e', 9, 0, '#e2521a'), 24, .7)

def monster():
    """Crushing Debt. Parks on top of the problem."""
    studio_car(); W, F, sx, sy = (-1.26, -.86), (1.28, -.86), -.18, .2; green = gloss('green', '#3aa012', .25, .5, 1, '#0c3d10'); purple = plain('purple', '#5b1a9a', .35, .1)
    top = smooth_outline([(1.72, .0), (1.72, .3), (1.6, .4), (.85, .47), (.5, .5, 1), (-.62, .5, 1), (-.66, .56), (-1.66, .56, 1), (-1.74, .5), (-1.74, .02), (-1.6, -.1, 1), (1.6, -.12, 1)])
    c = Coach(top, (W[0], -.62), (F[0], -.62), half=.6, shoulder=.2, high=.7, top=.06, low=.05, nose=.12, tail=.03, r=.06, flares=((.6, .06), (.6, .06)), crown=.03, reach=1.9)
    c.cuts += [box((sx + .12, 0, sy + .42), (.46, .47, .45), .06), box((-1.17, 0, .5), (.46, .5, .3), .03)]; c.seam([(-.6, .6), (-.6, .02), (.42, .02), (.5, .24), (.5, .6)]); c.lid(.66, 1.62, .08)
    spikes = [(x, .02 + .08 * (i % 2), .85 + .3 * (i % 2), .07) for i, x in enumerate((1.6, 1.35, 1.1, .85))]; f1 = flames([(1.9, .5), (1.45, .42), (1.4, -.2), (1.9, -.2)], [(1.5, .3, 1.5, .07), (1.5, .14, 2.3, .08), (1.5, -.02, 1.6, .06)]); c.paint(f1, purple); c.build(green, .52)
    solid('cage', join(*[path([(-.58, y, .5), (-.5, y, 1.42), (.18, y, 1.42), (.52, y, .52)], .034) for y in (-.5, .5)], *[rod((x, -.5, 1.42), (x, .5, 1.42), .034) for x in (-.5, .18)], *[rod((-.5, y, 1.36), (-1.55, y, .56), .03) for y in (-.5, .5)]), (-1.65, -.56, .44), (.6, .56, 1.48), Mat('cage', '#c9ced4', .2, 1).m, .007)
    solid('lights', join(*[cut(ball((.24, y, 1.5), (.07, .075, .075)), box((.33, y, 1.5), (.05, .2, .2), .01)) for y in (-.4, -.14, .14, .4)]), (.14, -.5, 1.4), (.32, .5, 1.6), chrome(), .005); solid('bulbs', join(*[disc((.285, y, 1.5), .062, .008, .004, 0) for y in (-.4, -.14, .14, .4)]), (.26, -.5, 1.42), (.31, .5, 1.58), glow('#fff2cf', 2.4), .005)
    # Everything between the body and the ground that a normal car hides.
    metal = steel('#7d828a'); solid('axles', join(*[rod((x, -.62, W[1]), (x, .62, W[1]), .075) for x in (W[0], F[0])], *[ball((x, 0, W[1]), (.2, .17, .2)) for x in (W[0], F[0])], *[path([(x * .15, y, -.3), (x, y * 1.05, W[1] + .06)], .035) for x in (W[0], F[0]) for y in (-.42, .42)]), (-1.5, -.7, -1.08), (1.52, .7, -.2), metal, .01)
    coil = lambda x, y: path([(x + .085 * math.cos(q), y + .085 * math.sin(q), -.72 + .62 * q / 44) for q in np.linspace(0, 44, 100)], .017)
    solid('coils', join(*[coil(x + d, -.5) for x in (W[0], F[0]) for d in (-.17, .17)]), (-1.6, -.62, -.8), (1.62, -.38, -.02), plain('yellow', '#f0b414', .35), .0075); solid('dampers', join(*[rod((x + d, -.5, -.8), (x + d, -.5, .02), .035) for x in (W[0], F[0]) for d in (-.17, .17)]), (-1.55, -.56, -.88), (1.6, -.44, .08), chrome(), .007)
    solid('rails', join(*[rod((-1.6, y, -.2), (1.6, y, -.2), .055) for y in (-.36, .36)], box((0, 0, -.3), (.42, .28, .13), .04)), (-1.7, -.44, -.46), (1.7, .44, -.1), purple, .01)
    # Teeth, lamps, stacks, engine, and what is left of a small hatchback on the bumper.
    solid('mouth', box((1.7, 0, .16), (.05, .42, .1), .02), (1.62, -.46, .03), (1.78, .46, .29), matt('#0a0a0b'), .007); solid('teeth', join(*[slab([(1.74, .26 - .19 * k), (1.8, .16), (1.7, .16)], .001, .0005) if False else rod((1.75, y, .26 if k else .06), (1.78, y, .17 if k else .15), .042, .004) for y in np.linspace(-.36, .36, 8) for k in (0, 1)]), (1.68, -.44, .0), (1.86, .44, .32), plain('tooth', '#f2eee2', .35), .005)
    y = c.y(1.5, .28); solid('eye', ball((1.52, y, .29), (.14, .04, .06)), (1.36, y - .06, .2), (1.68, y + .06, .38), glow('#ffcf30', 1.6), .004); solid('brow', turn(box((1.5, y - .02, .355), (.17, .03, .02), .01), -.25, about=(1.5, y, .355)), (1.3, y - .08, .26), (1.72, y + .06, .45), matt(), .005)
    solid('bumper', join(rod((1.84, -.56, -.06), (1.84, .56, -.06), .065), *[path([(1.55, y, -.18), (1.84, y, -.06)], .045) for y in (-.35, .35)]), (1.5, -.66, -.24), (1.95, .66, .04), chrome(), .007)
    solid('stacks', join(*[cut(path([(-.72, y, .3), (-.72, y, 1.35), (-.8, y, 1.52)], .058), rod((-.77, y, 1.42), (-.86, y, 1.62), .045)) for y in (-.52, .52)]), (-.95, -.62, .3), (-.62, .62, 1.6), chrome(), .006)
    solid('v8', join(box((1.12, 0, .53), (.24, .2, .12), .03), *[ball((1.0 + k * .13, y, .68), (.05, .06, .06)) for k in range(3) for y in (-.1, .1)]), (.84, -.24, .4), (1.4, .24, .78), Mat('v8', '#c9ced4', .25, 1).m, .006); solid('filter', disc((1.12, 0, .76), .17, .045, .02, 2), (.9, -.2, .68), (1.32, .2, .84), Mat('filter', '#c4202a', .3, .3, Coat_Weight=1).m, .005)
    solid('safe', cut(box((-1.18, -.05, .72), (.3, .3, .28), .03), box((-1.18, -.36, .72), (.24, .02, .22), .02)), (-1.52, -.4, .4), (-.84, .3, 1.04), plain('safe', '#3f464f', .4, .6), .006); solid('dial', join(ring((-1.18, -.36, .72), .07, .014), *[rod((-1.18 - .1 * math.cos(q), -.37, .72 - .1 * math.sin(q)), (-1.18 + .1 * math.cos(q), -.37, .72 + .1 * math.sin(q)), .01) for q in (.2, 1.77)]), (-1.32, -.42, .58), (-1.04, -.32, .86), chrome(), .004)
    text('OVERDRAWN', .16, (-.1, c.y(-.1, .2, .008), .2), plain('w', '#f4f1e6', .5), .003, .86); seat_and_wheel(sx, sy, '#2a1140')
    layers('monster', 4.6, 4.0, -.2, (), {'stacks': [({'stacks'}, None)], 'front': [({'bumper'}, None)], 'lights': [({'lights', 'bulbs'}, None)]})
    tyres('monster', .82, .24, chrome_rim(6, '#7a2ec4', '#f0b414'), 20, .52, .06)

def armoured():
    """Bank Job. Technically a withdrawal."""
    studio_car(); W, F, sx, sy = (-1.16, -.5), (1.2, -.5), .0, .1; plate_ = plain('plate_', '#4a5058', .42, .75, .35, 5); edge = plain('edge', '#6d747d', .35, .9); hazard = [plain('yellow', '#e8b20c', .5), matt('#141416')]
    # Folded steel, no curves: the outline is a polygon and the sides lean in.
    pts = [(1.86, -.12), (1.74, .16), (.96, .32), (.6, .36), (.52, .3), (-.56, .3), (-.62, .74), (-1.66, .74), (-1.8, .5), (-1.8, -.2), (-1.62, -.42), (1.62, -.42)]; g = poly2(pts); wide = lambda z: .62 - .16 * np.clip((z - .1) / .7, 0, 1) - .1 * np.clip((-.1 - z) / .4, 0, 1)
    def shell_(x, y, z): return np.maximum(g(x, z), (np.abs(y) - wide(z)) * .96) - .004
    line = lambda a, b: rod((a[0], 0, a[1]), (b[0], 0, b[1]), .012); lines = [((-.62, -.42), (-.62, .8)), ((.56, -.42), (.56, .4)), ((-1.8, .1), (1.8, .1)), ((-1.14, .1), (-1.14, .8))]
    def groove(a, b):
        a, b = np.array(a), np.array(b); d = b - a
        def f(x, y, z): t = np.clip(((x - a[0]) * d[0] + (z - a[1]) * d[1]) / (d @ d), 0, 1); return np.maximum(length(x - a[0] - d[0] * t, z - a[1] - d[1] * t) - .011, -(shell_(x, y, z) + .018))
        return f
    arch = [lambda x, y, z, c=c: np.maximum(np.maximum(np.abs(x - c[0]) + .45 * np.abs(z - c[1]) - .62, np.maximum(np.abs(x - c[0]) - .55, z - c[1] - .56)), .26 - np.abs(y)) for c in (W, F)]
    stripes = lambda x, y, z: np.where((z < -.24) & (np.abs(y) > .3) & (np.abs(x) < .56), 1 + (((x + z) / .13) % 1 > .5).astype(int), 0)
    solid('body', cut(shell_, box((sx - .02, 0, sy + .46), (.5, .42, .56), .03), *arch, *[groove(*l) for l in lines]), (-1.86, -.66, -.48), (1.92, .66, .8), [plate_, *hazard], .0065, stripes)
    side = lambda x, z: -float(wide(np.float64(z)))
    solid('rivets', join(*[ball((x, side(x, z) - .002, z), (.018, .014, .018)) for x, z in [(x, z) for x in np.arange(-1.7, 1.7, .17) for z in (.045, .15)] + [(-.68, z) for z in (.3, .45, .6)] + [(-1.2, z) for z in (.3, .45, .6)] if g(np.float64(x), np.float64(z)) < -.03 and all(math.hypot(x - c[0], z - c[1]) > .7 for c in (W, F))]), (-1.8, -.68, 0), (1.8, -.4, .66), edge, .0045)
    solid('slit', join(*[box((x, side(x, .5) - .004, .53), (l, .02, .055), .015) for x, l in ((-.88, .17), (-1.42, .17))]), (-1.7, -.6, .4), (-.6, -.4, .64), glow('#7fd2ff', .35), .005); solid('frames', join(*[cut(box((x, side(x, .5) - .006, .53), (l + .035, .022, .085), .015), box((x, side(x, .5) - .02, .53), (l, .06, .055), .012)) for x, l in ((-.88, .17), (-1.42, .17))]), (-1.7, -.62, .4), (-.6, -.38, .66), edge, .005)
    # Ram, lamps in cages, screen with bars, wheel spikes, side steps.
    solid('ram', join(slab([(1.78, -.34), (2.06, -.26), (1.94, .1), (1.8, .16)], .5, .02), *[box((1.95, y, -.06), (.1, .02, .17), .008) for y in (-.42, -.21, 0, .21, .42)]), (1.72, -.56, -.4), (2.1, .56, .22), edge, .0065)
    lamp(1.62, .12, .075, -.54); solid('cagework', join(*[path([(1.54, -.56, .12 + d), (1.64, -.66, .12 + d), (1.74, -.56, .12 + d)], .009) for d in (-.045, 0, .045)]), (1.5, -.7, .04), (1.78, -.5, .2), edge, .004)
    a, b = (.6, .36), (.34, .78); mid = ((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2); solid('pane', turn(box(mid, (.012, .4, .24), .004), .554, about=mid), (.2, -.46, .3), (.72, .46, .84), tinted_glass(.35), .005); solid('bars', join(*[rod((a[0] + .02, y, a[1]), (b[0] + .02, y, b[1]), .014) for y in (-.42, -.21, 0, .21, .42)], rod((b[0] + .01, -.43, b[1]), (b[0] + .01, .43, b[1]), .02)), (.25, -.48, .3), (.7, .48, .86), edge, .005)
    solid('turret', join(disc((-1.14, 0, .78), .27, .06, .02, 2), box((-1.14, 0, .88), (.16, .14, .08), .03)), (-1.45, -.3, .7), (-.84, .3, 1.0), plate_, .006); solid('hose', cut(rod((-1.0, 0, .9), (-.42, 0, .98), .035, .05), rod((-.6, 0, .955), (-.3, 0, 1.0), .03, .038)), (-1.05, -.08, .82), (-.36, .08, 1.06), steel(), .004)
    # The gold, badly hidden, and a bag with a symbol on it.
    bars_ = [(-1.72 + .0, 0)]; solid('gold', join(*[turn(box((-1.4 + (k % 3) * .19 - (k // 3) * .0, -.42 + .0 * k, .795 + (k // 3) * .075), (.085, .1, .034), .012), 0) for k in range(5)]), (-1.6, -.56, .74), (-.86, -.28, .92), Mat('gold', '#ffb51e', .2, 1).m, .005)
    solid('bag', melt(.04, ball((-.86, -.32, .9), (.17, .15, .17)), rod((-.86, -.32, 1.02), (-.83, -.32, 1.13), .04, .075)), (-1.08, -.5, .7), (-.62, -.12, 1.18), plain('sack', '#b99b67', .95, 0, .35, 30), .006); text('$', .2, (-.86, -.478, .89), plain('ink', '#1d1a16', .7), .002)
    solid('beacon', cut(disc((.0, 0, 0), .001, .001, .0005), ball((9, 9, 9), .1)) if False else ball((-1.66, -.3, .79), (.06, .06, .08)), (-1.76, -.4, .7), (-1.56, -.2, .9), glow('#ff8a1e', 1.4), .004)
    solid('tail', join(*[box((-1.8, -.5, z), (.02, .07, .045), .01) for z in (.34, .22)]), (-1.86, -.6, .14), (-1.74, -.4, .42), glow('#c40d0a', .8), .004); solid('sill', box((0, -.6, -.42), (.5, .05, .03), .01), (-.6, -.7, -.5), (.6, -.5, -.36), edge, .006); pipes(-1.3, -.36, (-.5, -.38), .05, -1.98)
    text('NOT A BANK', .15, (-1.14, side(0, .24) - .012, .24), plain('w', '#e9e6da', .55), .002, .86); seat_and_wheel(sx, sy, '#23262a')
    layers('armoured', 4.6, 3.2, -.2, (), {'ram': [({'ram'}, None)], 'turret': [({'turret', 'hose'}, None)], 'gold': [({'gold', 'bag'}, None), ({'text'}, lambda x, y, z: z > .7)]})
    tyres('armoured', .54, .17, steel_rim('#5b626b', 6, '#e8b20c'), 16, .58, .035)

def rocket():
    """Space Invoice. One small step, itemised."""
    studio_car(); W, F, sx, sy = (-1.18, -.5), (1.18, -.5), -.3, .06; white = Mat('enamel', '#e9e7e0', .22, 0, Coat_Weight=1).m; black = Mat('black', '#15161a', .3, 0, Coat_Weight=1).m; red = Mat('red', '#c8231a', .25, 0, Coat_Weight=1).m
    r = lambda x: np.interp(x, (-1.55, -1.4, .7, 1.1, 1.5, 1.85, 2.05, 2.12), (.3, .37, .39, .36, .27, .14, .04, .01)); hull = lambda x, y, z: (length(y, z - .02) - r(x)) * .85 + 9 * (np.abs(x - .285) > 1.835) * (np.abs(x - .285) - 1.835)
    check = lambda x, y, z: np.where(x > 1.26, 2, np.where((x > .74) & (x < 1.02) & ((np.floor(np.arctan2(y, z - .02) / .392) + np.floor((x - .74) / .14)) % 2 > 0), 1, np.where((x < -1.12) & (np.floor(np.arctan2(y, z - .02) / .785) % 2 > 0), 1, 0)))
    seams = [lambda x, y, z, at=at: np.maximum(np.abs(x - at) - .006, -(hull(x, y, z) + .014)) for at in (-1.12, -.72, .3, .74, 1.02, 1.26)]
    solid('body', cut(hull, box((sx + .12, 0, sy + .44), (.48, .3, .48), .1), *seams), (-1.6, -.44, -.42), (2.15, .44, .46), [white, black, red], .006, check)
    solid('coaming', cut(melt(.02, box((sx + .12, 0, .3), (.55, .36, .08), .07)), box((sx + .12, 0, .3), (.475, .29, .3), .09)), (-.8, -.42, .18), (.44, .42, .42), black, .006)
    # Engine bell, boosters, fins.
    bell = lambda x: np.interp(x, (-2.02, -1.85, -1.68, -1.52), (.33, .27, .19, .13)); solid('bell', lambda x, y, z: np.maximum(np.abs(length(y, z - .02) - bell(x)) - .016, np.abs(x + 1.77) - .25), (-2.05, -.36, -.34), (-1.5, .36, .4), Mat('bell', '#8a6a50', .28, 1).m, .006); solid('hoops', join(*[ring((x, 0, .02), float(bell(x)) + .015, .012, axis=0) for x in (-1.98, -1.86, -1.74, -1.62)]), (-2.04, -.38, -.36), (-1.56, .38, .42), steel(), .005); solid('hot', ball((-1.66, 0, .02), (.1, .16, .16)), (-1.8, -.18, -.16), (-1.54, .18, .2), glow('#7fc4ff', 3), .006)
    for y, side_ in ((-.52, 1), (.52, 0)):
        solid('booster', join(rod((-1.25, y, -.12), (.32, y, -.12), .15), rod((.32, y, -.12), (.62, y, -.12), .15, .02)), (-1.45, y - .18, -.3), (.68, y + .18, .06), [white, red, black], .006, lambda x, y_, z: np.where(x > .3, 1, np.where((x > -.98) & (x < -.86), 2, 0))); solid('jets', cut(rod((-1.4, y, -.12), (-1.62, y, -.12), .08, .14), rod((-1.48, y, -.12), (-1.7, y, -.12), .08, .125)), (-1.66, y - .17, -.28), (-1.35, y + .17, .06), Mat('bell2', '#8a6a50', .28, 1).m, .005); solid('hot', ball((-1.52, y, -.12), (.05, .08, .08)), (-1.6, y - .1, -.22), (-1.44, y + .1, -.02), glow('#ff9a3c', 3), .005)
    solid('fin', slab(smooth_outline([(-.86, .3, 1), (-1.28, .72), (-1.72, 1.06, 1), (-1.86, .98, 1), (-1.62, .56), (-1.52, .2, 1)]), .03, .016), (-1.92, -.06, .16), (-.8, .06, 1.1), red, .006); solid('fin2', join(*[turn(slab(smooth_outline([(-.86, .3, 1), (-1.28, .62), (-1.6, .86, 1), (-1.72, .8, 1), (-1.58, .5), (-1.52, .2, 1)]), .025, .014), s_ * 1.15, axis=0, about=(0, 0, .02)) for s_ in (-1, 1)]), (-1.8, -.86, .0), (-.8, .86, .6), red, .007)
    # Portholes, struts to the wheels, a dish, an astronaut's lunch, the bill.
    solid('port', join(*[ring((x, -.375, .08), .075, .018) for x in (.46, 1.13)]), (.34, -.44, -.04), (1.26, -.3, .2), chrome(), .0045); solid('window', join(*[ball((x, -.36, .08), (.068, .03, .068)) for x in (.46, 1.13)]), (.36, -.42, -.02), (1.22, -.3, .18), glow('#8fdcff', .7), .004)
    solid('struts', join(*[rod((x + d, y * .3, -.18), (x, y * .66, -.5), .032) for x in (W[0], F[0]) for d in (-.2, .2) for y in (-1, 1)], *[rod((x, -.62, -.5), (x, .62, -.5), .045) for x in (W[0], F[0])]), (-1.45, -.72, -.58), (1.45, .72, -.1), steel(), .007)
    solid('dish', join(lambda x, y, z: np.maximum(np.abs(length(x + .8, y, z - .92) - .24) - .009, (z - .84) * .75 + (x + .8) * -.66), rod((-.9, 0, .34), (-.86, 0, .7), .02), rod((-.86, 0, .7), (-.7, 0, .98), .009), ball((-.7, 0, .98), .022)), (-1.12, -.27, .3), (-.52, .27, 1.04), Mat('dish', '#d5d8dc', .3, .8).m, .005)
    a, b = (.44, .32), (.26, .64); mid = ((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2); solid('pane', lambda x, y, z: np.maximum(np.maximum(np.abs(length((x - .16) / .95, y / 1.0, z - .28) - .34) - .008, .3 - x + .0 * z), .3 - z), (.2, -.38, .26), (.54, .38, .66), glass(), .005)
    solid('paper', join(*[box((-.05 + .02 * math.sin(k), -.402 - .004 * (k % 2), .06 - k * .05), (.12, .004, .026), .002) for k in range(5)]), (-.22, -.43, -.2), (.12, -.38, .1), plain('paper', '#f7f3e4', .9), .004); text('ONE SMALL FEE', .1, (-.56, -.405, .1), plain('ink', '#c8231a', .5), .002, .62); text('INVOICE 1969', .04, (-.05, -.415, .06), plain('ink2', '#15161a', .5), .002, .2)
    seat_and_wheel(sx, sy, '#3a3f47', wide=.27); layers('rocket', 4.6, 3.2, -.2, (), {'fin': [({'fin'}, None)], 'dish': [({'dish'}, None)], 'booster': [({'booster', 'jets', 'hot'}, lambda x, y, z: (y < -.2) & (z < .1) & (x < .7))]})
    tyres('rocket', .5, .16, alloy('#d5d8dc', 8, .1, '#c8231a'), 30, .68, .02)

def golden():
    """Golden Parachute. The company did not survive. This did."""
    studio_car(); W, F, sx, sy = (-1.22, -.42), (1.26, -.42), .06, -.12; gold = Mat('gold', '#f2a61a', .17, 1, Coat_Weight=.6).m; dark = plain('carbon', '#141416', .32, .4)
    gm = Mat('goldpaint', '#f4a913', .2, .92, Coat_Weight=.7, Coat_Roughness=.03); up = gm.node('MapRange', Value=gm.node('SeparateXYZ', 2, Vector=gm.node('NewGeometry', 'Normal')), From_Min=.35, From_Max=.95, To_Min=.2, To_Max=.5); gm.set(Roughness=up); paint_ = gm.m
    top = smooth_outline([(2.06, -.36), (2.02, -.2), (1.8, -.03), (1.42, .12), (1.06, .14), (.72, .12), (.52, .16), (.0, .15), (-.34, .3), (-.6, .42), (-.95, .38), (-1.45, .24), (-1.86, .18), (-1.98, .08), (-1.92, -.2), (-1.78, -.46), (-1.5, -.52, 1), (1.7, -.52, 1), (1.98, -.46)])
    c = Coach(top, W, F, half=.66, shoulder=-.02, high=.45, top=.14, low=.1, nose=.18, tail=.1, r=.07, flares=((.56, .06), (.55, .06)), soft=.13, crown=.05, creases=((.0, .015, .04),), reach=2.15)
    c.cuts.append(box((sx + .1, 0, sy + .46), (.5, .44, .52), .1)); c.cuts.append(lambda x, y, z: np.maximum(np.maximum(-.9 - x, x + .32), np.maximum(np.abs(z - .06 + (x + .6) * .12) - .1, .46 - np.abs(y))))
    c.paint(smooth_outline([(1.0, -.14), (.62, -.02), (.0, -.06), (-.36, -.12), (-.3, -.3), (.7, -.32)]), dark, .05); c.paint(lambda x, z: z + .43, dark, 0, 0); c.paint([(2.2, -.22), (1.86, -.26), (1.8, -.36), (2.2, -.38)], dark, .04, 0); c.paint([(-2.2, .08), (-1.84, .09), (-1.8, -.2), (-2.2, -.24)], dark, .035, 0)
    c.seam([(.66, .3), (.6, -.05), (.36, -.38), (-.3, -.38), (-.26, .05), (-.2, .4)]); c.lid(.8, 1.74, .16); c.build(paint_)
    solid('slot', box((-.6, -.5, .06), (.3, .06, .1), .03), (-.95, -.58, -.06), (-.25, -.42, .2), matt('#0a0a0b'), .008)
    y = lambda x, z, out=0.0: c.y(x, z, out)
    solid('eyes', join(*[path([(x, y(x, z, .002), z) for x, z in ((1.42 + d, .02 - d * .1), (1.62 + d * .8, -.02 - d * .1), (1.84, -.1 - d * .2))], .014) for d in (0, .08)]), (1.35, -.72, -.2), (1.92, -.3, .1), glow('#eaf3ff', 3.4), .004)
    solid('tail', path([(-1.99 + .0, yy, .11) for yy in np.linspace(-.56, .5, 8)], .02), (-2.05, -.62, .06), (-1.92, .56, .16), glow('#e01208', 1.6), .005); solid('tails', path([(x, y(x, .13, .003), .13) for x in (-1.72, -1.84, -1.95)], .015), (-2.02, -.72, .08), (-1.68, -.4, .18), glow('#e01208', 1.6), .004)
    # A fin, a wing on swan necks, a splitter, a diffuser, four pipes, and jewels where the bolts should be.
    solid('spine', slab(smooth_outline([(-.5, .4, 1), (-.9, .58), (-1.6, .66, 1), (-1.72, .6, 1), (-1.6, .2, 1)]), .018, .01), (-1.76, -.04, .16), (-.45, .04, .7), paint_, .005)
    foil = slab(smooth_outline([(-1.52, .72), (-1.72, .765), (-2.02, .8), (-2.12, .82, 1), (-2.02, .76), (-1.72, .715)]), .7, .012); solid('foil', join(foil, *[slab(smooth_outline([(-1.46, .6), (-1.5, .84), (-2.14, .9), (-2.16, .62)]), .012, .006, y=s_ * .7) for s_ in (-1, 1)]), (-2.2, -.74, .56), (-1.42, .74, .94), [dark, paint_], .006, lambda x, y_, z: (np.abs(y_) > .68).astype(int)); solid('necks', join(*[path([(-1.62, s_ * .3, .22), (-1.5, s_ * .3, .6), (-1.6, s_ * .3, .8), (-1.76, s_ * .3, .77)], .02) for s_ in (-1, 1)]), (-1.82, -.34, .2), (-1.44, .34, .85), dark, .005)
    solid('split', slab([(2.16, -.5), (2.1, -.47), (1.7, -.48), (1.7, -.52), (2.14, -.525)], .6, .008), (1.65, -.64, -.55), (2.2, .64, -.44), dark, .006); solid('blade', box((.02, -.68, -.49), (.68, .05, .02), .006), (-.7, -.76, -.53), (.74, -.6, -.45), dark, .006); solid('diff', join(*[box((-1.92, yy, -.4), (.14, .008, .1), .004) for yy in np.linspace(-.5, .5, 7)]), (-2.1, -.54, -.52), (-1.74, .54, -.28), dark, .006)
    solid('pipes', join(*[cut(rod((-1.7, yy, -.12), (-2.06, yy, -.1), .055), rod((-1.8, yy, -.115), (-2.2, yy, -.095), .043)) for yy in (-.36, -.23, .23, .36)]), (-2.1, -.44, -.2), (-1.65, .44, -.02), Mat('ti', '#8c7fc0', .2, 1).m, .005)
    solid('gems', join(*[ball((x, y(x, z, .004), z), (.02, .016, .02)) for x, z in ((.72, .03), (.86, .03), (1.0, .02), (-1.5, .02), (-1.64, .02))]), (-1.7, -.74, -.02), (1.06, -.5, .08), glow('#e8203a', .5), .003)
    a, b = (.7, .14), (.4, .44); mid = ((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2); solid('pane', turn(box(mid, (.006, .42, .2), .003), .78, about=mid), (.3, -.46, .1), (.8, .46, .5), tinted_glass(.35), .0045); solid('rail', join(rod((b[0], -.42, b[1]), (b[0], .42, b[1]), .013), *[rod((a[0], s_ * .43, a[1]), (b[0], s_ * .42, b[1]), .013) for s_ in (-1, 1)]), (.34, -.46, .1), (.76, .46, .48), gold, .004)
    solid('mirror', melt(.012, rod((.56, -.5, .14), (.52, -.7, .24), .012), ball((.5, -.72, .27), (.09, .035, .045))), (.36, -.8, .1), (.66, -.44, .34), paint_, .005)
    # The parachute, half out of its pack.
    solid('silk', bumpy(melt(.05, ball((-1.12, -.1, .47), (.24, .26, .12)), ball((-1.3, -.2, .5), (.16, .16, .1)), ball((-.95, .1, .5), (.14, .16, .09))), .07, .012), (-1.52, -.42, .32), (-.72, .32, .66), plain('silk', '#f3efe2', .7, 0, .15, 6), .006); solid('cords', join(*[path([(-1.4, yy, .46), (-1.62, yy * 1.2, .36), (-1.8, yy, .26)], .008) for yy in (-.3, -.2, -.1)]), (-1.85, -.4, .2), (-1.35, -.05, .5), plain('cord', '#c23a2a', .8), .004)
    text('BONUS', .13, (-1.42, y(-1.42, .12, .01) + .02, .1), plain('ink', '#141416', .4), .002, .32) if False else None; text('1,000,000', .1, (.3, y(.3, -.2, -.035), -.2), Mat('num', '#f2a61a', .25, 1).m, .002, .5); seat_and_wheel(sx, sy, '#7d1016', wide=.38)
    layers('golden', 4.6, 3.2, -.2, [(*W, .475), (*F, .475)], {'wing': [({'foil', 'necks'}, None)], 'front': [({'body', 'split'}, lambda x, y, z: (x > 1.72) & (z < -.16))], 'silk': [({'silk', 'cords'}, None)]})
    tyres('golden', .42, .13, alloy('#f2a61a', 7, .14, '#141416'), 30, .8, .006)

ALL = ('hotrod', 'jet', 'monster', 'armoured', 'rocket', 'golden')
if __name__ == '__main__':
    for n in sys.argv[1:] or ALL: globals()[n]()
