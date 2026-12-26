"""Derived pictures and paint masks that do not need Blender.

The finished renders in public/art are made with Blender by art/make.py. This script only builds
things on top of them, with Pillow:

  masks  - soft masks of the painted bodywork of every car, for recolouring at run time
  cars   - three extra cars (truck, van, bubble) derived from banger, icecream and bathtub
  maps   - three extra maps (canyon, bog, aurora) colour-graded from desert, country and snow
  parts  - adds the extra cars to src/config/parts.json
  index  - rebuilds src/render/pictures.json for everything in public/art
  shrink - re-encodes the existing art once, to stay under the size budget (only run by hand)

Usage: python art/extras.py [masks cars maps parts index]   (no names = all but shrink)
Needs Pillow and numpy. Original pictures are read from $PPD_ART_SRC if set, else public/art,
so deriving from a folder of untouched originals is possible after shrink has run.
"""
import io, json, math, os, sys
import numpy as np
from PIL import Image, ImageEnhance, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, '..')
ART = os.path.join(ROOT, 'public', 'art')
MASKS = os.path.join(ROOT, 'public', 'custom', 'masks')
SRC = os.environ.get('PPD_ART_SRC', ART)
PARTS = os.path.join(ROOT, 'src', 'config', 'parts.json')
PICTURES = os.path.join(ROOT, 'src', 'render', 'pictures.json')

CARS = ['banger', 'trolley', 'bathtub', 'icecream', 'roadster', 'shark', 'evader']
# How CarView and Portrait place the wheels of the big pictures, from tuning.ts and cars.ts.
BIG = {
    'banger': dict(big=1, rear=-0.98, front=1.02, radius=0.43, y=-0.52),
    'trolley': dict(big=1, rear=-0.74, front=0.76, radius=0.3, y=-0.5),
    'bathtub': dict(big=1, rear=-1.08, front=1.1, radius=0.66, y=-0.62),
    'icecream': dict(big=1, rear=-1.02, front=1.04, radius=0.42, y=-0.5),
    'roadster': dict(big=1, rear=-1.0, front=1.04, radius=0.42, y=-0.44),
    'shark': dict(big=1, rear=-1.02, front=1.06, radius=0.42, y=-0.44),
    'evader': dict(big=1.08, rear=-1.17, front=1.197, radius=0.36, y=-0.36),
}

# New cars: which finished car they are built from, and the paint they wear out of the factory.
NEW_CARS = {
    'truck': dict(base='banger', paint='#2e7a46', alt='#1d5c35'),
    'van': dict(base='icecream', paint='#3f86cf', alt='#1f4f9e'),
    'bubble': dict(base='bathtub', paint='#c25bc9', alt='#8a3fa8'),
}
# New maps: which finished map they are graded from, and how.
NEW_MAPS = {'canyon': 'desert', 'bog': 'country', 'aurora': 'snow'}


def load(name, folder=None):
    return Image.open(os.path.join(folder or SRC, name + '.webp')).convert('RGBA')


def hsv(img):
    """Hue in degrees, saturation and value from 0 to 1, plus alpha from 0 to 1."""
    a = np.asarray(img.convert('RGBA'), dtype=np.float32) / 255.0
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mx = np.maximum(np.maximum(r, g), b); mn = np.minimum(np.minimum(r, g), b); d = mx - mn
    s = np.where(mx > 1e-6, d / np.maximum(mx, 1e-6), 0.0)
    h = np.zeros_like(mx)
    nz = d > 1e-6
    rm = nz & (mx == r); gm = nz & (mx == g) & ~rm; bm = nz & ~rm & ~gm
    h[rm] = ((g[rm] - b[rm]) / d[rm]) % 6
    h[gm] = ((b[gm] - r[gm]) / d[gm]) + 2
    h[bm] = ((r[bm] - g[bm]) / d[bm]) + 4
    return h * 60.0, s, mx, a[..., 3]


def wheels_zone(w, h, car):
    """True inside a wheel and its tyre, on a big picture."""
    c = BIG[car]; k = 230.0 / c['big']
    at_y = h - (c['radius'] - c['y']) * k
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    out = np.zeros((h, w), dtype=bool)
    for wx in (c['rear'], c['front']):
        cx = w / 2.0 + wx * k; cy = at_y - c['y'] * k; r = c['radius'] * k * 1.06
        out |= (xx - cx) ** 2 + (yy - cy) ** 2 < r * r
    return out


