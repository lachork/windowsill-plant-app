"""Generate Windowsill app icons: sunny window glass edge to edge, green window bars, a terracotta pot on the sill.
Drawn in a 1024-unit box, supersampled 4x with Pillow (no other deps). The maskable icon keeps the full window
and shrinks only the pot and leaves (72%) so they stay inside Android's 80% safe circle."""
import sys, os, math
from PIL import Image, ImageDraw
GREEN=(23,69,44); TERRA=(200,100,59); RIM=(176,83,45); RIM_HI=(214,128,92)
FRAME=(23,69,44); FRAME_SH=(17,52,33); SILL=(230,211,179); SILL_FRONT=(205,183,148)
SKY_TOP=(255,226,179); SKY_BOT=(244,167,118); SUN=(255,244,214)
LEAF_DARK=(63,154,92); LEAF_MID=(95,184,120); LEAF_LIGHT=(116,201,139)

def bez(p0,p1,p2,p3,n=40):
    return [tuple((1-t)**3*a+3*(1-t)**2*t*b+3*(1-t)*t**2*c+t**3*d for a,b,c,d in zip(p0,p1,p2,p3)) for t in (i/n for i in range(n+1))]

def scene(S, plant=1.0):
    """Full-bleed scene on an S x S RGBA canvas (S = 1024 units * k): the window glass reaches every edge of the
    tile, the sill runs along the bottom. plant < 1 shrinks the pot and leaves toward the sill (maskable icon)."""
    k=S/1024.0; P=lambda x,y:(x*k,y*k)
    im=Image.new('RGBA',(S,S),SKY_TOP+(255,)); d=ImageDraw.Draw(im)
    SY=900  # sill top
    for y in range(0,int(SY*k)):
        t=y/k/SY; c=tuple(round(a+(b-a)*t) for a,b in zip(SKY_TOP,SKY_BOT))
        d.line([(0,y),(S,y)],fill=c)
    d.ellipse([P(650,120),P(850,320)],fill=SUN)
    # window bars: one upright and one crossbar, green like the Today band, with a soft shadow on the glass
    d.rectangle([P(500,0),P(542,SY)],fill=FRAME_SH); d.rectangle([P(0,404),P(1024,446)],fill=FRAME_SH)
    d.rectangle([P(490,0),P(534,SY)],fill=FRAME); d.rectangle([P(0,396),P(1024,438)],fill=FRAME)
    # sill: cream top, darker front edge
    d.rectangle([P(0,SY-14),P(1024,SY)],fill=FRAME)
    d.rectangle([P(0,SY),P(1024,1024)],fill=SILL_FRONT)
    d.rectangle([P(0,SY),P(1024,SY+52)],fill=SILL)
    # pot and leaves on their own layer so the maskable icon can shrink them
    fg=Image.new('RGBA',(S,S),(0,0,0,0)); d=ImageDraw.Draw(fg)
    cx,base=512,640
    for rot,col,sc in ((-58,LEAF_DARK,1.0),(58,LEAF_DARK,1.0),(-28,LEAF_MID,1.15),(28,LEAF_MID,1.15),(0,LEAF_LIGHT,1.25)):
        s=1.22*sc; a=math.radians(rot); ox=cx+rot*0.95
        def R(x,y): return ((ox+(x*math.cos(a)-y*math.sin(a))*s)*k,(base+(x*math.sin(a)+y*math.cos(a))*s)*k)
        pts=bez((0,0),(70,-70),(80,-230),(0,-330))+bez((0,-330),(-80,-230),(-70,-70),(0,0))
        L=Image.new('RGBA',(S,S),(0,0,0,0)); ld=ImageDraw.Draw(L)
        ld.polygon([R(x,y) for x,y in pts],fill=col+(255,))
        rib=tuple(round(c+(255-c)*0.28) for c in col)+(255,)
        ld.line([R(0,-10),R(0,-300)],fill=rib,width=max(1,round(9*s*k)))
        fg.alpha_composite(L)
    d=ImageDraw.Draw(fg)
    w,top,h=560,610,300; rimh=h*0.22; bw=w*0.86; bb=w*0.64; bot=top+h
    d.ellipse([P(cx-bb/2-24,bot-12),P(cx+bb/2+24,bot+12)],fill=SILL_FRONT)  # soft contact shadow
    d.polygon([P(cx-bw/2,top+rimh*0.6),P(cx+bw/2,top+rimh*0.6),P(cx+bb/2,bot),P(cx-bb/2,bot)],fill=TERRA)
    d.polygon([P(cx+bw/2-w*0.16,top+rimh*0.6),P(cx+bw/2,top+rimh*0.6),P(cx+bb/2,bot),P(cx+bb/2-w*0.12,bot)],fill=(180,90,53))
    d.rounded_rectangle([P(cx-w/2,top),P(cx+w/2,top+rimh)],radius=rimh*0.28*k,fill=RIM)
    d.rounded_rectangle([P(cx-w/2+6,top+5),P(cx+w/2-6,top+5+rimh*0.22)],radius=rimh*0.11*k,fill=RIM_HI)
    if plant!=1.0:  # shrink toward the pot's base so it still stands on the sill
        small=fg.resize((round(S*plant),)*2,Image.LANCZOS); fg=Image.new('RGBA',(S,S),(0,0,0,0))
        fg.alpha_composite(small,(round(cx*k*(1-plant)),round(bot*k*(1-plant))))
    im.alpha_composite(fg)
    return im

