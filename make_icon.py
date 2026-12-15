"""App icon banata hai (assets/ folder mein). Android build ke waqt chalta hai."""
import math,sys,os
from PIL import Image, ImageDraw
SS=2
def grad(n,c1,c2,c3):
    im=Image.new('RGB',(n,n)); px=im.load()
    for y in range(n):
        for x in range(n):
            t=(x*0.3+y*0.7)/n
            a,b,u=(c1,c2,t/0.7) if t<0.7 else (c2,c3,(t-0.7)/0.3)
            px[x,y]=tuple(int(a[i]+(b[i]-a[i])*u) for i in range(3))
    return im
def mark(n, R, r, w, color=(255,255,255,255), hole=(0,0,0,0)):
    """returns RGBA layer of aperture mark on n x n"""
    m=Image.new('L',(n,n),0); d=ImageDraw.Draw(m); c=n/2
    d.ellipse((c-R,c-R,c+R,c+R),fill=255)
    cut=Image.new('L',(n,n),0); cd=ImageDraw.Draw(cut)
    L=math.sqrt(R*R-r*r)
    for k in range(6):
        t=math.radians(k*60-90)
        tx,ty=c+r*math.cos(t),c+r*math.sin(t)
        dx,dy=-math.sin(t),math.cos(t)   # tangent dir
        ex,ey=tx+dx*(L+4),ty+dy*(L+4)
        nx,ny=math.cos(t)*w/2,math.sin(t)*w/2
        cd.polygon([(tx+nx,ty+ny),(ex+nx,ey+ny),(ex-nx,ey-ny),(tx-nx,ty-ny)],fill=255)
    # central hexagon hole
    pts=[(c+((r+w/2)*1.0)*math.cos(math.radians(k*60-60+0)) / math.cos(math.radians(30)) * 1,
          c+((r+w/2)*1.0)*math.sin(math.radians(k*60-60)) / math.cos(math.radians(30))) for k in range(6)]
    cd.polygon(pts,fill=255)
    from PIL import ImageChops
    m=ImageChops.subtract(m,cut)
    out=Image.new('RGBA',(n,n),(0,0,0,0)); out.paste(color,(0,0),m)
    return out
def build(S=1024):
    n=S*SS
    fg=mark(n,int(250*SS*S/1024),int(80*SS*S/1024),int(26*SS*S/1024))
    return fg

os.makedirs('assets',exist_ok=True)
n=1024*SS
fg=build()
# adaptive icon safe zone: thora chhota
fgs=fg.resize((n*3//4,n*3//4),Image.LANCZOS)
fgl=Image.new('RGBA',(n,n),(0,0,0,0)); fgl.paste(fgs,((n-n*3//4)//2,)*2,fgs)
bg=grad(512,(4,47,46),(15,150,136),(110,231,214)).resize((n,n),Image.LANCZOS).convert('RGBA')
bg.resize((1024,1024),Image.LANCZOS).save('assets/icon-background.png')
fgl.resize((1024,1024),Image.LANCZOS).save('assets/icon-foreground.png')
Image.alpha_composite(bg,fg).resize((1024,1024),Image.LANCZOS).save('assets/icon-only.png')
print('icon ready')

# Splash (har phone par ek jaisa): teal gradient + safed aperture logo
S2 = 2732
bgs = grad(512, (4, 47, 46), (15, 150, 136), (110, 231, 214)).resize((S2, S2), Image.LANCZOS).convert('RGBA')
mk = fg.resize((760, 760), Image.LANCZOS)
bgs.alpha_composite(mk, ((S2 - 760) // 2, (S2 - 760) // 2))
bgs.convert('RGB').save('assets/splash.png')
bgs.convert('RGB').save('assets/splash-dark.png')
print('splash ready')
