"""The drivers: torso, head (calm and panicking), hats and limbs, each centred on its physics body.
Skin, hair and shirt are made pale, with a mask picture beside each, so the game can tint them (src/render/driverLook.ts)."""
from kit import *

FINE = 460 if BIG else DENSITY  # The garage shows the driver close up.
def snap(name, w, h, mask=True):
    shoot(name, w, h, density=FINE, samples=128)
    if mask: shoot_mask(name, w, h, FINE)

def skin(): 
    m = Mat('skin', '#f3cdb0', .45, 0, Subsurface_Weight=.25, Subsurface_Radius=(.03, .012, .006), Subsurface_Scale=.5)
    n = m.noise(9, 5); m.set(Base_Color=m.mix(m.ramp(n, (.4, 0.0), (.7, .6)), '#f6d2b6', '#dda088')); return m.bump(m.noise(90, 3), .12, .003).m
def cloth(name, colour, plaid=None):
    m = Mat(name, colour, .92, 0, Sheen_Weight=.3); base = colour
    if plaid:
        x, z = m.axis(0), m.axis(2)
        band = lambda v, k: m.math('GREATER_THAN', m.math('SINE', m.math('MULTIPLY', v, 6.2832 / k)), .25)
        thin = lambda v, k: m.math('GREATER_THAN', m.math('SINE', m.math('MULTIPLY_ADD', v, 6.2832 / k, 1.2)), .94)
        base = m.mix(m.math('MULTIPLY', m.math('ADD', band(x, .085), band(z, .085)), .5), colour, plaid); base = m.mix(m.math('MULTIPLY', m.math('MAXIMUM', thin(x, .085), thin(z, .085)), .6), base, '#d8c9a0')
    m.set(Base_Color=m.mix(m.ramp(m.noise(12, 6), (.35, 0.0), (.8, .5)), base, '#1c1512')); return m.bump(m.noise(160, 2), .3, .002).m
RED, DARK = '#e9e5dd', '#6f6a66'  # Pale: the player picks the colour.
HAIR = '#ddd2c2'

def torso(girl=False):
    reset()
    b = melt(.05, ball((-.01, 0, .1), (.155, .22, .17)), ball((.03, 0, -.1), (.165, .2, .16)), box((0, 0, -.2), (.13, .18, .08), .07), rod((0, -.18, .19), (0, .18, .19), .075))
    if girl: b = melt(.05, ball((0, 0, .1), (.14, .19, .16)), ball((0, 0, -.06), (.13, .165, .16)), box((0, 0, -.2), (.13, .165, .08), .07), rod((0, -.155, .19), (0, .155, .19), .065))
    folds = lambda x, y, z: bumpy(b, .06, .006, 4)(x, y, z) + .004 * np.sin((z * 1.3 + x * .8 + y) * 60) * np.clip(.1 - z, 0, .3) * 3
    solid('shirt', folds, (-.25, -.35, -.32), (.26, .35, .32), cloth('cloth', RED, DARK), .006)
    if girl:  # Dungarees: a bib, two straps and brass buttons.
        denim = cloth('denim', '#33466b'); over = lambda x, y, z: np.maximum(folds(x, y, z) - .012, np.minimum(np.maximum(z + .03 - np.clip(x, 0, .1) * .9, -1), np.maximum(np.abs(np.abs(y) - .1) - .026, z - .3)))
        solid('bib', over, (-.25, -.3, -.32), (.26, .3, .32), denim, .005); solid('button', join(*[ball((.135, s_ * .1, .06), .02) for s_ in (-1, 1)]), (.1, -.14, .02), (.18, .14, .1), steel('#b08a3c'), .004)
    strap = lambda x, y, z: np.maximum(np.maximum(folds(x, y, z) - .008, -folds(x, y, z) - .02), np.abs(np.abs(y) - .1) - .024)
    if not girl: solid('braces', strap, (-.25, -.2, -.24), (.26, .2, .32), leather('#4a2d1a'), .005)
    solid('collar', ring((.01, 0, .265), .075, .024, axis=2), (-.12, -.12, .22), (.13, .12, .31), cloth('cloth', RED, DARK), .005)
    snap('girl-torso' if girl else 'torso', .64, .8)