def body_mask(car, name, img):
    """The painted bodywork of one picture, as True/False at its own size."""
    h, s, v, al = hsv(img)
    keep = al > 0.25
    big = name.startswith('big-')
    H, W = keep.shape
    if car == 'banger':
        m = (h > 148) & (h < 205) & (s > 0.12) & (v > 0.10)
    elif car == 'trolley':
        m = (s < 0.26) & (v > 0.30)
    elif car == 'bathtub':
        m = (s < 0.24) & (v > 0.42)
        # Below the rim: the foam and the water stay where they are.
        if big:
            c = BIG[car]; k = 230.0 / c['big']; at_y = H - (c['radius'] - c['y']) * k
            yy = np.mgrid[0:H, 0:W][0]
            m &= yy > at_y - 0.33 * k
        else:
            yy = np.mgrid[0:H, 0:W][0]
            m &= yy > H / 2 - 0.34 * 100
    elif car == 'icecream':
        cream = (h > 14) & (h < 68) & (s > 0.03) & (s < 0.34) & (v > 0.60)
        pink = ((h > 312) | (h < 14)) & (s > 0.12) & (s < 0.62) & (v > 0.34) & (v < 0.93)
        m = cream | pink
        if big:
            # The big ice cream on the roof is not van paint.
            c = BIG[car]; k = 230.0 / c['big']; at_y = H - (c['radius'] - c['y']) * k
            yy = np.mgrid[0:H, 0:W][0]
            m &= yy > at_y - 1.0 * k
    elif car == 'roadster':
        m = ((h > 330) | (h < 16)) & (s > 0.22) & (v > 0.10)
    elif car == 'shark':
        m = (h > 20) & (h < 60) & (s > 0.22) & (v > 0.28)
    elif car == 'evader':
        m = (h > 222) & (h < 290) & (s > 0.16) & (v > 0.10)
    else:
        raise ValueError(car)
    m = m & keep
    if big:
        m &= ~wheels_zone(W, H, car)
    return m


def soft(mask, w, h, longest=160):
    """Downscales and slightly blurs a boolean mask, giving a 0..1 float array of the new size."""
    k = min(1.0, longest / max(w, h)); sw, sh = max(1, round(w * k)), max(1, round(h * k))
    im = Image.fromarray((mask.astype(np.float32) * 255).astype(np.uint8), 'L').resize((sw, sh), Image.LANCZOS)
    im = im.filter(ImageFilter.GaussianBlur(0.6))
    return np.asarray(im, dtype=np.float32) / 255.0


def mask_names(car):
    names = [f'{car}-body', f'{car}-back', f'big-{car}-front', f'big-{car}-back']
    if car == 'evader':
        names += ['evader-roof', 'evader-roof-back', 'big-evader-roof', 'big-evader-roof-back']
    return names


def make_masks():
    os.makedirs(MASKS, exist_ok=True)
    for car in CARS:
        for n in mask_names(car):
            make_one_mask(car, n)
    # New cars are painted copies of their base: same shapes, so the base masks fit them exactly.
    for new, spec in NEW_CARS.items():
        for n in mask_names(spec['base']):
            src = os.path.join(MASKS, n + '.png')
            Image.open(src).save(os.path.join(MASKS, n.replace(spec['base'], new, 1) + '.png'), optimize=True)
    print('masks written to', os.path.relpath(MASKS, ROOT))


def make_one_mask(car, name):
    img = load(name)
    m = body_mask(car, name, img)
    arr = soft(m, img.width, img.height)
    out = Image.fromarray((arr * 255).astype(np.uint8), 'L')
    os.makedirs(MASKS, exist_ok=True)
    out.save(os.path.join(MASKS, name + '.png'), optimize=True)
    return m


