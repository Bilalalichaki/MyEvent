"""MyEvent logo assets (source: assets-src/logo-source.png). Android icon/splash + in-app animated layers.
Chalane ka tareeqa: python3 make_logo.py   (Pillow chahiye)"""
import os
from PIL import Image, ImageDraw, ImageFilter

SRC = 'assets-src/logo-source.png'
im = Image.open(SRC).convert('RGB')
# artwork bounds in the source image (measured once; shadow and tile edge excluded)
box = (136, 135, 1148, 968)
artwork = im.crop(box)  # white background, artwork inside
W, H = artwork.size
# soften the corners of the crop so no remnant of the source tile edge shows
_cm = Image.new('L', (W, H), 0)
ImageDraw.Draw(_cm).rounded_rectangle((0, 0, W - 1, H - 1), radius=110, fill=255)
_white = Image.new('RGB', (W, H), (255, 255, 255))
artwork = Image.composite(artwork, _white, _cm)
print('art box', box, artwork.size)

def tile(size, art_frac, radius_frac=0.22, bg=(255, 255, 255), transparent_corners=True):
    """white rounded tile with the artwork centred"""
    S = size * 2
    t = Image.new('RGBA', (S, S), (0, 0, 0, 0) if transparent_corners else bg + (255,))
    m = Image.new('L', (S, S), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, S - 1, S - 1), radius=int(S * radius_frac), fill=255)
    base = Image.new('RGBA', (S, S), bg + (255,))
    t.paste(base, (0, 0), m if transparent_corners else None)
    k = S * art_frac / max(W, H)
    aw, ah = int(W * k), int(H * k)
    ar = artwork.resize((aw, ah), Image.LANCZOS)
    t.paste(ar, ((S - aw) // 2, (S - ah) // 2))
    if transparent_corners:
        t.putalpha(Image.composite(t.getchannel('A'), Image.new('L', (S, S), 0), m))
    return t.resize((size, size), Image.LANCZOS), (S - aw) // 2 / S, (S - ah) // 2 / S, aw / S, ah / S

os.makedirs('assets', exist_ok=True)
os.makedirs('img', exist_ok=True)

# ---- Android icon (adaptive): full-bleed white, artwork inside the safe zone ----
icon, *_ = tile(1024, 0.70, transparent_corners=False)
icon.convert('RGB').save('assets/icon-only.png')
Image.new('RGB', (1024, 1024), (255, 255, 255)).save('assets/icon-background.png')
fg = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0))
k = 1024 * 0.56 / max(W, H)
ar = artwork.convert('RGBA').resize((int(W * k), int(H * k)), Image.LANCZOS)
fg.paste(ar, ((1024 - ar.width) // 2, (1024 - ar.height) // 2))  # opaque on white (white adaptive background)
fg.save('assets/icon-foreground.png')

# ---- splash ----
def splash(path, bg):
    s = Image.new('RGB', (2732, 2732), bg)
    t, *_ = tile(900, 0.70)
    s.paste(t, ((2732 - 900) // 2, (2732 - 900) // 2), t)
    s.save(path)
splash('assets/splash.png', (246, 245, 240))
splash('assets/splash-dark.png', (13, 15, 18))

# ---- in-app layers (web) ----
T = 512
logo, ox, oy, aw, ah = tile(T, 0.72)
logo.save('img/logo.png', optimize=True)

def circ(cx, cy, r, name):
    """crop a circle from the original source, mapped to tile coordinates"""
    k2 = T * 2 * 0.72 / max(W, H) / 2  # source px -> tile px
    ax = ox * T + (cx - box[0]) * k2
    ay = oy * T + (cy - box[1]) * k2
    rr = r * k2
    S = 4
    c = logo.crop((int(ax - rr), int(ay - rr), int(ax + rr), int(ay + rr)))
    m = Image.new('L', (c.width * S, c.height * S), 0)
    ImageDraw.Draw(m).ellipse((0, 0, c.width * S - 1, c.height * S - 1), fill=255)
    m = m.resize(c.size, Image.LANCZOS)
    c.putalpha(m)
    c.save(f'img/{name}.png', optimize=True)
    print(name, 'left %.2f%% top %.2f%% size %.2f%%' % ((ax - rr) / T * 100, (ay - rr) / T * 100, 2 * rr / T * 100))

circ(1025, 265, 124, 'logo-bell')
circ(867, 750, 112, 'logo-29')
print('ok')
