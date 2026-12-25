"""The driver: torso, head (calm and panicking), helmet and limbs, each centred on its physics body."""
from kit import *

def skin(): 
    m = Mat('skin', '#c98d6b', .45, 0, Subsurface_Weight=.25, Subsurface_Radius=(.03, .012, .006), Subsurface_Scale=.5)
    n = m.noise(9, 5); m.set(Base_Color=m.mix(m.ramp(n, (.4, 0.0), (.7, .6)), '#cf9673', '#b06a50')); return m.bump(m.noise(90, 3), .12, .003).m
def cloth(name, colour, plaid=None):
    m = Mat(name, colour, .92, 0, Sheen_Weight=.3); base = colour
    if plaid:
        x, z = m.axis(0), m.axis(2)
        band = lambda v, k: m.math('GREATER_THAN', m.math('SINE', m.math('MULTIPLY', v, 6.2832 / k)), .25)
        thin = lambda v, k: m.math('GREATER_THAN', m.math('SINE', m.math('MULTIPLY_ADD', v, 6.2832 / k, 1.2)), .94)
        base = m.mix(m.math('MULTIPLY', m.math('ADD', band(x, .085), band(z, .085)), .5), colour, plaid); base = m.mix(m.math('MULTIPLY', m.math('MAXIMUM', thin(x, .085), thin(z, .085)), .6), base, '#d8c9a0')
    m.set(Base_Color=m.mix(m.ramp(m.noise(12, 6), (.35, 0.0), (.8, .5)), base, '#1c1512')); return m.bump(m.noise(160, 2), .3, .002).m
RED, DARK = '#8f231c', '#2a1512'

def torso():
    reset()
    b = melt(.05, ball((-.01, 0, .1), (.155, .22, .17)), ball((.03, 0, -.1), (.165, .2, .16)), box((0, 0, -.2), (.13, .18, .08), .07), rod((0, -.18, .19), (0, .18, .19), .075))
    folds = lambda x, y, z: bumpy(b, .06, .006, 4)(x, y, z) + .004 * np.sin((z * 1.3 + x * .8 + y) * 60) * np.clip(.1 - z, 0, .3) * 3
    solid('shirt', folds, (-.25, -.35, -.32), (.26, .35, .32), cloth('shirt', RED, DARK), .006)
    strap = lambda x, y, z: np.maximum(np.maximum(folds(x, y, z) - .008, -folds(x, y, z) - .02), np.abs(np.abs(y) - .1) - .024)
    solid('braces', strap, (-.25, -.2, -.24), (.26, .2, .32), leather('#4a2d1a'), .005)
    solid('collar', ring((.01, 0, .265), .075, .024, axis=2), (-.12, -.12, .22), (.13, .12, .31), cloth('collar', RED, DARK), .005)
    shoot('torso', .64, .8, samples=128)

def head(panic):
    reset(); flesh = skin(); jaw = -.03 if panic else 0
    skull = melt(.05, ball((-.02, 0, .035), (.175, .145, .17)), ball((.05, 0, -.05), (.125, .115, .13)), ball((.075, 0, -.125 + jaw), (.085, .08, .06)))
    face = melt(.018, skull, ball((.165, 0, .045), (.03, .09, .02)), rod((.165, 0, .02), (.21, 0, -.03), .02, .034), *[ball((.185, s * .03, -.036), .02) for s in (-1, 1)], *[ball((.11, s * .085, -.035), (.05, .035, .038)) for s in (-1, 1)])
    face = melt(.02, face, rod((-.03, 0, -.1), (-.045, 0, -.26), .078))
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
    hair = Mat('hair', '#4a2a17', .6); hair.bump(hair.node('TexWave', 1, Vector=hair.pos(), Scale=40, Distortion=3), .8, .006)
    brow = [rod((.165, s * .03, .075 if panic else .058), (.135, s * .1, .085 if panic else .055), .011) for s in (-1, 1)]
    stache = melt(.015, *[f for s in (-1, 1) for f in (rod((.2, s * .008, -.068), (.165, s * .075, -.082), .024, .017), rod((.165, s * .075, -.082), (.125, s * .115, -.055), .017, .004))])
    solid('hair', join(bumpy(stache, .02, .003), *brow), (.08, -.14, -.12), (.26, .14, .12), hair.m, .0035)
    # Hair at the back and one brave tuft: visible once the helmet leaves.
    fringe = bumpy(lambda x, y, z: np.maximum(np.maximum(skull(x, y, z) - .014, x - .01), np.abs(z + .03) - .07), .025, .006)
    solid('fringe', fringe, (-.24, -.18, -.12), (.03, .18, .06), hair.m, .004)
    solid('tuft', join(*[rod((-.03 + i * .012, 0, .19), (-.09 + i * .035, (i % 3 - 1) * .02, .238 - abs(i - 2) * .006), .007, .002) for i in range(6)]), (-.15, -.05, .17), (.15, .05, .3), hair.m, .003)
    shoot('head-panic' if panic else 'head', .8, .8, samples=128)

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
    shoot('helmet', .8, .8, samples=128)

A, L = .27, .33
def limbs():
    for name, l, r0, r1, colour in (('upperArm', A, .072, .058, 'shirt'), ('foreArm', A, .058, .05, 'shirt'), ('thigh', L, .092, .075, 'jeans'), ('shin', L, .072, .058, 'jeans')):
        reset(); mat = cloth('shirt', RED, DARK) if colour == 'shirt' else cloth('jeans', '#33466b')
        cuff = l / 2 - (.045 if name == 'foreArm' else 0)
        solid('sleeve', bumpy(rod((0, 0, l / 2), (0, 0, -cuff), r0, r1), .05, .005, 7), (-.15, -.15, -l / 2 - .1), (.15, .15, l / 2 + .1), mat, .005)
        if name == 'foreArm':  # A leather driving glove, fingers curled.
            z = -l / 2; hand = melt(.012, ball((.005, 0, z - .015), (.045, .034, .05)), *[rod((.02 + i * .004, -.028 + i * .019, z - .045), (.05, -.028 + i * .019, z - .07), .0125) for i in range(4)], rod((.03, -.03, z + .01), (.065, -.025, z - .03), .0125))
            solid('glove', hand, (-.08, -.08, z - .11), (.11, .08, z + .06), leather('#7b4a26'), .0035); solid('cuff', rod((0, 0, z + .05), (0, 0, z + .025), .054), (-.08, -.08, z - .04), (.08, .08, z + .12), leather('#5b3318'), .004)
        if name == 'shin':
            z = -l / 2; boot = melt(.03, rod((0, 0, z + .08), (0, 0, z - .01), .066), ball((.075, 0, z - .025), (.1, .05, .045))); boot = lambda x, y, z_, b=boot: np.maximum(b(x, y, z_), (z - .055) - z_)
            solid('boot', boot, (-.1, -.1, z - .08), (.2, .1, z + .16), leather('#3b2215'), .0045); solid('sole', lambda x, y, z_: np.maximum(length(np.maximum(np.abs(x - .045) - .075, 0), y) - .058, np.abs(z_ - z + .06) - .012), (-.12, -.1, z - .1), (.22, .1, z), rubber(), .004)
        shoot(name, .5, l + .4, samples=128)

if __name__ == '__main__':
    import sys
    todo = {'torso': torso, 'head': lambda: head(False), 'panic': lambda: head(True), 'helmet': helmet, 'limbs': limbs}
    for n in sys.argv[1:] or todo: todo[n]()