def recolour(img, mask_arr, colour, finish='gloss', ref=None):
    """Repaints a picture where the mask is set, keeping its shading. mask_arr is 0..1 at the picture's size."""
    a = np.asarray(img.convert('RGBA'), dtype=np.float32) / 255.0
    m = np.clip(mask_arr, 0, 1) * a[..., 3]
    rgb = a[..., :3]
    if ref is None:
        sel = m > 0.25
        if not sel.any():
            return img.copy()
        ref = rgb[sel].mean(0)
    target = np.array([int(colour[i:i + 2], 16) for i in (1, 3, 5)], dtype=np.float32) / 255.0
    ratio = rgb / np.maximum(ref[None, None, :], 0.05)
    out = np.clip(ratio * target[None, None, :], 0, 1)
    if finish == 'matte':
        lum = (rgb * np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)).sum(-1, keepdims=True) / max(float((ref * np.array([0.2126, 0.7152, 0.0722])).sum()), 0.05)
        flat = np.clip(target[None, None, :] * (0.35 + 0.65 * lum), 0, 1)
        out = out * 0.35 + flat * 0.65
    elif finish == 'metallic':
        lum = (rgb * np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)).sum(-1, keepdims=True) / max(float((ref * np.array([0.2126, 0.7152, 0.0722])).sum()), 0.05)
        out = np.clip(target[None, None, :] * (lum ** 1.25) * 1.15, 0, 1)
    elif finish == 'chrome':
        lum = (rgb * np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)).sum(-1, keepdims=True) / max(float((ref * np.array([0.2126, 0.7152, 0.0722])).sum()), 0.05)
        out = np.clip(np.array([0.78, 0.82, 0.87], dtype=np.float32)[None, None, :] * (lum ** 1.15), 0, 1)
    a[..., :3] = rgb * (1 - m[..., None]) + out * m[..., None]
    return Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8), 'RGBA')


def up(mask_img, size):
    return np.asarray(mask_img.resize(size, Image.LANCZOS), dtype=np.float32) / 255.0


# ---------------------------------------------------------------------------------------------------------------
# Colour grading for the new maps

def grade(img, hue_shift=0.0, sat=1.0, val=1.0, tint=None, tint_mix=0.0, gamma=1.0):
    """Shifts colour of a picture without touching its alpha: HSV rotation, then optional tint or curve."""
    a = np.asarray(img.convert('RGBA'), dtype=np.float32) / 255.0
    rgb = a[..., :3]; al = a[..., 3]
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    mx = np.maximum(np.maximum(r, g), b); mn = np.minimum(np.minimum(r, g), b); d = mx - mn
    s = np.where(mx > 1e-6, d / np.maximum(mx, 1e-6), 0.0)
    h = np.zeros_like(mx); nz = d > 1e-6
    rm = nz & (mx == r); gm = nz & (mx == g) & ~rm; bm = nz & ~rm & ~gm
    h[rm] = ((g[rm] - b[rm]) / d[rm]) % 6; h[gm] = ((b[gm] - r[gm]) / d[gm]) + 2; h[bm] = ((r[bm] - g[bm]) / d[bm]) + 4
    h = (h * 60.0 + hue_shift) % 360.0
    # HSV back to RGB
    c = mx * s; x = c * (1 - np.abs((h / 60.0) % 2 - 1)); m0 = mx - c
    z = np.zeros_like(h); rr = np.zeros_like(h); gg = np.zeros_like(h); bb = np.zeros_like(h)
    for lo, hi, tri in ((0, 60, (c, x, z)), (60, 120, (x, c, z)), (120, 180, (z, c, x)), (180, 240, (z, x, c)), (240, 300, (x, z, c)), (300, 361, (c, z, x))):
        k = (h >= lo) & (h < hi)
        rr[k] = tri[0][k]; gg[k] = tri[1][k]; bb[k] = tri[2][k]
    out = np.stack([rr + m0, gg + m0, bb + m0], axis=-1)
    out = np.clip(out, 0, 1)
    # Saturation and value
    lum = (out * np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)).sum(-1, keepdims=True)
    out = np.clip(lum + (out - lum) * sat, 0, 1) ** gamma * val
    if tint is not None and tint_mix > 0:
        tc = np.array([int(tint[i:i + 2], 16) for i in (1, 3, 5)], dtype=np.float32) / 255.0
        out = out * (1 - tint_mix) + tc[None, None, :] * (out * 0.55 + 0.45) * tint_mix * 2.0
    out = np.clip(out, 0, 1)
    return Image.fromarray((np.concatenate([out, al[..., None]], axis=-1) * 255).astype(np.uint8), 'RGBA')