def head(panic, girl=False):
    reset(); flesh = skin(); jaw = -.03 if panic else 0
    skull = melt(.05, ball((-.02, 0, .035), (.175, .145, .17)), ball((.05, 0, -.05), (.125, .115, .13)), ball((.075, 0, -.125 + jaw), (.085, .08, .06)))
    face = melt(.018, skull, ball((.165, 0, .045), (.03, .09, .02)), rod((.165, 0, .02), (.21, 0, -.03), .02, .034), *[ball((.185, s * .03, -.036), .02) for s in (-1, 1)], *[ball((.11, s * .085, -.035), (.05, .035, .038)) for s in (-1, 1)])
    if girl:  # Softer all round.
        skull = melt(.06, ball((-.02, 0, .035), (.172, .143, .168)), ball((.055, 0, -.045), (.112, .108, .12)), ball((.092, 0, -.125 + jaw), (.05, .055, .045)))
        face = melt(.02, skull, rod((.158, 0, .02), (.194, 0, -.03), .013, .02), *[ball((.115, s * .075, -.04), (.04, .035, .035)) for s in (-1, 1)], ball((.15, 0, -.092 + jaw / 2), (.022, .04, .018)))
    face = melt(.02, face, rod((-.03, 0, -.1), (-.045, 0, -.26), .064 if girl else .078))
    eyes = [(.137, s * .066, .02) for s in (-1, 1)]
    face = cut(face, *[ball(e, .034) for e in eyes], k=.012)
    if panic: face = cut(face, ball((.15, 0, -.125), (.07, .048, .04)), k=.012)
    solid('face', face, (-.24, -.2, -.3), (.27, .2, .24), flesh, .0045)
    ear = cut(ball((-.02, -.145, -.01), (.035, .02, .05)), ball((-.012, -.165, -.008), (.02, .014, .032)), k=.006)
    solid('ear', ear, (-.07, -.18, -.08), (.03, -.11, .06), flesh, .003)
    for e in eyes:
        solid('eye', ball(e, .036 if panic else .03), [v - .04 for v in e], [v + .04 for v in e], Mat('eyeball', '#efe9e0', .08, 0, Coat_Weight=1).m, .003)
        solid('iris', ball((e[0] + .024, e[1] - .008, e[2]), (.009, .011, .011)), [v - .045 for v in e], [v + .045 for v in e], Mat('iris', '#15100c', .05).m, .002)
        lid = both(shell(ball(e, .039 if panic else .034), .004), box((e[0], e[1], e[2] + (.042 if panic else .021)), (.05, .05, .02), .002)); solid('lid', lid, [v - .045 for v in e], [v + .045 for v in e], flesh, .0025)
    hair = Mat('hair', HAIR, .55); hair.bump(hair.node('TexWave', 1, Vector=hair.pos(), Scale=40, Distortion=3), .8, .006)
    if girl: girl_hair(hair.m, skull, eyes, panic)
    else:
        brow = [rod((.165, s * .03, .075 if panic else .058), (.135, s * .1, .085 if panic else .055), .011) for s in (-1, 1)]
        stache = melt(.015, *[f for s in (-1, 1) for f in (rod((.2, s * .008, -.068), (.165, s * .075, -.082), .024, .017), rod((.165, s * .075, -.082), (.125, s * .115, -.055), .017, .004))])
        solid('hair', join(bumpy(stache, .02, .003), *brow), (.08, -.14, -.12), (.26, .14, .12), hair.m, .0035)
        # Hair at the back and one brave tuft: visible once the helmet leaves.
        fringe = bumpy(lambda x, y, z: np.maximum(np.maximum(skull(x, y, z) - .014, x - .01), np.abs(z + .03) - .07), .025, .006)
        solid('fringe', fringe, (-.24, -.18, -.12), (.03, .18, .06), hair.m, .004)
        solid('tuft', join(*[rod((-.03 + i * .012, 0, .19), (-.09 + i * .035, (i % 3 - 1) * .02, .238 - abs(i - 2) * .006), .007, .002) for i in range(6)]), (-.15, -.05, .17), (.15, .05, .3), hair.m, .003)
    snap(('girl-' if girl else '') + ('head-panic' if panic else 'head'), .8, .8)

