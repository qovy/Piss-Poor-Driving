"""The on-screen pedals: a brake and a gas pedal to match each car. Usage: python art/pedals.py [banger ...]"""
import sys
from kit import *
from cars import gloss

def dots(w, h):
    """Evenly spaced and centred on the pad."""
    row = lambda size: (np.arange(n := int((size - .3) / .15) + 1) - (n - 1) / 2) * .15
    return [(x, z) for x in row(w) for z in row(h)]
def pair(car, pad, arm, frame=None, pattern='ribs', race=False, corner=.07, torn=False):
    """pattern: ribs, holes, studs or waffle. Race pedals are taller and narrower on the gas."""
    for key, w, h in (('gas', .86 if race else 1.02, 1.24 if race else 1.1), ('brake', 1.42, .98 if race else .94)):
        reset(sun=3.4); face = box((0, 0, 0), (w / 2, .07, h / 2), corner); inside = lambda x, z, m: np.maximum(np.abs(x) - w / 2 + m, np.abs(z) - h / 2 + m); shape = face
        if pattern == 'ribs': shape = lambda x, y, z: np.maximum(face(x, y, z), -np.maximum(np.maximum(np.abs(((z + .02) % .11) - .055) - .017, y + .045), inside(x, z, .09)))
        cell = lambda v: np.abs((v % .19) - .095) - .068
        if pattern == 'waffle': shape = lambda x, y, z: np.maximum(face(x, y, z), -np.maximum(np.maximum(np.maximum(cell(x + z), cell(x - z)) * .7, y + .04), inside(x, z, .07)))
        if pattern == 'holes': shape = cut(face, both(join(*[disc((x, 0, z), .042, .3, .004) for x, z in dots(w, h)]), box((0, -.07, 0), (2, .045, 2), .001)))
        if torn: chips = bumpy(ball((w / 2 - .02, 0, h / 2 - .02), .13), .05, .03); chips2 = bumpy(ball((-w / 2 + .06, 0, -h / 2), .09), .05, .03); shape = cut(shape, chips, chips2)
        dark = (lambda x, y, z: ((y > -.05) & (np.abs(x) < w / 2 - .06) & (np.abs(z) < h / 2 - .06)).astype(int)) if pattern == 'holes' else None
        solid('pad', shape, (-w / 2 - .02, -.09, -h / 2 - .02), (w / 2 + .02, .09, h / 2 + .02), [pad(), plain('dark', '#0b0b0c', .8)] if dark else pad(), .0065, dark)
        if pattern == 'studs': solid('studs', join(*[ball((x, -.07, z), (.034, .028, .034)) for x, z in dots(w, h)]), (-w / 2, -.12, -h / 2), (w / 2, -.04, h / 2), rubber(), .005)
        if frame: solid('frame', cut(box((0, .02, 0), (w / 2 + .045, .06, h / 2 + .045), corner), box((0, 0, 0), (w / 2 + .004, .3, h / 2 + .004), corner)), (-w / 2 - .07, -.06, -h / 2 - .07), (w / 2 + .07, .1, h / 2 + .07), frame(), .007)
        # The arm it hangs from, and its hinge.
        top = 1.62 - h / 2 - .1; solid('arm', melt(.03, box((0, .12, (top + h / 2) / 2), (.085, .035, (top - h / 2) / 2 + .1), .02), rod((-.2, .12, top - .05), (.2, .12, top - .05), .075)), (-.3, .0, h / 2 - .2), (.3, .22, top + .06), arm(), .007); solid('pin', disc((0, .02, top - .05), .05, .03, .008), (-.08, -.03, top - .15), (.08, .06, top + .05), steel(), .005)
        shoot(f'{car}-{key}', 1.6, 1.7, (0, 0, .85 - h / 2 - .07), density=170, pitch=.02, samples=128)

def banger():
    """Twenty years of wet boots."""
    def old():
        m = Mat('old', '#2a2522', .9); n = m.noise(5, 9, .7); mud = m.ramp(m.math('ADD', n, m.node('MapRange', Value=m.axis(2), From_Min=-.5, From_Max=.4, To_Min=.2, To_Max=0.0)), (.5, 0.0), (.72, .95)); return m.set(Base_Color=m.mix(mud, m.mix(m.noise(30, 6), '#1c1918', '#4b433d'), '#7a5c3c')).bump(m.math('ADD', m.noise(24, 6), mud), .7, .012).m
    pair('banger', old, lambda: paint('arm', '#5b5753', 1.1, 1, -.3), lambda: paint('frame', '#7c7872', 1.0, .9, -.5), torn=True)