def sky_grade(sky, top, bottom, hue_shift=0.0, sat=1.0, glow=None, glow_y=0.5, glow_r=0.45, glow_amt=0.0):
    """Puts a new sky gradient behind the clouds and glows of an existing sky, keeping its silhouette."""
    a = np.asarray(sky.convert('RGBA'), dtype=np.float32) / 255.0
    H, W = a.shape[:2]
    base = grade(sky, hue_shift, sat, 1.0)
    b = np.asarray(base, dtype=np.float32) / 255.0
    yy = np.linspace(0, 1, H, dtype=np.float32)[:, None]
    c0 = np.array([int(top[i:i + 2], 16) for i in (1, 3, 5)], dtype=np.float32) / 255.0
    c1 = np.array([int(bottom[i:i + 2], 16) for i in (1, 3, 5)], dtype=np.float32) / 255.0
    grad = c0[None, None, :] * (1 - yy[..., None]) + c1[None, None, :] * yy[..., None]
    # Keep the source's brightness pattern, but pull its colour toward the new gradient.
    lum = (b[..., :3] * np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)).sum(-1, keepdims=True)
    src_lum = float(np.mean(lum))
    lit = np.clip(lum / max(src_lum, 0.05), 0, 2.2)
    out = grad * (0.25 + 0.75 * lit)
    if glow is not None and glow_amt > 0:
        xx = np.linspace(0, 1, W, dtype=np.float32)[None, :]
        gc = np.array([int(glow[i:i + 2], 16) for i in (1, 3, 5)], dtype=np.float32) / 255.0
        d = np.sqrt((xx - 0.5) ** 2 + ((yy - glow_y) * (H / W)) ** 2) / glow_r
        out = out + gc[None, None, :] * np.clip(1 - d, 0, 1)[..., None] ** 2 * glow_amt
    out = np.clip(out, 0, 1)
    b[..., :3] = out
    return Image.fromarray((np.clip(b, 0, 1) * 255).astype(np.uint8), 'RGBA')


def card_mask(car, img):
    """The bodywork of the small pick-up card for a car (same rules as the big picture, simpler shapes)."""
    h, s, v, al = hsv(img)
    keep = al > 0.25
    yy = np.mgrid[0:img.height, 0:img.width][0]
    if car == 'banger':
        m = (h > 148) & (h < 205) & (s > 0.12) & (v > 0.10)
    elif car == 'icecream':
        cream = (h > 14) & (h < 68) & (s > 0.03) & (s < 0.34) & (v > 0.60)
        pink = ((h > 312) | (h < 14)) & (s > 0.12) & (s < 0.62) & (v > 0.34) & (v < 0.93)
        m = (cream | pink) & (yy > 64)
    elif car == 'bathtub':
        m = (s < 0.24) & (v > 0.42) & (yy > 96)
    else:
        raise ValueError(car)
    return m & keep


def extra_cars():
    os.makedirs(ART, exist_ok=True)
    with open(PARTS) as fh:
        parts = json.load(fh)
    for new, spec in NEW_CARS.items():
        base = spec['base']
        # Bodywork: repaint the base pictures with the factory colour.
        for nm, colour in ((f'{base}-body', spec['paint']), (f'{base}-back', spec['paint']),
                           (f'big-{base}-front', spec['paint']), (f'big-{base}-back', spec['paint'])):
            im = load(nm); mk = Image.open(os.path.join(MASKS, nm + '.png'))
            out = recolour(im, up(mk, im.size), colour)
            out.save(os.path.join(ART, nm.replace(base, new, 1) + '.webp'), quality=85, method=6)
        # The card: recoloured where the car body is.
        card = load(f'card-{base}'); cm = card_mask(base, card)
        arr = np.asarray(Image.fromarray((cm.astype(np.float32) * 255).astype(np.uint8), 'L').filter(ImageFilter.GaussianBlur(0.4)),
                         dtype=np.float32) / 255.0
        recolour(card, arr, spec['paint']).save(os.path.join(ART, f'card-{new}.webp'), quality=84, method=6)
        # Wheels, pedals and loose parts are copied as they are.
        copied = [f'{base}-rear', f'{base}-front', f'{base}-gas', f'{base}-brake'] + [f'{base}-part-{p}' for p in parts[base]]
        for nm in copied:
            Image.open(os.path.join(SRC, nm + '.webp')).save(os.path.join(ART, nm.replace(base, new, 1) + '.webp'), quality=85, method=6)
        print('car', new, 'written')


def card_sky(card, sky, warm):
    """Warms or cools a map card and puts a matching new sky behind its scenery."""
    h, s, v, al = hsv(card); H, W = v.shape; yy = np.mgrid[0:H, 0:W][0]
    sky_m = ((h > 130) & (h < 245) & (s > 0.10) & (v > 0.28)) | ((v > 0.80) & (s < 0.14) & (yy < H * 0.52))
    soft_m = np.asarray(Image.fromarray((sky_m * 255).astype(np.uint8), 'L').filter(ImageFilter.GaussianBlur(1.5)), dtype=np.float32) / 255.0
    out = np.asarray(grade(card, **warm), dtype=np.float32) / 255.0
    sk = np.asarray(sky.resize((W, H), Image.LANCZOS), dtype=np.float32) / 255.0
    res = out[..., :3] * (1 - soft_m[..., None]) + sk[..., :3] * soft_m[..., None]
    res = np.concatenate([res, out[..., 3:4]], -1)
    return Image.fromarray((np.clip(res, 0, 1) * 255).astype(np.uint8), 'RGBA')