def girl_hair(hair, skull, eyes, panic):
    """A swept fringe and a ponytail, which stays on whatever the hat does."""
    lift = .02 if panic else 0; strands = lambda f: (lambda x, y, z: f(x, y, z) + .0035 * np.sin(np.arctan2(z - .02, x + .02) * 34 + y * 40))
    brow = [rod((.165, s * .035, .066 + lift), (.135, s * .1, .068 + lift), .007) for s in (-1, 1)]; solid('hair', join(*brow), (.08, -.14, .0), (.26, .14, .14), hair, .003)
    # Hair where the scalp is: back, top and down past the ear, leaving the face clear.
    edge = lambda x, y, z: np.maximum(np.minimum(x + .005 - np.clip(z - .05, 0, .2) * 1.15, np.maximum(.125 - z, x - .13)), -.17 - z)
    solid('hair', strands(lambda x, y, z: np.maximum(skull(x, y, z) - .017, edge(x, y, z))), (-.25, -.2, -.2), (.2, .2, .25), hair, .0035)
    lock = melt(.015, rod((.045, -.13, .08), (.035, -.145, -.04), .02, .016), rod((.035, -.145, -.04), (.05, -.135, -.13), .016, .004)); solid('hair', lock, (-.02, -.19, -.16), (.1, -.09, .13), hair, .003)
    tail = melt(.03, rod((-.18, 0, .0), (-.27, 0, -.01), .035, .055), rod((-.27, 0, -.01), (-.315, 0, -.14), .055, .05), rod((-.315, 0, -.14), (-.28, 0, -.29), .05, .008)); solid('hair', lambda x, y, z: tail(x, y, z) + .004 * np.sin(x * 170 + y * 120), (-.39, -.1, -.33), (-.14, .1, .08), hair, .0035)
    solid('tie', ring((-.205, 0, -.003), .036, .014, axis=0), (-.24, -.06, -.06), (-.17, .06, .06), plain('tie', '#d8a21c', .6), .003)
    lash = [path([(e[0] + .012, e[1] - .034, e[2] + .012 + lift), (e[0] + .036, e[1] - .012, e[2] + .024 + lift), (e[0] + .036, e[1] + .012, e[2] + .024 + lift)], .0045) for e in eyes]
    solid('lash', join(*lash), (.08, -.15, -.04), (.23, .15, .1), plain('lash', '#120d0b', .5), .0025)
    if not panic: solid('lips', melt(.008, *[rod((.168, 0, -.1), (.145, s * .045, -.094), .011, .004) for s in (-1, 1)]), (.1, -.08, -.13), (.2, .08, -.07), plain('lips', '#b4584f', .4), .003)
    solid('stud', ball((-.01, -.17, -.062), .011), (-.04, -.2, -.09), (.02, -.15, -.03), steel('#d8a838'), .003)

def helmet():
    reset(); dome = ball((-.02, 0, .05), (.215, .195, .2)); inner = ball((-.02, 0, .045), (.195, .178, .185))
    cap = lambda x, y, z: np.maximum(np.maximum(dome(x, y, z), -inner(x, y, z)), (.055 - .55 * np.clip(-x - .02, 0, .2)) - z)
    solid('dome', cap, (-.26, -.22, -.1), (.22, .22, .27), [paint('cream', '#e3d9c0', .25, .5, 0), paint('stripe', '#a3221a', .25, .5, 0)], .0045, lambda x, y, z: (np.abs(y + .01) < .05).astype(int))
    peak = lambda x, y, z: np.maximum(np.maximum(length((x - .13) / 1.15, y) - .15, np.abs(z - .068 + (x - .15) * .25) - .007), .14 - x)
    solid('peak', peak, (.1, -.18, .0), (.33, .18, .12), leather('#3c2113'), .004)
    band = lambda x, y, z: np.maximum(np.abs(dome(x, y, z)) - .008, np.abs(z - (.075 - .55 * np.clip(-x - .02, 0, .2))) - .012)
    solid('band', band, (-.26, -.23, -.1), (.22, .23, .12), leather('#3c2113'), .004)
    # Goggles pushed up out of the way, where they are no use at all.
    g = [ring((.15, s * .075, .14), .04, .012, axis=0) for s in (-1, 1)]
    solid('goggles', turn(join(*g, rod((.15, -.03, .14), (.15, .03, .14), .01)), -.35, about=(.15, 0, .14)), (.08, -.15, .06), (.24, .15, .22), steel('#a08045'), .004)
    solid('lens', turn(join(*[disc((.155, s * .075, .14), .04, .008, .003, 0) for s in (-1, 1)]), -.35, about=(.15, 0, .14)), (.1, -.15, .06), (.24, .15, .22), Mat('lens', '#3a2a14', .04, 0, Coat_Weight=1).m, .004)
    strap = lambda x, y, z: np.maximum(np.abs(dome(x, y, z) - .003) - .006, np.maximum(np.abs(z - .135) - .015, x - .15)); solid('strap', strap, (-.26, -.23, .1), (.17, .23, .17), rubber(), .004)
    snap('helmet', .8, .8, False)