def trolley(): pair('trolley', lambda: plain('red', '#b3261b', .35, 0, .3), lambda: steel('#a7adb3'), chrome, 'waffle')
def bathtub(): pair('bathtub', lambda: Mat('enamel', '#efece4', .12, 0, Coat_Weight=1).m, lambda: plain('brass', '#b9822d', .25, 1, .3), lambda: plain('brass', '#b9822d', .25, 1, .3), 'studs')
def icecream(): pair('icecream', lambda: plain('wafer', '#c98b45', .7, 0, .25), lambda: Mat('pink', '#d9738f', .3, 0, Coat_Weight=.8).m, lambda: Mat('pink', '#d9738f', .3, 0, Coat_Weight=.8).m, 'waffle')
def roadster(): pair('roadster', lambda: plain('alloy', '#c3c7cb', .3, 1, .15), chrome, None, 'studs', race=True)
def shark(): pair('shark', lambda: plain('carbon', '#26272b', .3, .4), lambda: gloss('yellow', '#e3a900', .1), lambda: gloss('yellow', '#e3a900', .1), 'holes', race=True)
def evader(): pair('evader', lambda: plain('silver', '#b9bec4', .24, 1, .15), lambda: gloss('red', '#a5121a', .35), None, 'holes', race=True)
def hotrod(): pair('hotrod', lambda: chrome(), chrome, lambda: gloss('orange', '#ff8a0c', .1), 'ribs')
def jet(): pair('jet', lambda: plain('grey', '#4c5763', .5, .5), lambda: plain('orange', '#e2521a', .4), lambda: plain('orange', '#e2521a', .4), 'waffle')
def monster(): pair('monster', lambda: plain('purple', '#5b1a9a', .4, .2), lambda: chrome(), lambda: gloss('green', '#3aa012', .1), 'studs')
def armoured(): pair('armoured', lambda: plain('plate', '#59616b', .45, .8, .4), lambda: plain('plate', '#59616b', .45, .8, .4), lambda: plain('yellow', '#e8b20c', .5), 'waffle')
def rocket(): pair('rocket', lambda: Mat('enamel', '#e9e7e0', .2, 0, Coat_Weight=1).m, lambda: steel(), lambda: Mat('red', '#c8231a', .25, 0, Coat_Weight=1).m, 'ribs')
def golden(): pair('golden', lambda: Mat('gold', '#f2a61a', .2, 1, Coat_Weight=.6).m, lambda: Mat('gold', '#f2a61a', .2, 1, Coat_Weight=.6).m, lambda: plain('black', '#141416', .3, .4), 'holes', race=True)
def truck(): pair('truck', lambda: plain('mud', '#5b4028', .9, 0, .5, 9), lambda: paint('arm', '#4f8a1c', .8, 1, -.3), lambda: paint('frame', '#4f8a1c', .8, .9, -.5), 'waffle', torn=True)
def van(): pair('van', lambda: plain('ice', '#d4ecf7', .15, 0, .15, 8, Coat_Weight=1), chrome, lambda: gloss('blue', '#0f6fc4', .1), 'studs')
def frank(): pair('frank', lambda: plain('meat', '#a8290f', .2, 0, .4, 5, Coat_Weight=1), chrome, lambda: plain('bun', '#d58a35', .55, 0, .5, 4), 'ribs', corner=.09)
def bubble(): pair('bubble', lambda: gloss('pink', '#f0288c', .1), chrome, lambda: Mat('mint', '#3fd8c6', .25, 0, Coat_Weight=1).m, 'studs', corner=.09)
def skipper(): pair('skipper', lambda: plain('teak', '#8a4a1c', .3, 0, .4, 6, Coat_Weight=1), lambda: plain('brass', '#c8932f', .22, 1), lambda: plain('brass', '#c8932f', .22, 1), 'ribs')

if __name__ == '__main__':
    for n in sys.argv[1:] or ['banger', 'trolley', 'bathtub', 'icecream', 'roadster', 'shark', 'evader', 'hotrod', 'jet', 'monster', 'armoured', 'rocket', 'golden', 'truck', 'van', 'frank', 'bubble', 'skipper']: globals()[n]()
