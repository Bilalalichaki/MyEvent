"""App icon banata hai (assets/ folder mein). Android build ke waqt chalta hai."""
import os
from PIL import Image, ImageDraw

S = 1024
BLUE = (26, 115, 232, 255)
WHITE = (255, 255, 255, 255)
SOFT = (208, 226, 252, 255)

os.makedirs('assets', exist_ok=True)

bg = Image.new('RGBA', (S, S), BLUE)
bg.save('assets/icon-background.png')

fg = Image.new('RGBA', (S, S), (0, 0, 0, 0))
d = ImageDraw.Draw(fg)
x0, y0, x1, y1 = 290, 320, 734, 744
d.rounded_rectangle((x0, y0, x1, y1), radius=70, fill=WHITE)
d.rounded_rectangle((x0, y0, x1, y0 + 130), radius=70, fill=SOFT)
d.rectangle((x0, y0 + 70, x1, y0 + 130), fill=SOFT)
for cx in (410, 614):
    d.rounded_rectangle((cx - 24, 268, cx + 24, 380), radius=24, fill=WHITE)
pts = [(408, 575), (480, 647), (620, 490)]
d.line(pts, fill=BLUE, width=58, joint='curve')
for p in (pts[0], pts[-1]):
    d.ellipse((p[0] - 29, p[1] - 29, p[0] + 29, p[1] + 29), fill=BLUE)
fg.save('assets/icon-foreground.png')

Image.alpha_composite(bg, fg).save('assets/icon-only.png')
print('icon ready')