TALL = 1.4
def hat(name): snap('hat-' + name, .8, TALL, False)
def beanie():
    reset(); dome = ball((-.025, 0, .06), (.208, .185, .195)); ribs = lambda x, y, z: dome(x, y, z) + .005 * np.cos(np.arctan2(y, x + .025) * 30)
    knit = lambda c: plain('knit', c, .95, 0, .3, 60)
    solid('dome', lambda x, y, z: np.maximum(ribs(x, y, z), .09 - .2 * np.clip(-x, 0, .3) - z), (-.27, -.23, .0), (.22, .23, .28), [knit('#1f6f73'), knit('#e8dcc0')], .004, lambda x, y, z: ((z > .15) & (z < .185)).astype(int))
    fold = lambda x, y, z: np.maximum(np.abs(dome(x, y, z) - .006 + .004 * np.cos(np.arctan2(y, x + .025) * 30)) - .015, np.abs(z - (.095 - .2 * np.clip(-x, 0, .3))) - .032)
    solid('fold', fold, (-.28, -.24, -.02), (.24, .24, .17), knit('#e0761c'), .004); solid('bobble', bumpy(ball((-.03, 0, .285), .062), .018, .014), (-.12, -.09, .2), (.06, .09, .38), knit('#e8dcc0'), .004); hat('beanie')
def cowboy():
    reset(); felt = plain('felt', '#8a5a33', .85, 0, .35, 18); crown = melt(.03, ball((-.02, 0, .16), (.18, .165, .16)), box((-.02, 0, .15), (.15, .14, .07), .07)); crown = cut(crown, ball((-.02, 0, .35), (.16, .045, .08)), k=.04)
    solid('crown', lambda x, y, z: np.maximum(crown(x, y, z), .085 - z), (-.24, -.21, .05), (.22, .21, .36), felt, .0045)
    curl = lambda x, y: .085 + 1.5 * np.clip(np.abs(y) - .12, 0, 1) ** 1.6 - .28 * np.clip(np.abs(x + .02) - .2, 0, 1)
    solid('brim', lambda x, y, z: np.maximum(length((x + .02) / 1.28, y) - .275, np.abs(z - curl(x, y)) - .009), (-.4, -.3, -.02), (.37, .3, .26), felt, .0045)
    solid('band', lambda x, y, z: np.maximum(np.abs(crown(x, y, z) - .004) - .006, np.abs(z - .118) - .017), (-.24, -.21, .08), (.22, .21, .16), leather('#2c190f'), .004); solid('buckle', box((-.02, -.185, .118), (.03, .012, .024), .006), (-.07, -.21, .08), (.03, -.16, .16), steel('#c9a040'), .003); hat('cowboy')
def cone():
    reset(); cone_ = lambda x, y, z: (length(x + .02, y) - (.195 - .36 * (z - .1))) * .94
    solid('cone', lambda x, y, z: np.maximum(np.maximum(cone_(x, y, z), .1 - z), z - .575), (-.25, -.25, .06), (.22, .22, .6), [plain('cone', '#dd4a12', .5, 0, .3), plain('band', '#e6e4dc', .3, 0, .3)], .005, lambda x, y, z: ((z > .25) & (z < .37)).astype(int))
    solid('base', box((-.02, 0, .095), (.245, .235, .018), .014), (-.3, -.27, .05), (.26, .27, .14), plain('base', '#c33f0f', .6, 0, .4), .005); hat('cone')
def crown():
    reset(); band = lambda x, y, z: np.maximum(np.abs(length((x + .02) / 1.06, y) - (.178 + .1 * (z - .1))) - .007, np.maximum(.09 - z, z - (.16 + .11 * np.abs(((np.arctan2(y, x + .02) * 7 / 6.2832) % 1) * 2 - 1))))
    solid('crown', band, (-.27, -.24, .06), (.23, .24, .3), plain('gold', '#e0a32c', .22, 1, .2), .004); solid('rim', join(ring((-.02, 0, .1), .183, .012, axis=2), *[ball((-.02 + .205 * math.cos(a), .195 * math.sin(a), .278), .016) for a in (np.arange(7)) * 6.2832 / 7]), (-.27, -.24, .07), (.23, .24, .31), plain('gold', '#e0a32c', .22, 1, .2), .004)
    a = [-1.57 + i * .8976 for i in (-1, 0, 1)]; solid('gem', join(*[ball((-.02 + .193 * math.cos(q), .183 * math.sin(q), .14), .02) for q in a]), (-.25, -.24, .1), (.22, .0, .18), Mat('gem', '#a50f2c', .05, 0, Coat_Weight=1).m, .003); hat('crown')