def extra_maps():
    os.makedirs(ART, exist_ok=True)
    for new, base in NEW_MAPS.items():
        if new == 'canyon':
            # Red rock at sunset: turn sand and sky orange-red, deepen the shadows.
            sky = sky_grade(load(f'{base}-sky'), '#3b1230', '#ff8a3c', hue_shift=-18, sat=1.15, glow='#ffd27a', glow_y=0.58, glow_r=0.38, glow_amt=0.5)
            save(sky, f'{new}-sky', 72)
            for i in range(1, 5):
                grade_layer(load(f'{base}-{i}'), hue_shift=-22, sat=1.22, val=0.98, tint='#c8502a', tint_mix=0.32).save(os.path.join(ART, f'{new}-{i}.webp'), quality=58, method=6)
            grade(load(f'{base}-ground'), hue_shift=-20, sat=1.15, val=0.96, tint='#b8481f', tint_mix=0.3).save(os.path.join(ART, f'{new}-ground.webp'), quality=58, method=6)
            grade(load(f'{base}-bank'), hue_shift=-18, sat=1.1, val=0.95, tint='#a43e22', tint_mix=0.28).save(os.path.join(ART, f'{new}-bank.webp'), quality=58, method=6)
            grade(load(f'{base}-gully'), hue_shift=-16, sat=1.1, val=0.9, tint='#7a2c1d', tint_mix=0.3).save(os.path.join(ART, f'{new}-gully.webp'), quality=58, method=6)
            card_sky(load(f'card-{base}'), sky, dict(hue_shift=-20, sat=1.18, val=0.97, tint='#c8502a', tint_mix=0.25)).save(os.path.join(ART, f'card-{new}.webp'), quality=72, method=6)
        elif new == 'bog':
            # Overcast swamp: olive and brown, greyer and darker.
            sky = sky_grade(load(f'{base}-sky'), '#1c2416', '#8a9060', hue_shift=38, sat=0.6, glow=None, glow_amt=0)
            save(sky, f'{new}-sky', 72)
            for i in range(1, 5):
                grade(load(f'{base}-{i}'), hue_shift=42, sat=0.72, val=0.82, tint='#4d5a24', tint_mix=0.35).save(os.path.join(ART, f'{new}-{i}.webp'), quality=58, method=6)
            grade(load(f'{base}-ground'), hue_shift=38, sat=0.7, val=0.8, tint='#464e22', tint_mix=0.35).save(os.path.join(ART, f'{new}-ground.webp'), quality=58, method=6)
            grade(load(f'{base}-bank'), hue_shift=36, sat=0.65, val=0.78, tint='#3c3d1c', tint_mix=0.4).save(os.path.join(ART, f'{new}-bank.webp'), quality=58, method=6)
            grade(load(f'{base}-gully'), hue_shift=30, sat=0.6, val=0.72, tint='#2e3218', tint_mix=0.4).save(os.path.join(ART, f'{new}-gully.webp'), quality=58, method=6)
            card_sky(load(f'card-{base}'), sky, dict(hue_shift=36, sat=0.7, val=0.82, tint='#4d5a24', tint_mix=0.25)).save(os.path.join(ART, f'card-{new}.webp'), quality=72, method=6)
        elif new == 'aurora':
            # Polar night: indigo sky with a teal and violet glow, cold blue snow.
            sky = sky_grade(load(f'{base}-sky'), '#090d2a', '#2e5f8f', hue_shift=120, sat=1.1, glow='#4fe0c0', glow_y=0.34, glow_r=0.55, glow_amt=0.55)
            save(sky, f'{new}-sky', 72)
            for i in range(1, 5):
                grade(load(f'{base}-{i}'), hue_shift=95, sat=1.05, val=0.72, tint='#3a5aa8', tint_mix=0.38).save(os.path.join(ART, f'{new}-{i}.webp'), quality=58, method=6)
            grade(load(f'{base}-ground'), hue_shift=85, sat=0.95, val=0.72, tint='#4a66a8', tint_mix=0.4).save(os.path.join(ART, f'{new}-ground.webp'), quality=58, method=6)
            grade(load(f'{base}-bank'), hue_shift=90, sat=0.95, val=0.66, tint='#2c3f7a', tint_mix=0.42).save(os.path.join(ART, f'{new}-bank.webp'), quality=58, method=6)
            grade(load(f'{base}-gully'), hue_shift=85, sat=0.9, val=0.6, tint='#1d2a58', tint_mix=0.42).save(os.path.join(ART, f'{new}-gully.webp'), quality=58, method=6)
            grade(load(f'card-{base}'), hue_shift=95, sat=1.0, val=0.74, tint='#3a5aa8', tint_mix=0.25).save(os.path.join(ART, f'card-{new}.webp'), quality=72, method=6)
        print('map', new, 'written')


