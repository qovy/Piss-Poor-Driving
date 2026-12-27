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
    'chiron': (-119,120,-44,40,'#167edd','#66dbff'),
    'jesko': (-119,120,-44,40,'#e2e8ed','#bbfa26'),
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

def hypercar(b,f,p,c,t,wing):
    cockpit(b,-15,8,24,46,t)
    carbon = '#141c29'
    b.shape('#50869b',[(-102,25),(-48,65),(11,66),(90,18)],alpha=165)
    b.line(carbon,6,(-103,24),(-50,65),(10,66),(90,18))
    b.line(WHITE,2,(20,57),(61,33))
    f.shape(c,[(-176,16),(-143,29),(-97,32),(-61,22),(32,19),(113,21),
               (157,9),(177,-9),(170,-29),(-159,-29),(-177,-7)],paint=True)
    for x in (-119,120):
        f.oval(carbon,x,-39,45,49)
    f.shape(carbon,[(-76,-23),(78,-23),(84,-34),(-85,-34)])
    f.line(t,3,(-80,-28),(75,-28))
    if wing:
        f.shape(carbon,[(-83,20),(-27,10),(-59,-21),(-77,-23)])
        f.line(t,4,(-78,-22),(-26,10),(56,16))
        f.shape(c,[(-60,-23),(64,8),(78,3),(66,-21)],paint=True)
        for x in (-144,-133,-122): f.line(carbon,4,(x,19),(x+7,25))
        p['wing'].line(carbon,7,(-145,23),(-164,57))
        p['wing'].shape(carbon,[(-189,66),(-132,57),(-137,50),(-184,54)])
        p['wing'].line(t,3,(-188,63),(-139,55))
        f.line(t,4,(100,18),(140,11),(157,5))
        f.line(WHITE,6,(145,7),(171,-6))
    else:
        f.shape('#112442',[(-177,16),(-138,30),(-95,32),(-51,25),(-72,-5),(-154,3),(-175,-11)])
        f.shape(carbon,[(-74,22),(-36,16),(-58,-18),(-75,-21)])
        f.line(STEEL,5,(5,66),(-32,66),(-59,57),(-76,36),(-80,9),(-74,-11),(-58,-23),(10,-24))
        f.line('#54ccff',3,(-53,15),(91,18))
        for x in range(141,169,7): f.box(WHITE,x,7-(x-141)*.38,6,6,1)
        p['tail'].box(carbon,-155,24,43,6)
        p['tail'].box('#ff2344',-170,19,15,4)
    f.box(STEEL,-19,10,11,3)
    f.box('#ff283f',-169,9,15,6)
    f.shape(carbon,[(153,-9),(175,-10),(174,-26),(162,-26)])
    p['lip'].shape(carbon,[(159,-25),(184,-25),(183,-30),(157,-32)])
    p['mirror'].line(carbon,4,(47,17),(36,30))
    p['mirror'].box(t,34,32,18,8)

def chiron(b,f,p,c,t): hypercar(b,f,p,c,t,False)
def jesko(b,f,p,c,t): hypercar(b,f,p,c,t,True)

def wheel(name,r,c,t):
    a = Layer()
    a.oval(RUBBER,0,0,r*.96)
    count = dict(chiron=36,jesko=32,truck=16,van=26,bubble=12,frank=34,skipper=20)[name]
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
        elif name in ('chiron','jesko'):
            a.line(STEEL if name=='chiron' else t,4,(0,0),(x*1.45-y*.28,y*1.45+x*.28))
            a.line(WHITE,2,(x*.6,y*.6),(x*1.44+y*.28,y*1.44-x*.28))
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
        if name in ('chiron','jesko'): a.line(t,5,(-x,y-22),(x,y-16))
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
