"""Side-view relief models. Coordinates are centimetres about the chassis, Y up.
Render the same geometry into the driving layers, garage and shop card.
"""
from pathlib import Path
import json
from math import sin, cos, tau
import numpy as np
from PIL import Image, ImageDraw, ImageColor
from scipy.ndimage import distance_transform_edt, gaussian_filter

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / 'public/art'
MASK = ROOT / 'public/custom/masks'
PARTS = ROOT / 'src/config/parts.json'
K = 3
SIZE = (420*K, 360*K)
STEEL, DARK, RUBBER, WHITE = '#abb6bb', '#303841', '#202126', '#f6f3e4'
# Axles, height, radius, enamel, trim.
FLEET = {
    'mortgage': (-119,120,-44,40,'#25272c','#ff770e'),
    'flightrisk': (-119,120,-44,40,'#e2e8ed','#bbfa26'),
    'truck': (-100,104,-56,47,'#608533','#f3af21'),
    'van': (-104,106,-52,44,'#198bc5','#a0faff'),
    'bubble': (-105,108,-58,60,'#dd4187','#5ce1d6'),
    'frank': (-119,120,-44,40,'#dc862b','#ffe325'),
    'skipper': (-112,116,-52,47,'#156b8e','#fda334'),
}

class Layer:
    def __init__(self):
        self.img = Image.new('RGBA', SIZE)
        self.mask = Image.new('L', SIZE)

    def shape(self, color, coords, bevel=4, kind='polygon', radius=0, paint=False, alpha=255):
        pts = [((210+x)*K,(180-y)*K) for x,y in coords]
        left,top = (int(min(c))-3 for c in zip(*pts))
        w,h = (int(max(c))-v+4 for c,v in zip(zip(*pts),(left,top)))
        matte = Image.new('L',(w,h))
        draw = ImageDraw.Draw(matte)
        q = [(x-left,y-top) for x,y in pts]
        if kind == 'line':
            draw.line(q,255,round(radius*K),joint='curve')
        elif kind == 'box':
            draw.rounded_rectangle(q,round(radius*K),255)
        else:
            getattr(draw,kind)(q,255)
        # Roll the edge towards the studio key light. Reflect a strip of sky
        # along the shoulder, with a darker floor reflection below it.
        a = np.pad(np.asarray(matte)>0,2)
        depth = distance_transform_edt(a)[2:-2,2:-2]
        v = np.minimum(depth/(bevel*K),1)
        dy,dx = np.gradient(gaussian_filter(depth,1))
        y = np.arange(h)[:,None]/h
        light = (.64+.50*(1-y)+.12*np.cos(y*6)-.08*np.sin(y*11)
                 +(dy*.46+dx*.18)*(1-v)+.1*v)
        shine = np.maximum(0,dy)**3*np.exp(-((v-.34)/.23)**2)*92
        rgb = light[...,None]*ImageColor.getrgb(color)+shine[...,None]
        tile = Image.fromarray(np.uint8(np.clip(rgb,0,255))).convert('RGBA')
        tile.putalpha(matte.point(lambda n: n*alpha//255))
        self.img.alpha_composite(tile,(left,top))
        self.mask.paste(255 if paint else 0,(left,top,left+w,top+h),matte)

    def oval(self,c,x,y,r,h=None,**kw):
        h = h or r
        self.shape(c,[(x-r,y+h),(x+r,y-h)],min(r,h),'ellipse',**kw)

    def box(self,c,x,y,w,h,r=3,**kw):
        self.shape(c,[(x-w/2,y+h/2),(x+w/2,y-h/2)],min(r,h/2),'box',r,**kw)

    def line(self,c,d,*pts):
        self.shape(c,pts,d/2,'line',d)

    def bolt(self,x,y,r=2):
        self.oval(DARK,x,y,r+0.7)
        self.oval(STEEL,x,y+.3,r)

def cockpit(back,sx,sy,hx,hy,trim):
    back.box(DARK,sx-24,sy+23,16,58,7)
    back.box(trim,sx-24,sy+47,17,11,5)
    back.box(RUBBER,sx,sy,51,12,5)
    back.line(STEEL,5,(hx+24,hy-26),(hx,hy))
    back.line(RUBBER,5,(hx-6,hy+14),(hx+6,hy-14))

def truck(b,f,p,c,t):
    cockpit(b,-20,12,19,50,t)
    # Ute with a tipping tray, shovel, snorkel and exposed ladder frame.
    b.line(DARK,8,(-119,-48),(-62,-25),(65,-25),(118,-48))
    b.line(DARK,6,(-55,7),(-58,108),(-39,121),(13,121),(44,41))
    b.line(t,3,(-53,6),(-56,108),(-38,118),(12,118),(42,40))
    b.box(DARK,-12,123,69,7)
    for x in range(-38,20,16): b.box('#fff5bf',x,124,10,5,2)
    b.shape('#65412a',[(-144,54),(-120,82),(-95,68),(-79,78),(-61,48)])
    f.shape(c,[(-151,20),(-48,15),(-45,40),(43,40),(50,52),(132,45),(150,28),(150,-9),(60,-12),(43,-32),(-48,-32),(-63,-7),(-149,-4)],7,paint=True)
    f.shape(c,[(-161,72),(-63,55),(-60,13),(-142,14)],5,paint=True)
    f.line(t,5,(-162,73),(-60,56))
    for x in range(-136,-65,20): f.line('#344826',4,(x,20),(x-7,56-(x+70)*.15))
    for x in (-100,104):
        f.line(DARK,8,(x-51,-19),(x-32,2),(x+31,2),(x+49,-17))
        for i in (-31,0,31): f.bolt(x+i,2)
    f.box(DARK,0,-33,91,7)
    for x in range(76,115,8): f.line(DARK,4,(x,17),(x+5,35))
    f.line(DARK,8,(53,31),(43,100),(54,105))
    f.box(STEEL,52,105,16,8)
    p['winch'].box(DARK,148,-8,36,17)
    p['winch'].box(t,150,-7,18,10)
    p['lamp'].box(WHITE,137,24,16,19)
    p['spade'].line('#ad7a43',5,(-133,41),(-82,98))
    p['spade'].shape(STEEL,[(-96,92),(-74,83),(-64,103),(-71,113),(-81,112)])

def van(b,f,p,c,t):
    cockpit(b,0,72,31,105,t)
    # An oversized slush cooler with a compressor, frozen lid and striped straw.
    b.box('#253f69',-97,85,98,83,12)
    for y in range(65,122,10): b.box(STEEL,-100,y,65,4,2)
    b.box(WHITE,-97,127,107,14,6)
    b.shape('#89deff',[(54,77),(36,137),(42,140),(94,77)],alpha=160)
    f.shape(c,[(-151,87),(95,87),(143,52),(153,1),(133,-15),(60,-15),(48,-30),(-53,-30),(-67,-13),(-149,-8)],9,paint=True)
    f.box(WHITE,-24,86,263,14,6)
    for x in range(-140,103,19):
        f.oval('#cdf4ff',x,81,9,8+x%13)
    for x in (-128,85): f.box('#17537e',x,31,12,89)
    f.box(DARK,-99,26,42,50,6)
    for y in range(8,50,8): f.box(STEEL,-99,y,34,3,1)
    f.line(t,5,(-53,-19),(47,-19))
    p['tap'].box(STEEL,121,38,25,17)
    p['tap'].line(WHITE,7,(120,37),(123,17),(136,17))
    p['tap'].box('#e4424d',121,51,17,9)
    p['straw'].line('#e52d42',11,(-106,130),(-119,163),(-149,169))
    for i in range(3): p['straw'].line(WHITE,5,(-114-i*4,136+i*10),(-103-i*4,140+i*10))
    p['ice'].box(t,-68,145,29,29,7)
    p['ice'].box(WHITE,-72,153,13,4,2)

def bubble(b,f,p,c,t):
    cockpit(b,-22,6,20,40,t)
    # Glass gumball hopper with a coin return and a spherical nose.
    b.oval('#7bb6cb',-97,85,52,56,alpha=165)
    for j in range(4):
        for i in range(4):
            if j==3 and i in (0,3): continue
            b.oval([t,'#ed4758','#eab224','#9066e6',WHITE][(i+2*j)%5],-127+i*19+4*(j%2),56+j*19,11)
    b.oval(WHITE,-131,102,6,16,alpha=180)
    b.box(DARK,-96,39,74,16,7)
    f.oval(c,0,3,139,47,paint=True)
    f.oval(c,95,28,48,41,paint=True)
    f.line(t,6,(-132,15),(-89,29),(-49,33),(52,33),(83,54),(117,55))
    f.oval(STEEL,98,31,21)
    f.oval(DARK,98,31,16)
    f.box(WHITE,98,31,25,7)
    f.bolt(98,31,4)
    p['lid'].oval(c,-97,138,32,10)
    p['lid'].oval(t,-97,149,9)
    p['chute'].box(DARK,-107,17,41,28,8)
    p['chute'].oval('#efbd30',-107,19,10)
    p['lamp'].oval(t,138,28,13)
    p['lamp'].oval(WHITE,141,31,8)

def frank(b,f,p,c,t):
    cockpit(b,-15,8,24,46,t)
    b.box('#923624',0,6,345,49,24)
    b.shape('#b82320',[(-149,7),(-165,94),(-123,68),(-82,12)])
    b.line(WHITE,5,(-158,80),(-129,60),(-110,32))
    f.box(c,0,1,303,53,26,paint=True)
    f.box('#bf4220',96,30,144,31,15)
    f.box('#bf4220',-103,30,103,31,15)
    for start,end in [(-147,-52),(34,158)]:
        f.line(t,6,*[(x,34+5*sin(x*.18)) for x in range(start,end,2)])
    f.line('#95471e',4,(-126,-17),(126,-17))
    for x in range(-117,125,21): f.oval('#ffdc92',x,17,3,1.4)
    p['jet'].shape(STEEL,[(-140,19),(-184,26),(-184,-22),(-139,-16)])
    p['jet'].box(DARK,-179,2,11,52)
    p['jet'].box('#ff711e',-185,2,5,37)
    p['pickle'].oval('#77a22b',104,52,27,9)
    p['pickle'].oval('#c5ca42',104,54,20,5)
    p['tip'].oval('#c04822',164,14,14,17)
    p['tip'].oval(WHITE,167,17,7)

def skipper(b,f,p,c,t):
    cockpit(b,-24,15,18,52,t)
    b.shape('#80c8de',[(28,37),(17,84),(32,83),(77,32)],alpha=190)
    b.line(STEEL,4,(18,85),(31,84),(79,32))
    b.box(DARK,-127,49,49,55,9)
    b.box(t,-127,65,49,10)
    for x in range(-140,-110,10): b.box(STEEL,x,45,5,12,2)
    f.shape(c,[(-155,36),(-75,30),(53,30),(178,47),(137,3),(90,-24),(-136,-24)],7,paint=True)
    f.line(WHITE,7,(-156,36),(-74,30),(52,30),(180,47))
    f.line(t,6,(-136,-18),(91,-18),(138,6),(175,42))
    for x in (79,103,127):
        f.oval(STEEL,x,17+x*.04,9)
        f.oval('#162b3a',x,17+x*.04,6)
    p['flag'].line(STEEL,3,(-88,32),(-93,114))
    p['flag'].shape(t,[(-92,114),(-151,99),(-91,86)])
    p['buoy'].oval(WHITE,-97,8,22)
    p['buoy'].oval(DARK,-97,8,12)
    for i in range(4):
        a=i*tau/4
        p['buoy'].line('#ef5421',9,*[(-97+r*cos(a),8+r*sin(a)) for r in (12,22)])
    p['rail'].line(STEEL,3,(104,39),(114,59),(162,65),(168,46))

def curve(a,b,c,d):
    return [tuple(round((1-t)**3*u+3*t*(1-t)**2*v+3*t*t*(1-t)*w+t**3*z,2)
                  for u,v,w,z in zip(a,b,c,d)) for t in np.linspace(0,1,30)]

def flightrisk(b,f,p,c,t):
    ink,glass,metal='#101722','#213644','#c5deed'
    roof=curve((-166,5),(-97,4),(-75,29),(-42,31))+curve((-42,31),(12,33),(15,28),(90,-4))
    b.shape(glass,roof+[(90,-26),(-148,-20)])
    b.line(metal,2,(-15,30),(20,25),(66,3))
    b.box(ink,-34,-7,14,51)
    b.line(ink,5,(25,-16),(14,4))
    f.shape(ink,[(-180,-11),(-120,0),(137,-11),(181,-32),(177,-68),(-164,-68)])
    top=curve((-184,7),(-134,10),(-92,14),(-68,-4))+curve((-68,-4),(0,-13),(66,0),(115,0))+curve((115,0),(141,0),(166,-15),(188,-38))
    f.shape(c,top+[(187,-61),(165,-65),(-164,-65),(-181,-43)],paint=True)
    f.line(c,5,*roof)
    f.line(ink,3,(-38,31),(-12,31),(12,26),(74,0))
    f.shape(c,[(-169,4),(-74,24),(-48,29),(-54,0),(-110,-5)],paint=True)
    f.shape(ink,[(-97,4),(-56,16),(-56,0)])
    f.shape(ink,[(-82,-6),(-28,-19),(-43,-41),(-72,-55),(-86,-54)])
    f.shape('#354351',[(-79,-11),(-41,-21),(-65,-24)])
    f.shape(c,[(-72,-57),(-23,-29),(64,-11),(76,-21),(65,-52)],paint=True)
    f.line(t,3,(-74,-6),(-26,-17),(42,-7))
    f.line(ink,5,(-82,-62),(-31,-60),(64,-51),(92,-44))
    f.line(t,2,(-77,-63),(-33,-62),(73,-52))
    for x in (-145,-136,-127): f.line(ink,3,(x,4),(x+5,9))
    p['wing'].line(ink,6,(-137,6),(-150,30),(-181,37))
    p['wing'].shape(ink,[(-191,43),(-135,35),(-141,29),(-190,30)])
    p['wing'].line(t,2,(-189,42),(-139,35))
    f.line(ink,8,(143,-9),(166,-22),(183,-40))
    f.line(WHITE,3,(144,-8),(164,-21),(180,-38))
    f.line(t,2,(114,-2),(145,-8),(165,-19))
    f.shape(ink,[(160,-37),(181,-46),(191,-59),(156,-60)])
    for x in (-119,120):
        arch=[(x+43*cos(a),-44+43*sin(a)) for a in np.linspace(-.55,3.7,48)]
        f.shape(ink,arch)
        f.line('#7b909e',2,*arch)
    f.box(metal,-26,-12,10,2)
    f.line('#ff1634',4,(-182,-2),(-166,-4))
    f.shape(ink,[(-180,-18),(-166,-22),(-160,-51),(-176,-44)])
    p['lip'].shape(ink,[(158,-58),(194,-64),(194,-67),(155,-67)])
    p['mirror'].line(ink,3,(39,-4),(27,6))
    p['mirror'].box(t,26,7,14,6)

def mortgage(b,f,p,c,t):
    ink, carbon, rim = '#08090b','#17191e','#9398a1'
    # Longtail profile. The glass sits behind the moving driver.
    rear=curve((-192,-1),(-154,11),(-67,34),(-11,31))
    screen=curve((-11,31),(24,31),(54,10),(82,2))
    roof=rear+screen
    b.shape('#29303a',roof+[(82,-16),(-147,-20)])
    b.line('#596571',3,*curve((-42,21),(-8,28),(12,22),(51,4)))
    b.box(ink,-33,-8,12,44)
    b.line(ink,5,(25,-15),(14,1))
    f.line(ink,6,*roof)
    f.line('#afb5c0',1.6,*screen)
    # C-shaped air intake curls into the rocker beneath the door.
    arc=curve((-12,27),(-55,26),(-78,16),(-78,-4))+curve((-78,-4),(-78,-46),(-38,-57),(72,-62))
    tail=curve((-165,-65),(-191,-63),(-195,-55),(-192,-43))+[(-184,-38),(-186,-13),(-193,-6)]
    f.shape(c,rear+arc+[(73,-69),(-164,-69)]+tail,paint=True)
    f.shape(ink,arc+[(69,-7),(-49,-2),(-52,17)])
    f.line('#697281',2,*curve((-189,-3),(-155,4),(-101,18),(-79,1)))
    f.line('#393e46',4,*curve((-182,-14),(-161,-2),(-126,15),(-89,-4)))
    f.shape(ink,[(-185,-15),(-166,-12),(-164,-40),(-184,-39)])
    f.line('#444953',3,(-190,-47),(-164,-43))
    shoulder=curve((-65,-5),(-20,-3),(37,-8),(86,2))+curve((86,2),(125,10),(176,-4),(181,-35))
    nose=curve((181,-35),(181,-44),(180,-56),(184,-65))
    sill=curve((184,-65),(98,-71),(29,-61),(-12,-51))+curve((-12,-51),(-56,-43),(-67,-32),(-65,-5))
    f.shape(c,shoulder+nose+sill,paint=True)
    f.line('#636a76',2,*shoulder[:-7])
    f.shape(carbon,curve((-59,-23),(-22,-13),(26,-17),(79,-11))+[(72,-42),(-12,-48),(-46,-40)],paint=True)
    f.line('#454a53',2,*curve((-48,-41),(-14,-52),(43,-50),(78,-59)))
    f.line('#6e7480',3,*arc)
    f.line('#a4a9ae',1.3,*arc[32:])
    f.line(ink,2,*curve((-43,-6),(-46,-20),(-46,-32),(-29,-44)))
    f.box(ink,-34,-13,14,4)
    f.box(rim,-34,-12,10,1.5)
    f.line(ink,4,*curve((-12,27),(30,28),(43,8),(77,1)))
    # Paired racing stripes disappear behind the windscreen in side elevation.
    for path in (curve((-174,4),(-108,21),(-27,41),(17,27)),
                 curve((84,3),(117,7),(159,0),(177,-20))):
        f.line(t,4,*path)
        f.line('#fa6500',1.5,*[(x,y-4.5) for x,y in path])
    f.line(t,2.5,*curve((-79,-66),(-38,-64),(22,-66),(78,-65)))
    for x in (-119,120):
        arch=[(x+42*cos(a),-44+42*sin(a)) for a in np.linspace(-.61,3.75,55)]
        f.shape(ink,arch)
        f.line('#343941',3,*arch)
        f.line('#949aa3',1.2,*arch[11:43])
    p['tail'].line('#ff1630',3,*curve((-190,-8),(-182,-9),(-175,-9),(-166,-10)))
    f.shape(ink,[(160,-36),(179,-40),(178,-57),(163,-60)])
    for y in (-43,-49,-55): f.line('#3a4149',1.5,(165,y),(177,y+1))
    f.line(ink,7,*curve((150,-12),(163,-15),(171,-19),(178,-25)))
    for x,y in [(153,-13),(160,-16),(167,-19),(174,-23)]: f.box(WHITE,x,y,5,4,1)
    p['lip'].line(ink,5,(158,-66),(187,-66))
    p['lip'].line(t,2,(161,-65),(187,-65))
    p['mirror'].line(ink,3,(46,-5),(37,4))
    p['mirror'].oval(ink,35,6,9,4)
    p['mirror'].line('#7a8088',1.5,(29,8),(39,8))

def wheel(name,r,c,t):
    a = Layer()
    a.oval(RUBBER,0,0,r*.96)
    if name in ('mortgage','flightrisk'):
        a.oval('#121417',0,0,r*.98)
        a.oval('#51555b' if name=='mortgage' else STEEL,0,0,32)
        a.oval('#171b23',0,0,30)
        a.oval('#383a40' if name=='mortgage' else '#646974',0,0,24)
        a.box(t if name=='mortgage' else '#dc3826',-19,0,8,23)
        for i in range(5):
            for side in (-1,1):
                u = tau*i/5
                v = u+side*(.29 if name=='mortgage' else .16)
                a.line('#141920',6,(0,0),(30*cos(v),30*sin(v)))
                a.line('#696e79' if name=='mortgage' else STEEL,2,(6*cos(u),6*sin(u)),(30*cos(v),30*sin(v)))
        a.oval(DARK,0,0,8)
        a.oval(t,0,0,4)
        return a.img.crop(tuple(i*K for i in (205-r,175-r,215+r,185+r)))
    count = dict(truck=16,van=26,bubble=12,frank=34,skipper=20)[name]
    for i in range(count):
        u = tau*i/count
        a.line('#343538',r*4/count,*[(d*r*cos(q),d*r*sin(q)) for d,q in [(.82,u),(.99,u+.07)]])
    a.oval(STEEL,0,0,r*.66)
    a.oval(DARK,0,0,r*.59)
    for i in range(6):
        u = i*tau/6
        x,y = r*.4*cos(u),r*.4*sin(u)
        if name=='bubble':
            a.oval([t,c,'#fec630'][i%3],x,y,r*.18)
        elif name=='truck':
            a.line(t,10,(0,0),(x*1.5,y*1.5))
            a.bolt(x,y)
        elif name=='van':
            a.line(t,4,(0,0),(x*1.5,y*1.5))
            for k in (-1,1): a.line(WHITE,3,(x,y),(x*1.25-y*k*.32,y*1.25+x*k*.32))
        elif name=='frank':
            a.shape(t,[(0,0),(x*1.45,y*1.45),(x-y*.6,y+x*.6)])
        else:
            a.oval(t,x,y,r*.15)
            a.line(STEEL,5,(0,0),(x,y))
    a.oval(c,0,0,r*.22)
    a.bolt(0,0,r*.11)
    return a.img.crop(tuple(i*K for i in (205-r,175-r,215+r,185+r)))

def pedal(name,gas,c,t):
    a = Layer()
    w,h = (91,115) if gas else (137,91)
    a.box(STEEL,0,48,16,58)
    a.box(DARK,0,72,48,13)
    a.bolt(0,72,5)
    a.box(c,0,-20,w,h,20 if name=='bubble' else 9)
    a.box(DARK,0,-20,w-10,h-10,8)
    for y in range(-h//2+18,h//2-8,18):
        x=w//2-14
        if name=='truck': a.line(t,8,(-x,y-24),(0,y-15),(x,y-24))
        if name=='van':
            for i in range(-x+5,x,17): a.box(t,i,y-20,11,11,3)
        if name=='bubble':
            for i in range(-x+5,x,20): a.oval(t if i%3 else c,i,y-20,7)
        if name=='frank': a.line(t,6,*[(i,y-20+4*sin(i*.18)) for i in range(-x,x)])
        if name in ('mortgage','flightrisk'): a.line(t,5,(-x,y-22),(x,y-16))
        if name=='skipper': a.line(STEEL,6,(-x,y-20),(x,y-20))
    return a.img.crop((130*K,95*K,290*K,265*K)).resize((272,289),Image.Resampling.LANCZOS)

def save(img,key,quality=82):
    img.save(ART/(key+'.webp'),quality=quality,method=6)

def scale(img,k=1):
    return img.resize(tuple(round(n*k/K) for n in img.size),Image.Resampling.LANCZOS)

def render():
    from collections import defaultdict
    parts = json.loads(PARTS.read_text())
    MASK.mkdir(parents=True,exist_ok=True)
    for name,(rear,front,y,r,c,t) in FLEET.items():
        b,f,p = Layer(),Layer(),defaultdict(Layer)
        # Exposed trailing arms and dampers behind the independently moving wheels.
        for x in (rear,front):
            b.line(DARK,10,(x,y),(round(x*.42),-12))
            b.line(STEEL,6,(x,y),(x,5))
            for z in range(y+12,0,7):
                b.line(t,4,(x-8,z),(x+8,z+4))
        globals()[name](b,f,p,c,t)
        for old in parts.get(name,{}):
            if old not in p: (ART/f'{name}-part-{old}.webp').unlink(missing_ok=True)
        parts[name] = {}
        for side,layer in [('back',b),('body',f)]:
            save(scale(layer.img),name+'-'+side)
            scale(layer.mask,.55).save(MASK/f'{name}-{side}.png')
        for key,layer in p.items():
            l,u,right,d = layer.img.getbbox()
            x,z = round((l+right)/(2*K)),round((u+d)/(2*K))
            w,h = (round((v-u0)/K/2)+2 for u0,v in [(l,right),(u,d)])
            parts[name][key] = [(x-210)/100,(180-z)/100,w/50,h/50]
            save(scale(layer.img.crop(((x-w)*K,(z-h)*K,(x+w)*K,(z+h)*K))),f'{name}-part-{key}')
            f.img.alpha_composite(layer.img)
            f.mask.paste(0,(0,0),layer.img.getchannel('A'))
        rim = wheel(name,r,c,t)
        for side,x in [('rear',rear),('front',front)]:
            save(scale(rim),name+'-'+side)
            pos = ((210+x)*K-rim.width//2,(180-y)*K-rim.height//2)
            f.img.alpha_composite(rim,pos)
            f.mask.paste(0,pos,rim.getchannel('A'))
        for key,layer in [('back',b),('front',f)]:
            bottom = (180+r-y)*K
            rect = (15*K,bottom-320*K,405*K,bottom)
            save(scale(layer.img.crop(rect),2.3),f'big-{name}-{key}',78)
            scale(layer.mask.crop(rect),.55).save(MASK/f'big-{name}-{key}.png')
        b.img.alpha_composite(f.img)
        car = b.img.crop(b.img.getbbox())
        car.thumbnail((340,190),Image.Resampling.LANCZOS)
        card = Image.new('RGBA',(360,200))
        card.alpha_composite(car,((360-car.width)//2,198-car.height))
        save(card,'card-'+name)
        for key in ('gas','brake'): save(pedal(name,key=='gas',c,t),name+'-'+key)
    PARTS.write_text(json.dumps(dict(sorted(parts.items())),indent=1)+'\n')

if __name__ == '__main__':
    render()