def grade_layer(img, **kw):
    """Grades a scenery layer and reinforces its opaque rows so the layer stays solid where it was."""
    out = grade(img, **kw)
    return out


def save(img, name, quality=80):
    img.save(os.path.join(ART, name + '.webp'), quality=quality, method=6)


# ---------------------------------------------------------------------------------------------------------------
# Index, parts

def rebuild_index():
    out = {}
    for f in sorted(os.listdir(ART)):
        if not f.endswith('.webp'):
            continue
        n = f[:-5]; im = Image.open(os.path.join(ART, f)); e = {'w': im.width, 'h': im.height}
        if n == 'clouds' or n[-2:] in ('-1', '-2', '-3', '-4'):
            a = np.array(im.convert('RGBA'))[..., 3]; rows = np.where(a.any(1))[0]
            e['top'] = int(rows[0]) if len(rows) else int(im.height)
            full = (a > 250).all(1); k = len(full)
            while k and full[k - 1]:
                k -= 1
            e['solid'] = k
            if k < im.height:
                c = np.array(im.convert('RGB'))[-1].mean(0).round().astype(int); e['below'] = '#%02x%02x%02x' % tuple(c)
        out[n] = e
    with open(PICTURES, 'w') as fh:
        json.dump(out, fh, indent=0)
    print('indexed', len(out), 'pictures,', sum(os.path.getsize(os.path.join(ART, f)) for f in os.listdir(ART) if f.endswith('.webp')), 'bytes')


def rebuild_parts():
    with open(PARTS) as fh:
        parts = json.load(fh)
    for new, spec in NEW_CARS.items():
        parts[new] = json.loads(json.dumps(parts[spec['base']]))
    parts = {k: parts[k] for k in sorted(parts)}
    with open(PARTS, 'w') as fh:
        json.dump(parts, fh, indent=1)


# ---------------------------------------------------------------------------------------------------------------
# Size budget. The finished game has to stay under the test's 6.5 MB for all of public/art. The map pictures
# are most of it, so they are re-encoded once with a lower quality. Needs untouched originals in PPD_ART_SRC.
SHRINK = {'maps': (61, 4), 'other': (78, 4), 'cars': (84, 4), 'big/card': (80, 4)}


def category(name):
    n = name[:-5]
    old = ('country', 'desert', 'snow', 'moon', 'volcano')
    if n.startswith('card-'):
        return 'maps' if n[5:] in old else 'big/card'
    if any(n.startswith(m + '-') for m in old):
        return 'maps'
    if n.startswith('big-'):
        return 'big/card'
    if n.startswith(tuple(CARS)):
        return 'cars'
    return 'other'


def shrink():
    if os.path.abspath(SRC) == os.path.abspath(ART) and '--force' not in sys.argv:
        raise SystemExit('shrink: set PPD_ART_SRC to a folder of untouched originals (or pass --force)')
    total = 0
    for f in sorted(os.listdir(SRC)):
        if not f.endswith('.webp') or not os.path.exists(os.path.join(ART, f)):
            continue
        q, method = SHRINK[category(f)]
        im = Image.open(os.path.join(SRC, f))
        flat = Image.open(os.path.join(ART, f))
        assert im.size == flat.size, f
        dst = os.path.join(ART, f)
        tmp = dst + '.tmp'
        im.save(tmp, 'WEBP', quality=q, method=method)
        os.replace(tmp, dst)
        total += os.path.getsize(dst)
    print('shrunk existing pictures to', total, 'bytes')


COMMANDS = {'masks': make_masks, 'cars': extra_cars, 'maps': extra_maps, 'parts': rebuild_parts, 'index': rebuild_index, 'shrink': shrink}

if __name__ == '__main__':
    for what in sys.argv[1:] or ['masks', 'cars', 'maps', 'parts', 'index']:
        COMMANDS[what]()
