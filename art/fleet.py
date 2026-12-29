"""The two low hypercars. Each is a side view drawn from curves, in centimetres about the chassis, Y up.
The drawing also says how far each piece stands out, so it can be rendered as real, painted bodywork.
Render the same geometry into the driving layers, garage and shop card.
"""
from pathlib import Path
import json, sys, tempfile
from math import sin, cos, tau
import numpy as np
from PIL import Image, ImageDraw, ImageColor
from scipy.ndimage import binary_dilation, binary_fill_holes, distance_transform_edt, gaussian_filter
import kit

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / 'public/art'
MASK = ROOT / 'public/custom/masks'
PARTS = ROOT / 'src/config/parts.json'
K = 3
SIZE = (420*K, 360*K)
STEEL, DARK, RUBBER, WHITE = '#abb6bb', '#303841', '#202126', '#f6f3e4'
LIGHTS, GLASS = ('#a5000c','#ff1630','#f6f3e4'), ('#213644','#29303a')
# Axles, height, radius, enamel, trim.
FLEET = {
    'mortgage': (-119,120,-44,40,'#25272c','#ff770e'),
    'flightrisk': (-119,120,-44,40,'#e2e8ed','#bbfa26'),
}

class Layer:
    def __init__(self):
        self.img = Image.new('RGBA', SIZE)
        self.mask = Image.new('L', SIZE)
        self.flat = Image.new('RGB', SIZE)
        self.high = np.zeros(SIZE[::-1],np.float32)
        self.kind = np.zeros(SIZE[::-1],np.uint8)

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
        # The same piece as a solid: what it is made of, and how far it stands out.
        self.flat.paste(color,(left,top,left+w,top+h),matte)
        r,g,bl = ImageColor.getrgb(color); lum = (r+g+bl)/3
        glow = color in LIGHTS
        lift = .012 if paint else .008 if glow or lum>90 else -.022 if kind=='polygon' else -.007
        kind_ = 4 if glow else 1 if paint else 3 if color in GLASS else 2 if lum<60 else 1
        x0,y0 = max(left,0),max(top,0); part = np.s_[y0:top+h,x0:left+w]; own = np.s_[y0-top:,x0-left:]
        on = (np.asarray(matte)>127)[own]
        self.high[part] = np.where(on,(lift*np.sin(v*np.pi/2))[own],self.high[part])
        self.kind[part] = np.where(on,kind_,self.kind[part])

    def real(self,whole=None,waisted=False):
        """Renders the pieces as bodywork: the outline swells towards the camera, arches flare, the cabin leans in."""
        from cars import studio_car
        import bpy
        img = np.asarray(self.img)[...,3]
        if not img.any(): return self.img
        studio_car()
        solid = binary_fill_holes((np.asarray((whole or self).img)[...,3]>127))
        px = 100*K; d = np.minimum(distance_transform_edt(solid)/px/.2,1)
        H,W = solid.shape; z = (180-np.arange(H)[:,None]/K)/100; x = (np.arange(W)[None]/K-210)/100
        out = .2*np.sqrt(1-(1-d)**2)+.42*np.clip(-.02-z,0,.06)-.42*np.clip(z+.02,0,1)-.3*np.clip(-.42-z,0,1)
        for cx in (-1.19,1.2):
            q = np.hypot(x-cx,z+.44); out = out+.055*np.exp(-((q-.47)/.1)**2)*(z>-.5)
        if waisted:  # A sharp shoulder with the door tucked in under it, and hips over the wheels.
            line = -.11-.07*x; u = z-line
            out = out+.034*np.exp(-np.abs(u)/.05)*(np.abs(x)<1.75)-.05*np.exp(-((u+.2)/.11)**2)*np.clip(1.1-np.abs(x)/.75,0,1)
        out = gaussian_filter(out,5)+gaussian_filter(self.high,1.1)
        n = 2 if kit.QUICK else 1  # Pixels to a side of each little square.
        out = out[::n,::n]; x,z = x[:,::n],z[::n]; H,W = out.shape
        X,Z = np.broadcast_arrays(x,z); v = np.stack([X,-out,Z],-1).reshape(-1,3)
        i = np.arange(H*W).reshape(H,W); keep = binary_dilation(img>0,iterations=6)[::n,::n]
        f = np.stack([i[1:,:-1],i[1:,1:],i[:-1,1:],i[:-1,:-1]],-1)[keep[:-1,:-1]]
        used,f = np.unique(f,return_inverse=True); f = f.reshape(-1,4)
        folder = tempfile.mkdtemp()
        # Colours run a little past the edges, so nothing dark bleeds in.
        far = distance_transform_edt(img<200,return_distances=False,return_indices=True)
        flat = np.asarray(self.flat)[tuple(far)]; kinds = self.kind[tuple(far)]
        # The camera's film pales strong colours, so they go in stronger.
        a = flat.astype(float); lo,hi = a.min(-1,keepdims=True),a.max(-1,keepdims=True); rich = (hi-lo)/np.maximum(hi,1)
        a = np.where(rich>.6,a*(.82+.18*a/np.maximum(hi,1)),a); a = np.where((rich<.1)&(lo>200),a+(255-a)*.7,a)
        Image.fromarray(a.clip(0,255).astype(np.uint8)).save(folder+'/flat.png')
        finish = np.stack([np.choose(kinds,[60,45,150,8,40]),np.choose(kinds,[0,90,0,0,0]),np.where(kinds==4,np.where(flat[...,1]>99,255,40),0)],-1).astype(np.uint8)
        Image.fromarray(finish).save(folder+'/finish.png')
        m = kit.Mat('body','#808080',.3,0,Coat_Roughness=.03)
        at = m.node('CombineXYZ',X=m.math('MULTIPLY_ADD',m.axis(0),1/4.2,.5),Y=m.math('MULTIPLY_ADD',m.axis(2),1/3.6,.5))
        def tex(n,data):
            t = m.t.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'{folder}/{n}.png'); t.extension = 'EXTEND'
            if data: t.image.colorspace_settings.name = 'Non-Color'
            m.t.links.new(at,t.inputs[0]); return t.outputs[0]
        flat,finish = tex('flat',0),tex('finish',1); part = lambda k: m.node('SeparateColor',k,Color=finish)
        m.set(Base_Color=flat,Roughness=part(0),Metallic=part(1),Coat_Weight=m.math('SUBTRACT',1.0,m.math('MULTIPLY',part(0),1.5)),Emission_Color=flat,Emission_Strength=m.math('MULTIPLY',part(2),.8))
        kit.mesh('body',v[used],f[:,::-1],m.m,smooth=True)
        shot = kit.shoot('ppd-relief',4.2,3.6,density=px,pitch=0,samples=72,folder=folder,lossless=True)
        shot = np.array(shot); shot[...,3] = img
        self.img = Image.fromarray(shot)
        return self.img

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