def art(size, plant=1.0):
    return scene(size*4, plant).resize((size,size),Image.LANCZOS).convert('RGB')
out=sys.argv[1]
art(512).save(os.path.join(out,'icon-512.png'))
art(192).save(os.path.join(out,'icon-192.png'))
art(180).save(os.path.join(out,'apple-touch-icon.png'))
art(512,0.72).save(os.path.join(out,'icon-maskable-512.png'))
print('icons written')

# iPhone launch screens (apple-touch-startup-image): plain deep green, portrait.
# (pixel width, pixel height, CSS device-width, CSS device-height, device pixel ratio)
SPLASH = [
    (1320, 2868, 440, 956, 3),  # 16 Pro Max, 17 Pro Max
    (1260, 2736, 420, 912, 3),  # iPhone Air
    (1206, 2622, 402, 874, 3),  # 16 Pro, 17 Pro, 17
    (1290, 2796, 430, 932, 3),  # 14 Pro Max, 15 Plus/Pro Max, 16 Plus
    (1179, 2556, 393, 852, 3),  # 14 Pro, 15, 15 Pro, 16
    (1284, 2778, 428, 926, 3),  # 12/13 Pro Max, 14 Plus
    (1170, 2532, 390, 844, 3),  # 12, 13, 14, 12/13 Pro, 16e
    (1125, 2436, 375, 812, 3),  # X, XS, 11 Pro, 12/13 mini
    (1242, 2688, 414, 896, 3),  # XS Max, 11 Pro Max
    (828, 1792, 414, 896, 2),   # XR, 11
    (750, 1334, 375, 667, 2),   # SE 2/3, 8
]
sdir = os.path.join(out, 'splash'); os.makedirs(sdir, exist_ok=True)
tags = []
for pw, ph, cw, chh, dpr in SPLASH:
    name = f'splash-{pw}x{ph}.png'
    im = Image.new('RGB', (pw, ph), GREEN).quantize(colors=1)
    im.save(os.path.join(sdir, name), optimize=True)
    tags.append(f'  <link rel="apple-touch-startup-image" media="screen and (device-width: {cw}px) and (device-height: {chh}px) and (-webkit-device-pixel-ratio: {dpr}) and (orientation: portrait)" href="./icons/splash/{name}">')
open(os.path.join(sdir, 'tags.html'), 'w').write('\n'.join(tags) + '\n')
print('splash written:', len(SPLASH))
