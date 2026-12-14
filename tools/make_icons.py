"""Generate Windowsill app icons: terracotta pot + two leaves on deep green."""
import sys, os
from PIL import Image, ImageDraw
GREEN=(23,69,44); TERRA=(200,100,59); RIM=(176,83,45); LEAF_A=(95,184,120); LEAF_B=(63,154,92); SOIL=(59,29,16)
def art(size, scale):
    S=size*4; im=Image.new('RGBA',(S,S),GREEN+(255,)); d=ImageDraw.Draw(im)
    cx=S/2; u=S*scale/10000.0  # u = 1 unit of a 100-unit art box centered
    ox=cx-50*u; oy=S/2-50*u
    P=lambda x,y:(ox+x*u,oy+y*u)
    # leaves (two ellipses rotated) drawn on separate layer
    for ang,col,dx in ((-32,LEAF_B,-1),(30,LEAF_A,1)):
        L=Image.new('RGBA',(S,S),(0,0,0,0)); ld=ImageDraw.Draw(L)
        x0,y0=P(50-11,12); x1,y1=P(50+11,58); ld.ellipse([x0,y0,x1,y1],fill=col+(255,))
        mx,my=P(50,57); ld.line([P(50,56),P(50,20)],fill=(255,255,255,60),width=max(2,int(1.6*u)))
        L=L.rotate(-ang,center=(mx,my),resample=Image.BICUBIC); im.alpha_composite(L)
    d=ImageDraw.Draw(im)
    d.polygon([P(27,60),P(73,60),P(67,92),P(33,92)],fill=TERRA)
    d.rounded_rectangle([P(22,52),P(78,63)],radius=3*u,fill=RIM)
    d.rounded_rectangle([P(22,52),P(78,54.5)],radius=1.2*u,fill=(214,128,92))
    return im.resize((size,size),Image.LANCZOS).convert('RGB')
out=sys.argv[1]
art(512,78).save(os.path.join(out,'icon-512.png'))
art(192,78).save(os.path.join(out,'icon-192.png'))
art(180,74).save(os.path.join(out,'apple-touch-icon.png'))
art(512,58).save(os.path.join(out,'icon-maskable-512.png'))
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