def curve(a,b,c,d):
    return [tuple(round((1-t)**3*u+3*t*(1-t)**2*v+3*t*t*(1-t)*w+t**3*z,2)
                  for u,v,w,z in zip(a,b,c,d)) for t in np.linspace(0,1,30)]

def eased(*pts,r=8):
    """The same corners, each turned with a radius. A corner given as (x, y, r) has its own."""
    out = []; n = len(pts)
    for i,q in enumerate(pts):
        a,o,z = (np.array(pts[k%n][:2],float) for k in (i-1,i,i+1)); own = q[2] if len(q)>2 else r
        u,v = (min(own,np.hypot(*(w-o))*.48)*(w-o)/max(np.hypot(*(w-o)),1e-6) for w in (a,z))
        out += [tuple((1-t)**2*(o+u)+2*t*(1-t)*o+t*t*(o+v)) for t in np.linspace(0,1,9)]
    return out

def flightrisk(b,f,p,c,t):
    ink,glass,gap='#0d1116','#141d25','#39424b'
    back=curve((-178,9),(-120,16),(-84,31),(-30,32)); screen=curve((-30,32),(16,32),(52,13),(104,-3)); roof=back+screen
    b.shape(glass,roof+[(104,-26),(-150,-20)])
    b.line('#3d4c57',2,*curve((-44,26),(-8,28),(26,16),(70,1)))
    b.box(ink,-34,-7,13,48,6)
    b.line(ink,5,(25,-16),(14,1))
    # Body: the waist climbs from the front wheel to the tail, so the car leans into the road.
    waist=curve((-186,9),(-160,15),(-122,18),(-84,10))+curve((-84,10),(-50,3),(16,-8),(104,-3))
    front=curve((104,-3),(130,1),(158,-9),(184,-31))
    low=eased((190,-38,5),(192,-58,5),(178,-66,5),(-158,-67,10),(-176,-60,12),(-181,-30,10),(-190,0,4))
    f.shape(ink,waist+front+low); f.shape(c,waist+front+low,paint=True)
    # Dark canopy: roof rail, rear pillar and engine cover are all one black piece.
    f.line(ink,6,*roof[6:])
    f.shape(ink,back+curve((-30,32),(-48,27),(-62,18),(-70,6))+waist[30:36]+waist[29:3:-1],bevel=5)
    for k in range(4):
        x = -146+k*12
        f.line('#4a5661',1.6,*curve((x+14,13.6+k*2.0),(x+17,14.4+k*2.2),(x+20,15.6+k*2.3),(x+22,16.6+k*2.4)))
    f.line('#5a6671',1.4,*roof[12:-3])
    # Air: a tall hollow ahead of the rear wheel, tucked behind the door.
    f.shape(ink,eased((-72,4,6),(-34,-6,8),(-38,-26,18),(-68,-55,8),(-80,-50,6),(-78,-20,16)))
    f.line('#4a5661',1.5,*curve((-70,-6),(-58,-10),(-50,-14),(-46,-20)))
    f.line('#4a5661',1.5,*curve((-72,-18),(-62,-21),(-56,-26),(-54,-32)))
    # A blade of bodywork crosses it, lime along its edge.
    f.shape(c,eased((-90,-13,2),(-60,-19,20),(-24,-22,20),(-28,-28,8),(-62,-27,20),(-90,-20,2)),paint=True)
    f.line(t,1.7,*curve((-88,-13.4),(-66,-16),(-44,-20),(-27,-22.4)))
    # The dark lower half: starts at a point behind the front wheel and swallows the sill.
    f.shape(ink,curve((74,-24),(40,-34),(-10,-46),(-78,-52))+eased((-79,-66,3),(83,-66,9),r=5)+curve((82,-58),(83,-46),(80,-34),(74,-24)),bevel=6)
    f.line(t,1.7,*curve((72,-26),(38,-35.5),(-10,-47.5),(-76,-53.5)))
    f.line('#46525c',1.6,*curve((64,-40),(30,-50),(-20,-58),(-74,-60)))
    # Gaps round the door, the bonnet and the rear clip.
    f.line(gap,1,*curve((66,-7),(72,-14),(68,-22),(58,-28)))
    f.line(gap,1,*curve((-32,-5),(-28,-10),(-27,-16),(-27,-22)))
    f.line(gap,1,*curve((-160,12),(-166,2),(-168,-8),(-162,-18)))
    f.line(gap,1,*curve((104,-6),(126,-4),(150,-14),(170,-27)))
    f.line(gap,1.8,(-18,-12),(-6,-12.6))
    for x in (68,74): f.line(ink,2,*curve((x,-12),(x+2,-16),(x+1,-20),(x-2,-24)))
    p['wing'].line(ink,4,*curve((-140,14),(-142,22),(-146,30),(-160,36)))
    p['wing'].shape(ink,curve((-191,44),(-172,43),(-152,40),(-133,35))+curve((-133,35),(-146,33),(-168,34),(-191,38)),bevel=2)
    p['wing'].line(t,1.4,*curve((-189,43.4),(-172,42.4),(-152,39.4),(-137,35.8)))
    p['wing'].shape(ink,eased((-193,49,3),(-180,48,3),(-178,30,4),(-193,28,3)),bevel=2)
    # Corner intake in the nose.
    f.shape(ink,eased((160,-40,6),(182,-46,6),(191,-50,3),(191,-60,3),(158,-63,3)))
    f.line('#46525c',1.4,(166,-50),(190,-55))
    for x in (-119,120):
        arch=[(x+42.5*cos(a),-44+42.5*sin(a)) for a in np.linspace(-.55,3.7,60)]
        f.shape(ink,arch)
    # Lamp: one narrow slash of smoked glass with a single bright line through it.
    f.shape(ink,curve((148,-8),(160,-11),(172,-20),(186,-35))+curve((186,-35),(176,-32),(162,-22),(148,-8)),bevel=1)
    f.line(WHITE,1.5,*curve((151,-9.6),(162,-12.6),(173,-21.5),(184,-33.2)))
    f.line('#a5000c',3,*curve((-188,3),(-180,5),(-168,7),(-150,6)))
    f.shape(ink,eased((-185,-6),(-170,-10),(-163,-30),(-166,-54),(-180,-50),r=6))
    p['lip'].shape(ink,eased((150,-63,2),(196,-62,2),(198,-65,1),(190,-68,2),(150,-68,2)),bevel=2)
    p['mirror'].line(ink,2.4,*curve((46,-6),(42,-3),(39,0),(34,4)))
    p['mirror'].shape(c,eased((23,4),(26,9),(38,9),(41,4),(30,2),r=3))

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

