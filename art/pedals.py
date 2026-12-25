"""The on-screen pedals: a brake and a gas pedal to match each car. Usage: python art/pedals.py [banger ...]"""
import sys
from kit import *
from cars import gloss

def holes(w, h):
    return [disc((x, 0, z), .042, .3, .004) for x in np.arange(-w / 2 + .15, w / 2 - .1, .15) for z in np.arange(-h / 2 + .13, h / 2 - .1, .15) if abs(z) > .23]
def pair(car, pad, arm, ink, frame=None, pattern='ribs', race=False, corner=.07, torn=False):
    """pattern: ribs, holes, studs, waffle or smooth. Race pedals are taller and narrower on the gas."""
    for key, word, w, h in (('gas', 'GO', .86 if race else 1.02, 1.24 if race else 1.1), ('brake', 'WHOA', 1.42, .98 if race else .94)):
        reset(sun=3.4); face = box((0, 0, 0), (w / 2, .07, h / 2), corner); inside = lambda x, z, m: np.maximum(np.abs(x) - w / 2 + m, np.abs(z) - h / 2 + m); shape = face
        if pattern == 'ribs': shape = lambda x, y, z: np.maximum(face(x, y, z), -np.maximum(np.maximum(np.abs(((z + .02) % .11) - .055) - .017, y + .045), np.maximum(inside(x, z, .09), .2 - np.abs(z))))
        cell = lambda v: np.abs((v % .19) - .095) - .068
        if pattern == 'waffle': shape = lambda x, y, z: np.maximum(face(x, y, z), -np.maximum(np.maximum(np.maximum(cell(x + z), cell(x - z)) * .7, y + .04), np.maximum(inside(x, z, .07), .2 - np.abs(z))))
        if pattern == 'holes': shape = cut(face, both(join(*holes(w, h)), box((0, -.07, 0), (2, .045, 2), .001)))
        if torn: chips = bumpy(ball((w / 2 - .02, 0, h / 2 - .02), .13), .05, .03); chips2 = bumpy(ball((-w / 2 + .06, 0, -h / 2), .09), .05, .03); shape = cut(shape, chips, chips2)
        dark = (lambda x, y, z: ((y > -.05) & (np.abs(x) < w / 2 - .06) & (np.abs(z) < h / 2 - .06)).astype(int)) if pattern == 'holes' else None
        solid('pad', shape, (-w / 2 - .02, -.09, -h / 2 - .02), (w / 2 + .02, .09, h / 2 + .02), [pad(), plain('dark', '#0b0b0c', .8)] if dark else pad(), .0065, dark)
        if pattern == 'studs': solid('studs', join(*[ball((x, -.07, z), (.034, .028, .034)) for x in np.arange(-w / 2 + .14, w / 2 - .1, .145) for z in np.arange(-h / 2 + .13, h / 2 - .1, .145) if abs(z) > .22]), (-w / 2, -.12, -h / 2), (w / 2, -.04, h / 2), rubber(), .005)
        if frame: solid('frame', cut(box((0, .02, 0), (w / 2 + .045, .06, h / 2 + .045), corner), box((0, 0, 0), (w / 2 + .004, .3, h / 2 + .004), corner)), (-w / 2 - .07, -.06, -h / 2 - .07), (w / 2 + .07, .1, h / 2 + .07), frame(), .007)
        # The arm it hangs from, and its hinge.
        top = 1.62 - h / 2 - .1; solid('arm', melt(.03, box((0, .12, (top + h / 2) / 2), (.085, .035, (top - h / 2) / 2 + .1), .02), rod((-.2, .12, top - .05), (.2, .12, top - .05), .075)), (-.3, .0, h / 2 - .2), (.3, .22, top + .06), arm(), .007); solid('pin', disc((0, .02, top - .05), .05, .03, .008), (-.08, -.03, top - .15), (.08, .06, top + .05), steel(), .005)
        text(word, .42 if key == 'brake' else .46, (0, -.075, -.01), ink(), .012, w * .8)
        shoot(f'{car}-{key}', 1.6, 1.7, (0, 0, .85 - h / 2 - .07), density=170, pitch=.02, samples=128)

def banger():
    """Twenty years of wet boots."""
    def old():
        m = Mat('old', '#2a2522', .9); n = m.noise(5, 9, .7); mud = m.ramp(m.math('ADD', n, m.node('MapRange', Value=m.axis(2), From_Min=-.5, From_Max=.4, To_Min=.2, To_Max=0.0)), (.5, 0.0), (.72, .95)); return m.set(Base_Color=m.mix(mud, m.mix(m.noise(30, 6), '#1c1918', '#4b433d'), '#7a5c3c')).bump(m.math('ADD', m.noise(24, 6), mud), .7, .012).m
    def ink():
        m = Mat('ink', '#cfc6b0', .8); return m.set(Base_Color=m.mix(m.ramp(m.noise(9, 7, .7), (.46, 0.0), (.6, .8)), '#d8cfb8', '#4a3d30')).m
    pair('banger', old, lambda: paint('arm', '#5b5753', 1.1, 1, -.3), ink, lambda: paint('frame', '#7c7872', 1.0, .9, -.5), torn=True)
def trolley(): pair('trolley', lambda: plain('red', '#b3261b', .35, 0, .3), lambda: steel('#a7adb3'), lambda: plain('ink', '#f2ead6', .4), chrome, 'waffle')
def bathtub(): pair('bathtub', lambda: Mat('enamel', '#efece4', .12, 0, Coat_Weight=1).m, lambda: plain('brass', '#b9822d', .25, 1, .3), lambda: plain('ink', '#1f4f8a', .3), lambda: plain('brass', '#b9822d', .25, 1, .3), 'smooth')
def icecream(): pair('icecream', lambda: plain('wafer', '#c98b45', .7, 0, .25), lambda: Mat('pink', '#d9738f', .3, 0, Coat_Weight=.8).m, lambda: plain('ink', '#5a2413', .5), lambda: Mat('pink', '#d9738f', .3, 0, Coat_Weight=.8).m, 'waffle')
def roadster(): pair('roadster', lambda: plain('alloy', '#c3c7cb', .3, 1, .15), chrome, lambda: plain('ink', '#a30a0e', .3), None, 'studs', race=True)
def shark(): pair('shark', lambda: plain('carbon', '#26272b', .3, .4), lambda: gloss('yellow', '#e3a900', .1), lambda: plain('ink', '#f0b400', .3), lambda: gloss('yellow', '#e3a900', .1), 'holes', race=True)
def evader(): pair('evader', lambda: plain('gold', '#d9992b', .24, 1, .15), lambda: gloss('violet', '#4a1486', .35), lambda: plain('ink', '#2a0b4d', .3), None, 'holes', race=True)

if __name__ == '__main__':
    for n in sys.argv[1:] or ['banger', 'trolley', 'bathtub', 'icecream', 'roadster', 'shark', 'evader']: globals()[n]()