def duck():
    """If one duck is good."""
    reset(); y = 0; solid('duck', melt(.04, ball((-.04, y, .28), (.18, .14, .1)), ball((.07, y, .43), .092), ball((-.2, y, .34), (.07, .06, .06))), (-.3, -.17, .15), (.2, .17, .55), Mat('duck', '#f2b90c', .3, 0, Subsurface_Weight=.3, Subsurface_Radius=(.03, .02, .005)).m, .005)
    solid('beak', ball((.175, y, .42), (.058, .048, .021)), (.1, -.07, .38), (.25, .07, .46), Mat('beak', '#d9560b', .4).m, .003); solid('eye', ball((.105, -.078, .46), .016), (.08, -.1, .43), (.14, -.05, .49), Mat('eye', '#080808', .1).m, .002); solid('wing', ball((-.07, -.125, .29), (.09, .03, .05)), (-.18, -.17, .22), (.05, -.08, .36), Mat('wing', '#e0a008', .4).m, .004)
    solid('strap', path([(.03, -.12, .2), (.03, -.16, .05), (.05, -.14, -.12)], .007), (-.0, -.2, -.15), (.1, -.08, .24), rubber(), .003); hat('duck')

A, L = .27, .33
def limbs():
    for name, l, r0, r1, colour in (('upperArm', A, .072, .058, 'shirt'), ('foreArm', A, .058, .05, 'shirt'), ('thigh', L, .092, .075, 'jeans'), ('shin', L, .072, .058, 'jeans')):
        reset(); mat = cloth('cloth', RED, DARK) if colour == 'shirt' else cloth('jeans', '#33466b')
        cuff = l / 2 - (.045 if name == 'foreArm' else 0)
        solid('sleeve', bumpy(rod((0, 0, l / 2), (0, 0, -cuff), r0, r1), .05, .005, 7), (-.15, -.15, -l / 2 - .1), (.15, .15, l / 2 + .1), mat, .005)
        if name == 'foreArm':  # A leather driving glove, fingers curled.
            z = -l / 2; hand = melt(.012, ball((.005, 0, z - .015), (.045, .034, .05)), *[rod((.02 + i * .004, -.028 + i * .019, z - .045), (.05, -.028 + i * .019, z - .07), .0125) for i in range(4)], rod((.03, -.03, z + .01), (.065, -.025, z - .03), .0125))
            solid('glove', hand, (-.08, -.08, z - .11), (.11, .08, z + .06), leather('#7b4a26'), .0035); solid('cuff', rod((0, 0, z + .05), (0, 0, z + .025), .054), (-.08, -.08, z - .04), (.08, .08, z + .12), leather('#5b3318'), .004)
        if name == 'shin':
            z = -l / 2; boot = melt(.03, rod((0, 0, z + .08), (0, 0, z - .01), .066), ball((.075, 0, z - .025), (.1, .05, .045))); boot = lambda x, y, z_, b=boot: np.maximum(b(x, y, z_), (z - .055) - z_)
            solid('boot', boot, (-.1, -.1, z - .08), (.2, .1, z + .16), leather('#3b2215'), .0045); solid('sole', lambda x, y, z_: np.maximum(length(np.maximum(np.abs(x - .045) - .075, 0), y) - .058, np.abs(z_ - z + .06) - .012), (-.12, -.1, z - .1), (.22, .1, z), rubber(), .004)
        snap(name, .5, l + .4, colour == 'shirt')

if __name__ == '__main__':
    import sys
    todo = {'girl': lambda: (torso(True), head(False, True), head(True, True)), **{n: globals()[n] for n in ('beanie', 'cowboy', 'cone', 'crown', 'duck')}, 'torso': torso, 'head': lambda: head(False), 'panic': lambda: head(True), 'helmet': helmet, 'limbs': limbs}
    for n in sys.argv[1:] or todo: todo[n]()