def wheel(name,c,t):
    """The same five pairs of spokes, modelled."""
    import cars
    made = Path(tempfile.gettempdir())/f'ppd-{name}.webp'
    if kit.QUICK and made.exists(): return Image.open(made).convert('RGBA')
    was,cars.DENSITY,kit.OUT = kit.OUT,300,tempfile.gettempdir()
    def shot(n,w,h,**k): kit.shoot(n,w,h,density=300,folder=tempfile.gettempdir(),lossless=True,**k)
    keep,cars.shoot = cars.shoot,shot
    dark = name=='mortgage'
    cars.wheel('ppd-'+name,.4,.13,cars.alloy('#5a5e67' if dark else '#d9dee4',5,.29 if dark else .17,'#ff6a00' if dark else '#dc2a12',nuts=True),.84,30,.79,.005)
    cars.shoot,kit.OUT = keep,was
    return Image.open(Path(tempfile.gettempdir())/f'ppd-{name}.webp').convert('RGBA')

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
        if len(sys.argv)>1 and name not in sys.argv: continue
        b,f,p = Layer(),Layer(),defaultdict(Layer)
        # Exposed trailing arms and dampers behind the independently moving wheels.
        for x in (rear,front):
            b.line(DARK,10,(x,y),(round(x*.42),-12))
            b.line(STEEL,6,(x,y),(x,-12))
            for z in range(y+12,-14,7):
                b.line(t,4,(x-8,z),(x+8,z+4))
        globals()[name](b,f,p,c,t)
        for layer in (b,f,*p.values()): layer.real(waisted=name=='flightrisk')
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
        rim = wheel(name,c,t)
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
    # Others may have added their cars in the meantime.
    parts = {**json.loads(PARTS.read_text()),**{n: parts[n] for n in FLEET if len(sys.argv)<2 or n in sys.argv}}
    PARTS.write_text(json.dumps(dict(sorted(parts.items())),indent=1)+'\n')

if __name__ == '__main__':
    render()
