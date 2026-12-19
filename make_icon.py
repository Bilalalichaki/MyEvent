"""App icon banata hai (assets/ folder mein). Android build ke waqt chalta hai."""
import math,sys,os
from PIL import Image, ImageDraw, ImageFilter, ImageChops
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


def solid_mask(layer):
    return layer.split()[3]

def mark3d(fg):
    """Flat safed mark ko 3D banata hai: soft shadow, upar se neeche gradient, kinare par roshni, andar halka depth."""
    n=fg.size[0]; m=solid_mask(fg)
    out=Image.new('RGBA',(n,n),(0,0,0,0))
    # lambi soft shadow (neeche-right)
    sh=Image.new('L',(n,n),0); sh.paste(m,(int(n*0.012),int(n*0.028)))
    sh=sh.filter(ImageFilter.GaussianBlur(n*0.022))
    shl=Image.new('RGBA',(n,n),(2,40,38,0)); shl.putalpha(sh.point(lambda v:int(v*0.62)))
    out=Image.alpha_composite(out,shl)
    # tight contact shadow
    sh2=Image.new('L',(n,n),0); sh2.paste(m,(0,int(n*0.008))); sh2=sh2.filter(ImageFilter.GaussianBlur(n*0.006))
    s2=Image.new('RGBA',(n,n),(2,40,38,0)); s2.putalpha(sh2.point(lambda v:int(v*0.5)))
    out=Image.alpha_composite(out,s2)
    # body: vertical gradient safed -> halka teal
    g=Image.new('RGB',(n,n)); px=g.load()
    for y in range(n):
        t=y/n
        c=(255-int(38*t),255-int(22*t),255-int(18*t))
        for x in range(0,n): px[x,y]=c
    body=g.convert('RGBA'); body.putalpha(m)
    out=Image.alpha_composite(out,body)
    # kinare par upar-left roshni (bevel): mask - shifted mask
    sh_m=Image.new('L',(n,n),0); sh_m.paste(m,(int(n*0.006),int(n*0.008)))
    edge_hi=ImageChops.subtract(m,sh_m).filter(ImageFilter.GaussianBlur(n*0.0015))
    hi=Image.new('RGBA',(n,n),(255,255,255,0)); hi.putalpha(edge_hi)
    out=Image.alpha_composite(out,hi)
    # neeche-right andhera kinara
    sh_m2=Image.new('L',(n,n),0); sh_m2.paste(m,(-int(n*0.006),-int(n*0.008)))
    edge_lo=ImageChops.subtract(m,sh_m2).filter(ImageFilter.GaussianBlur(n*0.002))
    lo=Image.new('RGBA',(n,n),(8,96,88,0)); lo.putalpha(edge_lo.point(lambda v:int(v*0.55)))
    out=Image.alpha_composite(out,lo)
    return out

def bg3d(n):
    bg=grad(512,(3,40,40),(12,138,125),(96,222,204)).resize((n,n),Image.LANCZOS).convert('RGBA')
    # upar-left se roshni
    gl=Image.new('L',(n,n),0); d=ImageDraw.Draw(gl)
    d.ellipse((-n*0.25,-n*0.55,n*1.0,n*0.45),fill=255)
    gl=gl.filter(ImageFilter.GaussianBlur(n*0.09))
    lt=Image.new('RGBA',(n,n),(120,245,226,0)); lt.putalpha(gl.point(lambda v:int(v*0.30)))
    bg=Image.alpha_composite(bg,lt)
    # neeche halka vignette
    vg=Image.new('L',(n,n),0); d=ImageDraw.Draw(vg); d.ellipse((-n*0.2,n*0.62,n*1.2,n*1.5),fill=255)
    vg=vg.filter(ImageFilter.GaussianBlur(n*0.1))
    dk=Image.new('RGBA',(n,n),(1,30,30,0)); dk.putalpha(vg.point(lambda v:int(v*0.30)))
    return Image.alpha_composite(bg,dk)

os.makedirs('assets',exist_ok=True)
n=1024*SS
fg=mark3d(build())
fgs=fg.resize((n*3//4,n*3//4),Image.LANCZOS)
fgl=Image.new('RGBA',(n,n),(0,0,0,0)); fgl.paste(fgs,((n-n*3//4)//2,)*2,fgs)
bg=bg3d(n)
bg.resize((1024,1024),Image.LANCZOS).save('assets/icon-background.png')
fgl.resize((1024,1024),Image.LANCZOS).save('assets/icon-foreground.png')
Image.alpha_composite(bg,fg).resize((1024,1024),Image.LANCZOS).save('assets/icon-only.png')
print('icon ready')

S2 = 2732
bgs = bg3d(S2)
mk = fg.resize((900, 900), Image.LANCZOS)
bgs.alpha_composite(mk, ((S2 - 900) // 2, (S2 - 900) // 2))
bgs.convert('RGB').save('assets/splash.png')
bgs.convert('RGB').save('assets/splash-dark.png')
print('splash ready')
